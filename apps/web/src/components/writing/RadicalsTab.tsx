import React, { useMemo, useState } from 'react';
import { PenTool, Search, Volume2 } from 'lucide-react';
import { CORE_RADICALS, RADICAL_FAMILY_LABELS } from '@mandarin-studio/shared/hanzi';
import type { RadicalFamilyId } from '@mandarin-studio/shared/hanzi';

export interface RadicalsTabProps {
  onPracticeChar: (char: string) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
}

const FAMILIES: readonly RadicalFamilyId[] = ['human', 'nature', 'life', 'action'];

function speakRadicalText(text: string, onSpeak?: (text: string, slow?: boolean) => void): void {
  if (onSpeak) {
    onSpeak(text, false);
    return;
  }
  void import('../../services/ttsService').then(({ speakMandarin }) => {
    speakMandarin(text);
  });
}

export const RadicalsTab: React.FC<RadicalsTabProps> = ({ onPracticeChar, onSpeak }) => {
  // Default to first group ('human' = 12 compact items) so phone screens never become a 10,000px marathon scroll
  const [family, setFamily] = useState<RadicalFamilyId>('human');
  const [query, setQuery] = useState<string>('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CORE_RADICALS.filter((item) => {
      if (!q && item.family !== family) return false;
      if (!q) return true;
      return (
        item.radical.includes(q) ||
        (item.variant?.includes(q) ?? false) ||
        item.hanViet.toLowerCase().includes(q) ||
        item.meaningVi.toLowerCase().includes(q) ||
        item.pinyin.toLowerCase().includes(q) ||
        item.examples.some((ex) => ex.includes(q))
      );
    });
  }, [family, query]);

  return (
    <div className="space-y-3.5">
      <div className="space-y-2.5">
        <div>
          <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
            45 Bộ Thủ Hay Gặp (Chia 4 Nhóm)
          </h3>
          <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
            Chọn một nhóm bên dưới hoặc gõ tìm nhanh. Chạm vào chữ mẫu để mở bảng tập viết ngay.
          </p>
        </div>

        <div className="relative w-full">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--theme-muted-ink)' }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nhanh trong cả 45 bộ thủ (VD: nước, người, nhân)..."
            aria-label="Tìm kiếm trong 45 bộ thủ"
            className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border text-sm outline-none"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          />
        </div>
      </div>

      {/* 4 Category Pills (2x2 clean grid on phone, >= 44px touch targets) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist" aria-label="Chọn nhóm bộ thủ">
        {FAMILIES.map((fam) => {
          const active = !query.trim() && family === fam;
          const count = CORE_RADICALS.filter((r) => r.family === fam).length;
          return (
            <button
              key={fam}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setQuery('');
                setFamily(fam);
              }}
              className="studio-press min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer text-center"
              style={{
                backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface)',
                borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
              }}
            >
              {RADICAL_FAMILY_LABELS[fam].titleVi} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="studio-card rounded-2xl p-6 text-center text-sm" style={{ color: 'var(--theme-muted-ink)' }}>
          Không tìm thấy bộ thủ phù hợp với &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="studio-card rounded-2xl p-3 flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => onPracticeChar(item.demoChar)}
                  className="min-w-[48px] min-h-[48px] shrink-0 rounded-xl border flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                  }}
                  aria-label={`Tập viết chữ mẫu ${item.demoChar} của bộ ${item.hanViet}`}
                >
                  <span
                    className="font-hanzi text-2xl font-bold leading-none"
                    style={{ color: 'var(--theme-accent)' }}
                  >
                    {item.radical}
                  </span>
                  {item.variant && (
                    <span
                      className="font-hanzi text-[11px] font-semibold leading-none mt-0.5"
                      style={{ color: 'var(--theme-muted-ink)' }}
                    >
                      ({item.variant})
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    speakRadicalText(
                      Array.from(new Set([item.demoChar, ...item.examples.slice(0, 2)])).join('，'),
                      onSpeak
                    )
                  }
                  className="studio-press min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-accent-soft)',
                    borderColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent)',
                  }}
                  aria-label={`Nghe phát âm mẫu bộ ${item.hanViet}`}
                  title={`Nghe mẫu ${item.demoChar}`}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-0.5">
                <div className="text-sm font-bold leading-snug" style={{ color: 'var(--theme-ink)' }}>
                  Bộ {item.hanViet}{' '}
                  <span className="text-xs font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
                    ({item.pinyin})
                  </span>
                </div>
                <p className="text-xs font-semibold leading-snug" style={{ color: 'var(--theme-accent)' }}>
                  {item.meaningVi}
                </p>
              </div>

              <div className="pt-2 border-t flex flex-wrap gap-1.5" style={{ borderColor: 'var(--theme-border)' }}>
                {item.examples.slice(0, 2).map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => onPracticeChar(ex)}
                    className="min-h-[44px] min-w-[44px] flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-xl border text-xs font-bold transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-surface-subtle)',
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-ink)',
                    }}
                    aria-label={`Tập viết chữ ${ex}`}
                  >
                    <span className="font-hanzi text-lg">{ex}</span>
                    <PenTool className="w-3 h-3" style={{ color: 'var(--theme-accent)' }} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
