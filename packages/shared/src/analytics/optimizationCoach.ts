import { getTopWeakAreas } from '../progress/reducers.js';
import { ALL_16_TONE_PAIR_KEYS, TOTAL_GRAMMAR_LESSONS } from '../progress/roadmap.js';
import type { StudyProgressState } from '../progress/types.js';
import {
  analyzeMistakePatterns,
  build30DayActivityHeatmap,
  buildSkillTrends,
  compute5SkillRadar,
  computeStudyStreakAndMinutes,
} from './telemetryEngine.js';
import type {
  AdaptiveBonusTask,
  AnalyticsSkill,
  AnalyticsSummary,
  AnalyticsTargetTab,
  OptimizationCoachReport,
  OptimizationRecommendation,
  PrimaryDiagnosis,
  StudySessionEvent,
} from './types.js';

interface CandidateIssue {
  id: string;
  weight: number;
  severity: 'high' | 'medium' | 'low';
  skill: AnalyticsSkill;
  title: string;
  reason: string;
  actionLabel: string;
  targetTab: AnalyticsTargetTab;
  targetSubTab?: string;
  targetItem?: string;
  targetChar?: string;
  targetLessonId?: string;
  estimatedMin: number;
  impactTag: string;
}

const HANZI_SINGLE_RE = /^[\u4E00-\u9FFF\u3400-\u4DBF]$/;
const GRAMMAR_ID_RE = /^g\d{2}$/;

function hasAnyProgressData(progress?: StudyProgressState): boolean {
  if (!progress) return false;
  return (
    Object.keys(progress.writingScores).length > 0 ||
    Object.keys(progress.toneScores).length > 0 ||
    Object.keys(progress.tonePairScores).length > 0 ||
    Object.keys(progress.grammarCompleted).length > 0 ||
    Object.keys(progress.listeningStats).length > 0 ||
    Object.keys(progress.practiceCompleted).length > 0 ||
    progress.ankiWritingQueue.length > 0 ||
    progress.streak.totalSessions > 0
  );
}

/**
 * Generates #1 Primary Diagnosis + up to 4 prioritized deep-linking optimization recommendations.
 */
