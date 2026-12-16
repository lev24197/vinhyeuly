import {
  ACESFilmicToneMapping,
  InstancedMesh,
  Line,
  LineSegments,
  Material,
  Mesh,
  NoToneMapping,
  Object3D,
  PerspectiveCamera,
  Points,
  SRGBColorSpace,
  Scene,
  Sprite,
  Texture,
  WebGLRenderer,
} from 'three';
import {
  isWebGLSupported,
  resolveEffectiveGraphicsProfile,
  type EffectiveGraphicsProfile,
  type GraphicsQuality,
} from './quality';

export interface ThreePerfStats {
  activeWebGLContexts: number;
  webglFramesRendered: number;
  activeWebGLLoops: number;
}

const perfStats: ThreePerfStats = {
  activeWebGLContexts: 0,
  webglFramesRendered: 0,
  activeWebGLLoops: 0,
};

function syncWindowPerfStats(): void {
  try {
    if (typeof window !== 'undefined') {
      (window as unknown as { __GG2D_PERF__?: ThreePerfStats }).__GG2D_PERF__ = {
        activeWebGLContexts: perfStats.activeWebGLContexts,
        webglFramesRendered: perfStats.webglFramesRendered,
        activeWebGLLoops: perfStats.activeWebGLLoops,
      };
    }
  } catch {
    // Ignore restricted runtimes
  }
}

syncWindowPerfStats();

export function getThreePerfStats(): ThreePerfStats {
  return {
    activeWebGLContexts: perfStats.activeWebGLContexts,
    webglFramesRendered: perfStats.webglFramesRendered,
    activeWebGLLoops: perfStats.activeWebGLLoops,
  };
}

export interface ThreeStageOptions {
  quality: GraphicsQuality;
  fov?: number;
  near?: number;
  far?: number;
  alpha?: boolean;
  toneMappingExposure?: number;
  maxFps?: number;
  pauseWhenOffscreen?: boolean;
  onResize?: (width: number, height: number, camera: PerspectiveCamera) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

const TEXTURE_PROP_KEYS = [
  'map',
  'bumpMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'aoMap',
  'envMap',
  'lightMap',
  'displacementMap',
  'specularMap',
] as const;

function disposeMaterialResources(
  material: Material,
  disposedMats: Set<Material>,
  disposedTextures: Set<Texture>,
): void {
  if (disposedMats.has(material) || material.userData?.sharedCache) return;
  disposedMats.add(material);
  const record = material as unknown as Record<string, unknown>;
  for (const key of TEXTURE_PROP_KEYS) {
    const maybeTex = record[key];
    if (
      maybeTex instanceof Texture &&
      !maybeTex.userData?.sharedCache &&
      !disposedTextures.has(maybeTex)
    ) {
      disposedTextures.add(maybeTex);
      maybeTex.dispose();
    }
  }
  material.dispose();
}

export function disposeObject3DResources(root: Object3D): void {
  const disposedGeoms = new Set<unknown>();
  const disposedMats = new Set<Material>();
  const disposedTextures = new Set<Texture>();

  root.traverse((obj) => {
    if (
      obj instanceof Mesh ||
      obj instanceof Points ||
      obj instanceof Line ||
      obj instanceof LineSegments ||
      obj instanceof Sprite
    ) {
      const geom = (obj as Mesh).geometry;
      if (geom && !geom.userData?.sharedCache && !disposedGeoms.has(geom)) {
        disposedGeoms.add(geom);
        geom.dispose();
      }
      const mat = (obj as Mesh).material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          if (m) disposeMaterialResources(m, disposedMats, disposedTextures);
        }
      } else if (mat) {
        disposeMaterialResources(mat, disposedMats, disposedTextures);
      }
      if (obj instanceof InstancedMesh) {
        obj.dispose();
      }
    }
  });
}

function disposeSceneGraph(scene: Scene): void {
  disposeObject3DResources(scene);
  if (scene.background instanceof Texture && !scene.background.userData?.sharedCache) {
    scene.background.dispose();
  }
  if (scene.environment instanceof Texture && !scene.environment.userData?.sharedCache) {
    scene.environment.dispose();
  }
}

