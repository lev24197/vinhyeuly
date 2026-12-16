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
  SPACE_ARENA_H,
  SPACE_ARENA_W,
  SPACE_SHIP_H,
  SPACE_SHIP_W,
  computeSpaceBotInput,
  createSpaceArenaFrame,
  getSpaceInvadersPlayer,
  stepSpaceArenaFrame,
  type SpaceAlien,
  type SpaceArenaFrame,
  type SpaceBotDifficulty,
  type SpaceInvadersAction,
  type SpaceInvadersState,
  type SpaceLaserBolt,
  type SpacePowerup,
  type SpaceShield,
  type SpaceUfo,
} from '../../../../../packages/shared/src/games/spaceinvaders/index';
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

export interface SpaceInvadersGameProps {
  snapshot: RoomSnapshot;
  state: SpaceInvadersState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: SpaceInvadersAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface StarfieldCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface SpaceSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface SpacePopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface LiveSpaceHud {
  timeLeftSec: number;
  wave: number;
  lives: number;
  twinLaserSec: number;
  myFinished: boolean;
  myScore: number;
  myAliens: number;
  myUfos: number;
  oppScore: number;
  oppWave: number;
  oppUfos: number;
}

interface CalloutRibbonState {
  key: number;
  text: string;
  tone: 'gold' | 'cyan' | 'rose';
}

const DIFFICULTY_LABELS: Record<SpaceBotDifficulty, string> = {
  easy: 'Dễ',
  normal: 'Vừa',
  hard: 'Khó',
};

const TWINKLE_STARS: readonly { x: number; y: number; r: number; speed: number; phase: number; color: string }[] = [
  { x: 64, y: 52, r: 1.8, speed: 3.1, phase: 0.4, color: '#E0F2FE' },
  { x: 162, y: 124, r: 1.5, speed: 4.2, phase: 1.7, color: '#FBCFE8' },
  { x: 256, y: 42, r: 2.0, speed: 2.8, phase: 2.6, color: '#FEF08A' },
  { x: 374, y: 88, r: 1.7, speed: 3.7, phase: 0.9, color: '#BAE6FD' },
  { x: 486, y: 58, r: 1.9, speed: 4.5, phase: 3.3, color: '#FFFFFF' },
  { x: 598, y: 112, r: 1.6, speed: 3.3, phase: 2.1, color: '#FDE68A' },
  { x: 112, y: 266, r: 1.5, speed: 3.9, phase: 4.2, color: '#A5F3FC' },
  { x: 318, y: 242, r: 1.6, speed: 2.9, phase: 5.0, color: '#FBCFE8' },
  { x: 536, y: 278, r: 1.7, speed: 4.0, phase: 1.1, color: '#FFFFFF' },
  { x: 632, y: 204, r: 1.5, speed: 3.4, phase: 2.9, color: '#FEF08A' },
];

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

function buildStaticStarfieldCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / SPACE_ARENA_W;
  const sy = height / SPACE_ARENA_H;
  ctx.save();
  ctx.scale(sx, sy);

  // 1. Deep cosmic indigo-violet sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, SPACE_ARENA_H);
  sky.addColorStop(0, '#050816');
  sky.addColorStop(0.42, '#0B102B');
  sky.addColorStop(0.78, '#151238');
  sky.addColorStop(1, '#080D21');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SPACE_ARENA_W, SPACE_ARENA_H);

  // 2. Soft romantic rose & nebula cyan clouds
  const roseNebula = ctx.createRadialGradient(148, 126, 12, 148, 126, 210);
  roseNebula.addColorStop(0, 'rgba(244, 63, 94, 0.22)');
  roseNebula.addColorStop(0.5, 'rgba(168, 85, 247, 0.11)');
  roseNebula.addColorStop(1, 'rgba(5, 8, 22, 0)');
  ctx.fillStyle = roseNebula;
  ctx.fillRect(0, 0, SPACE_ARENA_W, SPACE_ARENA_H);

  const cyanNebula = ctx.createRadialGradient(540, 215, 16, 540, 215, 235);
  cyanNebula.addColorStop(0, 'rgba(34, 211, 238, 0.2)');
  cyanNebula.addColorStop(0.55, 'rgba(59, 130, 246, 0.09)');
  cyanNebula.addColorStop(1, 'rgba(5, 8, 22, 0)');
  ctx.fillStyle = cyanNebula;
  ctx.fillRect(0, 0, SPACE_ARENA_W, SPACE_ARENA_H);

  // 3. Deterministic crisp starfield
  const starColors = ['#FFFFFF', '#E0F2FE', '#FBCFE8', '#FEF08A', '#C4B5FD'];
  let seed = 133742;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 86; i++) {
    const x = nextRand() * SPACE_ARENA_W;
    const y = nextRand() * (SPACE_ARENA_H - 56);
    const r = 0.65 + nextRand() * 1.45;
    const alpha = 0.32 + nextRand() * 0.65;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = starColors[i % starColors.length];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 4. Subtle 4-point hero stars
  const heroStars: readonly [number, number, number][] = [
    [94, 78, 5.5],
    [292, 62, 4.5],
    [454, 108, 6.0],
    [608, 64, 5.0],
    [214, 290, 4.2],
    [496, 308, 4.6],
  ];
  for (const [hx, hy, hs] of heroStars) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(hx - hs, hy - 0.7, hs * 2, 1.4);
    ctx.fillRect(hx - 0.7, hy - hs, 1.4, hs * 2);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(hx, hy, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Cyber-horizon flight deck grid at bottom
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gy = 408; gy <= SPACE_ARENA_H; gy += 18) {
    ctx.moveTo(0, gy);
    ctx.lineTo(SPACE_ARENA_W, gy);
  }
  const vanishX = SPACE_ARENA_W * 0.5;
  for (let gx = -120; gx <= SPACE_ARENA_W + 120; gx += 68) {
    ctx.moveTo(vanishX + (gx - vanishX) * 0.58, 408);
    ctx.lineTo(gx, SPACE_ARENA_H);
  }
  ctx.stroke();

  // Defense line glowing bar above starfighter deck
  const deckLine = ctx.createLinearGradient(0, 0, SPACE_ARENA_W, 0);
  deckLine.addColorStop(0, 'rgba(251, 113, 133, 0.12)');
  deckLine.addColorStop(0.5, 'rgba(34, 211, 238, 0.45)');
  deckLine.addColorStop(1, 'rgba(251, 113, 133, 0.12)');
  ctx.fillStyle = deckLine;
  ctx.fillRect(0, 407, SPACE_ARENA_W, 2);

  // Corner tactical HUD brackets
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  const bLen = 14;
  ctx.beginPath();
  ctx.moveTo(10, 10 + bLen);
  ctx.lineTo(10, 10);
  ctx.lineTo(10 + bLen, 10);
  ctx.moveTo(SPACE_ARENA_W - 10 - bLen, 10);
  ctx.lineTo(SPACE_ARENA_W - 10, 10);
  ctx.lineTo(SPACE_ARENA_W - 10, 10 + bLen);
  ctx.moveTo(10, SPACE_ARENA_H - 10 - bLen);
  ctx.lineTo(10, SPACE_ARENA_H - 10);
  ctx.lineTo(10 + bLen, SPACE_ARENA_H - 10);
  ctx.moveTo(SPACE_ARENA_W - 10 - bLen, SPACE_ARENA_H - 10);
  ctx.lineTo(SPACE_ARENA_W - 10, SPACE_ARENA_H - 10);
  ctx.lineTo(SPACE_ARENA_W - 10, SPACE_ARENA_H - 10 - bLen);
  ctx.stroke();

  ctx.restore();
  return off;
}

