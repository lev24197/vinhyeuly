import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  getNextGame2048BotAction,
  type Game2048Action,
  type Game2048Board,
  type Game2048Direction,
  type Game2048Player,
  type Game2048State,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Flame,
  HelpCircle,
  Home,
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
import { soundManager } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface Game2048GameProps {
  snapshot?: RoomSnapshot;
  state: Game2048State;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: Game2048Action) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

function getTileClasses(value: number): string {
  switch (value) {
    case 0:
      return 'bg-slate-900/65 border-cyan-400/15 text-transparent';
    case 2:
      return 'bg-slate-100 border-white text-slate-900 shadow-sm';
    case 4:
      return 'bg-amber-100 border-amber-200 text-amber-950 shadow-sm';
    case 8:
      return 'bg-orange-400 border-orange-200 text-white shadow-[0_0_10px_rgba(251,146,60,0.5)]';
    case 16:
      return 'bg-orange-500 border-orange-300 text-white shadow-[0_0_12px_rgba(249,115,22,0.55)]';
    case 32:
      return 'bg-rose-500 border-rose-300 text-white shadow-[0_0_14px_rgba(244,63,94,0.6)]';
    case 64:
      return 'bg-red-600 border-rose-300 text-white shadow-[0_0_16px_rgba(220,38,38,0.65)]';
    case 128:
      return 'bg-amber-400 border-yellow-200 text-amber-950 shadow-[0_0_18px_rgba(251,191,36,0.75)]';
    case 256:
      return 'bg-yellow-400 border-yellow-100 text-amber-950 shadow-[0_0_20px_rgba(250,204,21,0.8)]';
    case 512:
      return 'bg-emerald-400 border-emerald-100 text-emerald-950 shadow-[0_0_22px_rgba(52,211,153,0.85)]';
    case 1024:
      return 'bg-cyan-400 border-cyan-100 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.9)]';
    default:
      return 'bg-gradient-to-br from-fuchsia-400 via-amber-300 to-cyan-300 border-white text-slate-950 shadow-[0_0_28px_rgba(244,114,182,0.95)]';
  }
}

function getTileFontSize(value: number, compact: boolean): string {
  if (value >= 1024) {
    return compact
      ? 'text-[11px] [@media(min-height:520px)]:text-base'
      : 'text-xs sm:text-sm [@media(min-height:520px)]:text-xl';
  }
  if (value >= 128) {
    return compact
      ? 'text-xs [@media(min-height:520px)]:text-lg'
      : 'text-sm sm:text-base [@media(min-height:520px)]:text-2xl';
  }
  return compact
    ? 'text-sm [@media(min-height:520px)]:text-xl'
    : 'text-base sm:text-lg [@media(min-height:520px)]:text-3xl';
}

