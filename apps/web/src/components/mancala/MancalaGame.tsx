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
  MANCALA_P0_STORE,
  MANCALA_P1_STORE,
  findBestMancalaPit,
  previewMancalaLanding,
  type MancalaAction,
  type MancalaSide,
  type MancalaState,
} from '../../../../../packages/shared/src/games/mancala/index';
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

export interface MancalaGameProps {
  snapshot: RoomSnapshot;
  state: MancalaState;
  myPlayerId: string;
  mode: TransportMode;
  connectionStatus: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAction: (action: MancalaAction) => Promise<{ ok: boolean; error?: string }>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }>;
  onBackToLobby: () => Promise<{ ok: boolean; error?: string }>;
  onLeave: () => void;
}

// Vibrant crystal gemstone palette for glossy zero-blur CSS gems inside wooden pits
const GEM_COLORS: readonly string[] = [
  'bg-gradient-to-br from-rose-300 via-rose-500 to-rose-700 border-rose-200/80',
  'bg-gradient-to-br from-emerald-200 via-emerald-400 to-teal-700 border-emerald-100/80',
  'bg-gradient-to-br from-sky-200 via-cyan-400 to-blue-700 border-sky-100/80',
  'bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-700 border-amber-100/80',
  'bg-gradient-to-br from-violet-200 via-purple-400 to-indigo-700 border-violet-100/80',
  'bg-gradient-to-br from-pink-200 via-fuchsia-400 to-pink-700 border-pink-100/80',
];

// Deterministic organic offsets inside circular/oval pit wells (percentage coordinates)
const PIT_GEM_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [36, 36],
  [64, 38],
  [48, 62],
  [28, 58],
  [70, 62],
  [50, 28],
  [32, 26],
  [68, 26],
  [50, 48],
  [26, 44],
];

const STORE_GEM_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [34, 24],
  [66, 26],
  [48, 36],
  [30, 46],
  [70, 48],
  [46, 56],
  [32, 66],
  [68, 68],
  [50, 76],
  [36, 82],
  [64, 82],
  [50, 18],
];

function PitGems({ count, seedOffset, isStore = false }: { count: number; seedOffset: number; isStore?: boolean }) {
  const maxDots = isStore ? STORE_GEM_OFFSETS.length : PIT_GEM_OFFSETS.length;
  const visible = Math.min(count, maxDots);
  const offsets = isStore ? STORE_GEM_OFFSETS : PIT_GEM_OFFSETS;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {Array.from({ length: visible }, (_, i) => {
        const [x, y] = offsets[i];
        const colorCls = GEM_COLORS[(seedOffset * 3 + i) % GEM_COLORS.length];
        return (
          <span
            key={i}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`absolute rounded-full border shadow-sm ${colorCls} ${
              isStore
                ? 'h-2.5 w-2.5 sm:h-3 sm:w-3 [@media(min-height:520px)]:h-3.5 [@media(min-height:520px)]:w-3.5'
                : 'h-2 w-2 sm:h-2.5 sm:w-2.5 [@media(min-height:520px)]:h-3 [@media(min-height:520px)]:w-3'
            }`}
          >
            <span className="block h-1 w-1 rounded-full bg-white/80 ml-[1px] mt-[1px]" />
          </span>
        );
      })}
    </div>
  );
}

