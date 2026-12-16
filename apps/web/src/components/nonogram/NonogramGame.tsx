import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  NONOGRAM_HINT_COST,
  getColClueMatches,
  getRowClueMatches,
  type NonogramAction,
  type NonogramSolvedArtwork,
  type NonogramState,
  type NonogramToggleMode,
} from '../../../../../packages/shared/src/games/nonogram/index';
import {
  ArrowLeft,
  Eraser,
  Flame,
  HelpCircle,
  Home,
  Lightbulb,
  Maximize2,
  MessageCircle,
  Minimize2,
  PenTool,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface NonogramGameProps {
  snapshot?: RoomSnapshot;
  state: NonogramState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: NonogramAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

function MiniPixelArtwork({
  artwork,
  pixelSize = 7,
}: {
  artwork: NonogramSolvedArtwork;
  pixelSize?: number;
}) {
  return (
    <div
      className="grid grid-cols-5 gap-[1.5px] p-1 rounded-lg bg-white border border-rose-200 shadow-xs shrink-0"
      aria-hidden="true"
    >
      {artwork.solution.map((bit, i) => (
        <span
          key={i}
          style={{
            width: pixelSize,
            height: pixelSize,
            backgroundColor: bit === 1 ? artwork.accentHex : '#F1F5F9',
          }}
          className="rounded-[2px] block"
        />
      ))}
    </div>
  );
}

export function NonogramGame({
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
}: NonogramGameProps) {
  const [toolMode, setToolMode] = useState<NonogramToggleMode>('fill');
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [revealBanner, setRevealBanner] = useState<NonogramSolvedArtwork | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const prevHistoryLenRef = useRef(state.history.length);
  const prevPhaseRef = useRef(state.phase);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;
  const activePlayer = state.players[state.currentTurnIndex] ?? state.players[0];
  const canInteract =
    state.phase === 'playing' &&
    Boolean(activePlayer) &&
    !activePlayer.isBot &&
    (isLocalHotseat || activePlayer.id === myPlayerId);

  const rowMatches = useMemo(
    () => getRowClueMatches(state.cells, state.currentPuzzle.rowClues, state.gridSize),
    [state.cells, state.currentPuzzle.rowClues, state.gridSize]
  );
  const colMatches = useMemo(
    () => getColClueMatches(state.cells, state.currentPuzzle.colClues, state.gridSize),
    [state.cells, state.currentPuzzle.colClues, state.gridSize]
  );

  const targetFilledTotal = useMemo(
    () => state.currentPuzzle.solution.filter((v) => v === 1).length,
    [state.currentPuzzle.solution]
  );
  const currentFilledCount = useMemo(
    () => state.cells.filter((c) => c === 1).length,
    [state.cells]
  );

  // Trigger celebratory pixel-art reveal banner & confetti when a puzzle is solved
  useEffect(() => {
    if (state.history.length > prevHistoryLenRef.current) {
      const latest = state.history[state.history.length - 1];
      if (latest && !latest.skipped) {
        soundManager.playCorrect();
        triggerHaptic('success');
        setRevealBanner(latest);
        confetti({
          particleCount: 55,
          spread: 70,
          origin: { y: 0.56 },
          colors: ['#FB7185', '#FBBF24', '#34D399', '#38BDF8'],
        });
        const t = window.setTimeout(() => setRevealBanner(null), 2600);
        prevHistoryLenRef.current = state.history.length;
        return () => window.clearTimeout(t);
      } else if (latest?.skipped) {
        soundManager.playCard();
      }
    }
    prevHistoryLenRef.current = state.history.length;
  }, [state.history]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      triggerHaptic('success');
      confetti({
        particleCount: 90,
        spread: 82,
        origin: { y: 0.55 },
        colors: ['#FB7185', '#FBBF24', '#38BDF8', '#EC4899'],
      });
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    if (!errorToast) return;
    const t = window.setTimeout(() => setErrorToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [errorToast]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const dispatchAction = useCallback(
    async (action: NonogramAction) => {
      const res = await onAction(action);
      if (res && !res.ok && res.error) {
        setErrorToast(res.error);
      }
    },
    [onAction]
  );

  const handleToggleCell = useCallback(
    (index: number, modeOverride?: NonogramToggleMode) => {
      if (!canInteract || !activePlayer) return;
      const modeToUse = modeOverride ?? toolMode;
      soundManager.playStone();
      triggerHaptic('light');
      void dispatchAction({
        type: 'TOGGLE_CELL',
        playerId: activePlayer.id,
        index,
        mode: modeToUse,
      });
    },
    [canInteract, activePlayer, toolMode, dispatchAction]
  );

  const handleCellContextMenu = useCallback(
    (e: MouseEvent, index: number) => {
      e.preventDefault();
      handleToggleCell(index, 'mark');
    },
    [handleToggleCell]
  );

  const handleUseHint = useCallback(() => {
    if (!canInteract || !activePlayer) return;
    soundManager.playCard();
    void dispatchAction({
      type: 'USE_HINT',
      playerId: activePlayer.id,
    });
  }, [canInteract, activePlayer, dispatchAction]);

  const handleClearBoard = useCallback(() => {
    if (!canInteract || !activePlayer) return;
    soundManager.playCard();
    void dispatchAction({
      type: 'CLEAR_BOARD',
      playerId: activePlayer.id,
    });
  }, [canInteract, activePlayer, dispatchAction]);

  const handleSkipPuzzle = useCallback(() => {
    if (!canInteract || !activePlayer) return;
    soundManager.playCard();
    void dispatchAction({
      type: 'SKIP_PUZZLE',
      playerId: activePlayer.id,
    });
  }, [canInteract, activePlayer, dispatchAction]);

  const handleRematch = useCallback(() => {
    soundManager.playCard();
    setRevealBanner(null);
    void dispatchAction({
      type: 'REMATCH',
      playerId: activePlayer?.id ?? myPlayerId,
    });
  }, [activePlayer, myPlayerId, dispatchAction]);

  // Keyboard shortcuts: F = Fill, X = Mark, H = Hint
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showChat || showRules || !canInteract) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (k === 'f') {
        setToolMode('fill');
      } else if (k === 'x') {
        setToolMode('mark');
      } else if (k === 'h') {
        handleUseHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showChat, showRules, canInteract, handleUseHint]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen restrictions on mobile browsers
    }
  };

  const handleSendChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    setChatInput('');
    await onSendChat(trimmed);
  };

  const chatMessages = snapshot?.chat ?? [];
  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId) ?? null
    : null;
  const rowsIndices = [0, 1, 2, 3, 4];
  const colsIndices = [0, 1, 2, 3, 4];

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={state.phase === 'game_over' || Boolean(revealBanner)}
      leftSlot={
        <>
          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              title="Rời phòng"
              aria-label="Rời phòng"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-rose-100 truncate">
            <span aria-hidden="true">🖼️</span>
            <span className="hidden min-[480px]:inline">Nonogram 5×5</span>
            <span className="min-[480px]:hidden">Picross</span>
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/30 text-rose-100 border border-rose-300/45 shrink-0">
            Tranh {state.currentRound}/{state.totalPuzzles}
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          {state.phase === 'playing' && activePlayer ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-white text-[10px] font-black shadow-xs truncate">
              <span>{getAvatarById(activePlayer.avatarId).emoji}</span>
              <span className="truncate">Lượt {activePlayer.name}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/30 border border-amber-300 text-amber-100 text-[10px] font-black shrink-0">
              <Trophy className="w-3 h-3" />
              <span>Tổng kết</span>
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-white/95 text-[10px] font-bold shrink-0">
            <span>⬛ {currentFilledCount}/{targetFilledTotal}</span>
          </span>
        </div>
      }
      rightSlot={
        <>
          {onSendChat && (
            <button
              type="button"
              onClick={() => setShowChat((v) => !v)}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              title="Trò chuyện"
              aria-label="Trò chuyện"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            title="Luật chơi"
            aria-label="Luật chơi"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              aria-label="Âm thanh"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="hidden sm:flex h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 items-center justify-center transition-colors cursor-pointer"
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label="Toàn màn hình"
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
      <div className="flex-1 min-h-0 w-full flex flex-row gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 [@media(max-height:460px)]:p-1.5 [@media(max-height:460px)]:gap-1.5 overflow-hidden">
        {/* LEFT COLUMN: PICROSS BOARD + CONTROLS (NON-NESTED SIBLINGS) */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1.5 min-h-0 overflow-hidden">
          <section
            data-ui-slot="board"
            className="relative flex-1 min-h-0 rounded-2xl bg-gradient-to-br from-amber-50 via-white to-rose-50 border-2 border-rose-200/95 p-2 sm:p-3 [@media(max-height:460px)]:p-1.5 shadow-sm flex items-center justify-center overflow-hidden"
          >
            {state.phase === 'playing' ? (
              <>
                {/* JAPANESE PICROSS 5x5 GRID WITH ALIGNED ROW & COL CLUES */}
                <div className="inline-flex flex-col gap-1 select-none">
                  {/* TOP ROW: CORNER STATUS + 5 COLUMN CLUE HEADERS */}
                  <div className="grid grid-cols-[54px_repeat(5,1fr)] sm:grid-cols-[64px_repeat(5,1fr)] gap-1 items-end">
                    <div className="h-11 sm:h-12 [@media(max-height:460px)]:h-10 rounded-xl bg-rose-100/75 border border-rose-200 flex flex-col items-center justify-center px-1 text-center">
                      <span className="text-[9px] font-black text-rose-700 leading-tight">
                        5×5
                      </span>
                      <span className="text-[10px] font-extrabold text-slate-700 leading-tight">
                        {currentFilledCount}/{targetFilledTotal}
                      </span>
                    </div>

                    {colsIndices.map((c) => {
                      const clues = state.currentPuzzle.colClues[c] ?? [0];
                      const matched = colMatches[c];
                      return (
                        <div
                          key={`col_${c}`}
                          data-col-clue={c}
                          data-clue-matched={matched ? 'true' : 'false'}
                          className={[
                            'w-9 sm:w-11 lg:w-12 [@media(max-height:460px)]:w-9 h-11 sm:h-12 [@media(max-height:460px)]:h-10 rounded-xl border flex flex-col items-center justify-end pb-1 gap-0.5 transition-colors',
                            matched
                              ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                              : 'bg-amber-50/90 border-amber-200/90 text-slate-800',
                          ].join(' ')}
                        >
                          {clues.map((num, nIdx) => (
                            <span
                              key={nIdx}
                              className="text-[11px] sm:text-xs font-black leading-[11px]"
                            >
                              {num}
                            </span>
                          ))}
                        </div>
                      );
                    })}
                  </div>

                  {/* 5 MATRIX ROWS: ROW CLUE HEADER + 5 INTERACTIVE PIXEL CELLS */}
                  {rowsIndices.map((r) => {
                    const clues = state.currentPuzzle.rowClues[r] ?? [0];
                    const matched = rowMatches[r];
                    return (
                      <div
                        key={`row_${r}`}
                        className="grid grid-cols-[54px_repeat(5,1fr)] sm:grid-cols-[64px_repeat(5,1fr)] gap-1 items-center"
                      >
                        <div
                          data-row-clue={r}
                          data-clue-matched={matched ? 'true' : 'false'}
                          className={[
                            'h-9 sm:h-11 lg:h-12 [@media(max-height:460px)]:h-9 rounded-xl border px-1.5 flex items-center justify-end gap-1 transition-colors',
                            matched
                              ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                              : 'bg-amber-50/90 border-amber-200/90 text-slate-800',
                          ].join(' ')}
                        >
                          {clues.map((num, nIdx) => (
                            <span
                              key={nIdx}
                              className="text-[11px] sm:text-xs font-black leading-none"
                            >
                              {num}
                            </span>
                          ))}
                        </div>

                        {colsIndices.map((c) => {
                          const cellIdx = r * state.gridSize + c;
                          const val = state.cells[cellIdx] ?? 0;
                          return (
                            <button
                              key={`cell_${cellIdx}`}
                              type="button"
                              data-nonogram-cell={cellIdx}
                              data-cell-state={val}
                              disabled={!canInteract}
                              onClick={() => handleToggleCell(cellIdx)}
                              onContextMenu={(e) => handleCellContextMenu(e, cellIdx)}
                              className={[
                                'w-9 h-9 sm:w-11 sm:h-11 lg:w-12 lg:h-12 [@media(max-height:460px)]:w-9 [@media(max-height:460px)]:h-9 rounded-xl border-2 flex items-center justify-center font-black text-sm sm:text-base transition-all select-none',
                                val === 1
                                  ? 'bg-gradient-to-br from-slate-800 via-rose-900 to-rose-700 border-rose-400 text-white shadow-sm'
                                  : val === 2
                                    ? 'bg-sky-50 border-sky-200 text-sky-500'
                                    : 'bg-white border-rose-200/90 text-transparent',
                                canInteract
                                  ? 'cursor-pointer hover:border-rose-400 active:scale-95'
                                  : 'cursor-default opacity-85',
                              ].join(' ')}
                              aria-label={`Ô hàng ${r + 1} cột ${c + 1}`}
                            >
                              {val === 2 ? '×' : val === 1 ? '' : ''}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                {/* CELEBRATORY SOLVED ARTWORK REVEAL BADGE */}
                {revealBanner && (
                  <button
                    type="button"
                    onClick={() => setRevealBanner(null)}
                    className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 rounded-2xl bg-white border-2 border-emerald-400 px-3 py-1.5 shadow-xl flex items-center gap-2.5 cursor-pointer max-w-[94%]"
                  >
                    <MiniPixelArtwork artwork={revealBanner} pixelSize={6} />
                    <div className="text-left min-w-0">
                      <div className="text-[10px] font-black text-emerald-600 uppercase">
                        ✨ Đã giải bức tranh!
                      </div>
                      <div className="text-xs sm:text-sm font-black text-slate-900 truncate">
                        {revealBanner.emoji} {revealBanner.title} (+{revealBanner.pointsAwarded}đ)
                      </div>
                    </div>
                  </button>
                )}
              </>
            ) : (
              /* GAME OVER GALLERY SUMMARY */
              <div className="w-full h-full flex flex-col justify-between gap-2 overflow-hidden">
                <div className="flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-400 text-white flex items-center justify-center text-2xl sm:text-3xl shadow-md shrink-0">
                      {winnerPlayer ? getAvatarById(winnerPlayer.avatarId).emoji : '🏆'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-rose-500">
                        Triển Lãm Mật Mã Nonogram
                      </div>
                      <h2 className="font-black text-sm sm:text-lg text-slate-900 truncate">
                        {winnerPlayer
                          ? `${winnerPlayer.name} chiến thắng!`
                          : 'Hòa điểm siêu cân não!'}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-1">
                        {state.winReason}
                      </p>
                    </div>
                  </div>
                </div>

                {/* UNLOCKED PIXEL-ART GALLERY */}
                <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-3 gap-2 content-start">
                  {state.history.map((art) => (
                    <div
                      key={`${art.roundNumber}_${art.puzzleId}`}
                      className={[
                        'rounded-xl p-2 border flex items-center gap-2',
                        art.skipped
                          ? 'bg-slate-50 border-slate-200 text-slate-600'
                          : 'bg-white border-rose-200 text-slate-900 shadow-xs',
                      ].join(' ')}
                    >
                      <MiniPixelArtwork artwork={art} pixelSize={8} />
                      <div className="min-w-0">
                        <div className="text-xs font-black truncate">
                          {art.emoji} {art.title}
                        </div>
                        <div className="text-[10px] font-bold text-rose-600 truncate">
                          {art.skipped
                            ? `${art.playerName} bỏ qua`
                            : `${art.playerName} +${art.pointsAwarded}đ`}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* BOTTOM CONTROLS BAR (NON-NESTED SIBLING OF BOARD) */}
          <div
            data-ui-slot="controls"
            className="shrink-0 rounded-xl bg-white/95 border-2 border-rose-200/90 px-2 py-1.5 sm:px-3 flex items-center justify-between gap-1.5 shadow-xs"
          >
            {state.phase === 'playing' ? (
              <>
                {/* FILL / MARK TOOL SWITCHER */}
                <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 border border-slate-200 shrink-0">
                  <button
                    type="button"
                    data-tool-mode="fill"
                    onClick={() => setToolMode('fill')}
                    className={[
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-black transition-colors cursor-pointer',
                      toolMode === 'fill'
                        ? 'bg-gradient-to-r from-slate-800 to-rose-700 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900',
                    ].join(' ')}
                  >
                    <PenTool className="w-3 h-3" />
                    <span>Tô ô</span>
                  </button>
                  <button
                    type="button"
                    data-tool-mode="mark"
                    onClick={() => setToolMode('mark')}
                    className={[
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-black transition-colors cursor-pointer',
                      toolMode === 'mark'
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900',
                    ].join(' ')}
                  >
                    <X className="w-3 h-3" />
                    <span>Đánh X</span>
                  </button>
                </div>

                {/* HINT, CLEAR & SKIP UTILITIES */}
                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={!canInteract}
                    onClick={handleUseHint}
                    className={[
                      'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-colors',
                      canInteract
                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title={`Gợi ý 1 ô chính xác (-${NONOGRAM_HINT_COST}đ)`}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>Gợi ý -{NONOGRAM_HINT_COST}đ</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canInteract}
                    onClick={handleClearBoard}
                    className={[
                      'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-colors',
                      canInteract
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title="Xóa toàn bộ bảng"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span className="hidden min-[740px]:inline">Xóa bảng</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canInteract}
                    onClick={handleSkipPuzzle}
                    className={[
                      'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-colors',
                      canInteract
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 cursor-pointer'
                        : 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed',
                    ].join(' ')}
                    title="Bỏ qua bức tranh này"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Bỏ qua</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div>
                  {onBackToLobby && isHost && (
                    <button
                      type="button"
                      onClick={() => void onBackToLobby()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs sm:text-sm cursor-pointer"
                    >
                      <Home className="w-3.5 h-3.5" />
                      <span>Sảnh chờ</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleRematch}
                  className="inline-flex items-center gap-1.5 px-4 py-1 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Giải 3 tranh mới</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COMPACT SIDEBAR: CERTIFIED ZERO-CLIP BUDGET AT 667x375 & 844x390 */}
        <aside className="w-[172px] sm:w-[208px] lg:w-[258px] [@media(max-height:460px)]:w-[196px] shrink-0 h-full flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          {/* PUZZLE PROGRESS & MINI GALLERY (~58px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 px-2 py-1.5 shadow-xs">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-slate-700 truncate">
                <Sparkles className="w-3 h-3 text-rose-500 shrink-0" />
                <span>Bộ sưu tập</span>
              </span>
              <span className="text-[10px] font-black text-rose-600 shrink-0">
                {state.history.length}/{state.totalPuzzles}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {Array.from({ length: state.totalPuzzles }).map((_, idx) => {
                const art = state.history[idx];
                const isCurrent = state.phase === 'playing' && idx === state.currentRound - 1;
                return (
                  <div
                    key={idx}
                    className={[
                      'h-7 rounded-lg border flex items-center justify-center text-xs font-black',
                      art
                        ? art.skipped
                          ? 'bg-slate-100 border-slate-200 text-slate-400'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : isCurrent
                          ? 'bg-rose-50 border-rose-300 text-rose-600'
                          : 'bg-slate-50 border-slate-200 text-slate-300',
                    ].join(' ')}
                    title={art ? `${art.emoji} ${art.title}` : `Tranh #${idx + 1}`}
                  >
                    {art ? (art.skipped ? '⏭️' : art.emoji) : isCurrent ? '?' : '·'}
                  </div>
                );
              })}
            </div>
          </div>

          {/* COMPACT PICROSS READING GUIDE (~46px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 px-2 py-1.5 shadow-xs text-[10px] leading-snug text-slate-600 font-bold">
            <div>
              <strong className="text-slate-800">Số</strong> = chuỗi ô tô liên tiếp.
            </div>
            <div>
              <strong className="text-emerald-700">Xanh lá</strong> = hàng/cột đã khớp!
            </div>
          </div>

          {/* PLAYERS ROSTER — GUARANTEED BOTH PLAYERS 100% VISIBLE AT 667x375 & 844x390 */}
          <div className="flex-1 min-h-0 rounded-xl bg-white/95 border border-rose-200/90 p-1.5 shadow-xs flex flex-col gap-1 overflow-y-auto">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 shrink-0 flex items-center justify-between">
              <span>Cặp đôi ({state.players.length})</span>
              {activePlayer && activePlayer.streak >= 2 && (
                <span className="inline-flex items-center gap-0.5 text-amber-600 font-black">
                  <Flame className="w-2.5 h-2.5" />
                  <span>x{activePlayer.streak}</span>
                </span>
              )}
            </div>
            {state.players.map((player, idx) => {
              const avatar = getAvatarById(player.avatarId);
              const isTurn = state.phase === 'playing' && idx === state.currentTurnIndex;
              return (
                <div
                  key={player.id}
                  className={[
                    'rounded-lg px-1.5 py-1 border flex items-center justify-between gap-1 shrink-0 transition-colors',
                    isTurn
                      ? 'bg-rose-50 border-rose-300 shadow-xs'
                      : 'bg-slate-50/90 border-slate-200/80',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm sm:text-base leading-none shrink-0">
                      {avatar.emoji}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-[10px] sm:text-[11px] font-black text-slate-900 truncate">
                        {player.name}
                      </div>
                      <div className="text-[9px] sm:text-[10px] font-bold text-rose-600">
                        {player.score}đ · {player.solvedCount} tranh
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {isTurn ? (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black">
                        Lượt
                      </span>
                    ) : player.streak >= 2 ? (
                      <span className="inline-flex items-center px-1 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-black">
                        🔥{player.streak}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* QUICK EMOJI REACTIONS (~30px) */}
          {onSendReaction && (
            <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 p-0.5 flex items-center justify-between gap-0.5 shadow-xs">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="flex-1 py-0.5 rounded-lg hover:bg-rose-50 text-sm transition-transform active:scale-125 cursor-pointer"
                  aria-label={`Thả biểu cảm ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* TOAST NOTIFICATION */}
      {errorToast && (
        <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-lg">
          {errorToast}
        </div>
      )}

      {/* RULES MODAL (ZERO BACKDROP-BLUR) */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-white border-2 border-rose-200 p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-1.5">
                <span>🖼️</span>
                <span>Luật chơi Tranh Mật Mã Nonogram 5×5</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 font-medium list-disc pl-5">
              <li>
                Các con số ở đầu mỗi hàng và cột cho biết độ dài các nhóm ô tô liên tiếp (ví dụ:{' '}
                <strong>2 2</strong> nghĩa là có 2 ô tô, cách ít nhất 1 ô trống, rồi 2 ô tô).
              </li>
              <li>
                Khi một hàng hoặc cột khớp hoàn toàn mật mã, ô số sẽ tự động đổi sang{' '}
                <strong className="text-emerald-700">màu xanh lá</strong>!
              </li>
              <li>
                Dùng <strong>Tô ô</strong> để tô đen và <strong>Đánh X</strong> (hoặc chuột phải) để
                loại trừ ô trống.
              </li>
              <li>
                Giải đúng toàn bộ bức tranh sẽ tự động mở khóa tranh pixel + nhận ngay{' '}
                <strong>+150đ</strong> (+30đ thưởng chuỗi)!
              </li>
              <li>
                Cần trợ giúp? Bấm <strong>💡 Gợi ý (-15đ)</strong> để mở chính xác 1 ô!
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-sm cursor-pointer"
            >
              Hiểu rồi, giải tranh ngay!
            </button>
          </div>
        </div>
      )}

      {/* CHAT DRAWER MODAL (ZERO BACKDROP-BLUR) */}
      {showChat && onSendChat && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-md h-[70dvh] max-h-[380px] rounded-2xl bg-white border-2 border-sky-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-3 py-2 bg-sky-50 border-b border-sky-200 flex items-center justify-between">
              <span className="font-black text-sm text-slate-900">💬 Trò chuyện nhanh</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="p-1 rounded-lg hover:bg-sky-100 text-slate-600 cursor-pointer"
                aria-label="Đóng trò chuyện"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {chatMessages.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-6">
                  Chưa có tin nhắn nào — đoán xem bức tranh bí mật là hình gì nào!
                </div>
              ) : (
                chatMessages.slice(-30).map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-black text-rose-600">{msg.senderName}: </span>
                    <span className="text-slate-800">{msg.text}</span>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => void handleSendChatSubmit(e)}
              className="p-2 border-t border-slate-200 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn gì đó cho người thương..."
                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                className="p-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white cursor-pointer"
                aria-label="Gửi tin nhắn"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
