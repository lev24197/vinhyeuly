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
  CATCHER_ARENA_H,
  CATCHER_ARENA_W,
  computeCatcherBotTargetX,
  createCatcherArenaFrame,
  getHeartCatcherPlayer,
  stepCatcherArenaFrame,
  type CatchFallingItem,
  type CatcherArenaFrame,
  type CatcherBotDifficulty,
  type HeartCatcherAction,
  type HeartCatcherState,
} from '../../../../../packages/shared/src/games/heartcatcher/index';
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

export interface HeartCatcherGameProps {
  snapshot: RoomSnapshot;
  state: HeartCatcherState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: HeartCatcherAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface PicnicBgCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface CatchSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface CatchPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface LiveCatcherHud {
  timeLeftSec: number;
  feverActive: boolean;
  myScore: number;
  myCaught: number;
  myGolden: number;
  myBombs: number;
  myCombo: number;
  myMaxCombo: number;
  oppScore: number;
  oppGolden: number;
}

const DIFFICULTY_LABELS: Record<CatcherBotDifficulty, string> = {
  easy: 'Dễ',
  normal: 'Vừa',
  hard: 'Khó',
};

function drawHeartShape(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.44);
  ctx.bezierCurveTo(
    cx - size * 0.82,
    cy - size * 0.08,
    cx - size * 0.54,
    cy - size * 0.72,
    cx,
    cy - size * 0.22
  );
  ctx.bezierCurveTo(
    cx + size * 0.54,
    cy - size * 0.72,
    cx + size * 0.82,
    cy - size * 0.08,
    cx,
    cy + size * 0.44
  );
  ctx.closePath();
}

function buildStaticPicnicCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / CATCHER_ARENA_W;
  const sy = height / CATCHER_ARENA_H;
  ctx.save();
  ctx.scale(sx, sy);

  // 1. Dreamy pastel sakura-cream picnic sky
  const sky = ctx.createLinearGradient(0, 0, 0, CATCHER_ARENA_H);
  sky.addColorStop(0, '#FFE4E6');
  sky.addColorStop(0.42, '#FFF1F2');
  sky.addColorStop(0.76, '#FEF3C7');
  sky.addColorStop(1, '#BBF7D0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CATCHER_ARENA_W, CATCHER_ARENA_H);

  // Soft pastel fluffy clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  const drawCloud = (cx: number, cy: number, s: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 22 * s, 0, Math.PI * 2);
    ctx.arc(cx + 22 * s, cy - 8 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 46 * s, cy, 20 * s, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(80, 62, 1.0);
  drawCloud(310, 44, 0.9);
  drawCloud(535, 72, 1.05);

  // Soft distant pastel-rose hill
  ctx.fillStyle = '#86EFAC';
  ctx.beginPath();
  ctx.moveTo(0, 388);
  ctx.quadraticCurveTo(180, 326, 360, 366);
  ctx.quadraticCurveTo(540, 400, CATCHER_ARENA_W, 344);
  ctx.lineTo(CATCHER_ARENA_W, CATCHER_ARENA_H);
  ctx.lineTo(0, CATCHER_ARENA_H);
  ctx.closePath();
  ctx.fill();

  // Foreground sunlit emerald picnic lawn
  const lawn = ctx.createLinearGradient(0, 376, 0, CATCHER_ARENA_H);
  lawn.addColorStop(0, '#34D399');
  lawn.addColorStop(0.55, '#10B981');
  lawn.addColorStop(1, '#047857');
  ctx.fillStyle = lawn;
  ctx.beginPath();
  ctx.moveTo(0, 392);
  ctx.quadraticCurveTo(220, 372, 440, 392);
  ctx.quadraticCurveTo(580, 404, CATCHER_ARENA_W, 386);
  ctx.lineTo(CATCHER_ARENA_W, CATCHER_ARENA_H);
  ctx.lineTo(0, CATCHER_ARENA_H);
  ctx.closePath();
  ctx.fill();

  // Subtle pastel picnic gingham strip along bottom edge
  for (let x = 0; x < CATCHER_ARENA_W; x += 28) {
    ctx.fillStyle = x % 56 === 0 ? 'rgba(255, 228, 230, 0.45)' : 'rgba(251, 113, 133, 0.25)';
    ctx.fillRect(x, CATCHER_ARENA_H - 14, 28, 14);
  }

  // Scattered meadow wildflowers
  const flowers: readonly [number, number, string][] = [
    [52, 412, '#FDA4AF'],
    [154, 422, '#FEF08A'],
    [274, 408, '#FFFFFF'],
    [408, 418, '#FDA4AF'],
    [530, 410, '#FEF08A'],
    [624, 424, '#FFFFFF'],
  ];
  for (const [fx, fy, col] of flowers) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return off;
}

function drawFallingCatchItem(
  ctx: CanvasRenderingContext2D,
  item: CatchFallingItem,
  timeSec: number
): void {
  const { x, y, radius, kind, wobblePhase } = item;
  const tilt = Math.sin(wobblePhase) * 0.14;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  if (kind === 'strawberry') {
    const r = radius;
    ctx.fillStyle = 'rgba(244, 63, 94, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 2, r * 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Glossy berry body
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.moveTo(0, r * 1.05);
    ctx.bezierCurveTo(-r * 1.1, r * 0.2, -r * 0.9, -r * 0.85, 0, -r * 0.55);
    ctx.bezierCurveTo(r * 0.9, -r * 0.85, r * 1.1, r * 0.2, 0, r * 1.05);
    ctx.closePath();
    ctx.fill();

    // Highlight + seeds
    ctx.fillStyle = 'rgba(255, 228, 230, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.14, r * 0.18, r * 0.3, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(3, -2, 2.5, 2.5);
    ctx.fillRect(-3, 5, 2.5, 2.5);
    ctx.fillRect(4, 6, 2.5, 2.5);

    // Emerald crown
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(-r * 0.56, -r * 0.92);
    ctx.lineTo(-r * 0.16, -r * 0.72);
    ctx.lineTo(0, -r * 1.08);
    ctx.lineTo(r * 0.16, -r * 0.72);
    ctx.lineTo(r * 0.56, -r * 0.92);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'cupcake') {
    const r = radius;
    // Soft aura
    ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // Pastel ribbed cupcake wrapper
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, 0);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(r * 0.52, r * 0.92);
    ctx.lineTo(-r * 0.52, r * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, 2);
    ctx.lineTo(-r * 0.2, r * 0.88);
    ctx.moveTo(r * 0.28, 2);
    ctx.lineTo(r * 0.2, r * 0.88);
    ctx.stroke();

    // Fluffy strawberry cream swirl frosting
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(-r * 0.42, -2, r * 0.42, 0, Math.PI * 2);
    ctx.arc(r * 0.42, -2, r * 0.42, 0, Math.PI * 2);
    ctx.arc(0, -r * 0.36, r * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FBCFE8';
    ctx.beginPath();
    ctx.arc(-3, -r * 0.48, r * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Red cherry on top
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.arc(0, -r * 0.92, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'golden_heart') {
    const pulse = 1 + Math.sin(timeSec * 8 + wobblePhase) * 0.09;
    const r = radius * 1.15 * pulse;

    // Radiant golden aura
    ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#D97706';
    drawHeartShape(ctx, 0, 1.5, r * 1.12);
    ctx.fill();

    ctx.fillStyle = '#FACC15';
    drawHeartShape(ctx, 0, 0, r);
    ctx.fill();

    // Specular star shine
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.22, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Glossy cartoon Bomb with sizzling fuse spark
    const r = radius;
    ctx.fillStyle = 'rgba(225, 29, 72, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 2, r * 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Fuse & live dancing spark
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.75);
    ctx.quadraticCurveTo(10, -r * 1.35, 16, -r * 1.15);
    ctx.stroke();

    const spR = 4.8 + Math.sin(timeSec * 24) * 1.8;
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(16, -r * 1.15, spR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 2, r * 0.92, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(-4, -3, r * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // Bold crimson danger X
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(6, 9);
    ctx.moveTo(6, -3);
    ctx.lineTo(-6, 9);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPicnicBasket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bounce: number,
  fever: boolean
): void {
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const sx = 1 + bounce * 0.14;
  const sy = 1 - bounce * 0.14;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);

  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(6, 78, 59, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, halfH + 4, halfW * 0.95, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arched wicker basket handle
  ctx.strokeStyle = fever ? '#FACC15' : '#92400E';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -halfH + 4, halfW * 0.62, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();

  // Warm honey wicker trapezoid body
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.moveTo(-halfW, -halfH + 4);
  ctx.lineTo(halfW, -halfH + 4);
  ctx.lineTo(halfW * 0.8, halfH);
  ctx.lineTo(-halfW * 0.8, halfH);
  ctx.closePath();
  ctx.fill();

  // Crisp woven wicker stripes
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-halfW * 0.92, -halfH + 14);
  ctx.lineTo(halfW * 0.92, -halfH + 14);
  ctx.moveTo(-halfW * 0.86, -halfH + 25);
  ctx.lineTo(halfW * 0.86, -halfH + 25);
  for (let wx = -halfW * 0.6; wx <= halfW * 0.6; wx += 20) {
    ctx.moveTo(wx, -halfH + 6);
    ctx.lineTo(wx * 0.84, halfH - 2);
  }
  ctx.stroke();

  // Romantic scalloped pink-and-white gingham cloth rim
  ctx.fillStyle = fever ? '#FACC15' : '#FB7185';
  ctx.fillRect(-halfW - 4, -halfH, w + 8, 10);
  ctx.fillStyle = '#FFF1F2';
  for (let rx = -halfW; rx < halfW; rx += 16) {
    ctx.fillRect(rx, -halfH + 2, 8, 6);
  }

  // Cute center heart badge on basket front
  ctx.fillStyle = '#FFE4E6';
  drawHeartShape(ctx, 0, 5, 11);
  ctx.fill();

  ctx.restore();
}

export function HeartCatcherGame({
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
}: HeartCatcherGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<PicnicBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 500,
    h: 352,
  });

  const durationSec = state.durationSec || state.settings.durationSec;
  const myFrameRef = useRef<CatcherArenaFrame>(createCatcherArenaFrame(durationSec));
  const botFrameRef = useRef<CatcherArenaFrame>(createCatcherArenaFrame(durationSec));

  const pointerTargetXRef = useRef<number | null>(null);
  const keyDirRef = useRef<-1 | 0 | 1>(0);
  const basketBounceRef = useRef<number>(0);
  const shakeSecRef = useRef<number>(0);
  const prevFeverRef = useRef<boolean>(false);

  const sparksRef = useRef<CatchSpark[]>([]);
  const popupsRef = useRef<CatchPopup[]>([]);

  const syncAccumMsRef = useRef<number>(0);
  const myFinReportedRef = useRef<boolean>(false);
  const botFinReportedRef = useRef<boolean>(false);
  const roundKeyRef = useRef<string>('');

  const stateRef = useRef<HeartCatcherState>(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [botDifficulty, setBotDifficulty] = useState<CatcherBotDifficulty>('normal');
  const botDifficultyRef = useRef<CatcherBotDifficulty>('normal');
  botDifficultyRef.current = botDifficulty;

  const [feverRibbonKey, setFeverRibbonKey] = useState<number | null>(null);
  const feverTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<LiveCatcherHud>({
    timeLeftSec: durationSec,
    feverActive: false,
    myScore: 0,
    myCaught: 0,
    myGolden: 0,
    myBombs: 0,
    myCombo: 0,
    myMaxCombo: 0,
    oppScore: 0,
    oppGolden: 0,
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
    () => getHeartCatcherPlayer(state, myPlayerId) ?? state.players[0],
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
      feverActive: f.feverActive,
      myScore: f.score,
      myCaught: f.caught,
      myGolden: f.goldenHearts,
      myBombs: f.bombsHit,
      myCombo: f.combo,
      myMaxCombo: f.maxCombo,
      oppScore: metaRef.current.shouldDriveBot ? bf.score : oppState?.score ?? 0,
      oppGolden: metaRef.current.shouldDriveBot ? bf.goldenHearts : oppState?.goldenHearts ?? 0,
    });
  }, []);

  // Reset local arenas cleanly whenever a new round starts
  const roundKey = `${state.roundNumber}-${state.phase}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      myFrameRef.current = createCatcherArenaFrame(durationSec);
      botFrameRef.current = createCatcherArenaFrame(durationSec);
      pointerTargetXRef.current = null;
      basketBounceRef.current = 0;
      shakeSecRef.current = 0;
      prevFeverRef.current = false;
      sparksRef.current = [];
      popupsRef.current = [];
      syncAccumMsRef.current = 0;
      myFinReportedRef.current = false;
      botFinReportedRef.current = false;
      setFeverRibbonKey(null);
      syncHudSnapshot();
      roundKeyRef.current = roundKey;
    } else if (state.phase !== 'playing') {
      roundKeyRef.current = roundKey;
    }
  }, [roundKey, state.phase, durationSec, syncHudSnapshot]);

  useEffect(() => {
    return () => {
      if (feverTimerRef.current !== null) window.clearTimeout(feverTimerRef.current);
    };
  }, []);

  // Fit 680:480 canvas maximally inside `<main>` stage without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = CATCHER_ARENA_W / CATCHER_ARENA_H;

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

  // Desktop keyboard basket steering (Arrows / A-D)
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
        colors: ['#F43F5E', '#FACC15', '#F472B6', '#34D399', '#38BDF8'],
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

  // Unified 60fps falling-treats simulation + opaque Canvas 2D render loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;

    const spawnSparks = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        if (sparksRef.current.length >= 36) break;
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 70 + Math.random() * 135;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 45,
          size: 3.5 + Math.random() * 3.5,
          color,
          life: 0.36 + Math.random() * 0.2,
          maxLife: 0.56,
        });
      }
    };

    const spawnPopup = (x: number, y: number, text: string, color: string) => {
      popupsRef.current.push({
        x: Math.max(46, Math.min(CATCHER_ARENA_W - 46, x)),
        y: Math.max(30, y - 10),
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
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || CATCHER_ARENA_W));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || CATCHER_ARENA_H));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(
        1,
        Math.min(Math.floor(CATCHER_ARENA_W * maxDpr), Math.floor(cssW * maxDpr))
      );
      const targetH = Math.max(
        1,
        Math.min(Math.floor(CATCHER_ARENA_H * maxDpr), Math.floor(cssH * maxDpr))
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
          canvas: buildStaticPicnicCanvas(targetW, targetH),
          width: targetW,
          height: targetH,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit cached pastel picnic meadow
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / CATCHER_ARENA_W;
      const scaleY = targetH / CATCHER_ARENA_H;
      let shakeX = 0;
      let shakeY = 0;
      if (shakeSecRef.current > 0) {
        const amp = Math.min(7, shakeSecRef.current * 26);
        shakeX = (Math.random() * 2 - 1) * amp;
        shakeY = (Math.random() * 2 - 1) * amp;
      }
      ctx.setTransform(scaleX, 0, 0, scaleY, shakeX * scaleX, shakeY * scaleY);

      // Fever ×2 golden rain border flash
      if (frame.feverActive) {
        const alpha = 0.35 + Math.sin(nowSec * 12) * 0.2;
        ctx.strokeStyle = `rgba(250, 204, 21, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, CATCHER_ARENA_W - 10, CATCHER_ARENA_H - 10);
      }

      // Falling strawberries, cupcakes, golden hearts & bombs
      for (const item of frame.items) {
        drawFallingCatchItem(ctx, item, nowSec);
      }

      // Picnic basket
      drawPicnicBasket(
        ctx,
        frame.basketX,
        frame.basketY,
        frame.basketWidth,
        frame.basketHeight,
        basketBounceRef.current,
        frame.feverActive
      );

      // Burst sparks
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

      // Floating score popups
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '900 21px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pop of popupsRef.current) {
          const ratio = Math.max(0, pop.life / pop.maxLife);
          ctx.globalAlpha = ratio;
          ctx.fillStyle = '#0F172A';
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
      if (shakeSecRef.current > 0) shakeSecRef.current = Math.max(0, shakeSecRef.current - dtSec);
      if (basketBounceRef.current > 0) {
        basketBounceRef.current = Math.max(0, basketBounceRef.current - dtSec * 6.5);
      }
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
        pop.y -= 44 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      if (stateRef.current.phase === 'playing') {
        const nextMy = stepCatcherArenaFrame(
          myFrameRef.current,
          {
            targetBasketX: pointerTargetXRef.current ?? undefined,
            moveDir: keyDirRef.current,
          },
          dtSec
        );
        myFrameRef.current = nextMy;

        // Fever ×2 callout ribbon once when entering final 12s
        if (nextMy.feverActive && !prevFeverRef.current) {
          prevFeverRef.current = true;
          soundManager.playBigHit();
          setFeverRibbonKey(Date.now());
          if (feverTimerRef.current !== null) window.clearTimeout(feverTimerRef.current);
          feverTimerRef.current = window.setTimeout(() => {
            feverTimerRef.current = null;
            setFeverRibbonKey(null);
          }, 1500);
        }

        // Handle catch FX & SFX
        for (const ev of nextMy.events) {
          basketBounceRef.current = 1;
          if (ev.kind === 'catch_golden') {
            soundManager.playBigHit();
            spawnSparks(ev.x, ev.y, '#FACC15', 14);
            spawnPopup(ev.x, ev.y, `+${ev.points} 💖`, '#FEF08A');
          } else if (ev.kind === 'catch_treat') {
            soundManager.playCoin();
            spawnSparks(ev.x, ev.y, ev.itemKind === 'cupcake' ? '#F472B6' : '#FB7185', 8);
            spawnPopup(ev.x, ev.y, `+${ev.points}`, '#FFFFFF');
          } else if (ev.kind === 'catch_bomb') {
            shakeSecRef.current = 0.25;
            soundManager.playAlert();
            spawnSparks(ev.x, ev.y, '#F43F5E', 14);
            spawnPopup(ev.x, ev.y, `${ev.points} 💥`, '#FDA4AF');
          }
        }

        // Step live Rival Bot basket cleanly in parallel
        if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
          const botTargetX = computeCatcherBotTargetX(
            botFrameRef.current,
            botDifficultyRef.current
          );
          botFrameRef.current = stepCatcherArenaFrame(
            botFrameRef.current,
            { targetBasketX: botTargetX },
            dtSec
          );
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
              caught: nextMy.caught,
              goldenHearts: nextMy.goldenHearts,
              bombsHit: nextMy.bombsHit,
              maxCombo: nextMy.maxCombo,
            });
          }
          if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
            const bf = botFrameRef.current;
            void onActionRef.current({
              type: 'REPORT_SCORE',
              playerId: metaRef.current.oppId,
              score: bf.score,
              caught: bf.caught,
              goldenHearts: bf.goldenHearts,
              bombsHit: bf.bombsHit,
              maxCombo: bf.maxCombo,
            });
          }
        }

        // Finalize round cleanly at 0s
        if (nextMy.finished && !myFinReportedRef.current) {
          myFinReportedRef.current = true;
          void onActionRef.current({
            type: 'FINISH_ROUND',
            playerId: metaRef.current.myId,
            score: nextMy.score,
            caught: nextMy.caught,
            goldenHearts: nextMy.goldenHearts,
            bombsHit: nextMy.bombsHit,
            maxCombo: nextMy.maxCombo,
          });
        }
        if (
          metaRef.current.shouldDriveBot &&
          botFrameRef.current.finished &&
          !botFinReportedRef.current
        ) {
          botFinReportedRef.current = true;
          const bf = botFrameRef.current;
          void onActionRef.current({
            type: 'FINISH_ROUND',
            playerId: metaRef.current.oppId,
            score: bf.score,
            caught: bf.caught,
            goldenHearts: bf.goldenHearts,
            bombsHit: bf.bombsHit,
            maxCombo: bf.maxCombo,
          });
        }

        hudAccumMs += dtMs;
        if (hudAccumMs >= 180) {
          hudAccumMs = 0;
          syncHudSnapshot();
        }
      }

      renderArena(nowMs / 1000);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [syncHudSnapshot]);

  // Smooth finger-drag / pointer follow on canvas
  const updatePointerX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    pointerTargetXRef.current = ((clientX - rect.left) / rect.width) * CATCHER_ARENA_W;
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    updatePointerX(e.clientX);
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
  const winnerPlayer = state.winnerId ? getHeartCatcherPlayer(state, state.winnerId) : null;
  const maxRaceScore = Math.max(200, hud.myScore, hud.oppScore);
  const myPct = Math.min(100, Math.round((hud.myScore / maxRaceScore) * 100));
  const oppPct = Math.min(100, Math.round((hud.oppScore / maxRaceScore) * 100));

  return (
    <GameChromeV3
      preset="pastel_sakura"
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
          <span className="text-[11px] sm:text-xs font-extrabold tracking-tight text-pink-200 truncate">
            🍰 Hứng Bánh #{snapshot.roomCode}
          </span>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Sao chép link mời"
              aria-label="Sao chép link mời"
              className="hidden md:flex items-center gap-1 rounded-lg bg-pink-500/25 hover:bg-pink-500/35 border border-pink-300/40 px-2 py-0.5 text-[10px] font-bold text-pink-100"
            >
              {copiedInvite ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
              {copiedInvite ? 'Đã chép' : 'Mời'}
            </button>
          )}
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-slate-900/85 border border-white/15 px-2.5 py-0.5 text-[11px] font-extrabold">
          <span className="text-rose-200 truncate max-w-[66px] sm:max-w-[96px]">
            {myAvatar.emoji} {myPlayer?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-rose-500/30 text-amber-200 tabular-nums leading-none">
            {hud.myScore}
          </span>
          <span className="text-slate-400">–</span>
          <span className="px-1.5 py-0.5 rounded bg-sky-500/30 text-sky-200 tabular-nums leading-none">
            {hud.oppScore}
          </span>
          <span className="text-sky-200 truncate max-w-[66px] sm:max-w-[96px]">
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
            title="Luật chơi Hứng Bánh & Tim"
            aria-label="Luật chơi Hứng Bánh & Tim"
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
      {/* Main Zero-Scroll Landscape Picnic Stage + Live Rival Race */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Pastel Picnic Meadow Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className={`relative rounded-2xl overflow-hidden border-2 shadow-2xl bg-[#FFF1F2] ${
              hud.feverActive ? 'border-amber-300' : 'border-rose-200/80'
            }`}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              className="block w-full h-full touch-none select-none cursor-ew-resize"
              aria-label="Sân picnic Hứng Bánh và Tim 60fps"
            />

            {/* Dramatic 1.5s FEVER ×2 Rain Callout Ribbon */}
            {feverRibbonKey !== null && (
              <div
                key={feverRibbonKey}
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white bg-gradient-to-r from-amber-400 via-pink-500 to-rose-500 px-5 py-2 text-center font-black text-sm sm:text-lg text-white shadow-2xl whitespace-nowrap anim-tile-pop"
              >
                ⚡ MƯA TIM ×2! ĐIỂM GẤP ĐÔI!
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

        {/* RIGHT HUD: Countdown Clock + Rival Race + Touch Basket Arrows */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[180px] sm:w-[216px] lg:w-[252px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Countdown + Fever Badge */}
          <div
            className={`shrink-0 rounded-xl border px-2.5 py-1.5 flex items-center justify-between ${
              hud.feverActive
                ? 'bg-gradient-to-r from-amber-500/35 to-rose-600/40 border-amber-300 animate-pulse'
                : 'bg-slate-900/85 border-white/15'
            }`}
          >
            <div>
              <div className="text-[9px] uppercase tracking-wider font-extrabold text-slate-300">
                {hud.feverActive ? '⚡ MƯA TIM ×2' : '⏱️ Thời gian'}
              </div>
              <div
                className={`text-lg sm:text-2xl font-black tabular-nums leading-tight ${
                  hud.feverActive ? 'text-amber-200' : 'text-white'
                }`}
              >
                {hud.timeLeftSec}s
              </div>
            </div>
            <div className="text-right">
              <div className="text-[9px] uppercase font-bold text-slate-400">Chuỗi</div>
              <div className="text-sm sm:text-lg font-black tabular-nums leading-tight text-amber-300">
                🔥 {hud.myCombo}
              </div>
            </div>
          </div>

          {/* Live Rival Race Panel */}
          <div className="rounded-xl bg-slate-900/85 border border-white/15 p-2 flex flex-col gap-1.5 shrink-0">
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
                <span className="text-sky-200 truncate">
                  {opponentIsBot ? '🤖' : oppAvatar.emoji} {opponent?.name}
                </span>
                <span className="text-sky-300 tabular-nums shrink-0">{hud.oppScore}đ</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-200"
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
                      ? 'bg-gradient-to-r from-pink-400 to-amber-400 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          )}

          {/* Left / Right Hold Touch Buttons */}
          <div className="flex-1 min-h-0 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Kéo giỏ sang trái"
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
              className="touch-none select-none flex-1 h-12 sm:h-14 rounded-xl bg-slate-800/90 hover:bg-slate-700 active:scale-95 border border-white/20 text-xl font-black text-white flex items-center justify-center"
            >
              ◀
            </button>
            <button
              type="button"
              aria-label="Kéo giỏ sang phải"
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
              className="touch-none select-none flex-1 h-12 sm:h-14 rounded-xl bg-slate-800/90 hover:bg-slate-700 active:scale-95 border border-white/20 text-xl font-black text-white flex items-center justify-center"
            >
              ▶
            </button>
          </div>

          {/* Item Score Legend + Quick Reactions */}
          <div className="flex flex-col gap-1 shrink-0">
            <div className="rounded-lg bg-slate-950/80 border border-white/10 px-1.5 py-1 text-[9px] font-bold text-slate-200 flex items-center justify-between">
              <span>🍓+10</span>
              <span>🍰+20</span>
              <span className="text-amber-300">💖+35</span>
              <span className="text-rose-300">💣-25</span>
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

        {/* GAME OVER OVERLAY (centered, clear of bottom-right Dare Wheel) */}
        {state.phase === 'game_over' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3">
            <div className="w-full max-w-[360px] rounded-2xl bg-slate-900 border border-amber-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Vô Địch Hứng Tim!'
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
                    💖 {myPlayer?.goldenHearts ?? hud.myGolden} · Max 🔥{myPlayer?.maxCombo ?? hud.myMaxCombo}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-sky-400/30 p-2">
                  <div className="font-bold text-sky-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.score ?? hud.oppScore}đ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    💖 {opponent?.goldenHearts ?? hud.oppGolden} · Max 🔥{opponent?.maxCombo ?? 1}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-amber-400 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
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
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-pink-400/35 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-pink-200">
                🍰 Luật Chơi Hứng Bánh &amp; Tim Rơi 60fps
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
                <strong className="text-pink-300">1. Đua điểm {durationSec} giây:</strong> Kéo giỏ
                mây picnic bằng ngón tay trên sân (hoặc phím <strong>← → / A D</strong>) để hứng đồ
                ngọt nhiều điểm hơn đối thủ!
              </li>
              <li>
                <strong className="text-amber-300">2. Bảng điểm:</strong> 🍓 Dâu Tây{' '}
                <strong>+10đ</strong>, 🍰 Bánh Kem <strong>+20đ</strong>, 💖 Tim Vàng{' '}
                <strong>+35đ</strong>!
              </li>
              <li>
                <strong className="text-rose-300">3. Né Bom 💣:</strong> Hứng nhầm Bom bị trừ{' '}
                <strong>-25đ</strong> và mất chuỗi Combo!
              </li>
              <li>
                <strong className="text-cyan-300">4. ⚡ MƯA TIM ×2 (12 giây cuối):</strong> Trời đổ
                mưa Tim Vàng &amp; Bánh Kem siêu dày với <strong>ĐIỂM NHÂN ĐÔI ×2</strong>!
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
                      ? 'bg-pink-400 text-slate-950'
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
                      ? 'bg-pink-400 text-slate-950'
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
                      Chưa có tin nhắn nào. Cổ vũ người thương hứng tim vàng nhé!
                    </div>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div
                        key={msg.id}
                        className="rounded-xl bg-slate-800/80 border border-white/10 px-2.5 py-1.5 text-xs"
                      >
                        <div className="font-bold text-pink-300 text-[10px]">{msg.senderName}</div>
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
                    className="flex-1 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-pink-400"
                  />
                  <button
                    type="submit"
                    aria-label="Gửi tin nhắn"
                    className="px-3 rounded-lg bg-pink-400 hover:bg-pink-300 text-slate-950 font-black flex items-center justify-center"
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
