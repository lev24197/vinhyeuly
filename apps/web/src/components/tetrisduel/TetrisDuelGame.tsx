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
  TETRIS_COLS,
  TETRIS_ROWS,
  TETROMINO_COLORS,
  TETROMINO_SHAPES,
  TETROMINO_TYPE_TO_CELL,
  addHeartGarbageRows,
  canPlacePiece,
  chooseBestTetrisPlacement,
  clearCompletedRows,
  computeGarbageToSend,
  computeGhostRow,
  createEmptyTetrisBoard,
  generateSevenBag,
  getTetrisDuelPlayer,
  lockPieceOntoBoard,
  rotateMatrix,
  type TetrisBoard,
  type TetrisBotDifficulty,
  type TetrisCellValue,
  type TetrisDuelAction,
  type TetrisDuelState,
  type TetrominoType,
} from '../../../../../packages/shared/src/games/tetrisduel/index';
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

export interface TetrisDuelGameProps {
  snapshot: RoomSnapshot;
  state: TetrisDuelState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: TetrisDuelAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface ActivePiece {
  type: TetrominoType;
  rotation: number;
  shape: number[][];
  row: number;
  col: number;
}

interface FlashRow {
  row: number;
  alpha: number;
}

interface DropBeam {
  col: number;
  width: number;
  startRow: number;
  endRow: number;
  color: string;
  alpha: number;
}

interface GemParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface LocalTetrisSim {
  board: TetrisBoard;
  queue: TetrominoType[];
  active: ActivePiece | null;
  hold: TetrominoType | null;
  canHold: boolean;
  score: number;
  lines: number;
  combo: number;
  queuedGarbage: number;
  consumedTotalGarbage: number;
  fallTimerMs: number;
  lockTimerMs: number;
  lockMoves: number;
  softDrop: boolean;
  toppedOut: boolean;
  topOutReported: boolean;
  shakeTime: number;
  flashRows: FlashRow[];
  dropBeams: DropBeam[];
  particles: GemParticle[];
  // Bot-only autopilot target
  botTargetRotation: number;
  botTargetCol: number;
  botStepTimerMs: number;
  botPlanReady: boolean;
}

interface BgCanvasCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  accent: string;
}

interface HudSnapshot {
  myHold: TetrominoType | null;
  myNext: TetrominoType[];
  myScore: number;
  myLines: number;
  myLevel: number;
  myCombo: number;
  myQueuedGarbage: number;
  oppScore: number;
  oppLines: number;
  oppQueuedGarbage: number;
  calloutText: string | null;
  calloutTone: 'cyan' | 'gold' | 'rose';
}

const MY_CELL = 28;
const MY_VIRTUAL_W = TETRIS_COLS * MY_CELL;
const MY_VIRTUAL_H = TETRIS_ROWS * MY_CELL;

const OPP_CELL = 20;
const OPP_VIRTUAL_W = TETRIS_COLS * OPP_CELL;
const OPP_VIRTUAL_H = TETRIS_ROWS * OPP_CELL;

const LOCK_DELAY_MS = 420;
const MAX_LOCK_MOVES = 6;
const WALL_KICK_OFFSETS: readonly [number, number][] = [
  [0, 0],
  [0, -1],
  [0, 1],
  [0, -2],
  [0, 2],
  [-1, 0],
];

const DIFFICULTY_LABELS: Record<TetrisBotDifficulty, string> = {
  easy: 'Bot Dễ',
  normal: 'Bot Vừa',
  hard: 'Bot Khó',
};

const BOT_STEP_INTERVAL_MS: Record<TetrisBotDifficulty, number> = {
  easy: 235,
  normal: 125,
  hard: 66,
};

function refillBagQueue(queue: TetrominoType[]): void {
  while (queue.length < 10) {
    queue.push(...generateSevenBag());
  }
}

function createSpawnPiece(type: TetrominoType): ActivePiece {
  const shape = TETROMINO_SHAPES[type].map((r) => [...r]);
  const col = Math.floor((TETRIS_COLS - shape[0].length) / 2);
  const row = type === 'I' ? -1 : 0;
  return { type, rotation: 0, shape, row, col };
}

function createFreshSim(): LocalTetrisSim {
  const queue: TetrominoType[] = [];
  refillBagQueue(queue);
  const firstType = queue.shift()!;
  refillBagQueue(queue);

  return {
    board: createEmptyTetrisBoard(),
    queue,
    active: createSpawnPiece(firstType),
    hold: null,
    canHold: true,
    score: 0,
    lines: 0,
    combo: 0,
    queuedGarbage: 0,
    consumedTotalGarbage: 0,
    fallTimerMs: 0,
    lockTimerMs: 0,
    lockMoves: 0,
    softDrop: false,
    toppedOut: false,
    topOutReported: false,
    shakeTime: 0,
    flashRows: [],
    dropBeams: [],
    particles: [],
    botTargetRotation: 0,
    botTargetCol: 3,
    botStepTimerMs: 0,
    botPlanReady: false,
  };
}

function getLevelFromLines(startLevel: number, lines: number): number {
  return Math.min(12, Math.max(1, startLevel + Math.floor(lines / 10)));
}

function getFallIntervalMs(level: number): number {
  return Math.max(110, 760 - (level - 1) * 58);
}

function drawHeartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.36);
  ctx.bezierCurveTo(
    cx - size * 0.7,
    cy - size * 0.08,
    cx - size * 0.48,
    cy - size * 0.66,
    cx,
    cy - size * 0.2
  );
  ctx.bezierCurveTo(
    cx + size * 0.48,
    cy - size * 0.66,
    cx + size * 0.7,
    cy - size * 0.08,
    cx,
    cy + size * 0.36
  );
  ctx.closePath();
}

