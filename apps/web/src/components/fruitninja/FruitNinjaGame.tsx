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
  FRUIT_ARENA_H,
  FRUIT_ARENA_W,
  applyFruitBladeSegment,
  computeFruitBotSlash,
  createFruitArenaFrame,
  getFruitNinjaPlayer,
  stepFruitArenaFrame,
  type EdibleFruitKind,
  type FruitArenaFrame,
  type FruitBody,
  type FruitBotDifficulty,
  type FruitHalf,
  type FruitNinjaAction,
  type FruitNinjaState,
} from '../../../../../packages/shared/src/games/fruitninja/index';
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

export interface FruitNinjaGameProps {
  snapshot: RoomSnapshot;
  state: FruitNinjaState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: FruitNinjaAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface DojoBgCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface BladePoint {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface JuiceSplat {
  x: number;
  y: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
  seed: number;
}

interface FruitPopup {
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
  tone: 'gold' | 'rose' | 'emerald';
}

interface LiveFruitHud {
  timeLeftSec: number;
  lives: number;
  myFinished: boolean;
  myScore: number;
  mySliced: number;
  myMaxCombo: number;
  oppScore: number;
  oppSliced: number;
}

const DIFFICULTY_LABELS: Record<FruitBotDifficulty, string> = {
  easy: 'Dễ',
  normal: 'Vừa',
  hard: 'Khó',
};

function buildStaticDojoCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / FRUIT_ARENA_W;
  const sy = height / FRUIT_ARENA_H;
  ctx.save();
  ctx.scale(sx, sy);

  // 1. Warm Japanese dojo horizontal wooden planks
  const plankCount = 8;
  const plankH = FRUIT_ARENA_H / plankCount;
  const plankShades = [
    '#5C3317',
    '#6B3C1B',
    '#532D14',
    '#65381A',
    '#593116',
    '#6F401E',
    '#552E15',
    '#623619',
  ];

  for (let i = 0; i < plankCount; i++) {
    const py = i * plankH;
    ctx.fillStyle = plankShades[i % plankShades.length];
    ctx.fillRect(0, py, FRUIT_ARENA_W, plankH + 1);

    // Subtle warm sunlit wood grain lines
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.055)';
    ctx.lineWidth = 1.5;
    for (let g = 1; g <= 3; g++) {
      const gy = py + (plankH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        FRUIT_ARENA_W * 0.3,
        gy + (i % 2 === 0 ? 4 : -4),
        FRUIT_ARENA_W * 0.7,
        gy + (i % 2 === 0 ? -4 : 4),
        FRUIT_ARENA_W,
        gy
      );
      ctx.stroke();
    }

    // Recessed plank seam groove
    ctx.fillStyle = 'rgba(28, 13, 5, 0.55)';
    ctx.fillRect(0, py, FRUIT_ARENA_W, 2.2);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
    ctx.fillRect(0, py + 2.2, FRUIT_ARENA_W, 1);
  }

  // 2. Warm dojo lantern radial spotlight & subtle dark perimeter vignette
  const lantern = ctx.createRadialGradient(
    FRUIT_ARENA_W * 0.5,
    FRUIT_ARENA_H * 0.44,
    30,
    FRUIT_ARENA_W * 0.5,
    FRUIT_ARENA_H * 0.5,
    400
  );
  lantern.addColorStop(0, 'rgba(253, 224, 71, 0.15)');
  lantern.addColorStop(0.55, 'rgba(120, 53, 15, 0.04)');
  lantern.addColorStop(1, 'rgba(15, 7, 3, 0.58)');
  ctx.fillStyle = lantern;
  ctx.fillRect(0, 0, FRUIT_ARENA_W, FRUIT_ARENA_H);

