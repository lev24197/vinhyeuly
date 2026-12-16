import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  COLOR_MATCH_PALETTE,
  getColorMatchPaletteItem,
  type ColorMatchAction,
  type ColorMatchColorId,
  type ColorMatchState,
} from '../../../../../packages/shared/src/games/colormatch/index';
import {
  ArrowLeft,
  Flame,
  HelpCircle,
  Home,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface ColorMatchGameProps {
  snapshot?: RoomSnapshot;
  state: ColorMatchState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: ColorMatchAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

export function ColorMatchGame({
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
}: ColorMatchGameProps) {
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [cardFlash, setCardFlash] = useState<'correct' | 'wrong' | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const prevHistoryLenRef = useRef(state.history.length);
  const prevPhaseRef = useRef(state.phase);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;
  const activePlayer = state.players[state.currentTurnIndex] ?? state.players[0];
  const canPickColor =
    state.phase === 'playing' &&
    Boolean(activePlayer) &&
    !activePlayer.isBot &&
    (isLocalHotseat || activePlayer.id === myPlayerId);

  // Audio, haptics & crisp flash reactions on round results
  useEffect(() => {
    if (state.history.length > prevHistoryLenRef.current) {
      const latest = state.history[state.history.length - 1];
      if (latest?.correct) {
        soundManager.playCorrect();
        triggerHaptic('light');
        setCardFlash('correct');
      } else {
        soundManager.playAlert();
        triggerHaptic('medium');
        setCardFlash('wrong');
      }
      const timer = window.setTimeout(() => setCardFlash(null), 500);
      prevHistoryLenRef.current = state.history.length;
      return () => window.clearTimeout(timer);
    }
    prevHistoryLenRef.current = state.history.length;
  }, [state.history]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      triggerHaptic('success');
      confetti({
        particleCount: 90,
        spread: 80,
        origin: { y: 0.55 },
        colors: ['#EF4444', '#3B82F6', '#22C55E', '#EAB308', '#A855F7', '#F97316'],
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
    async (action: ColorMatchAction) => {
      const res = await onAction(action);
      if (res && !res.ok && res.error) {
        setErrorToast(res.error);
      }
    },
    [onAction]
  );

  const handlePickColor = useCallback(
    (colorId: ColorMatchColorId) => {
      if (!canPickColor || !activePlayer) return;
      soundManager.playStone();
      void dispatchAction({
        type: 'SUBMIT_COLOR',
        playerId: activePlayer.id,
        colorId,
      });
    },
    [canPickColor, activePlayer, dispatchAction]
  );

  const handleRematch = useCallback(() => {
    soundManager.playCard();
    void dispatchAction({
      type: 'REMATCH',
      playerId: activePlayer?.id ?? myPlayerId,
    });
  }, [activePlayer, myPlayerId, dispatchAction]);

  // Keyboard shortcuts 1..6
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showChat || showRules || !canPickColor) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const item = COLOR_MATCH_PALETTE.find((c) => c.hotkey === e.key);
      if (item) {
        e.preventDefault();
        handlePickColor(item.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showChat, showRules, canPickColor, handlePickColor]);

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

  const wordMeta = getColorMatchPaletteItem(state.currentCard.wordColorId);
  const inkMeta = getColorMatchPaletteItem(state.currentCard.inkColorId);
  const isInkRule = state.currentCard.rule === 'ink';
  const chatMessages = snapshot?.chat ?? [];

  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId) ?? null
    : null;
  const bestStreakOverall = Math.max(...state.players.map((p) => p.bestStreak), 0);

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={state.phase === 'game_over'}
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
            <span aria-hidden="true">🎨</span>
            <span className="hidden min-[480px]:inline">Phản Xạ Sắc Màu</span>
            <span className="min-[480px]:hidden">Sắc Màu</span>
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/30 text-rose-100 border border-rose-300/45 shrink-0">
            Vòng {state.currentRound}/{state.totalRounds}
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          {state.phase === 'playing' && activePlayer ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-purple-500 text-white text-[10px] font-black shadow-xs truncate">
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
            <span>🎯 {state.overallAccuracyPct}%</span>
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
        {/* LEFT COLUMN: BOARD + 6-COLOR CONTROLS (NON-NESTED SIBLINGS) */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1.5 min-h-0 overflow-hidden">
          <section
            data-ui-slot="board"
            className="flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1.5 overflow-hidden"
          >
            {state.phase === 'playing' ? (
              <>
                {/* GLOWING MODE RULE BANNER */}
                <div
                  className={[
                    'shrink-0 rounded-2xl px-3 py-1.5 sm:px-4 sm:py-2 [@media(max-height:460px)]:px-2.5 [@media(max-height:460px)]:py-1 border-2 shadow-sm flex items-center justify-between gap-2 text-white',
                    isInkRule
                      ? 'bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 border-rose-200'
                      : 'bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 border-sky-200',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base sm:text-lg leading-none shrink-0" aria-hidden="true">
                      {isInkRule ? '🖌️' : '📝'}
                    </span>
                    <span className="font-black text-xs sm:text-base tracking-wide truncate">
                      {isInkRule ? 'CHỌN MÀU MỰC' : 'CHỌN NGHĨA CHỮ'}
                    </span>
                  </div>
                  <span className="hidden min-[520px]:inline text-[10px] sm:text-xs font-bold text-white/90 truncate">
                    {isInkRule
                      ? 'Nhìn màu sắc chữ — Đừng đọc chữ!'
                      : 'Đọc nghĩa của chữ — Bỏ qua màu mực!'}
                  </span>
                </div>

                {/* HUGE HIGH-CONTRAST STROOP WORD ARENA */}
                <div
                  className={[
                    'relative flex-1 min-h-0 rounded-2xl bg-white border-2 px-3 py-2 sm:p-4 shadow-sm flex flex-col items-center justify-center overflow-hidden transition-colors',
                    cardFlash === 'correct'
                      ? 'border-emerald-400 bg-emerald-50/40'
                      : cardFlash === 'wrong'
                        ? 'border-red-400 bg-red-50/40'
                        : 'border-rose-200/90',
                  ].join(' ')}
                >
                  {/* TOP CORNER INDICATORS */}
                  <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                    {activePlayer && (
                      <span
                        className={[
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-black border',
                          canPickColor
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-sky-50 text-sky-700 border-sky-200',
                        ].join(' ')}
                      >
                        <span>{getAvatarById(activePlayer.avatarId).emoji}</span>
                        <span className="max-w-[96px] truncate">
                          {canPickColor ? `Lượt ${activePlayer.name}` : `${activePlayer.name} đang chọn...`}
                        </span>
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-black">
                      #{state.currentRound}/{state.totalRounds}
                    </span>
                  </div>

                  {/* GIANT STROOP WORD IN INK HEX */}
                  <div className="flex flex-col items-center justify-center gap-1 px-2">
                    <div
                      data-stroop-word={state.currentCard.wordColorId}
                      data-stroop-ink={state.currentCard.inkColorId}
                      data-stroop-rule={state.currentCard.rule}
                      className="text-4xl sm:text-6xl lg:text-7xl [@media(max-height:460px)]:text-4xl font-black tracking-wide leading-tight text-center select-none"
                      style={{ color: inkMeta.inkHex }}
                    >
                      {wordMeta.label}
                    </div>
                  </div>

                  {/* COMPACT PREVIOUS-ROUND VERDICT PILL AT CARD BOTTOM */}
                  <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-center pointer-events-none">
                    {state.lastOutcome ? (
                      <span
                        className={[
                          'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-extrabold border truncate max-w-full',
                          state.lastOutcome.correct
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200',
                        ].join(' ')}
                      >
                        <span>
                          {state.lastOutcome.correct
                            ? `✅ ${state.lastOutcome.playerName} chuẩn xác (+${state.lastOutcome.pointsDelta}đ)!`
                            : state.lastOutcome.fellForTrap
                              ? `😵 ${state.lastOutcome.playerName} dính bẫy Stroop (${state.lastOutcome.pointsDelta}đ)!`
                              : `❌ ${state.lastOutcome.playerName} chọn nhầm (${state.lastOutcome.pointsDelta}đ)!`}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[10px] sm:text-xs font-bold text-slate-400">
                        Chạm đúng màu bên dưới hoặc nhấn phím 1–6 thật nhanh!
                      </span>
                    )}
                  </div>
                </div>
              </>
            ) : (
              /* GAME OVER SUMMARY CARD */
              <div className="flex-1 min-h-0 rounded-2xl bg-white/95 border-2 border-rose-200 p-2.5 sm:p-4 flex flex-col justify-between gap-2 shadow-md overflow-hidden">
                <div className="flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-br from-rose-500 to-purple-500 text-white flex items-center justify-center text-2xl sm:text-3xl shadow-md shrink-0">
                      {winnerPlayer ? getAvatarById(winnerPlayer.avatarId).emoji : '🏆'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-rose-500">
                        Tổng Kết Sắc Màu Stroop
                      </div>
                      <h2 className="font-black text-sm sm:text-lg text-slate-900 truncate">
                        {winnerPlayer
                          ? `${winnerPlayer.name} mắt thần vô địch!`
                          : 'Hòa điểm siêu cân não!'}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-1">
                        {state.winReason}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right px-2.5 py-1.5 rounded-2xl bg-gradient-to-br from-rose-500 to-purple-600 text-white shadow-sm">
                    <div className="text-lg sm:text-2xl font-black leading-none">
                      {state.overallAccuracyPct}%
                    </div>
                    <div className="text-[10px] font-bold opacity-90">chuẩn xác</div>
                  </div>
                </div>

                {/* SCROLLABLE 12-ROUND RECAP */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5 content-start">
                  {state.history.map((item) => {
                    const exp = getColorMatchPaletteItem(item.expectedColorId);
                    return (
                      <div
                        key={item.roundNumber}
                        className={[
                          'rounded-xl px-2.5 py-1.5 border text-[11px] sm:text-xs flex items-center justify-between gap-2',
                          item.correct
                            ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                            : 'bg-rose-50/90 border-rose-200 text-rose-950',
                        ].join(' ')}
                      >
                        <span className="truncate font-bold">
                          #{item.roundNumber} {item.playerName} ({item.card.rule === 'ink' ? '🖌️' : '📝'}{' '}
                          {exp.label})
                        </span>
                        <span className="shrink-0 font-black">
                          {item.correct ? `+${item.pointsDelta}đ` : `${item.pointsDelta}đ`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* BOTTOM CONTROLS BAR: 6 COLORBLIND-FRIENDLY TAP BUTTONS (SIBLING OF BOARD) */}
          <div
            data-ui-slot="controls"
            className="shrink-0 rounded-xl bg-white/95 border-2 border-rose-200/90 p-1.5 sm:p-2 shadow-xs"
          >
            {state.phase === 'playing' ? (
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {COLOR_MATCH_PALETTE.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-color-btn={item.id}
                    disabled={!canPickColor}
                    onClick={() => handlePickColor(item.id)}
                    className={[
                      'h-9 sm:h-11 [@media(max-height:460px)]:h-9 rounded-xl border-2 px-1.5 sm:px-2.5 flex items-center justify-between gap-1 transition-all select-none',
                      canPickColor
                        ? 'bg-white hover:bg-slate-50 border-slate-200 hover:border-slate-400 shadow-xs cursor-pointer active:scale-[0.97]'
                        : 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed',
                    ].join(' ')}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-5 h-5 sm:w-6 sm:h-6 rounded-lg text-white text-[11px] sm:text-xs font-black flex items-center justify-center shrink-0 shadow-xs"
                        style={{ backgroundColor: item.swatchHex }}
                        aria-hidden="true"
                      >
                        {item.symbol}
                      </span>
                      <span className="font-black text-[11px] sm:text-xs text-slate-900 truncate">
                        {item.label}
                      </span>
                    </span>
                    <span className="hidden min-[520px]:inline-flex items-center justify-center w-4 h-4 rounded bg-slate-100 text-[9px] font-black text-slate-500 shrink-0">
                      {item.hotkey}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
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
                  className="inline-flex items-center gap-1.5 px-4 py-1 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 hover:from-rose-600 hover:to-purple-700 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Chơi lại 12 vòng mới</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COMPACT SIDEBAR: CERTIFIED ZERO-CLIP BUDGET AT 667x375 & 844x390 */}
        <aside className="w-[172px] sm:w-[208px] lg:w-[258px] [@media(max-height:460px)]:w-[196px] shrink-0 h-full flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          {/* ACCURACY & PROGRESS CARD (~46px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 px-2 py-1.5 shadow-xs">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-slate-700 truncate">
                <Sparkles className="w-3 h-3 text-rose-500 shrink-0" />
                <span>Chính xác</span>
                <span className="text-slate-400 font-bold">
                  ({state.history.length}/{state.totalRounds})
                </span>
              </span>
              <span className="text-[11px] sm:text-xs font-black text-rose-600 shrink-0">
                {state.overallAccuracyPct}%
              </span>
            </div>
            <div className="w-full h-1.5 sm:h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-purple-500 to-sky-500 transition-all duration-300"
                style={{
                  width: `${Math.max(
                    6,
                    Math.round((state.history.length / Math.max(1, state.totalRounds)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* COMPACT RULE QUICK-GUIDE CARD (~52px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-rose-200/90 px-2 py-1.5 shadow-xs space-y-0.5 text-[10px] font-bold text-slate-700">
            <div className="flex items-center justify-between gap-1">
              <span className="text-rose-600 font-black">🖌️ MÀU MỰC</span>
              <span className="text-slate-500">Nhìn màu vẽ</span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-sky-600 font-black">📝 NGHĨA CHỮ</span>
              <span className="text-slate-500">Đọc tên màu</span>
            </div>
            <div className="flex items-center justify-between gap-1 pt-0.5 border-t border-slate-100 text-[9px] text-slate-500">
              <span className="text-emerald-600 font-black">Đúng +100đ</span>
              <span className="text-rose-500 font-black">Bẫy -20đ</span>
            </div>
          </div>

          {/* PLAYERS ROSTER — GUARANTEED BOTH PLAYERS 100% VISIBLE AT 667x375 & 844x390 */}
          <div className="flex-1 min-h-0 rounded-xl bg-white/95 border border-rose-200/90 p-1.5 shadow-xs flex flex-col gap-1 overflow-y-auto">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 shrink-0 flex items-center justify-between">
              <span>Cặp đôi ({state.players.length})</span>
              {bestStreakOverall >= 2 && (
                <span className="inline-flex items-center gap-0.5 text-amber-600 font-black">
                  <Flame className="w-2.5 h-2.5" />
                  <span>Max x{bestStreakOverall}</span>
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
                        {player.score}đ · {player.accuracyPct}%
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
                <span>🎨</span>
                <span>Luật chơi Phản Xạ Sắc Màu Stroop</span>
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
              <li>Hai người thi đấu 12 vòng luân phiên thử tài phản xạ não bộ Stroop!</li>
              <li>
                <strong>🖌️ CHỌN MÀU MỰC</strong>: chọn đúng màu sắc đang tô chữ (đừng để nghĩa của
                chữ đánh lừa!).
              </li>
              <li>
                <strong>📝 CHỌN NGHĨA CHỮ</strong>: đọc đúng tên màu viết trên thẻ (bỏ qua màu mực
                đánh lạc hướng!).
              </li>
              <li>
                Chọn chuẩn nhận <strong>+100đ</strong> (+20đ thưởng chuỗi liên tiếp); dính bẫy bị
                trừ <strong>-20đ</strong> (không âm).
              </li>
              <li>Hỗ trợ chạm cực nhanh hoặc nhấn phím số <strong>1–6</strong> trên bàn phím!</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 text-white font-black text-sm cursor-pointer"
            >
              Sẵn sàng đấu mắt thần!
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
                  Chưa có tin nhắn nào — trêu đối phương cẩn thận bẫy Stroop đi nào!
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
