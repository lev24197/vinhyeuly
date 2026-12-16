import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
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
  ARCHERY_BOW_X,
  ARCHERY_BOW_Y,
  ARCHERY_GROUND_Y,
  ARCHERY_MAX_ANGLE,
  ARCHERY_MAX_POWER,
  ARCHERY_MIN_ANGLE,
  ARCHERY_MIN_POWER,
  ARCHERY_TARGET_BASE_Y,
  ARCHERY_TARGET_RADIUS,
  ARCHERY_TARGET_X,
  ARCHERY_WORLD_H,
  ARCHERY_WORLD_W,
  getArcheryDuelPlayer,
  getCurrentArcheryDuelPlayer,
  simulateArrowTrajectory,
  type ArcheryDuelAction,
  type ArcheryDuelState,
  type ArcheryShotRecord,
  type ArcheryTrajectoryResult,
} from '../../../../../packages/shared/src/games/archeryduel/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  History,
  Home,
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
} from 'lucide-react';
import { GameChromeV3 } from '../shared';
import { getCanvas2DMaxDpr } from '../../three/quality';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface ArcheryDuelGameProps {
  snapshot: RoomSnapshot;
  state: ArcheryDuelState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: ArcheryDuelAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface SunsetBgCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface FlightAnimState {
  shotId: number;
  shot: ArcheryShotRecord;
  traj: ArcheryTrajectoryResult;
  elapsedSec: number;
  landed: boolean;
  wobbleSec: number;
  color: string;
}

interface WindPetal {
  x: number;
  y: number;
  size: number;
  phase: number;
  speedMul: number;
}

interface ImpactSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

function createInitialPetals(): WindPetal[] {
  return Array.from({ length: 14 }, (_, i) => ({
    x: (i * 73 + 29) % ARCHERY_WORLD_W,
    y: 35 + ((i * 53 + 17) % 315),
    size: 3.5 + (i % 3) * 1.4,
    phase: i * 0.9,
    speedMul: 0.75 + (i % 4) * 0.2,
  }));
}

function drawHeartTip(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x + size * 0.55, y);
  ctx.bezierCurveTo(x + size * 0.1, y - size * 0.65, x - size * 0.5, y - size * 0.4, x - size * 0.15, y);
  ctx.bezierCurveTo(x - size * 0.5, y + size * 0.4, x + size * 0.1, y + size * 0.65, x + size * 0.55, y);
  ctx.closePath();
}

function buildStaticSunsetRangeCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / ARCHERY_WORLD_W;
  const sy = height / ARCHERY_WORLD_H;
  ctx.save();
  ctx.scale(sx, sy);

  // 1. Romantic Đà Lạt sunset sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, ARCHERY_GROUND_Y);
  sky.addColorStop(0, '#1E1B4B');
  sky.addColorStop(0.32, '#701A75');
  sky.addColorStop(0.65, '#E11D48');
  sky.addColorStop(0.88, '#FB923C');
  sky.addColorStop(1, '#FDE68A');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARCHERY_WORLD_W, ARCHERY_GROUND_Y);

  // Upper twilight stars
  for (let i = 0; i < 36; i++) {
    const px = ((i * 113 + 23) % (ARCHERY_WORLD_W - 20)) + 10;
    const py = ((i * 37 + 11) % 145) + 10;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.7)' : 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(px, py, i % 4 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Radiant golden sunset sun disc + soft halo rings
  const sunX = 520;
  const sunY = 278;
  ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 128, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 54, 0, Math.PI * 2);
  ctx.fill();

  // 2. Layered misty twilight mountain silhouettes
  ctx.fillStyle = '#4C1D95';
  ctx.globalAlpha = 0.52;
  ctx.beginPath();
  ctx.moveTo(0, 345);
  ctx.quadraticCurveTo(180, 238, 360, 315);
  ctx.quadraticCurveTo(560, 215, 760, 305);
  ctx.quadraticCurveTo(870, 260, ARCHERY_WORLD_W, 318);
  ctx.lineTo(ARCHERY_WORLD_W, ARCHERY_GROUND_Y);
  ctx.lineTo(0, ARCHERY_GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#312E81';
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.moveTo(0, 368);
  ctx.quadraticCurveTo(240, 286, 480, 344);
  ctx.quadraticCurveTo(720, 280, ARCHERY_WORLD_W, 355);
  ctx.lineTo(ARCHERY_WORLD_W, ARCHERY_GROUND_Y);
  ctx.lineTo(0, ARCHERY_GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // 3. Sunset-lit emerald meadow ground
  const meadow = ctx.createLinearGradient(0, ARCHERY_GROUND_Y - 12, 0, ARCHERY_WORLD_H);
  meadow.addColorStop(0, '#10B981');
  meadow.addColorStop(0.45, '#059669');
  meadow.addColorStop(1, '#064E3B');
  ctx.fillStyle = meadow;
  ctx.fillRect(0, ARCHERY_GROUND_Y - 6, ARCHERY_WORLD_W, ARCHERY_WORLD_H - ARCHERY_GROUND_Y + 6);

  // Warm golden horizon grass highlight
  ctx.fillStyle = 'rgba(254, 240, 138, 0.36)';
  ctx.fillRect(0, ARCHERY_GROUND_Y - 6, ARCHERY_WORLD_W, 4);

  // Distance marker flags along the archery range
  const markers: readonly [number, string][] = [
    [290, '25m'],
    [510, '50m'],
    [710, '75m'],
  ];
  ctx.font = '800 11px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  for (const [mx, label] of markers) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx, ARCHERY_GROUND_Y - 4);
    ctx.lineTo(mx, ARCHERY_GROUND_Y - 22);
    ctx.stroke();

    ctx.fillStyle = 'rgba(251, 113, 133, 0.85)';
    ctx.beginPath();
    ctx.moveTo(mx, ARCHERY_GROUND_Y - 22);
    ctx.lineTo(mx + 14, ARCHERY_GROUND_Y - 17);
    ctx.lineTo(mx, ARCHERY_GROUND_Y - 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillText(label, mx, ARCHERY_GROUND_Y + 14);
  }

  // Archer's cozy wooden shooting platform on the left
  ctx.fillStyle = '#78350F';
  ctx.fillRect(46, ARCHERY_GROUND_Y - 14, 96, 14);
  ctx.fillStyle = '#B45309';
  ctx.fillRect(42, ARCHERY_GROUND_Y - 18, 104, 6);

  ctx.restore();
  return off;
}

function drawCupidBowAndArcher(
  ctx: CanvasRenderingContext2D,
  angleDeg: number,
  power: number,
  shooterColor: string,
  hasArrowReady: boolean
): void {
  const rad = (-angleDeg * Math.PI) / 180;
  const pullPx = 10 + power * 26;

  // Stylized Cupid archer silhouette standing on platform
  ctx.save();
  ctx.fillStyle = '#1E1B4B';
  // Body cloak
  ctx.beginPath();
  ctx.moveTo(ARCHERY_BOW_X - 30, ARCHERY_GROUND_Y - 18);
  ctx.lineTo(ARCHERY_BOW_X - 18, ARCHERY_BOW_Y - 6);
  ctx.lineTo(ARCHERY_BOW_X - 4, ARCHERY_BOW_Y - 6);
  ctx.lineTo(ARCHERY_BOW_X + 6, ARCHERY_GROUND_Y - 18);
  ctx.closePath();
  ctx.fill();

  // Head + glowing headband in player's color
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.arc(ARCHERY_BOW_X - 12, ARCHERY_BOW_Y - 24, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shooterColor;
  ctx.fillRect(ARCHERY_BOW_X - 24, ARCHERY_BOW_Y - 31, 24, 5);

  // Rotate around bow grip pivot
  ctx.translate(ARCHERY_BOW_X, ARCHERY_BOW_Y);
  ctx.rotate(rad);

  // Bow limbs curving backward slightly with draw power
  const tipX = -8 - power * 10;
  const limbH = 44;

  // Bowstring pulled back to nock point (-pullPx, 0)
  ctx.strokeStyle = '#FEF9C3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tipX, -limbH);
  ctx.lineTo(-pullPx, 0);
  ctx.lineTo(tipX, limbH);
  ctx.stroke();

  // Rose-gold recurve bow frame
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tipX, -limbH);
  ctx.quadraticCurveTo(18, -22, 16, 0);
  ctx.quadraticCurveTo(18, 22, tipX, limbH);
  ctx.stroke();

  ctx.strokeStyle = shooterColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(tipX + 1, -limbH + 3);
  ctx.quadraticCurveTo(15, -20, 14, 0);
  ctx.quadraticCurveTo(15, 20, tipX + 1, limbH - 3);
  ctx.stroke();

  // Ready heart-tipped arrow resting on the bowstring
  if (hasArrowReady) {
    const shaftLen = 58;
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-pullPx, 0);
    ctx.lineTo(-pullPx + shaftLen, 0);
    ctx.stroke();

    // Fletching feathers
    ctx.fillStyle = shooterColor;
    ctx.beginPath();
    ctx.moveTo(-pullPx, 0);
    ctx.lineTo(-pullPx - 9, -6);
    ctx.lineTo(-pullPx + 4, -5);
    ctx.lineTo(-pullPx + 7, 0);
    ctx.lineTo(-pullPx + 4, 5);
    ctx.lineTo(-pullPx - 9, 6);
    ctx.closePath();
    ctx.fill();

    // Cute heart arrowhead
    ctx.fillStyle = '#F43F5E';
    drawHeartTip(ctx, -pullPx + shaftLen + 3, 0, 11);
    ctx.fill();
  }

  ctx.restore();
}