  // Subtle decorative dojo center crest ring
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(FRUIT_ARENA_W * 0.5, FRUIT_ARENA_H * 0.48, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(FRUIT_ARENA_W * 0.5, FRUIT_ARENA_H * 0.48, 108, 0, Math.PI * 2);
  ctx.stroke();

  // 3. Carved dark lacquer border trim with brass corner studs
  ctx.strokeStyle = '#2A1409';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, FRUIT_ARENA_W - 14, FRUIT_ARENA_H - 14);
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, FRUIT_ARENA_W - 28, FRUIT_ARENA_H - 28);

  const studs: readonly [number, number][] = [
    [14, 14],
    [FRUIT_ARENA_W - 14, 14],
    [14, FRUIT_ARENA_H - 14],
    [FRUIT_ARENA_W - 14, FRUIT_ARENA_H - 14],
  ];
  for (const [bx, by] of studs) {
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(bx - 1, by - 1, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return off;
}

function drawEdibleFruitBody(
  ctx: CanvasRenderingContext2D,
  kind: EdibleFruitKind,
  r: number,
  nowSec: number
): void {
  if (kind === 'watermelon') {
    // Forest green outer rind
    ctx.fillStyle = '#15803D';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // Cream pith ring
    ctx.fillStyle = '#ECFDF5';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.fill();
    // Juicy crimson-rose flesh
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
    ctx.fill();
    // Glossy black seeds
    ctx.fillStyle = '#0F172A';
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, 2.2, 3.6, a + 1.57, 0, Math.PI * 2);
      ctx.fill();
    }
    // Specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.28, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'orange') {
    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
    ctx.fill();
    // 6 citrus segment spokes
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'lemon') {
    ctx.fillStyle = '#EAB308';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.12, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.9, r * 0.64, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.78, r * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.25, r * 0.25, r * 0.12, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'strawberry') {
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.moveTo(0, r * 1.05);
    ctx.bezierCurveTo(-r * 1.08, r * 0.2, -r * 0.9, -r * 0.85, 0, -r * 0.55);
    ctx.bezierCurveTo(r * 0.9, -r * 0.85, r * 1.08, r * 0.2, 0, r * 1.05);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    for (const [sx, sy] of [
      [-6, -2],
      [6, -2],
      [0, 5],
      [-5, 9],
      [5, 9],
    ]) {
      ctx.fillRect(sx - 1.2, sy - 1.2, 2.4, 2.4);
    }
    // Emerald crown
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(-r * 0.62, -r * 0.95);
    ctx.lineTo(-r * 0.18, -r * 0.72);
    ctx.lineTo(0, -r * 1.1);
    ctx.lineTo(r * 0.18, -r * 0.72);
    ctx.lineTo(r * 0.62, -r * 0.95);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'pineapple') {
    // Spiky green crown
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.moveTo(-10, -r * 0.58);
    ctx.lineTo(-14, -r * 1.22);
    ctx.lineTo(-4, -r * 0.85);
    ctx.lineTo(0, -r * 1.32);
    ctx.lineTo(4, -r * 0.85);
    ctx.lineTo(14, -r * 1.22);
    ctx.lineTo(10, -r * 0.58);
    ctx.closePath();
    ctx.fill();
    // Golden oval body
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(0, 3, r * 0.78, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.ellipse(-2, 1, r * 0.6, r * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cross-hatch diamond lines
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(12, 14);
    ctx.moveTo(-12, 4);
    ctx.lineTo(8, 20);
    ctx.moveTo(12, -8);
    ctx.lineTo(-12, 14);
    ctx.moveTo(12, 4);
    ctx.lineTo(-8, 20);
    ctx.stroke();
  } else if (kind === 'peach') {
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(-r * 0.14, 2, r * 0.84, 0, Math.PI * 2);
    ctx.arc(r * 0.14, 2, r * 0.84, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.arc(-r * 0.22, -2, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.ellipse(r * 0.34, -r * 0.78, 9, 4.5, -0.45, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Golden Starfruit (+30đ!)
    const pulse = 1 + Math.sin(nowSec * 10) * 0.08;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * i) / 5 - Math.PI * 0.5;
      const rad = i % 2 === 0 ? r * 1.08 : r * 0.48;
      if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWholeFruit(ctx: CanvasRenderingContext2D, fruit: FruitBody, nowSec: number): void {
  ctx.save();
  ctx.translate(fruit.x, fruit.y);

  if (fruit.kind === 'bomb') {
    const r = fruit.radius;
    // Crimson danger aura
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 2, r * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // Sizzling fuse
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.78);
    ctx.quadraticCurveTo(10, -r * 1.38, 17, -r * 1.15);
    ctx.stroke();

    const spR = 5.2 + Math.sin(nowSec * 28 + fruit.id) * 2;
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(17, -r * 1.15, spR, 0, Math.PI * 2);
    ctx.fill();

    // Dark obsidian sphere
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 2, r * 0.94, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(-5, -4, r * 0.36, 0, Math.PI * 2);
    ctx.fill();

    // Crimson danger X
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, -4);
    ctx.lineTo(7, 10);
    ctx.moveTo(7, -4);
    ctx.lineTo(-7, 10);
    ctx.stroke();
  } else {
    ctx.rotate(fruit.rotation);
    drawEdibleFruitBody(ctx, fruit.kind, fruit.radius, nowSec);
  }

  ctx.restore();
}

function drawSlicedHalf(ctx: CanvasRenderingContext2D, half: FruitHalf, nowSec: number): void {
  const r = half.radius;
  const alpha = Math.max(0, Math.min(1, half.life / 0.35));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(half.x, half.y);
  ctx.rotate(half.cutAngle + half.rotation * 0.45);

  ctx.beginPath();
  if (half.side < 0) {
    ctx.rect(-r * 1.5, -r * 1.5, r * 3, r * 1.5);
  } else {
    ctx.rect(-r * 1.5, 0, r * 3, r * 1.5);
  }
  ctx.clip();

  drawEdibleFruitBody(ctx, half.kind, r, nowSec);

  // Fresh juicy cut sheen along the sliced edge
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();

  ctx.restore();
}

export function FruitNinjaGame({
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
}: FruitNinjaGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<DojoBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 500,
    h: 324,
  });

  const durationSec = state.durationSec || state.settings.durationSec;
  const startLives = state.settings.lives;

  const myFrameRef = useRef<FruitArenaFrame>(createFruitArenaFrame(durationSec, startLives));
  const botFrameRef = useRef<FruitArenaFrame>(createFruitArenaFrame(durationSec, startLives));

  const pointerDownRef = useRef<boolean>(false);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);

  const bladeTrailRef = useRef<BladePoint[]>([]);
  const splatsRef = useRef<JuiceSplat[]>([]);
  const popupsRef = useRef<FruitPopup[]>([]);
  const shakeSecRef = useRef<number>(0);

  const syncAccumMsRef = useRef<number>(0);
  const botSlashCooldownSecRef = useRef<number>(0.42);
  const myFinReportedRef = useRef<boolean>(false);
  const botFinReportedRef = useRef<boolean>(false);
  const roundKeyRef = useRef<string>('');

  const stateRef = useRef<FruitNinjaState>(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [botDifficulty, setBotDifficulty] = useState<FruitBotDifficulty>('normal');
  const botDifficultyRef = useRef<FruitBotDifficulty>('normal');
  botDifficultyRef.current = botDifficulty;

  const [callout, setCallout] = useState<CalloutRibbonState | null>(null);
  const calloutTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const triggerCallout = useCallback((text: string, tone: CalloutRibbonState['tone']) => {
    setCallout({ key: Date.now() + Math.random(), text, tone });
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    calloutTimerRef.current = window.setTimeout(() => {
      calloutTimerRef.current = null;
      setCallout(null);
    }, 1350);
  }, []);

  const myPlayer = useMemo(
    () => getFruitNinjaPlayer(state, myPlayerId) ?? state.players[0],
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

  const [hud, setHud] = useState<LiveFruitHud>({
    timeLeftSec: durationSec,
    lives: startLives,
    myFinished: false,
    myScore: 0,
    mySliced: 0,
    myMaxCombo: 0,
    oppScore: 0,
    oppSliced: 0,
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
      lives: f.lives,
      myFinished: f.finished,
      myScore: f.score,
      mySliced: f.slicedCount,
      myMaxCombo: f.maxCombo,
      oppScore: metaRef.current.shouldDriveBot ? bf.score : oppState?.score ?? 0,
      oppSliced: metaRef.current.shouldDriveBot ? bf.slicedCount : oppState?.slicedCount ?? 0,
    });
  }, []);

  const handleArenaEvents = useCallback(
    (events: FruitArenaFrame['events']) => {
      for (const ev of events) {
        if (ev.kind === 'slice_fruit' || ev.kind === 'slice_golden') {
          if (ev.kind === 'slice_golden') {
            soundManager.playBigHit();
            popupsRef.current.push({
              x: Math.max(54, Math.min(FRUIT_ARENA_W - 54, ev.x)),
              y: Math.max(28, ev.y - 12),
              text: `+${ev.points ?? 30} ⭐`,
              color: '#FEF08A',
              life: 0.85,
              maxLife: 0.85,
            });
          } else {
            soundManager.playCoin();
            popupsRef.current.push({
              x: Math.max(54, Math.min(FRUIT_ARENA_W - 54, ev.x)),
              y: Math.max(28, ev.y - 12),
              text: `+${ev.points ?? 10}`,
              color: '#FFFFFF',
              life: 0.65,
              maxLife: 0.65,
            });
          }
          // Juice splatter on wooden dojo planks
          if (splatsRef.current.length >= 14) splatsRef.current.shift();
          splatsRef.current.push({
            x: ev.x,
            y: ev.y,
            r: 22 + Math.random() * 14,
            color: ev.color,
            life: 4.2,
            maxLife: 4.2,
            seed: Math.random() * 100,
          });
        } else if (ev.kind === 'combo') {
          soundManager.playBigHit();
          const count = ev.comboCount ?? 3;
          const pts = ev.points ?? 30;
          triggerCallout(`⚡ COMBO ×${count}! (+${pts}Đ)`, 'gold');
          popupsRef.current.push({
            x: Math.max(70, Math.min(FRUIT_ARENA_W - 70, ev.x)),
            y: Math.max(36, ev.y - 24),
            text: `⚡ COMBO ×${count} +${pts}`,
            color: '#FACC15',
            life: 1.0,
            maxLife: 1.0,
          });
        } else if (ev.kind === 'slice_bomb') {
          shakeSecRef.current = 0.3;
          soundManager.playAlert();
          triggerCallout('💣 CHÉM TRÚNG BOM! (-1 ♥)', 'rose');
          popupsRef.current.push({
            x: Math.max(54, Math.min(FRUIT_ARENA_W - 54, ev.x)),
            y: Math.max(32, ev.y - 14),
            text: '💥 -1 ♥',
            color: '#FDA4AF',
            life: 0.9,
            maxLife: 0.9,
          });
        }
      }
    },
    [triggerCallout]
  );

  // Perform a blade slash segment on player's dojo
  const performPlayerSlash = useCallback(
    (x1: number, y1: number, x2: number, y2: number) => {
      if (stateRef.current.phase !== 'playing' || myFrameRef.current.finished) return;
      const next = applyFruitBladeSegment(myFrameRef.current, x1, y1, x2, y2);
      myFrameRef.current = next;
      if (next.events.length > 0) {
        handleArenaEvents(next.events);
        syncHudSnapshot();
      }
    },
    [handleArenaEvents, syncHudSnapshot]
  );

  // 1-tap safe quick-slash button (`⚔️ Chém Nhanh` / `Space`)
  const handleQuickSlash = useCallback(() => {
    if (stateRef.current.phase !== 'playing' || myFrameRef.current.finished) return;
    const seg = computeFruitBotSlash(myFrameRef.current, 'hard');
    if (!seg) {
      // Decorative katana flourish even between waves
      bladeTrailRef.current.push(
        { x: 180, y: 280, life: 0.18, maxLife: 0.18 },
        { x: 340, y: 200, life: 0.18, maxLife: 0.18 },
        { x: 500, y: 140, life: 0.18, maxLife: 0.18 }
      );
      soundManager.playStone();
      return;
    }

    // Paint dazzling diagonal katana trail across the target cluster
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      bladeTrailRef.current.push({
        x: seg.x1 + (seg.x2 - seg.x1) * t,
        y: seg.y1 + (seg.y2 - seg.y1) * t,
        life: 0.2,
        maxLife: 0.2,
      });
    }
    if (bladeTrailRef.current.length > 18) {
      bladeTrailRef.current.splice(0, bladeTrailRef.current.length - 18);
    }
    performPlayerSlash(seg.x1, seg.y1, seg.x2, seg.y2);
  }, [performPlayerSlash]);

  // Escape closes modals/drawers; Spacebar triggers quick slash when no modal is open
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
      if (e.code === 'Space') {
        e.preventDefault();
        handleQuickSlash();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleQuickSlash, showRules, showDrawer]);

  // Reset arenas cleanly whenever a new round starts
  const roundKey = `${state.roundNumber}-${state.phase}`;
  useEffect(() => {
    if (state.phase === 'playing' && roundKeyRef.current !== roundKey) {
      myFrameRef.current = createFruitArenaFrame(durationSec, startLives);
      botFrameRef.current = createFruitArenaFrame(durationSec, startLives);
      pointerDownRef.current = false;
      lastPointerRef.current = null;
      bladeTrailRef.current = [];
      splatsRef.current = [];
      popupsRef.current = [];
      shakeSecRef.current = 0;
      syncAccumMsRef.current = 0;
      botSlashCooldownSecRef.current = 0.42;
      myFinReportedRef.current = false;
      botFinReportedRef.current = false;
      setCallout(null);
      syncHudSnapshot();
      roundKeyRef.current = roundKey;
    } else if (state.phase !== 'playing') {
      roundKeyRef.current = roundKey;
    }
  }, [roundKey, state.phase, durationSec, startLives, syncHudSnapshot]);

  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  // Fit 680:440 dojo canvas maximally inside stage without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = FRUIT_ARENA_W / FRUIT_ARENA_H;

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
        colors: ['#F43F5E', '#FACC15', '#FB923C', '#34D399', '#38BDF8'],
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

  // Unified 60fps Fruit Slicing Simulation + Rival Bot + Opaque Canvas 2D Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccumMs = 0;

    const renderArena = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const frame = myFrameRef.current;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || FRUIT_ARENA_W));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || FRUIT_ARENA_H));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(
        1,
        Math.min(Math.floor(FRUIT_ARENA_W * maxDpr), Math.floor(cssW * maxDpr))
      );
      const targetH = Math.max(
        1,
        Math.min(Math.floor(FRUIT_ARENA_H * maxDpr), Math.floor(cssH * maxDpr))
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
          canvas: buildStaticDojoCanvas(targetW, targetH),
          width: targetW,
          height: targetH,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit cached warm dojo wooden planks
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / FRUIT_ARENA_W;
      const scaleY = targetH / FRUIT_ARENA_H;
      let shakeX = 0;
      let shakeY = 0;
      if (shakeSecRef.current > 0) {
        const amp = Math.min(8, shakeSecRef.current * 28);
        shakeX = (Math.random() * 2 - 1) * amp;
        shakeY = (Math.random() * 2 - 1) * amp;
      }
      ctx.setTransform(scaleX, 0, 0, scaleY, shakeX * scaleX, shakeY * scaleY);

      // 1. Fading colorful juice splatters on wooden planks
      for (const sp of splatsRef.current) {
        const ratio = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = ratio * 0.42;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * 0.72, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 5; k++) {
          const a = sp.seed + (Math.PI * 2 * k) / 5;
          const dist = sp.r * (0.7 + ((k * 37) % 10) * 0.04);
          ctx.beginPath();
          ctx.arc(sp.x + Math.cos(a) * dist, sp.y + Math.sin(a) * dist, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Spinning Sliced Fruit Halves
      for (const half of frame.halves) {
        drawSlicedHalf(ctx, half, nowSec);
      }

      // 3. Flying Whole Fruits & Fizzing Bombs
      for (const fruit of frame.fruits) {
        drawWholeFruit(ctx, fruit, nowSec);
      }

      // 4. Juicy Splash Droplets
      for (const j of frame.juice) {
        const ratio = Math.max(0, j.life / j.maxLife);
        ctx.save();
        ctx.globalAlpha = ratio;
        ctx.fillStyle = j.color;
        ctx.beginPath();
        ctx.arc(j.x, j.y, j.radius * (0.4 + ratio * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Tapered Glowing White-Rose Katana Blade Ribbon
      const trail = bladeTrailRef.current;
      if (trail.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1];
          const b = trail[i];
          const ratio = Math.max(0, b.life / b.maxLife) * (i / trail.length);
          if (ratio <= 0.02) continue;

          // Outer rose-gold energy slash aura
          ctx.strokeStyle = `rgba(251, 113, 133, ${(ratio * 0.72).toFixed(3)})`;
          ctx.lineWidth = Math.max(2, 13 * ratio);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          // Razor-sharp pure white inner katana core
          ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, ratio * 1.15).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.2, 5.5 * ratio);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6. Floating Score & Combo Popups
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

      if (shakeSecRef.current > 0) shakeSecRef.current = Math.max(0, shakeSecRef.current - dtSec);

      // Decay blade trail, splatters & popups
      for (let i = bladeTrailRef.current.length - 1; i >= 0; i--) {
        bladeTrailRef.current[i].life -= dtSec;
        if (bladeTrailRef.current[i].life <= 0) bladeTrailRef.current.splice(i, 1);
      }
      for (let i = splatsRef.current.length - 1; i >= 0; i--) {
        splatsRef.current[i].life -= dtSec;
        if (splatsRef.current[i].life <= 0) splatsRef.current.splice(i, 1);
      }
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 42 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      if (stateRef.current.phase === 'playing') {
        const nextMy = stepFruitArenaFrame(myFrameRef.current, dtSec);
        myFrameRef.current = nextMy;
        if (nextMy.events.length > 0) {
          handleArenaEvents(nextMy.events);
        }

        // Step live Rival Bot dojo cleanly in parallel
        if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
          let bf = stepFruitArenaFrame(botFrameRef.current, dtSec);
          botSlashCooldownSecRef.current -= dtSec;
          if (botSlashCooldownSecRef.current <= 0) {
            const seg = computeFruitBotSlash(bf, botDifficultyRef.current);
            if (seg) {
              bf = applyFruitBladeSegment(bf, seg.x1, seg.y1, seg.x2, seg.y2);
              const d = botDifficultyRef.current;
              botSlashCooldownSecRef.current = d === 'easy' ? 0.68 : d === 'normal' ? 0.44 : 0.28;
            } else {
              botSlashCooldownSecRef.current = 0.14;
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
              slicedCount: nextMy.slicedCount,
              goldenCount: nextMy.goldenCount,
              maxCombo: nextMy.maxCombo,
              bombsHit: nextMy.bombsHit,
              lives: nextMy.lives,
            });
          }
          if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
            const bf = botFrameRef.current;
            void onActionRef.current({
              type: 'REPORT_SCORE',
              playerId: metaRef.current.oppId,
              score: bf.score,
              slicedCount: bf.slicedCount,
              goldenCount: bf.goldenCount,
              maxCombo: bf.maxCombo,
              bombsHit: bf.bombsHit,
              lives: bf.lives,
            });
          }
        }

        // Finalize run cleanly at 0s or 0 lives
        if (nextMy.finished && !myFinReportedRef.current) {
          myFinReportedRef.current = true;
          void onActionRef.current({
            type: 'FINISH_RUN',
            playerId: metaRef.current.myId,
            score: nextMy.score,
            slicedCount: nextMy.slicedCount,
            goldenCount: nextMy.goldenCount,
            maxCombo: nextMy.maxCombo,
            bombsHit: nextMy.bombsHit,
            lives: nextMy.lives,
          });

          // If solo vs Bot and human finished early (0 lives), fast-finish Bot simulation fairly
          if (metaRef.current.shouldDriveBot && !botFrameRef.current.finished) {
            let guard = 0;
            let cd = 0.25;
            while (!botFrameRef.current.finished && guard < 1800) {
              botFrameRef.current = stepFruitArenaFrame(botFrameRef.current, 1 / 30);
              cd -= 1 / 30;
              if (cd <= 0) {
                const seg = computeFruitBotSlash(botFrameRef.current, botDifficultyRef.current);
                if (seg) {
                  botFrameRef.current = applyFruitBladeSegment(
                    botFrameRef.current,
                    seg.x1,
                    seg.y1,
                    seg.x2,
                    seg.y2
                  );
                }
                cd = botDifficultyRef.current === 'easy' ? 0.65 : botDifficultyRef.current === 'normal' ? 0.44 : 0.28;
              }
              guard++;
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
            type: 'FINISH_RUN',
            playerId: metaRef.current.oppId,
            score: bf.score,
            slicedCount: bf.slicedCount,
            goldenCount: bf.goldenCount,
            maxCombo: bf.maxCombo,
            bombsHit: bf.bombsHit,
            lives: bf.lives,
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
  }, [handleArenaEvents, syncHudSnapshot]);

  const toArenaPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * FRUIT_ARENA_W,
      y: ((clientY - rect.top) / rect.height) * FRUIT_ARENA_H,
    };
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const pt = toArenaPoint(e.clientX, e.clientY);
    if (!pt) return;
    pointerDownRef.current = true;
    lastPointerRef.current = pt;
    bladeTrailRef.current.push({ x: pt.x, y: pt.y, life: 0.18, maxLife: 0.18 });
    // Instant small tap-slice forgiveness so tapping directly on a fruit also slices it!
    performPlayerSlash(pt.x - 10, pt.y - 10, pt.x + 10, pt.y + 10);
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!pointerDownRef.current && e.buttons === 0) return;
    const pt = toArenaPoint(e.clientX, e.clientY);
    if (!pt) return;
    const prev = lastPointerRef.current;
    lastPointerRef.current = pt;
    bladeTrailRef.current.push({ x: pt.x, y: pt.y, life: 0.18, maxLife: 0.18 });
    if (bladeTrailRef.current.length > 16) {
      bladeTrailRef.current.splice(0, bladeTrailRef.current.length - 16);
    }
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 3) {
      performPlayerSlash(prev.x, prev.y, pt.x, pt.y);
    }
  };

  const handleCanvasPointerUp = () => {
    pointerDownRef.current = false;
    lastPointerRef.current = null;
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

  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'bear');
  const oppAvatar = getAvatarById(opponent?.avatarId ?? 'cat');
  const winnerPlayer = state.winnerId ? getFruitNinjaPlayer(state, state.winnerId) : null;
  const maxRaceScore = Math.max(250, hud.myScore, hud.oppScore);
  const myPct = Math.min(100, Math.round((hud.myScore / maxRaceScore) * 100));
  const oppPct = Math.min(100, Math.round((hud.oppScore / maxRaceScore) * 100));

  return (
    <GameChromeV3
      preset="wood_royal"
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
            🍉 <span className="hidden md:inline">Chém Hoa Quả Đôi</span>
            <span className="md:hidden">Chém Quả</span> #{snapshot.roomCode}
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
          <span className="px-1.5 py-0.5 rounded bg-rose-500/30 text-amber-200 tabular-nums leading-none">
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
            title="Luật chơi Chém Hoa Quả Đôi"
            aria-label="Luật chơi Chém Hoa Quả Đôi"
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
      {/* Main Zero-Scroll Landscape Dojo Slicing Stage + Live Rival Race */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Warm Dojo Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className="relative rounded-2xl overflow-hidden border-2 border-amber-500/70 shadow-2xl bg-[#5C3317]"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
              className="block w-full h-full touch-none select-none cursor-crosshair"
              aria-label="Võ đường Chém Hoa Quả Đôi 60fps"
            />

            {/* 1.35s Dramatic Zero-Blur Combo / Bomb Callout Ribbon */}
            {callout !== null && (
              <div
                key={callout.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-5 py-2 text-center font-black text-sm sm:text-lg text-white shadow-2xl whitespace-nowrap anim-tile-pop ${
                  callout.tone === 'gold'
                    ? 'bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500'
                    : callout.tone === 'emerald'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                    : 'bg-gradient-to-r from-rose-600 via-red-500 to-orange-500'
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
                    🍉 Đã chốt {hud.myScore} điểm ({hud.mySliced} quả)!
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

        {/* RIGHT HUD: Clock + Lives + Rival Race + Quick Slash Controls */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[184px] sm:w-[222px] lg:w-[258px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Countdown Clock + Lives + Max Combo Card */}
          <div className="shrink-0 rounded-xl bg-slate-900/90 border border-white/15 px-2.5 py-1.5 flex items-center justify-between">
            <div>
              <div className="text-[9px] uppercase tracking-wider font-extrabold text-amber-300">
                ⏱️ Thời gian
              </div>
              <div className="text-lg sm:text-2xl font-black tabular-nums leading-tight text-white">
                {hud.timeLeftSec}s
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-black text-amber-300 leading-tight">
                {hud.myMaxCombo >= 3 ? `⚡ Max ×${hud.myMaxCombo}` : `🍉 ${hud.mySliced} quả`}
              </div>
              <div
                className="text-xs sm:text-sm tracking-widest mt-0.5 leading-none"
                aria-label={`Còn ${hud.lives} tim`}
              >
                {Array.from({ length: startLives }, (_, i) => (
                  <span key={i} className={i < hud.lives ? 'text-rose-400' : 'text-slate-600'}>
                    ♥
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
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300 transition-all duration-200"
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
                      ? 'bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Bot {DIFFICULTY_LABELS[diff]}
                </button>
              ))}
            </div>
          )}

          {/* 1-Tap Quick Slash + Swipe Guide */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
            <button
              type="button"
              onClick={handleQuickSlash}
              disabled={state.phase !== 'playing' || hud.myFinished}
              aria-label="Chém nhanh hoa quả"
              className="w-full h-10 sm:h-12 rounded-xl bg-gradient-to-r from-rose-500 via-orange-500 to-amber-400 hover:brightness-110 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg transition-transform"
            >
              ⚔️ Chém Nhanh
            </button>
            <div className="text-[9px] sm:text-[10px] text-center font-semibold text-amber-100/85 leading-tight px-1">
              Vuốt trên bảng gỗ để chém hoa quả, né Bom 💣!
            </div>
          </div>

          {/* Compact Score Legend + 4 Quick Reactions */}
          <div className="flex flex-col gap-1 shrink-0">
            <div className="rounded-lg bg-slate-950/85 border border-white/10 px-1.5 py-1 text-[9px] font-bold text-slate-200 flex items-center justify-between">
              <span>🍉+10</span>
              <span className="text-amber-300">⭐+30</span>
              <span className="text-rose-300">💣-1♥</span>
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

        {/* GAME OVER OVERLAY (centered, clear of bottom-right Dare Wheel) */}
        {state.phase === 'game_over' && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kết quả Chém Hoa Quả Đôi"
            className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3"
          >
            <div className="w-full max-w-[372px] rounded-2xl bg-slate-900 border border-amber-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Là Đại Hiệp Chém Hoa Quả!'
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
                    🍉 {myPlayer?.slicedCount ?? hud.mySliced} · ⚡×{myPlayer?.maxCombo ?? hud.myMaxCombo}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/85 border border-sky-400/35 p-2">
                  <div className="font-bold text-sky-300 truncate">{opponent?.name}</div>
                  <div className="text-lg font-black text-white tabular-nums">
                    {opponent?.score ?? hud.oppScore}đ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    🍉 {opponent?.slicedCount ?? hud.oppSliced} · ⚡×{opponent?.maxCombo ?? 0}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Đấu lại Chém Hoa Quả Đôi"
                  onClick={() =>
                    void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                  }
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-1.5"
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
          aria-label="Luật chơi Chém Hoa Quả Đôi 60fps"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-400/40 p-4 text-white shadow-2xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
              <h3 className="text-base font-black text-amber-200">
                🍉 Luật Chơi Chém Hoa Quả Đôi 60fps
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
                <strong className="text-amber-300">1. Rút kiếm trong {durationSec} giây:</strong>{' '}
                Vuốt trực tiếp trên bảng gỗ võ đường (hoặc bấm <strong>⚔️ Chém Nhanh</strong> /
                phím <strong>Space</strong>) để chém đôi thật nhiều hoa quả!
              </li>
              <li>
                <strong className="text-emerald-300">2. Bảng điểm &amp; ⚡ COMBO:</strong> Hoa quả
                thường <strong>+10đ</strong>, Khế Sao Vàng ⭐ <strong>+30đ</strong>! Vuốt 1 đường
                kiếm trúng <strong>3 quả trở lên</strong> nhận ngay thưởng <strong>⚡ COMBO ×N</strong>!
              </li>
              <li>
                <strong className="text-rose-300">3. Né Bom Đen 💣:</strong> Chém nhầm Bom mất ngay{' '}
                <strong>1 tim ♥</strong> (mất hết {startLives} tim sẽ dừng ván sớm)! Ai cao điểm
                hơn giành chiến thắng!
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
          aria-label="Bảng trò chuyện và nhật ký Chém Hoa Quả Đôi"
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
                      Chưa có tin nhắn nào. Cổ vũ người thương tung Combo ×4 nhé!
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
