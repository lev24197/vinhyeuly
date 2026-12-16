import { useCallback, useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { useEffectiveGraphicsProfile } from '../../three/quality';

interface ThreePerfStats {
  activeWebGLContexts: number;
  webglFramesRendered: number;
  activeWebGLLoops: number;
}

/**
 * Reads live Three.js telemetry from window.__GG2D_PERF__ published by ThreeStageManager
 * without statically importing Three.js into the Hub entry bundle.
 */
function readThreePerfStats(): ThreePerfStats {
  try {
    if (typeof window !== 'undefined') {
      const stats = (window as unknown as { __GG2D_PERF__?: ThreePerfStats }).__GG2D_PERF__;
      if (stats) {
        return {
          activeWebGLContexts: stats.activeWebGLContexts ?? 0,
          webglFramesRendered: stats.webglFramesRendered ?? 0,
          activeWebGLLoops: stats.activeWebGLLoops ?? 0,
        };
      }
    }
  } catch {
    // Ignore restricted runtimes
  }
  return {
    activeWebGLContexts: 0,
    webglFramesRendered: 0,
    activeWebGLLoops: 0,
  };
}

export const FPS_HUD_STORAGE_KEY = 'gg2d_fps_hud_v1';
const FPS_HUD_CHANGE_EVENT = 'gg2d:fps-hud-change';

export function getFpsOverlayEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(FPS_HUD_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setFpsOverlayEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FPS_HUD_STORAGE_KEY, enabled ? '1' : '0');
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<boolean>(FPS_HUD_CHANGE_EVENT, { detail: enabled }));
  }
}

export function useFpsOverlayEnabled(): readonly [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabledState] = useState<boolean>(() => getFpsOverlayEnabled());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      setEnabledState(typeof detail === 'boolean' ? detail : getFpsOverlayEnabled());
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === FPS_HUD_STORAGE_KEY) {
        setEnabledState(getFpsOverlayEnabled());
      }
    };

    window.addEventListener(FPS_HUD_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(FPS_HUD_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const update = useCallback((next: boolean) => {
    setFpsOverlayEnabled(next);
  }, []);

  return [enabled, update] as const;
}

export interface FpsToggleButtonProps {
  compact?: boolean;
  className?: string;
}

export function FpsToggleButton({ compact = false, className = '' }: FpsToggleButtonProps) {
  const [enabled, setEnabled] = useFpsOverlayEnabled();

  const title = enabled
    ? 'Tắt bộ đo FPS & WebGL hiệu năng'
    : 'Bật bộ đo FPS & WebGL trực tiếp';

  return (
    <button
      type="button"
      onClick={() => setEnabled(!enabled)}
      title={title}
      aria-label={title}
      aria-pressed={enabled}
      data-fps-toggle={enabled ? 'on' : 'off'}
      className={`inline-flex items-center gap-1 rounded-full border font-extrabold transition-all active:scale-95 cursor-pointer select-none whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px] leading-tight' : 'px-2.5 py-1 text-[11px] leading-tight'
      } ${
        enabled
          ? 'bg-gradient-to-r from-emerald-600 to-cyan-600 text-white border-emerald-300/60 shadow-sm shadow-emerald-500/25'
          : 'bg-slate-800/85 text-slate-100 border-white/25 hover:bg-slate-700/90'
      } ${className}`}
    >
      <Activity
        aria-hidden="true"
        className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'}
      />
      <span>FPS</span>
    </button>
  );
}

interface LivePerfSample {
  fps: number;
  avgFrameMs: number;
  three: ThreePerfStats;
}

function PerfMonitorPillActive() {
  const profile = useEffectiveGraphicsProfile();
  const [sample, setSample] = useState<LivePerfSample>(() => ({
    fps: 60,
    avgFrameMs: 16.7,
    three: readThreePerfStats(),
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    let frameCount = 0;
    let windowStart = performance.now();
    let frameTimeSum = 0;
    let lastTick = windowStart;
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;
      const dt = now - lastTick;
      lastTick = now;

      if (dt > 0 && dt < 500) {
        frameCount += 1;
        frameTimeSum += dt;
      }

      const elapsed = now - windowStart;
      if (elapsed >= 500) {
        const fps = frameCount > 0 ? Math.round((frameCount * 1000) / elapsed) : 0;
        const avgFrameMs = frameCount > 0 ? Math.round((frameTimeSum / frameCount) * 10) / 10 : 0;
        setSample({
          fps,
          avgFrameMs,
          three: readThreePerfStats(),
        });
        frameCount = 0;
        frameTimeSum = 0;
        windowStart = now;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const colorClass =
    sample.fps >= 55
      ? 'border-emerald-400/60 text-emerald-200 bg-slate-950/90'
      : sample.fps >= 40
        ? 'border-amber-400/60 text-amber-200 bg-slate-950/90'
        : 'border-rose-400/70 text-rose-200 bg-slate-950/92';

  const dotClass =
    sample.fps >= 55
      ? 'bg-emerald-400'
      : sample.fps >= 40
        ? 'bg-amber-400'
        : 'bg-rose-400';

  const modeLabel =
    profile.quality === 'off'
      ? '2D'
      : profile.quality === 'high'
        ? '3D Cao'
        : profile.perfMode === 'smooth'
          ? 'Auto·Mượt'
          : 'Auto·3D';

  return (
    <div
      role="status"
      data-perf-monitor-pill="true"
      aria-live="off"
      aria-label={`Bộ đo hiệu năng trực tiếp: ${sample.fps} FPS, ${sample.avgFrameMs.toFixed(1)} mili giây, ${sample.three.activeWebGLContexts} WebGL, chế độ ${modeLabel}`}
      className={`pointer-events-none fixed bottom-2 left-2 z-[60] inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-black tracking-tight shadow-lg select-none ${colorClass}`}
    >
      <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
      <span>{sample.fps} FPS</span>
      <span className="opacity-70">{sample.avgFrameMs.toFixed(1)}ms</span>
      <span className="opacity-50">|</span>
      <span className="text-sky-200">GL:{sample.three.activeWebGLContexts}</span>
      <span className="text-fuchsia-200">Loop:{sample.three.activeWebGLLoops}</span>
      <span className="opacity-50">|</span>
      <span className="text-white/90">{modeLabel}</span>
    </div>
  );
}

/**
 * Live FPS & WebGL performance overlay pill.
 * Default OFF — renders `null` with ZERO requestAnimationFrame overhead when disabled.
 */
export function PerfMonitorPill() {
  const [enabled] = useFpsOverlayEnabled();
  if (!enabled) return null;
  return <PerfMonitorPillActive />;
}
