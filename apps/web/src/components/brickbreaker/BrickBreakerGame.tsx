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
  BRICK_ARENA_H,
  BRICK_ARENA_W,
  computeBrickBotTargetX,
  createBrickArenaFrame,
  getBrickBreakerPlayer,
  stepBrickArenaFrame,
  type BrickArenaFrame,
  type BrickBotDifficulty,
  type BrickBreakerAction,
  type BrickBreakerState,
  type BrickCell,
  type BrickPowerup,
  type BrickPowerupKind,
} from '../../../../../packages/shared/src/games/brickbreaker/index';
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

export interface BrickBreakerGameProps {
  snapshot: RoomSnapshot;
  state: BrickBreakerState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: BrickBreakerAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface StarryBgCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface BrickSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface BrickPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface BallTrail {
  x: number;
  y: number;
}

interface LiveBrickHud {
  myScore: number;
  myBricks: number;
  myLives: number;
  myWave: number;
  wideSec: number;
  ballStuck: boolean;
  oppScore: number;
  oppLives: number;
}

const DIFFICULTY_LABELS: Record<BrickBotDifficulty, string> = {
  easy: 'Dễ',
  normal: 'Vừa',
  hard: 'Khó',
};

function drawCapsulePath(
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

function drawHeartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.36);
  ctx.bezierCurveTo(
    cx - size * 0.72,
    cy - size * 0.1,
    cx - size * 0.46,
    cy - size * 0.68,
    cx,
    cy - size * 0.2
  );
  ctx.bezierCurveTo(
    cx + size * 0.46,
    cy - size * 0.68,
    cx + size * 0.72,
    cy - size * 0.1,
    cx,
    cy + size * 0.36
  );
  ctx.closePath();
}

function buildStaticStarryCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / BRICK_ARENA_W;
  const sy = height / BRICK_ARENA_H;
  ctx.save();
  ctx.scale(sx, sy);

  // Deep cosmic starry backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, BRICK_ARENA_H);
  bg.addColorStop(0, '#060919');
  bg.addColorStop(0.55, '#0C132E');
  bg.addColorStop(1, '#141B3E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, BRICK_ARENA_W, BRICK_ARENA_H);

  // Subtle ambient nebula washes (pure radial fills)
  const neb1 = ctx.createRadialGradient(140, 120, 10, 140, 120, 220);
  neb1.addColorStop(0, 'rgba(244, 63, 94, 0.12)');
  neb1.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = neb1;
  ctx.fillRect(0, 0, BRICK_ARENA_W, BRICK_ARENA_H);

  const neb2 = ctx.createRadialGradient(510, 320, 10, 510, 320, 230);
  neb2.addColorStop(0, 'rgba(34, 211, 238, 0.11)');
  neb2.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, BRICK_ARENA_W, BRICK_ARENA_H);

  // Deterministic starry sky speckles
  for (let i = 0; i < 64; i++) {
    const px = ((i * 97 + 31) % 624) + 8;
    const py = ((i * 61 + 19) % 452) + 12;
    const r = i % 5 === 0 ? 1.8 : 1.1;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.45)' : 'rgba(226, 232, 240, 0.35)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint vertical arcade grid guides
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 80; x < BRICK_ARENA_W; x += 80) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, BRICK_ARENA_H);
  }
  ctx.stroke();

  // Glowing side + top neon perimeter frame
  const wallGrad = ctx.createLinearGradient(0, 0, BRICK_ARENA_W, 0);
  wallGrad.addColorStop(0, 'rgba(251, 113, 133, 0.85)');
  wallGrad.addColorStop(0.5, 'rgba(192, 132, 252, 0.7)');
  wallGrad.addColorStop(1, 'rgba(34, 211, 238, 0.85)');
  ctx.strokeStyle = wallGrad;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(2, BRICK_ARENA_H);
  ctx.lineTo(2, 2);
  ctx.lineTo(BRICK_ARENA_W - 2, 2);
  ctx.lineTo(BRICK_ARENA_W - 2, BRICK_ARENA_H);
  ctx.stroke();

  // Subtle floor warning line
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(12, BRICK_ARENA_H - 8);
  ctx.lineTo(BRICK_ARENA_W - 12, BRICK_ARENA_H - 8);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
  return off;
}

