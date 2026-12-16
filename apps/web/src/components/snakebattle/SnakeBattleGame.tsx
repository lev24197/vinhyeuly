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
  chooseSnakeBotDirection,
  createInitialSnakeArenaFrame,
  getSnakeBattlePlayer,
  getSnakeBattlePlayerBySide,
  isOppositeSnakeDirection,
  stepSnakeArenaFrame,
  type SnakeArenaFrame,
  type SnakeBattleAction,
  type SnakeBattleState,
  type SnakeBotDifficulty,
  type SnakeDirection,
  type SnakeEntity,
  type SnakeFoodItem,
  type SnakeSide,
} from '../../../../../packages/shared/src/games/snakebattle/index';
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

export interface SnakeBattleGameProps {
  snapshot: RoomSnapshot;
  state: SnakeBattleState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: SnakeBattleAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface BgArenaCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  cols: number;
  rows: number;
}

interface ArenaParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface CanvasPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface LiveHudStats {
  roseScore: number;
  cyanScore: number;
  roseLength: number;
  cyanLength: number;
  roseShieldSec: number;
  cyanShieldSec: number;
}

const VIRTUAL_CELL = 30;
const DIFFICULTY_LABELS: Record<SnakeBotDifficulty, string> = {
  easy: 'Dễ',
  normal: 'Vừa',
  hard: 'Khó',
};

const SNAKE_PALETTES: Record<
  SnakeSide,
  { core: string; light: string; dark: string; halo: string }
> = {
  rose: {
    core: '#FB7185',
    light: '#FFE4E6',
    dark: '#BE123C',
    halo: 'rgba(251, 113, 133, 0.25)',
  },
  cyan: {
    core: '#22D3EE',
    light: '#CFFAFE',
    dark: '#0E7490',
    halo: 'rgba(34, 211, 238, 0.25)',
  },
};

function buildStaticArenaCanvas(
  width: number,
  height: number,
  cols: number,
  rows: number
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  // Deep midnight neon arena gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#070B1A');
  grad.addColorStop(0.5, '#0C142B');
  grad.addColorStop(1, '#101633');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const cellW = width / cols;
  const cellH = height / rows;

  // Subtle checkerboard dark tile contrast
  ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((r + c) % 2 === 0) {
        ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
      }
    }
  }

  // Crisp 1px neon arena grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
  ctx.lineWidth = Math.max(1, width / 840);
  ctx.beginPath();
  for (let c = 1; c < cols; c++) {
    const x = Math.round(c * cellW) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let r = 1; r < rows; r++) {
    const y = Math.round(r * cellH) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Center arena reticle diamond
  const cx = width * 0.5;
  const cy = height * 0.5;
  const rx = cellW * 2.2;
  const ry = cellH * 2.2;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = Math.max(1.5, width / 520);
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
  ctx.stroke();

  // Subtle dual-color arena wall perimeter accent (Rose left -> Cyan right)
  const borderGrad = ctx.createLinearGradient(0, 0, width, 0);
  borderGrad.addColorStop(0, 'rgba(251, 113, 133, 0.72)');
  borderGrad.addColorStop(0.5, 'rgba(192, 132, 252, 0.55)');
  borderGrad.addColorStop(1, 'rgba(34, 211, 238, 0.72)');
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = Math.max(3, width / 220);
  ctx.strokeRect(1.5, 1.5, width - 3, height - 3);

  return off;
}

function drawStrawberryFood(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cell: number,
  timeSec: number
): void {
  const pulse = 1 + Math.sin(timeSec * 5.2) * 0.08;
  const r = cell * 0.38 * pulse;

  // Soft floor halo (pure alpha fill, crisp 60fps iOS)
  ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.08, r * 1.48, 0, Math.PI * 2);
  ctx.fill();

  // Glossy berry body
  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 1.05);
  ctx.bezierCurveTo(cx - r * 1.08, cy + r * 0.25, cx - r * 0.92, cy - r * 0.85, cx, cy - r * 0.56);
  ctx.bezierCurveTo(cx + r * 0.92, cy - r * 0.85, cx + r * 1.08, cy + r * 0.25, cx, cy + r * 1.05);
  ctx.closePath();
  ctx.fill();

  // Specular highlight dot
  ctx.fillStyle = 'rgba(255, 228, 230, 0.65)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.34, cy - r * 0.14, r * 0.18, r * 0.3, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Tiny golden berry seeds
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(cx + r * 0.15, cy - r * 0.1, 2.2, 2.2);
  ctx.fillRect(cx - r * 0.14, cy + r * 0.26, 2.2, 2.2);
  ctx.fillRect(cx + r * 0.22, cy + r * 0.32, 2.2, 2.2);

  // Lush emerald crown leaves
  ctx.fillStyle = '#34D399';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.45);
  ctx.lineTo(cx - r * 0.56, cy - r * 0.88);
  ctx.lineTo(cx - r * 0.16, cy - r * 0.72);
  ctx.lineTo(cx, cy - r * 1.05);
  ctx.lineTo(cx + r * 0.16, cy - r * 0.72);
  ctx.lineTo(cx + r * 0.56, cy - r * 0.88);
  ctx.closePath();
  ctx.fill();
}

