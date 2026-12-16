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
  PINBALL_ARCH_CX,
  PINBALL_ARCH_CY,
  PINBALL_ARCH_RADIUS,
  PINBALL_ARENA_H,
  PINBALL_ARENA_W,
  PINBALL_BALL_RADIUS,
  PINBALL_FUNNEL_RAILS,
  PINBALL_LANE_DIVIDER_TOP_Y,
  PINBALL_LANE_DIVIDER_X,
  PINBALL_LEFT_WALL,
  PINBALL_PLUNGER_X,
  PINBALL_PLUNGER_Y,
  PINBALL_RIGHT_WALL,
  computePinballBotInput,
  createPinballFrame,
  getPinballPlayer,
  launchPinballBall,
  stepPinballFrame,
  type PinballAction,
  type PinballBotDifficulty,
  type PinballFlipper,
  type PinballFrame,
  type PinballState,
} from '../../../../../packages/shared/src/games/pinball/index';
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

export interface PinballGameProps {
  snapshot: RoomSnapshot;
  state: PinballState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: PinballAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface PinballBgCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface PinballSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface PinballPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface CalloutRibbonState {
  key: number;
  text: string;
  tone: 'gold' | 'cyan' | 'rose';
}

interface LivePinballHud {
  inPlay: boolean;
  ballsLeft: number;
  multiplier: number;
  myFinished: boolean;
  myScore: number;
  oppScore: number;
  oppBallsLeft: number;
}

const DIFFICULTY_LABELS: Record<PinballBotDifficulty, string> = {
  easy: 'Dễ',
  normal: 'Vừa',
  hard: 'Khó',
};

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

function buildStaticPinballCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / PINBALL_ARENA_W;
  const sy = height / PINBALL_ARENA_H;
  ctx.save();
  ctx.scale(sx, sy);

  // 1. Deep cosmic arcade cabinet deck
  const deck = ctx.createLinearGradient(0, 0, 0, PINBALL_ARENA_H);
  deck.addColorStop(0, '#07091C');
  deck.addColorStop(0.35, '#121038');
  deck.addColorStop(0.72, '#1E1144');
  deck.addColorStop(1, '#090B20');
  ctx.fillStyle = deck;
  ctx.fillRect(0, 0, PINBALL_ARENA_W, PINBALL_ARENA_H);

  // Soft rose & cyan cosmic nebula glows
  const roseGlow = ctx.createRadialGradient(118, 180, 10, 118, 180, 150);
  roseGlow.addColorStop(0, 'rgba(251, 113, 133, 0.24)');
  roseGlow.addColorStop(1, 'rgba(7, 9, 28, 0)');
  ctx.fillStyle = roseGlow;
  ctx.fillRect(0, 0, PINBALL_ARENA_W, PINBALL_ARENA_H);

  const cyanGlow = ctx.createRadialGradient(236, 220, 10, 236, 220, 160);
  cyanGlow.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
  cyanGlow.addColorStop(1, 'rgba(7, 9, 28, 0)');
  ctx.fillStyle = cyanGlow;
  ctx.fillRect(0, 0, PINBALL_ARENA_W, PINBALL_ARENA_H);

