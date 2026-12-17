import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  HINT_MAX_RATIO,
  MAX_DRAW_STROKES,
  REACTION_EMOJIS,
  getAvatarById,
  getMaskedWord,
  type DrawGuessAction,
  type DrawGuessState,
  type DrawStroke,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Clock,
  Eraser,
  Eye,
  EyeOff,
  HelpCircle,
  Home,
  Lightbulb,
  Link2,
  Maximize2,
  Minimize2,
  Pencil,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  Trash2,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { openGameRulesGuide } from '../../utils/gameRulesEvent';
import { GameTable3DBackdrop } from '../../three';
import { getCanvas2DMaxDpr } from '../../three/quality';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface DrawGuessGameProps {
  snapshot: RoomSnapshot;
  state: DrawGuessState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: DrawGuessAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const PALETTE_COLORS = [
  { hex: '#1E293B', label: 'Đen mực' },
  { hex: '#E11D48', label: 'Đỏ hồng' },
  { hex: '#F97316', label: 'Cam tươi' },
  { hex: '#EAB308', label: 'Vàng nắng' },
  { hex: '#10B981', label: 'Xanh ngọc' },
  { hex: '#0EA5E9', label: 'Xanh dương' },
  { hex: '#6366F1', label: 'Chàm' },
  { hex: '#A855F7', label: 'Tím mộng' },
  { hex: '#92400E', label: 'Nâu ấm' },
  { hex: '#F472B6', label: 'Hồng phấn' },
] as const;

const BRUSH_SIZES = [
  { label: 'Nhỏ', value: 3, dotClass: 'w-1.5 h-1.5' },
  { label: 'Vừa', value: 7, dotClass: 'w-2.5 h-2.5' },
  { label: 'To', value: 14, dotClass: 'w-3.5 h-3.5' },
] as const;

const QUICK_REACTIONS: readonly ReactionEmoji[] = REACTION_EMOJIS.slice(0, 7);

function round3(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * 1000) / 1000;
}

function renderStrokeOnContext(
  ctx: CanvasRenderingContext2D,
  stroke: DrawStroke,
  width: number,
  height: number
): void {
  if (!stroke.points.length) return;

  const scale = Math.max(0.65, Math.min(width, height) / 420);
  const lineWidth = Math.max(1.5, stroke.size * scale * (stroke.isEraser ? 1.85 : 1));
  const color = stroke.isEraser ? '#FFFFFF' : stroke.color;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;

  const pts = stroke.points.map(([nx, ny]) => [nx * width, ny * height] as const);

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0][0], pts[0][1], lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);

  if (pts.length === 2) {
    ctx.lineTo(pts[1][0], pts[1][1]);
  } else {
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i][0] + pts[i + 1][0]) / 2;
      const midY = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
  }

  ctx.stroke();
  ctx.restore();
}

