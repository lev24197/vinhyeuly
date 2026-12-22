import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import {
  HANZI_SPACE_SIZE,
  computeStrokeWidths,
  evaluateSequentialStroke,
  scoreCharacterFreehand,
  scoreCompletedGuidedCharacter,
  smoothPointerPoints,
  toQuadraticSegments,
} from '@mandarin-studio/shared/hanzi';
import type {
  GridStyle,
  HanziGradeResult,
  NormalizedHanziData,
  Point2D,
  RawPointerPoint,
  SingleStrokeEvalResult,
  WritingMode,
} from '@mandarin-studio/shared/hanzi';
import { resolveCanvas2DDpr } from '../../utils/perfProfile';
import { soundManager } from '../../utils/sound';
import { THEME_CHANGE_EVENT } from '../../utils/themes';
import { StrokeAnimatorSvg, renderHanziGridSvg } from './StrokeAnimatorSvg';

export interface HanziCanvasProps {
  data: NormalizedHanziData;
  mode: WritingMode;
  gridStyle: GridStyle;
  highlightRadical: boolean;
  onToggleRadical: () => void;
  selectedDiffStroke: number | null;
  onSelectDiffStroke: (refIndex: number | null) => void;
  onGradeComplete: (result: HanziGradeResult) => void;
  gradeResult: HanziGradeResult | null;
  onClearGrade: () => void;
}

interface StoredUserStroke {
  points: RawPointerPoint[];
  colorOverride?: string;
}

function getScoreStrokeCssVar(score: number): string {
  if (score >= 80) return 'var(--theme-success)';
  if (score >= 55) return 'var(--theme-warning)';
  return 'var(--theme-danger)';
}

function getScoreSoftCssVar(score: number): string {
  if (score >= 80) return 'var(--theme-success-soft)';
  if (score >= 55) return 'var(--theme-warning-soft)';
  return 'var(--theme-danger-soft)';
}

function resolveCssColorVar(varName: string, fallback: string): string {
  if (typeof document === 'undefined' || !document.documentElement) return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return val || fallback;
}

function resolveScoreCanvasColor(score: number): string {
  if (score >= 80) return resolveCssColorVar('--theme-success', '#0B5D43');
  if (score >= 55) return resolveCssColorVar('--theme-warning', '#9A4B06');
  return resolveCssColorVar('--theme-danger', '#A81B1B');
}

