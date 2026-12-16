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
  WHACK_BOT_PROFILES,
  createWhackArenaFrame,
  getWhackAMolePlayer,
  hitWhackBurrow,
  stepWhackArenaFrame,
  type MoleKind,
  type WhackAMoleAction,
  type WhackAMoleState,
  type WhackArenaFrame,
  type WhackBotDifficulty,
  type WhackBurrowSlot,
} from '../../../../../packages/shared/src/games/whackamole/index';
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

export interface WhackAMoleGameProps {
  snapshot: RoomSnapshot;
  state: WhackAMoleState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: WhackAMoleAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface MeadowBgCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface MalletSwingFx {
  x: number;
  y: number;
  elapsed: number;
  duration: number;
  kind: MoleKind | 'miss';
}

interface WhackParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface WhackPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface LiveWhackHud {
  timeLeftSec: number;
  feverActive: boolean;
  myScore: number;
  myHits: number;
  myGolden: number;
  myBombs: number;
  myCombo: number;
  myMaxCombo: number;
  oppScore: number;
  oppGolden: number;
}

const VIRTUAL_W = 720;
const VIRTUAL_H = 500;
const BURROW_RX = 68;
const BURROW_RY = 24;

const BURROW_CENTERS: readonly { x: number; y: number }[] = [
  { x: 162, y: 158 },
  { x: 360, y: 158 },
  { x: 558, y: 158 },
  { x: 162, y: 294 },
  { x: 360, y: 294 },
  { x: 558, y: 294 },
  { x: 162, y: 430 },
  { x: 360, y: 430 },
  { x: 558, y: 430 },
];

const DIFFICULTY_LABELS: Record<WhackBotDifficulty, string> = {
  easy: 'Dễ',
  normal: 'Vừa',
  hard: 'Khó',
};

function buildStaticMeadowCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / VIRTUAL_W;
  const sy = height / VIRTUAL_H;
  ctx.save();
  ctx.scale(sx, sy);

