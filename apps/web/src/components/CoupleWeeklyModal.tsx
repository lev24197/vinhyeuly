import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Gift, Trophy, X } from 'lucide-react';
import {
  WEEKLY_GRAND_TREATS,
  WEEKLY_GRAND_XP,
  claimWeeklyGrandTrophy,
  claimWeeklyMission,
  useWeeklyChallenge,
} from '../utils/weeklyChallengeStore';
import { soundManager, triggerHaptic } from '../utils/sound';

export interface CoupleWeeklyModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
}

export function CoupleWeeklyModal({
  isOpen,
  onClose,
  isDark = false,
}: CoupleWeeklyModalProps) {
  const weekly = useWeeklyChallenge();
  const [rewardToast, setRewardToast] = useState<string | null>(null);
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

  const showToast = (msg: string) => {
    setRewardToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setRewardToast(null);
      toastTimerRef.current = null;
    }, 2800);
  };

  const handleClaimMission = (missionId: string) => {
    const res = claimWeeklyMission(missionId);
    if (res.claimed) {
      soundManager.playWin();
      triggerHaptic('success');
      showToast(
        `🎁 Đã nhận +${res.xpAwarded} Love XP · +${res.treatsAwarded} 🍪 Bánh Quy Tim!`,
      );
    }
  };

  const handleClaimGrand = () => {
    const res = claimWeeklyGrandTrophy();
    if (res.claimed) {
      soundManager.playWin();
      triggerHaptic('success');
      showToast(
        `🏆 Vô địch Cúp Tuần Hoàn Hảo! Nhận +${res.xpAwarded} Love XP · +${res.treatsAwarded} 🍪!`,
      );
    }
  };

  const claimedMissionsCount = weekly.missions.filter((m) => m.claimed).length;
  const allMissionsClaimed =
    weekly.missions.length > 0 && claimedMissionsCount === weekly.missions.length;

  const modalShellClass = isDark
    ? 'bg-slate-900 border-amber-300/40 text-slate-50'
    : 'bg-[#FFFDFB] border-amber-200 text-[#2D1B2E]';
  const cardClass = isDark
    ? 'bg-slate-800/90 border-white/12 text-slate-100'
    : 'bg-amber-50/70 border-amber-200/80 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Thử Thách Tuần Của Hai Đứa"
      data-weekly-modal="true"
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
              ? 'border-white/12 bg-gradient-to-r from-amber-500/20 via-rose-500/15 to-violet-500/20'
              : 'border-amber-200/80 bg-gradient-to-r from-amber-50 via-rose-50 to-orange-50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Trophy className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-black text-sm sm:text-base leading-tight">
                  🏆 Thử Thách Tuần Của Hai Đứa
                </h2>
                <span
                  data-weekly-badge="true"
                  className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black leading-none"
                >
                  Tuần #{String(weekly.weekNumber).padStart(2, '0')} · Còn {weekly.daysLeft} ngày
                </span>
              </div>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Hoàn thành 3 nhiệm vụ tuần để mở khóa Cúp Tuần Hoàn Hảo (+{WEEKLY_GRAND_XP} XP · +
                {WEEKLY_GRAND_TREATS} 🍪)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thử thách tuần"
            className={`p-1.5 rounded-xl border transition cursor-pointer shrink-0 ${
              isDark
                ? 'bg-slate-800 border-white/15 text-slate-200 hover:bg-slate-700'
                : 'bg-white border-amber-200 text-slate-600 hover:bg-amber-50'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 space-y-3 [@media(max-height:500px)]:space-y-2">
          {rewardToast && (
            <div
              role="status"
              data-weekly-reward-toast="true"
              className={`rounded-2xl px-3 py-2 text-xs font-extrabold anim-tile-pop ${
                isDark
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/45'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              {rewardToast}
            </div>
          )}

          {/* 3 Rotating Weekly Mission Cards */}
          <div className="space-y-2">
            {weekly.missions.map((mission) => {
              const pct = Math.min(100, Math.round((mission.progress / mission.target) * 100));
              const canClaim = mission.progress >= mission.target && !mission.claimed;
              return (
                <div
                  key={mission.id}
                  data-weekly-mission-id={mission.id}
                  className={`rounded-2xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${cardClass}`}
                >
                  <div className="flex items-start gap-2.5 flex-1 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 text-lg flex items-center justify-center shrink-0 shadow-xs"
                    >
                      {mission.emoji}
                    </span>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-black truncate">
                          {mission.title}
                        </span>
                        <span
                          className={`text-[11px] font-black tabular-nums shrink-0 ${
                            isDark ? 'text-amber-300' : 'text-amber-700'
                          }`}
                        >
                          {mission.progress}/{mission.target}
                        </span>
                      </div>
                      <p className={`text-[10.5px] font-semibold ${mutedTextClass}`}>
                        {mission.description}
                      </p>
                      <div
                        className={`h-2 rounded-full overflow-hidden ${
                          isDark ? 'bg-slate-950/75' : 'bg-white border border-amber-200/80'
                        }`}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            mission.claimed
                              ? 'bg-emerald-500'
                              : 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center justify-end">
                    {mission.claimed ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-500 text-[11px] font-black">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Đã nhận</span>
                      </span>
                    ) : canClaim ? (
                      <button
                        type="button"
                        onClick={() => handleClaimMission(mission.id)}
                        data-weekly-claim-btn={mission.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[11px] font-black shadow-sm hover:brightness-105 active:scale-95 transition cursor-pointer"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>
                          Nhận +{mission.rewardXp} XP · +{mission.rewardTreats} 🍪
                        </span>
                      </button>
                    ) : (
                      <span
                        className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-extrabold border ${
                          isDark
                            ? 'bg-slate-900/70 border-white/10 text-slate-300'
                            : 'bg-white border-amber-200 text-amber-900'
                        }`}
                      >
                        +{mission.rewardXp} XP · +{mission.rewardTreats} 🍪
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Weekly Grand Trophy Banner */}
          <div
            data-weekly-grand-banner="true"
            className={`rounded-2xl border-2 p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              weekly.grandTrophyClaimed
                ? isDark
                  ? 'bg-emerald-500/15 border-emerald-400/50'
                  : 'bg-emerald-50 border-emerald-300'
                : allMissionsClaimed
                  ? isDark
                    ? 'bg-amber-500/20 border-amber-300/75'
                    : 'bg-gradient-to-r from-amber-50 via-yellow-50 to-rose-50 border-amber-400'
                  : isDark
                    ? 'bg-slate-800/80 border-white/15'
                    : 'bg-white border-amber-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                aria-hidden="true"
                className="w-11 h-11 rounded-2xl bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-500 text-2xl flex items-center justify-center shadow-sm shrink-0"
              >
                🏆
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black">
                  Cúp Tuần Hoàn Hảo ({claimedMissionsCount}/{weekly.missions.length} nhiệm vụ)
                </div>
                <p className={`text-[11px] font-semibold ${mutedTextClass}`}>
                  Phần thưởng lớn: +{WEEKLY_GRAND_XP} Love XP · +{WEEKLY_GRAND_TREATS} 🍪 Bánh Quy
                  Tim
                  {weekly.totalTrophiesClaimedEver > 0
                    ? ` · Đã đạt ${weekly.totalTrophiesClaimedEver} Cúp Tuần!`
                    : ''}
                </p>
              </div>
            </div>

            <div className="shrink-0">
              {weekly.grandTrophyClaimed ? (
                <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 text-white text-xs font-black">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Đã nhận Cúp Tuần!</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={!allMissionsClaimed}
                  onClick={handleClaimGrand}
                  data-weekly-grand-claim="true"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white text-xs font-black shadow-sm hover:brightness-105 active:scale-95 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span aria-hidden="true">🎁</span>
                  <span>
                    {allMissionsClaimed
                      ? `Nhận +${WEEKLY_GRAND_XP} XP · +${WEEKLY_GRAND_TREATS} 🍪`
                      : `Còn ${Math.max(0, weekly.missions.length - claimedMissionsCount)} nhiệm vụ`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
