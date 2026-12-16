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
  evaluateGinHand,
  findBestGinRummyAction,
  findBestKnockDiscard,
  formatGinCardLabel,
  formatGinRank,
  getGinSuitSymbol,
  type GinBotAdvice,
  type GinCard,
  type GinRummyAction,
  type GinRummyState,
} from '../../../../../packages/shared/src/games/ginrummy/index';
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

export interface GinRummyGameProps {
  snapshot: RoomSnapshot;
  state: GinRummyState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: GinRummyAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function isRedSuit(suit: GinCard['suit']): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

function MiniCardFace({
  card,
  size = 'hand',
}: {
  card: GinCard;
  size?: 'xs' | 'hand' | 'pile';
}) {
  const red = isRedSuit(card.suit);
  const rank = formatGinRank(card.rank);
  const suitSym = getGinSuitSymbol(card.suit);
  const inkCls = red ? 'text-rose-600' : 'text-slate-900';

  if (size === 'xs') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded border border-amber-200/80 bg-[#FFFDF8] px-1 py-0.5 text-[10px] font-black leading-none shadow-sm ${inkCls}`}
      >
        {rank}
        {suitSym}
      </span>
    );
  }

  if (size === 'pile') {
    return (
      <div
        className={`relative flex h-full w-full flex-col justify-between rounded-xl bg-gradient-to-b from-white via-[#FFFDF7] to-[#EFE8D5] p-1.5 select-none ${inkCls}`}
      >
        <div className="flex items-center justify-between text-xs sm:text-sm font-black leading-none">
          <span>{rank}</span>
          <span>{suitSym}</span>
        </div>
        <div className="text-center text-2xl sm:text-3xl leading-none font-black">
          {suitSym}
        </div>
        <div className="flex items-center justify-between text-xs sm:text-sm font-black leading-none rotate-180">
          <span>{rank}</span>
          <span>{suitSym}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between rounded-lg bg-gradient-to-b from-white via-[#FFFDF7] to-[#EFE8D5] px-1 py-0.5 select-none ${inkCls}`}
    >
      <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-black leading-none">
        <span>{rank}</span>
        <span>{suitSym}</span>
      </div>
      <div className="text-center text-base sm:text-lg leading-none font-black">
        {suitSym}
      </div>
      <div className="text-right text-[9px] sm:text-[10px] font-black leading-none opacity-80">
        {rank}
      </div>
    </div>
  );
}

export function GinRummyGame({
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
}: GinRummyGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const activePlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const isTwoHumanLocal =
    mode === 'local' && state.players.every((p) => !p.isBot);

  const viewedPlayer = isTwoHumanLocal ? activePlayer : myPlayer;
  const rivalPlayer = useMemo(
    () =>
      state.players.find((p) => p.id !== viewedPlayer?.id) ??
      state.players[1] ??
      state.players[0],
    [state.players, viewedPlayer?.id]
  );

  const isMyInteractiveTurn = useMemo(() => {
    if (state.phase !== 'playing') return false;
    if (!activePlayer || activePlayer.isBot) return false;
    if (isTwoHumanLocal) return true;
    return activePlayer.id === myPlayer?.id;
  }, [state.phase, activePlayer, isTwoHumanLocal, myPlayer?.id]);

  // Pure deterministic visual grouping of viewedPlayer's hand into Melds & Deadwood
  const handEval = useMemo(
    () => evaluateGinHand(viewedPlayer?.hand ?? [], state.settings.knockThreshold),
    [viewedPlayer?.hand, state.settings.knockThreshold]
  );

  // Check if Knock / Gin is available right now (only in discard stage on active turn)
  const knockOption = useMemo(() => {
    if (!isMyInteractiveTurn || state.turnStage !== 'discard' || !viewedPlayer) return null;
    return findBestKnockDiscard(
      viewedPlayer.hand,
      state.drewFromDiscardId,
      state.settings.knockThreshold
    );
  }, [
    isMyInteractiveTurn,
    state.turnStage,
    viewedPlayer,
    state.drewFromDiscardId,
    state.settings.knockThreshold,
  ]);

  // Transient UI states (strictly on-demand hints, zero render-time AI)
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [hintAdvice, setHintAdvice] = useState<GinBotAdvice | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'emerald' | 'amber' | 'rose' } | null>(
    null
  );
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

  // Clear hint & selection whenever state advances
  const prevSeqRef = useRef(state.lastEventSeq);
  useEffect(() => {
    if (state.lastEventSeq !== prevSeqRef.current) {
      prevSeqRef.current = state.lastEventSeq;
      setSelectedCardId(null);
      setHintAdvice(null);
      setToast(null);
      if (state.phase === 'playing') {
        soundManager.playStone();
      }
    }
  }, [state.lastEventSeq, state.phase]);

  // Victory confetti & SFX
  const prevPhaseRef = useRef(state.phase);
  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      if (state.winnerId === null || state.winnerId === myPlayer?.id || isTwoHumanLocal) {
        soundManager.playWin();
        confetti({ particleCount: 95, spread: 76, origin: { y: 0.56 } });
      } else {
        soundManager.playAlert();
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayer?.id, isTwoHumanLocal]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!hintAdvice) return;
    const t = window.setTimeout(() => setHintAdvice(null), 4200);
    return () => window.clearTimeout(t);
  }, [hintAdvice]);

  // Floating couple reactions & tracked timers
  const lastReactionIdRef = useRef<string | null>(null);
  const copiedInviteTimerRef = useRef<number | null>(null);
  const reactionTimersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    return () => {
      if (copiedInviteTimerRef.current !== null) {
        window.clearTimeout(copiedInviteTimerRef.current);
      }
      for (const timer of reactionTimersRef.current) {
        window.clearTimeout(timer);
      }
      reactionTimersRef.current.clear();
    };
  }, []);

  // Escape dismissal for Rules modal, Chat drawer, or selected discard card
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showRules) {
        setShowRules(false);
      } else if (showChat) {
        setShowChat(false);
      } else if (selectedCardId !== null) {
        setSelectedCardId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRules, showChat, selectedCardId]);

  useEffect(() => {
    const reactions = snapshot.recentReactions;
    if (!reactions || reactions.length === 0) return;
    const latest = reactions[reactions.length - 1];
    if (latest.id === lastReactionIdRef.current) return;
    lastReactionIdRef.current = latest.id;
    soundManager.playReaction();
    setFloatingReactions((prev) => [...prev.slice(-6), latest]);
    const timer = window.setTimeout(() => {
      reactionTimersRef.current.delete(timer);
      setFloatingReactions((prev) => prev.filter((item) => item.id !== latest.id));
    }, 2400);
    reactionTimersRef.current.add(timer);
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

  const runAction = useCallback(
    async (action: GinRummyAction) => {
      if (busy) return;
      setBusy(true);
      try {
        const res = await onActionRef.current(action);
        if (!res.ok && res.error) {
          soundManager.playAlert();
          setToast({ text: `⚠️ ${res.error}`, tone: 'rose' });
        }
      } finally {
        setBusy(false);
      }
    },
    [busy]
  );

  const handleDrawStock = useCallback(() => {
    const cur = stateRef.current;
    const actor = cur.players[cur.currentPlayerIndex];
    if (!isMyInteractiveTurn || cur.turnStage !== 'draw' || !actor) return;
    void runAction({ type: 'DRAW_STOCK', playerId: actor.id });
  }, [isMyInteractiveTurn, runAction]);

  const handleDrawDiscard = useCallback(() => {
    const cur = stateRef.current;
    const actor = cur.players[cur.currentPlayerIndex];
    if (!isMyInteractiveTurn || cur.turnStage !== 'draw' || !actor) return;
    if (cur.discardPile.length === 0) return;
    void runAction({ type: 'DRAW_DISCARD', playerId: actor.id });
  }, [isMyInteractiveTurn, runAction]);

  const handleDiscardSelected = useCallback(
    (cardId: string) => {
      const cur = stateRef.current;
      const actor = cur.players[cur.currentPlayerIndex];
      if (!isMyInteractiveTurn || cur.turnStage !== 'discard' || !actor) return;
      void runAction({ type: 'DISCARD_CARD', playerId: actor.id, cardId });
    },
    [isMyInteractiveTurn, runAction]
  );

  const handleCardTap = useCallback(
    (card: GinCard) => {
      const cur = stateRef.current;
      if (!isMyInteractiveTurn || cur.turnStage !== 'discard' || busy) return;
      if (cur.drewFromDiscardId === card.id) {
        soundManager.playAlert();
        setToast({
          text: `⚠️ Không thể bỏ lại ngay lá ${formatGinCardLabel(card)} vừa nhặt!`,
          tone: 'amber',
        });
        return;
      }

      if (selectedCardId === card.id) {
        // 2nd tap on selected card immediately discards it!
        handleDiscardSelected(card.id);
      } else {
        soundManager.playStone();
        setSelectedCardId(card.id);
      }
    },
    [busy, handleDiscardSelected, isMyInteractiveTurn, selectedCardId]
  );

  const handleKnock = useCallback(() => {
    const cur = stateRef.current;
    const actor = cur.players[cur.currentPlayerIndex];
    if (!isMyInteractiveTurn || cur.turnStage !== 'discard' || !actor || !knockOption) return;

    // If user selected a card that ALSO qualifies for Knock, use their chosen card; otherwise use optimal knock discard!
    let discardId = knockOption.discardCard.id;
    if (selectedCardId && selectedCardId !== cur.drewFromDiscardId) {
      const rem = actor.hand.filter((c) => c.id !== selectedCardId);
      const ev = evaluateGinHand(rem, cur.settings.knockThreshold);
      if (ev.canKnock) {
        discardId = selectedCardId;
      }
    }

    soundManager.playBigHit();
    void runAction({ type: 'KNOCK', playerId: actor.id, discardCardId: discardId });
  }, [isMyInteractiveTurn, knockOption, runAction, selectedCardId]);

  // Strictly on-demand 💡 Gợi ý button (zero render-time AI)
  const handleRequestHint = useCallback(() => {
    const cur = stateRef.current;
    if (cur.phase !== 'playing' || !isMyInteractiveTurn) return;

    const advice = findBestGinRummyAction(cur);
    if (!advice) return;
    soundManager.playBigHit();
    setHintAdvice(advice);
    if (advice.highlightCardId) {
      setSelectedCardId(advice.highlightCardId);
    }
    setToast({ text: `💡 Gợi ý: ${advice.reason}`, tone: 'emerald' });
  }, [isMyInteractiveTurn]);

  const handleCopyInvite = useCallback(() => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    if (copiedInviteTimerRef.current !== null) {
      window.clearTimeout(copiedInviteTimerRef.current);
    }
    copiedInviteTimerRef.current = window.setTimeout(() => {
      setCopiedInvite(false);
      copiedInviteTimerRef.current = null;
    }, 1800);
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

  const topDiscard =
    state.discardPile.length > 0
      ? state.discardPile[state.discardPile.length - 1]
      : null;
  const viewedAvatar = getAvatarById(viewedPlayer?.avatarId ?? 'peach');
  const rivalAvatar = getAvatarById(rivalPlayer?.avatarId ?? 'bunny');
  const winnerPlayer = state.players.find((p) => p.id === state.winnerId);

  const canDrawNow = isMyInteractiveTurn && state.turnStage === 'draw' && !busy;
  const canDiscardNow = isMyInteractiveTurn && state.turnStage === 'discard' && !busy;

  const renderHandCardButton = (card: GinCard, inMeld: boolean) => {
    const isSelected = selectedCardId === card.id;
    const isHinted = hintAdvice?.highlightCardId === card.id;
    const isBlockedBounce = state.drewFromDiscardId === card.id && state.turnStage === 'discard';
    const isFreshDraw = state.lastDrawnCardId === card.id && state.turnStage === 'discard';

    return (
      <button
        key={card.id}
        type="button"
        disabled={!canDiscardNow}
        onClick={() => handleCardTap(card)}
        aria-pressed={isSelected}
        aria-label={`Lá ${formatGinCardLabel(card)}${inMeld ? ', trong bộ phỏm' : ', bài rác'}${
          isHinted ? ', gợi ý bỏ' : ''
        }`}
        className={`relative w-[36px] h-[54px] sm:w-[44px] sm:h-[64px] [@media(min-height:520px)]:w-[52px] [@media(min-height:520px)]:h-[74px] rounded-lg border-2 shadow-md transition-all duration-150 shrink-0 ${
          isHinted
            ? 'border-emerald-300 ring-[3px] ring-emerald-300 animate-pulse -translate-y-1.5 z-20 shadow-[0_0_16px_rgba(52,211,153,0.9)]'
            : isSelected
              ? 'border-cyan-300 ring-2 ring-cyan-300 -translate-y-2 z-10'
              : isBlockedBounce
                ? 'border-amber-400/75 opacity-75'
                : isFreshDraw
                  ? 'border-cyan-300'
                  : inMeld
                    ? 'border-amber-300'
                    : 'border-slate-300'
        } ${canDiscardNow && !isBlockedBounce ? 'cursor-pointer hover:-translate-y-1' : 'cursor-default'}`}
      >
        <MiniCardFace card={card} size="hand" />
        {isHinted && (
          <span className="pointer-events-none absolute -top-2 -right-1 rounded-full bg-emerald-600 border border-white px-1 text-[8px] font-black text-white shadow">
            💡
          </span>
        )}
        {isFreshDraw && !isHinted && (
          <span className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 rounded-full bg-cyan-400 px-1 text-[7px] font-black text-slate-950 whitespace-nowrap shadow">
            Mới
          </span>
        )}
      </button>
    );
  };

  return (
    <GameChromeV3
      preset="casino_emerald"
      celebrate={
        state.phase === 'game_over' &&
        (state.winnerId === null || state.winnerId === myPlayer?.id || isTwoHumanLocal)
      }
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => void onBackToLobby()}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 active:scale-95 transition cursor-pointer"
            title="Về sảnh phòng"
            aria-label="Về sảnh phòng"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sảnh</span>
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/85 hover:bg-white/20 active:scale-95 transition cursor-pointer"
            title="Trang chủ"
            aria-label="Rời phòng về trang chủ"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm">🃏</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-amber-100 truncate">
            Gin Rummy 10 Lá
          </span>
          <span className="rounded-full bg-emerald-500/35 border border-amber-300/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 shrink-0 tabular-nums">
            Ván {state.roundNumber} · Rác {handEval.deadwoodPoints}đ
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
              aria-label={copiedInvite ? 'Đã sao chép link mời phòng' : 'Sao chép link mời phòng'}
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
            aria-label="Mở luật chơi Gin Rummy 10 Lá"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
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
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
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
        {/* LEFT / CENTER: Emerald Casino Felt Table, Stock/Discard Piles & Auto-Grouped Hand */}
        <section
          data-ui-slot="board"
          data-ui-label="Bàn Gin Rummy 10 Lá"
          className="relative flex-1 min-w-0 h-full flex flex-col justify-between gap-1.5 rounded-2xl bg-[#063A2C]/94 border border-amber-300/35 p-1.5 sm:p-2.5 overflow-hidden"
        >
          {/* Floating Hint / Feedback Toast */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute top-2 inset-x-0 z-30 flex justify-center px-2"
            >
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

          {/* Top Opponent Card Backs Bar */}
          <div className="shrink-0 flex items-center justify-between gap-2 rounded-xl bg-black/30 border border-emerald-300/20 px-2 py-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[10.5px] font-extrabold text-emerald-100 whitespace-nowrap truncate max-w-[125px]">
                {rivalPlayer?.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer?.name}
              </span>
              <div className="flex items-center -space-x-1" aria-label={`Đối thủ có ${rivalPlayer?.hand.length ?? 0} lá`}>
                {Array.from({ length: Math.min(10, rivalPlayer?.hand.length ?? 0) }, (_, i) => (
                  <span
                    key={i}
                    className="inline-block h-4 w-3 rounded-[3px] bg-gradient-to-b from-indigo-900 to-slate-900 border border-amber-300/65 shadow-sm"
                  />
                ))}
              </div>
            </div>
            <span className="rounded-full bg-amber-400/20 border border-amber-300/45 px-2 py-0.5 text-[10px] font-black text-amber-100 whitespace-nowrap shrink-0">
              {state.phase === 'game_over'
                ? '🏁 Hạ Bài So Điểm'
                : isMyInteractiveTurn
                  ? state.turnStage === 'draw'
                    ? '📥 Bước 1: Bốc 1 lá'
                    : '📤 Bước 2: Bỏ 1 lá / Gõ Bài'
                  : `⏳ ${activePlayer?.name} đang đi...`}
            </span>
          </div>

          {/* Center Stock & Discard Piles */}
          <div className="flex-1 min-h-0 flex items-center justify-center gap-4 sm:gap-7 px-2">
            {/* Stock Pile */}
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                disabled={!canDrawNow || state.stock.length === 0}
                onClick={handleDrawStock}
                aria-label={`Bộ bài bốc còn ${state.stock.length} lá`}
                className={`relative w-[60px] h-[84px] sm:w-[72px] sm:h-[100px] [@media(min-height:520px)]:w-[84px] [@media(min-height:520px)]:h-[116px] rounded-xl border-2 bg-gradient-to-br from-indigo-800 via-slate-900 to-emerald-950 flex flex-col items-center justify-center shadow-xl transition-all duration-150 ${
                  hintAdvice?.highlightTarget === 'stock'
                    ? 'border-emerald-300 ring-[3px] ring-emerald-300 animate-pulse scale-105 shadow-[0_0_20px_rgba(52,211,153,0.9)]'
                    : canDrawNow
                      ? 'border-amber-300 hover:scale-105 active:scale-95 cursor-pointer shadow-[0_0_16px_rgba(251,191,36,0.4)]'
                      : 'border-amber-200/40 opacity-80 cursor-default'
                }`}
              >
                <div className="rounded-lg border border-amber-300/45 w-[82%] h-[84%] flex flex-col items-center justify-center bg-black/20">
                  <span className="text-lg sm:text-2xl leading-none">🃏</span>
                  <span className="mt-1 text-xs sm:text-sm font-black text-amber-200 tabular-nums">
                    {state.stock.length}
                  </span>
                </div>
                {hintAdvice?.highlightTarget === 'stock' && (
                  <span className="pointer-events-none absolute -top-2 -right-2 rounded-full bg-emerald-600 border border-white px-1.5 py-0.5 text-[9px] font-black text-white shadow">
                    💡
                  </span>
                )}
              </button>
              <span className="text-[10px] font-black text-amber-100/90 whitespace-nowrap">
                Bộ Bài ({state.stock.length})
              </span>
            </div>

            {/* Center Guidance Badge */}
            <div className="hidden sm:flex flex-col items-center text-center max-w-[140px]">
              <span className="rounded-full bg-black/35 border border-emerald-300/35 px-2.5 py-1 text-[10.5px] font-black text-emerald-100 whitespace-nowrap">
                {state.turnStage === 'draw' ? '👈 Chọn 1 tụ để bốc' : 'Chọn 1 lá để bỏ 👇'}
              </span>
              <span className="mt-1 text-[9.5px] font-semibold text-emerald-200/80">
                Rác ≤ {state.settings.knockThreshold}đ được Gõ Bài!
              </span>
            </div>

            {/* Discard Pile */}
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                disabled={!canDrawNow || !topDiscard}
                onClick={handleDrawDiscard}
                aria-label={
                  topDiscard
                    ? `Bài đánh trên cùng: ${formatGinCardLabel(topDiscard)}`
                    : 'Tụ bài đánh trống'
                }
                className={`relative w-[60px] h-[84px] sm:w-[72px] sm:h-[100px] [@media(min-height:520px)]:w-[84px] [@media(min-height:520px)]:h-[116px] rounded-xl border-2 shadow-xl transition-all duration-150 ${
                  hintAdvice?.highlightTarget === 'discard_pile'
                    ? 'border-emerald-300 ring-[3px] ring-emerald-300 animate-pulse scale-105 shadow-[0_0_20px_rgba(52,211,153,0.9)]'
                    : canDrawNow && topDiscard
                      ? 'border-amber-300 hover:scale-105 active:scale-95 cursor-pointer shadow-[0_0_16px_rgba(251,191,36,0.4)]'
                      : 'border-white/25 bg-black/30 cursor-default'
                }`}
              >
                {topDiscard ? (
                  <MiniCardFace card={topDiscard} size="pile" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-[10px] font-bold text-emerald-200/50">
                    Trống
                  </div>
                )}
                {hintAdvice?.highlightTarget === 'discard_pile' && (
                  <span className="pointer-events-none absolute -top-2 -right-2 rounded-full bg-emerald-600 border border-white px-1.5 py-0.5 text-[9px] font-black text-white shadow">
                    💡
                  </span>
                )}
              </button>
              <span className="text-[10px] font-black text-amber-100/90 whitespace-nowrap">
                Bài Đánh ({state.discardPile.length})
              </span>
            </div>
          </div>

          {/* Bottom Auto-Grouped Player Hand: Glowing Melds vs Deadwood */}
          <div className="shrink-0 rounded-xl bg-black/32 border border-amber-300/30 px-1.5 py-1.5 overflow-x-auto">
            <div className="flex items-end justify-center gap-1.5 sm:gap-2 min-w-max mx-auto">
              {/* Highlighted Meld Groups */}
              {handEval.melds.map((meld) => (
                <div
                  key={meld.id}
                  className="flex flex-col items-center rounded-xl bg-emerald-500/20 border border-amber-300/70 px-1 pt-0.5 pb-1"
                >
                  <span className="text-[8.5px] font-black uppercase tracking-wider text-amber-200 leading-none mb-0.5">
                    ✨ {meld.kind === 'set' ? 'Sáp' : 'Sảnh'}
                  </span>
                  <div className="flex items-center -space-x-1 sm:-space-x-0.5">
                    {meld.cards.map((c) => renderHandCardButton(c, true))}
                  </div>
                </div>
              ))}

              {/* Remaining Deadwood Cards */}
              {handEval.deadwood.length > 0 && (
                <div className="flex flex-col items-center rounded-xl bg-black/30 border border-rose-300/40 px-1 pt-0.5 pb-1">
                  <span className="text-[8.5px] font-black uppercase tracking-wider text-rose-200 leading-none mb-0.5 tabular-nums">
                    Rác: {handEval.deadwoodPoints}đ
                  </span>
                  <div className="flex items-center gap-0.5 sm:gap-1">
                    {handEval.deadwood.map((c) => renderHandCardButton(c, false))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Floating couple reactions */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/92 border border-amber-300/50 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Showdown Reveal Overlay */}
          {state.phase === 'game_over' && state.showdown && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Kết quả hạ bài Gin Rummy"
              className="absolute inset-0 z-30 flex items-center justify-center bg-[#031F18]/88 p-2"
            >
              <div className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl bg-[#094234] border-2 border-amber-300/70 p-3 text-center shadow-2xl">
                <div className="flex items-center justify-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-300 shrink-0" />
                  <h2 className="text-sm sm:text-base font-black text-white">
                    {state.showdown.outcome === 'gin'
                      ? '🏆 Ù GIN HUYỀN THOẠI! (+25)'
                      : state.showdown.outcome === 'undercut'
                        ? '⚡ PHẢN CÔNG UNDERCUT! (+25)'
                        : winnerPlayer
                          ? `🏆 ${winnerPlayer.name} Chiến Thắng!`
                          : '🤝 Hòa Điểm Rác!'}
                  </h2>
                </div>
                <p className="mt-0.5 text-[11px] text-emerald-100/90 font-semibold">
                  {state.winReason ?? state.statusText}
                </p>

                <div className="mt-2.5 grid grid-cols-2 gap-2 text-left">
                  {state.players.map((p) => {
                    const ev = state.showdown?.evaluations[p.id];
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl px-2 py-1.5 border ${
                          p.id === state.winnerId
                            ? 'bg-amber-400/20 border-amber-300/80'
                            : 'bg-black/35 border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold text-white">
                          <span className="truncate">{p.name}</span>
                          <span className="text-amber-200 tabular-nums shrink-0">
                            Rác {ev?.deadwoodPoints ?? p.deadwoodPoints}đ
                          </span>
                        </div>
                        {ev && ev.melds.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {ev.melds.map((m) => (
                              <span
                                key={m.id}
                                className="inline-flex items-center gap-0.5 rounded bg-emerald-500/25 border border-amber-300/50 px-1 py-0.5"
                              >
                                {m.cards.map((c) => (
                                  <MiniCardFace key={c.id} card={c} size="xs" />
                                ))}
                              </span>
                            ))}
                          </div>
                        )}
                        {ev && ev.deadwood.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-0.5 opacity-85">
                            {ev.deadwood.map((c) => (
                              <MiniCardFace key={c.id} card={c} size="xs" />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    aria-label="Chia ván Gin Rummy mới"
                    onClick={() =>
                      void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-emerald-300 px-3 py-1.5 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Chia Ván Mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT CONTROLS: Scoreboard, 💡 Gợi ý + 📤 Đánh Lá, 🔔 Gõ Bài / 🏆 Ù GIN, Footer */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Điểm & Lệnh Gin Rummy"
          className="w-[228px] sm:w-[272px] lg:w-[304px] shrink-0 h-full flex flex-col gap-1 [@media(min-height:520px)]:gap-1.5 pb-0 [@media(min-height:520px)]:pb-11 min-h-0 overflow-hidden"
        >
          {/* Dual Scoreboard & Deadwood Card */}
          <div className="rounded-xl bg-[#063A2C]/95 border border-amber-300/35 px-2 py-1 [@media(min-height:520px)]:py-1.5 space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span
                className={`font-extrabold truncate ${
                  state.phase === 'playing' && activePlayer?.id === viewedPlayer?.id
                    ? 'text-amber-200'
                    : 'text-emerald-100/85'
                }`}
              >
                {viewedAvatar.emoji} {viewedPlayer?.name ?? 'Bạn'}
              </span>
              <span className="font-black text-amber-200 tabular-nums shrink-0 text-[10px]">
                {viewedPlayer?.score ?? 0}đ · Phỏm {handEval.melds.length} · Rác {handEval.deadwoodPoints}
              </span>
            </div>

            {rivalPlayer && rivalPlayer.id !== viewedPlayer?.id && (
              <div className="pt-0.5 border-t border-white/10 flex items-center justify-between gap-1 text-[10.5px]">
                <span
                  className={`font-bold truncate ${
                    state.phase === 'playing' && activePlayer?.id === rivalPlayer.id
                      ? 'text-cyan-200'
                      : 'text-emerald-200/80'
                  }`}
                >
                  {rivalPlayer.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer.name}
                </span>
                <span className="font-black text-emerald-200 tabular-nums shrink-0 text-[10px]">
                  {rivalPlayer.score}đ · 🏆{state.matchWins[rivalPlayer.id] ?? 0}
                </span>
              </div>
            )}
          </div>

          {/* Primary Action Row 1: 💡 Gợi ý + 📤 Đánh Lá */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!isMyInteractiveTurn || busy}
              onClick={handleRequestHint}
              className="flex-1 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/75 text-emerald-50 text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap shadow"
              title="Phân tích nước bốc hoặc bỏ tối ưu giảm điểm rác"
              aria-label="Gợi ý nước bốc hoặc bỏ tối ưu giảm điểm rác"
            >
              💡 Gợi ý
            </button>
            <button
              type="button"
              disabled={
                !canDiscardNow ||
                !selectedCardId ||
                selectedCardId === state.drewFromDiscardId
              }
              onClick={() => {
                if (selectedCardId) handleDiscardSelected(selectedCardId);
              }}
              className="flex-1 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-cyan-400/25 hover:bg-cyan-400/40 border border-cyan-300/65 text-cyan-100 text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              title="Đánh bỏ lá bài đang chọn (hoặc chạm 2 lần vào lá bài)"
              aria-label="Đánh bỏ lá bài đang chọn"
            >
              📤 Đánh Lá
            </button>
          </div>

          {/* Prominent Knock / Gin Button (lights up golden-emerald when deadwood <= 10!) */}
          <button
            type="button"
            disabled={!knockOption || busy}
            onClick={handleKnock}
            aria-label={
              knockOption
                ? knockOption.evaluation.isGin
                  ? 'Ù Gin nhận thưởng 25 điểm'
                  : `Gõ bài với điểm rác ${knockOption.evaluation.deadwoodPoints} điểm`
                : `Gõ bài cần điểm rác tối đa ${state.settings.knockThreshold} điểm`
            }
            className={`h-8 [@media(min-height:520px)]:h-9 shrink-0 rounded-xl border-2 text-[11px] font-black inline-flex items-center justify-center px-2.5 transition active:scale-95 whitespace-nowrap ${
              knockOption
                ? knockOption.evaluation.isGin
                  ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-emerald-300 border-white text-slate-950 animate-pulse shadow-lg cursor-pointer'
                  : 'bg-gradient-to-r from-amber-400 to-emerald-400 border-amber-100 text-slate-950 shadow-md cursor-pointer hover:brightness-110'
                : 'bg-black/30 border-emerald-300/20 text-emerald-200/45 cursor-default'
            }`}
          >
            {knockOption
              ? knockOption.evaluation.isGin
                ? '🏆 Ù GIN! (+25 Thưởng)'
                : `🔔 Gõ Bài (Rác ${knockOption.evaluation.deadwoodPoints}đ)`
              : `🔔 Gõ Bài (Cần Rác ≤ ${state.settings.knockThreshold}đ)`}
          </button>

          {/* Tall-screen Tactical Tip Card */}
          <div className="hidden [@media(min-height:520px)]:flex flex-col gap-1 rounded-xl bg-[#063A2C]/90 border border-emerald-300/25 px-2.5 py-2 text-[10.5px] text-emerald-100/90 shrink-0">
            <div className="font-black text-amber-200">🃏 Mẹo Chơi Gin Rummy</div>
            <div>• Ghép <strong>Sáp</strong> (3–4 lá cùng số) hoặc <strong>Sảnh</strong> (3+ lá liên tiếp cùng chất).</div>
            <div>• Khi <strong>Rác ≤ 10đ</strong>, bấm <strong>🔔 Gõ Bài</strong> — nếu <strong>0đ rác</strong> là <strong>🏆 Ù GIN (+25đ)</strong>!</div>
            <div className="text-emerald-200">• Cẩn thận <strong>Undercut</strong>: đối thủ ít rác hơn hoặc bằng sẽ thắng ngược +25đ!</div>
          </div>

          {/* Status & Quick Footer */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#063A2C]/95 border border-emerald-300/25 px-2 py-1 [@media(min-height:520px)]:py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[16px] text-[10.5px] font-semibold text-emerald-100/90 leading-snug truncate"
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
                  aria-label={`Thả cảm xúc ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="mt-1 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                aria-label={showChat ? 'Đóng khung trò chuyện' : 'Mở khung trò chuyện'}
                aria-expanded={showChat}
                className="flex-1 h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[10.5px] font-bold text-emerald-100 hover:bg-white/20 transition cursor-pointer"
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
                aria-label="Chia ván Gin Rummy mới"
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Trò chuyện Gin Rummy"
          onClick={() => setShowChat(false)}
          className="fixed inset-0 z-40 flex items-center justify-end bg-slate-950/65 p-2"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#063A2C] border border-amber-300/40 p-3 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-emerald-300/20">
              <span className="text-xs font-extrabold text-amber-100">💬 Chat Hai Đứa</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                aria-label="Đóng trò chuyện"
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-2 space-y-1.5 text-xs">
              {snapshot.chat.length === 0 ? (
                <div className="text-center text-emerald-200/65 py-6">
                  Chúc hai kỳ thủ Ù Gin thật đẹp! 🃏✨
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/35 px-2 py-1">
                    <span className="font-bold text-amber-200">{msg.senderName}: </span>
                    <span className="text-emerald-50">{msg.text}</span>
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
                aria-label="Nhập tin nhắn trò chuyện"
                className="flex-1 rounded-lg bg-black/40 border border-emerald-300/30 px-2.5 py-1.5 text-xs text-white placeholder:text-emerald-200/50 focus:outline-none focus:border-amber-200"
              />
              <button
                type="submit"
                aria-label="Gửi tin nhắn"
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Gin Rummy 10 Lá"
          onClick={() => setShowRules(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#063A2C] border border-amber-300/45 p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-emerald-300/20">
              <h3 className="text-sm font-black text-amber-100">🃏 Luật Chơi Gin Rummy 10 Lá</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi Gin Rummy 10 Lá"
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-emerald-100/90 leading-relaxed">
              <li>
                • Mỗi người cầm <strong>10 lá bài</strong>. Điểm bài rác: <strong>A = 1đ</strong>,{' '}
                <strong>2–10 = đúng số</strong>, <strong>J/Q/K = 10đ</strong>.
              </li>
              <li>
                • Ghép các lá thành <strong>Sáp</strong> (3–4 lá cùng số) hoặc{' '}
                <strong>Sảnh</strong> (3+ lá liên tiếp cùng chất) — hệ thống tự tìm cách xếp giảm
                điểm rác thấp nhất giúp bạn!
              </li>
              <li>
                • Mỗi lượt: <strong>Bốc 1 lá</strong> (từ Bộ Bài hoặc Bài Đánh), rồi{' '}
                <strong>Bỏ 1 lá</strong> (chạm 2 lần vào lá bài hoặc bấm 📤 Đánh Lá).
              </li>
              <li>
                • Khi 10 lá còn lại có <strong>Rác ≤ 10đ</strong>, bạn có thể bấm{' '}
                <strong>🔔 Gõ Bài</strong> (hoặc <strong>🏆 Ù GIN +25đ</strong> nếu Rác = 0đ!). Nếu
                đối thủ có điểm rác thấp hơn hoặc bằng bạn, đối thủ sẽ <strong>Undercut +25đ</strong>!
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              aria-label="Đã hiểu luật chơi Gin Rummy và quay lại bàn"
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-amber-300 to-emerald-300 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Vào sòng Gin Rummy! 🃏
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
