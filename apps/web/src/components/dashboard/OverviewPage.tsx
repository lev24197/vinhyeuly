import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  FileText,
  Flame,
  Headphones,
  Keyboard,
  Library,
  Mic,
  PenTool,
  Printer,
  Target,
  X,
} from 'lucide-react';
import {
  buildDailyWarmupPlan,
  evaluateSkillRoadmap,
  extractUniqueHanzi,
  getSkillMasterySummary,
  getTopWeakAreas,
  type StudyProgressState,
} from '@mandarin-studio/shared/progress';
import type { StudyTabId } from '../layout/AppShell';

export interface OverviewPlan30Snapshot {
  currentDay: number;
  completedDays: number;
  todayTitle?: string;
  todaySubtitle?: string;
  todayTasksDone?: number;
  todayTasksTotal?: number;
}

export interface OverviewPageProps<TTab extends StudyTabId = StudyTabId> {
  progress: StudyProgressState;
  userDisplayName?: string | null;
  plan30Summary?: OverviewPlan30Snapshot;
  onNavigate: (
    tab: TTab,
    options?: {
      subTab?: string;
      char?: string;
      lessonId?: string;
      text?: string;
      resourceId?: string;
    }
  ) => void;
  onAddAnkiChars?: (rawInput: string) => void;
  onRemoveAnkiChar?: (char: string) => void;
  /** Kept optional for backwards-compatible callers; TopBar gear owns Settings. */
  onOpenSettings?: () => void;
}

