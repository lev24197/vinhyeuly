import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Calendar, Check, ChevronDown, Heart, Pencil, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  DAILY_SWEET_PROMPTS,
  computeLoveStats,
  formatLocalDateIso,
  getDailyPromptIndex,
  getShuffledPrompt,
  loadLoveMemory,
  parseIsoDateParts,
  saveLoveMemory,
  type LoveMemoryData,
} from '../utils/loveMemory';

export interface LoveCounterCardProps {
  defaultPartnerA?: string;
  className?: string;
  onOpenPassport?: () => void;
}

const UPCOMING_MILESTONES: ReadonlyArray<{ days: number; label: string; shortLabel: string }> = [
  { days: 30, label: '30 Ngày', shortLabel: '30 Ngày' },
  { days: 100, label: '100 Ngày', shortLabel: '100 Ngày' },
  { days: 180, label: '6 Tháng (180 Ngày)', shortLabel: '6 Tháng' },
  { days: 200, label: '200 Ngày', shortLabel: '200 Ngày' },
  { days: 365, label: '1 Năm (365 Ngày)', shortLabel: '1 Năm' },
  { days: 500, label: '500 Ngày', shortLabel: '500 Ngày' },
  { days: 730, label: '2 Năm (730 Ngày)', shortLabel: '2 Năm' },
  { days: 1000, label: '1.000 Ngày', shortLabel: '1.000 Ngày' },
];

const MS_PER_DAY = 86_400_000;

