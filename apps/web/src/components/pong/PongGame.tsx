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
  PONG_CENTER_X,
  PONG_CENTER_Y,
  PONG_HEIGHT,
  PONG_WIDTH,
  REACTION_EMOJIS,
  clampPongPaddleY,
  computePongBotTargetY,
  createInitialPongFrame,
  getAvatarById,
  getPongBotSpeed,
  getPongPlayer,
  stepPongFrame,
  type PongAction,
  type PongBotLevel,
  type PongFrameState,
  type PongSide,
  type PongState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Flame,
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
  Sparkles,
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

export interface PongGameProps {
  snapshot: RoomSnapshot;
  state: PongState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: PongAction) => Promise<{ ok: boolean; error?: string }>;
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

const ARENA_ASPECT = PONG_WIDTH / PONG_HEIGHT;

const BOT_LEVEL_LABELS: Record<PongBotLevel, string> = {
  chill: 'Bot Nhẹ',
  normal: 'Bot Chuẩn',
  pro: 'Bot Pro',
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function buildNeonPongBgCanvas(pixelW: number, pixelH: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = pixelW;
  off.height = pixelH;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const W = PONG_WIDTH;
  const H = PONG_HEIGHT;
  const CX = PONG_CENTER_X;
  const CY = PONG_CENTER_Y;

  ctx.setTransform(pixelW / W, 0, 0, pixelH / H, 0, 0);

  // 1. Deep Neon Cyberpunk Court Surface
  const bg = ctx.createRadialGradient(CX, CY, 40, CX, CY, W * 0.68);
  bg.addColorStop(0, '#14133A');
  bg.addColorStop(0.55, '#0B0B24');
  bg.addColorStop(1, '#050513');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 2. Subtle Synthwave Grid Lines (pre-baked once per resize!)
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  const step = 56;
  ctx.beginPath();
  for (let x = step; x < W; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = step; y < H; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.restore();

  // 3. Center Dashed Net & Neon Energy Ring
  ctx.save();
  ctx.setLineDash([14, 12]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(CX, 14);
  ctx.lineTo(CX, H - 14);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(CX, CY, 64, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.15)';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CX, CY, 64, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.42)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CX, CY, 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.fill();
  ctx.restore();

  // 4. Glowing Neon Top & Bottom Rails (layered translucent strokes)
  ctx.save();
  for (const [lw, col] of [
    [22, 'rgba(244, 63, 94, 0.14)'],
    [14, 'rgba(244, 63, 94, 0.30)'],
    [8, '#FB7185'],
  ] as const) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(CX, 4);
    ctx.moveTo(0, H - 4);
    ctx.lineTo(CX, H - 4);
    ctx.stroke();
  }

  for (const [lw, col] of [
    [22, 'rgba(6, 182, 212, 0.14)'],
    [14, 'rgba(6, 182, 212, 0.30)'],
    [8, '#22D3EE'],
  ] as const) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(CX, 4);
    ctx.lineTo(W, 4);
    ctx.moveTo(CX, H - 4);
    ctx.lineTo(W, H - 4);
    ctx.stroke();
  }
  ctx.restore();

  return off;
}

function drawNeonPongCanvas(
  ctx: CanvasRenderingContext2D,
  bgCanvas: HTMLCanvasElement,
  canvasPixelW: number,
  canvasPixelH: number,
  frame: PongFrameState,
  trail: TrailPoint[],
  sparks: SparkParticle[],
  goalFlashAlpha: number,
  goalFlashSide: PongSide | null,
  leftScore: number,
  rightScore: number
): void {
  const W = PONG_WIDTH;
  const H = PONG_HEIGHT;
  const CX = PONG_CENTER_X;
  const CY = PONG_CENTER_Y;

  // 1. 1:1 Pixel-Aligned Blit of Cached Static Cyberpunk Court
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgCanvas, 0, 0);
  ctx.setTransform(canvasPixelW / W, 0, 0, canvasPixelH / H, 0, 0);

  // 2. Watermark Live Score Backdrop on Court
  ctx.save();
  ctx.font = '900 132px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(244, 63, 94, 0.13)';
  ctx.fillText(String(leftScore), CX - 175, CY + 6);
  ctx.fillStyle = 'rgba(34, 211, 238, 0.13)';
  ctx.fillText(String(rightScore), CX + 175, CY + 6);
  ctx.restore();

  // 3. Glowing Comet Ball Trail (shifts color with speed!)
  if (trail.length > 1) {
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const frac = (i + 1) / trail.length;
      const isBlazing = pt.speed > 760;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, frame.ball.radius * (0.28 + frac * 0.7), 0, Math.PI * 2);
      ctx.fillStyle = isBlazing
        ? `rgba(244, 114, 182, ${(frac * 0.38).toFixed(3)})`
        : `rgba(251, 191, 36, ${(frac * 0.32).toFixed(3)})`;
      ctx.fill();
    }
  }

  // 4. Hit & Goal Spark Particles (2-ring translucent neon bloom)
  if (sparks.length > 0) {
    ctx.save();
    for (const p of sparks) {
      const alpha = Math.max(0, p.life / p.maxLife);
      const r = p.size * (0.35 + alpha * 0.65);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.24;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 5. Left (Neon Rose) & Right (Neon Cyan) Paddles (layered soft neon halos)
  const drawNeonPaddle = (
    x: number,
    y: number,
    w: number,
    h: number,
    haloOuter: string,
    haloInner: string,
    bodyTop: string,
    bodyBot: string
  ) => {
    ctx.save();
    // Outer translucent glow layers
    drawRoundedRectPath(ctx, x - w / 2 - 9, y - h / 2 - 9, w + 18, h + 18, (w + 18) / 2);
    ctx.fillStyle = haloOuter;
    ctx.fill();

    drawRoundedRectPath(ctx, x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, (w + 8) / 2);
    ctx.fillStyle = haloInner;
    ctx.fill();

    const grad = ctx.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
    grad.addColorStop(0, bodyTop);
    grad.addColorStop(1, bodyBot);
    drawRoundedRectPath(ctx, x - w / 2, y - h / 2, w, h, w / 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    // Specular core bar
    drawRoundedRectPath(ctx, x - 2.5, y - h * 0.34, 5, h * 0.68, 2.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();
    ctx.restore();
  };

  drawNeonPaddle(
    frame.leftPaddle.x,
    frame.leftPaddle.y,
    frame.leftPaddle.width,
    frame.leftPaddle.height,
    'rgba(244, 63, 94, 0.16)',
    'rgba(244, 63, 94, 0.32)',
    '#FDA4AF',
    '#E11D48'
  );
  drawNeonPaddle(
    frame.rightPaddle.x,
    frame.rightPaddle.y,
    frame.rightPaddle.width,
    frame.rightPaddle.height,
    'rgba(6, 182, 212, 0.16)',
    'rgba(6, 182, 212, 0.32)',
    '#67E8F9',
    '#0284C7'
  );

  // 6. Glowing Energy Ball (radial neon bloom)
  const ballSpeed = Math.hypot(frame.ball.vx, frame.ball.vy);
  const hotBall = ballSpeed > 780;
  ctx.save();
  const haloR = frame.ball.radius * (hotBall ? 2.55 : 2.15);
  const ballHalo = ctx.createRadialGradient(
    frame.ball.x,
    frame.ball.y,
    frame.ball.radius * 0.45,
    frame.ball.x,
    frame.ball.y,
    haloR
  );
  ballHalo.addColorStop(0, hotBall ? 'rgba(244, 114, 182, 0.52)' : 'rgba(251, 191, 36, 0.44)');
  ballHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.beginPath();
  ctx.arc(frame.ball.x, frame.ball.y, haloR, 0, Math.PI * 2);
  ctx.fillStyle = ballHalo;
  ctx.fill();

  const ballGrad = ctx.createRadialGradient(
    frame.ball.x - 4,
    frame.ball.y - 4,
    2,
    frame.ball.x,
    frame.ball.y,
    frame.ball.radius
  );
  ballGrad.addColorStop(0, '#FFFFFF');
  ballGrad.addColorStop(0.55, hotBall ? '#F9A8D4' : '#FDE047');
  ballGrad.addColorStop(1, hotBall ? '#EC4899' : '#F59E0B');

  ctx.beginPath();
  ctx.arc(frame.ball.x, frame.ball.y, frame.ball.radius, 0, Math.PI * 2);
  ctx.fillStyle = ballGrad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.restore();

  // 7. Pre-Serve Countdown Ring
  if (frame.countdownSec > 0.05) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(frame.ball.x, frame.ball.y, 40, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(11, 11, 36, 0.78)';
    ctx.fill();
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 28px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.ceil(frame.countdownSec)), frame.ball.x, frame.ball.y + 1);
    ctx.restore();
  }

  // 8. Goal Flash Overlay
  if (goalFlashAlpha > 0.02 && goalFlashSide) {
    ctx.save();
    ctx.fillStyle =
      goalFlashSide === 'left'
        ? `rgba(244, 63, 94, ${(goalFlashAlpha * 0.28).toFixed(3)})`
        : `rgba(34, 211, 238, ${(goalFlashAlpha * 0.28).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

export function PongGame({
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
}: PongGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const leftPlayer = state.players.find((p) => p.side === 'left') ?? state.players[0];
  const rightPlayer =
    state.players.find((p) => p.side === 'right') ?? state.players[1] ?? state.players[0];
  const leftAvatar = getAvatarById(leftPlayer.avatarId);
  const rightAvatar = getAvatarById(rightPlayer.avatarId);

  const isTwoHumanLocal = mode === 'local' && !leftPlayer.isBot && !rightPlayer.isBot;
  const isOnlineTwoHuman = mode !== 'local' && !leftPlayer.isBot && !rightPlayer.isBot;
  const mySide: PongSide = myPlayerId === rightPlayer.id ? 'right' : 'left';
  const leftControlledByBot = leftPlayer.isBot;
  const rightControlledByBot = rightPlayer.isBot;

  const actingPlayerId = useMemo(() => {
    if (getPongPlayer(state, myPlayerId)) return myPlayerId;
    return leftPlayer.id;
  }, [state, myPlayerId, leftPlayer.id]);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgCacheRef = useRef<{ canvas: HTMLCanvasElement; w: number; h: number } | null>(null);
  const [canvasDims, setCanvasDims] = useState<{ w: number; h: number }>({ w: 600, h: 336 });
  const [liveRally, setLiveRally] = useState(0);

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
  const stateRef = useRef<PongState>(state);
  const onActionRef = useRef(onAction);
  const actingPlayerIdRef = useRef(actingPlayerId);
  const controlFlagsRef = useRef({
    leftControlledByBot,
    rightControlledByBot,
    isTwoHumanLocal,
    isOnlineTwoHuman,
    mySide,
    isHost,
    leftId: leftPlayer.id,
    rightId: rightPlayer.id,
  });

  const frameRef = useRef<PongFrameState>(createInitialPongFrame(state.serveToSide, 0));
  const trailRef = useRef<TrailPoint[]>([]);
  const sparksRef = useRef<SparkParticle[]>([]);
  const goalFlashRef = useRef<{ alpha: number; side: PongSide | null }>({ alpha: 0, side: null });
  const activePointersRef = useRef<Map<number, { side: PongSide; y: number }>>(new Map());
  const humanTargetYRef = useRef<{ left: number | null; right: number | null }>({
    left: null,
    right: null,
  });
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const goalLockRef = useRef<boolean>(false);
  const lastSoundTimeRef = useRef<number>(0);
  const lastPaddleSyncRef = useRef<number>(0);
  const lastDisplayedRallyRef = useRef<number>(0);

  const prevScoreKeyRef = useRef<string>('');
  const prevWinnerIdRef = useRef<string | null>(null);
  const prevChatCountRef = useRef<number>(snapshot.chat.length);
  const seenReactionIdsRef = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const chatEndRef = useRef<HTMLDivElement>(null);

  stateRef.current = state;
  onActionRef.current = onAction;
  actingPlayerIdRef.current = actingPlayerId;
  controlFlagsRef.current = {
    leftControlledByBot,
    rightControlledByBot,
    isTwoHumanLocal,
    isOnlineTwoHuman,
    mySide,
    isHost,
    leftId: leftPlayer.id,
    rightId: rightPlayer.id,
  };

  // Reset serve frame when match starts or score changes
  useEffect(() => {
    const lScore = state.scores[leftPlayer.id] ?? 0;
    const rScore = state.scores[rightPlayer.id] ?? 0;
    const scoreKey = `${state.roundNumber}_${state.phase}_${lScore}_${rScore}`;
    if (scoreKey === prevScoreKeyRef.current) return;
    prevScoreKeyRef.current = scoreKey;
    goalLockRef.current = false;
    lastDisplayedRallyRef.current = 0;
    setLiveRally(0);

    const serveAngle = (Math.random() - 0.5) * 0.52;
    if (state.phase === 'ready') {
      frameRef.current = createInitialPongFrame(state.serveToSide, 0, serveAngle);
      trailRef.current = [];
    } else if (state.phase === 'playing') {
      const totalGoals = lScore + rScore;
      frameRef.current = createInitialPongFrame(
        state.serveToSide,
        totalGoals === 0 ? 0.55 : 0.85,
        serveAngle
      );
      trailRef.current = [];
    }
  }, [
    state.roundNumber,
    state.phase,
    state.serveToSide,
    state.scores,
    leftPlayer.id,
    rightPlayer.id,
  ]);

  // Fit 1000 × 560 arena maximally inside `<main>` with ZERO scroll on 844×390, 667×375, 1440×900
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const pad = rect.height < 420 ? 6 : 16;
      const availW = Math.max(200, rect.width - pad);
      const availH = Math.max(120, rect.height - pad);
      let w = availW;
      let h = w / ARENA_ASPECT;
      if (h > availH) {
        h = availH;
        w = h * ARENA_ASPECT;
      }
      setCanvasDims({ w: Math.floor(w), h: Math.floor(h) });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keyboard controls (W/S & ArrowUp/ArrowDown)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S'].includes(e.key)) {
        pressedKeysRef.current.add(e.key);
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

  // Main 60fps HiDPI Physics & Render Loop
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
          life: 0.32 + Math.random() * 0.25,
          maxLife: 0.58,
          color,
          size: 2.8 + Math.random() * 3.8,
        });
      }
      if (sparksRef.current.length > 96) {
        sparksRef.current = sparksRef.current.slice(-96);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const curState = stateRef.current;
      const flags = controlFlagsRef.current;

      if (curState.phase === 'playing') {
        const keys = pressedKeysRef.current;
        const keySpeed = 760;

        // Keyboard adjustment for human paddles
        if (!flags.leftControlledByBot && (flags.isTwoHumanLocal || flags.mySide === 'left')) {
          const up = keys.has('w') || keys.has('W') || (!flags.isTwoHumanLocal && keys.has('ArrowUp'));
          const down =
            keys.has('s') || keys.has('S') || (!flags.isTwoHumanLocal && keys.has('ArrowDown'));
          if (up || down) {
            const curY = humanTargetYRef.current.left ?? frameRef.current.leftPaddle.y;
            humanTargetYRef.current.left = clampPongPaddleY(
              curY + (down ? 1 : -1) * keySpeed * dt
            );
          }
        }
        if (!flags.rightControlledByBot && (flags.isTwoHumanLocal || flags.mySide === 'right')) {
          const up = keys.has('ArrowUp') || (!flags.isTwoHumanLocal && (keys.has('w') || keys.has('W')));
          const down =
            keys.has('ArrowDown') || (!flags.isTwoHumanLocal && (keys.has('s') || keys.has('S')));
          if (up || down) {
            const curY = humanTargetYRef.current.right ?? frameRef.current.rightPaddle.y;
            humanTargetYRef.current.right = clampPongPaddleY(
              curY + (down ? 1 : -1) * keySpeed * dt
            );
          }
        }

        const botSpeed = getPongBotSpeed(curState.settings.botLevel);

        let leftTarget: number | null;
        if (flags.leftControlledByBot) {
          leftTarget = computePongBotTargetY(frameRef.current, 'left', curState.settings.botLevel);
        } else if (flags.isOnlineTwoHuman && flags.mySide !== 'left') {
          leftTarget = curState.paddleY.left;
        } else {
          leftTarget = humanTargetYRef.current.left;
        }

        let rightTarget: number | null;
        if (flags.rightControlledByBot) {
          rightTarget = computePongBotTargetY(frameRef.current, 'right', curState.settings.botLevel);
        } else if (flags.isOnlineTwoHuman && flags.mySide !== 'right') {
          rightTarget = curState.paddleY.right;
        } else {
          rightTarget = humanTargetYRef.current.right;
        }

        const step = stepPongFrame(frameRef.current, dt, leftTarget, rightTarget, {
          leftMaxSpeed: flags.leftControlledByBot ? botSpeed : 1650,
          rightMaxSpeed: flags.rightControlledByBot ? botSpeed : 1650,
        });

        frameRef.current = step.frame;

        if (step.frame.rallyCount !== lastDisplayedRallyRef.current) {
          lastDisplayedRallyRef.current = step.frame.rallyCount;
          setLiveRally(step.frame.rallyCount);
        }

        // Comet ball trail
        const ballSpeed = Math.hypot(step.frame.ball.vx, step.frame.ball.vy);
        if (step.frame.countdownSec <= 0 && ballSpeed > 80) {
          trailRef.current.push({
            x: step.frame.ball.x,
            y: step.frame.ball.y,
            speed: ballSpeed,
          });
          if (trailRef.current.length > 16) trailRef.current.shift();
        } else if (trailRef.current.length > 0) {
          trailRef.current.shift();
        }

        // Impacts & SFX
        if (step.paddleHit && step.impactPoint) {
          const sparkColor = step.paddleHit === 'left' ? '#FB7185' : '#22D3EE';
          spawnSparks(step.impactPoint.x, step.impactPoint.y, sparkColor, 12, 340);
          if (now - lastSoundTimeRef.current > 45) {
            lastSoundTimeRef.current = now;
            if (step.impactPoint.speed > 740) soundManager.playBigHit();
            else soundManager.playStone();
          }
        } else if (step.wallHit) {
          spawnSparks(step.frame.ball.x, step.frame.ball.y, '#FDE047', 6, 210);
          if (now - lastSoundTimeRef.current > 55) {
            lastSoundTimeRef.current = now;
            soundManager.playStone();
          }
        }

        // Sync online paddle occasionally
        if (flags.isOnlineTwoHuman && now - lastPaddleSyncRef.current > 65) {
          const myPaddleY =
            flags.mySide === 'left' ? humanTargetYRef.current.left : humanTargetYRef.current.right;
          if (myPaddleY !== null) {
            lastPaddleSyncRef.current = now;
            void onActionRef.current({
              type: 'sync_paddle',
              playerId: actingPlayerIdRef.current,
              y: Math.round(myPaddleY),
            });
          }
        }

        // Goal scored! (Host or local dispatches score_goal)
        if (step.scoredBy && !goalLockRef.current) {
          goalLockRef.current = true;
          const scorerId = step.scoredBy === 'left' ? flags.leftId : flags.rightId;
          goalFlashRef.current = { alpha: 1, side: step.scoredBy };
          spawnSparks(
            step.impactPoint?.x ?? (step.scoredBy === 'left' ? PONG_WIDTH - 8 : 8),
            step.impactPoint?.y ?? PONG_CENTER_Y,
            step.scoredBy === 'left' ? '#FB7185' : '#22D3EE',
            26,
            460
          );
          soundManager.playCoin();

          if (!flags.isOnlineTwoHuman || flags.isHost) {
            void onActionRef.current({
              type: 'score_goal',
              playerId: actingPlayerIdRef.current,
              scorerId,
              rallyCount: step.frame.rallyCount,
            });
          }
        }
      }

      // Advance spark particles
      if (sparksRef.current.length > 0) {
        const nextSparks: SparkParticle[] = [];
        for (const p of sparksRef.current) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
          p.life -= dt;
          if (p.life > 0) nextSparks.push(p);
        }
        sparksRef.current = nextSparks;
      }

      // Decay goal flash
      if (goalFlashRef.current.alpha > 0) {
        goalFlashRef.current.alpha = Math.max(0, goalFlashRef.current.alpha - dt * 2.4);
      }

      // Render HiDPI Canvas (DPR capped for silky 60fps on iPhone Safari!)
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
          let cached = bgCacheRef.current;
          if (!cached || cached.w !== targetW || cached.h !== targetH) {
            cached = {
              canvas: buildNeonPongBgCanvas(targetW, targetH),
              w: targetW,
              h: targetH,
            };
            bgCacheRef.current = cached;
          }
          drawNeonPongCanvas(
            ctx,
            cached.canvas,
            canvas.width,
            canvas.height,
            frameRef.current,
            trailRef.current,
            sparksRef.current,
            goalFlashRef.current.alpha,
            goalFlashRef.current.side,
            curState.scores[flags.leftId] ?? 0,
            curState.scores[flags.rightId] ?? 0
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
        particleCount: 90,
        spread: 75,
        origin: { y: 0.52 },
        colors: ['#FB7185', '#22D3EE', '#FBBF24', '#A78BFA'],
      });
    } else if (state.phase !== 'game_over') {
      prevWinnerIdRef.current = null;
    }
  }, [state.phase, state.winnerId]);

  // Multi-touch pointer handlers (simultaneous 2-finger support on 1 phone!)
  const updateTargetsFromPointers = () => {
    let leftY: number | null = null;
    let rightY: number | null = null;
    for (const pt of activePointersRef.current.values()) {
      if (pt.side === 'left') leftY = pt.y;
      else rightY = pt.y;
    }
    if (leftY !== null) humanTargetYRef.current.left = leftY;
    if (rightY !== null) humanTargetYRef.current.right = rightY;
  };

  const clientToArenaCoords = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * PONG_WIDTH,
      y: clampPongPaddleY(((clientY - rect.top) / rect.height) * PONG_HEIGHT),
    };
  };

  const resolvePointerSide = (arenaX: number): PongSide | null => {
    if (isTwoHumanLocal) {
      return arenaX < PONG_CENTER_X ? 'left' : 'right';
    }
    if (!leftControlledByBot && mySide === 'left') return 'left';
    if (!rightControlledByBot && mySide === 'right') return 'right';
    return null;
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (state.phase !== 'playing') return;
    const pos = clientToArenaCoords(e.clientX, e.clientY);
    if (!pos) return;
    const side = resolvePointerSide(pos.x);
    if (!side) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { side, y: pos.y });
    updateTargetsFromPointers();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (state.phase !== 'playing') return;
    const pos = clientToArenaCoords(e.clientX, e.clientY);
    if (!pos) return;
    const existing = activePointersRef.current.get(e.pointerId);
    if (existing) {
      existing.y = pos.y;
      updateTargetsFromPointers();
    } else if (e.pointerType === 'mouse' && !isTwoHumanLocal) {
      // Smooth desktop mouse hover tracking for single human vs Bot / Online
      const side = resolvePointerSide(pos.x);
      if (side === 'left') humanTargetYRef.current.left = pos.y;
      else if (side === 'right') humanTargetYRef.current.right = pos.y;
    }
  };

  const handlePointerUpOrCancel = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Chat & reactions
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

  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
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
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => {
      copiedTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  };

  const handleCycleBotLevel = () => {
    const order: PongBotLevel[] = ['chill', 'normal', 'pro'];
    const idx = order.indexOf(state.settings.botLevel);
    const next = order[(idx + 1) % order.length];
    soundManager.playStone();
    void onAction({ type: 'set_bot_level', playerId: actingPlayerId, botLevel: next });
  };

  const handleSubmitChat = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const leftScore = state.scores[leftPlayer.id] ?? 0;
  const rightScore = state.scores[rightPlayer.id] ?? 0;
  const hasBot = leftPlayer.isBot || rightPlayer.isBot;
  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId)
    : undefined;

  return (
    <GameChromeV3
      preset="neon_arena"
      celebrate={state.phase === 'game_over' && state.winnerId === myPlayerId}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            aria-label="Thoát phòng Bóng Bàn Neon"
            className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Thoát</span>
          </button>
          <div className="flex items-center gap-1.5 text-xs font-extrabold truncate">
            <span>🏓</span>
            <span className="truncate">Bóng Bàn Neon</span>
            <span className="hidden md:inline rounded-md bg-cyan-400/20 border border-cyan-300/35 px-1.5 py-0.5 text-[10px] font-black text-cyan-100">
              #{snapshot.roomCode}
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              aria-label="Sao chép link mời bạn chơi"
              className="hidden sm:flex items-center gap-1 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/30 px-2 py-1 text-[11px] font-bold text-cyan-100 transition cursor-pointer"
            >
              {copiedInvite ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              <span>{copiedInvite ? 'Đã copy' : 'Mời'}</span>
            </button>
          )}
        </>
      }
      centerSlot={
        <div className="flex items-center gap-2 rounded-full bg-slate-950/70 border border-white/15 px-3 py-0.5 text-xs font-black">
          <span className="text-rose-300 truncate max-w-[85px] sm:max-w-[120px]">
            {leftAvatar.emoji} {leftPlayer.name}
          </span>
          <span className="rounded-md bg-rose-500/30 border border-rose-400/40 px-1.5 text-rose-100">
            {leftScore}
          </span>
          <span className="text-white/40 text-[10px]">—</span>
          <span className="rounded-md bg-cyan-500/30 border border-cyan-400/40 px-1.5 text-cyan-100">
            {rightScore}
          </span>
          <span className="text-cyan-300 truncate max-w-[85px] sm:max-w-[120px]">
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
            aria-expanded={showChatDrawer}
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
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          {isHost && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1 text-[11px] font-bold transition cursor-pointer"
              title="Quay lại sảnh phòng"
              aria-label="Quay lại sảnh phòng"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sảnh</span>
            </button>
          )}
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

      {/* Top Compact Arena Status Bar */}
      <div
        data-ui-slot="controls"
        data-ui-label="Thanh Thao Tác"
        className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-1 bg-slate-950/50 border-b border-white/10 text-[11px] font-bold"
      >
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/35 px-2 py-0.5 text-amber-200 font-black">
            <Trophy className="w-3 h-3" />
            Đích: {state.settings.targetScore}đ
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-fuchsia-500/20 border border-fuchsia-300/35 px-2 py-0.5 text-fuchsia-200 font-black">
            <Flame className="w-3 h-3 text-amber-300" />
            Rally: {liveRally}
          </span>
          <span className="hidden sm:inline text-white/60 text-[10px]">
            Kỷ lục: {Math.max(state.bestRally, liveRally)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {hasBot && (
            <button
              type="button"
              onClick={handleCycleBotLevel}
              className="rounded-full bg-cyan-500/25 hover:bg-cyan-500/35 border border-cyan-300/40 px-2.5 py-0.5 text-[10px] font-black text-cyan-100 transition cursor-pointer"
              title="Đổi độ khó Bot AI"
              aria-label={`Đổi độ khó Bot AI (hiện tại: ${BOT_LEVEL_LABELS[state.settings.botLevel]})`}
            >
              🤖 {BOT_LEVEL_LABELS[state.settings.botLevel]}
            </button>
          )}
          <div className="hidden sm:flex items-center gap-0.5 rounded-full bg-white/10 px-1.5 py-0.5">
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
        </div>
      </div>

      {/* Full-Bleed HiDPI 60fps Multi-Touch Neon Arena */}
      <div
        ref={stageRef}
        data-ui-slot="board"
        data-ui-label="Bàn Chơi"
        className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden p-1 [@media(min-height:520px)]:p-2.5"
      >
        <div
          style={{ width: canvasDims.w, height: canvasDims.h }}
          className="relative rounded-2xl overflow-hidden border-2 border-cyan-400/40 shadow-[0_0_36px_rgba(34,211,238,0.22)]"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            aria-label="Sân Bóng Bàn Neon 60fps"
            className="w-full h-full block touch-none cursor-crosshair"
          />

          {/* Ready Pre-Match Overlay */}
          {state.phase === 'ready' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/78 p-3 text-center">
              <div className="text-lg [@media(min-height:520px)]:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-rose-300 via-amber-200 to-cyan-300">
                🏓 BÓNG BÀN NEON 60FPS
              </div>
              <p className="mt-1 text-[11px] [@media(min-height:520px)]:text-xs text-white/80 max-w-md">
                {isTwoHumanLocal
                  ? 'Chơi 2 người cùng lúc trên 1 màn hình! Chạm nửa trái & nửa phải cùng lúc (hoặc phím W/S và ↑/↓).'
                  : 'Trượt ngón tay / rê chuột lên xuống (hoặc phím W/S · ↑/↓) để đánh xoáy tăng tốc!'}
              </p>
              <button
                type="button"
                aria-label="Bắt đầu trận Bóng Bàn Neon ngay"
                onClick={() => {
                  soundManager.playCardDeal();
                  void onAction({ type: 'start_match', playerId: actingPlayerId });
                }}
                className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-cyan-400 hover:brightness-110 px-5 py-2.5 text-sm font-black text-white shadow-xl transition cursor-pointer active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                Bắt Đầu Ngay!
              </button>
            </div>
          )}

          {/* Game Over Centered Overlay (clear of bottom-right Dare Wheel!) */}
          {state.phase === 'game_over' && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Kết quả trận Bóng Bàn Neon"
              className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/84 p-3 text-center"
            >
              <div className="rounded-2xl bg-slate-900/90 border border-amber-300/45 px-5 py-3 shadow-2xl max-w-sm">
                <div className="text-base [@media(min-height:520px)]:text-xl font-black text-amber-300">
                  🏆 {winnerPlayer ? `${winnerPlayer.name} Chiến Thắng!` : 'Kết Thúc Trận Đấu!'}
                </div>
                <div className="mt-1 text-xs font-extrabold text-white/90">
                  Tỉ số: {leftPlayer.name} {leftScore} – {rightScore} {rightPlayer.name}
                </div>
                <div className="mt-0.5 text-[11px] text-cyan-200 font-bold">
                  🔥 Kỷ lục Rally dài nhất: {state.bestRally} cú đánh!
                </div>
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    aria-label="Chơi ván Bóng Bàn tiếp theo"
                    onClick={() => {
                      soundManager.playCardDeal();
                      void onAction({ type: 'next_round', playerId: actingPlayerId });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 px-4 py-2 text-xs font-black text-slate-950 shadow-lg transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    Ván Tiếp Theo
                  </button>
                  <button
                    type="button"
                    aria-label="Đặt lại tỉ số Bóng Bàn"
                    onClick={() => {
                      soundManager.playCardDeal();
                      void onAction({ type: 'reset_game', playerId: actingPlayerId });
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold text-white transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Bóng Bàn Neon 60fps"
          onClick={() => setShowRulesModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-slate-900 border border-cyan-300/35 p-4 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-black text-cyan-300">🏓 Luật Chơi Bóng Bàn Neon 60fps</h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="rounded-lg bg-white/10 hover:bg-white/20 p-1 cursor-pointer"
                aria-label="Đóng luật chơi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-white/85 leading-relaxed">
              <li>• Trượt ngón tay lên/xuống ở phía sân của bạn (hỗ trợ <strong>cảm ứng đa điểm 2 người cùng lúc</strong> trên điện thoại ngang!) hoặc dùng chuột / phím <strong>W/S</strong> &amp; <strong>↑/↓</strong>.</li>
              <li>• Đánh trúng mép vợt hoặc quẹt nhanh khi đón bóng sẽ tạo <strong>bóng xoáy &amp; tăng tốc cực đại</strong>!</li>
              <li>• Ai ghi đủ <strong>{state.settings.targetScore} điểm</strong> trước sẽ giành chiến thắng chung cuộc!</li>
              <li>• Khi chơi với Bot, chạm nút <strong>🤖 Bot</strong> ở góc trên phải để đổi giữa Nhẹ / Chuẩn / Pro ngay lập tức!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat & Logs Drawer */}
      {showChatDrawer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bảng trò chuyện và nhật ký Bóng Bàn Neon"
          onClick={() => setShowChatDrawer(false)}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/72"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs h-full bg-slate-900 border-l border-white/15 flex flex-col p-3 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div role="tablist" aria-label="Chuyển đổi trò chuyện và nhật ký" className="flex items-center gap-1">
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'chat'}
                  aria-label="Tab trò chuyện"
                  onClick={() => setDrawerTab('chat')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    drawerTab === 'chat' ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-white/75'
                  }`}
                >
                  <MessageCircleHeart className="w-3.5 h-3.5" />
                  Chat
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'logs'}
                  aria-label="Tab nhật ký"
                  onClick={() => setDrawerTab('logs')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold cursor-pointer ${
                    drawerTab === 'logs' ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-white/75'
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
                aria-label="Đóng bảng trò chuyện"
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
                        <span className="font-black text-cyan-300">{msg.senderName}: </span>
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
                    aria-label="Nhập tin nhắn trò chuyện"
                    maxLength={140}
                    className="flex-1 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-cyan-300"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 px-2.5 py-1.5 cursor-pointer"
                    aria-label="Gửi tin nhắn"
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
