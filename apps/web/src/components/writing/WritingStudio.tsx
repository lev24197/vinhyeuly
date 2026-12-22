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
import { getCurrentSpeakingText, subscribeSpeechState } from '../../services/ttsService';
import { soundManager } from '../../utils/sound';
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
  { id: 'demo', labelVi: '1. Xem mẫu', shortVi: 'Xem mẫu' },
  { id: 'trace', labelVi: '2. Tô theo', shortVi: 'Tô theo' },
  { id: 'guided', labelVi: '3. Có gợi ý', shortVi: 'Gợi ý' },
  { id: 'freehand', labelVi: '4. Tự viết', shortVi: 'Tự viết' },
];

const GRID_OPTIONS: readonly { id: GridStyle; label: string }[] = [
  { id: 'mizige', label: 'Ô chữ mễ' },
  { id: 'tianzige', label: 'Ô 4 góc' },
  { id: 'huigongge', label: 'Khung kép' },
  { id: 'blank', label: 'Ô trống' },
];

const QUICK_PICK_CHARS: readonly {
  char: string;
  pinyin: string;
  hint: string;
  meaningVi: string;
}[] = [
  { char: '永', pinyin: 'yǒng', hint: 'vĩnh', meaningVi: 'mãi mãi — chữ mẫu gồm đủ 8 nét cơ bản' },
  { char: '好', pinyin: 'hǎo', hint: 'tốt', meaningVi: 'tốt, khỏe — ghép từ bộ Nữ (女) và Tử (子)' },
  { char: '家', pinyin: 'jiā', hint: 'nhà', meaningVi: 'nhà, gia đình — mái nhà (宀) bên trên' },
  { char: '把', pinyin: 'bǎ', hint: 'đem', meaningVi: 'đem, cầm — dùng trong câu chữ 把 (bộ Tay 扌)' },
  { char: '着', pinyin: 'zhe', hint: 'đang', meaningVi: 'đang giữ nguyên trạng thái (như 坐着, 穿着)' },
  { char: '越', pinyin: 'yuè', hint: 'càng', meaningVi: 'càng ngày càng — dùng trong mẫu 越来越' },
  { char: '药', pinyin: 'yào', hint: 'thuốc', meaningVi: 'thuốc uống — rất hữu ích khi cần mua thuốc hay khám bệnh' },
  { char: '票', pinyin: 'piào', hint: 'vé', meaningVi: 'vé tàu, vé máy bay, vé vào cổng (门票, 车票)' },
];

const QUICK_PICK_MAP: ReadonlyMap<string, (typeof QUICK_PICK_CHARS)[number]> = new Map(
  QUICK_PICK_CHARS.map((item) => [item.char, item] as const)
);

function getScoreTokens(score: number): { color: string; soft: string } {
  if (score >= 82) {
    return { color: 'var(--theme-success)', soft: 'var(--theme-success-soft)' };
  }
  if (score >= 60) {
    return { color: 'var(--theme-warning)', soft: 'var(--theme-warning-soft)' };
  }
  return { color: 'var(--theme-danger)', soft: 'var(--theme-danger-soft)' };
}

