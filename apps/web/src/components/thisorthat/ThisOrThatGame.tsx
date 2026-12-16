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
  THIS_OR_THAT_PACK_META,
  THIS_OR_THAT_PACK_ORDER,
  THIS_OR_THAT_PROMPTS,
  type ThisOrThatAction,
  type ThisOrThatPack,
  type ThisOrThatSide,
  type ThisOrThatState,
} from '../../../../../packages/shared/src/games/thisorthat/index';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  Heart,
  HelpCircle,
  Home,
  Lock,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface ThisOrThatGameProps {
  snapshot?: RoomSnapshot;
  state: ThisOrThatState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: ThisOrThatAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

export function ThisOrThatGame({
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
}: ThisOrThatGameProps) {
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const prevPhaseRef = useRef(state.phase);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;

  // In 2P local hotseat, route vote to the first human player who hasn't voted yet.
  const activeVoter = useMemo(() => {
    if (isLocalHotseat) {
      return (
        state.players.find((p) => !p.isBot && state.submissions[p.id] === undefined) ??
        state.players[0]
      );
    }
    return state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
  }, [isLocalHotseat, state.players, state.submissions, myPlayerId]);

  const hasVoterSubmitted = Boolean(
    activeVoter && state.submissions[activeVoter.id] !== undefined
  );
  const canPickSide = state.phase === 'choosing' && Boolean(activeVoter) && !hasVoterSubmitted;
  const myLockedSide: ThisOrThatSide | undefined =
    !isLocalHotseat && activeVoter ? state.submissions[activeVoter.id] : undefined;

  useEffect(() => {
    if (state.phase === 'reveal' && prevPhaseRef.current === 'choosing') {
      if (state.lastMatched) {
        soundManager.playCorrect();
        triggerHaptic('success');
        confetti({
          particleCount: 48,
          spread: 68,
          origin: { y: 0.56 },
          colors: ['#FB7185', '#F43F5E', '#38BDF8', '#FBBF24'],
        });
      } else {
        soundManager.playCard();
        triggerHaptic('light');
      }
    } else if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      triggerHaptic('success');
      confetti({
        particleCount: 90,
        spread: 80,
        origin: { y: 0.55 },
        colors: ['#FB7185', '#38BDF8', '#F59E0B', '#EC4899'],
      });
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.lastMatched]);

  useEffect(() => {
    if (!errorToast) return;
    const timer = window.setTimeout(() => setErrorToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [errorToast]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const dispatchAction = useCallback(
    async (action: ThisOrThatAction) => {
      const res = await onAction(action);
      if (res && !res.ok && res.error) {
        setErrorToast(res.error);
      }
    },
    [onAction]
  );

  const handlePickSide = useCallback(
    (side: ThisOrThatSide) => {
      if (!canPickSide || !activeVoter) return;
      soundManager.playStone();
      triggerHaptic('light');
      void dispatchAction({
        type: 'SUBMIT_SIDE',
        playerId: activeVoter.id,
        side,
      });
    },
    [canPickSide, activeVoter, dispatchAction]
  );

  const handleNextRound = useCallback(() => {
    if (state.phase !== 'reveal') return;
    soundManager.playCard();
    void dispatchAction({
      type: 'NEXT_ROUND',
      playerId: activeVoter?.id ?? myPlayerId,
    });
  }, [state.phase, activeVoter, myPlayerId, dispatchAction]);

  const handleChangePack = useCallback(
    (pack: ThisOrThatPack) => {
      if (pack === state.pack && state.phase === 'choosing' && state.currentRound === 1) {
        return;
      }
      soundManager.playCard();
      void dispatchAction({
        type: 'CHANGE_PACK',
        playerId: activeVoter?.id ?? myPlayerId,
        pack,
      });
    },
    [state.pack, state.phase, state.currentRound, activeVoter, myPlayerId, dispatchAction]
  );

  const handleRematch = useCallback(() => {
    soundManager.playCard();
    void dispatchAction({
      type: 'REMATCH',
      playerId: activeVoter?.id ?? myPlayerId,
      pack: state.pack,
    });
  }, [activeVoter, myPlayerId, state.pack, dispatchAction]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRules) {
          e.preventDefault();
          setShowRules(false);
          return;
        }
        if (showChat) {
          e.preventDefault();
          setShowChat(false);
          return;
        }
      }
      if (showChat || showRules) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const key = e.key.toLowerCase();
      if (state.phase === 'choosing' && canPickSide) {
        if (key === 'a' || key === '1' || key === 'arrowleft') {
          e.preventDefault();
          handlePickSide('A');
        } else if (key === 'b' || key === '2' || key === 'arrowright') {
          e.preventDefault();
          handlePickSide('B');
        }
      } else if (state.phase === 'reveal' && (key === 'enter' || key === ' ')) {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showChat, showRules, state.phase, canPickSide, handlePickSide, handleNextRound]);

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

  const promptPackMeta = THIS_OR_THAT_PACK_META[state.currentPrompt.pack];
  const votersOnA = useMemo(
    () =>
      state.phase === 'reveal'
        ? state.players.filter((p) => state.submissions[p.id] === 'A')
        : [],
    [state.phase, state.players, state.submissions]
  );
  const votersOnB = useMemo(
    () =>
      state.phase === 'reveal'
        ? state.players.filter((p) => state.submissions[p.id] === 'B')
        : [],
    [state.phase, state.players, state.submissions]
  );

  const completedRoundsCount = state.history.length;
  const chatMessages = snapshot?.chat ?? [];

  const isARevealedActive = state.phase === 'reveal' && votersOnA.length > 0;
  const isBRevealedActive = state.phase === 'reveal' && votersOnB.length > 0;

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={
        state.phase === 'game_over' || (state.phase === 'reveal' && Boolean(state.lastMatched))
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
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-rose-100 truncate">
            <span aria-hidden="true">⚖️</span>
            <span className="hidden min-[480px]:inline">Chọn Một Trong Hai</span>
            <span className="min-[480px]:hidden">Chọn A/B</span>
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/30 text-rose-100 border border-rose-300/45 shrink-0">
            Vòng {state.currentRound}/{state.totalRounds}
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-sky-500 text-white text-[10px] font-black shadow-xs shrink-0">
            <Heart className="w-2.5 h-2.5 fill-white" />
            <span>Hợp gu {state.syncPct}%</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-white/95 text-[10px] font-bold truncate">
            <span>{promptPackMeta.emoji}</span>
            <span>{promptPackMeta.label}</span>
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
              aria-label={showChat ? 'Đóng bảng trò chuyện' : 'Mở bảng trò chuyện'}
              aria-expanded={showChat}
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            title="Luật chơi"
            aria-label="Xem luật chơi Chọn Một Trong Hai"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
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
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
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
        {/* LEFT COLUMN: BOARD + MERGED CONTROLS BAR (NON-NESTED SIBLINGS) */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1.5 min-h-0 overflow-hidden">
          <section
            data-ui-slot="board"
            className="flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1.5 overflow-hidden"
          >
            {state.phase !== 'game_over' ? (
              <>
                {/* COMPACT DILEMMA PROMPT BANNER */}
                <div className="shrink-0 rounded-2xl bg-white/95 border-2 border-rose-200/90 px-3 py-1.5 sm:px-4 sm:py-2 [@media(max-height:460px)]:px-2.5 [@media(max-height:460px)]:py-1.5 shadow-sm flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] sm:text-xs font-extrabold shrink-0">
                    <span>{promptPackMeta.emoji}</span>
                    <span className="hidden min-[740px]:inline">{promptPackMeta.label}</span>
                  </span>
                  <h2 className="flex-1 min-w-0 text-xs sm:text-base lg:text-xl [@media(max-height:460px)]:text-[13px] font-black text-slate-900 leading-snug line-clamp-2 text-center">
                    {state.currentPrompt.title}
                  </h2>
                  {isLocalHotseat && state.phase === 'choosing' && activeVoter ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-extrabold shrink-0">
                      <span>🔒 {activeVoter.name}</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-black shrink-0">
                      #{state.currentRound}
                    </span>
                  )}
                </div>

                {/* BOLD SPLIT VS ARENA */}
                <div className="relative flex-1 min-h-0 grid grid-cols-2 gap-2 sm:gap-3 [@media(max-height:460px)]:gap-2 overflow-hidden">
                  {/* CARD A — ROSE-CORAL */}
                  <button
                    type="button"
                    disabled={!canPickSide}
                    aria-pressed={myLockedSide === 'A'}
                    aria-label={`Chọn phương án A: ${state.currentPrompt.optionA.label}`}
                    onClick={() => handlePickSide('A')}
                    className={[
                      'group relative h-full min-h-0 rounded-2xl border-2 px-2.5 py-2 sm:px-4 sm:py-3 [@media(max-height:460px)]:px-2 [@media(max-height:460px)]:py-1.5 flex flex-col items-center justify-center text-center transition-all duration-200 overflow-hidden',
                      canPickSide
                        ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.985]'
                        : 'cursor-default',
                      state.phase === 'reveal'
                        ? isARevealedActive
                          ? 'bg-gradient-to-br from-rose-500 via-pink-500 to-orange-400 text-white border-rose-200 shadow-lg'
                          : 'bg-rose-50/95 text-rose-950/75 border-rose-200'
                        : myLockedSide === 'A'
                          ? 'bg-gradient-to-br from-rose-500 via-pink-500 to-orange-400 text-white border-rose-200 shadow-lg ring-2 ring-rose-300'
                          : 'bg-gradient-to-br from-rose-500 via-rose-500 to-orange-400 text-white border-rose-300 shadow-md',
                    ].join(' ')}
                  >
                    {/* CORNER BADGE A */}
                    <span
                      className={[
                        'absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 [@media(max-height:460px)]:top-1.5 [@media(max-height:460px)]:left-1.5 inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 [@media(max-height:460px)]:w-6 [@media(max-height:460px)]:h-6 rounded-lg font-black text-xs sm:text-sm border',
                        state.phase === 'reveal' && !isARevealedActive
                          ? 'bg-rose-200/80 text-rose-800 border-rose-300'
                          : 'bg-white/25 text-white border-white/40',
                      ].join(' ')}
                    >
                      A
                    </span>

                    {/* TOP-RIGHT STATUS PILL */}
                    {state.phase === 'choosing' && myLockedSide === 'A' && (
                      <span className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 [@media(max-height:460px)]:top-1.5 [@media(max-height:460px)]:right-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white text-rose-600 text-[10px] font-black shadow-xs">
                        <Lock className="w-2.5 h-2.5" />
                        <span>Đã chốt</span>
                      </span>
                    )}
                    {isARevealedActive && (
                      <span className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 [@media(max-height:460px)]:top-1.5 [@media(max-height:460px)]:right-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full bg-white/95 text-rose-700 text-[10px] font-black shadow-xs">
                        {votersOnA.length} chọn
                      </span>
                    )}

                    {/* CENTER CONTENT: EMOJI + FULL OPTION LABEL + VOTERS */}
                    <div className="w-full flex flex-col items-center justify-center gap-1 sm:gap-2 [@media(max-height:460px)]:gap-1 pt-4 [@media(max-height:460px)]:pt-3.5 px-1">
                      <span
                        className="text-3xl sm:text-5xl [@media(max-height:460px)]:text-2xl leading-none drop-shadow-xs select-none shrink-0"
                        aria-hidden="true"
                      >
                        {state.currentPrompt.optionA.emoji}
                      </span>
                      <span className="font-black text-xs sm:text-base lg:text-lg [@media(max-height:460px)]:text-[12px] leading-snug line-clamp-3 shrink-0 px-1">
                        {state.currentPrompt.optionA.label}
                      </span>
                      <div className="w-full flex items-center justify-center flex-wrap gap-1 mt-0.5 shrink-0">
                        {state.phase === 'reveal' ? (
                          votersOnA.length > 0 ? (
                            votersOnA.map((p) => {
                              const avatar = getAvatarById(p.avatarId);
                              return (
                                <span
                                  key={p.id}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white text-slate-900 text-[10px] font-extrabold shadow-xs"
                                >
                                  <span>{avatar.emoji}</span>
                                  <span className="max-w-[66px] truncate">{p.name}</span>
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-[10px] font-bold text-rose-700/70">
                              Chưa ai chọn
                            </span>
                          )
                        ) : (
                          <span className="text-[10px] font-bold text-white/90">
                            {canPickSide ? 'Chạm chọn bí mật 🔒' : 'Đang chờ mở...'}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* CENTRAL GLOWING VS MEDALLION */}
                  <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
                    <div
                      className={[
                        'w-9 h-9 sm:w-12 sm:h-12 [@media(max-height:460px)]:w-9 [@media(max-height:460px)]:h-9 rounded-full flex items-center justify-center font-black text-xs sm:text-base border-[3px] border-white shadow-xl transition-transform duration-300',
                        state.phase === 'reveal'
                          ? state.lastMatched
                            ? 'bg-gradient-to-br from-rose-500 to-amber-400 text-white scale-110'
                            : 'bg-gradient-to-br from-amber-500 to-indigo-500 text-white scale-105'
                          : 'bg-gradient-to-br from-slate-900 via-rose-700 to-sky-700 text-white',
                      ].join(' ')}
                    >
                      {state.phase === 'reveal' ? (state.lastMatched ? '💕' : '😄') : 'VS'}
                    </div>
                  </div>

                  {/* CARD B — SKY-CYAN */}
                  <button
                    type="button"
                    disabled={!canPickSide}
                    aria-pressed={myLockedSide === 'B'}
                    aria-label={`Chọn phương án B: ${state.currentPrompt.optionB.label}`}
                    onClick={() => handlePickSide('B')}
                    className={[
                      'group relative h-full min-h-0 rounded-2xl border-2 px-2.5 py-2 sm:px-4 sm:py-3 [@media(max-height:460px)]:px-2 [@media(max-height:460px)]:py-1.5 flex flex-col items-center justify-center text-center transition-all duration-200 overflow-hidden',
                      canPickSide
                        ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.985]'
                        : 'cursor-default',
                      state.phase === 'reveal'
                        ? isBRevealedActive
                          ? 'bg-gradient-to-br from-sky-500 via-cyan-500 to-teal-400 text-white border-sky-200 shadow-lg'
                          : 'bg-sky-50/95 text-slate-800 border-sky-200'
                        : myLockedSide === 'B'
                          ? 'bg-gradient-to-br from-sky-500 via-cyan-500 to-teal-400 text-white border-sky-200 shadow-lg ring-2 ring-sky-300'
                          : 'bg-gradient-to-br from-sky-500 via-cyan-500 to-teal-400 text-white border-sky-300 shadow-md',
                    ].join(' ')}
                  >
                    {/* CORNER BADGE B */}
                    <span
                      className={[
                        'absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 [@media(max-height:460px)]:top-1.5 [@media(max-height:460px)]:left-1.5 inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 [@media(max-height:460px)]:w-6 [@media(max-height:460px)]:h-6 rounded-lg font-black text-xs sm:text-sm border',
                        state.phase === 'reveal' && !isBRevealedActive
                          ? 'bg-sky-200/85 text-sky-900 border-sky-300'
                          : 'bg-white/25 text-white border-white/40',
                      ].join(' ')}
                    >
                      B
                    </span>

                    {/* TOP-RIGHT STATUS PILL */}
                    {state.phase === 'choosing' && myLockedSide === 'B' && (
                      <span className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 [@media(max-height:460px)]:top-1.5 [@media(max-height:460px)]:right-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white text-sky-700 text-[10px] font-black shadow-xs">
                        <Lock className="w-2.5 h-2.5" />
                        <span>Đã chốt</span>
                      </span>
                    )}
                    {isBRevealedActive && (
                      <span className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 [@media(max-height:460px)]:top-1.5 [@media(max-height:460px)]:right-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full bg-white/95 text-sky-700 text-[10px] font-black shadow-xs">
                        {votersOnB.length} chọn
                      </span>
                    )}

                    {/* CENTER CONTENT: EMOJI + FULL OPTION LABEL + VOTERS */}
                    <div className="w-full flex flex-col items-center justify-center gap-1 sm:gap-2 [@media(max-height:460px)]:gap-1 pt-4 [@media(max-height:460px)]:pt-3.5 px-1">
                      <span
                        className="text-3xl sm:text-5xl [@media(max-height:460px)]:text-2xl leading-none drop-shadow-xs select-none shrink-0"
                        aria-hidden="true"
                      >
                        {state.currentPrompt.optionB.emoji}
                      </span>
                      <span className="font-black text-xs sm:text-base lg:text-lg [@media(max-height:460px)]:text-[12px] leading-snug line-clamp-3 shrink-0 px-1">
                        {state.currentPrompt.optionB.label}
                      </span>
                      <div className="w-full flex items-center justify-center flex-wrap gap-1 mt-0.5 shrink-0">
                        {state.phase === 'reveal' ? (
                          votersOnB.length > 0 ? (
                            votersOnB.map((p) => {
                              const avatar = getAvatarById(p.avatarId);
                              return (
                                <span
                                  key={p.id}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white text-slate-900 text-[10px] font-extrabold shadow-xs"
                                >
                                  <span>{avatar.emoji}</span>
                                  <span className="max-w-[66px] truncate">{p.name}</span>
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-[10px] font-bold text-slate-500">
                              Chưa ai chọn
                            </span>
                          )
                        ) : (
                          <span className="text-[10px] font-bold text-white/90">
                            {canPickSide ? 'Chạm chọn bí mật 🔒' : 'Đang chờ mở...'}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </div>
              </>
            ) : (
              /* GAME OVER SUMMARY CARD */
              <div className="flex-1 min-h-0 rounded-2xl bg-white/95 border-2 border-rose-200 p-2.5 sm:p-4 flex flex-col justify-between gap-2 shadow-md overflow-hidden">
                <div className="flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-sky-500 text-white flex items-center justify-center text-2xl sm:text-3xl shadow-md shrink-0">
                      {state.syncRank?.emoji ?? '💘'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-rose-500">
                        Tổng Kết Hợp Gu
                      </div>
                      <h2 className="font-black text-sm sm:text-xl text-slate-900 truncate">
                        {state.syncRank?.title ?? 'Cặp Đôi Siêu Đáng Yêu'}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-1">
                        {state.syncRank?.description}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right px-2.5 py-1.5 rounded-2xl bg-gradient-to-br from-rose-500 to-sky-500 text-white shadow-sm">
                    <div className="text-xl sm:text-3xl font-black leading-none">
                      {state.syncPct}%
                    </div>
                    <div className="text-[10px] font-bold opacity-90">
                      {state.sameChoicesCount}/{state.totalRounds} cùng gu
                    </div>
                  </div>
                </div>

                {/* COMPACT HISTORY RECAP */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5 content-start">
                  {state.history.map((item) => (
                    <div
                      key={`${item.roundNumber}_${item.promptId}`}
                      className={[
                        'rounded-xl px-2.5 py-1.5 border text-[11px] sm:text-xs flex items-center justify-between gap-2',
                        item.matched
                          ? 'bg-rose-50/90 border-rose-200 text-rose-950'
                          : 'bg-sky-50/80 border-sky-200 text-slate-800',
                      ].join(' ')}
                    >
                      <span className="truncate font-bold">
                        #{item.roundNumber} {item.title}
                      </span>
                      <span className="shrink-0 font-black">
                        {item.matched ? '💕 Hợp' : '😄 Lệch'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="shrink-0 flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold text-slate-600 pt-1 border-t border-slate-100">
                  <span>🔥 Chuỗi hợp gu cao nhất: {state.bestStreak}</span>
                  <span>
                    🏆 Tổng điểm:{' '}
                    <strong className="text-rose-600">
                      {state.players[0]?.score ?? 0}đ
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* SINGLE COMPACT BOTTOM CONTROLS BAR (INCLUDES REVEAL VERDICT TO SAVE +48px HEIGHT!) */}
          <div
            data-ui-slot="controls"
            className={[
              'shrink-0 rounded-xl border-2 px-2 py-1.5 sm:px-3 sm:py-1.5 flex items-center justify-between gap-2 shadow-xs transition-colors',
              state.phase === 'reveal'
                ? state.lastMatched
                  ? 'bg-gradient-to-r from-rose-50 via-pink-50 to-amber-50 border-rose-300'
                  : 'bg-gradient-to-r from-sky-50 via-indigo-50 to-amber-50 border-sky-300'
                : 'bg-white/95 border-rose-200/90',
            ].join(' ')}
          >
            {state.phase === 'choosing' && (
              <>
                <button
                  type="button"
                  disabled={!canPickSide}
                  aria-label={`Chọn bí mật phương án A: ${state.currentPrompt.optionA.label}`}
                  onClick={() => handlePickSide('A')}
                  className={[
                    'px-3 sm:px-4 py-1 rounded-xl font-black text-xs sm:text-sm transition-all shrink-0',
                    canPickSide
                      ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-xs cursor-pointer active:scale-95'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed',
                  ].join(' ')}
                >
                  Chọn A
                </button>
                <div className="min-w-0 text-center text-[11px] sm:text-xs font-bold text-slate-600 truncate">
                  {canPickSide
                    ? isLocalHotseat && activeVoter
                      ? `🔒 ${activeVoter.name} bí mật chọn A hoặc B`
                      : '🔒 Chọn bí mật — phím A / B'
                    : state.statusText}
                </div>
                <button
                  type="button"
                  disabled={!canPickSide}
                  aria-label={`Chọn bí mật phương án B: ${state.currentPrompt.optionB.label}`}
                  onClick={() => handlePickSide('B')}
                  className={[
                    'px-3 sm:px-4 py-1 rounded-xl font-black text-xs sm:text-sm transition-all shrink-0',
                    canPickSide
                      ? 'bg-sky-500 hover:bg-sky-600 text-white shadow-xs cursor-pointer active:scale-95'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed',
                  ].join(' ')}
                >
                  Chọn B
                </button>
              </>
            )}

            {state.phase === 'reveal' && (
              <>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-base shrink-0" aria-hidden="true">
                    {state.lastMatched ? '💕' : '😄'}
                  </span>
                  <span
                    className={[
                      'font-black text-xs sm:text-sm truncate',
                      state.lastMatched ? 'text-rose-900' : 'text-slate-900',
                    ].join(' ')}
                  >
                    {state.lastMatched
                      ? `CÙNG GU 100%! (+${state.lastPointsAwarded}đ)`
                      : `TRÁI NGƯỢC DỄ THƯƠNG! (+${state.lastPointsAwarded}đ)`}
                  </span>
                  {state.streak >= 2 && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black shrink-0">
                      <Flame className="w-2.5 h-2.5" />
                      <span>x{state.streak}</span>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleNextRound}
                  aria-label={
                    state.currentRound >= state.totalRounds
                      ? 'Xem tổng kết hợp gu'
                      : 'Chuyển sang vòng Chọn Một Trong Hai tiếp theo'
                  }
                  className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1 rounded-xl bg-gradient-to-r from-rose-500 to-sky-500 hover:from-rose-600 hover:to-sky-600 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95 shrink-0"
                >
                  <span>
                    {state.currentRound >= state.totalRounds
                      ? 'Xem tổng kết'
                      : 'Vòng tiếp theo'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {state.phase === 'game_over' && (
              <>
                <div className="flex items-center gap-1.5">
                  {onBackToLobby && isHost && (
                    <button
                      type="button"
                      onClick={() => void onBackToLobby()}
                      aria-label="Quay lại sảnh chờ"
                      className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs sm:text-sm cursor-pointer"
                    >
                      <Home className="w-3.5 h-3.5" />
                      <span>Sảnh chờ</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleRematch}
                  aria-label="Chơi lại kèo Chọn Một Trong Hai mới"
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-1 rounded-xl bg-gradient-to-r from-rose-500 to-sky-500 hover:from-rose-600 hover:to-sky-600 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Chơi lại kèo mới</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COMPACT SIDEBAR: BUDGETED TO FIT 100% ZERO-CLIP AT 667x375 & 844x390 */}
        <aside className="w-[172px] sm:w-[208px] lg:w-[258px] [@media(max-height:460px)]:w-[196px] shrink-0 h-full flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          {/* LIVE SYNC METER (~44px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 px-2 py-1.5 shadow-xs">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-slate-700 truncate">
                <Sparkles className="w-3 h-3 text-rose-500 shrink-0" />
                <span>Hợp Gu</span>
                <span className="text-slate-400 font-bold">
                  ({state.sameChoicesCount}/{completedRoundsCount})
                </span>
              </span>
              <span className="text-xs sm:text-sm font-black text-rose-600 shrink-0">
                {state.syncPct}%
              </span>
            </div>
            <div className="w-full h-1.5 sm:h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-sky-500 transition-all duration-500"
                style={{ width: `${Math.max(4, state.syncPct)}%` }}
              />
            </div>
          </div>

          {/* COMPACT ZERO-TRUNCATION 5-PACK SWITCHER (~86px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 px-1.5 py-1 shadow-xs">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 mb-0.5 flex items-center justify-between">
              <span>Đổi chủ đề</span>
              <span className="text-rose-500">{THIS_OR_THAT_PROMPTS.length} kèo</span>
            </div>
            <div role="group" aria-label="Đổi chủ đề Chọn Một Trong Hai" className="grid grid-cols-2 gap-1">
              {THIS_OR_THAT_PACK_ORDER.map((packId) => {
                const meta = THIS_OR_THAT_PACK_META[packId];
                const isActive = state.pack === packId;
                return (
                  <button
                    key={packId}
                    type="button"
                    aria-pressed={isActive}
                    aria-label={`Chọn chủ đề ${meta.label}`}
                    onClick={() => handleChangePack(packId)}
                    className={[
                      packId === 'mix' ? 'col-span-2' : '',
                      'px-1.5 py-0.5 rounded-md text-[10px] font-extrabold flex items-center justify-center gap-1 border transition-colors cursor-pointer truncate',
                      isActive
                        ? 'bg-gradient-to-r from-rose-500 to-sky-500 text-white border-transparent shadow-xs'
                        : 'bg-slate-50 hover:bg-rose-50 text-slate-700 border-slate-200',
                    ].join(' ')}
                  >
                    <span className="shrink-0">{meta.emoji}</span>
                    <span className="truncate">{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* PLAYERS ROSTER — GUARANTEED BOTH PLAYERS 100% VISIBLE AT 375px & 390px */}
          <div className="flex-1 min-h-0 rounded-xl bg-white/95 border border-rose-200/90 p-1.5 shadow-xs flex flex-col gap-1 overflow-y-auto">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 shrink-0 flex items-center justify-between">
              <span>Cặp đôi ({state.players.length})</span>
              {state.streak >= 1 && (
                <span className="text-amber-600 font-black">🔥 Chuỗi {state.streak}</span>
              )}
            </div>
            {state.players.map((player) => {
              const avatar = getAvatarById(player.avatarId);
              const sub = state.submissions[player.id];
              const isTurnHotseat =
                isLocalHotseat && state.phase === 'choosing' && activeVoter?.id === player.id;
              return (
                <div
                  key={player.id}
                  className={[
                    'rounded-lg px-1.5 py-1 border flex items-center justify-between gap-1 shrink-0',
                    isTurnHotseat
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
                      <div className="text-[9px] sm:text-[10px] font-bold text-rose-600">
                        {player.score}đ
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {state.phase === 'choosing' ? (
                      sub ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black">
                          🔒
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold">
                          ⏳
                        </span>
                      )
                    ) : state.phase === 'reveal' && sub ? (
                      <span
                        className={[
                          'inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-md text-white text-[11px] font-black shadow-xs',
                          sub === 'A' ? 'bg-rose-500' : 'bg-sky-500',
                        ].join(' ')}
                      >
                        {sub}
                      </span>
                    ) : (
                      <span className="text-[10px] font-black text-slate-500">
                        💕 {player.matchedCount}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* QUICK EMOJI REACTIONS (~32px) */}
          {onSendReaction && (
            <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 p-0.5 flex items-center justify-between gap-0.5 shadow-xs">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="flex-1 py-0.5 rounded-lg hover:bg-rose-50 text-sm transition-transform active:scale-125 cursor-pointer"
                  aria-label={`Thả biểu cảm ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* TOAST NOTIFICATION (POSITIONED BOTTOM-12 SO IT NEVER OVERLAPS PROMPT OR SIDEBAR) */}
      {errorToast && (
        <div
          role="status"
          className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-lg"
        >
          {errorToast}
        </div>
      )}

      {/* RULES MODAL (ZERO BACKDROP-BLUR) */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Chọn Một Trong Hai"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-white border-2 border-rose-200 p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-1.5">
                <span>⚖️</span>
                <span>Luật chơi Chọn Một Trong Hai</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Đóng luật chơi Chọn Một Trong Hai"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 font-medium list-disc pl-5">
              <li>Mỗi vòng có 1 kèo chọn A (Đỏ Hồng) hoặc B (Xanh Biển) siêu khó đỡ.</li>
              <li>Hai người chọn bí mật cùng lúc — đáp án chỉ mở khi cả hai đã chốt 🔒!</li>
              <li>
                Chọn giống nhau đạt <strong>💕 CÙNG GU 100% (+100đ)</strong> và cộng thêm điểm chuỗi
                liên tiếp!
              </li>
              <li>Khác nhau vẫn vui với <strong>😄 TRÁI NGƯỢC DỄ THƯƠNG (+20đ)</strong>.</li>
              <li>Tự do đổi giữa 4 gói chủ đề (Tình Yêu, Ăn Uống, Du Lịch, Siêu Hài) với {THIS_OR_THAT_PROMPTS.length} kèo!</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              aria-label="Đã hiểu luật chơi, bắt đầu chọn kèo"
              className="w-full py-2 rounded-xl bg-gradient-to-r from-rose-500 to-sky-500 text-white font-black text-sm cursor-pointer"
            >
              Đã hiểu, chốt kèo thôi!
            </button>
          </div>
        </div>
      )}

      {/* CHAT DRAWER MODAL (ZERO BACKDROP-BLUR) */}
      {showChat && onSendChat && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Trò chuyện nhanh Chọn Một Trong Hai"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowChat(false);
          }}
        >
          <div className="w-full max-w-md h-[70dvh] max-h-[380px] rounded-2xl bg-white border-2 border-sky-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-3 py-2 bg-sky-50 border-b border-sky-200 flex items-center justify-between">
              <span className="font-black text-sm text-slate-900">💬 Trò chuyện nhanh</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="p-1 rounded-lg hover:bg-sky-100 text-slate-600 cursor-pointer"
                aria-label="Đóng trò chuyện"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {chatMessages.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-6">
                  Chưa có tin nhắn nào — thả một câu trêu đối phương đi nào!
                </div>
              ) : (
                chatMessages.slice(-30).map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-black text-rose-600">{msg.senderName}: </span>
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
                aria-label="Nhập tin nhắn cho người thương"
                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                className="p-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white cursor-pointer"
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
