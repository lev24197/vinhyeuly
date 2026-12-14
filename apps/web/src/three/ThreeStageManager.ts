import {
  ACESFilmicToneMapping,
  Material,
  Mesh,
  Object3D,
  PerspectiveCamera,
  Points,
  SRGBColorSpace,
  Scene,
  Texture,
  WebGLRenderer,
} from 'three';
import { isWebGLSupported, type GraphicsQuality } from './quality';

export interface ThreeStageOptions {
  quality: GraphicsQuality;
  fov?: number;
  near?: number;
  far?: number;
  alpha?: boolean;
  toneMappingExposure?: number;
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
] as const;

function disposeMaterialResources(material: Material): void {
  const record = material as unknown as Record<string, unknown>;
  for (const key of TEXTURE_PROP_KEYS) {
    const maybeTex = record[key];
    if (maybeTex instanceof Texture && !maybeTex.userData?.sharedCache) {
      maybeTex.dispose();
    }
  }
  material.dispose();
}

function disposeSceneGraph(root: Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof Mesh || obj instanceof Points) {
      if (obj.geometry && !obj.geometry.userData?.sharedCache) {
        obj.geometry.dispose();
      }
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          if (m && !m.userData?.sharedCache) {
            disposeMaterialResources(m);
          }
        }
      } else if (mat && !mat.userData?.sharedCache) {
        disposeMaterialResources(mat);
      }
    }
  });
}

/**
 * Safe pooled/disposable Three.js WebGL stage manager.
 * Handles pixel ratio clamping, ResizeObserver, webglcontextlost, visibility pause,
 * and guaranteed GPU cleanup on unmount. Returns `null` when quality === 'off' or WebGL is unavailable.
 */
export class ThreeStageManager {
  public readonly container: HTMLElement;
  public readonly renderer: WebGLRenderer;
  public readonly scene: Scene;
  public readonly camera: PerspectiveCamera;
  public readonly quality: Exclude<GraphicsQuality, 'off'>;

  private readonly resizeObserver: ResizeObserver | null;
  private readonly onResizeCallback?: (width: number, height: number, camera: PerspectiveCamera) => void;
  private readonly onContextLostCallback?: () => void;
  private readonly onContextRestoredCallback?: () => void;

  private rafId: number | null = null;
  private loopCallback: ((dt: number, elapsed: number) => void) | null = null;
  private lastTimestamp = 0;
  private elapsedSeconds = 0;
  private contextLost = false;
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
    options: ThreeStageOptions,
  ) {
    this.container = container;
    this.renderer = renderer;
    this.quality = quality;
    this.onResizeCallback = options.onResize;
    this.onContextLostCallback = options.onContextLost;
    this.onContextRestoredCallback = options.onContextRestored;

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

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    renderer.setPixelRatio(Math.min(dpr, quality === 'high' ? 2 : 1.25));
    renderer.setSize(this.width, this.height, false);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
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
      if (this.loopCallback && !this.disposed) {
        this.lastTimestamp = performance.now();
        this.scheduleRaf();
      }
    };

    this.handleVisibilityChange = () => {
      if (this.disposed) return;
      if (document.hidden) {
        this.pauseRaf();
      } else if (this.loopCallback && !this.contextLost) {
        this.lastTimestamp = performance.now();
        this.scheduleRaf();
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
  }

  public static create(
    container: HTMLElement | null,
    options: ThreeStageOptions,
  ): ThreeStageManager | null {
    if (!container || options.quality === 'off' || !isWebGLSupported()) {
      return null;
    }

    try {
      const renderer = new WebGLRenderer({
        antialias: options.quality === 'high',
        alpha: options.alpha ?? true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      return new ThreeStageManager(container, renderer, options.quality, options);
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
    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public renderOnce(): void {
    if (this.disposed || this.contextLost) return;
    this.renderer.render(this.scene, this.camera);
  }

  public startLoop(onFrame: (dt: number, elapsed: number) => void): void {
    if (this.disposed) return;
    this.loopCallback = onFrame;
    this.lastTimestamp = performance.now();
    if (!this.contextLost && (typeof document === 'undefined' || !document.hidden)) {
      this.scheduleRaf();
    }
  }

  public stopLoop(): void {
    this.loopCallback = null;
    this.pauseRaf();
  }

  private pauseRaf(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private scheduleRaf(): void {
    if (this.rafId !== null || this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.rafId = null;
    if (this.disposed || this.contextLost || !this.loopCallback) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
    this.elapsedSeconds += dt;

    this.loopCallback(dt, this.elapsedSeconds);
    this.renderer.render(this.scene, this.camera);
    this.scheduleRaf();
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored, false);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }

    disposeSceneGraph(this.scene);
    this.scene.clear();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}

export function createThreeStage(
  container: HTMLElement | null,
  options: ThreeStageOptions,
): ThreeStageManager | null {
  return ThreeStageManager.create(container, options);
}
