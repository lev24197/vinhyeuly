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
  CROSSY_ARENA_H,
  CROSSY_ARENA_W,
  CROSSY_LANE_H,
  CROSSY_TILE_W,
  colToCrossyX,
  computeCrossyBotHop,
  createCrossyFrame,
  getCrossyRoadPlayer,
  hopCrossyPlayer,
  stepCrossyFrame,
  type CrossyBotDifficulty,
  type CrossyDirection,
  type CrossyEndReason,
  type CrossyFrame,
  type CrossyLane,
  type CrossyLog,
  type CrossyRoadAction,
  type CrossyRoadState,
  type CrossyStar,
  type CrossyVehicle,
} from '../../../../../packages/shared/src/games/crossyroad/index';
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

export interface CrossyRoadGameProps {
  snapshot: RoomSnapshot;
  state: CrossyRoadState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: CrossyRoadAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface CrossySpark {
  x: number;
  row: number;
  vx: number;
  vRow: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface CrossyPopup {
  x: number;
  row: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface CalloutRibbonState {
  key: number;
  text: string;
  tone: 'gold' | 'rose' | 'cyan';
}

interface LiveCrossyHud {
  timeLeftSec: number;
  myRow: number;
  myScore: number;
  myStars: number;
  myFinished: boolean;
  myEndReason: CrossyEndReason | null;
  oppRow: number;
  oppScore: number;
  oppStars: number;
}

const DIFFICULTY_LABELS: Record<CrossyBotDifficulty, string> = {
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

function rowToScreenY(row: number, cameraRow: number): number {
  return CROSSY_ARENA_H - (row - cameraRow + 0.5) * CROSSY_LANE_H;
}

function drawTree(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Subtle ground base ellipse
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 12, 15, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm brown trunk
  drawRoundedRectPath(ctx, cx - 4.5, cy + 2, 9, 11, 2.5);
  ctx.fillStyle = '#78350F';
  ctx.fill();

  // Layered lush tree canopy
  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 14.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#16A34A';
  ctx.beginPath();
  ctx.arc(cx - 3, cy - 5, 11.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4ADE80';
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 8, 6.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawVehicle(
  ctx: CanvasRenderingContext2D,
  veh: CrossyVehicle,
  cy: number,
  speed: number
): void {
  const dir = speed >= 0 ? 1 : -1;
  const hw = veh.width * 0.5;
  const bodyH = 26;
  const hh = bodyH * 0.5;
  const x = veh.x;

  // Forward warm headlight cones (translucent layered triangles)
  const frontX = x + dir * hw;
  ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
  ctx.beginPath();
  ctx.moveTo(frontX, cy - 8);
  ctx.lineTo(frontX + dir * 28, cy - 15);
  ctx.lineTo(frontX + dir * 28, cy - 2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(frontX, cy + 8);
  ctx.lineTo(frontX + dir * 28, cy + 2);
  ctx.lineTo(frontX + dir * 28, cy + 15);
  ctx.closePath();
  ctx.fill();

  // Ground contact shadow
  drawRoundedRectPath(ctx, x - hw + 2, cy - hh + 4, veh.width - 2, bodyH, 7);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.38)';
  ctx.fill();

  // Tires peeking slightly above/below
  ctx.fillStyle = '#0F172A';
  const wheelOffset = hw - 13;
  drawRoundedRectPath(ctx, x - wheelOffset - 6, cy - hh - 2.2, 12, 4, 2);
  ctx.fill();
  drawRoundedRectPath(ctx, x + wheelOffset - 6, cy - hh - 2.2, 12, 4, 2);
  ctx.fill();
  drawRoundedRectPath(ctx, x - wheelOffset - 6, cy + hh - 1.8, 12, 4, 2);
  ctx.fill();
  drawRoundedRectPath(ctx, x + wheelOffset - 6, cy + hh - 1.8, 12, 4, 2);
  ctx.fill();

  // Main painted vehicle body
  drawRoundedRectPath(ctx, x - hw, cy - hh, veh.width, bodyH, 7);
  ctx.fillStyle = veh.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Front & rear windshields oriented along travel direction
  const cabinShift = dir * 3;
  const frontGlassX = dir > 0 ? x + 6 : x - 16;
  const rearGlassX = dir > 0 ? x - 18 : x + 9;
  drawRoundedRectPath(ctx, frontGlassX, cy - hh + 3.5, 10, bodyH - 7, 3);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  drawRoundedRectPath(ctx, rearGlassX, cy - hh + 4.5, 7, bodyH - 9, 2.5);
  ctx.fillStyle = '#334155';
  ctx.fill();

  // Cabin roof sheen
  drawRoundedRectPath(ctx, x - 9 + cabinShift * 0.4, cy - hh + 4.5, 16, bodyH - 9, 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.fill();

  // Taxi roof badge OR sport racing stripe
  if (veh.style === 'taxi') {
    drawRoundedRectPath(ctx, x - 4, cy - 5, 8, 10, 2);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    drawRoundedRectPath(ctx, x - 2.5, cy - 3, 5, 6, 1);
    ctx.fillStyle = '#FEF08A';
    ctx.fill();
  } else if (veh.style === 'sport') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(x - hw + 4, cy - 2, veh.width - 8, 4);
  }

  // Headlights & red taillights
  const headX = dir > 0 ? x + hw - 3.5 : x - hw + 0.5;
  const tailX = dir > 0 ? x - hw + 0.5 : x + hw - 3.5;
  ctx.fillStyle = '#FEF9C3';
  ctx.fillRect(headX, cy - 9, 3, 5);
  ctx.fillRect(headX, cy + 4, 3, 5);
  ctx.fillStyle = '#F43F5E';
  ctx.fillRect(tailX, cy - 9, 3, 5);
  ctx.fillRect(tailX, cy + 4, 3, 5);
}

function drawWoodenLog(ctx: CanvasRenderingContext2D, lg: CrossyLog, cy: number): void {
  const hw = lg.width * 0.5;
  const h = 27;
  const hh = h * 0.5;

  // Water ripple outline around floating log
  drawRoundedRectPath(ctx, lg.x - hw - 2, cy - hh + 3, lg.width + 4, h, 10);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.25)';
  ctx.fill();

  // Lower bark bevel
  drawRoundedRectPath(ctx, lg.x - hw, cy - hh + 2, lg.width, h, 9);
  ctx.fillStyle = '#78350F';
  ctx.fill();

  // Main warm timber log body
  drawRoundedRectPath(ctx, lg.x - hw, cy - hh, lg.width, h - 2, 9);
  ctx.fillStyle = '#B45309';
  ctx.fill();
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Wood grain highlight stripes
  ctx.fillStyle = '#D97706';
  drawRoundedRectPath(ctx, lg.x - hw + 12, cy - hh + 4, lg.width - 24, 4.5, 2);
  ctx.fill();
  ctx.fillStyle = '#92400E';
  drawRoundedRectPath(ctx, lg.x - hw + 18, cy + 2, lg.width - 36, 3.5, 1.5);
  ctx.fill();

  // Bright circular cut-wood end caps
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.ellipse(lg.x - hw + 7, cy - 1, 5.2, 9.5, 0, 0, Math.PI * 2);
  ctx.ellipse(lg.x + hw - 7, cy - 1, 5.2, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 1.3;
  ctx.stroke();
}

function drawHeartStar(
  ctx: CanvasRenderingContext2D,
  star: CrossyStar,
  cy: number,
  nowSec: number
): void {
  if (star.collected) return;
  const bob = Math.sin(nowSec * 4.5 + star.phase) * 3.5;
  const pulse = 1 + Math.sin(nowSec * 5.2 + star.phase) * 0.1;

  ctx.save();
  ctx.translate(star.x, cy + bob);

  // Soft outer halo ring
  ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 15 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // 5-point gold star
  ctx.rotate(Math.sin(nowSec * 2.4 + star.phase) * 0.2);
  ctx.beginPath();
  const outerR = 11.5;
  const innerR = 5.2;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#FDE047';
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Rose heart center dot
  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.arc(0, 0.5, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBouncingDuck(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  facing: CrossyDirection,
  hopping: boolean,
  hopProgress: number,
  squashSec: number,
  nowSec: number
): void {
  const hopLift = hopping ? Math.sin(hopProgress * Math.PI) * 18 : 0;

  // Dynamic ground ellipse shadow (shrinks while hopping high!)
  const shadowScale = Math.max(0.55, 1 - hopLift * 0.022);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 11, 13.5 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, groundY - hopLift);

  // Squash & stretch on landing / jumping
  let scaleX = 1;
  let scaleY = 1;
  if (squashSec > 0) {
    const t = Math.min(1, squashSec / 0.14);
    scaleX = 1 + t * 0.24;
    scaleY = 1 - t * 0.2;
  } else if (hopping) {
    scaleX = 0.9;
    scaleY = 1.14;
  }
  ctx.scale(scaleX, scaleY);

  // Little orange feet tucked under body
  ctx.fillStyle = '#EA580C';
  ctx.beginPath();
  ctx.ellipse(-5.5, 11.5, 4.2, 2.8, 0, 0, Math.PI * 2);
  ctx.ellipse(5.5, 11.5, 4.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flapping little yellow wings
  const wingFlap = hopping ? Math.sin(nowSec * 36) * 5 : 0;
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.ellipse(-13.5, 1 - wingFlap * 0.5, 4.8, 7.2, -0.35, 0, Math.PI * 2);
  ctx.ellipse(13.5, 1 - wingFlap * 0.5, 4.8, 7.2, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Chubby Sunny Yellow Duck Body
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm upper glow cap
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.ellipse(0, -5, 9.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute rose crest tuft on top of head
  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.arc(-2, -14.5, 3.3, 0, Math.PI * 2);
  ctx.arc(2.5, -13.5, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Directional eyes & orange duck beak!
  const lookX = facing === 'left' ? -4.2 : facing === 'right' ? 4.2 : 0;
  const lookY = facing === 'up' ? -3.2 : facing === 'down' ? 3.2 : 0;

  // Rosy cheeks
  ctx.fillStyle = 'rgba(251, 113, 133, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-7.5 + lookX * 0.5, 1.5 + lookY * 0.4, 2.8, 1.8, 0, 0, Math.PI * 2);
  ctx.ellipse(7.5 + lookX * 0.5, 1.5 + lookY * 0.4, 2.8, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-4.8 + lookX * 0.7, -3 + lookY * 0.6, 2.4, 0, Math.PI * 2);
  ctx.arc(4.8 + lookX * 0.7, -3 + lookY * 0.6, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-5.4 + lookX * 0.7, -3.8 + lookY * 0.6, 0.9, 0, Math.PI * 2);
  ctx.arc(4.2 + lookX * 0.7, -3.8 + lookY * 0.6, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Bright orange beak
  ctx.fillStyle = '#F97316';
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(lookX * 1.45, 2 + lookY * 1.35, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function CrossyRoadGame({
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
}: CrossyRoadGameProps) {
  const myPlayer = useMemo(
    () => getCrossyRoadPlayer(state, myPlayerId) ?? state.players[0],
    [state, myPlayerId]
  );
  const opponent = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1] ?? state.players[0],
    [state.players, myPlayer?.id]
  );

  const isHost = snapshot.hostId === myPlayerId;
  const opponentIsBot = Boolean(opponent?.isBot);
  const shouldDriveBot = opponentIsBot && (mode === 'local' || isHost);
  const durationSec = state.durationSec || 45;

  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'bear');
  const oppAvatar = getAvatarById(opponent?.avatarId ?? 'cat');

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 410,
    h: 330,
  });
  const [botDifficulty, setBotDifficulty] = useState<CrossyBotDifficulty>('normal');
  const botDifficultyRef = useRef<CrossyBotDifficulty>('normal');
  useEffect(() => {
    botDifficultyRef.current = botDifficulty;
  }, [botDifficulty]);

  const [showRules, setShowRules] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<ReactionEvent[]>([]);
  const [callout, setCallout] = useState<CalloutRibbonState | null>(null);

  const [hud, setHud] = useState<LiveCrossyHud>({
    timeLeftSec: durationSec,
    myRow: 0,
    myScore: 0,
    myStars: 0,
    myFinished: false,
    myEndReason: null,
    oppRow: 0,
    oppScore: 0,
    oppStars: 0,
  });

  // 60fps simulation refs
  const myFrameRef = useRef<CrossyFrame>(createCrossyFrame(durationSec, state.seed));
  const botFrameRef = useRef<CrossyFrame>(createCrossyFrame(durationSec, state.seed));
  const sparksRef = useRef<CrossySpark[]>([]);
  const popupsRef = useRef<CrossyPopup[]>([]);
  const swipeStartRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const passedRivalRef = useRef(false);
  const myFinReportedRef = useRef(false);
  const botFinReportedRef = useRef(false);
  const syncAccumMsRef = useRef(0);
  const calloutKeyRef = useRef(1);
  const calloutTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const prevChatLenRef = useRef(snapshot.chat.length);
  const seenReactionIdsRef = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const celebrationRoundRef = useRef<number>(0);

  const stateRef = useRef(state);
  const onActionRef = useRef(onAction);
  const metaRef = useRef({
    myId: myPlayer?.id ?? myPlayerId,
    oppId: opponent?.id ?? '',
    oppEmoji: opponentIsBot ? '🤖' : oppAvatar.emoji,
    shouldDriveBot,
  });

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    onActionRef.current = onAction;
  }, [onAction]);
  useEffect(() => {
    metaRef.current = {
      myId: myPlayer?.id ?? myPlayerId,
      oppId: opponent?.id ?? '',
      oppEmoji: opponentIsBot ? '🤖' : oppAvatar.emoji,
      shouldDriveBot,
    };
  }, [myPlayer?.id, myPlayerId, opponent?.id, opponentIsBot, oppAvatar.emoji, shouldDriveBot]);

  const triggerCallout = useCallback((text: string, tone: 'gold' | 'rose' | 'cyan') => {
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    const key = calloutKeyRef.current++;
    setCallout({ key, text, tone });
    calloutTimerRef.current = window.setTimeout(() => {
      setCallout((prev) => (prev?.key === key ? null : prev));
    }, 1350);
  }, []);

  const spawnSparks = useCallback((x: number, row: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.45;
      const spd = 45 + Math.random() * 130;
      sparksRef.current.push({
        x,
        row,
        vx: Math.cos(ang) * spd,
        vRow: Math.sin(ang) * (spd / CROSSY_LANE_H),
        size: 2.3 + Math.random() * 3,
        color,
        life: 0.42 + Math.random() * 0.24,
        maxLife: 0.66,
      });
    }
    if (sparksRef.current.length > 96) {
      sparksRef.current.splice(0, sparksRef.current.length - 96);
    }
  }, []);

  const spawnPopup = useCallback((x: number, row: number, text: string, color: string) => {
    popupsRef.current.push({
      x,
      row,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
    if (popupsRef.current.length > 10) popupsRef.current.shift();
  }, []);

  const triggerPlayerHop = useCallback((dir: CrossyDirection) => {
    if (stateRef.current.phase !== 'playing' || myFrameRef.current.finished) return;
    const prev = myFrameRef.current;
    const next = hopCrossyPlayer(prev, dir);
    myFrameRef.current = next;
    if (next.events.some((e) => e.kind === 'hop')) {
      soundManager.playStone();
    }
  }, []);

  // Reset local simulation cleanly on new round / rematch
  useEffect(() => {
    myFrameRef.current = createCrossyFrame(durationSec, state.seed);
    botFrameRef.current = createCrossyFrame(durationSec, state.seed);
    sparksRef.current = [];
    popupsRef.current = [];
    passedRivalRef.current = false;
    myFinReportedRef.current = false;
    botFinReportedRef.current = false;
    syncAccumMsRef.current = 0;
    setHud({
      timeLeftSec: durationSec,
      myRow: 0,
      myScore: 0,
      myStars: 0,
      myFinished: false,
      myEndReason: null,
      oppRow: 0,
      oppScore: 0,
      oppStars: 0,
    });
  }, [state.roundNumber, state.seed, durationSec]);

  // Fit 520×420 arena cleanly inside stageRef (0 overflow on 844×390 & 667×375!)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(180, rect.width - 6);
      const availH = Math.max(160, rect.height - 6);
      const ratio = CROSSY_ARENA_W / CROSSY_ARENA_H;
      let w = availW;
      let h = w / ratio;
      if (h > availH) {
        h = availH;
        w = h * ratio;
      }
      setCanvasCssSize({ w: Math.floor(w), h: Math.floor(h) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Escape closes modals/drawers; Keyboard ↑/↓/←/→ / WASD / Space controls hop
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
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        triggerPlayerHop('up');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        triggerPlayerHop('down');
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        triggerPlayerHop('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        triggerPlayerHop('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerPlayerHop, showRules, showDrawer]);

  // Clear callout & copy-invite timers on unmount
  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  // Direct Canvas Tap-to-Hop-Forward & Directional Swipe!
  const handleCanvasPointerDown = useCallback((e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.phase !== 'playing' || myFrameRef.current.finished) return;
    swipeStartRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }, []);

  const handleCanvasPointerUp = useCallback(
    (e: ReactPointerEvent<HTMLCanvasElement>) => {
      const start = swipeStartRef.current;
      swipeStartRef.current = null;
      if (!start || start.id !== e.pointerId) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (Math.hypot(dx, dy) < 22) {
        triggerPlayerHop('up');
        return;
      }
      if (Math.abs(dx) > Math.abs(dy)) {
        triggerPlayerHop(dx > 0 ? 'right' : 'left');
      } else {
        triggerPlayerHop(dy < 0 ? 'up' : 'down');
      }
    },
    [triggerPlayerHop]
  );

  // Unread chat badge
  useEffect(() => {
    if (snapshot.chat.length > prevChatLenRef.current && (!showDrawer || drawerTab !== 'chat')) {
      setUnreadChat((c) => c + (snapshot.chat.length - prevChatLenRef.current));
    }
    prevChatLenRef.current = snapshot.chat.length;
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

  // Victory confetti
  useEffect(() => {
    if (state.phase === 'game_over' && celebrationRoundRef.current !== state.roundNumber) {
      celebrationRoundRef.current = state.roundNumber;
      if (state.winnerId === myPlayer?.id) {
        soundManager.playWin();
        void confetti({
          particleCount: 56,
          spread: 74,
          origin: { y: 0.58 },
          colors: ['#FACC15', '#34D399', '#38BDF8', '#FB7185'],
        });
      }
    }
  }, [state.phase, state.roundNumber, state.winnerId, myPlayer?.id]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // ============================================================================
  // Main 60fps iOS Canvas 2D Physics + Top-Down Render Loop
  // ============================================================================
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;

    const renderCanvas = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;

      // Enforce iOS 60fps DPR cap clamped to real CSS dimensions!
      const dpr = getCanvas2DMaxDpr();
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const frame = myFrameRef.current;
      const camRow = frame.cameraRow;

      // Opaque base fill
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, targetW, targetH);

      ctx.save();
      ctx.scale(targetW / CROSSY_ARENA_W, targetH / CROSSY_ARENA_H);

      // Build quick map of adjacent lane kinds for crisp road dividers
      const laneByRow = new Map<number, CrossyLane>();
      for (const l of frame.lanes) laneByRow.set(l.row, l);

      // 1. Draw Terrain Lanes (Grass, Asphalt Road, Turquoise River)
      for (const lane of frame.lanes) {
        const cy = rowToScreenY(lane.row, camRow);
        const topY = cy - CROSSY_LANE_H * 0.5;
        if (topY > CROSSY_ARENA_H + 12 || topY + CROSSY_LANE_H < -12) continue;

        if (lane.kind === 'grass') {
          ctx.fillStyle = lane.row % 2 === 0 ? '#4ADE80' : '#22C55E';
          ctx.fillRect(0, topY, CROSSY_ARENA_W, CROSSY_LANE_H + 0.6);

          // Subtle meadow flower accents
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
          for (let c = 0; c < frame.cols; c++) {
            if ((lane.row * 7 + c * 3) % 5 === 0 && !lane.treeCols.includes(c)) {
              const fx = colToCrossyX(c) + ((lane.row % 3) - 1) * 8;
              ctx.beginPath();
              ctx.arc(fx, cy + 5, 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (lane.kind === 'road') {
          ctx.fillStyle = lane.row % 2 === 0 ? '#1E293B' : '#273449';
          ctx.fillRect(0, topY, CROSSY_ARENA_W, CROSSY_LANE_H + 0.6);

          // Crisp road border curb & dashed yellow lane divider
          const above = laneByRow.get(lane.row + 1);
          if (above?.kind === 'road') {
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
            ctx.lineWidth = 2;
            ctx.setLineDash([16, 14]);
            ctx.beginPath();
            ctx.moveTo(0, topY);
            ctx.lineTo(CROSSY_ARENA_W, topY);
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
            ctx.fillRect(0, topY, CROSSY_ARENA_W, 2);
          }

          const below = laneByRow.get(lane.row - 1);
          if (below?.kind !== 'road') {
            ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
            ctx.fillRect(0, topY + CROSSY_LANE_H - 2, CROSSY_ARENA_W, 2);
          }
        } else {
          // Sparkling Turquoise River
          ctx.fillStyle = lane.row % 2 === 0 ? '#0284C7' : '#0369A1';
          ctx.fillRect(0, topY, CROSSY_ARENA_W, CROSSY_LANE_H + 0.6);

          // Gently drifting water ripple highlights
          const waveShift = ((nowSec * lane.speed * 0.45) % 80 + 80) % 80;
          ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
          for (let rx = -80; rx < CROSSY_ARENA_W + 80; rx += 80) {
            drawRoundedRectPath(ctx, rx + waveShift, cy - 8, 22, 3, 1.5);
            ctx.fill();
            drawRoundedRectPath(ctx, rx + waveShift + 36, cy + 6, 18, 3, 1.5);
            ctx.fill();
          }

          // Floating wooden logs
          for (const lg of lane.logs) {
            drawWoodenLog(ctx, lg, cy);
          }
        }
      }

      // 2. Rival Bot Live Lane Progress Line
      const liveOppRow = metaRef.current.shouldDriveBot
        ? botFrameRef.current.maxForwardRow
        : stateRef.current.players.find((p) => p.id === metaRef.current.oppId)?.maxRow ?? 0;

      if (liveOppRow > 0) {
        const oppY = rowToScreenY(liveOppRow, camRow);
        if (oppY >= 14 && oppY <= CROSSY_ARENA_H - 14) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(6, oppY - CROSSY_LANE_H * 0.42);
          ctx.lineTo(CROSSY_ARENA_W - 6, oppY - CROSSY_LANE_H * 0.42);
          ctx.stroke();
          ctx.setLineDash([]);

          drawRoundedRectPath(ctx, CROSSY_ARENA_W - 96, oppY - CROSSY_LANE_H * 0.42 - 10, 88, 20, 9);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fill();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.font = '800 11px system-ui, -apple-system, sans-serif';
          ctx.fillStyle = '#BAE6FD';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${metaRef.current.oppEmoji} Làn ${liveOppRow}`, CROSSY_ARENA_W - 52, oppY - CROSSY_LANE_H * 0.42);
          ctx.restore();
        } else if (oppY < 14) {
          const gap = Math.max(1, liveOppRow - frame.maxForwardRow);
          ctx.save();
          drawRoundedRectPath(ctx, CROSSY_ARENA_W - 110, 8, 102, 22, 10);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fill();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.font = '800 11px system-ui, -apple-system, sans-serif';
          ctx.fillStyle = '#7DD3FC';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`▲ ${metaRef.current.oppEmoji} +${gap} làn`, CROSSY_ARENA_W - 59, 19);
          ctx.restore();
        }
      }

      // 3. Floating Golden Heart Stars (+20đ)
      for (const star of frame.stars) {
        const sy = rowToScreenY(star.row, camRow);
        if (sy < -20 || sy > CROSSY_ARENA_H + 20) continue;
        drawHeartStar(ctx, star, sy, nowSec);
      }

      // 4. Draw Trees & Vehicles sorted back-to-front (highest row first for clean depth overlap!)
      const sortedLanes = [...frame.lanes].sort((a, b) => b.row - a.row);
      let playerDrawn = false;
      const playerGroundY = rowToScreenY(frame.playerRow, camRow);

      for (const lane of sortedLanes) {
        const cy = rowToScreenY(lane.row, camRow);
        if (cy < -34 || cy > CROSSY_ARENA_H + 34) continue;

        if (!playerDrawn && lane.row < frame.playerRow) {
          drawBouncingDuck(
            ctx,
            frame.playerX,
            playerGroundY,
            frame.facing,
            frame.hopping,
            frame.hopProgress,
            frame.squashSec,
            nowSec
          );
          playerDrawn = true;
        }

        if (lane.kind === 'grass') {
          for (const col of lane.treeCols) {
            drawTree(ctx, colToCrossyX(col), cy);
          }
        } else if (lane.kind === 'road') {
          for (const veh of lane.vehicles) {
            drawVehicle(ctx, veh, cy, lane.speed);
          }
        }
      }

      if (!playerDrawn) {
        drawBouncingDuck(
          ctx,
          frame.playerX,
          playerGroundY,
          frame.facing,
          frame.hopping,
          frame.hopProgress,
          frame.squashSec,
          nowSec
        );
      }

      // 5. Sparks (stars / water splash / crash burst)
      for (const sp of sparksRef.current) {
        const ratio = Math.max(0, sp.life / sp.maxLife);
        const sy = rowToScreenY(sp.row, camRow);
        ctx.globalAlpha = ratio;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sy, sp.size * (0.4 + ratio * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 6. Floating Score Popups
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '900 17px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pop of popupsRef.current) {
          const ratio = Math.max(0, pop.life / pop.maxLife);
          const sy = rowToScreenY(pop.row, camRow);
          ctx.globalAlpha = ratio;
          ctx.fillStyle = '#020617';
          ctx.fillText(pop.text, pop.x + 1.3, sy + 1.3);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, sy);
        }
        ctx.restore();
      }

      ctx.restore();
    };

    const tick = (nowMs: number) => {
      const dtMs = Math.min(45, Math.max(1, nowMs - lastTs));
      lastTs = nowMs;
      const dtSec = dtMs / 1000;

      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.x += sp.vx * dtSec;
        sp.row += sp.vRow * dtSec;
        sp.life -= dtSec;
        if (sp.life <= 0) sparksRef.current.splice(i, 1);
      }
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.row += 1.15 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      if (stateRef.current.phase === 'playing') {
        const nextMy = stepCrossyFrame(myFrameRef.current, dtSec);
        myFrameRef.current = nextMy;

        for (const ev of nextMy.events) {
          if (ev.kind === 'star') {
            soundManager.playCoin();
            spawnSparks(ev.x, ev.row, '#FDE047', 14);
            spawnPopup(ev.x, ev.row + 0.3, '⭐ +20đ!', '#FEF08A');
          } else if (ev.kind === 'advance') {
            if (ev.row % 10 === 0) {
              soundManager.playCorrect();
              triggerCallout(`🐥 ĐẠT MỐC ${ev.row} LÀN ĐƯỜNG!`, 'gold');
            }
          } else if (ev.kind === 'crash') {
            soundManager.playBigHit();
            spawnSparks(ev.x, ev.row, '#FB7185', 18);
            triggerCallout('🚗 ĐỤNG XE MẤT RỒI!', 'rose');
          } else if (ev.kind === 'splash') {
            soundManager.playAlert();
            spawnSparks(ev.x, ev.row, '#7DD3FC', 18);
            triggerCallout('🌊 RƠI XUỐNG SÔNG RỒI!', 'cyan');
          }
        }

        // Step live Rival Bot crossing in parallel!
        if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
          let bf = botFrameRef.current;
          const bHop = computeCrossyBotHop(bf, botDifficultyRef.current);
          if (bHop) bf = hopCrossyPlayer(bf, bHop);
          botFrameRef.current = stepCrossyFrame(bf, dtSec);
        }

        // Celebrate overtaking Rival Bot
        if (
          metaRef.current.shouldDriveBot &&
          !passedRivalRef.current &&
          nextMy.maxForwardRow >= 6 &&
          botFrameRef.current.maxForwardRow >= 4 &&
          nextMy.maxForwardRow > botFrameRef.current.maxForwardRow + 1
        ) {
          passedRivalRef.current = true;
          triggerCallout('🐥 VƯỢT MẶT ĐỐI THỦ!', 'cyan');
        }

        // Periodic live score sync (every 1.6s)
        syncAccumMsRef.current += dtMs;
        if (syncAccumMsRef.current >= 1600) {
          syncAccumMsRef.current = 0;
          if (!nextMy.finished) {
            void onActionRef.current({
              type: 'REPORT_SCORE',
              playerId: metaRef.current.myId,
              score: nextMy.score,
              maxRow: nextMy.maxForwardRow,
              starsCollected: nextMy.starsCollected,
            });
          }
          if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
            const bf = botFrameRef.current;
            void onActionRef.current({
              type: 'REPORT_SCORE',
              playerId: metaRef.current.oppId,
              score: bf.score,
              maxRow: bf.maxForwardRow,
              starsCollected: bf.starsCollected,
            });
          }
        }

        // Finalize crossing cleanly when crash/splash OR clock hits 0s
        if (nextMy.finished && !myFinReportedRef.current) {
          myFinReportedRef.current = true;
          if (metaRef.current.shouldDriveBot && !botFinReportedRef.current) {
            botFinReportedRef.current = true;
            const bf = botFrameRef.current;
            void onActionRef.current({
              type: 'FINISH_CROSSING',
              playerId: metaRef.current.oppId,
              score: bf.score,
              maxRow: bf.maxForwardRow,
              starsCollected: bf.starsCollected,
              endReason: bf.endReason ?? 'timeout',
            });
          }
          void onActionRef.current({
            type: 'FINISH_CROSSING',
            playerId: metaRef.current.myId,
            score: nextMy.score,
            maxRow: nextMy.maxForwardRow,
            starsCollected: nextMy.starsCollected,
            endReason: nextMy.endReason ?? 'timeout',
          });
        } else if (
          metaRef.current.shouldDriveBot &&
          botFrameRef.current.finished &&
          !botFinReportedRef.current
        ) {
          botFinReportedRef.current = true;
          const bf = botFrameRef.current;
          void onActionRef.current({
            type: 'FINISH_CROSSING',
            playerId: metaRef.current.oppId,
            score: bf.score,
            maxRow: bf.maxForwardRow,
            starsCollected: bf.starsCollected,
            endReason: bf.endReason ?? 'timeout',
          });
        }
      }

      renderCanvas(nowMs / 1000);

      // Sync lightweight React HUD at ~10Hz
      hudAccumMs += dtMs;
      if (hudAccumMs >= 100) {
        hudAccumMs = 0;
        const mf = myFrameRef.current;
        const oppState = stateRef.current.players.find((p) => p.id === metaRef.current.oppId);
        const oppScore = metaRef.current.shouldDriveBot
          ? Math.max(botFrameRef.current.score, oppState?.score ?? 0)
          : oppState?.score ?? 0;
        const oppRow = metaRef.current.shouldDriveBot
          ? Math.max(botFrameRef.current.maxForwardRow, oppState?.maxRow ?? 0)
          : oppState?.maxRow ?? 0;
        const oppStars = metaRef.current.shouldDriveBot
          ? Math.max(botFrameRef.current.starsCollected, oppState?.starsCollected ?? 0)
          : oppState?.starsCollected ?? 0;

        setHud({
          timeLeftSec: Math.ceil(mf.timeLeftSec),
          myRow: mf.maxForwardRow,
          myScore: mf.score,
          myStars: mf.starsCollected,
          myFinished: mf.finished,
          myEndReason: mf.endReason,
          oppRow,
          oppScore,
          oppStars,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [spawnPopup, spawnSparks, triggerCallout]);

  const handleCopyInvite = useCallback(() => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    void navigator.clipboard?.writeText(url);
    setCopiedInvite(true);
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => {
      copiedTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  }, [snapshot.roomCode, mode, customServerUrl]);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }, []);

  const handleChatSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const trimmed = chatText.trim();
      if (!trimmed) return;
      setChatText('');
      await onSendChat(trimmed);
    },
    [chatText, onSendChat]
  );

  const raceCap = Math.max(20, hud.myRow, hud.oppRow);
  const myPct = Math.min(100, Math.round((hud.myRow / raceCap) * 100));
  const oppPct = Math.min(100, Math.round((hud.oppRow / raceCap) * 100));
  const winnerPlayer = state.winnerId ? getCrossyRoadPlayer(state, state.winnerId) : undefined;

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
            🐥 <span className="hidden md:inline">Vượt Đường Đôi</span>
            <span className="md:hidden">Vượt Đường</span> #{snapshot.roomCode}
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
          <span className="text-rose-200 truncate max-w-[54px] sm:max-w-[84px]">
            {myAvatar.emoji} {myPlayer?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/30 text-amber-200 tabular-nums leading-none">
            {hud.myScore}
          </span>
          <span className="text-slate-400">–</span>
          <span className="px-1.5 py-0.5 rounded bg-sky-500/30 text-sky-200 tabular-nums leading-none">
            {hud.oppScore}
          </span>
          <span className="text-sky-200 truncate max-w-[54px] sm:max-w-[84px]">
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
            title="Luật chơi Vượt Đường Đôi"
            aria-label="Luật chơi Vượt Đường Đôi"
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
      {/* Zero-Scroll Landscape Traffic & River Crossing Arena + Ergonomic D-Pad */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Top-Down Crossy Road Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Sân Vượt Đường"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className="relative rounded-2xl overflow-hidden border-2 border-emerald-400/60 shadow-2xl bg-slate-900"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={() => {
                swipeStartRef.current = null;
              }}
              className="block w-full h-full touch-none select-none cursor-pointer"
              aria-label="Sân Vượt Đường Đôi 60fps"
            />

            {/* Top-Left Live Lane & Star Counter */}
            <div className="pointer-events-none absolute top-2 left-2 z-10 flex items-center gap-1">
              <span className="rounded-lg bg-slate-950/85 border border-emerald-300/45 px-2 py-0.5 text-[10px] sm:text-xs font-black text-emerald-200 tabular-nums">
                🐥 Làn {hud.myRow}
              </span>
              {hud.myStars > 0 && (
                <span className="rounded-lg bg-amber-500/90 px-1.5 py-0.5 text-[10px] sm:text-xs font-black text-slate-950 tabular-nums">
                  ⭐ ×{hud.myStars}
                </span>
              )}
            </div>

            {/* 1.35s Zero-Blur Dramatic Callout Ribbon */}
            {callout !== null && (
              <div
                key={callout.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-4 py-1.5 text-center font-black text-xs sm:text-base text-white shadow-2xl whitespace-nowrap anim-tile-pop ${
                  callout.tone === 'gold'
                    ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-emerald-500'
                    : callout.tone === 'cyan'
                    ? 'bg-gradient-to-r from-sky-500 to-indigo-500'
                    : 'bg-gradient-to-r from-rose-500 to-pink-500'
                }`}
              >
                {callout.text}
              </div>
            )}

            {/* Waiting for Partner Badge in Online PvP */}
            {state.phase === 'playing' && hud.myFinished && !shouldDriveBot && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 p-3">
                <div className="rounded-2xl bg-slate-900 border border-amber-400/50 px-4 py-3 text-center shadow-2xl">
                  <div className="text-sm sm:text-base font-black text-amber-200">
                    🐥 Đã vượt {hud.myRow} làn ({hud.myScore}đ)!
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

        {/* RIGHT HUD: Clock + Lane Race + Ergonomic D-Pad (▲ Tiến, ◀ ▼ ▶) + Reactions */}
        <section
          data-ui-slot="controls"
          data-ui-label="Bảng Điều Khiển"
          className="w-[186px] min-[740px]:w-[224px] lg:w-[258px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Countdown Clock + Peak Row */}
          <div className="shrink-0 rounded-xl bg-slate-900/90 border border-white/15 px-2.5 py-1 flex items-center justify-between">
            <div>
              <div className="text-[9px] uppercase tracking-wider font-extrabold text-amber-300">
                ⏱️ Thời gian
              </div>
              <div className="text-base sm:text-xl font-black tabular-nums leading-tight text-white">
                {hud.timeLeftSec}s
              </div>
            </div>
            <div className="text-right">
              <div className="text-[9px] uppercase font-bold text-emerald-300">Đã vượt</div>
              <div className="text-sm sm:text-lg font-black tabular-nums leading-tight text-amber-300">
                🐥 {hud.myRow} làn
              </div>
            </div>
          </div>

          {/* Live Rival Crossing Race Bars */}
          <div className="rounded-xl bg-slate-900/90 border border-white/15 p-1.5 sm:p-2 flex flex-col gap-1 shrink-0">
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold gap-1">
                <span className="text-rose-200 truncate">
                  {myAvatar.emoji} {myPlayer?.name}
                </span>
                <span className="text-amber-300 tabular-nums shrink-0">
                  {hud.myRow} làn · {hud.myScore}đ
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-400 transition-all duration-150"
                  style={{ width: `${myPct}%` }}
                />
              </div>
            </div>
            <div className="space-y-0.5 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between text-[10px] font-extrabold gap-1">
                <span className="text-sky-200 truncate">
                  {opponentIsBot ? '🤖' : oppAvatar.emoji} {opponent?.name}
                </span>
                <span className="text-sky-300 tabular-nums shrink-0">
                  {hud.oppRow} làn · {hud.oppScore}đ
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-150"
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
                  aria-label={`Chọn độ khó Bot ${DIFFICULTY_LABELS[diff]}`}
                  aria-pressed={botDifficulty === diff}
                  className={`rounded-lg py-0.5 text-[10px] font-extrabold transition-colors ${
                    botDifficulty === diff
                      ? 'bg-gradient-to-r from-emerald-400 to-amber-300 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          )}

          {/* Ergonomic D-Pad (▲ Tiến + ◀ ▼ ▶) */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1">
            <button
              type="button"
              disabled={state.phase !== 'playing' || hud.myFinished}
              onClick={() => triggerPlayerHop('up')}
              aria-label="Nhảy tiến lên"
              className="w-full h-9 sm:h-11 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-300 hover:brightness-110 active:scale-95 disabled:opacity-45 text-slate-950 font-black text-xs sm:text-sm touch-none select-none flex items-center justify-center gap-1 shadow-lg transition-transform"
            >
              ▲ Tiến
            </button>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                disabled={state.phase !== 'playing' || hud.myFinished}
                onClick={() => triggerPlayerHop('left')}
                aria-label="Sang trái"
                className="h-8 sm:h-10 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 disabled:opacity-45 border border-white/15 text-white font-black text-xs sm:text-sm touch-none select-none flex items-center justify-center transition-transform"
              >
                ◀
              </button>
              <button
                type="button"
                disabled={state.phase !== 'playing' || hud.myFinished}
                onClick={() => triggerPlayerHop('down')}
                aria-label="Lùi lại"
                className="h-8 sm:h-10 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 disabled:opacity-45 border border-white/15 text-white font-black text-xs sm:text-sm touch-none select-none flex items-center justify-center transition-transform"
              >
                ▼
              </button>
              <button
                type="button"
                disabled={state.phase !== 'playing' || hud.myFinished}
                onClick={() => triggerPlayerHop('right')}
                aria-label="Sang phải"
                className="h-8 sm:h-10 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 disabled:opacity-45 border border-white/15 text-white font-black text-xs sm:text-sm touch-none select-none flex items-center justify-center transition-transform"
              >
                ▶
              </button>
            </div>
            <div className="text-[9px] text-center font-semibold text-emerald-100/80 leading-tight">
              Chạm sân để tiến · Vuốt / phím ↑↓←→
            </div>
          </div>

          {/* Score Legend + 4 Quick Reactions */}
          <div className="flex flex-col gap-1 shrink-0">
            <div className="rounded-lg bg-slate-950/85 border border-white/10 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 flex items-center justify-between">
              <span>🐥 +10/làn</span>
              <span className="text-sky-300">🌊 Gỗ nổi</span>
              <span className="text-amber-300">⭐ +20đ</span>
            </div>
            <div className="rounded-xl bg-slate-900/85 border border-white/10 p-1 grid grid-cols-4 gap-1">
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

        {/* GAME OVER OVERLAY */}
        {state.phase === 'game_over' && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kết quả Vượt Đường Đôi"
            className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3"
          >
            <div className="w-full max-w-[372px] rounded-2xl bg-slate-900 border border-amber-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Là Vua Vượt Đường Số 1!'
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
                    🐥 {myPlayer?.maxRow ?? hud.myRow} làn · ⭐{' '}
                    {myPlayer?.starsCollected ?? hud.myStars}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-sky-400/35 p-2">
                  <div className="font-bold text-sky-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.score ?? hud.oppScore}đ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    🐥 {opponent?.maxRow ?? hud.oppRow} làn · ⭐{' '}
                    {opponent?.starsCollected ?? hud.oppStars}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Đua lại Vượt Đường Đôi"
                  onClick={() =>
                    void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-amber-400 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  Đua Lại!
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
          aria-label="Luật chơi Vượt Đường Đôi 60fps"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-400/40 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-amber-200">
                🐥 Luật Chơi Vượt Đường Đôi 60fps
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
                <strong className="text-emerald-300">1. Đua tiến xa trong {durationSec} giây:</strong>{' '}
                Chạm trực tiếp vào sân chơi (hoặc bấm <strong>▲ Tiến</strong>, vuốt 4 hướng, phím{' '}
                <strong>↑↓←→ / WASD / Space</strong>) để nhảy băng qua đường nhựa & dòng sông!
              </li>
              <li>
                <strong className="text-amber-300">2. Né xe & nhảy lên khúc gỗ:</strong> Chờ khoảng
                trống an toàn giữa các xe 🚗 trên đường nhựa, và nhảy trúng các khúc gỗ trôi ngang
                trên sông xanh 🌊 — đừng để gỗ trôi khỏi mép màn hình!
              </li>
              <li>
                <strong className="text-rose-300">3. Tính điểm:</strong> Mỗi làn đường tiến thêm
                cộng <strong>+10đ</strong>, gom mỗi <strong>Sao Tim ⭐</strong> cộng ngay{' '}
                <strong>+20đ</strong>. Ai đạt tổng điểm cao hơn sau chặng đua sẽ vô địch!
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
          aria-label="Bảng trò chuyện và nhật ký Vượt Đường Đôi"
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
                      ? 'bg-amber-400 text-slate-950'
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
                      Chưa có tin nhắn nào. Cổ vũ người thương băng qua sông an toàn nhé!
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
                    aria-label="Nhập tin nhắn trò chuyện"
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
