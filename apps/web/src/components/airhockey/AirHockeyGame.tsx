import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  AIR_HOCKEY_CENTER_X,
  AIR_HOCKEY_CENTER_Y,
  AIR_HOCKEY_HEIGHT,
  AIR_HOCKEY_WIDTH,
  REACTION_EMOJIS,
  computeAirHockeyBotTarget,
  createInitialRinkState,
  getAirHockeyBotSpeed,
  getAirHockeyPlayer,
  getAvatarById,
  stepAirHockeyPhysics,
  type AirHockeyAction,
  type AirHockeyRinkState,
  type AirHockeySide,
  type AirHockeyState,
  type AirHockeyTargetPoint,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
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
  Play,
  RotateCcw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { GameTable3DBackdrop } from '../../three';
import { getCanvas2DMaxDpr } from '../../three/quality';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface AirHockeyGameProps {
  snapshot: RoomSnapshot;
  state: AirHockeyState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: AirHockeyAction) => Promise<{ ok: boolean; error?: string }>;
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
}

const RINK_ASPECT = AIR_HOCKEY_WIDTH / AIR_HOCKEY_HEIGHT;

const BOT_LEVEL_LABEL: Record<AirHockeyState['settings']['botLevel'], string> = {
  chill: 'Bot Nhẹ',
  normal: 'Bot Chuẩn',
  pro: 'Bot Pro',
};

function drawHeartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.32);
  ctx.bezierCurveTo(
    cx - size * 0.72,
    cy - size * 0.12,
    cx - size * 0.45,
    cy - size * 0.72,
    cx,
    cy - size * 0.24
  );
  ctx.bezierCurveTo(
    cx + size * 0.45,
    cy - size * 0.72,
    cx + size * 0.72,
    cy - size * 0.12,
    cx,
    cy + size * 0.32
  );
  ctx.closePath();
}