/**
 * Safe pooled/disposable Three.js WebGL stage manager tuned for 60fps iOS Safari.
 * Supports on-demand sleeping loops (0fps idle), FPS throttling, IntersectionObserver offscreen pause,
 * mobile DPR clamping, ResizeObserver, webglcontextlost, visibility pause, and shared-cache-safe GPU cleanup.
 */
export class ThreeStageManager {
  public readonly container: HTMLElement;
  public readonly renderer: WebGLRenderer;
  public readonly scene: Scene;
  public readonly camera: PerspectiveCamera;
  public readonly quality: Exclude<GraphicsQuality, 'off'>;
  public readonly profile: EffectiveGraphicsProfile;

  private readonly resizeObserver: ResizeObserver | null;
  private readonly intersectionObserver: IntersectionObserver | null;
  private readonly onResizeCallback?: (width: number, height: number, camera: PerspectiveCamera) => void;
  private readonly onContextLostCallback?: () => void;
  private readonly onContextRestoredCallback?: () => void;

  private rafId: number | null = null;
  private loopMode: 'none' | 'continuous' | 'demand' = 'none';
  private loopCallback: ((dt: number, elapsed: number) => void) | null = null;
  private demandCallback: ((dt: number, elapsed: number) => boolean) | null = null;
  private maxFps: number;
  private wakeUntilMs = 0;
  private lastTimestamp = 0;
  private lastRenderMs = 0;
  private elapsedSeconds = 0;
  private contextLost = false;
  private isOnscreen = true;
  private pendingWakeOnScreen = false;
  private loopCountedActive = false;
  private disposed = false;
  private width = 1;
  private height = 1;

  private readonly handleContextLost: (event: Event) => void;
  private readonly handleContextRestored: () => void;
  private readonly handleVisibilityChange: () => void;

