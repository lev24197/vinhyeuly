import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Download,
  FileText,
  Printer,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import {
  CHEAT_SHEETS,
  cheatSheetToMarkdown,
  type CheatSheetDoc,
  type CheatSheetSection,
} from '@mandarin-studio/shared/resources';

export interface CheatSheetViewerProps {
  sheets?: readonly CheatSheetDoc[];
  initialSheetId?: string;
  onJumpToWriting?: (char: string) => void;
  onJumpToTab?: (tab: string) => void;
}

const ROW_HANZI_RE = /[\u4E00-\u9FFF]+/g;

function extractSpeakableHanziFromRow(row: readonly string[]): string | null {
  const joined = row.join(' ');
  const matches = joined.match(ROW_HANZI_RE);
  if (!matches || matches.length === 0) return null;
  // Speak the first 1–2 concise Chinese chunks (max ~10 chars) for crisp tap-to-hear examples
  return matches.slice(0, 2).join('，').slice(0, 12);
}

function isMistakeColumnHeader(header: string): boolean {
  return /lỗi|nhầm|bẫy|tránh/i.test(header);
}

function speakRowExample(text: string): void {
  void import('../../services/ttsService').then(({ speakMandarin }) => {
    speakMandarin(text);
  });
}
function normalizeQuery(value: string): string {
  return value.trim().toLowerCase();
}

function sectionMatchesQuery(section: CheatSheetSection, q: string): boolean {
  if (!q) return true;
  if (section.heading.toLowerCase().includes(q)) return true;
  if (section.summary && section.summary.toLowerCase().includes(q)) return true;
  if (section.trapNote && section.trapNote.toLowerCase().includes(q)) return true;
  if (section.bullets?.some((b) => b.toLowerCase().includes(q))) return true;
  if (section.table) {
    if (section.table.headers.some((h) => h.toLowerCase().includes(q))) return true;
    if (section.table.rows.some((row) => row.some((cell) => cell.toLowerCase().includes(q)))) {
      return true;
    }
  }
  return false;
}

function filterSectionByQuery(section: CheatSheetSection, q: string): CheatSheetSection | null {
  if (!q) return section;
  const headingHit =
    section.heading.toLowerCase().includes(q) ||
    Boolean(section.summary?.toLowerCase().includes(q)) ||
    Boolean(section.trapNote?.toLowerCase().includes(q));

  if (headingHit) return section;

  const matchedBullets = section.bullets?.filter((b) => b.toLowerCase().includes(q));
  const matchedRows = section.table?.rows.filter((row) =>
    row.some((cell) => cell.toLowerCase().includes(q))
  );

  const hasBulletHits = Boolean(matchedBullets && matchedBullets.length > 0);
  const hasRowHits = Boolean(matchedRows && matchedRows.length > 0);

  if (!hasBulletHits && !hasRowHits) return null;

  return {
    ...section,
    bullets: hasBulletHits ? matchedBullets : undefined,
    table:
      section.table && matchedRows && matchedRows.length > 0
        ? {
            ...section.table,
            rows: matchedRows,
          }
        : undefined,
  };
}

