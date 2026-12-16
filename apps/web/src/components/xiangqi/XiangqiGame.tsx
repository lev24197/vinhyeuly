import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  XIANGQI_COLS,
  XIANGQI_PIECE_LABELS,
  XIANGQI_ROWS,
  findGeneral,
  getAvatarById,
  getLegalXiangqiMoves,
  getNextXiangqiBotAction,
  type ReactionEmoji,
  type ReactionEvent,
  type RoomSnapshot,
  type TransportMode,
  type XiangqiAction,
  type XiangqiMove,
  type XiangqiPieceType,
  type XiangqiSide,
  type XiangqiState,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Check,
  Flag,
  HelpCircle,
  Home,
  Lightbulb,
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
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface XiangqiGameProps {
  snapshot: RoomSnapshot;
  state: XiangqiState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: XiangqiAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const PAD = 40;
const CELL = 52;
const VB_W = PAD * 2 + (XIANGQI_COLS - 1) * CELL; // 496
const VB_H = PAD * 2 + (XIANGQI_ROWS - 1) * CELL; // 548

const VIET_SHORT_LABEL: Record<XiangqiPieceType, string> = {
  general: 'Tướng',
  advisor: 'Sĩ',
  elephant: 'Tượng',
  horse: 'Mã',
  chariot: 'Xe',
  cannon: 'Pháo',
  soldier: 'Tốt',
};

const XIANGQI_PIECE_VALUE: Record<XiangqiPieceType, number> = {
  general: 0,
  chariot: 9,
  cannon: 5,
  horse: 4,
  advisor: 2,
  elephant: 2,
  soldier: 1,
};

const XIANGQI_INITIAL_COUNTS: Record<Exclude<XiangqiPieceType, 'general'>, number> = {
  chariot: 2,
  cannon: 2,
  horse: 2,
  advisor: 2,
  elephant: 2,
  soldier: 5,
};

const XIANGQI_CAPTURE_ORDER: Array<Exclude<XiangqiPieceType, 'general'>> = [
  'chariot',
  'cannon',
  'horse',
  'advisor',
  'elephant',
  'soldier',
];

const QUICK_REACTIONS: ReactionEmoji[] = ['❤️', '🔥', '😂', '😱', '😘', '🎉'];

const MARKER_POINTS: Array<[number, number]> = [
  [2, 1],
  [2, 7],
  [7, 1],
  [7, 7],
  [3, 0],
  [3, 2],
  [3, 4],
  [3, 6],
  [3, 8],
  [6, 0],
  [6, 2],
  [6, 4],
  [6, 6],
  [6, 8],
];

function coordToSvg(row: number, col: number, flipped: boolean): { x: number; y: number } {
  const dr = flipped ? XIANGQI_ROWS - 1 - row : row;
  const dc = flipped ? XIANGQI_COLS - 1 - col : col;
  return { x: PAD + dc * CELL, y: PAD + dr * CELL };
}

function getHanChar(type: XiangqiPieceType, side: XiangqiSide): string {
  return XIANGQI_PIECE_LABELS[side][type].han;
}

export function XiangqiGame({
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
}: XiangqiGameProps) {
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [tacticalHint, setTacticalHint] = useState<{
    fromRow: number;
    fromCol: number;
    toRow: number;
    toCol: number;
    label: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<ReactionEvent & { leftPct: number }>
  >([]);
  const [unreadChat, setUnreadChat] = useState(0);

  const hintTimerRef = useRef<number | null>(null);
  const copiedInviteTimerRef = useRef<number | null>(null);

  const lastReactionIdRef = useRef<string | null>(null);
  const lastMoveCountRef = useRef(state.moveHistory.length);
  const prevPhaseRef = useRef(state.phase);
  const prevChatCountRef = useRef(snapshot.chat.length);

  const currentPlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const redPlayer = state.players.find((p) => p.side === 'r') ?? state.players[0];
  const blackPlayer = state.players.find((p) => p.side === 'b') ?? state.players[1];

  const actingPlayerId = useMemo(() => {
    if (mode === 'local' && currentPlayer && !currentPlayer.isBot) {
      return currentPlayer.id;
    }
    return myPlayerId;
  }, [mode, currentPlayer, myPlayerId]);

  const myPlayer = state.players.find((p) => p.id === actingPlayerId);
  const flipped = mode !== 'local' && myPlayer?.side === 'b';
  const isMyTurn =
    state.phase === 'playing' &&
    Boolean(currentPlayer) &&
    !currentPlayer.isBot &&
    currentPlayer.id === actingPlayerId;
  const isHost = snapshot.hostId === myPlayerId;
  const isGameOver = state.phase === 'game_over';

  const allLegalMoves = useMemo(
    () =>
      state.phase === 'playing' && currentPlayer
        ? getLegalXiangqiMoves(state.board, currentPlayer.side)
        : [],
    [state.phase, state.board, currentPlayer],
  );

  const selectedLegalMoves = useMemo(() => {
    if (!selectedCell || !isMyTurn) return [] as XiangqiMove[];
    return allLegalMoves.filter(
      (m) => m.fromRow === selectedCell.row && m.fromCol === selectedCell.col,
    );
  }, [allLegalMoves, selectedCell, isMyTurn]);

  const validTargetMap = useMemo(() => {
    const map = new Map<string, XiangqiMove>();
    for (const m of selectedLegalMoves) {
      map.set(`${m.toRow},${m.toCol}`, m);
    }
    return map;
  }, [selectedLegalMoves]);

  const checkedGeneralPos = useMemo(() => {
    if (!state.inCheck || !currentPlayer) return null;
    return findGeneral(state.board, currentPlayer.side);
  }, [state.inCheck, state.board, currentPlayer]);

  // O(90) captured pieces & material advantage derived directly from the board
  const materialStats = useMemo(() => {
    const remR: Record<Exclude<XiangqiPieceType, 'general'>, number> = {
      chariot: 0,
      cannon: 0,
      horse: 0,
      advisor: 0,
      elephant: 0,
      soldier: 0,
    };
    const remB: Record<Exclude<XiangqiPieceType, 'general'>, number> = {
      chariot: 0,
      cannon: 0,
      horse: 0,
      advisor: 0,
      elephant: 0,
      soldier: 0,
    };
    let redMat = 0;
    let blackMat = 0;
    for (let i = 0; i < state.board.length; i++) {
      const sq = state.board[i];
      if (!sq || sq.type === 'general') continue;
      if (sq.side === 'r') {
        remR[sq.type] += 1;
        redMat += XIANGQI_PIECE_VALUE[sq.type];
      } else {
        remB[sq.type] += 1;
        blackMat += XIANGQI_PIECE_VALUE[sq.type];
      }
    }
    const capturedByRed: XiangqiPieceType[] = [];
    const capturedByBlack: XiangqiPieceType[] = [];
    for (const pt of XIANGQI_CAPTURE_ORDER) {
      const missB = Math.max(0, XIANGQI_INITIAL_COUNTS[pt] - remB[pt]);
      for (let k = 0; k < missB; k++) capturedByRed.push(pt);
      const missR = Math.max(0, XIANGQI_INITIAL_COUNTS[pt] - remR[pt]);
      for (let k = 0; k < missR; k++) capturedByBlack.push(pt);
    }
    return {
      capturedByRed,
      capturedByBlack,
      balance: redMat - blackMat,
    };
  }, [state.board]);

  const clearHint = () => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setTacticalHint(null);
  };

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
      if (copiedInviteTimerRef.current !== null) {
        window.clearTimeout(copiedInviteTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setSelectedCell(null);
    clearHint();
  }, [state.currentPlayerIndex, state.roundNumber, state.phase, state.moveHistory.length]);

  useEffect(() => {
    if (state.moveHistory.length > lastMoveCountRef.current) {
      if (state.inCheck) {
        soundManager.playAlert();
      } else if (state.lastMove?.captured) {
        soundManager.playBigHit();
      } else {
        soundManager.playStone();
      }
    }
    lastMoveCountRef.current = state.moveHistory.length;
  }, [state.moveHistory.length, state.inCheck, state.lastMove]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      if (state.winnerId) {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.55 },
          colors: ['#EF4444', '#F59E0B', '#FDE68A', '#FB7185'],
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
    if (copiedInviteTimerRef.current !== null) {
      window.clearTimeout(copiedInviteTimerRef.current);
    }
    copiedInviteTimerRef.current = window.setTimeout(() => {
      copiedInviteTimerRef.current = null;
      setCopiedInvite(false);
    }, 1800);
  };

  const dispatchAction = async (action: XiangqiAction) => {
    if (busy) return;
    clearHint();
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
  };

  // On-demand tactical hint — NEVER runs during render, computed strictly on tap!
  const handleRequestHint = () => {
    if (!isMyTurn || isGameOver || busy) return;
    const simulatedState: XiangqiState = {
      ...state,
      players: state.players.map((p, idx) =>
        idx === state.currentPlayerIndex ? { ...p, isBot: true } : p,
      ),
    };
    const suggestion = getNextXiangqiBotAction(simulatedState);
    if (!suggestion || suggestion.type !== 'move') return;

    const moving = state.board[suggestion.fromRow * XIANGQI_COLS + suggestion.fromCol];
    const target = state.board[suggestion.toRow * XIANGQI_COLS + suggestion.toCol];
    const pieceLabel = moving ? VIET_SHORT_LABEL[moving.type] : 'Quân';
    const targetDesc = target
      ? `ăn ${VIET_SHORT_LABEL[target.type]} (cột ${suggestion.toCol + 1})`
      : `ô (${suggestion.toCol + 1}, ${XIANGQI_ROWS - suggestion.toRow})`;

    clearHint();
    setSelectedCell({ row: suggestion.fromRow, col: suggestion.fromCol });
    setTacticalHint({
      fromRow: suggestion.fromRow,
      fromCol: suggestion.fromCol,
      toRow: suggestion.toRow,
      toCol: suggestion.toCol,
      label: `${pieceLabel} (cột ${suggestion.fromCol + 1}) → ${targetDesc}`,
    });
    soundManager.playCorrect();
    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null;
      setTacticalHint(null);
    }, 3500);
  };

  const handlePointClick = (row: number, col: number) => {
    if (!isMyTurn || busy) return;
    const targetMove = validTargetMap.get(`${row},${col}`);
    if (selectedCell && targetMove) {
      setSelectedCell(null);
      void dispatchAction({
        type: 'move',
        playerId: actingPlayerId,
        fromRow: targetMove.fromRow,
        fromCol: targetMove.fromCol,
        toRow: targetMove.toRow,
        toCol: targetMove.toCol,
      });
      return;
    }

    const piece = state.board[row * XIANGQI_COLS + col];
    if (piece && piece.side === currentPlayer.side) {
      if (selectedCell && selectedCell.row === row && selectedCell.col === col) {
        setSelectedCell(null);
      } else {
        setSelectedCell({ row, col });
        soundManager.playStone();
      }
      return;
    }

    setSelectedCell(null);
  };

  const handleSendChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  const topPlayer = flipped ? redPlayer : blackPlayer;
  const bottomPlayer = flipped ? blackPlayer : redPlayer;
  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId)
    : null;

  // Keyboard accessibility: Esc clears selection/modals; H triggers on-demand tactical hint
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
        if (selectedCell) {
          setSelectedCell(null);
          return;
        }
        if (tacticalHint) {
          setTacticalHint(null);
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.key === 'h' || e.key === 'H') && isMyTurn && !isGameOver && !busy) {
        e.preventDefault();
        handleRequestHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, handleRequestHint, isGameOver, isMyTurn, selectedCell, showChat, showRules, tacticalHint]);

  return (
    <GameChromeV3
      preset="wood_royal"
      celebrate={isGameOver && Boolean(state.winnerId)}
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => (isHost ? void onBackToLobby() : onLeave())}
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1 text-[11px] font-bold transition cursor-pointer"
            title={isHost ? 'Về sảnh phòng' : 'Rời phòng'}
            aria-label={isHost ? 'Về sảnh phòng' : 'Rời phòng'}
          >
            {isHost ? <ArrowLeft className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isHost ? 'Sảnh' : 'Thoát'}</span>
          </button>
          <div className="flex items-center gap-1 px-1.5 min-[740px]:px-2 py-0.5 rounded-lg bg-rose-500/25 border border-amber-300/35">
            <span className="text-sm leading-none">🏮</span>
            <span className="text-[11px] sm:text-xs font-black tracking-tight truncate max-w-[96px] sm:max-w-[150px]">
              <span className="md:hidden">Cờ Tướng</span>
              <span className="hidden md:inline">Cờ Tướng VN</span>
            </span>
          </div>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Sao chép mã mời"
              aria-label="Sao chép mã mời phòng Cờ Tướng"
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
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border flex items-center gap-1.5 truncate ${
            state.inCheck && !isGameOver
              ? 'bg-red-600/90 border-amber-200 text-white animate-pulse'
              : isGameOver
                ? 'bg-amber-500/90 border-amber-200 text-slate-950'
                : 'bg-slate-900/65 border-white/20 text-amber-100'
          }`}
        >
          <span>
            {isGameOver
              ? winnerPlayer
                ? `👑 ${winnerPlayer.name} thắng!`
                : '🤝 Hòa cờ!'
              : state.inCheck
                ? `⚠️ CHIẾU TƯỚNG! Lượt ${currentPlayer?.name}`
                : isMyTurn
                  ? `✨ Lượt ${currentPlayer?.side === 'r' ? 'Quân Đỏ' : 'Quân Đen'} (${currentPlayer?.name})`
                  : `⏳ Chờ ${currentPlayer?.name}...`}
          </span>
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
            className="relative h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
            title="Chat & Cảm xúc"
            aria-label="Mở khung trò chuyện và cảm xúc"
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
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
            title="Luật Cờ Tướng"
            aria-label="Luật Cờ Tướng Việt Nam"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-200" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 hidden md:flex items-center justify-center transition cursor-pointer"
            title="Toàn màn hình"
            aria-label="Toàn màn hình"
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
        {/* LEFT/CENTER: Authentic 9x10 Rosewood Xiangqi SVG Board */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Chơi"
          className="flex-1 min-w-0 h-full flex items-center justify-center relative overflow-hidden"
        >
          <div className="h-full max-h-full max-w-full aspect-[496/548] p-1.5 [@media(min-height:520px)]:p-2 rounded-2xl bg-gradient-to-br from-[#6D3B1D] via-[#4A2511] to-[#2C1308] border-2 border-amber-400/55 shadow-[0_14px_38px_rgba(0,0,0,0.6)] flex items-center justify-center">
            <svg
              viewBox={`0 0 ${VB_W} ${VB_H}`}
              className="w-full h-full rounded-xl select-none"
              role="img"
              aria-label="Bàn Cờ Tướng Việt Nam 9x10"
            >
              <defs>
                <radialGradient id="xqWoodBg" cx="50%" cy="48%" r="65%">
                  <stop offset="0%" stopColor="#F5DBA8" />
                  <stop offset="65%" stopColor="#E5BC7A" />
                  <stop offset="100%" stopColor="#CFA05B" />
                </radialGradient>
                <radialGradient id="xqDiscGrad" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#FFFDF7" />
                  <stop offset="68%" stopColor="#F4E2BE" />
                  <stop offset="100%" stopColor="#D4B47C" />
                </radialGradient>
              </defs>

              {/* Warm Lacquered Wood Surface */}
              <rect x="0" y="0" width={VB_W} height={VB_H} rx="12" fill="url(#xqWoodBg)" />
              <rect
                x="14"
                y="14"
                width={VB_W - 28}
                height={VB_H - 28}
                rx="6"
                fill="none"
                stroke="#6D3B1A"
                strokeWidth="2.5"
                strokeOpacity="0.7"
              />
              <rect
                x={PAD}
                y={PAD}
                width={(XIANGQI_COLS - 1) * CELL}
                height={(XIANGQI_ROWS - 1) * CELL}
                fill="none"
                stroke="#5A2E12"
                strokeWidth="2.2"
              />

              {/* Horizontal Grid Lines */}
              {Array.from({ length: XIANGQI_ROWS }).map((_, r) => {
                const y = PAD + r * CELL;
                return (
                  <line
                    key={`h-${r}`}
                    x1={PAD}
                    y1={y}
                    x2={PAD + (XIANGQI_COLS - 1) * CELL}
                    y2={y}
                    stroke="#5A2E12"
                    strokeWidth="1.4"
                    strokeOpacity="0.88"
                  />
                );
              })}

              {/* Vertical Grid Lines (split by river on inner cols 1..7) */}
              {Array.from({ length: XIANGQI_COLS }).map((_, c) => {
                const x = PAD + c * CELL;
                if (c === 0 || c === XIANGQI_COLS - 1) {
                  return (
                    <line
                      key={`v-${c}`}
                      x1={x}
                      y1={PAD}
                      x2={x}
                      y2={PAD + (XIANGQI_ROWS - 1) * CELL}
                      stroke="#5A2E12"
                      strokeWidth="1.8"
                    />
                  );
                }
                return (
                  <g key={`v-${c}`}>
                    <line
                      x1={x}
                      y1={PAD}
                      x2={x}
                      y2={PAD + 4 * CELL}
                      stroke="#5A2E12"
                      strokeWidth="1.4"
                      strokeOpacity="0.88"
                    />
                    <line
                      x1={x}
                      y1={PAD + 5 * CELL}
                      x2={x}
                      y2={PAD + 9 * CELL}
                      stroke="#5A2E12"
                      strokeWidth="1.4"
                      strokeOpacity="0.88"
                    />
                  </g>
                );
              })}

              {/* River Shading & Sở Hà · Hán Giới Calligraphy */}
              <rect
                x={PAD + 1}
                y={PAD + 4 * CELL + 1}
                width={(XIANGQI_COLS - 1) * CELL - 2}
                height={CELL - 2}
                fill="#E0C38A"
                fillOpacity="0.45"
              />
              <text
                x={PAD + 1.9 * CELL}
                y={PAD + 4.5 * CELL + 7}
                textAnchor="middle"
                fill="#6E3916"
                fillOpacity="0.85"
                fontSize="20"
                fontWeight="800"
                fontFamily="serif"
              >
                楚 河 · Sở Hà
              </text>
              <text
                x={PAD + 6.1 * CELL}
                y={PAD + 4.5 * CELL + 7}
                textAnchor="middle"
                fill="#6E3916"
                fillOpacity="0.85"
                fontSize="20"
                fontWeight="800"
                fontFamily="serif"
              >
                Hán Giới · 漢 界
              </text>

              {/* Top & Bottom 3x3 Palace Diagonals */}
              <g stroke="#5A2E12" strokeWidth="1.5" strokeOpacity="0.85">
                <line x1={PAD + 3 * CELL} y1={PAD} x2={PAD + 5 * CELL} y2={PAD + 2 * CELL} />
                <line x1={PAD + 5 * CELL} y1={PAD} x2={PAD + 3 * CELL} y2={PAD + 2 * CELL} />
                <line x1={PAD + 3 * CELL} y1={PAD + 7 * CELL} x2={PAD + 5 * CELL} y2={PAD + 9 * CELL} />
                <line x1={PAD + 5 * CELL} y1={PAD + 7 * CELL} x2={PAD + 3 * CELL} y2={PAD + 9 * CELL} />
              </g>

              {/* Star / Cannon & Soldier Point Markers */}
              {MARKER_POINTS.map(([mr, mc]) => {
                const { x, y } = coordToSvg(mr, mc, flipped);
                const g = 5;
                const l = 7;
                const showLeft = (flipped ? 8 - mc : mc) > 0;
                const showRight = (flipped ? 8 - mc : mc) < 8;
                return (
                  <g key={`mk-${mr}-${mc}`} stroke="#6A3818" strokeWidth="1.3" fill="none" strokeOpacity="0.7">
                    {showLeft && (
                      <>
                        <path d={`M ${x - g - l} ${y - g} H ${x - g} V ${y - g - l}`} />
                        <path d={`M ${x - g - l} ${y + g} H ${x - g} V ${y + g + l}`} />
                      </>
                    )}
                    {showRight && (
                      <>
                        <path d={`M ${x + g + l} ${y - g} H ${x + g} V ${y - g - l}`} />
                        <path d={`M ${x + g + l} ${y + g} H ${x + g} V ${y + g + l}`} />
                      </>
                    )}
                  </g>
                );
              })}

              {/* Last Move Origin + Destination Ripple + Capture Flash */}
              {state.lastMove && (() => {
                const fromPt = coordToSvg(state.lastMove.fromRow, state.lastMove.fromCol, flipped);
                const toPt = coordToSvg(state.lastMove.toRow, state.lastMove.toCol, flipped);
                const moveSeq = state.moveHistory.length;
                return (
                  <g key={`xq-lm-${moveSeq}`} className="pointer-events-none">
                    {/* Origin marker */}
                    <circle
                      cx={fromPt.x}
                      cy={fromPt.y}
                      r={20}
                      fill="rgba(245,158,11,0.16)"
                      stroke="#D97706"
                      strokeWidth="2.6"
                      strokeDasharray="5 3"
                      className="anim-origin-marker"
                      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    />
                    <circle cx={fromPt.x} cy={fromPt.y} r={5} fill="#D97706" fillOpacity="0.7" />

                    {/* Destination ripple & capture flash */}
                    <circle
                      cx={toPt.x}
                      cy={toPt.y}
                      r={24}
                      fill={
                        state.lastMove.captured
                          ? 'rgba(239,68,68,0.34)'
                          : 'rgba(245,158,11,0.26)'
                      }
                      stroke={state.lastMove.captured ? '#EF4444' : '#F59E0B'}
                      strokeWidth="3.2"
                      className="anim-cell-ripple"
                      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    />
                  </g>
                );
              })()}

              {/* Interactive Intersection Targets + Pieces */}
              {Array.from({ length: XIANGQI_ROWS * XIANGQI_COLS }).map((_, idx) => {
                const r = Math.floor(idx / XIANGQI_COLS);
                const c = idx % XIANGQI_COLS;
                const { x, y } = coordToSvg(r, c, flipped);
                const piece = state.board[idx];
                const isSelected = selectedCell?.row === r && selectedCell?.col === c;
                const isTarget = validTargetMap.has(`${r},${c}`);
                const isCheckedGen =
                  checkedGeneralPos?.row === r && checkedGeneralPos?.col === c;
                const isLastTo =
                  state.lastMove?.toRow === r && state.lastMove?.toCol === c;
                const isRed = piece?.side === 'r';

                return (
                  <g
                    key={`pt-${r}-${c}`}
                    role="button"
                    tabIndex={isMyTurn && (piece || isTarget) ? 0 : -1}
                    aria-label={`Giao điểm hàng ${r + 1} cột ${c + 1}${piece ? ` (${piece.side === 'r' ? 'Đỏ' : 'Đen'} ${VIET_SHORT_LABEL[piece.type]})` : ''}`}
                    onClick={() => handlePointClick(r, c)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handlePointClick(r, c);
                      }
                    }}
                    className={isMyTurn ? 'cursor-pointer focus:outline-none' : ''}
                  >
                    {/* Generous transparent touch hit area */}
                    <circle cx={x} cy={y} r={24} fill="transparent" />

                    {/* Legal Move Dot (empty intersection) */}
                    {isTarget && !piece && (
                      <g>
                        <circle cx={x} cy={y} r={10} fill="#10B981" fillOpacity="0.32" />
                        <circle
                          cx={x}
                          cy={y}
                          r={6}
                          fill="#059669"
                          stroke="#ECFDF5"
                          strokeWidth="1.8"
                        />
                      </g>
                    )}

                    {/* Piece Disc */}
                    {piece && (
                      <g
                        key={isLastTo ? `xq-drop-${state.moveHistory.length}` : undefined}
                        className={isLastTo ? 'anim-piece-drop' : undefined}
                        style={
                          isLastTo
                            ? { transformBox: 'fill-box', transformOrigin: 'center' }
                            : undefined
                        }
                      >
                        {/* Fast zero-filter depth shadow under wooden piece */}
                        <circle cx={x} cy={y + 2.4} r={21.5} fill="rgba(35,18,7,0.42)" />
                        {/* Checked General Crimson Pulse */}
                        {isCheckedGen && (
                          <circle
                            cx={x}
                            cy={y}
                            r={25}
                            fill="rgba(220,38,38,0.35)"
                            stroke="#EF4444"
                            strokeWidth="3"
                          />
                        )}

                        {/* Selected Golden Halo */}
                        {isSelected && (
                          <circle
                            cx={x}
                            cy={y}
                            r={24.5}
                            fill="rgba(250,204,21,0.35)"
                            stroke="#FACC15"
                            strokeWidth="3"
                          />
                        )}

                        {/* Capture Target Emerald Ring */}
                        {isTarget && (
                          <circle
                            cx={x}
                            cy={y}
                            r={24.5}
                            fill="rgba(16,185,129,0.25)"
                            stroke="#10B981"
                            strokeWidth="3.2"
                          />
                        )}

                        {/* Lacquer Wooden Piece Base */}
                        <circle
                          cx={x}
                          cy={y}
                          r={21.5}
                          fill="url(#xqDiscGrad)"
                          stroke={isRed ? '#B91C1C' : '#1E293B'}
                          strokeWidth="2.4"
                        />
                        <circle
                          cx={x}
                          cy={y}
                          r={18}
                          fill="none"
                          stroke={isRed ? '#DC2626' : '#334155'}
                          strokeWidth="1"
                          strokeOpacity="0.7"
                        />

                        {/* Traditional Han Character */}
                        <text
                          x={x}
                          y={y + 2}
                          textAnchor="middle"
                          fill={isRed ? '#B91C1C' : '#0F172A'}
                          fontSize="20"
                          fontWeight="900"
                          fontFamily="serif"
                        >
                          {getHanChar(piece.type, piece.side)}
                        </text>

                        {/* Clear Vietnamese Piece Subtitle */}
                        <text
                          x={x}
                          y={y + 14.5}
                          textAnchor="middle"
                          fill={isRed ? '#991B1B' : '#1E293B'}
                          fontSize="7.4"
                          fontWeight="800"
                          fontFamily="sans-serif"
                        >
                          {VIET_SHORT_LABEL[piece.type]}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* On-Demand Tactical Hint Overlay (pulsing emerald from -> to guide) */}
              {tacticalHint && !isGameOver && (() => {
                const fromPt = coordToSvg(tacticalHint.fromRow, tacticalHint.fromCol, flipped);
                const toPt = coordToSvg(tacticalHint.toRow, tacticalHint.toCol, flipped);
                return (
                  <g className="pointer-events-none">
                    <line
                      x1={fromPt.x}
                      y1={fromPt.y}
                      x2={toPt.x}
                      y2={toPt.y}
                      stroke="#10B981"
                      strokeWidth="4"
                      strokeDasharray="7 5"
                      strokeLinecap="round"
                      strokeOpacity="0.92"
                    />
                    <circle
                      cx={fromPt.x}
                      cy={fromPt.y}
                      r={24.5}
                      fill="rgba(16,185,129,0.22)"
                      stroke="#34D399"
                      strokeWidth="3.2"
                      strokeDasharray="5 3"
                    />
                    <circle
                      cx={toPt.x}
                      cy={toPt.y}
                      r={24.5}
                      fill="rgba(16,185,129,0.3)"
                      stroke="#10B981"
                      strokeWidth="3.6"
                      className="anim-cell-ripple"
                      style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    />
                  </g>
                );
              })()}
            </svg>
          </div>

          {/* Tactical Hint Toast Pill */}
          {tacticalHint && !isGameOver && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-emerald-600/95 border border-emerald-200/80 text-white text-[11px] font-black shadow-xl whitespace-nowrap animate-pop-in">
              💡 Gợi ý: {tacticalHint.label}
            </div>
          )}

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

          {/* Terminal Winner Overlay (centered on board, clear of Dare Wheel!) */}
          {isGameOver && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3">
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Kết quả ván Cờ Tướng"
                className="bg-slate-900/95 rounded-2xl p-4 [@media(min-height:520px)]:p-5 max-w-xs w-full text-center border border-amber-300/50 shadow-2xl space-y-2.5 animate-pop-in"
              >
                <div className="text-3xl leading-none">{winnerPlayer ? '🏆' : '🤝'}</div>
                <div className="text-base [@media(min-height:520px)]:text-lg font-black text-amber-200">
                  {winnerPlayer ? `${winnerPlayer.name} chiếu bí!` : 'Hòa Cờ Tướng!'}
                </div>
                <p className="text-xs text-white/85 font-semibold leading-snug">
                  {state.winReason ?? state.lastEvent}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void dispatchAction({ type: 'next_round', playerId: actingPlayerId })}
                    aria-label="Chơi ván Cờ Tướng mới"
                    className="arcade-btn-3d px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Ván mới
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void dispatchAction({ type: 'reset_game', playerId: actingPlayerId })}
                    aria-label="Đặt lại trận Cờ Tướng"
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

        {/* RIGHT HUD RAIL */}
        <aside
          data-ui-slot="sidebar"
          data-ui-label="Bảng Điểm & Thao Tác"
          className={`w-[176px] min-[740px]:w-[224px] [@media(min-height:520px)]:w-[270px] shrink-0 h-full flex flex-col gap-1.5 [@media(min-height:520px)]:gap-2 min-h-0 ${
            isGameOver ? 'pb-11' : ''
          }`}
        >
          {[topPlayer, bottomPlayer].map((p) => {
            if (!p) return null;
            const avatar = getAvatarById(p.avatarId);
            const active = state.phase === 'playing' && currentPlayer?.id === p.id;
            const isRedSide = p.side === 'r';
            const advantage = isRedSide ? materialStats.balance : -materialStats.balance;
            const capturedList = isRedSide
              ? materialStats.capturedByRed
              : materialStats.capturedByBlack;
            return (
              <div
                key={p.id}
                className={`rounded-xl px-2.5 py-1.5 [@media(min-height:520px)]:p-2.5 border transition ${
                  active
                    ? isRedSide
                      ? 'bg-rose-500/25 border-rose-300/75 shadow-[0_0_16px_rgba(244,63,94,0.3)]'
                      : 'bg-amber-500/25 border-amber-300/75 shadow-[0_0_16px_rgba(245,158,11,0.28)]'
                    : 'bg-slate-950/50 border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base leading-none shrink-0">{avatar.emoji}</span>
                    <div className="min-w-0">
                      <div className="text-[11px] [@media(min-height:520px)]:text-xs font-extrabold truncate flex items-center gap-1">
                        <span className={isRedSide ? 'text-rose-300' : 'text-slate-300'}>
                          {isRedSide ? '帥' : '將'}
                        </span>
                        <span className="truncate">{p.name}</span>
                      </div>
                      <div className="text-[9px] text-amber-200/80 font-bold flex items-center gap-1">
                        <span>{isRedSide ? 'Quân Đỏ' : 'Quân Đen'}</span>
                        {advantage > 0 && (
                          <span className="px-1 py-0.2 rounded-full bg-emerald-500/25 border border-emerald-300/45 text-emerald-200 font-black">
                            +{advantage}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="px-2 py-0.5 rounded-lg bg-white/10 text-xs font-black text-amber-200 shrink-0">
                    {state.scores[p.id] ?? 0}
                  </div>
                </div>
                {capturedList.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-0.5">
                    {capturedList.slice(0, 10).map((cap, i) => (
                      <span
                        key={`${cap}-${i}`}
                        className={`px-1 rounded text-[10px] font-black leading-tight ${
                          isRedSide
                            ? 'bg-slate-800 text-slate-200 border border-slate-500/60'
                            : 'bg-rose-950/90 text-rose-200 border border-rose-400/50'
                        }`}
                      >
                        {getHanChar(cap, isRedSide ? 'b' : 'r')}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Status & Event Box */}
          <div className="flex-1 min-h-0 rounded-xl bg-slate-950/50 border border-white/15 p-2 flex flex-col gap-1 overflow-hidden">
            <div className="flex items-center justify-between text-[10px] font-black text-amber-200/90 uppercase tracking-wider">
              <span>Ván #{state.roundNumber}</span>
              <span>Nước {state.moveHistory.length}</span>
            </div>
            <div className="text-[11px] text-white/90 font-semibold leading-snug line-clamp-3">
              {actionError ?? state.lastEvent}
            </div>
            {state.inCheck && !isGameOver && (
              <div className="mt-auto px-2 py-1 rounded-lg bg-red-600/80 border border-amber-200/70 text-[10px] font-black text-center">
                ⚠️ Đang bị Chiếu Tướng!
              </div>
            )}
          </div>

          {/* Quick Reactions */}
          <div className="flex items-center justify-between gap-1 px-1.5 py-1 rounded-xl bg-slate-950/45 border border-white/10">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void onSendReaction(emoji)}
                aria-label={`Thả biểu cảm ${emoji}`}
                className="flex-1 h-6 rounded-lg hover:bg-white/15 text-sm leading-none flex items-center justify-center transition active:scale-90 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1 min-[740px]:gap-1.5">
            {state.phase === 'playing' ? (
              <>
                {isMyTurn && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRequestHint}
                    className="px-1.5 min-[740px]:px-2.5 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/50 text-emerald-100 font-extrabold text-[10px] min-[740px]:text-[11px] inline-flex items-center justify-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap"
                    title="Gợi ý nước đi chiến thuật tốt nhất (Phím H)"
                    aria-label="Gợi ý nước đi Cờ Tướng tốt nhất"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    Gợi ý
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void dispatchAction({ type: 'resign', playerId: actingPlayerId })}
                  aria-label="Xin thua ván Cờ Tướng hiện tại"
                  className="flex-1 min-w-0 px-1 py-1.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/40 text-rose-100 font-extrabold text-[10px] min-[740px]:text-[11px] inline-flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
                >
                  <Flag className="w-3 h-3 min-[740px]:w-3.5 min-[740px]:h-3.5 shrink-0" />
                  <span className="truncate">Xin thua</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void dispatchAction({ type: 'next_round', playerId: actingPlayerId })}
                  className="px-2 min-[740px]:px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-[11px] inline-flex items-center gap-1 transition cursor-pointer shrink-0"
                  title="Ván mới"
                  aria-label="Chơi ván Cờ Tướng mới"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void dispatchAction({ type: 'next_round', playerId: actingPlayerId })}
                aria-label="Chơi ván Cờ Tướng tiếp theo"
                className="arcade-btn-3d flex-1 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Ván tiếp theo
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Khung trò chuyện Cờ Tướng"
          className="absolute top-9 right-0 bottom-0 w-72 max-w-[85vw] z-40 bg-slate-950/96 border-l border-white/15 flex flex-col p-3 gap-2 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-amber-200">💬 Trò chuyện cặp đôi</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              aria-label="Đóng khung trò chuyện"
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
                aria-label={`Thả biểu cảm ${emoji}`}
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
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Luật Cờ Tướng Việt Nam"
            className="bg-slate-900/95 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 border border-amber-300/40 shadow-2xl space-y-2.5 text-xs text-white/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-amber-200">🏮 Luật Cờ Tướng Việt Nam</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật Cờ Tướng"
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
              <li><b>Quân Đỏ</b> đi trước. Quân đi theo các giao điểm trên bàn cờ 9×10.</li>
              <li><b>Tướng & Sĩ</b> chỉ đi trong Cung 3×3; hai Tướng không được nhìn mặt nhau (<b>Lộ mặt Tướng</b>).</li>
              <li><b>Tượng</b> đi chéo 2 ô không sang sông (bị cản mắt Tượng); <b>Mã</b> đi chữ L (bị cản chân Mã); <b>Pháo</b> nhảy qua đúng 1 ngòi để ăn quân; <b>Tốt</b> qua sông đi thêm sang ngang.</li>
              <li><b>Chiếu bí</b> hoặc làm đối phương <b>khốn bí</b> (hết nước đi hợp lệ) sẽ giành chiến thắng!</li>
            </ul>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
