import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward, Sparkles } from 'lucide-react';
import type { GridStyle, NormalizedHanziData } from '@mandarin-studio/shared/hanzi';
import { usePrefersReducedMotion } from '../../utils/perfProfile';

export interface StrokeAnimatorSvgProps {
  data: NormalizedHanziData;
  gridStyle: GridStyle;
  highlightRadical: boolean;
  onToggleRadical?: () => void;
  showStrokeNumbers?: boolean;
  autoPlay?: boolean;
}

const SPEEDS = [0.5, 1, 1.5] as const;
type PlaybackSpeed = (typeof SPEEDS)[number];

function rawMedianToSvgPath(rawMedian: readonly [number, number][]): string {
  if (rawMedian.length === 0) return '';
  let d = `M ${rawMedian[0][0]} ${rawMedian[0][1]}`;
  for (let i = 1; i < rawMedian.length; i++) {
    d += ` L ${rawMedian[i][0]} ${rawMedian[i][1]}`;
  }
  return d;
}

export function renderHanziGridSvg(gridStyle: GridStyle): React.ReactNode {
  if (gridStyle === 'blank') return null;
  const guideStroke = 'var(--theme-grid-guide)';

  return (
    <g aria-hidden="true">
      <rect
        x="16"
        y="16"
        width="992"
        height="992"
        rx="20"
        fill="none"
        stroke={guideStroke}
        strokeWidth="6"
      />
      {(gridStyle === 'mizige' || gridStyle === 'tianzige') && (
        <>
          <line
            x1="512"
            y1="16"
            x2="512"
            y2="1008"
            stroke={guideStroke}
            strokeWidth="4"
            strokeDasharray="18 16"
          />
          <line
            x1="16"
            y1="512"
            x2="1008"
            y2="512"
            stroke={guideStroke}
            strokeWidth="4"
            strokeDasharray="18 16"
          />
        </>
      )}
      {gridStyle === 'mizige' && (
        <>
          <line
            x1="16"
            y1="16"
            x2="1008"
            y2="1008"
            stroke={guideStroke}
            strokeWidth="3"
            strokeDasharray="14 18"
            opacity="0.72"
          />
          <line
            x1="1008"
            y1="16"
            x2="16"
            y2="1008"
            stroke={guideStroke}
            strokeWidth="3"
            strokeDasharray="14 18"
            opacity="0.72"
          />
        </>
      )}
      {gridStyle === 'huigongge' && (
        <>
          <rect
            x="220"
            y="184"
            width="584"
            height="656"
            fill="none"
            stroke={guideStroke}
            strokeWidth="4"
            strokeDasharray="18 14"
          />
          <line
            x1="512"
            y1="184"
            x2="512"
            y2="840"
            stroke={guideStroke}
            strokeWidth="3"
            strokeDasharray="12 14"
            opacity="0.6"
          />
          <line
            x1="220"
            y1="512"
            x2="804"
            y2="512"
            stroke={guideStroke}
            strokeWidth="3"
            strokeDasharray="12 14"
            opacity="0.6"
          />
        </>
      )}
    </g>
  );
}

