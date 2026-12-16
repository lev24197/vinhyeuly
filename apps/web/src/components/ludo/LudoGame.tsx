import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  LUDO_FINISH_PROGRESS,
  LUDO_HOME_COORDS,
  LUDO_HOME_ENTRY_PROGRESS,
  LUDO_SAFE_TRACK_INDICES,
  LUDO_SLOT_META,
  LUDO_SLOT_START_INDEX,
  LUDO_TRACK_COORDS,
  LUDO_YARD_COORDS,
  REACTION_EMOJIS,
  getAvatarById,
  getCurrentLudoPlayer,
  getLudoPlayer,
  getNextLudoBotAction,
  getTokenBoardCoord,
  getTrackIndexForToken,
  isSafeTrackIndex,
  type LudoAction,
  type LudoPlayer,
  type LudoSlot,
  type LudoState,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Dices,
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
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';
import { DiceRoller3D, GameTable3DBackdrop } from '../../three';
import { GraphicsQualityToggle } from '../shared/GraphicsQualityToggle';

export interface LudoGameProps {
  snapshot: RoomSnapshot;
  state: LudoState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: LudoAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const START_TRACK_SLOT_MAP: Record<number, LudoSlot> = {
  [LUDO_SLOT_START_INDEX[0]]: 0,
  [LUDO_SLOT_START_INDEX[1]]: 1,
  [LUDO_SLOT_START_INDEX[2]]: 2,
  [LUDO_SLOT_START_INDEX[3]]: 3,
};

const START_ARROW_ROTATION: Record<LudoSlot, number> = {
  0: 0, // right
  1: 90, // down
  2: 180, // left
  3: 270, // up
};

const HOME_ENTRY_MAP: Record<number, { slot: LudoSlot; rotation: number }> = {
  50: { slot: 0, rotation: 0 }, // into right
  11: { slot: 1, rotation: 90 }, // into down
  24: { slot: 2, rotation: 180 }, // into left
  37: { slot: 3, rotation: 270 }, // into up
};

const YARD_ORIGINS: Record<LudoSlot, { x: number; y: number }> = {
  0: { x: 0, y: 0 },
  1: { x: 9, y: 0 },
  2: { x: 9, y: 9 },
  3: { x: 0, y: 9 },
};

const FINISH_CLUSTER_OFFSETS: Record<LudoSlot, ReadonlyArray<readonly [number, number]>> = {
  0: [
    [-0.18, -0.3],
    [-0.18, 0.3],
    [0.14, -0.14],
    [0.14, 0.14],
  ],
  1: [
    [-0.3, -0.18],
    [0.3, -0.18],
    [-0.14, 0.14],
    [0.14, 0.14],
  ],
  2: [
    [0.18, -0.3],
    [0.18, 0.3],
    [-0.14, -0.14],
    [-0.14, 0.14],
  ],
  3: [
    [-0.3, 0.18],
    [0.3, 0.18],
    [-0.14, -0.14],
    [0.14, -0.14],
  ],
};

function getStackOffsets(count: number, index: number): readonly [number, number] {
  if (count <= 1) return [0, 0];
  if (count === 2) {
    return index === 0 ? [-0.22, -0.16] : [0.22, 0.16];
  }
  if (count === 3) {
    const tri: ReadonlyArray<readonly [number, number]> = [
      [0, -0.24],
      [-0.24, 0.2],
      [0.24, 0.2],
    ];
    return tri[index] ?? [0, 0];
  }
  const quad: ReadonlyArray<readonly [number, number]> = [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22],
  ];
  return quad[index % 4] ?? [0, 0];
}

function getMoveHint(
  state: LudoState,
  player: LudoPlayer,
  tokenIndex: number
): { label: string; toProgress: number; willKick: boolean; willFinish: boolean; isSafe: boolean } {
  const token = player.tokens[tokenIndex];
  const dice = state.lastDice ?? 0;
  const toProgress = token.progress === -1 ? 0 : token.progress + dice;
  const willFinish = toProgress === LUDO_FINISH_PROGRESS;

  let willKick = false;
  let isSafe = false;
  if (toProgress >= 0 && toProgress <= LUDO_HOME_ENTRY_PROGRESS) {
    const track = getTrackIndexForToken(player.slot, toProgress);
    if (track !== null) {
      isSafe = isSafeTrackIndex(track);
      if (!isSafe) {
        willKick = state.players.some(
          (opp) =>
            opp.id !== player.id &&
            opp.tokens.some(
              (t) =>
                t.progress >= 0 &&
                t.progress <= LUDO_HOME_ENTRY_PROGRESS &&
                getTrackIndexForToken(opp.slot, t.progress) === track
            )
        );
      }
    }
  }

  let label = `+${dice} ô`;
  if (willFinish) label = '🏁 Về đích!';
  else if (willKick) label = '💥 Đá ngựa!';
  else if (token.progress === -1) label = '🦄 Xuất chuồng';
  else if (token.progress <= LUDO_HOME_ENTRY_PROGRESS && toProgress > LUDO_HOME_ENTRY_PROGRESS)
    label = '🌈 Vào chuồng';
  else if (isSafe) label = '⭐ An toàn';

  return { label, toProgress, willKick, willFinish, isSafe };
}

