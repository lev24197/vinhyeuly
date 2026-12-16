import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  LOVE_MATCH_PACK_META,
  LOVE_MATCH_PROMPTS,
  type LoveMatchAction,
  type LoveMatchState,
} from '../../../../../packages/shared/src/games/lovematch/index';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  Heart,
  HelpCircle,
  Home,
  Lock,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { soundManager } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface LoveMatchGameProps {
  snapshot?: RoomSnapshot;
  state: LoveMatchState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: LoveMatchAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

const OPTION_BADGES = ['A', 'B', 'C', 'D', 'E'] as const;

export function LoveMatchGame({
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
}: LoveMatchGameProps) {
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const prevPhaseRef = useRef(state.phase);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;

  // In local hotseat, pick the first human player who has not submitted yet
  const activeVoter = useMemo(() => {
    if (isLocalHotseat) {
      return (
        state.players.find((p) => !p.isBot && state.submissions[p.id] === undefined) ??
        state.players[0]
      );
    }
    return state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
  }, [isLocalHotseat, state.players, state.submissions, myPlayerId]);

  const hasVoterSubmitted = Boolean(
    activeVoter && state.submissions[activeVoter.id] !== undefined
  );
  const canPickOption = state.phase === 'answering' && Boolean(activeVoter) && !hasVoterSubmitted;
  const myChoiceIdx =
    !isLocalHotseat && activeVoter ? state.submissions[activeVoter.id] : undefined;

  useEffect(() => {
    if (state.phase === 'reveal' && prevPhaseRef.current === 'answering') {
      if (state.lastMatched) {
        soundManager.playCorrect();
        confetti({ particleCount: 45, spread: 62, origin: { y: 0.55 } });
      } else {
        soundManager.playCard();
      }
    } else if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      confetti({ particleCount: 85, spread: 75, origin: { y: 0.55 } });
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.lastMatched]);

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

  // Dismiss rules modal or chat drawer cleanly on Escape
  useEffect(() => {
    if (!showRules && !showChat) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showRules) setShowRules(false);
        else if (showChat) setShowChat(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRules, showChat]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  };

  const dispatchAction = async (action: LoveMatchAction) => {
    const res = await onAction(action);
    if (res && !res.ok && res.error) {
      soundManager.playAlert();
      setErrorToast(res.error);
    }
  };

  const handlePickOption = (optionIndex: number) => {
    if (!canPickOption || !activeVoter) return;
    soundManager.playStone();
    void dispatchAction({
      type: 'SUBMIT_CHOICE',
      playerId: activeVoter.id,
      optionIndex,
    });
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    void onSendChat(trimmed);
    setChatInput('');
  };

  const packMeta = LOVE_MATCH_PACK_META[state.currentPrompt.pack];
  const gaugeRadius = 26;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeDashOffset =
    gaugeCircumference * (1 - Math.max(0, Math.min(100, state.compatibilityPct)) / 100);
  const chatMessages = snapshot?.chat ?? [];
  const isLastRound = state.currentRound >= state.totalRounds;

  return (
    <GameChromeV3
      preset="pastel_sakura"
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
          <span className="font-black text-xs sm:text-sm tracking-tight text-rose-100 flex items-center gap-1 shrink-0">
            <span>💌</span>
            <span className="hidden md:inline">Đoán Ý Người Thương</span>
          </span>
          <span className="px-1.5 py-0.5 rounded-md bg-white/15 text-[10px] font-bold text-rose-100 shrink-0 tabular-nums">
            Câu {state.currentRound}/{state.totalRounds}
          </span>
        </>
      }
      centerSlot={
        <div className="text-[11px] sm:text-xs font-bold text-rose-50 truncate max-w-full">
          {state.statusText}
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Luật chơi"
            aria-label="Xem luật chơi Đoán Ý Người Thương"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {onSendChat && (
            <button
              type="button"
              onClick={() => setShowChat((v) => !v)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Trò chuyện"
              aria-label={showChat ? 'Đóng bảng trò chuyện' : 'Mở bảng trò chuyện'}
              aria-expanded={showChat}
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
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </>
      }
    >
      <div className="flex-1 min-h-0 w-full max-w-6xl mx-auto p-1.5 sm:p-2.5 [@media(min-height:520px)]:p-4 flex flex-row gap-2 sm:gap-3 overflow-hidden">
        {/* MAIN STAGE: Prompt Card + Options Grid */}
        <section
          data-ui-slot="board"
          data-ui-label="Câu Hỏi & Đáp Án"
          className="flex-1 min-w-0 h-full flex flex-col justify-between gap-1.5 [@media(min-height:520px)]:gap-3 min-h-0"
        >
          {/* Prompt Spotlight Card */}
          <div
            key={`lm_q_${state.currentRound}_${state.currentPrompt.id}`}
            className="anim-tile-pop shrink-0 rounded-2xl sm:rounded-3xl bg-slate-950/85 border border-rose-300/35 px-3 py-2 [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-3.5 shadow-xl space-y-1"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-rose-500/35 border border-rose-200/50 text-[10px] [@media(min-height:520px)]:text-xs font-black text-rose-100">
                  {packMeta.emoji} {packMeta.label}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[10px] font-extrabold text-amber-200">
                  {state.currentPrompt.mode === 'who_more' ? 'Ai hơn?' : 'Đoán gu'}
                </span>
              </div>

              {state.phase === 'answering' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-[10px] [@media(min-height:520px)]:text-xs font-extrabold text-amber-200">
                  <Lock className="w-3 h-3" />
                  {isLocalHotseat
                    ? `Lượt ${activeVoter?.name} chọn bí mật`
                    : hasVoterSubmitted
                      ? 'Đã chọn bí mật 🔒'
                      : 'Chọn bí mật câu của bạn!'}
                </span>
              )}

              {state.phase === 'reveal' && (
                <span
                  key={`lm_rev_${state.currentRound}`}
                  className={`anim-tile-pop px-2.5 py-0.5 rounded-full text-[10px] [@media(min-height:520px)]:text-xs font-black border ${
                    state.lastMatched
                      ? 'bg-emerald-500/35 border-emerald-300 text-emerald-100'
                      : 'bg-amber-500/30 border-amber-300 text-amber-100'
                  }`}
                >
                  {state.lastMatched
                    ? `💕 TRÙNG KHỚP +${state.lastPointsAwarded}đ!`
                    : '😄 Chọn khác nhau rồi!'}
                </span>
              )}
            </div>

            <h2 className="font-black text-xs sm:text-base [@media(min-height:520px)]:text-xl text-white leading-snug">
              {state.currentPrompt.question}
            </h2>
          </div>

          {/* Options Grid (2x2 for 4 options, 3-col for 3 options) */}
          <div
            className={`flex-1 min-h-0 grid gap-1.5 [@media(min-height:520px)]:gap-2.5 ${
              state.currentPrompt.options.length === 3
                ? 'grid-cols-1 sm:grid-cols-3'
                : 'grid-cols-2 grid-rows-2'
            }`}
          >
            {state.currentPrompt.options.map((optText, idx) => {
              const isMyPick = myChoiceIdx === idx;
              const votersHere =
                state.phase === 'reveal'
                  ? state.players.filter((p) => state.submissions[p.id] === idx)
                  : [];
              const isMatchedCard =
                state.phase === 'reveal' && state.lastMatched === true && votersHere.length >= 2;

              return (
                <button
                  key={`${state.currentPrompt.id}_${idx}_${state.phase === 'reveal' && votersHere.length > 0 ? 'rev' : 'pick'}`}
                  type="button"
                  disabled={!canPickOption}
                  aria-pressed={isMyPick}
                  aria-label={`Chọn đáp án ${OPTION_BADGES[idx] ?? idx + 1}: ${optText}`}
                  onClick={() => handlePickOption(idx)}
                  className={`relative rounded-2xl border-2 p-2 sm:p-3 [@media(min-height:520px)]:p-4 text-left flex flex-col justify-between gap-1.5 transition shadow-md overflow-hidden ${
                    isMatchedCard
                      ? 'anim-tile-pop anim-cell-ripple bg-gradient-to-br from-emerald-600/90 to-teal-700/90 border-amber-200 ring-2 ring-amber-300/80 text-white'
                      : state.phase === 'reveal' && votersHere.length > 0
                        ? 'anim-tile-pop bg-rose-900/85 border-rose-300 text-white'
                        : isMyPick
                          ? 'bg-gradient-to-br from-rose-600/90 to-pink-700/90 border-amber-300 text-white ring-2 ring-amber-300/70'
                          : state.phase === 'reveal'
                            ? 'bg-slate-950/65 border-white/15 text-white/60'
                            : 'bg-slate-950/82 hover:bg-rose-950/85 border-rose-200/30 hover:border-amber-300 text-white'
                  } ${canPickOption ? 'cursor-pointer active:scale-[0.98]' : 'cursor-default'}`}
                >
                  <div className="flex items-start gap-2 min-h-0 flex-1">
                    <span
                      className={`w-6 h-6 [@media(min-height:520px)]:w-8 [@media(min-height:520px)]:h-8 rounded-lg font-black text-xs [@media(min-height:520px)]:text-sm flex items-center justify-center shrink-0 ${
                        isMatchedCard
                          ? 'bg-amber-300 text-amber-950'
                          : isMyPick
                            ? 'bg-white text-rose-700'
                            : 'bg-rose-500/40 border border-rose-200/40 text-rose-100'
                      }`}
                    >
                      {OPTION_BADGES[idx] ?? idx + 1}
                    </span>
                    <span className="font-extrabold text-xs sm:text-sm [@media(min-height:520px)]:text-base leading-snug line-clamp-3 my-auto">
                      {optText}
                    </span>
                  </div>

                  {/* Secret Lock Badge or Reveal Voter Pills */}
                  {(isMyPick || votersHere.length > 0) && (
                    <div className="shrink-0 flex flex-wrap items-center gap-1">
                      {isMyPick && state.phase === 'answering' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-300 text-amber-950 text-[10px] font-black">
                          <Lock className="w-2.5 h-2.5" /> Đã chọn bí mật
                        </span>
                      )}
                      {isMatchedCard && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-300 text-amber-950 text-[10px] font-black">
                          <Sparkles className="w-2.5 h-2.5" /> Đồng điệu!
                        </span>
                      )}
                      {votersHere.map((p) => (
                        <span
                          key={p.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/85 border border-white/30 text-[10px] font-black text-white"
                        >
                          <span>{getAvatarById(p.avatarId).emoji}</span>
                          <span className="max-w-[70px] truncate">{p.name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* RIGHT RAIL: Compatibility % Gauge + Player Secret Status + Reveal Next CTA */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Đồng Hồ Ăn Ý & Điều Khiển"
          className="w-[215px] sm:w-[255px] [@media(min-height:520px)]:w-[295px] shrink-0 h-full flex flex-col justify-between gap-1.5 [@media(min-height:520px)]:gap-2.5 min-h-0"
        >
          {/* Compatibility % Circular Gauge */}
          <div className="shrink-0 rounded-2xl bg-slate-950/85 border border-rose-300/35 p-2.5 [@media(min-height:520px)]:p-3.5 flex items-center gap-3 shadow-lg">
            <div className="relative w-14 h-14 [@media(min-height:520px)]:w-16 [@media(min-height:520px)]:h-16 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r={gaugeRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={gaugeRadius}
                  fill="none"
                  stroke="url(#loveMatchGrad)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeDashOffset}
                  className="transition-all duration-500"
                />
                <defs>
                  <linearGradient id="loveMatchGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FB7185" />
                    <stop offset="100%" stopColor="#FBBF24" />
                  </linearGradient>
                </defs>
              </svg>
              <span
                key={`lm_pct_${state.history.length}`}
                className={`${state.history.length > 0 ? 'anim-tile-pop ' : ''}absolute text-xs [@media(min-height:520px)]:text-sm font-black text-amber-200 tabular-nums`}
              >
                {state.compatibilityPct}%
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-[10px] font-black uppercase tracking-wider text-rose-300">
                Độ Đồng Điệu
              </div>
              <div className="font-black text-xs [@media(min-height:520px)]:text-sm text-white">
                {state.matchedRounds}/{state.history.length} câu khớp
              </div>
              {state.streak >= 2 && (
                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[10px] font-black text-amber-200">
                  <Flame className="w-3 h-3" /> Chuỗi x{state.streak}!
                </div>
              )}
            </div>
          </div>

          {/* Player Secret Lock Status List */}
          <div className="flex-1 min-h-0 rounded-2xl bg-slate-950/85 border border-white/15 p-2 [@media(min-height:520px)]:p-3 flex flex-col justify-between gap-2 overflow-hidden">
            <div className="min-h-0 space-y-1.5 overflow-y-auto">
              {state.players.map((p) => {
                const locked = state.submissions[p.id] !== undefined;
                const avatar = getAvatarById(p.avatarId);
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-xl border ${
                      locked
                        ? 'bg-emerald-500/20 border-emerald-300/50'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-xs border border-white/30 shrink-0"
                        style={{ backgroundColor: p.color }}
                      >
                        {avatar.emoji}
                      </span>
                      <span className="text-xs font-extrabold text-white truncate">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-black text-amber-200 tabular-nums">
                        {p.score}đ
                      </span>
                      <span
                        className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                          locked
                            ? 'bg-emerald-400 text-emerald-950'
                            : 'bg-white/15 text-rose-200'
                        }`}
                      >
                        {locked ? '🔒 Xong' : 'Đang nghĩ'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Round Progress Dots */}
            <div className="shrink-0 pt-1 border-t border-white/10 flex items-center justify-center gap-1 flex-wrap">
              {Array.from({ length: state.totalRounds }).map((_, i) => {
                const rec = state.history[i];
                const isCurrent = i + 1 === state.currentRound && state.phase !== 'game_over';
                return (
                  <span
                    key={i}
                    className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center border ${
                      rec
                        ? rec.matched
                          ? 'bg-rose-500 border-amber-200 text-white'
                          : 'bg-slate-700 border-white/25 text-white'
                        : isCurrent
                          ? 'bg-amber-400 border-white text-amber-950'
                          : 'bg-white/10 border-white/15 text-white/45'
                    }`}
                    title={`Câu ${i + 1}`}
                  >
                    {rec ? (rec.matched ? '💖' : '•') : i + 1}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Bottom Action CTA on Reveal */}
          {state.phase === 'reveal' && (
            <button
              type="button"
              aria-label={isLastRound ? 'Xem Chứng Nhận Đồng Điệu' : 'Chuyển sang câu hỏi tiếp theo'}
              onClick={() =>
                void dispatchAction({ type: 'NEXT_ROUND', playerId: myPlayerId })
              }
              className="arcade-btn-3d anim-tile-pop shrink-0 w-full py-2.5 [@media(min-height:520px)]:py-3 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#F59E0B] text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
            >
              <span>{isLastRound ? 'Xem Chứng Nhận 💘' : 'Câu Tiếp Theo'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </aside>
      </div>

      {/* Centered Game Over Compatibility Certificate Modal */}
      {state.phase === 'game_over' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Chứng Nhận Độ Ăn Ý Đoán Ý Người Thương"
        >
          <div className="anim-tile-pop w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-900 border-2 border-amber-300/60 p-4 [@media(min-height:520px)]:p-6 text-center shadow-2xl space-y-3">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-400 text-white text-2xl mx-auto shadow-md">
              {state.compatibilityRank?.emoji ?? '💘'}
            </div>
            <div className="space-y-1">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                Chứng Nhận Độ Ăn Ý · {state.compatibilityPct}%
              </div>
              <h2 className="text-lg [@media(min-height:520px)]:text-2xl font-black text-white">
                {state.compatibilityRank?.title ?? 'Cặp Đôi Ăn Ý!'}
              </h2>
              <p className="text-xs [@media(min-height:520px)]:text-sm text-rose-100/85 font-semibold">
                {state.compatibilityRank?.description ?? state.statusText}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {state.players.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl p-2 bg-slate-800/90 border border-white/15"
                >
                  <div className="text-xs font-extrabold text-white truncate">
                    {getAvatarById(p.avatarId).emoji} {p.name}
                  </div>
                  <div className="text-base font-black text-amber-300 tabular-nums">
                    {p.score} đ
                  </div>
                  <div className="text-[10px] text-rose-200/80">
                    Khớp {p.matchedCount}/{state.totalRounds} câu
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                aria-label="Chơi bộ câu hỏi Đoán Ý Người Thương mới"
                onClick={() => void dispatchAction({ type: 'REMATCH', playerId: myPlayerId })}
                className="arcade-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#F59E0B] text-white font-black text-xs sm:text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Chơi Bộ Câu Mới
              </button>
              {isHost && onBackToLobby && (
                <button
                  type="button"
                  aria-label="Quay lại sảnh đổi trò chơi"
                  onClick={() => void onBackToLobby()}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm cursor-pointer"
                >
                  Đổi Game
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {errorToast && (
        <div
          role="status"
          className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-rose-600 text-white text-xs font-extrabold shadow-lg"
        >
          {errorToast}
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Luật Đoán Ý Người Thương"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-900 border border-white/20 p-4 space-y-2.5 text-left shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-rose-200 flex items-center gap-1.5">
                <Heart className="w-4 h-4 fill-rose-400 text-rose-400" />
                <span>Luật Đoán Ý Người Thương</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi Đoán Ý Người Thương"
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs text-white/90 space-y-1.5 list-disc pl-4 leading-relaxed">
              <li>Mỗi câu hỏi cả hai chọn <strong>bí mật</strong> đáp án của riêng mình (không thấy lựa chọn của đối phương trước khi chốt!).</li>
              <li>Khi cả hai cùng chốt xong, đáp án sẽ mở đồng thời — chọn trùng khớp nhận ngay <strong>+100đ</strong> (+thưởng chuỗi đồng điệu)!</li>
              <li>Bộ {LOVE_MATCH_PROMPTS.length} câu hỏi pha trộn giữa <strong>&ldquo;Ai hay... hơn?&rdquo;</strong> và <strong>&ldquo;Đoán gu người thương&rdquo;</strong> thuộc 3 gói Ngọt Ngào, Tấu Hài và Sâu Sắc.</li>
              <li>Hoàn thành đủ vòng để nhận <strong>Chứng Nhận % Đồng Điệu</strong> của riêng hai đứa!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat Drawer */}
      {showChat && onSendChat && (
        <div
          role="dialog"
          aria-label="Bảng trò chuyện Đoán Ý Người Thương"
          className="fixed right-2 top-11 bottom-2 w-64 sm:w-72 z-40 rounded-2xl bg-slate-900/95 border border-white/20 flex flex-col overflow-hidden shadow-2xl"
        >
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/15">
            <span className="text-xs font-black text-rose-100">💬 Trò chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              aria-label="Đóng bảng trò chuyện"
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
                  aria-label={`Thả cảm xúc ${emoji}`}
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="text-base hover:scale-125 transition-transform cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5 text-xs">
            {chatMessages.length === 0 ? (
              <p className="text-white/55 text-center py-4">Chưa có tin nhắn nào</p>
            ) : (
              chatMessages.slice(-24).map((m) => (
                <div key={m.id} className="rounded-xl bg-white/10 px-2.5 py-1.5">
                  <span className="font-extrabold text-rose-200">{m.senderName}: </span>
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
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-white/15 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-rose-300"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
              className="p-1.5 rounded-xl bg-rose-400 text-slate-950 font-black cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
