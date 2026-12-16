import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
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
  TANKS_ARENA_H,
  TANKS_ARENA_W,
  TANKS_MAX_ANGLE,
  TANKS_MAX_POWER,
  TANKS_MIN_ANGLE,
  TANKS_MIN_POWER,
  TANKS_TURRET_LEN,
  TANK_WEAPONS,
  TANK_WEAPON_ORDER,
  computeBestTankShot,
  getTankMuzzlePosition,
  getTanks2DCurrentPlayer,
  getTanks2DPlayer,
  powerToMuzzleSpeed,
  type TankPoint,
  type TankShotOutcome,
  type TankWeaponId,
  type Tanks2DAction,
  type Tanks2DPlayer,
  type Tanks2DState,
} from '../../../../../packages/shared/src/games/tanks2d/index';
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

export interface Tanks2DGameProps {
  snapshot: RoomSnapshot;
  state: Tanks2DState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: Tanks2DAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface SkyBgCache {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface TankSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface TankShockwave {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface TankPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ActiveShotReplay {
  shot: TankShotOutcome;
  elapsedSec: number;
  impactedShells: Set<number>;
  craterApplied: boolean;
  finished: boolean;
}

interface CalloutRibbonState {
  key: number;
  text: string;
  tone: 'gold' | 'rose' | 'cyan';
}

interface WindStreak {
  x: number;
  y: number;
  len: number;
  speedMult: number;
  alpha: number;
}

const PATH_POINTS_PER_SEC = 40;
const DOUBLE_SHELL_STAGGER_SEC = 0.2;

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

function buildStaticSunsetSkyCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const sx = width / TANKS_ARENA_W;
  const sy = height / TANKS_ARENA_H;
  ctx.save();
  ctx.scale(sx, sy);

  // 1. Romantic Dusk-Sunset Twilight Gradient
  const sky = ctx.createLinearGradient(0, 0, 0, TANKS_ARENA_H);
  sky.addColorStop(0, '#101032');
  sky.addColorStop(0.28, '#32195C');
  sky.addColorStop(0.56, '#831843');
  sky.addColorStop(0.78, '#EA580C');
  sky.addColorStop(1, '#FDE68A');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, TANKS_ARENA_W, TANKS_ARENA_H);

  // 2. Crisp Upper Twilight Stars
  let seed = 752026;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 42; i++) {
    const x = nextRand() * TANKS_ARENA_W;
    const y = 8 + nextRand() * 140;
    const r = 0.7 + nextRand() * 1.25;
    ctx.globalAlpha = 0.35 + nextRand() * 0.55;
    ctx.fillStyle = i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#FBCFE8' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 3. Radiant Setting Sun Orb on Horizon (pure concentric geometry)
  const sunX = TANKS_ARENA_W * 0.5;
  const sunY = 236;
  ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 108, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(251, 146, 60, 0.26)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
  ctx.fill();

  const sunGrad = ctx.createLinearGradient(sunX, sunY - 46, sunX, sunY + 46);
  sunGrad.addColorStop(0, '#FEF08A');
  sunGrad.addColorStop(0.65, '#FDBA74');
  sunGrad.addColorStop(1, '#FB7185');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  // Soft pastel dusk clouds
  const drawCloud = (cx: number, cy: number, s: number, alpha: number) => {
    ctx.fillStyle = `rgba(253, 186, 116, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 38 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 22 * s, cy - 6 * s, 26 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 24 * s, cy - 3 * s, 24 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(136, 98, 1.0, 0.22);
  drawCloud(542, 86, 1.15, 0.22);
  drawCloud(365, 134, 0.85, 0.18);

  // 4. Layered Distant Purple-Rose Mountain Silhouettes
  ctx.fillStyle = 'rgba(49, 20, 82, 0.56)';
  ctx.beginPath();
  ctx.moveTo(0, 292);
  ctx.lineTo(95, 224);
  ctx.lineTo(192, 268);
  ctx.lineTo(318, 204);
  ctx.lineTo(445, 258);
  ctx.lineTo(568, 212);
  ctx.lineTo(TANKS_ARENA_W, 272);
  ctx.lineTo(TANKS_ARENA_W, TANKS_ARENA_H);
  ctx.lineTo(0, TANKS_ARENA_H);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  return off;
}

function drawTerrainMesh(ctx: CanvasRenderingContext2D, terrain: readonly number[]): void {
  const cols = terrain.length;
  if (cols < 2) return;

  // 1. Subterranean rich warm earth cross-section
  const earthGrad = ctx.createLinearGradient(0, 190, 0, TANKS_ARENA_H);
  earthGrad.addColorStop(0, '#78350F');
  earthGrad.addColorStop(0.42, '#451A03');
  earthGrad.addColorStop(1, '#1C1917');

  ctx.fillStyle = earthGrad;
  ctx.beginPath();
  ctx.moveTo(0, TANKS_ARENA_H);
  for (let i = 0; i < cols; i++) {
    const x = (i / (cols - 1)) * TANKS_ARENA_W;
    ctx.lineTo(x, terrain[i]);
  }
  ctx.lineTo(TANKS_ARENA_W, TANKS_ARENA_H);
  ctx.closePath();
  ctx.fill();

  // 2. Lush sunset-lit emerald grass crest ribbon
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < cols; i++) {
    const x = (i / (cols - 1)) * TANKS_ARENA_W;
    if (i === 0) ctx.moveTo(x, terrain[i] + 2);
    else ctx.lineTo(x, terrain[i] + 2);
  }
  ctx.stroke();

  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < cols; i++) {
    const x = (i / (cols - 1)) * TANKS_ARENA_W;
    if (i === 0) ctx.moveTo(x, terrain[i]);
    else ctx.lineTo(x, terrain[i]);
  }
  ctx.stroke();
}

function drawMiniTank(
  ctx: CanvasRenderingContext2D,
  tank: Tanks2DPlayer,
  drawY: number,
  displayAngle: number,
  isActive: boolean,
  nowSec: number
): void {
  const x = tank.x;
  const y = drawY;
  const dir = tank.side === 0 ? 1 : -1;
  const isRose = tank.side === 0;
  const primary = isRose ? '#FB7185' : '#22D3EE';
  const highlight = isRose ? '#FDA4AF' : '#A5F3FC';
  const darkTrim = isRose ? '#BE123C' : '#0E7490';
  const alive = tank.hp > 0;

  ctx.save();
  ctx.translate(x, y);

  // Soft ground contact ellipse
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 19, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Articulated rotating cannon barrel
  const rad = (displayAngle * Math.PI) / 180;
  const pivotY = -12;
  const tipX = dir * Math.cos(rad) * TANKS_TURRET_LEN;
  const tipY = pivotY - Math.sin(rad) * TANKS_TURRET_LEN;

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, pivotY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.strokeStyle = alive ? highlight : '#64748B';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, pivotY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Armored dark caterpillar treads
  ctx.fillStyle = '#0F172A';
  drawRoundedRectPath(ctx, -17, -7, 34, 9, 4.5);
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 4 metallic tread wheels
  ctx.fillStyle = '#94A3B8';
  for (const wx of [-11, -3.7, 3.7, 11]) {
    ctx.beginPath();
    ctx.arc(wx, -2.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lower hull chassis
  ctx.fillStyle = alive ? darkTrim : '#334155';
  drawRoundedRectPath(ctx, -15, -13, 30, 8, 3);
  ctx.fill();

  // Cute domed turret canopy
  ctx.fillStyle = alive ? primary : '#475569';
  ctx.beginPath();
  ctx.arc(0, -12, 10, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();

  // Specular highlight stripe on dome
  ctx.fillStyle = alive ? highlight : '#94A3B8';
  ctx.beginPath();
  ctx.ellipse(dir * 3, -16.5, 4.2, 2.2, dir * 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Cute star/heart emblem on hull side
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(0, -9, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Floating Mini HP Bar directly above tank
  const barW = 38;
  const barH = 5;
  const barY = -36;
  const hpPct = Math.max(0, Math.min(1, tank.hp / tank.maxHp));
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  drawRoundedRectPath(ctx, -barW * 0.5 - 1, barY - 1, barW + 2, barH + 2, 3);
  ctx.fill();

  ctx.fillStyle = hpPct > 0.5 ? '#34D399' : hpPct > 0.25 ? '#FACC15' : '#FB7185';
  if (hpPct > 0) {
    drawRoundedRectPath(ctx, -barW * 0.5, barY, Math.max(3, barW * hpPct), barH, 2);
    ctx.fill();
  }

  // Bouncing golden turn marker arrow above active tank
  if (isActive && alive) {
    const bob = Math.sin(nowSec * 6.5) * 3;
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(0, -42 + bob);
    ctx.lineTo(-5.5, -50 + bob);
    ctx.lineTo(5.5, -50 + bob);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawWindPennant(ctx: CanvasRenderingContext2D, wind: number, nowSec: number): void {
  const cx = TANKS_ARENA_W * 0.5;
  const topY = 14;
  const poleH = 26;

  ctx.save();
  // Mast pole
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx, topY + poleH);
  ctx.stroke();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(cx, topY, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Animated waving windsock proportional to wind direction & magnitude
  const dir = wind === 0 ? 1 : wind > 0 ? 1 : -1;
  const mag = Math.abs(wind);
  const len = 10 + mag * 2.1;
  const flutter = Math.sin(nowSec * (5 + mag * 0.7)) * (1.5 + mag * 0.22);
  const droop = Math.max(0, 10 - mag * 0.85);

  ctx.fillStyle = wind === 0 ? '#94A3B8' : wind > 0 ? '#38BDF8' : '#FB7185';
  ctx.beginPath();
  ctx.moveTo(cx, topY + 2);
  ctx.quadraticCurveTo(cx + dir * len * 0.55, topY + 2 + flutter, cx + dir * len, topY + 5 + droop + flutter);
  ctx.lineTo(cx + dir * len * 0.88, topY + 11 + droop + flutter * 0.7);
  ctx.lineTo(cx, topY + 13);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function Tanks2DGame({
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
}: Tanks2DGameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const skyCacheRef = useRef<SkyBgCache | null>(null);

  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({
    w: 500,
    h: 309,
  });

  const activePlayer = getTanks2DCurrentPlayer(state);
  const myPlayer = useMemo(
    () => getTanks2DPlayer(state, myPlayerId) ?? state.players[0],
    [state, myPlayerId]
  );

  const isHost = snapshot.hostId === myPlayerId || mode === 'local';
  const isLocalTwoHuman =
    mode === 'local' && state.players.every((p) => !p.isBot);
  const controlPlayer = isLocalTwoHuman ? activePlayer : myPlayer;
  const isMyTurn =
    state.phase === 'playing' &&
    Boolean(controlPlayer) &&
    activePlayer.id === controlPlayer.id &&
    !controlPlayer.isBot;

  const [angle, setAngle] = useState<number>(controlPlayer?.angle ?? 48);
  const [power, setPower] = useState<number>(controlPlayer?.power ?? 62);
  const [hintPath, setHintPath] = useState<TankPoint[] | null>(null);
  const [animatingShot, setAnimatingShot] = useState<boolean>(false);

  const angleRef = useRef<number>(angle);
  angleRef.current = angle;
  const powerRef = useRef<number>(power);
  powerRef.current = power;
  const hintPathRef = useRef<TankPoint[] | null>(hintPath);
  hintPathRef.current = hintPath;
  const stateRef = useRef<Tanks2DState>(state);
  stateRef.current = state;
  const controlPlayerIdRef = useRef<string>(controlPlayer?.id ?? myPlayerId);
  controlPlayerIdRef.current = controlPlayer?.id ?? myPlayerId;
  const isMyTurnRef = useRef<boolean>(isMyTurn);
  isMyTurnRef.current = isMyTurn;

  const shotReplayRef = useRef<ActiveShotReplay | null>(null);
  const lastSeenShotIdRef = useRef<number>(state.lastShot?.shotId ?? 0);
  const shakeSecRef = useRef<number>(0);

  const sparksRef = useRef<TankSpark[]>([]);
  const shockwavesRef = useRef<TankShockwave[]>([]);
  const popupsRef = useRef<TankPopup[]>([]);
  const windStreaksRef = useRef<WindStreak[]>(
    Array.from({ length: 12 }, (_, i) => ({
      x: (i * 63) % TANKS_ARENA_W,
      y: 26 + ((i * 37) % 165),
      len: 16 + (i % 4) * 8,
      speedMult: 0.75 + (i % 3) * 0.25,
      alpha: 0.16 + (i % 3) * 0.08,
    }))
  );

  const [callout, setCallout] = useState<CalloutRibbonState | null>(null);
  const calloutTimerRef = useRef<number | null>(null);

  const triggerCallout = useCallback((text: string, tone: CalloutRibbonState['tone']) => {
    setCallout({ key: Date.now() + Math.random(), text, tone });
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    calloutTimerRef.current = window.setTimeout(() => {
      calloutTimerRef.current = null;
      setCallout(null);
    }, 1400);
  }, []);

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

  // Sync sliders smoothly whenever turn switches or round restarts
  useEffect(() => {
    if (controlPlayer) {
      setAngle(controlPlayer.angle);
      setPower(controlPlayer.power);
    }
    setHintPath(null);
  }, [controlPlayer?.id, state.roundNumber, state.turnNumber]);

  // Trigger 60fps projectile animation whenever a new shot lands in state
  useEffect(() => {
    if (!state.lastShot) {
      shotReplayRef.current = null;
      lastSeenShotIdRef.current = 0;
      setAnimatingShot(false);
      return;
    }
    if (state.lastShot.shotId !== lastSeenShotIdRef.current) {
      lastSeenShotIdRef.current = state.lastShot.shotId;
      shotReplayRef.current = {
        shot: state.lastShot,
        elapsedSec: 0,
        impactedShells: new Set<number>(),
        craterApplied: false,
        finished: false,
      };
      setAnimatingShot(true);
      soundManager.playStone();
    }
  }, [state.lastShot]);

  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    };
  }, []);

  // Fit 680:420 canvas maximally inside stage without overflow
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const aspect = TANKS_ARENA_W / TANKS_ARENA_H;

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
        colors: ['#FB7185', '#FACC15', '#22D3EE', '#34D399', '#A855F7'],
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

  const handleFire = useCallback(() => {
    if (!isMyTurn || animatingShot || !controlPlayer) return;
    setHintPath(null);
    void onAction({
      type: 'FIRE_SHOT',
      playerId: controlPlayer.id,
      angle: angleRef.current,
      power: powerRef.current,
      weaponId: controlPlayer.selectedWeapon,
    });
  }, [isMyTurn, animatingShot, controlPlayer, onAction]);

  const handleSelectWeapon = useCallback(
    (weaponId: TankWeaponId) => {
      if (!isMyTurn || animatingShot || !controlPlayer) return;
      const ammoLeft = controlPlayer.ammo[weaponId];
      if (ammoLeft !== null && ammoLeft <= 0) return;
      setHintPath(null);
      soundManager.playStone();
      void onAction({
        type: 'SELECT_WEAPON',
        playerId: controlPlayer.id,
        weaponId,
      });
    },
    [isMyTurn, animatingShot, controlPlayer, onAction]
  );

  const handleShowHint = useCallback(() => {
    if (!isMyTurn || animatingShot || !controlPlayer) return;
    const solved = computeBestTankShot(state, controlPlayer.id, controlPlayer.selectedWeapon);
    setAngle(solved.angle);
    setPower(solved.power);
    setHintPath(solved.previewPath);
    soundManager.playCorrect();
  }, [isMyTurn, animatingShot, controlPlayer, state]);

  // Keyboard shortcuts (Up/Down Angle, Left/Right Power, Space Fire)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (!isMyTurn || animatingShot) return;

      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setAngle((a) => Math.min(TANKS_MAX_ANGLE, a + 1));
        setHintPath(null);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setAngle((a) => Math.max(TANKS_MIN_ANGLE, a - 1));
        setHintPath(null);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        setPower((p) => Math.min(TANKS_MAX_POWER, p + 2));
        setHintPath(null);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        setPower((p) => Math.max(TANKS_MIN_POWER, p - 2));
        setHintPath(null);
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleFire();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyTurn, animatingShot, handleFire]);

  // Unified 60fps Artillery Animation + Opaque Canvas 2D Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const spawnSparks = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        if (sparksRef.current.length >= 40) break;
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const spd = 65 + Math.random() * 165;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 65,
          size: 3 + Math.random() * 4,
          color,
          life: 0.4 + Math.random() * 0.25,
          maxLife: 0.65,
        });
      }
    };

    const spawnShockwave = (x: number, y: number, maxRadius: number, color: string) => {
      if (shockwavesRef.current.length >= 6) shockwavesRef.current.shift();
      shockwavesRef.current.push({
        x,
        y,
        maxRadius,
        color,
        life: 0.42,
        maxLife: 0.42,
      });
    };

    const spawnPopup = (x: number, y: number, text: string, color: string) => {
      popupsRef.current.push({
        x: Math.max(54, Math.min(TANKS_ARENA_W - 54, x)),
        y: Math.max(30, y - 16),
        text,
        color,
        life: 1.05,
        maxLife: 1.05,
      });
    };

    const renderArena = (nowSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const curState = stateRef.current;
      const replay = shotReplayRef.current;

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || TANKS_ARENA_W));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || TANKS_ARENA_H));
      const maxDpr = getCanvas2DMaxDpr();
      const targetW = Math.max(
        1,
        Math.min(Math.floor(TANKS_ARENA_W * maxDpr), Math.floor(cssW * maxDpr))
      );
      const targetH = Math.max(
        1,
        Math.min(Math.floor(TANKS_ARENA_H * maxDpr), Math.floor(cssH * maxDpr))
      );

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        skyCacheRef.current = null;
      }

      if (
        !skyCacheRef.current ||
        skyCacheRef.current.width !== targetW ||
        skyCacheRef.current.height !== targetH
      ) {
        skyCacheRef.current = {
          canvas: buildStaticSunsetSkyCanvas(targetW, targetH),
          width: targetW,
          height: targetH,
        };
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      // 1:1 blit cached dusk-sunset sky canvas
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(skyCacheRef.current.canvas, 0, 0);

      const scaleX = targetW / TANKS_ARENA_W;
      const scaleY = targetH / TANKS_ARENA_H;
      let shakeX = 0;
      let shakeY = 0;
      if (shakeSecRef.current > 0) {
        const amp = Math.min(8, shakeSecRef.current * 30);
        shakeX = (Math.random() * 2 - 1) * amp;
        shakeY = (Math.random() * 2 - 1) * amp;
      }
      ctx.setTransform(scaleX, 0, 0, scaleY, shakeX * scaleX, shakeY * scaleY);

      // 1. Live Drifting Wind Streaks across sky
      if (curState.wind !== 0) {
        ctx.strokeStyle = 'rgba(254, 249, 195, 0.45)';
        ctx.lineWidth = 1.4;
        for (const ws of windStreaksRef.current) {
          ctx.globalAlpha = ws.alpha;
          ctx.beginPath();
          ctx.moveTo(ws.x, ws.y);
          ctx.lineTo(ws.x + ws.len * Math.sign(curState.wind), ws.y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // 2. Animated Wind Pennant
      drawWindPennant(ctx, curState.wind, nowSec);

      // 3. 128-Column Rolling Terrain (shows pre-crater hill until impact frame!)
      const activeTerrain =
        replay && !replay.craterApplied ? replay.shot.beforeTerrain : curState.terrain;
      drawTerrainMesh(ctx, activeTerrain);

      // 4. Short Muzzle Sight Dots OR Full On-Demand Solved Ballistic Arc (`💡 Gợi ý`)
      const activeTurnPlayer = getTanks2DCurrentPlayer(curState);
      if (isMyTurnRef.current && (!replay || replay.finished)) {
        const ctrlTk =
          curState.players.find((p) => p.id === controlPlayerIdRef.current) ?? activeTurnPlayer;
        if (hintPathRef.current && hintPathRef.current.length > 1) {
          ctx.save();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(hintPathRef.current[0].x, hintPathRef.current[0].y);
          for (let i = 1; i < hintPathRef.current.length; i += 2) {
            ctx.lineTo(hintPathRef.current[i].x, hintPathRef.current[i].y);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          const lastPt = hintPathRef.current[hintPathRef.current.length - 1];
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(lastPt.x, lastPt.y, 11, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          // Subtle short aim dots out of muzzle reflecting live angle/power
          const muzzle = getTankMuzzlePosition(ctrlTk, angleRef.current);
          const rad = (angleRef.current * Math.PI) / 180;
          const dir = ctrlTk.side === 0 ? 1 : -1;
          const spd = powerToMuzzleSpeed(powerRef.current);
          const vx = dir * Math.cos(rad) * spd;
          const vy = -Math.sin(rad) * spd;
          ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
          for (let k = 1; k <= 5; k++) {
            const t = k * 0.055;
            const px = muzzle.x + vx * t;
            const py = muzzle.y + vy * t + 0.5 * 380 * t * t;
            ctx.beginPath();
            ctx.arc(px, py, 2.8 - k * 0.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 5. Rose & Cyan Mini-Tanks
      for (const tk of curState.players) {
        const drawY =
          replay && !replay.craterApplied && typeof replay.shot.beforeTankY[tk.id] === 'number'
            ? replay.shot.beforeTankY[tk.id]
            : tk.y;
        const displayAngle =
          isMyTurnRef.current && tk.id === controlPlayerIdRef.current && (!replay || replay.finished)
            ? angleRef.current
            : tk.angle;
        drawMiniTank(
          ctx,
          tk,
          drawY,
          displayAngle,
          curState.phase === 'playing' && activeTurnPlayer.id === tk.id && (!replay || replay.finished),
          nowSec
        );
      }

      // 6. Active Flying Shells with Glowing Spark Trails
      if (replay && !replay.finished) {
        const weapon = TANK_WEAPONS[replay.shot.weaponId] ?? TANK_WEAPONS.standard;
        replay.shot.shells.forEach((shell, idx) => {
          const localTime = replay.elapsedSec - idx * DOUBLE_SHELL_STAGGER_SEC;
          if (localTime < 0 || replay.impactedShells.has(idx)) return;
          const exactIdx = localTime * PATH_POINTS_PER_SEC;
          const maxIdx = shell.path.length - 1;
          if (exactIdx >= maxIdx) return;

          const i0 = Math.floor(exactIdx);
          const i1 = Math.min(maxIdx, i0 + 1);
          const frac = exactIdx - i0;
          const sxPos = shell.path[i0].x * (1 - frac) + shell.path[i1].x * frac;
          const syPos = shell.path[i0].y * (1 - frac) + shell.path[i1].y * frac;

          // Dotted fiery smoke trail
          const trailStart = Math.max(0, i0 - 14);
          for (let ti = trailStart; ti <= i0; ti++) {
            const ratio = (ti - trailStart + 1) / (i0 - trailStart + 2);
            ctx.fillStyle = weapon.color;
            ctx.globalAlpha = ratio * 0.65;
            ctx.beginPath();
            ctx.arc(shell.path[ti].x, shell.path[ti].y, 2 + ratio * 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // Bright projectile core
          ctx.fillStyle = weapon.color;
          ctx.beginPath();
          ctx.arc(sxPos, syPos, weapon.id === 'heart_nuke' ? 7.5 : 5.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(sxPos - 1, syPos - 1, weapon.id === 'heart_nuke' ? 3.2 : 2.3, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // 7. Expanding Shockwave Rings
      for (const sw of shockwavesRef.current) {
        const progress = 1 - Math.max(0, sw.life / sw.maxLife);
        const radius = 8 + progress * sw.maxRadius;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 4 * (1 - progress * 0.6);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 8. Geometric Explosion Sparks
      for (const sp of sparksRef.current) {
        const ratio = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = ratio;
        ctx.fillStyle = sp.color;
        const sz = sp.size * (0.4 + ratio * 0.6);
        ctx.fillRect(sp.x - sz * 0.5, sp.y - sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 9. Floating Damage Popups (`-34 HP`, `💥 TRÚNG TÂM!`)
      if (popupsRef.current.length > 0) {
        ctx.save();
        ctx.font = '900 20px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pop of popupsRef.current) {
          const ratio = Math.max(0, pop.life / pop.maxLife);
          ctx.globalAlpha = ratio;
          ctx.fillStyle = '#020617';
          ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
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

      // Drift wind streaks smoothly
      const curWind = stateRef.current.wind;
      if (curWind !== 0) {
        for (const ws of windStreaksRef.current) {
          ws.x += curWind * 14 * ws.speedMult * dtSec;
          if (ws.x > TANKS_ARENA_W + 30) ws.x = -30;
          else if (ws.x < -30) ws.x = TANKS_ARENA_W + 30;
        }
      }

      // Step shockwaves, sparks, and popups
      for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
        shockwavesRef.current[i].life -= dtSec;
        if (shockwavesRef.current[i].life <= 0) shockwavesRef.current.splice(i, 1);
      }
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.x += sp.vx * dtSec;
        sp.y += sp.vy * dtSec;
        sp.vy += 290 * dtSec;
        sp.life -= dtSec;
        if (sp.life <= 0) sparksRef.current.splice(i, 1);
      }
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 36 * dtSec;
        pop.life -= dtSec;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      // Step active projectile replay
      const replay = shotReplayRef.current;
      if (replay && !replay.finished) {
        replay.elapsedSec += dtSec;
        const weapon = TANK_WEAPONS[replay.shot.weaponId] ?? TANK_WEAPONS.standard;
        let allDone = true;

        replay.shot.shells.forEach((shell, idx) => {
          if (replay.impactedShells.has(idx)) return;
          const localTime = replay.elapsedSec - idx * DOUBLE_SHELL_STAGGER_SEC;
          const duration = Math.max(0.08, (shell.path.length - 1) / PATH_POINTS_PER_SEC);
          if (localTime >= duration) {
            replay.impactedShells.add(idx);
            replay.craterApplied = true;

            if (shell.hitType !== 'out_of_bounds') {
              shakeSecRef.current = weapon.id === 'heart_nuke' ? 0.32 : 0.2;
              spawnShockwave(shell.impactX, shell.impactY, shell.blastRadius + 14, weapon.color);
              spawnSparks(
                shell.impactX,
                shell.impactY,
                weapon.color,
                weapon.id === 'heart_nuke' ? 22 : 14
              );

              if (shell.damages.length > 0) {
                const anyDirect = shell.damages.some((d) => d.direct);
                if (anyDirect || weapon.id === 'heart_nuke') soundManager.playBigHit();
                else soundManager.playAlert();

                for (const dm of shell.damages) {
                  const hitTank = stateRef.current.players.find((p) => p.id === dm.playerId);
                  const px = hitTank ? hitTank.x : shell.impactX;
                  const py = hitTank ? hitTank.y - 38 : shell.impactY - 14;
                  spawnPopup(
                    px,
                    py,
                    dm.direct ? `💥 -${dm.damage} HP!` : `-${dm.damage} HP`,
                    dm.direct ? '#FEF08A' : '#FDA4AF'
                  );
                }
              } else {
                soundManager.playStone();
              }
            }
          } else {
            allDone = false;
          }
        });

        if (allDone) {
          replay.finished = true;
          setAnimatingShot(false);

          // Trigger dramatic callout ribbon for hits
          const totalEnemyDmg = Object.entries(replay.shot.totalDamageByPlayer)
            .filter(([pid]) => pid !== replay.shot.shooterId)
            .reduce((sum, [, d]) => sum + d, 0);
          if (totalEnemyDmg > 0) {
            const label =
              replay.shot.weaponId === 'heart_nuke'
                ? `🌟 SIÊU PHÁO TIM (-${totalEnemyDmg} HP)!`
                : replay.shot.hadDirectHit
                ? `💥 BÁCH PHÁT BÁCH TRÚNG (-${totalEnemyDmg} HP)!`
                : `💣 NỔ LAN TRÚNG ĐÍCH (-${totalEnemyDmg} HP)!`;
            triggerCallout(label, replay.shot.weaponId === 'heart_nuke' ? 'rose' : 'gold');
          }
        }
      }

      renderArena(nowMs / 1000);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [triggerCallout]);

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

  const p0 = state.players[0];
  const p1 = state.players[1];
  const p0Avatar = getAvatarById(p0?.avatarId ?? 'bear');
  const p1Avatar = getAvatarById(p1?.avatarId ?? 'cat');
  const winnerPlayer = state.winnerId ? getTanks2DPlayer(state, state.winnerId) : null;
  const windText =
    state.wind === 0
      ? '💨 Lặng gió 0'
      : state.wind > 0
      ? `💨 Gió → +${state.wind}`
      : `💨 Gió ← ${state.wind}`;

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
            💣 <span className="hidden md:inline">Pháo Binh Gió Lượn #{snapshot.roomCode}</span>
            <span className="md:hidden">Pháo Binh</span>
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
        <div className="flex items-center gap-1 min-[740px]:gap-2 rounded-full bg-slate-900/85 border border-white/15 px-2 min-[740px]:px-2.5 py-0.5 text-[11px] font-extrabold">
          <span className="text-rose-200 truncate max-w-[52px] min-[740px]:max-w-[90px]">
            {p0Avatar.emoji} {p0?.name}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-rose-500/30 text-rose-100 tabular-nums leading-none">
            {p0?.hp ?? 0}
          </span>
          <span className="text-slate-400">♥</span>
          <span className="px-1.5 py-0.5 rounded bg-cyan-500/30 text-cyan-100 tabular-nums leading-none">
            {p1?.hp ?? 0}
          </span>
          <span className="text-cyan-200 truncate max-w-[52px] min-[740px]:max-w-[90px]">
            {p1Avatar.emoji} {p1?.name}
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
            title="Luật chơi Pháo Binh Gió Lượn"
            aria-label="Luật chơi Pháo Binh Gió Lượn"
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
      {/* Main Zero-Scroll Landscape Artillery Battlefield + Controls */}
      <div className="relative flex-1 min-h-0 w-full flex flex-row items-stretch gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden">
        {/* LEFT/CENTER: 60fps Sunset Artillery Terrain Canvas */}
        <section
          ref={stageRef}
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
            className="relative rounded-2xl overflow-hidden border-2 border-amber-400/55 shadow-2xl bg-[#101032]"
          >
            <canvas
              ref={canvasRef}
              className="block w-full h-full touch-none select-none"
              aria-label="Chiến trường Pháo Binh Gió Lượn 60fps"
            />

            {/* Top-Left Wind Speed Pill */}
            <div className="pointer-events-none absolute top-2 left-2 z-10 rounded-lg bg-slate-950/85 border border-amber-300/40 px-2 py-0.5 text-[10px] sm:text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
              <span>{windText}</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-200">Lượt #{state.turnNumber}</span>
            </div>

            {/* 1.4s Zero-Blur Dramatic Hit Callout Ribbon */}
            {callout !== null && (
              <div
                key={callout.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 rounded-2xl border-2 border-white px-5 py-2 text-center font-black text-sm sm:text-lg text-white shadow-2xl whitespace-nowrap anim-tile-pop ${
                  callout.tone === 'rose'
                    ? 'bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500'
                    : callout.tone === 'cyan'
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600'
                    : 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500'
                }`}
              >
                {callout.text}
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

        {/* RIGHT HUD: HP Bars + Weapon Picker + Angle/Power Sliders + Fire */}
        <section
          data-ui-slot="controls"
          data-ui-label="Thanh Thao Tác"
          className="w-[192px] sm:w-[232px] lg:w-[266px] shrink-0 h-full flex flex-col justify-between gap-1.5 min-h-0"
        >
          {/* Dual Tank HP + Active Turn Indicator */}
          <div className="rounded-xl bg-slate-900/90 border border-white/15 p-2 flex flex-col gap-1 shrink-0">
            <div className="flex items-center justify-between text-[10px] font-black">
              <span className={isMyTurn ? 'text-amber-300' : 'text-cyan-300'}>
                {state.phase === 'game_over'
                  ? '🏆 Kết thúc trận!'
                  : animatingShot
                  ? '💣 Đạn đang bay...'
                  : isMyTurn
                  ? `🎯 Lượt ${controlPlayer?.name}`
                  : `⏳ Lượt ${activePlayer.name}`}
              </span>
              <span className="text-[9px] text-slate-400">HP</span>
            </div>
            {[p0, p1].filter(Boolean).map((tk) => {
              const pct = Math.max(0, Math.min(100, Math.round((tk.hp / tk.maxHp) * 100)));
              const isRose = tk.side === 0;
              return (
                <div key={tk.id} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className={`truncate ${isRose ? 'text-rose-200' : 'text-cyan-200'}`}>
                      {tk.isBot ? '🤖' : getAvatarById(tk.avatarId).emoji} {tk.name}
                    </span>
                    <span className="tabular-nums text-white shrink-0">
                      {tk.hp}/{tk.maxHp}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-950 overflow-hidden border border-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isRose
                          ? 'bg-gradient-to-r from-rose-500 to-pink-400'
                          : 'bg-gradient-to-r from-cyan-500 to-sky-300'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* 3 Weapons Selector */}
          <div className="grid grid-cols-3 gap-1 shrink-0">
            {TANK_WEAPON_ORDER.map((wId) => {
              const w = TANK_WEAPONS[wId];
              const ammo = controlPlayer ? controlPlayer.ammo[wId] : 0;
              const selected = controlPlayer?.selectedWeapon === wId;
              const depleted = ammo !== null && ammo <= 0;
              return (
                <button
                  key={wId}
                  type="button"
                  disabled={!isMyTurn || animatingShot || depleted}
                  onClick={() => handleSelectWeapon(wId)}
                  title={`${w.name} (${w.damage} sát thương)`}
                  className={`rounded-xl border px-1 py-1 text-center transition-colors ${
                    selected
                      ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                      : depleted
                      ? 'bg-slate-950/60 border-white/5 text-slate-500 opacity-45 cursor-not-allowed'
                      : 'bg-slate-900/90 border-white/15 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xs leading-none">{w.emoji}</div>
                  <div className="text-[9px] font-extrabold truncate mt-0.5">{w.shortName}</div>
                  <div className="text-[8px] font-bold text-amber-300 leading-none">
                    {ammo === null ? '∞' : `×${ammo}`}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Angle & Power Tactical Sliders */}
          <div className="rounded-xl bg-slate-900/90 border border-white/15 px-2.5 py-1.5 flex flex-col gap-1.5 shrink-0">
            <label className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className="text-amber-200">Góc bắn</span>
                <span className="tabular-nums text-white">{angle}°</span>
              </div>
              <input
                type="range"
                min={TANKS_MIN_ANGLE}
                max={TANKS_MAX_ANGLE}
                value={angle}
                disabled={!isMyTurn || animatingShot}
                onChange={(e) => {
                  setAngle(Number(e.target.value));
                  setHintPath(null);
                }}
                className="w-full h-2 accent-amber-400 cursor-pointer"
                aria-label="Chỉnh góc bắn"
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className="text-rose-200">Lực pháo</span>
                <span className="tabular-nums text-white">{power}%</span>
              </div>
              <input
                type="range"
                min={TANKS_MIN_POWER}
                max={TANKS_MAX_POWER}
                value={power}
                disabled={!isMyTurn || animatingShot}
                onChange={(e) => {
                  setPower(Number(e.target.value));
                  setHintPath(null);
                }}
                className="w-full h-2 accent-rose-400 cursor-pointer"
                aria-label="Chỉnh lực bắn"
              />
            </label>
          </div>

          {/* Fire + On-Demand Hint Buttons */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-1">
            <button
              type="button"
              disabled={!isMyTurn || animatingShot}
              onClick={handleFire}
              className="w-full h-9 sm:h-11 rounded-xl bg-gradient-to-r from-rose-500 via-orange-500 to-amber-400 hover:brightness-110 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg transition-transform"
            >
              🔥 BẮN!
            </button>
            <button
              type="button"
              disabled={!isMyTurn || animatingShot}
              onClick={handleShowHint}
              className={`w-full h-7 sm:h-8 rounded-lg border text-[10px] font-extrabold transition-colors flex items-center justify-center gap-1 disabled:opacity-40 ${
                hintPath
                  ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                  : 'bg-slate-900/90 border-white/15 text-amber-200 hover:bg-white/10'
              }`}
            >
              💡 Gợi ý góc bắn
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
        {state.phase === 'game_over' && !animatingShot && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3">
            <div className="w-full max-w-[376px] rounded-2xl bg-slate-900 border border-amber-400/50 p-4 text-center shadow-2xl">
              <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <h2 className="text-lg font-black text-amber-200">
                {winnerPlayer?.id === myPlayer?.id
                  ? 'Bạn Là Pháo Thủ Bách Phát Bách Trúng!'
                  : `${winnerPlayer?.name ?? 'Đối thủ'} Chiến Thắng!`}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{state.statusText}</p>

              <div className="my-3 grid grid-cols-2 gap-2 text-xs">
                {[p0, p1].filter(Boolean).map((tk) => (
                  <div
                    key={tk.id}
                    className={`rounded-xl bg-slate-950/85 border p-2 ${
                      tk.side === 0 ? 'border-rose-400/35' : 'border-cyan-400/35'
                    }`}
                  >
                    <div
                      className={`font-bold truncate ${
                        tk.side === 0 ? 'text-rose-300' : 'text-cyan-300'
                      }`}
                    >
                      {tk.name}
                    </div>
                    <div className="text-lg font-black text-white tabular-nums">
                      {tk.hp} HP
                    </div>
                    <div className="text-[10px] text-slate-400">
                      💥 {tk.totalDamageDealt} dmg · 🎯 {tk.directHits} trúng tâm
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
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
                💣 Luật Chơi Pháo Binh Gió Lượn 60fps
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
                <strong className="text-amber-300">1. Căn góc, lực &amp; gió:</strong> Hai xe tăng
                bắt đầu với <strong>100 HP</strong>. Mỗi lượt <strong>Gió (-12 đến +12)</strong> đổi
                chiều — chỉnh <strong>Góc (10°–85°)</strong> và <strong>Lực (20–100%)</strong> rồi
                nhấn <strong>🔥 BẮN!</strong> (hoặc phím <strong>Space</strong>)!
              </li>
              <li>
                <strong className="text-rose-300">2. Kho đạn 3 loại:</strong> 💣{' '}
                <strong>Pháo Chuẩn</strong> (vô hạn, 34 dmg), 🔥 <strong>Đạn Đôi</strong> (2 lượt,
                bắn 2 quả × 22 dmg), 🌟 <strong>Siêu Pháo Tim</strong> (1 lượt, 50 dmg &amp; hố nổ
                khổng lồ!).
              </li>
              <li>
                <strong className="text-emerald-300">3. 💡 Gợi ý góc bắn:</strong> Bấm{' '}
                <strong>💡 Gợi ý góc bắn</strong> để máy tính giải quỹ đạo theo gió &amp; địa hình
                hiện tại và vẽ đường đạn chấm vàng siêu chuẩn!
              </li>
              <li>
                <strong className="text-cyan-300">4. Hạ gục 0 HP thắng:</strong> Bắn trúng tâm gây
                100% sát thương và khoét sâu đồi đất. Người giữ xe tăng sống sót cuối cùng thắng!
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
                      Chưa có tin nhắn nào. Trêu người thương khi gió thổi ngược nhé!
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
