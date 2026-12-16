import { useEffect, useRef, useState } from 'react';
import type { GameCategory } from '@couple-games/shared';
import { CheckCircle2, Flame, Gamepad2, Gift, Heart, Sparkles, Trophy, X } from 'lucide-react';
import {
  claimDailyQuest,
  getCoupleRankInfo,
  getUnclaimedQuestCount,
  useCoupleProgress,
} from '../utils/coupleProgress';
import { soundManager, triggerHaptic } from '../utils/sound';

const QUEST_CATEGORY_BADGES: Record<
  GameCategory,
  { emoji: string; label: string; lightClass: string; darkClass: string }
> = {
  card: {
    emoji: '♠️',
    label: 'Game Bài',
    lightClass: 'bg-rose-100 text-rose-800 border-rose-200',
    darkClass: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  },
  board: {
    emoji: '♟️',
    label: 'Cờ & Trí Tuệ',
    lightClass: 'bg-amber-100 text-amber-800 border-amber-200',
    darkClass: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  },
  folk: {
    emoji: '🏮',
    label: 'Dân Gian',
    lightClass: 'bg-orange-100 text-orange-800 border-orange-200',
    darkClass: 'bg-orange-500/20 text-orange-200 border-orange-400/40',
  },
  arcade: {
    emoji: '🚀',
    label: 'Arcade 60fps',
    lightClass: 'bg-sky-100 text-sky-800 border-sky-200',
    darkClass: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  },
  couple: {
    emoji: '💕',
    label: 'Cặp Đôi',
    lightClass: 'bg-pink-100 text-pink-800 border-pink-200',
    darkClass: 'bg-pink-500/20 text-pink-200 border-pink-400/40',
  },
};

export interface CoupleQuestModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
}

