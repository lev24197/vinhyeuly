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
  RACER_ARENA_H,
  RACER_ARENA_W,
  RACER_BOOST_PADS,
  RACER_HALF_STRAIGHT,
  RACER_INNER_RADIUS,
  RACER_OUTER_RADIUS,
  RACER_START_X,
  RACER_TRACK_CX,
  RACER_TRACK_CY,
  computeCarRaceProgress,
  computeMiniRacerBotInput,
  createMiniRacerFrame,
  formatRaceTimeMs,
  getMiniRacerPlayer,
  getTrackSpinePoint,
  stepMiniRacerFrame,
  type MiniRacerAction,
  type MiniRacerBotDifficulty,
  type MiniRacerFrame,
  type MiniRacerState,
  type RacerCarState,
  type RacerPoint,
} from '../../../../../packages/shared/src/games/miniracer/index';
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

export interface MiniRacerGameProps {
  snapshot: RoomSnapshot;
  state: MiniRacerState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MiniRacerAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface CircuitBgCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface TireSkid {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

interface RacerSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface RacerPopup {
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

interface LiveRacerHud {
  elapsedMs: number;
  myLap: number;
  oppLap: number;
  speedKmh: number;
  nitroPct: number;
  nitroActive: boolean;
  position: 1 | 2;
  myFinished: boolean;
  myFinishMs: number | null;
}

const DIFFICULTY_LABELS: Record<MiniRacerBotDifficulty, string> = {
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

function buildTrackContourPoints(radius: number): RacerPoint[] {
  const leftX = RACER_TRACK_CX - RACER_HALF_STRAIGHT;
  const rightX = RACER_TRACK_CX + RACER_HALF_STRAIGHT;
  const pts: RacerPoint[] = [];

  // Bottom straight (left -> right)
  const segs = 22;
  for (let i = 0; i <= segs; i++) {
    const x = leftX + (rightX - leftX) * (i / segs);
    const sp = getTrackSpinePoint(x);
    pts.push({ x, y: sp.y + radius });
  }
  // Right semicircle (+pi/2 -> -pi/2)
  for (let i = 1; i < segs; i++) {
    const a = Math.PI * 0.5 - Math.PI * (i / segs);
    pts.push({
      x: rightX + Math.cos(a) * radius,
      y: RACER_TRACK_CY + Math.sin(a) * radius,
    });
  }
  // Top chicane (right -> left)
  for (let i = 0; i <= segs; i++) {
    const x = rightX - (rightX - leftX) * (i / segs);
    const sp = getTrackSpinePoint(x);
    pts.push({ x, y: sp.y - radius });
  }
  // Left semicircle (-pi/2 -> -3pi/2)
  for (let i = 1; i < segs; i++) {
    const a = -Math.PI * 0.5 - Math.PI * (i / segs);
    pts.push({
      x: leftX + Math.cos(a) * radius,
      y: RACER_TRACK_CY + Math.sin(a) * radius,
    });
  }

  return pts;
}

function traceClosedContour(ctx: CanvasRenderingContext2D, pts: readonly RacerPoint[]): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
}

function drawCheckeredCurb(
  ctx: CanvasRenderingContext2D,
  pts: readonly RacerPoint[],
  colorA: string,
  colorB: string,
  width: number
): void {
  ctx.save();
  ctx.lineWidth = width;
  ctx.lineCap = 'butt';
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    ctx.strokeStyle = i % 2 === 0 ? colorA : colorB;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function buildStaticCircuitCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / RACER_ARENA_W;
  const sy = height / RACER_ARENA_H;
  ctx.save();
  ctx.scale(sx, sy);

  // 1. Deep neon cyber-stadium background turf
  const bg = ctx.createLinearGradient(0, 0, RACER_ARENA_W, RACER_ARENA_H);
  bg.addColorStop(0, '#070C1F');
  bg.addColorStop(0.5, '#0D1530');
  bg.addColorStop(1, '#081026');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, RACER_ARENA_W, RACER_ARENA_H);

  // Subtle stadium cyber-grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 0; gx <= RACER_ARENA_W; gx += 34) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, RACER_ARENA_H);
  }
  for (let gy = 0; gy <= RACER_ARENA_H; gy += 34) {
    ctx.moveTo(0, gy);
    ctx.lineTo(RACER_ARENA_W, gy);
  }
  ctx.stroke();

  const outerGlowPts = buildTrackContourPoints(RACER_OUTER_RADIUS + 9);
  const outerCurbPts = buildTrackContourPoints(RACER_OUTER_RADIUS + 3);
  const outerRoadPts = buildTrackContourPoints(RACER_OUTER_RADIUS);
  const centerLinePts = buildTrackContourPoints((RACER_INNER_RADIUS + RACER_OUTER_RADIUS) * 0.5);
  const innerRoadPts = buildTrackContourPoints(RACER_INNER_RADIUS);
  const innerCurbPts = buildTrackContourPoints(RACER_INNER_RADIUS - 3);

  // 2. Outer neon guardrail halo + alternating Rose/White checkered racing curb
  traceClosedContour(ctx, outerGlowPts);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  drawCheckeredCurb(ctx, outerCurbPts, '#F43F5E', '#F8FAFC', 6);

  // 3. Asphalt tarmac surface
  const tarmac = ctx.createLinearGradient(0, 40, 0, RACER_ARENA_H - 20);
  tarmac.addColorStop(0, '#1E293B');
  tarmac.addColorStop(0.5, '#172033');
  tarmac.addColorStop(1, '#0F172A');
  traceClosedContour(ctx, outerRoadPts);
  ctx.fillStyle = tarmac;
  ctx.fill();

  // Crisp dashed center racing stripe
  traceClosedContour(ctx, centerLinePts);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 12]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4. Inner stadium infield island + checkered inner curb + neon trim
  const infield = ctx.createRadialGradient(
    RACER_TRACK_CX,
    RACER_TRACK_CY + 8,
    12,
    RACER_TRACK_CX,
    RACER_TRACK_CY + 8,
    180
  );
  infield.addColorStop(0, '#134E4A');
  infield.addColorStop(0.65, '#0F2942');
  infield.addColorStop(1, '#0B132B');
  traceClosedContour(ctx, innerRoadPts);
  ctx.fillStyle = infield;
  ctx.fill();

