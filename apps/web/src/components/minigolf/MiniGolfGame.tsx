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
  GOLF_ARENA_H,
  GOLF_ARENA_W,
  GOLF_BALL_RADIUS,
  GOLF_COURSES,
  GOLF_CUP_RADIUS,
  GOLF_MARGIN,
  GOLF_MAX_SHOT_SPEED,
  GOLF_MIN_SHOT_SPEED,
  computeMiniGolfBotShot,
  computeMiniGolfSuggestedShot,
  createGolfHoleFrame,
  getGolfHoleSpec,
  getMiniGolfPlayer,
  getMovingGateRect,
  shootGolfBall,
  stepGolfHoleFrame,
  type GolfCalloutTone,
  type GolfHoleFrame,
  type GolfHoleSpec,
  type GolfPoint,
  type MiniGolfAction,
  type MiniGolfBotDifficulty,
  type MiniGolfState,
} from '../../../../../packages/shared/src/games/minigolf/index';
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

export interface MiniGolfGameProps {
  snapshot: RoomSnapshot;
  state: MiniGolfState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MiniGolfAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface HoleBgCache {
  canvas: HTMLCanvasElement;
  holeIndex: number;
  width: number;
  height: number;
}

interface GolfSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface GolfPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface DragAimState {
  active: boolean;
  pointerId: number;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

interface CalloutRibbonState {
  key: number;
  text: string;
  tone: GolfCalloutTone;
}

interface LiveGolfHud {
  holeIndex: number;
  strokes: number;
  moving: boolean;
  holeFinished: boolean;
  courseFinished: boolean;
  myHoleStrokes: (number | null)[];
  oppHoleStrokes: (number | null)[];
  myTotal: number;
  oppTotal: number;
  myRelPar: number;
  oppRelPar: number;
}

const DIFFICULTY_LABELS: Record<MiniGolfBotDifficulty, string> = {
  easy: 'Dễ',
  normal: 'Vừa',
  hard: 'Khó',
};

const DRAG_MAX_PULL_PX = 158;
const DRAG_CANCEL_PX = 10;

function formatRelPar(rel: number, playedCount: number): string {
  if (playedCount === 0) return 'E';
  if (rel === 0) return 'E';
  return rel < 0 ? `${rel}` : `+${rel}`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function buildStaticHoleCanvas(
  hole: GolfHoleSpec,
  width: number,
  height: number
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / GOLF_ARENA_W;
  const sy = height / GOLF_ARENA_H;
  ctx.save();
  ctx.scale(sx, sy);

  // 1. Rich mahogany-oak resort perimeter rail frame
  const railGrad = ctx.createLinearGradient(0, 0, GOLF_ARENA_W, GOLF_ARENA_H);
  railGrad.addColorStop(0, '#78350F');
  railGrad.addColorStop(0.5, '#92400E');
  railGrad.addColorStop(1, '#5C260A');
  ctx.fillStyle = railGrad;
  ctx.fillRect(0, 0, GOLF_ARENA_W, GOLF_ARENA_H);

  // Outer warm wood highlight trim
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, GOLF_ARENA_W - 8, GOLF_ARENA_H - 8);

  // 4 brass corner screws
  const corners: readonly [number, number][] = [
    [13, 13],
    [GOLF_ARENA_W - 13, 13],
    [13, GOLF_ARENA_H - 13],
    [GOLF_ARENA_W - 13, GOLF_ARENA_H - 13],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(cx - 1.2, cy - 1.2, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Playable striped emerald mowed turf
  const innerX = GOLF_MARGIN;
  const innerY = GOLF_MARGIN;
  const innerW = GOLF_ARENA_W - GOLF_MARGIN * 2;
  const innerH = GOLF_ARENA_H - GOLF_MARGIN * 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(innerX, innerY, innerW, innerH);
  ctx.clip();

  const stripeW = 34;
  for (let x = innerX; x < innerX + innerW; x += stripeW) {
    const idx = Math.floor((x - innerX) / stripeW);
    ctx.fillStyle = idx % 2 === 0 ? '#10B981' : '#059669';
    ctx.fillRect(x, innerY, stripeW + 1, innerH);
  }

  // Subtle sunlit radial sheen over turf center
  const sun = ctx.createRadialGradient(
    GOLF_ARENA_W * 0.45,
    GOLF_ARENA_H * 0.35,
    20,
    GOLF_ARENA_W * 0.5,
    GOLF_ARENA_H * 0.5,
    380
  );
  sun.addColorStop(0, 'rgba(254, 249, 195, 0.14)');
  sun.addColorStop(0.65, 'rgba(16, 185, 129, 0.02)');
  sun.addColorStop(1, 'rgba(6, 78, 59, 0.24)');
  ctx.fillStyle = sun;
  ctx.fillRect(innerX, innerY, innerW, innerH);

  // 3. Golden sunset sand traps
  for (const trap of hole.sandTraps) {
    // Lip border
    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.ellipse(trap.x, trap.y + 2, trap.rx + 4, trap.ry + 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outer cream sand rim
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.ellipse(trap.x, trap.y, trap.rx + 1.5, trap.ry + 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner warm golden sand
    const sandGrad = ctx.createRadialGradient(
      trap.x - trap.rx * 0.2,
      trap.y - trap.ry * 0.2,
      4,
      trap.x,
      trap.y,
      Math.max(trap.rx, trap.ry)
    );
    sandGrad.addColorStop(0, '#FDE68A');
    sandGrad.addColorStop(1, '#F59E0B');
    ctx.fillStyle = sandGrad;
    ctx.beginPath();
    ctx.ellipse(trap.x, trap.y, trap.rx - 2, trap.ry - 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sand ripples
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.24)';
    ctx.lineWidth = 1.5;
    for (let r = -1; r <= 1; r++) {
      ctx.beginPath();
      ctx.moveTo(trap.x - trap.rx * 0.52, trap.y + r * 11);
      ctx.quadraticCurveTo(trap.x, trap.y + r * 11 - 5, trap.x + trap.rx * 0.52, trap.y + r * 11);
      ctx.stroke();
    }
  }

  // 4. Rainbow/Cyan Turbo Boost Pads with directional chevrons
  for (const pad of hole.boostPads) {
    const padGrad = ctx.createLinearGradient(pad.x, pad.y, pad.x + pad.w, pad.y + pad.h);
    padGrad.addColorStop(0, '#0284C7');
    padGrad.addColorStop(0.5, '#06B6D4');
    padGrad.addColorStop(1, '#10B981');
    ctx.fillStyle = padGrad;
    drawRoundedRectPath(ctx, pad.x, pad.y, pad.w, pad.h, 10);
    ctx.fill();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.2;
    drawRoundedRectPath(ctx, pad.x + 1.5, pad.y + 1.5, pad.w - 3, pad.h - 3, 9);
    ctx.stroke();

    // Directional speed chevrons
    const angle = Math.atan2(pad.vy, pad.vx);
    const padCx = pad.x + pad.w * 0.5;
    const padCy = pad.y + pad.h * 0.5;
    ctx.save();
    ctx.translate(padCx, padCy);
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(254, 249, 195, 0.92)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const chevCount = Math.max(3, Math.floor(pad.w / 38));
    const span = (chevCount - 1) * 26;
    for (let i = 0; i < chevCount; i++) {
      const cx = -span * 0.5 + i * 26;
      ctx.beginPath();
      ctx.moveTo(cx - 7, -12);
      ctx.lineTo(cx + 6, 0);
      ctx.lineTo(cx - 7, 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Moving Gate recessed track rails (static guide grooves)
  for (const gate of hole.movingGates) {
    ctx.fillStyle = 'rgba(6, 78, 59, 0.55)';
    if (gate.axis === 'y') {
      const top = gate.y - gate.range;
      const trackH = gate.h + gate.range * 2;
      drawRoundedRectPath(ctx, gate.x + gate.w * 0.5 - 4, top, 8, trackH, 4);
      ctx.fill();
    } else {
      const left = gate.x - gate.range;
      const trackW = gate.w + gate.range * 2;
      drawRoundedRectPath(ctx, left, gate.y + gate.h * 0.5 - 4, trackW, 8, 4);
      ctx.fill();
    }
  }

  // 6. Tee Mat Box
  ctx.fillStyle = 'rgba(6, 78, 59, 0.42)';
  drawRoundedRectPath(ctx, hole.tee.x - 20, hole.tee.y - 16, 40, 32, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Two crisp white tee pegs
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.arc(hole.tee.x - 12, hole.tee.y - 9, 2.2, 0, Math.PI * 2);
  ctx.arc(hole.tee.x - 12, hole.tee.y + 9, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // 7. Sunken Golf Cup
  ctx.fillStyle = '#064E3B';
  ctx.beginPath();
  ctx.arc(hole.cup.x, hole.cup.y, GOLF_CUP_RADIUS + 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.arc(hole.cup.x, hole.cup.y, GOLF_CUP_RADIUS + 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.arc(hole.cup.x, hole.cup.y, GOLF_CUP_RADIUS - 2, 0, Math.PI * 2);
  ctx.fill();

  // Subtle cup depth crescent
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(hole.cup.x + 1.5, hole.cup.y + 1.8, GOLF_CUP_RADIUS - 4.5, 0, Math.PI * 2);
  ctx.fill();

  // 8. Static Obstacles (Oak Wood & Resort Stone)
  for (const obs of hole.obstacles) {
    // Ground contact edge shade
    ctx.fillStyle = 'rgba(6, 78, 59, 0.36)';
    drawRoundedRectPath(ctx, obs.x + 3, obs.y + 4, obs.w, obs.h, 5);
    ctx.fill();

    if (obs.kind === 'stone') {
      const stGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y + obs.h);
      stGrad.addColorStop(0, '#94A3B8');
      stGrad.addColorStop(1, '#475569');
      ctx.fillStyle = stGrad;
      drawRoundedRectPath(ctx, obs.x, obs.y, obs.w, obs.h, 5);
      ctx.fill();

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, obs.x + 1, obs.y + 1, obs.w - 2, obs.h - 2, 4);
      ctx.stroke();

      // Inner diamond/bevel detail
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 1.5;
      drawRoundedRectPath(ctx, obs.x + 5, obs.y + 5, Math.max(2, obs.w - 10), Math.max(2, obs.h - 10), 2);
      ctx.stroke();
    } else {
      const wdGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y + obs.h);
      wdGrad.addColorStop(0, '#B45309');
      wdGrad.addColorStop(1, '#78350F');
      ctx.fillStyle = wdGrad;
      drawRoundedRectPath(ctx, obs.x, obs.y, obs.w, obs.h, 5);
      ctx.fill();

      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, obs.x + 1, obs.y + 1, obs.w - 2, obs.h - 2, 4);
      ctx.stroke();
    }
  }

  // Crisp inner rail lip border around playable turf
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 3;
  ctx.strokeRect(innerX, innerY, innerW, innerH);

  ctx.restore();
  ctx.restore();
  return off;
}

/**
 * Computes a fast 1-bounce raycast preview against outer rails for intuitive slingshot aiming.
 */
function buildAimPreviewPoints(
  startX: number,
  startY: number,
  dirX: number,
  dirY: number,
  maxLen: number
): GolfPoint[] {
  const minX = GOLF_MARGIN + GOLF_BALL_RADIUS;
  const maxX = GOLF_ARENA_W - GOLF_MARGIN - GOLF_BALL_RADIUS;
  const minY = GOLF_MARGIN + GOLF_BALL_RADIUS;
  const maxY = GOLF_ARENA_H - GOLF_MARGIN - GOLF_BALL_RADIUS;

  const pts: GolfPoint[] = [{ x: startX, y: startY }];
  let cx = startX;
  let cy = startY;
  let dx = dirX;
  let dy = dirY;
  let rem = maxLen;

  for (let bounce = 0; bounce < 2 && rem > 4; bounce++) {
    let bestT = rem;
    let hitVert = false;
    let hitHoriz = false;

    if (dx > 0.0001) {
      const t = (maxX - cx) / dx;
      if (t > 0.5 && t < bestT) {
        bestT = t;
        hitVert = true;
        hitHoriz = false;
      }
    } else if (dx < -0.0001) {
      const t = (minX - cx) / dx;
      if (t > 0.5 && t < bestT) {
        bestT = t;
        hitVert = true;
        hitHoriz = false;
      }
    }

    if (dy > 0.0001) {
      const t = (maxY - cy) / dy;
      if (t > 0.5 && t < bestT) {
        bestT = t;
        hitHoriz = true;
        hitVert = false;
      }
    } else if (dy < -0.0001) {
      const t = (minY - cy) / dy;
      if (t > 0.5 && t < bestT) {
        bestT = t;
        hitHoriz = true;
        hitVert = false;
      }
    }

    cx += dx * bestT;
    cy += dy * bestT;
    pts.push({ x: cx, y: cy });
    rem -= bestT;

    if (hitVert) dx = -dx;
    else if (hitHoriz) dy = -dy;
    else break;
  }

  return pts;
}

function drawHoleFlag(
  ctx: CanvasRenderingContext2D,
  cupX: number,
  cupY: number,
  ballX: number,
  ballY: number,
  nowSec: number
): void {
  const distToBall = Math.hypot(ballX - cupX, ballY - cupY);
  const alpha = distToBall < 36 ? 0.32 : 1;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Pole base pin
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cupX, cupY);
  ctx.lineTo(cupX, cupY - 42);
  ctx.stroke();

  // Golden pole finial
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(cupX, cupY - 43, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Waving crimson pennant flag
  const wave1 = Math.sin(nowSec * 6.5) * 3.2;
  const wave2 = Math.cos(nowSec * 6.5) * 2.5;
  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.moveTo(cupX + 1, cupY - 41);
  ctx.quadraticCurveTo(cupX + 14, cupY - 40 + wave1, cupX + 26, cupY - 34 + wave2);
  ctx.quadraticCurveTo(cupX + 13, cupY - 27 + wave1 * 0.6, cupX + 1, cupY - 25);
  ctx.closePath();
  ctx.fill();

  // Crisp bright highlight edge on pennant
  ctx.fillStyle = '#FDA4AF';
  ctx.beginPath();
  ctx.moveTo(cupX + 2, cupY - 40);
  ctx.quadraticCurveTo(cupX + 12, cupY - 39 + wave1, cupX + 21, cupY - 35 + wave2);
  ctx.lineTo(cupX + 2, cupY - 35);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawGolfBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  readyPulse: boolean,
  nowSec: number
): void {
  // Subtle pulsing ready ring when stationary
  if (readyPulse) {
    const r = GOLF_BALL_RADIUS + 4 + Math.sin(nowSec * 5.2) * 2.2;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Offset ground contact ellipse
  ctx.fillStyle = 'rgba(6, 78, 59, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 3.2, GOLF_BALL_RADIUS * 0.96, GOLF_BALL_RADIUS * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pure white ball body
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x, y, GOLF_BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  // Lower silver 3D shading crescent
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.arc(x, y, GOLF_BALL_RADIUS, 0.25, Math.PI - 0.15);
  ctx.closePath();
  ctx.fill();

  // Crisp inner white core re-carve for clean spherical look
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.arc(x - 1.2, y - 1.4, GOLF_BALL_RADIUS * 0.78, 0, Math.PI * 2);
  ctx.fill();

  // Specular gleam
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x - 3, y - 3.2, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Crisp subtle rim
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, GOLF_BALL_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
}

function getStrokeCellColor(strokes: number | null, par: number): string {
  if (strokes === null) return 'text-slate-500';
  if (strokes === 1 || strokes <= par - 2) return 'text-amber-300 font-black';
  if (strokes === par - 1) return 'text-emerald-300 font-black';
  if (strokes === par) return 'text-sky-200 font-extrabold';
  return 'text-rose-300 font-bold';
}

export function MiniGolfGame({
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
}: MiniGolfGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<HoleBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 500,
    h: 324,
  });

  const totalHoles = state.totalHoles || state.settings.totalHoles;
  const maxStrokes = state.settings.maxStrokesPerHole;

  const myFrameRef = useRef<GolfHoleFrame>(createGolfHoleFrame(0, maxStrokes));
  const botFrameRef = useRef<GolfHoleFrame>(createGolfHoleFrame(0, maxStrokes));

  const myHoleStrokesRef = useRef<(number | null)[]>(Array.from({ length: totalHoles }, () => null));
  const botHoleStrokesRef = useRef<(number | null)[]>(Array.from({ length: totalHoles }, () => null));
  const myHoleReportedRef = useRef<boolean[]>(Array.from({ length: totalHoles }, () => false));
  const botHoleReportedRef = useRef<boolean[]>(Array.from({ length: totalHoles }, () => false));
  const myCourseDoneRef = useRef<boolean>(false);
  const botCourseDoneRef = useRef<boolean>(false);

  const nextHoleTimerRef = useRef<number | null>(null);
  const botThinkSecRef = useRef<number>(1.0);
  const roundKeyRef = useRef<string>('');

  const dragAimRef = useRef<DragAimState>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
  });

  const [showGuide, setShowGuide] = useState<boolean>(false);
  const showGuideRef = useRef<boolean>(false);
  showGuideRef.current = showGuide;

  const sparksRef = useRef<GolfSpark[]>([]);
  const popupsRef = useRef<GolfPopup[]>([]);

  const stateRef = useRef<MiniGolfState>(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [botDifficulty, setBotDifficulty] = useState<MiniGolfBotDifficulty>('normal');
  const botDifficultyRef = useRef<MiniGolfBotDifficulty>('normal');
  botDifficultyRef.current = botDifficulty;

  const [callout, setCallout] = useState<CalloutRibbonState | null>(null);
  const calloutTimerRef = useRef<number | null>(null);

  const triggerCallout = useCallback((text: string, tone: GolfCalloutTone) => {
    setCallout({ key: Date.now() + Math.random(), text, tone });
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    calloutTimerRef.current = window.setTimeout(() => {
      calloutTimerRef.current = null;
      setCallout(null);
    }, 1400);
  }, []);

  const myPlayer = useMemo(
    () => getMiniGolfPlayer(state, myPlayerId) ?? state.players[0],
    [state, myPlayerId]
  );
  const opponent = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1],
    [state.players, myPlayer?.id]
  );

  const isHost = snapshot.hostId === myPlayerId || mode === 'local';
  const opponentIsBot = Boolean(opponent?.isBot);
  const shouldDriveBot = opponentIsBot && isHost;

  const metaRef = useRef({
    myId: myPlayer?.id ?? myPlayerId,
    oppId: opponent?.id ?? 'p2',
    shouldDriveBot,
    totalHoles,
    maxStrokes,
  });
  metaRef.current = {
    myId: myPlayer?.id ?? myPlayerId,
    oppId: opponent?.id ?? 'p2',
    shouldDriveBot,
    totalHoles,
    maxStrokes,
  };

  const [hud, setHud] = useState<LiveGolfHud>({
    holeIndex: 0,
    strokes: 0,
    moving: false,
    holeFinished: false,
    courseFinished: false,
    myHoleStrokes: Array.from({ length: totalHoles }, () => null),
    oppHoleStrokes: Array.from({ length: totalHoles }, () => null),
    myTotal: 0,
    oppTotal: 0,
    myRelPar: 0,
    oppRelPar: 0,
  });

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

  const syncHudSnapshot = useCallback(() => {
    const f = myFrameRef.current;
    const oppState = stateRef.current.players.find((p) => p.id === metaRef.current.oppId);
    const myArr = [...myHoleStrokesRef.current];
    const oppArr = metaRef.current.shouldDriveBot
      ? [...botHoleStrokesRef.current]
      : [...(oppState?.holeStrokes ?? Array.from({ length: metaRef.current.totalHoles }, () => null))];

    let myTotal = 0;
    let myRelPar = 0;
    let oppTotal = 0;
    let oppRelPar = 0;
    for (let i = 0; i < metaRef.current.totalHoles; i++) {
      const hole = getGolfHoleSpec(i);
      const ms = myArr[i];
      if (typeof ms === 'number') {
        myTotal += ms;
        myRelPar += ms - hole.par;
      }
      const os = oppArr[i];
      if (typeof os === 'number') {
        oppTotal += os;
        oppRelPar += os - hole.par;
      }
    }

    setHud({
      holeIndex: f.holeIndex,
      strokes: f.strokes,
      moving: f.moving,
      holeFinished: f.finished,
      courseFinished: myCourseDoneRef.current,
      myHoleStrokes: myArr,
      oppHoleStrokes: oppArr,
      myTotal,
      oppTotal,
      myRelPar,
      oppRelPar,
    });
  }, []);

  const advanceToNextHole = useCallback(() => {
    if (nextHoleTimerRef.current !== null) {
      window.clearTimeout(nextHoleTimerRef.current);
      nextHoleTimerRef.current = null;
    }
    const nextIdx = myFrameRef.current.holeIndex + 1;
    if (nextIdx < metaRef.current.totalHoles) {
      myFrameRef.current = createGolfHoleFrame(nextIdx, metaRef.current.maxStrokes);
      dragAimRef.current.active = false;
      syncHudSnapshot();
    }
  }, [syncHudSnapshot]);

  // Reset course cleanly whenever a new round starts
  const roundKey = `${state.roundNumber}-${state.phase}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      if (nextHoleTimerRef.current !== null) {
        window.clearTimeout(nextHoleTimerRef.current);
        nextHoleTimerRef.current = null;
      }
      myFrameRef.current = createGolfHoleFrame(0, maxStrokes);
      botFrameRef.current = createGolfHoleFrame(0, maxStrokes);
      myHoleStrokesRef.current = Array.from({ length: totalHoles }, () => null);
      botHoleStrokesRef.current = Array.from({ length: totalHoles }, () => null);
      myHoleReportedRef.current = Array.from({ length: totalHoles }, () => false);
      botHoleReportedRef.current = Array.from({ length: totalHoles }, () => false);
      myCourseDoneRef.current = false;
      botCourseDoneRef.current = false;
      botThinkSecRef.current = 1.05;
      dragAimRef.current.active = false;
      sparksRef.current = [];
      popupsRef.current = [];
      setCallout(null);
      syncHudSnapshot();
      roundKeyRef.current = roundKey;
    } else if (state.phase !== 'playing') {
      roundKeyRef.current = roundKey;
    }
  }, [roundKey, state.phase, totalHoles, maxStrokes, syncHudSnapshot]);

  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
      if (nextHoleTimerRef.current !== null) window.clearTimeout(nextHoleTimerRef.current);
    };
  }, []);

  // Fit 680:440 golf course maximally inside stage without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = GOLF_ARENA_W / GOLF_ARENA_H;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(160, Math.floor(rect.width - 4));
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

  // Victory confetti on Game Over
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId === myPlayer?.id) {
      soundManager.playWin();
      confetti({
        particleCount: 92,
        spread: 76,
        origin: { y: 0.58 },
        colors: ['#10B981', '#FACC15', '#38BDF8', '#FB7185', '#A7F3D0'],
      });
    }
  }, [state.phase, state.winnerId, myPlayer?.id]);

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

  // Quick-fire 1-tap suggested shot helper (`🎯 Đánh Gợi Ý`)
  const handleQuickSuggestedShot = useCallback(() => {
    if (stateRef.current.phase !== 'playing') return;
    const f = myFrameRef.current;
    if (f.moving || f.finished || myCourseDoneRef.current) return;

    const shot = computeMiniGolfSuggestedShot(f);
    myFrameRef.current = shootGolfBall(f, shot.vx, shot.vy);
    soundManager.playStone();
    syncHudSnapshot();
  }, [syncHudSnapshot]);

  // Spacebar shortcut triggers quick suggested shot
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (myFrameRef.current.finished && !myCourseDoneRef.current) {
          advanceToNextHole();
        } else {
          handleQuickSuggestedShot();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [advanceToNextHole, handleQuickSuggestedShot]);

  // Unified 60fps Mini-Golf physics + Rival Bot + opaque Canvas 2D renderer
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;
    let lastSoundMs = 0;

    const spawnSparks = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        if (sparksRef.current.length >= 40) break;
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const spd = 55 + Math.random() * 125;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 2.8 + Math.random() * 3.2,
          color,
          life: 0.34 + Math.random() * 0.22,
          maxLife: 0.56,
        });
      }
    };

    const spawnPopup = (x: number, y: number, text: string, color: string) => {
      popupsRef.current.push({
        x: Math.max(60, Math.min(GOLF_ARENA_W - 60, x)),
        y: Math.max(34, y - 14),
        text,
        color,
        life: 0.9,
        maxLife: 0.9,
      });
    };

    const fastFinishRemainingBotHoles = () => {
      if (!metaRef.current.shouldDriveBot || botCourseDoneRef.current) return;
      const holeStrokes: number[] = [];
      for (let h = 0; h < metaRef.current.totalHoles; h++) {
        const existing = botHoleStrokesRef.current[h];
        if (typeof existing === 'number') {
          holeStrokes.push(existing);
          continue;
        }
        let sim = h === botFrameRef.current.holeIndex
          ? botFrameRef.current
          : createGolfHoleFrame(h, metaRef.current.maxStrokes);
        let guardShots = 0;
        while (!sim.finished && guardShots < metaRef.current.maxStrokes) {
          if (!sim.moving) {
            let wait = 0;
            let shot = computeMiniGolfBotShot(sim, botDifficultyRef.current);
            while (!shot && wait < 90) {
              sim = stepGolfHoleFrame(sim, 1 / 30);
              shot = computeMiniGolfBotShot(sim, botDifficultyRef.current);
              wait++;
            }
            if (!shot) {
              const fb = computeMiniGolfSuggestedShot(sim);
              shot = { vx: fb.vx, vy: fb.vy };
            }
            sim = shootGolfBall(sim, shot.vx, shot.vy);
            guardShots++;
          }
          let stepGuard = 0;
          while (sim.moving && stepGuard < 260) {
            sim = stepGolfHoleFrame(sim, 1 / 30);
            stepGuard++;
          }
        }
        const finalSt = Math.max(1, Math.min(metaRef.current.maxStrokes, sim.strokes || getGolfHoleSpec(h).par + 1));
        botHoleStrokesRef.current[h] = finalSt;
        botHoleReportedRef.current[h] = true;
        holeStrokes.push(finalSt);
      }
      botCourseDoneRef.current = true;
      void onActionRef.current({
        type: 'FINISH_COURSE',
        playerId: metaRef.current.oppId,
        holeStrokes,
      });
    };

    const renderArena = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const frame = myFrameRef.current;
      const hole = getGolfHoleSpec(frame.holeIndex);

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || GOLF_ARENA_W));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || GOLF_ARENA_H));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(
        1,
        Math.min(Math.floor(GOLF_ARENA_W * maxDpr), Math.floor(cssW * maxDpr))
      );
      const targetH = Math.max(
        1,
        Math.min(Math.floor(GOLF_ARENA_H * maxDpr), Math.floor(cssH * maxDpr))
      );

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        bgCacheRef.current = null;
      }

      if (
        !bgCacheRef.current ||
        bgCacheRef.current.holeIndex !== hole.index ||
        bgCacheRef.current.width !== targetW ||
        bgCacheRef.current.height !== targetH
      ) {
        bgCacheRef.current = {
          canvas: buildStaticHoleCanvas(hole, targetW, targetH),
          holeIndex: hole.index,
          width: targetW,
          height: targetH,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit cached striped emerald golf hole
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / GOLF_ARENA_W;
      const scaleY = targetH / GOLF_ARENA_H;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      // 1. Live Moving Windmill / Sentinel Gates
      for (const gate of hole.movingGates) {
        const gRect = getMovingGateRect(gate, frame.elapsedSec);
        ctx.fillStyle = 'rgba(6, 78, 59, 0.36)';
        drawRoundedRectPath(ctx, gRect.x + 3, gRect.y + 4, gRect.w, gRect.h, 5);
        ctx.fill();

        const gGrad = ctx.createLinearGradient(gRect.x, gRect.y, gRect.x + gRect.w, gRect.y + gRect.h);
        gGrad.addColorStop(0, '#F59E0B');
        gGrad.addColorStop(1, '#B45309');
        ctx.fillStyle = gGrad;
        drawRoundedRectPath(ctx, gRect.x, gRect.y, gRect.w, gRect.h, 5);
        ctx.fill();

        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 2;
        drawRoundedRectPath(ctx, gRect.x + 1, gRect.y + 1, gRect.w - 2, gRect.h - 2, 4);
        ctx.stroke();

        // Central brass pivot rivet
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(gRect.x + gRect.w * 0.5, gRect.y + gRect.h * 0.5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Dotted Ball Motion Trail
      if (frame.trail.length > 1) {
        for (let i = 0; i < frame.trail.length; i++) {
          const pt = frame.trail[i];
          const ratio = (i + 1) / frame.trail.length;
          ctx.fillStyle = `rgba(255, 255, 255, ${(ratio * 0.52).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.8 + ratio * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Optional On-Demand Aim Hint Guide (`💡 Đường ngắm`)
      if (showGuideRef.current && !frame.moving && !frame.finished && !dragAimRef.current.active) {
        const sug = computeMiniGolfSuggestedShot(frame, hole);
        ctx.save();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(frame.ballX, frame.ballY);
        ctx.lineTo(sug.targetX, sug.targetY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.beginPath();
        ctx.arc(sug.targetX, sug.targetY, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Interactive Drag-Back Slingshot Aim Preview & Power Meter
      if (dragAimRef.current.active && !frame.moving && !frame.finished) {
        const pullX = dragAimRef.current.startX - dragAimRef.current.curX;
        const pullY = dragAimRef.current.startY - dragAimRef.current.curY;
        const pullDist = Math.hypot(pullX, pullY);

        if (pullDist >= DRAG_CANCEL_PX) {
          const powerRatio = Math.min(1, pullDist / DRAG_MAX_PULL_PX);
          const dirX = pullX / pullDist;
          const dirY = pullY / pullDist;
          const meterColor =
            powerRatio < 0.45 ? '#34D399' : powerRatio < 0.78 ? '#FACC15' : '#FB7185';

          // 1-bounce forward dotted aim path
          const previewLen = 90 + powerRatio * 240;
          const pts = buildAimPreviewPoints(frame.ballX, frame.ballY, dirX, dirY, previewLen);
          ctx.save();
          ctx.strokeStyle = meterColor;
          ctx.lineWidth = 3;
          ctx.setLineDash([7, 7]);
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Aim tip dot
          const tip = pts[pts.length - 1];
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 4.2, 0, Math.PI * 2);
          ctx.fill();

          // Slingshot pull-back tension stem behind ball
          const stemLen = Math.min(68, pullDist * 0.48);
          const tailX = frame.ballX - dirX * stemLen;
          const tailY = frame.ballY - dirY * stemLen;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(frame.ballX, frame.ballY);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.fillStyle = meterColor;
          ctx.beginPath();
          ctx.arc(tailX, tailY, 5.5, 0, Math.PI * 2);
          ctx.fill();

          // Crisp floating Green->Rose Power Meter Pill near ball
          const barW = 64;
          const barH = 10;
          const barX = Math.max(GOLF_MARGIN + 8, Math.min(GOLF_ARENA_W - GOLF_MARGIN - barW - 8, frame.ballX - barW * 0.5));
          const barY = frame.ballY > 92 ? frame.ballY - 30 : frame.ballY + 20;

          ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
          drawRoundedRectPath(ctx, barX - 2, barY - 2, barW + 4, barH + 4, 5);
          ctx.fill();

          ctx.fillStyle = meterColor;
          drawRoundedRectPath(ctx, barX, barY, Math.max(4, barW * powerRatio), barH, 3.5);
          ctx.fill();

          ctx.font = '900 11px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = '#020617';
          ctx.fillText(`${Math.round(powerRatio * 100)}%`, barX + barW * 0.5 + 1, barY - 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(`${Math.round(powerRatio * 100)}%`, barX + barW * 0.5, barY - 3);
          ctx.restore();
        }
      }

      // 5. Golf Ball (hidden only once dropped into cup)
      if (!frame.sunk) {
        drawGolfBall(
          ctx,
          frame.ballX,
          frame.ballY,
          !frame.moving && !frame.finished && !dragAimRef.current.active,
          nowSec
        );
      }

      // 6. Fluttering Red Hole Flag
      drawHoleFlag(ctx, hole.cup.x, hole.cup.y, frame.ballX, frame.ballY, nowSec);

      // 7. Celebration / Bounce / Sand / Boost Sparks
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

      // 8. Floating Popups
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '900 19px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pop of popupsRef.current) {
          const ratio = Math.max(0, pop.life / pop.maxLife);
          ctx.globalAlpha = ratio;
          ctx.fillStyle = '#020617';
          ctx.fillText(pop.text, pop.x + 1.4, pop.y + 1.4);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, pop.y);
        }
        ctx.restore();
      }
    };

    const tick = (nowMs: number) => {
      const dtMs = Math.min(45, Math.max(1, nowMs - lastTs));
      lastTs = nowMs;
      const dtSec = dtMs / 1000;

      // Step FX
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.x += sp.vx * dtSec;
        sp.y += sp.vy * dtSec;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.life -= dtSec;
        if (sp.life <= 0) sparksRef.current.splice(i, 1);
      }
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 38 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      if (stateRef.current.phase === 'playing') {
        // 1. Step Player's Current Hole Physics
        const nextMy = stepGolfHoleFrame(myFrameRef.current, dtSec);
        myFrameRef.current = nextMy;

        for (const ev of nextMy.events) {
          if (ev.kind === 'bounce') {
            if (nowMs - lastSoundMs > 70) {
              soundManager.playStone();
              lastSoundMs = nowMs;
            }
            spawnSparks(ev.x, ev.y, '#FEF3C7', 5);
          } else if (ev.kind === 'boost') {
            if (nowMs - lastSoundMs > 180) {
              soundManager.playCoin();
              lastSoundMs = nowMs;
            }
            spawnSparks(ev.x, ev.y, '#38BDF8', 4);
          } else if (ev.kind === 'sand') {
            spawnSparks(ev.x, ev.y, '#FDE68A', 2);
          } else if (ev.kind === 'sink' || ev.kind === 'max_strokes') {
            const hIdx = nextMy.holeIndex;
            const label = ev.label ?? '⛳ HOÀN TẤT HỐ!';
            const tone = ev.tone ?? 'sky';

            if (ev.kind === 'sink') {
              if (nextMy.strokes <= getGolfHoleSpec(hIdx).par - 1) {
                soundManager.playBigHit();
                if (nextMy.strokes === 1) {
                  confetti({
                    particleCount: 70,
                    spread: 70,
                    origin: { y: 0.55 },
                    colors: ['#FACC15', '#34D399', '#FFFFFF', '#FB7185'],
                  });
                }
              } else {
                soundManager.playCorrect();
              }
              spawnSparks(ev.x, ev.y, '#FACC15', 18);
              spawnPopup(ev.x, ev.y, label, '#FEF08A');
            } else {
              soundManager.playAlert();
              spawnPopup(ev.x, ev.y, label, '#FDA4AF');
            }
            triggerCallout(label, tone);

            // Report completed hole to match state
            if (!myHoleReportedRef.current[hIdx]) {
              myHoleReportedRef.current[hIdx] = true;
              myHoleStrokesRef.current[hIdx] = nextMy.strokes;
              void onActionRef.current({
                type: 'REPORT_HOLE',
                playerId: metaRef.current.myId,
                holeIndex: hIdx,
                strokes: nextMy.strokes,
              });

              if (hIdx >= metaRef.current.totalHoles - 1) {
                myCourseDoneRef.current = true;
                fastFinishRemainingBotHoles();
              } else {
                if (nextHoleTimerRef.current !== null) {
                  window.clearTimeout(nextHoleTimerRef.current);
                }
                nextHoleTimerRef.current = window.setTimeout(() => {
                  nextHoleTimerRef.current = null;
                  advanceToNextHole();
                }, 1350);
              }
              syncHudSnapshot();
            }
          }
        }

        // 2. Step Live Rival Bot in Parallel (hole by hole!)
        if (metaRef.current.shouldDriveBot && !botCourseDoneRef.current) {
          let bf = stepGolfHoleFrame(botFrameRef.current, dtSec);
          if (!bf.moving && !bf.finished) {
            botThinkSecRef.current -= dtSec;
            if (botThinkSecRef.current <= 0) {
              const botShot = computeMiniGolfBotShot(bf, botDifficultyRef.current);
              if (botShot) {
                bf = shootGolfBall(bf, botShot.vx, botShot.vy);
                botThinkSecRef.current = 0.95;
              } else {
                // Waiting for moving gate window
                botThinkSecRef.current = 0.12;
              }
            }
          }
          botFrameRef.current = bf;

          if (bf.finished) {
            const bIdx = bf.holeIndex;
            if (!botHoleReportedRef.current[bIdx]) {
              botHoleReportedRef.current[bIdx] = true;
              botHoleStrokesRef.current[bIdx] = bf.strokes;
              void onActionRef.current({
                type: 'REPORT_HOLE',
                playerId: metaRef.current.oppId,
                holeIndex: bIdx,
                strokes: bf.strokes,
              });
            }
            if (bIdx + 1 < metaRef.current.totalHoles) {
              botFrameRef.current = createGolfHoleFrame(bIdx + 1, metaRef.current.maxStrokes);
              botThinkSecRef.current = 1.25;
            } else {
              botCourseDoneRef.current = true;
            }
          }
        }

        hudAccumMs += dtMs;
        if (hudAccumMs >= 160) {
          hudAccumMs = 0;
          syncHudSnapshot();
        }
      }

      renderArena(nowMs / 1000);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [advanceToNextHole, syncHudSnapshot, triggerCallout]);

  // Pointer -> Arena Coordinates
  const toArenaCoords = (clientX: number, clientY: number): GolfPoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * GOLF_ARENA_W,
      y: ((clientY - rect.top) / rect.height) * GOLF_ARENA_H,
    };
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (stateRef.current.phase !== 'playing') return;
    const f = myFrameRef.current;
    if (f.moving || f.finished || myCourseDoneRef.current) return;

    const pt = toArenaCoords(e.clientX, e.clientY);
    if (!pt) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }

    dragAimRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: pt.x,
      startY: pt.y,
      curX: pt.x,
      curY: pt.y,
    };
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragAimRef.current.active || dragAimRef.current.pointerId !== e.pointerId) return;
    const pt = toArenaCoords(e.clientX, e.clientY);
    if (!pt) return;
    dragAimRef.current.curX = pt.x;
    dragAimRef.current.curY = pt.y;
  };

