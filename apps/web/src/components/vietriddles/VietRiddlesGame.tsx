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
  VIET_RIDDLES_BANK,
  VIET_RIDDLES_FIFTY_FIFTY_COST,
  VIET_RIDDLES_PACK_META,
  VIET_RIDDLES_PACK_ORDER,
  type VietRiddlesAction,
  type VietRiddlesPack,
  type VietRiddlesState,
} from '../../../../../packages/shared/src/games/vietriddles/index';
import {
  ArrowLeft,
  Flame,
  HelpCircle,
  Home,
  Lightbulb,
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

export interface VietRiddlesGameProps {
  snapshot?: RoomSnapshot;
  state: VietRiddlesState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: VietRiddlesAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function VietRiddlesGame({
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
}: VietRiddlesGameProps) {
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const prevHistoryLenRef = useRef(state.history.length);
  const prevPhaseRef = useRef(state.phase);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;
  const activePlayer = state.players[state.currentTurnIndex] ?? state.players[0];
  const canAnswer =
    state.phase === 'playing' &&
    Boolean(activePlayer) &&
    !activePlayer.isBot &&
    (isLocalHotseat || activePlayer.id === myPlayerId);

  // Audio & confetti reactions on round answers / game over
  useEffect(() => {
    if (state.history.length > prevHistoryLenRef.current) {
      const latest = state.history[state.history.length - 1];
      if (latest?.correct) {
        soundManager.playCorrect();
        triggerHaptic('success');
        confetti({
          particleCount: 40,
          spread: 64,
          origin: { y: 0.56 },
          colors: ['#EF4444', '#F59E0B', '#10B981', '#FBBF24'],
        });
      } else {
        soundManager.playAlert();
        triggerHaptic('medium');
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
        colors: ['#EF4444', '#F59E0B', '#FBBF24', '#10B981'],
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
    async (action: VietRiddlesAction) => {
      const res = await onAction(action);
      if (res && !res.ok && res.error) {
        setErrorToast(res.error);
      }
    },
    [onAction]
  );

  const handleSubmitOption = useCallback(
    (optionIndex: 0 | 1 | 2 | 3) => {
      if (!canAnswer || !activePlayer) return;
      if (state.eliminatedIndices.includes(optionIndex)) return;
      soundManager.playStone();
      void dispatchAction({
        type: 'SUBMIT_ANSWER',
        playerId: activePlayer.id,
        optionIndex,
      });
    },
    [canAnswer, activePlayer, state.eliminatedIndices, dispatchAction]
  );

  const handleUseFiftyFifty = useCallback(() => {
    if (!canAnswer || !activePlayer || state.fiftyFiftyUsedThisRound) return;
    soundManager.playCard();
    triggerHaptic('light');
    void dispatchAction({
      type: 'USE_FIFTY_FIFTY',
      playerId: activePlayer.id,
    });
  }, [canAnswer, activePlayer, state.fiftyFiftyUsedThisRound, dispatchAction]);

  const handleChangePack = useCallback(
    (pack: VietRiddlesPack) => {
      if (pack === state.pack && state.phase === 'playing' && state.currentRound === 1) {
        return;
      }
      soundManager.playCard();
      void dispatchAction({
        type: 'CHANGE_PACK',
        playerId: activePlayer?.id ?? myPlayerId,
        pack,
      });
    },
    [state.pack, state.phase, state.currentRound, activePlayer, myPlayerId, dispatchAction]
  );

  const handleRematch = useCallback(() => {
    soundManager.playCard();
    void dispatchAction({
      type: 'REMATCH',
      playerId: activePlayer?.id ?? myPlayerId,
      pack: state.pack,
    });
  }, [activePlayer, myPlayerId, state.pack, dispatchAction]);

  // Keyboard shortcuts: Escape to close modals, 1-4 or A-D to answer, H for 50/50
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRules) {
          e.preventDefault();
          setShowRules(false);
          return;
        }
        if (showChat) {
          e.preventDefault();
          setShowChat(false);
          return;
        }
      }
      if (showChat || showRules || !canAnswer) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const key = e.key.toLowerCase();
      if (key === '1' || key === 'a') {
        e.preventDefault();
        handleSubmitOption(0);
      } else if (key === '2' || key === 'b') {
        e.preventDefault();
        handleSubmitOption(1);
      } else if (key === '3' || key === 'c') {
        e.preventDefault();
        handleSubmitOption(2);
      } else if (key === '4' || key === 'd') {
        e.preventDefault();
        handleSubmitOption(3);
      } else if (key === 'h') {
        e.preventDefault();
        handleUseFiftyFifty();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showChat, showRules, canAnswer, handleSubmitOption, handleUseFiftyFifty]);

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

  const riddlePackMeta = VIET_RIDDLES_PACK_META[state.currentRiddle.pack];
  const totalCorrect = state.history.filter((h) => h.correct).length;
  const chatMessages = snapshot?.chat ?? [];
  const winnerPlayer = state.winnerId
    ? state.players.find((p) => p.id === state.winnerId) ?? null
    : null;

  return (
    <GameChromeV3
      preset="wood_royal"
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
          <span className="inline-flex items-center gap-1 text-xs font-black tracking-tight text-amber-100 truncate">
            <span aria-hidden="true">🎋</span>
            <span className="hidden min-[480px]:inline">Đố Vui Dân Gian</span>
            <span className="min-[480px]:hidden">Đố Dân Gian</span>
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/30 text-amber-100 border border-amber-300/45 shrink-0">
            Câu {state.currentRound}/{state.totalRounds}
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          {state.phase === 'playing' && activePlayer ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-white text-[10px] font-black shadow-xs truncate">
              <span>{getAvatarById(activePlayer.avatarId).emoji}</span>
              <span className="truncate">Lượt {activePlayer.name}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/30 border border-amber-300 text-amber-100 text-[10px] font-black shrink-0">
              <Trophy className="w-3 h-3" />
              <span>Bảng Vàng</span>
            </span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-amber-100 text-[10px] font-bold shrink-0">
            <span>{riddlePackMeta.emoji}</span>
            <span>{riddlePackMeta.shortLabel}</span>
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
              aria-label={showChat ? 'Đóng bảng trò chuyện' : 'Mở bảng trò chuyện'}
              aria-expanded={showChat}
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
            title="Luật chơi"
            aria-label="Xem luật chơi Đố Vui Dân Gian"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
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
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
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
        {/* LEFT COLUMN: RIDDLE SCROLL + 4 ANSWER TILES + LIFELINE CONTROLS */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          <section
            data-ui-slot="board"
            className="flex-1 min-h-0 flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 overflow-hidden"
          >
            {state.phase === 'playing' ? (
              <>
                {/* ORNATE BAMBOO-PARCHMENT RIDDLE SCROLL CARD */}
                <div className="flex-[1.1] min-h-0 rounded-2xl bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 border-2 border-amber-400/90 px-3 py-2 sm:px-4 sm:py-3 [@media(max-height:460px)]:px-2.5 [@media(max-height:460px)]:py-1.5 shadow-sm flex flex-col justify-between gap-1 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100/90 text-red-800 border border-red-200 text-[10px] font-black">
                      <span>{state.currentRiddle.emoji}</span>
                      <span>{riddlePackMeta.label}</span>
                    </span>
                    {activePlayer && (
                      <span
                        className={[
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0',
                          canAnswer
                            ? 'bg-amber-200/80 text-amber-950 border-amber-400'
                            : 'bg-sky-50 text-sky-800 border-sky-200',
                        ].join(' ')}
                      >
                        <span>{getAvatarById(activePlayer.avatarId).emoji}</span>
                        <span className="max-w-[90px] truncate">
                          {canAnswer ? `Lượt ${activePlayer.name}` : `${activePlayer.name} đang nghĩ...`}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* POETIC FOLK RIDDLE QUESTION */}
                  <div className="flex-1 min-h-0 flex items-center justify-center px-1">
                    <h2
                      data-riddle-id={state.currentRiddle.id}
                      className="text-xs sm:text-base lg:text-lg [@media(max-height:460px)]:text-[13px] font-black text-amber-950 leading-snug text-center line-clamp-3"
                    >
                      &ldquo;{state.currentRiddle.question}&rdquo;
                    </h2>
                  </div>

                  {/* COMPACT PREVIOUS-ROUND EXPLANATION STRIP */}
                  <div className="shrink-0">
                    {state.lastOutcome ? (
                      <div
                        className={[
                          'rounded-lg px-2 py-0.5 border text-[10px] sm:text-[11px] font-bold truncate',
                          state.lastOutcome.correct
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : 'bg-rose-50 border-rose-200 text-rose-900',
                        ].join(' ')}
                        title={state.lastOutcome.explanation}
                      >
                        <strong>
                          {state.lastOutcome.correct
                            ? `✅ ${state.lastOutcome.answerLabel} (+${state.lastOutcome.pointsAwarded}đ):`
                            : `❌ Đáp án: ${state.lastOutcome.answerLabel} —`}
                        </strong>{' '}
                        {state.lastOutcome.explanation}
                      </div>
                    ) : (
                      <div className="text-center text-[10px] font-bold text-amber-700/80">
                        🏮 Đố vui dân gian Việt Nam — chọn đáp án chuẩn để nhận +100đ + thưởng chuỗi!
                      </div>
                    )}
                  </div>
                </div>

                {/* 4 CRISP LARGE ANSWER TILES (2x2 GRID) */}
                <div className="flex-[1.0] min-h-0 grid grid-cols-2 gap-1.5 sm:gap-2 overflow-hidden">
                  {state.currentRiddle.options.map((optLabel, idx) => {
                    const optIdx = idx as 0 | 1 | 2 | 3;
                    const isEliminated = state.eliminatedIndices.includes(optIdx);
                    return (
                      <button
                        key={`${state.currentRiddle.id}_${idx}`}
                        type="button"
                        data-riddle-option={idx}
                        data-eliminated={isEliminated ? 'true' : 'false'}
                        disabled={!canAnswer || isEliminated}
                        aria-label={`Chọn đáp án ${OPTION_LETTERS[idx]}: ${optLabel}${isEliminated ? ' (đã loại bỏ)' : ''}`}
                        onClick={() => handleSubmitOption(optIdx)}
                        className={[
                          'h-full min-h-0 rounded-2xl border-2 px-2.5 py-1.5 sm:px-3.5 sm:py-2 flex items-center justify-between gap-2 text-left transition-all select-none overflow-hidden',
                          isEliminated
                            ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-35 line-through cursor-not-allowed'
                            : canAnswer
                              ? 'bg-white hover:bg-amber-50 border-amber-300 hover:border-red-500 text-slate-900 shadow-xs hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer'
                              : 'bg-amber-50/60 border-amber-200 text-slate-500 cursor-not-allowed',
                        ].join(' ')}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={[
                              'w-6 h-6 sm:w-8 sm:h-8 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center shrink-0',
                              isEliminated
                                ? 'bg-slate-200 text-slate-400'
                                : 'bg-gradient-to-br from-red-600 to-amber-500 text-white shadow-xs',
                            ].join(' ')}
                          >
                            {OPTION_LETTERS[idx]}
                          </span>
                          <span className="font-black text-xs sm:text-sm lg:text-base leading-tight line-clamp-2">
                            {optLabel}
                          </span>
                        </div>
                        <span className="hidden min-[740px]:inline-flex items-center justify-center w-5 h-5 rounded bg-amber-100 text-[10px] font-black text-amber-800 shrink-0">
                          {idx + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              /* GAME OVER SCHOLAR PODIUM */
              <div className="flex-1 min-h-0 rounded-2xl bg-gradient-to-br from-amber-50 via-white to-orange-50 border-2 border-amber-400 p-2.5 sm:p-4 flex flex-col justify-between gap-2 shadow-md overflow-hidden">
                <div className="flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-br from-red-600 to-amber-500 text-white flex items-center justify-center text-2xl sm:text-3xl shadow-md shrink-0">
                      {winnerPlayer ? getAvatarById(winnerPlayer.avatarId).emoji : '🏆'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-red-600">
                        Bảng Vàng Đố Vui Dân Gian
                      </div>
                      <h2 className="font-black text-sm sm:text-lg text-slate-900 truncate">
                        {winnerPlayer
                          ? `${winnerPlayer.name} đỗ Trạng Nguyên!`
                          : 'Song Trạng Nguyên hòa điểm!'}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-1">
                        {state.winReason}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right px-2.5 py-1.5 rounded-2xl bg-gradient-to-br from-red-600 to-amber-500 text-white shadow-sm">
                    <div className="text-lg sm:text-2xl font-black leading-none">
                      {totalCorrect}/{state.totalRounds}
                    </div>
                    <div className="text-[10px] font-bold opacity-90">câu chuẩn</div>
                  </div>
                </div>

                {/* SCROLLABLE RIDDLES RECAP WITH EXPLANATIONS */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-1 gap-1.5 content-start">
                  {state.history.map((item) => (
                    <div
                      key={`${item.roundNumber}_${item.riddleId}`}
                      className={[
                        'rounded-xl px-2.5 py-1.5 border text-[11px] sm:text-xs flex items-center justify-between gap-2',
                        item.correct
                          ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                          : 'bg-rose-50/90 border-rose-200 text-rose-950',
                      ].join(' ')}
                    >
                      <span className="truncate font-bold">
                        {item.emoji} <strong>{item.answerLabel}</strong> — {item.explanation}
                      </span>
                      <span className="shrink-0 font-black text-[10px]">
                        {item.correct ? `${item.playerName} +${item.pointsAwarded}đ` : `${item.playerName} 0đ`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* BOTTOM CONTROLS BAR (NON-NESTED SIBLING OF BOARD) */}
          <div
            data-ui-slot="controls"
            className="shrink-0 rounded-xl bg-white/95 border-2 border-amber-400/90 px-2 py-1.5 sm:px-3 flex items-center justify-between gap-2 shadow-xs"
          >
            {state.phase === 'playing' ? (
              <>
                <span className="text-[11px] sm:text-xs font-bold text-slate-600 truncate">
                  {canAnswer
                    ? 'Chạm đáp án A/B/C/D hoặc nhấn phím 1–4!'
                    : state.statusText}
                </span>
                <button
                  type="button"
                  data-lifeline-5050="true"
                  disabled={!canAnswer || state.fiftyFiftyUsedThisRound}
                  aria-pressed={state.fiftyFiftyUsedThisRound}
                  aria-label={
                    state.fiftyFiftyUsedThisRound
                      ? 'Đã dùng trợ giúp 50/50 trong câu này'
                      : `Dùng trợ giúp 50/50 loại 2 đáp án sai, trừ ${VIET_RIDDLES_FIFTY_FIFTY_COST} điểm`
                  }
                  onClick={handleUseFiftyFifty}
                  className={[
                    'inline-flex items-center gap-1 px-3 py-1 rounded-xl font-black text-xs transition-all shrink-0',
                    canAnswer && !state.fiftyFiftyUsedThisRound
                      ? 'bg-gradient-to-r from-amber-500 to-red-600 hover:from-amber-600 hover:to-red-700 text-white shadow-xs cursor-pointer active:scale-95'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed',
                  ].join(' ')}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>
                    {state.fiftyFiftyUsedThisRound
                      ? 'Đã dùng 50/50'
                      : `50/50 (-${VIET_RIDDLES_FIFTY_FIFTY_COST}đ)`}
                  </span>
                </button>
              </>
            ) : (
              <>
                <div>
                  {onBackToLobby && isHost && (
                    <button
                      type="button"
                      onClick={() => void onBackToLobby()}
                      aria-label="Quay lại sảnh chờ"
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
                  aria-label="Đố lại 8 câu Đố Vui Dân Gian mới"
                  className="inline-flex items-center gap-1.5 px-4 py-1 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-700 hover:to-amber-600 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Đố lại 8 câu mới</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COMPACT SIDEBAR: CERTIFIED ZERO-CLIP WIDTH AT 667x375 & 844x390 */}
        <aside className="w-[164px] min-[740px]:w-[200px] lg:w-[254px] shrink-0 h-full flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          {/* PROGRESS & SCORE BAR (~42px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-amber-300/90 px-2 py-1.5 shadow-xs">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-slate-700 truncate">
                <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                <span>Tiến độ</span>
                <span className="text-slate-400 font-bold">
                  ({state.history.length}/{state.totalRounds})
                </span>
              </span>
              <span className="text-[11px] font-black text-red-700 shrink-0">
                ✅ {totalCorrect}
              </span>
            </div>
            <div className="w-full h-1.5 sm:h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-red-600 via-amber-500 to-yellow-400 transition-all duration-500"
                style={{
                  width: `${Math.max(
                    8,
                    Math.round((state.history.length / Math.max(1, state.totalRounds)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* ZERO-TRUNCATION 5-PACK SWITCHER (~86px) */}
          <div className="shrink-0 rounded-xl bg-white/95 border border-amber-300/90 px-1.5 py-1 shadow-xs">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 mb-0.5 flex items-center justify-between">
              <span>Chủ đề đố</span>
              <span className="text-red-600">{VIET_RIDDLES_BANK.length} câu</span>
            </div>
            <div role="group" aria-label="Chọn chủ đề Đố Vui Dân Gian" className="grid grid-cols-2 gap-1">
              {VIET_RIDDLES_PACK_ORDER.map((packId) => {
                const meta = VIET_RIDDLES_PACK_META[packId];
                const isActive = state.pack === packId;
                return (
                  <button
                    key={packId}
                    type="button"
                    data-riddle-pack={packId}
                    aria-pressed={isActive}
                    aria-label={`Chọn chủ đề đố ${meta.label}`}
                    onClick={() => handleChangePack(packId)}
                    className={[
                      packId === 'mix' ? 'col-span-2' : '',
                      'px-1 py-0.5 rounded-md text-[10px] font-extrabold flex items-center justify-center gap-0.5 border transition-colors cursor-pointer truncate',
                      isActive
                        ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white border-transparent shadow-xs'
                        : 'bg-amber-50/60 hover:bg-amber-100 text-slate-700 border-amber-200',
                    ].join(' ')}
                  >
                    <span className="shrink-0">{meta.emoji}</span>
                    <span className="truncate">{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* PLAYERS ROSTER — GUARANTEED BOTH PLAYERS 100% VISIBLE AT 667x375 & 844x390 */}
          <div className="flex-1 min-h-0 rounded-xl bg-white/95 border border-amber-300/90 p-1.5 shadow-xs flex flex-col gap-1 overflow-y-auto">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-slate-500 px-0.5 shrink-0 flex items-center justify-between">
              <span>Thí sinh ({state.players.length})</span>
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
                      ? 'bg-amber-50 border-amber-400 shadow-xs'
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
                      <div className="text-[9px] sm:text-[10px] font-bold text-red-700">
                        {player.score}đ · {player.correctCount}✅
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {isTurn ? (
                      <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black">
                        Lượt
                      </span>
                    ) : player.streak >= 2 ? (
                      <span className="px-1 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-black">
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
            <div className="shrink-0 rounded-xl bg-white/95 border border-amber-300/90 p-0.5 flex items-center justify-between gap-0.5 shadow-xs">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="flex-1 py-0.5 rounded-lg hover:bg-amber-50 text-sm transition-transform active:scale-125 cursor-pointer"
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
        <div
          role="status"
          className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-lg"
        >
          {errorToast}
        </div>
      )}

      {/* RULES MODAL (ZERO BACKDROP-BLUR) */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Luật chơi Đố Vui Dân Gian Việt Nam"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-white border-2 border-amber-300 p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-1.5">
                <span>🎋</span>
                <span>Luật chơi Đố Vui Dân Gian Việt Nam</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Đóng luật chơi Đố Vui Dân Gian"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 font-medium list-disc pl-5">
              <li>Hai thí sinh thi đấu 8 câu đố dân gian, trái cây, con vật &amp; đố mẹo!</li>
              <li>
                Trả lời đúng nhận <strong>+100đ</strong> và thưởng thêm <strong>+25đ</strong> cho
                mỗi chuỗi trả lời đúng liên tiếp!
              </li>
              <li>
                Phân vân? Dùng trợ giúp <strong>💡 50/50 (-20đ)</strong> để loại ngay 2 phương án
                sai!
              </li>
              <li>Tự do chuyển đổi giữa 4 kho câu đố ({VIET_RIDDLES_BANK.length} câu chọn lọc không lặp lại).</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              aria-label="Đã hiểu luật chơi, sẵn sàng ứng thí Trạng Nguyên"
              className="w-full py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 text-white font-black text-sm cursor-pointer"
            >
              Sẵn sàng ứng thí Trạng Nguyên!
            </button>
          </div>
        </div>
      )}

      {/* CHAT DRAWER MODAL (ZERO BACKDROP-BLUR) */}
      {showChat && onSendChat && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Trò chuyện hội đố"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowChat(false);
          }}
        >
          <div className="w-full max-w-md h-[70dvh] max-h-[380px] rounded-2xl bg-white border-2 border-amber-300 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
              <span className="font-black text-sm text-slate-900">💬 Trò chuyện hội đố</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="p-1 rounded-lg hover:bg-amber-100 text-slate-600 cursor-pointer"
                aria-label="Đóng trò chuyện"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {chatMessages.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-6">
                  Chưa có tin nhắn nào — đố xem ai đỗ Trạng Nguyên ván này nào!
                </div>
              ) : (
                chatMessages.slice(-30).map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-black text-red-700">{msg.senderName}: </span>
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
                aria-label="Nhập tin nhắn cho người thương"
                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                className="p-2 rounded-xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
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
