import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import confetti from 'canvas-confetti';
import {
  REACTION_EMOJIS,
  getAvatarById,
  type ReactionEmoji,
  type RoomSnapshot,
  type TransportMode,
} from '@couple-games/shared';
import {
  LANTERN_COLORS,
  LANTERN_COLOR_ORDER,
  LANTERN_MAX_CUSTOM_WISH_LEN,
  LANTERN_THEME_META,
  LANTERN_THEME_ORDER,
  LANTERN_WISHES,
  type LanternColorId,
  type LanternSkyAction,
  type LanternSkyState,
  type LanternTheme,
  type SkyLanternItem,
} from '../../../../../packages/shared/src/games/lanternsky/index';
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Edit3,
  Heart,
  HelpCircle,
  Home,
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
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface LanternSkyGameProps {
  snapshot?: RoomSnapshot;
  state: LanternSkyState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: LanternSkyAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

/** Deterministic starry sky coordinates for crisp Hoi An twilight canvas */
const SKY_STARS: readonly { x: number; y: number; r: number; opacity: number }[] = [
  { x: 42, y: 34, r: 1.5, opacity: 0.9 },
  { x: 96, y: 68, r: 1.1, opacity: 0.65 },
  { x: 148, y: 26, r: 1.8, opacity: 0.95 },
  { x: 205, y: 58, r: 1.2, opacity: 0.7 },
  { x: 264, y: 30, r: 1.4, opacity: 0.8 },
  { x: 320, y: 74, r: 1.0, opacity: 0.55 },
  { x: 378, y: 28, r: 1.7, opacity: 0.92 },
  { x: 432, y: 62, r: 1.2, opacity: 0.72 },
  { x: 486, y: 36, r: 1.5, opacity: 0.85 },
  { x: 540, y: 80, r: 1.1, opacity: 0.6 },
  { x: 598, y: 32, r: 1.6, opacity: 0.88 },
  { x: 646, y: 66, r: 1.1, opacity: 0.68 },
  { x: 756, y: 44, r: 1.4, opacity: 0.84 },
  { x: 78, y: 124, r: 1.1, opacity: 0.58 },
  { x: 174, y: 112, r: 1.3, opacity: 0.72 },
  { x: 292, y: 130, r: 1.0, opacity: 0.5 },
  { x: 412, y: 118, r: 1.4, opacity: 0.74 },
  { x: 518, y: 126, r: 1.1, opacity: 0.58 },
  { x: 628, y: 116, r: 1.3, opacity: 0.7 },
  { x: 734, y: 128, r: 1.2, opacity: 0.65 },
  { x: 126, y: 178, r: 1.0, opacity: 0.45 },
  { x: 244, y: 192, r: 1.2, opacity: 0.55 },
  { x: 356, y: 170, r: 1.1, opacity: 0.5 },
  { x: 468, y: 186, r: 1.2, opacity: 0.55 },
  { x: 576, y: 174, r: 1.0, opacity: 0.48 },
  { x: 690, y: 184, r: 1.1, opacity: 0.52 },
];

export function LanternSkyGame({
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
}: LanternSkyGameProps) {
  const [selectedColor, setSelectedColor] = useState<LanternColorId>('gold');
  const [selectedWishId, setSelectedWishId] = useState<string>(state.wishChoices[0]?.id ?? '');
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customWish, setCustomWish] = useState('');
  const [inspectedLanternId, setInspectedLanternId] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const prevPhaseRef = useRef(state.phase);
  const prevRoundRef = useRef(state.currentRound);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);
  const isHost = !snapshot || snapshot.hostId === myPlayerId;

  // Determine active crafting player (hotseat alternates cleanly; online uses myPlayerId)
  const craftingPlayer = useMemo(() => {
    if (isLocalHotseat) {
      return (
        state.players.find((p) => state.roundSubmissions[p.id] === undefined) ??
        state.players[0] ??
        null
      );
    }
    return state.players.find((p) => p.id === myPlayerId) ?? state.players[0] ?? null;
  }, [isLocalHotseat, state.players, state.roundSubmissions, myPlayerId]);

  const hasCraftingPlayerSubmitted = Boolean(
    craftingPlayer && state.roundSubmissions[craftingPlayer.id] !== undefined
  );

  const canRelease =
    state.phase === 'crafting' &&
    Boolean(craftingPlayer) &&
    !craftingPlayer?.isBot &&
    !hasCraftingPlayerSubmitted &&
    (!isCustomMode || customWish.trim().length > 0);

  // Sync default wish choice whenever a new round or new crafting player begins
  useEffect(() => {
    const firstId = state.wishChoices[0]?.id ?? '';
    if (
      state.currentRound !== prevRoundRef.current ||
      !state.wishChoices.some((w) => w.id === selectedWishId)
    ) {
      setSelectedWishId(firstId);
      setIsCustomMode(false);
      setCustomWish('');
      setInspectedLanternId(null);
      prevRoundRef.current = state.currentRound;
    }
  }, [state.currentRound, state.wishChoices, selectedWishId]);

  // Reset crafting selections cleanly between hotseat players inside same round
  const submittedCount = Object.keys(state.roundSubmissions).length;
  useEffect(() => {
    if (isLocalHotseat && state.phase === 'crafting') {
      setSelectedWishId(state.wishChoices[0]?.id ?? '');
      setSelectedColor(submittedCount % 2 === 0 ? 'gold' : 'crimson');
      setIsCustomMode(false);
      setCustomWish('');
    }
  }, [isLocalHotseat, submittedCount, state.phase, state.wishChoices]);

  // Audio & golden festival confetti reactions on sky_glow & Centennial #100 finale
  useEffect(() => {
    if (state.phase === 'sky_glow' && prevPhaseRef.current !== 'sky_glow') {
      const summary = state.lastRoundSummary;
      if (summary?.colorMatched && summary?.themeMatched) {
        soundManager.playBigHit();
        triggerHaptic('success');
      } else {
        soundManager.playCorrect();
        triggerHaptic('success');
      }
      confetti({
        particleCount: summary?.colorMatched || summary?.themeMatched ? 65 : 35,
        spread: 70,
        origin: { y: 0.45 },
        colors: ['#FDE047', '#FB7185', '#F59E0B', '#A855F7', '#2DD4BF'],
      });
    } else if (state.phase === 'game_over' && prevPhaseRef.current !== 'game_over') {
      soundManager.playWin();
      triggerHaptic('success');
      confetti({
        particleCount: 110,
        spread: 95,
        origin: { y: 0.48 },
        colors: ['#FDE047', '#F59E0B', '#FB7185', '#C084FC', '#2DD4BF'],
      });
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.lastRoundSummary]);

  const errorToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      if (errorToastTimerRef.current !== null) {
        window.clearTimeout(errorToastTimerRef.current);
        errorToastTimerRef.current = null;
      }
    };
  }, []);

  // Dismiss rules modal, chat drawer, or inspected lantern popup cleanly on Escape
  useEffect(() => {
    if (!showRules && !showChat && !inspectedLanternId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showRules) setShowRules(false);
        else if (showChat) setShowChat(false);
        else if (inspectedLanternId) setInspectedLanternId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRules, showChat, inspectedLanternId]);

  const showTempError = useCallback((msg: string) => {
    setErrorToast(msg);
    if (errorToastTimerRef.current !== null) {
      window.clearTimeout(errorToastTimerRef.current);
    }
    errorToastTimerRef.current = window.setTimeout(() => {
      errorToastTimerRef.current = null;
      setErrorToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  }, []);

  const dispatchAction = useCallback(
    async (action: LanternSkyAction) => {
      try {
        const res = await onAction(action);
        if (res && !res.ok && res.error) {
          soundManager.playAlert();
          showTempError(res.error);
        }
      } catch (err) {
        showTempError(err instanceof Error ? err.message : 'Không thể thực hiện thao tác.');
      }
    },
    [onAction, showTempError]
  );

  const handleReleaseLantern = useCallback(() => {
    if (!canRelease || !craftingPlayer) return;
    soundManager.playCard();
    triggerHaptic('medium');
    void dispatchAction({
      type: 'RELEASE_LANTERN',
      playerId: craftingPlayer.id,
      colorId: selectedColor,
      wishId: isCustomMode ? undefined : selectedWishId || state.wishChoices[0]?.id,
      customWish: isCustomMode ? customWish.trim() : undefined,
    });
  }, [
    canRelease,
    craftingPlayer,
    selectedColor,
    isCustomMode,
    selectedWishId,
    state.wishChoices,
    customWish,
    dispatchAction,
  ]);

  const handleNextRound = useCallback(() => {
    if (state.phase !== 'sky_glow') return;
    soundManager.playStone();
    triggerHaptic('light');
    void dispatchAction({
      type: 'NEXT_ROUND',
      playerId: craftingPlayer?.id ?? myPlayerId,
    });
  }, [state.phase, craftingPlayer, myPlayerId, dispatchAction]);

  const handleChangeTheme = useCallback(
    (theme: LanternTheme) => {
      if (state.theme === theme) return;
      soundManager.playStone();
      triggerHaptic('light');
      void dispatchAction({
        type: 'CHANGE_THEME',
        playerId: myPlayerId,
        theme,
      });
    },
    [state.theme, myPlayerId, dispatchAction]
  );

  const handleRematch = useCallback(() => {
    soundManager.playCardDeal();
    triggerHaptic('medium');
    void dispatchAction({
      type: 'REMATCH',
      playerId: myPlayerId,
      theme: state.theme,
    });
  }, [myPlayerId, state.theme, dispatchAction]);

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

  const themeMeta = LANTERN_THEME_META[state.theme];
  const totalLanternTarget = Math.max(1, state.totalRounds * Math.max(1, state.players.length));
  const combinedPoints = state.players.reduce((sum, p) => sum + p.score, 0);
  const chatMessages = snapshot?.chat ?? [];

  const inspectedLantern: SkyLanternItem | null = useMemo(() => {
    if (!inspectedLanternId) return null;
    return state.skyLanterns.find((l) => l.id === inspectedLanternId) ?? null;
  }, [inspectedLanternId, state.skyLanterns]);

  return (
    <GameChromeV3
      preset="neon_arena"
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
            <span aria-hidden="true">🏮</span>
            <span className="hidden min-[760px]:inline">Đèn Trời Ước Nguyện #100</span>
            <span className="min-[760px]:hidden">Đèn Trời #100</span>
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/30 text-amber-100 border border-amber-300/50 shrink-0">
            Vòng {state.currentRound}/{state.totalRounds}
          </span>
        </>
      }
      centerSlot={
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold min-w-0">
          {state.phase === 'crafting' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[10px] font-black shadow-xs truncate">
              <span>{craftingPlayer ? getAvatarById(craftingPlayer.avatarId).emoji : '🏮'}</span>
              <span className="truncate">
                {hasCraftingPlayerSubmitted ? (
                  'Chờ nửa kia...'
                ) : craftingPlayer ? (
                  <>
                    {craftingPlayer.name}
                    <span className="hidden min-[760px]:inline"> viết ước nguyện</span>
                    <span className="min-[760px]:hidden"> viết ước</span>
                  </>
                ) : (
                  'Thắp đèn ước'
                )}
              </span>
            </span>
          ) : state.phase === 'sky_glow' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300 text-amber-100 text-[10px] font-black shrink-0">
              <span>✨</span>
              <span>Ngắm Trời Đèn ({state.skyLanterns.length}/{totalLanternTarget})</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-indigo-950 text-[10px] font-black shrink-0">
              <Crown className="w-3 h-3" />
              <span>Kỷ Niệm #100</span>
            </span>
          )}
          <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-indigo-100 text-[10px] font-bold shrink-0">
            <span>{themeMeta.emoji}</span>
            <span>{themeMeta.shortLabel}</span>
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
            title="Luật lễ hội"
            aria-label="Xem luật Đêm Hội Đèn Trời 100"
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
      {/* Lightweight lantern float animation without layout shift */}
      <style>{`
        @keyframes lsFloat {
          0%, 100% { transform: translate(-50%, -50%) translateY(0px); }
          50% { transform: translate(-50%, -50%) translateY(-5px); }
        }
      `}</style>

      <div className="flex-1 min-h-0 w-full flex flex-row gap-1.5 sm:gap-2.5 p-1.5 sm:p-2.5 [@media(max-height:460px)]:p-1.5 [@media(max-height:460px)]:gap-1.5 overflow-hidden">
        {/* LEFT COLUMN: HOI AN STARRY NIGHT SKY STAGE + CRAFTING DOCK + SIBLING CONTROLS */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 sm:gap-2 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          <section
            data-ui-slot="board"
            className="flex-1 min-h-0 flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 overflow-hidden"
          >
            {/* HOI AN STARRY NIGHT SKY LANTERN STAGE */}
            <div
              data-lantern-stage="sky"
              className="relative flex-1 min-h-0 rounded-2xl border-2 border-indigo-400/55 shadow-lg overflow-hidden select-none"
              style={{
                background: 'linear-gradient(180deg, #0B1026 0%, #17184B 56%, #2C1E4A 100%)',
              }}
            >
              {/* FULL-BLEED TWILIGHT SKY + MOON + STARS + HOI AN PAGODA SILHOUETTE SVG */}
              <svg
                viewBox="0 0 800 380"
                preserveAspectRatio="xMidYMid slice"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="lsSkyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#090D21" />
                    <stop offset="55%" stopColor="#17184B" />
                    <stop offset="88%" stopColor="#2C1E4A" />
                    <stop offset="100%" stopColor="#3B1D4A" />
                  </linearGradient>
                  <radialGradient id="lsMoonGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.45" />
                    <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="lsRiverGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#1C153A" stopOpacity="0.92" />
                    <stop offset="100%" stopColor="#0B0E22" stopOpacity="0.98" />
                  </linearGradient>
                </defs>

                <rect width="800" height="380" fill="url(#lsSkyGrad)" />

                {/* Twinkling stars */}
                {SKY_STARS.map((star, idx) => (
                  <circle
                    key={idx}
                    cx={star.x}
                    cy={star.y}
                    r={star.r}
                    fill={idx % 3 === 0 ? '#FEF08A' : '#E0E7FF'}
                    opacity={star.opacity}
                  />
                ))}

                {/* Glowing Crescent Moon */}
                <circle cx="718" cy="58" r="56" fill="url(#lsMoonGlow)" />
                <circle cx="718" cy="58" r="22" fill="#FEF08A" />
                <circle cx="727" cy="52" r="19" fill="#101336" />

                {/* Distant hills */}
                <path
                  d="M0 322 Q130 272 280 308 T560 296 T800 315 L800 380 L0 380 Z"
                  fill="#151234"
                  opacity="0.9"
                />
                {/* Foreground Hoi An Pagoda & Rooftop Silhouette */}
                <path
                  d="M0 342 L72 342 L80 326 L104 326 L112 342 L210 342 L218 329 L246 329 L254 342 L542 342 L552 325 L576 325 L584 312 L614 312 L622 325 L646 325 L656 342 L800 342 L800 380 L0 380 Z"
                  fill="#0D0B24"
                />
                {/* Pagoda Spire & Warm Windows */}
                <polygon points="599,296 588,312 610,312" fill="#0D0B24" />
                <rect x="594" y="317" width="10" height="7" rx="1.5" fill="#FBBF24" opacity="0.8" />
                <rect x="88" y="331" width="8" height="6" rx="1" fill="#FB923C" opacity="0.7" />
                <rect x="228" y="333" width="8" height="5" rx="1" fill="#FDE047" opacity="0.65" />

                {/* Hoai River Reflection Shimmer */}
                <rect x="0" y="346" width="800" height="34" fill="url(#lsRiverGrad)" />
                <ellipse cx="180" cy="360" rx="34" ry="2" fill="#FBBF24" opacity="0.24" />
                <ellipse cx="420" cy="364" rx="46" ry="2.2" fill="#FB7185" opacity="0.22" />
                <ellipse cx="620" cy="358" rx="38" ry="2" fill="#FDE047" opacity="0.28" />
                <ellipse cx="718" cy="366" rx="28" ry="2" fill="#FEF08A" opacity="0.3" />
              </svg>

              {/* TOP-LEFT CENTENNIAL BADGE & LANTERN COUNTER (grouped top-left to stay 100% clear of viewport-centered toasts & bottom sky_glow ribbon) */}
              <div className="relative z-20 flex items-center justify-start gap-1.5 px-2 py-1.5 sm:px-3 sm:py-2 pointer-events-none">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-950/90 border border-amber-300/60 text-amber-200 text-[10px] sm:text-[11px] font-black shadow-sm shrink-0">
                  <span>👑</span>
                  <span className="hidden min-[760px]:inline">#100 · Đêm Hội Đèn Trời</span>
                  <span className="min-[760px]:hidden">#100 · Hội An</span>
                </span>
                <span
                  data-lantern-count={state.skyLanterns.length}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-950/90 border border-indigo-300/50 text-amber-100 text-[10px] sm:text-[11px] font-black shadow-sm shrink-0"
                >
                  <span>🏮</span>
                  <span>
                    {state.skyLanterns.length}/{totalLanternTarget}
                  </span>
                </span>
              </div>

              {/* ALL RELEASED GLOWING PAPER SKY LANTERNS */}
              <div className="absolute inset-0 z-10 overflow-hidden">
                {state.skyLanterns.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center px-4">
                    <div className="rounded-2xl bg-indigo-950/85 border border-amber-300/45 px-3.5 py-2 sm:px-4 sm:py-2.5 text-center max-w-sm shadow-md">
                      <div className="text-lg sm:text-xl leading-none mb-1">🏮✨🏮</div>
                      <p className="text-[11px] sm:text-xs font-extrabold text-amber-100 leading-snug">
                        Bầu trời sao Hội An đang chờ ngọn đèn ước nguyện đầu tiên của hai bạn bay lên!
                      </p>
                    </div>
                  </div>
                ) : (
                  state.skyLanterns.map((lantern, idx) => {
                    const colorMeta = LANTERN_COLORS[lantern.colorId] ?? LANTERN_COLORS.gold;
                    const isLatestRound = lantern.roundNumber === state.currentRound;
                    const isSelected = inspectedLanternId === lantern.id;
                    const baseSize = Math.round(34 * lantern.scale);
                    return (
                      <button
                        key={lantern.id}
                        type="button"
                        data-sky-lantern={lantern.id}
                        aria-pressed={isSelected}
                        aria-label={`Xem lời ước đèn trời của ${lantern.playerName} vòng ${lantern.roundNumber}: ${lantern.wishText}`}
                        onClick={() => {
                          soundManager.playStone();
                          setInspectedLanternId((curr) =>
                            curr === lantern.id ? null : lantern.id
                          );
                        }}
                        title={`${lantern.playerName}: ${lantern.wishText}`}
                        className="absolute group flex flex-col items-center cursor-pointer focus:outline-none"
                        style={{
                          left: `${lantern.xPct}%`,
                          top: `${lantern.yPct}%`,
                          animation: `lsFloat ${3.2 + (idx % 4) * 0.55}s ease-in-out ${(idx % 5) * 0.35}s infinite`,
                          zIndex: isSelected ? 30 : isLatestRound ? 20 : 12,
                        }}
                      >
                        {/* Paper Lantern SVG with Radiant Flame Core */}
                        <div
                          className="relative flex items-center justify-center transition-transform group-hover:scale-110"
                          style={{
                            transform: `rotate(${lantern.tiltDeg}deg)`,
                            filter: `drop-shadow(0 0 ${isLatestRound ? 12 : 7}px ${colorMeta.glowHex})`,
                          }}
                        >
                          <svg
                            width={baseSize}
                            height={Math.round(baseSize * 1.24)}
                            viewBox="0 0 40 50"
                            aria-hidden="true"
                          >
                            <defs>
                              <linearGradient
                                id={`lg_${lantern.id}`}
                                x1="0%"
                                y1="0%"
                                x2="0%"
                                y2="100%"
                              >
                                <stop offset="0%" stopColor={colorMeta.topHex} />
                                <stop offset="70%" stopColor={colorMeta.bodyHex} />
                                <stop offset="100%" stopColor="#FEF08A" />
                              </linearGradient>
                            </defs>
                            {/* Paper body */}
                            <path
                              d="M9 9 Q20 3 31 9 L35 28 Q35 38 27 42 L13 42 Q5 38 5 28 Z"
                              fill={`url(#lg_${lantern.id})`}
                              stroke={isLatestRound || isSelected ? '#FEF08A' : 'rgba(255,255,255,0.45)'}
                              strokeWidth={isLatestRound || isSelected ? '1.8' : '1'}
                            />
                            {/* Bamboo ribs */}
                            <path
                              d="M15 8 Q13 25 16 42 M25 8 Q27 25 24 42"
                              stroke="rgba(120,40,10,0.28)"
                              strokeWidth="0.9"
                              fill="none"
                            />
                            {/* Warm inner flame */}
                            <ellipse cx="20" cy="36" rx="5.5" ry="6.5" fill="#FEF9C3" opacity="0.92" />
                            <ellipse cx="20" cy="38" rx="2.6" ry="3.6" fill="#F59E0B" />
                            {/* Bottom ring */}
                            <ellipse
                              cx="20"
                              cy="42"
                              rx="7"
                              ry="1.8"
                              fill="none"
                              stroke="#92400E"
                              strokeWidth="1.2"
                            />
                          </svg>
                        </div>

                        {/* Compact Name + Wish Emoji Tag */}
                        <span
                          className={[
                            'mt-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black leading-none whitespace-nowrap max-w-[108px] truncate border shadow-xs',
                            isLatestRound || isSelected
                              ? 'bg-indigo-950/95 text-amber-100 border-amber-300/80'
                              : 'bg-indigo-950/80 text-indigo-100 border-indigo-400/40',
                          ].join(' ')}
                        >
                          {lantern.wishEmoji} {lantern.playerName}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* INSPECTED LANTERN WISH POPUP (when user taps any floating lantern) */}
              {inspectedLantern && state.phase !== 'game_over' && (
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 max-w-[92%] rounded-xl bg-indigo-950/95 border border-amber-300/80 px-3 py-1.5 shadow-lg flex items-center gap-2">
                  <span className="text-sm shrink-0">{inspectedLantern.wishEmoji}</span>
                  <div className="min-w-0 text-[10px] sm:text-xs text-amber-50 leading-tight">
                    <span className="font-black text-amber-300">
                      {inspectedLantern.playerName} (Vòng {inspectedLantern.roundNumber}):
                    </span>{' '}
                    <span className="font-bold">&ldquo;{inspectedLantern.wishText}&rdquo;</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedLanternId(null)}
                    className="text-indigo-300 hover:text-white shrink-0 cursor-pointer"
                    aria-label="Đóng lời ước"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* SKY GLOW HARMONY CELEBRATION RIBBON & WISHES REVEAL */}
              {state.phase === 'sky_glow' && state.lastRoundSummary && !inspectedLantern && (
                <div className="absolute bottom-1.5 left-2 right-2 z-20 flex flex-col gap-1 pointer-events-none">
                  <div className="mx-auto px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-500 via-rose-500 to-fuchsia-600 text-white text-[10px] sm:text-xs font-black shadow-md border border-amber-200/70 truncate max-w-full">
                    {state.lastRoundSummary.callout}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 max-w-2xl mx-auto w-full">
                    {state.lastRoundSummary.lanterns.map((item) => {
                      const cMeta = LANTERN_COLORS[item.colorId] ?? LANTERN_COLORS.gold;
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl bg-indigo-950/92 border border-amber-300/50 px-2 py-1 flex items-center gap-1.5 min-w-0 shadow-sm"
                        >
                          <span
                            className="w-5 h-5 rounded-full flex items-center justify-center text-xs shrink-0"
                            style={{ backgroundColor: cMeta.bodyHex }}
                          >
                            {item.wishEmoji}
                          </span>
                          <div className="min-w-0 leading-tight">
                            <div className="text-[9px] sm:text-[10px] font-black text-amber-200 truncate">
                              {item.playerName} · {cMeta.shortLabel}
                            </div>
                            <div className="text-[10px] sm:text-[11px] font-bold text-white truncate">
                              &ldquo;{item.wishText}&rdquo;
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* GAME #100 CENTENNIAL GRAND FINALE OVERLAY */}
              {state.phase === 'game_over' && (
                <div
                  className="absolute inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-indigo-950/55"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Kỷ Niệm Trò Chơi Thứ 100 Đêm Đèn Trời Đôi Ta"
                >
                  <div className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl bg-indigo-950/95 border-2 border-amber-300/90 px-3.5 py-2.5 sm:px-5 sm:py-4 text-center shadow-2xl flex flex-col items-center gap-1.5 sm:gap-2.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-indigo-950 text-[10px] sm:text-xs font-black shadow-xs">
                      <Crown className="w-3.5 h-3.5" />
                      <span>CENTENNIAL MILESTONE · GAME #100</span>
                    </span>
                    <h2 className="text-sm sm:text-lg font-black text-amber-100 leading-snug">
                      {state.finaleTitle ?? '👑 Kỷ Niệm Trò Chơi Thứ 100 — Đêm Đèn Trời Đôi Ta'}
                    </h2>
                    <p className="text-[11px] sm:text-xs font-bold text-indigo-200 leading-snug">
                      Cả {state.skyLanterns.length} ngọn đèn ước nguyện của hai bạn đã tỏa sáng rực rỡ trên bầu trời sao Hội An!
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2 w-full">
                      <div className="rounded-xl bg-indigo-900/90 border border-amber-300/40 px-2 py-1">
                        <div className="text-[9px] sm:text-[10px] font-bold text-indigo-200">
                          Đèn Tỏa Sáng
                        </div>
                        <div className="text-xs sm:text-base font-black text-amber-300">
                          🏮 {state.skyLanterns.length}
                        </div>
                      </div>
                      <div className="rounded-xl bg-indigo-900/90 border border-rose-300/40 px-2 py-1">
                        <div className="text-[9px] sm:text-[10px] font-bold text-indigo-200">
                          Độ Hòa Hợp
                        </div>
                        <div className="text-xs sm:text-base font-black text-rose-300">
                          💖 {state.harmonyPct}%
                        </div>
                      </div>
                      <div className="rounded-xl bg-indigo-900/90 border border-violet-300/40 px-2 py-1">
                        <div className="text-[9px] sm:text-[10px] font-bold text-indigo-200">
                          Tổng Điểm
                        </div>
                        <div className="text-xs sm:text-base font-black text-yellow-200">
                          ✨ {combinedPoints}đ
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* COMPACT CRAFTING DOCK (SHOWN ONLY IN 'crafting' PHASE) */}
            {state.phase === 'crafting' && (
              <div className="shrink-0 rounded-xl bg-slate-900/95 border border-indigo-400/50 px-2 py-1.5 sm:px-2.5 sm:py-2 shadow-sm flex flex-col gap-1 sm:gap-1.5">
                {/* Row 1: 4 Lantern Color Pills + Custom Wish Toggle (0px overlap at 667x375 & 844x390) */}
                <div className="flex items-center justify-between gap-1.5 flex-nowrap">
                  <div role="group" aria-label="Chọn màu đèn trời" className="flex items-center gap-1 shrink-0">
                    {LANTERN_COLOR_ORDER.map((cId) => {
                      const cMeta = LANTERN_COLORS[cId];
                      const active = selectedColor === cId;
                      return (
                        <button
                          key={cId}
                          type="button"
                          data-lantern-color={cId}
                          aria-pressed={active}
                          aria-label={`Chọn màu đèn ${cMeta.label}`}
                          disabled={hasCraftingPlayerSubmitted}
                          onClick={() => {
                            soundManager.playStone();
                            triggerHaptic('light');
                            setSelectedColor(cId);
                          }}
                          className={[
                            'inline-flex items-center gap-1 px-1.5 min-[760px]:px-2 py-0.5 rounded-lg text-[10px] min-[760px]:text-[11px] font-extrabold border transition-all shrink-0 cursor-pointer',
                            active
                              ? 'bg-indigo-800 text-amber-100 border-amber-300 shadow-xs'
                              : 'bg-slate-950/80 text-indigo-200 border-indigo-700/60 hover:border-indigo-400',
                            hasCraftingPlayerSubmitted ? 'opacity-50 cursor-not-allowed' : '',
                          ].join(' ')}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/50"
                            style={{ backgroundColor: cMeta.bodyHex }}
                          />
                          <span className="hidden min-[760px]:inline">{cMeta.emoji}</span>
                          <span>{cMeta.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    data-lantern-custom-toggle="true"
                    aria-pressed={isCustomMode}
                    aria-label={isCustomMode ? 'Chuyển sang chọn lời ước gợi ý' : 'Tự viết điều ước riêng'}
                    disabled={hasCraftingPlayerSubmitted}
                    onClick={() => {
                      soundManager.playStone();
                      setIsCustomMode((v) => !v);
                    }}
                    className={[
                      'inline-flex items-center gap-1 px-1.5 min-[760px]:px-2 py-0.5 rounded-lg text-[10px] min-[760px]:text-[11px] font-black border transition-colors shrink-0 cursor-pointer',
                      isCustomMode
                        ? 'bg-amber-400 text-indigo-950 border-amber-200'
                        : 'bg-indigo-950 text-amber-200 border-amber-400/50 hover:bg-indigo-900',
                    ].join(' ')}
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{isCustomMode ? 'Chọn gợi ý' : 'Tự viết'}</span>
                  </button>
                </div>

                {/* Row 2: Either 3 Clickable Poetic Wish Cards OR 48-char Custom Wish Input */}
                {isCustomMode ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={customWish}
                      maxLength={LANTERN_MAX_CUSTOM_WISH_LEN}
                      disabled={hasCraftingPlayerSubmitted}
                      aria-label="Viết điều ước riêng cho đôi ta"
                      onChange={(e) => setCustomWish(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && canRelease) {
                          e.preventDefault();
                          handleReleaseLantern();
                        }
                      }}
                      placeholder="Viết điều ước riêng cho đôi ta (tối đa 48 ký tự)..."
                      className="flex-1 min-w-0 rounded-lg bg-slate-950 border border-amber-300/60 px-2.5 py-1.5 text-xs font-bold text-amber-50 placeholder:text-indigo-300/60 focus:outline-none focus:border-amber-300"
                    />
                    <span className="text-[10px] font-black text-amber-200 shrink-0 tabular-nums">
                      {Array.from(customWish.trim()).length}/{LANTERN_MAX_CUSTOM_WISH_LEN}
                    </span>
                  </div>
                ) : (
                  <div role="group" aria-label="Chọn lời ước gợi ý" className="grid grid-cols-3 gap-1 sm:gap-1.5">
                    {state.wishChoices.map((wish, idx) => {
                      const active = selectedWishId === wish.id;
                      return (
                        <button
                          key={wish.id}
                          type="button"
                          data-lantern-wish={idx}
                          aria-pressed={active}
                          aria-label={`Chọn lời ước: ${wish.text}`}
                          disabled={hasCraftingPlayerSubmitted}
                          onClick={() => {
                            soundManager.playStone();
                            triggerHaptic('light');
                            setSelectedWishId(wish.id);
                          }}
                          className={[
                            'rounded-lg px-2 py-1 sm:py-1.5 border text-left flex items-start gap-1 transition-all min-w-0 cursor-pointer',
                            active
                              ? 'bg-indigo-800/95 border-amber-300 text-amber-50 shadow-xs'
                              : 'bg-slate-950/80 border-indigo-700/60 text-indigo-100 hover:border-indigo-400',
                            hasCraftingPlayerSubmitted ? 'opacity-50 cursor-not-allowed' : '',
                          ].join(' ')}
                        >
                          <span className="text-xs sm:text-sm leading-none shrink-0 mt-0.5">
                            {wish.emoji}
                          </span>
                          <span className="text-[10px] sm:text-[11px] font-bold leading-tight line-clamp-2">
                            {wish.text}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* NON-NESTED SIBLING CONTROLS BAR */}
          <div
            data-ui-slot="controls"
            className="shrink-0 rounded-xl bg-slate-900/95 border border-indigo-400/50 px-2 py-1 sm:px-3 sm:py-1.5 shadow-sm flex items-center justify-between gap-2"
          >
            {state.phase === 'crafting' ? (
              <>
                <div className="text-[10px] sm:text-xs font-extrabold text-indigo-100 truncate min-w-0">
                  {hasCraftingPlayerSubmitted
                    ? '⏳ Bạn đã thắp đèn! Chờ nửa kia thả lên trời sao...'
                    : craftingPlayer
                      ? `${getAvatarById(craftingPlayer.avatarId).emoji} Lượt ${craftingPlayer.name}: Chọn màu đèn & lời ước`
                      : state.statusText}
                </div>
                <button
                  type="button"
                  data-lantern-action="release"
                  disabled={!canRelease}
                  aria-label="Thả đèn ước nguyện lên trời sao"
                  onClick={handleReleaseLantern}
                  className={[
                    'inline-flex items-center gap-1.5 px-3 sm:px-4 py-1 rounded-xl font-black text-[11px] sm:text-xs shadow-sm transition-all shrink-0',
                    canRelease
                      ? 'bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 hover:brightness-110 text-white cursor-pointer active:scale-95'
                      : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed',
                  ].join(' ')}
                >
                  <span>🏮</span>
                  <span>Thả Đèn Lên Trời!</span>
                </button>
              </>
            ) : state.phase === 'sky_glow' ? (
              <>
                <div className="text-[10px] sm:text-xs font-extrabold text-amber-200 truncate min-w-0">
                  {state.lastRoundSummary?.callout ?? '✨ Đôi đèn ước nguyện đang bay lên trời sao!'}
                </div>
                <button
                  type="button"
                  data-lantern-action="next-round"
                  aria-label={
                    state.currentRound >= state.totalRounds
                      ? 'Xem Đêm Hội Đèn Trời 100 tổng kết'
                      : 'Chuyển sang vòng thả đèn tiếp theo'
                  }
                  onClick={handleNextRound}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 text-white font-black text-[11px] sm:text-xs shadow-sm cursor-pointer active:scale-95 shrink-0"
                >
                  {state.currentRound >= state.totalRounds ? (
                    <>
                      <Crown className="w-3.5 h-3.5" />
                      <span>Xem Đêm Hội #100</span>
                    </>
                  ) : (
                    <>
                      <span>✨ Vòng Tiếp Theo</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-100 border border-indigo-500/40 font-extrabold text-[11px] sm:text-xs cursor-pointer"
                    >
                      <Home className="w-3.5 h-3.5" />
                      <span>Sảnh chờ</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  data-lantern-action="rematch"
                  aria-label="Thả lại 6 vòng đèn trời mới"
                  onClick={handleRematch}
                  className="inline-flex items-center gap-1.5 px-4 py-1 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 hover:brightness-110 text-white font-black text-[11px] sm:text-xs shadow-sm cursor-pointer active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>🏮 Thả Lại 6 Vòng</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COMPACT SIDEBAR: CERTIFIED ZERO-CLIP WIDTH AT 667x375 & 844x390 */}
        <aside className="w-[164px] min-[740px]:w-[200px] lg:w-[254px] shrink-0 h-full flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1 min-h-0 overflow-hidden">
          {/* HARMONY % & LANTERN COUNTER (~42px) */}
          <div className="shrink-0 rounded-xl bg-slate-900/95 border border-indigo-400/50 px-2 py-1.5 shadow-xs">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-amber-100 truncate">
                <Heart className="w-3 h-3 text-rose-400 shrink-0" />
                <span>Hòa hợp</span>
                <span className="text-rose-300 font-black">{state.harmonyPct}%</span>
              </span>
              <span className="text-[10px] sm:text-[11px] font-black text-amber-300 shrink-0">
                🏮 {state.skyLanterns.length}/{totalLanternTarget}
              </span>
            </div>
            <div className="w-full h-1.5 sm:h-2 rounded-full bg-indigo-950 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-rose-400 to-fuchsia-400 transition-all duration-500"
                style={{
                  width: `${Math.max(
                    10,
                    Math.round((state.skyLanterns.length / totalLanternTarget) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* ZERO-TRUNCATION 5-THEME SWITCHER (~86px) */}
          <div className="shrink-0 rounded-xl bg-slate-900/95 border border-indigo-400/50 px-1.5 py-1 shadow-xs">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-indigo-300 px-0.5 mb-0.5 flex items-center justify-between">
              <span>Chủ đề lễ hội</span>
              <span className="text-amber-300">{LANTERN_WISHES.length} ước</span>
            </div>
            <div role="group" aria-label="Chọn chủ đề lễ hội đèn trời" className="grid grid-cols-2 gap-1">
              {LANTERN_THEME_ORDER.map((tId) => {
                const meta = LANTERN_THEME_META[tId];
                const isActive = state.theme === tId;
                return (
                  <button
                    key={tId}
                    type="button"
                    data-lantern-theme={tId}
                    aria-pressed={isActive}
                    aria-label={`Chọn chủ đề lễ hội ${meta.label}`}
                    onClick={() => handleChangeTheme(tId)}
                    className={[
                      tId === 'mix' ? 'col-span-2' : '',
                      'px-1 py-0.5 rounded-md text-[10px] font-extrabold flex items-center justify-center gap-0.5 border transition-colors cursor-pointer truncate',
                      isActive
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white border-transparent shadow-xs'
                        : 'bg-indigo-950/90 hover:bg-indigo-900 text-indigo-100 border-indigo-700/70',
                    ].join(' ')}
                  >
                    <span className="shrink-0">{meta.emoji}</span>
                    <span className="truncate">{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* COUPLE ROSTER — GUARANTEED BOTH PLAYERS 100% VISIBLE AT 667x375 & 844x390 */}
          <div className="flex-1 min-h-0 rounded-xl bg-slate-900/95 border border-indigo-400/50 p-1.5 shadow-xs flex flex-col gap-1 overflow-y-auto">
            <div className="text-[9px] sm:text-[10px] font-extrabold text-indigo-300 px-0.5 shrink-0 flex items-center justify-between">
              <span>Cặp đôi ({state.players.length})</span>
              <span className="inline-flex items-center gap-0.5 text-amber-300 font-black">
                <Sparkles className="w-2.5 h-2.5" />
                <span>#100</span>
              </span>
            </div>
            {state.players.map((player) => {
              const avatar = getAvatarById(player.avatarId);
              const sub = state.roundSubmissions[player.id];
              const isActiveCrafter =
                state.phase === 'crafting' && craftingPlayer?.id === player.id && !sub;
              const subColor = sub ? LANTERN_COLORS[sub.colorId] : null;
              return (
                <div
                  key={player.id}
                  className={[
                    'rounded-lg px-1.5 py-1 border flex items-center justify-between gap-1 shrink-0 transition-colors',
                    isActiveCrafter
                      ? 'bg-indigo-800/80 border-amber-300/90 shadow-xs'
                      : 'bg-indigo-950/80 border-indigo-700/60',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm sm:text-base leading-none shrink-0">
                      {avatar.emoji}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-[10px] sm:text-[11px] font-black text-white truncate">
                        {player.name}
                      </div>
                      <div className="text-[9px] sm:text-[10px] font-bold text-amber-300">
                        {player.score}đ · {player.lanternsReleased}🏮
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {state.phase === 'crafting' ? (
                      sub ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/60 text-emerald-200 text-[9px] font-black">
                          ✅ Xong
                        </span>
                      ) : isActiveCrafter ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-indigo-950 text-[9px] font-black">
                          Viết
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded-full bg-indigo-900 text-indigo-300 text-[9px] font-bold">
                          Chờ
                        </span>
                      )
                    ) : subColor ? (
                      <span
                        className="inline-block w-3.5 h-3.5 rounded-full border border-amber-200"
                        style={{ backgroundColor: subColor.bodyHex }}
                        title={subColor.label}
                      />
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* QUICK EMOJI REACTIONS (~30px) */}
          {onSendReaction && (
            <div className="shrink-0 rounded-xl bg-slate-900/95 border border-indigo-400/50 p-0.5 flex items-center justify-between gap-0.5 shadow-xs">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="flex-1 py-0.5 rounded-lg hover:bg-indigo-800/80 text-sm leading-none transition-transform active:scale-90 cursor-pointer"
                  title={`Gửi ${emoji}`}
                  aria-label={`Thả biểu cảm ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* ERROR TOAST */}
      {errorToast && (
        <div
          role="status"
          className="fixed bottom-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-rose-600 text-white text-xs font-black shadow-lg"
        >
          {errorToast}
        </div>
      )}

      {/* RULES MODAL (solid opaque scrim) */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Luật Đêm Hội Đèn Trời 100"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-indigo-950 border-2 border-amber-300/80 p-4 text-indigo-50 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm sm:text-base font-black text-amber-200 flex items-center gap-1.5">
                <span>🏮</span>
                <span>Luật Đêm Hội Đèn Trời #100</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                aria-label="Đóng luật Đêm Hội Đèn Trời"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1.5 text-xs font-semibold text-indigo-100 leading-relaxed">
              <li>
                • <strong className="text-amber-200">6 vòng lễ hội:</strong> Mỗi vòng, cả hai cùng bí mật chọn 1 trong 4 màu đèn & 1 lời ước (từ {LANTERN_WISHES.length} ước nguyện tiếng Việt hoặc tự viết tối đa 48 ký tự).
              </li>
              <li>
                • <strong className="text-amber-200">Thả đèn lên bầu trời sao:</strong> Khi cả hai thả đèn, đôi đèn giấy phát sáng bay lên bầu trời Hội An và tỏa sáng suốt đêm hội (đủ 12 ngọn đèn!).
              </li>
              <li>
                • <strong className="text-amber-200">Thưởng Hòa Hợp Đôi Lứa:</strong> +100đ mỗi vòng, thêm <strong className="text-amber-300">+60đ</strong> nếu trùng màu đèn và <strong className="text-rose-300">+80đ</strong> nếu trùng chủ đề ước nguyện!
              </li>
              <li>
                • <strong className="text-amber-200">Mẹo nhỏ:</strong> Chạm vào bất kỳ chiếc đèn nào đang bay trên bầu trời để đọc lại điều ước của vòng đó.
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowRules(false)}
              aria-label="Đã hiểu luật Đêm Hội Đèn Trời, bắt đầu thắp đèn"
              className="mt-3 w-full py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 text-indigo-950 font-black text-xs cursor-pointer"
            >
              Đã hiểu — Thắp đèn thôi! 🏮
            </button>
          </div>
        </div>
      )}

      {/* CHAT DRAWER (solid opaque surface) */}
      {showChat && onSendChat && (
        <div
          role="dialog"
          aria-label="Trò chuyện đêm hội đèn trời"
          className="fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw] bg-indigo-950 border-l-2 border-amber-300/60 shadow-2xl flex flex-col"
        >
          <div className="px-3 py-2 border-b border-indigo-800 flex items-center justify-between">
            <span className="text-xs font-black text-amber-200">💬 Trò chuyện đêm hội</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              aria-label="Đóng trò chuyện"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
            {chatMessages.length === 0 ? (
              <div className="text-[11px] text-indigo-300 text-center py-6">
                Gửi lời chúc ngọt ngào cho nửa kia nhé! 🏮
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-lg bg-indigo-900/90 border border-indigo-700/60 px-2 py-1 text-xs"
                >
                  <div className="text-[10px] font-black text-amber-300">{msg.senderName}</div>
                  <div className="text-indigo-50 font-medium break-words">{msg.text}</div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={(e) => void handleSendChatSubmit(e)} className="p-2 border-t border-indigo-800 flex gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Nhắn tin..."
              aria-label="Nhập tin nhắn đêm hội"
              className="flex-1 min-w-0 rounded-lg bg-slate-950 border border-indigo-600 px-2 py-1 text-xs text-white focus:outline-none focus:border-amber-300"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-indigo-950 font-black cursor-pointer"
              aria-label="Gửi tin nhắn"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </GameChromeV3>
  );
}