function drawEnergyShield(ctx: CanvasRenderingContext2D, sh: SpaceShield): void {
  if (sh.hp <= 0) return;
  const ratio = sh.hp / sh.maxHp;
  const left = sh.x - sh.width * 0.5;
  const top = sh.y - sh.height * 0.5;

  const mainCol = ratio >= 0.67 ? '#34D399' : ratio >= 0.34 ? '#FACC15' : '#FB7185';
  const rimCol = ratio >= 0.67 ? '#A7F3D0' : ratio >= 0.34 ? '#FEF08A' : '#FDA4AF';
  const auraCol =
    ratio >= 0.67
      ? 'rgba(52, 211, 153, 0.24)'
      : ratio >= 0.34
      ? 'rgba(250, 204, 21, 0.24)'
      : 'rgba(251, 113, 133, 0.24)';

  // Outer soft energy rim
  ctx.fillStyle = auraCol;
  drawRoundedRectPath(ctx, left - 4, top - 3, sh.width + 8, sh.height + 6, 8);
  ctx.fill();

  // Arched defensive bunker silhouette
  ctx.fillStyle = mainCol;
  ctx.beginPath();
  ctx.moveTo(left + 8, top);
  ctx.lineTo(left + sh.width - 8, top);
  ctx.lineTo(left + sh.width, top + 7);
  ctx.lineTo(left + sh.width, top + sh.height);
  ctx.lineTo(left + sh.width - 16, top + sh.height);
  ctx.lineTo(left + sh.width - 20, top + sh.height - 6);
  ctx.lineTo(left + 20, top + sh.height - 6);
  ctx.lineTo(left + 16, top + sh.height);
  ctx.lineTo(left, top + sh.height);
  ctx.lineTo(left, top + 7);
  ctx.closePath();
  ctx.fill();

  // Top luminous bevel stripe
  ctx.fillStyle = rimCol;
  ctx.fillRect(left + 9, top + 2, sh.width - 18, 2.5);

  // Energy cell bar indicators showing remaining HP
  const cellGap = 2;
  const totalCellW = sh.width - 16;
  const cellW = (totalCellW - cellGap * (sh.maxHp - 1)) / sh.maxHp;
  for (let i = 0; i < sh.maxHp; i++) {
    ctx.fillStyle = i < sh.hp ? '#064E3B' : 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(left + 8 + i * (cellW + cellGap), top + 7, cellW, 4);
  }
}

