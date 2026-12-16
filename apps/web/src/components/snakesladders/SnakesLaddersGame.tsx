import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  SNAKES_LADDERS_LADDERS,
  SNAKES_LADDERS_SNAKES,
  getAvatarById,
  getCurrentSnakesLaddersPlayer,
  getSnakesLaddersJumpAt,
  getSnakesLaddersTileCoord,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type SnakesLaddersAction,
  type SnakesLaddersJump,
  type SnakesLaddersState,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Dices,
  HelpCircle,
  History,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DiceRoller3D } from '../../three';
import { GameChromeV3 } from '../shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface SnakesLaddersGameProps {
  snapshot: RoomSnapshot;
  state: SnakesLaddersState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: SnakesLaddersAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

/** Convert (row 0..9, col 0..9) back into serpentine tile number 1..100. */
function gridCellToTile(row: number, col: number): number {
  const rowFromBottom = 9 - row;
  const offset = rowFromBottom % 2 === 0 ? col : 9 - col;
  return rowFromBottom * 10 + offset + 1;
}

/** Tile center in 0..100 SVG coordinate space. */
function getTileSvgCenter(tile: number): { x: number; y: number } {
  const [row, col] = getSnakesLaddersTileCoord(tile);
  return { x: col * 10 + 5, y: row * 10 + 5 };
}

function renderLadderSvg(jump: SnakesLaddersJump, idx: number) {
  const start = getTileSvgCenter(jump.from);
  const end = getTileSvgCenter(jump.to);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Perpendicular vector for ladder rails
  const px = -uy * 1.45;
  const py = ux * 1.45;

  const rungCount = Math.max(3, Math.floor(len / 5.2));
  const rungs = Array.from({ length: rungCount }, (_, i) => {
    const t = (i + 1) / (rungCount + 1);
    const cx = start.x + dx * t;
    const cy = start.y + dy * t;
    return {
      x1: cx - px,
      y1: cy - py,
      x2: cx + px,
      y2: cy + py,
    };
  });

  return (
    <g key={`ladder-${jump.from}-${jump.to}`} opacity={0.9}>
      {/* Soft glow behind rails */}
      <line
        x1={start.x - px}
        y1={start.y - py}
        x2={end.x - px}
        y2={end.y - py}
        stroke="#F472B6"
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.35}
      />
      <line
        x1={start.x + px}
        y1={start.y + py}
        x2={end.x + px}
        y2={end.y + py}
        stroke="#F472B6"
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.35}
      />
      {/* Rungs */}
      {rungs.map((r, ri) => (
        <line
          key={`${idx}-${ri}`}
          x1={r.x1}
          y1={r.y1}
          x2={r.x2}
          y2={r.y2}
          stroke="#FDE68A"
          strokeWidth={0.75}
          strokeLinecap="round"
        />
      ))}
      {/* Main rose-gold rails */}
      <line
        x1={start.x - px}
        y1={start.y - py}
        x2={end.x - px}
        y2={end.y - py}
        stroke="#FBBF24"
        strokeWidth={0.9}
        strokeLinecap="round"
      />
      <line
        x1={start.x + px}
        y1={start.y + py}
        x2={end.x + px}
        y2={end.y + py}
        stroke="#FBBF24"
        strokeWidth={0.9}
        strokeLinecap="round"
      />
    </g>
  );
}

const SNAKE_PALETTE = [
  { body: '#10B981', stripe: '#A7F3D0' },
  { body: '#F43F5E', stripe: '#FECDD3' },
  { body: '#8B5CF6', stripe: '#DDD6FE' },
  { body: '#0EA5E9', stripe: '#BAE6FD' },
] as const;

