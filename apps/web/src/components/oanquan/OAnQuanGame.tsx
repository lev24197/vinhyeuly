import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  getNextOanQuanBotAction,
  getOanQuanCellPoints,
  type OanQuanAction,
  type OanQuanCell,
  type OanQuanDirection,
  type OanQuanState,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  ArrowRight,
  Gem,
  HelpCircle,
  Home,
  Maximize2,
  MessageCircle,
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
import { GameChromeV3 } from '../shared';

export interface OAnQuanGameProps {
  snapshot?: RoomSnapshot;
  state: OanQuanState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: OanQuanAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

const PEBBLE_OFFSETS: ReadonlyArray<{ x: number; y: number; hue: string }> = [
  { x: 50, y: 50, hue: 'from-amber-100 to-amber-300' },
  { x: 34, y: 42, hue: 'from-emerald-100 to-emerald-300' },
  { x: 66, y: 42, hue: 'from-rose-100 to-rose-300' },
  { x: 38, y: 63, hue: 'from-sky-100 to-sky-300' },
  { x: 62, y: 63, hue: 'from-amber-200 to-orange-300' },
  { x: 50, y: 31, hue: 'from-stone-100 to-stone-300' },
  { x: 25, y: 55, hue: 'from-lime-100 to-emerald-200' },
  { x: 75, y: 55, hue: 'from-pink-100 to-rose-300' },
  { x: 50, y: 70, hue: 'from-yellow-100 to-amber-300' },
  { x: 28, y: 34, hue: 'from-cyan-100 to-sky-300' },
  { x: 72, y: 34, hue: 'from-orange-100 to-amber-300' },
  { x: 38, y: 26, hue: 'from-emerald-100 to-teal-300' },
  { x: 62, y: 26, hue: 'from-rose-100 to-pink-300' },
  { x: 50, y: 56, hue: 'from-amber-50 to-stone-300' },
];

function PebbleCluster({ count, hasQuan }: { count: number; hasQuan?: boolean }) {
  const visible = Math.min(count, PEBBLE_OFFSETS.length);
  return (
    <div className="relative w-full h-full pointer-events-none">
      {hasQuan && (
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 [@media(min-height:520px)]:w-10 [@media(min-height:520px)]:h-10 rounded-full bg-gradient-to-br from-rose-400 via-amber-400 to-amber-600 border-2 border-amber-100 shadow-[0_3px_12px_rgba(245,158,11,0.75)] flex items-center justify-center z-10"
          title="Viên Quan (10 điểm)"
        >
          <Gem className="w-3.5 h-3.5 [@media(min-height:520px)]:w-5 [@media(min-height:520px)]:h-5 text-white drop-shadow" />
        </div>
      )}
      {Array.from({ length: visible }).map((_, idx) => {
        const p = PEBBLE_OFFSETS[idx];
        return (
          <span
            key={idx}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 [@media(min-height:520px)]:w-3.5 [@media(min-height:520px)]:h-3.5 rounded-full bg-gradient-to-br ${p.hue} border border-amber-950/35 shadow-[0_1px_2px_rgba(0,0,0,0.45)]`}
          />
        );
      })}
    </div>
  );
}

export function OAnQuanGame({
  snapshot,
  state,
  myPlayerId,
  mode = 'p2p',
  soundEnabled = true,
  onToggleSound,
  onAction,
  onSendChat,
  onSendReaction,
  onBackToLobby,
  onLeave,
}: OAnQuanGameProps) {
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [hintMove, setHintMove] = useState<{
    cellIndex: number;
    visualSide: 'left' | 'right';
    label: string;
  } | null>(null);
  const [capturePop, setCapturePop] = useState<{
    key: number;
    points: number;
    isQuan: boolean;
    actorName: string;
  } | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const prevTurnRef = useRef(state.turnCount);
  const prevPhaseRef = useRef(state.phase);

  const activePlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);

  // Determine which player is anchored at the bottom of the screen
  const bottomPlayer = useMemo(() => {
    if (isLocalHotseat) {
      return state.players[0];
    }
    return state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
  }, [isLocalHotseat, state.players, myPlayerId]);

  const topPlayer = useMemo(() => {
    return state.players.find((p) => p.id !== bottomPlayer?.id) ?? state.players[1] ?? state.players[0];
  }, [state.players, bottomPlayer]);

  const effectiveActorId =
    isLocalHotseat && activePlayer && !activePlayer.isBot ? activePlayer.id : myPlayerId;
  const isMyTurn = state.phase === 'playing' && activePlayer?.id === effectiveActorId;
  const isHost = !snapshot || snapshot.hostId === myPlayerId;

  // Perspective layout: bottom side owns bottomRow left->right; cw is ALWAYS right, ccw is ALWAYS left!
  const isFlipped = bottomPlayer?.side === 1;
  const leftQuanIdx = isFlipped ? 6 : 0;
  const rightQuanIdx = isFlipped ? 0 : 6;
  const bottomIndices = isFlipped ? [7, 8, 9, 10, 11] : [1, 2, 3, 4, 5];
  const topIndices = isFlipped ? [5, 4, 3, 2, 1] : [11, 10, 9, 8, 7];

  const myOwnIndices = useMemo(() => {
    if (!activePlayer) return [];
    return activePlayer.side === 0 ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11];
  }, [activePlayer]);

  const visitedSet = useMemo(
    () => new Set(state.lastMove?.visitedCells ?? []),
    [state.lastMove]
  );
  const capturedSet = useMemo(
    () => new Set(state.lastMove?.capturedCells ?? []),
    [state.lastMove]
  );

  // Clear selection & hint whenever turn or phase changes
  useEffect(() => {
    setSelectedCell(null);
    setHintMove(null);
  }, [state.turnCount, state.phase, state.currentPlayerIndex]);

  useEffect(() => {
    if (!hintMove) return;
    const t = window.setTimeout(() => setHintMove(null), 3800);
    return () => window.clearTimeout(t);
  }, [hintMove]);

  // Sound, capture pop badge & confetti cues
  useEffect(() => {
    if (state.turnCount !== prevTurnRef.current) {
      prevTurnRef.current = state.turnCount;
      if ((state.lastMove?.capturedQuanCount ?? 0) > 0) {
        soundManager.playBigHit();
      } else if ((state.lastMove?.capturedPoints ?? 0) > 0) {
        soundManager.playCoin();
      } else {
        soundManager.playStone();
      }
      if (state.lastMove && state.lastMove.capturedPoints > 0) {
        const mover = state.players.find((p) => p.id === state.lastMove?.playerId);
        setCapturePop({
          key: state.turnCount,
          points: state.lastMove.capturedPoints,
          isQuan: state.lastMove.capturedQuanCount > 0,
          actorName: mover?.name ?? 'Người chơi',
        });
      }
    }
  }, [state.turnCount, state.lastMove, state.players]);

  useEffect(() => {
    if (!capturePop) return;
    const t = window.setTimeout(() => setCapturePop(null), 1900);
    return () => window.clearTimeout(t);
  }, [capturePop]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      confetti({ particleCount: 70, spread: 68, origin: { y: 0.55 } });
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    if (!errorToast) return;
    const t = window.setTimeout(() => setErrorToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [errorToast]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard accessibility: Esc closes Rules/Chat/selection/hint; H triggers on-demand hint
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRules) {
          setShowRules(false);
          return;
        }
        if (showChat) {
          setShowChat(false);
          return;
        }
        if (selectedCell !== null) {
          setSelectedCell(null);
          return;
        }
        if (hintMove) {
          setHintMove(null);
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.key === 'h' || e.key === 'H') && isMyTurn && state.phase === 'playing') {
        e.preventDefault();
        handleRequestHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  };

  const dispatchAction = async (action: OanQuanAction) => {
    const res = await onAction(action);
    if (res && !res.ok && res.error) {
      soundManager.playAlert();
      setErrorToast(res.error);
    }
  };

  const handlePitClick = (cell: OanQuanCell) => {
    if (!isMyTurn) return;
    if (!myOwnIndices.includes(cell.index) || cell.smallStones <= 0) return;
    soundManager.playStone();
    setSelectedCell((prev) => (prev === cell.index ? null : cell.index));
  };

  const handleRequestHint = () => {
    if (!isMyTurn || state.phase !== 'playing') return;
    const botState: OanQuanState = {
      ...state,
      players: state.players.map((p, idx) =>
        idx === state.currentPlayerIndex ? { ...p, isBot: true } : p
      ),
    };
    const rec = getNextOanQuanBotAction(botState);
    if (!rec || rec.type !== 'sow') {
      setErrorToast('Không tìm thấy nước rải gợi ý.');
      soundManager.playAlert();
      return;
    }
    const isOnTopRow = topIndices.includes(rec.cellIndex);
    const visualSide: 'left' | 'right' = isOnTopRow
      ? rec.direction === 'ccw'
        ? 'right'
        : 'left'
      : rec.direction === 'cw'
        ? 'right'
        : 'left';
    const rowIndices = isOnTopRow ? topIndices : bottomIndices;
    const pitPos = rowIndices.indexOf(rec.cellIndex);
    const pitNum = pitPos >= 0 ? pitPos + 1 : rec.cellIndex;

    setSelectedCell(rec.cellIndex);
    setHintMove({
      cellIndex: rec.cellIndex,
      visualSide,
      label: `💡 Gợi ý: Ô số ${pitNum} → ${visualSide === 'left' ? '⬅️ Rải Trái' : '➡️ Rải Phải'}`,
    });
    soundManager.playStone();
  };

  // Visual left/right direction mapped cleanly to engine cw/ccw depending on which row the selected pit is on
  const handleSow = (visualSide: 'left' | 'right') => {
    if (selectedCell === null || !isMyTurn) return;
    const isSelectedOnTopRow = topIndices.includes(selectedCell);
    // On bottom row: right = cw, left = ccw. On top row (local hotseat P2): right = ccw, left = cw!
    const direction: OanQuanDirection = isSelectedOnTopRow
      ? visualSide === 'right'
        ? 'ccw'
        : 'cw'
      : visualSide === 'right'
        ? 'cw'
        : 'ccw';

    void dispatchAction({
      type: 'sow',
      playerId: effectiveActorId,
      cellIndex: selectedCell,
      direction,
    });
    setSelectedCell(null);
    setHintMove(null);
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    void onSendChat(trimmed);
    setChatInput('');
  };

  const winner = state.players.find((p) => p.id === state.winnerId) ?? null;
  const leftQuan = state.cells[leftQuanIdx];
  const rightQuan = state.cells[rightQuanIdx];
  const chatMessages = snapshot?.chat ?? [];

  const renderQuanPit = (cell: OanQuanCell, side: 'left' | 'right') => {
    const pts = getOanQuanCellPoints(cell, state.settings.quanValue);
    const wasCaptured = capturedSet.has(cell.index);
    const wasVisited = visitedSet.has(cell.index);
    return (
      <div
        key={`quan_${cell.index}_${wasCaptured || wasVisited ? state.turnCount : 0}`}
        className={`relative w-[68px] sm:w-[94px] [@media(min-height:520px)]:w-[116px] shrink-0 h-full ${
          side === 'left' ? 'rounded-l-[48px] rounded-r-xl' : 'rounded-r-[48px] rounded-l-xl'
        } border-2 transition-all duration-300 flex flex-col items-center justify-center p-1.5 overflow-hidden ${
          wasCaptured
            ? 'anim-cell-ripple border-amber-300 bg-gradient-to-b from-amber-700/80 to-amber-950/90 shadow-[inset_0_0_24px_rgba(251,191,36,0.5)]'
            : wasVisited
              ? 'anim-tile-pop border-amber-400/75 bg-gradient-to-b from-[#6a3b1e]/95 to-[#3d200e]/95 shadow-[inset_0_4px_14px_rgba(0,0,0,0.65)]'
              : 'border-amber-500/45 bg-gradient-to-b from-[#5c3118]/95 to-[#351b0c]/95 shadow-[inset_0_4px_14px_rgba(0,0,0,0.65)]'
        }`}
      >
        <span className="absolute top-1.5 text-[9px] [@media(min-height:520px)]:text-[11px] font-black uppercase tracking-wider text-amber-200/80">
          Ô Quan
        </span>
        <div className="w-full flex-1 relative min-h-0">
          <PebbleCluster count={cell.smallStones} hasQuan={cell.hasQuan} />
        </div>
        <div className="relative z-20 px-2 py-0.5 rounded-full bg-black/55 border border-amber-300/40 text-[11px] [@media(min-height:520px)]:text-xs font-black text-amber-200 tabular-nums">
          {pts}đ
        </div>
      </div>
    );
  };

  const renderCitizenPit = (idx: number, isBottomRow: boolean) => {
    const cell = state.cells[idx];
    const canPick =
      isMyTurn && myOwnIndices.includes(idx) && cell.smallStones > 0;
    const isSelected = selectedCell === idx;
    const isHintPit = hintMove?.cellIndex === idx;
    const isOrigin = state.turnCount > 0 && state.lastMove?.startCell === idx;
    const wasCaptured = capturedSet.has(idx);
    const wasVisited = visitedSet.has(idx) && !isOrigin && !wasCaptured;

    return (
      <button
        key={`${idx}_${isOrigin || wasCaptured || wasVisited ? state.turnCount : 0}`}
        type="button"
        disabled={!canPick}
        onClick={() => handlePitClick(cell)}
        className={`relative h-full w-full min-h-0 rounded-2xl border-2 transition-all duration-200 overflow-hidden flex flex-col items-center justify-between p-1 ${
          isHintPit
            ? 'border-emerald-300 bg-gradient-to-b from-emerald-600/80 to-emerald-950/90 scale-[1.04] ring-2 ring-emerald-300 shadow-[0_0_22px_rgba(52,211,153,0.85)] cursor-pointer animate-pulse'
            : isSelected
              ? 'border-amber-300 bg-gradient-to-b from-amber-600/80 to-amber-900/90 scale-[1.04] ring-2 ring-amber-300/80 shadow-[0_0_20px_rgba(251,191,36,0.55)] cursor-pointer'
              : wasCaptured
                ? 'anim-cell-ripple border-amber-300 bg-gradient-to-b from-rose-900/80 to-[#341a0c]/95 shadow-[inset_0_3px_12px_rgba(251,191,36,0.45)]'
                : isOrigin
                  ? `anim-origin-marker border-amber-300/80 bg-gradient-to-b from-[#693a1d]/95 to-[#351b0c]/95 shadow-[inset_0_3px_10px_rgba(0,0,0,0.65)] ${canPick ? 'cursor-pointer hover:brightness-110' : ''}`
                  : canPick
                    ? `${wasVisited ? 'anim-tile-pop ' : ''}border-amber-400/55 bg-gradient-to-b from-[#6e3d1e]/95 to-[#3c1f0e]/95 hover:border-amber-300 hover:brightness-110 active:scale-95 cursor-pointer shadow-[inset_0_3px_10px_rgba(0,0,0,0.6)]`
                    : wasVisited
                      ? 'anim-tile-pop border-amber-300/60 bg-gradient-to-b from-[#63371b]/95 to-[#341a0c]/95 shadow-[inset_0_3px_10px_rgba(0,0,0,0.65)]'
                      : 'border-amber-700/40 bg-gradient-to-b from-[#502b14]/90 to-[#2e170a]/95 shadow-[inset_0_3px_10px_rgba(0,0,0,0.65)]'
        }`}
        aria-label={`Ô dân số ${idx}, ${cell.smallStones} quân`}
      >
        {isHintPit && (
          <span className="pointer-events-none absolute top-0.5 right-1 z-30 text-[10px] leading-none">
            💡
          </span>
        )}
        <div className="w-full flex-1 relative min-h-0">
          <PebbleCluster count={cell.smallStones} />
        </div>
        <span
          className={`relative z-20 px-1.5 py-0.5 rounded-full text-[11px] [@media(min-height:520px)]:text-sm font-black tabular-nums leading-none ${
            isSelected
              ? 'bg-amber-300 text-amber-950'
              : cell.smallStones > 0
                ? isBottomRow
                  ? 'bg-black/55 text-amber-100 border border-amber-300/35'
                  : 'bg-black/55 text-stone-200 border border-white/15'
                : 'bg-black/35 text-stone-400'
          }`}
        >
          {cell.smallStones}
        </span>
      </button>
    );
  };

  const renderPlayerBar = (player: typeof bottomPlayer, isTop: boolean) => {
    if (!player) return null;
    const isActive = state.phase === 'playing' && activePlayer?.id === player.id;
    const avatar = getAvatarById(player.avatarId);
    return (
      <div
        className={`flex items-center justify-between gap-2 px-2.5 py-1 [@media(min-height:520px)]:px-3.5 [@media(min-height:520px)]:py-1.5 rounded-xl border transition-all ${
          isActive
            ? 'bg-amber-950/95 border-amber-300/75 shadow-[0_0_16px_rgba(251,191,36,0.3)]'
            : 'bg-amber-950/75 border-amber-300/20'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-6 h-6 [@media(min-height:520px)]:w-8 [@media(min-height:520px)]:h-8 rounded-full flex items-center justify-center text-sm [@media(min-height:520px)]:text-base shrink-0 border border-white/30"
            style={{ backgroundColor: player.color }}
          >
            {avatar.emoji}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs [@media(min-height:520px)]:text-sm font-extrabold truncate text-white">
                {player.name}
              </span>
              {isActive && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/60 text-[9px] [@media(min-height:520px)]:text-[10px] font-black text-amber-200 uppercase">
                  Đang đi
                </span>
              )}
              {!isTop && player.id === myPlayerId && (
                <span className="text-[10px] font-bold text-amber-200/80">(Bạn)</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {player.capturedQuan > 0 && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/45 text-[10px] font-black text-rose-200">
              <Gem className="w-3 h-3" /> ×{player.capturedQuan}
            </span>
          )}
          {player.debt > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-orange-500/25 border border-orange-300/45 text-[10px] font-bold text-orange-200">
              Vay {player.debt}
            </span>
          )}
          <div className="px-2.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/45 text-xs [@media(min-height:520px)]:text-base font-black text-amber-200 tabular-nums">
            {player.score} đ
          </div>
        </div>
      </div>
    );
  };

  return (
    <GameChromeV3
      preset="wood_royal"
      celebrate={state.phase === 'game_over'}
      leftSlot={
        <>
          {isHost && onBackToLobby && (
            <button
              type="button"
              onClick={() => void onBackToLobby()}
              className="h-7 px-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 inline-flex items-center gap-1 text-[11px] font-bold text-white transition cursor-pointer shrink-0"
              title="Quay lại sảnh phòng (đổi game)"
              aria-label="Về sảnh phòng"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sảnh</span>
            </button>
          )}
          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
              title="Rời phòng"
              aria-label="Rời phòng"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="font-black text-xs sm:text-sm tracking-tight text-amber-100 flex items-center gap-1 shrink-0">
            <span>💎</span>
            <span className="hidden md:inline">Ô Ăn Quan</span>
          </span>
          <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] font-bold text-amber-200 shrink-0">
            Ván {state.roundNumber}
          </span>
        </>
      }
      centerSlot={
        <div className="text-[11px] sm:text-xs font-bold text-amber-100/95 truncate max-w-full">
          {state.lastEvent}
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Luật chơi"
            aria-label="Luật chơi Ô Ăn Quan"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {onSendChat && (
            <button
              type="button"
              onClick={() => setShowChat((v) => !v)}
              className="relative p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Trò chuyện"
              aria-label="Mở khung trò chuyện Ô Ăn Quan"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
          )}
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Toàn màn hình"
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      <div className="flex-1 min-h-0 w-full max-w-5xl mx-auto px-2 py-1.5 [@media(min-height:520px)]:py-3 flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2.5 overflow-hidden">
        {/* Top opponent score bar */}
        <div
          data-ui-slot="opponent"
          data-ui-label="Khu Đối Thủ"
          className="shrink-0"
        >
          {renderPlayerBar(topPlayer, true)}
        </div>

        {/* Carved Wooden Ô Ăn Quan Board */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Ô Ăn Quan"
          className="relative flex-1 min-h-0 flex items-center justify-center"
        >
          <div className="w-full h-full max-h-[235px] [@media(min-height:520px)]:max-h-[380px] rounded-[46px] p-2 [@media(min-height:520px)]:p-3.5 bg-gradient-to-b from-[#8b5229] via-[#6b3c1b] to-[#4c2810] border-2 border-amber-400/55 shadow-[0_14px_36px_rgba(0,0,0,0.6),inset_0_2px_4px_rgba(254,243,199,0.28)] flex items-stretch gap-1.5 [@media(min-height:520px)]:gap-2.5">
            {/* Left Semicircular Quan */}
            {leftQuan && renderQuanPit(leftQuan, 'left')}

            {/* Center 5×2 Citizen Pits */}
            <div className="flex-1 min-w-0 grid grid-rows-2 gap-1.5 [@media(min-height:520px)]:gap-2.5">
              <div className="grid grid-cols-5 gap-1.5 [@media(min-height:520px)]:gap-2 min-h-0">
                {topIndices.map((idx) => renderCitizenPit(idx, false))}
              </div>
              <div className="grid grid-cols-5 gap-1.5 [@media(min-height:520px)]:gap-2 min-h-0">
                {bottomIndices.map((idx) => renderCitizenPit(idx, true))}
              </div>
            </div>

            {/* Right Semicircular Quan */}
            {rightQuan && renderQuanPit(rightQuan, 'right')}
          </div>

          {/* Floating Capture Score Pop Badge */}
          {capturePop && selectedCell === null && (
            <div
              key={`cap_pop_${capturePop.key}`}
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 anim-tile-pop px-4 py-1.5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-amber-950 border-2 border-white shadow-[0_8px_28px_rgba(245,158,11,0.75)] flex items-center gap-1.5 font-black text-xs sm:text-sm [@media(min-height:520px)]:text-base"
            >
              <span>{capturePop.isQuan ? '💎' : '✨'}</span>
              <span>
                {capturePop.actorName} {capturePop.isQuan ? 'ĂN QUAN ' : ''}+{capturePop.points} điểm!
              </span>
            </div>
          )}

          {/* Floating Hint Toast (opaque, zero blur) */}
          {hintMove && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-emerald-950/95 border border-emerald-400/80 text-emerald-100 text-[11px] font-extrabold shadow-lg whitespace-nowrap"
            >
              {hintMove.label}
            </div>
          )}

          {/* Floating Direction Action Pills when a pit is selected */}
          {selectedCell !== null && isMyTurn && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-amber-950/95 border border-amber-300/80 shadow-2xl">
              <button
                type="button"
                onClick={() => handleSow('left')}
                aria-label="Rải quân sang trái"
                className={`arcade-btn-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-2.5 rounded-xl bg-gradient-to-b from-amber-400 to-orange-500 text-amber-950 font-black text-xs [@media(min-height:520px)]:text-sm cursor-pointer ${
                  hintMove?.cellIndex === selectedCell && hintMove.visualSide === 'left'
                    ? 'ring-2 ring-emerald-200 shadow-[0_0_18px_rgba(52,211,153,0.95)] animate-pulse'
                    : ''
                }`}
              >
                <ArrowLeft className="w-4 h-4" />
                {hintMove?.cellIndex === selectedCell && hintMove.visualSide === 'left'
                  ? '💡 Rải Trái'
                  : 'Rải Trái'}
              </button>
              <button
                type="button"
                onClick={() => handleSow('right')}
                aria-label="Rải quân sang phải"
                className={`arcade-btn-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-2.5 rounded-xl bg-gradient-to-b from-emerald-400 to-teal-600 text-white font-black text-xs [@media(min-height:520px)]:text-sm cursor-pointer ${
                  hintMove?.cellIndex === selectedCell && hintMove.visualSide === 'right'
                    ? 'ring-2 ring-emerald-100 shadow-[0_0_18px_rgba(52,211,153,0.95)] animate-pulse'
                    : ''
                }`}
              >
                {hintMove?.cellIndex === selectedCell && hintMove.visualSide === 'right'
                  ? '💡 Rải Phải'
                  : 'Rải Phải'}{' '}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                aria-label="Hủy chọn"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom bar: My Score + On-Demand Hint CTA */}
        <div
          data-ui-slot="controls"
          data-ui-label="Bảng Điểm & Gợi Ý"
          className="shrink-0 flex items-center gap-2"
        >
          <div className="flex-1 min-w-0">{renderPlayerBar(bottomPlayer, false)}</div>
          {isMyTurn && state.phase === 'playing' && (
            <button
              type="button"
              onClick={handleRequestHint}
              aria-label="Gợi ý nước đi Ô Ăn Quan tốt nhất"
              className="shrink-0 h-8 sm:h-9 px-3 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 border border-emerald-300/70 text-white text-xs font-black inline-flex items-center gap-1 shadow active:scale-95 transition cursor-pointer"
            >
              <span>💡 Gợi ý</span>
            </button>
          )}
          <div className="hidden md:flex items-center px-3 py-1.5 rounded-xl bg-slate-950/45 border border-white/12 text-[11px] font-bold text-amber-200/90 shrink-0">
            {isMyTurn
              ? selectedCell !== null
                ? 'Chọn hướng Rải Trái hoặc Rải Phải'
                : 'Chạm vào một ô dân của bạn để rải quân'
              : `Đang chờ ${activePlayer?.name ?? 'đối thủ'}...`}
          </div>
        </div>
      </div>

      {/* Toast */}
      {errorToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-rose-600 text-white text-xs font-extrabold shadow-lg"
        >
          {errorToast}
        </div>
      )}

      {/* Game Over Modal (centered, clear of bottom-right Dare Wheel pill) */}
      {state.phase === 'game_over' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/78 p-3">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kết quả ván Ô Ăn Quan"
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-950/96 border border-amber-300/50 p-4 [@media(min-height:520px)]:p-6 text-center shadow-2xl space-y-3"
          >
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-400/25 border border-amber-300/60 text-amber-200 mx-auto">
              <Trophy className="w-6 h-6" />
            </div>
            <h2 className="text-lg [@media(min-height:520px)]:text-2xl font-black text-amber-100">
              {winner ? `${winner.name} Chiến Thắng! 🏆` : 'Hòa Nhau Kịch Tính! 🤝'}
            </h2>
            <p className="text-xs [@media(min-height:520px)]:text-sm text-amber-100/85 font-semibold">
              {state.winReason ?? state.lastEvent}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {state.players.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-2xl p-2.5 border ${
                    p.id === state.winnerId
                      ? 'bg-amber-400/20 border-amber-300/70'
                      : 'bg-white/10 border-white/15'
                  }`}
                >
                  <div className="text-xs font-extrabold text-white truncate">{p.name}</div>
                  <div className="text-lg font-black text-amber-200 tabular-nums">{p.score} đ</div>
                  <div className="text-[10px] text-white/75">Ăn {p.capturedQuan} Quan</div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void dispatchAction({ type: 'next_round', playerId: myPlayerId })}
                aria-label="Chơi ván Ô Ăn Quan tiếp theo"
                className="arcade-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-amber-400 to-orange-500 text-amber-950 font-black text-xs sm:text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Ván Tiếp Theo
              </button>
              {isHost && onBackToLobby && (
                <button
                  type="button"
                  onClick={() => void onBackToLobby()}
                  aria-label="Quay về sảnh để đổi trò chơi"
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm cursor-pointer"
                >
                  Đổi Game
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3"
          onClick={() => setShowRules(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật chơi Ô Ăn Quan"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl bg-slate-950/96 border border-white/20 p-4 space-y-2.5 text-left shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-amber-200">💎 Luật Chơi Ô Ăn Quan</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi Ô Ăn Quan"
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs text-white/90 space-y-1.5 list-disc pl-4 leading-relaxed">
              <li>Mỗi người sở hữu 5 ô dân (5 sỏi/ô); 2 đầu bán nguyệt là 2 Ô Quan (10 điểm/Quan).</li>
              <li>Đến lượt, chọn 1 ô dân có quân của bạn rồi bấm <strong>Rải Trái</strong> hoặc <strong>Rải Phải</strong>.</li>
              <li>Rải hết viên cuối: nếu ô tiếp theo có dân thì bốc rải tiếp; nếu gặp ô trống và ô sau có quân thì <strong>ăn trọn</strong> (ăn liên hoàn nếu tiếp tục cách 1 ô trống!).</li>
              <li>Gặp ô Quan có quân hoặc 2 ô trống liên tiếp sẽ dừng lượt. Hết quân bên mình sẽ tự rải lại 5 quân.</li>
              <li>Khi cả 2 Ô Quan bị ăn hết, dân còn bên nào thuộc người đó — ai cao điểm nhất thắng!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Slide-over Chat Drawer */}
      {showChat && onSendChat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Khung trò chuyện Ô Ăn Quan"
          className="fixed right-2 top-11 bottom-2 w-64 sm:w-72 z-40 rounded-2xl bg-slate-950/96 border border-white/20 flex flex-col overflow-hidden shadow-2xl"
        >
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/15">
            <span className="text-xs font-black text-amber-100">💬 Trò chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              aria-label="Đóng khung trò chuyện"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {onSendReaction && (
            <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/10">
              {REACTION_EMOJIS.slice(0, 6).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  aria-label={`Thả biểu cảm ${emoji}`}
                  className="text-base hover:scale-125 transition-transform cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5 text-xs">
            {chatMessages.length === 0 ? (
              <p className="text-white/55 text-center py-4">Chưa có tin nhắn nào</p>
            ) : (
              chatMessages.slice(-24).map((m) => (
                <div key={m.id} className="rounded-xl bg-white/10 px-2.5 py-1.5">
                  <span className="font-extrabold text-amber-200">{m.senderName}: </span>
                  <span className="text-white/95 break-words">{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleChatSubmit} className="p-2 border-t border-white/15 flex gap-1.5">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Nhắn gì đó..."
              aria-label="Nhập tin nhắn trò chuyện"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-white/15 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
              className="p-1.5 rounded-xl bg-amber-400 text-amber-950 font-black cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