export function DrawGuessGame({
  snapshot,
  state: propState,
  myPlayerId,
  mode,
  connectionStatus,
  customServerUrl,
  soundEnabled,
  onToggleSound,
  onAction,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: DrawGuessGameProps) {
  const state = propState ?? (snapshot.gameState as unknown as DrawGuessState);
  const isHost = snapshot.hostId === myPlayerId;
  const drawer = state.players[state.drawerIndex] ?? state.players[0];

  // In local pass/free-draw mode, drawer controls canvas and partner (if present) can type guesses right on the same screen
  const isLocalMode = mode === 'local';
  const isDrawer = isLocalMode ? !drawer?.isBot : drawer?.id === myPlayerId;
  const localGuesser = useMemo(() => {
    if (!isLocalMode) return null;
    return state.players.find((p, idx) => idx !== state.drawerIndex && !p.isBot) ?? null;
  }, [isLocalMode, state.drawerIndex, state.players]);

  const activeGuesserId = isLocalMode ? (localGuesser?.id ?? null) : (isDrawer ? null : myPlayerId);
  const hasGuessed = activeGuesserId ? state.guessedPlayerIds.includes(activeGuesserId) : false;
  const canSubmitGuess = state.phase === 'drawing' && Boolean(activeGuesserId) && !hasGuessed;

  // Drawing tool state
  const [selectedColor, setSelectedColor] = useState<string>(PALETTE_COLORS[0].hex);
  const [brushSize, setBrushSize] = useState<number>(BRUSH_SIZES[1].value);
  const [isEraser, setIsEraser] = useState(false);

  // Local mode word peek toggle (hidden after picking so partner sitting nearby doesn't see the word)
  const [peekLocalWord, setPeekLocalWord] = useState(false);

  // UI & feedback state
  const [guessText, setGuessText] = useState('');
  const [toastError, setToastError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    Math.max(0, Math.ceil((state.roundEndsAt - Date.now()) / 1000))
  );
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  // Canvas refs
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasDimsRef = useRef<{ width: number; height: number }>({ width: 600, height: 340 });
  const activeStrokeRef = useRef<DrawStroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const pendingStrokesRef = useRef<DrawStroke[]>([]);

  // Tracking refs for effects & sounds
  const guessEndRef = useRef<HTMLDivElement | null>(null);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevCorrectCountRef = useRef<number>(state.guessedPlayerIds.length);
  const prevGuessCountRef = useRef<number>(state.guesses.length);
  const prevPhaseRef = useRef<string>(state.phase);
  const autoEndedTurnKeyRef = useRef<string>('');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnKey = `${state.round}_${state.turnInRound}_${state.roundStartedAt}`;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const dispatchAction = useCallback(
    async (action: DrawGuessAction) => {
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

  // Compute remaining hints available
  const hintInfo = useMemo(() => {
    if (!state.currentWord) return { used: 0, max: 0, canReveal: false };
    const nonSpaceCount = state.currentWord.word
      .normalize('NFC')
      .split('')
      .filter((ch) => ch !== ' ').length;
    const max = Math.floor(nonSpaceCount * HINT_MAX_RATIO);
    const used = state.revealedIndices.length;
    return { used, max, canReveal: used < max };
  }, [state.currentWord, state.revealedIndices.length]);

  // Clear pending optimistic strokes that landed in authoritative state (or on turn/canvas reset)
  useEffect(() => {
    const syncedIds = new Set(state.strokes.map((s) => s.id));
    if (state.strokes.length === 0) {
      pendingStrokesRef.current = [];
    } else {
      pendingStrokesRef.current = pendingStrokesRef.current.filter((s) => !syncedIds.has(s.id));
    }
  }, [state.strokes]);

  useEffect(() => {
    pendingStrokesRef.current = [];
    activeStrokeRef.current = null;
    activePointerIdRef.current = null;
    setPeekLocalWord(false);
    setIsEraser(false);
  }, [turnKey]);

  // Redraw canvas helper
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const { width, height } = canvasDimsRef.current;
    if (width <= 0 || height <= 0) return;

    const dpr = typeof window !== 'undefined' ? getCanvas2DMaxDpr() : 1;
    const targetW = Math.max(1, Math.floor(width * dpr));
    const targetH = Math.max(1, Math.floor(height * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    for (const stroke of state.strokes) {
      renderStrokeOnContext(ctx, stroke, width, height);
    }
    for (const pending of pendingStrokesRef.current) {
      renderStrokeOnContext(ctx, pending, width, height);
    }
    if (activeStrokeRef.current) {
      renderStrokeOnContext(ctx, activeStrokeRef.current, width, height);
    }
  }, [state.strokes]);

  // ResizeObserver for crisp HiDPI canvas sizing
  useEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;

    const updateSize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        canvasDimsRef.current = { width: rect.width, height: rect.height };
        redrawCanvas();
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [redrawCanvas]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas, state.phase]);

  // Live countdown timer & automatic END_DRAW_TURN at 0s
  useEffect(() => {
    const updateTimer = () => {
      if (state.phase !== 'drawing') {
        setRemainingSec(state.settings.drawSeconds);
        return;
      }
      const sec = Math.max(0, Math.ceil((state.roundEndsAt - Date.now()) / 1000));
      setRemainingSec(sec);

      if (
        sec === 0 &&
        autoEndedTurnKeyRef.current !== turnKey &&
        (isDrawer || isHost || isLocalMode)
      ) {
        autoEndedTurnKeyRef.current = turnKey;
        const actorId = isDrawer && drawer ? drawer.id : myPlayerId;
        void dispatchAction({ type: 'END_DRAW_TURN', playerId: actorId });
      }
    };

    updateTimer();
    const timer = setInterval(updateTimer, 250);
    return () => clearInterval(timer);
  }, [
    dispatchAction,
    drawer,
    isDrawer,
    isHost,
    isLocalMode,
    myPlayerId,
    state.phase,
    state.roundEndsAt,
    state.settings.drawSeconds,
    turnKey,
  ]);

  // Auto-scroll live guess stream
  useEffect(() => {
    guessEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [state.guesses.length]);

  // Sound & confetti cues for correct/close guesses, phase transitions, and game over
  useEffect(() => {
    if (state.guessedPlayerIds.length > prevCorrectCountRef.current) {
      soundManager.playCoin();
    }
    prevCorrectCountRef.current = state.guessedPlayerIds.length;
  }, [state.guessedPlayerIds.length]);

  useEffect(() => {
    if (state.guesses.length > prevGuessCountRef.current) {
      const latest = state.guesses[state.guesses.length - 1];
      if (latest?.status === 'close') {
        soundManager.playReaction();
      }
    }
    prevGuessCountRef.current = state.guesses.length;
  }, [state.guesses]);

  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = state.phase;
    if (prev === state.phase) return;

    if (state.phase === 'drawing') {
      soundManager.playCard();
    } else if (state.phase === 'round_summary') {
      soundManager.playBuild();
    } else if (state.phase === 'game_over') {
      soundManager.playWin();
      try {
        confetti({
          particleCount: 110,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#FF6B8B', '#FF9A76', '#FBBF24', '#34D399', '#60A5FA'],
        });
      } catch {
        // ignore in environments without canvas confetti support
      }
    }
  }, [state.phase]);

  // Floating reactions overlay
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

  // Fullscreen sync
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard Ctrl+Z undo for drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isDrawer || state.phase !== 'drawing' || !drawer) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        void dispatchAction({ type: 'UNDO_STROKE', playerId: drawer.id });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatchAction, drawer, isDrawer, state.phase]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore unsupported browsers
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

  // Pointer drawing handlers
  const getNormalizedPoint = (e: ReactPointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return [0, 0];
    return [
      round3((e.clientX - rect.left) / rect.width),
      round3((e.clientY - rect.top) / rect.height),
    ];
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || state.phase !== 'drawing' || !drawer) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const pt = getNormalizedPoint(e);
    activePointerIdRef.current = e.pointerId;
    activeStrokeRef.current = {
      id: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      color: selectedColor,
      size: brushSize,
      isEraser,
      points: [pt],
    };
    redrawCanvas();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current) return;
    e.preventDefault();

    const pt = getNormalizedPoint(e);
    const pts = activeStrokeRef.current.points;
    const last = pts[pts.length - 1];

    // Keep strokes crisp yet compact over P2P / Socket.IO
    if (last && Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 0.004) {
      return;
    }

    pts.push(pt);
    redrawCanvas();
  };

  const finishActiveStroke = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !activeStrokeRef.current || !drawer) return;
    e.preventDefault();

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    const completed = activeStrokeRef.current;
    activeStrokeRef.current = null;
    activePointerIdRef.current = null;

    pendingStrokesRef.current = [...pendingStrokesRef.current, completed].slice(-20);
    redrawCanvas();

    void dispatchAction({
      type: 'ADD_STROKE',
      playerId: drawer.id,
      stroke: completed,
    });
  };

  // Guess submission
  const handleGuessSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = guessText.trim();
    if (!cleaned || !activeGuesserId || !canSubmitGuess) return;

    setGuessText('');
    await dispatchAction({
      type: 'SUBMIT_GUESS',
      playerId: activeGuesserId,
      text: cleaned,
    });
  };

  // Word banner computation
  const maskedWord = state.currentWord
    ? getMaskedWord(state.currentWord.word, state.revealedIndices)
    : '';

  const showFullSecretWord =
    state.phase === 'round_summary' ||
    hasGuessed ||
    (isDrawer && (!isLocalMode || peekLocalWord));

  const rankedPlayers = useMemo(
    () => [...state.players].sort((a, b) => b.score - a.score),
    [state.players]
  );

  const isFinalTurn =
    state.round >= state.settings.totalRounds &&
    state.turnInRound >= state.players.length;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col select-none text-[#2D1B2E]">
      <GameTable3DBackdrop
        preset="pastel_sakura"
        celebrate={state.phase === 'game_over'}
      />
      {/* Floating Emoji Reactions Layer */}
      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        {floatingReactions.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.leftPct}%` }}
            className="absolute bottom-14 flex flex-col items-center animate-float-reaction"
          >
            <span className="text-3xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/90 text-rose-600 shadow-xs">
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

      {/* Compact Top Bar (h-10 sm:h-12 shrink-0) */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-10 sm:h-12 [@media(max-height:500px)]:h-9 shrink-0 px-2 sm:px-4 bg-white/95 border-b border-rose-200/75 flex items-center justify-between gap-2 z-20"
      >
        {/* Left: Back + Title + Round */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 sm:p-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-600 transition cursor-pointer"
            title="Rời phòng"
            aria-label="Rời phòng Vẽ và Đoán"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-xs sm:text-sm md:text-base whitespace-nowrap">
              🎨 Vẽ &amp; Đoán
            </span>
            <span className="text-[10px] sm:text-xs font-extrabold px-1.5 py-0.5 rounded-lg bg-amber-100 text-amber-800 whitespace-nowrap">
              V{state.round}/{state.settings.totalRounds}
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
        </div>

        {/* Center: Word Hint / Secret Word Display */}
        <div className="flex-1 min-w-0 flex items-center justify-center">
          {state.phase === 'choosing_word' && (
            <div className="px-2.5 sm:px-4 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] sm:text-xs font-extrabold truncate">
              ✨ {drawer?.name} đang chọn từ khóa...
            </div>
          )}

          {state.phase === 'drawing' && state.currentWord && (
            <div className="flex items-center gap-1.5 max-w-full">
              <div
                className={`px-2.5 sm:px-4 py-0.5 sm:py-1 rounded-full border shadow-2xs flex items-center gap-1.5 min-w-0 ${
                  showFullSecretWord
                    ? 'bg-gradient-to-r from-rose-50 to-amber-50 border-rose-300 text-rose-700'
                    : 'bg-white border-rose-200 text-[#2D1B2E]'
                }`}
              >
                <span
                  className={`truncate ${
                    showFullSecretWord
                      ? 'font-black text-xs sm:text-sm md:text-base'
                      : 'font-mono font-black text-xs sm:text-sm md:text-base tracking-widest'
                  }`}
                >
                  {showFullSecretWord ? state.currentWord.word : maskedWord}
                </span>
                {!showFullSecretWord && (
                  <span className="text-[10px] font-bold text-slate-400 shrink-0 hidden sm:inline">
                    ({state.currentWord.word.replace(/\s+/g, '').length})
                  </span>
                )}
                <span className="hidden lg:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-white/80 text-rose-500 border border-rose-100 shrink-0">
                  {state.currentWord.category}
                </span>
              </div>

              {isLocalMode && isDrawer && (
                <button
                  type="button"
                  onClick={() => setPeekLocalWord((v) => !v)}
                  className="p-1 sm:p-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 transition cursor-pointer shrink-0"
                  title={peekLocalWord ? 'Ẩn từ khóa' : 'Xem từ khóa (chỉ người vẽ)'}
                  aria-label={peekLocalWord ? 'Ẩn từ khóa bí mật' : 'Xem từ khóa bí mật'}
                  aria-pressed={peekLocalWord}
                >
                  {peekLocalWord ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          )}

          {state.phase === 'round_summary' && state.currentWord && (
            <div className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs sm:text-sm font-black truncate">
              🎯 Đáp án: {state.currentWord.word}
            </div>
          )}

          {state.phase === 'game_over' && (
            <div className="px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-xs sm:text-sm font-black truncate">
              🏆 Bảng Vàng Vẽ &amp; Đoán
            </div>
          )}
        </div>

        {/* Right: Countdown Timer + Connection + Fullscreen + Sound */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {connectionStatus === 'reconnecting' && (
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 animate-pulse">
              Nối lại...
            </span>
          )}

          <div
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-xl font-black text-xs sm:text-sm tabular-nums border transition ${
              state.phase === 'drawing' && remainingSec <= 10
                ? 'bg-rose-500 text-white border-rose-600 animate-pulse'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
            title="Thời gian còn lại"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{remainingSec}s</span>
          </div>

          <GraphicsQualityToggle compact />

          <button
            type="button"
            onClick={() => openGameRulesGuide('drawguess')}
            className="p-1.5 sm:p-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-200/80 text-slate-600 transition cursor-pointer"
            title="Luật chơi (Hình ảnh & Chữ)"
            aria-label="Mở bảng hướng dẫn luật chơi bằng hình ảnh và chữ"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 sm:p-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-200/80 text-slate-600 transition cursor-pointer"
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
            className="p-1.5 sm:p-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-200/80 text-slate-600 transition cursor-pointer"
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

      {/* Main Content Row: Zero vertical scroll */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-row gap-2 p-1.5 sm:p-3 [@media(max-height:500px)]:p-1.5 overflow-hidden">
        {/* LEFT COLUMN: Canvas + Compact Bottom Drawing Toolbar */}
        <section className="flex-1 min-w-0 h-full flex flex-col gap-1.5 min-h-0">
          {/* Responsive Canvas Stage */}
          <div
            ref={canvasWrapRef}
            data-ui-slot="board"
            data-ui-label="Bảng Vẽ"
            className="relative flex-1 min-h-0 w-full rounded-2xl bg-white border-2 border-rose-200/80 shadow-sm overflow-hidden"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishActiveStroke}
              onPointerCancel={finishActiveStroke}
              style={{ touchAction: 'none' }}
              className={`w-full h-full block touch-none ${
                isDrawer && state.phase === 'drawing'
                  ? isEraser
                    ? 'cursor-cell'
                    : 'cursor-crosshair'
                  : 'cursor-default'
              }`}
            />

            {/* Subtle Active Drawer Chip */}
            {state.phase === 'drawing' && drawer && (
              <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/90 border border-rose-100 shadow-2xs text-[10px] sm:text-xs font-extrabold text-slate-700">
                <span>{getAvatarById(drawer.avatarId).emoji}</span>
                <span className="truncate max-w-[140px]">
                  {isDrawer ? 'Bạn đang vẽ' : `${drawer.name} đang vẽ`}
                </span>
                {state.strokes.length >= MAX_DRAW_STROKES - 20 && (
                  <span className="text-[10px] text-amber-600">
                    ({state.strokes.length}/{MAX_DRAW_STROKES})
                  </span>
                )}
              </div>
            )}

            {/* In-Canvas Overlay: CHOOSING_WORD */}
            {state.phase === 'choosing_word' && (
              <div className="absolute inset-0 z-10 bg-[#FFF8F3]/96 flex items-center justify-center p-2 sm:p-4">
                {isDrawer && drawer ? (
                  <div className="w-full max-w-lg text-center space-y-2 sm:space-y-4 animate-pop-in">
                    <div>
                      <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-600 text-[10px] sm:text-xs font-black">
                        <Sparkles className="w-3 h-3" />
                        Lượt của {drawer.name}
                      </div>
                      <h2 className="text-sm sm:text-xl font-black text-[#2D1B2E] mt-1">
                        Chọn 1 từ khóa để vẽ nào! 🎨
                      </h2>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                      {state.wordChoices.map((entry, idx) => (
                        <button
                          key={`${entry.word}_${idx}`}
                          type="button"
                          aria-label={`Chọn từ khóa ${entry.word}, chủ đề ${entry.category}`}
                          onClick={() =>
                            void dispatchAction({
                              type: 'CHOOSE_WORD',
                              playerId: drawer.id,
                              wordIndex: idx,
                            })
                          }
                          className="group p-2 sm:p-4 rounded-2xl bg-white hover:bg-gradient-to-br hover:from-rose-50 hover:to-amber-50 border-2 border-rose-200 hover:border-rose-400 shadow-xs hover:shadow-md transition flex flex-col items-center justify-between gap-1 sm:gap-2 cursor-pointer text-center"
                        >
                          <span className="text-[9px] sm:text-[11px] font-extrabold px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-500 truncate max-w-full">
                            {entry.category}
                          </span>
                          <span className="font-black text-xs sm:text-base text-[#2D1B2E] group-hover:text-rose-600 leading-tight">
                            {entry.word}
                          </span>
                          <span className="text-[10px] sm:text-xs text-amber-500 font-bold">
                            {'⭐'.repeat(entry.difficulty)}
                          </span>
                        </button>
                      ))}
                    </div>

                    {isLocalMode && (
                      <p className="text-[10px] sm:text-xs font-bold text-slate-500">
                        🤫 Sau khi chọn, từ khóa sẽ tự che lại để nửa kia không nhìn trộm!
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border-2 border-rose-200 px-5 py-4 sm:px-7 sm:py-6 shadow-md text-center space-y-1.5 animate-pop-in">
                    <div className="text-3xl sm:text-4xl animate-bounce">🎨</div>
                    <div className="font-black text-sm sm:text-lg text-[#2D1B2E]">
                      {drawer ? `${getAvatarById(drawer.avatarId).emoji} ${drawer.name}` : 'Người vẽ'} đang chọn từ...
                    </div>
                    <p className="text-[11px] sm:text-xs font-bold text-slate-500">
                      Chuẩn bị tinh thần đoán đáp án thật nhanh nhé!
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* In-Canvas Overlay: ROUND_SUMMARY */}
            {state.phase === 'round_summary' && (
              <div className="absolute inset-0 z-10 bg-[#2D1B2E]/65 flex items-center justify-center p-2 sm:p-4">
                <div
                  key={`draw_sum_${state.round}_${state.turnInRound}`}
                  className="anim-tile-pop w-full max-w-sm bg-white/95 rounded-2xl sm:rounded-3xl border-2 border-amber-200 shadow-xl p-3 sm:p-5 text-center space-y-2 sm:space-y-3"
                >
                  <div className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-amber-600">
                    Kết thúc lượt vẽ • Vòng {state.round}/{state.settings.totalRounds}
                  </div>

                  <div className="anim-cell-ripple py-1.5 sm:py-2 px-3 rounded-xl bg-gradient-to-r from-rose-50 to-amber-50 border border-rose-200">
                    <div className="text-[10px] sm:text-xs font-bold text-slate-500">
                      Từ khóa bí mật là
                    </div>
                    <div className="text-base sm:text-2xl font-black text-rose-600 leading-tight mt-0.5">
                      {state.currentWord?.word ?? '—'}
                    </div>
                    {state.currentWord && (
                      <div className="text-[10px] font-bold text-amber-700 mt-0.5">
                        {state.currentWord.category}
                      </div>
                    )}
                  </div>

                  <div className="text-[11px] sm:text-xs font-bold text-slate-600">
                    {state.guessedPlayerIds.length > 0 ? (
                      <div className="flex flex-wrap items-center justify-center gap-1">
                        <span className="text-emerald-600 font-extrabold">Đoán trúng:</span>
                        {state.guessedPlayerIds.map((pid) => {
                          const p = state.players.find((pl) => pl.id === pid);
                          if (!p) return null;
                          return (
                            <span
                              key={pid}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold"
                            >
                              {getAvatarById(p.avatarId).emoji} {p.name}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <span>Chưa ai đoán trúng lượt này — cố gắng lượt sau nhé! 😄</span>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={isFinalTurn ? 'Xem kết quả chung cuộc' : 'Chuyển sang lượt vẽ tiếp theo'}
                    onClick={() =>
                      void dispatchAction({
                        type: 'NEXT_DRAW_TURN',
                        playerId: myPlayerId,
                      })
                    }
                    className="arcade-btn-3d w-full py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs sm:text-sm cursor-pointer"
                  >
                    {isFinalTurn ? 'Xem kết quả chung cuộc 🏆' : 'Lượt tiếp theo →'}
                  </button>
                </div>
              </div>
            )}

            {/* In-Canvas Overlay: GAME_OVER */}
            {state.phase === 'game_over' && (
              <div className="absolute inset-0 z-20 bg-[#2D1B2E]/72 flex items-center justify-center p-2 sm:p-4">
                <div className="w-full max-w-md max-h-full overflow-y-auto bg-white rounded-2xl sm:rounded-3xl border-4 border-amber-200 shadow-2xl p-3 sm:p-5 text-center space-y-2.5 sm:space-y-4 animate-pop-in">
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-md shrink-0">
                      <Trophy className="w-5 h-5 sm:w-7 sm:h-7" />
                    </div>
                    <div className="text-left min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-wider text-amber-600">
                        Họa Sĩ Ăn Ý Nhất
                      </div>
                      <h2 className="text-sm sm:text-xl font-black text-[#2D1B2E] truncate">
                        {state.winReason ?? 'Kết thúc ván Vẽ & Đoán!'}
                      </h2>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-left">
                    {rankedPlayers.map((p, idx) => (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between px-3 py-1.5 sm:py-2 rounded-xl border text-xs sm:text-sm ${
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
                        </div>
                        <span className="text-rose-600 font-black shrink-0">{p.score} điểm</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-1.5 sm:gap-2 pt-1">
                    <button
                      type="button"
                      aria-label="Chơi lại ván Vẽ và Đoán mới"
                      onClick={() =>
                        void dispatchAction({ type: 'REMATCH', playerId: myPlayerId })
                      }
                      className="flex-1 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Chơi lại
                    </button>
                    {isHost && (
                      <button
                        type="button"
                        aria-label="Quay lại phòng chờ"
                        onClick={() => void onBackToLobby()}
                        className="px-3 py-2 sm:py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-black text-xs sm:text-sm cursor-pointer"
                      >
                        Phòng chờ
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Thoát về trang chủ"
                      onClick={onLeave}
                      className="px-3 py-2 sm:py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Home className="w-3.5 h-3.5" />
                      Thoát
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Compact Bottom Drawing Toolbar */}
          {isDrawer && state.phase === 'drawing' && drawer ? (
            <div
              data-ui-slot="controls"
              data-ui-label="Thanh Công Cụ Vẽ"
              className="h-9 sm:h-10 lg:h-11 [@media(max-height:500px)]:h-9 shrink-0 px-1.5 md:px-2 rounded-xl bg-white/95 border border-rose-200/80 shadow-xs flex items-center justify-between gap-1 md:gap-1.5 overflow-hidden"
            >
              {/* 10 Color Dots */}
              <div
                role="group"
                aria-label="Bảng màu vẽ"
                className="flex items-center gap-[2.5px] md:gap-1 lg:gap-1.5 shrink-0"
              >
                {PALETTE_COLORS.map((swatch) => {
                  const active = !isEraser && selectedColor === swatch.hex;
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedColor(swatch.hex);
                        setIsEraser(false);
                      }}
                      style={{ backgroundColor: swatch.hex }}
                      className={`w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 rounded-full transition cursor-pointer shrink-0 ${
                        active
                          ? 'ring-2 ring-offset-1 ring-rose-500 scale-110'
                          : 'border border-black/15 hover:scale-105'
                      }`}
                      title={`Màu ${swatch.label}`}
                      aria-label={`Chọn màu ${swatch.label}`}
                    />
                  );
                })}
              </div>

              <div className="w-px h-4 lg:h-5 bg-rose-200/80 shrink-0" />

              {/* 3 Brush Sizes */}
              <div
                role="group"
                aria-label="Chọn cỡ bút vẽ"
                className="flex items-center gap-[2.5px] md:gap-1 shrink-0"
              >
                {BRUSH_SIZES.map((b) => {
                  const active = brushSize === b.value;
                  return (
                    <button
                      key={b.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setBrushSize(b.value)}
                      className={`w-[22px] h-[22px] md:w-6 md:h-6 lg:w-7 lg:h-7 rounded-lg flex items-center justify-center border transition cursor-pointer ${
                        active
                          ? 'bg-rose-100 border-rose-400 text-rose-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-rose-50'
                      }`}
                      title={`Cỡ cọ ${b.label}`}
                      aria-label={`Chọn cỡ bút vẽ ${b.label}`}
                    >
                      <span
                        className={`${b.dotClass} rounded-full`}
                        style={{ backgroundColor: isEraser ? '#64748B' : selectedColor }}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="w-px h-4 lg:h-5 bg-rose-200/80 shrink-0" />

              {/* Tools: Eraser, Undo, Clear, Hint, End Turn */}
              <div className="flex items-center gap-[3px] md:gap-1 shrink-0">
                <button
                  type="button"
                  aria-pressed={isEraser}
                  onClick={() => setIsEraser((v) => !v)}
                  className={`w-6 h-6 lg:w-8 lg:h-8 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                    isEraser
                      ? 'bg-rose-500 border-rose-600 text-white'
                      : 'bg-white border-rose-200 text-slate-600 hover:bg-rose-50'
                  }`}
                  title={isEraser ? 'Tắt cục tẩy' : 'Bật cục tẩy'}
                  aria-label={isEraser ? 'Tắt cục tẩy, quay lại bút vẽ' : 'Bật cục tẩy'}
                >
                  <Eraser className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                </button>

                <button
                  type="button"
                  disabled={state.strokes.length === 0}
                  onClick={() =>
                    void dispatchAction({ type: 'UNDO_STROKE', playerId: drawer.id })
                  }
                  className="w-6 h-6 lg:w-8 lg:h-8 rounded-lg bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 disabled:opacity-40 flex items-center justify-center transition cursor-pointer"
                  title="Hoàn tác (Ctrl+Z)"
                  aria-label="Hoàn tác"
                >
                  <Undo2 className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                </button>

                <button
                  type="button"
                  disabled={state.strokes.length === 0}
                  onClick={() =>
                    void dispatchAction({ type: 'CLEAR_CANVAS', playerId: drawer.id })
                  }
                  className="w-6 h-6 lg:w-8 lg:h-8 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 flex items-center justify-center transition cursor-pointer"
                  title="Xóa toàn bộ bảng"
                  aria-label="Xóa toàn bộ bảng"
                >
                  <Trash2 className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                </button>

                <button
                  type="button"
                  disabled={!hintInfo.canReveal}
                  onClick={() =>
                    void dispatchAction({ type: 'REVEAL_HINT', playerId: drawer.id })
                  }
                  className="h-6 lg:h-8 inline-flex items-center gap-0.5 px-1.5 lg:px-2 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 disabled:opacity-40 text-[10px] lg:text-xs font-extrabold transition cursor-pointer shrink-0"
                  title="Mở 1 chữ cái gợi ý"
                  aria-label="Mở gợi ý"
                >
                  <Lightbulb className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-amber-500 shrink-0" />
                  <span className="hidden xl:inline">Gợi ý</span>
                  <span className="tabular-nums">
                    {hintInfo.used}/{hintInfo.max}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void dispatchAction({ type: 'END_DRAW_TURN', playerId: drawer.id })
                  }
                  className="h-6 lg:h-8 inline-flex items-center justify-center gap-0.5 px-1.5 lg:px-2 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-[10px] lg:text-xs font-extrabold transition cursor-pointer shrink-0"
                  title="Kết thúc lượt vẽ"
                  aria-label="Kết thúc lượt vẽ"
                >
                  <SkipForward className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">Xong</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="h-8 sm:h-9 shrink-0 px-3 rounded-xl bg-white/85 border border-rose-100 flex items-center justify-between gap-2 text-[11px] sm:text-xs font-bold text-slate-600">
              <span className="truncate">
                {hasGuessed
                  ? '🎉 Bạn đã đoán trúng rồi! Chờ hết lượt nhé!'
                  : '💡 Nhìn tranh và gõ đáp án tiếng Việt bên phải (không cần dấu cũng được!)'}
              </span>
              {state.phase === 'drawing' && hintInfo.max > 0 && (
                <span className="shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  Gợi ý: {hintInfo.used}/{hintInfo.max}
                </span>
              )}
            </div>
          )}
        </section>

        {/* RIGHT PANEL: Compact Scores + Live Guess Stream + Quick Reactions + Guess Input */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Điểm & Ô Đoán Chữ"
          className="w-[210px] md:w-[235px] lg:w-[320px] shrink-0 h-full flex flex-col gap-1.5 min-h-0"
        >
          {/* Compact Player Scores */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/70 shadow-sm p-1.5">
            <div className="grid grid-cols-2 gap-1">
              {state.players.map((p, idx) => {
                const isCurrDrawer = idx === state.drawerIndex;
                const pGuessed = state.guessedPlayerIds.includes(p.id);
                const avatar = getAvatarById(p.avatarId);
                return (
                  <div
                    key={`${p.id}_${pGuessed ? 'hit' : 'wait'}`}
                    className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded-lg border text-[11px] sm:text-xs transition ${
                      isCurrDrawer
                        ? 'bg-rose-50 border-rose-300'
                        : pGuessed
                          ? 'anim-tile-pop anim-cell-ripple bg-emerald-50 border-emerald-300'
                          : 'bg-[#FFFDFB] border-rose-100'
                    }`}
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-sm leading-none shrink-0">{avatar.emoji}</span>
                      <span className="font-extrabold truncate text-[#2D1B2E]">{p.name}</span>
                      {isCurrDrawer && (
                        <Pencil className="w-2.5 h-2.5 text-rose-500 shrink-0" />
                      )}
                      {pGuessed && (
                        <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                      )}
                    </div>
                    <span className="font-black text-rose-600 tabular-nums shrink-0">
                      {p.score}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Guess Stream */}
          <div className="flex-1 min-h-0 rounded-xl bg-white/95 border border-rose-200/70 shadow-sm p-2 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
              {state.guesses.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-2 text-slate-400">
                  <span className="text-xl mb-1">💬</span>
                  <span className="text-[11px] font-bold">
                    {isDrawer && !isLocalMode
                      ? 'Các đáp án của người đoán sẽ hiện tại đây!'
                      : 'Nhập đáp án tiếng Việt bên dưới để ghi điểm thật nhanh!'}
                  </span>
                </div>
              ) : (
                state.guesses.map((g) => (
                  <div
                    key={g.id}
                    className={`px-2 py-1 rounded-lg text-[11px] sm:text-xs leading-snug break-words border ${
                      g.status === 'correct'
                        ? 'anim-tile-pop anim-cell-ripple bg-emerald-50 border-emerald-300 text-emerald-700 font-extrabold'
                        : g.status === 'close'
                          ? 'anim-tile-pop bg-amber-50 border-amber-200 text-amber-800 font-bold'
                          : 'bg-[#FFFDFB] border-rose-100/80 text-slate-700 font-semibold'
                    }`}
                  >
                    {g.status === 'correct' ? (
                      <span>{g.text}</span>
                    ) : (
                      <div className="flex items-start justify-between gap-1">
                        <span>
                          <span className="font-extrabold text-rose-600">{g.playerName}:</span>{' '}
                          {g.text}
                        </span>
                        {g.status === 'close' && (
                          <span className="shrink-0 text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-200/80 text-amber-900">
                            🔥 Gần đúng!
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
              <div ref={guessEndRef} />
            </div>
          </div>

          {/* Quick Emoji Reactions */}
          <div className="shrink-0 flex items-center justify-between gap-1 px-1.5 py-1 rounded-xl bg-white/95 border border-rose-200/70 shadow-sm">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="flex-1 py-0.5 rounded-lg hover:bg-rose-50 active:scale-90 text-sm sm:text-base transition cursor-pointer text-center"
                title={`Thả cảm xúc ${emoji}`}
                aria-label={`Thả cảm xúc ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Guess Input Box */}
          <form onSubmit={handleGuessSubmit} className="shrink-0 flex items-center gap-1.5">
            <input
              type="text"
              value={guessText}
              onChange={(e) => setGuessText(e.target.value)}
              disabled={!canSubmitGuess}
              maxLength={60}
              aria-label="Nhập đáp án tiếng Việt để đoán hình"
              placeholder={
                hasGuessed
                  ? 'Đã đoán trúng! 🎉'
                  : !activeGuesserId
                    ? 'Bạn đang vẽ 🎨'
                    : isLocalMode && localGuesser
                      ? `${localGuesser.name} gõ đáp án...`
                      : 'Gõ đáp án tiếng Việt...'
              }
              className="flex-1 min-w-0 h-9 px-2.5 rounded-xl bg-white border border-rose-200 focus:border-rose-400 focus:outline-none text-xs sm:text-sm font-bold text-[#2D1B2E] placeholder:text-slate-400 disabled:bg-slate-100 disabled:text-slate-400"
            />
            <button
              type="submit"
              disabled={!canSubmitGuess || !guessText.trim()}
              className="h-9 px-2.5 sm:px-3 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] hover:brightness-105 disabled:opacity-45 text-white font-black text-xs flex items-center justify-center gap-1 shadow-xs transition cursor-pointer shrink-0"
              title="Gửi đáp án"
              aria-label="Gửi đáp án đoán chữ"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </aside>
      </main>
    </div>
  );
}
