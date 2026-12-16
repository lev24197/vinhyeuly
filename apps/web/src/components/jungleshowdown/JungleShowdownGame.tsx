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
  JUNGLE_ANIMALS,
  JUNGLE_COLS,
  JUNGLE_RANK_ORDER_DESC,
  JUNGLE_ROWS,
  findBestJungleMoveForSide,
  getJungleCurrentPlayer,
  getJunglePlayer,
  getJungleTerrain,
  getLegalJungleMoves,
  isPieceTrapped,
  type JungleAction,
  type JungleMove,
  type JunglePlayer,
  type JungleState,
} from '../../../../../packages/shared/src/games/jungleshowdown/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Lightbulb,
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
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface JungleShowdownGameProps {
  snapshot: RoomSnapshot;
  state: JungleState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: JungleAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

export function JungleShowdownGame({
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
}: JungleShowdownGameProps) {
  const [busy, setBusy] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [hintMove, setHintMove] = useState<JungleMove | null>(null);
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

  const lastBannerKeyRef = useRef<string>('');
  const celebratedMatchRef = useRef<string | null>(null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const ribbonTimerRef = useRef<number | null>(null);

  const isHost = snapshot.hostId === myPlayerId;
  const isLocalHotSeat =
    mode === 'local' &&
    state.players.length >= 2 &&
    state.players.every((p) => !p.isBot);

  const currentPlayer = getJungleCurrentPlayer(state);
  const myPlayer = getJunglePlayer(state, myPlayerId) ?? state.players[0];
  const redPlayer = state.players.find((p) => p.side === 'red') ?? state.players[0];
  const bluePlayer = state.players.find((p) => p.side === 'blue') ?? state.players[1];

  const isMyTurn =
    state.phase === 'playing' &&
    (isLocalHotSeat ? !currentPlayer.isBot : currentPlayer.id === myPlayerId);

  const flipBoard = !isLocalHotSeat && myPlayer?.side === 'blue';
  const isGameOver = state.phase === 'game_over';
  const isWinner = isGameOver && state.winnerId === myPlayer?.id;
  const unreadChatCount = showChat ? 0 : Math.max(0, snapshot.chat.length - readChatCount);

  const legalMovesForSelected = useMemo(() => {
    if (!selectedCell || !isMyTurn) return [];
    const piece = state.board[selectedCell.row]?.[selectedCell.col];
    if (!piece || piece.side !== currentPlayer.side) return [];
    return getLegalJungleMoves(state.board, selectedCell.row, selectedCell.col);
  }, [currentPlayer.side, isMyTurn, selectedCell, state.board]);

  const legalMoveMap = useMemo(() => {
    const map = new Map<string, JungleMove>();
    for (const m of legalMovesForSelected) {
      map.set(`${m.toRow},${m.toCol}`, m);
    }
    return map;
  }, [legalMovesForSelected]);

  const selectedPiece = selectedCell
    ? state.board[selectedCell.row]?.[selectedCell.col] ?? null
    : null;

  // Clear selection & hint whenever turn advances
  useEffect(() => {
    setSelectedCell(null);
    setHintMove(null);
  }, [state.turnCount, state.phase]);

  // Fullscreen sync & timer teardown
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (ribbonTimerRef.current !== null) {
        window.clearTimeout(ribbonTimerRef.current);
      }
    };
  }, []);

  // Mark chat read when open
  useEffect(() => {
    if (showChat) {
      setReadChatCount(snapshot.chat.length);
    }
  }, [showChat, snapshot.chat.length]);

  // Floating reactions feed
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

  // 1.4s zero-blur Callout Ribbon & SFX for dramatic plays
  useEffect(() => {
    if (!state.lastBanner) return;
    const key = `${state.turnCount}_${state.phase}_${state.lastBanner}`;
    if (lastBannerKeyRef.current === key) return;
    lastBannerKeyRef.current = key;

    setCalloutRibbon(state.lastBanner);
    if (ribbonTimerRef.current !== null) {
      window.clearTimeout(ribbonTimerRef.current);
    }
    ribbonTimerRef.current = window.setTimeout(() => {
      setCalloutRibbon(null);
      ribbonTimerRef.current = null;
    }, 1400);

    if (
      state.lastBanner.includes('VOI') ||
      state.lastBanner.includes('CHIẾM HANG') ||
      state.lastBanner.includes('NHẢY')
    ) {
      soundManager.playBigHit();
      triggerHaptic('success');
    } else if (state.lastBanner.includes('SẬP BẪY') || state.lastBanner.includes('HẠ GỤC')) {
      soundManager.playCorrect();
      triggerHaptic('medium');
    }
  }, [state.lastBanner, state.phase, state.turnCount]);

  // Match celebration confetti on game_over
  useEffect(() => {
    if (state.phase !== 'game_over' || !state.winnerId) {
      celebratedMatchRef.current = null;
      return;
    }
    const key = `${state.winnerId}_${state.turnCount}_${state.updatedAt}`;
    if (celebratedMatchRef.current === key) return;
    celebratedMatchRef.current = key;

    if (state.winnerId === myPlayer?.id || isLocalHotSeat) {
      soundManager.playWin();
      triggerHaptic('success');
      void confetti({
        particleCount: 80,
        spread: 80,
        origin: { y: 0.56 },
        disableForReducedMotion: true,
      });
    } else {
      soundManager.playAlert();
    }
  }, [isLocalHotSeat, myPlayer?.id, state.phase, state.turnCount, state.updatedAt, state.winnerId]);

  const dispatchAction = useCallback(
    async (action: JungleAction) => {
      if (busy) return;
      setBusy(true);
      try {
        await onAction(action);
      } finally {
        setBusy(false);
      }
    },
    [busy, onAction],
  );

  const handleCellClick = useCallback(
    (row: number, col: number) => {
      if (!isMyTurn || busy) return;

      const clickedMove = legalMoveMap.get(`${row},${col}`);
      if (clickedMove && selectedCell) {
        soundManager.playStone();
        triggerHaptic(clickedMove.isCapture ? 'medium' : 'light');
        setSelectedCell(null);
        setHintMove(null);
        void dispatchAction({
          type: 'MOVE_PIECE',
          playerId: currentPlayer.id,
          fromRow: selectedCell.row,
          fromCol: selectedCell.col,
          toRow: row,
          toCol: col,
        });
        return;
      }

      const cellPiece = state.board[row]?.[col];
      if (cellPiece && cellPiece.side === currentPlayer.side) {
        if (selectedCell && selectedCell.row === row && selectedCell.col === col) {
          setSelectedCell(null);
        } else {
          soundManager.playCardDeal();
          triggerHaptic('light');
          setSelectedCell({ row, col });
        }
        return;
      }

      setSelectedCell(null);
    },
    [busy, currentPlayer.id, currentPlayer.side, dispatchAction, isMyTurn, legalMoveMap, selectedCell, state.board],
  );

  const handleRequestHint = useCallback(() => {
    if (!isMyTurn || busy) return;
    const best = findBestJungleMoveForSide(state, currentPlayer.side);
    if (!best) return;
    soundManager.playCorrect();
    triggerHaptic('light');
    setHintMove(best);
    setSelectedCell({ row: best.fromRow, col: best.fromCol });
  }, [busy, currentPlayer.side, isMyTurn, state]);

  const handleRematch = useCallback(() => {
    soundManager.playCorrect();
    void dispatchAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId });
  }, [dispatchAction, myPlayer?.id, myPlayerId]);

  const handleCopyInvite = async () => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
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

  const rowIndices = useMemo(
    () =>
      flipBoard
        ? Array.from({ length: JUNGLE_ROWS }, (_, i) => JUNGLE_ROWS - 1 - i)
        : Array.from({ length: JUNGLE_ROWS }, (_, i) => i),
    [flipBoard],
  );

  const colIndices = useMemo(
    () =>
      flipBoard
        ? Array.from({ length: JUNGLE_COLS }, (_, i) => JUNGLE_COLS - 1 - i)
        : Array.from({ length: JUNGLE_COLS }, (_, i) => i),
    [flipBoard],
  );

  const winnerPlayer = state.winnerId ? getJunglePlayer(state, state.winnerId) : null;

  const renderPlayerCard = (player: JunglePlayer | undefined, capturedList: typeof state.capturedByRed) => {
    if (!player) return null;
    const avatar = getAvatarById(player.avatarId);
    const active = state.phase === 'playing' && currentPlayer.id === player.id;
    const isRed = player.side === 'red';

    return (
      <div
        className={`rounded-xl border px-2 py-1.5 transition-all ${
          active
            ? isRed
              ? 'bg-rose-950/75 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
              : 'bg-sky-950/75 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
            : 'bg-emerald-950/70 border-emerald-400/20 opacity-85'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-6 h-6 rounded-lg flex items-center justify-center text-sm border shrink-0 ${
                isRed
                  ? 'bg-rose-600/40 border-rose-300/60'
                  : 'bg-sky-600/40 border-sky-300/60'
              }`}
            >
              {avatar.emoji}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-black text-white truncate">{player.name}</span>
                <span
                  className={`px-1 rounded text-[9px] font-black shrink-0 ${
                    isRed ? 'bg-rose-500/35 text-rose-100' : 'bg-sky-500/35 text-sky-100'
                  }`}
                >
                  {isRed ? 'Đỏ' : 'Xanh'}
                </span>
              </div>
              <div className="text-[10px] font-bold text-emerald-200/90 leading-none mt-0.5">
                Còn {player.piecesLeft}/8 thú · Bắt {player.captures}
              </div>
            </div>
          </div>

          {active && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black shrink-0">
              Lượt
            </span>
          )}
        </div>

        {capturedList.length > 0 && (
          <div className="mt-1 flex items-center gap-0.5 flex-wrap text-[11px] leading-none">
            {capturedList.map((p) => (
              <span
                key={p.id}
                title={JUNGLE_ANIMALS[p.rank].name}
                className="px-0.5 rounded bg-black/25"
              >
                {JUNGLE_ANIMALS[p.rank].emoji}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <GameChromeV3
      preset="casino_emerald"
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
            <span>🦁</span>
            <span className="hidden md:inline">Cờ Thú Việt Nam</span>
            <span className="hidden min-[440px]:inline md:hidden">Cờ Thú</span>
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/85">
              #{snapshot.roomCode}
            </span>
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/45 text-emerald-100 shrink-0">
            Nước {state.turnCount}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full border truncate ${
              isGameOver
                ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                : currentPlayer.side === 'red'
                  ? 'bg-rose-500/25 border-rose-300/60 text-rose-100'
                  : 'bg-sky-500/25 border-sky-300/60 text-sky-100'
            }`}
          >
            {isGameOver
              ? '👑 Kết thúc'
              : `Lượt ${currentPlayer.name} (${currentPlayer.side === 'red' ? 'Đỏ' : 'Xanh'})`}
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
            title="Luật Cờ Thú Việt Nam"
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
      <div className="h-full min-h-0 flex flex-col sm:flex-row items-center justify-center gap-2 p-1.5 sm:p-2 overflow-hidden relative">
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

        {/* SLOT 1: LUSH 9x7 JUNGLE CHESS BOARD */}
        <section
          data-ui-slot="board"
          className="relative h-full min-h-0 flex items-center justify-center shrink-0"
        >
          <div
            className="h-full max-h-[640px] aspect-[7/9] rounded-2xl border-2 border-amber-300/60 bg-[#0d2818] p-1 sm:p-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.45)] grid grid-cols-7 grid-rows-9 gap-[2px] sm:gap-[3px]"
            role="grid"
            aria-label="Bàn cờ Cờ Thú Việt Nam 9x7"
          >
            {rowIndices.map((r) =>
              colIndices.map((c) => {
                const terrain = getJungleTerrain(r, c);
                const piece = state.board[r][c];
                const isSelected = selectedCell?.row === r && selectedCell?.col === c;
                const legalMove = legalMoveMap.get(`${r},${c}`);
                const isLastFrom =
                  state.lastMove?.fromRow === r && state.lastMove?.fromCol === c;
                const isLastTo =
                  state.lastMove?.toRow === r && state.lastMove?.toCol === c;
                const isHintFrom = hintMove?.fromRow === r && hintMove?.fromCol === c;
                const isHintTo = hintMove?.toRow === r && hintMove?.toCol === c;
                const trapped = piece ? isPieceTrapped(piece.side, r, c) : false;

                let tileBg =
                  (r + c) % 2 === 0
                    ? 'bg-emerald-700/80 border-emerald-500/35'
                    : 'bg-emerald-800/85 border-emerald-600/35';

                if (terrain === 'river') {
                  tileBg =
                    'bg-gradient-to-br from-sky-500/85 via-cyan-500/85 to-blue-600/90 border-sky-200/45';
                } else if (terrain === 'trap_red') {
                  tileBg = 'bg-amber-800/85 border-rose-300/65';
                } else if (terrain === 'trap_blue') {
                  tileBg = 'bg-amber-800/85 border-sky-300/65';
                } else if (terrain === 'den_red') {
                  tileBg = 'bg-gradient-to-b from-rose-700 to-rose-900 border-amber-300';
                } else if (terrain === 'den_blue') {
                  tileBg = 'bg-gradient-to-b from-sky-700 to-blue-950 border-amber-300';
                }

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    data-jungle-cell={`${r}-${c}`}
                    onClick={() => handleCellClick(r, c)}
                    className={`relative rounded-md border flex items-center justify-center transition-all select-none ${tileBg} ${
                      isMyTurn ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      isSelected
                        ? 'ring-2 ring-amber-300 z-10 brightness-110'
                        : isHintFrom || isHintTo
                          ? 'ring-2 ring-lime-300 z-10 shadow-[0_0_12px_rgba(163,230,53,0.75)]'
                          : isLastFrom || isLastTo
                            ? 'ring-1 ring-amber-200/85'
                            : ''
                    }`}
                  >
                    {/* Terrain Ambient Decor when empty */}
                    {!piece && terrain === 'river' && (
                      <span
                        aria-hidden="true"
                        className="text-[11px] sm:text-xs font-black text-sky-100/60 leading-none"
                      >
                        ~
                      </span>
                    )}
                    {!piece && (terrain === 'trap_red' || terrain === 'trap_blue') && (
                      <span
                        aria-hidden="true"
                        className="text-[9px] sm:text-[10px] font-black text-amber-200/85 leading-none"
                      >
                        Bẫy
                      </span>
                    )}
                    {!piece && (terrain === 'den_red' || terrain === 'den_blue') && (
                      <span
                        aria-hidden="true"
                        className="text-xs sm:text-base leading-none"
                        title={terrain === 'den_red' ? 'Hang Đỏ' : 'Hang Xanh'}
                      >
                        👑
                      </span>
                    )}

                    {/* Piece Token */}
                    {piece && (
                      <div
                        data-jungle-piece={`${piece.side}-${piece.rank}`}
                        className={`relative w-[86%] h-[86%] rounded-full border-2 flex items-center justify-center shadow-md transition-transform ${
                          piece.side === 'red'
                            ? 'bg-gradient-to-b from-rose-500 to-red-700 border-amber-200'
                            : 'bg-gradient-to-b from-sky-500 to-blue-700 border-cyan-100'
                        } ${isSelected ? 'scale-110' : ''} ${
                          trapped ? 'ring-2 ring-amber-300 animate-pulse' : ''
                        }`}
                      >
                        <span className="text-sm sm:text-lg lg:text-2xl leading-none -mt-0.5">
                          {JUNGLE_ANIMALS[piece.rank].emoji}
                        </span>
                        <span
                          className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border text-[8px] sm:text-[9px] font-black flex items-center justify-center leading-none ${
                            trapped
                              ? 'bg-amber-400 text-slate-950 border-white'
                              : 'bg-slate-950/95 text-amber-200 border-white/60'
                          }`}
                        >
                          {trapped ? '0' : piece.rank}
                        </span>
                      </div>
                    )}

                    {/* Legal Destination Indicator */}
                    {legalMove && !legalMove.isCapture && (
                      <span
                        className={`pointer-events-none absolute w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border border-white shadow ${
                          legalMove.isRiverJump ? 'bg-cyan-300 animate-ping' : 'bg-lime-300'
                        }`}
                      />
                    )}
                    {legalMove && legalMove.isCapture && (
                      <span className="pointer-events-none absolute inset-0.5 rounded-md border-2 border-amber-300 bg-rose-500/25 animate-pulse" />
                    )}

                    {/* Hint Destination Star */}
                    {isHintTo && !piece && (
                      <span className="pointer-events-none absolute text-xs font-black text-lime-200 drop-shadow">
                        ★
                      </span>
                    )}
                  </button>
                );
              }),
            )}
          </div>

          {/* 1.4s Zero-Blur Callout Ribbon */}
          {calloutRibbon && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-emerald-600 border border-amber-200 text-white text-xs sm:text-sm font-black tracking-wide shadow-[0_6px_24px_rgba(0,0,0,0.65)] whitespace-nowrap anim-tile-pop">
              {calloutRibbon}
            </div>
          )}
        </section>

        {/* SLOT 2: TACTICAL SIDEBAR & CONTROLS (Zero clipping at 844x390 & 667x375) */}
        <aside
          data-ui-slot="controls"
          className="flex-1 min-w-0 max-w-md w-full sm:h-full rounded-2xl border border-emerald-400/25 bg-[#0c2217]/95 p-2 sm:p-2.5 pb-2 [@media(min-height:520px)]:pb-11 flex flex-col justify-between gap-1.5 overflow-hidden"
        >
          {/* Top: Red vs Blue Scoreboard Cards (side-by-side on compact landscape phones, stacked on desktop) */}
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5 shrink-0">
            {renderPlayerCard(bluePlayer, state.capturedByBlue)}
            {renderPlayerCard(redPlayer, state.capturedByRed)}
          </div>

          {/* Middle: Selected Animal Inspector & Power Chain */}
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-950/70 px-2.5 py-1.5 space-y-1 shrink-0">
            {selectedPiece ? (
              <div className="flex items-center justify-between gap-1.5">
                <div className="min-w-0">
                  <div className="text-[11px] font-black text-amber-200 truncate">
                    {JUNGLE_ANIMALS[selectedPiece.rank].emoji}{' '}
                    {JUNGLE_ANIMALS[selectedPiece.rank].name} (Cấp {selectedPiece.rank})
                  </div>
                  <div className="text-[10px] font-semibold text-emerald-100/90 truncate">
                    {JUNGLE_ANIMALS[selectedPiece.rank].shortAbility}
                  </div>
                </div>
                <span className="px-1.5 py-0.5 rounded-lg bg-lime-500/25 border border-lime-300/45 text-[10px] font-black text-lime-100 shrink-0">
                  {legalMovesForSelected.length} nước
                </span>
              </div>
            ) : (
              <div className="text-[10.5px] font-bold text-emerald-100/95 truncate">
                {state.statusText}
              </div>
            )}

            {/* Compact Rank Chain Cheat Strip */}
            <div className="flex items-center justify-between gap-0.5 text-[10px] font-extrabold text-amber-100/90 overflow-x-auto pt-0.5 border-t border-white/10">
              {JUNGLE_RANK_ORDER_DESC.map((rank, i) => (
                <span key={rank} className="inline-flex items-center shrink-0">
                  <span>{JUNGLE_ANIMALS[rank].emoji}</span>
                  <span className="text-[9px] text-emerald-200">{rank}</span>
                  {i < JUNGLE_RANK_ORDER_DESC.length - 1 && (
                    <span className="mx-0.5 opacity-45">&gt;</span>
                  )}
                </span>
              ))}
              <span className="text-[9px] text-lime-300 shrink-0 ml-0.5">(🐭&gt;🐘)</span>
            </div>
          </div>

          {/* Bottom Action Dock: Hint, Quick Reactions, Chat & Rematch */}
          <div className="space-y-1.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!isMyTurn || busy}
                onClick={handleRequestHint}
                data-jungle-hint="true"
                className="flex-1 h-8 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-600 hover:brightness-110 disabled:opacity-45 text-white text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer transition active:scale-95"
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>Gợi ý</span>
              </button>
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="h-8 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                <span>Chat</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRematch}
                className="h-8 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Mới</span>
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

        {/* GAME OVER MODAL (pb-16 so Dare Wheel pill never overlaps on 844x390) */}
        {isGameOver && (
          <div className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-3 pb-16">
            <div className="w-full max-w-md rounded-3xl border border-amber-300/60 bg-gradient-to-b from-[#133824] to-[#0a1c12] p-4 sm:p-5 text-center shadow-2xl">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 mb-2">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-white">
                {winnerPlayer ? `${winnerPlayer.name} Vô Địch Cờ Thú!` : 'Trận Đấu Kết Thúc!'}
              </h2>
              <p className="text-xs sm:text-sm text-emerald-200 mt-0.5">
                {state.winReason === 'den'
                  ? 'Chiếm thẳng Hang đối thủ ngoạn mục!'
                  : state.winReason === 'eliminate'
                    ? 'Hạ gục toàn bộ binh đoàn thú của đối phương!'
                    : `Hoàn tất sau ${state.turnCount} nước đấu trí!`}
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
                      <div className="text-sm font-black text-amber-200">
                        Bắt {p.captures} thú
                      </div>
                      <div className="text-[10px] text-emerald-200">
                        Còn {p.piecesLeft}/8 quân
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRematch}
                  className="px-4 h-10 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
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
            <div className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl border border-emerald-300/40 bg-[#0d261a] p-4 sm:p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-base sm:text-lg font-black text-amber-200">
                  🦁 Luật Cờ Thú Việt Nam (Đấu Thú Kỳ 9×7)
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRules(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-emerald-100 list-disc pl-4">
                <li>
                  Thứ tự mạnh yếu:{' '}
                  <strong className="text-amber-200">
                    🐘 Voi (8) &gt; 🦁 Sư Tử (7) &gt; 🐯 Hổ (6) &gt; 🐆 Báo (5) &gt; 🐺 Sói (4) &gt; 🐶 Chó (3) &gt; 🐱 Mèo (2) &gt; 🐭 Chuột (1)
                  </strong>
                  . Quân lớn ăn quân nhỏ hoặc ngang cấp.
                </li>
                <li>
                  <strong className="text-lime-300">🐭 Chuột khắc Voi:</strong> Chuột (1) ăn được Voi (8) khi cùng ở trên cạn; Voi KHÔNG thể ăn Chuột!
                </li>
                <li>
                  <strong className="text-sky-300">🌊 Sông nước:</strong> Chỉ Chuột được bơi xuống sông (không được từ dưới nước tấn công thú trên bờ). 🦁 Sư Tử &amp; 🐯 Hổ nhảy vọt ngang/dọc qua sông nếu không có Chuột nào chặn giữa dòng!
                </li>
                <li>
                  <strong className="text-amber-300">⚠️ Bẫy &amp; 👑 Hang:</strong> Thú địch bước vào Bẫy nhà bạn sẽ hạ cấp về <strong>0</strong> (mọi thú của bạn đều ăn được!). Không được đi vào Hang nhà mình; bước vào <strong>Hang địch = THẮNG NGAY!</strong>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* SLIDE-OVER CHAT DRAWER */}
        {showChat && (
          <div className="fixed inset-y-0 right-0 z-50 w-72 sm:w-80 bg-[#0c2217] border-l border-emerald-300/20 flex flex-col shadow-2xl">
            <div className="h-11 px-3 border-b border-white/15 flex items-center justify-between">
              <span className="text-xs font-black text-amber-200">💬 Trò chuyện Cờ Thú</span>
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
                <div className="text-center text-xs text-emerald-200/70 mt-8">
                  Chưa có tin nhắn. Cổ vũ ván Cờ Thú kịch tính nào!
                </div>
              ) : (
                snapshot.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-2.5 py-1.5 text-xs ${
                      msg.senderId === myPlayerId
                        ? 'bg-emerald-600/40 border border-emerald-300/35 ml-5'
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
                className="flex-1 h-8 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                className="h-8 w-8 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer"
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