function drawPixelAlien(ctx: CanvasRenderingContext2D, alien: SpaceAlien, pose: 0 | 1): void {
  const cx = alien.x;
  const cy = alien.y;
  const u = 3.2;

  ctx.save();
  ctx.translate(cx, cy);

  if (alien.tier === 2) {
    // Row 0 (30đ): Orchid-Rose Royal Squid Invader
    ctx.fillStyle = 'rgba(251, 113, 133, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FB7185';
    // Crown & head
    ctx.fillRect(-u * 1.5, -u * 3.5, u * 3, u * 1.2);
    ctx.fillRect(-u * 3, -u * 2.4, u * 6, u * 1.4);
    ctx.fillRect(-u * 4.2, -u * 1.1, u * 8.4, u * 2.6);
    // Highlight cap
    ctx.fillStyle = '#FDA4AF';
    ctx.fillRect(-u * 1.5, -u * 3.5, u * 3, u * 0.7);
    // Glowing cyan eyes
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-u * 2.4, -u * 0.6, u * 1.4, u * 1.4);
    ctx.fillRect(u * 1.0, -u * 0.6, u * 1.4, u * 1.4);
    ctx.fillStyle = '#67E8F9';
    ctx.fillRect(-u * 2.1, -u * 0.3, u * 0.7, u * 0.7);
    ctx.fillRect(u * 1.3, -u * 0.3, u * 0.7, u * 0.7);
    // Animated tentacles
    ctx.fillStyle = '#F43F5E';
    if (pose === 0) {
      ctx.fillRect(-u * 3.6, u * 1.5, u * 1.2, u * 1.8);
      ctx.fillRect(-u * 1.4, u * 1.5, u * 1.1, u * 2.1);
      ctx.fillRect(u * 0.3, u * 1.5, u * 1.1, u * 2.1);
      ctx.fillRect(u * 2.4, u * 1.5, u * 1.2, u * 1.8);
    } else {
      ctx.fillRect(-u * 4.4, u * 1.5, u * 1.2, u * 1.6);
      ctx.fillRect(-u * 2.0, u * 1.5, u * 1.1, u * 1.9);
      ctx.fillRect(u * 0.9, u * 1.5, u * 1.1, u * 1.9);
      ctx.fillRect(u * 3.2, u * 1.5, u * 1.2, u * 1.6);
    }
  } else if (alien.tier === 1) {
    // Row 1 (20đ): Sky-Cyan Neon Crab Invader
    ctx.fillStyle = 'rgba(34, 211, 238, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22D3EE';
    // Antennae
    ctx.fillRect(-u * 3.1, -u * 3.4, u * 1.1, u * 1.3);
    ctx.fillRect(u * 2.0, -u * 3.4, u * 1.1, u * 1.3);
    // Main shell
    ctx.fillRect(-u * 3.6, -u * 2.2, u * 7.2, u * 3.6);
    ctx.fillStyle = '#A5F3FC';
    ctx.fillRect(-u * 2.6, -u * 2.2, u * 5.2, u * 0.8);
    // Eyes
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-u * 2.2, -u * 1.0, u * 1.3, u * 1.3);
    ctx.fillRect(u * 0.9, -u * 1.0, u * 1.3, u * 1.3);
    // Snapping claws + legs
    ctx.fillStyle = '#06B6D4';
    if (pose === 0) {
      ctx.fillRect(-u * 4.8, -u * 2.0, u * 1.2, u * 2.6);
      ctx.fillRect(u * 3.6, -u * 2.0, u * 1.2, u * 2.6);
      ctx.fillRect(-u * 2.6, u * 1.4, u * 1.3, u * 1.8);
      ctx.fillRect(u * 1.3, u * 1.4, u * 1.3, u * 1.8);
    } else {
      ctx.fillRect(-u * 4.8, -u * 0.4, u * 1.2, u * 2.8);
      ctx.fillRect(u * 3.6, -u * 0.4, u * 1.2, u * 2.8);
      ctx.fillRect(-u * 3.2, u * 1.4, u * 1.3, u * 1.6);
      ctx.fillRect(u * 1.9, u * 1.4, u * 1.3, u * 1.6);
    }
  } else {
    // Rows 2-3 (10đ): Mint-Emerald Bouncy Octopus Invader
    ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#34D399';
    ctx.fillRect(-u * 2.8, -u * 2.8, u * 5.6, u * 1.2);
    ctx.fillRect(-u * 4.2, -u * 1.7, u * 8.4, u * 3.0);
    ctx.fillStyle = '#A7F3D0';
    ctx.fillRect(-u * 2.2, -u * 2.8, u * 4.4, u * 0.7);
    // Wide adorable eyes
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-u * 2.5, -u * 0.8, u * 1.5, u * 1.4);
    ctx.fillRect(u * 1.0, -u * 0.8, u * 1.5, u * 1.4);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-u * 2.2, -u * 0.5, u * 0.6, u * 0.6);
    ctx.fillRect(u * 1.3, -u * 0.5, u * 0.6, u * 0.6);
    // Dancing octopus legs
    ctx.fillStyle = '#10B981';
    if (pose === 0) {
      ctx.fillRect(-u * 3.6, u * 1.3, u * 1.4, u * 1.8);
      ctx.fillRect(-u * 0.7, u * 1.3, u * 1.4, u * 1.6);
      ctx.fillRect(u * 2.2, u * 1.3, u * 1.4, u * 1.8);
    } else {
      ctx.fillRect(-u * 4.4, u * 1.3, u * 1.4, u * 1.7);
      ctx.fillRect(-u * 1.5, u * 1.3, u * 1.2, u * 1.8);
      ctx.fillRect(u * 0.3, u * 1.3, u * 1.2, u * 1.8);
      ctx.fillRect(u * 3.0, u * 1.3, u * 1.4, u * 1.7);
    }
  }

  ctx.restore();
}

