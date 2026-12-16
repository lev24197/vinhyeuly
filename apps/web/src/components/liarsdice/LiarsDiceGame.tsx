import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  LIARS_DICE_BID_FACES,
  computeLiarsDiceRecommendation,
  getMinimumNextLiarsBid,
  isValidLiarsBid,
  type LiarsDiceAction,
  type LiarsDiceFace,
  type LiarsDiceState,
} from '../../../../../packages/shared/src/games/liarsdice/index';
import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Home,
  Lightbulb,
  Lock,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface LiarsDiceGameProps {
  snapshot?: RoomSnapshot;
  state: LiarsDiceState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: LiarsDiceAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

const PIP_LAYOUTS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function PipDie({
  value,
  highlight = false,
  hidden = false,
  size = 'md',
}: {
  value: number;
  highlight?: boolean;
  hidden?: boolean;
  size?: 'sm' | 'md';
}) {
  const dim =
    size === 'sm'
      ? 'w-7 h-7 sm:w-8 sm:h-8 p-1'
      : 'w-8 h-8 sm:w-10 sm:h-10 [@media(max-height:460px)]:w-8 [@media(max-height:460px)]:h-8 p-1.5';

  if (hidden) {
    return (
      <div
        className={[
          dim,
          'rounded-lg bg-gradient-to-br from-amber-800 via-stone-800 to-stone-950 border-2 border-amber-500/60 flex items-center justify-center text-amber-300 font-black text-xs shadow-inner select-none shrink-0',
        ].join(' ')}
        aria-hidden="true"
      >
        ?
      </div>
    );
  }

  const isWild = value === 1;
  const pips = PIP_LAYOUTS[value] ?? PIP_LAYOUTS[1];

  return (
    <div
      className={[
        dim,
        'relative rounded-lg border-2 flex items-center justify-center shadow-sm select-none shrink-0 transition-transform',
        isWild
          ? 'bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-200 border-amber-400'
          : 'bg-gradient-to-br from-white via-stone-50 to-stone-200 border-stone-300',
        highlight ? 'ring-2 ring-amber-400 scale-105 border-amber-400' : '',
      ].join(' ')}
      title={isWild ? 'Mặt 1 — Sao Đa Năng (Wild)' : `Mặt ${value}`}
    >
      {isWild ? (
        <span className="text-amber-600 font-black text-base sm:text-lg leading-none">★</span>
      ) : (
        <div className="w-full h-full grid grid-cols-3 grid-rows-3 gap-[1.5px] place-items-center">
          {Array.from({ length: 9 }).map((_, idx) => (
            <span
              key={idx}
              className={[
                'w-1.5 h-1.5 rounded-full',
                pips.includes(idx)
                  ? value === 6 || value === 4
                    ? 'bg-rose-700'
                    : 'bg-slate-900'
                  : 'bg-transparent',
              ].join(' ')}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function LiarsDiceGame({
  snapshot,
  state,
  myPlayerId,
  mode = 'p2p',
  soundEnabled = true,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: LiarsDiceGameProps) {
  const [bidQty, setBidQty] = useState<number>(2);
  const [bidFace, setBidFace] = useState<LiarsDiceFace>(5);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const prevPhaseRef = useRef(state.phase);
  const prevBidKeyRef = useRef('');

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;
  const activePlayer = state.players[state.currentTurnIndex] ?? state.players[0];

  const myPlayer = useMemo(() => {
    if (isLocalHotseat && state.phase === 'bidding') {
      return activePlayer;
    }
    return state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
  }, [isLocalHotseat, state.phase, activePlayer, state.players, myPlayerId]);

  const opponents = useMemo(
    () => state.players.filter((p) => p.id !== myPlayer?.id),
    [state.players, myPlayer]
  );

  const canActInBidding =
    state.phase === 'bidding' &&
    Boolean(activePlayer) &&
    !activePlayer.isBot &&
    (isLocalHotseat || activePlayer.id === myPlayerId);

  const minNextBid = useMemo(
    () => getMinimumNextLiarsBid(state.currentBid, state.totalDiceOnTable),
    [state.currentBid, state.totalDiceOnTable]
  );

  // Auto-snap selected bid inputs to a valid legal bid whenever table bid or round changes
  const bidSyncKey = `${state.roundNumber}_${state.currentBid?.quantity ?? 0}_${state.currentBid?.face ?? 0}_${state.totalDiceOnTable}`;
  useEffect(() => {
    if (prevBidKeyRef.current !== bidSyncKey) {
      prevBidKeyRef.current = bidSyncKey;
      setHintToast(null);
      if (minNextBid) {
        setBidQty(minNextBid.quantity);
        setBidFace(minNextBid.face);
      } else if (state.currentBid) {
        setBidQty(state.currentBid.quantity);
        setBidFace(state.currentBid.face);
      }
    }
  }, [bidSyncKey, minNextBid, state.currentBid]);

  // Audio & celebration reactions on Reveal / Game Over
  useEffect(() => {
    if (state.phase === 'reveal' && prevPhaseRef.current === 'bidding') {
      const rev = state.lastReveal;
      if (rev) {
        const myLost = rev.loserId === myPlayer?.id;
        if (myLost) {
          soundManager.playAlert();
          triggerHaptic('medium');
        } else {
          soundManager.playCorrect();
          triggerHaptic('success');
          confetti({
            particleCount: 46,
            spread: 68,
            origin: { y: 0.56 },
            colors: ['#FBBF24', '#EF4444', '#10B981', '#F59E0B'],
          });
        }
      }
    } else if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      triggerHaptic('success');
      confetti({
        particleCount: 95,
        spread: 84,
        origin: { y: 0.55 },
        colors: ['#FBBF24', '#EF4444', '#10B981', '#38BDF8'],
      });
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.lastReveal, myPlayer?.id]);

  useEffect(() => {
    if (!errorToast) return;
    const t = window.setTimeout(() => setErrorToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [errorToast]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const dispatchAction = useCallback(
    async (action: LiarsDiceAction) => {
      const res = await onAction(action);
      if (res && !res.ok && res.error) {
        setErrorToast(res.error);
      }
    },
    [onAction]
  );

  const canPlaceCurrentBid =
    canActInBidding &&
    isValidLiarsBid(bidQty, bidFace, state.currentBid, state.totalDiceOnTable);

  const handleAdjustQty = useCallback(
    (delta: number) => {
      const minQty = state.currentBid ? state.currentBid.quantity : 1;
      const maxQty = Math.max(1, state.totalDiceOnTable);
      const nextQty = Math.max(minQty, Math.min(maxQty, bidQty + delta));
      setBidQty(nextQty);
      if (state.currentBid && nextQty === state.currentBid.quantity && bidFace <= state.currentBid.face) {
        const bumped = Math.min(6, state.currentBid.face + 1) as LiarsDiceFace;
        if (bumped > state.currentBid.face) {
          setBidFace(bumped);
        } else if (nextQty < maxQty) {
          setBidQty(nextQty + 1);
          setBidFace(2);
        }
      }
    },
    [state.currentBid, state.totalDiceOnTable, bidQty, bidFace]
  );

  const handleSelectFace = useCallback(
    (face: LiarsDiceFace) => {
      setBidFace(face);
      if (state.currentBid) {
        if (bidQty === state.currentBid.quantity && face <= state.currentBid.face) {
          setBidQty(Math.min(state.totalDiceOnTable, state.currentBid.quantity + 1));
        } else if (bidQty < state.currentBid.quantity) {
          setBidQty(
            face > state.currentBid.face
              ? state.currentBid.quantity
              : Math.min(state.totalDiceOnTable, state.currentBid.quantity + 1)
          );
        }
      }
    },
    [state.currentBid, state.totalDiceOnTable, bidQty]
  );

  const handlePlaceBid = useCallback(() => {
    if (!canPlaceCurrentBid || !activePlayer) return;
    soundManager.playStone();
    triggerHaptic('light');
    setHintToast(null);
    void dispatchAction({
      type: 'PLACE_BID',
      playerId: activePlayer.id,
      quantity: bidQty,
      face: bidFace,
    });
  }, [canPlaceCurrentBid, activePlayer, bidQty, bidFace, dispatchAction]);

  const handleCallLiar = useCallback(() => {
    if (!canActInBidding || !activePlayer || !state.currentBid) return;
    soundManager.playCardDeal();
    triggerHaptic('medium');
    setHintToast(null);
    void dispatchAction({
      type: 'CALL_LIAR',
      playerId: activePlayer.id,
    });
  }, [canActInBidding, activePlayer, state.currentBid, dispatchAction]);

  const handleRequestHint = useCallback(() => {
    if (!canActInBidding || !activePlayer) return;
    const rec = computeLiarsDiceRecommendation(state, activePlayer.id);
    if (!rec) return;
    soundManager.playCard();
    if (rec.action.type === 'PLACE_BID') {
      setBidQty(rec.action.quantity);
      setBidFace(rec.action.face);
    }
    setHintToast(`💡 ${rec.reason}`);
  }, [canActInBidding, activePlayer, state]);

  const handleNextRound = useCallback(() => {
    if (state.phase !== 'reveal') return;
    soundManager.playCardDeal();
    setHintToast(null);
    void dispatchAction({
      type: 'NEXT_ROUND',
      playerId: activePlayer?.id ?? myPlayerId,
    });
  }, [state.phase, activePlayer, myPlayerId, dispatchAction]);

  const handleRematch = useCallback(() => {
    soundManager.playCard();
    setHintToast(null);
    void dispatchAction({
      type: 'REMATCH',
      playerId: activePlayer?.id ?? myPlayerId,
    });
  }, [activePlayer, myPlayerId, dispatchAction]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showChat || showRules) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (state.phase === 'reveal' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showChat, showRules, state.phase, handleNextRound]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen restrictions on mobile browsers
    }
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    setChatInput('');
    await onSendChat(trimmed);
  };

  const revealFace = state.lastReveal?.bid.face ?? null;
  const isRevealedTable = state.phase === 'reveal' || state.phase === 'game_over';
  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId) ?? null
    : null;
  const chatMessages = snapshot?.chat ?? [];

  return (
    <GameChromeV3
      preset="wood_royal"
      celebrate={state.phase === 'game_over'}
      leftSlot={
        <>
          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              title="Rời phòng"
              aria-label="Rời phòng"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-amber-100 truncate">
            <span aria-hidden="true">🎲</span>
            <span className="hidden min-[480px]:inline">Xúc Xắc Nói Dối</span>
            <span className="min-[480px]:hidden">Nói Dối</span>
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/30 text-amber-100 border border-amber-300/45 shrink-0">
            Vòng {state.roundNumber}
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          {state.phase === 'bidding' && activePlayer ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[10px] font-black shadow-xs truncate">
              <span>{getAvatarById(activePlayer.avatarId).emoji}</span>
              <span className="truncate">Lượt {activePlayer.name}</span>
            </span>
          ) : state.phase === 'reveal' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black shrink-0">
              <span>🚨 Đã Mở Cốc!</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/30 border border-amber-300 text-amber-100 text-[10px] font-black shrink-0">
              <Trophy className="w-3 h-3" />
              <span>Kết thúc</span>
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-amber-100 text-[10px] font-bold shrink-0">
            <span>🎲 {state.totalDiceOnTable} viên</span>
          </span>
        </div>
      }
      rightSlot={
        <>
          {onSendChat && (
            <button
              type="button"
              onClick={() => setShowChat((v) => !v)}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              title="Trò chuyện"
              aria-label="Trò chuyện"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            title="Luật chơi"
            aria-label="Luật chơi"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              aria-label="Âm thanh"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="hidden sm:flex h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 items-center justify-center transition-colors cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label="Toàn màn hình"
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
      <div className="flex-1 min-h-0 w-full flex flex-row gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 [@media(max-height:460px)]:p-1.5 [@media(max-height:460px)]:gap-1.5 overflow-hidden">
        {/* LEFT COLUMN: TAVERN DICE TABLE + BID CONTROLS */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          <section
            data-ui-slot="board"
            className="flex-1 min-h-0 flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 overflow-hidden"
          >
            {/* TOP: OPPONENT LEATHER CUP (HIDDEN IN BIDDING, LIFTED ON REVEAL!) */}
            <div className="shrink-0 rounded-2xl bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 border-2 border-amber-500/55 px-2.5 py-1.5 sm:px-3.5 flex items-center justify-between gap-2 shadow-sm overflow-hidden">
              {opponents.map((opp) => {
                const avatar = getAvatarById(opp.avatarId);
                const oppDice = isRevealedTable
                  ? state.lastReveal?.diceByPlayerId[opp.id] ?? opp.dice
                  : opp.dice;
                return (
                  <div
                    key={opp.id}
                    className="flex-1 min-w-0 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-lg leading-none shrink-0">{avatar.emoji}</span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-xs font-black text-amber-100 truncate">
                          {opp.name}
                        </div>
                        <div className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300/90">
                          {!isRevealedTable && <Lock className="w-2.5 h-2.5" />}
                          <span>
                            {isRevealedTable
                              ? `Mở cốc (${oppDice.length} viên)`
                              : `${opp.diceCount} viên bí mật`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {oppDice.map((d, i) => {
                        const isMatch =
                          isRevealedTable && revealFace !== null && (d === revealFace || d === 1);
                        return (
                          <PipDie
                            key={i}
                            value={d}
                            hidden={!isRevealedTable}
                            highlight={isMatch}
                            size="sm"
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* CENTER: VELVET BID PLAQUE / REVEAL VERDICT / GAME OVER */}
            <div className="relative flex-1 min-h-0 rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-950 border-2 border-amber-400/75 px-3 py-1.5 sm:p-4 flex flex-col items-center justify-center gap-1 text-center shadow-md overflow-hidden">
              {state.phase === 'bidding' && (
                <>
                  {state.currentBid ? (
                    <>
                      <span className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-amber-300">
                        📢 {state.currentBid.playerName} đang khai giá
                      </span>
                      <div
                        data-current-bid={`${state.currentBid.quantity}x${state.currentBid.face}`}
                        className="inline-flex items-center gap-2 sm:gap-3 px-3.5 py-1.5 rounded-2xl bg-black/35 border border-amber-300/50 shadow-inner"
                      >
                        <span className="text-base sm:text-2xl font-black text-white">
                          Ít nhất{' '}
                          <span className="text-amber-300 text-xl sm:text-3xl">
                            {state.currentBid.quantity}
                          </span>{' '}
                          viên mặt
                        </span>
                        <PipDie value={state.currentBid.face} highlight size="sm" />
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="text-xs sm:text-base font-black text-amber-200">
                        🎲 Vòng {state.roundNumber} — Chưa ai khai giá!
                      </span>
                      <span className="text-[11px] sm:text-xs font-bold text-emerald-100/90">
                        Chọn Số lượng &amp; Mặt (2–6) bên dưới rồi bấm Khai Giá để mở màn!
                      </span>
                    </>
                  )}

                  {hintToast && (
                    <div className="mt-0.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] sm:text-xs font-black max-w-full truncate shadow-sm">
                      {hintToast}
                    </div>
                  )}
                </>
              )}

              {state.phase === 'reveal' && state.lastReveal && (
                <>
                  <span
                    className={[
                      'px-3 py-0.5 rounded-full text-xs sm:text-sm font-black shadow-sm',
                      state.lastReveal.liarCaught
                        ? 'bg-rose-500 text-white'
                        : 'bg-emerald-500 text-white',
                    ].join(' ')}
                  >
                    {state.lastReveal.liarCaught
                      ? '🚨 BẮT QUẢ TANG NÓI DỐI!'
                      : '✅ KHAI THẬT 100%!'}
                  </span>
                  <div className="text-sm sm:text-lg font-black text-white leading-snug">
                    Tổng trên bàn có{' '}
                    <span className="text-amber-300">{state.lastReveal.actualCount} viên</span> mặt{' '}
                    {state.lastReveal.bid.face}
                    {state.lastReveal.wildCount > 0
                      ? ` (gồm ${state.lastReveal.wildCount}★ Đa Năng)`
                      : ''}{' '}
                    vs khai {state.lastReveal.bid.quantity}!
                  </div>
                  <div className="text-[11px] sm:text-xs font-bold text-amber-200">
                    💥 {state.lastReveal.loserName} mất 1 viên xúc xắc!
                  </div>
                </>
              )}

              {state.phase === 'game_over' && (
                <>
                  <div className="inline-flex items-center gap-2">
                    <span className="text-2xl sm:text-3xl">
                      {winnerPlayer ? getAvatarById(winnerPlayer.avatarId).emoji : '🏆'}
                    </span>
                    <h2 className="text-base sm:text-2xl font-black text-amber-200">
                      {winnerPlayer
                        ? `${winnerPlayer.name} vô địch bàn xúc xắc!`
                        : 'Ván đấu kết thúc!'}
                    </h2>
                  </div>
                  {state.lastReveal && (
                    <div className="text-[11px] sm:text-xs font-bold text-emerald-100">
                      Vòng cuối: có {state.lastReveal.actualCount} viên mặt{' '}
                      {state.lastReveal.bid.face} (khai {state.lastReveal.bid.quantity}) —{' '}
                      {state.lastReveal.loserName} hết sạch xúc xắc!
                    </div>
                  )}
                </>
              )}
            </div>

            {/* BOTTOM: OWN SECRET DICE TRAY */}
            {myPlayer && (
              <div className="shrink-0 rounded-2xl bg-white/95 border-2 border-amber-300 px-2.5 py-1.5 sm:px-3.5 flex items-center justify-between gap-2 shadow-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-base sm:text-lg leading-none shrink-0">
                    {getAvatarById(myPlayer.avatarId).emoji}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-black text-slate-900 truncate">
                      Cốc của {myPlayer.name}
                    </div>
                    <div className="text-[10px] font-extrabold text-amber-700">
                      ★ Mặt 1 = Đa Năng
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(isRevealedTable
                    ? state.lastReveal?.diceByPlayerId[myPlayer.id] ?? myPlayer.dice
                    : myPlayer.dice
                  ).map((d, i) => {
                    const isMatch =
                      isRevealedTable && revealFace !== null && (d === revealFace || d === 1);
                    return <PipDie key={i} value={d} highlight={isMatch} size="md" />;
                  })}
                </div>
              </div>
            )}
          </section>

          {/* BOTTOM CONTROLS BAR (NON-NESTED SIBLING OF BOARD) */}
          <div
            data-ui-slot="controls"
            className="shrink-0 rounded-xl bg-white/95 border-2 border-amber-400/90 px-1.5 min-[740px]:px-3 py-1.5 flex items-center justify-between gap-1 min-[740px]:gap-1.5 shadow-xs"
          >
            {state.phase === 'bidding' && (
              <>
                {/* COMPACT QUANTITY STEPPER + FACE 2..6 SELECTOR */}
                <div className="flex items-center gap-1 min-[740px]:gap-1.5 shrink-0">
                  <div className="inline-flex items-center rounded-lg bg-slate-100 border border-slate-300 p-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={!canActInBidding || bidQty <= (state.currentBid?.quantity ?? 1)}
                      onClick={() => handleAdjustQty(-1)}
                      className="w-5 h-6 min-[740px]:w-6 rounded-md bg-white hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-800 cursor-pointer"
                      aria-label="Giảm số lượng"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span
                      data-bid-qty={bidQty}
                      className="w-5 min-[740px]:w-6 text-center font-black text-xs text-slate-900"
                    >
                      {bidQty}
                    </span>
                    <button
                      type="button"
                      disabled={!canActInBidding || bidQty >= state.totalDiceOnTable}
                      onClick={() => handleAdjustQty(1)}
                      className="w-5 h-6 min-[740px]:w-6 rounded-md bg-white hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-800 cursor-pointer"
                      aria-label="Tăng số lượng"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="inline-flex items-center gap-0.5 shrink-0">
                    {LIARS_DICE_BID_FACES.map((face) => {
                      const active = bidFace === face;
                      return (
                        <button
                          key={face}
                          type="button"
                          data-bid-face={face}
                          disabled={!canActInBidding}
                          onClick={() => handleSelectFace(face)}
                          className={[
                            'w-6 h-7 min-[740px]:w-7 rounded-lg font-black text-xs border transition-colors cursor-pointer',
                            active
                              ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                              : 'bg-slate-50 hover:bg-amber-50 text-slate-800 border-slate-300',
                          ].join(' ')}
                        >
                          {face}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* HINT, BID & CALL LIAR CTAS */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={!canActInBidding}
                    onClick={handleRequestHint}
                    className={[
                      'inline-flex items-center justify-center px-1.5 min-[740px]:px-2 py-1.5 rounded-lg text-xs font-extrabold border transition-colors',
                      canActInBidding
                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title="Gợi ý xác suất"
                    aria-label="Gợi ý xác suất"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canPlaceCurrentBid}
                    onClick={handlePlaceBid}
                    className={[
                      'inline-flex items-center gap-0.5 px-2 min-[740px]:px-3 py-1.5 rounded-xl font-black text-[11px] min-[740px]:text-xs transition-all shrink-0 whitespace-nowrap',
                      canPlaceCurrentBid
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-xs cursor-pointer active:scale-95'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed',
                    ].join(' ')}
                  >
                    <span>
                      📢 <span className="hidden min-[740px]:inline">Khai </span>
                      {bidQty}×[{bidFace}]
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!canActInBidding || !state.currentBid}
                    onClick={handleCallLiar}
                    className={[
                      'inline-flex items-center gap-0.5 px-2 min-[740px]:px-3 py-1.5 rounded-xl font-black text-[11px] min-[740px]:text-xs transition-all shrink-0 whitespace-nowrap',
                      canActInBidding && state.currentBid
                        ? 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white shadow-xs cursor-pointer active:scale-95'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed',
                    ].join(' ')}
                  >
                    <span>
                      🚨 Lật<span className="hidden min-[740px]:inline"> Tẩy</span>!
                    </span>
                  </button>
                </div>
              </>
            )}

            {state.phase === 'reveal' && (
              <>
                <span className="text-[11px] sm:text-xs font-bold text-slate-600 truncate">
                  Đã kiểm chứng toàn bộ cốc — sẵn sàng lắc vòng tiếp theo!
                </span>
                <button
                  type="button"
                  onClick={handleNextRound}
                  className="inline-flex items-center gap-1 px-3.5 sm:px-5 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-600 hover:to-rose-700 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95 shrink-0"
                >
                  <span>🎲 Lắc Vòng Mới</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {state.phase === 'game_over' && (
              <>
                <div>
                  {onBackToLobby && isHost && (
                    <button
                      type="button"
                      onClick={() => void onBackToLobby()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs sm:text-sm cursor-pointer"
                    >
                      <Home className="w-3.5 h-3.5" />
                      <span>Sảnh chờ</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleRematch}
                  className="inline-flex items-center gap-1.5 px-4 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-600 hover:to-rose-700 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Chơi lại ván mới</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COMPACT SIDEBAR: CERTIFIED ZERO-CLIP BUDGET AT 667x375 & 844x390 */}
        <aside className="w-[164px] min-[740px]:w-[200px] lg:w-[254px] shrink-0 h-full flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          {/* TABLE TOTAL & WILD RULE (~48px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-amber-300/90 px-2 py-1.5 shadow-xs">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-extrabold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                <span>Trên bàn</span>
              </span>
              <span className="text-xs font-black text-emerald-700">
                🎲 {state.totalDiceOnTable} viên
              </span>
            </div>
            <div className="mt-0.5 text-[10px] font-bold text-amber-700">
              ★ Mặt 1 tính cho mọi mặt 2–6!
            </div>
          </div>

          {/* RECENT BID TRAIL (~48px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-amber-300/90 px-2 py-1.5 shadow-xs">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 mb-0.5">
              Diễn biến khai giá
            </div>
            {state.bidHistory.length === 0 ? (
              <div className="text-[10px] font-bold text-slate-400 truncate">
                Chưa có lượt khai giá nào
              </div>
            ) : (
              <div className="flex flex-wrap gap-1">
                {state.bidHistory.slice(-3).map((b, idx) => (
                  <span
                    key={idx}
                    className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[9px] font-black text-amber-900"
                  >
                    {b.quantity}×[{b.face}]
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* PLAYERS ROSTER — GUARANTEED BOTH PLAYERS 100% VISIBLE AT 667x375 & 844x390 */}
          <div className="flex-1 min-h-0 rounded-xl bg-white/95 border border-amber-300/90 p-1.5 shadow-xs flex flex-col gap-1 overflow-y-auto">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 shrink-0 flex items-center justify-between">
              <span>Người chơi ({state.players.length})</span>
              <Trophy className="w-3 h-3 text-amber-500" />
            </div>
            {state.players.map((player, idx) => {
              const avatar = getAvatarById(player.avatarId);
              const isTurn = state.phase === 'bidding' && idx === state.currentTurnIndex;
              return (
                <div
                  key={player.id}
                  className={[
                    'rounded-lg px-1.5 py-1 border flex items-center justify-between gap-1 shrink-0',
                    isTurn
                      ? 'bg-amber-50 border-amber-400 shadow-xs'
                      : player.eliminated
                        ? 'bg-slate-100 border-slate-200 opacity-60'
                        : 'bg-slate-50/90 border-slate-200/80',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm sm:text-base leading-none shrink-0">
                      {avatar.emoji}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-[10px] sm:text-[11px] font-black text-slate-900 truncate">
                        {player.name}
                      </div>
                      <div className="text-[10px] font-black text-amber-600 tracking-widest">
                        {player.diceCount > 0 ? '●'.repeat(player.diceCount) : 'Hết viên'}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {isTurn ? (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black">
                        Lượt
                      </span>
                    ) : (
                      <span className="text-[10px] font-black text-slate-500">
                        {player.diceCount}🎲
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* QUICK EMOJI REACTIONS (~30px) */}
          {onSendReaction && (
            <div className="shrink-0 rounded-xl bg-white/95 border border-amber-300/90 p-0.5 flex items-center justify-between gap-0.5 shadow-xs">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="flex-1 py-0.5 rounded-lg hover:bg-amber-50 text-sm transition-transform active:scale-125 cursor-pointer"
                  aria-label={`Thả biểu cảm ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* TOAST NOTIFICATION */}
      {errorToast && (
        <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-lg">
          {errorToast}
        </div>
      )}

      {/* RULES MODAL (ZERO BACKDROP-BLUR) */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-white border-2 border-amber-300 p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-1.5">
                <span>🎲</span>
                <span>Luật chơi Xúc Xắc Nói Dối (Perudo)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 font-medium list-disc pl-5">
              <li>Mỗi người có <strong>4 viên xúc xắc bí mật</strong> giấu trong cốc da.</li>
              <li>
                <strong>★ Mặt 1 là Sao Đa Năng (Wild)</strong> — được tính thay cho bất kỳ mặt 2–6
                nào khi mở cốc!
              </li>
              <li>
                Đến lượt, bạn chọn <strong>📢 Khai Giá cao hơn</strong> (tăng số lượng viên hoặc giữ
                số lượng và tăng mặt) HOẶC bấm <strong>🚨 Lật Tẩy!</strong> nếu nghi đối thủ chém
                gió!
              </li>
              <li>
                Mở toàn bộ cốc: nếu số viên khớp trên bàn <strong>&lt; giá khai</strong>, người khai
                mất 1 viên; nếu <strong>&gt;= giá khai</strong>, người lật tẩy mất 1 viên!
              </li>
              <li>Người trụ vững cuối cùng còn xúc xắc sẽ giành chiến thắng!</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 text-white font-black text-sm cursor-pointer"
            >
              Sẵn sàng đấu trí cân não!
            </button>
          </div>
        </div>
      )}

      {/* CHAT DRAWER MODAL (ZERO BACKDROP-BLUR) */}
      {showChat && onSendChat && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-md h-[70dvh] max-h-[380px] rounded-2xl bg-white border-2 border-amber-300 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
              <span className="font-black text-sm text-slate-900">💬 Trò chuyện bàn xúc xắc</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="p-1 rounded-lg hover:bg-amber-100 text-slate-600 cursor-pointer"
                aria-label="Đóng trò chuyện"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {chatMessages.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-6">
                  Chưa có tin nhắn nào — tung hỏa mù đánh lạc hướng đối phương đi nào!
                </div>
              ) : (
                chatMessages.slice(-30).map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-black text-amber-700">{msg.senderName}: </span>
                    <span className="text-slate-800">{msg.text}</span>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => void handleSendChatSubmit(e)}
              className="p-2 border-t border-slate-200 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn gì đó cho người thương..."
                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                className="p-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white cursor-pointer"
                aria-label="Gửi tin nhắn"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