export function generateOptimizationCoach(
  events: readonly StudySessionEvent[],
  progressSnapshot?: StudyProgressState,
  nowMs: number = Date.now()
): OptimizationCoachReport {
  const radar = compute5SkillRadar(events, progressSnapshot);
  const mistakePatterns = analyzeMistakePatterns(events, progressSnapshot, nowMs);
  const hasEnoughData = events.length > 0 || hasAnyProgressData(progressSnapshot);

  if (!hasEnoughData) {
    return {
      hasEnoughData: false,
      primaryDiagnosis: null,
      recommendations: [],
      mistakePatterns: [],
      radar,
    };
  }

  const candidates: CandidateIssue[] = [];

  // 1. Recurring mistake patterns from telemetry / diagnostics (highest precision signal)
  for (const m of mistakePatterns.slice(0, 3)) {
    const isChar = m.targetItem ? HANZI_SINGLE_RE.test(m.targetItem) : false;
    const isLesson = m.targetItem ? GRAMMAR_ID_RE.test(m.targetItem) : false;
    const weight =
      (m.severity === 'high' ? 92 : m.severity === 'medium' ? 76 : 60) +
      Math.min(18, m.count * 3 + m.recentCount * 2);

    candidates.push({
      id: `mistake-${m.tag}`,
      weight,
      severity: m.severity,
      skill: m.skill,
      title: m.titleVi,
      reason: `Xuất hiện ${m.count} lần${m.affectedItems.length > 0 ? ` (nổi bật ở: ${m.affectedItems.slice(0, 2).join(', ')})` : ''}. ${m.tipVi}`,
      actionLabel: 'Luyện sửa lỗi ngay 3 phút',
      targetTab: m.targetTab,
      targetSubTab: m.targetSubTab,
      targetItem: m.targetItem,
      ...(isChar ? { targetChar: m.targetItem } : {}),
      ...(isLesson ? { targetLessonId: m.targetItem } : {}),
      estimatedMin: 3,
      impactTag: `Lặp lại ×${m.count}`,
    });
  }

  // 2. Weak areas from StudyProgressState snapshot
  if (progressSnapshot) {
    const weak = getTopWeakAreas(progressSnapshot);

    // 2a. Weakest tone pair (< 85%)
    if (weak.weakTonePairs[0]) {
      const pair = weak.weakTonePairs[0];
      candidates.push({
        id: `tone-pair-${pair.key}`,
        weight: 88 - pair.score * 0.4,
        severity: pair.score < 65 ? 'high' : 'medium',
        skill: 'tones',
        title: `Tối ưu cặp thanh ${pair.key} (đang đạt ${pair.score}%)`,
        reason: `Cặp thanh ${pair.key} đang là ô thấp điểm nhất trong Ma trận 16 cặp thanh — luyện 3 phút bám đường cong cao độ để lên ≥ 85%.`,
        actionLabel: `Đo lại cặp thanh ${pair.key}`,
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        targetItem: pair.key,
        estimatedMin: 3,
        impactTag: `${pair.score}% → 85%+`,
      });
    } else if (Object.keys(progressSnapshot.tonePairScores).length < 4) {
      const nextPair =
        ALL_16_TONE_PAIR_KEYS.find((k) => !(k in progressSnapshot.tonePairScores)) ?? '2-3';
      candidates.push({
        id: `tone-unlock-${nextPair}`,
        weight: 66,
        severity: 'medium',
        skill: 'tones',
        title: `Mở khóa cặp thanh ${nextPair} trên biểu đồ cao độ`,
        reason: `Bạn mới phủ ${Object.keys(progressSnapshot.tonePairScores).length}/16 ô cặp thanh. Luyện ghép 2 âm tiết giúp nói tự nhiên hơn đọc đơn.`,
        actionLabel: `Luyện cặp ${nextPair}`,
        targetTab: 'pronunciation',
        targetSubTab: 'tones',
        targetItem: nextPair,
        estimatedMin: 3,
        impactTag: 'Ma trận 4×4',
      });
    }

    // 2b. Unmastered Anki writing char OR weakest practiced char
    const ankiTodo = progressSnapshot.ankiWritingQueue.find(
      (ch) => (progressSnapshot.writingScores[ch]?.best ?? 0) < 85
    );
    if (ankiTodo) {
      const curBest = progressSnapshot.writingScores[ankiTodo]?.best ?? 0;
      candidates.push({
        id: `anki-write-${ankiTodo}`,
        weight: 84,
        severity: 'medium',
        skill: 'writing',
        title: `Viết chuẩn chữ Anki "${ankiTodo}"${curBest > 0 ? ` (hiện ${curBest}%)` : ''}`,
        reason: `Chữ "${ankiTodo}" đang nằm trong hàng đợi Kèm Anki chưa chạm mốc ấn chương ≥ 85%. Luyện 3 lượt trên ô 米字格 để nhớ cơ tay.`,
        actionLabel: `Viết chữ "${ankiTodo}" ngay`,
        targetTab: 'writing',
        targetItem: ankiTodo,
        targetChar: ankiTodo,
        estimatedMin: 3,
        impactTag: 'Kèm Anki',
      });
    } else if (weak.weakChars[0]) {
      const wc = weak.weakChars[0];
      candidates.push({
        id: `weak-char-${wc.char}`,
        weight: 82 - wc.best * 0.35,
        severity: wc.best < 65 ? 'high' : 'medium',
        skill: 'writing',
        title: `Nâng độ chuẩn chữ "${wc.char}" (${wc.best}% → 85%+)`,
        reason: `Chữ "${wc.char}" có điểm nét thấp nhất trong danh sách đã tập. Chạy 1 lượt Đồ nét rồi Tự viết để khóa trí nhớ bút thuận.`,
        actionLabel: `Luyện viết "${wc.char}"`,
        targetTab: 'writing',
        targetItem: wc.char,
        targetChar: wc.char,
        estimatedMin: 3,
        impactTag: `${wc.best}%`,
      });
    }

    // 2c. Weakest listening minimal pair / tone ID group
    if (weak.weakListeningKeys[0]) {
      const wl = weak.weakListeningKeys[0];
      const cleanLabel = wl.key.replace(/^(?:pair|tone|dictation):/, '');
      candidates.push({
        id: `weak-listen-${wl.key}`,
        weight: 85 - wl.accuracyPct * 0.35,
        severity: wl.accuracyPct < 65 ? 'high' : 'medium',
        skill: 'listening',
        title: `Củng cố tai nghe mục "${cleanLabel}" (${wl.accuracyPct}%)`,
        reason: `Bạn đang đúng ${wl.accuracyPct}% qua ${wl.total} câu ở nhóm âm này. Luyện đối chiếu 10 câu để tai tách rõ âm bật hơi / uốn lưỡi.`,
        actionLabel: 'Luyện nghe 10 câu',
        targetTab: 'listening',
        targetSubTab: wl.key.startsWith('pair:') ? 'pairs' : 'tones',
        targetItem: cleanLabel,
        estimatedMin: 4,
        impactTag: `${wl.accuracyPct}% tai nghe`,
      });
    }

    // 2d. Grammar weak lesson or next incomplete lesson
    const weakGrammar = Object.entries(progressSnapshot.grammarCompleted)
      .filter(([, g]) => g.bestScore < 80)
      .sort((a, b) => a[1].bestScore - b[1].bestScore)[0];

    if (weakGrammar) {
      const [lessonId, stat] = weakGrammar;
      candidates.push({
        id: `weak-grammar-${lessonId}`,
        weight: 78 - stat.bestScore * 0.3,
        severity: stat.bestScore < 60 ? 'high' : 'medium',
        skill: 'grammar',
        title: `Ôn lại Ngữ pháp #${Number(lessonId.slice(1))} (${stat.bestScore}%)`,
        reason: `Điểm thực hành bài ${lessonId.toUpperCase()} chưa đạt 80%. Làm lại bài Ghép câu & Bắt lỗi dịch Việt↔Trung để nắm chắc khung câu.`,
        actionLabel: `Ôn bài #${Number(lessonId.slice(1))}`,
        targetTab: 'grammar',
        targetItem: lessonId,
        targetLessonId: lessonId,
        estimatedMin: 4,
        impactTag: `Bài ${lessonId.toUpperCase()}`,
      });
    } else {
      let nextLessonId: string | null = null;
      for (let i = 1; i <= TOTAL_GRAMMAR_LESSONS; i++) {
        const id = `g${String(i).padStart(2, '0')}`;
        if ((progressSnapshot.grammarCompleted[id]?.bestScore ?? 0) < 60) {
          nextLessonId = id;
          break;
        }
      }
      if (nextLessonId) {
        const lessonNum = Number(nextLessonId.slice(1));
        candidates.push({
          id: `next-grammar-${nextLessonId}`,
          weight: 62,
          severity: 'low',
          skill: 'grammar',
          title: `Chinh phục bài Ngữ pháp #${lessonNum}`,
          reason: `Hoàn tất thêm 1 cấu trúc ngữ pháp cốt lõi kèm 3 bài tập phản xạ ghép câu.`,
          actionLabel: `Học bài #${lessonNum}`,
          targetTab: 'grammar',
          targetItem: nextLessonId,
          targetLessonId: nextLessonId,
          estimatedMin: 5,
          impactTag: `Tiếp nối #${lessonNum}/26`,
        });
      }
    }
  }

  // 3. Lowest scoring / neglected skill from 5-skill radar (ensures balanced recommendations)
  const lowestRadar = [...radar].sort((a, b) => a.score - b.score)[0];
  if (lowestRadar && lowestRadar.score < 75) {
    const defaultPayload: Partial<CandidateIssue> =
      lowestRadar.skill === 'writing'
        ? { targetTab: 'writing', targetChar: '永', targetItem: '永', actionLabel: 'Mở phòng Viết %' }
        : lowestRadar.skill === 'tones'
          ? { targetTab: 'pronunciation', targetSubTab: 'tones', targetItem: '2-3', actionLabel: 'Đo cao độ Thanh điệu' }
          : lowestRadar.skill === 'grammar'
            ? { targetTab: 'grammar', targetLessonId: 'g01', targetItem: 'g01', actionLabel: 'Mở Ngữ pháp' }
            : lowestRadar.skill === 'listening'
              ? { targetTab: 'listening', targetSubTab: 'pairs', actionLabel: 'Mở Luyện Tai Nghe' }
              : { targetTab: 'practice', targetSubTab: 'typing', actionLabel: 'Mở Gõ & Hội thoại' };

    candidates.push({
      id: `radar-gap-${lowestRadar.skill}`,
      weight: 70 - lowestRadar.score * 0.35,
      severity: lowestRadar.score < 40 ? 'medium' : 'low',
      skill: lowestRadar.skill,
      title: `Cân bằng trụ cột ${lowestRadar.labelVi} (hiện ${lowestRadar.score}%)`,
      reason: `${lowestRadar.labelVi} đang thấp hơn các kỹ năng còn lại trên biểu đồ 5 trụ cột. Dành 4 phút để kéo đều năng lực HSK 1–2.`,
      actionLabel: defaultPayload.actionLabel ?? 'Luyện ngay 4 phút',
      targetTab: defaultPayload.targetTab ?? lowestRadar.targetTab,
      targetSubTab: defaultPayload.targetSubTab,
      targetItem: defaultPayload.targetItem,
      targetChar: defaultPayload.targetChar,
      targetLessonId: defaultPayload.targetLessonId,
      estimatedMin: 4,
      impactTag: `Trụ cột ${lowestRadar.score}%`,
    });
  }

  // Sort by weight descending & diversify (at most 2 recs per skill, max 4 total)
  candidates.sort((a, b) => b.weight - a.weight);

  const selected: CandidateIssue[] = [];
  const seenIds = new Set<string>();
  const skillCounts = new Map<AnalyticsSkill, number>();

  for (const cand of candidates) {
    if (selected.length >= 4) break;
    if (seenIds.has(cand.id)) continue;
    const sc = skillCounts.get(cand.skill) ?? 0;
    if (sc >= 2 && candidates.length > 4) continue;
    seenIds.add(cand.id);
    skillCounts.set(cand.skill, sc + 1);
    selected.push(cand);
  }

  const recommendations: OptimizationRecommendation[] = selected.map((c, idx) => ({
    id: c.id,
    priority: (idx + 1) as 1 | 2 | 3 | 4,
    skill: c.skill,
    title: c.title,
    reason: c.reason,
    actionLabel: c.actionLabel,
    targetTab: c.targetTab,
    targetSubTab: c.targetSubTab,
    targetItem: c.targetItem,
    targetChar: c.targetChar,
    targetLessonId: c.targetLessonId,
    estimatedMin: c.estimatedMin,
    impactTag: c.impactTag,
  }));

  const top = selected[0];
  const primaryDiagnosis: PrimaryDiagnosis | null = top
    ? {
        title: top.title,
        reason: top.reason,
        actionLabel: `Luyện ngay ${top.estimatedMin} phút`,
        targetTab: top.targetTab,
        targetSubTab: top.targetSubTab,
        targetItem: top.targetItem,
        targetChar: top.targetChar,
        targetLessonId: top.targetLessonId,
        estimatedMin: top.estimatedMin,
        skill: top.skill,
        severity: top.severity,
      }
    : null;

  return {
    hasEnoughData: true,
    primaryDiagnosis,
    recommendations,
    mistakePatterns,
    radar,
  };
}

