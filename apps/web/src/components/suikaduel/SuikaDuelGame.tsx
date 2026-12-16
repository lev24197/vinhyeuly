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
  SUIKA_BOX_HEIGHT,
  SUIKA_BOX_WIDTH,
  SUIKA_DANGER_Y,
  SUIKA_DROP_Y,
  SUIKA_FRUIT_TIERS,
  SUIKA_MAX_TIER,
  SUIKA_OVERFLOW_LIMIT_SECONDS,
  chooseSuikaBotDropX,
  createSuikaBoxFrame,
  dropFruitInBox,
  rollNextSuikaTier,
  stepSuikaBoxPhysics,
  type SuikaBoxFrame,
  type SuikaDuelAction,
  type SuikaDuelState,
  type SuikaFruitTier,
} from '../../../../../packages/shared/src/games/suikaduel/index';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RefreshCw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { getCanvas2DMaxDpr } from '../../three/quality';
import { GameChromeV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface SuikaDuelGameProps {
  snapshot: RoomSnapshot;
  state: SuikaDuelState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: SuikaDuelAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

// Virtual stage geometry (fits both crates + evolution strip cleanly on 844x390 & 667x375)
const STAGE_W = 616;
const STAGE_H = 446;

// Main player fruit crate (left)
const MAIN_X0 = 20;
const MAIN_Y0 = 50;
const MAIN_W = SUIKA_BOX_WIDTH; // 300
const MAIN_H = SUIKA_BOX_HEIGHT; // 380

// Rival / Bot fruit crate (right, 0.72x scale)
const RIVAL_SCALE = 0.72;
const RIVAL_W = Math.round(SUIKA_BOX_WIDTH * RIVAL_SCALE); // 216
const RIVAL_H = Math.round(SUIKA_BOX_HEIGHT * RIVAL_SCALE); // 274
const RIVAL_X0 = 374;
const RIVAL_Y0 = 84;

const SPRITE_SIZE = 160;
const SPRITE_RADIUS_RATIO = 66 / 80; // 0.825 — leaves clean top padding for stems/leaves/crown
const DROP_COOLDOWN_SEC = 0.42;
const BOT_DROP_INTERVAL_SEC = 1.38;

interface JuiceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

interface HaloRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function createKawaiiFruitSprite(tier: SuikaFruitTier): HTMLCanvasElement {
  const def = SUIKA_FRUIT_TIERS[tier];
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cx = SPRITE_SIZE * 0.5;
  const cy = SPRITE_SIZE * 0.5 + 3;
  const r = SPRITE_SIZE * 0.5 * SPRITE_RADIUS_RATIO;

  // 1. Top decorative stem / leaf / crown behind or atop the fruit
  ctx.save();
  if (tier === 0) {
    // Cherry stem + mini leaf
    ctx.strokeStyle = '#65A30D';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r + 4);
    ctx.quadraticCurveTo(cx + 4, cy - r - 10, cx + 16, cy - r - 12);
    ctx.stroke();

    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.ellipse(cx + 12, cy - r - 6, 11, 5.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (tier === 1) {
    // Strawberry leafy calyx crown
    ctx.fillStyle = '#22C55E';
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(cx + i * 11, cy - r + 3, 9, 5, i * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tier === 3 || tier === 5 || tier === 6) {
    // Orange / Apple / Pear woody stem + green leaf
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r + 5);
    ctx.lineTo(cx + 3, cy - r - 9);
    ctx.stroke();

    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.ellipse(cx + 14, cy - r - 3, 12, 6, -0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (tier === 7) {
    // Pineapple spiky leafy crown
    ctx.fillStyle = '#16A34A';
    const spikes = [-20, -10, 0, 10, 20];
    for (const sx of spikes) {
      ctx.beginPath();
      ctx.moveTo(cx + sx - 7, cy - r + 8);
      ctx.lineTo(cx + sx * 1.15, cy - r - 11 + Math.abs(sx) * 0.22);
      ctx.lineTo(cx + sx + 7, cy - r + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // 2. Main spherical body gradient
  const grad = ctx.createRadialGradient(
    cx - r * 0.34,
    cy - r * 0.34,
    r * 0.1,
    cx,
    cy,
    r
  );
  grad.addColorStop(0, def.colorLight);
  grad.addColorStop(0.58, def.colorMid);
  grad.addColorStop(1, def.colorDark);

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // 3. Fruit-specific clipped skin patterns
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.clip();

  if (tier === 1) {
    // Strawberry seeds
    ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
    const seeds = [
      [-34, -14],
      [34, -14],
      [-26, 28],
      [26, 28],
      [0, 42],
      [-40, 10],
      [40, 10],
    ];
    for (const [sx, sy] of seeds) {
      ctx.beginPath();
      ctx.ellipse(cx + sx, cy + sy, 2.8, 4.2, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tier === 2) {
    // Grape cluster shine bubbles
    ctx.fillStyle = 'rgba(233, 213, 255, 0.25)';
    for (const [gx, gy, gr] of [
      [-28, -24, 18],
      [26, -20, 16],
      [-30, 24, 16],
      [28, 22, 18],
    ]) {
      ctx.beginPath();
      ctx.arc(cx + gx, cy + gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tier === 4) {
    // Peach rosy bottom blush + subtle dimple
    const blush = ctx.createRadialGradient(cx, cy - r * 0.55, 4, cx, cy - r * 0.55, r * 0.9);
    blush.addColorStop(0, 'rgba(255, 237, 213, 0.55)');
    blush.addColorStop(1, 'rgba(255, 237, 213, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  } else if (tier === 7) {
    // Pineapple diagonal lattice lines
    ctx.strokeStyle = 'rgba(133, 77, 14, 0.28)';
    ctx.lineWidth = 3;
    for (let d = -r * 1.5; d <= r * 1.5; d += 24) {
      ctx.beginPath();
      ctx.moveTo(cx + d - r, cy - r);
      ctx.lineTo(cx + d + r, cy + r);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + d + r, cy - r);
      ctx.lineTo(cx + d - r, cy + r);
      ctx.stroke();
    }
  } else if (tier === 8) {
    // Watermelon dark forest wavy vertical stripes
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    const stripeOffsets = [-42, -16, 16, 42];
    for (const ox of stripeOffsets) {
      ctx.beginPath();
      ctx.moveTo(cx + ox * 0.65, cy - r - 4);
      ctx.quadraticCurveTo(cx + ox * 1.25, cy, cx + ox * 0.65, cy + r + 4);
      ctx.stroke();
    }
    // Inner glowing lime ring
    ctx.strokeStyle = 'rgba(187, 247, 208, 0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Crisp outer rim & glossy crescent specular highlight
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = def.rimColor;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.save();
  ctx.translate(cx - r * 0.34, cy - r * 0.36);
  ctx.rotate(-0.62);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.25, r * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 5. Kawaii smiling face (eyes, sparkle dots, blush cheeks, happy mouth)
  const eyeY = cy + r * 0.02;
  const eyeOffsetX = r * 0.28;
  const eyeR = Math.max(5.5, r * 0.1);

  // Rosy blush cheeks
  ctx.fillStyle = tier === 8 ? 'rgba(251, 113, 133, 0.68)' : 'rgba(255, 160, 185, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - eyeOffsetX - eyeR * 0.7, eyeY + eyeR * 1.15, eyeR * 1.25, eyeR * 0.68, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + eyeOffsetX + eyeR * 0.7, eyeY + eyeR * 1.15, eyeR * 1.25, eyeR * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute espresso eyes
  ctx.fillStyle = '#29150E';
  ctx.beginPath();
  ctx.arc(cx - eyeOffsetX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.arc(cx + eyeOffsetX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();

  // White sparkle highlight inside each eye
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx - eyeOffsetX - eyeR * 0.32, eyeY - eyeR * 0.32, eyeR * 0.38, 0, Math.PI * 2);
  ctx.arc(cx + eyeOffsetX - eyeR * 0.32, eyeY - eyeR * 0.32, eyeR * 0.38, 0, Math.PI * 2);
  ctx.fill();

  // Cute smile
  ctx.strokeStyle = '#29150E';
  ctx.lineWidth = Math.max(3.2, r * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (tier >= 6) {
    // Big joyful open grin for big fruits (Pear, Pineapple, Watermelon)
    ctx.arc(cx, eyeY + eyeR * 0.9, eyeR * 1.35, 0.15 * Math.PI, 0.85 * Math.PI);
  } else {
    // Sweet tiny smile
    ctx.arc(cx, eyeY + eyeR * 0.75, eyeR * 1.0, 0.18 * Math.PI, 0.82 * Math.PI);
  }
  ctx.stroke();

  return canvas;
}

function createKawaiiFruitSpriteCache(): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  for (let t = 0; t <= SUIKA_MAX_TIER; t += 1) {
    sprites.push(createKawaiiFruitSprite(t as SuikaFruitTier));
  }
  return sprites;
}

function drawWoodenCrate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  frameThickness: number
) {
  // Warm parchment fruit-crate interior so glossy kawaii fruits pop vividly
  const innerGrad = ctx.createLinearGradient(x, y, x, y + h);
  innerGrad.addColorStop(0, '#FFF8EE');
  innerGrad.addColorStop(0.65, '#FDF0DC');
  innerGrad.addColorStop(1, '#F8E1BF');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(x, y, w, h);

  // Subtle horizontal wood-slat tint bands inside crate
  ctx.fillStyle = 'rgba(180, 120, 60, 0.055)';
  const bandStep = Math.max(24, Math.round(h / 9));
  for (let by = y + bandStep; by < y + h; by += bandStep * 2) {
    ctx.fillRect(x, by, w, bandStep);
  }

  // Outer honey-oak wood walls (left, right, bottom)
  const woodGrad = ctx.createLinearGradient(x - frameThickness, y, x + w + frameThickness, y + h);
  woodGrad.addColorStop(0, '#D97706');
  woodGrad.addColorStop(0.5, '#B45309');
  woodGrad.addColorStop(1, '#78350F');
  ctx.fillStyle = woodGrad;

  // Left plank
  ctx.fillRect(x - frameThickness, y - 2, frameThickness, h + frameThickness + 2);
  // Right plank
  ctx.fillRect(x + w, y - 2, frameThickness, h + frameThickness + 2);
  // Bottom plank
  ctx.fillRect(x - frameThickness, y + h, w + frameThickness * 2, frameThickness);

  // Crisp inner amber highlight rim
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - frameThickness + 1, y - 2);
  ctx.lineTo(x - frameThickness + 1, y + h + frameThickness - 1);
  ctx.lineTo(x + w + frameThickness - 1, y + h + frameThickness - 1);
  ctx.lineTo(x + w + frameThickness - 1, y - 2);
  ctx.stroke();

  // Inner dark crate border
  ctx.strokeStyle = 'rgba(92, 42, 12, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y);
  ctx.stroke();

  // Cute brass corner nails
  ctx.fillStyle = '#FCD34D';
  const nailOffsets = [
    [x - frameThickness * 0.5, y + h + frameThickness * 0.5],
    [x + w + frameThickness * 0.5, y + h + frameThickness * 0.5],
    [x - frameThickness * 0.5, y + 10],
    [x + w + frameThickness * 0.5, y + 10],
  ];
  for (const [nx, ny] of nailOffsets) {
    ctx.beginPath();
    ctx.arc(nx, ny, Math.max(1.8, frameThickness * 0.24), 0, Math.PI * 2);
    ctx.fill();
  }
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

function buildSuikaBackdropCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = STAGE_W;
  canvas.height = STAGE_H;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return canvas;

  // Warm orchard twilight wood-table background
  const bg = ctx.createLinearGradient(0, 0, STAGE_W, STAGE_H);
  bg.addColorStop(0, '#2C1810');
  bg.addColorStop(0.45, '#3E2216');
  bg.addColorStop(1, '#1F110B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  // Subtle decorative ambient glows (simple radial fills)
  const glow1 = ctx.createRadialGradient(170, 90, 12, 170, 90, 210);
  glow1.addColorStop(0, 'rgba(251, 146, 60, 0.16)');
  glow1.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  const glow2 = ctx.createRadialGradient(485, 200, 12, 485, 200, 175);
  glow2.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
  glow2.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  // Main Player wooden crate (left)
  drawWoodenCrate(ctx, MAIN_X0, MAIN_Y0, MAIN_W, MAIN_H, 8);

  // Rival / Bot wooden crate (right)
  drawWoodenCrate(ctx, RIVAL_X0, RIVAL_Y0, RIVAL_W, RIVAL_H, 6);

  // Evolution legend card backdrop below rival crate
  ctx.fillStyle = 'rgba(255, 248, 238, 0.08)';
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)';
  ctx.lineWidth = 1;
  drawRoundedRectPath(ctx, 354, 372, 248, 64, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VÒNG TIẾN HÓA HOA QUẢ', 478, 385);

  return canvas;
}

function findLandingPreviewY(frame: SuikaBoxFrame, dropX: number, radius: number): number {
  let landY = frame.height - radius;
  for (let i = 0; i < frame.bodies.length; i += 1) {
    const b = frame.bodies[i];
    const sumR = radius + b.radius;
    const dx = Math.abs(b.x - dropX);
    if (dx < sumR - 0.5) {
      const dy = Math.sqrt(Math.max(0, sumR * sumR - dx * dx));
      const contactY = b.y - dy;
      if (contactY < landY) {
        landY = contactY;
      }
    }
  }
  return Math.max(SUIKA_DROP_Y, landY);
}

export function SuikaDuelGame({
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
}: SuikaDuelGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1] ?? state.players[0],
    [state.players, myPlayer?.id]
  );

  const isLocalHotseat = mode === 'local' && Boolean(rivalPlayer && !rivalPlayer.isBot);

  const [heldTierUi, setHeldTierUi] = useState<SuikaFruitTier>(0);
  const [nextTierUi, setNextTierUi] = useState<SuikaFruitTier>(1);
  const [dangerUi, setDangerUi] = useState(false);
  const dangerUiRef = useRef(false);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<ReactionEvent[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const dprRef = useRef<number>(1);
  const spritesRef = useRef<HTMLCanvasElement[] | null>(null);
  const backdropRef = useRef<HTMLCanvasElement | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const myPlayerRef = useRef(myPlayer);
  myPlayerRef.current = myPlayer;
  const rivalPlayerRef = useRef(rivalPlayer);
  rivalPlayerRef.current = rivalPlayer;

  // Mutable 60fps simulation refs (zero React re-renders per frame!)
  const simRef = useRef<{
    roundKey: string;
    mainFrame: SuikaBoxFrame;
    rivalFrame: SuikaBoxFrame;
    aimX: number;
    heldTier: SuikaFruitTier;
    nextTier: SuikaFruitTier;
    dropCooldown: number;
    isDragging: boolean;
    mainOverflowSent: boolean;
    botAimX: number;
    botTargetX: number;
    botHeldTier: SuikaFruitTier;
    botNextTier: SuikaFruitTier;
    botTimer: number;
    rivalOverflowSent: boolean;
    lastRemoteMergeCount: number;
    particles: JuiceParticle[];
    halos: HaloRing[];
    popups: FloatingPopup[];
    popScaleMap: Map<number, number>;
    keysHeld: { left: boolean; right: boolean };
    nowSec: number;
  }>({
    roundKey: `${state.roundNumber}-${state.phase}`,
    mainFrame: createSuikaBoxFrame(),
    rivalFrame: createSuikaBoxFrame(),
    aimX: SUIKA_BOX_WIDTH * 0.5,
    heldTier: 0,
    nextTier: 1,
    dropCooldown: 0,
    isDragging: false,
    mainOverflowSent: false,
    botAimX: SUIKA_BOX_WIDTH * 0.5,
    botTargetX: SUIKA_BOX_WIDTH * 0.5,
    botHeldTier: 0,
    botNextTier: 1,
    botTimer: 0.9,
    rivalOverflowSent: false,
    lastRemoteMergeCount: 0,
    particles: [],
    halos: [],
    popups: [],
    popScaleMap: new Map(),
    keysHeld: { left: false, right: false },
    nowSec: 0,
  });

  // Reset both crates cleanly whenever a new round or rematch starts
  const resetCrates = useCallback(() => {
    const sim = simRef.current;
    const h0 = rollNextSuikaTier();
    const n0 = rollNextSuikaTier();
    const bh0 = rollNextSuikaTier();
    const bn0 = rollNextSuikaTier();
    sim.mainFrame = createSuikaBoxFrame();
    sim.rivalFrame = createSuikaBoxFrame();
    sim.aimX = SUIKA_BOX_WIDTH * 0.5;
    sim.heldTier = h0;
    sim.nextTier = n0;
    sim.dropCooldown = 0.15;
    sim.isDragging = false;
    sim.mainOverflowSent = false;
    sim.botAimX = SUIKA_BOX_WIDTH * 0.5;
    sim.botTargetX = SUIKA_BOX_WIDTH * 0.5;
    sim.botHeldTier = bh0;
    sim.botNextTier = bn0;
    sim.botTimer = 0.95;
    sim.rivalOverflowSent = false;
    sim.lastRemoteMergeCount = 0;
    sim.particles = [];
    sim.halos = [];
    sim.popups = [];
    sim.popScaleMap.clear();
    setHeldTierUi(h0);
    setNextTierUi(n0);
    dangerUiRef.current = false;
    setDangerUi(false);
  }, []);

  const initializedCratesRef = useRef(false);
  const prevPhaseRef = useRef(state.phase);
  const prevRoundNumRef = useRef(state.roundNumber);
  const lastRematchTsRef = useRef<number>(0);

  useEffect(() => {
    const rematchTs = state.lastEvent?.type === 'rematch' ? state.lastEvent.timestamp : 0;
    const isNewRematch = rematchTs > 0 && rematchTs !== lastRematchTsRef.current;
    const enteredPlaying = prevPhaseRef.current !== 'playing' && state.phase === 'playing';
    const roundChanged = state.roundNumber !== prevRoundNumRef.current;

    if (!initializedCratesRef.current || isNewRematch || enteredPlaying || roundChanged) {
      initializedCratesRef.current = true;
      if (isNewRematch) {
        lastRematchTsRef.current = rematchTs;
      }
      if (state.phase === 'playing') {
        resetCrates();
      }
    }

    prevPhaseRef.current = state.phase;
    prevRoundNumRef.current = state.roundNumber;
  }, [state.phase, state.roundNumber, state.lastEvent, resetCrates]);

  // Victory celebration confetti + sound
  const prevWinnerRef = useRef<string | null>(null);
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId && prevWinnerRef.current !== state.winnerId) {
      prevWinnerRef.current = state.winnerId;
      if (state.winnerId === myPlayer?.id) {
        soundManager.playWin();
        confetti({
          particleCount: 90,
          spread: 70,
          origin: { y: 0.6 },
        });
      } else {
        soundManager.playAlert();
      }
    } else if (state.phase === 'playing') {
      prevWinnerRef.current = null;
    }
  }, [state.phase, state.winnerId, myPlayer?.id]);

  // Mirror online human rival merges visually onto the right crate
  useEffect(() => {
    const rival = rivalPlayer;
    if (!rival || rival.isBot || isLocalHotseat || state.phase !== 'playing') return;
    const sim = simRef.current;
    if (rival.merges > sim.lastRemoteMergeCount) {
      sim.lastRemoteMergeCount = rival.merges;
      const tier = (state.lastEvent?.actorId === rival.id && state.lastEvent.mergedTier !== undefined
        ? state.lastEvent.mergedTier
        : Math.min(4, rival.highestTier)) as SuikaFruitTier;
      const rx = 40 + Math.random() * (SUIKA_BOX_WIDTH - 80);
      const dropped = dropFruitInBox(sim.rivalFrame, tier, rx);
      sim.rivalFrame = dropped.frame;
      if (sim.rivalFrame.bodies.length > 22) {
        sim.rivalFrame = {
          ...sim.rivalFrame,
          bodies: sim.rivalFrame.bodies.slice(sim.rivalFrame.bodies.length - 18),
        };
      }
      const def = SUIKA_FRUIT_TIERS[tier];
      sim.popups.push({
        x: RIVAL_X0 + rx * RIVAL_SCALE,
        y: RIVAL_Y0 + 80,
        text: `${def.emoji} +${state.lastEvent?.points ?? def.points}`,
        color: '#7DD3FC',
        life: 0,
        maxLife: 1.0,
      });
    }
  }, [rivalPlayer, isLocalHotseat, state.phase, state.lastEvent]);

  // Floating reactions listener
  const lastReactionIdRef = useRef<string | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);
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

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const spawnJuiceBurst = useCallback(
    (stageX: number, stageY: number, color: string, rimColor: string, count: number, maxR: number) => {
      const sim = simRef.current;
      sim.halos.push({
        x: stageX,
        y: stageY,
        r: Math.max(8, maxR * 0.25),
        maxR,
        color: rimColor,
        life: 0,
        maxLife: 0.34,
      });
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = 60 + Math.random() * 140;
        sim.particles.push({
          x: stageX,
          y: stageY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 35,
          r: 2.8 + Math.random() * 3.8,
          color: i % 3 === 0 ? rimColor : color,
          alpha: 1,
          life: 0,
          maxLife: 0.38 + Math.random() * 0.24,
        });
      }
      if (sim.particles.length > 110) {
        sim.particles.splice(0, sim.particles.length - 110);
      }
    },
    []
  );

  const performPlayerDrop = useCallback(() => {
    const curState = stateRef.current;
    const sim = simRef.current;
    if (curState.phase !== 'playing') return;
    if (sim.dropCooldown > 0 || sim.mainFrame.overflowed) return;

    const dropTier = sim.heldTier;
    const dropped = dropFruitInBox(sim.mainFrame, dropTier, sim.aimX);
    sim.mainFrame = dropped.frame;
    sim.dropCooldown = DROP_COOLDOWN_SEC;

    const nextHeld = sim.nextTier;
    const upcoming = rollNextSuikaTier();
    sim.heldTier = nextHeld;
    sim.nextTier = upcoming;
    setHeldTierUi(nextHeld);
    setNextTierUi(upcoming);

    // Keep aim inside bounds for the newly held fruit
    const nextR = SUIKA_FRUIT_TIERS[nextHeld].radius;
    sim.aimX = clamp(sim.aimX, nextR + 4, MAIN_W - nextR - 4);
    soundManager.playStone();
  }, []);

  const performLocalRivalDrop = useCallback((boxX: number) => {
    const curState = stateRef.current;
    const sim = simRef.current;
    if (curState.phase !== 'playing' || sim.rivalFrame.overflowed) return;
    const dropped = dropFruitInBox(sim.rivalFrame, sim.botHeldTier, boxX);
    sim.rivalFrame = dropped.frame;
    sim.botHeldTier = sim.botNextTier;
    sim.botNextTier = rollNextSuikaTier();
    soundManager.playStone();
  }, []);

  const nudgeAim = useCallback((deltaPx: number) => {
    const sim = simRef.current;
    const r = SUIKA_FRUIT_TIERS[sim.heldTier].radius;
    sim.aimX = clamp(sim.aimX + deltaPx, r + 4, MAIN_W - r - 4);
  }, []);

  // Keyboard controls (Escape closes modals; Arrow / A-D / Space / Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRules) {
          e.preventDefault();
          setShowRules(false);
          return;
        }
        if (showChat) {
          e.preventDefault();
          setShowChat(false);
          return;
        }
      }
      if (showRules || showChat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        simRef.current.keysHeld.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        simRef.current.keysHeld.right = true;
      } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        performPlayerDrop();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        simRef.current.keysHeld.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        simRef.current.keysHeld.right = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [performPlayerDrop, showRules, showChat]);

  // Responsive Canvas 2D DPR sizing clamped to real CSS rect via ResizeObserver
  useEffect(() => {
    const canvas = canvasRef.current;
    const box = canvasBoxRef.current;
    if (!canvas || !box) return;

    const resize = () => {
      const rect = box.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const scale = Math.min(rect.width / STAGE_W, rect.height / STAGE_H);
      const cssW = Math.max(120, Math.floor(STAGE_W * scale));
      const cssH = Math.max(120, Math.floor(STAGE_H * scale));
      const dpr = getCanvas2DMaxDpr();
      dprRef.current = dpr;

      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    window.addEventListener('resize', resize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Main 60fps requestAnimationFrame Physics + Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    if (!spritesRef.current) {
      spritesRef.current = createKawaiiFruitSpriteCache();
    }
    if (!backdropRef.current) {
      backdropRef.current = buildSuikaBackdropCanvas();
    }

    let rafId = 0;
    let lastTs = performance.now();

    const frameLoop = (nowMs: number) => {
      rafId = window.requestAnimationFrame(frameLoop);
      const dt = Math.min(0.04, Math.max(0.001, (nowMs - lastTs) / 1000));
      lastTs = nowMs;

      const sim = simRef.current;
      sim.nowSec += dt;
      const curState = stateRef.current;
      const me = myPlayerRef.current;
      const rival = rivalPlayerRef.current;

      // Keyboard smooth aim slide
      const aimSpeed = 240;
      const heldR = SUIKA_FRUIT_TIERS[sim.heldTier].radius;
      if (sim.keysHeld.left) {
        sim.aimX = clamp(sim.aimX - aimSpeed * dt, heldR + 4, MAIN_W - heldR - 4);
      }
      if (sim.keysHeld.right) {
        sim.aimX = clamp(sim.aimX + aimSpeed * dt, heldR + 4, MAIN_W - heldR - 4);
      }

      if (sim.dropCooldown > 0) {
        sim.dropCooldown = Math.max(0, sim.dropCooldown - dt);
      }

      if (curState.phase === 'playing') {
        // 1. Step main player crate physics
        const mainStep = stepSuikaBoxPhysics(sim.mainFrame, dt);
        sim.mainFrame = mainStep.frame;

        if (mainStep.merges.length > 0) {
          let bestTier: SuikaFruitTier = 0;
          let totalPts = 0;
          let madeWatermelon = false;

          for (const m of mainStep.merges) {
            const tierForEffect = m.resultTier ?? SUIKA_MAX_TIER;
            if (tierForEffect > bestTier) bestTier = tierForEffect;
            totalPts += m.points;
            if (tierForEffect === SUIKA_MAX_TIER || m.isDoubleWatermelon) {
              madeWatermelon = true;
            }
            if (m.newBodyId !== null) {
              sim.popScaleMap.set(m.newBodyId, sim.nowSec);
            }
            const def = SUIKA_FRUIT_TIERS[tierForEffect];
            const sx = MAIN_X0 + m.x;
            const sy = MAIN_Y0 + m.y;
            spawnJuiceBurst(
              sx,
              sy,
              def.colorMid,
              def.rimColor,
              tierForEffect >= 5 ? 14 : 9,
              def.radius * 1.45
            );
            sim.popups.push({
              x: sx,
              y: sy - 8,
              text:
                tierForEffect === SUIKA_MAX_TIER
                  ? `🍉 DƯA HẤU! +${m.points}`
                  : `${def.emoji} +${m.points}`,
              color: tierForEffect >= 6 ? '#FDE047' : '#FFFBEB',
              life: 0,
              maxLife: tierForEffect >= 6 ? 1.25 : 0.85,
              big: tierForEffect >= 6,
            });
          }

          if (madeWatermelon) {
            soundManager.playBigHit();
            confetti({ particleCount: 55, spread: 60, origin: { x: 0.35, y: 0.55 } });
          } else if (bestTier >= 4 || mainStep.merges.length >= 2) {
            soundManager.playBigHit();
          } else {
            soundManager.playCorrect();
          }

          if (me) {
            void onActionRef.current({
              type: 'REPORT_MERGE',
              playerId: me.id,
              mergedTier: bestTier,
              chainCount: mainStep.merges.length,
              points: totalPts,
              highestTier: sim.mainFrame.highestTier,
              createdWatermelon: madeWatermelon,
            });
          }
        }

        if (mainStep.frame.overflowDanger !== dangerUiRef.current) {
          dangerUiRef.current = mainStep.frame.overflowDanger;
          setDangerUi(mainStep.frame.overflowDanger);
        }

        if ((mainStep.newlyOverflowed || mainStep.frame.overflowed) && !sim.mainOverflowSent && me) {
          sim.mainOverflowSent = true;
          soundManager.playAlert();
          void onActionRef.current({
            type: 'PLAYER_OVERFLOW',
            playerId: me.id,
          });
        }

        // 2. Step rival crate physics (live Bot AI or local hot-seat)
        const rivalStep = stepSuikaBoxPhysics(sim.rivalFrame, dt);
        sim.rivalFrame = rivalStep.frame;

        if (rival?.isBot && !sim.rivalFrame.overflowed) {
          sim.botTimer -= dt;
          // Smoothly glide bot held fruit toward target X
          sim.botAimX += (sim.botTargetX - sim.botAimX) * Math.min(1, dt * 7);

          if (sim.botTimer <= 0) {
            const plannedX = chooseSuikaBotDropX(sim.rivalFrame, sim.botHeldTier);
            sim.botTargetX = plannedX;
            sim.botAimX = plannedX;
            const dropped = dropFruitInBox(sim.rivalFrame, sim.botHeldTier, plannedX);
            sim.rivalFrame = dropped.frame;
            sim.botHeldTier = sim.botNextTier;
            sim.botNextTier = rollNextSuikaTier();
            sim.botTargetX = chooseSuikaBotDropX(sim.rivalFrame, sim.botHeldTier);
            sim.botTimer = BOT_DROP_INTERVAL_SEC + (Math.random() * 0.25 - 0.1);
          }
        }

        if ((rival?.isBot || isLocalHotseat) && rivalStep.merges.length > 0 && rival) {
          let bestTier: SuikaFruitTier = 0;
          let totalPts = 0;
          let madeWatermelon = false;
          for (const m of rivalStep.merges) {
            const tierForEffect = m.resultTier ?? SUIKA_MAX_TIER;
            if (tierForEffect > bestTier) bestTier = tierForEffect;
            totalPts += m.points;
            if (tierForEffect === SUIKA_MAX_TIER || m.isDoubleWatermelon) {
              madeWatermelon = true;
            }
            const def = SUIKA_FRUIT_TIERS[tierForEffect];
            const sx = RIVAL_X0 + m.x * RIVAL_SCALE;
            const sy = RIVAL_Y0 + m.y * RIVAL_SCALE;
            spawnJuiceBurst(sx, sy, def.colorMid, def.rimColor, 7, def.radius * RIVAL_SCALE * 1.35);
            sim.popups.push({
              x: sx,
              y: sy - 6,
              text: `+${m.points}`,
              color: '#7DD3FC',
              life: 0,
              maxLife: 0.78,
            });
          }
          void onActionRef.current({
            type: 'REPORT_MERGE',
            playerId: rival.id,
            mergedTier: bestTier,
            chainCount: rivalStep.merges.length,
            points: totalPts,
            highestTier: sim.rivalFrame.highestTier,
            createdWatermelon: madeWatermelon,
          });
        }

        if (
          (rival?.isBot || isLocalHotseat) &&
          (rivalStep.newlyOverflowed || rivalStep.frame.overflowed) &&
          !sim.rivalOverflowSent &&
          rival
        ) {
          sim.rivalOverflowSent = true;
          void onActionRef.current({
            type: 'PLAYER_OVERFLOW',
            playerId: rival.id,
          });
        }
      }

      // 3. Update particles, halo rings, and popups
      for (let i = sim.particles.length - 1; i >= 0; i -= 1) {
        const p = sim.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          sim.particles.splice(i, 1);
          continue;
        }
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha = 1 - p.life / p.maxLife;
      }

      for (let i = sim.halos.length - 1; i >= 0; i -= 1) {
        const h = sim.halos[i];
        h.life += dt;
        if (h.life >= h.maxLife) {
          sim.halos.splice(i, 1);
        }
      }

      for (let i = sim.popups.length - 1; i >= 0; i -= 1) {
        const pop = sim.popups[i];
        pop.life += dt;
        pop.y -= 28 * dt;
        if (pop.life >= pop.maxLife) {
          sim.popups.splice(i, 1);
        }
      }

      // 4. Render frame (single pass)
      const scaleX = canvas.width / STAGE_W;
      const scaleY = canvas.height / STAGE_H;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      // Static cached wooden orchard backdrop & crates
      if (backdropRef.current) {
        ctx.drawImage(backdropRef.current, 0, 0);
      }

      const sprites = spritesRef.current;

      // Top crate headers
      ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFE4E6';
      ctx.fillText(`💖 ${me?.name ?? 'Bạn'}`, MAIN_X0, 20);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#FDE047';
      ctx.fillText(`${me?.score ?? 0} / ${curState.settings.targetScore}đ`, MAIN_X0 + MAIN_W, 20);

      // Rival header + live score progress bar above right crate
      ctx.textAlign = 'left';
      ctx.fillStyle = '#BAE6FD';
      const rivalLabel = rival?.isBot ? `🤖 ${rival.name}` : `💙 ${rival?.name ?? 'Đối thủ'}`;
      ctx.fillText(rivalLabel, RIVAL_X0, 26);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#FDE68A';
      ctx.fillText(`${rival?.score ?? 0}đ`, RIVAL_X0 + RIVAL_W, 26);

      // Rival target progress bar
      const rivalPct = clamp((rival?.score ?? 0) / Math.max(1, curState.settings.targetScore), 0, 1);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      drawRoundedRectPath(ctx, RIVAL_X0, 38, RIVAL_W, 8, 4);
      ctx.fill();
      if (rivalPct > 0) {
        ctx.fillStyle = '#38BDF8';
        drawRoundedRectPath(ctx, RIVAL_X0, 38, Math.max(8, RIVAL_W * rivalPct), 8, 4);
        ctx.fill();
      }

      // Draw danger lines inside both crates
      const drawDangerLine = (
        x0: number,
        y0: number,
        w: number,
        dangerOffset: number,
        inDanger: boolean,
        timer: number
      ) => {
        const ly = y0 + dangerOffset;
        const pulse = inDanger ? 0.55 + 0.45 * Math.sin(sim.nowSec * 12) : 0.42;
        ctx.save();
        ctx.strokeStyle = inDanger
          ? `rgba(239, 68, 68, ${pulse.toFixed(2)})`
          : 'rgba(220, 38, 38, 0.35)';
        ctx.lineWidth = inDanger ? 2.6 : 1.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(x0 + 2, ly);
        ctx.lineTo(x0 + w - 2, ly);
        ctx.stroke();
        ctx.setLineDash([]);

        if (inDanger) {
          const remain = Math.max(0, SUIKA_OVERFLOW_LIMIT_SECONDS - timer);
          ctx.fillStyle = 'rgba(220, 38, 38, 0.88)';
          drawRoundedRectPath(ctx, x0 + w * 0.5 - 52, ly - 22, 104, 18, 9);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`⚠️ Tràn sau ${remain.toFixed(1)}s`, x0 + w * 0.5, ly - 13);
        }
        ctx.restore();
      };

      drawDangerLine(
        MAIN_X0,
        MAIN_Y0,
        MAIN_W,
        SUIKA_DANGER_Y,
        sim.mainFrame.overflowDanger,
        sim.mainFrame.overflowTimer
      );
      drawDangerLine(
        RIVAL_X0,
        RIVAL_Y0,
        RIVAL_W,
        SUIKA_DANGER_Y * RIVAL_SCALE,
        sim.rivalFrame.overflowDanger,
        sim.rivalFrame.overflowTimer
      );

      // Draw Player dotted vertical aim guide + hovering held fruit
      if (curState.phase === 'playing' && !sim.mainFrame.overflowed && sprites) {
        const dropTier = sim.heldTier;
        const def = SUIKA_FRUIT_TIERS[dropTier];
        const previewX = MAIN_X0 + sim.aimX;
        const previewY = MAIN_Y0 + Math.max(SUIKA_DROP_Y, def.radius + 2);
        const landY = MAIN_Y0 + findLandingPreviewY(sim.mainFrame, sim.aimX, def.radius);

        // Dotted drop laser guide
        ctx.save();
        ctx.strokeStyle = 'rgba(180, 83, 9, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(previewX, previewY + def.radius * 0.6);
        ctx.lineTo(previewX, Math.max(previewY + def.radius, landY));
        ctx.stroke();
        ctx.setLineDash([]);

        // Soft landing ghost target ring
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(previewX, landY, def.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Held kawaii fruit hovering on drop rail (slightly translucent while cooling down)
        const sprite = sprites[dropTier];
        if (sprite) {
          const halfDraw = def.radius / SPRITE_RADIUS_RATIO;
          ctx.save();
          ctx.globalAlpha = sim.dropCooldown > 0 ? 0.45 : 0.98;
          ctx.drawImage(
            sprite,
            previewX - halfDraw,
            previewY - halfDraw,
            halfDraw * 2,
            halfDraw * 2
          );
          ctx.restore();
        }
      }

      // Helper to render all bodies in a crate using pre-rendered sprites
      const drawCrateBodies = (
        frame: SuikaBoxFrame,
        x0: number,
        y0: number,
        scale: number,
        withPopAnim: boolean
      ) => {
        if (!sprites) return;
        for (let i = 0; i < frame.bodies.length; i += 1) {
          const b = frame.bodies[i];
          const sprite = sprites[b.tier];
          if (!sprite) continue;

          let popMult = 1;
          if (withPopAnim) {
            const birthTs = sim.popScaleMap.get(b.id);
            if (birthTs !== undefined) {
              const elapsed = sim.nowSec - birthTs;
              if (elapsed < 0.18) {
                const t = elapsed / 0.18;
                popMult = t < 0.55 ? 0.78 + (t / 0.55) * 0.34 : 1.12 - ((t - 0.55) / 0.45) * 0.12;
              } else {
                sim.popScaleMap.delete(b.id);
              }
            }
          }

          const sx = x0 + b.x * scale;
          const sy = y0 + b.y * scale;
          const halfDraw = ((b.radius * scale) / SPRITE_RADIUS_RATIO) * popMult;

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(b.angle);
          ctx.drawImage(sprite, -halfDraw, -halfDraw, halfDraw * 2, halfDraw * 2);
          ctx.restore();
        }
      };

      drawCrateBodies(sim.mainFrame, MAIN_X0, MAIN_Y0, 1, true);
      drawCrateBodies(sim.rivalFrame, RIVAL_X0, RIVAL_Y0, RIVAL_SCALE, false);

      // Draw Bot's currently held fruit gliding above right crate
      if (curState.phase === 'playing' && (rival?.isBot || isLocalHotseat) && sprites) {
        const bDef = SUIKA_FRUIT_TIERS[sim.botHeldTier];
        const bSprite = sprites[sim.botHeldTier];
        if (bSprite) {
          const bx = RIVAL_X0 + sim.botAimX * RIVAL_SCALE;
          const by = RIVAL_Y0 - 10;
          const halfDraw = (bDef.radius * RIVAL_SCALE * 0.72) / SPRITE_RADIUS_RATIO;
          ctx.drawImage(bSprite, bx - halfDraw, by - halfDraw, halfDraw * 2, halfDraw * 2);
        }
      }

      // Draw Fruit Evolution Ring / Ladder below rival crate using cached kawaii sprites!
      if (sprites) {
        const myHigh = me?.highestTier ?? 0;
        const startX = 368;
        const stepX = 27.5;
        const rowY = 412;
        for (let t = 0; t <= SUIKA_MAX_TIER; t += 1) {
          const cx = startX + t * stepX;
          const iconR = 7 + t * 0.65;
          const half = iconR / SPRITE_RADIUS_RATIO;
          if (t === myHigh) {
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, rowY, iconR + 3.5, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.drawImage(sprites[t], cx - half, rowY - half, half * 2, half * 2);
          if (t < SUIKA_MAX_TIER) {
            ctx.fillStyle = 'rgba(253, 230, 138, 0.55)';
            ctx.font = 'bold 8px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('›', cx + stepX * 0.5, rowY);
          }
        }
      }

      // Expanding merge halos
      for (let i = 0; i < sim.halos.length; i += 1) {
        const h = sim.halos[i];
        const p = h.life / h.maxLife;
        const curR = h.r + (h.maxR - h.r) * p;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 3 * (1 - p) + 1;
        ctx.beginPath();
        ctx.arc(h.x, h.y, curR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Juice burst particles
      for (let i = 0; i < sim.particles.length; i += 1) {
        const p = sim.particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating score popups
      for (let i = 0; i < sim.popups.length; i += 1) {
        const pop = sim.popups[i];
        const alpha = clamp(1 - pop.life / pop.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = pop.big
          ? '900 15px system-ui, -apple-system, sans-serif'
          : 'bold 12px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = 'rgba(30, 15, 8, 0.85)';
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(frameLoop);
    return () => window.cancelAnimationFrame(rafId);
  }, [isLocalHotseat, spawnJuiceBurst]);

  // Pointer aim & release-to-drop on Canvas
  const pointerToStage = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * STAGE_W,
      y: ((clientY - rect.top) / rect.height) * STAGE_H,
    };
  }, []);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (stateRef.current.phase !== 'playing') return;
      const pt = pointerToStage(e.clientX, e.clientY);
      if (!pt) return;

      // Local hot-seat P2 tapping right crate drops there directly
      if (isLocalHotseat && pt.x >= RIVAL_X0 - 10) {
        const boxX = (pt.x - RIVAL_X0) / RIVAL_SCALE;
        performLocalRivalDrop(boxX);
        return;
      }

      const sim = simRef.current;
      const r = SUIKA_FRUIT_TIERS[sim.heldTier].radius;
      sim.aimX = clamp(pt.x - MAIN_X0, r + 4, MAIN_W - r - 4);
      sim.isDragging = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    [isLocalHotseat, performLocalRivalDrop, pointerToStage]
  );

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const sim = simRef.current;
      if (!sim.isDragging && e.pointerType === 'touch') return;
      if (stateRef.current.phase !== 'playing') return;
      const pt = pointerToStage(e.clientX, e.clientY);
      if (!pt) return;
      if (pt.x <= MAIN_X0 + MAIN_W + 24 || sim.isDragging) {
        const r = SUIKA_FRUIT_TIERS[sim.heldTier].radius;
        sim.aimX = clamp(pt.x - MAIN_X0, r + 4, MAIN_W - r - 4);
      }
    },
    [pointerToStage]
  );

  const handleCanvasPointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const sim = simRef.current;
      if (!sim.isDragging) return;
      sim.isDragging = false;
      const pt = pointerToStage(e.clientX, e.clientY);
      if (pt) {
        const r = SUIKA_FRUIT_TIERS[sim.heldTier].radius;
        sim.aimX = clamp(pt.x - MAIN_X0, r + 4, MAIN_W - r - 4);
      }
      performPlayerDrop();
    },
    [performPlayerDrop, pointerToStage]
  );

  const handleCopyInvite = useCallback(() => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => {
      copiedTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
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

  const heldDef = SUIKA_FRUIT_TIERS[heldTierUi];
  const nextDef = SUIKA_FRUIT_TIERS[nextTierUi];
  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'peach');
  const rivalAvatar = getAvatarById(rivalPlayer?.avatarId ?? 'bunny');
  const myPct = clamp(
    Math.round(((myPlayer?.score ?? 0) / Math.max(1, state.settings.targetScore)) * 100),
    0,
    100
  );

  const roundWinner = state.players.find((p) => p.id === state.roundWinnerId);
  const matchWinner = state.players.find((p) => p.id === state.winnerId);

  return (
    <GameChromeV3
      preset="wood_royal"
      celebrate={state.phase === 'game_over' && state.winnerId === myPlayer?.id}
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => void onBackToLobby()}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 active:scale-95 transition"
            title="Về sảnh phòng"
            aria-label="Quay về sảnh phòng"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sảnh</span>
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/85 hover:bg-white/20 active:scale-95 transition"
            title="Trang chủ"
            aria-label="Thoát về trang chủ"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm">🍉</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-amber-100 truncate">
            <span className="hidden md:inline">Ghép Hoa Quả Suika</span>
            <span className="md:hidden">Suika</span>
          </span>
          <span className="rounded-full bg-amber-500/25 border border-amber-300/35 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 shrink-0">
            Ván {state.roundNumber} · BO{state.settings.targetWins * 2 - 1}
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
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 transition"
              title="Sao chép link mời"
              aria-label="Sao chép link mời bạn chơi"
            >
              {copiedInvite ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Link2 className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition"
            title="Luật chơi"
            aria-label="Luật chơi Ghép Hoa Quả Suika"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-rose-300" />}
          </button>
        </>
      }
    >
      <div className="relative z-10 flex-1 min-h-0 flex flex-row gap-1.5 sm:gap-2.5 p-1.5 sm:p-2 overflow-hidden">
        {/* LEFT / CENTER: 60fps Dual-Crate Suika Canvas Stage */}
        <div
          ref={canvasBoxRef}
          data-ui-slot="board"
          data-ui-label="Thùng Hoa Quả Suika"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center rounded-2xl bg-[#24130D]/90 border border-amber-300/20 overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            aria-label="Thùng hoa quả Ghép Suika 60fps"
            className="block touch-none cursor-crosshair rounded-xl"
          />

          {/* Floating couple reactions overlay */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/85 border border-amber-300/40 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Round Over / Game Over Overlay */}
          {state.phase !== 'playing' && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={
                state.phase === 'game_over'
                  ? 'Kết quả chung cuộc Ghép Hoa Quả Suika'
                  : `Kết quả ván ${state.roundNumber} Ghép Hoa Quả Suika`
              }
              className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3"
            >
              <div className="w-full max-w-xs rounded-2xl bg-[#2D1810] border-2 border-amber-300/50 p-4 text-center shadow-2xl">
                <div className="text-3xl mb-1">
                  {state.phase === 'game_over' ? '🏆' : '🍉'}
                </div>
                <h2 className="text-base sm:text-lg font-black text-amber-100">
                  {state.phase === 'game_over'
                    ? `${matchWinner?.name ?? 'Người thắng'} Vô Địch!`
                    : `${roundWinner?.name ?? 'Người thắng'} Thắng Ván ${state.roundNumber}!`}
                </h2>
                <p className="mt-1 text-xs text-amber-200/85">{state.winReason || state.statusText}</p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {state.players.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl bg-black/35 border border-amber-200/20 px-2 py-1.5"
                    >
                      <div className="text-[11px] font-bold text-amber-100 truncate">{p.name}</div>
                      <div className="text-sm font-black text-amber-300">{p.score}đ</div>
                      <div className="text-[10px] text-amber-200/75">
                        {'⭐'.repeat(p.wins) || '—'} · {SUIKA_FRUIT_TIERS[p.highestTier].emoji}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3.5 flex items-center justify-center gap-2">
                  {state.phase === 'round_over' ? (
                    <button
                      type="button"
                      aria-label="Chơi ván tiếp theo"
                      onClick={() =>
                        void onAction({ type: 'NEXT_ROUND', playerId: myPlayer?.id ?? myPlayerId })
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition"
                    >
                      <Sparkles className="h-4 w-4" />
                      Ván Tiếp Theo
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label="Chơi lại trận Suika mới"
                      onClick={() =>
                        void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Chơi Lại
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR: Scoreboard, Drop Controls, Next Fruit, Quick Reactions */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bảng Điều Khiển Suika"
          className="w-[214px] sm:w-[252px] lg:w-[288px] shrink-0 h-full flex flex-col gap-1.5 pb-11 min-h-0 overflow-hidden"
        >
          {/* Compact Dual Scoreboard */}
          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            <div className="rounded-xl bg-[#2A1710]/95 border border-rose-400/35 px-2 py-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-rose-100 truncate">
                  {myAvatar.emoji} {myPlayer?.name ?? 'Bạn'}
                </span>
                <span className="text-[10px] font-black text-amber-300 shrink-0">
                  {'⭐'.repeat(myPlayer?.wins ?? 0)}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-sm font-black text-white">{myPlayer?.score ?? 0}</span>
                <span className="text-[10px] text-amber-200/80">
                  {SUIKA_FRUIT_TIERS[myPlayer?.highestTier ?? 0].emoji} {myPlayer?.merges ?? 0}×
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-black/40 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-400 to-amber-400 transition-all duration-200"
                  style={{ width: `${myPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#2A1710]/95 border border-sky-400/35 px-2 py-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-sky-100 truncate">
                  {rivalPlayer?.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer?.name ?? 'Đối thủ'}
                </span>
                <span className="text-[10px] font-black text-amber-300 shrink-0">
                  {'⭐'.repeat(rivalPlayer?.wins ?? 0)}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-sm font-black text-white">{rivalPlayer?.score ?? 0}</span>
                <span className="text-[10px] text-sky-200/80">
                  {SUIKA_FRUIT_TIERS[rivalPlayer?.highestTier ?? 0].emoji} {rivalPlayer?.merges ?? 0}×
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-black/40 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-200"
                  style={{
                    width: `${clamp(
                      Math.round(((rivalPlayer?.score ?? 0) / Math.max(1, state.settings.targetScore)) * 100),
                      0,
                      100
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Current & Next Fruit Preview */}
          <div className="rounded-xl bg-[#2A1710]/95 border border-amber-300/25 px-2.5 py-1.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xl leading-none">{heldDef.emoji}</span>
                <div className="min-w-0">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-amber-300/80">
                    Đang cầm
                  </div>
                  <div className="text-xs font-extrabold text-amber-50 truncate">{heldDef.name}</div>
                </div>
              </div>
              <div className="h-6 w-px bg-amber-300/20" />
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-lg leading-none opacity-90">{nextDef.emoji}</span>
                <div className="min-w-0">
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-amber-200/70">
                    Tiếp theo
                  </div>
                  <div className="text-[11px] font-bold text-amber-100/90 truncate">{nextDef.name}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Touch-Friendly Aim Nudge + Big Drop CTA */}
          <div className="rounded-xl bg-[#2A1710]/95 border border-amber-300/25 p-1.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => nudgeAim(-24)}
                disabled={state.phase !== 'playing'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-900/70 border border-amber-300/30 text-amber-100 hover:bg-amber-800/80 active:scale-95 disabled:opacity-40 transition"
                aria-label="Dịch trái"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={performPlayerDrop}
                disabled={state.phase !== 'playing'}
                aria-label={`Thả quả ${heldDef.name} xuống thùng`}
                className="flex-1 h-10 inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 px-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 disabled:opacity-45 transition"
              >
                <span>{heldDef.emoji}</span>
                <span>Thả Quả!</span>
              </button>
              <button
                type="button"
                onClick={() => nudgeAim(24)}
                disabled={state.phase !== 'playing'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-900/70 border border-amber-300/30 text-amber-100 hover:bg-amber-800/80 active:scale-95 disabled:opacity-40 transition"
                aria-label="Dịch phải"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-center text-[10px] text-amber-200/75 leading-tight">
              {dangerUi
                ? '⚠️ Quả chạm vạch đỏ! Ghép nhanh kẻo tràn!'
                : 'Kéo chạm lên thùng để ngắm & thả tay để rơi'}
            </p>
          </div>

          {/* Status & Quick Actions */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#2A1710]/95 border border-amber-300/20 px-2 py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[18px] text-[11px] font-semibold text-amber-100/90 leading-snug truncate"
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
                  className="flex-1 min-w-[30px] rounded-lg bg-white/10 py-0.5 text-sm hover:bg-white/20 active:scale-90 transition"
                  title={`Gửi ${emoji}`}
                  aria-label={`Thả cảm xúc ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="mt-1 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                aria-label="Mở bảng trò chuyện"
                aria-expanded={showChat}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-amber-100 hover:bg-white/20 transition"
              >
                <MessageCircleHeart className="h-3.5 w-3.5 text-rose-300" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500/20 border border-amber-300/30 px-2.5 py-1 text-[11px] font-bold text-amber-100 hover:bg-amber-500/30 transition"
                title="Ván mới"
                aria-label="Bắt đầu ván mới"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Mới
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Compact Chat Drawer */}
      {showChat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Trò chuyện Ghép Hoa Quả Suika"
          onClick={() => setShowChat(false)}
          className="fixed inset-0 z-40 flex items-center justify-end bg-slate-950/60 p-2"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#2B1710] border border-amber-300/35 p-3 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-amber-300/20">
              <span className="text-xs font-extrabold text-amber-100">💬 Chat Hai Đứa</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                aria-label="Đóng bảng trò chuyện"
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1.5 text-xs">
              {snapshot.chat.length === 0 ? (
                <div className="text-center text-amber-200/60 py-6">
                  Gửi lời cổ vũ ngọt ngào cho nhau nhé! 🍉
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/30 px-2 py-1">
                    <span className="font-bold text-amber-300">{msg.senderName}: </span>
                    <span className="text-amber-50">{msg.text}</span>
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
                aria-label="Nhập tin nhắn trò chuyện"
                className="flex-1 rounded-lg bg-black/40 border border-amber-300/25 px-2.5 py-1.5 text-xs text-white placeholder:text-amber-200/45 focus:outline-none focus:border-amber-300"
              />
              <button
                type="submit"
                aria-label="Gửi tin nhắn"
                className="rounded-lg bg-amber-400 px-2.5 text-slate-950 font-bold hover:brightness-110"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Suika Đối Kháng"
          onClick={() => setShowRules(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#2B1710] border border-amber-300/40 p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-amber-300/20">
              <h3 className="text-sm font-black text-amber-100">🍉 Luật Chơi Suika Đối Kháng</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi"
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-amber-100/90 leading-relaxed">
              <li>• Kéo tay trên thùng (hoặc dùng phím ◀ ▶ / Space) để chọn vị trí và thả hoa quả.</li>
              <li>• Hai quả <strong>cùng loại</strong> chạm nhau sẽ hòa thành quả cấp cao hơn và cộng điểm!</li>
              <li>• Chuỗi tiến hóa 9 cấp: 🍒 → 🍓 → 🍇 → 🍊 → 🍑 → 🍎 → 🍐 → 🍍 → 🍉 (+400đ!).</li>
              <li>• Ai đạt <strong>{state.settings.targetScore} điểm</strong> trước hoặc làm đối thủ tràn vạch đỏ sẽ thắng ván (BO{state.settings.targetWins * 2 - 1})!</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              aria-label="Đã hiểu luật chơi và đóng hộp thoại"
              className="mt-3 w-full rounded-xl bg-amber-400 py-2 text-xs font-black text-slate-950 hover:brightness-110"
            >
              Đã hiểu — Vào ghép Dưa Hấu thôi! 🍉
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
