import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BALL_RADIUS,
  BILLIARDS_POCKETS,
  POCKET_RADIUS,
  RAIL_MARGIN,
  REACTION_EMOJIS,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  findSafeCuePlacement,
  getAvatarById,
  type BilliardsAction,
  type BilliardsBall,
  type BilliardsState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Crosshair,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { GameChromeV3 } from '../shared';
import { getCanvas2DMaxDpr, useGraphicsQuality } from '../../three/quality';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface BilliardsGameProps {
  snapshot: RoomSnapshot;
  state: BilliardsState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: BilliardsAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const BALL_COLORS: Record<number, string> = {
  0: '#FFFDF7',
  1: '#FACC15',
  2: '#2563EB',
  3: '#DC2626',
  4: '#7C3AED',
  5: '#F97316',
  6: '#16A34A',
  7: '#991B1B',
  8: '#111827',
  9: '#FACC15',
  10: '#2563EB',
  11: '#DC2626',
  12: '#7C3AED',
  13: '#F97316',
  14: '#16A34A',
  15: '#991B1B',
};

const QUICK_REACTIONS: ReactionEmoji[] = ['❤️', '🔥', '😂', '😱', '😘', '🎉'];

interface RayHit {
  endX: number;
  endY: number;
  hitBall: BilliardsBall | null;
  reflectX?: number;
  reflectY?: number;
  targetDirX?: number;
  targetDirY?: number;
}

function computeAimRay(
  cue: BilliardsBall,
  balls: BilliardsBall[],
  angleRad: number,
): RayHit {
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);
  const minX = RAIL_MARGIN + BALL_RADIUS;
  const maxX = TABLE_WIDTH - RAIL_MARGIN - BALL_RADIUS;
  const minY = RAIL_MARGIN + BALL_RADIUS;
  const maxY = TABLE_HEIGHT - RAIL_MARGIN - BALL_RADIUS;

  // 1. Cushion intersection
  let bestT = 2000;
  let wallNormalX = 0;
  let wallNormalY = 0;

  if (dx < -1e-6) {
    const t = (minX - cue.x) / dx;
    if (t > 0 && t < bestT) {
      bestT = t;
      wallNormalX = 1;
      wallNormalY = 0;
    }
  } else if (dx > 1e-6) {
    const t = (maxX - cue.x) / dx;
    if (t > 0 && t < bestT) {
      bestT = t;
      wallNormalX = -1;
      wallNormalY = 0;
    }
  }
  if (dy < -1e-6) {
    const t = (minY - cue.y) / dy;
    if (t > 0 && t < bestT) {
      bestT = t;
      wallNormalX = 0;
      wallNormalY = 1;
    }
  } else if (dy > 1e-6) {
    const t = (maxY - cue.y) / dy;
    if (t > 0 && t < bestT) {
      bestT = t;
      wallNormalX = 0;
      wallNormalY = -1;
    }
  }

  // 2. Circle sweep against all active object balls (collision distance = 2 * BALL_RADIUS)
  let hitBall: BilliardsBall | null = null;
  const hitRadius = BALL_RADIUS * 2;
  const hitR2 = hitRadius * hitRadius;

  for (const b of balls) {
    if (b.id === 0 || b.pocketed) continue;
    const ocx = b.x - cue.x;
    const ocy = b.y - cue.y;
    const proj = ocx * dx + ocy * dy;
    if (proj <= 0) continue;
    const perp2 = ocx * ocx + ocy * ocy - proj * proj;
    if (perp2 >= hitR2) continue;
    const thc = Math.sqrt(hitR2 - perp2);
    const tHit = proj - thc;
    if (tHit > 0.1 && tHit < bestT) {
      bestT = tHit;
      hitBall = b;
    }
  }

  const endX = cue.x + dx * bestT;
  const endY = cue.y + dy * bestT;

  if (hitBall) {
    const tx = hitBall.x - endX;
    const ty = hitBall.y - endY;
    const len = Math.hypot(tx, ty) || 1;
    return {
      endX,
      endY,
      hitBall,
      targetDirX: tx / len,
      targetDirY: ty / len,
    };
  }

  // Cushion reflection guide
  const dot = dx * wallNormalX + dy * wallNormalY;
  const rdx = dx - 2 * dot * wallNormalX;
  const rdy = dy - 2 * dot * wallNormalY;
  return {
    endX,
    endY,
    hitBall: null,
    reflectX: endX + rdx * 155,
    reflectY: endY + rdy * 155,
  };
}