  // 1. Warm pastel sky strip at top
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 118);
  skyGrad.addColorStop(0, '#FFE4E6');
  skyGrad.addColorStop(0.65, '#FEF3C7');
  skyGrad.addColorStop(1, '#D1FAE5');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, VIRTUAL_W, 118);

  // Cute fluffy pastel clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const drawCloud = (cx: number, cy: number, s: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 18 * s, 0, Math.PI * 2);
    ctx.arc(cx + 18 * s, cy - 5 * s, 22 * s, 0, Math.PI * 2);
    ctx.arc(cx + 38 * s, cy, 17 * s, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(72, 34, 0.9);
  drawCloud(315, 26, 0.85);
  drawCloud(565, 36, 0.95);

  // 2. Rolling sunny emerald meadow hills
  ctx.fillStyle = '#6EE7B7';
  ctx.beginPath();
  ctx.moveTo(0, 108);
  ctx.quadraticCurveTo(180, 62, 360, 96);
  ctx.quadraticCurveTo(540, 128, VIRTUAL_W, 82);
  ctx.lineTo(VIRTUAL_W, VIRTUAL_H);
  ctx.lineTo(0, VIRTUAL_H);
  ctx.closePath();
  ctx.fill();

  const lawnGrad = ctx.createLinearGradient(0, 95, 0, VIRTUAL_H);
  lawnGrad.addColorStop(0, '#34D399');
  lawnGrad.addColorStop(0.5, '#10B981');
  lawnGrad.addColorStop(1, '#047857');
  ctx.fillStyle = lawnGrad;
  ctx.beginPath();
  ctx.moveTo(0, 102);
  ctx.quadraticCurveTo(220, 82, 420, 104);
  ctx.quadraticCurveTo(590, 120, VIRTUAL_W, 96);
  ctx.lineTo(VIRTUAL_W, VIRTUAL_H);
  ctx.lineTo(0, VIRTUAL_H);
  ctx.closePath();
  ctx.fill();

  // Subtle decorative sunlit stripes on lawn
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(0, 180, VIRTUAL_W, 48);
  ctx.fillRect(0, 316, VIRTUAL_W, 48);
  ctx.fillRect(0, 452, VIRTUAL_W, 48);

  // Tiny scattered meadow blossoms
  const blossoms: readonly [number, number, string][] = [
    [54, 140, '#FDA4AF'],
    [262, 118, '#FEF08A'],
    [462, 124, '#FDA4AF'],
    [664, 152, '#FFFFFF'],
    [62, 274, '#FEF08A'],
    [264, 252, '#FFFFFF'],
    [458, 256, '#FDA4AF'],
    [658, 286, '#FEF08A'],
    [58, 412, '#FFFFFF'],
    [260, 390, '#FDA4AF'],
    [464, 392, '#FEF08A'],
    [662, 418, '#FDA4AF'],
  ];
  for (const [bx, by, col] of blossoms) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(bx, by, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Static 9 Burrow Back Mounds & Dark Hole Interiors
  for (let i = 0; i < BURROW_CENTERS.length; i++) {
    const { x, y } = BURROW_CENTERS[i];

    // Outer soft grass shadow ring
    ctx.fillStyle = 'rgba(6, 78, 59, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, BURROW_RX + 14, BURROW_RY + 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich brown dirt mound rim
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, BURROW_RX + 8, BURROW_RY + 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, BURROW_RX + 4, BURROW_RY + 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep dark burrow hole interior
    const holeGrad = ctx.createRadialGradient(x, y - 4, 8, x, y + 2, BURROW_RX);
    holeGrad.addColorStop(0, '#0F0805');
    holeGrad.addColorStop(0.75, '#1C100B');
    holeGrad.addColorStop(1, '#3B1D0F');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.ellipse(x, y, BURROW_RX - 3, BURROW_RY - 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return off;
}

function drawBurrowFrontLip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  keyNum: number
): void {
  // Front earthen rim covering the lower edge of the emerging mole
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, BURROW_RX + 7, BURROW_RY + 2, 0, 0.08 * Math.PI, 0.92 * Math.PI);
  ctx.lineTo(x - (BURROW_RX + 5), y + 8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, BURROW_RX - 1, BURROW_RY - 1, 0, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  // Compact numbered key badge (1..9) on right dirt edge
  const kx = x + BURROW_RX - 6;
  const ky = y + 18;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.arc(kx, ky, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#FEF3C7';
  ctx.font = '800 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(keyNum), kx, ky + 0.5);
}

function drawKawaiiMole(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: MoleKind,
  progress: number,
  whacked: boolean,
  timeSec: number
): void {
  if (progress <= 0.02) return;

  // Clip strictly above the front dirt mouth so mole pops naturally out of the hole
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - BURROW_RX - 24, y - 135, (BURROW_RX + 24) * 2, 138);
  ctx.clip();

  const popHeight = 76 * progress;
  const baseY = y + 18 - popHeight;
  const scaleX = whacked ? 1.16 : 1;
  const scaleY = whacked ? 0.76 : 1;

  ctx.translate(x, baseY + 52);
  ctx.scale(scaleX, scaleY);
  ctx.translate(0, -52);

  if (kind === 'bomb') {
    // Glossy charcoal-crimson bomb mole
    ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 26, 52, 0, Math.PI * 2);
    ctx.fill();

    // Fuse cap + braided cord
    ctx.fillStyle = '#475569';
    ctx.fillRect(-10, -24, 20, 12);
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(14, -40, 22, -34);
    ctx.stroke();

    // Live dancing spark star at fuse tip
    const sparkR = 7 + Math.sin(timeSec * 24) * 2.5;
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(23, -34, sparkR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(23, -34, sparkR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Round bomb body
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 28, 43, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(-4, 24, 37, 0, Math.PI * 2);
    ctx.fill();

    // Specular highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-16, 8, 9, 14, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Crimson warning band
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(-24, 42, 48, 8);

    // Grumpy glowing eyes + brows
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(-13, 22, 6, 0, Math.PI * 2);
    ctx.arc(13, 22, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, 11);
    ctx.lineTo(-6, 17);
    ctx.moveTo(22, 11);
    ctx.lineTo(6, 17);
    ctx.stroke();
  } else {
    const isGolden = kind === 'golden';

    // Golden aura ring for Golden Crown Mole
    if (isGolden) {
      const auraR = 52 + Math.sin(timeSec * 9) * 3;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
      ctx.beginPath();
      ctx.arc(0, 22, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Little round ears
    ctx.fillStyle = isGolden ? '#D97706' : '#78350F';
    ctx.beginPath();
    ctx.arc(-34, 6, 11, 0, Math.PI * 2);
    ctx.arc(34, 6, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isGolden ? '#FEF08A' : '#FDA4AF';
    ctx.beginPath();
    ctx.arc(-34, 6, 5.5, 0, Math.PI * 2);
    ctx.arc(34, 6, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Cute domed mole body
    ctx.fillStyle = isGolden ? '#CA8A04' : '#78350F';
    ctx.beginPath();
    ctx.arc(0, 24, 43, Math.PI, 0);
    ctx.lineTo(43, 86);
    ctx.lineTo(-43, 86);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isGolden ? '#FACC15' : '#B45309';
    ctx.beginPath();
    ctx.arc(0, 24, 39, Math.PI, 0);
    ctx.lineTo(39, 86);
    ctx.lineTo(-39, 86);
    ctx.closePath();
    ctx.fill();

    // Soft cream tummy patch
    ctx.fillStyle = isGolden ? '#FEF9C3' : '#FEF3C7';
    ctx.beginPath();
    ctx.ellipse(0, 52, 24, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rosy blush cheeks
    ctx.fillStyle = isGolden ? 'rgba(251, 113, 133, 0.65)' : 'rgba(251, 113, 133, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-22, 28, 7.5, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(22, 28, 7.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes (cute button eyes OR dizzy X eyes when whacked!)
    if (whacked) {
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-20, 12);
      ctx.lineTo(-10, 22);
      ctx.moveTo(-10, 12);
      ctx.lineTo(-20, 22);
      ctx.moveTo(10, 12);
      ctx.lineTo(20, 22);
      ctx.moveTo(20, 12);
      ctx.lineTo(10, 22);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-15, 16, 6.2, 0, Math.PI * 2);
      ctx.arc(15, 16, 6.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-17, 13.8, 2.3, 0, Math.PI * 2);
      ctx.arc(13, 13.8, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pink nose snout + tiny smile + whiskers
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.ellipse(0, 25, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-28, 24);
    ctx.lineTo(-16, 26);
    ctx.moveTo(28, 24);
    ctx.lineTo(16, 26);
    ctx.stroke();

    // Royal 3-prong Golden Crown on Golden Mole!
    if (isGolden) {
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, -14);
      ctx.lineTo(-22, -33);
      ctx.lineTo(-9, -23);
      ctx.lineTo(0, -37);
      ctx.lineTo(9, -23);
      ctx.lineTo(22, -33);
      ctx.lineTo(18, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crown center ruby gem
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(0, -21, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawMalletAndPow(
  ctx: CanvasRenderingContext2D,
  fx: MalletSwingFx
): void {
  const t = Math.min(1, fx.elapsed / fx.duration);
  const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;

  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);

  // Cartoon starburst POW behind impact when hitting a mole
  if (fx.kind !== 'miss') {
    const burstR = (26 + t * 24) * (fx.kind === 'golden' ? 1.2 : 1);
    ctx.fillStyle =
      fx.kind === 'bomb' ? '#F43F5E' : fx.kind === 'golden' ? '#FACC15' : '#FB923C';
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const r = i % 2 === 0 ? burstR : burstR * 0.52;
      const a = (i * Math.PI) / 6;
      const px = fx.x + Math.cos(a) * r;
      const py = fx.y - 36 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Animated toy hammer swing (pivot near bottom-right of burrow)
  const swingAngle = -0.85 + Math.min(1, t * 2.2) * 1.15;
  ctx.translate(fx.x + 56, fx.y - 12);
  ctx.rotate(swingAngle);

  // Wooden handle
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-6, -64, 12, 64);
  ctx.fillStyle = '#FEF3C7';
  ctx.fillRect(-3, -60, 4, 56);

  // Cute pink & gold plush toy mallet head (100% Safari-safe rounded rect)
  ctx.fillStyle = '#E11D48';
  ctx.beginPath();
  ctx.moveTo(-18, -86);
  ctx.lineTo(18, -86);
  ctx.quadraticCurveTo(28, -86, 28, -76);
  ctx.lineTo(28, -66);
  ctx.quadraticCurveTo(28, -56, 18, -56);
  ctx.lineTo(-18, -56);
  ctx.quadraticCurveTo(-28, -56, -28, -66);
  ctx.lineTo(-28, -76);
  ctx.quadraticCurveTo(-28, -86, -18, -86);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(-26, -86, 9, 30);
  ctx.fillRect(17, -86, 9, 30);

  ctx.restore();
}

export function WhackAMoleGame({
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
}: WhackAMoleGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<MeadowBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 500,
    h: 348,
  });

  const durationSec = state.durationSec || state.settings.durationSec;
  const myFrameRef = useRef<WhackArenaFrame>(createWhackArenaFrame(durationSec));
  const botFrameRef = useRef<WhackArenaFrame>(createWhackArenaFrame(durationSec));
  const botWhackTimerMsRef = useRef<number>(600);
  const syncTimerMsRef = useRef<number>(0);
  const myFinishedReportedRef = useRef<boolean>(false);
  const botFinishedReportedRef = useRef<boolean>(false);
  const prevFeverRef = useRef<boolean>(false);
  const shakeSecRef = useRef<number>(0);

  const malletFxRef = useRef<MalletSwingFx | null>(null);
  const particlesRef = useRef<WhackParticle[]>([]);
  const popupsRef = useRef<WhackPopup[]>([]);

  const stateRef = useRef<WhackAMoleState>(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [botDifficulty, setBotDifficulty] = useState<WhackBotDifficulty>('normal');
  const botDifficultyRef = useRef<WhackBotDifficulty>('normal');
  botDifficultyRef.current = botDifficulty;

  const [feverRibbonKey, setFeverRibbonKey] = useState<number | null>(null);
  const feverTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<LiveWhackHud>({
    timeLeftSec: durationSec,
    feverActive: false,
    myScore: 0,
    myHits: 0,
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
  const roundKeyRef = useRef<string>('');

  const myPlayer = useMemo(
    () => getWhackAMolePlayer(state, myPlayerId) ?? state.players[0],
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
    opponentIsBot,
    shouldDriveBot,
  });
  metaRef.current = {
    myId: myPlayer?.id ?? myPlayerId,
    oppId: opponent?.id ?? 'p2',
    opponentIsBot,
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
      myHits: f.hits,
      myGolden: f.goldenHits,
      myBombs: f.bombsHit,
      myCombo: f.combo,
      myMaxCombo: f.maxCombo,
      oppScore: metaRef.current.shouldDriveBot ? bf.score : oppState?.score ?? 0,
      oppGolden: metaRef.current.shouldDriveBot ? bf.goldenHits : oppState?.goldenHits ?? 0,
    });
  }, []);

  // Reset local arenas cleanly whenever a new round starts
  const roundKey = `${state.roundNumber}-${state.phase}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      myFrameRef.current = createWhackArenaFrame(durationSec);
      botFrameRef.current = createWhackArenaFrame(durationSec);
      botWhackTimerMsRef.current = 550;
      syncTimerMsRef.current = 0;
      myFinishedReportedRef.current = false;
      botFinishedReportedRef.current = false;
      prevFeverRef.current = false;
      shakeSecRef.current = 0;
      malletFxRef.current = null;
      particlesRef.current = [];
      popupsRef.current = [];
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

  // Responsive 720:500 canvas fitting via ResizeObserver (0 overflow on 667x375 / 844x390 / 1440x900)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = VIRTUAL_W / VIRTUAL_H;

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

  // Core whack handler (shared by canvas pointerdown AND keyboard 1..9!)
  const whackBurrow = useCallback(
    (burrowIdx: number) => {
      if (stateRef.current.phase !== 'playing' || myFrameRef.current.finished) return;
      if (burrowIdx < 0 || burrowIdx >= BURROW_CENTERS.length) return;

      const center = BURROW_CENTERS[burrowIdx];
      const res = hitWhackBurrow(myFrameRef.current, burrowIdx);
      myFrameRef.current = res.frame;

      malletFxRef.current = {
        x: center.x,
        y: center.y,
        elapsed: 0,
        duration: 0.17,
        kind: res.moleKind ?? 'miss',
      };

      if (res.hit && res.moleKind) {
        const burstColor =
          res.moleKind === 'bomb'
            ? '#F43F5E'
            : res.moleKind === 'golden'
              ? '#FACC15'
              : '#34D399';
        const burstCount = res.moleKind === 'golden' ? 14 : 9;
        for (let i = 0; i < burstCount; i++) {
          if (particlesRef.current.length >= 36) break;
          const ang = (Math.PI * 2 * i) / burstCount + Math.random() * 0.3;
          const spd = 85 + Math.random() * 145;
          particlesRef.current.push({
            x: center.x,
            y: center.y - 30,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 40,
            size: 4 + Math.random() * 4,
            color: burstColor,
            life: 0.36 + Math.random() * 0.2,
            maxLife: 0.55,
          });
        }

        if (res.moleKind === 'bomb') {
          shakeSecRef.current = 0.24;
          soundManager.playAlert();
          popupsRef.current.push({
            x: center.x,
            y: center.y - 52,
            text: `${res.pointsDelta} 💥`,
            color: '#FDA4AF',
            life: 0.8,
            maxLife: 0.8,
          });
        } else if (res.moleKind === 'golden') {
          soundManager.playBigHit();
          popupsRef.current.push({
            x: center.x,
            y: center.y - 56,
            text: `+${res.pointsDelta} 👑`,
            color: '#FEF08A',
            life: 0.85,
            maxLife: 0.85,
          });
        } else {
          if (res.combo >= 4) soundManager.playCorrect();
          else soundManager.playStone();
          popupsRef.current.push({
            x: center.x,
            y: center.y - 50,
            text: res.feverActive ? `+${res.pointsDelta} ⚡` : `+${res.pointsDelta}`,
            color: res.feverActive ? '#FDE047' : '#A7F3D0',
            life: 0.72,
            maxLife: 0.72,
          });
        }
      } else {
        soundManager.playCardDeal();
        popupsRef.current.push({
          x: center.x,
          y: center.y - 34,
          text: 'Trượt!',
          color: '#E2E8F0',
          life: 0.5,
          maxLife: 0.5,
        });
      }

      syncHudSnapshot();
    },
    [syncHudSnapshot]
  );

  // Keyboard 1..9 & Numpad 1..9 instant whack!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (stateRef.current.phase !== 'playing' || e.repeat) return;

      const match = /^(Digit|Numpad)([1-9])$/.exec(e.code);
      if (match) {
        e.preventDefault();
        whackBurrow(Number(match[2]) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [whackBurrow]);

  // Canvas zero-latency touch/pointer whack
  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const vx = ((e.clientX - rect.left) / rect.width) * VIRTUAL_W;
    const vy = ((e.clientY - rect.top) / rect.height) * VIRTUAL_H;

    let bestIdx = -1;
    let bestDistSq = Infinity;
    for (let i = 0; i < BURROW_CENTERS.length; i++) {
      const c = BURROW_CENTERS[i];
      // Offset hitbox center slightly upward to cover popped-up mole head!
      const dx = vx - c.x;
      const dy = vy - (c.y - 26);
      const dSq = dx * dx + dy * dy;
      if (dSq < 96 * 96 && dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      e.preventDefault();
      whackBurrow(bestIdx);
    }
  };

  // Victory confetti on match end
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId === myPlayer?.id) {
      soundManager.playWin();
      confetti({
        particleCount: 85,
        spread: 74,
        origin: { y: 0.6 },
        colors: ['#FACC15', '#F43F5E', '#34D399', '#38BDF8', '#FB923C'],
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

  // Unified 60fps simulation + opaque Canvas 2D render loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;

    const renderMeadow = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const frame = myFrameRef.current;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || VIRTUAL_W));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || VIRTUAL_H));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(1, Math.min(Math.floor(VIRTUAL_W * maxDpr), Math.floor(cssW * maxDpr)));
      const targetH = Math.max(1, Math.min(Math.floor(VIRTUAL_H * maxDpr), Math.floor(cssH * maxDpr)));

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
          canvas: buildStaticMeadowCanvas(targetW, targetH),
          width: targetW,
          height: targetH,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit cached sunny meadow + burrows
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / VIRTUAL_W;
      const scaleY = targetH / VIRTUAL_H;
      let shakeX = 0;
      let shakeY = 0;
      if (shakeSecRef.current > 0) {
        const amp = Math.min(7, shakeSecRef.current * 28);
        shakeX = (Math.random() * 2 - 1) * amp;
        shakeY = (Math.random() * 2 - 1) * amp;
      }
      ctx.setTransform(scaleX, 0, 0, scaleY, shakeX * scaleX, shakeY * scaleY);

      // Fever ×2 golden pulsing arena frame overlay
      if (frame.feverActive) {
        const pulseAlpha = 0.35 + Math.sin(nowSec * 12) * 0.2;
        ctx.strokeStyle = `rgba(250, 204, 21, ${pulseAlpha.toFixed(3)})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, VIRTUAL_W - 10, VIRTUAL_H - 10);
      }

      // Draw all 9 burrows row by row (mole clipped inside burrow -> front dirt lip on top!)
      for (let i = 0; i < frame.burrows.length; i++) {
        const slot: WhackBurrowSlot = frame.burrows[i];
        const center = BURROW_CENTERS[i];
        const drawKind = slot.phase === 'whacked' ? slot.hitKind : slot.mole;
        if (drawKind) {
          drawKawaiiMole(
            ctx,
            center.x,
            center.y,
            drawKind,
            slot.progress,
            slot.phase === 'whacked',
            nowSec
          );
        }
        drawBurrowFrontLip(ctx, center.x, center.y, i + 1);
      }

      // Active cartoon toy mallet swing & starburst POW
      if (malletFxRef.current) {
        drawMalletAndPow(ctx, malletFxRef.current);
      }

      // Pooled burst particles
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

      // Floating score popups
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '900 22px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pop of popupsRef.current) {
          const ratio = Math.max(0, pop.life / pop.maxLife);
          ctx.globalAlpha = ratio;
          ctx.fillStyle = '#0F172A';
          ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, pop.y);
        }
        ctx.restore();
      }
    };

    const tick = (nowMs: number) => {
      const dtMs = Math.min(50, Math.max(1, nowMs - lastTs));
      lastTs = nowMs;
      const dtSec = dtMs / 1000;

      // Step visual FX
      if (shakeSecRef.current > 0) shakeSecRef.current = Math.max(0, shakeSecRef.current - dtSec);
      if (malletFxRef.current) {
        malletFxRef.current.elapsed += dtSec;
        if (malletFxRef.current.elapsed >= malletFxRef.current.duration) {
          malletFxRef.current = null;
        }
      }
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.vy += 380 * dtSec;
        p.life -= dtSec;
        if (p.life <= 0) particlesRef.current.splice(i, 1);
      }
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 48 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      if (stateRef.current.phase === 'playing') {
        // Step My 9-burrow arena
        const nextMy = stepWhackArenaFrame(myFrameRef.current, dtMs);
        myFrameRef.current = nextMy;

        // Trigger Fever ×2 ribbon once when entering final 12 seconds!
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

        // Step live Rival Bot arena cleanly in parallel
        if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
          botFrameRef.current = stepWhackArenaFrame(botFrameRef.current, dtMs);
          botWhackTimerMsRef.current -= dtMs;
          if (botWhackTimerMsRef.current <= 0 && !botFrameRef.current.finished) {
            const prof = WHACK_BOT_PROFILES[botDifficultyRef.current];
            botWhackTimerMsRef.current =
              prof.whackIntervalMs * (0.75 + Math.random() * 0.5);

            const readySlots = botFrameRef.current.burrows.filter(
              (b) => b.mole !== null && (b.phase === 'up' || (b.phase === 'rising' && b.progress > 0.5))
            );
            const goldenTarget = readySlots.find((b) => b.mole === 'golden');
            const normalTarget = readySlots.find((b) => b.mole === 'normal');
            const bombTarget = readySlots.find((b) => b.mole === 'bomb');

            if (goldenTarget && Math.random() < prof.accuracy) {
              botFrameRef.current = hitWhackBurrow(botFrameRef.current, goldenTarget.index).frame;
            } else if (normalTarget && Math.random() < prof.accuracy) {
              botFrameRef.current = hitWhackBurrow(botFrameRef.current, normalTarget.index).frame;
            } else if (bombTarget && Math.random() < prof.bombSlipChance) {
              botFrameRef.current = hitWhackBurrow(botFrameRef.current, bombTarget.index).frame;
            }
          }
        }

        // Periodic live score sync (every 1.8s)
        syncTimerMsRef.current += dtMs;
        if (syncTimerMsRef.current >= 1800) {
          syncTimerMsRef.current = 0;
          if (!nextMy.finished) {
            void onActionRef.current({
              type: 'REPORT_SCORE',
              playerId: metaRef.current.myId,
              score: nextMy.score,
              hits: nextMy.hits,
              goldenHits: nextMy.goldenHits,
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
              hits: bf.hits,
              goldenHits: bf.goldenHits,
              bombsHit: bf.bombsHit,
              maxCombo: bf.maxCombo,
            });
          }
        }

        // Finalize round cleanly when 45s clock completes!
        if (nextMy.finished && !myFinishedReportedRef.current) {
          myFinishedReportedRef.current = true;
          void onActionRef.current({
            type: 'FINISH_ROUND',
            playerId: metaRef.current.myId,
            score: nextMy.score,
            hits: nextMy.hits,
            goldenHits: nextMy.goldenHits,
            bombsHit: nextMy.bombsHit,
            maxCombo: nextMy.maxCombo,
          });
        }
        if (
          metaRef.current.shouldDriveBot &&
          botFrameRef.current.finished &&
          !botFinishedReportedRef.current
        ) {
          botFinishedReportedRef.current = true;
          const bf = botFrameRef.current;
          void onActionRef.current({
            type: 'FINISH_ROUND',
            playerId: metaRef.current.oppId,
            score: bf.score,
            hits: bf.hits,
            goldenHits: bf.goldenHits,
            bombsHit: bf.bombsHit,
            maxCombo: bf.maxCombo,
          });
        }

        // Smooth 5Hz HUD refresh (zero per-frame React re-render overhead!)
        hudAccumMs += dtMs;
        if (hudAccumMs >= 200) {
          hudAccumMs = 0;
          syncHudSnapshot();
        }
      }

      renderMeadow(nowMs / 1000);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [syncHudSnapshot]);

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
  const winnerPlayer = state.winnerId ? getWhackAMolePlayer(state, state.winnerId) : null;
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
          <span className="text-[11px] sm:text-xs font-extrabold tracking-tight text-amber-200 truncate">
            🔨 Đập Chuột #{snapshot.roomCode}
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
            title="Luật chơi Đập Chuột Chũi"
            aria-label="Luật chơi Đập Chuột Chũi"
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
      {/* Main Zero-Scroll Landscape Arena + Live Race Controls */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Sunny Meadow 9-Burrow Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className={`relative rounded-2xl overflow-hidden border-2 shadow-2xl bg-[#10B981] ${
              hud.feverActive ? 'border-amber-300' : 'border-emerald-200/60'
            }`}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              className="block w-full h-full touch-none select-none cursor-pointer"
              aria-label="Sân cỏ Đập Chuột Chũi 60fps"
            />

            {/* Dramatic 1.5s FEVER ×2 Callout Ribbon */}
            {feverRibbonKey !== null && (
              <div
                key={feverRibbonKey}
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-5 py-2 text-center font-black text-sm sm:text-lg text-white shadow-2xl whitespace-nowrap anim-tile-pop"
              >
                ⚡ FEVER ×2! ĐIỂM GẤP ĐÔI!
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

        {/* RIGHT HUD: Countdown Clock + Live Rival Race Bar + Bot Difficulty + Legend */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[178px] sm:w-[214px] lg:w-[252px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Countdown Clock & Fever Badge */}
          <div
            className={`shrink-0 rounded-xl border px-2.5 py-1.5 flex items-center justify-between ${
              hud.feverActive
                ? 'bg-gradient-to-r from-amber-500/35 to-rose-600/40 border-amber-300 animate-pulse'
                : 'bg-slate-900/85 border-white/15'
            }`}
          >
            <div>
              <div className="text-[9px] uppercase tracking-wider font-extrabold text-slate-300">
                {hud.feverActive ? '⚡ FEVER ×2' : '⏱️ Thời gian'}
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
              <div className="text-[9px] uppercase font-bold text-slate-400">Combo</div>
              <div
                className={`text-sm sm:text-lg font-black tabular-nums leading-tight ${
                  hud.myCombo >= 3 ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                ×{Math.max(1, hud.myCombo)}
              </div>
            </div>
          </div>

          {/* Live Rival Score Race Panel */}
          <div className="flex-1 min-h-0 rounded-xl bg-slate-900/85 border border-white/15 p-2 flex flex-col justify-center gap-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] sm:text-xs font-extrabold">
                <span className="text-rose-200 truncate">
                  {myAvatar.emoji} {myPlayer?.name}
                </span>
                <span className="text-amber-300 tabular-nums shrink-0">{hud.myScore}đ</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 transition-all duration-200"
                  style={{ width: `${myPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[9px] text-slate-300 font-bold">
                <span>🔨 {hud.myHits} trúng</span>
                <span>👑 {hud.myGolden} vàng</span>
                <span>💥 {hud.myBombs} bom</span>
              </div>
            </div>

            <div className="border-t border-white/10 pt-1.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] sm:text-xs font-extrabold">
                <span className="text-sky-200 truncate">
                  {opponentIsBot ? '🤖' : oppAvatar.emoji} {opponent?.name}
                </span>
                <span className="text-sky-300 tabular-nums shrink-0">{hud.oppScore}đ</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-200"
                  style={{ width: `${oppPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Bot Difficulty Toggle (when playing vs Bot) */}
          {opponentIsBot && (
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900/85 border border-white/15 p-1 shrink-0">
              {(['easy', 'normal', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setBotDifficulty(diff)}
                  className={`rounded-lg py-1 text-[10px] font-extrabold transition-colors ${
                    botDifficulty === diff
                      ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          )}

          {/* Mole Legend + Quick Reactions */}
          <div className="flex flex-col gap-1 shrink-0">
            <div className="rounded-xl bg-slate-950/80 border border-white/10 px-2 py-1 text-[9px] sm:text-[10px] font-bold text-slate-200 flex items-center justify-between">
              <span>🐹 +10×</span>
              <span className="text-amber-300">👑 +30×</span>
              <span className="text-rose-300">💣 -20</span>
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
                  ? 'Bạn Vô Địch Đập Chuột!'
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
                    👑 {myPlayer?.goldenHits ?? hud.myGolden} · Max ×{myPlayer?.maxCombo ?? hud.myMaxCombo}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-sky-400/30 p-2">
                  <div className="font-bold text-sky-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.score ?? hud.oppScore}đ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    👑 {opponent?.goldenHits ?? hud.oppGolden} · Max ×{opponent?.maxCombo ?? 1}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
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
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-400/35 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-amber-200">
                🔨 Luật Chơi Đập Chuột Chũi 60fps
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
                <strong className="text-emerald-300">1. Đua điểm {durationSec} giây:</strong> Chạm
                nhanh vào các chú chuột trồi lên (hoặc nhấn phím <strong>1–9</strong> trên bàn
                phím) để ghi điểm cao hơn đối thủ!
              </li>
              <li>
                <strong className="text-amber-300">2. Hệ số Combo:</strong> Chuột Nâu{' '}
                <strong>+10 × Combo</strong>, Chuột Hoàng Kim 👑 <strong>+30 × Combo</strong> (tối
                đa ×5)! Đập hụt ô trống sẽ ngắt chuỗi Combo.
              </li>
              <li>
                <strong className="text-rose-300">3. Né Chuột Bom 💣:</strong> Đập nhầm Chuột Bom sẽ
                bị trừ <strong>-20 điểm</strong> và mất sạch Combo!
              </li>
              <li>
                <strong className="text-cyan-300">4. ⚡ FEVER ×2 (12 giây cuối):</strong> Chuột
                xuất hiện dồn dập hơn và <strong>MỌI ĐIỂM ĐỀU NHÂN ĐÔI ×2</strong> để lật kèo ngoạn
                mục!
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
                      Chưa có tin nhắn nào. Cổ vũ nhau đập chuột nào!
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
