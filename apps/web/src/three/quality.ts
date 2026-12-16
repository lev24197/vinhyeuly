import { useCallback, useEffect, useState } from 'react';

export type GraphicsQuality = 'auto' | 'high' | 'off';
export type PerfMode = 'smooth' | 'full';

export interface EffectiveGraphicsProfile {
  quality: GraphicsQuality;
  isMobile: boolean;
  perfMode: PerfMode;
  enableAmbient3D: boolean;
  enableInteractive3D: boolean;
  ambientMaxFps: number;
  antialias: boolean;
  maxDpr: number;
  useLiteMaterials: boolean;
  disableBackdropBlur: boolean;
}

export const GRAPHICS_QUALITY_STORAGE_KEY = 'gg2d_graphics_quality_v1';
const QUALITY_CHANGE_EVENT = 'gg2d:graphics-quality-change';

const QUALITY_ORDER: readonly GraphicsQuality[] = ['auto', 'high', 'off'] as const;

let cachedWebGLSupport: boolean | null = null;
let resizeSyncAttached = false;

export function isValidGraphicsQuality(value: unknown): value is GraphicsQuality {
  return value === 'auto' || value === 'high' || value === 'off';
}

export function normalizeGraphicsQuality(value: unknown): GraphicsQuality {
  if (value === 'high' || value === 'off' || value === 'auto') return value;
  // Seamlessly migrate legacy 'lite' saved values to smart 'auto'
  if (value === 'lite') return 'auto';
  return 'auto';
}

export function isMobileTouchDevice(): boolean {
  try {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    if (/iPhone|iPad|iPod|Android|Mobile|Silk/i.test(ua)) {
      return true;
    }

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      if (window.matchMedia('(pointer: coarse)').matches) {
        return true;
      }
    }

    if (
      typeof navigator !== 'undefined' &&
      typeof window !== 'undefined' &&
      (navigator.maxTouchPoints || 0) > 1 &&
      window.innerWidth < 1100
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function getGraphicsQuality(): GraphicsQuality {
  try {
    if (typeof localStorage === 'undefined') return 'auto';
    const raw = localStorage.getItem(GRAPHICS_QUALITY_STORAGE_KEY);
    if (!raw) return 'auto';
    return normalizeGraphicsQuality(raw);
  } catch {
    return 'auto';
  }
}

export function resolveEffectiveGraphicsProfile(
  quality: GraphicsQuality | 'lite' = getGraphicsQuality(),
  isMobileOverride?: boolean,
): EffectiveGraphicsProfile {
  const normalized = normalizeGraphicsQuality(quality);
  const isMobile = typeof isMobileOverride === 'boolean' ? isMobileOverride : isMobileTouchDevice();

  if (normalized === 'off') {
    return {
      quality: 'off',
      isMobile,
      perfMode: 'smooth',
      enableAmbient3D: false,
      enableInteractive3D: false,
      ambientMaxFps: 0,
      antialias: false,
      maxDpr: 1.5,
      useLiteMaterials: true,
      disableBackdropBlur: true,
    };
  }

  if (normalized === 'high') {
    return {
      quality: 'high',
      isMobile,
      perfMode: 'full',
      enableAmbient3D: true,
      enableInteractive3D: true,
      ambientMaxFps: 30,
      antialias: !isMobile,
      maxDpr: isMobile ? 1.5 : 2,
      useLiteMaterials: isMobile,
      disableBackdropBlur: false,
    };
  }

  // Smart 'auto' mode: smooth 60fps profile on mobile touch devices, rich full 3D on desktop
  if (isMobile) {
    return {
      quality: 'auto',
      isMobile: true,
      perfMode: 'smooth',
      enableAmbient3D: false,
      enableInteractive3D: true,
      ambientMaxFps: 30,
      antialias: false,
      maxDpr: 1.5,
      useLiteMaterials: true,
      disableBackdropBlur: true,
    };
  }

  return {
    quality: 'auto',
    isMobile: false,
    perfMode: 'full',
    enableAmbient3D: true,
    enableInteractive3D: true,
    ambientMaxFps: 30,
    antialias: true,
    maxDpr: 2,
    useLiteMaterials: false,
    disableBackdropBlur: false,
  };
}

export function applyPerfModeToDocument(quality?: GraphicsQuality): EffectiveGraphicsProfile {
  const profile = resolveEffectiveGraphicsProfile(quality ?? getGraphicsQuality());
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.perfMode = profile.perfMode;
    }
  } catch {
    // Ignore non-DOM runtimes
  }
  return profile;
}

