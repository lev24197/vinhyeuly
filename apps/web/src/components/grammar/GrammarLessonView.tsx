import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PenTool,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  computeLessonDrillScore,
  type FormulaRole,
  type GrammarLesson,
} from '@mandarin-studio/shared/grammar';
import { soundManager } from '../../utils/sound';
import { ErrorSpotDrill } from './ErrorSpotDrill';
import { FillBlankDrill } from './FillBlankDrill';
import { WordOrderDrill } from './WordOrderDrill';

export interface GrammarLessonViewProps {
  lesson: GrammarLesson;
  bestScore?: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onRecordGrammarResult?: (res: { lessonId: string; drillScore: number; completed: boolean }) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
  onJumpToWriting?: (char: string) => void;
}

type DrillTab = 'wordOrder' | 'errorSpot' | 'fillBlank';

function getRoleStyle(role: FormulaRole): { bg: string; color: string; border: string } {
  switch (role) {
    case 'subject':
      return { bg: 'rgba(29, 78, 216, 0.11)', color: 'var(--tone-4)', border: 'rgba(29, 78, 216, 0.35)' };
    case 'verb':
      return { bg: 'rgba(200, 30, 30, 0.11)', color: 'var(--tone-1)', border: 'rgba(200, 30, 30, 0.35)' };
    case 'time':
    case 'place':
      return { bg: 'rgba(180, 83, 9, 0.12)', color: 'var(--tone-2)', border: 'rgba(180, 83, 9, 0.38)' };
    case 'particle':
    case 'modifier':
      return { bg: 'rgba(4, 120, 87, 0.11)', color: 'var(--tone-3)', border: 'rgba(4, 120, 87, 0.35)' };
    case 'negation':
      return { bg: 'rgba(185, 28, 28, 0.14)', color: 'var(--theme-accent)', border: 'var(--theme-accent)' };
    case 'object':
    default:
      return { bg: 'var(--theme-surface-subtle)', color: 'var(--theme-ink)', border: 'var(--theme-border)' };
  }
}

function pickFirstHanzi(text: string): string | null {
  const match = text.match(/[\u4E00-\u9FFF\u3400-\u4DBF]/);
  return match ? match[0] : null;
}

