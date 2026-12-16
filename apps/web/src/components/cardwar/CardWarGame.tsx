import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  CARDWAR_RANK_LABELS,
  CARDWAR_SUIT_SYMBOLS,
  REACTION_EMOJIS,
  getAvatarById,
  getCardWarRank,
  getCardWarSuit,
  getCardWarTotalCards,
  type CardWarAction,
  type CardWarState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  HelpCircle,
  Home,
  Layers,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { GameChromeV3, PlayingCardV3 } from '../shared';

export interface CardWarGameProps {
  snapshot: RoomSnapshot;
  state: CardWarState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: CardWarAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

export function CardWarGame({
  snapshot,
  state,
  myPlayerId,
  soundEnabled,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: CardWarGameProps) {
  const [pickedCardId, setPickedCardId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    id: number;
    text: string;
    tone: 'war' | 'gold';
  } | null>(null);
  const [winStreak, setWinStreak] = useState(0);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);

  const lastPhaseRef = useRef(state.phase);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const seenChatCountRef = useRef(snapshot.chat.length);
  const ribbonTimerRef = useRef<number | null>(null);
  const lastRibbonKeyRef = useRef<string>('');
  const lastStreakBattleRef = useRef<string>('');

  const me = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const opponents = useMemo(
    () => state.players.filter((p) => p.id !== me?.id),
    [state.players, me?.id]
  );
  const isHost = snapshot.hostId === myPlayerId;
  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayerId;
  const isWar = state.phase === 'war';
  const isReveal = state.phase === 'round_reveal';

  const amContender = Boolean(me && state.activeContenderIds.includes(me.id));
  const alreadyDeployed = Boolean(me && state.selectedCards[me.id] !== null && state.selectedCards[me.id] !== undefined);
  const canPickNow = (state.phase === 'picking' || state.phase === 'war') && amContender && !alreadyDeployed;

  // Clear local selection when phase/hand changes
  useEffect(() => {
    if (!me || (pickedCardId !== null && !me.hand.includes(pickedCardId))) {
      setPickedCardId(null);
    }
  }, [me, pickedCardId, state.phase, state.battleNumber, state.warDepth]);

  // SFX, confetti, 1.4s War Callout Ribbon & Live Win Streak tracker
  useEffect(() => {
    if (state.phase !== lastPhaseRef.current) {
      if (state.phase === 'war') {
        soundManager.playAlert();
      } else if (state.phase === 'round_reveal') {
        soundManager.playCard();
        if (state.lastBattleWinnerId === myPlayerId && state.lastWarTriggered) {
          void confetti({ particleCount: 45, spread: 70, origin: { y: 0.55 } });
        }
      } else if (state.phase === 'game_over') {
        soundManager.playWin();
        if (state.winnerId === myPlayerId) {
          void confetti({ particleCount: 80, spread: 85, origin: { y: 0.55 } });
        }
      }
      lastPhaseRef.current = state.phase;
    }

    // Track consecutive battle wins for visual streak pill
    if (state.battleNumber <= 1 && state.phase === 'picking') {
      setWinStreak(0);
      lastStreakBattleRef.current = '';
    } else if (state.phase === 'round_reveal' || state.phase === 'game_over') {
      const battleKey = `${state.roundNumber}_${state.battleNumber}_${state.lastBattleWinnerId ?? 'draw'}`;
      if (battleKey !== lastStreakBattleRef.current) {
        lastStreakBattleRef.current = battleKey;
        if (state.lastBattleWinnerId === myPlayerId) {
          setWinStreak((s) => s + 1);
        } else if (state.lastBattleWinnerId) {
          setWinStreak(0);
        }
      }
    }

    // Dramatic 1.4s zero-blur Callout Ribbon for ĐẠI CHIẾN WAR & HỐT TRỌN KÈO WAR
    const ribbonKey = `${state.roundNumber}_${state.battleNumber}_${state.warDepth}_${state.phase}_${state.lastWarTriggered ? 'w' : 'n'}`;
    if (ribbonKey !== lastRibbonKeyRef.current) {
      lastRibbonKeyRef.current = ribbonKey;
      let next: { text: string; tone: 'war' | 'gold' } | null = null;
      if (state.phase === 'war') {
        next = {
          text: state.warDepth > 1 ? `⚔️ ĐẠI CHIẾN WAR ×${state.warDepth}!` : '⚔️ ĐẠI CHIẾN WAR!',
          tone: 'war',
        };
      } else if ((state.phase === 'round_reveal' || state.phase === 'game_over') && state.lastWarTriggered && state.lastBattleWinnerId) {
        next = { text: '🏆 HỐT TRỌN KÈO WAR!', tone: 'gold' };
      }

      if (next) {
        if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
        setCalloutRibbon({ id: Date.now(), ...next });
        ribbonTimerRef.current = window.setTimeout(() => {
          setCalloutRibbon(null);
          ribbonTimerRef.current = null;
        }, 1400);
      }
    }
  }, [state.phase, state.roundNumber, state.battleNumber, state.warDepth, state.lastBattleWinnerId, state.lastWarTriggered, state.winnerId, myPlayerId]);

  useEffect(() => {
    return () => {
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const incoming: ReactionEvent[] = snapshot.recentReactions.filter(
      (r) => !seenReactionIdsRef.current.has(r.id)
    );
    if (incoming.length === 0) return;
    soundManager.playReaction();
    incoming.forEach((r) => {
      seenReactionIdsRef.current.add(r.id);
      setFloatingReactions((prev) => [
        ...prev.slice(-5),
        { id: r.id, emoji: r.emoji, playerName: r.senderName, leftPct: 20 + Math.random() * 60 },
      ]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((x) => x.id !== r.id));
      }, 2200);
    });
  }, [snapshot.recentReactions]);

