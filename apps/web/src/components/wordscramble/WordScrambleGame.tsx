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
  WORD_SCRAMBLE_HINT_COST,
  WORD_SCRAMBLE_PACK_META,
  WORD_SCRAMBLE_PACK_ORDER,
  WORD_SCRAMBLE_WORDS,
  normalizeVietnameseWord,
  type WordScrambleAction,
  type WordScramblePack,
  type WordScrambleState,
} from '../../../../../packages/shared/src/games/wordscramble/index';
import {
  ArrowLeft,
  Check,
  Delete,
  Flame,
  HelpCircle,
  Home,
  Lightbulb,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Send,
  Shuffle,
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

export interface WordScrambleGameProps {
  snapshot?: RoomSnapshot;
  state: WordScrambleState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: WordScrambleAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

interface PoolTile {
  poolId: number;
  char: string;
}

export function WordScrambleGame({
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
}: WordScrambleGameProps) {
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Local interactive tile pool & slot assignments (keyed by round + word id)
  const wordKey = `${state.currentRound}_${state.currentWord.id}_${state.scrambledLetters.join('')}`;
  const [poolTiles, setPoolTiles] = useState<PoolTile[]>(() =>
    state.scrambledLetters.map((char, idx) => ({ poolId: idx, char }))
  );
  const [slotAssignments, setSlotAssignments] = useState<(number | null)[]>(() =>
    new Array(state.currentWord.letters.length).fill(null)
  );

  const prevWordKeyRef = useRef(wordKey);
  const prevHistoryLenRef = useRef(state.history.length);
  const prevWrongRef = useRef(state.wrongAttemptsThisRound);
  const prevPhaseRef = useRef(state.phase);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;
  const activePlayer = state.players[state.currentTurnIndex] ?? state.players[0];
  const canInteract =
    state.phase === 'playing' &&
    Boolean(activePlayer) &&
    !activePlayer.isBot &&
    (isLocalHotseat || activePlayer.id === myPlayerId);

  const lockedSlotSet = useMemo(
    () => new Set(state.revealedIndices),
    [state.revealedIndices]
  );

  const charByPoolId = useMemo(() => {
    const map = new Map<number, string>();
    for (const t of poolTiles) {
      map.set(t.poolId, t.char);
    }
    return map;
  }, [poolTiles]);

  // Reset tile pool when a new word starts
  useEffect(() => {
    if (prevWordKeyRef.current !== wordKey) {
      prevWordKeyRef.current = wordKey;
      setPoolTiles(state.scrambledLetters.map((char, idx) => ({ poolId: idx, char })));
      setSlotAssignments(new Array(state.currentWord.letters.length).fill(null));
      setWrongFlash(false);
    }
  }, [wordKey, state.scrambledLetters, state.currentWord.letters.length]);

  // Sync hint-revealed indices into locked answer slots automatically
  useEffect(() => {
    if (state.revealedIndices.length === 0) return;
    setSlotAssignments((prev) => {
      const next =
        prev.length === state.currentWord.letters.length
          ? [...prev]
          : new Array<number | null>(state.currentWord.letters.length).fill(null);

      let changed = false;
      for (const slotIdx of state.revealedIndices) {
        const expectedChar = state.currentWord.letters[slotIdx];
        if (!expectedChar) continue;
        const currentPoolId = next[slotIdx];
        if (currentPoolId !== null && charByPoolId.get(currentPoolId) === expectedChar) {
          continue;
        }
        // Find an unused pool tile matching expectedChar, or reclaim from a non-locked slot
        const usedIds = new Set(next.filter((id): id is number => id !== null));
        let candidate = poolTiles.find(
          (t) => t.char === expectedChar && !usedIds.has(t.poolId)
        );
        if (!candidate) {
          const donorSlot = next.findIndex(
            (id, idx) =>
              id !== null &&
              !lockedSlotSet.has(idx) &&
              charByPoolId.get(id) === expectedChar
          );
          if (donorSlot >= 0) {
            const stolenId = next[donorSlot]!;
            next[donorSlot] = null;
            candidate = poolTiles.find((t) => t.poolId === stolenId);
          }
        }
        if (candidate) {
          next[slotIdx] = candidate.poolId;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [
    state.revealedIndices,
    state.currentWord.letters,
    poolTiles,
    charByPoolId,
    lockedSlotSet,
  ]);

  // Audio + celebration reactions on solved/wrong/game_over transitions
  useEffect(() => {
    if (state.history.length > prevHistoryLenRef.current) {
      const latest = state.history[state.history.length - 1];
      if (latest?.solved) {
        soundManager.playCorrect();
        triggerHaptic('success');
        confetti({
          particleCount: 44,
          spread: 66,
          origin: { y: 0.56 },
          colors: ['#FB7185', '#F43F5E', '#FBBF24', '#38BDF8'],
        });
      } else if (latest?.skipped) {
        soundManager.playCard();
      }
    }
    prevHistoryLenRef.current = state.history.length;
  }, [state.history]);

  useEffect(() => {
    if (state.wrongAttemptsThisRound > prevWrongRef.current) {
      soundManager.playAlert();
      triggerHaptic('medium');
      setWrongFlash(true);
      const t = window.setTimeout(() => setWrongFlash(false), 650);
      prevWrongRef.current = state.wrongAttemptsThisRound;
      return () => window.clearTimeout(t);
    }
    prevWrongRef.current = state.wrongAttemptsThisRound;
  }, [state.wrongAttemptsThisRound]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      triggerHaptic('success');
      confetti({
        particleCount: 90,
        spread: 80,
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
    async (action: WordScrambleAction) => {
      const res = await onAction(action);
      if (res && !res.ok && res.error) {
        setErrorToast(res.error);
      }
    },
    [onAction]
  );

  const usedPoolIds = useMemo(
    () => new Set(slotAssignments.filter((id): id is number => id !== null)),
    [slotAssignments]
  );

  const isGuessComplete =
    slotAssignments.length === state.currentWord.letters.length &&
    slotAssignments.every((id) => id !== null);

  const hasUnlockedFilled = slotAssignments.some(
    (id, idx) => id !== null && !lockedSlotSet.has(idx)
  );

  const handleTapPoolTile = useCallback(
    (poolId: number) => {
      if (!canInteract) return;
      if (usedPoolIds.has(poolId)) return;
      const emptyIdx = slotAssignments.findIndex((id) => id === null);
      if (emptyIdx < 0) return;
      soundManager.playStone();
      triggerHaptic('light');
      setSlotAssignments((prev) => {
        const next = [...prev];
        next[emptyIdx] = poolId;
        return next;
      });
    },
    [canInteract, usedPoolIds, slotAssignments]
  );

  const handleTapAnswerSlot = useCallback(
    (slotIdx: number) => {
      if (!canInteract) return;
      if (lockedSlotSet.has(slotIdx)) return;
      if (slotAssignments[slotIdx] === null) return;
      soundManager.playCard();
      setSlotAssignments((prev) => {
        const next = [...prev];
        next[slotIdx] = null;
        return next;
      });
    },
    [canInteract, lockedSlotSet, slotAssignments]
  );

  const handleUndoLetter = useCallback(() => {
    if (!canInteract) return;
    let lastFilled = -1;
    for (let i = slotAssignments.length - 1; i >= 0; i -= 1) {
      if (slotAssignments[i] !== null && !lockedSlotSet.has(i)) {
        lastFilled = i;
        break;
      }
    }
    if (lastFilled < 0) return;
    soundManager.playCard();
    setSlotAssignments((prev) => {
      const next = [...prev];
      next[lastFilled] = null;
      return next;
    });
  }, [canInteract, slotAssignments, lockedSlotSet]);

  const handleLocalShuffle = useCallback(() => {
    if (!canInteract) return;
    soundManager.playCard();
    setPoolTiles((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    });
  }, [canInteract]);

  const handleSubmitGuess = useCallback(() => {
    if (!canInteract || !activePlayer || !isGuessComplete) return;
    const guess = slotAssignments
      .map((id) => (id !== null ? (charByPoolId.get(id) ?? '') : ''))
      .join('');
    void dispatchAction({
      type: 'SUBMIT_GUESS',
      playerId: activePlayer.id,
      guess,
    });
  }, [canInteract, activePlayer, isGuessComplete, slotAssignments, charByPoolId, dispatchAction]);

  const handleUseHint = useCallback(() => {
    if (!canInteract || !activePlayer) return;
    soundManager.playCard();
    void dispatchAction({
      type: 'USE_HINT',
      playerId: activePlayer.id,
    });
  }, [canInteract, activePlayer, dispatchAction]);

  const handleSkipWord = useCallback(() => {
    if (!canInteract || !activePlayer) return;
    soundManager.playCard();
    void dispatchAction({
      type: 'SKIP_WORD',
      playerId: activePlayer.id,
    });
  }, [canInteract, activePlayer, dispatchAction]);

  const handleChangePack = useCallback(
    (pack: WordScramblePack) => {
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

  // Full keyboard support (Escape modal close, Backspace, Enter, accent-insensitive letter pick)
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
      if (showChat || showRules || !canInteract) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        handleUndoLetter();
        return;
      }
      if (e.key === 'Enter') {
        if (isGuessComplete) {
          e.preventDefault();
          handleSubmitGuess();
        }
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const upperKey = e.key.toUpperCase();
        const normKey = normalizeVietnameseWord(upperKey);
        if (!normKey) return;

        // Exact uppercase match first, then accent-insensitive base letter match
        const match =
          poolTiles.find((t) => !usedPoolIds.has(t.poolId) && t.char === upperKey) ??
          poolTiles.find(
            (t) => !usedPoolIds.has(t.poolId) && normalizeVietnameseWord(t.char) === normKey
          );
        if (match) {
          e.preventDefault();
          handleTapPoolTile(match.poolId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showChat,
    showRules,
    canInteract,
    handleUndoLetter,
    isGuessComplete,
    handleSubmitGuess,
    poolTiles,
    usedPoolIds,
    handleTapPoolTile,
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

  // Group answer slot indices by Vietnamese syllable lengths for clean visual word gaps
  const syllableGroups = useMemo(() => {
    const groups: number[][] = [];
    let cursor = 0;
    for (const len of state.currentWord.syllableLengths) {
      const indices: number[] = [];
      for (let i = 0; i < len; i += 1) {
        indices.push(cursor);
        cursor += 1;
      }
      groups.push(indices);
    }
    return groups;
  }, [state.currentWord.syllableLengths]);

  const wordPackMeta = WORD_SCRAMBLE_PACK_META[state.currentWord.pack];
  const canUseHint =
    canInteract &&
    state.revealedIndices.length < Math.max(0, state.currentWord.letters.length - 1);
  const totalSolved = state.history.filter((h) => h.solved).length;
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
            <span aria-hidden="true">🔀</span>
            <span className="hidden min-[480px]:inline">Đảo Chữ Tiếng Việt</span>
            <span className="min-[480px]:hidden">Đảo Chữ</span>
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/30 text-rose-100 border border-rose-300/45 shrink-0">
            Vòng {state.currentRound}/{state.totalRounds}
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          {state.phase === 'playing' && activePlayer ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-white text-[10px] font-black shadow-xs truncate">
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
            <span>{wordPackMeta.emoji}</span>
            <span>{wordPackMeta.label}</span>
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
            aria-label="Xem luật chơi Đảo Chữ Tiếng Việt"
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
        {/* LEFT COLUMN: BOARD + CONTROLS (NON-NESTED SIBLINGS) */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1.5 min-h-0 overflow-hidden">
          <section
            data-ui-slot="board"
            className="flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1.5 overflow-hidden"
          >
            {state.phase === 'playing' ? (
              <>
                {/* COMPACT CLUE BANNER */}
                <div className="shrink-0 rounded-2xl bg-white/95 border-2 border-rose-200/90 px-2.5 py-1.5 sm:px-3.5 sm:py-2 [@media(max-height:460px)]:px-2.5 [@media(max-height:460px)]:py-1 shadow-sm flex items-center gap-2">
                  <span
                    className="text-2xl sm:text-3xl [@media(max-height:460px)]:text-xl leading-none shrink-0"
                    aria-hidden="true"
                  >
                    {state.currentWord.emoji}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-rose-500">
                      <span>
                        {wordPackMeta.emoji} {wordPackMeta.label}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-slate-500">
                        {state.currentWord.syllableLengths.length} tiếng ({state.currentWord.letters.length} chữ)
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm lg:text-base [@media(max-height:460px)]:text-[12px] font-black text-slate-900 leading-snug line-clamp-2">
                      {state.currentWord.hint}
                    </p>
                  </div>
                  {activePlayer && (
                    <span
                      className={[
                        'hidden min-[540px]:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 border',
                        canInteract
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-sky-50 text-sky-700 border-sky-200',
                      ].join(' ')}
                    >
                      <span>{getAvatarById(activePlayer.avatarId).emoji}</span>
                      <span className="max-w-[68px] truncate">{activePlayer.name}</span>
                    </span>
                  )}
                </div>

                {/* INTERACTIVE LETTER TILE ARENA */}
                <div className="flex-1 min-h-0 rounded-2xl bg-white/95 border-2 border-rose-200/90 p-2 sm:p-3.5 [@media(max-height:460px)]:p-1.5 shadow-sm flex flex-col items-center justify-evenly gap-1.5 overflow-hidden">
                  {/* ANSWER SLOTS GROUPED BY VIETNAMESE SYLLABLES */}
                  <div className="w-full flex flex-col items-center gap-1">
                    <div className="text-[10px] sm:text-xs font-extrabold text-slate-500 flex items-center gap-1.5">
                      <span>
                        {wrongFlash
                          ? '❌ Chưa đúng rồi — thử đảo lại vị trí nhé!'
                          : canInteract
                            ? 'Chạm ô chữ bên dưới hoặc gõ bàn phím để ghép đáp án:'
                            : `⏳ Đang chờ ${activePlayer?.name ?? 'đối thủ'} giải từ...`}
                      </span>
                    </div>
                    <div
                      className={[
                        'flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-1.5 transition-colors rounded-xl px-2 py-1',
                        wrongFlash ? 'bg-red-50 ring-2 ring-red-300' : '',
                      ].join(' ')}
                    >
                      {syllableGroups.map((groupIndices, gIdx) => (
                        <div key={gIdx} className="inline-flex items-center gap-1 sm:gap-1.5">
                          {groupIndices.map((slotIdx) => {
                            const assignedPoolId = slotAssignments[slotIdx];
                            const letter =
                              assignedPoolId !== null
                                ? (charByPoolId.get(assignedPoolId) ?? '')
                                : '';
                            const isLockedHint = lockedSlotSet.has(slotIdx);

                            return (
                              <button
                                key={slotIdx}
                                type="button"
                                disabled={!canInteract || isLockedHint || assignedPoolId === null}
                                onClick={() => handleTapAnswerSlot(slotIdx)}
                                aria-label={
                                  isLockedHint
                                    ? `Ô đáp án ${slotIdx + 1}: chữ gợi ý ${letter} đã khóa`
                                    : assignedPoolId !== null
                                      ? `Ô đáp án ${slotIdx + 1}: chữ ${letter}, chạm để trả lại`
                                      : `Ô đáp án ${slotIdx + 1}: trống`
                                }
                                className={[
                                  'w-8 h-9 sm:w-11 sm:h-12 [@media(max-height:460px)]:w-8 [@media(max-height:460px)]:h-8 rounded-xl font-black text-sm sm:text-xl [@media(max-height:460px)]:text-sm flex items-center justify-center border-2 transition-all select-none',
                                  isLockedHint
                                    ? 'bg-amber-100 border-amber-400 text-amber-900 shadow-xs cursor-default'
                                    : assignedPoolId !== null
                                      ? 'bg-gradient-to-br from-rose-500 to-pink-500 border-rose-300 text-white shadow-sm cursor-pointer hover:brightness-105 active:scale-95'
                                      : 'bg-rose-50/70 border-dashed border-rose-300 text-rose-300 cursor-default',
                                ].join(' ')}
                                title={
                                  isLockedHint
                                    ? 'Chữ gợi ý đã khóa'
                                    : assignedPoolId !== null
                                      ? 'Chạm để trả lại chữ'
                                      : 'Ô trống'
                                }
                              >
                                {letter || '·'}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* SUBTLE DIVIDER */}
                  <div className="w-full max-w-md flex items-center gap-2 px-2">
                    <div className="flex-1 h-px bg-rose-100" />
                    <span className="text-[10px] font-black uppercase tracking-wider text-rose-400 shrink-0">
                      Kho chữ đảo ngược
                    </span>
                    <div className="flex-1 h-px bg-rose-100" />
                  </div>

                  {/* SCRAMBLED LETTER TILES POOL */}
                  <div className="w-full flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-1">
                    {poolTiles.map((tile) => {
                      const isUsed = usedPoolIds.has(tile.poolId);
                      return (
                        <button
                          key={tile.poolId}
                          type="button"
                          disabled={!canInteract || isUsed}
                          aria-pressed={isUsed}
                          aria-label={`Chọn chữ ${tile.char}${isUsed ? ' (đã dùng)' : ''}`}
                          onClick={() => handleTapPoolTile(tile.poolId)}
                          className={[
                            'w-9 h-9 sm:w-11 sm:h-11 [@media(max-height:460px)]:w-8 [@media(max-height:460px)]:h-8 rounded-xl font-black text-sm sm:text-lg [@media(max-height:460px)]:text-sm flex items-center justify-center border transition-all select-none',
                            isUsed
                              ? 'bg-slate-100 border-slate-200 text-slate-300 scale-90 cursor-default'
                              : canInteract
                                ? 'bg-gradient-to-b from-amber-50 to-rose-50 border-rose-300 border-b-[3px] border-b-rose-400 text-slate-900 shadow-xs hover:-translate-y-0.5 hover:bg-rose-50 active:translate-y-0 cursor-pointer'
                                : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed',
                          ].join(' ')}
                        >
                          {tile.char}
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
                    <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-400 text-white flex items-center justify-center text-2xl sm:text-3xl shadow-md shrink-0">
                      {winnerPlayer ? getAvatarById(winnerPlayer.avatarId).emoji : '🏆'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-rose-500">
                        Tổng Kết Đảo Chữ
                      </div>
                      <h2 className="font-black text-sm sm:text-lg text-slate-900 truncate">
                        {winnerPlayer
                          ? `${winnerPlayer.name} chiến thắng!`
                          : 'Hòa điểm ngang tài ngang sức!'}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-1">
                        {state.winReason}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right px-2.5 py-1.5 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-sm">
                    <div className="text-lg sm:text-2xl font-black leading-none">
                      {totalSolved}/{state.totalRounds}
                    </div>
                    <div className="text-[10px] font-bold opacity-90">từ giải đúng</div>
                  </div>
                </div>

                {/* SCROLLABLE WORD RECAP */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5 content-start">
                  {state.history.map((item) => (
                    <div
                      key={`${item.roundNumber}_${item.wordId}`}
                      className={[
                        'rounded-xl px-2.5 py-1.5 border text-[11px] sm:text-xs flex items-center justify-between gap-2',
                        item.solved
                          ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                          : 'bg-slate-50 border-slate-200 text-slate-700',
                      ].join(' ')}
                    >
                      <span className="truncate font-black">
                        {item.emoji} {item.display}
                      </span>
                      <span className="shrink-0 font-bold text-[10px]">
                        {item.solved
                          ? `${item.playerName} +${item.pointsAwarded}đ`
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
                <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                  <button
                    type="button"
                    disabled={!canInteract || !hasUnlockedFilled}
                    onClick={handleUndoLetter}
                    className={[
                      'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-colors shrink-0',
                      canInteract && hasUnlockedFilled
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title="Xóa chữ vừa đặt (Backspace)"
                    aria-label="Xóa chữ vừa đặt"
                  >
                    <Delete className="w-3.5 h-3.5" />
                    <span className="hidden min-[740px]:inline">Xóa</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canInteract}
                    onClick={handleLocalShuffle}
                    className={[
                      'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-colors shrink-0',
                      canInteract
                        ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title="Trộn lại thứ tự các ô chữ"
                    aria-label="Trộn lại thứ tự các ô chữ"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span className="hidden min-[740px]:inline">Trộn</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canUseHint}
                    onClick={handleUseHint}
                    className={[
                      'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-colors shrink-0',
                      canUseHint
                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title={`Mở 1 chữ cái đúng (-${WORD_SCRAMBLE_HINT_COST}đ)`}
                    aria-label={`Mở 1 chữ cái gợi ý, trừ ${WORD_SCRAMBLE_HINT_COST} điểm`}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>Gợi ý -{WORD_SCRAMBLE_HINT_COST}đ</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canInteract}
                    onClick={handleSkipWord}
                    className={[
                      'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-colors shrink-0',
                      canInteract
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title="Bỏ qua từ này để qua vòng tiếp theo"
                    aria-label="Bỏ qua từ hiện tại"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Bỏ qua</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!canInteract || !isGuessComplete}
                  onClick={handleSubmitGuess}
                  aria-label="Gửi đáp án từ đã ghép"
                  className={[
                    'inline-flex items-center gap-1 px-3 sm:px-4 py-1 rounded-xl font-black text-xs sm:text-sm transition-all shrink-0',
                    canInteract && isGuessComplete
                      ? 'bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 text-white shadow-sm cursor-pointer active:scale-95'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed',
                  ].join(' ')}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Gửi đáp án</span>
                </button>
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
                  aria-label="Chơi lại 8 vòng Đảo Chữ mới"
                  className="inline-flex items-center gap-1.5 px-4 py-1 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Chơi lại 8 vòng mới</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COMPACT SIDEBAR: CERTIFIED ZERO-CLIP BUDGET FOR 667x375 & 844x390 */}
        <aside className="w-[172px] sm:w-[208px] lg:w-[258px] [@media(max-height:460px)]:w-[196px] shrink-0 h-full flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          {/* PROGRESS & STREAK CARD (~42px) */}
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
                ✅ {totalSolved} từ
              </span>
            </div>
            <div className="w-full h-1.5 sm:h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 transition-all duration-500"
                style={{
                  width: `${Math.max(
                    6,
                    Math.round((state.history.length / Math.max(1, state.totalRounds)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* ZERO-TRUNCATION 5-PACK SWITCHER (~86px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 px-1.5 py-1 shadow-xs">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 mb-0.5 flex items-center justify-between">
              <span>Đổi chủ đề</span>
              <span className="text-rose-500">{WORD_SCRAMBLE_WORDS.length} từ</span>
            </div>
            <div role="group" aria-label="Đổi chủ đề Đảo Chữ Tiếng Việt" className="grid grid-cols-2 gap-1">
              {WORD_SCRAMBLE_PACK_ORDER.map((packId) => {
                const meta = WORD_SCRAMBLE_PACK_META[packId];
                const isActive = state.pack === packId;
                return (
                  <button
                    key={packId}
                    type="button"
                    aria-pressed={isActive}
                    aria-label={`Chọn chủ đề ${meta.label}`}
                    onClick={() => handleChangePack(packId)}
                    className={[
                      packId === 'mix' ? 'col-span-2' : '',
                      'px-1.5 py-0.5 rounded-md text-[10px] font-extrabold flex items-center justify-center gap-1 border transition-colors cursor-pointer truncate',
                      isActive
                        ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white border-transparent shadow-xs'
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
                        {player.score}đ · {player.solvedCount} từ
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

      {/* TOAST NOTIFICATION (BOTTOM-12 SO IT NEVER OVERLAPS CLUE OR SIDEBAR) */}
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
          aria-label="Luật chơi Đảo Chữ Tiếng Việt"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-white border-2 border-rose-200 p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-1.5">
                <span>🔀</span>
                <span>Luật chơi Đảo Chữ Tiếng Việt</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Đóng luật chơi Đảo Chữ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 font-medium list-disc pl-5">
              <li>Hai người luân phiên giải 8 từ khóa tiếng Việt bị đảo lộn chữ cái!</li>
              <li>Chạm các ô chữ (hoặc gõ bàn phím) để ghép thành từ đúng theo gợi ý.</li>
              <li>
                Giải đúng nhận ngay <strong>+100đ</strong> và thưởng thêm <strong>+20đ</strong> cho
                mỗi chuỗi giải đúng liên tiếp!
              </li>
              <li>
                Bí quá có thể bấm <strong>💡 Gợi ý (-15đ)</strong> để mở khóa chữ tiếp theo, hoặc{' '}
                <strong>⏭️ Bỏ qua</strong>.
              </li>
              <li>Tự do đổi giữa 4 chủ đề (Tình Yêu, Ẩm Thực, Du Lịch, Đời Thường) với {WORD_SCRAMBLE_WORDS.length} từ!</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              aria-label="Đã hiểu luật chơi, bắt đầu ghép chữ"
              className="w-full py-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-sm cursor-pointer"
            >
              Hiểu rồi, ghép chữ thôi!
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
          aria-label="Trò chuyện nhanh Đảo Chữ Tiếng Việt"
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
                  Chưa có tin nhắn nào — cổ vũ đối phương giải chữ đi nào!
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