export function getCanvas2DMaxDpr(quality?: GraphicsQuality): number {
  const profile = resolveEffectiveGraphicsProfile(quality ?? getGraphicsQuality());
  return profile.isMobile || profile.quality === 'off' ? 1.5 : 2;
}

export function resolveThreeDpr(
  quality: GraphicsQuality | 'lite' = getGraphicsQuality(),
  devicePixelRatio?: number,
  isMobileOverride?: boolean,
): number {
  const profile = resolveEffectiveGraphicsProfile(quality, isMobileOverride);
  const rawDpr =
    typeof devicePixelRatio === 'number'
      ? devicePixelRatio
      : typeof window !== 'undefined'
        ? window.devicePixelRatio || 1
        : 1;
  if (!Number.isFinite(rawDpr) || rawDpr <= 0) {
    return 1;
  }
  return Math.max(1, Math.min(rawDpr, profile.maxDpr));
}

export function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    if (typeof mq.addListener === 'function') {
      mq.addListener(sync);
      return () => mq.removeListener(sync);
    }
    return undefined;
  }, []);

  return reduced;
}

export function setGraphicsQuality(quality: GraphicsQuality): void {
  const safe: GraphicsQuality = normalizeGraphicsQuality(quality);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(GRAPHICS_QUALITY_STORAGE_KEY, safe);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }

  applyPerfModeToDocument(safe);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<GraphicsQuality>(QUALITY_CHANGE_EVENT, { detail: safe }));
  }
}

export function getNextGraphicsQuality(current: GraphicsQuality): GraphicsQuality {
  const normalized = normalizeGraphicsQuality(current);
  const idx = QUALITY_ORDER.indexOf(normalized);
  return QUALITY_ORDER[(idx + 1) % QUALITY_ORDER.length];
}

export function isWebGLSupported(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  if (typeof document === 'undefined') {
    cachedWebGLSupport = false;
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ??
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    if (!gl) {
      cachedWebGLSupport = false;
      return false;
    }
    const loseExt = gl.getExtension('WEBGL_lose_context');
    if (loseExt) {
      loseExt.loseContext();
    }
    cachedWebGLSupport = true;
    return true;
  } catch {
    cachedWebGLSupport = false;
    return false;
  }
}

// Initialize data-perf-mode on module load in browser + keep synced across resize/orientation changes
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  applyPerfModeToDocument();
  if (!resizeSyncAttached) {
    resizeSyncAttached = true;
    let resizeRaf: number | null = null;
    const syncOnResize = () => {
      if (resizeRaf !== null) return;
      resizeRaf = window.requestAnimationFrame(() => {
        resizeRaf = null;
        applyPerfModeToDocument();
      });
    };
    window.addEventListener('resize', syncOnResize, { passive: true });
    window.addEventListener('orientationchange', syncOnResize, { passive: true });
  }
}

/**
 * React hook subscribed to the global GraphicsQuality setting.
 * Returns a `[quality, setQuality]` tuple that stays synced across all mounted components.
 */
export function useGraphicsQuality(): readonly [GraphicsQuality, (q: GraphicsQuality) => void] {
  const [quality, setLocalQuality] = useState<GraphicsQuality>(() => getGraphicsQuality());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<GraphicsQuality>).detail;
      setLocalQuality(normalizeGraphicsQuality(detail ?? getGraphicsQuality()));
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === GRAPHICS_QUALITY_STORAGE_KEY) {
        const next = getGraphicsQuality();
        applyPerfModeToDocument(next);
        setLocalQuality(next);
      }
    };

    window.addEventListener(QUALITY_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(QUALITY_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const updateQuality = useCallback((next: GraphicsQuality) => {
    setGraphicsQuality(next);
  }, []);

  return [quality, updateQuality] as const;
}

/**
 * React hook returning the resolved EffectiveGraphicsProfile (quality + mobile detection),
 * staying synced on both quality toggles and viewport/orientation resizes.
 */
export function useEffectiveGraphicsProfile(): EffectiveGraphicsProfile {
  const [quality] = useGraphicsQuality();
  const [isMobile, setIsMobile] = useState<boolean>(() => isMobileTouchDevice());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateMobile = () => {
      const next = isMobileTouchDevice();
      setIsMobile((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('resize', updateMobile, { passive: true });
    window.addEventListener('orientationchange', updateMobile, { passive: true });
    return () => {
      window.removeEventListener('resize', updateMobile);
      window.removeEventListener('orientationchange', updateMobile);
    };
  }, []);

  return resolveEffectiveGraphicsProfile(quality, isMobile);
}
