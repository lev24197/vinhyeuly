import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  getHangmanMaskedSlots,
  type HangmanAction,
  type HangmanMaskedSlot,
  type HangmanState,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  ArrowLeft,
  Heart,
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
import { soundManager } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface HangmanGameProps {
  snapshot?: RoomSnapshot;
  state: HangmanState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: HangmanAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

const KEYBOARD_LETTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G',
  'H', 'I', 'J', 'K', 'L', 'M', 'N',
  'O', 'P', 'Q', 'R', 'S', 'T', 'U',
  'V', 'W', 'X', 'Y', 'Z',
] as const;

const BALLOON_SPECS = [
  { cx: 26, cy: 26, color: '#FB7185' },
  { cx: 48, cy: 18, color: '#F59E0B' },
  { cx: 70, cy: 20, color: '#38BDF8' },
  { cx: 92, cy: 26, color: '#A78BFA' },
  { cx: 36, cy: 40, color: '#34D399' },
  { cx: 82, cy: 40, color: '#F472B6' },
] as const;

function HeartBalloonMascot({
  livesLeft,
  maxLives,
  solved,
}: {
  livesLeft: number;
  maxLives: number;
  solved: boolean;
}) {
  const activeCount = Math.max(0, Math.min(BALLOON_SPECS.length, Math.round((livesLeft / Math.max(1, maxLives)) * 6)));
  const dropOffset = (6 - activeCount) * 4.5;

  return (
    <svg
      viewBox="0 0 120 120"
      className="w-20 h-20 sm:w-24 sm:h-24 [@media(min-height:520px)]:w-32 [@media(min-height:520px)]:h-32 shrink-0 drop-shadow-md"
      aria-label={`Còn ${livesLeft} trên ${maxLives} mạng`}
    >
      {/* Soft clouds */}
      <ellipse cx="22" cy="96" rx="16" ry="7" fill="rgba(255,255,255,0.22)" />
      <ellipse cx="98" cy="100" rx="18" ry="7" fill="rgba(255,255,255,0.2)" />

      {/* Strings & Balloons */}
      {BALLOON_SPECS.map((b, idx) => {
        const intact = idx < activeCount;
        if (!intact) {
          return (
            <g key={idx} opacity="0.28">
              <circle cx={b.cx} cy={b.cy} r="4" fill="none" stroke="#FDA4AF" strokeWidth="1.2" strokeDasharray="2 2" />
            </g>
          );
        }
        return (
          <g key={idx}>
            <line
              x1={b.cx}
              y1={b.cy + 10}
              x2={60}
              y2={68 + dropOffset}
              stroke="rgba(255,241,242,0.75)"
              strokeWidth="1.2"
            />
            <circle cx={b.cx} cy={b.cy} r="10.5" fill={b.color} stroke="#FFF1F2" strokeWidth="1.4" />
            <ellipse cx={b.cx - 3.5} cy={b.cy - 3.5} rx="2.8" ry="1.8" fill="rgba(255,255,255,0.55)" />
          </g>
        );
      })}

      {/* Cute floating teddy mascot */}
      <g transform={`translate(0, ${dropOffset})`}>
        <circle cx="48" cy="70" r="6" fill="#FDE68A" stroke="#92400E" strokeWidth="1.5" />
        <circle cx="72" cy="70" r="6" fill="#FDE68A" stroke="#92400E" strokeWidth="1.5" />
        <circle cx="60" cy="80" r="14" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.8" />
        {/* Eyes */}
        {livesLeft === 0 ? (
          <>
            <path d="M53 77 l4 4 m0 -4 l-4 4" stroke="#9F1239" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M63 77 l4 4 m0 -4 l-4 4" stroke="#9F1239" strokeWidth="1.6" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="54.5" cy="78.5" r="2" fill="#451A03" />
            <circle cx="65.5" cy="78.5" r="2" fill="#451A03" />
          </>
        )}
        {/* Cheeks */}
        <circle cx="50" cy="83" r="2.4" fill="#FB7185" opacity="0.65" />
        <circle cx="70" cy="83" r="2.4" fill="#FB7185" opacity="0.65" />
        {/* Mouth */}
        {solved ? (
          <path d="M55 83 Q60 90 65 83" fill="none" stroke="#9F1239" strokeWidth="1.8" strokeLinecap="round" />
        ) : livesLeft <= 2 ? (
          <path d="M56 87 Q60 83 64 87" fill="none" stroke="#9F1239" strokeWidth="1.7" strokeLinecap="round" />
        ) : (
          <path d="M56 84 Q60 88 64 84" fill="none" stroke="#78350F" strokeWidth="1.7" strokeLinecap="round" />
        )}
      </g>
    </svg>
  );
}