export const CheatSheetViewer: React.FC<CheatSheetViewerProps> = ({
  sheets = CHEAT_SHEETS,
  initialSheetId,
  onJumpToWriting,
  onJumpToTab,
}) => {
  const [activeId, setActiveId] = useState<string>(
    () =>
      (initialSheetId && sheets.some((s) => s.id === initialSheetId)
        ? initialSheetId
        : sheets[0]?.id) ?? 'cs-pinyin'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialSheetId && sheets.some((s) => s.id === initialSheetId)) {
      setActiveId(initialSheetId);
    }
  }, [initialSheetId, sheets]);

  const activeSheet = useMemo(
    () => sheets.find((s) => s.id === activeId) ?? sheets[0],
    [sheets, activeId]
  );

  const normalizedQ = normalizeQuery(searchQuery);

  const filteredSections = useMemo(() => {
    if (!activeSheet) return [];
    if (!normalizedQ) return activeSheet.sections;
    const out: CheatSheetSection[] = [];
    for (const sec of activeSheet.sections) {
      const filtered = filterSectionByQuery(sec, normalizedQ);
      if (filtered) out.push(filtered);
    }
    return out;
  }, [activeSheet, normalizedQ]);

  const otherMatchingSheets = useMemo(() => {
    if (!normalizedQ) return [];
    return sheets.filter(
      (sheet) =>
        sheet.id !== activeSheet?.id &&
        (sheet.title.toLowerCase().includes(normalizedQ) ||
          sheet.keywords.some((kw) => kw.toLowerCase().includes(normalizedQ)) ||
          sheet.sections.some((sec) => sectionMatchesQuery(sec, normalizedQ)))
    );
  }, [sheets, activeSheet, normalizedQ]);

  const handleDownloadMarkdown = () => {
    if (!activeSheet || typeof window === 'undefined' || typeof document === 'undefined') return;
    const md = cheatSheetToMarkdown(activeSheet);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hoc-tieng-trung-${activeSheet.id}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setDownloadStatus(`Đã tải ${link.download}`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleScrollToTop = () => {
    const scrollRoot = topRef.current?.closest('[data-scroll-root]') as HTMLElement | null;
    if (scrollRoot) {
      scrollRoot.scrollTop = 0;
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
    if (typeof document !== 'undefined') {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  };

  if (!activeSheet) return null;

  return (
    <div ref={topRef} className="space-y-4">
      {/* Selector Grid for All 6 Cheat Sheets (hidden in print) */}
      <div
        className="print:hidden grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
        role="tablist"
        aria-label="Chọn sổ tay tra cứu"
      >
        {sheets.map((sheet, idx) => {
          const isSelected = sheet.id === activeSheet.id;
          return (
            <button
              key={sheet.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setActiveId(sheet.id);
                setDownloadStatus(null);
              }}
              className="studio-press flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer"
              style={{
                backgroundColor: isSelected ? 'var(--theme-accent)' : 'var(--theme-surface)',
                borderColor: isSelected ? 'var(--theme-accent)' : 'var(--theme-border)',
                color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                boxShadow: isSelected ? 'none' : 'var(--theme-shadow-sm)',
              }}
            >
              <div className="min-w-0">
                <div
                  className="text-[11px] font-semibold uppercase tracking-wide tabular-nums"
                  style={{
                    color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
                  }}
                >
                  Sổ tay #{idx + 1} · {sheet.badge}
                </div>
                <div className="mt-0.5 text-sm font-semibold leading-snug">
                  {sheet.shortTitle}
                </div>
              </div>
              <FileText
                size={16}
                className="mt-0.5 shrink-0"
                style={{
                  color: isSelected ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
                }}
              />
            </button>
          );
        })}
      </div>

      {/* Search + Export / Print Toolbar (hidden in print) */}
      <div
        className="print:hidden studio-card flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between"
        style={{ boxShadow: 'var(--theme-shadow-sm)' }}
      >
        <div className="relative flex-1 min-w-0">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--theme-muted-ink)' }}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm nhanh trong sổ tay (ví dụ: ü, 不, 氵, thanh 3, iPhone...)"
            aria-label="Tìm kiếm trong sổ tay tra cứu"
            className="w-full min-h-[44px] rounded-xl border py-2 pl-9 pr-11 text-xs sm:text-sm outline-none"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="studio-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border-strong)',
              color: 'var(--theme-ink)',
            }}
          >
            <Download size={14} />
            Tải bản ghi chú
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="studio-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-accent)',
              color: 'var(--theme-accent-ink)',
            }}
          >
            <Printer size={14} />
            In / Lưu PDF
          </button>
        </div>
      </div>

      {downloadStatus && (
        <div
          className="print:hidden rounded-xl border px-3.5 py-2 text-xs font-medium"
          style={{
            backgroundColor: 'var(--theme-success-soft)',
            borderColor: 'var(--theme-success)',
            color: 'var(--theme-success)',
          }}
          role="status"
        >
          {downloadStatus} — bạn có thể lưu lại trên máy để mở xem bất cứ lúc nào.
        </div>
      )}

      {/* Cross-Sheet Search Suggestions */}
      {otherMatchingSheets.length > 0 && (
        <div
          className="print:hidden flex flex-wrap items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
            color: 'var(--theme-muted-ink)',
          }}
        >
          <span>Cũng có kết quả ở sổ tay khác:</span>
          {otherMatchingSheets.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveId(s.id)}
              className="min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border-strong)',
                color: 'var(--theme-accent)',
              }}
            >
              {s.shortTitle} →
            </button>
          ))}
        </div>
      )}

      {/* Printable Editorial Document Area */}
      <article
        className="print-sheet-area studio-card rounded-2xl p-4 sm:p-6 space-y-6"
        style={{ boxShadow: 'var(--theme-shadow-sm)' }}
      >
        <header className="border-b pb-4" style={{ borderColor: 'var(--theme-border)' }}>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              <BookOpen size={12} />
              Học Tiếng Trung · {activeSheet.badge}
            </span>
            <span
              className="text-[11px] font-medium tabular-nums"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              Đọc nhanh ~{activeSheet.readTimeMin} phút
            </span>
          </div>

          <h2
            className="mt-2 text-lg sm:text-xl font-bold leading-snug"
            style={{ color: 'var(--theme-ink)' }}
          >
            {activeSheet.title}
          </h2>
          <p className="mt-1 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
            {activeSheet.subtitle}
          </p>
        </header>

        {filteredSections.length === 0 ? (
          <div
            className="rounded-xl border p-6 text-center space-y-3"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
          >
            <div className="space-y-1.5">
              <p className="text-sm font-semibold" style={{ color: 'var(--theme-ink)' }}>
                Không tìm thấy mục nào khớp "{searchQuery}" trong sổ tay này.
              </p>
              <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                Thử từ khóa ngắn hơn hoặc chuyển sang một sổ tay khác ở phía trên.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="studio-press inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-ink)',
              }}
            >
              <X size={14} aria-hidden="true" />
              <span>Xóa từ tìm kiếm</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredSections.map((section) => (
              <section key={section.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3
                    className="text-base font-bold leading-snug"
                    style={{ color: 'var(--theme-ink)' }}
                  >
                    {section.heading}
                  </h3>

                  {section.practiceTarget &&
                    (onJumpToTab ||
                      (section.practiceTarget.tab === 'writing' &&
                        Boolean(section.practiceTarget.char) &&
                        Boolean(onJumpToWriting))) && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = section.practiceTarget!;
                        if (target.tab === 'writing' && target.char && onJumpToWriting) {
                          onJumpToWriting(target.char);
                        } else if (onJumpToTab) {
                          onJumpToTab(target.tab);
                        }
                      }}
                      className="print:hidden studio-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-surface-subtle)',
                        borderColor: 'var(--theme-border-strong)',
                        color: 'var(--theme-accent)',
                      }}
                    >
                      {section.practiceTarget.label}
                      <ArrowRight size={13} />
                    </button>
                  )}
                </div>

                {section.summary && (
                  <p
                    className="text-xs sm:text-sm leading-relaxed"
                    style={{ color: 'var(--theme-muted-ink)' }}
                  >
                    {section.summary}
                  </p>
                )}

                {section.bullets && section.bullets.length > 0 && (
                  <ul className="space-y-2">
                    {section.bullets.map((bullet, bIdx) => (
                      <li
                        key={`${section.id}-b-${bIdx}`}
                        className="rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed"
                        style={{
                          backgroundColor: 'var(--theme-surface-subtle)',
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-ink)',
                        }}
                      >
                        {bullet}
                      </li>
                    ))}
                  </ul>
                )}

                {section.table && (
                  <>
                    {/* Mobile-Native Vertical Stacked Cards (0px horizontal overflow on 375px & Large Font!) */}
                    <div className="print:hidden space-y-2.5">
                      {section.table.rows.map((row, rIdx) => {
                        const headers = section.table!.headers;
                        const speakable = extractSpeakableHanziFromRow(row);
                        return (
                          <div
                            key={`${section.id}-card-${rIdx}`}
                            className="rounded-xl border p-3.5 space-y-2"
                            style={{
                              backgroundColor:
                                rIdx % 2 === 1
                                  ? 'var(--theme-surface-subtle)'
                                  : 'var(--theme-surface)',
                              borderColor: 'var(--theme-border)',
                            }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                {headers[0] && (
                                  <div
                                    className="text-[11px] font-bold uppercase tracking-wide"
                                    style={{ color: 'var(--theme-muted-ink)' }}
                                  >
                                    {headers[0]}
                                  </div>
                                )}
                                <div
                                  className="text-sm font-extrabold leading-snug mt-0.5 break-words"
                                  style={{ color: 'var(--theme-accent)' }}
                                >
                                  {row[0]}
                                </div>
                              </div>

                              {speakable && (
                                <button
                                  type="button"
                                  onClick={() => speakRowExample(speakable)}
                                  className="studio-press shrink-0 min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center cursor-pointer"
                                  style={{
                                    backgroundColor: 'var(--theme-accent-soft)',
                                    borderColor: 'var(--theme-accent)',
                                    color: 'var(--theme-accent)',
                                  }}
                                  aria-label={`Nghe mẫu ${speakable}`}
                                  title={`Nghe mẫu ${speakable}`}
                                >
                                  <Volume2 size={16} />
                                </button>
                              )}
                            </div>

                            <div className="space-y-1.5">
                              {row.slice(1).map((cell, offset) => {
                                const cIdx = offset + 1;
                                const colHeader = headers[cIdx] ?? '';
                                const isWarn = isMistakeColumnHeader(colHeader);
                                if (!cell || !cell.trim()) return null;
                                return (
                                  <div
                                    key={`${section.id}-card-${rIdx}-c-${cIdx}`}
                                    className={isWarn ? 'rounded-lg border px-2.5 py-2' : 'pt-1 border-t'}
                                    style={{
                                      backgroundColor: isWarn
                                        ? 'var(--theme-warning-soft)'
                                        : 'transparent',
                                      borderColor: isWarn
                                        ? 'var(--theme-warning)'
                                        : 'var(--theme-border)',
                                    }}
                                  >
                                    {colHeader && (
                                      <div
                                        className="text-[11px] font-bold uppercase tracking-wide"
                                        style={{
                                          color: isWarn
                                            ? 'var(--theme-warning)'
                                            : 'var(--theme-muted-ink)',
                                        }}
                                      >
                                        {colHeader}
                                      </div>
                                    )}
                                    <div
                                      className="text-xs sm:text-sm leading-relaxed mt-0.5 break-words"
                                      style={{ color: 'var(--theme-ink)' }}
                                    >
                                      {cell}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Semantic Compact Table Reserved Strictly for A4 Print Output */}
                    <div
                      className="hidden print:block rounded-xl border"
                      style={{ borderColor: 'var(--theme-border)' }}
                    >
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr style={{ backgroundColor: 'var(--theme-surface-subtle)' }}>
                            {section.table.headers.map((header, hIdx) => (
                              <th
                                key={`${section.id}-h-${hIdx}`}
                                scope="col"
                                className="border-b px-3 py-2 text-[11px] font-bold uppercase tracking-wide"
                                style={{
                                  borderColor: 'var(--theme-border)',
                                  color: 'var(--theme-muted-ink)',
                                }}
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {section.table.rows.map((row, rIdx) => (
                            <tr key={`${section.id}-r-${rIdx}`}>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={`${section.id}-r-${rIdx}-c-${cIdx}`}
                                  className={`border-b px-3 py-2 align-top leading-relaxed ${
                                    cIdx === 0 ? 'font-semibold' : ''
                                  }`}
                                  style={{
                                    borderColor: 'var(--theme-border)',
                                    color: cIdx === 0 ? 'var(--theme-accent)' : 'var(--theme-ink)',
                                  }}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                {section.trapNote && (
                  <div
                    className="flex items-start gap-2.5 rounded-xl border p-3.5"
                    style={{
                      backgroundColor: 'var(--theme-warning-soft)',
                      borderColor: 'var(--theme-border)',
                    }}
                  >
                    <AlertTriangle
                      size={16}
                      className="mt-0.5 shrink-0"
                      style={{ color: 'var(--theme-warning)' }}
                    />
                    <div className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
                      <span className="font-semibold" style={{ color: 'var(--theme-warning)' }}>
                        Bẫy người Việt cần nhớ:{' '}
                      </span>
                      {section.trapNote}
                    </div>
                  </div>
                )}
              </section>
            ))}

            <div className="print:hidden pt-2">
              <button
                type="button"
                onClick={handleScrollToTop}
                className="studio-press w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border-strong)',
                  color: 'var(--theme-ink)',
                }}
              >
                <ArrowUp size={16} />
                <span>Lên đầu chọn sổ tay khác</span>
              </button>
            </div>
          </div>
        )}
      </article>
    </div>
  );
};
