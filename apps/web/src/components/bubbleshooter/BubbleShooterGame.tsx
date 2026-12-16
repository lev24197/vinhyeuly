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
  BUBBLE_COLS,
  BUBBLE_DANGER_ROW,
  BUBBLE_ROWS,
  computeBubbleBotShot,
  createInitialBubbleGrid,
  getActiveBubbleColors,
  getBubbleCellCenter,
  pushPenaltyRow,
  resolveBubbleShotOnGrid,
  snapBubbleToHexCell,
  type BubbleGrid,
  type BubbleShooterAction,
  type BubbleShooterState,
} from '../../../../../packages/shared/src/games/bubbleshooter/index';
import {
  ArrowLeft,
  Check,
  Crosshair,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { getCanvas2DMaxDpr } from '../../three/quality';
import { GameChromeV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface BubbleShooterGameProps {
  snapshot: RoomSnapshot;
  state: BubbleShooterState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: BubbleShooterAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

// Virtual stage geometry (fits 2 live boards cleanly side-by-side inside landscape 844x390 & 667x375)
const STAGE_W = 608;
const STAGE_H = 456;

// Main player board on left
const MAIN_R = 21;
const MAIN_X0 = 14;
const MAIN_Y0 = 12;
const MAIN_W = BUBBLE_COLS * MAIN_R * 2; // 336
const MAIN_ROW_STEP = MAIN_R * Math.sqrt(3);
const MAIN_LAUNCH_X = MAIN_X0 + MAIN_W / 2;
const MAIN_LAUNCH_Y = STAGE_H - 32;
const MAIN_DANGER_Y = MAIN_Y0 + MAIN_R + BUBBLE_DANGER_ROW * MAIN_ROW_STEP - MAIN_R * 0.6;

// Rival / Bot live board on right
const RIVAL_R = 13.5;
const RIVAL_X0 = 376;
const RIVAL_Y0 = 38;
const RIVAL_W = BUBBLE_COLS * RIVAL_R * 2; // 216
const RIVAL_ROW_STEP = RIVAL_R * Math.sqrt(3);
const RIVAL_LAUNCH_X = RIVAL_X0 + RIVAL_W / 2;
const RIVAL_LAUNCH_Y = RIVAL_Y0 + BUBBLE_ROWS * RIVAL_ROW_STEP + 18;
const RIVAL_DANGER_Y = RIVAL_Y0 + RIVAL_R + BUBBLE_DANGER_ROW * RIVAL_ROW_STEP - RIVAL_R * 0.6;

const SHOT_SPEED = 940;
const BOT_SHOT_SPEED = 660;
const MIN_AIM_RAD = (-164 * Math.PI) / 180;
const MAX_AIM_RAD = (-16 * Math.PI) / 180;

interface CandyPalette {
  light: string;
  mid: string;
  dark: string;
  rim: string;
  name: string;
}

const BUBBLE_PALETTE: readonly CandyPalette[] = [
  { light: '#FDA4AF', mid: '#FF4D8D', dark: '#9F1239', rim: '#FFE4E6', name: 'Hồng' },
  { light: '#7DD3FC', mid: '#00C8FF', dark: '#0369A1', rim: '#E0F2FE', name: 'Xanh' },
  { light: '#FEF08A', mid: '#FACC15', dark: '#B45309', rim: '#FEF9C3', name: 'Vàng' },
  { light: '#6EE7B7', mid: '#10B981', dark: '#065F46', rim: '#D1FAE5', name: 'Ngọc' },
  { light: '#D8B4FE', mid: '#A855F7', dark: '#581C87', rim: '#F3E8FF', name: 'Tím' },
  { light: '#FDBA74', mid: '#FB923C', dark: '#9A3412', rim: '#FFEDD5', name: 'Cam' },
];

const QUICK_REACTIONS: ReactionEmoji[] = ['❤️', '🔥', '😂', '😱', '😘', '🎉'];

interface ActiveProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FallingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: number;
  alpha: number;
}

interface FloatingBanner {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function pickBubbleColor(grid: BubbleGrid): number {
  const active = getActiveBubbleColors(grid);
  return active[Math.floor(Math.random() * active.length)] ?? 0;
}

function readBotIntervalMs(): number {
  try {
    const diff = localStorage.getItem('gg2d_bot_difficulty_v1');
    if (diff === 'hard') return 1150;
    if (diff === 'easy') return 2250;
  } catch {
    // ignore
  }
  return 1650;
}

/**
 * Pre-renders all 6 glossy candy-neon bubble sprites onto offscreen canvases ONCE
 * (pre-baked radial sprites -> rendering 100+ bubbles takes <0.35ms per frame on iOS!).
 */
function createBubbleSpriteCache(spriteSize = 64): HTMLCanvasElement[] {
  const sprites: HTMLCanvasElement[] = [];
  const half = spriteSize / 2;
  const r = half - 2;

  for (let i = 0; i < BUBBLE_PALETTE.length; i++) {
    const pal = BUBBLE_PALETTE[i];
    const c = document.createElement('canvas');
    c.width = spriteSize;
    c.height = spriteSize;
    const ctx = c.getContext('2d');
    if (!ctx) {
      sprites.push(c);
      continue;
    }

    // Soft ambient halo ring (layered fill)
    ctx.beginPath();
    ctx.arc(half, half, r + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.fill();

    // 3D spherical candy gradient
    const grad = ctx.createRadialGradient(
      half - r * 0.34,
      half - r * 0.36,
      r * 0.08,
      half,
      half,
      r,
    );
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.18, pal.light);
    grad.addColorStop(0.65, pal.mid);
    grad.addColorStop(1, pal.dark);

    ctx.beginPath();
    ctx.arc(half, half, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Rim highlight
    ctx.beginPath();
    ctx.arc(half, half, r - 0.8, 0, Math.PI * 2);
    ctx.strokeStyle = pal.rim;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glossy specular crescent
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(half - r * 0.32, half - r * 0.34, r * 0.28, r * 0.16, -0.65, 0, Math.PI * 2);
    ctx.fill();

    // Cute subtle sparkle dot
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(half + r * 0.28, half + r * 0.28, r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    sprites.push(c);
  }
  return sprites;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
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

/**
 * Pre-renders the static twilight neon arena background onto an offscreen canvas
 * ONCE per `(targetW, targetH)` so each 60fps frame is a single fast `drawImage`.
 */
function buildBackdropCanvas(targetW: number, targetH: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = targetW;
  c.height = targetH;
  const ctx = c.getContext('2d', { alpha: false });
  if (!ctx) return c;

  const scaleX = targetW / STAGE_W;
  const scaleY = targetH / STAGE_H;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

  // Deep cosmic berry gradient
  const bg = ctx.createLinearGradient(0, 0, STAGE_W, STAGE_H);
  bg.addColorStop(0, '#130A26');
  bg.addColorStop(0.55, '#1D1038');
  bg.addColorStop(1, '#10162E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  // Subtle decorative glow orbs (radial fills)
  const orb1 = ctx.createRadialGradient(180, 120, 10, 180, 120, 210);
  orb1.addColorStop(0, 'rgba(236, 72, 153, 0.14)');
  orb1.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  const orb2 = ctx.createRadialGradient(485, 210, 10, 485, 210, 170);
  orb2.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
  orb2.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  // Main Player Arena Frame
  ctx.fillStyle = 'rgba(9, 10, 24, 0.72)';
  drawRoundedRectPath(ctx, MAIN_X0 - 4, MAIN_Y0 - 4, MAIN_W + 8, STAGE_H - MAIN_Y0 - 6, 16);
  ctx.fill();

  ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Subtle honey-comb reference dots inside main arena
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let r = 0; r < BUBBLE_ROWS; r++) {
    const rowCols = (r & 1) === 1 ? BUBBLE_COLS - 1 : BUBBLE_COLS;
    for (let col = 0; col < rowCols; col++) {
      const pt = getBubbleCellCenter(r, col, MAIN_R, 0);
      ctx.beginPath();
      ctx.arc(MAIN_X0 + pt.x, MAIN_Y0 + pt.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Main Danger Threshold Dashed Line
  ctx.save();
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(MAIN_X0 + 4, MAIN_DANGER_Y);
  ctx.lineTo(MAIN_X0 + MAIN_W - 4, MAIN_DANGER_Y);
  ctx.stroke();
  ctx.restore();

  // Launcher pedestal arc
  ctx.fillStyle = 'rgba(244, 114, 182, 0.16)';
  ctx.beginPath();
  ctx.arc(MAIN_LAUNCH_X, MAIN_LAUNCH_Y + 6, 42, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Rival / Bot Mini-Board Frame on right
  ctx.fillStyle = 'rgba(8, 15, 32, 0.74)';
  drawRoundedRectPath(ctx, RIVAL_X0 - 4, RIVAL_Y0 - 26, RIVAL_W + 8, STAGE_H - RIVAL_Y0 + 14, 14);
  ctx.fill();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Rival Danger Line
  ctx.save();
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(RIVAL_X0 + 4, RIVAL_DANGER_Y);
  ctx.lineTo(RIVAL_X0 + RIVAL_W - 4, RIVAL_DANGER_Y);
  ctx.stroke();
  ctx.restore();

  return c;
}

/**
 * Computes exact dotted wall-bounce laser aim polyline (up to 2 wall bounces)
 * until hitting the ceiling or any occupied bubble on the player's hex grid.
 */
function computeBounceLaserPoints(
  grid: BubbleGrid,
  angleRad: number,
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [{ x: MAIN_LAUNCH_X, y: MAIN_LAUNCH_Y }];
  const minX = MAIN_X0 + MAIN_R;
  const maxX = MAIN_X0 + MAIN_W - MAIN_R;
  const minY = MAIN_Y0 + MAIN_R;
  const hitDist2 = (MAIN_R * 1.84) * (MAIN_R * 1.84);

  let x = MAIN_LAUNCH_X;
  let y = MAIN_LAUNCH_Y;
  let vx = Math.cos(angleRad);
  let vy = Math.sin(angleRad);
  const step = 7;
  let bounces = 0;

  for (let i = 0; i < 160; i++) {
    x += vx * step;
    y += vy * step;

    if (x <= minX) {
      x = minX;
      vx = Math.abs(vx);
      pts.push({ x, y });
      bounces += 1;
      if (bounces > 2) break;
    } else if (x >= maxX) {
      x = maxX;
      vx = -Math.abs(vx);
      pts.push({ x, y });
      bounces += 1;
      if (bounces > 2) break;
    }

    if (y <= minY) {
      pts.push({ x, y: minY });
      return pts;
    }

    let hit = false;
    for (let r = 0; r < grid.rows; r++) {
      const rowCells = grid.cells[r];
      for (let c = 0; c < rowCells.length; c++) {
        if (rowCells[c] === null) continue;
        const center = getBubbleCellCenter(r, c, MAIN_R, grid.parity);
        const dx = MAIN_X0 + center.x - x;
        const dy = MAIN_Y0 + center.y - y;
        if (dx * dx + dy * dy <= hitDist2) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }

    if (hit) {
      pts.push({ x, y });
      return pts;
    }
  }

  pts.push({ x, y });
  return pts;
}

export function BubbleShooterGame({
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
}: BubbleShooterGameProps) {
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [busy, setBusy] = useState(false);
  const [queuePreview, setQueuePreview] = useState<{ cur: number; next: number }>({
    cur: 0,
    next: 1,
  });
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteCacheRef = useRef<HTMLCanvasElement[] | null>(null);
  const backdropRef = useRef<{ w: number; h: number; canvas: HTMLCanvasElement } | null>(null);

  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const stateRef = useRef(state);
  stateRef.current = state;

  const isHost = snapshot.hostId === myPlayerId;
  const isGameOver = state.phase === 'game_over';
  const isRoundOver = state.phase === 'round_over';
  const isTerminal = isGameOver || isRoundOver;

  const myPlayer = useMemo(() => {
    const direct = state.players.find((p) => p.id === myPlayerId);
    if (direct) return direct;
    return state.players.find((p) => !p.isBot) ?? state.players[0];
  }, [state.players, myPlayerId]);

  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1] ?? state.players[0],
    [state.players, myPlayer],
  );

  const actingPlayerId = myPlayer?.id ?? myPlayerId;

  // Live 60fps simulation refs (zero React re-renders inside RAF!)
  const simRef = useRef<{
    roundKey: string;
    myGrid: BubbleGrid;
    myColor: number;
    myNextColor: number;
    aimAngle: number;
    myShot: ActiveProjectile | null;
    myCombo: number;
    myShotsSinceDrop: number;
    myOverflowReported: boolean;
    rivalGrid: BubbleGrid;
    rivalColor: number;
    rivalAimAngle: number;
    rivalShot: ActiveProjectile | null;
    rivalCombo: number;
    rivalTimerMs: number;
    rivalOverflowReported: boolean;
    rivalLastKnownPopped: number;
    particles: BurstParticle[];
    falling: FallingBubble[];
    banners: FloatingBanner[];
    pointerDown: boolean;
  }>({
    roundKey: '',
    myGrid: createInitialBubbleGrid(BUBBLE_ROWS, BUBBLE_COLS, 4),
    myColor: 0,
    myNextColor: 1,
    aimAngle: -Math.PI / 2,
    myShot: null,
    myCombo: 0,
    myShotsSinceDrop: 0,
    myOverflowReported: false,
    rivalGrid: createInitialBubbleGrid(BUBBLE_ROWS, BUBBLE_COLS, 4),
    rivalColor: 1,
    rivalAimAngle: -Math.PI / 2,
    rivalShot: null,
    rivalCombo: 0,
    rivalTimerMs: 1100,
    rivalOverflowReported: false,
    rivalLastKnownPopped: 0,
    particles: [],
    falling: [],
    banners: [],
    pointerDown: false,
  });

  const lastReactionIdRef = useRef<string | null>(null);
  const prevPhaseRef = useRef(state.phase);
  const prevChatCountRef = useRef(snapshot.chat.length);

  // Reset local hex boards cleanly whenever a new round starts
  useEffect(() => {
    const key = `${state.roundNumber}-${state.phase === 'playing' ? 'play' : 'end'}`;
    if (state.phase === 'playing' && simRef.current.roundKey !== key) {
      const freshMy = createInitialBubbleGrid(BUBBLE_ROWS, BUBBLE_COLS, 4);
      const freshRival = createInitialBubbleGrid(BUBBLE_ROWS, BUBBLE_COLS, 4);
      const cur = pickBubbleColor(freshMy);
      const next = pickBubbleColor(freshMy);
      simRef.current = {
        roundKey: key,
        myGrid: freshMy,
        myColor: cur,
        myNextColor: next,
        aimAngle: -Math.PI / 2,
        myShot: null,
        myCombo: 0,
        myShotsSinceDrop: 0,
        myOverflowReported: false,
        rivalGrid: freshRival,
        rivalColor: pickBubbleColor(freshRival),
        rivalAimAngle: -Math.PI / 2,
        rivalShot: null,
        rivalCombo: 0,
        rivalTimerMs: readBotIntervalMs() * 0.75,
        rivalOverflowReported: false,
        rivalLastKnownPopped: rivalPlayer?.popped ?? 0,
        particles: [],
        falling: [],
        banners: [],
        pointerDown: false,
      };
      setQueuePreview({ cur, next });
    }
  }, [state.roundNumber, state.phase, rivalPlayer?.popped]);

  // Victory celebration confetti & audio
  useEffect(() => {
    if (
      (state.phase === 'game_over' || state.phase === 'round_over') &&
      prevPhaseRef.current === 'playing'
    ) {
      const won =
        state.winnerId === actingPlayerId || state.roundWinnerId === actingPlayerId;
      if (won) {
        soundManager.playWin();
        confetti({
          particleCount: 85,
          spread: 72,
          origin: { y: 0.55 },
          colors: ['#FF4D8D', '#00D2FF', '#FACC15', '#10B981', '#A855F7'],
        });
      } else {
        soundManager.playAlert();
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, state.roundWinnerId, actingPlayerId]);

  // Floating reactions
  useEffect(() => {
    const latest = snapshot.recentReactions[snapshot.recentReactions.length - 1];
    if (!latest || latest.id === lastReactionIdRef.current) return;
    lastReactionIdRef.current = latest.id;
    soundManager.playReaction();
    const item = { ...latest, leftPct: 18 + Math.random() * 64 };
    setFloatingReactions((prev) => [...prev.slice(-6), item]);
    const timer = window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== latest.id));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  useEffect(() => {
    if (snapshot.chat.length > prevChatCountRef.current && !showChat) {
      setUnreadChat((n) => n + (snapshot.chat.length - prevChatCountRef.current));
    }
    prevChatCountRef.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChat]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  };

  const handleCopyInvite = () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    void navigator.clipboard?.writeText(url);
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  };

  const handleSwapBubble = useCallback(() => {
    const sim = simRef.current;
    if (sim.myShot || stateRef.current.phase !== 'playing') return;
    const tmp = sim.myColor;
    sim.myColor = sim.myNextColor;
    sim.myNextColor = tmp;
    setQueuePreview({ cur: sim.myColor, next: sim.myNextColor });
    soundManager.playStone();
  }, []);

  const fireMyBubble = useCallback(() => {
    const sim = simRef.current;
    if (sim.myShot || stateRef.current.phase !== 'playing' || sim.myOverflowReported) return;
    sim.myShot = {
      x: MAIN_LAUNCH_X,
      y: MAIN_LAUNCH_Y,
      vx: Math.cos(sim.aimAngle) * SHOT_SPEED,
      vy: Math.sin(sim.aimAngle) * SHOT_SPEED,
      color: sim.myColor,
    };
    sim.myColor = sim.myNextColor;
    sim.myNextColor = pickBubbleColor(sim.myGrid);
    setQueuePreview({ cur: sim.myColor, next: sim.myNextColor });
    soundManager.playStone();
  }, []);

  // Keyboard controls (Arrows / WASD / Space / C to swap)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const sim = simRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        sim.aimAngle = clamp(sim.aimAngle - 0.06, MIN_AIM_RAD, MAX_AIM_RAD);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        sim.aimAngle = clamp(sim.aimAngle + 0.06, MIN_AIM_RAD, MAX_AIM_RAD);
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        fireMyBubble();
      } else if (e.key === 'c' || e.key === 'C' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleSwapBubble();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fireMyBubble, handleSwapBubble]);

  const updateAimFromClient = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return false;
    const rect = canvas.getBoundingClientRect();
    const vx = ((clientX - rect.left) / Math.max(1, rect.width)) * STAGE_W;
    const vy = ((clientY - rect.top) / Math.max(1, rect.height)) * STAGE_H;
    // Allow aiming from anywhere across the main board zone
    if (vx > MAIN_X0 + MAIN_W + 24) return false;
    const dx = vx - MAIN_LAUNCH_X;
    const dy = Math.min(-18, vy - MAIN_LAUNCH_Y);
    simRef.current.aimAngle = clamp(Math.atan2(dy, dx), MIN_AIM_RAD, MAX_AIM_RAD);
    return true;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.phase !== 'playing') return;
    if (e.button === 2) {
      e.preventDefault();
      handleSwapBubble();
      return;
    }
    const inside = updateAimFromClient(e.clientX, e.clientY);
    if (!inside) return;
    simRef.current.pointerDown = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.phase !== 'playing') return;
    if (simRef.current.pointerDown || e.pointerType === 'mouse') {
      updateAimFromClient(e.clientX, e.clientY);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!simRef.current.pointerDown) return;
    simRef.current.pointerDown = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    updateAimFromClient(e.clientX, e.clientY);
    fireMyBubble();
  };

  // ============================================================================
  // Main 60fps iOS Opaque Canvas 2D Loop (cached offscreen sprites)
  // ============================================================================
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    if (!spriteCacheRef.current) {
      spriteCacheRef.current = createBubbleSpriteCache(64);
    }

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const maxDpr = getCanvas2DMaxDpr();
      const cssW = rect.width > 10 ? rect.width : STAGE_W;
      const cssH = rect.height > 10 ? rect.height : STAGE_H;
      const targetW = Math.min(Math.round(STAGE_W * maxDpr), Math.max(1, Math.round(cssW * maxDpr)));
      const targetH = Math.min(Math.round(STAGE_H * maxDpr), Math.max(1, Math.round(cssH * maxDpr)));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      if (!backdropRef.current || backdropRef.current.w !== targetW || backdropRef.current.h !== targetH) {
        backdropRef.current = {
          w: targetW,
          h: targetH,
          canvas: buildBackdropCanvas(targetW, targetH),
        };
      }
    };

    syncCanvasSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncCanvasSize) : null;
    ro?.observe(canvas);

    const spawnBurst = (cx: number, cy: number, colorIdx: number, count = 6) => {
      const sim = simRef.current;
      const pal = BUBBLE_PALETTE[colorIdx % BUBBLE_PALETTE.length];
      for (let i = 0; i < count; i++) {
        if (sim.particles.length >= 90) break;
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const sp = 70 + Math.random() * 140;
        sim.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 25,
          r: 2.8 + Math.random() * 2.4,
          color: i % 2 === 0 ? pal.light : pal.mid,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.2,
        });
      }
    };

    let rafId = 0;
    let lastTs = performance.now();

    const stepAndDraw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const sim = simRef.current;
      const curState = stateRef.current;
      const playing = curState.phase === 'playing';
      const me = curState.players.find((p) => p.id === actingPlayerId) ?? curState.players[0];
      const opp = curState.players.find((p) => p.id !== me?.id) ?? curState.players[1];

      // 1. Apply incoming penalty rows onto player's board when idle between shots
      if (playing && me && me.pendingPenaltyRows > 0 && !sim.myShot && !sim.myOverflowReported) {
        const rowsToPush = Math.min(2, me.pendingPenaltyRows);
        const pushed = pushPenaltyRow(sim.myGrid, rowsToPush);
        sim.myGrid = pushed.grid;
        void onActionRef.current({
          type: 'CONSUME_PENALTY',
          playerId: me.id,
          rows: rowsToPush,
        });
        sim.banners.push({
          x: MAIN_LAUNCH_X,
          y: MAIN_DANGER_Y - 26,
          text: `⚡ +${rowsToPush} HÀNG BÓNG CẢN!`,
          color: '#FB7185',
          life: 0,
          maxLife: 1.2,
        });
        soundManager.playAlert();
        if (pushed.overflowed) {
          sim.myOverflowReported = true;
          void onActionRef.current({ type: 'PLAYER_OVERFLOW', playerId: me.id });
        }
      }

      // 2. Step Player Flying Bubble Projectile
      if (playing && sim.myShot) {
        const shot = sim.myShot;
        const subSteps = 3;
        const subDt = dt / subSteps;
        const minX = MAIN_X0 + MAIN_R;
        const maxX = MAIN_X0 + MAIN_W - MAIN_R;
        const minY = MAIN_Y0 + MAIN_R;
        const hitDist2 = (MAIN_R * 1.85) * (MAIN_R * 1.85);
        let landed = false;

        for (let s = 0; s < subSteps; s++) {
          shot.x += shot.vx * subDt;
          shot.y += shot.vy * subDt;

          if (shot.x <= minX) {
            shot.x = minX;
            shot.vx = Math.abs(shot.vx);
          } else if (shot.x >= maxX) {
            shot.x = maxX;
            shot.vx = -Math.abs(shot.vx);
          }

          if (shot.y <= minY) {
            shot.y = minY;
            landed = true;
            break;
          }

          for (let r = 0; r < sim.myGrid.rows; r++) {
            const rowCells = sim.myGrid.cells[r];
            for (let c = 0; c < rowCells.length; c++) {
              if (rowCells[c] === null) continue;
              const center = getBubbleCellCenter(r, c, MAIN_R, sim.myGrid.parity);
              const dx = MAIN_X0 + center.x - shot.x;
              const dy = MAIN_Y0 + center.y - shot.y;
              if (dx * dx + dy * dy <= hitDist2) {
                landed = true;
                break;
              }
            }
            if (landed) break;
          }
          if (landed) break;
        }

        if (landed) {
          const snapped = snapBubbleToHexCell(
            sim.myGrid,
            shot.x - MAIN_X0,
            shot.y - MAIN_Y0,
            MAIN_R,
          );
          const resolved = resolveBubbleShotOnGrid(
            sim.myGrid,
            snapped.row,
            snapped.col,
            shot.color,
          );
          sim.myGrid = resolved.grid;
          sim.myShot = null;

          const popN = resolved.poppedCells.length;
          const dropN = resolved.droppedCells.length;

          if (popN > 0) {
            sim.myCombo += 1;
            sim.myShotsSinceDrop = 0;
            for (const cell of resolved.poppedCells) {
              const pt = getBubbleCellCenter(cell.row, cell.col, MAIN_R, sim.myGrid.parity);
              spawnBurst(MAIN_X0 + pt.x, MAIN_Y0 + pt.y, shot.color, 5);
            }
            for (const cell of resolved.droppedCells) {
              const pt = getBubbleCellCenter(cell.row, cell.col, MAIN_R, sim.myGrid.parity);
              sim.falling.push({
                x: MAIN_X0 + pt.x,
                y: MAIN_Y0 + pt.y,
                vx: (Math.random() - 0.5) * 110,
                vy: -55 - Math.random() * 55,
                r: MAIN_R,
                color: Math.floor(Math.random() * BUBBLE_PALETTE.length),
                alpha: 1,
              });
            }

            // Check All-Clear bonus!
            const anyLeft = sim.myGrid.cells.some((row) => row.some((v) => v !== null));
            let bonusDelta =
              popN * 25 + dropN * 45 + (sim.myCombo > 1 ? (sim.myCombo - 1) * 30 : 0);
            if (!anyLeft) {
              bonusDelta += 250;
              sim.myGrid = createInitialBubbleGrid(BUBBLE_ROWS, BUBBLE_COLS, 4);
              sim.banners.push({
                x: MAIN_LAUNCH_X,
                y: STAGE_H * 0.42,
                text: '✨ DỌN SẠCH BẢNG +250!',
                color: '#FDE047',
                life: 0,
                maxLife: 1.4,
              });
            }

            const centerSnap = getBubbleCellCenter(
              snapped.row,
              snapped.col,
              MAIN_R,
              sim.myGrid.parity,
            );
            sim.banners.push({
              x: clamp(MAIN_X0 + centerSnap.x, MAIN_X0 + 60, MAIN_X0 + MAIN_W - 60),
              y: MAIN_Y0 + centerSnap.y,
              text:
                sim.myCombo > 1
                  ? `🔥 +${bonusDelta} (×${sim.myCombo})`
                  : `+${bonusDelta}`,
              color: sim.myCombo > 1 ? '#FDE047' : '#6EE7B7',
              life: 0,
              maxLife: 0.95,
            });

            if (popN + dropN >= 5) {
              soundManager.playBigHit();
            } else {
              soundManager.playCorrect();
            }

            if (me) {
              void onActionRef.current({
                type: 'REPORT_POP',
                playerId: me.id,
                poppedCount: popN,
                droppedCount: dropN,
                combo: sim.myCombo,
                scoreDelta: bonusDelta,
              });
            }
          } else {
            sim.myCombo = 0;
            sim.myShotsSinceDrop += 1;
            // Gentle arcade pressure: every 6 non-popping shots, drop 1 ceiling row
            if (sim.myShotsSinceDrop >= 6 && !resolved.overflowed) {
              sim.myShotsSinceDrop = 0;
              const pushed = pushPenaltyRow(sim.myGrid, 1);
              sim.myGrid = pushed.grid;
              if (pushed.overflowed && me && !sim.myOverflowReported) {
                sim.myOverflowReported = true;
                void onActionRef.current({ type: 'PLAYER_OVERFLOW', playerId: me.id });
              }
            }
          }

          if (resolved.overflowed && me && !sim.myOverflowReported) {
            sim.myOverflowReported = true;
            void onActionRef.current({ type: 'PLAYER_OVERFLOW', playerId: me.id });
          }

          // Keep shooter colors aligned with active colors on board
          const activeColors = getActiveBubbleColors(sim.myGrid);
          if (!activeColors.includes(sim.myColor)) {
            sim.myColor = pickBubbleColor(sim.myGrid);
          }
          if (!activeColors.includes(sim.myNextColor)) {
            sim.myNextColor = pickBubbleColor(sim.myGrid);
          }
          setQueuePreview({ cur: sim.myColor, next: sim.myNextColor });
        }
      }

      // 3. Step Live Rival / Bot Board (Bot fires real shots; Online opponent shows lively reactive pops!)
      if (playing && opp) {
        if (opp.isBot) {
          // Consume Bot incoming penalty rows
          if (opp.pendingPenaltyRows > 0 && !sim.rivalShot && !sim.rivalOverflowReported) {
            const rowsToPush = Math.min(2, opp.pendingPenaltyRows);
            const pushed = pushPenaltyRow(sim.rivalGrid, rowsToPush);
            sim.rivalGrid = pushed.grid;
            void onActionRef.current({
              type: 'CONSUME_PENALTY',
              playerId: opp.id,
              rows: rowsToPush,
            });
            if (pushed.overflowed) {
              sim.rivalOverflowReported = true;
              void onActionRef.current({ type: 'PLAYER_OVERFLOW', playerId: opp.id });
            }
          }

          if (sim.rivalShot) {
            const bShot = sim.rivalShot;
            const minX = RIVAL_X0 + RIVAL_R;
            const maxX = RIVAL_X0 + RIVAL_W - RIVAL_R;
            const minY = RIVAL_Y0 + RIVAL_R;
            const hitDist2 = (RIVAL_R * 1.85) * (RIVAL_R * 1.85);
            let landed = false;

            for (let s = 0; s < 2; s++) {
              bShot.x += bShot.vx * (dt / 2);
              bShot.y += bShot.vy * (dt / 2);
              if (bShot.x <= minX) {
                bShot.x = minX;
                bShot.vx = Math.abs(bShot.vx);
              } else if (bShot.x >= maxX) {
                bShot.x = maxX;
                bShot.vx = -Math.abs(bShot.vx);
              }
              if (bShot.y <= minY) {
                bShot.y = minY;
                landed = true;
                break;
              }
              for (let r = 0; r < sim.rivalGrid.rows; r++) {
                const rowCells = sim.rivalGrid.cells[r];
                for (let c = 0; c < rowCells.length; c++) {
                  if (rowCells[c] === null) continue;
                  const pt = getBubbleCellCenter(r, c, RIVAL_R, sim.rivalGrid.parity);
                  const dx = RIVAL_X0 + pt.x - bShot.x;
                  const dy = RIVAL_Y0 + pt.y - bShot.y;
                  if (dx * dx + dy * dy <= hitDist2) {
                    landed = true;
                    break;
                  }
                }
                if (landed) break;
              }
              if (landed) break;
            }

            if (landed) {
              const snapped = snapBubbleToHexCell(
                sim.rivalGrid,
                bShot.x - RIVAL_X0,
                bShot.y - RIVAL_Y0,
                RIVAL_R,
              );
              const resolved = resolveBubbleShotOnGrid(
                sim.rivalGrid,
                snapped.row,
                snapped.col,
                bShot.color,
              );
              sim.rivalGrid = resolved.grid;
              sim.rivalShot = null;

              const popN = resolved.poppedCells.length;
              const dropN = resolved.droppedCells.length;
              if (popN > 0) {
                sim.rivalCombo += 1;
                for (const cell of resolved.poppedCells) {
                  const pt = getBubbleCellCenter(cell.row, cell.col, RIVAL_R, sim.rivalGrid.parity);
                  spawnBurst(RIVAL_X0 + pt.x, RIVAL_Y0 + pt.y, bShot.color, 3);
                }
                const anyLeft = sim.rivalGrid.cells.some((row) => row.some((v) => v !== null));
                if (!anyLeft) {
                  sim.rivalGrid = createInitialBubbleGrid(BUBBLE_ROWS, BUBBLE_COLS, 4);
                }
                void onActionRef.current({
                  type: 'REPORT_POP',
                  playerId: opp.id,
                  poppedCount: popN,
                  droppedCount: dropN,
                  combo: sim.rivalCombo,
                });
              } else {
                sim.rivalCombo = 0;
              }

              if (resolved.overflowed && !sim.rivalOverflowReported) {
                sim.rivalOverflowReported = true;
                void onActionRef.current({ type: 'PLAYER_OVERFLOW', playerId: opp.id });
              }
              sim.rivalColor = pickBubbleColor(sim.rivalGrid);
            }
          } else if (!sim.rivalOverflowReported) {
            sim.rivalTimerMs -= dt * 1000;
            if (sim.rivalTimerMs <= 0) {
              sim.rivalTimerMs = readBotIntervalMs() * (0.85 + Math.random() * 0.3);
              const plan = computeBubbleBotShot(sim.rivalGrid, sim.rivalColor, RIVAL_R);
              sim.rivalAimAngle = plan.angleRad;
              sim.rivalShot = {
                x: RIVAL_LAUNCH_X,
                y: RIVAL_LAUNCH_Y,
                vx: Math.cos(plan.angleRad) * BOT_SHOT_SPEED,
                vy: Math.sin(plan.angleRad) * BOT_SHOT_SPEED,
                color: sim.rivalColor,
              };
            }
          }
        } else if (opp.popped > sim.rivalLastKnownPopped) {
          // Online human rival popped bubbles -> animate celebratory spark burst on rival mini-board
          sim.rivalLastKnownPopped = opp.popped;
          spawnBurst(
            RIVAL_X0 + RIVAL_W * (0.25 + Math.random() * 0.5),
            RIVAL_Y0 + 80 + Math.random() * 70,
            Math.floor(Math.random() * BUBBLE_PALETTE.length),
            6,
          );
          sim.banners.push({
            x: RIVAL_LAUNCH_X,
            y: RIVAL_Y0 + 120,
            text: `🔥 ${opp.score}đ`,
            color: '#38BDF8',
            life: 0,
            maxLife: 0.9,
          });
        }
      }

      // 4. Step Particles, Falling Orphans & Banners
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const pt = sim.particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          sim.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 320 * dt;
      }

      for (let i = sim.falling.length - 1; i >= 0; i--) {
        const fb = sim.falling[i];
        fb.x += fb.vx * dt;
        fb.y += fb.vy * dt;
        fb.vy += 760 * dt;
        fb.alpha = Math.max(0, fb.alpha - dt * 1.15);
        if (fb.y > STAGE_H + 30 || fb.alpha <= 0.02) {
          sim.falling.splice(i, 1);
        }
      }

      for (let i = sim.banners.length - 1; i >= 0; i--) {
        const bn = sim.banners[i];
        bn.life += dt;
        bn.y -= 28 * dt;
        if (bn.life >= bn.maxLife) {
          sim.banners.splice(i, 1);
        }
      }

      // =========================================================================
      // 5. FAST OPAQUE RENDER (1 backdrop blit + cached sprite drawImages!)
      // =========================================================================
      const sprites = spriteCacheRef.current;
      const bgCache = backdropRef.current;
      if (bgCache) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(bgCache.canvas, 0, 0, canvas.width, canvas.height);
      }

      const scaleX = canvas.width / STAGE_W;
      const scaleY = canvas.height / STAGE_H;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      // Draw Main Board Bubbles via sprite cache
      if (sprites) {
        const mainDiam = MAIN_R * 2 + 2;
        for (let r = 0; r < sim.myGrid.rows; r++) {
          const rowCells = sim.myGrid.cells[r];
          for (let c = 0; c < rowCells.length; c++) {
            const color = rowCells[c];
            if (color === null) continue;
            const pt = getBubbleCellCenter(r, c, MAIN_R, sim.myGrid.parity);
            const sp = sprites[color % sprites.length];
            ctx.drawImage(sp, MAIN_X0 + pt.x - mainDiam / 2, MAIN_Y0 + pt.y - mainDiam / 2, mainDiam, mainDiam);
          }
        }
      }

      // Draw Dotted Wall-Bounce Laser Aim Guide (only when aiming & playing)
      if (playing && !sim.myShot) {
        const laserPts = computeBounceLaserPoints(sim.myGrid, sim.aimAngle);
        const curPal = BUBBLE_PALETTE[sim.myColor % BUBBLE_PALETTE.length];

        ctx.save();
        ctx.strokeStyle = curPal.light;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.setLineDash([6, 8]);
        ctx.lineDashOffset = -(now / 28);
        ctx.beginPath();
        ctx.moveTo(laserPts[0].x, laserPts[0].y);
        for (let i = 1; i < laserPts.length; i++) {
          ctx.lineTo(laserPts[i].x, laserPts[i].y);
        }
        ctx.stroke();

        // Translucent target ghost ring at laser endpoint
        const tip = laserPts[laserPts.length - 1];
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, MAIN_R * 0.88, 0, Math.PI * 2);
        ctx.strokeStyle = curPal.rim;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      // Draw Player Cannon Barrel + Active & Next Bubbles
      ctx.save();
      ctx.translate(MAIN_LAUNCH_X, MAIN_LAUNCH_Y);
      ctx.rotate(sim.aimAngle + Math.PI / 2);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -11, -34, 22, 34, 7);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (sprites) {
        if (!sim.myShot) {
          const spCur = sprites[sim.myColor % sprites.length];
          ctx.drawImage(spCur, MAIN_LAUNCH_X - MAIN_R, MAIN_LAUNCH_Y - MAIN_R, MAIN_R * 2, MAIN_R * 2);
        } else {
          const spFly = sprites[sim.myShot.color % sprites.length];
          ctx.drawImage(spFly, sim.myShot.x - MAIN_R, sim.myShot.y - MAIN_R, MAIN_R * 2, MAIN_R * 2);
        }

        // Next-up bubble badge beside launcher
        const nextR = 13;
        const nextX = MAIN_LAUNCH_X + 54;
        const nextY = MAIN_LAUNCH_Y + 4;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.beginPath();
        ctx.arc(nextX, nextY, nextR + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        const spNext = sprites[sim.myNextColor % sprites.length];
        ctx.drawImage(spNext, nextX - nextR, nextY - nextR, nextR * 2, nextR * 2);
      }

      // Draw Rival / Bot Mini-Board Header & Bubbles
      ctx.fillStyle = '#E0F2FE';
      ctx.font = '800 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const rivalLabel = opp
        ? `${getAvatarById(opp.avatarId).emoji} ${opp.name} (${opp.score}đ)`
        : 'Đối thủ';
      ctx.fillText(rivalLabel.slice(0, 22), RIVAL_X0 + 4, RIVAL_Y0 - 13);

      if (sprites) {
        const rivalDiam = RIVAL_R * 2 + 1.5;
        for (let r = 0; r < sim.rivalGrid.rows; r++) {
          const rowCells = sim.rivalGrid.cells[r];
          for (let c = 0; c < rowCells.length; c++) {
            const color = rowCells[c];
            if (color === null) continue;
            const pt = getBubbleCellCenter(r, c, RIVAL_R, sim.rivalGrid.parity);
            const sp = sprites[color % sprites.length];
            ctx.drawImage(
              sp,
              RIVAL_X0 + pt.x - rivalDiam / 2,
              RIVAL_Y0 + pt.y - rivalDiam / 2,
              rivalDiam,
              rivalDiam,
            );
          }
        }

        // Bot launcher & flying shot on Rival board
        if (opp?.isBot) {
          ctx.save();
          ctx.translate(RIVAL_LAUNCH_X, RIVAL_LAUNCH_Y);
          ctx.rotate(sim.rivalAimAngle + Math.PI / 2);
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.5;
          drawRoundedRectPath(ctx, -7, -22, 14, 22, 5);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          if (sim.rivalShot) {
            const spBot = sprites[sim.rivalShot.color % sprites.length];
            ctx.drawImage(
              spBot,
              sim.rivalShot.x - RIVAL_R,
              sim.rivalShot.y - RIVAL_R,
              RIVAL_R * 2,
              RIVAL_R * 2,
            );
          } else {
            const spBotIdle = sprites[sim.rivalColor % sprites.length];
            ctx.drawImage(
              spBotIdle,
              RIVAL_LAUNCH_X - RIVAL_R,
              RIVAL_LAUNCH_Y - RIVAL_R,
              RIVAL_R * 2,
              RIVAL_R * 2,
            );
          }
        }
      }

      // Draw Falling Orphan Bubbles
      if (sprites && sim.falling.length > 0) {
        ctx.save();
        for (const fb of sim.falling) {
          ctx.globalAlpha = fb.alpha;
          const sp = sprites[fb.color % sprites.length];
          ctx.drawImage(sp, fb.x - fb.r, fb.y - fb.r, fb.r * 2, fb.r * 2);
        }
        ctx.restore();
      }

      // Draw Burst Particles (pure fast circles)
      if (sim.particles.length > 0) {
        ctx.save();
        for (const pt of sim.particles) {
          ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw Floating Score / Combo Banners
      if (sim.banners.length > 0) {
        ctx.save();
        ctx.font = '900 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const bn of sim.banners) {
          ctx.globalAlpha = Math.max(0, 1 - bn.life / bn.maxLife);
          ctx.fillStyle = '#0F172A';
          ctx.fillText(bn.text, bn.x + 1, bn.y + 1);
          ctx.fillStyle = bn.color;
          ctx.fillText(bn.text, bn.x, bn.y);
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(stepAndDraw);
    };

    rafId = requestAnimationFrame(stepAndDraw);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [actingPlayerId]);

  const dispatchControl = async (action: BubbleShooterAction) => {
    if (busy) return;
    setBusy(true);
    try {
      await onAction(action);
    } finally {
      setBusy(false);
    }
  };

  const handleSendChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId)
    : state.roundWinnerId
      ? state.players.find((p) => p.id === state.roundWinnerId)
      : null;

  const curPal = BUBBLE_PALETTE[queuePreview.cur % BUBBLE_PALETTE.length];
  const nextPal = BUBBLE_PALETTE[queuePreview.next % BUBBLE_PALETTE.length];

  return (
    <GameChromeV3
      preset="casino_purple"
      celebrate={isGameOver && state.winnerId === actingPlayerId}
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => (isHost ? void onBackToLobby() : onLeave())}
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold transition cursor-pointer"
            title={isHost ? 'Về sảnh phòng' : 'Rời phòng'}
          >
            {isHost ? <ArrowLeft className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isHost ? 'Sảnh' : 'Thoát'}</span>
          </button>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-fuchsia-500/25 border border-fuchsia-300/35">
            <span className="text-sm leading-none">🔮</span>
            <span className="text-[11px] sm:text-xs font-black tracking-tight truncate max-w-[115px] sm:max-w-[165px]">
              Bắn Bóng Đôi
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[10px] font-bold transition cursor-pointer"
            >
              {copiedInvite ? (
                <Check className="w-3 h-3 text-emerald-300" />
              ) : (
                <Link2 className="w-3 h-3 text-amber-200" />
              )}
              <span className="hidden md:inline font-mono">#{snapshot.roomCode}</span>
            </button>
          )}
        </>
      }
      centerSlot={
        <div
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border truncate ${
            isTerminal
              ? 'bg-amber-400/90 border-white text-slate-950'
              : (myPlayer?.pendingPenaltyRows ?? 0) > 0
                ? 'bg-rose-500/90 border-rose-200 text-white animate-pulse'
                : 'bg-slate-950/65 border-white/20 text-fuchsia-100'
          }`}
        >
          {isGameOver
            ? `🏆 ${winnerPlayer?.name ?? 'Người thắng'} vô địch!`
            : isRoundOver
              ? `✨ ${winnerPlayer?.name ?? 'Người thắng'} thắng Ván #${state.roundNumber}!`
              : (myPlayer?.pendingPenaltyRows ?? 0) > 0
                ? `⚡ Sắp nhận +${myPlayer?.pendingPenaltyRows} hàng bóng cản!`
                : `Ván #${state.roundNumber} · Mốc ${state.settings.targetScore}đ (BO${state.settings.targetWins * 2 - 1})`}
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => {
              setShowChat((v) => !v);
              setUnreadChat(0);
            }}
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
            title="Chat & Cảm xúc"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 text-rose-300" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
            title="Luật Bắn Bóng Đôi"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-200" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 hidden sm:flex items-center justify-center transition cursor-pointer"
            title="Toàn màn hình"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
          </button>
        </>
      }
    >
      <div className="flex-1 min-h-0 flex flex-row gap-2 [@media(min-height:520px)]:gap-3 px-2 py-1.5 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* LEFT/CENTER: Single Opaque 60fps Dual-Board Canvas */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Bắn Bóng"
          className="flex-1 min-w-0 h-full flex items-center justify-center relative overflow-hidden"
        >
          <div
            style={{ aspectRatio: `${STAGE_W} / ${STAGE_H}` }}
            className="h-full max-h-full max-w-full flex items-center justify-center relative"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onContextMenu={(e) => {
                e.preventDefault();
                handleSwapBubble();
              }}
              className="w-full h-full rounded-2xl border border-fuchsia-300/35 shadow-[0_14px_38px_rgba(0,0,0,0.55)] touch-none cursor-crosshair"
            />
          </div>

          {/* Floating Reactions */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%` }}
                className="absolute bottom-6 flex flex-col items-center animate-bounce"
              >
                <span className="text-3xl drop-shadow-lg">{r.emoji}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-slate-950/80 text-[9px] font-bold text-white">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* Round Over / Game Over Centered Modal (clear of bottom-right Dare Wheel!) */}
          {isTerminal && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-3">
              <div className="glass-panel-dark bg-slate-950/90 rounded-2xl p-4 [@media(min-height:520px)]:p-5 max-w-xs w-full text-center border border-fuchsia-300/55 shadow-2xl space-y-2.5 animate-pop-in">
                <div className="text-3xl leading-none">{isGameOver ? '🏆' : '✨'}</div>
                <div className="text-base [@media(min-height:520px)]:text-lg font-black text-amber-200">
                  {isGameOver
                    ? `${winnerPlayer?.name ?? 'Người thắng'} vô địch!`
                    : `${winnerPlayer?.name ?? 'Người thắng'} thắng Ván #${state.roundNumber}!`}
                </div>
                <p className="text-xs text-white/85 font-semibold leading-snug">
                  {state.winReason ?? state.statusText}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void dispatchControl({
                        type: isGameOver ? 'REMATCH' : 'NEXT_ROUND',
                        playerId: actingPlayerId,
                      })
                    }
                    className="arcade-btn-3d px-4 py-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-rose-500 text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {isGameOver ? 'Chơi lại' : 'Ván tiếp theo'}
                  </button>
                  {!isGameOver && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void dispatchControl({ type: 'REMATCH', playerId: actingPlayerId })
                      }
                      className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Đặt lại
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT HUD & CONTROLS RAIL */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bảng Điểm & Thao Tác"
          className={`w-[195px] sm:w-[225px] [@media(min-height:520px)]:w-[258px] shrink-0 h-full flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2 min-h-0 ${
            isTerminal ? 'pb-11' : ''
          }`}
        >
          {/* Scorecards for Both Players */}
          {[myPlayer, rivalPlayer].map((p, idx) => {
            if (!p) return null;
            const avatar = getAvatarById(p.avatarId);
            const pct = Math.min(100, Math.round((p.score / Math.max(1, state.settings.targetScore)) * 100));
            const isSelf = idx === 0;
            return (
              <div
                key={p.id}
                className={`rounded-xl px-2.5 py-1.5 border ${
                  isSelf
                    ? 'bg-fuchsia-500/20 border-fuchsia-300/60'
                    : 'bg-slate-950/60 border-sky-300/30'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base leading-none shrink-0">{avatar.emoji}</span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-black truncate">{p.name}</div>
                      <div className="text-[9px] text-amber-200/90 font-bold flex items-center gap-1">
                        <span>{p.score}đ</span>
                        {p.combo > 1 && (
                          <span className="px-1 rounded bg-amber-400/25 text-amber-200">
                            🔥×{p.combo}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {Array.from({ length: state.settings.targetWins }).map((_, wIdx) => (
                      <span
                        key={wIdx}
                        className={`text-xs leading-none ${
                          wIdx < p.wins ? 'opacity-100' : 'opacity-25'
                        }`}
                      >
                        ⭐
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full transition-all duration-300 ${
                      isSelf
                        ? 'bg-gradient-to-r from-fuchsia-400 to-rose-400'
                        : 'bg-gradient-to-r from-sky-400 to-cyan-300'
                    }`}
                  />
                </div>
                {p.pendingPenaltyRows > 0 && (
                  <div className="mt-1 inline-flex items-center gap-1 text-[9px] font-black text-rose-200">
                    <Zap className="w-2.5 h-2.5 text-amber-300" />+{p.pendingPenaltyRows} hàng bóng cản!
                  </div>
                )}
              </div>
            );
          })}

          {/* Shooter Bubble Swap + Quick Fire Controls */}
          <div className="rounded-xl bg-slate-950/60 border border-white/15 p-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-black text-fuchsia-200">
              <span>Bóng bắn / Tiếp theo</span>
              <span className="flex items-center gap-1.5">
                <span
                  style={{ backgroundColor: curPal.mid }}
                  className="w-4 h-4 rounded-full border-2 border-white inline-block"
                  title={`Đang nạp: ${curPal.name}`}
                />
                <span className="text-white/50">⇄</span>
                <span
                  style={{ backgroundColor: nextPal.mid }}
                  className="w-3 h-3 rounded-full border border-white/75 inline-block"
                  title={`Tiếp theo: ${nextPal.name}`}
                />
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={state.phase !== 'playing'}
                onClick={handleSwapBubble}
                className="py-1.5 px-2 rounded-xl bg-white/12 hover:bg-white/22 disabled:opacity-45 border border-fuchsia-300/40 text-fuchsia-100 font-black text-[11px] inline-flex items-center justify-center gap-1 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Đổi bóng
              </button>
              <button
                type="button"
                disabled={state.phase !== 'playing'}
                onClick={fireMyBubble}
                className="arcade-btn-3d py-1.5 px-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-rose-500 disabled:opacity-45 text-white font-black text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
                Bắn!
              </button>
            </div>
          </div>

          {/* Live Match Event Box */}
          <div className="flex-1 min-h-0 rounded-xl bg-slate-950/50 border border-white/15 px-2 py-1.5 text-[10px] text-white/85 font-semibold leading-snug overflow-hidden line-clamp-3">
            {state.lastEvent}
          </div>

          {/* Quick Reactions */}
          <div className="flex items-center justify-between gap-1 px-1.5 py-1 rounded-xl bg-slate-950/50 border border-white/10">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="flex-1 h-6 rounded-lg hover:bg-white/15 text-sm leading-none flex items-center justify-center transition active:scale-90 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </aside>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div className="absolute top-9 right-0 bottom-0 w-72 max-w-[85vw] z-40 bg-slate-950/94 border-l border-white/15 flex flex-col p-3 gap-2 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-fuchsia-200">💬 Trò chuyện cặp đôi</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {REACTION_EMOJIS.slice(0, 8).map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-sm cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
            {snapshot.chat.length === 0 ? (
              <div className="text-[11px] text-white/50 text-center py-4">
                Chưa có tin nhắn nào.
              </div>
            ) : (
              snapshot.chat.map((msg) => (
                <div key={msg.id} className="rounded-lg bg-white/10 px-2 py-1 text-[11px]">
                  <span className="font-black text-fuchsia-200">{msg.senderName}: </span>
                  <span className="text-white/90">{msg.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendChatSubmit} className="flex gap-1.5">
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn tin..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-fuchsia-300"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-fuchsia-400 text-slate-950 font-black cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/78 flex items-center justify-center p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="glass-panel-dark bg-slate-950/92 rounded-2xl max-w-md w-full p-4 border border-fuchsia-300/40 space-y-2.5 text-xs text-white/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-fuchsia-200">🔮 Luật Bắn Bóng Đôi 60fps</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
              <li><b>Kéo ngắm & thả tay</b> (hoặc chạm trực tiếp lên bảng) để bắn bóng. Tia laser chấm đứt hỗ trợ nảy tường siêu chuẩn!</li>
              <li>Ghép từ <b>3 bóng cùng màu</b> trở lên để nổ. Các chùm bóng bị tách rời trần sẽ <b>rơi rụng dây chuyền (+45đ/bóng)</b>!</li>
              <li><b>Tấn công đối thủ</b>: Nổ <b>5+ bóng</b> cùng lúc hoặc tạo chuỗi <b>Combo</b> sẽ đẩy hàng bóng cản sang bảng đối thủ (hoặc hóa giải hàng bóng cản đang hướng về bạn!).</li>
              <li>Bấm <b>🔄 Đổi bóng</b> (hoặc phím <b>C / chuột phải</b>) để tráo bóng đang nạp với bóng tiếp theo. Đạt <b>{state.settings.targetScore} điểm</b> trước hoặc khiến đối thủ tràn vạch đỏ sẽ thắng ván!</li>
            </ul>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