export function HangmanGame({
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
}: HangmanGameProps) {
  const [wordGuessInput, setWordGuessInput] = useState('');
  const [customWord, setCustomWord] = useState('');
  const [customHint, setCustomHint] = useState('');
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const prevHistoryLenRef = useRef(state.guessHistory.length);
  const prevPhaseRef = useRef(state.phase);

  const activePlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const effectiveActorId =
    isLocalHotseat && activePlayer && !activePlayer.isBot ? activePlayer.id : myPlayerId;
  const isMyTurn = state.phase === 'playing' && activePlayer?.id === effectiveActorId;
  const isMySettingTurn =
    state.phase === 'setting_word' &&
    state.setterPlayerId !== null &&
    (isLocalHotseat
      ? !state.players.find((p) => p.id === state.setterPlayerId)?.isBot
      : state.setterPlayerId === myPlayerId);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;

  const guessedSet = useMemo(() => new Set(state.guessedLetters), [state.guessedLetters]);
  const wrongSet = useMemo(() => new Set(state.wrongLetters), [state.wrongLetters]);

  const revealAll = state.phase === 'round_over' || state.phase === 'game_over';

  // Split masked slots into word groups so multi-word Vietnamese phrases wrap cleanly between words
  const wordGroups = useMemo(() => {
    const slots = getHangmanMaskedSlots(state.secretWord, state.guessedLetters, revealAll);
    const groups: HangmanMaskedSlot[][] = [];
    let current: HangmanMaskedSlot[] = [];
    for (const s of slots) {
      if (s.isSpace) {
        if (current.length > 0) {
          groups.push(current);
          current = [];
        }
      } else {
        current.push(s);
      }
    }
    if (current.length > 0) groups.push(current);
    return groups;
  }, [state.secretWord, state.guessedLetters, revealAll]);

  useEffect(() => {
    if (state.guessHistory.length > prevHistoryLenRef.current) {
      const latest = state.guessHistory[state.guessHistory.length - 1];
      if (latest?.correct) {
        soundManager.playCorrect();
      } else {
        soundManager.playAlert();
      }
    }
    prevHistoryLenRef.current = state.guessHistory.length;
  }, [state.guessHistory]);

  useEffect(() => {
    if (
      (state.phase === 'round_over' || state.phase === 'game_over') &&
      prevPhaseRef.current === 'playing'
    ) {
      if (state.roundOutcome === 'solved' || state.phase === 'game_over') {
        soundManager.playWin();
        confetti({ particleCount: 65, spread: 68, origin: { y: 0.55 } });
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.roundOutcome]);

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

  const dispatchAction = async (action: HangmanAction) => {
    const res = await onAction(action);
    if (res && !res.ok && res.error) {
      soundManager.playAlert();
      setErrorToast(res.error);
    }
  };

  // Physical A-Z keyboard shortcut when playing & Escape dismissal for rules/chat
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
      if (!isMyTurn || showRules || showChat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const key = e.key.toUpperCase();
      if (/^[A-Z]$/.test(key) && !guessedSet.has(key) && !wrongSet.has(key)) {
        e.preventDefault();
        void dispatchAction({
          type: 'guess_letter',
          playerId: effectiveActorId,
          letter: key,
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyTurn, showRules, showChat, guessedSet, wrongSet, effectiveActorId]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  };

  const handleGuessLetter = (letter: string) => {
    if (!isMyTurn || guessedSet.has(letter) || wrongSet.has(letter)) return;
    void dispatchAction({
      type: 'guess_letter',
      playerId: effectiveActorId,
      letter,
    });
  };

  const handleGuessWordSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = wordGuessInput.trim();
    if (!trimmed || !isMyTurn) return;
    void dispatchAction({
      type: 'guess_word',
      playerId: effectiveActorId,
      word: trimmed,
    });
    setWordGuessInput('');
  };

  const handleCustomWordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!state.setterPlayerId || !customWord.trim()) return;
    void dispatchAction({
      type: 'set_custom_word',
      playerId: state.setterPlayerId,
      word: customWord.trim(),
      hint: customHint.trim() || undefined,
    });
    setCustomWord('');
    setCustomHint('');
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    void onSendChat(trimmed);
    setChatInput('');
  };

  const winner = state.players.find((p) => p.id === state.winnerId) ?? null;
  const solver = state.players.find((p) => p.id === state.roundSolverId) ?? null;
  const chatMessages = snapshot?.chat ?? [];

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={state.phase === 'game_over' || (state.phase === 'round_over' && state.roundOutcome === 'solved')}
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
            <span>🎋</span>
            <span className="hidden md:inline">Đuổi Chữ</span>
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
            onClick={() => setShowRules(true)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Luật chơi"
            aria-label="Xem luật chơi Đuổi Chữ Tiếng Việt"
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
        {/* LEFT COLUMN: Mascot + Category + Hint + Masked Word Tiles + Full-Word Guess Input */}
        <div className="flex-1 min-w-0 h-full flex flex-col justify-between gap-1.5 [@media(min-height:520px)]:gap-3 min-h-0">
          {/* Top Scores + Lives Bar */}
          <div
            data-ui-slot="opponent"
            data-ui-label="Điểm & Mạng Sống"
            className="shrink-0 flex items-center justify-between gap-2 flex-wrap"
          >
            <div className="flex items-center gap-1.5 flex-wrap">
              {state.players.map((p) => {
                const isActive = state.phase === 'playing' && activePlayer?.id === p.id;
                const avatar = getAvatarById(p.avatarId);
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-1.5 px-2 py-0.5 [@media(min-height:520px)]:px-3 [@media(min-height:520px)]:py-1 rounded-xl border text-xs transition-all ${
                      isActive
                        ? 'bg-slate-950/90 border-amber-300/80 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                        : 'bg-slate-950/55 border-white/15'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] border border-white/30"
                      style={{ backgroundColor: p.color }}
                    >
                      {avatar.emoji}
                    </span>
                    <span className="font-extrabold text-white max-w-[70px] truncate">{p.name}</span>
                    <span className="font-black text-amber-200 tabular-nums">{p.score}đ</span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-950/45 border border-rose-300/35">
              {Array.from({ length: state.settings.maxLives }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-3.5 h-3.5 [@media(min-height:520px)]:w-4 [@media(min-height:520px)]:h-4 transition-all ${
                    i < state.livesLeft
                      ? 'text-rose-400 fill-rose-400 scale-100'
                      : 'text-white/20 scale-75'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Center Word Stage Card */}
          <div
            data-ui-slot="board"
            data-ui-label="Ô Chữ Bí Mật"
            className="flex-1 min-h-0 rounded-3xl bg-slate-950/90 border border-rose-200/30 p-2.5 [@media(min-height:520px)]:p-5 flex flex-col items-center justify-center gap-2 [@media(min-height:520px)]:gap-4 overflow-hidden shadow-xl"
          >
            {/* Mascot + Category & Hint */}
            <div className="w-full flex items-center justify-center gap-3 [@media(min-height:520px)]:gap-5">
              <HeartBalloonMascot
                livesLeft={state.livesLeft}
                maxLives={state.settings.maxLives}
                solved={state.roundOutcome === 'solved'}
              />
              <div className="flex-1 min-w-0 space-y-1 [@media(min-height:520px)]:space-y-2 text-left">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/30 border border-rose-200/50 text-[10px] [@media(min-height:520px)]:text-xs font-black text-rose-100">
                  <Sparkles className="w-3 h-3" />
                  <span>{state.category}</span>
                </div>
                <div className="flex items-start gap-1.5 text-[11px] sm:text-xs [@media(min-height:520px)]:text-sm font-bold text-amber-100/95 leading-snug">
                  <Lightbulb className="w-3.5 h-3.5 [@media(min-height:520px)]:w-4 [@media(min-height:520px)]:h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{state.hint || 'Đoán cụm từ tiếng Việt bí mật!'}</span>
                </div>
              </div>
            </div>

            {/* Vietnamese Word Masked Slots */}
            <div className="w-full flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 [@media(min-height:520px)]:gap-x-5 [@media(min-height:520px)]:gap-y-3 px-1">
              {wordGroups.map((group, gIdx) => {
                const latestGuess = state.guessHistory[state.guessHistory.length - 1] ?? null;
                const guessKey = state.guessHistory.length;
                return (
                  <div key={gIdx} className="inline-flex items-center gap-1">
                    {group.map((slot, sIdx) => {
                      const isJustRevealed =
                        slot.revealed &&
                        Boolean(latestGuess?.correct) &&
                        (latestGuess?.kind === 'word' || slot.base === latestGuess?.value);
                      return (
                        <span
                          key={`${gIdx}-${sIdx}-${isJustRevealed ? guessKey : 'base'}`}
                          className={`w-6 h-8 sm:w-7 sm:h-9 [@media(min-height:520px)]:w-10 [@media(min-height:520px)]:h-12 rounded-lg border-2 flex items-center justify-center font-black text-sm sm:text-base [@media(min-height:520px)]:text-xl transition-all duration-200 ${
                            isJustRevealed
                              ? 'anim-tile-pop anim-cell-ripple bg-amber-50 border-amber-400 text-rose-950 shadow-lg ring-2 ring-amber-300/80'
                              : slot.revealed
                                ? 'bg-white/95 border-rose-300 text-rose-950 shadow-md scale-100'
                                : 'bg-slate-950/45 border-white/30 text-transparent'
                          }`}
                        >
                          {slot.revealed ? slot.char.toUpperCase() : '_'}
                        </span>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Full-Word Guess Form */}
          <form
            data-ui-slot="controls"
            data-ui-label="Ô Nhập Đáp Án"
            onSubmit={handleGuessWordSubmit}
            className="shrink-0 flex items-center gap-1.5"
          >
            <input
              value={wordGuessInput}
              onChange={(e) => setWordGuessInput(e.target.value)}
              disabled={!isMyTurn}
              aria-label="Nhập cụm từ tiếng Việt đoán trọn đáp án"
              placeholder={
                isMyTurn
                  ? 'Đoán trọn cụm từ (không cần gõ dấu)...'
                  : `Đang chờ ${activePlayer?.name ?? 'đối thủ'} đoán...`
              }
              className="flex-1 min-w-0 px-3 py-1.5 [@media(min-height:520px)]:py-2.5 rounded-xl bg-slate-950/55 border border-white/20 text-xs [@media(min-height:520px)]:text-sm font-semibold text-white placeholder:text-white/50 focus:outline-none focus:border-amber-300 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!isMyTurn || !wordGuessInput.trim()}
              aria-label="Chốt từ đoán đáp án"
              className="arcade-btn-3d px-3 py-1.5 [@media(min-height:520px)]:px-4 [@media(min-height:520px)]:py-2.5 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-amber-950 font-black text-xs [@media(min-height:520px)]:text-sm disabled:opacity-45 cursor-pointer shrink-0"
            >
              Chốt Từ!
            </button>
          </form>
        </div>

        {/* RIGHT COLUMN: Compact 26-Key A-Z Keyboard */}
        <div
          data-ui-slot="hand"
          data-ui-label="Bàn Phím Chữ Cái"
          className="w-[238px] sm:w-[290px] [@media(min-height:520px)]:w-[340px] shrink-0 h-full rounded-3xl bg-slate-950/90 border border-white/20 p-2 [@media(min-height:520px)]:p-3.5 flex flex-col justify-between gap-1.5 min-h-0 shadow-xl"
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] [@media(min-height:520px)]:text-xs font-black text-rose-100">
              {isMyTurn ? '✨ Chọn chữ cái' : `Lượt ${activePlayer?.name ?? ''}`}
            </span>
            <span className="text-[10px] font-bold text-rose-200/80">
              Sai: {state.wrongLetters.length}/{state.settings.maxLives}
            </span>
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-7 gap-1 [@media(min-height:520px)]:gap-1.5 content-center">
            {KEYBOARD_LETTERS.map((letter) => {
              const isHit = guessedSet.has(letter);
              const isMiss = wrongSet.has(letter);
              const disabled = !isMyTurn || isHit || isMiss;
              const latestGuess = state.guessHistory[state.guessHistory.length - 1] ?? null;
              const isJustClicked =
                latestGuess?.kind === 'letter' && latestGuess.value === letter;
              return (
                <button
                  key={`${letter}_${isJustClicked ? state.guessHistory.length : 'idle'}`}
                  type="button"
                  disabled={disabled}
                  aria-pressed={isHit || isMiss}
                  aria-label={`Đoán chữ cái ${letter}${isHit ? ' (đã mở đúng)' : isMiss ? ' (đã đoán sai)' : ''}`}
                  onClick={() => handleGuessLetter(letter)}
                  className={`h-8 sm:h-9 [@media(min-height:520px)]:h-11 rounded-xl font-black text-xs sm:text-sm [@media(min-height:520px)]:text-base border transition-all flex items-center justify-center ${
                    isJustClicked ? 'anim-tile-pop anim-cell-ripple ' : ''
                  }${
                    isHit
                      ? 'bg-emerald-500/80 border-emerald-200 text-white shadow-sm'
                      : isMiss
                        ? 'bg-rose-950/60 border-rose-500/30 text-rose-300/50 line-through'
                        : isMyTurn
                          ? 'bg-white/15 hover:bg-rose-400/40 border-white/25 hover:border-amber-200 text-white active:scale-90 cursor-pointer shadow-sm'
                          : 'bg-white/8 border-white/10 text-white/45 cursor-not-allowed'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>

          <div className="text-[10px] [@media(min-height:520px)]:text-[11px] text-center font-bold text-rose-100/85 bg-slate-950/35 rounded-xl px-2 py-1">
            ✨ Không cần dấu: <strong>A</strong> mở Á·À·Ă·Â, <strong>D</strong> mở Đ!
          </div>
        </div>
      </div>

      {/* Custom Word Setter Modal */}
      {state.phase === 'setting_word' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Đặt Từ Bí Mật Đuổi Chữ"
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-950/95 border border-rose-300/50 p-4 [@media(min-height:520px)]:p-6 shadow-2xl space-y-3">
            {isMySettingTurn ? (
              <form onSubmit={handleCustomWordSubmit} className="space-y-3">
                <h2 className="text-base [@media(min-height:520px)]:text-xl font-black text-rose-100">
                  ✍️ Đặt Từ Bí Mật (Vòng {state.roundNumber})
                </h2>
                <input
                  value={customWord}
                  onChange={(e) => setCustomWord(e.target.value)}
                  placeholder="Nhập cụm từ tiếng Việt (vd: Phở bò tái)..."
                  maxLength={48}
                  aria-label="Nhập cụm từ bí mật tiếng Việt"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950/70 border border-white/20 text-sm font-bold text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                />
                <input
                  value={customHint}
                  onChange={(e) => setCustomHint(e.target.value)}
                  placeholder="Gợi ý nhỏ cho đối phương (tùy chọn)..."
                  maxLength={100}
                  aria-label="Nhập gợi ý nhỏ tùy chọn"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950/70 border border-white/20 text-xs font-semibold text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                />
                <button
                  type="submit"
                  disabled={customWord.trim().length < 2}
                  aria-label="Khóa từ bí mật và bắt đầu đoán"
                  className="arcade-btn-3d w-full py-2.5 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-amber-950 font-black text-sm disabled:opacity-45 cursor-pointer"
                >
                  Khóa Từ & Bắt Đầu Đoán!
                </button>
              </form>
            ) : (
              <div className="text-center py-4 space-y-2">
                <div className="text-3xl">✍️</div>
                <h2 className="text-base font-black text-white">
                  Đang chờ {state.players.find((p) => p.id === state.setterPlayerId)?.name} đặt từ bí mật...
                </h2>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Round Over / Game Over Centered Modal */}
      {(state.phase === 'round_over' || state.phase === 'game_over') && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3"
          role="dialog"
          aria-modal="true"
          aria-label={state.phase === 'game_over' ? 'Kết thúc ván Đuổi Chữ' : `Kết quả vòng ${state.roundNumber}`}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-950/95 border border-rose-300/50 p-4 [@media(min-height:520px)]:p-6 text-center shadow-2xl space-y-2.5">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-rose-400/25 border border-rose-300/60 text-amber-200 mx-auto">
              <Trophy className="w-6 h-6" />
            </div>
            <h2 className="text-base [@media(min-height:520px)]:text-2xl font-black text-white">
              {state.phase === 'game_over'
                ? winner
                  ? `${winner.name} Vô Địch Đuổi Chữ! 🏆`
                  : 'Hòa Nhau Kịch Tính! 🤝'
                : state.roundOutcome === 'solved'
                  ? `${solver?.name ?? 'Bạn'} Giải Chính Xác! 🎉`
                  : 'Hết Mạng Rồi! 💔'}
            </h2>
            <div className="px-3 py-2 rounded-2xl bg-white/15 border border-amber-300/50">
              <div className="text-[10px] uppercase tracking-wider font-bold text-rose-200">
                Đáp án vòng {state.roundNumber}
              </div>
              <div className="text-lg [@media(min-height:520px)]:text-2xl font-black text-amber-200">
                {state.secretWord}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {state.players.map((p) => (
                <div key={p.id} className="rounded-xl bg-white/10 border border-white/15 p-2">
                  <div className="text-xs font-extrabold text-white truncate">{p.name}</div>
                  <div className="text-base font-black text-amber-200 tabular-nums">{p.score} đ</div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                aria-label={state.phase === 'round_over' ? 'Chuyển sang vòng Đuổi Chữ tiếp theo' : 'Chơi ván Đuổi Chữ mới'}
                onClick={() => void dispatchAction({ type: 'next_round', playerId: myPlayerId })}
                className="arcade-btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-amber-950 font-black text-xs sm:text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {state.phase === 'round_over' ? 'Vòng Tiếp Theo →' : 'Chơi Ván Mới'}
              </button>
              {state.phase === 'game_over' && isHost && onBackToLobby && (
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Luật Đuổi Chữ Tiếng Việt"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-950/95 border border-white/20 p-4 space-y-2.5 text-left shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-rose-200">🎋 Luật Đuổi Chữ Tiếng Việt</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng luật chơi Đuổi Chữ"
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs text-white/90 space-y-1.5 list-disc pl-4 leading-relaxed">
              <li>Đoán từng chữ cái A–Z không cần dấu: chọn <strong>A</strong> sẽ tự mở mọi chữ A, Á, À, Ă, Â...; chọn <strong>D</strong> mở cả D và Đ!</li>
              <li>Mở đúng chữ được <strong>+15đ/ký tự</strong>; đoán sai mất 1 trái tim bóng bay (tối đa 6 mạng).</li>
              <li>Bạn có thể nhập đoán trọn cụm từ (không cần dấu) để nhận thưởng lớn và chốt vòng ngay!</li>
              <li>Thi đua qua nhiều vòng — ai ghi tổng điểm cao nhất sẽ vô địch!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Chat Drawer */}
      {showChat && onSendChat && (
        <div
          role="dialog"
          aria-label="Bảng trò chuyện Đuổi Chữ"
          className="fixed right-2 top-11 bottom-2 w-64 sm:w-72 z-40 rounded-2xl bg-slate-950/95 border border-white/20 flex flex-col overflow-hidden shadow-2xl"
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