function drawOlympicTargetStand(
  ctx: CanvasRenderingContext2D,
  targetYOffset: number
): void {
  const cy = ARCHERY_TARGET_BASE_Y + targetYOffset;
  const rx = 20;
  const ry = ARCHERY_TARGET_RADIUS;

  // Wooden tripod stand legs on the grass
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ARCHERY_TARGET_X + 6, cy + ry * 0.55);
  ctx.lineTo(ARCHERY_TARGET_X - 22, ARCHERY_GROUND_Y);
  ctx.moveTo(ARCHERY_TARGET_X + 16, cy + ry * 0.5);
  ctx.lineTo(ARCHERY_TARGET_X + 46, ARCHERY_GROUND_Y);
  ctx.moveTo(ARCHERY_TARGET_X + 14, cy - ry * 0.85);
  ctx.lineTo(ARCHERY_TARGET_X + 14, ARCHERY_GROUND_Y - 2);
  ctx.stroke();

  // Straw target backing drum (3D side cylinder thickness)
  ctx.fillStyle = '#D97706';
  ctx.beginPath();
  ctx.ellipse(ARCHERY_TARGET_X + 12, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#B45309';
  ctx.fillRect(ARCHERY_TARGET_X, cy - ry, 12, ry * 2);

  // Concentric Olympic target rings painted in crisp elliptical perspective
  const bands: readonly [number, string][] = [
    [1.0, '#F8FAFC'], // 1-2 White
    [0.8, '#1E293B'], // 3-4 Black
    [0.6, '#38BDF8'], // 5-6 Sky Blue
    [0.4, '#F43F5E'], // 7-8 Rose Crimson
    [0.18, '#FACC15'], // 9-10 Gold Bullseye
  ];
  for (const [scale, col] of bands) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(ARCHERY_TARGET_X, cy, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Tiny crimson bullseye core heart-dot
  ctx.fillStyle = '#E11D48';
  ctx.beginPath();
  ctx.ellipse(ARCHERY_TARGET_X, cy, 3.2, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawZoomedTargetInset(
  ctx: CanvasRenderingContext2D,
  state: ArcheryDuelState
): void {
  const cx = ARCHERY_WORLD_W - 62;
  const cy = 62;
  const R = 44;

  // Compact dark glass frame
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.arc(cx, cy, R + 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const bands: readonly [number, string][] = [
    [1.0, '#F8FAFC'],
    [0.8, '#1E293B'],
    [0.6, '#38BDF8'],
    [0.4, '#F43F5E'],
    [0.18, '#FACC15'],
  ];
  for (const [scale, col] of bands) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, R * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Plot every hit arrow pin cleanly on the zoomed target face
  for (const player of state.players) {
    for (const s of player.shots) {
      if (s.points <= 0) continue;
      const normY = Math.max(-0.95, Math.min(0.95, s.hitOffsetY / ARCHERY_TARGET_RADIUS));
      // Slight deterministic horizontal spread so overlapping pins remain visible
      const spreadX = (((s.id * 17) % 11) - 5) * 1.4;
      const px = cx + spreadX;
      const py = cy + normY * R;

      ctx.fillStyle = player.color;
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}

function drawFlyingArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleRad: number,
  color: string,
  wobbleRad = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad + wobbleRad);

  // Golden arrow shaft (tip sits at 0,0 so sticking in target looks exact!)
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-54, 0);
  ctx.lineTo(-2, 0);
  ctx.stroke();

  // Fletching feathers at tail
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-54, 0);
  ctx.lineTo(-63, -6);
  ctx.lineTo(-48, -5);
  ctx.lineTo(-45, 0);
  ctx.lineTo(-48, 5);
  ctx.lineTo(-63, 6);
  ctx.closePath();
  ctx.fill();

  // Cupid heart arrowhead
  ctx.fillStyle = '#F43F5E';
  drawHeartTip(ctx, 2, 0, 11);
  ctx.fill();

  ctx.restore();
}

export function ArcheryDuelGame({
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
}: ArcheryDuelGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<SunsetBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 580,
    h: 266,
  });

  const [aimAngleDeg, setAimAngleDeg] = useState<number>(15);
  const [drawPower, setDrawPower] = useState<number>(0.8);
  const [isDraggingBow, setIsDraggingBow] = useState<boolean>(false);
  const [isFlying, setIsFlying] = useState<boolean>(false);

  const aimRef = useRef({ angle: 15, power: 0.8 });
  aimRef.current = { angle: aimAngleDeg, power: drawPower };
  const dragStartRef = useRef<{ x: number; y: number; dragged: boolean } | null>(null);

  const petalsRef = useRef<WindPetal[]>(createInitialPetals());
  const sparksRef = useRef<ImpactSpark[]>([]);
  const flightRef = useRef<FlightAnimState | null>(null);
  const lastSeenShotIdRef = useRef<number>(state.lastShot?.id ?? 0);

  const stateRef = useRef<ArcheryDuelState>(state);
  stateRef.current = state;

  const [calloutRibbon, setCalloutRibbon] = useState<{
    text: string;
    tone: 'gold' | 'rose' | 'cyan' | 'slate';
    key: number;
  } | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);

  const [showRules, setShowRules] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const lastChatCountRef = useRef(snapshot.chat.length);

  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<ReactionEvent[]>([]);
  const seenReactionIdsRef = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );

  const currentPlayer = getCurrentArcheryDuelPlayer(state);
  const isHost = snapshot.hostId === myPlayerId || mode === 'local';
  const actingPlayerId =
    mode === 'local' && !currentPlayer.isBot ? currentPlayer.id : myPlayerId;
  const isMyTurn =
    state.phase === 'playing' && !currentPlayer.isBot && currentPlayer.id === actingPlayerId;

  const isMyTurnRef = useRef(isMyTurn);
  isMyTurnRef.current = isMyTurn;

  const triggerCallout = useCallback(
    (text: string, tone: 'gold' | 'rose' | 'cyan' | 'slate') => {
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
      setCalloutRibbon({ text, tone, key: Date.now() });
      ribbonTimerRef.current = window.setTimeout(() => {
        ribbonTimerRef.current = null;
        setCalloutRibbon(null);
      }, 1400);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    };
  }, []);

  // Reset flight & callout cleanly on rematch
  useEffect(() => {
    if (!state.lastShot) {
      flightRef.current = null;
      lastSeenShotIdRef.current = 0;
      setIsFlying(false);
      setCalloutRibbon(null);
    }
  }, [state.roundNumber, state.lastShot]);

  // Animate flying arrow whenever a new shot lands in state (Human OR Bot!)
  useEffect(() => {
    const shot = state.lastShot;
    if (!shot || shot.id === lastSeenShotIdRef.current) return;
    lastSeenShotIdRef.current = shot.id;

    const shooter = getArcheryDuelPlayer(state, shot.playerId);
    const traj = simulateArrowTrajectory(
      shot.aimAngleDeg,
      shot.power,
      shot.windX,
      shot.targetYOffset
    );
    flightRef.current = {
      shotId: shot.id,
      shot,
      traj,
      elapsedSec: 0,
      landed: false,
      wobbleSec: 0,
      color: shooter?.color ?? '#FB7185',
    };
    setIsFlying(true);
    soundManager.playCardDeal();
  }, [state.lastShot, state]);

  // Fit 960:440 archery range maximally inside `<main>` stage without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = ARCHERY_WORLD_W / ARCHERY_WORLD_H;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(180, Math.floor(rect.width - 4));
      const availH = Math.max(120, Math.floor(rect.height - 4));
      let w = availW;
      let h = Math.floor(w / aspect);
      if (h > availH) {
        h = availH;
        w = Math.floor(h * aspect);
      }
      setCanvasCssSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleFireArrow = useCallback(async () => {
    if (!isMyTurn || isFlying) return;
    setIsFlying(true);
    const res = await onAction({
      type: 'FIRE_ARROW',
      playerId: actingPlayerId,
      aimAngleDeg: Math.round(aimRef.current.angle * 10) / 10,
      power: Math.round(aimRef.current.power * 100) / 100,
    });
    if (!res.ok) {
      setIsFlying(false);
    }
  }, [actingPlayerId, isFlying, isMyTurn, onAction]);

  // Keyboard support (Up/Down angle, Left/Right power, Space/Enter fire!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (!isMyTurn || isFlying) return;

      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setAimAngleDeg((a) => Math.min(ARCHERY_MAX_ANGLE, Math.round((a + 1) * 10) / 10));
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setAimAngleDeg((a) => Math.max(ARCHERY_MIN_ANGLE, Math.round((a - 1) * 10) / 10));
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        setDrawPower((p) => Math.min(ARCHERY_MAX_POWER, Math.round((p + 0.03) * 100) / 100));
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        setDrawPower((p) => Math.max(ARCHERY_MIN_POWER, Math.round((p - 0.03) * 100) / 100));
      } else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault();
        void handleFireArrow();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleFireArrow, isFlying, isMyTurn]);

  // Victory confetti
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId) {
      soundManager.playWin();
      confetti({
        particleCount: 90,
        spread: 76,
        origin: { y: 0.58 },
        colors: ['#FACC15', '#FB7185', '#22D3EE', '#F97316', '#34D399'],
      });
    }
  }, [state.phase, state.winnerId]);

  // Unread chat badge
  useEffect(() => {
    if (snapshot.chat.length > lastChatCountRef.current) {
      if (!showDrawer || drawerTab !== 'chat') {
        setUnreadChat((c) => c + (snapshot.chat.length - lastChatCountRef.current));
      }
    }
    lastChatCountRef.current = snapshot.chat.length;
  }, [snapshot.chat.length, showDrawer, drawerTab]);

  // Floating emoji reactions
  useEffect(() => {
    const newOnes = snapshot.recentReactions.filter((r) => !seenReactionIdsRef.current.has(r.id));
    if (newOnes.length === 0) return;
    newOnes.forEach((r) => seenReactionIdsRef.current.add(r.id));
    setFloatingReactions((prev) => [...prev, ...newOnes].slice(-6));
    soundManager.playReaction();
    const t = window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((item) => !newOnes.some((n) => n.id === item.id)));
    }, 2200);
    return () => window.clearTimeout(t);
  }, [snapshot.recentReactions]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Unified 60fps Canvas 2D Render & Flight Animation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const spawnImpactSparks = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        if (sparksRef.current.length >= 34) break;
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.35;
        const spd = 65 + Math.random() * 145;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 3 + Math.random() * 3.5,
          color,
          life: 0.42 + Math.random() * 0.2,
          maxLife: 0.62,
        });
      }
    };

    const tick = (nowMs: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - lastTs) / 1000));
      lastTs = nowMs;
      const nowSec = nowMs / 1000;
      const curState = stateRef.current;

      // 1. Update drifting wind sakura petals (visualizes real windX!)
      const windSpeed = curState.windX * 36;
      for (const petal of petalsRef.current) {
        petal.x += (windSpeed + Math.sin(nowSec * 1.5 + petal.phase) * 14) * dtSec * petal.speedMul;
        petal.y += (16 + Math.cos(nowSec * 2 + petal.phase) * 8) * dtSec * petal.speedMul;
        if (petal.x < -12) petal.x = ARCHERY_WORLD_W + 10;
        if (petal.x > ARCHERY_WORLD_W + 12) petal.x = -10;
        if (petal.y > ARCHERY_GROUND_Y - 6) {
          petal.y = 14;
          petal.x = (petal.x + 217) % ARCHERY_WORLD_W;
        }
      }

      // 2. Step impact sparks
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.x += sp.vx * dtSec;
        sp.y += sp.vy * dtSec;
        sp.vy += 260 * dtSec;
        sp.life -= dtSec;
        if (sp.life <= 0) sparksRef.current.splice(i, 1);
      }

      // 3. Step active arrow flight animation
      const fl = flightRef.current;
      if (fl) {
        if (!fl.landed) {
          // Slightly snappy 1.35x playback so shots feel electric & crisp!
          fl.elapsedSec += dtSec * 1.35;
          if (fl.elapsedSec >= fl.traj.flightTimeSec) {
            fl.elapsedSec = fl.traj.flightTimeSec;
            fl.landed = true;
            fl.wobbleSec = 0.45;
            setIsFlying(false);

            const pts = fl.shot.points;
            if (pts === 10) {
              soundManager.playBigHit();
              spawnImpactSparks(fl.traj.landX, fl.traj.landY, '#FACC15', 18);
              triggerCallout('🎯 HỒNG TÂM 10 ĐIỂM!', 'gold');
            } else if (pts >= 8) {
              soundManager.playCorrect();
              spawnImpactSparks(fl.traj.landX, fl.traj.landY, '#FB7185', 12);
              triggerCallout(`🔥 XẠ THỦ ${pts} ĐIỂM!`, 'rose');
            } else if (pts > 0) {
              soundManager.playStone();
              spawnImpactSparks(fl.traj.landX, fl.traj.landY, '#38BDF8', 8);
              triggerCallout(`✨ TRÚNG BIA +${pts} ĐIỂM!`, 'cyan');
            } else {
              soundManager.playAlert();
              triggerCallout('💨 HỤT BIA RỒI!', 'slate');
            }
          }
        } else if (fl.wobbleSec > 0) {
          fl.wobbleSec = Math.max(0, fl.wobbleSec - dtSec);
        }
      }

      // 4. Render 60fps Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || ARCHERY_WORLD_W));
        const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || ARCHERY_WORLD_H));
        const maxDpr = getCanvas2DMaxDpr();
        const targetW = Math.max(
          1,
          Math.min(Math.floor(ARCHERY_WORLD_W * maxDpr), Math.floor(cssW * maxDpr))
        );
        const targetH = Math.max(
          1,
          Math.min(Math.floor(ARCHERY_WORLD_H * maxDpr), Math.floor(cssH * maxDpr))
        );

        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
          bgCacheRef.current = null;
        }

        if (
          !bgCacheRef.current ||
          bgCacheRef.current.width !== targetW ||
          bgCacheRef.current.height !== targetH
        ) {
          bgCacheRef.current = {
            canvas: buildStaticSunsetRangeCanvas(targetW, targetH),
            width: targetW,
            height: targetH,
          };
        }

        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          // 1:1 blit cached sunset vista
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

          const scaleX = targetW / ARCHERY_WORLD_W;
          const scaleY = targetH / ARCHERY_WORLD_H;
          ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

          // Wind sakura petals
          ctx.fillStyle = 'rgba(255, 228, 230, 0.72)';
          for (const petal of petalsRef.current) {
            ctx.beginPath();
            ctx.ellipse(
              petal.x,
              petal.y,
              petal.size,
              petal.size * 0.55,
              nowSec * 1.4 + petal.phase,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }

          // Olympic target stand (uses shot's targetYOffset while arrow is flying/sticking!)
          const displayTargetYOffset =
            fl && (!fl.landed || fl.wobbleSec > 0) ? fl.shot.targetYOffset : curState.targetYOffset;
          drawOlympicTargetStand(ctx, displayTargetYOffset);

          // Dotted initial aim preview arc when it's human's turn & not currently flying
          const activeP = getCurrentArcheryDuelPlayer(curState);
          const arrowInFlight = Boolean(fl && !fl.landed);
          if (curState.phase === 'playing' && isMyTurnRef.current && !arrowInFlight) {
            const preview = simulateArrowTrajectory(
              aimRef.current.angle,
              aimRef.current.power,
              0,
              curState.targetYOffset
            );
            const dotCount = Math.min(18, preview.points.length);
            for (let i = 2; i < dotCount; i += 2) {
              const pt = preview.points[i];
              const fade = 1 - i / (dotCount + 2);
              ctx.fillStyle = `rgba(254, 240, 138, ${(fade * 0.85).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, 2.8 + fade * 1.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Cupid bow & archer
          drawCupidBowAndArcher(
            ctx,
            arrowInFlight && fl ? fl.shot.aimAngleDeg : aimRef.current.angle,
            arrowInFlight ? 0.1 : aimRef.current.power,
            activeP?.color ?? '#FB7185',
            !arrowInFlight && curState.phase === 'playing'
          );

          // Active flying OR stuck arrow
          if (fl) {
            if (!fl.landed) {
              // Interpolate arrow position along trajectory samples
              const pts = fl.traj.points;
              let idx = pts.length - 1;
              for (let i = 0; i < pts.length; i++) {
                if (pts[i].t >= fl.elapsedSec) {
                  idx = i;
                  break;
                }
              }
              const p1 = pts[idx];
              const p0 = pts[Math.max(0, idx - 1)];
              const span = Math.max(0.0001, p1.t - p0.t);
              const f = idx === 0 ? 0 : Math.min(1, Math.max(0, (fl.elapsedSec - p0.t) / span));
              const ax = p0.x + (p1.x - p0.x) * f;
              const ay = p0.y + (p1.y - p0.y) * f;
              const ang = p0.angleRad + (p1.angleRad - p0.angleRad) * f;

              // Faint glowing golden flight ribbon behind arrow
              ctx.strokeStyle = 'rgba(254, 240, 138, 0.42)';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              const trailStart = Math.max(0, idx - 12);
              for (let i = trailStart; i <= idx; i++) {
                if (i === trailStart) ctx.moveTo(pts[i].x, pts[i].y);
                else ctx.lineTo(pts[i].x, pts[i].y);
              }
              ctx.lineTo(ax, ay);
              ctx.stroke();

              drawFlyingArrow(ctx, ax, ay, ang, fl.color, 0);
            } else {
              // Stuck arrow with crisp damped feather wobble!
              const wobble =
                fl.wobbleSec > 0 ? Math.sin(fl.wobbleSec * 42) * fl.wobbleSec * 0.22 : 0;
              drawFlyingArrow(
                ctx,
                fl.traj.landX,
                fl.traj.landY,
                fl.traj.landAngleRad,
                fl.color,
                wobble
              );
            }
          }

          // Impact starburst sparks
          for (const sp of sparksRef.current) {
            const ratio = Math.max(0, sp.life / sp.maxLife);
            ctx.save();
            ctx.globalAlpha = ratio;
            ctx.fillStyle = sp.color;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.size * (0.4 + ratio * 0.6), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Zoomed inset Olympic target face showing all landed pins
          drawZoomedTargetInset(ctx, curState);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [triggerCallout]);

  // Slingshot Drag-and-Release Aiming directly on Canvas!
  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isMyTurn || isFlying) return;
    e.preventDefault();
    dragStartRef.current = { x: e.clientX, y: e.clientY, dragged: false };
    setIsDraggingBow(true);
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const start = dragStartRef.current;
    if (!start || !isMyTurn || isFlying) return;
    // Pull backward (left & down) to aim forward & upward!
    const pullX = start.x - e.clientX;
    const pullY = e.clientY - start.y;
    const dist = Math.hypot(pullX, pullY);
    if (dist >= 14) {
      start.dragged = true;
      const rawDeg = (Math.atan2(pullY, Math.max(24, pullX)) * 180) / Math.PI;
      const clampedDeg = Math.max(
        ARCHERY_MIN_ANGLE,
        Math.min(ARCHERY_MAX_ANGLE, Math.round(rawDeg * 10) / 10)
      );
      const clampedPow = Math.max(
        ARCHERY_MIN_POWER,
        Math.min(ARCHERY_MAX_POWER, Math.round((0.35 + (dist / 170) * 0.65) * 100) / 100)
      );
      setAimAngleDeg(clampedDeg);
      setDrawPower(clampedPow);
    }
  };

  const handleCanvasPointerUp = () => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setIsDraggingBow(false);
    if (start?.dragged && isMyTurn && !isFlying) {
      void handleFireArrow();
    }
  };

  const handleCopyInvite = async () => {
    try {
      const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  };

  const handleChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const p1 = state.players[0];
  const p2 = state.players[1];
  const p1Avatar = getAvatarById(p1?.avatarId ?? 'bear');
  const p2Avatar = getAvatarById(p2?.avatarId ?? 'cat');
  const winnerPlayer = state.winnerId ? getArcheryDuelPlayer(state, state.winnerId) : null;

  const windLabel =
    state.windX > 0.2
      ? `🍃 Gió thuận +${state.windX.toFixed(1)}`
      : state.windX < -0.2
        ? `💨 Gió ngược ${state.windX.toFixed(1)}`
        : '✨ Lặng gió 0.0';

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={state.phase === 'game_over' && state.winnerId === myPlayerId}
      leftSlot={
        <>
          {isHost ? (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              title="Quay lại sảnh phòng"
              aria-label="Quay lại sảnh phòng"
              className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-[11px] font-bold text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sảnh</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onLeave}
              title="Thoát phòng"
              aria-label="Thoát phòng"
              className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-rose-500/30 px-2 py-1 text-[11px] font-bold text-white transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Thoát</span>
            </button>
          )}
          <span className="text-[11px] sm:text-xs font-extrabold tracking-tight text-amber-200 truncate">
            🏹 Bắn Cung #{snapshot.roomCode}
          </span>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Sao chép link mời"
              aria-label="Sao chép link mời"
              className="hidden md:flex items-center gap-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-300/35 px-2 py-0.5 text-[10px] font-bold text-amber-100"
            >
              {copiedInvite ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              {copiedInvite ? 'Đã chép' : 'Mời'}
            </button>
          )}
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-slate-900/85 border border-white/15 px-2.5 py-0.5 text-[11px] font-extrabold">
          <span className="text-rose-300 truncate max-w-[66px] sm:max-w-[96px]">
            {p1Avatar.emoji} {p1?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-rose-500/30 text-amber-200 tabular-nums leading-none">
            {p1?.score ?? 0}
          </span>
          <span className="text-slate-400">–</span>
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/30 text-cyan-200 tabular-nums leading-none">
            {p2?.score ?? 0}
          </span>
          <span className="text-cyan-300 truncate max-w-[66px] sm:max-w-[96px]">
            {p2Avatar.emoji} {p2?.name}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => {
              setShowDrawer(true);
              setDrawerTab('chat');
              setUnreadChat(0);
            }}
            title="Mở trò chuyện & nhật ký"
            aria-label="Mở trò chuyện & nhật ký"
            className="relative flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] rounded-full bg-rose-500 text-[9px] font-black flex items-center justify-center px-0.5">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật chơi Bắn Cung Tình Yêu"
            aria-label="Luật chơi Bắn Cung Tình Yêu"
            className="flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            title="Toàn màn hình"
            aria-label="Toàn màn hình"
            className="hidden sm:flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      {/* Main Zero-Scroll Landscape Archery Range + Aim Controls */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Sunset Archery Range Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className="relative rounded-2xl overflow-hidden border border-amber-300/45 bg-[#1E1B4B] shadow-2xl"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={`block w-full h-full touch-none select-none ${
                isMyTurn && !isFlying ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
              }`}
              aria-label="Trường Bắn Cung Tình Yêu 60fps"
            />

            {/* Top-left subtle drag hint pill */}
            {state.phase === 'playing' && isMyTurn && !isFlying && (
              <div className="pointer-events-none absolute top-2 left-2 rounded-full bg-slate-950/75 border border-amber-300/40 px-2.5 py-0.5 text-[10px] font-bold text-amber-100">
                {isDraggingBow
                  ? `🎯 Góc ${aimAngleDeg.toFixed(0)}° · Lực ${Math.round(drawPower * 100)}% (Thả để bắn!)`
                  : '👆 Kéo ngược trên màn hình hoặc chỉnh thanh phải'}
              </div>
            )}

            {/* Dramatic 1.4s Hit / Bullseye Callout Ribbon */}
            {calloutRibbon && (
              <div
                key={calloutRibbon.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-5 py-2 text-center font-black text-sm sm:text-lg shadow-2xl whitespace-nowrap anim-tile-pop ${
                  calloutRibbon.tone === 'gold'
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-slate-950'
                    : calloutRibbon.tone === 'rose'
                      ? 'bg-gradient-to-r from-rose-600 via-pink-500 to-amber-400 text-white'
                      : calloutRibbon.tone === 'cyan'
                        ? 'bg-gradient-to-r from-sky-500 to-cyan-400 text-slate-950'
                        : 'bg-slate-800 text-slate-100'
                }`}
              >
                {calloutRibbon.text}
              </div>
            )}

            {/* Floating Emoji Reactions */}
            {floatingReactions.length > 0 && (
              <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center gap-2 z-20">
                {floatingReactions.map((r) => (
                  <span key={r.id} className="text-2xl sm:text-3xl animate-bounce drop-shadow">
                    {r.emoji}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT TACTICAL CONTROLS: Wind Banner + 5-Arrow Scoreboard + Sliders + Fire CTA */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[186px] sm:w-[224px] lg:w-[260px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Live Wind Banner */}
          <div
            className={`shrink-0 rounded-xl border px-2.5 py-1.5 flex items-center justify-between text-[11px] font-black ${
              state.windX > 0.2
                ? 'bg-emerald-500/20 border-emerald-300/50 text-emerald-100'
                : state.windX < -0.2
                  ? 'bg-rose-500/25 border-rose-300/50 text-rose-100'
                  : 'bg-amber-500/20 border-amber-300/50 text-amber-100'
            }`}
          >
            <span>{windLabel}</span>
            <span className="text-xs font-black">
              {state.windX > 0.2 ? '→→' : state.windX < -0.2 ? '←←' : '•'}
            </span>
          </div>

          {/* Compact 2-Player 5-Arrow Scoreboard */}
          <div className="shrink-0 rounded-xl bg-slate-900/85 border border-white/15 p-1.5 space-y-1.5">
            {[p1, p2].filter(Boolean).map((player) => {
              const av = getAvatarById(player.avatarId);
              const active = state.phase === 'playing' && currentPlayer.id === player.id;
              return (
                <div
                  key={player.id}
                  className={`rounded-lg px-2 py-1 border ${
                    active
                      ? 'bg-white/12 border-amber-300/70'
                      : 'bg-slate-950/60 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-extrabold">
                    <span className="truncate text-white">
                      {av.emoji} {player.name}
                    </span>
                    <span className="text-amber-300 tabular-nums shrink-0">{player.score}đ</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1">
                    {Array.from({ length: state.arrowsPerPlayer }, (_, idx) => {
                      const s = player.shots[idx];
                      return (
                        <span
                          key={idx}
                          className={`flex-1 h-4 rounded text-[9px] font-black flex items-center justify-center tabular-nums ${
                            !s
                              ? 'bg-slate-800 text-slate-500'
                              : s.points === 10
                                ? 'bg-amber-400 text-slate-950'
                                : s.points >= 7
                                  ? 'bg-rose-500 text-white'
                                  : s.points > 0
                                    ? 'bg-sky-500 text-slate-950'
                                    : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {s ? s.points : '·'}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Angle & Power Sliders + Big Hero Fire Button */}
          <div className="flex-1 min-h-0 rounded-xl bg-slate-900/85 border border-white/15 p-2 flex flex-col justify-center gap-1.5">
            <label className="flex flex-col gap-0.5 text-[10px] font-bold text-slate-200">
              <div className="flex items-center justify-between">
                <span>Góc bắn</span>
                <span className="text-amber-300 font-black tabular-nums">
                  {aimAngleDeg.toFixed(0)}°
                </span>
              </div>
              <input
                type="range"
                min={ARCHERY_MIN_ANGLE}
                max={ARCHERY_MAX_ANGLE}
                step={0.5}
                value={aimAngleDeg}
                disabled={!isMyTurn || isFlying}
                onChange={(e) => setAimAngleDeg(Number(e.target.value))}
                className="w-full accent-rose-400 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-0.5 text-[10px] font-bold text-slate-200">
              <div className="flex items-center justify-between">
                <span>Lực kéo cung</span>
                <span className="text-cyan-300 font-black tabular-nums">
                  {Math.round(drawPower * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={Math.round(ARCHERY_MIN_POWER * 100)}
                max={Math.round(ARCHERY_MAX_POWER * 100)}
                step={1}
                value={Math.round(drawPower * 100)}
                disabled={!isMyTurn || isFlying}
                onChange={(e) => setDrawPower(Number(e.target.value) / 100)}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </label>

            <button
              type="button"
              disabled={!isMyTurn || isFlying}
              onClick={() => void handleFireArrow()}
              className="mt-0.5 w-full py-2 rounded-xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 hover:brightness-110 active:scale-95 disabled:opacity-45 text-white font-black text-xs sm:text-sm shadow-lg transition-transform cursor-pointer"
            >
              {state.phase === 'game_over'
                ? '🏆 Đã Kết Thúc'
                : isFlying
                  ? '🏹 Đang bay...'
                  : currentPlayer.isBot
                    ? `🤖 ${currentPlayer.name} ngắm bắn...`
                    : isMyTurn
                      ? '🏹 Bắn Tên!'
                      : `⏳ Chờ ${currentPlayer.name}...`}
            </button>
          </div>

          {/* Quick Emoji Reactions */}
          <div className="shrink-0 rounded-xl bg-slate-900/80 border border-white/10 p-1 grid grid-cols-4 gap-1">
            {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="h-6 sm:h-7 rounded-md hover:bg-white/15 active:scale-90 text-xs sm:text-sm flex items-center justify-center transition-transform"
                title={`Thả cảm xúc ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </section>

        {/* GAME OVER OVERLAY (centered, clear of bottom-right Dare Wheel) */}
        {state.phase === 'game_over' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3">
            <div className="w-full max-w-[360px] rounded-2xl bg-slate-900 border border-amber-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayerId
                  ? 'Bạn Vô Địch Bắn Cung!'
                  : `${winnerPlayer?.name ?? 'Cung thủ'} Chiến Thắng!`}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>

              <div className="my-3 grid grid-cols-2 gap-2 text-xs">
                {[p1, p2].filter(Boolean).map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl bg-slate-950/85 border border-white/15 p-2"
                  >
                    <div className="font-bold text-amber-200 truncate">{p.name}</div>
                    <div className="text-lg font-black text-white tabular-nums">{p.score}đ</div>
                    <div className="text-[10px] text-slate-400">🎯 {p.bullseyes} hồng tâm</div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onAction({ type: 'REMATCH', playerId: actingPlayerId })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:brightness-110 text-white font-black text-sm flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  Đấu Lại!
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => void onBackToLobby()}
                    className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm"
                  >
                    Sảnh
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RULES MODAL */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-400/35 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-amber-200">
                🏹 Luật Chơi Bắn Cung Tình Yêu 60fps
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi"
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
              <li>
                <strong className="text-amber-300">1. Đấu {state.arrowsPerPlayer} Mũi Tên:</strong>{' '}
                Hai cung thủ luân phiên bắn {state.arrowsPerPlayer} mũi tên tình yêu. Ai có tổng
                điểm cao hơn (ưu tiên số Hồng Tâm 🎯 nếu hòa) sẽ vô địch!
              </li>
              <li>
                <strong className="text-rose-300">2. Chấm Điểm Vòng Olympic:</strong> Bắn trúng tâm
                vàng ghi ngay <strong>10 điểm Hồng Tâm</strong>, các vòng ngoài từ 9 → 1 điểm.
              </li>
              <li>
                <strong className="text-emerald-300">3. Đọc Gió Đổi Mỗi Lượt:</strong> Quan sát cánh
                hoa bay &amp; bảng gió! <strong>Gió thuận (+)</strong> đẩy tên bay cao xa hơn;{' '}
                <strong>Gió ngược (−)</strong> làm tên rơi sớm hơn — hãy nâng góc hoặc tăng lực!
              </li>
              <li>
                <strong className="text-cyan-300">4. Điều Khiển Mượt:</strong> Kéo ngược trực tiếp
                trên màn hình rồi thả tay để bắn, HOẶC chỉnh thanh Góc/Lực bên phải và bấm{' '}
                <strong>🏹 Bắn Tên!</strong> (hoặc phím <strong>Space</strong>).
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* CHAT & LOGS SLIDE-OVER DRAWER */}
      {showDrawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/70"
          onClick={() => setShowDrawer(false)}
        >
          <div
            className="w-full max-w-xs h-full bg-slate-900 border-l border-white/15 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerTab('chat');
                    setUnreadChat(0);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${
                    drawerTab === 'chat'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/10 text-slate-200'
                  }`}
                >
                  <MessageCircleHeart className="w-3.5 h-3.5" />
                  Chat
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('logs')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${
                    drawerTab === 'logs'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/10 text-slate-200'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  Nhật ký
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowDrawer(false)}
                aria-label="Đóng bảng trò chuyện"
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawerTab === 'chat' ? (
              <>
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {snapshot.chat.length === 0 ? (
                    <div className="text-center text-xs text-slate-400 mt-8">
                      Chưa có tin nhắn nào. Cổ vũ người thương bắn hồng tâm nhé!
                    </div>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div
                        key={msg.id}
                        className="rounded-xl bg-slate-800/80 border border-white/10 px-2.5 py-1.5 text-xs"
                      >
                        <div className="font-bold text-amber-300 text-[10px]">{msg.senderName}</div>
                        <div className="text-slate-100 break-words">{msg.text}</div>
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={handleChatSubmit}
                  className="p-2.5 border-t border-white/10 flex gap-1.5"
                >
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn tin..."
                    maxLength={140}
                    className="flex-1 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    aria-label="Gửi tin nhắn"
                    className="px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center justify-center"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                {state.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-lg bg-slate-800/70 border border-white/10 px-2.5 py-1.5 text-xs text-slate-200 flex items-start gap-1.5"
                  >
                    <span>{entry.emoji}</span>
                    <span>{entry.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