function NeonGridBoard({
  board,
  player,
  compact = false,
  interactive = false,
  flashBoard = false,
  onSwipe,
}: {
  board: Game2048Board;
  player: Game2048Player;
  compact?: boolean;
  interactive?: boolean;
  flashBoard?: boolean;
  onSwipe?: (dir: Game2048Direction) => void;
}) {
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const prevBoardRef = useRef<Game2048Board | null>(null);
  const prevMovesRef = useRef<number>(player.movesUsed);
  const [poppedSet, setPoppedSet] = useState<Set<string>>(() => new Set());
  const spawned = player.lastMove?.spawnedTile;

  useEffect(() => {
    if (player.movesUsed !== prevMovesRef.current) {
      const nextPop = new Set<string>();
      const prev = prevBoardRef.current;
      for (let r = 0; r < board.length; r++) {
        for (let c = 0; c < board[r].length; c++) {
          const val = board[r][c];
          if (val <= 0) continue;
          const prevVal = prev?.[r]?.[c] ?? 0;
          const isSpawn = spawned && spawned.row === r && spawned.col === c;
          if (isSpawn || val > prevVal) {
            nextPop.add(`${r}-${c}`);
          }
        }
      }
      setPoppedSet(nextPop);
      prevMovesRef.current = player.movesUsed;
    }
    prevBoardRef.current = board.map((row) => [...row]);
  }, [board, player.movesUsed, spawned]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive || !onSwipe) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive || !onSwipe || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    dragStartRef.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      onSwipe(dx > 0 ? 'right' : 'left');
    } else {
      onSwipe(dy > 0 ? 'down' : 'up');
    }
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragStartRef.current = null;
      }}
      style={{ touchAction: interactive ? 'none' : 'auto' }}
      className={`aspect-square ${
        compact
          ? 'w-[170px] sm:w-[205px] [@media(min-height:520px)]:w-[280px]'
          : 'w-[205px] sm:w-[240px] [@media(min-height:520px)]:w-[330px]'
      } rounded-2xl p-1.5 [@media(min-height:520px)]:p-2.5 bg-slate-950/75 border-2 transition-colors duration-200 ${
        flashBoard
          ? 'anim-cell-ripple border-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.55)]'
          : interactive
            ? 'border-cyan-300/65 shadow-[0_0_26px_rgba(34,211,238,0.28)]'
            : 'border-fuchsia-400/45 shadow-[0_0_20px_rgba(232,121,249,0.2)]'
      } grid grid-cols-4 grid-rows-4 gap-1 [@media(min-height:520px)]:gap-2 select-none relative`}
    >
      {board.map((row, r) =>
        row.map((val, c) => {
          const isNew = spawned && spawned.row === r && spawned.col === c;
          const isPopped = val > 0 && (isNew || poppedSet.has(`${r}-${c}`));
          return (
            <div
              key={`${r}-${c}-${isPopped ? player.movesUsed : 's'}`}
              className={`rounded-xl border flex items-center justify-center font-black tabular-nums transition-all duration-100 ${getTileClasses(
                val
              )} ${getTileFontSize(val, compact)} ${
                isPopped ? 'anim-tile-pop ' : ''
              }${isNew ? 'ring-2 ring-cyan-200' : ''}`}
            >
              {val > 0 ? val : ''}
            </div>
          );
        })
      )}

      {player.finished && (
        <div className="absolute inset-0 rounded-2xl bg-slate-950/60 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-2">
          <span className="text-lg [@media(min-height:520px)]:text-2xl">
            {player.reachedTarget ? '🏆' : player.stuck ? '🧱' : '🏁'}
          </span>
          <span className="text-xs [@media(min-height:520px)]:text-sm font-black text-amber-200">
            {player.reachedTarget
              ? 'ĐẠT 2048!'
              : player.stuck
                ? 'Hết nước đi'
                : 'Hết lượt!'}
          </span>
          <span className="text-[11px] font-extrabold text-white tabular-nums">
            {player.score} điểm
          </span>
        </div>
      )}
    </div>
  );
}

