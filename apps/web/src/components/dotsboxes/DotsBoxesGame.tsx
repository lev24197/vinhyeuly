import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  getNextDotsBoxesBotAction,
  type DotsBoxesAction,
  type DotsBoxesOrientation,
  type DotsBoxesState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { GameChromeV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface DotsBoxesGameProps {
  snapshot: RoomSnapshot;
  state: DotsBoxesState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: DotsBoxesAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const NEON_SEAT_PALETTE = ['#FF4D8D', '#00E5FF', '#FBBF24', '#34D399'];
const QUICK_REACTIONS: ReactionEmoji[] = ['❤️', '🔥', '😂', '😱', '😘', '🎉'];
const PAD = 34;
const STEP = 76;

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function areColorsTooClose(a: string, b: string): boolean {
  if (a.trim().toLowerCase() === b.trim().toLowerCase()) return true;
  const rgbA = parseHexRgb(a);
  const rgbB = parseHexRgb(b);
  if (!rgbA || !rgbB) return false;
  return Math.hypot(rgbA[0] - rgbB[0], rgbA[1] - rgbB[1], rgbA[2] - rgbB[2]) < 90;
}

export function DotsBoxesGame({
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
}: DotsBoxesGameProps) {
  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);
  const [hintEdge, setHintEdge] = useState<{
    orientation: DotsBoxesOrientation;
    row: number;
    col: number;
    label: string;
  } | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    key: number;
    text: string;
    isCombo: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const lastReactionIdRef = useRef<string | null>(null);
  const prevTurnCountRef = useRef(state.turnCount);
  const prevPhaseRef = useRef(state.phase);
  const prevChatCountRef = useRef(snapshot.chat.length);

  const { cols, rows } = state.settings;
  const totalBoxes = cols * rows;
  const vbW = PAD * 2 + cols * STEP;
  const vbH = PAD * 2 + rows * STEP;

  const currentPlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const actingPlayerId = useMemo(() => {
    if (mode === 'local' && currentPlayer && !currentPlayer.isBot) {
      return currentPlayer.id;
    }
    return myPlayerId;
  }, [mode, currentPlayer, myPlayerId]);

  const isHost = snapshot.hostId === myPlayerId;
  const isGameOver = state.phase === 'game_over';
  const isMyTurn =
    state.phase === 'playing' &&
    Boolean(currentPlayer) &&
    !currentPlayer.isBot &&
    currentPlayer.id === actingPlayerId;

  const playerColorMap = useMemo(() => {
    const map = new Map<string, string>();
    const assigned: string[] = [];
    state.players.forEach((p, idx) => {
      const preferred = p.color?.trim() || NEON_SEAT_PALETTE[idx % NEON_SEAT_PALETTE.length];
      const collides = assigned.some((c) => areColorsTooClose(c, preferred));
      const chosen = collides
        ? NEON_SEAT_PALETTE.find(
            (candidate) => !assigned.some((c) => areColorsTooClose(c, candidate)),
          ) ?? NEON_SEAT_PALETTE[idx % NEON_SEAT_PALETTE.length]
        : preferred;
      assigned.push(chosen);
      map.set(p.id, chosen);
    });
    return map;
  }, [state.players]);

  const playerAvatarMap = useMemo(() => {
    const map = new Map<string, string>();
    state.players.forEach((p) => {
      map.set(p.id, getAvatarById(p.avatarId).emoji);
    });
    return map;
  }, [state.players]);

  const claimedTotal = useMemo(
    () => state.boxes.reduce((acc, b) => acc + (b ? 1 : 0), 0),
    [state.boxes],
  );

  const newlyClaimedSet = useMemo(() => {
    const s = new Set<string>();
    if (state.lastMove) {
      for (const cell of state.lastMove.claimedBoxes) {
        s.add(`${cell.row},${cell.col}`);
      }
    }
    return s;
  }, [state.lastMove]);

  const bonusTurnActive =
    state.phase === 'playing' &&
    Boolean(state.lastMove && state.lastMove.claimedBoxes.length > 0);

  useEffect(() => {
    setHintEdge(null);
  }, [state.turnCount, state.phase, isMyTurn]);

  useEffect(() => {
    if (!hintEdge) return;
    const t = window.setTimeout(() => setHintEdge(null), 3500);
    return () => window.clearTimeout(t);
  }, [hintEdge]);

  useEffect(() => {
    if (!calloutRibbon) return;
    const t = window.setTimeout(() => setCalloutRibbon(null), 1400);
    return () => window.clearTimeout(t);
  }, [calloutRibbon]);

  useEffect(() => {
    if (state.turnCount > prevTurnCountRef.current) {
      if (state.lastMove && state.lastMove.claimedBoxes.length > 0) {
        soundManager.playCorrect();
        const n = state.lastMove.claimedBoxes.length;
        setCalloutRibbon({
          key: state.turnCount,
          text: n >= 2 ? `🔥 COMBO +${n} Ô!` : '✨ CHIẾM Ô! +1 LƯỢT!',
          isCombo: n >= 2,
        });
      } else {
        soundManager.playStone();
      }
    }
    prevTurnCountRef.current = state.turnCount;
  }, [state.turnCount, state.lastMove]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      if (state.winnerId) {
        confetti({
          particleCount: 85,
          spread: 70,
          origin: { y: 0.55 },
          colors: ['#FB7185', '#38BDF8', '#F59E0B', '#F472B6'],
        });
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId]);

  useEffect(() => {
    const latest = snapshot.recentReactions[snapshot.recentReactions.length - 1];
    if (!latest || latest.id === lastReactionIdRef.current) return;
    lastReactionIdRef.current = latest.id;
    soundManager.playReaction();
    const item = { ...latest, leftPct: 18 + Math.random() * 64 };
    setFloatingReactions((prev) => [...prev.slice(-6), item]);
    const timer = window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== latest.id));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  useEffect(() => {
    if (snapshot.chat.length > prevChatCountRef.current && !showChat) {
      setUnreadChat((n) => n + (snapshot.chat.length - prevChatCountRef.current));
    }
    prevChatCountRef.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChat]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  };

  const handleCopyInvite = () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    void navigator.clipboard?.writeText(url);
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  };

  const dispatchAction = async (action: DotsBoxesAction) => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const res = await onAction(action);
      if (!res.ok && res.error) {
        setActionError(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRequestHint = () => {
    if (!isMyTurn || isGameOver || busy) return;
    const botState: DotsBoxesState = {
      ...state,
      players: state.players.map((p, idx) => ({
        ...p,
        isBot: idx === state.currentPlayerIndex,
      })),
    };
    const rec = getNextDotsBoxesBotAction(botState);
    if (!rec || rec.type !== 'draw_edge') {
      setActionError('Không tìm thấy cạnh gợi ý.');
      soundManager.playAlert();
      return;
    }

    // Count how many boxes this suggested edge immediately completes
    const adjBoxes: Array<[number, number]> = [];
    if (rec.orientation === 'h') {
      if (rec.row > 0) adjBoxes.push([rec.row - 1, rec.col]);
      if (rec.row < rows) adjBoxes.push([rec.row, rec.col]);
    } else {
      if (rec.col > 0) adjBoxes.push([rec.row, rec.col - 1]);
      if (rec.col < cols) adjBoxes.push([rec.row, rec.col]);
    }
    let completes = 0;
    for (const [br, bc] of adjBoxes) {
      let sides = 0;
      if (state.hEdges[br * cols + bc] !== null) sides++;
      if (state.hEdges[(br + 1) * cols + bc] !== null) sides++;
      if (state.vEdges[br * (cols + 1) + bc] !== null) sides++;
      if (state.vEdges[br * (cols + 1) + bc + 1] !== null) sides++;
      if (sides === 3) completes++;
    }

    const label =
      completes >= 2
        ? `💡 Gợi ý nối: Khép đôi +${completes} ô ngay!`
        : completes === 1
          ? '💡 Gợi ý nối: Chốt +1 ô & giữ lượt!'
          : `💡 Gợi ý nối: Cạnh ${rec.orientation === 'h' ? 'ngang' : 'dọc'} an toàn!`;

    setHintEdge({
      orientation: rec.orientation,
      row: rec.row,
      col: rec.col,
      label,
    });
    soundManager.playStone();
  };

  const handleEdgeClick = (orientation: DotsBoxesOrientation, r: number, c: number) => {
    if (!isMyTurn || busy) return;
    const owner =
      orientation === 'h'
        ? state.hEdges[r * cols + c]
        : state.vEdges[r * (cols + 1) + c];
    if (owner) return;

    setHintEdge(null);
    void dispatchAction({
      type: 'draw_edge',
      playerId: actingPlayerId,
      orientation,
      row: r,
      col: c,
    });
  };

  const handleSendChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const activeColor = playerColorMap.get(currentPlayer?.id ?? '') ?? '#FB7185';
  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId)
    : null;

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={isGameOver && Boolean(state.winnerId)}
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => (isHost ? void onBackToLobby() : onLeave())}
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold transition cursor-pointer"
            title={isHost ? 'Về sảnh phòng' : 'Rời phòng'}
          >
            {isHost ? <ArrowLeft className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isHost ? 'Sảnh' : 'Thoát'}</span>
          </button>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-pink-500/25 border border-pink-300/35">
            <span className="text-sm leading-none">🟦</span>
            <span className="text-[11px] sm:text-xs font-black tracking-tight truncate max-w-[120px] sm:max-w-[170px]">
              Nối Ô Chiếm Đất
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[10px] font-bold transition cursor-pointer"
            >
              {copiedInvite ? (
                <Check className="w-3 h-3 text-emerald-300" />
              ) : (
                <Link2 className="w-3 h-3 text-amber-200" />
              )}
              <span className="hidden md:inline font-mono">#{snapshot.roomCode}</span>
            </button>
          )}
        </>
      }
      centerSlot={
        <div
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1.5 truncate ${
            bonusTurnActive
              ? 'bg-amber-400/90 border-white text-slate-950 animate-pulse'
              : isGameOver
                ? 'bg-pink-500/90 border-pink-200 text-white'
                : 'bg-slate-950/60 border-white/20 text-pink-100'
          }`}
        >
          {bonusTurnActive && <Zap className="w-3.5 h-3.5 shrink-0" />}
          <span>
            {isGameOver
              ? winnerPlayer
                ? `👑 ${winnerPlayer.name} làm chủ lãnh thổ!`
                : '🤝 Chia đều lãnh thổ (Hòa)!'
              : bonusTurnActive
                ? `CHIẾM ${state.lastMove?.claimedBoxes.length} Ô! ${currentPlayer?.name} đi tiếp!`
                : isMyTurn
                  ? `✨ Lượt của ${currentPlayer?.name} · Chạm để nối cạnh`
                  : `⏳ Chờ ${currentPlayer?.name}...`}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => {
              setShowChat((v) => !v);
              setUnreadChat(0);
            }}
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 text-rose-300" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-200" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 hidden sm:flex items-center justify-center transition cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
          </button>
        </>
      }
    >
      <div className="flex-1 min-h-0 flex flex-row gap-2 [@media(min-height:520px)]:gap-3 px-2 py-1.5 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* LEFT/CENTER: Glowing Interactive Dots & Boxes Territory SVG */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="flex-1 min-w-0 h-full flex items-center justify-center relative overflow-hidden"
        >
          <div
            style={{ aspectRatio: `${vbW} / ${vbH}` }}
            className="h-full max-h-full max-w-full rounded-2xl glass-panel-dark bg-slate-950/80 border border-white/15 shadow-[0_14px_40px_rgba(15,23,42,0.5)] p-1.5 [@media(min-height:520px)]:p-3 flex items-center justify-center"
          >
            <svg
              viewBox={`0 0 ${vbW} ${vbH}`}
              className="w-full h-full select-none"
              role="img"
              aria-label={`Bàn Nối Ô Chiếm Đất ${cols}x${rows}`}
            >
              <defs>
                <filter
                  id="dbEdgeGlow"
                  filterUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width={vbW}
                  height={vbH}
                >
                  <feGaussianBlur stdDeviation="2.8" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* 1. Territory Boxes */}
              {Array.from({ length: rows }).map((_, r) =>
                Array.from({ length: cols }).map((__, c) => {
                  const ownerId = state.boxes[r * cols + c];
                  const bx = PAD + c * STEP;
                  const by = PAD + r * STEP;
                  const isNewlyClaimed = newlyClaimedSet.has(`${r},${c}`);
                  const fillCol = ownerId ? playerColorMap.get(ownerId) ?? '#FB7185' : null;
                  const emoji = ownerId ? playerAvatarMap.get(ownerId) ?? '💖' : null;

                  return (
                    <g
                      key={isNewlyClaimed ? `box-${r}-${c}-pop-${state.turnCount}` : `box-${r}-${c}`}
                      className={isNewlyClaimed ? 'anim-tile-pop' : undefined}
                      style={
                        isNewlyClaimed
                          ? { transformBox: 'fill-box', transformOrigin: 'center' }
                          : undefined
                      }
                    >
                      <rect
                        x={bx + 7}
                        y={by + 7}
                        width={STEP - 14}
                        height={STEP - 14}
                        rx={12}
                        fill={fillCol ?? 'rgba(255,255,255,0.03)'}
                        fillOpacity={ownerId ? (isNewlyClaimed ? 0.48 : 0.28) : 1}
                        stroke={
                          isNewlyClaimed
                            ? '#FDE047'
                            : fillCol ?? 'rgba(255,255,255,0.06)'
                        }
                        strokeWidth={isNewlyClaimed ? 3 : ownerId ? 1.5 : 1}
                      />
                      {emoji && (
                        <text
                          x={bx + STEP / 2}
                          y={by + STEP / 2 + 10}
                          textAnchor="middle"
                          fontSize="30"
                        >
                          {emoji}
                        </text>
                      )}
                    </g>
                  );
                }),
              )}

              {/* 2. Horizontal Edges */}
              {Array.from({ length: rows + 1 }).map((_, r) =>
                Array.from({ length: cols }).map((__, c) => {
                  const edgeKey = `h-${r}-${c}`;
                  const ownerId = state.hEdges[r * cols + c];
                  const x1 = PAD + c * STEP;
                  const y1 = PAD + r * STEP;
                  const x2 = x1 + STEP;
                  const isLast =
                    state.lastMove?.orientation === 'h' &&
                    state.lastMove.row === r &&
                    state.lastMove.col === c;
                  const isHint =
                    !ownerId &&
                    hintEdge?.orientation === 'h' &&
                    hintEdge.row === r &&
                    hintEdge.col === c;
                  const isHovered = !ownerId && isMyTurn && hoveredEdge === edgeKey;
                  const color = ownerId
                    ? playerColorMap.get(ownerId) ?? '#FB7185'
                    : activeColor;

                  return (
                    <g
                      key={edgeKey}
                      onClick={() => handleEdgeClick('h', r, c)}
                      onPointerEnter={() => setHoveredEdge(edgeKey)}
                      onPointerLeave={() => setHoveredEdge((prev) => (prev === edgeKey ? null : prev))}
                      className={!ownerId && isMyTurn ? 'cursor-pointer' : ''}
                    >
                      {/* Generous invisible touch hit box */}
                      <rect
                        x={x1 + 10}
                        y={y1 - 15}
                        width={STEP - 20}
                        height={30}
                        fill="transparent"
                      />
                      {/* Base guide slot or drawn glowing edge */}
                      {ownerId ? (
                        <>
                          {isLast && (
                            <line
                              key={`h-rip-${state.turnCount}`}
                              x1={x1 + 8}
                              y1={y1}
                              x2={x2 - 8}
                              y2={y1}
                              stroke="#FEF08A"
                              strokeWidth={14}
                              strokeOpacity={0.55}
                              strokeLinecap="round"
                              className="anim-cell-ripple"
                              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                            />
                          )}
                          <line
                            x1={x1 + 9}
                            y1={y1}
                            x2={x2 - 9}
                            y2={y1}
                            stroke={color}
                            strokeWidth={9}
                            strokeLinecap="round"
                            filter="url(#dbEdgeGlow)"
                          />
                          {isLast && (
                            <line
                              x1={x1 + 12}
                              y1={y1}
                              x2={x2 - 12}
                              y2={y1}
                              stroke="#FEF08A"
                              strokeWidth={3.2}
                              strokeLinecap="round"
                            />
                          )}
                        </>
                      ) : isHint ? (
                        <>
                          <line
                            x1={x1 + 9}
                            y1={y1}
                            x2={x2 - 9}
                            y2={y1}
                            stroke="#34D399"
                            strokeWidth={13}
                            strokeOpacity={0.45}
                            strokeLinecap="round"
                            className="animate-pulse"
                          />
                          <line
                            x1={x1 + 10}
                            y1={y1}
                            x2={x2 - 10}
                            y2={y1}
                            stroke="#6EE7B7"
                            strokeWidth={7.5}
                            strokeLinecap="round"
                            filter="url(#dbEdgeGlow)"
                          />
                        </>
                      ) : (
                        <line
                          x1={x1 + 12}
                          y1={y1}
                          x2={x2 - 12}
                          y2={y1}
                          stroke={isHovered ? color : 'rgba(255,255,255,0.22)'}
                          strokeWidth={isHovered ? 8 : 3.5}
                          strokeDasharray={isHovered ? undefined : '6 7'}
                          strokeLinecap="round"
                          strokeOpacity={isHovered ? 0.85 : 1}
                        />
                      )}
                    </g>
                  );
                }),
              )}

              {/* 3. Vertical Edges */}
              {Array.from({ length: rows }).map((_, r) =>
                Array.from({ length: cols + 1 }).map((__, c) => {
                  const edgeKey = `v-${r}-${c}`;
                  const ownerId = state.vEdges[r * (cols + 1) + c];
                  const x1 = PAD + c * STEP;
                  const y1 = PAD + r * STEP;
                  const y2 = y1 + STEP;
                  const isLast =
                    state.lastMove?.orientation === 'v' &&
                    state.lastMove.row === r &&
                    state.lastMove.col === c;
                  const isHint =
                    !ownerId &&
                    hintEdge?.orientation === 'v' &&
                    hintEdge.row === r &&
                    hintEdge.col === c;
                  const isHovered = !ownerId && isMyTurn && hoveredEdge === edgeKey;
                  const color = ownerId
                    ? playerColorMap.get(ownerId) ?? '#FB7185'
                    : activeColor;

                  return (
                    <g
                      key={edgeKey}
                      onClick={() => handleEdgeClick('v', r, c)}
                      onPointerEnter={() => setHoveredEdge(edgeKey)}
                      onPointerLeave={() => setHoveredEdge((prev) => (prev === edgeKey ? null : prev))}
                      className={!ownerId && isMyTurn ? 'cursor-pointer' : ''}
                    >
                      {/* Generous invisible touch hit box */}
                      <rect
                        x={x1 - 15}
                        y={y1 + 10}
                        width={30}
                        height={STEP - 20}
                        fill="transparent"
                      />
                      {ownerId ? (
                        <>
                          {isLast && (
                            <line
                              key={`v-rip-${state.turnCount}`}
                              x1={x1}
                              y1={y1 + 8}
                              x2={x1}
                              y2={y2 - 8}
                              stroke="#FEF08A"
                              strokeWidth={14}
                              strokeOpacity={0.55}
                              strokeLinecap="round"
                              className="anim-cell-ripple"
                              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                            />
                          )}
                          <line
                            x1={x1}
                            y1={y1 + 9}
                            x2={x1}
                            y2={y2 - 9}
                            stroke={color}
                            strokeWidth={9}
                            strokeLinecap="round"
                            filter="url(#dbEdgeGlow)"
                          />
                          {isLast && (
                            <line
                              x1={x1}
                              y1={y1 + 12}
                              x2={x1}
                              y2={y2 - 12}
                              stroke="#FEF08A"
                              strokeWidth={3.2}
                              strokeLinecap="round"
                            />
                          )}
                        </>
                      ) : isHint ? (
                        <>
                          <line
                            x1={x1}
                            y1={y1 + 9}
                            x2={x1}
                            y2={y2 - 9}
                            stroke="#34D399"
                            strokeWidth={13}
                            strokeOpacity={0.45}
                            strokeLinecap="round"
                            className="animate-pulse"
                          />
                          <line
                            x1={x1}
                            y1={y1 + 10}
                            x2={x1}
                            y2={y2 - 10}
                            stroke="#6EE7B7"
                            strokeWidth={7.5}
                            strokeLinecap="round"
                            filter="url(#dbEdgeGlow)"
                          />
                        </>
                      ) : (
                        <line
                          x1={x1}
                          y1={y1 + 12}
                          x2={x1}
                          y2={y2 - 12}
                          stroke={isHovered ? color : 'rgba(255,255,255,0.22)'}
                          strokeWidth={isHovered ? 8 : 3.5}
                          strokeDasharray={isHovered ? undefined : '6 7'}
                          strokeLinecap="round"
                          strokeOpacity={isHovered ? 0.85 : 1}
                        />
                      )}
                    </g>
                  );
                }),
              )}

              {/* 4. Glossy Pearl Corner Dots */}
              {Array.from({ length: rows + 1 }).map((_, r) =>
                Array.from({ length: cols + 1 }).map((__, c) => {
                  const cx = PAD + c * STEP;
                  const cy = PAD + r * STEP;
                  return (
                    <g key={`dot-${r}-${c}`} className="pointer-events-none">
                      <circle cx={cx} cy={cy + 2} r={8.5} fill="rgba(0,0,0,0.35)" />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={8}
                        fill="#FFF7FA"
                        stroke="#F9A8D4"
                        strokeWidth="2"
                      />
                      <circle cx={cx - 2.3} cy={cy - 2.3} r={2.3} fill="#FFFFFF" />
                    </g>
                  );
                }),
              )}
            </svg>
          </div>

          {/* 1.4s Box Capture Callout Ribbon (zero backdrop-blur) */}
          {calloutRibbon && !isGameOver && (
            <div
              key={`db-callout-${calloutRibbon.key}`}
              className={`pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-full text-xs font-black shadow-xl border anim-tile-pop whitespace-nowrap ${
                calloutRibbon.isCombo
                  ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 border-amber-200 text-white'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-500 border-emerald-200 text-white'
              }`}
            >
              {calloutRibbon.text}
            </div>
          )}

          {/* Edge Hint Toast (zero backdrop-blur) */}
          {hintEdge && !isGameOver && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-emerald-950/95 border border-emerald-400/75 text-emerald-100 text-[11px] font-extrabold shadow-lg whitespace-nowrap">
              {hintEdge.label}
            </div>
          )}

          {/* Floating Reactions */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%` }}
                className="absolute bottom-6 flex flex-col items-center animate-bounce"
              >
                <span className="text-3xl drop-shadow-lg">{r.emoji}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-slate-950/75 text-[9px] font-bold text-white">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* Terminal Winner Overlay (centered over board, clear of bottom-right Dare Wheel!) */}
          {isGameOver && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-3">
              <div className="glass-panel-dark bg-slate-950/88 rounded-2xl p-4 [@media(min-height:520px)]:p-5 max-w-xs w-full text-center border border-pink-300/55 shadow-2xl space-y-2.5 animate-pop-in">
                <div className="text-3xl leading-none">{winnerPlayer ? '👑' : '🤝'}</div>
                <div className="text-base [@media(min-height:520px)]:text-lg font-black text-amber-200">
                  {winnerPlayer ? `${winnerPlayer.name} chiến thắng!` : 'Hòa lãnh thổ!'}
                </div>
                <p className="text-xs text-white/85 font-semibold leading-snug">
                  {state.winReason ?? state.lastEvent}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void dispatchAction({ type: 'next_round', playerId: actingPlayerId })}
                    className="arcade-btn-3d px-3.5 py-2 rounded-xl bg-gradient-to-r from-pink-400 to-rose-500 text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Ván mới
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void dispatchAction({ type: 'reset_game', playerId: actingPlayerId })}
                    className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Đặt lại
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT HUD RAIL */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Thao Tác"
          className={`w-[205px] sm:w-[235px] [@media(min-height:520px)]:w-[270px] shrink-0 h-full flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2 min-h-0 ${
            isGameOver ? 'pb-11' : ''
          }`}
        >
          {/* Player Territory Cards */}
          <div className="flex flex-col gap-1.5 shrink-0">
            {state.players.map((p, idx) => {
              const color = playerColorMap.get(p.id) ?? NEON_SEAT_PALETTE[idx % NEON_SEAT_PALETTE.length];
              const emoji = playerAvatarMap.get(p.id) ?? '💖';
              const boxes = state.boxCounts[p.id] ?? 0;
              const pct = Math.round((boxes / Math.max(1, totalBoxes)) * 100);
              const active = state.phase === 'playing' && currentPlayer?.id === p.id;
              return (
                <div
                  key={p.id}
                  style={{
                    borderColor: active ? color : 'rgba(255,255,255,0.16)',
                  }}
                  className={`rounded-xl px-2.5 py-1.5 border-2 transition ${
                    active ? 'bg-white/15 shadow-lg' : 'bg-slate-950/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        style={{ backgroundColor: color }}
                        className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-white/50"
                      />
                      <span className="text-sm leading-none shrink-0">{emoji}</span>
                      <span className="text-[11px] font-extrabold truncate">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-black text-white">{boxes} ô</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-black text-amber-200">
                        🏆 {state.scores[p.id] ?? 0}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      style={{ width: `${pct}%`, backgroundColor: color }}
                      className="h-full rounded-full transition-all duration-300"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Match Progress & Event Log */}
          <div className="flex-1 min-h-0 rounded-xl bg-slate-950/50 border border-white/15 p-2 flex flex-col gap-1 overflow-hidden">
            <div className="flex items-center justify-between text-[10px] font-black text-pink-200 uppercase tracking-wider">
              <span>Ván #{state.roundNumber}</span>
              <span>
                {claimedTotal}/{totalBoxes} ô
              </span>
            </div>
            <div className="text-[11px] text-white/90 font-semibold leading-snug line-clamp-3">
              {actionError ?? state.lastEvent}
            </div>
          </div>

          {/* On-Demand Edge Hint */}
          {isMyTurn && !isGameOver && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRequestHint}
              className="shrink-0 w-full h-7 px-2.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/65 text-emerald-100 font-black text-[11px] inline-flex items-center justify-center gap-1 active:scale-95 transition disabled:opacity-45 cursor-pointer"
            >
              <span>💡 Gợi ý nối</span>
            </button>
          )}

          {/* Quick Reactions */}
          <div className="flex items-center justify-between gap-1 px-1.5 py-1 rounded-xl bg-slate-950/45 border border-white/10">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="flex-1 h-6 rounded-lg hover:bg-white/15 text-sm leading-none flex items-center justify-center transition active:scale-90 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Bottom Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void dispatchAction({ type: 'next_round', playerId: actingPlayerId })}
              className="arcade-btn-3d flex-1 py-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-rose-500 text-white font-black text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ván mới
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void dispatchAction({ type: 'reset_game', playerId: actingPlayerId })}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs cursor-pointer"
              title="Đặt lại tỉ số"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div className="absolute top-9 right-0 bottom-0 w-72 max-w-[85vw] z-40 bg-slate-950/92 backdrop-blur-xl border-l border-white/15 flex flex-col p-3 gap-2 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-pink-200">💬 Trò chuyện cặp đôi</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {REACTION_EMOJIS.slice(0, 8).map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-sm cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
            {snapshot.chat.length === 0 ? (
              <div className="text-[11px] text-white/50 text-center py-4">
                Chưa có tin nhắn nào.
              </div>
            ) : (
              snapshot.chat.map((msg) => (
                <div key={msg.id} className="rounded-lg bg-white/10 px-2 py-1 text-[11px]">
                  <span className="font-black text-pink-200">{msg.senderName}: </span>
                  <span className="text-white/90">{msg.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendChatSubmit} className="flex gap-1.5">
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn tin..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-pink-300"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-pink-400 text-slate-950 font-black cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="glass-panel-dark bg-slate-950/90 rounded-2xl max-w-md w-full p-4 border border-pink-300/40 space-y-2.5 text-xs text-white/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-pink-200">🟦 Luật Nối Ô Chiếm Đất</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
              <li>Mỗi lượt, chạm vào khoảng trống giữa 2 chấm liền kề để nối 1 đoạn thẳng.</li>
              <li>Hoàn thành cạnh thứ 4 của 1 ô vuông (hoặc 2 ô cùng lúc!) sẽ <b>chiếm trọn ô đó</b> bằng màu & avatar của bạn, đồng thời được <b>thưởng thêm 1 lượt đi liên tiếp</b>!</li>
              <li>Mẹo chiến thuật: Tránh vẽ cạnh thứ 3 của một ô nếu không muốn tặng chuỗi ô dài cho đối thủ.</li>
              <li>Khi toàn bộ {totalBoxes} ô được phủ kín, ai chiếm nhiều ô nhất sẽ chiến thắng!</li>
            </ul>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