function drawPoolBall(
  ctx: CanvasRenderingContext2D,
  ball: BilliardsBall,
  x: number,
  y: number,
  scale = 1,
  alpha = 1,
) {
  const r = BALL_RADIUS * scale;
  if (r <= 1) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Cast shadow on felt
  ctx.beginPath();
  ctx.arc(x + 2.5, y + 3.2, r * 1.02, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.fill();

  const baseColor = BALL_COLORS[ball.id] ?? '#FFFFFF';
  const isStripe = ball.id >= 9 && ball.id <= 15;

  // Base sphere
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = isStripe ? '#FFFDF7' : baseColor;
  ctx.fill();

  // Stripe band clipped to ball
  if (isStripe) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = baseColor;
    ctx.fillRect(x - r, y - r * 0.52, r * 2, r * 1.04);
    ctx.restore();
  }

  // 3D radial shading overlay
  const shade = ctx.createRadialGradient(
    x - r * 0.34,
    y - r * 0.36,
    r * 0.1,
    x,
    y,
    r,
  );
  shade.addColorStop(0, 'rgba(255,255,255,0.48)');
  shade.addColorStop(0.38, 'rgba(255,255,255,0.06)');
  shade.addColorStop(0.82, 'rgba(0,0,0,0.22)');
  shade.addColorStop(1, 'rgba(0,0,0,0.52)');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = shade;
  ctx.fill();

  // Number dot for object balls 1..15
  if (ball.id > 0) {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.48, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF9';
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.font = `900 ${Math.max(8, Math.round(r * 0.66))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(ball.id), x, y + 0.5);
  } else {
    // Subtle cue red alignment dot
    ctx.beginPath();
    ctx.arc(x + r * 0.28, y - r * 0.12, r * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = '#DC2626';
    ctx.fill();
  }

  // Gloss specular dot
  ctx.beginPath();
  ctx.ellipse(x - r * 0.32, y - r * 0.34, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.fill();

  ctx.restore();
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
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

function buildBilliardsTableBgCanvas(pixelW: number, pixelH: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = pixelW;
  off.height = pixelH;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  ctx.setTransform(pixelW / TABLE_WIDTH, 0, 0, pixelH / TABLE_HEIGHT, 0, 0);
  ctx.fillStyle = '#1A0E07';
  ctx.fillRect(0, 0, TABLE_WIDTH, TABLE_HEIGHT);

  // 1. Mahogany Wooden Rail Frame
  const woodGrad = ctx.createLinearGradient(0, 0, TABLE_WIDTH, TABLE_HEIGHT);
  woodGrad.addColorStop(0, '#6B3416');
  woodGrad.addColorStop(0.5, '#4A210C');
  woodGrad.addColorStop(1, '#2D1206');
  ctx.fillStyle = woodGrad;
  drawRoundedRectPath(ctx, 0, 0, TABLE_WIDTH, TABLE_HEIGHT, 24);
  ctx.fill();

  // Gold outer bezel highlight
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, 2, 2, TABLE_WIDTH - 4, TABLE_HEIGHT - 4, 22);
  ctx.stroke();

  // Brass corner accents
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
  ctx.lineWidth = 4;
  for (const [cx, cy, sa, ea] of [
    [24, 24, Math.PI, Math.PI * 1.5],
    [TABLE_WIDTH - 24, 24, Math.PI * 1.5, Math.PI * 2],
    [TABLE_WIDTH - 24, TABLE_HEIGHT - 24, 0, Math.PI * 0.5],
    [24, TABLE_HEIGHT - 24, Math.PI * 0.5, Math.PI],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, 20, sa, ea);
    ctx.stroke();
  }

  // Rail aiming diamond inlays
  ctx.fillStyle = '#FDE68A';
  for (const fx of [0.25, 0.5, 0.75]) {
    const dx = RAIL_MARGIN + (TABLE_WIDTH - RAIL_MARGIN * 2) * fx;
    for (const dy of [RAIL_MARGIN * 0.45, TABLE_HEIGHT - RAIL_MARGIN * 0.45]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const fy of [0.25, 0.5, 0.75]) {
    const dy = RAIL_MARGIN + (TABLE_HEIGHT - RAIL_MARGIN * 2) * fy;
    for (const dx of [RAIL_MARGIN * 0.45, TABLE_WIDTH - RAIL_MARGIN * 0.45]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Tournament Emerald Felt Surface with Overhead Lamp Glow
  const feltGrad = ctx.createRadialGradient(
    TABLE_WIDTH * 0.5,
    TABLE_HEIGHT * 0.46,
    30,
    TABLE_WIDTH * 0.5,
    TABLE_HEIGHT * 0.5,
    TABLE_WIDTH * 0.56,
  );
  feltGrad.addColorStop(0, '#10895A');
  feltGrad.addColorStop(0.65, '#0B6944');
  feltGrad.addColorStop(1, '#07492E');
  ctx.fillStyle = feltGrad;
  drawRoundedRectPath(
    ctx,
    RAIL_MARGIN,
    RAIL_MARGIN,
    TABLE_WIDTH - RAIL_MARGIN * 2,
    TABLE_HEIGHT - RAIL_MARGIN * 2,
    10,
  );
  ctx.fill();

  // Inner cushion shadow bevel
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(
    RAIL_MARGIN + 2,
    RAIL_MARGIN + 2,
    TABLE_WIDTH - RAIL_MARGIN * 2 - 4,
    TABLE_HEIGHT - RAIL_MARGIN * 2 - 4,
  );

  // Head string (baulk line) & foot spot
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(260, RAIL_MARGIN + 6);
  ctx.lineTo(260, TABLE_HEIGHT - RAIL_MARGIN - 6);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.arc(700, TABLE_HEIGHT / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // 3. Six Pockets
  for (const pk of BILLIARDS_POCKETS) {
    ctx.beginPath();
    ctx.arc(pk.x, pk.y, POCKET_RADIUS + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#B45309';
    ctx.fill();

    const pkGrad = ctx.createRadialGradient(pk.x, pk.y, 4, pk.x, pk.y, POCKET_RADIUS);
    pkGrad.addColorStop(0, '#020617');
    pkGrad.addColorStop(0.75, '#0F172A');
    pkGrad.addColorStop(1, '#1E293B');
    ctx.beginPath();
    ctx.arc(pk.x, pk.y, POCKET_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = pkGrad;
    ctx.fill();
  }

  return off;
}

export function BilliardsGame({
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
}: BilliardsGameProps) {
  const [aimAngle, setAimAngle] = useState(0);
  const [power, setPower] = useState(0.68);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverPlacement, setHoverPlacement] = useState<{ x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const [graphicsQuality] = useGraphicsQuality();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<{ canvas: HTMLCanvasElement; w: number; h: number } | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const prevBallsRef = useRef<BilliardsBall[]>(state.balls);
  const prevShotCountRef = useRef<number>(state.shotCount);
  const replayStartRef = useRef<number>(0);
  const replayBallsFromRef = useRef<BilliardsBall[]>(state.balls);
  const [isReplaying, setIsReplaying] = useState(false);

  const lastReactionIdRef = useRef<string | null>(null);
  const prevPhaseRef = useRef(state.phase);
  const prevChatCountRef = useRef(snapshot.chat.length);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  // Dismiss Rules modal or Chat drawer cleanly via Escape key
  useEffect(() => {
    if (!showRules && !showChat) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showRules) {
          setShowRules(false);
        } else if (showChat) {
          setShowChat(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRules, showChat]);

  const currentPlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const actingPlayerId = useMemo(() => {
    if (mode === 'local' && currentPlayer && !currentPlayer.isBot) {
      return currentPlayer.id;
    }
    return myPlayerId;
  }, [mode, currentPlayer, myPlayerId]);

  const isHost = snapshot.hostId === myPlayerId;
  const isGameOver = state.phase === 'game_over';
  const isMyTurn =
    !isGameOver &&
    Boolean(currentPlayer) &&
    !currentPlayer.isBot &&
    currentPlayer.id === actingPlayerId;
  const cueBall = state.balls.find((b) => b.id === 0) ?? state.balls[0];

  const solidBalls = useMemo(
    () => state.balls.filter((b) => b.id >= 1 && b.id <= 7),
    [state.balls],
  );
  const stripeBalls = useMemo(
    () => state.balls.filter((b) => b.id >= 9 && b.id <= 15),
    [state.balls],
  );

  // Trigger smooth replay animation whenever shotCount advances
  useEffect(() => {
    if (state.shotCount > prevShotCountRef.current) {
      replayBallsFromRef.current = prevBallsRef.current;
      replayStartRef.current = performance.now();
      setIsReplaying(true);

      if (state.lastShot?.pocketedIds.length) {
        soundManager.playBigHit();
      } else if (state.lastShot?.foulReason) {
        soundManager.playAlert();
      } else {
        soundManager.playStone();
      }

      const timer = window.setTimeout(() => {
        setIsReplaying(false);
      }, 1080);
      prevShotCountRef.current = state.shotCount;
      prevBallsRef.current = state.balls;
      return () => window.clearTimeout(timer);
    }
    prevShotCountRef.current = state.shotCount;
    prevBallsRef.current = state.balls;
  }, [state.shotCount, state.balls, state.lastShot]);

  // Auto-point initial aim angle toward the nearest legal target ball on turn change
  useEffect(() => {
    if (!cueBall || cueBall.pocketed || state.phase !== 'aiming') return;
    const myGroup = currentPlayer?.group ?? null;
    const targets = state.balls.filter((b) => {
      if (b.id === 0 || b.pocketed) return false;
      if (myGroup === 'solid') return b.id >= 1 && b.id <= 7;
      if (myGroup === 'stripe') return b.id >= 9 && b.id <= 15;
      return b.id !== 8;
    });
    const pool = targets.length > 0 ? targets : state.balls.filter((b) => b.id === 8 && !b.pocketed);
    if (pool.length === 0) return;
    let nearest = pool[0];
    let bestD = Infinity;
    for (const t of pool) {
      const d = Math.hypot(t.x - cueBall.x, t.y - cueBall.y);
      if (d < bestD) {
        bestD = d;
        nearest = t;
      }
    }
    setAimAngle(Math.atan2(nearest.y - cueBall.y, nearest.x - cueBall.x));
  }, [state.currentPlayerIndex, state.roundNumber, state.phase]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      if (state.winnerId) {
        confetti({
          particleCount: 85,
          spread: 70,
          origin: { y: 0.55 },
          colors: ['#10B981', '#FACC15', '#38BDF8', '#FB7185'],
        });
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId]);

  useEffect(() => {
    const latest = snapshot.recentReactions[snapshot.recentReactions.length - 1];
    if (!latest || latest.id === lastReactionIdRef.current) return;
    lastReactionIdRef.current = latest.id;
    soundManager.playReaction();
    const item = { ...latest, leftPct: 18 + Math.random() * 64 };
    setFloatingReactions((prev) => [...prev.slice(-6), item]);
    const timer = window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== latest.id));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  useEffect(() => {
    if (snapshot.chat.length > prevChatCountRef.current && !showChat) {
      setUnreadChat((n) => n + (snapshot.chat.length - prevChatCountRef.current));
    }
    prevChatCountRef.current = snapshot.chat.length;
  }, [snapshot.chat.length, showChat]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  };

  const handleCopyInvite = () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    void navigator.clipboard?.writeText(url);
    setCopiedInvite(true);
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => {
      copiedTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  };

  const dispatchAction = useCallback(
    async (action: BilliardsAction) => {
      if (busy) return;
      setBusy(true);
      setActionError(null);
      try {
        const res = await onAction(action);
        if (!res.ok && res.error) {
          setActionError(res.error);
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, onAction],
  );

  const isPlacementValid = useCallback(
    (x: number, y: number) => {
      const minX = RAIL_MARGIN + BALL_RADIUS + 2;
      const maxX = TABLE_WIDTH - RAIL_MARGIN - BALL_RADIUS - 2;
      const minY = RAIL_MARGIN + BALL_RADIUS + 2;
      const maxY = TABLE_HEIGHT - RAIL_MARGIN - BALL_RADIUS - 2;
      if (x < minX || x > maxX || y < minY || y > maxY) return false;
      for (const b of state.balls) {
        if (b.id === 0 || b.pocketed) continue;
        if (Math.hypot(b.x - x, b.y - y) < BALL_RADIUS * 2.08) return false;
      }
      return true;
    },
    [state.balls],
  );

  const clientToTable = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * TABLE_WIDTH;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * TABLE_HEIGHT;
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isMyTurn || busy || isReplaying) return;
    const pt = clientToTable(e.clientX, e.clientY);
    if (!pt) return;

    if (state.phase === 'ball_in_hand') {
      const clampedX = Math.max(
        RAIL_MARGIN + BALL_RADIUS + 2,
        Math.min(TABLE_WIDTH - RAIL_MARGIN - BALL_RADIUS - 2, pt.x),
      );
      const clampedY = Math.max(
        RAIL_MARGIN + BALL_RADIUS + 2,
        Math.min(TABLE_HEIGHT - RAIL_MARGIN - BALL_RADIUS - 2, pt.y),
      );
      if (isPlacementValid(clampedX, clampedY)) {
        void dispatchAction({
          type: 'place_cue',
          playerId: actingPlayerId,
          x: Math.round(clampedX),
          y: Math.round(clampedY),
        });
      }
      return;
    }

    if (state.phase === 'aiming' && cueBall && !cueBall.pocketed) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsDragging(true);
      dragOriginRef.current = { x: pt.x, y: pt.y, moved: false };
      setAimAngle(Math.atan2(pt.y - cueBall.y, pt.x - cueBall.x));
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = clientToTable(e.clientX, e.clientY);
    if (!pt) return;

    if (state.phase === 'ball_in_hand' && isMyTurn) {
      setHoverPlacement(pt);
      return;
    }

    if (!isDragging || !cueBall || !dragOriginRef.current) return;
    const distFromOrigin = Math.hypot(
      pt.x - dragOriginRef.current.x,
      pt.y - dragOriginRef.current.y,
    );
    if (distFromOrigin > 10) {
      dragOriginRef.current.moved = true;
    }

    const dx = pt.x - cueBall.x;
    const dy = pt.y - cueBall.y;
    const distFromCue = Math.hypot(dx, dy);
    if (distFromCue > 8) {
      setAimAngle(Math.atan2(dy, dx));
      // Smoothly map drag distance to power while dragging
      if (dragOriginRef.current.moved) {
        const nextPower = Math.max(0.18, Math.min(1, distFromCue / 280));
        setPower(Number(nextPower.toFixed(2)));
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    const origin = dragOriginRef.current;
    dragOriginRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }

    // If user dragged consciously, release fires the shot directly!
    if (origin?.moved && isMyTurn && state.phase === 'aiming' && !busy && !isReplaying) {
      void dispatchAction({
        type: 'shoot',
        playerId: actingPlayerId,
        angleRad: aimAngle,
        power,
      });
    }
  };

  // On-Demand HiDPI Canvas 2.5D Renderer (60fps ONLY while replaying a shot — 0fps idle GPU/CPU!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let rafId = 0;

    const computeBackingSize = () => {
      const dpr = getCanvas2DMaxDpr();
      const rect = canvas.getBoundingClientRect();
      const cssW =
        rect.width > 0 ? rect.width : canvas.clientWidth > 0 ? canvas.clientWidth : TABLE_WIDTH;
      const cssH =
        rect.height > 0 ? rect.height : canvas.clientHeight > 0 ? canvas.clientHeight : TABLE_HEIGHT;
      const targetW = Math.min(Math.floor(TABLE_WIDTH * dpr), Math.max(1, Math.floor(cssW * dpr)));
      const targetH = Math.min(Math.floor(TABLE_HEIGHT * dpr), Math.max(1, Math.floor(cssH * dpr)));
      return { targetW, targetH };
    };

    const renderFrame = (now: number) => {
      const { targetW, targetH } = computeBackingSize();
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const scaleX = targetW / TABLE_WIDTH;
      const scaleY = targetH / TABLE_HEIGHT;

      let cached = bgCacheRef.current;
      if (!cached || cached.w !== targetW || cached.h !== targetH) {
        cached = {
          canvas: buildBilliardsTableBgCanvas(targetW, targetH),
          w: targetW,
          h: targetH,
        };
        bgCacheRef.current = cached;
      }

      // 1. 1:1 Pixel-Aligned Blit of Cached Static Walnut/Felt/Pockets Table
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(cached.canvas, 0, 0);

      ctx.save();
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      // 2. Cue Path Trail from Last Shot (visible during 1.05s replay & subtly after)
      const replayElapsed = now - replayStartRef.current;
      const replayT = isReplaying ? Math.min(1, Math.max(0, replayElapsed / 1050)) : 1;
      const easeOut = 1 - Math.pow(1 - replayT, 3);

      if (state.lastShot && state.lastShot.cuePath.length > 1) {
        const path = state.lastShot.cuePath;
        const maxIdx = isReplaying
          ? Math.max(1, Math.floor(easeOut * (path.length - 1)))
          : path.length - 1;
        ctx.save();
        ctx.strokeStyle = isReplaying
          ? 'rgba(253, 224, 71, 0.65)'
          : 'rgba(253, 224, 71, 0.16)';
        ctx.lineWidth = isReplaying ? 3.5 : 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(path[0].x, path[0].y);
        for (let i = 1; i <= maxIdx; i++) {
          ctx.lineTo(path[i].x, path[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 3. Render Balls (interpolated smoothly during replay!)
      const fromMap = new Map(replayBallsFromRef.current.map((b) => [b.id, b]));
      for (const b of state.balls) {
        const prev = fromMap.get(b.id) ?? b;
        if (b.pocketed && (!isReplaying || prev.pocketed)) continue;

        let drawX = b.x;
        let drawY = b.y;
        let drawScale = 1;
        let drawAlpha = 1;

        if (isReplaying) {
          if (b.id === 0 && state.lastShot && state.lastShot.cuePath.length > 1) {
            const p = state.lastShot.cuePath;
            const fIdx = easeOut * (p.length - 1);
            const i0 = Math.floor(fIdx);
            const i1 = Math.min(p.length - 1, i0 + 1);
            const frac = fIdx - i0;
            drawX = p[i0].x + (p[i1].x - p[i0].x) * frac;
            drawY = p[i0].y + (p[i1].y - p[i0].y) * frac;
          } else {
            drawX = prev.x + (b.x - prev.x) * easeOut;
            drawY = prev.y + (b.y - prev.y) * easeOut;
          }
          if (b.pocketed && !prev.pocketed) {
            drawScale = Math.max(0.15, 1 - easeOut * 0.85);
            drawAlpha = Math.max(0, 1 - easeOut);
          }
        }

        drawPoolBall(ctx, b, drawX, drawY, drawScale, drawAlpha);
      }

      // 4. Ball-in-Hand Placement Ghost
      if (state.phase === 'ball_in_hand' && isMyTurn && hoverPlacement) {
        const valid = isPlacementValid(hoverPlacement.x, hoverPlacement.y);
        ctx.save();
        ctx.beginPath();
        ctx.arc(hoverPlacement.x, hoverPlacement.y, BALL_RADIUS + 4, 0, Math.PI * 2);
        ctx.fillStyle = valid ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)';
        ctx.strokeStyle = valid ? '#34D399' : '#F87171';
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();
        drawPoolBall(ctx, cueBall, hoverPlacement.x, hoverPlacement.y, 1, 0.8);
        ctx.restore();
      }

      // 5. Aiming Ray + Ghost Ball + Cue Stick (static on-demand render — zero idle rAF!)
      const isBotAimPreview =
        state.phase === 'aiming' &&
        Boolean(currentPlayer?.isBot) &&
        !isReplaying &&
        Boolean(cueBall && !cueBall.pocketed);

      if (
        (state.phase === 'aiming' && isMyTurn && !isReplaying && cueBall && !cueBall.pocketed) ||
        isBotAimPreview
      ) {
        const hit = computeAimRay(cueBall, state.balls, aimAngle);

        // Sight line
        ctx.save();
        ctx.strokeStyle = isBotAimPreview
          ? 'rgba(251, 191, 36, 0.85)'
          : 'rgba(255, 255, 255, 0.82)';
        ctx.lineWidth = isBotAimPreview ? 2.4 : 2;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(cueBall.x, cueBall.y);
        ctx.lineTo(hit.endX, hit.endY);
        ctx.stroke();

        // Ghost cue impact circle
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(hit.endX, hit.endY, BALL_RADIUS, 0, Math.PI * 2);
        ctx.strokeStyle = isBotAimPreview
          ? 'rgba(56, 189, 248, 0.88)'
          : 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Target ball deflection or wall reflection line
        if (hit.hitBall && hit.targetDirX !== undefined && hit.targetDirY !== undefined) {
          const isFoulTarget =
            (currentPlayer?.group === 'solid' && hit.hitBall.group === 'stripe') ||
            (currentPlayer?.group === 'stripe' && hit.hitBall.group === 'solid');
          ctx.strokeStyle = isFoulTarget ? '#FB7185' : isBotAimPreview ? '#FBBF24' : '#34D399';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(hit.hitBall.x, hit.hitBall.y);
          ctx.lineTo(
            hit.hitBall.x + hit.targetDirX * 130,
            hit.hitBall.y + hit.targetDirY * 130,
          );
          ctx.stroke();
        } else if (hit.reflectX !== undefined && hit.reflectY !== undefined) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(hit.endX, hit.endY);
          ctx.lineTo(hit.reflectX, hit.reflectY);
          ctx.stroke();
        }
        ctx.restore();

        // Wooden Pool Cue Stick behind cue ball
        const activePower = isBotAimPreview ? 0.62 : power;
        const pullBack = 20 + activePower * 66;
        const stickLen = 210;
        const cosA = Math.cos(aimAngle);
        const sinA = Math.sin(aimAngle);
        const tipX = cueBall.x - cosA * pullBack;
        const tipY = cueBall.y - sinA * pullBack;
        const buttX = cueBall.x - cosA * (pullBack + stickLen);
        const buttY = cueBall.y - sinA * (pullBack + stickLen);

        ctx.save();
        ctx.globalAlpha = isBotAimPreview ? 0.78 : 1;
        ctx.lineCap = 'round';
        // Drop shadow
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(tipX + 2, tipY + 4);
        ctx.lineTo(buttX + 2, buttY + 4);
        ctx.stroke();

        // Cue shaft wood gradient
        const cueGrad = ctx.createLinearGradient(tipX, tipY, buttX, buttY);
        cueGrad.addColorStop(0, '#38BDF8'); // blue chalk tip
        cueGrad.addColorStop(0.05, '#FEF3C7');
        cueGrad.addColorStop(0.52, '#D97706');
        cueGrad.addColorStop(1, '#451A03');
        ctx.strokeStyle = cueGrad;
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(buttX, buttY);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();

      if (isReplaying) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (isReplaying) return;
            const { targetW, targetH } = computeBackingSize();
            if (canvas.width !== targetW || canvas.height !== targetH) {
              renderFrame(performance.now());
            }
          })
        : null;
    ro?.observe(canvas);

    if (isReplaying) {
      rafId = requestAnimationFrame(renderFrame);
    } else {
      renderFrame(performance.now());
    }

    return () => {
      ro?.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    state.balls,
    state.phase,
    state.lastShot,
    aimAngle,
    power,
    isDragging,
    isMyTurn,
    isReplaying,
    hoverPlacement,
    cueBall,
    currentPlayer,
    isPlacementValid,
    graphicsQuality,
  ]);

  const handleSendChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId)
    : null;

  return (
    <GameChromeV3
      preset="casino_emerald"
      celebrate={isGameOver && Boolean(state.winnerId)}
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => (isHost ? void onBackToLobby() : onLeave())}
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold transition cursor-pointer"
            title={isHost ? 'Về sảnh phòng' : 'Rời phòng'}
            aria-label={isHost ? 'Quay về sảnh phòng' : 'Rời phòng'}
          >
            {isHost ? <ArrowLeft className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isHost ? 'Sảnh' : 'Thoát'}</span>
          </button>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-300/35">
            <span className="text-sm leading-none">🎱</span>
            <span className="text-[11px] sm:text-xs font-black tracking-tight truncate max-w-[110px] sm:max-w-[160px]">
              Bi-a 8 Bi
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Sao chép link mời bạn chơi"
              aria-label="Sao chép link mời bạn chơi"
              className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[10px] font-bold transition cursor-pointer"
            >
              {copiedInvite ? (
                <Check className="w-3 h-3 text-emerald-300" />
              ) : (
                <Link2 className="w-3 h-3 text-amber-200" />
              )}
              <span className="hidden md:inline font-mono">#{snapshot.roomCode}</span>
            </button>
          )}
        </>
      }
      centerSlot={
        <div
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border truncate ${
            state.phase === 'ball_in_hand'
              ? 'bg-amber-400/90 border-white text-slate-950 animate-pulse'
              : isGameOver
                ? 'bg-amber-500/90 border-amber-200 text-slate-950'
                : 'bg-slate-950/65 border-white/20 text-emerald-100'
          }`}
        >
          {isGameOver
            ? `🏆 ${winnerPlayer?.name ?? 'Người thắng'} thắng Ván #${state.roundNumber}!`
            : state.phase === 'ball_in_hand'
              ? `📍 Đặt Bi Trắng tự do · ${currentPlayer?.name}`
              : isMyTurn
                ? `🎯 Lượt ${currentPlayer?.name} · Kéo ngắm hoặc bấm Đánh Bi`
                : `⏳ Chờ ${currentPlayer?.name} đánh bi...`}
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => {
              setShowChat((v) => !v);
              setUnreadChat(0);
            }}
            title="Trò chuyện bàn Bi-a"
            aria-label="Mở trò chuyện bàn Bi-a"
            aria-expanded={showChat}
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 text-rose-300" />
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-[9px] font-black flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật chơi Bi-a 8 Bi"
            aria-label="Luật chơi Bi-a 8 Bi"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-200" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 hidden sm:flex items-center justify-center transition cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-white/50" />}
          </button>
        </>
      }
    >
      <div className="flex-1 min-h-0 flex flex-row gap-2 [@media(min-height:520px)]:gap-3 px-2 py-1.5 [@media(min-height:520px)]:p-3 overflow-hidden">
        {/* LEFT/CENTER: HiDPI Interactive Pool Table */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="flex-1 min-w-0 h-full flex items-center justify-center relative overflow-hidden"
        >
          <div className="w-full max-w-full max-h-full aspect-[2/1] flex items-center justify-center relative">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => setHoverPlacement(null)}
              aria-label="Bàn Bi-a 8 Bi tương tác"
              className={`w-full h-full rounded-2xl shadow-[0_14px_40px_rgba(0,0,0,0.6)] touch-none ${
                isMyTurn && !isReplaying ? 'cursor-crosshair' : 'cursor-default'
              }`}
            />
          </div>

          {/* Floating Reactions */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.leftPct}%` }}
                className="absolute bottom-6 flex flex-col items-center animate-bounce"
              >
                <span className="text-3xl drop-shadow-lg">{r.emoji}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-slate-950/75 text-[9px] font-bold text-white">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>

          {/* Terminal Winner Overlay (centered over table, clear of bottom-right Dare Wheel!) */}
          {isGameOver && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Kết quả ván Bi-a 8 Bi"
              className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3"
            >
              <div className="bg-slate-900/95 rounded-2xl p-4 [@media(min-height:520px)]:p-5 max-w-xs w-full text-center border border-emerald-300/55 shadow-2xl space-y-2.5 animate-pop-in">
                <div className="text-3xl leading-none">🎱🏆</div>
                <div className="text-base [@media(min-height:520px)]:text-lg font-black text-amber-200">
                  {winnerPlayer ? `${winnerPlayer.name} chiến thắng!` : 'Kết thúc ván Bi-a!'}
                </div>
                <p className="text-xs text-white/85 font-semibold leading-snug">
                  {state.winReason ?? state.lastEvent}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    aria-label="Chơi ván Bi-a mới"
                    onClick={() => void dispatchAction({ type: 'next_round', playerId: actingPlayerId })}
                    className="arcade-btn-3d px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Ván mới
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label="Đặt lại tỉ số ván Bi-a"
                    onClick={() => void dispatchAction({ type: 'reset_game', playerId: actingPlayerId })}
                    className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Đặt lại
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT HUD RAIL: Players + Group Balls + Power Control */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Thao Tác"
          className={`w-[195px] sm:w-[225px] [@media(min-height:520px)]:w-[260px] shrink-0 h-full flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2 min-h-0 ${
            isGameOver ? 'pb-11' : ''
          }`}
        >
          {/* Player Cards with Remaining Balls */}
          {state.players.map((p) => {
            const avatar = getAvatarById(p.avatarId);
            const active = !isGameOver && currentPlayer?.id === p.id;
            const myBallSet =
              p.group === 'solid' ? solidBalls : p.group === 'stripe' ? stripeBalls : [];
            return (
              <div
                key={p.id}
                className={`rounded-xl px-2.5 py-1.5 border transition ${
                  active
                    ? 'bg-emerald-500/25 border-amber-300/80 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
                    : 'bg-slate-950/50 border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base leading-none shrink-0">{avatar.emoji}</span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold truncate">{p.name}</div>
                      <div className="text-[9px] font-bold text-amber-200/90">
                        {p.group === 'solid'
                          ? '● Bi Trơn (1–7)'
                          : p.group === 'stripe'
                            ? '◐ Bi Sọc (9–15)'
                            : 'Bàn mở'}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-white/10 text-xs font-black text-amber-200 shrink-0">
                    {state.scores[p.id] ?? 0}
                  </span>
                </div>
                {myBallSet.length > 0 && (
                  <div className="mt-1 flex items-center gap-1">
                    {myBallSet.map((ball) => (
                      <span
                        key={ball.id}
                        style={{
                          backgroundColor: ball.pocketed ? 'transparent' : BALL_COLORS[ball.id],
                        }}
                        className={`w-3.5 h-3.5 rounded-full text-[8px] font-black flex items-center justify-center border ${
                          ball.pocketed
                            ? 'border-white/20 text-white/30 line-through'
                            : 'border-white/75 text-slate-950 shadow-xs'
                        }`}
                      >
                        {ball.id}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Power & Shoot Controls */}
          <div className="rounded-xl bg-slate-950/55 border border-white/15 p-2 flex flex-col gap-1.5">
            {state.phase === 'ball_in_hand' && isMyTurn ? (
              <>
                <div className="text-[10px] font-bold text-amber-200 leading-snug">
                  Chạm lên mặt bàn để đặt Bi Trắng hoặc bấm đặt nhanh:
                </div>
                <button
                  type="button"
                  disabled={busy}
                  aria-label="Đặt Bi Trắng nhanh vào vị trí an toàn"
                  onClick={() => {
                    const safe = findSafeCuePlacement(state.balls);
                    void dispatchAction({
                      type: 'place_cue',
                      playerId: actingPlayerId,
                      x: Math.round(safe.x),
                      y: Math.round(safe.y),
                    });
                  }}
                  className="arcade-btn-3d w-full py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs cursor-pointer"
                >
                  📍 Đặt Bi Trắng Nhanh
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between text-[10px] font-black text-emerald-200">
                  <span className="inline-flex items-center gap-1">
                    <Crosshair className="w-3 h-3" />
                    Lực đánh
                  </span>
                  <span className="text-amber-200">{Math.round(power * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={Math.round(power * 100)}
                  onChange={(e) => setPower(Number(e.target.value) / 100)}
                  aria-label="Thanh chỉnh lực đánh bi"
                  className="w-full accent-amber-400 cursor-pointer h-1.5"
                />
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { label: 'Nhẹ', v: 0.35 },
                    { label: 'Vừa', v: 0.65 },
                    { label: 'Mạnh', v: 0.95 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPower(preset.v)}
                      aria-label={`Chọn lực đánh ${preset.label} (${Math.round(preset.v * 100)}%)`}
                      aria-pressed={Math.abs(power - preset.v) < 0.08}
                      className={`py-0.5 rounded-lg text-[10px] font-extrabold border transition cursor-pointer ${
                        Math.abs(power - preset.v) < 0.08
                          ? 'bg-amber-400/30 border-amber-300 text-amber-100'
                          : 'bg-white/10 border-white/15 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!isMyTurn || busy || isReplaying || state.phase !== 'aiming'}
                  aria-label={`Đánh bi với lực ${Math.round(power * 100)}%`}
                  onClick={() =>
                    void dispatchAction({
                      type: 'shoot',
                      playerId: actingPlayerId,
                      angleRad: aimAngle,
                      power,
                    })
                  }
                  className="arcade-btn-3d w-full py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 disabled:opacity-45 text-slate-950 font-black text-xs cursor-pointer"
                >
                  🎱 Đánh Bi! ({Math.round(power * 100)}%)
                </button>
              </>
            )}
          </div>

          {/* Last Event Feed */}
          <div className="flex-1 min-h-0 rounded-xl bg-slate-950/45 border border-white/15 px-2 py-1.5 text-[10px] text-white/85 font-semibold leading-snug overflow-hidden line-clamp-3">
            {actionError ?? state.lastEvent}
          </div>

          {/* Quick Reactions */}
          <div className="flex items-center justify-between gap-1 px-1.5 py-1 rounded-xl bg-slate-950/45 border border-white/10">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                aria-label={`Thả cảm xúc ${emoji}`}
                className="flex-1 h-6 rounded-lg hover:bg-white/15 text-sm leading-none flex items-center justify-center transition active:scale-90 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </aside>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Trò chuyện bàn Bi-a"
          className="absolute top-9 right-0 bottom-0 w-72 max-w-[85vw] z-40 bg-slate-950/95 border-l border-white/15 flex flex-col p-3 gap-2 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-amber-200">💬 Trò chuyện bàn Bi-a</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              aria-label="Đóng trò chuyện"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {REACTION_EMOJIS.slice(0, 8).map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                aria-label={`Thả cảm xúc ${emoji}`}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-sm cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
            {snapshot.chat.length === 0 ? (
              <div className="text-[11px] text-white/50 text-center py-4">
                Chưa có tin nhắn nào.
              </div>
            ) : (
              snapshot.chat.map((msg) => (
                <div key={msg.id} className="rounded-lg bg-white/10 px-2 py-1 text-[11px]">
                  <span className="font-black text-amber-200">{msg.senderName}: </span>
                  <span className="text-white/90">{msg.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendChatSubmit} className="flex gap-1.5">
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn tin..."
              aria-label="Nhập tin nhắn trò chuyện"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
              className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Bi-a 8 Bi Mini"
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="bg-slate-900/95 rounded-2xl max-w-md w-full p-4 border border-emerald-300/40 shadow-2xl space-y-2.5 text-xs text-white/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-200">🎱 Luật Bi-a 8 Bi Mini</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi"
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
              <li><b>Điều khiển siêu dễ</b>: Kéo trực tiếp trên bàn để căn đường ngắm & lực đánh rồi thả tay, HOẶC chạm ngắm rồi chỉnh thanh lực và bấm <b>🎱 Đánh Bi!</b></li>
              <li><b>Chia nhóm Bi</b>: Khi đánh vào lỗ hợp lệ bi đầu tiên, bạn nhận nhóm <b>Bi Trơn (1–7)</b> hoặc <b>Bi Sọc (9–15)</b>.</li>
              <li>Đưa hết nhóm bi của mình vào lỗ rồi đánh <b>Bi số 8</b> vào lỗ để thắng!</li>
              <li><b>Phạm lỗi</b>: Bi Trắng rơi lỗ hoặc đánh hụt nhóm bi sẽ trao quyền <b>Đặt Bi Tự Do (Ball in Hand)</b> cho đối thủ. Rơi Bi 8 sớm sẽ thua ngay!</li>
            </ul>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
