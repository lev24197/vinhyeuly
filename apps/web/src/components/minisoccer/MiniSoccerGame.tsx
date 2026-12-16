import {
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
  MINI_SOCCER_CENTER_X,
  MINI_SOCCER_CENTER_Y,
  MINI_SOCCER_HEIGHT,
  MINI_SOCCER_WIDTH,
  computeMiniSoccerBotMove,
  createInitialMiniSoccerFrame,
  getMiniSoccerBotSpeedScale,
  getMiniSoccerPlayer,
  getMiniSoccerPlayerBySide,
  stepMiniSoccerPhysics,
  type MiniSoccerAction,
  type MiniSoccerDifficulty,
  type MiniSoccerFrame,
  type MiniSoccerInput,
  type MiniSoccerSide,
  type MiniSoccerState,
  type MiniSoccerStriker,
} from '../../../../../packages/shared/src/games/minisoccer/index';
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
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { GameChromeV3 } from '../shared';
import { getCanvas2DMaxDpr } from '../../three/quality';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface MiniSoccerGameProps {
  snapshot: RoomSnapshot;
  state: MiniSoccerState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MiniSoccerAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface TrailPoint {
  x: number;
  y: number;
  speed: number;
}

const PITCH_ASPECT = MINI_SOCCER_WIDTH / MINI_SOCCER_HEIGHT;

const DIFFICULTY_LABEL: Record<MiniSoccerDifficulty, string> = {
  easy: 'Bot Dễ',
  normal: 'Bot Vừa',
  hard: 'Bot Khó',
};

function formatMatchClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function drawHeartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.34);
  ctx.bezierCurveTo(
    cx - size * 0.72,
    cy - size * 0.1,
    cx - size * 0.46,
    cy - size * 0.7,
    cx,
    cy - size * 0.22
  );
  ctx.bezierCurveTo(
    cx + size * 0.46,
    cy - size * 0.7,
    cx + size * 0.72,
    cy - size * 0.1,
    cx,
    cy + size * 0.34
  );
  ctx.closePath();
}

/**
 * Pre-renders the entire static emerald striped stadium pitch, penalty boxes, center heart circle,
 * layered neon sidelines, and shaded goal nets onto an offscreen canvas ONCE per resize.
 * Strictly zero `ctx.shadowBlur` for rock-solid 60fps on Safari iOS!
 */
function buildMiniSoccerBgCanvas(
  pixelW: number,
  pixelH: number,
  goalHalfHeight: number
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = pixelW;
  off.height = pixelH;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const W = MINI_SOCCER_WIDTH;
  const H = MINI_SOCCER_HEIGHT;
  const CX = MINI_SOCCER_CENTER_X;
  const CY = MINI_SOCCER_CENTER_Y;
  const goalTop = CY - goalHalfHeight;
  const goalBottom = CY + goalHalfHeight;

  ctx.setTransform(pixelW / W, 0, 0, pixelH / H, 0, 0);

  // 1. Lush Mowed Emerald Stadium Stripes
  const stripeCount = 10;
  const stripeW = W / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0B6B44' : '#0E7B4E';
    ctx.fillRect(i * stripeW, 0, stripeW + 1, H);
  }

  // Stadium overhead spotlight vignette
  const vignette = ctx.createRadialGradient(CX, CY, 60, CX, CY, W * 0.66);
  vignette.addColorStop(0, 'rgba(52, 211, 153, 0.14)');
  vignette.addColorStop(0.62, 'rgba(6, 78, 59, 0.08)');
  vignette.addColorStop(1, 'rgba(2, 24, 18, 0.48)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  // Subtle side team ambient washes
  const leftWash = ctx.createRadialGradient(0, CY, 16, 0, CY, 250);
  leftWash.addColorStop(0, 'rgba(244, 63, 94, 0.20)');
  leftWash.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = leftWash;
  ctx.fillRect(0, 0, 260, H);

  const rightWash = ctx.createRadialGradient(W, CY, 16, W, CY, 250);
  rightWash.addColorStop(0, 'rgba(6, 182, 212, 0.20)');
  rightWash.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = rightWash;
  ctx.fillRect(W - 260, 0, 260, H);

  // 2. Crisp Chalk Pitch Markings
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.46)';
  ctx.lineWidth = 3.5;

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(CX, 12);
  ctx.lineTo(CX, H - 12);
  ctx.stroke();

  // Center circle & romantic glowing heart emblem
  ctx.beginPath();
  ctx.arc(CX, CY, 84, 0, Math.PI * 2);
  ctx.stroke();

  drawHeartPath(ctx, CX, CY + 4, 48);
  ctx.fillStyle = 'rgba(251, 113, 133, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(254, 205, 211, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CX, CY, 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fill();

  // Left & Right Penalty Boxes + Goal Areas + Penalty Arcs
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.44)';
  ctx.lineWidth = 3.2;

  // Left penalty box
  ctx.strokeRect(10, CY - 165, 148, 330);
  ctx.strokeRect(10, CY - 92, 54, 184);
  ctx.beginPath();
  ctx.arc(118, CY, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(118, CY, 64, -0.88, 0.88);
  ctx.stroke();

  // Right penalty box
  ctx.strokeRect(W - 158, CY - 165, 148, 330);
  ctx.strokeRect(W - 64, CY - 92, 54, 184);
  ctx.beginPath();
  ctx.arc(W - 118, CY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W - 118, CY, 64, Math.PI - 0.88, Math.PI + 0.88);
  ctx.stroke();

  // Corner arcs
  for (const [cx, cy, sa, ea] of [
    [10, 10, 0, Math.PI / 2],
    [W - 10, 10, Math.PI / 2, Math.PI],
    [W - 10, H - 10, Math.PI, Math.PI * 1.5],
    [10, H - 10, Math.PI * 1.5, Math.PI * 2],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, 22, sa, ea);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Goal Nets (shaded slots with subtle diamond mesh)
  ctx.save();
  ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
  ctx.fillRect(0, goalTop, 16, goalBottom - goalTop);
  ctx.fillStyle = 'rgba(6, 182, 212, 0.28)';
  ctx.fillRect(W - 16, goalTop, 16, goalBottom - goalTop);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let y = goalTop + 12; y < goalBottom; y += 14) {
    ctx.moveTo(0, y);
    ctx.lineTo(16, y);
    ctx.moveTo(W - 16, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.restore();

  // 4. Layered Soft Neon Stadium Rails (ZERO shadowBlur!)
  ctx.save();
  const traceLeftRails = () => {
    ctx.beginPath();
    ctx.moveTo(CX, 6);
    ctx.lineTo(6, 6);
    ctx.lineTo(6, goalTop);
    ctx.moveTo(6, goalBottom);
    ctx.lineTo(6, H - 6);
    ctx.lineTo(CX, H - 6);
  };
  const traceRightRails = () => {
    ctx.beginPath();
    ctx.moveTo(CX, 6);
    ctx.lineTo(W - 6, 6);
    ctx.lineTo(W - 6, goalTop);
    ctx.moveTo(W - 6, goalBottom);
    ctx.lineTo(W - 6, H - 6);
    ctx.lineTo(CX, H - 6);
  };

  for (const [lw, col] of [
    [20, 'rgba(244, 63, 94, 0.16)'],
    [13, 'rgba(244, 63, 94, 0.34)'],
    [8, '#FB7185'],
  ] as const) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    traceLeftRails();
    ctx.stroke();
  }

  for (const [lw, col] of [
    [20, 'rgba(6, 182, 212, 0.16)'],
    [13, 'rgba(6, 182, 212, 0.34)'],
    [8, '#22D3EE'],
  ] as const) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    traceRightRails();
    ctx.stroke();
  }

  // 4 Metallic Goal Posts with soft outer ring
  for (const [px, py, halo] of [
    [7, goalTop, 'rgba(253, 164, 175, 0.36)'],
    [7, goalBottom, 'rgba(253, 164, 175, 0.36)'],
    [W - 7, goalTop, 'rgba(103, 232, 249, 0.36)'],
    [W - 7, goalBottom, 'rgba(103, 232, 249, 0.36)'],
  ] as const) {
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fillStyle = halo;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#334155';
    ctx.stroke();
  }
  ctx.restore();

  return off;
}

