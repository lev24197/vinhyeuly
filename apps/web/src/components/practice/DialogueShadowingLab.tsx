import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Mic,
  PenTool,
  Play,
  Square,
  Volume2,
} from 'lucide-react';
import {
  DIALOGUE_SCRIPTS,
  getDialogueById,
  type DialogueSpeaker,
} from '@mandarin-studio/shared/dialogue';
import { getGrammarLessonById } from '@mandarin-studio/shared/grammar';
import { soundManager } from '../../utils/sound';

export interface DialogueShadowingLabProps {
  completedIds?: Record<string, number>;
  onRecordPracticeResult?: (res: { kind: 'typing' | 'dialogue'; id: string; score: number }) => void;
  onSpeak?: (text: string, slow?: boolean) => void;
  onJumpToGrammar?: (lessonId: string) => void;
  onJumpToWriting?: (char: string) => void;
  onShadowingCheck?: (
    targetHanzi: string,
    targetPinyin: string
  ) => Promise<{ score: number; feedback: string; recognized?: string }> | null;
}

type DialogueMode = 'listen' | 'roleplay' | 'hanziOnly';

interface TurnCheckState {
  score: number;
  feedback: string;
  recognized?: string;
}

function firstHanzi(text: string): string | null {
  const m = text.match(/[\u4E00-\u9FFF\u3400-\u4DBF]/);
  return m ? m[0] : null;
}

