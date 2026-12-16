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
  MATH_DUEL_MAX_COMBO,
  chooseMathBotChoice,
  type MathDuelAction,
  type MathDuelDifficulty,
  type MathDuelState,
} from '../../../../../packages/shared/src/games/mathduel/index';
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
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { GameChromeV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface MathDuelGameProps {
  snapshot: RoomSnapshot;
  state: MathDuelState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MathDuelAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const DIFFICULTY_OPTIONS: ReadonlyArray<{
  id: MathDuelDifficulty;
  emoji: string;
  label: string;
}> = [
  { id: 'easy', emoji: '😊', label: 'Dễ' },
  { id: 'normal', emoji: '✨', label: 'Vừa' },
  { id: 'hard', emoji: '🔥', label: 'Thần Đồng' },
];

const PAD_ACCENTS = [
  'from-cyan-500/30 to-sky-600/30 border-cyan-300/55 hover:border-cyan-200 hover:from-cyan-500/45 hover:to-sky-500/45',
  'from-fuchsia-500/30 to-pink-600/30 border-fuchsia-300/55 hover:border-fuchsia-200 hover:from-fuchsia-500/45 hover:to-pink-500/45',
  'from-amber-500/30 to-orange-600/30 border-amber-300/55 hover:border-amber-200 hover:from-amber-500/45 hover:to-orange-500/45',
  'from-emerald-500/30 to-teal-600/30 border-emerald-300/55 hover:border-emerald-200 hover:from-emerald-500/45 hover:to-teal-500/45',
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function MathDuelGame({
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
}: MathDuelGameProps) {
  const isLocalHotseat = useMemo(
    () => mode === 'local' && state.players.length >= 2 && state.players.every((p) => !p.isBot),
    [mode, state.players]
  );

  // In local 2-human hot-seat, seamlessly hand off to Player 2 once Player 1 finishes
  const activeHumanPlayer = useMemo(() => {
    if (isLocalHotseat) {
      const unfinished = state.players.find((p) => !p.finished);
      if (unfinished) return unfinished;
    }
    return state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
  }, [isLocalHotseat, state.players, myPlayerId]);

  const rivalPlayer = useMemo(
    () =>
      state.players.find((p) => p.id !== activeHumanPlayer?.id) ??
      state.players[1] ??
      state.players[0],
    [state.players, activeHumanPlayer?.id]
  );

  const [timeLeftMs, setTimeLeftMs] = useState(state.durationSec * 1000);
  const [feedbackFlash, setFeedbackFlash] = useState<{
    kind: 'correct' | 'wrong';
    points: number;
    key: number;
  } | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    key: number;
    text: string;
    tier: 'combo3' | 'combo5' | 'genius';
  } | null>(null);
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
  const activePlayerRef = useRef(activeHumanPlayer);
  activePlayerRef.current = activeHumanPlayer;
  const rivalPlayerRef = useRef(rivalPlayer);
  rivalPlayerRef.current = rivalPlayer;

  const sprintEndAtRef = useRef<number>(Date.now() + state.durationSec * 1000);
  const finishDispatchedForRef = useRef<string | null>(null);

  // Safe timer reset ONLY on new round, difficulty switch, hot-seat handoff, or rematch (never on normal answer!)
  const initializedRef = useRef(false);
  const prevRoundRef = useRef(state.roundNumber);
  const prevDiffRef = useRef(state.difficulty);
  const prevPhaseRef = useRef(state.phase);
  const prevActorIdRef = useRef(activeHumanPlayer?.id ?? '');
  const lastResetEventTsRef = useRef(0);

  useEffect(() => {
    const resetEventTs =
      state.lastEvent?.type === 'rematch' || state.lastEvent?.type === 'difficulty'
        ? state.lastEvent.timestamp
        : 0;
    const isNewResetEvent = resetEventTs > 0 && resetEventTs !== lastResetEventTsRef.current;
    const enteredPlaying = prevPhaseRef.current !== 'playing' && state.phase === 'playing';
    const roundOrDiffChanged =
      state.roundNumber !== prevRoundRef.current || state.difficulty !== prevDiffRef.current;
    const actorSwitched =
      isLocalHotseat && (activeHumanPlayer?.id ?? '') !== prevActorIdRef.current;

    if (
      !initializedRef.current ||
      isNewResetEvent ||
      enteredPlaying ||
      roundOrDiffChanged ||
      actorSwitched
    ) {
      initializedRef.current = true;
      if (isNewResetEvent) lastResetEventTsRef.current = resetEventTs;
      if (state.phase === 'playing') {
        const totalMs = state.durationSec * 1000;
        sprintEndAtRef.current = Date.now() + totalMs;
        setTimeLeftMs(totalMs);
        finishDispatchedForRef.current = null;
        setFeedbackFlash(null);
        setCalloutRibbon(null);
      }
    }

    prevRoundRef.current = state.roundNumber;
    prevDiffRef.current = state.difficulty;
    prevPhaseRef.current = state.phase;
    prevActorIdRef.current = activeHumanPlayer?.id ?? '';
  }, [
    state.phase,
    state.roundNumber,
    state.difficulty,
    state.durationSec,
    state.lastEvent,
    isLocalHotseat,
    activeHumanPlayer?.id,
  ]);

  // Smooth 45s countdown timer
  useEffect(() => {
    if (state.phase !== 'playing' || !activeHumanPlayer || activeHumanPlayer.finished) return;

    const timer = window.setInterval(() => {
      const remain = Math.max(0, sprintEndAtRef.current - Date.now());
      setTimeLeftMs(remain);
      if (remain <= 0) {
        const me = activePlayerRef.current;
        if (me && !me.finished && finishDispatchedForRef.current !== me.id) {
          finishDispatchedForRef.current = me.id;
          soundManager.playAlert();
          void onActionRef.current({
            type: 'FINISH_SPRINT',
            playerId: me.id,
            remainingSec: 0,
          });
        }
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [state.phase, activeHumanPlayer?.id, activeHumanPlayer?.finished]);

  // Live Rival Bot Sprint Racer (answers smoothly in real time during human's 45s sprint!)
  useEffect(() => {
    if (
      state.phase !== 'playing' ||
      !rivalPlayer ||
      !rivalPlayer.isBot ||
      rivalPlayer.finished ||
      activeHumanPlayer?.finished
    ) {
      return;
    }

    const baseDelayMs =
      state.difficulty === 'hard' ? 2050 : state.difficulty === 'normal' ? 2550 : 3200;
    const jitterMs = Math.floor(Math.random() * 520) - 220;

    const handle = window.setTimeout(() => {
      const cur = stateRef.current;
      const bot = rivalPlayerRef.current;
      const human = activePlayerRef.current;
      if (cur.phase !== 'playing' || !bot || !bot.isBot || bot.finished || human?.finished) {
        return;
      }
      const q = cur.questions[bot.currentIndex];
      if (!q) {
        void onActionRef.current({ type: 'FINISH_SPRINT', playerId: bot.id, remainingSec: 0 });
        return;
      }
      const choice = chooseMathBotChoice(q, cur.difficulty);
      void onActionRef.current({
        type: 'SUBMIT_ANSWER',
        playerId: bot.id,
        choice,
        questionIndex: bot.currentIndex,
      });
    }, Math.max(900, baseDelayMs + jitterMs));

    return () => window.clearTimeout(handle);
  }, [
    state.phase,
    state.difficulty,
    rivalPlayer?.id,
    rivalPlayer?.isBot,
    rivalPlayer?.currentIndex,
    rivalPlayer?.finished,
    activeHumanPlayer?.finished,
  ]);

  // Clear flash & callout ribbon cleanly
  useEffect(() => {
    if (!feedbackFlash) return;
    const t = window.setTimeout(() => setFeedbackFlash(null), 420);
    return () => window.clearTimeout(t);
  }, [feedbackFlash]);

  useEffect(() => {
    if (!calloutRibbon) return;
    const t = window.setTimeout(() => setCalloutRibbon(null), 1400);
    return () => window.clearTimeout(t);
  }, [calloutRibbon]);

  // Victory confetti + SFX
  const prevPhaseOverRef = useRef(state.phase);
  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseOverRef.current !== 'game_over') {
      if (!state.isDraw && state.winnerId === myPlayerId) {
        soundManager.playWin();
        confetti({ particleCount: 90, spread: 72, origin: { y: 0.58 } });
      } else if (state.isDraw) {
        soundManager.playCorrect();
      } else {
        soundManager.playAlert();
      }
    }
    prevPhaseOverRef.current = state.phase;
  }, [state.phase, state.isDraw, state.winnerId, myPlayerId]);

  // Floating reactions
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

  // Fullscreen listener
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

  const currentQuestion =
    activeHumanPlayer && !activeHumanPlayer.finished
      ? state.questions[activeHumanPlayer.currentIndex] ?? null
      : null;

  const handleSelectChoice = useCallback(
    async (choiceValue: number) => {
      const me = activePlayerRef.current;
      const cur = stateRef.current;
      if (cur.phase !== 'playing' || !me || me.finished || busy) return;
      const q = cur.questions[me.currentIndex];
      if (!q) return;

      const isCorrect = choiceValue === q.answer;
      const nextStreak = isCorrect ? me.streak + 1 : 0;
      const mult = Math.min(MATH_DUEL_MAX_COMBO, Math.max(1, nextStreak));
      const pts = isCorrect ? 10 * mult : 0;

      if (isCorrect) {
        if (nextStreak >= 5) {
          soundManager.playBigHit();
        } else {
          soundManager.playCorrect();
        }
        setFeedbackFlash({ kind: 'correct', points: pts, key: Date.now() });

        if (nextStreak >= 8 && (nextStreak === 8 || nextStreak % 4 === 0)) {
          setCalloutRibbon({
            key: Date.now(),
            text: `👑 THẦN ĐỒNG ×${nextStreak}!`,
            tier: 'genius',
          });
        } else if (nextStreak === 5) {
          setCalloutRibbon({
            key: Date.now(),
            text: '⚡ COMBO ×5 SIÊU TỐC!',
            tier: 'combo5',
          });
        } else if (nextStreak === 3) {
          setCalloutRibbon({
            key: Date.now(),
            text: '🔥 COMBO ×3!',
            tier: 'combo3',
          });
        }
      } else {
        soundManager.playAlert();
        setFeedbackFlash({ kind: 'wrong', points: 0, key: Date.now() });
      }

      setBusy(true);
      try {
        await onActionRef.current({
          type: 'SUBMIT_ANSWER',
          playerId: me.id,
          choice: choiceValue,
          questionIndex: me.currentIndex,
        });
      } finally {
        setBusy(false);
      }
    },
    [busy]
  );

  // Instant Keyboard 1 / 2 / 3 / 4 input!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (stateRef.current.phase !== 'playing') return;
      const me = activePlayerRef.current;
      if (!me || me.finished) return;
      const q = stateRef.current.questions[me.currentIndex];
      if (!q) return;

      let idx = -1;
      if (e.key === '1' || e.code === 'Numpad1') idx = 0;
      else if (e.key === '2' || e.code === 'Numpad2') idx = 1;
      else if (e.key === '3' || e.code === 'Numpad3') idx = 2;
      else if (e.key === '4' || e.code === 'Numpad4') idx = 3;

      if (idx >= 0 && q.choices[idx] !== undefined) {
        e.preventDefault();
        void handleSelectChoice(q.choices[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectChoice]);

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

  const timeSec = (timeLeftMs / 1000).toFixed(1);
  const timePct = clamp((timeLeftMs / Math.max(1000, state.durationSec * 1000)) * 100, 0, 100);
  const isUrgent = timeLeftMs <= 10000 && state.phase === 'playing';
  const rivalProgressPct = clamp(
    Math.round(((rivalPlayer?.currentIndex ?? 0) / Math.max(1, state.questions.length)) * 100),
    0,
    100
  );
  const myAvatar = getAvatarById(activeHumanPlayer?.avatarId ?? 'peach');
  const rivalAvatar = getAvatarById(rivalPlayer?.avatarId ?? 'bunny');
  const winnerPlayer = state.players.find((p) => p.id === state.winnerId);

  return (
    <GameChromeV3
      preset="neon_arena"
      celebrate={state.phase === 'game_over' && !state.isDraw && state.winnerId === myPlayerId}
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
          <span className="text-sm">🔢</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-cyan-100 truncate">
            <span className="hidden md:inline">Tính Nhanh Siêu Tốc</span>
            <span className="md:hidden">Tính Nhanh</span>
          </span>
          <span className="rounded-full bg-cyan-500/25 border border-cyan-300/40 px-1.5 py-0.5 text-[10px] font-bold text-cyan-100 shrink-0">
            Ván {state.roundNumber}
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
      <div className="relative z-10 flex-1 min-h-0 flex flex-row gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT / CENTER: Electric Neon Quiz-Show Arena */}
        <section
          data-ui-slot="board"
          data-ui-label="Sàn Đấu Tính Nhanh"
          className="relative flex-1 min-w-0 h-full flex flex-col justify-between gap-1.5 sm:gap-2 rounded-2xl bg-[#0C1024]/92 border border-cyan-400/25 p-2 sm:p-3 overflow-hidden"
        >
          {/* Top Progress Strip: 45s Electric Countdown + Live Rival Race Bar */}
          <div className="shrink-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <div
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-black tabular-nums shrink-0 ${
                  isUrgent
                    ? 'bg-rose-500/30 border-rose-300 text-rose-100 animate-pulse'
                    : 'bg-cyan-500/20 border-cyan-300/45 text-cyan-100'
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                <span>{timeSec}s</span>
              </div>
              <div className="flex-1 h-2.5 rounded-full bg-slate-900 border border-white/10 overflow-hidden">
                <div
                  style={{ width: `${timePct}%` }}
                  className={`h-full rounded-full transition-all duration-100 ${
                    isUrgent
                      ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                      : 'bg-gradient-to-r from-cyan-400 via-sky-400 to-fuchsia-400'
                  }`}
                />
              </div>
              <span className="text-[11px] font-black text-amber-200 tabular-nums shrink-0">
                Câu #{Math.min(state.questions.length, (activeHumanPlayer?.currentIndex ?? 0) + 1)}/{state.questions.length}
              </span>
            </div>

            {/* Live Rival / Bot Race Strip */}
            {rivalPlayer && rivalPlayer.id !== activeHumanPlayer?.id && (
              <div className="flex items-center gap-2 rounded-xl bg-slate-900/85 border border-fuchsia-400/25 px-2.5 py-1">
                <span className="text-[11px] font-extrabold text-fuchsia-200 truncate shrink-0 max-w-[58%]">
                  {rivalPlayer.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer.name}{' '}
                  {rivalPlayer.finished
                    ? 'đã về đích!'
                    : `đang ở câu #${Math.min(state.questions.length, rivalPlayer.currentIndex + 1)}`}
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-black/50 overflow-hidden">
                  <div
                    style={{ width: `${rivalProgressPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-pink-400 transition-all duration-300"
                  />
                </div>
                <span className="text-[11px] font-black text-amber-300 tabular-nums shrink-0">
                  {rivalPlayer.score}đ
                </span>
              </div>
            )}
          </div>

          {/* Center Giant Equation Display Card */}
          <div
            className={`relative flex-1 min-h-0 rounded-2xl border-2 flex flex-col items-center justify-center px-3 py-2 transition-colors ${
              feedbackFlash?.kind === 'correct'
                ? 'bg-emerald-950/85 border-emerald-300'
                : feedbackFlash?.kind === 'wrong'
                  ? 'bg-rose-950/85 border-rose-400'
                  : 'bg-gradient-to-br from-[#131A38] via-[#19153E] to-[#111834] border-cyan-300/35'
            }`}
          >
            {/* Combo Multiplier Badge */}
            {(activeHumanPlayer?.streak ?? 0) >= 2 && (
              <div className="absolute top-2 right-2.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 text-[11px] font-black shadow animate-pulse">
                🔥 COMBO ×{Math.min(MATH_DUEL_MAX_COMBO, activeHumanPlayer?.streak ?? 1)}
              </div>
            )}

            {/* Instant Score Delta Pop */}
            {feedbackFlash && (
              <div
                key={feedbackFlash.key}
                className={`pointer-events-none absolute top-2 left-2.5 px-2 py-0.5 rounded-full text-xs font-black anim-tile-pop ${
                  feedbackFlash.kind === 'correct'
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {feedbackFlash.kind === 'correct' ? `+${feedbackFlash.points}đ ✅` : 'Sai rồi ❌'}
              </div>
            )}

            {currentQuestion ? (
              <div
                key={`eq-${currentQuestion.id}-${state.difficulty}-${state.roundNumber}`}
                className="text-center anim-tile-pop"
              >
                <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-widest text-cyan-300/80 mb-0.5">
                  {isLocalHotseat ? `Lượt ${activeHumanPlayer?.name}` : 'Tính nhanh nào!'}
                </div>
                <div className="text-3xl sm:text-5xl [@media(min-height:520px)]:text-6xl font-black tracking-tight text-white tabular-nums">
                  {currentQuestion.expression}
                </div>
              </div>
            ) : (
              <div className="text-center space-y-1">
                <div className="text-2xl">🏁</div>
                <div className="text-sm sm:text-base font-black text-amber-200">
                  {state.phase === 'game_over'
                    ? 'Đã tổng kết kết quả!'
                    : 'Hoàn thành lượt! Đang chờ đối thủ...'}
                </div>
              </div>
            )}

            {/* 1.4s Zero-Blur Combo Callout Ribbon */}
            {calloutRibbon && (
              <div
                key={`math-callout-${calloutRibbon.key}`}
                className={`pointer-events-none absolute -bottom-2.5 left-1/2 -translate-x-1/2 z-30 px-4 py-1 rounded-full text-xs sm:text-sm font-black shadow-xl border anim-tile-pop whitespace-nowrap ${
                  calloutRibbon.tier === 'genius'
                    ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-fuchsia-400 text-slate-950 border-white'
                    : calloutRibbon.tier === 'combo5'
                      ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 border-white'
                      : 'bg-gradient-to-r from-amber-500 to-rose-500 text-white border-amber-200'
                }`}
              >
                {calloutRibbon.text}
              </div>
            )}
          </div>

          {/* Bottom 4 Huge Thumb-Friendly Answer Pads */}
          <div className="shrink-0 grid grid-cols-2 gap-1.5 sm:gap-2.5">
            {(currentQuestion?.choices ?? [0, 0, 0, 0]).map((choiceVal, idx) => (
              <button
                key={`${currentQuestion?.id ?? 'none'}-opt-${idx}`}
                type="button"
                disabled={!currentQuestion || state.phase !== 'playing' || busy}
                onClick={() => void handleSelectChoice(choiceVal)}
                className={`relative h-12 sm:h-14 [@media(min-height:520px)]:h-16 rounded-2xl bg-gradient-to-br border-2 flex items-center justify-center font-black text-xl sm:text-2xl [@media(min-height:520px)]:text-3xl text-white tabular-nums shadow-lg active:scale-95 disabled:opacity-40 transition cursor-pointer ${
                  PAD_ACCENTS[idx % PAD_ACCENTS.length]
                }`}
              >
                <span className="absolute top-1.5 left-2 px-1.5 py-0.5 rounded-md bg-black/40 border border-white/15 text-[10px] font-black text-white/80 leading-none">
                  {idx + 1}
                </span>
                <span>{currentQuestion ? choiceVal : '—'}</span>
              </button>
            ))}
          </div>

          {/* Floating couple reactions */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-10 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/90 border border-cyan-300/45 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Game Over Overlay */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-3">
              <div className="w-full max-w-sm rounded-2xl bg-[#131A38] border-2 border-cyan-300/55 p-4 text-center shadow-2xl">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/50 text-amber-300 mx-auto mb-1">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  {state.isDraw
                    ? '🤝 Hòa Nhau Siêu Đỉnh!'
                    : `🏆 ${winnerPlayer?.name ?? 'Người thắng'} Vô Địch!`}
                </h2>
                <p className="mt-1 text-xs text-cyan-200/90 font-semibold">
                  {state.winReason ?? state.statusText}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {state.players.map((p) => (
                    <div
                      key={p.id}
                      className={`rounded-xl px-2.5 py-2 border ${
                        p.id === state.winnerId
                          ? 'bg-amber-400/20 border-amber-300/70'
                          : 'bg-black/35 border-white/15'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold text-white truncate">{p.name}</div>
                      <div className="text-base font-black text-amber-300 tabular-nums">
                        {p.score}đ
                      </div>
                      <div className="text-[10px] text-cyan-100/80">
                        ✅{p.correctCount} · ❌{p.wrongCount} · 🔥×{p.maxStreak}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3.5 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void onAction({
                        type: 'REMATCH',
                        playerId: activeHumanPlayer?.id ?? myPlayerId,
                      })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Chơi Ván Mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT SIDEBAR: Scoreboard, 3 Difficulty Pills, Reactions & Controls */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bảng Điểm & Độ Khó"
          className="w-[210px] sm:w-[248px] lg:w-[280px] shrink-0 h-full flex flex-col gap-1.5 pb-11 min-h-0 overflow-hidden"
        >
          {/* Dual Scorecards */}
          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            <div className="rounded-xl bg-[#101630]/95 border border-cyan-400/40 px-2 py-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-cyan-100 truncate">
                  {myAvatar.emoji} {activeHumanPlayer?.name ?? 'Bạn'}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-base font-black text-white tabular-nums">
                  {activeHumanPlayer?.score ?? 0}đ
                </span>
                <span className="text-[10px] font-bold text-amber-300 tabular-nums">
                  🔥×{activeHumanPlayer?.streak ?? 0}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-cyan-200/80 tabular-nums">
                ✅{activeHumanPlayer?.correctCount ?? 0} · ❌{activeHumanPlayer?.wrongCount ?? 0}
              </div>
            </div>

            <div className="rounded-xl bg-[#101630]/95 border border-fuchsia-400/40 px-2 py-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-fuchsia-100 truncate">
                  {rivalPlayer?.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer?.name ?? 'Đối thủ'}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-base font-black text-white tabular-nums">
                  {rivalPlayer?.score ?? 0}đ
                </span>
                <span className="text-[10px] font-bold text-amber-300 tabular-nums">
                  🔥×{rivalPlayer?.streak ?? 0}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-fuchsia-200/80 tabular-nums">
                ✅{rivalPlayer?.correctCount ?? 0} · ❌{rivalPlayer?.wrongCount ?? 0}
              </div>
            </div>
          </div>

          {/* 3 Difficulty Selector Pills */}
          <div className="rounded-xl bg-[#101630]/95 border border-cyan-300/25 p-1.5 shrink-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-200/80 mb-1 flex items-center gap-1">
              <Zap className="h-3 w-3 text-amber-300" />
              <span>Độ Khó Phép Tính</span>
            </div>
            <div className="flex items-center gap-1">
              {DIFFICULTY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    void onAction({
                      type: 'CHANGE_DIFFICULTY',
                      playerId: activeHumanPlayer?.id ?? myPlayerId,
                      difficulty: opt.id,
                    })
                  }
                  className={`${
                    opt.id === 'hard' ? 'flex-1 px-1.5' : 'shrink-0 px-2'
                  } py-1 rounded-lg text-[10px] font-black transition cursor-pointer text-center whitespace-nowrap ${
                    state.difficulty === opt.id
                      ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow'
                      : 'bg-white/10 text-cyan-100/80 hover:bg-white/20'
                  }`}
                >
                  {opt.emoji} {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Status & Quick Controls */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#101630]/95 border border-cyan-300/20 px-2 py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[18px] text-[11px] font-semibold text-cyan-100/90 leading-snug truncate"
              title={state.statusText}
            >
              {state.statusText}
            </p>

            <p className="text-[10px] text-cyan-200/70 leading-tight shrink-0">
              Phím tắt <strong className="text-white">1 / 2 / 3 / 4</strong> để bấm đáp án tức thì!
            </p>

            <div className="mt-1 flex items-center gap-1 shrink-0">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="flex-1 min-w-[28px] rounded-lg bg-white/10 py-0.5 text-sm hover:bg-white/20 active:scale-90 transition cursor-pointer"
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
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-cyan-100 hover:bg-white/20 transition cursor-pointer"
              >
                <MessageCircleHeart className="h-3.5 w-3.5 text-rose-300" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  void onAction({
                    type: 'REMATCH',
                    playerId: activeHumanPlayer?.id ?? myPlayerId,
                  })
                }
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-500/25 border border-cyan-300/35 px-2.5 py-1 text-[11px] font-bold text-cyan-100 hover:bg-cyan-500/35 transition cursor-pointer"
                title="Ván mới"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Mới
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div className="fixed inset-0 z-40 flex items-center justify-end bg-slate-950/60 p-2">
          <div className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#101630] border border-cyan-300/35 p-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-cyan-300/20">
              <span className="text-xs font-extrabold text-cyan-100">💬 Chat Hai Đứa</span>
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
                <div className="text-center text-cyan-200/60 py-6">
                  Xem ai tính nhẩm siêu tốc hơn nào! 🔢
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/30 px-2 py-1">
                    <span className="font-bold text-cyan-300">{msg.senderName}: </span>
                    <span className="text-cyan-50">{msg.text}</span>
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
                className="flex-1 rounded-lg bg-black/40 border border-cyan-300/25 px-2.5 py-1.5 text-xs text-white placeholder:text-cyan-200/45 focus:outline-none focus:border-cyan-300"
              />
              <button
                type="submit"
                className="rounded-lg bg-cyan-400 px-2.5 text-slate-950 font-bold hover:brightness-110 cursor-pointer"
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
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#101630] border border-cyan-300/40 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-cyan-300/20">
              <h3 className="text-sm font-black text-cyan-100">🔢 Luật Chơi Tính Nhanh Siêu Tốc</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-cyan-100/90 leading-relaxed">
              <li>• Cả hai cùng đua trên <strong>40 phép tính giống hệt nhau</strong> trong <strong>{state.durationSec} giây</strong>!</li>
              <li>• Đáp đúng cộng <strong>+10 × Combo</strong> (tối đa ×5 = +50đ mỗi câu!). Trả lời sai bị đặt lại chuỗi Combo.</li>
              <li>• Cán đích hết 40 câu nhận ngay <strong>+50đ thưởng tốc độ</strong>!</li>
              <li>• Có thể bấm trực tiếp 4 ô đáp án hoặc nhấn phím <strong>1 / 2 / 3 / 4</strong> siêu nhanh!</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Bứt tốc thôi! ⚡
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
