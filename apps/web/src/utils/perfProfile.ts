import { useCallback, useEffect, useState } from 'react';
import { HZS_STORAGE_KEYS, readStorageString, writeStorageString } from './studyStorage';

export type PerfSetting = 'auto' | 'smooth' | 'full';
export type PerfMode = 'smooth' | 'full';

export interface EffectivePerfProfile {
  setting: PerfSetting;
  isMobile: boolean;
  perfMode: PerfMode;
  maxCanvas2DDpr: number;
  disableBackdropBlur: boolean;
}

export const PERF_SETTING_STORAGE_KEY = HZS_STORAGE_KEYS.PERF_MODE;
export const PERF_SETTING_CHANGE_EVENT = 'hzs:perf-mode-change';

const PERF_SETTING_ORDER: readonly PerfSetting[] = ['auto', 'smooth', 'full'] as const;

let resizeSyncAttached = false;

export function isValidPerfSetting(value: unknown): value is PerfSetting {
  return value === 'auto' || value === 'smooth' || value === 'full';
}

export function normalizePerfSetting(value: unknown): PerfSetting {
  if (value === 'smooth' || value === 'full' || value === 'auto') return value;
  if (value === 'off' || value === 'lite') return 'smooth';
  if (value === 'high') return 'full';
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

export function getPerfSetting(): PerfSetting {
  const raw = readStorageString(PERF_SETTING_STORAGE_KEY, '');
  if (!raw) return 'auto';
  return normalizePerfSetting(raw);
}

export function resolveEffectivePerfProfile(
  setting: PerfSetting = getPerfSetting(),
  isMobileOverride?: boolean
): EffectivePerfProfile {
  const normalized = normalizePerfSetting(setting);
  const isMobile =
    typeof isMobileOverride === 'boolean' ? isMobileOverride : isMobileTouchDevice();

  if (normalized === 'smooth') {
    return {
      setting: 'smooth',
      isMobile,
      perfMode: 'smooth',
      maxCanvas2DDpr: 1.5,
      disableBackdropBlur: true,
    };
  }

  if (normalized === 'full') {
    return {
      setting: 'full',
      isMobile,
      perfMode: 'full',
      maxCanvas2DDpr: isMobile ? 1.5 : 2,
      disableBackdropBlur: false,
    };
  }

  // Smart 'auto': smooth 60fps profile on mobile touch devices (iOS Safari), crisp 2x DPR on desktop
  if (isMobile) {
    return {
      setting: 'auto',
      isMobile: true,
      perfMode: 'smooth',
      maxCanvas2DDpr: 1.5,
      disableBackdropBlur: true,
    };
  }

  return {
    setting: 'auto',
    isMobile: false,
    perfMode: 'full',
    maxCanvas2DDpr: 2,
    disableBackdropBlur: false,
  };
}

export function applyPerfModeToDocument(setting?: PerfSetting): EffectivePerfProfile {
  const profile = resolveEffectivePerfProfile(setting ?? getPerfSetting());
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.perfMode = profile.perfMode;
    }
  } catch {
    // Ignore non-DOM runtimes
  }
  return profile;
}

export function getCanvas2DMaxDpr(setting?: PerfSetting, isMobileOverride?: boolean): number {
  const profile = resolveEffectivePerfProfile(setting ?? getPerfSetting(), isMobileOverride);
  return profile.maxCanvas2DDpr;
}

export function resolveCanvas2DDpr(
  setting?: PerfSetting,
  devicePixelRatio?: number,
  isMobileOverride?: boolean
): number {
  const maxDpr = getCanvas2DMaxDpr(setting, isMobileOverride);
  const rawDpr =
    typeof devicePixelRatio === 'number'
      ? devicePixelRatio
      : typeof window !== 'undefined'
        ? window.devicePixelRatio || 1
        : 1;
  if (!Number.isFinite(rawDpr) || rawDpr <= 0) return 1;
  return Math.max(1, Math.min(rawDpr, maxDpr));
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

export function setPerfSetting(setting: PerfSetting): void {
  const safe = normalizePerfSetting(setting);
  writeStorageString(PERF_SETTING_STORAGE_KEY, safe);
  applyPerfModeToDocument(safe);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<PerfSetting>(PERF_SETTING_CHANGE_EVENT, { detail: safe }));
  }
}

export function getNextPerfSetting(current: PerfSetting): PerfSetting {
  const normalized = normalizePerfSetting(current);
  const idx = PERF_SETTING_ORDER.indexOf(normalized);
  return PERF_SETTING_ORDER[(idx + 1) % PERF_SETTING_ORDER.length];
}

// Initialize data-perf-mode on browser load + keep synced across resize/orientation changes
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

export function usePerfSetting(): readonly [PerfSetting, (next: PerfSetting) => void] {
  const [setting, setLocalSetting] = useState<PerfSetting>(() => getPerfSetting());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<PerfSetting>).detail;
      setLocalSetting(normalizePerfSetting(detail ?? getPerfSetting()));
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === PERF_SETTING_STORAGE_KEY) {
        const next = getPerfSetting();
        applyPerfModeToDocument(next);
        setLocalSetting(next);
      }
    };

    window.addEventListener(PERF_SETTING_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PERF_SETTING_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const updateSetting = useCallback((next: PerfSetting) => {
    setPerfSetting(next);
  }, []);

  return [setting, updateSetting] as const;
}

export function useEffectivePerfProfile(): EffectivePerfProfile {
  const [setting] = usePerfSetting();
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

  return resolveEffectivePerfProfile(setting, isMobile);
}