function drawGlossyBrick(ctx: CanvasRenderingContext2D, br: BrickCell): void {
  const { x, y, w, h, color, light, dark, maxHp, hp, heartBrick } = br;

  // Base rounded body
  drawCapsulePath(ctx, x, y, w, h, 5);
  ctx.fillStyle = color;
  ctx.fill();

  // Top glossy specular strip
  ctx.fillStyle = light;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(x + 3, y + 2, w - 6, 4.5);
  ctx.globalAlpha = 1;

  // Bottom deep facet shade
  ctx.fillStyle = dark;
  ctx.fillRect(x + 3, y + h - 4.5, w - 6, 3.5);

  // Metallic rim for 2-HP steel bricks + crack overlay when damaged
  if (maxHp >= 2) {
    drawCapsulePath(ctx, x + 1, y + 1, w - 2, h - 2, 4.5);
    ctx.strokeStyle = hp === 2 ? '#F8FAFC' : '#93C5FD';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    if (hp === 1) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.35, y + 3);
      ctx.lineTo(x + w * 0.48, y + h * 0.52);
      ctx.lineTo(x + w * 0.62, y + h - 3);
      ctx.stroke();
    }
  }

  // Painted mini heart emblem on heart-motif bricks
  if (heartBrick) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    drawHeartPath(ctx, x + w * 0.5, y + h * 0.54, 11);
    ctx.fill();
  }
}

function drawPowerupPill(ctx: CanvasRenderingContext2D, p: BrickPowerup): void {
  const pw = 38;
  const ph = 18;
  const x = p.x - pw * 0.5;
  const y = p.y - ph * 0.5;

  const fill =
    p.kind === 'multiball' ? '#06B6D4' : p.kind === 'wide' ? '#10B981' : '#F43F5E';
  const stroke =
    p.kind === 'multiball' ? '#CFFAFE' : p.kind === 'wide' ? '#D1FAE5' : '#FFE4E6';
  const label = p.kind === 'multiball' ? '×3' : p.kind === 'wide' ? '↔' : '♥';

  drawCapsulePath(ctx, x, y, pw, ph, 9);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, p.x, p.y + 0.5);
}

