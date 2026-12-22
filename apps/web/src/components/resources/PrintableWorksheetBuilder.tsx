import React, { useEffect, useMemo, useState } from 'react';
import {
  Grid3X3,
  Layers,
  PenTool,
  Printer,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  WORKSHEET_PRESETS,
  type WorksheetCharEntry,
  type WorksheetPreset,
} from '@mandarin-studio/shared/resources';

export interface PrintableWorksheetBuilderProps {
  ankiChars?: string[];
  initialPresetId?: string;
  onJumpToWriting?: (char: string) => void;
}

const CJK_EXTRACT_RE = /[\u3400-\u4DBF\u4E00-\u9FFF]/g;

// Lightweight offline pinyin lookup built purely from our preset catalog (zero heavy bundle imports!)
const PRESET_PINYIN_MAP: ReadonlyMap<string, string> = new Map(
  WORKSHEET_PRESETS.flatMap((preset) =>
    preset.chars.map((entry) => [entry.char, entry.pinyin] as const)
  )
);

function extractHanziEntries(
  rawText: string,
  dedupe: boolean,
  maxChars = 24
): WorksheetCharEntry[] {
  const matches = rawText.match(CJK_EXTRACT_RE) ?? [];
  const list = dedupe ? Array.from(new Set(matches)) : matches;
  return list.slice(0, maxChars).map((ch) => ({
    char: ch,
    pinyin: PRESET_PINYIN_MAP.get(ch) ?? '',
  }));
}

interface GridCellSvgProps {
  char?: string;
  opacity?: number;
  gridStyle: 'mizige' | 'tianzige';
  isSample?: boolean;
}

const GridCellSvg: React.FC<GridCellSvgProps> = ({
  char,
  opacity = 1,
  gridStyle,
  isSample = false,
}) => {
  return (
    <div
      className="relative aspect-square w-full overflow-hidden border"
      style={{
        borderColor: isSample ? '#881515' : '#C98A8A',
        backgroundColor: isSample ? '#FDF7F2' : '#FFFFFF',
      }}
    >
      <svg
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {/* Center Cross */}
        <line
          x1="50"
          y1="0"
          x2="50"
          y2="100"
          stroke="#D69E9E"
          strokeWidth="0.9"
          strokeDasharray="3 3"
        />
        <line
          x1="0"
          y1="50"
          x2="100"
          y2="50"
          stroke="#D69E9E"
          strokeWidth="0.9"
          strokeDasharray="3 3"
        />
        {/* Diagonals for Mi-zi-ge */}
        {gridStyle === 'mizige' && (
          <>
            <line
              x1="0"
              y1="0"
              x2="100"
              y2="100"
              stroke="#E3BABA"
              strokeWidth="0.75"
              strokeDasharray="3 3"
            />
            <line
              x1="100"
              y1="0"
              x2="0"
              y2="100"
              stroke="#E3BABA"
              strokeWidth="0.75"
              strokeDasharray="3 3"
            />
          </>
        )}
      </svg>

      {char && (
        <span
          className="font-hanzi-kaiti absolute inset-0 flex items-center justify-center leading-none select-none"
          style={{
            fontSize: 'clamp(1.25rem, 3.2vw, 2.3rem)',
            color: isSample ? '#1A1715' : '#44403C',
            opacity,
          }}
        >
          {char}
        </span>
      )}
    </div>
  );
};

