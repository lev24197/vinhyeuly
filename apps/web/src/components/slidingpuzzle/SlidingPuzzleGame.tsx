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
  SLIDING_MAX_HINTS,
  findBestSlidingHintMove,
  getMovableIndices,
  type SlidingPuzzleAction,
  type SlidingPuzzleState,
  type SlidingSize,
} from '../../../../../packages/shared/src/games/slidingpuzzle/index';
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
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { GameChromeV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface SlidingPuzzleGameProps {
  snapshot: RoomSnapshot;
  state: SlidingPuzzleState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: SlidingPuzzleAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const SIZE_OPTIONS: ReadonlyArray<{
  size: SlidingSize;
  emoji: string;
  label: string;
}> = [
  { size: 3, emoji: '⚡', label: '3×3 Nhanh' },
  { size: 4, emoji: '🔥', label: '4×4 Thử Thách' },
];

// Vibrant pastel-rainbow tile styles with crisp dark ink contrast
const TILE_RAINBOW_STYLES: readonly string[] = [
  'bg-gradient-to-br from-rose-200 via-pink-200 to-rose-300 text-rose-950 border-rose-100',
  'bg-gradient-to-br from-orange-200 via-amber-200 to-orange-300 text-amber-950 border-orange-100',
  'bg-gradient-to-br from-yellow-200 via-amber-100 to-yellow-300 text-amber-950 border-yellow-100',
  'bg-gradient-to-br from-lime-200 via-emerald-100 to-lime-300 text-emerald-950 border-lime-100',
  'bg-gradient-to-br from-emerald-200 via-teal-100 to-emerald-300 text-teal-950 border-emerald-100',
  'bg-gradient-to-br from-cyan-200 via-sky-100 to-cyan-300 text-cyan-950 border-cyan-100',
  'bg-gradient-to-br from-sky-200 via-blue-100 to-sky-300 text-sky-950 border-sky-100',
  'bg-gradient-to-br from-indigo-200 via-violet-100 to-indigo-300 text-indigo-950 border-indigo-100',
  'bg-gradient-to-br from-violet-200 via-purple-100 to-violet-300 text-purple-950 border-violet-100',
  'bg-gradient-to-br from-fuchsia-200 via-pink-100 to-fuchsia-300 text-fuchsia-950 border-fuchsia-100',
  'bg-gradient-to-br from-pink-200 via-rose-100 to-pink-300 text-pink-950 border-pink-100',
  'bg-gradient-to-br from-amber-200 via-yellow-100 to-amber-300 text-amber-950 border-amber-100',
  'bg-gradient-to-br from-teal-200 via-cyan-100 to-teal-300 text-teal-950 border-teal-100',
  'bg-gradient-to-br from-blue-200 via-indigo-100 to-blue-300 text-blue-950 border-blue-100',
  'bg-gradient-to-br from-purple-200 via-fuchsia-100 to-purple-300 text-purple-950 border-purple-100',
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function SlidingPuzzleGame({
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
}: SlidingPuzzleGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1] ?? state.players[0],
    [state.players, myPlayer?.id]
  );

  // Local transient UX states (strictly on-demand, zero render-time AI)
  const [hintTile, setHintTile] = useState<{ index: number; value: number } | null>(null);
  const [callout, setCallout] = useState<string | null>(null);
  const [lastMovedValue, setLastMovedValue] = useState<number | null>(null);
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
  const myPlayerRef = useRef(myPlayer);
  myPlayerRef.current = myPlayer;
  const rivalPlayerRef = useRef(rivalPlayer);
  rivalPlayerRef.current = rivalPlayer;

  // Reset local hint & flash ONLY on round change, size switch, or rematch
  const prevRoundRef = useRef(state.roundNumber);
  const prevSizeRef = useRef(state.size);
  const lastResetTsRef = useRef(0);

  useEffect(() => {
    const resetTs =
      state.lastEvent?.type === 'rematch' || state.lastEvent?.type === 'size'
        ? state.lastEvent.timestamp
        : 0;
    const isNewReset = resetTs > 0 && resetTs !== lastResetTsRef.current;
    if (
      state.roundNumber !== prevRoundRef.current ||
      state.size !== prevSizeRef.current ||
      isNewReset
    ) {
      if (isNewReset) lastResetTsRef.current = resetTs;
      setHintTile(null);
      setCallout(null);
      setLastMovedValue(null);
    }
    prevRoundRef.current = state.roundNumber;
    prevSizeRef.current = state.size;
  }, [state.roundNumber, state.size, state.lastEvent]);

  // Auto-expire visual hint pulse & callout ribbon
  useEffect(() => {
    if (!hintTile) return;
    const t = window.setTimeout(() => setHintTile(null), 4500);
    return () => window.clearTimeout(t);
  }, [hintTile]);

  useEffect(() => {
    if (!callout) return;
    const t = window.setTimeout(() => setCallout(null), 2200);
    return () => window.clearTimeout(t);
  }, [callout]);

  useEffect(() => {
    if (lastMovedValue === null) return;
    const t = window.setTimeout(() => setLastMovedValue(null), 260);
    return () => window.clearTimeout(t);
  }, [lastMovedValue]);

  // Live Rival Bot periodic tile-slide timer during human play
  useEffect(() => {
    if (
      state.phase !== 'playing' ||
      !rivalPlayer ||
      !rivalPlayer.isBot ||
      rivalPlayer.finished ||
      myPlayer?.finished
    ) {
      return;
    }

    const baseMs = state.size === 3 ? 2350 : 1900;
    const jitter = Math.floor(Math.random() * 550) - 250;

    const timer = window.setTimeout(() => {
      const cur = stateRef.current;
      const bot = rivalPlayerRef.current;
      const me = myPlayerRef.current;
      if (
        cur.phase !== 'playing' ||
        !bot ||
        !bot.isBot ||
        bot.finished ||
        me?.finished
      ) {
        return;
      }
      const bestIdx = findBestSlidingHintMove(bot.tiles, cur.size);
      if (bestIdx === null) return;
      void onActionRef.current({
        type: 'SLIDE_TILE',
        playerId: bot.id,
        tileIndex: bestIdx,
      });
    }, Math.max(1150, baseMs + jitter));

    return () => window.clearTimeout(timer);
  }, [
    state.phase,
    state.size,
    rivalPlayer?.id,
    rivalPlayer?.isBot,
    rivalPlayer?.moves,
    rivalPlayer?.finished,
    myPlayer?.finished,
  ]);

  // Victory confetti & SFX
  const prevPhaseRef = useRef(state.phase);
  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      if (state.winnerId === myPlayer?.id) {
        soundManager.playWin();
        confetti({ particleCount: 95, spread: 75, origin: { y: 0.56 } });
      } else {
        soundManager.playAlert();
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayer?.id]);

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

  // Fullscreen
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

  const handleSlideTile = useCallback(
    async (tileIndex: number) => {
      const me = myPlayerRef.current;
      const cur = stateRef.current;
      if (cur.phase !== 'playing' || !me || me.finished || busy) return;
      const tileVal = me.tiles[tileIndex];
      if (!tileVal) return;

      const movable = getMovableIndices(me.tiles, cur.size);
      if (!movable.includes(tileIndex)) return;

      setHintTile(null);
      setLastMovedValue(tileVal);
      soundManager.playStone();

      setBusy(true);
      try {
        await onActionRef.current({
          type: 'SLIDE_TILE',
          playerId: me.id,
          tileIndex,
        });
      } finally {
        setBusy(false);
      }
    },
    [busy]
  );

  // On-demand 💡 Gợi ý bước đi: strictly computed on click (zero render-time AI)
  const handleShowOptimalHint = useCallback(() => {
    const me = myPlayerRef.current;
    const cur = stateRef.current;
    if (cur.phase !== 'playing' || !me || me.finished) return;

    const bestIdx = findBestSlidingHintMove(me.tiles, cur.size);
    if (bestIdx === null) return;
    const val = me.tiles[bestIdx];
    soundManager.playBigHit();
    setHintTile({ index: bestIdx, value: val });
    setCallout(`💡 Gợi ý: Chạm ô số ${val} để trượt!`);
  }, []);

  // Optional auto-slide step using engine USE_HINT (bounded to SLIDING_MAX_HINTS)
  const handleAutoStepHint = useCallback(async () => {
    const me = myPlayerRef.current;
    const cur = stateRef.current;
    if (cur.phase !== 'playing' || !me || me.finished || busy) return;
    if (me.hintsUsed >= SLIDING_MAX_HINTS) return;

    setHintTile(null);
    soundManager.playCorrect();
    setBusy(true);
    try {
      const res = await onActionRef.current({
        type: 'USE_HINT',
        playerId: me.id,
      });
      if (res.ok) {
        setCallout('✨ Đã trượt giúp 1 bước tối ưu!');
      }
    } finally {
      setBusy(false);
    }
  }, [busy]);

  // Arrow keys & WASD slide adjacent tile smoothly into the blank
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const cur = stateRef.current;
      const me = myPlayerRef.current;
      if (cur.phase !== 'playing' || !me || me.finished) return;

      const size = cur.size;
      const blankIdx = me.tiles.indexOf(0);
      if (blankIdx < 0) return;
      const br = Math.floor(blankIdx / size);
      const bc = blankIdx % size;

      let tileIdx = -1;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (br < size - 1) tileIdx = (br + 1) * size + bc;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (br > 0) tileIdx = (br - 1) * size + bc;
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (bc < size - 1) tileIdx = br * size + (bc + 1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (bc > 0) tileIdx = br * size + (bc - 1);
      } else {
        return;
      }

      e.preventDefault();
      if (tileIdx >= 0) {
        void handleSlideTile(tileIdx);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSlideTile]);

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

  const myTiles = myPlayer?.tiles ?? state.initialTiles;
  const totalNumbered = state.size * state.size - 1;
  const movableSet = useMemo(
    () => new Set(getMovableIndices(myTiles, state.size)),
    [myTiles, state.size]
  );

  const myPct = clamp(
    Math.round(((myPlayer?.correctCount ?? 0) / Math.max(1, totalNumbered)) * 100),
    0,
    100
  );
  const rivalPct = clamp(
    Math.round(((rivalPlayer?.correctCount ?? 0) / Math.max(1, totalNumbered)) * 100),
    0,
    100
  );
  const hintsLeft = Math.max(0, SLIDING_MAX_HINTS - (myPlayer?.hintsUsed ?? 0));
  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'peach');
  const rivalAvatar = getAvatarById(rivalPlayer?.avatarId ?? 'bunny');
  const winnerPlayer = state.players.find((p) => p.id === state.winnerId);

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={state.phase === 'game_over' && state.winnerId === myPlayer?.id}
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
          <span className="text-sm">🎯</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-pink-100 truncate">
            <span className="hidden md:inline">Ghép Hình Trượt {state.size}×{state.size}</span>
            <span className="md:hidden">Ghép Hình {state.size}×{state.size}</span>
          </span>
          <span className="rounded-full bg-pink-500/35 border border-pink-200/45 px-1.5 py-0.5 text-[10px] font-bold text-pink-50 shrink-0">
            Ván {state.roundNumber} · {myPct}%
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
      <div className="relative z-10 flex-1 min-h-0 flex flex-row gap-1.5 sm:gap-2.5 p-1.5 sm:p-2 overflow-hidden">
        {/* LEFT / CENTER: Pastel-Rainbow Sliding Puzzle Board */}
        <section
          data-ui-slot="board"
          data-ui-label="Bảng Ghép Hình Trượt"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center rounded-2xl bg-[#2B0F20]/92 border border-pink-300/35 p-1.5 sm:p-2.5 overflow-hidden"
        >
          {/* Floating on-demand hint/action callout ribbon */}
          {callout && (
            <div className="pointer-events-none absolute top-2 inset-x-0 z-20 flex justify-center px-2">
              <div className="rounded-full bg-emerald-950/95 border border-emerald-300/80 px-3 py-1 text-[11px] font-black text-emerald-100 shadow-lg">
                {callout}
              </div>
            </div>
          )}

          {/* Square Sliding Puzzle Frame */}
          <div
            className={`h-full max-h-full max-w-full aspect-square rounded-2xl bg-[#3D152E] border-2 border-pink-200/55 p-1.5 sm:p-2.5 shadow-2xl grid ${
              state.size === 3
                ? 'grid-cols-3 grid-rows-3 gap-1.5 sm:gap-2.5'
                : 'grid-cols-4 grid-rows-4 gap-1 sm:gap-2'
            }`}
            role="grid"
            aria-label={`Bảng Ghép Hình Trượt ${state.size}×${state.size}`}
          >
            {myTiles.map((val, idx) => {
              if (val === 0) {
                return (
                  <div
                    key={`blank-${idx}`}
                    aria-label="Ô trống"
                    className="rounded-xl sm:rounded-2xl bg-[#1E0916]/85 border-2 border-dashed border-pink-300/30 shadow-inner flex items-center justify-center"
                  >
                    <span className="text-pink-200/20 text-xs sm:text-sm font-black select-none">
                      ✦
                    </span>
                  </div>
                );
              }

              const isCorrectSpot = val === idx + 1;
              const isMovable = state.phase === 'playing' && movableSet.has(idx);
              const isHinted = hintTile !== null && hintTile.index === idx;
              const isJustMoved = lastMovedValue === val;
              const rainbowStyle =
                TILE_RAINBOW_STYLES[(val - 1) % TILE_RAINBOW_STYLES.length];

              return (
                <button
                  key={`tile-${val}`}
                  type="button"
                  disabled={!isMovable || busy}
                  onClick={() => void handleSlideTile(idx)}
                  aria-label={`Ô số ${val}${isCorrectSpot ? ', đã đúng vị trí' : ''}${
                    isHinted ? ', bước gợi ý tối ưu' : ''
                  }`}
                  className={`relative rounded-xl sm:rounded-2xl border-2 border-b-4 flex items-center justify-center select-none transition-all duration-150 ${rainbowStyle} ${
                    isHinted
                      ? 'ring-[3px] ring-emerald-300 border-emerald-200 animate-pulse shadow-[0_0_22px_rgba(16,185,129,0.9)] z-10 scale-[1.03]'
                      : isCorrectSpot
                        ? 'ring-2 ring-emerald-300 border-amber-200 shadow-[0_0_14px_rgba(52,211,153,0.5)]'
                        : 'shadow-md'
                  } ${
                    isMovable
                      ? 'cursor-pointer hover:brightness-105 active:scale-95'
                      : 'cursor-default'
                  } ${isJustMoved ? 'anim-tile-pop' : ''}`}
                >
                  {/* Optimal hint emerald glow badge */}
                  {isHinted && (
                    <span className="pointer-events-none absolute top-0.5 left-0.5 sm:top-1 sm:left-1 rounded-full bg-emerald-600 border border-emerald-200 px-1 py-0.5 text-[9px] sm:text-[10px] leading-none font-black text-white shadow">
                      💡
                    </span>
                  )}

                  {/* Correct-position emerald-gold sparkle badge */}
                  {isCorrectSpot && (
                    <span
                      className="pointer-events-none absolute top-0.5 right-0.5 sm:top-1 sm:right-1 inline-flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-emerald-500 border border-amber-200 text-[9px] sm:text-[10px] font-black text-white shadow"
                      aria-hidden="true"
                    >
                      ✓
                    </span>
                  )}

                  {/* Tile Number */}
                  <span
                    className={`font-black tabular-nums leading-none drop-shadow-sm ${
                      state.size === 3
                        ? 'text-2xl sm:text-4xl [@media(min-height:520px)]:text-5xl'
                        : 'text-lg sm:text-2xl [@media(min-height:520px)]:text-3xl'
                    }`}
                  >
                    {val}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Floating couple reactions */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/92 border border-pink-300/50 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Game Over Overlay */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1D0815]/86 p-3">
              <div className="w-full max-w-sm rounded-2xl bg-[#341127] border-2 border-pink-200/60 p-4 text-center shadow-2xl">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/60 text-amber-200 mx-auto mb-1">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  {winnerPlayer
                    ? `🏆 ${winnerPlayer.name} Chiến Thắng!`
                    : '🏁 Hoàn Thành Ghép Hình!'}
                </h2>
                <p className="mt-1 text-xs text-pink-100/90 font-semibold">
                  {state.winReason ?? state.statusText}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {state.players.map((p) => {
                    const pct = Math.round((p.correctCount / Math.max(1, totalNumbered)) * 100);
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl px-2.5 py-2 border ${
                          p.id === state.winnerId
                            ? 'bg-amber-400/20 border-amber-300/75'
                            : 'bg-black/35 border-white/15'
                        }`}
                      >
                        <div className="text-[11px] font-extrabold text-white truncate">
                          {p.name}
                        </div>
                        <div className="text-base font-black text-amber-200 tabular-nums">
                          {p.score}đ
                        </div>
                        <div className="text-[10px] text-pink-100/80">
                          {pct}% · {p.moves} bước
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3.5 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-300 to-amber-300 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Ván Mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT CONTROLS: Rival Progress Race Bar, Size Switcher, On-Demand Hint, Footer */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Tiến Độ & Gợi Ý"
          className="w-[232px] sm:w-[276px] lg:w-[308px] shrink-0 h-full flex flex-col gap-1 [@media(min-height:520px)]:gap-1.5 pb-0 [@media(min-height:520px)]:pb-11 min-h-0 overflow-hidden"
        >
          {/* Dual Progress & Move-Count Race Card */}
          <div className="rounded-xl bg-[#2B0F20]/95 border border-pink-300/35 px-2 py-1 [@media(min-height:520px)]:py-1.5 space-y-0.5 [@media(min-height:520px)]:space-y-1 shrink-0">
            {/* My Progress + Moves */}
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="font-extrabold text-pink-50 truncate">
                {myAvatar.emoji} {myPlayer?.name ?? 'Bạn'}
              </span>
              <span className="font-black text-amber-200 tabular-nums shrink-0">
                {myPlayer?.moves ?? 0} bước · {myPlayer?.score ?? 0}đ
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex-1 h-1.5 rounded-full bg-black/45 overflow-hidden">
                <div
                  style={{ width: `${myPct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-amber-300 transition-all duration-200"
                />
              </div>
              <span className="text-[10px] font-black text-emerald-200 tabular-nums w-8 text-right shrink-0">
                {myPct}%
              </span>
            </div>

            {/* Rival Progress + Moves */}
            {rivalPlayer && rivalPlayer.id !== myPlayer?.id && (
              <>
                <div className="pt-0.5 border-t border-white/10 flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-bold text-pink-200 truncate">
                    {rivalPlayer.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer.name}
                  </span>
                  <span className="font-black text-pink-200 tabular-nums shrink-0">
                    {rivalPct}% · {rivalPlayer.moves} bước
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-black/45 overflow-hidden">
                  <div
                    style={{ width: `${rivalPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-pink-400 to-fuchsia-300 transition-all duration-300"
                  />
                </div>
              </>
            )}
          </div>

          {/* 3x3 / 4x4 Mode Switcher (untruncated flex layout) */}
          <div className="flex items-center gap-1 shrink-0">
            {SIZE_OPTIONS.map((opt) => (
              <button
                key={opt.size}
                type="button"
                onClick={() =>
                  void onAction({
                    type: 'CHANGE_SIZE',
                    playerId: myPlayer?.id ?? myPlayerId,
                    size: opt.size,
                  })
                }
                className={`flex-1 h-7 [@media(min-height:520px)]:h-8 px-1.5 rounded-xl text-[10.5px] font-black transition cursor-pointer whitespace-nowrap text-center ${
                  state.size === opt.size
                    ? 'bg-gradient-to-r from-pink-300 to-amber-200 text-slate-950 shadow'
                    : 'bg-[#2B0F20]/90 border border-pink-300/25 text-pink-100/85 hover:bg-white/15'
                }`}
              >
                {opt.emoji} {opt.label}
              </button>
            ))}
          </div>

          {/* On-Demand Hint Controls: Primary Optimal Pulse + Auto-Step */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={state.phase !== 'playing' || Boolean(myPlayer?.finished)}
              onClick={handleShowOptimalHint}
              className="flex-1 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/75 text-emerald-50 text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap shadow"
              title="Chiếu sáng ô nên trượt tiếp theo bằng thuật toán tối ưu"
            >
              💡 Gợi ý bước đi
            </button>
            <button
              type="button"
              disabled={
                state.phase !== 'playing' || Boolean(myPlayer?.finished) || hintsLeft <= 0 || busy
              }
              onClick={() => void handleAutoStepHint()}
              className="shrink-0 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-amber-400/25 hover:bg-amber-400/40 border border-amber-300/60 text-amber-100 text-[10px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              title={`Tự trượt 1 bước tối ưu (còn ${hintsLeft} lượt)`}
            >
              ✨ Trượt ({hintsLeft})
            </button>
          </div>

          {/* Compact Stats Strip (Correct Tiles + Goal Order) */}
          <div className="rounded-xl bg-[#2B0F20]/95 border border-pink-300/25 px-2 py-1 flex items-center justify-between gap-1 text-[10px] font-bold text-pink-100/90 shrink-0">
            <span className="whitespace-nowrap">
              ✅ Đúng:{' '}
              <strong className="text-emerald-300 tabular-nums">
                {myPlayer?.correctCount ?? 0}/{totalNumbered}
              </strong>
            </span>
            <span className="whitespace-nowrap">
              🎯 Thứ tự:{' '}
              <strong className="text-amber-200 tabular-nums">1→{totalNumbered}</strong>
            </span>
          </div>

          {/* Tall-screen Goal Preview (only on height >= 520px so 844x390 & 667x375 stay roomy) */}
          <div className="hidden [@media(min-height:520px)]:flex flex-col gap-1 rounded-xl bg-[#2B0F20]/90 border border-pink-300/25 p-2 shrink-0">
            <div className="flex items-center justify-between text-[10px] font-bold text-pink-200/85">
              <span>🎯 Bảng đích {state.size}×{state.size}</span>
              <span className="text-emerald-200/90">Phím mũi tên / WASD</span>
            </div>
            <div
              className={`grid gap-1 ${
                state.size === 3 ? 'grid-cols-3' : 'grid-cols-4'
              }`}
            >
              {Array.from({ length: state.size * state.size }, (_, idx) => {
                const targetVal = idx === state.size * state.size - 1 ? 0 : idx + 1;
                const matched = targetVal !== 0 && myTiles[idx] === targetVal;
                return (
                  <div
                    key={idx}
                    className={`h-5 rounded flex items-center justify-center text-[10px] font-black tabular-nums border ${
                      targetVal === 0
                        ? 'bg-black/35 border-dashed border-pink-300/25 text-pink-200/30'
                        : matched
                          ? 'bg-emerald-500/35 border-emerald-300/70 text-emerald-100'
                          : 'bg-white/10 border-white/15 text-pink-100/75'
                    }`}
                  >
                    {targetVal === 0 ? '·' : targetVal}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Status & Quick Footer */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#2B0F20]/95 border border-pink-300/25 px-2 py-1 [@media(min-height:520px)]:py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[16px] text-[10.5px] font-semibold text-pink-100/90 leading-snug truncate"
              title={state.statusText}
            >
              {state.statusText}
            </p>

            <div className="mt-1 flex items-center gap-1 shrink-0">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="flex-1 min-w-[26px] h-6 rounded-lg bg-white/10 text-xs flex items-center justify-center hover:bg-white/20 active:scale-90 transition cursor-pointer"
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
                className="flex-1 h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[10.5px] font-bold text-pink-100 hover:bg-white/20 transition cursor-pointer"
              >
                <MessageCircleHeart className="h-3 w-3 text-rose-300" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-pink-500/30 border border-pink-300/40 px-2.5 text-[10.5px] font-bold text-pink-50 hover:bg-pink-500/40 transition cursor-pointer"
                title="Ván mới"
              >
                <RefreshCw className="h-3 w-3" />
                Mới
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div className="fixed inset-0 z-40 flex items-center justify-end bg-slate-950/65 p-2">
          <div className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#2B0F20] border border-pink-300/40 p-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-pink-300/20">
              <span className="text-xs font-extrabold text-pink-100">💬 Chat Hai Đứa</span>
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
                <div className="text-center text-pink-200/65 py-6">
                  Ai trượt ghép hình về đích nhanh nhất nào! 🎯
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/35 px-2 py-1">
                    <span className="font-bold text-amber-200">{msg.senderName}: </span>
                    <span className="text-pink-50">{msg.text}</span>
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
                className="flex-1 rounded-lg bg-black/40 border border-pink-300/30 px-2.5 py-1.5 text-xs text-white placeholder:text-pink-200/50 focus:outline-none focus:border-amber-200"
              />
              <button
                type="submit"
                className="rounded-lg bg-pink-300 px-2.5 text-slate-950 font-bold hover:brightness-110 cursor-pointer"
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
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#2B0F20] border border-pink-300/45 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-pink-300/20">
              <h3 className="text-sm font-black text-pink-100">
                🎯 Luật Chơi Ghép Hình Trượt 3×3 / 4×4
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-pink-100/90 leading-relaxed">
              <li>
                • Chạm vào bất kỳ ô số nào cùng hàng hoặc cột với ô trống (hoặc bấm phím{' '}
                <strong>Mũi tên / WASD</strong>) để trượt ghép thành dãy chuẩn{' '}
                <strong>1 → {totalNumbered}</strong> từ trái sang phải, trên xuống dưới.
              </li>
              <li>
                • Mỗi ô đặt đúng vị trí sẽ phát sáng viền <strong>ngọc lục bảo – vàng ✓</strong>.
                Cả 2 người cùng đua giải chung một đề đảm bảo 100% giải được!
              </li>
              <li>
                • Bấm <strong>💡 Gợi ý bước đi</strong> bất cứ lúc nào để chiếu sáng ô tối ưu tiếp
                theo, hoặc dùng <strong>✨ Trượt</strong> (tối đa {SLIDING_MAX_HINTS} lượt/ván) để
                trượt tự động 1 bước!
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-pink-300 to-amber-200 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Đua ghép hình ngay! ✨
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
