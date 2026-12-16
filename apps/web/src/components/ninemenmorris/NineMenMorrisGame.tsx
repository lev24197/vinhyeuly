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
  MORRIS_NODE_COORDS,
  MORRIS_PIECES_PER_PLAYER,
  findBestMorrisMove,
  getAllSideMills,
  getLegalMorrisCaptureNodes,
  getLegalMorrisDestinationsFrom,
  getMorrisOpponentSide,
  getNineMenMorrisCurrentPlayer,
  getNineMenMorrisPlayer,
  isSideFlying,
  type NineMenMorrisAction,
  type NineMenMorrisMoveHint,
  type NineMenMorrisPlayer,
  type NineMenMorrisState,
} from '../../../../../packages/shared/src/games/ninemenmorris/index';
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

export interface NineMenMorrisGameProps {
  snapshot: RoomSnapshot;
  state: NineMenMorrisState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: NineMenMorrisAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  playerName: string;
  leftPct: number;
}

const SVG_SIZE = 360;
const SVG_PAD = 42;
const SVG_STEP = (SVG_SIZE - SVG_PAD * 2) / 6; // 46px exact step on 7x7 grid

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;
const ROW_LABELS = ['7', '6', '5', '4', '3', '2', '1'] as const;

function nodeToSvgXY(node: number): { x: number; y: number } {
  const coord = MORRIS_NODE_COORDS[node];
  if (!coord) return { x: 180, y: 180 };
  return {
    x: SVG_PAD + coord.gridX * SVG_STEP,
    y: SVG_PAD + coord.gridY * SVG_STEP,
  };
}