function renderSnakeSvg(jump: SnakesLaddersJump, idx: number) {
  const head = getTileSvgCenter(jump.from);
  const tail = getTileSvgCenter(jump.to);
  const dx = tail.x - head.x;
  const dy = tail.y - head.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const wave = Math.min(9, Math.max(4.5, len * 0.22)) * (idx % 2 === 0 ? 1 : -1);

  const c1x = head.x + dx * 0.33 + nx * wave;
  const c1y = head.y + dy * 0.33 + ny * wave;
  const c2x = head.x + dx * 0.68 - nx * wave;
  const c2y = head.y + dy * 0.68 - ny * wave;
  const pathD = `M ${head.x} ${head.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tail.x} ${tail.y}`;

  const colors = SNAKE_PALETTE[idx % SNAKE_PALETTE.length];

  return (
    <g key={`snake-${jump.from}-${jump.to}`} opacity={0.86}>
      {/* Shadow */}
      <path
        d={pathD}
        fill="none"
        stroke="rgba(15,23,42,0.45)"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      {/* Body */}
      <path
        d={pathD}
        fill="none"
        stroke={colors.body}
        strokeWidth={1.85}
        strokeLinecap="round"
      />
      {/* Playful dashed stripes */}
      <path
        d={pathD}
        fill="none"
        stroke={colors.stripe}
        strokeWidth={0.9}
        strokeDasharray="1.8 2.4"
        strokeLinecap="round"
      />
      {/* Cute Snake Head at `from` */}
      <circle cx={head.x} cy={head.y} r={2.1} fill={colors.body} stroke="#FFF" strokeWidth={0.45} />
      <circle cx={head.x - 0.65} cy={head.y - 0.45} r={0.5} fill="#FFF" />
      <circle cx={head.x + 0.65} cy={head.y - 0.45} r={0.5} fill="#FFF" />
      <circle cx={head.x - 0.65} cy={head.y - 0.45} r={0.22} fill="#0F172A" />
      <circle cx={head.x + 0.65} cy={head.y - 0.45} r={0.22} fill="#0F172A" />
      {/* Tail dot */}
      <circle cx={tail.x} cy={tail.y} r={0.9} fill={colors.stripe} />
    </g>
  );
}

const PAWN_OFFSETS: readonly (readonly [number, number])[] = [
  [-1.9, -1.7],
  [1.9, -1.7],
  [-1.9, 1.8],
  [1.9, 1.8],
];