export function BrickBreakerGame({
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
}: BrickBreakerGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<StarryBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 480,
    h: 360,
  });

  const myFrameRef = useRef<BrickArenaFrame>(createBrickArenaFrame(1));
  const botFrameRef = useRef<BrickArenaFrame>(createBrickArenaFrame(1));
  const botLaunchDelayRef = useRef<number>(0.65);

  const pointerTargetXRef = useRef<number | null>(null);
  const keyDirRef = useRef<-1 | 0 | 1>(0);
  const launchPendingRef = useRef<boolean>(false);

  const trailsRef = useRef<Map<number, BallTrail[]>>(new Map());
  const sparksRef = useRef<BrickSpark[]>([]);
  const popupsRef = useRef<BrickPopup[]>([]);
  const shakeSecRef = useRef<number>(0);

  const syncAccumMsRef = useRef<number>(0);
  const roundReportedRef = useRef<boolean>(false);
  const roundKeyRef = useRef<string>('');

  const stateRef = useRef<BrickBreakerState>(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [botDifficulty, setBotDifficulty] = useState<BrickBotDifficulty>('normal');
  const botDifficultyRef = useRef<BrickBotDifficulty>('normal');
  botDifficultyRef.current = botDifficulty;

  const [calloutRibbon, setCalloutRibbon] = useState<{
    text: string;
    tone: 'cyan' | 'emerald' | 'rose' | 'gold';
    key: number;
  } | null>(null);
  const ribbonTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<LiveBrickHud>({
    myScore: 0,
    myBricks: 0,
    myLives: 3,
    myWave: 1,
    wideSec: 0,
    ballStuck: true,
    oppScore: 0,
    oppLives: 3,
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
    () => getBrickBreakerPlayer(state, myPlayerId) ?? state.players[0],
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

  const triggerCallout = useCallback(
    (text: string, tone: 'cyan' | 'emerald' | 'rose' | 'gold') => {
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
      setCalloutRibbon({ text, tone, key: Date.now() });
      ribbonTimerRef.current = window.setTimeout(() => {
        ribbonTimerRef.current = null;
        setCalloutRibbon(null);
      }, 1400);
    },
    []
  );

  const syncHudSnapshot = useCallback(() => {
    const f = myFrameRef.current;
    const bf = botFrameRef.current;
    const oppState = stateRef.current.players.find((p) => p.id === metaRef.current.oppId);
    setHud({
      myScore: f.score,
      myBricks: f.bricksBroken,
      myLives: f.lives,
      myWave: f.wave,
      wideSec: Math.ceil(f.wideTimerSec),
      ballStuck: f.balls.some((b) => b.stuckToPaddle),
      oppScore: metaRef.current.shouldDriveBot ? bf.score : oppState?.score ?? 0,
      oppLives: metaRef.current.shouldDriveBot ? bf.lives : oppState?.lives ?? 3,
    });
  }, []);

  // Reset local arenas cleanly whenever a fresh round or rematch begins
  const roundKey = `${state.roundNumber}-${state.phase}-${state.players.map((p) => p.wins).join(':')}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      myFrameRef.current = createBrickArenaFrame(1);
      botFrameRef.current = createBrickArenaFrame(1);
      botLaunchDelayRef.current = 0.65;
      pointerTargetXRef.current = null;
      launchPendingRef.current = false;
      trailsRef.current.clear();
      sparksRef.current = [];
      popupsRef.current = [];
      shakeSecRef.current = 0;
      syncAccumMsRef.current = 0;
      roundReportedRef.current = false;
      setCalloutRibbon(null);
      syncHudSnapshot();
      roundKeyRef.current = roundKey;
    } else if (state.phase !== 'playing') {
      roundKeyRef.current = roundKey;
    }
  }, [roundKey, state.phase, syncHudSnapshot]);

  useEffect(() => {
    return () => {
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    };
  }, []);

  // Fit 640:480 arena maximally inside `<main>` stage without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = BRICK_ARENA_W / BRICK_ARENA_H;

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

  // Desktop keyboard paddle & Space launch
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
        launchPendingRef.current = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        held.left = false;
        syncDir();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        held.right = false;
        syncDir();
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
        particleCount: 85,
        spread: 74,
        origin: { y: 0.6 },
        colors: ['#FB7185', '#22D3EE', '#FACC15', '#C084FC', '#34D399'],
      });
    } else if (state.phase === 'round_over' && state.roundWinnerId === myPlayer?.id) {
      soundManager.playBigHit();
    }
  }, [state.phase, state.winnerId, state.roundWinnerId, myPlayer?.id]);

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

  // Unified 60fps Arkanoid simulation + opaque Canvas 2D render loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;

    const spawnSparks = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        if (sparksRef.current.length >= 40) break;
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 75 + Math.random() * 145;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 3 + Math.random() * 3.5,
          color,
          life: 0.34 + Math.random() * 0.22,
          maxLife: 0.55,
        });
      }
    };

    const spawnPopup = (x: number, y: number, text: string, color: string) => {
      popupsRef.current.push({
        x: Math.max(46, Math.min(BRICK_ARENA_W - 46, x)),
        y: Math.max(26, y),
        text,
        color,
        life: 0.72,
        maxLife: 0.72,
      });
    };

    const renderArena = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const frame = myFrameRef.current;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || BRICK_ARENA_W));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || BRICK_ARENA_H));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(1, Math.min(Math.floor(BRICK_ARENA_W * maxDpr), Math.floor(cssW * maxDpr)));
      const targetH = Math.max(1, Math.min(Math.floor(BRICK_ARENA_H * maxDpr), Math.floor(cssH * maxDpr)));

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
          canvas: buildStaticStarryCanvas(targetW, targetH),
          width: targetW,
          height: targetH,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit cached starry neon arena
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / BRICK_ARENA_W;
      const scaleY = targetH / BRICK_ARENA_H;
      let shakeX = 0;
      let shakeY = 0;
      if (shakeSecRef.current > 0) {
        const amp = Math.min(6, shakeSecRef.current * 24);
        shakeX = (Math.random() * 2 - 1) * amp;
        shakeY = (Math.random() * 2 - 1) * amp;
      }
      ctx.setTransform(scaleX, 0, 0, scaleY, shakeX * scaleX, shakeY * scaleY);

      // 1. Pastel-Neon Bricks
      for (const br of frame.bricks) {
        drawGlossyBrick(ctx, br);
      }

      // 2. Falling Powerup Pills
      for (const p of frame.powerups) {
        drawPowerupPill(ctx, p);
      }

      // 3. Sleek Neon Plasma Paddle
      const padX = frame.paddleX - frame.paddleWidth * 0.5;
      const padY = frame.paddleY - frame.paddleHeight * 0.5;
      const isWide = frame.wideTimerSec > 0;

      // Translucent outer paddle aura
      drawCapsulePath(ctx, padX - 4, padY - 3, frame.paddleWidth + 8, frame.paddleHeight + 6, 10);
      ctx.fillStyle = isWide ? 'rgba(52, 211, 153, 0.28)' : 'rgba(34, 211, 238, 0.26)';
      ctx.fill();

      // Core paddle gradient body
      drawCapsulePath(ctx, padX, padY, frame.paddleWidth, frame.paddleHeight, 7);
      const padGrad = ctx.createLinearGradient(padX, padY, padX + frame.paddleWidth, padY);
      if (isWide) {
        padGrad.addColorStop(0, '#10B981');
        padGrad.addColorStop(0.5, '#FACC15');
        padGrad.addColorStop(1, '#10B981');
      } else {
        padGrad.addColorStop(0, '#FB7185');
        padGrad.addColorStop(0.5, '#F8FAFC');
        padGrad.addColorStop(1, '#22D3EE');
      }
      ctx.fillStyle = padGrad;
      ctx.fill();

      // Bright top highlight strip
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fillRect(padX + 10, padY + 2, frame.paddleWidth - 20, 3);

      // 4. Ball Motion Trails + Glowing Energy Balls
      for (const ball of frame.balls) {
        const trail = trailsRef.current.get(ball.id);
        if (trail && trail.length > 1) {
          for (let i = 0; i < trail.length; i++) {
            const frac = (i + 1) / trail.length;
            ctx.fillStyle = `rgba(34, 211, 238, ${(frac * 0.32).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(trail[i].x, trail[i].y, ball.radius * (0.38 + frac * 0.52), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Soft energy halo
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius * 1.65, 0, Math.PI * 2);
        ctx.fill();

        // Crisp radiant orb
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ball.x - 2.2, ball.y - 2.2, ball.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Burst Sparks
      for (const sp of sparksRef.current) {
        const ratio = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = ratio;
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - sp.size * 0.5, sp.y - sp.size * 0.5, sp.size, sp.size);
        ctx.restore();
      }

      // 6. Floating Score Popups
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '900 17px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pop of popupsRef.current) {
          const ratio = Math.max(0, pop.life / pop.maxLife);
          ctx.globalAlpha = ratio;
          ctx.fillStyle = '#0F172A';
          ctx.fillText(pop.text, pop.x + 1.2, pop.y + 1.2);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, pop.y);
        }
        ctx.restore();
      }

      // 7. Gentle Tap-to-Launch Prompt when ball rests on paddle
      if (
        stateRef.current.phase === 'playing' &&
        frame.alive &&
        frame.balls.some((b) => b.stuckToPaddle)
      ) {
        const pulse = 0.78 + Math.sin(nowSec * 6) * 0.22;
        ctx.save();
        ctx.globalAlpha = pulse;
        drawCapsulePath(ctx, BRICK_ARENA_W * 0.5 - 134, 336, 268, 34, 17);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = '#FEF08A';
        ctx.font = '800 14px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Chạm sân hoặc nhấn Space để bắn bóng!', BRICK_ARENA_W * 0.5, 353.5);
        ctx.restore();
      }
    };

    const tick = (nowMs: number) => {
      const dtMs = Math.min(45, Math.max(1, nowMs - lastTs));
      lastTs = nowMs;
      const dtSec = dtMs / 1000;
      const nowSec = nowMs / 1000;

      // Update FX
      if (shakeSecRef.current > 0) shakeSecRef.current = Math.max(0, shakeSecRef.current - dtSec);
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.x += sp.vx * dtSec;
        sp.y += sp.vy * dtSec;
        sp.vy += 320 * dtSec;
        sp.life -= dtSec;
        if (sp.life <= 0) sparksRef.current.splice(i, 1);
      }
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 36 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      const curState = stateRef.current;
      if (curState.phase === 'playing') {
        // Step My 60fps Arkanoid arena
        const launchNow = launchPendingRef.current;
        launchPendingRef.current = false;

        const nextMy = stepBrickArenaFrame(
          myFrameRef.current,
          {
            targetPaddleX: pointerTargetXRef.current ?? undefined,
            moveDir: keyDirRef.current,
            launch: launchNow,
          },
          dtSec
        );
        myFrameRef.current = nextMy;

        // Maintain short ball trails
        const activeIds = new Set<number>();
        for (const ball of nextMy.balls) {
          activeIds.add(ball.id);
          if (ball.stuckToPaddle) {
            trailsRef.current.delete(ball.id);
            continue;
          }
          const arr = trailsRef.current.get(ball.id) ?? [];
          arr.push({ x: ball.x, y: ball.y });
          if (arr.length > 5) arr.shift();
          trailsRef.current.set(ball.id, arr);
        }
        for (const id of Array.from(trailsRef.current.keys())) {
          if (!activeIds.has(id)) trailsRef.current.delete(id);
        }

        // Process visual/audio events
        for (const ev of nextMy.events) {
          if (ev.kind === 'brick_break') {
            spawnSparks(ev.x, ev.y, ev.color ?? '#22D3EE', 7);
            spawnPopup(ev.x, ev.y, `+${ev.points ?? 20}`, '#FEF08A');
            soundManager.playCoin();
          } else if (ev.kind === 'brick_hit') {
            spawnSparks(ev.x, ev.y, '#E2E8F0', 4);
            soundManager.playStone();
          } else if (ev.kind === 'paddle_bounce') {
            soundManager.playCardDeal();
          } else if (ev.kind === 'powerup_catch' && ev.powerup) {
            const pKind: BrickPowerupKind = ev.powerup;
            soundManager.playCorrect();
            if (pKind === 'multiball') {
              triggerCallout('⚡ ×3 ĐA BÓNG NEON!', 'cyan');
            } else if (pKind === 'wide') {
              triggerCallout('✨ ↔ THANH SIÊU DÀI!', 'emerald');
            } else {
              triggerCallout('💖 +50đ TIM THƯỞNG!', 'rose');
            }
          } else if (ev.kind === 'wave_clear') {
            soundManager.playBigHit();
            triggerCallout(`🔥 PHÁ SẠCH ĐỢT! +${ev.points ?? 200}đ`, 'gold');
          } else if (ev.kind === 'life_lost') {
            shakeSecRef.current = 0.26;
            soundManager.playAlert();
          }
        }

        // Step live Rival Bot Arkanoid board cleanly in parallel
        if (metaRef.current.shouldDriveBot && botFrameRef.current.alive) {
          const bf = botFrameRef.current;
          let botLaunch = false;
          if (bf.balls.some((b) => b.stuckToPaddle)) {
            botLaunchDelayRef.current -= dtSec;
            if (botLaunchDelayRef.current <= 0) {
              botLaunch = true;
              botLaunchDelayRef.current = 0.7;
            }
          }
          const botTargetX = computeBrickBotTargetX(bf, botDifficultyRef.current, nowSec);
          botFrameRef.current = stepBrickArenaFrame(
            bf,
            { targetPaddleX: botTargetX, launch: botLaunch },
            dtSec
          );
        }

        // Check immediate win / KO triggers
        const targetScore = curState.settings.targetScore;
        if (!roundReportedRef.current) {
          if (nextMy.score >= targetScore) {
            roundReportedRef.current = true;
            void onActionRef.current({
              type: 'REPORT_PROGRESS',
              playerId: metaRef.current.myId,
              score: nextMy.score,
              bricksBroken: nextMy.bricksBroken,
              lives: nextMy.lives,
            });
          } else if (!nextMy.alive) {
            roundReportedRef.current = true;
            void onActionRef.current({
              type: 'PLAYER_LOST_LIVES',
              playerId: metaRef.current.myId,
              score: nextMy.score,
              bricksBroken: nextMy.bricksBroken,
            });
          } else if (metaRef.current.shouldDriveBot) {
            const bf = botFrameRef.current;
            if (bf.score >= targetScore) {
              roundReportedRef.current = true;
              void onActionRef.current({
                type: 'REPORT_PROGRESS',
                playerId: metaRef.current.oppId,
                score: bf.score,
                bricksBroken: bf.bricksBroken,
                lives: bf.lives,
              });
            } else if (!bf.alive) {
              roundReportedRef.current = true;
              void onActionRef.current({
                type: 'PLAYER_LOST_LIVES',
                playerId: metaRef.current.oppId,
                score: bf.score,
                bricksBroken: bf.bricksBroken,
              });
            }
          }
        }

        // Periodic live score sync (every 1.6s)
        syncAccumMsRef.current += dtMs;
        if (syncAccumMsRef.current >= 1600 && !roundReportedRef.current) {
          syncAccumMsRef.current = 0;
          void onActionRef.current({
            type: 'REPORT_PROGRESS',
            playerId: metaRef.current.myId,
            score: nextMy.score,
            bricksBroken: nextMy.bricksBroken,
            lives: nextMy.lives,
          });
          if (metaRef.current.shouldDriveBot && botFrameRef.current.alive) {
            const bf = botFrameRef.current;
            void onActionRef.current({
              type: 'REPORT_PROGRESS',
              playerId: metaRef.current.oppId,
              score: bf.score,
              bricksBroken: bf.bricksBroken,
              lives: bf.lives,
            });
          }
        }

        // Smooth 6Hz React HUD sync
        hudAccumMs += dtMs;
        if (hudAccumMs >= 160) {
          hudAccumMs = 0;
          syncHudSnapshot();
        }
      }

      renderArena(nowSec);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [syncHudSnapshot, triggerCallout]);

  // Direct finger-drag / pointer follow on Canvas + tap-to-launch!
  const updatePointerX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    pointerTargetXRef.current = ((clientX - rect.left) / rect.width) * BRICK_ARENA_W;
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    updatePointerX(e.clientX);
    if (myFrameRef.current.balls.some((b) => b.stuckToPaddle)) {
      launchPendingRef.current = true;
    }
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.buttons === 0 && e.pointerType === 'touch') return;
    updatePointerX(e.clientX);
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
  const winnerPlayer = state.winnerId ? getBrickBreakerPlayer(state, state.winnerId) : null;
  const roundWinner = state.roundWinnerId ? getBrickBreakerPlayer(state, state.roundWinnerId) : null;
  const targetScore = state.settings.targetScore;
  const myPct = Math.min(100, Math.round((hud.myScore / targetScore) * 100));
  const oppPct = Math.min(100, Math.round((hud.oppScore / targetScore) * 100));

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
            💥 Phá Gạch #{snapshot.roomCode}
          </span>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Sao chép link mời"
              aria-label="Sao chép link mời"
              className="hidden md:flex items-center gap-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/30 px-2 py-0.5 text-[10px] font-bold text-cyan-100"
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
            {myAvatar.emoji} {myPlayer?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 tabular-nums leading-none">
            {myPlayer?.wins ?? 0}
          </span>
          <span className="text-slate-400">–</span>
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/25 text-cyan-200 tabular-nums leading-none">
            {opponent?.wins ?? 0}
          </span>
          <span className="text-cyan-300 truncate max-w-[66px] sm:max-w-[96px]">
            {oppAvatar.emoji} {opponent?.name}
          </span>
          <span className="hidden md:inline text-[10px] text-amber-300/90 pl-1 border-l border-white/15">
            Chạm {state.settings.targetWins} · Mục tiêu {targetScore}đ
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
            title="Luật chơi Phá Gạch Neon"
            aria-label="Luật chơi Phá Gạch Neon"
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
      {/* Main Zero-Scroll Landscape Arkanoid Arena + Rival Race Controls */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Starry Neon Brick Breaker Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className="relative rounded-2xl overflow-hidden border border-cyan-400/45 bg-[#060919] shadow-2xl"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              className="block w-full h-full touch-none select-none cursor-ew-resize"
              aria-label="Sàn Phá Gạch Neon 60fps"
            />

            {/* Dramatic 1.4s Powerup / Wave Clear Callout Ribbon */}
            {calloutRibbon && (
              <div
                key={calloutRibbon.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-4 py-1.5 text-center font-black text-xs sm:text-base shadow-2xl whitespace-nowrap anim-tile-pop ${
                  calloutRibbon.tone === 'gold'
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-slate-950'
                    : calloutRibbon.tone === 'emerald'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950'
                      : calloutRibbon.tone === 'rose'
                        ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white'
                        : 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950'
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

        {/* RIGHT HUD: Live Rival Race + Powerups + Touch Paddle Controls */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[180px] sm:w-[218px] lg:w-[254px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Live Rival Race Toward Target Score */}
          <div className="rounded-xl bg-slate-900/85 border border-white/15 p-2 flex flex-col gap-1.5 shrink-0">
            <div className="flex items-center justify-between text-[10px] font-black">
              <span className="text-amber-300">Đợt #{hud.myWave}</span>
              {hud.wideSec > 0 ? (
                <span className="rounded bg-emerald-500/30 border border-emerald-300/60 px-1.5 py-0.5 text-[9px] text-emerald-200">
                  ↔ Dài {hud.wideSec}s
                </span>
              ) : (
                <span className="text-slate-400">Mục tiêu {targetScore}đ</span>
              )}
            </div>

            {/* My Progress Bar */}
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className="text-rose-200 truncate">
                  {myAvatar.emoji} {myPlayer?.name}
                </span>
                <span className="text-amber-200 tabular-nums shrink-0">
                  {hud.myScore}đ · {'♥'.repeat(Math.max(0, hud.myLives))}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 transition-all duration-200"
                  style={{ width: `${myPct}%` }}
                />
              </div>
            </div>

            {/* Rival Progress Bar */}
            <div className="space-y-0.5 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className="text-cyan-200 truncate">
                  {opponentIsBot ? '🤖' : oppAvatar.emoji} {opponent?.name}
                </span>
                <span className="text-cyan-200 tabular-nums shrink-0">
                  {hud.oppScore}đ · {'♥'.repeat(Math.max(0, hud.oppLives))}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-400 transition-all duration-200"
                  style={{ width: `${oppPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Bot Difficulty Toggle */}
          {opponentIsBot && (
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900/85 border border-white/15 p-1 shrink-0">
              {(['easy', 'normal', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setBotDifficulty(diff)}
                  className={`rounded-lg py-1 text-[10px] font-extrabold transition-colors ${
                    botDifficulty === diff
                      ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          )}

          {/* Tactile Launch + Left/Right Touch Controls */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                launchPendingRef.current = true;
              }}
              className={`touch-none select-none h-11 sm:h-12 rounded-xl border font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-transform active:scale-95 ${
                hud.ballStuck
                  ? 'bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 border-amber-200 text-white shadow-lg animate-pulse'
                  : 'bg-cyan-500/25 border-cyan-400/45 text-cyan-100 hover:bg-cyan-500/35'
              }`}
            >
              <span>🚀</span>
              <span>{hud.ballStuck ? 'Bắn Bóng!' : 'Đang Phá Gạch'}</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-label="Di chuyển thanh sang trái"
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
                className="touch-none select-none h-12 sm:h-14 rounded-xl bg-slate-800/90 hover:bg-slate-700 active:scale-95 border border-white/20 text-lg sm:text-xl font-black text-white flex items-center justify-center"
              >
                ◀
              </button>
              <button
                type="button"
                aria-label="Di chuyển thanh sang phải"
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
                className="touch-none select-none h-12 sm:h-14 rounded-xl bg-slate-800/90 hover:bg-slate-700 active:scale-95 border border-white/20 text-lg sm:text-xl font-black text-white flex items-center justify-center"
              >
                ▶
              </button>
            </div>
          </div>

          {/* Powerup Legend + Quick Reactions */}
          <div className="flex flex-col gap-1 shrink-0">
            <div className="rounded-lg bg-slate-950/80 border border-white/10 px-2 py-1 text-[9px] sm:text-[10px] font-bold text-slate-200 flex items-center justify-between">
              <span className="text-cyan-300">×3 Bóng</span>
              <span className="text-emerald-300">↔ Dài</span>
              <span className="text-rose-300">💖 +50đ</span>
            </div>
            <div className="rounded-xl bg-slate-900/80 border border-white/10 p-1 grid grid-cols-4 gap-1">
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

        {/* ROUND OVER OVERLAY (centered, clear of bottom-right Dare Wheel) */}
        {state.phase === 'round_over' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3">
            <div className="w-full max-w-[330px] rounded-2xl bg-slate-900 border border-cyan-400/45 p-4 text-center shadow-2xl">
              <div className="text-2xl mb-1">✨</div>
              <h2 className="text-base sm:text-lg font-black text-cyan-200">
                {roundWinner?.name} thắng Ván #{state.roundNumber}!
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>
              <div className="my-3 flex items-center justify-center gap-3 rounded-xl bg-slate-950/85 border border-white/10 py-2 px-3">
                <div className="text-center">
                  <div className="text-[10px] text-rose-300 font-bold">{myPlayer?.name}</div>
                  <div className="text-xl font-black text-white tabular-nums">
                    {myPlayer?.wins ?? 0}
                  </div>
                </div>
                <span className="text-slate-500 font-black">–</span>
                <div className="text-center">
                  <div className="text-[10px] text-cyan-300 font-bold">{opponent?.name}</div>
                  <div className="text-xl font-black text-white tabular-nums">
                    {opponent?.wins ?? 0}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void onAction({ type: 'NEXT_ROUND', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                Ván Tiếp Theo
              </button>
            </div>
          </div>
        )}

        {/* GAME OVER OVERLAY (centered, clear of bottom-right Dare Wheel) */}
        {state.phase === 'game_over' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3">
            <div className="w-full max-w-[350px] rounded-2xl bg-slate-900 border border-amber-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Vô Địch Phá Gạch!'
                  : `${winnerPlayer?.name ?? 'Đối thủ'} Chiến Thắng!`}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>

              <div className="my-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-950/85 border border-rose-400/30 p-2">
                  <div className="font-bold text-rose-300 truncate">{myPlayer?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {myPlayer?.wins ?? 0} thắng
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {myPlayer?.score ?? hud.myScore}đ · {myPlayer?.bricksBroken ?? hud.myBricks} gạch
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-cyan-400/30 p-2">
                  <div className="font-bold text-cyan-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.wins ?? 0} thắng
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {opponent?.score ?? hud.oppScore}đ · {opponent?.bricksBroken ?? 0} gạch
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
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
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-cyan-400/35 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-cyan-200">
                💥 Luật Chơi Phá Gạch Neon 60fps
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
                <strong className="text-cyan-300">1. Đua điểm BO3:</strong> Chạm mốc{' '}
                <strong>{targetScore} điểm</strong> trước (hoặc trụ vững hơn khi đối thủ hết 3 mạng
                bóng) để thắng 1 ván. Chạm <strong>{state.settings.targetWins} ván</strong> vô địch!
              </li>
              <li>
                <strong className="text-rose-300">2. Gạch Thép &amp; Gạch Tim:</strong> Gạch viền
                bạc cần 2 cú đánh (+45đ), phá sạch toàn bộ tường gạch 6×8 thưởng ngay{' '}
                <strong>+200 điểm</strong>!
              </li>
              <li>
                <strong className="text-amber-300">3. Vật phẩm rơi:</strong> Hứng{' '}
                <strong>×3 Bóng</strong> nhân ba bóng neon, <strong>↔ Thanh Dài</strong> mở rộng
                thanh đỡ 10 giây, và <strong>💖 Tim Thưởng</strong> (+50đ + hồi mạng)!
              </li>
              <li>
                <strong className="text-emerald-300">4. Điều khiển mượt:</strong> Kéo ngón tay trực
                tiếp trên sân, bấm <strong>◀ / ▶</strong>, hoặc dùng <strong>← → / A D + Space</strong>!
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
                      ? 'bg-cyan-500 text-slate-950'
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
                      ? 'bg-cyan-500 text-slate-950'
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
                      Chưa có tin nhắn nào. Cổ vũ người thương phá gạch nhé!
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
                    className="px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black flex items-center justify-center"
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
