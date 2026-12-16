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
  LOVE_STORY_SCENARIOS,
  getLoveStoryRating,
  type LoveStoryAction,
  type LoveStoryScenarioId,
  type LoveStoryState,
} from '../../../../../packages/shared/src/games/lovestory/index';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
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
import { soundManager, triggerHaptic } from '../../utils/sound';
import { GameChromeV3 } from '../shared';

export interface LoveStoryGameProps {
  snapshot?: RoomSnapshot;
  state: LoveStoryState;
  myPlayerId: string;
  mode?: TransportMode;
  connectionStatus?: ConnectionStatus;
  customServerUrl?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onAction: (action: LoveStoryAction) => Promise<{ ok: boolean; error?: string }> | void;
  onSendChat?: (text: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSendReaction?: (emoji: ReactionEmoji) => Promise<{ ok: boolean; error?: string }> | void;
  onBackToLobby?: () => Promise<{ ok: boolean; error?: string }> | void;
  onLeave?: () => void;
}

export function LoveStoryGame({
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
}: LoveStoryGameProps) {
  const [showRules, setShowRules] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const prevPhaseRef = useRef(state.phase);

  const isLocalHotseat = mode === 'local' && state.players.every((p) => !p.isBot);

  const activeWriter = useMemo(() => {
    if (isLocalHotseat) {
      return (
        state.players.find((p) => !p.isBot && state.submissions[p.id] === undefined) ??
        state.players[0]
      );
    }
    return state.players.find((p) => p.id === myPlayerId) ?? state.players[0];
  }, [isLocalHotseat, state.players, state.submissions, myPlayerId]);

  const hasWriterSubmitted = Boolean(
    activeWriter && state.submissions[activeWriter.id] !== undefined
  );

  useEffect(() => {
    if (prevPhaseRef.current !== state.phase) {
      if (state.phase === 'reveal') {
        if (soundEnabled) soundManager.playCorrect();
        const latest = state.compiledParagraphs[state.compiledParagraphs.length - 1];
        if (latest?.matchedTwists) {
          try {
            confetti({ particleCount: 40, spread: 60, origin: { y: 0.62 } });
          } catch {
            // ignore in headless mode
          }
        }
      } else if (state.phase === 'game_over' || state.phase === 'storybook') {
        if (soundEnabled) soundManager.playWin();
        try {
          confetti({ particleCount: 70, spread: 80, origin: { y: 0.58 } });
        } catch {
          // ignore in headless mode
        }
      }
    }
    prevPhaseRef.current = state.phase;
  }, [soundEnabled, state.compiledParagraphs, state.phase]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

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

  const handleSubmitTwist = (optionId: string) => {
    if (!activeWriter || state.phase !== 'choosing' || hasWriterSubmitted) return;
    if (soundEnabled) soundManager.playCard();
    triggerHaptic('light');
    void onAction({ type: 'SUBMIT_TWIST', playerId: activeWriter.id, optionId });
  };

  const handleNextChapter = () => {
    if (!activeWriter) return;
    if (soundEnabled) soundManager.playReaction();
    void onAction({ type: 'NEXT_CHAPTER', playerId: activeWriter.id });
  };

  const handleChangeStory = (storyId: LoveStoryScenarioId) => {
    if (!activeWriter) return;
    if (soundEnabled) soundManager.playReaction();
    void onAction({ type: 'CHANGE_STORY', playerId: activeWriter.id, storyId });
  };

  const handleRematch = (storyId?: LoveStoryScenarioId) => {
    if (!activeWriter) return;
    if (soundEnabled) soundManager.playCard();
    void onAction({ type: 'REMATCH', playerId: activeWriter.id, storyId });
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore unsupported fullscreen
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !onSendChat) return;
    setChatInput('');
    void onSendChat(text);
  };

  const latestParagraph = state.compiledParagraphs[state.compiledParagraphs.length - 1] ?? null;
  const rating = getLoveStoryRating(state.romanceScore, state.comedyScore);
  const totalVibePts = Math.max(1, state.romanceScore + state.comedyScore);
  const romancePct = Math.round((state.romanceScore / totalVibePts) * 100);
  const comedyPct = 100 - romancePct;
  const isFinished = state.phase === 'game_over' || state.phase === 'storybook';

  return (
    <GameChromeV3
      preset="pastel_sakura"
      celebrate={isFinished}
      header={
        <div className="h-full px-2 sm:px-3 flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-1.5 min-w-0">
            {onBackToLobby && (
              <button
                type="button"
                onClick={() => void onBackToLobby()}
                aria-label="Quay lại phòng chờ"
                className="px-2 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Phòng</span>
              </button>
            )}
            {onLeave && (
              <button
                type="button"
                onClick={onLeave}
                aria-label="Về sảnh chính"
                className="px-2 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Home className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Sảnh</span>
              </button>
            )}
            <span className="font-black text-xs min-[740px]:text-sm truncate ml-0.5 inline-flex items-center gap-1 min-w-0">
              <BookOpen className="w-3.5 h-3.5 text-pink-200 shrink-0" />
              <span className="hidden min-[740px]:inline truncate">
                {state.storyEmoji} {state.storyTitle}
              </span>
              <span className="min-[740px]:hidden truncate">
                {state.storyEmoji} Chuyện Tình
              </span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-rose-500/30 border border-rose-300/40 text-[10px] font-black shrink-0">
              Chương {Math.min(state.chapterIndex + 1, state.totalChapters)}/{state.totalChapters}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
              aria-label="Xem cách chơi Chuyện Tình Hài Hước"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            {onSendChat && (
              <button
                type="button"
                onClick={() => setShowChat((v) => !v)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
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
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer"
                aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 cursor-pointer hidden md:flex"
              aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      }
    >
      {/* Zero-Scroll Landscape Interactive Storybook Arena */}
      <div className="h-full w-full flex flex-row gap-2 p-1.5 sm:p-2.5 overflow-hidden bg-[#1D1128] text-white">
        {/* Left/Main Column: Illustrated Storybook Page (board) + Choices/Next CTA (controls) */}
        <div className="flex-1 min-w-0 h-full flex flex-col gap-1.5 min-h-0">
          {/* Board Slot (Sibling, non-nested) */}
          <div
            data-ui-slot="board"
            className="flex-1 min-h-0 rounded-2xl border-2 border-rose-300/35 bg-gradient-to-br from-[#2B173B] via-[#241432] to-[#1D102A] p-2 min-[740px]:p-3.5 flex flex-col justify-between overflow-y-auto shadow-xl"
          >
            {state.phase === 'choosing' && (
              <div className="min-h-full flex flex-col justify-between gap-1 min-[740px]:gap-2">
                <div className="flex items-center justify-between gap-1.5 flex-nowrap min-w-0 shrink-0">
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/25 border border-rose-300/45 text-[10px] min-[740px]:text-[11px] font-black text-rose-100 truncate">
                    {state.currentChapter.title}
                  </span>

                  {/* Secret Lock Status Pills */}
                  <div className="flex items-center gap-1 shrink-0">
                    {state.players.map((p) => {
                      const locked = state.submissions[p.id] !== undefined;
                      const av = getAvatarById(p.avatarId);
                      return (
                        <span
                          key={p.id}
                          className={`px-1.5 py-0.5 rounded-full text-[9px] min-[740px]:text-[10px] font-black border inline-flex items-center gap-0.5 ${
                            locked
                              ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                              : 'bg-white/10 border-white/15 text-slate-300'
                          }`}
                        >
                          <span>{av.emoji}</span>
                          <span className="max-w-[52px] min-[740px]:max-w-[68px] truncate">{p.name}</span>
                          {locked ? <Lock className="w-2.5 h-2.5 shrink-0" /> : <span>…</span>}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Story Prompt Centerpiece (compact at 667x375 so full prompt never clips) */}
                <div className="my-auto text-center px-1 sm:px-3 space-y-0.5 min-[740px]:space-y-1.5">
                  <div className="text-xl min-[740px]:text-3xl leading-none">{state.storyEmoji}</div>
                  <h2 className="text-xs [@media(max-height:420px)]:text-xs min-[740px]:text-base lg:text-xl font-black text-white leading-snug">
                    “{state.currentChapter.prompt}”
                  </h2>
                  <p className="text-[10px] min-[740px]:text-[11px] font-bold text-pink-200/90 leading-tight">
                    {hasWriterSubmitted
                      ? '🔒 Bạn đã khóa tình tiết bí mật — đang chờ người thương chốt kịch bản!'
                      : isLocalHotseat && activeWriter
                      ? `✍️ Lượt bí mật của ${getAvatarById(activeWriter.avatarId).emoji} ${activeWriter.name} — chọn 1 tình tiết bên dưới!`
                      : '✨ Chọn 1 tình tiết bí mật bên dưới để cùng dệt nên chương truyện này!'}
                  </p>
                </div>

                {/* Chapter progress dots */}
                <div className="flex items-center justify-center gap-1.5 shrink-0">
                  {Array.from({ length: state.totalChapters }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 rounded-full transition-all ${
                        i < state.chapterIndex
                          ? 'w-5 bg-emerald-400'
                          : i === state.chapterIndex
                          ? 'w-7 bg-pink-400'
                          : 'w-3 bg-white/20'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {state.phase === 'reveal' && latestParagraph && (
              <div className="h-full flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/25 border border-amber-300/45 text-[11px] font-black text-amber-100">
                    📖 {latestParagraph.chapterTitle}
                  </span>
                  {latestParagraph.matchedTwists && (
                    <span className="anim-tile-pop px-2.5 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-[10px] font-black">
                      💕 THẦN GIAO CÁCH CẢM! (+20đ)
                    </span>
                  )}
                </div>

                {/* Woven Storybook Page */}
                <div className="my-auto rounded-2xl border-2 border-amber-300/45 bg-[#FFF9F2] text-[#2D1B2E] p-3 sm:p-4 shadow-md space-y-2">
                  <p className="text-xs sm:text-base font-bold leading-relaxed">
                    “{latestParagraph.text}”
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-rose-200/80 text-[10px] sm:text-xs font-black">
                    <span className="text-rose-700">
                      ✍️ Đồng tác giả: {latestParagraph.chosenByNames.join(' & ')}
                    </span>
                    <span className="text-amber-700">
                      💕 +{latestParagraph.romanceGain} · 😂 +{latestParagraph.comedyGain}
                    </span>
                  </div>
                </div>

                <div className="text-center text-[11px] font-bold text-pink-200">
                  {state.chapterIndex + 1 < state.totalChapters
                    ? 'Nhấn nút bên dưới để viết tiếp chương sau nhé!'
                    : 'Chương cuối đã hoàn thành — mở Cuốn Truyện Của Hai Đứa ngay thôi!'}
                </div>
              </div>
            )}

            {isFinished && (
              <div className="space-y-2.5">
                {/* Storybook Cover Rating Header */}
                <div className="rounded-2xl border-2 border-amber-300/55 bg-gradient-to-r from-rose-500/25 via-pink-500/20 to-amber-500/25 p-2.5 sm:p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-2xl sm:text-3xl leading-none shrink-0">
                      {rating.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                        📖 Cuốn Truyện Hoàn Chỉnh Của Hai Đứa
                      </div>
                      <h3 className="font-black text-xs sm:text-base text-white truncate">
                        {rating.badge}
                      </h3>
                      <p className="text-[10px] sm:text-[11px] font-semibold text-pink-100/90 leading-snug">
                        {rating.description}
                      </p>
                    </div>
                  </div>
                </div>

                {/* All 5 Compiled Chapters */}
                <div className="space-y-1.5">
                  {state.compiledParagraphs.map((para) => (
                    <div
                      key={para.chapterIndex}
                      className="rounded-xl border border-rose-200/35 bg-[#FFF9F2] text-[#2D1B2E] px-3 py-2 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-black text-rose-600">
                        <span>{para.chapterTitle}</span>
                        <span>{para.chosenByNames.join(' · ')}</span>
                      </div>
                      <p className="text-[11px] sm:text-xs font-bold leading-snug">
                        {para.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Controls Slot (Sibling, non-nested) */}
          <div data-ui-slot="controls" className="shrink-0">
            {state.phase === 'choosing' && (
              <div className="grid grid-cols-2 gap-1.5">
                {state.currentChapter.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={hasWriterSubmitted}
                    aria-label={`Chọn tình tiết: ${opt.label}`}
                    onClick={() => handleSubmitTwist(opt.id)}
                    className="arcade-btn-3d rounded-2xl border-2 border-pink-300/40 bg-[#2C1840] hover:bg-[#3A2054] disabled:opacity-50 px-2 py-1.5 min-[740px]:px-2.5 min-[740px]:py-2 text-left flex items-center gap-1.5 min-[740px]:gap-2 cursor-pointer transition-colors"
                  >
                    <span className="text-base min-[740px]:text-xl leading-none shrink-0">{opt.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] min-[740px]:text-xs font-black text-white leading-tight line-clamp-2">
                        {opt.label}
                      </div>
                      <div className="text-[9px] font-bold text-pink-200/80 leading-tight mt-0.5">
                        {opt.romancePts >= opt.comedyPts ? '💕 Ngọt ngào' : '😂 Tấu hài'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {state.phase === 'reveal' && (
              <button
                type="button"
                onClick={handleNextChapter}
                aria-label={
                  state.chapterIndex + 1 < state.totalChapters
                    ? `Viết tiếp chương ${state.chapterIndex + 2}`
                    : 'Mở trọn cuốn truyện của hai đứa'
                }
                className="arcade-btn-3d w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
              >
                <span>
                  {state.chapterIndex + 1 < state.totalChapters
                    ? `Viết Tiếp Chương ${state.chapterIndex + 2}/${state.totalChapters}`
                    : '📖 Mở Trọn Cuốn Truyện Của Hai Đứa!'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {isFinished && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRematch()}
                  aria-label="Viết lại kịch bản chuyện tình này"
                  className="arcade-btn-3d flex-1 py-2.5 px-3 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Viết Lại Kịch Bản Này</span>
                </button>
                {onLeave && (
                  <button
                    type="button"
                    onClick={onLeave}
                    aria-label="Quay lại sảnh chính"
                    className="py-2.5 px-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-xs cursor-pointer"
                  >
                    ← Sảnh
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Side Panel: Romance vs Comedy Meter, 6-Story Switcher (strictly bounded scroll), Reactions */}
        <aside className="w-[172px] min-[740px]:w-[220px] lg:w-[264px] shrink-0 h-full flex flex-col gap-1.5 min-h-0 overflow-hidden">
          {/* Romance vs Comedy Vibe Meter */}
          <div className="rounded-2xl border border-pink-300/25 bg-[#261638] p-1.5 min-[740px]:p-2 space-y-1 min-[740px]:space-y-1.5 shrink-0">
            <div className="flex items-center justify-between text-[10px] min-[740px]:text-[11px] font-black text-pink-200">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 min-[740px]:w-3.5 min-[740px]:h-3.5 text-amber-300" />
                Chỉ Số Truyện
              </span>
              <span className="tabular-nums text-amber-300">
                {state.compiledParagraphs.length}/{state.totalChapters} ch.
              </span>
            </div>

            <div className="space-y-0.5 min-[740px]:space-y-1">
              <div className="flex items-center justify-between text-[9px] min-[740px]:text-[10px] font-black">
                <span className="text-rose-300 inline-flex items-center gap-0.5">
                  <Heart className="w-2.5 h-2.5 min-[740px]:w-3 min-[740px]:h-3 fill-rose-400 text-rose-400" />
                  Ngọt {state.romanceScore}
                </span>
                <span className="text-amber-300">😂 Hài {state.comedyScore}</span>
              </div>
              <div className="h-1.5 min-[740px]:h-2 rounded-full bg-amber-400/75 overflow-hidden flex">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-pink-400 transition-all duration-300"
                  style={{ width: `${romancePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[9px] font-bold text-slate-300">
                <span>{romancePct}% Ngôn tình</span>
                <span>{comedyPct}% Tấu hài</span>
              </div>
            </div>

            {/* Author Points */}
            <div className="grid grid-cols-2 gap-1">
              {state.players.map((p) => {
                const av = getAvatarById(p.avatarId);
                return (
                  <div
                    key={p.id}
                    className="rounded-lg bg-white/5 border border-white/10 px-1.5 py-0.5 min-[740px]:py-1 text-[10px]"
                  >
                    <div className="font-black truncate">
                      {av.emoji} {p.name}
                    </div>
                    <div className="text-amber-300 font-black tabular-nums">{p.score}đ</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6-Story Scenario Picker (strictly contained scroll so cards NEVER graze reactions strip) */}
          <div className="flex-1 min-h-0 rounded-2xl border border-white/15 bg-[#201230] p-1.5 flex flex-col gap-1 overflow-hidden">
            <div className="shrink-0 text-[9px] font-black uppercase tracking-wider text-slate-300 px-0.5 flex items-center justify-between">
              <span>📚 Đổi Chủ Đề</span>
              <span className="text-pink-300">{LOVE_STORY_SCENARIOS.length} tập</span>
            </div>
            <div
              role="group"
              aria-label="Đổi chủ đề truyện tình"
              className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5"
            >
              {LOVE_STORY_SCENARIOS.map((sc) => {
                const active = sc.id === state.storyId;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={`Chọn tập truyện ${sc.title}`}
                    onClick={() => handleChangeStory(sc.id)}
                    className={`w-full text-left rounded-xl border px-2 py-1 transition-colors cursor-pointer ${
                      active
                        ? 'bg-rose-500/25 border-rose-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-[10px] min-[740px]:text-[11px] font-black leading-tight truncate">
                      {sc.emoji} {sc.title}
                    </div>
                    <div className="text-[9px] font-semibold text-slate-300/80 truncate">
                      {sc.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Reactions Strip */}
          {onSendReaction && (
            <div className="shrink-0 rounded-xl border border-white/15 bg-[#201230] px-1.5 py-1 flex items-center justify-between gap-1">
              {REACTION_EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    if (soundEnabled) soundManager.playReaction();
                    void onSendReaction(emoji);
                  }}
                  className="flex-1 py-0.5 rounded-lg hover:bg-white/15 text-sm cursor-pointer"
                  aria-label={`Thả ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Cách Chơi Chuyện Tình Hài Hước"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRules(false);
          }}
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl border-2 border-pink-400/45 bg-[#261638] text-white p-4 space-y-2.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">📖 Cách Chơi Chuyện Tình Hài Hước</h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                aria-label="Đóng hướng dẫn chơi Chuyện Tình Hài Hước"
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs font-semibold space-y-1.5 text-slate-200 list-disc pl-4">
              <li>Cả hai cùng viết nên một câu chuyện tình gồm <b>5 chương</b> siêu hài hước và dễ thương ({LOVE_STORY_SCENARIOS.length} tập kịch bản)!</li>
              <li>Mỗi chương, hai bạn bí mật chọn 1 trong 4 tình tiết bất ngờ.</li>
              <li>Nếu chọn <b>giống nhau</b>: nhận thưởng <b>💕 Thần Giao Cách Cảm (+20đ)</b>!</li>
              <li>Nếu chọn <b>khác nhau</b>: hệ thống tự dệt cả 2 tình tiết thành một đoạn truyện cười bể bụng!</li>
              <li>Hết 5 chương, mở <b>📖 Cuốn Truyện Hoàn Chỉnh</b> xem hai đứa thuộc hệ Ngôn Tình hay Sitcom Tấu Hài!</li>
            </ul>
          </div>
        </div>
      )}

      {/* Compact Chat Drawer */}
      {showChat && onSendChat && (
        <div
          role="dialog"
          aria-label="Bảng trò chuyện Chuyện Tình Hài Hước"
          className="fixed right-2 bottom-2 z-50 w-72 max-h-[75dvh] rounded-2xl border-2 border-pink-400/45 bg-[#261638] text-white shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="px-3 py-2 border-b border-white/15 flex items-center justify-between">
            <span className="font-black text-xs">💬 Trò Chuyện</span>
            <button
              type="button"
              onClick={() => setShowChat(false)}
              aria-label="Đóng bảng trò chuyện"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-0 max-h-44 overflow-y-auto p-2 space-y-1.5 text-xs">
            {(snapshot?.chat ?? []).slice(-20).map((m) => (
              <div key={m.id} className="rounded-lg bg-white/10 px-2 py-1">
                <span className="font-black text-pink-300">{m.senderName}: </span>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleChatSubmit} className="p-2 border-t border-white/15 flex gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Bình luận chương truyện..."
              aria-label="Nhập bình luận chương truyện"
              className="flex-1 min-w-0 rounded-lg bg-white/10 border border-white/20 px-2 py-1 text-xs text-white outline-none"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-lg bg-pink-500 text-white font-bold cursor-pointer"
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
