import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Calendar, CheckCircle2, Flame, Gift, Sparkles, X } from 'lucide-react';
import {
  DAILY_CHECKIN_REWARDS,
  canClaimTodayCheckin,
  claimTodayCheckin,
  getNextCheckinRewardDay,
  useDailyCheckin,
} from '../utils/dailyCheckinStore';
import { soundManager, triggerHaptic } from '../utils/sound';

export interface DailyCheckinModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
}

export function DailyCheckinModal({
  isOpen,
  onClose,
  isDark = false,
}: DailyCheckinModalProps) {
  const checkin = useDailyCheckin();
  const [rewardToast, setRewardToast] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!rewardToast) return;
    const t = window.setTimeout(() => setRewardToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [rewardToast]);

  if (!isOpen) return null;

  const canClaim = canClaimTodayCheckin(checkin);
  const targetDay = getNextCheckinRewardDay(checkin);

  const handleClaim = () => {
    const res = claimTodayCheckin();
    if (!res.claimed || !res.reward) {
      soundManager.playAlert();
      setRewardToast(res.error ?? 'Bạn đã nhận quà hôm nay rồi!');
      return;
    }
    soundManager.playWin();
    triggerHaptic('success');
    try {
      confetti({ particleCount: 60, spread: 75, origin: { y: 0.58 } });
    } catch {
      // ignore in headless mode
    }
    setRewardToast(
      `🎉 Nhận Quà Ngày ${res.reward.day} thành công: +${res.reward.treats} 🍪 Bánh Quy Tim & +${res.reward.xp} Love XP!`
    );
  };

  const modalShellClass = isDark
    ? 'bg-slate-900 border-amber-300/35 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Điểm Danh Tình Yêu 7 Ngày"
      data-daily-checkin-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[90dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
      >
        {/* Header */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/12 bg-gradient-to-r from-amber-500/20 via-rose-500/20 to-pink-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-amber-50 via-rose-50 to-pink-50'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Calendar className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                📅 Điểm Danh Tình Yêu 7 Ngày
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Ghé chơi cùng nhau mỗi ngày nhận 🍪 Bánh Quy Tim &amp; Love XP — Ngày 7 mở Rương Đại Tiệc!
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
          {/* Streak Status Strip */}
          <div
            className={`rounded-2xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${
              isDark
                ? 'bg-slate-800/95 border-white/15'
                : 'bg-rose-50/80 border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap text-xs font-black">
              <span className={`inline-flex items-center gap-1 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                <Flame className="w-4 h-4 fill-amber-500/30 text-amber-500" />
                Chuỗi: {checkin.streak} ngày
              </span>
              <span className={mutedTextClass}>
                Tiến độ: {checkin.cycleDay}/7 · Tổng {checkin.totalClaims} lần
              </span>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                canClaim
                  ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white'
                  : isDark
                  ? 'bg-emerald-500/25 text-emerald-200'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {canClaim ? `✨ Quà Ngày ${targetDay} sẵn sàng!` : '✓ Đã nhận quà hôm nay'}
            </span>
          </div>

          {rewardToast && (
            <div
              role="status"
              className="anim-tile-pop px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-black text-center shadow-sm"
            >
              {rewardToast}
            </div>
          )}

          {/* 7-Day Reward Tile Grid (Day 7 = Double-wide Golden Chest!) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DAILY_CHECKIN_REWARDS.map((r) => {
              const isClaimed = r.day <= checkin.cycleDay;
              const isTodayTarget = canClaim && r.day === targetDay;
              const isGrand = Boolean(r.isGrandChest);

              let tileStyle = isDark
                ? 'bg-slate-800/85 border-white/15 text-slate-100'
                : 'bg-white border-rose-200 text-[#2D1B2E]';

              if (isClaimed) {
                tileStyle = isDark
                  ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-100'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-950';
              } else if (isTodayTarget) {
                tileStyle = isDark
                  ? 'bg-gradient-to-br from-rose-900/75 to-amber-900/75 border-amber-400 text-white shadow-md'
                  : 'bg-gradient-to-br from-rose-50 to-amber-50 border-rose-500 text-[#2D1B2E] shadow-md';
              } else if (isGrand) {
                tileStyle = isDark
                  ? 'bg-gradient-to-r from-amber-950/80 via-yellow-900/60 to-rose-950/80 border-amber-400/60 text-amber-100'
                  : 'bg-gradient-to-r from-amber-50 via-yellow-50 to-rose-50 border-amber-400 text-amber-950';
              }

              return (
                <div
                  key={r.day}
                  className={`rounded-2xl border-2 p-2.5 flex flex-col justify-between gap-1.5 relative ${
                    isGrand ? 'col-span-2' : ''
                  } ${tileStyle}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-black uppercase tracking-wider opacity-85">
                      Ngày {r.day}
                    </span>
                    {isClaimed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : isTodayTarget ? (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black">
                        Hôm nay!
                      </span>
                    ) : isGrand ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-500/20 text-[9.5px] font-black text-amber-500 shrink-0">
                        <Sparkles className="w-3 h-3" />
                        <span>Rương Vàng</span>
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`${isGrand ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'} leading-none shrink-0`}
                    >
                      {r.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black leading-tight truncate">{r.title}</div>
                      <div
                        className={`text-[11px] font-extrabold mt-0.5 tabular-nums ${
                          isDark ? 'text-amber-300' : 'text-amber-700'
                        }`}
                      >
                        +{r.treats} 🍪 · +{r.xp} XP
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Primary Claim CTA */}
          <button
            type="button"
            onClick={handleClaim}
            disabled={!canClaim}
            className={`arcade-btn-3d w-full py-2.5 sm:py-3 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md ${
              canClaim
                ? 'bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white cursor-pointer'
                : isDark
                ? 'bg-slate-800 text-slate-400 border border-white/10 cursor-not-allowed'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span>
              {canClaim
                ? `🎁 Nhận Quà Điểm Danh Ngày ${targetDay} Hôm Nay!`
                : '✓ Đã Điểm Danh Hôm Nay — Quay Lại Ngày Mai Nhé 💕'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