export function SnakesLaddersGame({
  snapshot,
  state,
  myPlayerId,
  mode,
  customServerUrl,
  soundEnabled,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: SnakesLaddersGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const currentPlayer = getCurrentSnakesLaddersPlayer(state);
  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId)
    : undefined;

  // In local hot-seat mode, any human whose turn it is can roll directly
  const actingPlayerId =
    mode === 'local' && !currentPlayer.isBot ? currentPlayer.id : myPlayerId;
  const canRoll =
    state.phase === 'playing' &&
    !currentPlayer.isBot &&
    currentPlayer.id === actingPlayerId;

  const [isRolling, setIsRolling] = useState(false);
  const [jumpRibbon, setJumpRibbon] = useState<{
    text: string;
    subtext: string;
    kind: 'ladder' | 'snake';
    key: number;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const rollFingerprint = `${state.roundNumber}_${state.logs[0]?.id ?? ''}_${state.turnCount}_${state.lastMove?.playerId ?? ''}_${state.lastMove?.fromPos ?? ''}_${state.lastMove?.finalPos ?? ''}_${state.lastMove?.dice ?? ''}_${state.consecutiveSixes}`;
  const prevRollFingerprintRef = useRef<string>(rollFingerprint);
  const prevRoundNumberRef = useRef<number>(state.roundNumber);
  const rollTimerRef = useRef<number | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);
  const copiedInviteTimerRef = useRef<number | null>(null);
  const prevWinnerIdRef = useRef<string | null>(state.winnerId);
  const prevChatCountRef = useRef<number>(snapshot.chat.length);
  const seenReactionIdsRef = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const chatEndRef = useRef<HTMLDivElement>(null);

  const clearRollTimer = () => {
    if (rollTimerRef.current !== null) {
      window.clearTimeout(rollTimerRef.current);
      rollTimerRef.current = null;
    }
  };

  const clearRibbonTimer = () => {
    if (ribbonTimerRef.current !== null) {
      window.clearTimeout(ribbonTimerRef.current);
      ribbonTimerRef.current = null;
    }
  };

  useEffect(() => () => {
    clearRollTimer();
    clearRibbonTimer();
    if (copiedInviteTimerRef.current !== null) {
      window.clearTimeout(copiedInviteTimerRef.current);
      copiedInviteTimerRef.current = null;
    }
  }, []);

  // Keyboard accessibility: Esc closes Rules modal or Chat drawer
  useEffect(() => {
    if (!showRulesModal && !showChatDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRulesModal) setShowRulesModal(false);
        else if (showChatDrawer) setShowChatDrawer(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRulesModal, showChatDrawer]);

  // Immediately clear any roll animation or callout ribbon on phase exit or rematch/reset
  useEffect(() => {
    if (state.phase !== 'playing' || state.roundNumber !== prevRoundNumberRef.current) {
      prevRoundNumberRef.current = state.roundNumber;
      clearRollTimer();
      clearRibbonTimer();
      setIsRolling(false);
      setJumpRibbon(null);
    }
  }, [state.phase, state.roundNumber]);

  // Trigger 3D dice spin + jump SFX + dramatic 1.4s Ladder/Snake callout ribbon on EVERY roll
  useEffect(() => {
    if (rollFingerprint === prevRollFingerprintRef.current) return;
    prevRollFingerprintRef.current = rollFingerprint;

    if (!state.lastMove) {
      clearRollTimer();
      clearRibbonTimer();
      setIsRolling(false);
      setJumpRibbon(null);
      return;
    }

    const { jumpKind, landedPos, finalPos } = state.lastMove;
    setIsRolling(true);
    soundManager.playDice();
    clearRollTimer();
    rollTimerRef.current = window.setTimeout(() => {
      rollTimerRef.current = null;
      setIsRolling(false);
      if (jumpKind === 'ladder') {
        const delta = Math.max(0, finalPos - landedPos);
        if (delta >= 20) soundManager.playBigHit();
        else soundManager.playCorrect();
        clearRibbonTimer();
        setJumpRibbon({
          text: '🚀 LEO THANG VỌT LÊN!',
          subtext: `Ô ${landedPos} → Ô ${finalPos} (+${delta} ô)`,
          kind: 'ladder',
          key: Date.now(),
        });
        ribbonTimerRef.current = window.setTimeout(() => {
          ribbonTimerRef.current = null;
          setJumpRibbon(null);
        }, 1400);
      } else if (jumpKind === 'snake') {
        const delta = Math.max(0, landedPos - finalPos);
        soundManager.playAlert();
        clearRibbonTimer();
        setJumpRibbon({
          text: '🐍 TRƯỢT RẮN RỒI!',
          subtext: `Ô ${landedPos} → Ô ${finalPos} (-${delta} ô)`,
          kind: 'snake',
          key: Date.now(),
        });
        ribbonTimerRef.current = window.setTimeout(() => {
          ribbonTimerRef.current = null;
          setJumpRibbon(null);
        }, 1400);
      }
    }, 920);
  }, [rollFingerprint, state.lastMove]);

  // Victory celebration confetti
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId && state.winnerId !== prevWinnerIdRef.current) {
      prevWinnerIdRef.current = state.winnerId;
      soundManager.playWin();
      confetti({
        particleCount: 85,
        spread: 75,
        origin: { y: 0.55 },
        colors: ['#F472B6', '#FBBF24', '#34D399', '#A855F7'],
      });
    } else if (state.phase !== 'game_over') {
      prevWinnerIdRef.current = null;
    }
  }, [state.phase, state.winnerId]);

  useEffect(() => {
    if (!actionError) return;
    const t = window.setTimeout(() => setActionError(null), 2400);
    return () => window.clearTimeout(t);
  }, [actionError]);

  useEffect(() => {
    if (snapshot.chat.length > prevChatCountRef.current) {
      const diff = snapshot.chat.length - prevChatCountRef.current;
      if (!showChatDrawer || drawerTab !== 'chat') setUnreadChat((c) => c + diff);
      prevChatCountRef.current = snapshot.chat.length;
    }
  }, [snapshot.chat.length, showChatDrawer, drawerTab]);

  useEffect(() => {
    if (showChatDrawer && drawerTab === 'chat') {
      setUnreadChat(0);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [showChatDrawer, drawerTab, snapshot.chat.length]);

  useEffect(() => {
    const incoming = snapshot.recentReactions.filter((r) => !seenReactionIdsRef.current.has(r.id));
    if (incoming.length === 0) return;
    for (const r of incoming) seenReactionIdsRef.current.add(r.id);
    soundManager.playReaction();
    const withPos = incoming.map((r) => ({ ...r, leftPct: 16 + Math.random() * 64 }));
    setFloatingReactions((prev) => [...prev, ...withPos]);
    const timer = window.setTimeout(() => {
      const ids = new Set(incoming.map((r) => r.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };

  const handleCopyInvite = () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    if (copiedInviteTimerRef.current !== null) {
      window.clearTimeout(copiedInviteTimerRef.current);
    }
    copiedInviteTimerRef.current = window.setTimeout(() => {
      copiedInviteTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  };

  const handleRollDice = async () => {
    if (!canRoll || isRolling) return;
    setIsRolling(true);
    soundManager.playDice();
    clearRollTimer();
    rollTimerRef.current = window.setTimeout(() => {
      rollTimerRef.current = null;
      setIsRolling(false);
    }, 920);
    const res = await onAction({ type: 'roll_dice', playerId: actingPlayerId });
    if (!res.ok) {
      clearRollTimer();
      setIsRolling(false);
      if (res.error) setActionError(res.error);
      soundManager.playAlert();
    }
  };

  const handleNextRound = async () => {
    soundManager.playCardDeal();
    const res = await onAction({ type: 'next_round', playerId: actingPlayerId });
    if (!res.ok && res.error) setActionError(res.error);
  };

  const handleResetGame = async () => {
    soundManager.playCardDeal();
    const res = await onAction({ type: 'reset_game', playerId: actingPlayerId });
    if (!res.ok && res.error) setActionError(res.error);
  };

  const handleSubmitChat = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  // Precompute 100 serpentine cells (row 0..9, col 0..9)
  const boardCells = useMemo(() => {
    const cells: Array<{ row: number; col: number; tile: number; jump: SnakesLaddersJump | undefined }> = [];
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        const tile = gridCellToTile(row, col);
        cells.push({ row, col, tile, jump: getSnakesLaddersJumpAt(tile) });
      }
    }
    return cells;
  }, []);

  // Group players sharing the same tile so overlapping pawns fan cleanly
  const playersByTile = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const p of state.players) {
      if (p.position < 1) continue;
      const list = map.get(p.position) ?? [];
      list.push(p.id);
      map.set(p.position, list);
    }
    return map;
  }, [state.players]);

  const currentAvatar = getAvatarById(currentPlayer.avatarId);

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={state.phase === 'game_over' && state.winnerId === myPlayerId}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            aria-label="Rời phòng"
            className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Thoát</span>
          </button>
          <div className="flex items-center gap-1.5 text-xs font-extrabold truncate">
            <span>🐍</span>
            <span className="truncate">Rắn Leo Thang</span>
            <span className="hidden md:inline rounded-md bg-pink-400/25 border border-pink-300/35 px-1.5 py-0.5 text-[10px] font-black text-pink-100">
              #{snapshot.roomCode}
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              aria-label="Sao chép link mời phòng Rắn Leo Thang"
              className="hidden sm:flex items-center gap-1 rounded-lg bg-pink-400/20 hover:bg-pink-400/30 border border-pink-300/30 px-2 py-1 text-[11px] font-bold text-pink-100 transition cursor-pointer"
            >
              {copiedInvite ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              <span>{copiedInvite ? 'Đã copy' : 'Mời'}</span>
            </button>
          )}
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-extrabold truncate">
          <span className="text-pink-200">Ván #{state.roundNumber}</span>
          <span className="text-white/40">•</span>
          <span className="truncate">
            {state.phase === 'game_over' && winnerPlayer
              ? `🏆 ${winnerPlayer.name} về đích!`
              : `Lượt: ${currentAvatar.emoji} ${currentPlayer.name}`}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setShowChatDrawer(true)}
            className="relative flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label="Chat và nhật ký"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label="Luật chơi"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="hidden sm:flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label="Toàn màn hình"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          {isHost && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-[11px] font-bold transition cursor-pointer"
              title="Quay lại sảnh phòng"
              aria-label="Quay lại sảnh phòng"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sảnh</span>
            </button>
          )}
        </>
      }
    >
      {/* Floating reactions */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {floatingReactions.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.leftPct}%`, bottom: '18%' }}
            className="absolute animate-bounce text-2xl sm:text-3xl drop-shadow-lg"
          >
            {r.emoji}
          </div>
        ))}
      </div>

      {actionError && (
        <div className="fixed top-11 left-1/2 -translate-x-1/2 z-50 rounded-full bg-rose-600/95 border border-rose-300/40 px-3.5 py-1 text-xs font-extrabold text-white shadow-lg">
          ⚠️ {actionError}
        </div>
      )}

      {/* Main Landscape Zero-Scroll Layout */}
      <div className="flex-1 min-h-0 flex flex-row gap-2 p-1.5 [@media(min-height:520px)]:gap-3 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* LEFT / CENTER: 10×10 Serpentine Board with Rose Ladders & Curved Snakes */}
        <section
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="flex-1 min-w-0 h-full flex items-center justify-center relative"
        >
          <div className="relative h-full max-h-full aspect-square max-w-full rounded-2xl overflow-hidden border-2 border-pink-200/55 shadow-2xl bg-slate-950/60">
            {/* 10x10 CSS Grid */}
            <div
              className="grid w-full h-full"
              style={{
                gridTemplateColumns: 'repeat(10, minmax(0, 1fr))',
                gridTemplateRows: 'repeat(10, minmax(0, 1fr))',
              }}
            >
              {boardCells.map(({ row, col, tile, jump }) => {
                const isGoal = tile === 100;
                const isStart = tile === 1;
                const isLastLanded = state.lastMove?.finalPos === tile;
                const checker = (row + col) % 2 === 0;

                let cellBg = checker ? 'bg-rose-50/90 text-rose-950' : 'bg-pink-100/85 text-rose-900';
                if (isGoal) {
                  cellBg = 'bg-gradient-to-br from-amber-300 via-yellow-200 to-rose-300 text-amber-950';
                } else if (isStart) {
                  cellBg = 'bg-gradient-to-br from-emerald-200 to-teal-100 text-emerald-950';
                } else if (jump?.kind === 'ladder') {
                  cellBg = 'bg-amber-100/95 text-amber-950';
                } else if (jump?.kind === 'snake') {
                  cellBg = 'bg-rose-200/95 text-rose-950';
                }

                return (
                  <div
                    key={tile}
                    className={`relative border-[0.5px] border-rose-900/15 flex flex-col justify-between p-[2px] [@media(min-height:520px)]:p-1 ${cellBg} ${
                      isLastLanded ? 'ring-2 ring-inset ring-amber-500 z-10' : ''
                    }`}
                  >
                    {isLastLanded && (
                      <span
                        key={rollFingerprint}
                        className={`pointer-events-none absolute inset-0 rounded-[2px] anim-cell-ripple ${
                          state.lastMove?.jumpKind ? 'anim-tile-pop ring-2 ring-amber-400/90' : ''
                        }`}
                      />
                    )}
                    <span className="text-[7px] sm:text-[8px] [@media(min-height:520px)]:text-[10px] font-black leading-none opacity-75">
                      {tile}
                    </span>
                    {isGoal && (
                      <span className="self-center text-[10px] [@media(min-height:520px)]:text-sm leading-none">
                        👑
                      </span>
                    )}
                    {isStart && (
                      <span className="self-center text-[9px] [@media(min-height:520px)]:text-xs leading-none">
                        🚩
                      </span>
                    )}
                    {jump && !isGoal && !isStart && (
                      <span
                        className="self-end text-[8px] [@media(min-height:520px)]:text-[11px] leading-none"
                        title={jump.message}
                      >
                        {jump.emoji}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* SVG Ladders & Curved Snakes Overlay */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full z-10"
            >
              {SNAKES_LADDERS_LADDERS.map((ladder, idx) => renderLadderSvg(ladder, idx))}
              {SNAKES_LADDERS_SNAKES.map((snake, idx) => renderSnakeSvg(snake, idx))}
            </svg>

            {/* Animated Player Pawns Overlay */}
            <div className="pointer-events-none absolute inset-0 z-20">
              {state.players.map((p) => {
                if (p.position < 1) return null;
                const center = getTileSvgCenter(p.position);
                const occupants = playersByTile.get(p.position) ?? [p.id];
                const slotIdx = Math.max(0, occupants.indexOf(p.id));
                const [ox, oy] =
                  occupants.length > 1 ? PAWN_OFFSETS[slotIdx % PAWN_OFFSETS.length] : [0, 0];
                const avatar = getAvatarById(p.avatarId);
                const isTurn = currentPlayer.id === p.id && state.phase === 'playing';
                const justJumped =
                  state.lastMove?.playerId === p.id && Boolean(state.lastMove?.jumpKind);

                return (
                  <div
                    key={p.id}
                    style={{
                      left: `${center.x + ox}%`,
                      top: `${center.y + oy}%`,
                      borderColor: p.color,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full bg-slate-950/90 border-2 shadow-lg transition-all duration-500 ease-out w-5 h-5 [@media(min-height:520px)]:w-7 [@media(min-height:520px)]:h-7 text-[11px] [@media(min-height:520px)]:text-base ${
                      isTurn ? 'ring-2 ring-amber-300 scale-115 z-30' : 'z-20'
                    }`}
                    title={`${p.name} (Ô ${p.position})`}
                  >
                    <span
                      key={justJumped ? rollFingerprint : 'steady'}
                      className={`leading-none ${justJumped ? 'anim-tile-pop inline-block' : ''}`}
                    >
                      {avatar.emoji}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Dramatic 1.4s Ladder / Snake Callout Ribbon (opaque, zero blur) */}
            {jumpRibbon && (
              <div
                key={jumpRibbon.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 rounded-2xl border-2 border-white/85 px-4 sm:px-5 py-2 text-center shadow-2xl anim-tile-pop ${
                  jumpRibbon.kind === 'ladder'
                    ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-400 text-slate-950'
                    : 'bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 text-white'
                }`}
              >
                <div className="text-sm sm:text-base font-black whitespace-nowrap leading-tight">
                  {jumpRibbon.text}
                </div>
                <div
                  className={`text-[10px] sm:text-xs font-extrabold whitespace-nowrap mt-0.5 ${
                    jumpRibbon.kind === 'ladder' ? 'text-emerald-950/90' : 'text-rose-100'
                  }`}
                >
                  {jumpRibbon.subtext}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT CONTROL PANEL: 3D Die + Roll Button + Event Banner + Player Progress */}
        <aside className="w-[210px] min-[740px]:w-[258px] [@media(min-height:520px)]:w-[320px] shrink-0 h-full flex flex-col gap-1 [@media(min-height:520px)]:gap-2 min-h-0">
          {/* 3D Dice & Primary Action Card (at top so always clear of bottom-right Dare Wheel!) */}
          <div
            data-ui-slot="dice"
            data-ui-label="Khay Xúc Xắc 3D"
            className="shrink-0 rounded-2xl bg-gradient-to-b from-pink-950/85 to-slate-950/90 border border-pink-300/35 p-1.5 [@media(min-height:520px)]:p-2 flex flex-col items-center gap-1 [@media(min-height:520px)]:gap-1.5 shadow-lg"
          >
            <div className="w-full flex items-center justify-between gap-1 text-[11px] font-extrabold">
              <span className="truncate text-pink-100">
                {state.phase === 'game_over' && winnerPlayer
                  ? `🏆 ${winnerPlayer.name} chiến thắng!`
                  : `${currentAvatar.emoji} ${currentPlayer.name}`}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {!isRolling && state.lastMove && state.phase === 'playing' && (
                  <span className="rounded-full bg-white/15 border border-white/20 px-1.5 py-0.5 text-[9px] font-black text-pink-100 tabular-nums">
                    🎲 Ra {state.lastMove.dice}
                  </span>
                )}
                {state.mustRollAgain && state.phase === 'playing' && (
                  <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-amber-950">
                    🔥 Tung thêm!
                  </span>
                )}
              </div>
            </div>

            <DiceRoller3D
              values={[state.lastDice ?? 1]}
              faceMode="pips"
              rolling={isRolling}
              size="sm"
              className="w-full h-12 [@media(min-height:520px)]:h-20"
            />

            {state.phase === 'playing' ? (
              <button
                type="button"
                disabled={!canRoll || isRolling}
                onClick={() => void handleRollDice()}
                aria-label="Đổ xúc xắc Rắn Leo Thang"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 via-rose-400 to-amber-300 hover:brightness-110 disabled:opacity-45 px-3 py-1.5 [@media(min-height:520px)]:py-2 text-xs [@media(min-height:520px)]:text-sm font-black text-slate-950 shadow-lg transition cursor-pointer active:scale-95"
              >
                <Dices className="w-4 h-4" />
                {currentPlayer.isBot
                  ? `🤖 ${currentPlayer.name} đang tung...`
                  : canRoll
                    ? state.mustRollAgain
                      ? 'Đổ Thêm Lượt!'
                      : 'Đổ Xúc Xắc!'
                    : `Đang chờ ${currentPlayer.name}...`}
              </button>
            ) : (
              <div className="w-full flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleNextRound()}
                  aria-label="Chơi ván Rắn Leo Thang tiếp theo"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-110 px-3 py-1.5 [@media(min-height:520px)]:py-2 text-xs font-black text-emerald-950 shadow-lg transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Ván Tiếp Theo
                </button>
                <button
                  type="button"
                  onClick={() => void handleResetGame()}
                  className="inline-flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 p-1.5 [@media(min-height:520px)]:p-2 text-white transition cursor-pointer"
                  title="Reset điểm"
                  aria-label="Đặt lại điểm số Rắn Leo Thang"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Live Move / Romantic Event Banner */}
          <div
            key={state.lastMove?.jumpKind ? rollFingerprint : 'banner'}
            data-ui-slot="controls"
            data-ui-label="Thông Báo Lượt"
            className={`shrink-0 rounded-xl border px-2 py-1 [@media(min-height:520px)]:px-2.5 [@media(min-height:520px)]:py-1.5 text-[10px] [@media(min-height:520px)]:text-[11px] font-bold leading-tight [@media(min-height:520px)]:leading-snug ${
              state.lastMove?.jumpKind === 'ladder'
                ? 'anim-tile-pop bg-emerald-500/25 border-emerald-300/45 text-emerald-100'
                : state.lastMove?.jumpKind === 'snake'
                  ? 'anim-tile-pop bg-rose-500/25 border-rose-300/45 text-rose-100'
                  : 'bg-slate-950/60 border-white/15 text-pink-100'
            }`}
          >
            {state.lastBanner ? (
              <div className="font-black text-amber-200 truncate">{state.lastBanner}</div>
            ) : null}
            <div className={state.lastBanner ? 'truncate [@media(min-height:520px)]:line-clamp-2' : 'line-clamp-2'}>
              {state.lastEvent}
            </div>
          </div>

          {/* Player Progress Cards */}
          <div
            data-ui-slot="sidebar"
            data-ui-label="Bảng Điểm & Thao Tác"
            className="flex-1 min-h-0 overflow-y-auto rounded-2xl bg-slate-950/60 border border-white/15 p-1 [@media(min-height:520px)]:p-1.5 flex flex-col gap-1 [@media(min-height:520px)]:gap-1.5"
          >
            {state.players.map((p) => {
              const avatar = getAvatarById(p.avatarId);
              const isTurn = currentPlayer.id === p.id && state.phase === 'playing';
              return (
                <div
                  key={p.id}
                  className={`rounded-xl px-2 py-1 [@media(min-height:520px)]:py-1.5 border transition ${
                    isTurn
                      ? 'bg-pink-500/20 border-amber-300/70 shadow'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-xs border"
                        style={{ borderColor: p.color, backgroundColor: `${p.color}33` }}
                      >
                        {avatar.emoji}
                      </span>
                      <span className="truncate">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-amber-200 font-black">Ô {p.position}/100</span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] text-amber-200">
                        <Trophy className="w-2.5 h-2.5" />
                        {state.scores[p.id] ?? 0}
                      </span>
                    </div>
                  </div>
                  {/* Progress Bar */}
                  <div className="mt-0.5 [@media(min-height:520px)]:mt-1 h-1 [@media(min-height:520px)]:h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.max(0, p.position))}%`,
                        backgroundColor: p.color,
                      }}
                    />
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[9px] text-white/65 font-semibold">
                    <span>⬆️ Thang: {p.laddersClimbed}</span>
                    <span>🐍 Rắn: {p.snakesBitten}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Emoji Reactions (hidden on game_over to clear bottom-right Dare Wheel) */}
          {state.phase === 'playing' && (
            <div
              data-ui-slot="reactions"
              data-ui-label="Thanh Cảm Xúc"
              className="shrink-0 flex items-center justify-between gap-0.5 rounded-xl bg-slate-950/60 border border-white/15 px-1.5 py-0.5 [@media(min-height:520px)]:py-1"
            >
              {REACTION_EMOJIS.slice(0, 6).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="rounded-lg hover:bg-white/15 active:scale-90 p-1 text-sm leading-none transition cursor-pointer"
                  aria-label={`Thả cảm xúc ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật chơi Rắn Leo Thang Tình Yêu"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-pink-300/35 p-4 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-black text-pink-300">🐍 Luật Chơi Rắn Leo Thang Tình Yêu</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1 cursor-pointer"
                aria-label="Đóng luật chơi Rắn Leo Thang"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-white/85 leading-relaxed">
              <li>• Luân phiên đổ xúc xắc 3D để tiến quân từ ô <strong>1</strong> đến ô đích <strong>100 👑</strong>.</li>
              <li>• Đáp trúng chân <strong className="text-amber-300">Thang Tình Yêu</strong> sẽ bay thẳng lên ô cao hơn!</li>
              <li>• Chạm đầu <strong className="text-rose-300">Rắn Dỗi Hờn</strong> sẽ bị trượt xuống đuôi rắn!</li>
              <li>• Đổ ra <strong>6 nút</strong> được thưởng thêm 1 lượt tung (tối đa 2 lần liên tiếp; 3 lần 6 liên tiếp mất lượt).</li>
              <li>• Nếu vượt quá ô 100 sẽ nảy ngược lại phần dư (VD: ở 98 đổ 5 → nảy về 97). Ai chạm đúng ô 100 trước thắng ngay!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat & Logs Drawer */}
      {showChatDrawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/72"
          onClick={() => setShowChatDrawer(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Khung trò chuyện và nhật ký Rắn Leo Thang"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs h-full bg-slate-900 border-l border-white/15 flex flex-col p-3 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div role="tablist" aria-label="Chuyển đổi trò chuyện và nhật ký" className="flex items-center gap-1">
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'chat'}
                  aria-label="Mở khung trò chuyện"
                  onClick={() => setDrawerTab('chat')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    drawerTab === 'chat' ? 'bg-pink-400 text-slate-950' : 'bg-white/10 text-white/75'
                  }`}
                >
                  <MessageCircleHeart className="w-3.5 h-3.5" />
                  Chat
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'logs'}
                  aria-label="Xem nhật ký ván đấu"
                  onClick={() => setDrawerTab('logs')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    drawerTab === 'logs' ? 'bg-pink-400 text-slate-950' : 'bg-white/10 text-white/75'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  Nhật ký
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowChatDrawer(false)}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1 cursor-pointer"
                aria-label="Đóng khung trò chuyện"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawerTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1.5">
                  {snapshot.chat.length === 0 ? (
                    <p className="text-center text-xs text-white/50 py-6">Chưa có tin nhắn nào 💬</p>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div key={msg.id} className="rounded-xl bg-white/10 px-2.5 py-1.5 text-xs">
                        <span className="font-black text-pink-300">{msg.senderName}: </span>
                        <span className="text-white/90">{msg.text}</span>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>
                <form onSubmit={(e) => void handleSubmitChat(e)} className="pt-2 flex gap-1.5">
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn gì đó..."
                    aria-label="Nhập tin nhắn trò chuyện"
                    maxLength={140}
                    className="flex-1 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-pink-300"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-pink-400 hover:bg-pink-300 text-slate-950 px-2.5 py-1.5 cursor-pointer"
                    aria-label="Gửi tin nhắn"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1.5">
                {state.logs.map((entry) => (
                  <div key={entry.id} className="rounded-xl bg-white/5 px-2.5 py-1.5 text-xs text-white/85">
                    <span className="mr-1.5">{entry.emoji}</span>
                    {entry.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
