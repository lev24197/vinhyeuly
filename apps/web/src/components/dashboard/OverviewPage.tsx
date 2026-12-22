import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  Flame,
  Headphones,
  Keyboard,
  Mic,
  Palette,
  PenTool,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import {
  buildDailyWarmupPlan,
  evaluateSkillRoadmap,
  extractUniqueHanzi,
  getSkillMasterySummary,
  getTopWeakAreas,
  type StudioTabId,
  type StudyProgressState,
} from '@mandarin-studio/shared/progress';

export interface OverviewPageProps {
  progress: StudyProgressState;
  onNavigate: (
    tab: StudioTabId,
    options?: { subTab?: string; char?: string; lessonId?: string; text?: string }
  ) => void;
  onAddAnkiChars?: (rawInput: string) => void;
  onRemoveAnkiChar?: (char: string) => void;
  onOpenSettings?: () => void;
}

function SkillRing({
  percent,
  label,
  detail,
  accentColor,
  onClick,
}: {
  percent: number;
  label: string;
  detail: string;
  accentColor: string;
  onClick: () => void;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <button
      type="button"
      onClick={onClick}
      className="studio-card rounded-2xl p-3.5 text-left flex items-center gap-3 hover:brightness-98 active:scale-[0.99] transition cursor-pointer"
    >
      <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" aria-hidden="true">
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="var(--theme-border)"
            strokeWidth="5.5"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className="absolute text-xs font-extrabold">{clamped}%</span>
      </div>
      <div className="min-w-0">
        <div className="text-xs font-extrabold truncate">{label}</div>
        <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
          {detail}
        </div>
      </div>
    </button>
  );
}

