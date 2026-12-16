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
  SOLITAIRE_DECK_SIZE,
  SOLITAIRE_RANK_LABELS,
  SOLITAIRE_SUIT_ORDER_DISPLAY,
  SOLITAIRE_SUIT_SYMBOLS,
  autoCompleteSolitaireStep,
  canMoveCardToFoundation,
  canStackOnTableau,
  countLegalFoundationMoves,
  createSolitaireBoard,
  drawSolitaireStock,
  findBestSolitaireHint,
  formatSolitaireCard,
  isSolitaireRedSuit,
  moveSolitaireStack,
  moveSolitaireToFoundation,
  stepSolitaireBotBoard,
  type SolitaireBoard,
  type SolitaireCard,
  type SolitaireDuelAction,
  type SolitaireDuelState,
  type SolitaireHint,
  type SolitaireSuit,
  type SolitaireTableauSource,
} from '../../../../../packages/shared/src/games/solitaireduel/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RefreshCw,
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

export interface SolitaireDuelGameProps {
  snapshot: RoomSnapshot;
  state: SolitaireDuelState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: SolitaireDuelAction) => Promise<{ ok: boolean; error?: string }>;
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

interface RivalLiveStats {
  score: number;
  foundationCount: number;
  moves: number;
  cleared: boolean;
}

