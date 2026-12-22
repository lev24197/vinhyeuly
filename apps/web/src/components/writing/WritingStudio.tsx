import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  CloudDownload,
  Compass,
  Grid,
  HardDrive,
  Loader2,
  Mic,
  PenTool,
  Shapes,
  Volume2,
} from 'lucide-react';
import {
  BEGINNER_STAGES,
  CURATED_CHAR_MAP,
  STROKE_TYPE_LABELS_VI,
  getBeginnerCharsByStage,
} from '@mandarin-studio/shared/hanzi';
import type {
  BeginnerStageId,
  GridStyle,
  HanziGradeResult,
  NormalizedHanziData,
  WritingMode,
} from '@mandarin-studio/shared/hanzi';
import { loadHanziCharacter } from '../../services/hanziDataService';
import type { HanziDataSource } from '../../services/hanziDataService';
import { AnkiCompanionBar } from './AnkiCompanionBar';
import { EightStrokesTab } from './EightStrokesTab';
import { HanziCanvas } from './HanziCanvas';
import { RadicalsTab } from './RadicalsTab';
import { StrokeRulesTab } from './StrokeRulesTab';

export interface WritingStudioProps {
  initialChar?: string;
  ankiQueue?: string[];
  masteredScores?: Record<string, number>;
  onUpdateAnkiQueue?: (chars: string[]) => void;
  onRecordWritingResult?: (res: {
    char: string;
    score: number;
    weakStrokeTypes?: string[];
  }) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
  onJumpToPronunciation?: (text: string) => void;
}

type WritingSubTab = 'practice' | 'strokes' | 'rules' | 'radicals';

const WRITING_MODES: readonly { id: WritingMode; labelVi: string; shortVi: string }[] = [
  { id: 'demo', labelVi: '1. Xem mẫu', shortVi: 'Mẫu' },
  { id: 'trace', labelVi: '2. Tô mờ', shortVi: 'Tô mờ' },
  { id: 'guided', labelVi: '3. Gợi ý', shortVi: 'Gợi ý' },
  { id: 'freehand', labelVi: '4. Tự viết %', shortVi: 'Tự viết' },
];

const GRID_OPTIONS: readonly { id: GridStyle; label: string }[] = [
  { id: 'mizige', label: '米字格' },
  { id: 'tianzige', label: '田字格' },
  { id: 'huigongge', label: '回宫格' },
  { id: 'blank', label: 'Trống' },
];

function getScoreBadgeColor(score: number): string {
  if (score >= 82) return '#15803d';
  if (score >= 60) return '#d97706';
  return '#dc2626';
}

function getSourceBadge(source: HanziDataSource): { label: string; isOffline: boolean } {
  if (source === 'core' || source === 'memory') {
    return { label: 'Sẵn sàng Offline', isOffline: true };
  }
  if (source === 'indexeddb') {
    return { label: 'Đã lưu Offline (Anki)', isOffline: true };
  }
  if (source === 'cdn') {
    return { label: 'Tải CDN · Đã lưu Offline', isOffline: false };
  }
  return { label: 'Không khả dụng', isOffline: false };
}

