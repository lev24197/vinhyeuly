import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Gauge,
  LogOut,
  Moon,
  ShieldCheck,
  Type,
  Volume2,
} from 'lucide-react';
import { getMistakeTagLabel } from '@mandarin-studio/shared/deck60/summaries';
import {
  loginAccount,
  logoutAccount,
  normalizeUsername,
  registerAccount,
  useAuth,
} from '../../services/authService';
import {
  getAudioSpeedPreference,
  setAudioSpeedPreference,
  subscribeAudioSpeed,
  type AudioSpeedPreference,
} from '../../utils/audioSpeed';
import {
  getCurrentWeekStudyDays,
  loadStudyDates,
  type WeekStudyDayItem,
} from '../../utils/deck60Store';
import { soundManager } from '../../utils/sound';
import {
  applyThemeToDocument,
  loadFontScale,
  loadThemeId,
  saveFontScale,
  saveThemeId,
} from '../../utils/themes';

export interface MistakeSummaryItem {
  tag: string;
  label: string;
  count: number;
}

export interface ProfileAccountViewProps {
  completedDaysCount: number;
  completedSituationCount?: number;
  situationCount?: number;
  completedCheckpointCount?: number;
  checkpointCount?: number;
  avgWritingScore: number | null;
  avgPronunciationScore: number | null;
  mistakeItems: MistakeSummaryItem[];
  studyDays?: readonly WeekStudyDayItem[];
  onStartMistakeReview?: () => void;
  onSpeak?: (text: string, slow?: boolean) => void;
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'B';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export const ProfileAccountView: React.FC<ProfileAccountViewProps> = ({
  completedDaysCount,
  completedSituationCount = 0,
  situationCount = 20,
  completedCheckpointCount = 0,
  checkpointCount = 10,
  avgWritingScore,
  avgPronunciationScore,
  mistakeItems,
  studyDays,
  onStartMistakeReview,
  onSpeak,
}) => {
  const { user } = useAuth();
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => loadThemeId() === 'dark');
  const [soundOn, setSoundOn] = useState<boolean>(() => soundManager.isEnabled());
  const [largeFont, setLargeFont] = useState<boolean>(() => loadFontScale() === 'large');
  const [audioSpeed, setAudioSpeed] = useState<AudioSpeedPreference>(() => getAudioSpeedPreference());

  useEffect(() => subscribeAudioSpeed(setAudioSpeed), []);

  const resolvedStudyDays = useMemo(
    () => (studyDays && studyDays.length === 7 ? studyDays : getCurrentWeekStudyDays(loadStudyDates())),
    [studyDays]
  );
  const studiedWeekCount = useMemo(
    () => resolvedStudyDays.filter((d) => d.studied).length,
    [resolvedStudyDays]
  );

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const res =
        authMode === 'login'
          ? await loginAccount({ username, password })
          : await registerAccount({
              username,
              password,
              displayName: displayName.trim() || undefined,
            });

