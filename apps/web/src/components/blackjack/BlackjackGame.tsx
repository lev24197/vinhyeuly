import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  canDoubleBlackjackHand,
  canSplitBlackjackHand,
  evaluateBlackjackHand,
  getAvatarById,
  getNextBlackjackBotAction,
  parseBlackjackCard,
  type BlackjackAction,
  type BlackjackHandOutcome,
  type BlackjackState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Coins,
  HelpCircle,
  Home,
  Lightbulb,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Scissors,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { GameChromeV3, PlayingCardV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface BlackjackGameProps {
  snapshot: RoomSnapshot;
  state: BlackjackState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: BlackjackAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const CHIP_DENOMS = [20, 50, 100, 250];
const QUICK_REACTIONS: ReactionEmoji[] = ['❤️', '🔥', '😂', '😱', '💸', '🎉'];

const OUTCOME_BADGE: Record<
  BlackjackHandOutcome,
  { label: string; className: string }
> = {
  pending: { label: 'Đang chơi', className: 'bg-white/15 text-white/90 border-white/20' },
  blackjack: {
    label: '👑 BLACKJACK 3:2!',
    className: 'bg-amber-400 text-slate-950 border-amber-200',
  },
  win: {
    label: '🏆 THẮNG',
    className: 'bg-emerald-500 text-white border-emerald-200',
  },
  push: {
    label: '🤝 HÒA',
    className: 'bg-sky-500/85 text-white border-sky-200',
  },
  lose: {
    label: '💔 THUA',
    className: 'bg-rose-600/85 text-white border-rose-300',
  },
  bust: {
    label: '💥 QUẮC (>21)',
    className: 'bg-red-700/90 text-white border-red-300',
  },
};

export function BlackjackGame({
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
}: BlackjackGameProps) {
  const [selectedBet, setSelectedBet] = useState(
    Math.max(state.settings.minBet, Math.min(100, state.settings.maxBet)),
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [hintAction, setHintAction] = useState<BlackjackAction['type'] | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    id: number;
    text: string;
    tone: 'gold' | 'rose' | 'indigo';
  } | null>(null);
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
  const prevPhaseRef = useRef(state.phase);
  const prevDealerCountRef = useRef(state.dealerCards.length);
  const prevChatCountRef = useRef(snapshot.chat.length);
  const hintTimerRef = useRef<number | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);
  const copiedInviteTimerRef = useRef<number | null>(null);
  const reactionTimersRef = useRef<Set<number>>(new Set());
  const lastRibbonKeyRef = useRef<string>('');

  const isHost = snapshot.hostId === myPlayerId;
  const isHandOver = state.phase === 'hand_over';

  // Local hot-seat seamlessly targets whichever non-bot human currently needs to act
  const actingPlayerId = useMemo(() => {
    if (mode === 'local') {
      if (state.phase === 'betting') {
        const pendingBet = state.players.find((p) => !p.isBot && !p.hasBet);
        if (pendingBet) return pendingBet.id;
      } else if (state.phase === 'insurance') {
        const pendingIns = state.players.find(
          (p) => !p.isBot && p.insuranceDecision === 'pending',
        );
        if (pendingIns) return pendingIns.id;
      } else if (state.phase === 'player_turns') {
        const active = state.players[state.activePlayerIndex];
        if (active && !active.isBot) return active.id;
      }
    }
    return myPlayerId;
  }, [mode, state, myPlayerId]);

  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === actingPlayerId) ?? state.players[0],
    [state.players, actingPlayerId],
  );
  const otherPlayers = useMemo(
    () => state.players.filter((p) => p.id !== myPlayer?.id),
    [state.players, myPlayer],
  );

  const activeTurnPlayer = state.players[state.activePlayerIndex];
  const isMyTurn =
    state.phase === 'player_turns' &&
    Boolean(activeTurnPlayer) &&
    !activeTurnPlayer.isBot &&
    activeTurnPlayer.id === actingPlayerId;

  const activeHand = isMyTurn ? myPlayer?.hands[state.activeHandIndex] : undefined;
  const canDouble = Boolean(
    isMyTurn && myPlayer && activeHand && canDoubleBlackjackHand(activeHand, myPlayer.chips),
  );
  const canSplit = Boolean(
    isMyTurn &&
      myPlayer &&
      canSplitBlackjackHand(myPlayer.hands, state.activeHandIndex, myPlayer.chips),
  );

  const needsMyBet = state.phase === 'betting' && Boolean(myPlayer && !myPlayer.hasBet);
  const needsMyInsurance =
    state.phase === 'insurance' &&
    Boolean(myPlayer && myPlayer.insuranceDecision === 'pending');

  const maxAllowedBet = Math.min(
    state.settings.maxBet,
    Math.max(state.settings.minBet, myPlayer?.chips ?? state.settings.minBet),
  );

  useEffect(() => {
    setSelectedBet((prev) => {
      const clamped = Math.max(state.settings.minBet, Math.min(prev, maxAllowedBet));
      return clamped;
    });
  }, [maxAllowedBet, state.settings.minBet, state.roundNumber]);

  const dealerEval = useMemo(
    () => (state.dealerCards.length > 0 ? evaluateBlackjackHand(state.dealerCards) : null),
    [state.dealerCards],
  );

  const dealerUpCard = state.dealerCards[0] ? parseBlackjackCard(state.dealerCards[0]) : null;

  const myWonAnyHand = Boolean(
    myPlayer?.hands.some((h) => h.outcome === 'win' || h.outcome === 'blackjack'),
  );

  const showCallout = useCallback((text: string, tone: 'gold' | 'rose' | 'indigo') => {
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    setCalloutRibbon({ id: Date.now(), text, tone });
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);
  }, []);

  // Celebratory 1.4s Callout Ribbon for BLACKJACK 21!, DOUBLE DOWN!, BUST!
  useEffect(() => {
    const myCardCount = myPlayer?.hands.reduce((sum, h) => sum + h.cards.length, 0) ?? 0;
    const key = `${state.roundNumber}_${state.phase}_${state.activeHandIndex}_${myCardCount}_${state.lastEvent}`;
    if (key === lastRibbonKeyRef.current) return;
    lastRibbonKeyRef.current = key;

    const upperEv = state.lastEvent.toUpperCase();
    const hasMyBj = Boolean(
      myPlayer?.hands.some((h) => h.outcome === 'blackjack' || evaluateBlackjackHand(h.cards, h.fromSplit).isBlackjack),
    );
    const hasMyBust = Boolean(
      myPlayer?.hands.some((h) => h.outcome === 'bust' || evaluateBlackjackHand(h.cards, h.fromSplit).isBust),
    );
    const hasMyDouble = Boolean(myPlayer?.hands.some((h) => h.doubled));

    if (upperEv.includes('BLACKJACK') || hasMyBj) {
      showCallout('💎 BLACKJACK 21!', 'gold');
    } else if (upperEv.includes('NHÂN ĐÔI') || upperEv.includes('DOUBLE') || (hasMyDouble && state.phase === 'player_turns')) {
      showCallout('⚡ DOUBLE DOWN!', 'indigo');
    } else if (upperEv.includes('QUẮC') || upperEv.includes('BUST') || hasMyBust) {
      showCallout('💥 BUST!', 'rose');
    }
  }, [myPlayer?.hands, showCallout, state.activeHandIndex, state.lastEvent, state.phase, state.roundNumber]);

  // Auto-clear hint toast on turn/hand/round change & cleanup timers on unmount
  useEffect(() => {
    setHintToast(null);
    setHintAction(null);
  }, [state.roundNumber, state.phase, state.activePlayerIndex, state.activeHandIndex, myPlayer?.hands.length]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
      if (copiedInviteTimerRef.current !== null) window.clearTimeout(copiedInviteTimerRef.current);
      for (const timer of reactionTimersRef.current) {
        window.clearTimeout(timer);
      }
      reactionTimersRef.current.clear();
    };
  }, []);

  // Escape key dismissal for Rules modal and Chat drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showRules) {
        setShowRules(false);
      } else if (showChat) {
        setShowChat(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRules, showChat]);

  // On-Demand Basic Strategy Advice — runs getNextBlackjackBotAction STRICTLY on tap (0 render-time AI!)
  const handleSmartHint = useCallback(() => {
    if (!myPlayer || (!isMyTurn && !needsMyInsurance)) return;
    const simulatedState: BlackjackState = {
      ...state,
      players: state.players.map((p) => (p.id === myPlayer.id ? { ...p, isBot: true } : p)),
    };
    const suggested = getNextBlackjackBotAction(simulatedState);
    const ev = activeHand ? evaluateBlackjackHand(activeHand.cards, activeHand.fromSplit) : null;
    const ptsLabel = ev ? `${ev.isSoft ? 'Mềm ' : ''}${ev.total} điểm` : '';

    let msg = '💡 Chiến thuật cơ bản: Cân nhắc kỹ lá ngửa của Nhà Cái!';
    if (suggested?.type === 'hit') {
      msg = `💡 Chiến thuật chuẩn: Nên Rút bài (Hit)${ptsLabel ? ` — đang ${ptsLabel}` : ''}!`;
    } else if (suggested?.type === 'stand') {
      msg = `💡 Chiến thuật chuẩn: Nên Dừng (Stand)${ptsLabel ? ` ở ${ptsLabel}` : ''}!`;
    } else if (suggested?.type === 'double') {
      msg = `💡 Chiến thuật chuẩn: Nhân Đôi (Double ×2)${ptsLabel ? ` với ${ptsLabel}` : ''}!`;
    } else if (suggested?.type === 'split') {
      msg = '💡 Chiến thuật chuẩn: Nên Tách Bài (Split) để tối ưu cơ hội thắng!';
    } else if (suggested?.type === 'decline_insurance') {
      msg = '💡 Chiến thuật chuẩn: Không nên mua Bảo Hiểm!';
    } else if (suggested?.type === 'take_insurance') {
      msg = '💡 Gợi ý: Có thể mua Bảo Hiểm để bảo vệ cược!';
    }

    setHintToast(msg);
    setHintAction(suggested?.type ?? null);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintToast(null);
      setHintAction(null);
      hintTimerRef.current = null;
    }, 3600);
  }, [activeHand, isMyTurn, myPlayer, needsMyInsurance, state]);

  // Sound cues & confetti
  useEffect(() => {
    if (state.dealerCards.length > prevDealerCountRef.current) {
      soundManager.playCardDeal();
    }
    prevDealerCountRef.current = state.dealerCards.length;
  }, [state.dealerCards.length]);

  useEffect(() => {
    if (state.phase === 'hand_over' && prevPhaseRef.current !== 'hand_over') {
      if (myWonAnyHand) {
        soundManager.playWin();
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.55 },
          colors: ['#F59E0B', '#10B981', '#FDE68A', '#FB7185'],
        });
      } else {
        soundManager.playCard();
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, myWonAnyHand]);

  useEffect(() => {
    const latest = snapshot.recentReactions[snapshot.recentReactions.length - 1];
    if (!latest || latest.id === lastReactionIdRef.current) return;
    lastReactionIdRef.current = latest.id;
    soundManager.playReaction();
    const item = { ...latest, leftPct: 16 + Math.random() * 68 };
    setFloatingReactions((prev) => [...prev.slice(-6), item]);
    const timer = window.setTimeout(() => {
      reactionTimersRef.current.delete(timer);
      setFloatingReactions((prev) => prev.filter((r) => r.id !== latest.id));
    }, 2400);
    reactionTimersRef.current.add(timer);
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
    if (copiedInviteTimerRef.current !== null) {
      window.clearTimeout(copiedInviteTimerRef.current);
    }
    copiedInviteTimerRef.current = window.setTimeout(() => {
      setCopiedInvite(false);
      copiedInviteTimerRef.current = null;
    }, 1800);
  };

  const dispatchAction = async (action: BlackjackAction) => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      if (action.type === 'place_bet' || action.type === 'double' || action.type === 'take_insurance') {
        soundManager.playCoin();
        if (action.type === 'double') {
          showCallout('⚡ DOUBLE DOWN!', 'indigo');
        }
      } else if (action.type === 'hit' || action.type === 'split') {
        soundManager.playCardDeal();
      } else {
        soundManager.playStone();
      }
      const res = await onAction(action);
      if (!res.ok && res.error) {
        setActionError(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const insuranceCost = Math.floor((myPlayer?.hands[0]?.bet ?? 0) / 2);

  return (
    <GameChromeV3
      preset="casino_emerald"
      celebrate={isHandOver && myWonAnyHand}
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => (isHost ? void onBackToLobby() : onLeave())}
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold transition cursor-pointer"
            title={isHost ? 'Về sảnh phòng' : 'Rời phòng'}
            aria-label={isHost ? 'Về sảnh phòng' : 'Rời phòng chơi Blackjack'}
          >
            {isHost ? <ArrowLeft className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isHost ? 'Sảnh' : 'Thoát'}</span>
          </button>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-amber-300/35">
            <span className="text-sm leading-none">♠️</span>
            <span className="text-[11px] sm:text-xs font-black tracking-tight truncate max-w-[110px] sm:max-w-[160px]">
              Blackjack 21
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Sao chép link mời phòng"
              aria-label={copiedInvite ? 'Đã sao chép link mời phòng' : 'Sao chép link mời phòng'}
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
        <div className="px-2.5 py-0.5 rounded-full bg-slate-950/65 border border-amber-300/35 text-[11px] font-extrabold text-amber-100 truncate">
          {state.phase === 'betting'
            ? `Ván #${state.roundNumber} · Đặt cược (${state.settings.minBet}–${state.settings.maxBet})`
            : state.phase === 'insurance'
              ? '🛡️ Nhà Cái lật Át · Hỏi Bảo Hiểm (2:1)'
              : state.phase === 'player_turns'
                ? `Lượt ${activeTurnPlayer?.name ?? '...'}${
                    (activeTurnPlayer?.hands.length ?? 0) > 1
                      ? ` (Tay ${state.activeHandIndex + 1}/2)`
                      : ''
                  }`
                : `Kết thúc Ván #${state.roundNumber} · ${state.shoe.length} lá còn lại`}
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
            title="Trò chuyện"
            aria-label={showChat ? 'Đóng khung trò chuyện' : 'Mở khung trò chuyện'}
            aria-expanded={showChat}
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
            title="Luật chơi Blackjack 21"
            aria-label="Mở luật chơi Blackjack 21"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-200" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 hidden sm:flex items-center justify-center transition cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
          </button>
        </>
      }
    >
      <div className="relative flex-1 min-h-0 flex flex-col justify-between gap-1.5 [@media(min-height:520px)]:gap-2.5 px-2.5 py-1.5 [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-3 overflow-hidden">
        {/* TOP ROW: Dealer + Other Seats */}
        <div
          data-ui-slot="opponent"
          data-ui-label="Khu Đối Thủ"
          className="shrink-0 flex items-stretch justify-between gap-2 min-h-0"
        >
          {/* Dealer Table Zone */}
          <div className="flex-1 min-w-0 rounded-2xl bg-slate-950/45 border border-amber-300/30 px-3 py-1.5 [@media(min-height:520px)]:p-3 flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm leading-none">🎩</span>
                <span className="text-xs [@media(min-height:520px)]:text-sm font-black text-amber-200">
                  Nhà Cái (Dealer)
                </span>
              </div>
              <div className="text-[10px] text-emerald-200/80 font-bold">
                Dừng mọi 17 · BJ 3:2
              </div>
              {state.dealerCards.length > 0 && (
                <div className="mt-0.5 inline-flex items-center gap-1 self-start px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[11px] font-black text-amber-100">
                  {state.dealerRevealed && dealerEval
                    ? dealerEval.isBlackjack
                      ? '👑 21 BLACKJACK'
                      : dealerEval.isBust
                        ? `💥 QUẮC (${dealerEval.total})`
                        : `Tổng: ${dealerEval.total}`
                    : `Lá ngửa: ${dealerUpCard?.baseValue ?? '?'} + ?`}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end">
              {state.dealerCards.length === 0 ? (
                <div className="flex items-center gap-1.5 opacity-60">
                  <PlayingCardV3 rank="A" suit="S" faceDown size="xs" />
                  <PlayingCardV3 rank="K" suit="H" faceDown size="xs" />
                </div>
              ) : (
                <div className="flex items-center">
                  {state.dealerCards.map((cid, idx) => {
                    const parsed = parseBlackjackCard(cid);
                    const hideHole = !state.dealerRevealed && idx === 1;
                    return (
                      <div
                        key={`dealer-${state.roundNumber}-${cid}-${idx}-${hideHole ? 'down' : 'up'}`}
                        style={{ animationDelay: `${idx * 65}ms` }}
                        className={`anim-card-from-top ${idx > 0 ? '-ml-3 [@media(min-height:520px)]:-ml-4' : ''}`}
                      >
                        <PlayingCardV3
                          rank={parsed.rank}
                          suit={parsed.suit}
                          faceDown={hideHole}
                          size="sm"
                          highlighted={Boolean(state.dealerRevealed && dealerEval?.isBlackjack)}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Other Players Compact Strip */}
          {otherPlayers.length > 0 && (
            <div className="flex items-stretch gap-1.5 shrink-0 max-w-[48%] overflow-hidden">
              {otherPlayers.map((op) => {
                const avatar = getAvatarById(op.avatarId);
                const isActiveOp =
                  state.phase === 'player_turns' && activeTurnPlayer?.id === op.id;
                const mainHand = op.hands[0];
                const evalOp = mainHand ? evaluateBlackjackHand(mainHand.cards) : null;
                return (
                  <div
                    key={op.id}
                    className={`rounded-xl px-2 py-1 [@media(min-height:520px)]:p-2 border min-w-[118px] sm:min-w-[140px] flex flex-col justify-between gap-1 ${
                      isActiveOp
                        ? 'bg-amber-500/25 border-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.3)]'
                        : 'bg-slate-950/45 border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-sm leading-none">{avatar.emoji}</span>
                        <span className="text-[10px] font-extrabold truncate">{op.name}</span>
                      </div>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-amber-200 shrink-0">
                        <Coins className="w-3 h-3" />
                        {op.chips}
                      </span>
                    </div>
                    {mainHand && mainHand.cards.length > 0 ? (
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center">
                          {mainHand.cards.slice(0, 4).map((cid, i) => {
                            const p = parseBlackjackCard(cid);
                            return (
                              <div
                                key={`op-${state.roundNumber}-${op.id}-${cid}-${i}`}
                                style={{ animationDelay: `${i * 55}ms` }}
                                className={`anim-card-from-top ${i > 0 ? '-ml-4' : ''}`}
                              >
                                <PlayingCardV3 rank={p.rank} suit={p.suit} size="xs" />
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="text-[11px] font-black text-white">
                            {evalOp?.total ?? 0}
                          </span>
                          {op.hands.length > 1 && (
                            <span className="text-[9px] font-bold text-amber-200">2 tay</span>
                          )}
                          {isHandOver && (
                            <span
                              className={`px-1 py-0.5 rounded text-[8px] font-black border ${
                                OUTCOME_BADGE[mainHand.outcome].className
                              }`}
                            >
                              {mainHand.outcome.toUpperCase()}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-[10px] text-white/65 font-bold">
                        {op.hasBet ? '✅ Đã đặt cược' : '⏳ Đang chọn cược...'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* CENTER ROW: Active Player Hands OR Betting Tray OR Insurance Prompt */}
        <div
          data-ui-slot="board"
          data-ui-label="Sân Bài Giữa"
          className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden"
        >
          {/* Status / Error Banner */}
          <div
            role="status"
            aria-live="polite"
            className="px-3 py-0.5 rounded-full bg-slate-950/60 border border-white/15 text-[11px] font-bold text-emerald-100 max-w-full truncate"
          >
            {actionError ?? state.lastEvent}
          </div>

          {/* Dramatic 1.4s Callout Ribbon (pointer-events-none, zero backdrop-filter!) */}
          {calloutRibbon && (
            <div
              key={calloutRibbon.id}
              role="status"
              aria-live="polite"
              className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full font-black text-xs sm:text-sm tracking-wide border shadow-xl whitespace-nowrap ${
                calloutRibbon.tone === 'rose'
                  ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white border-rose-200'
                  : calloutRibbon.tone === 'indigo'
                    ? 'bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-500 text-white border-indigo-200'
                    : 'bg-gradient-to-r from-amber-400 via-yellow-500 to-orange-500 text-slate-950 border-amber-100'
              }`}
            >
              {calloutRibbon.text}
            </div>
          )}

          {/* On-Demand Basic Strategy Toast (pointer-events-none, zero backdrop-filter!) */}
          {hintToast && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute bottom-1 right-2 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 z-30 px-3.5 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/85 text-amber-100 font-black text-[11px] sm:text-xs shadow-xl anim-tile-pop max-w-[90%] truncate"
            >
              {hintToast}
            </div>
          )}

          {state.phase === 'betting' ? (
            <div className="bg-slate-950/92 rounded-2xl px-4 py-2.5 [@media(min-height:520px)]:p-5 border border-amber-300/45 shadow-2xl max-w-lg w-full flex flex-col items-center gap-2 [@media(min-height:520px)]:gap-3">
              <div className="flex items-center gap-2 text-xs [@media(min-height:520px)]:text-sm font-black text-amber-200">
                <Coins className="w-4 h-4 text-amber-300" />
                <span>
                  {needsMyBet
                    ? `${myPlayer?.name}: Chọn mức cược (Số dư: ${myPlayer?.chips ?? 0})`
                    : 'Đang chờ người chơi khác đặt cược...'}
                </span>
              </div>

              {needsMyBet && (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {CHIP_DENOMS.map((amt) => {
                      const disabledChip = amt > maxAllowedBet;
                      const activeChip = selectedBet === amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          disabled={disabledChip}
                          aria-pressed={activeChip}
                          aria-label={`Chọn mức cược ${amt} xu`}
                          onClick={() => {
                            setSelectedBet(amt);
                            soundManager.playCoin();
                          }}
                          className={`px-3 py-1.5 rounded-full font-black text-xs border-2 inline-flex items-center gap-1 transition cursor-pointer ${
                            activeChip
                              ? 'bg-amber-400 text-slate-950 border-white scale-105 shadow-lg'
                              : disabledChip
                                ? 'bg-white/5 text-white/30 border-white/10 cursor-not-allowed'
                                : 'bg-emerald-950/70 hover:bg-emerald-800/70 text-amber-100 border-amber-300/55'
                          }`}
                        >
                          <Coins className="w-3.5 h-3.5" />
                          {amt}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      aria-pressed={selectedBet === maxAllowedBet}
                      aria-label={`Chọn cược tối đa ${maxAllowedBet} xu`}
                      onClick={() => {
                        setSelectedBet(maxAllowedBet);
                        soundManager.playCoin();
                      }}
                      className={`px-3 py-1.5 rounded-full font-black text-xs border-2 transition cursor-pointer ${
                        selectedBet === maxAllowedBet
                          ? 'bg-rose-500 text-white border-white scale-105'
                          : 'bg-rose-950/70 hover:bg-rose-800/70 text-rose-100 border-rose-300/55'
                      }`}
                    >
                      Tối đa ({maxAllowedBet})
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Đặt cược ${selectedBet} xu và chia bài`}
                    onClick={() =>
                      void dispatchAction({
                        type: 'place_bet',
                        playerId: actingPlayerId,
                        amount: selectedBet,
                      })
                    }
                    className="arcade-btn-3d px-6 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 text-slate-950 font-black text-xs [@media(min-height:520px)]:text-sm inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    Đặt {selectedBet} Xu & Chia Bài
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="w-full flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5">
              {/* Insurance Modal Strip when Dealer shows Ace */}
              {needsMyInsurance && (
                <div className="bg-slate-950/92 rounded-xl px-3.5 py-2 border border-amber-300/75 flex flex-wrap items-center justify-center gap-2 shadow-xl animate-pop-in">
                  <span className="text-xs font-black text-amber-200 inline-flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-amber-300" />
                    Nhà Cái có Át! Mua Bảo Hiểm ({insuranceCost} Xu, trả 2:1)?
                  </span>
                  <button
                    type="button"
                    onClick={handleSmartHint}
                    aria-label="Gợi ý chiến thuật bảo hiểm Blackjack"
                    className="px-2.5 py-1 rounded-lg bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-800" />
                    Gợi ý
                  </button>
                  <button
                    type="button"
                    disabled={busy || (myPlayer?.chips ?? 0) < insuranceCost}
                    aria-label={`Mua bảo hiểm với giá ${insuranceCost} xu`}
                    onClick={() =>
                      void dispatchAction({
                        type: 'take_insurance',
                        playerId: actingPlayerId,
                      })
                    }
                    className={`px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 font-black text-xs cursor-pointer ${
                      hintAction === 'take_insurance' ? 'ring-2 ring-white animate-pulse' : ''
                    }`}
                  >
                    Mua ({insuranceCost})
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label="Không mua bảo hiểm"
                    onClick={() =>
                      void dispatchAction({
                        type: 'decline_insurance',
                        playerId: actingPlayerId,
                      })
                    }
                    className={`px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs cursor-pointer ${
                      hintAction === 'decline_insurance' ? 'ring-2 ring-amber-300 animate-pulse' : ''
                    }`}
                  >
                    Không mua
                  </button>
                </div>
              )}

              {/* My Hand(s) — 1 Hand or 2 Split Hands Side-by-Side */}
              {myPlayer && myPlayer.hands.length > 0 && (
                <div className="flex items-center justify-center gap-3 [@media(min-height:520px)]:gap-5 w-full max-w-3xl">
                  {myPlayer.hands.map((hand, handIdx) => {
                    const evalH = evaluateBlackjackHand(hand.cards);
                    const isActiveSplitHand =
                      isMyTurn && state.activeHandIndex === handIdx;
                    const isSplit = myPlayer.hands.length > 1;
                    const badgeMeta = OUTCOME_BADGE[hand.outcome];

                    return (
                      <div
                        key={`hand-${handIdx}`}
                        className={`rounded-2xl px-3 py-2 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-3 border flex flex-col items-center gap-1.5 transition ${
                          isActiveSplitHand
                            ? 'bg-emerald-950/65 border-amber-300 ring-2 ring-amber-300/60 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                            : 'bg-slate-950/45 border-white/15'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 flex-wrap justify-center">
                          {isSplit && (
                            <span className="px-1.5 py-0.5 rounded bg-white/15 text-[10px] font-black text-amber-200">
                              Tay {handIdx + 1}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full bg-slate-900/80 border border-white/20 text-[11px] font-black text-white">
                            {evalH.isBlackjack
                              ? '21 BLACKJACK!'
                              : evalH.isSoft
                                ? `Mềm ${evalH.total}`
                                : `${evalH.total} điểm`}
                          </span>
                          <span
                            key={`bet-${handIdx}-${hand.bet}`}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[10px] font-black text-amber-200 anim-tile-pop"
                          >
                            <Coins className="w-3 h-3" />
                            {hand.bet}
                            {hand.doubled ? ' (×2)' : ''}
                          </span>
                        </div>

                        <div className="flex items-center justify-center py-0.5">
                          {hand.cards.map((cid, cIdx) => {
                            const parsed = parseBlackjackCard(cid);
                            return (
                              <div
                                key={`my-${state.roundNumber}-${handIdx}-${cid}-${cIdx}`}
                                style={{ animationDelay: `${cIdx * 65}ms` }}
                                className={`anim-card-from-bottom ${
                                  cIdx > 0
                                    ? isSplit
                                      ? '-ml-3'
                                      : '-ml-2 [@media(min-height:520px)]:-ml-3'
                                    : ''
                                }`}
                              >
                                <PlayingCardV3
                                  rank={parsed.rank}
                                  suit={parsed.suit}
                                  size={isSplit ? 'sm' : 'md'}
                                  highlighted={
                                    hand.outcome === 'blackjack' || hand.outcome === 'win'
                                  }
                                />
                              </div>
                            );
                          })}
                        </div>

                        {isHandOver && (
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${badgeMeta.className}`}
                            >
                              {badgeMeta.label}
                            </span>
                            {hand.payout > 0 && (
                              <span className="text-[11px] font-black text-emerald-300 inline-flex items-center gap-0.5">
                                <Coins className="w-3 h-3" />+{hand.payout}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* BOTTOM ACTION DOCK (Extra right padding on hand_over so Dare Wheel NEVER overlaps!) */}
        <div
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className={`shrink-0 rounded-2xl bg-slate-950/70 border border-white/15 px-2 min-[740px]:px-2.5 py-1.5 [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-2.5 flex items-center justify-between gap-1.5 min-[740px]:gap-2 ${
            isHandOver ? 'pr-36 min-[740px]:pr-48' : ''
          }`}
        >
          {/* My Player Stats */}
          {myPlayer && (
            <div className="flex items-center gap-2 min-w-0 shrink-0">
              <span className="text-xl leading-none">
                {getAvatarById(myPlayer.avatarId).emoji}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-black truncate max-w-[110px] sm:max-w-[150px]">
                  {myPlayer.name}
                </div>
                <div className="flex items-center gap-2 text-[11px] font-extrabold text-amber-200">
                  <span
                    key={`my-chips-${myPlayer.chips}`}
                    className="inline-flex items-center gap-0.5 anim-tile-pop"
                  >
                    <Coins className="w-3.5 h-3.5 text-amber-300" />
                    {myPlayer.chips}
                  </span>
                  <span className="text-emerald-300/90 text-[10px]">
                    🏆 {myPlayer.handsWon}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 [@media(min-height:520px)]:gap-2 flex-wrap justify-center">
            {isMyTurn && (
              <>
                <button
                  type="button"
                  onClick={handleSmartHint}
                  title="Gợi ý Basic Strategy Blackjack"
                  aria-label="Gợi ý chiến thuật cơ bản Blackjack"
                  className="px-2 min-[740px]:px-2.5 py-1.5 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-2 rounded-xl bg-amber-300 hover:bg-amber-200 border border-amber-100 text-slate-950 font-black text-[11px] min-[740px]:text-xs inline-flex items-center gap-1 cursor-pointer transition active:scale-95 whitespace-nowrap"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                  <span>Gợi ý</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label="Rút thêm bài"
                  onClick={() => void dispatchAction({ type: 'hit', playerId: actingPlayerId })}
                  className={`arcade-btn-3d px-2.5 min-[740px]:px-3.5 py-1.5 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black text-[11px] min-[740px]:text-xs cursor-pointer whitespace-nowrap ${
                    hintAction === 'hit' ? 'ring-2 ring-white animate-pulse' : ''
                  }`}
                >
                  <span className="min-[740px]:hidden">🃏 Rút</span>
                  <span className="hidden min-[740px]:inline">🃏 Rút Bài (Hit)</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label="Dừng rút bài"
                  onClick={() => void dispatchAction({ type: 'stand', playerId: actingPlayerId })}
                  className={`arcade-btn-3d px-2.5 min-[740px]:px-3.5 py-1.5 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[11px] min-[740px]:text-xs cursor-pointer whitespace-nowrap ${
                    hintAction === 'stand' ? 'ring-2 ring-white animate-pulse' : ''
                  }`}
                >
                  <span className="min-[740px]:hidden">✋ Dừng</span>
                  <span className="hidden min-[740px]:inline">✋ Dừng (Stand)</span>
                </button>
                {canDouble && (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label="Nhân đôi tiền cược và rút 1 lá"
                    onClick={() =>
                      void dispatchAction({ type: 'double', playerId: actingPlayerId })
                    }
                    className={`px-2 min-[740px]:px-3 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-indigo-500/85 hover:bg-indigo-400 border border-indigo-200/60 text-white font-black text-[11px] min-[740px]:text-xs cursor-pointer whitespace-nowrap ${
                      hintAction === 'double' ? 'ring-2 ring-amber-300 animate-pulse' : ''
                    }`}
                  >
                    <span className="min-[740px]:hidden">×2 Đôi</span>
                    <span className="hidden min-[740px]:inline">×2 Nhân Đôi</span>
                  </button>
                )}
                {canSplit && (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label="Tách bài thành hai tay"
                    onClick={() =>
                      void dispatchAction({ type: 'split', playerId: actingPlayerId })
                    }
                    className={`px-2 min-[740px]:px-3 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-rose-500/85 hover:bg-rose-400 border border-rose-200/60 text-white font-black text-[11px] min-[740px]:text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      hintAction === 'split' ? 'ring-2 ring-amber-300 animate-pulse' : ''
                    }`}
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span className="min-[740px]:hidden">Tách</span>
                    <span className="hidden min-[740px]:inline">Tách Bài</span>
                  </button>
                )}
              </>
            )}

            {isHandOver && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  aria-label="Chia ván Blackjack mới"
                  onClick={() =>
                    void dispatchAction({ type: 'next_round', playerId: actingPlayerId })
                  }
                  className="arcade-btn-3d px-4 py-1.5 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Ván Mới
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label="Đặt lại bàn Blackjack"
                  onClick={() =>
                    void dispatchAction({ type: 'reset_game', playerId: actingPlayerId })
                  }
                  className="px-3 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Đặt lại
                </button>
              </>
            )}
          </div>

          {/* Quick Reactions (hidden during hand_over to preserve extra breathing room) */}
          {!isHandOver && (
            <div className="hidden md:flex items-center gap-1 shrink-0">
              {QUICK_REACTIONS.slice(0, 4).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`Thả cảm xúc ${emoji}`}
                  onClick={() => void onSendReaction(emoji)}
                  className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-sm flex items-center justify-center transition active:scale-90 cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Floating Reactions */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              style={{ left: `${r.leftPct}%` }}
              className="absolute bottom-14 flex flex-col items-center animate-bounce"
            >
              <span className="text-3xl drop-shadow-lg">{r.emoji}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-slate-950/75 text-[9px] font-bold text-white">
                {r.senderName}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Trò chuyện bàn Blackjack 21"
          className="absolute top-9 right-0 bottom-0 w-72 max-w-[85vw] z-40 bg-slate-950/96 border-l border-white/15 flex flex-col p-3 gap-2 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-amber-200">💬 Trò chuyện bàn Casino</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              aria-label="Đóng trò chuyện"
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
                aria-label={`Thả cảm xúc ${emoji}`}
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
                  <span className="font-black text-amber-200">{msg.senderName}: </span>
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
              aria-label="Nhập tin nhắn trò chuyện"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
              className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Blackjack 21 Casino"
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="bg-slate-950/96 rounded-2xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-4 border border-amber-300/40 shadow-2xl space-y-2.5 text-xs text-white/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-200">♠️ Luật Blackjack 21 Casino</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi Blackjack 21"
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
              <li>Mục tiêu: Đạt tổng điểm gần <b>21</b> hơn Nhà Cái mà không vượt quá 21 (Quắc).</li>
              <li><b>Blackjack tự nhiên</b> (Át + 10/J/Q/K ngay 2 lá đầu) trả thưởng <b>3:2</b>!</li>
              <li><b>Nhân Đôi (Double ×2)</b>: Tăng gấp đôi tiền cược, rút thêm đúng 1 lá và tự động dừng.</li>
              <li><b>Tách Bài (Split)</b>: Khi 2 lá đầu bằng giá trị, tách thành 2 tay riêng biệt để đấu độc lập!</li>
              <li><b>Bảo Hiểm (Insurance)</b>: Khi Nhà Cái lật lá Át, có thể đặt nửa cược (trả 2:1 nếu Nhà Cái có Blackjack).</li>
              <li>Hết xu sẽ được tự động nạp lại 1000 Xu miễn phí ở ván tiếp theo!</li>
            </ul>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
