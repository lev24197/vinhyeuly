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
  DARTS_RINGS,
  DARTS_SECTOR_ORDER,
  getCheckoutSuggestion,
  getCheckoutTargets,
  getDartsCurrentPlayer,
  getDartsPlayer,
  scoreDartCoordinates,
  type DartCheckoutTarget,
  type DartThrowRecord,
  type DartsAction,
  type DartsState,
} from '../../../../../packages/shared/src/games/darts/index';
import {
  ArrowLeft,
  Check,
  Crosshair,
  HelpCircle,
  Home,
  Lightbulb,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { GameChromeV3 } from '../shared';
import { getCanvas2DMaxDpr } from '../../three/quality';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface DartsGameProps {
  snapshot: RoomSnapshot;
  state: DartsState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: DartsAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

type AimPhase = 'sweep_x' | 'sweep_y' | 'flying';

interface FlightAnim {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  elapsedMs: number;
  durationMs: number;
  color: string;
  pendingDispatch: boolean;
  hitLabel: string;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  radius: number;
}

interface ImpactRipple {
  x: number;
  y: number;
  elapsedMs: number;
  durationMs: number;
  color: string;
}

const SECTOR_ANGLE = (Math.PI * 2) / 20;
const BOARD_RATIO = 0.78; // normalized board radius 1.0 maps to 78% of half canvas width (leaves crisp number ring!)
const SWEEP_BOUND = 1.04;
const SWEEP_X_SPEED = 2.05; // rad/s smooth horizontal oscillation
const SWEEP_Y_SPEED = 2.35; // rad/s slightly crisper vertical oscillation

/**
 * Pre-renders the tournament bristle dartboard onto an offscreen canvas (no blur filters).
 * Blitted in 1 drawImage call per frame (<0.2ms on iOS Safari!).
 */
function buildDartboardOffscreenCanvas(sizePx: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = sizePx;
  off.height = sizePx;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const cx = sizePx / 2;
  const cy = sizePx / 2;
  const boardR = (sizePx / 2) * BOARD_RATIO;
  const outerRimR = (sizePx / 2) * 0.965;

  // Opaque deep pub-emerald lounge backdrop
  const bg = ctx.createRadialGradient(cx, cy, boardR * 0.15, cx, cy, sizePx * 0.72);
  bg.addColorStop(0, '#143328');
  bg.addColorStop(0.65, '#0B1F18');
  bg.addColorStop(1, '#06110D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, sizePx, sizePx);

  // Outer brass cabinet ring + matte black number surround
  ctx.beginPath();
  ctx.arc(cx, cy, outerRimR + Math.max(2, sizePx * 0.008), 0, Math.PI * 2);
  ctx.fillStyle = '#D97706';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, outerRimR, 0, Math.PI * 2);
  ctx.fillStyle = '#111318';
  ctx.fill();

  // Subtle decorative gold inner trim inside surround
  ctx.beginPath();
  ctx.arc(cx, cy, outerRimR * 0.965, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = Math.max(1, sizePx * 0.004);
  ctx.stroke();

  // Draw 20 alternating bristle sectors (Single beds, Triple ring, Double ring)
  for (let i = 0; i < 20; i++) {
    const startAngle = i * SECTOR_ANGLE - Math.PI / 2 - SECTOR_ANGLE / 2;
    const endAngle = startAngle + SECTOR_ANGLE;
    const isEven = i % 2 === 0;

    const singleColor = isEven ? '#18181B' : '#F8EFE0';
    const ringColor = isEven ? '#DC2626' : '#059669';

    // Outer double ring (0.91..1.00)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, boardR * DARTS_RINGS.doubleOuter, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle = ringColor;
    ctx.fill();

    // Outer single bed (0.64..0.91)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, boardR * DARTS_RINGS.doubleInner, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle = singleColor;
    ctx.fill();

    // Triple ring (0.56..0.64)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, boardR * DARTS_RINGS.tripleOuter, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle = ringColor;
    ctx.fill();

    // Inner single bed (0.15..0.56)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, boardR * DARTS_RINGS.tripleInner, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle = singleColor;
    ctx.fill();
  }

  // Outer Bull (25 - Emerald)
  ctx.beginPath();
  ctx.arc(cx, cy, boardR * DARTS_RINGS.outerBull, 0, Math.PI * 2);
  ctx.fillStyle = '#059669';
  ctx.fill();

  // Inner Bull (50 - Radiant Crimson)
  ctx.beginPath();
  ctx.arc(cx, cy, boardR * DARTS_RINGS.innerBull, 0, Math.PI * 2);
  ctx.fillStyle = '#E11D48';
  ctx.fill();

  // Tiny center gold bull pinpoint
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(1.5, boardR * 0.018), 0, Math.PI * 2);
  ctx.fillStyle = '#FDE68A';
  ctx.fill();

  // Metallic silver spider wires
  const wireWidth = Math.max(1, sizePx * 0.003);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.lineWidth = wireWidth;

  const ringRadii = [
    DARTS_RINGS.innerBull,
    DARTS_RINGS.outerBull,
    DARTS_RINGS.tripleInner,
    DARTS_RINGS.tripleOuter,
    DARTS_RINGS.doubleInner,
    DARTS_RINGS.doubleOuter,
  ];
  for (const r of ringRadii) {
    ctx.beginPath();
    ctx.arc(cx, cy, boardR * r, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = 0; i < 20; i++) {
    const edgeAngle = i * SECTOR_ANGLE - Math.PI / 2 - SECTOR_ANGLE / 2;
    ctx.beginPath();
    ctx.moveTo(
      cx + Math.cos(edgeAngle) * boardR * DARTS_RINGS.outerBull,
      cy + Math.sin(edgeAngle) * boardR * DARTS_RINGS.outerBull
    );
    ctx.lineTo(
      cx + Math.cos(edgeAngle) * boardR * DARTS_RINGS.doubleOuter,
      cy + Math.sin(edgeAngle) * boardR * DARTS_RINGS.doubleOuter
    );
    ctx.stroke();
  }

  // Upright tournament sector numbers
  const numRadius = (boardR + outerRimR) * 0.505;
  const fontSize = Math.max(10, Math.round(sizePx * 0.045));
  ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 20; i++) {
    const angle = i * SECTOR_ANGLE - Math.PI / 2;
    const nx = cx + Math.cos(angle) * numRadius;
    const ny = cy + Math.sin(angle) * numRadius;
    const sector = DARTS_SECTOR_ORDER[i];
    ctx.fillStyle = sector === 20 ? '#FDE047' : '#F8FAFC';
    ctx.fillText(String(sector), nx, ny);
  }

  return off;
}

/** Draws a crisp stuck dart pin with metallic tip, barrel, and colored tail flight (flat vector). */
function drawStuckDart(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  color: string,
  scale: number,
  isLatest: boolean
): void {
  // Subtle dark contact dot on bristle board
  ctx.beginPath();
  ctx.arc(px, py, 3.2 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#09090B';
  ctx.fill();

  // Isometric angled shaft extending slightly up-right
  const tailX = px + 14 * scale;
  const tailY = py - 18 * scale;

  // Drop line shadow on board (flat translucent stroke, zero blur)
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + 12 * scale, py + 7 * scale);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 2.6 * scale;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Metallic needle & barrel
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(tailX, tailY);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2.8 * scale;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Colored flight diamond at tail
  ctx.save();
  ctx.translate(tailX, tailY);
  ctx.rotate(-Math.PI / 4);
  ctx.beginPath();
  ctx.moveTo(0, -6.5 * scale);
  ctx.lineTo(7.5 * scale, 0);
  ctx.lineTo(0, 6.5 * scale);
  ctx.lineTo(-4.5 * scale, 0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = isLatest ? '#FEF08A' : '#FFFFFF';
  ctx.lineWidth = 1.4 * scale;
  ctx.stroke();
  ctx.restore();

  // Highlight ring around latest landed dart
  if (isLatest) {
    ctx.beginPath();
    ctx.arc(px, py, 6.5 * scale, 0, Math.PI * 2);
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.6 * scale;
    ctx.stroke();
  }
}

export function DartsGame({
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
}: DartsGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const currentPlayer = getDartsCurrentPlayer(state);

  // In local hot-seat mode, automatically control whichever human player is currently up!
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    if (state.phase === 'playing' && !currentPlayer.isBot) return currentPlayer.id;
    const firstHuman = state.players.find((p) => !p.isBot);
    return firstHuman?.id ?? myPlayerId;
  }, [mode, myPlayerId, state.phase, currentPlayer.id, currentPlayer.isBot, state.players]);

  const myPlayer = getDartsPlayer(state, actingPlayerId) ?? state.players[0];
  const isMyTurn = state.phase === 'playing' && currentPlayer.id === myPlayer.id && !currentPlayer.isBot;
  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayer.id;

  const [aimPhase, setAimPhase] = useState<AimPhase>('sweep_x');
  const [busy, setBusy] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{ id: number; text: string; tone: 'gold' | 'rose' | 'emerald' } | null>(null);
  const [hintTarget, setHintTarget] = useState<DartCheckoutTarget | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);

  // Canvas & animation refs (zero React re-renders per frame!)
  const boardWrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<{ size: number; canvas: HTMLCanvasElement } | null>(null);
  const aimPhaseRef = useRef<AimPhase>('sweep_x');
  const sweepClockRef = useRef<number>(0);
  const sweepXRef = useRef<number>(0);
  const sweepYRef = useRef<number>(0);
  const lockedXRef = useRef<number>(0);
  const flightRef = useRef<FlightAnim | null>(null);
  const particlesRef = useRef<BurstParticle[]>([]);
  const ripplesRef = useRef<ImpactRipple[]>([]);
  const hintTargetRef = useRef<DartCheckoutTarget | null>(null);
  const stateRef = useRef<DartsState>(state);
  const isMyTurnRef = useRef<boolean>(isMyTurn);
  const myPlayerRef = useRef(myPlayer);

  const seenThrowIdRef = useRef<string | null>(state.lastThrow?.id ?? null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set(snapshot.recentReactions.map((r) => r.id)));
  const seenChatCountRef = useRef<number>(snapshot.chat.length);
  const ribbonTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const lastPhaseRef = useRef(state.phase);

  stateRef.current = state;
  isMyTurnRef.current = isMyTurn;
  myPlayerRef.current = myPlayer;
  hintTargetRef.current = hintTarget;

  const checkoutSuggestion = useMemo(() => {
    if (state.phase !== 'playing' || !isMyTurn) return null;
    if (myPlayer.score > 180) return null;
    return getCheckoutSuggestion(myPlayer.score, state.dartsLeftInTurn);
  }, [isMyTurn, myPlayer.score, state.dartsLeftInTurn, state.phase]);

  // Trigger dramatic 1.4s callout ribbon
  const showCallout = useCallback((text: string, tone: 'gold' | 'rose' | 'emerald' = 'gold') => {
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    setCalloutRibbon({ id: Date.now(), text, tone });
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1450);
  }, []);

  const spawnBurst = useCallback((nx: number, ny: number, color: string, count: number) => {
    const next: BurstParticle[] = [];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (i % 3) * 0.14;
      const spd = 0.25 + ((i * 37) % 100) / 160;
      next.push({
        x: nx,
        y: ny,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.48 + (i % 4) * 0.07,
        color,
        radius: 2.2 + (i % 3) * 1.1,
      });
    }
    particlesRef.current = [...particlesRef.current.slice(-24), ...next];
    ripplesRef.current = [
      ...ripplesRef.current.slice(-4),
      { x: nx, y: ny, elapsedMs: 0, durationMs: 420, color },
    ];
  }, []);

  // Reset aim cleanly whenever turn or game state advances
  useEffect(() => {
    if (state.phase !== 'playing' || !isMyTurn) {
      aimPhaseRef.current = 'sweep_x';
      setAimPhase('sweep_x');
      setHintTarget(null);
      setHintToast(null);
    } else if (aimPhaseRef.current === 'flying' && !flightRef.current) {
      aimPhaseRef.current = 'sweep_x';
      setAimPhase('sweep_x');
    }
  }, [state.phase, state.turnNumber, state.dartsLeftInTurn, isMyTurn]);

  // Animate incoming throws (Bot or online opponent) & trigger callout ribbons / audio!
  useEffect(() => {
    const lt = state.lastThrow;
    if (!lt || lt.id === seenThrowIdRef.current) return;
    seenThrowIdRef.current = lt.id;

    const owner = getDartsPlayer(state, lt.playerId);
    const dartColor = owner?.color ?? '#FF6B8B';

    // If opponent/bot threw, animate dart flight from top edge!
    if (lt.playerId !== myPlayer.id || !isMyTurn) {
      flightRef.current = {
        startX: lt.x * 0.3,
        startY: -1.35,
        targetX: lt.x,
        targetY: lt.y,
        elapsedMs: 0,
        durationMs: 210,
        color: dartColor,
        pendingDispatch: false,
        hitLabel: lt.label,
      };
    }

    if (lt.busted) {
      soundManager.playAlert();
      triggerHaptic('medium');
      spawnBurst(lt.x, lt.y, '#F43F5E', 14);
      showCallout('💥 BUST! Hoàn điểm!', 'rose');
    } else if (lt.points === 50) {
      soundManager.playWin();
      triggerHaptic('success');
      spawnBurst(lt.x, lt.y, '#FDE047', 18);
      showCallout('🎯 BULLSEYE! +50', 'gold');
    } else if (lt.points === 25) {
      soundManager.playCoin();
      triggerHaptic('medium');
      spawnBurst(lt.x, lt.y, '#34D399', 14);
      showCallout('🎯 OUTER BULL! +25', 'emerald');
    } else if (lt.multiplier === 3) {
      soundManager.playBuild();
      triggerHaptic('success');
      spawnBurst(lt.x, lt.y, '#FB923C', 16);
      showCallout(`🔥 TRIPLE ${lt.sector}! +${lt.points}`, 'gold');
    } else if (lt.multiplier === 2) {
      soundManager.playCoin();
      triggerHaptic('light');
      spawnBurst(lt.x, lt.y, '#38BDF8', 12);
      showCallout(`✨ DOUBLE ${lt.sector}! +${lt.points}`, 'emerald');
    } else if (lt.points === 0) {
      soundManager.playAlert();
      showCallout('💨 TRƯỢT BẢNG!', 'rose');
    } else {
      soundManager.playStone();
      spawnBurst(lt.x, lt.y, '#E2E8F0', 8);
    }

    if (state.lastBanner?.includes('180')) {
      showCallout('👑 ONE HUNDRED & EIGHTY! +180!', 'gold');
    }
  }, [state, myPlayer.id, isMyTurn, showCallout, spawnBurst]);

  // Victory celebration confetti
  useEffect(() => {
    if (state.phase === 'game_over' && lastPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      triggerHaptic('success');
      if (state.winnerId === myPlayer.id) {
        try {
          void confetti({
            particleCount: 90,
            spread: 78,
            origin: { y: 0.55 },
            colors: ['#FBBF24', '#FF6B8B', '#34D399', '#38BDF8'],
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
      const item = {
        id: r.id,
        emoji: r.emoji,
        playerName: r.senderName,
        leftPct: 14 + Math.random() * 68,
      };
      setFloatingReactions((prev) => [...prev.slice(-6), item]);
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
    const t = window.setTimeout(() => setToastError(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastError]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  const dispatchThrow = useCallback(
    async (x: number, y: number) => {
      setBusy(true);
      try {
        const res = await onAction({
          type: 'THROW_DART',
          playerId: myPlayerRef.current.id,
          x: Number(x.toFixed(4)),
          y: Number(y.toFixed(4)),
        });
        if (!res.ok) {
          setToastError(res.error ?? 'Không thể ném phi tiêu.');
          soundManager.playAlert();
        }
      } finally {
        setBusy(false);
        aimPhaseRef.current = 'sweep_x';
        setAimPhase('sweep_x');
      }
    },
    [onAction]
  );

  // Core 2-Tap Timing Action: Tap 1 locks X, Tap 2 locks Y & launches!
  const handleTimingTap = useCallback(() => {
    if (!isMyTurnRef.current || stateRef.current.phase !== 'playing' || busy) return;
    if (aimPhaseRef.current === 'flying') return;

    if (aimPhaseRef.current === 'sweep_x') {
      lockedXRef.current = sweepXRef.current;
      aimPhaseRef.current = 'sweep_y';
      setAimPhase('sweep_y');
      soundManager.playStone();
      triggerHaptic('light');
      return;
    }

    if (aimPhaseRef.current === 'sweep_y') {
      const tx = lockedXRef.current;
      const ty = sweepYRef.current;
      const previewHit = scoreDartCoordinates(tx, ty);
      aimPhaseRef.current = 'flying';
      setAimPhase('flying');
      setHintTarget(null);
      setHintToast(null);
      soundManager.playCard();
      triggerHaptic('medium');

      flightRef.current = {
        startX: tx * 0.2,
        startY: 1.38,
        targetX: tx,
        targetY: ty,
        elapsedMs: 0,
        durationMs: 200,
        color: myPlayerRef.current.color || '#FF6B8B',
        pendingDispatch: true,
        hitLabel: previewHit.label,
      };
    }
  }, [busy]);

  const handleCancelAimX = useCallback(() => {
    if (aimPhaseRef.current !== 'sweep_y') return;
    aimPhaseRef.current = 'sweep_x';
    setAimPhase('sweep_x');
    soundManager.playStone();
  }, []);

  // On-demand Target Marker Hint (strictly computed on click!)
  const handleSmartHint = useCallback(() => {
    if (!isMyTurn || state.phase !== 'playing') return;
    const plan = getCheckoutTargets(myPlayer.score, state.dartsLeftInTurn);
    const primary = plan[0];
    if (!primary) return;

    const seqText = plan.map((t) => t.label).join(' → ');
    setHintTarget(primary);
    setHintToast(`💡 Ngắm ${primary.label} (+${primary.points}đ) · Lộ trình: ${seqText}`);
    soundManager.playCoin();
    triggerHaptic('light');

    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintTarget(null);
      setHintToast(null);
      hintTimerRef.current = null;
    }, 5200);
  }, [isMyTurn, myPlayer.score, state.dartsLeftInTurn, state.phase]);

  // Keyboard support (Space / Enter to lock X / Throw, Escape to re-aim X)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showChat || showRules) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space' || e.code === 'Enter') {
        if (isMyTurnRef.current && stateRef.current.phase === 'playing') {
          e.preventDefault();
          handleTimingTap();
        }
      } else if (e.code === 'Escape' && aimPhaseRef.current === 'sweep_y') {
        e.preventDefault();
        handleCancelAimX();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTimingTap, handleCancelAimX, showChat, showRules]);

  // 60fps Canvas 2D Loop (clamped DPR <= 1.50 via getCanvas2DMaxDpr, flat crisp vector paint)
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = boardWrapRef.current;
    if (!canvas || !wrap) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let cssSize = 300;
    let dpr = 1;

    const syncSize = () => {
      const rect = wrap.getBoundingClientRect();
      const nextCss = Math.max(180, Math.floor(Math.min(rect.width, rect.height)));
      const maxDpr = getCanvas2DMaxDpr();
      const nextDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const pixelSize = Math.max(180, Math.round(nextCss * nextDpr));

      cssSize = nextCss;
      dpr = pixelSize / nextCss;

      if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
        canvas.width = pixelSize;
        canvas.height = pixelSize;
        canvas.style.width = `${nextCss}px`;
        canvas.style.height = `${nextCss}px`;
      }

      if (!offscreenRef.current || offscreenRef.current.size !== pixelSize) {
        offscreenRef.current = {
          size: pixelSize,
          canvas: buildDartboardOffscreenCanvas(pixelSize),
        };
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(wrap);

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const curState = stateRef.current;
      const myTurnNow = isMyTurnRef.current && curState.phase === 'playing';
      const pxSize = canvas.width;
      const cx = pxSize / 2;
      const cy = pxSize / 2;
      const boardR = (pxSize / 2) * BOARD_RATIO;
      const scale = Math.max(0.75, pxSize / 420);

      // 1. Update timing oscillators
      if (myTurnNow && aimPhaseRef.current !== 'flying') {
        sweepClockRef.current += dtSec;
        if (aimPhaseRef.current === 'sweep_x') {
          sweepXRef.current = Math.sin(sweepClockRef.current * SWEEP_X_SPEED) * SWEEP_BOUND;
        } else if (aimPhaseRef.current === 'sweep_y') {
          sweepYRef.current = Math.sin(sweepClockRef.current * SWEEP_Y_SPEED) * SWEEP_BOUND;
        }
      }

      // 2. Update active flight animation
      const fl = flightRef.current;
      if (fl) {
        fl.elapsedMs += dtSec * 1000;
        if (fl.elapsedMs >= fl.durationMs) {
          const { targetX, targetY, pendingDispatch } = fl;
          flightRef.current = null;
          if (pendingDispatch) {
            void dispatchThrow(targetX, targetY);
          }
        }
      }

      // 3. Update burst particles & ripples
      if (particlesRef.current.length > 0) {
        const alive: BurstParticle[] = [];
        for (const p of particlesRef.current) {
          p.life += dtSec;
          if (p.life < p.maxLife) {
            p.x += p.vx * dtSec;
            p.y += p.vy * dtSec;
            p.vx *= 0.94;
            p.vy *= 0.94;
            alive.push(p);
          }
        }
        particlesRef.current = alive;
      }

      if (ripplesRef.current.length > 0) {
        ripplesRef.current = ripplesRef.current.filter((rp) => {
          rp.elapsedMs += dtSec * 1000;
          return rp.elapsedMs < rp.durationMs;
        });
      }

      // 4. Blit pre-rendered tournament bristle dartboard (1 fast drawImage!)
      if (offscreenRef.current) {
        ctx.drawImage(offscreenRef.current.canvas, 0, 0);
      }

      // 5. On-demand recommended target bullseye reticle (when 💡 Gợi ý is active)
      const hTarget = hintTargetRef.current;
      if (hTarget && myTurnNow) {
        const hx = cx + hTarget.x * boardR;
        const hy = cy + hTarget.y * boardR;
        const pulse = 0.78 + 0.25 * Math.sin(ts * 0.01);

        ctx.beginPath();
        ctx.arc(hx, hy, 14 * scale * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.6 * scale;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(hx, hy, 5.5 * scale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.fill();

        ctx.font = `900 ${Math.round(10 * scale)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#FEF08A';
        ctx.fillText(hTarget.label, hx, hy - 15 * scale);
      }

      // 6. Stuck darts for the current visit (or lastThrow if visit just rotated)
      const visibleDarts: DartThrowRecord[] =
        curState.turnThrows.length > 0
          ? curState.turnThrows
          : curState.lastThrow
            ? [curState.lastThrow]
            : [];

      for (let i = 0; i < visibleDarts.length; i++) {
        const d = visibleDarts[i];
        const owner = curState.players.find((p) => p.id === d.playerId);
        const dx = cx + d.x * boardR;
        const dy = cy + d.y * boardR;
        drawStuckDart(
          ctx,
          dx,
          dy,
          owner?.color ?? '#FF6B8B',
          scale,
          d.id === curState.lastThrow?.id
        );
      }

      // 7. Impact ripples & burst particles
      for (const rp of ripplesRef.current) {
        const t = rp.elapsedMs / rp.durationMs;
        ctx.beginPath();
        ctx.arc(cx + rp.x * boardR, cy + rp.y * boardR, (6 + t * 28) * scale, 0, Math.PI * 2);
        ctx.strokeStyle = rp.color;
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.lineWidth = 2.4 * scale;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      for (const p of particlesRef.current) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(cx + p.x * boardR, cy + p.y * boardR, p.radius * scale, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 8. Flying dart animation
      if (fl) {
        const t = Math.min(1, fl.elapsedMs / fl.durationMs);
        const ease = 1 - Math.pow(1 - t, 3);
        const fx = fl.startX + (fl.targetX - fl.startX) * ease;
        const fy = fl.startY + (fl.targetY - fl.startY) * ease - Math.sin(t * Math.PI) * 0.16;
        const flightScale = scale * (2.1 - ease * 1.1);

        // Motion trail line
        ctx.beginPath();
        ctx.moveTo(cx + fl.startX * boardR, cy + fl.startY * boardR);
        ctx.lineTo(cx + fx * boardR, cy + fy * boardR);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.lineWidth = 2.5 * scale;
        ctx.stroke();

        drawStuckDart(ctx, cx + fx * boardR, cy + fy * boardR, fl.color, flightScale, true);
      }

      // 9. Oscillating 2-Tap Crosshair Guides (Tap 1 = X line, Tap 2 = Y line!)
      if (myTurnNow && aimPhaseRef.current !== 'flying') {
        const activeX = aimPhaseRef.current === 'sweep_x' ? sweepXRef.current : lockedXRef.current;
        const xPx = cx + activeX * boardR;

        // Vertical X guide line
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(xPx, cy - boardR * 1.07);
        ctx.lineTo(xPx, cy + boardR * 1.07);
        ctx.strokeStyle =
          aimPhaseRef.current === 'sweep_x'
            ? 'rgba(56, 189, 248, 0.92)'
            : 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = (aimPhaseRef.current === 'sweep_x' ? 2.6 : 1.8) * scale;
        ctx.setLineDash(aimPhaseRef.current === 'sweep_x' ? [] : [5 * scale, 4 * scale]);
        ctx.stroke();
        ctx.restore();

        // Top & bottom X-arrow markers
        ctx.fillStyle = aimPhaseRef.current === 'sweep_x' ? '#38BDF8' : '#FACC15';
        ctx.beginPath();
        ctx.moveTo(xPx, cy - boardR * 1.06);
        ctx.lineTo(xPx - 6 * scale, cy - boardR * 1.15);
        ctx.lineTo(xPx + 6 * scale, cy - boardR * 1.15);
        ctx.closePath();
        ctx.fill();

        if (aimPhaseRef.current === 'sweep_y') {
          const yPx = cy + sweepYRef.current * boardR;

          // Horizontal Y guide line
          ctx.beginPath();
          ctx.moveTo(cx - boardR * 1.07, yPx);
          ctx.lineTo(cx + boardR * 1.07, yPx);
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.95)';
          ctx.lineWidth = 2.6 * scale;
          ctx.stroke();

          // Left Y-arrow marker
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.moveTo(cx - boardR * 1.06, yPx);
          ctx.lineTo(cx - boardR * 1.15, yPx - 6 * scale);
          ctx.lineTo(cx - boardR * 1.15, yPx + 6 * scale);
          ctx.closePath();
          ctx.fill();

          // Live Aim Reticle Intersection + Live Score Preview Pill
          ctx.beginPath();
          ctx.arc(xPx, yPx, 9 * scale, 0, Math.PI * 2);
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2.4 * scale;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(xPx, yPx, 2.5 * scale, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();

          const liveHit = scoreDartCoordinates(activeX, sweepYRef.current);
          const tag = liveHit.points > 0 ? `${liveHit.label} (${liveHit.points})` : 'MISS';
          const pillW = 68 * scale;
          const pillH = 18 * scale;
          const pillX = Math.min(pxSize - pillW - 6, Math.max(6, xPx + 12 * scale));
          const pillY = Math.max(6, yPx - pillH - 10 * scale);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fillRect(pillX, pillY, pillW, pillH);
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.2 * scale;
          ctx.strokeRect(pillX, pillY, pillW, pillH);
          ctx.font = `900 ${Math.round(10 * scale)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#FEF08A';
          ctx.fillText(tag, pillX + pillW / 2, pillY + pillH / 2);
        }
      }

      // Silence unused lint vars (kept for crisp ResizeObserver precision)
      void cssSize;
      void dpr;

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [dispatchThrow]);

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

  const handleRematch = async (startScore?: number) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await onAction({ type: 'REMATCH', playerId: myPlayer.id, startScore });
      if (!res.ok) setToastError(res.error ?? 'Không thể bắt đầu ván mới.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const winnerPlayer = state.winnerId ? getDartsPlayer(state, state.winnerId) : null;

  return (
    <GameChromeV3
      preset="casino_emerald"
      celebrate={isWinner}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            title="Về trang chính"
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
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
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-amber-200 truncate">
            <span>🎯</span>
            <span className="hidden md:inline">Phi Tiêu {state.settings.startScore}</span>
            <span className="hidden min-[460px]:inline md:hidden">Darts</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 shrink-0">
            {state.settings.startScore}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full border truncate ${
              isMyTurn
                ? 'bg-amber-400/25 border-amber-300 text-amber-100 animate-pulse'
                : 'bg-white/10 border-white/15 text-white/85'
            }`}
          >
            {isGameOver
              ? '👑 Kết thúc'
              : isMyTurn
                ? `🎯 Lượt bạn (${state.dartsLeftInTurn} tiêu)`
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
            title="Luật Phi Tiêu 301/501"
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
      {/* Main Landscape Layout: Left Square 60fps Dartboard + Right Score & Timing Controls */}
      <div className="relative flex-1 min-h-0 flex flex-row items-stretch justify-center gap-2 sm:gap-3.5 p-1.5 sm:p-3 overflow-hidden">
        {/* LEFT/CENTER: 60fps Canvas 2D Tournament Bristle Dartboard */}
        <div
          data-ui-slot="board"
          data-ui-label="Bảng Phi Tiêu"
          ref={boardWrapRef}
          className="relative flex-1 min-w-0 min-h-0 flex items-center justify-center overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.preventDefault();
              handleTimingTap();
            }}
            className={`rounded-2xl border-2 border-amber-400/45 shadow-[0_10px_28px_rgba(0,0,0,0.55)] touch-none select-none ${
              isMyTurn && state.phase === 'playing' ? 'cursor-crosshair' : 'cursor-default'
            }`}
          />

          {/* Dramatic 1.45s Callout Ribbon (pointer-events-none, zero backdrop-filter, clear of top ActionSpotlightHUD!) */}
          {calloutRibbon && (
            <div
              key={calloutRibbon.id}
              className={`pointer-events-none absolute bottom-12 left-1/2 -translate-x-1/2 z-30 anim-tile-pop px-4 py-1 rounded-full font-black text-xs sm:text-sm tracking-wide border shadow-xl whitespace-nowrap ${
                calloutRibbon.tone === 'rose'
                  ? 'bg-gradient-to-r from-rose-600 to-orange-600 text-white border-rose-200'
                  : calloutRibbon.tone === 'emerald'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-200'
                    : 'bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 text-white border-amber-200'
              }`}
            >
              {calloutRibbon.text}
            </div>
          )}

          {/* Smart Hint Target Toast (pointer-events-none, zero backdrop-filter, clear of bottom-left FPS pill!) */}
          {hintToast && (
            <div className="pointer-events-none absolute bottom-2 right-2 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 z-30 px-3 py-1 rounded-2xl bg-slate-950/95 border border-amber-300/85 text-amber-100 font-black text-[10px] sm:text-xs shadow-xl anim-tile-pop max-w-[min(320px,82%)] truncate">
              {hintToast}
            </div>
          )}

          {/* Error Toast */}
          {toastError && (
            <div className="pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-rose-600 text-white font-extrabold text-xs shadow-lg border border-rose-200">
              ⚠️ {toastError}
            </div>
          )}

          {/* Floating Reactions */}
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

        {/* RIGHT RAIL: Live 301/501 Scoreboard + Checkout Guide + 2-Tap Timing Controls */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bảng Điểm & Ném Tiêu"
          className="w-[218px] sm:w-[272px] lg:w-[310px] shrink-0 h-full min-h-0 flex flex-col justify-between gap-1.5 sm:gap-2 overflow-hidden"
        >
          {/* Players 301/501 Countdown Cards */}
          <div className="flex flex-col gap-1 sm:gap-1.5 shrink-0">
            {state.players.map((pl) => {
              const active = state.phase === 'playing' && currentPlayer.id === pl.id;
              const avatar = getAvatarById(pl.avatarId);
              const isSelf = pl.id === myPlayer.id;
              return (
                <div
                  key={pl.id}
                  className={`rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 border transition flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-emerald-950/85 border-amber-300 ring-1 ring-amber-300/75 shadow-lg'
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
                    <div className="mt-0.5 flex items-center gap-2 text-[9px] sm:text-[10px] font-bold text-emerald-200/80">
                      <span>★ {pl.wins}</span>
                      <span>🔥 Max {pl.highTurn}</span>
                      {pl.bullseyes > 0 && <span>🎯 ×{pl.bullseyes}</span>}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      key={`${pl.id}_${pl.score}`}
                      className={`text-xl sm:text-2xl font-black tabular-nums leading-none anim-tile-pop ${
                        pl.score === 0
                          ? 'text-amber-300'
                          : pl.score <= 60
                            ? 'text-emerald-300'
                            : 'text-white'
                      }`}
                    >
                      {pl.score}
                    </div>
                    {active && (
                      <div className="mt-0.5 text-[10px] leading-none tracking-widest">
                        {Array.from({ length: state.settings.dartsPerTurn }, (_, idx) => (
                          <span
                            key={idx}
                            className={idx < state.dartsLeftInTurn ? 'opacity-100' : 'opacity-25'}
                          >
                            🎯
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Current Visit Throws & Live Checkout Guide */}
          <div className="rounded-xl bg-slate-950/65 border border-white/12 px-2.5 py-1.5 flex flex-col gap-1 shrink-0">
            <div className="flex items-center justify-between text-[10px] font-extrabold text-emerald-200/85">
              <span>Lượt ném #{state.turnNumber}</span>
              <span className="text-amber-300">
                Tổng lượt: +{state.turnPointsScored}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {Array.from({ length: state.settings.dartsPerTurn }, (_, idx) => {
                const rec = state.turnThrows[idx];
                return (
                  <div
                    key={idx}
                    className={`h-6 sm:h-7 rounded-lg border flex items-center justify-center text-[10px] sm:text-xs font-black ${
                      rec
                        ? rec.busted
                          ? 'bg-rose-600/80 border-rose-300 text-white'
                          : rec.multiplier >= 3 || rec.points === 50
                            ? 'bg-amber-400/25 border-amber-300 text-amber-200'
                            : 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                        : 'bg-white/5 border-white/10 text-white/35'
                    }`}
                  >
                    {rec ? rec.label : `Tiêu ${idx + 1}`}
                  </div>
                );
              })}
            </div>

            {checkoutSuggestion && (
              <div className="mt-0.5 px-2 py-0.5 rounded-lg bg-amber-400/15 border border-amber-300/40 text-[10px] font-black text-amber-200 truncate">
                👑 Về đích: {checkoutSuggestion}
              </div>
            )}
          </div>

          {/* 2-Tap Timing Controls + On-Demand Hint + Reactions */}
          <div className="flex flex-col gap-1.5 shrink-0">
            {isMyTurn && state.phase === 'playing' ? (
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  disabled={busy || aimPhase === 'flying'}
                  onClick={handleTimingTap}
                  className={`w-full py-2 sm:py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm shadow-lg inline-flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer arcade-btn-3d disabled:opacity-50 ${
                    aimPhase === 'sweep_x'
                      ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white'
                      : 'bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 text-white'
                  }`}
                >
                  {aimPhase === 'sweep_x' ? (
                    <>
                      <Crosshair className="w-4 h-4 shrink-0" />
                      <span>1. Chạm Khóa Trục X</span>
                    </>
                  ) : aimPhase === 'sweep_y' ? (
                    <>
                      <Zap className="w-4 h-4 fill-current shrink-0" />
                      <span>2. NÉM PHI TIÊU!</span>
                    </>
                  ) : (
                    <span>🎯 Đang phóng tiêu...</span>
                  )}
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleSmartHint}
                    className="flex-1 h-7 sm:h-8 px-2 rounded-lg bg-amber-300 hover:bg-amber-200 text-slate-950 font-black text-[10px] sm:text-xs inline-flex items-center justify-center gap-1 cursor-pointer transition active:scale-95"
                    title="Hiện điểm ngắm tối ưu trên bảng"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                    <span>Gợi ý ngắm</span>
                  </button>

                  {aimPhase === 'sweep_y' && (
                    <button
                      type="button"
                      onClick={handleCancelAimX}
                      className="h-7 sm:h-8 px-2.5 rounded-lg bg-white/12 hover:bg-white/20 border border-white/15 text-white font-bold text-[10px] sm:text-xs inline-flex items-center gap-1 cursor-pointer"
                      title="Ngắm lại trục X"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Ngắm lại</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="px-2.5 py-2 rounded-xl bg-slate-950/70 border border-white/15 text-center text-[11px] font-extrabold text-emerald-100">
                {isGameOver
                  ? `👑 ${winnerPlayer?.name ?? ''} chiến thắng!`
                  : `⏳ ${currentPlayer.name} đang ngắm ném...`}
              </div>
            )}

            {/* Compact Mode Switch / Quick Reactions Bar */}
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
                onClick={() =>
                  void handleRematch(state.settings.startScore === 301 ? 501 : 301)
                }
                disabled={busy}
                className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-black text-amber-200 cursor-pointer whitespace-nowrap"
                title="Đổi chế độ 301 / 501"
              >
                Đổi {state.settings.startScore === 301 ? '501' : '301'}
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Game Over Victory Modal (clear of bottom-right Dare Wheel pill via pb-16) */}
      {isGameOver && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-3 pb-16">
          <div className="w-full max-w-md rounded-2xl bg-slate-950/95 border border-amber-300/50 p-4 shadow-2xl text-white">
            <div className="flex items-center gap-2 mb-2">
              <Trophy className="w-5 h-5 text-amber-300 shrink-0" />
              <h2 className="text-base font-black text-amber-200">
                👑 {winnerPlayer?.name ?? 'Người chiến thắng'} Checkout Chuẩn Xác!
              </h2>
            </div>
            <p className="text-xs font-bold text-emerald-200 mb-3">{state.statusText}</p>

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
                    <span className="text-emerald-300">Còn {pl.score}đ</span>
                    <span className="text-amber-200">Max {pl.highTurn}</span>
                    <span className="text-sky-200">{pl.dartsThrown} tiêu</span>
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
                onClick={() => void handleRematch(501)}
                className="px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 border border-amber-300/35 text-amber-200 text-xs font-black cursor-pointer"
              >
                Đấu 501
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRematch(301)}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-lg cursor-pointer arcade-btn-3d"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Chơi lại 301!</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-3">
          <div className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-emerald-400/35 p-4 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-black text-emerald-200">
                🎯 Luật Phi Tiêu Tình Yêu 301 / 501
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
              <li>Mỗi người bắt đầu từ <strong>301</strong> (hoặc <strong>501</strong>) điểm và ném <strong>3 phi tiêu</strong> mỗi lượt để trừ điểm về đúng <strong>0</strong>.</li>
              <li><strong>Cách ném 2 nhịp cực đã:</strong> Chạm 1 lần (hoặc Space) để khóa <strong>trục ngang X</strong>, chạm lần 2 để khóa <strong>trục dọc Y</strong> và phóng phi tiêu!</li>
              <li><strong>Vòng điểm chuẩn quốc tế:</strong> Hồng tâm trong <strong>BULL 50</strong>, Hồng tâm ngoài <strong>25</strong>, Vòng trong nhỏ <strong>Triple (×3)</strong> (T20 = 60đ!), Vòng ngoài cùng <strong>Double (×2)</strong>.</li>
              <li><strong>💥 BUST (Quá điểm):</strong> Nếu điểm trừ xuống dưới 0, toàn bộ lượt ném bị hủy, hoàn điểm về đầu lượt và chuyển lượt cho đối thủ!</li>
              <li><strong>💡 Gợi ý ngắm:</strong> Nhấn nút Gợi ý để hiện vòng ngắm tối ưu trực tiếp trên bảng!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Slide-over Chat Drawer */}
      {showChat && (
        <div className="fixed inset-y-0 right-0 z-40 w-72 max-w-[84vw] bg-slate-950/95 border-l border-white/15 flex flex-col p-3 shadow-2xl">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-xs font-black text-emerald-200">💬 Trò chuyện bàn Phi Tiêu</span>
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
                Cổ vũ người thương ném trúng Bullseye nào 🎯✨
              </p>
            ) : (
              snapshot.chat.map((msg) => (
                <div
                  key={msg.id}
                  className={`px-2.5 py-1.5 rounded-xl text-xs ${
                    msg.senderId === myPlayerId
                      ? 'bg-emerald-500/25 ml-4'
                      : 'bg-white/10 mr-4'
                  }`}
                >
                  <div className="text-[10px] font-bold text-emerald-200">{msg.senderName}</div>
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
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              className="w-8 h-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 flex items-center justify-center cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
