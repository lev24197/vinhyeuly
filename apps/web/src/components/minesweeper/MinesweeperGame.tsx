import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  getNextMinesweeperBotAction,
  type MinesweeperAction,
  type MinesweeperState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Bomb,
  Flag,
  HelpCircle,
  Home,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  Pickaxe,
  RotateCcw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface MinesweeperGameProps {
  snapshot: RoomSnapshot;
  state: MinesweeperState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MinesweeperAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const NUMBER_COLORS: Record<number, string> = {
  1: 'text-sky-300',
  2: 'text-emerald-300',
  3: 'text-rose-400',
  4: 'text-indigo-300',
  5: 'text-amber-300',
  6: 'text-cyan-300',
  7: 'text-fuchsia-300',
  8: 'text-slate-200',
};

export function MinesweeperGame({
  snapshot,
  state,
  myPlayerId,
  soundEnabled,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: MinesweeperGameProps) {
  const [toolMode, setToolMode] = useState<'reveal' | 'flag'>('reveal');
  const [hintCell, setHintCell] = useState<{
    r: number;
    c: number;
    actionType: 'reveal_cell' | 'toggle_flag';
    label: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [mineFlash, setMineFlash] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);

  const lastTurnRef = useRef(state.turnCount);
  const lastPhaseRef = useRef(state.phase);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const seenChatCountRef = useRef(snapshot.chat.length);

  const activePlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = state.phase === 'playing' && activePlayer?.id === myPlayerId;
  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayerId;
  const isHost = snapshot.hostId === myPlayerId;

  const lastRevealedSet = useMemo(() => {
    const set = new Set<string>();
    if (state.lastAction) {
      for (const c of state.lastAction.revealedCells) {
        set.add(`${c.r}:${c.c}`);
      }
    }
    return set;
  }, [state.lastAction]);

  const playerColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of state.players) map.set(p.id, p.color);
    return map;
  }, [state.players]);

  useEffect(() => {
    if (state.turnCount !== lastTurnRef.current) {
      lastTurnRef.current = state.turnCount;
      if (state.lastAction?.type === 'reveal_mine') {
        soundManager.playAlert();
        setMineFlash(true);
        window.setTimeout(() => setMineFlash(false), 550);
      } else {
        soundManager.playCard();
      }
    }
  }, [state.turnCount, state.lastAction]);

  useEffect(() => {
    if (state.phase === 'game_over' && lastPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      if (state.winnerId === myPlayerId) {
        void confetti({ particleCount: 70, spread: 80, origin: { y: 0.55 } });
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayerId]);

  useEffect(() => {
    const incoming: ReactionEvent[] = snapshot.recentReactions.filter(
      (r) => !seenReactionIdsRef.current.has(r.id)
    );
    if (incoming.length === 0) return;
    soundManager.playReaction();
    incoming.forEach((r) => {
      seenReactionIdsRef.current.add(r.id);
      setFloatingReactions((prev) => [
        ...prev.slice(-5),
        { id: r.id, emoji: r.emoji, playerName: r.senderName, leftPct: 20 + Math.random() * 60 },
      ]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((x) => x.id !== r.id));
      }, 2200);
    });
  }, [snapshot.recentReactions]);

  useEffect(() => {
    if (showChat) {
      seenChatCountRef.current = snapshot.chat.length;
      setUnreadChat(0);
    } else if (snapshot.chat.length > seenChatCountRef.current) {
      setUnreadChat((prev) => prev + (snapshot.chat.length - seenChatCountRef.current));
      seenChatCountRef.current = snapshot.chat.length;
    }
  }, [snapshot.chat.length, showChat]);

  useEffect(() => {
    setHintCell(null);
  }, [state.turnCount, state.phase, isMyTurn]);

  useEffect(() => {
    if (!hintCell) return;
    const t = window.setTimeout(() => setHintCell(null), 3500);
    return () => window.clearTimeout(t);
  }, [hintCell]);

  useEffect(() => {
    if (!toastError) return;
    const t = window.setTimeout(() => setToastError(null), 2400);
    return () => window.clearTimeout(t);
  }, [toastError]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleRequestHint = () => {
    if (!isMyTurn || isGameOver || busy) return;
    const botState: MinesweeperState = {
      ...state,
      players: state.players.map((p, idx) =>
        idx === state.currentPlayerIndex ? { ...p, isBot: true } : p
      ),
    };
    const rec = getNextMinesweeperBotAction(botState);
    if (!rec || (rec.type !== 'reveal_cell' && rec.type !== 'toggle_flag')) {
      setToastError('Không tìm thấy ô gợi ý lúc này.');
      soundManager.playAlert();
      return;
    }
    const isFlag = rec.type === 'toggle_flag';
    setToolMode(isFlag ? 'flag' : 'reveal');
    setHintCell({
      r: rec.r,
      c: rec.c,
      actionType: rec.type,
      label: isFlag
        ? `💡 Gợi ý: Cắm cờ 🚩 ô (${rec.r + 1},${rec.c + 1}) — có mìn!`
        : `💡 Gợi ý: Mở ô (${rec.r + 1},${rec.c + 1}) — an toàn nhất!`,
    });
    soundManager.playCard();
  };

  const triggerCellAction = async (r: number, c: number, forceFlag = false) => {
    if (!isMyTurn || busy) return;
    setHintCell(null);
    const modeToUse = forceFlag ? 'flag' : toolMode;
    setBusy(true);
    try {
      const action: MinesweeperAction =
        modeToUse === 'flag'
          ? { type: 'toggle_flag', playerId: myPlayerId, r, c }
          : { type: 'reveal_cell', playerId: myPlayerId, r, c };
      const res = await onAction(action);
      if (!res.ok) {
        setToastError(res.error ?? 'Thao tác không hợp lệ.');
        soundManager.playAlert();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleNextRound = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction({ type: 'next_round', playerId: myPlayerId });
    } finally {
      setBusy(false);
    }
  };

  const handleResetGame = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction({ type: 'reset_game', playerId: myPlayerId });
    } finally {
      setBusy(false);
    }
  };

  const handleSendChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  // Tug-of-war bar ratio for first 2 players
  const p0Pts = state.players[0]?.matchPoints ?? 0;
  const p1Pts = state.players[1]?.matchPoints ?? 0;
  const shift = Math.min(0, p0Pts, p1Pts);
  const adj0 = p0Pts - shift + 5;
  const adj1 = p1Pts - shift + 5;
  const p0Pct = Math.round((adj0 / (adj0 + adj1)) * 100);

  return (
    <GameChromeV3
      preset="ocean_radar"
      celebrate={isWinner}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            title="Về trang chính"
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
          </button>
          {isHost && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              title="Về sảnh chờ"
              className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sảnh</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black text-cyan-200 truncate">
            <span>💣</span>
            <span className="hidden min-[480px]:inline md:hidden">Dò Mìn</span>
            <span className="hidden md:inline">Dò Mìn Đối Kháng</span>
            <span className="hidden md:inline px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold truncate">
          <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-300/40 text-cyan-100">
            An toàn {state.revealedSafeCount}/{state.totalSafeCells}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full border truncate ${
              isMyTurn
                ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                : 'bg-white/10 border-white/15 text-white/85'
            }`}
          >
            {isGameOver
              ? '🏁 Tổng kết'
              : isMyTurn
                ? toolMode === 'flag'
                  ? '🚩 Lượt bạn (Cắm cờ)'
                  : '⛏️ Lượt bạn (Mở ô)'
                : `⏳ Lượt ${activePlayer?.name ?? '...'}`}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toàn màn hình"
            className="hidden md:flex h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 items-center justify-center cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      <div className="relative flex-1 min-h-0 flex items-center justify-center gap-2 p-1.5 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* Mine Hit Flash Overlay */}
        {mineFlash && (
          <div className="pointer-events-none fixed inset-0 z-30 bg-rose-600/30 animate-pulse" />
        )}

        {/* Left 12x8 Tactical Minefield Grid */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full min-h-0 flex items-center justify-center"
        >
          <div
            className={`relative rounded-2xl p-1.5 [@media(min-height:520px)]:p-2 bg-slate-950/75 border-2 transition ${
              mineFlash
                ? 'border-rose-400 shadow-[0_0_32px_rgba(244,63,94,0.7)]'
                : 'border-cyan-400/40 shadow-[0_14px_38px_rgba(0,0,0,0.6)]'
            }`}
            style={{
              aspectRatio: `${state.cols} / ${state.rows}`,
              width: `min(100%, calc((100dvh - 54px) * ${state.cols / state.rows}))`,
              maxHeight: '100%',
            }}
          >
            <div
              className="grid w-full h-full gap-[2px]"
              style={{
                gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${state.rows}, minmax(0, 1fr))`,
              }}
            >
              {state.board.map((cell) => {
                const key = `${cell.r}:${cell.c}`;
                const isRecent = lastRevealedSet.has(key);
                const isLastClicked =
                  state.lastAction?.r === cell.r && state.lastAction?.c === cell.c;
                const isJustFlagged =
                  isLastClicked && state.lastAction?.type === 'place_flag';
                const flagColor = cell.flaggedBy ? playerColorMap.get(cell.flaggedBy) : undefined;
                const showUnexplodedMine = isGameOver && cell.hasMine && !cell.revealed && !cell.flaggedBy;
                const isHintTarget = hintCell?.r === cell.r && hintCell?.c === cell.c;

                return (
                  <button
                    key={isRecent || isJustFlagged ? `${key}_t${state.turnCount}` : key}
                    type="button"
                    onClick={() => void triggerCellAction(cell.r, cell.c, false)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      void triggerCellAction(cell.r, cell.c, true);
                    }}
                    disabled={!isMyTurn || cell.revealed || isGameOver}
                    aria-label={`Ô ${cell.r + 1}-${cell.c + 1}`}
                    className={`relative rounded-[4px] flex items-center justify-center font-black text-[11px] sm:text-xs [@media(min-height:520px)]:text-sm transition select-none ${
                      cell.exploded
                        ? `bg-rose-600/90 border border-rose-200 text-white shadow-[0_0_12px_rgba(244,63,94,0.75)] ${isLastClicked ? 'anim-tile-pop anim-cell-ripple' : ''}`
                        : cell.revealed
                          ? isRecent
                            ? `bg-cyan-950/90 border border-cyan-300/80 anim-tile-pop ${isLastClicked ? 'anim-cell-ripple ring-1 ring-amber-300' : ''}`
                            : 'bg-slate-900/90 border border-slate-700/60'
                          : isHintTarget
                            ? 'bg-emerald-600/75 border-2 border-emerald-200 ring-2 ring-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.95)] cursor-pointer animate-pulse'
                            : cell.flaggedBy
                              ? isGameOver
                                ? cell.hasMine
                                  ? 'bg-emerald-700/75 border border-emerald-300'
                                  : 'bg-rose-900/75 border border-rose-400'
                                : `bg-slate-700/90 border border-amber-300/80 cursor-pointer hover:bg-slate-600 ${isJustFlagged ? 'anim-tile-pop anim-cell-ripple' : ''}`
                              : isMyTurn
                                ? 'bg-gradient-to-br from-slate-600 to-slate-700 hover:from-cyan-700 hover:to-slate-700 border border-white/20 cursor-pointer active:scale-95'
                                : 'bg-gradient-to-br from-slate-700 to-slate-800 border border-white/10 cursor-default'
                    }`}
                  >
                    {isHintTarget && !cell.revealed && (
                      <span className="pointer-events-none absolute inset-0.5 rounded-[3px] border border-emerald-200/90 flex items-center justify-center text-[11px] leading-none">
                        {hintCell.actionType === 'toggle_flag' ? '🚩' : '🎯'}
                      </span>
                    )}
                    {cell.exploded ? (
                      <span className="leading-none">💥</span>
                    ) : cell.revealed ? (
                      cell.adjacentMines > 0 ? (
                        <span className={NUMBER_COLORS[cell.adjacentMines] ?? 'text-white'}>
                          {cell.adjacentMines}
                        </span>
                      ) : null
                    ) : cell.flaggedBy ? (
                      <span
                        className="leading-none flex items-center justify-center"
                        style={{ color: flagColor ?? '#FBBF24' }}
                      >
                        {isGameOver ? (cell.hasMine ? '✅' : '❌') : '🚩'}
                      </span>
                    ) : showUnexplodedMine ? (
                      <Bomb className="w-3.5 h-3.5 text-slate-400/80" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {toastError && (
            <div className="absolute bottom-2 z-30 px-3 py-1 rounded-full bg-rose-600/95 text-white text-xs font-extrabold shadow-lg">
              ⚠️ {toastError}
            </div>
          )}

          {hintCell && !toastError && (
            <div className="pointer-events-none absolute bottom-2 z-30 px-3 py-1 rounded-full bg-emerald-950/95 border border-emerald-400/75 text-emerald-100 text-[11px] font-extrabold shadow-lg">
              {hintCell.label}
            </div>
          )}

          {floatingReactions.map((r) => (
            <div
              key={r.id}
              style={{ left: `${r.leftPct}%` }}
              className="pointer-events-none absolute bottom-6 z-30 flex flex-col items-center animate-bounce"
            >
              <span className="text-2xl">{r.emoji}</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-950/75 text-[9px] font-bold">
                {r.playerName}
              </span>
            </div>
          ))}
        </div>

        {/* Right Tactical Control Sidebar */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Chat"
          className="w-44 sm:w-56 [@media(min-height:520px)]:w-68 h-full min-h-0 shrink-0 flex flex-col justify-between gap-1 [@media(min-height:520px)]:gap-2 rounded-2xl glass-panel-dark bg-slate-950/85 border border-cyan-300/20 p-1.5 min-[740px]:p-2 [@media(min-height:520px)]:p-3 overflow-hidden"
        >
          {/* Touch Mode Switcher: Mở Ô vs Cắm Cờ */}
          <div className="grid grid-cols-2 gap-1 p-0.5 min-[740px]:p-1 rounded-xl bg-black/40 border border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => setToolMode('reveal')}
              className={`h-7 min-[740px]:h-8 [@media(min-height:520px)]:h-9 rounded-lg inline-flex items-center justify-center gap-1 text-[10.5px] min-[740px]:text-[11px] font-black transition cursor-pointer ${
                toolMode === 'reveal'
                  ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow'
                  : 'text-white/70 hover:bg-white/10'
              }`}
            >
              <Pickaxe className="w-3.5 h-3.5" />
              <span>Mở Ô</span>
            </button>
            <button
              type="button"
              onClick={() => setToolMode('flag')}
              className={`h-7 min-[740px]:h-8 [@media(min-height:520px)]:h-9 rounded-lg inline-flex items-center justify-center gap-1 text-[10.5px] min-[740px]:text-[11px] font-black transition cursor-pointer ${
                toolMode === 'flag'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow'
                  : 'text-white/70 hover:bg-white/10'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Cắm Cờ</span>
            </button>
          </div>

          {/* Live Score Tug-of-War Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-black">
              <span className="text-cyan-200">{p0Pts}đ</span>
              <span className="text-white/65">
                Lượt {state.turnCount}/{state.settings.maxTurns} · 💣 {state.mineCount}
              </span>
              <span className="text-amber-200">{p1Pts}đ</span>
            </div>
            <div className="h-2 w-full rounded-full overflow-hidden bg-amber-400/80 border border-white/20 flex">
              <div
                style={{ width: `${p0Pct}%` }}
                className="h-full bg-cyan-400 transition-all duration-300"
              />
            </div>
          </div>

          {/* Players Scoreboard */}
          <div className="space-y-1">
            {state.players.map((pl, idx) => {
              const avatar = getAvatarById(pl.avatarId);
              const active = state.phase === 'playing' && state.currentPlayerIndex === idx;
              return (
                <div
                  key={pl.id}
                  className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-xl border transition ${
                    active
                      ? 'bg-cyan-400/20 border-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.3)]'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm leading-none">{avatar.emoji}</span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-[11px] font-extrabold truncate">
                        {pl.name} {pl.id === myPlayerId ? '(Bạn)' : ''}
                      </div>
                      <div className="text-[9px] font-bold text-cyan-200/80">
                        🚩{pl.flagsPlaced} · 💥{pl.minesHit} · ★{state.scores[pl.id] ?? 0}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-black text-amber-200 shrink-0">
                    {pl.matchPoints}đ
                  </span>
                </div>
              );
            })}
          </div>

          {/* Last Action Feedback */}
          <div className="rounded-xl bg-black/35 border border-white/10 px-2 py-1 text-[9.5px] min-[740px]:text-[10px] text-white/85 leading-tight overflow-hidden">
            <div className="line-clamp-3">{state.lastEvent}</div>
          </div>

          {/* On-Demand Hint + Quick Reactions & Reset */}
          <div className="space-y-1">
            {isMyTurn && !isGameOver && (
              <button
                type="button"
                onClick={handleRequestHint}
                disabled={busy}
                className="w-full h-7 px-2 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/60 text-emerald-100 inline-flex items-center justify-center gap-1 text-[11px] font-black transition active:scale-95 disabled:opacity-45 cursor-pointer"
              >
                <span>💡 Gợi ý</span>
              </button>
            )}
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-0.5">
                {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => void onSendReaction(emoji)}
                    className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-xs cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleResetGame()}
                disabled={busy}
                className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[10px] font-bold cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Mới</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Centered Game Over Breakdown Modal */}
      {isGameOver && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/78 p-3 pb-16">
          <div className="w-full max-w-md rounded-2xl glass-panel-dark bg-slate-950/92 border border-cyan-300/45 p-4 text-white shadow-2xl">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Trophy className="w-6 h-6 text-amber-300" />
              <h2 className="text-base font-black text-cyan-200">
                {state.isDraw
                  ? '🤝 Trận Dò Mìn Hòa!'
                  : `🏆 ${state.players.find((p) => p.id === state.winnerId)?.name ?? 'Chiến thắng'} thắng!`}
              </h2>
            </div>
            <div className="space-y-1.5 mb-3">
              {[...state.players]
                .sort((a, b) => b.matchPoints - a.matchPoints)
                .map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-xs ${
                      p.id === state.winnerId
                        ? 'bg-cyan-400/20 border-cyan-300/60'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-black">
                        {getAvatarById(p.avatarId).emoji} {p.name}
                      </div>
                      <div className="text-[10px] text-slate-300">
                        Mở +{p.safeRevealed} · Cờ đúng {p.correctFlags} (+{p.correctFlags * state.settings.correctFlagBonus}) · Sai {p.wrongFlags} (-{p.wrongFlags * state.settings.wrongFlagPenalty}) · Mìn -{p.minesHit * state.settings.mineHitPenalty}
                      </div>
                    </div>
                    <span className="text-sm font-black text-amber-300 shrink-0 ml-2">
                      {p.matchPoints}đ
                    </span>
                  </div>
                ))}
            </div>
            <div className="flex items-center justify-end gap-2 flex-wrap">
              {isHost && (
                <button
                  type="button"
                  onClick={() => void onBackToLobby()}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Sảnh</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleResetGame()}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold cursor-pointer"
              >
                Đặt lại tỷ số
              </button>
              <button
                type="button"
                onClick={() => void handleNextRound()}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-white text-xs font-black shadow-lg cursor-pointer arcade-btn-3d"
              >
                Ván tiếp theo!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3">
          <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-cyan-400/35 p-4 text-white">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-black text-cyan-200">💣 Luật Dò Mìn Đối Kháng</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-200 list-disc pl-4 leading-relaxed">
              <li>Bàn cờ chung <strong>12×8</strong> có <strong>16 quả mìn</strong>. Cú mở ô đầu tiên luôn đảm bảo an toàn và mở rộng vùng 0 mìn!</li>
              <li><strong>⛏️ Mở ô an toàn:</strong> +1 điểm cho mỗi ô mở được (tự động loang vùng trống!).</li>
              <li><strong>💥 Giẫm trúng mìn:</strong> Bị trừ <strong>-5 điểm</strong> nhưng ván đấu vẫn tiếp tục!</li>
              <li><strong>🚩 Cắm cờ nghi ngờ:</strong> Tổng kết cuối ván thưởng <strong>+3 điểm</strong> mỗi cờ cắm đúng mìn, phạt <strong>-2 điểm</strong> mỗi cờ sai. (Chuột phải trên máy tính cũng cắm cờ nhanh!)</li>
              <li>Khi mở hết ô an toàn hoặc hết {state.settings.maxTurns} lượt, người nhiều điểm nhất chiến thắng!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat Drawer */}
      {showChat && (
        <div className="fixed inset-y-0 right-0 z-40 w-72 max-w-[84vw] bg-slate-950/96 border-l border-white/15 flex flex-col p-3 shadow-2xl">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-xs font-black text-cyan-200">💬 Trò chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 py-2">
            {snapshot.chat.map((msg) => (
              <div
                key={msg.id}
                className={`px-2.5 py-1.5 rounded-xl text-xs ${
                  msg.senderId === myPlayerId ? 'bg-cyan-500/25 ml-4' : 'bg-white/10 mr-4'
                }`}
              >
                <div className="text-[10px] font-bold text-cyan-200">{msg.senderName}</div>
                <div className="break-words">{msg.text}</div>
              </div>
            ))}
          </div>
          <form onSubmit={(e) => void handleSendChatSubmit(e)} className="flex gap-1.5 pt-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn tin..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="w-8 h-8 rounded-xl bg-cyan-500 hover:bg-cyan-400 flex items-center justify-center cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
