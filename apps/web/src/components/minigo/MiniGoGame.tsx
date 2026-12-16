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
  MINIGO_HOSHI_INDICES,
  computeMiniGoAreaScore,
  findBestMiniGoMove,
  formatMiniGoCoord,
  type MiniGoAction,
  type MiniGoSide,
  type MiniGoState,
} from '../../../../../packages/shared/src/games/minigo/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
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

export interface MiniGoGameProps {
  snapshot: RoomSnapshot;
  state: MiniGoState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MiniGoAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const SVG_SIZE = 420;
const BOARD_PAD = 34;
const CELL_STEP = 44; // 8 intervals * 44 = 352; 34 + 352 + 34 = 420 -> exact symmetric margin!
const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J'] as const;
const HOSHI_SET = new Set<number>(MINIGO_HOSHI_INDICES);

export function MiniGoGame({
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
}: MiniGoGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const blackPlayer = state.players[0];
  const whitePlayer = state.players[1] ?? state.players[0];
  const activePlayer = state.players[state.currentPlayerIndex] ?? state.players[0];

  const isTwoHumanLocal =
    mode === 'local' && state.players.every((p) => !p.isBot);

  const isMyInteractiveTurn = useMemo(() => {
    if (state.phase !== 'playing') return false;
    if (!activePlayer || activePlayer.isBot) return false;
    if (isTwoHumanLocal) return true;
    return activePlayer.id === myPlayer?.id;
  }, [state.phase, activePlayer, isTwoHumanLocal, myPlayer?.id]);

  // Transient UI states (zero render-time AI)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hintIndex, setHintIndex] = useState<number | null>(null);
  const [hintPassPulse, setHintPassPulse] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'emerald' | 'amber' | 'rose' } | null>(
    null
  );
  const [callout, setCallout] = useState<{ text: string; tone: 'gold' | 'rose' } | null>(null);
  const [inspectTerritory, setInspectTerritory] = useState(false);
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

  // Live area estimate for progress bar & Game Over territory map (fast O(81) flood-fill, zero AI)
  const liveScoring = useMemo(
    () =>
      state.finalScoring ??
      computeMiniGoAreaScore(state.board, state.komi, state.size),
    [state.finalScoring, state.board, state.komi, state.size]
  );

  // React to state events cleanly (captures, pass, move audio, clear hint)
  const prevSeqRef = useRef(state.lastEventSeq);
  useEffect(() => {
    if (state.lastEventSeq !== prevSeqRef.current) {
      prevSeqRef.current = state.lastEventSeq;
      setHintIndex(null);
      setHintPassPulse(false);
      setHoveredIdx(null);

      if (state.lastCapturedIndices.length > 0) {
        soundManager.playBigHit();
        setCallout({
          text: `💥 BẮT +${state.lastCapturedIndices.length} QUÂN!`,
          tone: 'rose',
        });
      } else if (state.lastMoveType === 'pass' && state.phase === 'playing') {
        soundManager.playAlert();
        setCallout({ text: '⏭️ BỎ LƯỢT!', tone: 'gold' });
      } else if (state.lastMoveType === 'place') {
        soundManager.playStone();
      }
    }
  }, [state.lastEventSeq, state.lastCapturedIndices.length, state.lastMoveType, state.phase]);

  // Reset territory inspection mode whenever a new round starts
  const prevPhaseRef = useRef(state.phase);
  useEffect(() => {
    if (state.phase === 'playing') {
      setInspectTerritory(false);
    }
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      if (state.winnerId === myPlayer?.id || isTwoHumanLocal) {
        soundManager.playWin();
        confetti({ particleCount: 95, spread: 74, origin: { y: 0.56 } });
      } else {
        soundManager.playAlert();
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayer?.id, isTwoHumanLocal]);

  // Auto-dismiss callout & toast
  useEffect(() => {
    if (!callout) return;
    const t = window.setTimeout(() => setCallout(null), 1400);
    return () => window.clearTimeout(t);
  }, [callout]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (hintIndex === null && !hintPassPulse) return;
    const t = window.setTimeout(() => {
      setHintIndex(null);
      setHintPassPulse(false);
    }, 4500);
    return () => window.clearTimeout(t);
  }, [hintIndex, hintPassPulse]);

  // Floating couple reactions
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

