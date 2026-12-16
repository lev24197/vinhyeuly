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
  findBestDominoMove,
  getLegalDominoMoves,
  getMatchingEndsForTile,
  sumDominoHandPips,
  type DominoAction,
  type DominoChainEnd,
  type DominoState,
  type DominoTile,
} from '../../../../../packages/shared/src/games/domino/index';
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

export interface DominoGameProps {
  snapshot: RoomSnapshot;
  state: DominoState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: DominoAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

const PIP_POSITIONS: Readonly<Record<number, readonly number[]>> = {
  0: [],
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const PIP_COLOR_CLASSES: Readonly<Record<number, string>> = {
  0: 'bg-transparent',
  1: 'bg-rose-600',
  2: 'bg-emerald-600',
  3: 'bg-amber-600',
  4: 'bg-blue-600',
  5: 'bg-violet-600',
  6: 'bg-zinc-900',
};

function DominoHalfFace({ value, compact = false }: { value: number; compact?: boolean }) {
  const active = PIP_POSITIONS[value] ?? [];
  const dotColor = PIP_COLOR_CLASSES[value] ?? 'bg-zinc-900';

  return (
    <div
      className={`grid grid-cols-3 grid-rows-3 place-items-center ${
        compact ? 'w-[22px] h-[22px] p-[2px]' : 'w-[28px] h-[28px] sm:w-[32px] sm:h-[32px] p-[3px]'
      }`}
    >
      {Array.from({ length: 9 }, (_, cell) => (
        <span
          key={cell}
          className={`rounded-full ${
            compact ? 'h-[4px] w-[4px]' : 'h-[5px] w-[5px] sm:h-[6px] sm:w-[6px]'
          } ${active.includes(cell) ? dotColor : 'bg-transparent'}`}
        />
      ))}
    </div>
  );
}

function ChainDominoTile({
  left,
  right,
  isDouble,
  isLatest,
}: {
  left: number;
  right: number;
  isDouble: boolean;
  isLatest: boolean;
}) {
  return (
    <div
      aria-label={`Quân Domino ${left}-${right}`}
      className={`inline-flex items-center justify-center rounded-md border bg-gradient-to-b from-[#FFFDF5] via-[#FAF1DB] to-[#EAE0BE] shadow-md select-none transition-transform ${
        isDouble ? 'flex-col' : 'flex-row'
      } ${
        isLatest
          ? 'border-amber-300 ring-2 ring-amber-300 scale-105 z-10'
          : 'border-[#C9B689]'
      }`}
    >
      <DominoHalfFace value={left} compact />
      <div
        className={
          isDouble
            ? 'h-[1.5px] w-[18px] bg-amber-700/70 rounded-full'
            : 'w-[1.5px] h-[18px] bg-amber-700/70 rounded-full'
        }
      />
      <DominoHalfFace value={right} compact />
    </div>
  );
}

export function DominoGame({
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
}: DominoGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const activePlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const isTwoHumanLocal =
    mode === 'local' && state.players.every((p) => !p.isBot);

  // In 2-human local mode, show active human's hand; in online/vs-Bot, always show myPlayer's hand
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

  const legalMoves = useMemo(
    () =>
      viewedPlayer
        ? getLegalDominoMoves(viewedPlayer.hand, state.leftEnd, state.rightEnd)
        : [],
    [viewedPlayer, state.leftEnd, state.rightEnd]
  );

  const playableTileIds = useMemo(
    () => new Set(legalMoves.map((m) => m.tile.id)),
    [legalMoves]
  );

  const mustDrawOrPass = isMyInteractiveTurn && legalMoves.length === 0;

  // Transient UI states (zero render-time AI)
  const [pendingDualTile, setPendingDualTile] = useState<DominoTile | null>(null);
  const [hintTileId, setHintTileId] = useState<string | null>(null);
  const [hintActionPulse, setHintActionPulse] = useState<'draw' | 'pass' | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'emerald' | 'amber' | 'rose' } | null>(
    null
  );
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

  // React to moves / draws / passes cleanly
  const prevSeqRef = useRef(state.lastEventSeq);
  useEffect(() => {
    if (state.lastEventSeq !== prevSeqRef.current) {
      prevSeqRef.current = state.lastEventSeq;
      setPendingDualTile(null);
      setHintTileId(null);
      setHintActionPulse(null);
      setToast(null);

      if (state.lastActionKind === 'play') {
        soundManager.playStone();
      } else if (state.lastActionKind === 'draw') {
        soundManager.playCorrect();
      } else if (state.lastActionKind === 'pass') {
        soundManager.playAlert();
      }
    }
  }, [state.lastEventSeq, state.lastActionKind]);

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
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!hintTileId && !hintActionPulse) return;
    const t = window.setTimeout(() => {
      setHintTileId(null);
      setHintActionPulse(null);
    }, 4200);
    return () => window.clearTimeout(t);
  }, [hintTileId, hintActionPulse]);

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

  const dispatchPlay = useCallback(
    async (tileId: string, side: DominoChainEnd) => {
      const cur = stateRef.current;
      const actor = cur.players[cur.currentPlayerIndex];
      if (cur.phase !== 'playing' || !actor || actor.isBot || busy) return;
      if (!isTwoHumanLocal && actor.id !== myPlayer?.id) return;

      setPendingDualTile(null);
      setHintTileId(null);
      setHintActionPulse(null);
      setBusy(true);
      try {
        const res = await onActionRef.current({
          type: 'PLAY_TILE',
          playerId: actor.id,
          tileId,
          side,
        });
        if (!res.ok && res.error) {
          soundManager.playAlert();
          setToast({ text: `⚠️ ${res.error}`, tone: 'rose' });
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, isTwoHumanLocal, myPlayer?.id]
  );

  const handleHandTileClick = useCallback(
    (tile: DominoTile) => {
      const cur = stateRef.current;
      if (cur.phase !== 'playing' || !isMyInteractiveTurn || busy) return;

      const ends = getMatchingEndsForTile(tile, cur.leftEnd, cur.rightEnd);
      if (ends.length === 0) {
        soundManager.playAlert();
        setToast({
          text: `⚠️ Quân [${tile.a}|${tile.b}] không khớp đầu ${cur.leftEnd} hay ${cur.rightEnd}!`,
          tone: 'rose',
        });
        return;
      }

      // Auto-play on 1 tap if board is empty, only 1 end matches, or both ends have same pip number!
      if (ends.length === 1 || cur.leftEnd === cur.rightEnd) {
        void dispatchPlay(tile.id, ends[0]);
        return;
      }

      // Matches BOTH distinct open ends -> toggle dual-end chooser
      soundManager.playStone();
      setPendingDualTile((prev) => (prev?.id === tile.id ? null : tile));
    },
    [busy, dispatchPlay, isMyInteractiveTurn]
  );

  const handleDrawOrPass = useCallback(async () => {
    const cur = stateRef.current;
    const actor = cur.players[cur.currentPlayerIndex];
    if (cur.phase !== 'playing' || !actor || actor.isBot || busy) return;
    if (!isTwoHumanLocal && actor.id !== myPlayer?.id) return;

    setPendingDualTile(null);
    setHintTileId(null);
    setHintActionPulse(null);
    setBusy(true);
    try {
      const actionType = cur.boneyard.length > 0 ? 'DRAW_TILE' : 'PASS_TURN';
      const res = await onActionRef.current({
        type: actionType,
        playerId: actor.id,
      });
      if (!res.ok && res.error) {
        soundManager.playAlert();
        setToast({ text: `⚠️ ${res.error}`, tone: 'rose' });
      }
    } finally {
      setBusy(false);
    }
  }, [busy, isTwoHumanLocal, myPlayer?.id]);

  // Strictly on-demand 💡 Gợi ý button (zero render-time AI)
  const handleRequestHint = useCallback(() => {
    const cur = stateRef.current;
    if (cur.phase !== 'playing' || !isMyInteractiveTurn) return;

    const suggestion = findBestDominoMove(cur);
    soundManager.playBigHit();
    if (suggestion.type === 'PLAY_TILE') {
      setHintActionPulse(null);
      setHintTileId(suggestion.tileId);
      setToast({ text: `💡 Gợi ý: ${suggestion.reason}`, tone: 'emerald' });
    } else if (suggestion.type === 'DRAW_TILE') {
      setHintTileId(null);
      setHintActionPulse('draw');
      setToast({ text: `💡 ${suggestion.reason}`, tone: 'emerald' });
    } else {
      setHintTileId(null);
      setHintActionPulse('pass');
      setToast({ text: `💡 ${suggestion.reason}`, tone: 'emerald' });
    }
  }, [isMyInteractiveTurn]);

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

  const viewedAvatar = getAvatarById(viewedPlayer?.avatarId ?? 'peach');
  const rivalAvatar = getAvatarById(rivalPlayer?.avatarId ?? 'bunny');
  const winnerPlayer = state.players.find((p) => p.id === state.winnerId);
  const myPips = sumDominoHandPips(viewedPlayer?.hand ?? []);
  const rivalPips = sumDominoHandPips(rivalPlayer?.hand ?? []);

  return (
    <GameChromeV3
      preset="casino_emerald"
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
          <span className="text-sm">🔳</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-amber-100 truncate">
            Domino Xếp Khớp Đôi
          </span>
          <span className="rounded-full bg-emerald-500/35 border border-amber-300/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 shrink-0 tabular-nums">
            Ván {state.roundNumber} · Kho {state.boneyard.length}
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
        {/* LEFT / CENTER: Emerald-Felt Domino Tabletop + Bone-Ivory Hand */}
        <section
          data-ui-slot="board"
          data-ui-label="Bàn Domino Thảm Ngọc"
          className="relative flex-1 min-w-0 h-full flex flex-col gap-1.5 rounded-2xl bg-[#073B2E]/94 border border-amber-300/35 p-1.5 sm:p-2.5 overflow-hidden"
        >
          {/* Floating Hint / Feedback Toast */}
          {toast && (
            <div className="pointer-events-none absolute top-2 inset-x-0 z-30 flex justify-center px-2">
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

          {/* Top Opponent Tile Backs & Open Ends Strip */}
          <div className="shrink-0 flex items-center justify-between gap-2 rounded-xl bg-black/30 border border-emerald-300/20 px-2 py-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[10.5px] font-extrabold text-emerald-100 whitespace-nowrap truncate max-w-[120px]">
                {rivalPlayer?.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer?.name}:
              </span>
              <div className="flex items-center gap-0.5" aria-label={`Đối thủ còn ${rivalPlayer?.hand.length ?? 0} quân`}>
                {Array.from(
                  { length: Math.min(10, rivalPlayer?.hand.length ?? 0) },
                  (_, i) => (
                    <span
                      key={i}
                      className="inline-block h-4 w-2.5 rounded-[3px] bg-gradient-to-b from-amber-100/80 to-amber-300/65 border border-amber-500/70 shadow-sm"
                    />
                  )
                )}
                {(rivalPlayer?.hand.length ?? 0) > 10 && (
                  <span className="text-[9.5px] font-black text-amber-200 ml-0.5">
                    +{(rivalPlayer?.hand.length ?? 0) - 10}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-black tabular-nums">
              <span className="rounded-full bg-amber-400/20 border border-amber-300/50 px-2 py-0.5 text-amber-100 whitespace-nowrap">
                {state.leftEnd !== null && state.rightEnd !== null
                  ? `⬅️ Trái ${state.leftEnd} · Phải ${state.rightEnd} ➡️`
                  : '✨ Bàn Trống'}
              </span>
            </div>
          </div>

          {/* Center Snake Domino Chain Area */}
          <div
            className="flex-1 min-h-0 rounded-2xl bg-[#052E24]/90 border border-emerald-400/25 shadow-inner p-2 flex flex-wrap content-center items-center justify-center gap-1 sm:gap-1.5 overflow-y-auto"
            role="region"
            aria-label="Chuỗi Domino trên bàn"
          >
            {state.chain.length === 0 ? (
              <div className="text-center px-3 py-2">
                <div className="text-xs sm:text-sm font-black text-amber-200">
                  🔳 Bàn Domino Đang Sẵn Sàng!
                </div>
                <div className="mt-1 text-[11px] font-semibold text-emerald-100/80">
                  Chạm bất kỳ quân bài nào bên dưới để đánh quân mở màn.
                </div>
              </div>
            ) : (
              <>
                {/* Left Chain Endpoint Badge (clickable drop target when dual-match tile is pending!) */}
                {pendingDualTile ? (
                  <button
                    type="button"
                    onClick={() => void dispatchPlay(pendingDualTile.id, 'left')}
                    className="h-7 px-2 rounded-lg bg-emerald-400 hover:brightness-110 border-2 border-white text-slate-950 text-[10.5px] font-black animate-pulse shadow cursor-pointer whitespace-nowrap"
                  >
                    ⬅️ Trái [{state.leftEnd}]
                  </button>
                ) : (
                  <span className="h-6 px-1.5 inline-flex items-center rounded-md bg-amber-500/20 border border-amber-300/45 text-[10px] font-black text-amber-200">
                    ⬅️ {state.leftEnd}
                  </span>
                )}

                {state.chain.map((placed) => (
                  <ChainDominoTile
                    key={placed.id}
                    left={placed.left}
                    right={placed.right}
                    isDouble={placed.isDouble}
                    isLatest={state.lastPlayedTileId === placed.id}
                  />
                ))}

                {/* Right Chain Endpoint Badge (clickable drop target when dual-match tile is pending!) */}
                {pendingDualTile ? (
                  <button
                    type="button"
                    onClick={() => void dispatchPlay(pendingDualTile.id, 'right')}
                    className="h-7 px-2 rounded-lg bg-emerald-400 hover:brightness-110 border-2 border-white text-slate-950 text-[10.5px] font-black animate-pulse shadow cursor-pointer whitespace-nowrap"
                  >
                    Phải [{state.rightEnd}] ➡️
                  </button>
                ) : (
                  <span className="h-6 px-1.5 inline-flex items-center rounded-md bg-amber-500/20 border border-amber-300/45 text-[10px] font-black text-amber-200">
                    {state.rightEnd} ➡️
                  </span>
                )}
              </>
            )}
          </div>

          {/* Inline Dual-End Choice Bar when selected tile matches BOTH distinct open ends */}
          {pendingDualTile && state.leftEnd !== null && state.rightEnd !== null && (
            <div className="shrink-0 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-950/95 border border-emerald-300/75 px-2 py-1 text-[11px] font-black">
              <span className="text-emerald-100 whitespace-nowrap">
                Ghép [{pendingDualTile.a}|{pendingDualTile.b}]:
              </span>
              <button
                type="button"
                onClick={() => void dispatchPlay(pendingDualTile.id, 'left')}
                className="rounded-lg bg-emerald-400 hover:brightness-110 px-2 py-0.5 text-slate-950 cursor-pointer whitespace-nowrap"
              >
                ⬅️ Đầu Trái ({state.leftEnd})
              </button>
              <button
                type="button"
                onClick={() => void dispatchPlay(pendingDualTile.id, 'right')}
                className="rounded-lg bg-amber-300 hover:brightness-110 px-2 py-0.5 text-slate-950 cursor-pointer whitespace-nowrap"
              >
                Đầu Phải ({state.rightEnd}) ➡️
              </button>
              <button
                type="button"
                onClick={() => setPendingDualTile(null)}
                className="rounded-lg bg-white/10 hover:bg-white/20 px-1.5 py-0.5 text-white/85 cursor-pointer"
              >
                Hủy
              </button>
            </div>
          )}

          {/* Bottom Player Bone-Ivory Hand Tray */}
          <div className="shrink-0 rounded-xl bg-black/30 border border-amber-300/30 px-1.5 py-1.5 overflow-x-auto">
            <div className="flex items-center justify-center gap-1 sm:gap-1.5 min-w-max mx-auto">
              {(viewedPlayer?.hand ?? []).map((tile) => {
                const isPlayable = isMyInteractiveTurn && playableTileIds.has(tile.id) && !busy;
                const isSelected = pendingDualTile?.id === tile.id;
                const isHinted = hintTileId === tile.id;

                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={!isMyInteractiveTurn || busy}
                    onClick={() => handleHandTileClick(tile)}
                    aria-label={`Quân tay ${tile.a}-${tile.b}${isPlayable ? ', đánh được' : ''}${
                      isHinted ? ', gợi ý tối ưu' : ''
                    }`}
                    className={`relative flex flex-col items-center justify-center rounded-lg border-2 bg-gradient-to-b from-[#FFFDF5] via-[#FAF1DB] to-[#E9DFBC] shadow-md transition-all duration-150 select-none ${
                      isHinted
                        ? 'border-emerald-300 ring-[3px] ring-emerald-300 animate-pulse -translate-y-1 shadow-[0_0_18px_rgba(52,211,153,0.9)] z-10'
                        : isSelected
                          ? 'border-cyan-300 ring-2 ring-cyan-300 -translate-y-1.5 z-10'
                          : isPlayable
                            ? 'border-amber-300 hover:-translate-y-1 active:scale-95 cursor-pointer'
                            : 'border-[#B8A67C] opacity-55 cursor-default'
                    }`}
                  >
                    {isHinted && (
                      <span className="pointer-events-none absolute -top-2 -right-1 rounded-full bg-emerald-600 border border-white px-1 text-[8px] font-black text-white shadow">
                        💡
                      </span>
                    )}
                    <DominoHalfFace value={tile.a} />
                    <div className="h-[2px] w-[22px] sm:w-[26px] bg-amber-700/75 rounded-full" />
                    <DominoHalfFace value={tile.b} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Floating couple reactions */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/92 border border-amber-300/50 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Game Over Overlay */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#031F18]/86 p-3">
              <div className="w-full max-w-sm rounded-2xl bg-[#094234] border-2 border-amber-300/65 p-4 text-center shadow-2xl">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/60 text-amber-200 mx-auto mb-1">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  {winnerPlayer
                    ? `🏆 ${winnerPlayer.name} Chiến Thắng!`
                    : '🤝 Hòa Nút Tuyệt Đẹp!'}
                </h2>
                <p className="mt-1 text-xs text-emerald-100/90 font-semibold">
                  {state.winReason ?? state.statusText}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {state.players.map((p) => (
                    <div
                      key={p.id}
                      className={`rounded-xl px-2.5 py-2 border ${
                        p.id === state.winnerId
                          ? 'bg-amber-400/20 border-amber-300/80'
                          : 'bg-black/35 border-white/15'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold text-white truncate">{p.name}</div>
                      <div className="text-base font-black text-amber-200 tabular-nums">
                        {p.score}đ
                      </div>
                      <div className="text-[10px] text-emerald-100/80">
                        Còn {p.hand.length} quân ({sumDominoHandPips(p.hand)} nút)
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
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-emerald-300 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Chia Ván Mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT CONTROLS: Hand/Pip Scoreboard, 💡 Gợi ý + 📥 Bốc Kho / ⏭️ Bỏ Lượt, Quick Footer */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Kho Bốc & Điều Khiển"
          className="w-[228px] sm:w-[272px] lg:w-[304px] shrink-0 h-full flex flex-col gap-1 [@media(min-height:520px)]:gap-1.5 pb-0 [@media(min-height:520px)]:pb-11 min-h-0 overflow-hidden"
        >
          {/* Dual Player Hand & Pip Card */}
          <div className="rounded-xl bg-[#073B2E]/95 border border-amber-300/35 px-2 py-1 [@media(min-height:520px)]:py-1.5 space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span
                className={`font-extrabold truncate ${
                  state.phase === 'playing' && activePlayer?.id === viewedPlayer?.id
                    ? 'text-amber-200'
                    : 'text-emerald-100/85'
                }`}
              >
                {viewedAvatar.emoji} {viewedPlayer?.name ?? 'Bạn'}
              </span>
              <span className="font-black text-amber-200 tabular-nums shrink-0 text-[10px]">
                {viewedPlayer?.hand.length ?? 0} quân · {myPips} nút · {viewedPlayer?.score ?? 0}đ
              </span>
            </div>

            {rivalPlayer && rivalPlayer.id !== viewedPlayer?.id && (
              <div className="pt-0.5 border-t border-white/10 flex items-center justify-between gap-1 text-[10.5px]">
                <span
                  className={`font-bold truncate ${
                    state.phase === 'playing' && activePlayer?.id === rivalPlayer.id
                      ? 'text-cyan-200'
                      : 'text-emerald-200/80'
                  }`}
                >
                  {rivalPlayer.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer.name}
                </span>
                <span className="font-black text-emerald-200 tabular-nums shrink-0 text-[10px]">
                  {rivalPlayer.hand.length} quân · {state.phase === 'game_over' ? `${rivalPips} nút · ` : ''}
                  {rivalPlayer.score}đ
                </span>
              </div>
            )}
          </div>

          {/* Primary Action Row: On-Demand 💡 Gợi ý + 📥 Bốc Kho / ⏭️ Bỏ Lượt */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!isMyInteractiveTurn || busy}
              onClick={handleRequestHint}
              className="flex-1 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/75 text-emerald-50 text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap shadow"
              title="Phân tích quân Domino tối ưu nhất trên tay bạn"
            >
              💡 Gợi ý
            </button>

            <button
              type="button"
              disabled={!mustDrawOrPass || busy}
              onClick={() => void handleDrawOrPass()}
              className={`flex-1 h-8 [@media(min-height:520px)]:h-9 rounded-xl border text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap ${
                mustDrawOrPass || hintActionPulse !== null
                  ? 'bg-amber-400 text-slate-950 border-amber-100 ring-2 ring-emerald-300 animate-pulse shadow'
                  : 'bg-amber-500/20 border-amber-300/45 text-amber-100'
              }`}
              title={
                state.boneyard.length > 0
                  ? 'Bốc thêm 1 quân từ kho khi không có quân khớp'
                  : 'Bỏ lượt khi hết kho và không có quân khớp'
              }
            >
              {state.boneyard.length > 0
                ? `📥 Bốc Kho (${state.boneyard.length})`
                : '⏭️ Bỏ Lượt'}
            </button>
          </div>

          {/* Turn & Match Score Strip */}
          <div className="rounded-xl bg-[#073B2E]/95 border border-emerald-300/25 px-2 py-1 flex items-center justify-between gap-1 text-[10px] font-bold shrink-0">
            <span className="text-emerald-100 truncate">
              {state.phase === 'game_over'
                ? '🏁 Kết thúc ván Domino'
                : mustDrawOrPass
                  ? state.boneyard.length > 0
                    ? '📥 Hết nước khớp — Bốc kho!'
                    : '⏭️ Hết kho — Bấm Bỏ Lượt!'
                  : isMyInteractiveTurn
                    ? `🎯 Lượt ${activePlayer?.name}`
                    : `⏳ ${activePlayer?.name} đang xếp quân...`}
            </span>
            <span className="text-amber-200 tabular-nums shrink-0">
              🏆 {state.matchWins[viewedPlayer?.id ?? ''] ?? 0}–
              {state.matchWins[rivalPlayer?.id ?? ''] ?? 0}
            </span>
          </div>

          {/* Tall-screen Tactical Tip Card */}
          <div className="hidden [@media(min-height:520px)]:flex flex-col gap-1 rounded-xl bg-[#073B2E]/90 border border-emerald-300/25 px-2.5 py-2 text-[10.5px] text-emerald-100/90 shrink-0">
            <div className="font-black text-amber-200">🔳 Mẹo Chơi Domino Đôi</div>
            <div>• Ghép đầu quân cùng số nút với <strong>Đầu Trái</strong> hoặc <strong>Đầu Phải</strong>.</div>
            <div>• Ưu tiên xả sớm <strong>quân đôi nặng nút (6-6, 5-5)</strong> để tránh bị khóa bàn!</div>
            <div className="text-emerald-200">• Đánh hết 7 quân trước thắng ngay; nếu khóa bàn ai <strong>ít nút hơn</strong> thắng!</div>
          </div>

          {/* Status & Quick Footer */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#073B2E]/95 border border-emerald-300/25 px-2 py-1 [@media(min-height:520px)]:py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[16px] text-[10.5px] font-semibold text-emerald-100/90 leading-snug truncate"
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
                className="flex-1 h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[10.5px] font-bold text-emerald-100 hover:bg-white/20 transition cursor-pointer"
              >
                <MessageCircleHeart className="h-3 w-3 text-rose-300" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500/30 border border-amber-300/45 px-2.5 text-[10.5px] font-bold text-amber-100 hover:bg-amber-500/40 transition cursor-pointer"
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
          <div className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#073B2E] border border-amber-300/40 p-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-emerald-300/20">
              <span className="text-xs font-extrabold text-amber-100">💬 Chat Hai Đứa</span>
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
                <div className="text-center text-emerald-200/65 py-6">
                  Chúc hai đứa chơi Domino vui vẻ nhé! 🔳
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/35 px-2 py-1">
                    <span className="font-bold text-amber-200">{msg.senderName}: </span>
                    <span className="text-emerald-50">{msg.text}</span>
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
                className="flex-1 rounded-lg bg-black/40 border border-emerald-300/30 px-2.5 py-1.5 text-xs text-white placeholder:text-emerald-200/50 focus:outline-none focus:border-amber-200"
              />
              <button
                type="submit"
                className="rounded-lg bg-amber-300 px-2.5 text-slate-950 font-bold hover:brightness-110 cursor-pointer"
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
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#073B2E] border border-amber-300/45 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-emerald-300/20">
              <h3 className="text-sm font-black text-amber-100">
                🔳 Luật Chơi Domino Xếp Khớp Đôi
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-emerald-100/90 leading-relaxed">
              <li>
                • Bộ bài gồm <strong>28 quân Domino chuẩn (0-0 đến 6-6)</strong>. Mỗi người nhận{' '}
                <strong>7 quân</strong>, còn lại <strong>14 quân</strong> trong Kho Bốc.
              </li>
              <li>
                • Tới lượt, chạm 1 quân có số nút khớp với <strong>Đầu Trái</strong> hoặc{' '}
                <strong>Đầu Phải</strong> trên bàn (quân tự động xoay đúng chiều!). Nếu khớp cả 2
                đầu, bạn có thể chọn ghép Trái hoặc Phải.
              </li>
              <li>
                • Khi không có quân khớp, bấm <strong>📥 Bốc Kho</strong> cho tới khi có quân đánh
                được (nếu hết kho thì bấm <strong>⏭️ Bỏ Lượt</strong>).
              </li>
              <li>
                • Ai <strong>đánh hết bài trước</strong> thắng ngay! Nếu cả 2 cùng bỏ lượt (khóa
                bàn), người có <strong>tổng số nút trên tay ít hơn</strong> sẽ thắng!
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-amber-300 to-emerald-300 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Ra quân Domino ngay! 🔳
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
