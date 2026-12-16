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
  SPADES_RANK_LABELS,
  SPADES_SUIT_SYMBOLS,
  computeSpadesRecommendedBid,
  findBestSpadesCard,
  formatSpadesCard,
  getLegalSpadesCardIds,
  type SpadesAction,
  type SpadesCard,
  type SpadesState,
} from '../../../../../packages/shared/src/games/spades/index';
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

export interface SpadesGameProps {
  snapshot: RoomSnapshot;
  state: SpadesState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: SpadesAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

function isRedSuit(suit: SpadesCard['suit']): boolean {
  return suit === 1 || suit === 2;
}

function SpadesCardFace({
  card,
  size = 'hand',
}: {
  card: SpadesCard;
  size?: 'hand' | 'trick';
}) {
  const red = isRedSuit(card.suit);
  const isTrump = card.suit === 3;
  const rank = SPADES_RANK_LABELS[card.rank];
  const sym = SPADES_SUIT_SYMBOLS[card.suit];
  const inkCls = red ? 'text-rose-600' : isTrump ? 'text-indigo-950' : 'text-slate-900';

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between rounded-lg select-none ${
        isTrump
          ? 'bg-gradient-to-b from-[#F5F7FF] via-[#EEF2FF] to-[#DDE5FF]'
          : 'bg-gradient-to-b from-white via-[#FFFDF7] to-[#EFE8D6]'
      } ${size === 'trick' ? 'p-1.5' : 'px-1 py-0.5'} ${inkCls}`}
    >
      <div
        className={`flex items-center justify-between font-black leading-none ${
          size === 'trick' ? 'text-xs sm:text-sm' : 'text-[10px] sm:text-[11px]'
        }`}
      >
        <span>{rank}</span>
        <span>{sym}</span>
      </div>
      <div
        className={`text-center font-black leading-none ${
          size === 'trick' ? 'text-xl sm:text-2xl' : 'text-sm sm:text-base'
        }`}
      >
        {sym}
      </div>
      <div
        className={`text-right font-black leading-none opacity-80 ${
          size === 'trick' ? 'text-[10px]' : 'text-[8.5px]'
        }`}
      >
        {rank}
      </div>
    </div>
  );
}

export function SpadesGame({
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
}: SpadesGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const activePlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const isTwoHumanLocal =
    mode === 'local' && state.players.every((p) => !p.isBot);

  const viewedPlayer = isTwoHumanLocal ? activePlayer : myPlayer;
  const opponents = useMemo(
    () => state.players.filter((p) => p.id !== viewedPlayer?.id),
    [state.players, viewedPlayer?.id]
  );

  const isMyInteractiveTurn = useMemo(() => {
    if (state.phase !== 'bidding' && state.phase !== 'playing') return false;
    if (!activePlayer || activePlayer.isBot) return false;
    if (isTwoHumanLocal) return true;
    return activePlayer.id === myPlayer?.id;
  }, [state.phase, activePlayer, isTwoHumanLocal, myPlayer?.id]);

  const legalCardIds = useMemo(() => {
    if (state.phase !== 'playing' || !viewedPlayer || !isMyInteractiveTurn) return new Set<string>();
    return new Set(
      getLegalSpadesCardIds(viewedPlayer.hand, state.currentTrick, state.spadesBroken)
    );
  }, [state.phase, viewedPlayer, isMyInteractiveTurn, state.currentTrick, state.spadesBroken]);

  // Transient UI states (zero render-time AI)
  const [hintBid, setHintBid] = useState<number | null>(null);
  const [hintCardId, setHintCardId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'emerald' | 'amber' | 'rose' } | null>(
    null
  );
  const [callout, setCallout] = useState<{ text: string; tone: 'gold' | 'indigo' | 'rose' } | null>(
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

  // React cleanly to state events (trump cuts, NIL bonuses, audio)
  const prevSeqRef = useRef(state.lastEventSeq);
  useEffect(() => {
    if (state.lastEventSeq !== prevSeqRef.current) {
      prevSeqRef.current = state.lastEventSeq;
      setHintBid(null);
      setHintCardId(null);
      setToast(null);

      if (state.lastCallout === 'nil_success') {
        soundManager.playWin();
        setCallout({ text: '🔥 THẦU 0 THÀNH CÔNG +50Đ!', tone: 'gold' });
      } else if (state.lastCallout === 'nil_fail') {
        soundManager.playAlert();
        setCallout({ text: '💥 VỠ THẦU 0 (-50Đ)!', tone: 'rose' });
      } else if (state.lastCallout === 'trump_cut') {
        soundManager.playBigHit();
        setCallout({ text: '♠️ CHẶT BÍCH!', tone: 'indigo' });
      } else if (state.phase === 'playing' || state.phase === 'bidding') {
        soundManager.playStone();
      }
    }
  }, [state.lastEventSeq, state.lastCallout, state.phase]);

  // Victory confetti & SFX
  const prevPhaseRef = useRef(state.phase);
  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      if (state.winnerId === null || state.winnerId === myPlayer?.id || isTwoHumanLocal) {
        soundManager.playWin();
        confetti({ particleCount: 95, spread: 75, origin: { y: 0.56 } });
      } else {
        soundManager.playAlert();
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayer?.id, isTwoHumanLocal]);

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
    if (hintBid === null && hintCardId === null) return;
    const t = window.setTimeout(() => {
      setHintBid(null);
      setHintCardId(null);
    }, 4200);
    return () => window.clearTimeout(t);
  }, [hintBid, hintCardId]);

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

  const dispatchAction = useCallback(
    async (action: SpadesAction) => {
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

  const handleBid = useCallback(
    (bid: number) => {
      const cur = stateRef.current;
      const actor = cur.players[cur.currentPlayerIndex];
      if (cur.phase !== 'bidding' || !isMyInteractiveTurn || !actor) return;
      void dispatchAction({ type: 'SUBMIT_BID', playerId: actor.id, bid });
    },
    [dispatchAction, isMyInteractiveTurn]
  );

  const handlePlayCard = useCallback(
    (card: SpadesCard) => {
      const cur = stateRef.current;
      const actor = cur.players[cur.currentPlayerIndex];
      if (cur.phase !== 'playing' || !isMyInteractiveTurn || !actor) return;
      void dispatchAction({ type: 'PLAY_CARD', playerId: actor.id, cardId: card.id });
    },
    [dispatchAction, isMyInteractiveTurn]
  );

  // Strictly on-demand 💡 Gợi ý for BOTH Bidding & Playing (zero render-time AI)
  const handleRequestHint = useCallback(() => {
    const cur = stateRef.current;
    const actor = cur.players[cur.currentPlayerIndex];
    if (!isMyInteractiveTurn || !actor) return;

    soundManager.playBigHit();
    if (cur.phase === 'bidding') {
      const rec = computeSpadesRecommendedBid(actor.hand, cur.players.length);
      setHintCardId(null);
      setHintBid(rec.bid);
      setToast({ text: `💡 Gợi ý thầu: ${rec.reason}`, tone: 'emerald' });
    } else if (cur.phase === 'playing') {
      const rec = findBestSpadesCard(cur, actor.id);
      if (!rec) return;
      setHintBid(null);
      setHintCardId(rec.card.id);
      setToast({ text: `💡 Gợi ý: ${rec.reason}`, tone: 'emerald' });
    }
  }, [isMyInteractiveTurn]);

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

  const winnerPlayer = state.players.find((p) => p.id === state.winnerId);
  const displayTrickPlays =
    state.currentTrick.length > 0
      ? state.currentTrick
      : (state.lastCompletedTrick?.plays ?? []);
  const isShowingLastTrick =
    state.currentTrick.length === 0 && state.lastCompletedTrick !== null;
  const lastTrickWinner = state.lastCompletedTrick
    ? state.players.find((p) => p.id === state.lastCompletedTrick?.winnerId)
    : null;

  const bidNumbers = useMemo(
    () => Array.from({ length: Math.min(12, state.tricksPerHand) }, (_, i) => i + 1),
    [state.tricksPerHand]
  );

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
          <span className="text-sm">♠️</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-amber-100 truncate">
            Đấu Thầu Bích
          </span>
          <span className="rounded-full bg-emerald-500/35 border border-amber-300/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 shrink-0 tabular-nums">
            Ván {state.handNumber}/{state.settings.maxHands} ·{' '}
            {state.phase === 'bidding'
              ? 'Đấu Thầu'
              : `Vòng ${Math.min(state.tricksPerHand, state.trickNumber)}/${state.tricksPerHand}`}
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
        {/* LEFT / CENTER: Midnight-Emerald Spades Table, Bidding / Trick Arena & Fanned Hand */}
        <section
          data-ui-slot="board"
          data-ui-label="Bàn Đấu Thầu Bích"
          className="relative flex-1 min-w-0 h-full flex flex-col justify-between gap-1.5 rounded-2xl bg-[#053328]/94 border border-amber-300/35 p-1.5 sm:p-2.5 overflow-hidden"
        >
          {/* 1.4s Callout Ribbon */}
          {callout && (
            <div className="pointer-events-none absolute top-2 inset-x-0 z-30 flex justify-center px-2">
              <div
                className={`rounded-full border-2 px-3.5 py-1 text-xs font-black tracking-wide shadow-xl ${
                  callout.tone === 'rose'
                    ? 'bg-rose-950/95 border-rose-300 text-rose-100'
                    : callout.tone === 'indigo'
                      ? 'bg-indigo-950/95 border-indigo-300 text-indigo-100'
                      : 'bg-amber-950/95 border-amber-300 text-amber-100'
                }`}
              >
                {callout.text}
              </div>
            </div>
          )}

          {/* On-demand Hint / Error Toast */}
          {!callout && toast && (
            <div className="pointer-events-none absolute top-2 inset-x-0 z-30 flex justify-center px-2">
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

          {/* Top Opponents & Spades Trump Status Bar */}
          <div className="shrink-0 flex items-center justify-between gap-2 rounded-xl bg-black/30 border border-emerald-300/20 px-2 py-1">
            <div className="flex items-center gap-2 min-w-0 overflow-hidden">
              {opponents.map((opp) => {
                const av = getAvatarById(opp.avatarId);
                return (
                  <span
                    key={opp.id}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold border whitespace-nowrap ${
                      activePlayer?.id === opp.id && state.phase !== 'game_over'
                        ? 'bg-cyan-500/25 border-cyan-300 text-cyan-100'
                        : 'bg-black/35 border-white/10 text-emerald-100/85'
                    }`}
                  >
                    <span>{opp.isBot ? '🤖' : av.emoji}</span>
                    <span className="truncate max-w-[85px]">{opp.name}</span>
                    <span className="text-amber-200 tabular-nums">
                      {opp.bid === null
                        ? '…'
                        : opp.bid === 0
                          ? `NIL(${opp.tricksWon})`
                          : `${opp.tricksWon}/${opp.bid}`}
                    </span>
                  </span>
                );
              })}
            </div>

            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-black border whitespace-nowrap shrink-0 ${
                state.spadesBroken
                  ? 'bg-indigo-500/35 border-indigo-300 text-indigo-100'
                  : 'bg-black/35 border-white/15 text-emerald-200/80'
              }`}
            >
              {state.spadesBroken ? '♠️ Bích đã mở' : '🔒 Bích chưa mở'}
            </span>
          </div>

          {/* Center Interactive Area: Bidding Selector / Trick Arena / Hand-Over Summary */}
          <div className="flex-1 min-h-0 flex items-center justify-center px-1">
            {state.phase === 'bidding' ? (
              <div className="w-full max-w-[430px] rounded-2xl bg-[#042A21]/95 border-2 border-amber-300/50 p-2 sm:p-3 text-center shadow-xl">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs sm:text-sm font-black text-amber-200">
                    🎯 Đấu Thầu Số Vòng Thắng
                  </span>
                  <span className="text-[10px] font-bold text-emerald-200/85 whitespace-nowrap">
                    {isMyInteractiveTurn
                      ? `Lượt ${activePlayer?.name}`
                      : `⏳ ${activePlayer?.name} đang chọn...`}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {/* NIL (0) button spans 2 columns */}
                  <button
                    type="button"
                    disabled={!isMyInteractiveTurn || busy}
                    onClick={() => handleBid(0)}
                    className={`col-span-2 h-8 sm:h-9 rounded-xl border-2 text-[10.5px] sm:text-xs font-black transition active:scale-95 whitespace-nowrap ${
                      hintBid === 0
                        ? 'bg-emerald-400 border-white text-slate-950 ring-2 ring-emerald-200 animate-pulse shadow-lg cursor-pointer'
                        : isMyInteractiveTurn
                          ? 'bg-gradient-to-r from-rose-500/45 to-amber-500/45 border-amber-300/75 text-amber-100 hover:brightness-110 cursor-pointer'
                          : 'bg-black/30 border-white/10 text-white/40 cursor-default'
                    }`}
                    title="Thầu 0 vòng: 0 ăn nhận +50đ, ăn nhầm bị -50đ!"
                  >
                    {hintBid === 0 ? '💡 ' : '🔥 '}NIL (0)
                  </button>

                  {bidNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      disabled={!isMyInteractiveTurn || busy}
                      onClick={() => handleBid(num)}
                      className={`h-8 sm:h-9 rounded-xl border-2 text-xs sm:text-sm font-black tabular-nums transition active:scale-95 ${
                        hintBid === num
                          ? 'bg-emerald-400 border-white text-slate-950 ring-2 ring-emerald-200 animate-pulse shadow-lg cursor-pointer'
                          : isMyInteractiveTurn
                            ? 'bg-emerald-500/25 hover:bg-emerald-400/40 border-emerald-300/60 text-white cursor-pointer'
                            : 'bg-black/30 border-white/10 text-white/40 cursor-default'
                      }`}
                    >
                      {hintBid === num ? `💡${num}` : num}
                    </button>
                  ))}
                </div>
              </div>
            ) : state.phase === 'hand_over' && state.lastHandSummary ? (
              <div className="w-full max-w-[420px] rounded-2xl bg-[#042A21]/95 border-2 border-amber-300/60 p-2.5 sm:p-3 text-center shadow-xl">
                <div className="text-xs sm:text-sm font-black text-amber-200">
                  📋 Kết Quả Ván {state.handNumber}/{state.settings.maxHands}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {state.lastHandSummary.map((entry) => {
                    const p = state.players.find((pl) => pl.id === entry.playerId);
                    return (
                      <div
                        key={entry.playerId}
                        className="rounded-xl bg-black/35 border border-white/15 px-2 py-1.5 text-left"
                      >
                        <div className="text-[11px] font-extrabold text-white truncate">
                          {p?.name}
                        </div>
                        <div className="text-[10px] text-emerald-200/85 tabular-nums">
                          Thầu {entry.bid === 0 ? 'NIL' : entry.bid} · Thắng {entry.tricksWon}
                        </div>
                        <div
                          className={`text-xs font-black tabular-nums ${
                            entry.delta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {entry.delta >= 0 ? `+${entry.delta}` : entry.delta}đ (Tổng:{' '}
                          {entry.newTotal}đ)
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void dispatchAction({ type: 'NEXT_HAND', playerId: myPlayer?.id ?? myPlayerId })
                  }
                  className="mt-2.5 w-full rounded-xl bg-gradient-to-r from-amber-300 to-emerald-300 py-1.5 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                >
                  ▶️ Chia Ván Tiếp Theo
                </button>
              </div>
            ) : (
              <div className="w-full max-w-[400px] rounded-2xl bg-[#042920]/85 border border-emerald-300/25 px-3 py-2 flex flex-col items-center justify-center gap-1.5 shadow-inner">
                {displayTrickPlays.length === 0 ? (
                  <div className="py-2 text-center">
                    <div className="text-xs font-black text-amber-200">
                      ♠️ Vòng {state.trickNumber}/{state.tricksPerHand}
                    </div>
                    <div className="text-[10.5px] font-semibold text-emerald-100/80">
                      {isMyInteractiveTurn
                        ? 'Chọn 1 lá bài bên dưới để mở vòng!'
                        : `Đang chờ ${activePlayer?.name} ra bài...`}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-3 sm:gap-5">
                      {displayTrickPlays.map((play) => {
                        const pl = state.players.find((p) => p.id === play.playerId);
                        const isWinnerCard =
                          isShowingLastTrick &&
                          state.lastCompletedTrick?.winnerId === play.playerId;
                        return (
                          <div
                            key={`${play.playerId}-${play.card.id}`}
                            className="flex flex-col items-center gap-0.5"
                          >
                            <span className="text-[9.5px] font-bold text-emerald-100/85 truncate max-w-[72px]">
                              {pl?.name}
                            </span>
                            <div
                              className={`w-[50px] h-[72px] sm:w-[60px] sm:h-[86px] rounded-lg border-2 shadow-xl transition ${
                                isWinnerCard
                                  ? 'border-amber-300 ring-2 ring-amber-300 scale-105'
                                  : isShowingLastTrick
                                    ? 'border-white/30 opacity-75'
                                    : 'border-amber-200/80'
                              }`}
                            >
                              <SpadesCardFace card={play.card} size="trick" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {isShowingLastTrick && lastTrickWinner && (
                      <span className="rounded-full bg-amber-400/20 border border-amber-300/50 px-2.5 py-0.5 text-[10px] font-black text-amber-100">
                        {state.lastCompletedTrick?.wasTrumpCut ? '♠️ ' : '✨ '}
                        {lastTrickWinner.name} ăn vòng #{state.lastCompletedTrick?.trickNumber} ·
                        Lượt {activePlayer?.name}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Bottom Sorted Fanned Hand */}
          <div className="shrink-0 rounded-xl bg-black/32 border border-amber-300/30 px-1.5 py-1.5 overflow-x-auto">
            <div className="flex items-end justify-center -space-x-1.5 sm:-space-x-1 min-w-max mx-auto">
              {(viewedPlayer?.hand ?? []).map((card) => {
                const isLegal = state.phase === 'playing' && legalCardIds.has(card.id) && !busy;
                const isHinted = hintCardId === card.id;
                const isTrump = card.suit === 3;

                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={!isLegal}
                    onClick={() => handlePlayCard(card)}
                    aria-label={`Lá ${formatSpadesCard(card)}${isLegal ? ', đánh được' : ''}${
                      isHinted ? ', gợi ý tối ưu' : ''
                    }`}
                    className={`relative w-[34px] h-[52px] sm:w-[44px] sm:h-[64px] [@media(min-height:520px)]:w-[52px] [@media(min-height:520px)]:h-[74px] rounded-lg border-2 shadow-md transition-all duration-150 shrink-0 ${
                      isHinted
                        ? 'border-emerald-300 ring-[3px] ring-emerald-300 animate-pulse -translate-y-2 z-30 shadow-[0_0_18px_rgba(52,211,153,0.9)]'
                        : state.phase === 'playing' && !isLegal
                          ? 'border-slate-500/60 opacity-45 cursor-default'
                          : isTrump
                            ? 'border-indigo-300 hover:-translate-y-1.5 hover:z-20 active:scale-95'
                            : 'border-amber-200/80 hover:-translate-y-1.5 hover:z-20 active:scale-95'
                    } ${isLegal ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <SpadesCardFace card={card} size="hand" />
                    {isHinted && (
                      <span className="pointer-events-none absolute -top-2 -right-1 rounded-full bg-emerald-600 border border-white px-1 text-[8px] font-black text-white shadow">
                        💡
                      </span>
                    )}
                  </button>
                );
              })}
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

          {/* Game Over Overlay */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#031F18]/86 p-3">
              <div className="w-full max-w-sm rounded-2xl bg-[#094234] border-2 border-amber-300/65 p-4 text-center shadow-2xl">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/60 text-amber-200 mx-auto mb-1">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  {winnerPlayer
                    ? `🏆 ${winnerPlayer.name} Chiến Thắng!`
                    : '🤝 Hòa Điểm Tuyệt Đẹp!'}
                </h2>
                <p className="mt-1 text-xs text-emerald-100/90 font-semibold">
                  {state.winReason ?? state.statusText}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {state.players.map((p) => (
                    <div
                      key={p.id}
                      className={`rounded-xl px-2.5 py-2 border ${
                        p.id === state.winnerId
                          ? 'bg-amber-400/20 border-amber-300/80'
                          : 'bg-black/35 border-white/15'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold text-white truncate">{p.name}</div>
                      <div className="text-base font-black text-amber-200 tabular-nums">
                        {p.score}đ
                      </div>
                      <div className="text-[10px] text-emerald-100/80">
                        Tổng {p.totalTricksWon} vòng thắng
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3.5 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void dispatchAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-emerald-300 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Chơi Trận Mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT CONTROLS: Bid/Tricks Scoreboard, On-Demand 💡 Gợi ý, Quick Footer */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bảng Thầu & Điều Khiển"
          className="w-[228px] sm:w-[272px] lg:w-[304px] shrink-0 h-full flex flex-col gap-1 [@media(min-height:520px)]:gap-1.5 pb-0 [@media(min-height:520px)]:pb-11 min-h-0 overflow-hidden"
        >
          {/* Scoreboard & Live Tricks/Bid Card */}
          <div className="rounded-xl bg-[#053328]/95 border border-amber-300/35 px-2 py-1 [@media(min-height:520px)]:py-1.5 space-y-1 shrink-0">
            {state.players.map((p, idx) => {
              const av = getAvatarById(p.avatarId);
              const isTurn =
                activePlayer?.id === p.id &&
                (state.phase === 'bidding' || state.phase === 'playing');
              const bidText =
                p.bid === null
                  ? 'Chờ thầu'
                  : p.bid === 0
                    ? `NIL (${p.tricksWon})`
                    : `${p.tricksWon}/${p.bid} vòng`;

              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-1 text-[10.5px] ${
                    idx > 0 ? 'pt-0.5 border-t border-white/10' : ''
                  }`}
                >
                  <span
                    className={`font-extrabold truncate ${
                      isTurn ? 'text-amber-200' : 'text-emerald-100/85'
                    }`}
                  >
                    {p.isBot ? '🤖' : av.emoji} {p.name}
                  </span>
                  <span className="font-black text-amber-200 tabular-nums shrink-0 text-[10px]">
                    {bidText} · {p.score}đ
                  </span>
                </div>
              );
            })}
          </div>

          {/* Primary Action Row: On-Demand 💡 Gợi ý + Trump Info */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!isMyInteractiveTurn || busy}
              onClick={handleRequestHint}
              className="flex-1 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/75 text-emerald-50 text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap shadow"
              title="Gợi ý mức thầu hoặc lá bài tối ưu nhất"
            >
              💡 Gợi ý
            </button>
            <div className="shrink-0 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-indigo-500/25 border border-indigo-300/45 px-2 inline-flex items-center justify-center text-[10px] font-black text-indigo-100 whitespace-nowrap">
              ♠️ Chưởng Bích
            </div>
          </div>

          {/* Match Progress & Target Score Pill */}
          <div className="rounded-xl bg-[#053328]/95 border border-emerald-300/25 px-2 py-1 flex items-center justify-between gap-1 text-[10px] font-bold shrink-0">
            <span className="text-emerald-100 truncate">
              {state.phase === 'bidding'
                ? '🎯 Giai đoạn Đấu Thầu'
                : state.phase === 'playing'
                  ? `🃏 Vòng ${state.trickNumber}/${state.tricksPerHand}`
                  : state.phase === 'hand_over'
                    ? '📋 Tổng kết ván'
                    : '🏁 Kết thúc trận'}
            </span>
            <span className="text-amber-200 tabular-nums shrink-0">
              Mục tiêu {state.settings.targetScore}đ
            </span>
          </div>

          {/* Tall-screen Tactical Tip Card */}
          <div className="hidden [@media(min-height:520px)]:flex flex-col gap-1 rounded-xl bg-[#053328]/90 border border-emerald-300/25 px-2.5 py-2 text-[10.5px] text-emerald-100/90 shrink-0">
            <div className="font-black text-amber-200">♠️ Luật Nhanh Đấu Thầu Bích</div>
            <div>• <strong>Chất Bích ♠</strong> là Chưởng — chặt đứt mọi chất khác khi bạn hết chất!</div>
            <div>• Đủ số vòng thầu: <strong>+thầu×10</strong> (+1 mỗi vòng dư). Thiếu thầu: <strong>-thầu×10</strong>!</div>
            <div className="text-amber-200">• <strong>🔥 NIL (Thầu 0)</strong>: không ăn vòng nào thưởng <strong>+50đ</strong>!</div>
          </div>

          {/* Status & Quick Footer */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#053328]/95 border border-emerald-300/25 px-2 py-1 [@media(min-height:520px)]:py-1.5 overflow-hidden">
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
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="mt-1 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="flex-1 h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[10.5px] font-bold text-emerald-100 hover:bg-white/20 transition cursor-pointer"
              >
                <MessageCircleHeart className="h-3 w-3 text-rose-300" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  void dispatchAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500/30 border border-amber-300/45 px-2.5 text-[10.5px] font-bold text-amber-100 hover:bg-amber-500/40 transition cursor-pointer"
                title="Trận mới"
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
          <div className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#053328] border border-amber-300/40 p-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-emerald-300/20">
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
                <div className="text-center text-emerald-200/65 py-6">
                  Chúc hai kỳ thủ đấu thầu bách trúng! ♠️✨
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
                className="flex-1 rounded-lg bg-black/40 border border-emerald-300/30 px-2.5 py-1.5 text-xs text-white placeholder:text-emerald-200/50 focus:outline-none focus:border-amber-200"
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
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#053328] border border-amber-300/45 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-emerald-300/20">
              <h3 className="text-sm font-black text-amber-100">♠️ Luật Chơi Đấu Thầu Bích</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-emerald-100/90 leading-relaxed">
              <li>
                • <strong>Bước 1 — Đấu Thầu</strong>: Xem bài và đoán số vòng bạn sẽ ăn (hoặc chọn{' '}
                <strong>🔥 NIL (0)</strong> để ăn <strong>+50đ</strong> nếu thắng đúng 0 vòng,
                ngược lại bị <strong>-50đ</strong>!).
              </li>
              <li>
                • <strong>Bước 2 — Đánh Bài</strong>: Bắt buộc đánh theo đúng chất người đi đầu
                (nếu có). Khi hết chất, bạn được dùng <strong>Bích ♠ (Chưởng)</strong> để chặt thắng
                vòng! Không được mở đầu bằng Bích cho tới khi Bích đã xuất hiện.
              </li>
              <li>
                • <strong>Tính Điểm</strong>: Đạt hoặc vượt thầu nhận{' '}
                <strong>Thầu × 10 + vòng dư</strong>; thiếu thầu bị trừ <strong>-Thầu × 10</strong>.
                Ai đạt <strong>{state.settings.targetScore}đ</strong> trước hoặc điểm cao nhất sau{' '}
                <strong>{state.settings.maxHands} ván</strong> sẽ vô địch!
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-amber-300 to-emerald-300 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Bắt đầu Đấu Thầu! ♠️
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
