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
  HOOPS_ARENA_H,
  HOOPS_ARENA_W,
  HOOPS_BALL_RADIUS,
  HOOPS_FLOOR_Y,
  HOOPS_GRAVITY,
  HOOPS_MAX_SHOT_SPEED,
  HOOPS_MIN_SHOT_SPEED,
  HOOPS_RIM_OPENING,
  computeBasketballBotShot,
  computeRecommendedBasketballShot,
  createBasketballFrame,
  getBasketballPlayer,
  getHoopGeometry,
  shootBasketball,
  stepBasketballFrame,
  type BasketballAction,
  type BasketballBotDifficulty,
  type BasketballFrame,
  type BasketballPoint,
  type BasketballState,
} from '../../../../../packages/shared/src/games/basketball/index';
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

export interface BasketballGameProps {
  snapshot: RoomSnapshot;
  state: BasketballState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: BasketballAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface CourtBgCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface HoopsSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface HoopsPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface DragAimState {
  active: boolean;
  pointerId: number;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

interface CalloutRibbonState {
  key: number;
  text: string;
  tone: 'gold' | 'rose' | 'cyan';
}

interface LiveHoopsHud {
  timeLeftSec: number;
  inFlight: boolean;
  isMoneyBall: boolean;
  shotIndex: number;
  streak: number;
  myFinished: boolean;
  myScore: number;
  mySwishes: number;
  oppScore: number;
  oppSwishes: number;
}

const DIFFICULTY_LABELS: Record<BasketballBotDifficulty, string> = {
  easy: 'Dễ',
  normal: 'Vừa',
  hard: 'Khó',
};

const DRAG_MAX_PULL_PX = 160;
const DRAG_CANCEL_PX = 12;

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

function buildStaticCourtCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / HOOPS_ARENA_W;
  const sy = height / HOOPS_ARENA_H;
  ctx.save();
  ctx.scale(sx, sy);

  // 1. Vibrant Sunset Streetball Twilight Sky
  const sky = ctx.createLinearGradient(0, 0, 0, HOOPS_FLOOR_Y);
  sky.addColorStop(0, '#120C2E');
  sky.addColorStop(0.32, '#3D1968');
  sky.addColorStop(0.62, '#9D174D');
  sky.addColorStop(0.84, '#F43F5E');
  sky.addColorStop(1, '#FDBA74');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, HOOPS_ARENA_W, HOOPS_FLOOR_Y);

  // Crisp upper twilight stars
  let seed = 912026;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 36; i++) {
    const x = nextRand() * HOOPS_ARENA_W;
    const y = 10 + nextRand() * 125;
    const r = 0.65 + nextRand() * 1.25;
    ctx.globalAlpha = 0.35 + nextRand() * 0.55;
    ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Glowing sunset sun orb on left-center horizon
  const sunX = 248;
  const sunY = 278;
  ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 96, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(251, 146, 60, 0.28)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
  ctx.fill();
  const sunGrad = ctx.createLinearGradient(sunX, sunY - 40, sunX, sunY + 40);
  sunGrad.addColorStop(0, '#FEF08A');
  sunGrad.addColorStop(1, '#FB7185');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 40, 0, Math.PI * 2);
  ctx.fill();

  // 2. Layered Urban City Skyline Silhouettes + Warm Windows
  const buildings: readonly [number, number, number][] = [
    [0, 56, 130],
    [54, 48, 170],
    [100, 64, 115],
    [162, 54, 152],
    [214, 44, 108],
    [296, 62, 166],
    [356, 52, 128],
    [406, 72, 184],
    [476, 58, 144],
    [532, 68, 160],
    [598, 84, 136],
  ];
  for (const [bx, bw, bh] of buildings) {
    const by = HOOPS_FLOOR_Y - bh;
    ctx.fillStyle = '#1E1338';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.34)';
    for (let wy = by + 12; wy < HOOPS_FLOOR_Y - 26; wy += 16) {
      for (let wx = bx + 8; wx < bx + bw - 12; wx += 14) {
        if ((wx + wy) % 3 !== 0) {
          ctx.fillRect(wx, wy, 5, 7);
        }
      }
    }
  }

  // Subtle streetball chain-link fence rim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, HOOPS_FLOOR_Y - 44);
  ctx.lineTo(HOOPS_ARENA_W, HOOPS_FLOOR_Y - 44);
  for (let fx = 0; fx < HOOPS_ARENA_W; fx += 22) {
    ctx.moveTo(fx, HOOPS_FLOOR_Y - 44);
    ctx.lineTo(fx + 22, HOOPS_FLOOR_Y);
    ctx.moveTo(fx + 22, HOOPS_FLOOR_Y - 44);
    ctx.lineTo(fx, HOOPS_FLOOR_Y);
  }
  ctx.stroke();

  // 3. Sunset Streetball Asphalt / Hardwood Court Floor
  const floorGrad = ctx.createLinearGradient(0, HOOPS_FLOOR_Y, 0, HOOPS_ARENA_H);
  floorGrad.addColorStop(0, '#334155');
  floorGrad.addColorStop(0.35, '#1E293B');
  floorGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, HOOPS_FLOOR_Y, HOOPS_ARENA_W, HOOPS_ARENA_H - HOOPS_FLOOR_Y);

  // Glowing sunset court baseline & free-throw stripes
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, HOOPS_FLOOR_Y, HOOPS_ARENA_W, 4);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.32)';
  ctx.fillRect(88, HOOPS_FLOOR_Y + 14, 154, 4);
  ctx.fillRect(468, HOOPS_FLOOR_Y + 14, 154, 4);

  ctx.restore();
  return off;
}

function drawBasketballBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  isMoneyBall: boolean,
  onFire: boolean,
  nowSec: number
): void {
  const r = HOOPS_BALL_RADIUS;

  ctx.save();
  ctx.translate(x, y);

  // Blazing fire-streak aura when streak >= 3
  if (onFire) {
    const pulse = 1 + Math.sin(nowSec * 16) * 0.1;
    ctx.fillStyle = 'rgba(251, 146, 60, 0.36)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.48 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24 * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else if (isMoneyBall) {
    const pulse = 1 + Math.sin(nowSec * 10) * 0.08;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.38 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(angle);

  // Main sphere
  if (isMoneyBall) {
    // Shimmering Rose-Gold & Cream Money Ball (×2!)
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Alternating rose-crimson & white panels
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI * 0.35, Math.PI * 0.35);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI * 0.65, Math.PI * 1.35);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    const ballGrad = ctx.createRadialGradient(-5, -5, 2, 0, 0, r);
    ballGrad.addColorStop(0, '#FB923C');
    ballGrad.addColorStop(0.7, '#EA580C');
    ballGrad.addColorStop(1, '#9A3412');
    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Classic basketball ribbed leather seams
  ctx.strokeStyle = isMoneyBall ? '#78350F' : '#1E1B18';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-r * 0.72, 0, r * 0.75, -0.78, 0.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.72, 0, r * 0.75, Math.PI - 0.78, Math.PI + 0.78);
  ctx.stroke();

  // Outer rim stroke
  ctx.strokeStyle = isMoneyBall ? '#FEF08A' : '#431407';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp specular gleam
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(-r * 0.34, -r * 0.34, r * 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBackboardAndBackRim(
  ctx: CanvasRenderingContext2D,
  hoopX: number,
  hoopY: number,
  swayActive: boolean
): void {
  const geo = getHoopGeometry(hoopX, hoopY);

  // Steel stanchion pole anchored to court floor
  const poleX = geo.backboardX + geo.backboardW + 14;
  ctx.fillStyle = '#334155';
  ctx.fillRect(poleX - 5, geo.backboardTop + 44, 10, HOOPS_FLOOR_Y - (geo.backboardTop + 44));
  ctx.fillStyle = '#64748B';
  ctx.fillRect(poleX - 2, geo.backboardTop + 44, 3, HOOPS_FLOOR_Y - (geo.backboardTop + 44));
  // Horizontal arm bracket
  ctx.fillStyle = '#475569';
  ctx.fillRect(geo.backboardX + geo.backboardW, geo.rimY - 16, 16, 12);

  // Translucent acrylic glass backboard
  ctx.fillStyle = 'rgba(224, 242, 254, 0.28)';
  drawRoundedRectPath(
    ctx,
    geo.backboardX,
    geo.backboardTop,
    geo.backboardW,
    geo.backboardBottom - geo.backboardTop,
    4
  );
  ctx.fill();

  ctx.strokeStyle = swayActive ? '#FACC15' : '#E2E8F0';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Shooter's glowing target square stripe on backboard face
  ctx.fillStyle = swayActive ? '#FACC15' : '#FB7185';
  ctx.fillRect(geo.backboardX, geo.rimY - 38, 4, 36);

  // Rim mounting bracket + back rim bar
  ctx.fillStyle = '#C2410C';
  ctx.fillRect(geo.backRimX, geo.rimY - 3, 12, 6);
  ctx.strokeStyle = '#C2410C';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(geo.frontRimX, geo.rimY);
  ctx.lineTo(geo.backRimX, geo.rimY);
  ctx.stroke();
}

function drawFrontRimAndNet(
  ctx: CanvasRenderingContext2D,
  hoopX: number,
  hoopY: number,
  netWaveSec: number,
  nowSec: number
): void {
  const geo = getHoopGeometry(hoopX, hoopY);
  const netH = 54;
  const waveAmp = netWaveSec > 0 ? (netWaveSec / 0.78) * 14 : 0;
  const swayOffset = Math.sin(nowSec * 22) * waveAmp;
  const flare = waveAmp * 0.55;

  const topL = geo.frontRimX + 2;
  const topR = geo.backRimX - 2;
  const botL = hoopX - HOOPS_RIM_OPENING * 0.28 - flare + swayOffset;
  const botR = hoopX + HOOPS_RIM_OPENING * 0.28 + flare + swayOffset;
  const botY = geo.rimY + netH;

  // Woven diamond white basketball net cords
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.lineWidth = 2;
  const strands = 5;
  for (let i = 0; i <= strands; i++) {
    const t = i / strands;
    const tx = topL + (topR - topL) * t;
    const bx = botL + (botR - botL) * t;
    ctx.beginPath();
    ctx.moveTo(tx, geo.rimY + 2);
    ctx.quadraticCurveTo((tx + bx) * 0.5 + swayOffset * 0.4, geo.rimY + netH * 0.52, bx, botY);
    ctx.stroke();
  }
  // Cross diamond web bands
  for (let row = 1; row <= 3; row++) {
    const rt = row / 4;
    const ry = geo.rimY + netH * rt;
    const lx = topL + (botL - topL) * rt;
    const rx = topR + (botR - topR) * rt;
    ctx.beginPath();
    ctx.moveTo(lx, ry);
    ctx.lineTo(rx, ry);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp bright orange steel front rim bar & pin caps
  ctx.strokeStyle = '#F97316';
  ctx.lineWidth = 6.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(geo.frontRimX, geo.rimY);
  ctx.lineTo(geo.backRimX, geo.rimY);
  ctx.stroke();

  ctx.fillStyle = '#FED7AA';
  ctx.beginPath();
  ctx.arc(geo.frontRimX, geo.rimY, 3, 0, Math.PI * 2);
  ctx.arc(geo.backRimX, geo.rimY, 3, 0, Math.PI * 2);
  ctx.fill();
}

export function BasketballGame({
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
}: BasketballGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<CourtBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 500,
    h: 324,
  });

  const durationSec = state.durationSec || state.settings.durationSec;

  const myFrameRef = useRef<BasketballFrame>(createBasketballFrame(durationSec));
  const botFrameRef = useRef<BasketballFrame>(createBasketballFrame(durationSec));

  const dragAimRef = useRef<DragAimState>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
  });

  const sparksRef = useRef<HoopsSpark[]>([]);
  const popupsRef = useRef<HoopsPopup[]>([]);
  const syncAccumMsRef = useRef<number>(0);
  const botShootCooldownSecRef = useRef<number>(0.85);
  const myFinReportedRef = useRef<boolean>(false);
  const botFinReportedRef = useRef<boolean>(false);
  const roundKeyRef = useRef<string>('');

  const stateRef = useRef<BasketballState>(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [botDifficulty, setBotDifficulty] = useState<BasketballBotDifficulty>('normal');
  const botDifficultyRef = useRef<BasketballBotDifficulty>('normal');
  botDifficultyRef.current = botDifficulty;

  const [callout, setCallout] = useState<CalloutRibbonState | null>(null);
  const calloutTimerRef = useRef<number | null>(null);

  const triggerCallout = useCallback((text: string, tone: CalloutRibbonState['tone']) => {
    setCallout({ key: Date.now() + Math.random(), text, tone });
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    calloutTimerRef.current = window.setTimeout(() => {
      calloutTimerRef.current = null;
      setCallout(null);
    }, 1300);
  }, []);

  const myPlayer = useMemo(
    () => getBasketballPlayer(state, myPlayerId) ?? state.players[0],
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

  const [hud, setHud] = useState<LiveHoopsHud>({
    timeLeftSec: durationSec,
    inFlight: false,
    isMoneyBall: false,
    shotIndex: 1,
    streak: 0,
    myFinished: false,
    myScore: 0,
    mySwishes: 0,
    oppScore: 0,
    oppSwishes: 0,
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
      timeLeftSec: Math.ceil(f.timeLeftSec),
      inFlight: f.inFlight,
      isMoneyBall: f.isMoneyBall,
      shotIndex: f.shotIndex,
      streak: f.streak,
      myFinished: f.finished,
      myScore: f.score,
      mySwishes: f.swishes,
      oppScore: metaRef.current.shouldDriveBot ? bf.score : oppState?.score ?? 0,
      oppSwishes: metaRef.current.shouldDriveBot ? bf.swishes : oppState?.swishes ?? 0,
    });
  }, []);

  // 1-Tap Quick Suggested Swish Shot (`🎯 Ném Gợi Ý` / `Space`)
  const handleQuickSuggestedShoot = useCallback(() => {
    if (stateRef.current.phase !== 'playing') return;
    const f = myFrameRef.current;
    if (f.finished || f.inFlight) return;
    const rec = computeRecommendedBasketballShot(f);
    myFrameRef.current = shootBasketball(f, rec.vx, rec.vy);
    soundManager.playStone();
    syncHudSnapshot();
  }, [syncHudSnapshot]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleQuickSuggestedShoot();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleQuickSuggestedShoot]);

  // Reset courts cleanly whenever a new round starts
  const roundKey = `${state.roundNumber}-${state.phase}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      myFrameRef.current = createBasketballFrame(durationSec);
      botFrameRef.current = createBasketballFrame(durationSec);
      dragAimRef.current.active = false;
      sparksRef.current = [];
      popupsRef.current = [];
      syncAccumMsRef.current = 0;
      botShootCooldownSecRef.current = 0.85;
      myFinReportedRef.current = false;
      botFinReportedRef.current = false;
      setCallout(null);
      syncHudSnapshot();
      roundKeyRef.current = roundKey;
    } else if (state.phase !== 'playing') {
      roundKeyRef.current = roundKey;
    }
  }, [roundKey, state.phase, durationSec, syncHudSnapshot]);

  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    };
  }, []);

  // Fit 680:440 streetball court maximally inside stage without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = HOOPS_ARENA_W / HOOPS_ARENA_H;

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

  // Victory confetti
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId === myPlayer?.id) {
      soundManager.playWin();
      confetti({
        particleCount: 92,
        spread: 76,
        origin: { y: 0.58 },
        colors: ['#FB923C', '#FACC15', '#FB7185', '#38BDF8', '#FFFFFF'],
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

  // Unified 60fps Streetball Simulation + Rival Bot + Opaque Canvas 2D Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;
    let lastRimSoundMs = 0;

    const spawnSparks = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        if (sparksRef.current.length >= 40) break;
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const spd = 60 + Math.random() * 145;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 45,
          size: 2.8 + Math.random() * 3.2,
          color,
          life: 0.34 + Math.random() * 0.2,
          maxLife: 0.54,
        });
      }
    };

    const spawnPopup = (x: number, y: number, text: string, color: string) => {
      popupsRef.current.push({
        x: Math.max(60, Math.min(HOOPS_ARENA_W - 60, x)),
        y: Math.max(30, y - 16),
        text,
        color,
        life: 0.9,
        maxLife: 0.9,
      });
    };

    const renderArena = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const frame = myFrameRef.current;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || HOOPS_ARENA_W));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || HOOPS_ARENA_H));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(
        1,
        Math.min(Math.floor(HOOPS_ARENA_W * maxDpr), Math.floor(cssW * maxDpr))
      );
      const targetH = Math.max(
        1,
        Math.min(Math.floor(HOOPS_ARENA_H * maxDpr), Math.floor(cssH * maxDpr))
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
          canvas: buildStaticCourtCanvas(targetW, targetH),
          width: targetW,
          height: targetH,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit cached sunset streetball court & skyline
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / HOOPS_ARENA_W;
      const scaleY = targetH / HOOPS_ARENA_H;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      // 1. Shooter Stand Pad on Left
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.beginPath();
      ctx.ellipse(frame.shooterX, HOOPS_FLOOR_Y + 4, 28, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Backboard Glass & Back Half of Orange Rim
      drawBackboardAndBackRim(ctx, frame.hoopX, frame.hoopY, frame.streak >= 3);

      // 3. Dotted Parabolic Flight Trail
      if (frame.trail.length > 1) {
        for (let i = 0; i < frame.trail.length; i++) {
          const pt = frame.trail[i];
          const ratio = (i + 1) / frame.trail.length;
          ctx.fillStyle = frame.isMoneyBall
            ? `rgba(250, 204, 21, ${(ratio * 0.6).toFixed(3)})`
            : frame.streak >= 3
            ? `rgba(251, 146, 60, ${(ratio * 0.62).toFixed(3)})`
            : `rgba(255, 255, 255, ${(ratio * 0.45).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.2 + ratio * 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Interactive Drag-Aim Slingshot Parabolic Preview!
      if (dragAimRef.current.active && !frame.inFlight && !frame.finished) {
        const pullX = dragAimRef.current.startX - dragAimRef.current.curX;
        const pullY = dragAimRef.current.startY - dragAimRef.current.curY;
        const pullDist = Math.hypot(pullX, pullY);
        if (pullDist >= DRAG_CANCEL_PX) {
          const powerRatio = Math.min(1, pullDist / DRAG_MAX_PULL_PX);
          const speed =
            HOOPS_MIN_SHOT_SPEED + powerRatio * (HOOPS_MAX_SHOT_SPEED - HOOPS_MIN_SHOT_SPEED);
          const vx = (pullX / pullDist) * speed;
          const vy = (pullY / pullDist) * speed;
          const meterCol =
            powerRatio < 0.45 ? '#34D399' : powerRatio < 0.8 ? '#FACC15' : '#FB7185';

          // Dotted exact gravity parabola preview (14 dots up to 0.9s)
          for (let k = 1; k <= 14; k++) {
            const t = k * 0.062;
            const px = frame.shooterX + vx * t;
            const py = frame.shooterY + vy * t + 0.5 * HOOPS_GRAVITY * t * t;
            if (py > HOOPS_FLOOR_Y) break;
            ctx.fillStyle = meterCol;
            ctx.globalAlpha = Math.max(0.22, 1 - k * 0.055);
            ctx.beginPath();
            ctx.arc(px, py, Math.max(2.2, 5.2 - k * 0.2), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // Pull-back elastic tension line & power pill
          const stemLen = Math.min(66, pullDist * 0.48);
          const tailX = frame.shooterX - (pullX / pullDist) * stemLen;
          const tailY = frame.shooterY - (pullY / pullDist) * stemLen;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(frame.shooterX, frame.shooterY);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.fillStyle = meterCol;
          ctx.beginPath();
          ctx.arc(tailX, tailY, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Rotating Basketball (with Money Ball shimmer & Fire Streak aura!)
      drawBasketballBall(
        ctx,
        frame.ballX,
        frame.ballY,
        frame.ballAngle,
        frame.isMoneyBall,
        frame.streak >= 3,
        nowSec
      );

      // 6. Front Orange Rim & Rippling White Woven Net (drawn in front of ball!)
      drawFrontRimAndNet(ctx, frame.hoopX, frame.hoopY, frame.netWaveSec, nowSec);

      // 7. Sparks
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

      // 8. Floating Popups
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '900 20px system-ui, -apple-system, sans-serif';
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
        pop.y -= 40 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      if (stateRef.current.phase === 'playing') {
        const nextMy = stepBasketballFrame(myFrameRef.current, dtSec);
        myFrameRef.current = nextMy;

        for (const ev of nextMy.events) {
          if (ev.kind === 'swish') {
            soundManager.playBigHit();
            spawnSparks(ev.x, ev.y, ev.isMoneyBall ? '#FACC15' : '#FB923C', 16);
            const pts = ev.points ?? 3;
            spawnPopup(
              ev.x,
              ev.y - 16,
              ev.isMoneyBall ? `⭐ +${pts} SWISH!` : `🔥 SWISH +${pts}!`,
              '#FEF08A'
            );
            triggerCallout(
              ev.isMoneyBall ? `⭐ MONEY BALL SWISH +${pts}Đ!` : `🔥 SWISH! +${pts}Đ`,
              ev.isMoneyBall ? 'gold' : 'rose'
            );
          } else if (ev.kind === 'score') {
            soundManager.playCorrect();
            spawnSparks(ev.x, ev.y, ev.isMoneyBall ? '#FACC15' : '#34D399', 12);
            const pts = ev.points ?? 2;
            spawnPopup(
              ev.x,
              ev.y - 14,
              ev.isMoneyBall ? `⭐ +${pts}!` : `🏀 +${pts}!`,
              '#A7F3D0'
            );
            if (ev.isMoneyBall) {
              triggerCallout(`⭐ MONEY BALL +${pts}Đ!`, 'gold');
            }
          } else if (ev.kind === 'rim' || ev.kind === 'backboard') {
            if (nowMs - lastRimSoundMs > 90) {
              soundManager.playStone();
              lastRimSoundMs = nowMs;
            }
            spawnSparks(ev.x, ev.y, '#FDBA74', 4);
          }
        }

        // Step live Rival Bot shootout in parallel
        if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
          let bf = stepBasketballFrame(botFrameRef.current, dtSec);
          if (!bf.inFlight && !bf.finished) {
            botShootCooldownSecRef.current -= dtSec;
            if (botShootCooldownSecRef.current <= 0) {
              const bShot = computeBasketballBotShot(bf, botDifficultyRef.current);
              if (bShot) {
                bf = shootBasketball(bf, bShot.vx, bShot.vy);
              }
              const d = botDifficultyRef.current;
              botShootCooldownSecRef.current = d === 'easy' ? 1.15 : d === 'normal' ? 0.78 : 0.48;
            }
          }
          botFrameRef.current = bf;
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
              madeShots: nextMy.madeShots,
              swishes: nextMy.swishes,
              maxStreak: nextMy.maxStreak,
            });
          }
          if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
            const bf = botFrameRef.current;
            void onActionRef.current({
              type: 'REPORT_SCORE',
              playerId: metaRef.current.oppId,
              score: bf.score,
              madeShots: bf.madeShots,
              swishes: bf.swishes,
              maxStreak: bf.maxStreak,
            });
          }
        }

        // Finalize shootout cleanly at 0s
        if (nextMy.finished && !myFinReportedRef.current) {
          myFinReportedRef.current = true;
          void onActionRef.current({
            type: 'FINISH_SHOOTOUT',
            playerId: metaRef.current.myId,
            score: nextMy.score,
            madeShots: nextMy.madeShots,
            swishes: nextMy.swishes,
            maxStreak: nextMy.maxStreak,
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
            type: 'FINISH_SHOOTOUT',
            playerId: metaRef.current.oppId,
            score: bf.score,
            madeShots: bf.madeShots,
            swishes: bf.swishes,
            maxStreak: bf.maxStreak,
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

  const toArenaCoords = (clientX: number, clientY: number): BasketballPoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * HOOPS_ARENA_W,
      y: ((clientY - rect.top) / rect.height) * HOOPS_ARENA_H,
    };
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (stateRef.current.phase !== 'playing') return;
    const f = myFrameRef.current;
    if (f.inFlight || f.finished) return;
    const pt = toArenaCoords(e.clientX, e.clientY);
    if (!pt) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    dragAimRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: pt.x,
      startY: pt.y,
      curX: pt.x,
      curY: pt.y,
    };
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragAimRef.current.active || dragAimRef.current.pointerId !== e.pointerId) return;
    const pt = toArenaCoords(e.clientX, e.clientY);
    if (!pt) return;
    dragAimRef.current.curX = pt.x;
    dragAimRef.current.curY = pt.y;
  };

  const releaseDragShot = (e: ReactPointerEvent<HTMLCanvasElement>, cancelOnly: boolean) => {
    if (!dragAimRef.current.active || dragAimRef.current.pointerId !== e.pointerId) return;
    const aim = dragAimRef.current;
    dragAimRef.current = { ...aim, active: false, pointerId: -1 };

    if (cancelOnly || stateRef.current.phase !== 'playing') return;
    const f = myFrameRef.current;
    if (f.inFlight || f.finished) return;

    const pullX = aim.startX - aim.curX;
    const pullY = aim.startY - aim.curY;
    const pullDist = Math.hypot(pullX, pullY);
    if (pullDist < DRAG_CANCEL_PX) return;

    const powerRatio = Math.min(1, pullDist / DRAG_MAX_PULL_PX);
    const speed =
      HOOPS_MIN_SHOT_SPEED + powerRatio * (HOOPS_MAX_SHOT_SPEED - HOOPS_MIN_SHOT_SPEED);
    const vx = (pullX / pullDist) * speed;
    const vy = (pullY / pullDist) * speed;

    myFrameRef.current = shootBasketball(f, vx, vy);
    soundManager.playStone();
    syncHudSnapshot();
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
  const winnerPlayer = state.winnerId ? getBasketballPlayer(state, state.winnerId) : null;
  const maxRaceScore = Math.max(24, hud.myScore, hud.oppScore);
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
          <span className="text-[11px] sm:text-xs font-extrabold tracking-tight text-amber-200 truncate">
            🏀 <span className="hidden md:inline">Ném Bóng Rổ Đôi</span>
            <span className="md:hidden">Bóng Rổ</span> #{snapshot.roomCode}
          </span>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Sao chép link mời"
              aria-label="Sao chép link mời"
              className="hidden md:flex items-center gap-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/35 border border-amber-300/40 px-2 py-0.5 text-[10px] font-bold text-amber-100"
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
          <span className="px-1.5 py-0.5 rounded bg-orange-500/30 text-amber-200 tabular-nums leading-none">
            {hud.myScore}
          </span>
          <span className="text-slate-400">–</span>
          <span className="px-1.5 py-0.5 rounded bg-sky-500/30 text-sky-200 tabular-nums leading-none">
            {hud.oppScore}
          </span>
          <span className="text-sky-200 truncate max-w-[60px] sm:max-w-[90px]">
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
            title="Luật chơi Ném Bóng Rổ Đôi"
            aria-label="Luật chơi Ném Bóng Rổ Đôi"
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
      {/* Main Zero-Scroll Landscape Sunset Streetball Court + Live Rival Race */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Sunset Streetball Court Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className={`relative rounded-2xl overflow-hidden border-2 shadow-2xl bg-[#120C2E] ${
              hud.isMoneyBall
                ? 'border-amber-300'
                : hud.streak >= 3
                ? 'border-orange-400'
                : 'border-rose-400/55'
            }`}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={(e) => releaseDragShot(e, false)}
              onPointerCancel={(e) => releaseDragShot(e, true)}
              className="block w-full h-full touch-none select-none cursor-crosshair"
              aria-label="Sân Ném Bóng Rổ Đôi 60fps"
            />

            {/* Top-Left Money Ball / Fire Streak Pill */}
            <div className="pointer-events-none absolute top-2 left-2 z-10 flex items-center gap-1.5">
              {hud.isMoneyBall && (
                <span className="rounded-lg bg-amber-400 px-2 py-0.5 text-[10px] sm:text-xs font-black text-slate-950 shadow">
                  ⭐ MONEY BALL ×2
                </span>
              )}
              {hud.streak >= 3 && (
                <span className="rounded-lg bg-orange-500/95 px-2 py-0.5 text-[10px] sm:text-xs font-black text-white shadow">
                  🔥 CHUỖI ×{hud.streak}
                </span>
              )}
            </div>

            {/* 1.3s Dramatic Zero-Blur Swish / Money Ball Callout Ribbon */}
            {callout !== null && (
              <div
                key={callout.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-5 py-2 text-center font-black text-sm sm:text-lg text-white shadow-2xl whitespace-nowrap anim-tile-pop ${
                  callout.tone === 'gold'
                    ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500'
                    : callout.tone === 'cyan'
                    ? 'bg-gradient-to-r from-cyan-500 to-indigo-500'
                    : 'bg-gradient-to-r from-orange-500 via-rose-500 to-pink-500'
                }`}
              >
                {callout.text}
              </div>
            )}

            {/* Waiting for Partner Badge in Online PvP */}
            {state.phase === 'playing' && hud.myFinished && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 p-3">
                <div className="rounded-2xl bg-slate-900 border border-amber-400/50 px-4 py-3 text-center shadow-2xl">
                  <div className="text-sm sm:text-base font-black text-amber-200">
                    🏀 Đã chốt {hud.myScore} điểm ({hud.mySwishes} Swish)!
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    Đang chờ {opponent?.name ?? 'đối thủ'} hoàn thành...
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

        {/* RIGHT HUD: Clock + Fire Streak + Rival Race + Quick Shoot Controls */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[186px] sm:w-[224px] lg:w-[258px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Countdown Clock + Fire Streak Card */}
          <div
            className={`shrink-0 rounded-xl border px-2.5 py-1.5 flex items-center justify-between ${
              hud.isMoneyBall
                ? 'bg-gradient-to-r from-amber-500/35 to-rose-500/35 border-amber-300'
                : 'bg-slate-900/90 border-white/15'
            }`}
          >
            <div>
              <div className="text-[9px] uppercase tracking-wider font-extrabold text-amber-300">
                {hud.isMoneyBall ? '⭐ MONEY BALL ×2' : '⏱️ Thời gian'}
              </div>
              <div className="text-lg sm:text-2xl font-black tabular-nums leading-tight text-white">
                {hud.timeLeftSec}s
              </div>
            </div>
            <div className="text-right">
              <div className="text-[9px] uppercase font-bold text-slate-400">Chuỗi</div>
              <div className="text-sm sm:text-lg font-black tabular-nums leading-tight text-amber-300">
                🔥 {hud.streak}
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
                  className="h-full rounded-full bg-gradient-to-r from-orange-500 via-rose-500 to-amber-300 transition-all duration-200"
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

          {/* Bot Difficulty Selector */}
          {opponentIsBot && (
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900/90 border border-white/15 p-1 shrink-0">
              {(['easy', 'normal', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setBotDifficulty(diff)}
                  className={`rounded-lg py-0.5 text-[10px] font-extrabold transition-colors ${
                    botDifficulty === diff
                      ? 'bg-gradient-to-r from-orange-400 to-amber-300 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          )}

          {/* 1-Tap Suggested Shoot + Slingshot Guide */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
            <button
              type="button"
              onClick={handleQuickSuggestedShoot}
              disabled={state.phase !== 'playing' || hud.inFlight || hud.myFinished}
              className="w-full h-10 sm:h-12 rounded-xl bg-gradient-to-r from-orange-500 via-rose-500 to-amber-400 hover:brightness-110 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg transition-transform"
            >
              🎯 Ném Gợi Ý
            </button>
            <div className="text-[9px] sm:text-[10px] text-center font-semibold text-amber-100/85 leading-tight px-1">
              {hud.inFlight
                ? 'Bóng đang bay vào rổ...'
                : 'Kéo ngược trên sân để căn góc ném rổ!'}
            </div>
          </div>

          {/* Score Legend + 4 Quick Reactions */}
          <div className="flex flex-col gap-1 shrink-0">
            <div className="rounded-lg bg-slate-950/85 border border-white/10 px-1.5 py-1 text-[9px] font-bold text-slate-200 flex items-center justify-between">
              <span>🏀+2</span>
              <span className="text-orange-300">🔥Swish+3</span>
              <span className="text-amber-300">⭐×2</span>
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
            <div className="w-full max-w-[372px] rounded-2xl bg-slate-900 border border-amber-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Là Xạ Thủ Bóng Rổ Số 1!'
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
                    🔥 {myPlayer?.swishes ?? hud.mySwishes} Swish · Max ×{myPlayer?.maxStreak ?? 0}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-sky-400/35 p-2">
                  <div className="font-bold text-sky-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.score ?? hud.oppScore}đ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    🔥 {opponent?.swishes ?? hud.oppSwishes} Swish · Max ×{opponent?.maxStreak ?? 0}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-400 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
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
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-400/40 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-amber-200">
                🏀 Luật Chơi Ném Bóng Rổ Đôi 60fps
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
                <strong className="text-amber-300">1. Thi ném rổ {durationSec} giây:</strong> Kéo
                ngược trực tiếp trên sân để căn đường parabol chuẩn xác rồi thả tay ném, hoặc bấm{' '}
                <strong>🎯 Ném Gợi Ý</strong> (phím <strong>Space</strong>) để ném cầu vồng cực
                ngọt!
              </li>
              <li>
                <strong className="text-orange-300">2. Bảng điểm:</strong> Bóng đập vành/bảng vào rổ{' '}
                <strong>+2đ</strong>, ném gọn không chạm vành <strong>🔥 SWISH +3đ</strong>!
              </li>
              <li>
                <strong className="text-yellow-300">3. ⭐ MONEY BALL ×2:</strong> Cứ mỗi quả thứ 5
                là Bóng Vàng nhân đôi điểm (<strong>+4đ</strong> thường / <strong>+6đ</strong>{' '}
                Swish)! Khi đạt chuỗi <strong>🔥 3 quả liên tiếp</strong>, rổ bắt đầu di chuyển
                thử thách cực đã!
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
                      ? 'bg-amber-400 text-slate-950'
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
                      ? 'bg-amber-400 text-slate-950'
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
                      Chưa có tin nhắn nào. Cổ vũ người thương ăn Money Ball +6đ nhé!
                    </div>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div
                        key={msg.id}
                        className="rounded-xl bg-slate-800/80 border border-white/10 px-2.5 py-1.5 text-xs"
                      >
                        <div className="font-bold text-amber-300 text-[10px]">{msg.senderName}</div>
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
                    className="flex-1 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    aria-label="Gửi tin nhắn"
                    className="px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center justify-center"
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
