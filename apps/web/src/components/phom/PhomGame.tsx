import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  PHOM_RANK_LABELS,
  PHOM_SUIT_SYMBOLS,
  PHOM_TURNS_PER_ROUND,
  REACTION_EMOJIS,
  canDiscardCard,
  canEatCard,
  canSendCardToMeld,
  findBestMelds,
  findSendableTargets,
  getAvatarById,
  getNextPhomBotAction,
  isRedSuit,
  sortPhomCards,
  sumCardPoints,
  type PhomAction,
  type PhomCard,
  type PhomMeld,
  type PhomState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  Flame,
  HelpCircle,
  Home,
  Layers,
  Lightbulb,
  Link2,
  Lock,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { openGameRulesGuide } from '../../utils/gameRulesEvent';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface PhomGameProps {
  snapshot: RoomSnapshot;
  state: PhomState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: PhomAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const MELD_GROUP_STYLES = [
  {
    underline: 'bg-emerald-400',
    ring: 'ring-emerald-400/80',
    badge: 'bg-emerald-500 text-white',
    label: 'P1',
  },
  {
    underline: 'bg-sky-400',
    ring: 'ring-sky-400/80',
    badge: 'bg-sky-500 text-white',
    label: 'P2',
  },
  {
    underline: 'bg-amber-400',
    ring: 'ring-amber-400/80',
    badge: 'bg-amber-500 text-white',
    label: 'P3',
  },
] as const;

const QUICK_REACTIONS: readonly ReactionEmoji[] = REACTION_EMOJIS.slice(0, 6);

function MiniCard({ card, highlight }: { card: PhomCard; highlight?: boolean }) {
  const red = isRedSuit(card.suit);
  return (
    <span
      className={`inline-flex items-center justify-center px-1 py-0.5 rounded bg-[#FFFDF9] border text-[10px] sm:text-[11px] font-black leading-none shadow-2xs ${
        highlight ? 'border-amber-400 ring-1 ring-amber-300' : 'border-slate-300/90'
      } ${red ? 'text-rose-600' : 'text-slate-800'}`}
    >
      {PHOM_RANK_LABELS[card.rank]}
      {PHOM_SUIT_SYMBOLS[card.suit]}
    </span>
  );
}

function MeldStrip({
  melds,
  targetPlayerId,
  selectedCard,
  canSendHere,
  onSendToMeld,
}: {
  melds: PhomMeld[];
  targetPlayerId: string;
  selectedCard: PhomCard | null;
  canSendHere: boolean;
  onSendToMeld?: (targetPlayerId: string, meldId: string) => void;
}) {
  if (melds.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1">
      {melds.map((meld) => {
        const sendable =
          canSendHere &&
          selectedCard !== null &&
          canSendCardToMeld(selectedCard, meld);
        return (
          <button
            key={meld.id}
            type="button"
            disabled={!sendable}
            onClick={() => {
              if (sendable && onSendToMeld) {
                onSendToMeld(targetPlayerId, meld.id);
              }
            }}
            className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded-lg border transition ${
              sendable
                ? 'bg-amber-400/30 border-amber-300 ring-2 ring-amber-300 animate-pulse cursor-pointer'
                : 'bg-black/25 border-emerald-300/30 cursor-default'
            }`}
            title={sendable ? 'Nhấn để gửi lá đang chọn vào Phỏm này!' : 'Phỏm đã hạ'}
          >
            {meld.cards.map((card) => (
              <MiniCard key={card.id} card={card} highlight={sendable} />
            ))}
          </button>
        );
      })}
    </div>
  );
}

export function PhomGame({
  snapshot,
  state: propState,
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
}: PhomGameProps) {
  const state = propState ?? (snapshot.gameState as unknown as PhomState);
  const isHost = snapshot.hostId === myPlayerId;
  const currentPlayer = state.players[state.currentPlayerIndex] ?? state.players[0];

  // In local hot-seat mode, automatically show the active human player's perspective
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (currentPlayer && !currentPlayer.isBot) return currentPlayer.id;
    return myPlayerId;
  }, [currentPlayer, mode, myPlayerId]);

  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === actingPlayerId) ?? state.players[0],
    [actingPlayerId, state.players]
  );

  const opponents = useMemo(() => {
    const myIdx = state.players.findIndex((p) => p.id === myPlayer.id);
    if (myIdx < 0) return state.players.slice(1);
    const ordered = [];
    for (let offset = 1; offset < state.players.length; offset++) {
      ordered.push(state.players[(myIdx + offset) % state.players.length]);
    }
    return ordered;
  }, [myPlayer.id, state.players]);

  const isMyTurn = currentPlayer?.id === myPlayer.id && state.phase !== 'round_over';

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'rank' | 'suit'>('rank');
  const [toastError, setToastError] = useState<string | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [hintTarget, setHintTarget] = useState<'draw' | 'eat' | 'lay' | null>(null);
  const [hintCardId, setHintCardId] = useState<string | null>(null);
  const [comboRibbon, setComboRibbon] = useState<{ id: number; text: string } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevChatCountRef = useRef<number>(snapshot.chat.length);
  const prevPhaseRef = useRef<string>(state.phase);
  const prevEventRef = useRef<string | null>(state.lastEvent);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ribbonTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ribbonIdRef = useRef(0);

  // Clean up all timers on unmount
  useEffect(() => {
    return () => {
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Escape closes chat drawer or clears selected card
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (chatOpen) {
        setChatOpen(false);
        return;
      }
      if (selectedCardId) {
        setSelectedCardId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chatOpen, selectedCardId]);

  // Clear hint highlights & trigger dramatic 1.4s combo ribbons when event changes
  useEffect(() => {
    if (state.lastEvent === prevEventRef.current) return;
    prevEventRef.current = state.lastEvent;
    setHintToast(null);
    setHintTarget(null);
    setHintCardId(null);

    const ev = (state.lastEvent ?? '').toLowerCase();
    let ribbonText: string | null = null;
    if (state.winType === 'u' || ev.includes('ù tròn') || ev.includes(' ù ')) {
      ribbonText = '👑 Ù TRÒN PHỎM!';
    } else if (ev.includes('ăn ') || ev.includes('ăn bài')) {
      ribbonText = '🔥 ĂN BÀI TẠO PHỎM!';
    } else if (ev.includes('hạ phỏm') || ev.includes('hạ ')) {
      ribbonText = '✨ HẠ PHỎM!';
    }
    if (ribbonText) {
      ribbonIdRef.current += 1;
      setComboRibbon({ id: ribbonIdRef.current, text: ribbonText });
      if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
      ribbonTimerRef.current = setTimeout(() => setComboRibbon(null), 1450);
    }
  }, [state.lastEvent, state.winType]);

  // On-demand 1-tap Smart Hint (computed ONLY on click — zero render overhead!)
  const handleSmartHint = useCallback(() => {
    if (!isMyTurn || state.phase === 'round_over') return;
    const simulatedState: PhomState = {
      ...state,
      players: state.players.map((p) =>
        p.id === myPlayer.id ? { ...p, isBot: true } : p
      ),
    };
    const suggested = getNextPhomBotAction(simulatedState);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    setHintTarget(null);
    setHintCardId(null);

    if (suggested?.type === 'EAT_CARD' && state.lastDiscard) {
      const c = state.lastDiscard.card;
      setHintTarget('eat');
      setHintToast(
        `💡 Gợi ý: Ăn lá ${PHOM_RANK_LABELS[c.rank]}${PHOM_SUIT_SYMBOLS[c.suit]} tạo Phỏm ngay!`
      );
    } else if (suggested?.type === 'DRAW_CARD') {
      setHintTarget('draw');
      setHintToast('💡 Gợi ý: Bốc 1 lá mới từ Nọc!');
    } else if (suggested?.type === 'AUTO_LAY_MELDS') {
      setHintTarget('lay');
      setHintToast('💡 Gợi ý: Bấm Hạ Phỏm & Gửi ngay!');
    } else if (suggested?.type === 'SEND_CARD') {
      const c = myPlayer.hand.find((x) => x.id === suggested.cardId);
      setSelectedCardId(suggested.cardId);
      setHintCardId(suggested.cardId);
      setHintToast(
        c
          ? `💡 Gợi ý: Gửi lá ${PHOM_RANK_LABELS[c.rank]}${PHOM_SUIT_SYMBOLS[c.suit]} vào Phỏm để giảm điểm rác!`
          : '💡 Gợi ý: Gửi bài vào Phỏm để giảm điểm rác!'
      );
    } else if (suggested?.type === 'DISCARD_CARD') {
      const c = myPlayer.hand.find((x) => x.id === suggested.cardId);
      setSelectedCardId(suggested.cardId);
      setHintCardId(suggested.cardId);
      setHintToast(
        c
          ? `💡 Gợi ý: Đánh lá ${PHOM_RANK_LABELS[c.rank]}${PHOM_SUIT_SYMBOLS[c.suit]} để giữ Phỏm & giảm điểm rác!`
          : '💡 Gợi ý: Đánh lá rác cao nhất!'
      );
    } else {
      setHintToast('💡 Gợi ý: Chọn lá rác cao nhất không nằm trong Phỏm để đánh!');
    }

    hintTimerRef.current = setTimeout(() => {
      setHintToast(null);
      setHintTarget(null);
      setHintCardId(null);
    }, 3600);
  }, [isMyTurn, state, myPlayer]);

  const dispatchAction = useCallback(
    async (action: PhomAction) => {
      const res = await onAction(action);
      if (!res.ok && res.error) {
        setToastError(res.error);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
          setToastError((cur) => (cur === res.error ? null : cur));
          toastTimerRef.current = null;
        }, 2800);
      }
      return res;
    },
    [onAction]
  );

  // Clear selection if selected card leaves hand
  useEffect(() => {
    if (selectedCardId && !myPlayer.hand.some((c) => c.id === selectedCardId)) {
      setSelectedCardId(null);
    }
  }, [myPlayer.hand, selectedCardId]);

  // Live optimal Phỏm analysis for my hand
  const handAnalysis = useMemo(() => {
    if (myPlayer.hasLaidMelds) {
      return {
        melds: myPlayer.melds,
        meldGroupByCardId: new Map<string, number>(),
        deadwoodPoints: sumCardPoints(myPlayer.hand),
        detectedCount: myPlayer.melds.length,
      };
    }
    const best = findBestMelds(myPlayer.hand, myPlayer.eatenCardIds);
    const groupMap = new Map<string, number>();
    best.melds.forEach((m, idx) => {
      m.cards.forEach((c) => groupMap.set(c.id, idx));
    });
    return {
      melds: best.melds,
      meldGroupByCardId: groupMap,
      deadwoodPoints: best.deadwoodPoints,
      detectedCount: best.melds.length,
    };
  }, [myPlayer.eatenCardIds, myPlayer.hand, myPlayer.hasLaidMelds, myPlayer.melds]);

  const sortedHand = useMemo(
    () => sortPhomCards(myPlayer.hand, sortBy),
    [myPlayer.hand, sortBy]
  );

  const selectedCard = useMemo(
    () => myPlayer.hand.find((c) => c.id === selectedCardId) ?? null,
    [myPlayer.hand, selectedCardId]
  );

  const canEatNow = useMemo(() => {
    if (!isMyTurn || state.phase !== 'draw_or_eat' || !state.lastDiscard) return false;
    return canEatCard(myPlayer.hand, state.lastDiscard.card, myPlayer.eatenCardIds);
  }, [isMyTurn, myPlayer.eatenCardIds, myPlayer.hand, state.lastDiscard, state.phase]);

  const sendableTargets = useMemo(() => {
    if (!isMyTurn || !myPlayer.hasLaidMelds || myPlayer.melds.length === 0) return [];
    if (state.phase !== 'melding' && state.phase !== 'discarding') return [];
    return findSendableTargets(myPlayer.hand, state.players, myPlayer.id);
  }, [isMyTurn, myPlayer.hand, myPlayer.hasLaidMelds, myPlayer.id, myPlayer.melds.length, state.phase, state.players]);

  const selectedCardSendTarget = useMemo(() => {
    if (!selectedCard) return null;
    return sendableTargets.find((t) => t.card.id === selectedCard.id) ?? null;
  }, [selectedCard, sendableTargets]);

  const activeEatenIds = myPlayer.hasLaidMelds ? [] : myPlayer.eatenCardIds;
  const canDiscardSelected = useMemo(() => {
    if (!isMyTurn || !selectedCard) return false;
    if (state.phase !== 'discarding' && state.phase !== 'melding') return false;
    return canDiscardCard(myPlayer.hand, selectedCard.id, activeEatenIds);
  }, [activeEatenIds, isMyTurn, myPlayer.hand, selectedCard, state.phase]);

  // Sound cues & confetti on events / round end
  useEffect(() => {
    if (state.lastEvent && state.lastEvent !== prevEventRef.current) {
      prevEventRef.current = state.lastEvent;
      if (state.lastEvent.includes('ĂN BÀI')) {
        soundManager.playBuild();
      } else if (state.lastEvent.includes('hạ') || state.lastEvent.includes('gửi')) {
        soundManager.playCoin();
      } else {
        soundManager.playCard();
      }
    }
  }, [state.lastEvent]);

  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = state.phase;
    if (prev === state.phase) return;

    if (state.phase === 'round_over') {
      soundManager.playWin();
      if (state.winType === 'u' || state.winnerId === myPlayer.id) {
        try {
          confetti({
            particleCount: state.winType === 'u' ? 140 : 85,
            spread: 80,
            origin: { y: 0.6 },
            colors: ['#FBBF24', '#34D399', '#FF6B8B', '#38BDF8', '#F97316'],
          });
        } catch {
          // ignore
        }
      }
    }
  }, [myPlayer.id, state.phase, state.winType, state.winnerId]);

  // Floating reactions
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

  // Chat unread badge & auto-scroll
  useEffect(() => {
    if (snapshot.chat.length > prevChatCountRef.current && !chatOpen) {
      setUnreadChat((c) => c + (snapshot.chat.length - prevChatCountRef.current));
    }
    prevChatCountRef.current = snapshot.chat.length;
    if (chatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatOpen, snapshot.chat.length]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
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
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedInvite(false);
      copyTimerRef.current = null;
    }, 1800);
  };

  const handleChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    await onSendChat(text);
  };

  const handleDiscardSelected = async () => {
    if (!selectedCard || !canDiscardSelected) return;
    const cid = selectedCard.id;
    setSelectedCardId(null);
    await dispatchAction({
      type: 'DISCARD_CARD',
      playerId: myPlayer.id,
      cardId: cid,
    });
  };

  const handleSendToMeld = async (targetPlayerId: string, meldId: string) => {
    if (!selectedCard) return;
    const cid = selectedCard.id;
    setSelectedCardId(null);
    await dispatchAction({
      type: 'SEND_CARD',
      playerId: myPlayer.id,
      cardId: cid,
      targetPlayerId,
      meldId,
    });
  };

  const currentTurnDisplay = Math.min(PHOM_TURNS_PER_ROUND, (currentPlayer?.turnsCompleted ?? 0) + 1);
  const lastDiscardOwner = state.lastDiscard
    ? state.players.find((p) => p.id === state.lastDiscard!.playerId)
    : null;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col select-none text-white">
      <GameTable3DBackdrop
        preset="casino_purple"
        celebrate={state.phase === 'round_over'}
      />
      {/* Floating Emoji Reactions */}
      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        {floatingReactions.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.leftPct}%` }}
            className="absolute bottom-20 flex flex-col items-center animate-float-reaction"
          >
            <span className="text-3xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/95 text-emerald-900 shadow-xs">
              {r.senderName}
            </span>
          </div>
        ))}
      </div>

      {/* Toast Error */}
      {toastError && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold shadow-lg animate-pop-in">
          {toastError}
        </div>
      )}

      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-10 sm:h-11 [@media(max-height:500px)]:h-9 shrink-0 px-2 sm:px-4 bg-slate-950/90 border-b border-fuchsia-300/20 flex items-center justify-between gap-1.5 sm:gap-2 z-20"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
            title="Rời phòng"
            aria-label="Rời phòng Phỏm Tá Lả"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <span className="font-black text-xs sm:text-sm md:text-base tracking-tight whitespace-nowrap text-amber-100">
            <span className="min-[740px]:hidden">🎴 Phỏm</span>
            <span className="hidden min-[740px]:inline">🎴 Phỏm • Tá Lả</span>
          </span>
          <span className="text-[10px] sm:text-xs font-extrabold px-1.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/35 text-amber-200 whitespace-nowrap">
            Ván #{state.round}
          </span>
          <span className="text-[10px] sm:text-xs font-bold px-1.5 py-0.5 rounded-lg bg-emerald-400/15 border border-emerald-300/25 text-emerald-200 whitespace-nowrap">
            Lượt {currentTurnDisplay}/{PHOM_TURNS_PER_ROUND}
          </span>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="hidden md:inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
              title="Sao chép link mời"
              aria-label="Sao chép link mời phòng chơi"
            >
              {copiedInvite ? (
                <Check className="w-3 h-3 text-emerald-300" />
              ) : (
                <Link2 className="w-3 h-3" />
              )}
              <span>#{snapshot.roomCode}</span>
            </button>
          )}
        </div>

        {/* Center Status Pill on Desktop */}
        <div className="hidden lg:flex items-center justify-center flex-1 min-w-0 px-2">
          {state.lastEvent && (
            <div className="px-3 py-0.5 rounded-full bg-black/25 border border-amber-300/25 text-xs font-bold text-amber-100 truncate max-w-md">
              {state.lastEvent}
            </div>
          )}
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-400/20 text-amber-200 animate-pulse">
              Nối lại...
            </span>
          )}

          {mode === 'local' && (
            <span className="hidden min-[740px]:inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-amber-400/25 text-amber-100 border border-amber-300/35">
              {getAvatarById(myPlayer.avatarId).emoji} {myPlayer.name}
            </span>
          )}

          <GraphicsQualityToggle compact />

          <button
            type="button"
            onClick={() => openGameRulesGuide('phom')}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-amber-200 transition cursor-pointer"
            title="Luật chơi Phỏm (Hình ảnh & Chữ)"
            aria-label="Mở bảng hướng dẫn luật chơi Phỏm bằng hình ảnh và chữ"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setChatOpen((o) => !o);
              setUnreadChat(0);
            }}
            className="relative p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
            title="Mở chat & cảm xúc"
            aria-label="Mở khung trò chuyện và cảm xúc"
            aria-expanded={chatOpen}
          >
            <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
            aria-pressed={isFullscreen}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh trò chơi' : 'Bật âm thanh trò chơi'}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300/60" />
            )}
          </button>
        </div>
      </header>

      {/* Main Felt Table (Zero Vertical Scroll) */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col justify-between p-1.5 sm:p-3 [@media(max-height:500px)]:p-1.5 gap-1 sm:gap-2 [@media(max-height:500px)]:gap-1 overflow-hidden">
        {/* Decorative felt radial highlight */}
        <div className="pointer-events-none absolute inset-3 [@media(max-height:500px)]:inset-1.5 rounded-[2rem] border border-amber-300/20 bg-[radial-gradient(ellipse_at_center,rgba(192,132,252,0.12),transparent_72%)]" />

        {/* TOP ROW: Opponent Badges + Their Discards & Laid-down Phỏm Melds */}
        <section
          data-ui-slot="opponent"
          data-ui-label="Khu Đối Thủ"
          className="relative z-10 shrink-0 flex items-start justify-center gap-1.5 sm:gap-3 overflow-x-auto"
        >
          {opponents.map((opp) => {
            const isOppTurn = currentPlayer?.id === opp.id && state.phase !== 'round_over';
            const avatar = getAvatarById(opp.avatarId);
            return (
              <div
                key={opp.id}
                className={`flex flex-col gap-1 [@media(max-height:500px)]:gap-0.5 px-2 py-1 sm:px-3 sm:py-1.5 [@media(max-height:500px)]:py-1 rounded-2xl border min-w-[140px] sm:min-w-[180px] max-w-[280px] transition ${
                  isOppTurn
                    ? 'bg-emerald-900/80 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.28)]'
                    : 'bg-black/25 border-emerald-200/20'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-sm sm:text-base leading-none">{avatar.emoji}</span>
                    <span className="font-extrabold truncate text-white">{opp.name}</span>
                    {opp.isMom && (
                      <span className="text-[9px] font-black px-1 rounded bg-rose-500/80 text-white">
                        Móm
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-white/10 text-emerald-100">
                      🃏{opp.hand.length}
                    </span>
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-400/20 text-amber-200 tabular-nums">
                      {opp.score}đ
                    </span>
                  </div>
                </div>

                {/* Opponent's discards & laid melds */}
                <div className="flex flex-wrap items-center gap-1 min-h-[18px]">
                  {opp.discards.map((dc) => (
                    <MiniCard
                      key={dc.id}
                      card={dc}
                      highlight={state.lastDiscard?.card.id === dc.id}
                    />
                  ))}
                  {opp.melds.length > 0 && (
                    <div
                      key={`opp_melds_${opp.id}_${opp.melds.length}`}
                      className="anim-tile-pop inline-flex"
                    >
                      <MeldStrip
                        melds={opp.melds}
                        targetPlayerId={opp.id}
                        selectedCard={selectedCard}
                        canSendHere={
                          isMyTurn &&
                          myPlayer.hasLaidMelds &&
                          myPlayer.melds.length > 0 &&
                          (state.phase === 'melding' || state.phase === 'discarding')
                        }
                        onSendToMeld={handleSendToMeld}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* CENTER FELT TABLE: Nọc (Deck Pile) + Previous Discard + My Laid Melds */}
        <section
          data-ui-slot="table"
          data-ui-label="Sân Bài Giữa"
          className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center gap-1 sm:gap-2 [@media(max-height:500px)]:gap-1"
        >
          {/* Dramatic 1.4s Combo Callout Ribbon (zero backdrop-filter!) */}
          {comboRibbon && (
            <div
              key={comboRibbon.id}
              className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-purple-500 text-white font-black text-xs [@media(min-height:520px)]:text-sm tracking-wide shadow-[0_0_24px_rgba(245,158,11,0.75)] border border-amber-200 whitespace-nowrap"
            >
              {comboRibbon.text}
            </div>
          )}

          {/* Smart Hint Toast */}
          {hintToast && (
            <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/80 text-amber-100 font-black text-[11px] sm:text-xs shadow-xl anim-tile-pop max-w-[92vw] truncate">
              {hintToast}
            </div>
          )}
          {/* Mobile Event Banner */}
          {state.lastEvent && (
            <div className="lg:hidden shrink-0 px-2.5 py-0.5 rounded-full bg-black/35 border border-amber-300/30 text-[10px] sm:text-xs [@media(max-height:500px)]:text-[11px] leading-tight font-bold text-amber-100 truncate max-w-[92%]">
              {state.lastEvent}
            </div>
          )}

          <div className="shrink-0 flex items-center justify-center gap-4 sm:gap-8">
            {/* NỌC (Deck Pile) */}
            <button
              type="button"
              disabled={!isMyTurn || state.phase !== 'draw_or_eat' || state.deck.length === 0}
              onClick={() => void dispatchAction({ type: 'DRAW_CARD', playerId: myPlayer.id })}
              className={`group relative w-[56px] h-[78px] sm:w-[74px] sm:h-[104px] [@media(max-height:500px)]:w-[58px] [@media(max-height:500px)]:h-[78px] rounded-xl border-2 flex flex-col items-center justify-center shadow-lg transition ${
                hintTarget === 'draw'
                  ? 'bg-gradient-to-br from-emerald-500 to-teal-700 border-amber-300 ring-4 ring-amber-300/85 scale-105 cursor-pointer animate-pulse'
                  : isMyTurn && state.phase === 'draw_or_eat' && state.deck.length > 0
                  ? 'bg-gradient-to-br from-emerald-600 to-teal-800 border-amber-300 ring-2 ring-amber-300/60 hover:scale-105 cursor-pointer'
                  : 'bg-gradient-to-br from-teal-800 to-emerald-950 border-emerald-400/35 opacity-90 cursor-default'
              }`}
              title="Bốc 1 lá từ Nọc"
              aria-label={`Bốc 1 lá bài từ Nọc (còn ${state.deck.length} lá)`}
            >
              <div className="absolute inset-1 rounded-lg border border-amber-200/30 pointer-events-none" />
              <Layers className="w-4 h-4 sm:w-5 sm:h-5 [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4 text-amber-200/90 mb-0.5" />
              <span className="text-[10px] sm:text-xs [@media(max-height:500px)]:text-[10px] font-black text-amber-100">NỌC</span>
              <span className="text-xs sm:text-base [@media(max-height:500px)]:text-sm font-black text-white tabular-nums leading-none mt-0.5">
                {state.deck.length}
              </span>
            </button>

            {/* CENTER DISCARD PILE (Previous Player's Top Discard) */}
            <div className="flex flex-col items-center gap-1">
              {state.lastDiscard ? (
                <button
                  key={`phom_discard_${state.lastDiscard.card.id}_${state.deck.length}`}
                  type="button"
                  disabled={!canEatNow}
                  onClick={() => {
                    if (canEatNow) {
                      void dispatchAction({ type: 'EAT_CARD', playerId: myPlayer.id });
                    }
                  }}
                  className={`relative w-[58px] h-[80px] sm:w-[76px] sm:h-[106px] [@media(max-height:500px)]:w-[60px] [@media(max-height:500px)]:h-[80px] rounded-xl bg-[#FFFDF9] border-2 flex flex-col justify-between p-1.5 [@media(max-height:500px)]:p-1 shadow-xl transition ${
                    state.lastDiscard.playerId === myPlayer.id
                      ? 'anim-card-from-bottom'
                      : 'anim-card-from-top'
                  } ${
                    hintTarget === 'eat'
                      ? 'anim-cell-ripple border-amber-300 ring-4 ring-amber-300/90 scale-105 cursor-pointer animate-pulse'
                      : canEatNow
                      ? 'anim-cell-ripple border-amber-400 ring-4 ring-amber-400/60 hover:scale-105 cursor-pointer animate-pulse'
                      : 'anim-cell-ripple border-amber-300/80 cursor-default'
                  }`}
                  title={canEatNow ? 'Nhấn để Ăn Bài tạo Phỏm!' : 'Lá bài rác mới đánh'}
                  aria-label={
                    canEatNow
                      ? `Ăn lá ${PHOM_RANK_LABELS[state.lastDiscard.card.rank]}${PHOM_SUIT_SYMBOLS[state.lastDiscard.card.suit]} để tạo Phỏm`
                      : `Lá bài rác mới đánh ${PHOM_RANK_LABELS[state.lastDiscard.card.rank]}${PHOM_SUIT_SYMBOLS[state.lastDiscard.card.suit]}`
                  }
                >
                  <div
                    className={`text-left font-black text-xs sm:text-base [@media(max-height:500px)]:text-xs leading-none ${
                      isRedSuit(state.lastDiscard.card.suit) ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    <div>{PHOM_RANK_LABELS[state.lastDiscard.card.rank]}</div>
                    <div className="text-[11px] sm:text-sm [@media(max-height:500px)]:text-[11px]">
                      {PHOM_SUIT_SYMBOLS[state.lastDiscard.card.suit]}
                    </div>
                  </div>
                  <div
                    className={`text-center text-xl sm:text-3xl [@media(max-height:500px)]:text-xl leading-none ${
                      isRedSuit(state.lastDiscard.card.suit) ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    {PHOM_SUIT_SYMBOLS[state.lastDiscard.card.suit]}
                  </div>
                  <div className="text-[9px] font-bold text-slate-400 truncate text-center">
                    {lastDiscardOwner?.name ?? ''}
                  </div>

                  {canEatNow && (
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[9px] sm:text-[10px] font-black whitespace-nowrap shadow-md">
                      🔥 Ăn Bài!
                    </span>
                  )}
                </button>
              ) : (
                <div className="w-[58px] h-[80px] sm:w-[76px] sm:h-[106px] [@media(max-height:500px)]:w-[60px] [@media(max-height:500px)]:h-[80px] rounded-xl border-2 border-dashed border-emerald-300/30 bg-black/15 flex flex-col items-center justify-center text-center px-1">
                  <span className="text-[10px] sm:text-xs font-bold text-emerald-200/70">
                    Bài rác
                  </span>
                </div>
              )}
            </div>

            {/* My Discards + My Laid Melds Summary beside center on wider screens */}
            {(myPlayer.discards.length > 0 || myPlayer.melds.length > 0) && (
              <div className="hidden sm:flex flex-col gap-1 max-w-[230px] p-2 rounded-xl bg-black/20 border border-emerald-300/20">
                {myPlayer.melds.length > 0 && (
                  <div
                    key={`my_melds_desk_${myPlayer.melds.length}`}
                    className="anim-tile-pop space-y-0.5"
                  >
                    <div className="text-[10px] font-extrabold text-emerald-200">
                      Phỏm bạn đã hạ:
                    </div>
                    <MeldStrip
                      melds={myPlayer.melds}
                      targetPlayerId={myPlayer.id}
                      selectedCard={null}
                      canSendHere={false}
                    />
                  </div>
                )}
                {myPlayer.discards.length > 0 && (
                  <div className="space-y-0.5">
                    <div className="text-[10px] font-bold text-emerald-200/75">
                      Bài bạn đã đánh ({myPlayer.discards.length}):
                    </div>
                    <div className="flex flex-wrap gap-0.5">
                      {myPlayer.discards.map((dc) => (
                        <MiniCard key={dc.id} card={dc} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Mobile Compact Strip for My Laid Melds */}
          {myPlayer.melds.length > 0 && (
            <div
              key={`my_melds_mob_${myPlayer.melds.length}`}
              className="anim-tile-pop sm:hidden flex items-center gap-1.5 px-2 py-0.5 rounded-xl bg-black/25 border border-emerald-300/25"
            >
              <span className="text-[10px] font-extrabold text-emerald-200 shrink-0">
                Phỏm của bạn:
              </span>
              <MeldStrip
                melds={myPlayer.melds}
                targetPlayerId={myPlayer.id}
                selectedCard={null}
                canSendHere={false}
              />
            </div>
          )}
        </section>

        {/* BOTTOM SECTION: Action Bar + Fanned Hand */}
        <section className="relative z-10 shrink-0 flex flex-col gap-1 sm:gap-1.5 [@media(max-height:500px)]:gap-1">
          {/* Action Bar */}
          <div
            data-ui-slot="controls"
            data-ui-label="Thanh Thao Tác"
            className="bg-slate-950/80 border border-amber-300/25 shadow-lg h-9 sm:h-10 [@media(max-height:500px)]:h-8 flex items-center justify-between gap-1.5 px-2 rounded-2xl overflow-x-auto"
          >
            {/* Left: Live Deadwood & Detected Phỏm Stats + Sort Toggle */}
            <div className="flex items-center gap-1 min-[740px]:gap-1.5 shrink-0">
              <div className="inline-flex items-center gap-1 px-1.5 min-[740px]:px-2 py-1 rounded-xl bg-white/10 border border-white/15 text-[10.5px] min-[740px]:text-xs font-black text-amber-200 whitespace-nowrap">
                <span>Rác: {handAnalysis.deadwoodPoints}</span>
              </div>
              <div className="hidden min-[740px]:inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-emerald-400/20 border border-emerald-300/30 text-[11px] font-extrabold text-emerald-100 whitespace-nowrap">
                <span>{handAnalysis.detectedCount} Phỏm</span>
              </div>
              <button
                type="button"
                onClick={() => setSortBy((prev) => (prev === 'rank' ? 'suit' : 'rank'))}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[10px] sm:text-xs font-extrabold text-emerald-100 transition cursor-pointer shrink-0"
                title="Đổi kiểu xếp bài (Số / Chất)"
                aria-label="Đổi kiểu xếp bài trên tay"
              >
                <ArrowUpDown className="w-3 h-3" />
                <span>{sortBy === 'rank' ? '🔢 Số' : '♠️ Chất'}</span>
              </button>
              {isMyTurn && state.phase !== 'round_over' && (
                <button
                  type="button"
                  onClick={handleSmartHint}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 text-[10px] sm:text-xs font-black transition cursor-pointer shrink-0"
                  title="Gợi ý nước đi thông minh"
                  aria-label="Gợi ý nước đi thông minh"
                >
                  <Lightbulb className="w-3 h-3 text-amber-800" />
                  <span>Gợi ý</span>
                </button>
              )}
            </div>

            {/* Center: Context-Aware Thumb-Friendly Primary Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              {isMyTurn && state.phase === 'draw_or_eat' && (
                <>
                  <button
                    type="button"
                    disabled={state.deck.length === 0}
                    aria-label={`Rút bài từ Nọc (còn ${state.deck.length} lá)`}
                    onClick={() =>
                      void dispatchAction({ type: 'DRAW_CARD', playerId: myPlayer.id })
                    }
                    className={`arcade-btn-3d px-2.5 min-[740px]:px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 disabled:opacity-40 text-white font-black text-[11px] min-[740px]:text-sm cursor-pointer whitespace-nowrap ${
                      hintTarget === 'draw' ? 'ring-2 ring-amber-300 animate-pulse' : ''
                    }`}
                  >
                    Bốc Nọc ({state.deck.length})
                  </button>
                  <button
                    type="button"
                    disabled={!canEatNow}
                    aria-label="Ăn lá bài rác để tạo Phỏm"
                    onClick={() =>
                      void dispatchAction({ type: 'EAT_CARD', playerId: myPlayer.id })
                    }
                    className={`inline-flex items-center gap-1 px-2.5 min-[740px]:px-4 py-1.5 rounded-xl font-black text-[11px] min-[740px]:text-sm transition whitespace-nowrap ${
                      hintTarget === 'eat'
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-md ring-2 ring-amber-200 scale-105 animate-pulse cursor-pointer'
                        : canEatNow
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500 hover:brightness-110 text-white shadow-md animate-pulse cursor-pointer'
                        : 'bg-white/10 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    Ăn Bài 🔥
                  </button>
                </>
              )}

              {isMyTurn && state.phase === 'melding' && (
                <>
                  {!myPlayer.hasLaidMelds && (
                    <button
                      type="button"
                      aria-label="Hạ Phỏm và gửi bài"
                      onClick={() =>
                        void dispatchAction({ type: 'AUTO_LAY_MELDS', playerId: myPlayer.id })
                      }
                      className={`inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-slate-950 font-black text-xs sm:text-sm shadow-md transition cursor-pointer whitespace-nowrap ${
                        hintTarget === 'lay' ? 'ring-2 ring-white animate-pulse' : ''
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Hạ Phỏm &amp; Gửi
                    </button>
                  )}

                  {myPlayer.hasLaidMelds && sendableTargets.length > 0 && (
                    <button
                      type="button"
                      aria-label="Gửi bài vào Phỏm đã hạ"
                      onClick={() => {
                        const target = selectedCardSendTarget ?? sendableTargets[0];
                        if (target) {
                          void handleSendToMeld(target.targetPlayerId, target.meldId);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:brightness-110 text-white font-black text-xs sm:text-sm shadow-md transition cursor-pointer whitespace-nowrap"
                    >
                      Gửi Bài ({sendableTargets.length})
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!canDiscardSelected}
                    aria-label="Đánh lá bài đã chọn"
                    onClick={() => void handleDiscardSelected()}
                    className="px-2.5 sm:px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] hover:brightness-110 disabled:opacity-40 text-white font-black text-xs sm:text-sm shadow-md transition cursor-pointer whitespace-nowrap"
                  >
                    {selectedCard
                      ? `Đánh ${PHOM_RANK_LABELS[selectedCard.rank]}${PHOM_SUIT_SYMBOLS[selectedCard.suit]}`
                      : 'Đánh Lá Đã Chọn'}
                  </button>
                </>
              )}

              {isMyTurn && state.phase === 'discarding' && (
                <>
                  {myPlayer.hasLaidMelds && sendableTargets.length > 0 && (
                    <button
                      type="button"
                      aria-label="Gửi bài vào Phỏm"
                      onClick={() => {
                        const target = selectedCardSendTarget ?? sendableTargets[0];
                        if (target) {
                          void handleSendToMeld(target.targetPlayerId, target.meldId);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-black text-xs sm:text-sm shadow-sm transition cursor-pointer whitespace-nowrap"
                    >
                      Gửi Bài ✨
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!canDiscardSelected}
                    aria-label="Đánh lá bài đã chọn"
                    onClick={() => void handleDiscardSelected()}
                    className="px-3 sm:px-5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] hover:brightness-110 disabled:opacity-40 text-white font-black text-xs sm:text-sm shadow-md transition cursor-pointer whitespace-nowrap"
                  >
                    {selectedCard
                      ? `Đánh ${PHOM_RANK_LABELS[selectedCard.rank]}${PHOM_SUIT_SYMBOLS[selectedCard.suit]}`
                      : 'Đánh Lá Đã Chọn'}
                  </button>
                </>
              )}

              {!isMyTurn && state.phase !== 'round_over' && (
                <div className="px-3 py-1 rounded-xl bg-white/10 text-xs font-bold text-emerald-100 whitespace-nowrap">
                  ⏳ Lượt của {currentPlayer?.name}...
                </div>
              )}
            </div>

            {/* Right: Quick Emoji Reactions */}
            <div className="hidden md:flex items-center gap-0.5 shrink-0">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="w-7 h-7 rounded-lg hover:bg-white/15 active:scale-90 text-sm transition cursor-pointer flex items-center justify-center"
                  title={`Thả ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Player's Fanned Hand with Auto-Highlighted Phỏm Underlines */}
          <div
            data-ui-slot="hand"
            data-ui-label="Bài Trên Tay"
            className="h-[80px] sm:h-[108px] lg:h-[124px] [@media(max-height:500px)]:h-[82px] flex items-end justify-center px-2 pt-2 [@media(max-height:500px)]:pt-1"
          >
            <div className="flex items-end justify-center -space-x-2.5 sm:-space-x-2 lg:-space-x-1 max-w-full">
              {sortedHand.map((card, index) => {
                const isSelected = card.id === selectedCardId;
                const meldGroupIdx = handAnalysis.meldGroupByCardId.get(card.id);
                const meldStyle =
                  meldGroupIdx !== undefined
                    ? MELD_GROUP_STYLES[meldGroupIdx % MELD_GROUP_STYLES.length]
                    : null;
                const isEaten = myPlayer.eatenCardIds.includes(card.id);
                const red = isRedSuit(card.suit);
                const isLockedDiscard =
                  isMyTurn &&
                  (state.phase === 'discarding' || state.phase === 'melding') &&
                  !canDiscardCard(myPlayer.hand, card.id, activeEatenIds);
                const isSendable = sendableTargets.some((t) => t.card.id === card.id);

                // Subtle gentle fan tilt
                const mid = (sortedHand.length - 1) / 2;
                const tiltDeg = (index - mid) * 1.1;

                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`Lá ${PHOM_RANK_LABELS[card.rank]}${PHOM_SUIT_SYMBOLS[card.suit]}`}
                    onClick={() =>
                      setSelectedCardId((cur) => (cur === card.id ? null : card.id))
                    }
                    style={{
                      transform: isSelected
                        ? 'translateY(-10px) scale(1.05)'
                        : `rotate(${tiltDeg}deg)`,
                      zIndex: isSelected ? 30 : index + 1,
                    }}
                    className={`relative w-[50px] h-[72px] sm:w-[68px] sm:h-[98px] lg:w-[78px] lg:h-[112px] [@media(max-height:500px)]:w-[54px] [@media(max-height:500px)]:h-[74px] rounded-xl bg-[#FFFDF9] border-2 shadow-lg flex flex-col justify-between p-1 sm:p-1.5 [@media(max-height:500px)]:p-1 transition-transform duration-150 cursor-pointer shrink-0 ${
                      hintCardId === card.id
                        ? 'border-amber-400 ring-4 ring-amber-300 anim-cell-ripple'
                        : isSelected
                        ? 'border-amber-400 ring-2 ring-amber-300'
                        : meldStyle
                          ? `border-white ring-2 ${meldStyle.ring}`
                          : 'border-slate-300/90 hover:-translate-y-1.5'
                    }`}
                  >
                    {/* Top-Left Rank & Suit */}
                    <div
                      className={`flex items-start justify-between leading-none ${
                        red ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      <div className="text-left font-black">
                        <div className="text-xs sm:text-base lg:text-lg [@media(max-height:500px)]:text-xs leading-none">
                          {PHOM_RANK_LABELS[card.rank]}
                        </div>
                        <div className="text-[11px] sm:text-sm [@media(max-height:500px)]:text-[11px] leading-none">
                          {PHOM_SUIT_SYMBOLS[card.suit]}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-0.5">
                        {isEaten && (
                          <span
                            className="text-[9px] leading-none"
                            title="Lá bài đã ăn (bắt buộc giữ trong Phỏm)"
                          >
                            🔥
                          </span>
                        )}
                        {isLockedDiscard && !isEaten && (
                          <Lock className="w-2.5 h-2.5 text-amber-600" />
                        )}
                        {isSendable && (
                          <span className="text-[8px] font-black px-1 rounded bg-sky-500 text-white">
                            Gửi
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Center Large Suit Pip */}
                    <div
                      className={`text-center text-lg sm:text-2xl lg:text-3xl leading-none -mt-1 ${
                        red ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {PHOM_SUIT_SYMBOLS[card.suit]}
                    </div>

                    {/* Colored Phỏm Group Underline */}
                    <div className="w-full h-1.5 rounded-full overflow-hidden flex items-center justify-center">
                      {meldStyle ? (
                        <div className={`w-full h-full ${meldStyle.underline} rounded-full`} />
                      ) : (
                        <div className="w-full h-full bg-transparent" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ROUND OVER / Ù SUMMARY OVERLAY */}
        {state.phase === 'round_over' && (
          <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-2 sm:p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Tổng kết ván Phỏm #${state.round}`}
              className="w-full max-w-lg max-h-[94dvh] overflow-y-auto bg-[#FFFDF9] text-[#2D1B2E] rounded-2xl sm:rounded-3xl border-4 border-amber-300 shadow-2xl p-3 sm:p-5 space-y-2.5 sm:space-y-3.5 animate-pop-in"
            >
              <div className="flex items-center justify-center gap-2.5">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-md shrink-0">
                  <Trophy className="w-5 h-5 sm:w-7 sm:h-7" />
                </div>
                <div className="text-left min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-600">
                    Tổng Kết Ván #{state.round}
                  </div>
                  <h2 className="text-sm sm:text-lg font-black leading-tight">
                    {state.winReason ?? 'Kết thúc ván Phỏm!'}
                  </h2>
                </div>
              </div>

              <div className="space-y-1.5">
                {state.roundRankings.map((rk) => {
                  const p = state.players.find((pl) => pl.id === rk.playerId);
                  if (!p) return null;
                  const avatar = getAvatarById(p.avatarId);
                  return (
                    <div
                      key={p.id}
                      className={`p-2 sm:p-2.5 rounded-xl border text-xs ${
                        rk.rank === 1
                          ? 'bg-amber-50 border-amber-300'
                          : rk.isMom
                            ? 'bg-rose-50/70 border-rose-200'
                            : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-black w-5 text-center shrink-0">
                            {rk.rank === 1 ? '👑' : `#${rk.rank}`}
                          </span>
                          <span>{avatar.emoji}</span>
                          <span className="font-black truncate">{p.name}</span>
                          {rk.isU && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                              Ù TRÒN!
                            </span>
                          )}
                          {rk.isMom && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                              Móm (Cháy)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span className="font-bold text-slate-500">
                            Rác: {rk.deadwoodPoints}đ
                          </span>
                          <span className="font-black text-emerald-600">
                            +{rk.roundDelta}
                          </span>
                          <span className="font-black text-rose-600">
                            ({rk.totalScore}đ)
                          </span>
                        </div>
                      </div>

                      {/* Show laid melds & deadwood cards */}
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {p.melds.map((m) => (
                          <span
                            key={m.id}
                            className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-emerald-50 border border-emerald-200"
                          >
                            {m.cards.map((card) => (
                              <MiniCard key={card.id} card={card} />
                            ))}
                          </span>
                        ))}
                        {p.hand.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 opacity-80">
                            {p.hand.map((card) => (
                              <MiniCard key={card.id} card={card} />
                            ))}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5 sm:gap-2 pt-1">
                <button
                  type="button"
                  aria-label="Chơi ván Phỏm tiếp theo"
                  onClick={() =>
                    void dispatchAction({ type: 'NEXT_ROUND', playerId: myPlayer.id })
                  }
                  className="flex-1 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer"
                >
                  Ván tiếp theo →
                </button>
                <button
                  type="button"
                  aria-label="Chơi lại Phỏm từ đầu"
                  onClick={() =>
                    void dispatchAction({ type: 'REMATCH', playerId: myPlayer.id })
                  }
                  className="px-3 py-2 sm:py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-xs sm:text-sm inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Đấu lại
                </button>
                {isHost && (
                  <button
                    type="button"
                    aria-label="Quay về phòng chờ"
                    onClick={() => void onBackToLobby()}
                    className="px-3 py-2 sm:py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs sm:text-sm cursor-pointer"
                  >
                    Phòng chờ
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Rời phòng Phỏm Tá Lả"
                  onClick={onLeave}
                  className="px-3 py-2 sm:py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-xs sm:text-sm inline-flex items-center gap-1 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  Thoát
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Slide-Over Chat & Reactions Drawer */}
      {chatOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/55">
          <div
            className="flex-1"
            onClick={() => setChatOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Khung trò chuyện và cảm xúc Phỏm"
            className="w-[280px] sm:w-[320px] h-full bg-[#FFFDFB] text-[#2D1B2E] shadow-2xl border-l border-emerald-200 flex flex-col"
          >
            <div className="h-11 shrink-0 px-3 border-b border-rose-100 flex items-center justify-between">
              <span className="font-black text-sm">💬 Trò chuyện &amp; Cảm xúc</span>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                aria-label="Đóng khung trò chuyện"
                className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Reactions row */}
            <div className="shrink-0 p-2 border-b border-rose-100 flex items-center justify-between gap-1 bg-rose-50/40">
              {REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="flex-1 py-1 rounded-lg hover:bg-white active:scale-90 text-base transition cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Chat history */}
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
              {snapshot.chat.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs font-bold text-slate-400 text-center">
                  Nhắn trêu nhau vài câu trong lúc đánh Phỏm nào! 😄
                </div>
              ) : (
                snapshot.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`px-2.5 py-1.5 rounded-xl text-xs ${
                      msg.system
                        ? 'bg-amber-50 text-amber-800 font-bold text-center'
                        : msg.senderId === myPlayerId
                          ? 'bg-emerald-50 border border-emerald-200 ml-5'
                          : 'bg-rose-50/70 border border-rose-100 mr-5'
                    }`}
                  >
                    {!msg.system && (
                      <div className="font-black text-[10px] text-rose-600 mb-0.5">
                        {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                      </div>
                    )}
                    <div className="font-semibold break-words">{msg.text}</div>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Chat input */}
            <form
              onSubmit={handleChatSubmit}
              className="shrink-0 p-2 border-t border-rose-100 flex items-center gap-1.5"
            >
              <input
                type="text"
                aria-label="Nhập tin nhắn trò chuyện"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                maxLength={120}
                placeholder="Nhắn tin..."
                className="flex-1 min-w-0 h-9 px-2.5 rounded-xl bg-white border border-rose-200 focus:border-emerald-400 focus:outline-none text-xs font-bold"
              />
              <button
                type="submit"
                aria-label="Gửi tin nhắn"
                disabled={!chatInput.trim()}
                className="h-9 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 disabled:opacity-40 text-white font-black text-xs flex items-center justify-center cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