function drawMallet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  primaryHex: string,
  glowHex: string,
  haloRgba: string,
  emoji: string
): void {
  ctx.save();

  // Fast radial outer neon halo (layered fill)
  const haloRadius = radius * 1.52;
  const haloGrad = ctx.createRadialGradient(x, y, radius * 0.65, x, y, haloRadius);
  haloGrad.addColorStop(0, haloRgba);
  haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.beginPath();
  ctx.arc(x, y, haloRadius, 0, Math.PI * 2);
  ctx.fillStyle = haloGrad;
  ctx.fill();

  // Outer mallet rim
  const bodyGrad = ctx.createRadialGradient(x - radius * 0.25, y - radius * 0.25, 4, x, y, radius);
  bodyGrad.addColorStop(0, '#FFFFFF');
  bodyGrad.addColorStop(0.28, primaryHex);
  bodyGrad.addColorStop(1, glowHex);

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.stroke();

  // Inner raised handle ring
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.58, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.stroke();

  // Cute player avatar emblem
  ctx.font = `${Math.round(radius * 0.72)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, x, y + 1);
  ctx.restore();
}

function buildAirHockeyBgCanvas(
  pixelW: number,
  pixelH: number,
  goalHalfHeight: number
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = pixelW;
  off.height = pixelH;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const W = AIR_HOCKEY_WIDTH;
  const H = AIR_HOCKEY_HEIGHT;
  const CX = AIR_HOCKEY_CENTER_X;
  const CY = AIR_HOCKEY_CENTER_Y;
  const goalTop = CY - goalHalfHeight;
  const goalBottom = CY + goalHalfHeight;

  ctx.setTransform(pixelW / W, 0, 0, pixelH / H, 0, 0);

  // 1. Glossy Midnight-Ice Rink Surface
  const iceGrad = ctx.createLinearGradient(0, 0, W, H);
  iceGrad.addColorStop(0, '#1B1433');
  iceGrad.addColorStop(0.5, '#221A40');
  iceGrad.addColorStop(1, '#161B36');
  ctx.fillStyle = iceGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle side neon ambient glow
  const leftGlow = ctx.createRadialGradient(0, CY, 10, 0, CY, 340);
  leftGlow.addColorStop(0, 'rgba(255, 107, 139, 0.24)');
  leftGlow.addColorStop(1, 'rgba(255, 107, 139, 0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, CX, H);

  const rightGlow = ctx.createRadialGradient(W, CY, 10, W, CY, 340);
  rightGlow.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
  rightGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = rightGlow;
  ctx.fillRect(CX, 0, CX, H);

  // 2. Ice Markings (Center Line, Face-Off Circle, Glowing Heart Emblem)
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(CX, 16);
  ctx.lineTo(CX, H - 16);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center Circle
  ctx.beginPath();
  ctx.arc(CX, CY, 86, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 182, 193, 0.28)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Center Glowing Heart Emblem
  drawHeartPath(ctx, CX, CY + 4, 52);
  ctx.fillStyle = 'rgba(255, 107, 139, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 154, 178, 0.38)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Left Goal Crease (Rose-Coral)
  ctx.beginPath();
  ctx.arc(0, CY, goalHalfHeight + 22, -Math.PI / 2, Math.PI / 2);
  ctx.fillStyle = 'rgba(255, 107, 139, 0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 107, 139, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Right Goal Crease (Sky-Blue)
  ctx.beginPath();
  ctx.arc(W, CY, goalHalfHeight + 22, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // 3. Outer Glowing Rails & Illuminated Goal Mouths (layered soft neon strokes)
  ctx.save();
  const traceLeftRail = () => {
    ctx.beginPath();
    ctx.moveTo(CX, 5);
    ctx.lineTo(5, 5);
    ctx.lineTo(5, goalTop);
    ctx.moveTo(5, goalBottom);
    ctx.lineTo(5, H - 5);
    ctx.lineTo(CX, H - 5);
  };
  const traceRightRail = () => {
    ctx.beginPath();
    ctx.moveTo(CX, 5);
    ctx.lineTo(W - 5, 5);
    ctx.lineTo(W - 5, goalTop);
    ctx.moveTo(W - 5, goalBottom);
    ctx.lineTo(W - 5, H - 5);
    ctx.lineTo(CX, H - 5);
  };

  for (const [lw, col] of [
    [22, 'rgba(255, 107, 139, 0.16)'],
    [14, 'rgba(255, 107, 139, 0.34)'],
    [10, '#FF6B8B'],
  ] as const) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    traceLeftRail();
    ctx.stroke();
  }

  for (const [lw, col] of [
    [22, 'rgba(56, 189, 248, 0.16)'],
    [14, 'rgba(56, 189, 248, 0.34)'],
    [10, '#38BDF8'],
  ] as const) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    traceRightRail();
    ctx.stroke();
  }

  // Glowing Goal Slots
  ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
  ctx.fillRect(0, goalTop, 10, goalBottom - goalTop);
  ctx.fillStyle = 'rgba(14, 165, 233, 0.45)';
  ctx.fillRect(W - 10, goalTop, 10, goalBottom - goalTop);

  // Goal Posts with soft outer ring
  for (const [px, py, halo, col] of [
    [6, goalTop, 'rgba(253, 164, 175, 0.32)', '#FDA4AF'],
    [6, goalBottom, 'rgba(253, 164, 175, 0.32)', '#FDA4AF'],
    [W - 6, goalTop, 'rgba(125, 211, 252, 0.32)', '#7DD3FC'],
    [W - 6, goalBottom, 'rgba(125, 211, 252, 0.32)', '#7DD3FC'],
  ] as const) {
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.fillStyle = halo;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  }
  ctx.restore();

  return off;
}

function renderAirHockeyFrame(
  ctx: CanvasRenderingContext2D,
  bgCanvas: HTMLCanvasElement,
  canvasPixelW: number,
  canvasPixelH: number,
  rink: AirHockeyRinkState,
  trail: TrailPoint[],
  sparks: SparkParticle[],
  leftEmoji: string,
  rightEmoji: string,
  goalFlashAlpha: number,
  goalFlashSide: AirHockeySide | null
): void {
  const W = rink.width;
  const H = rink.height;

  // 1. 1:1 Pixel-Aligned Blit of Cached Static Rink Background
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgCanvas, 0, 0);
  ctx.setTransform(canvasPixelW / W, 0, 0, canvasPixelH / H, 0, 0);

  // 2. Puck Glowing Comet Trail
  if (trail.length > 1) {
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const frac = (i + 1) / trail.length;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, rink.puck.radius * (0.35 + frac * 0.55), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(251, 191, 36, ${(frac * 0.28).toFixed(3)})`;
      ctx.fill();
    }
  }

  // 3. Collision & Goal Spark Particles (2-ring translucent neon bloom)
  if (sparks.length > 0) {
    ctx.save();
    for (const p of sparks) {
      const alpha = Math.max(0, p.life / p.maxLife);
      const r = p.size * (0.4 + alpha * 0.6);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.24;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Glowing Puck (radial neon halo)
  ctx.save();
  const puckHaloR = rink.puck.radius * 1.95;
  const puckHalo = ctx.createRadialGradient(
    rink.puck.x,
    rink.puck.y,
    rink.puck.radius * 0.45,
    rink.puck.x,
    rink.puck.y,
    puckHaloR
  );
  puckHalo.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
  puckHalo.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.beginPath();
  ctx.arc(rink.puck.x, rink.puck.y, puckHaloR, 0, Math.PI * 2);
  ctx.fillStyle = puckHalo;
  ctx.fill();

  const puckGrad = ctx.createRadialGradient(
    rink.puck.x - 6,
    rink.puck.y - 6,
    3,
    rink.puck.x,
    rink.puck.y,
    rink.puck.radius
  );
  puckGrad.addColorStop(0, '#FFFBEB');
  puckGrad.addColorStop(0.55, '#FDE047');
  puckGrad.addColorStop(1, '#F59E0B');

  ctx.beginPath();
  ctx.arc(rink.puck.x, rink.puck.y, rink.puck.radius, 0, Math.PI * 2);
  ctx.fillStyle = puckGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.restore();

  // 5. Left (Rose) & Right (Sky) Mallets
  drawMallet(
    ctx,
    rink.leftPaddle.x,
    rink.leftPaddle.y,
    rink.leftPaddle.radius,
    '#FB7185',
    '#E11D48',
    'rgba(225, 29, 72, 0.36)',
    leftEmoji
  );
  drawMallet(
    ctx,
    rink.rightPaddle.x,
    rink.rightPaddle.y,
    rink.rightPaddle.radius,
    '#38BDF8',
    '#0284C7',
    'rgba(2, 132, 199, 0.36)',
    rightEmoji
  );

  // 6. Pre-serve Countdown Ring
  if (rink.countdownSec > 0.05) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(rink.puck.x, rink.puck.y, 44, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 15, 36, 0.72)';
    ctx.fill();
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 32px Nunito, Quicksand, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.ceil(rink.countdownSec)), rink.puck.x, rink.puck.y + 2);
    ctx.restore();
  }

  // 7. Goal Flash Overlay
  if (goalFlashAlpha > 0.02 && goalFlashSide) {
    ctx.save();
    ctx.fillStyle =
      goalFlashSide === 'left'
        ? `rgba(244, 63, 94, ${(goalFlashAlpha * 0.28).toFixed(3)})`
        : `rgba(14, 165, 233, ${(goalFlashAlpha * 0.28).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

export function AirHockeyGame({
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
}: AirHockeyGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const leftPlayer = state.players[0];
  const rightPlayer = state.players[1] ?? state.players[0];
  const leftAvatar = getAvatarById(leftPlayer.avatarId);
  const rightAvatar = getAvatarById(rightPlayer.avatarId);

  const isTwoHumanLocal = mode === 'local' && !leftPlayer.isBot && !rightPlayer.isBot;
  const mySide: AirHockeySide = myPlayerId === rightPlayer.id ? 'right' : 'left';
  const leftControlledByBot = leftPlayer.isBot || (!isTwoHumanLocal && mySide !== 'left');
  const rightControlledByBot = rightPlayer.isBot || (!isTwoHumanLocal && mySide !== 'right');

  const actingPlayerId = useMemo(() => {
    if (getAirHockeyPlayer(state, myPlayerId)) return myPlayerId;
    return leftPlayer.id;
  }, [state, myPlayerId, leftPlayer.id]);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgCacheRef = useRef<{
    canvas: HTMLCanvasElement;
    w: number;
    h: number;
    goalHalfHeight: number;
  } | null>(null);
  const [canvasDims, setCanvasDims] = useState<{ w: number; h: number }>({ w: 600, h: 336 });

  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeBanner, setActiveBanner] = useState<string | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  // Mutable 60fps simulation refs (never cause React re-renders per frame!)
  const stateRef = useRef<AirHockeyState>(state);
  const onActionRef = useRef(onAction);
  const actingPlayerIdRef = useRef(actingPlayerId);
  const controlFlagsRef = useRef({
    leftControlledByBot,
    rightControlledByBot,
    isTwoHumanLocal,
    mySide,
    leftEmoji: leftAvatar.emoji,
    rightEmoji: rightAvatar.emoji,
  });

  const rinkRef = useRef<AirHockeyRinkState>(createInitialRinkState(null, 0));
  const trailRef = useRef<TrailPoint[]>([]);
  const sparksRef = useRef<SparkParticle[]>([]);
  const goalFlashRef = useRef<{ alpha: number; side: AirHockeySide | null }>({
    alpha: 0,
    side: null,
  });
  const activePointersRef = useRef<
    Map<number, { side: AirHockeySide; x: number; y: number }>
  >(new Map());
  const humanTargetsRef = useRef<{
    left: AirHockeyTargetPoint | null;
    right: AirHockeyTargetPoint | null;
  }>({ left: null, right: null });
  const goalLockRef = useRef<boolean>(false);
  const lastSoundTimeRef = useRef<number>(0);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const prevChatCount = useRef<number>(snapshot.chat.length);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevScoreKey = useRef<string>('');
  const prevWinnerId = useRef<string | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  // Dismiss Rules modal or Chat drawer cleanly via Escape key
  useEffect(() => {
    if (!showRulesModal && !showChatDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showRulesModal) {
          setShowRulesModal(false);
        } else if (showChatDrawer) {
          setShowChatDrawer(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRulesModal, showChatDrawer]);

  // Sync live refs
  stateRef.current = state;
  onActionRef.current = onAction;
  actingPlayerIdRef.current = actingPlayerId;
  controlFlagsRef.current = {
    leftControlledByBot,
    rightControlledByBot,
    isTwoHumanLocal,
    mySide,
    leftEmoji: leftAvatar.emoji,
    rightEmoji: rightAvatar.emoji,
  };

  // Reset rink whenever match restarts or a synced goal score changes
  useEffect(() => {
    const scoreKey = `${state.round}_${state.phase}_${state.scores[leftPlayer.id] ?? 0}_${state.scores[rightPlayer.id] ?? 0}`;
    if (scoreKey === prevScoreKey.current) return;
    prevScoreKey.current = scoreKey;
    goalLockRef.current = false;

    if (state.phase === 'ready') {
      rinkRef.current = createInitialRinkState(null, 0);
      trailRef.current = [];
    } else if (state.phase === 'playing') {
      const totalGoals =
        (state.scores[leftPlayer.id] ?? 0) + (state.scores[rightPlayer.id] ?? 0);
      rinkRef.current = createInitialRinkState(
        totalGoals === 0 ? null : state.serveToSide,
        totalGoals === 0 ? 0.5 : 0.85
      );
      trailRef.current = [];
    }
  }, [
    state.round,
    state.phase,
    state.serveToSide,
    state.scores,
    leftPlayer.id,
    rightPlayer.id,
  ]);

  // Fit 1000 × 560 rink maximally inside `<main>` with ZERO scroll on 844×390, 667×375, 1440×900
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const pad = rect.height < 450 ? 8 : 20;
      const availW = Math.max(200, rect.width - pad);
      const availH = Math.max(120, rect.height - pad);
      let w = availW;
      let h = w / RINK_ASPECT;
      if (h > availH) {
        h = availH;
        w = h * RINK_ASPECT;
      }
      setCanvasDims({ w: Math.floor(w), h: Math.floor(h) });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Main 60fps HiDPI Physics & Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const spawnSparks = (x: number, y: number, color: string, count: number, power: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const speed = power * (0.45 + Math.random() * 0.85);
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          color,
          size: 3 + Math.random() * 4,
        });
      }
      if (sparksRef.current.length > 90) {
        sparksRef.current = sparksRef.current.slice(-90);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const curState = stateRef.current;
      const flags = controlFlagsRef.current;

      if (curState.phase === 'playing') {
        const botSpeed = getAirHockeyBotSpeed(curState.settings.botLevel);
        const leftTarget = flags.leftControlledByBot
          ? computeAirHockeyBotTarget(rinkRef.current, 'left', curState.settings.botLevel)
          : humanTargetsRef.current.left;
        const rightTarget = flags.rightControlledByBot
          ? computeAirHockeyBotTarget(rinkRef.current, 'right', curState.settings.botLevel)
          : humanTargetsRef.current.right;

        const step = stepAirHockeyPhysics(
          rinkRef.current,
          dt,
          leftTarget,
          rightTarget,
          {
            leftMaxSpeed: flags.leftControlledByBot ? botSpeed : 1850,
            rightMaxSpeed: flags.rightControlledByBot ? botSpeed : 1850,
          }
        );

        rinkRef.current = step.rink;

        // Puck comet trail
        const puckSpeed = Math.hypot(step.rink.puck.vx, step.rink.puck.vy);
        if (puckSpeed > 90) {
          trailRef.current.push({ x: step.rink.puck.x, y: step.rink.puck.y });
          if (trailRef.current.length > 14) {
            trailRef.current.shift();
          }
        } else if (trailRef.current.length > 0) {
          trailRef.current.shift();
        }

        // Impacts & sounds
        if (step.paddleHit && step.impactPoint) {
          const sparkColor = step.paddleHit === 'left' ? '#FB7185' : '#38BDF8';
          spawnSparks(step.impactPoint.x, step.impactPoint.y, sparkColor, 10, 320);
          if (now - lastSoundTimeRef.current > 45) {
            lastSoundTimeRef.current = now;
            if (step.impactPoint.speed > 620) {
              soundManager.playBigHit();
            } else {
              soundManager.playStone();
            }
          }
        } else if (step.wallHit) {
          spawnSparks(step.rink.puck.x, step.rink.puck.y, '#FDE047', 6, 200);
          if (now - lastSoundTimeRef.current > 55) {
            lastSoundTimeRef.current = now;
            soundManager.playStone();
          }
        }

        // Goal scored!
        if (step.scoredBy && !goalLockRef.current) {
          goalLockRef.current = true;
          const scorerSide = step.scoredBy;
          const scorer = scorerSide === 'left' ? curState.players[0] : curState.players[1];
          const flashColor = scorerSide === 'left' ? '#FB7185' : '#38BDF8';

          spawnSparks(
            step.impactPoint?.x ?? (scorerSide === 'left' ? AIR_HOCKEY_WIDTH - 10 : 10),
            step.impactPoint?.y ?? AIR_HOCKEY_CENTER_Y,
            flashColor,
            28,
            520
          );
          goalFlashRef.current = { alpha: 1, side: scorerSide };
          soundManager.playCoin();

          // Reset puck immediately to avoid double-trigger while action resolves
          rinkRef.current = createInitialRinkState(
            scorerSide === 'left' ? 'right' : 'left',
            0.9
          );
          trailRef.current = [];

          if (scorer) {
            void onActionRef.current({
              type: 'SCORE_GOAL',
              playerId: actingPlayerIdRef.current,
              scorerId: scorer.id,
            });
          }
        }
      }

      // Advance sparks & goal flash fade
      for (const sp of sparksRef.current) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
        sp.life -= dt;
      }
      sparksRef.current = sparksRef.current.filter((sp) => sp.life > 0);

      if (goalFlashRef.current.alpha > 0) {
        goalFlashRef.current.alpha = Math.max(0, goalFlashRef.current.alpha - dt * 1.9);
      }

      // Render HiDPI canvas frame (DPR capped for silky 60fps on iPhone Safari!)
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          const dpr = getCanvas2DMaxDpr();
          const rect = canvas.getBoundingClientRect();
          const cssW = rect.width > 0 ? rect.width : canvas.clientWidth;
          const cssH = rect.height > 0 ? rect.height : canvas.clientHeight;
          const targetW = Math.max(1, Math.round(cssW * dpr));
          const targetH = Math.max(1, Math.round(cssH * dpr));
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          const goalHalfH = rinkRef.current.goalHalfHeight;
          let cached = bgCacheRef.current;
          if (
            !cached ||
            cached.w !== targetW ||
            cached.h !== targetH ||
            cached.goalHalfHeight !== goalHalfH
          ) {
            cached = {
              canvas: buildAirHockeyBgCanvas(targetW, targetH, goalHalfH),
              w: targetW,
              h: targetH,
              goalHalfHeight: goalHalfH,
            };
            bgCacheRef.current = cached;
          }
          renderAirHockeyFrame(
            ctx,
            cached.canvas,
            canvas.width,
            canvas.height,
            rinkRef.current,
            trailRef.current,
            sparksRef.current,
            flags.leftEmoji,
            flags.rightEmoji,
            goalFlashRef.current.alpha,
            goalFlashRef.current.side
          );
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Banner auto-fade
  useEffect(() => {
    if (!state.lastBanner) {
      setActiveBanner(null);
      return;
    }
    setActiveBanner(state.lastBanner);
    const t = setTimeout(() => setActiveBanner(null), 2100);
    return () => clearTimeout(t);
  }, [state.lastBanner, state.scores, state.round]);

  // Victory confetti
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId && state.winnerId !== prevWinnerId.current) {
      prevWinnerId.current = state.winnerId;
      soundManager.playWin();
      try {
        confetti({
          particleCount: 120,
          spread: 85,
          origin: { y: 0.6 },
          colors: ['#FF6B8B', '#38BDF8', '#FBBF24', '#34D399', '#A855F7'],
        });
      } catch {
        // ignore headless env
      }
    } else if (state.phase !== 'game_over') {
      prevWinnerId.current = null;
    }
  }, [state.phase, state.winnerId]);

  // Fullscreen status
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Unread chat badge
  useEffect(() => {
    if (snapshot.chat.length > prevChatCount.current) {
      const diff = snapshot.chat.length - prevChatCount.current;
      if (!showChatDrawer) {
        setUnreadChat((n) => n + diff);
      }
    }
    prevChatCount.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChatDrawer]);

  useEffect(() => {
    if (showChatDrawer) {
      setUnreadChat(0);
      if (drawerTab === 'chat') {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [showChatDrawer, drawerTab, snapshot.chat.length]);

  // Floating emoji reactions
  useEffect(() => {
    const fresh: Array<ReactionEvent & { leftPct: number }> = [];
    for (const r of snapshot.recentReactions) {
      if (!seenReactionIds.current.has(r.id)) {
        seenReactionIds.current.add(r.id);
        fresh.push({ ...r, leftPct: 16 + Math.floor(Math.random() * 68) });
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

  // Multi-touch Pointer Event Handlers (simultaneous 2-finger support!)
  const toRinkPoint = (e: ReactPointerEvent<HTMLCanvasElement>): AirHockeyTargetPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * AIR_HOCKEY_WIDTH;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * AIR_HOCKEY_HEIGHT;
    return { x, y };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = toRinkPoint(e);
    const side: AirHockeySide = isTwoHumanLocal
      ? pt.x < AIR_HOCKEY_CENTER_X
        ? 'left'
        : 'right'
      : mySide;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }

    activePointersRef.current.set(e.pointerId, { side, x: pt.x, y: pt.y });
    humanTargetsRef.current[side] = pt;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = toRinkPoint(e);
    const tracked = activePointersRef.current.get(e.pointerId);
    if (tracked) {
      tracked.x = pt.x;
      tracked.y = pt.y;
      humanTargetsRef.current[tracked.side] = pt;
      return;
    }

    // Smooth mouse-hover tracking on desktop when playing single-player vs Bot / Online
    if (e.pointerType === 'mouse' && !isTwoHumanLocal && stateRef.current.phase === 'playing') {
      humanTargetsRef.current[mySide] = pt;
    }
  };

  const handlePointerEnd = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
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
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => {
      copiedTimerRef.current = null;
      setCopiedInvite(false);
    }, 2000);
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    void onSendChat(chatText);
    setChatText('');
  };

  const leftScore = state.scores[leftPlayer.id] ?? 0;
  const rightScore = state.scores[rightPlayer.id] ?? 0;
  const winnerPlayer = state.winnerId ? getAirHockeyPlayer(state, state.winnerId) : undefined;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col">
      <GameTable3DBackdrop
        preset="neon_arena"
        celebrate={state.phase === 'game_over'}
      />

      {/* Compact Single-Row Neon Glassmorphism 3.0 Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-9 sm:h-11 shrink-0 z-30 bg-[#120C28]/92 border-b border-cyan-400/25 px-2 sm:px-4 flex items-center justify-between gap-1.5 text-white"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer shrink-0"
            title="Rời phòng"
            aria-label="Rời phòng"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="font-black text-xs sm:text-sm truncate flex items-center gap-1.5">
            <span className="truncate">
              🏒 <span className="hidden md:inline">Khúc Côn Cầu Bàn</span>
              <span className="md:hidden">Air Hockey</span>
            </span>
            <span className="hidden md:inline-flex text-[10px] font-black px-1.5 py-0.5 rounded-lg bg-rose-500/25 text-rose-200 border border-rose-400/30 shrink-0">
              #{snapshot.roomCode}
            </span>
          </div>
        </div>

        {/* Center Live Scoreboard Pill */}
        <div className="shrink-0 bg-slate-950/90 border border-cyan-400/35 shadow-md flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-0.5 sm:py-1 rounded-full">
          <span className="text-xs sm:text-sm leading-none">{leftAvatar.emoji}</span>
          <span className="hidden lg:inline text-xs font-extrabold text-rose-200 max-w-[84px] truncate">
            {leftPlayer.name}
          </span>
          <span className="font-black text-sm sm:text-base text-rose-300 tabular-nums">
            {leftScore}
          </span>
          <span className="text-[11px] font-black text-white/40">—</span>
          <span className="font-black text-sm sm:text-base text-sky-300 tabular-nums">
            {rightScore}
          </span>
          <span className="hidden lg:inline text-xs font-extrabold text-sky-200 max-w-[84px] truncate">
            {rightPlayer.name}
          </span>
          <span className="text-xs sm:text-sm leading-none">{rightAvatar.emoji}</span>
          <span className="text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30 whitespace-nowrap">
            Chạm {state.settings.targetScore}
          </span>
        </div>

        {/* Right Compact Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {(leftPlayer.isBot || rightPlayer.isBot) && (
            <span className="hidden lg:inline-flex text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-200 border border-sky-400/30">
              🤖 {BOT_LEVEL_LABEL[state.settings.botLevel]}
            </span>
          )}

          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-lg bg-amber-400/20 text-amber-200 animate-pulse">
              Nối lại...
            </span>
          )}

          <GraphicsQualityToggle compact />

          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="p-1.5 sm:px-2 sm:py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white font-extrabold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
              title="Chép link mời"
              aria-label="Sao chép link mời bạn chơi"
            >
              {copiedInvite ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">{copiedInvite ? 'Đã chép' : 'Link mời'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowChatDrawer(true)}
            title="Chat & Cảm xúc"
            aria-label="Mở bảng chat và cảm xúc"
            aria-expanded={showChatDrawer}
            className="relative p-1.5 sm:px-2 sm:py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white font-extrabold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 text-rose-300" />
            <span className="hidden lg:inline">Chat</span>
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            title="Hướng dẫn chơi"
            aria-label="Luật chơi Khúc Côn Cầu Bàn"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-rose-200 transition cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Full-Bleed HiDPI 60fps Air Hockey Rink Stage */}
      <main
        ref={stageRef}
        data-ui-slot="board"
        data-ui-label="Bàn Chơi"
        className="relative z-10 flex-1 min-h-0 flex items-center justify-center p-1 sm:p-2.5 overflow-hidden"
      >
        {/* Crisp Aspect-Locked Ice Rink Container */}
        <div
          style={{ width: `${canvasDims.w}px`, height: `${canvasDims.h}px` }}
          className="relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_0_42px_rgba(34,211,238,0.22),0_0_42px_rgba(244,114,182,0.22)] border-2 border-cyan-300/35 select-none"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            style={{ touchAction: 'none' }}
            className="w-full h-full block cursor-none sm:cursor-crosshair"
            aria-label="Sân Khúc Côn Cầu Bàn"
          />

          {/* Subtle Corner Player Tags (Non-blocking pointer-events-none) */}
          <div className="absolute top-2 left-3 pointer-events-none px-2 py-0.5 rounded-full bg-rose-950/85 border border-rose-300/40 text-rose-100 text-[10px] sm:text-xs font-black">
            {leftAvatar.emoji} {leftPlayer.name}
          </div>
          <div className="absolute top-2 right-3 pointer-events-none px-2 py-0.5 rounded-full bg-sky-950/85 border border-sky-300/40 text-sky-100 text-[10px] sm:text-xs font-black">
            {rightPlayer.name} {rightAvatar.emoji}
          </div>

          {/* Goal / Event Flash Banner */}
          {activeBanner && state.phase === 'playing' && (
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3.5 sm:px-5 py-1 rounded-full bg-gradient-to-r from-rose-500 via-amber-500 to-sky-500 text-white font-black text-[11px] sm:text-sm shadow-xl border border-white/50 whitespace-nowrap animate-pop-in">
              {activeBanner}
            </div>
          )}

          {/* Floating Emoji Reactions */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-25">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%`, bottom: '10%' }}
                className="absolute animate-float-reaction flex flex-col items-center"
              >
                <span className="text-2xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
                <span className="text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-full bg-white/95 text-rose-600 shadow-xs whitespace-nowrap">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* Ready-to-Play Overlay */}
          {state.phase === 'ready' && (
            <div className="absolute inset-0 z-30 bg-[#140F24]/80 flex items-center justify-center p-3">
              <div className="bg-white/95 rounded-3xl p-4 sm:p-6 max-w-sm w-full text-center shadow-2xl border-2 border-rose-200 space-y-3 animate-pop-in text-[#2D1B2E]">
                <div className="flex items-center justify-center gap-3 text-2xl sm:text-3xl">
                  <span>{leftAvatar.emoji}</span>
                  <span className="text-sm font-black text-rose-500">VS</span>
                  <span>{rightAvatar.emoji}</span>
                </div>
                <div>
                  <h2 className="font-black text-base sm:text-xl">🏒 Khúc Côn Cầu Bàn</h2>
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-500 mt-1 leading-snug">
                    {isTwoHumanLocal
                      ? '👆 Chơi 2 người trên 1 máy! Mỗi người kéo gậy ở nửa sân của mình (hỗ trợ 2 ngón cùng lúc)!'
                      : '👆 Di chuyển chuột hoặc chạm kéo nửa sân bên trái để đánh đĩa vào khung thành đối phương!'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Bắt đầu trận đấu Khúc Côn Cầu Bàn chạm ${state.settings.targetScore} điểm`}
                  onClick={() =>
                    void onAction({ type: 'START_MATCH', playerId: actingPlayerId })
                  }
                  className="arcade-btn-3d w-full py-2.5 sm:py-3 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#38BDF8] text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  Bắt Đầu Trận Đấu! (Chạm {state.settings.targetScore})
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Slide-Over Chat & Emoji Drawer */}
      {showChatDrawer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bảng chat và cảm xúc"
          className="fixed inset-0 z-50 bg-black/65 flex justify-end"
          onClick={() => setShowChatDrawer(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[290px] sm:w-[340px] max-w-[90vw] h-full bg-white shadow-2xl flex flex-col animate-pop-in text-[#2D1B2E]"
          >
            <div className="px-3.5 py-2.5 border-b border-rose-100 flex items-center justify-between">
              <span className="font-black text-sm">💬 Chat & Cảm Xúc</span>
              <button
                type="button"
                onClick={() => setShowChatDrawer(false)}
                aria-label="Đóng bảng chat"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-3 py-1.5 bg-gradient-to-r from-rose-50 to-sky-50 border-b border-rose-100 flex items-center justify-between">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  aria-label={`Thả cảm xúc ${em}`}
                  className="text-base hover:scale-125 active:scale-90 transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            <div
              role="tablist"
              aria-label="Chuyển giữa Chat và Bàn thắng"
              className="grid grid-cols-2 border-b border-rose-100 text-xs font-extrabold"
            >
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'chat'}
                aria-label={`Trò chuyện (${snapshot.chat.length})`}
                onClick={() => setDrawerTab('chat')}
                className={`py-2 flex items-center justify-center gap-1 cursor-pointer ${
                  drawerTab === 'chat'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400'
                }`}
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === 'logs'}
                aria-label={`Nhật ký bàn thắng (${state.logs.length})`}
                onClick={() => setDrawerTab('logs')}
                className={`py-2 flex items-center justify-center gap-1 cursor-pointer ${
                  drawerTab === 'logs'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Bàn thắng ({state.logs.length})
              </button>
            </div>

            {drawerTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
                  {snapshot.chat.map((msg) => (
                    <div
                      key={msg.id}
                      className={
                        msg.system
                          ? 'text-center text-[10px] font-bold text-rose-400 bg-rose-50/60 py-1 px-2 rounded-xl'
                          : `flex flex-col ${msg.senderId === myPlayerId ? 'items-end' : 'items-start'}`
                      }
                    >
                      {msg.system ? (
                        msg.text
                      ) : (
                        <div
                          className={`max-w-[88%] rounded-2xl px-3 py-1.5 text-xs font-semibold ${
                            msg.senderId === myPlayerId
                              ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white rounded-br-sm'
                              : 'bg-[#FFF5EE] text-[#2D1B2E] border border-rose-100 rounded-bl-sm'
                          }`}
                        >
                          <div className="text-[10px] font-extrabold opacity-80">
                            {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                          </div>
                          {msg.text}
                        </div>
                      )}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleChatSubmit}
                  className="p-2.5 border-t border-rose-100 flex gap-1.5"
                >
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn trêu đối thủ..."
                    aria-label="Nhập tin nhắn trò chuyện"
                    maxLength={240}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-rose-400"
                  />
                  <button
                    type="submit"
                    aria-label="Gửi tin nhắn"
                    className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5">
                {state.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="text-[11px] font-semibold text-slate-600 bg-[#FFFDFB] border border-rose-50 px-2.5 py-1.5 rounded-xl leading-snug"
                  >
                    <span className="mr-1.5">{entry.emoji}</span>
                    {entry.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Match Victory Modal */}
      {state.phase === 'game_over' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Kết quả trận Khúc Côn Cầu Bàn"
          className="fixed inset-0 z-50 bg-[#140F24]/82 flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 text-center shadow-2xl border-4 border-amber-200 animate-pop-in space-y-3 sm:space-y-4 max-h-[92dvh] overflow-y-auto text-[#2D1B2E]">
            <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-lg">
              <Trophy className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>

            <div>
              <div className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-amber-600">
                Ván {state.round} • Khúc Côn Cầu Bàn
              </div>
              <h2 className="text-lg sm:text-2xl font-black mt-0.5">
                🎉{' '}
                {winnerPlayer
                  ? `${getAvatarById(winnerPlayer.avatarId).emoji} ${winnerPlayer.name} Chiến Thắng!`
                  : 'Trận Đấu Kết Thúc!'}
              </h2>
              {state.winReason && (
                <p className="text-xs font-bold text-slate-500 mt-1">{state.winReason}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[leftPlayer, rightPlayer].map((p, idx) => (
                <div
                  key={p.id}
                  className={`rounded-2xl p-2.5 border ${
                    p.id === state.winnerId
                      ? 'bg-amber-50 border-amber-300'
                      : 'bg-[#FFFDFB] border-rose-100'
                  }`}
                >
                  <div className="text-xl leading-none">{getAvatarById(p.avatarId).emoji}</div>
                  <div className="font-black text-xs mt-1 truncate">{p.name}</div>
                  <div
                    className={`text-xl font-black mt-0.5 ${
                      idx === 0 ? 'text-rose-500' : 'text-sky-500'
                    }`}
                  >
                    {state.scores[p.id] ?? 0} bàn
                  </div>
                  <div className="text-[10px] font-bold text-slate-400">
                    🏆 Thắng {state.roundWins[p.id] ?? 0} ván
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1 flex-wrap">
              <button
                type="button"
                aria-label="Đấu ván mới"
                onClick={() =>
                  void onAction({ type: 'REMATCH', playerId: actingPlayerId })
                }
                className="arcade-btn-3d flex-1 py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Đấu Ván Mới
              </button>
              {isHost && (
                <button
                  type="button"
                  aria-label="Quay về phòng chờ"
                  onClick={() => void onBackToLobby()}
                  className="px-3.5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-black text-xs sm:text-sm cursor-pointer"
                >
                  Phòng Chờ
                </button>
              )}
              <button
                type="button"
                aria-label="Thoát phòng"
                onClick={onLeave}
                className="px-3.5 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Thoát
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Khúc Côn Cầu Bàn"
          className="fixed inset-0 z-50 bg-[#140F24]/78 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border-2 border-rose-200 space-y-3 animate-pop-in max-h-[90dvh] overflow-y-auto text-[#2D1B2E]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg">🏒 Luật Khúc Côn Cầu Bàn</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng luật chơi"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Điều khiển mượt 60fps</strong>: Chạm và kéo gậy đẩy (hoặc rê chuột) bên nửa sân của bạn để đỡ và sút đĩa phát sáng vào khung thành đối thủ.
              </li>
              <li>
                <strong>Chơi 2 người trên 1 điện thoại</strong>: Xoay ngang máy — hai người dùng 2 ngón tay chạm cùng lúc hai nửa sân trái/phải để đấu trực tiếp siêu gay cấn!
              </li>
              <li>
                <strong>Chiến thắng</strong>: Người đầu tiên chạm mốc{' '}
                <strong>{state.settings.targetScore} bàn</strong> sẽ giành chiến thắng ván đấu!
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