function buildStaticGridCanvas(
  width: number,
  height: number,
  accent: string
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  // Deep midnight neon arena gradient
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#070B19');
  grad.addColorStop(0.55, '#0C1228');
  grad.addColorStop(1, '#111936');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const cellW = width / TETRIS_COLS;
  const cellH = height / TETRIS_ROWS;

  // Subtle vertical column alignment guides (alternating subtle tint)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
  for (let c = 0; c < TETRIS_COLS; c += 2) {
    ctx.fillRect(c * cellW, 0, cellW, height);
  }

  // Danger zone top 3 rows tint
  ctx.fillStyle = 'rgba(244, 63, 94, 0.08)';
  ctx.fillRect(0, 0, width, cellH * 3);

  // Crisp 1px grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = Math.max(1, width / 280);
  ctx.beginPath();
  for (let c = 1; c < TETRIS_COLS; c++) {
    const x = Math.round(c * cellW) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let r = 1; r < TETRIS_ROWS; r++) {
    const y = Math.round(r * cellH) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Dashed spawn ceiling warning line at row 2
  ctx.save();
  ctx.setLineDash([Math.max(4, cellW * 0.35), Math.max(3, cellW * 0.25)]);
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.38)';
  ctx.lineWidth = Math.max(1.2, width / 220);
  ctx.beginPath();
  ctx.moveTo(0, cellH * 2);
  ctx.lineTo(width, cellH * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle top/bottom accent edge gleam
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.28;
  ctx.fillRect(0, 0, width, Math.max(2, height * 0.006));
  ctx.fillRect(0, height - Math.max(2, height * 0.006), width, Math.max(2, height * 0.006));
  ctx.globalAlpha = 1;

  return off;
}

function drawGemBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  cell: TetrisCellValue,
  alpha = 1
): void {
  if (cell === 0) return;
  const palette = TETROMINO_COLORS[cell];
  const pad = Math.max(1, size * 0.055);
  const bx = x + pad;
  const by = y + pad;
  const bs = size - pad * 2;
  const bevel = Math.max(2, bs * 0.17);

  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;

  // Base saturated body
  ctx.fillStyle = palette.fill;
  ctx.fillRect(bx, by, bs, bs);

  // Top + left crystal highlight bevel
  ctx.fillStyle = palette.light;
  ctx.fillRect(bx, by, bs, bevel);
  ctx.fillRect(bx, by, bevel, bs);

  // Bottom + right deep facet bevel
  ctx.fillStyle = palette.dark;
  ctx.fillRect(bx, by + bs - bevel, bs, bevel);
  ctx.fillRect(bx + bs - bevel, by, bevel, bs);

  // Inner jewel center pane
  ctx.fillStyle = palette.fill;
  ctx.fillRect(bx + bevel, by + bevel, bs - bevel * 2, bs - bevel * 2);

  // Specular sparkle dot at upper-left
  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.fillRect(bx + bevel * 0.65, by + bevel * 0.65, Math.max(2, bs * 0.18), Math.max(2, bs * 0.14));

  // Heart emblem on Heart Garbage blocks (cell === 8)
  if (cell === 8) {
    ctx.fillStyle = '#FFE4E6';
    drawHeartPath(ctx, bx + bs * 0.5, by + bs * 0.54, bs * 0.52);
    ctx.fill();
  }

  ctx.restore();
}

function drawGhostBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  cell: TetrisCellValue
): void {
  if (cell === 0) return;
  const palette = TETROMINO_COLORS[cell];
  const pad = Math.max(1.5, size * 0.08);
  const bx = x + pad;
  const by = y + pad;
  const bs = size - pad * 2;

  ctx.save();
  ctx.fillStyle = palette.fill;
  ctx.globalAlpha = 0.15;
  ctx.fillRect(bx, by, bs, bs);

  ctx.globalAlpha = 0.72;
  ctx.strokeStyle = palette.light;
  ctx.lineWidth = Math.max(1.4, size * 0.065);
  ctx.strokeRect(bx + 0.5, by + 0.5, bs - 1, bs - 1);
  ctx.restore();
}

function renderTetrisCanvas(
  canvas: HTMLCanvasElement,
  sim: LocalTetrisSim,
  virtualW: number,
  virtualH: number,
  cellSize: number,
  bgCacheRef: { current: BgCanvasCache | null },
  accent: string,
  dimmed: boolean
): void {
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
    bgCacheRef.current.accent !== accent
  ) {
    bgCacheRef.current = {
      canvas: buildStaticGridCanvas(targetW, targetH, accent),
      width: targetW,
      height: targetH,
      accent,
    };
  }

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  // 1:1 blit static cached grid background
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

  const scaleX = targetW / virtualW;
  const scaleY = targetH / virtualH;
  let shakeX = 0;
  let shakeY = 0;
  if (sim.shakeTime > 0) {
    const amp = Math.min(5, sim.shakeTime * 22);
    shakeX = (Math.random() * 2 - 1) * amp;
    shakeY = (Math.random() * 2 - 1) * amp;
  }
  ctx.setTransform(scaleX, 0, 0, scaleY, shakeX * scaleX, shakeY * scaleY);

  // Hard-drop neon beam trails
  for (const beam of sim.dropBeams) {
    const bx = beam.col * cellSize;
    const by = Math.max(0, beam.startRow) * cellSize;
    const bh = Math.max(cellSize, (beam.endRow - Math.max(0, beam.startRow) + 1) * cellSize);
    const beamGrad = ctx.createLinearGradient(0, by, 0, by + bh);
    beamGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    beamGrad.addColorStop(1, beam.color);
    ctx.save();
    ctx.globalAlpha = beam.alpha * 0.34;
    ctx.fillStyle = beamGrad;
    ctx.fillRect(bx, by, beam.width * cellSize, bh);
    ctx.restore();
  }

  // Locked blocks
  for (let r = 0; r < TETRIS_ROWS; r++) {
    const rowArr = sim.board[r];
    for (let c = 0; c < TETRIS_COLS; c++) {
      const val = rowArr[c];
      if (val !== 0) {
        drawGemBlock(ctx, c * cellSize, r * cellSize, cellSize, val, dimmed ? 0.65 : 1);
      }
    }
  }

  // Ghost preview + Active falling piece
  if (sim.active && !sim.toppedOut) {
    const { shape, row, col, type } = sim.active;
    const cellVal = TETROMINO_TYPE_TO_CELL[type];
    const ghostRow = computeGhostRow(sim.board, shape, row, col);

    if (ghostRow > row) {
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          const gr = ghostRow + r;
          const gc = col + c;
          if (gr >= 0 && gr < TETRIS_ROWS && gc >= 0 && gc < TETRIS_COLS) {
            drawGhostBlock(ctx, gc * cellSize, gr * cellSize, cellSize, cellVal);
          }
        }
      }
    }

    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const br = row + r;
        const bc = col + c;
        if (br >= 0 && br < TETRIS_ROWS && bc >= 0 && bc < TETRIS_COLS) {
          drawGemBlock(ctx, bc * cellSize, br * cellSize, cellSize, cellVal);
        }
      }
    }
  }

  // Line-clear flash bars
  for (const flash of sim.flashRows) {
    ctx.save();
    ctx.globalAlpha = flash.alpha * 0.85;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, flash.row * cellSize, virtualW, cellSize);
    ctx.globalAlpha = flash.alpha * 0.5;
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, flash.row * cellSize + cellSize * 0.18, virtualW, cellSize * 0.64);
    ctx.restore();
  }

  // Lightweight pooled gem spark particles
  for (const p of sim.particles) {
    const ratio = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = ratio;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    ctx.restore();
  }

  // Top-out dramatic rose curtain
  if (sim.toppedOut) {
    ctx.fillStyle = 'rgba(159, 18, 57, 0.36)';
    ctx.fillRect(0, 0, virtualW, virtualH);
  }
}

function MiniTetrominoPreview({
  type,
  size = 'md',
}: {
  type: TetrominoType | null;
  size?: 'sm' | 'md';
}) {
  if (!type) {
    return (
      <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500 font-semibold">
        Trống
      </div>
    );
  }

  const shape = TETROMINO_SHAPES[type];
  const cellVal = TETROMINO_TYPE_TO_CELL[type];
  const palette = TETROMINO_COLORS[cellVal];

  // Trim empty border rows/cols so every piece centers cleanly
  let minR = shape.length;
  let maxR = -1;
  let minC = shape[0].length;
  let maxC = -1;
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c]) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;
  const px = size === 'sm' ? 9 : 13;

  return (
    <div
      className="grid gap-[1.5px]"
      style={{
        gridTemplateColumns: `repeat(${cols}, ${px}px)`,
        gridTemplateRows: `repeat(${rows}, ${px}px)`,
      }}
    >
      {Array.from({ length: rows }).map((_, rIdx) =>
        Array.from({ length: cols }).map((__, cIdx) => {
          const filled = shape[minR + rIdx][minC + cIdx] === 1;
          return (
            <div
              key={`${rIdx}-${cIdx}`}
              className="rounded-[2.5px]"
              style={
                filled
                  ? {
                      backgroundColor: palette.fill,
                      borderTop: `2px solid ${palette.light}`,
                      borderLeft: `2px solid ${palette.light}`,
                      borderBottom: `2px solid ${palette.dark}`,
                      borderRight: `2px solid ${palette.dark}`,
                    }
                  : undefined
              }
            />
          );
        })
      )}
    </div>
  );
}

