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
  computeBackgammonPipCount,
  findBestBackgammonMove,
  getBackgammonCurrentPlayer,
  getBackgammonPlayer,
  getLegalBackgammonMoves,
  type BackgammonAction,
  type BackgammonFrom,
  type BackgammonMove,
  type BackgammonPlayer,
  type BackgammonState,
  type BackgammonTo,
} from '../../../../../packages/shared/src/games/backgammon/index';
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

export interface BackgammonGameProps {
  snapshot: RoomSnapshot;
  state: BackgammonState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: BackgammonAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const TOP_LEFT_POINTS = [12, 13, 14, 15, 16, 17] as const;
const TOP_RIGHT_POINTS = [18, 19, 20, 21, 22, 23] as const;
const BOT_LEFT_POINTS = [11, 10, 9, 8, 7, 6] as const;
const BOT_RIGHT_POINTS = [5, 4, 3, 2, 1, 0] as const;

const MINI_PIP_POSITIONS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function MiniDie({ value, active }: { value: number; active: boolean }) {
  const pips = MINI_PIP_POSITIONS[value] ?? MINI_PIP_POSITIONS[1];
  return (
    <div
      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border-2 p-1 grid grid-cols-3 grid-rows-3 place-items-center transition-all ${
        active
          ? 'bg-gradient-to-b from-amber-50 to-amber-200 border-amber-400 shadow-md scale-100'
          : 'bg-slate-800/70 border-white/15 opacity-40 scale-90'
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`rounded-full ${
            pips.includes(idx)
              ? value === 1
                ? 'w-2 h-2 bg-rose-600'
                : 'w-1.5 h-1.5 bg-slate-900'
              : 'w-1 h-1 opacity-0'
          }`}
        />
      ))}
    </div>
  );
}

function formatPointName(pos: BackgammonFrom | BackgammonTo): string {
  if (pos === 'bar') return 'Thanh Bar';
  if (pos === 'off') return 'Về Đích';
  return `ô ${pos + 1}`;
}