export function LudoGame({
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
}: LudoGameProps) {
  const isHost = snapshot.hostId === myPlayerId;
  const [rightTab, setRightTab] = useState<'chat' | 'logs'>('chat');
  const [chatText, setChatText] = useState('');
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isRollingVisual, setIsRollingVisual] = useState(false);
  const [hoveredTokenIndex, setHoveredTokenIndex] = useState<number | null>(null);
  const [hintToken, setHintToken] = useState<{
    tokenIndex: number;
    text: string;
    key: number;
  } | null>(null);
  const [calloutRibbon, setCalloutRibbon] = useState<{
    text: string;
    tone: 'kick' | 'finish';
    key: number;
  } | null>(null);
  const [activeBanner, setActiveBanner] = useState<string | null>(null);
  const [animatedHop, setAnimatedHop] = useState<{
    playerId: string;
    tokenIndex: number;
    progress: number;
  } | null>(null);
  const [landingRipple, setLandingRipple] = useState<{
    leftPct: number;
    topPct: number;
    key: number;
  } | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const seenReactionIds = useRef<Set<string>>(
    new Set(snapshot.recentReactions.map((r) => r.id))
  );
  const prevRollKey = useRef<string>('');
  const prevMoveTs = useRef<number | null>(null);
  const prevWinnerId = useRef<string | null>(null);
  const diceRollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hopTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ribbonTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Follow active human automatically in local pass-and-play mode
  const actingPlayerId = useMemo(() => {
    if (mode !== 'local') return myPlayerId;
    const curr = getCurrentLudoPlayer(state);
    if (curr && !curr.isBot) return curr.id;
    return myPlayerId;
  }, [mode, myPlayerId, state]);

  const currentPlayer = getCurrentLudoPlayer(state);
  const actingPlayer = getLudoPlayer(state, actingPlayerId);
  const isMyTurn = currentPlayer.id === actingPlayerId;
  const canRollNow = state.phase === 'rolling' && isMyTurn;
  const canChooseToken = state.phase === 'choosing_move' && isMyTurn;

  // Map slots to players for board yard badges
  const playerBySlot = useMemo(() => {
    const map: Partial<Record<LudoSlot, LudoPlayer>> = {};
    for (const p of state.players) {
      map[p.slot] = p;
    }
    return map;
  }, [state.players]);

  // Clear hover preview & on-demand hint whenever phase changes
  useEffect(() => {
    if (!canChooseToken) {
      setHoveredTokenIndex(null);
      if (hintTimerRef.current) {
        clearTimeout(hintTimerRef.current);
        hintTimerRef.current = null;
      }
      setHintToken(null);
    }
  }, [canChooseToken]);

  // Sync fullscreen button state
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const latestRollLogId = useMemo(
    () => state.logs.find((l) => l.emoji === '🎲' || l.emoji === '😱')?.id ?? '',
    [state.logs]
  );

  // Clear dice roll, hop, hint, callout, toast & invite copy timers on unmount
  useEffect(() => {
    return () => {
      if (diceRollTimerRef.current) clearTimeout(diceRollTimerRef.current);
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      hopTimersRef.current.forEach(clearTimeout);
    };
  }, []);

  // Dismiss Rules modal cleanly via Escape key
  useEffect(() => {
    if (!showRulesModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowRulesModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRulesModal]);

  // Ensure rolling visual & hops always reset cleanly on game over or rematch/round reset
  useEffect(() => {
    if (state.phase === 'game_over' || state.lastDice === null) {
      if (diceRollTimerRef.current) {
        clearTimeout(diceRollTimerRef.current);
        diceRollTimerRef.current = null;
      }
      setIsRollingVisual(false);
    }
    if (state.lastMove === null) {
      hopTimersRef.current.forEach(clearTimeout);
      hopTimersRef.current = [];
      setAnimatedHop(null);
      setLandingRipple(null);
    }
  }, [state.phase, state.lastDice, state.round, state.lastMove]);

  // Dice roll tumble & sound (keyed strictly by unique roll log ID + ref timer so fast
  // MOVE_TOKEN clicks, consecutive 1/6 bonus rolls, or REMATCH can NEVER leave isRollingVisual stuck true!)
  useEffect(() => {
    if (!latestRollLogId || state.lastDice === null) {
      prevRollKey.current = latestRollLogId;
      return;
    }
    if (latestRollLogId === prevRollKey.current) return;
    prevRollKey.current = latestRollLogId;

    if (diceRollTimerRef.current) {
      clearTimeout(diceRollTimerRef.current);
    }
    soundManager.playDice();
    setIsRollingVisual(true);
    diceRollTimerRef.current = setTimeout(() => {
      diceRollTimerRef.current = null;
      setIsRollingVisual(false);
    }, 850);
  }, [latestRollLogId, state.lastDice]);

  // Tile-by-tile 220ms/step horse hop animation + landing ripple + move sounds
  useEffect(() => {
    if (!state.lastMove || state.lastMove.timestamp === prevMoveTs.current) return;
    prevMoveTs.current = state.lastMove.timestamp;

    hopTimersRef.current.forEach(clearTimeout);
    hopTimersRef.current = [];

    const move = state.lastMove;
    const mover = getLudoPlayer(state, move.playerId);

    if (move.kicked.length > 0) {
      soundManager.playBigHit();
      if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
      setCalloutRibbon({
        text: '💥 ĐÁ QUÂN ĐỐI THỦ!',
        tone: 'kick',
        key: move.timestamp,
      });
      ribbonTimerRef.current = setTimeout(() => {
        ribbonTimerRef.current = null;
        setCalloutRibbon(null);
      }, 1400);
    } else if (move.finished) {
      soundManager.playBigHit();
      if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
      setCalloutRibbon({
        text: '🏆 VỀ CHUỒNG!',
        tone: 'finish',
        key: move.timestamp,
      });
      ribbonTimerRef.current = setTimeout(() => {
        ribbonTimerRef.current = null;
        setCalloutRibbon(null);
      }, 1400);
    } else if (move.fromProgress === -1) {
      soundManager.playBuild();
    } else {
      soundManager.playReaction();
    }

    const triggerLanding = () => {
      setAnimatedHop(null);
      if (mover) {
        const [landRow, landCol] = getTokenBoardCoord(mover.slot, move.tokenIndex, move.toProgress);
        setLandingRipple({
          leftPct: ((landCol + 0.5) / 15) * 100,
          topPct: ((landRow + 0.5) / 15) * 100,
          key: move.timestamp,
        });
        const clearRipple = setTimeout(() => setLandingRipple(null), 950);
        hopTimersRef.current.push(clearRipple);
      }
    };

    if (move.fromProgress >= 0 && move.toProgress > move.fromProgress) {
      const steps: number[] = [];
      for (let p = move.fromProgress + 1; p <= move.toProgress; p++) {
        steps.push(p);
      }
      steps.forEach((prog, idx) => {
        const t = setTimeout(() => {
          setAnimatedHop({
            playerId: move.playerId,
            tokenIndex: move.tokenIndex,
            progress: prog,
          });
          if (idx === steps.length - 1) {
            const doneT = setTimeout(triggerLanding, 160);
            hopTimersRef.current.push(doneT);
          }
        }, idx * 220);
        hopTimersRef.current.push(t);
      });
    } else {
      triggerLanding();
    }
  }, [state.lastMove, state.players]);

  // Banner auto-fade toast
  useEffect(() => {
    if (!state.lastBanner) {
      setActiveBanner(null);
      return;
    }
    setActiveBanner(state.lastBanner);
    const t = setTimeout(() => setActiveBanner(null), 2600);
    return () => clearTimeout(t);
  }, [state.lastBanner, state.turnCount, state.lastMove?.timestamp]);

  // Victory confetti + fanfare
  useEffect(() => {
    if (state.phase === 'game_over' && state.winnerId && state.winnerId !== prevWinnerId.current) {
      prevWinnerId.current = state.winnerId;
      soundManager.playWin();
      try {
        confetti({
          particleCount: 110,
          spread: 78,
          origin: { y: 0.6 },
          colors: ['#F43F5E', '#F97316', '#10B981', '#3B82F6', '#FBBF24'],
        });
      } catch {
        // ignore headless env without canvas
      }
    } else if (state.phase !== 'game_over') {
      prevWinnerId.current = null;
    }
  }, [state.phase, state.winnerId]);

  // Floating emoji reactions
  useEffect(() => {
    const fresh: Array<ReactionEvent & { leftPct: number }> = [];
    for (const r of snapshot.recentReactions) {
      if (!seenReactionIds.current.has(r.id)) {
        seenReactionIds.current.add(r.id);
        fresh.push({
          ...r,
          leftPct: 16 + Math.floor(Math.random() * 68),
        });
      }
    }
    if (fresh.length === 0) return;
    soundManager.playReaction();
    setFloatingReactions((prev) => [...prev, ...fresh]);

    const timer = setTimeout(() => {
      const ids = new Set(fresh.map((f) => f.id));
      setFloatingReactions((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 2700);
    return () => clearTimeout(timer);
  }, [snapshot.recentReactions]);

  // Auto-scroll chat
  useEffect(() => {
    if (rightTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [snapshot.chat.length, rightTab]);

  const dispatchAction = async (action: LudoAction) => {
    const res = await onAction(action);
    if (!res.ok && res.error) {
      setToastError(res.error);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        toastTimerRef.current = null;
        setToastError(null);
      }, 2800);
    }
  };

  const handleRequestHint = () => {
    if (!canChooseToken || state.validTokenIndices.length === 0) return;
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }

    // Run Ludo Bot tactical scorer strictly on-demand using a shallow proxy state
    const proxyState: LudoState = {
      ...state,
      players: state.players.map((p) =>
        p.id === currentPlayer.id ? { ...p, isBot: true } : p
      ),
    };
    const rec = getNextLudoBotAction(proxyState);
    if (!rec || rec.type !== 'MOVE_TOKEN') return;

    soundManager.playReaction();
    const tokenIdx = rec.tokenIndex;
    const token = currentPlayer.tokens[tokenIdx];
    const hint = getMoveHint(state, currentPlayer, tokenIdx);
    const reason = hint.willFinish
      ? 'Về chuồng ghi điểm!'
      : hint.willKick
        ? 'Đá quân đối thủ về chuồng!'
        : token?.progress === -1
          ? 'Xuất chuồng ra đường đua!'
          : hint.isSafe
            ? 'Vào ô sao an toàn!'
            : hint.label;

    setHoveredTokenIndex(tokenIdx);
    setHintToken({
      tokenIndex: tokenIdx,
      text: `💡 Gợi ý: Ngựa #${tokenIdx + 1} — ${reason}`,
      key: Date.now(),
    });
    hintTimerRef.current = setTimeout(() => {
      hintTimerRef.current = null;
      setHintToken(null);
    }, 3500);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if unsupported
    }
  };

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore
    }
    setCopiedInvite(true);
    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = setTimeout(() => {
      copiedTimerRef.current = null;
      setCopiedInvite(false);
    }, 2000);
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    void onSendChat(chatText);
    setChatText('');
  };

  // Compute all rendered tokens with collision-free stack offsets
  const renderedTokens = useMemo(() => {
    interface RawItem {
      player: LudoPlayer;
      tokenIndex: number;
      progress: number;
      row: number;
      col: number;
      cellKey: string;
      isMovable: boolean;
      isLastMoved: boolean;
    }

    const items: RawItem[] = [];
    const groups = new Map<string, RawItem[]>();

    for (const player of state.players) {
      for (const token of player.tokens) {
        const displayProgress =
          animatedHop &&
          animatedHop.playerId === player.id &&
          animatedHop.tokenIndex === token.id
            ? animatedHop.progress
            : token.progress;
        const [row, col] = getTokenBoardCoord(player.slot, token.id, displayProgress);
        const cellKey =
          displayProgress === LUDO_FINISH_PROGRESS
            ? `finish_${player.slot}`
            : displayProgress === -1
            ? `yard_${player.slot}_${token.id}`
            : `${row},${col}`;

        const isMovable =
          canChooseToken &&
          player.id === currentPlayer.id &&
          state.validTokenIndices.includes(token.id);
        const isLastMoved =
          state.lastMove?.playerId === player.id && state.lastMove?.tokenIndex === token.id;

        const item: RawItem = {
          player,
          tokenIndex: token.id,
          progress: displayProgress,
          row,
          col,
          cellKey,
          isMovable,
          isLastMoved,
        };
        items.push(item);

        const bucket = groups.get(cellKey);
        if (bucket) bucket.push(item);
        else groups.set(cellKey, [item]);
      }
    }

    return items.map((item) => {
      const bucket = groups.get(item.cellKey) ?? [item];
      const idxInBucket = bucket.indexOf(item);
      let dx = 0;
      let dy = 0;
      let stacked = false;

      if (item.progress === LUDO_FINISH_PROGRESS) {
        const finishOffsets = FINISH_CLUSTER_OFFSETS[item.player.slot];
        const off = finishOffsets[idxInBucket % finishOffsets.length];
        dx = off[0];
        dy = off[1];
        stacked = bucket.length > 1;
      } else if (bucket.length > 1) {
        const off = getStackOffsets(bucket.length, idxInBucket);
        dx = off[0];
        dy = off[1];
        stacked = true;
      }

      const leftPct = ((item.col + 0.5 + dx) / 15) * 100;
      const topPct = ((item.row + 0.5 + dy) / 15) * 100;

      return {
        ...item,
        leftPct,
        topPct,
        stacked,
      };
    });
  }, [state.players, state.validTokenIndices, state.lastMove, canChooseToken, currentPlayer.id, animatedHop]);

  // Preview target destination cell when hovering a movable horse
  const previewTarget = useMemo(() => {
    if (!canChooseToken || hoveredTokenIndex === null) return null;
    if (!state.validTokenIndices.includes(hoveredTokenIndex)) return null;
    const hint = getMoveHint(state, currentPlayer, hoveredTokenIndex);
    const [row, col] = getTokenBoardCoord(currentPlayer.slot, hoveredTokenIndex, hint.toProgress);
    return {
      row,
      col,
      hint,
      leftPct: ((col + 0.5) / 15) * 100,
      topPct: ((row + 0.5) / 15) * 100,
    };
  }, [canChooseToken, hoveredTokenIndex, state, currentPlayer]);

  const winnerPlayer = state.winnerId ? getLudoPlayer(state, state.winnerId) : undefined;
  const rankedPlayers = useMemo(() => {
    return [...state.players].sort((a, b) => {
      if (a.id === state.winnerId) return -1;
      if (b.id === state.winnerId) return 1;
      if (b.finishedCount !== a.finishedCount) return b.finishedCount - a.finishedCount;
      const progA = a.tokens.reduce((s, t) => s + Math.max(0, t.progress + 1), 0);
      const progB = b.tokens.reduce((s, t) => s + Math.max(0, t.progress + 1), 0);
      return progB - progA;
    });
  }, [state.players, state.winnerId]);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col">
      <GameTable3DBackdrop
        preset="pastel_sakura"
        celebrate={state.phase === 'game_over'}
      />

      {/* Compact Top Bar */}
      <header
        data-ui-slot="header"
        data-ui-label="Thanh Tiêu Đề"
        className="relative h-10 sm:h-12 [@media(max-height:460px)]:h-9 shrink-0 z-30 bg-[#FFF8F3] border-b border-rose-200/80 px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-2"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="p-1.5 sm:p-2 [@media(max-height:460px)]:p-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
            title="Rời phòng"
            aria-label="Rời phòng"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <div className="font-black text-xs sm:text-base [@media(max-height:460px)]:text-xs text-[#2D1B2E] truncate flex items-center gap-1.5">
            <span>
              🦄 <span className="min-[740px]:hidden">Cờ Cá Ngựa</span>
              <span className="hidden min-[740px]:inline">Cờ Cá Ngựa Hẹn Hò</span>
            </span>
            <span className="text-[10px] sm:text-xs font-black px-1.5 sm:px-2 py-0.5 rounded-lg bg-rose-100 text-rose-600 shrink-0">
              #{snapshot.roomCode}
            </span>
            <span className="hidden md:inline-flex text-[10px] sm:text-xs font-extrabold px-2 py-0.5 rounded-lg bg-amber-100/80 text-amber-700 shrink-0">
              Ván {state.round}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {mode === 'local' && actingPlayer && (
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800">
              {getAvatarById(actingPlayer.avatarId).emoji} {actingPlayer.name}
            </span>
          )}

          {connectionStatus === 'reconnecting' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 animate-pulse">
              Đang nối lại...
            </span>
          )}

          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1 px-2 py-1 sm:py-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 font-extrabold text-[11px] transition cursor-pointer"
              title="Chép link mời bạn chơi"
              aria-label="Sao chép link mời bạn chơi"
            >
              {copiedInvite ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">{copiedInvite ? 'Đã chép' : 'Link mời'}</span>
            </button>
          )}

          <GraphicsQualityToggle compact />

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            className="hidden md:inline-flex p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 transition cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            title="Luật chơi Cờ Cá Ngựa"
            aria-label="Luật chơi Cờ Cá Ngựa"
            className="p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200 text-slate-600 hover:bg-rose-50 transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="p-1.5 sm:p-2 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Error Toast */}
      {toastError && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-2xl bg-red-600 text-white font-extrabold text-xs shadow-xl animate-pop-in"
        >
          ⚠️ {toastError}
        </div>
      )}

      {/* Main Landscape Row: Square 15x15 Board + Right Controls/Chat Rail */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-row gap-2 sm:gap-4 p-1.5 sm:p-3 overflow-hidden">
        {/* Left/Center: 15x15 Pastel Ludo Board */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="flex-1 min-w-0 h-full flex items-center justify-center relative"
        >
          <div className="relative h-full max-h-full aspect-square max-w-full rounded-2xl sm:rounded-3xl bg-white shadow-xl shadow-rose-200/50 border-[3px] sm:border-4 border-rose-200/90 overflow-hidden select-none">
            {/* 15x15 Vector Board */}
            <svg
              viewBox="0 0 15 15"
              className="w-full h-full block"
              aria-label="Bàn cờ Cờ Cá Ngựa 15x15"
            >
              {/* Warm Ivory Canvas */}
              <rect x="0" y="0" width="15" height="15" fill="#FFFDF9" />

              {/* 52 Outer Track Squares */}
              {LUDO_TRACK_COORDS.map(([row, col], trackIdx) => {
                const startSlot = START_TRACK_SLOT_MAP[trackIdx];
                const isSafe = LUDO_SAFE_TRACK_INDICES.includes(
                  trackIdx as (typeof LUDO_SAFE_TRACK_INDICES)[number]
                );
                const homeEntry = HOME_ENTRY_MAP[trackIdx];

                let fill = '#FFFDFB';
                if (startSlot !== undefined) {
                  fill = LUDO_SLOT_META[startSlot].accentHex;
                } else if (isSafe) {
                  fill = '#FEF9C3';
                }

                return (
                  <g key={`track_${trackIdx}`}>
                    <rect
                      x={col}
                      y={row}
                      width="1"
                      height="1"
                      fill={fill}
                      stroke="#EED9D3"
                      strokeWidth="0.045"
                    />
                    {/* Start Square Directional Chevron + Star */}
                    {startSlot !== undefined && (
                      <g
                        transform={`translate(${col + 0.5} ${row + 0.5}) rotate(${START_ARROW_ROTATION[startSlot]})`}
                      >
                        <path
                          d="M-0.24 -0.18 L0.18 0 L-0.24 0.18 L-0.12 0 Z"
                          fill="#FFFFFF"
                          opacity="0.92"
                        />
                      </g>
                    )}
                    {/* Golden Safe Star Icon on Non-Start Safe Squares */}
                    {isSafe && startSlot === undefined && (
                      <path
                        d="M0,-0.34 L0.095,-0.11 L0.34,-0.1 L0.15,0.06 L0.21,0.31 L0,0.17 L-0.21,0.31 L-0.15,0.06 L-0.34,-0.1 L-0.095,-0.11 Z"
                        transform={`translate(${col + 0.5} ${row + 0.5})`}
                        fill="#F59E0B"
                        stroke="#D97706"
                        strokeWidth="0.03"
                      />
                    )}
                    {/* Tiny Safe Star Corner Mark on Start Squares */}
                    {startSlot !== undefined && (
                      <circle
                        cx={col + 0.8}
                        cy={row + 0.2}
                        r="0.1"
                        fill="#FDE68A"
                        opacity="0.95"
                      />
                    )}
                    {/* Home-Entry Inward Guide Arrow */}
                    {homeEntry && (
                      <g
                        transform={`translate(${col + 0.5} ${row + 0.5}) rotate(${homeEntry.rotation})`}
                      >
                        <path
                          d="M-0.18 -0.2 L0.2 0 L-0.18 0.2"
                          fill="none"
                          stroke={LUDO_SLOT_META[homeEntry.slot].accentHex}
                          strokeWidth="0.11"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity="0.7"
                        />
                      </g>
                    )}
                  </g>
                );
              })}

              {/* 4 Colored Home Columns (steps 1..5 -> progress 51..55) */}
              {([0, 1, 2, 3] as LudoSlot[]).map((slot) => {
                const meta = LUDO_SLOT_META[slot];
                return LUDO_HOME_COORDS[slot].slice(0, 5).map(([row, col], idx) => (
                  <g key={`home_${slot}_${idx}`}>
                    <rect
                      x={col}
                      y={row}
                      width="1"
                      height="1"
                      fill={meta.pastelBg}
                      stroke={meta.borderHex}
                      strokeWidth="0.045"
                    />
                    <circle
                      cx={col + 0.5}
                      cy={row + 0.5}
                      r="0.22"
                      fill={meta.accentHex}
                      opacity="0.2"
                    />
                    <text
                      x={col + 0.5}
                      y={row + 0.54}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="0.34"
                      fontWeight="800"
                      fill={meta.accentHex}
                      opacity="0.75"
                    >
                      {idx + 1}
                    </text>
                  </g>
                ));
              })}

              {/* 4 Romantic Pastel Corner Yards (6x6 each) */}
              {([0, 1, 2, 3] as LudoSlot[]).map((slot) => {
                const meta = LUDO_SLOT_META[slot];
                const origin = YARD_ORIGINS[slot];
                const occupant = playerBySlot[slot];
                const isActiveSlot = occupant?.id === currentPlayer.id && state.phase !== 'game_over';

                return (
                  <g key={`yard_${slot}`}>
                    {/* Outer colored corner box */}
                    <rect
                      x={origin.x}
                      y={origin.y}
                      width="6"
                      height="6"
                      fill={meta.pastelBg}
                      stroke={isActiveSlot ? meta.accentHex : meta.borderHex}
                      strokeWidth={isActiveSlot ? '0.14' : '0.07'}
                    />
                    {/* Soft accent corner frame */}
                    <rect
                      x={origin.x + 0.25}
                      y={origin.y + 0.25}
                      width="5.5"
                      height="5.5"
                      rx="0.65"
                      fill={meta.accentHex}
                      opacity={occupant ? '0.2' : '0.09'}
                    />
                    {/* Inner white padded stable */}
                    <rect
                      x={origin.x + 0.7}
                      y={origin.y + 0.7}
                      width="4.6"
                      height="4.6"
                      rx="0.58"
                      fill="#FFFFFF"
                      stroke={meta.borderHex}
                      strokeWidth="0.06"
                    />
                    {/* Subtle center heart motif in yard */}
                    <text
                      x={origin.x + 3}
                      y={origin.y + 3.05}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="1.15"
                      opacity={occupant ? '0.18' : '0.28'}
                    >
                      {occupant ? meta.emoji : '💕'}
                    </text>

                    {/* 4 Horse Stall Spots */}
                    {LUDO_YARD_COORDS[slot].map(([r, c], stallIdx) => (
                      <g key={`stall_${slot}_${stallIdx}`}>
                        <circle
                          cx={c + 0.5}
                          cy={r + 0.5}
                          r="0.62"
                          fill={meta.pastelBg}
                          stroke={meta.borderHex}
                          strokeWidth="0.07"
                          strokeDasharray={occupant ? undefined : '0.15 0.1'}
                        />
                        <text
                          x={c + 0.5}
                          y={r + 0.54}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="0.4"
                          fontWeight="800"
                          fill={meta.accentHex}
                          opacity="0.45"
                        >
                          {stallIdx + 1}
                        </text>
                      </g>
                    ))}

                    {/* Yard Corner Player Label Pill */}
                    {occupant && (
                      <g>
                        <rect
                          x={origin.x + 0.55}
                          y={slot < 2 ? origin.y + 0.14 : origin.y + 5.3}
                          width="4.9"
                          height="0.56"
                          rx="0.28"
                          fill={isActiveSlot ? meta.accentHex : '#FFFFFF'}
                          stroke={meta.accentHex}
                          strokeWidth="0.05"
                        />
                        <text
                          x={origin.x + 3}
                          y={slot < 2 ? origin.y + 0.44 : origin.y + 5.6}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="0.33"
                          fontWeight="800"
                          fill={isActiveSlot ? '#FFFFFF' : '#2D1B2E'}
                        >
                          {occupant.name.length > 16
                            ? `${occupant.name.slice(0, 15)}…`
                            : occupant.name}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* 3x3 Center Home Crown Triangles */}
              <g>
                <polygon
                  points="6,6 7.5,7.5 6,9"
                  fill={LUDO_SLOT_META[0].accentHex}
                  opacity="0.88"
                  stroke="#FFFFFF"
                  strokeWidth="0.06"
                />
                <polygon
                  points="6,6 9,6 7.5,7.5"
                  fill={LUDO_SLOT_META[1].accentHex}
                  opacity="0.88"
                  stroke="#FFFFFF"
                  strokeWidth="0.06"
                />
                <polygon
                  points="9,6 9,9 7.5,7.5"
                  fill={LUDO_SLOT_META[2].accentHex}
                  opacity="0.88"
                  stroke="#FFFFFF"
                  strokeWidth="0.06"
                />
                <polygon
                  points="6,9 7.5,7.5 9,9"
                  fill={LUDO_SLOT_META[3].accentHex}
                  opacity="0.88"
                  stroke="#FFFFFF"
                  strokeWidth="0.06"
                />
                <rect
                  x="6"
                  y="6"
                  width="3"
                  height="3"
                  fill="none"
                  stroke="#F43F5E"
                  strokeOpacity="0.25"
                  strokeWidth="0.07"
                />
                {/* Center Golden Medallion */}
                <circle
                  cx="7.5"
                  cy="7.5"
                  r="0.62"
                  fill="#FFFBEB"
                  stroke="#F59E0B"
                  strokeWidth="0.09"
                />
                <text
                  x="7.5"
                  y="7.56"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="0.72"
                >
                  👑
                </text>
              </g>
            </svg>

            {/* Landing Tile Ripple Beacon */}
            {landingRipple && (
              <div
                key={landingRipple.key}
                style={{
                  left: `${landingRipple.leftPct}%`,
                  top: `${landingRipple.topPct}%`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-15 w-[7.2%] h-[7.2%] rounded-full border-2 border-amber-400 bg-amber-300/35 anim-cell-ripple"
              />
            )}

            {/* Target Destination Preview Beacon */}
            {previewTarget && (
              <div
                style={{
                  left: `${previewTarget.leftPct}%`,
                  top: `${previewTarget.topPct}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-15 pointer-events-none"
              >
                <div className="w-[6.4%] min-w-6 min-h-6 aspect-square rounded-full border-2 border-amber-400 bg-amber-300/40 animate-ping absolute inset-0" />
                <div className="relative w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 border-amber-500 bg-amber-200/80 flex items-center justify-center text-[10px] sm:text-xs font-black shadow-md">
                  {previewTarget.hint.willKick
                    ? '💥'
                    : previewTarget.hint.willFinish
                    ? '🏁'
                    : '🎯'}
                </div>
              </div>
            )}

            {/* Interactive Horse Tokens Overlay */}
            <div className="absolute inset-0 pointer-events-none">
              {renderedTokens.map((item) => {
                const slotMeta = LUDO_SLOT_META[item.player.slot];
                const avatar = getAvatarById(item.player.avatarId);
                const isHovered =
                  item.isMovable && hoveredTokenIndex === item.tokenIndex;
                const isAiHinted =
                  item.isMovable && hintToken?.tokenIndex === item.tokenIndex;
                const sizeClass = item.stacked
                  ? 'w-[5.2%] h-[5.2%]'
                  : 'w-[6.3%] h-[6.3%]';

                return (
                  <button
                    key={`${item.player.id}_${item.tokenIndex}`}
                    type="button"
                    disabled={!item.isMovable}
                    aria-label={`Ngựa #${item.tokenIndex + 1} của ${item.player.name}${
                      item.isMovable ? ' - bấm để di chuyển' : ''
                    }`}
                    onMouseEnter={() => {
                      if (item.isMovable) setHoveredTokenIndex(item.tokenIndex);
                    }}
                    onMouseLeave={() => {
                      if (item.isMovable) setHoveredTokenIndex(null);
                    }}
                    onFocus={() => {
                      if (item.isMovable) setHoveredTokenIndex(item.tokenIndex);
                    }}
                    onBlur={() => {
                      if (item.isMovable) setHoveredTokenIndex(null);
                    }}
                    onClick={() => {
                      if (item.isMovable) {
                        void dispatchAction({
                          type: 'MOVE_TOKEN',
                          playerId: actingPlayerId,
                          tokenIndex: item.tokenIndex,
                        });
                      }
                    }}
                    style={{
                      left: `${item.leftPct}%`,
                      top: `${item.topPct}%`,
                      backgroundColor: slotMeta.accentHex,
                    }}
                    title={`${item.player.name} — Ngựa #${item.tokenIndex + 1}`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center transition-all duration-200 ease-out border-2 border-white shadow-md ${sizeClass} ${
                      isAiHinted
                        ? 'pointer-events-auto cursor-pointer z-30 ring-4 ring-emerald-400 scale-125'
                        : item.isMovable
                          ? 'pointer-events-auto cursor-pointer z-25 ring-2 sm:ring-3 ring-amber-400 scale-110 hover:scale-125'
                          : item.isLastMoved
                            ? 'z-15 ring-2 ring-amber-300/90 anim-piece-drop animate-token-hop'
                            : 'z-10'
                    } ${isHovered ? 'scale-125 ring-amber-300' : ''}`}
                  >
                    {/* Pulsing Highlight Halo for Movable / Hinted Tokens */}
                    {item.isMovable && (
                      <span
                        className={`absolute -inset-1 rounded-full border-2 animate-ping pointer-events-none ${
                          isAiHinted
                            ? 'border-emerald-400 bg-emerald-300/45'
                            : 'border-amber-400 bg-amber-300/35'
                        }`}
                      />
                    )}

                    <span className="relative text-[10px] sm:text-sm leading-none drop-shadow-xs">
                      {avatar.emoji}
                    </span>

                    {/* Token Number Tag (#1..#4) */}
                    <span
                      className="absolute -bottom-1 -right-1 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-white text-[8px] sm:text-[9px] font-black flex items-center justify-center shadow-xs leading-none"
                      style={{ color: slotMeta.accentHex }}
                    >
                      {item.tokenIndex + 1}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Dramatic 1.4s Kick / Finish Callout Ribbon (opaque, zero blur) */}
            {calloutRibbon && (
              <div
                key={calloutRibbon.key}
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 px-4 sm:px-6 py-2 sm:py-2.5 rounded-2xl border-2 border-white font-black text-sm sm:text-lg text-white shadow-2xl whitespace-nowrap anim-tile-pop ${
                  calloutRibbon.tone === 'kick'
                    ? 'bg-gradient-to-r from-rose-600 via-red-500 to-amber-500'
                    : 'bg-gradient-to-r from-amber-500 via-yellow-500 to-emerald-500'
                }`}
              >
                {calloutRibbon.text}
              </div>
            )}

            {/* On-Demand Hint Toast (opaque, zero blur) */}
            {hintToken && (
              <div
                key={hintToken.key}
                className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-35 max-w-[92%] px-3 py-1 rounded-full bg-emerald-600 border border-emerald-200 text-white font-black text-[10px] sm:text-xs shadow-xl truncate anim-tile-pop"
              >
                {hintToken.text}
              </div>
            )}

            {/* Dramatic Event Banner Overlay */}
            {activeBanner && !calloutRibbon && (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3 sm:px-4 py-1 sm:py-1.5 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-pink-500 text-white font-black text-[11px] sm:text-xs shadow-lg whitespace-nowrap animate-pop-in border border-white/60">
                {activeBanner}
              </div>
            )}

            {/* Floating Emoji Reactions Layer */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
              {floatingReactions.map((r) => (
                <div
                  key={r.id}
                  style={{ left: `${r.leftPct}%`, bottom: '12%' }}
                  className="absolute animate-float-reaction flex flex-col items-center"
                >
                  <span className="text-2xl sm:text-4xl drop-shadow-md">{r.emoji}</span>
                  <span className="text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-full bg-white/90 text-rose-600 shadow-xs whitespace-nowrap">
                    {r.senderName}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Panel: Compact Players + Tactile 3D Die & Moves + Tabbed Chat/Logs */}
        <aside className="w-[228px] min-[740px]:w-[290px] lg:w-[340px] shrink-0 h-full flex flex-col gap-1.5 sm:gap-2 [@media(max-height:500px)]:gap-1 min-h-0">
          {/* Compact Player Cards Grid */}
          <div
            data-ui-slot="players"
            data-ui-label="Người Chơi"
            className="shrink-0 grid grid-cols-2 gap-1 sm:gap-1.5"
          >
            {state.players.map((player) => {
              const slotMeta = LUDO_SLOT_META[player.slot];
              const avatar = getAvatarById(player.avatarId);
              const isTurn = player.id === currentPlayer.id && state.phase !== 'game_over';
              const winScore = state.scores[player.id] ?? 0;

              return (
                <div
                  key={player.id}
                  style={{
                    borderColor: isTurn ? slotMeta.accentHex : slotMeta.borderHex,
                    backgroundColor: isTurn ? slotMeta.pastelBg : '#FFFFFF',
                  }}
                  className={`rounded-xl sm:rounded-2xl border-2 px-1.5 py-1 sm:px-2.5 sm:py-1.5 [@media(max-height:500px)]:py-0.5 transition-all ${
                    isTurn ? 'shadow-sm scale-[1.01]' : 'opacity-90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-sm sm:text-base leading-none shrink-0">
                        {avatar.emoji}
                      </span>
                      <span className="font-black text-[10px] sm:text-xs text-[#2D1B2E] truncate">
                        {player.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {winScore > 0 && (
                        <span className="text-[9px] font-black px-1 py-0.2 rounded-md bg-amber-100 text-amber-700">
                          🏆{winScore}
                        </span>
                      )}
                      {player.kicks > 0 && (
                        <span className="text-[9px] font-black px-1 py-0.2 rounded-md bg-rose-100 text-rose-600">
                          💥{player.kicks}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 4 Finish Horse Progress Dots */}
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      {player.tokens.map((t) => {
                        const isDone = t.progress === LUDO_FINISH_PROGRESS;
                        const isOut = t.progress >= 0 && t.progress < LUDO_FINISH_PROGRESS;
                        return (
                          <span
                            key={t.id}
                            title={`Ngựa #${t.id + 1}: ${
                              isDone ? 'Đã về đích' : isOut ? `Bước ${t.progress}/56` : 'Trong chuồng'
                            }`}
                            style={{
                              backgroundColor: isDone
                                ? slotMeta.accentHex
                                : isOut
                                ? slotMeta.pastelBg
                                : '#F8FAFC',
                              borderColor: isDone || isOut ? slotMeta.accentHex : '#CBD5E1',
                            }}
                            className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border flex items-center justify-center text-[8px] sm:text-[9px] font-black"
                          >
                            {isDone ? '🏁' : isOut ? '🐎' : ''}
                          </span>
                        );
                      })}
                    </div>
                    <span
                      className="text-[9px] sm:text-[10px] font-extrabold"
                      style={{ color: slotMeta.accentHex }}
                    >
                      {player.finishedCount}/{state.settings.tokensToWin}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tactile 3D Die + Turn Action Card */}
          <div
            data-ui-slot="dice"
            data-ui-label="Khay Xúc Xắc 3D"
            className="shrink-0 bg-white/95 border border-rose-200/75 shadow-sm rounded-2xl p-2 sm:p-2.5 [@media(max-height:500px)]:p-1.5 space-y-1.5 sm:space-y-2 [@media(max-height:500px)]:space-y-1"
          >
            <div className="flex items-center gap-2 sm:gap-2.5 [@media(max-height:500px)]:gap-1.5">
              <button
                type="button"
                onClick={
                  canRollNow
                    ? () => void dispatchAction({ type: 'ROLL_DICE', playerId: actingPlayerId })
                    : undefined
                }
                disabled={!canRollNow}
                title={canRollNow ? 'Bấm để tung xúc xắc 3D!' : `Xúc xắc: ${state.lastDice ?? 1}`}
                aria-label={
                  canRollNow
                    ? state.mustRollAgain
                      ? 'Tung xúc xắc tiếp'
                      : 'Tung xúc xắc 3D'
                    : `Xúc xắc: ${state.lastDice ?? 1}`
                }
                className={`relative shrink-0 rounded-xl [@media(min-height:501px)]:rounded-2xl border-2 p-0.5 transition ${
                  (state.lastDice ?? 1) === 6
                    ? 'border-amber-400 bg-amber-50/90 shadow-md shadow-amber-300/40'
                    : 'border-rose-300 bg-white/90 shadow-sm'
                } ${canRollNow ? 'cursor-pointer hover:-translate-y-0.5 ring-2 ring-rose-300/70' : 'cursor-default'}`}
              >
                <DiceRoller3D
                  values={[state.lastDice ?? 1]}
                  size="sm"
                  rolling={isRollingVisual}
                  className="!h-10 !min-w-[40px] w-10 [@media(min-height:501px)]:!h-14 [@media(min-height:501px)]:!min-w-[56px] [@media(min-height:501px)]:w-14"
                />
                {(state.lastDice ?? 1) === 6 && !isRollingVisual && (
                  <span className="pointer-events-none absolute -top-1.5 -right-1.5 text-[10px] leading-none bg-amber-400 text-white font-black px-1 py-0.5 rounded-full shadow-xs">
                    ★
                  </span>
                )}
              </button>

              <div className="flex-1 min-w-0 space-y-1 [@media(max-height:500px)]:space-y-0.5">
                <div className="flex items-center gap-1 flex-wrap">
                  <span
                    className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full text-white truncate max-w-full"
                    style={{ backgroundColor: LUDO_SLOT_META[currentPlayer.slot].accentHex }}
                  >
                    {getAvatarById(currentPlayer.avatarId).emoji} {currentPlayer.name}
                  </span>
                  {state.mustRollAgain && state.phase === 'rolling' && (
                    <span className="text-[9px] sm:text-[10px] font-black px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 animate-pulse">
                      +1 lượt!
                    </span>
                  )}
                </div>

                {canRollNow && (
                  <button
                    type="button"
                    onClick={() =>
                      void dispatchAction({ type: 'ROLL_DICE', playerId: actingPlayerId })
                    }
                    aria-label={state.mustRollAgain ? 'Tung xúc xắc tiếp' : 'Tung xúc xắc'}
                    className="arcade-btn-3d w-full py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 px-2.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    {state.mustRollAgain ? 'Tung Tiếp!' : 'Tung Xúc Xắc!'}
                  </button>
                )}

                {canChooseToken && (
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 [@media(max-height:500px)]:py-0.5 leading-tight">
                    <span className="truncate">
                      ✨ Ra <strong>{state.lastDice}</strong>! Chọn ngựa:
                    </span>
                    <button
                      type="button"
                      onClick={handleRequestHint}
                      title="Gợi ý chọn ngựa tối ưu"
                      aria-label="Gợi ý chọn ngựa tối ưu"
                      className="shrink-0 rounded-md bg-emerald-500 hover:bg-emerald-600 text-white px-1.5 py-0.5 text-[9px] sm:text-[10px] font-black transition cursor-pointer active:scale-95"
                    >
                      💡 Gợi ý
                    </button>
                  </div>
                )}

                {!isMyTurn && state.phase !== 'game_over' && (
                  <div className="text-[10px] sm:text-xs font-bold text-slate-500 bg-rose-50/70 rounded-lg px-2 py-1 [@media(max-height:500px)]:py-0.5 truncate">
                    {currentPlayer.isBot
                      ? `🤖 ${currentPlayer.name} đang đi...`
                      : `⏳ Đang chờ ${currentPlayer.name}...`}
                  </div>
                )}

                {state.phase === 'game_over' && (
                  <button
                    type="button"
                    onClick={() =>
                      void dispatchAction({ type: 'REMATCH', playerId: actingPlayerId })
                    }
                    aria-label="Chơi ván mới"
                    className="arcade-btn-3d w-full py-1.5 px-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Chơi Ván Mới
                  </button>
                )}
              </div>
            </div>

            {/* Quick Movable Horse Buttons (compact 4-col single row on <=500px height so Chat never clips!) */}
            {canChooseToken && (
              <div className="grid grid-cols-4 [@media(min-height:501px)]:grid-cols-2 gap-1 [@media(min-height:501px)]:gap-1.5">
                {state.validTokenIndices.map((tokenIdx) => {
                  const hint = getMoveHint(state, currentPlayer, tokenIdx);
                  const slotMeta = LUDO_SLOT_META[currentPlayer.slot];
                  const isHintBtn = hintToken?.tokenIndex === tokenIdx;
                  return (
                    <button
                      key={tokenIdx}
                      type="button"
                      onMouseEnter={() => setHoveredTokenIndex(tokenIdx)}
                      onMouseLeave={() => setHoveredTokenIndex(null)}
                      onClick={() =>
                        void dispatchAction({
                          type: 'MOVE_TOKEN',
                          playerId: actingPlayerId,
                          tokenIndex: tokenIdx,
                        })
                      }
                      style={{
                        borderColor: isHintBtn
                          ? '#10B981'
                          : hint.willKick || hint.willFinish
                            ? '#F59E0B'
                            : slotMeta.borderHex,
                        backgroundColor: isHintBtn
                          ? '#ECFDF5'
                          : hint.willKick || hint.willFinish
                            ? '#FFFBEB'
                            : slotMeta.pastelBg,
                      }}
                      title={`Ngựa #${tokenIdx + 1} (${hint.label})`}
                      aria-label={`Di chuyển Ngựa #${tokenIdx + 1} (${hint.label})`}
                      className={`px-1 py-1 [@media(min-height:501px)]:px-2 [@media(min-height:501px)]:py-1.5 rounded-lg [@media(min-height:501px)]:rounded-xl border-2 text-center [@media(min-height:501px)]:text-left hover:brightness-98 active:scale-[0.97] transition cursor-pointer flex items-center justify-center [@media(min-height:501px)]:justify-between gap-0.5 [@media(min-height:501px)]:gap-1 ${
                        isHintBtn ? 'ring-2 ring-emerald-400 animate-pulse' : ''
                      }`}
                    >
                      <span className="font-black text-[10px] sm:text-xs text-[#2D1B2E] whitespace-nowrap">
                        {isHintBtn && <span className="mr-0.5">💡</span>}
                        <span className="hidden [@media(min-height:501px)]:inline">Ngựa </span>#{tokenIdx + 1}
                      </span>
                      <span className="hidden [@media(min-height:501px)]:inline text-[9px] sm:text-[10px] font-extrabold text-rose-600 truncate">
                        {hint.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Compact Tabbed Chat & Nhật Ký + Emoji Reaction Strip */}
          <div
            data-ui-slot="sidebar"
            data-ui-label="Bảng Điểm & Thao Tác"
            className="flex-1 min-h-0 flex flex-col bg-white/95 border border-rose-200/75 shadow-sm rounded-2xl overflow-hidden"
          >
            {/* Emoji Reaction Strip */}
            <div className="shrink-0 px-2 py-1 bg-gradient-to-r from-rose-50 to-amber-50 border-b border-rose-100 flex items-center justify-between gap-0.5">
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void onSendReaction(em)}
                  title={`Thả ${em}`}
                  aria-label={`Thả cảm xúc ${em}`}
                  className="text-sm sm:text-base hover:scale-125 active:scale-90 transition p-0.5 cursor-pointer leading-none"
                >
                  {em}
                </button>
              ))}
            </div>

            {/* Tabs */}
            <div
              role="tablist"
              aria-label="Chuyển đổi trò chuyện và nhật ký"
              className="shrink-0 grid grid-cols-2 border-b border-rose-100 text-[10px] sm:text-xs font-extrabold"
            >
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'chat'}
                aria-label={`Trò chuyện (${snapshot.chat.length})`}
                onClick={() => setRightTab('chat')}
                className={`py-1 sm:py-1.5 flex items-center justify-center gap-1 transition cursor-pointer ${
                  rightTab === 'chat'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <MessageCircleHeart className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'logs'}
                aria-label={`Nhật ký ván đấu (${state.logs.length})`}
                onClick={() => setRightTab('logs')}
                className={`py-1 sm:py-1.5 flex items-center justify-center gap-1 transition cursor-pointer ${
                  rightTab === 'logs'
                    ? 'text-rose-600 border-b-2 border-rose-500 bg-rose-50/40'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <History className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                Nhật ký ({state.logs.length})
              </button>
            </div>

            {/* Tab Body */}
            {rightTab === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5">
                  {snapshot.chat.length === 0 ? (
                    <div className="text-center text-[10px] sm:text-xs font-semibold text-slate-400 py-3">
                      Thả icon hoặc nhắn trêu nhau khi đá ngựa nào! 💕
                    </div>
                  ) : (
                    snapshot.chat.map((msg) => (
                      <div
                        key={msg.id}
                        className={
                          msg.system
                            ? 'text-center text-[9px] sm:text-[10px] font-bold text-rose-400 bg-rose-50/60 py-0.5 px-2 rounded-lg'
                            : `flex flex-col ${msg.senderId === myPlayerId ? 'items-end' : 'items-start'}`
                        }
                      >
                        {msg.system ? (
                          msg.text
                        ) : (
                          <div
                            className={`max-w-[90%] rounded-xl px-2 py-1 text-[10px] sm:text-xs font-semibold leading-snug ${
                              msg.senderId === myPlayerId
                                ? 'bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white rounded-br-xs'
                                : 'bg-[#FFF5EE] text-[#2D1B2E] border border-rose-100 rounded-bl-xs'
                            }`}
                          >
                            <div className="text-[9px] font-extrabold opacity-80">
                              {getAvatarById(msg.senderAvatarId).emoji} {msg.senderName}
                            </div>
                            {msg.text}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleChatSubmit}
                  className="shrink-0 p-1.5 border-t border-rose-100 flex gap-1"
                >
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Nhắn trêu đối thủ..."
                    aria-label="Nhập tin nhắn trò chuyện"
                    maxLength={240}
                    className="flex-1 min-w-0 px-2 py-1 rounded-xl bg-[#FFF8F3] border border-rose-200 text-[11px] sm:text-xs font-bold focus:outline-none focus:border-rose-400"
                  />
                  <button
                    type="submit"
                    className="px-2 sm:px-2.5 py-1 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition cursor-pointer shrink-0"
                    title="Gửi tin nhắn"
                    aria-label="Gửi tin nhắn"
                  >
                    <Send className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
                {state.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="text-[10px] sm:text-[11px] font-semibold text-slate-600 bg-[#FFFDFB] border border-rose-50 px-2 py-1 rounded-lg leading-snug"
                  >
                    <span className="mr-1">{entry.emoji}</span>
                    {entry.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* Winner Celebration Modal */}
      {state.phase === 'game_over' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Kết quả ván Cờ Cá Ngựa Hẹn Hò"
          className="fixed inset-0 z-50 bg-[#2D1B2E]/72 flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 text-center shadow-2xl border-4 border-amber-200 animate-pop-in space-y-3 sm:space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-lg">
              <Trophy className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>

            <div>
              <div className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-amber-600">
                Nhà Vô Địch Cờ Cá Ngựa Hẹn Hò
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-[#2D1B2E] mt-0.5">
                🎉{' '}
                {winnerPlayer
                  ? `${getAvatarById(winnerPlayer.avatarId).emoji} ${winnerPlayer.name} Chiến Thắng!`
                  : 'Kết Thúc Ván Đấu!'}
              </h2>
              {state.winReason && (
                <p className="text-xs font-bold text-slate-500 mt-1">{state.winReason}</p>
              )}
            </div>

            <div className="space-y-1.5 text-left">
              {rankedPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-2xl border ${
                    idx === 0
                      ? 'bg-amber-50 border-amber-300 font-black'
                      : 'bg-[#FFFDFB] border-rose-100 font-bold'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                    <span className="w-5 text-center shrink-0">
                      {idx === 0 ? '👑' : `#${idx + 1}`}
                    </span>
                    <span>{getAvatarById(p.avatarId).emoji}</span>
                    <span className="truncate">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] sm:text-xs shrink-0">
                    <span className="text-emerald-600">
                      🏁 {p.finishedCount}/{state.settings.tokensToWin}
                    </span>
                    <span className="text-rose-500">💥 {p.kicks}</span>
                    <span className="px-1.5 py-0.5 rounded-lg bg-amber-100 text-amber-800">
                      🏆 {state.scores[p.id] ?? 0}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                aria-label="Đấu ván mới"
                onClick={() =>
                  void dispatchAction({ type: 'REMATCH', playerId: actingPlayerId })
                }
                className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs sm:text-sm shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Đấu Ván Mới
              </button>
              {isHost && (
                <button
                  type="button"
                  aria-label="Quay về phòng chờ"
                  onClick={() => void onBackToLobby()}
                  className="px-3.5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-black text-xs sm:text-sm cursor-pointer"
                >
                  Phòng Chờ
                </button>
              )}
              <button
                type="button"
                aria-label="Thoát phòng"
                onClick={onLeave}
                className="px-3.5 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-xs sm:text-sm flex items-center justify-center gap-1 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Thoát
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Cờ Cá Ngựa Hẹn Hò"
          className="fixed inset-0 z-50 bg-[#2D1B2E]/70 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border-2 border-rose-200 space-y-3 animate-pop-in max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base sm:text-lg text-[#2D1B2E]">
                🦄 Luật Cờ Cá Ngựa Hẹn Hò
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                aria-label="Đóng luật chơi"
                className="p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs sm:text-sm font-semibold text-slate-600 space-y-2 leading-relaxed list-disc pl-5">
              <li>
                <strong>Xuất chuồng</strong>:{' '}
                {state.settings.spawnOnOneAndSix
                  ? 'Tung ra 1 hoặc 6 để đưa ngựa từ chuồng lên ô xuất phát!'
                  : 'Tung ra 6 để đưa ngựa từ chuồng lên ô xuất phát!'}
              </li>
              <li>
                <strong>Tung 6 được thêm lượt</strong>: Nhưng nếu tung <strong>3 lần số 6 liên tiếp</strong> sẽ bị mất lượt ngay lập tức!
              </li>
              <li>
                <strong>💥 Đá ngựa về chuồng</strong>: Đáp đúng ô có ngựa đối thủ (ngoài 8 ô Sao An Toàn ⭐) sẽ đá ngựa đó về chuồng và thưởng thêm 1 lượt tung!
              </li>
              <li>
                <strong>⭐ 8 Ô Sao An Toàn</strong>: Ngựa đứng tại 4 ô xuất phát hoặc 4 ô Sao Vàng sẽ được bảo vệ an toàn, không thể bị đá.
              </li>
              <li>
                <strong>🏁 Về đích chính xác</strong>: Đi trọn 1 vòng rồi tiến vào 6 bậc màu riêng của bạn; cần tung đúng số bước để chạm đỉnh vương miện (ô 56) và được thưởng thêm 1 lượt. Đưa đủ{' '}
                <strong>{state.settings.tokensToWin} chú ngựa</strong> về đích là thắng!
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
