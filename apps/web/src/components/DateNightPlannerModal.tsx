import { useEffect, useState } from 'react';
import { getGameMeta, type GameId } from '@couple-games/shared';
import { Coffee, Dice5, Heart, Play, Sparkles, Trophy, Utensils, X } from 'lucide-react';
import {
  DATE_NIGHT_MOODS,
  DATE_NIGHT_PLANS,
  getDateNightMoodMeta,
  getDateNightPlansByMood,
  pickRandomDateNightPlan,
  type DateNightMoodId,
  type DateNightPlan,
} from '../utils/dateNightData';
import { soundManager, triggerHaptic } from '../utils/sound';

export interface DateNightPlannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  isDark?: boolean;
  onStartDateCup: (gameIds: GameId[], title: string, stakeDare: string) => void;
  onQuickPlayGame: (gameId: GameId) => void;
}

export function DateNightPlannerModal({
  isOpen,
  onClose,
  playerName,
  isDark = false,
  onStartDateCup,
  onQuickPlayGame,
}: DateNightPlannerModalProps) {
  const [selectedMood, setSelectedMood] = useState<DateNightMoodId>('romantic');
  const [currentPlan, setCurrentPlan] = useState<DateNightPlan>(
    () => getDateNightPlansByMood('romantic')[0]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const moodMeta = getDateNightMoodMeta(selectedMood);
  const plansInMood = getDateNightPlansByMood(selectedMood);

  const handleSelectMood = (mood: DateNightMoodId) => {
    setSelectedMood(mood);
    const list = getDateNightPlansByMood(mood);
    setCurrentPlan(list[0]);
    soundManager.playReaction();
  };

  const handleShufflePlan = () => {
    const next = pickRandomDateNightPlan(selectedMood, currentPlan.id);
    setCurrentPlan(next);
    soundManager.playCard();
    triggerHaptic('light');
  };

  const handleLaunchCup = () => {
    soundManager.playWin();
    triggerHaptic('success');
    onStartDateCup([...currentPlan.gameIds], currentPlan.title, currentPlan.stakeDare);
    onClose();
  };

  const handlePlaySingle = (gameId: GameId) => {
    soundManager.playReaction();
    onQuickPlayGame(gameId);
    onClose();
  };

  const modalShellClass = isDark
    ? 'bg-slate-900 border-pink-300/35 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const cardClass = isDark
    ? 'bg-slate-800/95 border-white/15 text-slate-100'
    : 'bg-rose-50/75 border-rose-200/90 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Gợi Ý Đêm Hẹn Hò Hai Đứa"
      data-datenight-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-3xl max-h-[92dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
      >
        {/* Header */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/12 bg-gradient-to-r from-rose-500/20 via-pink-500/15 to-amber-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-rose-50 via-pink-50 to-amber-50'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-pink-500 text-white flex items-center justify-center shadow-sm shrink-0 text-base">
              🌹
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                🌹 Gợi Ý Đêm Hẹn Hò — Chào {playerName || 'Hai Bạn'}!
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                {DATE_NIGHT_PLANS.length} kịch bản 3 trò chơi + đồ ăn + kèo phạt cực đỉnh cho hai đứa!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl border cursor-pointer shrink-0 ${
              isDark
                ? 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                : 'bg-white hover:bg-rose-50 border-rose-200 text-slate-600'
            }`}
            aria-label="Đóng gợi ý đêm hẹn hò"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 space-y-3 [@media(max-height:500px)]:space-y-2">
          {/* Mood Selector Pills + Shuffle Button */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {DATE_NIGHT_MOODS.map((m) => {
                const active = selectedMood === m.id;
                const count = getDateNightPlansByMood(m.id).length;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMood(m.id)}
                    aria-pressed={active}
                    aria-label={`Chọn tâm trạng ${m.label} (${count} kịch bản)`}
                    className={`px-3 py-1.5 rounded-full text-xs font-black border-2 inline-flex items-center gap-1 cursor-pointer transition-transform ${
                      active
                        ? 'bg-gradient-to-r from-rose-500 to-pink-500 border-rose-400 text-white shadow-sm scale-[1.02]'
                        : isDark
                        ? 'bg-slate-800 border-white/15 text-slate-200 hover:border-rose-400/50'
                        : 'bg-white border-rose-200 text-slate-700 hover:bg-rose-50'
                    }`}
                  >
                    <span aria-hidden="true">{m.emoji}</span>
                    <span>{m.label}</span>
                    <span className={active ? 'opacity-90 text-[10px]' : 'opacity-70 text-[10px]'}>
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleShufflePlan}
              aria-label="Đổi gợi ý đêm hẹn hò ngẫu nhiên khác"
              className={`px-3 py-1.5 rounded-xl border text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                isDark
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/40 text-amber-200'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
              }`}
            >
              <Dice5 className="w-3.5 h-3.5" />
              <span>🎲 Đổi Gợi Ý Khác</span>
            </button>
          </div>

          {/* 2-Column Curated Plan Card */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
            {/* Left: Plan Banner + 3 Clickable Games Playlist */}
            <div
              className={`md:col-span-7 rounded-2xl border p-3 flex flex-col justify-between gap-2.5 ${
                isDark
                  ? 'bg-gradient-to-br from-rose-950/55 via-slate-800/95 to-purple-950/55 border-rose-400/35'
                  : 'bg-gradient-to-br from-rose-50 via-white to-amber-50 border-rose-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white text-2xl flex items-center justify-center shadow-sm shrink-0">
                    {currentPlan.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-black uppercase tracking-wider text-rose-500">
                      {moodMeta.emoji} Kịch bản {moodMeta.label}
                    </div>
                    <h3 className="font-black text-sm sm:text-base leading-tight truncate">
                      {currentPlan.title}
                    </h3>
                    <p className={`text-[11px] font-semibold leading-snug ${mutedTextClass}`}>
                      {currentPlan.subtitle}
                    </p>
                  </div>
                </div>

                {/* 1..N Plan Switch Dots */}
                <div className="flex items-center gap-1 flex-wrap justify-end shrink-0 pt-1">
                  {plansInMood.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setCurrentPlan(p);
                        soundManager.playReaction();
                      }}
                      aria-pressed={p.id === currentPlan.id}
                      aria-label={`Chọn kịch bản ${idx + 1}: ${p.title}`}
                      className={`w-5 h-5 rounded-full text-[10px] font-black cursor-pointer ${
                        p.id === currentPlan.id
                          ? 'bg-rose-500 text-white'
                          : isDark
                          ? 'bg-white/10 text-slate-300 hover:bg-white/20'
                          : 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3 Game Playlist Rows */}
              <div className="space-y-1.5">
                <div className={`text-[10px] font-extrabold uppercase tracking-wider ${mutedTextClass}`}>
                  🎮 Chuỗi 3 Trò Chơi Đêm Nay (BO3):
                </div>
                {currentPlan.gameIds.map((gid, idx) => {
                  const meta = getGameMeta(gid);
                  return (
                    <div
                      key={gid}
                      className={`rounded-xl border px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                        isDark
                          ? 'bg-slate-900/80 border-white/12'
                          : 'bg-white border-rose-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-500 text-[10px] font-black flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="text-base leading-none shrink-0">{meta.emoji}</span>
                        <div className="min-w-0">
                          <div className="font-black text-xs sm:text-sm truncate leading-tight">
                            {meta.name}
                          </div>
                          <div className={`text-[10px] font-semibold truncate ${mutedTextClass}`}>
                            {meta.subtitle}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePlaySingle(gid)}
                        aria-label={`Chơi lẻ trò ${meta.name}`}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                          isDark
                            ? 'bg-white/10 hover:bg-white/20 text-rose-200'
                            : 'bg-rose-100 hover:bg-rose-200 text-rose-800'
                        }`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Chơi lẻ</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Snack / Drink / Stake / Vibe Combo */}
            <div className={`md:col-span-5 rounded-2xl border p-3 flex flex-col justify-between gap-2 ${cardClass}`}>
              <div className="space-y-2">
                <div className="text-xs font-black flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Combo Chuẩn Bài Đêm Hẹn Hò
                </div>

                <div
                  className={`rounded-xl border p-2 text-xs ${
                    isDark ? 'bg-slate-900/70 border-white/10' : 'bg-white border-rose-100'
                  }`}
                >
                  <div className={`text-[10px] font-extrabold uppercase flex items-center gap-1 ${mutedTextClass}`}>
                    <Utensils className="w-3 h-3 text-rose-500" />
                    Món Ăn Nhâm Nhi
                  </div>
                  <div className="font-bold mt-0.5">{currentPlan.snackIdea}</div>
                </div>

                <div
                  className={`rounded-xl border p-2 text-xs ${
                    isDark ? 'bg-slate-900/70 border-white/10' : 'bg-white border-rose-100'
                  }`}
                >
                  <div className={`text-[10px] font-extrabold uppercase flex items-center gap-1 ${mutedTextClass}`}>
                    <Coffee className="w-3 h-3 text-amber-500" />
                    Thức Uống Hợp Gu
                  </div>
                  <div className="font-bold mt-0.5">{currentPlan.drinkIdea}</div>
                </div>

                <div
                  className={`rounded-xl border p-2 text-xs ${
                    isDark
                      ? 'bg-amber-500/15 border-amber-400/35 text-amber-100'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  <div
                    className={`text-[10px] font-extrabold uppercase flex items-center gap-1 ${
                      isDark ? 'text-amber-300' : 'text-amber-800'
                    }`}
                  >
                    <Heart className="w-3 h-3 fill-amber-500/30" />
                    Kèo Thưởng Phạt Vui
                  </div>
                  <div className="font-bold mt-0.5 leading-snug">{currentPlan.stakeDare}</div>
                </div>
              </div>

              <div className={`text-[11px] font-semibold italic leading-snug pt-1 ${mutedTextClass}`}>
                ✨ Mẹo nhỏ: {currentPlan.vibeTip}
              </div>
            </div>
          </div>

          {/* Primary 1-Tap Launch BO3 Date Cup CTA */}
          <button
            type="button"
            onClick={handleLaunchCup}
            aria-label={`Tạo Cúp 3 Game ${currentPlan.title} và chơi ngay`}
            className="arcade-btn-3d w-full py-2.5 sm:py-3 px-4 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            <span>🏆 Tạo Cúp 3 Game Đêm Nay &amp; Chơi Ngay!</span>
          </button>
        </div>
      </div>
    </div>
  );
}
