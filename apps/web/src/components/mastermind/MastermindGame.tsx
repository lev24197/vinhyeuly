import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  MASTERMIND_CODE_LENGTH,
  MASTERMIND_COLORS,
  findBestMastermindGuess,
  type MastermindAction,
  type MastermindGuessRecord,
  type MastermindState,
} from '../../../../../packages/shared/src/games/mastermind/index';
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Home,
  Link2,
  Maximize2,
  MessageCircleHeart,
  Minimize2,
  RefreshCw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../../transport/types';
import { GameChromeV3 } from '../shared';
import { soundManager } from '../../utils/sound';
import { buildInviteUrl } from '../../utils/storage';

export interface MastermindGameProps {
  snapshot: RoomSnapshot;
  state: MastermindState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MastermindAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const GEM_BUTTON_STYLES: readonly string[] = [
  'bg-gradient-to-br from-rose-400 via-rose-500 to-rose-700 border-rose-200 text-white',
  'bg-gradient-to-br from-amber-300 via-amber-500 to-orange-700 border-amber-100 text-slate-950',
  'bg-gradient-to-br from-emerald-300 via-emerald-500 to-teal-700 border-emerald-100 text-slate-950',
  'bg-gradient-to-br from-sky-300 via-cyan-500 to-blue-700 border-sky-100 text-slate-950',
  'bg-gradient-to-br from-violet-400 via-purple-500 to-indigo-700 border-violet-200 text-white',
  'bg-gradient-to-br from-pink-300 via-fuchsia-400 to-pink-700 border-pink-100 text-slate-950',
];

function GemDisc({
  colorId,
  size = 'md',
}: {
  colorId: number;
  size?: 'sm' | 'md';
}) {
  const def = MASTERMIND_COLORS[colorId] ?? MASTERMIND_COLORS[0];
  const styleCls = GEM_BUTTON_STYLES[colorId % GEM_BUTTON_STYLES.length];
  return (
    <span
      title={def.label}
      className={`inline-flex items-center justify-center rounded-full border-2 font-black leading-none shadow-md select-none ${styleCls} ${
        size === 'sm'
          ? 'h-5 w-5 text-[10px]'
          : 'h-6 w-6 sm:h-7 sm:w-7 [@media(min-height:520px)]:h-8 [@media(min-height:520px)]:w-8 text-[11px] sm:text-xs'
      }`}
    >
      {def.symbol}
    </span>
  );
}

function CluePegGrid({ exact, misplaced }: { exact: number; misplaced: number }) {
  const pegs: Array<'exact' | 'misplaced' | 'empty'> = [];
  for (let i = 0; i < exact; i += 1) pegs.push('exact');
  for (let i = 0; i < misplaced; i += 1) pegs.push('misplaced');
  while (pegs.length < MASTERMIND_CODE_LENGTH) pegs.push('empty');

  return (
    <div
      className="grid grid-cols-2 grid-rows-2 gap-1 rounded-lg bg-black/50 border border-indigo-300/25 p-1 shrink-0"
      title={`Đúng màu & vị trí: ${exact} · Đúng màu sai chỗ: ${misplaced}`}
    >
      {pegs.map((kind, i) => (
        <span
          key={i}
          className={`h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full ${
            kind === 'exact'
              ? 'bg-zinc-950 ring-2 ring-emerald-300 shadow-[0_0_6px_rgba(52,211,153,0.9)]'
              : kind === 'misplaced'
                ? 'bg-white ring-1 ring-sky-200'
                : 'bg-white/12 border border-white/15'
          }`}
        />
      ))}
    </div>
  );
}

export function MastermindGame({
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
}: MastermindGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const activePlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const isTwoHumanLocal =
    mode === 'local' && state.players.every((p) => !p.isBot);

  // In local 2P hotseat, show active human's vault; in online/vs-Bot, always show myPlayer's vault
  const viewedPlayer = isTwoHumanLocal ? activePlayer : myPlayer;
  const rivalPlayer = useMemo(
    () =>
      state.players.find((p) => p.id !== viewedPlayer?.id) ??
      state.players[1] ??
      state.players[0],
    [state.players, viewedPlayer?.id]
  );

  const isMyInteractiveTurn = useMemo(() => {
    if (state.phase !== 'playing') return false;
    if (!activePlayer || activePlayer.isBot) return false;
    if (isTwoHumanLocal) return true;
    return activePlayer.id === myPlayer?.id;
  }, [state.phase, activePlayer, isTwoHumanLocal, myPlayer?.id]);

  // Draft code slots (4 slots, null = empty)
  const [draft, setDraft] = useState<Array<number | null>>([null, null, null, null]);
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [hintPulse, setHintPulse] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'emerald' | 'amber' | 'rose' } | null>(
    null
  );
  const [callout, setCallout] = useState<{ text: string; tone: 'emerald' | 'amber' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<ReactionEvent[]>([]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const viewedPlayerRef = useRef(viewedPlayer);
  viewedPlayerRef.current = viewedPlayer;

  // Reset draft cleanly on round change or local player switch
  const prevRoundRef = useRef(state.roundNumber);
  const prevViewedIdRef = useRef(viewedPlayer?.id);
  useEffect(() => {
    if (
      state.roundNumber !== prevRoundRef.current ||
      viewedPlayer?.id !== prevViewedIdRef.current
    ) {
      prevRoundRef.current = state.roundNumber;
      prevViewedIdRef.current = viewedPlayer?.id;
      setDraft([null, null, null, null]);
      setActiveSlot(0);
      setHintPulse(false);
    }
  }, [state.roundNumber, viewedPlayer?.id]);

  // SFX & Callout on vault crack / strong exact feedback
  const prevSeqRef = useRef(state.lastEventSeq);
  useEffect(() => {
    if (state.lastEventSeq !== prevSeqRef.current) {
      prevSeqRef.current = state.lastEventSeq;
      setHintPulse(false);
      if (state.lastFeedback?.exact === state.settings.codeLength) {
        soundManager.playBigHit();
        setCallout({ text: '🔓 PHÁ KÉT THÀNH CÔNG!', tone: 'emerald' });
      } else if (state.lastFeedback && state.lastFeedback.exact >= 2) {
        soundManager.playCorrect();
      } else if (state.lastFeedback) {
        soundManager.playStone();
      }
    }
  }, [state.lastEventSeq, state.lastFeedback, state.settings.codeLength]);

  // Victory confetti & SFX
  const prevPhaseRef = useRef(state.phase);
  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      if (state.winnerId === null || state.winnerId === myPlayer?.id || isTwoHumanLocal) {
        soundManager.playWin();
        confetti({ particleCount: 95, spread: 75, origin: { y: 0.56 } });
      } else {
        soundManager.playAlert();
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayer?.id, isTwoHumanLocal]);

  useEffect(() => {
    if (!callout) return;
    const t = window.setTimeout(() => setCallout(null), 1400);
    return () => window.clearTimeout(t);
  }, [callout]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!hintPulse) return;
    const t = window.setTimeout(() => setHintPulse(false), 3800);
    return () => window.clearTimeout(t);
  }, [hintPulse]);

  // Floating couple reactions
  const lastReactionIdRef = useRef<string | null>(null);
  useEffect(() => {
    const reactions = snapshot.recentReactions;
    if (!reactions || reactions.length === 0) return;
    const latest = reactions[reactions.length - 1];
    if (latest.id === lastReactionIdRef.current) return;
    lastReactionIdRef.current = latest.id;
    soundManager.playReaction();
    setFloatingReactions((prev) => [...prev.slice(-6), latest]);
    const timer = window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((item) => item.id !== latest.id));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [snapshot.recentReactions]);

  // Fullscreen
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handlePickColor = useCallback(
    (colorId: number) => {
      if (!isMyInteractiveTurn || busy) return;
      soundManager.playStone();
      setHintPulse(false);
      setDraft((prev) => {
        const next = [...prev];
        const targetIdx =
          activeSlot >= 0 && activeSlot < MASTERMIND_CODE_LENGTH
            ? activeSlot
            : prev.findIndex((c) => c === null);
        const slot = targetIdx >= 0 ? targetIdx : MASTERMIND_CODE_LENGTH - 1;
        next[slot] = colorId;
        const nextEmpty = next.findIndex((c, idx) => idx > slot && c === null);
        const anyEmpty = next.findIndex((c) => c === null);
        if (nextEmpty >= 0) setActiveSlot(nextEmpty);
        else if (anyEmpty >= 0) setActiveSlot(anyEmpty);
        else setActiveSlot(Math.min(MASTERMIND_CODE_LENGTH - 1, slot + 1));
        return next;
      });
    },
    [activeSlot, busy, isMyInteractiveTurn]
  );

  const handleBackspace = useCallback(() => {
    if (!isMyInteractiveTurn || busy) return;
    setHintPulse(false);
    setDraft((prev) => {
      const next = [...prev];
      if (next[activeSlot] !== null) {
        next[activeSlot] = null;
        return next;
      }
      for (let i = MASTERMIND_CODE_LENGTH - 1; i >= 0; i -= 1) {
        if (next[i] !== null) {
          next[i] = null;
          setActiveSlot(i);
          return next;
        }
      }
      return next;
    });
  }, [activeSlot, busy, isMyInteractiveTurn]);

  const handleSlotClick = useCallback(
    (slotIdx: number) => {
      if (!isMyInteractiveTurn || busy) return;
      setHintPulse(false);
      setDraft((prev) => {
        if (prev[slotIdx] !== null) {
          const next = [...prev];
          next[slotIdx] = null;
          return next;
        }
        return prev;
      });
      setActiveSlot(slotIdx);
    },
    [busy, isMyInteractiveTurn]
  );

  const isDraftComplete = draft.every((c) => c !== null);

  const handleSubmitDraft = useCallback(async () => {
    const cur = stateRef.current;
    const actor = cur.players[cur.currentPlayerIndex];
    if (cur.phase !== 'playing' || !actor || actor.isBot || busy) return;
    if (!isTwoHumanLocal && actor.id !== myPlayer?.id) return;
    if (draft.some((c) => c === null)) {
      soundManager.playAlert();
      setToast({ text: '⚠️ Chọn đủ 4 viên ngọc trước khi thử mã!', tone: 'amber' });
      return;
    }

    const code = draft as number[];
    setBusy(true);
    try {
      const res = await onActionRef.current({
        type: 'SUBMIT_CODE',
        playerId: actor.id,
        code,
      });
      if (res.ok) {
        setDraft([null, null, null, null]);
        setActiveSlot(0);
        setHintPulse(false);
      } else if (res.error) {
        soundManager.playAlert();
        setToast({ text: `⚠️ ${res.error}`, tone: 'rose' });
      }
    } finally {
      setBusy(false);
    }
  }, [busy, draft, isTwoHumanLocal, myPlayer?.id]);

  // Strictly on-demand 💡 Gợi ý button (zero render-time AI!)
  const handleRequestHint = useCallback(() => {
    const cur = stateRef.current;
    const vp = viewedPlayerRef.current;
    if (cur.phase !== 'playing' || !vp || !isMyInteractiveTurn) return;

    const hint = findBestMastermindGuess(vp.guesses, cur.settings.colorCount);
    soundManager.playBigHit();
    setDraft([...hint.code]);
    setActiveSlot(MASTERMIND_CODE_LENGTH - 1);
    setHintPulse(true);
    setToast({
      text: `💡 ${hint.reason}`,
      tone: 'emerald',
    });
  }, [isMyInteractiveTurn]);

  // Keyboard 1..6 pick color, Backspace erase, Enter submit
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (!isMyInteractiveTurn || stateRef.current.phase !== 'playing') return;

      if (e.key >= '1' && e.key <= '6') {
        e.preventDefault();
        handlePickColor(Number(e.key) - 1);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter' && draft.every((c) => c !== null)) {
        e.preventDefault();
        void handleSubmitDraft();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [draft, handleBackspace, handlePickColor, handleSubmitDraft, isMyInteractiveTurn]);

  const handleCopyInvite = useCallback(() => {
    const url = buildInviteUrl(snapshot.roomCode, mode, customServerUrl);
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  }, [snapshot.roomCode, mode, customServerUrl]);

  const handleSendChatSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const text = chatInput.trim();
      if (!text) return;
      setChatInput('');
      await onSendChat(text);
    },
    [chatInput, onSendChat]
  );

  const viewedGuesses: readonly MastermindGuessRecord[] = viewedPlayer?.guesses ?? [];
  const currentAttemptIdx = viewedGuesses.length;
  const maxAttempts = state.settings.maxAttempts;
  const viewedAvatar = getAvatarById(viewedPlayer?.avatarId ?? 'peach');
  const rivalAvatar = getAvatarById(rivalPlayer?.avatarId ?? 'bunny');
  const winnerPlayer = state.players.find((p) => p.id === state.winnerId);

  const myProgressPct = Math.round(
    ((viewedPlayer?.cracked ? maxAttempts : viewedPlayer?.bestExact ?? 0) /
      (viewedPlayer?.cracked ? maxAttempts : MASTERMIND_CODE_LENGTH)) *
      100
  );
  const rivalProgressPct = Math.round(
    ((rivalPlayer?.cracked ? maxAttempts : rivalPlayer?.bestExact ?? 0) /
      (rivalPlayer?.cracked ? maxAttempts : MASTERMIND_CODE_LENGTH)) *
      100
  );

  // Build 8 rows laid out as left column (0..3) and right column (4..7) in 2x4 grid order
  const rowIndices = useMemo(() => [0, 4, 1, 5, 2, 6, 3, 7] as const, []);

  return (
    <GameChromeV3
      preset="neon_arena"
      celebrate={
        state.phase === 'game_over' &&
        (state.winnerId === null || state.winnerId === myPlayer?.id || isTwoHumanLocal)
      }
      leftSlot={
        <>
          <button
            type="button"
            onClick={() => void onBackToLobby()}
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 active:scale-95 transition cursor-pointer"
            title="Về sảnh phòng"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sảnh</span>
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/85 hover:bg-white/20 active:scale-95 transition cursor-pointer"
            title="Trang chủ"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </>
      }
      centerSlot={
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm">🔐</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-cyan-100 truncate">
            Giải Mã Két Sắt Màu
          </span>
          <span className="rounded-full bg-indigo-500/35 border border-cyan-300/45 px-1.5 py-0.5 text-[10px] font-bold text-cyan-100 shrink-0 tabular-nums">
            Ván {state.roundNumber} · Lượt {Math.min(maxAttempts, viewedGuesses.length + 1)}/{maxAttempts}
          </span>
          {mode !== 'local' && (
            <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/85 shrink-0">
              #{snapshot.roomCode}
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connectionStatus === 'connected' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
            </span>
          )}
        </div>
      }
      rightSlot={
        <>
          {mode !== 'local' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 transition cursor-pointer"
              title="Sao chép link mời"
            >
              {copiedInvite ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title="Luật chơi"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title="Toàn màn hình"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center justify-center rounded-lg bg-white/10 p-1 text-white/90 hover:bg-white/20 transition cursor-pointer"
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-rose-300" />
            )}
          </button>
        </>
      }
    >
      <div className="relative z-10 flex-1 min-h-0 flex flex-row gap-1.5 sm:gap-2.5 p-1.5 sm:p-2 overflow-hidden">
        {/* LEFT / CENTER: Neon Vault 8-Row Guess Board + Interactive 4-Slot Builder */}
        <section
          data-ui-slot="board"
          data-ui-label="Két Sắt Giải Mã 8 Lượt"
          className="relative flex-1 min-w-0 h-full flex flex-col gap-1.5 rounded-2xl bg-[#0D1229]/94 border border-cyan-400/30 p-1.5 sm:p-2.5 overflow-hidden"
        >
          {/* Floating Callout / Hint Toast */}
          {callout && (
            <div className="pointer-events-none absolute top-2 inset-x-0 z-20 flex justify-center px-2">
              <div className="rounded-full bg-emerald-950/95 border-2 border-emerald-300 px-3.5 py-1 text-xs font-black text-emerald-100 shadow-xl">
                {callout.text}
              </div>
            </div>
          )}
          {!callout && toast && (
            <div className="pointer-events-none absolute top-2 inset-x-0 z-20 flex justify-center px-2">
              <div
                className={`rounded-full border px-3 py-1 text-[11px] font-black shadow-lg ${
                  toast.tone === 'rose'
                    ? 'bg-rose-950/95 border-rose-300/85 text-rose-100'
                    : toast.tone === 'amber'
                      ? 'bg-amber-950/95 border-amber-300/85 text-amber-100'
                      : 'bg-emerald-950/95 border-emerald-300/85 text-emerald-100'
                }`}
              >
                {toast.text}
              </div>
            </div>
          )}

          {/* Top Secret Vault Lock Strip */}
          <div className="shrink-0 flex items-center justify-between gap-2 rounded-xl bg-[#141C3D] border border-indigo-300/30 px-2.5 py-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-black text-cyan-200 whitespace-nowrap">
                {state.phase === 'game_over' || viewedPlayer?.cracked ? '🔓 Mật mã:' : '🔐 Két bí mật:'}
              </span>
              <div className="flex items-center gap-1">
                {(viewedPlayer?.secretCode ?? [0, 1, 2, 3]).map((cId, idx) =>
                  state.phase === 'game_over' || viewedPlayer?.cracked ? (
                    <GemDisc key={idx} colorId={cId} size="sm" />
                  ) : (
                    <span
                      key={idx}
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-950 border border-cyan-300/45 text-[10px] font-black text-cyan-300"
                    >
                      ?
                    </span>
                  )
                )}
              </div>
            </div>
            <span className="text-[10px] font-bold text-indigo-200/90 whitespace-nowrap truncate">
              {viewedPlayer?.cracked
                ? `✨ Phá két lượt ${viewedPlayer.crackedAtAttempt}!`
                : isMyInteractiveTurn
                  ? `🎯 Lượt ${viewedPlayer?.name}`
                  : `⏳ ${activePlayer?.name} đang giải...`}
            </span>
          </div>

          {/* 8-Row Vault Matrix (2 columns x 4 rows -> ALL 8 rows fit 100% with ZERO scroll!) */}
          <div
            className="flex-1 min-h-0 grid grid-cols-2 grid-rows-4 gap-1 sm:gap-1.5"
            role="grid"
            aria-label="Bảng 8 lượt đoán mật mã"
          >
            {rowIndices.map((rowIdx) => {
              const rec = viewedGuesses[rowIdx];
              const isCurrent =
                state.phase === 'playing' &&
                !viewedPlayer?.cracked &&
                rowIdx === currentAttemptIdx;

              return (
                <div
                  key={rowIdx}
                  className={`flex items-center justify-between gap-1 rounded-xl border px-1.5 sm:px-2 py-1 min-w-0 transition-colors ${
                    rec?.exact === MASTERMIND_CODE_LENGTH
                      ? 'bg-emerald-500/20 border-emerald-300/80'
                      : isCurrent
                        ? 'bg-cyan-500/14 border-cyan-300/75 ring-1 ring-cyan-300/40'
                        : rec
                          ? 'bg-[#161F45] border-indigo-300/30'
                          : 'bg-[#101633]/80 border-white/10'
                  }`}
                >
                  <span
                    className={`w-4 text-[10px] font-black tabular-nums shrink-0 ${
                      isCurrent ? 'text-cyan-300' : 'text-indigo-300/75'
                    }`}
                  >
                    #{rowIdx + 1}
                  </span>

                  <div className="flex items-center gap-1 sm:gap-1.5 justify-center flex-1 min-w-0">
                    {Array.from({ length: MASTERMIND_CODE_LENGTH }, (_, slot) =>
                      rec ? (
                        <GemDisc key={slot} colorId={rec.code[slot]} />
                      ) : (
                        <span
                          key={slot}
                          className={`h-6 w-6 sm:h-7 sm:w-7 [@media(min-height:520px)]:h-8 [@media(min-height:520px)]:w-8 rounded-full border border-dashed ${
                            isCurrent
                              ? 'border-cyan-300/55 bg-cyan-950/40'
                              : 'border-white/15 bg-black/25'
                          }`}
                        />
                      )
                    )}
                  </div>

                  <CluePegGrid exact={rec?.exact ?? 0} misplaced={rec?.misplaced ?? 0} />
                </div>
              );
            })}
          </div>

          {/* Bottom Interactive 4-Slot Draft Builder + 💡 Gợi ý + 🔐 Thử Mã */}
          <div className="shrink-0 flex items-center justify-between gap-1 min-[740px]:gap-1.5 rounded-xl bg-[#151E42] border border-cyan-300/40 px-1.5 min-[740px]:px-2 py-1.5">
            <div className="flex items-center gap-1 min-[740px]:gap-1.5">
              {draft.map((cId, slotIdx) => {
                const isSelectedSlot = activeSlot === slotIdx && isMyInteractiveTurn;
                const def = cId !== null ? MASTERMIND_COLORS[cId] : null;
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    disabled={!isMyInteractiveTurn || busy}
                    onClick={() => handleSlotClick(slotIdx)}
                    aria-label={`Ô mã ${slotIdx + 1}: ${def ? def.label : 'trống'}`}
                    className={`h-7 w-7 min-[740px]:h-9 min-[740px]:w-9 rounded-full border-2 flex items-center justify-center text-[11px] min-[740px]:text-sm font-black transition cursor-pointer shrink-0 ${
                      cId !== null
                        ? `${GEM_BUTTON_STYLES[cId % GEM_BUTTON_STYLES.length]} ${
                            hintPulse
                              ? 'ring-2 ring-emerald-300 animate-pulse shadow-[0_0_16px_rgba(52,211,153,0.85)]'
                              : isSelectedSlot
                                ? 'ring-2 ring-white scale-105'
                                : ''
                          }`
                        : isSelectedSlot
                          ? 'bg-cyan-500/25 border-cyan-200 ring-2 ring-cyan-300/75 text-cyan-100'
                          : 'bg-slate-950/75 border-indigo-300/35 text-indigo-300/60 hover:border-cyan-300/60'
                    }`}
                  >
                    {def ? def.symbol : slotIdx + 1}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={!isMyInteractiveTurn || busy}
                onClick={handleBackspace}
                className="h-7 min-[740px]:h-8 px-1.5 min-[740px]:px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] min-[740px]:text-xs font-black text-indigo-100 transition active:scale-95 disabled:opacity-40 cursor-pointer shrink-0"
                title="Xóa ô vừa nhập (Backspace)"
              >
                ⌫
              </button>
            </div>

            <div className="flex items-center gap-1 min-[740px]:gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!isMyInteractiveTurn || busy}
                onClick={handleRequestHint}
                className="h-7 min-[740px]:h-8 px-1.5 min-[740px]:px-2.5 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/75 text-emerald-50 text-[10px] min-[740px]:text-xs font-black inline-flex items-center justify-center transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap shadow"
                title="Chạy bộ lọc 1.296 mã điền sẵn nước gợi ý tối ưu"
              >
                💡 Gợi ý
              </button>
              <button
                type="button"
                disabled={!isMyInteractiveTurn || !isDraftComplete || busy}
                onClick={() => void handleSubmitDraft()}
                className="h-7 min-[740px]:h-8 px-2 min-[740px]:px-3.5 rounded-xl bg-gradient-to-r from-cyan-300 to-fuchsia-300 hover:brightness-110 text-slate-950 text-[10px] min-[740px]:text-xs font-black inline-flex items-center justify-center transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap shadow"
              >
                🔐 Thử Mã
              </button>
            </div>
          </div>

          {/* Floating couple reactions */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/92 border border-cyan-300/50 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Game Over Overlay */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/84 p-3">
              <div className="w-full max-w-sm rounded-2xl bg-[#141D40] border-2 border-cyan-300/60 p-4 text-center shadow-2xl">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/60 text-amber-200 mx-auto mb-1">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  {winnerPlayer
                    ? `🏆 ${winnerPlayer.name} Chiến Thắng!`
                    : '🤝 Hòa Cân Tài Cân Sức!'}
                </h2>
                <p className="mt-1 text-xs text-cyan-100/90 font-semibold">
                  {state.winReason ?? state.statusText}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {state.players.map((p) => (
                    <div
                      key={p.id}
                      className={`rounded-xl px-2 py-2 border ${
                        p.id === state.winnerId
                          ? 'bg-amber-400/20 border-amber-300/80'
                          : 'bg-black/35 border-white/15'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold text-white truncate">{p.name}</div>
                      <div className="text-sm font-black text-amber-200 tabular-nums">
                        {p.cracked ? `🔓 Lượt ${p.crackedAtAttempt}` : `⚫ Tối đa ${p.bestExact}/4`}
                      </div>
                      <div className="mt-1 flex items-center justify-center gap-0.5">
                        {p.secretCode.map((cId, i) => (
                          <GemDisc key={i} colorId={cId} size="sm" />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3.5 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-300 to-emerald-300 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Phá Két Mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT CONTROLS: Rival Progress, 6 Colorblind-Friendly Gems, Legend, Quick Footer */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bảng Ngọc & Tiến Độ Két"
          className="w-[228px] min-[740px]:w-[272px] lg:w-[304px] shrink-0 h-full flex flex-col gap-1 [@media(min-height:520px)]:gap-1.5 pb-0 [@media(min-height:520px)]:pb-11 min-h-0 overflow-hidden"
        >
          {/* Dual Vault Progress Race Card */}
          <div className="rounded-xl bg-[#111734]/95 border border-cyan-400/35 px-2 py-1 [@media(min-height:520px)]:py-1.5 space-y-0.5 [@media(min-height:520px)]:space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="font-extrabold text-cyan-100 truncate">
                {viewedAvatar.emoji} {viewedPlayer?.name ?? 'Bạn'}
              </span>
              <span className="font-black text-amber-300 tabular-nums shrink-0 text-[10px]">
                {viewedPlayer?.guesses.length ?? 0}/{maxAttempts} · ⚫{viewedPlayer?.bestExact ?? 0} ·{' '}
                {viewedPlayer?.score ?? 0}đ
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-black/45 overflow-hidden">
              <div
                style={{ width: `${myProgressPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-200"
              />
            </div>

            {rivalPlayer && rivalPlayer.id !== viewedPlayer?.id && (
              <>
                <div className="pt-0.5 border-t border-white/10 flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-bold text-fuchsia-200 truncate">
                    {rivalPlayer.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer.name}
                  </span>
                  <span className="font-black text-fuchsia-200 tabular-nums shrink-0">
                    {rivalPlayer.guesses.length}/{maxAttempts} · ⚫{rivalPlayer.bestExact} ·{' '}
                    {rivalPlayer.score}đ
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-black/45 overflow-hidden">
                  <div
                    style={{ width: `${rivalProgressPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-pink-400 transition-all duration-300"
                  />
                </div>
              </>
            )}
          </div>

          {/* 6 Colorblind-Friendly Gem Palette (distinct colors + geometric symbols + 1..6 keys) */}
          <div className="grid grid-cols-3 gap-1 [@media(min-height:520px)]:gap-1.5 shrink-0">
            {MASTERMIND_COLORS.map((gem, idx) => (
              <button
                key={gem.key}
                type="button"
                disabled={!isMyInteractiveTurn || busy}
                onClick={() => handlePickColor(gem.id)}
                aria-label={`Chọn ngọc ${gem.label} (phím ${idx + 1})`}
                className={`relative h-8 [@media(min-height:520px)]:h-10 rounded-xl border-2 flex items-center justify-center gap-1 px-1 font-black text-[11px] [@media(min-height:520px)]:text-xs transition active:scale-95 disabled:opacity-45 cursor-pointer shadow ${GEM_BUTTON_STYLES[gem.id]}`}
              >
                <span className="text-xs sm:text-sm leading-none">{gem.symbol}</span>
                <span className="whitespace-nowrap">{gem.shortLabel}</span>
                <span className="absolute top-0.5 right-1 text-[8px] font-bold opacity-75">
                  {idx + 1}
                </span>
              </button>
            ))}
          </div>

          {/* Compact Clue Key Strip */}
          <div className="rounded-xl bg-[#111734]/95 border border-indigo-300/25 px-2 py-1 flex items-center justify-between gap-1 text-[9.5px] font-bold text-indigo-100/90 shrink-0">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span className="inline-block h-2 w-2 rounded-full bg-zinc-950 ring-2 ring-emerald-300" />
              Đúng vị trí
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span className="inline-block h-2 w-2 rounded-full bg-white" />
              Đúng màu sai chỗ
            </span>
          </div>

          {/* Status & Quick Footer */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#111734]/95 border border-indigo-300/25 px-2 py-1 [@media(min-height:520px)]:py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[16px] text-[10.5px] font-semibold text-indigo-100/90 leading-snug truncate"
              title={state.statusText}
            >
              {state.statusText}
            </p>

            <div className="mt-1 flex items-center gap-1 shrink-0">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void onSendReaction(emoji)}
                  className="flex-1 min-w-[26px] h-6 rounded-lg bg-white/10 text-xs flex items-center justify-center hover:bg-white/20 active:scale-90 transition cursor-pointer"
                  title={`Gửi ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="mt-1 flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="flex-1 h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[10.5px] font-bold text-indigo-100 hover:bg-white/20 transition cursor-pointer"
              >
                <MessageCircleHeart className="h-3 w-3 text-rose-300" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-500/30 border border-indigo-300/40 px-2.5 text-[10.5px] font-bold text-indigo-100 hover:bg-indigo-500/40 transition cursor-pointer"
                title="Ván mới"
              >
                <RefreshCw className="h-3 w-3" />
                Mới
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Chat Drawer */}
      {showChat && (
        <div className="fixed inset-0 z-40 flex items-center justify-end bg-slate-950/65 p-2">
          <div className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#111734] border border-cyan-300/40 p-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-indigo-300/20">
              <span className="text-xs font-extrabold text-cyan-100">💬 Chat Hai Đứa</span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-2 space-y-1.5 text-xs">
              {snapshot.chat.length === 0 ? (
                <div className="text-center text-indigo-200/65 py-6">
                  Ai phá được mật mã két sắt trước nào! 🔐
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/35 px-2 py-1">
                    <span className="font-bold text-cyan-300">{msg.senderName}: </span>
                    <span className="text-indigo-50">{msg.text}</span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendChatSubmit} className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn gì đó..."
                className="flex-1 rounded-lg bg-black/40 border border-indigo-300/30 px-2.5 py-1.5 text-xs text-white placeholder:text-indigo-200/50 focus:outline-none focus:border-cyan-300"
              />
              <button
                type="submit"
                className="rounded-lg bg-cyan-300 px-2.5 text-slate-950 font-bold hover:brightness-110 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#111734] border border-cyan-300/45 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-indigo-300/20">
              <h3 className="text-sm font-black text-cyan-100">
                🔐 Luật Chơi Giải Mã Két Sắt Màu
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-indigo-100/90 leading-relaxed">
              <li>
                • Mỗi người có <strong>8 lượt</strong> để giải <strong>mật mã 4 viên ngọc</strong>{' '}
                (6 màu có thể lặp lại; mỗi màu có biểu tượng hình học riêng dễ nhìn).
              </li>
              <li>
                • Sau mỗi lần bấm <strong>🔐 Thử Mã</strong>, bảng chốt báo manh mối:
                <strong> chấm Đen viền ngọc</strong> = đúng cả màu &amp; đúng vị trí;{' '}
                <strong>chấm Trắng</strong> = đúng màu nhưng sai vị trí.
              </li>
              <li>
                • Ai phá được két với <strong>ít lượt hơn</strong> sẽ thắng! Nếu người đi trước phá
                két trước, đối thủ luôn có 1 lượt gỡ hòa công bằng.
              </li>
              <li>
                • Bấm <strong>💡 Gợi ý</strong> để chạy thuật toán lọc 1.296 mã điền sẵn nước tối
                ưu nhất, hoặc dùng phím <strong>1–6 / Backspace / Enter</strong>!
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-cyan-300 to-fuchsia-300 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Phá két ngay! 🔐
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