export function MancalaGame({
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
}: MancalaGameProps) {
  const myPlayer = useMemo(
    () => state.players.find((p) => p.id === myPlayerId) ?? state.players[0],
    [state.players, myPlayerId]
  );
  const mySide: MancalaSide = myPlayer?.side ?? 0;

  // In local hot-seat with 2 humans, keep Player 0 on bottom so board never flips awkwardly
  const isTwoHumanLocal =
    mode === 'local' && state.players.every((p) => !p.isBot);
  const bottomSide: MancalaSide = isTwoHumanLocal ? 0 : mySide;
  const topSide: MancalaSide = bottomSide === 0 ? 1 : 0;

  const bottomPlayer = state.players[bottomSide] ?? state.players[0];
  const topPlayer = state.players[topSide] ?? state.players[1] ?? state.players[0];
  const activePlayer = state.players[state.currentPlayerIndex] ?? state.players[0];

  const canHumanInteractSide = useCallback(
    (side: MancalaSide): boolean => {
      if (state.phase !== 'playing') return false;
      if (state.currentPlayerIndex !== side) return false;
      const sidePlayer = state.players[side];
      if (!sidePlayer || sidePlayer.isBot) return false;
      if (isTwoHumanLocal) return true;
      return sidePlayer.id === myPlayer?.id;
    },
    [state.phase, state.currentPlayerIndex, state.players, isTwoHumanLocal, myPlayer?.id]
  );

  const isMyInteractiveTurn = canHumanInteractSide(state.currentPlayerIndex);

  // Ordered pit indices for visual layout (always counter-clockwise!)
  const bottomPits = useMemo<readonly number[]>(
    () => (bottomSide === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]),
    [bottomSide]
  );
  const topPits = useMemo<readonly number[]>(
    () => (bottomSide === 0 ? [12, 11, 10, 9, 8, 7] : [5, 4, 3, 2, 1, 0]),
    [bottomSide]
  );
  const rightStoreIdx = bottomSide === 0 ? MANCALA_P0_STORE : MANCALA_P1_STORE;
  const leftStoreIdx = bottomSide === 0 ? MANCALA_P1_STORE : MANCALA_P0_STORE;

  // Local transient UX states (strictly on-demand, zero render-time AI)
  const [hoveredPit, setHoveredPit] = useState<number | null>(null);
  const [hintPitIndex, setHintPitIndex] = useState<number | null>(null);
  const [hintToast, setHintToast] = useState<string | null>(null);
  const [callout, setCallout] = useState<{ text: string; tone: 'gold' | 'rose' } | null>(null);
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

  // Reset hint/hover cleanly on turn change or new round
  const prevSeqRef = useRef(state.lastEventSeq);
  useEffect(() => {
    if (state.lastEventSeq !== prevSeqRef.current) {
      prevSeqRef.current = state.lastEventSeq;
      setHintPitIndex(null);
      setHintToast(null);
      setHoveredPit(null);

      if (state.lastEvent === 'extra_turn') {
        soundManager.playCorrect();
        setCallout({ text: '✨ THÊM LƯỢT!', tone: 'gold' });
      } else if (state.lastEvent === 'capture' && state.lastCapturedCount > 0) {
        soundManager.playBigHit();
        setCallout({ text: `💥 HỐT TRỌN +${state.lastCapturedCount} NGỌC!`, tone: 'rose' });
      } else if (state.lastEvent === 'normal') {
        soundManager.playStone();
      }
    }
  }, [state.lastEventSeq, state.lastEvent, state.lastCapturedCount]);

  // 1.4s auto-dismiss for Callout Ribbon
  useEffect(() => {
    if (!callout) return;
    const t = window.setTimeout(() => setCallout(null), 1400);
    return () => window.clearTimeout(t);
  }, [callout]);

  // Auto-expire hint pulse & toast
  useEffect(() => {
    if (hintPitIndex === null && hintToast === null) return;
    const t = window.setTimeout(() => {
      setHintPitIndex(null);
      setHintToast(null);
    }, 4200);
    return () => window.clearTimeout(t);
  }, [hintPitIndex, hintToast]);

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

  // Compute landing-pit preview ONLY for hovered pit or user-requested hint pit (O(stones), zero AI!)
  const previewSourcePit = hoveredPit ?? hintPitIndex;
  const activePreview = useMemo(() => {
    if (state.phase !== 'playing' || previewSourcePit === null) return null;
    if (!canHumanInteractSide(state.currentPlayerIndex)) return null;
    return previewMancalaLanding(state.pits, previewSourcePit, state.currentPlayerIndex);
  }, [state.phase, state.pits, state.currentPlayerIndex, previewSourcePit, canHumanInteractSide]);

  const previewPathSet = useMemo(
    () => new Set(activePreview?.path ?? []),
    [activePreview]
  );

  const handleSowPit = useCallback(
    async (pitIndex: number, side: MancalaSide) => {
      const cur = stateRef.current;
      if (cur.phase !== 'playing' || busy) return;
      if (!canHumanInteractSide(side)) return;
      if ((cur.pits[pitIndex] ?? 0) <= 0) return;

      const actor = cur.players[side];
      if (!actor) return;

      setHintPitIndex(null);
      setHintToast(null);
      setHoveredPit(null);
      setBusy(true);
      try {
        await onActionRef.current({
          type: 'SOW_PIT',
          playerId: actor.id,
          pitIndex,
        });
      } finally {
        setBusy(false);
      }
    },
    [busy, canHumanInteractSide]
  );

  // Strictly on-demand 💡 Gợi ý button (zero render-time AI)
  const handleRequestHint = useCallback(() => {
    const cur = stateRef.current;
    if (cur.phase !== 'playing') return;
    if (!canHumanInteractSide(cur.currentPlayerIndex)) return;

    const bestPit = findBestMancalaPit(cur);
    if (bestPit === null) return;

    const preview = previewMancalaLanding(cur.pits, bestPit, cur.currentPlayerIndex);
    const orderedRow = cur.currentPlayerIndex === bottomSide ? bottomPits : topPits;
    const displaySlot = orderedRow.indexOf(bestPit) + 1;

    soundManager.playBigHit();
    setHintPitIndex(bestPit);

    if (preview?.isExtraTurn) {
      setHintToast(`💡 Gợi ý: Rải hố số ${displaySlot} → ✨ Thêm lượt!`);
    } else if (preview?.isCapture) {
      setHintToast(`💡 Gợi ý: Rải hố số ${displaySlot} → 💥 Hốt +${preview.captureAmount} ngọc!`);
    } else {
      setHintToast(`💡 Gợi ý: Rải hố số ${displaySlot} (${cur.pits[bestPit]} viên)!`);
    }
  }, [bottomPits, bottomSide, canHumanInteractSide, topPits]);

  // Keyboard shortcuts 1..6 sow active player's pits (left -> right on bottom row, or active side in local)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key < '1' || e.key > '6') return;
      const cur = stateRef.current;
      if (cur.phase !== 'playing') return;
      const side = cur.currentPlayerIndex;
      if (!canHumanInteractSide(side)) return;
      const row = side === bottomSide ? bottomPits : topPits;
      const pitIdx = row[Number(e.key) - 1];
      if (pitIdx !== undefined && (cur.pits[pitIdx] ?? 0) > 0) {
        e.preventDefault();
        void handleSowPit(pitIdx, side);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bottomPits, bottomSide, canHumanInteractSide, handleSowPit, topPits]);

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

  const totalGems = state.settings.seedsPerPit * 12;
  const winThreshold = Math.floor(totalGems / 2) + 1;
  const bottomAvatar = getAvatarById(bottomPlayer?.avatarId ?? 'peach');
  const topAvatar = getAvatarById(topPlayer?.avatarId ?? 'bunny');
  const winnerPlayer = state.players.find((p) => p.id === state.winnerId);

  const bottomPct = Math.min(100, Math.round(((bottomPlayer?.score ?? 0) / winThreshold) * 100));
  const topPct = Math.min(100, Math.round(((topPlayer?.score ?? 0) / winThreshold) * 100));

  const renderPitButton = (pitIdx: number, side: MancalaSide, slotNumber: number) => {
    const count = state.pits[pitIdx] ?? 0;
    const isPlayable = canHumanInteractSide(side) && count > 0 && !busy;
    const isHinted = hintPitIndex === pitIdx;
    const isLandingTarget = activePreview?.landingIndex === pitIdx;
    const isCaptureVictim = activePreview?.isCapture && activePreview.oppositeIndex === pitIdx;
    const isOnPath = !isLandingTarget && previewPathSet.has(pitIdx);
    const isLastSown = state.lastPitIndex === pitIdx;
    const isLastLanded = state.lastLandingIndex === pitIdx;
    const isBottomRow = side === bottomSide;

    return (
      <button
        key={pitIdx}
        type="button"
        disabled={!isPlayable}
        onClick={() => void handleSowPit(pitIdx, side)}
        onMouseEnter={() => {
          if (isPlayable) setHoveredPit(pitIdx);
        }}
        onMouseLeave={() => {
          setHoveredPit((cur) => (cur === pitIdx ? null : cur));
        }}
        onFocus={() => {
          if (isPlayable) setHoveredPit(pitIdx);
        }}
        onBlur={() => {
          setHoveredPit((cur) => (cur === pitIdx ? null : cur));
        }}
        aria-label={`Hố ${slotNumber} ${isBottomRow ? 'hàng dưới' : 'hàng trên'}: ${count} viên ngọc${
          isHinted ? ', gợi ý tối ưu' : ''
        }`}
        className={`relative aspect-square w-full max-h-[84px] sm:max-h-[108px] [@media(min-height:520px)]:max-h-[128px] rounded-full border-2 flex items-center justify-center transition-all duration-150 select-none ${
          isHinted
            ? 'bg-[#1D3B2A] border-emerald-200 ring-[3px] ring-emerald-300 animate-pulse shadow-[0_0_22px_rgba(16,185,129,0.9)] z-10 scale-[1.04]'
            : isCaptureVictim
              ? 'bg-[#45121B] border-rose-300 ring-2 ring-rose-300 shadow-[0_0_16px_rgba(251,113,133,0.75)] z-10'
              : isLandingTarget
                ? 'bg-[#2C240B] border-emerald-300 ring-2 ring-emerald-300/90 shadow-[0_0_16px_rgba(52,211,153,0.65)] z-10'
                : isOnPath
                  ? 'bg-[#3A1C0B] border-amber-300/80 ring-1 ring-amber-200/70'
                  : isLastLanded
                    ? 'bg-[#351709] border-amber-300/80 shadow-inner'
                    : isLastSown
                      ? 'bg-[#250E05] border-amber-400/50 shadow-inner'
                      : isPlayable
                        ? 'bg-[#2A1006] border-amber-300/60 shadow-inner hover:border-amber-200 hover:bg-[#381709] active:scale-95'
                        : 'bg-[#230D05] border-amber-900/60 shadow-inner'
        } ${isPlayable ? 'cursor-pointer' : 'cursor-default'}`}
      >
        <PitGems count={count} seedOffset={pitIdx + 1} />

        {/* Crisp gem count pill */}
        <span
          className={`relative z-10 inline-flex min-w-[22px] sm:min-w-[26px] h-5 sm:h-6 items-center justify-center rounded-full px-1.5 text-xs sm:text-sm font-black tabular-nums leading-none border shadow ${
            count === 0
              ? 'bg-black/55 border-amber-900/50 text-amber-200/45'
              : isBottomRow
                ? 'bg-[#1E0A04]/90 border-amber-300/70 text-amber-100'
                : 'bg-[#12192A]/90 border-sky-300/70 text-sky-100'
          }`}
        >
          {count}
        </span>

        {/* Optimal hint badge */}
        {isHinted && (
          <span className="pointer-events-none absolute -top-1.5 -left-1 z-20 rounded-full bg-emerald-600 border border-emerald-200 px-1 py-0.5 text-[9px] leading-none font-black text-white shadow">
            💡
          </span>
        )}

        {/* Landing-pit preview glowing dot */}
        {isLandingTarget && (
          <span
            className="pointer-events-none absolute -top-1.5 -right-1 z-20 inline-flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-emerald-400 border-2 border-white text-[9px] font-black text-slate-950 shadow animate-bounce"
            title="Hố viên ngọc cuối rơi vào"
          >
            ●
          </span>
        )}

        {/* Capture preview badge on opposite pit */}
        {isCaptureVictim && activePreview && (
          <span className="pointer-events-none absolute -bottom-2 inset-x-0 z-20 flex justify-center">
            <span className="rounded-full bg-rose-600 border border-rose-200 px-1.5 py-0.5 text-[8.5px] font-black text-white whitespace-nowrap shadow">
              💥+{activePreview.captureAmount}
            </span>
          </span>
        )}
      </button>
    );
  };

  const renderStore = (storeIdx: number, side: MancalaSide, position: 'left' | 'right') => {
    const storePlayer = state.players[side];
    const count = state.pits[storeIdx] ?? 0;
    const isActiveSide = state.phase === 'playing' && state.currentPlayerIndex === side;
    const isLandingTarget = activePreview?.landingIndex === storeIdx;
    const isExtraPreview = isLandingTarget && activePreview?.isExtraTurn;
    const isOnPath = !isLandingTarget && previewPathSet.has(storeIdx);
    const isLastLanded = state.lastLandingIndex === storeIdx;
    const avatar = side === bottomSide ? bottomAvatar : topAvatar;

    return (
      <div
        aria-label={`Kho ${storePlayer?.name ?? ''}: ${count} viên ngọc`}
        className={`relative w-[56px] sm:w-[74px] [@media(min-height:520px)]:w-[92px] h-full rounded-[28px] border-2 flex flex-col items-center justify-between py-2 px-1 transition-all duration-150 overflow-hidden ${
          isExtraPreview
            ? 'bg-[#1A3B2A] border-emerald-200 ring-[3px] ring-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.8)]'
            : isLandingTarget
              ? 'bg-[#2C240B] border-emerald-300 ring-2 ring-emerald-300'
              : isOnPath || isLastLanded
                ? 'bg-[#361708] border-amber-300/85 shadow-inner'
                : position === 'right'
                  ? `bg-[#240D05] ${isActiveSide ? 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.35)]' : 'border-amber-300/50'} shadow-inner`
                  : `bg-[#1C1217] ${isActiveSide ? 'border-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.35)]' : 'border-sky-300/45'} shadow-inner`
        }`}
      >
        <PitGems count={count} seedOffset={storeIdx + 5} isStore />

        <div className="relative z-10 flex flex-col items-center">
          <span className="text-xs sm:text-sm leading-none">
            {storePlayer?.isBot ? '🤖' : avatar.emoji}
          </span>
          <span
            className={`mt-0.5 text-[8.5px] sm:text-[9.5px] font-black uppercase tracking-wide ${
              position === 'right' ? 'text-amber-200' : 'text-sky-200'
            }`}
          >
            KHO
          </span>
        </div>

        <div className="relative z-10 flex flex-col items-center">
          {isExtraPreview && (
            <span className="mb-1 rounded-full bg-emerald-400 border border-white px-1.5 py-0.5 text-[8px] font-black text-slate-950 whitespace-nowrap shadow animate-bounce">
              ✨+Lượt
            </span>
          )}
          <span
            className={`inline-flex min-w-[34px] sm:min-w-[42px] h-8 sm:h-10 items-center justify-center rounded-2xl border px-1.5 text-lg sm:text-2xl font-black tabular-nums leading-none shadow-md ${
              position === 'right'
                ? 'bg-[#1A0903]/92 border-amber-300/80 text-amber-200'
                : 'bg-[#0F172A]/92 border-sky-300/80 text-sky-200'
            }`}
          >
            {count}
          </span>
        </div>
      </div>
    );
  };

  return (
    <GameChromeV3
      preset="wood_royal"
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
          <span className="text-sm">💎</span>
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-amber-100 truncate">
            Mancala Kalah 6×2
          </span>
          <span className="rounded-full bg-amber-500/30 border border-amber-300/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 shrink-0 tabular-nums">
            Ván {state.roundNumber} · {bottomPlayer?.score ?? 0}–{topPlayer?.score ?? 0}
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
        {/* LEFT / CENTER: Carved Mahogany & Gemstone Kalah Board */}
        <section
          data-ui-slot="board"
          data-ui-label="Bàn Gỗ Mancala Kalah"
          className="relative flex-1 min-w-0 h-full flex flex-col items-center justify-center rounded-2xl bg-[#271006]/92 border border-amber-300/35 p-1.5 sm:p-3 overflow-hidden"
        >
          {/* 1.4s Callout Ribbon for Extra Turn / Capture */}
          {callout && (
            <div className="pointer-events-none absolute top-2 inset-x-0 z-20 flex justify-center px-2">
              <div
                className={`rounded-full border-2 px-3.5 py-1 text-xs font-black tracking-wide shadow-xl ${
                  callout.tone === 'rose'
                    ? 'bg-rose-950/95 border-rose-300 text-rose-100'
                    : 'bg-amber-950/95 border-amber-300 text-amber-100'
                }`}
              >
                {callout.text}
              </div>
            </div>
          )}

          {/* On-demand Hint Toast */}
          {!callout && hintToast && (
            <div className="pointer-events-none absolute top-2 inset-x-0 z-20 flex justify-center px-2">
              <div className="rounded-full bg-emerald-950/95 border border-emerald-300/85 px-3 py-1 text-[11px] font-black text-emerald-100 shadow-lg">
                {hintToast}
              </div>
            </div>
          )}

          {/* Top side header strip */}
          <div className="w-full max-w-[740px] flex items-center justify-between gap-2 px-3 pb-1 text-[10px] sm:text-xs font-extrabold">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 border whitespace-nowrap max-w-[155px] sm:max-w-[240px] shrink-0 ${
                state.phase === 'playing' && state.currentPlayerIndex === topSide
                  ? 'bg-sky-500/30 border-sky-300 text-sky-100'
                  : 'bg-black/35 border-white/10 text-sky-200/75'
              }`}
            >
              <span className="shrink-0">{topPlayer?.isBot ? '🤖' : topAvatar.emoji}</span>
              <span className="truncate min-w-0">{topPlayer?.name}</span>
              {state.phase === 'playing' && state.currentPlayerIndex === topSide && (
                <span className="text-sky-200 shrink-0">• Đang đi</span>
              )}
            </span>
            <span className="text-amber-200/70 text-[9.5px] sm:text-[10.5px] font-bold whitespace-nowrap truncate">
              ← Rải ngược chiều kim đồng hồ
            </span>
          </div>

          {/* Mahogany Carved Wooden Tray */}
          <div
            className="w-full max-w-[740px] flex-1 max-h-[210px] sm:max-h-[235px] [@media(min-height:520px)]:max-h-[320px] rounded-[30px] bg-gradient-to-b from-[#743817] via-[#59270E] to-[#3F1908] border-[3px] border-amber-300/65 p-2 sm:p-3 shadow-2xl flex items-stretch gap-1.5 sm:gap-2.5"
            role="grid"
            aria-label="Bàn cờ Mancala Kalah 6×2"
          >
            {/* Left Flanking Treasure Store (Top Player's Kho) */}
            {renderStore(leftStoreIdx, topSide, 'left')}

            {/* Center 2x6 Recessed Pit Matrix */}
            <div className="flex-1 min-w-0 flex flex-col justify-center gap-2 sm:gap-3.5 py-0.5">
              {/* Top Row (Opponent / Top Player's 6 Pits) */}
              <div className="grid grid-cols-6 gap-1 sm:gap-2 items-center justify-items-center">
                {topPits.map((pitIdx, colIdx) =>
                  renderPitButton(pitIdx, topSide, colIdx + 1)
                )}
              </div>

              {/* Subtle decorative carved wood divider groove */}
              <div className="h-[2px] w-full rounded-full bg-gradient-to-r from-transparent via-amber-200/30 to-transparent" />

              {/* Bottom Row (My / Bottom Player's 6 Pits) */}
              <div className="grid grid-cols-6 gap-1 sm:gap-2 items-center justify-items-center">
                {bottomPits.map((pitIdx, colIdx) =>
                  renderPitButton(pitIdx, bottomSide, colIdx + 1)
                )}
              </div>
            </div>

            {/* Right Flanking Treasure Store (My / Bottom Player's Kho) */}
            {renderStore(rightStoreIdx, bottomSide, 'right')}
          </div>

          {/* Bottom side header strip */}
          <div className="w-full max-w-[740px] flex items-center justify-between gap-2 px-3 pt-1 text-[10px] sm:text-xs font-extrabold">
            <span className="text-amber-200/70 text-[9.5px] sm:text-[10.5px] font-bold whitespace-nowrap truncate">
              Rải sang phải vào Kho của bạn →
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 border whitespace-nowrap max-w-[155px] sm:max-w-[240px] shrink-0 ${
                state.phase === 'playing' && state.currentPlayerIndex === bottomSide
                  ? 'bg-amber-500/35 border-amber-300 text-amber-100'
                  : 'bg-black/35 border-white/10 text-amber-200/75'
              }`}
            >
              <span className="shrink-0">{bottomAvatar.emoji}</span>
              <span className="truncate min-w-0">{bottomPlayer?.name}</span>
              {state.phase === 'playing' && state.currentPlayerIndex === bottomSide && (
                <span className="text-emerald-200 shrink-0">• Lượt bạn</span>
              )}
            </span>
          </div>

          {/* Floating couple reactions */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-2">
              {floatingReactions.map((ev) => (
                <div
                  key={ev.id}
                  className="animate-bounce rounded-full bg-slate-950/92 border border-amber-300/55 px-2.5 py-1 text-base shadow-lg"
                >
                  {ev.emoji}
                </div>
              ))}
            </div>
          )}

          {/* Game Over Overlay */}
          {state.phase === 'game_over' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1A0A04]/86 p-3">
              <div className="w-full max-w-sm rounded-2xl bg-[#38170A] border-2 border-amber-300/65 p-4 text-center shadow-2xl">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/60 text-amber-200 mx-auto mb-1">
                  <Trophy className="h-6 w-6" />
                </div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  {winnerPlayer
                    ? `🏆 ${winnerPlayer.name} Chiến Thắng!`
                    : '🤝 Hòa Cân Tài Cân Sức!'}
                </h2>
                <p className="mt-1 text-xs text-amber-100/90 font-semibold">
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
                      <div className="text-[11px] font-extrabold text-white truncate">
                        {p.name}
                      </div>
                      <div className="text-base font-black text-amber-200 tabular-nums">
                        💎 {p.score} ngọc
                      </div>
                      <div className="text-[10px] text-amber-100/80">
                        ✨{p.extraTurns} thêm lượt · 💥{p.captures} hốt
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
                    Chơi Ván Mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT CONTROLS: Treasure Scoreboard, On-Demand 💡 Gợi ý, Quick Footer */}
        <aside
          data-ui-slot="controls"
          data-ui-label="Bảng Ngọc & Điều Khiển"
          className="w-[228px] sm:w-[272px] lg:w-[304px] shrink-0 h-full flex flex-col gap-1 [@media(min-height:520px)]:gap-1.5 pb-0 [@media(min-height:520px)]:pb-11 min-h-0 overflow-hidden"
        >
          {/* Dual Treasure Kho Scoreboard Card */}
          <div className="rounded-xl bg-[#271006]/95 border border-amber-300/35 px-2 py-1 [@media(min-height:520px)]:py-1.5 space-y-0.5 [@media(min-height:520px)]:space-y-1 shrink-0">
            {/* Bottom / My Player */}
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="font-extrabold text-amber-100 truncate">
                {bottomAvatar.emoji} {bottomPlayer?.name ?? 'Bạn'}
              </span>
              <span className="font-black text-amber-300 tabular-nums shrink-0">
                💎 {bottomPlayer?.score ?? 0}/{winThreshold}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex-1 h-1.5 rounded-full bg-black/45 overflow-hidden">
                <div
                  style={{ width: `${bottomPct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-300 transition-all duration-200"
                />
              </div>
              <span className="text-[9.5px] font-bold text-amber-200/90 tabular-nums shrink-0">
                ✨{bottomPlayer?.extraTurns ?? 0} 💥{bottomPlayer?.captures ?? 0}
              </span>
            </div>

            {/* Top / Rival Player */}
            <div className="pt-0.5 border-t border-white/10 flex items-center justify-between gap-1 text-[10.5px]">
              <span className="font-bold text-sky-200 truncate">
                {topPlayer?.isBot ? '🤖' : topAvatar.emoji} {topPlayer?.name}
              </span>
              <span className="font-black text-sky-200 tabular-nums shrink-0">
                💎 {topPlayer?.score ?? 0}/{winThreshold}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex-1 h-1.5 rounded-full bg-black/45 overflow-hidden">
                <div
                  style={{ width: `${topPct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-200"
                />
              </div>
              <span className="text-[9.5px] font-bold text-sky-200/85 tabular-nums shrink-0">
                ✨{topPlayer?.extraTurns ?? 0} 💥{topPlayer?.captures ?? 0}
              </span>
            </div>
          </div>

          {/* Active Turn & Match Wins Pill */}
          <div className="rounded-xl bg-[#271006]/95 border border-amber-300/25 px-2 py-1 flex items-center justify-between gap-1 text-[10px] font-bold shrink-0">
            <span className="text-amber-100 truncate">
              {state.phase === 'game_over'
                ? '🏁 Kết thúc ván'
                : isMyInteractiveTurn
                  ? `🎯 Lượt ${activePlayer?.name}`
                  : `⏳ ${activePlayer?.name} đang đi...`}
            </span>
            <span className="text-amber-200/90 tabular-nums shrink-0">
              🏆 {state.matchWins[bottomPlayer?.id ?? ''] ?? 0}–
              {state.matchWins[topPlayer?.id ?? ''] ?? 0}
            </span>
          </div>

          {/* On-Demand 💡 Gợi ý Button (zero render-time AI) */}
          <button
            type="button"
            disabled={!isMyInteractiveTurn || busy}
            onClick={handleRequestHint}
            className="h-8 [@media(min-height:520px)]:h-9 shrink-0 rounded-xl bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/75 text-emerald-50 text-[11px] font-black inline-flex items-center justify-center px-2.5 transition active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap shadow"
            title="Phân tích Alpha-Beta tìm hố rải tối ưu nhất"
          >
            💡 Gợi ý nước đi
          </button>

          {/* Tall-screen Tactical Legend Card (hidden on short viewports so 844x390 & 667x375 stay roomy) */}
          <div className="hidden [@media(min-height:520px)]:flex flex-col gap-1 rounded-xl bg-[#271006]/90 border border-amber-300/25 px-2.5 py-2 text-[10.5px] text-amber-100/90 shrink-0">
            <div className="font-black text-amber-200">💎 Mẹo Chơi Kalah</div>
            <div>• Viên cuối rơi vào <strong>Kho</strong> của mình → <strong>✨ Thêm lượt!</strong></div>
            <div>• Viên cuối rơi vào <strong>hố trống</strong> bên mình → <strong>💥 Hốt trọn hố đối diện!</strong></div>
            <div className="text-emerald-200/90">• Di chuột lên hố hoặc bấm phím <strong>1–6</strong> để rải nhanh!</div>
          </div>

          {/* Status & Quick Footer */}
          <div className="flex-1 min-h-0 flex flex-col justify-between rounded-xl bg-[#271006]/95 border border-amber-300/25 px-2 py-1 [@media(min-height:520px)]:py-1.5 overflow-hidden">
            <p
              className="shrink-0 min-h-[16px] text-[10.5px] font-semibold text-amber-100/90 leading-snug truncate"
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
                className="flex-1 h-6 [@media(min-height:520px)]:h-7 inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[10.5px] font-bold text-amber-100 hover:bg-white/20 transition cursor-pointer"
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
          <div className="flex h-full max-h-[340px] w-72 flex-col rounded-2xl bg-[#271006] border border-amber-300/40 p-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-amber-300/20">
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
                <div className="text-center text-amber-200/65 py-6">
                  Cùng rải ngọc gom đầy Kho Kalah nhé! 💎
                </div>
              ) : (
                snapshot.chat.slice(-20).map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-black/35 px-2 py-1">
                    <span className="font-bold text-amber-300">{msg.senderName}: </span>
                    <span className="text-amber-50">{msg.text}</span>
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
                className="flex-1 rounded-lg bg-black/40 border border-amber-300/30 px-2.5 py-1.5 text-xs text-white placeholder:text-amber-200/50 focus:outline-none focus:border-amber-200"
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
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#271006] border border-amber-300/45 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-amber-300/20">
              <h3 className="text-sm font-black text-amber-100">
                💎 Luật Chơi Mancala Kalah 6×2
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-white/10 p-1 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-amber-100/90 leading-relaxed">
              <li>
                • Bàn cờ gồm <strong>12 hố nhỏ</strong> (mỗi bên 6 hố, ban đầu 4 viên ngọc/hố ={' '}
                <strong>48 ngọc</strong>) và <strong>2 Kho lớn</strong> ở hai đầu.
              </li>
              <li>
                • Tới lượt, chọn 1 hố bên bạn để bốc toàn bộ ngọc và <strong>rải ngược chiều kim đồng hồ</strong>{' '}
                (mỗi hố 1 viên, bỏ qua Kho của đối thủ).
              </li>
              <li>
                • <strong>✨ Thêm Lượt</strong>: Nếu viên ngọc cuối cùng rơi đúng vào{' '}
                <strong>Kho của bạn</strong>, bạn được đi thêm 1 lượt nữa!
              </li>
              <li>
                • <strong>💥 Hốt Trọn Kho</strong>: Nếu viên cuối rơi vào 1{' '}
                <strong>hố trống bên bạn</strong> và hố đối diện có ngọc, bạn hốt trọn cả viên đó lẫn
                toàn bộ ngọc hố đối diện vào Kho của mình!
              </li>
              <li>
                • Khi 1 bên hết sạch ngọc trên 6 hố, bên kia gom toàn bộ ngọc còn lại về Kho mình.
                Ai nhiều ngọc hơn (từ <strong>{winThreshold} viên</strong> trở lên) sẽ thắng!
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-amber-300 to-emerald-300 py-2 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Đã hiểu — Rải ngọc ngay! 💎
            </button>
          </div>
        </div>
      )}
    </GameChromeV3>
  );
}