export function BackgammonGame({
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
}: BackgammonGameProps) {
  const [busy, setBusy] = useState(false);
  const [selectedFrom, setSelectedFrom] = useState<BackgammonFrom | null>(null);
  const [hintMove, setHintMove] = useState<BackgammonMove | null>(null);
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

  const currentPlayer = getBackgammonCurrentPlayer(state);
  const myPlayer = getBackgammonPlayer(state, myPlayerId) ?? state.players[0];
  const rosePlayer = state.players.find((p) => p.side === 0) ?? state.players[0];
  const cyanPlayer = state.players.find((p) => p.side === 1) ?? state.players[1];

  const isMyTurn =
    state.phase === 'playing' &&
    (isLocalHotSeat ? !currentPlayer.isBot : currentPlayer.id === myPlayerId);

  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayer?.id;
  const unreadChatCount = showChat ? 0 : Math.max(0, snapshot.chat.length - readChatCount);

  const allLegalMoves = useMemo(() => {
    if (!isMyTurn || state.turnStage !== 'moving') return [];
    return getLegalBackgammonMoves(
      state.points,
      state.bar,
      currentPlayer.side,
      state.remainingDice,
    );
  }, [currentPlayer.side, isMyTurn, state.bar, state.points, state.remainingDice, state.turnStage]);

  const legalOriginsSet = useMemo(() => {
    const s = new Set<BackgammonFrom>();
    for (const m of allLegalMoves) s.add(m.from);
    return s;
  }, [allLegalMoves]);

  const movesFromSelected = useMemo(() => {
    if (selectedFrom === null) return [];
    return allLegalMoves.filter((m) => m.from === selectedFrom);
  }, [allLegalMoves, selectedFrom]);

  const destMoveMap = useMemo(() => {
    const map = new Map<BackgammonTo, BackgammonMove>();
    for (const m of movesFromSelected) {
      // If multiple dice reach 'off', prefer smallest valid die to save big dice
      const existing = map.get(m.to);
      if (!existing || m.dieValue < existing.dieValue) {
        map.set(m.to, m);
      }
    }
    return map;
  }, [movesFromSelected]);

  const rosePips = useMemo(
    () => computeBackgammonPipCount(state.points, state.bar, 0),
    [state.bar, state.points],
  );
  const cyanPips = useMemo(
    () => computeBackgammonPipCount(state.points, state.bar, 1),
    [state.bar, state.points],
  );

  // Auto-select Bar when active player has checkers on Bar; reset otherwise on move change
  useEffect(() => {
    setHintMove(null);
    if (isMyTurn && state.turnStage === 'moving' && state.bar[currentPlayer.side] > 0) {
      setSelectedFrom('bar');
    } else {
      setSelectedFrom(null);
    }
  }, [currentPlayer.side, isMyTurn, state.bar, state.moveCount, state.turnCount, state.turnStage]);

  // 1.4s zero-blur Callout Ribbon & SFX
  useEffect(() => {
    if (!state.lastBanner) return;
    const key = `${state.turnCount}_${state.moveCount}_${state.phase}_${state.lastBanner}`;
    if (lastBannerKeyRef.current === key) return;
    lastBannerKeyRef.current = key;

    setCalloutRibbon(state.lastBanner);
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);

    if (state.lastBanner.includes('ĐÁ QUÂN') || state.lastBanner.includes('ĐÔI')) {
      soundManager.playBigHit();
      triggerHaptic('success');
    } else if (state.lastBanner.includes('VỀ ĐÍCH')) {
      soundManager.playCorrect();
      triggerHaptic('medium');
    } else if (state.lastBanner.includes('BỊ CHẶN')) {
      soundManager.playAlert();
    }
  }, [state.lastBanner, state.moveCount, state.phase, state.turnCount]);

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
    if (showChat) setReadChatCount(snapshot.chat.length);
  }, [showChat, snapshot.chat.length]);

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

  const dispatchAction = useCallback(
    async (action: BackgammonAction) => {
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

  const handleRollDice = useCallback(() => {
    if (!isMyTurn || busy || state.turnStage !== 'rolling') return;
    soundManager.playDice();
    triggerHaptic('light');
    void dispatchAction({ type: 'ROLL_DICE', playerId: currentPlayer.id });
  }, [busy, currentPlayer.id, dispatchAction, isMyTurn, state.turnStage]);

  const executeMove = useCallback(
    (move: BackgammonMove) => {
      if (!isMyTurn || busy) return;
      soundManager.playStone();
      triggerHaptic(move.isHit ? 'medium' : 'light');
      setSelectedFrom(null);
      setHintMove(null);
      setHintToast(null);
      void dispatchAction({
        type: 'MOVE_CHECKER',
        playerId: currentPlayer.id,
        from: move.from,
        dieValue: move.dieValue,
      });
    },
    [busy, currentPlayer.id, dispatchAction, isMyTurn],
  );

  const handlePointClick = useCallback(
    (pointIdx: number) => {
      if (!isMyTurn || busy || state.turnStage !== 'moving') return;

      // 1. Clicking a highlighted destination executes the move!
      const targetMove = destMoveMap.get(pointIdx);
      if (targetMove) {
        executeMove(targetMove);
        return;
      }

      // 2. Clicking a legal origin selects it (or executes immediately if re-clicking sole move)
      if (legalOriginsSet.has(pointIdx)) {
        if (selectedFrom === pointIdx && destMoveMap.size === 1) {
          const only = Array.from(destMoveMap.values())[0];
          if (only) executeMove(only);
          return;
        }
        soundManager.playCardDeal();
        triggerHaptic('light');
        setSelectedFrom(pointIdx);
        return;
      }

      setSelectedFrom(state.bar[currentPlayer.side] > 0 ? 'bar' : null);
    },
    [
      busy,
      currentPlayer.side,
      destMoveMap,
      executeMove,
      isMyTurn,
      legalOriginsSet,
      selectedFrom,
      state.bar,
      state.turnStage,
    ],
  );

  const handleBarClick = useCallback(() => {
    if (!isMyTurn || busy || state.turnStage !== 'moving') return;
    if (legalOriginsSet.has('bar')) {
      soundManager.playCardDeal();
      setSelectedFrom('bar');
    }
  }, [busy, isMyTurn, legalOriginsSet, state.turnStage]);

  const handleBearOffClick = useCallback(() => {
    if (!isMyTurn || busy || state.turnStage !== 'moving') return;
    const offMove = destMoveMap.get('off');
    if (offMove) {
      executeMove(offMove);
    }
  }, [busy, destMoveMap, executeMove, isMyTurn, state.turnStage]);

  const handleRequestHint = useCallback(() => {
    if (!isMyTurn || busy || state.turnStage !== 'moving') return;
    const best = findBestBackgammonMove(state);
    if (!best) return;
    soundManager.playCorrect();
    triggerHaptic('light');
    setSelectedFrom(best.from);
    setHintMove(best);
    setHintToast(
      `Gợi ý: ${formatPointName(best.from)} → ${formatPointName(best.to)} (xúc xắc ${best.dieValue})`,
    );
    if (hintToastTimerRef.current !== null) window.clearTimeout(hintToastTimerRef.current);
    hintToastTimerRef.current = window.setTimeout(() => {
      setHintToast(null);
      hintToastTimerRef.current = null;
    }, 2600);
  }, [busy, isMyTurn, state]);

  const handleRematch = useCallback(() => {
    soundManager.playCorrect();
    void dispatchAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId });
  }, [dispatchAction, myPlayer?.id, myPlayerId]);

  // Keyboard Space to roll dice
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || showRules || showChat) return;
      if (e.code === 'Space' && isMyTurn && state.turnStage === 'rolling') {
        e.preventDefault();
        handleRollDice();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRollDice, isMyTurn, showChat, showRules, state.turnStage]);

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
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

  const renderPointTriangle = (pointIdx: number, row: 'top' | 'bottom') => {
    const raw = state.points[pointIdx] ?? 0;
    const ownerSide = raw > 0 ? 0 : raw < 0 ? 1 : null;
    const count = Math.abs(raw);
    const isLight = pointIdx % 2 === 1;
    const isSelected = selectedFrom === pointIdx;
    const isOrigin = legalOriginsSet.has(pointIdx);
    const destMove = destMoveMap.get(pointIdx);
    const isHintDest = hintMove?.to === pointIdx;
    const isLastTo = state.lastMove?.to === pointIdx;
    const visibleCheckers = Math.min(count, 4);

    return (
      <button
        key={pointIdx}
        type="button"
        data-bg-point={pointIdx}
        onClick={() => handlePointClick(pointIdx)}
        className={`relative flex-1 h-full flex flex-col items-center px-[1px] transition-all select-none ${
          row === 'top' ? 'justify-start pt-0.5' : 'justify-end pb-0.5'
        } ${
          isOrigin || destMove ? 'cursor-pointer' : 'cursor-default'
        } ${
          isSelected
            ? 'bg-amber-400/20 ring-1 ring-amber-300 z-10'
            : isHintDest
              ? 'bg-emerald-400/25 ring-2 ring-emerald-300 z-10'
              : destMove
                ? 'bg-emerald-400/18 ring-1 ring-emerald-300/80 z-10'
                : isLastTo
                  ? 'bg-amber-300/10'
                  : ''
        }`}
      >
        {/* Crisp SVG Triangle Point Spire */}
        <svg
          viewBox="0 0 40 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <polygon
            points={row === 'top' ? '2,0 38,0 20,112' : '2,120 38,120 20,8'}
            fill={
              destMove
                ? '#10b981'
                : isLight
                  ? '#e6cfa8'
                  : '#8c2d23'
            }
            opacity={destMove ? 0.42 : 0.88}
          />
        </svg>

        {/* Checkers Stack (max 4 visible + badge when > 4) */}
        <div
          className={`relative z-10 flex items-center ${
            row === 'top' ? 'flex-col' : 'flex-col-reverse'
          } gap-[1px] sm:gap-[2px]`}
        >
          {Array.from({ length: visibleCheckers }).map((_, idx) => {
            const isTopOfStack = idx === visibleCheckers - 1;
            const showCount = isTopOfStack && count > 4;
            return (
              <div
                key={idx}
                className={`w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 rounded-full border-2 flex items-center justify-center text-[9px] font-black shadow-md transition-transform ${
                  ownerSide === 0
                    ? 'bg-gradient-to-b from-rose-400 to-rose-700 border-amber-200 text-white'
                    : 'bg-gradient-to-b from-sky-300 to-blue-700 border-cyan-100 text-white'
                } ${isSelected && isTopOfStack ? 'scale-110 ring-2 ring-amber-300' : ''}`}
              >
                {showCount ? count : ''}
              </div>
            );
          })}
        </div>

        {/* Legal Destination Die Pill */}
        {destMove && (
          <span
            className={`pointer-events-none absolute z-20 px-1.5 py-0.2 rounded-full bg-emerald-500 border border-white text-[9px] font-black text-white shadow ${
              row === 'top' ? 'bottom-1' : 'top-1'
            }`}
          >
            {destMove.isHit ? `💥${destMove.dieValue}` : destMove.dieValue}
          </span>
        )}
      </button>
    );
  };

  const renderPlayerCard = (player: BackgammonPlayer | undefined, pips: number) => {
    if (!player) return null;
    const av = getAvatarById(player.avatarId);
    const active = state.phase === 'playing' && currentPlayer.id === player.id;
    const isRose = player.side === 0;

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
          <span className="text-[10.5px] font-black text-amber-200 shrink-0 tabular-nums">
            {player.borneOff}/{state.checkersPerSide}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between text-[9.5px] font-bold text-amber-100/80">
          <span>Pip: {pips}</span>
          <span>{state.bar[player.side] > 0 ? `Bar: ${state.bar[player.side]}` : isRose ? '24→1' : '1→24'}</span>
        </div>
      </div>
    );
  };

  const winnerPlayer = state.winnerId ? getBackgammonPlayer(state, state.winnerId) : null;
  const canBearOffNow = destMoveMap.has('off');

  // Build visual dice chips showing remaining vs spent dice
  const displayDiceList = useMemo(() => {
    if (!state.rolledDice) return [];
    const [d1, d2] = state.rolledDice;
    const full = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
    const pool = [...state.remainingDice];
    return full.map((val, i) => {
      const idx = pool.indexOf(val);
      const isActive = idx !== -1;
      if (isActive) pool.splice(idx, 1);
      return { key: `${i}-${val}`, val, active: isActive };
    });
  }, [state.remainingDice, state.rolledDice]);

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
              <span className="hidden md:inline">Sảnh</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-amber-200 truncate">
            <span>🏛️</span>
            <span className="hidden md:inline">Cờ Backgammon</span>
            <span className="hidden min-[440px]:inline md:hidden">Backgammon</span>
            <span className="hidden md:inline px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-300/45 text-amber-100 shrink-0">
            Pip {rosePips} vs {cyanPips}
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
            title="Luật Cờ Backgammon"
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

        {/* SLOT 1: CARVED WALNUT & IVORY 24-POINT BACKGAMMON BOARD */}
        <section
          data-ui-slot="board"
          className="relative flex-1 min-w-0 min-h-0 rounded-2xl border-2 border-amber-400/55 bg-[#29150e] p-1.5 sm:p-2 flex items-stretch gap-1 sm:gap-1.5 overflow-hidden shadow-2xl"
        >
          {/* Left Board Half (Outer Board: 12..17 Top, 11..6 Bottom) */}
          <div className="flex-1 min-w-0 h-full rounded-xl border border-amber-300/25 bg-[#3c2116] flex flex-col justify-between overflow-hidden">
            <div className="flex-1 min-h-0 flex items-stretch">
              {TOP_LEFT_POINTS.map((pt) => renderPointTriangle(pt, 'top'))}
            </div>
            <div className="h-2 sm:h-3 shrink-0" />
            <div className="flex-1 min-h-0 flex items-stretch">
              {BOT_LEFT_POINTS.map((pt) => renderPointTriangle(pt, 'bottom'))}
            </div>
          </div>

          {/* Central BAR Divider */}
          <button
            type="button"
            data-bg-bar="true"
            onClick={handleBarClick}
            className={`w-7 sm:w-9 shrink-0 h-full rounded-xl border bg-[#22100a] flex flex-col items-center justify-around py-2 transition ${
              selectedFrom === 'bar'
                ? 'border-amber-300 ring-2 ring-amber-300 cursor-pointer'
                : legalOriginsSet.has('bar')
                  ? 'border-emerald-300 ring-1 ring-emerald-300 cursor-pointer'
                  : 'border-amber-400/30 cursor-default'
            }`}
            title="Thanh Bar (quân bị đá)"
          >
            <div className="flex flex-col items-center gap-0.5">
              <span className="text-[8px] font-black text-sky-300">BAR</span>
              {state.bar[1] > 0 && (
                <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-gradient-to-b from-sky-300 to-blue-700 border-2 border-cyan-100 text-[10px] font-black text-white flex items-center justify-center">
                  {state.bar[1]}
                </span>
              )}
            </div>
            <div className="flex flex-col items-center gap-0.5">
              {state.bar[0] > 0 && (
                <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-gradient-to-b from-rose-400 to-rose-700 border-2 border-amber-200 text-[10px] font-black text-white flex items-center justify-center">
                  {state.bar[0]}
                </span>
              )}
              <span className="text-[8px] font-black text-rose-300">BAR</span>
            </div>
          </button>

          {/* Right Board Half (Home Boards: 18..23 Top Cyan, 5..0 Bottom Rose) */}
          <div className="flex-1 min-w-0 h-full rounded-xl border border-amber-300/25 bg-[#3c2116] flex flex-col justify-between overflow-hidden">
            <div className="flex-1 min-h-0 flex items-stretch">
              {TOP_RIGHT_POINTS.map((pt) => renderPointTriangle(pt, 'top'))}
            </div>
            <div className="h-2 sm:h-3 shrink-0" />
            <div className="flex-1 min-h-0 flex items-stretch">
              {BOT_RIGHT_POINTS.map((pt) => renderPointTriangle(pt, 'bottom'))}
            </div>
          </div>

          {/* Right Bear-Off Tray (🏁 Về Đích) */}
          <button
            type="button"
            data-bg-bearoff="true"
            disabled={!canBearOffNow}
            onClick={handleBearOffClick}
            className={`w-9 sm:w-11 shrink-0 h-full rounded-xl border flex flex-col items-center justify-between py-2 px-0.5 transition ${
              canBearOffNow
                ? 'bg-emerald-600/35 border-emerald-300 ring-2 ring-emerald-300 cursor-pointer'
                : 'bg-[#1f0f09] border-amber-400/25 cursor-default'
            }`}
            title="Khay Về Đích"
          >
            <div className="text-center">
              <div className="text-[8px] font-black text-sky-300">XANH</div>
              <div className="text-xs font-black text-white">{state.borneOff[1]}</div>
            </div>
            <div className="text-center">
              <div className="text-sm leading-none">🏁</div>
              <div className="text-[8px] font-black text-amber-200 mt-0.5">ĐÍCH</div>
            </div>
            <div className="text-center">
              <div className="text-xs font-black text-white">{state.borneOff[0]}</div>
              <div className="text-[8px] font-black text-rose-300">HỒNG</div>
            </div>
          </button>

          {/* 1.4s Zero-Blur Callout Ribbon */}
          {calloutRibbon && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-orange-500 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
              {calloutRibbon}
            </div>
          )}
        </section>

        {/* SLOT 2: PIP RACE, DICE TRAY & CONTROLS */}
        <aside
          data-ui-slot="controls"
          className="w-full sm:w-[228px] md:w-[264px] shrink-0 sm:h-full rounded-2xl border border-amber-400/30 bg-[#1c0e0a]/95 p-2 sm:p-2.5 pb-2 [@media(min-height:520px)]:pb-11 flex flex-col justify-between gap-1.5 overflow-hidden"
        >
          {/* Top: Pip-Count & Borne-Off Scoreboard */}
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-1.5 shrink-0">
            {renderPlayerCard(rosePlayer, rosePips)}
            {renderPlayerCard(cyanPlayer, cyanPips)}
          </div>

          {/* Middle: Active Rolled Dice & Live Status / Hint */}
          <div className="rounded-xl border border-amber-300/20 bg-black/35 px-2 py-1.5 space-y-1 shrink-0">
            <div className="flex items-center justify-center gap-1.5 min-h-[36px]">
              {displayDiceList.length > 0 ? (
                displayDiceList.map((d) => (
                  <MiniDie key={d.key} value={d.val} active={d.active} />
                ))
              ) : (
                <span className="text-[10.5px] font-bold text-amber-200/80">
                  Chờ tung xúc xắc...
                </span>
              )}
            </div>
            <div className="text-[10px] font-bold text-center truncate text-amber-100/90">
              {hintToast ? (
                <span className="text-emerald-300">✨ {hintToast}</span>
              ) : (
                state.statusText
              )}
            </div>
          </div>

          {/* Bottom: Roll Dice / Hint CTA + Reactions + Chat + Rematch */}
          <div className="space-y-1.5 shrink-0">
            {state.turnStage === 'rolling' ? (
              <button
                type="button"
                disabled={!isMyTurn || busy}
                onClick={handleRollDice}
                data-bg-roll="true"
                className="w-full h-10 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-xs sm:text-sm shadow-[0_6px_18px_rgba(245,158,11,0.4)] inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer"
              >
                <span>🎲 Tung Xúc Xắc</span>
                <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-black/25 font-mono">
                  Space
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!isMyTurn || busy}
                onClick={handleRequestHint}
                data-bg-hint="true"
                className="w-full h-10 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-45 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer"
              >
                <Lightbulb className="w-4 h-4 shrink-0" />
                <span>Gợi ý nước đi</span>
              </button>
            )}

            <div className="flex items-center gap-1">
              {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="w-6 h-6 min-[740px]:w-7 min-[740px]:h-7 rounded-lg bg-white/8 hover:bg-white/20 border border-white/10 text-xs flex items-center justify-center cursor-pointer shrink-0"
                >
                  {emoji}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                title="Trò chuyện"
                className="flex-1 min-w-0 h-6 min-[740px]:h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <MessageCircleHeart className="w-3 h-3 shrink-0" />
                <span className="hidden min-[740px]:inline">Chat</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRematch}
                className="h-6 min-[740px]:h-7 px-1.5 min-[740px]:px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10px] min-[740px]:text-[10.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>Mới</span>
              </button>
            </div>
          </div>
        </aside>

        {/* GAME OVER MODAL (pb-16 so Dare Wheel never overlaps on 844x390) */}
        {isGameOver && (
          <div className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-3 pb-16">
            <div className="w-full max-w-md rounded-3xl border border-amber-300/60 bg-gradient-to-b from-[#331a11] to-[#160b07] p-4 sm:p-5 text-center shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 mb-2">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white">
                {winnerPlayer ? `${winnerPlayer.name} Vô Địch Backgammon!` : 'Kết Thúc Trận Đấu!'}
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
                        Về đích {p.borneOff}/10
                      </div>
                      <div className="text-[10px] text-amber-100/80">
                        Đá quân: {p.hitsScored} lần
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
                  🏛️ Luật Cờ Backgammon (10 Quân)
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
                  <strong className="text-rose-300">Quân Hồng</strong> đi theo chiều <strong>24 → 1</strong> về khu nhà góc dưới-phải;{' '}
                  <strong className="text-sky-300">Quân Xanh</strong> đi theo chiều <strong>1 → 24</strong> về góc trên-phải.
                </li>
                <li>
                  Tung 2 xúc xắc (nếu ra <strong className="text-amber-300">Đôi</strong> sẽ được đi <strong>4 nước</strong>!). Chạm vào ô có quân của mình để hiện các ô đích màu xanh lá.
                </li>
                <li>
                  <strong className="text-orange-300">💥 Đá quân (Hit):</strong> Không thể đi vào ô có từ <strong>2 quân địch trở lên</strong>, nhưng nếu ô chỉ có <strong>1 quân địch</strong>, bạn sẽ đá quân đó lên <strong>Thanh Bar</strong> (đối thủ buộc phải đưa quân từ Bar vào lại trước!).
                </li>
                <li>
                  <strong className="text-emerald-300">🏁 Về Đích:</strong> Khi cả 10 quân đã tụ về khu nhà (6 ô cuối), chạm vào khay <strong>ĐÍCH</strong> để đưa quân ra ngoài — ai về đủ <strong>10/10 quân</strong> trước thắng!
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#1c0e0a] border-l border-amber-300/20 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-amber-200">💬 Trò chuyện Backgammon</span>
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
                  Chưa có tin nhắn. Tung đôi 6-6 về đích siêu tốc nào!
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