function drawGoldenStarFood(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cell: number,
  timeSec: number
): void {
  const pulse = 1 + Math.sin(timeSec * 6.5) * 0.11;
  const outerR = cell * 0.44 * pulse;
  const innerR = outerR * 0.46;
  const rot = timeSec * 1.6;

  // Dual translucent golden rings
  ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 1.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(254, 240, 138, 0.58)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 1.24, 0, Math.PI * 2);
  ctx.stroke();

  // 5-point crisp star polygon
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outerR : innerR;
    const angle = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const sx = cx + Math.cos(angle) * radius;
    const sy = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fill();

  // Inner bright cream star gleam
  ctx.fillStyle = '#FEF9C3';
  ctx.beginPath();
  ctx.arc(cx, cy, innerR * 0.62, 0, Math.PI * 2);
  ctx.fill();
}

function drawInterpolatedSnake(
  ctx: CanvasRenderingContext2D,
  snake: SnakeEntity,
  cell: number,
  interp: number,
  timeSec: number
): void {
  if (snake.segments.length === 0) return;

  const palette = SNAKE_PALETTES[snake.side];
  const shielded = snake.shieldMs > 0;
  const pts: { x: number; y: number }[] = [];

  for (let i = 0; i < snake.segments.length; i++) {
    const curr = snake.segments[i];
    const prev = snake.prevSegments[i] ?? curr;
    // Do not linearly smear across screen when a shielded snake phase-wraps across a wall!
    const wrapped = Math.abs(curr.x - prev.x) > 1 || Math.abs(curr.y - prev.y) > 1;
    const gx = wrapped ? curr.x : prev.x + (curr.x - prev.x) * interp;
    const gy = wrapped ? curr.y : prev.y + (curr.y - prev.y) * interp;
    pts.push({ x: (gx + 0.5) * cell, y: (gy + 0.5) * cell });
  }

  // Split polyline into continuous runs (so wall-wrap breaks cleanly)
  const runs: { x: number; y: number }[][] = [];
  let currentRun: { x: number; y: number }[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    if (dx * dx + dy * dy > cell * cell * 2.5) {
      runs.push(currentRun);
      currentRun = [pts[i]];
    } else {
      currentRun.push(pts[i]);
    }
  }
  runs.push(currentRun);

  const strokeRuns = (width: number, color: string) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    for (const run of runs) {
      if (run.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(run[0].x, run[0].y);
      for (let i = 1; i < run.length; i++) {
        ctx.lineTo(run[i].x, run[i].y);
      }
      ctx.stroke();
    }
  };

  ctx.save();
  if (!snake.alive) ctx.globalAlpha = 0.45;

  // 1. Outer soft neon trail halo (pure translucent wide stroke, crisp 60fps iOS)
  strokeRuns(
    cell * (shielded ? 1.06 : 0.92),
    shielded ? 'rgba(250, 204, 21, 0.30)' : palette.halo
  );

  // 2. Deep outline contrast body
  strokeRuns(cell * 0.72, shielded ? '#CA8A04' : palette.dark);

  // 3. Saturated core neon ribbon
  strokeRuns(cell * 0.58, palette.core);

  // 4. Inner bright energy spine
  strokeRuns(cell * 0.19, shielded ? '#FEF08A' : palette.light);

  // 5. Head + Cute Eyes + Direction Tongue + Shield Ring
  const head = pts[0];
  const headR = cell * 0.44;
  let dirX = 0;
  let dirY = 0;
  if (snake.dir === 'right') dirX = 1;
  else if (snake.dir === 'left') dirX = -1;
  else if (snake.dir === 'down') dirY = 1;
  else dirY = -1;

  // Cute flickering forked tongue
  if (snake.alive && Math.sin(timeSec * 11 + (snake.side === 'rose' ? 0 : 2)) > 0.25) {
    const tx = head.x + dirX * headR * 1.45;
    const ty = head.y + dirY * headR * 1.45;
    ctx.strokeStyle = '#FDA4AF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(head.x + dirX * headR * 0.85, head.y + dirY * headR * 0.85);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }

  // Head circle
  ctx.fillStyle = palette.dark;
  ctx.beginPath();
  ctx.arc(head.x, head.y, headR * 1.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.core;
  ctx.beginPath();
  ctx.arc(head.x, head.y, headR * 0.94, 0, Math.PI * 2);
  ctx.fill();

  // Head highlight crown
  ctx.fillStyle = palette.light;
  ctx.globalAlpha = snake.alive ? 0.5 : 0.2;
  ctx.beginPath();
  ctx.arc(head.x - dirX * headR * 0.12, head.y - dirY * headR * 0.12, headR * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = snake.alive ? 1 : 0.45;

  // Expressive eyes offset perpendicular to movement direction
  const perpX = -dirY;
  const perpY = dirX;
  const eyeFwd = headR * 0.24;
  const eyeSide = headR * 0.44;
  const eyeR = headR * 0.29;
  const pupilR = eyeR * 0.54;

  for (const sign of [-1, 1] as const) {
    const ex = head.x + dirX * eyeFwd + perpX * eyeSide * sign;
    const ey = head.y + dirY * eyeFwd + perpY * eyeSide * sign;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(ex + dirX * pupilR * 0.42, ey + dirY * pupilR * 0.42, pupilR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Golden Shield Energy Bubble + Remaining Arc Timer
  if (shielded && snake.alive) {
    const shieldFrac = Math.min(1, snake.shieldMs / 3000);
    const ringR = headR * (1.58 + Math.sin(timeSec * 12) * 0.08);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(head.x, head.y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      head.x,
      head.y,
      ringR,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * shieldFrac
    );
    ctx.stroke();
  }

  ctx.restore();
}

export function SnakeBattleGame({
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
}: SnakeBattleGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<BgArenaCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 520,
    h: 334,
  });

  const cols = state.settings.gridCols;
  const rows = state.settings.gridRows;
  const virtualW = cols * VIRTUAL_CELL;
  const virtualH = rows * VIRTUAL_CELL;

  const frameRef = useRef<SnakeArenaFrame>(createInitialSnakeArenaFrame(cols, rows));
  const stateRef = useRef<SnakeBattleState>(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  // 2-slot direction queues for crisp zero-drop pro-Snake cornering
  const dirQueueRef = useRef<Record<SnakeSide, SnakeDirection[]>>({
    rose: [],
    cyan: [],
  });
  const particlesRef = useRef<ArenaParticle[]>([]);
  const popupsRef = useRef<CanvasPopup[]>([]);
  const countdownSecRef = useRef<number>(0.85);
  const tickAccumMsRef = useRef<number>(0);
  const roundReportedRef = useRef<boolean>(false);
  const shakeSecRef = useRef<number>(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const roundKeyRef = useRef<string>('');

  const [botDifficulty, setBotDifficulty] = useState<SnakeBotDifficulty>('normal');
  const botDifficultyRef = useRef<SnakeBotDifficulty>('normal');
  botDifficultyRef.current = botDifficulty;

  const [liveHud, setLiveHud] = useState<LiveHudStats>({
    roseScore: 0,
    cyanScore: 0,
    roseLength: 4,
    cyanLength: 4,
    roseShieldSec: 0,
    cyanShieldSec: 0,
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

  const rosePlayer = useMemo(
    () => getSnakeBattlePlayerBySide(state, 'rose') ?? state.players[0],
    [state]
  );
  const cyanPlayer = useMemo(
    () => getSnakeBattlePlayerBySide(state, 'cyan') ?? state.players[1],
    [state]
  );
  const myPlayer = useMemo(
    () => getSnakeBattlePlayer(state, myPlayerId) ?? state.players[0],
    [state, myPlayerId]
  );
  const opponent = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1],
    [state.players, myPlayer?.id]
  );

  const mySide: SnakeSide = myPlayer?.side ?? 'rose';
  const oppSide: SnakeSide = mySide === 'rose' ? 'cyan' : 'rose';
  const isHost = snapshot.hostId === myPlayerId || mode === 'local';
  const opponentIsBot = Boolean(opponent?.isBot);
  const isLocalTwoHuman = mode === 'local' && !rosePlayer?.isBot && !cyanPlayer?.isBot;

  const flagsRef = useRef({
    mySide,
    oppSide,
    roseIsBot: Boolean(rosePlayer?.isBot),
    cyanIsBot: Boolean(cyanPlayer?.isBot),
    isLocalTwoHuman,
    isHost,
    roseId: rosePlayer?.id ?? 'p1',
    cyanId: cyanPlayer?.id ?? 'p2',
    myId: myPlayer?.id ?? myPlayerId,
  });
  flagsRef.current = {
    mySide,
    oppSide,
    roseIsBot: Boolean(rosePlayer?.isBot),
    cyanIsBot: Boolean(cyanPlayer?.isBot),
    isLocalTwoHuman,
    isHost,
    roseId: rosePlayer?.id ?? 'p1',
    cyanId: cyanPlayer?.id ?? 'p2',
    myId: myPlayer?.id ?? myPlayerId,
  };

  const syncHudFromFrame = useCallback((f: SnakeArenaFrame) => {
    setLiveHud({
      roseScore: f.snakes.rose.score,
      cyanScore: f.snakes.cyan.score,
      roseLength: f.snakes.rose.segments.length,
      cyanLength: f.snakes.cyan.segments.length,
      roseShieldSec: Math.ceil(f.snakes.rose.shieldMs / 100) / 10,
      cyanShieldSec: Math.ceil(f.snakes.cyan.shieldMs / 100) / 10,
    });
  }, []);

  // Reset arena cleanly on new round or rematch
  const roundKey = `${state.roundNumber}-${state.phase}-${state.players.map((p) => p.wins).join(':')}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      const fresh = createInitialSnakeArenaFrame(cols, rows);
      frameRef.current = fresh;
      dirQueueRef.current = { rose: [], cyan: [] };
      particlesRef.current = [];
      popupsRef.current = [];
      countdownSecRef.current = 0.85;
      tickAccumMsRef.current = 0;
      roundReportedRef.current = false;
      shakeSecRef.current = 0;
      syncHudFromFrame(fresh);
      roundKeyRef.current = roundKey;
    } else if (state.phase !== 'playing') {
      roundKeyRef.current = roundKey;
    }
  }, [roundKey, state.phase, cols, rows, syncHudFromFrame]);

  // Fit 28:18 arena maximally inside `<main>` stage without overflow on 667x375 / 844x390 / 1440x900
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = cols / rows;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(120, Math.floor(rect.width - 4));
      const availH = Math.max(100, Math.floor(rect.height - 4));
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
  }, [cols, rows]);

  // Queue a direction cleanly into a side's 2-slot buffer
  const enqueueDirection = useCallback((side: SnakeSide, dir: SnakeDirection) => {
    if (stateRef.current.phase !== 'playing') return;
    const q = dirQueueRef.current[side];
    const lastPlanned = q.length > 0 ? q[q.length - 1] : frameRef.current.snakes[side].dir;
    if (dir === lastPlanned || isOppositeSnakeDirection(lastPlanned, dir)) return;
    if (q.length < 2) {
      q.push(dir);
    } else {
      q[1] = dir;
    }
  }, []);

  // Keyboard support (Escape closes modals/drawers; WASD + Arrows for single player; WASD=Rose & Arrows=Cyan in local 2-human!)
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRules) {
          e.preventDefault();
          setShowRules(false);
          return;
        }
        if (showDrawer) {
          e.preventDefault();
          setShowDrawer(false);
          return;
        }
      }
      if (showRules || showDrawer) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (stateRef.current.phase !== 'playing') return;

      const f = flagsRef.current;
      const wasdTarget: SnakeSide = f.isLocalTwoHuman ? 'rose' : f.mySide;
      const arrowTarget: SnakeSide = f.isLocalTwoHuman ? 'cyan' : f.mySide;

      switch (e.code) {
        case 'KeyW':
          e.preventDefault();
          enqueueDirection(wasdTarget, 'up');
          break;
        case 'KeyS':
          e.preventDefault();
          enqueueDirection(wasdTarget, 'down');
          break;
        case 'KeyA':
          e.preventDefault();
          enqueueDirection(wasdTarget, 'left');
          break;
        case 'KeyD':
          e.preventDefault();
          enqueueDirection(wasdTarget, 'right');
          break;
        case 'ArrowUp':
          e.preventDefault();
          enqueueDirection(arrowTarget, 'up');
          break;
        case 'ArrowDown':
          e.preventDefault();
          enqueueDirection(arrowTarget, 'down');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          enqueueDirection(arrowTarget, 'left');
          break;
        case 'ArrowRight':
          e.preventDefault();
          enqueueDirection(arrowTarget, 'right');
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enqueueDirection, showRules, showDrawer]);

  // Victory confetti on match win
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId === myPlayer?.id) {
      soundManager.playWin();
      confetti({
        particleCount: 85,
        spread: 72,
        origin: { y: 0.6 },
        colors: ['#FB7185', '#22D3EE', '#FACC15', '#C084FC', '#34D399'],
      });
    } else if (state.phase === 'round_over' && state.roundWinnerId === myPlayer?.id) {
      soundManager.playBigHit();
    }
  }, [state.phase, state.winnerId, state.roundWinnerId, myPlayer?.id]);

  // Unread chat counter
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

  // Unified 60fps simulation + interpolated Canvas 2D render loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const spawnBurst = (gx: number, gy: number, color: string, count: number) => {
      const cx = (gx + 0.5) * VIRTUAL_CELL;
      const cy = (gy + 0.5) * VIRTUAL_CELL;
      for (let i = 0; i < count; i++) {
        if (particlesRef.current.length >= 36) break;
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 75 + Math.random() * 145;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 3 + Math.random() * 3.5,
          color,
          life: 0.35 + Math.random() * 0.22,
          maxLife: 0.55,
        });
      }
    };

    const spawnPopup = (gx: number, gy: number, text: string, color: string) => {
      popupsRef.current.push({
        x: (gx + 0.5) * VIRTUAL_CELL,
        y: Math.max(24, gy * VIRTUAL_CELL),
        text,
        color,
        life: 0.72,
        maxLife: 0.72,
      });
    };

    const render = (nowSec: number, interp: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const frame = frameRef.current;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || virtualW));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || virtualH));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(1, Math.min(Math.floor(virtualW * maxDpr), Math.floor(cssW * maxDpr)));
      const targetH = Math.max(1, Math.min(Math.floor(virtualH * maxDpr), Math.floor(cssH * maxDpr)));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        bgCacheRef.current = null;
      }

      if (
        !bgCacheRef.current ||
        bgCacheRef.current.width !== targetW ||
        bgCacheRef.current.height !== targetH ||
        bgCacheRef.current.cols !== frame.cols ||
        bgCacheRef.current.rows !== frame.rows
      ) {
        bgCacheRef.current = {
          canvas: buildStaticArenaCanvas(targetW, targetH, frame.cols, frame.rows),
          width: targetW,
          height: targetH,
          cols: frame.cols,
          rows: frame.rows,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit pre-rendered static arena background
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / virtualW;
      const scaleY = targetH / virtualH;
      let shakeX = 0;
      let shakeY = 0;
      if (shakeSecRef.current > 0) {
        const amp = Math.min(6, shakeSecRef.current * 24);
        shakeX = (Math.random() * 2 - 1) * amp;
        shakeY = (Math.random() * 2 - 1) * amp;
      }
      ctx.setTransform(scaleX, 0, 0, scaleY, shakeX * scaleX, shakeY * scaleY);

      // 1. Foods (`🍓` strawberries & `⭐` golden stars)
      for (const food of frame.foods as SnakeFoodItem[]) {
        const fx = (food.x + 0.5) * VIRTUAL_CELL;
        const fy = (food.y + 0.5) * VIRTUAL_CELL;
        if (food.kind === 'strawberry') {
          drawStrawberryFood(ctx, fx, fy, VIRTUAL_CELL, nowSec);
        } else {
          drawGoldenStarFood(ctx, fx, fy, VIRTUAL_CELL, nowSec);
        }
      }

      // 2. Interpolated Neon Snakes (draw alive snake on top!)
      if (frame.snakes.rose.alive && !frame.snakes.cyan.alive) {
        drawInterpolatedSnake(ctx, frame.snakes.cyan, VIRTUAL_CELL, interp, nowSec);
        drawInterpolatedSnake(ctx, frame.snakes.rose, VIRTUAL_CELL, interp, nowSec);
      } else {
        drawInterpolatedSnake(ctx, frame.snakes.rose, VIRTUAL_CELL, interp, nowSec);
        drawInterpolatedSnake(ctx, frame.snakes.cyan, VIRTUAL_CELL, interp, nowSec);
      }

      // 3. Burst particles
      for (const p of particlesRef.current) {
        const ratio = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = ratio;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + ratio * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Floating score/shield popups
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '800 16px system-ui, -apple-system, sans-serif';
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

      // 5. Crisp brief opening readiness badge (0.85s grace)
      if (stateRef.current.phase === 'playing' && countdownSecRef.current > 0) {
        const label = countdownSecRef.current > 0.35 ? 'SẴN SÀNG...' : 'XUẤT KÍCH!';
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(virtualW * 0.5 - 110, virtualH * 0.5 - 26, 220, 52);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)';
        ctx.lineWidth = 2;
        ctx.strokeRect(virtualW * 0.5 - 110, virtualH * 0.5 - 26, 220, 52);
        ctx.fillStyle = '#FEF08A';
        ctx.font = '900 22px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, virtualW * 0.5, virtualH * 0.5 + 1);
        ctx.restore();
      }
    };

    const tick = (nowMs: number) => {
      const dtMs = Math.min(50, Math.max(1, nowMs - lastTs));
      lastTs = nowMs;
      const dtSec = dtMs / 1000;

      // Update visual particles & popups
      if (shakeSecRef.current > 0) shakeSecRef.current = Math.max(0, shakeSecRef.current - dtSec);
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dtSec;
        if (p.life <= 0) particlesRef.current.splice(i, 1);
      }
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 34 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      const curFrame = frameRef.current;
      const combinedGrowth =
        curFrame.snakes.rose.segments.length + curFrame.snakes.cyan.segments.length - 8;
      const baseTickMs = botDifficultyRef.current === 'easy' ? 132 : 114;
      const tickMs = Math.max(86, baseTickMs - Math.floor(combinedGrowth * 1.3));

      if (stateRef.current.phase === 'playing' && !curFrame.roundOver) {
        if (countdownSecRef.current > 0) {
          countdownSecRef.current = Math.max(0, countdownSecRef.current - dtSec);
        } else {
          tickAccumMsRef.current += dtMs;
          while (tickAccumMsRef.current >= tickMs && !frameRef.current.roundOver) {
            tickAccumMsRef.current -= tickMs;
            const f = flagsRef.current;
            const snap = frameRef.current;
            const inputs: Partial<Record<SnakeSide, SnakeDirection>> = {};

            for (const side of ['rose', 'cyan'] as const) {
              const sideIsBot = side === 'rose' ? f.roseIsBot : f.cyanIsBot;
              // Online rival fallback: if another human isn't local, drive gentle AI preview or own input
              const isRemoteRival = !f.isLocalTwoHuman && side !== f.mySide && !sideIsBot;
              if (sideIsBot || isRemoteRival) {
                inputs[side] = chooseSnakeBotDirection(
                  snap,
                  side,
                  sideIsBot ? botDifficultyRef.current : 'normal'
                );
              } else {
                const queued = dirQueueRef.current[side].shift();
                if (queued) inputs[side] = queued;
              }
            }

            const nextFrame = stepSnakeArenaFrame(snap, inputs, tickMs);
            frameRef.current = nextFrame;

            // Process arena events for crisp SFX & particle bursts
            for (const ev of nextFrame.events) {
              if (ev.kind === 'eat_strawberry') {
                spawnBurst(ev.x, ev.y, '#FB7185', 8);
                spawnPopup(ev.x, ev.y, '+10', '#FDA4AF');
                if (ev.side === f.mySide) soundManager.playCoin();
              } else if (ev.kind === 'eat_star') {
                spawnBurst(ev.x, ev.y, '#FACC15', 14);
                spawnPopup(ev.x, ev.y, '+25 ⭐ KHIÊN!', '#FEF08A');
                soundManager.playCorrect();
              } else if (ev.kind === 'shield_save') {
                spawnBurst(ev.x, ev.y, '#FEF08A', 10);
                spawnPopup(ev.x, ev.y, '⭐ KHIÊN CỨU!', '#FDE047');
                soundManager.playStone();
              } else if (ev.kind === 'ko') {
                spawnBurst(ev.x, ev.y, SNAKE_PALETTES[ev.side].core, 16);
                shakeSecRef.current = 0.24;
                soundManager.playAlert();
              }
            }

            syncHudFromFrame(nextFrame);

            // Report round win to server state machine cleanly (once!)
            if (nextFrame.roundOver && !roundReportedRef.current && f.isHost) {
              roundReportedRef.current = true;
              const winnerId =
                nextFrame.winnerSide === 'rose'
                  ? f.roseId
                  : nextFrame.winnerSide === 'cyan'
                    ? f.cyanId
                    : null;
              void onActionRef.current({
                type: 'REPORT_ROUND_WIN',
                playerId: f.myId,
                winnerId,
                roseScore: nextFrame.snakes.rose.score,
                cyanScore: nextFrame.snakes.cyan.score,
                roseLength: nextFrame.snakes.rose.segments.length,
                cyanLength: nextFrame.snakes.cyan.segments.length,
                reason: nextFrame.winReason ?? undefined,
              });
            }
          }
        }
      }

      const interp =
        stateRef.current.phase === 'playing' &&
        countdownSecRef.current <= 0 &&
        !frameRef.current.roundOver
          ? Math.min(1, tickAccumMsRef.current / tickMs)
          : 1;

      render(nowMs / 1000, interp);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [virtualW, virtualH, syncHudFromFrame]);

  // Canvas Touch Swipe Steering
  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const start = swipeStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;

    const dir: SnakeDirection =
      Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    enqueueDirection(mySide, dir);
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleCanvasPointerUp = () => {
    swipeStartRef.current = null;
  };

  const handleCopyInvite = async () => {
    try {
      const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => {
        copiedTimerRef.current = null;
        setCopiedInvite(false);
      }, 1800);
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

  const roseAvatar = getAvatarById(rosePlayer?.avatarId ?? 'bear');
  const cyanAvatar = getAvatarById(cyanPlayer?.avatarId ?? 'cat');
  const winnerPlayer = state.winnerId ? getSnakeBattlePlayer(state, state.winnerId) : null;
  const roundWinner = state.roundWinnerId ? getSnakeBattlePlayer(state, state.roundWinnerId) : null;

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
            🐍 Rắn Neon #{snapshot.roomCode}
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
            {roseAvatar.emoji} {rosePlayer?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 tabular-nums leading-none">
            {rosePlayer?.wins ?? 0}
          </span>
          <span className="text-slate-400">–</span>
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/25 text-cyan-200 tabular-nums leading-none">
            {cyanPlayer?.wins ?? 0}
          </span>
          <span className="text-cyan-300 truncate max-w-[66px] sm:max-w-[96px]">
            {cyanAvatar.emoji} {cyanPlayer?.name}
          </span>
          <span className="hidden md:inline text-[10px] text-amber-300/90 pl-1 border-l border-white/15">
            Chạm {state.settings.targetWins} · Ván #{state.roundNumber}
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
            aria-expanded={showDrawer}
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
            title="Luật chơi Rắn Neon"
            aria-label="Luật chơi Rắn Neon"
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
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            className="hidden sm:flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      {/* Main zero-scroll landscape arena + right D-Pad panel */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* CENTER / LEFT 60FPS NEON SNAKE ARENA */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className="relative rounded-xl overflow-hidden border border-cyan-400/35 bg-[#070B1A] shadow-2xl"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className="block w-full h-full touch-none cursor-crosshair"
              aria-label="Đấu trường Rắn Neon 60fps"
            />

            {/* Floating Emoji Reactions Overlay */}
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

        {/* RIGHT ERGONOMIC HUD + ARCADE D-PAD */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[172px] sm:w-[208px] lg:w-[244px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Compact Dual Snake Stats Cards */}
          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            <div className="rounded-xl bg-slate-900/85 border border-rose-400/40 px-2 py-1.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold text-rose-300">
                <span className="truncate">{rosePlayer?.name}</span>
                {liveHud.roseShieldSec > 0 && (
                  <span className="text-amber-300 shrink-0">⭐{liveHud.roseShieldSec.toFixed(1)}s</span>
                )}
              </div>
              <div className="flex items-baseline justify-between mt-0.5">
                <span className="text-xs sm:text-sm font-black text-white tabular-nums">
                  {liveHud.roseScore}đ
                </span>
                <span className="text-[10px] font-bold text-rose-200 tabular-nums">
                  Dài {liveHud.roseLength}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-slate-900/85 border border-cyan-400/40 px-2 py-1.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold text-cyan-300">
                <span className="truncate">{cyanPlayer?.name}</span>
                {liveHud.cyanShieldSec > 0 && (
                  <span className="text-amber-300 shrink-0">⭐{liveHud.cyanShieldSec.toFixed(1)}s</span>
                )}
              </div>
              <div className="flex items-baseline justify-between mt-0.5">
                <span className="text-xs sm:text-sm font-black text-white tabular-nums">
                  {liveHud.cyanScore}đ
                </span>
                <span className="text-[10px] font-bold text-cyan-200 tabular-nums">
                  Dài {liveHud.cyanLength}
                </span>
              </div>
            </div>
          </div>

          {/* Bot Difficulty Toggle OR Local 2P Key Hint */}
          {opponentIsBot ? (
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900/85 border border-white/15 p-1 shrink-0">
              {(['easy', 'normal', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setBotDifficulty(diff)}
                  aria-label={`Chọn độ khó Bot ${DIFFICULTY_LABELS[diff]}`}
                  aria-pressed={botDifficulty === diff}
                  className={`rounded-lg py-1 text-[10px] font-extrabold transition-colors ${
                    botDifficulty === diff
                      ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          ) : isLocalTwoHuman ? (
            <div className="rounded-xl bg-slate-900/85 border border-white/15 px-2 py-1 text-[10px] text-center font-bold text-slate-200 shrink-0">
              <span className="text-rose-300">WASD</span> (Hồng) ·{' '}
              <span className="text-cyan-300">←↑↓→</span> (Xanh)
            </div>
          ) : null}

          {/* Big Zero-Latency Arcade Cross D-Pad */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center">
            <div className="grid grid-cols-3 gap-1.5 w-full max-w-[186px]">
              <div />
              <button
                type="button"
                aria-label="Đi lên"
                onPointerDown={(e) => {
                  e.preventDefault();
                  enqueueDirection(mySide, 'up');
                }}
                className="touch-none select-none h-11 sm:h-12 rounded-xl bg-slate-800/90 hover:bg-cyan-500/35 active:scale-90 border border-cyan-300/45 flex items-center justify-center text-lg font-black text-white transition-transform"
              >
                ▲
              </button>
              <div />

              <button
                type="button"
                aria-label="Sang trái"
                onPointerDown={(e) => {
                  e.preventDefault();
                  enqueueDirection(mySide, 'left');
                }}
                className="touch-none select-none h-11 sm:h-12 rounded-xl bg-slate-800/90 hover:bg-cyan-500/35 active:scale-90 border border-cyan-300/45 flex items-center justify-center text-lg font-black text-white transition-transform"
              >
                ◀
              </button>
              <div className="h-11 sm:h-12 rounded-xl bg-slate-950/85 border border-white/10 flex flex-col items-center justify-center text-center leading-tight">
                <span className="text-base">🐍</span>
                <span className="text-[8px] font-bold text-slate-400">Vuốt/Phím</span>
              </div>
              <button
                type="button"
                aria-label="Sang phải"
                onPointerDown={(e) => {
                  e.preventDefault();
                  enqueueDirection(mySide, 'right');
                }}
                className="touch-none select-none h-11 sm:h-12 rounded-xl bg-slate-800/90 hover:bg-cyan-500/35 active:scale-90 border border-cyan-300/45 flex items-center justify-center text-lg font-black text-white transition-transform"
              >
                ▶
              </button>

              <div />
              <button
                type="button"
                aria-label="Đi xuống"
                onPointerDown={(e) => {
                  e.preventDefault();
                  enqueueDirection(mySide, 'down');
                }}
                className="touch-none select-none h-11 sm:h-12 rounded-xl bg-slate-800/90 hover:bg-cyan-500/35 active:scale-90 border border-cyan-300/45 flex items-center justify-center text-lg font-black text-white transition-transform"
              >
                ▼
              </button>
              <div />
            </div>
          </div>

          {/* Legend + Quick Reactions Footer */}
          <div className="flex flex-col gap-1 shrink-0">
            <div className="flex items-center justify-between rounded-lg bg-slate-950/75 border border-white/10 px-2 py-1 text-[9px] sm:text-[10px] font-bold text-slate-300">
              <span>🍓 +10đ · Dài</span>
              <span>⭐ +25đ · Khiên 3s</span>
            </div>
            <div className="rounded-xl bg-slate-900/80 border border-white/10 p-1 grid grid-cols-4 gap-1">
              {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="h-6 sm:h-7 rounded-md hover:bg-white/15 active:scale-90 text-xs sm:text-sm flex items-center justify-center transition-transform"
                  title={`Thả cảm xúc ${emoji}`}
                  aria-label={`Thả cảm xúc ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ROUND OVER OVERLAY (centered, clear of bottom-right Dare Wheel) */}
        {state.phase === 'round_over' && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Kết quả ván ${state.roundNumber} Rắn Neon`}
            className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-3"
          >
            <div className="w-full max-w-[330px] rounded-2xl bg-slate-900 border border-cyan-400/45 p-4 text-center shadow-2xl">
              <div className="text-2xl mb-1">{roundWinner ? '✨' : '⚡'}</div>
              <h2 className="text-base sm:text-lg font-black text-cyan-200">
                {roundWinner
                  ? `${roundWinner.name} thắng Ván #${state.roundNumber}!`
                  : `Hòa Ván #${state.roundNumber}!`}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>

              <div className="my-3 flex items-center justify-center gap-3 rounded-xl bg-slate-950/85 border border-white/10 py-2 px-3">
                <div className="text-center">
                  <div className="text-[10px] text-rose-300 font-bold">{rosePlayer?.name}</div>
                  <div className="text-xl font-black text-white tabular-nums">
                    {rosePlayer?.wins ?? 0}
                  </div>
                </div>
                <span className="text-slate-500 font-black">–</span>
                <div className="text-center">
                  <div className="text-[10px] text-cyan-300 font-bold">{cyanPlayer?.name}</div>
                  <div className="text-xl font-black text-white tabular-nums">
                    {cyanPlayer?.wins ?? 0}
                  </div>
                </div>
              </div>

              <button
                type="button"
                aria-label="Chơi ván Rắn Neon tiếp theo"
                onClick={() =>
                  void onAction({ type: 'NEXT_ROUND', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                Ván Tiếp Theo
              </button>
            </div>
          </div>
        )}

        {/* GAME OVER OVERLAY (centered, clear of bottom-right Dare Wheel) */}
        {state.phase === 'game_over' && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kết quả chung cuộc Rắn Neon Đối Kháng"
            className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3"
          >
            <div className="w-full max-w-[350px] rounded-2xl bg-slate-900 border border-amber-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Vô Địch Rắn Neon!'
                  : `${winnerPlayer?.name ?? 'Đối thủ'} Chiến Thắng!`}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>

              <div className="my-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-950/85 border border-rose-400/30 p-2">
                  <div className="font-bold text-rose-300 truncate">{rosePlayer?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {rosePlayer?.wins ?? 0} thắng
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {rosePlayer?.score ?? 0}đ · Dài {rosePlayer?.length ?? 4}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-cyan-400/30 p-2">
                  <div className="font-bold text-cyan-300 truncate">{cyanPlayer?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {cyanPlayer?.wins ?? 0} thắng
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {cyanPlayer?.score ?? 0}đ · Dài {cyanPlayer?.length ?? 4}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Đấu lại Rắn Neon"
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
                    aria-label="Quay về sảnh phòng"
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
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Rắn Neon Đối Kháng 60fps"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-cyan-400/35 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-cyan-200">
                🐍 Luật Chơi Rắn Neon Đối Kháng 60fps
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
                <strong className="text-rose-300">1. Mục tiêu BO3:</strong> Cắt đầu, ép đối thủ đâm
                tường neon hoặc thân rắn. Ai thắng trước{' '}
                <strong>{state.settings.targetWins} ván</strong> sẽ vô địch!
              </li>
              <li>
                <strong className="text-amber-300">2. Vật phẩm Đấu Trường:</strong> Ăn{' '}
                <strong>🍓 Dâu Tây</strong> (+10đ, +1 đốt dài) và tranh{' '}
                <strong>⭐ Sao Vàng</strong> (+25đ + <strong>Khiên 3 giây</strong> giúp xuyên tường
                &amp; xuyên thân an toàn!).
              </li>
              <li>
                <strong className="text-cyan-300">3. Va trực diện:</strong> Khi hai đầu rắn chạm
                nhau cùng lúc, rắn đang có Khiên ⭐ (hoặc rắn <strong>dài hơn</strong>) sẽ thắng!
              </li>
              <li>
                <strong className="text-violet-300">4. Điều khiển:</strong> Vuốt trực tiếp trên sàn
                đấu, bấm cụm phím <strong>▲ ◀ ▶ ▼</strong> bên phải, hoặc dùng{' '}
                <strong>WASD / Phím Mũi Tên</strong>!
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* CHAT & LOGS SLIDE-OVER DRAWER */}
      {showDrawer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bảng trò chuyện và nhật ký Rắn Neon"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/70"
          onClick={() => setShowDrawer(false)}
        >
          <div
            className="w-full max-w-xs h-full bg-slate-900 border-l border-white/15 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10">
              <div role="tablist" aria-label="Chuyển đổi trò chuyện và nhật ký" className="flex gap-1.5">
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'chat'}
                  aria-label="Tab trò chuyện"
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
                  role="tab"
                  aria-selected={drawerTab === 'logs'}
                  aria-label="Tab nhật ký"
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
                      Chưa có tin nhắn nào. Cổ vũ người thương nhé!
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
                    aria-label="Nhập tin nhắn trò chuyện"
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
