import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  SUDOKU_MAX_HINTS,
  SUDOKU_SIZE,
  chooseSudokuBotPlacement,
  getSudokuBoxIndex,
  type SudokuDifficulty,
  type SudokuDuelAction,
  type SudokuDuelState,
} from '../../../../../packages/shared/src/games/sudokuduel/index';
import {
  ArrowLeft,
  Check,
  Eraser,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  Pencil,
  RefreshCw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { GameChromeV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface SudokuDuelGameProps {
  snapshot: RoomSnapshot;
  state: SudokuDuelState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: SudokuDuelAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const DIFFICULTY_PILLS: ReadonlyArray<{
  id: SudokuDifficulty;
  emoji: string;
  label: string;
}> = [
  { id: 'easy', emoji: '😊', label: 'Dễ' },
  { id: 'normal', emoji: '✨', label: 'Vừa' },
  { id: 'hard', emoji: '🔥', label: 'Khó' },
];

const DIGITS = [1, 2, 3, 4, 5, 6] as const;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function SudokuDuelGame({
  snapshot,
  state,
  myPlayerId,
  mode,
  connectionStatus,
  customServerUrl,
  soundEnabled,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: SudokuDuelGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1] ?? state.players[0],
    [state.players, myPlayer?.id]
  );

  const [selectedIndex, setSelectedIndex] = useState<number | null>(() => {
    const firstEmpty = state.givens.findIndex((v) => v === 0);
    return firstEmpty >= 0 ? firstEmpty : 0;
  });
  const [pencilMode, setPencilMode] = useState(false);
  const [notes, setNotes] = useState<Record<number, number[]>>({});
  const [wrongFlashIdx, setWrongFlashIdx] = useState<number | null>(null);
  const [recentGoodIdx, setRecentGoodIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<ReactionEvent[]>([]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const myPlayerRef = useRef(myPlayer);
  myPlayerRef.current = myPlayer;
  const rivalPlayerRef = useRef(rivalPlayer);
  rivalPlayerRef.current = rivalPlayer;

  // Reset pencil notes & initial selected blank ONLY on new round, difficulty switch, or rematch
  const prevRoundRef = useRef(state.roundNumber);
  const prevDiffRef = useRef(state.difficulty);
  const lastResetTsRef = useRef(0);

  useEffect(() => {
    const resetTs =
      state.lastEvent?.type === 'rematch' || state.lastEvent?.type === 'difficulty'
        ? state.lastEvent.timestamp
        : 0;
    const isNewReset = resetTs > 0 && resetTs !== lastResetTsRef.current;
    if (
      state.roundNumber !== prevRoundRef.current ||
      state.difficulty !== prevDiffRef.current ||
      isNewReset
    ) {
      if (isNewReset) lastResetTsRef.current = resetTs;
      setNotes({});
      setWrongFlashIdx(null);
      setRecentGoodIdx(null);
      const firstEmpty = state.givens.findIndex((v) => v === 0);
      setSelectedIndex(firstEmpty >= 0 ? firstEmpty : 0);
    }
    prevRoundRef.current = state.roundNumber;
    prevDiffRef.current = state.difficulty;
  }, [state.roundNumber, state.difficulty, state.givens, state.lastEvent]);

  // Live Rival Bot Solver Timer during human play
  useEffect(() => {
    if (
      state.phase !== 'playing' ||
      !rivalPlayer ||
      !rivalPlayer.isBot ||
      rivalPlayer.finished ||
      rivalPlayer.failed ||
      myPlayer?.finished ||
      myPlayer?.failed
    ) {
      return;
    }

    const baseMs =
      state.difficulty === 'hard' ? 2850 : state.difficulty === 'normal' ? 3750 : 4750;
    const jitter = Math.floor(Math.random() * 800) - 350;

    const timer = window.setTimeout(() => {
      const cur = stateRef.current;
      const bot = rivalPlayerRef.current;
      const me = myPlayerRef.current;
      if (
        cur.phase !== 'playing' ||
        !bot ||
        !bot.isBot ||
        bot.finished ||
        bot.failed ||
        me?.finished ||
        me?.failed
      ) {
        return;
      }
      const move = chooseSudokuBotPlacement(cur, bot.id);
      if (!move) return;
      void onActionRef.current({
        type: 'PLACE_DIGIT',
        playerId: bot.id,
        index: move.index,
        digit: move.digit,
      });
    }, Math.max(1500, baseMs + jitter));

    return () => window.clearTimeout(timer);
  }, [
    state.phase,
    state.difficulty,
    rivalPlayer?.id,
    rivalPlayer?.isBot,
    rivalPlayer?.filledCount,
    rivalPlayer?.mistakes,
    rivalPlayer?.finished,
    rivalPlayer?.failed,
    myPlayer?.finished,
    myPlayer?.failed,
  ]);

  // Flash timers
  useEffect(() => {
    if (wrongFlashIdx === null) return;
    const t = window.setTimeout(() => setWrongFlashIdx(null), 480);
    return () => window.clearTimeout(t);
  }, [wrongFlashIdx]);

  useEffect(() => {
    if (recentGoodIdx === null) return;
    const t = window.setTimeout(() => setRecentGoodIdx(null), 500);
    return () => window.clearTimeout(t);
  }, [recentGoodIdx]);

  // Victory confetti & SFX
  const prevPhaseRef = useRef(state.phase);
  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      if (state.winnerId === myPlayer?.id) {
        soundManager.playWin();
        confetti({ particleCount: 95, spread: 74, origin: { y: 0.58 } });
      } else {
        soundManager.playAlert();
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayer?.id]);

  // Floating reactions
  const lastReactionIdRef = useRef<string | null>(null);
  useEffect(() => {
    const reactions = snapshot.recentReactions;
    if (!reactions || reactions.length === 0) return;
    const latest = reactions[reactions.length - 1];
    if (latest.id === lastReactionIdRef.current) return;
    lastReactionIdRef.current = latest.id;
    soundManager.playReaction();
    setFloatingReactions((prev) => [...prev.slice(-6), latest]);
    const timer = window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((item) => item.id !== latest.id));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  // Fullscreen
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const stripPeerNotes = useCallback((placedIdx: number, placedDigit: number) => {
    const pr = Math.floor(placedIdx / SUDOKU_SIZE);
    const pc = placedIdx % SUDOKU_SIZE;
    const pBox = getSudokuBoxIndex(pr, pc);
    setNotes((prev) => {
      const next: Record<number, number[]> = {};
      for (const [kStr, list] of Object.entries(prev)) {
        const idx = Number(kStr);
        if (idx === placedIdx) continue;
        const r = Math.floor(idx / SUDOKU_SIZE);
        const c = idx % SUDOKU_SIZE;
        if (r === pr || c === pc || getSudokuBoxIndex(r, c) === pBox) {
          const filtered = list.filter((d) => d !== placedDigit);
          if (filtered.length > 0) next[idx] = filtered;
        } else if (list.length > 0) {
          next[idx] = list;
        }
      }
      return next;
    });
  }, []);

  const handleDigitInput = useCallback(
    async (digit: number) => {
      const me = myPlayerRef.current;
      const cur = stateRef.current;
      if (cur.phase !== 'playing' || !me || me.finished || me.failed || busy) return;
      if (selectedIndex === null) return;
      if (me.board[selectedIndex] !== 0) return;

      if (pencilMode) {
        soundManager.playStone();
        setNotes((prev) => {
          const existing = prev[selectedIndex] ?? [];
          const has = existing.includes(digit);
          const updated = has
            ? existing.filter((d) => d !== digit)
            : [...existing, digit].sort((a, b) => a - b);
          const next = { ...prev };
          if (updated.length > 0) next[selectedIndex] = updated;
          else delete next[selectedIndex];
          return next;
        });
        return;
      }

      const isCorrect = cur.solution[selectedIndex] === digit;
      if (isCorrect) {
        soundManager.playCorrect();
        setRecentGoodIdx(selectedIndex);
        stripPeerNotes(selectedIndex, digit);
      } else {
        soundManager.playAlert();
        setWrongFlashIdx(selectedIndex);
      }

      setBusy(true);
      try {
        await onActionRef.current({
          type: 'PLACE_DIGIT',
          playerId: me.id,
          index: selectedIndex,
          digit,
        });
      } finally {
        setBusy(false);
      }
    },
    [busy, pencilMode, selectedIndex, stripPeerNotes]
  );

  const handleClearNotes = useCallback(() => {
    if (selectedIndex === null) return;
    soundManager.playStone();
    setNotes((prev) => {
      if (!prev[selectedIndex]) return prev;
      const next = { ...prev };
      delete next[selectedIndex];
      return next;
    });
  }, [selectedIndex]);

  const handleUseHint = useCallback(async () => {
    const me = myPlayerRef.current;
    const cur = stateRef.current;
    if (cur.phase !== 'playing' || !me || me.finished || me.failed || busy) return;
    if (me.hintsUsed >= SUDOKU_MAX_HINTS) return;

    const targetIdx =
      selectedIndex !== null && me.board[selectedIndex] === 0
        ? selectedIndex
        : me.board.findIndex((v) => v === 0);
    if (targetIdx < 0) return;

    const revealed = cur.solution[targetIdx];
    soundManager.playBigHit();
    setSelectedIndex(targetIdx);
    setRecentGoodIdx(targetIdx);
    stripPeerNotes(targetIdx, revealed);

    setBusy(true);
    try {
      await onActionRef.current({
        type: 'USE_HINT',
        playerId: me.id,
        index: targetIdx,
      });
    } finally {
      setBusy(false);
    }
  }, [busy, selectedIndex, stripPeerNotes]);

  // Keyboard 1-6 + Arrow navigation + Backspace + N for Pencil Notes
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (stateRef.current.phase !== 'playing') return;

      if (e.key >= '1' && e.key <= '6') {
        e.preventDefault();
        void handleDigitInput(Number(e.key));
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleClearNotes();
        return;
      }
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setPencilMode((v) => !v);
        return;
      }
      if (selectedIndex !== null) {
        const r = Math.floor(selectedIndex / SUDOKU_SIZE);
        const c = selectedIndex % SUDOKU_SIZE;
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex(((r + SUDOKU_SIZE - 1) % SUDOKU_SIZE) * SUDOKU_SIZE + c);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex(((r + 1) % SUDOKU_SIZE) * SUDOKU_SIZE + c);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setSelectedIndex(r * SUDOKU_SIZE + ((c + SUDOKU_SIZE - 1) % SUDOKU_SIZE));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setSelectedIndex(r * SUDOKU_SIZE + ((c + 1) % SUDOKU_SIZE));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClearNotes, handleDigitInput, selectedIndex]);

  const handleCopyInvite = useCallback(() => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  }, [snapshot.roomCode, mode, customServerUrl]);

  const handleSendChatSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const text = chatInput.trim();
      if (!text) return;
      setChatInput('');
      await onSendChat(text);
    },
    [chatInput, onSendChat]
  );

  const myBoard = myPlayer?.board ?? state.givens;
  const selectedVal = selectedIndex !== null ? myBoard[selectedIndex] : 0;
  const selectedRow = selectedIndex !== null ? Math.floor(selectedIndex / SUDOKU_SIZE) : -1;
  const selectedCol = selectedIndex !== null ? selectedIndex % SUDOKU_SIZE : -1;
  const selectedBox = selectedIndex !== null ? getSudokuBoxIndex(selectedRow, selectedCol) : -1;

  // Remaining copies needed per digit 1..6
  const digitRemaining = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (const v of myBoard) {
      if (v >= 1 && v <= 6) counts[v] += 1;
    }
    return counts;
  }, [myBoard]);

  const myPct = clamp(
    Math.round(((myPlayer?.filledCount ?? 0) / Math.max(1, myPlayer?.totalBlanks ?? 1)) * 100),
    0,
    100
  );
  const rivalPct = clamp(
    Math.round(((rivalPlayer?.filledCount ?? 0) / Math.max(1, rivalPlayer?.totalBlanks ?? 1)) * 100),
    0,
    100
  );
  const myHeartsLeft = Math.max(0, state.settings.maxMistakes - (myPlayer?.mistakes ?? 0));
  const hintsLeft = Math.max(0, SUDOKU_MAX_HINTS - (myPlayer?.hintsUsed ?? 0));
  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'peach');
  const rivalAvatar = getAvatarById(rivalPlayer?.avatarId ?? 'bunny');
  const winnerPlayer = state.players.find((p) => p.id === state.winnerId);

  return (
    <GameChromeV3
      preset="neon_arena"
      celebrate={state.phase === 'game_over' && state.winnerId === myPlayer?.id}
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => void onBackToLobby()}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 active:scale-95 transition cursor-pointer"
            title="Về sảnh phòng"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sảnh</span>
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/85 hover:bg-white/20 active:scale-95 transition cursor-pointer"
            title="Trang chủ"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm">🔢</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-indigo-100 truncate">
            Sudoku Mini 6×6
          </span>
          <span className="rounded-full bg-indigo-500/30 border border-indigo-300/40 px-1.5 py-0.5 text-[10px] font-bold text-indigo-100 shrink-0">
            Ván {state.roundNumber} · {myPct}%
          </span>
          {mode !== 'local' && (
            <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/85 shrink-0">
              #{snapshot.roomCode}
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connectionStatus === 'connected' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
            </span>
          )}
        </div>
      }
      rightSlot={
        <>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 transition cursor-pointer"
              title="Sao chép link mời"
            >
              {copiedInvite ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title="Luật chơi"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title="Toàn màn hình"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-rose-300" />
            )}
          </button>
        </>
      }
    >
      <div className="relative z-10 flex-1 min-h-0 flex flex-row gap-1.5 sm:gap-2.5 p-1.5 sm:p-2 overflow-hidden">
        {/* LEFT / CENTER: 6x6 Pastel-Neon Sudoku Board with thick 2x3 Box Borders */}
        <section
          data-ui-slot="board"
          data-ui-label="Bảng Sudoku 6x6"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center rounded-2xl bg-[#0D1229]/92 border border-indigo-400/25 p-1.5 sm:p-2.5 overflow-hidden"
        >
          <div
            className="h-full max-h-full max-w-full aspect-square rounded-2xl bg-[#151D3F] border-2 border-amber-300/65 p-1 sm:p-1.5 shadow-2xl grid grid-cols-6 grid-rows-6 overflow-hidden"
            role="grid"
            aria-label="Bảng Sudoku Mini 6×6"
          >
            {myBoard.map((val, idx) => {
              const r = Math.floor(idx / SUDOKU_SIZE);
              const c = idx % SUDOKU_SIZE;
              const boxIdx = getSudokuBoxIndex(r, c);
              const isGiven = state.givens[idx] !== 0;
              const isSelected = selectedIndex === idx;
              const isSameDigit = selectedVal > 0 && val === selectedVal && !isSelected;
              const isPeer =
                selectedIndex !== null &&
                !isSelected &&
                (r === selectedRow || c === selectedCol || boxIdx === selectedBox);
              const isWrongFlash = wrongFlashIdx === idx;
              const isGoodFlash = recentGoodIdx === idx;
              const cellNotes = val === 0 ? notes[idx] ?? [] : [];

              const thickRight = c === 2 ? 'border-r-[3px] border-r-amber-300/85' : 'border-r border-r-indigo-300/20';
              const thickBottom =
                r === 1 || r === 3
                  ? 'border-b-[3px] border-b-amber-300/85'
                  : 'border-b border-b-indigo-300/20';

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  aria-label={`Ô hàng ${r + 1} cột ${c + 1}${val > 0 ? `, số ${val}` : ', trống'}`}
                  className={`relative flex items-center justify-center transition-colors select-none cursor-pointer ${thickRight} ${thickBottom} ${
                    isWrongFlash
                      ? 'bg-rose-600/80 ring-2 ring-inset ring-rose-200'
                      : isSelected
                        ? 'bg-cyan-500/40 ring-2 ring-inset ring-cyan-200 z-10'
                        : isSameDigit
                          ? 'bg-amber-400/30 ring-1 ring-inset ring-amber-300/80'
                          : isPeer
                            ? 'bg-indigo-400/20'
                            : boxIdx % 2 === 0
                              ? 'bg-[#192249]'
                              : 'bg-[#121938]'
                  }`}
                >
                  {val > 0 ? (
                    <span
                      key={isGoodFlash ? `good-${idx}-${val}` : `val-${idx}`}
                      className={`text-lg sm:text-2xl [@media(min-height:520px)]:text-3xl font-black tabular-nums leading-none ${
                        isGiven ? 'text-white' : 'text-cyan-300'
                      } ${isGoodFlash ? 'anim-tile-pop' : ''}`}
                    >
                      {val}
                    </span>
                  ) : cellNotes.length > 0 ? (
                    <div className="grid grid-cols-3 grid-rows-2 w-full h-full p-0.5 pointer-events-none">
                      {DIGITS.map((d) => (
                        <span
                          key={d}
                          className={`flex items-center justify-center text-[8px] sm:text-[10px] font-bold leading-none ${
                            cellNotes.includes(d)
                              ? selectedVal === d
                                ? 'text-amber-300 font-black'
                                : 'text-indigo-200/85'
                              : 'text-transparent'
                          }`}
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Floating couple reactions */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/90 border border-indigo-300/45 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Game Over Overlay */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-3">
              <div className="w-full max-w-sm rounded-2xl bg-[#151D3F] border-2 border-indigo-300/55 p-4 text-center shadow-2xl">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/50 text-amber-300 mx-auto mb-1">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  {winnerPlayer ? `🏆 ${winnerPlayer.name} Chiến Thắng!` : '🏁 Hoàn Thành Sudoku!'}
                </h2>
                <p className="mt-1 text-xs text-indigo-200/90 font-semibold">
                  {state.winReason ?? state.statusText}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {state.players.map((p) => {
                    const pct = Math.round((p.filledCount / Math.max(1, p.totalBlanks)) * 100);
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl px-2.5 py-2 border ${
                          p.id === state.winnerId
                            ? 'bg-amber-400/20 border-amber-300/70'
                            : 'bg-black/35 border-white/15'
                        }`}
                      >
                        <div className="text-[11px] font-extrabold text-white truncate">{p.name}</div>
                        <div className="text-base font-black text-amber-300 tabular-nums">
                          {p.score}đ
                        </div>
                        <div className="text-[10px] text-indigo-100/80">
                          {pct}% · ❌{p.mistakes}/{state.settings.maxMistakes}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3.5 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Ván Mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT CONTROLS: Rival Progress, Mistake Hearts, Tools, Digit Pad 1..6 */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bàn Phím Số & Tiến Độ"
          className="w-[228px] sm:w-[272px] lg:w-[304px] shrink-0 h-full flex flex-col gap-1 [@media(min-height:520px)]:gap-1.5 pb-0 [@media(min-height:520px)]:pb-11 min-h-0 overflow-hidden"
        >
          {/* Compact Dual Progress & Hearts Card */}
          <div className="rounded-xl bg-[#111734]/95 border border-indigo-400/35 px-2 py-1 [@media(min-height:520px)]:py-1.5 space-y-0.5 [@media(min-height:520px)]:space-y-1 shrink-0">
            {/* My Progress + Hearts */}
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="font-extrabold text-cyan-100 truncate">
                {myAvatar.emoji} {myPlayer?.name ?? 'Bạn'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] tracking-tight" title="Tim còn lại">
                  {'❤️'.repeat(myHeartsLeft)}
                  {'🤍'.repeat(Math.max(0, state.settings.maxMistakes - myHeartsLeft))}
                </span>
                <span className="font-black text-amber-300 tabular-nums">{myPlayer?.score ?? 0}đ</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex-1 h-1.5 rounded-full bg-black/45 overflow-hidden">
                <div
                  style={{ width: `${myPct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-200"
                />
              </div>
              <span className="text-[10px] font-black text-cyan-200 tabular-nums w-8 text-right shrink-0">
                {myPct}%
              </span>
            </div>

            {/* Rival Progress */}
            {rivalPlayer && rivalPlayer.id !== myPlayer?.id && (
              <>
                <div className="pt-0.5 border-t border-white/10 flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-bold text-fuchsia-200 truncate">
                    {rivalPlayer.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer.name}
                  </span>
                  <span className="font-black text-fuchsia-200 tabular-nums shrink-0">
                    {rivalPct}% · {rivalPlayer.score}đ
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-black/45 overflow-hidden">
                  <div
                    style={{ width: `${rivalPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-pink-400 transition-all duration-300"
                  />
                </div>
              </>
            )}
          </div>

          {/* 3 Difficulty Pills (untruncated flex layout) */}
          <div className="flex items-center gap-1 shrink-0">
            {DIFFICULTY_PILLS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  void onAction({
                    type: 'CHANGE_DIFFICULTY',
                    playerId: myPlayer?.id ?? myPlayerId,
                    difficulty: opt.id,
                  })
                }
                className={`flex-1 py-0.5 [@media(min-height:520px)]:py-1 px-1.5 rounded-lg text-[10px] font-black transition cursor-pointer whitespace-nowrap text-center ${
                  state.difficulty === opt.id
                    ? 'bg-gradient-to-r from-indigo-400 to-cyan-400 text-slate-950 shadow'
                    : 'bg-[#111734]/90 border border-white/10 text-indigo-100/80 hover:bg-white/15'
                }`}
              >
                {opt.emoji} {opt.label}
              </button>
            ))}
          </div>

          {/* Tool Row: Pencil Notes, Hint, Clear */}
          <div className="grid grid-cols-3 gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setPencilMode((v) => !v)}
              className={`h-7 [@media(min-height:520px)]:h-8 rounded-xl border text-[10px] font-black inline-flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer whitespace-nowrap ${
                pencilMode
                  ? 'bg-amber-400 text-slate-950 border-amber-200 shadow'
                  : 'bg-[#111734]/95 border-indigo-300/30 text-indigo-100 hover:bg-white/15'
              }`}
              title="Bật/Tắt chế độ ghi chú (Phím N)"
            >
              <Pencil className="h-3 w-3 shrink-0" />
              <span>Ghi chú</span>
            </button>
            <button
              type="button"
              disabled={state.phase !== 'playing' || hintsLeft <= 0 || busy}
              onClick={() => void handleUseHint()}
              className="h-7 [@media(min-height:520px)]:h-8 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/60 text-emerald-100 text-[10px] font-black inline-flex items-center justify-center gap-0.5 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              title="Mở 1 ô đúng"
            >
              <span>💡 Gợi ý ({hintsLeft})</span>
            </button>
            <button
              type="button"
              disabled={state.phase !== 'playing'}
              onClick={handleClearNotes}
              className="h-7 [@media(min-height:520px)]:h-8 rounded-xl bg-[#111734]/95 hover:bg-white/15 border border-indigo-300/30 text-indigo-100 text-[10px] font-black inline-flex items-center justify-center gap-1 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              title="Xóa ghi chú ô đang chọn"
            >
              <Eraser className="h-3 w-3 shrink-0" />
              <span>Xóa</span>
            </button>
          </div>

          {/* Mobile Digits Pad 1..6 */}
          <div className="grid grid-cols-3 gap-1 [@media(min-height:520px)]:gap-1.5 shrink-0">
            {DIGITS.map((d) => {
              const remain = Math.max(0, SUDOKU_SIZE - (digitRemaining[d] ?? 0));
              const done = remain === 0;
              return (
                <button
                  key={d}
                  type="button"
                  disabled={state.phase !== 'playing' || busy}
                  onClick={() => void handleDigitInput(d)}
                  className={`relative h-8 [@media(min-height:520px)]:h-10 rounded-xl border-2 flex items-center justify-center font-black text-base [@media(min-height:520px)]:text-lg tabular-nums transition active:scale-95 cursor-pointer ${
                    pencilMode
                      ? 'bg-amber-500/20 border-amber-300/55 text-amber-100 hover:bg-amber-500/35'
                      : done
                        ? 'bg-slate-900/60 border-white/10 text-white/35'
                        : 'bg-gradient-to-b from-indigo-500/35 to-cyan-600/30 border-cyan-300/55 text-white hover:from-indigo-500/50 hover:to-cyan-500/45 shadow'
                  }`}
                >
                  <span>{d}</span>
                  <span className="absolute top-0.5 right-1 text-[8px] font-bold opacity-75">
                    {remain}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Status & Quick Footer */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#111734]/95 border border-indigo-300/20 px-2 py-1 [@media(min-height:520px)]:py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[16px] text-[10.5px] font-semibold text-indigo-100/90 leading-snug truncate"
              title={state.statusText}
            >
              {state.statusText}
            </p>

            <div className="mt-1 flex items-center gap-1 shrink-0">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="flex-1 min-w-[26px] h-6 rounded-lg bg-white/10 text-xs flex items-center justify-center hover:bg-white/20 active:scale-90 transition cursor-pointer"
                  title={`Gửi ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="mt-1 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="flex-1 h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[10.5px] font-bold text-indigo-100 hover:bg-white/20 transition cursor-pointer"
              >
                <MessageCircleHeart className="h-3 w-3 text-rose-300" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-500/25 border border-indigo-300/35 px-2.5 text-[10.5px] font-bold text-indigo-100 hover:bg-indigo-500/35 transition cursor-pointer"
                title="Ván mới"
              >
                <RefreshCw className="h-3 w-3" />
                Mới
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div className="fixed inset-0 z-40 flex items-center justify-end bg-slate-950/60 p-2">
          <div className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#111734] border border-indigo-300/35 p-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-indigo-300/20">
              <span className="text-xs font-extrabold text-indigo-100">💬 Chat Hai Đứa</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-2 space-y-1.5 text-xs">
              {snapshot.chat.length === 0 ? (
                <div className="text-center text-indigo-200/60 py-6">
                  Cùng so tài giải Sudoku 6×6 siêu tốc nhé! 🔢
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/30 px-2 py-1">
                    <span className="font-bold text-cyan-300">{msg.senderName}: </span>
                    <span className="text-indigo-50">{msg.text}</span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendChatSubmit} className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn gì đó..."
                className="flex-1 rounded-lg bg-black/40 border border-indigo-300/25 px-2.5 py-1.5 text-xs text-white placeholder:text-indigo-200/45 focus:outline-none focus:border-cyan-300"
              />
              <button
                type="submit"
                className="rounded-lg bg-cyan-400 px-2.5 text-slate-950 font-bold hover:brightness-110 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#111734] border border-indigo-300/40 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-indigo-300/20">
              <h3 className="text-sm font-black text-indigo-100">🔢 Luật Chơi Sudoku Mini 6×6</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-indigo-100/90 leading-relaxed">
              <li>• Điền các chữ số <strong>1 đến 6</strong> sao cho mỗi <strong>hàng ngang</strong>, mỗi <strong>cột dọc</strong>, và mỗi <strong>khung 2×3 viền vàng</strong> đều có đủ 1–6 không trùng lặp.</li>
              <li>• Điền đúng mỗi ô nhận <strong>+25 điểm</strong>; hoàn tất cả bảng trước đối thủ nhận ngay <strong>+100 điểm</strong> và thắng luôn!</li>
              <li>• Mỗi người có <strong>{state.settings.maxMistakes} tim ❤️</strong> và <strong>{SUDOKU_MAX_HINTS} lượt 💡 Gợi ý</strong>. Bật <strong>Ghi chú</strong> (phím N) để nháp các số khả dĩ!</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-indigo-400 to-cyan-400 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Giải Sudoku ngay! ✨
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