  const releaseDragShot = (e: ReactPointerEvent<HTMLCanvasElement>, cancelOnly: boolean) => {
    if (!dragAimRef.current.active || dragAimRef.current.pointerId !== e.pointerId) return;
    const aim = dragAimRef.current;
    dragAimRef.current = { ...aim, active: false, pointerId: -1 };

    if (cancelOnly || stateRef.current.phase !== 'playing') return;
    const f = myFrameRef.current;
    if (f.moving || f.finished || myCourseDoneRef.current) return;

    const pullX = aim.startX - aim.curX;
    const pullY = aim.startY - aim.curY;
    const pullDist = Math.hypot(pullX, pullY);
    if (pullDist < DRAG_CANCEL_PX) return;

    const powerRatio = Math.min(1, pullDist / DRAG_MAX_PULL_PX);
    const speed =
      GOLF_MIN_SHOT_SPEED + powerRatio * (GOLF_MAX_SHOT_SPEED - GOLF_MIN_SHOT_SPEED);
    const vx = (pullX / pullDist) * speed;
    const vy = (pullY / pullDist) * speed;

    myFrameRef.current = shootGolfBall(f, vx, vy);
    soundManager.playStone();
    syncHudSnapshot();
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

  const currentHole = getGolfHoleSpec(hud.holeIndex);
  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'bear');
  const oppAvatar = getAvatarById(opponent?.avatarId ?? 'cat');
  const winnerPlayer = state.winnerId ? getMiniGolfPlayer(state, state.winnerId) : null;
  const myPlayedCount = hud.myHoleStrokes.filter((x) => typeof x === 'number').length;
  const oppPlayedCount = hud.oppHoleStrokes.filter((x) => typeof x === 'number').length;