export function OverviewPage({
  progress,
  onNavigate,
  onAddAnkiChars,
  onRemoveAnkiChar,
  onOpenSettings,
}: OverviewPageProps) {
  const [ankiInput, setAnkiInput] = useState('');
  const [ankiHint, setAnkiHint] = useState<string | null>(null);

  const summary = useMemo(() => getSkillMasterySummary(progress), [progress]);
  const weakAreas = useMemo(() => getTopWeakAreas(progress), [progress]);
  const roadmap = useMemo(() => evaluateSkillRoadmap(progress), [progress]);
  const dailyWarmup = useMemo(() => buildDailyWarmupPlan(progress), [progress]);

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
      onNavigate('writing', { char: chars[0] });
    } else {
      onNavigate('pronunciation', { subTab: 'tones', text: chars.join('') });
    }
    setAnkiInput('');
  };

  return (
    <div className="space-y-5">
      {/* Studio Hero Summary */}
      <section className="studio-card rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: 'var(--theme-accent-soft)',
                color: 'var(--theme-accent)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Siêu Cơ Bản 0 → HSK 1–2 · Song Hành Cùng Anki
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold leading-tight pt-1">
              Luyện Kỹ Năng Chủ Động — Không Trùng Thẻ Từ Vựng
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
              Anki lo ghi nhớ nghĩa từ vựng; <strong>Hán Ngữ Studio</strong> chuyên trị 5 kỹ năng thực chiến: Phát âm &amp; 4 thanh điệu chấm %, Viết chữ Hán chấm %, Ngữ pháp Việt↔Trung, Tai nghe phân biệt âm và Gõ Pinyin/Hội thoại.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="rounded-xl px-3.5 py-2 border flex items-center gap-2"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <Flame className="w-5 h-5" style={{ color: 'var(--tone-2)' }} />
              <div>
                <div className="text-sm font-extrabold leading-none">
                  {progress.streak.current} ngày
                </div>
                <div className="text-[10px] mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                  Chuỗi luyện tập
                </div>
              </div>
            </div>

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="rounded-xl px-3 py-2.5 border inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                }}
              >
                <Download className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                <span className="hidden sm:inline">Sao lưu &amp; Giao diện</span>
              </button>
            )}
          </div>
        </div>

        {/* Anki Companion Quick-Jump Bar */}
        <div
          className="rounded-2xl p-3.5 sm:p-4 border space-y-2.5"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold flex items-center gap-1.5">
              <PenTool className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
              Chế Độ Kèm Anki — Dán chữ Hán bất kỳ để tập viết % hoặc soi thanh điệu
            </div>
            <span className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
              Hỗ trợ 328 chữ offline + tự tải hơn 9.000 chữ qua CDN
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
              placeholder="Dán chữ từ Anki vào đây (VD: 谢谢, 学习, 医院, 咖啡)..."
              className="flex-1 rounded-xl px-3.5 py-2.5 text-sm border outline-none"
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
                style={{ backgroundColor: 'var(--theme-accent)', color: '#FFFFFF' }}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PenTool className="w-3.5 h-3.5" />
                Tập viết %
              </button>
              <button
                type="button"
                onClick={() => handleAnkiLaunch('pronunciation')}
                className="flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-surface)',
                  borderColor: 'var(--theme-border)',
                }}
              >
                <Mic className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                Soi thanh %
              </button>
            </div>
          </div>

          {ankiHint && (
            <div className="text-xs font-medium" style={{ color: 'var(--tone-1)' }}>
              {ankiHint}
            </div>
          )}

          {progress.ankiWritingQueue.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-bold mr-1" style={{ color: 'var(--theme-muted-ink)' }}>
                Hàng đợi tập viết từ Anki:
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
                      onClick={() => onNavigate('writing', { char: ch })}
                      className="px-2 py-1 text-sm font-hanzi font-bold flex items-center gap-1 cursor-pointer hover:opacity-80"
                    >
                      {ch}
                      {typeof best === 'number' && (
                        <span
                          className="text-[10px] font-sans font-bold"
                          style={{ color: best >= 85 ? 'var(--tone-3)' : 'var(--tone-2)' }}
                        >
                          {best}%
                        </span>
                      )}
                    </button>
                    {onRemoveAnkiChar && (
                      <button
                        type="button"
                        onClick={() => onRemoveAnkiChar(ch)}
                        className="px-1.5 py-1 border-l hover:opacity-75 cursor-pointer"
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
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold flex items-center gap-2">
            <Target className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
            10 Phút Khởi Động Kỹ Năng Hôm Nay
          </h2>
          <span className="text-xs font-medium" style={{ color: 'var(--theme-muted-ink)' }}>
            Tự chọn theo điểm yếu thực tế của bạn
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {dailyWarmup.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                onNavigate(item.targetTab, {
                  subTab: item.actionPayload?.subTab,
                  char: item.actionPayload?.char,
                  lessonId: item.actionPayload?.lessonId,
                })
              }
              className="studio-card rounded-2xl p-4 text-left flex flex-col justify-between gap-3 hover:brightness-98 active:scale-[0.99] transition cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-extrabold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--theme-accent-soft)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    {item.skillLabel}
                  </span>
                  <span className="text-[11px] font-bold" style={{ color: 'var(--theme-muted-ink)' }}>
                    ~{item.durationMin} phút
                  </span>
                </div>
                <div className="text-sm font-extrabold leading-snug">{item.title}</div>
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

      {/* 5-Skill Mastery Rings */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold">Chỉ Số 5 Kỹ Năng Cốt Lõi</h2>
          <span className="text-xs font-bold" style={{ color: 'var(--theme-accent)' }}>
            Tổng mức sẵn sàng HSK 1–2: {summary.overallReadinessPct}%
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <SkillRing
            percent={summary.writingAvgPct}
            label="Viết chữ %"
            detail={`${summary.writingMasteredCount} chữ ≥85% · ${summary.writingPracticedCount} đã tập`}
            accentColor="var(--tone-1)"
            onClick={() => onNavigate('writing')}
          />
          <SkillRing
            percent={summary.toneAvgPct}
            label="Thanh điệu %"
            detail={`${summary.tonePairsGreenCount}/16 cặp thanh xanh`}
            accentColor="var(--tone-2)"
            onClick={() => onNavigate('pronunciation', { subTab: 'tones' })}
          />
          <SkillRing
            percent={Math.round((summary.grammarCompletedCount / summary.grammarTotalCount) * 100)}
            label="Ngữ pháp"
            detail={`${summary.grammarCompletedCount}/${summary.grammarTotalCount} bài đạt`}
            accentColor="var(--tone-3)"
            onClick={() => onNavigate('grammar')}
          />
          <SkillRing
            percent={summary.listeningAccuracyPct}
            label="Luyện nghe"
            detail={`${summary.listeningTotalDrills} lượt phân biệt âm`}
            accentColor="var(--tone-4)"
            onClick={() => onNavigate('listening')}
          />
          <SkillRing
            percent={Math.min(100, Math.round((summary.practiceCompletedCount / 15) * 100))}
            label="Gõ & Hội thoại"
            detail={`${summary.practiceCompletedCount}/15 bài thực hành`}
            accentColor="var(--theme-accent)"
            onClick={() => onNavigate('practice')}
          />
        </div>
      </section>

      {/* Weak-Point Radar */}
      <section className="studio-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" style={{ color: 'var(--tone-2)' }} />
            Radar Điểm Yếu Cần Khắc Phục
          </h2>
          <span className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
            Chạm vào từng mục để luyện đúng chỗ hay sai
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Weak Tone Pairs */}
          <div className="studio-card-subtle rounded-xl p-3 space-y-2">
            <div className="text-xs font-extrabold flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5" style={{ color: 'var(--tone-2)' }} />
              Cặp thanh điệu cần nâng %
            </div>
            {weakAreas.weakTonePairs.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                Chưa có cặp thanh yếu — vào phòng Thanh Điệu % để đo 16 cặp thanh đầu tiên!
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {weakAreas.weakTonePairs.map((wp) => (
                  <button
                    key={wp.key}
                    type="button"
                    onClick={() => onNavigate('pronunciation', { subTab: 'tones' })}
                    className="studio-card px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    Cặp {wp.key}: <span style={{ color: 'var(--tone-1)' }}>{wp.score}%</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Weak Strokes & Chars */}
          <div className="studio-card-subtle rounded-xl p-3 space-y-2">
            <div className="text-xs font-extrabold flex items-center gap-1.5">
              <PenTool className="w-3.5 h-3.5" style={{ color: 'var(--tone-1)' }} />
              Nét &amp; chữ viết hay lệch
            </div>
            {weakAreas.weakChars.length === 0 && weakAreas.weakStrokes.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                Chưa ghi nhận nét lệch — thử viết chế độ Tự Viết % để hệ thống phân tích từng nét.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {weakAreas.weakChars.map((wc) => (
                  <button
                    key={wc.char}
                    type="button"
                    onClick={() => onNavigate('writing', { char: wc.char })}
                    className="studio-card px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    <span className="font-hanzi text-sm mr-1">{wc.char}</span>
                    <span style={{ color: 'var(--tone-1)' }}>{wc.best}%</span>
                  </button>
                ))}
                {weakAreas.weakStrokes.map((ws) => (
                  <span
                    key={ws.strokeType}
                    className="studio-card px-2 py-1 rounded-lg text-[11px] font-semibold"
                  >
                    {ws.strokeType} ({ws.count} lần)
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Weak Ear-Training Pairs */}
          <div className="studio-card-subtle rounded-xl p-3 space-y-2">
            <div className="text-xs font-extrabold flex items-center gap-1.5">
              <Headphones className="w-3.5 h-3.5" style={{ color: 'var(--tone-4)' }} />
              Cặp âm tai hay nhầm
            </div>
            {weakAreas.weakListeningKeys.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
                Chưa có cặp âm yếu — thử 10 câu Cặp âm tối thiểu (b/p, z/zh, j/q/x, u/ü)!
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {weakAreas.weakListeningKeys.map((wl) => (
                  <button
                    key={wl.key}
                    type="button"
                    onClick={() => onNavigate('listening')}
                    className="studio-card px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    {wl.key.replace(/^(pair|tone|dictation):/, '')}:{' '}
                    <span style={{ color: 'var(--tone-1)' }}>{wl.accuracyPct}%</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4-Stage / 14-Milestone Skill Roadmap */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold">
              Lộ Trình Kỹ Năng Từ Con Số 0 → HSK 1–2 (4 Giai Đoạn · 14 Cột Mốc)
            </h2>
            <p className="text-xs" style={{ color: 'var(--theme-muted-ink)' }}>
              Đi tuần tự từng cột mốc để xây nền phát âm, nét viết và cấu trúc câu chắc chắn ngay từ tuần đầu tiên.
            </p>
          </div>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <Palette className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
              Đổi giao diện
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {roadmap.map((stage) => (
            <div key={stage.stage} className="studio-card rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="text-[11px] font-extrabold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--theme-accent-soft)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    {stage.weekHint}
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold mt-1">{stage.title}</h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
                    {stage.subtitleVi}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold" style={{ color: 'var(--theme-accent)' }}>
                    {stage.percent}%
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--theme-muted-ink)' }}>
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
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${stage.percent}%`,
                    backgroundColor: stage.percent >= 100 ? 'var(--tone-3)' : 'var(--theme-accent)',
                  }}
                />
              </div>

              {/* Milestones List */}
              <div className="space-y-2">
                {stage.milestones.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onNavigate(m.targetTab, { subTab: m.targetSubHint })}
                    className="w-full studio-card-subtle rounded-xl p-3 text-left flex items-start justify-between gap-2.5 hover:brightness-98 transition cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="mt-0.5 shrink-0">
                        {m.completed ? (
                          <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--tone-3)' }} />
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
                        <div className="text-xs font-bold leading-snug">{m.title}</div>
                        <div className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--theme-muted-ink)' }}>
                          {m.descriptionVi}
                        </div>
                      </div>
                    </div>
                    <span
                      className="text-[11px] font-extrabold shrink-0 px-2 py-0.5 rounded-lg"
                      style={{
                        backgroundColor: 'var(--theme-surface)',
                        color: m.completed ? 'var(--tone-3)' : 'var(--theme-muted-ink)',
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
