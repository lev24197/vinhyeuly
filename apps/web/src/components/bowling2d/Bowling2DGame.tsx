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
  BOWLING_ARENA_H,
  BOWLING_ARENA_W,
  BOWLING_BALL_RADIUS,
  BOWLING_FOUL_LINE_Y,
  BOWLING_LANE_CENTER_X,
  BOWLING_LANE_LEFT,
  BOWLING_LANE_RIGHT,
  BOWLING_PIN_RADIUS,
  BOWLING_PIT_BACK_Y,
  clampBowlingStartX,
  computeBowlingBotThrow,
  createBowlingLaneFrame,
  getBowling2DPlayer,
  launchBowlingBall,
  stepBowlingLaneFrame,
  type Bowling2DAction,
  type Bowling2DState,
  type BowlingBotDifficulty,
  type BowlingLaneFrame,
} from '../../../../../packages/shared/src/games/bowling2d/index';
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

export interface Bowling2DGameProps {
  snapshot: RoomSnapshot;
  state: Bowling2DState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: Bowling2DAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const BOT_DIFF_OPTIONS: readonly { id: BowlingBotDifficulty; label: string }[] = [
  { id: 'easy', label: 'Dễ' },
  { id: 'normal', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
] as const;

/**
 * Pre-renders the polished maple-plank bowling alley, glowing neon gutters,
 * guide chevrons, foul line, and pin pit onto an offscreen canvas once per resize.
 */
function buildStaticAlleyCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = Math.max(1, width);
  off.height = Math.max(1, height);
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  // Deep neon alley background
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0a071b');
  bg.addColorStop(0.5, '#130c2e');
  bg.addColorStop(1, '#1d103b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const scale = Math.min(width / BOWLING_ARENA_W, height / BOWLING_ARENA_H);
  const offsetX = (width - BOWLING_ARENA_W * scale) / 2;
  const offsetY = (height - BOWLING_ARENA_H * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

  const laneW = BOWLING_LANE_RIGHT - BOWLING_LANE_LEFT;

  // Outer neon bumper glow rails (layered flat fills)
  ctx.fillStyle = 'rgba(217, 70, 239, 0.22)';
  ctx.fillRect(BOWLING_LANE_LEFT - 26, 12, 8, BOWLING_ARENA_H - 20);
  ctx.fillRect(BOWLING_LANE_RIGHT + 18, 12, 8, BOWLING_ARENA_H - 20);
  ctx.fillStyle = '#e879f9';
  ctx.fillRect(BOWLING_LANE_LEFT - 23, 12, 2.5, BOWLING_ARENA_H - 20);
  ctx.fillRect(BOWLING_LANE_RIGHT + 20.5, 12, 2.5, BOWLING_ARENA_H - 20);

  // Left & Right Gutters
  ctx.fillStyle = '#18142b';
  ctx.fillRect(BOWLING_LANE_LEFT - 20, 14, 20, BOWLING_ARENA_H - 24);
  ctx.fillRect(BOWLING_LANE_RIGHT, 14, 20, BOWLING_ARENA_H - 24);
  ctx.fillStyle = '#2b2447';
  ctx.fillRect(BOWLING_LANE_LEFT - 4, 14, 4, BOWLING_ARENA_H - 24);
  ctx.fillRect(BOWLING_LANE_RIGHT, 14, 4, BOWLING_ARENA_H - 24);

  // Polished Maple Plank Lane (16 alternating warm wooden slats)
  const plankCount = 16;
  const plankW = laneW / plankCount;
  for (let i = 0; i < plankCount; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#e7bc7a' : '#dfb068';
    ctx.fillRect(BOWLING_LANE_LEFT + i * plankW, BOWLING_PIT_BACK_Y, plankW + 0.5, BOWLING_ARENA_H - BOWLING_PIT_BACK_Y - 8);
  }

  // Subtle varnished sheen vertical band down lane center
  const sheen = ctx.createLinearGradient(BOWLING_LANE_LEFT, 0, BOWLING_LANE_RIGHT, 0);
  sheen.addColorStop(0, 'rgba(0,0,0,0.12)');
  sheen.addColorStop(0.5, 'rgba(255,250,230,0.18)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(BOWLING_LANE_LEFT, BOWLING_PIT_BACK_Y, laneW, BOWLING_ARENA_H - BOWLING_PIT_BACK_Y - 8);

  // Dark Pin Pit Cushion at top
  ctx.fillStyle = '#120b24';
  ctx.fillRect(BOWLING_LANE_LEFT - 20, 10, laneW + 40, BOWLING_PIT_BACK_Y - 6);
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(BOWLING_LANE_LEFT, BOWLING_PIT_BACK_Y, laneW, 4);

  // Neon cyan side lane trim strips
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(BOWLING_LANE_LEFT, BOWLING_PIT_BACK_Y, 2, BOWLING_ARENA_H - BOWLING_PIT_BACK_Y - 8);
  ctx.fillRect(BOWLING_LANE_RIGHT - 2, BOWLING_PIT_BACK_Y, 2, BOWLING_ARENA_H - BOWLING_PIT_BACK_Y - 8);

  // 7 Classic Guide Chevrons (arrows down the maple lane)
  ctx.fillStyle = '#92400e';
  const chevronOffsets = [-54, -36, -18, 0, 18, 36, 54];
  for (let i = 0; i < chevronOffsets.length; i += 1) {
    const cx = BOWLING_LANE_CENTER_X + chevronOffsets[i];
    const cy = 292 - (3 - Math.abs(i - 3)) * 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 9);
    ctx.lineTo(cx - 4.5, cy + 4);
    ctx.lineTo(cx + 4.5, cy + 4);
    ctx.closePath();
    ctx.fill();
  }

  // Approach Guide Dots + Red Foul Line
  ctx.fillStyle = '#78350f';
  for (const dx of [-52, -26, 0, 26, 52]) {
    ctx.beginPath();
    ctx.arc(BOWLING_LANE_CENTER_X + dx, BOWLING_FOUL_LINE_Y + 14, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(BOWLING_LANE_LEFT, BOWLING_FOUL_LINE_Y - 2, laneW, 3);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return off;
}

export function Bowling2DGame({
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
}: Bowling2DGameProps) {
  const [busy, setBusy] = useState(false);
  const [botDifficulty, setBotDifficulty] = useState<BowlingBotDifficulty>('normal');
  const [aimX, setAimX] = useState<number>(BOWLING_LANE_CENTER_X + 6);
  const [aimAngle, setAimAngle] = useState<number>(-1.5);
  const [aimSpin, setAimSpin] = useState<number>(-0.2);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [hudBoard, setHudBoard] = useState(() => createBowlingLaneFrame(state.settings.totalFrames).scoreboard);
  const [botHudScore, setBotHudScore] = useState({ score: 0, strikes: 0, spares: 0, finished: false });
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
  const alleyCacheRef = useRef<{ canvas: HTMLCanvasElement; w: number; h: number } | null>(null);

  const laneRef = useRef<BowlingLaneFrame>(createBowlingLaneFrame(state.settings.totalFrames));
  const botLaneRef = useRef<BowlingLaneFrame>(createBowlingLaneFrame(state.settings.totalFrames));
  const botWaitRef = useRef<number>(0.8);
  const dragActiveRef = useRef<boolean>(false);
  const dragStartYRef = useRef<number>(0);

  const aimXRef = useRef(aimX);
  aimXRef.current = aimX;
  const aimAngleRef = useRef(aimAngle);
  aimAngleRef.current = aimAngle;
  const aimSpinRef = useRef(aimSpin);
  aimSpinRef.current = aimSpin;

  const submittedFinishRef = useRef<boolean>(false);
  const lastRollCountRef = useRef<number>(0);
  const lastBotRollCountRef = useRef<number>(0);
  const matchEpochRef = useRef<number>(0);

  const ribbonTimerRef = useRef<number | null>(null);
  const celebratedMatchRef = useRef<string | null>(null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());

  const isHost = snapshot.hostId === myPlayerId;
  const myPlayer = getBowling2DPlayer(state, myPlayerId) ?? state.players[0];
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

  // Reset local 60fps lanes cleanly on fresh match / REMATCH
  useEffect(() => {
    const allFresh = state.players.every((p) => p.rolls.length === 0 && !p.finished);
    if (state.phase === 'playing' && allFresh) {
      matchEpochRef.current += 1;
      const freshLane = createBowlingLaneFrame(state.settings.totalFrames);
      laneRef.current = freshLane;
      botLaneRef.current = createBowlingLaneFrame(state.settings.totalFrames);
      botWaitRef.current = 0.85;
      submittedFinishRef.current = false;
      lastRollCountRef.current = 0;
      lastBotRollCountRef.current = 0;
      setIsRolling(false);
      setHudBoard(freshLane.scoreboard);
      setBotHudScore({ score: 0, strikes: 0, spares: 0, finished: false });
    }
  }, [state.phase, state.players, state.settings.totalFrames]);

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

  const handleLaunch = useCallback(() => {
    if (statePhaseRef.current !== 'playing') return;
    const cur = laneRef.current;
    if (cur.ball.rolling || cur.scoreboard.isFinished) return;

    soundManager.playCardDeal();
    triggerHaptic('light');
    laneRef.current = launchBowlingBall(cur, {
      startX: aimXRef.current,
      angleDeg: aimAngleRef.current,
      spin: aimSpinRef.current,
      power: 1.02,
    });
    setIsRolling(true);
  }, []);

  // Keyboard shortcuts: Space/Enter throws, Left/Right moves position
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || showRules || showChat) return;
      if (e.code === 'Space' || e.key === 'Enter') {
        if (statePhaseRef.current === 'playing' && !laneRef.current.ball.rolling) {
          e.preventDefault();
          handleLaunch();
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        setAimX((x) => clampBowlingStartX(x - 8));
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        setAimX((x) => clampBowlingStartX(x + 8));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleLaunch, showChat, showRules]);

  // Direct Canvas Pointer aiming & flick-up throw
  const clientToLogical = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { lx: BOWLING_LANE_CENTER_X, ly: BOWLING_FOUL_LINE_Y };
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / BOWLING_ARENA_W, rect.height / BOWLING_ARENA_H);
    const offsetX = (rect.width - BOWLING_ARENA_W * scale) / 2;
    const offsetY = (rect.height - BOWLING_ARENA_H * scale) / 2;
    return {
      lx: (clientX - rect.left - offsetX) / scale,
      ly: (clientY - rect.top - offsetY) / scale,
    };
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (state.phase !== 'playing' || laneRef.current.ball.rolling || laneRef.current.scoreboard.isFinished) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const { lx, ly } = clientToLogical(e.clientX, e.clientY);
    dragActiveRef.current = true;
    dragStartYRef.current = ly;
    setAimX(clampBowlingStartX(lx));
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragActiveRef.current) return;
    const { lx, ly } = clientToLogical(e.clientX, e.clientY);
    if (ly > BOWLING_FOUL_LINE_Y - 55) {
      setAimX(clampBowlingStartX(lx));
    } else {
      const dx = lx - aimXRef.current;
      const dy = Math.max(80, BOWLING_FOUL_LINE_Y - ly);
      const deg = Math.max(-14, Math.min(14, (Math.atan2(dx, dy) * 180) / Math.PI));
      setAimAngle(Math.round(deg * 2) / 2);
    }
  };

  const handleCanvasPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragActiveRef.current) return;
    dragActiveRef.current = false;
    const { ly } = clientToLogical(e.clientX, e.clientY);
    // Deliberate upward flick (>= 48px upward) launches the bowling ball!
    if (dragStartYRef.current - ly >= 48) {
      handleLaunch();
    }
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
      if (!alleyCacheRef.current || alleyCacheRef.current.w !== bw || alleyCacheRef.current.h !== bh) {
        alleyCacheRef.current = {
          canvas: buildStaticAlleyCanvas(bw, bh),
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

      // 1. Step human physics lane
      const prevRolling = laneRef.current.ball.rolling;
      laneRef.current = stepBowlingLaneFrame(laneRef.current, dt);
      const curLane = laneRef.current;

      if (prevRolling && !curLane.ball.rolling) {
        setIsRolling(false);
        setHudBoard(curLane.scoreboard);
        const ev = curLane.lastEvent;
        if (ev) {
          if (ev.kind === 'strike') {
            soundManager.playBigHit();
            triggerHaptic('success');
            showRibbon('🔥 STRIKE! 10/10!');
            void confetti({
              particleCount: 40,
              spread: 60,
              origin: { y: 0.52 },
              disableForReducedMotion: true,
            });
          } else if (ev.kind === 'spare') {
            soundManager.playCorrect();
            triggerHaptic('success');
            showRibbon('⚡ SPARE! DỌN SẠCH!');
          } else if (ev.kind === 'gutter') {
            soundManager.playAlert();
            triggerHaptic('light');
            showRibbon('💨 RƠI MÁNG RỒI!');
          } else {
            soundManager.playStone();
            triggerHaptic('light');
            showRibbon(`🎳 HẠ ${ev.pinsHit} PIN!`);
          }
        }

        if (curLane.rolls.length > lastRollCountRef.current) {
          lastRollCountRef.current = curLane.rolls.length;
          const runEpoch = matchEpochRef.current;
          if (curLane.scoreboard.isFinished && !submittedFinishRef.current) {
            submittedFinishRef.current = true;
            void (async () => {
              // Fast-complete Rival Bot if still rolling so both scores appear crisply
              if (hasRivalBotRef.current && rivalPlayerIdRef.current) {
                let bLane = botLaneRef.current;
                let guard = 0;
                while (!bLane.scoreboard.isFinished && guard < 18) {
                  guard += 1;
                  if (!bLane.ball.rolling) {
                    bLane = launchBowlingBall(bLane, computeBowlingBotThrow(bLane, botDiffRef.current));
                  }
                  let ticks = 0;
                  while (bLane.ball.rolling && ticks < 160) {
                    bLane = stepBowlingLaneFrame(bLane, 0.04);
                    ticks += 1;
                  }
                }
                botLaneRef.current = bLane;
                setBotHudScore({
                  score: bLane.scoreboard.totalScore,
                  strikes: bLane.scoreboard.strikes,
                  spares: bLane.scoreboard.spares,
                  finished: true,
                });
                await onActionRef.current({
                  type: 'REPORT_FRAME',
                  playerId: rivalPlayerIdRef.current,
                  rolls: bLane.rolls,
                  score: bLane.scoreboard.totalScore,
                  strikes: bLane.scoreboard.strikes,
                  spares: bLane.scoreboard.spares,
                  framesCompleted: bLane.totalFrames,
                });
              }
              if (runEpoch !== matchEpochRef.current) return;
              await onActionRef.current({
                type: 'FINISH_MATCH',
                playerId: myPlayerIdRef.current,
                rolls: curLane.rolls,
                score: curLane.scoreboard.totalScore,
                strikes: curLane.scoreboard.strikes,
                spares: curLane.scoreboard.spares,
              });
            })();
          } else {
            const completed = curLane.scoreboard.frames.filter((f) => f.isComplete).length;
            void onActionRef.current({
              type: 'REPORT_FRAME',
              playerId: myPlayerIdRef.current,
              rolls: curLane.rolls,
              score: curLane.scoreboard.totalScore,
              strikes: curLane.scoreboard.strikes,
              spares: curLane.scoreboard.spares,
              framesCompleted: completed,
            });
          }
        }
      }

      // 2. Step parallel Rival Bot lane while human bowls
      if (statePhaseRef.current === 'playing' && hasRivalBotRef.current) {
        let bLane = botLaneRef.current;
        if (!bLane.scoreboard.isFinished) {
          if (bLane.ball.rolling) {
            bLane = stepBowlingLaneFrame(bLane, dt);
          } else {
            botWaitRef.current -= dt;
            if (botWaitRef.current <= 0) {
              bLane = launchBowlingBall(bLane, computeBowlingBotThrow(bLane, botDiffRef.current));
              botWaitRef.current = 1.65;
            }
          }
          botLaneRef.current = bLane;
          if (bLane.rolls.length > lastBotRollCountRef.current) {
            lastBotRollCountRef.current = bLane.rolls.length;
            setBotHudScore({
              score: bLane.scoreboard.totalScore,
              strikes: bLane.scoreboard.strikes,
              spares: bLane.scoreboard.spares,
              finished: bLane.scoreboard.isFinished,
            });
          }
        }
      }

      // 3. Draw cached maple alley + neon gutters
      const cached = alleyCacheRef.current;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (cached) {
        ctx.drawImage(cached.canvas, 0, 0);
      } else {
        ctx.fillStyle = '#0f0a24';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      const scale = Math.min(canvas.width / BOWLING_ARENA_W, canvas.height / BOWLING_ARENA_H);
      const offsetX = (canvas.width - BOWLING_ARENA_W * scale) / 2;
      const offsetY = (canvas.height - BOWLING_ARENA_H * scale) / 2;
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

      // 4. Curved Dotted Aim Preview when ready to throw
      if (!curLane.ball.rolling && !curLane.scoreboard.isFinished && statePhaseRef.current === 'playing') {
        const sx = aimXRef.current;
        const rad = (aimAngleRef.current * Math.PI) / 180;
        let px = sx;
        let py = BOWLING_FOUL_LINE_Y;
        let pvx = Math.sin(rad) * 540;
        const pvy = -Math.cos(rad) * 540;
        const pSpin = aimSpinRef.current;

        for (let step = 1; step <= 14; step += 1) {
          const stepDt = 0.036;
          pvx += pSpin * (py < 270 ? 205 : 115) * stepDt;
          px += pvx * stepDt;
          py += pvy * stepDt;
          if (py < 70) break;
          const insideLane = px >= BOWLING_LANE_LEFT + 6 && px <= BOWLING_LANE_RIGHT - 6;
          ctx.fillStyle = insideLane
            ? `rgba(253, 224, 71, ${(0.85 - step * 0.045).toFixed(2)})`
            : 'rgba(244, 63, 94, 0.7)';
          ctx.beginPath();
          ctx.arc(px, py, Math.max(2, 4.2 - step * 0.16), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Draw 10 Bowling Pins (standing crisp red-neck pins vs tumbling knocked pins)
      for (const pin of curLane.pins) {
        ctx.save();
        ctx.translate(pin.x, pin.y);
        if (!pin.standing) {
          ctx.rotate(pin.rot);
          ctx.globalAlpha = 0.85;
          // Fallen pin silhouette (elongated bottle)
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.ellipse(0, 0, BOWLING_PIN_RADIUS * 1.45, BOWLING_PIN_RADIUS * 0.75, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e11d48';
          ctx.fillRect(-3, -BOWLING_PIN_RADIUS * 0.65, 3, BOWLING_PIN_RADIUS * 1.3);
        } else {
          // Ground shadow oval (flat translucent fill)
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath();
          ctx.arc(1.5, 2, BOWLING_PIN_RADIUS, 0, Math.PI * 2);
          ctx.fill();
          // White pin body
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, BOWLING_PIN_RADIUS, 0, Math.PI * 2);
          ctx.fill();
          // Classic red bowling pin neck ring
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, BOWLING_PIN_RADIUS * 0.56, 0, Math.PI * 2);
          ctx.stroke();
          // Center cap
          ctx.fillStyle = '#f1f5f9';
          ctx.beginPath();
          ctx.arc(0, 0, BOWLING_PIN_RADIUS * 0.25, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 6. Impact Sparks
      for (const s of curLane.sparks) {
        ctx.globalAlpha = Math.max(0, Math.min(1, s.life));
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 7. Glossy Rose-Magenta Bowling Ball with 3 Finger Holes
      const bx = curLane.ball.rolling ? curLane.ball.x : aimXRef.current;
      const by = curLane.ball.rolling ? curLane.ball.y : BOWLING_FOUL_LINE_Y;
      ctx.save();
      ctx.translate(bx, by);
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.arc(2.5, 3.5, BOWLING_BALL_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      // Main glossy sphere
      const ballGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, BOWLING_BALL_RADIUS);
      ballGrad.addColorStop(0, '#fda4af');
      ballGrad.addColorStop(0.55, '#e11d48');
      ballGrad.addColorStop(1, '#881337');
      ctx.fillStyle = ballGrad;
      ctx.beginPath();
      ctx.arc(0, 0, BOWLING_BALL_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      // Rotating finger holes
      ctx.rotate(curLane.ball.rollAngle);
      ctx.fillStyle = '#2e0717';
      ctx.beginPath();
      ctx.arc(-3.5, -4, 2.2, 0, Math.PI * 2);
      ctx.arc(3.5, -4, 2.2, 0, Math.PI * 2);
      ctx.arc(0, 2.8, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [showRibbon]);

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

  const winnerPlayer = state.winnerId ? getBowling2DPlayer(state, state.winnerId) : null;
  const displayRivalScore = hasRivalBot ? botHudScore.score : rivalPlayer?.score ?? 0;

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
            <span>🎳</span>
            <span className="hidden md:inline">Bowling Đôi 60fps</span>
            <span className="hidden min-[440px]:inline md:hidden">Bowling</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-fuchsia-500/25 border border-fuchsia-300/45 text-fuchsia-100 shrink-0">
            Khung {hudBoard.currentFrameIndex + 1}/{state.settings.totalFrames}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300 text-amber-100 shrink-0">
            {hudBoard.totalScore} điểm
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
            title="Luật Bowling 5 Khung"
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

        {/* SLOT 1: 60FPS CANVAS 2D MAPLE BOWLING ALLEY */}
        <section
          data-ui-slot="board"
          ref={containerRef}
          className="relative flex-1 min-w-0 min-h-0 rounded-2xl border border-fuchsia-400/35 bg-[#0a071b] overflow-hidden touch-none select-none"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            className="block w-full h-full cursor-crosshair"
            aria-label="Đường băng Bowling Đôi 60fps"
          />

          {/* 1.4s Zero-Blur Callout Ribbon */}
          {calloutRibbon && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
              {calloutRibbon}
            </div>
          )}
        </section>

        {/* SLOT 2: OVERHEAD 5-FRAME SCORECARD, AIM/SPIN SLIDERS & THROW CTA */}
        <aside
          data-ui-slot="controls"
          className="w-full sm:w-[272px] md:w-[310px] shrink-0 sm:h-full rounded-2xl border border-fuchsia-400/25 bg-[#120b24]/95 p-2 sm:p-2.5 pb-2 [@media(min-height:520px)]:pb-11 flex flex-col justify-between gap-1.5 overflow-hidden"
        >
          {/* Top: 5-Frame Overhead Scorecard + Rival Comparison */}
          <div className="space-y-1.5 shrink-0">
            <div className="grid grid-cols-5 gap-1">
              {hudBoard.frames.map((fr) => {
                const isCurrent =
                  !hudBoard.isFinished && fr.frameIndex === hudBoard.currentFrameIndex;
                return (
                  <div
                    key={fr.frameIndex}
                    className={`rounded-lg border text-center overflow-hidden ${
                      isCurrent
                        ? 'border-amber-300 bg-fuchsia-950/80'
                        : 'border-white/15 bg-slate-950/75'
                    }`}
                  >
                    <div className="text-[9px] font-black text-slate-300 bg-white/5 py-0.5 leading-none">
                      F{fr.frameIndex + 1}
                    </div>
                    <div className="text-[10px] font-black text-amber-200 py-0.5 min-h-[16px] leading-none">
                      {fr.symbols.length > 0 ? fr.symbols.join(' ') : '·'}
                    </div>
                    <div className="text-[10px] font-extrabold text-white bg-black/25 py-0.5 leading-none">
                      {fr.cumulative !== null ? fr.cumulative : '–'}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Compact You vs Rival Score Strip + Bot Difficulty */}
            <div className="flex items-center justify-between gap-1.5 rounded-xl bg-slate-950/80 border border-white/12 px-2 py-1 text-[10.5px] font-bold">
              <span className="text-rose-200 truncate">
                {getAvatarById(myPlayer?.avatarId ?? 'fox').emoji} {myPlayer?.name}:{' '}
                <strong className="text-amber-200">{hudBoard.totalScore}đ</strong>
              </span>
              {rivalPlayer && (
                <span className="text-cyan-200 truncate">
                  {getAvatarById(rivalPlayer.avatarId).emoji} {rivalPlayer.name}:{' '}
                  <strong className="text-white">{displayRivalScore}đ</strong>
                </span>
              )}
            </div>

            {hasRivalBot && (
              <div className="flex items-center justify-between gap-1 rounded-lg bg-slate-950/75 border border-white/10 p-0.5">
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

          {/* Middle: Crisp Position, Angle & Hook Spin Sliders */}
          <div className="rounded-xl border border-white/12 bg-slate-950/70 px-2.5 py-1.5 space-y-1 shrink-0">
            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-200">
              <span className="w-11 shrink-0 text-amber-200">Vị trí</span>
              <input
                type="range"
                min={BOWLING_LANE_LEFT + BOWLING_BALL_RADIUS + 4}
                max={BOWLING_LANE_RIGHT - BOWLING_BALL_RADIUS - 4}
                step={2}
                value={aimX}
                disabled={isRolling || hudBoard.isFinished}
                onChange={(e) => setAimX(Number(e.target.value))}
                className="flex-1 h-1.5 accent-amber-400 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-200">
              <span className="w-11 shrink-0 text-rose-200">Góc {aimAngle > 0 ? `+${aimAngle}°` : `${aimAngle}°`}</span>
              <input
                type="range"
                min={-14}
                max={14}
                step={0.5}
                value={aimAngle}
                disabled={isRolling || hudBoard.isFinished}
                onChange={(e) => setAimAngle(Number(e.target.value))}
                className="flex-1 h-1.5 accent-rose-400 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-200">
              <span className="w-11 shrink-0 text-cyan-200">Xoáy</span>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={aimSpin}
                disabled={isRolling || hudBoard.isFinished}
                onChange={(e) => setAimSpin(Number(e.target.value))}
                className="flex-1 h-1.5 accent-cyan-400 cursor-pointer"
              />
            </label>
          </div>

          {/* Bottom: Primary Throw CTA + Compact Chat / Rematch / Reactions */}
          <div className="space-y-1.5 shrink-0">
            <button
              type="button"
              disabled={state.phase !== 'playing' || isRolling || hudBoard.isFinished}
              onClick={handleLaunch}
              data-bowling-throw="true"
              className="w-full h-10 sm:h-11 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 hover:brightness-110 disabled:opacity-45 text-white font-black text-xs sm:text-sm shadow-[0_6px_20px_rgba(244,63,94,0.45)] inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer"
            >
              <span>🎳 {isRolling ? 'ĐANG LĂN...' : 'NÉM BÓNG!'}</span>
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
                {winnerPlayer ? `${winnerPlayer.name} Vô Địch Bowling!` : 'Kết Thúc Trận Bowling!'}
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
                      <div className="text-base font-black text-amber-200">{p.score} điểm</div>
                      <div className="text-[10px] text-slate-300">
                        {p.strikes} Strike · {p.spares} Spare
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
                  <span>Chơi ván mới</span>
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
                  🎳 Luật Bowling Đôi 60fps (5 Khung)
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
                  Chạm kéo trên đường băng (vuốt lên để ném) hoặc chỉnh 3 thanh{' '}
                  <strong className="text-amber-200">Vị trí · Góc · Xoáy</strong> rồi nhấn{' '}
                  <strong className="text-white">NÉM BÓNG!</strong> (hoặc phím <strong className="text-white">Space</strong>).
                </li>
                <li>
                  <strong className="text-amber-300">🔥 STRIKE (X):</strong> hạ trọn 10 pin ngay cú ném đầu — cộng thưởng tổng 2 cú ném tiếp theo!
                </li>
                <li>
                  <strong className="text-cyan-300">⚡ SPARE (/):</strong> dọn sạch 10 pin trong 2 cú ném — cộng thưởng cú ném kế tiếp!
                </li>
                <li>
                  Ở <strong>Khung 5 (khung cuối)</strong>, nếu đạt Strike hoặc Spare bạn được thưởng thêm cú ném thứ 3 để bứt phá điểm tối đa (150 điểm)!
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#120b24] border-l border-white/15 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-amber-200">💬 Trò chuyện Bowling</span>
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
                  Chưa có tin nhắn. Tung cú Strike rực lửa nào!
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