function pointsToSvgPolyline(points: readonly Point2D[]): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function drawCalligraphyStroke(
  ctx: CanvasRenderingContext2D,
  rawPoints: readonly RawPointerPoint[],
  scaleToPx: number,
  color: string,
  opacity: number
): void {
  if (rawPoints.length === 0) return;

  const smoothed = smoothPointerPoints(rawPoints, 0.45);
  const widths = computeStrokeWidths(smoothed, 38, 0.42, 1.18);
  const segments = toQuadraticSegments(smoothed, widths, 34);

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (smoothed.length === 1) {
    const p = smoothed[0];
    const r = ((widths[0] ?? 32) * 0.5) * scaleToPx;
    ctx.beginPath();
    ctx.arc(p.x * scaleToPx, p.y * scaleToPx, Math.max(1.5, r), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Variable-width smooth quadratic calligraphy strokes without shadowBlur or roundRect
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const avgW = ((seg.widthStart + seg.widthEnd) * 0.5) * scaleToPx;
    ctx.lineWidth = Math.max(2, avgW);
    ctx.beginPath();
    ctx.moveTo(seg.p0.x * scaleToPx, seg.p0.y * scaleToPx);
    ctx.quadraticCurveTo(
      seg.cp.x * scaleToPx,
      seg.cp.y * scaleToPx,
      seg.p1.x * scaleToPx,
      seg.p1.y * scaleToPx
    );
    ctx.stroke();
  }

  ctx.restore();
}

export const HanziCanvas: React.FC<HanziCanvasProps> = ({
  data,
  mode,
  gridStyle,
  highlightRadical,
  onToggleRadical,
  selectedDiffStroke,
  onSelectDiffStroke,
  onGradeComplete,
  gradeResult,
  onClearGrade,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [completedStrokes, setCompletedStrokes] = useState<StoredUserStroke[]>([]);
  const [currentStrokeIndex, setCurrentStrokeIndex] = useState<number>(0);
  const [seqResults, setSeqResults] = useState<SingleStrokeEvalResult[]>([]);
  const [attemptCounts, setAttemptCounts] = useState<number[]>([]);
  const [lastLiveEval, setLastLiveEval] = useState<SingleStrokeEvalResult | null>(null);
  const [showGuidedHintOutline, setShowGuidedHintOutline] = useState<boolean>(false);
  const [showDiffOverlay, setShowDiffOverlay] = useState<boolean>(true);
  const [canvasCssSize, setCanvasCssSize] = useState<number>(340);

  // Refs for 60fps pointer capture without React re-renders per pointermove
  const activePointerIdRef = useRef<number | null>(null);
  const activeStrokePtsRef = useRef<RawPointerPoint[]>([]);
  const drawRafRef = useRef<number | null>(null);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failedAttemptsOnCurrentRef = useRef<number>(0);

  const resetCanvasState = useCallback(() => {
    activePointerIdRef.current = null;
    activeStrokePtsRef.current = [];
    failedAttemptsOnCurrentRef.current = 0;
    setCompletedStrokes([]);
    setCurrentStrokeIndex(0);
    setSeqResults([]);
    setAttemptCounts([]);
    setLastLiveEval(null);
    setShowGuidedHintOutline(false);
    setShowDiffOverlay(true);
    onSelectDiffStroke(null);
    onClearGrade();
    if (hintTimerRef.current !== null) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, [onClearGrade, onSelectDiffStroke]);

  // Reset cleanly whenever target char or writing mode changes
  useEffect(() => {
    resetCanvasState();
  }, [data.char, mode, resetCanvasState]);

  // Cleanup any rAF & timeout on unmount
  useEffect(() => {
    return () => {
      if (drawRafRef.current !== null) {
        cancelAnimationFrame(drawRafRef.current);
        drawRafRef.current = null;
      }
      if (hintTimerRef.current !== null) {
        clearTimeout(hintTimerRef.current);
        hintTimerRef.current = null;
      }
    };
  }, []);

  // Sync canvas logical CSS size via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mode === 'demo') return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setCanvasCssSize(Math.round(rect.width));
      }
    };
    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateSize, { passive: true });
    return () => window.removeEventListener('resize', updateSize);
  }, [mode]);

  // Extra iOS Safari scroll/rubber-band guard on canvas touchmove
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || mode === 'demo') return;

    const preventTouchScroll = (ev: TouchEvent) => {
      if (ev.cancelable) {
        ev.preventDefault();
      }
    };
    canvas.addEventListener('touchmove', preventTouchScroll, { passive: false });
    return () => {
      canvas.removeEventListener('touchmove', preventTouchScroll);
    };
  }, [mode]);

  const resolveInkColor = useCallback((): string => {
    if (typeof document === 'undefined') return '#1c1917';
    const val = getComputedStyle(document.documentElement)
      .getPropertyValue('--theme-ink')
      .trim();
    return val || '#1c1917';
  }, []);

  // Build map userStrokeIdx -> score tier when Visual Diff Overlay is active
  const diffUserStrokeScores = useMemo(() => {
    if (!gradeResult || !showDiffOverlay) return null;
    const map = new Map<number, { score: number; refIndex: number }>();
    for (const s of gradeResult.strokes) {
      if (s.userIndex !== null) {
        map.set(s.userIndex, {
          score: s.score,
          refIndex: s.refIndex,
        });
      }
    }
    return map;
  }, [gradeResult, showDiffOverlay]);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = resolveCanvas2DDpr();
    const cssSize = Math.max(120, canvasCssSize);
    const backing = Math.round(cssSize * dpr);

    if (canvas.width !== backing || canvas.height !== backing) {
      canvas.width = backing;
      canvas.height = backing;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, backing, backing);
    const scaleToPx = backing / HANZI_SPACE_SIZE;
    const defaultInk = resolveInkColor();

    // Draw completed user strokes
    for (let i = 0; i < completedStrokes.length; i++) {
      const stroke = completedStrokes[i];
      let color = stroke.colorOverride ?? defaultInk;
      let opacity = 0.96;

      if (diffUserStrokeScores) {
        const mapped = diffUserStrokeScores.get(i);
        if (mapped) {
          color = resolveScoreCanvasColor(mapped.score);
          if (selectedDiffStroke !== null && mapped.refIndex !== selectedDiffStroke) {
            opacity = 0.16;
          }
        } else {
          // Extra unmatched stroke shown in semantic danger color
          color = resolveCssColorVar('--theme-danger', '#A81B1B');
          opacity = selectedDiffStroke !== null ? 0.12 : 0.55;
        }
      }

      drawCalligraphyStroke(ctx, stroke.points, scaleToPx, color, opacity);
    }

    // Draw live stroke currently under finger/Apple Pencil/mouse
    if (activeStrokePtsRef.current.length > 0) {
      drawCalligraphyStroke(ctx, activeStrokePtsRef.current, scaleToPx, defaultInk, 0.96);
    }
  }, [
    canvasCssSize,
    completedStrokes,
    diffUserStrokeScores,
    resolveInkColor,
    selectedDiffStroke,
  ]);

  useEffect(() => {
    if (mode !== 'demo') {
      redrawCanvas();
    }
  }, [mode, redrawCanvas]);

  // Repaint ink immediately if the user switches between light/dark studio themes
  useEffect(() => {
    if (mode === 'demo' || typeof window === 'undefined') return;
    const onThemeChange = () => redrawCanvas();
    window.addEventListener(THEME_CHANGE_EVENT, onThemeChange);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, onThemeChange);
  }, [mode, redrawCanvas]);

  const scheduleRedraw = useCallback(() => {
    if (drawRafRef.current !== null) return;
    drawRafRef.current = requestAnimationFrame(() => {
      drawRafRef.current = null;
      redrawCanvas();
    });
  }, [redrawCanvas]);

  const toHanziPoint = useCallback(
    (e: PointerEvent | React.PointerEvent<HTMLCanvasElement>): RawPointerPoint | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        x: ((e.clientX - rect.left) / rect.width) * HANZI_SPACE_SIZE,
        y: ((e.clientY - rect.top) / rect.height) * HANZI_SPACE_SIZE,
        t: e.timeStamp || Date.now(),
        pressure: e.pressure,
        pointerType: e.pointerType,
      };
    },
    []
  );

  const triggerGuidedHintFlash = useCallback(() => {
    setShowGuidedHintOutline(true);
    if (hintTimerRef.current !== null) {
      clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = setTimeout(() => {
      setShowGuidedHintOutline(false);
      hintTimerRef.current = null;
    }, 1800);
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (mode === 'demo') return;
      // Ignore secondary touches / palm rests while a stroke is active
      if (activePointerIdRef.current !== null) return;
      // If user already graded in Trace/Guided and finished, ignore until they clear/replay
      if ((mode === 'trace' || mode === 'guided') && gradeResult) return;

      // In Freehand mode, starting a new stroke after grading clears the previous overlay cleanly
      if (mode === 'freehand' && gradeResult) {
        onClearGrade();
        onSelectDiffStroke(null);
      }

      const pt = toHanziPoint(e);
      if (!pt) return;

      activePointerIdRef.current = e.pointerId;
      activeStrokePtsRef.current = [pt];
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Safe fallback on browsers without setPointerCapture
      }
      scheduleRedraw();
    },
    [mode, gradeResult, onClearGrade, onSelectDiffStroke, toHanziPoint, scheduleRedraw]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      const nativeEv = e.nativeEvent;
      const events =
        typeof nativeEv.getCoalescedEvents === 'function'
          ? nativeEv.getCoalescedEvents()
          : [nativeEv];

      for (const ev of events) {
        const pt = toHanziPoint(ev);
        if (pt) {
          activeStrokePtsRef.current.push(pt);
        }
      }
      scheduleRedraw();
    },
    [toHanziPoint, scheduleRedraw]
  );

  const finishActiveStroke = useCallback(
    (pointerId: number, cancelled: boolean) => {
      if (activePointerIdRef.current !== pointerId) return;
      activePointerIdRef.current = null;

      const drawn = activeStrokePtsRef.current;
      activeStrokePtsRef.current = [];

      if (cancelled || drawn.length < 2) {
        scheduleRedraw();
        return;
      }

      if (mode === 'freehand') {
        setCompletedStrokes((prev) => [...prev, { points: drawn }]);
        soundManager.playStrokeSnap();
        return;
      }

      // Sequential modes: Trace & Guided
      const passThreshold = mode === 'trace' ? 58 : 52;
      const evalRes = evaluateSequentialStroke(drawn, currentStrokeIndex, data, passThreshold);
      setLastLiveEval(evalRes);

      if (evalRes.passed) {
        const nextCompleted = [
          ...completedStrokes,
          { points: drawn, colorOverride: undefined },
        ];
        const nextSeqResults = [...seqResults, evalRes];
        const nextAttempts = [...attemptCounts, failedAttemptsOnCurrentRef.current + 1];

        failedAttemptsOnCurrentRef.current = 0;
        setShowGuidedHintOutline(false);
        setCompletedStrokes(nextCompleted);
        setSeqResults(nextSeqResults);
        setAttemptCounts(nextAttempts);

        if (currentStrokeIndex + 1 >= data.strokeCount) {
          const finalGrade = scoreCompletedGuidedCharacter(
            nextSeqResults,
            nextCompleted.map((s) => s.points),
            data,
            mode === 'trace' ? 'trace' : 'guided',
            nextAttempts
          );
          soundManager.playCharComplete();
          onGradeComplete(finalGrade);
        } else {
          soundManager.playStrokeSnap();
          setCurrentStrokeIndex((idx) => idx + 1);
        }
      } else {
        failedAttemptsOnCurrentRef.current += 1;
        soundManager.playWrong();
        if (mode === 'guided' && failedAttemptsOnCurrentRef.current >= 2) {
          triggerGuidedHintFlash();
        }
        scheduleRedraw();
      }
    },
    [
      mode,
      currentStrokeIndex,
      data,
      completedStrokes,
      seqResults,
      attemptCounts,
      onGradeComplete,
      scheduleRedraw,
      triggerGuidedHintFlash,
    ]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      finishActiveStroke(e.pointerId, false);
    },
    [finishActiveStroke]
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      finishActiveStroke(e.pointerId, true);
    },
    [finishActiveStroke]
  );

  const handleUndo = useCallback(() => {
    if (mode !== 'freehand' || completedStrokes.length === 0) return;
    setCompletedStrokes((prev) => prev.slice(0, -1));
    if (gradeResult) {
      onClearGrade();
      onSelectDiffStroke(null);
    }
  }, [mode, completedStrokes.length, gradeResult, onClearGrade, onSelectDiffStroke]);

  const handleGradeFreehand = useCallback(() => {
    const result = scoreCharacterFreehand(
      completedStrokes.map((s) => s.points),
      data,
      'freehand'
    );
    if (result.totalScore >= 70) {
      soundManager.playCharComplete();
    } else {
      soundManager.playWrong();
    }
    setShowDiffOverlay(true);
    onSelectDiffStroke(null);
    onGradeComplete(result);
  }, [completedStrokes, data, onGradeComplete, onSelectDiffStroke]);

  if (mode === 'demo') {
    return (
      <StrokeAnimatorSvg
        data={data}
        gridStyle={gridStyle}
        highlightRadical={highlightRadical}
        onToggleRadical={onToggleRadical}
      />
    );
  }

  const activeRefStroke =
    !gradeResult && currentStrokeIndex < data.strokeCount
      ? data.strokes[currentStrokeIndex]
      : null;

  const activeStartPt = activeRefStroke?.points[0] ?? null;
  const activeDirPt =
    activeRefStroke && activeRefStroke.resampled.length > 8
      ? activeRefStroke.resampled[Math.min(10, activeRefStroke.resampled.length - 1)]
      : null;

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Unified Writing Frame: SVG Guide Layer + PointerEvent Canvas Layer */}
      <div
        ref={containerRef}
        className="relative w-full max-w-[360px] aspect-square rounded-2xl overflow-hidden shadow-sm"
        style={{
          backgroundColor: 'var(--theme-surface)',
          border: '2px solid var(--theme-border)',
        }}
      >
        {/* Underlay SVG: Grid + Mode Outlines + Visual Diff Reference */}
        <svg
          viewBox="0 0 1024 1024"
          className="absolute inset-0 w-full h-full pointer-events-none select-none"
          aria-hidden="true"
        >
          {renderHanziGridSvg(gridStyle)}

          <g transform="scale(1, -1) translate(0, -900)">
            {/* Trace mode: full faint reference outline + highlighted active stroke */}
            {mode === 'trace' &&
              !gradeResult &&
              data.strokes.map((stroke) => {
                const isActive = stroke.index === currentStrokeIndex;
                const isDone = stroke.index < currentStrokeIndex;
                return (
                  <path
                    key={`trace-${stroke.index}`}
                    d={stroke.strokePath}
                    fill={
                      isActive
                        ? 'var(--theme-accent)'
                        : highlightRadical && stroke.isRadical
                          ? 'var(--theme-accent)'
                          : 'var(--theme-muted-ink)'
                    }
                    opacity={isActive ? 0.34 : isDone ? 0.08 : 0.16}
                  />
                );
              })}

            {/* Guided mode: flash ONLY active stroke outline when user requests hint or misses 2x */}
            {mode === 'guided' && !gradeResult && showGuidedHintOutline && activeRefStroke && (
              <path
                d={activeRefStroke.strokePath}
                fill="var(--theme-accent)"
                opacity="0.32"
              />
            )}

            {/* Post-Grade Visual Diff Overlay: ideal character strokes color-coded by per-stroke % */}
            {gradeResult &&
              showDiffOverlay &&
              data.strokes.map((stroke) => {
                const detail = gradeResult.strokes[stroke.index];
                const isIsolated =
                  selectedDiffStroke !== null && selectedDiffStroke !== stroke.index;
                const fillColor = detail
                  ? getScoreStrokeCssVar(detail.score)
                  : 'var(--theme-muted-ink)';
                return (
                  <path
                    key={`diff-${stroke.index}`}
                    d={stroke.strokePath}
                    fill={fillColor}
                    opacity={isIsolated ? 0.08 : selectedDiffStroke === stroke.index ? 0.36 : 0.22}
                  />
                );
              })}
          </g>

          {/* Active stroke directional dashed median & start dot (Trace / Guided) */}
          {!gradeResult && (mode === 'trace' || mode === 'guided') && activeRefStroke && activeStartPt && (
            <g>
              {(mode === 'trace' || showGuidedHintOutline) && (
                <polyline
                  points={pointsToSvgPolyline(activeRefStroke.resampled)}
                  fill="none"
                  stroke="var(--theme-accent)"
                  strokeWidth="12"
                  strokeDasharray="24 18"
                  strokeLinecap="round"
                  opacity="0.7"
                />
              )}
              <circle
                cx={activeStartPt.x}
                cy={activeStartPt.y}
                r="26"
                fill="var(--theme-accent)"
                opacity="0.22"
              />
              <circle
                cx={activeStartPt.x}
                cy={activeStartPt.y}
                r="14"
                fill="var(--theme-accent)"
                stroke="var(--theme-surface)"
                strokeWidth="4"
              />
              {mode === 'trace' && activeDirPt && (
                <line
                  x1={activeStartPt.x}
                  y1={activeStartPt.y}
                  x2={activeDirPt.x}
                  y2={activeDirPt.y}
                  stroke="var(--theme-accent)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  opacity="0.8"
                />
              )}
            </g>
          )}

          {/* Post-grade isolated stroke dashed ideal median arrow */}
          {gradeResult && showDiffOverlay && selectedDiffStroke !== null && data.strokes[selectedDiffStroke] && (
            <g>
              <polyline
                points={pointsToSvgPolyline(data.strokes[selectedDiffStroke].resampled)}
                fill="none"
                stroke="var(--theme-accent)"
                strokeWidth="14"
                strokeDasharray="24 16"
                strokeLinecap="round"
                opacity="0.9"
              />
              <circle
                cx={data.strokes[selectedDiffStroke].points[0].x}
                cy={data.strokes[selectedDiffStroke].points[0].y}
                r="18"
                fill="var(--theme-accent)"
                stroke="var(--theme-surface)"
                strokeWidth="4"
              />
            </g>
          )}
        </svg>

        {/* Interactive Calligraphy Ink Canvas Layer */}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          className="hanzi-canvas absolute inset-0 w-full h-full cursor-crosshair"
          aria-label={`Bảng luyện viết chữ ${data.char}`}
        />

        {/* Top-right stroke counter pill */}
        <div
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-xs font-semibold pointer-events-none"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            border: '1px solid var(--theme-border)',
            color: 'var(--theme-ink)',
          }}
        >
          {gradeResult
            ? `Xong ${data.strokeCount} / ${data.strokeCount}`
            : mode === 'freehand'
              ? `Đã viết ${completedStrokes.length} / ${data.strokeCount} nét`
              : `Nét ${Math.min(currentStrokeIndex + 1, data.strokeCount)} / ${data.strokeCount}`}
        </div>
      </div>

      {/* Live Per-Stroke Feedback Banner (Trace / Guided) */}
      {(mode === 'trace' || mode === 'guided') && lastLiveEval && !gradeResult && (
        <div
          className="w-full max-w-[360px] px-3.5 py-2 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 animate-pop-in"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: lastLiveEval.passed ? 'var(--theme-success)' : 'var(--theme-danger)',
            color: 'var(--theme-ink)',
          }}
        >
          <span className="leading-snug">{lastLiveEval.feedbackVi}</span>
          <span
            className="tabular-nums shrink-0 font-bold px-2 py-0.5 rounded-lg border"
            style={{
              backgroundColor: getScoreSoftCssVar(lastLiveEval.score),
              borderColor: getScoreStrokeCssVar(lastLiveEval.score),
              color: getScoreStrokeCssVar(lastLiveEval.score),
            }}
          >
            {lastLiveEval.score}%
          </span>
        </div>
      )}

      {/* Canvas Action Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2 w-full max-w-[360px]">
        {mode === 'freehand' && (
          <button
            type="button"
            onClick={handleUndo}
            disabled={completedStrokes.length === 0}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          >
            <Undo2 className="w-4 h-4" />
            <span>Hoàn tác</span>
          </button>
        )}

        <button
          type="button"
          onClick={resetCanvasState}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-ink)',
          }}
        >
          <RotateCcw className="w-4 h-4" />
          <span>Viết lại</span>
        </button>

        {mode === 'guided' && !gradeResult && (
          <button
            type="button"
            onClick={triggerGuidedHintFlash}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent-soft)',
              borderColor: 'var(--theme-accent)',
              color: 'var(--theme-accent)',
            }}
          >
            <Lightbulb className="w-4 h-4" />
            <span>Gợi ý nét {currentStrokeIndex + 1}</span>
          </button>
        )}

        {mode === 'freehand' && (
          <button
            type="button"
            onClick={handleGradeFreehand}
            disabled={completedStrokes.length === 0}
            className="studio-press inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs disabled:opacity-40 cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Chấm điểm %</span>
          </button>
        )}

        {gradeResult && (
          <button
            type="button"
            onClick={() => setShowDiffOverlay((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer"
            style={{
              backgroundColor: showDiffOverlay
                ? 'var(--theme-accent-soft)'
                : 'var(--theme-surface)',
              borderColor: showDiffOverlay ? 'var(--theme-accent)' : 'var(--theme-border)',
              color: showDiffOverlay ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
            }}
          >
            {showDiffOverlay ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span>{showDiffOverlay ? 'Ẩn nét mẫu' : 'Hiện nét mẫu'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
