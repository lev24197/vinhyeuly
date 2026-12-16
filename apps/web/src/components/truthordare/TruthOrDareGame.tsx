import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  TRUTH_OR_DARE_MOODS,
  TRUTH_OR_DARE_PROMPTS,
  getAvatarById,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
  type TruthOrDareAction,
  type TruthOrDareKind,
  type TruthOrDareMood,
  type TruthOrDareState,
} from '@couple-games/shared';
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Heart,
  HelpCircle,
  Home,
  Maximize2,
  MessageCircle,
  Minimize2,
  Plus,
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
import { SpinBottle3D } from '../../three';
import { soundManager } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface TruthOrDareGameProps {
  snapshot?: RoomSnapshot;
  state: TruthOrDareState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: TruthOrDareAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

export function TruthOrDareGame({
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
}: TruthOrDareGameProps) {
  const [isSpinning, setIsSpinning] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customKind, setCustomKind] = useState<TruthOrDareKind>('truth');
  const [customMood, setCustomMood] = useState<TruthOrDareMood>('Lãng Mạn 💘');
  const [customText, setCustomText] = useState('');
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const prevSpinCountRef = useRef(state.spinCount);
  const prevPhaseRef = useRef(state.phase);

  const spinnerPlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const targetPlayer = state.players.find((p) => p.id === state.targetPlayerId) ?? null;
  const raterPlayer = state.players.find((p) => p.id === state.raterPlayerId) ?? null;

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;

  const canSpin =
    state.phase === 'spinning' &&
    !isSpinning &&
    spinnerPlayer &&
    (isLocalHotseat ? !spinnerPlayer.isBot : spinnerPlayer.id === myPlayerId);

  const canChoose =
    state.phase === 'choosing' &&
    !isSpinning &&
    targetPlayer &&
    (isLocalHotseat ? !targetPlayer.isBot : targetPlayer.id === myPlayerId);

  const canRate =
    state.phase === 'performing' &&
    raterPlayer &&
    (isLocalHotseat ? !raterPlayer.isBot : raterPlayer.id === myPlayerId);

  // Trigger 3D bottle spin animation cleanly whenever spinCount advances
  useEffect(() => {
    if (state.spinCount > prevSpinCountRef.current) {
      prevSpinCountRef.current = state.spinCount;
      setIsSpinning(true);
      soundManager.playDice();
    }
  }, [state.spinCount]);

  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      confetti({ particleCount: 80, spread: 74, origin: { y: 0.55 } });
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

  // Dismiss open modal or chat drawer cleanly on Escape
  useEffect(() => {
    if (!showCustomModal && !showRules && !showChat) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showCustomModal) setShowCustomModal(false);
        else if (showRules) setShowRules(false);
        else if (showChat) setShowChat(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCustomModal, showRules, showChat]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  };

  const dispatchAction = async (action: TruthOrDareAction) => {
    const res = await onAction(action);
    if (res && !res.ok && res.error) {
      soundManager.playAlert();
      setErrorToast(res.error);
    }
    return res;
  };

  const handleSpin = () => {
    if (!canSpin || !spinnerPlayer) return;
    void dispatchAction({ type: 'spin_bottle', playerId: spinnerPlayer.id });
  };

  const handleChoose = (choice: TruthOrDareKind) => {
    if (!canChoose || !targetPlayer) return;
    soundManager.playCard();
    void dispatchAction({ type: 'choose_mode', playerId: targetPlayer.id, choice });
  };

  const handleRate = (outcome: 'completed' | 'skip') => {
    if (!canRate || !raterPlayer) return;
    if (outcome === 'completed') {
      soundManager.playCorrect();
      confetti({ particleCount: 30, spread: 50, origin: { y: 0.6 } });
    } else {
      soundManager.playAlert();
    }
    void dispatchAction({ type: 'rate_turn', playerId: raterPlayer.id, outcome });
  };

  const handleAddCustomSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (trimmed.length < 4) return;
    const res = await dispatchAction({
      type: 'add_custom_prompt',
      playerId: myPlayerId,
      kind: customKind,
      mood: customMood,
      text: trimmed,
    });
    if (!res || res.ok) {
      soundManager.playBuild();
      setCustomText('');
      setShowCustomModal(false);
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    void onSendChat(trimmed);
    setChatInput('');
  };

  // Seat coordinates matching SpinBottle3D's clockwise angle (0 rad = Right, PI = Left)
  // Clamped inward (~20%..80%) so left/right badges never clip at 667x375 or 844x390
  const seatPositions = useMemo(() => {
    const count = Math.max(1, state.players.length);
    return state.players.map((p, idx) => {
      const angle = (idx / count) * Math.PI * 2;
      const rx = count === 2 ? 30 : 32;
      const ry = count === 2 ? 0 : 37;
      const leftPct = Math.max(20, Math.min(80, 50 + Math.cos(angle) * rx));
      const topPct = Math.max(15, Math.min(85, 50 + Math.sin(angle) * ry));
      return {
        player: p,
        leftPct,
        topPct,
      };
    });
  }, [state.players]);

  const winner = state.players.find((p) => p.id === state.winnerId) ?? null;
  const chatMessages = snapshot?.chat ?? [];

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
            <span>🍾</span>
            <span className="hidden md:inline">Thật Hay Thách 3D</span>
          </span>
          <span className="px-1.5 py-0.5 rounded-md bg-white/15 text-[10px] font-bold text-rose-100 shrink-0">
            Vòng {state.roundNumber}/{state.settings.totalRounds}
          </span>
        </>
      }
      centerSlot={
        <div className="text-[11px] sm:text-xs font-bold text-rose-50 truncate max-w-full">
          {state.lastEvent}
        </div>
      }
      rightSlot={
        <>
          <button
            type="button"
            onClick={() => setShowCustomModal(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/35 hover:bg-rose-500/55 border border-rose-200/45 text-[10px] font-black text-white cursor-pointer"
            title="Thêm câu hỏi/thử thách riêng"
            aria-label="Thêm thẻ Thật Lòng hoặc Thử Thách riêng"
          >
            <Plus className="w-3 h-3" />
            <span className="hidden sm:inline">Thẻ Riêng</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Luật chơi"
            aria-label="Xem luật chơi Thật Hay Thách 3D"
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
      <div className="flex-1 min-h-0 w-full max-w-6xl mx-auto p-1.5 sm:p-2.5 [@media(min-height:520px)]:p-4 flex flex-row gap-2 sm:gap-4 overflow-hidden">
        {/* LEFT STAGE: 3D Spin Bottle Arena + Circular Player Seat Badges */}
        <div
          data-ui-slot="board"
          data-ui-label="Bàn Quay Chai 3D"
          className="relative flex-1 min-w-0 h-full rounded-3xl bg-slate-950/90 border border-rose-200/30 shadow-lg flex items-center justify-center overflow-hidden p-2"
        >
          {/* Decorative compass ring */}
          <div className="pointer-events-none absolute w-[220px] h-[220px] [@media(min-height:520px)]:w-[320px] [@media(min-height:520px)]:h-[320px] rounded-full border border-dashed border-rose-200/30" />

          {/* Three.js SpinBottle3D */}
          <div className="relative z-10 w-[160px] sm:w-[195px] [@media(min-height:520px)]:w-[255px]">
            <SpinBottle3D
              spinning={isSpinning}
              targetAngleRad={state.bottleAngleRad}
              onSpinComplete={() => {
                setIsSpinning(false);
                soundManager.playCard();
              }}
            />
          </div>

          {/* Seat Badges around the bottle matching bottleAngleRad */}
          {seatPositions.map(({ player, leftPct, topPct }) => {
            const isTarget = !isSpinning && state.targetPlayerId === player.id;
            const isSpinner = state.phase === 'spinning' && spinnerPlayer?.id === player.id;
            const avatar = getAvatarById(player.avatarId);
            return (
              <div
                key={player.id}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 max-w-[126px] sm:max-w-[138px] flex flex-col items-center gap-0.5 px-2.5 py-1 [@media(min-height:520px)]:px-3.5 [@media(min-height:520px)]:py-1.5 rounded-2xl border transition-all duration-300 ${
                  isTarget
                    ? 'bg-gradient-to-b from-rose-500/95 to-pink-700/95 border-amber-200 scale-105 shadow-[0_0_24px_rgba(251,113,133,0.75)]'
                    : isSpinner
                      ? 'bg-slate-950/92 border-amber-300/80 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                      : 'bg-slate-950/80 border-white/20'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-5 h-5 [@media(min-height:520px)]:w-7 [@media(min-height:520px)]:h-7 rounded-full flex items-center justify-center text-xs [@media(min-height:520px)]:text-sm border border-white/30"
                    style={{ backgroundColor: player.color }}
                  >
                    {avatar.emoji}
                  </span>
                  <span className="text-[11px] [@media(min-height:520px)]:text-xs font-black text-white max-w-[78px] truncate">
                    {player.name}
                  </span>
                </div>
                <span className="text-[10px] font-black text-amber-200 tabular-nums">
                  {player.score} đ
                </span>
              </div>
            );
          })}
        </div>

        {/* RIGHT STAGE: Interactive Action Card (Spin -> Truth/Dare -> Prompt & Rating) */}
        <div
          data-ui-slot="sidebar"
          data-ui-label="Thẻ Thử Thách & Điểm"
          className="w-[268px] sm:w-[330px] [@media(min-height:520px)]:w-[410px] shrink-0 h-full flex flex-col justify-between gap-1.5 [@media(min-height:520px)]:gap-3 min-h-0"
        >
          {/* Top Mood & Custom Count Pill */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-slate-950/45 border border-white/15">
            <span className="text-[11px] font-extrabold text-rose-100 inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Chế độ: {state.settings.mood === 'all' ? 'Tất cả chủ đề ✨' : state.settings.mood}
            </span>
            <span className="text-[10px] font-bold text-rose-200/85">
              +{state.customPrompts.length} thẻ tự chế
            </span>
          </div>

          {/* Main Phase Action Panel */}
          <div className="flex-1 min-h-0 rounded-3xl bg-slate-950/90 border border-rose-200/35 shadow-lg p-3 [@media(min-height:520px)]:p-5 flex flex-col items-center justify-center text-center gap-2.5 [@media(min-height:520px)]:gap-4 overflow-hidden">
            {isSpinning ? (
              <div className="space-y-2 animate-pulse">
                <div className="text-3xl [@media(min-height:520px)]:text-5xl">🍾</div>
                <h3 className="text-base [@media(min-height:520px)]:text-xl font-black text-amber-200">
                  Chai đang xoay...
                </h3>
                <p className="text-xs text-rose-100/80 font-semibold">
                  Hồi hộp quá! Ai sẽ là người được gọi tên đây?
                </p>
              </div>
            ) : state.phase === 'spinning' ? (
              <div className="space-y-3 w-full">
                <div className="text-3xl [@media(min-height:520px)]:text-5xl">🍾</div>
                <div className="space-y-1">
                  <h3 className="text-base [@media(min-height:520px)]:text-xl font-black text-white">
                    Lượt của {spinnerPlayer?.name}
                  </h3>
                  <p className="text-xs text-rose-100/85 font-semibold">
                    {canSpin
                      ? 'Nhấn nút bên dưới để xoay chiếc chai thủy tinh 3D!'
                      : `Đang chờ ${spinnerPlayer?.name} xoay chai...`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canSpin}
                  onClick={handleSpin}
                  aria-label="Quay chai thủy tinh 3D chọn người chơi"
                  className="arcade-btn-3d w-full py-2.5 [@media(min-height:520px)]:py-3.5 rounded-2xl bg-gradient-to-b from-rose-400 via-pink-500 to-rose-600 text-white font-black text-sm [@media(min-height:520px)]:text-lg shadow-xl disabled:opacity-45 cursor-pointer"
                >
                  🍾 Quay Chai 3D!
                </button>
              </div>
            ) : state.phase === 'choosing' ? (
              <div
                key={`choose_${state.roundNumber}_${state.spinCount}`}
                className="anim-tile-pop space-y-3 w-full"
              >
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/25 border border-amber-200/60 text-xs font-black text-amber-100">
                  🎯 Mũi chai chọn: {targetPlayer?.name}
                </div>
                <h3 className="text-sm [@media(min-height:520px)]:text-lg font-black text-white">
                  {canChoose
                    ? 'Bạn chọn Thật Lòng hay Thử Thách?'
                    : `Đang chờ ${targetPlayer?.name} lựa chọn...`}
                </h3>
                <div className="grid grid-cols-2 gap-2.5 w-full">
                  <button
                    type="button"
                    disabled={!canChoose}
                    onClick={() => handleChoose('truth')}
                    aria-label="Chọn chế độ Thật Lòng"
                    className="arcade-btn-3d py-3 [@media(min-height:520px)]:py-5 px-2 rounded-2xl bg-gradient-to-b from-pink-400 to-rose-600 border border-pink-200/70 text-white font-black flex flex-col items-center gap-1 disabled:opacity-45 cursor-pointer"
                  >
                    <Heart className="w-5 h-5 [@media(min-height:520px)]:w-7 [@media(min-height:520px)]:h-7 fill-white/30" />
                    <span className="text-xs [@media(min-height:520px)]:text-base">💗 Thật Lòng</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canChoose}
                    onClick={() => handleChoose('dare')}
                    aria-label="Chọn chế độ Thử Thách"
                    className="arcade-btn-3d py-3 [@media(min-height:520px)]:py-5 px-2 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-600 border border-amber-200/70 text-white font-black flex flex-col items-center gap-1 disabled:opacity-45 cursor-pointer"
                  >
                    <Flame className="w-5 h-5 [@media(min-height:520px)]:w-7 [@media(min-height:520px)]:h-7 fill-white/30" />
                    <span className="text-xs [@media(min-height:520px)]:text-base">🔥 Thử Thách</span>
                  </button>
                </div>
              </div>
            ) : state.phase === 'performing' && state.currentPrompt ? (
              <div
                key={`prompt_${state.roundNumber}_${state.currentPrompt.id}`}
                className="anim-tile-pop w-full h-full flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${
                      state.currentChoice === 'truth'
                        ? 'bg-pink-500/35 border-pink-200/70 text-pink-100'
                        : 'bg-orange-500/35 border-amber-200/70 text-amber-100'
                    }`}
                  >
                    {state.currentChoice === 'truth' ? '💗 Thật Lòng' : '🔥 Thử Thách'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-extrabold text-rose-100">
                    {state.currentPrompt.mood}
                    {state.currentPrompt.isCustom ? ' · Tự chế' : ''}
                  </span>
                </div>

                <div className="anim-cell-ripple flex-1 min-h-0 flex items-center justify-center rounded-2xl bg-slate-950/45 border border-rose-300/35 px-3 py-2 overflow-y-auto">
                  <p className="text-xs sm:text-sm [@media(min-height:520px)]:text-lg font-extrabold text-white leading-snug">
                    “{state.currentPrompt.text}”
                  </p>
                </div>

                <div className="space-y-1.5 shrink-0">
                  <div className="text-[10px] font-bold text-rose-100/85">
                    {canRate
                      ? `${raterPlayer?.name} chấm điểm cho ${targetPlayer?.name}:`
                      : `Đang chờ ${raterPlayer?.name} xác nhận kết quả...`}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!canRate}
                      onClick={() => handleRate('completed')}
                      aria-label={`Xác nhận hoàn thành, cộng ${state.settings.completedPoints} điểm`}
                      className="arcade-btn-3d inline-flex items-center justify-center gap-1 py-2 [@media(min-height:520px)]:py-2.5 px-2 rounded-xl bg-gradient-to-b from-emerald-400 to-teal-600 text-white font-black text-xs [@media(min-height:520px)]:text-sm disabled:opacity-45 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Hoàn Thành (+{state.settings.completedPoints}đ)</span>
                    </button>
                    <button
                      type="button"
                      disabled={!canRate}
                      onClick={() => handleRate('skip')}
                      aria-label={`Chọn bỏ qua, ${state.settings.skipPenalty} điểm`}
                      className="arcade-btn-3d inline-flex items-center justify-center gap-1 py-2 [@media(min-height:520px)]:py-2.5 px-2 rounded-xl bg-gradient-to-b from-slate-600 to-rose-800 text-white font-black text-xs [@media(min-height:520px)]:text-sm disabled:opacity-45 cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4 shrink-0" />
                      <span>Bỏ Qua ({state.settings.skipPenalty}đ)</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : state.phase === 'round_over' ? (
              <div
                key={`roundover_${state.roundNumber}_${state.lastOutcome ?? 'done'}`}
                className="anim-tile-pop space-y-3 w-full"
              >
                <div className="text-3xl [@media(min-height:520px)]:text-4xl">
                  {state.lastOutcome === 'completed' ? '🎉' : '🙈'}
                </div>
                <h3 className="text-sm [@media(min-height:520px)]:text-lg font-black text-amber-200">
                  {state.lastOutcome === 'completed'
                    ? `${targetPlayer?.name} quá xuất sắc (+${state.settings.completedPoints}đ)!`
                    : `${targetPlayer?.name} chọn bỏ qua (${state.settings.skipPenalty}đ)!`}
                </h3>
                <button
                  type="button"
                  onClick={() => void dispatchAction({ type: 'next_round', playerId: myPlayerId })}
                  aria-label="Chuyển sang vòng Thật Hay Thách tiếp theo"
                  className="arcade-btn-3d w-full py-2.5 [@media(min-height:520px)]:py-3 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-500 text-amber-950 font-black text-xs sm:text-sm cursor-pointer"
                >
                  🍾 Vòng Tiếp Theo →
                </button>
              </div>
            ) : null}
          </div>

          {/* Compact Scoreboard Strip */}
          <div className="shrink-0 flex items-center justify-between gap-1.5 px-2 py-1 rounded-xl bg-slate-950/45 border border-white/15 overflow-x-auto no-scrollbar">
            {state.players.map((p) => (
              <div key={p.id} className="flex items-center gap-1.5 text-[11px] shrink-0">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <span className="font-bold text-white/90 max-w-[70px] truncate">{p.name}:</span>
                <span className="font-black text-amber-200 tabular-nums">{p.score}đ</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Add Custom Couple Prompt Modal */}
      {showCustomModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Thêm Thẻ Thật Lòng hoặc Thử Thách Riêng"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCustomModal(false);
          }}
        >
          <form
            onSubmit={handleAddCustomSubmit}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-950/95 border border-rose-300/50 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm sm:text-base text-rose-100">
                ➕ Thêm Thẻ Thật Lòng / Thử Thách Riêng
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                aria-label="Đóng cửa sổ thêm thẻ riêng"
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Chọn loại thẻ">
              <button
                type="button"
                aria-pressed={customKind === 'truth'}
                aria-label="Chọn loại thẻ Thật Lòng"
                onClick={() => setCustomKind('truth')}
                className={`py-1.5 rounded-xl font-black text-xs border cursor-pointer ${
                  customKind === 'truth'
                    ? 'bg-pink-500/70 border-pink-200 text-white'
                    : 'bg-white/10 border-white/15 text-white/75'
                }`}
              >
                💗 Thật Lòng
              </button>
              <button
                type="button"
                aria-pressed={customKind === 'dare'}
                aria-label="Chọn loại thẻ Thử Thách"
                onClick={() => setCustomKind('dare')}
                className={`py-1.5 rounded-xl font-black text-xs border cursor-pointer ${
                  customKind === 'dare'
                    ? 'bg-orange-500/70 border-amber-200 text-white'
                    : 'bg-white/10 border-white/15 text-white/75'
                }`}
              >
                🔥 Thử Thách
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Chọn chủ đề thẻ">
              {TRUTH_OR_DARE_MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={customMood === m}
                  aria-label={`Chọn chủ đề ${m}`}
                  onClick={() => setCustomMood(m)}
                  className={`py-1 px-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer truncate ${
                    customMood === m
                      ? 'bg-rose-400/50 border-rose-200 text-white'
                      : 'bg-white/10 border-white/15 text-white/75'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <textarea
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              rows={3}
              maxLength={200}
              aria-label="Nhập nội dung thẻ Thật Lòng hoặc Thử Thách riêng"
              placeholder="Nhập câu hỏi thật lòng hoặc thử thách dễ thương của riêng hai bạn..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950/70 border border-white/20 text-xs sm:text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300 resize-none"
            />

            <button
              type="submit"
              disabled={customText.trim().length < 4}
              aria-label="Lưu thẻ riêng vào bộ bài hai đứa"
              className="arcade-btn-3d w-full py-2.5 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-amber-950 font-black text-xs sm:text-sm disabled:opacity-45 cursor-pointer"
            >
              Lưu Vào Bộ Bài Hai Đứa ✨
            </button>
          </form>
        </div>
      )}

      {/* Centered Game Over Modal */}
      {state.phase === 'game_over' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-3">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-950/95 border border-rose-300/50 p-4 [@media(min-height:520px)]:p-6 text-center shadow-2xl space-y-3">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-rose-400/25 border border-rose-200/60 text-amber-200 mx-auto">
              <Trophy className="w-6 h-6" />
            </div>
            <h2 className="text-lg [@media(min-height:520px)]:text-2xl font-black text-white">
              {winner ? `${winner.name} Chiến Thắng Ngọt Ngào! 💘` : 'Hòa Nhau Cực Ngọt! 💕'}
            </h2>
            <p className="text-xs [@media(min-height:520px)]:text-sm text-rose-100/85 font-semibold">
              {state.winReason ?? state.lastEvent}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {state.players.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-2xl p-2 border ${
                    p.id === state.winnerId
                      ? 'bg-amber-400/20 border-amber-300/70'
                      : 'bg-white/10 border-white/15'
                  }`}
                >
                  <div className="text-xs font-extrabold text-white truncate">{p.name}</div>
                  <div className="text-base font-black text-amber-200 tabular-nums">{p.score} đ</div>
                  <div className="text-[10px] text-white/75">
                    ✅ {p.completedCount} · 🙈 {p.skippedCount}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                aria-label="Chơi ván Thật Hay Thách mới"
                onClick={() => void dispatchAction({ type: 'next_round', playerId: myPlayerId })}
                className="arcade-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-amber-950 font-black text-xs sm:text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Chơi Ván Mới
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

      {/* Error Toast */}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Luật Thật Lòng Hay Thử Thách 3D"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-950/95 border border-white/25 p-4 space-y-2.5 text-left shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-rose-200">🍾 Luật Thật Lòng Hay Thử Thách 3D</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi Thật Hay Thách"
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs text-white/90 space-y-1.5 list-disc pl-4 leading-relaxed">
              <li>Bấm <strong>Quay Chai 3D</strong> — chai thủy tinh xoay ngẫu nhiên và chỉ vào một người chơi.</li>
              <li>Người được chọn bấm <strong>💗 Thật Lòng</strong> hoặc <strong>🔥 Thử Thách</strong> từ bộ {TRUTH_OR_DARE_PROMPTS.length} thẻ Việt hóa.</li>
              <li>Người bên cạnh chấm điểm: <strong>Hoàn Thành (+10đ)</strong> hoặc <strong>Bỏ Qua (-2đ)</strong>.</li>
              <li>Bấm nút <strong>➕ Thẻ Riêng</strong> bất kỳ lúc nào để thêm câu hỏi bí mật của riêng hai bạn!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat Drawer */}
      {showChat && onSendChat && (
        <div
          role="dialog"
          aria-label="Bảng trò chuyện Thật Hay Thách"
          className="fixed right-2 top-11 bottom-2 w-64 sm:w-72 z-40 rounded-2xl bg-slate-950/95 border border-white/25 flex flex-col overflow-hidden shadow-2xl"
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
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-white/15 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-rose-300"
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
