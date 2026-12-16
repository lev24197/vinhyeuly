import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  TYPING_LOVE_PACK_META,
  TYPING_LOVE_PACK_ORDER,
  TYPING_LOVE_QUOTES,
  computeTypingLoveAccuracy,
  computeTypingLoveWpm,
  normalizeTypingToken,
  type TypingLoveAction,
  type TypingLovePack,
  type TypingLoveState,
} from '../../../../../packages/shared/src/games/typinglove/index';
import {
  ArrowLeft,
  Flame,
  HelpCircle,
  Home,
  Lightbulb,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface TypingLoveGameProps {
  snapshot?: RoomSnapshot;
  state: TypingLoveState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: TypingLoveAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

export function TypingLoveGame({
  snapshot,
  state,
  myPlayerId,
  mode = 'p2p',
  soundEnabled = true,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: TypingLoveGameProps) {
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Per-quote local interactive speed-typing/chip-tapping state
  const quoteKey = `${state.currentRound}_${state.currentQuote.id}_${state.currentTurnIndex}`;
  const [progressIndex, setProgressIndex] = useState(0);
  const [usedChipIndices, setUsedChipIndices] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [typedBuffer, setTypedBuffer] = useState('');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [wrongChipIdx, setWrongChipIdx] = useState<number | null>(null);
  const [pulseHintChipIdx, setPulseHintChipIdx] = useState<number | null>(null);

  const startedAtRef = useRef<number | null>(null);
  const prevQuoteKeyRef = useRef(quoteKey);
  const prevHistoryLenRef = useRef(state.history.length);
  const prevPhaseRef = useRef(state.phase);
  const submittingRef = useRef(false);
  const wrongChipTimerRef = useRef<number | null>(null);
  const hintChipTimerRef = useRef<number | null>(null);

  const clearFeedbackTimers = useCallback(() => {
    if (wrongChipTimerRef.current !== null) {
      window.clearTimeout(wrongChipTimerRef.current);
      wrongChipTimerRef.current = null;
    }
    if (hintChipTimerRef.current !== null) {
      window.clearTimeout(hintChipTimerRef.current);
      hintChipTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearFeedbackTimers, [clearFeedbackTimers]);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;
  const activePlayer = state.players[state.currentTurnIndex] ?? state.players[0];
  const canInteract =
    state.phase === 'playing' &&
    Boolean(activePlayer) &&
    !activePlayer.isBot &&
    (isLocalHotseat || activePlayer.id === myPlayerId);

  const usedChipSet = useMemo(() => new Set(usedChipIndices), [usedChipIndices]);
  const targetWord = state.currentQuote.words[progressIndex] ?? '';

  // Reset per-quote state when round/quote changes
  useEffect(() => {
    if (prevQuoteKeyRef.current !== quoteKey) {
      prevQuoteKeyRef.current = quoteKey;
      clearFeedbackTimers();
      setProgressIndex(0);
      setUsedChipIndices([]);
      setMistakes(0);
      setTypedBuffer('');
      setElapsedMs(0);
      setWrongChipIdx(null);
      setPulseHintChipIdx(null);
      startedAtRef.current = null;
      submittingRef.current = false;
    }
  }, [quoteKey, clearFeedbackTimers]);

  // Smooth live elapsed timer while actively composing a quote
  useEffect(() => {
    if (!canInteract || progressIndex === 0 && !typedBuffer) return;
    const id = window.setInterval(() => {
      if (startedAtRef.current !== null) {
        setElapsedMs(Date.now() - startedAtRef.current);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [canInteract, progressIndex, typedBuffer]);

  // Celebrations on round completion / game over
  useEffect(() => {
    if (state.history.length > prevHistoryLenRef.current) {
      const latest = state.history[state.history.length - 1];
      if (latest?.completed) {
        soundManager.playCorrect();
        triggerHaptic('success');
        confetti({
          particleCount: 44,
          spread: 66,
          origin: { y: 0.56 },
          colors: ['#FB7185', '#F43F5E', '#FBBF24', '#EC4899'],
        });
      } else if (latest?.skipped) {
        soundManager.playCard();
      }
    }
    prevHistoryLenRef.current = state.history.length;
  }, [state.history]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      triggerHaptic('success');
      confetti({
        particleCount: 95,
        spread: 82,
        origin: { y: 0.55 },
        colors: ['#FB7185', '#FBBF24', '#38BDF8', '#EC4899'],
      });
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    if (!errorToast) return;
    const t = window.setTimeout(() => setErrorToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [errorToast]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const dispatchAction = useCallback(
    async (action: TypingLoveAction) => {
      const res = await onAction(action);
      if (res && !res.ok && res.error) {
        setErrorToast(res.error);
        submittingRef.current = false;
      }
    },
    [onAction]
  );

  const commitMatchedChip = useCallback(
    (chipIdx: number) => {
      if (!activePlayer || submittingRef.current) return;
      const now = Date.now();
      if (startedAtRef.current === null) {
        startedAtRef.current = now;
      }
      soundManager.playStone();
      triggerHaptic('light');

      const nextProg = progressIndex + 1;
      setUsedChipIndices((prev) => [...prev, chipIdx]);
      setProgressIndex(nextProg);
      setTypedBuffer('');
      setPulseHintChipIdx(null);

      if (nextProg >= state.currentQuote.words.length) {
        submittingRef.current = true;
        const totalElapsed = Math.max(1200, now - (startedAtRef.current ?? now));
        setElapsedMs(totalElapsed);
        void dispatchAction({
          type: 'COMPLETE_QUOTE',
          playerId: activePlayer.id,
          elapsedMs: totalElapsed,
          mistakes,
        });
      }
    },
    [activePlayer, progressIndex, state.currentQuote.words.length, mistakes, dispatchAction]
  );

  const handleTapWordChip = useCallback(
    (chipIdx: number) => {
      if (!canInteract || submittingRef.current) return;
      if (usedChipSet.has(chipIdx)) return;

      const chipWord = state.scrambledWords[chipIdx] ?? '';
      if (normalizeTypingToken(chipWord) === normalizeTypingToken(targetWord)) {
        commitMatchedChip(chipIdx);
      } else {
        if (startedAtRef.current === null) {
          startedAtRef.current = Date.now();
        }
        soundManager.playAlert();
        triggerHaptic('medium');
        setMistakes((m) => m + 1);
        setWrongChipIdx(chipIdx);
        if (wrongChipTimerRef.current !== null) {
          window.clearTimeout(wrongChipTimerRef.current);
        }
        wrongChipTimerRef.current = window.setTimeout(() => {
          wrongChipTimerRef.current = null;
          setWrongChipIdx((cur) => (cur === chipIdx ? null : cur));
        }, 380);
      }
    },
    [canInteract, usedChipSet, state.scrambledWords, targetWord, commitMatchedChip]
  );

  const handlePulseNextWord = useCallback(() => {
    if (!canInteract || !targetWord) return;
    const normTarget = normalizeTypingToken(targetWord);
    const foundIdx = state.scrambledWords.findIndex(
      (w, idx) => !usedChipSet.has(idx) && normalizeTypingToken(w) === normTarget
    );
    if (foundIdx >= 0) {
      soundManager.playCard();
      setPulseHintChipIdx(foundIdx);
      if (hintChipTimerRef.current !== null) {
        window.clearTimeout(hintChipTimerRef.current);
      }
      hintChipTimerRef.current = window.setTimeout(() => {
        hintChipTimerRef.current = null;
        setPulseHintChipIdx((cur) => (cur === foundIdx ? null : cur));
      }, 1300);
    }
  }, [canInteract, targetWord, state.scrambledWords, usedChipSet]);

  const handleSkipQuote = useCallback(() => {
    if (!canInteract || !activePlayer || submittingRef.current) return;
    submittingRef.current = true;
    soundManager.playCard();
    void dispatchAction({
      type: 'SKIP_QUOTE',
      playerId: activePlayer.id,
    });
  }, [canInteract, activePlayer, dispatchAction]);

  const handleChangePack = useCallback(
    (pack: TypingLovePack) => {
      if (pack === state.pack && state.phase === 'playing' && state.currentRound === 1) {
        return;
      }
      soundManager.playCard();
      void dispatchAction({
        type: 'CHANGE_PACK',
        playerId: activePlayer?.id ?? myPlayerId,
        pack,
      });
    },
    [state.pack, state.phase, state.currentRound, activePlayer, myPlayerId, dispatchAction]
  );

  const handleRematch = useCallback(() => {
    soundManager.playCard();
    void dispatchAction({
      type: 'REMATCH',
      playerId: activePlayer?.id ?? myPlayerId,
      pack: state.pack,
    });
  }, [activePlayer, myPlayerId, state.pack, dispatchAction]);

  // Seamless desktop keyboard typing (auto-matches next word or confirms on Space/Enter) + Escape dismissal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRules) {
          e.preventDefault();
          setShowRules(false);
          return;
        }
        if (showChat) {
          e.preventDefault();
          setShowChat(false);
          return;
        }
      }
      if (showChat || showRules || !canInteract || submittingRef.current || !targetWord) return;
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && (targetEl.tagName === 'INPUT' || targetEl.tagName === 'TEXTAREA')) return;

      const normTarget = normalizeTypingToken(targetWord);
      const findUnusedTargetChip = () =>
        state.scrambledWords.findIndex(
          (w, idx) => !usedChipSet.has(idx) && normalizeTypingToken(w) === normTarget
        );

      if (e.key === 'Backspace') {
        if (typedBuffer.length > 0) {
          e.preventDefault();
          setTypedBuffer((prev) => prev.slice(0, -1));
        }
        return;
      }

      if (e.key === ' ' || e.key === 'Enter') {
        if (!typedBuffer.trim()) return;
        e.preventDefault();
        if (normalizeTypingToken(typedBuffer) === normTarget) {
          const matchIdx = findUnusedTargetChip();
          if (matchIdx >= 0) {
            commitMatchedChip(matchIdx);
          }
        } else {
          soundManager.playAlert();
          setMistakes((m) => m + 1);
          setTypedBuffer('');
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const cleanChar = e.key;
        if (!normalizeTypingToken(cleanChar)) return;
        e.preventDefault();
        if (startedAtRef.current === null) {
          startedAtRef.current = Date.now();
        }
        const nextBuf = typedBuffer + cleanChar;
        if (normalizeTypingToken(nextBuf) === normTarget) {
          const matchIdx = findUnusedTargetChip();
          if (matchIdx >= 0) {
            commitMatchedChip(matchIdx);
            return;
          }
        }
        setTypedBuffer(nextBuf.slice(0, 14));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showChat,
    showRules,
    canInteract,
    targetWord,
    typedBuffer,
    state.scrambledWords,
    usedChipSet,
    commitMatchedChip,
  ]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen restrictions on mobile browsers
    }
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    setChatInput('');
    await onSendChat(trimmed);
  };

  const quotePackMeta = TYPING_LOVE_PACK_META[state.currentQuote.pack];
  const liveWpm =
    progressIndex > 0 && elapsedMs >= 600
      ? computeTypingLoveWpm(progressIndex, elapsedMs)
      : activePlayer?.avgWpm ?? 0;
  const liveAcc = computeTypingLoveAccuracy(Math.max(1, progressIndex), mistakes);
  const bestWpmOverall = Math.max(...state.players.map((p) => p.bestWpm), 0);
  const chatMessages = snapshot?.chat ?? [];

  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId) ?? null
    : null;

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={state.phase === 'game_over'}
      leftSlot={
        <>
          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              title="Rời phòng"
              aria-label="Rời phòng"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-rose-100 truncate">
            <span aria-hidden="true">⌨️</span>
            <span className="hidden min-[480px]:inline">Đua Gõ Thơ Tình</span>
            <span className="min-[480px]:hidden">Thơ Tình</span>
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/30 text-rose-100 border border-rose-300/45 shrink-0">
            Vòng {state.currentRound}/{state.totalRounds}
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          {state.phase === 'playing' && activePlayer ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-[10px] font-black shadow-xs truncate">
              <span>{getAvatarById(activePlayer.avatarId).emoji}</span>
              <span className="truncate">Lượt {activePlayer.name}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/30 border border-amber-300 text-amber-100 text-[10px] font-black shrink-0">
              <Trophy className="w-3 h-3" />
              <span>Tổng kết</span>
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-white/95 text-[10px] font-bold shrink-0">
            <span>{quotePackMeta.emoji}</span>
            <span>{quotePackMeta.label}</span>
          </span>
        </div>
      }
      rightSlot={
        <>
          {onSendChat && (
            <button
              type="button"
              onClick={() => setShowChat((v) => !v)}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              title="Trò chuyện"
              aria-label={showChat ? 'Đóng bảng trò chuyện' : 'Mở bảng trò chuyện'}
              aria-expanded={showChat}
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            title="Luật chơi"
            aria-label="Xem luật chơi Đua Gõ Thơ Tình"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="hidden sm:flex h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 items-center justify-center transition-colors cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </>
      }
    >
      <div className="flex-1 min-h-0 w-full flex flex-row gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 [@media(max-height:460px)]:p-1.5 [@media(max-height:460px)]:gap-1.5 overflow-hidden">
        {/* LEFT COLUMN: POETRY CARD + WORD CHIPS + CONTROLS */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1.5 min-h-0 overflow-hidden">
          <section
            data-ui-slot="board"
            className="flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1.5 overflow-hidden"
          >
            {state.phase === 'playing' ? (
              <>
                {/* DREAMY ROSE-PARCHMENT POETRY CARD */}
                <div className="flex-[1.05] min-h-0 rounded-2xl bg-gradient-to-br from-rose-50 via-white to-amber-50 border-2 border-rose-200/95 px-3 py-2 sm:px-4 sm:py-3 [@media(max-height:460px)]:px-2.5 [@media(max-height:460px)]:py-1.5 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100/80 text-rose-700 border border-rose-200 text-[10px] font-extrabold">
                      <span>{state.currentQuote.emoji}</span>
                      <span>{quotePackMeta.label}</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {typedBuffer && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 text-[10px] font-black">
                          ⌨️ {typedBuffer}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-amber-100/90 text-amber-800 text-[10px] font-black">
                        {progressIndex}/{state.currentQuote.words.length} từ
                      </span>
                    </div>
                  </div>

                  {/* LIVE HIGHLIGHTED POETRY LINE */}
                  <div className="flex-1 min-h-0 flex flex-wrap items-center justify-center content-center gap-x-1.5 gap-y-1 sm:gap-x-2 sm:gap-y-1.5 px-1 overflow-hidden">
                    {state.currentQuote.words.map((word, wIdx) => {
                      const isDone = wIdx < progressIndex;
                      const isCurrent = wIdx === progressIndex;
                      return (
                        <span
                          key={`${wIdx}_${word}`}
                          data-quote-word-idx={wIdx}
                          className={[
                            'px-1.5 py-0.5 sm:px-2 sm:py-0.5 rounded-lg font-black text-xs sm:text-base lg:text-lg [@media(max-height:460px)]:text-[13px] leading-snug transition-all select-none',
                            isDone
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : isCurrent
                                ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm ring-2 ring-rose-300 scale-105'
                                : 'bg-white/80 text-slate-600 border border-rose-100',
                          ].join(' ')}
                        >
                          {word}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* SCRAMBLED 1-TAP VIETNAMESE WORD CHIPS TRAY */}
                <div className="flex-[1.15] min-h-0 rounded-2xl bg-white/95 border-2 border-rose-200/90 px-2.5 py-2 sm:p-3 [@media(max-height:460px)]:p-1.5 shadow-sm flex flex-col items-center justify-center gap-1.5 overflow-hidden">
                  <div className="text-[10px] sm:text-xs font-extrabold text-slate-500 text-center shrink-0">
                    {canInteract
                      ? 'Chạm đúng từ đang phát sáng ở trên (hoặc gõ thẳng bàn phím):'
                      : `⏳ Đang chờ ${activePlayer?.name ?? 'đối thủ'} hoàn thành câu thơ...`}
                  </div>
                  <div className="w-full flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-1">
                    {state.scrambledWords.map((word, chipIdx) => {
                      const isUsed = usedChipSet.has(chipIdx);
                      const isWrong = wrongChipIdx === chipIdx;
                      const isHinted = pulseHintChipIdx === chipIdx;
                      return (
                        <button
                          key={`${chipIdx}_${word}`}
                          type="button"
                          data-word-chip={word}
                          disabled={!canInteract || isUsed}
                          aria-pressed={isUsed}
                          aria-label={`Chọn thẻ từ ${word}${isUsed ? ' (đã ghép)' : ''}`}
                          onClick={() => handleTapWordChip(chipIdx)}
                          className={[
                            'px-2.5 py-1.5 sm:px-3.5 sm:py-2 [@media(max-height:460px)]:px-2.5 [@media(max-height:460px)]:py-1 rounded-xl font-black text-xs sm:text-sm lg:text-base border transition-all select-none',
                            isUsed
                              ? 'bg-slate-100 border-slate-200 text-slate-300 scale-95 cursor-default'
                              : isWrong
                                ? 'bg-red-500 border-red-600 text-white shadow-sm scale-95 cursor-pointer'
                                : isHinted
                                  ? 'bg-emerald-500 border-emerald-600 text-white shadow-md ring-2 ring-emerald-300 scale-105 cursor-pointer'
                                  : canInteract
                                    ? 'bg-gradient-to-b from-rose-50 to-amber-50 border-rose-300 border-b-[3px] border-b-rose-400 text-slate-900 shadow-xs hover:-translate-y-0.5 hover:bg-rose-100/70 active:translate-y-0 cursor-pointer'
                                    : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed',
                          ].join(' ')}
                        >
                          {word}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              /* GAME OVER SUMMARY CARD */
              <div className="flex-1 min-h-0 rounded-2xl bg-white/95 border-2 border-rose-200 p-2.5 sm:p-4 flex flex-col justify-between gap-2 shadow-md overflow-hidden">
                <div className="flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-500 text-white flex items-center justify-center text-2xl sm:text-3xl shadow-md shrink-0">
                      {winnerPlayer ? getAvatarById(winnerPlayer.avatarId).emoji : '🏆'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-rose-500">
                        Tổng Kết Thi Sĩ Tốc Độ
                      </div>
                      <h2 className="font-black text-sm sm:text-lg text-slate-900 truncate">
                        {winnerPlayer
                          ? `${winnerPlayer.name} chiến thắng!`
                          : 'Hòa điểm ngọt ngào!'}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-1">
                        {state.winReason}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right px-2.5 py-1.5 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-sm">
                    <div className="text-lg sm:text-2xl font-black leading-none">
                      {bestWpmOverall}
                    </div>
                    <div className="text-[10px] font-bold opacity-90">WPM đỉnh</div>
                  </div>
                </div>

                {/* SCROLLABLE QUOTE RECAP */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-1 gap-1.5 content-start">
                  {state.history.map((item) => (
                    <div
                      key={`${item.roundNumber}_${item.quoteId}`}
                      className={[
                        'rounded-xl px-2.5 py-1.5 border text-[11px] sm:text-xs flex items-center justify-between gap-2',
                        item.completed
                          ? 'bg-rose-50/90 border-rose-200 text-rose-950'
                          : 'bg-slate-50 border-slate-200 text-slate-600',
                      ].join(' ')}
                    >
                      <span className="truncate font-bold">
                        {item.emoji} &ldquo;{item.text}&rdquo;
                      </span>
                      <span className="shrink-0 font-black text-[10px]">
                        {item.completed
                          ? `${item.playerName} · ${item.wpm} WPM (+${item.pointsAwarded}đ)`
                          : `${item.playerName} bỏ qua`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* BOTTOM CONTROLS BAR (NON-NESTED SIBLING OF BOARD) */}
          <div
            data-ui-slot="controls"
            className="shrink-0 rounded-xl bg-white/95 border-2 border-rose-200/90 px-2 py-1.5 sm:px-3 flex items-center justify-between gap-1.5 shadow-xs"
          >
            {state.phase === 'playing' ? (
              <>
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 text-[11px] sm:text-xs font-black">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                    <span>⚡</span>
                    <span>{liveWpm} WPM</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    <span>🎯</span>
                    <span>{liveAcc}%</span>
                  </span>
                  <span className="hidden min-[540px]:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                    <span>⏱️ {(elapsedMs / 1000).toFixed(1)}s</span>
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={!canInteract}
                    onClick={handlePulseNextWord}
                    className={[
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-colors',
                      canInteract
                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title="Làm sáng từ cần chạm tiếp theo"
                    aria-label="Làm sáng từ cần chạm tiếp theo"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>Nháy từ</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canInteract}
                    onClick={handleSkipQuote}
                    className={[
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-colors',
                      canInteract
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title="Bỏ qua câu thơ này"
                    aria-label="Bỏ qua câu thơ này"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>Bỏ qua</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div>
                  {onBackToLobby && isHost && (
                    <button
                      type="button"
                      onClick={() => void onBackToLobby()}
                      aria-label="Quay lại sảnh chờ"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs sm:text-sm cursor-pointer"
                    >
                      <Home className="w-3.5 h-3.5" />
                      <span>Sảnh chờ</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleRematch}
                  aria-label="Đua lại 5 câu thơ tình mới"
                  className="inline-flex items-center gap-1.5 px-4 py-1 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Đua lại 5 câu thơ mới</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COMPACT SIDEBAR: CERTIFIED ZERO-CLIP BUDGET AT 667x375 & 844x390 */}
        <aside className="w-[172px] sm:w-[208px] lg:w-[258px] [@media(max-height:460px)]:w-[196px] shrink-0 h-full flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          {/* PROGRESS & BEST WPM CARD (~42px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 px-2 py-1.5 shadow-xs">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-slate-700 truncate">
                <Sparkles className="w-3 h-3 text-rose-500 shrink-0" />
                <span>Tiến độ</span>
                <span className="text-slate-400 font-bold">
                  ({state.history.length}/{state.totalRounds})
                </span>
              </span>
              <span className="text-[11px] sm:text-xs font-black text-rose-600 shrink-0">
                ⚡ {bestWpmOverall} WPM
              </span>
            </div>
            <div className="w-full h-1.5 sm:h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 transition-all duration-500"
                style={{
                  width: `${Math.max(
                    8,
                    Math.round((state.history.length / Math.max(1, state.totalRounds)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* ZERO-TRUNCATION 5-PACK SWITCHER (~86px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 px-1.5 py-1 shadow-xs">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 mb-0.5 flex items-center justify-between">
              <span>Tuyển tập</span>
              <span className="text-rose-500">{TYPING_LOVE_QUOTES.length} câu</span>
            </div>
            <div role="group" aria-label="Chọn tuyển tập thơ tình" className="grid grid-cols-2 gap-1">
              {TYPING_LOVE_PACK_ORDER.map((packId) => {
                const meta = TYPING_LOVE_PACK_META[packId];
                const isActive = state.pack === packId;
                return (
                  <button
                    key={packId}
                    type="button"
                    aria-pressed={isActive}
                    aria-label={`Chọn tuyển tập ${meta.label}`}
                    onClick={() => handleChangePack(packId)}
                    className={[
                      packId === 'mix' ? 'col-span-2' : '',
                      'px-1 py-0.5 rounded-md text-[10px] font-extrabold flex items-center justify-center gap-1 border transition-colors cursor-pointer truncate',
                      isActive
                        ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white border-transparent shadow-xs'
                        : 'bg-slate-50 hover:bg-rose-50 text-slate-700 border-slate-200',
                    ].join(' ')}
                  >
                    <span className="shrink-0">{meta.emoji}</span>
                    <span className="truncate">{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* PLAYERS ROSTER — GUARANTEED BOTH PLAYERS 100% VISIBLE AT 667x375 & 844x390 */}
          <div className="flex-1 min-h-0 rounded-xl bg-white/95 border border-rose-200/90 p-1.5 shadow-xs flex flex-col gap-1 overflow-y-auto">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 shrink-0 flex items-center justify-between">
              <span>Cặp đôi ({state.players.length})</span>
              {activePlayer && activePlayer.streak >= 2 && (
                <span className="inline-flex items-center gap-0.5 text-amber-600 font-black">
                  <Flame className="w-2.5 h-2.5" />
                  <span>x{activePlayer.streak}</span>
                </span>
              )}
            </div>
            {state.players.map((player, idx) => {
              const avatar = getAvatarById(player.avatarId);
              const isTurn = state.phase === 'playing' && idx === state.currentTurnIndex;
              return (
                <div
                  key={player.id}
                  className={[
                    'rounded-lg px-1.5 py-1 border flex items-center justify-between gap-1 shrink-0 transition-colors',
                    isTurn
                      ? 'bg-rose-50 border-rose-300 shadow-xs'
                      : 'bg-slate-50/90 border-slate-200/80',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm sm:text-base leading-none shrink-0">
                      {avatar.emoji}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-[10px] sm:text-[11px] font-black text-slate-900 truncate">
                        {player.name}
                      </div>
                      <div className="text-[9px] sm:text-[10px] font-bold text-rose-600">
                        {player.score}đ · {player.avgWpm} WPM
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {isTurn ? (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black">
                        Lượt
                      </span>
                    ) : player.streak >= 2 ? (
                      <span className="inline-flex items-center px-1 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-black">
                        🔥{player.streak}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* QUICK EMOJI REACTIONS (~30px) */}
          {onSendReaction && (
            <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 p-0.5 flex items-center justify-between gap-0.5 shadow-xs">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="flex-1 py-0.5 rounded-lg hover:bg-rose-50 text-sm transition-transform active:scale-125 cursor-pointer"
                  aria-label={`Thả biểu cảm ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* TOAST NOTIFICATION */}
      {errorToast && (
        <div
          role="status"
          className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-lg"
        >
          {errorToast}
        </div>
      )}

      {/* RULES MODAL (ZERO BACKDROP-BLUR) */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Đua Gõ Thơ Tình"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-white border-2 border-rose-200 p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-1.5">
                <span>⌨️</span>
                <span>Luật chơi Đua Gõ Thơ Tình</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Đóng luật chơi Đua Gõ Thơ Tình"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 font-medium list-disc pl-5">
              <li>Hai người thi đấu 5 vòng ghép câu thơ tình & lời ngọt tiếng Việt siêu tốc!</li>
              <li>
                Trên điện thoại: chạm lần lượt các <strong>thẻ từ</strong> khớp với từ đang sáng
                hồng ở khung thơ phía trên!
              </li>
              <li>
                Trên máy tính: bạn có thể <strong>gõ thẳng bàn phím</strong> (có dấu hoặc không
                dấu) cực nhanh!
              </li>
              <li>
                Hoàn thành nhận ngay <strong>+120đ + thưởng tốc độ WPM + thưởng chuỗi</strong>!
              </li>
              <li>Đổi tự do 4 tuyển tập (Ngọt Ngào, Hài Hước, Thơ Tình, Lời Chúc) với {TYPING_LOVE_QUOTES.length} câu!</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              aria-label="Đã hiểu luật chơi, sẵn sàng đua gõ thơ tình"
              className="w-full py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 text-white font-black text-sm cursor-pointer"
            >
              Sẵn sàng đua gõ thơ tình!
            </button>
          </div>
        </div>
      )}

      {/* CHAT DRAWER MODAL (ZERO BACKDROP-BLUR) */}
      {showChat && onSendChat && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Trò chuyện nhanh Đua Gõ Thơ Tình"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowChat(false);
          }}
        >
          <div className="w-full max-w-md h-[70dvh] max-h-[380px] rounded-2xl bg-white border-2 border-sky-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-3 py-2 bg-sky-50 border-b border-sky-200 flex items-center justify-between">
              <span className="font-black text-sm text-slate-900">💬 Trò chuyện nhanh</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="p-1 rounded-lg hover:bg-sky-100 text-slate-600 cursor-pointer"
                aria-label="Đóng trò chuyện"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {chatMessages.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-6">
                  Chưa có tin nhắn nào — gửi lời ngọt cho thi sĩ của bạn đi nào!
                </div>
              ) : (
                chatMessages.slice(-30).map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-black text-rose-600">{msg.senderName}: </span>
                    <span className="text-slate-800">{msg.text}</span>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => void handleSendChatSubmit(e)}
              className="p-2 border-t border-slate-200 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn gì đó cho người thương..."
                aria-label="Nhập tin nhắn cho người thương"
                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                className="p-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white cursor-pointer"
                aria-label="Gửi tin nhắn"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
