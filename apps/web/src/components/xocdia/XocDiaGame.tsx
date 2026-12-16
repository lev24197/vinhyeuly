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
  XOCDIA_CHIPS,
  XOCDIA_SPOT_META,
  sumXocDiaBets,
  type XocDiaAction,
  type XocDiaSpotId,
  type XocDiaState,
  type XocDiaToken,
} from '../../../../../packages/shared/src/games/xocdia/index';
import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Home,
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
  Zap,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface XocDiaGameProps {
  snapshot?: RoomSnapshot;
  state: XocDiaState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: XocDiaAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

const SIDE_SPOTS: readonly XocDiaSpotId[] = [
  'four_red',
  'three_red',
  'three_white',
  'four_white',
];

function TokenBead({ token, size = 'md' }: { token: XocDiaToken; size?: 'xs' | 'md' }) {
  const dim =
    size === 'xs'
      ? 'w-2.5 h-2.5 border'
      : 'w-6 h-6 sm:w-7 sm:h-7 [@media(max-height:460px)]:w-5 [@media(max-height:460px)]:h-5 border-2';
  return (
    <span
      className={[
        'inline-block rounded-full shadow-sm shrink-0',
        dim,
        token === 'red'
          ? 'bg-gradient-to-br from-red-400 via-red-600 to-red-800 border-amber-200'
          : 'bg-gradient-to-br from-white via-slate-50 to-slate-200 border-slate-400',
      ].join(' ')}
      aria-hidden="true"
    />
  );
}

export function XocDiaGame({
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
}: XocDiaGameProps) {
  const [selectedChip, setSelectedChip] = useState<number>(100);
  const [bowlShaking, setBowlShaking] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const prevPhaseRef = useRef(state.phase);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;

  // In 2P local hotseat, route bets to the first unconfirmed human player
  const activeBettor = useMemo(() => {
    if (isLocalHotseat) {
      return state.players.find((p) => !p.isBot && !p.confirmed) ?? state.players[0];
    }
    return state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
  }, [isLocalHotseat, state.players, myPlayerId]);

  const canBet = state.phase === 'betting' && Boolean(activeBettor) && !activeBettor.confirmed;
  const myCurrentStaked = activeBettor ? sumXocDiaBets(activeBettor.bets) : 0;
  const myHasLastBets = activeBettor ? sumXocDiaBets(activeBettor.lastBets) > 0 : false;
  const winningSpotSet = useMemo(
    () => new Set(state.lastWinningSpots),
    [state.lastWinningSpots]
  );

  // Trigger bowl reveal celebration & audio
  useEffect(() => {
    if (state.phase === 'result' && prevPhaseRef.current === 'betting') {
      setBowlShaking(false);
      const myPlayer = state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
      if (myPlayer && myPlayer.lastNetDelta > 0) {
        soundManager.playCorrect();
        triggerHaptic('success');
        confetti({
          particleCount: myPlayer.lastNetDelta >= 400 ? 85 : 42,
          spread: 68,
          origin: { y: 0.56 },
          colors: ['#EF4444', '#FBBF24', '#F59E0B', '#FEF3C7'],
        });
      } else {
        soundManager.playCard();
        triggerHaptic('light');
      }
    } else if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      triggerHaptic('success');
      confetti({
        particleCount: 95,
        spread: 84,
        origin: { y: 0.55 },
        colors: ['#EF4444', '#FBBF24', '#F59E0B', '#EC4899'],
      });
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.players, myPlayerId]);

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
    async (action: XocDiaAction) => {
      const res = await onAction(action);
      if (res && !res.ok && res.error) {
        setErrorToast(res.error);
      }
    },
    [onAction]
  );

  const handlePlaceBet = useCallback(
    (spot: XocDiaSpotId) => {
      if (!canBet || !activeBettor) return;
      const amt = Math.min(selectedChip, activeBettor.balance);
      if (amt <= 0) {
        setErrorToast('Đã hết Xu khả dụng! Bấm Mở Bát hoặc Xóa cược nhé!');
        return;
      }
      soundManager.playStone();
      triggerHaptic('light');
      void dispatchAction({
        type: 'PLACE_BET',
        playerId: activeBettor.id,
        spot,
        amount: amt,
      });
    },
    [canBet, activeBettor, selectedChip, dispatchAction]
  );

  const handleRebetLast = useCallback(() => {
    if (!canBet || !activeBettor) return;
    soundManager.playCard();
    void dispatchAction({
      type: 'REBET_LAST',
      playerId: activeBettor.id,
    });
  }, [canBet, activeBettor, dispatchAction]);

  const handleClearBets = useCallback(() => {
    if (!canBet || !activeBettor) return;
    soundManager.playCard();
    void dispatchAction({
      type: 'CLEAR_BETS',
      playerId: activeBettor.id,
    });
  }, [canBet, activeBettor, dispatchAction]);

  const handleConfirmAndShake = useCallback(() => {
    if (!canBet || !activeBettor) return;
    setBowlShaking(true);
    soundManager.playCardDeal();
    triggerHaptic('medium');
    window.setTimeout(() => {
      setBowlShaking(false);
    }, 360);
    void dispatchAction({
      type: 'CONFIRM_AND_SHAKE',
      playerId: activeBettor.id,
    });
  }, [canBet, activeBettor, dispatchAction]);

  const handleNextRound = useCallback(() => {
    if (state.phase !== 'result') return;
    soundManager.playCard();
    void dispatchAction({
      type: 'NEXT_ROUND',
      playerId: activeBettor?.id ?? myPlayerId,
    });
  }, [state.phase, activeBettor, myPlayerId, dispatchAction]);

  const handleRematch = useCallback(() => {
    soundManager.playCard();
    void dispatchAction({
      type: 'REMATCH',
      playerId: activeBettor?.id ?? myPlayerId,
    });
  }, [activeBettor, myPlayerId, dispatchAction]);

  // Keyboard shortcuts: Space/Enter for Open Bowl or Next Round
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showChat || showRules) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        if (state.phase === 'betting' && canBet) {
          e.preventDefault();
          handleConfirmAndShake();
        } else if (state.phase === 'result') {
          e.preventDefault();
          handleNextRound();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showChat, showRules, state.phase, canBet, handleConfirmAndShake, handleNextRound]);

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

  // Total table stake per spot across all players
  const tableStakeBySpot = useMemo(() => {
    const sums: Record<XocDiaSpotId, number> = {
      chan: 0,
      le: 0,
      four_red: 0,
      three_red: 0,
      three_white: 0,
      four_white: 0,
    };
    for (const p of state.players) {
      for (const spot of Object.keys(sums) as XocDiaSpotId[]) {
        sums[spot] += p.bets[spot] ?? 0;
      }
    }
    return sums;
  }, [state.players]);

  const myPlayerRecord =
    state.players.find((p) => p.id === (activeBettor?.id ?? myPlayerId)) ?? state.players[0];
  const chatMessages = snapshot?.chat ?? [];
  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId) ?? null
    : null;

  return (
    <GameChromeV3
      preset="wood_royal"
      celebrate={
        state.phase === 'game_over' ||
        (state.phase === 'result' && Boolean(myPlayerRecord && myPlayerRecord.lastNetDelta > 0))
      }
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
            <span aria-hidden="true">🥣</span>
            <span className="hidden min-[480px]:inline">Xóc Đĩa 4 Vị Tết</span>
            <span className="min-[480px]:hidden">Xóc Đĩa</span>
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/30 text-amber-100 border border-amber-300/45 shrink-0">
            Ván {state.currentRound}/{state.totalRounds}
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          {myPlayerRecord && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-[10px] font-black shadow-xs shrink-0">
              <span>💰 {myPlayerRecord.balance} Xu</span>
            </span>
          )}
          {state.phase === 'result' && state.lastResultLabel && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/60 text-amber-100 text-[10px] font-black truncate">
              {state.lastResultLabel}
            </span>
          )}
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
        {/* LEFT COLUMN: BOWL PLATE + 6 BETTING MATS + CHIP CONTROLS */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          <section
            data-ui-slot="board"
            className="flex-1 min-h-0 flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 overflow-hidden"
          >
            {state.phase !== 'game_over' ? (
              <>
                {/* TOP STAGE: CERAMIC PLATE, PORCELAIN BOWL / 4 TOKENS & BEAD-ROAD */}
                <div className="flex-[0.95] min-h-0 rounded-2xl bg-gradient-to-br from-red-950 via-rose-900 to-amber-950 border-2 border-amber-400/75 px-2.5 py-1.5 sm:px-4 shadow-md flex items-center justify-between gap-2 overflow-hidden">
                  {/* LEFT STATUS / VERDICT */}
                  <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                      🏮 Xóc Đĩa Khai Xuân
                    </span>
                    <div className="text-xs sm:text-sm font-black text-white leading-snug line-clamp-2">
                      {state.phase === 'result' && state.lastResultLabel
                        ? state.lastResultLabel
                        : isLocalHotseat && activeBettor
                          ? `Lượt ${activeBettor.name}: chọn cửa đặt Xu!`
                          : 'Chạm ô Chẵn / Lẻ / Tứ Tử rồi Mở Bát!'}
                    </div>
                  </div>

                  {/* CENTER ORNATE CERAMIC PLATE + BOWL / 4 TOKENS */}
                  <div className="shrink-0 flex items-center justify-center">
                    <div
                      data-xocdia-plate={state.phase}
                      className={[
                        'w-20 h-20 sm:w-26 sm:h-26 [@media(max-height:460px)]:w-20 [@media(max-height:460px)]:h-20 rounded-full bg-gradient-to-br from-amber-50 via-white to-amber-100 border-[3px] border-amber-400 shadow-lg flex items-center justify-center transition-transform duration-200',
                        bowlShaking ? 'scale-105 rotate-6' : '',
                      ].join(' ')}
                    >
                      {state.phase === 'result' && state.currentTokens ? (
                        <div className="grid grid-cols-2 gap-1.5 sm:gap-2 p-1">
                          {state.currentTokens.map((tok, idx) => (
                            <TokenBead key={idx} token={tok} size="md" />
                          ))}
                        </div>
                      ) : (
                        <div className="w-14 h-14 sm:w-18 sm:h-18 [@media(max-height:460px)]:w-14 [@media(max-height:460px)]:h-14 rounded-full bg-gradient-to-br from-red-600 via-rose-700 to-red-900 border-2 border-amber-300 shadow-md flex flex-col items-center justify-center text-amber-200">
                          <span className="text-base sm:text-lg leading-none">✦</span>
                          <span className="text-[8px] sm:text-[9px] font-black tracking-wider uppercase">
                            Mở Bát
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* RIGHT LIVE BEAD-ROAD STRIP (C / L) */}
                  <div className="w-[88px] sm:w-[112px] shrink-0 rounded-xl bg-black/30 border border-amber-300/30 p-1.5 flex flex-col gap-1">
                    <div className="text-[9px] font-black text-amber-200 flex items-center justify-between">
                      <span>Cầu C/L</span>
                      <span>{state.history.length}/{state.totalRounds}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {Array.from({ length: state.totalRounds }).map((_, i) => {
                        const rec = state.history[i];
                        return (
                          <span
                            key={i}
                            className={[
                              'w-4 h-4 sm:w-5 sm:h-5 rounded-full text-[9px] font-black flex items-center justify-center border',
                              !rec
                                ? 'bg-white/10 border-white/15 text-white/30'
                                : rec.parity === 'chan'
                                  ? 'bg-amber-100 border-amber-400 text-amber-900'
                                  : 'bg-red-600 border-amber-300 text-white',
                            ].join(' ')}
                            title={rec ? rec.label : `Ván #${i + 1}`}
                          >
                            {rec ? (rec.parity === 'chan' ? 'C' : 'L') : '·'}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* BOTTOM STAGE: 6 GOLD-BORDERED TẾT BETTING MATS */}
                <div className="flex-[1.2] min-h-0 flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 overflow-hidden">
                  {/* PRIMARY CHẴN / LẺ ROW */}
                  <div className="flex-1 min-h-0 grid grid-cols-2 gap-1.5">
                    {(['chan', 'le'] as const).map((spotId) => {
                      const meta = XOCDIA_SPOT_META[spotId];
                      const isWinner = state.phase === 'result' && winningSpotSet.has(spotId);
                      const myStake = activeBettor?.bets[spotId] ?? 0;
                      const totalStake = tableStakeBySpot[spotId];
                      return (
                        <button
                          key={spotId}
                          type="button"
                          data-xocdia-spot={spotId}
                          disabled={!canBet}
                          onClick={() => handlePlaceBet(spotId)}
                          className={[
                            'relative h-full min-h-0 rounded-2xl border-2 px-3 py-1.5 flex items-center justify-between gap-2 transition-all select-none overflow-hidden',
                            spotId === 'chan'
                              ? 'bg-gradient-to-br from-amber-50 via-white to-amber-100 text-slate-900 border-amber-400'
                              : 'bg-gradient-to-br from-red-700 via-rose-700 to-red-800 text-white border-amber-400',
                            isWinner ? 'ring-3 ring-amber-300 brightness-110 shadow-lg' : 'shadow-sm',
                            canBet ? 'cursor-pointer hover:brightness-105 active:scale-[0.98]' : 'cursor-default',
                          ].join(' ')}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={[
                                'w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-black text-xs sm:text-sm border-2 shrink-0',
                                spotId === 'chan'
                                  ? 'bg-amber-400 text-red-950 border-red-800/30'
                                  : 'bg-amber-400 text-red-950 border-white/50',
                              ].join(' ')}
                            >
                              {spotId === 'chan' ? 'C' : 'L'}
                            </span>
                            <div className="text-left min-w-0 leading-tight">
                              <div className="font-black text-sm sm:text-lg truncate">
                                {meta.label}
                              </div>
                              <div
                                className={[
                                  'text-[10px] font-extrabold',
                                  spotId === 'chan' ? 'text-amber-700' : 'text-amber-200',
                                ].join(' ')}
                              >
                                Ăn {meta.payoutLabel} · {spotId === 'chan' ? '0/2/4 Đỏ' : '1/3 Đỏ'}
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 flex flex-col items-end gap-0.5">
                            {myStake > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-400 text-red-950 text-[10px] sm:text-xs font-black shadow-xs">
                                {myStake} Xu
                              </span>
                            )}
                            {totalStake > myStake && (
                              <span
                                className={[
                                  'text-[9px] font-bold',
                                  spotId === 'chan' ? 'text-slate-500' : 'text-amber-100/80',
                                ].join(' ')}
                              >
                                Tổng {totalStake}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* HIGH-MULTIPLIER SIDE SPOTS ROW (4 ĐỎ ×12, 3 ĐỎ ×3, 3 TRẮNG ×3, 4 TRẮNG ×12) */}
                  <div className="flex-[0.95] min-h-0 grid grid-cols-4 gap-1 sm:gap-1.5">
                    {SIDE_SPOTS.map((spotId) => {
                      const meta = XOCDIA_SPOT_META[spotId];
                      const isWinner = state.phase === 'result' && winningSpotSet.has(spotId);
                      const myStake = activeBettor?.bets[spotId] ?? 0;
                      return (
                        <button
                          key={spotId}
                          type="button"
                          data-xocdia-spot={spotId}
                          disabled={!canBet}
                          onClick={() => handlePlaceBet(spotId)}
                          className={[
                            'relative h-full min-h-0 rounded-xl border-2 px-1 py-1 flex flex-col items-center justify-center gap-0.5 transition-all select-none overflow-hidden',
                            isWinner
                              ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-red-950 border-white ring-2 ring-amber-200 shadow-lg'
                              : 'bg-gradient-to-b from-red-900/95 to-red-950 text-amber-50 border-amber-400/70 shadow-xs',
                            canBet ? 'cursor-pointer hover:border-amber-300 active:scale-[0.97]' : 'cursor-default',
                          ].join(' ')}
                        >
                          <div className="flex items-center justify-center gap-0.5">
                            {meta.dots.map((tok, i) => (
                              <TokenBead key={i} token={tok} size="xs" />
                            ))}
                          </div>
                          <div className="font-black text-[10px] sm:text-xs leading-tight truncate">
                            {meta.shortLabel}{' '}
                            <span className={isWinner ? 'text-red-900' : 'text-amber-300'}>
                              {meta.payoutLabel}
                            </span>
                          </div>
                          {myStake > 0 && (
                            <span className="px-1.5 py-0 rounded-full bg-amber-400 text-red-950 text-[9px] font-black leading-tight">
                              {myStake}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              /* GAME OVER FESTIVAL PODIUM */
              <div className="flex-1 min-h-0 rounded-2xl bg-gradient-to-br from-red-950 via-rose-900 to-amber-950 border-2 border-amber-400 p-3 sm:p-4 flex flex-col justify-between gap-2 text-white shadow-lg overflow-hidden">
                <div className="flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-red-600 text-white flex items-center justify-center text-2xl sm:text-3xl shadow-md shrink-0">
                      {winnerPlayer ? getAvatarById(winnerPlayer.avatarId).emoji : '🏆'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-amber-300">
                        Tổng Kết Lộc Xuân Xóc Đĩa
                      </div>
                      <h2 className="font-black text-sm sm:text-xl text-white truncate">
                        {winnerPlayer
                          ? `${winnerPlayer.name} phát tài vô địch!`
                          : 'Cả hai cùng phát tài!'}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-amber-100/90 line-clamp-1">
                        {state.winReason}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right px-2.5 py-1.5 rounded-2xl bg-amber-400 text-red-950 shadow-sm">
                    <div className="text-lg sm:text-2xl font-black leading-none">
                      {winnerPlayer?.balance ?? state.players[0]?.balance ?? 0}
                    </div>
                    <div className="text-[10px] font-black">Xu lộc xuân</div>
                  </div>
                </div>

                {/* SCROLLABLE BEAD-ROAD RECAP */}
                <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 gap-1.5 content-start">
                  {state.history.map((rec) => (
                    <div
                      key={rec.roundNumber}
                      className="rounded-xl bg-black/30 border border-amber-300/35 px-2 py-1.5 flex items-center justify-between gap-1 text-[10px] font-bold"
                    >
                      <span className="text-amber-200">#{rec.roundNumber}</span>
                      <div className="flex items-center gap-0.5">
                        {rec.tokens.map((t, i) => (
                          <TokenBead key={i} token={t} size="xs" />
                        ))}
                      </div>
                      <span
                        className={[
                          'px-1.5 py-0.5 rounded-full text-[9px] font-black',
                          rec.parity === 'chan'
                            ? 'bg-amber-200 text-red-950'
                            : 'bg-red-600 text-white',
                        ].join(' ')}
                      >
                        {rec.parity === 'chan' ? 'C' : 'L'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* BOTTOM CONTROLS BAR (NON-NESTED SIBLING OF BOARD) */}
          <div
            data-ui-slot="controls"
            className="shrink-0 rounded-xl bg-white/95 border-2 border-amber-400/90 px-2 py-1.5 sm:px-3 flex items-center justify-between gap-1.5 shadow-xs"
          >
            {state.phase === 'betting' && (
              <>
                {/* 4 CHIP DENOMINATIONS */}
                <div className="flex items-center gap-1 shrink-0">
                  {XOCDIA_CHIPS.map((chip) => {
                    const active = selectedChip === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        data-chip-value={chip}
                        onClick={() => setSelectedChip(chip)}
                        className={[
                          'px-2 py-1 rounded-full text-[10px] sm:text-xs font-black border-2 transition-all cursor-pointer',
                          active
                            ? 'bg-gradient-to-b from-amber-400 to-amber-500 text-red-950 border-red-700 scale-105 shadow-xs'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300',
                        ].join(' ')}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>

                {/* REBET, CLEAR & OPEN BOWL */}
                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={!canBet || !myHasLastBets}
                    onClick={handleRebetLast}
                    className={[
                      'inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] sm:text-xs font-extrabold border transition-colors',
                      canBet && myHasLastBets
                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title="Đặt lại giống ván trước"
                  >
                    <Zap className="w-3 h-3" />
                    <span className="hidden sm:inline">Cược lại</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canBet || myCurrentStaked === 0}
                    onClick={handleClearBets}
                    className={[
                      'inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] sm:text-xs font-extrabold border transition-colors',
                      canBet && myCurrentStaked > 0
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title="Thu hồi Xu đặt ván này"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span className="hidden min-[740px]:inline">Xóa</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canBet}
                    onClick={handleConfirmAndShake}
                    className={[
                      'inline-flex items-center gap-1 px-3 sm:px-4 py-1 rounded-xl font-black text-xs sm:text-sm transition-all shrink-0',
                      canBet
                        ? 'bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-700 hover:to-amber-600 text-white shadow-sm cursor-pointer active:scale-95'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed',
                    ].join(' ')}
                  >
                    <span>🥣 Mở Bát!</span>
                  </button>
                </div>
              </>
            )}

            {state.phase === 'result' && (
              <>
                <div className="min-w-0 font-black text-xs sm:text-sm truncate">
                  {myPlayerRecord ? (
                    myPlayerRecord.lastNetDelta > 0 ? (
                      <span className="text-emerald-700">
                        🎉 Bạn thắng +{myPlayerRecord.lastNetDelta} Xu!
                      </span>
                    ) : myPlayerRecord.lastNetDelta < 0 ? (
                      <span className="text-rose-700">
                        💸 Tiếc quá {myPlayerRecord.lastNetDelta} Xu!
                      </span>
                    ) : (
                      <span className="text-slate-700">✨ Hòa vốn ván này!</span>
                    )
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={handleNextRound}
                  className="inline-flex items-center gap-1 px-3.5 sm:px-5 py-1 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-700 hover:to-amber-600 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95 shrink-0"
                >
                  <span>
                    {state.currentRound >= state.totalRounds ? 'Xem Tổng Kết' : 'Ván Sau'}
                  </span>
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
                  className="inline-flex items-center gap-1.5 px-4 py-1 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-700 hover:to-amber-600 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Chơi lại 8 ván mới</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COMPACT SIDEBAR: CERTIFIED ZERO-CLIP BUDGET AT 667x375 & 844x390 */}
        <aside className="w-[172px] sm:w-[208px] lg:w-[258px] [@media(max-height:460px)]:w-[196px] shrink-0 h-full flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          {/* MY BANKROLL & STAKED CARD (~48px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-amber-300/90 px-2 py-1.5 shadow-xs">
            <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-extrabold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                <span>Ví Xu</span>
              </span>
              <span className="text-xs sm:text-sm font-black text-red-700">
                {myPlayerRecord?.balance ?? 0} Xu
              </span>
            </div>
            <div className="mt-0.5 flex items-center justify-between text-[10px] font-bold text-slate-500">
              <span>Đang cược:</span>
              <span className="text-amber-700 font-black">{myCurrentStaked} Xu</span>
            </div>
          </div>

          {/* PAYOUT ODDS QUICK REFERENCE (~48px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-amber-300/90 px-2 py-1.5 shadow-xs text-[10px] font-bold text-slate-700 space-y-0.5">
            <div className="flex items-center justify-between">
              <span>Chẵn / Lẻ</span>
              <span className="text-emerald-700 font-black">Ăn 1:1</span>
            </div>
            <div className="flex items-center justify-between">
              <span>3 Đỏ / 3 Trắng</span>
              <span className="text-amber-700 font-black">Ăn ×3</span>
            </div>
            <div className="flex items-center justify-between">
              <span>4 Đỏ / 4 Trắng</span>
              <span className="text-red-700 font-black">Ăn ×12</span>
            </div>
          </div>

          {/* PLAYERS ROSTER — GUARANTEED BOTH PLAYERS 100% VISIBLE AT 667x375 & 844x390 */}
          <div className="flex-1 min-h-0 rounded-xl bg-white/95 border border-amber-300/90 p-1.5 shadow-xs flex flex-col gap-1 overflow-y-auto">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 shrink-0 flex items-center justify-between">
              <span>Bàn Xuân ({state.players.length})</span>
              <Trophy className="w-3 h-3 text-amber-500" />
            </div>
            {state.players.map((player) => {
              const avatar = getAvatarById(player.avatarId);
              const staked = sumXocDiaBets(player.bets);
              return (
                <div
                  key={player.id}
                  className={[
                    'rounded-lg px-1.5 py-1 border flex items-center justify-between gap-1 shrink-0',
                    player.id === activeBettor?.id && state.phase === 'betting'
                      ? 'bg-amber-50 border-amber-300'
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
                      <div className="text-[9px] sm:text-[10px] font-bold text-red-700">
                        {player.balance} Xu
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {state.phase === 'betting' ? (
                      player.confirmed ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-black">
                          🔒 {staked}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold">
                          {staked > 0 ? `${staked}` : '⏳'}
                        </span>
                      )
                    ) : state.phase === 'result' ? (
                      <span
                        className={[
                          'px-1.5 py-0.5 rounded-full text-[9px] font-black',
                          player.lastNetDelta > 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : player.lastNetDelta < 0
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-slate-100 text-slate-600',
                        ].join(' ')}
                      >
                        {player.lastNetDelta > 0
                          ? `+${player.lastNetDelta}`
                          : `${player.lastNetDelta}`}
                      </span>
                    ) : (
                      <span className="text-[9px] font-black text-amber-700">
                        {player.winsCount}W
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
                <span>🥣</span>
                <span>Luật chơi Xóc Đĩa 4 Vị Tết</span>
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
              <li>Bắt đầu với <strong>1,000 Xu lộc xuân</strong>, thi đấu qua 8 ván mở bát kịch tính!</li>
              <li>
                Chọn mệnh giá Xu (<strong>50 / 100 / 250 / 500</strong>) và chạm vào 6 cửa cược:
                <strong> Chẵn / Lẻ (1:1)</strong>, <strong>3 Đỏ / 3 Trắng (×3)</strong>, hoặc{' '}
                <strong>Tứ Tử 4 Đỏ / 4 Trắng (×12)</strong>!
              </li>
              <li>Dùng <strong>⚡ Cược lại</strong> để đặt nhanh y như ván trước.</li>
              <li>Bấm <strong>🥣 Mở Bát!</strong> để xóc 4 quân vị Đỏ/Trắng và nhận thưởng ngay!</li>
              <li>Sau 8 ván, ai sở hữu nhiều Xu lộc xuân nhất sẽ giành chiến thắng!</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 text-white font-black text-sm cursor-pointer"
            >
              Khai xuân mở bát ngay!
            </button>
          </div>
        </div>
      )}

      {/* CHAT DRAWER MODAL (ZERO BACKDROP-BLUR) */}
      {showChat && onSendChat && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-md h-[70dvh] max-h-[380px] rounded-2xl bg-white border-2 border-amber-300 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
              <span className="font-black text-sm text-slate-900">💬 Trò chuyện bàn xuân</span>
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
                  Chưa có tin nhắn nào — rủ người thương bắt cầu Chẵn/Lẻ đi nào!
                </div>
              ) : (
                chatMessages.slice(-30).map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-black text-red-700">{msg.senderName}: </span>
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
                className="p-2 rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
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