export function CoupleQuestModal({ isOpen, onClose, isDark = false }: CoupleQuestModalProps) {
  const progress = useCoupleProgress();
  const [recentRewardToast, setRecentRewardToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const rank = getCoupleRankInfo(progress.xp);
  const unclaimedCount = getUnclaimedQuestCount(progress);

  const handleClaim = (questId: string) => {
    const res = claimDailyQuest(questId);
    if (res.claimed) {
      soundManager.playWin();
      triggerHaptic('success');
      setRecentRewardToast(`🎉 Đã nhận +${res.rewardXp} Love XP!`);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setRecentRewardToast(null);
        toastTimerRef.current = null;
      }, 2400);
    }
  };

  const modalShellClass = isDark
    ? 'bg-slate-900 border-rose-300/35 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const cardClass = isDark
    ? 'bg-slate-800/90 border-white/12 text-slate-100'
    : 'bg-rose-50/75 border-rose-200/80 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Hành Trình Cặp Đôi & Nhiệm Vụ Ngày"
      data-couple-quest-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-xl max-h-[90dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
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
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-pink-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Heart className="w-4 h-4 fill-white/40" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                💖 Cấp Độ Tình Yêu &amp; Nhiệm Vụ Ngày
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Chơi cùng nhau mỗi ngày để tích Love XP và thăng hạng cặp đôi!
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
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 space-y-3 [@media(max-height:500px)]:space-y-2">
          {/* Reward Toast Banner */}
          {recentRewardToast && (
            <div
              role="status"
              className="anim-tile-pop px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-black text-center shadow-sm"
            >
              {recentRewardToast}
            </div>
          )}

          {/* Couple Rank Card */}
          <div
            className={`rounded-2xl border p-3 sm:p-4 space-y-2.5 ${
              isDark
                ? 'bg-gradient-to-br from-rose-950/60 via-slate-800/95 to-purple-950/60 border-rose-400/35'
                : 'bg-gradient-to-br from-rose-50 via-white to-amber-50 border-rose-200'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-400 text-white text-2xl flex items-center justify-center shadow-md shrink-0">
                  {rank.emoji}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                      Lv.{rank.level}/{rank.maxLevel}
                    </span>
                    <span className="font-black text-sm sm:text-base truncate">{rank.title}</span>
                  </div>
                  <div className={`text-[11px] font-bold mt-0.5 ${mutedTextClass}`}>
                    Tổng tích lũy: <span className="text-rose-500 font-black">{rank.totalXp} Love XP</span>
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-400/50 text-amber-500 font-black text-xs">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{progress.streakDays} ngày</span>
                </div>
              </div>
            </div>

            {/* XP Progress Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className={mutedTextClass}>
                  {rank.isMaxLevel ? 'Đã đạt cấp tối đa ✨' : `Tiến độ lên Lv.${rank.level + 1}`}
                </span>
                <span className="font-black text-rose-500 tabular-nums">
                  {rank.isMaxLevel
                    ? 'MAX'
                    : `${rank.currentLevelXp} / ${rank.nextLevelXp} XP (${rank.progressPercent}%)`}
                </span>
              </div>
              <div
                className={`w-full h-2.5 rounded-full overflow-hidden ${
                  isDark ? 'bg-slate-950/80' : 'bg-rose-100'
                }`}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF6B8B] via-[#F43F5E] to-[#F59E0B] transition-all duration-300"
                  style={{ width: `${rank.progressPercent}%` }}
                />
              </div>
            </div>

            {/* Compact Stats Strip */}
            <div className="grid grid-cols-3 gap-2 pt-0.5">
              <div
                className={`rounded-xl border px-2 py-1.5 text-center ${
                  isDark ? 'bg-slate-950/45 border-white/10' : 'bg-white/90 border-rose-100'
                }`}
              >
                <div className={`text-[10px] font-bold flex items-center justify-center gap-1 ${mutedTextClass}`}>
                  <Gamepad2 className="w-3 h-3 text-rose-500" />
                  <span>Số ván</span>
                </div>
                <div className="font-black text-sm tabular-nums">{progress.totalMatches}</div>
              </div>
              <div
                className={`rounded-xl border px-2 py-1.5 text-center ${
                  isDark ? 'bg-slate-950/45 border-white/10' : 'bg-white/90 border-rose-100'
                }`}
              >
                <div className={`text-[10px] font-bold flex items-center justify-center gap-1 ${mutedTextClass}`}>
                  <Trophy className="w-3 h-3 text-amber-500" />
                  <span>Chiến thắng</span>
                </div>
                <div className="font-black text-sm tabular-nums">{progress.totalWins}</div>
              </div>
              <div
                className={`rounded-xl border px-2 py-1.5 text-center ${
                  isDark ? 'bg-slate-950/45 border-white/10' : 'bg-white/90 border-rose-100'
                }`}
              >
                <div className={`text-[10px] font-bold flex items-center justify-center gap-1 ${mutedTextClass}`}>
                  <Sparkles className="w-3 h-3 text-purple-500" />
                  <span>Cúp đã đoạt</span>
                </div>
                <div className="font-black text-sm tabular-nums">{progress.totalTournamentsWon}</div>
              </div>
            </div>
          </div>

          {/* Daily Quests List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-black uppercase tracking-wider text-rose-500">
                Nhiệm vụ hôm nay ({progress.dailyDate})
              </span>
              {unclaimedCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                  🎁 {unclaimedCount} phần thưởng chờ nhận!
                </span>
              )}
            </div>

            <div className="space-y-2">
              {progress.dailyQuests.map((q) => {
                const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                const canClaim = !q.claimed && q.progress >= q.target;
                const categoryBadge =
                  q.kind === 'play_category' && q.category
                    ? QUEST_CATEGORY_BADGES[q.category]
                    : null;

                return (
                  <div
                    key={q.id}
                    data-daily-quest-kind={q.kind}
                    className={`rounded-2xl border p-2.5 sm:p-3 flex items-center justify-between gap-2.5 sm:gap-3 transition ${
                      canClaim
                        ? isDark
                          ? 'bg-amber-500/15 border-amber-300/70'
                          : 'bg-amber-50/90 border-amber-300'
                        : cardClass
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span aria-hidden="true" className="text-xl sm:text-2xl shrink-0">
                        {q.emoji}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <span className="font-black text-xs sm:text-sm leading-tight truncate">
                              {q.title}
                            </span>
                            {categoryBadge && q.category && (
                              <span
                                data-quest-category={q.category}
                                className={`px-1.5 py-0.5 rounded-full border text-[9.5px] font-black leading-none shrink-0 ${
                                  isDark ? categoryBadge.darkClass : categoryBadge.lightClass
                                }`}
                              >
                                {categoryBadge.emoji} {categoryBadge.label}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-black text-rose-500 shrink-0 tabular-nums">
                            +{q.rewardXp} XP
                          </span>
                        </div>
                        <p className={`text-[11px] font-medium leading-snug line-clamp-2 ${mutedTextClass}`}>
                          {q.description}
                        </p>
                        <div className="flex items-center gap-2">
                          <div
                            className={`flex-1 h-1.5 rounded-full overflow-hidden ${
                              isDark ? 'bg-slate-950/80' : 'bg-white'
                            }`}
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                q.claimed
                                  ? 'bg-emerald-500'
                                  : canClaim
                                    ? 'bg-amber-400'
                                    : 'bg-rose-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className={`text-[10px] font-black tabular-nums shrink-0 ${mutedTextClass}`}>
                            {q.progress}/{q.target}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {q.claimed ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-500 text-[11px] font-black">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Đã nhận</span>
                        </span>
                      ) : canClaim ? (
                        <button
                          type="button"
                          onClick={() => handleClaim(q.id)}
                          className="arcade-btn-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 text-white text-xs font-black shadow-sm cursor-pointer"
                        >
                          <Gift className="w-3.5 h-3.5" />
                          <span>Nhận +{q.rewardXp} XP</span>
                        </button>
                      ) : (
                        <span
                          className={`inline-flex items-center px-2.5 py-1.5 rounded-xl border text-[10px] font-extrabold ${
                            isDark
                              ? 'bg-slate-900/70 border-white/10 text-slate-400'
                              : 'bg-white border-rose-100 text-slate-500'
                          }`}
                        >
                          Đang làm
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
