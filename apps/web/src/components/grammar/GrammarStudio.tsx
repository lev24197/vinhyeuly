import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import {
  getGrammarLessonById,
  getGrammarLessonsByLevel,
  GRAMMAR_LESSONS,
  GRAMMAR_LEVELS,
  type GrammarLevelId,
} from '@mandarin-studio/shared/grammar';
import { GrammarLessonView } from './GrammarLessonView';

export interface GrammarStudioProps {
  initialLessonId?: string;
  completedLessons?: Record<string, { bestScore: number }>;
  onRecordGrammarResult?: (res: { lessonId: string; drillScore: number; completed: boolean }) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
  onJumpToWriting?: (char: string) => void;
}

export function GrammarStudio({
  initialLessonId,
  completedLessons = {},
  onRecordGrammarResult,
  onSpeak,
  onJumpToWriting,
}: GrammarStudioProps) {
  const initialLesson =
    (initialLessonId ? getGrammarLessonById(initialLessonId) : undefined) ?? GRAMMAR_LESSONS[0];

  const [selectedLevel, setSelectedLevel] = useState<GrammarLevelId>(initialLesson.level);
  const [activeLessonId, setActiveLessonId] = useState<string>(initialLesson.id);
  const [mobileListOpen, setMobileListOpen] = useState(false);

  useEffect(() => {
    if (!initialLessonId) return;
    const found = getGrammarLessonById(initialLessonId);
    if (found) {
      setSelectedLevel(found.level);
      setActiveLessonId(found.id);
    }
  }, [initialLessonId]);

  const activeLesson = useMemo(
    () => getGrammarLessonById(activeLessonId) ?? GRAMMAR_LESSONS[0],
    [activeLessonId]
  );

  const levelLessons = useMemo(() => getGrammarLessonsByLevel(selectedLevel), [selectedLevel]);

  const activeIndex = GRAMMAR_LESSONS.findIndex((l) => l.id === activeLesson.id);
  const totalCompleted = useMemo(
    () =>
      GRAMMAR_LESSONS.filter((l) => (completedLessons[l.id]?.bestScore ?? 0) >= 60).length,
    [completedLessons]
  );

  const handleSelectLesson = (lessonId: string) => {
    const found = getGrammarLessonById(lessonId);
    if (!found) return;
    setActiveLessonId(found.id);
    setSelectedLevel(found.level);
    setMobileListOpen(false);
  };

  const handlePrev = () => {
    if (activeIndex > 0) {
      handleSelectLesson(GRAMMAR_LESSONS[activeIndex - 1].id);
    }
  };

  const handleNext = () => {
    if (activeIndex >= 0 && activeIndex < GRAMMAR_LESSONS.length - 1) {
      handleSelectLesson(GRAMMAR_LESSONS[activeIndex + 1].id);
    }
  };

  return (
    <div className="space-y-4 [@media(max-height:500px)]:space-y-2.5">
      {/* Top Studio Header */}
      <div className="studio-card grammar-landscape-compact rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl [@media(max-height:500px)]:text-base font-bold flex items-center gap-2">
            <BookOpen className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
            Ngữ Pháp Siêu Cơ Bản (0 → HSK 1–2)
          </h1>
          <p className="grammar-landscape-hide text-xs sm:text-sm mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
            26 cấu trúc xương sống kèm so sánh Việt ↔ Trung và 3 dạng bài tập thực hành không kiểm tra từ vựng.
          </p>
        </div>
        <div
          className="px-3 py-1.5 rounded-xl border text-right"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="grammar-landscape-hide text-[11px] font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
            Tiến độ Ngữ pháp
          </div>
          <div className="tabular-nums text-sm sm:text-base font-bold" style={{ color: 'var(--theme-accent)' }}>
            {totalCompleted} / {GRAMMAR_LESSONS.length} bài
          </div>
        </div>
      </div>

      {/* 4-Level Selector Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {GRAMMAR_LEVELS.map((lvl) => {
          const isCurrent = selectedLevel === lvl.id;
          const lessonsInLvl = getGrammarLessonsByLevel(lvl.id);
          const doneInLvl = lessonsInLvl.filter(
            (l) => (completedLessons[l.id]?.bestScore ?? 0) >= 60
          ).length;
          return (
            <button
              key={lvl.id}
              type="button"
              onClick={() => {
                setSelectedLevel(lvl.id);
                if (activeLesson.level !== lvl.id && lessonsInLvl[0]) {
                  setActiveLessonId(lessonsInLvl[0].id);
                }
              }}
              className="studio-press grammar-landscape-compact rounded-xl p-3 text-left border cursor-pointer"
              style={{
                backgroundColor: isCurrent ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
                borderColor: isCurrent ? 'var(--theme-accent)' : 'var(--theme-border)',
              }}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className="text-xs font-bold truncate"
                  style={{ color: isCurrent ? 'var(--theme-accent)' : 'var(--theme-ink)' }}
                >
                  {lvl.title}
                </span>
                <span
                  className="tabular-nums text-[11px] font-bold shrink-0"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  {doneInLvl}/{lvl.lessonCount}
                </span>
              </div>
              <p
                className="grammar-landscape-hide text-[11px] mt-1 line-clamp-1"
                style={{ color: 'var(--theme-muted-ink)' }}
              >
                {lvl.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {/* Mobile Collapsible Lesson Picker */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileListOpen((v) => !v)}
          className="studio-card w-full rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-bold" style={{ color: 'var(--theme-accent)' }}>
              Danh sách bài Cấp {selectedLevel} ({levelLessons.length} bài)
            </div>
            <div className="text-xs font-bold truncate">
              Bài {activeLesson.order}: {activeLesson.title}
            </div>
          </div>
          {mobileListOpen ? (
            <ChevronUp className="w-4 h-4 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" />
          )}
        </button>

        {mobileListOpen && (
          <div className="studio-card rounded-xl mt-2 p-2 space-y-1">
            {levelLessons.map((l) => {
              const score = completedLessons[l.id]?.bestScore;
              const isSelected = l.id === activeLesson.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => handleSelectLesson(l.id)}
                  className="w-full rounded-lg px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? 'var(--theme-accent-soft)' : 'transparent',
                    color: isSelected ? 'var(--theme-accent)' : 'var(--theme-ink)',
                  }}
                >
                  <span className="text-xs font-semibold truncate">
                    {l.order}. {l.title}
                  </span>
                  {typeof score === 'number' && score >= 60 && (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--tone-3)' }} />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Responsive Split: Sidebar on Desktop + Lesson Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <aside className="hidden lg:block lg:col-span-4 studio-card rounded-2xl p-3 space-y-1.5 sticky top-16">
          <div
            className="text-xs font-extrabold uppercase tracking-wider px-2 py-1"
            style={{ color: 'var(--theme-muted-ink)' }}
          >
            Bài học Cấp {selectedLevel}
          </div>
          {levelLessons.map((l) => {
            const score = completedLessons[l.id]?.bestScore;
            const isSelected = l.id === activeLesson.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => handleSelectLesson(l.id)}
                className="w-full rounded-xl px-3 py-2.5 text-left border transition cursor-pointer flex items-start justify-between gap-2"
                style={{
                  backgroundColor: isSelected ? 'var(--theme-accent-soft)' : 'transparent',
                  borderColor: isSelected ? 'var(--theme-accent)' : 'transparent',
                }}
              >
                <div className="min-w-0">
                  <div
                    className="text-xs font-bold leading-snug"
                    style={{ color: isSelected ? 'var(--theme-accent)' : 'var(--theme-ink)' }}
                  >
                    {l.order}. {l.title}
                  </div>
                  <div
                    className="text-[11px] mt-0.5 truncate"
                    style={{ color: 'var(--theme-muted-ink)' }}
                  >
                    {l.patternTitle}
                  </div>
                </div>
                {typeof score === 'number' && score >= 60 && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[11px] font-bold shrink-0"
                    style={{ color: 'var(--tone-3)' }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {score}%
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-8 min-w-0">
          <GrammarLessonView
            lesson={activeLesson}
            bestScore={completedLessons[activeLesson.id]?.bestScore}
            hasPrev={activeIndex > 0}
            hasNext={activeIndex < GRAMMAR_LESSONS.length - 1}
            onPrev={handlePrev}
            onNext={handleNext}
            onRecordGrammarResult={onRecordGrammarResult}
            onSpeak={onSpeak}
            onJumpToWriting={onJumpToWriting}
          />
        </div>
      </div>
    </div>
  );
}