  // Crisp deterministic stars
  let seed = 872026;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 62; i++) {
    const x = 22 + nextRand() * 305;
    const y = 26 + nextRand() * 485;
    const r = 0.65 + nextRand() * 1.25;
    ctx.globalAlpha = 0.3 + nextRand() * 0.55;
    ctx.fillStyle = i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#FBCFE8' : '#E0F2FE';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Center playfield neon chevron decals
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let k = 0; k < 3; k++) {
    const cy = 316 + k * 24;
    ctx.beginPath();
    ctx.moveTo(154, cy + 10);
    ctx.lineTo(174, cy - 2);
    ctx.lineTo(194, cy + 10);
    ctx.stroke();
  }

  // Subtle cosmic emblem
  ctx.font = '900 11px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(253, 224, 71, 0.34)';
  ctx.fillText('COSMIC PINBALL 60FPS', 174, 398);

  // 2. Plunger lane background tint
  ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
  ctx.fillRect(
    PINBALL_LANE_DIVIDER_X,
    PINBALL_LANE_DIVIDER_TOP_Y,
    PINBALL_RIGHT_WALL - PINBALL_LANE_DIVIDER_X,
    PINBALL_ARENA_H - PINBALL_LANE_DIVIDER_TOP_Y
  );

  // 3. Outer curved top arch & side walls
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(PINBALL_LEFT_WALL, PINBALL_ARENA_H);
  ctx.lineTo(PINBALL_LEFT_WALL, PINBALL_ARCH_CY);
  ctx.arc(PINBALL_ARCH_CX, PINBALL_ARCH_CY, PINBALL_ARCH_RADIUS, Math.PI, 0, false);
  ctx.lineTo(PINBALL_RIGHT_WALL, PINBALL_ARENA_H);
  ctx.stroke();

  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(PINBALL_LEFT_WALL, PINBALL_ARENA_H);
  ctx.lineTo(PINBALL_LEFT_WALL, PINBALL_ARCH_CY);
  ctx.arc(PINBALL_ARCH_CX, PINBALL_ARCH_CY, PINBALL_ARCH_RADIUS, Math.PI, 0, false);
  ctx.lineTo(PINBALL_RIGHT_WALL, PINBALL_ARENA_H);
  ctx.stroke();

  // 4. Plunger lane vertical divider rail
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(PINBALL_LANE_DIVIDER_X, PINBALL_LANE_DIVIDER_TOP_Y);
  ctx.lineTo(PINBALL_LANE_DIVIDER_X, PINBALL_ARENA_H - 6);
  ctx.stroke();

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(PINBALL_LANE_DIVIDER_X, PINBALL_LANE_DIVIDER_TOP_Y);
  ctx.lineTo(PINBALL_LANE_DIVIDER_X, PINBALL_ARENA_H - 6);
  ctx.stroke();

  // 5. Left & Right Inlane Funnel Guide Rails leading smoothly to flippers
  for (const rail of PINBALL_FUNNEL_RAILS) {
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.32)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rail.ax, rail.ay);
    ctx.lineTo(rail.bx, rail.by);
    ctx.stroke();

    ctx.strokeStyle = '#FDA4AF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rail.ax, rail.ay);
    ctx.lineTo(rail.bx, rail.by);
    ctx.stroke();
  }

  // Center drain warning marker chevrons at bottom
  ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
  drawRoundedRectPath(ctx, 134, PINBALL_ARENA_H - 22, 80, 16, 6);
  ctx.fill();
  ctx.font = '800 9px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#FDA4AF';
  ctx.fillText('DRAIN', 174, PINBALL_ARENA_H - 14);

  ctx.restore();
  return off;
}