export function Game2048Game({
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
}: Game2048GameProps) {
  const [selectedRivalId, setSelectedRivalId] = useState<string | null>(null);
  const [hintDir, setHintDir] = useState<{
    direction: Game2048Direction;
    label: string;
  } | null>(null);
  const [milestoneRibbon, setMilestoneRibbon] = useState<{
    key: number;
    text: string;
    tier: 256 | 512 | 1024 | 2048;
  } | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rivalFlash, setRivalFlash] = useState(false);
  const prevPhaseRef = useRef(state.phase);
  const prevRivalMovesRef = useRef<number>(0);
  const prevMyMaxTileRef = useRef<number>(0);
  const prevMyMovesRef = useRef<number>(0);

  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );

  const rivals = useMemo(
    () => state.players.filter((p) => p.id !== myPlayer?.id),
    [state.players, myPlayer]
  );

  const activeRival = useMemo(() => {
    if (selectedRivalId) {
      const found = rivals.find((r) => r.id === selectedRivalId);
      if (found) return found;
    }
    return rivals[0] ?? myPlayer;
  }, [rivals, selectedRivalId, myPlayer]);

  const isLocalTwoHuman =
    mode === 'local' && state.players.length >= 2 && !state.players[1].isBot;
  const isHost = !snapshot || snapshot.hostId === myPlayerId;

  const myBoard = myPlayer ? state.boards[myPlayer.id] : undefined;
  const rivalBoard = activeRival ? state.boards[activeRival.id] : undefined;

  useEffect(() => {
    const rivalMoves = activeRival?.movesUsed ?? 0;
    if (rivalMoves > prevRivalMovesRef.current && activeRival?.id !== myPlayer?.id) {
      setRivalFlash(true);
      const t = window.setTimeout(() => setRivalFlash(false), 680);
      prevRivalMovesRef.current = rivalMoves;
      return () => window.clearTimeout(t);
    }
    prevRivalMovesRef.current = rivalMoves;
  }, [activeRival?.movesUsed, activeRival?.id, myPlayer?.id]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      confetti({ particleCount: 75, spread: 72, origin: { y: 0.55 } });
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    setHintDir(null);
  }, [myPlayer?.movesUsed, state.phase]);

  useEffect(() => {
    if (!hintDir) return;
    const t = window.setTimeout(() => setHintDir(null), 3500);
    return () => window.clearTimeout(t);
  }, [hintDir]);

  useEffect(() => {
    if (!milestoneRibbon) return;
    const t = window.setTimeout(() => setMilestoneRibbon(null), 1400);
    return () => window.clearTimeout(t);
  }, [milestoneRibbon]);

  // 1.4s Milestone Callout Ribbon when player crosses 256 / 512 / 1024 / 2048
  useEffect(() => {
    const curMax = myPlayer?.maxTile ?? 0;
    const curMoves = myPlayer?.movesUsed ?? 0;
    if (curMoves === 0 || curMoves < prevMyMovesRef.current) {
      prevMyMaxTileRef.current = curMax;
      prevMyMovesRef.current = curMoves;
      return;
    }
    const prevMax = prevMyMaxTileRef.current;
    if (curMax > prevMax) {
      if (curMax >= 2048 && prevMax < 2048) {
        soundManager.playWin();
        setMilestoneRibbon({ key: curMoves, text: '🏆 2048 HUYỀN THOẠI!', tier: 2048 });
      } else if (curMax >= 1024 && prevMax < 1024) {
        soundManager.playBigHit();
        setMilestoneRibbon({ key: curMoves, text: '👑 ĐẠT Ô 1024!', tier: 1024 });
      } else if (curMax >= 512 && prevMax < 512) {
        soundManager.playBigHit();
        setMilestoneRibbon({ key: curMoves, text: '⚡ ĐẠT Ô 512!', tier: 512 });
      } else if (curMax >= 256 && prevMax < 256) {
        soundManager.playCorrect();
        setMilestoneRibbon({ key: curMoves, text: '🔥 ĐẠT Ô 256!', tier: 256 });
      }
    }
    prevMyMaxTileRef.current = curMax;
    prevMyMovesRef.current = curMoves;
  }, [myPlayer?.maxTile, myPlayer?.movesUsed]);

  useEffect(() => {
    if (!errorToast) return;
    const t = window.setTimeout(() => setErrorToast(null), 1800);
    return () => window.clearTimeout(t);
  }, [errorToast]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleRequestHint = () => {
    if (state.phase !== 'playing' || !myPlayer || myPlayer.finished) return;
    const botState: Game2048State = {
      ...state,
      players: state.players.map((p) => ({
        ...p,
        isBot: p.id === myPlayer.id,
      })),
    };
    const rec = getNextGame2048BotAction(botState);
    if (!rec || rec.type !== 'slide') {
      soundManager.playAlert();
      setErrorToast('Không còn nước trượt hợp lệ!');
      return;
    }
    const dirLabelMap: Record<Game2048Direction, string> = {
      up: '⬆️ Lên',
      down: '⬇️ Xuống',
      left: '⬅️ Trái',
      right: '➡️ Phải',
    };
    setHintDir({
      direction: rec.direction,
      label: `💡 Gợi ý hướng: Trượt ${dirLabelMap[rec.direction]}!`,
    });
    soundManager.playStone();
  };

  const dispatchSlide = useCallback(
    async (playerId: string, direction: Game2048Direction) => {
      if (state.phase !== 'playing' || state.finishedPlayers[playerId]) return;
      if (playerId === myPlayer?.id) {
        setHintDir(null);
      }
      const res = await onAction({ type: 'slide', playerId, direction });
      if (res && res.ok) {
        soundManager.playStone();
      } else if (res && !res.ok && res.error) {
        // Subtle gentle sound for blocked slide without annoying error spam
        soundManager.playAlert();
      }
    },
    [state.phase, state.finishedPlayers, myPlayer?.id, onAction]
  );

  const dispatchAction = async (action: Game2048Action) => {
    const res = await onAction(action);
    if (res && !res.ok && res.error) {
      soundManager.playAlert();
      setErrorToast(res.error);
    }
  };

  // Arrow keys & WASD support (in local 2-human mode: WASD = P1, Arrows = P2!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (state.phase !== 'playing' || showRules || showChat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const wasdMap: Record<string, Game2048Direction> = {
        w: 'up',
        s: 'down',
        a: 'left',
        d: 'right',
      };
      const arrowMap: Record<string, Game2048Direction> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
      };

      const lower = e.key.toLowerCase();
      if (wasdMap[lower] && myPlayer) {
        e.preventDefault();
        void dispatchSlide(myPlayer.id, wasdMap[lower]);
        return;
      }
      if (arrowMap[e.key]) {
        e.preventDefault();
        const targetId = isLocalTwoHuman && state.players[1] ? state.players[1].id : myPlayer?.id;
        if (targetId) {
          void dispatchSlide(targetId, arrowMap[e.key]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.phase, showRules, showChat, myPlayer, isLocalTwoHuman, state.players, dispatchSlide]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    void onSendChat(trimmed);
    setChatInput('');
  };

  const rankedPlayers = useMemo(
    () =>
      [...state.players].sort((a, b) =>
        b.score !== a.score ? b.score - a.score : b.maxTile - a.maxTile
      ),
    [state.players]
  );

  const winner = state.players.find((p) => p.id === state.winnerId) ?? null;
  const chatMessages = snapshot?.chat ?? [];

  const myMovesRatio = myPlayer
    ? Math.max(0, Math.min(100, (myPlayer.movesLeft / Math.max(1, state.settings.targetMoves)) * 100))
    : 0;
  const rivalMovesRatio = activeRival
    ? Math.max(
        0,
        Math.min(100, (activeRival.movesLeft / Math.max(1, state.settings.targetMoves)) * 100)
      )
    : 0;

  return (
    <GameChromeV3
      preset="neon_arena"
      celebrate={state.phase === 'game_over'}
      leftSlot={
        <>
          {isHost && onBackToLobby && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              className="h-7 px-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 inline-flex items-center gap-1 text-[11px] font-bold text-white transition cursor-pointer shrink-0"
              title="Quay lại sảnh phòng (đổi game)"
              aria-label="Về sảnh phòng"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sảnh</span>
            </button>
          )}
          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
              title="Rời phòng"
              aria-label="Rời phòng"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="font-black text-xs sm:text-sm tracking-tight text-cyan-200 flex items-center gap-1 shrink-0">
            <span>🔢</span>
            <span className="hidden md:inline">Đấu Trường 2048</span>
          </span>
          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-md bg-cyan-400/20 border border-cyan-300/35 text-[10px] font-bold text-cyan-100 shrink-0">
            Ô {state.settings.targetTile}
          </span>
        </>
      }
      centerSlot={
        <div className="text-[11px] sm:text-xs font-bold text-cyan-100/95 truncate max-w-full">
          {state.lastEvent}
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Luật chơi"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {onSendChat && (
            <button
              type="button"
              onClick={() => setShowChat((v) => !v)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Trò chuyện"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
          )}
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Toàn màn hình"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      <div className="flex-1 min-h-0 w-full max-w-6xl mx-auto p-1.5 sm:p-2.5 [@media(min-height:520px)]:p-4 flex flex-row items-center justify-center gap-2 sm:gap-4 [@media(min-height:520px)]:gap-6 overflow-hidden">
        {/* LEFT SIDE: My Interactive 4x4 Board + Compact On-Screen D-Pad */}
        {myPlayer && myBoard && (
          <div className="flex items-center gap-2 sm:gap-3 h-full min-h-0">
            <div
              data-ui-slot="board"
              data-ui-label="Bàn 2048 Của Bạn"
              className="flex flex-col items-center justify-center gap-1.5 h-full min-h-0"
            >
              {/* My Header & Moves Bar */}
              <div className="w-full max-w-[240px] [@media(min-height:520px)]:max-w-[330px] rounded-xl glass-panel-dark bg-slate-950/82 border border-cyan-300/45 px-2.5 py-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center text-xs border border-white/30 shrink-0"
                      style={{ backgroundColor: myPlayer.color }}
                    >
                      {getAvatarById(myPlayer.avatarId).emoji}
                    </span>
                    <span className="text-xs [@media(min-height:520px)]:text-sm font-black text-white truncate">
                      {myPlayer.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-1.5 py-0.5 rounded-md bg-cyan-400/20 text-[10px] [@media(min-height:520px)]:text-xs font-black text-cyan-200 tabular-nums">
                      Ô {myPlayer.maxTile}
                    </span>
                    <span className="text-xs [@media(min-height:520px)]:text-base font-black text-amber-200 tabular-nums">
                      {myPlayer.score}đ
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-900/80 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-200"
                      style={{ width: `${myMovesRatio}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-extrabold text-cyan-100 tabular-nums shrink-0">
                    {myPlayer.movesLeft} bước
                  </span>
                </div>
              </div>

              <NeonGridBoard
                board={myBoard}
                player={myPlayer}
                interactive={!myPlayer.finished && state.phase === 'playing'}
                onSwipe={(dir) => void dispatchSlide(myPlayer.id, dir)}
              />
            </div>

            {/* Compact Tactile D-Pad + On-Demand Hint */}
            <div
              data-ui-slot="controls"
              data-ui-label="Phím Điều Hướng"
              className="flex flex-col items-center justify-center gap-1.5 shrink-0"
            >
              <div className="grid grid-cols-3 gap-1 p-1.5 rounded-2xl glass-panel-dark bg-slate-950/82 border border-cyan-300/35">
                <div />
                <button
                  type="button"
                  disabled={myPlayer.finished || state.phase !== 'playing'}
                  onClick={() => void dispatchSlide(myPlayer.id, 'up')}
                  className={`arcade-btn-3d w-9 h-9 [@media(min-height:520px)]:w-11 [@media(min-height:520px)]:h-11 rounded-xl border flex items-center justify-center text-white disabled:opacity-35 cursor-pointer ${
                    hintDir?.direction === 'up'
                      ? 'bg-emerald-500 border-emerald-200 ring-2 ring-emerald-200 shadow-[0_0_16px_rgba(52,211,153,0.95)] animate-pulse'
                      : 'bg-cyan-500/30 hover:bg-cyan-400/50 border-cyan-200/50'
                  }`}
                  aria-label="Trượt lên"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <div />
                <button
                  type="button"
                  disabled={myPlayer.finished || state.phase !== 'playing'}
                  onClick={() => void dispatchSlide(myPlayer.id, 'left')}
                  className={`arcade-btn-3d w-9 h-9 [@media(min-height:520px)]:w-11 [@media(min-height:520px)]:h-11 rounded-xl border flex items-center justify-center text-white disabled:opacity-35 cursor-pointer ${
                    hintDir?.direction === 'left'
                      ? 'bg-emerald-500 border-emerald-200 ring-2 ring-emerald-200 shadow-[0_0_16px_rgba(52,211,153,0.95)] animate-pulse'
                      : 'bg-cyan-500/30 hover:bg-cyan-400/50 border-cyan-200/50'
                  }`}
                  aria-label="Trượt trái"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="w-9 h-9 [@media(min-height:520px)]:w-11 [@media(min-height:520px)]:h-11 rounded-xl bg-slate-950/50 flex items-center justify-center text-cyan-300/70">
                  <Flame className="w-4 h-4" />
                </div>
                <button
                  type="button"
                  disabled={myPlayer.finished || state.phase !== 'playing'}
                  onClick={() => void dispatchSlide(myPlayer.id, 'right')}
                  className={`arcade-btn-3d w-9 h-9 [@media(min-height:520px)]:w-11 [@media(min-height:520px)]:h-11 rounded-xl border flex items-center justify-center text-white disabled:opacity-35 cursor-pointer ${
                    hintDir?.direction === 'right'
                      ? 'bg-emerald-500 border-emerald-200 ring-2 ring-emerald-200 shadow-[0_0_16px_rgba(52,211,153,0.95)] animate-pulse'
                      : 'bg-cyan-500/30 hover:bg-cyan-400/50 border-cyan-200/50'
                  }`}
                  aria-label="Trượt phải"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div />
                <button
                  type="button"
                  disabled={myPlayer.finished || state.phase !== 'playing'}
                  onClick={() => void dispatchSlide(myPlayer.id, 'down')}
                  className={`arcade-btn-3d w-9 h-9 [@media(min-height:520px)]:w-11 [@media(min-height:520px)]:h-11 rounded-xl border flex items-center justify-center text-white disabled:opacity-35 cursor-pointer ${
                    hintDir?.direction === 'down'
                      ? 'bg-emerald-500 border-emerald-200 ring-2 ring-emerald-200 shadow-[0_0_16px_rgba(52,211,153,0.95)] animate-pulse'
                      : 'bg-cyan-500/30 hover:bg-cyan-400/50 border-cyan-200/50'
                  }`}
                  aria-label="Trượt xuống"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <div />
              </div>
              {state.phase === 'playing' && !myPlayer.finished && (
                <button
                  type="button"
                  onClick={handleRequestHint}
                  className="h-7 px-2.5 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/70 text-emerald-100 text-[10px] font-black inline-flex items-center justify-center gap-1 active:scale-95 transition cursor-pointer"
                >
                  <span>💡 Gợi ý hướng</span>
                </button>
              )}
              <span className="text-[10px] font-bold text-cyan-200/80 text-center max-w-[115px] leading-tight">
                {isLocalTwoHuman ? 'P1: WASD · P2: Phím mũi tên' : 'Vuốt, WASD hoặc Phím mũi tên'}
              </span>
            </div>
          </div>
        )}

        {/* RIGHT SIDE: Live Opponent / Bot 4x4 Board + Score Race */}
        {activeRival && rivalBoard && (
          <div
            data-ui-slot="opponent"
            data-ui-label="Bàn Đối Thủ"
            className="flex flex-col items-center justify-center gap-1.5 h-full min-h-0"
          >
            {/* Rival switcher tabs when 3-4 players */}
            {rivals.length > 1 && (
              <div className="flex items-center gap-1">
                {rivals.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRivalId(r.id)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                      activeRival.id === r.id
                        ? 'bg-fuchsia-500/40 border-fuchsia-200 text-white'
                        : 'bg-slate-950/45 border-white/15 text-white/70 hover:text-white'
                    }`}
                  >
                    {r.name} ({r.score})
                  </button>
                ))}
              </div>
            )}

            <div className="w-full max-w-[205px] [@media(min-height:520px)]:max-w-[280px] rounded-xl glass-panel-dark bg-slate-950/82 border border-fuchsia-300/45 px-2.5 py-1 space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-xs border border-white/30 shrink-0"
                    style={{ backgroundColor: activeRival.color }}
                  >
                    {getAvatarById(activeRival.avatarId).emoji}
                  </span>
                  <span className="text-xs font-black text-white truncate">{activeRival.name}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="px-1.5 py-0.5 rounded-md bg-fuchsia-400/20 text-[10px] font-black text-fuchsia-200 tabular-nums">
                    Ô {activeRival.maxTile}
                  </span>
                  <span
                    key={`rival_score_${activeRival.movesUsed}`}
                    className={`${activeRival.movesUsed > 0 ? 'anim-tile-pop ' : ''}text-xs [@media(min-height:520px)]:text-sm font-black text-amber-200 tabular-nums`}
                  >
                    {activeRival.score}đ
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-slate-900/80 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-fuchsia-400 to-rose-400 transition-all duration-200"
                    style={{ width: `${rivalMovesRatio}%` }}
                  />
                </div>
                <span className="text-[10px] font-extrabold text-fuchsia-100 tabular-nums shrink-0">
                  {activeRival.movesLeft} bước
                </span>
              </div>
            </div>

            <NeonGridBoard
              board={rivalBoard}
              player={activeRival}
              compact
              flashBoard={rivalFlash}
              interactive={isLocalTwoHuman && !activeRival.finished && state.phase === 'playing'}
              onSwipe={
                isLocalTwoHuman
                  ? (dir) => void dispatchSlide(activeRival.id, dir)
                  : undefined
              }
            />
          </div>
        )}
      </div>

      {/* Centered Game Over Modal */}
      {state.phase === 'game_over' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3">
          <div className="w-full max-w-md rounded-3xl glass-panel-dark bg-slate-950/90 border border-cyan-300/50 p-4 [@media(min-height:520px)]:p-6 text-center shadow-2xl space-y-3">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-cyan-400/25 border border-cyan-200/60 text-amber-200 mx-auto">
              <Trophy className="w-6 h-6" />
            </div>
            <h2 className="text-lg [@media(min-height:520px)]:text-2xl font-black text-white">
              {winner ? `${winner.name} Vô Địch 2048! 🏆` : 'Hòa Nhau Ngoạn Mục! 🤝'}
            </h2>
            <p className="text-xs [@media(min-height:520px)]:text-sm text-cyan-100/85 font-semibold">
              {state.winReason ?? state.lastEvent}
            </p>
            <div className="space-y-1.5">
              {rankedPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-3 py-1.5 rounded-xl border ${
                    idx === 0
                      ? 'bg-amber-400/20 border-amber-300/70'
                      : 'bg-white/10 border-white/15'
                  }`}
                >
                  <span className="text-xs font-extrabold text-white">
                    #{idx + 1} {p.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-cyan-200">Ô {p.maxTile}</span>
                    <span className="text-sm font-black text-amber-200 tabular-nums">{p.score}đ</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void dispatchAction({ type: 'next_round', playerId: myPlayerId })}
                className="arcade-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-cyan-300 to-teal-500 text-slate-950 font-black text-xs sm:text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Đấu Lại
              </button>
              {isHost && onBackToLobby && (
                <button
                  type="button"
                  onClick={() => void onBackToLobby()}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm cursor-pointer"
                >
                  Đổi Game
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 1.4s Milestone Callout Ribbon (zero backdrop-blur) */}
      {milestoneRibbon && (
        <div
          key={`g2048-ms-${milestoneRibbon.key}-${milestoneRibbon.tier}`}
          className={`pointer-events-none fixed top-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full text-xs sm:text-sm font-black shadow-xl border anim-tile-pop whitespace-nowrap ${
            milestoneRibbon.tier === 2048
              ? 'bg-gradient-to-r from-fuchsia-500 via-amber-400 to-cyan-400 text-slate-950 border-white'
              : milestoneRibbon.tier >= 1024
                ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 border-white'
                : 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white border-amber-200'
          }`}
        >
          {milestoneRibbon.text}
        </div>
      )}

      {/* Direction Hint Toast (zero backdrop-blur) */}
      {hintDir && !errorToast && (
        <div className="pointer-events-none fixed bottom-2.5 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-emerald-950/95 border border-emerald-400/75 text-emerald-100 text-xs font-extrabold shadow-xl whitespace-nowrap">
          {hintDir.label}
        </div>
      )}

      {/* Toast */}
      {errorToast && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-rose-600 text-white text-xs font-extrabold shadow-lg">
          {errorToast}
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3">
          <div className="w-full max-w-md rounded-3xl glass-panel-dark bg-slate-950/90 border border-white/20 p-4 space-y-2.5 text-left">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-cyan-200">🔢 Luật Đấu Trường 2048 Song Song</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs text-white/90 space-y-1.5 list-disc pl-4 leading-relaxed">
              <li>Mọi người bắt đầu với cùng một bàn cờ 4×4 giống hệt nhau và thi đấu song song.</li>
              <li>Vuốt màn hình, bấm phím mũi tên / WASD hoặc nút D-Pad để trượt và gộp hai ô giống số thành gấp đôi!</li>
              <li>Ai ghép chạm ô <strong>{state.settings.targetTile}</strong> trước sẽ thắng tuyệt đối ngay lập tức!</li>
              <li>Nếu hết <strong>{state.settings.targetMoves} bước</strong> (hoặc kín bàn cờ), người có tổng điểm cao nhất sẽ chiến thắng!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat Drawer */}
      {showChat && onSendChat && (
        <div className="fixed right-2 top-11 bottom-2 w-64 sm:w-72 z-40 rounded-2xl glass-panel-dark bg-slate-950/90 border border-white/20 flex flex-col overflow-hidden shadow-2xl">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/15">
            <span className="text-xs font-black text-cyan-100">💬 Trò chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {onSendReaction && (
            <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/10">
              {REACTION_EMOJIS.slice(0, 6).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="text-base hover:scale-125 transition-transform cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5 text-xs">
            {chatMessages.length === 0 ? (
              <p className="text-white/55 text-center py-4">Chưa có tin nhắn nào</p>
            ) : (
              chatMessages.slice(-24).map((m) => (
                <div key={m.id} className="rounded-xl bg-white/10 px-2.5 py-1.5">
                  <span className="font-extrabold text-cyan-200">{m.senderName}: </span>
                  <span className="text-white/95 break-words">{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleChatSubmit} className="p-2 border-t border-white/15 flex gap-1.5">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Nhắn gì đó..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-white/15 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-cyan-300"
            />
            <button
              type="submit"
              className="p-1.5 rounded-xl bg-cyan-400 text-slate-950 font-black cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