function drawGoldenUfo(ctx: CanvasRenderingContext2D, ufo: SpaceUfo, nowSec: number): void {
  if (!ufo.active) return;
  const cx = ufo.x;
  const cy = ufo.y;
  const pulse = 1 + Math.sin(nowSec * 12) * 0.06;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);

  // Shimmering gold outer halo
  ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 31, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glass turquoise dome
  ctx.fillStyle = '#67E8F9';
  ctx.beginPath();
  ctx.ellipse(0, -5, 13, 8.5, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ECFEFF';
  ctx.beginPath();
  ctx.ellipse(-4, -8, 4, 2, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Metallic golden saucer hull
  ctx.fillStyle = '#D97706';
  ctx.beginPath();
  ctx.ellipse(0, 2, 26, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.ellipse(0, 0, 25, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Blinking colorful runway LEDs
  const blink = Math.floor(nowSec * 10);
  const leds = [-16, -8, 0, 8, 16];
  leds.forEach((lx, idx) => {
    const lit = (blink + idx) % 2 === 0;
    ctx.fillStyle = lit ? '#FFFBEB' : '#FB7185';
    ctx.beginPath();
    ctx.arc(lx, 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

function drawPowerupCapsule(ctx: CanvasRenderingContext2D, p: SpacePowerup, nowSec: number): void {
  const pulse = 1 + Math.sin(nowSec * 11 + p.id) * 0.1;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(pulse, pulse);

  // Radiant golden-cyan aura
  ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();

  // Capsule shell
  ctx.fillStyle = '#F59E0B';
  drawRoundedRectPath(ctx, -11, -11, 22, 22, 7);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Crisp lightning bolt chevron inside
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(2, -7);
  ctx.lineTo(-5, 1);
  ctx.lineTo(0, 1);
  ctx.lineTo(-2, 7);
  ctx.lineTo(5, -1);
  ctx.lineTo(0, -1);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawLaserBolt(ctx: CanvasRenderingContext2D, bolt: SpaceLaserBolt): void {
  if (bolt.fromPlayer) {
    if (bolt.twin) {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.42)';
      ctx.fillRect(bolt.x - 4.5, bolt.y - 10, 9, 20);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(bolt.x - 2.3, bolt.y - 8, 4.6, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(bolt.x - 1, bolt.y - 7, 2, 13);
    } else {
      ctx.fillStyle = 'rgba(251, 113, 133, 0.38)';
      ctx.fillRect(bolt.x - 3.8, bolt.y - 8, 7.6, 17);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(bolt.x - 1.8, bolt.y - 7, 3.6, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(bolt.x - 0.8, bolt.y - 6, 1.6, 11);
    }
  } else {
    // Enemy plasma diamond bolt
    ctx.fillStyle = 'rgba(244, 63, 94, 0.36)';
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.moveTo(bolt.x, bolt.y - 7);
    ctx.lineTo(bolt.x + 4.5, bolt.y);
    ctx.lineTo(bolt.x, bolt.y + 8);
    ctx.lineTo(bolt.x - 4.5, bolt.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStarfighter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  recoil: number,
  invulnSec: number,
  twinLaserSec: number,
  nowSec: number
): void {
  const blinkingOff = invulnSec > 0 && Math.floor(nowSec * 16) % 2 === 0;
  const twinActive = twinLaserSec > 0;
  const halfW = SPACE_SHIP_W * 0.5;
  const halfH = SPACE_SHIP_H * 0.5;

  ctx.save();
  ctx.translate(x, y + recoil * 3.5);
  if (blinkingOff) ctx.globalAlpha = 0.38;

  // Radiant golden-cyan aura shield when Twin Laser is active
  if (twinActive) {
    const auraR = 29 + Math.sin(nowSec * 14) * 2.5;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 2, auraR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 2, auraR - 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pulsing plasma thruster exhaust
  const flameH = 9 + Math.sin(nowSec * 38) * 3.5;
  ctx.fillStyle = twinActive ? '#FACC15' : '#22D3EE';
  ctx.beginPath();
  ctx.moveTo(-7, halfH - 2);
  ctx.lineTo(0, halfH + flameH);
  ctx.lineTo(7, halfH - 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-3.2, halfH - 2);
  ctx.lineTo(0, halfH + flameH * 0.62);
  ctx.lineTo(3.2, halfH - 2);
  ctx.closePath();
  ctx.fill();

  // Wingtip laser cannons
  ctx.fillStyle = twinActive ? '#FACC15' : '#38BDF8';
  ctx.fillRect(-16, -halfH + 4, 4, 12);
  ctx.fillRect(12, -halfH + 4, 4, 12);

  // Swept rose-gold delta wings
  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.moveTo(0, -halfH - 2);
  ctx.lineTo(halfW, halfH - 1);
  ctx.lineTo(halfW - 6, halfH + 2);
  ctx.lineTo(8, halfH - 3);
  ctx.lineTo(-8, halfH - 3);
  ctx.lineTo(-halfW + 6, halfH + 2);
  ctx.lineTo(-halfW, halfH - 1);
  ctx.closePath();
  ctx.fill();

  // Wing accent highlights
  ctx.fillStyle = '#FDA4AF';
  ctx.beginPath();
  ctx.moveTo(-5, -3);
  ctx.lineTo(-halfW + 3, halfH - 2);
  ctx.lineTo(-halfW + 9, halfH - 2);
  ctx.lineTo(-4, 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(5, -3);
  ctx.lineTo(halfW - 3, halfH - 2);
  ctx.lineTo(halfW - 9, halfH - 2);
  ctx.lineTo(4, 2);
  ctx.closePath();
  ctx.fill();

  // Sleek white-silver center fuselage
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(0, -halfH - 5);
  ctx.lineTo(9, 2);
  ctx.lineTo(6.5, halfH);
  ctx.lineTo(-6.5, halfH);
  ctx.lineTo(-9, 2);
  ctx.closePath();
  ctx.fill();

  // Glass cyan cockpit canopy
  ctx.fillStyle = '#0EA5E9';
  ctx.beginPath();
  ctx.ellipse(0, -2, 4.4, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E0F2FE';
  ctx.beginPath();
  ctx.ellipse(-1.4, -4.5, 1.5, 3, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function SpaceInvadersGame({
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
}: SpaceInvadersGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<StarfieldCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 500,
    h: 352,
  });

  const durationSec = state.durationSec || state.settings.durationSec;
  const startLives = state.settings.lives;

  const myFrameRef = useRef<SpaceArenaFrame>(createSpaceArenaFrame(durationSec, startLives));
  const botFrameRef = useRef<SpaceArenaFrame>(createSpaceArenaFrame(durationSec, startLives));

  const pointerTargetXRef = useRef<number | null>(null);
  const keyDirRef = useRef<-1 | 0 | 1>(0);
  const manualFireHeldRef = useRef<boolean>(false);
  const pointerFireHeldRef = useRef<boolean>(false);
  const [autoFire, setAutoFire] = useState<boolean>(true);
  const autoFireRef = useRef<boolean>(true);
  autoFireRef.current = autoFire;

  const shipRecoilRef = useRef<number>(0);
  const shakeSecRef = useRef<number>(0);

  const sparksRef = useRef<SpaceSpark[]>([]);
  const popupsRef = useRef<SpacePopup[]>([]);

  const syncAccumMsRef = useRef<number>(0);
  const myFinReportedRef = useRef<boolean>(false);
  const botFinReportedRef = useRef<boolean>(false);
  const roundKeyRef = useRef<string>('');

  const stateRef = useRef<SpaceInvadersState>(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [botDifficulty, setBotDifficulty] = useState<SpaceBotDifficulty>('normal');
  const botDifficultyRef = useRef<SpaceBotDifficulty>('normal');
  botDifficultyRef.current = botDifficulty;

  const [callout, setCallout] = useState<CalloutRibbonState | null>(null);
  const calloutTimerRef = useRef<number | null>(null);

  const triggerCallout = useCallback((text: string, tone: CalloutRibbonState['tone']) => {
    setCallout({ key: Date.now() + Math.random(), text, tone });
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    calloutTimerRef.current = window.setTimeout(() => {
      calloutTimerRef.current = null;
      setCallout(null);
    }, 1400);
  }, []);

  const [hud, setHud] = useState<LiveSpaceHud>({
    timeLeftSec: durationSec,
    wave: 1,
    lives: startLives,
    twinLaserSec: 0,
    myFinished: false,
    myScore: 0,
    myAliens: 0,
    myUfos: 0,
    oppScore: 0,
    oppWave: 1,
    oppUfos: 0,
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

  const myPlayer = useMemo(
    () => getSpaceInvadersPlayer(state, myPlayerId) ?? state.players[0],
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
  });
  metaRef.current = {
    myId: myPlayer?.id ?? myPlayerId,
    oppId: opponent?.id ?? 'p2',
    shouldDriveBot,
  };

  const syncHudSnapshot = useCallback(() => {
    const f = myFrameRef.current;
    const bf = botFrameRef.current;
    const oppState = stateRef.current.players.find((p) => p.id === metaRef.current.oppId);
    setHud({
      timeLeftSec: Math.ceil(f.timeLeftSec),
      wave: f.wave,
      lives: f.lives,
      twinLaserSec: Math.ceil(f.twinLaserSec),
      myFinished: f.finished,
      myScore: f.score,
      myAliens: f.aliensDestroyed,
      myUfos: f.ufosHit,
      oppScore: metaRef.current.shouldDriveBot ? bf.score : oppState?.score ?? 0,
      oppWave: metaRef.current.shouldDriveBot ? bf.wave : oppState?.wave ?? 1,
      oppUfos: metaRef.current.shouldDriveBot ? bf.ufosHit : oppState?.ufosHit ?? 0,
    });
  }, []);

  // Reset local arenas cleanly whenever a new round starts
  const roundKey = `${state.roundNumber}-${state.phase}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      myFrameRef.current = createSpaceArenaFrame(durationSec, startLives);
      botFrameRef.current = createSpaceArenaFrame(durationSec, startLives);
      pointerTargetXRef.current = null;
      manualFireHeldRef.current = false;
      pointerFireHeldRef.current = false;
      shipRecoilRef.current = 0;
      shakeSecRef.current = 0;
      sparksRef.current = [];
      popupsRef.current = [];
      syncAccumMsRef.current = 0;
      myFinReportedRef.current = false;
      botFinReportedRef.current = false;
      setCallout(null);
      syncHudSnapshot();
      roundKeyRef.current = roundKey;
    } else if (state.phase !== 'playing') {
      roundKeyRef.current = roundKey;
    }
  }, [roundKey, state.phase, durationSec, startLives, syncHudSnapshot]);

  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    };
  }, []);

  // Fit 680:480 canvas maximally inside stage without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = SPACE_ARENA_W / SPACE_ARENA_H;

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

  // Desktop keyboard controls (Arrows / A-D to steer, Space / Up / W to fire)
  useEffect(() => {
    const held = { left: false, right: false };
    const syncDir = () => {
      keyDirRef.current = held.left && !held.right ? -1 : held.right && !held.left ? 1 : 0;
      if (keyDirRef.current !== 0) pointerTargetXRef.current = null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (stateRef.current.phase !== 'playing') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        held.left = true;
        syncDir();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        held.right = true;
        syncDir();
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        manualFireHeldRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        held.left = false;
        syncDir();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        held.right = false;
        syncDir();
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        manualFireHeldRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Victory confetti
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId === myPlayer?.id) {
      soundManager.playWin();
      confetti({
        particleCount: 90,
        spread: 76,
        origin: { y: 0.58 },
        colors: ['#FB7185', '#22D3EE', '#FACC15', '#34D399', '#A855F7'],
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

  // Unified 60fps Space Invaders simulation + opaque Canvas 2D renderer
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;

    const spawnSparks = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        if (sparksRef.current.length >= 40) break;
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const speed = 75 + Math.random() * 145;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 3 + Math.random() * 3.5,
          color,
          life: 0.34 + Math.random() * 0.18,
          maxLife: 0.52,
        });
      }
    };

    const spawnPopup = (x: number, y: number, text: string, color: string) => {
      popupsRef.current.push({
        x: Math.max(54, Math.min(SPACE_ARENA_W - 54, x)),
        y: Math.max(26, y - 10),
        text,
        color,
        life: 0.78,
        maxLife: 0.78,
      });
    };

    const renderArena = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const frame = myFrameRef.current;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || SPACE_ARENA_W));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || SPACE_ARENA_H));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(
        1,
        Math.min(Math.floor(SPACE_ARENA_W * maxDpr), Math.floor(cssW * maxDpr))
      );
      const targetH = Math.max(
        1,
        Math.min(Math.floor(SPACE_ARENA_H * maxDpr), Math.floor(cssH * maxDpr))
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
          canvas: buildStaticStarfieldCanvas(targetW, targetH),
          width: targetW,
          height: targetH,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit cached deep-space nebula starfield
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / SPACE_ARENA_W;
      const scaleY = targetH / SPACE_ARENA_H;
      let shakeX = 0;
      let shakeY = 0;
      if (shakeSecRef.current > 0) {
        const amp = Math.min(7, shakeSecRef.current * 28);
        shakeX = (Math.random() * 2 - 1) * amp;
        shakeY = (Math.random() * 2 - 1) * amp;
      }
      ctx.setTransform(scaleX, 0, 0, scaleY, shakeX * scaleX, shakeY * scaleY);

      // Live twinkling hero stars
      for (const st of TWINKLE_STARS) {
        const a = 0.28 + (Math.sin(nowSec * st.speed + st.phase) + 1) * 0.36;
        ctx.globalAlpha = a;
        ctx.fillStyle = st.color;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Subtle golden border pulse during Twin Laser overdrive
      if (frame.twinLaserSec > 0) {
        const alpha = 0.34 + Math.sin(nowSec * 12) * 0.18;
        ctx.strokeStyle = `rgba(250, 204, 21, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 7;
        ctx.strokeRect(3.5, 3.5, SPACE_ARENA_W - 7, SPACE_ARENA_H - 7);
      }

      // Golden Bonus UFO Saucer
      if (frame.ufo.active) {
        drawGoldenUfo(ctx, frame.ufo, nowSec);
      }

      // 4x8 Marching Alien Formation
      const pose: 0 | 1 = Math.floor(frame.alienAnimPhase) % 2 === 0 ? 0 : 1;
      for (const alien of frame.aliens) {
        if (!alien.alive) continue;
        drawPixelAlien(ctx, alien, pose);
      }

      // 3 Destructible Energy Shields
      for (const sh of frame.shields) {
        drawEnergyShield(ctx, sh);
      }

      // Falling Twin Laser Powerup Capsules
      for (const p of frame.powerups) {
        drawPowerupCapsule(ctx, p, nowSec);
      }

      // Player & Enemy Laser Bolts
      for (const bolt of frame.bolts) {
        drawLaserBolt(ctx, bolt);
      }

      // Player Starfighter
      if (frame.lives > 0) {
        drawStarfighter(
          ctx,
          frame.shipX,
          frame.shipY,
          shipRecoilRef.current,
          frame.invulnSec,
          frame.twinLaserSec,
          nowSec
        );
      }

      // Arcade geometric explosion sparks
      for (const sp of sparksRef.current) {
        const ratio = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = ratio;
        ctx.fillStyle = sp.color;
        const sz = sp.size * (0.4 + ratio * 0.6);
        ctx.fillRect(sp.x - sz * 0.5, sp.y - sz * 0.5, sz, sz);
        ctx.restore();
      }

      // Floating score popups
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

      if (shakeSecRef.current > 0) shakeSecRef.current = Math.max(0, shakeSecRef.current - dtSec);
      if (shipRecoilRef.current > 0) {
        shipRecoilRef.current = Math.max(0, shipRecoilRef.current - dtSec * 8);
      }

      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.x += sp.vx * dtSec;
        sp.y += sp.vy * dtSec;
        sp.vx *= 0.96;
        sp.vy *= 0.96;
        sp.life -= dtSec;
        if (sp.life <= 0) sparksRef.current.splice(i, 1);
      }
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 44 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      if (stateRef.current.phase === 'playing') {
        const shouldFire =
          autoFireRef.current || manualFireHeldRef.current || pointerFireHeldRef.current;

        const nextMy = stepSpaceArenaFrame(
          myFrameRef.current,
          {
            targetShipX: pointerTargetXRef.current ?? undefined,
            moveDir: keyDirRef.current,
            fire: shouldFire,
          },
          dtSec
        );
        myFrameRef.current = nextMy;

        // Handle combat events, FX, SFX, and 1.4s Callout Ribbons
        for (const ev of nextMy.events) {
          if (ev.kind === 'player_fire') {
            shipRecoilRef.current = 1;
          } else if (ev.kind === 'alien_hit') {
            soundManager.playCoin();
            spawnSparks(ev.x, ev.y, ev.color ?? '#22D3EE', 9);
            spawnPopup(ev.x, ev.y, `+${ev.points ?? 10}`, ev.color ?? '#FFFFFF');
          } else if (ev.kind === 'ufo_hit') {
            soundManager.playBigHit();
            spawnSparks(ev.x, ev.y, '#FACC15', 16);
            spawnPopup(ev.x, ev.y, `+${ev.points ?? 50} 🛸`, '#FEF08A');
            triggerCallout('🛸 HẠ UFO +50Đ!', 'gold');
          } else if (ev.kind === 'powerup_catch') {
            soundManager.playCorrect();
            spawnSparks(ev.x, ev.y, '#22D3EE', 14);
            spawnPopup(ev.x, ev.y, '⚡ ĐẠN ĐÔI!', '#67E8F9');
            triggerCallout('⚡ ĐẠN ĐÔI LASER!', 'cyan');
          } else if (ev.kind === 'wave_clear') {
            soundManager.playBigHit();
            spawnSparks(SPACE_ARENA_W * 0.5, 160, '#FB7185', 18);
            spawnPopup(SPACE_ARENA_W * 0.5, 150, `+${ev.points ?? 100} 🚀`, '#FBCFE8');
            triggerCallout(`🚀 QUA ĐỢT #${nextMy.wave} (+100Đ)!`, 'rose');
          } else if (ev.kind === 'player_hit') {
            shakeSecRef.current = 0.24;
            soundManager.playAlert();
            spawnSparks(ev.x, ev.y, '#F43F5E', 16);
            spawnPopup(ev.x, ev.y - 12, '💥 -1 ♥', '#FDA4AF');
          }
        }

        // Step live Rival Bot cleanly in parallel
        if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
          const botInput = computeSpaceBotInput(botFrameRef.current, botDifficultyRef.current);
          botFrameRef.current = stepSpaceArenaFrame(botFrameRef.current, botInput, dtSec);
        }

        // Periodic live score sync (every 1.8s)
        syncAccumMsRef.current += dtMs;
        if (syncAccumMsRef.current >= 1800) {
          syncAccumMsRef.current = 0;
          if (!nextMy.finished) {
            void onActionRef.current({
              type: 'REPORT_SCORE',
              playerId: metaRef.current.myId,
              score: nextMy.score,
              aliensDestroyed: nextMy.aliensDestroyed,
              ufosHit: nextMy.ufosHit,
              wave: nextMy.wave,
              lives: nextMy.lives,
            });
          }
          if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
            const bf = botFrameRef.current;
            void onActionRef.current({
              type: 'REPORT_SCORE',
              playerId: metaRef.current.oppId,
              score: bf.score,
              aliensDestroyed: bf.aliensDestroyed,
              ufosHit: bf.ufosHit,
              wave: bf.wave,
              lives: bf.lives,
            });
          }
        }

        // Finalize mission cleanly when clock expires or lives reach 0
        if (nextMy.finished && !myFinReportedRef.current) {
          myFinReportedRef.current = true;
          void onActionRef.current({
            type: 'FINISH_MISSION',
            playerId: metaRef.current.myId,
            score: nextMy.score,
            aliensDestroyed: nextMy.aliensDestroyed,
            ufosHit: nextMy.ufosHit,
            wave: nextMy.wave,
            lives: nextMy.lives,
          });

          // If solo vs Bot and human ended early (0 lives), fast-finish Bot simulation fairly
          if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
            let guard = 0;
            while (!botFrameRef.current.finished && guard < 1800) {
              const botInput = computeSpaceBotInput(botFrameRef.current, botDifficultyRef.current);
              botFrameRef.current = stepSpaceArenaFrame(botFrameRef.current, botInput, 1 / 30);
              guard += 1;
            }
          }
        }

        if (
          metaRef.current.shouldDriveBot &&
          botFrameRef.current.finished &&
          !botFinReportedRef.current
        ) {
          botFinReportedRef.current = true;
          const bf = botFrameRef.current;
          void onActionRef.current({
            type: 'FINISH_MISSION',
            playerId: metaRef.current.oppId,
            score: bf.score,
            aliensDestroyed: bf.aliensDestroyed,
            ufosHit: bf.ufosHit,
            wave: bf.wave,
            lives: bf.lives,
          });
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
  }, [syncHudSnapshot, triggerCallout]);

  // Smooth touch-drag / pointer steering on canvas
  const updatePointerX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    pointerTargetXRef.current = ((clientX - rect.left) / rect.width) * SPACE_ARENA_W;
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    pointerFireHeldRef.current = true;
    updatePointerX(e.clientX);
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.buttons === 0 && e.pointerType === 'touch') return;
    updatePointerX(e.clientX);
  };

  const handleCanvasPointerUp = () => {
    pointerFireHeldRef.current = false;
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

  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'bear');
  const oppAvatar = getAvatarById(opponent?.avatarId ?? 'cat');
  const winnerPlayer = state.winnerId ? getSpaceInvadersPlayer(state, state.winnerId) : null;
  const maxRaceScore = Math.max(250, hud.myScore, hud.oppScore);
  const myPct = Math.min(100, Math.round((hud.myScore / maxRaceScore) * 100));
  const oppPct = Math.min(100, Math.round((hud.oppScore / maxRaceScore) * 100));
  const twinActive = hud.twinLaserSec > 0;

  return (
    <GameChromeV3
      preset="neon_arena"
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
          <span className="text-[11px] sm:text-xs font-extrabold tracking-tight text-cyan-200 truncate">
            🚀 Bắn Phi Thuyền #{snapshot.roomCode}
          </span>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Sao chép link mời"
              aria-label="Sao chép link mời"
              className="hidden md:flex items-center gap-1 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/35 border border-cyan-300/40 px-2 py-0.5 text-[10px] font-bold text-cyan-100"
            >
              {copiedInvite ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              {copiedInvite ? 'Đã chép' : 'Mời'}
            </button>
          )}
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-slate-900/85 border border-white/15 px-2.5 py-0.5 text-[11px] font-extrabold">
          <span className="text-rose-200 truncate max-w-[64px] sm:max-w-[92px]">
            {myAvatar.emoji} {myPlayer?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-rose-500/30 text-amber-200 tabular-nums leading-none">
            {hud.myScore}
          </span>
          <span className="text-slate-400">–</span>
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/30 text-cyan-200 tabular-nums leading-none">
            {hud.oppScore}
          </span>
          <span className="text-cyan-200 truncate max-w-[64px] sm:max-w-[92px]">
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
            title="Luật chơi Bắn Phi Thuyền Đôi"
            aria-label="Luật chơi Bắn Phi Thuyền Đôi"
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
      {/* Main Zero-Scroll Landscape Space Arena + Live Rival Scoreboard */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Deep-Space Starfighter Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className={`relative rounded-2xl overflow-hidden border-2 shadow-2xl bg-[#050816] ${
              twinActive ? 'border-amber-300' : 'border-cyan-400/50'
            }`}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
              className="block w-full h-full touch-none select-none cursor-crosshair"
              aria-label="Sân chiến đấu Bắn Phi Thuyền Đôi 60fps"
            />

            {/* 1.4s Dramatic Zero-Blur Callout Ribbon */}
            {callout !== null && (
              <div
                key={callout.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-5 py-2 text-center font-black text-sm sm:text-lg text-white shadow-2xl whitespace-nowrap anim-tile-pop ${
                  callout.tone === 'gold'
                    ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500'
                    : callout.tone === 'cyan'
                    ? 'bg-gradient-to-r from-cyan-500 via-sky-500 to-indigo-500'
                    : 'bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600'
                }`}
              >
                {callout.text}
              </div>
            )}

            {/* Waiting for Partner Badge when player finished early in PvP */}
            {state.phase === 'playing' && hud.myFinished && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 p-3">
                <div className="rounded-2xl bg-slate-900 border border-cyan-400/50 px-4 py-3 text-center shadow-2xl">
                  <div className="text-sm sm:text-base font-black text-cyan-200">
                    🚀 Đã chốt {hud.myScore} điểm!
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    Đang chờ {opponent?.name ?? 'đối thủ'} hoàn thành chiến dịch...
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

        {/* RIGHT HUD: Clock + Wave + Lives + Rival Race + Flight Controls */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[184px] sm:w-[222px] lg:w-[258px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Countdown + Wave + Lives Card */}
          <div
            className={`shrink-0 rounded-xl border px-2.5 py-1.5 flex items-center justify-between ${
              twinActive
                ? 'bg-gradient-to-r from-amber-500/35 to-cyan-600/35 border-amber-300 animate-pulse'
                : 'bg-slate-900/90 border-white/15'
            }`}
          >
            <div>
              <div className="text-[9px] uppercase tracking-wider font-extrabold text-slate-300">
                {twinActive ? `⚡ ĐẠN ĐÔI ${hud.twinLaserSec}s` : '⏱️ Thời gian'}
              </div>
              <div
                className={`text-lg sm:text-2xl font-black tabular-nums leading-tight ${
                  twinActive ? 'text-amber-200' : 'text-white'
                }`}
              >
                {hud.timeLeftSec}s
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-black text-cyan-300 leading-tight">
                Đợt #{hud.wave}
              </div>
              <div
                className="text-xs sm:text-sm tracking-widest mt-0.5 leading-none"
                aria-label={`Còn ${hud.lives} mạng`}
              >
                {Array.from({ length: startLives }, (_, i) => (
                  <span key={i} className={i < hud.lives ? 'text-rose-400' : 'text-slate-600'}>
                    ♥
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Live Rival Score Race Panel */}
          <div className="rounded-xl bg-slate-900/90 border border-white/15 p-2 flex flex-col gap-1.5 shrink-0">
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className="text-rose-200 truncate">
                  {myAvatar.emoji} {myPlayer?.name}
                </span>
                <span className="text-amber-300 tabular-nums shrink-0">{hud.myScore}đ</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 transition-all duration-200"
                  style={{ width: `${myPct}%` }}
                />
              </div>
            </div>
            <div className="space-y-0.5 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className="text-cyan-200 truncate">
                  {opponentIsBot ? '🤖' : oppAvatar.emoji} {opponent?.name}
                </span>
                <span className="text-cyan-300 tabular-nums shrink-0">
                  {hud.oppScore}đ · Đ{hud.oppWave}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-sky-300 transition-all duration-200"
                  style={{ width: `${oppPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Bot Difficulty Toggle */}
          {opponentIsBot && (
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900/90 border border-white/15 p-1 shrink-0">
              {(['easy', 'normal', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setBotDifficulty(diff)}
                  className={`rounded-lg py-0.5 text-[10px] font-extrabold transition-colors ${
                    botDifficulty === diff
                      ? 'bg-gradient-to-r from-cyan-400 to-amber-300 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          )}

          {/* Flight Steering + Turbo Laser Fire Controls */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Lái phi thuyền sang trái"
                onPointerDown={(e) => {
                  e.preventDefault();
                  pointerTargetXRef.current = null;
                  keyDirRef.current = -1;
                }}
                onPointerUp={() => {
                  if (keyDirRef.current === -1) keyDirRef.current = 0;
                }}
                onPointerCancel={() => {
                  if (keyDirRef.current === -1) keyDirRef.current = 0;
                }}
                onPointerLeave={() => {
                  if (keyDirRef.current === -1) keyDirRef.current = 0;
                }}
                className="touch-none select-none flex-1 h-10 sm:h-12 rounded-xl bg-slate-800/95 hover:bg-slate-700 active:scale-95 border border-white/20 text-lg font-black text-white flex items-center justify-center"
              >
                ◀
              </button>
              <button
                type="button"
                aria-label="Lái phi thuyền sang phải"
                onPointerDown={(e) => {
                  e.preventDefault();
                  pointerTargetXRef.current = null;
                  keyDirRef.current = 1;
                }}
                onPointerUp={() => {
                  if (keyDirRef.current === 1) keyDirRef.current = 0;
                }}
                onPointerCancel={() => {
                  if (keyDirRef.current === 1) keyDirRef.current = 0;
                }}
                onPointerLeave={() => {
                  if (keyDirRef.current === 1) keyDirRef.current = 0;
                }}
                className="touch-none select-none flex-1 h-10 sm:h-12 rounded-xl bg-slate-800/95 hover:bg-slate-700 active:scale-95 border border-white/20 text-lg font-black text-white flex items-center justify-center"
              >
                ▶
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Bắn laser nhanh"
                onPointerDown={(e) => {
                  e.preventDefault();
                  manualFireHeldRef.current = true;
                }}
                onPointerUp={() => {
                  manualFireHeldRef.current = false;
                }}
                onPointerCancel={() => {
                  manualFireHeldRef.current = false;
                }}
                onPointerLeave={() => {
                  manualFireHeldRef.current = false;
                }}
                className={`touch-none select-none flex-1 h-8 sm:h-9 rounded-xl font-black text-[11px] sm:text-xs active:scale-95 transition-transform flex items-center justify-center gap-1 ${
                  twinActive
                    ? 'bg-gradient-to-r from-amber-400 to-cyan-300 text-slate-950'
                    : 'bg-gradient-to-r from-rose-500 to-pink-500 text-white border border-rose-300/50'
                }`}
              >
                ⚡ Bắn Nhanh
              </button>
              <button
                type="button"
                onClick={() => setAutoFire((v) => !v)}
                title="Bật hoặc tắt chế độ tự động bắn"
                className={`h-8 sm:h-9 px-2 rounded-xl border text-[10px] font-extrabold shrink-0 transition-colors ${
                  autoFire
                    ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                    : 'bg-slate-900 border-white/15 text-slate-400'
                }`}
              >
                {autoFire ? 'Tự bắn' : 'Thủ công'}
              </button>
            </div>
          </div>

          {/* Target Score Legend + Quick Reactions */}
          <div className="flex flex-col gap-1 shrink-0">
            <div className="rounded-lg bg-slate-950/85 border border-white/10 px-1.5 py-1 text-[9px] font-bold text-slate-200 flex items-center justify-between">
              <span>👾10–30</span>
              <span className="text-amber-300">🛸+50</span>
              <span className="text-cyan-300">⚡Đôi</span>
            </div>
            <div className="rounded-xl bg-slate-900/85 border border-white/10 p-1 grid grid-cols-4 gap-1">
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
          </div>
        </section>

        {/* GAME OVER OVERLAY (centered, clear of bottom-right Dare Wheel) */}
        {state.phase === 'game_over' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3">
            <div className="w-full max-w-[368px] rounded-2xl bg-slate-900 border border-cyan-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Là Anh Hùng Ngân Hà!'
                  : `${winnerPlayer?.name ?? 'Đối thủ'} Chiến Thắng!`}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>

              <div className="my-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-950/85 border border-rose-400/30 p-2">
                  <div className="font-bold text-rose-300 truncate">{myPlayer?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {myPlayer?.score ?? hud.myScore}đ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Đợt #{myPlayer?.wave ?? hud.wave} · 🛸 {myPlayer?.ufosHit ?? hud.myUfos}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-cyan-400/30 p-2">
                  <div className="font-bold text-cyan-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.score ?? hud.oppScore}đ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Đợt #{opponent?.wave ?? hud.oppWave} · 🛸 {opponent?.ufosHit ?? hud.oppUfos}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-300 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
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
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-cyan-400/40 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-cyan-200">
                🚀 Luật Chơi Bắn Phi Thuyền Đôi 60fps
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
                <strong className="text-cyan-300">1. Chiến dịch {durationSec} giây:</strong> Kéo phi
                thuyền trực tiếp trên màn hình (hoặc phím <strong>← → / A D</strong>,{' '}
                <strong>Space</strong>) để tiêu diệt hạm đội quái hành tinh nhiều điểm hơn đối thủ!
              </li>
              <li>
                <strong className="text-amber-300">2. Bảng điểm:</strong> Quái xanh{' '}
                <strong>+10đ</strong>, Quái cua xanh lam <strong>+20đ</strong>, Quái hồng vương miện{' '}
                <strong>+30đ</strong>, Quét sạch cả đợt <strong>+100đ</strong>!
              </li>
              <li>
                <strong className="text-yellow-300">3. 🛸 UFO Vàng &amp; ⚡ Đạn Đôi:</strong> Bắn hạ
                UFO bay ngang nhận ngay <strong>+50đ</strong> và thả viên năng lượng{' '}
                <strong>⚡ Đạn Đôi Laser</strong> siêu mạnh trong 7 giây!
              </li>
              <li>
                <strong className="text-rose-300">4. Lá chắn &amp; ♥ Mạng sống:</strong> Núp sau 3
                lá chắn năng lượng để chặn đạn địch. Mỗi phi công có{' '}
                <strong>{startLives} mạng ♥</strong>!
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
                      ? 'bg-cyan-400 text-slate-950'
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
                      ? 'bg-cyan-400 text-slate-950'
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
                      Chưa có tin nhắn nào. Cổ vũ đồng đội bắn hạ UFO vàng nhé!
                    </div>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div
                        key={msg.id}
                        className="rounded-xl bg-slate-800/80 border border-white/10 px-2.5 py-1.5 text-xs"
                      >
                        <div className="font-bold text-cyan-300 text-[10px]">{msg.senderName}</div>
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
                    className="flex-1 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    type="submit"
                    aria-label="Gửi tin nhắn"
                    className="px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black flex items-center justify-center"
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
