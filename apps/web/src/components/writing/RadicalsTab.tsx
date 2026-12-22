import React, { useMemo, useState } from 'react';
import { PenTool, Search, Volume2 } from 'lucide-react';
import { CORE_RADICALS, RADICAL_FAMILY_LABELS } from '@mandarin-studio/shared/hanzi';
import type { RadicalFamilyId } from '@mandarin-studio/shared/hanzi';

export interface RadicalsTabProps {
  onPracticeChar: (char: string) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
}

const FAMILIES: readonly (RadicalFamilyId | 'all')[] = ['all', 'human', 'nature', 'life', 'action'];

const SLOT_LABELS: Record<string, string> = {
  '⿰': 'Trái–Phải ⿰',
  '⿱': 'Trên–Dưới ⿱',
  '⿴': 'Bao kín ⿴',
  '⿺': 'Nửa bao ⿺',
  '独': 'Độc thể',
};

export const RadicalsTab: React.FC<RadicalsTabProps> = ({ onPracticeChar, onSpeak }) => {
  const [family, setFamily] = useState<RadicalFamilyId | 'all'>('all');
  const [query, setQuery] = useState<string>('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CORE_RADICALS.filter((item) => {
      if (family !== 'all' && item.family !== family) return false;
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
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold" style={{ color: 'var(--theme-ink)' }}>
            45 Bộ Thủ Cấu Trúc & Âm Hán-Việt
          </h3>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
            Học bộ thủ để hiểu logic ghép chữ và nhớ mặt chữ gấp 3 lần (không phải học vẹt từ vựng). Chạm chữ mẫu để tập viết ngay!
          </p>
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--theme-muted-ink)' }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm Hán-Việt, nghĩa, bộ thủ..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border text-xs sm:text-sm outline-none"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          />
        </div>
      </div>

      {/* 4 Family Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {FAMILIES.map((fam) => {
          const active = family === fam;
          const label =
            fam === 'all'
              ? `Tất cả (${CORE_RADICALS.length})`
              : `${RADICAL_FAMILY_LABELS[fam].titleVi} (${CORE_RADICALS.filter((r) => r.family === fam).length})`;
          return (
            <button
              key={fam}
              type="button"
              onClick={() => setFamily(fam)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer"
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

      {filtered.length === 0 ? (
        <div className="studio-card rounded-2xl p-6 text-center text-sm" style={{ color: 'var(--theme-muted-ink)' }}>
          Không tìm thấy bộ thủ phù hợp với &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="studio-card rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onPracticeChar(item.demoChar)}
                      className="w-14 h-14 shrink-0 rounded-xl border flex flex-col items-center justify-center transition-transform active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-surface-subtle)',
                        borderColor: 'var(--theme-border)',
                      }}
                      title={`Luyện viết chữ mẫu ${item.demoChar}`}
                    >
                      <span
                        className="font-hanzi text-3xl font-bold leading-none"
                        style={{ color: 'var(--theme-accent)' }}
                      >
                        {item.radical}
                      </span>
                      {item.variant && (
                        <span
                          className="font-hanzi text-[11px] font-semibold mt-0.5"
                          style={{ color: 'var(--theme-muted-ink)' }}
                        >
                          ({item.variant})
                        </span>
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                          Bộ {item.hanViet}
                        </span>
                        <span
                          className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md"
                          style={{
                            backgroundColor: 'var(--theme-surface-subtle)',
                            color: 'var(--theme-muted-ink)',
                          }}
                        >
                          {item.pinyin}
                        </span>
                      </div>
                      <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--theme-accent)' }}>
                        {item.meaningVi}
                      </p>
                      <span
                        className="inline-block text-[10px] font-semibold mt-1 px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: 'var(--theme-accent-soft)',
                          color: 'var(--theme-ink)',
                        }}
                      >
                        Vị trí: {SLOT_LABELS[item.slot] ?? item.slot}
                      </span>
                    </div>
                  </div>

                  {onSpeak && (
                    <button
                      type="button"
                      onClick={() => onSpeak(item.demoChar, false)}
                      className="p-2 rounded-lg border shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-surface-subtle)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                      aria-label={`Nghe phát âm ${item.demoChar}`}
                      title="Nghe phát âm"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                  {item.pictographicNoteVi}
                </p>
              </div>

              <div
                className="pt-2.5 border-t flex items-center justify-between gap-2"
                style={{ borderColor: 'var(--theme-border)' }}
              >
                <span className="text-[11px] font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
                  Chữ chứa bộ:
                </span>
                <div className="flex items-center gap-1.5">
                  {item.examples.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => onPracticeChar(ex)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-bold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-surface-subtle)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                      title={`Tập viết chữ ${ex}`}
                    >
                      <span className="font-hanzi text-base">{ex}</span>
                      <PenTool className="w-2.5 h-2.5" style={{ color: 'var(--theme-accent)' }} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
