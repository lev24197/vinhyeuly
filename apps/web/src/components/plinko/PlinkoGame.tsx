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
  PLINKO_ARENA_H,
  PLINKO_ARENA_W,
  PLINKO_BUCKET_COUNT,
  PLINKO_BUCKET_HEIGHT,
  PLINKO_BUCKET_LEFT,
  PLINKO_BUCKET_RIGHT,
  PLINKO_BUCKET_TOP_Y,
  PLINKO_BUCKET_WIDTH,
  PLINKO_DROP_MAX_X,
  PLINKO_DROP_MIN_X,
  PLINKO_DROP_Y,
  PLINKO_MARBLE_RADIUS,
  PLINKO_MULTIPLIERS,
  PLINKO_PEG_RADIUS,
  clampPlinkoDropX,
  computePlinkoBotDropX,
  createPlinkoBoardFrame,
  createPlinkoPegPyramid,
  dropPlinkoMarble,
  getPlinkoPlayer,
  stepPlinkoBoardFrame,
  type PlinkoAction,
  type PlinkoBoardFrame,
  type PlinkoBotDifficulty,
  type PlinkoState,
} from '../../../../../packages/shared/src/games/plinko/index';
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

export interface PlinkoGameProps {
  snapshot: RoomSnapshot;
  state: PlinkoState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: PlinkoAction) => Promise<{ ok: boolean; error?: string }>;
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