function formatMilestoneCalendarDate(startDateIso: string, milestoneDays: number): string {
  const parts = parseIsoDateParts(startDateIso);
  if (!parts) return '';
  const target = new Date(parts.utcMs + Math.max(0, milestoneDays - 1) * MS_PER_DAY);
  const dd = String(target.getUTCDate()).padStart(2, '0');
  const mm = String(target.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = target.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getUpcomingMilestoneCountdown(daysTogether: number): {
  daysLeft: number;
  label: string;
  isToday: boolean;
} {
  for (const m of UPCOMING_MILESTONES) {
    if (daysTogether === m.days) {
      return { daysLeft: 0, label: m.label, isToday: true };
    }
    if (m.days > daysTogether) {
      return { daysLeft: m.days - daysTogether, label: m.label, isToday: false };
    }
  }
  const nextCentury = Math.ceil((daysTogether + 1) / 100) * 100;
  const nextYearNum = Math.floor(daysTogether / 365) + 1;
  const nextYearDays = nextYearNum * 365;
  if (nextYearDays <= nextCentury) {
    return {
      daysLeft: Math.max(1, nextYearDays - daysTogether),
      label: `${nextYearNum} Năm (${nextYearDays.toLocaleString('vi-VN')} Ngày)`,
      isToday: false,
    };
  }
  return {
    daysLeft: Math.max(1, nextCentury - daysTogether),
    label: `${nextCentury.toLocaleString('vi-VN')} Ngày`,
    isToday: false,
  };
}

export function LoveCounterCard({
  defaultPartnerA,
  className = '',
  onOpenPassport,
}: LoveCounterCardProps) {
  const [memory, setMemory] = useState<LoveMemoryData>(() => {
    const loaded = loadLoveMemory();
    if (!loaded.startDate && defaultPartnerA?.trim() && loaded.partnerA === 'Vinh') {
      return { ...loaded, partnerA: defaultPartnerA.trim().slice(0, 24) };
    }
    return loaded;
  });

  const [isEditing, setIsEditing] = useState(false);
  const [showMilestones, setShowMilestones] = useState(false);
  const [draftA, setDraftA] = useState(memory.partnerA);
  const [draftB, setDraftB] = useState(memory.partnerB);
  const [draftDate, setDraftDate] = useState(memory.startDate ?? '');
  const [formError, setFormError] = useState<string | null>(null);
  const [promptIndex, setPromptIndex] = useState<number>(() => getDailyPromptIndex(new Date()));
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const todayIso = useMemo(() => formatLocalDateIso(new Date()), []);
  const stats = useMemo(() => computeLoveStats(memory.startDate, new Date()), [memory.startDate]);
  const upcomingMilestone = useMemo(
    () => (stats ? getUpcomingMilestoneCountdown(stats.daysTogether) : null),
    [stats]
  );
  const milestoneTimeline = useMemo(() => {
    if (!stats) return [];
    let foundNext = false;
    return UPCOMING_MILESTONES.map((m) => {
      const reached = stats.daysTogether > m.days;
      const isToday = stats.daysTogether === m.days;
      const daysLeft = Math.max(0, m.days - stats.daysTogether);
      const isNextUpcoming = !reached && !isToday && !foundNext;
      if (isNextUpcoming) foundNext = true;
      return {
        ...m,
        dateLabel: formatMilestoneCalendarDate(stats.startDate, m.days),
        reached,
        isToday,
        daysLeft,
        isNextUpcoming,
      };
    });
  }, [stats]);
  const reachedMilestonesCount = useMemo(
    () => milestoneTimeline.filter((m) => m.reached || m.isToday).length,
    [milestoneTimeline]
  );
  const nextMilestoneProgressPct = useMemo(() => {
    if (!stats || !upcomingMilestone) return 0;
    if (upcomingMilestone.isToday) return 100;
    let prevDays = 0;
    let nextDays = stats.daysTogether + upcomingMilestone.daysLeft;
    for (const m of UPCOMING_MILESTONES) {
      if (m.days <= stats.daysTogether) {
        prevDays = m.days;
      } else {
        nextDays = m.days;
        break;
      }
    }
    const span = Math.max(1, nextDays - prevDays);
    return Math.min(100, Math.max(4, Math.round(((stats.daysTogether - prevDays) / span) * 100)));
  }, [stats, upcomingMilestone]);
  const currentPrompt = DAILY_SWEET_PROMPTS[promptIndex] ?? DAILY_SWEET_PROMPTS[0];

  const openEditor = () => {
    setDraftA(memory.partnerA);
    setDraftB(memory.partnerB);
    setDraftDate(memory.startDate ?? '');
    setFormError(null);
    setIsEditing(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!draftDate.trim()) {
      setFormError('Chọn ngày bắt đầu yêu nhau nhé 💕');
      return;
    }
    const check = computeLoveStats(draftDate, new Date());
    if (!check) {
      setFormError('Ngày bắt đầu không hợp lệ hoặc nằm ở tương lai.');
      return;
    }

    const updated = saveLoveMemory({
      partnerA: draftA,
      partnerB: draftB,
      startDate: draftDate,
    });
    setMemory(updated);
    setFormError(null);
    setIsEditing(false);
  };

  const handleShufflePrompt = () => {
    if (copyTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setCopiedPrompt(false);
    setPromptIndex((cur) => getShuffledPrompt(cur).index);
  };

  const handleCopyPrompt = async () => {
    const shareText = `“${currentPrompt}” 💕 — Góc Game Hai Đứa`;
    let copied = false;

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = shareText;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      document.body.appendChild(textarea);
      try {
        textarea.select();
        textarea.setSelectionRange(0, shareText.length);
        document.execCommand('copy');
        copied = true;
      } catch {
        copied = false;
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (copied && typeof window !== 'undefined') {
      setCopiedPrompt(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedPrompt(false);
        copyTimerRef.current = null;
      }, 2000);
    }
  };

  const formatDurationLabel = () => {
    if (!stats) return '';
    const parts: string[] = [];
    if (stats.years > 0) parts.push(`${stats.years} năm`);
    if (stats.months > 0) parts.push(`${stats.months} tháng`);
    if (stats.remainingDays > 0 || parts.length === 0) {
      parts.push(`${stats.remainingDays} ngày`);
    }
    return parts.join(' ');
  };

  const showForm = !stats || isEditing;

  return (
    <section
      aria-label="Kỷ niệm hai đứa"
      style={{
        backgroundColor: 'var(--theme-surface, #FFFFFF)',
        borderColor: 'var(--theme-border, #FECDD3)',
        color: 'var(--theme-ink, #2D1B2E)',
      }}
      className={`rounded-2xl sm:rounded-3xl border-2 shadow-sm p-3 sm:p-4 transition-colors ${className}`}
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-3.5 items-stretch">
        {/* LEFT COLUMN: Love Counter or Compact Setup Form */}
        <div className="md:col-span-7 flex flex-col justify-center">
          {!showForm && stats ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    style={{
                      background:
                        'linear-gradient(135deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #FF9A76))',
                    }}
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center text-white shadow-sm shrink-0"
                  >
                    <Heart className="w-5 h-5 fill-white" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        style={{
                          borderColor: 'var(--theme-border, #FECDD3)',
                        }}
                        className="text-[11px] font-black px-2 py-0.5 rounded-full border bg-rose-500/10 text-rose-500 whitespace-nowrap"
                      >
                        {memory.partnerA} 💕 {memory.partnerB}
                      </span>
                      {stats.isMilestoneToday && stats.todayMilestoneLabel && (
                        <span className="text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 whitespace-nowrap animate-pulse">
                          🎉 Kỷ niệm {stats.todayMilestoneLabel}!
                        </span>
                      )}
                    </div>

                    <h3 className="text-base sm:text-lg font-black leading-tight mt-0.5">
                      💕 Đã bên nhau{' '}
                      <span className="text-rose-500 tabular-nums">
                        {stats.daysTogether.toLocaleString('vi-VN')}
                      </span>{' '}
                      ngày
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onOpenPassport && (
                    <button
                      type="button"
                      onClick={onOpenPassport}
                      data-love-passport-shortcut="true"
                      style={{
                        borderColor: 'var(--theme-border, #FECDD3)',
                        color: 'var(--theme-accent-from, #E11D48)',
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border bg-rose-500/10 hover:bg-rose-500/20 text-[10.5px] font-black transition cursor-pointer shrink-0 whitespace-nowrap"
                      title="Mở Hộ Chiếu Tình Yêu 1080×600"
                    >
                      <span aria-hidden="true">🎫</span>
                      <span>Hộ Chiếu</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openEditor}
                    style={{ borderColor: 'var(--theme-border, #FECDD3)' }}
                    className="p-1.5 rounded-xl border hover:bg-rose-500/10 transition cursor-pointer shrink-0"
                    title="Chỉnh sửa ngày kỷ niệm"
                    aria-label="Chỉnh sửa ngày kỷ niệm"
                  >
                    <Pencil className="w-3.5 h-3.5 opacity-75" />
                  </button>
                </div>
              </div>

              {/* Next Milestone Progress Bar & Countdown / Celebration Pill */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {upcomingMilestone && (
                    <div
                      data-love-milestone-pill="true"
                      data-love-milestone-today={upcomingMilestone.isToday ? 'true' : 'false'}
                      style={
                        upcomingMilestone.isToday
                          ? undefined
                          : { color: 'var(--theme-ink, #2D1B2E)' }
                      }
                      className={
                        upcomingMilestone.isToday
                          ? 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-rose-400 text-slate-950 border border-amber-500 text-[11px] font-black shadow-xs'
                          : 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/60 text-[11px] font-black'
                      }
                    >
                      <span>
                        {upcomingMilestone.isToday
                          ? `🎉 Chúc mừng cột mốc ${stats.daysTogether.toLocaleString('vi-VN')} ngày!`
                          : `💕 Còn ${upcomingMilestone.daysLeft} ngày tới mốc ${upcomingMilestone.label}!`}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowMilestones((prev) => !prev)}
                    aria-expanded={showMilestones}
                    data-love-milestones-toggle="true"
                    style={{
                      backgroundColor: showMilestones
                        ? 'var(--theme-accent-from, #FF6B8B)'
                        : 'var(--theme-bg, #FFF8F3)',
                      borderColor: showMilestones
                        ? 'transparent'
                        : 'var(--theme-border, #FECDD3)',
                      color: showMilestones ? '#FFFFFF' : 'var(--theme-ink, #2D1B2E)',
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-black transition cursor-pointer whitespace-nowrap"
                  >
                    <span aria-hidden="true">✨</span>
                    <span>Cột Mốc Yêu Nhau</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${showMilestones ? 'rotate-180' : ''}`}
                    />
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold">
                  <span style={{ color: 'var(--theme-muted-ink, #64748B)' }}>
                    Từ {stats.startDate.split('-').reverse().join('/')} ({formatDurationLabel()})
                  </span>
                  <span className="inline-flex items-center gap-1 font-extrabold text-rose-500">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    Tiến độ {stats.progressPercent}% ✨
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-rose-500/15 overflow-hidden">
                  <div
                    style={{
                      width: `${stats.progressPercent}%`,
                      background:
                        'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #FF9A76))',
                    }}
                    className="h-full rounded-full transition-all duration-500"
                  />
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-black text-xs sm:text-sm">
                  <Calendar className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>💌 Đặt ngày bắt đầu yêu nhau để đếm kỷ niệm hai đứa!</span>
                </div>
                {stats && isEditing && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="p-1 rounded-lg hover:bg-rose-500/10 cursor-pointer shrink-0"
                    aria-label="Đóng chỉnh sửa"
                  >
                    <X className="w-4 h-4 opacity-70" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={draftA}
                  onChange={(e) => setDraftA(e.target.value)}
                  maxLength={24}
                  placeholder="Tên bạn"
                  aria-label="Tên người thứ nhất"
                  style={{
                    backgroundColor: 'var(--theme-bg, #FFF8F3)',
                    borderColor: 'var(--theme-border, #FECDD3)',
                    color: 'var(--theme-ink, #2D1B2E)',
                  }}
                  className="w-24 sm:w-28 h-8 px-2.5 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-rose-400/50"
                />
                <span className="text-xs font-black text-rose-500">💕</span>
                <input
                  type="text"
                  value={draftB}
                  onChange={(e) => setDraftB(e.target.value)}
                  maxLength={24}
                  placeholder="Người thương"
                  aria-label="Tên người thứ hai"
                  style={{
                    backgroundColor: 'var(--theme-bg, #FFF8F3)',
                    borderColor: 'var(--theme-border, #FECDD3)',
                    color: 'var(--theme-ink, #2D1B2E)',
                  }}
                  className="w-24 sm:w-28 h-8 px-2.5 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-rose-400/50"
                />
                <input
                  type="date"
                  value={draftDate}
                  max={todayIso}
                  onChange={(e) => {
                    setDraftDate(e.target.value);
                    setFormError(null);
                  }}
                  aria-label="Ngày bắt đầu yêu nhau"
                  style={{
                    backgroundColor: 'var(--theme-bg, #FFF8F3)',
                    borderColor: 'var(--theme-border, #FECDD3)',
                    color: 'var(--theme-ink, #2D1B2E)',
                  }}
                  className="flex-1 min-w-[130px] h-8 px-2.5 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-rose-400/50"
                />
                <button
                  type="submit"
                  style={{
                    background:
                      'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #FF9A76))',
                  }}
                  className="h-8 px-3 rounded-xl text-white font-black text-xs shadow-xs hover:brightness-105 inline-flex items-center gap-1 transition cursor-pointer shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  Lưu
                </button>
              </div>

              {formError && (
                <p className="text-[11px] font-extrabold text-rose-500">{formError}</p>
              )}
            </form>
          )}
        </div>

        {/* RIGHT COLUMN: Daily Sweet Prompt with 1-Tap Copy & Shuffle */}
        <div
          style={{
            backgroundColor: 'var(--theme-bg, #FFF8F3)',
            borderColor: 'var(--theme-border, #FECDD3)',
          }}
          className="md:col-span-5 rounded-2xl border px-3 py-2 sm:py-2.5 flex flex-col justify-between gap-1.5 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-rose-500 shrink-0">
              💌 Lời Nhắn Hôm Nay
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleCopyPrompt}
                data-love-copy-prompt="true"
                data-love-copy-state={copiedPrompt ? 'copied' : 'idle'}
                aria-label="Sao chép lời nhắn hôm nay để gửi người thương"
                title="Sao chép lời nhắn hôm nay để gửi người thương"
                style={
                  copiedPrompt
                    ? undefined
                    : {
                        borderColor: 'var(--theme-border, #FECDD3)',
                        color: 'var(--theme-ink, #2D1B2E)',
                      }
                }
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-extrabold transition cursor-pointer shrink-0 whitespace-nowrap active:scale-95 ${
                  copiedPrompt
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-xs'
                    : 'bg-rose-500/15 hover:bg-rose-500/25'
                }`}
              >
                <span aria-hidden="true">{copiedPrompt ? '✅' : '💌'}</span>
                <span role="status" aria-live="polite">
                  {copiedPrompt ? 'Đã copy!' : 'Copy'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleShufflePrompt}
                aria-label="Đổi câu lời nhắn ngọt ngào khác"
                style={{
                  borderColor: 'var(--theme-border, #FECDD3)',
                  color: 'var(--theme-ink, #2D1B2E)',
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-extrabold hover:bg-rose-500/15 transition cursor-pointer shrink-0 whitespace-nowrap active:scale-95"
                title="Đổi câu gợi ý ngọt ngào khác"
              >
                <RefreshCw aria-hidden="true" className="w-3 h-3 text-rose-500" />
                <span>Đổi câu</span>
              </button>
            </div>
          </div>

          <p className="text-xs sm:text-[13px] font-bold italic leading-snug">
            “{currentPrompt}”
          </p>
        </div>
      </div>

      {/* Collapsible Couple Anniversary Milestones Timeline */}
      {!showForm && stats && showMilestones && (
        <div
          data-love-milestones-panel="true"
          style={{
            backgroundColor: 'var(--theme-bg, #FFF8F3)',
            borderColor: 'var(--theme-border, #FECDD3)',
          }}
          className="mt-3 rounded-2xl border p-3 space-y-2.5"
        >
          {/* Progress Header toward Next Upcoming Milestone */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-black">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true">✨</span>
                <span>
                  Hành Trình Cột Mốc ({reachedMilestonesCount}/{UPCOMING_MILESTONES.length} đã đạt)
                </span>
              </span>
              {upcomingMilestone && (
                <span style={{ color: 'var(--theme-accent-from, #E11D48)' }}>
                  {upcomingMilestone.isToday
                    ? `🎉 Đạt mốc ${upcomingMilestone.label} (100%)`
                    : `Tới ${upcomingMilestone.label}: ${nextMilestoneProgressPct}%`}
                </span>
              )}
            </div>
            <div className="w-full h-2.5 rounded-full bg-black/10 overflow-hidden">
              <div
                style={{
                  width: `${nextMilestoneProgressPct}%`,
                  background:
                    'linear-gradient(90deg, var(--theme-accent-from, #FF6B8B), var(--theme-accent-to, #F59E0B))',
                }}
                className="h-full rounded-full transition-all duration-500"
              />
            </div>
          </div>

          {/* 8 Romantic Milestones Responsive Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {milestoneTimeline.map((m) => (
              <div
                key={m.days}
                data-love-milestone-item={m.days}
                style={{
                  backgroundColor: 'var(--theme-surface, #FFFFFF)',
                  borderColor: m.isToday
                    ? '#F59E0B'
                    : m.reached
                      ? '#10B981'
                      : m.isNextUpcoming
                        ? 'var(--theme-accent-from, #FF6B8B)'
                        : 'var(--theme-border, #FECDD3)',
                }}
                className="rounded-xl border-2 px-2.5 py-2 flex flex-col justify-between gap-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-black text-xs leading-tight truncate">
                    {m.shortLabel}
                  </span>
                  <span
                    style={
                      m.isToday || m.reached
                        ? undefined
                        : { color: 'var(--theme-ink, #2D1B2E)' }
                    }
                    className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-black whitespace-nowrap shrink-0 ${
                      m.isToday
                        ? 'bg-amber-400 text-slate-950'
                        : m.reached
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-500/20 border border-rose-400/40'
                    }`}
                  >
                    {m.isToday
                      ? '🎉 Hôm nay!'
                      : m.reached
                        ? '✅ Đã đạt'
                        : `Còn ${m.daysLeft} ngày`}
                  </span>
                </div>
                <div
                  style={{ color: 'var(--theme-muted-ink, #64748B)' }}
                  className="text-[10.5px] font-bold tabular-nums"
                >
                  📅 {m.dateLabel}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
