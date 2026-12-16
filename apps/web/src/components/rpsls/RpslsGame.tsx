import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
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
  RPSLS_BLUFF_PRESETS_CLASSIC,
  RPSLS_BLUFF_PRESETS_ELEMENTS,
  RPSLS_CHOICES,
  getAllowedRpslsChoices,
  getRpslsChoiceMeta,
  getRpslsPlayer,
  type RpslsAction,
  type RpslsChoice,
  type RpslsChoiceMeta,
  type RpslsMode,
  type RpslsPlayer,
  type RpslsState,
} from '../../../../../packages/shared/src/games/rpsls/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameChromeV3 } from '../shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface RpslsGameProps {
  snapshot: RoomSnapshot;
  state: RpslsState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: RpslsAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const CHOICE_BUTTON_STYLES: Record<
  RpslsChoiceMeta['accent'],
  { idle: string; ring: string; badge: string }
> = {
  rose: {
    idle: 'from-rose-500/30 via-pink-600/25 to-rose-950/60 border-rose-400/50 hover:border-rose-300 hover:from-rose-500/45',
    ring: 'ring-rose-400/60',
    badge: 'bg-rose-500/30 text-rose-100 border-rose-300/40',
  },
  amber: {
    idle: 'from-amber-500/30 via-orange-600/25 to-amber-950/60 border-amber-400/50 hover:border-amber-300 hover:from-amber-500/45',
    ring: 'ring-amber-400/60',
    badge: 'bg-amber-500/30 text-amber-100 border-amber-300/40',
  },
  sky: {
    idle: 'from-sky-500/30 via-cyan-600/25 to-sky-950/60 border-sky-400/50 hover:border-sky-300 hover:from-sky-500/45',
    ring: 'ring-sky-400/60',
    badge: 'bg-sky-500/30 text-sky-100 border-sky-300/40',
  },
  emerald: {
    idle: 'from-emerald-500/30 via-teal-600/25 to-emerald-950/60 border-emerald-400/50 hover:border-emerald-300 hover:from-emerald-500/45',
    ring: 'ring-emerald-400/60',
    badge: 'bg-emerald-500/30 text-emerald-100 border-emerald-300/40',
  },
  violet: {
    idle: 'from-violet-500/30 via-fuchsia-600/25 to-violet-950/60 border-violet-400/50 hover:border-violet-300 hover:from-violet-500/45',
    ring: 'ring-violet-400/60',
    badge: 'bg-violet-500/30 text-violet-100 border-violet-300/40',
  },
};

const COUNTDOWN_LABELS = ['3', '2', '1', 'BÙM!'] as const;

export function RpslsGame({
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
}: RpslsGameProps) {
  const [busy, setBusy] = useState(false);
  const [countdownStep, setCountdownStep] = useState<0 | 1 | 2 | 3>(3);
  const [calloutRibbon, setCalloutRibbon] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [readChatCount, setReadChatCount] = useState(snapshot.chat.length);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);

  const lastAnimatedRoundRef = useRef<number>(0);
  const celebratedMatchRef = useRef<string | null>(null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const calloutTimerRef = useRef<number | null>(null);
  const countdownTimersRef = useRef<number[]>([]);

  const isHost = snapshot.hostId === myPlayerId;
  const isLocalHotSeat =
    mode === 'local' &&
    state.players.length >= 2 &&
    state.players.every((p) => !p.isBot);

  const leftPlayer: RpslsPlayer | undefined = useMemo(() => {
    if (isLocalHotSeat) return state.players[0];
    return getRpslsPlayer(state, myPlayerId) ?? state.players[0];
  }, [isLocalHotSeat, myPlayerId, state]);

  const rightPlayer: RpslsPlayer | undefined = useMemo(() => {
    if (!leftPlayer) return state.players[1];
    return state.players.find((p) => p.id !== leftPlayer.id) ?? state.players[1];
  }, [leftPlayer, state.players]);

  const actingPlayer: RpslsPlayer | undefined = useMemo(() => {
    if (isLocalHotSeat && state.phase === 'choosing') {
      const pendingHuman = state.players.find(
        (p) => !p.isBot && !state.submissions[p.id],
      );
      return pendingHuman ?? state.players[0];
    }
    return leftPlayer;
  }, [isLocalHotSeat, leftPlayer, state.phase, state.players, state.submissions]);

  const allowedChoices = useMemo(
    () => getAllowedRpslsChoices(state.mode).map((id) => getRpslsChoiceMeta(id)),
    [state.mode],
  );

  const bluffPresets = useMemo(
    () =>
      state.mode === 'elements5'
        ? RPSLS_BLUFF_PRESETS_ELEMENTS
        : RPSLS_BLUFF_PRESETS_CLASSIC,
    [state.mode],
  );

  const isGameOver = state.phase === 'game_over';
  const isReveal = state.phase === 'reveal';
  const isCountingDown = isReveal && countdownStep < 3;
  const isWinner = isGameOver && state.winnerId === leftPlayer?.id;
  const unreadChatCount = showChat ? 0 : Math.max(0, snapshot.chat.length - readChatCount);

  const matchPendingGameOver = useMemo(
    () => state.players.some((p) => p.wins >= state.targetWins),
    [state.players, state.targetWins],
  );

  const clearCountdownTimers = useCallback(() => {
    for (const id of countdownTimersRef.current) {
      window.clearTimeout(id);
    }
    countdownTimersRef.current = [];
  }, []);

  const showRibbon = useCallback((text: string) => {
    setCalloutRibbon(text);
    if (calloutTimerRef.current !== null) {
      window.clearTimeout(calloutTimerRef.current);
    }
    calloutTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      calloutTimerRef.current = null;
    }, 1400);
  }, []);

  // Fullscreen sync
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      clearCountdownTimers();
      if (calloutTimerRef.current !== null) {
        window.clearTimeout(calloutTimerRef.current);
      }
    };
  }, [clearCountdownTimers]);

  // Mark chat read while open
  useEffect(() => {
    if (showChat) {
      setReadChatCount(snapshot.chat.length);
    }
  }, [showChat, snapshot.chat.length]);

  // Floating reactions feed
  useEffect(() => {
    const reactions: ReactionEvent[] = snapshot.recentReactions ?? [];
    for (const r of reactions.slice(-6)) {
      if (seenReactionIdsRef.current.has(r.id)) continue;
      seenReactionIdsRef.current.add(r.id);
      const item = {
        id: r.id,
        emoji: r.emoji,
        playerName: r.senderName,
        leftPct: 18 + Math.floor(Math.random() * 64),
      };
      setFloatingReactions((prev) => [...prev.slice(-6), item]);
      soundManager.playReaction();
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((x) => x.id !== r.id));
      }, 2200);
    }
  }, [snapshot.recentReactions]);

  // Trigger dramatic 3-2-1 BÙM! shaking fists countdown on each new reveal round
  useEffect(() => {
    if (state.phase === 'choosing') {
      clearCountdownTimers();
      setCountdownStep(3);
      if (state.roundNumber === 1 && state.history.length === 0) {
        lastAnimatedRoundRef.current = 0;
      }
      return;
    }

    if (state.phase === 'reveal' && state.lastOutcome) {
      const roundNum = state.lastOutcome.roundNumber;
      if (lastAnimatedRoundRef.current === roundNum) return;
      lastAnimatedRoundRef.current = roundNum;

      clearCountdownTimers();
      setCountdownStep(0);
      soundManager.playStone();
      triggerHaptic('light');

      const t1 = window.setTimeout(() => {
        setCountdownStep(1);
        soundManager.playStone();
        triggerHaptic('light');
      }, 190);

      const t2 = window.setTimeout(() => {
        setCountdownStep(2);
        soundManager.playStone();
        triggerHaptic('medium');
      }, 380);

      const t3 = window.setTimeout(() => {
        setCountdownStep(3);
        const outcome = state.lastOutcome;
        if (outcome) {
          showRibbon(outcome.calloutText);
          if (outcome.isDraw) {
            soundManager.playCardDeal();
            triggerHaptic('medium');
          } else if (outcome.winnerId === leftPlayer?.id || isLocalHotSeat) {
            soundManager.playBigHit();
            triggerHaptic('success');
            void confetti({
              particleCount: 36,
              spread: 62,
              origin: { y: 0.58 },
              disableForReducedMotion: true,
            });
          } else {
            soundManager.playAlert();
            triggerHaptic('medium');
          }
        }
      }, 580);

      countdownTimersRef.current = [t1, t2, t3];
    }
  }, [
    clearCountdownTimers,
    isLocalHotSeat,
    leftPlayer?.id,
    showRibbon,
    state.history.length,
    state.lastOutcome,
    state.phase,
    state.roundNumber,
  ]);

  // Match celebration confetti on game_over
  useEffect(() => {
    if (state.phase !== 'game_over' || !state.winnerId) {
      celebratedMatchRef.current = null;
      return;
    }
    const key = `${state.winnerId}-${state.roundNumber}-${state.updatedAt}`;
    if (celebratedMatchRef.current === key) return;
    celebratedMatchRef.current = key;

    if (state.winnerId === leftPlayer?.id || isLocalHotSeat) {
      soundManager.playWin();
      triggerHaptic('success');
      void confetti({
        particleCount: 85,
        spread: 85,
        origin: { y: 0.55 },
        disableForReducedMotion: true,
      });
    } else {
      soundManager.playAlert();
    }
  }, [isLocalHotSeat, leftPlayer?.id, state.phase, state.roundNumber, state.updatedAt, state.winnerId]);

  const dispatchAction = useCallback(
    async (action: RpslsAction) => {
      if (busy) return;
      setBusy(true);
      try {
        await onAction(action);
      } finally {
        setBusy(false);
      }
    },
    [busy, onAction],
  );

  const handleChoose = useCallback(
    (choice: RpslsChoice) => {
      if (!actingPlayer || state.phase !== 'choosing' || state.submissions[actingPlayer.id]) {
        return;
      }
      soundManager.playStone();
      triggerHaptic('light');
      void dispatchAction({
        type: 'SUBMIT_CHOICE',
        playerId: actingPlayer.id,
        choice,
      });
    },
    [actingPlayer, dispatchAction, state.phase, state.submissions],
  );

  const handleBluff = useCallback(
    (text: string) => {
      if (!actingPlayer || state.phase !== 'choosing') return;
      soundManager.playReaction();
      triggerHaptic('light');
      void dispatchAction({
        type: 'SEND_BLUFF',
        playerId: actingPlayer.id,
        text,
      });
    },
    [actingPlayer, dispatchAction, state.phase],
  );

  const skipCountdown = useCallback(() => {
    clearCountdownTimers();
    setCountdownStep(3);
    if (state.lastOutcome) {
      showRibbon(state.lastOutcome.calloutText);
    }
  }, [clearCountdownTimers, showRibbon, state.lastOutcome]);

  const handleNextRound = useCallback(() => {
    const actorId = actingPlayer?.id ?? myPlayerId;
    if (state.phase !== 'reveal') return;
    if (isCountingDown) {
      skipCountdown();
      return;
    }
    soundManager.playCardDeal();
    void dispatchAction({ type: 'NEXT_ROUND', playerId: actorId });
  }, [actingPlayer?.id, dispatchAction, isCountingDown, myPlayerId, skipCountdown, state.phase]);

  const handleSwitchMode = useCallback(
    (nextMode: RpslsMode) => {
      if (nextMode === state.mode) return;
      const actorId = actingPlayer?.id ?? myPlayerId;
      soundManager.playCorrect();
      showRibbon(nextMode === 'elements5' ? '⚡ 5 NGUYÊN TỐ!' : '✌️ 3 CỬA CỔ ĐIỂN!');
      void dispatchAction({ type: 'SWITCH_MODE', playerId: actorId, mode: nextMode });
    },
    [actingPlayer?.id, dispatchAction, myPlayerId, showRibbon, state.mode],
  );

  const handleRematch = useCallback(() => {
    const actorId = actingPlayer?.id ?? myPlayerId;
    soundManager.playCorrect();
    void dispatchAction({ type: 'REMATCH', playerId: actorId });
  }, [actingPlayer?.id, dispatchAction, myPlayerId]);

  // Keyboard controls: 1-5 to pick choice, Enter/Space to advance reveal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || showRules || showChat) return;

      if (state.phase === 'choosing') {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < allowedChoices.length) {
          e.preventDefault();
          handleChoose(allowedChoices[idx].id);
        }
      } else if (state.phase === 'reveal' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [allowedChoices, handleChoose, handleNextRound, showChat, showRules, state.phase]);

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const actingLocked = Boolean(actingPlayer && state.submissions[actingPlayer.id]);
  const winnerPlayer = state.winnerId ? getRpslsPlayer(state, state.winnerId) : null;

  const renderPodium = (player: RpslsPlayer | undefined, side: 'left' | 'right') => {
    if (!player) return null;
    const avatar = getAvatarById(player.avatarId);
    const hasLocked = Boolean(state.submissions[player.id]);
    const revealedChoiceId =
      (isReveal || isGameOver) && !isCountingDown ? state.lastOutcome?.choices[player.id] : undefined;
    const revealedMeta = revealedChoiceId ? getRpslsChoiceMeta(revealedChoiceId) : null;
    const isRoundWinner =
      (isReveal || isGameOver) && !isCountingDown && state.lastOutcome?.winnerId === player.id;
    const isRoundLoser =
      (isReveal || isGameOver) && !isCountingDown && state.lastOutcome?.loserId === player.id;
    const isMyOwnLockedPreview =
      !isLocalHotSeat &&
      state.phase === 'choosing' &&
      player.id === myPlayerId &&
      Boolean(state.submissions[player.id]);
    const myOwnMeta = isMyOwnLockedPreview
      ? getRpslsChoiceMeta(state.submissions[player.id])
      : null;

    return (
      <div
        className={`relative flex-1 min-w-0 h-full rounded-2xl border px-2.5 py-2 sm:px-4 sm:py-3 flex flex-col justify-between transition-all duration-200 ${
          isRoundWinner
            ? 'bg-gradient-to-b from-amber-500/25 via-fuchsia-900/55 to-slate-950/90 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.35)]'
            : isRoundLoser
              ? 'bg-slate-950/75 border-white/10 opacity-75'
              : hasLocked && state.phase === 'choosing'
                ? 'bg-gradient-to-b from-emerald-500/18 via-indigo-950/75 to-slate-950/90 border-emerald-400/55'
                : 'bg-gradient-to-b from-indigo-950/70 to-slate-950/90 border-white/15'
        }`}
      >
        {/* Top Row: Avatar, Name, Win Pips + Bluff Speech Bubble & Streak */}
        <div
          className={`flex items-center justify-between gap-1.5 shrink-0 ${
            side === 'right' ? 'flex-row-reverse text-right' : ''
          }`}
        >
          <div
            className={`flex items-center gap-1.5 min-w-0 ${
              side === 'right' ? 'flex-row-reverse' : ''
            }`}
          >
            <div
              className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-base sm:text-xl border border-white/25 shrink-0"
              style={{ backgroundColor: `${player.color}33` }}
            >
              {avatar.emoji}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-[11px] sm:text-sm font-black text-white truncate">
                  {player.name}
                </span>
                {player.isBot && (
                  <span className="px-1 py-0.2 rounded bg-white/10 text-[9px] font-bold text-indigo-200">
                    BOT
                  </span>
                )}
              </div>
              <div
                className={`flex items-center gap-1 mt-0.5 ${
                  side === 'right' ? 'justify-end' : 'justify-start'
                }`}
              >
                {Array.from({ length: state.targetWins }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border transition-all ${
                      idx < player.wins
                        ? 'bg-amber-400 border-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.75)]'
                        : 'bg-white/10 border-white/20'
                    }`}
                  />
                ))}
                <span className="text-[10px] sm:text-xs font-extrabold text-amber-200 ml-0.5">
                  {player.wins}/{state.targetWins}
                </span>
              </div>
            </div>
          </div>

          <div
            className={`flex items-center gap-1 shrink-0 ${
              side === 'right' ? 'flex-row-reverse' : ''
            }`}
          >
            {player.bluffText && state.phase === 'choosing' && (
              <div
                title={player.bluffText}
                className="shrink-0 max-w-[145px] sm:max-w-[180px] px-2 py-0.5 rounded-full bg-fuchsia-600/95 border border-fuchsia-200/80 text-[10px] sm:text-[11px] leading-tight font-extrabold text-white shadow-md truncate anim-tile-pop"
              >
                {player.bluffText}
              </div>
            )}
            {player.streak >= 2 && (
              <span className="px-1.5 py-0.5 rounded-full bg-orange-500/30 border border-orange-300/60 text-[10px] font-black text-orange-100 shrink-0">
                🔥 ×{player.streak}
              </span>
            )}
          </div>
        </div>

        {/* Center Stage: Giant Shaking Fist / Revealed Choice */}
        <div className="relative flex-1 min-h-0 flex flex-col items-center justify-center my-0.5">

          {isCountingDown ? (
            <div
              className={`text-4xl sm:text-6xl lg:text-7xl select-none leading-none ${
                side === 'left' ? 'rpsls-fist-left' : 'rpsls-fist-right'
              }`}
              aria-label="Đang tung chiêu"
            >
              ✊
            </div>
          ) : revealedMeta ? (
            <div className="flex flex-col items-center rpsls-reveal-pop">
              <div
                className={`text-4xl sm:text-6xl lg:text-7xl select-none leading-none transition-transform ${
                  isRoundWinner
                    ? 'scale-110 drop-shadow-[0_0_20px_rgba(251,191,36,0.85)]'
                    : isRoundLoser
                      ? 'scale-90 opacity-75'
                      : ''
                }`}
              >
                {revealedMeta.emoji}
              </div>
              <span
                className={`mt-1 px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-black border ${
                  isRoundWinner
                    ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                    : 'bg-white/10 border-white/20 text-white/90'
                }`}
              >
                {revealedMeta.name}
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <div
                className={`w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-2xl border-2 flex items-center justify-center text-2xl sm:text-4xl transition-all ${
                  hasLocked
                    ? 'bg-emerald-500/20 border-emerald-300/70 shadow-[0_0_16px_rgba(52,211,153,0.35)]'
                    : 'bg-white/5 border-dashed border-white/25'
                }`}
              >
                {hasLocked ? '🔒' : '⏳'}
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-extrabold border ${
                  hasLocked
                    ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                    : 'bg-white/10 border-white/15 text-slate-300'
                }`}
              >
                {hasLocked
                  ? myOwnMeta
                    ? `🔒 Đã khóa (${myOwnMeta.emoji} ${myOwnMeta.name})`
                    : '🔒 Đã khóa'
                  : '⏳ Đang chọn'}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <GameChromeV3
      preset="neon_arena"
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
              <span className="hidden md:inline">Sảnh</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-amber-200 truncate">
            <span>✌️</span>
            <span className="hidden md:inline">Kéo Búa Bao Siêu Cấp</span>
            <span className="hidden min-[440px]:inline md:hidden">Kéo Búa Bao</span>
            <span className="hidden md:inline px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-fuchsia-500/25 border border-fuchsia-300/45 text-fuchsia-100 shrink-0">
            Hiệp {state.roundNumber} · BO{state.targetWins * 2 - 1}
          </span>
          <span className="hidden md:inline-flex px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-300/45 text-amber-100 shrink-0">
            {state.mode === 'elements5' ? '5 Nguyên Tố' : '3 Cửa Cổ Điển'}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            title="Chép link mời"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật chơi 5 Nguyên Tố"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            title="Trò chuyện"
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-[9px] font-black text-white flex items-center justify-center">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-rose-300" />
            )}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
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
      <style>{`
        @keyframes rpslsFistLeft {
          0%, 100% { transform: translateY(0) rotate(12deg); }
          50% { transform: translateY(-16px) rotate(-14deg) scale(1.08); }
        }
        @keyframes rpslsFistRight {
          0%, 100% { transform: translateY(0) scaleX(-1) rotate(12deg); }
          50% { transform: translateY(-16px) scaleX(-1) rotate(-14deg) scale(1.08); }
        }
        @keyframes rpslsRevealPop {
          0% { transform: scale(0.45) rotate(-10deg); opacity: 0.2; }
          70% { transform: scale(1.12) rotate(3deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        .rpsls-fist-left { animation: rpslsFistLeft 190ms ease-in-out infinite; }
        .rpsls-fist-right { animation: rpslsFistRight 190ms ease-in-out infinite; }
        .rpsls-reveal-pop { animation: rpslsRevealPop 280ms cubic-bezier(0.22, 1, 0.36, 1) forwards; }
      `}</style>

      <div className="h-full min-h-0 flex flex-col gap-1.5 sm:gap-2 p-1.5 sm:p-2.5 overflow-hidden relative">
        {/* Floating Reactions Layer */}
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              className="absolute bottom-20 animate-bounce text-center"
              style={{ left: `${r.leftPct}%` }}
            >
              <div className="text-2xl sm:text-3xl drop-shadow">{r.emoji}</div>
              <div className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-950/90 border border-white/15 text-white/90">
                {r.playerName}
              </div>
            </div>
          ))}
        </div>

        {/* SLOT 1: DUEL ARENA STAGE */}
        <section
          data-ui-slot="board"
          onClick={() => {
            if (isCountingDown) {
              skipCountdown();
            }
          }}
          className="relative flex-1 min-h-0 rounded-2xl border border-fuchsia-400/25 bg-gradient-to-b from-[#1a0f33]/92 via-[#120b24]/95 to-[#0b0717]/95 p-2 sm:p-3 flex flex-col justify-between overflow-hidden"
        >
          {/* Compact Round History Strip (Desktop / Medium heights) */}
          {state.history.length > 0 && (
            <div className="hidden sm:flex items-center justify-center gap-1 mb-1.5 shrink-0 overflow-hidden">
              {state.history.slice(-8).map((item) => {
                const cLeft = leftPlayer ? item.choices[leftPlayer.id] : undefined;
                const cRight = rightPlayer ? item.choices[rightPlayer.id] : undefined;
                const leftWon = item.winnerId === leftPlayer?.id;
                return (
                  <span
                    key={item.roundNumber}
                    title={`Hiệp ${item.roundNumber}: ${item.flavorText}`}
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${
                      item.isDraw
                        ? 'bg-slate-800/80 border-slate-500/40 text-slate-200'
                        : leftWon
                          ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-100'
                          : 'bg-rose-500/20 border-rose-400/45 text-rose-100'
                    }`}
                  >
                    {cLeft ? getRpslsChoiceMeta(cLeft).emoji : '?'}
                    <span className="mx-0.5 opacity-60">v</span>
                    {cRight ? getRpslsChoiceMeta(cRight).emoji : '?'}
                  </span>
                );
              })}
            </div>
          )}

          {/* Dual Duelist Podiums + Central VS / Countdown Badge */}
          <div className="relative flex-1 min-h-0 flex items-stretch gap-2 sm:gap-3">
            {renderPodium(leftPlayer, 'left')}

            {/* Center VS / Countdown Orb */}
            <div className="shrink-0 flex flex-col items-center justify-center px-0.5 sm:px-1 z-10">
              <div
                className={`w-10 h-10 sm:w-14 sm:h-14 rounded-full border-2 flex items-center justify-center font-black transition-all ${
                  isCountingDown
                    ? 'bg-amber-400 text-slate-950 border-white text-base sm:text-xl scale-110 shadow-[0_0_24px_rgba(251,191,36,0.9)]'
                    : isReveal
                      ? 'bg-fuchsia-600/90 text-white border-fuchsia-200 text-xs sm:text-sm shadow-[0_0_18px_rgba(217,70,239,0.65)]'
                      : 'bg-indigo-950/95 text-amber-200 border-amber-300/50 text-xs sm:text-sm'
                }`}
              >
                {isCountingDown ? (
                  <span>{COUNTDOWN_LABELS[countdownStep]}</span>
                ) : (
                  <Swords className="w-4 h-4 sm:w-6 sm:h-6" />
                )}
              </div>
              {isReveal && !isCountingDown && state.lastOutcome && (
                <div className="mt-1.5 max-w-[110px] sm:max-w-[180px] text-center px-2 py-0.5 rounded-lg bg-slate-950/90 border border-amber-300/40 text-[10px] sm:text-xs font-extrabold text-amber-100 leading-tight">
                  {state.lastOutcome.flavorText}
                </div>
              )}
            </div>

            {renderPodium(rightPlayer, 'right')}
          </div>

          {/* 1.4s Zero-Blur Callout Ribbon (bottom-centered, never overlaps header HUD) */}
          {calloutRibbon && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-500 via-fuchsia-600 to-rose-500 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
              {calloutRibbon}
            </div>
          )}
        </section>

        {/* SLOT 2: CHOICE DECK, BLUFF BAR, MODE SWITCHER & REVEAL CTA */}
        <section
          data-ui-slot="controls"
          className="shrink-0 rounded-2xl border border-white/15 bg-[#120b24]/95 px-2 py-1.5 sm:px-3 sm:py-2 flex flex-col gap-1.5"
        >
          {/* Top Utility Strip: Mode Toggle + Bluff Chips + Quick Reactions (0px overlap at 667x375) */}
          <div className="flex items-center justify-between gap-1.5 flex-nowrap min-w-0">
            {/* Mode Switcher */}
            <div className="inline-flex items-center rounded-xl bg-slate-950/90 border border-white/15 p-0.5 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSwitchMode('classic3')}
                className={`px-1.5 min-[740px]:px-2 py-0.5 rounded-lg text-[10px] min-[740px]:text-xs font-extrabold whitespace-nowrap transition cursor-pointer ${
                  state.mode === 'classic3'
                    ? 'bg-fuchsia-600 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                ✌️ 3 Cửa
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSwitchMode('elements5')}
                className={`px-1.5 min-[740px]:px-2 py-0.5 rounded-lg text-[10px] min-[740px]:text-xs font-extrabold whitespace-nowrap transition cursor-pointer ${
                  state.mode === 'elements5'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <span className="hidden min-[740px]:inline">🖖 5 Nguyên Tố</span>
                <span className="min-[740px]:hidden">🖖 5 Cửa</span>
              </button>
            </div>

            {/* 1-Tap Mind-Game Bluff Pills (justify-start prevents left overflow collision over mode switcher) */}
            <div className="flex items-center gap-1 overflow-x-auto min-w-0 flex-1 justify-start min-[740px]:justify-center">
              {state.phase === 'choosing' ? (
                bluffPresets.slice(0, 4).map((text) => (
                  <button
                    key={text}
                    type="button"
                    disabled={busy}
                    onClick={() => handleBluff(text)}
                    className="shrink-0 px-2 py-0.5 rounded-full bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-300/35 text-[10px] min-[740px]:text-[11px] font-bold text-fuchsia-100 whitespace-nowrap transition cursor-pointer"
                  >
                    {text}
                  </button>
                ))
              ) : state.mode === 'elements5' ? (
                <div className="shrink-0 px-2.5 py-0.5 rounded-full bg-violet-500/20 border border-violet-300/35 text-[10px] min-[740px]:text-[11px] font-bold text-violet-100 whitespace-nowrap">
                  ✂️&gt;🖐️🦎 · ✊&gt;✂️🦎 · 🖐️&gt;✊🖖 · 🦎&gt;🖖🖐️ · 🖖&gt;✂️✊
                </div>
              ) : (
                <div className="shrink-0 px-2.5 py-0.5 rounded-full bg-white/5 border border-white/15 text-[10px] min-[740px]:text-[11px] font-bold text-slate-200 whitespace-nowrap">
                  {state.statusText}
                </div>
              )}
            </div>

            {/* Compact Quick Emoji Reactions */}
            <div className="hidden md:flex items-center gap-0.5 shrink-0">
              {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="w-6 h-6 rounded-lg bg-white/5 hover:bg-white/20 text-xs flex items-center justify-center cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* 5-Element Cheat Pill during Choosing (compact single line) */}
          {state.phase === 'choosing' && state.mode === 'elements5' && (
            <div className="hidden min-[520px]:flex items-center justify-center gap-2 text-[10px] font-bold text-violet-200/90">
              <span>Luật nhanh:</span>
              <span>✂️&gt;🖐️🦎</span>
              <span>✊&gt;✂️🦎</span>
              <span>🖐️&gt;✊🖖</span>
              <span>🦎&gt;🖖🖐️</span>
              <span>🖖&gt;✂️✊</span>
            </div>
          )}

          {/* Main Interactive Area: Choice Deck / Locked Wait / Reveal CTA */}
          {state.phase === 'choosing' && (
            <div className="flex flex-col gap-1">
              {isLocalHotSeat && actingPlayer && !actingLocked && (
                <div className="text-center text-[10px] sm:text-xs font-extrabold text-amber-200">
                  🤫 Lượt bí mật của <span className="text-white underline">{actingPlayer.name}</span> — Đừng để đối phương nhìn màn hình!
                </div>
              )}

              {actingLocked ? (
                <div className="h-[58px] sm:h-[72px] rounded-xl bg-emerald-500/15 border border-emerald-300/45 flex items-center justify-center gap-2 text-xs sm:text-sm font-black text-emerald-100">
                  <span>🔒 Đã khóa chiêu bí mật! Đang chờ đối thủ ra chiêu...</span>
                </div>
              ) : (
                <div
                  className={`grid gap-1.5 sm:gap-2 ${
                    allowedChoices.length === 5 ? 'grid-cols-5' : 'grid-cols-3'
                  }`}
                >
                  {allowedChoices.map((meta) => {
                    const style = CHOICE_BUTTON_STYLES[meta.accent];
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        disabled={busy}
                        onClick={() => handleChoose(meta.id)}
                        className={`relative group h-[58px] sm:h-[76px] rounded-xl border bg-gradient-to-b ${style.idle} px-1.5 py-1 flex flex-col items-center justify-center transition-all active:scale-95 cursor-pointer disabled:opacity-50`}
                      >
                        <span className="hidden sm:inline-flex absolute top-1 left-1.5 px-1 rounded bg-slate-950/70 text-[9px] font-mono text-white/75">
                          {meta.keyHint}
                        </span>
                        <span className="text-2xl sm:text-3xl leading-none group-hover:scale-110 transition-transform">
                          {meta.emoji}
                        </span>
                        <span className="mt-0.5 text-[10px] sm:text-xs font-black text-white leading-tight truncate max-w-full">
                          {meta.name}
                        </span>
                        <span className="hidden lg:inline text-[9px] font-semibold text-white/75 truncate max-w-full">
                          {meta.shortRule}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {state.phase === 'reveal' && (
            <div className="flex items-center justify-center gap-2 h-[58px] sm:h-[72px]">
              <button
                type="button"
                disabled={busy}
                onClick={handleNextRound}
                className="w-full max-w-md h-11 sm:h-12 rounded-xl bg-gradient-to-r from-amber-400 via-fuchsia-500 to-rose-500 hover:brightness-110 text-white font-black text-xs sm:text-base shadow-[0_6px_20px_rgba(217,70,239,0.45)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {isCountingDown
                    ? 'Đang tung chiêu... (Chạm để mở ngay)'
                    : matchPendingGameOver
                      ? 'Xem Kết Quả Chung Cuộc'
                      : `Hiệp Tiếp Theo (Hiệp ${state.roundNumber + 1})`}
                </span>
              </button>
            </div>
          )}

          {state.phase === 'game_over' && (
            <div className="flex items-center justify-center gap-2 h-[58px] sm:h-[72px]">
              <button
                type="button"
                disabled={busy}
                onClick={handleRematch}
                className="px-5 h-11 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Tái đấu ngay</span>
              </button>
            </div>
          )}
        </section>

        {/* GAME OVER MODAL (pb-16 so bottom-right Dare Wheel never overlaps on 844x390) */}
        {isGameOver && (
          <div className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-3 pb-16">
            <div className="w-full max-w-md rounded-3xl border border-amber-300/50 bg-gradient-to-b from-[#20113d] to-[#0e081c] p-4 sm:p-6 text-center shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 mb-2">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white">
                {winnerPlayer ? `${winnerPlayer.name} Vô Địch!` : 'Kết Thúc Trận Đấu!'}
              </h2>
              <p className="text-xs sm:text-sm text-fuchsia-200 mt-0.5">
                {state.mode === 'elements5' ? 'Chế độ 5 Nguyên Tố' : 'Chế độ 3 Cửa Cổ Điển'} · {state.history.length} hiệp cân não
              </p>

              <div className="grid grid-cols-2 gap-2 my-3">
                {state.players.map((p) => {
                  const av = getAvatarById(p.avatarId);
                  const won = p.id === state.winnerId;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl p-2.5 border ${
                        won
                          ? 'bg-amber-500/20 border-amber-300/60'
                          : 'bg-white/5 border-white/15'
                      }`}
                    >
                      <div className="text-xl">{av.emoji}</div>
                      <div className="text-xs font-black text-white truncate">{p.name}</div>
                      <div className="text-lg font-black text-amber-200">{p.wins} điểm</div>
                      <div className="text-[10px] text-slate-300">
                        Chuỗi max: ×{p.bestStreak}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRematch}
                  className="px-4 h-10 rounded-xl bg-gradient-to-r from-amber-400 via-fuchsia-500 to-rose-500 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Tái đấu</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleSwitchMode(state.mode === 'classic3' ? 'elements5' : 'classic3')
                  }
                  className="px-3.5 h-10 rounded-xl bg-violet-600/80 hover:bg-violet-500 text-white font-bold text-xs sm:text-sm cursor-pointer"
                >
                  {state.mode === 'classic3' ? 'Thử 5 Nguyên Tố 🖖' : 'Về 3 Cửa Cổ Điển ✌️'}
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => void onBackToLobby()}
                    className="px-3.5 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    Về sảnh
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* RULES MODAL */}
        {showRules && (
          <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-3">
            <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl border border-fuchsia-300/40 bg-[#140b29] p-4 sm:p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base sm:text-lg font-black text-amber-200">
                  ✌️ Luật Kéo Búa Bao Siêu Cấp
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-200 mb-3">
                Hai người khóa chiêu bí mật cùng lúc (có thể tung hỏa mù tâm lý 😏). Ai chạm{' '}
                <strong className="text-amber-300">{state.targetWins} điểm</strong> trước sẽ vô địch!
              </p>

              <div className="space-y-1.5 mb-3">
                {RPSLS_CHOICES.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl bg-white/5 border border-white/10 px-3 py-1.5 text-xs sm:text-sm"
                  >
                    <span className="font-black text-white">
                      {c.emoji} {c.name}
                    </span>
                    <span className="text-fuchsia-200 font-semibold">{c.shortRule}</span>
                  </div>
                ))}
              </div>

              <div className="text-[11px] text-slate-300 bg-white/5 rounded-xl p-2.5 border border-white/10">
                Phím tắt máy tính: nhấn <strong className="text-white">1–5</strong> để khóa chiêu cực nhanh,{' '}
                <strong className="text-white">Enter / Space</strong> để sang hiệp mới.
              </div>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#120b24] border-l border-white/15 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-fuchsia-200">💬 Trò chuyện phòng</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {snapshot.chat.length === 0 ? (
                <div className="text-center text-xs text-slate-400 mt-8">
                  Chưa có tin nhắn nào. Tung hỏa mù đi nào!
                </div>
              ) : (
                snapshot.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-2.5 py-1.5 text-xs ${
                      msg.senderId === myPlayerId
                        ? 'bg-fuchsia-600/35 border border-fuchsia-300/35 ml-5'
                        : 'bg-white/10 border border-white/10 mr-5'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-amber-200">{msg.senderName}</div>
                    <div className="text-white break-words">{msg.text}</div>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => void handleSendChatSubmit(e)}
              className="p-2 border-t border-white/15 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhắn tin..."
                maxLength={140}
                className="flex-1 h-8 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-fuchsia-400"
              />
              <button
                type="submit"
                className="h-8 w-8 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white flex items-center justify-center cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </GameChromeV3>
  );
}
