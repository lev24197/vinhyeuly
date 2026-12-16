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
  MAHJONG_GRID_COLS,
  MAHJONG_GRID_ROWS,
  MAHJONG_TOTAL_PAIRS,
  createMahjongBoard,
  findFreeMahjongPair,
  getFreeMahjongTileIds,
  getMahjongTileDef,
  matchMahjongPair,
  shuffleRemainingMahjongTiles,
  stepMahjongBotBoard,
  type MahjongBoard,
  type MahjongFreePair,
  type MahjongSolAction,
  type MahjongSolState,
  type MahjongTile,
} from '../../../../../packages/shared/src/games/mahjongsol/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { GameChromeV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface MahjongSolGameProps {
  snapshot: RoomSnapshot;
  state: MahjongSolState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MahjongSolAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  leftPercent: number;
}

interface CalloutRibbon {
  id: number;
  text: string;
  tone: 'emerald' | 'amber' | 'rose';
}

interface MatchBurst {
  id: number;
  row: number;
  col: number;
  layer: number;
  label: string;
}

interface RivalLiveStats {
  score: number;
  pairsMatched: number;
  maxCombo: number;
  shufflesUsed: number;
  cleared: boolean;
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function getAccentTextClass(accent: ReturnType<typeof getMahjongTileDef>['accent']): string {
  switch (accent) {
    case 'crimson':
      return 'text-rose-600';
    case 'sapphire':
      return 'text-blue-700';
    case 'emerald':
      return 'text-emerald-700';
    case 'jade':
      return 'text-teal-700';
    case 'magenta':
      return 'text-fuchsia-600';
  }
}

export function MahjongSolGame({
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
}: MahjongSolGameProps) {
  const [board, setBoard] = useState<MahjongBoard>(() => createMahjongBoard(state.dealSeed));
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [activeHint, setActiveHint] = useState<MahjongFreePair | null>(null);
  const [deadlocked, setDeadlocked] = useState(false);
  const [callout, setCallout] = useState<CalloutRibbon | null>(null);
  const [bursts, setBursts] = useState<MatchBurst[]>([]);
  const [timeLeftSec, setTimeLeftSec] = useState<number>(state.durationSec);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [rivalLive, setRivalLive] = useState<RivalLiveStats>({
    score: 0,
    pairsMatched: 0,
    maxCombo: 0,
    shufflesUsed: 0,
    cleared: false,
  });

  const boardRef = useRef<MahjongBoard>(board);
  const rivalBoardRef = useRef<MahjongBoard>(createMahjongBoard(state.dealSeed));
  const startedAtRef = useRef<number>(Date.now());
  const finishedSubmittedRef = useRef<boolean>(false);
  const calloutSeqRef = useRef<number>(1);
  const burstSeqRef = useRef<number>(1);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const confettiRoundRef = useRef<number>(0);
  const ribbonTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const transientTimersRef = useRef<Set<number>>(new Set());

  const scheduleTransientTimeout = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      transientTimersRef.current.delete(id);
      fn();
    }, delayMs);
    transientTimersRef.current.add(id);
    return id;
  }, []);

  boardRef.current = board;

  const me = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );

  const rivalBot = useMemo(
    () => state.players.find((p) => p.isBot && p.id !== me?.id) ?? null,
    [state.players, me?.id]
  );

  const myFinished =
    Boolean(me?.finished) || state.phase === 'game_over' || finishedSubmittedRef.current;

  const freeIdSet = useMemo(() => new Set(getFreeMahjongTileIds(board)), [board]);

  const showRibbon = useCallback((text: string, tone: 'emerald' | 'amber' | 'rose' = 'emerald') => {
    const id = calloutSeqRef.current++;
    setCallout({ id, text, tone });
    if (ribbonTimerRef.current !== null) {
      window.clearTimeout(ribbonTimerRef.current);
    }
    ribbonTimerRef.current = window.setTimeout(() => {
      ribbonTimerRef.current = null;
      setCallout((prev) => (prev && prev.id === id ? null : prev));
    }, 1450);
  }, []);

  const spawnMatchBursts = useCallback(
    (tileA: MahjongTile, tileB: MahjongTile, pointsDelta: number) => {
      const idA = burstSeqRef.current++;
      const idB = burstSeqRef.current++;
      const added: MatchBurst[] = [
        { id: idA, row: tileA.row, col: tileA.col, layer: tileA.layer, label: `+${pointsDelta}` },
        { id: idB, row: tileB.row, col: tileB.col, layer: tileB.layer, label: '✨' },
      ];
      setBursts((prev) => [...prev.slice(-4), ...added]);
      scheduleTransientTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== idA && b.id !== idB));
      }, 420);
    },
    [scheduleTransientTimeout]
  );

  // Track fullscreen changes & clear all pending timeouts cleanly on unmount
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    const timers = transientTimersRef.current;
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (ribbonTimerRef.current !== null) {
        window.clearTimeout(ribbonTimerRef.current);
        ribbonTimerRef.current = null;
      }
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
      for (const id of timers) {
        window.clearTimeout(id);
      }
      timers.clear();
    };
  }, []);

  // Reset local boards cleanly on new round / rematch
  const roundKey = `${state.roundNumber}:${state.dealSeed}`;
  useEffect(() => {
    const freshBoard = createMahjongBoard(state.dealSeed);
    setBoard(freshBoard);
    boardRef.current = freshBoard;
    rivalBoardRef.current = createMahjongBoard(state.dealSeed);
    startedAtRef.current = Date.now();
    finishedSubmittedRef.current = false;
    setTimeLeftSec(state.durationSec);
    setSelectedTileId(null);
    setActiveHint(null);
    setDeadlocked(false);
    setBursts([]);
    setRivalLive({ score: 0, pairsMatched: 0, maxCombo: 0, shufflesUsed: 0, cleared: false });
  }, [roundKey, state.dealSeed, state.durationSec]);

  const submitFinish = useCallback(
    async (finalBoard: MahjongBoard, elapsedMs: number) => {
      if (finishedSubmittedRef.current || state.phase !== 'playing' || !me) return;
      finishedSubmittedRef.current = true;
      setBusy(true);
      try {
        if (rivalBot && (mode === 'local' || snapshot.hostId === myPlayerId)) {
          const rb = rivalBoardRef.current;
          if (rb.pairsMatched > 0 || rb.score > 0) {
            await onAction({
              type: 'REPORT_PROGRESS',
              playerId: rivalBot.id,
              score: rb.score,
              pairsMatched: rb.pairsMatched,
              maxCombo: rb.maxCombo,
              shufflesUsed: rb.shufflesUsed,
              elapsedMs,
              cleared: rb.completed,
            });
          }
        }
        await onAction({
          type: 'FINISH_MAHJONG',
          playerId: me.id,
          score: finalBoard.score,
          pairsMatched: finalBoard.pairsMatched,
          maxCombo: finalBoard.maxCombo,
          shufflesUsed: finalBoard.shufflesUsed,
          elapsedMs,
          cleared: finalBoard.completed,
        });
      } finally {
        setBusy(false);
      }
    },
    [me, mode, myPlayerId, onAction, rivalBot, snapshot.hostId, state.phase]
  );

  // Countdown clock during active play
  useEffect(() => {
    if (state.phase !== 'playing' || me?.finished) return;
    const timer = window.setInterval(() => {
      const elapsedMs = Date.now() - startedAtRef.current;
      const rem = Math.max(0, state.durationSec - Math.floor(elapsedMs / 1000));
      setTimeLeftSec(rem);
      if (rem <= 0 && !finishedSubmittedRef.current) {
        void submitFinish(boardRef.current, state.durationSec * 1000);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [me?.finished, state.durationSec, state.phase, submitFinish]);

  // Live parallel Rival Bot clearing its own 36-tile pyramid!
  useEffect(() => {
    if (state.phase !== 'playing' || !rivalBot || rivalBot.finished) return;
    const canDriveBot = mode === 'local' || snapshot.hostId === myPlayerId;
    if (!canDriveBot) return;

    const interval = window.setInterval(() => {
      const cur = rivalBoardRef.current;
      if (cur.completed || finishedSubmittedRef.current) return;
      const step = stepMahjongBotBoard(cur);
      rivalBoardRef.current = step.board;

      if (step.moved) {
        const nextStats: RivalLiveStats = {
          score: step.board.score,
          pairsMatched: step.board.pairsMatched,
          maxCombo: step.board.maxCombo,
          shufflesUsed: step.board.shufflesUsed,
          cleared: step.board.completed,
        };
        setRivalLive(nextStats);

        if (
          step.board.completed ||
          step.board.pairsMatched !== cur.pairsMatched
        ) {
          void onAction({
            type: 'REPORT_PROGRESS',
            playerId: rivalBot.id,
            score: nextStats.score,
            pairsMatched: nextStats.pairsMatched,
            maxCombo: nextStats.maxCombo,
            shufflesUsed: nextStats.shufflesUsed,
            elapsedMs: Date.now() - startedAtRef.current,
            cleared: nextStats.cleared,
          });
        }
      }
    }, 2150);

    return () => window.clearInterval(interval);
  }, [mode, myPlayerId, onAction, rivalBot, snapshot.hostId, state.phase, roundKey]);

  // Celebration confetti when match finishes and I win
  useEffect(() => {
    if (
      state.phase === 'game_over' &&
      state.winnerId === myPlayerId &&
      confettiRoundRef.current !== state.roundNumber
    ) {
      confettiRoundRef.current = state.roundNumber;
      soundManager.playWin();
      confetti({ particleCount: 58, spread: 70, origin: { y: 0.6 } });
    }
  }, [myPlayerId, state.phase, state.roundNumber, state.winnerId]);

  // Floating emoji reactions
  useEffect(() => {
    const reactions: ReactionEvent[] = snapshot.recentReactions ?? [];
    for (const r of reactions) {
      if (seenReactionIdsRef.current.has(r.id)) continue;
      seenReactionIdsRef.current.add(r.id);
      soundManager.playReaction();
      const id = r.id;
      const leftPercent = 18 + Math.random() * 64;
      setFloatingReactions((prev) => [...prev.slice(-6), { id, emoji: r.emoji, leftPercent }]);
      scheduleTransientTimeout(() => {
        setFloatingReactions((prev) => prev.filter((item) => item.id !== id));
      }, 2200);
    }
  }, [snapshot.recentReactions, scheduleTransientTimeout]);

  const handleTileClick = useCallback(
    (tile: MahjongTile) => {
      if (myFinished || tile.removed) return;

      if (!freeIdSet.has(tile.id)) {
        soundManager.playAlert();
        showRibbon('🔒 Quân này đang bị đè tầng trên hoặc kẹt 2 bên!', 'rose');
        return;
      }

      if (selectedTileId === tile.id) {
        setSelectedTileId(null);
        return;
      }

      if (!selectedTileId) {
        soundManager.playCardDeal();
        setSelectedTileId(tile.id);
        return;
      }

      const prevTile = boardRef.current.tiles.find((t) => t.id === selectedTileId);
      if (!prevTile || prevTile.removed) {
        setSelectedTileId(tile.id);
        return;
      }

      if (prevTile.kindId !== tile.kindId) {
        // Effortless quick switch to the newly tapped free tile!
        soundManager.playCardDeal();
        setSelectedTileId(tile.id);
        return;
      }

      // Attempt match!
      const res = matchMahjongPair(boardRef.current, prevTile.id, tile.id);
      if (!res.ok) {
        soundManager.playAlert();
        if (res.error) showRibbon(res.error, 'rose');
        setSelectedTileId(null);
        return;
      }

      setBoard(res.board);
      boardRef.current = res.board;
      setSelectedTileId(null);
      setActiveHint(null);
      spawnMatchBursts(prevTile, tile, res.pointsDelta);

      if (res.completedNow) {
        setDeadlocked(false);
        soundManager.playWin();
        confetti({ particleCount: 75, spread: 78, origin: { y: 0.56 } });
        showRibbon('🏆 PHÁ ĐẢO KIM TỰ THÁP 18/18 (+120Đ)!', 'amber');
        void submitFinish(res.board, Date.now() - startedAtRef.current);
        return;
      }

      if (res.combo >= 3) {
        soundManager.playCoin();
        showRibbon(`🔥 COMBO ×${res.combo} (+${res.pointsDelta}Đ)!`, 'amber');
      } else {
        soundManager.playCoin();
        const def = getMahjongTileDef(tile.kindId);
        showRibbon(`✨ Ghép ${def.glyph} +${res.pointsDelta}Đ!`, 'emerald');
      }

      // Check post-match deadlock once on click (zero render-time scan!)
      const hasNextPair = findFreeMahjongPair(res.board) !== null;
      setDeadlocked(!hasNextPair);
      if (!hasNextPair) {
        showRibbon('🔀 Hết cặp mở — bấm Xáo lại để mở thế bài mới!', 'amber');
      }

      if (me && !finishedSubmittedRef.current) {
        void onAction({
          type: 'REPORT_PROGRESS',
          playerId: me.id,
          score: res.board.score,
          pairsMatched: res.board.pairsMatched,
          maxCombo: res.board.maxCombo,
          shufflesUsed: res.board.shufflesUsed,
          elapsedMs: Date.now() - startedAtRef.current,
          cleared: res.board.completed,
        });
      }
    },
    [freeIdSet, me, myFinished, onAction, selectedTileId, showRibbon, spawnMatchBursts, submitFinish]
  );

  // On-Demand 💡 Gợi ý — ZERO render-time AI!
  const handleHint = useCallback(() => {
    if (myFinished) return;
    const pair = findFreeMahjongPair(boardRef.current);
    setActiveHint(pair);
    if (pair) {
      setDeadlocked(false);
      soundManager.playCard();
      showRibbon(`💡 Ghép cặp ${pair.glyph} (${pair.label})!`, 'emerald');
    } else {
      setDeadlocked(true);
      soundManager.playAlert();
      showRibbon('🔀 Không còn cặp mở — hãy bấm Xáo lại!', 'amber');
    }
  }, [myFinished, showRibbon]);

  // 🔀 Xáo lại — guaranteed solvable reshuffle!
  const handleShuffle = useCallback(() => {
    if (myFinished) return;
    const res = shuffleRemainingMahjongTiles(boardRef.current);
    if (!res.ok) {
      soundManager.playAlert();
      if (res.error) showRibbon(res.error, 'rose');
      return;
    }
    setBoard(res.board);
    boardRef.current = res.board;
    setSelectedTileId(null);
    setActiveHint(null);
    setDeadlocked(false);
    soundManager.playCardDeal();
    showRibbon('🔀 Đã xáo lại Kim Tự Tháp — cặp mở sẵn sàng!', 'emerald');
  }, [myFinished, showRibbon]);

  const handleFinishEarly = useCallback(() => {
    if (myFinished || busy) return;
    void submitFinish(boardRef.current, Date.now() - startedAtRef.current);
  }, [busy, myFinished, submitFinish]);

  const handleRematch = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      soundManager.playCardDeal();
      await onAction({ type: 'REMATCH', playerId: myPlayerId });
    } finally {
      setBusy(false);
    }
  }, [busy, myPlayerId, onAction]);

  const handleCopyInvite = useCallback(async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        copiedTimerRef.current = null;
        setCopiedInvite(false);
      }, 1800);
    } catch {
      // Clipboard blocked on non-HTTPS context
    }
  }, [customServerUrl, mode, snapshot.roomCode]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  }, []);

  const handleSendChatSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = chatInput.trim();
      if (!trimmed) return;
      setChatInput('');
      await onSendChat(trimmed);
    },
    [chatInput, onSendChat]
  );

  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId) ?? null
    : null;

  const activeTiles = useMemo(
    () =>
      board.tiles
        .filter((t) => !t.removed)
        .sort((a, b) => a.layer - b.layer || a.row - b.row || a.col - b.col),
    [board.tiles]
  );

  return (
    <GameChromeV3
      preset="casino_emerald"
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => void onBackToLobby()}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 transition cursor-pointer"
            title="Về phòng chờ"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Phòng</span>
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title="Về Hub"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#FFFDF5] border border-emerald-400 text-[10px] font-black text-rose-600 shadow-sm">
            中
          </span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-amber-100 truncate">
            <span className="md:hidden">Mạt Chược</span>
            <span className="hidden md:inline">Mạt Chược Xếp Tầng</span>
          </span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-black shrink-0 tabular-nums border ${
              timeLeftSec <= 15 && state.phase === 'playing'
                ? 'bg-rose-500/35 border-rose-300/75 text-rose-100 animate-pulse'
                : 'bg-emerald-500/35 border-amber-300/50 text-amber-100'
            }`}
          >
            ⏱ {formatClock(timeLeftSec)}
          </span>
          <span className="rounded-full bg-black/35 border border-emerald-300/40 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-100 shrink-0 tabular-nums">
            {board.pairsMatched}/{MAHJONG_TOTAL_PAIRS}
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
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 transition cursor-pointer"
              title="Sao chép link mời"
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
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title="Luật chơi"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title="Toàn màn hình"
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
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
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
      <div className="relative z-10 flex-1 min-h-0 flex flex-row gap-1.5 sm:gap-2.5 p-1 sm:p-2 overflow-hidden">
        {/* Floating Reactions Layer */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
          {floatingReactions.map((r) => (
            <span
              key={r.id}
              style={{ left: `${r.leftPercent}%` }}
              className="absolute bottom-6 text-2xl animate-bounce drop-shadow"
            >
              {r.emoji}
            </span>
          ))}
        </div>

        {/* LEFT/CENTER: Imperial-Jade Velvet 2-Layer Mahjong Pyramid */}
        <section
          data-ui-slot="board"
          className="relative flex-1 min-w-0 h-full flex flex-col rounded-2xl bg-[#06382C] border-2 border-amber-300/30 p-2 sm:p-3 [@media(max-height:460px)]:p-1.5 shadow-inner overflow-hidden"
        >
          {/* Decorative Imperial Corner Trim */}
          <div className="pointer-events-none absolute inset-1.5 rounded-xl border border-amber-300/15" />

          {/* 1.4s Zero-Blur Callout Ribbon */}
          {callout && (
            <div className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-30 max-w-[92%]">
              <div
                className={`rounded-full px-3 py-1 text-[11px] font-black shadow-lg border whitespace-nowrap truncate ${
                  callout.tone === 'rose'
                    ? 'bg-rose-950 border-rose-300 text-rose-100'
                    : callout.tone === 'amber'
                      ? 'bg-amber-950 border-amber-300 text-amber-100'
                      : 'bg-emerald-950 border-emerald-300 text-emerald-100'
                }`}
              >
                {callout.text}
              </div>
            </div>
          )}

          {/* Compact Top Status Bar Inside Velvet Felt */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-1 pb-1 text-[10px] font-bold text-emerald-100/85">
            <span className="truncate">
              🎋 Còn <b className="text-amber-200 tabular-nums">{board.remainingTiles}</b> quân ·{' '}
              <b className="text-emerald-300 tabular-nums">{freeIdSet.size}</b> quân mở
            </span>
            <span className="shrink-0 rounded-full bg-black/35 border border-amber-300/35 px-2 py-0.5 text-[10px] font-black text-amber-200 tabular-nums">
              {board.combo >= 2 ? `🔥 Combo ×${board.combo}` : `Điểm: ${board.score}đ`}
            </span>
          </div>

          {/* 2-Layer 3D-Stacked Mahjong Pyramid Stage (6 cols × 4 rows) */}
          <div className="flex-1 min-h-0 w-full flex items-center justify-center pl-2 pt-2 pr-1 pb-1">
            <div className="relative w-full h-full max-w-[540px] max-h-[360px]">
              {/* Subtle Felt Grid Guide */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-6 grid-rows-4 gap-1 opacity-20">
                {Array.from({ length: MAHJONG_GRID_COLS * MAHJONG_GRID_ROWS }).map((_, idx) => (
                  <div key={idx} className="rounded-lg border border-emerald-200/35" />
                ))}
              </div>

              {/* Layered 3D-Beveled Ivory-and-Jade Mahjong Tiles */}
              {activeTiles.map((tile) => {
                const def = getMahjongTileDef(tile.kindId);
                const isFree = freeIdSet.has(tile.id);
                const isSelected = selectedTileId === tile.id;
                const isHinted =
                  activeHint?.tileIdA === tile.id || activeHint?.tileIdB === tile.id;
                const isUpper = tile.layer === 1;
                const accentText = getAccentTextClass(def.accent);

                const leftPct = (tile.col / MAHJONG_GRID_COLS) * 100;
                const topPct = (tile.row / MAHJONG_GRID_ROWS) * 100;
                const widthPct = 100 / MAHJONG_GRID_COLS;
                const heightPct = 100 / MAHJONG_GRID_ROWS;

                return (
                  <div
                    key={tile.id}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`,
                      zIndex: isUpper ? 20 + tile.row : 10 + tile.row,
                    }}
                    className="absolute p-[2.5px] sm:p-[4px]"
                  >
                    <button
                      type="button"
                      data-mahjong-tile={tile.id}
                      data-mahjong-free={isFree ? 'true' : 'false'}
                      data-mahjong-layer={tile.layer}
                      data-mahjong-kind={tile.kindId}
                      disabled={myFinished}
                      onClick={() => handleTileClick(tile)}
                      className={`relative w-full h-full rounded-lg flex flex-col items-center justify-center transition-transform duration-150 select-none ${
                        isUpper
                          ? isSelected
                            ? '-translate-x-[5px] -translate-y-[9px] shadow-[6px_9px_0_rgba(2,24,18,0.75)]'
                            : '-translate-x-[5px] -translate-y-[6px] shadow-[5px_6px_0_rgba(2,24,18,0.72)]'
                          : isSelected
                            ? '-translate-y-[3px] shadow-[2px_5px_0_rgba(2,24,18,0.65)]'
                            : 'shadow-[2px_3px_0_rgba(2,24,18,0.55)]'
                      } ${
                        isFree
                          ? isHinted
                            ? 'bg-emerald-50 border-t-2 border-l-2 border-emerald-300 border-b-[5px] border-r-[4px] border-b-emerald-600 border-r-emerald-600 ring-2 ring-emerald-300 animate-pulse cursor-pointer'
                            : isSelected
                              ? 'bg-[#FFF5CC] border-t-2 border-l-2 border-amber-300 border-b-[5px] border-r-[4px] border-b-amber-600 border-r-amber-600 ring-2 ring-amber-300 cursor-pointer'
                              : isUpper
                                ? 'bg-[#FFFDF6] border-t-2 border-l-2 border-amber-200 border-b-[5px] border-r-[4px] border-b-teal-700 border-r-teal-700 hover:brightness-105 cursor-pointer'
                                : 'bg-[#FAF6EA] border-t border-l border-amber-200/80 border-b-[4px] border-r-[3px] border-b-emerald-800 border-r-emerald-800 hover:brightness-105 cursor-pointer'
                          : isUpper
                            ? 'bg-[#C9D8CE] border-t border-l border-emerald-100/50 border-b-[5px] border-r-[4px] border-b-emerald-950 border-r-emerald-950 opacity-75 cursor-not-allowed'
                            : 'bg-[#B9CBC0] border-t border-l border-emerald-100/35 border-b-[4px] border-r-[3px] border-b-emerald-950 border-r-emerald-950 opacity-65 cursor-not-allowed'
                      }`}
                      title={`${def.label} (${isFree ? 'Mở — chạm để chọn' : 'Đang bị chặn'})`}
                    >
                      {/* Top-left crisp index tag */}
                      <span
                        className={`absolute top-0.5 left-1 text-[8px] sm:text-[9px] font-black leading-none ${accentText} ${
                          isFree ? 'opacity-90' : 'opacity-55'
                        }`}
                      >
                        {def.cornerTag}
                      </span>

                      {/* Subtle upper-layer jade jewel indicator */}
                      {isUpper && (
                        <span className="absolute top-0.5 right-1 h-1.5 w-1.5 rounded-full bg-amber-400/90" />
                      )}

                      {/* Center Calligraphy Glyph */}
                      <span
                        className={`font-black leading-none tracking-tight ${
                          def.suitGroup === 'flower'
                            ? 'text-lg sm:text-2xl'
                            : 'text-[15px] sm:text-xl lg:text-2xl'
                        } ${accentText} ${isFree ? '' : 'opacity-65'}`}
                      >
                        {def.glyph}
                      </span>
                    </button>
                  </div>
                );
              })}

              {/* Golden Match Burst Particles */}
              {bursts.map((b) => (
                <div
                  key={b.id}
                  style={{
                    left: `${(b.col / MAHJONG_GRID_COLS) * 100}%`,
                    top: `${(b.row / MAHJONG_GRID_ROWS) * 100}%`,
                    width: `${100 / MAHJONG_GRID_COLS}%`,
                    height: `${100 / MAHJONG_GRID_ROWS}%`,
                    zIndex: 40,
                  }}
                  className="pointer-events-none absolute flex items-center justify-center"
                >
                  <div className="rounded-full bg-amber-400/90 border border-white px-2 py-0.5 text-[11px] font-black text-slate-950 shadow-lg animate-bounce">
                    {b.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* GAME OVER OVERLAY */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 z-30 bg-slate-950/80 flex items-center justify-center p-2">
              <div className="w-full max-w-[340px] rounded-2xl bg-[#042A21] border-2 border-amber-300/75 p-3 sm:p-4 text-center shadow-2xl">
                <div className="inline-flex items-center justify-center h-9 w-9 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 mb-1">
                  <Trophy className="h-5 w-5" />
                </div>
                <h3 className="text-sm sm:text-base font-black text-amber-100">
                  {winnerPlayer
                    ? `${winnerPlayer.name} Chiến Thắng!`
                    : 'Hòa Kịch Tính!'}
                </h3>
                <p className="text-[11px] text-emerald-100/90 mt-0.5">
                  {state.winReason ?? state.statusText}
                </p>
                <div className="mt-2 grid grid-cols-2 gap-1.5 text-left">
                  {state.players.map((p) => (
                    <div
                      key={p.id}
                      className={`rounded-xl border px-2 py-1.5 ${
                        p.id === state.winnerId
                          ? 'bg-amber-400/20 border-amber-300/70'
                          : 'bg-black/30 border-white/10'
                      }`}
                    >
                      <div className="text-[10px] font-bold text-white truncate">
                        {p.isBot ? '🤖' : getAvatarById(p.avatarId).emoji} {p.name}
                      </div>
                      <div className="text-xs font-black text-amber-200 tabular-nums">
                        {p.score}đ · {p.pairsMatched}/{MAHJONG_TOTAL_PAIRS} cặp
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRematch}
                  className="mt-2.5 w-full rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-3 py-1.5 text-xs font-black text-slate-950 shadow-md hover:brightness-105 active:scale-95 transition cursor-pointer"
                >
                  🔄 Chơi Ván Mới (Ván {state.roundNumber + 1})
                </button>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT SIDEBAR: Live Progress Race (X/18 Pairs), Controls, Reactions */}
        <aside
          data-ui-slot="controls"
          className="w-[168px] min-[740px]:w-[210px] lg:w-[258px] shrink-0 h-full flex flex-col gap-1 sm:gap-1.5 min-h-0 pb-0 [@media(min-height:520px)]:pb-11 overflow-hidden"
        >
          {/* Players & Live X/18 Progress Bars */}
          <div className="rounded-xl bg-[#042A21] border border-emerald-300/25 p-1.5 sm:p-2 flex flex-col gap-1.5 shrink-0">
            <div className="flex items-center justify-between text-[10px] font-extrabold text-emerald-200/85">
              <span>🏁 Đua 18 Cặp Bài</span>
              <span className="tabular-nums text-amber-200">Ván {state.roundNumber}</span>
            </div>

            {state.players.map((p) => {
              const isMe = p.id === myPlayerId;
              const isLiveRival = rivalBot && p.id === rivalBot.id;
              const liveScore = isMe
                ? Math.max(p.score, board.score)
                : isLiveRival
                  ? Math.max(p.score, rivalLive.score)
                  : p.score;
              const livePairs = isMe
                ? Math.max(p.pairsMatched, board.pairsMatched)
                : isLiveRival
                  ? Math.max(p.pairsMatched, rivalLive.pairsMatched)
                  : p.pairsMatched;
              const pct = Math.min(100, Math.round((livePairs / MAHJONG_TOTAL_PAIRS) * 100));
              const av = getAvatarById(p.avatarId);

              return (
                <div
                  key={p.id}
                  className={`rounded-lg border px-1.5 py-1 ${
                    isMe
                      ? 'bg-emerald-500/15 border-emerald-300/50'
                      : 'bg-black/30 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold">
                    <span className="truncate text-white">
                      {p.isBot ? '🤖' : av.emoji} {p.name}
                    </span>
                    <span className="shrink-0 font-black text-amber-200 tabular-nums">
                      {liveScore}đ
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <div className="flex-1 h-1.5 rounded-full bg-black/45 overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${
                          isMe ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      />
                    </div>
                    <span className="text-[9px] font-black text-emerald-100 tabular-nums shrink-0">
                      {livePairs}/{MAHJONG_TOTAL_PAIRS}
                      {p.finished ? ' ✅' : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Primary Controls: 💡 Gợi ý, 🔀 Xáo lại, 🏁 Chốt Điểm / 🔄 Ván Mới */}
          <div className="rounded-xl bg-[#042A21] border border-emerald-300/25 p-1.5 sm:p-2 flex flex-col gap-1 shrink-0">
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                data-mahjong-hint="true"
                disabled={myFinished}
                onClick={handleHint}
                className="rounded-lg bg-indigo-500/35 hover:bg-indigo-500/50 disabled:opacity-40 border border-indigo-300/60 px-1 min-[740px]:px-1.5 py-1.5 text-[10px] min-[740px]:text-[11px] font-black text-indigo-50 transition active:scale-95 cursor-pointer whitespace-nowrap"
              >
                💡 Gợi ý
              </button>
              <button
                type="button"
                data-mahjong-shuffle="true"
                disabled={myFinished || board.remainingTiles < 2}
                onClick={handleShuffle}
                className={`rounded-lg border px-1 min-[740px]:px-1.5 py-1.5 text-[10px] min-[740px]:text-[11px] font-black transition active:scale-95 whitespace-nowrap ${
                  deadlocked && !myFinished
                    ? 'bg-amber-400 hover:bg-amber-300 border-amber-100 text-slate-950 animate-pulse shadow cursor-pointer'
                    : 'bg-emerald-500/25 hover:bg-emerald-500/40 disabled:opacity-40 border-emerald-300/55 text-emerald-50 cursor-pointer'
                }`}
                title="Xáo lại các quân bài còn lại"
              >
                <span className="min-[740px]:hidden">🔀 Xáo</span>
                <span className="hidden min-[740px]:inline">🔀 Xáo lại</span>
              </button>
            </div>

            {state.phase === 'game_over' ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleRematch}
                className="w-full rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-2 py-1.5 text-[11px] font-black text-slate-950 shadow hover:brightness-105 active:scale-95 transition cursor-pointer"
              >
                🔄 Ván Mới
              </button>
            ) : (
              <button
                type="button"
                data-mahjong-finish="true"
                disabled={myFinished || busy}
                onClick={handleFinishEarly}
                className="w-full rounded-lg bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-40 border border-amber-300/50 px-2 py-1 text-[10px] sm:text-[11px] font-extrabold text-amber-100 transition active:scale-95 cursor-pointer"
              >
                {me?.finished ? '⏳ Đang chờ đối thủ...' : '🏁 Chốt Điểm'}
              </button>
            )}
          </div>

          {/* Active Hint / Quick Scoring Note */}
          <div className="flex-1 min-h-0 rounded-xl bg-black/25 border border-emerald-300/15 px-2 py-1.5 flex flex-col justify-between overflow-hidden">
            <div className="text-[9.5px] sm:text-[10.5px] text-emerald-100/90 leading-snug line-clamp-3">
              {activeHint ? (
                <span className="font-bold text-emerald-200">
                  💡 Chọn cặp <b>{activeHint.glyph}</b> ({activeHint.label}) đang phát sáng xanh!
                </span>
              ) : (
                <span>
                  Chạm 2 quân <b>giống nhau & không bị chặn</b> (thoáng tầng trên và thoáng ít nhất
                  1 bên trái/phải). Ghép liên tiếp nhận <b>Combo +5đ</b>, phá đảo <b>+120đ</b>!
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center justify-between text-[9px] text-emerald-200/70 tabular-nums">
              <span>Combo max: ×{board.maxCombo}</span>
              <span>Thắng: {state.matchWins[myPlayerId] ?? 0}</span>
            </div>
          </div>

          {/* Reactions + Chat Drawer Button */}
          <div className="shrink-0 rounded-xl bg-[#042A21] border border-emerald-300/25 p-1 flex items-center justify-between gap-1">
            <div className="flex items-center gap-0.5 overflow-hidden">
              {REACTION_EMOJIS.slice(0, 4).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="h-6 w-6 rounded-lg bg-white/10 hover:bg-white/20 text-xs flex items-center justify-center transition active:scale-90 cursor-pointer"
                  title={`Gửi ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowChat(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/40 px-2 py-1 text-[10px] font-bold text-emerald-100 transition cursor-pointer shrink-0"
              title="Mở chat"
            >
              <MessageCircleHeart className="h-3 w-3" />
              <span className="hidden min-[740px]:inline">Chat</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3">
          <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-2xl bg-[#042A21] border-2 border-emerald-300/50 p-4 text-emerald-50 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-black text-amber-200">
                🎋 Luật Chơi Mạt Chược Xếp Tầng
              </h2>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-white/10 p-1 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs text-emerald-100/90 leading-relaxed list-disc pl-4">
              <li>
                Kim tự tháp 2 tầng gồm <b>36 quân (18 cặp)</b> trên 9 mặt Mạt Chược kinh điển — cả
                2 người chơi cùng giải <b>một thế bài công bằng 100% có lời giải</b>!
              </li>
              <li>
                <b>Quân bài Mở (Sáng màu)</b> là quân <b>không bị đè bởi Tầng 2</b> và{' '}
                <b>thoáng ít nhất 1 bên Trái hoặc Phải</b>. Quân bị chặn sẽ tối màu hơn.
              </li>
              <li>
                Chạm 2 quân mở giống nhau để xóa cặp: <b>+25đ + thưởng Combo liên tiếp</b>!
              </li>
              <li>
                Phá đảo sạch cả <b>18/18 cặp</b> thưởng nóng <b>+120đ</b>! Nếu lỡ kẹt thế bài, bấm{' '}
                <b>🔀 Xáo lại</b> để mở ngay cặp mới.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat Drawer Modal */}
      {showChat && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3">
          <div className="w-full max-w-sm max-h-[85dvh] flex flex-col rounded-2xl bg-[#042A21] border-2 border-emerald-300/50 p-3 text-emerald-50 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black text-amber-200">💬 Trò chuyện ván đấu</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="rounded-lg bg-white/10 p-1 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-[120px] max-h-[200px] overflow-y-auto space-y-1.5 rounded-xl bg-black/30 p-2 text-xs">
              {(snapshot.chat ?? []).length === 0 ? (
                <p className="text-emerald-200/60 text-center py-6">Chưa có tin nhắn nào.</p>
              ) : (
                snapshot.chat.slice(-25).map((m) => (
                  <div key={m.id} className="leading-snug">
                    <span className="font-bold text-amber-200">{m.senderName}: </span>
                    <span className="text-emerald-50">{m.text}</span>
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
                maxLength={140}
                className="flex-1 rounded-lg bg-black/40 border border-emerald-300/30 px-2.5 py-1.5 text-xs text-white placeholder:text-emerald-200/50 focus:outline-none focus:border-emerald-300"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-400 px-2.5 py-1.5 text-slate-950 font-black hover:bg-emerald-300 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
