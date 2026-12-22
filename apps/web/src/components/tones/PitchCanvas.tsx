import React, { useEffect, useRef } from 'react';
import type { ChaoPoint } from '@mandarin-studio/shared/audio';
import { resolveCanvas2DDpr } from '../../utils/perfProfile';
import { THEME_CHANGE_EVENT } from '../../utils/themes';

export interface PitchCanvasProps {
  /** Single-syllable target curve (t ∈ [0,1], chao ∈ [1,5]) */
  targetCurve?: readonly { t: number; chao: number }[];
  /** Optional 2-syllable pair curves (drawn side-by-side in left/right halves) */
  pairTargetCurves?: readonly [
    readonly { t: number; chao: number }[],
    readonly { t: number; chao: number }[],
  ];
  /** Evaluated or live user Chao points */
  userPoints: readonly { t: number; chao: number }[];
  /** Optional live mic RMS level (0..1) */
  liveLevel?: number;
  isRecording?: boolean;
  height?: number;
  leftLabel?: string;
  rightLabel?: string;
}

function sampleCurveAt(curve: readonly { t: number; chao: number }[], targetT: number): number | null {
  if (curve.length === 0) return null;
  if (targetT <= curve[0].t) return curve[0].chao;
  if (targetT >= curve[curve.length - 1].t) return curve[curve.length - 1].chao;
  for (let i = 0; i < curve.length - 1; i++) {
    const a = curve[i];
    const b = curve[i + 1];
    if (targetT >= a.t && targetT <= b.t) {
      const span = b.t - a.t;
      const alpha = span > 1e-6 ? (targetT - a.t) / span : 0;
      return a.chao + (b.chao - a.chao) * alpha;
    }
  }
  return curve[curve.length - 1].chao;
}

function resolveCssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined' || !document.documentElement) return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