export function OverviewPage<TTab extends StudyTabId = StudyTabId>({
  progress,
  userDisplayName,
  plan30Summary,
  onNavigate,
  onAddAnkiChars,
  onRemoveAnkiChar,
}: OverviewPageProps<TTab>) {
  const [ankiInput, setAnkiInput] = useState('');
  const [ankiHint, setAnkiHint] = useState<string | null>(null);

  const summary = useMemo(() => getSkillMasterySummary(progress), [progress]);
  const weakAreas = useMemo(() => getTopWeakAreas(progress), [progress]);
  const roadmap = useMemo(() => evaluateSkillRoadmap(progress), [progress]);
  const dailyWarmup = useMemo(() => buildDailyWarmupPlan(progress), [progress]);

  const currentDay = Math.max(1, Math.min(30, plan30Summary?.currentDay ?? 1));
  const completedDays = Math.max(0, Math.min(30, plan30Summary?.completedDays ?? 0));
  const planPct = Math.round((completedDays / 30) * 100);

  const hasAnyActivity =
    summary.writingPracticedCount > 0 ||
    summary.toneAvgPct > 0 ||
    summary.grammarCompletedCount > 0 ||
    summary.listeningTotalDrills > 0 ||
    summary.practiceCompletedCount > 0;

  const nav = (
    tab: StudyTabId,
    options?: {
      subTab?: string;
      char?: string;
      lessonId?: string;
      text?: string;
      resourceId?: string;
    }
  ) => {
    onNavigate(tab as TTab, options);
  };

  const handleAnkiLaunch = (target: 'writing' | 'pronunciation') => {
    const cleanText = ankiInput.trim();
    const chars = extractUniqueHanzi(cleanText);
    if (chars.length === 0) {
      setAnkiHint('Hãy dán hoặc nhập ít nhất 1 chữ Hán (VD: 谢谢, 学习, 医院).');
      return;
    }
    setAnkiHint(null);
    onAddAnkiChars?.(cleanText);
    if (target === 'writing') {
      nav('writing', { char: chars[0] });
    } else {
      nav('pronunciation', { subTab: 'tones', text: chars.join('') });
    }
    setAnkiInput('');
  };

  const skillPulseItems = [
    {
      id: 'writing' as const,
      label: 'Viết chữ %',
      percent: summary.writingAvgPct,
      detail: `${summary.writingMasteredCount} chữ ≥85%`,
      color: 'var(--tone-1)',
      tab: 'writing' as const,
    },
    {
      id: 'tones' as const,
      label: 'Thanh điệu %',
      percent: summary.toneAvgPct,
      detail: `${summary.tonePairsGreenCount}/16 cặp xanh`,
      color: 'var(--tone-2)',
      tab: 'pronunciation' as const,
      subTab: 'tones',
    },
    {
      id: 'grammar' as const,
      label: 'Ngữ pháp',
      percent: Math.round((summary.grammarCompletedCount / Math.max(1, summary.grammarTotalCount)) * 100),
      detail: `${summary.grammarCompletedCount}/${summary.grammarTotalCount} bài`,
      color: 'var(--tone-3)',
      tab: 'grammar' as const,
    },
    {
      id: 'listening' as const,
      label: 'Luyện nghe',
      percent: summary.listeningAccuracyPct,
      detail: `${summary.listeningTotalDrills} lượt`,
      color: 'var(--tone-4)',
      tab: 'listening' as const,
    },
    {
      id: 'practice' as const,
      label: 'Gõ & Hội thoại',
      percent: Math.min(100, Math.round((summary.practiceCompletedCount / 15) * 100)),
      detail: `${summary.practiceCompletedCount}/15 bài`,
      color: 'var(--theme-accent)',
      tab: 'practice' as const,
    },
  ];

  return (
    <div className="space-y-5">
      {/* First-Read Today's Day X/30 Action Hero + Anki Companion Quick-Jump */}
      <section className="studio-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="tabular-nums inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--theme-accent-soft)',
                  color: 'var(--theme-accent)',
                }}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Ngày {currentDay} / 30
              </span>
              <span
                className="tabular-nums inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--theme-warning-soft)',
                  color: 'var(--theme-warning)',
                }}
              >
                <Flame className="w-3.5 h-3.5" />
                Chuỗi {progress.streak.current} ngày
              </span>
              {userDisplayName && (
                <span className="text-xs font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
                  Xin chào, <strong style={{ color: 'var(--theme-ink)' }}>{userDisplayName}</strong>
                </span>
              )}
            </div>

            <h1 className="text-lg sm:text-2xl font-bold leading-tight tracking-[-0.02em]">
              {plan30Summary?.todayTitle
                ? `Mục tiêu Ngày ${currentDay}: ${plan30Summary.todayTitle}`
                : `Bắt đầu Lộ Trình Ngày ${currentDay}/30 — Luyện Kỹ Năng Chủ Động`}
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
              {plan30Summary?.todaySubtitle ??
                'Song hành cùng Anki: 15–20 phút mỗi ngày luyện Phát âm %, Viết nét %, Ngữ pháp Việt↔Trung và Phản xạ nghe — không trùng thẻ từ vựng.'}
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => nav('plan30')}
              className="studio-press inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-ink)',
              }}
            >
              <span>Tiếp tục Ngày {currentDay}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
              <div
                className="w-24 h-1.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(4, planPct)}%`,
                    backgroundColor: completedDays >= 30 ? 'var(--theme-success)' : 'var(--theme-accent)',
                  }}
                />
              </div>
              <span className="tabular-nums font-semibold">{completedDays}/30 ngày hoàn thành</span>
            </div>
          </div>
        </div>

        {/* Anki Companion Quick-Jump Bar (L2 Recessed Well) */}
        <div
          className="rounded-2xl p-3.5 border space-y-2.5"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <PenTool className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
              Kèm Anki — Dán chữ Hán vừa ôn để luyện viết % hoặc soi thanh điệu
            </div>
            <span className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
              328 chữ offline · tự tải &gt;9.000 chữ
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={ankiInput}
              onChange={(e) => {
                setAnkiInput(e.target.value);
                if (ankiHint) setAnkiHint(null);
              }}
              placeholder="Dán chữ từ Anki (VD: 谢谢, 学习, 医院, 咖啡)..."
              className="flex-1 rounded-xl px-3.5 py-2 text-sm border"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleAnkiLaunch('writing')}
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
                className="studio-press flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PenTool className="w-3.5 h-3.5" />
                Tập viết %
              </button>
              <button
                type="button"
                onClick={() => handleAnkiLaunch('pronunciation')}
                className="studio-press flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-surface)',
                  borderColor: 'var(--theme-border)',
                  color: 'var(--theme-ink)',
                }}
              >
                <Mic className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                Soi thanh %
              </button>
            </div>
          </div>

          {ankiHint && (
            <div className="text-xs font-medium" style={{ color: 'var(--theme-danger)' }}>
              {ankiHint}
            </div>
          )}

          {progress.ankiWritingQueue.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-semibold mr-1" style={{ color: 'var(--theme-muted-ink)' }}>
                Hàng đợi Anki:
              </span>
              {progress.ankiWritingQueue.slice(0, 14).map((ch) => {
                const best = progress.writingScores[ch]?.best;
                return (
                  <div
                    key={ch}
                    className="inline-flex items-center rounded-lg border overflow-hidden"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => nav('writing', { char: ch })}
                      className="px-2 py-1 text-sm font-hanzi font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {ch}
                      {typeof best === 'number' && (
                        <span
                          className="tabular-nums text-[11px] font-sans font-bold"
                          style={{
                            color: best >= 85 ? 'var(--theme-success)' : 'var(--theme-warning)',
                          }}
                        >
                          {best}%
                        </span>
                      )}
                    </button>
                    {onRemoveAnkiChar && (
                      <button
                        type="button"
                        onClick={() => onRemoveAnkiChar(ch)}
                        className="px-1.5 py-1 border-l cursor-pointer"
                        style={{
                          borderColor: 'var(--theme-border)',
                          color: 'var(--theme-muted-ink)',
                        }}
                        aria-label={`Xóa chữ ${ch} khỏi hàng đợi`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 10-Minute Daily Active-Skill Warmup */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Target className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
            10 Phút Khởi Động Kỹ Năng Hôm Nay
          </h2>
          <span className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
            Tự chọn theo điểm yếu thực tế của bạn
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {dailyWarmup.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                nav(item.targetTab, {
                  subTab: item.actionPayload?.subTab,
                  char: item.actionPayload?.char,
                  lessonId: item.actionPayload?.lessonId,
                })
              }
              className="studio-card studio-press rounded-2xl p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--theme-accent-soft)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    {item.skillLabel}
                  </span>
                  <span className="tabular-nums text-[11px] font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
                    ~{item.durationMin} phút
                  </span>
                </div>
                <div className="text-sm font-semibold leading-snug">{item.title}</div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                  {item.reasonVi}
                </p>
              </div>
              <div
                className="text-xs font-bold inline-flex items-center gap-1"
                style={{ color: 'var(--theme-accent)' }}
              >
                Bắt đầu ngay
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Compact 5-Skill Pulse Strip + Analytics & Resources Quick Entry */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* 5-Skill Pulse Strip linking to Analytics */}
        <div className="studio-card rounded-2xl p-4 space-y-3.5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <BarChart3 className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                Nhịp Độ 5 Kỹ Năng Cốt Lõi
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                Mức sẵn sàng HSK 1–2:{' '}
                <strong className="tabular-nums" style={{ color: 'var(--theme-accent)' }}>
                  {summary.overallReadinessPct}%
                </strong>
              </p>
            </div>

            <button
              type="button"
              onClick={() => nav('analytics')}
              className="studio-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-accent)',
              }}
            >
              <span>Phân Tích &amp; Tối Ưu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {skillPulseItems.map((sk) => (
              <button
                key={sk.id}
                type="button"
                onClick={() => nav(sk.tab, sk.subTab ? { subTab: sk.subTab } : undefined)}
                className="studio-card-subtle studio-press rounded-xl p-2.5 text-left space-y-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold truncate">{sk.label}</span>
                  <span className="tabular-nums text-xs font-bold" style={{ color: sk.color }}>
                    {sk.percent}%
                  </span>
                </div>
                <div
                  className="w-full h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--theme-border)' }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${sk.percent > 0 ? Math.max(6, sk.percent) : 0}%`,
                      backgroundColor: sk.color,
                    }}
                  />
                </div>
                <div className="tabular-nums text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                  {sk.detail}
                </div>
              </button>
            ))}
          </div>

          {/* Contextual Weak-Point Strip or Intentional Beginner Note */}
          {!hasAnyActivity ? (
            <div
              className="rounded-xl px-3.5 py-2.5 border text-xs flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-muted-ink)',
              }}
            >
              <span>
                Hoàn thành 1 bài viết chữ hoặc đo thanh điệu đầu tiên để kích hoạt{' '}
                <strong style={{ color: 'var(--theme-ink)' }}>Radar điểm yếu tự động</strong>.
              </span>
              <button
                type="button"
                onClick={() => nav('writing', { char: '永' })}
                className="text-xs font-bold cursor-pointer underline"
                style={{ color: 'var(--theme-accent)' }}
              >
                Viết thử chữ 永 →
              </button>
            </div>
          ) : (
            (weakAreas.weakTonePairs.length > 0 ||
              weakAreas.weakChars.length > 0 ||
              weakAreas.weakListeningKeys.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] font-bold mr-1" style={{ color: 'var(--theme-warning)' }}>
                  Cần cải thiện:
                </span>
                {weakAreas.weakTonePairs.slice(0, 3).map((wp) => (
                  <button
                    key={wp.key}
                    type="button"
                    onClick={() => nav('pronunciation', { subTab: 'tones' })}
                    className="studio-press rounded-lg px-2 py-1 border text-[11px] font-semibold cursor-pointer tabular-nums"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                    }}
                  >
                    Thanh {wp.key}: <strong style={{ color: 'var(--theme-danger)' }}>{wp.score}%</strong>
                  </button>
                ))}
                {weakAreas.weakChars.slice(0, 3).map((wc) => (
                  <button
                    key={wc.char}
                    type="button"
                    onClick={() => nav('writing', { char: wc.char })}
                    className="studio-press rounded-lg px-2 py-1 border text-[11px] font-semibold cursor-pointer tabular-nums"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                    }}
                  >
                    <span className="font-hanzi text-xs mr-1">{wc.char}</span>
                    <strong style={{ color: 'var(--theme-danger)' }}>{wc.best}%</strong>
                  </button>
                ))}
                {weakAreas.weakListeningKeys.slice(0, 2).map((wl) => (
                  <button
                    key={wl.key}
                    type="button"
                    onClick={() => nav('listening')}
                    className="studio-press rounded-lg px-2 py-1 border text-[11px] font-semibold cursor-pointer tabular-nums"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      borderColor: 'var(--theme-border)',
                    }}
                  >
                    {wl.key.replace(/^(pair|tone|dictation):/, '')}:{' '}
                    <strong style={{ color: 'var(--theme-danger)' }}>{wl.accuracyPct}%</strong>
                  </button>
                ))}
              </div>
            )
          )}
        </div>

        {/* Quick Links to Thư Viện Tài Nguyên */}
        <div className="studio-card rounded-2xl p-4 space-y-3 lg:col-span-4 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Library className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                Thư Viện Tài Nguyên
              </h2>
              <button
                type="button"
                onClick={() => nav('resources')}
                className="text-xs font-bold cursor-pointer"
                style={{ color: 'var(--theme-accent)' }}
              >
                Tất cả →
              </button>
            </div>

            <div className="space-y-1.5">
              {(
                [
                  {
                    id: 'cs-pinyin',
                    title: '6 Sổ Tay Pinyin · Biến Điệu · Ngữ Pháp',
                    sub: 'Tải .md hoặc in A4 tra cứu nhanh',
                    icon: FileText,
                  },
                  {
                    id: 'ws-strokes8',
                    title: 'In Giấy Luyện Viết 米字格 A4',
                    sub: 'Dán chữ từ Anki → xuất PDF luyện tay',
                    icon: Printer,
                  },
                  {
                    id: 'guide-anki-30min',
                    title: 'Phối Hợp Anki 30 Phút/Ngày',
                    sub: 'Quy trình chuẩn 0 → HSK 1–2',
                    icon: BookOpen,
                  },
                ] as const
              ).map((res) => {
                const Icon = res.icon;
                return (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => nav('resources', { resourceId: res.id })}
                    className="studio-card-subtle studio-press w-full rounded-xl p-2.5 text-left flex items-center gap-2.5 cursor-pointer"
                  >
                    <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--theme-accent)' }} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{res.title}</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--theme-muted-ink)' }}>
                        {res.sub}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4-Stage / 14-Milestone Skill Roadmap */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold">
              Bản Đồ 4 Giai Đoạn Kỹ Năng (0 → HSK 1–2)
            </h2>
            <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              14 cột mốc định lượng tự động cập nhật theo điểm % viết chữ, thanh điệu và ngữ pháp.
            </p>
          </div>
          <button
            type="button"
            onClick={() => nav('plan30')}
            className="studio-press inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-surface)',
              borderColor: 'var(--theme-border)',
              color: 'var(--theme-accent)',
            }}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Xem lịch từng ngày (30 Ngày)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {roadmap.map((stage) => (
            <div key={stage.stage} className="studio-card rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--theme-accent-soft)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    {stage.weekHint}
                  </span>
                  <h3 className="text-sm sm:text-base font-bold mt-1">{stage.title}</h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                    {stage.subtitleVi}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="tabular-nums text-sm font-bold" style={{ color: 'var(--theme-accent)' }}>
                    {stage.percent}%
                  </div>
                  <div className="tabular-nums text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                    {stage.completedCount}/{stage.milestones.length} mốc
                  </div>
                </div>
              </div>

              {/* Stage Progress Bar */}
              <div
                className="w-full h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${stage.percent}%`,
                    backgroundColor:
                      stage.percent >= 100 ? 'var(--theme-success)' : 'var(--theme-accent)',
                  }}
                />
              </div>

              {/* Milestones List */}
              <div className="space-y-2">
                {stage.milestones.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => nav(m.targetTab, { subTab: m.targetSubHint })}
                    className="w-full studio-card-subtle studio-press rounded-xl p-3 text-left flex items-start justify-between gap-2.5 cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="mt-0.5 shrink-0">
                        {m.completed ? (
                          <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--theme-success)' }} />
                        ) : m.targetTab === 'grammar' ? (
                          <BookOpen className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                        ) : m.targetTab === 'practice' ? (
                          <Keyboard className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                        ) : m.targetTab === 'listening' ? (
                          <Headphones className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                        ) : m.targetTab === 'writing' ? (
                          <PenTool className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                        ) : (
                          <Mic className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold leading-snug">{m.title}</div>
                        <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
                          {m.descriptionVi}
                        </div>
                      </div>
                    </div>
                    <span
                      className="tabular-nums text-[11px] font-bold shrink-0 px-2 py-0.5 rounded-lg"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        color: m.completed ? 'var(--theme-success)' : 'var(--theme-muted-ink)',
                      }}
                    >
                      {m.metricLabel}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
