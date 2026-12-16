import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BATTLESHIP_FLEET,
  REACTION_EMOJIS,
  canPlaceBattleship,
  getAvatarById,
  getBattleshipCurrentPlayer,
  getBattleshipOpponent,
  getBattleshipPlayer,
  getNextBattleshipBotAction,
  type BattleshipAction,
  type BattleshipOrientation,
  type BattleshipPlacedShip,
  type BattleshipShipId,
  type BattleshipState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  Anchor,
  ArrowLeft,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  HelpCircle,
  History,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  RotateCw,
  Send,
  Shuffle,
  Skull,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface BattleshipGameProps {
  snapshot: RoomSnapshot;
  state: BattleshipState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: BattleshipAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const QUICK_REACTIONS: ReactionEmoji[] = ['❤️', '😂', '😱', '🔥', '💸', '🎉'];

function useSquareSize(ref: React.RefObject<HTMLDivElement | null>): number {
  const [size, setSize] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const side = Math.floor(Math.min(rect.width, rect.height));
      if (side > 0) setSize(side);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

function buildShipCellMap(ships: ReadonlyArray<BattleshipPlacedShip>): Map<string, BattleshipPlacedShip> {
  const map = new Map<string, BattleshipPlacedShip>();
  for (const s of ships) {
    for (const [r, c] of s.cells) {
      map.set(`${r},${c}`, s);
    }
  }
  return map;
}

export function BattleshipGame({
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
}: BattleshipGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const boardSize = state.settings.boardSize;

  const [selectedShipId, setSelectedShipId] = useState<BattleshipShipId>('carrier');
  const [orientation, setOrientation] = useState<BattleshipOrientation>('H');
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [chatTab, setChatTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [dismissedWinRound, setDismissedWinRound] = useState<number | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);
  const [hintTarget, setHintTarget] = useState<{
    row: number;
    col: number;
    label: string;
  } | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    key: number;
    text: string;
    tone: 'hit' | 'sunk';
  } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [revealLocalFleet, setRevealLocalFleet] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const leftWrapRef = useRef<HTMLDivElement>(null);
  const rightWrapRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedInviteTimerRef = useRef<number | null>(null);
  const prevChatLenRef = useRef<number>(snapshot.chat.length);
  const prevTurnCountRef = useRef<number>(state.turnCount);
  const celebratedRoundRef = useRef<string>('');
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );

  const leftPx = useSquareSize(leftWrapRef);
  const rightPx = useSquareSize(rightWrapRef);
  const syncedPx = leftPx > 0 && rightPx > 0 ? Math.min(leftPx, rightPx) : Math.max(leftPx, rightPx);

  const humanPlayersCount = useMemo(
    () => state.players.filter((p) => !p.isBot).length,
    [state.players]
  );
  const isLocalTwoHumans = mode === 'local' && humanPlayersCount >= 2;

  // Determine acting player cleanly (in local 2-human mode: unready player in setup, active turn player in battle)
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (state.phase === 'setup') {
      const unreadyHuman = state.players.find((p) => !p.isBot && !p.ready);
      if (unreadyHuman) return unreadyHuman.id;
    }
    if (state.phase === 'battle') {
      const curr = getBattleshipCurrentPlayer(state);
      if (curr && !curr.isBot) return curr.id;
    }
    const firstHuman = state.players.find((p) => !p.isBot);
    return firstHuman?.id ?? myPlayerId;
  }, [mode, myPlayerId, state]);

  const myPlayer = getBattleshipPlayer(state, actingPlayerId) ?? state.players[0];
  const opponent = getBattleshipOpponent(state, myPlayer.id) ?? state.players[1];
  const currentPlayer = getBattleshipCurrentPlayer(state);
  const isMyTurn = state.phase === 'battle' && currentPlayer.id === myPlayer.id;

  // Hide fleet by default during battle in 2-human local hot-seat so partner cannot peek
  const showMyShips = state.phase !== 'battle' || !isLocalTwoHumans || revealLocalFleet;

  useEffect(() => {
    setRevealLocalFleet(false);
  }, [actingPlayerId, state.phase, state.round]);

  // Auto-select next unplaced ship after placing one
  useEffect(() => {
    if (state.phase !== 'setup') return;
    const placedIds = new Set(myPlayer.ships.map((s) => s.shipId));
    if (placedIds.has(selectedShipId)) {
      const nextUnplaced = BATTLESHIP_FLEET.find((s) => !placedIds.has(s.id));
      if (nextUnplaced) setSelectedShipId(nextUnplaced.id);
    }
  }, [myPlayer.ships, selectedShipId, state.phase]);

  // Unmount cleanup for toast & invite copy timers
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (copiedInviteTimerRef.current !== null) window.clearTimeout(copiedInviteTimerRef.current);
    };
  }, []);

  // Keyboard accessibility: Esc closes modals/drawers/hint; 'R' rotates ship in setup; 'H' hints in battle
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRulesModal) {
          setShowRulesModal(false);
          return;
        }
        if (showChatDrawer) {
          setShowChatDrawer(false);
          return;
        }
        if (state.phase === 'game_over' && dismissedWinRound !== state.round) {
          setDismissedWinRound(state.round);
          return;
        }
        if (hintTarget) {
          setHintTarget(null);
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (state.phase === 'setup' && (e.key === 'r' || e.key === 'R')) {
        setOrientation((o) => (o === 'H' ? 'V' : 'H'));
      } else if ((e.key === 'h' || e.key === 'H') && state.phase === 'battle' && isMyTurn) {
        e.preventDefault();
        handleRequestHint();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Sync fullscreen state
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Clear radar hint on turn/phase change
  useEffect(() => {
    setHintTarget(null);
  }, [state.turnCount, state.phase, isMyTurn]);

  useEffect(() => {
    if (!hintTarget) return;
    const t = window.setTimeout(() => setHintTarget(null), 3500);
    return () => window.clearTimeout(t);
  }, [hintTarget]);

  useEffect(() => {
    if (!calloutRibbon) return;
    const t = window.setTimeout(() => setCalloutRibbon(null), 1400);
    return () => window.clearTimeout(t);
  }, [calloutRibbon]);

  // Shot sound & 1.4s callout ribbon feedback
  useEffect(() => {
    if (state.turnCount > prevTurnCountRef.current && state.lastShot) {
      if (state.lastShot.sunkShipId) {
        soundManager.playBuild();
        setCalloutRibbon({
          key: state.turnCount,
          text: '🔥 ĐÁNH CHÌM CHIẾN HẠM!',
          tone: 'sunk',
        });
      } else if (state.lastShot.result === 'hit') {
        soundManager.playCoin();
        setCalloutRibbon({
          key: state.turnCount,
          text: '💥 TRÚNG TÀU ĐỊCH!',
          tone: 'hit',
        });
      } else {
        soundManager.playDice();
      }
    }
    prevTurnCountRef.current = state.turnCount;
  }, [state.turnCount, state.lastShot]);

  // Victory confetti & sound
  useEffect(() => {
    if (state.phase !== 'game_over') return;
    const key = `${state.round}_${state.winnerId ?? ''}`;
    if (celebratedRoundRef.current === key) return;
    celebratedRoundRef.current = key;
    setDismissedWinRound(null);

    soundManager.playWin();
    try {
      confetti({
        particleCount: 105,
        spread: 80,
        origin: { y: 0.58 },
        colors: ['#38BDF8', '#0EA5E9', '#FBBF24', '#FF6B8B', '#34D399'],
      });
    } catch {
      // ignore in headless environments
    }
  }, [state.phase, state.round, state.winnerId]);

  // Unread chat count
  useEffect(() => {
    if (snapshot.chat.length > prevChatLenRef.current && !showChatDrawer) {
      setUnreadChat((n) => n + (snapshot.chat.length - prevChatLenRef.current));
    }
    prevChatLenRef.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChatDrawer]);

  useEffect(() => {
    if (showChatDrawer) {
      setUnreadChat(0);
      if (chatTab === 'chat') {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [showChatDrawer, chatTab, snapshot.chat.length]);

  // Floating reactions
  useEffect(() => {
    const fresh: Array<ReactionEvent & { leftPct: number }> = [];
    for (const r of snapshot.recentReactions) {
      if (!seenReactionIds.current.has(r.id)) {
        seenReactionIds.current.add(r.id);
        fresh.push({ ...r, leftPct: 14 + Math.floor(Math.random() * 72) });
      }
    }
    if (fresh.length === 0) return;
    soundManager.playReaction();
    setFloatingReactions((prev) => [...prev, ...fresh]);

    const timer = setTimeout(() => {
      const ids = new Set(fresh.map((f) => f.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2700);
    return () => clearTimeout(timer);
  }, [snapshot.recentReactions]);

  const showTempToast = (msg: string, durationMs = 2600) => {
    setToastError(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastError(null);
    }, durationMs);
  };

  const handleRequestHint = () => {
    if (state.phase !== 'battle' || !isMyTurn) return;
    const botState: BattleshipState = {
      ...state,
      players: state.players.map((p, idx) => ({
        ...p,
        isBot: idx === state.currentPlayerIndex,
      })),
    };
    const rec = getNextBattleshipBotAction(botState);
    if (!rec || rec.type !== 'FIRE_SHOT') {
      soundManager.playAlert();
      showTempToast('Không tìm thấy tọa độ gợi ý.', 2200);
      return;
    }
    const coordLabel = `${String.fromCharCode(65 + rec.col)}${rec.row + 1}`;
    setHintTarget({
      row: rec.row,
      col: rec.col,
      label: `💡 Radar gợi ý: Bắn ô (${coordLabel})!`,
    });
    soundManager.playCard();
  };

  const dispatchAction = async (action: BattleshipAction) => {
    if (action.type === 'FIRE_SHOT') {
      setHintTarget(null);
    }
    const res = await onAction(action);
    if (!res.ok && res.error) {
      soundManager.playAlert();
      showTempToast(res.error, 2800);
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore unsupported browsers
    }
  };

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore
    }
    setCopiedInvite(true);
    if (copiedInviteTimerRef.current !== null) {
      window.clearTimeout(copiedInviteTimerRef.current);
    }
    copiedInviteTimerRef.current = window.setTimeout(() => {
      copiedInviteTimerRef.current = null;
      setCopiedInvite(false);
    }, 2000);
  };

  const handleSendChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    void onSendChat(chatText);
    setChatText('');
  };

  const myShipMap = useMemo(() => buildShipCellMap(myPlayer.ships), [myPlayer.ships]);
  const opponentShipMap = useMemo(() => buildShipCellMap(opponent.ships), [opponent.ships]);

  // Setup placement preview cells
  const previewCheck = useMemo(() => {
    if (state.phase !== 'setup' || myPlayer.ready || !hoverCell) return null;
    const [r, c] = hoverCell;
    return canPlaceBattleship(myPlayer.ships, selectedShipId, r, c, orientation, boardSize);
  }, [state.phase, myPlayer.ready, myPlayer.ships, hoverCell, selectedShipId, orientation, boardSize]);

  const previewCellSet = useMemo(() => {
    const set = new Set<string>();
    if (!previewCheck) return set;
    for (const [r, c] of previewCheck.cells) {
      set.add(`${r},${c}`);
    }
    return set;
  }, [previewCheck]);

  const myAliveShips = myPlayer.ships.filter((s) => !s.sunk).length;
  const oppAliveShips = opponent.ships.filter((s) => !s.sunk).length;
  const winnerPlayer = state.winnerId ? getBattleshipPlayer(state, state.winnerId) : undefined;
  const showWinModal = state.phase === 'game_over' && dismissedWinRound !== state.round;
  const cellIconPx = syncedPx > 0 ? Math.max(10, Math.floor((syncedPx / boardSize) * 0.56)) : 12;

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col text-white select-none relative">
      <GameTable3DBackdrop
        preset="ocean_radar"
        celebrate={state.phase === 'game_over'}
      />

      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-10 sm:h-11 [@media(max-height:460px)]:h-9 shrink-0 bg-[#051423] border-b border-sky-400/25 px-2 sm:px-3 lg:px-4 flex items-center justify-between gap-1.5 sm:gap-2 z-30 overflow-hidden"
      >
        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-200 transition cursor-pointer shrink-0"
            title="Rời phòng"
            aria-label="Rời phòng"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <span className="font-black text-xs sm:text-sm text-sky-100 whitespace-nowrap shrink-0">
            🚢 Bắn Tàu<span className="hidden md:inline"> Hải Chiến</span>
          </span>
          <span className="text-[10px] sm:text-xs font-black px-1.5 py-0.5 rounded-lg bg-sky-500/25 border border-sky-400/35 text-sky-200 whitespace-nowrap shrink-0">
            #{snapshot.roomCode}
          </span>
          <span className="hidden lg:inline-flex items-center text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-amber-400/20 text-amber-200 whitespace-nowrap shrink-0">
            Ván {state.round}
          </span>
        </div>

        {/* Top Bar Fleet Pips — guaranteed single-line unclipped row */}
        <div className="hidden md:flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap shrink-0">
          <div
            className="flex items-center gap-0.5 sm:gap-1 px-1.5 lg:px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-400/25 whitespace-nowrap"
            title={`Hạm đội ${myPlayer.name}`}
          >
            <span className="text-xs leading-none shrink-0">
              {getAvatarById(myPlayer.avatarId).emoji}
            </span>
            <span className="hidden lg:inline text-[10px] text-sky-200 max-w-[78px] truncate">
              {myPlayer.name}:
            </span>
            {BATTLESHIP_FLEET.map((spec) => {
              const placed = myPlayer.ships.find((s) => s.shipId === spec.id);
              const sunk = placed?.sunk ?? false;
              return (
                <span
                  key={spec.id}
                  title={`${spec.name} (${spec.length} ô)`}
                  className={`text-[11px] lg:text-xs leading-none transition ${
                    sunk ? 'opacity-25 grayscale line-through' : ''
                  }`}
                >
                  {spec.emoji}
                </span>
              );
            })}
          </div>
          <span className="text-[10px] text-sky-400/60 font-black uppercase">vs</span>
          <div
            className="flex items-center gap-0.5 sm:gap-1 px-1.5 lg:px-2 py-0.5 rounded-lg bg-rose-500/15 border border-rose-400/25 whitespace-nowrap"
            title={`Hạm đội ${opponent.name}`}
          >
            <span className="text-xs leading-none shrink-0">
              {getAvatarById(opponent.avatarId).emoji}
            </span>
            <span className="hidden lg:inline text-[10px] text-rose-200 max-w-[78px] truncate">
              {opponent.name}:
            </span>
            {BATTLESHIP_FLEET.map((spec) => {
              const placed = opponent.ships.find((s) => s.shipId === spec.id);
              const sunk = placed?.sunk ?? false;
              return (
                <span
                  key={spec.id}
                  title={`${spec.name} (${spec.length} ô)`}
                  className={`text-[11px] lg:text-xs leading-none transition ${
                    sunk ? 'opacity-25 grayscale line-through' : ''
                  }`}
                >
                  {spec.emoji}
                </span>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-500/30 text-amber-200 animate-pulse whitespace-nowrap">
              Đang nối lại...
            </span>
          )}

          <GraphicsQualityToggle compact />

          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1 p-1.5 lg:px-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 font-extrabold text-[11px] transition cursor-pointer whitespace-nowrap"
              title="Copy link mời"
              aria-label="Sao chép link mời phòng Bắn Tàu"
            >
              {copiedInvite ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">{copiedInvite ? 'Đã copy!' : 'Mời'}</span>
            </button>
          )}

          {isHost && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 transition cursor-pointer"
              title="Về phòng chờ"
              aria-label="Về phòng chờ"
            >
              <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowChatDrawer((v) => !v)}
            className="relative inline-flex items-center gap-1 p-1.5 lg:px-2 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/35 text-rose-100 font-extrabold text-[11px] transition cursor-pointer whitespace-nowrap"
            title="Mở Chat & Nhật ký"
            aria-label="Mở khung trò chuyện và nhật ký Hải Chiến"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Chat</span>
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-amber-950 text-[9px] font-black flex items-center justify-center">
                {unreadChat > 9 ? '9+' : unreadChat}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 transition cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 transition cursor-pointer"
            title="Luật chơi Bắn Tàu"
            aria-label="Luật chơi Bắn Tàu Hải Chiến"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-sky-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Dual-Grid Landscape Arena */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-row items-stretch justify-center gap-1.5 sm:gap-3 p-1.5 sm:p-3 overflow-hidden">
        {/* LEFT COLUMN: Your 10x10 Ocean Fleet Grid */}
        <section
          data-ui-slot="board"
          data-ui-label="Biển Của Bạn"
          className="flex-1 min-w-0 h-full flex flex-col items-center gap-1 min-h-0"
        >
          <div className="h-6 sm:h-7 shrink-0 w-full flex items-center justify-center gap-2">
            <span className="text-[11px] sm:text-xs font-black text-sky-200 flex items-center gap-1 truncate">
              🌊 Hạm Đội Của {myPlayer.name}
            </span>
            <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-sky-500/25 border border-sky-400/35 text-sky-100">
              {state.phase === 'setup'
                ? `${myPlayer.ships.length}/5 tàu`
                : `${myAliveShips}/5 còn lại`}
            </span>
            {isLocalTwoHumans && state.phase === 'battle' && (
              <button
                type="button"
                onClick={() => setRevealLocalFleet((v) => !v)}
                aria-label={revealLocalFleet ? 'Ẩn vị trí hạm đội của bạn' : 'Xem vị trí hạm đội của bạn'}
                className="inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded-md bg-white/15 hover:bg-white/25 text-amber-200 cursor-pointer"
              >
                {revealLocalFleet ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                {revealLocalFleet ? 'Ẩn' : 'Xem'}
              </button>
            )}
          </div>

          <div
            ref={leftWrapRef}
            className="flex-1 min-h-0 w-full flex items-center justify-center"
          >
            <div
              style={
                syncedPx > 0
                  ? { width: `${syncedPx}px`, height: `${syncedPx}px` }
                  : undefined
              }
              onMouseLeave={() => setHoverCell(null)}
              className="h-full max-h-full max-w-full aspect-square rounded-2xl p-1 sm:p-1.5 bg-gradient-to-br from-[#0F4C81] via-[#0A355E] to-[#06223E] border-2 border-sky-400/45 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
            >
              <div
                className="w-full h-full rounded-xl overflow-hidden grid bg-[#072644]"
                style={{
                  gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${boardSize}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: boardSize * boardSize }, (_, idx) => {
                  const row = Math.floor(idx / boardSize);
                  const col = idx % boardSize;
                  const key = `${row},${col}`;
                  const ship = showMyShips ? myShipMap.get(key) : undefined;
                  const shot = myPlayer.incomingShots[idx];
                  const isPreview = previewCellSet.has(key);
                  const isBow = ship && ship.row === row && ship.col === col;
                  const isLastIncoming =
                    state.lastShot?.targetId === myPlayer.id &&
                    state.lastShot.row === row &&
                    state.lastShot.col === col;
                  const setupClickable = state.phase === 'setup' && !myPlayer.ready;

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!setupClickable}
                      onMouseEnter={() => setupClickable && setHoverCell([row, col])}
                      onClick={() => {
                        if (!setupClickable) return;
                        void dispatchAction({
                          type: 'PLACE_SHIP',
                          playerId: myPlayer.id,
                          shipId: selectedShipId,
                          row,
                          col,
                          orientation,
                        });
                      }}
                      className={`relative flex items-center justify-center border-[0.5px] border-sky-300/20 p-0 leading-none transition-colors ${
                        setupClickable ? 'cursor-pointer hover:bg-sky-400/30' : 'cursor-default'
                      } ${
                        isPreview
                          ? previewCheck?.ok
                            ? 'bg-emerald-400/55 ring-1 ring-inset ring-emerald-200'
                            : 'bg-rose-500/55 ring-1 ring-inset ring-rose-300'
                          : ship?.sunk
                            ? 'bg-rose-900/85 border-amber-400/70'
                            : ship
                              ? 'bg-sky-400/45 border-sky-200/55'
                              : shot === 1
                                ? 'bg-sky-300/15'
                                : ''
                      } ${isLastIncoming ? 'ring-2 ring-inset ring-amber-300 z-10' : ''}`}
                    >
                      {isLastIncoming && (
                        <>
                          <span
                            key={`bs-in-rip-${state.logs.length}`}
                            className={`pointer-events-none absolute inset-0 rounded-xs ring-2 anim-cell-ripple ${
                              shot === 2
                                ? 'ring-amber-300 bg-orange-500/35'
                                : 'ring-cyan-300 bg-sky-400/25'
                            }`}
                          />
                          <span
                            key={`bs-in-ping-${state.logs.length}`}
                            className={`pointer-events-none absolute inset-0.5 rounded-full border-2 animate-ping opacity-70 ${
                              shot === 2 ? 'border-rose-400' : 'border-cyan-300'
                            }`}
                          />
                        </>
                      )}
                      {shot === 2 ? (
                        <span
                          key={isLastIncoming ? `bs-in-hit-${state.logs.length}` : undefined}
                          style={{ fontSize: `${cellIconPx}px` }}
                          className={isLastIncoming ? 'anim-piece-drop' : 'animate-pop-in'}
                        >
                          {ship?.sunk ? '💀' : '🔥'}
                        </span>
                      ) : shot === 1 ? (
                        <span
                          key={isLastIncoming ? `bs-in-miss-${state.logs.length}` : undefined}
                          style={{ fontSize: `${Math.max(8, cellIconPx - 2)}px` }}
                          className={isLastIncoming ? 'anim-piece-drop opacity-95' : 'opacity-75'}
                        >
                          💧
                        </span>
                      ) : isBow ? (
                        <span style={{ fontSize: `${cellIconPx}px` }} className="drop-shadow-xs">
                          {ship.emoji}
                        </span>
                      ) : ship ? (
                        <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-xs bg-sky-100/70" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* CENTER TACTICAL STRIP */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Thao Tác"
          className="w-[84px] min-[740px]:w-[116px] lg:w-[144px] shrink-0 h-full flex flex-col items-center justify-between py-1 gap-1.5 z-10"
        >
          {/* Score Card */}
          <div className="w-full rounded-2xl bg-[#05182B]/95 border border-sky-400/35 shadow-md p-1.5 sm:p-2 text-center space-y-1">
            <div className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-sky-300/80">
              Tỉ Số
            </div>
            <div className="flex items-center justify-center gap-1.5 text-sm sm:text-lg font-black leading-none">
              <span className="text-sky-300">{state.scores[myPlayer.id] ?? 0}</span>
              <span className="text-white/35 text-xs">—</span>
              <span className="text-rose-300">{state.scores[opponent.id] ?? 0}</span>
            </div>
            <div className="text-[9px] font-bold text-sky-200/70 truncate">
              {getAvatarById(myPlayer.avatarId).emoji} vs {getAvatarById(opponent.avatarId).emoji}
            </div>
          </div>

          {/* Turn / Battle Status Pill */}
          <div className="w-full rounded-2xl bg-[#041424]/95 border border-sky-300/30 shadow-md p-1.5 sm:p-2 text-center">
            {state.phase === 'setup' ? (
              <div className="space-y-0.5">
                <Anchor className="w-4 h-4 mx-auto text-amber-300" />
                <div className="text-[10px] sm:text-xs font-black text-amber-200 leading-tight">
                  Bố Trí Hạm Đội
                </div>
              </div>
            ) : state.phase === 'battle' ? (
              <div className="space-y-0.5">
                <Crosshair
                  className={`w-4 h-4 mx-auto ${
                    isMyTurn ? 'text-rose-400 animate-spin' : 'text-sky-300/60'
                  }`}
                />
                <div
                  className={`text-[10px] sm:text-xs font-black leading-tight ${
                    isMyTurn ? 'text-amber-300' : 'text-sky-200/75'
                  }`}
                >
                  {isMyTurn ? 'Lượt Bạn Bắn!' : `Địch Đang Ngắm...`}
                </div>
                {state.settings.bonusTurnOnHit && isMyTurn && (
                  <div className="text-[9px] font-bold text-rose-300">Trúng = Bắn tiếp!</div>
                )}
                {isMyTurn && (
                  <button
                    type="button"
                    onClick={handleRequestHint}
                    aria-label="Radar gợi ý tọa độ bắn tốt nhất"
                    className="mt-1 w-full py-1 px-1.5 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/65 text-emerald-100 font-black text-[10px] sm:text-[11px] inline-flex items-center justify-center gap-0.5 active:scale-95 transition cursor-pointer"
                  >
                    <span>💡 Gợi ý bắn</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <Trophy className="w-4 h-4 mx-auto text-amber-300" />
                <div className="text-[10px] sm:text-xs font-black text-amber-200 leading-tight">
                  Kết Thúc!
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction({ type: 'REMATCH', playerId: myPlayer.id })
                  }
                  aria-label="Chơi ván Bắn Tàu mới"
                  className="w-full py-1 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-[10px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Ván mới
                </button>
              </div>
            )}
          </div>

          {/* Quick Emoji Reactions Grid */}
          <div className="w-full rounded-2xl bg-[#05182B]/95 border border-sky-400/30 shadow-md p-1.5">
            <div className="grid grid-cols-3 gap-0.5">
              {QUICK_REACTIONS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  title={`Thả ${em}`}
                  aria-label={`Thả biểu cảm ${em}`}
                  className="text-sm sm:text-base hover:scale-125 active:scale-90 transition py-0.5 cursor-pointer leading-none"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* RIGHT COLUMN: Setup Shipyard Panel OR Enemy 10x10 Radar Grid */}
        <section
          data-ui-slot="opponent"
          data-ui-label="Radar Đối Thủ"
          className="flex-1 min-w-0 h-full flex flex-col items-center gap-1 min-h-0"
        >
          {state.phase === 'setup' && !myPlayer.ready ? (
            <>
              <div className="h-6 sm:h-7 shrink-0 w-full flex items-center justify-center">
                <span className="text-[11px] sm:text-xs font-black text-amber-200">
                  ⚓ Chọn Tàu & Chạm Lên Biển Để Xếp
                </span>
              </div>

              <div
                ref={rightWrapRef}
                className="flex-1 min-h-0 w-full flex items-center justify-center"
              >
                <div className="w-full max-w-[360px] h-full max-h-[380px] rounded-2xl bg-[#071F36]/96 border-2 border-sky-400/45 p-2 sm:p-3 flex flex-col justify-between gap-1.5 overflow-hidden shadow-xl">
                  {/* 5 Ship Pills */}
                  <div className="space-y-1 flex-1 min-h-0 overflow-y-auto pr-0.5">
                    {BATTLESHIP_FLEET.map((spec) => {
                      const placed = myPlayer.ships.some((s) => s.shipId === spec.id);
                      const isSelected = selectedShipId === spec.id;
                      return (
                        <button
                          key={spec.id}
                          type="button"
                          onClick={() => setSelectedShipId(spec.id)}
                          aria-pressed={isSelected}
                          aria-label={`Chọn ${spec.name} dài ${spec.length} ô${placed ? ' (đã xếp)' : ''}`}
                          className={`w-full px-2 py-1 sm:py-1.5 rounded-xl border text-left flex items-center justify-between gap-1.5 transition cursor-pointer ${
                            isSelected
                              ? 'bg-sky-500/35 border-amber-300 ring-1 ring-amber-300/70'
                              : placed
                                ? 'bg-emerald-500/15 border-emerald-400/35 hover:bg-emerald-500/25'
                                : 'bg-white/5 border-white/15 hover:bg-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm sm:text-base leading-none">{spec.emoji}</span>
                            <span className="text-[11px] sm:text-xs font-black text-sky-50 truncate">
                              {spec.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <div className="flex gap-0.5">
                              {Array.from({ length: spec.length }).map((_, i) => (
                                <span
                                  key={i}
                                  className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-xs ${
                                    placed ? 'bg-emerald-400' : 'bg-sky-300/70'
                                  }`}
                                />
                              ))}
                            </div>
                            {placed && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Orientation + Randomize Controls */}
                  <div className="grid grid-cols-2 gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setOrientation((o) => (o === 'H' ? 'V' : 'H'))}
                      aria-label={orientation === 'H' ? 'Đang xếp ngang, chạm để xoay dọc' : 'Đang xếp dọc, chạm để xoay ngang'}
                      className="py-1.5 px-2 rounded-xl bg-white/10 hover:bg-white/20 border border-sky-300/30 text-sky-100 font-black text-[11px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer transition"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      {orientation === 'H' ? 'Ngang (↔)' : 'Dọc (↕)'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void dispatchAction({ type: 'RANDOMIZE_FLEET', playerId: myPlayer.id })
                      }
                      aria-label="Xếp hạm đội ngẫu nhiên"
                      className="py-1.5 px-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/35 border border-amber-300/50 text-amber-100 font-black text-[11px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer transition"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Xếp Ngẫu Nhiên
                    </button>
                  </div>

                  {/* Confirm Ready CTA */}
                  <button
                    type="button"
                    disabled={myPlayer.ships.length < BATTLESHIP_FLEET.length}
                    onClick={() =>
                      void dispatchAction({ type: 'CONFIRM_READY', playerId: myPlayer.id })
                    }
                    aria-label="Xác nhận sẵn sàng chiến đấu"
                    className={`w-full py-2 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shrink-0 transition ${
                      myPlayer.ships.length >= BATTLESHIP_FLEET.length
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-white shadow-lg cursor-pointer'
                        : 'bg-white/10 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    Sẵn Sàng Chiến Đấu! ({myPlayer.ships.length}/5)
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="h-6 sm:h-7 shrink-0 w-full flex items-center justify-center gap-2">
                <span className="text-[11px] sm:text-xs font-black text-rose-200 flex items-center gap-1 truncate">
                  🎯 Radar {opponent.name}
                </span>
                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-rose-500/25 border border-rose-400/35 text-rose-100">
                  {state.phase === 'setup' ? 'Đang xếp...' : `${oppAliveShips}/5 còn lại`}
                </span>
              </div>

              <div
                ref={rightWrapRef}
                className="flex-1 min-h-0 w-full flex items-center justify-center relative"
              >
                <div
                  style={
                    syncedPx > 0
                      ? { width: `${syncedPx}px`, height: `${syncedPx}px` }
                      : undefined
                  }
                  className={`h-full max-h-full max-w-full aspect-square rounded-2xl p-1 sm:p-1.5 bg-gradient-to-br from-[#0B3A3D] via-[#072B30] to-[#041B20] border-2 transition-all shadow-[0_10px_28px_rgba(0,0,0,0.45)] relative ${
                    isMyTurn
                      ? 'border-amber-400 ring-2 ring-amber-300/60 shadow-[0_0_24px_rgba(251,191,36,0.3)]'
                      : 'border-teal-400/40'
                  }`}
                >
                  <div
                    className="w-full h-full rounded-xl overflow-hidden grid bg-[#041F24]"
                    style={{
                      gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${boardSize}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: boardSize * boardSize }, (_, idx) => {
                      const row = Math.floor(idx / boardSize);
                      const col = idx % boardSize;
                      const key = `${row},${col}`;
                      const shot = opponent.incomingShots[idx];
                      const oppShip = opponentShipMap.get(key);
                      const showSunkShip = oppShip?.sunk === true;
                      const revealOnGameOver = state.phase === 'game_over' && Boolean(oppShip);
                      const isLastOutgoing =
                        state.lastShot?.shooterId === myPlayer.id &&
                        state.lastShot.row === row &&
                        state.lastShot.col === col;
                      const isHintCell =
                        hintTarget?.row === row && hintTarget?.col === col && shot === 0;
                      const canFire = isMyTurn && shot === 0;

                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={!canFire}
                          onClick={() => {
                            if (!canFire) return;
                            void dispatchAction({
                              type: 'FIRE_SHOT',
                              playerId: myPlayer.id,
                              row,
                              col,
                            });
                          }}
                          aria-label={`Bắn ô ${String.fromCharCode(65 + col)}${row + 1}`}
                          className={`relative flex items-center justify-center border-[0.5px] border-teal-300/20 p-0 leading-none transition-colors ${
                            canFire
                              ? 'cursor-crosshair hover:bg-amber-400/35 active:bg-rose-500/45 group'
                              : 'cursor-default'
                          } ${
                            isHintCell
                              ? 'bg-emerald-500/45 ring-2 ring-inset ring-emerald-300 z-10 animate-pulse'
                              : showSunkShip
                                ? 'bg-rose-600/55 border-amber-400/75'
                                : shot === 2
                                  ? 'bg-rose-500/40'
                                  : shot === 1
                                    ? 'bg-sky-300/15'
                                    : revealOnGameOver
                                      ? 'bg-teal-400/25'
                                      : ''
                          } ${isLastOutgoing && !isHintCell ? 'ring-2 ring-inset ring-amber-300 z-10' : ''}`}
                        >
                          {isHintCell && (
                            <span
                              style={{ fontSize: `${Math.max(10, cellIconPx)}px` }}
                              className="pointer-events-none absolute inset-0.5 rounded-xs border-2 border-emerald-200 flex items-center justify-center text-emerald-100 font-black"
                            >
                              🎯
                            </span>
                          )}
                          {isLastOutgoing && (
                            <>
                              <span
                                key={`bs-out-rip-${state.logs.length}`}
                                className={`pointer-events-none absolute inset-0 rounded-xs ring-2 anim-cell-ripple ${
                                  shot === 2
                                    ? 'ring-amber-300 bg-orange-500/35'
                                    : 'ring-cyan-300 bg-sky-400/25'
                                }`}
                              />
                              <span
                                key={`bs-out-ping-${state.logs.length}`}
                                className={`pointer-events-none absolute inset-0.5 rounded-full border-2 animate-ping opacity-70 ${
                                  shot === 2 ? 'border-amber-300' : 'border-cyan-300'
                                }`}
                              />
                            </>
                          )}
                          {canFire && (
                            <span className="opacity-0 group-hover:opacity-80 text-amber-300 text-[10px] pointer-events-none">
                              ⊕
                            </span>
                          )}

                          {showSunkShip ? (
                            <span
                              key={isLastOutgoing ? `bs-out-sunk-${state.logs.length}` : undefined}
                              style={{ fontSize: `${cellIconPx}px` }}
                              className={`${isLastOutgoing ? 'anim-piece-drop' : 'animate-pop-in'} drop-shadow-xs`}
                              title={`Đã đánh chìm ${oppShip.name}`}
                            >
                              {oppShip.row === row && oppShip.col === col ? oppShip.emoji : '💀'}
                            </span>
                          ) : shot === 2 ? (
                            <span
                              key={isLastOutgoing ? `bs-out-hit-${state.logs.length}` : undefined}
                              style={{ fontSize: `${cellIconPx}px` }}
                              className={isLastOutgoing ? 'anim-piece-drop' : 'animate-pop-in'}
                            >
                              🔥
                            </span>
                          ) : shot === 1 ? (
                            <span
                              key={isLastOutgoing ? `bs-out-miss-${state.logs.length}` : undefined}
                              style={{ fontSize: `${Math.max(8, cellIconPx - 2)}px` }}
                              className={isLastOutgoing ? 'anim-piece-drop opacity-95' : 'opacity-70'}
                            >
                              💧
                            </span>
                          ) : revealOnGameOver && oppShip ? (
                            <span
                              style={{ fontSize: `${Math.max(9, cellIconPx - 1)}px` }}
                              className="opacity-65"
                            >
                              {oppShip.row === row && oppShip.col === col ? oppShip.emoji : '▪'}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  {/* Setup waiting overlay when myPlayer is ready and opponent is still placing */}
                  {state.phase === 'setup' && myPlayer.ready && (
                    <div className="absolute inset-0 rounded-2xl bg-[#041B20]/90 flex flex-col items-center justify-center p-4 text-center gap-2">
                      <Skull className="w-7 h-7 text-teal-300 animate-pulse" />
                      <div className="text-xs sm:text-sm font-black text-teal-100">
                        Hạm đội của bạn đã sẵn sàng!
                      </div>
                      <div className="text-[11px] font-semibold text-teal-200/75">
                        Đang chờ {opponent.name} hoàn tất bố trí tàu...
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </section>

        {/* Dramatic 1.4s Callout Ribbon or Sink/Hit Banner (opaque, zero blur) */}
        {calloutRibbon && state.phase === 'battle' ? (
          <div
            key={`bs-callout-${calloutRibbon.key}`}
            className={`pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-full text-white text-xs sm:text-sm font-black shadow-xl border anim-tile-pop whitespace-nowrap ${
              calloutRibbon.tone === 'sunk'
                ? 'bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 border-amber-200'
                : 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 border-amber-200/80'
            }`}
          >
            {calloutRibbon.text}
          </div>
        ) : (
          state.lastBanner &&
          state.phase === 'battle' && (
            <div className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 text-white text-[11px] sm:text-xs font-black shadow-lg border border-amber-200/70 animate-pop-in whitespace-nowrap">
              {state.lastBanner}
            </div>
          )
        )}

        {/* Radar Hint Toast (opaque, zero blur) */}
        {hintTarget && !toastError && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-30 bg-emerald-950/95 text-emerald-100 text-xs font-extrabold px-3.5 py-1.5 rounded-full shadow-xl border border-emerald-400/75 whitespace-nowrap"
          >
            {hintTarget.label}
          </div>
        )}

        {/* Floating Emoji Reactions Overlay */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              style={{ left: `${r.leftPct}%`, bottom: '14%' }}
              className="absolute animate-float-reaction flex flex-col items-center"
            >
              <span className="text-3xl sm:text-4xl drop-shadow-lg">{r.emoji}</span>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-black/65 text-sky-200 border border-sky-300/40 mt-0.5">
                {r.senderName}
              </span>
            </div>
          ))}
        </div>

        {/* Error Toast */}
        {toastError && (
          <div
            role="status"
            aria-live="polite"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 bg-rose-600 text-white text-xs font-extrabold px-3.5 py-1.5 rounded-xl shadow-xl border border-rose-300/50 animate-pop-in"
          >
            {toastError}
          </div>
        )}
      </main>

      {/* Slide-Over Chat & Battle Log Drawer */}
      {showChatDrawer && (
        <div
          className="fixed inset-0 z-40 bg-black/60 flex justify-end"
          onClick={() => setShowChatDrawer(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Khung trò chuyện và nhật ký Hải Chiến"
            className="w-[280px] sm:w-[330px] h-full bg-[#071D33] border-l border-sky-400/25 shadow-2xl flex flex-col text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-11 px-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <span className="font-black text-sm text-sky-100">💬 Chat & Nhật Ký Hải Chiến</span>
              <button
                type="button"
                onClick={() => setShowChatDrawer(false)}
                aria-label="Đóng khung trò chuyện"
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-sky-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-2.5 py-1.5 bg-white/5 border-b border-white/10 flex items-center justify-between shrink-0">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  aria-label={`Thả biểu cảm ${em}`}
                  className="text-base hover:scale-125 active:scale-90 transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            <div role="tablist" aria-label="Chuyển đổi trò chuyện và nhật ký" className="grid grid-cols-2 border-b border-white/10 text-xs font-extrabold shrink-0">
              <button
                type="button"
                role="tab"
                aria-selected={chatTab === 'chat'}
                aria-label="Mở khung trò chuyện cặp đôi"
                onClick={() => setChatTab('chat')}
                className={`py-2 flex items-center justify-center gap-1.5 cursor-pointer ${
                  chatTab === 'chat'
                    ? 'text-sky-300 border-b-2 border-sky-400 bg-white/5'
                    : 'text-sky-200/55 hover:text-sky-100'
                }`}
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                Chat Cặp Đôi
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chatTab === 'logs'}
                aria-label="Xem nhật ký trận đấu"
                onClick={() => setChatTab('logs')}
                className={`py-2 flex items-center justify-center gap-1.5 cursor-pointer ${
                  chatTab === 'logs'
                    ? 'text-sky-300 border-b-2 border-sky-400 bg-white/5'
                    : 'text-sky-200/55 hover:text-sky-100'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Nhật ký ({state.logs.length})
              </button>
            </div>

            {chatTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
                  {snapshot.chat.length === 0 ? (
                    <div className="text-center text-xs text-sky-200/50 py-8">
                      Hù dọa đối thủ hoặc thả tim tại đây 🚢💝
                    </div>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div
                        key={msg.id}
                        className={
                          msg.system
                            ? 'text-center text-[10px] font-bold text-sky-300/80 bg-white/5 py-1 px-2 rounded-lg'
                            : `flex flex-col ${
                                msg.senderId === myPlayerId ? 'items-end' : 'items-start'
                              }`
                        }
                      >
                        {msg.system ? (
                          msg.text
                        ) : (
                          <div
                            className={`max-w-[88%] rounded-2xl px-3 py-1.5 text-xs font-semibold ${
                              msg.senderId === myPlayerId
                                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-white rounded-br-sm'
                                : 'bg-white/10 text-sky-50 border border-white/10 rounded-bl-sm'
                            }`}
                          >
                            <div className="text-[10px] font-extrabold opacity-80">
                              {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                            </div>
                            {msg.text}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleSendChatSubmit}
                  className="p-2.5 border-t border-white/10 flex gap-1.5 shrink-0"
                >
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn tin..."
                    aria-label="Nhập tin nhắn trò chuyện"
                    maxLength={200}
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white placeholder:text-sky-200/45 focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    aria-label="Gửi tin nhắn"
                    className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5">
                {state.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="text-[11px] font-semibold text-sky-100/85 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-xl leading-snug"
                  >
                    <span className="mr-1.5">{entry.emoji}</span>
                    {entry.message}
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Confetti Victory Modal */}
      {showWinModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setDismissedWinRound(state.round)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kết quả trận Bắn Tàu Hải Chiến"
            className="bg-[#08223A] text-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-5 text-center shadow-2xl border-2 border-amber-400/70 animate-pop-in space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-300 to-rose-500 flex items-center justify-center shadow-lg">
              <Trophy className="w-8 h-8 text-white" />
            </div>

            <div>
              <div className="text-[11px] font-black uppercase tracking-widest text-amber-300">
                Toàn Thắng Hải Chiến · Ván {state.round}
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white mt-1">
                🎉{' '}
                {winnerPlayer
                  ? `${getAvatarById(winnerPlayer.avatarId).emoji} ${winnerPlayer.name} Chiến Thắng!`
                  : 'Trận Hải Chiến Kết Thúc!'}
              </h2>
              {state.winReason && (
                <p className="text-xs font-semibold text-sky-200/85 mt-1">{state.winReason}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-left">
              {state.players.map((p) => {
                const acc =
                  p.shotsFired > 0 ? Math.round((p.hitsLanded / p.shotsFired) * 100) : 0;
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl p-2.5 border ${
                      p.id === state.winnerId
                        ? 'bg-amber-400/15 border-amber-300'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="text-xs font-black truncate">
                      {getAvatarById(p.avatarId).emoji} {p.name}
                    </div>
                    <div className="text-[11px] font-bold text-amber-300 mt-0.5">
                      Thắng: {state.scores[p.id] ?? 0} trận
                    </div>
                    <div className="text-[10px] font-semibold text-sky-200/75">
                      Chính xác: {acc}% ({p.hitsLanded}/{p.shotsFired})
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  void dispatchAction({ type: 'REMATCH', playerId: myPlayer.id })
                }
                aria-label="Chơi ván Bắn Tàu mới"
                className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] hover:brightness-110 text-white font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Chơi Ván Mới
              </button>
              <button
                type="button"
                onClick={() => setDismissedWinRound(state.round)}
                aria-label="Đóng hộp thoại để xem bàn cờ"
                className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-sky-100 font-black text-sm cursor-pointer"
              >
                Xem Bàn
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật chơi Bắn Tàu Hải Chiến"
            className="bg-[#08223A] text-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-5 shadow-2xl border-2 border-sky-400/45 animate-pop-in space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-black text-sky-200">
                🚢 Luật Chơi Bắn Tàu Hải Chiến
              </h2>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng luật chơi Bắn Tàu"
                className="p-1.5 rounded-xl bg-white/10 text-sky-100 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ul className="space-y-2 text-xs sm:text-sm font-semibold text-sky-100/90">
              <li>
                • Mỗi người bố trí <strong>5 chiến hạm</strong> trên vùng biển 10×10: 🛳️ Tàu Sân
                Bay (5), 🚢 Thiết Giáp Hạm (4), ⛴️ Tuần Dương Hạm (3), 🚤 Tàu Ngầm (3), ⛵ Tàu Khu
                Trục (2).
              </li>
              <li>
                • Đến lượt mình, chạm vào ô bất kỳ trên <strong>🎯 Radar Đối Phương</strong> để khai
                hỏa: <strong>🔥 Trúng địch</strong> hoặc <strong>💧 Trượt xuống biển</strong>.
              </li>
              <li>
                •{' '}
                <strong>
                  Bắn trúng được bắn tiếp ({state.settings.bonusTurnOnHit ? 'Đang bật' : 'Đang tắt'})
                </strong>
                : Khi trúng tàu, bạn giữ lượt bắn liên tiếp cho đến khi bắn trượt hoặc hạ gục toàn
                bộ hạm đội!
              </li>
              <li>
                • Ai đánh chìm đủ cả 5 tàu đối phương trước sẽ giành chiến thắng!
              </li>
            </ul>

            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              aria-label="Đóng hướng dẫn và tiếp tục chơi"
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-teal-500 text-white font-black text-sm cursor-pointer"
            >
              Rõ thưa thuyền trưởng!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
