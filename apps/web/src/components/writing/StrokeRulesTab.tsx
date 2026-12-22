import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, PenTool, RotateCcw, XCircle } from 'lucide-react';
import { STROKE_ORDER_QUIZ, STROKE_ORDER_RULES } from '@mandarin-studio/shared/hanzi';
import { soundManager } from '../../utils/sound';

export interface StrokeRulesTabProps {
  onPracticeChar: (char: string) => void;
}

export const StrokeRulesTab: React.FC<StrokeRulesTabProps> = ({ onPracticeChar }) => {
  const [quizIdx, setQuizIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [answeredCount, setAnsweredCount] = useState<number>(0);

  const currentQuestion = STROKE_ORDER_QUIZ[quizIdx];
  const isFinished = answeredCount >= STROKE_ORDER_QUIZ.length && selectedOption !== null && quizIdx === STROKE_ORDER_QUIZ.length - 1;

  const handleChooseOption = (optionIdx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(optionIdx);
    setAnsweredCount((c) => c + 1);
    if (optionIdx === currentQuestion.correctIndex) {
      setCorrectCount((c) => c + 1);
      soundManager.playCorrect();
    } else {
      soundManager.playWrong();
    }
  };

  const handleNextQuestion = () => {
    if (quizIdx + 1 < STROKE_ORDER_QUIZ.length) {
      setQuizIdx((i) => i + 1);
      setSelectedOption(null);
    }
  };

  const handleRestartQuiz = () => {
    setQuizIdx(0);
    setSelectedOption(null);
    setCorrectCount(0);
    setAnsweredCount(0);
  };

  return (
    <div className="space-y-6">
      {/* 7 Stroke-Order Rules */}
      <div className="space-y-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold" style={{ color: 'var(--theme-ink)' }}>
            7 Quy Tắc Thứ Tự Viết Nét
          </h3>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
            Nắm vững 7 quy tắc này là bạn có thể đoán đúng thứ tự nét của hơn 90% chữ Hán. Chạm vào chữ mẫu để xem hoạt ảnh & viết thử!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {STROKE_ORDER_RULES.map((rule) => (
            <div
              key={rule.id}
              className="studio-card rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-6 h-6 shrink-0 rounded-full text-xs font-bold flex items-center justify-center"
                      style={{
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-ink)',
                      }}
                    >
                      {rule.number}
                    </span>
                    <h4 className="text-sm font-bold leading-snug" style={{ color: 'var(--theme-ink)' }}>
                      {rule.titleVi}
                    </h4>
                  </div>
                  <span
                    className="font-hanzi text-sm font-bold px-2 py-0.5 rounded-lg shrink-0"
                    style={{
                      backgroundColor: 'var(--theme-surface-subtle)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    {rule.chineseRule}
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                  {rule.explanationVi}
                </p>
                <p
                  className="text-[11px] px-2.5 py-1.5 rounded-lg"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    color: 'var(--theme-ink)',
                  }}
                >
                  {rule.highlightTipVi}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--theme-border)' }}>
                <span className="text-[11px] font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
                  Chữ minh họa:
                </span>
                <div className="flex items-center gap-2">
                  {rule.demoPair.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => onPracticeChar(ch)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: 'var(--theme-surface-subtle)',
                        borderColor: 'var(--theme-border)',
                        color: 'var(--theme-ink)',
                      }}
                    >
                      <span className="font-hanzi text-lg font-bold">{ch}</span>
                      <PenTool className="w-3 h-3" style={{ color: 'var(--theme-accent)' }} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive 10-Question "Nét nào viết trước?" Mini-Quiz */}
      <div
        className="studio-card rounded-2xl p-4 sm:p-5 space-y-4"
        style={{ borderColor: 'var(--theme-accent)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
            <div>
              <h3 className="text-base font-bold" style={{ color: 'var(--theme-ink)' }}>
                Trắc Nghiệm Nhanh: Nét Nào Viết Trước?
              </h3>
              <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                Câu {quizIdx + 1} / {STROKE_ORDER_QUIZ.length} · Đúng {correctCount}/{answeredCount}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRestartQuiz}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-ink)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Làm lại</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div
            className="w-24 h-24 shrink-0 rounded-2xl border-2 flex flex-col items-center justify-center"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
          >
            <span className="font-hanzi text-5xl font-bold leading-none" style={{ color: 'var(--theme-ink)' }}>
              {currentQuestion.char}
            </span>
            <span className="text-[11px] font-semibold mt-1" style={{ color: 'var(--theme-muted-ink)' }}>
              {currentQuestion.pinyin}
            </span>
          </div>

          <div className="flex-1 w-full space-y-2.5">
            <p className="text-sm font-bold" style={{ color: 'var(--theme-ink)' }}>
              {currentQuestion.questionVi}
            </p>
            <div className="space-y-2">
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrect = idx === currentQuestion.correctIndex;
                let borderColor = 'var(--theme-border)';
                let bg = 'var(--theme-surface)';
                if (selectedOption !== null) {
                  if (isCorrect) {
                    borderColor = 'var(--theme-success)';
                    bg = 'var(--theme-success-soft)';
                  } else if (isSelected && !isCorrect) {
                    borderColor = 'var(--theme-danger)';
                    bg = 'var(--theme-danger-soft)';
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleChooseOption(idx)}
                    disabled={selectedOption !== null}
                    className="studio-press w-full min-h-[44px] text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default"
                    style={{ backgroundColor: bg, borderColor, color: 'var(--theme-ink)' }}
                  >
                    <span>{opt}</span>
                    {selectedOption !== null && isCorrect && (
                      <CheckCircle2
                        className="w-4 h-4 shrink-0"
                        style={{ color: 'var(--theme-success)' }}
                      />
                    )}
                    {selectedOption !== null && isSelected && !isCorrect && (
                      <XCircle
                        className="w-4 h-4 shrink-0"
                        style={{ color: 'var(--theme-danger)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {selectedOption !== null && (
          <div
            className="rounded-xl p-3.5 text-xs sm:text-sm space-y-3 animate-pop-in"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              border: '1px solid var(--theme-border)',
            }}
          >
            <p className="leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
              <strong>Giải thích:</strong> {currentQuestion.explanationVi}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onPracticeChar(currentQuestion.char)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-surface)',
                  borderColor: 'var(--theme-border)',
                  color: 'var(--theme-accent)',
                }}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Viết thử chữ {currentQuestion.char}</span>
              </button>

              {!isFinished ? (
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="studio-press px-4 py-1.5 rounded-xl font-bold text-xs cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-ink)',
                  }}
                >
                  Câu tiếp theo →
                </button>
              ) : (
                <span className="text-xs font-bold" style={{ color: 'var(--theme-accent)' }}>
                  Hoàn thành {correctCount}/{STROKE_ORDER_QUIZ.length} câu!
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