  drawCheckeredCurb(ctx, innerCurbPts, '#FB7185', '#FFFFFF', 5.5);

  traceClosedContour(ctx, innerRoadPts);
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Center infield studio emblem
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  drawRoundedRectPath(ctx, RACER_TRACK_CX - 76, RACER_TRACK_CY - 12, 152, 42, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.font = '900 13px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#BAE6FD';
  ctx.fillText('NEON DRIFT 60FPS', RACER_TRACK_CX, RACER_TRACK_CY + 4);
  ctx.font = '800 9px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#FDA4AF';
  ctx.fillText('3 VÒNG · ĂN THẢM VÀNG + NITRO', RACER_TRACK_CX, RACER_TRACK_CY + 20);

  // 5. Crisp Checkered Start / Finish Line across bottom straight
  const startSpine = getTrackSpinePoint(RACER_START_X);
  const lineTop = startSpine.y + RACER_INNER_RADIUS + 2;
  const lineBottom = startSpine.y + RACER_OUTER_RADIUS - 2;
  const sq = 8;
  const rows = Math.floor((lineBottom - lineTop) / sq);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#020617';
      ctx.fillRect(RACER_START_X - sq + c * sq, lineTop + r * sq, sq, sq);
    }
  }
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(RACER_START_X - sq, lineTop, sq * 2, rows * sq);

  // 6. 3 Glowing Golden Boost Chevron Pads on Asphalt
  for (const pad of RACER_BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.heading);

    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    drawRoundedRectPath(ctx, -22, -14, 44, 28, 7);
    ctx.fill();

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.8;
    drawRoundedRectPath(ctx, -19, -11, 38, 22, 6);
    ctx.stroke();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const cx of [-9, 1, 11]) {
      ctx.beginPath();
      ctx.moveTo(cx - 5, -7);
      ctx.lineTo(cx + 3, 0);
      ctx.lineTo(cx - 5, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
  return off;
}

function drawDriftKart(
  ctx: CanvasRenderingContext2D,
  car: RacerCarState,
  nowSec: number
): void {
  const isRose = car.side === 0;
  const primary = isRose ? '#FB7185' : '#22D3EE';
  const accent = isRose ? '#FDA4AF' : '#A5F3FC';
  const darkTrim = isRose ? '#9F1239' : '#0E7490';
  const boosting = car.nitroActive || car.boostTimerSec > 0;

  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);

  // Contact shadow ellipse
  ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 2.5, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Blazing twin Nitro / Boost exhaust flames!
  if (boosting) {
    const flameLen = 11 + Math.sin(nowSec * 42 + car.side) * 4.5;
    for (const fy of [-4.2, 4.2]) {
      ctx.fillStyle = car.nitroActive ? '#38BDF8' : '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-13, fy - 2.8);
      ctx.lineTo(-13 - flameLen, fy);
      ctx.lineTo(-13, fy + 2.8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-13, fy - 1.3);
      ctx.lineTo(-13 - flameLen * 0.55, fy);
      ctx.lineTo(-13, fy + 1.3);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 4 rubber tires (rear wider, front turn visually with steering!)
  ctx.fillStyle = '#090D16';
  drawRoundedRectPath(ctx, -11, -10.5, 7.5, 4, 1.5);
  ctx.fill();
  drawRoundedRectPath(ctx, -11, 6.5, 7.5, 4, 1.5);
  ctx.fill();

  for (const ty of [-8.5, 8.5]) {
    ctx.save();
    ctx.translate(7.5, ty);
    ctx.rotate(car.steerVisual * 0.35);
    ctx.fillStyle = '#090D16';
    drawRoundedRectPath(ctx, -3.5, -2, 7, 4, 1.5);
    ctx.fill();
    ctx.restore();
  }

  // Rear wing spoiler
  ctx.fillStyle = darkTrim;
  drawRoundedRectPath(ctx, -14.5, -9, 4.5, 18, 2);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(-14, -8, 1.8, 16);

  // Sleek aerodynamic wedge chassis
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(8, -7.5);
  ctx.lineTo(-11, -8);
  ctx.lineTo(-12, 8);
  ctx.lineTo(8, 7.5);
  ctx.closePath();
  ctx.fill();

  // Bright center racing stripe
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-8, -1.6, 20, 3.2);

  // Driver cockpit & helmet dome
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.ellipse(-1, 0, 5.2, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isRose ? '#FEF08A' : '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-1.5, 0, 3.1, 0, Math.PI * 2);
  ctx.fill();

  // Visor gleam
  ctx.fillStyle = '#0284C7';
  ctx.beginPath();
  ctx.arc(0.3, 0, 2.2, -0.7, 0.7);
  ctx.fill();

  ctx.restore();
}

export function MiniRacerGame({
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
}: MiniRacerGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const circuitCacheRef = useRef<CircuitBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 500,
    h: 324,
  });

  const totalLaps = state.totalLaps || state.settings.totalLaps;

  const myPlayer = useMemo(
    () => getMiniRacerPlayer(state, myPlayerId) ?? state.players[0],
    [state, myPlayerId]
  );
  const opponent = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1],
    [state.players, myPlayer?.id]
  );

  const isHost = snapshot.hostId === myPlayerId || mode === 'local';
  const opponentIsBot = Boolean(opponent?.isBot);
  const shouldDriveBot = opponentIsBot && isHost;

  const frameRef = useRef<MiniRacerFrame>(
    createMiniRacerFrame(myPlayer?.id ?? 'p1', opponent?.id ?? 'p2', totalLaps)
  );

  const keySteerRef = useRef<-1 | 0 | 1>(0);
  const btnSteerRef = useRef<-1 | 0 | 1>(0);
  const nitroHeldRef = useRef<boolean>(false);

  const skidsRef = useRef<TireSkid[]>([]);
  const sparksRef = useRef<RacerSpark[]>([]);
  const popupsRef = useRef<RacerPopup[]>([]);

  const myFinReportedRef = useRef<boolean>(false);
  const botFinReportedRef = useRef<boolean>(false);
  const roundKeyRef = useRef<string>('');

  const stateRef = useRef<MiniRacerState>(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [botDifficulty, setBotDifficulty] = useState<MiniRacerBotDifficulty>('normal');
  const botDifficultyRef = useRef<MiniRacerBotDifficulty>('normal');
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

  const metaRef = useRef({
    myId: myPlayer?.id ?? myPlayerId,
    oppId: opponent?.id ?? 'p2',
    shouldDriveBot,
    totalLaps,
  });
  metaRef.current = {
    myId: myPlayer?.id ?? myPlayerId,
    oppId: opponent?.id ?? 'p2',
    shouldDriveBot,
    totalLaps,
  };

  const [hud, setHud] = useState<LiveRacerHud>({
    elapsedMs: 0,
    myLap: 1,
    oppLap: 1,
    speedKmh: 0,
    nitroPct: 100,
    nitroActive: false,
    position: 1,
    myFinished: false,
    myFinishMs: null,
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
    const f = frameRef.current;
    const myCar = f.cars[0];
    const oppCar = f.cars[1];
    const myProg = computeCarRaceProgress(myCar);
    const oppProg = computeCarRaceProgress(oppCar);
    const oppState = stateRef.current.players.find((p) => p.id === metaRef.current.oppId);

    setHud({
      elapsedMs: f.elapsedMs,
      myLap: Math.min(f.totalLaps, myCar.lapsCompleted + 1),
      oppLap: metaRef.current.shouldDriveBot
        ? Math.min(f.totalLaps, oppCar.lapsCompleted + 1)
        : Math.min(f.totalLaps, (oppState?.lapsCompleted ?? 0) + 1),
      speedKmh: Math.round(myCar.speed * 0.62),
      nitroPct: Math.round(myCar.nitro),
      nitroActive: myCar.nitroActive,
      position: myProg >= oppProg ? 1 : 2,
      myFinished: myCar.finished,
      myFinishMs: myCar.finishMs,
    });
  }, []);

  // Reset track cleanly on every new round
  const roundKey = `${state.roundNumber}-${state.phase}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      frameRef.current = createMiniRacerFrame(
        metaRef.current.myId,
        metaRef.current.oppId,
        totalLaps
      );
      keySteerRef.current = 0;
      btnSteerRef.current = 0;
      nitroHeldRef.current = false;
      skidsRef.current = [];
      sparksRef.current = [];
      popupsRef.current = [];
      myFinReportedRef.current = false;
      botFinReportedRef.current = false;
      triggerCallout('🏁 ĐÈN XANH — XUẤT PHÁT!', 'cyan');
      syncHudSnapshot();
      roundKeyRef.current = roundKey;
    } else if (state.phase !== 'playing') {
      roundKeyRef.current = roundKey;
    }
  }, [roundKey, state.phase, totalLaps, syncHudSnapshot, triggerCallout]);

  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    };
  }, []);

  // Fit 680:440 track maximally inside stage without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = RACER_ARENA_W / RACER_ARENA_H;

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

  // Desktop keyboard steering (Left/Right or A/D, Space/Up/W for Nitro)
  useEffect(() => {
    const held = { left: false, right: false };
    const syncSteer = () => {
      keySteerRef.current = held.left && !held.right ? -1 : held.right && !held.left ? 1 : 0;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (stateRef.current.phase !== 'playing') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        held.left = true;
        syncSteer();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        held.right = true;
        syncSteer();
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        nitroHeldRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        held.left = false;
        syncSteer();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        held.right = false;
        syncSteer();
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        nitroHeldRef.current = false;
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
        particleCount: 95,
        spread: 76,
        origin: { y: 0.58 },
        colors: ['#FB7185', '#22D3EE', '#FACC15', '#34D399', '#FFFFFF'],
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

  // Unified 60fps Drift Circuit Simulation + Opaque Canvas 2D Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;
    let lastScrapeSoundMs = 0;

    const spawnSparks = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        if (sparksRef.current.length >= 40) break;
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 125;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 2.5 + Math.random() * 3,
          color,
          life: 0.28 + Math.random() * 0.18,
          maxLife: 0.46,
        });
      }
    };

    const spawnPopup = (x: number, y: number, text: string, color: string) => {
      popupsRef.current.push({
        x: Math.max(54, Math.min(RACER_ARENA_W - 54, x)),
        y: Math.max(28, y - 16),
        text,
        color,
        life: 0.85,
        maxLife: 0.85,
      });
    };

    const renderArena = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const frame = frameRef.current;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || RACER_ARENA_W));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || RACER_ARENA_H));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(
        1,
        Math.min(Math.floor(RACER_ARENA_W * maxDpr), Math.floor(cssW * maxDpr))
      );
      const targetH = Math.max(
        1,
        Math.min(Math.floor(RACER_ARENA_H * maxDpr), Math.floor(cssH * maxDpr))
      );

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        circuitCacheRef.current = null;
      }

      if (
        !circuitCacheRef.current ||
        circuitCacheRef.current.width !== targetW ||
        circuitCacheRef.current.height !== targetH
      ) {
        circuitCacheRef.current = {
          canvas: buildStaticCircuitCanvas(targetW, targetH),
          width: targetW,
          height: targetH,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit cached asphalt neon drift circuit
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(circuitCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / RACER_ARENA_W;
      const scaleY = targetH / RACER_ARENA_H;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      // 1. Drift Tire Skid Marks
      if (skidsRef.current.length > 0) {
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        for (const sk of skidsRef.current) {
          ctx.strokeStyle = `rgba(2, 6, 23, ${sk.alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(sk.x1, sk.y1);
          ctx.lineTo(sk.x2, sk.y2);
          ctx.stroke();
        }
      }

      // 2. Both Top-Down Drift Karts (Cyan Rival first, Rose Player on top)
      drawDriftKart(ctx, frame.cars[1], nowSec);
      drawDriftKart(ctx, frame.cars[0], nowSec);

      // 3. Boost / Wall Sparks
      for (const sp of sparksRef.current) {
        const ratio = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = ratio;
        ctx.fillStyle = sp.color;
        const sz = sp.size * (0.4 + ratio * 0.6);
        ctx.fillRect(sp.x - sz * 0.5, sp.y - sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 4. Floating Popups
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '900 18px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pop of popupsRef.current) {
          const ratio = Math.max(0, pop.life / pop.maxLife);
          ctx.globalAlpha = ratio;
          ctx.fillStyle = '#020617';
          ctx.fillText(pop.text, pop.x + 1.3, pop.y + 1.3);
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

      // Fade skid marks slowly
      for (let i = skidsRef.current.length - 1; i >= 0; i--) {
        skidsRef.current[i].alpha -= dtSec * 0.08;
        if (skidsRef.current[i].alpha <= 0.02) skidsRef.current.splice(i, 1);
      }

      // Step sparks & popups
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.x += sp.vx * dtSec;
        sp.y += sp.vy * dtSec;
        sp.vx *= 0.93;
        sp.vy *= 0.93;
        sp.life -= dtSec;
        if (sp.life <= 0) sparksRef.current.splice(i, 1);
      }
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 34 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      if (stateRef.current.phase === 'playing') {
        const prev = frameRef.current;
        const prevPos0 = { x: prev.cars[0].x, y: prev.cars[0].y, h: prev.cars[0].heading };
        const prevPos1 = { x: prev.cars[1].x, y: prev.cars[1].y, h: prev.cars[1].heading };

        const activeSteer: -1 | 0 | 1 =
          btnSteerRef.current !== 0 ? btnSteerRef.current : keySteerRef.current;
        const rivalInput = computeMiniRacerBotInput(prev.cars[1], botDifficultyRef.current);

        const next = stepMiniRacerFrame(
          prev,
          [{ steer: activeSteer, nitro: nitroHeldRef.current }, rivalInput],
          dtSec
        );
        frameRef.current = next;

        // Lay down twin rear tire skid marks whenever either kart drifts!
        const addSkids = (car: RacerCarState, prevPos: { x: number; y: number; h: number }) => {
          if (!car.drifting) return;
          const cos = Math.cos(car.heading);
          const sin = Math.sin(car.heading);
          const pCos = Math.cos(prevPos.h);
          const pSin = Math.sin(prevPos.h);
          for (const sideOff of [-6.5, 6.5]) {
            const x1 = prevPos.x - pCos * 9 - pSin * sideOff;
            const y1 = prevPos.y - pSin * 9 + pCos * sideOff;
            const x2 = car.x - cos * 9 - sin * sideOff;
            const y2 = car.y - sin * 9 + cos * sideOff;
            skidsRef.current.push({ x1, y1, x2, y2, alpha: 0.42 });
          }
          if (skidsRef.current.length > 100) {
            skidsRef.current.splice(0, skidsRef.current.length - 100);
          }
        };
        addSkids(next.cars[0], prevPos0);
        addSkids(next.cars[1], prevPos1);

        // Process race events
        for (const ev of next.events) {
          const isMe = ev.carId === metaRef.current.myId;
          if (ev.kind === 'boost_pad') {
            spawnSparks(ev.x, ev.y, '#FACC15', 10);
            if (isMe) {
              soundManager.playCoin();
              spawnPopup(ev.x, ev.y, '🔥 TĂNG TỐC!', '#FEF08A');
            }
          } else if (ev.kind === 'nitro_start' && isMe) {
            soundManager.playCorrect();
            spawnPopup(ev.x, ev.y, '⚡ NITRO!', '#67E8F9');
          } else if (ev.kind === 'wall_scrape') {
            spawnSparks(ev.x, ev.y, '#38BDF8', 4);
            if (isMe && nowMs - lastScrapeSoundMs > 180) {
              soundManager.playStone();
              lastScrapeSoundMs = nowMs;
            }
          } else if (ev.kind === 'lap_complete') {
            if (isMe) {
              soundManager.playBigHit();
              const nextLap = (ev.lap ?? 1) + 1;
              const isFinal = nextLap === next.totalLaps;
              triggerCallout(
                isFinal ? '🏁 VÒNG CUỐI! BỨT TỐC!' : `🏁 VÒNG ${nextLap}/${next.totalLaps}!`,
                isFinal ? 'gold' : 'cyan'
              );
              void onActionRef.current({
                type: 'REPORT_LAP',
                playerId: metaRef.current.myId,
                lapsCompleted: next.cars[0].lapsCompleted,
                elapsedMs: next.elapsedMs,
                bestLapMs: next.cars[0].bestLapMs ?? undefined,
              });
            } else if (metaRef.current.shouldDriveBot) {
              void onActionRef.current({
                type: 'REPORT_LAP',
                playerId: metaRef.current.oppId,
                lapsCompleted: next.cars[1].lapsCompleted,
                elapsedMs: next.elapsedMs,
                bestLapMs: next.cars[1].bestLapMs ?? undefined,
              });
            }
          } else if (ev.kind === 'race_finish') {
            if (isMe && !myFinReportedRef.current) {
              myFinReportedRef.current = true;
              soundManager.playBigHit();
              triggerCallout(
                `🏁 CÁN ĐÍCH ${formatRaceTimeMs(ev.finishMs ?? next.elapsedMs)}!`,
                'rose'
              );
              void onActionRef.current({
                type: 'FINISH_RACE',
                playerId: metaRef.current.myId,
                finishMs: ev.finishMs ?? Math.round(next.elapsedMs),
                bestLapMs: next.cars[0].bestLapMs ?? undefined,
              });

              // Fast-finish Rival Bot fairly if human crossed finish line first
              if (metaRef.current.shouldDriveBot && !botFinReportedRef.current) {
                let sim = next;
                let guard = 0;
                while (!sim.cars[1].finished && guard < 1800) {
                  const bIn = computeMiniRacerBotInput(sim.cars[1], botDifficultyRef.current);
                  sim = stepMiniRacerFrame(sim, [{ steer: 0, nitro: false }, bIn], 1 / 30);
                  guard++;
                }
                botFinReportedRef.current = true;
                const bFinish = sim.cars[1].finishMs ?? Math.round(sim.elapsedMs);
                void onActionRef.current({
                  type: 'FINISH_RACE',
                  playerId: metaRef.current.oppId,
                  finishMs: bFinish,
                  bestLapMs: sim.cars[1].bestLapMs ?? undefined,
                });
              }
            } else if (!isMe && metaRef.current.shouldDriveBot && !botFinReportedRef.current) {
              botFinReportedRef.current = true;
              void onActionRef.current({
                type: 'FINISH_RACE',
                playerId: metaRef.current.oppId,
                finishMs: ev.finishMs ?? Math.round(next.elapsedMs),
                bestLapMs: next.cars[1].bestLapMs ?? undefined,
              });
            }
          }
        }

        hudAccumMs += dtMs;
        if (hudAccumMs >= 100) {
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

  // Direct touch steering on left/right half of track canvas
  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    btnSteerRef.current = relX < 0.5 ? -1 : 1;
  };

  const handleCanvasPointerUp = () => {
    btnSteerRef.current = 0;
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
  const winnerPlayer = state.winnerId ? getMiniRacerPlayer(state, state.winnerId) : null;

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
            🏎️ <span className="hidden md:inline">Đua Xe Drift Mini</span>
            <span className="md:hidden">Drift Mini</span> #{snapshot.roomCode}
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
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-black leading-none ${
              hud.position === 1
                ? 'bg-amber-400 text-slate-950'
                : 'bg-cyan-500/30 text-cyan-200'
            }`}
          >
            {hud.position === 1 ? '1ST' : '2ND'}
          </span>
          <span className="text-rose-200 tabular-nums">
            Vòng {hud.myLap}/{totalLaps}
          </span>
          <span className="text-slate-400">·</span>
          <span className="text-amber-200 tabular-nums">
            {formatRaceTimeMs(hud.myFinishMs ?? hud.elapsedMs)}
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
            title="Luật chơi Đua Xe Drift Mini"
            aria-label="Luật chơi Đua Xe Drift Mini"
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
      {/* Main Zero-Scroll Landscape Drift Circuit + Steering Controls */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Neon Asphalt Circuit Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className={`relative rounded-2xl overflow-hidden border-2 shadow-2xl bg-[#070C1F] ${
              hud.nitroActive ? 'border-amber-300' : 'border-cyan-400/55'
            }`}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
              className="block w-full h-full touch-none select-none cursor-pointer"
              aria-label="Đường đua Đua Xe Drift Mini 60fps"
            />

            {/* 1.35s Zero-Blur Lap / Start Callout Ribbon */}
            {callout !== null && (
              <div
                key={callout.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-5 py-2 text-center font-black text-sm sm:text-lg text-white shadow-2xl whitespace-nowrap anim-tile-pop ${
                  callout.tone === 'gold'
                    ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500'
                    : callout.tone === 'cyan'
                    ? 'bg-gradient-to-r from-cyan-500 via-sky-500 to-indigo-500'
                    : 'bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500'
                }`}
              >
                {callout.text}
              </div>
            )}

            {/* Waiting for Partner Badge in PvP */}
            {state.phase === 'playing' && hud.myFinished && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 p-3">
                <div className="rounded-2xl bg-slate-900 border border-cyan-400/50 px-4 py-3 text-center shadow-2xl">
                  <div className="text-sm sm:text-base font-black text-amber-200">
                    🏁 Cán đích trong {formatRaceTimeMs(hud.myFinishMs ?? hud.elapsedMs)}!
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    Đang chờ {opponent?.name ?? 'đối thủ'} hoàn thành vòng cuối...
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

        {/* RIGHT HUD: Lap/Position + Speed/Nitro + Drift Steering Controls */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[186px] sm:w-[224px] lg:w-[258px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Lap + Position + Stopwatch Card */}
          <div className="shrink-0 rounded-xl bg-slate-900/90 border border-white/15 px-2.5 py-1.5 flex items-center justify-between">
            <div>
              <div className="text-[9px] uppercase tracking-wider font-extrabold text-cyan-300">
                🏁 Vòng {hud.myLap}/{totalLaps}
              </div>
              <div className="text-base sm:text-xl font-black tabular-nums leading-tight text-white">
                {formatRaceTimeMs(hud.myFinishMs ?? hud.elapsedMs)}
              </div>
            </div>
            <div className="text-right">
              <span
                className={`inline-block rounded-lg px-2 py-0.5 text-xs sm:text-sm font-black ${
                  hud.position === 1
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950'
                    : 'bg-cyan-500/25 border border-cyan-400/50 text-cyan-200'
                }`}
              >
                {hud.position === 1 ? '1ST' : '2ND'}
              </span>
              <div className="text-[9px] font-bold text-slate-400 tabular-nums mt-0.5">
                {hud.speedKmh} km/h
              </div>
            </div>
          </div>

          {/* Nitro Gauge + Rival Lap Status */}
          <div className="rounded-xl bg-slate-900/90 border border-white/15 p-2 flex flex-col gap-1.5 shrink-0">
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className={hud.nitroActive ? 'text-amber-300' : 'text-cyan-200'}>
                  ⚡ NITRO
                </span>
                <span className="tabular-nums text-amber-200">{hud.nitroPct}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${
                    hud.nitroActive
                      ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-cyan-300'
                      : 'bg-gradient-to-r from-cyan-500 to-amber-400'
                  }`}
                  style={{ width: `${hud.nitroPct}%` }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-[10px] font-bold pt-1 border-t border-white/10">
              <span className="text-rose-200 truncate">
                {myAvatar.emoji} V{hud.myLap}/{totalLaps}
              </span>
              <span className="text-cyan-200 truncate">
                {opponentIsBot ? '🤖' : oppAvatar.emoji} V{hud.oppLap}/{totalLaps}
              </span>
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
                      ? 'bg-gradient-to-r from-rose-400 to-amber-300 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          )}

          {/* Mobile Hold Drift Steering + Nitro Boost Controls */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Rẽ trái"
                onPointerDown={(e) => {
                  e.preventDefault();
                  btnSteerRef.current = -1;
                }}
                onPointerUp={() => {
                  if (btnSteerRef.current === -1) btnSteerRef.current = 0;
                }}
                onPointerCancel={() => {
                  if (btnSteerRef.current === -1) btnSteerRef.current = 0;
                }}
                onPointerLeave={() => {
                  if (btnSteerRef.current === -1) btnSteerRef.current = 0;
                }}
                className="touch-none select-none flex-1 h-11 sm:h-12 rounded-xl bg-slate-800/95 hover:bg-slate-700 active:scale-95 border border-white/20 text-xs sm:text-sm font-black text-white flex items-center justify-center gap-1"
              >
                ◀ Trái
              </button>
              <button
                type="button"
                aria-label="Rẽ phải"
                onPointerDown={(e) => {
                  e.preventDefault();
                  btnSteerRef.current = 1;
                }}
                onPointerUp={() => {
                  if (btnSteerRef.current === 1) btnSteerRef.current = 0;
                }}
                onPointerCancel={() => {
                  if (btnSteerRef.current === 1) btnSteerRef.current = 0;
                }}
                onPointerLeave={() => {
                  if (btnSteerRef.current === 1) btnSteerRef.current = 0;
                }}
                className="touch-none select-none flex-1 h-11 sm:h-12 rounded-xl bg-slate-800/95 hover:bg-slate-700 active:scale-95 border border-white/20 text-xs sm:text-sm font-black text-white flex items-center justify-center gap-1"
              >
                Phải ▶
              </button>
            </div>
            <button
              type="button"
              aria-label="Kích hoạt Nitro tăng tốc"
              onPointerDown={(e) => {
                e.preventDefault();
                nitroHeldRef.current = true;
              }}
              onPointerUp={() => {
                nitroHeldRef.current = false;
              }}
              onPointerCancel={() => {
                nitroHeldRef.current = false;
              }}
              onPointerLeave={() => {
                nitroHeldRef.current = false;
              }}
              className={`touch-none select-none w-full h-8 sm:h-10 rounded-xl font-black text-xs sm:text-sm active:scale-95 transition-transform flex items-center justify-center gap-1 ${
                hud.nitroActive
                  ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-cyan-300 text-slate-950'
                  : hud.nitroPct >= 16
                  ? 'bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950'
                  : 'bg-slate-800 border border-white/10 text-slate-400'
              }`}
            >
              ⚡ NITRO ({hud.nitroPct}%)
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
            <div className="w-full max-w-[376px] rounded-2xl bg-slate-900 border border-cyan-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Là Tay Đua Drift Số 1!'
                  : `${winnerPlayer?.name ?? 'Đối thủ'} Vô Địch Chặng Đua!`}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>

              <div className="my-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-950/85 border border-rose-400/35 p-2">
                  <div className="font-bold text-rose-300 truncate">{myPlayer?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {formatRaceTimeMs(myPlayer?.finishMs ?? hud.elapsedMs)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Best: {myPlayer?.bestLapMs ? formatRaceTimeMs(myPlayer.bestLapMs) : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-cyan-400/35 p-2">
                  <div className="font-bold text-cyan-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {formatRaceTimeMs(opponent?.finishMs ?? 0)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Best: {opponent?.bestLapMs ? formatRaceTimeMs(opponent.bestLapMs) : '—'}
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
                  Đua Lại!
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
                🏎️ Luật Chơi Đua Xe Drift Mini 60fps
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
                <strong className="text-cyan-300">1. Đua 3 vòng tốc độ:</strong> Xe tự động nhấn ga!
                Giữ <strong>◀ Trái / ▶ Phải</strong> (hoặc phím <strong>← → / A D</strong>, hoặc
                chạm nửa trái/phải sân đua) để cua drift mượt mà quanh đường đua!
              </li>
              <li>
                <strong className="text-amber-300">2. ⚡ NITRO &amp; Thảm Vàng:</strong> Giữ nút{' '}
                <strong>⚡ NITRO</strong> (hoặc phím <strong>Space</strong>) để bứt tốc! Cua drift
                tạo vệt lốp và chạy qua <strong>3 thảm mũi tên vàng</strong> sẽ nạp lại Nitro cực nhanh!
              </li>
              <li>
                <strong className="text-rose-300">3. Chống đi tắt &amp; Về đích:</strong> Cần vượt
                qua đủ 4 điểm kiểm soát quanh vòng đua trước khi qua vạch đích kẻ caro. Người hoàn
                thành <strong>{totalLaps} vòng</strong> trong thời gian <strong>NHANH NHẤT</strong> thắng!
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
                      Chưa có tin nhắn nào. Thách người thương đua drift không chạm tường nhé!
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