export const PitchCanvas: React.FC<PitchCanvasProps> = ({
  targetCurve,
  pairTargetCurves,
  userPoints,
  liveLevel = 0,
  isRecording = false,
  height = 196,
  leftLabel,
  rightLabel,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const draw = () => {
      rafRef.current = null;
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(220, Math.floor(rect.width));
      const cssH = height;
      const dpr = resolveCanvas2DDpr();

      const backingW = Math.round(cssW * dpr);
      const backingH = Math.round(cssH * dpr);
      if (canvas.width !== backingW || canvas.height !== backingH) {
        canvas.width = backingW;
        canvas.height = backingH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const bg = resolveCssVar('--theme-surface-subtle', '#F0E8D8');
      const border = resolveCssVar('--theme-border', '#E2D6C3');
      const mutedInk = resolveCssVar('--theme-muted-ink', '#524B44');
      const accent = resolveCssVar('--theme-accent', '#A81B1B');
      const successColor = resolveCssVar('--theme-success', '#0B5D43');
      const warningColor = resolveCssVar('--theme-warning', '#9A4B06');
      const dangerColor = resolveCssVar('--theme-danger', '#A81B1B');

      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cssW, cssH);

      const padLeft = 34;
      const padRight = 14;
      const padTop = 18;
      const padBottom = 22;
      const plotW = Math.max(80, cssW - padLeft - padRight);
      const plotH = Math.max(60, cssH - padTop - padBottom);

      const toX = (t: number) => padLeft + Math.max(0, Math.min(1, t)) * plotW;
      const toY = (chao: number) => {
        const clamped = Math.max(0.7, Math.min(5.3, chao));
        return padTop + ((5.2 - clamped) / 4.4) * plotH;
      };

      // Chao 1–5 horizontal grid lines
      ctx.font = '600 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (let level = 1; level <= 5; level++) {
        const y = toY(level);
        ctx.beginPath();
        ctx.strokeStyle = border;
        ctx.lineWidth = level === 3 ? 1.2 : 1;
        ctx.setLineDash(level === 3 ? [4, 4] : []);
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        ctx.fillStyle = mutedInk;
        ctx.fillText(String(level), padLeft - 8, y);
      }
      ctx.setLineDash([]);

      // Draw translucent target corridor(s)
      const drawCorridor = (
        curve: readonly { t: number; chao: number }[],
        tOffset: number,
        tScale: number
      ) => {
        if (curve.length < 2) return;
        const halfBand = 0.52;

        ctx.beginPath();
        for (let i = 0; i < curve.length; i++) {
          const x = toX(tOffset + curve[i].t * tScale);
          const y = toY(Math.min(5.2, curve[i].chao + halfBand));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = curve.length - 1; i >= 0; i--) {
          const x = toX(tOffset + curve[i].t * tScale);
          const y = toY(Math.max(0.8, curve[i].chao - halfBand));
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(29, 78, 216, 0.13)';
        ctx.fill();

        // Ideal centerline
        ctx.beginPath();
        for (let i = 0; i < curve.length; i++) {
          const x = toX(tOffset + curve[i].t * tScale);
          const y = toY(curve[i].chao);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(29, 78, 216, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      };

      if (pairTargetCurves) {
        // Midpoint split line for 2-syllable pair
        const midX = toX(0.5);
        ctx.beginPath();
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.moveTo(midX, padTop);
        ctx.lineTo(midX, padTop + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        drawCorridor(pairTargetCurves[0], 0.02, 0.45);
        drawCorridor(pairTargetCurves[1], 0.53, 0.45);

        ctx.fillStyle = mutedInk;
        ctx.font = '600 11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        if (leftLabel) ctx.fillText(leftLabel, toX(0.25), cssH - 8);
        if (rightLabel) ctx.fillText(rightLabel, toX(0.75), cssH - 8);
      } else if (targetCurve) {
        drawCorridor(targetCurve, 0.04, 0.92);
        if (leftLabel) {
          ctx.fillStyle = mutedInk;
          ctx.font = '600 11px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(leftLabel, toX(0.5), cssH - 8);
        }
      }

      // Draw live / evaluated color-coded user pitch contour
      if (userPoints.length >= 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3.5;

        for (let i = 1; i < userPoints.length; i++) {
          const prev = userPoints[i - 1];
          const cur = userPoints[i];
          // Avoid connecting across huge split gap in pair mode
          if (cur.t - prev.t > 0.16) continue;

          let targetChao: number | null = null;
          if (pairTargetCurves) {
            if (cur.t < 0.5) {
              targetChao = sampleCurveAt(pairTargetCurves[0], Math.min(1, cur.t / 0.48));
            } else {
              targetChao = sampleCurveAt(pairTargetCurves[1], Math.max(0, (cur.t - 0.52) / 0.48));
            }
          } else if (targetCurve) {
            targetChao = sampleCurveAt(targetCurve, cur.t);
          }

          let strokeColor = accent;
          if (targetChao !== null) {
            const dist = Math.abs(cur.chao - targetChao);
            if (dist <= 0.65) strokeColor = successColor;
            else if (dist <= 1.25) strokeColor = warningColor;
            else strokeColor = dangerColor;
          }

          ctx.beginPath();
          ctx.strokeStyle = strokeColor;
          ctx.moveTo(toX(pairTargetCurves ? prev.t : 0.04 + prev.t * 0.92), toY(prev.chao));
          ctx.lineTo(toX(pairTargetCurves ? cur.t : 0.04 + cur.t * 0.92), toY(cur.chao));
          ctx.stroke();
        }

        // Endpoint dot
        const last = userPoints[userPoints.length - 1];
        const lx = toX(pairTargetCurves ? last.t : 0.04 + last.t * 0.92);
        const ly = toY(last.chao);
        ctx.beginPath();
        ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
      }

      // Subtle top-right live mic meter bar while recording
      if (isRecording) {
        const barW = 56;
        const barH = 6;
        const bx = cssW - padRight - barW;
        const by = 6;
        ctx.fillStyle = border;
        ctx.fillRect(bx, by, barW, barH);
        const fillW = Math.min(barW, Math.max(4, liveLevel * 420));
        ctx.fillStyle = successColor;
        ctx.fillRect(bx, by, fillW, barH);
      }

      ctx.restore();
    };

    const scheduleDraw = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(draw);
    };

    scheduleDraw();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(scheduleDraw);
      ro.observe(container);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener(THEME_CHANGE_EVENT, scheduleDraw);
    }

    return () => {
      if (ro) ro.disconnect();
      if (typeof window !== 'undefined') {
        window.removeEventListener(THEME_CHANGE_EVENT, scheduleDraw);
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [targetCurve, pairTargetCurves, userPoints, liveLevel, isRecording, height, leftLabel, rightLabel]);

  const captionText = isRecording
    ? 'Đang thu giọng trực tiếp — giữ đều luồng hơi theo dải cao độ mục tiêu...'
    : userPoints.length >= 2
      ? 'Đường xanh lá: khớp chuẩn Chao 1–5 · Cam/Đỏ: lệch cao độ cần chỉnh'
      : 'Bấm Ghi âm và nói để vẽ đường cao độ giọng bạn (không che đường mẫu)';

  return (
    <div
      ref={containerRef}
      className="w-full overflow-hidden rounded-xl border"
      style={{ borderColor: 'var(--theme-border)' }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: `${height}px`, display: 'block' }}
        aria-label="Biểu đồ đường cao độ thanh điệu Chao 1 đến 5"
      />
      <div
        className="px-3 py-1.5 border-t text-[11px] font-medium flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--theme-surface)',
          borderColor: 'var(--theme-border)',
          color: isRecording ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
        }}
      >
        <span>{captionText}</span>
        <span className="tabular-nums shrink-0 font-semibold">Thang Chao 1–5</span>
      </div>
    </div>
  );
};

export type { ChaoPoint };
