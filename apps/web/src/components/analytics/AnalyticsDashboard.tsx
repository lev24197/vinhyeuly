import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Cloud,
  Flame,
  Mic,
  PenTool,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  buildAnalyticsSummary,
  type DailyActivityPoint,
  type FiveSkillRadarPoint,
  type SkillTrendPoint,
  type StudySessionEvent,
} from '@mandarin-studio/shared/analytics';
import {
  ALL_16_TONE_PAIR_KEYS,
  type StudyProgressState,
} from '@mandarin-studio/shared/progress';
import type { AuthUserPublic } from '../../services/authService';

export interface AnalyticsDashboardProps {
  progress: StudyProgressState;
  events: StudySessionEvent[];
  user: AuthUserPublic | null;
  onOpenAuth: () => void;
  onNavigate: (
    tab: string,
    opts?: { char?: string; lessonId?: string; subTab?: string }
  ) => void;
}

function getPentagonPoint(
  cx: number,
  cy: number,
  radius: number,
  index: number,
  total = 5
): { x: number; y: number } {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  };
}

function pointsToSvgString(pts: readonly { x: number; y: number }[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function PentagonRadarChart({
  radar,
  onSelectSkill,
}: {
  radar: readonly FiveSkillRadarPoint[];
  onSelectSkill: (tab: string) => void;
}) {
  const cx = 180;
  const cy = 132;
  const maxR = 76;
  const rings = [0.25, 0.5, 0.75, 1];

  const dataPts = radar.map((item, idx) =>
    getPentagonPoint(cx, cy, (Math.max(6, item.score) / 100) * maxR, idx)
  );
  const labelPts = radar.map((_, idx) => getPentagonPoint(cx, cy, maxR + 18, idx));

  return (
    <div className="space-y-3">
      <div className="flex justify-center">
        <svg
          viewBox="0 0 360 256"
          className="w-full max-w-[360px] h-auto"
          role="img"
          aria-label="Biểu đồ ngũ giác 5 kỹ năng tiếng Trung"
        >
          {/* Concentric pentagon guide rings */}
          {rings.map((ratio) => {
            const ringPts = radar.map((_, idx) => getPentagonPoint(cx, cy, maxR * ratio, idx));
            return (
              <polygon
                key={ratio}
                points={pointsToSvgString(ringPts)}
                fill="none"
                stroke="var(--theme-border)"
                strokeWidth={ratio === 1 ? 1.4 : 1}
                strokeDasharray={ratio === 1 ? undefined : '3 3'}
              />
            );
          })}

          {/* Axis spokes */}
          {radar.map((item, idx) => {
            const outer = getPentagonPoint(cx, cy, maxR, idx);
            return (
              <line
                key={item.skill}
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="var(--theme-border)"
                strokeWidth="1"
              />
            );
          })}

          {/* Skill coverage polygon */}
          <polygon
            points={pointsToSvgString(dataPts)}
            fill="var(--theme-accent-soft)"
            stroke="var(--theme-accent)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Data vertices */}
          {dataPts.map((pt, idx) => (
            <circle
              key={radar[idx].skill}
              cx={pt.x}
              cy={pt.y}
              r="4"
              fill="var(--theme-accent)"
              stroke="var(--theme-surface)"
              strokeWidth="1.5"
            />
          ))}

          {/* Axis labels */}
          {radar.map((item, idx) => {
            const lp = labelPts[idx];
            const anchor =
              Math.abs(lp.x - cx) < 12 ? 'middle' : lp.x > cx ? 'start' : 'end';
            return (
              <text
                key={item.skill}
                x={lp.x}
                y={lp.y}
                textAnchor={anchor}
                dominantBaseline="central"
                fontSize="11.5"
                fontWeight="600"
                fill="var(--theme-ink)"
              >
                {item.shortLabel}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Interactive 5-Skill Breakdown Bars */}
      <div className="space-y-2">
        {radar.map((item) => {
          const barColor =
            item.score >= 80
              ? 'var(--theme-success)'
              : item.score >= 50
                ? 'var(--theme-warning)'
                : 'var(--theme-accent)';
          return (
            <button
              key={item.skill}
              type="button"
              onClick={() => onSelectSkill(item.targetTab)}
              className="studio-press w-full text-left rounded-xl px-3 py-2 border cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold">{item.labelVi}</span>
                <span className="font-bold tabular-nums" style={{ color: barColor }}>
                  {item.score}%
                </span>
              </div>
              <div
                className="mt-1.5 h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--theme-border)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(2, item.score)}%`,
                    backgroundColor: barColor,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TrendSparklineCard({
  title,
  subtitle,
  points,
  delta,
  strokeColor,
  emptyHint,
}: {
  title: string;
  subtitle: string;
  points: readonly SkillTrendPoint[];
  delta: number | null;
  strokeColor: string;
  emptyHint: string;
}) {
  const width = 280;
  const height = 96;
  const padX = 12;
  const padY = 12;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const activePoints = points
    .map((p, idx) => ({
      ...p,
      idx,
      x: padX + (points.length > 1 ? (idx / (points.length - 1)) * plotW : plotW / 2),
      y: p.avgScore !== null ? padY + ((100 - p.avgScore) / 100) * plotH : null,
    }))
    .filter((p): p is typeof p & { y: number; avgScore: number } => p.y !== null && p.avgScore !== null);

  const latestScore = activePoints.length > 0 ? activePoints[activePoints.length - 1].avgScore : null;
  const masteryY = padY + ((100 - 85) / 100) * plotH;

  const polylineStr = activePoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaStr =
    activePoints.length >= 2
      ? `${activePoints[0].x.toFixed(1)},${(height - padY).toFixed(1)} ${polylineStr} ${activePoints[activePoints.length - 1].x.toFixed(1)},${(height - padY).toFixed(1)}`
      : '';

  return (
    <div className="studio-card-subtle rounded-2xl p-3.5 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
            {subtitle}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-base font-bold tabular-nums">
            {latestScore !== null ? `${latestScore}%` : '—'}
          </div>
          {delta !== null && (
            <div
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums"
              style={{
                color: delta >= 0 ? 'var(--theme-success)' : 'var(--theme-danger)',
              }}
            >
              {delta >= 0 ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {delta >= 0 ? `+${delta}%` : `${delta}%`}
            </div>
          )}
        </div>
      </div>

      {activePoints.length === 0 ? (
        <div
          className="rounded-xl px-3 py-5 text-center text-xs border border-dashed"
          style={{
            borderColor: 'var(--theme-border-strong)',
            color: 'var(--theme-muted-ink)',
            backgroundColor: 'var(--theme-surface)',
          }}
        >
          {emptyHint}
        </div>
      ) : (
        <div>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-24"
            role="img"
            aria-label={`Biểu đồ xu hướng ${title}`}
          >
            {/* 85% Mastery target line */}
            <line
              x1={padX}
              y1={masteryY}
              x2={width - padX}
              y2={masteryY}
              stroke="var(--theme-success)"
              strokeWidth="1"
              strokeDasharray="4 3"
              opacity="0.65"
            />
            <text
              x={width - padX}
              y={masteryY - 4}
              textAnchor="end"
              fontSize="11"
              fill="var(--theme-success)"
            >
              85%
            </text>

            {/* Baseline */}
            <line
              x1={padX}
              y1={height - padY}
              x2={width - padX}
              y2={height - padY}
              stroke="var(--theme-border)"
              strokeWidth="1"
            />

            {areaStr && (
              <polygon points={areaStr} fill={strokeColor} opacity="0.12" />
            )}

            {activePoints.length >= 2 && (
              <polyline
                points={polylineStr}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {activePoints.map((pt) => (
              <circle
                key={pt.dateKey}
                cx={pt.x}
                cy={pt.y}
                r="3.4"
                fill={strokeColor}
                stroke="var(--theme-surface)"
                strokeWidth="1.4"
              />
            ))}
          </svg>
          <div
            className="flex items-center justify-between text-[11px] tabular-nums"
            style={{ color: 'var(--theme-muted-ink)' }}
          >
            <span>{points[0]?.label}</span>
            <span>{activePoints.length} ngày có điểm</span>
            <span>{points[points.length - 1]?.label}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function getHeatmapTileStyle(point: DailyActivityPoint): {
  bg: string;
  border: string;
  color: string;
} {
  switch (point.intensity) {
    case 4:
      return {
        bg: 'var(--theme-accent)',
        border: 'var(--theme-accent)',
        color: 'var(--theme-accent-ink)',
      };
    case 3:
      return {
        bg: 'var(--theme-accent-soft)',
        border: 'var(--theme-accent)',
        color: 'var(--theme-accent)',
      };
    case 2:
      return {
        bg: 'var(--theme-success-soft)',
        border: 'var(--theme-success)',
        color: 'var(--theme-success)',
      };
    case 1:
      return {
        bg: 'var(--theme-success-soft)',
        border: 'var(--theme-border-strong)',
        color: 'var(--theme-success)',
      };
    default:
      return {
        bg: 'var(--theme-surface-subtle)',
        border: 'var(--theme-border)',
        color: 'var(--theme-muted-ink)',
      };
  }
}

export function AnalyticsDashboard({
  progress,
  events,
  user,
  onOpenAuth,
  onNavigate,
}: AnalyticsDashboardProps) {
  const [trendWindow, setTrendWindow] = useState<7 | 30>(7);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const summary = useMemo(() => buildAnalyticsSummary(events, progress), [events, progress]);
  const goalMin = user?.dailyGoalMin ?? 15;
  const activeTrends = trendWindow === 7 ? summary.trends7d : summary.trends30d;

  const selectedDayPoint = useMemo(() => {
    if (selectedDayKey) {
      return summary.heatmap30d.find((d) => d.dateKey === selectedDayKey) ?? null;
    }
    return summary.heatmap30d[summary.heatmap30d.length - 1] ?? null;
  }, [selectedDayKey, summary.heatmap30d]);

  const navigateRecommendation = (rec: {
    targetTab: string;
    targetSubTab?: string;
    targetChar?: string;
    targetLessonId?: string;
  }) => {
    onNavigate(rec.targetTab, {
      ...(rec.targetSubTab ? { subTab: rec.targetSubTab } : {}),
      ...(rec.targetChar ? { char: rec.targetChar } : {}),
      ...(rec.targetLessonId ? { lessonId: rec.targetLessonId } : {}),
    });
  };

  /* ===================== INTENTIONAL GUIDED EMPTY STATE ===================== */
  if (summary.isEmpty) {
    return (
      <div className="space-y-5">
        <section className="studio-card rounded-3xl p-5 sm:p-7 space-y-5">
          <div className="flex items-start gap-3.5">
            <div
              className="studio-seal w-12 h-12 rounded-2xl flex items-center justify-center font-hanzi text-xl font-bold shrink-0"
              aria-hidden="true"
            >
              析
            </div>
            <div className="space-y-1.5 min-w-0">
              <div
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--theme-accent)' }}
              >
                Phân Tích &amp; Tối Ưu Kỹ Năng
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Bản đồ năng lực đang chờ phiên luyện đầu tiên của bạn
              </h1>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                Khác với app từ vựng, Hán Ngữ Studio tự động đo lường 5 kỹ năng chủ động (độ chuẩn nét chữ Hán %, cao độ 4 thanh điệu %, khung ngữ pháp Việt↔Trung, tai nghe cặp âm và phản xạ gõ/hội thoại) để chỉ ra đúng 1 điểm yếu nhất cần tối ưu mỗi ngày.
              </p>
            </div>
          </div>

          {/* What gets tracked */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                title: 'Biểu đồ 5 trụ cột & Xu hướng %',
                desc: 'Theo dõi độ tiến bộ viết chữ Hán & thanh điệu qua 7 và 30 ngày.',
              },
              {
                title: 'Chẩn đoán lỗi lặp lại gốc rễ',
                desc: 'Phát hiện tự động lỗi ngược nét, nhầm Thanh 2/3, cặp zh/z, hay nhầm 不/没.',
              },
              {
                title: 'Đề xuất 3 phút tối ưu mỗi ngày',
                desc: 'Đẩy thẳng nhiệm vụ vá lỗ hổng vào Lộ trình 30 Ngày cho riêng bạn.',
              },
            ].map((item) => (
              <div key={item.title} className="studio-card-subtle rounded-2xl p-3.5 space-y-1">
                <div className="text-sm font-semibold">{item.title}</div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          {/* 3 Guided Quick-Start Triggers */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--theme-muted-ink)' }}>
              Chọn 1 trong 3 bước khởi động để mở khóa biểu đồ ngay:
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('writing', { char: '永' })}
                className="studio-press rounded-2xl p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <PenTool className="w-5 h-5" />
                  <span className="font-hanzi text-lg font-bold">永</span>
                </div>
                <div>
                  <div className="text-sm font-bold">Viết chữ đầu tiên</div>
                  <div className="text-xs opacity-90 mt-0.5">
                    Chấm % 8 nét kinh điển trên ô 米字格
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 text-xs font-semibold">
                  Bắt đầu 2 phút <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('pronunciation', { subTab: 'tones' })}
                className="studio-card studio-press rounded-2xl p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <Mic className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
                  <span className="text-xs font-semibold" style={{ color: 'var(--tone-3)' }}>
                    55 · 35 · 214 · 51
                  </span>
                </div>
                <div>
                  <div className="text-sm font-bold">Đo 4 thanh điệu</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                    Bám đường cong cao độ thời gian thực bằng micro
                  </div>
                </div>
                <div
                  className="inline-flex items-center gap-1 text-xs font-semibold"
                  style={{ color: 'var(--theme-accent)' }}
                >
                  Đo thanh điệu <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('grammar', { lessonId: 'g01' })}
                className="studio-card studio-press rounded-2xl p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <BookOpen className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
                  <span className="text-xs font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
                    Cấp 1 · #1/26
                  </span>
                </div>
                <div>
                  <div className="text-sm font-bold">Bài Ngữ pháp #1</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                    Khung S + V + O &amp; bài tập ghép câu đối chiếu
                  </div>
                </div>
                <div
                  className="inline-flex items-center gap-1 text-xs font-semibold"
                  style={{ color: 'var(--theme-accent)' }}
                >
                  Học ngay <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            </div>
          </div>
        </section>

        {!user && (
          <section className="studio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Cloud className="w-5 h-5 shrink-0" style={{ color: 'var(--theme-accent)' }} />
              <div className="min-w-0">
                <div className="text-sm font-semibold">Lưu lịch sử học &amp; đồng bộ giữa điện thoại và máy tính</div>
                <div className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                  Tạo tài khoản cục bộ hoặc bật đồng bộ GitHub Gist miễn phí để không mất biểu đồ tiến bộ.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="studio-press px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border-strong)',
                color: 'var(--theme-ink)',
              }}
            >
              Đăng nhập / Đồng bộ
            </button>
          </section>
        )}
      </div>
    );
  }

  /* ===================== ACTIVE ANALYTICS DASHBOARD ===================== */
  const { primaryDiagnosis, recommendations } = summary.coach;
  const { streakAndMinutes } = summary;
  const todayGoalPct = Math.min(100, Math.round((streakAndMinutes.todayMinutes / Math.max(1, goalMin)) * 100));

  return (
    <div className="space-y-5">
      {/* 1. #1 ACTIONABLE DIAGNOSIS HERO BANNER */}
      {primaryDiagnosis && (
        <section className="studio-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide"
                  style={
                    primaryDiagnosis.severity === 'high'
                      ? {
                          backgroundColor: 'var(--theme-danger-soft)',
                          color: 'var(--theme-danger)',
                        }
                      : primaryDiagnosis.severity === 'medium'
                        ? {
                            backgroundColor: 'var(--theme-warning-soft)',
                            color: 'var(--theme-warning)',
                          }
                        : {
                            backgroundColor: 'var(--theme-accent-soft)',
                            color: 'var(--theme-accent)',
                          }
                  }
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Điểm cần tối ưu nhất ngay lúc này
                </span>
                <span
                  className="text-xs font-semibold tabular-nums"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  Ước tính {primaryDiagnosis.estimatedMin} phút
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-bold tracking-tight leading-snug">
                {primaryDiagnosis.title}
              </h1>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                {primaryDiagnosis.reason}
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigateRecommendation(primaryDiagnosis)}
              className="studio-press inline-flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-bold cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-ink)',
              }}
            >
              {primaryDiagnosis.actionLabel}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* 4 Compact Tabular-Nums KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
            <div className="studio-card-subtle rounded-2xl p-3">
              <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                <Flame className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                Chuỗi chuyên cần
              </div>
              <div className="text-lg font-bold tabular-nums mt-0.5">
                {streakAndMinutes.currentStreakDays} ngày
              </div>
              <div className="text-[11px] tabular-nums" style={{ color: 'var(--theme-muted-ink)' }}>
                Kỷ lục: {streakAndMinutes.longestStreakDays} ngày
              </div>
            </div>

            <div className="studio-card-subtle rounded-2xl p-3">
              <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                <Clock className="w-3.5 h-3.5" style={{ color: 'var(--theme-success)' }} />
                Hôm nay / Mục tiêu
              </div>
              <div className="text-lg font-bold tabular-nums mt-0.5">
                {streakAndMinutes.todayMinutes}/{goalMin} phút
              </div>
              <div
                className="mt-1.5 h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--theme-border)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${todayGoalPct}%`,
                    backgroundColor:
                      todayGoalPct >= 100 ? 'var(--theme-success)' : 'var(--theme-accent)',
                  }}
                />
              </div>
            </div>

            <div className="studio-card-subtle rounded-2xl p-3">
              <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--theme-warning)' }} />
                30 ngày gần nhất
              </div>
              <div className="text-lg font-bold tabular-nums mt-0.5">
                {streakAndMinutes.activeDays30}/30 ngày
              </div>
              <div className="text-[11px] tabular-nums" style={{ color: 'var(--theme-muted-ink)' }}>
                Tổng {streakAndMinutes.totalMinutes30d} phút · {streakAndMinutes.totalSessions} phiên
              </div>
            </div>

            <div className="studio-card-subtle rounded-2xl p-3">
              <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                <Target className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                Cân bằng 5 kỹ năng
              </div>
              <div className="text-lg font-bold tabular-nums mt-0.5">
                {summary.overallReadinessPct}%
              </div>
              <div className="text-[11px] tabular-nums" style={{ color: 'var(--theme-muted-ink)' }}>
                Điểm TB phiên: {streakAndMinutes.avgScoreAllTime > 0 ? `${streakAndMinutes.avgScoreAllTime}%` : '—'}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2. 5-SKILL PENTAGON RADAR + 30-DAY ACTIVITY HEATMAP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="studio-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Biểu Đồ Ngũ Giác 5 Kỹ Năng</h2>
              <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                Nhấn vào từng trụ cột bên dưới để mở thẳng phòng luyện tương ứng
              </p>
            </div>
            <span
              className="px-2.5 py-1 rounded-full text-xs font-bold tabular-nums"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              {summary.overallReadinessPct}%
            </span>
          </div>

          <PentagonRadarChart
            radar={summary.radar}
            onSelectSkill={(tab) => onNavigate(tab)}
          />
        </section>

        <section className="studio-card rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Bản Đồ Chuyên Cần 30 Ngày</h2>
                <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                  Độ đậm thể hiện số phút thực hành chủ động mỗi ngày
                </p>
              </div>
              <div className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
                <span>Ít</span>
                {([0, 1, 2, 3, 4] as const).map((lvl) => {
                  const st = getHeatmapTileStyle({
                    dateKey: '',
                    label: '',
                    sessions: lvl,
                    totalMinutes: lvl * 7,
                    avgScore: 80,
                    intensity: lvl,
                  });
                  return (
                    <span
                      key={lvl}
                      className="w-3 h-3 rounded border inline-block"
                      style={{ backgroundColor: st.bg, borderColor: st.border }}
                      aria-hidden="true"
                    />
                  );
                })}
                <span>Nhiều</span>
              </div>
            </div>

            <div
              className="grid grid-cols-6 sm:grid-cols-10 gap-1.5"
              role="grid"
              aria-label="Lưới chuyên cần 30 ngày"
            >
              {summary.heatmap30d.map((pt) => {
                const st = getHeatmapTileStyle(pt);
                const isSelected = selectedDayPoint?.dateKey === pt.dateKey;
                const dayNum = pt.dateKey.slice(8, 10);
                return (
                  <button
                    key={pt.dateKey}
                    type="button"
                    onClick={() => setSelectedDayKey(pt.dateKey)}
                    className="studio-press aspect-square rounded-xl border flex flex-col items-center justify-center text-[11px] font-semibold tabular-nums cursor-pointer"
                    style={{
                      backgroundColor: st.bg,
                      borderColor: isSelected ? 'var(--theme-ink)' : st.border,
                      color: st.color,
                      borderWidth: isSelected ? '2px' : '1px',
                    }}
                    title={`Ngày ${pt.label}: ${pt.totalMinutes} phút (${pt.sessions} phiên)`}
                    aria-label={`Ngày ${pt.label}, ${pt.totalMinutes} phút, ${pt.sessions} phiên`}
                  >
                    <span>{Number(dayNum)}</span>
                  </button>
                );
              })}
            </div>

            {/* Selected day detail strip */}
            {selectedDayPoint && (
              <div className="studio-card-subtle rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold tabular-nums">
                  Ngày {selectedDayPoint.label} ({selectedDayPoint.dateKey})
                </span>
                <span className="tabular-nums" style={{ color: 'var(--theme-muted-ink)' }}>
                  {selectedDayPoint.sessions > 0
                    ? `${selectedDayPoint.totalMinutes} phút · ${selectedDayPoint.sessions} phiên · TB ${selectedDayPoint.avgScore}%`
                    : 'Chưa ghi nhận phiên luyện tập'}
                </span>
              </div>
            )}
          </div>

          {/* Compact 4×4 Tone Pair Mini-Heatmap */}
          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--theme-border)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">Ma trận 16 Cặp Thanh Điệu (4×4)</span>
              <span className="text-[11px] tabular-nums" style={{ color: 'var(--theme-muted-ink)' }}>
                {ALL_16_TONE_PAIR_KEYS.filter((k) => (progress.tonePairScores[k] ?? 0) >= 75).length}/16 đạt chuẩn
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {ALL_16_TONE_PAIR_KEYS.map((pairKey) => {
                const score = progress.tonePairScores[pairKey];
                const hasScore = typeof score === 'number';
                const tileStyle = !hasScore
                  ? {
                      bg: 'var(--theme-surface-subtle)',
                      border: 'var(--theme-border)',
                      color: 'var(--theme-muted-ink)',
                    }
                  : score >= 85
                    ? {
                        bg: 'var(--theme-success-soft)',
                        border: 'var(--theme-success)',
                        color: 'var(--theme-success)',
                      }
                    : score >= 70
                      ? {
                          bg: 'var(--theme-warning-soft)',
                          border: 'var(--theme-warning)',
                          color: 'var(--theme-warning)',
                        }
                      : {
                          bg: 'var(--theme-danger-soft)',
                          border: 'var(--theme-danger)',
                          color: 'var(--theme-danger)',
                        };

                return (
                  <button
                    key={pairKey}
                    type="button"
                    onClick={() => onNavigate('pronunciation', { subTab: 'tones' })}
                    className="studio-press rounded-xl py-1.5 px-2 border text-center cursor-pointer tabular-nums"
                    style={{
                      backgroundColor: tileStyle.bg,
                      borderColor: tileStyle.border,
                      color: tileStyle.color,
                    }}
                    title={`Cặp thanh ${pairKey}: ${hasScore ? `${score}%` : 'Chưa luyện'}`}
                  >
                    <div className="text-[11px] font-bold">{pairKey}</div>
                    <div className="text-[11px] font-semibold">
                      {hasScore ? `${score}%` : '—'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* 3. WRITING % & TONE % TREND SPARKLINES */}
      <section className="studio-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Activity className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
              Xu Hướng Điểm Viết Chữ Hán % &amp; Thanh Điệu %
            </h2>
            <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              Đường đứt nét màu xanh đánh dấu mốc Ấn Chương ≥ 85%
            </p>
          </div>

          <div
            className="inline-flex p-1 rounded-xl border"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
            role="group"
            aria-label="Chọn khoảng thời gian biểu đồ xu hướng"
          >
            {([7, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setTrendWindow(days)}
                className="px-3 py-1 rounded-lg text-xs font-semibold tabular-nums cursor-pointer"
                style={
                  trendWindow === days
                    ? {
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-ink)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--theme-muted-ink)',
                      }
                }
              >
                {days} ngày
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <TrendSparklineCard
            title="Độ chuẩn Viết Chữ Hán %"
            subtitle={`Trung bình ngày trong ${trendWindow} ngày qua`}
            points={activeTrends.writing}
            delta={activeTrends.writingDelta}
            strokeColor="var(--theme-accent)"
            emptyHint="Chưa có phiên chấm % viết chữ trong khoảng thời gian này."
          />
          <TrendSparklineCard
            title="Độ chuẩn Cao Độ Thanh Điệu %"
            subtitle={`Trung bình ngày trong ${trendWindow} ngày qua`}
            points={activeTrends.tones}
            delta={activeTrends.tonesDelta}
            strokeColor="var(--theme-success)"
            emptyHint="Chưa có phiên đo cao độ thanh điệu trong khoảng thời gian này."
          />
        </div>
      </section>

      {/* 4. MISTAKE ROOT-CAUSE DIAGNOSTICS + PERSONALIZED OPTIMIZATION ACTIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="studio-card rounded-3xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" style={{ color: 'var(--theme-warning)' }} />
                Chẩn Đoán Nguyên Nhân Lỗi Lặp Lại
              </h2>
              <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                Nhóm lỗi bút thuận, thanh điệu, tai nghe &amp; ngữ pháp xuất hiện nhiều nhất
              </p>
            </div>
          </div>

          {summary.mistakes.length === 0 ? (
            <div
              className="studio-card-subtle rounded-2xl p-4 flex items-center gap-3 text-xs"
              style={{ color: 'var(--theme-success)' }}
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                Chưa phát hiện nhóm lỗi lặp lại bất thường! Tiếp tục luyện thêm các phiên viết, đo thanh và nghe cặp âm để hệ thống theo dõi chi tiết hơn.
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {summary.mistakes.slice(0, 5).map((m) => {
                const badgeStyle =
                  m.severity === 'high'
                    ? { bg: 'var(--theme-danger-soft)', color: 'var(--theme-danger)' }
                    : m.severity === 'medium'
                      ? { bg: 'var(--theme-warning-soft)', color: 'var(--theme-warning)' }
                      : { bg: 'var(--theme-surface-subtle)', color: 'var(--theme-muted-ink)' };
                return (
                  <div
                    key={m.tag}
                    className="studio-card-subtle rounded-2xl p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold leading-snug">{m.titleVi}</div>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 tabular-nums"
                        style={{ backgroundColor: badgeStyle.bg, color: badgeStyle.color }}
                      >
                        ×{m.count} lần
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                      {m.tipVi}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      {m.affectedItems.length > 0 ? (
                        <span className="text-[11px] font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
                          Mục liên quan: {m.affectedItems.join(', ')}
                        </span>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(m.targetTab, {
                            ...(m.targetSubTab ? { subTab: m.targetSubTab } : {}),
                            ...(m.targetTab === 'writing' && m.targetItem
                              ? { char: m.targetItem }
                              : {}),
                            ...(m.targetTab === 'grammar' && m.targetItem
                              ? { lessonId: m.targetItem }
                              : {}),
                          })
                        }
                        className="studio-press inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
                        style={{ color: 'var(--theme-accent)' }}
                      >
                        Luyện sửa lỗi <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="studio-card rounded-3xl p-5 space-y-3.5">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
              Đề Xuất Tối Ưu Hóa Cá Nhân
            </h2>
            <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              Xếp hạng theo tác động cao nhất tới năng lực HSK 1–2 của bạn
            </p>
          </div>

          <div className="space-y-2.5">
            {recommendations.map((rec) => (
              <div
                key={rec.id}
                className="studio-card-subtle rounded-2xl p-3.5 flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 tabular-nums"
                      style={{
                        backgroundColor:
                          rec.priority === 1 ? 'var(--theme-accent)' : 'var(--theme-surface)',
                        color:
                          rec.priority === 1 ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                        border:
                          rec.priority === 1 ? 'none' : '1px solid var(--theme-border)',
                      }}
                    >
                      {rec.priority}
                    </span>
                    <span className="text-sm font-semibold leading-snug">{rec.title}</span>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 tabular-nums"
                    style={{
                      backgroundColor: 'var(--theme-surface)',
                      color: 'var(--theme-muted-ink)',
                      border: '1px solid var(--theme-border)',
                    }}
                  >
                    {rec.estimatedMin} phút
                  </span>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
                  {rec.reason}
                </p>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                    style={{
                      backgroundColor: 'var(--theme-accent-soft)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    {rec.impactTag}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateRecommendation(rec)}
                    className="studio-press inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    style={
                      rec.priority === 1
                        ? {
                            backgroundColor: 'var(--theme-accent)',
                            color: 'var(--theme-accent-ink)',
                          }
                        : {
                            backgroundColor: 'var(--theme-surface)',
                            border: '1px solid var(--theme-border-strong)',
                            color: 'var(--theme-ink)',
                          }
                    }
                  >
                    {rec.actionLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 5. ACCOUNT & CLOUD SYNC FOOTER STRIP */}
      <section className="studio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Cloud
            className="w-5 h-5 shrink-0"
            style={{
              color: user?.syncState === 'synced' ? 'var(--theme-success)' : 'var(--theme-accent)',
            }}
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">
              {user
                ? `Hồ sơ ${user.displayName} (@${user.username}) · Mục tiêu ${user.dailyGoalMin} phút/ngày`
                : 'Đang lưu phân tích ở chế độ Khách trên trình duyệt này'}
            </div>
            <div className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              {user
                ? user.hasGistSync
                  ? 'Đã kết nối đồng bộ đám mây GitHub Private Gist giữa các thiết bị.'
                  : 'Bật đồng bộ GitHub Gist hoặc tạo Mã Đồng Bộ Nhanh để mang biểu đồ sang điện thoại.'
                : 'Đăng nhập hoặc tạo tài khoản để tách riêng lịch sử phân tích & đồng bộ đám mây miễn phí.'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAuth}
          className="studio-press px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border-strong)',
            color: 'var(--theme-ink)',
          }}
        >
          {user ? 'Quản lý Đồng bộ' : 'Đăng nhập / Đồng bộ'}
        </button>
      </section>
    </div>
  );
}
