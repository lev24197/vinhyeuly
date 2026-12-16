import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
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
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Flag,
  HelpCircle,
  Home,
  Lightbulb,
  Link2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  NOITU_DICTIONARY,
  type NoiTuAction,
  type NoiTuState,
} from '@couple-games/shared';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface NoiTuGameProps {
  snapshot: RoomSnapshot;
  state: NoiTuState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: NoiTuAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const QUICK_REACTIONS: readonly ReactionEmoji[] = REACTION_EMOJIS.slice(0, 6);

export function NoiTuGame({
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
}: NoiTuGameProps) {
  const state = propState ?? (snapshot.gameState as unknown as NoiTuState);
  const isHost = snapshot.hostId === myPlayerId;
  const isLocalMode = mode === 'local';

  const currentPlayer = state.players[state.currentPlayerIndex] ?? state.players[0];

  // In local pass-and-play mode, automatically follow the active human player
  const actingPlayerId = useMemo(() => {
    if (!isLocalMode) return myPlayerId;
    if (currentPlayer && !currentPlayer.isBot && !currentPlayer.eliminated) {
      return currentPlayer.id;
    }
    return myPlayerId;
  }, [currentPlayer, isLocalMode, myPlayerId]);

  const actingPlayer =
    state.players.find((p) => p.id === actingPlayerId) ?? state.players[0];
  const isMyTurn =
    state.phase === 'playing' &&
    Boolean(currentPlayer) &&
    currentPlayer.id === actingPlayerId &&
    !currentPlayer.eliminated;

  const latestWord = state.chain[state.chain.length - 1] ?? null;

  const [wordInput, setWordInput] = useState('');
  const [chatText, setChatText] = useState('');
  const [toastError, setToastError] = useState<string | null>(null);
  const [streakRibbon, setStreakRibbon] = useState<{
    text: string;
    tone: 'warm' | 'super' | 'master';
    key: number;
  } | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, state.turnEndsAt - Date.now())
  );
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const wordInputRef = useRef<HTMLInputElement | null>(null);
  const chainEndRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevChainLenRef = useRef<number>(state.chain.length);
  const prevPhaseRef = useRef<string>(state.phase);
  const ribbonTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimeoutKeyRef = useRef<string>('');
  const turnKey = `${state.turnCount}_${state.turnStartedAt}`;

  const dispatchAction = useCallback(
    async (action: NoiTuAction) => {
      const res = await onAction(action);
      if (!res.ok && res.error) {
        soundManager.playAlert();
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

  // Live visual countdown bar & automatic TIMEOUT_OR_SKIP at 0s
  useEffect(() => {
    const tick = () => {
      if (state.phase !== 'playing') {
        setRemainingMs(state.settings.turnSeconds * 1000);
        return;
      }
      const left = Math.max(0, state.turnEndsAt - Date.now());
      setRemainingMs(left);

      if (
        left === 0 &&
        autoTimeoutKeyRef.current !== turnKey &&
        (isMyTurn || isHost || isLocalMode) &&
        !currentPlayer?.isBot
      ) {
        autoTimeoutKeyRef.current = turnKey;
        const actorId = isMyTurn && currentPlayer ? currentPlayer.id : myPlayerId;
        void dispatchAction({ type: 'TIMEOUT_OR_SKIP', playerId: actorId });
      }
    };

    tick();
    const interval = setInterval(tick, 150);
    return () => clearInterval(interval);
  }, [
    currentPlayer,
    dispatchAction,
    isHost,
    isLocalMode,
    isMyTurn,
    myPlayerId,
    state.phase,
    state.settings.turnSeconds,
    state.turnEndsAt,
    turnKey,
  ]);

  // Auto-focus word input when turn switches to me (on desktop/non-cramped flow)
  useEffect(() => {
    setWordInput('');
    if (isMyTurn && state.phase === 'playing') {
      wordInputRef.current?.focus();
    }
  }, [isMyTurn, state.phase, turnKey]);

  // Clear streak ribbon, toast, and copy timers on unmount
  useEffect(() => {
    return () => {
      if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Dismiss rules modal cleanly on Escape
  useEffect(() => {
    if (!showRulesModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowRulesModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRulesModal]);

  useEffect(() => {
    if (state.phase !== 'playing') {
      if (ribbonTimerRef.current) {
        clearTimeout(ribbonTimerRef.current);
        ribbonTimerRef.current = null;
      }
      setStreakRibbon(null);
    }
  }, [state.phase]);

  // Auto-scroll horizontal chain strip, sound feedback & 1.4s Streak Callout Ribbon on milestone chains
  useEffect(() => {
    chainEndRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'end', block: 'nearest' });
    if (state.chain.length > prevChainLenRef.current) {
      const len = state.chain.length;
      if (len >= 15 && len % 5 === 0) {
        soundManager.playBigHit();
        if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
        setStreakRibbon({
          text: `👑 CHUỖI ${len} TỪ BẬC THẦY!`,
          tone: 'master',
          key: Date.now(),
        });
        ribbonTimerRef.current = setTimeout(() => {
          ribbonTimerRef.current = null;
          setStreakRibbon(null);
        }, 1400);
      } else if (len === 10) {
        soundManager.playBigHit();
        if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
        setStreakRibbon({
          text: '⚡ CHUỖI 10 TỪ SIÊU ĐỈNH!',
          tone: 'super',
          key: Date.now(),
        });
        ribbonTimerRef.current = setTimeout(() => {
          ribbonTimerRef.current = null;
          setStreakRibbon(null);
        }, 1400);
      } else if (len === 5) {
        soundManager.playCorrect();
        if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
        setStreakRibbon({
          text: '🔥 CHUỖI 5 TỪ!',
          tone: 'warm',
          key: Date.now(),
        });
        ribbonTimerRef.current = setTimeout(() => {
          ribbonTimerRef.current = null;
          setStreakRibbon(null);
        }, 1400);
      } else if (state.lastBanner?.includes('TỪ ĐỘC')) {
        soundManager.playBuild();
      } else {
        soundManager.playCoin();
      }
    }
    prevChainLenRef.current = state.chain.length;
  }, [state.chain.length, state.lastBanner]);

  // Confetti + win sound on game_over
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = state.phase;
    if (prev !== state.phase && state.phase === 'game_over') {
      soundManager.playWin();
      try {
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#FF6B8B', '#F59E0B', '#10B981', '#38BDF8', '#A855F7'],
        });
      } catch {
        // ignore
      }
    }
  }, [state.phase]);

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

  const handleSubmitWord = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = wordInput.trim();
    if (!cleaned || !isMyTurn || !currentPlayer) return;

    const res = await dispatchAction({
      type: 'SUBMIT_WORD',
      playerId: currentPlayer.id,
      word: cleaned,
    });
    if (res.ok) {
      setWordInput('');
    }
  };

  const handleChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = chatText.trim();
    if (!cleaned) return;
    setChatText('');
    await onSendChat(cleaned);
  };

  const totalTurnMs = Math.max(1000, state.settings.turnSeconds * 1000);
  const timerPercent = Math.min(100, Math.max(0, (remainingMs / totalTurnMs) * 100));
  const remainingSec = Math.ceil(remainingMs / 1000);
  const isLowTime = state.phase === 'playing' && remainingSec <= 5;

  const rankedPlayers = useMemo(() => {
    return [...state.players].sort((a, b) => {
      if (a.id === state.winnerId) return -1;
      if (b.id === state.winnerId) return 1;
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      return b.score - a.score;
    });
  }, [state.players, state.winnerId]);

  const requiredDisplay = state.requiredStart.toUpperCase();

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
          className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold shadow-lg animate-pop-in max-w-[90%] text-center"
        >
          {toastError}
        </div>
      )}

      {/* Compact Top Bar (h-9 sm:h-11) */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-9 sm:h-11 [@media(max-height:500px)]:h-9 shrink-0 px-2 sm:px-4 bg-white/95 border-b border-rose-200/75 flex items-center justify-between gap-2 z-20"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-600 transition cursor-pointer shrink-0"
            title="Rời phòng"
            aria-label="Rời phòng Nối Từ"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <span className="font-black text-xs sm:text-sm md:text-base truncate">
            🔤 Nối Từ Tiếng Việt
          </span>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="hidden md:inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 transition cursor-pointer shrink-0"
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

        {/* Center Badges */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-black px-2 sm:px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 tabular-nums">
            🔗 {state.chain.length} từ
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[11px] sm:text-xs font-black px-2 py-0.5 rounded-full border tabular-nums ${
              isLowTime
                ? 'bg-rose-500 text-white border-rose-600 animate-pulse'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            <Clock className="w-3 h-3" />
            {remainingSec}s
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {connectionStatus === 'reconnecting' && (
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 animate-pulse">
              Nối lại...
            </span>
          )}

          <GraphicsQualityToggle compact />

          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="p-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200/80 text-slate-600 transition cursor-pointer"
            title="Luật chơi Nối Từ"
            aria-label="Xem luật chơi Nối Từ"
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

      {/* Main Content Row (Zero Vertical Scroll) */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-row gap-2 p-1.5 sm:p-3 [@media(max-height:500px)]:p-1.5 overflow-hidden">
        {/* LEFT STAGE: Spotlight Word Card + Chain Strip + Input & Controls */}
        <section className="flex-1 min-w-0 h-full flex flex-col justify-between gap-1.5 sm:gap-2.5 [@media(max-height:500px)]:gap-1.5 min-h-0">
          {/* Glowing Current Word & Required Start Syllable Spotlight Card */}
          <div
            data-ui-slot="board"
            data-ui-label="Khung Nối Từ"
            className="flex-1 min-h-0 rounded-2xl sm:rounded-3xl bg-white/95 border-2 border-rose-200/85 shadow-md p-2.5 sm:p-5 [@media(max-height:500px)]:p-2.5 flex flex-col justify-between gap-1.5 overflow-hidden relative"
          >
            {/* Dramatic 1.4s Streak Callout Ribbon */}
            {streakRibbon && (
              <div
                key={streakRibbon.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-4 sm:px-6 py-2 text-center font-black text-sm sm:text-lg shadow-2xl whitespace-nowrap anim-tile-pop ${
                  streakRibbon.tone === 'master'
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-rose-500 text-slate-950'
                    : streakRibbon.tone === 'super'
                      ? 'bg-gradient-to-r from-violet-600 via-fuchsia-500 to-amber-400 text-white'
                      : 'bg-gradient-to-r from-orange-500 via-rose-500 to-amber-400 text-white'
                }`}
              >
                {streakRibbon.text}
              </div>
            )}
            {/* Turn & Event Top Row */}
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[11px] sm:text-xs font-black text-rose-600 truncate">
                <span>{currentPlayer ? getAvatarById(currentPlayer.avatarId).emoji : '🔤'}</span>
                <span className="truncate">
                  {isMyTurn
                    ? isLocalMode
                      ? `Lượt ${currentPlayer?.name} nối từ!`
                      : 'Đến lượt bạn nối từ!'
                    : `Đang chờ ${currentPlayer?.name}...`}
                </span>
              </div>

              {state.lastBanner && (
                <span className="hidden sm:inline-block text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 truncate max-w-[55%]">
                  {state.lastBanner}
                </span>
              )}
            </div>

            {/* Center Dramatic Word-Chain Prompt */}
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 sm:gap-3 [@media(max-height:500px)]:gap-1">
              {latestWord && (
                <div
                  key={`noitu_spot_${state.chain.length}_${latestWord.id}`}
                  className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5"
                >
                  {/* Previous Word */}
                  <div className="anim-tile-pop inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1 rounded-2xl bg-slate-50 border border-slate-200 shadow-2xs">
                    <span className="font-extrabold text-sm sm:text-xl lg:text-2xl [@media(max-height:500px)]:text-base text-slate-400 capitalize">
                      {latestWord.firstSyllable}
                    </span>
                    <span className="font-black text-sm sm:text-xl lg:text-2xl [@media(max-height:500px)]:text-base px-2 py-0.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white shadow-xs uppercase tracking-wide">
                      {latestWord.secondSyllable}
                    </span>
                  </div>

                  <ArrowRight className="w-4 h-4 sm:w-6 sm:h-6 text-rose-400 shrink-0" />

                  {/* Next Required Prompt (pulsing highlight on required starting syllable!) */}
                  <div
                    className={`anim-tile-pop anim-cell-ripple inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1 rounded-2xl bg-gradient-to-r from-rose-50 via-amber-50 to-orange-50 border-2 shadow-sm ${
                      isMyTurn && state.phase === 'playing'
                        ? 'border-rose-500 ring-2 ring-rose-400/80 shadow-rose-300/60'
                        : 'border-rose-300'
                    }`}
                  >
                    <span
                      className={`font-black text-sm sm:text-xl lg:text-2xl [@media(max-height:500px)]:text-base px-2 py-0.5 rounded-xl uppercase tracking-wide ${
                        isMyTurn && state.phase === 'playing'
                          ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white animate-pulse shadow-xs'
                          : 'text-rose-600'
                      }`}
                    >
                      {requiredDisplay}
                    </span>
                    <span className="font-mono font-black text-sm sm:text-xl lg:text-2xl [@media(max-height:500px)]:text-base text-amber-500">
                      ___
                    </span>
                  </div>
                </div>
              )}

              {/* Clickable Revealed Hint Pill */}
              {state.currentHint && isMyTurn ? (
                <button
                  type="button"
                  onClick={() => {
                    setWordInput(state.currentHint ?? '');
                    wordInputRef.current?.focus();
                  }}
                  aria-label={`Điền từ gợi ý ${state.currentHint}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 text-xs sm:text-sm font-black shadow-2xs animate-pop-in cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Gợi ý: &ldquo;{state.currentHint}&rdquo; (nhấn để điền!)</span>
                </button>
              ) : (
                <div className="text-[10px] sm:text-xs font-bold text-slate-400 text-center">
                  {state.settings.strictDictionary
                    ? '💡 Gõ từ ghép 2 tiếng tiếng Việt (gõ không dấu vẫn tự nhận diện!)'
                    : '✨ Chế độ Tự Do: nối bất kỳ cụm 2 tiếng hợp lệ nào!'}
                </div>
              )}
            </div>

            {/* Live Visual Countdown Bar */}
            <div className="shrink-0 space-y-0.5">
              <div className="w-full h-2 rounded-full bg-rose-100 overflow-hidden">
                <div
                  style={{ width: `${timerPercent}%` }}
                  className={`h-full rounded-full transition-[width] duration-150 ${
                    isLowTime
                      ? 'bg-gradient-to-r from-rose-600 to-red-500'
                      : 'bg-gradient-to-r from-[#FF6B8B] via-[#FF8E72] to-amber-400'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Horizontal Scrolling Word-Chain History Pills */}
          <div
            data-ui-slot="table"
            data-ui-label="Chuỗi Từ Đã Nối"
            className="shrink-0 h-8 sm:h-10 [@media(max-height:500px)]:h-8 rounded-xl bg-white/95 border border-rose-200/70 shadow-sm px-2 flex items-center gap-1.5 overflow-x-auto"
          >
            {state.chain.map((item, idx) => {
              const p = item.playerId
                ? state.players.find((pl) => pl.id === item.playerId)
                : null;
              const isTail = idx === state.chain.length - 1;
              return (
                <div key={item.id} className="inline-flex items-center gap-1 shrink-0">
                  {idx > 0 && <span className="text-rose-300 font-black text-xs">→</span>}
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] sm:text-xs font-extrabold whitespace-nowrap ${
                      isTail
                        ? 'anim-tile-pop anim-cell-ripple bg-rose-500 border-rose-600 text-white shadow-2xs'
                        : item.isSeed
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]'
                    }`}
                  >
                    {p && <span className="text-xs">{getAvatarById(p.avatarId).emoji}</span>}
                    {item.isSeed && <span className="text-xs">🌱</span>}
                    <span>{item.word}</span>
                  </span>
                </div>
              );
            })}
            <div ref={chainEndRef} className="w-1 shrink-0" />
          </div>

          {/* Input + Submit + Hint + Skip Controls */}
          <form
            data-ui-slot="controls"
            data-ui-label="Ô Nhập & Gợi Ý"
            onSubmit={handleSubmitWord}
            className="shrink-0 flex items-center gap-1.5"
          >
            <input
              ref={wordInputRef}
              type="text"
              value={wordInput}
              onChange={(e) => setWordInput(e.target.value)}
              disabled={!isMyTurn}
              maxLength={40}
              autoComplete="off"
              aria-label={`Nhập từ tiếng Việt bắt đầu bằng ${state.requiredStart}`}
              placeholder={
                isMyTurn
                  ? `Gõ từ bắt đầu bằng '${state.requiredStart}'...`
                  : `Đang chờ ${currentPlayer?.name}...`
              }
              className="flex-1 min-w-0 h-9 sm:h-11 [@media(max-height:500px)]:h-9 px-3 rounded-xl bg-white border-2 border-rose-200 focus:border-rose-400 focus:outline-none text-xs sm:text-sm font-bold text-[#2D1B2E] placeholder:text-slate-400 disabled:bg-slate-100 disabled:text-slate-400"
            />

            <button
              type="submit"
              disabled={!isMyTurn || !wordInput.trim()}
              aria-label="Gửi từ nối"
              className="arcade-btn-3d h-9 sm:h-11 [@media(max-height:500px)]:h-9 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] disabled:opacity-45 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>Gửi 🚀</span>
            </button>

            <button
              type="button"
              disabled={
                !isMyTurn ||
                !actingPlayer ||
                actingPlayer.hintsLeft <= 0 ||
                Boolean(state.currentHint)
              }
              onClick={() => {
                if (currentPlayer) {
                  void dispatchAction({ type: 'USE_HINT', playerId: currentPlayer.id });
                }
              }}
              className="arcade-btn-3d h-9 sm:h-11 [@media(max-height:500px)]:h-9 px-2.5 sm:px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 disabled:opacity-40 font-black text-xs inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
              title="Mở 1 từ gợi ý hợp lệ"
              aria-label={`Mở 1 từ gợi ý hợp lệ, còn ${actingPlayer?.hintsLeft ?? 0} lượt`}
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="hidden md:inline">Gợi ý</span>
              <span className="tabular-nums">({actingPlayer?.hintsLeft ?? 0})</span>
            </button>

            <button
              type="button"
              disabled={!isMyTurn || !currentPlayer}
              onClick={() => {
                if (currentPlayer) {
                  void dispatchAction({ type: 'TIMEOUT_OR_SKIP', playerId: currentPlayer.id });
                }
              }}
              className="h-9 sm:h-11 [@media(max-height:500px)]:h-9 px-2.5 sm:px-3 rounded-xl bg-slate-100 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-600 hover:text-rose-600 disabled:opacity-40 font-black text-xs inline-flex items-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap"
              title="Bỏ qua lượt (-1 ❤️)"
              aria-label="Bỏ qua lượt và mất 1 trái tim"
            >
              <Flag className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">Bỏ qua</span>
              <span>(-1 ❤️)</span>
            </button>
          </form>
        </section>

        {/* RIGHT PANEL: Player Hearts & Scores + Emoji Reactions + Compact Chat */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Chat"
          className="w-[215px] md:w-[250px] lg:w-[285px] shrink-0 h-full flex flex-col gap-1.5 min-h-0"
        >
          {/* Player Cards with Hearts & Scores */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/70 shadow-sm p-1.5 space-y-1">
            {state.players.map((p, idx) => {
              const isTurn = idx === state.currentPlayerIndex && state.phase === 'playing';
              const avatar = getAvatarById(p.avatarId);
              const hearts = Array.from({ length: state.settings.maxLives }, (_, i) =>
                i < p.lives ? '❤️' : '🤍'
              ).join('');
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border text-xs transition ${
                    p.eliminated
                      ? 'bg-slate-100/80 border-slate-200 opacity-55'
                      : isTurn
                        ? 'bg-rose-50 border-rose-400 ring-1 ring-rose-300'
                        : 'bg-[#FFFDFB] border-rose-100'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm leading-none shrink-0">{avatar.emoji}</span>
                    <div className="min-w-0">
                      <div className="font-extrabold text-[11px] sm:text-xs truncate leading-tight">
                        {p.name}
                      </div>
                      <div className="text-[10px] leading-none mt-0.5 tracking-tighter">
                        {p.eliminated ? '💔 Bị loại' : hearts}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-black text-rose-600 text-xs tabular-nums leading-tight">
                      {p.score}đ
                    </div>
                    <div className="text-[9px] font-bold text-slate-400 tabular-nums">
                      {p.wordsPlayed} từ
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Emoji Reactions */}
          <div className="shrink-0 flex items-center justify-between gap-1 px-1.5 py-1 rounded-xl bg-white/95 border border-rose-200/70 shadow-sm">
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
          <div className="flex-1 min-h-0 rounded-xl bg-white/95 border border-rose-200/70 shadow-sm p-2 flex flex-col gap-1.5 overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
              {snapshot.chat.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-2 text-slate-400">
                  <span className="text-lg">💬</span>
                  <span className="text-[11px] font-bold">
                    Nhắn trêu nhau khi nối từ hóc búa nào!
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

            <form onSubmit={handleChatSubmit} className="shrink-0 flex items-center gap-1">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                maxLength={100}
                placeholder="Nhắn tin..."
                aria-label="Nhập tin nhắn trò chuyện"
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

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2D1B2E]/72 flex items-center justify-center p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Luật Chơi Nối Từ Tiếng Việt"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRulesModal(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-2xl sm:rounded-3xl border-2 border-rose-200 shadow-2xl p-4 sm:p-5 space-y-2.5 animate-pop-in">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-rose-600">🔤 Luật Chơi Nối Từ Tiếng Việt</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 cursor-pointer"
                aria-label="Đóng luật chơi Nối Từ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm font-semibold text-slate-700 list-disc pl-5">
              <li>
                Nhập <strong>từ ghép 2 tiếng</strong> bắt đầu bằng tiếng cuối của từ liền trước (VD:{' '}
                <em>Hạnh phúc → Phúc hậu → Hậu đậu → Đậu xanh</em>).
              </li>
              <li>
                Từ điển chuẩn <strong>{NOITU_DICTIONARY.length.toLocaleString('vi-VN')} từ</strong> hỗ trợ gõ{' '}
                <strong>không dấu</strong> trên điện thoại — hệ thống tự nhận diện từ tiếng Việt chuẩn!
              </li>
              <li>
                Không được lặp lại từ đã dùng. Chuỗi càng dài điểm mỗi từ càng cao (+10 đến +30đ).
              </li>
              <li>
                <strong>💥 Từ Độc (+50đ)</strong>: nối trúng từ không còn đường nối tiếp sẽ nhận thưởng
                nóng +50đ và tự khởi động chuỗi mới!
              </li>
              <li>
                Hết giờ hoặc bấm <strong>Bỏ qua</strong> mất 1 trái tim ❤️ — người trụ lại cuối cùng
                chiến thắng!
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* GAME OVER Modal */}
      {state.phase === 'game_over' && (
        <div className="fixed inset-0 z-40 bg-[#2D1B2E]/75 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-md max-h-[94dvh] overflow-y-auto bg-white rounded-3xl border-4 border-amber-300 shadow-2xl p-4 sm:p-6 text-center space-y-3 animate-pop-in">
            <div className="flex items-center justify-center gap-2.5">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-md shrink-0">
                <Trophy className="w-5 h-5 sm:w-7 sm:h-7" />
              </div>
              <div className="text-left min-w-0">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-600">
                  Bậc Thầy Nối Từ • Chuỗi {state.chain.length} từ
                </div>
                <h2 className="text-sm sm:text-lg font-black text-[#2D1B2E] leading-tight">
                  {state.winReason ?? 'Kết thúc ván Nối Từ!'}
                </h2>
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              {rankedPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs sm:text-sm ${
                    idx === 0
                      ? 'bg-amber-50 border-amber-300 font-black'
                      : 'bg-[#FFFDFB] border-rose-100 font-bold'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 text-center shrink-0">
                      {idx === 0 ? '👑' : `#${idx + 1}`}
                    </span>
                    <span>{getAvatarById(p.avatarId).emoji}</span>
                    <span className="truncate">{p.name}</span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      ({p.wordsPlayed} từ)
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="text-rose-600 font-black">{p.score}đ</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-black">
                      🏆 {state.roundWins[p.id] ?? 0}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 sm:gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  void dispatchAction({ type: 'REMATCH', playerId: myPlayerId })
                }
                aria-label="Chơi ván Nối Từ mới"
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs sm:text-sm shadow-md inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Chơi ván mới
              </button>
              {isHost && (
                <button
                  type="button"
                  onClick={() => void onBackToLobby()}
                  aria-label="Quay lại phòng chờ"
                  className="px-3.5 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-xs sm:text-sm cursor-pointer"
                >
                  Phòng chờ
                </button>
              )}
              <button
                type="button"
                onClick={onLeave}
                aria-label="Thoát về trang chủ"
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
