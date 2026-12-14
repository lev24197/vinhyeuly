import { useCallback, useEffect, useState } from 'react';

export type GraphicsQuality = 'high' | 'lite' | 'off';

export const GRAPHICS_QUALITY_STORAGE_KEY = 'gg2d_graphics_quality_v1';
const QUALITY_CHANGE_EVENT = 'gg2d:graphics-quality-change';

const QUALITY_ORDER: readonly GraphicsQuality[] = ['high', 'lite', 'off'] as const;

let cachedWebGLSupport: boolean | null = null;

export function isValidGraphicsQuality(value: unknown): value is GraphicsQuality {
  return value === 'high' || value === 'lite' || value === 'off';
}

export function getGraphicsQuality(): GraphicsQuality {
  try {
    if (typeof localStorage === 'undefined') return 'high';
    const raw = localStorage.getItem(GRAPHICS_QUALITY_STORAGE_KEY);
    return isValidGraphicsQuality(raw) ? raw : 'high';
  } catch {
    return 'high';
  }
}

export function setGraphicsQuality(quality: GraphicsQuality): void {
  const safe: GraphicsQuality = isValidGraphicsQuality(quality) ? quality : 'high';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(GRAPHICS_QUALITY_STORAGE_KEY, safe);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<GraphicsQuality>(QUALITY_CHANGE_EVENT, { detail: safe }));
  }
}

export function getNextGraphicsQuality(current: GraphicsQuality): GraphicsQuality {
  const idx = QUALITY_ORDER.indexOf(current);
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
      if (isValidGraphicsQuality(detail)) {
        setLocalQuality(detail);
      } else {
        setLocalQuality(getGraphicsQuality());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === GRAPHICS_QUALITY_STORAGE_KEY) {
        setLocalQuality(getGraphicsQuality());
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