export function NineMenMorrisGame({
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
}: NineMenMorrisGameProps) {
  const [busy, setBusy] = useState(false);
  const [selectedFrom, setSelectedFrom] = useState<number | null>(null);
  const [activeHint, setActiveHint] = useState<NineMenMorrisMoveHint | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [readChatCount, setReadChatCount] = useState(snapshot.chat.length);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);

  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const lastBannerKeyRef = useRef<string | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);
  const celebratedMatchRef = useRef<string | null>(null);

  const currentPlayer = getNineMenMorrisCurrentPlayer(state);
  const myPlayer = getNineMenMorrisPlayer(state, myPlayerId);
  const rosePlayer = state.players.find((p) => p.side === 0) ?? state.players[0];
  const cyanPlayer = state.players.find((p) => p.side === 1) ?? state.players[1];

  const isHost = snapshot.hostId === myPlayerId;
  const isLocalHotSeat = mode === 'local' && state.players.every((p) => !p.isBot);

  const isMyTurn =
    state.phase === 'playing' &&
    (isLocalHotSeat ? !currentPlayer.isBot : currentPlayer.id === myPlayerId);

  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayer?.id;
  const unreadChatCount = showChat ? 0 : Math.max(0, snapshot.chat.length - readChatCount);

  const currentCanFly = isSideFlying(currentPlayer, state.settings.allowFlying);
  const opponentSide = getMorrisOpponentSide(currentPlayer.side);

  // Legal destinations when moving/flying a selected piece
  const legalDestinationsSet = useMemo(() => {
    if (!isMyTurn || state.turnStage !== 'moving' || selectedFrom === null) {
      return new Set<number>();
    }
    return new Set(
      getLegalMorrisDestinationsFrom(
        state.board,
        selectedFrom,
        currentPlayer.side,
        currentCanFly,
      ),
    );
  }, [currentCanFly, currentPlayer.side, isMyTurn, selectedFrom, state.board, state.turnStage]);

  // Legal capture nodes during capturing stage
  const legalCaptureSet = useMemo(() => {
    if (!isMyTurn || state.turnStage !== 'capturing') {
      return new Set<number>();
    }
    return new Set(getLegalMorrisCaptureNodes(state.board, opponentSide));
  }, [isMyTurn, opponentSide, state.board, state.turnStage]);

  // All currently standing mill lines on the board (subtle gold glow)
  const standingMills = useMemo(() => {
    const rose = getAllSideMills(state.board, 0).map((line) => ({ line, side: 0 as const }));
    const cyan = getAllSideMills(state.board, 1).map((line) => ({ line, side: 1 as const }));
    return [...rose, ...cyan];
  }, [state.board]);

  // Reset local selection & hint whenever turn or stage advances
  useEffect(() => {
    setSelectedFrom(null);
    setActiveHint(null);
  }, [state.currentPlayerIndex, state.turnCount, state.turnStage]);

  // 1.4s zero-blur Callout Ribbon & SFX
  useEffect(() => {
    if (!state.lastBanner) return;
    const key = `${state.turnCount}_${state.turnStage}_${state.phase}_${state.lastBanner}`;
    if (lastBannerKeyRef.current === key) return;
    lastBannerKeyRef.current = key;

    setCalloutRibbon(state.lastBanner);
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);

    if (state.lastBanner.includes('CỐI XAY') || state.lastBanner.includes('KHÓA QUÂN')) {
      soundManager.playBigHit();
      triggerHaptic('success');
    } else if (state.lastBanner.includes('BẮT QUÂN') || state.lastBanner.includes('BAY TỰ DO')) {
      soundManager.playCorrect();
      triggerHaptic('medium');
    }
  }, [state.lastBanner, state.phase, state.turnCount, state.turnStage]);

  useEffect(() => {
    if (state.phase !== 'game_over' || !state.winnerId) {
      celebratedMatchRef.current = null;
      return;
    }
    const key = `${state.winnerId}_${state.turnCount}`;
    if (celebratedMatchRef.current === key) return;
    celebratedMatchRef.current = key;

    if (state.winnerId === myPlayer?.id || isLocalHotSeat) {
      soundManager.playWin();
      triggerHaptic('success');
      void confetti({
        particleCount: 80,
        spread: 85,
        origin: { y: 0.6 },
        colors: ['#fbbf24', '#fb7185', '#38bdf8', '#34d399'],
      });
    } else {
      soundManager.playAlert();
    }
  }, [isLocalHotSeat, myPlayer?.id, state.phase, state.turnCount, state.winnerId]);

  useEffect(() => {
    return () => {
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (showChat) setReadChatCount(snapshot.chat.length);
  }, [showChat, snapshot.chat.length]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const fresh: ReactionEvent[] = snapshot.recentReactions.filter(
      (r) => !seenReactionIdsRef.current.has(r.id),
    );
    if (fresh.length === 0) return;

    for (const r of fresh) {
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

  const dispatchAction = useCallback(
    async (action: NineMenMorrisAction) => {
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

  const handleNodeClick = useCallback(
    (node: number) => {
      if (!isMyTurn || busy || state.phase !== 'playing') return;

      const occupant = state.board[node];

      // 1. CAPTURING STAGE: tap any highlighted opponent piece
      if (state.turnStage === 'capturing') {
        if (legalCaptureSet.has(node)) {
          soundManager.playBigHit();
          triggerHaptic('medium');
          setActiveHint(null);
          void dispatchAction({
            type: 'CAPTURE_PIECE',
            playerId: currentPlayer.id,
            node,
          });
        } else {
          soundManager.playAlert();
        }
        return;
      }

      // 2. PLACING STAGE: tap any empty node
      if (state.turnStage === 'placing') {
        if (occupant === null) {
          soundManager.playStone();
          triggerHaptic('light');
          setActiveHint(null);
          void dispatchAction({
            type: 'PLACE_PIECE',
            playerId: currentPlayer.id,
            node,
          });
        }
        return;
      }

      // 3. MOVING / FLYING STAGE
      if (state.turnStage === 'moving') {
        // Clicking a legal destination executes the slide/fly!
        if (selectedFrom !== null && legalDestinationsSet.has(node)) {
          soundManager.playStone();
          triggerHaptic('light');
          setSelectedFrom(null);
          setActiveHint(null);
          void dispatchAction({
            type: 'MOVE_PIECE',
            playerId: currentPlayer.id,
            from: selectedFrom,
            to: node,
          });
          return;
        }

        // Clicking one of our own pieces selects (or toggles) it
        if (occupant === currentPlayer.side) {
          if (selectedFrom === node) {
            setSelectedFrom(null);
            return;
          }
          const dests = getLegalMorrisDestinationsFrom(
            state.board,
            node,
            currentPlayer.side,
            currentCanFly,
          );
          if (dests.length > 0) {
            soundManager.playCardDeal();
            triggerHaptic('light');
            setSelectedFrom(node);
          } else {
            soundManager.playAlert();
          }
          return;
        }

        setSelectedFrom(null);
      }
    },
    [
      busy,
      currentCanFly,
      currentPlayer.id,
      currentPlayer.side,
      dispatchAction,
      isMyTurn,
      legalCaptureSet,
      legalDestinationsSet,
      selectedFrom,
      state.board,
      state.phase,
      state.turnStage,
    ],
  );

  const handleRequestHint = useCallback(() => {
    if (!isMyTurn || busy || state.phase !== 'playing') return;
    const hint = findBestMorrisMove(state);
    if (!hint) return;
    soundManager.playCardDeal();
    triggerHaptic('light');
    setActiveHint(hint);
    if (hint.fromNode !== undefined) {
      setSelectedFrom(hint.fromNode);
    }
  }, [busy, isMyTurn, state]);

  const handleRematch = useCallback(() => {
    if (busy) return;
    soundManager.playCardDeal();
    void dispatchAction({ type: 'REMATCH', playerId: myPlayerId });
  }, [busy, dispatchAction, myPlayerId]);

  const handleCopyInvite = useCallback(async () => {
    try {
      const inviteUrl = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      soundManager.playCorrect();
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard error on restricted browsers
    }
  }, [customServerUrl, mode, snapshot.roomCode]);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }, []);

  const handleSendChatSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const trimmed = chatText.trim();
      if (!trimmed) return;
      setChatText('');
      await onSendChat(trimmed);
    },
    [chatText, onSendChat],
  );

  const stageMeta = useMemo(() => {
    if (isGameOver) {
      return {
        label: '👑 Kết Thúc',
        badgeClass: 'bg-amber-500/25 border-amber-300/60 text-amber-100',
      };
    }
    if (state.turnStage === 'capturing') {
      return {
        label: '💥 Bắt Quân!',
        badgeClass: 'bg-rose-500/35 border-rose-300 text-rose-100',
      };
    }
    if (state.turnStage === 'placing') {
      return {
        label: '📍 Đặt Quân',
        badgeClass: 'bg-amber-500/25 border-amber-300/55 text-amber-100',
      };
    }
    if (currentCanFly) {
      return {
        label: '✨ Bay Tự Do',
        badgeClass: 'bg-emerald-500/30 border-emerald-300 text-emerald-100',
      };
    }
    return {
      label: '🔄 Di Chuyển',
      badgeClass: 'bg-sky-500/25 border-sky-300/55 text-sky-100',
    };
  }, [currentCanFly, isGameOver, state.turnStage]);

  const renderPlayerCard = (player: NineMenMorrisPlayer | undefined) => {
    if (!player) return null;
    const av = getAvatarById(player.avatarId);
    const active = state.phase === 'playing' && currentPlayer.id === player.id;
    const isRose = player.side === 0;
    const flying = isSideFlying(player, state.settings.allowFlying);

    return (
      <div
        className={`rounded-xl border px-2 py-1 [@media(min-height:480px)]:py-1.5 transition-all ${
          active
            ? isRose
              ? 'bg-rose-950/75 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
              : 'bg-sky-950/75 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
            : 'bg-stone-950/75 border-white/12 opacity-85'
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] shrink-0 ${
                isRose ? 'bg-rose-600 border-amber-200' : 'bg-sky-600 border-cyan-100'
              }`}
            >
              {av.emoji}
            </span>
            <span className="text-[11px] font-black text-white truncate">{player.name}</span>
          </div>
          <span className="text-[10px] font-black text-amber-200 shrink-0 tabular-nums">
            {flying ? '✨ 3 quân' : `${player.piecesOnBoard} trên bàn`}
          </span>
        </div>

        {/* Unplaced gem pips during placing stage, or captures/mills stats once placed */}
        <div className="mt-1 flex items-center justify-between gap-1">
          <div className="flex items-center gap-[3px]" title={`Còn ${player.piecesToPlace} quân chưa đặt`}>
            {Array.from({ length: MORRIS_PIECES_PER_PLAYER }).map((_, idx) => {
              const unplaced = idx < player.piecesToPlace;
              return (
                <span
                  key={idx}
                  className={`w-2 h-2 rounded-full border transition-all ${
                    unplaced
                      ? isRose
                        ? 'bg-rose-400 border-amber-200 shadow-[0_0_4px_rgba(251,113,133,0.75)]'
                        : 'bg-sky-400 border-cyan-100 shadow-[0_0_4px_rgba(56,189,248,0.75)]'
                      : 'bg-white/10 border-white/15'
                  }`}
                />
              );
            })}
          </div>
          <span className="text-[9.5px] font-bold text-amber-100/80 shrink-0 tabular-nums">
            Bắt {player.capturesScored}
          </span>
        </div>
      </div>
    );
  };

  const winnerPlayer = state.winnerId ? getNineMenMorrisPlayer(state, state.winnerId) : null;
  const hintFromXY = activeHint?.fromNode !== undefined ? nodeToSvgXY(activeHint.fromNode) : null;
  const hintTargetXY = activeHint ? nodeToSvgXY(activeHint.targetNode) : null;

  return (
    <GameChromeV3
      preset="wood_royal"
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
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-amber-200 truncate">
            <span>🔷</span>
            <span className="hidden md:inline">Cờ Chín Quân</span>
            <span className="hidden min-[440px]:inline md:hidden">Chín Quân</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className={`px-2 py-0.5 rounded-full border shrink-0 ${stageMeta.badgeClass}`}>
            {stageMeta.label}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white truncate">
            {isGameOver ? '👑 Kết thúc' : `Lượt ${currentPlayer.name}`}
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
            title="Luật Cờ Chín Quân"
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
      <div className="h-full min-h-0 flex flex-col sm:flex-row items-stretch justify-center gap-2 p-1.5 sm:p-2 overflow-hidden relative">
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

        {/* SLOT 1: ROYAL DARK-WALNUT & GOLDEN-INLAY 3-RING MORRIS BOARD */}
        <section
          data-ui-slot="board"
          className="relative flex-1 min-w-0 min-h-0 flex items-center justify-center overflow-hidden"
        >
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full max-w-full max-h-full block select-none drop-shadow-[0_14px_30px_rgba(0,0,0,0.65)]"
            role="img"
            aria-label="Bàn Cờ Chín Quân 24 nút"
          >
            <defs>
              <radialGradient id="morrisWalnutBg" cx="50%" cy="45%" r="65%">
                <stop offset="0%" stopColor="#492618" />
                <stop offset="65%" stopColor="#2c150c" />
                <stop offset="100%" stopColor="#1b0c07" />
              </radialGradient>
              <linearGradient id="morrisGoldFrame" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="50%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#fef08a" />
              </linearGradient>
              <radialGradient id="morrisGemRose" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#fecdd3" />
                <stop offset="35%" stopColor="#fb7185" />
                <stop offset="85%" stopColor="#be123c" />
                <stop offset="100%" stopColor="#881337" />
              </radialGradient>
              <radialGradient id="morrisGemCyan" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#e0f2fe" />
                <stop offset="35%" stopColor="#38bdf8" />
                <stop offset="85%" stopColor="#0369a1" />
                <stop offset="100%" stopColor="#0c4a6e" />
              </radialGradient>
            </defs>

            {/* Carved Walnut Outer Frame & Inner Gold Rim */}
            <rect
              x="6"
              y="6"
              width="348"
              height="348"
              rx="22"
              fill="url(#morrisWalnutBg)"
              stroke="url(#morrisGoldFrame)"
              strokeWidth="3.5"
            />
            <rect
              x="14"
              y="14"
              width="332"
              height="332"
              rx="16"
              fill="none"
              stroke="#fbbf24"
              strokeOpacity="0.24"
              strokeWidth="1.2"
            />

            {/* Subtle Coordinate Guides (A..G & 7..1) */}
            {COL_LABELS.map((lbl, idx) => (
              <text
                key={`col-${lbl}`}
                x={SVG_PAD + idx * SVG_STEP}
                y="26"
                textAnchor="middle"
                fill="#e7c68c"
                fillOpacity="0.48"
                fontSize="8.5"
                fontWeight="700"
              >
                {lbl}
              </text>
            ))}
            {ROW_LABELS.map((lbl, idx) => (
              <text
                key={`row-${lbl}`}
                x="22"
                y={SVG_PAD + idx * SVG_STEP + 3}
                textAnchor="middle"
                fill="#e7c68c"
                fillOpacity="0.48"
                fontSize="8.5"
                fontWeight="700"
              >
                {lbl}
              </text>
            ))}

            {/* 3 Concentric Golden Inlay Squares */}
            <rect
              x={SVG_PAD}
              y={SVG_PAD}
              width={SVG_STEP * 6}
              height={SVG_STEP * 6}
              rx="4"
              fill="none"
              stroke="url(#morrisGoldFrame)"
              strokeWidth="3.2"
              strokeOpacity="0.88"
            />
            <rect
              x={SVG_PAD + SVG_STEP}
              y={SVG_PAD + SVG_STEP}
              width={SVG_STEP * 4}
              height={SVG_STEP * 4}
              rx="4"
              fill="none"
              stroke="url(#morrisGoldFrame)"
              strokeWidth="3"
              strokeOpacity="0.85"
            />
            <rect
              x={SVG_PAD + SVG_STEP * 2}
              y={SVG_PAD + SVG_STEP * 2}
              width={SVG_STEP * 2}
              height={SVG_STEP * 2}
              rx="4"
              fill="none"
              stroke="url(#morrisGoldFrame)"
              strokeWidth="2.8"
              strokeOpacity="0.85"
            />

            {/* 4 Cross-Spokes */}
            <line
              x1={SVG_PAD + SVG_STEP * 3}
              y1={SVG_PAD}
              x2={SVG_PAD + SVG_STEP * 3}
              y2={SVG_PAD + SVG_STEP * 2}
              stroke="url(#morrisGoldFrame)"
              strokeWidth="3"
              strokeOpacity="0.86"
            />
            <line
              x1={SVG_PAD + SVG_STEP * 4}
              y1={SVG_PAD + SVG_STEP * 3}
              x2={SVG_PAD + SVG_STEP * 6}
              y2={SVG_PAD + SVG_STEP * 3}
              stroke="url(#morrisGoldFrame)"
              strokeWidth="3"
              strokeOpacity="0.86"
            />
            <line
              x1={SVG_PAD + SVG_STEP * 3}
              y1={SVG_PAD + SVG_STEP * 4}
              x2={SVG_PAD + SVG_STEP * 3}
              y2={SVG_PAD + SVG_STEP * 6}
              stroke="url(#morrisGoldFrame)"
              strokeWidth="3"
              strokeOpacity="0.86"
            />
            <line
              x1={SVG_PAD}
              y1={SVG_PAD + SVG_STEP * 3}
              x2={SVG_PAD + SVG_STEP * 2}
              y2={SVG_PAD + SVG_STEP * 3}
              stroke="url(#morrisGoldFrame)"
              strokeWidth="3"
              strokeOpacity="0.86"
            />

            {/* Center Carved Royal Medallion */}
            <polygon
              points="180,158 202,180 180,202 158,180"
              fill="#241009"
              stroke="#fbbf24"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            <text
              x="180"
              y="185"
              textAnchor="middle"
              fontSize="15"
              fill="#fde68a"
            >
              {state.turnStage === 'capturing' ? '⚡' : currentCanFly ? '✨' : '🔷'}
            </text>

            {/* Standing Mill Golden Under-Glow Beams */}
            {standingMills.map(({ line, side }) => {
              const p1 = nodeToSvgXY(line[0]);
              const p3 = nodeToSvgXY(line[2]);
              return (
                <line
                  key={`standing-${side}-${line.join('-')}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p3.x}
                  y2={p3.y}
                  stroke={side === 0 ? '#fb7185' : '#38bdf8'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeOpacity="0.28"
                />
              );
            })}

            {/* Newly Formed Mill Radiant Golden Highlight Beams */}
            {state.activeMillLines.map((line) => {
              const p1 = nodeToSvgXY(line[0]);
              const p3 = nodeToSvgXY(line[2]);
              return (
                <g key={`active-mill-${line.join('-')}`}>
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p3.x}
                    y2={p3.y}
                    stroke="#fbbf24"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeOpacity="0.72"
                  />
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p3.x}
                    y2={p3.y}
                    stroke="#fef9c3"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeOpacity="0.95"
                  />
                </g>
              );
            })}

            {/* On-Demand Hint Trajectory Arrow (Moving/Flying) */}
            {hintFromXY && hintTargetXY && (
              <line
                x1={hintFromXY.x}
                y1={hintFromXY.y}
                x2={hintTargetXY.x}
                y2={hintTargetXY.y}
                stroke="#34d399"
                strokeWidth="3.5"
                strokeDasharray="6 4"
                strokeLinecap="round"
              />
            )}

            {/* 24 Interactive Nodes */}
            {MORRIS_NODE_COORDS.map((coord) => {
              const { x, y } = nodeToSvgXY(coord.node);
              const occupant = state.board[coord.node];
              const isSelected = selectedFrom === coord.node;
              const isLegalDest = legalDestinationsSet.has(coord.node);
              const isCapturable = legalCaptureSet.has(coord.node);
              const isHintTarget = activeHint?.targetNode === coord.node;
              const isHintFrom = activeHint?.fromNode === coord.node;
              const isLastTo = state.lastMove?.to === coord.node;
              const isClickableEmpty =
                isMyTurn && state.turnStage === 'placing' && occupant === null;
              const isOwnMovable =
                isMyTurn &&
                state.turnStage === 'moving' &&
                occupant === currentPlayer.side;
              const isProtectedOpponent =
                isMyTurn &&
                state.turnStage === 'capturing' &&
                occupant === opponentSide &&
                !isCapturable;

              const interactive =
                isClickableEmpty || isOwnMovable || isLegalDest || isCapturable;

              return (
                <g
                  key={coord.node}
                  data-morris-node={coord.node}
                  data-morris-state={
                    occupant === 0 ? 'rose' : occupant === 1 ? 'cyan' : 'empty'
                  }
                  onClick={() => handleNodeClick(coord.node)}
                  style={{ cursor: interactive ? 'pointer' : 'default' }}
                >
                  {/* Large invisible touch target */}
                  <circle cx={x} cy={y} r="22" fill="transparent" />

                  {/* Recessed Brass Socket */}
                  <circle
                    cx={x}
                    cy={y}
                    r="8.5"
                    fill="#1e0d07"
                    stroke="#d97706"
                    strokeWidth="2"
                  />
                  <circle cx={x} cy={y} r="3.2" fill="#fbbf24" fillOpacity="0.6" />

                  {/* Legal Destination Halo (Moving/Flying) */}
                  {isLegalDest && (
                    <circle
                      cx={x}
                      cy={y}
                      r="16.5"
                      fill="#10b981"
                      fillOpacity="0.28"
                      stroke="#34d399"
                      strokeWidth="2.5"
                    />
                  )}

                  {/* Hint Emerald Halo */}
                  {(isHintTarget || isHintFrom) && (
                    <circle
                      cx={x}
                      cy={y}
                      r="20"
                      fill="#10b981"
                      fillOpacity="0.18"
                      stroke="#34d399"
                      strokeWidth="2.8"
                      strokeDasharray={isHintFrom ? '4 3' : undefined}
                    />
                  )}

                  {/* Last Move Subtle Amber Ring */}
                  {isLastTo && !isSelected && !isCapturable && !isHintTarget && (
                    <circle
                      cx={x}
                      cy={y}
                      r="18.5"
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="1.6"
                      strokeOpacity="0.7"
                    />
                  )}

                  {/* Glossy Rose vs Cyan Gem */}
                  {occupant !== null && (
                    <g opacity={isProtectedOpponent ? 0.55 : 1}>
                      <circle
                        cx={x}
                        cy={y + 2}
                        r="14.5"
                        fill="#000000"
                        fillOpacity="0.45"
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r={isSelected ? 16 : 14.5}
                        fill={
                          occupant === 0
                            ? 'url(#morrisGemRose)'
                            : 'url(#morrisGemCyan)'
                        }
                        stroke={
                          isSelected
                            ? '#fde047'
                            : occupant === 0
                              ? '#fde68a'
                              : '#cffafe'
                        }
                        strokeWidth={isSelected ? 3 : 2}
                      />
                      {/* Specular Gem Highlight */}
                      <ellipse
                        cx={x - 4.5}
                        cy={y - 5}
                        rx="4.2"
                        ry="2.6"
                        fill="#ffffff"
                        fillOpacity="0.62"
                        transform={`rotate(-25 ${x - 4.5} ${y - 5})`}
                      />
                    </g>
                  )}

                  {/* Selected Piece Golden Halo */}
                  {isSelected && (
                    <circle
                      cx={x}
                      cy={y}
                      r="20.5"
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="2.4"
                      strokeDasharray="5 3"
                    />
                  )}

                  {/* Pulsing Crimson Capture Reticle */}
                  {isCapturable && (
                    <g>
                      <circle
                        cx={x}
                        cy={y}
                        r="20.5"
                        fill="#f43f5e"
                        fillOpacity="0.2"
                        stroke="#fb7185"
                        strokeWidth="3"
                        strokeDasharray="6 3"
                      />
                      <line
                        x1={x - 23}
                        y1={y}
                        x2={x - 16}
                        y2={y}
                        stroke="#fda4af"
                        strokeWidth="2"
                      />
                      <line
                        x1={x + 16}
                        y1={y}
                        x2={x + 23}
                        y2={y}
                        stroke="#fda4af"
                        strokeWidth="2"
                      />
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* 1.4s Zero-Blur Callout Ribbon */}
          {calloutRibbon && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-orange-500 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
              {calloutRibbon}
            </div>
          )}
        </section>

        {/* SLOT 2: PLAYERS, STAGE HUD & ON-DEMAND HINT CONTROLS */}
        <aside
          data-ui-slot="controls"
          className="w-full sm:w-[186px] min-[740px]:w-[218px] lg:w-[258px] shrink-0 sm:h-full rounded-2xl border border-amber-400/30 bg-[#1c0e0a]/95 p-2 [@media(min-height:520px)]:p-2.5 pb-2 [@media(min-height:520px)]:pb-11 flex flex-col justify-between gap-1.5 overflow-hidden"
        >
          {/* Top: Both Player Cards with 9 Unplaced Gem Pips */}
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-1.5 shrink-0">
            {renderPlayerCard(rosePlayer)}
            {renderPlayerCard(cyanPlayer)}
          </div>

          {/* Middle: Stage Badge + Live Guidance / On-Demand Hint Toast */}
          <div className="rounded-xl border border-amber-300/20 bg-black/35 px-2 py-1.5 space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-1">
              <span
                className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${stageMeta.badgeClass}`}
              >
                {stageMeta.label}
              </span>
              <span className="text-[10px] font-bold text-amber-200/80 tabular-nums">
                Lượt #{state.turnCount + 1}
              </span>
            </div>
            <div className="text-[10.5px] leading-snug font-bold text-amber-50/90 line-clamp-2">
              {activeHint ? (
                <span className="text-emerald-300">💡 {activeHint.reason}</span>
              ) : (
                state.statusText
              )}
            </div>
          </div>

          {/* Bottom: On-Demand 💡 Hint CTA + Quick Reactions + Chat + Rematch */}
          <div className="space-y-1.5 shrink-0">
            <button
              type="button"
              disabled={!isMyTurn || busy || isGameOver}
              onClick={handleRequestHint}
              data-morris-hint="true"
              className="w-full h-9 sm:h-10 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer shadow-[0_4px_14px_rgba(16,185,129,0.35)]"
            >
              <Lightbulb className="w-4 h-4 shrink-0" />
              <span>Gợi ý nước đi</span>
            </button>

            <div className="flex items-center gap-1">
              {REACTION_EMOJIS.slice(0, 3).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/20 border border-white/10 text-xs flex items-center justify-center cursor-pointer shrink-0"
                >
                  {emoji}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="flex-1 h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer min-w-0"
              >
                <MessageCircleHeart className="w-3 h-3 shrink-0" />
                <span className="truncate">Chat</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRematch}
                className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>Mới</span>
              </button>
            </div>
          </div>
        </aside>

        {/* GAME OVER MODAL (pb-16 clearance so floating badges never overlap) */}
        {isGameOver && (
          <div className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-3 pb-16">
            <div className="w-full max-w-md rounded-3xl border border-amber-300/60 bg-gradient-to-b from-[#331a11] to-[#160b07] p-4 sm:p-5 text-center shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 mb-2">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white">
                {winnerPlayer ? `${winnerPlayer.name} Vô Địch Cờ Chín Quân!` : 'Kết Thúc Trận Đấu!'}
              </h2>
              <p className="text-xs sm:text-sm text-amber-200 mt-0.5">{state.statusText}</p>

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
                      <div className="text-base font-black text-amber-200">
                        Còn {p.piecesOnBoard} quân
                      </div>
                      <div className="text-[10px] text-amber-100/80">
                        Cối xay: {p.millsFormed} · Bắt: {p.capturesScored}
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
                  className="px-4 h-10 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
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
            <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl border border-amber-300/40 bg-[#23120c] p-4 sm:p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-base sm:text-lg font-black text-amber-200">
                  🔷 Luật Cờ Chín Quân Hoàng Gia
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-amber-50/90 list-disc pl-4">
                <li>
                  <strong className="text-amber-300">📍 Giai đoạn 1 — Đặt Quân:</strong> Hai người lần lượt đặt đủ <strong>9 viên ngọc</strong> (Hồng vs Xanh) lên bất kỳ nút trống nào trong 24 giao điểm.
                </li>
                <li>
                  <strong className="text-sky-300">🔄 Giai đoạn 2 — Di Chuyển:</strong> Khi đặt xong 9 quân, chạm chọn quân của mình rồi trượt sang nút trống nối kề cạnh.
                </li>
                <li>
                  <strong className="text-orange-300">⚡ Lập Cối Xay (Mill) &amp; Bắt Quân:</strong> Xếp thẳng hàng <strong>3 quân liên tiếp</strong> trên 1 đường kẻ sẽ phát tia vàng và cho phép <strong>bắt ngay 1 quân đối thủ</strong> (ưu tiên bắt quân lẻ ngoài Cối Xay trừ khi mọi quân địch đều nằm trong Cối Xay!).
                </li>
                <li>
                  <strong className="text-emerald-300">✨ Bay Tự Do (3 quân) &amp; Thắng Cuộc:</strong> Khi chỉ còn đúng <strong>3 quân</strong>, bạn được phép <strong>bay nhảy tới mọi nút trống</strong>! Thắng ngay khi đối thủ chỉ còn <strong>2 quân</strong> hoặc bị <strong>khóa sạch nước đi</strong>!
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#1c0e0a] border-l border-amber-300/20 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-amber-200">💬 Trò chuyện Cờ Chín Quân</span>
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
                <div className="text-center text-xs text-amber-200/60 mt-8">
                  Chưa có tin nhắn. Lập thế Cối Xay xoay vòng thôi nào!
                </div>
              ) : (
                snapshot.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-2.5 py-1.5 text-xs ${
                      msg.senderId === myPlayerId
                        ? 'bg-amber-600/35 border border-amber-300/35 ml-5'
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
                className="flex-1 h-8 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="h-8 w-8 rounded-lg bg-amber-600 hover:bg-amber-500 text-white flex items-center justify-center cursor-pointer"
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