export function DialogueShadowingLab({
  completedIds = {},
  onRecordPracticeResult,
  onSpeak,
  onJumpToGrammar,
  onJumpToWriting,
  onShadowingCheck,
}: DialogueShadowingLabProps) {
  const [activeId, setActiveId] = useState<string>(DIALOGUE_SCRIPTS[0].id);
  const [mode, setMode] = useState<DialogueMode>('listen');
  const [userRole, setUserRole] = useState<DialogueSpeaker>('B');
  const [slowMode, setSlowMode] = useState(false);
  const [showPinyin, setShowPinyin] = useState(true);
  const [showVietnamese, setShowVietnamese] = useState(true);
  const [showGrammarTags, setShowGrammarTags] = useState(true);
  const [peekedTurnIds, setPeekedTurnIds] = useState<Record<string, boolean>>({});
  const [playingTurnIdx, setPlayingTurnIdx] = useState<number | null>(null);
  const [checkingTurnId, setCheckingTurnId] = useState<string | null>(null);
  const [turnChecks, setTurnChecks] = useState<Record<string, TurnCheckState>>({});
  const timerRef = useRef<number | null>(null);

  const script = useMemo(
    () => getDialogueById(activeId) ?? DIALOGUE_SCRIPTS[0],
    [activeId]
  );

  const stopAutoPlay = () => {
    if (timerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPlayingTurnIdx(null);
  };

  useEffect(() => {
    stopAutoPlay();
    setTurnChecks({});
    setPeekedTurnIds({});
    return () => {
      if (timerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [activeId]);

  const startAutoPlay = () => {
    stopAutoPlay();
    if (!onSpeak || script.turns.length === 0) return;

    const runStep = (idx: number) => {
      if (idx >= script.turns.length) {
        setPlayingTurnIdx(null);
        return;
      }
      setPlayingTurnIdx(idx);
      const turn = script.turns[idx];
      onSpeak(turn.hanzi, slowMode);
      const estimatedMs = Math.max(2000, turn.hanzi.length * (slowMode ? 430 : 280) + 900);
      timerRef.current = window.setTimeout(() => {
        runStep(idx + 1);
      }, estimatedMs);
    };

    runStep(0);
  };

  const handleRecordTurnShadow = async (turnId: string, hanzi: string, pinyin: string) => {
    setCheckingTurnId(turnId);
    try {
      let checkRes: TurnCheckState;
      const promiseOrNull = onShadowingCheck ? onShadowingCheck(hanzi, pinyin) : null;
      if (promiseOrNull) {
        checkRes = await promiseOrNull;
      } else {
        // Fallback self-shadow mode when microphone/STT callback isn't wired
        checkRes = {
          score: 85,
          feedback: 'Đã đánh dấu hoàn thành lượt nhại theo mẫu — hãy bấm Loa để nghe đối chiếu lại thanh điệu!',
        };
      }

      if (checkRes.score >= 70) {
        soundManager.playCorrect();
      } else {
        soundManager.playWrong();
      }

      setTurnChecks((prev) => {
        const next = { ...prev, [turnId]: checkRes };
        const myTurns =
          mode === 'roleplay'
            ? script.turns.filter((t) => t.speaker === userRole)
            : script.turns;
        const doneScores = myTurns
          .map((t) => next[t.id]?.score)
          .filter((s): s is number => typeof s === 'number');
        if (doneScores.length >= myTurns.length && doneScores.length > 0) {
          const avg = Math.round(doneScores.reduce((a, b) => a + b, 0) / doneScores.length);
          soundManager.playCharComplete();
          onRecordPracticeResult?.({ kind: 'dialogue', id: script.id, score: avg });
        }
        return next;
      });
    } finally {
      setCheckingTurnId(null);
    }
  };

  const handleMarkCompleted = () => {
    soundManager.playCharComplete();
    onRecordPracticeResult?.({ kind: 'dialogue', id: script.id, score: 90 });
  };

  const completedCount = DIALOGUE_SCRIPTS.filter(
    (d) => (completedIds[`dialogue:${d.id}`] ?? 0) >= 60
  ).length;

  return (
    <div className="space-y-4">
      {/* Dialogue Picker Grid (12 survival mini-dialogues) */}
      <div className="studio-card rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-extrabold uppercase tracking-wide" style={{ color: 'var(--theme-muted-ink)' }}>
            12 Hội Thoại Sinh Tồn Siêu Cơ Bản
          </div>
          <div className="text-xs font-bold" style={{ color: 'var(--theme-accent)' }}>
            Đã luyện: {completedCount}/12 bài
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {DIALOGUE_SCRIPTS.map((d) => {
            const active = d.id === script.id;
            const score = completedIds[`dialogue:${d.id}`];
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveId(d.id)}
                className="shrink-0 rounded-xl px-3 py-2 text-left border transition cursor-pointer min-w-[156px]"
                style={{
                  backgroundColor: active ? 'var(--theme-accent-soft)' : 'var(--theme-surface-subtle)',
                  borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                }}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="text-[11px] font-bold"
                    style={{ color: active ? 'var(--theme-accent)' : 'var(--theme-muted-ink)' }}
                  >
                    #{d.order} · {d.difficulty}
                  </span>
                  {typeof score === 'number' && score >= 60 && (
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--tone-3)' }} />
                  )}
                </div>
                <div className="text-xs font-extrabold mt-0.5 truncate">{d.title}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Dialogue Controls */}
      <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
              >
                Hội thoại #{script.order} · {script.difficulty}
              </span>
              <span className="text-xs font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
                {script.subtitleVi}
              </span>
            </div>
            <h2 className="text-lg font-extrabold mt-1">{script.title}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
              Tình huống: {script.situationVi}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSlowMode((v) => !v)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
              style={{
                backgroundColor: slowMode ? 'var(--theme-accent-soft)' : 'var(--theme-surface-subtle)',
                borderColor: slowMode ? 'var(--theme-accent)' : 'var(--theme-border)',
                color: slowMode ? 'var(--theme-accent)' : 'var(--theme-ink)',
              }}
            >
              {slowMode ? 'Tốc độ: 0.65x Chậm' : 'Tốc độ: 1.0x Chuẩn'}
            </button>
            {onSpeak && (
              <button
                type="button"
                onClick={playingTurnIdx !== null ? stopAutoPlay : startAutoPlay}
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
                className="studio-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                {playingTurnIdx !== null ? (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    Dừng phát
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Nghe cả bài
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* 3 Modes + Display Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b" style={{ borderColor: 'var(--theme-border)' }}>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'listen' as const, label: 'Nghe & Phân tích' },
                { id: 'roleplay' as const, label: 'Đóng vai A/B Shadowing' },
                { id: 'hanziOnly' as const, label: 'Ẩn Pinyin đọc Chữ Hán' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className="studio-press px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
                style={{
                  backgroundColor: mode === m.id ? 'var(--theme-accent)' : 'var(--theme-surface-subtle)',
                  borderColor: mode === m.id ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: mode === m.id ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {mode !== 'hanziOnly' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowPinyin((v) => !v)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer"
                  style={{
                    backgroundColor: showPinyin ? 'var(--theme-accent-soft)' : 'transparent',
                    borderColor: showPinyin ? 'var(--theme-accent)' : 'var(--theme-border)',
                    color: showPinyin ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                  }}
                >
                  Pinyin
                </button>
                <button
                  type="button"
                  onClick={() => setShowVietnamese((v) => !v)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer"
                  style={{
                    backgroundColor: showVietnamese ? 'var(--theme-accent-soft)' : 'transparent',
                    borderColor: showVietnamese ? 'var(--theme-accent)' : 'var(--theme-border)',
                    color: showVietnamese ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                  }}
                >
                  Nghĩa Việt
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowGrammarTags((v) => !v)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer"
              style={{
                backgroundColor: showGrammarTags ? 'var(--theme-accent-soft)' : 'transparent',
                borderColor: showGrammarTags ? 'var(--theme-accent)' : 'var(--theme-border)',
                color: showGrammarTags ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
              }}
            >
              Tag Ngữ pháp
            </button>
          </div>
        </div>

        {/* Roleplay Role Switcher */}
        {mode === 'roleplay' && (
          <div
            className="rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
          >
            <span>
              Máy đọc vai <strong>{userRole === 'A' ? 'B' : 'A'}</strong> — bạn đóng vai{' '}
              <strong style={{ color: 'var(--theme-accent)' }}>{userRole}</strong> và nhại theo từng lượt!
            </span>
            <div className="flex gap-1.5">
              {(['A', 'B'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setUserRole(r)}
                  className="studio-press px-3 py-1 rounded-lg font-bold border cursor-pointer"
                  style={{
                    backgroundColor: userRole === r ? 'var(--theme-accent)' : 'var(--theme-surface)',
                    borderColor: userRole === r ? 'var(--theme-accent)' : 'var(--theme-border)',
                    color: userRole === r ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                  }}
                >
                  Tôi đóng vai {r}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Turns Conversation Stream */}
        <div className="space-y-3">
          {script.turns.map((turn, idx) => {
            const isPlaying = playingTurnIdx === idx;
            const isMyTurn = mode === 'roleplay' && turn.speaker === userRole;
            const isPeeked = Boolean(peekedTurnIds[turn.id]);
            const shouldShowPinyin = mode === 'hanziOnly' ? isPeeked : showPinyin;
            const shouldShowVi = mode === 'hanziOnly' ? isPeeked : showVietnamese;
            const checkState = turnChecks[turn.id];
            const writeChar = firstHanzi(turn.hanzi);

            return (
              <div
                key={turn.id}
                className={`rounded-2xl p-3.5 border-2 transition space-y-2 ${
                  turn.speaker === 'B' ? 'sm:ml-8' : 'sm:mr-8'
                }`}
                style={{
                  backgroundColor: isPlaying
                    ? 'var(--theme-accent-soft)'
                    : isMyTurn
                      ? 'var(--theme-surface)'
                      : 'var(--theme-surface-subtle)',
                  borderColor: isPlaying
                    ? 'var(--theme-accent)'
                    : isMyTurn
                      ? 'var(--tone-4)'
                      : 'var(--theme-border)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase"
                        style={{
                          backgroundColor:
                            turn.speaker === 'A'
                              ? 'rgba(29, 78, 216, 0.14)'
                              : 'rgba(4, 120, 87, 0.14)',
                          color: turn.speaker === 'A' ? 'var(--tone-4)' : 'var(--tone-3)',
                        }}
                      >
                        Vai {turn.speaker} · {turn.speakerLabelVi}
                      </span>
                      {isMyTurn && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--theme-accent-soft)',
                            color: 'var(--theme-accent)',
                          }}
                        >
                          Lượt của bạn
                        </span>
                      )}
                    </div>

                    <div className="font-hanzi text-lg sm:text-xl font-bold leading-snug">
                      {turn.hanzi}
                    </div>

                    {shouldShowPinyin && (
                      <div className="text-xs sm:text-sm font-medium" style={{ color: 'var(--theme-accent)' }}>
                        {turn.pinyin}
                      </div>
                    )}

                    {shouldShowVi && (
                      <div className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                        {turn.vietnamese}
                      </div>
                    )}

                    {turn.sandhiNote && shouldShowPinyin && (
                      <div className="text-[11px] font-medium" style={{ color: 'var(--tone-2)' }}>
                        Biến điệu: {turn.sandhiNote}
                      </div>
                    )}
                  </div>

                  {/* Per-turn action buttons */}
                  <div className="flex flex-wrap items-center gap-1 shrink-0">
                    {mode === 'hanziOnly' && (
                      <button
                        type="button"
                        onClick={() =>
                          setPeekedTurnIds((p) => ({ ...p, [turn.id]: !p[turn.id] }))
                        }
                        className="p-2 rounded-lg border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--theme-surface)',
                          borderColor: 'var(--theme-border)',
                        }}
                        title="Hiện/ẩn gợi ý Pinyin"
                        aria-label="Hiện hoặc ẩn Pinyin dòng này"
                      >
                        {isPeeked ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    )}

                    {onSpeak && (
                      <button
                        type="button"
                        onClick={() => onSpeak(turn.hanzi, slowMode)}
                        className="p-2 rounded-lg border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--theme-surface)',
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-accent)',
                        }}
                        aria-label={`Nghe câu ${turn.hanzi}`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    )}

                    {onJumpToWriting && writeChar && (
                      <button
                        type="button"
                        onClick={() => onJumpToWriting(writeChar)}
                        className="p-2 rounded-lg border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--theme-surface)',
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-muted-ink)',
                        }}
                        title={`Tập viết chữ "${writeChar}"`}
                        aria-label={`Tập viết chữ ${writeChar}`}
                      >
                        <PenTool className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Roleplay Speaking Trigger */}
                {isMyTurn && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={checkingTurnId === turn.id}
                      onClick={() => void handleRecordTurnShadow(turn.id, turn.hanzi, turn.pinyin)}
                      style={{
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-ink)',
                      }}
                      className="studio-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      {checkingTurnId === turn.id
                        ? 'Đang lắng nghe...'
                        : checkState
                          ? 'Nói lại lượt này'
                          : 'Nói & Chấm Shadowing'}
                    </button>
                    {checkState && (
                      <span
                        className="text-xs font-bold px-2.5 py-1 rounded-lg"
                        style={{
                          backgroundColor: 'var(--theme-surface-subtle)',
                          color: checkState.score >= 70 ? 'var(--tone-3)' : 'var(--tone-2)',
                        }}
                      >
                        {checkState.score}% · {checkState.feedback}
                      </span>
                    )}
                  </div>
                )}

                {/* Clickable Grammar Links */}
                {showGrammarTags && turn.grammarLessonIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {turn.grammarLessonIds.map((gid) => {
                      const gLesson = getGrammarLessonById(gid);
                      if (!gLesson) return null;
                      return (
                        <button
                          key={gid}
                          type="button"
                          onClick={() => onJumpToGrammar?.(gid)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer hover:opacity-85"
                          style={{
                            backgroundColor: 'var(--theme-surface)',
                            borderColor: 'var(--theme-border)',
                            color: 'var(--theme-muted-ink)',
                          }}
                        >
                          <BookOpen className="w-3 h-3" style={{ color: 'var(--theme-accent)' }} />
                          Bài {gLesson.order}: {gLesson.title.split('(')[0].trim()}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Manual Complete Action for Listen / Hanzi-Only Modes */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--theme-border)' }}>
          <span className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
            Mẹo: nghe 2 lần có Pinyin → chuyển sang &ldquo;Đóng vai A/B&rdquo; → cuối cùng thử &ldquo;Ẩn Pinyin&rdquo;!
          </span>
          <button
            type="button"
            onClick={handleMarkCompleted}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--tone-3)',
              color: 'var(--tone-3)',
            }}
          >
            <CheckCircle2 className="w-4 h-4" />
            Đánh dấu đã luyện xong bài này
          </button>
        </div>
      </div>
    </div>
  );
}