type SelectedCardSource = SolitaireTableauSource;

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function SolitaireDuelGame({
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
}: SolitaireDuelGameProps) {
  const [board, setBoard] = useState<SolitaireBoard>(() => createSolitaireBoard(state.dealSeed));
  const [selectedSource, setSelectedSource] = useState<SelectedCardSource | null>(null);
  const [activeHint, setActiveHint] = useState<SolitaireHint | null>(null);
  const [callout, setCallout] = useState<CalloutRibbon | null>(null);
  const [timeLeftSec, setTimeLeftSec] = useState<number>(state.durationSec);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [isCompactHeight, setIsCompactHeight] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 500 : true
  );
  const [rivalLive, setRivalLive] = useState<RivalLiveStats>({
    score: 0,
    foundationCount: 0,
    moves: 0,
    cleared: false,
  });

  const boardRef = useRef<SolitaireBoard>(board);
  const rivalBoardRef = useRef<SolitaireBoard>(createSolitaireBoard(state.dealSeed));
  const startedAtRef = useRef<number>(Date.now());
  const finishedSubmittedRef = useRef<boolean>(false);
  const autoCascadeTimerRef = useRef<number | null>(null);
  const calloutSeqRef = useRef<number>(1);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const confettiRoundRef = useRef<number>(0);

  boardRef.current = board;

  const me = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );

  const rivalBot = useMemo(
    () => state.players.find((p) => p.isBot && p.id !== me?.id) ?? null,
    [state.players, me?.id]
  );

  const myFinished = Boolean(me?.finished) || state.phase === 'game_over' || finishedSubmittedRef.current;
  const legalFoundationCount = useMemo(() => countLegalFoundationMoves(board), [board]);

  const showRibbon = useCallback((text: string, tone: 'emerald' | 'amber' | 'rose' = 'emerald') => {
    const id = calloutSeqRef.current++;
    setCallout({ id, text, tone });
    window.setTimeout(() => {
      setCallout((prev) => (prev && prev.id === id ? null : prev));
    }, 1450);
  }, []);

  // Track compact viewport height cleanly (mobile landscape 375-460px vs desktop 900px)
  useEffect(() => {
    const onResize = () => setIsCompactHeight(window.innerHeight <= 500);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Track fullscreen changes
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Reset local boards on new round / rematch seed
  const roundKey = `${state.roundNumber}:${state.dealSeed}`;
  useEffect(() => {
    if (autoCascadeTimerRef.current !== null) {
      window.clearTimeout(autoCascadeTimerRef.current);
      autoCascadeTimerRef.current = null;
    }
    const freshBoard = createSolitaireBoard(state.dealSeed);
    setBoard(freshBoard);
    boardRef.current = freshBoard;
    rivalBoardRef.current = createSolitaireBoard(state.dealSeed);
    startedAtRef.current = Date.now();
    finishedSubmittedRef.current = false;
    setTimeLeftSec(state.durationSec);
    setSelectedSource(null);
    setActiveHint(null);
    setRivalLive({ score: 0, foundationCount: 0, moves: 0, cleared: false });
  }, [roundKey, state.dealSeed, state.durationSec]);

  // Cleanup cascade timer on unmount
  useEffect(() => {
    return () => {
      if (autoCascadeTimerRef.current !== null) {
        window.clearTimeout(autoCascadeTimerRef.current);
      }
    };
  }, []);

  const submitFinish = useCallback(
    async (finalBoard: SolitaireBoard, elapsedMs: number) => {
      if (finishedSubmittedRef.current || state.phase !== 'playing' || !me) return;
      finishedSubmittedRef.current = true;
      setBusy(true);
      try {
        // Flush live Rival Bot progress right before finishing so bot score matches live bar!
        if (rivalBot && (mode === 'local' || snapshot.hostId === myPlayerId)) {
          const rb = rivalBoardRef.current;
          if (rb.moves > 0 || rb.score > 0 || rb.foundationCount > 0) {
            await onAction({
              type: 'REPORT_PROGRESS',
              playerId: rivalBot.id,
              score: rb.score,
              foundationCount: rb.foundationCount,
              moves: rb.moves,
              elapsedMs,
              cleared: rb.completed,
            });
          }
        }
        await onAction({
          type: 'FINISH_SOLITAIRE',
          playerId: me.id,
          score: finalBoard.score,
          foundationCount: finalBoard.foundationCount,
          moves: finalBoard.moves,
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

  // Live parallel Rival Bot stepping its real 28-card Mini-Klondike board!
  useEffect(() => {
    if (state.phase !== 'playing' || !rivalBot || rivalBot.finished) return;
    const canDriveBot = mode === 'local' || snapshot.hostId === myPlayerId;
    if (!canDriveBot) return;

    const interval = window.setInterval(() => {
      const cur = rivalBoardRef.current;
      if (cur.completed || finishedSubmittedRef.current) return;
      const step = stepSolitaireBotBoard(cur);
      rivalBoardRef.current = step.board;

      if (step.moved) {
        const nextStats: RivalLiveStats = {
          score: step.board.score,
          foundationCount: step.board.foundationCount,
          moves: step.board.moves,
          cleared: step.board.completed,
        };
        setRivalLive(nextStats);

        if (
          step.board.completed ||
          step.board.foundationCount !== cur.foundationCount ||
          step.board.moves % 3 === 0
        ) {
          void onAction({
            type: 'REPORT_PROGRESS',
            playerId: rivalBot.id,
            score: nextStats.score,
            foundationCount: nextStats.foundationCount,
            moves: nextStats.moves,
            elapsedMs: Date.now() - startedAtRef.current,
            cleared: nextStats.cleared,
          });
        }
      }
    }, 1450);

    return () => window.clearInterval(interval);
  }, [mode, myPlayerId, onAction, rivalBot, snapshot.hostId, state.phase, roundKey]);

  // Celebration confetti when match finishes and I win (or clear 28/28)
  useEffect(() => {
    if (
      state.phase === 'game_over' &&
      state.winnerId === myPlayerId &&
      confettiRoundRef.current !== state.roundNumber
    ) {
      confettiRoundRef.current = state.roundNumber;
      soundManager.playWin();
      confetti({ particleCount: 55, spread: 68, origin: { y: 0.62 } });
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
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((item) => item.id !== id));
      }, 2200);
    }
  }, [snapshot.recentReactions]);

  const applyLocalMoveResult = useCallback(
    (
      res: ReturnType<typeof moveSolitaireToFoundation>,
      options?: { silentError?: boolean }
    ): boolean => {
      if (!res.ok) {
        if (!options?.silentError && res.error) {
          soundManager.playAlert();
          showRibbon(res.error, 'rose');
        }
        return false;
      }

      setBoard(res.board);
      boardRef.current = res.board;
      setSelectedSource(null);
      setActiveHint(null);

      if (res.completedNow) {
        soundManager.playWin();
        confetti({ particleCount: 70, spread: 75, origin: { y: 0.58 } });
        showRibbon('🏆 PHÁ ĐẢO 28/28 (+100Đ)!', 'amber');
        void submitFinish(res.board, Date.now() - startedAtRef.current);
        return true;
      }

      if (res.movedToFoundation && res.flippedCard) {
        soundManager.playCoin();
        showRibbon(`✨ LÊN QUỸ & MỞ LÁ ÚP (+${res.pointsDelta}Đ)!`, 'amber');
      } else if (res.movedToFoundation) {
        soundManager.playCoin();
        showRibbon(`♠️ LÊN QUỸ +${res.pointsDelta}Đ!`, 'emerald');
      } else if (res.flippedCard) {
        soundManager.playCard();
        showRibbon(`✨ MỞ LÁ ÚP +${res.pointsDelta}Đ!`, 'emerald');
      } else {
        soundManager.playCardDeal();
      }

      if (me && !finishedSubmittedRef.current && (res.pointsDelta > 0 || res.board.moves % 3 === 0)) {
        void onAction({
          type: 'REPORT_PROGRESS',
          playerId: me.id,
          score: res.board.score,
          foundationCount: res.board.foundationCount,
          moves: res.board.moves,
          elapsedMs: Date.now() - startedAtRef.current,
          cleared: res.board.completed,
        });
      }

      return true;
    },
    [me, onAction, showRibbon, submitFinish]
  );

  const handleDrawStock = useCallback(() => {
    if (myFinished) return;
    const res = drawSolitaireStock(boardRef.current);
    applyLocalMoveResult(res);
  }, [applyLocalMoveResult, myFinished]);

  const trySmartAutoMove = useCallback(
    (source: SelectedCardSource): boolean => {
      const cur = boardRef.current;

      // 1. If single top card, try moving straight to Foundation first!
      const isTopCard =
        source.kind === 'waste' ||
        source.cardIndex === cur.tableau[source.col].length - 1;

      if (isTopCard) {
        const fSource =
          source.kind === 'waste'
            ? ({ kind: 'waste' } as const)
            : ({ kind: 'tableau', col: source.col } as const);
        const fRes = moveSolitaireToFoundation(cur, fSource);
        if (fRes.ok) {
          return applyLocalMoveResult(fRes, { silentError: true });
        }
      }

      // 2. Try best legal Tableau column (prefer non-empty descending stack first, then empty for 7)
      const leadCard =
        source.kind === 'waste'
          ? cur.waste[cur.waste.length - 1]
          : cur.tableau[source.col][source.cardIndex];
      if (!leadCard || !leadCard.faceUp) return false;

      const candidateCols: number[] = [];
      for (let col = 0; col < cur.tableau.length; col += 1) {
        if (source.kind === 'tableau' && source.col === col) continue;
        if (canStackOnTableau(leadCard, cur.tableau[col])) {
          // Avoid pointless moving of a bottom-of-column 7 into another empty column
          if (
            source.kind === 'tableau' &&
            source.cardIndex === 0 &&
            cur.tableau[col].length === 0
          ) {
            continue;
          }
          candidateCols.push(col);
        }
      }

      // Prefer non-empty destination over empty destination
      candidateCols.sort((a, b) => cur.tableau[b].length - cur.tableau[a].length);

      if (candidateCols.length > 0) {
        const tRes = moveSolitaireStack(cur, source, candidateCols[0]);
        if (tRes.ok) {
          return applyLocalMoveResult(tRes, { silentError: true });
        }
      }

      return false;
    },
    [applyLocalMoveResult]
  );

  const handleWasteClick = useCallback(() => {
    if (myFinished) return;
    const cur = boardRef.current;
    if (cur.waste.length === 0) return;

    if (selectedSource?.kind === 'waste') {
      setSelectedSource(null);
      return;
    }

    if (!trySmartAutoMove({ kind: 'waste' })) {
      soundManager.playCardDeal();
      setSelectedSource({ kind: 'waste' });
    }
  }, [myFinished, selectedSource, trySmartAutoMove]);

  const handleFoundationClick = useCallback(
    (suit: SolitaireSuit) => {
      if (myFinished) return;
      const cur = boardRef.current;

      // If a top card is explicitly selected, try sending it to this foundation
      if (selectedSource) {
        const isTop =
          selectedSource.kind === 'waste' ||
          selectedSource.cardIndex === cur.tableau[selectedSource.col].length - 1;
        if (isTop) {
          const card =
            selectedSource.kind === 'waste'
              ? cur.waste[cur.waste.length - 1]
              : cur.tableau[selectedSource.col][selectedSource.cardIndex];
          if (card && card.suit === suit) {
            const fRes = moveSolitaireToFoundation(
              cur,
              selectedSource.kind === 'waste'
                ? { kind: 'waste' }
                : { kind: 'tableau', col: selectedSource.col }
            );
            if (applyLocalMoveResult(fRes)) return;
          }
        }
      }

      // Otherwise check if any top card of tableau or waste legally fits this suit's foundation
      for (let col = 0; col < cur.tableau.length; col += 1) {
        const top = cur.tableau[col][cur.tableau[col].length - 1];
        if (top && top.suit === suit && canMoveCardToFoundation(top, cur.foundations[suit], suit)) {
          applyLocalMoveResult(moveSolitaireToFoundation(cur, { kind: 'tableau', col }));
          return;
        }
      }
      const wTop = cur.waste[cur.waste.length - 1];
      if (wTop && wTop.suit === suit && canMoveCardToFoundation(wTop, cur.foundations[suit], suit)) {
        applyLocalMoveResult(moveSolitaireToFoundation(cur, { kind: 'waste' }));
      }
    },
    [applyLocalMoveResult, myFinished, selectedSource]
  );

  const handleTableauColumnClick = useCallback(
    (targetCol: number) => {
      if (myFinished) return;
      const cur = boardRef.current;

      // If something is selected, try placing onto this column
      if (selectedSource) {
        const res = moveSolitaireStack(cur, selectedSource, targetCol);
        if (res.ok) {
          applyLocalMoveResult(res);
          return;
        }
        setSelectedSource(null);
      }

      // Empty column tap with nothing selected: pull a 7 from Waste if available
      if (cur.tableau[targetCol].length === 0) {
        const wasteTop = cur.waste[cur.waste.length - 1];
        if (wasteTop && canStackOnTableau(wasteTop, cur.tableau[targetCol])) {
          applyLocalMoveResult(moveSolitaireStack(cur, { kind: 'waste' }, targetCol));
        }
      }
    },
    [applyLocalMoveResult, myFinished, selectedSource]
  );

  const handleTableauCardClick = useCallback(
    (col: number, cardIndex: number) => {
      if (myFinished) return;
      const cur = boardRef.current;
      const card = cur.tableau[col]?.[cardIndex];
      if (!card || !card.faceUp) return;

      // If a card/stack is already selected from ANOTHER source, try dropping it onto this column first!
      if (selectedSource) {
        const isSame =
          selectedSource.kind === 'tableau' &&
          selectedSource.col === col &&
          selectedSource.cardIndex === cardIndex;
        if (isSame) {
          setSelectedSource(null);
          return;
        }
        const dropRes = moveSolitaireStack(cur, selectedSource, col);
        if (dropRes.ok) {
          applyLocalMoveResult(dropRes);
          return;
        }
      }

      // Smart 1-Tap auto-move for this tapped card/sub-stack!
      const source: SelectedCardSource = { kind: 'tableau', col, cardIndex };
      if (!trySmartAutoMove(source)) {
        soundManager.playCardDeal();
        setSelectedSource(source);
      }
    },
    [applyLocalMoveResult, myFinished, selectedSource, trySmartAutoMove]
  );

  // On-Demand Hint (`💡 Gợi ý`) — ZERO render-time AI!
  const handleHint = useCallback(() => {
    if (myFinished) return;
    const hint = findBestSolitaireHint(boardRef.current);
    setActiveHint(hint);
    if (hint) {
      soundManager.playCard();
      showRibbon(`💡 ${hint.reason}`, 'emerald');
    } else {
      soundManager.playAlert();
      showRibbon('Hết nước đi — bấm 🏁 Chốt Điểm để tính thắng thua!', 'amber');
    }
  }, [myFinished, showRibbon]);

  // Auto-Foundation button (`⚡ Lên Quỹ`) — immediate first move + smooth cascade!
  const handleAutoFoundation = useCallback(() => {
    if (myFinished) return;
    if (autoCascadeTimerRef.current !== null) {
      window.clearTimeout(autoCascadeTimerRef.current);
      autoCascadeTimerRef.current = null;
    }

    const first = autoCompleteSolitaireStep(boardRef.current, false);
    if (!applyLocalMoveResult(first)) return;

    const runCascade = () => {
      if (finishedSubmittedRef.current || boardRef.current.completed) return;
      const nextStep = autoCompleteSolitaireStep(boardRef.current, true);
      if (nextStep.ok) {
        applyLocalMoveResult(nextStep, { silentError: true });
        if (!nextStep.board.completed) {
          autoCascadeTimerRef.current = window.setTimeout(runCascade, 145);
        }
      }
    };

    if (!first.board.completed) {
      autoCascadeTimerRef.current = window.setTimeout(runCascade, 145);
    }
  }, [applyLocalMoveResult, myFinished]);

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
      window.setTimeout(() => setCopiedInvite(false), 1800);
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

  // Determine hint highlights for UI pulsing
  const isStockHinted = activeHint?.kind === 'draw_stock';
  const isWasteHinted =
    (activeHint?.kind === 'to_foundation' && activeHint.source.kind === 'waste') ||
    (activeHint?.kind === 'to_tableau' && activeHint.source.kind === 'waste');

  const isCardHintSource = (col: number, idx: number): boolean => {
    if (!activeHint) return false;
    if (activeHint.kind === 'to_foundation' && activeHint.source.kind === 'tableau') {
      return (
        activeHint.source.col === col && idx === board.tableau[col].length - 1
      );
    }
    if (activeHint.kind === 'to_tableau' && activeHint.source.kind === 'tableau') {
      return activeHint.source.col === col && idx >= activeHint.source.cardIndex;
    }
    return false;
  };

  const isColHintTarget = (col: number): boolean =>
    activeHint?.kind === 'to_tableau' && activeHint.targetCol === col;

  const isFoundationHintTarget = (suit: SolitaireSuit): boolean =>
    activeHint?.kind === 'to_foundation' && activeHint.targetSuit === suit;

  const isCardSelected = (col: number, idx: number): boolean =>
    selectedSource?.kind === 'tableau' &&
    selectedSource.col === col &&
    idx >= selectedSource.cardIndex;

  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId) ?? null
    : null;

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
          <span className="text-sm shrink-0">🃏</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-amber-100 truncate">
            <span className="md:hidden">Klondike</span>
            <span className="hidden md:inline">Xếp Bài Klondike</span>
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
            {board.foundationCount}/{SOLITAIRE_DECK_SIZE}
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

        {/* LEFT/CENTER: Emerald Casino Klondike Board */}
        <section
          data-ui-slot="board"
          className="relative flex-1 min-w-0 h-full flex flex-col gap-1 sm:gap-2 [@media(max-height:460px)]:gap-1 rounded-2xl bg-[#073B2E] border border-emerald-300/25 p-1.5 sm:p-2.5 [@media(max-height:460px)]:p-1.5 shadow-inner overflow-hidden"
        >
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

          {/* TOP ROW: Stock + Waste (Left) & 4 Suit Foundations (Right) */}
          <div className="shrink-0 flex items-center justify-between gap-1.5 sm:gap-2">
            {/* Stock & Waste */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Stock Pile */}
              <button
                type="button"
                data-solitaire-stock="true"
                disabled={myFinished}
                onClick={handleDrawStock}
                className={`relative w-[46px] h-[58px] sm:w-[60px] sm:h-[76px] [@media(max-height:460px)]:h-[58px] lg:w-[74px] lg:h-[94px] rounded-lg border-2 flex flex-col items-center justify-center transition active:scale-95 ${
                  isStockHinted
                    ? 'border-emerald-300 ring-2 ring-emerald-300 animate-pulse shadow-lg'
                    : 'border-amber-300/60'
                } ${
                  board.stock.length > 0
                    ? 'bg-gradient-to-br from-[#0F2C59] via-[#1B4278] to-[#0B2245] text-amber-200 cursor-pointer hover:brightness-110'
                    : board.waste.length > 0
                      ? 'bg-emerald-900/90 border-dashed border-emerald-300/70 text-emerald-200 cursor-pointer hover:bg-emerald-800/90'
                      : 'bg-black/25 border-dashed border-white/15 text-white/30 cursor-default'
                }`}
                title={
                  board.stock.length > 0
                    ? `Rút bài (${board.stock.length} lá)`
                    : board.waste.length > 0
                      ? 'Lật lại Bộ Rút'
                      : 'Hết Bộ Rút'
                }
              >
                {board.stock.length > 0 ? (
                  <>
                    <span className="text-sm sm:text-lg leading-none">◆</span>
                    <span className="mt-0.5 rounded-full bg-black/50 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-black text-amber-200 tabular-nums">
                      {board.stock.length}
                    </span>
                  </>
                ) : board.waste.length > 0 ? (
                  <>
                    <RefreshCw className="h-4 w-4 sm:h-5 sm:w-5" />
                    <span className="text-[8px] sm:text-[9px] font-extrabold mt-0.5">Lật lại</span>
                  </>
                ) : (
                  <span className="text-xs font-black">✓</span>
                )}
              </button>

              {/* Waste Pile */}
              <div className="relative w-[46px] h-[58px] sm:w-[60px] sm:h-[76px] [@media(max-height:460px)]:h-[58px] lg:w-[74px] lg:h-[94px]">
                {board.waste.length > 0 ? (
                  (() => {
                    const topWaste = board.waste[board.waste.length - 1];
                    const red = isSolitaireRedSuit(topWaste.suit);
                    const isSel = selectedSource?.kind === 'waste';
                    return (
                      <button
                        type="button"
                        data-solitaire-waste="true"
                        disabled={myFinished}
                        onClick={handleWasteClick}
                        className={`w-full h-full rounded-lg bg-[#FFFDF7] border-2 flex flex-col justify-between p-1 sm:p-1.5 shadow-md transition active:scale-95 cursor-pointer ${
                          isWasteHinted
                            ? 'border-emerald-400 ring-2 ring-emerald-300 animate-pulse'
                            : isSel
                              ? 'border-amber-400 ring-2 ring-amber-300 -translate-y-0.5'
                              : 'border-amber-200/90 hover:border-amber-300'
                        }`}
                        title={`Lá Mở: ${formatSolitaireCard(topWaste)}`}
                      >
                        <div
                          className={`flex items-center justify-between w-full text-[11px] sm:text-sm font-black leading-none ${
                            red ? 'text-rose-600' : 'text-slate-900'
                          }`}
                        >
                          <span>{SOLITAIRE_RANK_LABELS[topWaste.rank]}</span>
                          <span>{SOLITAIRE_SUIT_SYMBOLS[topWaste.suit]}</span>
                        </div>
                        <div
                          className={`text-center text-lg sm:text-2xl leading-none ${
                            red ? 'text-rose-600' : 'text-slate-900'
                          }`}
                        >
                          {SOLITAIRE_SUIT_SYMBOLS[topWaste.suit]}
                        </div>
                        <div className="text-[8px] font-bold text-slate-400 text-right leading-none tabular-nums">
                          {board.waste.length}
                        </div>
                      </button>
                    );
                  })()
                ) : (
                  <div
                    data-solitaire-waste="true"
                    className="w-full h-full rounded-lg border-2 border-dashed border-emerald-200/25 bg-black/20 flex flex-col items-center justify-center text-[9px] font-bold text-emerald-200/50 text-center px-0.5"
                  >
                    <span>Lá Mở</span>
                  </div>
                )}
              </div>
            </div>

            {/* 4 Suit Foundations (♠ ♥ ♦ ♣) */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {SOLITAIRE_SUIT_ORDER_DISPLAY.map((suit) => {
                const pile = board.foundations[suit];
                const topCard = pile[pile.length - 1];
                const red = isSolitaireRedSuit(suit);
                const hinted = isFoundationHintTarget(suit);
                const completeSuit = pile.length >= 7;

                return (
                  <button
                    key={suit}
                    type="button"
                    data-solitaire-foundation={suit}
                    disabled={myFinished}
                    onClick={() => handleFoundationClick(suit)}
                    className={`relative w-[46px] h-[58px] sm:w-[60px] sm:h-[76px] [@media(max-height:460px)]:h-[58px] lg:w-[74px] lg:h-[94px] rounded-lg border-2 flex flex-col justify-between p-1 sm:p-1.5 [@media(max-height:460px)]:p-1 transition active:scale-95 cursor-pointer ${
                      hinted
                        ? 'border-emerald-300 ring-2 ring-emerald-300 animate-pulse shadow-lg'
                        : completeSuit
                          ? 'border-amber-300 shadow-md'
                          : topCard
                            ? 'border-emerald-200/80'
                            : 'border-dashed border-emerald-200/35 hover:border-emerald-200/65'
                    } ${topCard ? 'bg-[#FFFDF7]' : 'bg-black/25'}`}
                    title={`Quỹ ${SOLITAIRE_SUIT_SYMBOLS[suit]} (${pile.length}/7)`}
                  >
                    {topCard ? (
                      <>
                        <div
                          className={`flex items-center justify-between w-full text-[11px] sm:text-sm font-black leading-none ${
                            red ? 'text-rose-600' : 'text-slate-900'
                          }`}
                        >
                          <span>{SOLITAIRE_RANK_LABELS[topCard.rank]}</span>
                          <span>{SOLITAIRE_SUIT_SYMBOLS[suit]}</span>
                        </div>
                        <div
                          className={`text-center text-lg sm:text-2xl leading-none ${
                            red ? 'text-rose-600' : 'text-slate-900'
                          }`}
                        >
                          {SOLITAIRE_SUIT_SYMBOLS[suit]}
                        </div>
                        <div className="flex items-center justify-end">
                          <span
                            className={`rounded px-1 text-[8px] sm:text-[9px] font-black leading-tight tabular-nums ${
                              completeSuit
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {completeSuit ? '✓ 7' : `${pile.length}/7`}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center">
                        <span
                          className={`text-lg sm:text-2xl leading-none ${
                            red ? 'text-rose-300/65' : 'text-emerald-100/55'
                          }`}
                        >
                          {SOLITAIRE_SUIT_SYMBOLS[suit]}
                        </span>
                        <span className="text-[8px] sm:text-[9px] font-bold text-emerald-100/45 mt-0.5">
                          A→7
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5 NON-SCROLLING TABLEAU COLUMNS */}
          <div className="flex-1 min-h-0 grid grid-cols-5 gap-1 sm:gap-2 overflow-hidden pt-0.5">
            {board.tableau.map((column, colIdx) => {
              const targetHinted = isColHintTarget(colIdx);
              const downStep = isCompactHeight
                ? column.length >= 8
                  ? 7
                  : 10
                : column.length >= 8
                  ? 11
                  : 14;
              const upStep = isCompactHeight
                ? column.length >= 9
                  ? 14
                  : column.length >= 7
                    ? 17
                    : 20
                : column.length >= 8
                  ? 22
                  : 27;

              let runningTop = 0;
              const cardTops = column.map((c, idx) => {
                const currentTop = runningTop;
                if (idx < column.length - 1) {
                  runningTop += c.faceUp ? upStep : downStep;
                }
                return currentTop;
              });

              return (
                <div
                  key={colIdx}
                  data-solitaire-col={colIdx}
                  onClick={() => handleTableauColumnClick(colIdx)}
                  className={`relative h-full min-h-0 rounded-xl border transition overflow-hidden ${
                    targetHinted
                      ? 'bg-emerald-500/20 border-emerald-300 ring-2 ring-emerald-300/80'
                      : 'bg-black/20 border-emerald-200/15'
                  }`}
                >
                  {column.length === 0 ? (
                    <div className="w-full h-full flex flex-col items-center justify-center text-emerald-200/40 select-none cursor-pointer">
                      <span className="text-base sm:text-xl font-black leading-none">7</span>
                      <span className="text-[8px] sm:text-[9px] font-bold mt-0.5">Trống</span>
                    </div>
                  ) : (
                    column.map((card: SolitaireCard, cardIdx: number) => {
                      const red = isSolitaireRedSuit(card.suit);
                      const isTopOfCol = cardIdx === column.length - 1;
                      const sel = isCardSelected(colIdx, cardIdx);
                      const hinted = isCardHintSource(colIdx, cardIdx);
                      const topPx = cardTops[cardIdx];

                      if (!card.faceUp) {
                        return (
                          <div
                            key={card.id}
                            style={{ top: `${topPx}px`, zIndex: cardIdx + 1 }}
                            className="absolute inset-x-0.5 sm:inset-x-1 h-[54px] sm:h-[70px] [@media(max-height:460px)]:h-[56px] lg:h-[88px] rounded-lg bg-gradient-to-br from-[#0F2C59] via-[#1B4278] to-[#0B2245] border border-amber-300/45 shadow-sm flex items-start justify-center pt-1 select-none"
                          >
                            <span className="text-[8px] text-amber-200/50 leading-none">◆</span>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={card.id}
                          type="button"
                          data-solitaire-card={card.id}
                          disabled={myFinished}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTableauCardClick(colIdx, cardIdx);
                          }}
                          style={{ top: `${topPx}px`, zIndex: cardIdx + 1 }}
                          className={`absolute inset-x-0.5 sm:inset-x-1 h-[54px] sm:h-[70px] [@media(max-height:460px)]:h-[56px] lg:h-[88px] rounded-lg bg-[#FFFDF7] border-2 px-1 sm:px-1.5 py-0.5 sm:py-1 [@media(max-height:460px)]:py-0.5 flex flex-col justify-between shadow-md transition text-left cursor-pointer ${
                            hinted
                              ? 'border-emerald-400 ring-2 ring-emerald-300 animate-pulse'
                              : sel
                                ? 'border-amber-400 ring-2 ring-amber-300 -translate-y-0.5'
                                : 'border-amber-200/90 hover:border-amber-300'
                          }`}
                        >
                          <div
                            className={`flex items-center justify-between w-full text-[11px] sm:text-sm font-black leading-none ${
                              red ? 'text-rose-600' : 'text-slate-900'
                            }`}
                          >
                            <span>{SOLITAIRE_RANK_LABELS[card.rank]}</span>
                            <span>{SOLITAIRE_SUIT_SYMBOLS[card.suit]}</span>
                          </div>
                          {isTopOfCol && (
                            <div
                              className={`text-center text-lg sm:text-2xl leading-none pb-0.5 ${
                                red ? 'text-rose-600' : 'text-slate-900'
                              }`}
                            >
                              {SOLITAIRE_SUIT_SYMBOLS[card.suit]}
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>

          {/* GAME OVER OVERLAY BANNER INSIDE BOARD */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 z-20 bg-slate-950/80 flex items-center justify-center p-2">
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
                        {p.score}đ · {p.foundationCount}/{SOLITAIRE_DECK_SIZE}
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

        {/* RIGHT SIDEBAR: Live Progress Race, Controls, Reactions */}
        <aside
          data-ui-slot="controls"
          className="w-[168px] min-[740px]:w-[210px] lg:w-[258px] shrink-0 h-full flex flex-col gap-1 sm:gap-1.5 min-h-0 pb-0 [@media(min-height:520px)]:pb-11 overflow-hidden"
        >
          {/* Players & Live X/28 Progress Bars (BOTH players always visible unclipped!) */}
          <div className="rounded-xl bg-[#042A21] border border-emerald-300/25 p-1.5 sm:p-2 flex flex-col gap-1.5 shrink-0">
            <div className="flex items-center justify-between text-[10px] font-extrabold text-emerald-200/85">
              <span>🏁 Đua Tốc Độ 28 Lá</span>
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
              const liveFound = isMe
                ? Math.max(p.foundationCount, board.foundationCount)
                : isLiveRival
                  ? Math.max(p.foundationCount, rivalLive.foundationCount)
                  : p.foundationCount;
              const pct = Math.min(100, Math.round((liveFound / SOLITAIRE_DECK_SIZE) * 100));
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
                      {liveFound}/{SOLITAIRE_DECK_SIZE}
                      {p.finished ? ' ✅' : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Primary Action Buttons: 💡 Gợi ý, ⚡ Lên Quỹ, 🏁 Chốt Điểm / 🔄 Ván Mới */}
          <div className="rounded-xl bg-[#042A21] border border-emerald-300/25 p-1.5 sm:p-2 flex flex-col gap-1 shrink-0">
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                data-solitaire-hint="true"
                disabled={myFinished}
                onClick={handleHint}
                className="rounded-lg bg-indigo-500/35 hover:bg-indigo-500/50 disabled:opacity-40 border border-indigo-300/60 px-1.5 py-1.5 text-[10px] sm:text-[11px] font-black text-indigo-50 transition active:scale-95 cursor-pointer whitespace-nowrap"
              >
                💡 Gợi ý
              </button>
              <button
                type="button"
                data-solitaire-auto="true"
                disabled={myFinished || legalFoundationCount === 0}
                onClick={handleAutoFoundation}
                className={`rounded-lg border px-1 min-[740px]:px-1.5 py-1.5 text-[10px] min-[740px]:text-[11px] font-black transition active:scale-95 whitespace-nowrap ${
                  legalFoundationCount > 0 && !myFinished
                    ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-200 text-slate-950 shadow cursor-pointer'
                    : 'bg-black/30 border-white/10 text-white/40 cursor-default'
                }`}
                title="Tự động đưa lá hợp lệ lên Quỹ"
              >
                <span className="min-[740px]:hidden">
                  ⚡ Quỹ{legalFoundationCount > 0 ? ` (${legalFoundationCount})` : ''}
                </span>
                <span className="hidden min-[740px]:inline">
                  ⚡ Lên Quỹ{legalFoundationCount > 0 ? ` (${legalFoundationCount})` : ''}
                </span>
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
                data-solitaire-finish="true"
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
                <span className="font-bold text-emerald-200">💡 {activeHint.reason}</span>
              ) : (
                <span>
                  Chạm lá bài để tự xếp <b>đỏ/đen giảm dần</b> hoặc lên 4 Quỹ <b>A→7</b>. Mở lá úp{' '}
                  <b>+10đ</b>, lên Quỹ <b>+15đ</b>, phá đảo <b>+100đ</b>!
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center justify-between text-[9px] text-emerald-200/70 tabular-nums">
              <span>Bước đi: {board.moves}</span>
              <span>
                Thắng: {state.matchWins[myPlayerId] ?? 0}
              </span>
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
                🃏 Luật Chơi Xếp Bài Klondike Tốc Độ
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
                Bộ bài rút gọn <b>28 lá (A → 7 × 4 chất)</b> chia thành 5 cột (1+2+3+4+5 = 15 lá) và
                13 lá Bộ Rút. Cả 2 người chơi cùng đua trên <b>cùng một thế bài công bằng</b>!
              </li>
              <li>
                <b>4 Quỹ chất (♠ ♥ ♦ ♣)</b>: xếp cùng chất tăng dần từ <b>A → 2 → ... → 7</b> (
                <b>+15đ/lá</b>).
              </li>
              <li>
                <b>5 Cột bài</b>: xếp <b>giảm dần và xen kẽ màu Đỏ / Đen</b> (ví dụ 6♥ lên 7♠). Cột
                trống chỉ nhận lá <b>7</b>. Mở được lá bài úp thưởng <b>+10đ</b>!
              </li>
              <li>
                Phá đảo đủ <b>28/28 lá</b> thưởng nóng <b>+100đ</b>! Hết {state.durationSec} giây
                hoặc bấm <b>🏁 Chốt Điểm</b> để phân thắng bại.
              </li>
              <li>
                Mẹo: Chạm trực tiếp bất kỳ lá bài mở nào để <b>tự động xếp nhanh 1 chạm</b>, hoặc
                bấm <b>💡 Gợi ý</b> / <b>⚡ Lên Quỹ</b> để bứt tốc!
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