export function GrammarLessonView({
  lesson,
  bestScore,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onRecordGrammarResult,
  onSpeak,
  onJumpToWriting,
}: GrammarLessonViewProps) {
  const [showPinyin, setShowPinyin] = useState(true);
  const [showVietnamese, setShowVietnamese] = useState(true);
  const [showChunks, setShowChunks] = useState(true);
  const [activeDrillTab, setActiveDrillTab] = useState<DrillTab>('wordOrder');
  const [drillResults, setDrillResults] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setDrillResults({});
    setActiveDrillTab('wordOrder');
  }, [lesson.id]);

  const totalDrills =
    lesson.wordOrderDrills.length + lesson.errorSpotDrills.length + lesson.fillBlankDrills.length;

  const { answeredCount, correctCount, currentPct } = useMemo(() => {
    const entries = Object.values(drillResults);
    const correct = entries.filter(Boolean).length;
    return {
      answeredCount: entries.length,
      correctCount: correct,
      currentPct: computeLessonDrillScore(correct, totalDrills),
    };
  }, [drillResults, totalDrills]);

  const handleDrillAnswered = (itemId: string, correct: boolean) => {
    setDrillResults((prev) => {
      // Preserve first-try or upgraded correct status cleanly
      const next = { ...prev, [itemId]: prev[itemId] || correct };
      const nextCorrect = Object.values(next).filter(Boolean).length;
      const nextScore = computeLessonDrillScore(nextCorrect, totalDrills);
      const completed = Object.keys(next).length >= totalDrills && nextScore >= 60;
      if (completed && !prev[itemId] && nextCorrect === totalDrills) {
        soundManager.playCharComplete();
      }
      onRecordGrammarResult?.({
        lessonId: lesson.id,
        drillScore: nextScore,
        completed,
      });
      return next;
    });
  };

  return (
    <div className="space-y-4">
      {/* Lesson Header Card */}
      <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="text-xs font-bold px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              Bài {lesson.order} / 26 · Cấp {lesson.level}
            </span>
            {typeof bestScore === 'number' && bestScore >= 60 && (
              <span
                className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: 'rgba(4, 120, 87, 0.12)',
                  color: 'var(--tone-3)',
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Cao nhất: {bestScore}%
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ borderColor: 'var(--theme-border)' }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Trước
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!hasNext}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ borderColor: 'var(--theme-border)' }}
            >
              Tiếp
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div>
          <h2 className="text-lg sm:text-xl font-extrabold leading-snug">{lesson.title}</h2>
          <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
            {lesson.summaryVi}
          </p>
        </div>

        {/* Color-Coded Formula Block */}
        <div
          className="rounded-xl p-3 border space-y-2"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--theme-muted-ink)' }}>
            Khung công thức mã màu
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {lesson.formula.map((block, idx) => {
              const st = getRoleStyle(block.role);
              return (
                <div key={`${block.label}-${idx}`} className="flex items-center gap-1.5">
                  {idx > 0 && (
                    <span className="text-xs font-bold" style={{ color: 'var(--theme-muted-ink)' }}>
                      +
                    </span>
                  )}
                  <div
                    className="rounded-xl px-2.5 py-1.5 border text-left"
                    style={{
                      backgroundColor: st.bg,
                      borderColor: st.border,
                      borderStyle: block.optional ? 'dashed' : 'solid',
                    }}
                  >
                    <div className="text-xs font-bold leading-tight" style={{ color: st.color }}>
                      {block.label} {block.optional ? '(tùy chọn)' : ''}
                    </div>
                    {block.zhHint && (
                      <div className="font-hanzi text-xs mt-0.5" style={{ color: 'var(--theme-ink)' }}>
                        {block.zhHint}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Vietnamese <-> Chinese Contrast Callout */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div
            className="rounded-xl p-3 border space-y-1"
            style={{
              backgroundColor: 'rgba(200, 30, 30, 0.06)',
              borderColor: 'rgba(200, 30, 30, 0.28)',
            }}
          >
            <div
              className="flex items-center gap-1.5 text-xs font-bold"
              style={{ color: 'var(--tone-1)' }}
            >
              <XCircle className="w-4 h-4 shrink-0" />
              Lỗi người Việt hay mắc
            </div>
            <div className="font-hanzi text-base font-bold line-through opacity-85">
              {lesson.vietnameseContrast.wrongHanzi}
            </div>
            <div className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              {lesson.vietnameseContrast.wrongPinyin}
            </div>
            <p className="text-xs leading-relaxed pt-0.5">{lesson.vietnameseContrast.wrongReason}</p>
          </div>

          <div
            className="rounded-xl p-3 border space-y-1"
            style={{
              backgroundColor: 'rgba(4, 120, 87, 0.06)',
              borderColor: 'rgba(4, 120, 87, 0.3)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className="flex items-center gap-1.5 text-xs font-bold"
                style={{ color: 'var(--tone-3)' }}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Cách nói chuẩn tiếng Trung
              </div>
              {onSpeak && (
                <button
                  type="button"
                  onClick={() => onSpeak(lesson.vietnameseContrast.rightHanzi, false)}
                  className="p-1 rounded-lg hover:opacity-80 cursor-pointer"
                  aria-label="Nghe câu chuẩn"
                  style={{ color: 'var(--tone-3)' }}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="font-hanzi text-base font-bold">{lesson.vietnameseContrast.rightHanzi}</div>
            <div className="text-xs font-medium" style={{ color: 'var(--tone-3)' }}>
              {lesson.vietnameseContrast.rightPinyin}
            </div>
            <p className="text-xs leading-relaxed pt-0.5">
              {lesson.vietnameseContrast.rightExplanation}
            </p>
          </div>
        </div>

        {/* Key Points */}
        <ul className="space-y-1.5 text-xs sm:text-sm pt-1">
          {lesson.keyPointsVi.map((pt, idx) => (
            <li key={idx} className="flex items-start gap-2 leading-relaxed">
              <AlertCircle
                className="w-3.5 h-3.5 shrink-0 mt-1"
                style={{ color: 'var(--theme-accent)' }}
              />
              <span>{pt}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Interactive Examples Section */}
      <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
            <BookOpen className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
            Ví dụ mẫu kèm âm thanh
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Pinyin', active: showPinyin, toggle: () => setShowPinyin((v) => !v) },
              { label: 'Nghĩa Việt', active: showVietnamese, toggle: () => setShowVietnamese((v) => !v) },
              { label: 'Tách khối', active: showChunks, toggle: () => setShowChunks((v) => !v) },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={btn.toggle}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition"
                style={{
                  backgroundColor: btn.active
                    ? 'var(--theme-accent-soft)'
                    : 'var(--theme-surface-subtle)',
                  borderColor: btn.active ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: btn.active ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                }}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {lesson.examples.map((ex, idx) => {
            const firstChar = pickFirstHanzi(ex.hanzi);
            return (
              <div
                key={idx}
                className="studio-card-subtle rounded-xl p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="font-hanzi text-lg sm:text-xl font-bold leading-snug">
                      {ex.hanzi}
                    </div>
                    {showPinyin && (
                      <div className="text-xs sm:text-sm font-medium" style={{ color: 'var(--theme-accent)' }}>
                        {ex.pinyin}{' '}
                        <span className="text-[11px] ml-1" style={{ color: 'var(--theme-muted-ink)' }}>
                          ({ex.toneDigits})
                        </span>
                      </div>
                    )}
                    {showVietnamese && (
                      <div className="text-xs sm:text-sm" style={{ color: 'var(--theme-muted-ink)' }}>
                        {ex.vietnamese}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {onSpeak && (
                      <>
                        <button
                          type="button"
                          onClick={() => onSpeak(ex.hanzi, true)}
                          className="px-2 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer hover:opacity-85"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            borderColor: 'var(--theme-border)',
                            color: 'var(--theme-muted-ink)',
                          }}
                          title="Nghe tốc độ chậm 0.65x"
                        >
                          0.65x
                        </button>
                        <button
                          type="button"
                          onClick={() => onSpeak(ex.hanzi, false)}
                          className="p-2 rounded-lg border cursor-pointer hover:opacity-85"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            borderColor: 'var(--theme-border)',
                            color: 'var(--theme-accent)',
                          }}
                          aria-label={`Nghe câu ví dụ ${ex.hanzi}`}
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    {onJumpToWriting && firstChar && (
                      <button
                        type="button"
                        onClick={() => onJumpToWriting(firstChar)}
                        className="p-2 rounded-lg border cursor-pointer hover:opacity-85"
                        style={{
                          backgroundColor: 'var(--theme-surface)',
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-muted-ink)',
                        }}
                        title={`Tập viết chữ "${firstChar}"`}
                        aria-label={`Tập viết chữ ${firstChar}`}
                      >
                        <PenTool className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {showChunks && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ex.chunks.map((chunk, cIdx) => {
                      const toneCls =
                        chunk.tones[0] >= 1 && chunk.tones[0] <= 5
                          ? `tone-color-${chunk.tones[0]}`
                          : '';
                      const chunkChar = pickFirstHanzi(chunk.hanzi);
                      return (
                        <button
                          key={cIdx}
                          type="button"
                          onClick={() => {
                            if (onJumpToWriting && chunkChar) {
                              onJumpToWriting(chunkChar);
                            }
                          }}
                          className="studio-press rounded-lg px-2 py-1 border text-left cursor-pointer"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            borderColor: 'var(--theme-border)',
                          }}
                          title="Chạm để luyện viết chữ đầu cụm này"
                        >
                          <div className={`font-hanzi text-sm font-bold leading-tight ${toneCls}`}>
                            {chunk.hanzi}
                          </div>
                          {showPinyin && (
                            <div className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                              {chunk.pinyin}
                            </div>
                          )}
                          <div className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                            {chunk.gloss}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {ex.note && (
                  <div className="text-[11px] italic" style={{ color: 'var(--theme-muted-ink)' }}>
                    Lưu ý: {ex.note}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive 3-Mode Grammar Drills */}
      <div className="space-y-3 [@media(max-height:500px)]:space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base [@media(max-height:500px)]:text-sm font-bold">Bài Tập Thực Hành Cấu Trúc</h3>
            <p className="grammar-landscape-hide text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              Mọi thẻ đều kèm Pinyin & nghĩa ngắn để bạn tập trung 100% vào ngữ pháp (không kiểm tra từ vựng).
            </p>
          </div>
          <div
            className="tabular-nums px-3 py-1 rounded-xl text-xs font-bold border"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
            }}
          >
            Đúng: <span style={{ color: 'var(--theme-success)' }}>{correctCount}/{totalDrills}</span> ({currentPct}%)
          </div>
        </div>

        {/* Drill Tabs (compact single-line row in landscape so 'Kiểm tra câu' stays above fold!) */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {(
            [
              {
                id: 'wordOrder' as const,
                label: '1. Xếp Khối Câu',
                done: lesson.wordOrderDrills.filter((d) => drillResults[d.id]).length,
                total: lesson.wordOrderDrills.length,
              },
              {
                id: 'errorSpot' as const,
                label: '2. Bắt Lỗi Sai',
                done: lesson.errorSpotDrills.filter((d) => drillResults[d.id]).length,
                total: lesson.errorSpotDrills.length,
              },
              {
                id: 'fillBlank' as const,
                label: '3. Điền Cấu Trúc',
                done: lesson.fillBlankDrills.filter((d) => drillResults[d.id]).length,
                total: lesson.fillBlankDrills.length,
              },
            ] as const
          ).map((tab) => {
            const active = activeDrillTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveDrillTab(tab.id)}
                className="studio-press grammar-drill-tab rounded-xl px-2.5 py-2 text-xs font-bold border cursor-pointer text-center"
                style={{
                  backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface)',
                  borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                <div className="truncate">{tab.label}</div>
                <div className="grammar-landscape-hide tabular-nums text-[11px] opacity-85 mt-0.5">
                  {tab.done}/{tab.total} đạt
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Drill Cards */}
        <div className="space-y-3">
          {activeDrillTab === 'wordOrder' &&
            lesson.wordOrderDrills.map((d, i) => (
              <WordOrderDrill
                key={d.id}
                item={d}
                index={i}
                total={lesson.wordOrderDrills.length}
                onAnswered={handleDrillAnswered}
                onSpeak={onSpeak}
              />
            ))}

          {activeDrillTab === 'errorSpot' &&
            lesson.errorSpotDrills.map((d, i) => (
              <ErrorSpotDrill
                key={d.id}
                item={d}
                index={i}
                total={lesson.errorSpotDrills.length}
                onAnswered={handleDrillAnswered}
                onSpeak={onSpeak}
              />
            ))}

          {activeDrillTab === 'fillBlank' &&
            lesson.fillBlankDrills.map((d, i) => (
              <FillBlankDrill
                key={d.id}
                item={d}
                index={i}
                total={lesson.fillBlankDrills.length}
                onAnswered={handleDrillAnswered}
                onSpeak={onSpeak}
              />
            ))}
        </div>

        {answeredCount >= totalDrills && (
          <div
            className="studio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border-2"
            style={{ borderColor: currentPct >= 60 ? 'var(--tone-3)' : 'var(--tone-2)' }}
          >
            <div>
              <div className="text-sm font-extrabold">
                Hoàn thành bài tập Bài {lesson.order}: {currentPct}% ({correctCount}/{totalDrills})
              </div>
              <div className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                {currentPct >= 60
                  ? 'Tuyệt vời! Bài ngữ pháp này đã được ghi nhận hoàn thành trong Lộ Trình.'
                  : 'Hãy thử làm lại các câu chưa đúng để đạt trên 60% nhé.'}
              </div>
            </div>
            {hasNext && (
              <button
                type="button"
                onClick={onNext}
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
                className="studio-press px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                Sang bài tiếp theo
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
