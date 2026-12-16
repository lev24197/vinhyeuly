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
  SIMON_PADS,
  getSimonSaysCurrentPlayer,
  getSimonSaysPlayer,
  getSimonTempoMs,
  type SimonPadColor,
  type SimonSaysAction,
  type SimonSaysState,
} from '../../../../../packages/shared/src/games/simonsays/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  Music,
  RotateCcw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameChromeV3 } from '../shared';
import type { ConnectionStatus } from '../../transport/types';
import { getSfxVolume, soundManager, triggerHaptic } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface SimonSaysGameProps {
  snapshot: RoomSnapshot;
  state: SimonSaysState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: SimonSaysAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const PAD_STYLES: Record<
  SimonPadColor,
  {
    corner: string;
    idle: string;
    lit: string;
    dot: string;
    labelText: string;
  }
> = {
  0: {
    corner: 'rounded-tl-[96px] sm:rounded-tl-[116px] rounded-tr-2xl rounded-bl-2xl rounded-br-xl',
    idle: 'bg-gradient-to-br from-rose-500/80 to-pink-700/90 border-rose-300/60 hover:brightness-110',
    lit: 'bg-gradient-to-br from-rose-300 via-pink-400 to-rose-500 border-white scale-[1.03] shadow-[0_0_28px_rgba(251,113,133,0.9)]',
    dot: 'bg-rose-400 border-rose-200',
    labelText: 'text-rose-100',
  },
  1: {
    corner: 'rounded-tr-[96px] sm:rounded-tr-[116px] rounded-tl-2xl rounded-br-2xl rounded-bl-xl',
    idle: 'bg-gradient-to-bl from-amber-400/85 to-orange-600/90 border-amber-200/65 hover:brightness-110',
    lit: 'bg-gradient-to-bl from-yellow-200 via-amber-300 to-orange-400 border-white scale-[1.03] shadow-[0_0_28px_rgba(251,191,36,0.92)]',
    dot: 'bg-amber-300 border-amber-100',
    labelText: 'text-amber-50',
  },
  2: {
    corner: 'rounded-bl-[96px] sm:rounded-bl-[116px] rounded-tl-2xl rounded-br-2xl rounded-tr-xl',
    idle: 'bg-gradient-to-tr from-cyan-500/80 to-teal-700/90 border-cyan-300/60 hover:brightness-110',
    lit: 'bg-gradient-to-tr from-cyan-200 via-sky-300 to-teal-400 border-white scale-[1.03] shadow-[0_0_28px_rgba(34,211,238,0.92)]',
    dot: 'bg-cyan-400 border-cyan-200',
    labelText: 'text-cyan-50',
  },
  3: {
    corner: 'rounded-br-[96px] sm:rounded-br-[116px] rounded-tr-2xl rounded-bl-2xl rounded-tl-xl',
    idle: 'bg-gradient-to-tl from-violet-500/85 to-purple-800/90 border-violet-300/60 hover:brightness-110',
    lit: 'bg-gradient-to-tl from-fuchsia-200 via-violet-300 to-purple-500 border-white scale-[1.03] shadow-[0_0_28px_rgba(192,132,252,0.92)]',
    dot: 'bg-violet-400 border-violet-200',
    labelText: 'text-violet-100',
  },
};

export function SimonSaysGame({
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
}: SimonSaysGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const currentPlayer = getSimonSaysCurrentPlayer(state);

  // In local pass-and-play mode, follow the active human seamlessly
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (state.phase === 'playing' && !currentPlayer.isBot && !currentPlayer.eliminated) {
      return currentPlayer.id;
    }
    const firstHuman = state.players.find((p) => !p.isBot);
    return firstHuman?.id ?? myPlayerId;
  }, [mode, myPlayerId, state.phase, currentPlayer.id, currentPlayer.isBot, currentPlayer.eliminated, state.players]);

  const myPlayer = getSimonSaysPlayer(state, actingPlayerId) ?? state.players[0];
  const isMyTurn =
    state.phase === 'playing' &&
    currentPlayer.id === myPlayer.id &&
    !currentPlayer.isBot &&
    !currentPlayer.eliminated;
  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayer.id;

  const [litPad, setLitPad] = useState<SimonPadColor | null>(null);
  const [isPlayingBack, setIsPlayingBack] = useState(false);
  const [playbackIdx, setPlaybackIdx] = useState<number>(-1);
  const [replayNonce, setReplayNonce] = useState(0);
  const [busy, setBusy] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    id: number;
    text: string;
    tone: 'gold' | 'rose' | 'emerald';
  } | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const padFlashTimerRef = useRef<number | null>(null);
  const playbackTimersRef = useRef<number[]>([]);
  const ribbonTimerRef = useRef<number | null>(null);
  const lastRibbonKeyRef = useRef<string>('');
  const lastPhaseRef = useRef(state.phase);
  const seenReactionIdsRef = useRef<Set<string>>(new Set(snapshot.recentReactions.map((r) => r.id)));
  const seenChatCountRef = useRef<number>(snapshot.chat.length);
  const lastAutoPlaybackKeyRef = useRef<string>('');

  const tempoMs = useMemo(() => getSimonTempoMs(state.round), [state.round]);

  // Crisp WebAudio pentatonic bell chime synthesis per pad (respecting soundEnabled & getSfxVolume!)
  const playPadChime = useCallback(
    (pad: SimonPadColor, durationSec = 0.28) => {
      if (!soundEnabled) return;
      const vol = getSfxVolume();
      if (vol <= 0.005) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        const meta = SIMON_PADS[pad];
        const now = ctx.currentTime;

        const gain = ctx.createGain();
        const peak = 0.24 * vol;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
        gain.connect(ctx.destination);

        // Fundamental warm sine + gentle triangle harmonic for musical sparkle
        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(meta.freqHz, now);
        osc1.connect(gain);

        const osc2 = ctx.createOscillator();
        const harmonicGain = ctx.createGain();
        harmonicGain.gain.setValueAtTime(0.28, now);
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(meta.freqHz * 2, now);
        osc2.connect(harmonicGain);
        harmonicGain.connect(gain);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + durationSec + 0.02);
        osc2.stop(now + durationSec + 0.02);
      } catch {
        // ignore audio blocks in headless browsers
      }
    },
    [soundEnabled]
  );

  const clearPlaybackTimers = useCallback(() => {
    for (const id of playbackTimersRef.current) {
      window.clearTimeout(id);
    }
    playbackTimersRef.current = [];
  }, []);

  // Plays the glowing note-by-note showcase sequence
  const runSequenceShowcase = useCallback(
    (seq: readonly SimonPadColor[], stepMs: number) => {
      clearPlaybackTimers();
      setIsPlayingBack(true);
      setPlaybackIdx(-1);
      setLitPad(null);

      const litDuration = Math.max(150, Math.round(stepMs * 0.66));
      const startDelay = 340;

      seq.forEach((pad, idx) => {
        const onTimer = window.setTimeout(() => {
          setPlaybackIdx(idx);
          setLitPad(pad);
          playPadChime(pad, Math.min(0.32, litDuration / 1000));
        }, startDelay + idx * stepMs);

        const offTimer = window.setTimeout(() => {
          setLitPad(null);
        }, startDelay + idx * stepMs + litDuration);

        playbackTimersRef.current.push(onTimer, offTimer);
      });

      const doneTimer = window.setTimeout(() => {
        setLitPad(null);
        setPlaybackIdx(-1);
        setIsPlayingBack(false);
      }, startDelay + seq.length * stepMs + 140);
      playbackTimersRef.current.push(doneTimer);
    },
    [clearPlaybackTimers, playPadChime]
  );

  // Auto-play sequence showcase whenever it becomes human's fresh turn (inputProgress === 0) or Replay is triggered!
  useEffect(() => {
    if (!isMyTurn || state.phase !== 'playing' || state.inputProgress !== 0) {
      if (!isMyTurn || state.phase !== 'playing') {
        clearPlaybackTimers();
        setIsPlayingBack(false);
        setPlaybackIdx(-1);
      }
      return;
    }

    const playbackKey = `${state.round}_${state.sequence.length}_${currentPlayer.id}_${replayNonce}`;
    if (playbackKey === lastAutoPlaybackKeyRef.current) return;
    lastAutoPlaybackKeyRef.current = playbackKey;

    runSequenceShowcase(state.sequence, tempoMs);
  }, [
    clearPlaybackTimers,
    currentPlayer.id,
    isMyTurn,
    replayNonce,
    runSequenceShowcase,
    state.inputProgress,
    state.phase,
    state.round,
    state.sequence,
    tempoMs,
  ]);

  // Celebratory 1.4s zero-blur Callout Ribbon
  useEffect(() => {
    const key = `${state.round}_${state.turnCount}_${state.phase}_${state.lastBanner ?? ''}`;
    if (key === lastRibbonKeyRef.current) return;
    lastRibbonKeyRef.current = key;

    const banner = state.lastBanner ?? '';
    let next: { text: string; tone: 'gold' | 'rose' | 'emerald' } | null = null;
    if (banner.includes('NHẦM MÀU')) {
      next = { text: '💥 NHẦM MÀU RỒI!', tone: 'rose' };
      soundManager.playAlert();
    } else if (banner.includes('TĂNG TỐC')) {
      next = { text: `🔥 TĂNG TỐC! VÒNG ${state.round}!`, tone: 'gold' };
      soundManager.playCoin();
    } else if (banner.includes('HOÀN HẢO')) {
      next = { text: '✨ CHUỖI HOÀN HẢO!', tone: 'emerald' };
      soundManager.playCoin();
    }

    if (!next) return;
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    setCalloutRibbon({ id: Date.now(), ...next });
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);
  }, [state.lastBanner, state.phase, state.round, state.turnCount]);

  // Victory confetti
  useEffect(() => {
    if (state.phase === 'game_over' && lastPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      triggerHaptic('success');
      if (state.winnerId === myPlayer.id) {
        try {
          void confetti({
            particleCount: 85,
            spread: 75,
            origin: { y: 0.58 },
            colors: ['#FB7185', '#FBBF24', '#22D3EE', '#C084FC'],
          });
        } catch {
          // ignore headless
        }
      }
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayer.id]);

  // Reactions & chat effects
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
        { id: r.id, emoji: r.emoji, playerName: r.senderName, leftPct: 16 + Math.random() * 66 },
      ]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((x) => x.id !== r.id));
      }, 2400);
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

  // Fullscreen & clean teardown on unmount
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      clearPlaybackTimers();
      if (padFlashTimerRef.current !== null) window.clearTimeout(padFlashTimerRef.current);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [clearPlaybackTimers]);

  const handlePadInput = useCallback(
    async (pad: SimonPadColor) => {
      if (!isMyTurn || isPlayingBack || busy || state.phase !== 'playing') return;

      // Instant visual + musical chime + light haptic feedback
      setLitPad(pad);
      playPadChime(pad, 0.24);
      triggerHaptic('light');
      if (padFlashTimerRef.current !== null) window.clearTimeout(padFlashTimerRef.current);
      padFlashTimerRef.current = window.setTimeout(() => {
        setLitPad(null);
        padFlashTimerRef.current = null;
      }, 210);

      setBusy(true);
      try {
        const res = await onAction({
          type: 'SUBMIT_SEQUENCE_STEP',
          playerId: myPlayer.id,
          pad,
        });
        if (!res.ok && res.error) {
          setToastError(res.error);
          soundManager.playAlert();
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, isMyTurn, isPlayingBack, myPlayer.id, onAction, playPadChime, state.phase]
  );

  const handleUseReplay = useCallback(async () => {
    if (!isMyTurn || isPlayingBack || busy || myPlayer.replaysLeft <= 0 || state.inputProgress > 0) {
      return;
    }
    setBusy(true);
    try {
      const res = await onAction({ type: 'USE_REPLAY', playerId: myPlayer.id });
      if (res.ok) {
        setReplayNonce((n) => n + 1);
      } else if (res.error) {
        setToastError(res.error);
      }
    } finally {
      setBusy(false);
    }
  }, [busy, isMyTurn, isPlayingBack, myPlayer.id, myPlayer.replaysLeft, onAction, state.inputProgress]);

  const handleRematch = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await onAction({ type: 'REMATCH', playerId: myPlayer.id });
      if (res.ok) {
        lastAutoPlaybackKeyRef.current = '';
        setReplayNonce((n) => n + 1);
      } else if (res.error) {
        setToastError(res.error);
      }
    } finally {
      setBusy(false);
    }
  }, [busy, myPlayer.id, onAction]);

  // Keyboard support: 1 / 2 / 3 / 4 map directly to the 4 musical pads!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showChat || showRules) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === '1') void handlePadInput(0);
      else if (e.key === '2') void handlePadInput(1);
      else if (e.key === '3') void handlePadInput(2);
      else if (e.key === '4') void handlePadInput(3);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePadInput, showChat, showRules]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleCopyInvite = async () => {
    try {
      const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setToastError(`Mã phòng: ${snapshot.roomCode}`);
    }
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const winnerPlayer = state.winnerId ? getSimonSaysPlayer(state, state.winnerId) : null;
  const canReplayNow =
    isMyTurn && !isPlayingBack && !busy && myPlayer.replaysLeft > 0 && state.inputProgress === 0;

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
              <span className="hidden sm:inline">Sảnh</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-fuchsia-200 truncate">
            <span>🎨</span>
            <span className="hidden md:inline">Ghi Nhớ Sắc Màu</span>
            <span className="hidden min-[460px]:inline md:hidden">Sắc Màu</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-fuchsia-500/25 border border-fuchsia-300/45 text-fuchsia-100 shrink-0">
            Vòng {state.round}/{state.settings.maxRound}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full border truncate ${
              isPlayingBack
                ? 'bg-sky-500/25 border-sky-300 text-sky-100 animate-pulse'
                : isMyTurn
                  ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                  : 'bg-white/10 border-white/15 text-white/85'
            }`}
          >
            {isGameOver
              ? '👑 Kết thúc'
              : isPlayingBack
                ? '👀 Quan sát chuỗi...'
                : isMyTurn
                  ? `🎵 Lặp lại (${state.inputProgress}/${state.sequence.length})`
                  : `⏳ ${currentPlayer.name}`}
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
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Link2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật Ghi Nhớ Sắc Màu"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            title="Nhắn tin"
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
            title="Âm thanh"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toàn màn hình"
            className="hidden sm:flex h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 items-center justify-center cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      {/* Main Landscape Layout: Left 4-Quadrant Neon Musical Wheel + Right Score & Controls */}
      <div className="relative flex-1 min-h-0 flex flex-row items-stretch justify-center gap-2 sm:gap-4 p-1.5 sm:p-3 overflow-hidden">
        {/* LEFT/CENTER: 4-Quadrant Glowing Musical Simon Board */}
        <div
          data-ui-slot="board"
          data-ui-label="Bảng Sắc Màu Âm Nhạc"
          className="relative flex-1 min-w-0 min-h-0 flex flex-col items-center justify-center gap-2 overflow-hidden"
        >
          {/* Circular 4-Quadrant Neon Simon Wheel */}
          <div className="relative w-[228px] h-[228px] sm:w-[264px] sm:h-[264px] [@media(min-height:540px)]:w-[332px] [@media(min-height:540px)]:h-[332px] grid grid-cols-2 grid-rows-2 gap-2 sm:gap-2.5 p-2 rounded-full bg-slate-950/85 border-2 border-fuchsia-300/35 shadow-[0_12px_36px_rgba(0,0,0,0.65)] shrink-0">
            {SIMON_PADS.map((pad) => {
              const style = PAD_STYLES[pad.color];
              const isLit = litPad === pad.color;
              const disabledPad = !isMyTurn || isPlayingBack || busy || isGameOver;
              return (
                <button
                  key={pad.color}
                  type="button"
                  disabled={disabledPad}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    void handlePadInput(pad.color);
                  }}
                  aria-label={`Ô ${pad.name} (${pad.note}, phím ${pad.keyHint})`}
                  className={`relative border-2 transition-all duration-100 select-none touch-none flex flex-col items-center justify-center gap-0.5 ${
                    style.corner
                  } ${isLit ? style.lit : style.idle} ${
                    disabledPad ? 'cursor-default' : 'cursor-pointer active:scale-95'
                  }`}
                >
                  <span className="text-xl sm:text-2xl [@media(min-height:540px)]:text-3xl leading-none drop-shadow-sm">
                    {pad.emoji}
                  </span>
                  <span className={`text-[10px] sm:text-xs font-black tracking-wide ${style.labelText}`}>
                    {pad.name}
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-black/30 text-[9px] font-mono font-bold text-white/90">
                    [{pad.keyHint}] {pad.note}
                  </span>
                </button>
              );
            })}

            {/* Center Musical Status Medallion */}
            <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[74px] h-[74px] sm:w-[86px] sm:h-[86px] [@media(min-height:540px)]:w-[102px] [@media(min-height:540px)]:h-[102px] rounded-full bg-slate-950 border-[3px] border-amber-300/75 shadow-xl flex flex-col items-center justify-center text-center px-1">
              <Music
                className={`w-4 h-4 sm:w-5 sm:h-5 ${
                  isPlayingBack
                    ? 'text-sky-300 animate-bounce'
                    : isMyTurn
                      ? 'text-amber-300'
                      : 'text-fuchsia-300'
                }`}
              />
              <span className="text-[10px] sm:text-xs font-black text-white leading-tight mt-0.5">
                {isGameOver
                  ? 'Hết ván'
                  : isPlayingBack
                    ? `Xem ${Math.max(1, playbackIdx + 1)}/${state.sequence.length}`
                    : isMyTurn
                      ? `${state.inputProgress}/${state.sequence.length}`
                      : 'Chờ...'}
              </span>
              <span className="text-[8px] sm:text-[9px] font-bold text-fuchsia-200/80">
                {isPlayingBack ? '👀 Quan sát' : isMyTurn ? '👆 Bấm ngay' : currentPlayer.name.slice(0, 8)}
              </span>
            </div>
          </div>

          {/* Live Sequence Step Progress Dots */}
          <div className="flex items-center justify-center gap-1.5 flex-wrap max-w-[92%] px-2 py-1 rounded-full bg-slate-950/70 border border-white/12 shrink-0">
            {state.sequence.map((padColor, idx) => {
              const revealed =
                (isPlayingBack && idx <= playbackIdx) ||
                (!isPlayingBack && idx < state.inputProgress) ||
                isGameOver;
              const activeDot = isPlayingBack && idx === playbackIdx;
              return (
                <span
                  key={`${state.round}_dot_${idx}`}
                  className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border transition-all ${
                    revealed
                      ? `${PAD_STYLES[padColor].dot} ${activeDot ? 'scale-125 ring-2 ring-white' : ''}`
                      : 'bg-white/15 border-white/25'
                  }`}
                />
              );
            })}
          </div>

          {/* 1.4s Zero-Blur Dramatic Callout Ribbon */}
          {calloutRibbon && (
            <div
              key={calloutRibbon.id}
              className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full font-black text-xs sm:text-sm tracking-wide border shadow-xl whitespace-nowrap ${
                calloutRibbon.tone === 'rose'
                  ? 'bg-gradient-to-r from-rose-600 to-orange-600 text-white border-rose-200'
                  : calloutRibbon.tone === 'emerald'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-200'
                    : 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white border-amber-200'
              }`}
            >
              {calloutRibbon.text}
            </div>
          )}

          {toastError && (
            <div className="pointer-events-none absolute bottom-11 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-rose-600 text-white font-extrabold text-xs shadow-lg border border-rose-200">
              ⚠️ {toastError}
            </div>
          )}

          {floatingReactions.map((r) => (
            <div
              key={r.id}
              style={{ left: `${r.leftPct}%` }}
              className="pointer-events-none absolute bottom-8 z-30 flex flex-col items-center animate-bounce"
            >
              <span className="text-2xl drop-shadow-md">{r.emoji}</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] font-bold">
                {r.playerName}
              </span>
            </div>
          ))}
        </div>

        {/* RIGHT RAIL: Scoreboard, Tempo/Sequence Info, 1x Replay Lifeline & Reactions */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bảng Điểm & Hỗ Trợ"
          className="w-[216px] sm:w-[268px] lg:w-[306px] shrink-0 h-full min-h-0 flex flex-col justify-between gap-1.5 sm:gap-2 overflow-hidden"
        >
          {/* Player Cards */}
          <div className="flex flex-col gap-1 sm:gap-1.5 shrink-0">
            {state.players.map((pl) => {
              const active = state.phase === 'playing' && currentPlayer.id === pl.id;
              const avatar = getAvatarById(pl.avatarId);
              const isSelf = pl.id === myPlayer.id;
              return (
                <div
                  key={pl.id}
                  className={`rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 border transition flex items-center justify-between gap-2 ${
                    pl.eliminated
                      ? 'bg-rose-950/55 border-rose-400/40 opacity-70'
                      : active
                        ? 'bg-fuchsia-950/80 border-amber-300 ring-1 ring-amber-300/80 shadow-lg'
                        : 'bg-slate-950/70 border-white/15'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="text-sm leading-none shrink-0">{avatar.emoji}</span>
                      <span className="text-[11px] sm:text-xs font-black text-white truncate">
                        {pl.name}
                      </span>
                      {isSelf && (
                        <span className="px-1 py-0.2 rounded bg-amber-400/25 text-amber-200 text-[9px] font-black shrink-0">
                          Bạn
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[9px] sm:text-[10px] font-bold text-fuchsia-200/85">
                      <span>🎵 Max {pl.longestSequence}</span>
                      <span>★ {pl.wins}</span>
                      {pl.eliminated && <span className="text-rose-300">💥 Sai</span>}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg sm:text-xl font-black tabular-nums text-amber-300 leading-none">
                      {pl.score}đ
                    </div>
                    <div className="text-[9px] font-bold text-white/60 mt-0.5">
                      Vòng qua: {pl.roundsCleared}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Melody Info & 1x Replay Lifeline */}
          <div className="rounded-xl bg-slate-950/70 border border-white/12 px-2.5 py-2 flex flex-col gap-1.5 shrink-0">
            <div className="flex items-center justify-between text-[10px] sm:text-xs font-black text-fuchsia-100">
              <span>🎼 Độ dài chuỗi: {state.sequence.length} nốt</span>
              <span className="text-amber-300">⚡ {tempoMs}ms</span>
            </div>
            <p className="text-[10px] sm:text-[11px] font-bold text-white/80 leading-snug truncate">
              {isPlayingBack
                ? '👀 Hãy quan sát & lắng nghe thứ tự phát sáng!'
                : isMyTurn
                  ? `🎵 Bấm đúng nốt thứ ${state.inputProgress + 1}/${state.sequence.length} (phím 1-4)`
                  : state.statusText}
            </p>

            <button
              type="button"
              disabled={!canReplayNow}
              onClick={() => void handleUseReplay()}
              className={`w-full py-1.5 sm:py-2 px-2.5 rounded-xl font-black text-[11px] sm:text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                canReplayNow
                  ? 'bg-gradient-to-r from-amber-300 to-orange-400 hover:brightness-105 text-slate-950 shadow-md active:scale-95'
                  : 'bg-white/10 text-white/60 border border-white/15'
              }`}
              title="Phát lại chuỗi sắc màu 1 lần duy nhất mỗi ván"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Xem lại chuỗi ({myPlayer.replaysLeft}/1)</span>
            </button>
          </div>

          {/* Color Key Legend & Quick Reactions */}
          <div className="flex flex-col gap-1 shrink-0">
            <div className="grid grid-cols-4 gap-1 text-center text-[9px] font-black">
              {SIMON_PADS.map((p) => (
                <div
                  key={p.color}
                  className="py-1 rounded-lg bg-slate-950/65 border border-white/10 text-white/85"
                >
                  {p.emoji} {p.keyHint}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-1 bg-slate-950/65 border border-white/12 rounded-xl px-2 py-1">
              <div className="flex items-center gap-0.5">
                {REACTION_EMOJIS.slice(0, 5).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => void onSendReaction(em)}
                    title={`Thả ${em}`}
                    className="w-6 h-6 rounded-lg hover:bg-white/15 flex items-center justify-center text-sm cursor-pointer transition hover:scale-110"
                  >
                    {em}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRematch()}
                className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-black text-amber-200 cursor-pointer whitespace-nowrap"
              >
                Ván mới
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Game Over Victory Modal (clear of bottom-right Dare Wheel via pb-16) */}
      {isGameOver && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/72 p-3 pb-16">
          <div className="w-full max-w-md rounded-2xl bg-slate-950/95 border border-amber-300/50 p-4 shadow-2xl text-white">
            <div className="flex items-center gap-2 mb-2">
              <Trophy className="w-5 h-5 text-amber-300 shrink-0" />
              <h2 className="text-base font-black text-amber-200">
                👑 {winnerPlayer?.name ?? 'Người chiến thắng'} Siêu Trí Nhớ!
              </h2>
            </div>
            <p className="text-xs font-bold text-fuchsia-200 mb-3">{state.statusText}</p>

            <div className="space-y-1.5 mb-3.5">
              {state.players.map((pl) => (
                <div
                  key={pl.id}
                  className={`flex items-center justify-between px-3 py-1.5 rounded-xl border text-xs ${
                    pl.id === state.winnerId
                      ? 'bg-amber-400/20 border-amber-300/60'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span>{getAvatarById(pl.avatarId).emoji}</span>
                    <span className="font-black truncate">{pl.name}</span>
                    {pl.id === state.winnerId && <span>👑</span>}
                  </div>
                  <div className="flex items-center gap-2.5 font-extrabold shrink-0">
                    <span className="text-amber-200">{pl.score}đ</span>
                    <span className="text-cyan-200">Max {pl.longestSequence} nốt</span>
                  </div>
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
                disabled={busy}
                onClick={() => void handleRematch()}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-amber-500 hover:brightness-110 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-lg cursor-pointer arcade-btn-3d"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Chơi lại ngay!</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-3">
          <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-fuchsia-400/35 p-4 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-black text-fuchsia-200">
                🎨 Luật Ghi Nhớ Sắc Màu Âm Nhạc
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed list-disc pl-4">
              <li>Quan sát và lắng nghe chuỗi 4 ô màu phát sáng (<strong>❤️ Hồng C4 · ⭐ Vàng E4 · 💎 Xanh G4 · 🎵 Tím C5</strong>).</li>
              <li>Chạm trực tiếp 4 ô màu (hoặc bấm phím <strong>1 / 2 / 3 / 4</strong>) theo đúng thứ tự vừa phát.</li>
              <li>Mỗi khi cả hai vượt qua vòng hiện tại, chuỗi <strong>tăng thêm +1 nốt</strong> và <strong>tốc độ nhanh dần</strong>!</li>
              <li>Mỗi người có <strong>1 lần trợ giúp 🔁 Xem lại chuỗi</strong> mỗi ván trước khi bắt đầu gõ.</li>
              <li>Ai bấm nhầm màu trước sẽ thua vòng — trụ vững đến cùng hoặc hoàn thành 12 vòng để vô địch!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Slide-over Chat Drawer */}
      {showChat && (
        <div className="fixed inset-y-0 right-0 z-40 w-72 max-w-[84vw] bg-slate-950/95 border-l border-white/15 flex flex-col p-3 shadow-2xl">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-xs font-black text-fuchsia-200">💬 Trò chuyện Sắc Màu</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1 py-2 border-b border-white/10 overflow-x-auto">
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="w-7 h-7 shrink-0 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 py-2">
            {snapshot.chat.length === 0 ? (
              <p className="text-[11px] text-white/50 text-center mt-4">
                Cổ vũ trí nhớ siêu đỉnh của người thương nào 🎨✨
              </p>
            ) : (
              snapshot.chat.map((msg) => (
                <div
                  key={msg.id}
                  className={`px-2.5 py-1.5 rounded-xl text-xs ${
                    msg.senderId === myPlayerId ? 'bg-fuchsia-500/25 ml-4' : 'bg-white/10 mr-4'
                  }`}
                >
                  <div className="text-[10px] font-bold text-fuchsia-200">{msg.senderName}</div>
                  <div className="text-white/95 break-words">{msg.text}</div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={(e) => void handleSendChatSubmit(e)} className="flex gap-1.5 pt-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn tin..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-fuchsia-400"
            />
            <button
              type="submit"
              className="w-8 h-8 rounded-xl bg-fuchsia-500 hover:bg-fuchsia-400 flex items-center justify-center cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
