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
  DOODLE_ARENA_H,
  DOODLE_ARENA_W,
  DOODLE_JUMPER_RADIUS,
  DOODLE_PIXELS_PER_METER,
  DOODLE_START_Y,
  computeDoodleJumpBotInput,
  createDoodleJumpFrame,
  getDoodleJumpPlayer,
  stepDoodleJumpFrame,
  type DoodleJumpAction,
  type DoodleJumpBotDifficulty,
  type DoodleJumpFrame,
  type DoodlePlatform,
  type DoodleStar,
  type DoodleJumpState,
} from '../../../../../packages/shared/src/games/doodlejump/index';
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

export interface DoodleJumpGameProps {
  snapshot: RoomSnapshot;
  state: DoodleJumpState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: DoodleJumpAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface SkyBgCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  totalHeight: number;
}

interface SkySpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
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

interface CalloutRibbonState {
  key: number;
  text: string;
  tone: 'gold' | 'rose' | 'cyan';
}

interface LiveDoodleHud {
  timeLeftSec: number;
  myAltitude: number;
  myScore: number;
  myStars: number;
  mySprings: number;
  myFinished: boolean;
  myEndReason: 'timeout' | 'fell' | null;
  oppAltitude: number;
  oppScore: number;
  oppStars: number;
  springBoost: boolean;
}