  private constructor(
    container: HTMLElement,
    renderer: WebGLRenderer,
    quality: Exclude<GraphicsQuality, 'off'>,
    profile: EffectiveGraphicsProfile,
    options: ThreeStageOptions,
  ) {
    this.container = container;
    this.renderer = renderer;
    this.quality = quality;
    this.profile = profile;
    this.maxFps = typeof options.maxFps === 'number' && options.maxFps > 0 ? options.maxFps : 0;
    this.onResizeCallback = options.onResize;
    this.onContextLostCallback = options.onContextLost;
    this.onContextRestoredCallback = options.onContextRestored;

    perfStats.activeWebGLContexts += 1;
    syncWindowPerfStats();

    this.scene = new Scene();
    const rect = container.getBoundingClientRect();
    this.width = Math.max(1, Math.round(rect.width || container.clientWidth || 320));
    this.height = Math.max(1, Math.round(rect.height || container.clientHeight || 200));

    this.camera = new PerspectiveCamera(
      options.fov ?? 42,
      this.width / this.height,
      options.near ?? 0.1,
      options.far ?? 120,
    );

    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const dpr = Number.isFinite(rawDpr) && rawDpr > 0 ? Math.max(1, rawDpr) : 1;
    renderer.setPixelRatio(Math.min(dpr, profile.maxDpr));
    renderer.setSize(this.width, this.height, false);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = profile.useLiteMaterials ? NoToneMapping : ACESFilmicToneMapping;
    renderer.toneMappingExposure = options.toneMappingExposure ?? 1.06;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.pointerEvents = 'inherit';
    container.appendChild(canvas);

    this.handleContextLost = (event: Event) => {
      event.preventDefault();
      this.contextLost = true;
      this.pauseRaf();
      this.onContextLostCallback?.();
    };

    this.handleContextRestored = () => {
      this.contextLost = false;
      this.onContextRestoredCallback?.();
      if (!this.disposed && this.isOnscreen) {
        if (this.loopMode === 'continuous' && this.loopCallback) {
          this.lastTimestamp = performance.now();
          this.scheduleRaf();
        } else if (this.loopMode === 'demand' && this.demandCallback) {
          this.renderFrame();
        }
      }
    };

    this.handleVisibilityChange = () => {
      if (this.disposed) return;
      if (document.hidden) {
        this.pauseRaf();
      } else if (!this.contextLost && this.isOnscreen) {
        if (this.loopMode === 'continuous' && this.loopCallback) {
          this.lastTimestamp = performance.now();
          this.scheduleRaf();
        } else if (
          this.loopMode === 'demand' &&
          this.demandCallback &&
          (this.pendingWakeOnScreen || performance.now() < this.wakeUntilMs)
        ) {
          this.pendingWakeOnScreen = false;
          this.lastTimestamp = performance.now();
          this.scheduleRaf();
        }
      }
    };

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        if (this.disposed) return;
        const entry = entries[0];
        if (!entry) return;
        const nextW = Math.max(1, Math.round(entry.contentRect.width));
        const nextH = Math.max(1, Math.round(entry.contentRect.height));
        this.resize(nextW, nextH);
      });
      this.resizeObserver.observe(container);
    } else {
      this.resizeObserver = null;
    }

    const pauseWhenOffscreen = options.pauseWhenOffscreen !== false;
    if (pauseWhenOffscreen && typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          if (this.disposed) return;
          const entry = entries[0];
          if (!entry) return;
          const visible = entry.isIntersecting;
          if (visible === this.isOnscreen) return;
          this.isOnscreen = visible;

          if (!visible) {
            this.pauseRaf();
          } else if (!this.contextLost && (typeof document === 'undefined' || !document.hidden)) {
            if (this.loopMode === 'continuous' && this.loopCallback) {
              this.lastTimestamp = performance.now();
              this.scheduleRaf();
            } else if (this.loopMode === 'demand' && this.demandCallback) {
              if (this.pendingWakeOnScreen || performance.now() < this.wakeUntilMs) {
                this.pendingWakeOnScreen = false;
                this.lastTimestamp = performance.now();
                this.scheduleRaf();
              } else {
                this.renderFrame();
              }
            }
          }
        },
        { threshold: 0.01 },
      );
      this.intersectionObserver.observe(container);
    } else {
      this.intersectionObserver = null;
    }
  }

  public static create(
    container: HTMLElement | null,
    options: ThreeStageOptions,
  ): ThreeStageManager | null {
    if (!container || options.quality === 'off' || !isWebGLSupported()) {
      return null;
    }

    const profile = resolveEffectiveGraphicsProfile(options.quality);

    try {
      const renderer = new WebGLRenderer({
        antialias: profile.antialias,
        alpha: options.alpha ?? true,
        powerPreference: 'default',
        preserveDrawingBuffer: false,
      });
      return new ThreeStageManager(container, renderer, options.quality, profile, options);
    } catch {
      return null;
    }
  }

  public getSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  public resize(width: number, height: number): void {
    if (this.disposed) return;
    const safeW = Math.max(1, Math.round(width));
    const safeH = Math.max(1, Math.round(height));
    if (safeW === this.width && safeH === this.height) return;

    this.width = safeW;
    this.height = safeH;
    this.camera.aspect = safeW / safeH;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(safeW, safeH, false);
    this.onResizeCallback?.(safeW, safeH, this.camera);
    if (!this.contextLost && this.isOnscreen) {
      this.renderFrame();
    }
  }

  private renderFrame(): void {
    if (this.disposed || this.contextLost) return;
    this.renderer.render(this.scene, this.camera);
    perfStats.webglFramesRendered += 1;
    syncWindowPerfStats();
  }

  public renderNow(): void {
    this.renderFrame();
  }

  public renderOnce(): void {
    this.renderFrame();
  }

  public startLoop(
    onFrame: (dt: number, elapsed: number) => void,
    options?: { maxFps?: number },
  ): void {
    if (this.disposed) return;
    this.pauseRaf();
    this.loopMode = 'continuous';
    this.loopCallback = onFrame;
    this.demandCallback = null;
    if (typeof options?.maxFps === 'number' && options.maxFps > 0) {
      this.maxFps = options.maxFps;
    }
    this.lastTimestamp = performance.now();
    this.lastRenderMs = 0;
    if (
      !this.contextLost &&
      this.isOnscreen &&
      (typeof document === 'undefined' || !document.hidden)
    ) {
      this.scheduleRaf();
    }
  }

  /**
   * Starts an on-demand render loop: runs 1 initial tick + render, and sleeps RAF at 0fps
   * automatically whenever `onTick` returns `false` (unless kept awake via `wake(minDurationMs)`).
   */
  public startDemandLoop(onTick: (dt: number, elapsed: number) => boolean): void {
    if (this.disposed) return;
    this.pauseRaf();
    this.loopMode = 'demand';
    this.loopCallback = null;
    this.demandCallback = onTick;
    this.lastTimestamp = performance.now();

    const needsMore = onTick(0, this.elapsedSeconds);
    this.renderFrame();

    if (needsMore || performance.now() < this.wakeUntilMs) {
      if (
        !this.contextLost &&
        this.isOnscreen &&
        (typeof document === 'undefined' || !document.hidden)
      ) {
        this.scheduleRaf();
      } else {
        this.pendingWakeOnScreen = true;
      }
    }
  }

  /**
   * Wakes an on-demand loop cleanly (or triggers an immediate frame if currently idle).
   */
  public wake(minDurationMs = 0): void {
    if (this.disposed || this.contextLost) return;
    if (minDurationMs > 0) {
      this.wakeUntilMs = Math.max(this.wakeUntilMs, performance.now() + minDurationMs);
    }

    if (this.loopMode === 'demand' && this.demandCallback) {
      if (!this.isOnscreen || (typeof document !== 'undefined' && document.hidden)) {
        this.pendingWakeOnScreen = true;
        return;
      }
      if (this.rafId === null) {
        this.lastTimestamp = performance.now();
        this.scheduleRaf();
      }
    } else if (this.loopMode === 'none') {
      this.renderFrame();
    }
  }

  public stopLoop(): void {
    this.loopMode = 'none';
    this.loopCallback = null;
    this.demandCallback = null;
    this.pendingWakeOnScreen = false;
    this.wakeUntilMs = 0;
    this.pauseRaf();
  }

  private setLoopActive(active: boolean): void {
    if (active === this.loopCountedActive) return;
    this.loopCountedActive = active;
    perfStats.activeWebGLLoops = Math.max(0, perfStats.activeWebGLLoops + (active ? 1 : -1));
    syncWindowPerfStats();
  }

  private pauseRaf(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.setLoopActive(false);
  }

  private scheduleRaf(): void {
    if (this.rafId !== null || this.disposed) return;
    this.setLoopActive(true);
    this.rafId = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.rafId = null;
    if (
      this.disposed ||
      this.contextLost ||
      !this.isOnscreen ||
      (typeof document !== 'undefined' && document.hidden)
    ) {
      this.setLoopActive(false);
      return;
    }

    if (this.loopMode === 'continuous' && this.loopCallback) {
      if (this.maxFps > 0 && this.lastRenderMs > 0) {
        const minInterval = 1000 / this.maxFps - 1.5;
        if (now - this.lastRenderMs < minInterval) {
          this.scheduleRaf();
          return;
        }
      }

      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      this.lastRenderMs = now;
      const dt = Math.min(Math.max(rawDt, 0.0001), 0.08);
      this.elapsedSeconds += dt;

      this.loopCallback(dt, this.elapsedSeconds);
      this.renderFrame();
      this.scheduleRaf();
      return;
    }

    if (this.loopMode === 'demand' && this.demandCallback) {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
      this.elapsedSeconds += dt;

      const stillAnimating = this.demandCallback(dt, this.elapsedSeconds);
      this.renderFrame();

      if (stillAnimating || now < this.wakeUntilMs) {
        this.scheduleRaf();
      } else {
        this.setLoopActive(false);
      }
      return;
    }

    this.setLoopActive(false);
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
    }

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored, false);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }

    disposeSceneGraph(this.scene);
    this.scene.clear();
    this.renderer.renderLists?.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
    // Release backing-store GPU VRAM immediately on iOS Safari without firing context-lost warnings
    canvas.width = 0;
    canvas.height = 0;

    perfStats.activeWebGLContexts = Math.max(0, perfStats.activeWebGLContexts - 1);
    syncWindowPerfStats();
  }
}

export function createThreeStage(
  container: HTMLElement | null,
  options: ThreeStageOptions,
): ThreeStageManager | null {
  return ThreeStageManager.create(container, options);
}