/**
 * Produces a single personalized weak-point mission that the 30-Day Roadmap can inject as a daily bonus task.
 */
export function getAdaptiveBonusTaskForAnalytics(
  events: readonly StudySessionEvent[],
  progressSnapshot?: StudyProgressState,
  nowMs: number = Date.now()
): AdaptiveBonusTask | null {
  const coach = generateOptimizationCoach(events, progressSnapshot, nowMs);
  if (!coach.hasEnoughData || !coach.primaryDiagnosis) return null;

  const diag = coach.primaryDiagnosis;
  return {
    id: `adaptive-${diag.skill}-${diag.targetItem ?? 'focus'}`,
    title: diag.title,
    reason: diag.reason,
    actionLabel: diag.actionLabel,
    targetTab: diag.targetTab,
    targetSubTab: diag.targetSubTab,
    targetItem: diag.targetItem,
    targetChar: diag.targetChar,
    targetLessonId: diag.targetLessonId,
    estimatedMin: diag.estimatedMin,
    skill: diag.skill,
  };
}

/**
 * Convenience aggregator computing the complete Analytics Dashboard summary in one pure pass.
 */
export function buildAnalyticsSummary(
  events: readonly StudySessionEvent[],
  progressSnapshot?: StudyProgressState,
  nowMs: number = Date.now()
): AnalyticsSummary {
  const streakAndMinutes = computeStudyStreakAndMinutes(events, progressSnapshot, nowMs);
  const radar = compute5SkillRadar(events, progressSnapshot);
  const heatmap30d = build30DayActivityHeatmap(events, nowMs);
  const trends7d = buildSkillTrends(events, 7, nowMs);
  const trends30d = buildSkillTrends(events, 30, nowMs);
  const coach = generateOptimizationCoach(events, progressSnapshot, nowMs);

  const overallReadinessPct = Math.round(
    radar.reduce((acc, p) => acc + p.score, 0) / Math.max(1, radar.length)
  );

  return {
    isEmpty: !coach.hasEnoughData,
    streakAndMinutes,
    radar,
    overallReadinessPct,
    heatmap30d,
    trends7d,
    trends30d,
    mistakes: coach.mistakePatterns,
    coach,
  };
}