function drawFlipperBlade(ctx: CanvasRenderingContext2D, flip: PinballFlipper): void {
  const isLeft = flip.side === 'left';
  const mainCol = isLeft ? '#FB7185' : '#22D3EE';
  const lightCol = isLeft ? '#FDA4AF' : '#A5F3FC';

  ctx.save();
  ctx.translate(flip.pivotX, flip.pivotY);
  ctx.rotate(flip.angle);

  // Tapered neon flipper silhouette
  ctx.fillStyle = mainCol;
  ctx.beginPath();
  ctx.arc(0, 0, flip.radius + 1.5, Math.PI * 0.5, Math.PI * 1.5);
  ctx.lineTo(flip.length, -flip.radius * 0.62);
  ctx.arc(flip.length, 0, flip.radius * 0.62, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner metallic spine
  ctx.fillStyle = lightCol;
  ctx.fillRect(6, -2, flip.length - 10, 4);

  // Gleaming pivot cap
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function PinballGame({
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
}: PinballGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<PinballBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 224,
    h: 330,
  });

  const totalBalls = state.totalBalls || state.settings.totalBalls;

  const myFrameRef = useRef<PinballFrame>(createPinballFrame(totalBalls));
  const botFrameRef = useRef<PinballFrame>(createPinballFrame(totalBalls));

  const leftFlipperRef = useRef<boolean>(false);
  const rightFlipperRef = useRef<boolean>(false);
  const canvasLeftRef = useRef<boolean>(false);
  const canvasRightRef = useRef<boolean>(false);

  const sparksRef = useRef<PinballSpark[]>([]);
  const popupsRef = useRef<PinballPopup[]>([]);
  const maxMultSeenRef = useRef<number>(1);
  const botMaxMultSeenRef = useRef<number>(1);

  const syncAccumMsRef = useRef<number>(0);
  const myFinReportedRef = useRef<boolean>(false);
  const botFinReportedRef = useRef<boolean>(false);
  const roundKeyRef = useRef<string>('');

  const stateRef = useRef<PinballState>(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [botDifficulty, setBotDifficulty] = useState<PinballBotDifficulty>('normal');
  const botDifficultyRef = useRef<PinballBotDifficulty>('normal');
  botDifficultyRef.current = botDifficulty;

  const [callout, setCallout] = useState<CalloutRibbonState | null>(null);
  const calloutTimerRef = useRef<number | null>(null);

  const triggerCallout = useCallback((text: string, tone: CalloutRibbonState['tone']) => {
    setCallout({ key: Date.now() + Math.random(), text, tone });
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    calloutTimerRef.current = window.setTimeout(() => {
      calloutTimerRef.current = null;
      setCallout(null);
    }, 1350);
  }, []);

  const myPlayer = useMemo(
    () => getPinballPlayer(state, myPlayerId) ?? state.players[0],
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

  const [hud, setHud] = useState<LivePinballHud>({
    inPlay: false,
    ballsLeft: totalBalls,
    multiplier: 1,
    myFinished: false,
    myScore: 0,
    oppScore: 0,
    oppBallsLeft: totalBalls,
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
    const bf = botFrameRef.current;
    const oppState = stateRef.current.players.find((p) => p.id === metaRef.current.oppId);
    setHud({
      inPlay: f.inPlay,
      ballsLeft: f.ballsLeft,
      multiplier: f.multiplier,
      myFinished: f.finished,
      myScore: f.score,
      oppScore: metaRef.current.shouldDriveBot ? bf.score : oppState?.score ?? 0,
      oppBallsLeft: metaRef.current.shouldDriveBot ? bf.ballsLeft : oppState?.ballsLeft ?? totalBalls,
    });
  }, [totalBalls]);

  const handleLaunchBall = useCallback(() => {
    if (stateRef.current.phase !== 'playing') return;
    const f = myFrameRef.current;
    if (f.finished || f.inPlay) return;
    myFrameRef.current = launchPinballBall(f, 0.94);
    soundManager.playCorrect();
    syncHudSnapshot();
  }, [syncHudSnapshot]);

  // Reset tables cleanly whenever a new round starts
  const roundKey = `${state.roundNumber}-${state.phase}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      myFrameRef.current = createPinballFrame(totalBalls);
      botFrameRef.current = createPinballFrame(totalBalls);
      leftFlipperRef.current = false;
      rightFlipperRef.current = false;
      canvasLeftRef.current = false;
      canvasRightRef.current = false;
      sparksRef.current = [];
      popupsRef.current = [];
      maxMultSeenRef.current = 1;
      botMaxMultSeenRef.current = 1;
      syncAccumMsRef.current = 0;
      myFinReportedRef.current = false;
      botFinReportedRef.current = false;
      setCallout(null);
      syncHudSnapshot();
      roundKeyRef.current = roundKey;
    } else if (state.phase !== 'playing') {
      roundKeyRef.current = roundKey;
    }
  }, [roundKey, state.phase, totalBalls, syncHudSnapshot]);

  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    };
  }, []);

  // Fit 380:560 cabinet maximally inside `<main>` stage without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = PINBALL_ARENA_W / PINBALL_ARENA_H;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(120, Math.floor(rect.width - 4));
      const availH = Math.max(160, Math.floor(rect.height - 4));
      let h = availH;
      let w = Math.floor(h * aspect);
      if (w > availW) {
        w = availW;
        h = Math.floor(w / aspect);
      }
      setCanvasCssSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Desktop keyboard flipper & plunger controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (stateRef.current.phase !== 'playing') return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyZ') {
        e.preventDefault();
        leftFlipperRef.current = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'KeyM' || e.code === 'Slash') {
        e.preventDefault();
        rightFlipperRef.current = true;
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Enter') {
        e.preventDefault();
        handleLaunchBall();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyZ') {
        leftFlipperRef.current = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'KeyM' || e.code === 'Slash') {
        rightFlipperRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleLaunchBall]);

  // Victory confetti
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId === myPlayer?.id) {
      soundManager.playWin();
      confetti({
        particleCount: 92,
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

  // Unified 60fps Pinball Simulation + Rival Bot + Opaque Canvas 2D Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;
    let lastFlipSoundMs = 0;

    const spawnSparks = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        if (sparksRef.current.length >= 40) break;
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const spd = 65 + Math.random() * 145;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 2.5 + Math.random() * 3.2,
          color,
          life: 0.28 + Math.random() * 0.18,
          maxLife: 0.46,
        });
      }
    };

    const spawnPopup = (x: number, y: number, text: string, color: string) => {
      popupsRef.current.push({
        x: Math.max(46, Math.min(PINBALL_LANE_DIVIDER_X - 36, x)),
        y: Math.max(30, y - 12),
        text,
        color,
        life: 0.8,
        maxLife: 0.8,
      });
    };

    const renderArena = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const frame = myFrameRef.current;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || PINBALL_ARENA_W));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || PINBALL_ARENA_H));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(
        1,
        Math.min(Math.floor(PINBALL_ARENA_W * maxDpr), Math.floor(cssW * maxDpr))
      );
      const targetH = Math.max(
        1,
        Math.min(Math.floor(PINBALL_ARENA_H * maxDpr), Math.floor(cssH * maxDpr))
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
          canvas: buildStaticPinballCanvas(targetW, targetH),
          width: targetW,
          height: targetH,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit cached cosmic arcade cabinet
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / PINBALL_ARENA_W;
      const scaleY = targetH / PINBALL_ARENA_H;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      // 1. One-Way Plunger Gate Bar (glows bright cyan when closed!)
      if (frame.gateClosed) {
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(PINBALL_LANE_DIVIDER_X, 92);
        ctx.lineTo(PINBALL_LANE_DIVIDER_X, PINBALL_LANE_DIVIDER_TOP_Y);
        ctx.stroke();
      }

      // 2. 3 Bonus Drop Targets (top arch shoulder)
      for (const target of frame.targets) {
        const lit = target.hit || target.flashSec > 0;
        ctx.fillStyle = lit ? 'rgba(52, 211, 153, 0.35)' : 'rgba(250, 204, 21, 0.22)';
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.radius + 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = target.hit ? '#34D399' : '#0F172A';
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = target.hit ? '#A7F3D0' : '#FACC15';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.font = '900 10px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = target.hit ? '#022C22' : '#FEF08A';
        ctx.fillText(target.hit ? '★' : '●', target.x, target.y + 0.5);
      }

      // 3. 3 Flashing Neon Pop Bumpers
      for (const bumper of frame.bumpers) {
        const litRatio = Math.min(1, bumper.litSec / 0.26);
        const r = bumper.radius + litRatio * 3.5;

        // Outer neon halo
        ctx.fillStyle = litRatio > 0 ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(bumper.x, bumper.y, r + 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = litRatio > 0.3 ? '#FFFFFF' : bumper.color;
        ctx.beginPath();
        ctx.arc(bumper.x, bumper.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(bumper.x, bumper.y, r * 0.66, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bumper.x, bumper.y, r * 0.82, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = '900 12px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = litRatio > 0.2 ? '#FEF08A' : bumper.color;
        ctx.fillText(`${bumper.points * frame.multiplier}`, bumper.x, bumper.y + 0.5);
      }

      // 4. 2 Triangular Slingshot Kickers
      for (const sling of frame.slingshots) {
        const lit = sling.litSec > 0;
        ctx.fillStyle = lit ? '#E879F9' : '#312E81';
        ctx.beginPath();
        ctx.moveTo(sling.ax, sling.ay);
        ctx.lineTo(sling.bx, sling.by);
        ctx.lineTo(sling.cx, sling.cy);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = lit ? '#FFFFFF' : '#818CF8';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Active rubber kicker edge
        ctx.strokeStyle = lit ? '#FEF08A' : '#FB7185';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sling.ax, sling.ay);
        ctx.lineTo(sling.bx, sling.by);
        ctx.stroke();
      }

      // 5. Plunger Spring Base in Launch Lane
      const springPulse = !frame.inPlay ? Math.sin(nowSec * 8) * 3 : 0;
      const springTop = PINBALL_PLUNGER_Y + PINBALL_BALL_RADIUS + 2 + springPulse;
      ctx.strokeStyle = !frame.inPlay ? '#FACC15' : '#64748B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let z = 0; z < 5; z++) {
        const zy = springTop + z * 8;
        ctx.moveTo(PINBALL_PLUNGER_X - 8, zy);
        ctx.lineTo(PINBALL_PLUNGER_X + 8, zy + 4);
      }
      ctx.stroke();
      ctx.fillStyle = !frame.inPlay ? '#FACC15' : '#94A3B8';
      ctx.fillRect(PINBALL_PLUNGER_X - 10, springTop - 3, 20, 4);

      // 6. Dynamic Pivoting Left & Right Flippers
      drawFlipperBlade(ctx, frame.leftFlipper);
      drawFlipperBlade(ctx, frame.rightFlipper);

      // 7. Pinball Speed Trail + Glossy Metallic Silver-Rose Pinball
      if (frame.trail.length > 1) {
        for (let i = 0; i < frame.trail.length; i++) {
          const pt = frame.trail[i];
          const ratio = (i + 1) / frame.trail.length;
          ctx.fillStyle = `rgba(251, 113, 133, ${(ratio * 0.45).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, PINBALL_BALL_RADIUS * (0.3 + ratio * 0.55), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!frame.finished) {
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.arc(frame.ballX, frame.ballY, PINBALL_BALL_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(frame.ballX - 1.6, frame.ballY - 1.8, PINBALL_BALL_RADIUS * 0.72, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(frame.ballX - 3.4, frame.ballY - 3.6, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(frame.ballX, frame.ballY, PINBALL_BALL_RADIUS, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 8. Neon Impact Sparks
      for (const sp of sparksRef.current) {
        const ratio = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = ratio;
        ctx.fillStyle = sp.color;
        const sz = sp.size * (0.4 + ratio * 0.6);
        ctx.fillRect(sp.x - sz * 0.5, sp.y - sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 9. Floating Score Popups
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '900 16px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pop of popupsRef.current) {
          const ratio = Math.max(0, pop.life / pop.maxLife);
          ctx.globalAlpha = ratio;
          ctx.fillStyle = '#020617';
          ctx.fillText(pop.text, pop.x + 1.2, pop.y + 1.2);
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
        pop.y -= 36 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      if (stateRef.current.phase === 'playing') {
        const nextMy = stepPinballFrame(
          myFrameRef.current,
          {
            leftFlipper: leftFlipperRef.current || canvasLeftRef.current,
            rightFlipper: rightFlipperRef.current || canvasRightRef.current,
          },
          dtSec
        );
        myFrameRef.current = nextMy;
        if (nextMy.multiplier > maxMultSeenRef.current) {
          maxMultSeenRef.current = nextMy.multiplier;
        }

        for (const ev of nextMy.events) {
          if (ev.kind === 'bumper') {
            soundManager.playCoin();
            spawnSparks(ev.x, ev.y, ev.color, 10);
            spawnPopup(ev.x, ev.y - 12, `+${ev.points ?? 50}`, '#FEF08A');
          } else if (ev.kind === 'slingshot') {
            soundManager.playStone();
            spawnSparks(ev.x, ev.y, '#E879F9', 8);
            spawnPopup(ev.x, ev.y, `+${ev.points ?? 30}`, '#F5D0FE');
          } else if (ev.kind === 'target') {
            soundManager.playCorrect();
            spawnSparks(ev.x, ev.y, '#34D399', 9);
            spawnPopup(ev.x, ev.y, `+${ev.points ?? 75}`, '#A7F3D0');
          } else if (ev.kind === 'multiplier_up') {
            soundManager.playBigHit();
            spawnSparks(174, 110, '#FACC15', 18);
            triggerCallout(`⚡ NHÂN ĐIỂM ×${ev.multiplier ?? 2}! (+${ev.points ?? 400}Đ)`, 'gold');
          } else if (ev.kind === 'flipper_hit') {
            if (nowMs - lastFlipSoundMs > 90) {
              soundManager.playStone();
              lastFlipSoundMs = nowMs;
            }
          } else if (ev.kind === 'ball_drain') {
            soundManager.playAlert();
            if (nextMy.ballsLeft > 0) {
              triggerCallout(`💥 MẤT BI! CÒN ${nextMy.ballsLeft} BI`, 'rose');
            }
          }
        }

        // Step live Rival Bot Pinball cabinet in parallel
        if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
          const botInput = computePinballBotInput(botFrameRef.current, botDifficultyRef.current);
          botFrameRef.current = stepPinballFrame(botFrameRef.current, botInput, dtSec);
          if (botFrameRef.current.multiplier > botMaxMultSeenRef.current) {
            botMaxMultSeenRef.current = botFrameRef.current.multiplier;
          }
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
              ballsLeft: nextMy.ballsLeft,
              maxMultiplier: maxMultSeenRef.current,
              bumperHits: nextMy.bumperHits,
            });
          }
          if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
            const bf = botFrameRef.current;
            void onActionRef.current({
              type: 'REPORT_SCORE',
              playerId: metaRef.current.oppId,
              score: bf.score,
              ballsLeft: bf.ballsLeft,
              maxMultiplier: botMaxMultSeenRef.current,
              bumperHits: bf.bumperHits,
            });
          }
        }

        // Finalize match cleanly once all 3 balls drain
        if (nextMy.finished && !myFinReportedRef.current) {
          myFinReportedRef.current = true;
          void onActionRef.current({
            type: 'FINISH_GAME',
            playerId: metaRef.current.myId,
            score: nextMy.score,
            maxMultiplier: maxMultSeenRef.current,
            bumperHits: nextMy.bumperHits,
          });

          // If solo vs Bot and human finished before Bot drained all 3 balls, fast-finish Bot fairly
          if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
            let guard = 0;
            while (!botFrameRef.current.finished && guard < 2400) {
              const bIn = computePinballBotInput(botFrameRef.current, botDifficultyRef.current);
              botFrameRef.current = stepPinballFrame(botFrameRef.current, bIn, 1 / 30);
              if (botFrameRef.current.multiplier > botMaxMultSeenRef.current) {
                botMaxMultSeenRef.current = botFrameRef.current.multiplier;
              }
              guard++;
            }
            if (!botFrameRef.current.finished) {
              botFrameRef.current.finished = true;
              botFrameRef.current.ballsLeft = 0;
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
            type: 'FINISH_GAME',
            playerId: metaRef.current.oppId,
            score: bf.score,
            maxMultiplier: botMaxMultSeenRef.current,
            bumperHits: bf.bumperHits,
          });
        }

        hudAccumMs += dtMs;
        if (hudAccumMs >= 140) {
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

  // Direct touch on canvas: launches if on plunger, else flips left/right half!
  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!myFrameRef.current.inPlay && !myFrameRef.current.finished) {
      handleLaunchBall();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.5) canvasLeftRef.current = true;
    else canvasRightRef.current = true;
  };

  const handleCanvasPointerUp = () => {
    canvasLeftRef.current = false;
    canvasRightRef.current = false;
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
  const winnerPlayer = state.winnerId ? getPinballPlayer(state, state.winnerId) : null;
  const maxRaceScore = Math.max(500, hud.myScore, hud.oppScore);
  const myPct = Math.min(100, Math.round((hud.myScore / maxRaceScore) * 100));
  const oppPct = Math.min(100, Math.round((hud.oppScore / maxRaceScore) * 100));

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
            🕹️ <span className="hidden md:inline">Pinball Vũ Trụ</span>
            <span className="md:hidden">Pinball</span> #{snapshot.roomCode}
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
          <span className="text-rose-200 truncate max-w-[60px] sm:max-w-[90px]">
            {myAvatar.emoji} {myPlayer?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-rose-500/30 text-amber-200 tabular-nums leading-none">
            {hud.myScore}
          </span>
          <span className="text-slate-400">–</span>
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/30 text-cyan-200 tabular-nums leading-none">
            {hud.oppScore}
          </span>
          <span className="text-cyan-200 truncate max-w-[60px] sm:max-w-[90px]">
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
            title="Luật chơi Pinball Vũ Trụ"
            aria-label="Luật chơi Pinball Vũ Trụ"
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
      {/* Main Zero-Scroll Landscape Pinball Stage + Flipper Controls */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Cosmic Pinball Playfield Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className={`relative rounded-2xl overflow-hidden border-2 shadow-2xl bg-[#07091C] ${
              hud.multiplier >= 2 ? 'border-amber-300' : 'border-cyan-400/55'
            }`}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
              className="block w-full h-full touch-none select-none cursor-pointer"
              aria-label="Bàn chơi Pinball Vũ Trụ 60fps"
            />

            {/* 1.35s Dramatic Zero-Blur Callout Ribbon */}
            {callout !== null && (
              <div
                key={callout.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-4 py-1.5 text-center font-black text-xs sm:text-base text-white shadow-2xl whitespace-nowrap anim-tile-pop ${
                  callout.tone === 'gold'
                    ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500'
                    : callout.tone === 'cyan'
                    ? 'bg-gradient-to-r from-cyan-500 to-indigo-500'
                    : 'bg-gradient-to-r from-rose-600 to-orange-500'
                }`}
              >
                {callout.text}
              </div>
            )}

            {/* Waiting for Partner Badge in PvP */}
            {state.phase === 'playing' && hud.myFinished && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 p-3">
                <div className="rounded-2xl bg-slate-900 border border-cyan-400/50 px-3 py-2.5 text-center shadow-2xl">
                  <div className="text-xs sm:text-sm font-black text-amber-200">
                    🕹️ Đã chốt {hud.myScore} điểm!
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    Đang chờ {opponent?.name ?? 'đối thủ'}...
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

        {/* RIGHT HUD: Multiplier + 3 Balls + Rival Score + Flipper & Plunger Controls */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[214px] sm:w-[254px] lg:w-[292px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Multiplier + 3-Ball Status Card */}
          <div className="shrink-0 rounded-xl bg-slate-900/90 border border-white/15 px-2.5 py-1.5 flex items-center justify-between">
            <div>
              <div className="text-[9px] uppercase tracking-wider font-extrabold text-cyan-300">
                ⚡ Hệ số điểm
              </div>
              <div
                className={`text-lg sm:text-2xl font-black tabular-nums leading-tight ${
                  hud.multiplier >= 2 ? 'text-amber-300' : 'text-white'
                }`}
              >
                ×{hud.multiplier}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-black text-slate-300 leading-tight">
                Bi còn lại ({hud.ballsLeft}/{totalBalls})
              </div>
              <div
                className="text-sm sm:text-base tracking-widest mt-0.5 leading-none"
                aria-label={`Còn ${hud.ballsLeft} bi`}
              >
                {Array.from({ length: totalBalls }, (_, i) => (
                  <span
                    key={i}
                    className={i < hud.ballsLeft ? 'text-rose-400' : 'text-slate-600'}
                  >
                    ●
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
                  {hud.oppScore}đ ({hud.oppBallsLeft} bi)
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

          {/* Flipper Hold Buttons + Plunger Launch */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Gạt cần trái"
                onPointerDown={(e) => {
                  e.preventDefault();
                  leftFlipperRef.current = true;
                }}
                onPointerUp={() => {
                  leftFlipperRef.current = false;
                }}
                onPointerCancel={() => {
                  leftFlipperRef.current = false;
                }}
                onPointerLeave={() => {
                  leftFlipperRef.current = false;
                }}
                className="touch-none select-none flex-1 h-11 sm:h-12 rounded-xl bg-gradient-to-b from-rose-500/85 to-rose-700/90 hover:brightness-110 active:scale-95 border border-rose-300/60 text-xs sm:text-sm font-black text-white flex items-center justify-center gap-1"
              >
                ◀ Gạt Trái
              </button>
              <button
                type="button"
                aria-label="Gạt cần phải"
                onPointerDown={(e) => {
                  e.preventDefault();
                  rightFlipperRef.current = true;
                }}
                onPointerUp={() => {
                  rightFlipperRef.current = false;
                }}
                onPointerCancel={() => {
                  rightFlipperRef.current = false;
                }}
                onPointerLeave={() => {
                  rightFlipperRef.current = false;
                }}
                className="touch-none select-none flex-1 h-11 sm:h-12 rounded-xl bg-gradient-to-b from-cyan-500/85 to-cyan-700/90 hover:brightness-110 active:scale-95 border border-cyan-300/60 text-xs sm:text-sm font-black text-white flex items-center justify-center gap-1"
              >
                Gạt Phải ▶
              </button>
            </div>
            <button
              type="button"
              onClick={handleLaunchBall}
              disabled={state.phase !== 'playing' || hud.inPlay || hud.myFinished}
              className={`w-full h-9 sm:h-10 rounded-xl font-black text-xs sm:text-sm active:scale-95 transition-transform flex items-center justify-center gap-1.5 ${
                !hud.inPlay && !hud.myFinished
                  ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-300 text-slate-950 shadow-lg animate-pulse'
                  : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
              }`}
            >
              🚀 {hud.inPlay ? 'Bi đang lăn...' : 'PHÓNG BI!'}
            </button>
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
            <div className="w-full max-w-[372px] rounded-2xl bg-slate-900 border border-cyan-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Là Vua Pinball Vũ Trụ!'
                  : `${winnerPlayer?.name ?? 'Đối thủ'} Chiến Thắng!`}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>

              <div className="my-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-950/85 border border-rose-400/35 p-2">
                  <div className="font-bold text-rose-300 truncate">{myPlayer?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {myPlayer?.score ?? hud.myScore}đ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Max ⚡×{myPlayer?.maxMultiplier ?? 1} · {myPlayer?.bumperHits ?? 0} lần bật
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-cyan-400/35 p-2">
                  <div className="font-bold text-cyan-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.score ?? hud.oppScore}đ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Max ⚡×{opponent?.maxMultiplier ?? 1} · {opponent?.bumperHits ?? 0} lần bật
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
                🕹️ Luật Chơi Pinball Vũ Trụ 60fps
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
                <strong className="text-cyan-300">1. Phóng 3 bi vũ trụ:</strong> Bấm{' '}
                <strong>🚀 PHÓNG BI!</strong> (hoặc phím <strong>Space</strong>, hoặc chạm vào bàn)
                để bắn bi vào vòm vũ trụ!
              </li>
              <li>
                <strong className="text-rose-300">2. Gạt Flipper đỡ bi:</strong> Giữ nút{' '}
                <strong>◀ Gạt Trái / Gạt Phải ▶</strong> (hoặc phím <strong>← → / A D / Z M</strong>
                , hoặc chạm nửa trái/phải màn hình) để đánh bi bay ngược lên ăn điểm!
              </li>
              <li>
                <strong className="text-amber-300">3. Bảng điểm &amp; Nhân ×4:</strong> 3 Nấm bật
                neon <strong>+50đ</strong>, 2 Đệm tam giác <strong>+30đ</strong>, bật sáng đủ{' '}
                <strong>3 bia mục tiêu trên đỉnh</strong> để nhân hệ số lên <strong>×2 → ×4</strong>!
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
                      Chưa có tin nhắn nào. Cổ vũ người thương phá kỷ lục Pinball ×4 nhé!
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