export function TetrisDuelGame({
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
}: TetrisDuelGameProps) {
  const myCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const oppCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const myBgCacheRef = useRef<BgCanvasCache | null>(null);
  const oppBgCacheRef = useRef<BgCanvasCache | null>(null);

  const mySimRef = useRef<LocalTetrisSim>(createFreshSim());
  const oppSimRef = useRef<LocalTetrisSim>(createFreshSim());
  const stateRef = useRef<TetrisDuelState>(state);
  stateRef.current = state;

  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [botDifficulty, setBotDifficulty] = useState<TetrisBotDifficulty>('normal');
  const botDifficultyRef = useRef<TetrisBotDifficulty>('normal');
  botDifficultyRef.current = botDifficulty;

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    myHold: null,
    myNext: mySimRef.current.queue.slice(0, 3),
    myScore: 0,
    myLines: 0,
    myLevel: state.settings.startLevel,
    myCombo: 0,
    myQueuedGarbage: 0,
    oppScore: 0,
    oppLines: 0,
    oppQueuedGarbage: 0,
    calloutText: null,
    calloutTone: 'cyan',
  }));

  const calloutTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const repeatTimerRef = useRef<number | null>(null);
  const repeatIntervalRef = useRef<number | null>(null);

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
  const roundKeyRef = useRef<string>('');
  const prevOppRemoteLinesRef = useRef<number>(0);

  const myPlayer = useMemo(
    () => getTetrisDuelPlayer(state, myPlayerId) ?? state.players[0],
    [state, myPlayerId]
  );
  const opponent = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1],
    [state.players, myPlayer?.id]
  );

  const isHost = snapshot.hostId === myPlayerId || mode === 'local';
  const opponentIsBot = Boolean(opponent?.isBot);
  const shouldDriveBot = opponentIsBot && isHost;

  const myPlayerRef = useRef(myPlayer);
  myPlayerRef.current = myPlayer;
  const opponentRef = useRef(opponent);
  opponentRef.current = opponent;
  const shouldDriveBotRef = useRef(shouldDriveBot);
  shouldDriveBotRef.current = shouldDriveBot;

  const showCallout = useCallback((text: string, tone: 'cyan' | 'gold' | 'rose' = 'cyan') => {
    setHud((prev) => ({ ...prev, calloutText: text, calloutTone: tone }));
    if (calloutTimerRef.current !== null) {
      window.clearTimeout(calloutTimerRef.current);
    }
    calloutTimerRef.current = window.setTimeout(() => {
      setHud((prev) => ({ ...prev, calloutText: null }));
    }, 1500);
  }, []);

  const syncHudNow = useCallback(() => {
    const mySim = mySimRef.current;
    const oppSim = oppSimRef.current;
    const curState = stateRef.current;
    const oppP = opponentRef.current;
    setHud((prev) => ({
      ...prev,
      myHold: mySim.hold,
      myNext: mySim.queue.slice(0, 3),
      myScore: mySim.score,
      myLines: mySim.lines,
      myLevel: getLevelFromLines(curState.settings.startLevel, mySim.lines),
      myCombo: mySim.combo,
      myQueuedGarbage: mySim.queuedGarbage,
      oppScore: oppP?.isBot ? oppSim.score : oppP?.score ?? 0,
      oppLines: oppP?.isBot ? oppSim.lines : oppP?.lines ?? 0,
      oppQueuedGarbage: oppP?.isBot ? oppSim.queuedGarbage : oppP?.pendingGarbage ?? 0,
    }));
  }, []);

  // Reset local simulation cleanly whenever a new round or rematch starts
  const roundKey = `${state.roundNumber}-${state.phase === 'playing' ? 'play' : state.phase}-${state.players.map((p) => p.wins).join(':')}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      const prevWasPlaying = roundKeyRef.current.includes('-play-');
      if (!prevWasPlaying || roundKeyRef.current === '') {
        mySimRef.current = createFreshSim();
        oppSimRef.current = createFreshSim();
        prevOppRemoteLinesRef.current = opponent?.lines ?? 0;
        syncHudNow();
      }
      roundKeyRef.current = roundKey;
    } else if (state.phase !== 'playing') {
      roundKeyRef.current = roundKey;
    }
  }, [roundKey, state.phase, opponent?.lines, syncHudNow]);

  // Absorb incoming Heart Garbage delta from server state into local simulations
  useEffect(() => {
    if (state.phase !== 'playing') return;

    if (myPlayer) {
      const mySim = mySimRef.current;
      if (myPlayer.totalGarbageReceived > mySim.consumedTotalGarbage) {
        const delta = myPlayer.totalGarbageReceived - mySim.consumedTotalGarbage;
        mySim.queuedGarbage = Math.min(14, mySim.queuedGarbage + delta);
        mySim.consumedTotalGarbage = myPlayer.totalGarbageReceived;
        soundManager.playAlert();
        showCallout(`💖 +${delta} hàng tim sắp lên!`, 'rose');
        syncHudNow();
      } else if (myPlayer.totalGarbageReceived < mySim.consumedTotalGarbage) {
        mySim.consumedTotalGarbage = myPlayer.totalGarbageReceived;
      }
    }

    if (opponent) {
      const oppSim = oppSimRef.current;
      if (opponent.isBot) {
        if (opponent.totalGarbageReceived > oppSim.consumedTotalGarbage) {
          const delta = opponent.totalGarbageReceived - oppSim.consumedTotalGarbage;
          oppSim.queuedGarbage = Math.min(14, oppSim.queuedGarbage + delta);
          oppSim.consumedTotalGarbage = opponent.totalGarbageReceived;
          syncHudNow();
        } else if (opponent.totalGarbageReceived < oppSim.consumedTotalGarbage) {
          oppSim.consumedTotalGarbage = opponent.totalGarbageReceived;
        }
      } else {
        // Remote human visualizer: pulse flash rows whenever remote opponent clears lines
        if (opponent.lines > prevOppRemoteLinesRef.current) {
          const cleared = Math.min(4, opponent.lines - prevOppRemoteLinesRef.current);
          prevOppRemoteLinesRef.current = opponent.lines;
          for (let i = 0; i < cleared; i++) {
            oppSim.flashRows.push({ row: TETRIS_ROWS - 1 - i, alpha: 1 });
          }
          oppSim.shakeTime = 0.14;
        }
        syncHudNow();
      }
    }
  }, [
    state.phase,
    myPlayer?.totalGarbageReceived,
    opponent?.totalGarbageReceived,
    opponent?.isBot,
    opponent?.lines,
    showCallout,
    syncHudNow,
  ]);

  // Victory confetti when game_over or round_over is won by me
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId === myPlayer?.id) {
      soundManager.playWin();
      confetti({
        particleCount: 85,
        spread: 72,
        origin: { y: 0.6 },
        colors: ['#22D3EE', '#F43F5E', '#FACC15', '#C084FC', '#34D399'],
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

  const spawnClearParticles = useCallback(
    (sim: LocalTetrisSim, rows: number[], cellSize: number, virtualW: number) => {
      const paletteHex = ['#22D3EE', '#FACC15', '#F43F5E', '#C084FC', '#34D399'];
      for (const r of rows) {
        const y = (r + 0.5) * cellSize;
        for (let i = 0; i < 6; i++) {
          if (sim.particles.length >= 28) break;
          sim.particles.push({
            x: Math.random() * virtualW,
            y,
            vx: (Math.random() - 0.5) * 190,
            vy: -45 - Math.random() * 140,
            size: 3 + Math.random() * 4,
            color: paletteHex[Math.floor(Math.random() * paletteHex.length)],
            life: 0.45 + Math.random() * 0.2,
            maxLife: 0.65,
          });
        }
      }
    },
    []
  );

  // Lock piece for either My board or Bot board
  const lockActivePiece = useCallback(
    (sim: LocalTetrisSim, isMyBoard: boolean) => {
      const active = sim.active;
      const curState = stateRef.current;
      if (!active || curState.phase !== 'playing' || sim.toppedOut) return;

      const cellVal = TETROMINO_TYPE_TO_CELL[active.type];
      const lockedBoard = lockPieceOntoBoard(
        sim.board,
        active.shape,
        active.row,
        active.col,
        cellVal
      );
      const { board: clearedBoard, clearedRows, clearedCount } = clearCompletedRows(lockedBoard);
      sim.board = clearedBoard;
      sim.canHold = true;
      sim.lockTimerMs = 0;
      sim.lockMoves = 0;
      sim.botPlanReady = false;

      const actorId = isMyBoard ? myPlayerRef.current?.id : opponentRef.current?.id;
      const level = getLevelFromLines(curState.settings.startLevel, sim.lines);

      if (clearedCount > 0) {
        sim.combo += 1;
        sim.lines += clearedCount;
        const basePts =
          clearedCount === 1 ? 100 : clearedCount === 2 ? 300 : clearedCount === 3 ? 500 : 800;
        const scoreDelta = basePts * level + Math.max(0, sim.combo - 1) * 50 * level;
        sim.score += scoreDelta;

        for (const r of clearedRows) {
          sim.flashRows.push({ row: r, alpha: 1 });
        }
        spawnClearParticles(
          sim,
          clearedRows,
          isMyBoard ? MY_CELL : OPP_CELL,
          isMyBoard ? MY_VIRTUAL_W : OPP_VIRTUAL_W
        );

        const rawGarbage = computeGarbageToSend(clearedCount, sim.combo);
        let canceled = 0;
        if (rawGarbage > 0 && sim.queuedGarbage > 0) {
          canceled = Math.min(sim.queuedGarbage, rawGarbage);
          sim.queuedGarbage -= canceled;
        }
        const netSent = Math.max(0, rawGarbage - canceled);

        if (isMyBoard) {
          if (clearedCount >= 4 || sim.combo >= 3) {
            soundManager.playBigHit();
          } else if (clearedCount >= 2) {
            soundManager.playCorrect();
          } else {
            soundManager.playCoin();
          }

          if (clearedCount >= 4) {
            showCallout(
              netSent > 0 ? `💥 TETRIS! Gửi +${netSent} 💖` : `💥 TETRIS! Chặn -${canceled} 💖`,
              'gold'
            );
            confetti({
              particleCount: 28,
              spread: 55,
              origin: { x: 0.42, y: 0.52 },
              colors: ['#22D3EE', '#FACC15', '#FB7185'],
            });
          } else if (canceled > 0 && netSent === 0) {
            showCallout(`🛡️ CHẶN -${canceled} hàng tim!`, 'cyan');
          } else if (netSent > 0) {
            const label =
              sim.combo >= 2
                ? `🔥 COMBO x${sim.combo}! +${netSent} 💖`
                : clearedCount === 3
                  ? `✨ TRIPLE! +${netSent} 💖`
                  : `💖 DOUBLE! +${netSent} 💖`;
            showCallout(label, 'gold');
          }
        }

        if (actorId) {
          void onActionRef.current({
            type: 'REPORT_LINES',
            playerId: actorId,
            linesCleared: clearedCount,
            combo: sim.combo,
            scoreDelta,
          });
        }
      } else {
        const hadCombo = sim.combo > 0;
        sim.combo = 0;
        let absorbed = 0;
        if (sim.queuedGarbage > 0) {
          absorbed = sim.queuedGarbage;
          const holeCol = Math.floor(Math.random() * TETRIS_COLS);
          const gRes = addHeartGarbageRows(sim.board, absorbed, holeCol);
          sim.board = gRes.board;
          sim.queuedGarbage = 0;
          sim.shakeTime = 0.2;
          if (isMyBoard) {
            soundManager.playAlert();
          }
          if (gRes.toppedOut) {
            sim.toppedOut = true;
            sim.active = null;
            if (!sim.topOutReported && actorId) {
              sim.topOutReported = true;
              void onActionRef.current({ type: 'PLAYER_TOPPED_OUT', playerId: actorId });
            }
            syncHudNow();
            return;
          }
        }

        if ((absorbed > 0 || hadCombo) && actorId) {
          void onActionRef.current({
            type: 'REPORT_LINES',
            playerId: actorId,
            linesCleared: 0,
          });
        }
      }

      // Spawn next piece from 7-bag
      refillBagQueue(sim.queue);
      const nextType = sim.queue.shift()!;
      refillBagQueue(sim.queue);
      const spawned = createSpawnPiece(nextType);

      if (!canPlacePiece(sim.board, spawned.shape, spawned.row, spawned.col)) {
        // Try spawning 1 row higher before confirming top-out
        if (canPlacePiece(sim.board, spawned.shape, spawned.row - 1, spawned.col)) {
          spawned.row -= 1;
          sim.active = spawned;
        } else {
          sim.active = null;
          sim.toppedOut = true;
          if (isMyBoard) soundManager.playAlert();
          if (!sim.topOutReported && actorId) {
            sim.topOutReported = true;
            void onActionRef.current({ type: 'PLAYER_TOPPED_OUT', playerId: actorId });
          }
        }
      } else {
        sim.active = spawned;
      }

      syncHudNow();
    },
    [showCallout, spawnClearParticles, syncHudNow]
  );

  // Player control primitives
  const moveHorizontal = useCallback((dir: -1 | 1) => {
    const sim = mySimRef.current;
    if (stateRef.current.phase !== 'playing' || !sim.active || sim.toppedOut) return;
    if (canPlacePiece(sim.board, sim.active.shape, sim.active.row, sim.active.col + dir)) {
      sim.active.col += dir;
      if (sim.lockTimerMs > 0 && sim.lockMoves < MAX_LOCK_MOVES) {
        sim.lockTimerMs = 0;
        sim.lockMoves += 1;
      }
    }
  }, []);

  const rotatePiece = useCallback(() => {
    const sim = mySimRef.current;
    if (stateRef.current.phase !== 'playing' || !sim.active || sim.toppedOut) return;
    if (sim.active.type === 'O') return;
    const rotated = rotateMatrix(sim.active.shape, 1);
    for (const [dr, dc] of WALL_KICK_OFFSETS) {
      if (canPlacePiece(sim.board, rotated, sim.active.row + dr, sim.active.col + dc)) {
        sim.active.shape = rotated;
        sim.active.row += dr;
        sim.active.col += dc;
        sim.active.rotation = (sim.active.rotation + 1) % 4;
        if (sim.lockTimerMs > 0 && sim.lockMoves < MAX_LOCK_MOVES) {
          sim.lockTimerMs = 0;
          sim.lockMoves += 1;
        }
        soundManager.playCardDeal();
        return;
      }
    }
  }, []);

  const hardDropPiece = useCallback(() => {
    const sim = mySimRef.current;
    if (stateRef.current.phase !== 'playing' || !sim.active || sim.toppedOut) return;
    const startRow = sim.active.row;
    const targetRow = computeGhostRow(sim.board, sim.active.shape, startRow, sim.active.col);
    const dropDist = Math.max(0, targetRow - startRow);

    // Find visual column bounds of piece for neon beam trail
    let minC = sim.active.shape[0].length;
    let maxC = -1;
    for (let r = 0; r < sim.active.shape.length; r++) {
      for (let c = 0; c < sim.active.shape[r].length; c++) {
        if (sim.active.shape[r][c]) {
          if (c < minC) minC = c;
          if (c > maxC) maxC = c;
        }
      }
    }
    if (dropDist >= 2 && maxC >= minC) {
      const palette = TETROMINO_COLORS[TETROMINO_TYPE_TO_CELL[sim.active.type]];
      sim.dropBeams.push({
        col: sim.active.col + minC,
        width: maxC - minC + 1,
        startRow,
        endRow: targetRow,
        color: palette.light,
        alpha: 1,
      });
    }

    sim.active.row = targetRow;
    sim.score += dropDist * 2;
    soundManager.playStone();
    lockActivePiece(sim, true);
  }, [lockActivePiece]);

  const holdActivePiece = useCallback(() => {
    const sim = mySimRef.current;
    if (stateRef.current.phase !== 'playing' || !sim.active || sim.toppedOut || !sim.canHold) {
      return;
    }
    const currentType = sim.active.type;
    if (sim.hold) {
      const swapType = sim.hold;
      sim.hold = currentType;
      sim.active = createSpawnPiece(swapType);
    } else {
      sim.hold = currentType;
      refillBagQueue(sim.queue);
      const nextType = sim.queue.shift()!;
      refillBagQueue(sim.queue);
      sim.active = createSpawnPiece(nextType);
    }
    sim.canHold = false;
    sim.lockTimerMs = 0;
    sim.lockMoves = 0;
    soundManager.playCardDeal();
    syncHudNow();
  }, [syncHudNow]);

  const stepSoftDrop = useCallback(() => {
    const sim = mySimRef.current;
    if (stateRef.current.phase !== 'playing' || !sim.active || sim.toppedOut) return;
    if (canPlacePiece(sim.board, sim.active.shape, sim.active.row + 1, sim.active.col)) {
      sim.active.row += 1;
      sim.score += 1;
      sim.fallTimerMs = 0;
    }
  }, []);

  // Touch repeat helpers for silky arcade feel
  const stopRepeat = useCallback(() => {
    if (repeatTimerRef.current !== null) {
      window.clearTimeout(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
    if (repeatIntervalRef.current !== null) {
      window.clearInterval(repeatIntervalRef.current);
      repeatIntervalRef.current = null;
    }
    mySimRef.current.softDrop = false;
  }, []);

  const startHoldRepeat = useCallback(
    (action: () => void, isSoft = false) =>
      (e: ReactPointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        stopRepeat();
        if (isSoft) mySimRef.current.softDrop = true;
        action();
        repeatTimerRef.current = window.setTimeout(() => {
          repeatIntervalRef.current = window.setInterval(action, isSoft ? 48 : 58);
        }, isSoft ? 95 : 135);
      },
    [stopRepeat]
  );

  useEffect(() => {
    return () => {
      stopRepeat();
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, [stopRepeat]);

  // Desktop keyboard bindings + Escape modal/drawer close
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

      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          moveHorizontal(-1);
          break;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          moveHorizontal(1);
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'KeyX':
          e.preventDefault();
          if (!e.repeat) rotatePiece();
          break;
        case 'ArrowDown':
        case 'KeyS':
          e.preventDefault();
          mySimRef.current.softDrop = true;
          stepSoftDrop();
          break;
        case 'Space':
          e.preventDefault();
          if (!e.repeat) hardDropPiece();
          break;
        case 'KeyC':
        case 'ShiftLeft':
        case 'ShiftRight':
          e.preventDefault();
          if (!e.repeat) holdActivePiece();
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        mySimRef.current.softDrop = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [hardDropPiece, holdActivePiece, moveHorizontal, rotatePiece, stepSoftDrop, showRules, showDrawer]);

  // Unified 60fps requestAnimationFrame loop (My Board + Live Bot Board)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const updateVisualFx = (sim: LocalTetrisSim, dtSec: number) => {
      if (sim.shakeTime > 0) sim.shakeTime = Math.max(0, sim.shakeTime - dtSec);
      for (let i = sim.flashRows.length - 1; i >= 0; i--) {
        sim.flashRows[i].alpha -= dtSec * 5.2;
        if (sim.flashRows[i].alpha <= 0) sim.flashRows.splice(i, 1);
      }
      for (let i = sim.dropBeams.length - 1; i >= 0; i--) {
        sim.dropBeams[i].alpha -= dtSec * 6.8;
        if (sim.dropBeams[i].alpha <= 0) sim.dropBeams.splice(i, 1);
      }
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.vy += 420 * dtSec;
        p.life -= dtSec;
        if (p.life <= 0) sim.particles.splice(i, 1);
      }
    };

    const stepMyBoard = (dtMs: number) => {
      const sim = mySimRef.current;
      const curState = stateRef.current;
      if (curState.phase !== 'playing' || !sim.active || sim.toppedOut) return;

      const level = getLevelFromLines(curState.settings.startLevel, sim.lines);
      const fallInterval = sim.softDrop ? 45 : getFallIntervalMs(level);
      const grounded = !canPlacePiece(
        sim.board,
        sim.active.shape,
        sim.active.row + 1,
        sim.active.col
      );

      if (grounded) {
        sim.lockTimerMs += dtMs;
        if (sim.lockTimerMs >= LOCK_DELAY_MS) {
          lockActivePiece(sim, true);
        }
      } else {
        sim.lockTimerMs = 0;
        sim.fallTimerMs += dtMs;
        if (sim.fallTimerMs >= fallInterval) {
          sim.fallTimerMs = 0;
          sim.active.row += 1;
          if (sim.softDrop) sim.score += 1;
        }
      }
    };

    const stepBotBoard = (dtMs: number) => {
      if (!shouldDriveBotRef.current) return;
      const sim = oppSimRef.current;
      const curState = stateRef.current;
      if (curState.phase !== 'playing' || !sim.active || sim.toppedOut) return;

      // Plan best placement once per spawned piece
      if (!sim.botPlanReady) {
        const best = chooseBestTetrisPlacement(sim.board, sim.active.type);
        if (best) {
          let col = best.col;
          // Easy bot occasionally nudges by 1 col for playful fairness
          if (botDifficultyRef.current === 'easy' && Math.random() < 0.22) {
            const altCol = col + (Math.random() < 0.5 ? -1 : 1);
            const rotShape = rotateMatrix(TETROMINO_SHAPES[sim.active.type], best.rotation);
            if (canPlacePiece(sim.board, rotShape, 0, altCol)) {
              col = altCol;
            }
          }
          sim.botTargetRotation = best.rotation;
          sim.botTargetCol = col;
        }
        sim.botPlanReady = true;
      }

      const stepMs = BOT_STEP_INTERVAL_MS[botDifficultyRef.current];
      sim.botStepTimerMs += dtMs;
      if (sim.botStepTimerMs < stepMs) return;
      sim.botStepTimerMs = 0;

      // Rotate toward planned rotation
      if (sim.active.rotation !== sim.botTargetRotation) {
        const nextRot = (sim.active.rotation + 1) % 4;
        const rotShape = rotateMatrix(TETROMINO_SHAPES[sim.active.type], nextRot);
        if (canPlacePiece(sim.board, rotShape, sim.active.row, sim.active.col)) {
          sim.active.shape = rotShape;
          sim.active.rotation = nextRot;
          return;
        }
      }

      // Slide horizontally toward planned column
      if (sim.active.col < sim.botTargetCol) {
        if (canPlacePiece(sim.board, sim.active.shape, sim.active.row, sim.active.col + 1)) {
          sim.active.col += 1;
          return;
        }
      } else if (sim.active.col > sim.botTargetCol) {
        if (canPlacePiece(sim.board, sim.active.shape, sim.active.row, sim.active.col - 1)) {
          sim.active.col -= 1;
          return;
        }
      }

      // Drop toward ghost row (fast step or crisp hard drop once aligned)
      const ghostRow = computeGhostRow(sim.board, sim.active.shape, sim.active.row, sim.active.col);
      if (ghostRow - sim.active.row > 2 && botDifficultyRef.current !== 'hard') {
        sim.active.row += 2;
      } else {
        sim.active.row = ghostRow;
        lockActivePiece(sim, false);
      }
    };

    const tick = (now: number) => {
      const dtMs = Math.min(50, Math.max(1, now - lastTs));
      lastTs = now;
      const dtSec = dtMs / 1000;

      stepMyBoard(dtMs);
      stepBotBoard(dtMs);
      updateVisualFx(mySimRef.current, dtSec);
      updateVisualFx(oppSimRef.current, dtSec);

      const paused = stateRef.current.phase !== 'playing';
      if (myCanvasRef.current) {
        renderTetrisCanvas(
          myCanvasRef.current,
          mySimRef.current,
          MY_VIRTUAL_W,
          MY_VIRTUAL_H,
          MY_CELL,
          myBgCacheRef,
          myPlayerRef.current?.color || '#22D3EE',
          paused
        );
      }
      if (oppCanvasRef.current) {
        renderTetrisCanvas(
          oppCanvasRef.current,
          oppSimRef.current,
          OPP_VIRTUAL_W,
          OPP_VIRTUAL_H,
          OPP_CELL,
          oppBgCacheRef,
          opponentRef.current?.color || '#F43F5E',
          paused
        );
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [lockActivePiece]);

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

  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'bear');
  const oppAvatar = getAvatarById(opponent?.avatarId ?? 'cat');
  const winnerPlayer = state.winnerId ? getTetrisDuelPlayer(state, state.winnerId) : null;
  const roundWinner = state.roundWinnerId ? getTetrisDuelPlayer(state, state.roundWinnerId) : null;
  const garbagePct = Math.min(100, (hud.myQueuedGarbage / 12) * 100);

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
            💠 Xếp Gạch #{snapshot.roomCode}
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
        <div className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-slate-900/80 border border-white/15 px-2.5 py-0.5 text-[11px] font-extrabold">
          <span className="text-cyan-300 truncate max-w-[68px] sm:max-w-[96px]">
            {myAvatar.emoji} {myPlayer?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/25 text-cyan-200 tabular-nums leading-none">
            {myPlayer?.wins ?? 0}
          </span>
          <span className="text-slate-400">–</span>
          <span className="px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-200 tabular-nums leading-none">
            {opponent?.wins ?? 0}
          </span>
          <span className="text-rose-300 truncate max-w-[68px] sm:max-w-[96px]">
            {oppAvatar.emoji} {opponent?.name}
          </span>
          <span className="hidden md:inline text-[10px] text-amber-300/90 pl-1 border-l border-white/15">
            Chạm {state.settings.targetWins} · Lv.{hud.myLevel}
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
            title="Luật chơi Xếp Gạch"
            aria-label="Luật chơi Xếp Gạch"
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
      {/* Main zero-scroll 3-column arcade duel arena */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 min-[760px]:gap-2.5 p-1.5 min-[760px]:p-2.5 overflow-hidden">
        {/* LEFT RAIL: Hold Piece + Live Score/Combo + Quick Emoji Bar */}
        <aside className="w-[86px] min-[760px]:w-[114px] lg:w-[152px] shrink-0 flex flex-col justify-between gap-1.5 min-h-0">
          {/* Clickable Hold Slot */}
          <button
            type="button"
            onClick={holdActivePiece}
            title="Giữ khối (Phím C)"
            aria-label="Giữ khối hiện tại (Phím C)"
            className="rounded-xl bg-slate-900/80 hover:bg-slate-800/90 border border-cyan-400/30 p-1.5 flex flex-col items-center justify-between h-[66px] sm:h-[82px] transition-colors"
          >
            <div className="w-full flex items-center justify-between text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
              <span>📦 Giữ</span>
              <span className="hidden sm:inline text-slate-400">[C]</span>
            </div>
            <div className="flex-1 flex items-center justify-center">
              <MiniTetrominoPreview type={hud.myHold} size="sm" />
            </div>
          </button>

          {/* Compact Score / Lines / Combo Card */}
          <div className="flex-1 min-h-0 rounded-xl bg-slate-900/80 border border-white/15 p-1.5 sm:p-2 flex flex-col justify-center gap-1.5">
            <div>
              <div className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                Điểm
              </div>
              <div className="text-xs sm:text-base font-black text-amber-300 tabular-nums leading-tight">
                {hud.myScore.toLocaleString('vi-VN')}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-white/10 pt-1">
              <span className="text-[9px] sm:text-[10px] text-slate-400 font-bold">Hàng</span>
              <span className="text-xs sm:text-sm font-black text-cyan-300 tabular-nums">
                {hud.myLines}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-white/10 pt-1">
              <span className="text-[9px] sm:text-[10px] text-slate-400 font-bold">Cấp độ</span>
              <span className="text-xs sm:text-sm font-black text-violet-300 tabular-nums">
                Lv.{hud.myLevel}
              </span>
            </div>
            {hud.myCombo >= 2 && (
              <div className="mt-0.5 rounded-lg bg-amber-500/25 border border-amber-400/50 px-1.5 py-0.5 text-center text-[10px] font-black text-amber-200 animate-pulse">
                🔥 Combo x{hud.myCombo}
              </div>
            )}
          </div>

          {/* Quick Emoji Reactions */}
          <div className="rounded-xl bg-slate-900/75 border border-white/10 p-1 grid grid-cols-4 gap-0.5">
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

          {/* Desktop Keyboard Legend */}
          <div className="hidden lg:flex flex-col gap-0.5 rounded-xl bg-slate-950/70 border border-white/10 px-2 py-1.5 text-[10px] text-slate-300">
            <div className="font-extrabold text-cyan-300 mb-0.5">Phím Tắt</div>
            <div>← → : Di chuyển</div>
            <div>↑ / W : Xoay khối</div>
            <div>↓ / S : Rơi mềm</div>
            <div>Space : Rơi nhanh</div>
            <div>C / Shift : Giữ khối</div>
          </div>
        </aside>

        {/* CENTER DUAL-BOARD ARENA */}
        <section
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center gap-1.5 min-[760px]:gap-2.5 lg:gap-4 overflow-hidden"
        >
          {/* Heart Garbage Warning Bar (flanking left side of My Board) */}
          <div
            title={`Hàng tim đối thủ gửi sang: ${hud.myQueuedGarbage}`}
            className="h-full max-h-[680px] w-3 min-[760px]:w-4 shrink-0 rounded-full bg-slate-950/90 border border-rose-400/35 p-0.5 flex flex-col justify-end relative overflow-hidden"
          >
            <div
              className="w-full rounded-full bg-gradient-to-t from-rose-600 via-pink-500 to-amber-300 transition-all duration-200"
              style={{ height: `${garbagePct}%` }}
            />
            {hud.myQueuedGarbage > 0 && (
              <span className="absolute inset-x-0 top-1 text-center text-[8px] sm:text-[9px] font-black text-rose-200 leading-none">
                {hud.myQueuedGarbage}
              </span>
            )}
            <span className="absolute inset-x-0 bottom-0.5 text-center text-[8px] leading-none text-white/90">
              ♥
            </span>
          </div>

          {/* MY 10x20 60FPS CANVAS */}
          <div className="relative h-full max-h-[680px] aspect-[1/2] shrink-0 rounded-xl overflow-hidden border-2 border-cyan-400/50 bg-[#070B19] shadow-xl">
            <canvas
              ref={myCanvasRef}
              className="block w-full h-full touch-none"
              aria-label="Bàn Xếp Gạch của bạn"
            />
            {hud.calloutText && (
              <div
                className={`pointer-events-none absolute top-2.5 inset-x-2 text-center rounded-lg px-2 py-1 text-[10px] sm:text-xs font-black border ${
                  hud.calloutTone === 'gold'
                    ? 'bg-amber-500/85 text-slate-950 border-amber-200'
                    : hud.calloutTone === 'rose'
                      ? 'bg-rose-600/90 text-white border-rose-200'
                      : 'bg-cyan-500/85 text-slate-950 border-cyan-200'
                }`}
              >
                {hud.calloutText}
              </div>
            )}
          </div>

          {/* NEXT 3 PIECES COLUMN */}
          <div className="w-[46px] min-[760px]:w-[60px] lg:w-[74px] shrink-0 h-full max-h-[680px] flex flex-col items-center justify-start gap-1.5 py-0.5">
            <div className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-300">
              Tiếp
            </div>
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className={`w-full rounded-lg border flex items-center justify-center ${
                  idx === 0
                    ? 'h-[44px] sm:h-[56px] bg-slate-900/90 border-amber-400/45'
                    : 'h-[38px] sm:h-[48px] bg-slate-900/65 border-white/15'
                }`}
              >
                <MiniTetrominoPreview type={hud.myNext[idx] ?? null} size="sm" />
              </div>
            ))}
          </div>

          {/* LIVE OPPONENT / BOT 10x20 CANVAS */}
          <div className="h-full max-h-[620px] max-w-[116px] min-[760px]:max-w-none flex flex-col items-center justify-center gap-1 shrink min-w-0">
            <div className="w-full flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-lg bg-slate-900/85 border border-rose-400/30 text-[9px] min-[760px]:text-[10px]">
              <span className="font-bold text-rose-200 truncate">
                {opponentIsBot ? '🤖' : oppAvatar.emoji} {opponent?.name}
              </span>
              <span className="font-black text-amber-300 tabular-nums shrink-0">
                {hud.oppLines}h
              </span>
            </div>

            <div className="relative h-[66%] min-[760px]:h-[82%] aspect-[1/2] rounded-lg overflow-hidden border border-rose-400/45 bg-[#070B19] shadow-lg">
              <canvas
                ref={oppCanvasRef}
                className="block w-full h-full"
                aria-label="Bàn Xếp Gạch của đối thủ"
              />
              {!opponentIsBot && state.phase === 'playing' && (
                <div className="pointer-events-none absolute inset-x-1 bottom-2 rounded-md bg-slate-950/80 border border-white/15 px-1.5 py-1 text-center">
                  <div className="text-[9px] text-slate-300 font-bold">Đối thủ Online</div>
                  <div className="text-[10px] font-black text-amber-300 tabular-nums">
                    {(opponent?.score ?? 0).toLocaleString('vi-VN')}đ
                  </div>
                </div>
              )}
              {hud.oppQueuedGarbage > 0 && (
                <div className="pointer-events-none absolute top-1.5 right-1.5 rounded-full bg-rose-600/90 px-1.5 py-0.5 text-[9px] font-black text-white">
                  +{hud.oppQueuedGarbage} ♥
                </div>
              )}
            </div>

            <div className="text-[9px] sm:text-[10px] font-bold text-slate-300 tabular-nums">
              {hud.oppScore.toLocaleString('vi-VN')} điểm
            </div>
          </div>

          {/* Floating Emoji Reactions Overlay */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-2 z-20">
              {floatingReactions.map((r) => (
                <span
                  key={r.id}
                  className="text-2xl sm:text-3xl animate-bounce drop-shadow"
                >
                  {r.emoji}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* RIGHT ERGONOMIC ARCADE TOUCH CONTROLS PAD */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[164px] min-[760px]:w-[214px] lg:w-[252px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Bot Difficulty Toggle + Live Attack Feed */}
          <div className="flex flex-col gap-1 shrink-0">
            {opponentIsBot && (
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900/80 border border-white/15 p-1">
                {(['easy', 'normal', 'hard'] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setBotDifficulty(diff)}
                    aria-label={`Chọn độ khó ${DIFFICULTY_LABELS[diff]}`}
                    aria-pressed={botDifficulty === diff}
                    className={`rounded-lg py-1 text-[9px] sm:text-[10px] font-extrabold transition-colors ${
                      botDifficulty === diff
                        ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {DIFFICULTY_LABELS[diff].replace('Bot ', '')}
                  </button>
                ))}
              </div>
            )}

            <div className="rounded-xl bg-slate-900/80 border border-rose-400/25 px-2 py-1 text-[10px] sm:text-[11px] font-bold text-rose-100 truncate">
              {(state.lastBanner ?? state.statusText).replace(/\u{1F9F1}/gu, '💠')}
            </div>
          </div>

          {/* Zero-Latency Tactile Arcade Buttons */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
            {/* Row 1: Hold + Rotate */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-label="Giữ khối"
                onPointerDown={(e) => {
                  e.preventDefault();
                  holdActivePiece();
                }}
                className="touch-none select-none h-11 sm:h-[52px] rounded-xl bg-violet-500/25 hover:bg-violet-500/35 active:scale-95 border border-violet-400/45 flex items-center justify-center gap-1 text-xs sm:text-sm font-black text-violet-100 transition-transform"
              >
                <span>📦</span>
                <span>Giữ</span>
              </button>
              <button
                type="button"
                aria-label="Xoay khối"
                onPointerDown={(e) => {
                  e.preventDefault();
                  rotatePiece();
                }}
                className="touch-none select-none h-11 sm:h-[52px] rounded-xl bg-cyan-500/30 hover:bg-cyan-500/40 active:scale-95 border border-cyan-300/60 flex items-center justify-center gap-1 text-xs sm:text-sm font-black text-cyan-50 transition-transform"
              >
                <span className="text-base">↻</span>
                <span>Xoay</span>
              </button>
            </div>

            {/* Row 2: Left + Soft Drop + Right (hold-to-repeat!) */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onPointerDown={startHoldRepeat(() => moveHorizontal(-1))}
                onPointerUp={stopRepeat}
                onPointerCancel={stopRepeat}
                onPointerLeave={stopRepeat}
                aria-label="Sang trái"
                className="touch-none select-none h-12 sm:h-14 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 active:scale-95 border border-white/20 flex items-center justify-center text-lg sm:text-xl font-black text-white transition-transform"
              >
                ◀
              </button>
              <button
                type="button"
                onPointerDown={startHoldRepeat(stepSoftDrop, true)}
                onPointerUp={stopRepeat}
                onPointerCancel={stopRepeat}
                onPointerLeave={stopRepeat}
                aria-label="Rơi mềm"
                className="touch-none select-none h-12 sm:h-14 rounded-xl bg-amber-500/25 hover:bg-amber-500/35 active:scale-95 border border-amber-400/45 flex flex-col items-center justify-center leading-none text-amber-100 transition-transform"
              >
                <span className="text-base font-black">⬇</span>
                <span className="text-[9px] font-extrabold mt-0.5">Mềm</span>
              </button>
              <button
                type="button"
                onPointerDown={startHoldRepeat(() => moveHorizontal(1))}
                onPointerUp={stopRepeat}
                onPointerCancel={stopRepeat}
                onPointerLeave={stopRepeat}
                aria-label="Sang phải"
                className="touch-none select-none h-12 sm:h-14 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 active:scale-95 border border-white/20 flex items-center justify-center text-lg sm:text-xl font-black text-white transition-transform"
              >
                ▶
              </button>
            </div>

            {/* Row 3: Big Hero Hard Drop Button */}
            <button
              type="button"
              aria-label="Rơi nhanh lập tức"
              onPointerDown={(e) => {
                e.preventDefault();
                hardDropPiece();
              }}
              className="touch-none select-none h-12 sm:h-14 rounded-xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 hover:brightness-110 active:scale-95 border border-rose-200/60 shadow-lg flex items-center justify-center gap-1.5 text-sm sm:text-base font-black text-white transition-transform"
            >
              <span>⚡</span>
              <span>Rơi Nhanh!</span>
            </button>
          </div>
        </section>

        {/* ROUND OVER OVERLAY (centered, clear of bottom-right Dare Wheel) */}
        {state.phase === 'round_over' && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Kết quả ván ${state.roundNumber} Xếp Gạch`}
            className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3"
          >
            <div className="w-full max-w-[330px] rounded-2xl bg-slate-900/95 border border-cyan-400/40 p-4 text-center shadow-2xl">
              <div className="text-2xl mb-1">✨</div>
              <h2 className="text-base sm:text-lg font-black text-cyan-200">
                {roundWinner?.name} thắng Ván #{state.roundNumber}!
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>
              <div className="my-3 flex items-center justify-center gap-3 rounded-xl bg-slate-950/80 border border-white/10 py-2 px-3">
                <div className="text-center">
                  <div className="text-[10px] text-cyan-300 font-bold">{myPlayer?.name}</div>
                  <div className="text-xl font-black text-white tabular-nums">
                    {myPlayer?.wins ?? 0}
                  </div>
                </div>
                <span className="text-slate-500 font-black">–</span>
                <div className="text-center">
                  <div className="text-[10px] text-rose-300 font-bold">{opponent?.name}</div>
                  <div className="text-xl font-black text-white tabular-nums">
                    {opponent?.wins ?? 0}
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Chơi ván tiếp theo"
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
            aria-label="Kết quả chung cuộc Xếp Gạch Đối Kháng"
            className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-3"
          >
            <div className="w-full max-w-[350px] rounded-2xl bg-slate-900/95 border border-amber-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Vô Địch Xếp Gạch!'
                  : `${winnerPlayer?.name ?? 'Đối thủ'} Chiến Thắng!`}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>

              <div className="my-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-950/80 border border-cyan-400/25 p-2">
                  <div className="font-bold text-cyan-300 truncate">{myPlayer?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {myPlayer?.wins ?? 0} thắng
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {hud.myLines} hàng · Max x{myPlayer?.maxCombo ?? 0}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/80 border border-rose-400/25 p-2">
                  <div className="font-bold text-rose-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.wins ?? 0} thắng
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {hud.oppLines} hàng · Max x{opponent?.maxCombo ?? 0}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Đấu lại Xếp Gạch"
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
          aria-label="Luật chơi Xếp Gạch Đối Kháng 60fps"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-cyan-400/35 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-cyan-200">
                💠 Luật Chơi Xếp Gạch Đối Kháng 60fps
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
                <strong className="text-cyan-300">1. Mục tiêu BO3:</strong> Xếp đầy hàng ngang để
                xóa gạch và ép đối thủ chạm trần. Ai thắng trước{' '}
                <strong>{state.settings.targetWins} ván</strong> sẽ vô địch!
              </li>
              <li>
                <strong className="text-rose-300">2. Bắn Hàng Tim (Heart Garbage):</strong> Xóa 2
                hàng gửi <strong>+1 💖</strong>, 3 hàng gửi <strong>+2 💖</strong>, TETRIS 4 hàng
                gửi <strong>+4 💖</strong> cộng thêm thưởng Combo liên hoàn!
              </li>
              <li>
                <strong className="text-amber-300">3. Chặn đòn (Counter-Cancel):</strong> Khi thanh
                cảnh báo bên trái dâng đỏ, hãy xóa ngay 2–4 hàng để trung hòa bớt hàng tim trước khi
                chúng đẩy từ đáy lên!
              </li>
              <li>
                <strong className="text-violet-300">4. Phím & Cảm ứng:</strong> Dùng cụm nút bên
                phải trên điện thoại hoặc phím <strong>← → ↑ ↓ Space C</strong> trên máy tính.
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
          aria-label="Bảng trò chuyện và nhật ký Xếp Gạch"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/72"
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
                      Chưa có tin nhắn nào. Cổ vũ người ấy nhé!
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
                    <span>{entry.emoji.replace(/\u{1F9F1}/gu, '💠')}</span>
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