  useEffect(() => {
    if (showChat) {
      seenChatCountRef.current = snapshot.chat.length;
      setUnreadChat(0);
    } else if (snapshot.chat.length > seenChatCountRef.current) {
      setUnreadChat((prev) => prev + (snapshot.chat.length - seenChatCountRef.current));
      seenChatCountRef.current = snapshot.chat.length;
    }
  }, [snapshot.chat.length, showChat]);

  useEffect(() => {
    if (!toastError) return;
    const t = window.setTimeout(() => setToastError(null), 2400);
    return () => window.clearTimeout(t);
  }, [toastError]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleDeploy = async (cardIdToPlay?: number) => {
    const targetCard = cardIdToPlay ?? pickedCardId;
    if (!canPickNow || targetCard === null || busy) return;
    setBusy(true);
    try {
      const res = await onAction({
        type: 'play_card',
        playerId: myPlayerId,
        cardId: targetCard,
      });
      if (!res.ok) {
        setToastError(res.error ?? 'Không thể xuất lá bài này.');
        soundManager.playAlert();
      } else {
        setPickedCardId(null);
        soundManager.playCard();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAdvanceRound = async () => {
    if (!isReveal || busy) return;
    setBusy(true);
    try {
      await onAction({ type: 'advance_round', playerId: myPlayerId });
    } finally {
      setBusy(false);
    }
  };

  const handleNextMatch = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction({ type: 'next_round', playerId: myPlayerId });
    } finally {
      setBusy(false);
    }
  };

  const handleResetGame = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction({ type: 'reset_game', playerId: myPlayerId });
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

  const totalBurnedCount = useMemo(
    () => Object.values(state.burnedCards).reduce((sum, arr) => sum + arr.length, 0),
    [state.burnedCards]
  );

  // Arena slots: show all players in picking/reveal, or war contenders during war
  const arenaPlayers = useMemo(() => {
    if (isWar) {
      return state.players.filter((p) => state.activeContenderIds.includes(p.id));
    }
    return state.players;
  }, [state.players, state.activeContenderIds, isWar]);

  return (
    <GameChromeV3
      preset="casino_crimson"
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
          <span className="inline-flex items-center gap-1 text-xs font-black text-amber-200 truncate">
            <span>⚔️</span>
            <span className="hidden md:inline">Chiến Trận Bài 3 Làn</span>
            <span className="hidden min-[480px]:inline md:hidden">Chiến Trận</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1 sm:gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/45 text-rose-100 shrink-0">
            <span className="sm:hidden">H{state.battleNumber}/{state.settings.maxRounds}</span>
            <span className="hidden sm:inline">Hiệp {state.battleNumber}/{state.settings.maxRounds}</span>
          </span>
          <span
            className={`px-2 py-0.5 rounded-full border truncate ${
              isWar
                ? 'bg-amber-500/35 border-amber-300 text-amber-100 animate-pulse'
                : canPickNow
                  ? 'bg-emerald-500/25 border-emerald-300 text-emerald-100'
                  : 'bg-white/10 border-white/15 text-white/85'
            }`}
          >
            {isGameOver
              ? '🏁 Hết trận'
              : isWar
                ? `🔥 WAR #${state.warDepth}!`
                : isReveal
                  ? '✨ Kết quả'
                  : canPickNow
                    ? '⚔️ Chọn bài!'
                    : '⏳ Chờ chọn...'}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden sm:flex h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 items-center justify-center cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      <div className="relative flex-1 min-h-0 flex flex-col justify-between p-1.5 [@media(min-height:520px)]:p-3 gap-1.5 [@media(min-height:520px)]:gap-2 overflow-hidden">
        {/* Top Opponents Strip */}
        <div
          data-ui-slot="opponent"
          data-ui-label="Khu Đối Thủ"
          className="shrink-0 flex items-center justify-center gap-2 flex-wrap"
        >
          {opponents.map((opp) => {
            const avatar = getAvatarById(opp.avatarId);
            const picked = state.selectedCards[opp.id] !== null && state.selectedCards[opp.id] !== undefined;
            const isRoundWin = (isReveal || isGameOver) && state.lastBattleWinnerId === opp.id;
            return (
              <div
                key={opp.id}
                className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border backdrop-blur-md transition ${
                  isRoundWin
                    ? 'bg-amber-400/25 border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.4)]'
                    : 'bg-slate-950/50 border-white/15'
                }`}
              >
                <span className="text-base leading-none">{avatar.emoji}</span>
                <div className="leading-tight">
                  <div className="text-[11px] font-extrabold truncate max-w-[100px]">
                    {opp.name}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold">
                    <span className="text-amber-300">
                      🏆 {opp.roundWins}/{state.settings.targetWins}
                    </span>
                    <span className="text-rose-200/85">🃏 {getCardWarTotalCards(opp)} lá</span>
                  </div>
                </div>
                {(state.phase === 'picking' || state.phase === 'war') &&
                  state.activeContenderIds.includes(opp.id) && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[9px] font-black ${
                        picked
                          ? 'bg-emerald-500/30 text-emerald-200'
                          : 'bg-white/10 text-white/70'
                      }`}
                    >
                      {picked ? '✅ Sẵn sàng' : '⏳ Chọn bài'}
                    </span>
                  )}
              </div>
            );
          })}
        </div>

