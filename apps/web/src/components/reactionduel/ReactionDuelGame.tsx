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
  getReactionReflexRating,
  rollCalibratedBotReflexMs,
  type ReactionBotDifficulty,
  type ReactionDuelAction,
  type ReactionDuelState,
} from '../../../../../packages/shared/src/games/reactionduel/index';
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
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface ReactionDuelGameProps {
  snapshot?: RoomSnapshot;
  state: ReactionDuelState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: ReactionDuelAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

type SignalStage = 'idle' | 'waiting' | 'bait' | 'go' | 'flash_result';

const DIFFICULTY_META: Record<
  ReactionBotDifficulty,
  { label: string; avgMs: string }
> = {
  easy: { label: 'Dễ', avgMs: '~380ms' },
  normal: { label: 'Vừa', avgMs: '~285ms' },
  hard: { label: 'Khó', avgMs: '~215ms' },
};

export function ReactionDuelGame({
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
}: ReactionDuelGameProps) {
  const [signalStage, setSignalStage] = useState<SignalStage>('idle');
  const [botDifficulty, setBotDifficulty] = useState<ReactionBotDifficulty>('normal');
  const [splitScreen2P, setSplitScreen2P] = useState<boolean>(
    () => mode === 'local' && state.players.every((p) => !p.isBot)
  );
  const [lastFlashMsg, setLastFlashMsg] = useState<{ text: string; tone: 'win' | 'lose' | 'foul' } | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const timersRef = useRef<number[]>([]);
  const goStartedAtRef = useRef<number>(0);
  const rolledBotMsRef = useRef<number>(285);
  const roundResolvedRef = useRef<boolean>(false);
  const prevPhaseRef = useRef(state.phase);

  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? null,
    [state.players, myPlayer?.id]
  );

  const isSplitActive = Boolean(splitScreen2P && rivalPlayer);

  const clearAllTimers = useCallback(() => {
    for (const tid of timersRef.current) {
      window.clearTimeout(tid);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  // Reset signal stage cleanly if match resets or enters game_over
  useEffect(() => {
    if (state.phase === 'game_over') {
      clearAllTimers();
      setSignalStage('idle');
      if (prevPhaseRef.current !== 'game_over') {
        if (soundEnabled) soundManager.playWin();
        if (state.winnerId === myPlayer?.id) {
          try {
            confetti({ particleCount: 65, spread: 75, origin: { y: 0.6 } });
          } catch {
            // ignore in headless mode
          }
        }
      }
    }
    prevPhaseRef.current = state.phase;
  }, [clearAllTimers, myPlayer?.id, soundEnabled, state.phase, state.winnerId]);

  const startReflexSignal = useCallback(() => {
    if (state.phase === 'game_over') return;
    if (state.phase === 'round_over' && myPlayer) {
      void onAction({ type: 'NEXT_ROUND', playerId: myPlayer.id });
    }

    clearAllTimers();
    roundResolvedRef.current = false;
    setLastFlashMsg(null);
    setSignalStage('waiting');
    if (soundEnabled) soundManager.playStone();

    const botMs = rollCalibratedBotReflexMs(botDifficulty);
    rolledBotMsRef.current = botMs;

    const totalWaitMs = Math.round(1500 + Math.random() * 2500);
    const shouldBait = Math.random() < 0.35 && totalWaitMs > 2300;

    if (shouldBait) {
      const baitAt = Math.round(850 + Math.random() * 600);
      const tBait = window.setTimeout(() => {
        if (roundResolvedRef.current) return;
        setSignalStage('bait');
        if (soundEnabled) soundManager.playReaction();
      }, baitAt);
      const tBackRed = window.setTimeout(() => {
        if (roundResolvedRef.current) return;
        setSignalStage('waiting');
      }, baitAt + 520);
      timersRef.current.push(tBait, tBackRed);
    }

    const tGo = window.setTimeout(() => {
      if (roundResolvedRef.current) return;
      goStartedAtRef.current = performance.now();
      setSignalStage('go');
      if (soundEnabled) soundManager.playCorrect();
      triggerHaptic('medium');

      // In Vs Bot (non-split-screen), schedule Bot's calibrated reflex hit
      if (!isSplitActive && rivalPlayer && myPlayer) {
        const tBot = window.setTimeout(() => {
          if (roundResolvedRef.current) return;
          roundResolvedRef.current = true;
          clearAllTimers();
          const slowMyMs = botMs + 135;
          setSignalStage('flash_result');
          setLastFlashMsg({
            text: `🤖 ${rivalPlayer.name} nhanh tay hơn (${botMs} ms)!`,
            tone: 'lose',
          });
          if (soundEnabled) soundManager.playAlert();
          void onAction({
            type: 'SUBMIT_ROUND_RESULT',
            playerId: myPlayer.id,
            myMs: slowMyMs,
            rivalMs: botMs,
            falseStartBy: null,
          });
        }, botMs);
        timersRef.current.push(tBot);
      }
    }, totalWaitMs);

    timersRef.current.push(tGo);
  }, [botDifficulty, clearAllTimers, isSplitActive, myPlayer, onAction, rivalPlayer, soundEnabled, state.phase]);

  const handleReflexTap = useCallback(
    (tapperId: string) => {
      if (state.phase === 'game_over' || roundResolvedRef.current) return;
      if (signalStage === 'idle' || signalStage === 'flash_result') {
        startReflexSignal();
        return;
      }

      roundResolvedRef.current = true;
      clearAllTimers();

      const actor = myPlayer;
      if (!actor) return;

      // False start during Red Wait or Yellow Bait!
      if (signalStage === 'waiting' || signalStage === 'bait') {
        const offender = state.players.find((p) => p.id === tapperId) ?? actor;
        setSignalStage('flash_result');
        setLastFlashMsg({
          text: `💥 ${offender.name} BẤM SỚM (PHẠM QUY)!`,
          tone: 'foul',
        });
        if (soundEnabled) soundManager.playAlert();
        triggerHaptic('medium');
        void onAction({
          type: 'SUBMIT_ROUND_RESULT',
          playerId: actor.id,
          myMs: null,
          rivalMs: null,
          falseStartBy: offender.id,
        });
        return;
      }

      // Valid tap during Green GO!
      const elapsedMs = Math.max(45, Math.round(performance.now() - goStartedAtRef.current));
      const rating = getReactionReflexRating(elapsedMs);

      if (isSplitActive && rivalPlayer) {
        const isMyTap = tapperId === actor.id;
        const winner = isMyTap ? actor : rivalPlayer;
        setSignalStage('flash_result');
        setLastFlashMsg({
          text: `${rating.emoji} ${winner.name} thắng chớp nhoáng — ${elapsedMs} ms (${rating.label})`,
          tone: 'win',
        });
        if (soundEnabled) soundManager.playBigHit();
        triggerHaptic('success');
        void onAction({
          type: 'SUBMIT_ROUND_RESULT',
          playerId: actor.id,
          myMs: isMyTap ? elapsedMs : elapsedMs + 90,
          rivalMs: isMyTap ? elapsedMs + 90 : elapsedMs,
          falseStartBy: null,
        });
        return;
      }

      // Vs Bot clean tap before Bot timer fired!
      const botMs = Math.max(elapsedMs + 25, rolledBotMsRef.current);
      setSignalStage('flash_result');
      setLastFlashMsg({
        text: `${rating.emoji} ${elapsedMs} ms — ${rating.label} (Nhanh hơn ${botMs - elapsedMs} ms!)`,
        tone: 'win',
      });
      if (soundEnabled) soundManager.playBigHit();
      triggerHaptic('success');
      void onAction({
        type: 'SUBMIT_ROUND_RESULT',
        playerId: actor.id,
        myMs: elapsedMs,
        rivalMs: botMs,
        falseStartBy: null,
      });
    },
    [clearAllTimers, isSplitActive, myPlayer, onAction, rivalPlayer, signalStage, soundEnabled, startReflexSignal, state.phase, state.players]
  );

  // Keyboard controls: Space (single / Vs Bot), A = Left P1, L = Right P2 (2P split-screen)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (isSplitActive && rivalPlayer && myPlayer) {
        if (key === 'a') {
          e.preventDefault();
          handleReflexTap(myPlayer.id);
        } else if (key === 'l') {
          e.preventDefault();
          handleReflexTap(rivalPlayer.id);
        } else if (key === ' ' && (signalStage === 'idle' || signalStage === 'flash_result')) {
          e.preventDefault();
          startReflexSignal();
        }
      } else if ((key === ' ' || key === 'enter') && myPlayer) {
        e.preventDefault();
        handleReflexTap(myPlayer.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReflexTap, isSplitActive, myPlayer, rivalPlayer, signalStage, startReflexSignal]);

  const handleRematch = () => {
    if (!myPlayer) return;
    clearAllTimers();
    setSignalStage('idle');
    setLastFlashMsg(null);
    if (soundEnabled) soundManager.playCard();
    void onAction({ type: 'REMATCH', playerId: myPlayer.id });
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore unsupported fullscreen
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !onSendChat) return;
    setChatInput('');
    void onSendChat(text);
  };

  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'bear');
  const rivalAvatar = rivalPlayer ? getAvatarById(rivalPlayer.avatarId) : null;
  const lastRecord = state.history[state.history.length - 1] ?? null;

  const arenaBgClass =
    signalStage === 'go'
      ? 'bg-gradient-to-br from-emerald-500 via-green-500 to-teal-500 border-emerald-200'
      : signalStage === 'bait'
      ? 'bg-gradient-to-br from-amber-500 via-yellow-500 to-orange-500 border-amber-200'
      : signalStage === 'waiting'
      ? 'bg-gradient-to-br from-rose-700 via-red-700 to-rose-800 border-rose-400/60'
      : 'bg-gradient-to-br from-[#1B1335] via-[#241645] to-[#17112E] border-pink-400/35';

  return (
    <GameChromeV3
      preset="neon_arena"
      celebrate={state.phase === 'game_over'}
      header={
        <div className="h-full px-2 sm:px-3 flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-1.5 min-w-0">
            {onBackToLobby && (
              <button
                type="button"
                onClick={() => void onBackToLobby()}
                className="px-2 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Phòng</span>
              </button>
            )}
            {onLeave && (
              <button
                type="button"
                onClick={onLeave}
                className="px-2 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Sảnh</span>
              </button>
            )}
            <span className="font-black text-xs sm:text-sm truncate ml-1 inline-flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              Phản Xạ Tia Chớp
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-300/40 text-[10px] font-black shrink-0">
              Hiệp {state.roundNumber} · Chạm {state.settings.targetWins}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
              aria-label="Luật chơi"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            {onSendChat && (
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
                aria-label="Trò chuyện"
              >
                <MessageCircle className="w-3.5 h-3.5" />
              </button>
            )}
            {onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
                aria-label="Âm thanh"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer hidden sm:flex"
              aria-label="Toàn màn hình"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      }
    >
      {/* Zero-Scroll Landscape Reflex Duel Arena */}
      <div className="h-full w-full flex flex-row gap-2 p-1.5 sm:p-2.5 overflow-hidden bg-[#0E0A1F] text-white">
        {/* Left/Main Column: Reflex Signal Stage (board) + Big Tap Pads (controls) */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 min-h-0">
          {/* Board Slot (Sibling, non-nested) */}
          <div
            data-ui-slot="board"
            className={`flex-1 min-h-0 relative rounded-2xl border-2 overflow-hidden flex flex-col items-center justify-center p-3 text-center transition-colors duration-75 select-none ${arenaBgClass}`}
          >
            {signalStage === 'waiting' && (
              <div className="space-y-1.5 pointer-events-none">
                <div className="text-4xl sm:text-5xl">🔴</div>
                <h2 className="text-xl sm:text-3xl font-black tracking-wide text-white">
                  CHỜ TÍN HIỆU...
                </h2>
                <p className="text-xs sm:text-sm font-bold text-rose-100">
                  Đừng bấm vội! Chỉ bấm ngay khi màn hình hóa XANH LÁ 🟢
                </p>
              </div>
            )}

            {signalStage === 'bait' && (
              <div className="space-y-1.5 pointer-events-none">
                <div className="text-4xl sm:text-5xl">🟡</div>
                <h2 className="text-xl sm:text-3xl font-black tracking-wide text-slate-950">
                  CẢNH BÁO GIẢ — ĐỪNG BẤM!!
                </h2>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                  Bẫy tâm lý đó, bình tĩnh giữ tay lại nhé! 😜
                </p>
              </div>
            )}

            {signalStage === 'go' && (
              <div className="space-y-1.5 pointer-events-none">
                <div className="text-5xl sm:text-6xl">⚡</div>
                <h2 className="text-2xl sm:text-4xl font-black tracking-wider text-white">
                  🟢 BẤM NGAY!! ⚡
                </h2>
                <p className="text-xs sm:text-sm font-extrabold text-emerald-50">
                  {isSplitActive
                    ? 'Trái [A] hoặc Phải [L] — Ai nhanh tay hơn?!'
                    : 'Chạm ngay nút bên dưới hoặc nhấn [Space]!'}
                </p>
              </div>
            )}

            {(signalStage === 'idle' || signalStage === 'flash_result') && state.phase !== 'game_over' && (
              <div className="max-w-md space-y-2.5">
                {lastFlashMsg ? (
                  <div
                    className={`anim-tile-pop rounded-2xl border-2 px-4 py-2.5 text-sm sm:text-base font-black shadow-lg ${
                      lastFlashMsg.tone === 'win'
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                        : lastFlashMsg.tone === 'foul'
                        ? 'bg-rose-500/30 border-rose-400 text-rose-100'
                        : 'bg-amber-500/25 border-amber-400 text-amber-100'
                    }`}
                  >
                    {lastFlashMsg.text}
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="text-3xl sm:text-4xl">⚡</div>
                    <h2 className="text-lg sm:text-2xl font-black text-white">
                      Sẵn Sàng Đọ Tốc Độ Phản Xạ!
                    </h2>
                    <p className="text-xs font-semibold text-slate-300">
                      {lastRecord ? lastRecord.summary : state.statusText}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={startReflexSignal}
                  className="arcade-btn-3d px-6 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-pink-500 to-rose-500 text-white font-black text-sm sm:text-base inline-flex items-center gap-2 shadow-xl cursor-pointer"
                >
                  <Zap className="w-4 h-4 fill-white" />
                  <span>
                    {state.history.length > 0
                      ? `Bắt Đầu Hiệp ${state.phase === 'round_over' ? state.roundNumber + 1 : state.roundNumber}!`
                      : 'Bắt Đầu Đếm Tín Hiệu!'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Game Over Victory Overlay */}
            {state.phase === 'game_over' && (
              <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/60 bg-[#1B1234] p-3.5 text-center space-y-2.5 shadow-2xl">
                <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                  👑 Chung Cuộc Phản Xạ Tia Chớp
                </div>
                <p className="text-sm sm:text-base font-black text-white leading-snug">
                  {state.winReason}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {state.players.map((p) => {
                    const av = getAvatarById(p.avatarId);
                    const isWinner = state.winnerId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl border p-2 text-left ${
                          isWinner
                            ? 'bg-amber-500/20 border-amber-400/60'
                            : 'bg-white/5 border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-black">
                          <span className="truncate">
                            {av.emoji} {p.name}
                          </span>
                          {isWinner && <span>👑</span>}
                        </div>
                        <div className="text-lg font-black text-amber-300 tabular-nums">
                          {p.wins} thắng
                        </div>
                        <div className="text-[10px] font-bold text-slate-300">
                          Kỷ lục: {p.bestMs !== null ? `${p.bestMs} ms` : '—'} · Sớm: {p.falseStarts}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleRematch}
                    className="arcade-btn-3d flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-pink-500 to-amber-500 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Đấu Lại BO{state.settings.targetWins * 2 - 1}</span>
                  </button>
                  {onLeave && (
                    <button
                      type="button"
                      onClick={onLeave}
                      className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-xs cursor-pointer"
                    >
                      ← Sảnh
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Controls Slot (Sibling, non-nested) — Single Huge Tap Pad OR 2P Split-Screen Pads */}
          <div data-ui-slot="controls" className="shrink-0">
            {isSplitActive && rivalPlayer && myPlayer ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleReflexTap(myPlayer.id);
                  }}
                  disabled={state.phase === 'game_over'}
                  className="arcade-btn-3d h-14 sm:h-16 rounded-2xl border-2 border-rose-300/70 bg-gradient-to-b from-rose-500 to-pink-600 text-white font-black text-sm sm:text-base flex flex-col items-center justify-center touch-none select-none cursor-pointer disabled:opacity-45"
                >
                  <span>
                    {myAvatar.emoji} {myPlayer.name} BẤM!
                  </span>
                  <span className="text-[10px] font-bold opacity-90">Phím [A] · Nửa Trái</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleReflexTap(rivalPlayer.id);
                  }}
                  disabled={state.phase === 'game_over'}
                  className="arcade-btn-3d h-14 sm:h-16 rounded-2xl border-2 border-sky-300/70 bg-gradient-to-b from-sky-500 to-indigo-600 text-white font-black text-sm sm:text-base flex flex-col items-center justify-center touch-none select-none cursor-pointer disabled:opacity-45"
                >
                  <span>
                    {rivalAvatar?.emoji ?? '💙'} {rivalPlayer.name} BẤM!
                  </span>
                  <span className="text-[10px] font-bold opacity-90">Phím [L] · Nửa Phải</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (myPlayer) handleReflexTap(myPlayer.id);
                }}
                disabled={state.phase === 'game_over'}
                className={`arcade-btn-3d w-full h-14 sm:h-16 rounded-2xl border-2 font-black text-base sm:text-lg flex items-center justify-center gap-2 touch-none select-none cursor-pointer disabled:opacity-45 ${
                  signalStage === 'go'
                    ? 'bg-gradient-to-r from-emerald-400 to-green-500 border-white text-slate-950'
                    : signalStage === 'waiting' || signalStage === 'bait'
                    ? 'bg-gradient-to-r from-rose-600 to-red-600 border-rose-300/60 text-white'
                    : 'bg-gradient-to-r from-pink-500 to-amber-500 border-pink-300/60 text-white'
                }`}
              >
                <Zap className="w-5 h-5" />
                <span>
                  {signalStage === 'go'
                    ? '⚡ BẤM NGAY LẬP TỨC!!'
                    : signalStage === 'waiting' || signalStage === 'bait'
                    ? '✋ CHỜ ĐÈN XANH LÁ...'
                    : '⚡ CHẠM ĐỂ BẮT ĐẦU HIỆP! [Space]'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Right Side Panel: Scoreboard, Mode/Bot Difficulty, Reflex History */}
        <aside className="w-[194px] sm:w-[236px] lg:w-[272px] shrink-0 h-full flex flex-col gap-1.5 min-h-0 overflow-hidden">
          {/* BO5 Scoreboard Card */}
          <div className="rounded-2xl border border-pink-300/25 bg-[#1B1335] p-2 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-black text-pink-200">
              <span className="inline-flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                BO{state.settings.targetWins * 2 - 1} Phản Xạ
              </span>
              <span className="text-amber-300">Chạm {state.settings.targetWins}</span>
            </div>

            {state.players.map((p) => {
              const av = getAvatarById(p.avatarId);
              const isMe = p.id === myPlayer?.id;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border px-2 py-1 flex items-center justify-between gap-1 text-xs ${
                    isMe
                      ? 'bg-rose-500/20 border-rose-400/50'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-black truncate">
                      {av.emoji} {p.name}
                    </div>
                    <div className="text-[9px] font-bold text-slate-300 tabular-nums">
                      Tốt nhất: {p.bestMs !== null ? `${p.bestMs}ms` : '—'}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/25 text-amber-200 font-black text-xs tabular-nums shrink-0">
                    ⚡ {p.wins}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Mode & Bot Difficulty Switcher */}
          <div className="rounded-2xl border border-white/15 bg-[#16102B] p-2 space-y-1.5 shrink-0">
            {rivalPlayer && (
              <button
                type="button"
                onClick={() => {
                  clearAllTimers();
                  setSignalStage('idle');
                  setSplitScreen2P((v) => !v);
                  if (soundEnabled) soundManager.playReaction();
                }}
                className={`w-full py-1 px-2 rounded-xl border text-[10px] font-black cursor-pointer transition-colors ${
                  isSplitActive
                    ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                    : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                }`}
              >
                {isSplitActive ? '✓ Đang Chia Đôi 2P (1 Máy)' : '👥 Chia Đôi Màn Hình 2P'}
              </button>
            )}

            {!isSplitActive && (
              <div className="grid grid-cols-3 gap-1">
                {(['easy', 'normal', 'hard'] as ReactionBotDifficulty[]).map((diff) => {
                  const active = botDifficulty === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => {
                        setBotDifficulty(diff);
                        if (soundEnabled) soundManager.playReaction();
                      }}
                      className={`py-1 rounded-lg border text-center text-[10px] font-black cursor-pointer ${
                        active
                          ? 'bg-pink-500/30 border-pink-400 text-white'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <div>{DIFFICULTY_META[diff].label}</div>
                      <div className="text-[8px] font-bold opacity-80">
                        {DIFFICULTY_META[diff].avgMs}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Reflex Rounds Log */}
          <div className="flex-1 min-h-0 rounded-2xl border border-white/15 bg-[#16102B] p-2 flex flex-col gap-1 overflow-y-auto">
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-300">
              ⏱️ Lịch Sử Tốc Độ
            </div>
            {state.history.length === 0 ? (
              <p className="text-[10px] font-semibold text-slate-400 leading-snug">
                Đèn chuyển XANH LÁ 🟢 hãy bấm nhanh nhất có thể! Cẩn thận đèn VÀNG 🟡 bẫy tâm lý nhé!
              </p>
            ) : (
              [...state.history].reverse().slice(0, 5).map((rec) => (
                <div
                  key={rec.roundNumber}
                  className="rounded-lg bg-white/5 border border-white/10 px-2 py-1 text-[10px] font-bold text-slate-200 leading-tight"
                >
                  <span className="text-amber-300 font-black">H{rec.roundNumber}: </span>
                  <span>{rec.summary}</span>
                </div>
              ))
            )}
          </div>

          {/* Quick Reactions */}
          {onSendReaction && (
            <div className="shrink-0 rounded-xl border border-white/15 bg-[#16102B] px-1.5 py-1 flex items-center justify-between gap-1">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    if (soundEnabled) soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="flex-1 py-0.5 rounded-lg hover:bg-white/15 text-sm cursor-pointer"
                  aria-label={`Thả ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-pink-400/45 bg-[#1B1234] text-white p-4 space-y-2.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">⚡ Luật Chơi Phản Xạ Tia Chớp</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs font-semibold space-y-1.5 text-slate-200 list-disc pl-4">
              <li>Bấm <b>Bắt Đầu</b> để vào trạng thái <b>🔴 Chờ Tín Hiệu</b> (1.5s–4.0s ngẫu nhiên).</li>
              <li>Thi thoảng sẽ có <b>🟡 Đèn Vàng Bẫy Tâm Lý</b> — tuyệt đối không bấm lúc đèn đỏ hoặc vàng nếu không sẽ bị <b>💥 Phạm Quy</b>!</li>
              <li>Ngay khi màn hình hóa <b>🟢 XANH LÁ</b>, chạm cực nhanh (hoặc nhấn <b>Space</b>) để đo tốc độ phản xạ theo mili-giây (<b>ms</b>)!</li>
              <li>Bật chế độ <b>👥 Chia Đôi Màn Hình 2P</b> để 2 người cùng đặt 2 ngón tay (hoặc phím <b>A</b> &amp; <b>L</b>) đọ tốc độ trên cùng một máy!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Compact Chat Drawer */}
      {showChat && onSendChat && (
        <div className="fixed right-2 bottom-2 z-50 w-72 max-h-[75dvh] rounded-2xl border-2 border-pink-400/45 bg-[#1B1234] text-white shadow-2xl flex flex-col overflow-hidden">
          <div className="px-3 py-2 border-b border-white/15 flex items-center justify-between">
            <span className="font-black text-xs">💬 Trò Chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-[100px] max-h-44 overflow-y-auto p-2 space-y-1.5 text-xs">
            {(snapshot?.chat ?? []).slice(-20).map((m) => (
              <div key={m.id} className="rounded-lg bg-white/10 px-2 py-1">
                <span className="font-black text-pink-300">{m.senderName}: </span>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleChatSubmit} className="p-2 border-t border-white/15 flex gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Trêu nhẹ người thương..."
              className="flex-1 min-w-0 rounded-lg bg-white/10 border border-white/20 px-2 py-1 text-xs text-white outline-none"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-lg bg-pink-500 text-white font-bold cursor-pointer"
              aria-label="Gửi tin"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
