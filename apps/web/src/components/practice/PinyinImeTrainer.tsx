import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Keyboard,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  evaluateImeQuery,
  evaluateImeSelection,
  evaluateToneNumberTyping,
  evaluateUmlautTyping,
  IME_SIMULATE_ITEMS,
  PINYIN_TYPING_RULES,
  TONE_NUMBER_DRILLS,
  UMLAUT_CHALLENGE_ITEMS,
  type TypingEvaluationResult,
} from '@mandarin-studio/shared/dialogue';
import { soundManager } from '../../utils/sound';

export interface PinyinImeTrainerProps {
  completedIds?: Record<string, number>;
  onRecordPracticeResult?: (res: { kind: 'typing' | 'dialogue'; id: string; score: number }) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
}

type TypingMode = 'rules' | 'toneNumber' | 'imeSimulate' | 'umlaut';

export function PinyinImeTrainer({
  completedIds = {},
  onRecordPracticeResult,
  onSpeak,
}: PinyinImeTrainerProps) {
  const [mode, setMode] = useState<TypingMode>('imeSimulate');
  const [itemIndex, setItemIndex] = useState(0);
  const [inputVal, setInputVal] = useState('');
  const [result, setResult] = useState<TypingEvaluationResult | null>(null);
  const [sessionStats, setSessionStats] = useState({ correct: 0, total: 0, streak: 0 });
  const inputRef = useRef<HTMLInputElement>(null);

  const toneItem = TONE_NUMBER_DRILLS[itemIndex % TONE_NUMBER_DRILLS.length];
  const imeItem = IME_SIMULATE_ITEMS[itemIndex % IME_SIMULATE_ITEMS.length];
  const umlautItem = UMLAUT_CHALLENGE_ITEMS[itemIndex % UMLAUT_CHALLENGE_ITEMS.length];

  const imeQueryMatched = mode === 'imeSimulate' && evaluateImeQuery(imeItem, inputVal);

  const switchMode = (nextMode: TypingMode) => {
    setMode(nextMode);
    setItemIndex(0);
    setInputVal('');
    setResult(null);
    setSessionStats({ correct: 0, total: 0, streak: 0 });
  };

  const recordOutcome = (modeId: string, correct: boolean) => {
    setSessionStats((prev) => {
      const nextCorrect = prev.correct + (correct ? 1 : 0);
      const nextTotal = prev.total + 1;
      const nextStreak = correct ? prev.streak + 1 : 0;
      const scorePct = Math.round((nextCorrect / Math.max(1, nextTotal)) * 100);
      if (nextTotal >= 5) {
        onRecordPracticeResult?.({ kind: 'typing', id: modeId, score: scorePct });
      }
      return { correct: nextCorrect, total: nextTotal, streak: nextStreak };
    });
  };

  const handleNext = () => {
    setItemIndex((i) => i + 1);
    setInputVal('');
    setResult(null);
    inputRef.current?.focus();
  };

  const handleSubmitText = () => {
    if (mode === 'toneNumber') {
      const res = evaluateToneNumberTyping(toneItem, inputVal);
      setResult(res);
      if (res.correct) soundManager.playCorrect();
      else soundManager.playWrong();
      recordOutcome('toneNumber', res.correct);
      return;
    }
    if (mode === 'umlaut') {
      const res = evaluateUmlautTyping(umlautItem, inputVal);
      setResult(res);
      if (res.correct) soundManager.playCorrect();
      else soundManager.playWrong();
      recordOutcome('umlaut', res.correct);
    }
  };

  const handleSelectCandidate = (candidateIdx: number) => {
    if (mode !== 'imeSimulate') return;
    const res = evaluateImeSelection(imeItem, inputVal, candidateIdx);
    setResult(res);
    if (res.correct) {
      soundManager.playCorrect();
    } else {
      soundManager.playWrong();
    }
    recordOutcome('imeSimulate', res.correct);
  };

  // Allow pressing 1-5 directly when IME candidate bar is open
  useEffect(() => {
    if (!imeQueryMatched || result?.correct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '5') {
        const num = Number(e.key);
        if (imeItem.candidates.some((c) => c.index === num)) {
          e.preventDefault();
          handleSelectCandidate(num);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const accuracyPct =
    sessionStats.total > 0 ? Math.round((sessionStats.correct / sessionStats.total) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Mode Selector Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            { id: 'rules' as const, label: '5 Quy Tắc Gõ', sub: 'Học nhanh 5 phút' },
            { id: 'imeSimulate' as const, label: 'Bộ Gõ IME Giả Lập', sub: 'Gõ & chọn chữ 1–5' },
            { id: 'toneNumber' as const, label: 'Âm Tiết + Số Thanh', sub: 'VD: nǚ → nv3' },
            { id: 'umlaut' as const, label: 'Thử Thách ü / v', sub: 'nv/lv vs ju/qu/xu/yu' },
          ] as const
        ).map((tab) => {
          const active = mode === tab.id;
          const savedScore = completedIds[`typing:${tab.id}`];
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchMode(tab.id)}
              className="rounded-xl p-3 text-left border transition cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
                borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
              }}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className="text-xs font-extrabold truncate"
                  style={{ color: active ? 'var(--theme-accent)' : 'var(--theme-ink)' }}
                >
                  {tab.label}
                </span>
                {typeof savedScore === 'number' && savedScore >= 60 && (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--tone-3)' }} />
                )}
              </div>
              <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--theme-muted-ink)' }}>
                {tab.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* Mode 1: 5 Typing Rules */}
      {mode === 'rules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {PINYIN_TYPING_RULES.map((rule) => (
            <div key={rule.id} className="studio-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <span
                  className="w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-ink)',
                  }}
                >
                  {rule.order}
                </span>
                <h3 className="text-sm font-extrabold leading-snug">{rule.title}</h3>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                {rule.summaryVi}
              </p>
              <div
                className="rounded-xl p-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                }}
              >
                <div>
                  <span className="text-[10px] font-bold uppercase block" style={{ color: 'var(--theme-muted-ink)' }}>
                    Phím gõ
                  </span>
                  <code className="font-mono font-bold text-sm" style={{ color: 'var(--theme-accent)' }}>
                    {rule.inputKeyExample}
                  </code>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase block" style={{ color: 'var(--theme-muted-ink)' }}>
                    Kết quả
                  </span>
                  <span className="font-hanzi font-bold text-sm">{rule.outputExample}</span>
                </div>
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--tone-3)' }}>
                Mẹo: {rule.tipVi}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Modes: IME Simulate / Tone Number / Umlaut */}
      {mode !== 'rules' && (
        <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-4">
          {/* Session Score Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold">
              <Keyboard className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
              <span>
                Câu {(itemIndex % (mode === 'imeSimulate' ? IME_SIMULATE_ITEMS.length : mode === 'toneNumber' ? TONE_NUMBER_DRILLS.length : UMLAUT_CHALLENGE_ITEMS.length)) + 1}
              </span>
              <span style={{ color: 'var(--theme-muted-ink)' }}>
                · Hoàn thành 5 câu trở lên để lưu điểm kỹ năng
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="px-2.5 py-1 rounded-lg font-bold"
                style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
              >
                Đúng: {sessionStats.correct}/{sessionStats.total} ({accuracyPct}%)
              </span>
              <span
                className="px-2.5 py-1 rounded-lg font-bold"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
              >
                Chuỗi: {sessionStats.streak}
              </span>
            </div>
          </div>

          {/* Mode 2: Simulated IME Candidate Selector */}
          {mode === 'imeSimulate' && (
            <div className="space-y-4">
              <div
                className="studio-card-subtle rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--theme-muted-ink)' }}>
                    Gõ Pinyin không dấu rồi chọn chữ Hán mục tiêu
                  </div>
                  <div className="flex items-baseline gap-3 mt-1">
                    <span className="font-hanzi text-3xl sm:text-4xl font-bold">
                      {imeItem.targetHanzi}
                    </span>
                    <span className="text-sm font-bold" style={{ color: 'var(--theme-accent)' }}>
                      {imeItem.targetPinyin}
                    </span>
                  </div>
                  <div className="text-xs mt-1" style={{ color: 'var(--theme-muted-ink)' }}>
                    Ngữ cảnh: {imeItem.promptVi}
                  </div>
                </div>
                {onSpeak && (
                  <button
                    type="button"
                    onClick={() => onSpeak(imeItem.targetHanzi, false)}
                    className="p-3 rounded-xl border cursor-pointer hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-accent)',
                    }}
                    aria-label="Nghe cụm từ mục tiêu"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="hzs-ime-input"
                  className="block text-xs font-bold"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  Ô nhập Pinyin (dùng phím v cho ü, dùng dấu &apos; để tách âm như xi&apos;an):
                </label>
                <div className="flex gap-2">
                  <input
                    id="hzs-ime-input"
                    ref={inputRef}
                    type="text"
                    value={inputVal}
                    onChange={(e) => {
                      setInputVal(e.target.value);
                      if (result && !result.correct) setResult(null);
                    }}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="Gõ Pinyin không dấu tại đây..."
                    className="flex-1 rounded-xl px-3.5 py-2.5 text-base font-mono font-semibold border-2 outline-none"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: imeQueryMatched ? 'var(--tone-3)' : 'var(--theme-border)',
                      color: 'var(--theme-ink)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setInputVal('');
                      setResult(null);
                      inputRef.current?.focus();
                    }}
                    className="px-3 py-2 rounded-xl border cursor-pointer"
                    style={{ borderColor: 'var(--theme-border)' }}
                    aria-label="Xóa ô nhập"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                {/* Live Simulated IME Candidate Bar */}
                <div
                  className="rounded-xl p-3 border space-y-2"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: imeQueryMatched ? 'var(--tone-3)' : 'var(--theme-border)',
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span style={{ color: imeQueryMatched ? 'var(--tone-3)' : 'var(--theme-muted-ink)' }}>
                      {imeQueryMatched
                        ? 'Thanh ứng viên IME đã sẵn sàng! Nhấn phím 1–4 hoặc chạm chữ đúng:'
                        : 'Gõ đúng chuỗi Pinyin để mở thanh ứng viên chữ Hán...'}
                    </span>
                    <span className="font-mono" style={{ color: 'var(--theme-accent)' }}>
                      {inputVal || '...'}
                    </span>
                  </div>

                  {imeQueryMatched ? (
                    <div className="flex flex-wrap gap-2">
                      {imeItem.candidates.map((cand) => (
                        <button
                          key={cand.index}
                          type="button"
                          onClick={() => handleSelectCandidate(cand.index)}
                          className="studio-card studio-press rounded-xl px-3 py-2 flex items-center gap-2 cursor-pointer"
                        >
                          <span
                            className="w-5 h-5 rounded-md text-xs font-extrabold flex items-center justify-center"
                            style={{
                              backgroundColor: 'var(--theme-accent-soft)',
                              color: 'var(--theme-accent)',
                            }}
                          >
                            {cand.index}
                          </span>
                          <span className="font-hanzi text-lg font-bold">{cand.hanzi}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                      Mẹo: {imeItem.tipVi}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Mode 3: Tone Number Typing */}
          {mode === 'toneNumber' && (
            <div className="space-y-4">
              <div className="studio-card-subtle rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl sm:text-4xl font-extrabold" style={{ color: 'var(--theme-accent)' }}>
                    {toneItem.displayPinyin}
                  </span>
                  <span className="font-hanzi text-2xl font-bold" style={{ color: 'var(--theme-muted-ink)' }}>
                    ({toneItem.hanziAnchor})
                  </span>
                </div>
                {onSpeak && (
                  <button
                    type="button"
                    onClick={() => onSpeak(toneItem.spokenText, false)}
                    className="p-3 rounded-xl border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-accent)',
                    }}
                    aria-label="Nghe âm tiết"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (result?.correct) handleNext();
                  else handleSubmitText();
                }}
                className="flex flex-wrap gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Gõ âm tiết + số thanh (VD: nv3, hao3, qu4)..."
                  className="flex-1 min-w-[200px] rounded-xl px-3.5 py-2.5 text-base font-mono font-semibold border-2 outline-none"
                  style={{
                    backgroundColor: 'var(--theme-surface)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-ink)',
                  }}
                />
                <button
                  type="submit"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-ink)',
                  }}
                  className="studio-press px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  {result?.correct ? 'Câu tiếp →' : 'Kiểm tra'}
                </button>
              </form>
            </div>
          )}

          {/* Mode 4: ü / v Challenge */}
          {mode === 'umlaut' && (
            <div className="space-y-4">
              <div className="studio-card-subtle rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--theme-muted-ink)' }}>
                    Gõ phím đúng trên bàn phím Pinyin (KHÔNG cần gõ số thanh): v hay u?
                  </div>
                  <div className="flex items-baseline gap-3 mt-1">
                    <span className="text-3xl sm:text-4xl font-extrabold" style={{ color: 'var(--theme-accent)' }}>
                      {umlautItem.displayPinyin}
                    </span>
                    <span className="font-hanzi text-2xl font-bold" style={{ color: 'var(--theme-muted-ink)' }}>
                      ({umlautItem.hanziAnchor})
                    </span>
                  </div>
                </div>
                {onSpeak && (
                  <button
                    type="button"
                    onClick={() => onSpeak(umlautItem.hanziAnchor, false)}
                    className="p-3 rounded-xl border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                      color: 'var(--theme-accent)',
                    }}
                    aria-label="Nghe âm mẫu"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (result?.correct) handleNext();
                  else handleSubmitText();
                }}
                className="flex flex-wrap gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Gõ chuỗi bàn phím (VD: nv, lv, qu, xue)..."
                  className="flex-1 min-w-[200px] rounded-xl px-3.5 py-2.5 text-base font-mono font-semibold border-2 outline-none"
                  style={{
                    backgroundColor: 'var(--theme-surface)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-ink)',
                  }}
                />
                <button
                  type="submit"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-ink)',
                  }}
                  className="studio-press px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  {result?.correct ? 'Câu tiếp →' : 'Kiểm tra'}
                </button>
              </form>
            </div>
          )}

          {/* Feedback & Next Button */}
          {result && (
            <div
              className="rounded-xl p-3.5 border flex flex-wrap items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: result.correct ? 'var(--tone-3)' : 'var(--tone-1)',
              }}
            >
              <div className="flex items-start gap-2 text-xs flex-1 min-w-[200px]">
                {result.correct ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--tone-3)' }} />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--tone-1)' }} />
                )}
                <span className="leading-relaxed">{result.feedbackVi}</span>
              </div>
              <button
                type="button"
                onClick={handleNext}
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
                className="studio-press px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Câu tiếp theo
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