  const handlePlaceStone = useCallback(
    async (index: number) => {
      const cur = stateRef.current;
      if (cur.phase !== 'playing' || busy) return;
      const actor = cur.players[cur.currentPlayerIndex];
      if (!actor || actor.isBot) return;
      if (!isTwoHumanLocal && actor.id !== myPlayer?.id) return;
      if (cur.board[index] !== null) return;

      setHintIndex(null);
      setHintPassPulse(false);
      setBusy(true);
      try {
        const res = await onActionRef.current({
          type: 'PLACE_STONE',
          playerId: actor.id,
          index,
        });
        if (!res.ok && res.error) {
          soundManager.playAlert();
          setToast({ text: `⚠️ ${res.error}`, tone: 'rose' });
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, isTwoHumanLocal, myPlayer?.id]
  );

  const handlePassTurn = useCallback(async () => {
    const cur = stateRef.current;
    if (cur.phase !== 'playing' || busy) return;
    const actor = cur.players[cur.currentPlayerIndex];
    if (!actor || actor.isBot) return;
    if (!isTwoHumanLocal && actor.id !== myPlayer?.id) return;

    setHintIndex(null);
    setHintPassPulse(false);
    setBusy(true);
    try {
      await onActionRef.current({
        type: 'PASS',
        playerId: actor.id,
      });
    } finally {
      setBusy(false);
    }
  }, [busy, isTwoHumanLocal, myPlayer?.id]);

  const handleResign = useCallback(async () => {
    const cur = stateRef.current;
    if (cur.phase !== 'playing' || busy) return;
    const actor = isTwoHumanLocal
      ? cur.players[cur.currentPlayerIndex]
      : myPlayer ?? cur.players[0];
    if (!actor) return;

    setBusy(true);
    try {
      await onActionRef.current({
        type: 'RESIGN',
        playerId: actor.id,
      });
    } finally {
      setBusy(false);
    }
  }, [busy, isTwoHumanLocal, myPlayer]);

  // On-demand 💡 Gợi ý button (strictly computed on tap — zero render-time AI!)
  const handleRequestHint = useCallback(() => {
    const cur = stateRef.current;
    if (cur.phase !== 'playing') return;
    const actor = cur.players[cur.currentPlayerIndex];
    if (!actor || actor.isBot) return;
    if (!isTwoHumanLocal && actor.id !== myPlayer?.id) return;

    const suggestion = findBestMiniGoMove(cur);
    soundManager.playBigHit();
    if (suggestion.type === 'PASS') {
      setHintIndex(null);
      setHintPassPulse(true);
      setToast({ text: `💡 Gợi ý: ${suggestion.reason}`, tone: 'emerald' });
    } else {
      setHintPassPulse(false);
      setHintIndex(suggestion.index);
      setToast({ text: `💡 Gợi ý: ${suggestion.reason}`, tone: 'emerald' });
    }
  }, [isTwoHumanLocal, myPlayer?.id]);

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

  const blackAvatar = getAvatarById(blackPlayer?.avatarId ?? 'peach');
  const whiteAvatar = getAvatarById(whitePlayer?.avatarId ?? 'bunny');
  const winnerPlayer = state.players.find((p) => p.id === state.winnerId);

  const totalAreaSum = Math.max(1, liveScoring.blackTotal + liveScoring.whiteTotal);
  const blackBarPct = Math.round((liveScoring.blackTotal / totalAreaSum) * 100);
  const activeSide: MiniGoSide = state.currentPlayerIndex;

  return (
    <GameChromeV3
      preset="wood_royal"
      celebrate={
        state.phase === 'game_over' &&
        (state.winnerId === myPlayer?.id || isTwoHumanLocal)
      }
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
          <span className="text-sm">⚫</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-amber-100 truncate">
            Cờ Vây Mini 9×9
          </span>
          <span className="rounded-full bg-amber-500/30 border border-amber-300/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 shrink-0 tabular-nums">
            Ván {state.roundNumber} · Nước {state.moveCount}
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
        {/* LEFT / CENTER: Warm Kaya-Wood 9x9 SVG Goban */}
        <section
          data-ui-slot="board"
          data-ui-label="Bàn Cờ Vây 9x9"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center rounded-2xl bg-[#271107]/92 border border-amber-300/35 p-1.5 sm:p-2.5 overflow-hidden"
        >
          {/* 1.4s Capture / Pass Callout Ribbon */}
          {callout && (
            <div className="pointer-events-none absolute top-2 inset-x-0 z-20 flex justify-center px-2">
              <div
                className={`rounded-full border-2 px-3.5 py-1 text-xs font-black tracking-wide shadow-xl ${
                  callout.tone === 'rose'
                    ? 'bg-rose-950/95 border-rose-300 text-rose-100'
                    : 'bg-amber-950/95 border-amber-300 text-amber-100'
                }`}
              >
                {callout.text}
              </div>
            </div>
          )}

          {/* On-demand Hint / Rule Error Toast */}
          {!callout && toast && (
            <div className="pointer-events-none absolute top-2 inset-x-0 z-20 flex justify-center px-2">
              <div
                className={`rounded-full border px-3 py-1 text-[11px] font-black shadow-lg ${
                  toast.tone === 'rose'
                    ? 'bg-rose-950/95 border-rose-300/85 text-rose-100'
                    : toast.tone === 'amber'
                      ? 'bg-amber-950/95 border-amber-300/85 text-amber-100'
                      : 'bg-emerald-950/95 border-emerald-300/85 text-emerald-100'
                }`}
              >
                {toast.text}
              </div>
            </div>
          )}

          {/* Square Kaya-Wood 9x9 Goban SVG */}
          <div className="h-full max-h-full max-w-full aspect-square flex items-center justify-center">
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              className="w-full h-full rounded-2xl shadow-2xl border-2 border-[#6B3715] select-none touch-manipulation"
              role="grid"
              aria-label="Bàn Cờ Vây Mini 9×9"
            >
              <defs>
                <linearGradient id="kayaWoodBg" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ECC57E" />
                  <stop offset="52%" stopColor="#DAA85A" />
                  <stop offset="100%" stopColor="#C48D3E" />
                </linearGradient>
                <radialGradient id="goBlackStone" cx="34%" cy="30%" r="68%">
                  <stop offset="0%" stopColor="#52525B" />
                  <stop offset="45%" stopColor="#1E1E24" />
                  <stop offset="100%" stopColor="#09090B" />
                </radialGradient>
                <radialGradient id="goWhiteStone" cx="34%" cy="30%" r="68%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="68%" stopColor="#F1F5F9" />
                  <stop offset="100%" stopColor="#CBD5E1" />
                </radialGradient>
              </defs>

              {/* Kaya wood surface */}
              <rect x="0" y="0" width={SVG_SIZE} height={SVG_SIZE} rx="14" fill="url(#kayaWoodBg)" />

              {/* Subtle horizontal wood grain accent lines */}
              {[52, 118, 184, 250, 316, 372].map((gy) => (
                <line
                  key={gy}
                  x1="6"
                  y1={gy}
                  x2={SVG_SIZE - 6}
                  y2={gy}
                  stroke="#9C6523"
                  strokeOpacity="0.14"
                  strokeWidth="1.5"
                />
              ))}

              {/* 9x9 Grid Lines */}
              {Array.from({ length: 9 }, (_, i) => {
                const pos = BOARD_PAD + i * CELL_STEP;
                const end = BOARD_PAD + 8 * CELL_STEP;
                return (
                  <g key={`grid-${i}`}>
                    <line
                      x1={BOARD_PAD}
                      y1={pos}
                      x2={end}
                      y2={pos}
                      stroke="#43240C"
                      strokeWidth={i === 0 || i === 8 ? 2 : 1.35}
                    />
                    <line
                      x1={pos}
                      y1={BOARD_PAD}
                      x2={pos}
                      y2={end}
                      stroke="#43240C"
                      strokeWidth={i === 0 || i === 8 ? 2 : 1.35}
                    />
                  </g>
                );
              })}

              {/* Edge coordinate labels (A-J, 1-9) comfortably inside viewBox */}
              {COL_LABELS.map((letter, col) => {
                const x = BOARD_PAD + col * CELL_STEP;
                return (
                  <g key={`col-${letter}`}>
                    <text
                      x={x}
                      y={18}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="800"
                      fill="#5A3010"
                    >
                      {letter}
                    </text>
                    <text
                      x={x}
                      y={SVG_SIZE - 9}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="800"
                      fill="#5A3010"
                    >
                      {letter}
                    </text>
                  </g>
                );
              })}
              {Array.from({ length: 9 }, (_, row) => {
                const y = BOARD_PAD + row * CELL_STEP + 3.5;
                const num = 9 - row;
                return (
                  <g key={`row-${num}`}>
                    <text
                      x={14}
                      y={y}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="800"
                      fill="#5A3010"
                    >
                      {num}
                    </text>
                    <text
                      x={SVG_SIZE - 14}
                      y={y}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="800"
                      fill="#5A3010"
                    >
                      {num}
                    </text>
                  </g>
                );
              })}

              {/* 5 Hoshi Star Points */}
              {MINIGO_HOSHI_INDICES.map((hIdx) => {
                const r = Math.floor(hIdx / 9);
                const c = hIdx % 9;
                return (
                  <circle
                    key={`hoshi-${hIdx}`}
                    cx={BOARD_PAD + c * CELL_STEP}
                    cy={BOARD_PAD + r * CELL_STEP}
                    r={4}
                    fill="#3B1E08"
                  />
                );
              })}

              {/* Interactive Intersections, Territory Markers, Stones & Hint Glow */}
              {state.board.map((stone, idx) => {
                const r = Math.floor(idx / 9);
                const c = idx % 9;
                const cx = BOARD_PAD + c * CELL_STEP;
                const cy = BOARD_PAD + r * CELL_STEP;
                const isLast = state.lastMoveIndex === idx;
                const isHinted = hintIndex === idx;
                const isHovered = hoveredIdx === idx && stone === null && isMyInteractiveTurn;
                const territoryOwner =
                  state.phase === 'game_over' && state.finalScoring
                    ? state.finalScoring.territoryOwner[idx]
                    : null;

                return (
                  <g
                    key={`cell-${idx}`}
                    onClick={() => {
                      if (stone === null && isMyInteractiveTurn) {
                        void handlePlaceStone(idx);
                      }
                    }}
                    onMouseEnter={() => {
                      if (stone === null && isMyInteractiveTurn) setHoveredIdx(idx);
                    }}
                    onMouseLeave={() => {
                      setHoveredIdx((cur) => (cur === idx ? null : cur));
                    }}
                    className={
                      stone === null && isMyInteractiveTurn ? 'cursor-pointer' : 'cursor-default'
                    }
                    role="gridcell"
                    aria-label={`Giao điểm ${formatMiniGoCoord(idx)}${
                      stone === 0 ? ', quân Đen' : stone === 1 ? ', quân Trắng' : ', trống'
                    }`}
                  >
                    {/* Generous invisible hit area for effortless touch targeting */}
                    <rect
                      x={cx - CELL_STEP / 2}
                      y={cy - CELL_STEP / 2}
                      width={CELL_STEP}
                      height={CELL_STEP}
                      fill="transparent"
                    />

                    {/* Game-over enclosed territory markers */}
                    {stone === null && territoryOwner !== null && (
                      <rect
                        x={cx - 7}
                        y={cy - 7}
                        width={14}
                        height={14}
                        rx={3}
                        fill={territoryOwner === 0 ? '#18181B' : '#FFFFFF'}
                        stroke={territoryOwner === 0 ? '#FBBF24' : '#0284C7'}
                        strokeWidth={2}
                      />
                    )}

                    {/* Hover ghost stone preview */}
                    {isHovered && !isHinted && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={17}
                        fill={activeSide === 0 ? '#18181B' : '#FFFFFF'}
                        fillOpacity={0.42}
                        stroke={activeSide === 0 ? '#FDE68A' : '#334155'}
                        strokeWidth={1.5}
                      />
                    )}

                    {/* On-demand 💡 Gợi ý glowing emerald intersection */}
                    {isHinted && stone === null && (
                      <g className="animate-pulse">
                        <circle
                          cx={cx}
                          cy={cy}
                          r={18}
                          fill="#10B981"
                          fillOpacity={0.32}
                          stroke="#34D399"
                          strokeWidth={3.2}
                        />
                        <circle cx={cx} cy={cy} r={6} fill="#A7F3D0" stroke="#065F46" strokeWidth={1.5} />
                      </g>
                    )}

                    {/* 3D-shaded Black / White Stone */}
                    {stone !== null && (
                      <g>
                        {/* Ground shadow */}
                        <ellipse
                          cx={cx + 1.5}
                          cy={cy + 2.2}
                          rx={18.2}
                          ry={17.5}
                          fill="#2B1406"
                          fillOpacity={0.36}
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={18.2}
                          fill={stone === 0 ? 'url(#goBlackStone)' : 'url(#goWhiteStone)'}
                          stroke={stone === 0 ? '#09090B' : '#94A3B8'}
                          strokeWidth={1.2}
                        />
                        {/* Last-move marker ring */}
                        {isLast && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={7.2}
                            fill="none"
                            stroke={stone === 0 ? '#FBBF24' : '#0F172A'}
                            strokeWidth={2.6}
                          />
                        )}
                      </g>
                    )}

                    {/* Extra subtle marker when hint sits on hoshi */}
                    {HOSHI_SET.has(idx) && isHinted && stone === null && (
                      <circle cx={cx} cy={cy} r={2.5} fill="#064E3B" />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Floating banner when inspecting Game Over territory directly */}
          {state.phase === 'game_over' && inspectTerritory && (
            <div className="absolute bottom-2 inset-x-0 z-20 flex justify-center px-2">
              <button
                type="button"
                onClick={() => setInspectTerritory(false)}
                className="rounded-full bg-[#271107]/95 border-2 border-amber-300 px-3.5 py-1 text-xs font-black text-amber-100 shadow-xl hover:brightness-110 cursor-pointer"
              >
                🏆 Xem Bảng Tổng Kết ({liveScoring.blackTotal}–{liveScoring.whiteTotal})
              </button>
            </div>
          )}

          {/* Floating couple reactions */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/92 border border-amber-300/55 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Game Over Overlay */}
          {state.phase === 'game_over' && !inspectTerritory && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1A0B05]/84 p-3">
              <div className="w-full max-w-sm rounded-2xl bg-[#34160A] border-2 border-amber-300/65 p-4 text-center shadow-2xl">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/60 text-amber-200 mx-auto mb-1">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  {winnerPlayer
                    ? `🏆 ${winnerPlayer.name} Chiến Thắng!`
                    : '🏁 Kết Thúc Ván Cờ Vây!'}
                </h2>
                <p className="mt-1 text-xs text-amber-100/90 font-semibold">
                  {state.winReason ?? state.statusText}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div
                    className={`rounded-xl px-2.5 py-2 border ${
                      blackPlayer?.id === state.winnerId
                        ? 'bg-amber-400/20 border-amber-300/80'
                        : 'bg-black/35 border-white/15'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold text-white truncate">
                      ⚫ {blackPlayer?.name}
                    </div>
                    <div className="text-base font-black text-amber-200 tabular-nums">
                      {liveScoring.blackTotal} đất
                    </div>
                    <div className="text-[10px] text-amber-100/80">
                      {liveScoring.blackStones} quân + {liveScoring.blackTerritory} ô · Bắt {blackPlayer?.captures ?? 0}
                    </div>
                  </div>
                  <div
                    className={`rounded-xl px-2.5 py-2 border ${
                      whitePlayer?.id === state.winnerId
                        ? 'bg-amber-400/20 border-amber-300/80'
                        : 'bg-black/35 border-white/15'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold text-white truncate">
                      ⚪ {whitePlayer?.name}
                    </div>
                    <div className="text-base font-black text-sky-200 tabular-nums">
                      {liveScoring.whiteTotal} đất
                    </div>
                    <div className="text-[10px] text-sky-100/80">
                      {liveScoring.whiteStones} quân + {liveScoring.whiteTerritory} ô + {state.komi} Komi
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectTerritory(true)}
                    className="rounded-xl bg-white/10 hover:bg-white/20 border border-amber-300/40 px-3 py-2 text-xs font-bold text-amber-100 transition cursor-pointer"
                  >
                    🗺️ Xem đất
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-emerald-300 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Ván Mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT CONTROLS: Score/Captures/Komi Card, 💡 Gợi ý + ⏭️ Bỏ lượt + 🏳️ Thua, Footer */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bảng Quân & Điều Khiển"
          className="w-[228px] sm:w-[272px] lg:w-[304px] shrink-0 h-full flex flex-col gap-1 [@media(min-height:520px)]:gap-1.5 pb-0 [@media(min-height:520px)]:pb-11 min-h-0 overflow-hidden"
        >
          {/* Players, Captures & Komi 5.5 Card */}
          <div className="rounded-xl bg-[#271107]/95 border border-amber-300/35 px-2 py-1 [@media(min-height:520px)]:py-1.5 space-y-1 shrink-0">
            {/* Black Player */}
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span
                className={`font-extrabold truncate ${
                  state.phase === 'playing' && state.currentPlayerIndex === 0
                    ? 'text-amber-200'
                    : 'text-amber-100/80'
                }`}
              >
                ⚫ {blackPlayer?.isBot ? '🤖' : blackAvatar.emoji} {blackPlayer?.name}
              </span>
              <span className="font-black text-amber-300 tabular-nums shrink-0 text-[10.5px]">
                Bắt {blackPlayer?.captures ?? 0} · {liveScoring.blackTotal}đ
              </span>
            </div>

            {/* White Player + Komi +5.5 */}
            <div className="flex items-center justify-between gap-1 text-[11px] pt-0.5 border-t border-white/10">
              <span
                className={`font-extrabold truncate ${
                  state.phase === 'playing' && state.currentPlayerIndex === 1
                    ? 'text-sky-200'
                    : 'text-sky-100/80'
                }`}
              >
                ⚪ {whitePlayer?.isBot ? '🤖' : whiteAvatar.emoji} {whitePlayer?.name}
              </span>
              <span className="font-black text-sky-200 tabular-nums shrink-0 text-[10.5px]">
                Bắt {whitePlayer?.captures ?? 0} · {liveScoring.whiteTotal}đ
              </span>
            </div>

            {/* Live Area Balance Bar */}
            <div className="flex items-center gap-1.5 pt-0.5">
              <span className="text-[9.5px] font-black text-amber-200 tabular-nums shrink-0">
                ⚫ {blackBarPct}%
              </span>
              <div className="flex-1 h-1.5 rounded-full bg-sky-300/75 overflow-hidden">
                <div
                  style={{ width: `${blackBarPct}%` }}
                  className="h-full bg-zinc-900 border-r border-amber-300 transition-all duration-200"
                />
              </div>
              <span className="text-[9.5px] font-black text-sky-200 tabular-nums shrink-0">
                Komi +{state.komi}
              </span>
            </div>
          </div>

          {/* Primary Action Row: On-Demand 💡 Gợi ý + ⏭️ Bỏ lượt + 🏳️ Thua */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!isMyInteractiveTurn || busy}
              onClick={handleRequestHint}
              className="flex-1 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/75 text-emerald-50 text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap shadow"
              title="Phân tích chiến thuật tìm giao điểm tối ưu"
            >
              💡 Gợi ý
            </button>
            <button
              type="button"
              disabled={!isMyInteractiveTurn || busy}
              onClick={() => void handlePassTurn()}
              className={`flex-1 h-8 [@media(min-height:520px)]:h-9 rounded-xl border text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap ${
                hintPassPulse || state.consecutivePasses === 1
                  ? 'bg-amber-400 text-slate-950 border-amber-100 ring-2 ring-emerald-300 animate-pulse shadow'
                  : 'bg-amber-500/25 hover:bg-amber-500/40 border-amber-300/60 text-amber-100'
              }`}
              title="Bỏ lượt (cả 2 bỏ lượt liên tiếp sẽ tính đất kết thúc ván)"
            >
              ⏭️ Bỏ lượt
            </button>
            <button
              type="button"
              disabled={state.phase !== 'playing' || busy}
              onClick={() => void handleResign()}
              className="shrink-0 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/45 text-rose-100 text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              title="Nhận thua ván này"
            >
              🏳️
            </button>
          </div>

          {/* Compact Turn & Match Score Strip */}
          <div className="rounded-xl bg-[#271107]/95 border border-amber-300/25 px-2 py-1 flex items-center justify-between gap-1 text-[10px] font-bold shrink-0">
            <span className="text-amber-100 truncate">
              {state.phase === 'game_over'
                ? '🏁 Đã tính đất xong'
                : state.consecutivePasses === 1
                  ? '⏭️ Đối thủ vừa bỏ lượt!'
                  : isMyInteractiveTurn
                    ? `${activeSide === 0 ? '⚫' : '⚪'} Lượt ${activePlayer?.name}`
                    : `⏳ ${activePlayer?.name} đang suy nghĩ...`}
            </span>
            <span className="text-amber-200/90 tabular-nums shrink-0">
              🏆 {state.matchWins[blackPlayer?.id ?? ''] ?? 0}–
              {state.matchWins[whitePlayer?.id ?? ''] ?? 0}
            </span>
          </div>

          {/* Tall-screen Tactical Tip Card (hidden on 844x390 & 667x375) */}
          <div className="hidden [@media(min-height:520px)]:flex flex-col gap-1 rounded-xl bg-[#271107]/90 border border-amber-300/25 px-2.5 py-2 text-[10.5px] text-amber-100/90 shrink-0">
            <div className="font-black text-amber-200">⚫ Mẹo Cờ Vây 9×9</div>
            <div>• Vây kín hết <strong>khí (giao điểm trống cạnh bên)</strong> để bắt trọn quân địch!</div>
            <div>• Không đi <strong>nước tự sát</strong> hoặc lặp lại ngay lập tức (<strong>luật Ko</strong>).</div>
            <div className="text-emerald-200/90">• Khi đất đã chia xong, bấm <strong>⏭️ Bỏ lượt</strong> để tính điểm + Komi {state.komi}!</div>
          </div>

          {/* Status & Quick Footer */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#271107]/95 border border-amber-300/25 px-2 py-1 [@media(min-height:520px)]:py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[16px] text-[10.5px] font-semibold text-amber-100/90 leading-snug truncate"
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
                className="flex-1 h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[10.5px] font-bold text-amber-100 hover:bg-white/20 transition cursor-pointer"
              >
                <MessageCircleHeart className="h-3 w-3 text-rose-300" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500/30 border border-amber-300/45 px-2.5 text-[10.5px] font-bold text-amber-100 hover:bg-amber-500/40 transition cursor-pointer"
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
        <div className="fixed inset-0 z-40 flex items-center justify-end bg-slate-950/65 p-2">
          <div className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#271107] border border-amber-300/40 p-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-amber-300/20">
              <span className="text-xs font-extrabold text-amber-100">💬 Chat Hai Đứa</span>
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
                <div className="text-center text-amber-200/65 py-6">
                  Chúc hai kỳ thủ có ván Cờ Vây 9×9 thật hay! ⚫⚪
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/35 px-2 py-1">
                    <span className="font-bold text-amber-300">{msg.senderName}: </span>
                    <span className="text-amber-50">{msg.text}</span>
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
                className="flex-1 rounded-lg bg-black/40 border border-amber-300/30 px-2.5 py-1.5 text-xs text-white placeholder:text-amber-200/50 focus:outline-none focus:border-amber-200"
              />
              <button
                type="submit"
                className="rounded-lg bg-amber-300 px-2.5 text-slate-950 font-bold hover:brightness-110 cursor-pointer"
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
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#271107] border border-amber-300/45 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-amber-300/20">
              <h3 className="text-sm font-black text-amber-100">
                ⚫ Luật Chơi Cờ Vây Mini 9×9
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-amber-100/90 leading-relaxed">
              <li>
                • <strong>Quân Đen ⚫ đi trước</strong>, luân phiên đặt quân lên các giao điểm của
                bàn 9×9 (81 giao điểm).
              </li>
              <li>
                • <strong>Bắt quân</strong>: Nhóm quân cùng màu nối liền ngang/dọc sẽ bị bắt ngay
                khi hết toàn bộ giao điểm trống liền kề (<em>0 khí</em>).
              </li>
              <li>
                • <strong>Cấm Tự Sát & Luật Ko</strong>: Không được đặt quân khiến chính nhóm mình
                hết khí (trừ khi ăn được quân địch) và không được lặp lại thế cờ ngay nước trước đó.
              </li>
              <li>
                • <strong>Tính Đất (Luật Trung Quốc)</strong>: Khi cả 2 bên liên tiếp bấm{' '}
                <strong>⏭️ Bỏ lượt</strong>, tổng điểm = <em>Quân trên bàn + Đất trống bao kín</em>.
                Quân Trắng ⚪ được cộng <strong>+{state.komi} Komi</strong> (nên không bao giờ hòa!).
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-amber-300 to-emerald-300 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Ra quân ngay! ⚫⚪
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
