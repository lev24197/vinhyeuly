import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  RHYTHM_SONGS,
  computeRhythmGrade,
  computeRhythmHitPoints,
  generateSongNotes,
  getRhythmSongMeta,
  type RhythmLane,
  type RhythmNote,
  type RhythmSongId,
  type RhythmTapAction,
  type RhythmTapState,
} from '../../../../../packages/shared/src/games/rhythmtap/index';
import {
  ArrowLeft,
  Flame,
  HelpCircle,
  Home,
  Maximize2,
  MessageCircle,
  Minimize2,
  Music,
  RotateCcw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { getCanvas2DMaxDpr } from '../../three/quality';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface RhythmTapGameProps {
  snapshot?: RoomSnapshot;
  state: RhythmTapState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: RhythmTapAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

interface LaneVisual {
  lane: RhythmLane;
  keyLabel: string;
  symbol: string;
  color: string;
  glow: string;
  darkBg: string;
}

const LANE_VISUALS: readonly LaneVisual[] = [
  { lane: 0, keyLabel: 'D', symbol: '💕', color: '#FB7185', glow: '#FDA4AF', darkBg: '#2A1424' },
  { lane: 1, keyLabel: 'F', symbol: '⭐', color: '#FBBF24', glow: '#FDE68A', darkBg: '#271E12' },
  { lane: 2, keyLabel: 'J', symbol: '💎', color: '#38BDF8', glow: '#BAE6FD', darkBg: '#102235' },
  { lane: 3, keyLabel: 'K', symbol: '🎵', color: '#A78BFA', glow: '#DDD6FE', darkBg: '#1E1635' },
] as const;

const STAGE_W = 480;
const STAGE_H = 340;
const HIGHWAY_X = 24;
const HIGHWAY_W = STAGE_W - 48; // 432 -> 108 per lane
const LANE_W = HIGHWAY_W / 4;
const HIT_LINE_Y = STAGE_H - 46;
const APPROACH_MS = 1400;
const PERFECT_WINDOW_MS = 115;
const GREAT_WINDOW_MS = 220;
const MISS_AFTER_MS = 235;

interface ActivePopup {
  id: number;
  lane: RhythmLane;
  text: string;
  color: string;
  bornAt: number;
}

interface HitRing {
  id: number;
  lane: RhythmLane;
  color: string;
  bornAt: number;
}

interface LocalRunStats {
  score: number;
  combo: number;
  maxCombo: number;
  perfects: number;
  greats: number;
  misses: number;
  processed: number;
}

// Lightweight dedicated WebAudio chime synthesizer for exact note frequencies
let sharedChimeCtx: AudioContext | null = null;
function playMusicalNoteChime(freqHz: number, kind: 'perfect' | 'great'): void {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedChimeCtx) {
      sharedChimeCtx = new AudioCtx();
    }
    if (sharedChimeCtx.state === 'suspended') {
      void sharedChimeCtx.resume();
    }
    const ctx = sharedChimeCtx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = kind === 'perfect' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freqHz, now);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freqHz * 2, now);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(kind === 'perfect' ? 0.035 : 0.015, now);
    overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(kind === 'perfect' ? 0.14 : 0.09, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.26);
    overtone.stop(now + 0.16);
  } catch {
    // Safe fallback if browser blocks WebAudio
  }
}

