import React, { useMemo, useState } from 'react';
import { PenTool, Sparkles, Volume2 } from 'lucide-react';
import { FUNDAMENTAL_STROKES } from '@mandarin-studio/shared/hanzi';
import type { FundamentalStroke } from '@mandarin-studio/shared/hanzi';

export interface EightStrokesTabProps {
  onPracticeChar: (char: string) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
}

function speakStrokeExample(text: string, onSpeak?: (text: string, slow?: boolean) => void): void {
  if (onSpeak) {
    onSpeak(text, false);
    return;
  }
  void import('../../services/ttsService').then(({ speakMandarin }) => {
    speakMandarin(text);
  });
}

const StrokePreviewCard: React.FC<{
  stroke: FundamentalStroke;
  onPracticeChar: (char: string) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
}> = ({ stroke, onPracticeChar, onSpeak }) => {
  const [ax, ay, rot] = stroke.arrowHead;
  const demoSpeakText = stroke.demoChars.slice(0, 2).join('，');

  return (
    <div
      className="studio-card rounded-2xl p-4 flex flex-col gap-3 transition-colors"
      style={{ borderColor: 'var(--theme-border)' }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-16 h-16 shrink-0 rounded-xl flex items-center justify-center border"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <svg
            viewBox="0 0 100 100"
            className="w-14 h-14"
            role="img"
            aria-label={`${stroke.vietName} ${stroke.hanziName}`}
          >
            {/* Subtle Mi-zi-ge reference cross */}
            <line
              x1="50"
              y1="8"
              x2="50"
              y2="92"
              stroke="var(--theme-grid-guide)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <line
              x1="8"
              y1="50"
              x2="92"
              y2="50"
              stroke="var(--theme-grid-guide)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            {/* Stroke trajectory */}
            <path
              d={stroke.svgPath}
              fill="none"
              stroke="var(--theme-ink)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Direction arrowhead */}
            <g transform={`translate(${ax}, ${ay}) rotate(${rot})`}>
              <path
                d="M -10 -6 L 2 0 L -10 6"
                fill="none"
                stroke="var(--theme-accent)"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-hanzi text-xl font-bold" style={{ color: 'var(--theme-ink)' }}>
              {stroke.hanziName}
            </span>
            <span
              className="text-xs font-semibold px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              {stroke.pinyin}
            </span>
          </div>
          <h4 className="text-sm font-bold mt-0.5" style={{ color: 'var(--theme-ink)' }}>
            {stroke.vietName}
          </h4>
          {stroke.yongPart && (
            <p className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--theme-accent)' }}>
              {stroke.yongPart}
            </p>
          )}
        </div>
      </div>

      <div className="text-xs space-y-1.5" style={{ color: 'var(--theme-muted-ink)' }}>
        <p>
          <strong style={{ color: 'var(--theme-ink)' }}>Hướng bút:</strong> {stroke.directionHint}
        </p>
        <p className="leading-relaxed">{stroke.tipVi}</p>
      </div>

      <div className="mt-auto pt-2 border-t flex items-center justify-between gap-2 flex-wrap" style={{ borderColor: 'var(--theme-border)' }}>
        <span className="text-[11px] font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
          Chữ mẫu:
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          {demoSpeakText && (
            <button
              type="button"
              onClick={() => speakStrokeExample(demoSpeakText, onSpeak)}
              className="studio-press min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                borderColor: 'var(--theme-accent)',
                color: 'var(--theme-accent)',
              }}
              aria-label={`Nghe phát âm chữ mẫu ${stroke.demoChars.slice(0, 2).join(' và ')}`}
              title={`Nghe chữ mẫu ${stroke.demoChars.slice(0, 2).join(', ')}`}
            >
              <Volume2 className="w-4 h-4" />
            </button>
          )}
          {stroke.demoChars.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => onPracticeChar(ch)}
              className="font-hanzi text-lg font-bold min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
              aria-label={`Tập viết chữ ${ch}`}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const EightStrokesTab: React.FC<EightStrokesTabProps> = ({
  onPracticeChar,
  onSpeak,
}) => {
  const [filter, setFilter] = useState<'basic8' | 'compound4' | 'all'>('basic8');

  const visibleStrokes = useMemo(() => {
    if (filter === 'all') return FUNDAMENTAL_STROKES;
    return FUNDAMENTAL_STROKES.filter((s) => s.category === filter);
  }, [filter]);

  return (
    <div className="space-y-4">
      {/* Yong (永) Hero Banner */}
      <div
        className="studio-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
      >
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => onPracticeChar('永')}
            className="font-hanzi text-5xl font-bold w-16 h-16 shrink-0 rounded-2xl border-2 flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-accent)',
              color: 'var(--theme-accent)',
            }}
            title="Luyện viết chữ 永 ngay"
          >
            永
          </button>
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--theme-accent)' }}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Vĩnh Tự Bát Pháp (永字八法)</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold mt-0.5" style={{ color: 'var(--theme-ink)' }}>
              8 Nét Cơ Bản + 4 Nét Ghép Cốt Lõi
            </h3>
            <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
              Mọi chữ Hán đều cấu thành từ 8 nét gốc hội tụ trong chữ <strong>永 (Vĩnh)</strong>. Chạm vào bất kỳ chữ mẫu nào để mở ngay bảng luyện viết chấm điểm %.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => speakStrokeExample('永', onSpeak)}
            className="studio-press min-w-[44px] min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl border font-bold text-xs cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border-strong)',
              color: 'var(--theme-ink)',
            }}
            aria-label="Nghe phát âm chữ 永"
          >
            <Volume2 className="w-4 h-4" />
            <span>Nghe 永</span>
          </button>

          <button
            type="button"
            onClick={() => onPracticeChar('永')}
            className="studio-press shrink-0 min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <PenTool className="w-4 h-4" />
            <span>Tập viết chữ 永</span>
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['basic8', '8 nét cơ bản'],
            ['compound4', '4 nét ghép hay gặp'],
            ['all', 'Xem cả 12 nét'],
          ] as const
        ).map(([id, label]) => {
          const active = filter === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface)',
                borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Strokes Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visibleStrokes.map((stroke) => (
          <StrokePreviewCard
            key={stroke.id}
            stroke={stroke}
            onPracticeChar={onPracticeChar}
            onSpeak={onSpeak}
          />
        ))}
      </div>
    </div>
  );
};
