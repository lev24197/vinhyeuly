import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  FLAPPY_BIRD_RADIUS,
  FLAPPY_BIRD_X,
  FLAPPY_GROUND_Y,
  FLAPPY_PIPE_WIDTH,
  FLAPPY_WORLD_HEIGHT,
  FLAPPY_WORLD_WIDTH,
  chooseFlappyBotFlap,
  createFlappyArenaFrame,
  flapFlappyBird,
  stepFlappyArenaFrame,
  type FlappyArenaFrame,
  type FlappyBotDifficulty,
  type FlappyDuelAction,
  type FlappyDuelState,
} from '../../../../../packages/shared/src/games/flappyduel/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RefreshCw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { getCanvas2DMaxDpr } from '../../three/quality';
import { GameChromeV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface FlappyDuelGameProps {
  snapshot: RoomSnapshot;
  state: FlappyDuelState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: FlappyDuelAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const STAGE_W = FLAPPY_WORLD_WIDTH; // 616
const STAGE_H = FLAPPY_WORLD_HEIGHT; // 380

interface FeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

interface SkyPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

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

function buildFlappySkyCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = STAGE_W;
  canvas.height = STAGE_H;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return canvas;

  // Sunset / Sakura sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, FLAPPY_GROUND_Y);
  sky.addColorStop(0, '#241136');
  sky.addColorStop(0.32, '#5E245C');
  sky.addColorStop(0.68, '#EC6A9E');
  sky.addColorStop(1, '#FDBA74');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  // Twinkling stars in upper twilight sky
  ctx.fillStyle = 'rgba(255, 248, 235, 0.72)';
  const stars = [
    [48, 28, 1.5],
    [118, 52, 1.2],
    [194, 24, 1.8],
    [262, 46, 1.2],
    [340, 22, 1.5],
    [422, 42, 1.8],
    [510, 26, 1.3],
    [572, 54, 1.6],
    [82, 82, 1.1],
    [306, 74, 1.2],
    [474, 72, 1.1],
  ];
  for (const [sx, sy, sr] of stars) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm glowing setting sun (pure radial gradient)
  const sunX = 468;
  const sunY = 186;
  const sunHalo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 118);
  sunHalo.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
  sunHalo.addColorStop(0.38, 'rgba(253, 186, 116, 0.42)');
  sunHalo.addColorStop(1, 'rgba(253, 186, 116, 0)');
  ctx.fillStyle = sunHalo;
  ctx.fillRect(sunX - 120, sunY - 120, 240, 240);

  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 32, 0, Math.PI * 2);
  ctx.fill();

  // Soft pastel horizon clouds
  const drawCloud = (cx: number, cy: number, s: number, alpha: number) => {
    ctx.fillStyle = `rgba(255, 241, 246, ${alpha})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 18 * s, 0, Math.PI * 2);
    ctx.arc(cx + 16 * s, cy - 5 * s, 21 * s, 0, Math.PI * 2);
    ctx.arc(cx + 35 * s, cy, 16 * s, 0, Math.PI * 2);
    ctx.arc(cx - 16 * s, cy + 2 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(96, 108, 1.0, 0.28);
  drawCloud(285, 86, 0.85, 0.24);
  drawCloud(520, 112, 1.1, 0.26);

  return canvas;
}

function drawParallaxHills(ctx: CanvasRenderingContext2D, distance: number) {
  // Far misty plum hills (0.2x scroll)
  const farOffset = (distance * 0.2) % 240;
  ctx.fillStyle = 'rgba(76, 29, 77, 0.52)';
  ctx.beginPath();
  ctx.moveTo(0, FLAPPY_GROUND_Y);
  for (let x = -240; x <= STAGE_W + 240; x += 240) {
    const bx = x - farOffset;
    ctx.quadraticCurveTo(bx + 120, FLAPPY_GROUND_Y - 102, bx + 240, FLAPPY_GROUND_Y);
  }
  ctx.lineTo(STAGE_W, FLAPPY_GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Near dusk sakura hills (0.45x scroll)
  const nearOffset = (distance * 0.45) % 180;
  ctx.fillStyle = 'rgba(131, 39, 91, 0.56)';
  ctx.beginPath();
  ctx.moveTo(0, FLAPPY_GROUND_Y);
  for (let x = -180; x <= STAGE_W + 180; x += 180) {
    const bx = x - nearOffset;
    ctx.quadraticCurveTo(bx + 90, FLAPPY_GROUND_Y - 62, bx + 180, FLAPPY_GROUND_Y);
  }
  ctx.lineTo(STAGE_W, FLAPPY_GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx: CanvasRenderingContext2D, distance: number) {
  // Meadow dirt base
  const dirtGrad = ctx.createLinearGradient(0, FLAPPY_GROUND_Y, 0, STAGE_H);
  dirtGrad.addColorStop(0, '#5C3A21');
  dirtGrad.addColorStop(1, '#3B2314');
  ctx.fillStyle = dirtGrad;
  ctx.fillRect(0, FLAPPY_GROUND_Y, STAGE_W, STAGE_H - FLAPPY_GROUND_Y);

  // Lush top emerald grass lip
  ctx.fillStyle = '#22C55E';
  ctx.fillRect(0, FLAPPY_GROUND_Y, STAGE_W, 11);

  // Scrolling diagonal grass chevrons
  const stripeStep = 28;
  const offset = distance % stripeStep;
  ctx.fillStyle = '#4ADE80';
  for (let x = -stripeStep; x <= STAGE_W + stripeStep; x += stripeStep) {
    const sx = x - offset;
    ctx.beginPath();
    ctx.moveTo(sx, FLAPPY_GROUND_Y);
    ctx.lineTo(sx + 13, FLAPPY_GROUND_Y);
    ctx.lineTo(sx + 6, FLAPPY_GROUND_Y + 11);
    ctx.lineTo(sx - 7, FLAPPY_GROUND_Y + 11);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp top grass highlight + bottom shadow border
  ctx.fillStyle = '#BBF7D0';
  ctx.fillRect(0, FLAPPY_GROUND_Y, STAGE_W, 2);
  ctx.fillStyle = '#15803D';
  ctx.fillRect(0, FLAPPY_GROUND_Y + 11, STAGE_W, 2.5);
}

function drawGlossyPipe(
  ctx: CanvasRenderingContext2D,
  x: number,
  gapY: number,
  gapHeight: number,
  pipeId: number
) {
  const w = FLAPPY_PIPE_WIDTH;
  const capW = w + 8;
  const capH = 18;
  const topH = Math.max(0, gapY - gapHeight * 0.5);
  const bottomY = gapY + gapHeight * 0.5;
  const bottomH = Math.max(0, FLAPPY_GROUND_Y - bottomY);

  // Alternate glossy emerald & sakura-rose pipes for couple arcade flair
  const isRosePipe = pipeId % 3 === 0;
  const bodyGrad = ctx.createLinearGradient(x, 0, x + w, 0);
  if (isRosePipe) {
    bodyGrad.addColorStop(0, '#FDA4AF');
    bodyGrad.addColorStop(0.26, '#F43F5E');
    bodyGrad.addColorStop(0.75, '#BE123C');
    bodyGrad.addColorStop(1, '#881337');
  } else {
    bodyGrad.addColorStop(0, '#86EFAC');
    bodyGrad.addColorStop(0.26, '#10B981');
    bodyGrad.addColorStop(0.75, '#047857');
    bodyGrad.addColorStop(1, '#064E3B');
  }

  const borderStroke = isRosePipe ? '#4C0519' : '#022C22';
  const shineColor = isRosePipe ? 'rgba(255, 228, 230, 0.45)' : 'rgba(220, 252, 231, 0.45)';

  // Top pipe shaft + cap
  if (topH > 0) {
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, 0, w, topH);
    ctx.fillStyle = shineColor;
    ctx.fillRect(x + 7, 0, 7, Math.max(0, topH - capH));
    ctx.strokeStyle = borderStroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, -2, w, topH + 2);

    const capY = Math.max(0, topH - capH);
    ctx.fillStyle = bodyGrad;
    drawRoundedRectPath(ctx, x - 4, capY, capW, capH, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = shineColor;
    ctx.fillRect(x + 4, capY + 2, 7, capH - 4);
  }

  // Bottom pipe shaft + cap
  if (bottomH > 0) {
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, bottomY, w, bottomH);
    ctx.fillStyle = shineColor;
    ctx.fillRect(x + 7, bottomY + capH, 7, Math.max(0, bottomH - capH));
    ctx.strokeStyle = borderStroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, bottomY, w, bottomH + 2);

    ctx.fillStyle = bodyGrad;
    drawRoundedRectPath(ctx, x - 4, bottomY, capW, capH, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = shineColor;
    ctx.fillRect(x + 4, bottomY + 2, 7, capH - 4);
  }
}

function drawGoldenHeartCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  nowSec: number
) {
  const bob = Math.sin(nowSec * 5.2 + x * 0.04) * 3.5;
  const cy = y + bob;
  const r = 11.5;

  // Outer golden coin rim
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner warm amber face
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(x, cy, r - 3, 0, Math.PI * 2);
  ctx.fill();

  // Tiny ruby heart inside coin
  ctx.fillStyle = '#FFE4E6';
  ctx.beginPath();
  ctx.moveTo(x, cy + 4.5);
  ctx.bezierCurveTo(x - 6, cy + 0.5, x - 5.5, cy - 4.5, x, cy - 1.5);
  ctx.bezierCurveTo(x + 5.5, cy - 4.5, x + 6, cy + 0.5, x, cy + 4.5);
  ctx.fill();
}

function drawKawaiiBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vy: number,
  wingPhase: number,
  isRosePlayer: boolean,
  alive: boolean,
  alpha: number,
  tag?: string
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Mini overhead tag for rival ghost bird
  if (tag) {
    ctx.font = 'bold 9px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = isRosePlayer ? '#FFE4E6' : '#BAE6FD';
    ctx.fillText(tag, 0, -FLAPPY_BIRD_RADIUS - 4);
  }

  const tilt = clamp(vy * 0.0021, -0.45, 0.92);
  ctx.rotate(tilt);

  const r = FLAPPY_BIRD_RADIUS;

  // Tail feather
  ctx.fillStyle = isRosePlayer ? '#BE123C' : '#0284C7';
  ctx.beginPath();
  ctx.moveTo(-r + 2, -2);
  ctx.lineTo(-r - 8, -7);
  ctx.lineTo(-r - 6, 4);
  ctx.closePath();
  ctx.fill();

  // Glossy plump bird body
  const bodyGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 2, 0, 0, r);
  if (isRosePlayer) {
    bodyGrad.addColorStop(0, '#FDA4AF');
    bodyGrad.addColorStop(0.55, '#FF4D8D');
    bodyGrad.addColorStop(1, '#9F1239');
  } else {
    bodyGrad.addColorStop(0, '#BAE6FD');
    bodyGrad.addColorStop(0.55, '#0EA5E9');
    bodyGrad.addColorStop(1, '#0369A1');
  }
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.12, r * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isRosePlayer ? '#FFE4E6' : '#E0F2FE';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Soft cream tummy belly
  ctx.fillStyle = isRosePlayer ? 'rgba(255, 241, 242, 0.72)' : 'rgba(224, 242, 254, 0.72)';
  ctx.beginPath();
  ctx.ellipse(2, r * 0.36, r * 0.62, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated flapping wing
  const wingTilt = Math.sin(wingPhase * Math.PI) * 0.9 - 0.25;
  ctx.save();
  ctx.translate(-3, 2);
  ctx.rotate(wingTilt);
  ctx.fillStyle = isRosePlayer ? '#FECDD3' : '#7DD3FC';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8.5, 5.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isRosePlayer ? '#9F1239' : '#0369A1';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Cute golden beak
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(r * 0.92, -3);
  ctx.lineTo(r + 8, 1);
  ctx.lineTo(r * 0.9, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Big glossy eye (or cute dizzy X on crash)
  const ex = r * 0.38;
  const ey = -r * 0.26;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ex, ey, 4.8, 0, Math.PI * 2);
  ctx.fill();

  if (alive) {
    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.arc(ex + 1.3, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex + 0.5, ey - 1, 1.0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ex - 2.5, ey - 2.5);
    ctx.lineTo(ex + 2.5, ey + 2.5);
    ctx.moveTo(ex + 2.5, ey - 2.5);
    ctx.lineTo(ex - 2.5, ey + 2.5);
    ctx.stroke();
  }

  // Rosy cheek blush
  ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
  ctx.beginPath();
  ctx.ellipse(ex - 1, ey + 5.5, 3.2, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function FlappyDuelGame({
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
}: FlappyDuelGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1] ?? state.players[0],
    [state.players, myPlayer?.id]
  );
  const isLocalHotseat = mode === 'local' && Boolean(rivalPlayer && !rivalPlayer.isBot);

  const [botDifficulty, setBotDifficulty] = useState<FlappyBotDifficulty>('medium');
  const [startedUi, setStartedUi] = useState(false);
  const [liveMyPipes, setLiveMyPipes] = useState(0);
  const [liveMyScore, setLiveMyScore] = useState(0);
  const [liveRivalScore, setLiveRivalScore] = useState(0);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<ReactionEvent[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const skyCacheRef = useRef<HTMLCanvasElement | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const myPlayerRef = useRef(myPlayer);
  myPlayerRef.current = myPlayer;
  const rivalPlayerRef = useRef(rivalPlayer);
  rivalPlayerRef.current = rivalPlayer;
  const difficultyRef = useRef(botDifficulty);
  difficultyRef.current = botDifficulty;
  const startedUiRef = useRef(false);

  const simRef = useRef<{
    frame: FlappyArenaFrame;
    particles: FeatherParticle[];
    popups: SkyPopup[];
    myCrashSent: boolean;
    rivalCrashSent: boolean;
    myFinishSent: boolean;
    rivalFinishSent: boolean;
    lastReportedMyPipes: number;
    lastReportedMyCoins: number;
    lastReportedRivalPipes: number;
    lastReportedRivalCoins: number;
    nowSec: number;
  }>({
    frame: createFlappyArenaFrame(
      state.seed,
      [myPlayer?.id ?? 'p1', rivalPlayer?.id ?? 'p2'],
      state.settings.targetPipes
    ),
    particles: [],
    popups: [],
    myCrashSent: false,
    rivalCrashSent: false,
    myFinishSent: false,
    rivalFinishSent: false,
    lastReportedMyPipes: 0,
    lastReportedMyCoins: 0,
    lastReportedRivalPipes: 0,
    lastReportedRivalCoins: 0,
    nowSec: 0,
  });

  const resetArena = useCallback(() => {
    const cur = stateRef.current;
    const meId = myPlayerRef.current?.id ?? 'p1';
    const rivId = rivalPlayerRef.current?.id ?? 'p2';
    const sim = simRef.current;
    sim.frame = createFlappyArenaFrame(cur.seed, [meId, rivId], cur.settings.targetPipes);
    sim.particles = [];
    sim.popups = [];
    sim.myCrashSent = false;
    sim.rivalCrashSent = false;
    sim.myFinishSent = false;
    sim.rivalFinishSent = false;
    sim.lastReportedMyPipes = 0;
    sim.lastReportedMyCoins = 0;
    sim.lastReportedRivalPipes = 0;
    sim.lastReportedRivalCoins = 0;
    startedUiRef.current = false;
    setStartedUi(false);
    setLiveMyPipes(0);
    setLiveMyScore(0);
    setLiveRivalScore(0);
  }, []);

  // Safe round/rematch reset guard (never resets mid-flight on REPORT_FLIGHT!)
  const initializedRef = useRef(false);
  const prevPhaseRef = useRef(state.phase);
  const prevRoundRef = useRef(state.roundNumber);
  const prevSeedRef = useRef(state.seed);
  const lastRematchTsRef = useRef(0);

  useEffect(() => {
    const rematchTs = state.lastEvent?.type === 'rematch' ? state.lastEvent.timestamp : 0;
    const isNewRematch = rematchTs > 0 && rematchTs !== lastRematchTsRef.current;
    const enteredPlaying = prevPhaseRef.current !== 'playing' && state.phase === 'playing';
    const roundOrSeedChanged =
      state.roundNumber !== prevRoundRef.current || state.seed !== prevSeedRef.current;

    if (!initializedRef.current || isNewRematch || enteredPlaying || roundOrSeedChanged) {
      initializedRef.current = true;
      if (isNewRematch) lastRematchTsRef.current = rematchTs;
      if (state.phase === 'playing') {
        resetArena();
      }
    }

    prevPhaseRef.current = state.phase;
    prevRoundRef.current = state.roundNumber;
    prevSeedRef.current = state.seed;
  }, [state.phase, state.roundNumber, state.seed, state.lastEvent, resetArena]);

  // Victory celebration confetti + sound
  const prevWinnerRef = useRef<string | null>(null);
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId && prevWinnerRef.current !== state.winnerId) {
      prevWinnerRef.current = state.winnerId;
      if (state.winnerId === myPlayer?.id) {
        soundManager.playWin();
        confetti({ particleCount: 85, spread: 70, origin: { y: 0.58 } });
      } else {
        soundManager.playAlert();
      }
    } else if (state.phase === 'playing') {
      prevWinnerRef.current = null;
    }
  }, [state.phase, state.winnerId, myPlayer?.id]);

  // Floating reactions listener
  const lastReactionIdRef = useRef<string | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);
  useEffect(() => {
    const reactions = snapshot.recentReactions;
    if (!reactions || reactions.length === 0) return;
    const latest = reactions[reactions.length - 1];
    if (latest.id === lastReactionIdRef.current) return;
    lastReactionIdRef.current = latest.id;
    soundManager.playReaction();
    setFloatingReactions((prev) => [...prev.slice(-6), latest]);
    const timer = window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((item) => item.id !== latest.id));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  // Fullscreen state
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const spawnBurst = useCallback(
    (x: number, y: number, color: string, count: number, spread = 130) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i += 1) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const spd = 38 + Math.random() * spread;
        sim.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd - 30,
          vy: Math.sin(ang) * spd - 20,
          r: 2.2 + Math.random() * 2.8,
          color,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.2,
        });
      }
      if (sim.particles.length > 90) {
        sim.particles.splice(0, sim.particles.length - 90);
      }
    },
    []
  );

  const performFlap = useCallback(
    (birdIndex: 0 | 1 = 0) => {
      if (stateRef.current.phase !== 'playing') return;
      const sim = simRef.current;
      const wasStarted = sim.frame.started;
      if (!sim.frame.birds[birdIndex].alive) return;

      sim.frame = flapFlappyBird(sim.frame, birdIndex);
      // When human takes their first flap, launch the rival ghost bird cleanly too!
      if (!wasStarted && birdIndex === 0 && sim.frame.birds[1].alive) {
        sim.frame = flapFlappyBird(sim.frame, 1);
      }
      if (!startedUiRef.current) {
        startedUiRef.current = true;
        setStartedUi(true);
      }

      const bird = sim.frame.birds[birdIndex];
      spawnBurst(
        FLAPPY_BIRD_X - 8,
        bird.y + 4,
        birdIndex === 0 ? '#FDA4AF' : '#7DD3FC',
        5,
        75
      );
      soundManager.playStone();
    },
    [spawnBurst]
  );

  // Keyboard support (Escape closes modals; Space / ArrowUp / W for P1; K for P2 in local hot-seat)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRules) {
          e.preventDefault();
          setShowRules(false);
          return;
        }
        if (showChat) {
          e.preventDefault();
          setShowChat(false);
          return;
        }
      }
      if (showRules || showChat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space' || e.key === 'w' || e.key === 'W' || (!isLocalHotseat && e.key === 'ArrowUp')) {
        e.preventDefault();
        performFlap(0);
      } else if (isLocalHotseat && (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        performFlap(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLocalHotseat, performFlap, showRules, showChat]);

  // Responsive Canvas 2D DPR sizing clamped to real CSS rect via ResizeObserver
  useEffect(() => {
    const canvas = canvasRef.current;
    const box = canvasBoxRef.current;
    if (!canvas || !box) return;

    const resize = () => {
      const rect = box.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const scale = Math.min(rect.width / STAGE_W, rect.height / STAGE_H);
      const cssW = Math.max(120, Math.floor(STAGE_W * scale));
      const cssH = Math.max(90, Math.floor(STAGE_H * scale));
      const dpr = getCanvas2DMaxDpr();

      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    window.addEventListener('resize', resize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Main 60fps requestAnimationFrame Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    if (!skyCacheRef.current) {
      skyCacheRef.current = buildFlappySkyCanvas();
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (nowMs: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.036, Math.max(0.001, (nowMs - lastTs) / 1000));
      lastTs = nowMs;

      const sim = simRef.current;
      sim.nowSec += dt;
      const curState = stateRef.current;
      const me = myPlayerRef.current;
      const rival = rivalPlayerRef.current;

      if (curState.phase === 'playing') {
        // Predictive Bot Ghost Bird AI (or smooth autopilot mirror in online human mode)
        if (sim.frame.started && sim.frame.birds[1].alive) {
          if (rival?.isBot) {
            if (chooseFlappyBotFlap(sim.frame, difficultyRef.current, 1)) {
              sim.frame = flapFlappyBird(sim.frame, 1);
            }
          } else if (!isLocalHotseat) {
            if (chooseFlappyBotFlap(sim.frame, 'hard', 1)) {
              sim.frame = flapFlappyBird(sim.frame, 1);
            }
          }
        }

        const stepRes = stepFlappyArenaFrame(sim.frame, dt);
        sim.frame = stepRes.frame;

        for (const ev of stepRes.events) {
          if (ev.birdIndex === 0) {
            if (ev.type === 'pipe_pass') {
              soundManager.playCorrect();
              sim.popups.push({
                x: FLAPPY_BIRD_X + 16,
                y: ev.y - 16,
                text: '+1 ✨',
                color: '#FEF08A',
                life: 0,
                maxLife: 0.72,
              });
            } else if (ev.type === 'coin') {
              soundManager.playBigHit();
              spawnBurst(ev.x, ev.y, '#FACC15', 10, 120);
              sim.popups.push({
                x: ev.x,
                y: ev.y - 10,
                text: '+2 💖',
                color: '#FDE047',
                life: 0,
                maxLife: 0.88,
              });
            } else if (ev.type === 'crash' && !sim.myCrashSent && me) {
              sim.myCrashSent = true;
              soundManager.playAlert();
              spawnBurst(ev.x, ev.y, '#FB7185', 14, 160);
              const b0 = sim.frame.birds[0];
              void onActionRef.current({
                type: 'PLAYER_CRASH',
                playerId: me.id,
                pipesCleared: b0.pipesCleared,
                coins: b0.coins,
                score: b0.score,
              });
            } else if (ev.type === 'finish' && !sim.myFinishSent && me) {
              sim.myFinishSent = true;
              const b0 = sim.frame.birds[0];
              void onActionRef.current({
                type: 'REPORT_FLIGHT',
                playerId: me.id,
                pipesCleared: b0.pipesCleared,
                coins: b0.coins,
                score: b0.score,
              });
            }
          } else if (ev.birdIndex === 1 && (rival?.isBot || isLocalHotseat) && rival) {
            if (ev.type === 'coin') {
              spawnBurst(ev.x, ev.y, '#7DD3FC', 6, 95);
            } else if (ev.type === 'crash' && !sim.rivalCrashSent) {
              sim.rivalCrashSent = true;
              spawnBurst(ev.x, ev.y, '#38BDF8', 12, 145);
              const b1 = sim.frame.birds[1];
              void onActionRef.current({
                type: 'PLAYER_CRASH',
                playerId: rival.id,
                pipesCleared: b1.pipesCleared,
                coins: b1.coins,
                score: b1.score,
              });
            } else if (ev.type === 'finish' && !sim.rivalFinishSent) {
              sim.rivalFinishSent = true;
              const b1 = sim.frame.birds[1];
              void onActionRef.current({
                type: 'REPORT_FLIGHT',
                playerId: rival.id,
                pipesCleared: b1.pipesCleared,
                coins: b1.coins,
                score: b1.score,
              });
            }
          }
        }

        // Report flight milestones whenever pipes/coins increment
        const b0 = sim.frame.birds[0];
        if (
          me &&
          b0.alive &&
          !sim.myFinishSent &&
          (b0.pipesCleared > sim.lastReportedMyPipes || b0.coins > sim.lastReportedMyCoins)
        ) {
          sim.lastReportedMyPipes = b0.pipesCleared;
          sim.lastReportedMyCoins = b0.coins;
          setLiveMyPipes(b0.pipesCleared);
          setLiveMyScore(b0.score);
          void onActionRef.current({
            type: 'REPORT_FLIGHT',
            playerId: me.id,
            pipesCleared: b0.pipesCleared,
            coins: b0.coins,
            score: b0.score,
          });
        }

        const b1 = sim.frame.birds[1];
        if (
          rival &&
          (rival.isBot || isLocalHotseat) &&
          b1.alive &&
          !sim.rivalFinishSent &&
          (b1.pipesCleared > sim.lastReportedRivalPipes || b1.coins > sim.lastReportedRivalCoins)
        ) {
          sim.lastReportedRivalPipes = b1.pipesCleared;
          sim.lastReportedRivalCoins = b1.coins;
          setLiveRivalScore(b1.score);
          void onActionRef.current({
            type: 'REPORT_FLIGHT',
            playerId: rival.id,
            pipesCleared: b1.pipesCleared,
            coins: b1.coins,
            score: b1.score,
          });
        }
      }

      // Update particles & floating popups
      for (let i = sim.particles.length - 1; i >= 0; i -= 1) {
        const p = sim.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          sim.particles.splice(i, 1);
          continue;
        }
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      for (let i = sim.popups.length - 1; i >= 0; i -= 1) {
        const pop = sim.popups[i];
        pop.life += dt;
        pop.y -= 32 * dt;
        if (pop.life >= pop.maxLife) {
          sim.popups.splice(i, 1);
        }
      }

      // Render 60fps scene
      ctx.setTransform(canvas.width / STAGE_W, 0, 0, canvas.height / STAGE_H, 0, 0);

      if (skyCacheRef.current) {
        ctx.drawImage(skyCacheRef.current, 0, 0);
      }

      drawParallaxHills(ctx, sim.frame.distance);

      // Glossy pipes & golden Heart Coins
      const meId = sim.frame.birds[0].id;
      for (let i = 0; i < sim.frame.pipes.length; i += 1) {
        const pipe = sim.frame.pipes[i];
        drawGlossyPipe(ctx, pipe.x, pipe.gapY, pipe.gapHeight, pipe.id);
        if (pipe.hasCoin && !pipe.coinCollectedBy[meId]) {
          drawGoldenHeartCoin(
            ctx,
            pipe.x + FLAPPY_PIPE_WIDTH * 0.5,
            pipe.gapY + pipe.coinOffsetY,
            sim.nowSec
          );
        }
      }

      drawGround(ctx, sim.frame.distance);

      // Draw translucent Cyan Ghost Rival Bird first so Player Rose Bird pops crisply on top
      const b1 = sim.frame.birds[1];
      if (b1 && (b1.alive || sim.frame.started)) {
        drawKawaiiBird(
          ctx,
          FLAPPY_BIRD_X - 6,
          b1.y,
          b1.vy,
          b1.wingPhase,
          false,
          b1.alive,
          b1.alive ? 0.72 : 0.35,
          rival?.isBot ? '🤖 Bot' : `💙 ${rival?.name?.slice(0, 8) ?? 'Đối thủ'}`
        );
      }

      // Draw Player Rose Bird
      const b0 = sim.frame.birds[0];
      if (b0) {
        drawKawaiiBird(
          ctx,
          FLAPPY_BIRD_X,
          b0.y,
          b0.vy,
          b0.wingPhase,
          true,
          b0.alive,
          1.0
        );
      }

      // Particles
      for (let i = 0; i < sim.particles.length; i += 1) {
        const p = sim.particles[i];
        ctx.save();
        ctx.globalAlpha = clamp(1 - p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Popups
      for (let i = 0; i < sim.popups.length; i += 1) {
        const pop = sim.popups[i];
        ctx.save();
        ctx.globalAlpha = clamp(1 - pop.life / pop.maxLife, 0, 1);
        ctx.font = '900 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(30, 10, 35, 0.85)';
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // Crisp HUD race badge in top-center of sky
      ctx.fillStyle = 'rgba(26, 11, 46, 0.62)';
      drawRoundedRectPath(ctx, STAGE_W * 0.5 - 92, 10, 184, 24, 12);
      ctx.fill();
      ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FEF08A';
      ctx.fillText(
        `🐥 ${b0.pipesCleared}/${sim.frame.targetPipes} ống · 💖 ${b0.score}đ`,
        STAGE_W * 0.5,
        22
      );
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isLocalHotseat, spawnBurst]);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      if (isLocalHotseat) {
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
        performFlap(relX > 0.55 ? 1 : 0);
        return;
      }
      performFlap(0);
    },
    [isLocalHotseat, performFlap]
  );

  const handleCopyInvite = useCallback(() => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => {
      copiedTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  }, [snapshot.roomCode, mode, customServerUrl]);

  const handleSendChatSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const text = chatInput.trim();
      if (!text) return;
      setChatInput('');
      await onSendChat(text);
    },
    [chatInput, onSendChat]
  );

  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'peach');
  const rivalAvatar = getAvatarById(rivalPlayer?.avatarId ?? 'bunny');
  const displayMyPipes = Math.max(myPlayer?.pipesCleared ?? 0, liveMyPipes);
  const displayMyScore = Math.max(myPlayer?.score ?? 0, liveMyScore);
  const displayRivalScore = Math.max(rivalPlayer?.score ?? 0, liveRivalScore);
  const myPct = clamp(
    Math.round((displayMyPipes / Math.max(1, state.settings.targetPipes)) * 100),
    0,
    100
  );
  const rivalPct = clamp(
    Math.round(((rivalPlayer?.pipesCleared ?? 0) / Math.max(1, state.settings.targetPipes)) * 100),
    0,
    100
  );
  const roundWinner = state.players.find((p) => p.id === state.roundWinnerId);
  const matchWinner = state.players.find((p) => p.id === state.winnerId);

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={state.phase === 'game_over' && state.winnerId === myPlayer?.id}
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => void onBackToLobby()}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 active:scale-95 transition"
            title="Về sảnh phòng"
            aria-label="Quay về sảnh phòng"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sảnh</span>
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/85 hover:bg-white/20 active:scale-95 transition"
            title="Trang chủ"
            aria-label="Thoát về trang chủ"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm">🐥</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-pink-100 truncate">
            <span className="hidden md:inline">Chim Vỗ Cánh 60fps</span>
            <span className="md:hidden">Chim Bay</span>
          </span>
          <span className="rounded-full bg-pink-500/25 border border-pink-300/35 px-1.5 py-0.5 text-[10px] font-bold text-pink-100 shrink-0">
            Ván {state.roundNumber} · BO{state.settings.targetWins * 2 - 1}
          </span>
          {mode !== 'local' && (
            <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/85 shrink-0">
              #{snapshot.roomCode}
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connectionStatus === 'connected' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
            </span>
          )}
        </div>
      }
      rightSlot={
        <>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 transition"
              title="Sao chép link mời"
              aria-label="Sao chép link mời bạn chơi"
            >
              {copiedInvite ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition"
            title="Luật chơi"
            aria-label="Luật chơi Chim Vỗ Cánh"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-rose-300" />
            )}
          </button>
        </>
      }
    >
      <div className="relative z-10 flex-1 min-h-0 flex flex-row gap-1.5 sm:gap-2.5 p-1.5 sm:p-2 overflow-hidden">
        {/* LEFT / CENTER: 60fps Side-Scrolling Sky Canvas */}
        <div
          ref={canvasBoxRef}
          data-ui-slot="board"
          data-ui-label="Đường Bay Chim Vỗ Cánh"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center rounded-2xl bg-[#221033]/92 border border-pink-300/25 overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            aria-label="Đường bay Chim Vỗ Cánh 60fps"
            className="block touch-none cursor-pointer rounded-xl"
          />

          {/* Pre-Start Tap Prompt */}
          {state.phase === 'playing' && !startedUi && (
            <div className="pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-slate-950/85 border border-amber-300/65 text-amber-100 text-xs font-black shadow-lg animate-bounce whitespace-nowrap">
              ✨ Chạm màn hình hoặc bấm Space để bay!
            </div>
          )}

          {/* Floating couple reactions */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/85 border border-pink-300/45 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Round Over / Game Over Overlay */}
          {state.phase !== 'playing' && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={
                state.phase === 'game_over'
                  ? 'Kết quả chung cuộc Chim Vỗ Cánh'
                  : `Kết quả ván ${state.roundNumber} Chim Vỗ Cánh`
              }
              className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3"
            >
              <div className="w-full max-w-xs rounded-2xl bg-[#2B143D] border-2 border-pink-300/55 p-4 text-center shadow-2xl">
                <div className="text-3xl mb-1">
                  {state.phase === 'game_over' ? '🏆' : '🐥'}
                </div>
                <h2 className="text-base sm:text-lg font-black text-pink-100">
                  {state.phase === 'game_over'
                    ? `${matchWinner?.name ?? 'Người thắng'} Vô Địch!`
                    : `${roundWinner?.name ?? 'Người thắng'} Thắng Ván ${state.roundNumber}!`}
                </h2>
                <p className="mt-1 text-xs text-pink-200/85">
                  {state.winReason || state.statusText}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {state.players.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl bg-black/35 border border-pink-200/20 px-2 py-1.5"
                    >
                      <div className="text-[11px] font-bold text-pink-100 truncate">{p.name}</div>
                      <div className="text-sm font-black text-amber-300">{p.score}đ</div>
                      <div className="text-[10px] text-pink-200/75">
                        {'⭐'.repeat(p.wins) || '—'} · {p.pipesCleared} ống · 💖{p.coins}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3.5 flex items-center justify-center gap-2">
                  {state.phase === 'round_over' ? (
                    <button
                      type="button"
                      aria-label="Chơi ván tiếp theo"
                      onClick={() =>
                        void onAction({ type: 'NEXT_ROUND', playerId: myPlayer?.id ?? myPlayerId })
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-amber-400 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                    >
                      <Sparkles className="h-4 w-4" />
                      Ván Tiếp Theo
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label="Chơi lại trận Chim Vỗ Cánh mới"
                      onClick={() =>
                        void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Chơi Lại
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR: Scorecards, Big Flap Button, Bot Difficulty & Quick Actions */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bảng Điều Khiển Bay"
          className="w-[210px] sm:w-[248px] lg:w-[280px] shrink-0 h-full flex flex-col gap-1.5 pb-11 min-h-0 overflow-hidden"
        >
          {/* Dual Race Scoreboard */}
          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            <div className="rounded-xl bg-[#271238]/95 border border-rose-400/40 px-2 py-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-rose-100 truncate">
                  {myAvatar.emoji} {myPlayer?.name ?? 'Bạn'}
                </span>
                <span className="text-[10px] font-black text-amber-300 shrink-0">
                  {'⭐'.repeat(myPlayer?.wins ?? 0)}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-sm font-black text-white tabular-nums">{displayMyScore}đ</span>
                <span className="text-[10px] text-rose-200/80 tabular-nums">
                  {displayMyPipes}/{state.settings.targetPipes}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-black/40 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-400 to-amber-300 transition-all duration-200"
                  style={{ width: `${myPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#271238]/95 border border-sky-400/40 px-2 py-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-sky-100 truncate">
                  {rivalPlayer?.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer?.name ?? 'Đối thủ'}
                </span>
                <span className="text-[10px] font-black text-amber-300 shrink-0">
                  {'⭐'.repeat(rivalPlayer?.wins ?? 0)}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-sm font-black text-white tabular-nums">
                  {displayRivalScore}đ
                </span>
                <span className="text-[10px] text-sky-200/80 tabular-nums">
                  {rivalPlayer?.pipesCleared ?? 0}/{state.settings.targetPipes}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-black/40 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-200"
                  style={{ width: `${rivalPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Bot Difficulty Selector (when racing Bot) */}
          {rivalPlayer?.isBot && (
            <div className="rounded-xl bg-[#271238]/95 border border-pink-300/25 px-2 py-1 flex items-center justify-between gap-1 shrink-0">
              <span className="text-[10px] font-bold text-pink-200/85 shrink-0">🤖 Bot:</span>
              <div className="flex items-center gap-1">
                {(
                  [
                    ['easy', 'Dễ'],
                    ['medium', 'Vừa'],
                    ['hard', 'Khó'],
                  ] as const
                ).map(([lvl, label]) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setBotDifficulty(lvl)}
                    aria-label={`Chọn độ khó Bot ${label}`}
                    aria-pressed={botDifficulty === lvl}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition cursor-pointer ${
                      botDifficulty === lvl
                        ? 'bg-pink-500 text-white shadow'
                        : 'bg-white/10 text-pink-100/75 hover:bg-white/20'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Big Zero-Latency Flap CTA */}
          <div className="rounded-xl bg-[#271238]/95 border border-pink-300/30 p-1.5 shrink-0">
            <button
              type="button"
              aria-label="Vỗ cánh bay lên (Phím Space)"
              onPointerDown={(e) => {
                e.preventDefault();
                performFlap(0);
              }}
              disabled={state.phase !== 'playing'}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 text-white font-black text-sm shadow-lg hover:brightness-110 active:scale-95 disabled:opacity-45 transition inline-flex items-center justify-center gap-1.5 cursor-pointer touch-none"
            >
              <span>🐥</span>
              <span>Vỗ Cánh!</span>
              <span className="text-[10px] bg-black/25 px-1.5 py-0.5 rounded-md font-bold">
                Space
              </span>
            </button>
            <p className="mt-1 text-center text-[10px] text-pink-200/75 leading-tight">
              {isLocalHotseat
                ? 'P1: Space/W · P2: ↑ / K'
                : 'Ăn Xu Tim 💖 +2đ · Bay song song cùng đối thủ!'}
            </p>
          </div>

          {/* Status & Quick Actions */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#271238]/95 border border-pink-300/20 px-2 py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[18px] text-[11px] font-semibold text-pink-100/90 leading-snug truncate"
              title={state.statusText}
            >
              {state.statusText}
            </p>

            <div className="mt-1 flex items-center gap-1 shrink-0">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="flex-1 min-w-[28px] rounded-lg bg-white/10 py-0.5 text-sm hover:bg-white/20 active:scale-90 transition cursor-pointer"
                  title={`Gửi ${emoji}`}
                  aria-label={`Thả cảm xúc ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="mt-1 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                aria-label="Mở bảng trò chuyện"
                aria-expanded={showChat}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-pink-100 hover:bg-white/20 transition cursor-pointer"
              >
                <MessageCircleHeart className="h-3.5 w-3.5 text-rose-300" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-pink-500/25 border border-pink-300/35 px-2.5 py-1 text-[11px] font-bold text-pink-100 hover:bg-pink-500/35 transition cursor-pointer"
                title="Ván mới"
                aria-label="Bắt đầu ván mới"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Mới
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Trò chuyện Chim Vỗ Cánh"
          onClick={() => setShowChat(false)}
          className="fixed inset-0 z-40 flex items-center justify-end bg-slate-950/60 p-2"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#271238] border border-pink-300/35 p-3 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-pink-300/20">
              <span className="text-xs font-extrabold text-pink-100">💬 Chat Hai Đứa</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                aria-label="Đóng bảng trò chuyện"
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto py-2 space-y-1.5 text-xs">
              {snapshot.chat.length === 0 ? (
                <div className="text-center text-pink-200/60 py-6">
                  Cổ vũ nhau bay vượt qua 20 ống nhé! 🐥
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/30 px-2 py-1">
                    <span className="font-bold text-pink-300">{msg.senderName}: </span>
                    <span className="text-pink-50">{msg.text}</span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendChatSubmit} className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn gì đó..."
                aria-label="Nhập tin nhắn trò chuyện"
                className="flex-1 rounded-lg bg-black/40 border border-pink-300/25 px-2.5 py-1.5 text-xs text-white placeholder:text-pink-200/45 focus:outline-none focus:border-pink-300"
              />
              <button
                type="submit"
                aria-label="Gửi tin nhắn"
                className="rounded-lg bg-pink-500 px-2.5 text-white font-bold hover:brightness-110 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Chim Vỗ Cánh Đối Kháng"
          onClick={() => setShowRules(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#271238] border border-pink-300/40 p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-pink-300/20">
              <h3 className="text-sm font-black text-pink-100">🐥 Luật Chơi Chim Vỗ Cánh Đối Kháng</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi"
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-pink-100/90 leading-relaxed">
              <li>• Chạm màn hình, bấm nút <strong>🐥 Vỗ Cánh!</strong> hoặc nhấn <strong>Space / ↑</strong> để bay lên.</li>
              <li>• Hai chú chim bay <strong>song song qua cùng một chuỗi ống</strong> — vượt mỗi ống +1đ, ăn Xu Tim Vàng 💖 +2đ!</li>
              <li>• Người cán đích <strong>{state.settings.targetPipes} ống</strong> đầu tiên hoặc sống sót khi đối thủ va chạm sẽ thắng ván (BO{state.settings.targetWins * 2 - 1})!</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              aria-label="Đã hiểu luật chơi và đóng hộp thoại"
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-pink-500 to-amber-400 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Cất cánh thôi! 🚀
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