  return (
    <GameChromeV3
      preset="casino_emerald"
      celebrate={state.phase === 'game_over' && state.winnerId === myPlayer?.id}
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
          <span className="text-[11px] sm:text-xs font-extrabold tracking-tight text-emerald-200 truncate">
            ⛳ <span className="hidden md:inline">Đánh Gôn Mini #{snapshot.roomCode}</span>
            <span className="md:hidden">Gôn Mini</span>
          </span>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Sao chép link mời"
              aria-label="Sao chép link mời"
              className="hidden md:flex items-center gap-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/40 px-2 py-0.5 text-[10px] font-bold text-emerald-100"
            >
              {copiedInvite ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              {copiedInvite ? 'Đã chép' : 'Mời'}
            </button>
          )}
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1 min-[740px]:gap-2 rounded-full bg-slate-900/85 border border-white/15 px-2 min-[740px]:px-2.5 py-0.5 text-[11px] font-extrabold">
          <span className="text-rose-200 truncate max-w-[52px] min-[740px]:max-w-[90px]">
            {myAvatar.emoji} {myPlayer?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/30 text-amber-200 tabular-nums leading-none">
            {hud.myTotal}
          </span>
          <span className="text-slate-400">–</span>
          <span className="px-1.5 py-0.5 rounded bg-sky-500/30 text-sky-200 tabular-nums leading-none">
            {hud.oppTotal}
          </span>
          <span className="text-sky-200 truncate max-w-[52px] min-[740px]:max-w-[90px]">
            {oppAvatar.emoji} {opponent?.name}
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
            title="Luật chơi Đánh Gôn Mini"
            aria-label="Luật chơi Đánh Gôn Mini"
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
      {/* Main Zero-Scroll Landscape Golf Course + 6-Hole Scorecard */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Emerald Mini-Golf Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className="relative rounded-2xl overflow-hidden border-2 border-amber-500/70 shadow-2xl bg-[#059669]"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={(e) => releaseDragShot(e, false)}
              onPointerCancel={(e) => releaseDragShot(e, true)}
              className="block w-full h-full touch-none select-none cursor-crosshair"
              aria-label={`Sân Đánh Gôn Mini Hố ${currentHole.index + 1}: ${currentHole.name}`}
            />

            {/* Compact Course Title Pill */}
            <div className="pointer-events-none absolute top-2 left-2 z-10 rounded-lg bg-slate-950/85 border border-emerald-400/40 px-2 py-0.5 text-[10px] sm:text-xs font-extrabold text-emerald-100 flex items-center gap-1.5">
              <span className="text-amber-300">
                Hố {currentHole.index + 1}/{totalHoles}
              </span>
              <span className="text-slate-400">·</span>
              <span className="truncate max-w-[140px] sm:max-w-[200px]">{currentHole.name}</span>
              <span className="rounded bg-emerald-500/30 px-1 text-[9px] sm:text-[10px] text-emerald-200">
                Par {currentHole.par}
              </span>
            </div>

            {/* Instant Next-Hole Skip Button during short celebration pause */}
            {state.phase === 'playing' && hud.holeFinished && !hud.courseFinished && (
              <button
                type="button"
                onClick={advanceToNextHole}
                className="absolute bottom-2.5 right-2.5 z-20 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-3 py-1.5 shadow-xl active:scale-95 transition-transform"
              >
                Hố Tiếp →
              </button>
            )}

            {/* 1.4s Dramatic Zero-Blur Hole Callout Ribbon */}
            {callout !== null && (
              <div
                key={callout.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-5 py-2 text-center font-black text-sm sm:text-lg text-white shadow-2xl whitespace-nowrap anim-tile-pop ${
                  callout.tone === 'gold'
                    ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500'
                    : callout.tone === 'emerald'
                    ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500'
                    : callout.tone === 'sky'
                    ? 'bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500'
                    : 'bg-gradient-to-r from-rose-500 via-pink-500 to-orange-500'
                }`}
              >
                {callout.text}
              </div>
            )}

            {/* Waiting for Partner Badge after completing all 6 holes in online PvP */}
            {state.phase === 'playing' && hud.courseFinished && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 p-3">
                <div className="rounded-2xl bg-slate-900 border border-emerald-400/50 px-4 py-3 text-center shadow-2xl">
                  <div className="text-sm sm:text-base font-black text-emerald-200">
                    ⛳ Đã chốt 6 hố: {hud.myTotal} gậy ({formatRelPar(hud.myRelPar, myPlayedCount)})!
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    Đang chờ {opponent?.name ?? 'đối thủ'} hoàn thành vòng đấu...
                  </div>
                </div>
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

        {/* RIGHT HUD: Hole Counter + 6-Hole Scorecard Strip + Quick Shot Controls */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[186px] sm:w-[226px] lg:w-[264px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Current Hole & Stroke Counter Card */}
          <div className="shrink-0 rounded-xl bg-slate-900/90 border border-white/15 px-2.5 py-1.5 flex items-center justify-between">
            <div>
              <div className="text-[9px] uppercase tracking-wider font-extrabold text-emerald-300">
                Hố {currentHole.index + 1}/{totalHoles} · Par {currentHole.par}
              </div>
              <div className="text-base sm:text-xl font-black tabular-nums leading-tight text-white">
                Gậy {hud.strokes}/{maxStrokes}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[9px] uppercase font-bold text-slate-400">Tổng Par</div>
              <div
                className={`text-sm sm:text-base font-black tabular-nums leading-tight ${
                  hud.myRelPar < 0
                    ? 'text-emerald-300'
                    : hud.myRelPar === 0
                    ? 'text-sky-300'
                    : 'text-rose-300'
                }`}
              >
                {formatRelPar(hud.myRelPar, myPlayedCount)}
              </div>
            </div>
          </div>

          {/* Live 6-Hole Compact Scorecard Strip */}
          <div className="rounded-xl bg-slate-900/90 border border-white/15 p-1.5 shrink-0">
            <div className="grid grid-cols-8 gap-0.5 text-center text-[9px] font-bold">
              <div className="text-left text-slate-400 pl-0.5">Hố</div>
              {GOLF_COURSES.slice(0, totalHoles).map((h) => (
                <div
                  key={h.index}
                  className={`rounded ${
                    h.index === hud.holeIndex
                      ? 'bg-emerald-500/35 text-emerald-200 font-black'
                      : 'text-slate-400'
                  }`}
                >
                  {h.index + 1}
                </div>
              ))}
              <div className="text-amber-300 font-black">Σ</div>

              <div className="text-left text-slate-400 pl-0.5">Par</div>
              {GOLF_COURSES.slice(0, totalHoles).map((h) => (
                <div key={h.index} className="text-slate-300 tabular-nums">
                  {h.par}
                </div>
              ))}
              <div className="text-slate-200 tabular-nums">{state.totalPar}</div>

              <div className="text-left text-rose-300 pl-0.5 truncate" title={myPlayer?.name}>
                {myAvatar.emoji}
              </div>
              {GOLF_COURSES.slice(0, totalHoles).map((h) => {
                const val = hud.myHoleStrokes[h.index];
                return (
                  <div
                    key={h.index}
                    className={`tabular-nums ${getStrokeCellColor(val, h.par)}`}
                  >
                    {val ?? '·'}
                  </div>
                );
              })}
              <div className="text-amber-200 font-black tabular-nums">{hud.myTotal}</div>

              <div className="text-left text-sky-300 pl-0.5 truncate" title={opponent?.name}>
                {opponentIsBot ? '🤖' : oppAvatar.emoji}
              </div>
              {GOLF_COURSES.slice(0, totalHoles).map((h) => {
                const val = hud.oppHoleStrokes[h.index];
                return (
                  <div
                    key={h.index}
                    className={`tabular-nums ${getStrokeCellColor(val, h.par)}`}
                  >
                    {val ?? '·'}
                  </div>
                );
              })}
              <div className="text-sky-200 font-black tabular-nums">{hud.oppTotal}</div>
            </div>
          </div>

          {/* Bot Difficulty Selector */}
          {opponentIsBot && (
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900/90 border border-white/15 p-1 shrink-0">
              {(['easy', 'normal', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setBotDifficulty(diff)}
                  className={`rounded-lg py-0.5 text-[10px] font-extrabold transition-colors ${
                    botDifficulty === diff
                      ? 'bg-gradient-to-r from-emerald-400 to-amber-300 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          )}

          {/* Quick-Fire Suggested Putt + Aim Guide Controls */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
            <button
              type="button"
              onClick={handleQuickSuggestedShot}
              disabled={state.phase !== 'playing' || hud.moving || hud.holeFinished || hud.courseFinished}
              className="w-full h-9 sm:h-11 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-300 hover:brightness-110 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg transition-transform"
            >
              🎯 Đánh Gợi Ý
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                className={`flex-1 h-7 sm:h-8 rounded-lg border text-[10px] font-extrabold transition-colors flex items-center justify-center gap-1 ${
                  showGuide
                    ? 'bg-amber-400/25 border-amber-300/70 text-amber-200'
                    : 'bg-slate-900/90 border-white/15 text-slate-300 hover:bg-white/10'
                }`}
              >
                💡 {showGuide ? 'Ẩn Đường' : 'Đường Ngắm'}
              </button>
            </div>
            <div className="text-[9px] sm:text-[10px] text-center font-semibold text-emerald-100/80 leading-tight px-1">
              {hud.moving
                ? 'Bóng đang lăn về hố...'
                : 'Kéo ngược trên sân để ngắm & thả tay đánh'}
            </div>
          </div>

          {/* 4 Quick Reactions */}
          <div className="rounded-xl bg-slate-900/85 border border-white/10 p-1 grid grid-cols-4 gap-1 shrink-0">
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
            <div className="w-full max-w-[380px] rounded-2xl bg-slate-900 border border-emerald-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Vô Địch Sân Gôn Mini!'
                  : `${winnerPlayer?.name ?? 'Đối thủ'} Chiến Thắng!`}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>

              <div className="my-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-950/85 border border-rose-400/30 p-2">
                  <div className="font-bold text-rose-300 truncate">{myPlayer?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {myPlayer?.totalStrokes ?? hud.myTotal} gậy
                  </div>
                  <div className="text-[10px] text-emerald-300">
                    {formatRelPar(myPlayer?.relativeToPar ?? hud.myRelPar, totalHoles)} · 🦅{' '}
                    {myPlayer?.holesInOne ?? 0} HIO
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-sky-400/30 p-2">
                  <div className="font-bold text-sky-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.totalStrokes ?? hud.oppTotal} gậy
                  </div>
                  <div className="text-[10px] text-sky-300">
                    {formatRelPar(opponent?.relativeToPar ?? hud.oppRelPar, oppPlayedCount || totalHoles)} · 🦅{' '}
                    {opponent?.holesInOne ?? 0} HIO
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-amber-300 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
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
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-emerald-400/40 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-emerald-200">
                ⛳ Luật Chơi Đánh Gôn Mini 60fps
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
                <strong className="text-emerald-300">1. Chinh phục 6 hố gôn (Par {state.totalPar}):</strong>{' '}
                Chạm và <strong>kéo ngược</strong> trên sân để căn hướng (có đường chấm bật thành!) và lực đánh, hoặc nhấn{' '}
                <strong>🎯 Đánh Gợi Ý</strong> (hoặc phím <strong>Space</strong>) để đánh nhanh!
              </li>
              <li>
                <strong className="text-amber-300">2. Ít gậy nhất thắng:</strong> Người hoàn thành đủ{' '}
                <strong>6 hố</strong> với tổng số gậy <strong>THẤP NHẤT</strong> giành cúp vô địch! Mỗi hố tối đa{' '}
                <strong>{maxStrokes} gậy</strong>.
              </li>
              <li>
                <strong className="text-yellow-300">3. Thành tích nổi bật:</strong> 1 gậy vào hố ={' '}
                <strong>🦅 HOLE-IN-ONE</strong>, dưới Par 1 gậy = <strong>🐦 BIRDIE</strong>, đúng chuẩn ={' '}
                <strong>⛳ PAR</strong>!
              </li>
              <li>
                <strong className="text-cyan-300">4. Địa hình đặc biệt:</strong> Né bẫy cát vàng (hãm bóng mạnh),
                tận dụng thảm mũi tên <strong>⚡ Tăng Tốc</strong> và canh nhịp cổng xoay ở Hố 4 &amp; Hố 6!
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
                      ? 'bg-emerald-400 text-slate-950'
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
                      ? 'bg-emerald-400 text-slate-950'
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
                      Chưa có tin nhắn nào. Cổ vũ người thương ghi Hole-in-One nhé!
                    </div>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div
                        key={msg.id}
                        className="rounded-xl bg-slate-800/80 border border-white/10 px-2.5 py-1.5 text-xs"
                      >
                        <div className="font-bold text-emerald-300 text-[10px]">{msg.senderName}</div>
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
                    className="flex-1 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="submit"
                    aria-label="Gửi tin nhắn"
                    className="px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black flex items-center justify-center"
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