const BOT_DIFF_OPTIONS: readonly { id: PlinkoBotDifficulty; label: string }[] = [
  { id: 'easy', label: 'Dễ' },
  { id: 'normal', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
] as const;

const BUCKET_COLORS: readonly { base: string; lit: string; text: string }[] = [
  { base: '#be123c', lit: '#fde047', text: '#fef08a' }, // 10x
  { base: '#c2410c', lit: '#fb923c', text: '#ffedd5' }, // 5x
  { base: '#a21caf', lit: '#e879f9', text: '#fae8ff' }, // 2x
  { base: '#0369a1', lit: '#38bdf8', text: '#e0f2fe' }, // 1x
  { base: '#334155', lit: '#94a3b8', text: '#e2e8f0' }, // 0.5x
  { base: '#0369a1', lit: '#38bdf8', text: '#e0f2fe' }, // 1x
  { base: '#a21caf', lit: '#e879f9', text: '#fae8ff' }, // 2x
  { base: '#c2410c', lit: '#fb923c', text: '#ffedd5' }, // 5x
  { base: '#be123c', lit: '#fde047', text: '#fef08a' }, // 10x
] as const;

/**
 * Cached offscreen velvet-neon Plinko cabinet, side rails, top drop track, and static peg sockets.
 */
function buildStaticPlinkoCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = Math.max(1, width);
  off.height = Math.max(1, height);
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  // Deep velvet neon backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0a071b');
  bg.addColorStop(0.5, '#160d33');
  bg.addColorStop(1, '#230d38');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const scale = Math.min(width / PLINKO_ARENA_W, height / PLINKO_ARENA_H);
  const offsetX = (width - PLINKO_ARENA_W * scale) / 2;
  const offsetY = (height - PLINKO_ARENA_H * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

  // Subtle cabinet inner velvet panel
  const panelGrad = ctx.createRadialGradient(
    PLINKO_ARENA_W / 2,
    210,
    20,
    PLINKO_ARENA_W / 2,
    210,
    260,
  );
  panelGrad.addColorStop(0, 'rgba(139, 92, 246, 0.20)');
  panelGrad.addColorStop(1, 'rgba(15, 10, 34, 0.45)');
  ctx.fillStyle = panelGrad;
  ctx.fillRect(PLINKO_BUCKET_LEFT - 6, 14, PLINKO_BUCKET_RIGHT - PLINKO_BUCKET_LEFT + 12, PLINKO_BUCKET_TOP_Y + PLINKO_BUCKET_HEIGHT - 8);

  // Neon side cabinet rails
  ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
  ctx.fillRect(PLINKO_BUCKET_LEFT - 8, 16, 8, PLINKO_BUCKET_TOP_Y + PLINKO_BUCKET_HEIGHT - 12);
  ctx.fillRect(PLINKO_BUCKET_RIGHT, 16, 8, PLINKO_BUCKET_TOP_Y + PLINKO_BUCKET_HEIGHT - 12);
  ctx.fillStyle = '#fb7185';
  ctx.fillRect(PLINKO_BUCKET_LEFT - 4, 16, 3, PLINKO_BUCKET_TOP_Y + PLINKO_BUCKET_HEIGHT - 12);
  ctx.fillRect(PLINKO_BUCKET_RIGHT + 1, 16, 3, PLINKO_BUCKET_TOP_Y + PLINKO_BUCKET_HEIGHT - 12);

  // Top drop guide rail
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(PLINKO_DROP_MIN_X, PLINKO_DROP_Y - 2, PLINKO_DROP_MAX_X - PLINKO_DROP_MIN_X, 4);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(PLINKO_DROP_MIN_X, PLINKO_DROP_Y - 5, 3, 10);
  ctx.fillRect(PLINKO_DROP_MAX_X - 3, PLINKO_DROP_Y - 5, 3, 10);

  // Static peg sockets (75 triangular pyramid pins)
  const staticPegs = createPlinkoPegPyramid();
  for (const peg of staticPegs) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, PLINKO_PEG_RADIUS + 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, PLINKO_PEG_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bucket divider fins
  ctx.fillStyle = '#cbd5e1';
  for (let i = 0; i <= PLINKO_BUCKET_COUNT; i += 1) {
    const x = PLINKO_BUCKET_LEFT + i * PLINKO_BUCKET_WIDTH;
    ctx.fillRect(x - 1.5, PLINKO_BUCKET_TOP_Y - 4, 3, PLINKO_BUCKET_HEIGHT + 6);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return off;
}

export function PlinkoGame({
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
}: PlinkoGameProps) {
  const [busy, setBusy] = useState(false);
  const [botDifficulty, setBotDifficulty] = useState<PlinkoBotDifficulty>('normal');
  const [aimX, setAimX] = useState<number>(PLINKO_ARENA_W / 2);
  const [hudStats, setHudStats] = useState({
    score: 0,
    dropped: 0,
    landed: 0,
    jackpots: 0,
    bestMult: 0,
    finished: false,
    rivalScore: 0,
    rivalLanded: 0,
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
  const boardCacheRef = useRef<{ canvas: HTMLCanvasElement; w: number; h: number } | null>(null);

  const boardRef = useRef<PlinkoBoardFrame>(
    createPlinkoBoardFrame(state.settings.marblesPerPlayer),
  );
  const botBoardRef = useRef<PlinkoBoardFrame>(
    createPlinkoBoardFrame(state.settings.marblesPerPlayer),
  );
  const botDropTimerRef = useRef<number>(0.7);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const aimXRef = useRef(aimX);
  aimXRef.current = aimX;

  const submittedFinishRef = useRef<boolean>(false);
  const lastReportedLandedRef = useRef<number>(0);
  const lastBotLandedRef = useRef<number>(0);
  const matchEpochRef = useRef<number>(0);

  const ribbonTimerRef = useRef<number | null>(null);
  const celebratedMatchRef = useRef<string | null>(null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());

  const isHost = snapshot.hostId === myPlayerId;
  const myPlayer = getPlinkoPlayer(state, myPlayerId) ?? state.players[0];
  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id),
    [myPlayer?.id, state.players],
  );
  const hasRivalBot = Boolean(rivalPlayer?.isBot);
  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayer?.id;
  const unreadChatCount = showChat ? 0 : Math.max(0, snapshot.chat.length - readChatCount);
  const totalMarbles = state.settings.marblesPerPlayer;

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

  // Reset local 60fps boards cleanly on fresh match / REMATCH
  useEffect(() => {
    const allFresh = state.players.every((p) => p.droppedCount === 0 && !p.finished);
    if (state.phase === 'playing' && allFresh) {
      matchEpochRef.current += 1;
      boardRef.current = createPlinkoBoardFrame(totalMarbles);
      botBoardRef.current = createPlinkoBoardFrame(totalMarbles);
      botDropTimerRef.current = 0.7;
      popupsRef.current = [];
      submittedFinishRef.current = false;
      lastReportedLandedRef.current = 0;
      lastBotLandedRef.current = 0;
      setHudStats({
        score: 0,
        dropped: 0,
        landed: 0,
        jackpots: 0,
        bestMult: 0,
        finished: false,
        rivalScore: 0,
        rivalLanded: 0,
        rivalFinished: false,
      });
    }
  }, [state.phase, state.players, totalMarbles]);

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

  const handleDropAt = useCallback((xOverride?: number) => {
    if (statePhaseRef.current !== 'playing') return;
    const cur = boardRef.current;
    if (cur.finished || cur.droppedCount >= cur.totalMarbles) return;

    const dropX = clampPlinkoDropX(xOverride ?? aimXRef.current);
    boardRef.current = dropPlinkoMarble(cur, dropX);
    soundManager.playStone();
    triggerHaptic('light');

    const b = boardRef.current;
    setHudStats((prev) => ({
      ...prev,
      dropped: b.droppedCount,
    }));
  }, []);

  // Keyboard shortcuts: Space/Enter drops marble, Left/Right aims along top rail
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || showRules || showChat) return;
      if (e.code === 'Space' || e.key === 'Enter' || e.key === 'ArrowDown') {
        if (statePhaseRef.current === 'playing' && boardRef.current.droppedCount < boardRef.current.totalMarbles) {
          e.preventDefault();
          handleDropAt();
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        setAimX((x) => clampPlinkoDropX(x - 16));
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        setAimX((x) => clampPlinkoDropX(x + 16));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDropAt, showChat, showRules]);

  const clientToLogicalX = (clientX: number): number => {
    const canvas = canvasRef.current;
    if (!canvas) return PLINKO_ARENA_W / 2;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / PLINKO_ARENA_W, rect.height / PLINKO_ARENA_H);
    const offsetX = (rect.width - PLINKO_ARENA_W * scale) / 2;
    return clampPlinkoDropX((clientX - rect.left - offsetX) / scale);
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    setAimX(clientToLogicalX(e.clientX));
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const lx = clientToLogicalX(e.clientX);
    setAimX(lx);
    handleDropAt(lx);
  };

  // 60fps iOS Canvas 2D Loop (ResizeObserver DPR cap + opaque alpha:false)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const syncCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(120, Math.floor(rect.width));
      const cssH = Math.max(120, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, getCanvas2DMaxDpr());
      const bw = Math.max(1, Math.round(cssW * dpr));
      const bh = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      if (!boardCacheRef.current || boardCacheRef.current.w !== bw || boardCacheRef.current.h !== bh) {
        boardCacheRef.current = {
          canvas: buildStaticPlinkoCanvas(bw, bh),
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

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      // 1. Step human Plinko physics board
      boardRef.current = stepPlinkoBoardFrame(boardRef.current, dt);
      const curBoard = boardRef.current;

      // Handle landing celebrations & progress reporting
      if (curBoard.recentEvents.length > 0) {
        for (const ev of curBoard.recentEvents) {
          popupsRef.current.push({
            x: ev.x,
            y: PLINKO_BUCKET_TOP_Y - 10,
            text: ev.isJackpot ? `+${ev.points}đ 💎` : ev.isBigHit ? `+${ev.points}đ 🔥` : `+${ev.points}đ`,
            color: ev.isJackpot ? '#fde047' : ev.isBigHit ? '#fb923c' : '#e0f2fe',
            life: 1.0,
          });

          if (ev.isJackpot) {
            soundManager.playBigHit();
            triggerHaptic('success');
            showRibbon(`💎 JACKPOT 10×! +${ev.points}đ`);
            void confetti({
              particleCount: 45,
              spread: 65,
              origin: { y: 0.55 },
              disableForReducedMotion: true,
            });
          } else if (ev.isBigHit) {
            soundManager.playCorrect();
            triggerHaptic('medium');
            showRibbon(`🔥 5× SIÊU HÊN! +${ev.points}đ`);
          } else {
            soundManager.playCardDeal();
          }
        }

        const botB = botBoardRef.current;
        setHudStats({
          score: curBoard.score,
          dropped: curBoard.droppedCount,
          landed: curBoard.landedCount,
          jackpots: curBoard.jackpots,
          bestMult: curBoard.bestMultiplier,
          finished: curBoard.finished,
          rivalScore: hasRivalBotRef.current ? botB.score : rivalPlayer?.score ?? 0,
          rivalLanded: hasRivalBotRef.current ? botB.landedCount : rivalPlayer?.landedCount ?? 0,
          rivalFinished: hasRivalBotRef.current ? botB.finished : Boolean(rivalPlayer?.finished),
        });

        if (curBoard.landedCount > lastReportedLandedRef.current) {
          lastReportedLandedRef.current = curBoard.landedCount;
          if (!curBoard.finished) {
            void onActionRef.current({
              type: 'REPORT_DROP',
              playerId: myPlayerIdRef.current,
              score: curBoard.score,
              droppedCount: curBoard.droppedCount,
              landedCount: curBoard.landedCount,
              jackpots: curBoard.jackpots,
              bestMultiplier: curBoard.bestMultiplier,
            });
          }
        }
      }

      // Submit FINISH_MATCH cleanly once all 8 marbles settle
      if (curBoard.finished && !submittedFinishRef.current && statePhaseRef.current === 'playing') {
        submittedFinishRef.current = true;
        const runEpoch = matchEpochRef.current;
        void (async () => {
          if (hasRivalBotRef.current && rivalPlayerIdRef.current) {
            let bBoard = botBoardRef.current;
            let ticks = 0;
            while (!bBoard.finished && ticks < 480) {
              ticks += 1;
              if (bBoard.droppedCount < bBoard.totalMarbles && ticks % 5 === 1) {
                const dx = computePlinkoBotDropX(bBoard, botDiffRef.current);
                bBoard = dropPlinkoMarble(bBoard, dx);
              }
              bBoard = stepPlinkoBoardFrame(bBoard, 0.04);
            }
            botBoardRef.current = bBoard;
            await onActionRef.current({
              type: 'REPORT_DROP',
              playerId: rivalPlayerIdRef.current,
              score: bBoard.score,
              droppedCount: bBoard.droppedCount,
              landedCount: bBoard.landedCount,
              jackpots: bBoard.jackpots,
              bestMultiplier: bBoard.bestMultiplier,
            });
          }
          if (runEpoch !== matchEpochRef.current) return;
          await onActionRef.current({
            type: 'FINISH_MATCH',
            playerId: myPlayerIdRef.current,
            score: curBoard.score,
            landedCount: curBoard.landedCount,
            jackpots: curBoard.jackpots,
            bestMultiplier: curBoard.bestMultiplier,
          });
        })();
      }

      // 2. Step parallel Rival Bot board while human plays
      if (statePhaseRef.current === 'playing' && hasRivalBotRef.current) {
        let bBoard = botBoardRef.current;
        if (!bBoard.finished) {
          if (bBoard.droppedCount < bBoard.totalMarbles) {
            botDropTimerRef.current -= dt;
            if (botDropTimerRef.current <= 0) {
              const dx = computePlinkoBotDropX(bBoard, botDiffRef.current);
              bBoard = dropPlinkoMarble(bBoard, dx);
              botDropTimerRef.current = 1.05;
            }
          }
          bBoard = stepPlinkoBoardFrame(bBoard, dt);
          botBoardRef.current = bBoard;
          if (bBoard.landedCount > lastBotLandedRef.current) {
            lastBotLandedRef.current = bBoard.landedCount;
            setHudStats((prev) => ({
              ...prev,
              rivalScore: bBoard.score,
              rivalLanded: bBoard.landedCount,
              rivalFinished: bBoard.finished,
            }));
          }
        }
      }

      // 3. Step floating popups
      const nextPopups: FloatingPopup[] = [];
      for (const p of popupsRef.current) {
        p.y -= 34 * dt;
        p.life -= dt * 1.1;
        if (p.life > 0) nextPopups.push(p);
      }
      popupsRef.current = nextPopups;

      // 4. Draw cached neon velvet Plinko cabinet
      const cached = boardCacheRef.current;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (cached) {
        ctx.drawImage(cached.canvas, 0, 0);
      } else {
        ctx.fillStyle = '#0a071b';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      const scale = Math.min(canvas.width / PLINKO_ARENA_W, canvas.height / PLINKO_ARENA_H);
      const offsetX = (canvas.width - PLINKO_ARENA_W * scale) / 2;
      const offsetY = (canvas.height - PLINKO_ARENA_H * scale) / 2;
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

      // 5. Draw 9 pulsing Multiplier Buckets
      ctx.textAlign = 'center';
      for (let i = 0; i < PLINKO_BUCKET_COUNT; i += 1) {
        const bx = PLINKO_BUCKET_LEFT + i * PLINKO_BUCKET_WIDTH + 2;
        const bw = PLINKO_BUCKET_WIDTH - 4;
        const glow = curBoard.bucketGlows[i];
        const pal = BUCKET_COLORS[i];
        const yOff = glow > 0 ? Math.sin(glow * Math.PI) * 3 : 0;

        ctx.fillStyle = glow > 0.25 ? pal.lit : pal.base;
        ctx.fillRect(bx, PLINKO_BUCKET_TOP_Y + yOff, bw, PLINKO_BUCKET_HEIGHT - 2);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(bx, PLINKO_BUCKET_TOP_Y + yOff, bw, 4);

        const mult = PLINKO_MULTIPLIERS[i];
        ctx.fillStyle = glow > 0.25 ? '#0f172a' : pal.text;
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.fillText(`${mult}×`, bx + bw / 2, PLINKO_BUCKET_TOP_Y + yOff + 22);
        ctx.font = '700 9.5px system-ui, sans-serif';
        ctx.fillText(`${Math.round(mult * 100)}`, bx + bw / 2, PLINKO_BUCKET_TOP_Y + yOff + 36);
      }

      // 6. Glowing Hit-Flashed Pegs
      for (const peg of curBoard.pegs) {
        if (peg.glow > 0.02) {
          ctx.fillStyle = `rgba(253, 224, 71, ${(peg.glow * 0.45).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, PLINKO_PEG_RADIUS + 4 + (1 - peg.glow) * 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, PLINKO_PEG_RADIUS + 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 7. Top Drop Aim Marker & Ready Marble
      if (statePhaseRef.current === 'playing' && curBoard.droppedCount < curBoard.totalMarbles) {
        const ax = aimXRef.current;
        // Subtle vertical drop guide dots
        ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.fillRect(ax - 1, PLINKO_DROP_Y + 12, 2, 20);
        // Aiming marble orb
        ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
        ctx.beginPath();
        ctx.arc(ax, PLINKO_DROP_Y, PLINKO_MARBLE_RADIUS + 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(ax, PLINKO_DROP_Y, PLINKO_MARBLE_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff1f2';
        ctx.beginPath();
        ctx.arc(ax - 2.5, PLINKO_DROP_Y - 2.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. Active Falling Marbles + Glowing Motion Trails
      for (const m of curBoard.marbles) {
        for (let t = 0; t < m.trail.length; t += 1) {
          const pt = m.trail[t];
          const frac = (t + 1) / m.trail.length;
          ctx.fillStyle = `hsla(${m.hue}, 92%, 68%, ${(frac * 0.36).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, PLINKO_MARBLE_RADIUS * (0.4 + frac * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `hsl(${m.hue}, 92%, 60%)`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, PLINKO_MARBLE_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(m.x - 2.6, m.y - 2.6, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // 9. Spark Bursts
      for (const s of curBoard.sparks) {
        ctx.globalAlpha = Math.max(0, Math.min(1, s.life));
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 10. Floating Bucket Point Popups
      ctx.font = '900 15px system-ui, sans-serif';
      for (const p of popupsRef.current) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'start';

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [rivalPlayer?.finished, rivalPlayer?.landedCount, rivalPlayer?.score, showRibbon]);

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

  const winnerPlayer = state.winnerId ? getPlinkoPlayer(state, state.winnerId) : null;
  const marblesLeft = Math.max(0, totalMarbles - hudStats.dropped);
  const displayRivalScore = hasRivalBot ? hudStats.rivalScore : rivalPlayer?.score ?? 0;
  const displayRivalLanded = hasRivalBot ? hudStats.rivalLanded : rivalPlayer?.landedCount ?? 0;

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
            <span>🎰</span>
            <span className="hidden md:inline">Thả Bi May Mắn Plinko 60fps</span>
            <span className="hidden min-[440px]:inline md:hidden">Plinko</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-fuchsia-500/25 border border-fuchsia-300/45 text-fuchsia-100 shrink-0">
            Còn {marblesLeft}/{totalMarbles} bi
          </span>
          <span className="px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300 text-amber-100 shrink-0">
            {hudStats.score}đ
          </span>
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
            title="Luật Thả Bi Plinko"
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

        {/* SLOT 1: 60FPS CANVAS 2D NEON PLINKO BOARD */}
        <section
          data-ui-slot="board"
          ref={containerRef}
          className="relative flex-1 min-w-0 min-h-0 rounded-2xl border border-fuchsia-400/35 bg-[#0a071b] overflow-hidden touch-none select-none"
        >
          <canvas
            ref={canvasRef}
            onPointerMove={handleCanvasPointerMove}
            onPointerDown={handleCanvasPointerDown}
            className="block w-full h-full cursor-pointer"
            aria-label="Bảng Thả Bi May Mắn Plinko 60fps"
          />

          {/* 1.4s Zero-Blur Callout Ribbon */}
          {calloutRibbon && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
              {calloutRibbon}
            </div>
          )}
        </section>

        {/* SLOT 2: SCORE RACE, AIM RAIL, DROP CTA & CONTROLS */}
        <aside
          data-ui-slot="controls"
          className="w-full sm:w-[248px] md:w-[282px] shrink-0 sm:h-full rounded-2xl border border-fuchsia-400/25 bg-[#120b24]/95 p-2 sm:p-2.5 pb-2 [@media(min-height:520px)]:pb-11 flex flex-col justify-between gap-1.5 overflow-hidden"
        >
          {/* Top: Score Comparison + Marble Ammo Dots + Bot Difficulty */}
          <div className="space-y-1.5 shrink-0">
            <div className="rounded-xl border border-rose-300/40 bg-rose-950/45 px-2.5 py-1 [@media(min-height:480px)]:py-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-black text-white truncate">
                  {getAvatarById(myPlayer?.avatarId ?? 'fox').emoji} {myPlayer?.name ?? 'Bạn'}
                </span>
                <span className="text-xs font-black text-amber-200 shrink-0">
                  {hudStats.score}đ
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalMarbles }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-2 h-2 rounded-full transition-all ${
                        i < marblesLeft
                          ? 'bg-amber-300'
                          : 'bg-white/15'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[9.5px] font-bold text-rose-100/85 shrink-0">
                  {hudStats.landed}/{totalMarbles} bi
                </span>
              </div>
            </div>

            {rivalPlayer && (
              <div className="rounded-xl border border-cyan-300/35 bg-sky-950/45 px-2.5 py-1 [@media(min-height:480px)]:py-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-black text-white truncate">
                    {getAvatarById(rivalPlayer.avatarId).emoji} {rivalPlayer.name}
                  </span>
                  <span className="text-xs font-black text-cyan-200 shrink-0">
                    {displayRivalScore}đ
                  </span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.round((displayRivalLanded / totalMarbles) * 100))}%` }}
                  />
                </div>
              </div>
            )}

            {hasRivalBot && (
              <div className="flex items-center justify-between gap-1 rounded-lg bg-slate-950/80 border border-white/10 p-0.5">
                <span className="text-[10px] font-bold text-slate-300 px-1.5 shrink-0">Bot:</span>
                <div className="flex items-center gap-1 flex-1">
                  {BOT_DIFF_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBotDifficulty(opt.id)}
                      className={`flex-1 py-0.5 rounded-md text-[10px] font-extrabold transition cursor-pointer ${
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

          {/* Middle: Drop Aim Position Slider */}
          <div className="rounded-xl border border-white/12 bg-slate-950/70 px-2.5 py-1.5 shrink-0">
            <label className="flex items-center gap-2 text-[10px] font-bold text-amber-200">
              <span className="shrink-0">Điểm thả</span>
              <input
                type="range"
                min={PLINKO_DROP_MIN_X}
                max={PLINKO_DROP_MAX_X}
                step={4}
                value={aimX}
                disabled={marblesLeft === 0 || state.phase !== 'playing'}
                onChange={(e) => setAimX(Number(e.target.value))}
                className="flex-1 h-1.5 accent-amber-400 cursor-pointer"
              />
            </label>
          </div>

          {/* Bottom: Rapid Drop CTA + Reactions + Chat + Rematch */}
          <div className="space-y-1.5 shrink-0">
            <button
              type="button"
              disabled={state.phase !== 'playing' || marblesLeft === 0}
              onClick={() => handleDropAt()}
              data-plinko-drop="true"
              className="w-full h-10 sm:h-11 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 hover:brightness-110 disabled:opacity-45 text-white font-black text-xs sm:text-sm shadow-[0_6px_20px_rgba(244,63,94,0.45)] inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer"
            >
              <span>
                🎰 {marblesLeft > 0 ? `THẢ BI! (${marblesLeft})` : 'ĐANG RƠI...'}
              </span>
              <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-black/25 font-mono">
                Space
              </span>
            </button>

            <div className="flex items-center gap-1">
              {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/20 border border-white/10 text-xs flex items-center justify-center cursor-pointer shrink-0"
                >
                  {emoji}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="flex-1 h-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <MessageCircleHeart className="w-3 h-3" />
                <span>Chat</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRematch()}
                className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Mới</span>
              </button>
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
                {winnerPlayer ? `${winnerPlayer.name} Trúng Lớn Plinko!` : 'Hoàn Tất Plinko!'}
              </h2>
              <p className="text-xs sm:text-sm text-fuchsia-200 mt-0.5">{state.statusText}</p>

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
                      <div className="text-base font-black text-amber-200">{p.score}đ</div>
                      <div className="text-[10px] text-slate-300">
                        Max {p.bestMultiplier}× · {p.jackpots} Jackpot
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
                  <span>Thả ván mới</span>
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
                  🎰 Luật Thả Bi May Mắn Plinko 60fps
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
                  Mỗi người có <strong className="text-amber-200">{totalMarbles} viên bi may mắn</strong> (có thể thả liên tiếp nhiều bi cùng lúc!).
                </li>
                <li>
                  Chạm trực tiếp vào bảng Plinko, kéo thanh <strong>Điểm thả</strong> hoặc nhấn{' '}
                  <strong className="text-white">THẢ BI!</strong> / <strong className="text-white">Space</strong> để thả bi qua tháp 10 hàng đinh.
                </li>
                <li>
                  9 ô thưởng ở đáy: <strong className="text-amber-300">10× (1000đ)</strong> ·{' '}
                  <strong className="text-orange-300">5× (500đ)</strong> ·{' '}
                  <strong className="text-fuchsia-300">2× (200đ)</strong> · 1× (100đ) · 0.5× (50đ).
                </li>
                <li>
                  Thả khéo về hai bên mép để săn ô <strong className="text-amber-300">💎 JACKPOT 10×</strong> — ai tổng điểm cao hơn sẽ vô địch!
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#120b24] border-l border-white/15 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-amber-200">💬 Trò chuyện Plinko</span>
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
                  Chưa có tin nhắn. Chúc hai đứa nổ Jackpot 10× thật đậm!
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