export const StrokeAnimatorSvg: React.FC<StrokeAnimatorSvgProps> = ({
  data,
  gridStyle,
  highlightRadical,
  onToggleRadical,
  showStrokeNumbers = true,
  autoPlay = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const reducedMotion = usePrefersReducedMotion();

  const [isPlaying, setIsPlaying] = useState<boolean>(autoPlay && !reducedMotion);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [activeStrokeIdx, setActiveStrokeIdx] = useState<number>(0);
  const [strokeProgress, setStrokeProgress] = useState<number>(reducedMotion ? 1 : 0);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const pauseDelayRef = useRef<number>(0);

  const strokePathsInfo = useMemo(
    () =>
      data.strokes.map((s) => {
        const rawPath = rawMedianToSvgPath(s.rawMedian);
        const totalLen = Math.max(s.arcLength + 240, 260);
        const startPt = s.points[0] ?? { x: 512, y: 512 };
        const tipPt = s.resampled[Math.min(6, s.resampled.length - 1)] ?? startPt;
        const angleDeg = (Math.atan2(tipPt.y - startPt.y, tipPt.x - startPt.x) * 180) / Math.PI;
        return {
          rawPath,
          totalLen,
          startPt,
          angleDeg,
        };
      }),
    [data]
  );

  // Reset animation whenever target character changes
  useEffect(() => {
    setActiveStrokeIdx(0);
    setStrokeProgress(reducedMotion ? 1 : 0);
    pauseDelayRef.current = 0;
    lastTsRef.current = null;
    setIsPlaying(autoPlay && !reducedMotion);
  }, [data.char, autoPlay, reducedMotion]);

  // Smooth rAF stroke-by-stroke animation loop
  useEffect(() => {
    if (!isPlaying || data.strokeCount === 0) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTsRef.current = null;
      return;
    }

    const tick = (now: number) => {
      const dt = lastTsRef.current === null ? 16 : Math.min(64, now - lastTsRef.current);
      lastTsRef.current = now;

      if (pauseDelayRef.current > 0) {
        pauseDelayRef.current = Math.max(0, pauseDelayRef.current - dt);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      setStrokeProgress((prev) => {
        const stroke = data.strokes[activeStrokeIdx];
        // Proportional duration so short dots animate crisply and long strokes feel natural
        const baseMs = stroke ? Math.max(360, Math.min(920, 260 + stroke.arcLength * 0.72)) : 550;
        const delta = (dt * speed) / baseMs;
        const next = prev + delta;

        if (next >= 1) {
          if (activeStrokeIdx + 1 < data.strokeCount) {
            pauseDelayRef.current = Math.round(200 / speed);
            setActiveStrokeIdx((idx) => Math.min(data.strokeCount - 1, idx + 1));
            return 0;
          }
          // Finished last stroke -> pause briefly then stop cleanly
          setIsPlaying(false);
          return 1;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTsRef.current = null;
    };
  }, [isPlaying, activeStrokeIdx, speed, data]);

  const handleReplay = useCallback(() => {
    pauseDelayRef.current = 0;
    lastTsRef.current = null;
    setActiveStrokeIdx(0);
    setStrokeProgress(reducedMotion ? 1 : 0);
    setIsPlaying(!reducedMotion);
  }, [reducedMotion]);

  const handleTogglePlay = useCallback(() => {
    if (!isPlaying && activeStrokeIdx >= data.strokeCount - 1 && strokeProgress >= 0.99) {
      handleReplay();
      return;
    }
    setIsPlaying((p) => !p);
  }, [isPlaying, activeStrokeIdx, data.strokeCount, strokeProgress, handleReplay]);

  const handleStep = useCallback(
    (dir: -1 | 1) => {
      setIsPlaying(false);
      setActiveStrokeIdx((idx) => {
        const next = Math.max(0, Math.min(data.strokeCount - 1, idx + dir));
        return next;
      });
      setStrokeProgress(1);
    },
    [data.strokeCount]
  );

  const activeStroke = data.strokes[activeStrokeIdx];
  const activeDotPoint = useMemo(() => {
    if (!activeStroke || activeStroke.resampled.length === 0) return null;
    const idx = Math.min(
      activeStroke.resampled.length - 1,
      Math.max(0, Math.floor(strokeProgress * (activeStroke.resampled.length - 1)))
    );
    return activeStroke.resampled[idx];
  }, [activeStroke, strokeProgress]);

  const hasRadical = data.radStrokes.length > 0;

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div
        className="relative w-full max-w-[360px] aspect-square rounded-2xl overflow-hidden shadow-sm"
        style={{
          backgroundColor: 'var(--theme-surface)',
          border: '2px solid var(--theme-border)',
        }}
      >
        <svg
          viewBox="0 0 1024 1024"
          className="w-full h-full block select-none"
          role="img"
          aria-label={`Hoạt ảnh bút thuận chữ ${data.char} (${data.strokeCount} nét)`}
        >
          <defs>
            {data.strokes.map((stroke) => (
              <clipPath key={stroke.index} id={`${uid}-clip-${stroke.index}`}>
                <path d={stroke.strokePath} />
              </clipPath>
            ))}
          </defs>

          {renderHanziGridSvg(gridStyle)}

          {/* Raw Make Me a Hanzi coordinate group: scale(1, -1) translate(0, -900) maps Y up -> top-down */}
          <g transform="scale(1, -1) translate(0, -900)">
            {/* Faint background character outline */}
            {data.strokes.map((stroke) => (
              <path
                key={`bg-${stroke.index}`}
                d={stroke.strokePath}
                fill="var(--theme-muted-ink)"
                opacity="0.14"
              />
            ))}

            {/* Completed & currently animating strokes clipped cleanly to calligraphy vector outline */}
            {data.strokes.map((stroke, idx) => {
              if (idx > activeStrokeIdx) return null;
              const info = strokePathsInfo[idx];
              const isCurrent = idx === activeStrokeIdx;
              const strokeColor =
                highlightRadical && stroke.isRadical
                  ? 'var(--theme-accent)'
                  : isCurrent
                    ? 'var(--theme-accent-strong)'
                    : 'var(--theme-ink)';

              if (!isCurrent || strokeProgress >= 0.999) {
                return <path key={`done-${idx}`} d={stroke.strokePath} fill={strokeColor} />;
              }

              const dashOffset = info.totalLen * (1 - strokeProgress);
              return (
                <path
                  key={`anim-${idx}`}
                  d={info.rawPath}
                  clipPath={`url(#${uid}-clip-${idx})`}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="180"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={info.totalLen}
                  strokeDashoffset={dashOffset}
                />
              );
            })}
          </g>

          {/* Top-down overlays: stroke order numbers + live brush tip indicator */}
          {showStrokeNumbers &&
            data.strokes.map((stroke, idx) => {
              const pt = strokePathsInfo[idx].startPt;
              const isCurrent = idx === activeStrokeIdx;
              const isPast = idx < activeStrokeIdx;
              return (
                <g key={`num-${idx}`} transform={`translate(${pt.x}, ${pt.y})`}>
                  <circle
                    r={isCurrent ? 28 : 20}
                    fill={
                      isCurrent
                        ? 'var(--theme-accent)'
                        : isPast
                          ? 'var(--theme-surface)'
                          : 'var(--theme-surface-subtle)'
                    }
                    stroke={isCurrent ? 'var(--theme-surface)' : 'var(--theme-border)'}
                    strokeWidth={isCurrent ? 5 : 3}
                    opacity={isCurrent ? 0.98 : isPast ? 0.85 : 0.7}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={isCurrent ? '28' : '21'}
                    fontWeight="700"
                    fill={isCurrent ? 'var(--theme-accent-ink)' : 'var(--theme-ink)'}
                  >
                    {idx + 1}
                  </text>
                </g>
              );
            })}

          {activeDotPoint && isPlaying && (
            <circle
              cx={activeDotPoint.x}
              cy={activeDotPoint.y}
              r="22"
              fill="var(--theme-accent)"
              stroke="var(--theme-surface)"
              strokeWidth="6"
              opacity="0.92"
            />
          )}
        </svg>

        {/* Corner stroke progress pill */}
        <div
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-xs font-semibold"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            border: '1px solid var(--theme-border)',
            color: 'var(--theme-ink)',
          }}
        >
          Nét {Math.min(activeStrokeIdx + 1, data.strokeCount)}/{data.strokeCount}
        </div>
      </div>

      {/* Animator Playback Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2 w-full max-w-[360px]">
        <button
          type="button"
          onClick={() => handleStep(-1)}
          disabled={activeStrokeIdx === 0 && strokeProgress === 0}
          className="p-2.5 rounded-xl border transition-colors disabled:opacity-40 cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-ink)',
          }}
          aria-label="Nét trước"
          title="Nét trước"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleTogglePlay}
          className="studio-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-sm cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-accent)',
            color: 'var(--theme-accent-ink)',
          }}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{isPlaying ? 'Tạm dừng' : 'Xem bút thuận'}</span>
        </button>

        <button
          type="button"
          onClick={handleReplay}
          className="p-2.5 rounded-xl border transition-colors cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-ink)',
          }}
          aria-label="Phát lại từ nét 1"
          title="Phát lại từ nét 1"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => handleStep(1)}
          disabled={activeStrokeIdx >= data.strokeCount - 1 && strokeProgress >= 0.99}
          className="p-2.5 rounded-xl border transition-colors disabled:opacity-40 cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-surface)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-ink)',
          }}
          aria-label="Nét tiếp theo"
          title="Nét tiếp theo"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Speed & Radical Highlight Row */}
      <div className="flex flex-wrap items-center justify-center gap-2 w-full max-w-[360px]">
        <div
          className="inline-flex items-center rounded-xl p-0.5 border"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          {SPEEDS.map((spd) => {
            const active = speed === spd;
            return (
              <button
                key={spd}
                type="button"
                onClick={() => setSpeed(spd)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--theme-surface)' : 'transparent',
                  color: active ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                }}
              >
                {spd}x
              </button>
            );
          })}
        </div>

        {hasRadical && onToggleRadical && (
          <button
            type="button"
            onClick={onToggleRadical}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
            style={{
              backgroundColor: highlightRadical
                ? 'var(--theme-accent-soft)'
                : 'var(--theme-surface)',
              borderColor: highlightRadical ? 'var(--theme-accent)' : 'var(--theme-border)',
              color: highlightRadical ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tô màu bộ thủ</span>
          </button>
        )}
      </div>
    </div>
  );
};
