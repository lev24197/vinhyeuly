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
  STACK_ARENA_H,
  STACK_ARENA_W,
  STACK_BASE_WIDTH,
  STACK_BASE_Y,
  STACK_BLOCK_HEIGHT,
  computeStackTowerBotDrop,
  createStackTowerArena,
  dropStackTowerBlock,
  getStackFloorWorldY,
  getStackTowerPlayer,
  stepStackTowerArena,
  type StackTowerAction,
  type StackTowerArena,
  type StackTowerBotDifficulty,
  type StackTowerState,
} from '../../../../../packages/shared/src/games/stacktower/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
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
import { soundManager, triggerHaptic } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface StackTowerGameProps {
  snapshot: RoomSnapshot;
  state: StackTowerState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: StackTowerAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const BOT_DIFF_OPTIONS: readonly { id: StackTowerBotDifficulty; label: string }[] = [
  { id: 'easy', label: 'Dễ' },
  { id: 'normal', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
] as const;

/**
 * Cached offscreen dusk-to-starry-sky gradient backdrop (flat 2D fills, zero per-frame rebuilds).
 */
function buildStaticSkyCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = Math.max(1, width);
  off.height = Math.max(1, height);
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  // Deep twilight-to-cosmic sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#09071a');
  grad.addColorStop(0.42, '#171138');
  grad.addColorStop(0.78, '#2b184a');
  grad.addColorStop(1, '#43204f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle deterministic starfield
  let seed = 13379;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  for (let i = 0; i < 64; i += 1) {
    const sx = rand() * width;
    const sy = rand() * height * 0.78;
    const r = 0.7 + rand() * 1.6;
    const alpha = 0.25 + rand() * 0.65;
    ctx.fillStyle = i % 5 === 0 ? `rgba(253,224,71,${alpha})` : `rgba(241,245,249,${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft glowing crescent moon (flat layered circles)
  const mx = width * 0.84;
  const my = height * 0.16;
  const mr = Math.max(14, Math.min(26, width * 0.04));
  ctx.fillStyle = 'rgba(253, 224, 71, 0.12)';
  ctx.beginPath();
  ctx.arc(mx, my, mr * 1.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#151033';
  ctx.beginPath();
  ctx.arc(mx + mr * 0.38, my - mr * 0.18, mr * 0.86, 0, Math.PI * 2);
  ctx.fill();

  // Distant pastel twilight city skyline silhouettes along the bottom
  ctx.fillStyle = 'rgba(15, 10, 34, 0.55)';
  const bCount = 12;
  const bw = width / bCount;
  for (let i = 0; i < bCount; i += 1) {
    const bh = height * (0.09 + (i % 3) * 0.035 + ((i * 7) % 4) * 0.015);
    ctx.fillRect(i * bw, height - bh, bw + 1, bh);
  }

  return off;
}

/**
 * Draws a crisp pastel-to-neon slab with isometric top-face bevel (pure fillRect + polygons).
 */
function drawBeveledSlab(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  hue: number,
  wasPerfect: boolean,
  isActive = false,
): void {
  const bevel = 7;

  // Isometric top-face trapezoid (brighter highlight)
  ctx.fillStyle = `hsl(${hue}, 88%, ${isActive ? 74 : 68}%)`;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + bevel, y - bevel);
  ctx.lineTo(x + w + bevel, y - bevel);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();

  // Isometric right-side face (deeper shadow)
  ctx.fillStyle = `hsl(${hue}, 78%, 36%)`;
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w + bevel, y - bevel);
  ctx.lineTo(x + w + bevel, y + h - bevel);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  // Main front face
  ctx.fillStyle = `hsl(${hue}, 82%, ${isActive ? 58 : 52}%)`;
  ctx.fillRect(x, y, w, h);

  // Subtle top specular highlight strip
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(x, y, w, 3);

  // Golden sheen border on Perfect slabs
  if (wasPerfect) {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x + 0.8, y + 0.8, Math.max(0, w - 1.6), Math.max(0, h - 1.6));
  }
}

export function StackTowerGame({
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
}: StackTowerGameProps) {
  const [busy, setBusy] = useState(false);
  const [botDifficulty, setBotDifficulty] = useState<StackTowerBotDifficulty>('normal');
  const [hudStats, setHudStats] = useState({
    score: 0,
    floors: 0,
    streak: 0,
    maxStreak: 0,
    widthPct: 100,
    finished: false,
    rivalScore: 0,
    rivalFloors: 0,
    rivalFinished: false,
  });
  const [calloutRibbon, setCalloutRibbon] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [readChatCount, setReadChatCount] = useState(snapshot.chat.length);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; playerName: string; leftPct: number }>
  >([]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const skyCacheRef = useRef<{ canvas: HTMLCanvasElement; w: number; h: number } | null>(null);

  const arenaRef = useRef<StackTowerArena>(createStackTowerArena(332));
  const botArenaRef = useRef<StackTowerArena>(createStackTowerArena(195));
  const botCooldownRef = useRef<number>(0);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const submittedFinishRef = useRef<boolean>(false);
  const lastReportedFloorsRef = useRef<number>(0);
  const lastReportedBotFloorsRef = useRef<number>(0);
  const matchEpochRef = useRef<number>(0);

  const ribbonTimerRef = useRef<number | null>(null);
  const celebratedMatchRef = useRef<string | null>(null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());

  const isHost = snapshot.hostId === myPlayerId;
  const myPlayer = getStackTowerPlayer(state, myPlayerId) ?? state.players[0];
  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id),
    [myPlayer?.id, state.players],
  );
  const hasRivalBot = Boolean(rivalPlayer?.isBot);
  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayer?.id;
  const unreadChatCount = showChat ? 0 : Math.max(0, snapshot.chat.length - readChatCount);

  const statePhaseRef = useRef(state.phase);
  statePhaseRef.current = state.phase;
  const botDiffRef = useRef(botDifficulty);
  botDiffRef.current = botDifficulty;
  const hasRivalBotRef = useRef(hasRivalBot);
  hasRivalBotRef.current = hasRivalBot;
  const myPlayerIdRef = useRef(myPlayer?.id ?? myPlayerId);
  myPlayerIdRef.current = myPlayer?.id ?? myPlayerId;
  const rivalPlayerIdRef = useRef(rivalPlayer?.id ?? null);
  rivalPlayerIdRef.current = rivalPlayer?.id ?? null;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const showRibbon = useCallback((text: string) => {
    setCalloutRibbon(text);
    if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);
  }, []);

  // Reset local 60fps arenas whenever a fresh match starts (e.g. REMATCH)
  useEffect(() => {
    const allZero = state.players.every((p) => p.score === 0 && p.floors === 0 && !p.finished);
    if (state.phase === 'playing' && allZero) {
      matchEpochRef.current += 1;
      arenaRef.current = createStackTowerArena(332);
      botArenaRef.current = createStackTowerArena(195);
      botCooldownRef.current = 0.55;
      popupsRef.current = [];
      submittedFinishRef.current = false;
      lastReportedFloorsRef.current = 0;
      lastReportedBotFloorsRef.current = 0;
      setHudStats({
        score: 0,
        floors: 0,
        streak: 0,
        maxStreak: 0,
        widthPct: 100,
        finished: false,
        rivalScore: 0,
        rivalFloors: 0,
        rivalFinished: false,
      });
    }
  }, [state.phase, state.players]);

  // Fullscreen & timer cleanup
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (ribbonTimerRef.current !== null) window.clearTimeout(ribbonTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (showChat) setReadChatCount(snapshot.chat.length);
  }, [showChat, snapshot.chat.length]);

  // Floating reactions
  useEffect(() => {
    const incoming: ReactionEvent[] = (snapshot.recentReactions ?? []).filter(
      (r) => !seenReactionIdsRef.current.has(r.id),
    );
    if (incoming.length === 0) return;
    soundManager.playReaction();
    for (const r of incoming) {
      seenReactionIdsRef.current.add(r.id);
      setFloatingReactions((prev) => [
        ...prev.slice(-5),
        {
          id: r.id,
          emoji: r.emoji,
          playerName: r.senderName,
          leftPct: 16 + Math.floor(Math.random() * 66),
        },
      ]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((x) => x.id !== r.id));
      }, 2200);
    }
  }, [snapshot.recentReactions]);

  // Match celebration confetti on game_over
  useEffect(() => {
    if (state.phase !== 'game_over' || !state.winnerId) {
      celebratedMatchRef.current = null;
      return;
    }
    const key = `${state.winnerId}_${state.updatedAt}`;
    if (celebratedMatchRef.current === key) return;
    celebratedMatchRef.current = key;

    if (state.winnerId === myPlayer?.id) {
      soundManager.playWin();
      triggerHaptic('success');
      void confetti({
        particleCount: 85,
        spread: 85,
        origin: { y: 0.56 },
        disableForReducedMotion: true,
      });
    } else {
      soundManager.playAlert();
    }
  }, [myPlayer?.id, state.phase, state.updatedAt, state.winnerId]);

  // Drop handler (canvas tap, button click, or Space/Enter key)
  const handleDrop = useCallback(() => {
    if (statePhaseRef.current !== 'playing') return;
    const cur = arenaRef.current;
    if (cur.finished) return;

    const { arena: nextArena, result } = dropStackTowerBlock(cur);
    arenaRef.current = nextArena;

    const top = nextArena.blocks[nextArena.blocks.length - 1];
    const topScreenY = getStackFloorWorldY(nextArena.floors) + nextArena.cameraY;

    if (result.outcome === 'perfect') {
      if (result.recoveredWidth) {
        soundManager.playBigHit();
        triggerHaptic('success');
        showRibbon(`⚡ HOÀN HẢO ×${result.perfectStreak}! MỞ RỘNG KHỐI!`);
        popupsRef.current.push({
          x: top.x + top.width / 2,
          y: topScreenY - 12,
          text: `+${result.scoreDelta} ⚡ MỞ RỘNG!`,
          color: '#fde047',
          life: 1,
        });
      } else {
        soundManager.playCorrect();
        triggerHaptic('medium');
        showRibbon(
          result.perfectStreak >= 2
            ? `✨ HOÀN HẢO ×${result.perfectStreak}!`
            : '✨ HOÀN HẢO!',
        );
        popupsRef.current.push({
          x: top.x + top.width / 2,
          y: topScreenY - 12,
          text: `+${result.scoreDelta} ✨`,
          color: '#fef08a',
          life: 1,
        });
      }
    } else if (result.outcome === 'partial') {
      soundManager.playStone();
      triggerHaptic('light');
      popupsRef.current.push({
        x: top.x + top.width / 2,
        y: topScreenY - 10,
        text: `+${result.scoreDelta}`,
        color: '#e2e8f0',
        life: 0.9,
      });
    } else {
      soundManager.playAlert();
      triggerHaptic('medium');
      showRibbon('💥 HỤT RỒI!');
    }

    const botA = botArenaRef.current;
    setHudStats({
      score: nextArena.score,
      floors: nextArena.floors,
      streak: nextArena.perfectStreak,
      maxStreak: nextArena.maxStreak,
      widthPct: Math.round((top.width / STACK_BASE_WIDTH) * 100),
      finished: nextArena.finished,
      rivalScore: hasRivalBotRef.current ? botA.score : rivalPlayer?.score ?? 0,
      rivalFloors: hasRivalBotRef.current ? botA.floors : rivalPlayer?.floors ?? 0,
      rivalFinished: hasRivalBotRef.current ? botA.finished : Boolean(rivalPlayer?.finished),
    });

    // Report progress or finish run to room state
    if (nextArena.finished && !submittedFinishRef.current) {
      submittedFinishRef.current = true;
      const runEpoch = matchEpochRef.current;
      void (async () => {
        if (hasRivalBotRef.current && rivalPlayerIdRef.current && botArenaRef.current.score > 0) {
          await onActionRef.current({
            type: 'REPORT_SCORE',
            playerId: rivalPlayerIdRef.current,
            score: botArenaRef.current.score,
            floors: botArenaRef.current.floors,
            bestStreak: botArenaRef.current.maxStreak,
            perfectCount: botArenaRef.current.perfectCount,
          });
        }
        if (runEpoch !== matchEpochRef.current) return;
        await onActionRef.current({
          type: 'FINISH_RUN',
          playerId: myPlayerIdRef.current,
          score: nextArena.score,
          floors: nextArena.floors,
          bestStreak: nextArena.maxStreak,
          perfectCount: nextArena.perfectCount,
        });
      })();
    } else if (nextArena.floors - lastReportedFloorsRef.current >= 2) {
      lastReportedFloorsRef.current = nextArena.floors;
      void onActionRef.current({
        type: 'REPORT_SCORE',
        playerId: myPlayerIdRef.current,
        score: nextArena.score,
        floors: nextArena.floors,
        bestStreak: nextArena.maxStreak,
        perfectCount: nextArena.perfectCount,
      });
    }
  }, [rivalPlayer?.finished, rivalPlayer?.floors, rivalPlayer?.score, showRibbon]);

  // Keyboard shortcuts: Space / Enter / ArrowDown drops slab
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || showRules || showChat) return;
      if (e.code === 'Space' || e.key === 'Enter' || e.key === 'ArrowDown') {
        if (statePhaseRef.current === 'playing' && !arenaRef.current.finished) {
          e.preventDefault();
          handleDrop();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDrop, showChat, showRules]);

  // 60fps iOS Canvas 2D Main Loop (ResizeObserver DPR cap + opaque alpha:false)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let cssW = 420;
    let cssH = 320;
    let dpr = 1;

    const syncCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      cssW = Math.max(120, Math.floor(rect.width));
      cssH = Math.max(120, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, getCanvas2DMaxDpr());
      const bw = Math.max(1, Math.round(cssW * dpr));
      const bh = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      if (
        !skyCacheRef.current ||
        skyCacheRef.current.w !== bw ||
        skyCacheRef.current.h !== bh
      ) {
        skyCacheRef.current = {
          canvas: buildStaticSkyCanvas(bw, bh),
          w: bw,
          h: bh,
        };
      }
    };

    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();
    let hudSyncAccum = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      // 1. Step human physics arena
      arenaRef.current = stepStackTowerArena(arenaRef.current, dt);

      // 2. Step parallel Rival Bot arena (live competition while playing vs Bot!)
      if (statePhaseRef.current === 'playing' && hasRivalBotRef.current) {
        botArenaRef.current = stepStackTowerArena(botArenaRef.current, dt);
        if (!botArenaRef.current.finished && botArenaRef.current.floors < 35) {
          botCooldownRef.current = Math.max(0, botCooldownRef.current - dt);
          if (
            botCooldownRef.current <= 0 &&
            computeStackTowerBotDrop(botArenaRef.current, botDiffRef.current)
          ) {
            const dropRes = dropStackTowerBlock(botArenaRef.current);
            botArenaRef.current = dropRes.arena;
            botCooldownRef.current = 0.42;

            if (
              rivalPlayerIdRef.current &&
              botArenaRef.current.floors - lastReportedBotFloorsRef.current >= 2
            ) {
              lastReportedBotFloorsRef.current = botArenaRef.current.floors;
              void onActionRef.current({
                type: 'REPORT_SCORE',
                playerId: rivalPlayerIdRef.current,
                score: botArenaRef.current.score,
                floors: botArenaRef.current.floors,
                bestStreak: botArenaRef.current.maxStreak,
                perfectCount: botArenaRef.current.perfectCount,
              });
            }
          }
        }
      }

      // 3. Step floating popups
      const nextPopups: FloatingPopup[] = [];
      for (const p of popupsRef.current) {
        p.y -= 36 * dt;
        p.life -= dt * 1.15;
        if (p.life > 0) nextPopups.push(p);
      }
      popupsRef.current = nextPopups;

      // Periodically sync Rival Bot HUD counter without spamming React renders
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.25 && hasRivalBotRef.current) {
        hudSyncAccum = 0;
        const botA = botArenaRef.current;
        setHudStats((prev) =>
          prev.rivalFloors === botA.floors &&
          prev.rivalScore === botA.score &&
          prev.rivalFinished === botA.finished
            ? prev
            : {
                ...prev,
                rivalScore: botA.score,
                rivalFloors: botA.floors,
                rivalFinished: botA.finished,
              },
        );
      }

      // 4. Draw cached twilight sky backdrop
      const sky = skyCacheRef.current;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (sky) {
        ctx.drawImage(sky.canvas, 0, 0);
      } else {
        ctx.fillStyle = '#120b24';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Fit logical 540x420 arena cleanly centered inside backing buffer
      const scale = Math.min(canvas.width / STACK_ARENA_W, canvas.height / STACK_ARENA_H);
      const offsetX = (canvas.width - STACK_ARENA_W * scale) / 2;
      const offsetY = (canvas.height - STACK_ARENA_H * scale) / 2;
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

      const arena = arenaRef.current;
      const camY = arena.cameraY;

      // 5. Subtle altitude milestone lines (every 5 floors)
      const minVisFloor = Math.max(5, Math.floor((camY - 60) / STACK_BLOCK_HEIGHT / 5) * 5);
      ctx.font = '700 11px system-ui, sans-serif';
      for (let f = minVisFloor; f <= arena.floors + 10; f += 5) {
        const fy = getStackFloorWorldY(f) + camY;
        if (fy < 12 || fy > STACK_ARENA_H - 12) continue;
        ctx.strokeStyle = 'rgba(255,255,255,0.09)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(16, fy);
        ctx.lineTo(STACK_ARENA_W - 16, fy);
        ctx.stroke();
        ctx.fillStyle = 'rgba(226,232,240,0.45)';
        ctx.fillText(`Tầng ${f}`, 18, fy - 4);
      }

      // 6. Live Rival Floor Benchmark line in sky
      const rivalFloors = hasRivalBotRef.current
        ? botArenaRef.current.floors
        : rivalPlayer?.floors ?? 0;
      if (rivalFloors > 0) {
        const ry = getStackFloorWorldY(rivalFloors) + camY;
        if (ry >= 18 && ry <= STACK_ARENA_H - 16) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(20, ry);
          ctx.lineTo(STACK_ARENA_W - 20, ry);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText(`Đối thủ: Tầng ${rivalFloors}`, STACK_ARENA_W - 118, ry - 4);
        }
      }

      // 7. Stacked tower foundation + rainbow slabs (bottom to top)
      for (const block of arena.blocks) {
        const sy = getStackFloorWorldY(block.floor) + camY;
        if (sy > STACK_ARENA_H + 40 || sy < -50) continue;
        const h = block.floor === 0 ? 48 : STACK_BLOCK_HEIGHT;
        drawBeveledSlab(ctx, block.x, sy, block.width, h, block.hue, block.wasPerfect, false);
      }

      // 8. Golden expanding shockwave rings on Perfect combos
      for (const wave of arena.shockwaves) {
        const wy = getStackFloorWorldY(wave.floor) + camY + STACK_BLOCK_HEIGHT / 2;
        const expand = wave.progress * 44;
        const alpha = Math.max(0, 1 - wave.progress);
        ctx.strokeStyle = `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 3 * alpha + 1;
        ctx.strokeRect(
          wave.cx - wave.width / 2 - expand,
          wy - STACK_BLOCK_HEIGHT / 2 - expand * 0.32,
          wave.width + expand * 2,
          STACK_BLOCK_HEIGHT + expand * 0.64,
        );
      }

      // 9. Active gliding slab on top of tower
      if (!arena.finished) {
        const ay = getStackFloorWorldY(arena.active.floor) + camY;
        drawBeveledSlab(
          ctx,
          arena.active.x,
          ay,
          arena.active.width,
          STACK_BLOCK_HEIGHT,
          arena.active.hue,
          false,
          true,
        );

        // Subtle alignment guide tick at tower top center
        const top = arena.blocks[arena.blocks.length - 1];
        if (top) {
          const tcx = top.x + top.width / 2;
          ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
          ctx.fillRect(tcx - 1, ay + STACK_BLOCK_HEIGHT + 2, 2, 7);
        }
      }

      // 10. Falling sliced overhang debris shards
      for (const d of arena.debris) {
        const dy = d.y + camY;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, d.alpha));
        ctx.translate(d.x + d.width / 2, dy + d.height / 2);
        ctx.rotate(d.rot);
        ctx.fillStyle = `hsl(${d.hue}, 82%, 52%)`;
        ctx.fillRect(-d.width / 2, -d.height / 2, d.width, d.height);
        ctx.fillStyle = `hsl(${d.hue}, 88%, 68%)`;
        ctx.fillRect(-d.width / 2, -d.height / 2, d.width, 4);
        ctx.restore();
      }

      // 11. Floating score & Perfect popups
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const p of popupsRef.current) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'start';

      // 12. Big subtle floor counter watermark top-left of canvas
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '900 28px system-ui, sans-serif';
      ctx.fillText(`${arena.floors}`, 22, 40);
      ctx.fillStyle = 'rgba(253,224,71,0.85)';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText('TẦNG', 22, 54);

      if (arena.perfectStreak >= 2) {
        ctx.fillStyle = '#fde047';
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.fillText(`🔥 CHUỖI ×${arena.perfectStreak}`, 22, 74);
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [rivalPlayer?.floors]);

  const handleRematch = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    soundManager.playCorrect();
    try {
      await onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId });
    } finally {
      setBusy(false);
    }
  }, [busy, myPlayer?.id, myPlayerId, onAction]);

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const winnerPlayer = state.winnerId ? getStackTowerPlayer(state, state.winnerId) : null;
  const displayRivalFloors = hasRivalBot ? hudStats.rivalFloors : rivalPlayer?.floors ?? 0;
  const displayRivalScore = hasRivalBot ? hudStats.rivalScore : rivalPlayer?.score ?? 0;

  return (
    <GameChromeV3
      preset="neon_arena"
      celebrate={isWinner}
      leftSlot={
        <>
          <button
            type="button"
            onClick={onLeave}
            title="Về trang chính"
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
          </button>
          {isHost && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              title="Về sảnh chờ"
              className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sảnh</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-amber-200 truncate">
            <span>🏗️</span>
            <span className="hidden md:inline">Xếp Tháp Chọc Trời 60fps</span>
            <span className="hidden min-[440px]:inline md:hidden">Xếp Tháp</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-fuchsia-500/25 border border-fuchsia-300/45 text-fuchsia-100 shrink-0">
            Tầng {hudStats.floors} · {hudStats.score}đ
          </span>
          {hudStats.streak >= 2 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300 text-amber-100 shrink-0">
              ✨ ×{hudStats.streak}
            </span>
          )}
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            title="Chép link mời"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Luật Xếp Tháp Chọc Trời"
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat((v) => !v)}
            title="Trò chuyện"
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            <MessageCircleHeart className="w-3.5 h-3.5" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-[9px] font-black text-white flex items-center justify-center">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-rose-300" />
            )}
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </>
      }
    >
      <div className="h-full min-h-0 flex flex-col sm:flex-row items-stretch justify-center gap-2 p-1.5 sm:p-2 overflow-hidden relative">
        {/* Floating Reactions Layer */}
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              className="absolute bottom-16 animate-bounce text-center"
              style={{ left: `${r.leftPct}%` }}
            >
              <div className="text-2xl sm:text-3xl drop-shadow">{r.emoji}</div>
              <div className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-950/90 border border-white/15 text-white/90">
                {r.playerName}
              </div>
            </div>
          ))}
        </div>

        {/* SLOT 1: 60FPS CANVAS 2D TOWER STAGE */}
        <section
          data-ui-slot="board"
          ref={containerRef}
          onPointerDown={(e) => {
            if (e.button === 0 || e.pointerType !== 'mouse') {
              handleDrop();
            }
          }}
          className="relative flex-1 min-w-0 min-h-0 rounded-2xl border border-fuchsia-400/35 bg-[#09071a] overflow-hidden touch-none select-none cursor-pointer"
        >
          <canvas
            ref={canvasRef}
            className="block w-full h-full"
            aria-label="Sân chơi Xếp Tháp Chọc Trời 60fps"
          />

          {/* Subtle tap hint overlay on floor 0 */}
          {state.phase === 'playing' && hudStats.floors === 0 && !hudStats.finished && (
            <div className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-full bg-slate-950/85 border border-amber-300/50 text-[10.5px] font-black text-amber-200">
              Chạm màn hình hoặc Space để thả!
            </div>
          )}

          {/* 1.4s Zero-Blur Callout Ribbon */}
          {calloutRibbon && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-400 via-fuchsia-500 to-rose-500 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
              {calloutRibbon}
            </div>
          )}
        </section>

        {/* SLOT 2: LIVE COMPARISON, DROP CTA & CONTROLS */}
        <aside
          data-ui-slot="controls"
          className="w-full sm:w-[238px] md:w-[276px] shrink-0 sm:h-full rounded-2xl border border-fuchsia-400/25 bg-[#120b24]/95 p-2 sm:p-2.5 pb-2 [@media(min-height:520px)]:pb-11 flex flex-col justify-between gap-1.5 overflow-hidden"
        >
          {/* Live Floor & Score Race Comparison */}
          <div className="space-y-1.5 shrink-0">
            <div className="rounded-xl border border-rose-300/40 bg-rose-950/45 px-2.5 py-1 [@media(min-height:480px)]:py-1.5">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm">{getAvatarById(myPlayer?.avatarId ?? 'fox').emoji}</span>
                  <span className="text-[11px] font-black text-white truncate">
                    {myPlayer?.name ?? 'Bạn'}
                  </span>
                </div>
                <span className="text-xs font-black text-amber-200 shrink-0">
                  {hudStats.score}đ
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-rose-100/90">
                <span>Tầng {hudStats.floors}</span>
                <span>Bề rộng {hudStats.widthPct}%</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-400 to-amber-300 transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(6, hudStats.floors * 4))}%` }}
                />
              </div>
            </div>

            {rivalPlayer && (
              <div className="rounded-xl border border-cyan-300/35 bg-sky-950/45 px-2.5 py-1 [@media(min-height:480px)]:py-1.5">
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm">{getAvatarById(rivalPlayer.avatarId).emoji}</span>
                    <span className="text-[11px] font-black text-white truncate">
                      {rivalPlayer.name}
                    </span>
                  </div>
                  <span className="text-xs font-black text-cyan-200 shrink-0">
                    {displayRivalScore}đ
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-cyan-100/90">
                  <span>Tầng {displayRivalFloors}</span>
                  <span>
                    {hudStats.rivalFinished || rivalPlayer.finished ? 'Đã xong' : 'Đang xếp...'}
                  </span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(6, displayRivalFloors * 4))}%` }}
                  />
                </div>
              </div>
            )}

            {/* Bot Difficulty Selector (when vs Bot) */}
            {hasRivalBot && (
              <div className="flex items-center justify-between gap-1 rounded-xl bg-slate-950/80 border border-white/10 p-1">
                <span className="text-[10px] font-bold text-slate-300 px-1 shrink-0">Bot:</span>
                <div className="flex items-center gap-1 flex-1">
                  {BOT_DIFF_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBotDifficulty(opt.id)}
                      className={`flex-1 py-0.5 rounded-lg text-[10px] font-extrabold transition cursor-pointer ${
                        botDifficulty === opt.id
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Primary Drop Action + Compact Tools & Reactions */}
          <div className="space-y-1.5 shrink-0">
            <button
              type="button"
              disabled={state.phase !== 'playing' || hudStats.finished}
              onPointerDown={(e) => {
                e.preventDefault();
                handleDrop();
              }}
              data-stack-drop="true"
              className="w-full h-11 sm:h-12 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 hover:brightness-110 disabled:opacity-45 text-white font-black text-sm shadow-[0_6px_20px_rgba(244,63,94,0.45)] inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer"
            >
              <span>🏗️ THẢ KHỐI</span>
              <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-black/25 font-mono">
                Space
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="flex-1 h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                <span>Chat</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRematch()}
                className="flex-1 h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Chơi lại</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-1">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="flex-1 h-7 rounded-lg bg-white/8 hover:bg-white/20 border border-white/10 text-sm flex items-center justify-center cursor-pointer transition active:scale-90"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* GAME OVER MODAL (pb-16 so Dare Wheel never overlaps on 844x390) */}
        {isGameOver && (
          <div className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-3 pb-16">
            <div className="w-full max-w-md rounded-3xl border border-amber-300/60 bg-gradient-to-b from-[#20113d] to-[#0e081c] p-4 sm:p-5 text-center shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 mb-2">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white">
                {winnerPlayer ? `${winnerPlayer.name} Chọc Trời Vô Địch!` : 'Hoàn Tất Xếp Tháp!'}
              </h2>
              <p className="text-xs sm:text-sm text-fuchsia-200 mt-0.5">
                {state.statusText}
              </p>

              <div className="grid grid-cols-2 gap-2 my-3">
                {state.players.map((p) => {
                  const av = getAvatarById(p.avatarId);
                  const won = p.id === state.winnerId;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl p-2.5 border ${
                        won
                          ? 'bg-amber-500/20 border-amber-300/60'
                          : 'bg-white/5 border-white/15'
                      }`}
                    >
                      <div className="text-xl">{av.emoji}</div>
                      <div className="text-xs font-black text-white truncate">{p.name}</div>
                      <div className="text-base font-black text-amber-200">{p.score} điểm</div>
                      <div className="text-[10px] text-slate-300">
                        {p.floors} tầng · Chuỗi ×{p.bestStreak}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRematch()}
                  className="px-4 h-10 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Xếp tháp mới</span>
                </button>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => void onBackToLobby()}
                    className="px-3.5 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    Về sảnh
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* RULES MODAL */}
        {showRules && (
          <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-3">
            <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl border border-fuchsia-300/40 bg-[#140b29] p-4 sm:p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-base sm:text-lg font-black text-amber-200">
                  🏗️ Luật Xếp Tháp Chọc Trời 60fps
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-200 list-disc pl-4">
                <li>
                  Chạm màn hình, nhấn nút <strong className="text-amber-200">THẢ KHỐI</strong> hoặc phím{' '}
                  <strong className="text-white">Space</strong> khi khối màu trượt đúng tâm tầng dưới.
                </li>
                <li>
                  <strong className="text-amber-300">✨ HOÀN HẢO (±6px):</strong> giữ nguyên 100% bề rộng khối, cộng điểm Combo tăng dần! Đạt chuỗi{' '}
                  <strong className="text-emerald-300">×3 Hoàn Hảo liên tiếp</strong> sẽ được{' '}
                  <strong className="text-emerald-300">mở rộng lại +6px</strong> bề rộng khối!
                </li>
                <li>
                  Thả lệch sẽ bị <strong>cắt gọt phần thừa</strong> rơi xuống, khiến tầng tiếp theo hẹp hơn và trượt nhanh hơn. Thả trượt hoàn toàn sẽ kết thúc lượt!
                </li>
                <li>
                  Ai đạt <strong>điểm cao hơn</strong> (xét phụ số tầng &amp; chuỗi Hoàn Hảo) sẽ vô địch!
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#120b24] border-l border-white/15 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-amber-200">💬 Trò chuyện Xếp Tháp</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {snapshot.chat.length === 0 ? (
                <div className="text-center text-xs text-slate-400 mt-8">
                  Chưa có tin nhắn. Cổ vũ nhau xây tháp chọc trời nào!
                </div>
              ) : (
                snapshot.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-2.5 py-1.5 text-xs ${
                      msg.senderId === myPlayerId
                        ? 'bg-fuchsia-600/35 border border-fuchsia-300/35 ml-5'
                        : 'bg-white/10 border border-white/10 mr-5'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-amber-200">{msg.senderName}</div>
                    <div className="text-white break-words">{msg.text}</div>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => void handleSendChatSubmit(e)}
              className="p-2 border-t border-white/15 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhắn tin..."
                maxLength={140}
                className="flex-1 h-8 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-fuchsia-400"
              />
              <button
                type="submit"
                className="h-8 w-8 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white flex items-center justify-center cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </GameChromeV3>
  );
}