export const PrintableWorksheetBuilder: React.FC<PrintableWorksheetBuilderProps> = ({
  ankiChars = [],
  initialPresetId,
  onJumpToWriting,
}) => {
  const initialPreset = useMemo<WorksheetPreset>(() => {
    if (initialPresetId) {
      const found = WORKSHEET_PRESETS.find((p) => p.id === initialPresetId);
      if (found) return found;
    }
    return WORKSHEET_PRESETS[0];
  }, [initialPresetId]);

  const [selectedPresetId, setSelectedPresetId] = useState<string>(initialPreset.id);
  const [customText, setCustomText] = useState<string>(() => {
    if (initialPreset.id === 'ws-anki-custom' && ankiChars.length > 0) {
      return ankiChars.join('');
    }
    return initialPreset.chars.map((c) => c.char).join('');
  });
  const [sheetTitle, setSheetTitle] = useState<string>(initialPreset.title);
  const [gridStyle, setGridStyle] = useState<'mizige' | 'tianzige'>(initialPreset.recommendedGrid);
  const [colsPerRow, setColsPerRow] = useState<8 | 10 | 12>(10);
  const [showTraceGuide, setShowTraceGuide] = useState<boolean>(true);
  const [showPinyinRow, setShowPinyinRow] = useState<boolean>(true);
  const [dedupeChars, setDedupeChars] = useState<boolean>(true);

  useEffect(() => {
    if (!initialPresetId) return;
    const found = WORKSHEET_PRESETS.find((p) => p.id === initialPresetId);
    if (!found) return;
    setSelectedPresetId(found.id);
    setGridStyle(found.recommendedGrid);
    setSheetTitle(found.title);
    if (found.id === 'ws-anki-custom' && ankiChars.length > 0) {
      setCustomText(ankiChars.join(''));
    } else {
      setCustomText(found.chars.map((c) => c.char).join(''));
    }
  }, [initialPresetId, ankiChars]);

  const handleSelectPreset = (preset: WorksheetPreset) => {
    setSelectedPresetId(preset.id);
    setGridStyle(preset.recommendedGrid);
    setSheetTitle(preset.title);
    if (preset.id === 'ws-anki-custom' && ankiChars.length > 0) {
      setCustomText(ankiChars.join(''));
    } else {
      setCustomText(preset.chars.map((c) => c.char).join(''));
    }
  };

  const handleLoadFromAnki = () => {
    if (ankiChars.length === 0) return;
    setSelectedPresetId('ws-anki-custom');
    setSheetTitle('Bộ Chữ Bạn Đã Lưu');
    setCustomText(ankiChars.join(''));
  };

  const handleCustomTextChange = (nextText: string) => {
    setCustomText(nextText);
    const trimmed = nextText.trim();
    const matchedPreset = WORKSHEET_PRESETS.find(
      (p) => p.id !== 'ws-anki-custom' && p.chars.map((c) => c.char).join('') === trimmed
    );
    if (matchedPreset) {
      setSelectedPresetId(matchedPreset.id);
      setSheetTitle(matchedPreset.title);
      return;
    }
    setSelectedPresetId('ws-anki-custom');
    setSheetTitle('Tờ Luyện Viết Chữ Hán Cá Nhân');
  };

  const activeEntries = useMemo<WorksheetCharEntry[]>(() => {
    const preset = WORKSHEET_PRESETS.find((p) => p.id === selectedPresetId);
    const presetRaw = preset?.chars.map((c) => c.char).join('') ?? '';
    if (preset && customText.trim() === presetRaw) {
      return [...preset.chars];
    }
    return extractHanziEntries(customText, dedupeChars, 24);
  }, [selectedPresetId, customText, dedupeChars]);

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const traceCellsCount = showTraceGuide ? 2 : 0;

  return (
    <div className="space-y-4">
      {/* Configuration Studio Panel (hidden when printing!) */}
      <section
        aria-label="Cấu hình tờ giấy luyện viết A4"
        className="print:hidden studio-card rounded-2xl p-4 sm:p-5 space-y-4"
        style={{ boxShadow: 'var(--theme-shadow-sm)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--theme-ink)' }}>
              In Giấy Ô Vuông Luyện Viết (Ô Chữ Mễ) A4
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--theme-muted-ink)' }}>
              Chọn bộ chữ có sẵn hoặc dán bất kỳ chữ Hán nào bạn muốn để tạo tờ giấy ô vuông tập viết rõ nét.
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            disabled={activeEntries.length === 0}
            className="studio-press inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <Printer size={15} />
            In / Lưu PDF A4
          </button>
        </div>

        {/* Preset Pills */}
        <div className="space-y-2">
          <div className="text-xs font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
            1. Chọn nhanh bộ chữ luyện tập:
          </div>
          <div className="flex flex-wrap gap-2">
            {WORKSHEET_PRESETS.map((preset) => {
              const active = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className="studio-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                    borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                    color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                  }}
                >
                  {preset.category === 'anki' ? <Layers size={13} /> : <Grid3X3 size={13} />}
                  {preset.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Anki Paste Box */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="worksheet-custom-hanzi"
                className="text-xs font-semibold"
                style={{ color: 'var(--theme-ink)' }}
              >
                2. Dán chữ Hán hoặc chỉnh danh sách chữ muốn in (tối đa 24 chữ/tờ):
              </label>
              <div className="flex items-center gap-2">
                {ankiChars.length > 0 && (
                  <button
                    type="button"
                    onClick={handleLoadFromAnki}
                    className="min-h-[42px] inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-accent-soft)',
                      borderColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    <Sparkles size={11} />
                    Lấy {ankiChars.length} chữ bạn đã lưu
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCustomTextChange('')}
                  className="min-h-[42px] inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-muted-ink)',
                  }}
                >
                  <RotateCcw size={11} />
                  Xóa trống
                </button>
              </div>
            </div>
            <textarea
              id="worksheet-custom-hanzi"
              rows={2}
              value={customText}
              onChange={(e) => handleCustomTextChange(e.target.value)}
              placeholder="Ví dụ: 你好我学汉语写汉字... (tự động lọc riêng chữ Hán, bỏ qua chữ Latinh/dấu câu)"
              className="font-hanzi w-full rounded-xl border p-3 text-base outline-none"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            />
            <div
              className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              <span>Đã nhận diện: {activeEntries.length} chữ Hán hợp lệ</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dedupeChars}
                  onChange={(e) => setDedupeChars(e.target.checked)}
                />
                Tự bỏ chữ trùng lặp
              </label>
            </div>
          </div>

          {/* Grid & Typography Controls */}
          <div
            className="lg:col-span-5 rounded-xl border p-3.5 space-y-3"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
          >
            <div className="space-y-1.5">
              <div className="text-xs font-semibold" style={{ color: 'var(--theme-ink)' }}>
                Kiểu ô lưới tập viết
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'mizige', label: 'Ô chữ mễ (8 đường)' },
                    { id: 'tianzige', label: 'Ô 4 góc vuông' },
                  ] as const
                ).map((opt) => {
                  const active = gridStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGridStyle(opt.id)}
                      className="min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface)',
                        borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                        color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold" style={{ color: 'var(--theme-ink)' }}>
                Số ô trên mỗi dòng
              </div>
              <div className="grid grid-cols-3 gap-1.5 tabular-nums">
                {([8, 10, 12] as const).map((col) => {
                  const active = colsPerRow === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setColsPerRow(col)}
                      className="min-h-[44px] rounded-xl border px-2 py-2 text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface)',
                        borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                        color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                      }}
                    >
                      {col} ô
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1 text-xs" style={{ color: 'var(--theme-ink)' }}>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showTraceGuide}
                  onChange={(e) => setShowTraceGuide(e.target.checked)}
                />
                2 ô chữ tô mờ
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPinyinRow}
                  onChange={(e) => setShowPinyinRow(e.target.checked)}
                />
                Hiện dòng Pinyin
              </label>
            </div>
          </div>
        </div>

        <p className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
          Mẹo xuất PDF đẹp: Bấm &ldquo;In / Lưu PDF A4&rdquo; → chọn máy in &ldquo;Save as PDF&rdquo;, khổ giấy A4 dọc và bật tùy chọn &ldquo;Background graphics / Đồ họa nền&rdquo;.
        </p>
      </section>

      {/* Crisp On-Screen & Printable A4 Worksheet Area */}
      <section
        aria-label="Bản xem trước tờ giấy luyện viết A4"
        className="print-sheet-area rounded-2xl border p-4 sm:p-7"
        style={{
          backgroundColor: '#FFFFFF',
          borderColor: 'var(--theme-border-strong)',
          color: '#1A1715',
          boxShadow: 'var(--theme-shadow-md)',
        }}
      >
        {/* Sheet Masthead */}
        <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 pb-3" style={{ borderColor: '#A81B1B' }}>
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-sm font-bold font-hanzi-kaiti"
              style={{
                backgroundColor: '#A81B1B',
                color: '#FFFDF9',
                border: '1px solid #881515',
              }}
              aria-hidden="true"
            >
              文
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: '#8F1D14' }}>
                Học Tiếng Trung · Giấy Ô Vuông ({gridStyle === 'mizige' ? 'Ô chữ mễ' : 'Ô 4 góc'})
              </div>
              <h3 className="text-base font-bold" style={{ color: '#1A1715' }}>
                {sheetTitle || 'Tờ Luyện Viết Chữ Hán Cá Nhân'}
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: '#524B44' }}>
            <span>Ngày luyện: ____ / ____ / 20____</span>
            <span className="tabular-nums font-semibold">
              {activeEntries.length} chữ · {colsPerRow} ô/dòng
            </span>
          </div>
        </header>

        {activeEntries.length === 0 ? (
          <div className="py-12 text-center text-sm" style={{ color: '#524B44' }}>
            Hãy chọn một bộ chữ mẫu hoặc dán chữ Hán ở phía trên để tạo tờ giấy luyện viết A4.
          </div>
        ) : (
          <div className="mt-5 space-y-3.5">
            {activeEntries.map((entry, rowIdx) => (
              <div key={`${entry.char}-${rowIdx}`} className="break-inside-avoid space-y-1">
                {showPinyinRow && (
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold tabular-nums" style={{ color: '#A81B1B' }}>
                        {rowIdx + 1}.
                      </span>
                      <span className="font-semibold" style={{ color: '#1A1715' }}>
                        {entry.pinyin || '________'}
                      </span>
                      {entry.note && (
                        <span className="text-[11px]" style={{ color: '#524B44' }}>
                          ({entry.note})
                        </span>
                      )}
                    </div>

                    {onJumpToWriting && (
                      <button
                        type="button"
                        onClick={() => onJumpToWriting(entry.char)}
                        className="print:hidden inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                        style={{
                          backgroundColor: '#F5EFE3',
                          color: '#A81B1B',
                        }}
                      >
                        <PenTool size={11} />
                        Tập viết chấm %
                      </button>
                    )}
                  </div>
                )}

                <div
                  className="grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${colsPerRow}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: colsPerRow }, (_, cellIdx) => {
                    const isSample = cellIdx === 0;
                    const isTrace = cellIdx > 0 && cellIdx <= traceCellsCount;
                    return (
                      <GridCellSvg
                        key={`${entry.char}-${rowIdx}-${cellIdx}`}
                        char={isSample || isTrace ? entry.char : undefined}
                        opacity={isSample ? 1 : 0.22}
                        gridStyle={gridStyle}
                        isSample={isSample}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        <footer
          className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px]"
          style={{ borderColor: '#E2D6C3', color: '#524B44' }}
        >
          <span>Quy tắc vàng: Ngang trước sổ sau · Phẩy trước mác sau · Vào trong trước đóng cửa sau</span>
          <span>Học Tiếng Trung · Giấy ô vuông luyện viết</span>
        </footer>
      </section>
    </div>
  );
};
