import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  COUPLE_QUIZ_QUESTIONS,
  REACTION_EMOJIS,
  getAvatarById,
  getCoupleSyncRank,
  type CoupleQuizAction,
  type CoupleQuizOptionIndex,
  type CoupleQuizState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Flame,
  Heart,
  HelpCircle,
  Home,
  Link2,
  Lock,
  Maximize2,
  Minimize2,
  PlusCircle,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { openGameRulesGuide } from '../../utils/gameRulesEvent';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface CoupleQuizGameProps {
  snapshot: RoomSnapshot;
  state: CoupleQuizState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: CoupleQuizAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const OPTION_THEMES = [
  {
    letter: 'A',
    idle: 'bg-gradient-to-br from-rose-50 to-pink-50 border-rose-200 hover:border-rose-400',
    badge: 'bg-rose-500 text-white',
    selected: 'bg-rose-100 border-rose-500 ring-2 ring-rose-300',
  },
  {
    letter: 'B',
    idle: 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200 hover:border-amber-400',
    badge: 'bg-amber-500 text-white',
    selected: 'bg-amber-100 border-amber-500 ring-2 ring-amber-300',
  },
  {
    letter: 'C',
    idle: 'bg-gradient-to-br from-sky-50 to-cyan-50 border-sky-200 hover:border-sky-400',
    badge: 'bg-sky-500 text-white',
    selected: 'bg-sky-100 border-sky-500 ring-2 ring-sky-300',
  },
  {
    letter: 'D',
    idle: 'bg-gradient-to-br from-violet-50 to-fuchsia-50 border-violet-200 hover:border-violet-400',
    badge: 'bg-violet-500 text-white',
    selected: 'bg-violet-100 border-violet-500 ring-2 ring-violet-300',
  },
] as const;

const QUICK_REACTIONS: readonly ReactionEmoji[] = REACTION_EMOJIS.slice(0, 6);

export function CoupleQuizGame({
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
}: CoupleQuizGameProps) {
  const state = propState ?? (snapshot.gameState as unknown as CoupleQuizState);
  const isHost = snapshot.hostId === myPlayerId;
  const isLocalMode = mode === 'local';

  // In local hot-seat mode, prompt each human player one by one secretly!
  const activeVoter = useMemo(() => {
    if (!isLocalMode) {
      return state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
    }
    const nextHuman = state.players.find(
      (p) => !p.isBot && !state.lockedPlayerIds.includes(p.id)
    );
    return nextHuman ?? state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
  }, [isLocalMode, myPlayerId, state.lockedPlayerIds, state.players]);

  const currentQuestion = state.questions[state.currentIndex] ?? state.questions[0];
  const hasActiveVoterLocked = activeVoter
    ? state.lockedPlayerIds.includes(activeVoter.id)
    : false;
  const canPickOption = state.phase === 'answering' && Boolean(activeVoter) && !hasActiveVoterLocked;

  // My own secretly selected option (in online mode only; hidden in local mode so next player can't peek!)
  const myHiddenChoice =
    !isLocalMode && state.phase === 'answering' && state.lockedPlayerIds.includes(myPlayerId)
      ? state.answers[myPlayerId]
      : undefined;

  const [toastError, setToastError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [customOpts, setCustomOpts] = useState<[string, string, string, string]>([
    '',
    '',
    '',
    '',
  ]);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevPhaseRef = useRef<string>(state.phase);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showCustomModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowCustomModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCustomModal]);

  const dispatchAction = useCallback(
    async (action: CoupleQuizAction) => {
      const res = await onAction(action);
      if (!res.ok && res.error) {
        setToastError(res.error);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
          toastTimerRef.current = null;
          setToastError((cur) => (cur === res.error ? null : cur));
        }, 2800);
      }
      return res;
    },
    [onAction]
  );

  // Sound & confetti on reveal / game_over
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = state.phase;
    if (prev === state.phase) return;

    if (state.phase === 'reveal') {
      if (state.lastMatched) {
        soundManager.playCoin();
        if (state.syncStreak >= 2) {
          try {
            confetti({
              particleCount: 45,
              spread: 60,
              origin: { y: 0.65 },
              colors: ['#FF6B8B', '#F472B6', '#FBBF24', '#FB7185'],
            });
          } catch {
            // ignore
          }
        }
      } else {
        soundManager.playReaction();
      }
    } else if (state.phase === 'game_over') {
      soundManager.playWin();
      try {
        confetti({
          particleCount: 130,
          spread: 85,
          origin: { y: 0.55 },
          colors: ['#FF6B8B', '#F472B6', '#FBBF24', '#C084FC', '#34D399'],
        });
      } catch {
        // ignore
      }
    }
  }, [state.lastMatched, state.phase, state.syncStreak]);

  // Floating emoji reactions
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

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [snapshot.chat.length]);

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
      copyTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = chatText.trim();
    if (!cleaned) return;
    setChatText('');
    await onSendChat(cleaned);
  };

  const handleCustomQuestionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await dispatchAction({
      type: 'ADD_CUSTOM_QUESTION',
      playerId: myPlayerId,
      prompt: customPrompt,
      options: customOpts,
    });
    if (res.ok) {
      setCustomPrompt('');
      setCustomOpts(['', '', '', '']);
      setShowCustomModal(false);
      soundManager.playBuild();
    }
  };

  // SVG gauge geometry
  const gaugeRadius = 21;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeDashOffset =
    gaugeCircumference * (1 - Math.min(100, Math.max(0, state.syncPercent)) / 100);

  const finalRank = getCoupleSyncRank(state.syncPercent);
  const isLastQuestion = state.currentIndex + 1 >= state.questions.length;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col select-none text-[#2D1B2E]">
      <GameTable3DBackdrop
        preset="pastel_sakura"
        celebrate={state.phase === 'game_over'}
      />
      {/* Floating Emoji Reactions */}
      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        {floatingReactions.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.leftPct}%` }}
            className="absolute bottom-14 flex flex-col items-center animate-float-reaction"
          >
            <span className="text-3xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/95 text-rose-600 shadow-xs">
              {r.senderName}
            </span>
          </div>
        ))}
      </div>

      {/* Toast Error */}
      {toastError && (
        <div
          role="status"
          className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold shadow-lg animate-pop-in"
        >
          {toastError}
        </div>
      )}

      {/* Compact Top Bar (h-10 sm:h-11) */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-10 sm:h-11 [@media(max-height:500px)]:h-9 shrink-0 px-2 sm:px-4 bg-white/95 border-b border-rose-200/85 flex items-center justify-between gap-2 z-20"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-600 transition cursor-pointer"
            title="Rời phòng"
            aria-label="Rời phòng Hiểu Nhau Bao Nhiêu Phần Trăm"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <span className="font-black text-xs sm:text-sm md:text-base truncate">
            💘 Hiểu Nhau Bao Nhiêu %
          </span>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="hidden md:inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 transition cursor-pointer"
              title="Sao chép link mời"
              aria-label={`Sao chép link mời phòng ${snapshot.roomCode}`}
            >
              {copiedInvite ? (
                <Check className="w-3 h-3 text-emerald-600" />
              ) : (
                <Link2 className="w-3 h-3" />
              )}
              <span>#{snapshot.roomCode}</span>
            </button>
          )}
        </div>

        {/* Center Progress + Compatibility Meter Pills */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] sm:text-xs font-black px-2 sm:px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 tabular-nums">
            Câu {Math.min(state.currentIndex + 1, state.questions.length)}/{state.questions.length}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-black px-2 sm:px-2.5 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-2xs tabular-nums">
            <Heart className="w-3 h-3 fill-white" />
            {state.syncPercent}%
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {connectionStatus === 'reconnecting' && (
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 animate-pulse">
              Nối lại...
            </span>
          )}

          {state.phase !== 'game_over' && (
            <button
              type="button"
              onClick={() => setShowCustomModal(true)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-extrabold text-[11px] transition cursor-pointer"
              title="Thêm câu hỏi riêng của hai đứa"
              aria-label="Thêm câu hỏi riêng của hai đứa"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Câu riêng</span>
            </button>
          )}

          <GraphicsQualityToggle compact />

          <button
            type="button"
            onClick={() => openGameRulesGuide('couplequiz')}
            className="p-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200/80 text-slate-600 transition cursor-pointer"
            title="Luật chơi (Hình ảnh & Chữ)"
            aria-label="Mở bảng hướng dẫn luật chơi bằng hình ảnh và chữ"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200/80 text-slate-600 transition cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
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
            className="p-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200/80 text-slate-600 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-500" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Show-Stage Row (Zero Vertical Scroll) */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-row gap-2 sm:gap-3 [@media(max-height:500px)]:gap-2 p-1.5 sm:p-3 [@media(max-height:500px)]:p-1.5 overflow-hidden">
        {/* LEFT STAGE: Question Spotlight + 2x2 Options + Reveal CTA */}
        <section className="flex-1 min-w-0 h-full flex flex-col justify-between gap-1.5 sm:gap-2.5 [@media(max-height:500px)]:gap-1.5 min-h-0">
          {/* Question Spotlight Card */}
          <div
            data-ui-slot="board"
            data-ui-label="Câu Hỏi Cặp Đôi"
            className="shrink-0 rounded-2xl bg-white/95 border-2 border-rose-200/85 shadow-sm px-3 py-2 sm:px-5 sm:py-3.5 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1.5 flex flex-col gap-1 [@media(max-height:500px)]:gap-0.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] sm:text-xs [@media(max-height:500px)]:text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-600 truncate">
                  {currentQuestion?.emoji} {currentQuestion?.category}
                </span>
                {currentQuestion?.customBy && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 shrink-0">
                    💌 Bởi {currentQuestion.customBy}
                  </span>
                )}
              </div>

              {state.phase === 'answering' && activeVoter && (
                <span className="text-[10px] sm:text-xs [@media(max-height:500px)]:text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 shrink-0">
                  {isLocalMode
                    ? `🤫 Lượt ${activeVoter.name} chọn kín`
                    : hasActiveVoterLocked
                      ? '✓ Đã chốt! Đang chờ nửa kia...'
                      : '✨ Chọn đáp án của bạn'}
                </span>
              )}

              {state.phase === 'reveal' && state.lastVerdict && (
                <span
                  key={`verdict_${currentQuestion?.id}_${state.answeredCount}`}
                  className={`anim-tile-pop text-[10px] sm:text-xs [@media(max-height:500px)]:text-[10px] font-black px-2.5 py-0.5 rounded-full shrink-0 ${
                    state.lastMatched
                      ? 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                      : 'bg-amber-100 text-amber-800 border border-amber-300'
                  }`}
                >
                  {state.lastVerdict}
                  {state.lastPointsEarned > 0 ? ` +${state.lastPointsEarned}đ` : ''}
                </span>
              )}
            </div>

            <h2
              key={`prompt_${currentQuestion?.id}`}
              className="anim-tile-pop font-black text-sm sm:text-lg lg:text-xl [@media(max-height:500px)]:text-sm [@media(max-height:500px)]:leading-tight text-[#2D1B2E] leading-snug"
            >
              {currentQuestion?.prompt}
            </h2>
          </div>

          {/* 2x2 Big Touch-Friendly Option Cards */}
          <div
            data-ui-slot="controls"
            data-ui-label="Lựa Chọn Đáp Án"
            className="flex-1 min-h-0 grid grid-cols-2 grid-rows-2 gap-1.5 sm:gap-2.5 [@media(max-height:500px)]:gap-1.5"
          >
            {currentQuestion?.options.map((optText, idx) => {
              const optionIndex = idx as CoupleQuizOptionIndex;
              const theme = OPTION_THEMES[idx];
              const isMyLockedPick = myHiddenChoice === optionIndex;

              const votersForOption =
                state.phase === 'reveal'
                  ? state.players.filter((p) => state.answers[p.id] === optionIndex)
                  : [];

              const isMatchedOption =
                state.phase === 'reveal' &&
                state.lastMatched === true &&
                votersForOption.length > 0;

              const hasFooterBadges =
                votersForOption.length > 0 ||
                (isMyLockedPick && state.phase === 'answering') ||
                isMatchedOption;

              return (
                <button
                  key={`${currentQuestion.id}_${idx}_${state.phase === 'reveal' && votersForOption.length > 0 ? 'rev' : 'pick'}`}
                  type="button"
                  disabled={!canPickOption}
                  aria-pressed={isMyLockedPick}
                  aria-label={`Chọn đáp án ${theme.letter}: ${optText}`}
                  onClick={() => {
                    if (!canPickOption || !activeVoter) return;
                    soundManager.playCard();
                    void dispatchAction({
                      type: 'SUBMIT_ANSWER',
                      playerId: activeVoter.id,
                      optionIndex,
                    });
                  }}
                  className={`relative rounded-2xl border-2 p-2 sm:p-3 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 text-left flex flex-col justify-between gap-1 transition shadow-2xs overflow-hidden ${
                    isMatchedOption
                      ? 'anim-tile-pop anim-cell-ripple bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-400 ring-2 ring-emerald-300 shadow-md'
                      : state.phase === 'reveal' && votersForOption.length > 0
                        ? `anim-tile-pop ${isMyLockedPick ? theme.selected : theme.idle}`
                        : isMyLockedPick
                          ? theme.selected
                          : state.phase === 'reveal' && votersForOption.length === 0
                            ? 'bg-white/90 border-slate-200/80 opacity-90'
                            : theme.idle
                  } ${canPickOption ? 'cursor-pointer active:scale-[0.98]' : 'cursor-default'}`}
                >
                  {/* Inline Letter Badge + Crisp Readable Option Text */}
                  <div className="flex items-start gap-2 min-h-0 flex-1 overflow-hidden">
                    <span
                      className={`w-6 h-6 sm:w-7 sm:h-7 [@media(max-height:500px)]:w-5 [@media(max-height:500px)]:h-5 rounded-lg sm:rounded-xl font-black text-xs sm:text-sm [@media(max-height:500px)]:text-[11px] flex items-center justify-center shrink-0 shadow-2xs mt-0.5 ${
                        isMatchedOption ? 'bg-emerald-500 text-white' : theme.badge
                      }`}
                    >
                      {theme.letter}
                    </span>

                    <div className="font-extrabold text-xs sm:text-sm lg:text-base [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:leading-snug text-[#2D1B2E] leading-snug line-clamp-3 min-w-0 flex-1 my-auto">
                      {optText}
                    </div>
                  </div>

                  {/* Compact Inline Footer: Lock / Match Pill & Reveal Avatar Badges */}
                  {hasFooterBadges && (
                    <div className="shrink-0 flex flex-wrap items-center gap-1 pt-0.5">
                      {isMyLockedPick && state.phase === 'answering' && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] sm:text-[10px] font-black leading-none">
                          <Lock className="w-2.5 h-2.5" />
                          Đã chốt
                        </span>
                      )}

                      {isMatchedOption && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] sm:text-[10px] font-black leading-none">
                          <Sparkles className="w-2.5 h-2.5" />
                          Trùng khớp!
                        </span>
                      )}

                      {votersForOption.map((p) => (
                        <span
                          key={p.id}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/95 border border-rose-200 text-[10px] [@media(max-height:500px)]:text-[9px] font-black text-[#2D1B2E] leading-none shadow-2xs animate-pop-in"
                        >
                          <span>{getAvatarById(p.avatarId).emoji}</span>
                          <span className="truncate max-w-[64px]">{p.name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Reveal CTA Strip */}
          {state.phase === 'reveal' && (
            <div className="shrink-0 flex items-center justify-between gap-2">
              <div className="hidden sm:block text-xs [@media(max-height:500px)]:text-[11px] font-bold text-rose-50 drop-shadow-xs truncate">
                {state.lastMatched
                  ? '💕 Quá ăn ý luôn! Tiếp tục giữ chuỗi nhé!'
                  : '😄 Khác nhau mới thú vị — kể nhau nghe lý do đi nào!'}
              </div>
              <button
                type="button"
                aria-label={isLastQuestion ? 'Xem Chứng Nhận Đồng Điệu' : 'Chuyển sang câu hỏi tiếp theo'}
                onClick={() =>
                  void dispatchAction({ type: 'NEXT_QUESTION', playerId: myPlayerId })
                }
                className="arcade-btn-3d w-full sm:w-auto sm:min-w-[190px] h-9 sm:h-10 [@media(max-height:500px)]:h-8 px-4 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs sm:text-sm [@media(max-height:500px)]:text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>
                  {isLastQuestion ? 'Xem Chứng Nhận Đồng Điệu 💌' : 'Câu tiếp theo'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>

        {/* RIGHT PANEL: Live Heart Gauge + Lock-in Status + Reactions + Compact Chat */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Đồng Hồ Tim & Chat"
          className="w-[225px] sm:w-[275px] shrink-0 h-full flex flex-col gap-1.5 sm:gap-2 min-h-0"
        >
          {/* Live Compatibility Heart Gauge */}
          <div className="shrink-0 rounded-2xl border border-rose-200/80 shadow-xs bg-gradient-to-r from-white via-[#FFF7FA] to-[#FFF4EC] p-2 sm:p-2.5 flex items-center gap-2.5">
            <div className="relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 52 52">
                <circle
                  cx="26"
                  cy="26"
                  r={gaugeRadius}
                  fill="none"
                  stroke="#FFE4E6"
                  strokeWidth="5"
                />
                <circle
                  cx="26"
                  cy="26"
                  r={gaugeRadius}
                  fill="none"
                  stroke="url(#coupleGaugeGrad)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeDashOffset}
                  className="transition-all duration-500"
                />
                <defs>
                  <linearGradient id="coupleGaugeGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FF6B8B" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                </defs>
              </svg>
              <span
                key={`sync_${state.answeredCount}`}
                className={`${state.answeredCount > 0 ? 'anim-tile-pop ' : ''}absolute text-xs sm:text-sm font-black text-rose-600 tabular-nums`}
              >
                {state.syncPercent}%
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-rose-500">
                Độ Đồng Điệu
              </div>
              <div className="font-black text-xs sm:text-sm text-[#2D1B2E] truncate">
                {state.matchedCount}/{state.answeredCount} câu trùng khớp
              </div>
              <div className="flex items-center gap-1.5 mt-0.5 text-[10px] sm:text-xs font-extrabold">
                <span className="inline-flex items-center gap-0.5 text-amber-600">
                  <Flame className="w-3 h-3" />
                  Chuỗi {state.syncStreak}
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-rose-600 tabular-nums">{state.teamSyncScore}đ</span>
              </div>
            </div>
          </div>

          {/* Lock-in Status Chips */}
          <div className="shrink-0 rounded-xl border border-rose-200/75 shadow-xs bg-white/95 p-1.5">
            <div className="grid grid-cols-2 gap-1">
              {state.players.map((p) => {
                const locked = state.lockedPlayerIds.includes(p.id);
                const avatar = getAvatarById(p.avatarId);
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded-lg border text-[11px] transition ${
                      locked
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-[#FFFDFB] border-rose-100 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-sm leading-none shrink-0">{avatar.emoji}</span>
                      <span className="font-extrabold truncate">{p.name}</span>
                    </div>
                    <span className="text-[10px] font-black shrink-0">
                      {locked ? '✓ Đã chọn' : '⏳'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Emoji Reactions */}
          <div className="shrink-0 flex items-center justify-between gap-1 px-1.5 py-1 rounded-xl border border-rose-200/75 shadow-xs bg-white/95">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="flex-1 py-0.5 rounded-lg hover:bg-rose-50 active:scale-90 text-sm sm:text-base transition cursor-pointer text-center"
                title={`Thả ${emoji}`}
                aria-label={`Thả cảm xúc ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Compact Chat Box */}
          <div className="flex-1 min-h-0 rounded-xl border border-rose-200/75 shadow-xs bg-white/95 p-2 flex flex-col gap-1.5 overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
              {snapshot.chat.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-2 text-slate-400">
                  <span className="text-lg">💌</span>
                  <span className="text-[11px] font-bold">
                    Bình luận vui sau mỗi câu hỏi ngay tại đây!
                  </span>
                </div>
              ) : (
                snapshot.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`px-2 py-1 rounded-lg text-[11px] leading-snug break-words ${
                      msg.system
                        ? 'bg-amber-50 text-amber-800 font-bold text-center'
                        : 'bg-[#FFFDFB] border border-rose-100/80 text-slate-700 font-semibold'
                    }`}
                  >
                    {!msg.system && (
                      <span className="font-extrabold text-rose-600">{msg.senderName}: </span>
                    )}
                    <span>{msg.text}</span>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendChatSubmit} className="shrink-0 flex items-center gap-1">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                maxLength={100}
                placeholder="Trêu nửa kia..."
                aria-label="Nhập tin nhắn bình luận"
                className="flex-1 min-w-0 h-8 px-2 rounded-lg bg-white border border-rose-200 focus:border-rose-400 focus:outline-none text-xs font-bold"
              />
              <button
                type="submit"
                disabled={!chatText.trim()}
                aria-label="Gửi tin nhắn"
                className="h-8 px-2.5 rounded-lg bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] disabled:opacity-45 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </aside>
      </main>

      {/* Custom Inside-Joke Question Modal */}
      {showCustomModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/65 flex items-center justify-center p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Thêm Câu Hỏi Riêng Của Hai Đứa"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCustomModal(false);
          }}
        >
          <form
            onSubmit={handleCustomQuestionSubmit}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-2xl sm:rounded-3xl border-2 border-rose-200 shadow-2xl p-3.5 sm:p-5 space-y-2.5 animate-pop-in"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-black text-sm sm:text-base text-rose-600 truncate">
                  💌 Thêm Câu Hỏi Riêng Của Hai Đứa
                </h3>
                <p className="text-[11px] font-semibold text-slate-500 truncate">
                  Bên cạnh {COUPLE_QUIZ_QUESTIONS.length} câu sẵn có, chèn thêm kỷ niệm riêng!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                aria-label="Đóng cửa sổ thêm câu hỏi riêng"
                className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              maxLength={140}
              required
              aria-label="Nhập câu hỏi riêng của hai đứa"
              placeholder="VD: Quán ăn kỷ niệm lần đầu hẹn hò ở đâu?"
              className="w-full px-3 py-2 rounded-xl border border-rose-200 focus:border-rose-400 focus:outline-none text-xs sm:text-sm font-bold"
            />

            <div className="grid grid-cols-2 gap-1.5">
              {customOpts.map((val, idx) => (
                <input
                  key={idx}
                  type="text"
                  value={val}
                  onChange={(e) => {
                    const next: [string, string, string, string] = [...customOpts] as [
                      string,
                      string,
                      string,
                      string,
                    ];
                    next[idx] = e.target.value;
                    setCustomOpts(next);
                  }}
                  maxLength={60}
                  required
                  aria-label={`Nhập phương án ${OPTION_THEMES[idx].letter}`}
                  placeholder={`Phương án ${OPTION_THEMES[idx].letter}`}
                  className="px-2.5 py-1.5 rounded-xl border border-rose-200 focus:border-rose-400 focus:outline-none text-xs font-bold"
                />
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                aria-label="Hủy thêm câu hỏi riêng"
                className="flex-1 py-2 rounded-xl bg-slate-100 text-slate-600 font-black text-xs cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                aria-label="Chèn câu hỏi riêng vào câu tiếp theo"
                className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs shadow-sm cursor-pointer"
              >
                Chèn Vào Câu Tiếp Theo ✨
              </button>
            </div>
          </form>
        </div>
      )}

      {/* GAME OVER: Romantic Compatibility Certificate Overlay */}
      {state.phase === 'game_over' && (
        <div className="fixed inset-0 z-40 bg-[#2D1B2E]/70 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-lg max-h-[94dvh] overflow-y-auto bg-gradient-to-b from-[#FFFDFB] via-[#FFF6F8] to-[#FFFDFB] rounded-3xl border-4 border-rose-300 shadow-2xl p-4 sm:p-6 text-center space-y-3 sm:space-y-4 animate-pop-in">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-[10px] sm:text-xs font-black uppercase tracking-widest">
              <Award className="w-3.5 h-3.5" />
              Chứng Nhận Độ Ăn Ý Cặp Đôi
            </div>

            {/* Couple Avatars + Giant Percentage */}
            <div className="flex items-center justify-center gap-3 sm:gap-5">
              <div className="flex -space-x-2">
                {state.players.map((p) => (
                  <div
                    key={p.id}
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-white border-2 border-rose-200 shadow-sm flex items-center justify-center text-xl sm:text-2xl"
                    title={p.name}
                  >
                    {getAvatarById(p.avatarId).emoji}
                  </div>
                ))}
              </div>
              <div className="text-left">
                <div className="text-3xl sm:text-5xl font-black bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 bg-clip-text text-transparent leading-none">
                  {state.syncPercent}%
                </div>
                <div className="text-[11px] sm:text-xs font-extrabold text-slate-500 mt-0.5">
                  {state.players.map((p) => p.name).join(' ❤️ ')}
                </div>
              </div>
            </div>

            <div className="px-3 py-2 rounded-2xl bg-white/90 border border-rose-200">
              <h2 className="text-base sm:text-2xl font-black text-[#2D1B2E]">
                {state.rankTitle ?? finalRank.title}
              </h2>
              <p className="text-xs font-bold text-slate-500 mt-0.5">
                {state.rankSubtitle ?? finalRank.subtitle}
              </p>
            </div>

            {/* Compact Stats Row */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200">
                <div className="text-sm sm:text-lg font-black text-rose-600">
                  {state.matchedCount}/{state.questions.length}
                </div>
                <div className="text-[10px] font-bold text-slate-500">Trùng khớp</div>
              </div>
              <div className="p-2 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-sm sm:text-lg font-black text-amber-600">
                  🔥 {state.bestStreak}
                </div>
                <div className="text-[10px] font-bold text-slate-500">Chuỗi dài nhất</div>
              </div>
              <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-sm sm:text-lg font-black text-emerald-600">
                  {state.teamSyncScore}đ
                </div>
                <div className="text-[10px] font-bold text-slate-500">Điểm ăn ý</div>
              </div>
            </div>

            {/* Recent Match Highlights */}
            {state.history.length > 0 && (
              <div className="max-h-28 overflow-y-auto space-y-1 text-left pr-1">
                {state.history.map((h, i) => (
                  <div
                    key={`${h.questionId}_${i}`}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
                      h.matched
                        ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                        : 'bg-white border-rose-100 text-slate-600'
                    }`}
                  >
                    <span className="font-bold truncate">
                      {h.emoji} {h.prompt}
                    </span>
                    <span className="shrink-0 font-black">
                      {h.matched ? '💞 Hợp ý' : '😂 Lệch pha'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                aria-label="Chơi bộ câu hỏi cặp đôi mới"
                onClick={() =>
                  void dispatchAction({ type: 'REMATCH', playerId: myPlayerId })
                }
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs sm:text-sm shadow-md inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Chơi Bộ Câu Mới
              </button>
              {isHost && (
                <button
                  type="button"
                  aria-label="Quay lại phòng chờ"
                  onClick={() => void onBackToLobby()}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-xs sm:text-sm cursor-pointer"
                >
                  Phòng chờ
                </button>
              )}
              <button
                type="button"
                aria-label="Thoát về trang chủ"
                onClick={onLeave}
                className="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Thoát
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