      if (!res.ok) {
        setFeedback({ kind: 'error', text: res.error ?? 'Có lỗi xảy ra, bạn thử lại nhé.' });
      } else {
        setDisplayName('');
        setUsername('');
        setUsernameTouched(false);
        setPassword('');
        setFeedback({
          kind: 'ok',
          text:
            authMode === 'login'
              ? `Chào mừng ${res.user?.displayName ?? ''} quay lại!`
              : `Tạo tài khoản thành công! Chào ${res.user?.displayName ?? 'bạn'}!`,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    logoutAccount();
    setAuthMode('login');
    setUsernameTouched(false);
    setFeedback({ kind: 'ok', text: 'Bạn đã đăng xuất.' });
  };

  const handleToggleDark = () => {
    const nextDark = !isDark;
    const nextId = nextDark ? 'dark' : 'light';
    setIsDark(nextDark);
    saveThemeId(nextId);
    applyThemeToDocument(nextId);
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    soundManager.setEnabled(next);
    if (next) {
      soundManager.playStrokeSnap();
    }
  };

  const handleToggleLargeFont = () => {
    const next = !largeFont;
    setLargeFont(next);
    saveFontScale(next ? 'large' : 'normal');
  };

  const handleSelectAudioSpeed = (pref: AudioSpeedPreference) => {
    const saved = setAudioSpeedPreference(pref);
    setAudioSpeed(saved);
  };

  const handleTestAudioSpeed = () => {
    const sample = '你好，欢迎学习中文';
    if (onSpeak) {
      onSpeak(sample, false);
    } else {
      void import('../../services/ttsService').then(({ speakMandarin }) => {
        speakMandarin(sample, { slow: false });
      });
    }
  };

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      <header>
        <h1 className="text-[22px] font-extrabold tracking-tight" style={{ color: 'var(--theme-ink)' }}>
          Tôi
        </h1>
      </header>

      {/* Persistent status banner (stays visible after login/register/logout!) */}
      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className="rounded-2xl border px-3.5 py-3 text-[14px] font-semibold flex items-start gap-2 animate-pop-in"
          style={{
            backgroundColor:
              feedback.kind === 'error'
                ? 'var(--theme-danger-soft)'
                : 'var(--theme-success-soft)',
            borderColor:
              feedback.kind === 'error' ? 'var(--theme-danger)' : 'var(--theme-success)',
            color:
              feedback.kind === 'error' ? 'var(--theme-danger)' : 'var(--theme-success)',
          }}
        >
          {feedback.kind === 'error' ? (
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* 1. Account Card */}
      {user ? (
        <section
          aria-label="Tài khoản đang đăng nhập"
          className="studio-card rounded-2xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-[17px] font-extrabold shrink-0"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
                aria-hidden="true"
              >
                {getInitials(user.displayName || user.username)}
              </div>
              <div className="min-w-0">
                <div
                  className="text-[16px] font-bold truncate"
                  style={{ color: 'var(--theme-ink)' }}
                >
                  {user.displayName}
                </div>
                <div className="text-[13px] truncate" style={{ color: 'var(--theme-muted-ink)' }}>
                  @{user.username}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="studio-press inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border text-[13px] font-bold shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            >
              <LogOut size={16} />
              <span>Đăng xuất</span>
            </button>
          </div>

          <div
            className="rounded-xl border px-3 py-2 flex items-center gap-2 text-[12.5px] font-bold"
            style={{
              backgroundColor: 'var(--theme-success-soft)',
              borderColor: 'var(--theme-success)',
              color: 'var(--theme-success)',
            }}
          >
            <ShieldCheck size={16} className="shrink-0" aria-hidden="true" />
            <span>Lưu riêng trên máy này · Học không cần mạng</span>
          </div>
        </section>
      ) : (
        <section
          aria-label="Đăng nhập hoặc tạo tài khoản"
          className="studio-card rounded-2xl p-4 space-y-3.5"
        >
          <div className="space-y-1.5">
            <h2 className="text-[17px] font-bold" style={{ color: 'var(--theme-ink)' }}>
              Đăng nhập để lưu tiến độ riêng
            </h2>
            <div
              className="rounded-xl border px-3 py-2 flex items-center gap-2 text-[12.5px] font-bold"
              style={{
                backgroundColor: 'var(--theme-success-soft)',
                borderColor: 'var(--theme-success)',
                color: 'var(--theme-success)',
              }}
            >
              <ShieldCheck size={16} className="shrink-0" aria-hidden="true" />
              <span>Lưu riêng trên máy này · Học không cần mạng</span>
            </div>
          </div>

          <div
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl"
            style={{ backgroundColor: 'var(--theme-surface-subtle)' }}
            role="tablist"
            aria-label="Chọn đăng nhập hoặc tạo tài khoản mới"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              onClick={() => {
                setAuthMode('login');
                setUsernameTouched(false);
                setFeedback(null);
              }}
              className="min-h-[44px] rounded-lg text-[14px] font-bold cursor-pointer"
              style={{
                backgroundColor: authMode === 'login' ? 'var(--theme-surface)' : 'transparent',
                color: authMode === 'login' ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
              }}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              onClick={() => {
                setAuthMode('register');
                setUsernameTouched(false);
                setFeedback(null);
              }}
              className="min-h-[44px] rounded-lg text-[14px] font-bold cursor-pointer"
              style={{
                backgroundColor: authMode === 'register' ? 'var(--theme-surface)' : 'transparent',
                color: authMode === 'register' ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
              }}
            >
              Tạo tài khoản mới
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmitAuth(e)} className="space-y-3">
            {authMode === 'register' && (
              <div className="space-y-1">
                <label
                  htmlFor="profile-display-name"
                  className="block text-[13px] font-bold"
                  style={{ color: 'var(--theme-ink)' }}
                >
                  Tên gọi của bạn (không bắt buộc)
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDisplayName(val);
                    if (!usernameTouched) {
                      setUsername(normalizeUsername(val));
                    }
                  }}
                  placeholder="Ví dụ: Cô Lan"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border text-[15px]"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-ink)',
                  }}
                />
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="profile-username"
                className="block text-[13px] font-bold"
                style={{ color: 'var(--theme-ink)' }}
              >
                Tên đăng nhập
              </label>
              <input
                id="profile-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setUsernameTouched(true);
                }}
                placeholder="Ví dụ: Cô Lan hoặc colan"
                required
                className="w-full min-h-[46px] px-3.5 rounded-xl border text-[15px]"
                style={{
                  backgroundColor: 'var(--theme-surface-subtle)',
                  borderColor: 'var(--theme-border)',
                  color: 'var(--theme-ink)',
                }}
              />
              <p className="text-[12px]" style={{ color: 'var(--theme-muted-ink)' }}>
                Bạn có thể gõ tên tiếng Việt có dấu bình thường.
              </p>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="profile-password"
                className="block text-[13px] font-bold"
                style={{ color: 'var(--theme-ink)' }}
              >
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="profile-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ít nhất 6 ký tự"
                  required
                  className="w-full min-h-[46px] pl-3.5 pr-12 rounded-xl border text-[15px]"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                    color: 'var(--theme-ink)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{ color: 'var(--theme-muted-ink)' }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="studio-press w-full min-h-[50px] rounded-2xl text-[15px] font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-ink)',
              }}
            >
              {submitting
                ? 'Đang xử lý...'
                : authMode === 'login'
                  ? 'Đăng nhập'
                  : 'Tạo tài khoản mới'}
            </button>

            {authMode === 'login' && (
              <p
                className="text-[12.5px] leading-snug text-center pt-0.5"
                style={{ color: 'var(--theme-muted-ink)' }}
              >
                Quên mật khẩu? Bạn cứ tạo tên mới để học tiếp — mọi thứ lưu riêng trên máy này.
              </p>
            )}
          </form>
        </section>
      )}

      {/* 2. Tiến độ dễ hiểu */}
      <section aria-label="Tiến độ học tập" className="studio-card rounded-2xl p-4 space-y-3">
        <h2 className="text-[16px] font-bold" style={{ color: 'var(--theme-ink)' }}>
          Tiến độ dễ hiểu
        </h2>

        <div className="grid grid-cols-3 gap-2">
          <div
            className="rounded-xl p-3 text-center border"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
          >
            <div
              className="tabular-nums text-[20px] font-extrabold leading-tight"
              style={{ color: 'var(--theme-accent)' }}
            >
              {completedDaysCount}/60
            </div>
            <div
              className="text-[12px] font-semibold mt-1 whitespace-nowrap"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              Ngày học
            </div>
          </div>

          <div
            className="rounded-xl p-3 text-center border"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
          >
            <div
              className="tabular-nums text-[20px] font-extrabold leading-tight"
              style={{ color: 'var(--theme-ink)' }}
            >
              {avgWritingScore !== null ? `${avgWritingScore}%` : '—'}
            </div>
            <div
              className="text-[12px] font-semibold mt-1 whitespace-nowrap"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              Điểm viết
            </div>
          </div>

          <div
            className="rounded-xl p-3 text-center border"
            style={{
              backgroundColor: 'var(--theme-surface-subtle)',
              borderColor: 'var(--theme-border)',
            }}
          >
            <div
              className="tabular-nums text-[20px] font-extrabold leading-tight"
              style={{ color: 'var(--theme-ink)' }}
            >
              {avgPronunciationScore !== null ? `${avgPronunciationScore}%` : '—'}
            </div>
            <div
              className="text-[12px] font-semibold mt-1 whitespace-nowrap"
              style={{ color: 'var(--theme-muted-ink)' }}
            >
              Điểm nói
            </div>
          </div>
        </div>

        {/* Calm 2-Pill Extra Milestone Row (20 Situations + 10 Checkpoints/Capstones) */}
        <div className="grid grid-cols-2 gap-2" aria-label="Tiến độ tình huống và ôn chốt">
          <div
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[13px] font-bold"
            style={{
              backgroundColor:
                completedSituationCount > 0
                  ? 'var(--theme-success-soft)'
                  : 'var(--theme-surface-subtle)',
              borderColor:
                completedSituationCount > 0 ? 'var(--theme-success)' : 'var(--theme-border)',
              color:
                completedSituationCount > 0 ? 'var(--theme-success)' : 'var(--theme-ink)',
            }}
          >
            <span>Tình huống</span>
            <span className="tabular-nums">
              {Math.min(situationCount, Math.max(0, completedSituationCount))}/{situationCount}
            </span>
          </div>

          <div
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[13px] font-bold"
            style={{
              backgroundColor:
                completedCheckpointCount > 0
                  ? 'var(--theme-success-soft)'
                  : 'var(--theme-surface-subtle)',
              borderColor:
                completedCheckpointCount > 0 ? 'var(--theme-success)' : 'var(--theme-border)',
              color:
                completedCheckpointCount > 0 ? 'var(--theme-success)' : 'var(--theme-ink)',
            }}
          >
            <span>Ôn chốt</span>
            <span className="tabular-nums">
              {Math.min(checkpointCount, Math.max(0, completedCheckpointCount))}/{checkpointCount}
            </span>
          </div>
        </div>

        {/* Calm 7-Day Study Strip (T2 → CN) */}
        <div
          className="rounded-xl border p-3 space-y-2.5"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
          aria-label="Nhịp học 7 ngày trong tuần"
        >
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {resolvedStudyDays.map((day) => (
              <div key={day.dateStr} className="flex flex-col items-center gap-1">
                <span
                  className="text-[11px] font-bold"
                  style={{
                    color: day.isToday ? 'var(--theme-accent)' : 'var(--theme-muted-ink)',
                  }}
                >
                  {day.label}
                </span>
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center border-2"
                  style={{
                    backgroundColor: day.studied
                      ? 'var(--theme-success-soft)'
                      : day.isToday
                        ? 'var(--theme-accent-soft)'
                        : 'var(--theme-surface)',
                    borderColor: day.studied
                      ? 'var(--theme-success)'
                      : day.isToday
                        ? 'var(--theme-accent)'
                        : 'var(--theme-border)',
                    color: day.studied
                      ? 'var(--theme-success)'
                      : day.isToday
                        ? 'var(--theme-accent)'
                        : 'var(--theme-muted-ink)',
                  }}
                  aria-label={`${day.label}${day.isToday ? ' (hôm nay)' : ''}: ${day.studied ? 'đã học' : 'chưa học'}`}
                >
                  {day.studied ? (
                    <Check size={15} strokeWidth={3} aria-hidden="true" />
                  ) : day.isToday ? (
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: 'var(--theme-accent)' }}
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          <p className="text-[12.5px] font-medium text-center" style={{ color: 'var(--theme-muted-ink)' }}>
            {studiedWeekCount === 0
              ? 'Học thử 1 bài hôm nay để đánh dấu ngày đầu tiên tuần này nhé!'
              : `Tuần này bạn đã giữ nhịp ${studiedWeekCount}/7 ngày — cứ thong thả mỗi ngày một chút!`}
          </p>
        </div>
      </section>

      {/* 3. Chỗ bạn hay nhầm */}
      <section aria-label="Chỗ bạn hay nhầm" className="studio-card rounded-2xl p-4 space-y-3">
        <h2 className="text-[16px] font-bold" style={{ color: 'var(--theme-ink)' }}>
          Chỗ bạn hay nhầm
        </h2>

        {mistakeItems.length === 0 ? (
          <p className="text-[14px] leading-relaxed" style={{ color: 'var(--theme-muted-ink)' }}>
            Chưa có lỗi nào nổi bật. Khi bạn làm bài tập, điểm nào hay nhầm sẽ hiện ở đây để ôn lại thật nhanh.
          </p>
        ) : (
          <>
            <ul className="space-y-2">
              {mistakeItems.slice(0, 5).map((item) => (
                <li
                  key={item.tag}
                  className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--theme-surface-subtle)',
                    borderColor: 'var(--theme-border)',
                  }}
                >
                  <span className="text-[14px] font-semibold" style={{ color: 'var(--theme-ink)' }}>
                    {getMistakeTagLabel(item.tag)}
                  </span>
                  <span
                    className="tabular-nums text-[12px] font-bold px-2.5 py-0.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: 'var(--theme-accent-soft)',
                      color: 'var(--theme-accent)',
                    }}
                  >
                    {item.count} lần
                  </span>
                </li>
              ))}
            </ul>

            {onStartMistakeReview && (
              <button
                type="button"
                onClick={onStartMistakeReview}
                className="studio-press w-full min-h-[50px] rounded-2xl inline-flex items-center justify-center gap-2 text-[15px] font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-ink)',
                }}
              >
                <span>Ôn lại 2 phút</span>
                <ArrowRight size={18} />
              </button>
            )}
          </>
        )}
      </section>

      {/* 4. 3 Simple Toggles */}
      <section aria-label="Cài đặt đơn giản" className="studio-card rounded-2xl p-4 space-y-2.5">
        <h2 className="text-[16px] font-bold" style={{ color: 'var(--theme-ink)' }}>
          Cài đặt đơn giản
        </h2>

        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          onClick={handleToggleDark}
          className="studio-press w-full min-h-[54px] rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold" style={{ color: 'var(--theme-ink)' }}>
            <Moon size={19} style={{ color: 'var(--theme-accent)' }} />
            <span>Chế độ tối</span>
          </span>
          <span
            className="px-3 py-1 rounded-full text-[13px] font-bold"
            style={{
              backgroundColor: isDark ? 'var(--theme-accent)' : 'var(--theme-surface)',
              color: isDark ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
              border: isDark ? 'none' : '1px solid var(--theme-border)',
            }}
          >
            {isDark ? 'Đang bật' : 'Đang tắt'}
          </span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={soundOn}
          onClick={handleToggleSound}
          className="studio-press w-full min-h-[54px] rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold" style={{ color: 'var(--theme-ink)' }}>
            <Volume2 size={19} style={{ color: 'var(--theme-accent)' }} />
            <span>Âm thanh bấm nút</span>
          </span>
          <span
            className="px-3 py-1 rounded-full text-[13px] font-bold"
            style={{
              backgroundColor: soundOn ? 'var(--theme-accent)' : 'var(--theme-surface)',
              color: soundOn ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
              border: soundOn ? 'none' : '1px solid var(--theme-border)',
            }}
          >
            {soundOn ? 'Đang bật' : 'Đang tắt'}
          </span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={largeFont}
          onClick={handleToggleLargeFont}
          className="studio-press w-full min-h-[54px] rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold" style={{ color: 'var(--theme-ink)' }}>
            <Type size={19} style={{ color: 'var(--theme-accent)' }} />
            <span>Chữ lớn dễ đọc</span>
          </span>
          <span
            className="px-3 py-1 rounded-full text-[13px] font-bold"
            style={{
              backgroundColor: largeFont ? 'var(--theme-accent)' : 'var(--theme-surface)',
              color: largeFont ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
              border: largeFont ? 'none' : '1px solid var(--theme-border)',
            }}
          >
            {largeFont ? 'Đang bật' : 'Đang tắt'}
          </span>
        </button>

        {/* Tốc độ đọc toàn ứng dụng + Nghe thử */}
        <div
          className="rounded-xl border p-3.5 space-y-2.5"
          style={{
            backgroundColor: 'var(--theme-surface-subtle)',
            borderColor: 'var(--theme-border)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-2.5 text-[15px] font-semibold"
              style={{ color: 'var(--theme-ink)' }}
            >
              <Gauge size={19} style={{ color: 'var(--theme-accent)' }} />
              <span>Tốc độ đọc</span>
            </span>

            <button
              type="button"
              onClick={handleTestAudioSpeed}
              className="studio-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border-strong)',
                color: 'var(--theme-accent)',
              }}
            >
              <Volume2 size={15} />
              <span>Nghe thử</span>
            </button>
          </div>

          <div
            className="grid grid-cols-2 gap-1.5"
            role="radiogroup"
            aria-label="Chọn tốc độ đọc tiếng Trung"
          >
            {(
              [
                { id: 'normal', label: 'Vừa phải' },
                { id: 'slow', label: 'Chậm dễ nghe' },
              ] as const
            ).map((opt) => {
              const active = audioSpeed === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleSelectAudioSpeed(opt.id)}
                  className="studio-press min-h-[46px] rounded-xl border px-3 py-2 text-[14px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--theme-accent)' : 'var(--theme-surface)',
                    borderColor: active ? 'var(--theme-accent)' : 'var(--theme-border)',
                    color: active ? 'var(--theme-accent-ink)' : 'var(--theme-ink)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Reassuring Offline & Safe Local Storage Trust Card */}
      <section
        aria-label="An toàn dữ liệu và học không cần mạng"
        className="rounded-2xl border p-4 flex items-start gap-3"
        style={{
          backgroundColor: 'var(--theme-success-soft)',
          borderColor: 'var(--theme-success)',
        }}
      >
        <ShieldCheck
          size={22}
          className="shrink-0 mt-0.5"
          style={{ color: 'var(--theme-success)' }}
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-1">
          <div
            className="text-[14px] font-extrabold leading-snug"
            style={{ color: 'var(--theme-success)' }}
          >
            Học không cần mạng · Dữ liệu lưu an toàn ngay trên máy này
          </div>
          <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--theme-ink)' }}>
            Tiến độ 60 ngày, điểm tập viết và tài khoản của bạn luôn được lưu giữ riêng trên thiết bị này, mở lên là học ngay.
          </p>
        </div>
      </section>
    </div>
  );
};
