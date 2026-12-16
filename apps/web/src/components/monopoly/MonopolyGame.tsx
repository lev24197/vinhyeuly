import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BOARD_TILES,
  getCurrentPlayer,
  getGroupTiles,
  getNextBotAction,
  getPlayer,
  type MonopolyAction,
  type MonopolyState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Handshake,
  HelpCircle,
  Home,
  Link2,
  MessageCircleHeart,
  Music,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { FullscreenButton, LandscapeGuard } from '../LandscapeGuard';
import { DiceRoller3D, GameTable3DBackdrop } from '../../three';
import { CoupleEmoteWheel } from '../shared';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';
import { AuctionModal } from './AuctionModal';
import { CardPopup } from './CardPopup';
import { ChatReactions } from './ChatReactions';
import { GameBoard } from './GameBoard';
import { ManagePropertiesModal } from './ManagePropertiesModal';
import { PlayerSidebar } from './PlayerSidebar';
import { PropertyModal } from './PropertyModal';
import { IncomingTradeBanner, TradeModal } from './TradeModal';
import { WinnerModal } from './WinnerModal';

interface MonopolyGameProps {
  snapshot: RoomSnapshot;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MonopolyAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

export function MonopolyGame({
  snapshot,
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
}: MonopolyGameProps) {
  const state = snapshot.gameState as MonopolyState;
  const isHost = snapshot.hostId === myPlayerId;

  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [showManageModal, setShowManageModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [mobileRailTab, setMobileRailTab] = useState<'players' | 'chat'>('players');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [musicEnabled, setMusicEnabled] = useState(() => soundManager.isMusicEnabled());
  const [toastError, setToastError] = useState<string | null>(null);
  const [hintTip, setHintTip] = useState<{ text: string; key: number } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isRollingVisual, setIsRollingVisual] = useState(false);
  const [animatedPositions, setAnimatedPositions] = useState<Record<string, number>>({});
  const [landingFlashKey, setLandingFlashKey] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);
  const [dismissedCardTs, setDismissedCardTs] = useState<number | null>(null);

  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevChatLenRef = useRef<number>(snapshot.chat.length);
  const prevTurnMoveKey = useRef<string>('');
  const prevCardTs = useRef<number | null>(null);
  const diceRollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pawnAnimTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Track unread chat messages for compact landscape tab badge
  useEffect(() => {
    if (snapshot.chat.length > prevChatLenRef.current) {
      const added = snapshot.chat.length - prevChatLenRef.current;
      if (mobileRailTab !== 'chat') {
        setUnreadChatCount((c) => Math.min(99, c + added));
      }
    }
    prevChatLenRef.current = snapshot.chat.length;
  }, [snapshot.chat.length, mobileRailTab]);