export const WritingStudio: React.FC<WritingStudioProps> = ({
  initialChar,
  ankiQueue = [],
  masteredScores = {},
  onUpdateAnkiQueue,
  onRecordWritingResult,
  onSpeak,
  onJumpToPronunciation,
}) => {
  const [subTab, setSubTab] = useState<WritingSubTab>('practice');
  const [activeChar, setActiveChar] = useState<string>(initialChar || '永');
  const [activeStage, setActiveStage] = useState<BeginnerStageId>('stage1');
  const [mode, setMode] = useState<WritingMode>('trace');
  const [gridStyle, setGridStyle] = useState<GridStyle>('mizige');
  const [highlightRadical, setHighlightRadical] = useState<boolean>(true);

  const [charData, setCharData] = useState<NormalizedHanziData | null>(null);
  const [dataSource, setDataSource] = useState<HanziDataSource>('core');
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [gradeResult, setGradeResult] = useState<HanziGradeResult | null>(null);
  const [selectedDiffStroke, setSelectedDiffStroke] = useState<number | null>(null);

  const lastInitialCharRef = useRef<string | undefined>(initialChar);

  // Sync external initialChar jumps (e.g. from Pronunciation / Grammar / Overview) without snapping back user clicks
  useEffect(() => {
    if (initialChar && initialChar !== lastInitialCharRef.current) {
      lastInitialCharRef.current = initialChar;
      setActiveChar(initialChar);
      setSubTab('practice');
      const meta = CURATED_CHAR_MAP.get(initialChar);
      if (meta) {
        setActiveStage(meta.stage);
      }
    } else if (!initialChar) {
      lastInitialCharRef.current = undefined;
    }
  }, [initialChar]);

  // Load normalized Hanzi stroke data cleanly with cancellation guard
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setGradeResult(null);
    setSelectedDiffStroke(null);

    void loadHanziCharacter(activeChar).then((res) => {
      if (cancelled) return;
      setLoading(false);
      setDataSource(res.source);
      if (res.data) {
        setCharData(res.data);
        setLoadError(null);
      } else {
        setCharData(null);
        setLoadError(res.errorVi ?? 'Không thể tải dữ liệu nét viết.');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeChar]);

  const curatedMeta = useMemo(() => CURATED_CHAR_MAP.get(activeChar) ?? null, [activeChar]);
  const stageChars = useMemo(() => getBeginnerCharsByStage(activeStage), [activeStage]);

  const handleSelectChar = useCallback((ch: string) => {
    setActiveChar(ch);
    setSubTab('practice');
    const meta = CURATED_CHAR_MAP.get(ch);
    if (meta) {
      setActiveStage(meta.stage);
    }
  }, []);

  const handleGradeComplete = useCallback(
    (result: HanziGradeResult) => {
      setGradeResult(result);
      onRecordWritingResult?.({
        char: result.char,
        score: result.totalScore,
        weakStrokeTypes: result.weakStrokeTypes,
      });
    },
    [onRecordWritingResult]
  );

  const handleClearGrade = useCallback(() => {
    setGradeResult(null);
  }, []);

  const bestScore = masteredScores[activeChar];
  const sourceBadge = getSourceBadge(dataSource);

  return (
    <div className="w-full max-w-6xl mx-auto space-y-4 pb-6 overflow-x-hidden">
      {/* Studio Sub-Tabs */}
      <div
        className="flex items-center gap-1.5 p-1 rounded-2xl border overflow-x-auto"
        style={{
          backgroundColor: 'var(--theme-surface-subtle)',
          borderColor: 'var(--theme-border)',
        }}
      >
        {(
          [
            ['practice', 'Luyện Viết %', PenTool],
            ['strokes', '8 Nét Cơ Bản', Shapes],
            ['rules', '7 Quy Tắc & Quiz', Compass],
            ['radicals', '45 Bộ Thủ Hán-Việt', BookOpen],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className="flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--theme-surface)' : 'transparent',
                color: active ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'strokes' && <EightStrokesTab onPracticeChar={handleSelectChar} />}
      {subTab === 'rules' && <StrokeRulesTab onPracticeChar={handleSelectChar} />}
      {subTab === 'radicals' && (
        <RadicalsTab onPracticeChar={handleSelectChar} onSpeak={onSpeak} />
      )}

      {subTab === 'practice' && (
        <div className="space-y-4">
          {/* Anki Companion Quick Paste Bar */}
          <AnkiCompanionBar
            activeChar={activeChar}
            ankiQueue={ankiQueue}
            masteredScores={masteredScores}
            onSelectChar={handleSelectChar}
            onUpdateAnkiQueue={onUpdateAnkiQueue}
          />

          {/* Main 2-Column Responsive Workspace (Portrait stacks cleanly; Landscape/Desktop splits) */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,420px)_1fr] gap-4 items-start">
            {/* LEFT COLUMN: Character Header + Mode Switcher + Writing Canvas */}
            <div className="studio-card rounded-2xl p-4 space-y-3.5 min-w-0">
              {/* Target Character Info Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-14 h-14 shrink-0 rounded-2xl border flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--theme-surface-subtle)',
                      borderColor: 'var(--theme-border)',
                    }}
                  >
                    <span
                      className="font-hanzi text-4xl font-bold leading-none"
                      style={{ color: 'var(--theme-ink)' }}
                    >
                      {activeChar}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {curatedMeta ? (
                        <>
                          <span className="text-base font-bold" style={{ color: 'var(--theme-accent)' }}>
                            {curatedMeta.pinyin}
                          </span>
                          <span
                            className="text-xs font-semibold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: 'var(--theme-surface-subtle)',
                              color: 'var(--theme-ink)',
                            }}
                          >
                            Hán-Việt: {curatedMeta.hanViet}
                          </span>
                        </>
                      ) : (
                        <span className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                          Chữ Anki tùy chọn
                        </span>
                      )}
                      {typeof bestScore === 'number' && (
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-full text-white"
                          style={{ backgroundColor: getScoreBadgeColor(bestScore) }}
                        >
                          Kỷ lục {bestScore}%
                        </span>
                      )}
                    </div>

                    <div
                      className="flex items-center gap-2 flex-wrap text-[11px] mt-1"
                      style={{ color: 'var(--theme-muted-ink)' }}
                    >
                      {charData && <span>{charData.strokeCount} nét</span>}
                      {curatedMeta && (
                        <>
                          <span>·</span>
                          <span>Bộ {curatedMeta.radical}</span>
                          <span>·</span>
                          <span>Cấu trúc {curatedMeta.structure}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        {sourceBadge.isOffline ? (
                          <HardDrive className="w-3 h-3" />
                        ) : (
                          <CloudDownload className="w-3 h-3" />
                        )}
                        {sourceBadge.label}
                      </span>
                    </div>
                  </div>
                </div>

                {/* TTS & Jump-to-Tone Quick Buttons */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {onSpeak && (
                    <>
                      <button
                        type="button"
                        onClick={() => onSpeak(activeChar, false)}
                        className="p-2 rounded-xl border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--theme-surface-subtle)',
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-ink)',
                        }}
                        title="Nghe phát âm 1x"
                        aria-label={`Nghe phát âm chữ ${activeChar}`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSpeak(activeChar, true)}
                        className="px-2 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--theme-surface-subtle)',
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-muted-ink)',
                        }}
                        title="Nghe chậm 0.65x"
                      >
                        0.65x
                      </button>
                    </>
                  )}
                  {onJumpToPronunciation && (
                    <button
                      type="button"
                      onClick={() => onJumpToPronunciation(activeChar)}
                      className="p-2 rounded-xl border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-accent-soft)',
                        borderColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent)',
                      }}
                      title="Luyện thanh điệu chữ này"
                      aria-label={`Luyện thanh điệu chữ ${activeChar}`}
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {curatedMeta && (
                <p
                  className="text-xs px-3 py-2 rounded-xl leading-relaxed"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    color: 'var(--theme-ink)',
                  }}
                >
                  <strong>Cấu trúc nét:</strong> {curatedMeta.structureNoteVi}
                </p>
              )}

              {/* 4 Writing Modes Segmented Control */}
              <div
                className="grid grid-cols-4 gap-1 p-1 rounded-xl border"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                }}
              >
                {WRITING_MODES.map((m) => {
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className="py-1.5 px-1 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer text-center"
                      style={{
                        backgroundColor: active ? 'var(--theme-accent)' : 'transparent',
                        color: active ? '#ffffff' : 'var(--theme-ink)',
                      }}
                    >
                      <span className="hidden sm:inline">{m.labelVi}</span>
                      <span className="sm:hidden">{m.shortVi}</span>
                    </button>
                  );
                })}
              </div>

              {/* Grid Style Selector */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-semibold"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>Ô kẻ:</span>
                </span>
                <div className="flex items-center gap-1">
                  {GRID_OPTIONS.map((g) => {
                    const active = gridStyle === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGridStyle(g.id)}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? 'var(--theme-accent-soft)'
                            : 'var(--theme-surface)',
                          borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                          color: active ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                        }}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Canvas Area */}
              {loading ? (
                <div
                  className="w-full max-w-[360px] mx-auto aspect-square rounded-2xl border flex flex-col items-center justify-center gap-2"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-muted-ink)',
                  }}
                >
                  <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--theme-accent)' }} />
                  <span className="text-xs font-medium">Đang tải dữ liệu nét chữ {activeChar}...</span>
                </div>
              ) : loadError || !charData ? (
                <div
                  className="w-full max-w-[360px] mx-auto aspect-square rounded-2xl border p-5 flex flex-col items-center justify-center text-center gap-3"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                  }}
                >
                  <AlertTriangle className="w-8 h-8 text-amber-600" />
                  <p className="text-xs sm:text-sm font-medium leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
                    {loadError}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectChar('永')}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--theme-accent)' }}
                  >
                    Quay về chữ mẫu 永
                  </button>
                </div>
              ) : (
                <HanziCanvas
                  data={charData}
                  mode={mode}
                  gridStyle={gridStyle}
                  highlightRadical={highlightRadical}
                  onToggleRadical={() => setHighlightRadical((v) => !v)}
                  selectedDiffStroke={selectedDiffStroke}
                  onSelectDiffStroke={setSelectedDiffStroke}
                  onGradeComplete={handleGradeComplete}
                  gradeResult={gradeResult}
                  onClearGrade={handleClearGrade}
                />
              )}
            </div>

            {/* RIGHT COLUMN: Quantitative 0–100% Score Breakdown + 180-Char Stage Browser */}
            <div className="space-y-4 min-w-0">
              {/* Quantitative 0–100% Score Report Card */}
              {gradeResult ? (
                <div
                  className="studio-card rounded-2xl p-4 sm:p-5 space-y-4 animate-pop-in"
                  style={{ borderColor: getScoreBadgeColor(gradeResult.totalScore) }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-16 h-16 rounded-2xl flex flex-col items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: getScoreBadgeColor(gradeResult.totalScore) }}
                      >
                        <span className="text-2xl font-extrabold leading-none">
                          {gradeResult.totalScore}%
                        </span>
                        <span className="text-[11px] font-bold mt-0.5">
                          Hạng {gradeResult.grade}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Award
                            className="w-4 h-4 shrink-0"
                            style={{ color: getScoreBadgeColor(gradeResult.totalScore) }}
                          />
                          <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                            {gradeResult.gradeLabelVi}
                          </h3>
                        </div>
                        <p
                          className="text-xs sm:text-sm mt-0.5 leading-relaxed"
                          style={{ color: 'var(--theme-muted-ink)' }}
                        >
                          {gradeResult.summaryVi}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 4-Factor Breakdown Bars */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        ['Hình dáng nét (40%)', gradeResult.breakdown.shapeScore],
                        ['Hướng nét (20%)', gradeResult.breakdown.directionScore],
                        ['Thứ tự nét (25%)', gradeResult.breakdown.orderScore],
                        ['Bố cục 米字格 (15%)', gradeResult.breakdown.proportionScore],
                      ] as const
                    ).map(([label, val]) => (
                      <div
                        key={label}
                        className="rounded-xl p-2.5 border"
                        style={{
                          backgroundColor: 'var(--theme-surface-subtle)',
                          borderColor: 'var(--theme-border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span style={{ color: 'var(--theme-muted-ink)' }}>{label}</span>
                          <strong style={{ color: getScoreBadgeColor(val) }}>{val}%</strong>
                        </div>
                        <div
                          className="h-1.5 rounded-full mt-1.5 overflow-hidden"
                          style={{ backgroundColor: 'var(--theme-border)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.max(4, val)}%`,
                              backgroundColor: getScoreBadgeColor(val),
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Proportion / Swapped Order / Extra Stroke Warnings */}
                  {(gradeResult.proportionFeedbackVi ||
                    gradeResult.swappedPairs.length > 0 ||
                    gradeResult.extraStrokeCount > 0) && (
                    <div
                      className="rounded-xl p-3 text-xs space-y-1 border"
                      style={{
                        backgroundColor: 'var(--theme-surface-subtle)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                    >
                      {gradeResult.swappedPairs.map(([a, b], idx) => (
                        <p key={idx}>
                          • <strong>Đảo thứ tự nét:</strong> Nét {a + 1} và nét {b + 1} bị viết ngược trình tự bút thuận.
                        </p>
                      ))}
                      {gradeResult.extraStrokeCount > 0 && (
                        <p>
                          • <strong>Dư nét:</strong> Bạn viết thừa {gradeResult.extraStrokeCount} nét (-
                          {gradeResult.extraStrokeCount * 6}%).
                        </p>
                      )}
                      {gradeResult.proportionFeedbackVi && (
                        <p>• {gradeResult.proportionFeedbackVi}</p>
                      )}
                    </div>
                  )}

                  {/* Per-Stroke Interactive Diagnostics (Tap any pill to isolate in Visual Diff Overlay!) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold" style={{ color: 'var(--theme-ink)' }}>
                        Chấm điểm từng nét (chạm để soi riêng nét đó trên ô chữ):
                      </span>
                      {selectedDiffStroke !== null && (
                        <button
                          type="button"
                          onClick={() => setSelectedDiffStroke(null)}
                          className="text-[11px] font-semibold underline cursor-pointer"
                          style={{ color: 'var(--theme-accent)' }}
                        >
                          Xem tất cả nét
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {gradeResult.strokes.map((st) => {
                        const isSelected = selectedDiffStroke === st.refIndex;
                        const badgeColor = getScoreBadgeColor(st.score);
                        return (
                          <button
                            key={st.refIndex}
                            type="button"
                            onClick={() =>
                              setSelectedDiffStroke(isSelected ? null : st.refIndex)
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-semibold transition-colors cursor-pointer"
                            style={{
                              backgroundColor: isSelected
                                ? badgeColor
                                : 'var(--theme-surface-subtle)',
                              borderColor: isSelected ? badgeColor : 'var(--theme-border)',
                              color: isSelected ? '#ffffff' : 'var(--theme-ink)',
                            }}
                          >
                            <span>Nét {st.refIndex + 1}</span>
                            <span
                              className="font-bold"
                              style={{ color: isSelected ? '#ffffff' : badgeColor }}
                            >
                              {st.score}%
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Focused or Worst Stroke Tips */}
                    <div className="space-y-1.5 pt-1">
                      {(selectedDiffStroke !== null
                        ? gradeResult.strokes.filter((s) => s.refIndex === selectedDiffStroke)
                        : gradeResult.strokes.filter((s) => s.score < 85).slice(0, 3)
                      ).map((st) => (
                        <div
                          key={st.refIndex}
                          className="flex items-start gap-2 text-xs px-3 py-2 rounded-xl border"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            borderColor: 'var(--theme-border)',
                          }}
                        >
                          <CheckCircle2
                            className="w-4 h-4 shrink-0 mt-0.5"
                            style={{ color: getScoreBadgeColor(st.score) }}
                          />
                          <div className="min-w-0">
                            <p className="font-semibold" style={{ color: 'var(--theme-ink)' }}>
                              {st.feedbackVi} ({STROKE_TYPE_LABELS_VI[st.strokeType]})
                            </p>
                            <p className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                              Hình nét {st.shapeScore}% · Hướng bút {st.directionScore}%
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="studio-card rounded-2xl p-4 flex items-start gap-3">
                  <PenTool className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--theme-accent)' }} />
                  <div className="text-xs sm:text-sm space-y-1">
                    <h3 className="font-bold" style={{ color: 'var(--theme-ink)' }}>
                      Cách chấm điểm % chuẩn xác
                    </h3>
                    <p className="leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                      Chọn <strong>Tô mờ</strong> để làm quen từng nét, hoặc chuyển sang <strong>Tự viết %</strong> rồi bấm <em>Chấm điểm %</em> để xem điểm 4 tiêu chí (Hình dáng 40% · Hướng nét 20% · Bút thuận 25% · Bố cục 米字格 15%) và so lớp mực trực tiếp.
                    </p>
                  </div>
                </div>
              )}

              {/* Curated 180 Beginner Characters Browser (5 Structural Stages) */}
              <div className="studio-card rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                      Lộ Trình 180 Chữ Cơ Bản Theo Cấu Trúc (Offline 100%)
                    </h3>
                    <p className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                      Sắp xếp theo số nét & hình khối — giúp luyện tay mượt mà trước khi viết chữ phức tạp từ Anki.
                    </p>
                  </div>
                </div>

                {/* Stage Selector Tabs */}
                <div className="flex flex-wrap gap-1.5">
                  {BEGINNER_STAGES.map((st) => {
                    const active = activeStage === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setActiveStage(st.id)}
                        className="px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                          borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                          color: active ? '#ffffff' : 'var(--theme-ink)',
                        }}
                      >
                        {st.titleVi.replace('Chặng ', 'C')} ({st.badge})
                      </button>
                    );
                  })}
                </div>

                {/* Active Stage Description */}
                {BEGINNER_STAGES.filter((s) => s.id === activeStage).map((s) => (
                  <p key={s.id} className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                    <strong style={{ color: 'var(--theme-ink)' }}>{s.titleVi}:</strong> {s.subtitleVi}
                  </p>
                ))}

                {/* Character Tile Grid */}
                <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-8 gap-1.5">
                  {stageChars.map((entry) => {
                    const isCurrent = entry.char === activeChar;
                    const score = masteredScores[entry.char];
                    return (
                      <button
                        key={entry.char}
                        type="button"
                        onClick={() => handleSelectChar(entry.char)}
                        className="relative flex flex-col items-center justify-center py-2 px-1 rounded-xl border transition-colors cursor-pointer"
                        style={{
                          backgroundColor: isCurrent
                            ? 'var(--theme-accent)'
                            : 'var(--theme-surface-subtle)',
                          borderColor: isCurrent
                            ? 'var(--theme-accent)'
                            : typeof score === 'number' && score >= 80
                              ? '#16a34a'
                              : 'var(--theme-border)',
                          color: isCurrent ? '#ffffff' : 'var(--theme-ink)',
                        }}
                        title={`${entry.char} (${entry.pinyin}) · Hán-Việt: ${entry.hanViet} · ${entry.strokeCount} nét`}
                      >
                        <span className="font-hanzi text-xl sm:text-2xl font-bold leading-none">
                          {entry.char}
                        </span>
                        <span
                          className="text-[10px] mt-1 truncate max-w-full"
                          style={{
                            color: isCurrent ? 'rgba(255,255,255,0.88)' : 'var(--theme-muted-ink)',
                          }}
                        >
                          {typeof score === 'number' ? `${score}%` : entry.pinyin}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