function buildHighwayBackdropCanvas(
  pixelW: number,
  pixelH: number,
  dpr: number
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = pixelW;
  off.height = pixelH;
  const ctx = off.getContext('2d', { alpha: false });
  if (!ctx) return off;

  const scaleX = pixelW / STAGE_W;
  const scaleY = pixelH / STAGE_H;
  ctx.save();
  ctx.scale(scaleX, scaleY);

  // Rich midnight concert hall gradient (opaque, flat fast fills)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, STAGE_H);
  bgGrad.addColorStop(0, '#0D0B1E');
  bgGrad.addColorStop(0.55, '#171130');
  bgGrad.addColorStop(1, '#231338');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  // Subtle decorative horizontal beat bars
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 1;
  for (let y = 32; y < HIT_LINE_Y; y += 44) {
    ctx.beginPath();
    ctx.moveTo(HIGHWAY_X, y);
    ctx.lineTo(HIGHWAY_X + HIGHWAY_W, y);
    ctx.stroke();
  }

  // 4 colored lane tracks
  for (let i = 0; i < 4; i++) {
    const lx = HIGHWAY_X + i * LANE_W;
    const laneVis = LANE_VISUALS[i];
    ctx.fillStyle = laneVis.darkBg;
    ctx.fillRect(lx + 2, 0, LANE_W - 4, STAGE_H);

    // Subtle colored top gradient veil
    const lg = ctx.createLinearGradient(0, 0, 0, HIT_LINE_Y);
    lg.addColorStop(0, 'rgba(255,255,255,0.03)');
    lg.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = lg;
    ctx.fillRect(lx + 4, 0, LANE_W - 8, HIT_LINE_Y);

    // Lane dividers
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, STAGE_H);
    ctx.stroke();
  }

  // Rightmost outer highway edge
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HIGHWAY_X + HIGHWAY_W, 0);
  ctx.lineTo(HIGHWAY_X + HIGHWAY_W, STAGE_H);
  ctx.stroke();

  // Hit-line band across all 4 lanes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(HIGHWAY_X, HIT_LINE_Y - 11, HIGHWAY_W, 22);
  ctx.fillStyle = '#F472B6';
  ctx.fillRect(HIGHWAY_X, HIT_LINE_Y - 2, HIGHWAY_W, 4);

  // Target receptors on each lane
  for (let i = 0; i < 4; i++) {
    const cx = HIGHWAY_X + i * LANE_W + LANE_W / 2;
    const laneVis = LANE_VISUALS[i];

    ctx.beginPath();
    ctx.arc(cx, HIT_LINE_Y, 21, 0, Math.PI * 2);
    ctx.fillStyle = '#120C24';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = laneVis.color;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, HIT_LINE_Y, 13, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Subtle key letter inside receptor
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = `900 ${Math.max(11, Math.round(12 * (dpr >= 1 ? 1 : 1)))}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(laneVis.keyLabel, cx, HIT_LINE_Y + 0.5);
  }

  ctx.restore();
  return off;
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

function drawHeartNote(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  highlight: string
): void {
  // Capsule glow halo (pure solid translucent fill)
  drawRoundedRectPath(ctx, cx - 34, cy - 15, 68, 30, 15);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();

  // Main glossy note pill
  drawRoundedRectPath(ctx, cx - 30, cy - 12, 60, 24, 12);
  ctx.fillStyle = color;
  ctx.fill();

  // Crisp top specular shine
  drawRoundedRectPath(ctx, cx - 22, cy - 9, 44, 7, 4);
  ctx.fillStyle = highlight;
  ctx.fill();

  // Cute center white heart glyph
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 6);
  ctx.bezierCurveTo(cx - 8, cy + 1, cx - 8, cy - 5, cx - 3.5, cy - 5);
  ctx.bezierCurveTo(cx - 1.2, cy - 5, cx, cy - 3.4, cx, cy - 2.2);
  ctx.bezierCurveTo(cx, cy - 3.4, cx + 1.2, cy - 5, cx + 3.5, cy - 5);
  ctx.bezierCurveTo(cx + 8, cy - 5, cx + 8, cy + 1, cx, cy + 6);
  ctx.fill();
}

export function RhythmTapGame({
  snapshot,
  state,
  myPlayerId,
  soundEnabled = true,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: RhythmTapGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropRef = useRef<HTMLCanvasElement | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activePad, setActivePad] = useState<number | null>(null);

  const songMeta = useMemo(() => getRhythmSongMeta(state.songId), [state.songId]);
  const notes = useMemo<RhythmNote[]>(() => generateSongNotes(state.songId), [state.songId]);

  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? null,
    [state.players, myPlayer?.id]
  );

  // Live HUD state updated sparingly (only on note hits/misses & 120ms progress bar ticks)
  const [liveStats, setLiveStats] = useState<LocalRunStats>({
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfects: 0,
    greats: 0,
    misses: 0,
    processed: 0,
  });
  const [botLiveStats, setBotLiveStats] = useState<LocalRunStats>({
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfects: 0,
    greats: 0,
    misses: 0,
    processed: 0,
  });
  const [songProgressPct, setSongProgressPct] = useState(0);

  // Mutable 60fps simulation refs (zero React re-renders inside RAF)
  const runStartMsRef = useRef<number>(performance.now());
  const resolvedSetRef = useRef<Set<number>>(new Set());
  const statsRef = useRef<LocalRunStats>({
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfects: 0,
    greats: 0,
    misses: 0,
    processed: 0,
  });
  const botProcessedRef = useRef<number>(0);
  const botStatsRef = useRef<LocalRunStats>({
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfects: 0,
    greats: 0,
    misses: 0,
    processed: 0,
  });
  const laneFlashAtRef = useRef<number[]>([0, 0, 0, 0]);
  const popupsRef = useRef<ActivePopup[]>([]);
  const ringsRef = useRef<HitRing[]>([]);
  const fxIdRef = useRef<number>(0);
  const finishedDispatchedRef = useRef<boolean>(false);
  const lastReportAtRef = useRef<number>(0);
  const prevPhaseRef = useRef(state.phase);

  // Keep latest callbacks in refs for RAF safety
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const myPlayerRef = useRef(myPlayer);
  myPlayerRef.current = myPlayer;
  const rivalPlayerRef = useRef(rivalPlayer);
  rivalPlayerRef.current = rivalPlayer;

  // Reset local run ONLY on initial mount, song change, re-entering 'playing',
  // or rematch (isFresh transitioning false -> true) — NEVER when REPORT_PROGRESS flips true -> false!
  const isFresh = state.players.every((p) => p.score === 0 && !p.finished);
  const runInitializedRef = useRef<boolean>(false);
  const runSongIdRef = useRef<RhythmSongId>(state.songId);
  const runPhaseRef = useRef(state.phase);
  const runIsFreshRef = useRef<boolean>(isFresh);

  useEffect(() => {
    const songChanged = state.songId !== runSongIdRef.current;
    const phaseChanged = state.phase !== runPhaseRef.current;
    const rematchReset = !runIsFreshRef.current && isFresh;
    const shouldReset =
      !runInitializedRef.current || songChanged || phaseChanged || rematchReset;

    runSongIdRef.current = state.songId;
    runPhaseRef.current = state.phase;
    runIsFreshRef.current = isFresh;

    if (!shouldReset) return;
    if (state.phase !== 'playing') return;
    if (myPlayer?.finished) return;

    runInitializedRef.current = true;
    runStartMsRef.current = performance.now();
    resolvedSetRef.current = new Set();
    finishedDispatchedRef.current = false;
    lastReportAtRef.current = performance.now();
    popupsRef.current = [];
    ringsRef.current = [];
    laneFlashAtRef.current = [0, 0, 0, 0];

    const zero: LocalRunStats = {
      score: 0,
      combo: 0,
      maxCombo: 0,
      perfects: 0,
      greats: 0,
      misses: 0,
      processed: 0,
    };
    statsRef.current = { ...zero };
    botStatsRef.current = { ...zero };
    botProcessedRef.current = 0;
    setLiveStats(zero);
    setBotLiveStats(zero);
    setSongProgressPct(0);
  }, [state.songId, state.phase, isFresh, myPlayer?.finished]);

  // Celebratory confetti on game_over
  useEffect(() => {
    if (prevPhaseRef.current !== 'game_over' && state.phase === 'game_over') {
      if (soundEnabled) soundManager.playWin();
      if (state.winnerId === myPlayer?.id || state.winnerId === null) {
        try {
          confetti({ particleCount: 55, spread: 70, origin: { y: 0.62 } });
        } catch {
          // ignore confetti errors in headless mode
        }
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayer?.id, soundEnabled]);

  const spawnPopup = useCallback((lane: RhythmLane, text: string, color: string) => {
    fxIdRef.current += 1;
    const now = performance.now();
    popupsRef.current = [
      ...popupsRef.current.slice(-7),
      { id: fxIdRef.current, lane, text, color, bornAt: now },
    ];
    ringsRef.current = [
      ...ringsRef.current.slice(-7),
      { id: fxIdRef.current, lane, color, bornAt: now },
    ];
  }, []);

  const activePadTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (activePadTimerRef.current !== null) {
        window.clearTimeout(activePadTimerRef.current);
        activePadTimerRef.current = null;
      }
    };
  }, []);

  const handleLaneTap = useCallback(
    (lane: RhythmLane) => {
      if (state.phase !== 'playing' || finishedDispatchedRef.current) return;
      const now = performance.now();
      const elapsedMs = now - runStartMsRef.current;
      laneFlashAtRef.current[lane] = now;
      setActivePad(lane);
      if (activePadTimerRef.current !== null) {
        window.clearTimeout(activePadTimerRef.current);
      }
      activePadTimerRef.current = window.setTimeout(() => {
        activePadTimerRef.current = null;
        setActivePad((cur) => (cur === lane ? null : cur));
      }, 110);

      // Find closest unresolved note in this lane within hit window
      let bestNote: RhythmNote | null = null;
      let bestAbsDelta = Infinity;
      for (const note of notes) {
        if (note.lane !== lane) continue;
        if (resolvedSetRef.current.has(note.id)) continue;
        const absDelta = Math.abs(elapsedMs - note.timeMs);
        if (absDelta <= GREAT_WINDOW_MS && absDelta < bestAbsDelta) {
          bestAbsDelta = absDelta;
          bestNote = note;
        }
      }

      if (!bestNote) {
        // Gentle ghost tap chime feedback without harsh penalty
        if (soundEnabledRef.current) {
          soundManager.playReaction();
        }
        return;
      }

      resolvedSetRef.current.add(bestNote.id);
      const isPerfect = bestAbsDelta <= PERFECT_WINDOW_MS;
      const st = statsRef.current;
      st.combo += 1;
      if (st.combo > st.maxCombo) st.maxCombo = st.combo;
      if (isPerfect) {
        st.perfects += 1;
        st.score += computeRhythmHitPoints('perfect', st.combo);
        spawnPopup(lane, 'PERFECT! ✨', '#FDE047');
        triggerHaptic('light');
      } else {
        st.greats += 1;
        st.score += computeRhythmHitPoints('great', st.combo);
        spawnPopup(lane, 'GREAT! 💖', '#67E8F9');
        triggerHaptic('light');
      }
      st.processed = resolvedSetRef.current.size;

      if (soundEnabledRef.current) {
        playMusicalNoteChime(bestNote.freqHz, isPerfect ? 'perfect' : 'great');
      }
      setLiveStats({ ...st });
    },
    [notes, spawnPopup, state.phase]
  );

  // Keyboard support: D / F / J / K + Arrow keys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'd' || key === 'arrowleft') {
        e.preventDefault();
        handleLaneTap(0);
      } else if (key === 'f' || key === 'arrowdown') {
        e.preventDefault();
        handleLaneTap(1);
      } else if (key === 'j' || key === 'arrowup') {
        e.preventDefault();
        handleLaneTap(2);
      } else if (key === 'k' || key === 'arrowright') {
        e.preventDefault();
        handleLaneTap(3);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleLaneTap]);

  // 60fps iOS Canvas 2D Loop (opaque { alpha: false }, clamped DPR, flat fast strokes)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let rafId = 0;
    let lastHudTickAt = 0;

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = getCanvas2DMaxDpr();
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH || !backdropRef.current) {
        canvas.width = targetW;
        canvas.height = targetH;
        backdropRef.current = buildHighwayBackdropCanvas(targetW, targetH, dpr);
      }
    };

    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(canvas);

    const drawFrame = (now: number) => {
      syncCanvasSize();
      const elapsedMs =
        state.phase === 'playing' ? now - runStartMsRef.current : songMeta.durationMs;

      // 1. Check auto-missed notes & simulate live Rival Bot progression
      if (state.phase === 'playing' && !finishedDispatchedRef.current) {
        let missedAny = false;
        for (const note of notes) {
          if (resolvedSetRef.current.has(note.id)) continue;
          if (elapsedMs - note.timeMs > MISS_AFTER_MS) {
            resolvedSetRef.current.add(note.id);
            statsRef.current.combo = 0;
            statsRef.current.misses += 1;
            statsRef.current.processed = resolvedSetRef.current.size;
            spawnPopup(note.lane, 'MISS', '#FB7185');
            missedAny = true;
          }
        }
        if (missedAny) {
          setLiveStats({ ...statsRef.current });
        }

        // Smooth live rival Bot simulation synced to elapsedMs
        const rival = rivalPlayerRef.current;
        if (rival?.isBot && botProcessedRef.current < notes.length) {
          let botUpdated = false;
          while (
            botProcessedRef.current < notes.length &&
            elapsedMs >= notes[botProcessedRef.current].timeMs + 25
          ) {
            const idx = botProcessedRef.current;
            botProcessedRef.current += 1;
            const hash = ((idx * 37 + 19) % 100) / 100;
            const bs = botStatsRef.current;
            if (hash < 0.62) {
              bs.combo += 1;
              bs.perfects += 1;
              bs.score += computeRhythmHitPoints('perfect', bs.combo);
              if (bs.combo > bs.maxCombo) bs.maxCombo = bs.combo;
            } else if (hash < 0.88) {
              bs.combo += 1;
              bs.greats += 1;
              bs.score += computeRhythmHitPoints('great', bs.combo);
              if (bs.combo > bs.maxCombo) bs.maxCombo = bs.combo;
            } else {
              bs.combo = 0;
              bs.misses += 1;
            }
            bs.processed = botProcessedRef.current;
            botUpdated = true;
          }
          if (botUpdated) {
            setBotLiveStats({ ...botStatsRef.current });
          }
        }

        // Periodic HUD progress bar update (~8Hz)
        if (now - lastHudTickAt > 125) {
          lastHudTickAt = now;
          const pct = Math.max(0, Math.min(100, Math.round((elapsedMs / songMeta.durationMs) * 100)));
          setSongProgressPct(pct);
        }

        // Throttled live network progress sync (~every 1100ms)
        if (now - lastReportAtRef.current > 1100 && myPlayerRef.current) {
          lastReportAtRef.current = now;
          const st = statsRef.current;
          void onActionRef.current({
            type: 'REPORT_PROGRESS',
            playerId: myPlayerRef.current.id,
            score: st.score,
            combo: st.combo,
            maxCombo: st.maxCombo,
            perfects: st.perfects,
            greats: st.greats,
            misses: st.misses,
            notesProcessed: st.processed,
          });
        }

        // Check song completion -> dispatch FINISH_SONG cleanly!
        if (
          elapsedMs >= songMeta.durationMs ||
          (resolvedSetRef.current.size >= notes.length &&
            elapsedMs >= (notes[notes.length - 1]?.timeMs ?? 0) + 480)
        ) {
          finishedDispatchedRef.current = true;
          setSongProgressPct(100);
          const st = statsRef.current;
          const me = myPlayerRef.current;
          if (me) {
            void onActionRef.current({
              type: 'FINISH_SONG',
              playerId: me.id,
              score: st.score,
              combo: st.combo,
              maxCombo: st.maxCombo,
              perfects: st.perfects,
              greats: st.greats,
              misses: st.misses,
            });
          }
        }
      }

      // 2. Blit cached static highway backdrop (fast single drawImage!)
      if (backdropRef.current) {
        ctx.drawImage(backdropRef.current, 0, 0);
      } else {
        ctx.fillStyle = '#0D0B1E';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      const scaleX = canvas.width / STAGE_W;
      const scaleY = canvas.height / STAGE_H;
      ctx.save();
      ctx.scale(scaleX, scaleY);

      // 3. Lane tap glow beams (fast translucent fills)
      for (let i = 0; i < 4; i++) {
        const dt = now - laneFlashAtRef.current[i];
        if (dt >= 0 && dt < 160) {
          const alpha = (1 - dt / 160) * 0.34;
          const lx = HIGHWAY_X + i * LANE_W;
          ctx.fillStyle = LANE_VISUALS[i].color;
          ctx.globalAlpha = alpha;
          ctx.fillRect(lx + 4, 0, LANE_W - 8, HIT_LINE_Y + 24);
          ctx.globalAlpha = 1;
        }
      }

      // 4. Falling musical heart notes
      for (const note of notes) {
        if (resolvedSetRef.current.has(note.id)) continue;
        const timeUntilHit = note.timeMs - elapsedMs;
        if (timeUntilHit > APPROACH_MS || timeUntilHit < -MISS_AFTER_MS) continue;

        const progress = 1 - timeUntilHit / APPROACH_MS;
        const y = 16 + progress * (HIT_LINE_Y - 16);
        const cx = HIGHWAY_X + note.lane * LANE_W + LANE_W / 2;
        const lv = LANE_VISUALS[note.lane];
        drawHeartNote(ctx, cx, y, lv.color, lv.glow);
      }

      // 5. Hit expansion rings
      const activeRings: HitRing[] = [];
      for (const r of ringsRef.current) {
        const age = now - r.bornAt;
        if (age > 260) continue;
        activeRings.push(r);
        const t = age / 260;
        const cx = HIGHWAY_X + r.lane * LANE_W + LANE_W / 2;
        ctx.beginPath();
        ctx.arc(cx, HIT_LINE_Y, 22 + t * 24, 0, Math.PI * 2);
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.lineWidth = 3.5 * (1 - t * 0.5);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ringsRef.current = activeRings;

      // 6. Floating PERFECT / GREAT / MISS callouts
      const activePopups: ActivePopup[] = [];
      for (const p of popupsRef.current) {
        const age = now - p.bornAt;
        if (age > 480) continue;
        activePopups.push(p);
        const t = age / 480;
        const cx = HIGHWAY_X + p.lane * LANE_W + LANE_W / 2;
        const y = HIT_LINE_Y - 34 - t * 32;
        ctx.globalAlpha = Math.max(0, 1 - t * t);
        ctx.fillStyle = p.color;
        ctx.font = '900 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.text, cx, y);
        ctx.globalAlpha = 1;
      }
      popupsRef.current = activePopups;

      // 7. Lead-in countdown banner during first 1.2s
      if (state.phase === 'playing' && elapsedMs < 1150) {
        const label = elapsedMs < 380 ? '3' : elapsedMs < 760 ? '2' : '1 · GÕ NHỊP!';
        ctx.fillStyle = 'rgba(13, 11, 30, 0.72)';
        drawRoundedRectPath(ctx, STAGE_W / 2 - 72, STAGE_H / 2 - 26, 144, 52, 18);
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.font = '900 22px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, STAGE_W / 2, STAGE_H / 2);
      }

      // 8. Live Combo badge inside top-center of highway
      if (statsRef.current.combo >= 2 && state.phase === 'playing') {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.88)';
        drawRoundedRectPath(ctx, STAGE_W / 2 - 58, 12, 116, 26, 13);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`🔥 COMBO ×${statsRef.current.combo}`, STAGE_W / 2, 25);
      }

      ctx.restore();

      if (state.phase === 'playing') {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [notes, songMeta.durationMs, spawnPopup, state.phase]);

  const handleSongSelect = (songId: RhythmSongId) => {
    if (!myPlayer) return;
    soundManager.playReaction();
    void onAction({ type: 'CHANGE_SONG', playerId: myPlayer.id, songId });
  };

  const handleRematch = (songId?: RhythmSongId) => {
    if (!myPlayer) return;
    soundManager.playCard();
    void onAction({ type: 'REMATCH', playerId: myPlayer.id, songId });
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore unsupported fullscreen
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !onSendChat) return;
    setChatInput('');
    void onSendChat(text);
  };

  // Display scores: live local score during play, authoritative state score at game_over
  const myScoreDisplay = state.phase === 'game_over' ? myPlayer?.score ?? 0 : liveStats.score;
  const rivalScoreDisplay =
    state.phase === 'game_over'
      ? rivalPlayer?.score ?? 0
      : rivalPlayer?.isBot
      ? botLiveStats.score
      : rivalPlayer?.score ?? 0;

  const myGradeInfo = computeRhythmGrade(
    state.phase === 'game_over' ? myPlayer?.perfects ?? 0 : liveStats.perfects,
    state.phase === 'game_over' ? myPlayer?.greats ?? 0 : liveStats.greats,
    state.phase === 'game_over' ? myPlayer?.misses ?? 0 : liveStats.misses
  );

  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'bear');
  const rivalAvatar = rivalPlayer ? getAvatarById(rivalPlayer.avatarId) : null;

  return (
    <GameChromeV3
      preset="neon_arena"
      celebrate={state.phase === 'game_over'}
      header={
        <div className="h-full px-2 sm:px-3 flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-1.5 min-w-0">
            {onBackToLobby && (
              <button
                type="button"
                onClick={() => void onBackToLobby()}
                className="px-2 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                title="Quay lại phòng chờ"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Phòng</span>
              </button>
            )}
            {onLeave && (
              <button
                type="button"
                onClick={onLeave}
                className="px-2 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
                title="Về Sảnh Chính"
              >
                <Home className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Sảnh</span>
              </button>
            )}
            <div className="flex items-center gap-1.5 min-w-0 ml-1">
              <Music className="w-4 h-4 text-pink-300 shrink-0" />
              <span className="font-black text-xs sm:text-sm truncate">
                {songMeta.emoji} {songMeta.title}
              </span>
              <span className="hidden md:inline-flex px-2 py-0.5 rounded-full bg-pink-500/25 border border-pink-300/35 text-[10px] font-black text-pink-100">
                {songMeta.bpm} BPM · {state.totalNotes} nốt
              </span>
            </div>
          </div>

          {/* Center live progress bar */}
          <div className="hidden sm:flex items-center gap-2 w-36 lg:w-48">
            <div className="flex-1 h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-pink-400 via-amber-300 to-sky-400 transition-all duration-150"
                style={{ width: `${songProgressPct}%` }}
              />
            </div>
            <span className="text-[10px] font-black tabular-nums text-pink-200 w-8 text-right">
              {songProgressPct}%
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
              aria-label="Hướng dẫn"
              title="Hướng dẫn"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            {onSendChat && (
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
                aria-label="Trò chuyện"
                title="Trò chuyện"
              >
                <MessageCircle className="w-3.5 h-3.5" />
              </button>
            )}
            {onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
                aria-label="Âm thanh"
                title="Âm thanh"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer hidden sm:flex"
              aria-label="Toàn màn hình"
              title="Toàn màn hình"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      }
    >
      {/* Main Landscape Zero-Scroll Layout: Left Highway + Pads, Right Score/Song HUD */}
      <div className="h-full w-full flex flex-row gap-2 p-1.5 sm:p-2.5 overflow-hidden bg-[#0E0A20] text-white">
        {/* Left/Main Column: Board (Canvas) + Controls (4 Thumb Pads) — SIBLING non-nested slots! */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 min-h-0">
          {/* Game Highway Board Slot */}
          <div
            data-ui-slot="board"
            className="flex-1 min-h-0 relative rounded-2xl border-2 border-pink-400/35 overflow-hidden bg-[#0D0B1E] shadow-xl"
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full block touch-none select-none"
              aria-label="Sân khấu Giai Điệu Đôi Ta"
            />

            {/* Game Over Rank Result Overlay */}
            {state.phase === 'game_over' && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/88 p-2 sm:p-3">
                <div className="w-full max-w-md rounded-2xl border-2 border-pink-400/50 bg-[#1B1233] p-3 sm:p-4 text-center space-y-2.5 shadow-2xl">
                  <div className="flex items-center justify-center gap-2">
                    <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-pink-500 text-white font-black text-2xl flex items-center justify-center shadow-lg">
                      {myGradeInfo.grade}
                    </span>
                    <div className="text-left">
                      <div className="text-[11px] font-extrabold text-pink-200 uppercase">
                        Hạng {myGradeInfo.grade} · Chính xác {myGradeInfo.accuracy}%
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-white leading-tight">
                        {myGradeInfo.emoji} {myGradeInfo.label}
                      </h3>
                    </div>
                  </div>

                  <p className="text-xs font-bold text-amber-200">{state.winReason}</p>

                  {/* Scoreboard Comparison */}
                  <div className="grid grid-cols-2 gap-2">
                    {state.players.map((p) => {
                      const av = getAvatarById(p.avatarId);
                      const isWinner = state.winnerId === p.id;
                      return (
                        <div
                          key={p.id}
                          className={`rounded-xl border p-2 text-left ${
                            isWinner
                              ? 'bg-amber-500/20 border-amber-400/60'
                              : 'bg-white/5 border-white/15'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-black">
                            <span className="truncate">
                              {av.emoji} {p.name}
                            </span>
                            {isWinner && <span>👑</span>}
                          </div>
                          <div className="text-lg font-black text-amber-300 tabular-nums">
                            {p.score}đ
                          </div>
                          <div className="text-[10px] font-bold text-slate-300">
                            ✨ {p.perfects} · 💖 {p.greats} · Combo ×{p.maxCombo}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleRematch()}
                      className="arcade-btn-3d flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-pink-500 to-amber-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Chơi Lại Bài Này
                    </button>
                    {onLeave && (
                      <button
                        type="button"
                        onClick={onLeave}
                        className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-xs cursor-pointer"
                      >
                        ← Sảnh
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 4 Huge Thumb-Friendly Tap Pads */}
          <div
            data-ui-slot="controls"
            className="shrink-0 grid grid-cols-4 gap-1.5 sm:gap-2 px-1 sm:px-3"
          >
            {LANE_VISUALS.map((lv) => {
              const pressed = activePad === lv.lane;
              return (
                <button
                  key={lv.lane}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleLaneTap(lv.lane);
                  }}
                  style={{
                    borderColor: lv.color,
                    background: pressed
                      ? lv.color
                      : `linear-gradient(180deg, ${lv.darkBg} 0%, #120B24 100%)`,
                  }}
                  className={`h-12 sm:h-14 rounded-2xl border-2 flex flex-col items-center justify-center select-none touch-none cursor-pointer transition-transform ${
                    pressed ? 'scale-95 text-slate-950' : 'text-white active:scale-95'
                  }`}
                  aria-label={`Gõ làn ${lv.keyLabel}`}
                >
                  <span className="text-base sm:text-lg leading-none">{lv.symbol}</span>
                  <span className="text-[10px] font-black tracking-wider opacity-90">
                    [{lv.keyLabel}]
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side HUD (Compact for 844×390 & 667×375 landscape) */}
        <aside className="w-[188px] sm:w-[228px] lg:w-[260px] shrink-0 h-full flex flex-col gap-1 min-h-0 overflow-hidden">
          {/* Live Score & Duel Race Card */}
          <div className="rounded-2xl border border-pink-300/25 bg-[#1B1335] p-1.5 sm:p-2 space-y-1 shrink-0">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-black text-pink-200">
              <span className="inline-flex items-center gap-1">
                <Trophy className="w-3 h-3 text-amber-300" />
                Đua Điểm Đôi Ta
              </span>
              <span className="text-amber-300 tabular-nums">
                {liveStats.processed}/{state.totalNotes}
              </span>
            </div>

            {/* My Score Bar */}
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[11px] font-black leading-tight">
                <span className="truncate">
                  {myAvatar.emoji} {myPlayer?.name ?? 'Bạn'}
                </span>
                <span className="text-pink-300 tabular-nums">{myScoreDisplay}đ</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-400 transition-all duration-150"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((myScoreDisplay / Math.max(1200, state.totalNotes * 140)) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Rival / Bot Score Bar */}
            {rivalPlayer && (
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-black leading-tight">
                  <span className="truncate">
                    {rivalAvatar?.emoji ?? '🤖'} {rivalPlayer.name}
                  </span>
                  <span className="text-sky-300 tabular-nums">{rivalScoreDisplay}đ</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-400 transition-all duration-150"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((rivalScoreDisplay / Math.max(1200, state.totalNotes * 140)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Mini Perfect / Great / Combo Pill Strip */}
            <div className="grid grid-cols-3 gap-1 pt-0.5 text-center">
              <div className="rounded-lg bg-amber-500/15 border border-amber-400/30 py-0.5">
                <div className="text-[8px] font-bold text-amber-200 leading-tight">PERFECT</div>
                <div className="text-[11px] font-black tabular-nums leading-tight">{liveStats.perfects}</div>
              </div>
              <div className="rounded-lg bg-sky-500/15 border border-sky-400/30 py-0.5">
                <div className="text-[8px] font-bold text-sky-200 leading-tight">GREAT</div>
                <div className="text-[11px] font-black tabular-nums leading-tight">{liveStats.greats}</div>
              </div>
              <div className="rounded-lg bg-rose-500/15 border border-rose-400/30 py-0.5">
                <div className="text-[8px] font-bold text-rose-200 flex items-center justify-center gap-0.5 leading-tight">
                  <Flame className="w-2.5 h-2.5" />
                  MAX
                </div>
                <div className="text-[11px] font-black tabular-nums leading-tight">×{liveStats.maxCombo}</div>
              </div>
            </div>
          </div>

          {/* 3-Song Picker Card */}
          <div className="flex-1 min-h-0 rounded-2xl border border-white/15 bg-[#16102B] p-1.5 flex flex-col gap-1 overflow-y-auto">
            <div className="text-[9px] font-black uppercase tracking-wider text-slate-300 px-0.5 leading-none">
              🎵 Chọn Giai Điệu
            </div>
            {RHYTHM_SONGS.map((song) => {
              const active = song.id === state.songId;
              return (
                <button
                  key={song.id}
                  type="button"
                  onClick={() => handleSongSelect(song.id)}
                  className={`w-full text-left rounded-xl border px-2 py-1 transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-pink-500/25 border-pink-400 text-white'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-black leading-tight">
                    <span className="truncate">
                      {song.emoji} {song.title}
                    </span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white/15 shrink-0 leading-none">
                      {song.noteCount}
                    </span>
                  </div>
                  <div className="text-[9px] font-semibold text-slate-300/85 truncate leading-tight">
                    {song.difficultyLabel} · {song.bpm} BPM
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Reactions Strip */}
          {onSendReaction && (
            <div className="shrink-0 rounded-xl border border-white/15 bg-[#16102B] px-1.5 py-1 flex items-center justify-between gap-1">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="flex-1 py-0.5 rounded-lg hover:bg-white/15 text-sm cursor-pointer"
                  aria-label={`Thả ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-pink-400/40 bg-[#1B1233] text-white p-4 space-y-2.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">🎵 Cách Chơi Giai Điệu Đôi Ta</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs font-semibold space-y-1.5 text-slate-200 list-disc pl-4">
              <li>Các nốt trái tim sẽ rơi xuống 4 làn màu tương ứng 4 phím gõ ở dưới.</li>
              <li>Chạm đúng lúc nốt chạm vạch hồng (hoặc bấm phím <b>D · F · J · K</b>) để phát giai điệu và ghi điểm <b>PERFECT! ✨</b>!</li>
              <li>Giữ chuỗi <b>Combo</b> liên tiếp để nhân thêm điểm thưởng và vượt điểm người thương!</li>
              <li>Thử sức cả 3 bản nhạc: 🌸 Vũ Điệu Anh Đào, 🌙 Đêm Sao Lấp Lánh và 🔥 Nhịp Tim Siêu Tốc!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Compact Chat Drawer */}
      {showChat && onSendChat && (
        <div className="fixed right-2 bottom-2 z-50 w-72 max-h-[75dvh] rounded-2xl border-2 border-pink-400/40 bg-[#1B1233] text-white shadow-2xl flex flex-col overflow-hidden">
          <div className="px-3 py-2 border-b border-white/15 flex items-center justify-between">
            <span className="font-black text-xs">💬 Trò Chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-[100px] max-h-44 overflow-y-auto p-2 space-y-1.5 text-xs">
            {(snapshot?.chat ?? []).slice(-20).map((m) => (
              <div key={m.id} className="rounded-lg bg-white/10 px-2 py-1">
                <span className="font-black text-pink-300">{m.senderName}: </span>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleChatSubmit} className="p-2 border-t border-white/15 flex gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Cổ vũ nhau nào..."
              className="flex-1 min-w-0 rounded-lg bg-white/10 border border-white/20 px-2 py-1 text-xs text-white outline-none"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-lg bg-pink-500 text-white font-bold cursor-pointer"
              aria-label="Gửi tin"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