  // Determine acting player ID (in local hot-seat mode, automatically follow active human!)
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (state.pendingTrade) {
      const target = getPlayer(state, state.pendingTrade.toPlayerId);
      if (target && !target.isBot) return target.id;
    }
    if (state.phase === 'auction' && state.auction) {
      const bidder = getPlayer(state, state.auction.activeBidderId);
      if (bidder && !bidder.isBot) return bidder.id;
    }
    if (state.phase === 'resolving_debt' && state.debt) {
      const debtor = getPlayer(state, state.debt.debtorId);
      if (debtor && !debtor.isBot) return debtor.id;
    }
    const curr = getCurrentPlayer(state);
    if (!curr.isBot) return curr.id;
    return myPlayerId;
  }, [mode, myPlayerId, state]);

  const currentPlayer = getCurrentPlayer(state);
  const isMyTurn = currentPlayer.id === actingPlayerId;
  const actingPlayer = getPlayer(state, actingPlayerId);

  const latestRollLogId = useMemo(
    () =>
      state.logs.find(
        (l) => l.emoji === '🎲' || (l.emoji === '🚨' && l.message.includes('tung đôi'))
      )?.id ?? '',
    [state.logs]
  );
  const lastMovePathKey = state.lastMovePath.join(',');

  // Clear pending dice/pawn/hint animation timers on unmount
  useEffect(() => {
    return () => {
      if (diceRollTimerRef.current) clearTimeout(diceRollTimerRef.current);
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      pawnAnimTimersRef.current.forEach(clearTimeout);
    };
  }, []);

  // Auto-clear on-demand hint when phase or turn changes
  useEffect(() => {
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setHintTip(null);
  }, [state.phase, state.turnCount, state.currentPlayerIndex]);

  // Ensure rolling visual resets cleanly on game over or fresh round state
  useEffect(() => {
    if (state.phase === 'game_over' || state.lastDice === null) {
      if (diceRollTimerRef.current) {
        clearTimeout(diceRollTimerRef.current);
        diceRollTimerRef.current = null;
      }
      setIsRollingVisual(false);
    }
  }, [state.phase, state.lastDice]);

  // Animate step-by-step pawn movement & dice tumble (keyed strictly by unique roll log ID + ref timers
  // so subsequent actions like BUY_PROPERTY / END_TURN / doubles can NEVER cancel stopDice or freeze pawns!)
  useEffect(() => {
    if (!latestRollLogId) {
      prevTurnMoveKey.current = '';
      setAnimatedPositions({});
      setIsRollingVisual(false);
      return;
    }
    if (latestRollLogId === prevTurnMoveKey.current) return;
    prevTurnMoveKey.current = latestRollLogId;

    if (diceRollTimerRef.current) {
      clearTimeout(diceRollTimerRef.current);
      diceRollTimerRef.current = null;
    }
    pawnAnimTimersRef.current.forEach(clearTimeout);
    pawnAnimTimersRef.current = [];

    soundManager.playDice();
    setIsRollingVisual(true);
    diceRollTimerRef.current = setTimeout(() => {
      diceRollTimerRef.current = null;
      setIsRollingVisual(false);
    }, 850);

    const path = lastMovePathKey ? lastMovePathKey.split(',').map(Number) : [];
    if (!state.lastMovePlayerId || path.length === 0) {
      setAnimatedPositions({});
      return;
    }

    const moverId = state.lastMovePlayerId;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    path.forEach((tileIdx, stepIdx) => {
      const t = setTimeout(() => {
        setAnimatedPositions((prev) => ({ ...prev, [moverId]: tileIdx }));
      }, 180 + stepIdx * 220);
      timers.push(t);
    });

    const landAt = 180 + path.length * 220;
    const clearT = setTimeout(() => {
      setAnimatedPositions((prev) => {
        const next = { ...prev };
        delete next[moverId];
        return next;
      });
      setLandingFlashKey(latestRollLogId);
    }, landAt + 120);
    const clearFlashT = setTimeout(() => {
      setLandingFlashKey(null);
    }, landAt + 1050);
    timers.push(clearT, clearFlashT);
    pawnAnimTimersRef.current = timers;
  }, [latestRollLogId, state.lastMovePlayerId, lastMovePathKey]);

  // Card popup sound
  useEffect(() => {
    if (state.activeCard && state.activeCard.timestamp !== prevCardTs.current) {
      prevCardTs.current = state.activeCard.timestamp;
      soundManager.playCard();
    }
  }, [state.activeCard]);

  // Spawn floating reactions when new ones arrive
  useEffect(() => {
    const fresh: Array<ReactionEvent & { leftPct: number }> = [];
    for (const r of snapshot.recentReactions) {
      if (!seenReactionIds.current.has(r.id)) {
        seenReactionIds.current.add(r.id);
        fresh.push({
          ...r,
          leftPct: 16 + Math.floor(Math.random() * 68),
        });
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

  const dispatchAction = async (action: MonopolyAction) => {
    if (action.type === 'BUY_PROPERTY' || action.type === 'UNMORTGAGE_PROPERTY' || action.type === 'PAY_DEBT') {
      soundManager.playCoin();
    } else if (action.type === 'BUILD_HOUSE') {
      soundManager.playBuild();
    } else if (action.type === 'DECLARE_BANKRUPTCY') {
      soundManager.playAlert();
    }

    const res = await onAction(action);
    if (!res.ok && res.error) {
      setToastError(res.error);
      setTimeout(() => setToastError(null), 3200);
    }
  };

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // fallback ignored
    }
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    soundManager.setMusicEnabled(next);
  };

  const canAskHint =
    state.phase !== 'game_over' &&
    !actingPlayer?.isBot &&
    (isMyTurn ||
      (state.phase === 'auction' && state.auction?.activeBidderId === actingPlayerId) ||
      (state.phase === 'resolving_debt' && state.debt?.debtorId === actingPlayerId) ||
      state.pendingTrade?.toPlayerId === actingPlayerId);

  const handleRequestHint = () => {
    if (!canAskHint || !actingPlayer) return;
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    soundManager.playReaction();

    // Run Monopoly strategic advisor strictly on-demand via a shallow proxy state
    const proxyState: MonopolyState = {
      ...state,
      players: state.players.map((p) =>
        p.id === actingPlayerId ? { ...p, isBot: true } : p
      ),
    };
    const rec = getNextBotAction(proxyState);
    if (!rec) return;

    let text = '💡 Hãy tung xúc xắc hoặc kết thúc lượt hợp lý nhé!';
    switch (rec.type) {
      case 'BUY_PROPERTY': {
        const tileIdx = state.pendingTileIndex ?? actingPlayer.position;
        const tile = BOARD_TILES[tileIdx];
        const tileName = tile?.name ?? 'ô đất này';
        const completesSet =
          Boolean(tile?.group) &&
          getGroupTiles(tile.group!).filter(
            (idx) => idx === tileIdx || state.properties[idx]?.ownerId === actingPlayerId
          ).length === getGroupTiles(tile.group!).length;
        const blocksOpponent =
          Boolean(tile?.group) &&
          getGroupTiles(tile.group!).filter(
            (idx) =>
              state.properties[idx]?.ownerId &&
              state.properties[idx]?.ownerId !== actingPlayerId
          ).length ===
            getGroupTiles(tile.group!).length - 1;
        text = completesSet
          ? `💡 Nên mua ngay ${tileName} để hoàn thiện bộ màu!`
          : blocksOpponent
            ? `💡 Nên mua ngay ${tileName} để chặn bộ màu đối thủ!`
            : `💡 Nên mua ngay ${tileName} (${tile?.price ?? 0} Xu) — vốn vẫn an toàn!`;
        break;
      }
      case 'START_AUCTION': {
        const tile =
          state.pendingTileIndex !== null ? BOARD_TILES[state.pendingTileIndex] : undefined;
        text = `💡 Nên giữ tiền mặt phòng tiền thuê — đưa ${tile?.name ?? 'ô đất này'} ra đấu giá!`;
        break;
      }
      case 'BUILD_HOUSE': {
        const tile = BOARD_TILES[rec.tileIndex];
        text = `💡 Nên xây thêm nhà tại ${tile?.name ?? 'bộ đất'} để tăng mạnh tiền thuê!`;
        break;
      }
      case 'UNMORTGAGE_PROPERTY': {
        const tile = BOARD_TILES[rec.tileIndex];
        text = `💡 Vốn dư dả — nên chuộc lại ${tile?.name ?? 'ô đất'} để thu tiền thuê!`;
        break;
      }
      case 'USE_JAIL_CARD':
        text = '💡 Nên dùng Thẻ Ra Đảo miễn phí ngay để không mất 50 Xu!';
        break;
      case 'PAY_BAIL':
        text = '💡 Nên trả 50 Xu rời Đảo Hoang sớm để tiếp tục gom đất!';
        break;
      case 'ROLL_DICE':
        text = actingPlayer.inJail
          ? '💡 Nên thử tung đôi thoát Đảo Hoang để tiết kiệm 50 Xu!'
          : '💡 Hãy tung xúc xắc 3D để đi tiếp lượt của bạn!';
        break;
      case 'BID_AUCTION':
        text = `💡 Ô đất đáng giá — nên trả ${rec.amount} Xu trong phiên đấu giá!`;
        break;
      case 'PASS_AUCTION':
        text = '💡 Giá đấu đã cao — nên bỏ qua để bảo toàn tiền mặt!';
        break;
      case 'PAY_DEBT':
        text = '💡 Bạn đủ tiền mặt — nhấn Trả nợ ngay để tiếp tục!';
        break;
      case 'SELL_HOUSE':
      case 'MORTGAGE_PROPERTY': {
        const tile = BOARD_TILES[rec.tileIndex];
        text = `💡 Cần xoay vốn — nên bán nhà / thế chấp ${tile?.name ?? 'đất'} để trả nợ!`;
        break;
      }
      case 'ACCEPT_TRADE':
        text = '💡 Kèo giao dịch này có lợi — nên Đồng ý ngay!';
        break;
      case 'REJECT_TRADE':
        text = '💡 Kèo giao dịch này hơi thiệt — nên Từ chối để giữ lợi thế!';
        break;
      case 'END_TURN':
        text = '💡 Nên giữ tiền mặt phòng tiền thuê — nhấn Kết thúc lượt nhé!';
        break;
      default:
        break;
    }

    setHintTip({ text, key: Date.now() });
    hintTimerRef.current = setTimeout(() => {
      hintTimerRef.current = null;
      setHintTip(null);
    }, 3800);
  };

  const showActiveCard =
    state.activeCard && state.activeCard.timestamp !== dismissedCardTs;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col">
      <GameTable3DBackdrop
        preset="pastel_sakura"
        celebrate={state.phase === 'game_over'}
      />
      <LandscapeGuard />

      {/* Ultra-Compact Landscape-Friendly Game Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative shrink-0 z-30 bg-[#FFF8F3] border-b border-rose-200/80"
      >
        <div className="max-w-[1440px] mx-auto safe-px h-10 sm:h-12 [@media(max-height:500px)]:h-10 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={onLeave}
              className="p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
              title="Rời phòng"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-black text-xs sm:text-sm lg:text-base text-[#2D1B2E] truncate flex items-center gap-1.5">
                <span>🏝️</span>
                <span className="hidden xs:inline sm:inline truncate">Cờ Tỷ Phú</span>
                <span className="text-[10px] sm:text-[11px] font-black px-1.5 sm:px-2 py-0.5 rounded-lg bg-rose-100 text-rose-600 shrink-0">
                  #{snapshot.roomCode}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            {mode === 'local' && actingPlayer && (
              <span className="hidden xl:inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800">
                Đang điều khiển: {actingPlayer.name}
              </span>
            )}

            {connectionStatus === 'reconnecting' && (
              <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-xl bg-amber-100 text-amber-700 animate-pulse">
                Nối lại...
              </span>
            )}

            {mode !== 'local' && (
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
                title="Sao chép link mời"
              >
                {copiedInvite ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
                <span className="hidden lg:inline">{copiedInvite ? 'Đã chép' : 'Link mời'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowManageModal(true)}
              className="arcade-btn-3d inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
              title="Quản lý Đất & Nhà"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Đất & Nhà</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTradeModal(true)}
              className="arcade-btn-3d inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-extrabold text-[11px] sm:text-xs transition cursor-pointer"
              title="Giao dịch thương lượng"
            >
              <Handshake className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Giao dịch</span>
            </button>

            <GraphicsQualityToggle compact />

            <FullscreenButton />

            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              title="Hướng dẫn luật chơi"
              className="p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleMusic}
              title={musicEnabled ? 'Tắt nhạc nền Lo-Fi' : 'Bật nhạc nền Lo-Fi'}
              className={`p-1.5 sm:p-2 rounded-xl border transition cursor-pointer ${
                musicEnabled && soundEnabled
                  ? 'bg-rose-500 border-rose-500 text-white'
                  : 'bg-white border-rose-200 text-rose-500 hover:bg-rose-50'
              }`}
            >
              <Music className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className="p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Error Toast */}
      {toastError && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-red-600 text-white font-extrabold text-xs shadow-xl animate-pop-in">
          ⚠️ {toastError}
        </div>
      )}

      {/* On-Demand Strategic Hint Toast (opaque, zero blur) */}
      {hintTip && (
        <div
          key={hintTip.key}
          className="pointer-events-none fixed top-12 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-4 py-1.5 rounded-full bg-emerald-600 border border-emerald-200 text-white font-black text-xs shadow-xl truncate anim-tile-pop"
        >
          {hintTip.text}
        </div>
      )}

      {/* Main Zero-Scroll Responsive Stage (Landscape Phone & Desktop) */}
      <main className="relative z-10 flex-1 min-h-0 max-w-[1440px] w-full mx-auto safe-px safe-pb py-1.5 lg:py-3 flex flex-col sm:flex-row gap-1.5 sm:gap-2.5 lg:gap-4 overflow-hidden">
        {/* Left/Center: 40-Tile Square Monopoly Board */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="flex-1 min-w-0 min-h-0 h-full flex items-center justify-center relative monopoly-board-stage"
        >
          {state.pendingTrade && (
            <div className="absolute top-1 left-1 right-1 z-30 max-w-md mx-auto">
              <IncomingTradeBanner
                state={state}
                actingPlayerId={actingPlayerId}
                onAction={dispatchAction}
              />
            </div>
          )}

          <GameBoard
            state={state}
            actingPlayerId={actingPlayerId}
            isMyTurn={isMyTurn}
            isRollingVisual={isRollingVisual}
            animatedPositions={animatedPositions}
            floatingReactions={floatingReactions}
            onAction={dispatchAction}
            onSelectTile={(idx) => setSelectedTile(idx)}
            onOpenTrade={() => setShowTradeModal(true)}
            onOpenManage={() => setShowManageModal(true)}
          />
        </div>

        {/* Right Rail: Compact Tabbed Rail on Landscape Phones & Full Dual Stack on Desktop */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Thao Tác"
          className="w-full sm:w-[248px] min-[740px]:w-[285px] md:w-[340px] lg:w-[380px] xl:w-[420px] shrink-0 h-[40%] sm:h-full min-h-0 flex flex-col gap-1.5"
        >
          {/* Compact 3D Dice Showcase Strip + On-Demand Hint + CoupleEmoteWheel */}
          <div
            className={`relative z-20 shrink-0 rounded-2xl bg-white/95 border border-rose-200/75 shadow-sm px-2 py-1 flex items-center justify-between gap-1.5 text-[#2D1B2E] ${
              landingFlashKey ? 'anim-cell-ripple ring-2 ring-amber-400/80' : ''
            }`}
          >
            <DiceRoller3D
              values={state.lastDice ? [state.lastDice[0], state.lastDice[1]] : [1, 1]}
              size="sm"
              rolling={isRollingVisual}
              className="!h-10 !min-w-[82px] w-[84px] shrink-0"
            />
            <div
              key={landingFlashKey ?? 'idle'}
              className={`flex-1 min-w-0 leading-tight ${landingFlashKey ? 'anim-piece-drop' : ''}`}
            >
              <div className="text-[10px] font-black uppercase tracking-wide text-rose-600 truncate">
                Lượt: {currentPlayer.name}
              </div>
              <div className="text-[11px] font-extrabold text-[#2D1B2E] truncate">
                {state.lastDice
                  ? `${state.lastDice[0]} + ${state.lastDice[1]} = ${state.lastDice[0] + state.lastDice[1]}`
                  : 'Sẵn sàng tung 3D'}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {canAskHint && (
                <button
                  type="button"
                  onClick={handleRequestHint}
                  title="Gợi ý chiến thuật"
                  className="rounded-full bg-emerald-500 hover:bg-emerald-600 text-white px-2 py-0.5 text-[10px] font-black transition cursor-pointer active:scale-95 whitespace-nowrap"
                >
                  💡 Gợi ý
                </button>
              )}
              <CoupleEmoteWheel
                compact
                align="right"
                direction="down"
                onSendChat={(text) => {
                  void onSendChat(text);
                }}
                onSendReaction={(emoji) => {
                  void onSendReaction(emoji);
                }}
              />
            </div>
          </div>

          {/* Compact Tabbed Rail (Mobile Landscape 844x390 / 667x375 & short viewports) */}
          <div className="flex flex-col flex-1 min-h-0 gap-1.5 lg:hidden [@media(max-height:620px)]:flex">
            <div className="shrink-0 grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-white/95 border border-rose-200/75 shadow-xs text-[11px] font-extrabold">
              <button
                type="button"
                onClick={() => setMobileRailTab('players')}
                className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 transition cursor-pointer ${
                  mobileRailTab === 'players'
                    ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white shadow-xs'
                    : 'text-slate-500 hover:text-rose-600'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Người chơi ({state.players.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileRailTab('chat');
                  setUnreadChatCount(0);
                }}
                className={`py-1.5 px-2 rounded-lg flex items-center justify-center gap-1 relative transition cursor-pointer ${
                  mobileRailTab === 'chat'
                    ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white shadow-xs'
                    : 'text-slate-500 hover:text-rose-600'
                }`}
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                Chat & Nhật ký
                {unreadChatCount > 0 && mobileRailTab !== 'chat' && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black leading-tight">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            </div>

            {mobileRailTab === 'players' ? (
              <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
                <PlayerSidebar
                  state={state}
                  roomPlayers={snapshot.players}
                  actingPlayerId={actingPlayerId}
                  onSelectTile={(idx) => setSelectedTile(idx)}
                />
              </div>
            ) : (
              <div className="flex-1 min-h-0 monopoly-chat-fill">
                <ChatReactions
                  chat={snapshot.chat}
                  logs={state.logs}
                  myPlayerId={myPlayerId}
                  onSendChat={(text) => {
                    void onSendChat(text);
                  }}
                  onSendReaction={(emoji) => {
                    void onSendReaction(emoji);
                  }}
                />
              </div>
            )}
          </div>

          {/* Full Desktop Dual Stack (1440x900 & tall desktop viewports) */}
          <div className="hidden lg:flex [@media(max-height:620px)]:hidden flex-col flex-1 min-h-0 gap-3">
            <div className="max-h-[48%] overflow-y-auto pr-0.5 shrink-0">
              <PlayerSidebar
                state={state}
                roomPlayers={snapshot.players}
                actingPlayerId={actingPlayerId}
                onSelectTile={(idx) => setSelectedTile(idx)}
              />
            </div>

            <div className="flex-1 min-h-0 monopoly-chat-fill">
              <ChatReactions
                chat={snapshot.chat}
                logs={state.logs}
                myPlayerId={myPlayerId}
                onSendChat={(text) => {
                  void onSendChat(text);
                }}
                onSendReaction={(emoji) => {
                  void onSendReaction(emoji);
                }}
              />
            </div>
          </div>
        </aside>
      </main>

      {/* Modals */}
      {selectedTile !== null && (
        <PropertyModal
          tileIndex={selectedTile}
          state={state}
          actingPlayerId={actingPlayerId}
          onAction={dispatchAction}
          onClose={() => setSelectedTile(null)}
        />
      )}

      {showManageModal && (
        <ManagePropertiesModal
          state={state}
          actingPlayerId={actingPlayerId}
          onAction={dispatchAction}
          onClose={() => setShowManageModal(false)}
        />
      )}

      {showTradeModal && (
        <TradeModal
          state={state}
          actingPlayerId={actingPlayerId}
          onAction={dispatchAction}
          onClose={() => setShowTradeModal(false)}
        />
      )}

      <AuctionModal
        state={state}
        actingPlayerId={actingPlayerId}
        onAction={dispatchAction}
      />

      {showActiveCard && state.activeCard && (
        <CardPopup
          activeCard={state.activeCard}
          state={state}
          onDismiss={() => setDismissedCardTs(state.activeCard?.timestamp ?? null)}
        />
      )}

      {state.phase === 'game_over' && (
        <WinnerModal
          state={state}
          isHost={isHost}
          onPlayAgain={() => {
            void onBackToLobby();
          }}
          onLeave={onLeave}
        />
      )}

      {/* Quick Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/70 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[88dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl border-2 border-rose-200 space-y-3 sm:space-y-4 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg text-[#2D1B2E]">
                📖 Luật Cờ Tỷ Phú Nhanh
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Khởi Hành (+200 Xu)</strong>: Mỗi vòng đi qua ô Khởi Hành nhận thưởng 200 Xu.
              </li>
              <li>
                <strong>Tung đôi</strong>: Được tung thêm lượt! Nhưng tung đôi 3 lần liên tiếp sẽ ra Đảo Hoang.
              </li>
              <li>
                <strong>Mua & Đấu giá</strong>: Dừng ở đất trống có thể mua ngay hoặc mở phiên đấu giá cho mọi người tranh mua.
              </li>
              <li>
                <strong>Xây nhà & Khách sạn</strong>: Sở hữu trọn bộ cùng màu được nhân đôi tiền thuê và mở khóa xây nhà (phải xây đều nhau giữa các ô cùng màu). Bấm trực tiếp vào bất kỳ ô nào trên bàn cờ để xem giá thuê & xây nhà!
              </li>
              <li>
                <strong>Thế chấp & Giao dịch</strong>: Bấm nút <em>Đất & Nhà</em> để cầm cố xoay vốn khi kẹt tiền, hoặc <em>Giao dịch</em> để thương lượng đổi đất cùng người thương.
              </li>
              <li>
                <strong>Đảo Hoang</strong>: Rời đảo bằng cách tung ra đôi, dùng Thẻ Miễn Phí, hoặc trả 50 Xu.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
