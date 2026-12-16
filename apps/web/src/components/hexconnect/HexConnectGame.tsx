import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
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
  computeHexShortestDistance,
  findBestHexMove,
  getHexConnectCurrentPlayer,
  getHexConnectPlayer,
  hexIndexToCoord,
  type HexConnectAction,
  type HexConnectPlayer,
  type HexConnectState,
} from '../../../../../packages/shared/src/games/hexconnect/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Lightbulb,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameChromeV3 } from '../shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface HexConnectGameProps {
  snapshot: RoomSnapshot;
  state: HexConnectState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: HexConnectAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const HEX_R = 26;
const HEX_INNER_R = 23.6;
const HEX_DX = Math.sqrt(3) * HEX_R; // ~45.033
const HEX_DY = 1.5 * HEX_R; // 39
const PAD_X = 62;
const PAD_Y = 66;

function getHexCenter(row: number, col: number): { cx: number; cy: number } {
  return {
    cx: PAD_X + col * HEX_DX + row * (HEX_DX / 2),
    cy: PAD_Y + row * HEX_DY,
  };
}

function getPointyHexPoints(cx: number, cy: number, radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = ((60 * i - 90) * Math.PI) / 180;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function formatHexCoord(index: number, size: number): string {
  const { row, col } = hexIndexToCoord(index, size);
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

export function HexConnectGame({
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
}: HexConnectGameProps) {
  const [busy, setBusy] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [readChatCount, setReadChatCount] = useState(snapshot.chat.length);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);

  const lastBannerKeyRef = useRef<string>('');
  const celebratedMatchRef = useRef<string | null>(null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const ribbonTimerRef = useRef<number | null>(null);
  const hintToastTimerRef = useRef<number | null>(null);

  const isHost = snapshot.hostId === myPlayerId;
  const isLocalHotSeat =
    mode === 'local' &&
    state.players.length >= 2 &&
    state.players.every((p) => !p.isBot);

  const currentPlayer = getHexConnectCurrentPlayer(state);
  const myPlayer = getHexConnectPlayer(state, myPlayerId) ?? state.players[0];
  const redPlayer = state.players.find((p) => p.side === 0) ?? state.players[0];
  const bluePlayer = state.players.find((p) => p.side === 1) ?? state.players[1];

  const isMyTurn =
    state.phase === 'playing' &&
    (isLocalHotSeat ? !currentPlayer.isBot : currentPlayer.id === myPlayerId);

  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayer?.id;
  const unreadChatCount = showChat ? 0 : Math.max(0, snapshot.chat.length - readChatCount);

  const size = state.size;
  const viewWidth = Math.ceil(
    PAD_X * 2 + (size - 1) * HEX_DX + (size - 1) * (HEX_DX / 2),
  );
  const viewHeight = Math.ceil(PAD_Y * 2 + (size - 1) * HEX_DY);

  const winningSet = useMemo(() => new Set(state.winningPath), [state.winningPath]);

  const winningPolyline = useMemo(() => {
    if (state.winningPath.length < 2) return '';
    return state.winningPath
      .map((idx) => {
        const { row, col } = hexIndexToCoord(idx, size);
        const { cx, cy } = getHexCenter(row, col);
        return `${cx.toFixed(1)},${cy.toFixed(1)}`;
      })
      .join(' ');
  }, [size, state.winningPath]);

  const redDist = useMemo(
    () => computeHexShortestDistance(state.board, size, 0),
    [size, state.board],
  );
  const blueDist = useMemo(
    () => computeHexShortestDistance(state.board, size, 1),
    [size, state.board],
  );

  // Corner coordinates for the 4 glowing border rails
  const rails = useMemo(() => {
    const tl = getHexCenter(0, 0);
    const tr = getHexCenter(0, size - 1);
    const bl = getHexCenter(size - 1, 0);
    const br = getHexCenter(size - 1, size - 1);
    const offY = HEX_R + 12;
    const offX = HEX_R + 11;
    return {
      top: { x1: tl.cx - 10, y1: tl.cy - offY, x2: tr.cx + 12, y2: tr.cy - offY },
      bottom: { x1: bl.cx - 12, y1: bl.cy + offY, x2: br.cx + 10, y2: br.cy + offY },
      left: { x1: tl.cx - offX, y1: tl.cy - 10, x2: bl.cx - offX, y2: bl.cy + 12 },
      right: { x1: tr.cx + offX, y1: tr.cy - 12, x2: br.cx + offX, y2: br.cy + 10 },
    };
  }, [size]);

  // Clear hint whenever move changes
  useEffect(() => {
    setHintIdx(null);
  }, [state.moveCount, state.phase]);

  // Fullscreen & cleanup
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
      if (hintToastTimerRef.current !== null) window.clearTimeout(hintToastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (showChat) {
      setReadChatCount(snapshot.chat.length);
    }
  }, [showChat, snapshot.chat.length]);

  // Floating reactions
  useEffect(() => {
    const incoming: ReactionEvent[] = (snapshot.recentReactions ?? []).filter(
      (r) => !seenReactionIdsRef.current.has(r.id),
    );
    if (incoming.length === 0) return;
    soundManager.playReaction();
    for (const r of incoming) {
      seenReactionIdsRef.current.add(r.id);
      setFloatingReactions((prev) => [
        ...prev.slice(-5),
        {
          id: r.id,
          emoji: r.emoji,
          playerName: r.senderName,
          leftPct: 16 + Math.floor(Math.random() * 66),
        },
      ]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((x) => x.id !== r.id));
      }, 2200);
    }
  }, [snapshot.recentReactions]);

  // 1.4s zero-blur Callout Ribbon
  useEffect(() => {
    if (!state.lastBanner) return;
    const key = `${state.moveCount}_${state.phase}_${state.lastBanner}`;
    if (lastBannerKeyRef.current === key) return;
    lastBannerKeyRef.current = key;

    setCalloutRibbon(state.lastBanner);
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);

    if (state.lastBanner.includes('NỐI CẦU')) {
      soundManager.playBigHit();
      triggerHaptic('success');
    }
  }, [state.lastBanner, state.moveCount, state.phase]);

  // Confetti on win
  useEffect(() => {
    if (state.phase !== 'game_over' || !state.winnerId) {
      celebratedMatchRef.current = null;
      return;
    }
    const key = `${state.winnerId}_${state.moveCount}_${state.updatedAt}`;
    if (celebratedMatchRef.current === key) return;
    celebratedMatchRef.current = key;

    if (state.winnerId === myPlayer?.id || isLocalHotSeat) {
      soundManager.playWin();
      triggerHaptic('success');
      void confetti({
        particleCount: 85,
        spread: 85,
        origin: { y: 0.56 },
        disableForReducedMotion: true,
      });
    } else {
      soundManager.playAlert();
    }
  }, [isLocalHotSeat, myPlayer?.id, state.moveCount, state.phase, state.updatedAt, state.winnerId]);

  const dispatchAction = useCallback(
    async (action: HexConnectAction) => {
      if (busy) return;
      setBusy(true);
      try {
        await onAction(action);
      } finally {
        setBusy(false);
      }
    },
    [busy, onAction],
  );

  const handlePlaceHex = useCallback(
    (index: number) => {
      if (!isMyTurn || busy || state.board[index] !== null) return;
      soundManager.playStone();
      triggerHaptic('light');
      setHintIdx(null);
      setHintToast(null);
      void dispatchAction({
        type: 'PLACE_HEX',
        playerId: currentPlayer.id,
        index,
      });
    },
    [busy, currentPlayer.id, dispatchAction, isMyTurn, state.board],
  );

  const handleRequestHint = useCallback(() => {
    if (!isMyTurn || busy) return;
    const best = findBestHexMove(state);
    if (best === null) return;
    soundManager.playCorrect();
    triggerHaptic('light');
    setHintIdx(best);
    setHintToast(`Gợi ý nối cầu: ô ${formatHexCoord(best, size)}`);
    if (hintToastTimerRef.current !== null) window.clearTimeout(hintToastTimerRef.current);
    hintToastTimerRef.current = window.setTimeout(() => {
      setHintToast(null);
      hintToastTimerRef.current = null;
    }, 2600);
  }, [busy, isMyTurn, size, state]);

  const handleRematch = useCallback(() => {
    soundManager.playCorrect();
    void dispatchAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId });
  }, [dispatchAction, myPlayer?.id, myPlayerId]);

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const winnerPlayer = state.winnerId ? getHexConnectPlayer(state, state.winnerId) : null;

  const renderPlayerCard = (player: HexConnectPlayer | undefined, shortestDist: number) => {
    if (!player) return null;
    const avatar = getAvatarById(player.avatarId);
    const active = state.phase === 'playing' && currentPlayer.id === player.id;
    const isRed = player.side === 0;
    const distLabel =
      shortestDist === 0
        ? 'Đã nối!'
        : shortestDist < 99
          ? `Còn ~${shortestDist} bước`
          : 'Bị chặn';

    return (
      <div
        className={`rounded-xl border px-2 py-1.5 transition-all ${
          active
            ? isRed
              ? 'bg-rose-950/75 border-rose-300 shadow-[0_0_12px_rgba(251,113,133,0.35)]'
              : 'bg-sky-950/75 border-cyan-300 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
            : 'bg-slate-900/75 border-white/12 opacity-85'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-6 h-6 rounded-lg flex items-center justify-center text-sm border shrink-0 ${
                isRed
                  ? 'bg-rose-500/35 border-rose-300/60'
                  : 'bg-sky-500/35 border-sky-300/60'
              }`}
            >
              {avatar.emoji}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-black text-white truncate">{player.name}</span>
                <span
                  className={`px-1 rounded text-[9px] font-black shrink-0 ${
                    isRed ? 'bg-rose-500/35 text-rose-100' : 'bg-sky-500/35 text-sky-100'
                  }`}
                >
                  {isRed ? 'Trên↔Dưới' : 'Trái↔Phải'}
                </span>
              </div>
              <div className="text-[10px] font-bold text-slate-300 leading-none mt-0.5">
                {player.stonesPlaced} quân · {distLabel}
              </div>
            </div>
          </div>

          {active && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-black shrink-0 ${
                isRed ? 'bg-rose-400 text-slate-950' : 'bg-cyan-300 text-slate-950'
              }`}
            >
              Lượt
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <GameChromeV3
      preset="neon_arena"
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
              <span className="hidden sm:inline">Sảnh</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-cyan-200 truncate">
            <span>🔷</span>
            <span className="hidden md:inline">Cờ Nối Đảo Hex 7×7</span>
            <span className="hidden min-[440px]:inline md:hidden">Hex 7×7</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-indigo-500/25 border border-indigo-300/45 text-indigo-100 shrink-0">
            Nước {state.moveCount}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full border truncate ${
              isGameOver
                ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                : currentPlayer.side === 0
                  ? 'bg-rose-500/25 border-rose-300/60 text-rose-100'
                  : 'bg-sky-500/25 border-cyan-300/60 text-cyan-100'
            }`}
          >
            {isGameOver
              ? '👑 Kết thúc'
              : `Lượt ${currentPlayer.name} (${currentPlayer.side === 0 ? 'Đỏ' : 'Xanh'})`}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            title="Chép link mời"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật Cờ Nối Đảo Hex"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            title="Trò chuyện"
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-[9px] font-black text-white flex items-center justify-center">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-rose-300" />
            )}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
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
      <style>{`
        @keyframes hexStonePop {
          0% { transform: scale(0.5); opacity: 0.4; }
          75% { transform: scale(1.08); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .hex-stone-pop {
          transform-box: fill-box;
          transform-origin: center;
          animation: hexStonePop 220ms cubic-bezier(0.22, 1, 0.36, 1);
        }
      `}</style>

      <div className="h-full min-h-0 flex flex-col sm:flex-row items-center justify-center gap-2 p-1.5 sm:p-2 overflow-hidden relative">
        {/* Floating Reactions Layer */}
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              className="absolute bottom-16 animate-bounce text-center"
              style={{ left: `${r.leftPct}%` }}
            >
              <div className="text-2xl sm:text-3xl drop-shadow">{r.emoji}</div>
              <div className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-950/90 border border-white/15 text-white/90">
                {r.playerName}
              </div>
            </div>
          ))}
        </div>

        {/* SLOT 1: RESPONSIVE SVG SKEWED HONEYCOMB 7x7 BOARD */}
        <section
          data-ui-slot="board"
          className="relative flex-1 min-w-0 h-full min-h-0 rounded-2xl border border-indigo-400/30 bg-gradient-to-b from-[#140d2b]/95 via-[#0e0920]/95 to-[#090616]/95 p-1 sm:p-2 flex items-center justify-center overflow-hidden"
        >
          <svg
            viewBox={`0 0 ${viewWidth} ${viewHeight}`}
            className="w-full h-full max-h-full select-none"
            role="img"
            aria-label="Bàn cờ Cờ Nối Đảo Hex 7x7"
          >
            <defs>
              <linearGradient id="hexRedFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb7185" />
                <stop offset="100%" stopColor="#be123c" />
              </linearGradient>
              <linearGradient id="hexBlueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#0369a1" />
              </linearGradient>
              <linearGradient id="hexEmptyFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1e153c" />
                <stop offset="100%" stopColor="#130d29" />
              </linearGradient>
            </defs>

            {/* 4 Glowing Team Border Rails (Rose Top/Bottom vs Cyan Left/Right) */}
            <g strokeLinecap="round">
              {/* Top Red Rail */}
              <line
                x1={rails.top.x1}
                y1={rails.top.y1}
                x2={rails.top.x2}
                y2={rails.top.y2}
                stroke="#f43f5e"
                strokeWidth="9"
                opacity="0.35"
              />
              <line
                x1={rails.top.x1}
                y1={rails.top.y1}
                x2={rails.top.x2}
                y2={rails.top.y2}
                stroke="#fda4af"
                strokeWidth="4"
              />
              {/* Bottom Red Rail */}
              <line
                x1={rails.bottom.x1}
                y1={rails.bottom.y1}
                x2={rails.bottom.x2}
                y2={rails.bottom.y2}
                stroke="#f43f5e"
                strokeWidth="9"
                opacity="0.35"
              />
              <line
                x1={rails.bottom.x1}
                y1={rails.bottom.y1}
                x2={rails.bottom.x2}
                y2={rails.bottom.y2}
                stroke="#fda4af"
                strokeWidth="4"
              />
              {/* Left Blue Rail */}
              <line
                x1={rails.left.x1}
                y1={rails.left.y1}
                x2={rails.left.x2}
                y2={rails.left.y2}
                stroke="#0ea5e9"
                strokeWidth="9"
                opacity="0.35"
              />
              <line
                x1={rails.left.x1}
                y1={rails.left.y1}
                x2={rails.left.x2}
                y2={rails.left.y2}
                stroke="#7dd3fc"
                strokeWidth="4"
              />
              {/* Right Blue Rail */}
              <line
                x1={rails.right.x1}
                y1={rails.right.y1}
                x2={rails.right.x2}
                y2={rails.right.y2}
                stroke="#0ea5e9"
                strokeWidth="9"
                opacity="0.35"
              />
              <line
                x1={rails.right.x1}
                y1={rails.right.y1}
                x2={rails.right.x2}
                y2={rails.right.y2}
                stroke="#7dd3fc"
                strokeWidth="4"
              />
            </g>

            {/* Clear Edge Legend Labels */}
            <text
              x={(rails.top.x1 + rails.top.x2) / 2}
              y={rails.top.y1 - 9}
              textAnchor="middle"
              fill="#fda4af"
              fontSize="11"
              fontWeight="800"
            >
              ĐỎ · NỐI TRÊN ↔ DƯỚI
            </text>
            <text
              x={(rails.bottom.x1 + rails.bottom.x2) / 2}
              y={rails.bottom.y1 + 16}
              textAnchor="middle"
              fill="#fda4af"
              fontSize="11"
              fontWeight="800"
            >
              ĐỎ · BỜ DƯỚI
            </text>
            <text
              x={(rails.left.x1 + rails.left.x2) / 2 - 14}
              y={(rails.left.y1 + rails.left.y2) / 2 + 4}
              textAnchor="middle"
              fill="#7dd3fc"
              fontSize="10.5"
              fontWeight="800"
              transform={`rotate(60 ${(rails.left.x1 + rails.left.x2) / 2 - 14} ${(rails.left.y1 + rails.left.y2) / 2 + 4})`}
            >
              XANH · TRÁI
            </text>
            <text
              x={(rails.right.x1 + rails.right.x2) / 2 + 14}
              y={(rails.right.y1 + rails.right.y2) / 2 - 2}
              textAnchor="middle"
              fill="#7dd3fc"
              fontSize="10.5"
              fontWeight="800"
              transform={`rotate(60 ${(rails.right.x1 + rails.right.x2) / 2 + 14} ${(rails.right.y1 + rails.right.y2) / 2 - 2})`}
            >
              XANH · PHẢI
            </text>

            {/* 49 Hex Honeycomb Cells */}
            {state.board.map((owner, idx) => {
              const { row, col } = hexIndexToCoord(idx, size);
              const { cx, cy } = getHexCenter(row, col);
              const points = getPointyHexPoints(cx, cy, HEX_INNER_R);
              const isWinningCell = winningSet.has(idx);
              const isLastMove = state.lastMoveIndex === idx;
              const isHint = hintIdx === idx && owner === null;
              const isHovered = hoverIdx === idx && owner === null && isMyTurn;

              let fill = 'url(#hexEmptyFill)';
              let stroke = '#4c3a85';
              let strokeWidth = 1.6;

              if (owner === 0) {
                fill = 'url(#hexRedFill)';
                stroke = isWinningCell ? '#fde047' : '#fecdd3';
                strokeWidth = isWinningCell ? 3.4 : 2;
              } else if (owner === 1) {
                fill = 'url(#hexBlueFill)';
                stroke = isWinningCell ? '#fde047' : '#bae6fd';
                strokeWidth = isWinningCell ? 3.4 : 2;
              } else if (isHint) {
                fill = '#14532d';
                stroke = '#86efac';
                strokeWidth = 3.2;
              } else if (isHovered) {
                fill = currentPlayer.side === 0 ? '#4c1d3d' : '#0c3654';
                stroke = currentPlayer.side === 0 ? '#fda4af' : '#7dd3fc';
                strokeWidth = 2.4;
              }

              return (
                <g
                  key={idx}
                  data-hex-cell={idx}
                  onClick={() => handlePlaceHex(idx)}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx((cur) => (cur === idx ? null : cur))}
                  style={{ cursor: owner === null && isMyTurn ? 'pointer' : 'default' }}
                >
                  <polygon
                    points={points}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    className={owner !== null ? 'hex-stone-pop' : undefined}
                  />

                  {/* Subtle Inner Highlight Gem on Placed Stones */}
                  {owner !== null && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isWinningCell ? 8.5 : 6.5}
                      fill={
                        isWinningCell
                          ? '#fef08a'
                          : owner === 0
                            ? '#ffe4e6'
                            : '#e0f2fe'
                      }
                      opacity={isWinningCell ? 0.95 : 0.42}
                    />
                  )}

                  {/* Last Move Crisp Center Indicator */}
                  {isLastMove && !isWinningCell && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={4.2}
                      fill="#ffffff"
                      stroke="#0f172a"
                      strokeWidth="1.2"
                    />
                  )}

                  {/* On-Demand Hint Target Ring */}
                  {isHint && (
                    <>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={10}
                        fill="none"
                        stroke="#86efac"
                        strokeWidth="2.5"
                      />
                      <text
                        x={cx}
                        y={cy + 4}
                        textAnchor="middle"
                        fill="#dcfce7"
                        fontSize="12"
                        fontWeight="900"
                      >
                        ★
                      </text>
                    </>
                  )}
                </g>
              );
            })}

            {/* Golden Glowing Winning Bridge Line */}
            {winningPolyline && (
              <polyline
                points={winningPolyline}
                fill="none"
                stroke="#fde047"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.92"
              />
            )}
          </svg>

          {/* 1.4s Zero-Blur Callout Ribbon */}
          {calloutRibbon && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-cyan-500 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
              {calloutRibbon}
            </div>
          )}
        </section>

        {/* SLOT 2: TACTICAL SIDEBAR & CONTROLS (Zero clipping on 844x390 & 667x375) */}
        <aside
          data-ui-slot="controls"
          className="w-full sm:w-[240px] md:w-[285px] shrink-0 sm:h-full rounded-2xl border border-indigo-400/25 bg-[#120b24]/95 p-2 sm:p-2.5 pb-2 [@media(min-height:520px)]:pb-11 flex flex-col justify-between gap-1.5 overflow-hidden"
        >
          {/* Top: Red vs Blue Scoreboard Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-1.5 shrink-0">
            {renderPlayerCard(redPlayer, redDist)}
            {renderPlayerCard(bluePlayer, blueDist)}
          </div>

          {/* Middle: Live Status / Hint Toast */}
          <div className="rounded-xl border border-white/12 bg-slate-950/70 px-2.5 py-1.5 space-y-1 shrink-0">
            {hintToast ? (
              <div
                data-hex-hint-toast="true"
                className="text-[11px] font-black text-emerald-300 truncate"
              >
                ✨ {hintToast}
              </div>
            ) : (
              <div className="text-[10.5px] font-bold text-slate-200 truncate">
                {state.statusText}
              </div>
            )}
            <div className="text-[10px] font-semibold text-slate-400 leading-tight">
              <span className="text-rose-300 font-bold">Đỏ</span> nối Trên↔Dưới ·{' '}
              <span className="text-cyan-300 font-bold">Xanh</span> nối Trái↔Phải · Không bao giờ hòa!
            </div>
          </div>

          {/* Bottom: Hint, Chat, New Match & Quick Reactions */}
          <div className="space-y-1.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!isMyTurn || busy}
                onClick={handleRequestHint}
                data-hex-hint="true"
                className="flex-1 h-8 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 disabled:opacity-45 text-white text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer transition active:scale-95"
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>Gợi ý</span>
              </button>
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="h-8 px-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                <span>Chat</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRematch}
                className="h-8 px-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Mới</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-1">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="flex-1 h-7 rounded-lg bg-white/8 hover:bg-white/20 border border-white/10 text-sm flex items-center justify-center cursor-pointer transition active:scale-90"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* GAME OVER MODAL (pb-16 so Dare Wheel never overlaps on 844x390) */}
        {isGameOver && (
          <div className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-3 pb-16">
            <div className="w-full max-w-md rounded-3xl border border-amber-300/60 bg-gradient-to-b from-[#1e1240] to-[#0c081d] p-4 sm:p-5 text-center shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 mb-2">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white">
                {winnerPlayer ? `${winnerPlayer.name} Nối Cầu Chiến Thắng!` : 'Kết Thúc Ván Hex!'}
              </h2>
              <p className="text-xs sm:text-sm text-cyan-200 mt-0.5">
                Cầu chiến thắng dài {state.winningPath.length} ô sau {state.moveCount} nước đấu trí!
              </p>

              <div className="grid grid-cols-2 gap-2 my-3">
                {state.players.map((p) => {
                  const av = getAvatarById(p.avatarId);
                  const won = p.id === state.winnerId;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl p-2.5 border ${
                        won
                          ? 'bg-amber-500/20 border-amber-300/60'
                          : 'bg-white/5 border-white/15'
                      }`}
                    >
                      <div className="text-xl">{av.emoji}</div>
                      <div className="text-xs font-black text-white truncate">{p.name}</div>
                      <div className="text-sm font-black text-amber-200">
                        {p.wins} ván thắng
                      </div>
                      <div className="text-[10px] text-slate-300">
                        Đặt {p.stonesPlaced} ô
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRematch}
                  className="px-4 h-10 rounded-xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-cyan-500 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Chơi ván mới</span>
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => void onBackToLobby()}
                    className="px-3.5 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    Về sảnh
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* RULES MODAL */}
        {showRules && (
          <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-3">
            <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl border border-indigo-300/40 bg-[#140d2b] p-4 sm:p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-base sm:text-lg font-black text-cyan-200">
                  🔷 Luật Cờ Nối Đảo Hex 7×7
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-200 list-disc pl-4">
                <li>
                  Hai người luân phiên đặt 1 viên đá màu của mình vào bất kỳ ô lục giác trống nào trên bàn <strong>7×7</strong>.
                </li>
                <li>
                  <strong className="text-rose-300">Quân Đỏ (Người 1):</strong> tạo chuỗi liên tiếp nối <strong>Bờ Trên ↔ Bờ Dưới</strong>.
                </li>
                <li>
                  <strong className="text-cyan-300">Quân Xanh (Người 2):</strong> tạo chuỗi liên tiếp nối <strong>Bờ Trái ↔ Bờ Phải</strong>.
                </li>
                <li>
                  Mỗi ô lục giác kết nối với đúng <strong>6 ô chung cạnh</strong> xung quanh. Theo định lý toán học Hex, bàn cờ <strong>KHÔNG BAO GIỜ HÒA</strong> — luôn có đúng một người nối được cầu chiến thắng!
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#120b24] border-l border-white/15 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-cyan-200">💬 Trò chuyện Hex 7×7</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {snapshot.chat.length === 0 ? (
                <div className="text-center text-xs text-slate-400 mt-8">
                  Chưa có tin nhắn. Cùng nối cầu chiến thắng nào!
                </div>
              ) : (
                snapshot.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-2.5 py-1.5 text-xs ${
                      msg.senderId === myPlayerId
                        ? 'bg-indigo-600/40 border border-indigo-300/35 ml-5'
                        : 'bg-white/10 border border-white/10 mr-5'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-amber-200">{msg.senderName}</div>
                    <div className="text-white break-words">{msg.text}</div>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => void handleSendChatSubmit(e)}
              className="p-2 border-t border-white/15 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhắn tin..."
                maxLength={140}
                className="flex-1 h-8 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                className="h-8 w-8 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </GameChromeV3>
  );
}
