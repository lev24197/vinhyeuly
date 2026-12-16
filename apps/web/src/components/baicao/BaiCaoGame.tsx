import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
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
  BAICAO_BET_PRESETS,
  BAICAO_RANK_LABELS,
  BAICAO_SUIT_SYMBOLS,
  getBaiCaoDealer,
  getBaiCaoPlayer,
  isBaiCaoRedSuit,
  type BaiCaoAction,
  type BaiCaoCard,
  type BaiCaoPlayer,
  type BaiCaoState,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Coins,
  Crown,
  Eye,
  HelpCircle,
  History,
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
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface BaiCaoGameProps {
  snapshot: RoomSnapshot;
  state: BaiCaoState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: BaiCaoAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function PeelCardVisual({
  card,
  revealed,
  canPeel,
  size = 'large',
  onPeel,
}: {
  card: BaiCaoCard;
  revealed: boolean;
  canPeel?: boolean;
  size?: 'mini' | 'large';
  onPeel?: () => void;
}) {
  const rankLabel = BAICAO_RANK_LABELS[card.rank] ?? '?';
  const suitSymbol = BAICAO_SUIT_SYMBOLS[card.suit] ?? '';
  const isRed = isBaiCaoRedSuit(card.suit);

  const dims =
    size === 'mini'
      ? 'w-[28px] h-[40px] [@media(min-height:520px)]:w-[44px] [@media(min-height:520px)]:h-[64px] rounded-md [@media(min-height:520px)]:rounded-lg'
      : 'w-[58px] h-[82px] [@media(min-height:520px)]:w-[86px] [@media(min-height:520px)]:h-[124px] rounded-xl [@media(min-height:520px)]:rounded-2xl';

  if (!revealed) {
    return (
      <button
        type="button"
        disabled={!canPeel || !onPeel}
        onClick={canPeel ? onPeel : undefined}
        className={`relative shrink-0 select-none ${dims} border-2 border-amber-300/90 bg-gradient-to-br from-[#991B1B] via-[#7F1D1D] to-[#450A0A] shadow-lg flex flex-col items-center justify-center overflow-hidden transition-all duration-200 ${
          canPeel
            ? 'cursor-pointer hover:-translate-y-1.5 hover:scale-105 ring-2 ring-amber-300/80 shadow-amber-400/25'
            : 'cursor-default'
        }`}
        title={canPeel ? 'Bấm để lật lá bài này!' : 'Lá bài úp'}
      >
        <div className="absolute inset-1 rounded-md border border-amber-300/45 pointer-events-none" />
        <span
          className={
            size === 'mini'
              ? 'text-[10px] [@media(min-height:520px)]:text-sm leading-none'
              : 'text-xl [@media(min-height:520px)]:text-3xl leading-none'
          }
        >
          🌸
        </span>
        {size === 'large' && canPeel && (
          <span className="mt-1 text-[9px] [@media(min-height:520px)]:text-[11px] font-black px-1.5 py-0.2 rounded-full bg-amber-300 text-[#450A0A] shadow-xs">
            👆 Nặn
          </span>
        )}
      </button>
    );
  }

  return (
    <div
      key={`revealed-${card.id}`}
      className={`relative shrink-0 select-none ${dims} bg-white border-2 border-amber-200 shadow-lg flex flex-col items-center justify-center overflow-hidden anim-tile-pop ${
        isRed ? 'text-rose-600' : 'text-slate-900'
      }`}
    >
      <span
        className={`absolute top-0.5 left-1 font-black leading-none ${
          size === 'mini'
            ? 'text-[8px] [@media(min-height:520px)]:text-[11px]'
            : 'text-[11px] [@media(min-height:520px)]:text-sm'
        }`}
      >
        {rankLabel}
      </span>
      <span
        className={`font-black leading-none ${
          size === 'mini'
            ? 'text-xs [@media(min-height:520px)]:text-lg mt-1'
            : 'text-2xl [@media(min-height:520px)]:text-4xl'
        }`}
      >
        {suitSymbol}
      </span>
      {size === 'large' && (
        <span className="absolute bottom-0.5 right-1 font-black text-[11px] [@media(min-height:520px)]:text-sm leading-none rotate-180">
          {rankLabel}
        </span>
      )}
    </div>
  );
}

export function BaiCaoGame({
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
}: BaiCaoGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const [selectedBet, setSelectedBet] = useState<number>(50);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    id: number;
    text: string;
    tone: 'gold' | 'emerald' | 'rose';
  } | null>(null);
  const [revealedLocalPlayerId, setRevealedLocalPlayerId] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const prevChatCount = useRef<number>(snapshot.chat.length);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevShowdownHand = useRef<number>(0);
  const ribbonTimerRef = useRef<number | null>(null);
  const lastRibbonKeyRef = useRef<string>('');

  const dealer = getBaiCaoDealer(state);
  const humanPlayers = useMemo(() => state.players.filter((p) => !p.isBot), [state.players]);
  const isMultiHumanLocal = mode === 'local' && humanPlayers.length >= 2;

  // In local pass-and-play mode, automatically follow the next human needing to bet or peel
  const actingPlayer = useMemo<BaiCaoPlayer>(() => {
    if (mode === 'local') {
      if (state.phase === 'betting') {
        const pendingBetHuman = state.players.find(
          (p) => !p.isBot && p.id !== dealer.id && !p.hasPlacedBet
        );
        if (pendingBetHuman) return pendingBetHuman;
      }
      if (state.phase === 'peeling') {
        const pendingPeelHuman = state.players.find((p) => !p.isBot && p.revealedCount < 3);
        if (pendingPeelHuman) return pendingPeelHuman;
      }
    }
    return getBaiCaoPlayer(state, myPlayerId) ?? state.players[0];
  }, [mode, state, dealer.id, myPlayerId]);

  const opponents = useMemo(
    () => state.players.filter((p) => p.id !== actingPlayer.id),
    [state.players, actingPlayer.id]
  );

  const needsPrivacyShield =
    isMultiHumanLocal &&
    state.phase === 'peeling' &&
    actingPlayer.revealedCount < 3 &&
    revealedLocalPlayerId !== `${state.handNumber}_${actingPlayer.id}`;

  // Fullscreen status sync + timer cleanup
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    };
  }, []);

  // Celebratory 1.4s zero-blur Callout Ribbon when 3 cards revealed or showdown hits
  useEffect(() => {
    const fullyShown = state.phase === 'showdown' || actingPlayer.revealedCount >= 3;
    if (!fullyShown || actingPlayer.hand.length < 3) return;

    const key = `${state.handNumber}_${actingPlayer.id}_${state.phase === 'showdown' ? 'sd' : 'rev'}`;
    if (key === lastRibbonKeyRef.current) return;
    lastRibbonKeyRef.current = key;

    const ev = actingPlayer.handEval;
    let next: { text: string; tone: 'gold' | 'emerald' | 'rose' } | null = null;
    if (ev.tier === 'sap') {
      next = { text: '👑 SÁP CỰC PHẨM!', tone: 'gold' };
    } else if (ev.tier === 'ba_tay') {
      next = { text: '👑 BA TÂY (3 TIÊN)!', tone: 'gold' };
    } else if (ev.points === 9) {
      next = { text: '🔥 9 NÚT ĐỈNH CAO!', tone: 'gold' };
    } else if (ev.points === 8) {
      next = { text: '✨ 8 NÚT XỊN!', tone: 'emerald' };
    } else if (ev.points === 0) {
      next = { text: '😅 BÙ 0 NÚT!', tone: 'rose' };
    }

    if (!next) return;
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    setCalloutRibbon({ id: Date.now(), ...next });
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);
  }, [actingPlayer.hand.length, actingPlayer.handEval, actingPlayer.id, actingPlayer.revealedCount, state.handNumber, state.phase]);

  // Showdown confetti + win sound
  useEffect(() => {
    if (state.phase === 'showdown' && prevShowdownHand.current !== state.handNumber) {
      prevShowdownHand.current = state.handNumber;
      const mySettlement = state.settlements.find((s) => s.playerId === actingPlayer.id);
      if (mySettlement?.isWinner || state.winnerIds.includes(actingPlayer.id)) {
        soundManager.playWin();
        try {
          confetti({
            particleCount: 95,
            spread: 76,
            origin: { y: 0.62 },
            colors: ['#FBBF24', '#F43F5E', '#FB923C', '#34D399', '#FDE047'],
          });
        } catch {
          // ignore headless env
        }
      } else {
        soundManager.playCoin();
      }
    }
  }, [state.phase, state.handNumber, state.settlements, state.winnerIds, actingPlayer.id]);

  // Unread chat badge
  useEffect(() => {
    if (snapshot.chat.length > prevChatCount.current) {
      const diff = snapshot.chat.length - prevChatCount.current;
      if (!showChatDrawer) setUnreadChat((n) => n + diff);
    }
    prevChatCount.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChatDrawer]);

  useEffect(() => {
    if (showChatDrawer) {
      setUnreadChat(0);
      if (drawerTab === 'chat') {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [showChatDrawer, drawerTab, snapshot.chat.length]);

  // Floating emoji reactions
  useEffect(() => {
    const fresh: Array<ReactionEvent & { leftPct: number }> = [];
    for (const r of snapshot.recentReactions) {
      if (!seenReactionIds.current.has(r.id)) {
        seenReactionIds.current.add(r.id);
        fresh.push({ ...r, leftPct: 16 + Math.floor(Math.random() * 68) });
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

  const dispatchAction = async (action: BaiCaoAction) => {
    if (action.type === 'REVEAL_CARD' || action.type === 'REVEAL_ALL') {
      soundManager.playCardDeal();
    } else if (action.type === 'PLACE_BET') {
      soundManager.playCoin();
    }

    const res = await onAction(action);
    if (!res.ok && res.error) {
      setToastError(res.error);
      setTimeout(() => setToastError(null), 2600);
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
      // ignore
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
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    void onSendChat(chatText);
    setChatText('');
  };

  const isActingDealer = state.settings.mode === 'cai' && actingPlayer.id === dealer.id;
  const canPlaceBetNow =
    state.phase === 'betting' && !isActingDealer && !actingPlayer.hasPlacedBet;
  const canPeelNow = state.phase === 'peeling' && actingPlayer.revealedCount < 3;
  const actingSettlement = state.settlements.find((s) => s.playerId === actingPlayer.id);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col">
      <GameTable3DBackdrop
        preset="casino_crimson"
        celebrate={state.phase === 'showdown'}
      />

      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-9 [@media(min-height:520px)]:h-11 shrink-0 z-30 bg-[#3B0B14]/95 border-b border-amber-300/25 px-2 sm:px-4 flex items-center justify-between gap-1.5 text-amber-50"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 transition cursor-pointer shrink-0"
            title="Rời phòng"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="font-black text-xs sm:text-sm truncate flex items-center gap-1.5">
            <span className="truncate">
              <span className="min-[740px]:hidden">🎴 Bài Cào</span>
              <span className="hidden min-[740px]:inline">🎴 Bài Cào / Ba Cây</span>
            </span>
            <span className="text-[10px] font-black px-1.5 py-0.5 rounded-lg bg-amber-400/20 text-amber-200 border border-amber-300/30 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="hidden md:inline-flex text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-rose-500/25 text-rose-100 shrink-0">
              {state.settings.mode === 'rua' ? '🐢 Cào Rùa' : '👑 Cào Cái'} • Ván #{state.handNumber}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-400/25 text-amber-200 animate-pulse">
              Nối lại...
            </span>
          )}

          <GraphicsQualityToggle compact />

          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="p-1.5 sm:px-2 sm:py-1 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 font-extrabold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
              title="Chép link mời"
            >
              {copiedInvite ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">{copiedInvite ? 'Đã chép' : 'Link mời'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowChatDrawer(true)}
            title="Chat & Nhật ký"
            className="relative p-1.5 sm:px-2 sm:py-1 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 font-extrabold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden lg:inline">Chat</span>
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-amber-400 text-[#450A0A] text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 transition cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            title="Luật Bài Cào / Ba Cây"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-100 transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 transition cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Error Toast */}
      {toastError && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-2xl bg-red-600 text-white font-extrabold text-xs shadow-xl animate-pop-in">
          ⚠️ {toastError}
        </div>
      )}

      {/* Festive Lucky Crimson-Gold Vietnamese Tết Felt Table */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col justify-between p-1.5 [@media(min-height:520px)]:p-3 overflow-hidden bg-gradient-to-b from-black/15 via-transparent to-black/30">
        {/* Subtle Gold Inner Felt Frame */}
        <div className="absolute inset-1.5 [@media(min-height:520px)]:inset-3 rounded-2xl sm:rounded-3xl border border-amber-300/20 pointer-events-none" />

        {/* Floating Emoji Reactions */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              style={{ left: `${r.leftPct}%`, bottom: '12%' }}
              className="absolute animate-float-reaction flex flex-col items-center"
            >
              <span className="text-2xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
              <span className="text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-full bg-white/95 text-rose-700 shadow-xs whitespace-nowrap">
                {r.senderName}
              </span>
            </div>
          ))}
        </div>

        {/* ZONE 1: Top Opponent Seats */}
        <div
          data-ui-slot="opponent"
          data-ui-label="Khu Đối Thủ"
          className="shrink-0 z-10 flex items-center justify-center gap-1.5 sm:gap-3 flex-wrap"
        >
          {opponents.map((opp) => {
            const av = getAvatarById(opp.avatarId);
            const oppIsDealer = state.settings.mode === 'cai' && opp.id === dealer.id;
            const oppSettlement = state.settlements.find((s) => s.playerId === opp.id);
            const showCardsOpen = state.phase === 'showdown';

            return (
              <div
                key={opp.id}
                className={`flex items-center gap-2 px-2 [@media(min-height:520px)]:px-3 py-1 [@media(min-height:520px)]:py-1.5 rounded-2xl border transition-all ${
                  oppSettlement?.isWinner
                    ? 'bg-amber-400/20 border-amber-300 shadow-lg shadow-amber-400/20'
                    : 'bg-black/28 border-amber-200/20'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[10px] [@media(min-height:520px)]:text-xs font-black text-amber-50 flex items-center gap-1 truncate max-w-[110px] sm:max-w-[140px]">
                    <span>{av.emoji}</span>
                    <span className="truncate">{opp.name}</span>
                    {oppIsDealer && (
                      <span className="px-1 py-0.2 rounded-md bg-amber-300 text-[#450A0A] text-[8px] font-black shrink-0 inline-flex items-center gap-0.5">
                        <Crown className="w-2.5 h-2.5" /> Cái
                      </span>
                    )}
                  </div>
                  <div className="text-[9px] [@media(min-height:520px)]:text-[11px] font-bold text-amber-200/85 flex items-center gap-1.5 mt-0.5">
                    <span className="inline-flex items-center gap-0.5">
                      <Coins className="w-3 h-3 text-amber-300" />
                      {opp.chips.toLocaleString('vi-VN')}
                    </span>
                    {opp.bet > 0 && state.phase !== 'showdown' && (
                      <span className="text-rose-200">• Cược {opp.bet}</span>
                    )}
                  </div>
                  {showCardsOpen ? (
                    <div className="mt-0.5 flex items-center gap-1">
                      <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-amber-300/25 text-amber-200 border border-amber-300/40 whitespace-nowrap">
                        {opp.handEval.label}
                      </span>
                      {oppSettlement && (
                        <span
                          className={`text-[9px] font-black ${
                            oppSettlement.delta > 0
                              ? 'text-emerald-300'
                              : oppSettlement.delta < 0
                              ? 'text-rose-300'
                              : 'text-amber-100'
                          }`}
                        >
                          {oppSettlement.delta > 0
                            ? `+${oppSettlement.delta}`
                            : oppSettlement.delta}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="text-[9px] font-bold text-amber-100/70 mt-0.5">
                      {state.phase === 'betting'
                        ? opp.hasPlacedBet
                          ? '✓ Đã đặt cược'
                          : '⏳ Đang đặt cược...'
                        : opp.revealedCount >= 3
                        ? '✓ Đã lật 3/3'
                        : `Nặn ${opp.revealedCount}/3`}
                    </div>
                  )}
                </div>

                {/* Opponent 3 Mini Cards */}
                <div className="flex items-center gap-0.5 [@media(min-height:520px)]:gap-1">
                  {opp.hand.map((card) => (
                    <PeelCardVisual
                      key={card.id}
                      card={card}
                      revealed={showCardsOpen}
                      size="mini"
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* ZONE 2: Center Pot Medallion + Showdown Summary Ribbon */}
        <div
          data-ui-slot="table"
          data-ui-label="Sân Bài Giữa"
          className="relative flex-1 min-h-0 z-10 flex flex-col items-center justify-center gap-1 [@media(min-height:520px)]:gap-2 overflow-hidden px-2"
        >
          {/* Celebratory 1.4s zero-blur Callout Ribbon */}
          {calloutRibbon && (
            <div
              key={calloutRibbon.id}
              className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full font-black text-xs sm:text-sm tracking-wide border shadow-xl whitespace-nowrap ${
                calloutRibbon.tone === 'rose'
                  ? 'bg-gradient-to-r from-rose-600 to-orange-600 text-white border-rose-200'
                  : calloutRibbon.tone === 'emerald'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-200'
                    : 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white border-amber-200'
              }`}
            >
              {calloutRibbon.text}
            </div>
          )}
          {/* Pot / Mode Pill */}
          <div className="bg-black/65 border border-amber-300/55 shrink-0 inline-flex items-center gap-2 px-3 [@media(min-height:520px)]:px-4 py-1 [@media(min-height:520px)]:py-1.5 rounded-full shadow-lg text-amber-100">
            <Coins className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="text-xs [@media(min-height:520px)]:text-sm font-black whitespace-nowrap">
              {state.settings.mode === 'rua'
                ? `GÀ (POT): ${state.pot.toLocaleString('vi-VN')} Xu`
                : `👑 Nhà Cái: ${dealer.name}${state.pot > 0 ? ` • Tổng cược ${state.pot} Xu` : ''}`}
            </span>
          </div>

          {/* Dramatic Showdown Summary Card or Live Banner */}
          {state.phase === 'showdown' ? (
            <div className="bg-black/75 border border-amber-300/50 shadow-xl shrink-0 max-w-xl w-full rounded-2xl px-3 py-1.5 [@media(min-height:520px)]:py-2.5 text-center space-y-1 animate-pop-in">
              <div className="font-black text-xs [@media(min-height:520px)]:text-base text-amber-200 truncate">
                {state.lastBanner || state.winReason}
              </div>
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {state.settlements.map((s) => (
                  <span
                    key={s.playerId}
                    className={`text-[10px] [@media(min-height:520px)]:text-xs font-extrabold px-2 py-0.5 rounded-full border ${
                      s.delta > 0
                        ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                        : s.delta < 0
                        ? 'bg-rose-500/25 border-rose-300/40 text-rose-200'
                        : 'bg-white/10 border-white/20 text-amber-100'
                    }`}
                  >
                    {s.playerName}: {s.handLabel} ({s.outcomeText})
                  </span>
                ))}
              </div>
            </div>
          ) : (
            state.lastBanner && (
              <div className="shrink-0 px-3 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-100 font-black text-[10px] [@media(min-height:520px)]:text-xs whitespace-nowrap">
                {state.lastBanner}
              </div>
            )
          )}
        </div>

        {/* ZONE 3: Bottom Player Zone — Identity Strip + 3 Tactile Peel Cards + Action Row */}
        <div className="shrink-0 z-20 flex flex-col items-center gap-1 [@media(min-height:520px)]:gap-2">
          {/* Identity & Hand Strength + Non-Overlapping Quick Reactions */}
          <div
            data-ui-slot="status"
            data-ui-label="Thông Tin & Cảm Xúc"
            className="w-full max-w-3xl flex items-center justify-between gap-2 px-1"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-base [@media(min-height:520px)]:text-lg leading-none">
                {getAvatarById(actingPlayer.avatarId).emoji}
              </span>
              <span className="font-black text-xs [@media(min-height:520px)]:text-sm text-amber-50 truncate">
                {actingPlayer.name}
              </span>
              {isActingDealer && (
                <span className="px-1.5 py-0.2 rounded-md bg-amber-300 text-[#450A0A] text-[9px] font-black shrink-0 inline-flex items-center gap-0.5">
                  <Crown className="w-2.5 h-2.5" /> Nhà Cái
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[10px] [@media(min-height:520px)]:text-xs font-black px-2 py-0.5 rounded-full bg-black/30 text-amber-200 border border-amber-300/30 shrink-0">
                <Coins className="w-3 h-3 text-amber-300" />
                {actingPlayer.chips.toLocaleString('vi-VN')} Xu
              </span>
            </div>

            {/* Live Hand Badge */}
            <div className="shrink-0">
              {actingPlayer.revealedCount >= 3 || state.phase === 'showdown' ? (
                <span className="text-[10px] [@media(min-height:520px)]:text-xs font-black px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-[#450A0A] shadow-sm whitespace-nowrap">
                  {actingPlayer.handEval.label}
                  {actingSettlement && state.phase === 'showdown'
                    ? ` • ${actingSettlement.delta > 0 ? `+${actingSettlement.delta}` : actingSettlement.delta} Xu`
                    : ''}
                </span>
              ) : (
                <span className="text-[10px] [@media(min-height:520px)]:text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-white/12 text-amber-100 whitespace-nowrap">
                  {state.phase === 'betting'
                    ? isActingDealer
                      ? '👑 Chờ Nhà Con đặt cược...'
                      : '💰 Chọn mức cược bên dưới'
                    : `👆 Đã lật ${actingPlayer.revealedCount}/3 lá`}
                </span>
              )}
            </div>

            {/* Docked Quick Reactions (Never Overlaps Felt!) */}
            <div className="flex items-center gap-0.5 shrink-0">
              {REACTION_EMOJIS.slice(0, 4).map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  title={`Thả ${em}`}
                  className="text-sm [@media(min-height:520px)]:text-base hover:scale-125 active:scale-90 transition cursor-pointer leading-none px-0.5"
                >
                  {em}
                </button>
              ))}
              <div className="hidden xl:flex items-center gap-0.5">
                {REACTION_EMOJIS.slice(4).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => void onSendReaction(em)}
                    title={`Thả ${em}`}
                    className="text-base hover:scale-125 active:scale-90 transition cursor-pointer leading-none px-0.5"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3 Large Tactile Peel Cards OR Hot-Seat Privacy Curtain */}
          {needsPrivacyShield ? (
            <div
              data-ui-slot="hand"
              data-ui-label="Bài Trên Tay"
              className="h-[82px] [@media(min-height:520px)]:h-[124px] w-full max-w-md rounded-2xl bg-black/70 border border-amber-300/35 flex items-center justify-center gap-3 px-4"
            >
              <span className="text-2xl">{getAvatarById(actingPlayer.avatarId).emoji}</span>
              <div className="text-left text-amber-50">
                <div className="text-xs sm:text-sm font-black">
                  Lượt nặn bài của {actingPlayer.name}
                </div>
                <div className="text-[10px] font-semibold text-amber-200/75">
                  Che bài khi chơi 2 người trên 1 máy
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setRevealedLocalPlayerId(`${state.handNumber}_${actingPlayer.id}`)
                }
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#450A0A] font-black text-xs shadow-md flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Nặn bài
              </button>
            </div>
          ) : (
            <div
              data-ui-slot="hand"
              data-ui-label="Bài Trên Tay"
              className="flex items-center justify-center gap-2.5 [@media(min-height:520px)]:gap-4"
            >
              {actingPlayer.hand.map((card, idx) => {
                const isRevealed =
                  state.phase === 'showdown' || actingPlayer.revealedIndices.includes(idx);
                return (
                  <PeelCardVisual
                    key={card.id}
                    card={card}
                    revealed={isRevealed}
                    canPeel={canPeelNow && !isRevealed}
                    size="large"
                    onPeel={() =>
                      void dispatchAction({
                        type: 'REVEAL_CARD',
                        playerId: actingPlayer.id,
                        cardIndex: idx,
                      })
                    }
                  />
                );
              })}
            </div>
          )}

          {/* Thumb-Friendly Action Bar */}
          <div
            data-ui-slot="controls"
            data-ui-label="Thanh Thao Tác"
            className="shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap"
          >
            {canPlaceBetNow && (
              <>
                {BAICAO_BET_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={actingPlayer.chips < amt && amt > 20}
                    onClick={() => setSelectedBet(amt)}
                    className={`px-2.5 py-1 [@media(min-height:520px)]:py-1.5 rounded-xl font-black text-xs border transition cursor-pointer disabled:opacity-40 ${
                      selectedBet === amt
                        ? 'bg-amber-300 text-[#450A0A] border-white shadow-md scale-105'
                        : 'bg-black/30 text-amber-100 border-amber-300/35 hover:bg-black/45'
                    }`}
                  >
                    {amt}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction({
                      type: 'PLACE_BET',
                      playerId: actingPlayer.id,
                      amount: Math.min(actingPlayer.chips, selectedBet),
                    })
                  }
                  className="arcade-btn-3d px-3 min-[740px]:px-3.5 py-1 [@media(min-height:520px)]:py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#450A0A] font-black text-xs sm:text-sm inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Coins className="w-3.5 h-3.5" />
                  Đặt Cược ({Math.min(actingPlayer.chips, selectedBet)} Xu)
                </button>
              </>
            )}

            {canPeelNow && !needsPrivacyShield && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction({
                      type: 'REVEAL_CARD',
                      playerId: actingPlayer.id,
                    })
                  }
                  className="px-3 min-[740px]:px-3.5 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-amber-200/40 text-amber-50 font-black text-xs sm:text-sm transition cursor-pointer whitespace-nowrap"
                >
                  👆 Lật 1 Lá ({actingPlayer.revealedCount}/3)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction({
                      type: 'REVEAL_ALL',
                      playerId: actingPlayer.id,
                    })
                  }
                  className="arcade-btn-3d px-3.5 min-[740px]:px-4 py-1 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-[#450A0A] font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>Lật Hết 3 Lá!</span>
                </button>
              </>
            )}

            {state.phase === 'peeling' && actingPlayer.revealedCount >= 3 && (
              <span className="px-3 py-1 rounded-xl bg-black/30 border border-amber-300/25 text-amber-100 text-xs font-bold">
                ⏳ Đang chờ người chơi khác lật bài...
              </span>
            )}

            {state.phase === 'showdown' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction({ type: 'NEXT_HAND', playerId: actingPlayer.id })
                  }
                  className="arcade-btn-3d px-4 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-[#450A0A] font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Chia Ván Mới{state.settings.mode === 'cai' ? ' (Đổi Cái)' : ''}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction({ type: 'REMATCH', playerId: actingPlayer.id })
                  }
                  className="px-3 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-white/12 hover:bg-white/22 border border-amber-200/30 text-amber-100 font-extrabold text-xs cursor-pointer"
                >
                  Reset Xu
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => void onBackToLobby()}
                    className="px-3 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-white/12 hover:bg-white/22 border border-amber-200/30 text-amber-100 font-extrabold text-xs cursor-pointer"
                  >
                    Phòng Chờ
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      {/* Slide-Over Chat & Logs Drawer */}
      {showChatDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex justify-end"
          onClick={() => setShowChatDrawer(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[290px] sm:w-[340px] max-w-[90vw] h-full bg-white shadow-2xl flex flex-col animate-pop-in text-[#2D1B2E]"
          >
            <div className="px-3.5 py-2.5 border-b border-rose-100 flex items-center justify-between">
              <span className="font-black text-sm">💬 Chat & Nhật Ký Bài Cào</span>
              <button
                type="button"
                onClick={() => setShowChatDrawer(false)}
                aria-label="Đóng"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-3 py-1.5 bg-gradient-to-r from-rose-50 to-amber-50 border-b border-rose-100 flex items-center justify-between">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  className="text-base hover:scale-125 active:scale-90 transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 border-b border-rose-100 text-xs font-extrabold">
              <button
                type="button"
                onClick={() => setDrawerTab('chat')}
                className={`py-2 flex items-center justify-center gap-1 cursor-pointer ${
                  drawerTab === 'chat'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400'
                }`}
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('logs')}
                className={`py-2 flex items-center justify-center gap-1 cursor-pointer ${
                  drawerTab === 'logs'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Nhật ký ({state.logs.length})
              </button>
            </div>

            {drawerTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
                  {snapshot.chat.map((msg) => (
                    <div
                      key={msg.id}
                      className={
                        msg.system
                          ? 'text-center text-[10px] font-bold text-rose-400 bg-rose-50/60 py-1 px-2 rounded-xl'
                          : `flex flex-col ${msg.senderId === myPlayerId ? 'items-end' : 'items-start'}`
                      }
                    >
                      {msg.system ? (
                        msg.text
                      ) : (
                        <div
                          className={`max-w-[88%] rounded-2xl px-3 py-1.5 text-xs font-semibold ${
                            msg.senderId === myPlayerId
                              ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white rounded-br-sm'
                              : 'bg-[#FFF5EE] text-[#2D1B2E] border border-rose-100 rounded-bl-sm'
                          }`}
                        >
                          <div className="text-[10px] font-extrabold opacity-80">
                            {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                          </div>
                          {msg.text}
                        </div>
                      )}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleChatSubmit}
                  className="p-2.5 border-t border-rose-100 flex gap-1.5"
                >
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn trêu đối thủ..."
                    maxLength={240}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-rose-400"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition cursor-pointer"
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
                    className="text-[11px] font-semibold text-slate-600 bg-[#FFFDFB] border border-rose-50 px-2.5 py-1.5 rounded-xl leading-snug"
                  >
                    <span className="mr-1.5">{entry.emoji}</span>
                    {entry.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2A0810]/80 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border-2 border-amber-200 space-y-3 animate-pop-in max-h-[90dvh] overflow-y-auto text-[#2D1B2E]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg">🎴 Luật Bài Cào / Ba Cây</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Thứ tự mạnh nhất</strong>: <strong>🔥 Sáp</strong> (3 lá cùng số, x3 thưởng) &gt;{' '}
                <strong>👑 Ba Tây</strong> (3 lá hình J/Q/K, x2 thưởng) &gt;{' '}
                <strong>✨ 9 Nút → 0 Nút (Bù)</strong>.
              </li>
              <li>
                <strong>Cách tính nút</strong>: Át = 1, 2..9 = đúng số, 10/J/Q/K = 0. Cộng 3 lá lấy hàng đơn vị! Nếu bằng điểm sẽ so lá lớn nhất và chất (♠ &lt; ♣ &lt; ♦ &lt; ♥).
              </li>
              <li>
                <strong>🐢 Cào Rùa</strong>: Mọi người góp Gà vào giữa, ai bài lớn nhất hốt trọn Gà!
              </li>
              <li>
                <strong>👑 Cào Cái</strong>: Luân phiên làm Nhà Cái so điểm 1v1 từng Nhà Con — ăn Sáp x3, Ba Tây x2!
              </li>
              <li>
                <strong>👆 Nặn từng lá</strong>: Bấm từng lá bài úp để lật mở từ từ tạo hồi hộp, hoặc bấm <strong>Lật Hết 3 Lá</strong>!
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