function drawStriker(
  ctx: CanvasRenderingContext2D,
  striker: MiniSoccerStriker,
  primaryHex: string,
  darkHex: string,
  haloRgba: string,
  emoji: string
): void {
  const { x, y, radius } = striker;
  ctx.save();

  // Radial neon aura (flares golden during dash, pink during heart speed boost — ZERO shadowBlur!)
  const isDashing = striker.dashTimer > 0;
  const isBoosted = striker.speedBoostTimer > 0;
  const auraRadius = radius * (isDashing ? 1.85 : isBoosted ? 1.68 : 1.48);
  const auraColor = isDashing
    ? 'rgba(251, 191, 36, 0.48)'
    : isBoosted
      ? 'rgba(244, 114, 182, 0.45)'
      : haloRgba;
  const auraGrad = ctx.createRadialGradient(x, y, radius * 0.5, x, y, auraRadius);
  auraGrad.addColorStop(0, auraColor);
  auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.beginPath();
  ctx.arc(x, y, auraRadius, 0, Math.PI * 2);
  ctx.fillStyle = auraGrad;
  ctx.fill();

  // Directional kick chevron showing facing vector
  const tipDist = radius + 9;
  const fx = striker.facingX;
  const fy = striker.facingY;
  const px = -fy;
  const py = fx;
  ctx.beginPath();
  ctx.moveTo(x + fx * tipDist, y + fy * tipDist);
  ctx.lineTo(x + fx * (radius - 1) + px * 7, y + fy * (radius - 1) + py * 7);
  ctx.lineTo(x + fx * (radius - 1) - px * 7, y + fy * (radius - 1) - py * 7);
  ctx.closePath();
  ctx.fillStyle = isDashing ? '#FDE047' : '#FFFFFF';
  ctx.fill();

  // Cast shadow on turf
  ctx.beginPath();
  ctx.arc(x + 2, y + 4, radius * 0.98, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fill();

  // Striker jersey disc
  const bodyGrad = ctx.createRadialGradient(
    x - radius * 0.25,
    y - radius * 0.25,
    3,
    x,
    y,
    radius
  );
  bodyGrad.addColorStop(0, '#FFFFFF');
  bodyGrad.addColorStop(0.28, primaryHex);
  bodyGrad.addColorStop(1, darkHex);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = isDashing ? 4.5 : 3.5;
  ctx.strokeStyle = isDashing ? '#FDE047' : '#FFFFFF';
  ctx.stroke();

  // Dash cooldown progress ring
  if (striker.dashCooldown > 0.05) {
    const pct = Math.max(0, Math.min(1, 1 - striker.dashCooldown / 1.55));
    ctx.beginPath();
    ctx.arc(x, y, radius + 4.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Avatar emoji emblem
  ctx.font = `${Math.round(radius * 0.88)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, x, y + 1);
  ctx.restore();
}

function drawSoccerBall(
  ctx: CanvasRenderingContext2D,
  ball: MiniSoccerFrame['ball']
): void {
  const { x, y, radius, angle } = ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  const hotShot = speed > 660;

  ctx.save();

  // Soft speed-reactive radial glow (ZERO shadowBlur!)
  const haloR = radius * (hotShot ? 2.45 : 1.75);
  const halo = ctx.createRadialGradient(x, y, radius * 0.4, x, y, haloR);
  halo.addColorStop(0, hotShot ? 'rgba(251, 191, 36, 0.56)' : 'rgba(255, 255, 255, 0.25)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.beginPath();
  ctx.arc(x, y, haloR, 0, Math.PI * 2);
  ctx.fillStyle = halo;
  ctx.fill();

  // Turf shadow
  ctx.beginPath();
  ctx.arc(x + 2, y + 3.5, radius * 0.96, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.fill();

  // Glossy white leather sphere
  const sphereGrad = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, radius);
  sphereGrad.addColorStop(0, '#FFFFFF');
  sphereGrad.addColorStop(0.7, '#F1F5F9');
  sphereGrad.addColorStop(1, '#CBD5E1');
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = sphereGrad;
  ctx.fill();

  // Rotating classic pentagon patches clipped to ball
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius - 0.5, 0, Math.PI * 2);
  ctx.clip();

  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#0F172A';

  // Center pentagon
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    const px = Math.cos(a) * (radius * 0.42);
    const py = Math.sin(a) * (radius * 0.42);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // 5 rim patches
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(
      Math.cos(a) * radius * 0.96,
      Math.sin(a) * radius * 0.96,
      radius * 0.32,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  ctx.restore();

  // Crisp outer rim
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.lineWidth = hotShot ? 2.5 : 1.8;
  ctx.strokeStyle = hotShot ? '#FDE047' : '#1E293B';
  ctx.stroke();

  ctx.restore();
}

function renderMiniSoccerFrame(
  ctx: CanvasRenderingContext2D,
  bgCanvas: HTMLCanvasElement,
  canvasPixelW: number,
  canvasPixelH: number,
  frame: MiniSoccerFrame,
  trail: TrailPoint[],
  sparks: SparkParticle[],
  leftEmoji: string,
  rightEmoji: string,
  goalFlashAlpha: number,
  goalFlashSide: MiniSoccerSide | null,
  nowMs: number
): void {
  const W = frame.width;
  const H = frame.height;

  // 1. 1:1 Pixel-Aligned Blit of Cached Static Stadium Pitch
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgCanvas, 0, 0);
  ctx.setTransform(canvasPixelW / W, 0, 0, canvasPixelH / H, 0, 0);

  // 2. Heart Speedup Powerup (pulsing soft halo, zero shadowBlur!)
  if (frame.powerup) {
    const pu = frame.powerup;
    const pulse = 1 + Math.sin(nowMs * 0.007) * 0.14;
    ctx.save();
    const haloR = pu.radius * 2.1 * pulse;
    const grad = ctx.createRadialGradient(pu.x, pu.y, 4, pu.x, pu.y, haloR);
    grad.addColorStop(0, 'rgba(244, 114, 182, 0.55)');
    grad.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.beginPath();
    ctx.arc(pu.x, pu.y, haloR, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(pu.x, pu.y, pu.radius * pulse, 0, Math.PI * 2);
    ctx.fillStyle = '#FDF2F8';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#EC4899';
    ctx.stroke();

    ctx.font = '18px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('💖', pu.x, pu.y + 1);
    ctx.restore();
  }

  // 3. Ball Comet Trail
  if (trail.length > 1) {
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const frac = (i + 1) / trail.length;
      const hot = pt.speed > 660;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, frame.ball.radius * (0.28 + frac * 0.62), 0, Math.PI * 2);
      ctx.fillStyle = hot
        ? `rgba(251, 191, 36, ${(frac * 0.42).toFixed(3)})`
        : `rgba(255, 255, 255, ${(frac * 0.24).toFixed(3)})`;
      ctx.fill();
    }
  }

  // 4. Kick / Post / Goal Spark Particles (2-ring translucent bloom, ZERO shadowBlur!)
  if (sparks.length > 0) {
    ctx.save();
    for (const p of sparks) {
      const alpha = Math.max(0, p.life / p.maxLife);
      const r = p.size * (0.35 + alpha * 0.65);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.24;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 5. Left (Rose) & Right (Cyan) Strikers
  drawStriker(
    ctx,
    frame.leftPlayer,
    '#FB7185',
    '#BE123C',
    'rgba(244, 63, 94, 0.36)',
    leftEmoji
  );
  drawStriker(
    ctx,
    frame.rightPlayer,
    '#38BDF8',
    '#0369A1',
    'rgba(6, 182, 212, 0.36)',
    rightEmoji
  );

  // 6. Rotating Soccer Ball
  drawSoccerBall(ctx, frame.ball);

  // 7. Kickoff Countdown Ring
  if (frame.kickoffCountdownSec > 0.05) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(frame.ball.x, frame.ball.y, 40, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(2, 24, 18, 0.78)';
    ctx.fill();
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 28px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.ceil(frame.kickoffCountdownSec)), frame.ball.x, frame.ball.y + 1);
    ctx.restore();
  }

  // 8. Goal Flash Overlay
  if (goalFlashAlpha > 0.02 && goalFlashSide) {
    ctx.save();
    ctx.fillStyle =
      goalFlashSide === 'left'
        ? `rgba(244, 63, 94, ${(goalFlashAlpha * 0.28).toFixed(3)})`
        : `rgba(6, 182, 212, ${(goalFlashAlpha * 0.28).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

export function MiniSoccerGame({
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
}: MiniSoccerGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const leftPlayer = getMiniSoccerPlayerBySide(state, 'left') ?? state.players[0];
  const rightPlayer = getMiniSoccerPlayerBySide(state, 'right') ?? state.players[1] ?? state.players[0];
  const leftAvatar = getAvatarById(leftPlayer.avatarId);
  const rightAvatar = getAvatarById(rightPlayer.avatarId);

  const isTwoHumanLocal = mode === 'local' && !leftPlayer.isBot && !rightPlayer.isBot;
  const isOnlineTwoHuman = mode !== 'local' && !leftPlayer.isBot && !rightPlayer.isBot;
  const mySide: MiniSoccerSide = myPlayerId === rightPlayer.id ? 'right' : 'left';
  const leftControlledByBot = leftPlayer.isBot || (isOnlineTwoHuman && mySide !== 'left');
  const rightControlledByBot = rightPlayer.isBot || (isOnlineTwoHuman && mySide !== 'right');
  const hasBot = leftPlayer.isBot || rightPlayer.isBot;

  const actingPlayerId = useMemo(() => {
    if (getMiniSoccerPlayer(state, myPlayerId)) return myPlayerId;
    return leftPlayer.id;
  }, [state, myPlayerId, leftPlayer.id]);

  const [botDifficulty, setBotDifficulty] = useState<MiniSoccerDifficulty>('normal');
  const [displayClockSec, setDisplayClockSec] = useState<number>(state.settings.matchDurationSec);
  const [dashReadyPct, setDashReadyPct] = useState<{ left: number; right: number }>({
    left: 1,
    right: 1,
  });

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgCacheRef = useRef<{
    canvas: HTMLCanvasElement;
    w: number;
    h: number;
    goalHalfHeight: number;
  } | null>(null);
  const [canvasDims, setCanvasDims] = useState<{ w: number; h: number }>({ w: 600, h: 336 });

  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  // Mutable 60fps simulation refs (zero React re-renders per frame!)
  const stateRef = useRef<MiniSoccerState>(state);
  const onActionRef = useRef(onAction);
  const actingPlayerIdRef = useRef(actingPlayerId);
  const botDifficultyRef = useRef<MiniSoccerDifficulty>(botDifficulty);
  const controlFlagsRef = useRef({
    leftControlledByBot,
    rightControlledByBot,
    isTwoHumanLocal,
    isOnlineTwoHuman,
    mySide,
    isHost,
    leftEmoji: leftAvatar.emoji,
    rightEmoji: rightAvatar.emoji,
  });

  const frameRef = useRef<MiniSoccerFrame>(
    createInitialMiniSoccerFrame(state.kickoffSide, 0.7, state.settings.matchDurationSec)
  );
  const trailRef = useRef<TrailPoint[]>([]);
  const sparksRef = useRef<SparkParticle[]>([]);
  const goalFlashRef = useRef<{ alpha: number; side: MiniSoccerSide | null }>({
    alpha: 0,
    side: null,
  });
  const activePointersRef = useRef<Map<number, { side: MiniSoccerSide; x: number; y: number }>>(
    new Map()
  );
  const humanTargetRef = useRef<{
    left: { x: number; y: number } | null;
    right: { x: number; y: number } | null;
  }>({ left: null, right: null });
  const pendingDashRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const goalLockRef = useRef<boolean>(false);
  const finishLockRef = useRef<boolean>(false);
  const lastSoundTimeRef = useRef<number>(0);
  const lastHudSyncRef = useRef<number>(0);

  const prevResetKeyRef = useRef<string>('');
  const prevRoundRef = useRef<number>(state.roundNumber);
  const prevWinnerIdRef = useRef<string | null>(null);
  const prevChatCountRef = useRef<number>(snapshot.chat.length);
  const seenReactionIdsRef = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const chatEndRef = useRef<HTMLDivElement>(null);

  stateRef.current = state;
  onActionRef.current = onAction;
  actingPlayerIdRef.current = actingPlayerId;
  botDifficultyRef.current = botDifficulty;
  controlFlagsRef.current = {
    leftControlledByBot,
    rightControlledByBot,
    isTwoHumanLocal,
    isOnlineTwoHuman,
    mySide,
    isHost,
    leftEmoji: leftAvatar.emoji,
    rightEmoji: rightAvatar.emoji,
  };

  // Reset kickoff frame on rematch or resuming from goal_pause
  useEffect(() => {
    const isFreshMatch = state.roundNumber !== prevRoundRef.current;
    if (isFreshMatch) {
      prevRoundRef.current = state.roundNumber;
      finishLockRef.current = false;
    }

    const resetKey = `${state.roundNumber}_${state.phase}_${leftPlayer.goals}_${rightPlayer.goals}`;
    if (resetKey === prevResetKeyRef.current) return;
    prevResetKeyRef.current = resetKey;
    goalLockRef.current = false;

    if (state.phase === 'playing') {
      const preservedClock = isFreshMatch
        ? state.settings.matchDurationSec
        : Math.max(1, frameRef.current.matchTimeLeftSec || state.settings.matchDurationSec);
      frameRef.current = createInitialMiniSoccerFrame(
        state.kickoffSide,
        0.75,
        preservedClock
      );
      trailRef.current = [];
      setDisplayClockSec(Math.ceil(preservedClock));
    }
  }, [
    state.roundNumber,
    state.phase,
    state.kickoffSide,
    state.settings.matchDurationSec,
    leftPlayer.goals,
    rightPlayer.goals,
  ]);

  // Auto-resume kickoff smoothly after 1.35s goal celebration
  useEffect(() => {
    if (state.phase !== 'goal_pause') return;
    if (isOnlineTwoHuman && !isHost) return;
    const timer = window.setTimeout(() => {
      void onActionRef.current({
        type: 'NEXT_KICKOFF',
        playerId: actingPlayerIdRef.current,
      });
    }, 1350);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.updatedAt, isOnlineTwoHuman, isHost]);

  // Fit 1000 × 560 stadium pitch maximally inside `<main>` with ZERO scroll on 844×390 & 667×375
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const pad = rect.height < 420 ? 4 : 14;
      const availW = Math.max(200, rect.width - pad);
      const availH = Math.max(120, rect.height - pad);
      let w = availW;
      let h = w / PITCH_ASPECT;
      if (h > availH) {
        h = availH;
        w = h * PITCH_ASPECT;
      }
      setCanvasDims({ w: Math.floor(w), h: Math.floor(h) });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Desktop keyboard controls (WASD / Arrow keys + Space/Shift Dash)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (
        ['w', 'W', 'a', 'A', 's', 'S', 'd', 'D', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          e.key
        )
      ) {
        pressedKeysRef.current.add(e.key);
      }
      if (e.code === 'Space' || e.key === 'Shift') {
        e.preventDefault();
        const flags = controlFlagsRef.current;
        if (flags.isTwoHumanLocal) {
          if (e.code === 'Space') pendingDashRef.current.left = true;
          else pendingDashRef.current.right = true;
        } else if (flags.mySide === 'left') {
          pendingDashRef.current.left = true;
        } else {
          pendingDashRef.current.right = true;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current.delete(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main 60fps iOS-Optimized Physics & Offscreen-Cached Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const spawnSparks = (x: number, y: number, color: string, count: number, power: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const speed = power * (0.4 + Math.random() * 0.85);
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.3 + Math.random() * 0.24,
          maxLife: 0.54,
          color,
          size: 2.8 + Math.random() * 3.6,
        });
      }
      if (sparksRef.current.length > 84) {
        sparksRef.current = sparksRef.current.slice(-84);
      }
    };

    const buildHumanInput = (side: MiniSoccerSide): MiniSoccerInput => {
      const flags = controlFlagsRef.current;
      const keys = pressedKeysRef.current;
      let mx = 0;
      let my = 0;

      if (side === 'left') {
        if (keys.has('a') || keys.has('A') || (!flags.isTwoHumanLocal && keys.has('ArrowLeft'))) mx -= 1;
        if (keys.has('d') || keys.has('D') || (!flags.isTwoHumanLocal && keys.has('ArrowRight'))) mx += 1;
        if (keys.has('w') || keys.has('W') || (!flags.isTwoHumanLocal && keys.has('ArrowUp'))) my -= 1;
        if (keys.has('s') || keys.has('S') || (!flags.isTwoHumanLocal && keys.has('ArrowDown'))) my += 1;
      } else {
        if (keys.has('ArrowLeft') || (!flags.isTwoHumanLocal && (keys.has('a') || keys.has('A')))) mx -= 1;
        if (keys.has('ArrowRight') || (!flags.isTwoHumanLocal && (keys.has('d') || keys.has('D')))) mx += 1;
        if (keys.has('ArrowUp') || (!flags.isTwoHumanLocal && (keys.has('w') || keys.has('W')))) my -= 1;
        if (keys.has('ArrowDown') || (!flags.isTwoHumanLocal && (keys.has('s') || keys.has('S')))) my += 1;
      }

      const dash = pendingDashRef.current[side];
      pendingDashRef.current[side] = false;

      if (mx !== 0 || my !== 0) {
        humanTargetRef.current[side] = null;
        return { moveX: mx, moveY: my, dash };
      }

      const tgt = humanTargetRef.current[side];
      if (tgt) {
        return { targetX: tgt.x, targetY: tgt.y, dash };
      }
      return { dash };
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const curState = stateRef.current;
      const flags = controlFlagsRef.current;

      if (curState.phase === 'playing') {
        const diff = botDifficultyRef.current;
        const botScale = getMiniSoccerBotSpeedScale(diff);
        const leftInput = flags.leftControlledByBot
          ? computeMiniSoccerBotMove(frameRef.current, 'left', diff)
          : buildHumanInput('left');
        const rightInput = flags.rightControlledByBot
          ? computeMiniSoccerBotMove(frameRef.current, 'right', diff)
          : buildHumanInput('right');

        const step = stepMiniSoccerPhysics(frameRef.current, dt, leftInput, rightInput, {
          leftSpeedScale: flags.leftControlledByBot ? botScale : 1,
          rightSpeedScale: flags.rightControlledByBot ? botScale : 1,
        });

        frameRef.current = step.frame;

        // Ball comet trail
        const bSpeed = Math.hypot(step.frame.ball.vx, step.frame.ball.vy);
        if (step.frame.kickoffCountdownSec <= 0 && bSpeed > 140) {
          trailRef.current.push({ x: step.frame.ball.x, y: step.frame.ball.y, speed: bSpeed });
          if (trailRef.current.length > 14) trailRef.current.shift();
        } else if (trailRef.current.length > 0) {
          trailRef.current.shift();
        }

        // Visual sparks & WebAudio SFX
        if (step.dashTriggered) {
          const st =
            step.dashTriggered === 'left' ? step.frame.leftPlayer : step.frame.rightPlayer;
          spawnSparks(st.x, st.y, '#FDE047', 10, 290);
        }
        if (step.powerupCollectedBy && step.impactPoint) {
          spawnSparks(step.impactPoint.x, step.impactPoint.y, '#F472B6', 16, 360);
          soundManager.playCorrect();
        } else if (step.kickHit && step.impactPoint) {
          const sparkCol = step.kickHit === 'left' ? '#FB7185' : '#38BDF8';
          spawnSparks(step.impactPoint.x, step.impactPoint.y, sparkCol, 10, 320);
          if (now - lastSoundTimeRef.current > 55) {
            lastSoundTimeRef.current = now;
            if (step.impactPoint.speed > 640) soundManager.playBigHit();
            else soundManager.playStone();
          }
        } else if (step.postHit && step.impactPoint) {
          spawnSparks(step.impactPoint.x, step.impactPoint.y, '#FDE047', 10, 280);
          if (now - lastSoundTimeRef.current > 65) {
            lastSoundTimeRef.current = now;
            soundManager.playBigHit();
          }
        } else if (step.wallHit) {
          if (now - lastSoundTimeRef.current > 70) {
            lastSoundTimeRef.current = now;
            soundManager.playStone();
          }
        }

        // Goal scored!
        if (step.scoredBy && !goalLockRef.current) {
          goalLockRef.current = true;
          goalFlashRef.current = { alpha: 1, side: step.scoredBy };
          spawnSparks(
            step.impactPoint?.x ?? (step.scoredBy === 'left' ? MINI_SOCCER_WIDTH - 8 : 8),
            step.impactPoint?.y ?? MINI_SOCCER_CENTER_Y,
            step.scoredBy === 'left' ? '#FB7185' : '#22D3EE',
            26,
            480
          );
          soundManager.playCoin();

          if (!flags.isOnlineTwoHuman || flags.isHost) {
            void onActionRef.current({
              type: 'SCORE_GOAL',
              playerId: actingPlayerIdRef.current,
              scorerSide: step.scoredBy,
            });
          }
        }

        // Match clock reached 0 -> finish match cleanly
        if (step.frame.matchTimeLeftSec <= 0 && !finishLockRef.current && !goalLockRef.current) {
          finishLockRef.current = true;
          const lGoals = curState.players[0]?.goals ?? 0;
          const rGoals = curState.players[1]?.goals ?? 0;
          const winnerSide: 'left' | 'right' | 'draw' =
            lGoals > rGoals ? 'left' : rGoals > lGoals ? 'right' : 'draw';
          if (!flags.isOnlineTwoHuman || flags.isHost) {
            void onActionRef.current({
              type: 'FINISH_MATCH',
              playerId: actingPlayerIdRef.current,
              winnerSide,
            });
          }
        }

        // Throttled HUD sync (~4x/sec) for match clock & dash cooldown bar (no per-frame React re-render!)
        if (now - lastHudSyncRef.current > 220) {
          lastHudSyncRef.current = now;
          setDisplayClockSec(Math.ceil(step.frame.matchTimeLeftSec));
          setDashReadyPct({
            left: Math.max(0, Math.min(1, 1 - step.frame.leftPlayer.dashCooldown / 1.55)),
            right: Math.max(0, Math.min(1, 1 - step.frame.rightPlayer.dashCooldown / 1.55)),
          });
        }
      }

      // Advance spark particles
      if (sparksRef.current.length > 0) {
        const nextSparks: SparkParticle[] = [];
        for (const p of sparksRef.current) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.93;
          p.vy *= 0.93;
          p.life -= dt;
          if (p.life > 0) nextSparks.push(p);
        }
        sparksRef.current = nextSparks;
      }

      if (goalFlashRef.current.alpha > 0) {
        goalFlashRef.current.alpha = Math.max(0, goalFlashRef.current.alpha - dt * 2.1);
      }

      // Render DPR-capped HiDPI Canvas with cached offscreen stadium background
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, getCanvas2DMaxDpr());
          const rect = canvas.getBoundingClientRect();
          const cssW =
            rect.width > 0 ? rect.width : canvas.clientWidth > 0 ? canvas.clientWidth : MINI_SOCCER_WIDTH;
          const cssH =
            rect.height > 0 ? rect.height : canvas.clientHeight > 0 ? canvas.clientHeight : MINI_SOCCER_HEIGHT;
          const targetW = Math.min(
            Math.floor(MINI_SOCCER_WIDTH * dpr),
            Math.max(1, Math.floor(cssW * dpr))
          );
          const targetH = Math.min(
            Math.floor(MINI_SOCCER_HEIGHT * dpr),
            Math.max(1, Math.floor(cssH * dpr))
          );
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const goalHalfH = frameRef.current.goalHalfHeight;
          let cached = bgCacheRef.current;
          if (
            !cached ||
            cached.w !== targetW ||
            cached.h !== targetH ||
            cached.goalHalfHeight !== goalHalfH
          ) {
            cached = {
              canvas: buildMiniSoccerBgCanvas(targetW, targetH, goalHalfH),
              w: targetW,
              h: targetH,
              goalHalfHeight: goalHalfH,
            };
            bgCacheRef.current = cached;
          }

          renderMiniSoccerFrame(
            ctx,
            cached.canvas,
            canvas.width,
            canvas.height,
            frameRef.current,
            trailRef.current,
            sparksRef.current,
            flags.leftEmoji,
            flags.rightEmoji,
            goalFlashRef.current.alpha,
            goalFlashRef.current.side,
            now
          );
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Victory confetti
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId && state.winnerId !== prevWinnerIdRef.current) {
      prevWinnerIdRef.current = state.winnerId;
      soundManager.playWin();
      confetti({
        particleCount: 85,
        spread: 74,
        origin: { y: 0.52 },
        colors: ['#10B981', '#FB7185', '#22D3EE', '#FBBF24'],
      });
    } else if (state.phase !== 'game_over') {
      prevWinnerIdRef.current = null;
    }
  }, [state.phase, state.winnerId]);

  // Pointer & Multi-Touch Stadium Controls
  const clientToPitch = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: Math.max(20, Math.min(MINI_SOCCER_WIDTH - 20, ((clientX - rect.left) / rect.width) * MINI_SOCCER_WIDTH)),
      y: Math.max(20, Math.min(MINI_SOCCER_HEIGHT - 20, ((clientY - rect.top) / rect.height) * MINI_SOCCER_HEIGHT)),
    };
  };

  const syncTargetsFromPointers = () => {
    let leftPt: { x: number; y: number } | null = null;
    let rightPt: { x: number; y: number } | null = null;
    for (const p of activePointersRef.current.values()) {
      if (p.side === 'left') leftPt = { x: p.x, y: p.y };
      else rightPt = { x: p.x, y: p.y };
    }
    humanTargetRef.current.left = leftPt;
    humanTargetRef.current.right = rightPt;
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (state.phase !== 'playing') return;
    const pt = clientToPitch(e.clientX, e.clientY);
    if (!pt) return;
    const side: MiniSoccerSide = isTwoHumanLocal
      ? pt.x < MINI_SOCCER_CENTER_X
        ? 'left'
        : 'right'
      : !leftControlledByBot
        ? 'left'
        : 'right';
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { side, x: pt.x, y: pt.y });
    syncTargetsFromPointers();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (state.phase !== 'playing') return;
    const existing = activePointersRef.current.get(e.pointerId);
    if (!existing) return;
    const pt = clientToPitch(e.clientX, e.clientY);
    if (!pt) return;
    existing.x = pt.x;
    existing.y = pt.y;
    syncTargetsFromPointers();
  };

  const handlePointerUpOrCancel = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    syncTargetsFromPointers();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const triggerDash = (side: MiniSoccerSide) => {
    if (state.phase !== 'playing') return;
    pendingDashRef.current[side] = true;
    soundManager.playCard();
  };

  // Chat & Reactions
  useEffect(() => {
    if (snapshot.chat.length > prevChatCountRef.current) {
      const diff = snapshot.chat.length - prevChatCountRef.current;
      if (!showChatDrawer || drawerTab !== 'chat') setUnreadChat((c) => c + diff);
      prevChatCountRef.current = snapshot.chat.length;
    }
  }, [snapshot.chat.length, showChatDrawer, drawerTab]);

  useEffect(() => {
    if (showChatDrawer && drawerTab === 'chat') {
      setUnreadChat(0);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [showChatDrawer, drawerTab, snapshot.chat.length]);

  useEffect(() => {
    const incoming = snapshot.recentReactions.filter((r) => !seenReactionIdsRef.current.has(r.id));
    if (incoming.length === 0) return;
    for (const r of incoming) seenReactionIdsRef.current.add(r.id);
    soundManager.playReaction();
    const withPos = incoming.map((r) => ({ ...r, leftPct: 16 + Math.random() * 64 }));
    setFloatingReactions((prev) => [...prev, ...withPos]);
    const timer = window.setTimeout(() => {
      const ids = new Set(incoming.map((r) => r.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };

  const handleCopyInvite = () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  };

  const handleCycleDifficulty = () => {
    const order: MiniSoccerDifficulty[] = ['easy', 'normal', 'hard'];
    const idx = order.indexOf(botDifficulty);
    setBotDifficulty(order[(idx + 1) % order.length]);
    soundManager.playStone();
  };

  const handleSubmitChat = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId)
    : undefined;
  const myDashPct = mySide === 'left' ? dashReadyPct.left : dashReadyPct.right;

  return (
    <GameChromeV3
      preset="casino_emerald"
      celebrate={state.phase === 'game_over' && state.winnerId === myPlayerId}
      leftSlot={
        <>
          {isHost ? (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-xs font-bold transition cursor-pointer"
              title="Quay lại sảnh phòng"
              aria-label="Quay lại sảnh phòng"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sảnh</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onLeave}
              className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-xs font-bold transition cursor-pointer"
              title="Rời phòng"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Thoát</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 text-xs font-extrabold truncate">
            <span>⚽</span>
            <span className="truncate">Bóng Đá Mini</span>
            <span className="hidden md:inline rounded-md bg-emerald-400/20 border border-emerald-300/35 px-1.5 py-0.5 text-[10px] font-black text-emerald-100">
              #{snapshot.roomCode}
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="hidden sm:flex items-center gap-1 rounded-lg bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-300/30 px-2 py-1 text-[11px] font-bold text-emerald-100 transition cursor-pointer"
            >
              {copiedInvite ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              <span>{copiedInvite ? 'Đã copy' : 'Mời'}</span>
            </button>
          )}
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-slate-950/75 border border-white/15 px-2.5 py-0.5 text-xs font-black">
          <span className="text-rose-300 truncate max-w-[68px] sm:max-w-[100px]">
            {leftAvatar.emoji} {leftPlayer.name}
          </span>
          <span className="rounded-md bg-rose-500/35 border border-rose-400/45 px-1.5 text-rose-100 tabular-nums">
            {leftPlayer.goals}
          </span>
          <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-200 tabular-nums px-1">
            <Timer className="w-3 h-3 text-amber-300" />
            {formatMatchClock(displayClockSec)}
          </span>
          <span className="rounded-md bg-cyan-500/35 border border-cyan-400/45 px-1.5 text-cyan-100 tabular-nums">
            {rightPlayer.goals}
          </span>
          <span className="text-cyan-300 truncate max-w-[68px] sm:max-w-[100px]">
            {rightPlayer.name} {rightAvatar.emoji}
          </span>
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setShowChatDrawer(true)}
            className="relative flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label="Chat và nhật ký"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label="Luật chơi"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="hidden sm:flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 p-1.5 transition cursor-pointer"
            aria-label="Toàn màn hình"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      {/* Floating reactions */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {floatingReactions.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.leftPct}%`, bottom: '18%' }}
            className="absolute animate-bounce text-2xl sm:text-3xl drop-shadow-lg"
          >
            {r.emoji}
          </div>
        ))}
      </div>

      {/* Main 60fps Emerald Stadium Pitch */}
      <div
        ref={stageRef}
        data-ui-slot="board"
        data-ui-label="Bàn Chơi"
        className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden px-1.5 pt-1 [@media(min-height:520px)]:p-2.5"
      >
        <div
          style={{ width: canvasDims.w, height: canvasDims.h }}
          className="relative rounded-2xl overflow-hidden border-2 border-emerald-300/45 shadow-2xl"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            className="w-full h-full block touch-none cursor-crosshair"
            aria-label="Sân Bóng Đá Mini 60fps"
          />

          {/* Goal Celebration Overlay */}
          {state.phase === 'goal_pause' && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-slate-950/35">
              <div className="rounded-2xl bg-slate-950/85 border-2 border-amber-300/80 px-5 py-2.5 text-center shadow-2xl anim-tile-pop">
                <div className="text-lg [@media(min-height:520px)]:text-2xl font-black text-amber-300">
                  {state.lastBanner ?? '⚽ VÀO!!!'}
                </div>
                <div className="text-[11px] font-bold text-emerald-100 mt-0.5">
                  {state.statusText}
                </div>
              </div>
            </div>
          )}

          {/* Game Over Centered Overlay (clear of bottom-right Dare Wheel!) */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 p-3 text-center">
              <div className="rounded-2xl bg-slate-900/95 border border-amber-300/50 px-5 py-3 shadow-2xl max-w-sm">
                <div className="text-base [@media(min-height:520px)]:text-xl font-black text-amber-300">
                  {winnerPlayer
                    ? `🏆 ${winnerPlayer.name} Vô Địch Sân Cỏ!`
                    : '🤝 Hòa Kịch Tính!'}
                </div>
                <div className="mt-1 text-xs font-extrabold text-white/90">
                  {leftPlayer.name} {leftPlayer.goals} – {rightPlayer.goals} {rightPlayer.name}
                </div>
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playCardDeal();
                      void onAction({ type: 'REMATCH', playerId: actingPlayerId });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-110 px-4 py-2 text-xs font-black text-slate-950 shadow-lg transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    Đấu Lại Ngay!
                  </button>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => void onBackToLobby()}
                      className="inline-flex items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold text-white transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Sảnh
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Controls & 1-Tap Power Kick Bar */}
      <div
        data-ui-slot="controls"
        data-ui-label="Thanh Thao Tác"
        className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-1 bg-slate-950/70 border-t border-white/15 text-[11px] font-bold"
      >
        {/* Left: Target Score + Bot Level / Hint */}
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/35 px-2 py-0.5 text-amber-200 font-black shrink-0">
            <Trophy className="w-3 h-3" />
            Chạm {state.settings.targetScore}
          </span>
          {hasBot && (
            <button
              type="button"
              onClick={handleCycleDifficulty}
              className="rounded-full bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/40 px-2 py-0.5 text-[10px] font-black text-emerald-100 transition cursor-pointer shrink-0"
              title="Đổi độ khó Bot"
            >
              🤖 {DIFFICULTY_LABEL[botDifficulty]}
            </button>
          )}
          <span className="hidden lg:inline text-[10px] text-white/65 truncate">
            Kéo tay trên sân hoặc WASD/Mũi tên • Space để Sút Mạnh ⚡
          </span>
        </div>

        {/* Center: 1-Tap Dash / Power Kick Button(s) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isTwoHumanLocal ? (
            <>
              <button
                type="button"
                disabled={state.phase !== 'playing' || dashReadyPct.left < 0.99}
                onPointerDown={() => triggerDash('left')}
                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 disabled:opacity-45 px-2.5 py-1 text-xs font-black text-slate-950 shadow transition active:scale-95 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                Sút Đỏ
              </button>
              <button
                type="button"
                disabled={state.phase !== 'playing' || dashReadyPct.right < 0.99}
                onPointerDown={() => triggerDash('right')}
                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-300 disabled:opacity-45 px-2.5 py-1 text-xs font-black text-slate-950 shadow transition active:scale-95 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                Sút Xanh
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={state.phase !== 'playing' || myDashPct < 0.99}
              onPointerDown={() => triggerDash(mySide)}
              className="relative overflow-hidden inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 disabled:from-slate-700 disabled:to-slate-700 disabled:text-white/60 px-3.5 py-1 text-xs font-black text-slate-950 shadow-lg transition active:scale-95 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>{myDashPct >= 0.99 ? 'Sút Mạnh!' : 'Đang nạp...'}</span>
            </button>
          )}
        </div>

        {/* Right: Quick Emoji Reactions (hidden on game_over to clear Dare Wheel) */}
        {state.phase !== 'game_over' ? (
          <div className="hidden sm:flex items-center gap-0.5 rounded-full bg-white/10 px-1.5 py-0.5 shrink-0">
            {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="hover:scale-125 active:scale-90 px-0.5 text-xs leading-none transition cursor-pointer"
                aria-label={`Thả cảm xúc ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        ) : (
          <div className="w-24 shrink-0" />
        )}
      </div>

      {/* Rules Modal */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-emerald-300/35 p-4 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-black text-emerald-300">⚽ Luật Chơi Bóng Đá Mini 60fps</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-white/85 leading-relaxed">
              <li>• Kéo ngón tay trực tiếp trên sân (hỗ trợ <strong>2 ngón cùng lúc</strong> khi chơi chung 1 điện thoại!) hoặc dùng <strong>WASD / Phím mũi tên</strong> để di chuyển cầu thủ.</li>
              <li>• Bấm nút <strong className="text-amber-300">⚡ Sút Mạnh!</strong> (hoặc phím <strong>Space</strong>) để tăng tốc lướt và tung cú sút trái phá vào khung thành đối phương!</li>
              <li>• Nhặt vật phẩm <strong className="text-pink-300">💖 Tăng Tốc</strong> xuất hiện giữa sân để nhận +32% tốc độ chạy trong 5.5 giây!</li>
              <li>• Ai ghi đủ <strong>{state.settings.targetScore} bàn</strong> trước (hoặc dẫn tỉ số khi hết <strong>{formatMatchClock(state.settings.matchDurationSec)}</strong>) sẽ vô địch!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat & Logs Drawer */}
      {showChatDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60">
          <div className="w-full max-w-xs h-full bg-slate-900 border-l border-white/15 flex flex-col p-3 text-white shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDrawerTab('chat')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    drawerTab === 'chat' ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-white/75'
                  }`}
                >
                  <MessageCircleHeart className="w-3.5 h-3.5" />
                  Chat
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('logs')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    drawerTab === 'logs' ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-white/75'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  Nhật ký
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowChatDrawer(false)}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawerTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1.5">
                  {snapshot.chat.length === 0 ? (
                    <p className="text-center text-xs text-white/50 py-6">Chưa có tin nhắn nào 💬</p>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div key={msg.id} className="rounded-xl bg-white/10 px-2.5 py-1.5 text-xs">
                        <span className="font-black text-emerald-300">{msg.senderName}: </span>
                        <span className="text-white/90">{msg.text}</span>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>
                <form onSubmit={(e) => void handleSubmitChat(e)} className="pt-2 flex gap-1.5">
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn gì đó..."
                    maxLength={140}
                    className="flex-1 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-emerald-300"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 px-2.5 py-1.5 cursor-pointer"
                    aria-label="Gửi"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1.5">
                {state.logs.map((entry) => (
                  <div key={entry.id} className="rounded-xl bg-white/5 px-2.5 py-1.5 text-xs text-white/85">
                    <span className="mr-1.5">{entry.emoji}</span>
                    {entry.message}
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