const DIFFICULTY_LABELS: Record<DoodleJumpBotDifficulty, string> = {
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

/**
 * Pre-renders a tall dreamy Dawn-to-Starlight sky tapestry offscreen once per resize
 * so every 60fps frame only performs a single blit (`drawImage`) as altitude climbs!
 */
function buildStaticSkyBackdropCanvas(width: number, height: number): SkyBgCache {
  const totalHeight = Math.max(height + 2, Math.round(height * 2.2));
  const off = document.createElement('canvas');
  off.width = width;
  off.height = totalHeight;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) {
    return { canvas: off, width, height, totalHeight };
  }

  // Top (high altitude) = Deep Starlight Cosmos -> Middle = Twilight Rose -> Bottom (0m) = Warm Dreamy Dawn
  const grad = ctx.createLinearGradient(0, 0, 0, totalHeight);
  grad.addColorStop(0.0, '#070B24');
  grad.addColorStop(0.24, '#141B4D');
  grad.addColorStop(0.46, '#3B1E6E');
  grad.addColorStop(0.68, '#8B266D');
  grad.addColorStop(0.84, '#E85D75');
  grad.addColorStop(0.95, '#FDBA74');
  grad.addColorStop(1.0, '#FEF08A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, totalHeight);

  // Subtle cosmic nebula bands in upper starlight region
  ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.beginPath();
  ctx.ellipse(width * 0.25, totalHeight * 0.18, width * 0.48, height * 0.16, -0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(244, 114, 182, 0.09)';
  ctx.beginPath();
  ctx.ellipse(width * 0.78, totalHeight * 0.34, width * 0.44, height * 0.18, 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Deterministic twinkling stars throughout upper 68% of tapestry
  let seed = 952026;
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 88; i++) {
    const sx = nextRand() * width;
    const sy = nextRand() * (totalHeight * 0.68);
    const r = (0.7 + nextRand() * 1.45) * (width / DOODLE_ARENA_W);
    const alpha = (1 - sy / (totalHeight * 0.74)) * (0.4 + nextRand() * 0.55);
    ctx.globalAlpha = Math.max(0.12, Math.min(0.95, alpha));
    ctx.fillStyle = i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#BAE6FD' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Crescent Moon glowing near upper-right twilight/cosmos border
  const moonX = width * 0.8;
  const moonY = totalHeight * 0.26;
  const moonR = Math.max(14, width * 0.068);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 1.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1B1D55';
  ctx.beginPath();
  ctx.arc(moonX + moonR * 0.38, moonY - moonR * 0.16, moonR * 0.86, 0, Math.PI * 2);
  ctx.fill();

  // Warm Dawn Sun glow at lower horizon
  const sunX = width * 0.5;
  const sunY = totalHeight * 0.89;
  const sunR = width * 0.18;
  ctx.fillStyle = 'rgba(254, 240, 138, 0.18)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 1.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(253, 186, 116, 0.32)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Soft pastel horizon cloud puffs along the bottom base
  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  const puffCount = 7;
  for (let i = 0; i <= puffCount; i++) {
    const px = (width / puffCount) * i;
    const pr = width * (0.11 + (i % 2) * 0.045);
    ctx.beginPath();
    ctx.arc(px, totalHeight - pr * 0.15, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  return { canvas: off, width, height, totalHeight };
}

function drawCloudPlatform(
  ctx: CanvasRenderingContext2D,
  plat: DoodlePlatform,
  screenY: number,
  nowSec: number
): void {
  if (plat.broken) return;
  const hw = plat.width * 0.5;
  const hh = plat.height * 0.5;
  const x = plat.x;

  // Color palette by platform type
  let bodyFill = '#FFFFFF';
  let rimFill = '#BAE6FD';
  let strokeCol = '#7DD3FC';

  if (plat.kind === 'moving') {
    bodyFill = '#38BDF8';
    rimFill = '#0284C7';
    strokeCol = '#E0F2FE';
  } else if (plat.kind === 'fragile') {
    bodyFill = '#FED7AA';
    rimFill = '#FB923C';
    strokeCol = '#F97316';
  } else if (plat.kind === 'spring') {
    bodyFill = '#FEF9C3';
    rimFill = '#FACC15';
    strokeCol = '#F59E0B';
  }

  // Underside rim
  drawRoundedRectPath(ctx, x - hw, screenY - hh + 3, plat.width, plat.height, 8);
  ctx.fillStyle = rimFill;
  ctx.fill();

  // Main fluffy pill body
  drawRoundedRectPath(ctx, x - hw, screenY - hh, plat.width, plat.height, 8);
  ctx.fillStyle = bodyFill;
  ctx.fill();
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Soft fluffy cloud bumps along top
  ctx.fillStyle = bodyFill;
  const bumpR = Math.min(11, plat.width * 0.15);
  ctx.beginPath();
  ctx.arc(x - hw * 0.45, screenY - hh + 2, bumpR * 0.85, Math.PI, Math.PI * 2);
  ctx.arc(x, screenY - hh + 1, bumpR, Math.PI, Math.PI * 2);
  ctx.arc(x + hw * 0.45, screenY - hh + 2, bumpR * 0.85, Math.PI, Math.PI * 2);
  ctx.fill();

  // Gloss top highlight streak
  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  drawRoundedRectPath(ctx, x - hw + 8, screenY - hh + 2.2, plat.width - 16, 3.2, 2);
  ctx.fill();

  // Type-specific visual cue
  if (plat.kind === 'moving') {
    // Crisp gliding chevrons
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const dir = plat.vx >= 0 ? 1 : -1;
    const cx = x + Math.sin(nowSec * 6) * 2;
    ctx.beginPath();
    ctx.moveTo(cx - 5 * dir, screenY - 3.2);
    ctx.lineTo(cx, screenY);
    ctx.lineTo(cx - 5 * dir, screenY + 3.2);
    ctx.moveTo(cx + 1 * dir, screenY - 3.2);
    ctx.lineTo(cx + 6 * dir, screenY);
    ctx.lineTo(cx + 1 * dir, screenY + 3.2);
    ctx.stroke();
  } else if (plat.kind === 'fragile') {
    // Distinct zigzag crack lines signaling 1-bounce puff cloud
    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 10, screenY - hh);
    ctx.lineTo(x - 4, screenY - 1);
    ctx.lineTo(x - 8, screenY + hh);
    ctx.moveTo(x + 6, screenY - hh);
    ctx.lineTo(x + 11, screenY);
    ctx.lineTo(x + 5, screenY + hh);
    ctx.stroke();
  } else if (plat.kind === 'spring') {
    // Gleaming Golden Coil Spring Trampoline!
    const coilH = plat.springTriggered ? 16 : 9;
    const baseY = screenY - hh;
    const topY = baseY - coilH;

    // Metallic zigzag coil wire
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 9, baseY);
    ctx.lineTo(x + 9, baseY - coilH * 0.33);
    ctx.lineTo(x - 9, baseY - coilH * 0.66);
    ctx.lineTo(x + 9, topY + 2);
    ctx.stroke();

    // Bright trampoline cap
    drawRoundedRectPath(ctx, x - 14, topY - 4, 28, 6.5, 3);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Red-gold center accent stripe
    ctx.fillStyle = '#F43F5E';
    drawRoundedRectPath(ctx, x - 8, topY - 2.6, 16, 2.8, 1.5);
    ctx.fill();
  }
}

function drawHeartStar(
  ctx: CanvasRenderingContext2D,
  star: DoodleStar,
  screenY: number,
  nowSec: number
): void {
  if (star.collected) return;
  const bobY = screenY + Math.sin(nowSec * 4.2 + star.phase) * 4.5;
  const pulse = 1 + Math.sin(nowSec * 5.6 + star.phase) * 0.1;

  ctx.save();
  ctx.translate(star.x, bobY);

  // Soft outer halo ring (layered fill)
  ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, star.radius * 1.48 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Rotating 5-point gold star
  ctx.rotate(Math.sin(nowSec * 2.5 + star.phase) * 0.22);
  ctx.beginPath();
  const spikes = 5;
  const outerR = star.radius * 1.1;
  const innerR = star.radius * 0.5;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / spikes - Math.PI / 2;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#FDE047';
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Cute rose heart core dot
  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.arc(0, 0.5, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCuteJumperAt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  facing: -1 | 1,
  squashSec: number,
  springBoostSec: number,
  isCatAvatar: boolean,
  nowSec: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // Dynamic squash-stretch on bounce/flight
  let scaleX = 1;
  let scaleY = 1;
  if (squashSec > 0) {
    const t = Math.min(1, squashSec / 0.2);
    scaleX = 1 + t * 0.3;
    scaleY = 1 - t * 0.24;
  } else if (vy < -260) {
    scaleX = 0.89;
    scaleY = 1.14;
  } else if (vy > 340) {
    scaleX = 0.94;
    scaleY = 1.07;
  }

  // Ear & body tilt toward steering velocity
  const tilt = Math.max(-0.24, Math.min(0.24, (vx / 340) * 0.22));
  ctx.rotate(tilt);
  ctx.scale(scaleX, scaleY);

  // Radiant golden boost ring during spring super-jump
  if (springBoostSec > 0) {
    const pulse = 1 + Math.sin(nowSec * 22) * 0.1;
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, (DOODLE_JUMPER_RADIUS + 7) * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  const furMain = isCatAvatar ? '#38BDF8' : '#D97706';
  const furLight = isCatAvatar ? '#BAE6FD' : '#F59E0B';
  const furDark = isCatAvatar ? '#0284C7' : '#92400E';
  const earInner = isCatAvatar ? '#FDA4AF' : '#FDE68A';
  const scarfCol = isCatAvatar ? '#F43F5E' : '#FB7185';

  // Fluttering scarf tail behind jumper
  const tailDir = -facing;
  const flutter = Math.sin(nowSec * 18) * 3;
  ctx.fillStyle = scarfCol;
  ctx.beginPath();
  ctx.moveTo(tailDir * 6, 8);
  ctx.quadraticCurveTo(tailDir * 20, 12 + flutter, tailDir * 24, 18 + Math.min(6, Math.abs(vy) * 0.01));
  ctx.quadraticCurveTo(tailDir * 14, 19, tailDir * 5, 13);
  ctx.closePath();
  ctx.fill();

  // Cute bouncing feet
  const footKick = Math.sin(nowSec * 16) * (vy < 0 ? 2.5 : 1);
  ctx.fillStyle = furDark;
  ctx.beginPath();
  ctx.ellipse(-7, 15 + footKick, 5.5, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(7, 15 - footKick, 5.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears (round bear ears OR pointed cat ears!)
  if (isCatAvatar) {
    ctx.fillStyle = furMain;
    ctx.strokeStyle = furDark;
    ctx.lineWidth = 1.6;
    // Left pointed cat ear
    ctx.beginPath();
    ctx.moveTo(-14, -7);
    ctx.lineTo(-16, -21);
    ctx.lineTo(-4, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Right pointed cat ear
    ctx.beginPath();
    ctx.moveTo(14, -7);
    ctx.lineTo(16, -21);
    ctx.lineTo(4, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Round Bear Ears
    ctx.fillStyle = furMain;
    ctx.strokeStyle = furDark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-12, -13, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(12, -13, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = earInner;
    ctx.beginPath();
    ctx.arc(-12, -13, 3.4, 0, Math.PI * 2);
    ctx.arc(12, -13, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main Chubby Body / Head
  ctx.fillStyle = furMain;
  ctx.strokeStyle = furDark;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, DOODLE_JUMPER_RADIUS - 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm upper highlight cap
  ctx.fillStyle = furLight;
  ctx.beginPath();
  ctx.ellipse(0, -6, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cream snout & smiling mouth
  const eyeShift = facing * 2.4;
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.ellipse(eyeShift, 3.2, 7.6, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cozy Scarf collar
  drawRoundedRectPath(ctx, -13, 9.5, 26, 4.8, 2.4);
  ctx.fillStyle = scarfCol;
  ctx.fill();

  // Cute nose
  ctx.fillStyle = '#451A03';
  ctx.beginPath();
  ctx.ellipse(eyeShift, 1.4, 2.6, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Happy smile curve
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(eyeShift, 3.5, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(251, 113, 133, 0.7)';
  ctx.beginPath();
  ctx.ellipse(-9 + eyeShift * 0.5, 3, 3.2, 2.1, 0, 0, Math.PI * 2);
  ctx.ellipse(9 + eyeShift * 0.5, 3, 3.2, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive Eyes (sparkling bright white glint; happy arcs on spring boost!)
  if (springBoostSec > 0) {
    ctx.strokeStyle = '#1E1B4B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-5.5 + eyeShift, -3.5, 3.2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5.5 + eyeShift, -3.5, 3.2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-5.8 + eyeShift, -4, 2.8, 0, Math.PI * 2);
    ctx.arc(5.8 + eyeShift, -4, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-6.6 + eyeShift, -4.9, 1.05, 0, Math.PI * 2);
    ctx.arc(5.0 + eyeShift, -4.9, 1.05, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function DoodleJumpGame({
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
}: DoodleJumpGameProps) {
  const myPlayer = useMemo(
    () => getDoodleJumpPlayer(state, myPlayerId) ?? state.players[0],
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
  const isCatAvatar = myPlayer?.avatarId === 'cat';

  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'bear');
  const oppAvatar = getAvatarById(opponent?.avatarId ?? 'cat');

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const skyCacheRef = useRef<SkyBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 280,
    h: 330,
  });
  const [botDifficulty, setBotDifficulty] = useState<DoodleJumpBotDifficulty>('normal');
  const botDifficultyRef = useRef<DoodleJumpBotDifficulty>('normal');
  useEffect(() => {
    botDifficultyRef.current = botDifficulty;
  }, [botDifficulty]);

  const [pressDir, setPressDir] = useState<-1 | 0 | 1>(0);
  const [showRules, setShowRules] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<ReactionEvent[]>([]);
  const [callout, setCallout] = useState<CalloutRibbonState | null>(null);

  const [hud, setHud] = useState<LiveDoodleHud>({
    timeLeftSec: durationSec,
    myAltitude: 0,
    myScore: 0,
    myStars: 0,
    mySprings: 0,
    myFinished: false,
    myEndReason: null,
    oppAltitude: 0,
    oppScore: 0,
    oppStars: 0,
    springBoost: false,
  });

  // Refs for 60fps loop
  const myFrameRef = useRef<DoodleJumpFrame>(createDoodleJumpFrame(durationSec, state.seed));
  const botFrameRef = useRef<DoodleJumpFrame>(createDoodleJumpFrame(durationSec, state.seed));
  const sparksRef = useRef<SkySpark[]>([]);
  const popupsRef = useRef<SkyPopup[]>([]);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const touchRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const dragTargetXRef = useRef<number | null>(null);
  const dragPointerIdRef = useRef<number>(-1);
  const skyScrollRef = useRef<number>(0);
  const passedRivalRef = useRef<boolean>(false);
  const myFinReportedRef = useRef(false);
  const botFinReportedRef = useRef(false);
  const syncAccumMsRef = useRef(0);
  const calloutKeyRef = useRef(1);
  const calloutTimerRef = useRef<number | null>(null);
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
    oppName: opponent?.name ?? 'Đối thủ',
    oppEmoji: opponentIsBot ? '🤖' : oppAvatar.emoji,
    oppIsBot: opponentIsBot,
    shouldDriveBot,
    isCatAvatar,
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
      oppName: opponent?.name ?? 'Đối thủ',
      oppEmoji: opponentIsBot ? '🤖' : oppAvatar.emoji,
      oppIsBot: opponentIsBot,
      shouldDriveBot,
      isCatAvatar,
    };
  }, [
    myPlayer?.id,
    myPlayerId,
    opponent?.id,
    opponent?.name,
    opponentIsBot,
    oppAvatar.emoji,
    shouldDriveBot,
    isCatAvatar,
  ]);

  const triggerCallout = useCallback((text: string, tone: 'gold' | 'rose' | 'cyan') => {
    if (calloutTimerRef.current !== null) {
      window.clearTimeout(calloutTimerRef.current);
    }
    const key = calloutKeyRef.current++;
    setCallout({ key, text, tone });
    calloutTimerRef.current = window.setTimeout(() => {
      setCallout((prev) => (prev?.key === key ? null : prev));
    }, 1350);
  }, []);

  const spawnSparks = useCallback((x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.45;
      const spd = 45 + Math.random() * 145;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 2.2 + Math.random() * 3.1,
        color,
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.67,
      });
    }
    if (sparksRef.current.length > 96) {
      sparksRef.current.splice(0, sparksRef.current.length - 96);
    }
  }, []);

  const spawnPopup = useCallback((x: number, y: number, text: string, color: string) => {
    popupsRef.current.push({
      x,
      y,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
    });
    if (popupsRef.current.length > 10) popupsRef.current.shift();
  }, []);

  // Reset local 60fps climbs cleanly on new round / rematch
  useEffect(() => {
    myFrameRef.current = createDoodleJumpFrame(durationSec, state.seed);
    botFrameRef.current = createDoodleJumpFrame(durationSec, state.seed);
    sparksRef.current = [];
    popupsRef.current = [];
    skyScrollRef.current = 0;
    passedRivalRef.current = false;
    myFinReportedRef.current = false;
    botFinReportedRef.current = false;
    syncAccumMsRef.current = 0;
    dragTargetXRef.current = null;
    dragPointerIdRef.current = -1;
    touchRef.current = { left: false, right: false };
    setPressDir(0);
    setHud({
      timeLeftSec: durationSec,
      myAltitude: 0,
      myScore: 0,
      myStars: 0,
      mySprings: 0,
      myFinished: false,
      myEndReason: null,
      oppAltitude: 0,
      oppScore: 0,
      oppStars: 0,
      springBoost: false,
    });
  }, [state.roundNumber, state.seed, durationSec]);

  // Fit 440×520 vertical climbing shaft cleanly inside stageRef (0 overflow on 844×390 & 667×375!)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.max(180, rect.width - 6);
      const availH = Math.max(180, rect.height - 6);
      const ratio = DOODLE_ARENA_W / DOODLE_ARENA_H;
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

  // Keyboard ←/→/A/D controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        keysRef.current.left = true;
        setPressDir(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        keysRef.current.right = true;
        setPressDir(1);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysRef.current.left = false;
        setPressDir(keysRef.current.right || touchRef.current.right ? 1 : 0);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysRef.current.right = false;
        setPressDir(keysRef.current.left || touchRef.current.left ? -1 : 0);
      }
    };
    const onBlur = () => {
      keysRef.current = { left: false, right: false };
      touchRef.current = { left: false, right: false };
      dragTargetXRef.current = null;
      setPressDir(0);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Direct Canvas Pointer Drag-Steer
  const mapPointerToArenaX = useCallback((clientX: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const rawX = ((clientX - rect.left) / rect.width) * DOODLE_ARENA_W;
    return Math.max(0, Math.min(DOODLE_ARENA_W, rawX));
  }, []);

  const handleCanvasPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLCanvasElement>) => {
      if (stateRef.current.phase !== 'playing' || myFrameRef.current.finished) return;
      const arenaX = mapPointerToArenaX(e.clientX);
      if (arenaX === null) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragPointerIdRef.current = e.pointerId;
      dragTargetXRef.current = arenaX;
    },
    [mapPointerToArenaX]
  );

  const handleCanvasPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLCanvasElement>) => {
      if (dragPointerIdRef.current !== e.pointerId) return;
      const arenaX = mapPointerToArenaX(e.clientX);
      if (arenaX !== null) {
        dragTargetXRef.current = arenaX;
      }
    },
    [mapPointerToArenaX]
  );

  const releaseCanvasDrag = useCallback((e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (dragPointerIdRef.current !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragPointerIdRef.current = -1;
    dragTargetXRef.current = null;
  }, []);

  // Touch Hold Buttons (◀ Trái / Phải ▶)
  const setHoldDirection = useCallback((dir: 'left' | 'right', pressed: boolean) => {
    touchRef.current[dir] = pressed;
    const net =
      (touchRef.current.right || keysRef.current.right ? 1 : 0) -
      (touchRef.current.left || keysRef.current.left ? 1 : 0);
    setPressDir(net > 0 ? 1 : net < 0 ? -1 : 0);
  }, []);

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
          particleCount: 55,
          spread: 72,
          origin: { y: 0.58 },
          colors: ['#FDE047', '#FB7185', '#38BDF8', '#A78BFA'],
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
  // Main 60fps iOS Canvas 2D Physics + Render Loop
  // ============================================================================
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;
    let lastBounceSoundMs = 0;

    const renderCanvas = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;

      // Enforce iOS 60fps DPR cap clamped to real rendered CSS dimensions!
      const dpr = getCanvas2DMaxDpr();
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // Rebuild cached Dawn-to-Starlight sky tapestry ONLY on resize
      if (
        !skyCacheRef.current ||
        skyCacheRef.current.width !== targetW ||
        skyCacheRef.current.height !== targetH
      ) {
        skyCacheRef.current = buildStaticSkyBackdropCanvas(targetW, targetH);
      }

      const frame = myFrameRef.current;
      const sky = skyCacheRef.current;

      // 1. Blit cached Dawn -> Twilight -> Starlight Cosmos backdrop based on altitude!
      const targetSkyProgress = Math.min(1, frame.maxAltitudeMeters / 400);
      skyScrollRef.current += (targetSkyProgress - skyScrollRef.current) * 0.08;
      const maxScrollY = Math.max(0, sky.totalHeight - sky.height);
      const srcY = Math.round((1 - skyScrollRef.current) * maxScrollY);
      ctx.drawImage(sky.canvas, 0, srcY, sky.width, sky.height, 0, 0, targetW, targetH);

      // Transform into crisp 440×520 arena coordinates
      ctx.save();
      ctx.scale(targetW / DOODLE_ARENA_W, targetH / DOODLE_ARENA_H);

      const camY = frame.cameraY;

      // 2. Subtle 50m Altitude Milestone Lines
      const minAlt = Math.max(50, Math.floor((DOODLE_START_Y - (camY + DOODLE_ARENA_H)) / (DOODLE_PIXELS_PER_METER * 50)) * 50);
      const maxAlt = Math.ceil((DOODLE_START_Y - camY) / (DOODLE_PIXELS_PER_METER * 50)) * 50;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 6]);
      ctx.font = '700 10px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      for (let m = minAlt; m <= maxAlt; m += 50) {
        if (m <= 0) continue;
        const wy = DOODLE_START_Y - m * DOODLE_PIXELS_PER_METER;
        const sy = wy - camY;
        if (sy < 12 || sy > DOODLE_ARENA_H - 12) continue;
        ctx.beginPath();
        ctx.moveTo(10, sy);
        ctx.lineTo(DOODLE_ARENA_W - 10, sy);
        ctx.stroke();
        ctx.fillText(`${m}m`, 12, sy - 2);
      }
      ctx.restore();

      // 3. Dotted Rival Bot / Partner Altitude Marker Line right inside the sky!
      const liveOppAlt = metaRef.current.shouldDriveBot
        ? botFrameRef.current.maxAltitudeMeters
        : stateRef.current.players.find((p) => p.id === metaRef.current.oppId)?.maxAltitudeMeters ?? 0;

      if (liveOppAlt > 4) {
        const oppWorldY = DOODLE_START_Y - liveOppAlt * DOODLE_PIXELS_PER_METER;
        const oppScreenY = oppWorldY - camY;
        if (oppScreenY >= 14 && oppScreenY <= DOODLE_ARENA_H - 14) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(8, oppScreenY);
          ctx.lineTo(DOODLE_ARENA_W - 8, oppScreenY);
          ctx.stroke();
          ctx.setLineDash([]);

          const badgeText = `${metaRef.current.oppEmoji} ${liveOppAlt}m`;
          drawRoundedRectPath(ctx, DOODLE_ARENA_W - 88, oppScreenY - 11, 80, 20, 9);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fill();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.font = '800 11px system-ui, -apple-system, sans-serif';
          ctx.fillStyle = '#BAE6FD';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeText, DOODLE_ARENA_W - 48, oppScreenY - 1);
          ctx.restore();
        } else if (oppScreenY < 14) {
          // Rival is above the current camera — sleek top-right chase indicator!
          const gapM = Math.max(1, liveOppAlt - frame.altitudeMeters);
          ctx.save();
          drawRoundedRectPath(ctx, DOODLE_ARENA_W - 104, 10, 94, 22, 10);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
          ctx.fill();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.font = '800 11px system-ui, -apple-system, sans-serif';
          ctx.fillStyle = '#7DD3FC';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`▲ ${metaRef.current.oppEmoji} +${gapM}m`, DOODLE_ARENA_W - 57, 21);
          ctx.restore();
        }
      }

      // 4. Painted Cloud Platforms
      for (const plat of frame.platforms) {
        const sy = plat.y - camY;
        if (sy < -30 || sy > DOODLE_ARENA_H + 30) continue;
        drawCloudPlatform(ctx, plat, sy, nowSec);
      }

      // 5. Floating Heart Stars (+30đ)
      for (const star of frame.stars) {
        const sy = star.y - camY;
        if (sy < -26 || sy > DOODLE_ARENA_H + 26) continue;
        drawHeartStar(ctx, star, sy, nowSec);
      }

      // 6. Golden Rocket Sparkle Trail (during spring boost / high ascent)
      if (frame.trail.length > 1) {
        for (let i = 0; i < frame.trail.length; i++) {
          const pt = frame.trail[i];
          const sy = pt.y - camY;
          const ratio = (i + 1) / frame.trail.length;
          ctx.globalAlpha = ratio * 0.55;
          ctx.fillStyle = frame.springBoostSec > 0 ? '#FDE047' : '#BAE6FD';
          ctx.beginPath();
          ctx.arc(pt.x, sy, 2.5 + ratio * 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // 7. Cute Animated Bear/Cat Jumper (seamless wrap draw on both edges!)
      const jumperScreenY = frame.playerY - camY;
      drawCuteJumperAt(
        ctx,
        frame.playerX,
        jumperScreenY,
        frame.playerVx,
        frame.playerVy,
        frame.facing,
        frame.squashSec,
        frame.springBoostSec,
        metaRef.current.isCatAvatar,
        nowSec
      );
      if (frame.playerX < 28) {
        drawCuteJumperAt(
          ctx,
          frame.playerX + DOODLE_ARENA_W,
          jumperScreenY,
          frame.playerVx,
          frame.playerVy,
          frame.facing,
          frame.squashSec,
          frame.springBoostSec,
          metaRef.current.isCatAvatar,
          nowSec
        );
      } else if (frame.playerX > DOODLE_ARENA_W - 28) {
        drawCuteJumperAt(
          ctx,
          frame.playerX - DOODLE_ARENA_W,
          jumperScreenY,
          frame.playerVx,
          frame.playerVy,
          frame.facing,
          frame.squashSec,
          frame.springBoostSec,
          metaRef.current.isCatAvatar,
          nowSec
        );
      }

      // 8. World-space Sparkles & Cloud Puffs
      for (const sp of sparksRef.current) {
        const ratio = Math.max(0, sp.life / sp.maxLife);
        ctx.globalAlpha = ratio;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y - camY, sp.size * (0.4 + ratio * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 9. Floating World-space Score Popups
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '900 17px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pop of popupsRef.current) {
          const ratio = Math.max(0, pop.life / pop.maxLife);
          const sy = pop.y - camY;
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

      // Update world-space particles & popups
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
        pop.y -= 48 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      if (stateRef.current.phase === 'playing') {
        const steer =
          (keysRef.current.right || touchRef.current.right ? 1 : 0) -
          (keysRef.current.left || touchRef.current.left ? 1 : 0);

        const nextMy = stepDoodleJumpFrame(
          myFrameRef.current,
          dragTargetXRef.current !== null ? { targetX: dragTargetXRef.current } : { steer },
          dtSec
        );
        myFrameRef.current = nextMy;

        // Trigger SFX & particles from engine events
        for (const ev of nextMy.events) {
          if (ev.kind === 'spring') {
            soundManager.playBigHit();
            spawnSparks(ev.x, ev.y, '#FDE047', 16);
            spawnPopup(ev.x, ev.y - 18, '🚀 SIÊU BẬT!', '#FEF08A');
            triggerCallout('🚀 LÒ XO VÀNG SIÊU BẬT!', 'gold');
          } else if (ev.kind === 'star') {
            soundManager.playCoin();
            spawnSparks(ev.x, ev.y, '#FB7185', 14);
            spawnPopup(ev.x, ev.y - 12, '⭐ +30đ!', '#FEF08A');
          } else if (ev.kind === 'crack') {
            soundManager.playCard();
            spawnSparks(ev.x, ev.y, '#FED7AA', 10);
          } else if (ev.kind === 'bounce') {
            if (nowMs - lastBounceSoundMs > 110) {
              soundManager.playStone();
              lastBounceSoundMs = nowMs;
            }
            spawnSparks(ev.x, ev.y, '#E0F2FE', 5);
          } else if (ev.kind === 'fell') {
            soundManager.playAlert();
            triggerCallout('☁️ HỤT MÂY MẤT RỒI!', 'rose');
          }
        }

        // Step live Rival Bot climb in parallel!
        if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
          const bInput = computeDoodleJumpBotInput(botFrameRef.current, botDifficultyRef.current);
          botFrameRef.current = stepDoodleJumpFrame(botFrameRef.current, bInput, dtSec);
        }

        // Celebrate overtaking Rival Bot mid-climb
        if (
          metaRef.current.shouldDriveBot &&
          !passedRivalRef.current &&
          nextMy.maxAltitudeMeters >= 30 &&
          botFrameRef.current.maxAltitudeMeters >= 20 &&
          nextMy.maxAltitudeMeters > botFrameRef.current.maxAltitudeMeters + 5
        ) {
          passedRivalRef.current = true;
          triggerCallout('🚀 VƯỢT MẶT ĐỐI THỦ!', 'cyan');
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
              maxAltitudeMeters: nextMy.maxAltitudeMeters,
              starsCollected: nextMy.starsCollected,
              springsHit: nextMy.springsHit,
            });
          }
          if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
            const bf = botFrameRef.current;
            void onActionRef.current({
              type: 'REPORT_SCORE',
              playerId: metaRef.current.oppId,
              score: bf.score,
              maxAltitudeMeters: bf.maxAltitudeMeters,
              starsCollected: bf.starsCollected,
              springsHit: bf.springsHit,
            });
          }
        }

        // Finalize climb cleanly when falling OR clock hits 0s
        if (nextMy.finished && !myFinReportedRef.current) {
          myFinReportedRef.current = true;
          // In solo-vs-Bot mode, sync Rival Bot's live score right before/with finish so no stale points!
          if (metaRef.current.shouldDriveBot && !botFinReportedRef.current) {
            botFinReportedRef.current = true;
            const bf = botFrameRef.current;
            void onActionRef.current({
              type: 'FINISH_CLIMB',
              playerId: metaRef.current.oppId,
              score: bf.score,
              maxAltitudeMeters: bf.maxAltitudeMeters,
              starsCollected: bf.starsCollected,
              springsHit: bf.springsHit,
              endReason: bf.endReason ?? 'timeout',
            });
          }
          void onActionRef.current({
            type: 'FINISH_CLIMB',
            playerId: metaRef.current.myId,
            score: nextMy.score,
            maxAltitudeMeters: nextMy.maxAltitudeMeters,
            starsCollected: nextMy.starsCollected,
            springsHit: nextMy.springsHit,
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
            type: 'FINISH_CLIMB',
            playerId: metaRef.current.oppId,
            score: bf.score,
            maxAltitudeMeters: bf.maxAltitudeMeters,
            starsCollected: bf.starsCollected,
            springsHit: bf.springsHit,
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
        const oppAltitude = metaRef.current.shouldDriveBot
          ? Math.max(botFrameRef.current.maxAltitudeMeters, oppState?.maxAltitudeMeters ?? 0)
          : oppState?.maxAltitudeMeters ?? 0;
        const oppStars = metaRef.current.shouldDriveBot
          ? Math.max(botFrameRef.current.starsCollected, oppState?.starsCollected ?? 0)
          : oppState?.starsCollected ?? 0;

        setHud({
          timeLeftSec: Math.ceil(mf.timeLeftSec),
          myAltitude: mf.maxAltitudeMeters,
          myScore: mf.score,
          myStars: mf.starsCollected,
          mySprings: mf.springsHit,
          myFinished: mf.finished,
          myEndReason: mf.endReason,
          oppAltitude,
          oppScore,
          oppStars,
          springBoost: mf.springBoostSec > 0,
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
    window.setTimeout(() => setCopiedInvite(false), 1800);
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

  const raceCap = Math.max(120, hud.myAltitude, hud.oppAltitude);
  const myPct = Math.min(100, Math.round((hud.myAltitude / raceCap) * 100));
  const oppPct = Math.min(100, Math.round((hud.oppAltitude / raceCap) * 100));
  const winnerPlayer = state.winnerId ? getDoodleJumpPlayer(state, state.winnerId) : undefined;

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
            🚀 <span className="hidden md:inline">Nhảy Mây Đôi</span>
            <span className="md:hidden">Nhảy Mây</span> #{snapshot.roomCode}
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
          <span className="px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-200 tabular-nums leading-none">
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
            title="Luật chơi Nhảy Mây Đôi"
            aria-label="Luật chơi Nhảy Mây Đôi"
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
      {/* Zero-Scroll Landscape Climbing Shaft + Live Rival Altitude HUD */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Vertical Cloud-Hopper Climbing Shaft */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bầu Trời Nhảy Mây"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className={`relative rounded-2xl overflow-hidden border-2 shadow-2xl bg-[#141B4D] ${
              hud.springBoost ? 'border-amber-300' : 'border-sky-300/60'
            }`}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={releaseCanvasDrag}
              onPointerCancel={releaseCanvasDrag}
              className="block w-full h-full touch-none select-none cursor-ew-resize"
              aria-label="Sân Nhảy Mây Đôi 60fps"
            />

            {/* Top-Left Altitude & Star Pill */}
            <div className="pointer-events-none absolute top-2 left-2 z-10 flex items-center gap-1">
              <span className="rounded-lg bg-slate-950/85 border border-amber-300/40 px-2 py-0.5 text-[10px] sm:text-xs font-black text-amber-200 tabular-nums">
                ☁️ {hud.myAltitude}m
              </span>
              {hud.myStars > 0 && (
                <span className="rounded-lg bg-rose-600/90 px-1.5 py-0.5 text-[10px] sm:text-xs font-black text-amber-100 tabular-nums">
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
                    ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500'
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
                    🚀 Đã chốt {hud.myAltitude}m ({hud.myScore}đ)!
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    Đang chờ {opponent?.name ?? 'đối thủ'} hạ cánh...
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

        {/* RIGHT HUD: Clock + Altitude Race + Touch ◀/▶ Controls + Reactions */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Điều Khiển"
          className="w-[186px] min-[740px]:w-[224px] lg:w-[258px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Countdown Clock + Live Peak Altitude */}
          <div
            className={`shrink-0 rounded-xl border px-2.5 py-1.5 flex items-center justify-between ${
              hud.springBoost
                ? 'bg-gradient-to-r from-amber-500/35 to-sky-500/35 border-amber-300'
                : 'bg-slate-900/90 border-white/15'
            }`}
          >
            <div>
              <div className="text-[9px] uppercase tracking-wider font-extrabold text-amber-300">
                ⏱️ Thời gian
              </div>
              <div className="text-lg sm:text-2xl font-black tabular-nums leading-tight text-white">
                {hud.timeLeftSec}s
              </div>
            </div>
            <div className="text-right">
              <div className="text-[9px] uppercase font-bold text-sky-300">Độ cao đỉnh</div>
              <div className="text-sm sm:text-lg font-black tabular-nums leading-tight text-amber-300">
                🚀 {hud.myAltitude}m
              </div>
            </div>
          </div>

          {/* Live Rival Altitude Race Bars */}
          <div className="rounded-xl bg-slate-900/90 border border-white/15 p-2 flex flex-col gap-1.5 shrink-0">
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold gap-1">
                <span className="text-rose-200 truncate">
                  {myAvatar.emoji} {myPlayer?.name}
                </span>
                <span className="text-amber-300 tabular-nums shrink-0">
                  {hud.myAltitude}m · {hud.myScore}đ
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-rose-400 to-pink-400 transition-all duration-150"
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
                  {hud.oppAltitude}m · {hud.oppScore}đ
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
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
                  className={`rounded-lg py-0.5 text-[10px] font-extrabold transition-colors ${
                    botDifficulty === diff
                      ? 'bg-gradient-to-r from-amber-400 to-sky-300 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          )}

          {/* Smooth Touch Hold Buttons (◀ Trái / Phải ▶) + Drag Hint */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={state.phase !== 'playing' || hud.myFinished}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setHoldDirection('left', true);
                }}
                onPointerUp={() => setHoldDirection('left', false)}
                onPointerCancel={() => setHoldDirection('left', false)}
                onPointerLeave={() => setHoldDirection('left', false)}
                className={`h-11 sm:h-12 rounded-xl font-black text-xs sm:text-sm touch-none select-none flex items-center justify-center gap-1 shadow-lg border transition-transform ${
                  pressDir === -1
                    ? 'bg-amber-400 text-slate-950 border-white scale-95'
                    : 'bg-gradient-to-b from-sky-400 to-indigo-500 text-white border-sky-200/50 hover:brightness-110'
                } disabled:opacity-45`}
              >
                ◀ Trái
              </button>
              <button
                type="button"
                disabled={state.phase !== 'playing' || hud.myFinished}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setHoldDirection('right', true);
                }}
                onPointerUp={() => setHoldDirection('right', false)}
                onPointerCancel={() => setHoldDirection('right', false)}
                onPointerLeave={() => setHoldDirection('right', false)}
                className={`h-11 sm:h-12 rounded-xl font-black text-xs sm:text-sm touch-none select-none flex items-center justify-center gap-1 shadow-lg border transition-transform ${
                  pressDir === 1
                    ? 'bg-amber-400 text-slate-950 border-white scale-95'
                    : 'bg-gradient-to-b from-rose-400 to-pink-600 text-white border-rose-200/50 hover:brightness-110'
                } disabled:opacity-45`}
              >
                Phải ▶
              </button>
            </div>
            <div className="text-[9px] sm:text-[10px] text-center font-semibold text-sky-100/85 leading-tight px-0.5">
              Giữ ◀ / ▶, vuốt trên sân hoặc phím ← →
            </div>
          </div>

          {/* Cloud Legend + 4 Quick Emoji Reactions */}
          <div className="flex flex-col gap-1 shrink-0">
            <div className="rounded-lg bg-slate-950/85 border border-white/10 px-1.5 py-1 text-[9px] font-bold text-slate-200 flex items-center justify-between">
              <span>☁️ 5đ/m</span>
              <span className="text-amber-300">🚀 Lò Xo</span>
              <span className="text-rose-300">⭐ +30đ</span>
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

        {/* GAME OVER OVERLAY */}
        {state.phase === 'game_over' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3">
            <div className="w-full max-w-[372px] rounded-2xl bg-slate-900 border border-amber-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Là Vua Nhảy Mây Hôm Nay!'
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
                    ☁️ {myPlayer?.maxAltitudeMeters ?? hud.myAltitude}m · ⭐{' '}
                    {myPlayer?.starsCollected ?? hud.myStars}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-sky-400/35 p-2">
                  <div className="font-bold text-sky-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.score ?? hud.oppScore}đ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    ☁️ {opponent?.maxAltitudeMeters ?? hud.oppAltitude}m · ⭐{' '}
                    {opponent?.starsCollected ?? hud.oppStars}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-sky-400 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  Nhảy Lại!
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
                🚀 Luật Chơi Nhảy Mây Đôi 60fps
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
                <strong className="text-amber-300">1. Đua leo trời {durationSec} giây:</strong> Bé
                Gấu tự bật lên mỗi khi chạm mây! Giữ <strong>◀ Trái / Phải ▶</strong>, vuốt ngang
                trên màn hình hoặc dùng phím <strong>← → / A D</strong> — có thể đi xuyên cạnh trái
                ↔ phải cực mượt!
              </li>
              <li>
                <strong className="text-sky-300">2. 4 loại mây kỳ diệu:</strong> Mây trắng cố định,
                mây xanh da trời trượt ngang, mây cam nứt vỡ sau 1 lần bật, và{' '}
                <strong>Mây Lò Xo Vàng 🚀</strong> phóng vọt siêu cao!
              </li>
              <li>
                <strong className="text-rose-300">3. Tính điểm:</strong> Mỗi mét độ cao đỉnh cộng{' '}
                <strong>+5đ</strong>, ăn mỗi <strong>Sao Tim ⭐</strong> cộng ngay{' '}
                <strong>+30đ</strong>. Hết {durationSec}s hoặc rơi khỏi đáy màn hình sẽ chốt điểm —
                ai cao điểm hơn thắng!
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
                      Chưa có tin nhắn nào. Cổ vũ người thương bật Lò Xo Vàng lên đỉnh nhé!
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