function getSourceBadge(source: HanziDataSource): { label: string; isOffline: boolean } {
  if (source === 'core' || source === 'memory') {
    return { label: 'Có sẵn trên máy', isOffline: true };
  }
  if (source === 'indexeddb') {
    return { label: 'Đã lưu trên máy', isOffline: true };
  }
  if (source === 'cdn') {
    return { label: 'Đã tải về máy', isOffline: false };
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
  const [resolvedPinyin, setResolvedPinyin] = useState<string>('');
  const [speakingText, setSpeakingText] = useState<string | null>(() => getCurrentSpeakingText());
  const [activeSpeakMode, setActiveSpeakMode] = useState<'normal' | 'slow' | null>(null);

  const lastInitialCharRef = useRef<string | undefined>(initialChar);

  useEffect(() => {
    const unsub = subscribeSpeechState((text) => {
      setSpeakingText(text);
      if (!text) setActiveSpeakMode(null);
    });
    return unsub;
  }, []);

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
  const quickMeta = useMemo(() => QUICK_PICK_MAP.get(activeChar) ?? null, [activeChar]);
  const stageChars = useMemo(() => getBeginnerCharsByStage(activeStage), [activeStage]);

  // Lazily resolve tone-marked Pinyin for any custom pasted Hanzi outside our curated/quick tables
  useEffect(() => {
    if (curatedMeta || quickMeta || !activeChar) {
      setResolvedPinyin('');
      return;
    }
    let cancelled = false;
    void import('pinyin-pro')
      .then(({ pinyin }) => {
        if (cancelled) return;
        const py = pinyin(activeChar, { toneType: 'symbol' }).trim();
        setResolvedPinyin(py);
      })
      .catch(() => {
        if (!cancelled) setResolvedPinyin('');
      });
    return () => {
      cancelled = true;
    };
  }, [activeChar, curatedMeta, quickMeta]);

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
      if (result.totalScore >= 85) {
        soundManager.playSealStamp();
      }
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
      {/* Studio Sub-Tabs (2x2 mobile grid — all 4 tabs visible at a glance, zero horizontal clipping!) */}
      <div
        className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--theme-surface-subtle)',
          borderColor: 'var(--theme-border)',
        }}
      >
        {(
          [
            ['practice', 'Luyện viết %', PenTool],
            ['strokes', '8 nét cơ bản', Shapes],
            ['rules', '7 quy tắc viết', Compass],
            ['radicals', '45 bộ thủ', BookOpen],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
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

      {subTab === 'strokes' && (
        <EightStrokesTab onPracticeChar={handleSelectChar} onSpeak={onSpeak} />
      )}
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

          {/* Warm 1-Tap Quick-Pick Strip (no Chinese keyboard needed!) */}
          <div
            className="studio-card rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center gap-2"
            aria-label="Chọn nhanh 6 chữ quen thuộc"
          >
            <span
              className="text-xs font-bold shrink-0"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              Chọn nhanh 1 chạm:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_PICK_CHARS.map((item) => {
                const isActive = activeChar === item.char;
                return (
                  <button
                    key={item.char}
                    type="button"
                    onClick={() => handleSelectChar(item.char)}
                    className="studio-press min-w-[44px] min-h-[44px] px-2.5 rounded-xl border inline-flex items-center justify-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor: isActive
                        ? 'var(--theme-accent)'
                        : 'var(--theme-surface-subtle)',
                      borderColor: isActive ? 'var(--theme-accent)' : 'var(--theme-border)',
                      color: isActive ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                    }}
                    aria-label={`Tập viết chữ ${item.char} (${item.hint})`}
                  >
                    <span className="font-hanzi text-lg font-bold leading-none">{item.char}</span>
                    <span className="text-[11px] font-semibold">{item.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main 2-Column Responsive Workspace (Portrait stacks cleanly; Landscape/Desktop splits) */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,420px)_1fr] gap-4 items-start">
            {/* LEFT COLUMN: Character Header + Mode Switcher + Writing Canvas */}
            <div className="studio-card rounded-2xl p-4 space-y-3.5 min-w-0">
              {/* Target Character Info Header */}
              <div className="flex flex-wrap items-start justify-between gap-2.5">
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
                      ) : quickMeta ? (
                        <>
                          <span className="text-base font-bold" style={{ color: 'var(--theme-accent)' }}>
                            {quickMeta.pinyin}
                          </span>
                          <span
                            className="text-xs font-semibold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: 'var(--theme-surface-subtle)',
                              color: 'var(--theme-ink)',
                            }}
                          >
                            Nghĩa: {quickMeta.hint}
                          </span>
                        </>
                      ) : resolvedPinyin ? (
                        <>
                          <span className="text-base font-bold" style={{ color: 'var(--theme-accent)' }}>
                            {resolvedPinyin}
                          </span>
                          <span
                            className="text-xs font-semibold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: 'var(--theme-surface-subtle)',
                              color: 'var(--theme-ink)',
                            }}
                          >
                            Chữ bạn chọn
                          </span>
                        </>
                      ) : (
                        <span className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
                          Chữ bạn chọn
                        </span>
                      )}
                      {typeof bestScore === 'number' && (
                        <span
                          className="tabular-nums text-[11px] font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: getScoreTokens(bestScore).soft,
                            borderColor: getScoreTokens(bestScore).color,
                            color: getScoreTokens(bestScore).color,
                          }}
                        >
                          Kỷ lục {bestScore}%
                        </span>
                      )}
                    </div>

                    <div
                      className="flex items-center gap-x-2 gap-y-1 flex-wrap text-[11px] mt-1"
                      style={{ color: 'var(--theme-muted-ink)' }}
                    >
                      {[
                        charData ? `${charData.strokeCount} nét` : null,
                        curatedMeta ? `Bộ ${curatedMeta.radical}` : null,
                        curatedMeta ? `Cấu trúc ${curatedMeta.structure}` : null,
                      ]
                        .filter((part): part is string => Boolean(part))
                        .map((part, idx) => (
                          <React.Fragment key={part}>
                            {idx > 0 && <span aria-hidden="true">·</span>}
                            <span>{part}</span>
                          </React.Fragment>
                        ))}
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold"
                        style={{
                          backgroundColor: 'var(--theme-surface-subtle)',
                          color: 'var(--theme-muted-ink)',
                        }}
                      >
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
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {onSpeak && (() => {
                    const isSpeakingNormal =
                      speakingText === activeChar && activeSpeakMode === 'normal';
                    const isSpeakingSlow =
                      speakingText === activeChar && activeSpeakMode === 'slow';
                    return (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSpeakMode('normal');
                            onSpeak(activeChar, false);
                          }}
                          aria-pressed={isSpeakingNormal}
                          className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer"
                          style={{
                            backgroundColor: isSpeakingNormal
                              ? 'var(--theme-accent-soft)'
                              : 'var(--theme-surface-subtle)',
                            borderColor: isSpeakingNormal
                              ? 'var(--theme-accent)'
                              : 'var(--theme-border)',
                            color: isSpeakingNormal ? 'var(--theme-accent)' : 'var(--theme-ink)',
                          }}
                          title="Nghe phát âm"
                          aria-label={`Nghe phát âm chữ ${activeChar}`}
                        >
                          <Volume2
                            className={`w-4 h-4 shrink-0 ${isSpeakingNormal ? 'animate-pulse' : ''}`}
                          />
                          <span className="inline-grid place-items-center whitespace-nowrap">
                            <span
                              className={`col-start-1 row-start-1 ${isSpeakingNormal ? 'invisible' : ''}`}
                            >
                              Nghe
                            </span>
                            <span
                              className={`col-start-1 row-start-1 ${isSpeakingNormal ? '' : 'invisible'}`}
                            >
                              Đang đọc…
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSpeakMode('slow');
                            onSpeak(activeChar, true);
                          }}
                          aria-pressed={isSpeakingSlow}
                          className="studio-press min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer"
                          style={{
                            backgroundColor: isSpeakingSlow
                              ? 'var(--theme-accent-soft)'
                              : 'var(--theme-surface-subtle)',
                            borderColor: isSpeakingSlow
                              ? 'var(--theme-accent)'
                              : 'var(--theme-border)',
                            color: isSpeakingSlow ? 'var(--theme-accent)' : 'var(--theme-ink)',
                          }}
                          title="Nghe chậm"
                          aria-label={`Nghe chậm chữ ${activeChar}`}
                        >
                          <Volume2
                            className={`w-3.5 h-3.5 shrink-0 ${isSpeakingSlow ? 'animate-pulse' : ''}`}
                          />
                          <span className="inline-grid place-items-center whitespace-nowrap">
                            <span
                              className={`col-start-1 row-start-1 ${isSpeakingSlow ? 'invisible' : ''}`}
                            >
                              Nghe chậm
                            </span>
                            <span
                              className={`col-start-1 row-start-1 ${isSpeakingSlow ? '' : 'invisible'}`}
                            >
                              Đang đọc…
                            </span>
                          </span>
                        </button>
                      </>
                    );
                  })()}
                  {onJumpToPronunciation && (
                    <button
                      type="button"
                      onClick={() => onJumpToPronunciation(activeChar)}
                      className="studio-press min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border cursor-pointer"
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

              {(curatedMeta || quickMeta) && (
                <p
                  className="text-xs px-3 py-2 rounded-xl leading-relaxed"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    color: 'var(--theme-ink)',
                  }}
                >
                  <strong>{curatedMeta ? 'Cấu trúc nét:' : 'Nghĩa & cách dùng:'}</strong>{' '}
                  {curatedMeta ? curatedMeta.structureNoteVi : quickMeta?.meaningVi}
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
                      className="studio-press min-h-[44px] py-2 px-1 rounded-lg text-[11px] sm:text-xs font-semibold cursor-pointer text-center"
                      style={{
                        backgroundColor: active ? 'var(--theme-accent)' : 'transparent',
                        color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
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
                        className="min-h-[44px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer"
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
                  <AlertTriangle className="w-8 h-8" style={{ color: 'var(--theme-warning)' }} />
                  <p className="text-xs sm:text-sm font-medium leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
                    {loadError}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectChar('永')}
                    className="studio-press px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent-ink)',
                    }}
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
                  className="studio-card rounded-2xl p-4 sm:p-5 space-y-3.5 animate-pop-in"
                  style={{ borderColor: getScoreTokens(gradeResult.totalScore).color }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0"
                          style={{
                            backgroundColor: getScoreTokens(gradeResult.totalScore).soft,
                            borderColor: getScoreTokens(gradeResult.totalScore).color,
                            color: getScoreTokens(gradeResult.totalScore).color,
                          }}
                        >
                          <span className="tabular-nums text-2xl font-extrabold leading-none">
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
                              style={{ color: getScoreTokens(gradeResult.totalScore).color }}
                            />
                            <h3 className="text-base font-bold leading-snug" style={{ color: 'var(--theme-ink)' }}>
                              {gradeResult.gradeLabelVi}
                            </h3>
                          </div>
                          <div className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                            Chấm điểm 4 tiêu chí nét viết chuẩn
                          </div>
                        </div>
                      </div>

                      {/* Carved Cinnabar Chop Seal aligned on the same top row (>= 85% Mastery) */}
                      {gradeResult.totalScore >= 85 && (
                        <div
                          className="studio-seal animate-seal-stamp w-13 h-13 sm:w-14 sm:h-14 rounded-lg flex items-center justify-center shrink-0 select-none"
                          aria-label={
                            gradeResult.totalScore >= 90
                              ? 'Triện son hạng Ưu'
                              : 'Triện son hạng Lương'
                          }
                          title={
                            gradeResult.totalScore >= 90
                              ? 'Xuất sắc (≥90%) — Đóng dấu triện 優'
                              : 'Đạt chuẩn (85–89%) — Đóng dấu triện 良'
                          }
                        >
                          <span className="font-hanzi text-3xl font-bold leading-none">
                            {gradeResult.totalScore >= 90 ? '優' : '良'}
                          </span>
                        </div>
                      )}
                    </div>

                    <p
                      className="text-xs sm:text-sm leading-relaxed"
                      style={{ color: 'var(--theme-muted-ink)' }}
                    >
                      {gradeResult.summaryVi}
                    </p>
                  </div>

                  {/* 4-Factor Breakdown Bars */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        ['Hình dáng nét (40%)', gradeResult.breakdown.shapeScore],
                        ['Hướng nét (20%)', gradeResult.breakdown.directionScore],
                        ['Thứ tự nét (25%)', gradeResult.breakdown.orderScore],
                        ['Cân đối trong ô (15%)', gradeResult.breakdown.proportionScore],
                      ] as const
                    ).map(([label, val]) => {
                      const tok = getScoreTokens(val);
                      return (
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
                            <strong className="tabular-nums" style={{ color: tok.color }}>
                              {val}%
                            </strong>
                          </div>
                          <div
                            className="h-1.5 rounded-full mt-1.5 overflow-hidden"
                            style={{ backgroundColor: 'var(--theme-border)' }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(4, val)}%`,
                                backgroundColor: tok.color,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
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
                          • <strong>Đảo thứ tự nét:</strong> Nét {a + 1} và nét {b + 1} bị viết ngược thứ tự.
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
                        const tok = getScoreTokens(st.score);
                        return (
                          <button
                            key={st.refIndex}
                            type="button"
                            onClick={() =>
                              setSelectedDiffStroke(isSelected ? null : st.refIndex)
                            }
                            className="studio-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: isSelected
                                ? tok.soft
                                : 'var(--theme-surface-subtle)',
                              borderColor: isSelected ? tok.color : 'var(--theme-border)',
                              color: 'var(--theme-ink)',
                            }}
                          >
                            <span>Nét {st.refIndex + 1}</span>
                            <span
                              className="tabular-nums font-bold"
                              style={{ color: tok.color }}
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
                            style={{ color: getScoreTokens(st.score).color }}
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
                      Chọn <strong>Tô theo</strong> để làm quen từng nét, hoặc chuyển sang <strong>Tự viết</strong> rồi bấm <em>Chấm điểm %</em> để xem điểm 4 tiêu chí (Hình dáng 40% · Hướng nét 20% · Thứ tự nét 25% · Cân đối ô 15%) và so nét trực tiếp.
                    </p>
                  </div>
                </div>
              )}

              {/* Curated 180 Beginner Characters Browser (5 Structural Stages) */}
              <div className="studio-card rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                      180 Chữ Cơ Bản Theo Nhóm Nét
                    </h3>
                    <p className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                      Sắp xếp từ ít nét đến nhiều nét để bạn luyện tay dễ dàng trước khi viết các chữ dài hơn.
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
                        className="studio-press min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                          borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                          color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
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
                        className="studio-press relative min-h-[52px] flex flex-col items-center justify-center py-2 px-1 rounded-xl border cursor-pointer"
                        style={{
                          backgroundColor: isCurrent
                            ? 'var(--theme-accent)'
                            : 'var(--theme-surface-subtle)',
                          borderColor: isCurrent
                            ? 'var(--theme-accent)'
                            : typeof score === 'number' && score >= 80
                              ? 'var(--theme-success)'
                              : 'var(--theme-border)',
                          color: isCurrent ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                        }}
                        title={`${entry.char} (${entry.pinyin}) · Hán-Việt: ${entry.hanViet} · ${entry.strokeCount} nét`}
                      >
                        <span className="font-hanzi text-xl sm:text-2xl font-bold leading-none">
                          {entry.char}
                        </span>
                        <span
                          className="tabular-nums text-[11px] mt-1 truncate max-w-full"
                          style={{
                            color: isCurrent
                              ? 'var(--theme-accent-ink)'
                              : typeof score === 'number' && score >= 80
                                ? 'var(--theme-success)'
                                : 'var(--theme-muted-ink)',
                            opacity: isCurrent ? 0.9 : 1,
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