        {/* Center Battle Arena */}
        <div
          data-ui-slot="table"
          data-ui-label="Sân Bài Giữa"
          className="relative flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 [@media(min-height:520px)]:gap-2.5 rounded-2xl border border-amber-300/25 bg-slate-950/35 backdrop-blur-sm px-2 py-1.5 overflow-hidden"
        >
          {/* Dramatic 1.4s zero-blur Callout Ribbon */}
          {calloutRibbon && (
            <div
              key={calloutRibbon.id}
              className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full font-black text-xs sm:text-sm tracking-wide border shadow-xl whitespace-nowrap ${
                calloutRibbon.tone === 'war'
                  ? 'bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 text-white border-amber-200'
                  : 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 text-slate-950 border-amber-100'
              }`}
            >
              {calloutRibbon.text}
            </div>
          )}

          {/* War Banner & Pot Stack */}
          {isWar ? (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-rose-600 via-amber-500 to-rose-600 text-white text-xs [@media(min-height:520px)]:text-sm font-black shadow-lg border border-amber-200/70 animate-pulse">
              <Flame className="w-4 h-4 fill-amber-200" />
              <span>
                ⚔️ CHIẾN TRANH 3 LÁ! · Kho cược {state.battlePot.length} lá ({totalBurnedCount} lá úp)
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-amber-100">
              <Layers className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {isReveal
                  ? state.lastBattleWinnerId
                    ? `${state.players.find((p) => p.id === state.lastBattleWinnerId)?.name} thu ${state.lastBattlePotSize} lá chiến lợi phẩm!`
                    : 'Hiệp hòa!'
                  : `Mục tiêu ${state.settings.targetWins} hiệp thắng · Tối đa ${state.settings.maxRounds} hiệp`}
              </span>
            </div>
          )}

          {/* Face-Off Cards Arena */}
          <div className="flex items-center justify-center gap-3 sm:gap-6 flex-wrap">
            {arenaPlayers.map((pl, idx) => {
              const avatar = getAvatarById(pl.avatarId);
              const revealedCard = state.revealedCards[pl.id];
              const selectedCard = state.selectedCards[pl.id];
              const burned = state.burnedCards[pl.id] ?? [];
              const showFace = (isReveal || isGameOver) && revealedCard !== undefined;
              const isBattleWin = (isReveal || isGameOver) && state.lastBattleWinnerId === pl.id;
              const isMeCard = pl.id === myPlayerId;
              const hasPicked = selectedCard !== null && selectedCard !== undefined;

              return (
                <div key={pl.id} className="flex items-center gap-2 sm:gap-4">
                  {idx > 0 && (
                    <span className="w-7 h-7 [@media(min-height:520px)]:w-9 [@media(min-height:520px)]:h-9 rounded-full bg-gradient-to-br from-amber-500 to-rose-600 border border-amber-200/80 flex items-center justify-center text-[10px] [@media(min-height:520px)]:text-xs font-black shadow-lg">
                      VS
                    </span>
                  )}

                  <div className="flex flex-col items-center gap-1">
                    <div className="flex items-center gap-1 text-[10px] font-extrabold text-white/90">
                      <span>{avatar.emoji}</span>
                      <span className="truncate max-w-[78px]">{pl.name}</span>
                      {isBattleWin && <span className="text-amber-300">👑</span>}
                    </div>

                    <div className="relative flex items-center">
                      {/* Stacked War Burned Spoils */}
                      {burned.length > 0 && (
                        <div className="flex items-center mr-1.5">
                          {burned.slice(0, 2).map((bCard, bi) => (
                            <div
                              key={`burn_${state.battleNumber}_${bCard}`}
                              style={{ animationDelay: `${bi * 65}ms` }}
                              className={`${bi > 0 ? '-ml-5' : ''} ${
                                isMeCard ? 'anim-card-from-bottom' : 'anim-card-from-top'
                              }`}
                            >
                              <PlayingCardV3
                                rank="A"
                                suit="♠"
                                faceDown
                                size="xs"
                                badge={bi === Math.min(burned.length, 2) - 1 ? `×${burned.length}` : undefined}
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Active Battle Card */}
                      {showFace ? (
                        <div
                          key={`rev_${state.roundNumber}_${state.battleNumber}_${state.warDepth}_${pl.id}_${revealedCard}`}
                          className={`${isMeCard ? 'anim-card-from-bottom' : 'anim-card-from-top'} ${
                            isBattleWin ? 'anim-cell-ripple rounded-xl' : ''
                          }`}
                        >
                          <PlayingCardV3
                            rank={CARDWAR_RANK_LABELS[getCardWarRank(revealedCard)]}
                            suit={CARDWAR_SUIT_SYMBOLS[getCardWarSuit(revealedCard)]}
                            size="md"
                            highlighted={isBattleWin}
                            badge={isBattleWin ? 'WIN' : undefined}
                          />
                        </div>
                      ) : hasPicked ? (
                        <div
                          key={`pick_${state.roundNumber}_${state.battleNumber}_${state.warDepth}_${pl.id}_${selectedCard}`}
                          className={isMeCard ? 'anim-card-from-bottom' : 'anim-card-from-top'}
                        >
                          {isMeCard ? (
                            <PlayingCardV3
                              rank={CARDWAR_RANK_LABELS[getCardWarRank(selectedCard)]}
                              suit={CARDWAR_SUIT_SYMBOLS[getCardWarSuit(selectedCard)]}
                              size="md"
                              badge="ĐÃ CHỌN"
                            />
                          ) : (
                            <PlayingCardV3 rank="A" suit="♠" faceDown size="md" badge="SẴN SÀNG" />
                          )}
                        </div>
                      ) : isWar && revealedCard !== undefined ? (
                        <div
                          key={`war_${state.roundNumber}_${state.battleNumber}_${state.warDepth}_${pl.id}_${revealedCard}`}
                          className="relative anim-tile-pop"
                        >
                          <PlayingCardV3
                            rank={CARDWAR_RANK_LABELS[getCardWarRank(revealedCard)]}
                            suit={CARDWAR_SUIT_SYMBOLS[getCardWarSuit(revealedCard)]}
                            size="md"
                            badge="HÒA!"
                          />
                        </div>
                      ) : (
                        <div className="w-[54px] h-[78px] [@media(min-height:520px)]:w-[70px] [@media(min-height:520px)]:h-[100px] rounded-xl border-2 border-dashed border-white/25 bg-white/5 flex items-center justify-center text-[10px] font-bold text-white/50 text-center px-1">
                          Chờ ra bài
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Round Reveal Advance Button (Centered, zero overlap with Dare Wheel!) */}
          {isReveal && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAdvanceRound()}
              className="mt-1 px-4 py-1.5 [@media(min-height:520px)]:py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white text-xs [@media(min-height:520px)]:text-sm font-black inline-flex items-center gap-1.5 shadow-xl cursor-pointer arcade-btn-3d"
            >
              <span>Hiệp tiếp theo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {toastError && (
            <div className="absolute bottom-1.5 z-30 px-3 py-1 rounded-full bg-rose-600/95 text-white text-xs font-extrabold shadow-lg">
              ⚠️ {toastError}
            </div>
          )}

          {floatingReactions.map((r) => (
            <div
              key={r.id}
              style={{ left: `${r.leftPct}%` }}
              className="pointer-events-none absolute bottom-6 z-30 flex flex-col items-center animate-bounce"
            >
              <span className="text-2xl">{r.emoji}</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-950/75 text-[9px] font-bold">
                {r.playerName}
              </span>
            </div>
          ))}
        </div>

        {/* Bottom 3-Card Tactical Hand Dock */}
        {me && (
          <div
            data-ui-slot="hand"
            data-ui-label="Bài Trên Tay"
            className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-1.5 [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-2 rounded-2xl bg-slate-950/55 border border-white/15 backdrop-blur-md"
          >
            {/* Left My Stats */}
            <div className="flex flex-col gap-0.5 min-w-[96px] sm:min-w-[130px] leading-tight">
              <div className="text-[11px] font-black text-amber-200 flex items-center gap-1 flex-wrap">
                <span>{getAvatarById(me.avatarId).emoji}</span>
                <span className="truncate max-w-[90px]">{me.name}</span>
                {winStreak >= 2 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 text-white text-[9px] font-black whitespace-nowrap anim-tile-pop">
                    🔥 Chuỗi ×{winStreak}
                  </span>
                )}
              </div>
              <div className="text-[10px] font-bold text-white/85">
                🏆 Thắng: <span className="text-amber-300">{me.roundWins}/{state.settings.targetWins}</span>
              </div>
              <div className="text-[10px] font-bold text-rose-200/80">
                📚 Rút: {me.drawPile.length} · 🏅 Thu: {me.wonPile.length}
              </div>
            </div>

            {/* Center 3-Card Tactical Hand */}
            <div className="flex items-end justify-center gap-2 sm:gap-3 pt-1">
              {me.hand.length > 0 ? (
                me.hand.map((cid) => {
                  const isPicked = pickedCardId === cid;
                  return (
                    <PlayingCardV3
                      key={cid}
                      rank={CARDWAR_RANK_LABELS[getCardWarRank(cid)]}
                      suit={CARDWAR_SUIT_SYMBOLS[getCardWarSuit(cid)]}
                      size="sm"
                      selected={isPicked}
                      disabled={!canPickNow}
                      onClick={() => {
                        if (!canPickNow) return;
                        if (isPicked) {
                          void handleDeploy(cid);
                        } else {
                          setPickedCardId(cid);
                        }
                      }}
                    />
                  );
                })
              ) : (
                <span className="text-xs font-bold text-white/60 px-3 py-2">
                  Không còn bài trên tay
                </span>
              )}
            </div>

            {/* Right Deploy CTA */}
            <div className="flex flex-col items-end gap-1 min-w-[96px] sm:min-w-[135px]">
              <button
                type="button"
                disabled={!canPickNow || pickedCardId === null || busy}
                onClick={() => void handleDeploy()}
                className="h-8 [@media(min-height:520px)]:h-9 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 disabled:opacity-40 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-lg cursor-pointer disabled:cursor-not-allowed arcade-btn-3d"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>{isWar ? 'Quyết chiến!' : 'Xuất trận!'}</span>
              </button>
              <div className="hidden sm:flex items-center gap-1">
                {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => void onSendReaction(emoji)}
                    className="w-5 h-5 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-xs cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Centered Game Over Modal */}
      {isGameOver && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-3 pb-16">
          <div className="w-full max-w-md rounded-2xl glass-panel-dark bg-slate-950/92 border border-amber-300/45 p-4 text-white shadow-2xl">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Trophy className="w-6 h-6 text-amber-300" />
              <h2 className="text-base font-black text-amber-200">
                {state.isDraw
                  ? '🤝 Trận Chiến Trận Hòa!'
                  : `👑 ${state.players.find((p) => p.id === state.winnerId)?.name ?? 'Chiến thắng'} vô địch!`}
              </h2>
            </div>
            <div className="space-y-1.5 mb-3">
              {[...state.players]
                .sort((a, b) => b.roundWins - a.roundWins || getCardWarTotalCards(b) - getCardWarTotalCards(a))
                .map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-xs ${
                      p.id === state.winnerId
                        ? 'bg-amber-400/20 border-amber-300/60'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <span className="font-bold">
                      {getAvatarById(p.avatarId).emoji} {p.name}
                    </span>
                    <span className="font-extrabold text-amber-200">
                      🏆 {p.roundWins} hiệp · 🃏 {getCardWarTotalCards(p)} lá · ★ {state.scores[p.id] ?? 0}
                    </span>
                  </div>
                ))}
            </div>
            <div className="flex items-center justify-end gap-2 flex-wrap">
              {isHost && (
                <button
                  type="button"
                  onClick={() => void onBackToLobby()}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Sảnh</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleResetGame()}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại</span>
              </button>
              <button
                type="button"
                onClick={() => void handleNextMatch()}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white text-xs font-black shadow-lg cursor-pointer arcade-btn-3d"
              >
                Trận mới!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3">
          <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-rose-400/35 p-4 text-white">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-black text-amber-200">⚔️ Luật Chiến Trận Bài 3 Làn</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-200 list-disc pl-4 leading-relaxed">
              <li>Bộ bài 52 lá chia đều cho các người chơi. Mỗi người luôn cầm <strong>3 lá bài chiến thuật</strong> trên tay.</li>
              <li>Mỗi hiệp, mọi người bí mật chọn 1 lá xuất trận cùng lúc (2 yếu nhất → A mạnh nhất). Ai có lá cao nhất thắng hiệp và thu toàn bộ bài trên bàn!</li>
              <li><strong>⚔️ CHIẾN TRANH (WAR):</strong> Khi có 2+ người hòa điểm cao nhất, mỗi người úp thêm 2 lá bài cược rồi chọn lá tiếp theo để quyết chiến — người thắng gom SẠCH cả kho!</li>
              <li>Ai đạt {state.settings.targetWins} hiệp thắng trước (hoặc thắng nhiều hiệp nhất sau {state.settings.maxRounds} hiệp / đối thủ hết bài) sẽ vô địch!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat Drawer */}
      {showChat && (
        <div className="fixed inset-y-0 right-0 z-40 w-72 max-w-[84vw] bg-slate-950/92 backdrop-blur-xl border-l border-white/15 flex flex-col p-3 shadow-2xl">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-xs font-black text-amber-200">💬 Trò chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 py-2">
            {snapshot.chat.map((msg) => (
              <div
                key={msg.id}
                className={`px-2.5 py-1.5 rounded-xl text-xs ${
                  msg.senderId === myPlayerId ? 'bg-rose-500/25 ml-4' : 'bg-white/10 mr-4'
                }`}
              >
                <div className="text-[10px] font-bold text-amber-200">{msg.senderName}</div>
                <div className="break-words">{msg.text}</div>
              </div>
            ))}
          </div>
          <form onSubmit={(e) => void handleSendChatSubmit(e)} className="flex gap-1.5 pt-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn tin..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="w-8 h-8 rounded-xl bg-rose-500 hover:bg-rose-400 flex items-center justify-center cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
