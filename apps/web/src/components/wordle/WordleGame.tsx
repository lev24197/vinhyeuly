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
  WORDLE_WORD_BANK,
  WORDLE_WORD_LENGTH,
  normalizeWordleInput,
  type WordleAction,
  type WordleLetterState,
  type WordleState,
} from '../../../../../packages/shared/src/games/wordle/index';
import {
  ArrowLeft,
  ArrowRight,
  Delete,
  HelpCircle,
  Home,
  Lightbulb,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface WordleGameProps {
  snapshot?: RoomSnapshot;
  state: WordleState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: WordleAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

const KEYBOARD_ROWS: readonly (readonly string[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
] as const;

const STATE_PRIORITY: Record<WordleLetterState, number> = {
  absent: 1,
  present: 2,
  correct: 3,
};

function getTileClasses(tileState: WordleLetterState | 'draft' | 'empty'): string {
  if (tileState === 'correct') {
    return 'bg-emerald-500 border-emerald-300 text-white shadow-sm';
  }
  if (tileState === 'present') {
    return 'bg-amber-500 border-amber-300 text-white shadow-sm';
  }
  if (tileState === 'absent') {
    return 'bg-slate-700 border-slate-500 text-slate-200';
  }
  if (tileState === 'draft') {
    return 'bg-white/15 border-pink-400 text-white scale-[1.03]';
  }
  return 'bg-slate-900/75 border-white/20 text-white/60';
}

function getKeyClasses(keyState: WordleLetterState | undefined, isActionKey: boolean): string {
  if (isActionKey) {
    return 'bg-gradient-to-b from-rose-500 to-pink-600 border-rose-300/60 text-white hover:brightness-110';
  }
  if (keyState === 'correct') {
    return 'bg-emerald-500 border-emerald-300 text-white';
  }
  if (keyState === 'present') {
    return 'bg-amber-500 border-amber-300 text-white';
  }
  if (keyState === 'absent') {
    return 'bg-slate-800 border-slate-700 text-slate-400';
  }
  return 'bg-slate-700/95 border-white/20 text-white hover:bg-slate-600';
}

export function WordleGame({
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
}: WordleGameProps) {
  const [draft, setDraft] = useState('');
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const prevPhaseRef = useRef(state.phase);
  const prevRoundRef = useRef(state.roundNumber);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);

  // Determine active player (supports online P2P/Socket, vs Bot, and 2P Local Hotseat)
  const activePlayer = useMemo(() => {
    if (isLocalHotseat) {
      const candidates = state.players.filter((p) => !p.solved && !p.failed);
      if (candidates.length > 0) {
        return [...candidates].sort((a, b) => a.guesses.length - b.guesses.length)[0];
      }
      return state.players[0];
    }
    return state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
  }, [isLocalHotseat, state.players, myPlayerId]);

  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== activePlayer?.id) ?? null,
    [state.players, activePlayer?.id]
  );

  // Clear draft on round change or phase reset
  useEffect(() => {
    if (prevRoundRef.current !== state.roundNumber || state.phase !== 'playing') {
      setDraft('');
    }
    prevRoundRef.current = state.roundNumber;
  }, [state.roundNumber, state.phase]);

  // Auto-dismiss transient error toast
  useEffect(() => {
    if (!errorToast) return;
    const t = window.setTimeout(() => setErrorToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [errorToast]);

  // Celebratory sound & confetti on win
  useEffect(() => {
    if (prevPhaseRef.current !== state.phase) {
      if (state.phase === 'round_over' || state.phase === 'game_over') {
        if (soundEnabled) soundManager.playWin();
        const didIWin =
          (state.phase === 'round_over' && state.roundWinnerId === activePlayer?.id) ||
          (state.phase === 'game_over' && state.winnerId === activePlayer?.id);
        if (didIWin) {
          try {
            confetti({ particleCount: 55, spread: 70, origin: { y: 0.6 } });
          } catch {
            // ignore in headless mode
          }
        }
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.roundWinnerId, state.winnerId, activePlayer?.id, soundEnabled]);

  // Aggregate best known letter state for on-screen keyboard coloring
  const keyStateMap = useMemo(() => {
    const map: Record<string, WordleLetterState> = {};
    for (const row of activePlayer?.guesses ?? []) {
      for (let i = 0; i < WORDLE_WORD_LENGTH; i++) {
        const ch = row.guess[i];
        const st = row.states[i];
        if (!ch || !st) continue;
        const prev = map[ch];
        if (!prev || STATE_PRIORITY[st] > STATE_PRIORITY[prev]) {
          map[ch] = st;
        }
      }
    }
    return map;
  }, [activePlayer?.guesses]);

  const canType =
    state.phase === 'playing' && Boolean(activePlayer && !activePlayer.solved && !activePlayer.failed);

  const handleSubmitGuess = useCallback(async () => {
    if (!canType || !activePlayer) return;
    const normalized = normalizeWordleInput(draft);
    if (normalized.length < WORDLE_WORD_LENGTH) {
      if (soundEnabled) soundManager.playAlert();
      setErrorToast('Nhập đủ 5 chữ cái (A–Z) rồi nhấn Gửi nhé!');
      return;
    }

    const res = await onAction({
      type: 'SUBMIT_GUESS',
      playerId: activePlayer.id,
      guess: normalized,
    });
    if (res && !res.ok) {
      if (soundEnabled) soundManager.playAlert();
      setErrorToast(res.error ?? 'Từ đoán không hợp lệ.');
      return;
    }
    if (soundEnabled) soundManager.playCard();
    triggerHaptic('light');
    setDraft('');
  }, [activePlayer, canType, draft, onAction, soundEnabled]);

  const handleKeyPress = useCallback(
    (key: string) => {
      if (!canType) return;
      if (key === 'ENTER') {
        void handleSubmitGuess();
        return;
      }
      if (key === 'BACK') {
        setDraft((prev) => prev.slice(0, -1));
        if (soundEnabled) soundManager.playStone();
        return;
      }
      const norm = normalizeWordleInput(key);
      if (norm.length === 1) {
        setDraft((prev) => {
          if (prev.length >= WORDLE_WORD_LENGTH) return prev;
          if (soundEnabled) soundManager.playStone();
          return prev + norm;
        });
      }
    },
    [canType, handleSubmitGuess, soundEnabled]
  );

  // Physical keyboard support (A-Z, Enter, Backspace) + Escape modal/drawer dismissal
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
      if (showRules || showChat) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleKeyPress('ENTER');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeyPress('BACK');
      } else if (e.key.length === 1) {
        const norm = normalizeWordleInput(e.key);
        if (norm.length === 1) {
          e.preventDefault();
          handleKeyPress(norm);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyPress, showRules, showChat]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleUseHint = () => {
    if (!activePlayer || activePlayer.usedHint || state.phase !== 'playing') return;
    if (soundEnabled) soundManager.playReaction();
    triggerHaptic('light');
    void onAction({ type: 'USE_HINT', playerId: activePlayer.id });
  };

  const handleNextRound = () => {
    if (!activePlayer) return;
    if (soundEnabled) soundManager.playCard();
    void onAction({ type: 'NEXT_ROUND', playerId: activePlayer.id });
  };

  const handleRematch = () => {
    if (!activePlayer) return;
    if (soundEnabled) soundManager.playCard();
    void onAction({ type: 'REMATCH', playerId: activePlayer.id });
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore unsupported fullscreen
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !onSendChat) return;
    setChatInput('');
    void onSendChat(text);
  };

  const maxGuesses = state.settings.maxGuesses;
  const activeGuesses = activePlayer?.guesses ?? [];
  const activeAvatar = getAvatarById(activePlayer?.avatarId ?? 'bear');
  const rivalAvatar = rivalPlayer ? getAvatarById(rivalPlayer.avatarId) : null;
  const showClue = Boolean(activePlayer?.usedHint || state.phase !== 'playing');

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={state.phase === 'game_over'}
      header={
        <div className="h-full px-2 sm:px-3 flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-1.5 min-w-0">
            {onBackToLobby && (
              <button
                type="button"
                onClick={() => void onBackToLobby()}
                className="px-2 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                title="Quay lại phòng chờ"
                aria-label="Quay lại phòng chờ"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Phòng</span>
              </button>
            )}
            {onLeave && (
              <button
                type="button"
                onClick={onLeave}
                className="px-2 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                title="Về Sảnh Chính"
                aria-label="Về sảnh chính"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Sảnh</span>
              </button>
            )}
            <span className="font-black text-xs sm:text-sm truncate ml-1">
              🔤 Đoán Từ 5 Chữ
            </span>
            <span className="px-2 py-0.5 rounded-full bg-rose-500/30 border border-rose-300/40 text-[10px] font-black shrink-0">
              Ván {state.roundNumber} · BO{state.settings.targetWins * 2 - 1}
            </span>
            <span className="hidden md:inline-flex px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold truncate">
              {state.secretEntry.category}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleUseHint}
              disabled={!canType || Boolean(activePlayer?.usedHint)}
              aria-pressed={Boolean(activePlayer?.usedHint)}
              aria-label={
                activePlayer?.usedHint
                  ? 'Đã mở gợi ý tiếng Việt'
                  : 'Mở gợi ý tiếng Việt, trừ 30 điểm thưởng'
              }
              className={`px-2 py-1 rounded-xl border text-[11px] font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 ${
                activePlayer?.usedHint
                  ? 'bg-amber-500/30 border-amber-300/50 text-amber-100'
                  : 'bg-amber-500/85 hover:bg-amber-400 border-amber-200 text-slate-950'
              }`}
              title="Mở gợi ý tiếng Việt (-30 điểm thưởng)"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {activePlayer?.usedHint ? 'Đã mở gợi ý' : 'Gợi ý'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
              aria-label="Xem luật chơi Wordle Đôi 5 Chữ"
              title="Luật chơi"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            {onSendChat && (
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
                aria-label={showChat ? 'Đóng bảng trò chuyện' : 'Mở bảng trò chuyện'}
                aria-expanded={showChat}
                title="Trò chuyện"
              >
                <MessageCircle className="w-3.5 h-3.5" />
              </button>
            )}
            {onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
                aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer hidden sm:flex"
              aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
              title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      }
    >
      {/* Main Zero-Scroll Landscape Arena */}
      <div className="h-full w-full flex flex-row gap-2 p-1.5 sm:p-2.5 overflow-hidden bg-[#170F24] text-white">
        {/* Left/Main Column: 6x5 Wordle Grid (board) + On-Screen QWERTY Keyboard (controls) */}
        <div className="flex-1 min-w-0 h-full flex flex-col justify-between gap-1.5 min-h-0">
          {/* Board Slot (Sibling, non-nested) */}
          <div
            data-ui-slot="board"
            className="flex-1 min-h-0 relative rounded-2xl border border-pink-300/25 bg-[#1F1430] p-1.5 sm:p-2.5 flex flex-col items-center justify-center overflow-hidden"
          >
            {isLocalHotseat && state.phase === 'playing' && activePlayer && (
              <div className="mb-1 px-2.5 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/40 text-[10px] font-black text-rose-100">
                Lượt đoán của {activeAvatar.emoji} {activePlayer.name}
              </div>
            )}

            {/* 6 x 5 Crisp Tile Matrix */}
            <div className="grid grid-rows-6 gap-1 sm:gap-1.5">
              {Array.from({ length: maxGuesses }).map((_, rowIdx) => {
                const submitted = activeGuesses[rowIdx];
                const isCurrentRow =
                  !submitted && rowIdx === activeGuesses.length && state.phase === 'playing';
                return (
                  <div key={rowIdx} className="grid grid-cols-5 gap-1 sm:gap-1.5">
                    {Array.from({ length: WORDLE_WORD_LENGTH }).map((__, colIdx) => {
                      let letter = '';
                      let modeState: WordleLetterState | 'draft' | 'empty' = 'empty';
                      if (submitted) {
                        letter = submitted.guess[colIdx] ?? '';
                        modeState = submitted.states[colIdx] ?? 'absent';
                      } else if (isCurrentRow) {
                        letter = draft[colIdx] ?? '';
                        modeState = letter ? 'draft' : 'empty';
                      }
                      return (
                        <div
                          key={colIdx}
                          className={`w-9 h-7 sm:w-11 sm:h-9 lg:w-12 lg:h-11 [@media(max-height:420px)]:w-8 [@media(max-height:420px)]:h-[26px] rounded-lg border-2 flex items-center justify-center font-black text-sm sm:text-base lg:text-lg select-none transition-transform duration-150 ${getTileClasses(
                            modeState
                          )}`}
                        >
                          {letter}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Inline Validation Toast */}
            {errorToast && (
              <div
                role="status"
                className="anim-tile-pop absolute bottom-1.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-rose-600 text-white text-[11px] font-black shadow-lg whitespace-nowrap pointer-events-none"
              >
                {errorToast}
              </div>
            )}

            {/* Round Over / Game Over Overlay */}
            {(state.phase === 'round_over' || state.phase === 'game_over') && (
              <div
                className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/88 p-2 sm:p-3"
                role="dialog"
                aria-modal="true"
                aria-label={state.phase === 'game_over' ? 'Kết thúc trận Wordle Đôi' : `Kết quả ván ${state.roundNumber}`}
              >
                <div className="w-full max-w-sm max-h-full overflow-y-auto rounded-2xl border-2 border-pink-400/55 bg-[#241638] p-3 sm:p-4 text-center space-y-2 shadow-2xl">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                    {state.phase === 'game_over'
                      ? '👑 Kết Thúc Trận Đấu!'
                      : `✨ Kết Quả Ván ${state.roundNumber}`}
                  </div>

                  <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/45 py-2 px-3">
                    <div className="text-[10px] font-bold text-emerald-200 uppercase">
                      Từ Bí Mật ({state.secretEntry.category})
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-white tracking-wider">
                      {state.secretEntry.display.toUpperCase()}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-100/90 mt-0.5">
                      {state.secretEntry.hint}
                    </div>
                  </div>

                  <p className="text-xs font-bold text-pink-100 leading-snug">
                    {state.winReason ?? state.statusText}
                  </p>

                  <div className="flex items-center justify-center gap-2 pt-1">
                    {state.phase === 'round_over' ? (
                      <button
                        type="button"
                        onClick={handleNextRound}
                        aria-label="Chuyển sang ván Wordle tiếp theo"
                        className="arcade-btn-3d flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Ván Tiếp Theo</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRematch}
                        aria-label={`Chơi lại trận Wordle BO${state.settings.targetWins * 2 - 1}`}
                        className="arcade-btn-3d flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Chơi Lại BO{state.settings.targetWins * 2 - 1}</span>
                      </button>
                    )}
                    {onLeave && (
                      <button
                        type="button"
                        onClick={onLeave}
                        aria-label="Quay lại sảnh chính"
                        className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-xs cursor-pointer"
                      >
                        ← Sảnh
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Controls Slot: Compact 3-Row QWERTY Keyboard */}
          <div
            data-ui-slot="controls"
            className="shrink-0 rounded-2xl border border-white/15 bg-[#1B122B] p-1 sm:p-1.5 space-y-1"
          >
            {KEYBOARD_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex items-center justify-center gap-1">
                {row.map((key) => {
                  const isEnter = key === 'ENTER';
                  const isBack = key === 'BACK';
                  const isAction = isEnter || isBack;
                  const stateForKey = isAction ? undefined : keyStateMap[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!canType}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        handleKeyPress(key);
                      }}
                      className={`h-8 sm:h-9 [@media(max-height:420px)]:h-7 rounded-lg border font-black select-none touch-none cursor-pointer disabled:opacity-45 flex items-center justify-center active:scale-95 transition-transform ${
                        isAction
                          ? 'px-2 sm:px-3 text-[10px] sm:text-xs min-w-[44px] sm:min-w-[54px]'
                          : 'flex-1 max-w-[38px] sm:max-w-[44px] text-xs sm:text-sm'
                      } ${getKeyClasses(stateForKey, isAction)}`}
                      aria-label={isEnter ? 'Gửi từ đoán' : isBack ? 'Xóa chữ' : `Chữ ${key}`}
                    >
                      {isEnter ? 'GỬI' : isBack ? <Delete className="w-4 h-4" /> : key}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Right Side Panel: BO3 Scores, Vietnamese Clue, Rival Live Silhouette, Reactions */}
        <aside className="w-[196px] sm:w-[238px] lg:w-[276px] shrink-0 h-full flex flex-col gap-1.5 [@media(max-height:420px)]:gap-1 min-h-0 overflow-hidden">
          {/* BO3 Scoreboard Card */}
          <div className="rounded-2xl border border-pink-300/25 bg-[#1F1430] p-2 [@media(max-height:420px)]:p-1.5 space-y-1.5 [@media(max-height:420px)]:space-y-1 shrink-0">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-black text-pink-200 leading-tight">
              <span className="inline-flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                Tỉ Số BO{state.settings.targetWins * 2 - 1}
              </span>
              <span className="text-amber-300">Chạm {state.settings.targetWins}</span>
            </div>

            {state.players.map((p) => {
              const av = getAvatarById(p.avatarId);
              const isMe = p.id === activePlayer?.id;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border px-2 py-1 [@media(max-height:420px)]:py-0.5 flex items-center justify-between gap-1 text-xs ${
                    isMe
                      ? 'bg-rose-500/20 border-rose-400/50'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <span className="font-black truncate">
                    {av.emoji} {p.name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-bold text-slate-300 tabular-nums">
                      {p.score}đ
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500/25 text-amber-200 font-black text-[11px] tabular-nums leading-none">
                      ⭐ {p.wins}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Vietnamese Clue Card */}
          <div className="rounded-2xl border border-amber-400/30 bg-[#231932] p-2 [@media(max-height:420px)]:p-1.5 space-y-1 [@media(max-height:420px)]:space-y-0.5 shrink-0">
            <div className="flex items-center justify-between text-[10px] font-black text-amber-200 leading-tight">
              <span className="truncate">💡 Chủ đề: {state.secretEntry.category}</span>
            </div>
            {showClue ? (
              <p className="text-[11px] [@media(max-height:420px)]:text-[10px] font-bold text-amber-50 leading-snug [@media(max-height:420px)]:leading-tight line-clamp-2">
                “{state.secretEntry.hint}”
              </p>
            ) : (
              <button
                type="button"
                onClick={handleUseHint}
                disabled={!canType}
                aria-label="Mở gợi ý tiếng Việt, trừ 30 điểm"
                className="w-full py-1 px-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[11px] font-black cursor-pointer disabled:opacity-45"
              >
                💡 Mở gợi ý tiếng Việt (-30đ)
              </button>
            )}
          </div>

          {/* Rival Live Color-Tile Silhouette (NO letter leaks!) */}
          {rivalPlayer && (
            <div className="flex-1 min-h-0 rounded-2xl border border-white/15 bg-[#1B122B] p-2 [@media(max-height:420px)]:p-1.5 flex flex-col justify-start gap-1 overflow-hidden">
              <div className="flex items-center justify-between text-[10px] font-black text-sky-200 shrink-0 leading-tight">
                <span className="truncate">
                  {rivalAvatar?.emoji ?? '🤖'} {rivalPlayer.name}
                </span>
                <span className="tabular-nums text-slate-300 shrink-0">
                  {rivalPlayer.guesses.length}/{maxGuesses} lượt
                </span>
              </div>

              <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
                <div className="grid grid-rows-6 gap-1 [@media(max-height:420px)]:gap-0.5">
                  {Array.from({ length: maxGuesses }).map((_, rIdx) => {
                    const row = rivalPlayer.guesses[rIdx];
                    return (
                      <div
                        key={rIdx}
                        className="grid grid-cols-5 gap-1 [@media(max-height:420px)]:gap-0.5"
                      >
                        {Array.from({ length: WORDLE_WORD_LENGTH }).map((__, cIdx) => {
                          const st = row?.states[cIdx];
                          const colorCls =
                            st === 'correct'
                              ? 'bg-emerald-500 border-emerald-300'
                              : st === 'present'
                              ? 'bg-amber-500 border-amber-300'
                              : st === 'absent'
                              ? 'bg-slate-600 border-slate-500'
                              : 'bg-white/5 border-white/15';
                          return (
                            <span
                              key={cIdx}
                              className={`w-4 h-3.5 sm:w-5 sm:h-4 [@media(max-height:420px)]:w-3.5 [@media(max-height:420px)]:h-[9px] rounded-[3px] border block ${colorCls}`}
                            />
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Quick Reactions Strip */}
          {onSendReaction && (
            <div className="shrink-0 rounded-xl border border-white/15 bg-[#1B122B] px-1.5 py-1 [@media(max-height:420px)]:py-0.5 flex items-center justify-between gap-1">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    if (soundEnabled) soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="flex-1 py-0.5 rounded-lg hover:bg-white/15 text-sm cursor-pointer"
                  aria-label={`Thả ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Cách Chơi Wordle Đôi 5 Chữ"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl border-2 border-pink-400/45 bg-[#241638] text-white p-4 space-y-2.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">🔤 Cách Chơi Wordle Đôi 5 Chữ</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng hướng dẫn chơi Wordle"
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs font-semibold space-y-1.5 text-slate-200 list-disc pl-4">
              <li>Đoán từ tiếng Việt không dấu gồm đúng <b>5 chữ cái (A–Z)</b> từ kho <b>{WORDLE_WORD_BANK.length} từ</b> (VD: <b>TRANG</b> = Trăng, <b>CHUOI</b> = Chuối, <b>NGUOI</b> = Người) trong tối đa 6 lượt!</li>
              <li><b className="text-emerald-400">Ô Xanh lá</b>: Chữ đúng và nằm đúng vị trí!</li>
              <li><b className="text-amber-300">Ô Vàng cam</b>: Có chữ này trong từ bí mật nhưng khác vị trí!</li>
              <li><b className="text-slate-400">Ô Xám</b>: Chữ không có trong từ bí mật.</li>
              <li>Bạn có thể bấm <b>💡 Gợi ý</b> để xem mô tả tiếng Việt, đồng thời theo dõi bảng màu trực tiếp của đối phương! Ai thắng trước <b>2 ván (BO3)</b> sẽ vô địch!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Compact Chat Drawer */}
      {showChat && onSendChat && (
        <div
          role="dialog"
          aria-label="Bảng trò chuyện Wordle Đôi"
          className="fixed right-2 bottom-2 z-50 w-72 max-h-[75dvh] rounded-2xl border-2 border-pink-400/45 bg-[#241638] text-white shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="px-3 py-2 border-b border-white/15 flex items-center justify-between">
            <span className="font-black text-xs">💬 Trò Chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              aria-label="Đóng bảng trò chuyện"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-0 max-h-44 overflow-y-auto p-2 space-y-1.5 text-xs">
            {(snapshot?.chat ?? []).slice(-20).map((m) => (
              <div key={m.id} className="rounded-lg bg-white/10 px-2 py-1">
                <span className="font-black text-pink-300">{m.senderName}: </span>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleChatSubmit} className="p-2 border-t border-white/15 flex gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Cổ vũ người thương nào..."
              aria-label="Nhập tin nhắn cổ vũ"
              className="flex-1 min-w-0 rounded-lg bg-white/10 border border-white/20 px-2 py-1 text-xs text-white outline-none"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-lg bg-pink-500 text-white font-bold cursor-pointer"
              aria-label="Gửi tin nhắn"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
