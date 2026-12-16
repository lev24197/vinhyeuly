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
  PIKACHU_TILE_DEFS,
  PIKACHU_TOTAL_PAIRS,
  findConnectablePikachuPair,
  findPikachuPath,
  type ConnectablePikachuPair,
  type PikachuConnectAction,
  type PikachuConnectState,
  type PikachuGridPoint,
} from '../../../../../packages/shared/src/games/pikachuconnect/index';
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

export interface PikachuConnectGameProps {
  snapshot: RoomSnapshot;
  state: PikachuConnectState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: PikachuConnectAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

// 15 pastel tile card tints matching each sweet/fruit icon for crisp visual scanning
const TILE_BG_STYLES: readonly string[] = [
  'bg-gradient-to-b from-rose-50 to-rose-200 border-rose-300',
  'bg-gradient-to-b from-orange-50 to-orange-200 border-orange-300',
  'bg-gradient-to-b from-yellow-50 to-yellow-200 border-yellow-300',
  'bg-gradient-to-b from-emerald-50 to-emerald-200 border-emerald-300',
  'bg-gradient-to-b from-purple-50 to-purple-200 border-purple-300',
  'bg-gradient-to-b from-red-50 to-rose-200 border-red-300',
  'bg-gradient-to-b from-pink-50 to-orange-100 border-pink-300',
  'bg-gradient-to-b from-amber-50 to-amber-200 border-amber-300',
  'bg-gradient-to-b from-pink-50 to-pink-200 border-pink-300',
  'bg-gradient-to-b from-fuchsia-50 to-fuchsia-200 border-fuchsia-300',
  'bg-gradient-to-b from-amber-50 to-orange-200 border-amber-400',
  'bg-gradient-to-b from-sky-50 to-cyan-200 border-sky-300',
  'bg-gradient-to-b from-violet-50 to-pink-200 border-violet-300',
  'bg-gradient-to-b from-orange-50 to-amber-300 border-amber-500',
  'bg-gradient-to-b from-rose-50 to-fuchsia-200 border-rose-300',
];

function toSvgX(pc: number, cols: number): number {
  if (pc <= 0) return 25;
  if (pc >= cols + 1) return cols * 100 + 75;
  return pc * 100;
}

function toSvgY(pr: number, rows: number): number {
  if (pr <= 0) return 25;
  if (pr >= rows + 1) return rows * 100 + 75;
  return pr * 100;
}

function pathToSvgPoints(
  path: readonly PikachuGridPoint[],
  rows: number,
  cols: number
): string {
  return path.map((pt) => `${toSvgX(pt.c, cols)},${toSvgY(pt.r, rows)}`).join(' ');
}

export function PikachuConnectGame({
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
}: PikachuConnectGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const rivalPlayer = useMemo(
    () => state.players.find((p) => p.id !== myPlayer?.id) ?? state.players[1] ?? state.players[0],
    [state.players, myPlayer?.id]
  );
  const activePlayer = state.players[state.currentPlayerIndex] ?? state.players[0];

  const isTwoHumanLocal =
    mode === 'local' && state.players.every((p) => !p.isBot);

  const isMyInteractiveTurn = useMemo(() => {
    if (state.phase !== 'playing') return false;
    if (!activePlayer || activePlayer.isBot) return false;
    if (isTwoHumanLocal) return true;
    return activePlayer.id === myPlayer?.id;
  }, [state.phase, activePlayer, isTwoHumanLocal, myPlayer?.id]);

  // Transient UI states (zero render-time AI)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [badPair, setBadPair] = useState<[number, number] | null>(null);
  const [hintPair, setHintPair] = useState<ConnectablePikachuPair | null>(null);
  const [activeLightning, setActiveLightning] = useState<{
    path: PikachuGridPoint[];
    points: number;
    seq: number;
  } | null>(null);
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

  // Trigger glowing 3-segment SVG lightning connector on every match event (Human or Bot)
  const prevSeqRef = useRef(state.lastEventSeq);
  useEffect(() => {
    if (state.lastEventSeq !== prevSeqRef.current) {
      prevSeqRef.current = state.lastEventSeq;
      setSelectedIndex(null);
      setHintPair(null);

      if (state.lastMatch && state.lastMatch.path.length >= 2) {
        soundManager.playCorrect();
        setActiveLightning({
          path: state.lastMatch.path,
          points: state.lastMatch.points,
          seq: state.lastEventSeq,
        });
        if (state.autoShuffledLastMove) {
          setToast({ text: '🔀 Hết nước nối — Tự động xáo lại bảng!', tone: 'amber' });
        }
      } else {
        setActiveLightning(null);
      }
    }
  }, [state.lastEventSeq, state.lastMatch, state.autoShuffledLastMove]);

  // Clear lightning bolt after 580ms
  useEffect(() => {
    if (!activeLightning) return;
    const t = window.setTimeout(() => setActiveLightning(null), 580);
    return () => window.clearTimeout(t);
  }, [activeLightning]);

  useEffect(() => {
    if (!badPair) return;
    const t = window.setTimeout(() => setBadPair(null), 380);
    return () => window.clearTimeout(t);
  }, [badPair]);

  useEffect(() => {
    if (!hintPair) return;
    const t = window.setTimeout(() => setHintPair(null), 4200);
    return () => window.clearTimeout(t);
  }, [hintPair]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Victory confetti & SFX
  const prevPhaseRef = useRef(state.phase);
  useEffect(() => {
    if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      if (state.winnerId === null || state.winnerId === myPlayer?.id || isTwoHumanLocal) {
        soundManager.playWin();
        confetti({ particleCount: 95, spread: 76, origin: { y: 0.56 } });
      } else {
        soundManager.playAlert();
      }
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.winnerId, myPlayer?.id, isTwoHumanLocal]);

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

  const handleTileClick = useCallback(
    async (index: number) => {
      const cur = stateRef.current;
      if (cur.phase !== 'playing' || !isMyInteractiveTurn || busy) return;
      const clickedKind = cur.board[index];
      if (clickedKind === null) return;

      if (selectedIndex === null) {
        soundManager.playStone();
        setSelectedIndex(index);
        return;
      }

      if (selectedIndex === index) {
        setSelectedIndex(null);
        return;
      }

      const prevKind = cur.board[selectedIndex];
      if (prevKind !== clickedKind) {
        soundManager.playStone();
        setSelectedIndex(index);
        return;
      }

      // Same kind -> verify <= 2 turns path immediately
      const pathRes = findPikachuPath(cur.board, selectedIndex, index, cur.rows, cur.cols);
      if (!pathRes) {
        soundManager.playAlert();
        setBadPair([selectedIndex, index]);
        setSelectedIndex(index);
        setToast({ text: '⚠️ Hai ô này bị chặn (> 2 góc gập)!', tone: 'rose' });
        return;
      }

      const actor = cur.players[cur.currentPlayerIndex];
      if (!actor) return;

      const idxA = selectedIndex;
      setSelectedIndex(null);
      setHintPair(null);
      setBusy(true);
      try {
        await onActionRef.current({
          type: 'CONNECT_PAIR',
          playerId: actor.id,
          indexA: idxA,
          indexB: index,
        });
      } finally {
        setBusy(false);
      }
    },
    [busy, isMyInteractiveTurn, selectedIndex]
  );

  // Strictly on-demand 💡 Gợi ý button (zero render-time AI)
  const handleRequestHint = useCallback(() => {
    const cur = stateRef.current;
    if (cur.phase !== 'playing' || !isMyInteractiveTurn) return;

    const pair = findConnectablePikachuPair(cur.board, cur.rows, cur.cols);
    if (!pair) {
      soundManager.playAlert();
      setToast({ text: '🔀 Hết nước nối — Hãy bấm Xáo lại!', tone: 'amber' });
      return;
    }

    const def = PIKACHU_TILE_DEFS[pair.kindId];
    soundManager.playBigHit();
    setHintPair(pair);
    setSelectedIndex(pair.indexA);
    setToast({
      text: `💡 Gợi ý: Nối cặp ${def?.emoji ?? '🔗'} (${pair.turns} góc gập)!`,
      tone: 'emerald',
    });
  }, [isMyInteractiveTurn]);

  const handleShuffle = useCallback(async () => {
    const cur = stateRef.current;
    const actor = cur.players[cur.currentPlayerIndex];
    if (cur.phase !== 'playing' || !isMyInteractiveTurn || !actor || busy) return;
    if (actor.shufflesLeft <= 0) return;

    setSelectedIndex(null);
    setHintPair(null);
    setBusy(true);
    try {
      soundManager.playBigHit();
      await onActionRef.current({
        type: 'SHUFFLE_BOARD',
        playerId: actor.id,
      });
    } finally {
      setBusy(false);
    }
  }, [busy, isMyInteractiveTurn]);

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

  const svgW = (state.cols + 1) * 100; // 1100
  const svgH = (state.rows + 1) * 100; // 700
  const myAvatar = getAvatarById(myPlayer?.avatarId ?? 'peach');
  const rivalAvatar = getAvatarById(rivalPlayer?.avatarId ?? 'bunny');
  const winnerPlayer = state.players.find((p) => p.id === state.winnerId);

  const clearedPairs = PIKACHU_TOTAL_PAIRS - state.remainingPairs;
  const clearPct = Math.round((clearedPairs / PIKACHU_TOTAL_PAIRS) * 100);
  const activeShufflesLeft = activePlayer?.shufflesLeft ?? 0;

  return (
    <GameChromeV3
      preset="pastel_sakura"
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
          <span className="text-sm">🔗</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-pink-100 truncate">
            Nối Hình Pikachu Đôi
          </span>
          <span className="rounded-full bg-pink-500/35 border border-pink-200/45 px-1.5 py-0.5 text-[10px] font-bold text-pink-50 shrink-0 tabular-nums">
            Còn {state.remainingPairs}/{PIKACHU_TOTAL_PAIRS} cặp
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
        {/* LEFT / CENTER: Pastel 6x10 Pikachu Connect Board + Aligned SVG Lightning Overlay */}
        <section
          data-ui-slot="board"
          data-ui-label="Bảng Nối Hình 6x10"
          className="relative flex-1 min-w-0 h-full flex items-center justify-center rounded-2xl bg-[#2B0F20]/92 border border-pink-300/35 p-1 sm:p-2 overflow-hidden"
        >
          {/* Floating Hint / Feedback Toast */}
          {toast && (
            <div className="pointer-events-none absolute top-1.5 inset-x-0 z-30 flex justify-center px-2">
              <div
                className={`rounded-full border px-3 py-0.5 text-[11px] font-black shadow-lg ${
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

          {/* Container-query sized exact 11:7 box so 6x10 grid + outer border lightning track NEVER overflow */}
          <div
            className="w-full h-full flex items-center justify-center overflow-hidden"
            style={{ containerType: 'size' }}
          >
            <div
              className="relative rounded-2xl bg-[#3D152E] border-2 border-pink-200/50 shadow-2xl"
              style={{
                width: 'min(100cqw, calc(100cqh * 11 / 7))',
                height: 'min(100cqh, calc(100cqw * 7 / 11))',
              }}
            >
              {/* Exact 6x10 Tile Grid inset by half a cell (50/1100 X, 50/700 Y) for outer border track */}
              <div
                className="absolute grid grid-cols-10 grid-rows-6 gap-[2px] sm:gap-1"
                style={{
                  top: '7.143%',
                  bottom: '7.143%',
                  left: '4.545%',
                  right: '4.545%',
                }}
                role="grid"
                aria-label="Bảng Nối Hình Pikachu 6×10"
              >
                {state.board.map((kindId, idx) => {
                  if (kindId === null) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        aria-hidden="true"
                        className="rounded-md sm:rounded-lg bg-[#230B19]/45"
                      />
                    );
                  }

                  const def = PIKACHU_TILE_DEFS[kindId] ?? PIKACHU_TILE_DEFS[0];
                  const isSelected = selectedIndex === idx;
                  const isHinted =
                    hintPair !== null && (hintPair.indexA === idx || hintPair.indexB === idx);
                  const isBad = badPair !== null && (badPair[0] === idx || badPair[1] === idx);
                  const tintCls = TILE_BG_STYLES[kindId % TILE_BG_STYLES.length];

                  return (
                    <button
                      key={`tile-${idx}`}
                      type="button"
                      disabled={!isMyInteractiveTurn || busy}
                      onClick={() => void handleTileClick(idx)}
                      aria-label={`Ô ${idx + 1}: ${def.label}${isSelected ? ', đang chọn' : ''}${
                        isHinted ? ', gợi ý nối' : ''
                      }`}
                      className={`relative rounded-md sm:rounded-lg border border-b-2 flex items-center justify-center select-none transition-transform duration-100 ${tintCls} ${
                        isBad
                          ? 'ring-2 ring-rose-400 border-rose-400 scale-95 brightness-90'
                          : isSelected
                            ? 'ring-[3px] ring-cyan-300 border-white scale-105 z-10 shadow-[0_0_16px_rgba(34,211,238,0.85)]'
                            : isHinted
                              ? 'ring-[3px] ring-emerald-300 border-emerald-200 animate-pulse scale-105 z-10 shadow-[0_0_18px_rgba(16,185,129,0.9)]'
                              : 'shadow-sm'
                      } ${
                        isMyInteractiveTurn
                          ? 'cursor-pointer hover:brightness-105 active:scale-95'
                          : 'cursor-default'
                      }`}
                    >
                      <span className="text-sm sm:text-lg [@media(min-height:520px)]:text-2xl leading-none">
                        {def.emoji}
                      </span>
                      {isHinted && (
                        <span className="pointer-events-none absolute -top-1 -right-1 h-3 w-3 rounded-full bg-emerald-400 border border-white shadow" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Sub-Pixel Aligned SVG Lightning Connector Overlay (includes outer border routing!) */}
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="pointer-events-none absolute inset-0 w-full h-full z-20"
                aria-hidden="true"
              >
                {/* Emerald dashed preview line when On-Demand 💡 Gợi ý is active */}
                {hintPair && hintPair.path.length >= 2 && (
                  <polyline
                    points={pathToSvgPoints(hintPair.path, state.rows, state.cols)}
                    fill="none"
                    stroke="#34D399"
                    strokeWidth="9"
                    strokeDasharray="18 12"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity="0.92"
                  />
                )}

                {/* Glowing golden-rose 3-segment lightning bolt on match */}
                {activeLightning && activeLightning.path.length >= 2 && (
                  <g key={`bolt-${activeLightning.seq}`}>
                    <polyline
                      points={pathToSvgPoints(activeLightning.path, state.rows, state.cols)}
                      fill="none"
                      stroke="#F43F5E"
                      strokeWidth="22"
                      strokeOpacity="0.45"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <polyline
                      points={pathToSvgPoints(activeLightning.path, state.rows, state.cols)}
                      fill="none"
                      stroke="#FBBF24"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <polyline
                      points={pathToSvgPoints(activeLightning.path, state.rows, state.cols)}
                      fill="none"
                      stroke="#FEF9C3"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {activeLightning.path.map((pt, i) => {
                      const isEnd = i === 0 || i === activeLightning.path.length - 1;
                      return (
                        <circle
                          key={i}
                          cx={toSvgX(pt.c, state.cols)}
                          cy={toSvgY(pt.r, state.rows)}
                          r={isEnd ? 18 : 10}
                          fill={isEnd ? '#FEF08A' : '#FBBF24'}
                          stroke="#F43F5E"
                          strokeWidth="4"
                        />
                      );
                    })}
                  </g>
                )}
              </svg>
            </div>
          </div>

          {/* Floating couple reactions */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/92 border border-pink-300/50 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Game Over Overlay */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1D0815]/86 p-3">
              <div className="w-full max-w-sm rounded-2xl bg-[#341127] border-2 border-pink-200/60 p-4 text-center shadow-2xl">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/60 text-amber-200 mx-auto mb-1">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  {winnerPlayer
                    ? `🏆 ${winnerPlayer.name} Chiến Thắng!`
                    : '🤝 Hòa Cân Tài Cân Sức!'}
                </h2>
                <p className="mt-1 text-xs text-pink-100/90 font-semibold">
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
                      <div className="text-[10px] text-pink-100/80">
                        🔗 {p.pairsMatched} cặp · 🔥{p.streak}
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
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-300 to-amber-300 px-3 py-2 text-xs font-black text-slate-950 shadow hover:brightness-110 active:scale-95 transition cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Chơi Ván Mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT CONTROLS: Scoreboard, Remaining Pairs, 💡 Gợi ý + 🔀 Xáo lại, Quick Footer */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Điểm & Công Cụ Nối Hình"
          className="w-[224px] sm:w-[264px] lg:w-[296px] shrink-0 h-full flex flex-col gap-1 [@media(min-height:520px)]:gap-1.5 pb-0 [@media(min-height:520px)]:pb-11 min-h-0 overflow-hidden"
        >
          {/* Dual Scoreboard Card */}
          <div className="rounded-xl bg-[#2B0F20]/95 border border-pink-300/35 px-2 py-1 [@media(min-height:520px)]:py-1.5 space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span
                className={`font-extrabold truncate ${
                  state.phase === 'playing' && activePlayer?.id === myPlayer?.id
                    ? 'text-amber-200'
                    : 'text-pink-100/85'
                }`}
              >
                {myAvatar.emoji} {myPlayer?.name ?? 'Bạn'}
              </span>
              <span className="font-black text-amber-200 tabular-nums shrink-0 text-[10.5px]">
                {myPlayer?.score ?? 0}đ · 🔗{myPlayer?.pairsMatched ?? 0}
              </span>
            </div>

            {rivalPlayer && rivalPlayer.id !== myPlayer?.id && (
              <div className="pt-0.5 border-t border-white/10 flex items-center justify-between gap-1 text-[10.5px]">
                <span
                  className={`font-bold truncate ${
                    state.phase === 'playing' && activePlayer?.id === rivalPlayer.id
                      ? 'text-cyan-200'
                      : 'text-pink-200/80'
                  }`}
                >
                  {rivalPlayer.isBot ? '🤖' : rivalAvatar.emoji} {rivalPlayer.name}
                </span>
                <span className="font-black text-pink-200 tabular-nums shrink-0 text-[10px]">
                  {rivalPlayer.score}đ · 🔗{rivalPlayer.pairsMatched}
                </span>
              </div>
            )}

            {/* Board Clear Progress Bar */}
            <div className="flex items-center gap-1.5 pt-0.5">
              <div className="flex-1 h-1.5 rounded-full bg-black/45 overflow-hidden">
                <div
                  style={{ width: `${clearPct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-pink-400 to-amber-300 transition-all duration-200"
                />
              </div>
              <span className="text-[9.5px] font-black text-amber-200 tabular-nums shrink-0">
                {clearedPairs}/{PIKACHU_TOTAL_PAIRS}
              </span>
            </div>
          </div>

          {/* On-Demand 💡 Gợi ý + 🔀 Xáo lại Row */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!isMyInteractiveTurn || busy}
              onClick={handleRequestHint}
              className="flex-1 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/75 text-emerald-50 text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap shadow"
              title="Chiếu sáng 1 cặp ô hợp lệ có thể nối ngay"
            >
              💡 Gợi ý
            </button>
            <button
              type="button"
              disabled={!isMyInteractiveTurn || activeShufflesLeft <= 0 || busy}
              onClick={() => void handleShuffle()}
              className="flex-1 h-8 [@media(min-height:520px)]:h-9 rounded-xl bg-amber-400/25 hover:bg-amber-400/40 border border-amber-300/60 text-amber-100 text-[10.5px] font-black inline-flex items-center justify-center px-2 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              title={`Xáo lại vị trí các ô còn lại (còn ${activeShufflesLeft} lượt)`}
            >
              🔀 Xáo lại ({activeShufflesLeft})
            </button>
          </div>

          {/* Turn & Remaining Pairs Strip */}
          <div className="rounded-xl bg-[#2B0F20]/95 border border-pink-300/25 px-2 py-1 flex items-center justify-between gap-1 text-[10px] font-bold shrink-0">
            <span className="text-pink-100 truncate">
              {state.phase === 'game_over'
                ? '🏁 Đã dọn sạch 30 cặp!'
                : isMyInteractiveTurn
                  ? `🎯 Lượt ${activePlayer?.name}`
                  : `⏳ ${activePlayer?.name} đang tìm cặp...`}
            </span>
            <span className="text-amber-200 tabular-nums shrink-0">
              🏆 {state.matchWins[myPlayer?.id ?? ''] ?? 0}–
              {state.matchWins[rivalPlayer?.id ?? ''] ?? 0}
            </span>
          </div>

          {/* Tall-screen Rule Reminder (hidden on short mobile viewports) */}
          <div className="hidden [@media(min-height:520px)]:flex flex-col gap-1 rounded-xl bg-[#2B0F20]/90 border border-pink-300/25 px-2.5 py-2 text-[10.5px] text-pink-100/90 shrink-0">
            <div className="font-black text-amber-200">⚡ Mẹo Nối Hình Pikachu</div>
            <div>• Chọn 2 ô giống nhau nối bằng <strong>tối đa 2 góc gập</strong> (được đi vòng mép ngoài!).</div>
            <div>• Nối đường 2 góc gập đẹp mắt thưởng thêm <strong>+5đ</strong> cùng chuỗi combo!</div>
            <div className="text-emerald-200/90">• Khi hết nước nối, bảng sẽ <strong>tự động xáo lại</strong> thông minh!</div>
          </div>

          {/* Status & Quick Footer */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#2B0F20]/95 border border-pink-300/25 px-2 py-1 [@media(min-height:520px)]:py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[16px] text-[10.5px] font-semibold text-pink-100/90 leading-snug truncate"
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
                className="flex-1 h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[10.5px] font-bold text-pink-100 hover:bg-white/20 transition cursor-pointer"
              >
                <MessageCircleHeart className="h-3 w-3 text-rose-300" />
                Chat ({snapshot.chat.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  void onAction({ type: 'REMATCH', playerId: myPlayer?.id ?? myPlayerId })
                }
                className="h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-pink-500/30 border border-pink-300/40 px-2.5 text-[10.5px] font-bold text-pink-50 hover:bg-pink-500/40 transition cursor-pointer"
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
          <div className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#2B0F20] border border-pink-300/40 p-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-pink-300/20">
              <span className="text-xs font-extrabold text-pink-100">💬 Chat Hai Đứa</span>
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
                <div className="text-center text-pink-200/65 py-6">
                  Ai tinh mắt nối cặp nhanh nhất nào! 🔗⚡
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/35 px-2 py-1">
                    <span className="font-bold text-amber-200">{msg.senderName}: </span>
                    <span className="text-pink-50">{msg.text}</span>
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
                className="flex-1 rounded-lg bg-black/40 border border-pink-300/30 px-2.5 py-1.5 text-xs text-white placeholder:text-pink-200/50 focus:outline-none focus:border-amber-200"
              />
              <button
                type="submit"
                className="rounded-lg bg-pink-300 px-2.5 text-slate-950 font-bold hover:brightness-110 cursor-pointer"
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
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#2B0F20] border border-pink-300/45 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-pink-300/20">
              <h3 className="text-sm font-black text-pink-100">
                🔗 Luật Chơi Nối Hình Pikachu Đôi
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-pink-100/90 leading-relaxed">
              <li>
                • Bảng <strong>6×10</strong> gồm <strong>30 cặp hình ngọt ngào</strong>. Tới lượt,
                chạm 2 ô giống nhau để nối tia sét và ăn điểm!
              </li>
              <li>
                • Đường nối hợp lệ có <strong>tối đa 2 góc gập</strong> (tối đa 3 đoạn thẳng) đi qua
                các ô trống hoặc <strong>vòng ra viền ngoài</strong> của bảng.
              </li>
              <li>
                • Mỗi cặp nối được thưởng <strong>+20đ</strong>, cộng thêm điểm chuỗi combo &amp;
                <strong> +5đ</strong> cho pha nối 2 góc gập khéo léo!
              </li>
              <li>
                • Khi bảng hết nước nối, hệ thống <strong>tự động xáo lại</strong>. Bấm{' '}
                <strong>💡 Gợi ý</strong> để xem ngay 1 cặp nối được!
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-pink-300 to-amber-200 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Nối hình ngay! 🔗
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
