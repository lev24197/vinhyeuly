import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import {
  copyCoupleBackupToClipboard,
  downloadCoupleBackupFile,
  importCoupleBackupJson,
} from '../utils/coupleBackup';
import {
  AUDIO_SETTINGS_CHANGE_EVENT,
  getBgmVolume,
  getHapticsEnabled,
  getSfxVolume,
  setBgmVolume,
  setHapticsEnabled,
  setSfxVolume,
  soundManager,
  triggerHaptic,
  type BgmTrackId,
} from '../utils/sound';
import { BGM_TRACK_META, useBgmTrack } from './shared/BgmTrackPicker';
import { BotDifficultyToggle } from './shared/BotDifficultyToggle';
import { GamePaceToggle } from './shared/GamePaceToggle';
import { GraphicsQualityToggle } from './shared/GraphicsQualityToggle';
import { FpsToggleButton } from './shared/PerfMonitorPill';

export interface StudioSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  onOpenGuide?: () => void;
}

const BGM_TRACK_LIST: readonly BgmTrackId[] = [
  'sakura',
  'piano',
  'cafe',
  'dalat',
  'phuquoc',
  'tokyo',
];

export function StudioSettingsModal({
  isOpen,
  onClose,
  isDark = false,
  soundEnabled,
  onToggleSound,
  musicEnabled,
  onToggleMusic,
  onOpenGuide,
}: StudioSettingsModalProps) {
  const [bgmVol, setBgmVolState] = useState<number>(() => getBgmVolume());
  const [sfxVol, setSfxVolState] = useState<number>(() => getSfxVolume());
  const [hapticsOn, setHapticsOnState] = useState<boolean>(() => getHapticsEnabled());
  const [sfxTestFeedback, setSfxTestFeedback] = useState<string | null>(null);
  const [backupStatus, setBackupStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [bgmTrack, setBgmTrack] = useBgmTrack();
  const feedbackTimerRef = useRef<number | null>(null);
  const backupTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (backupTimerRef.current !== null) {
        window.clearTimeout(backupTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const syncAudioSettings = () => {
      setBgmVolState(getBgmVolume());
      setSfxVolState(getSfxVolume());
      setHapticsOnState(getHapticsEnabled());
    };

    syncAudioSettings();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(AUDIO_SETTINGS_CHANGE_EVENT, syncAudioSettings);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(AUDIO_SETTINGS_CHANGE_EVENT, syncAudioSettings);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleBgmVolChange = (pct: number) => {
    const next = Math.max(0, Math.min(1, pct / 100));
    setBgmVolState(next);
    setBgmVolume(next);
  };

  const handleSfxVolChange = (pct: number) => {
    const next = Math.max(0, Math.min(1, pct / 100));
    setSfxVolState(next);
    setSfxVolume(next);
  };

  const handleToggleHaptics = () => {
    const next = !hapticsOn;
    setHapticsOnState(next);
    setHapticsEnabled(next);
    if (next) {
      triggerHaptic('medium');
    }
  };

  const handleTestSfx = () => {
    if (!soundEnabled) {
      setSfxTestFeedback('Hãy bật âm thanh trước nhé!');
    } else {
      soundManager.playCorrect();
      triggerHaptic('light');
      setSfxTestFeedback('Đã phát chuông thử! ✨');
    }
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setSfxTestFeedback(null);
      feedbackTimerRef.current = null;
    }, 1400);
  };

  const showBackupToast = (ok: boolean, text: string) => {
    setBackupStatus({ ok, text });
    if (backupTimerRef.current !== null) {
      window.clearTimeout(backupTimerRef.current);
    }
    backupTimerRef.current = window.setTimeout(() => {
      setBackupStatus(null);
      backupTimerRef.current = null;
    }, 3600);
  };

  const handleExportBackup = () => {
    const res = downloadCoupleBackupFile();
    triggerHaptic('light');
    showBackupToast(true, `Đã tải file sao lưu (${res.keyCount} mục dữ liệu)! ✨`);
  };

  const handleCopyBackup = async () => {
    const res = await copyCoupleBackupToClipboard();
    triggerHaptic('light');
    if (res.ok) {
      soundManager.playCorrect();
      showBackupToast(
        true,
        `Đã copy mã sao lưu (${res.keyCount} mục) — dán vào Notes/Zalo ngay! ✨`
      );
    } else {
      showBackupToast(false, 'Trình duyệt chặn Clipboard — hãy dùng nút Tải File Sao Lưu nhé!');
    }
  };

  const handleRestoreFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const res = importCoupleBackupJson(text);
      if (res.ok) {
        soundManager.playCorrect();
        triggerHaptic('success');
        showBackupToast(true, `Đã khôi phục ${res.restoredKeys} mục dữ liệu thành công! ✨`);
      } else {
        showBackupToast(false, res.error ?? 'File sao lưu không hợp lệ.');
      }
    } catch {
      showBackupToast(false, 'Không thể đọc file sao lưu này.');
    }
  };

  const modalShellClass = isDark
    ? 'bg-slate-900 border-violet-400/40 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const sectionCardClass = isDark
    ? 'bg-slate-800/90 border-white/12 text-slate-100'
    : 'bg-rose-50/75 border-rose-200/80 text-[#2D1B2E]';
  const subRowClass = isDark
    ? 'bg-slate-900/75 border-white/10'
    : 'bg-white border-rose-100';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';

  const bgmPct = Math.round(bgmVol * 100);
  const sfxPct = Math.round(sfxVol * 100);

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Studio Cài Đặt và Bộ Trộn Âm Thanh"
      data-studio-settings-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[92dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
      >
        {/* Header */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/12 bg-gradient-to-r from-violet-500/20 via-fuchsia-500/15 to-rose-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-rose-50 via-amber-50 to-violet-50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                Studio Cài Đặt &amp; Âm Thanh
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Tinh chỉnh nhạc nền, hiệu ứng, rung và hiệu năng 60fps theo gu hai đứa
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ cài đặt"
            className={`p-1.5 rounded-xl border transition cursor-pointer shrink-0 ${
              isDark
                ? 'bg-slate-800 border-white/15 text-slate-200 hover:bg-slate-700'
                : 'bg-white border-rose-200 text-slate-600 hover:bg-rose-50'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: 2-column Studio Control Center */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 [@media(max-height:500px)]:gap-2">
            {/* Left Column: Audio Mixer & Haptics */}
            <section className={`rounded-2xl border p-3 space-y-2.5 ${sectionCardClass}`}>
              <h3 className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                <span aria-hidden="true">🔊</span>
                <span>Studio Âm Thanh &amp; Rung</span>
              </h3>

              {/* BGM Toggle + Volume + 6-Track Picker */}
              <div className={`rounded-xl border p-2.5 space-y-2 ${subRowClass}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">🎵 Nhạc nền Lo-Fi</div>
                    <div className={`text-[10px] font-semibold ${mutedTextClass}`}>
                      Âm lượng độc lập: <strong className="tabular-nums">{bgmPct}%</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleMusic}
                    aria-pressed={musicEnabled}
                    aria-label={musicEnabled ? 'Tắt nhạc nền Lo-Fi' : 'Bật nhạc nền Lo-Fi'}
                    data-studio-bgm-toggle={musicEnabled ? 'on' : 'off'}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer shrink-0 ${
                      musicEnabled && soundEnabled
                        ? 'bg-rose-600 border-rose-500 text-white'
                        : isDark
                          ? 'bg-slate-800 border-white/15 text-slate-200 hover:bg-slate-700'
                          : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                    }`}
                  >
                    {musicEnabled ? 'Đang bật' : 'Đang tắt'}
                  </button>
                </div>

                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={bgmPct}
                  onChange={(e) => handleBgmVolChange(Number(e.target.value))}
                  aria-label="Âm lượng nhạc nền Lo-Fi"
                  aria-valuetext={`${bgmPct}%`}
                  data-studio-bgm-slider="true"
                  className="w-full h-2 rounded-lg accent-rose-500 cursor-pointer"
                />

                <div
                  role="group"
                  aria-label="Chọn 6 bản nhạc nền Lo-Fi"
                  className="flex flex-wrap gap-1.5 pt-0.5"
                >
                  {BGM_TRACK_LIST.map((trackId) => {
                    const meta = BGM_TRACK_META[trackId];
                    const active = bgmTrack === trackId;
                    return (
                      <button
                        key={trackId}
                        type="button"
                        onClick={() => setBgmTrack(trackId)}
                        aria-pressed={active}
                        aria-label={`Chọn nhạc nền ${meta.label}: ${meta.description}`}
                        data-studio-track-btn={trackId}
                        className={`inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border whitespace-nowrap transition cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white border-transparent shadow-xs'
                            : isDark
                              ? 'bg-slate-800/90 border-white/12 text-slate-200 hover:bg-slate-700'
                              : 'bg-rose-50/80 border-rose-200/80 text-[#2D1B2E] hover:bg-rose-100'
                        }`}
                      >
                        <span aria-hidden="true" className="leading-none">
                          {meta.emoji}
                        </span>
                        <span>{meta.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SFX Toggle + Volume + Test Button */}
              <div className={`rounded-xl border p-2.5 space-y-2 ${subRowClass}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">🔔 Hiệu ứng âm thanh</div>
                    <div className={`text-[10px] font-semibold ${mutedTextClass}`}>
                      Âm lượng SFX: <strong className="tabular-nums">{sfxPct}%</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleSound}
                    aria-pressed={soundEnabled}
                    aria-label={soundEnabled ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
                    data-studio-sfx-toggle={soundEnabled ? 'on' : 'off'}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer shrink-0 ${
                      soundEnabled
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : isDark
                          ? 'bg-slate-800 border-white/15 text-slate-300 hover:bg-slate-700'
                          : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {soundEnabled ? (
                      <Volume2 className="w-3 h-3 shrink-0" />
                    ) : (
                      <VolumeX className="w-3 h-3 shrink-0" />
                    )}
                    <span>{soundEnabled ? 'Đang bật' : 'Đã tắt'}</span>
                  </button>
                </div>

                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={sfxPct}
                  onChange={(e) => handleSfxVolChange(Number(e.target.value))}
                  aria-label="Âm lượng hiệu ứng âm thanh"
                  aria-valuetext={`${sfxPct}%`}
                  data-studio-sfx-slider="true"
                  className="w-full h-2 rounded-lg accent-emerald-500 cursor-pointer"
                />

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleTestSfx}
                    aria-label="Phát chuông thử hiệu ứng âm thanh"
                    data-studio-test-sfx="true"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition active:scale-95 cursor-pointer ${
                      isDark
                        ? 'bg-amber-500/20 border-amber-300/45 text-amber-200 hover:bg-amber-500/30'
                        : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    <span aria-hidden="true">🔔</span>
                    <span>Thử âm thanh</span>
                  </button>
                  {sfxTestFeedback && (
                    <span
                      role="status"
                      className={`text-[10.5px] font-bold truncate ${
                        isDark ? 'text-rose-300' : 'text-rose-600'
                      }`}
                    >
                      {sfxTestFeedback}
                    </span>
                  )}
                </div>
              </div>

              {/* Haptics Toggle */}
              <div className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${subRowClass}`}>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">📳 Rung cảm ứng (Haptics)</div>
                  <div className={`text-[10px] font-semibold ${mutedTextClass}`}>
                    Rung nhẹ khi chạm nút, ghi bàn và ăn mừng
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleToggleHaptics}
                  aria-pressed={hapticsOn}
                  aria-label={hapticsOn ? 'Tắt rung cảm ứng Haptics' : 'Bật rung cảm ứng Haptics'}
                  data-studio-haptics-toggle={hapticsOn ? 'on' : 'off'}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer shrink-0 ${
                    hapticsOn
                      ? 'bg-violet-600 border-violet-500 text-white'
                      : isDark
                        ? 'bg-slate-800 border-white/15 text-slate-300 hover:bg-slate-700'
                        : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {hapticsOn ? 'Bật' : 'Tắt'}
                </button>
              </div>
            </section>

            {/* Right Column: Performance & Gameplay Experience */}
            <section className={`rounded-2xl border p-3 space-y-2.5 ${sectionCardClass}`}>
              <h3 className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                <span aria-hidden="true">⚡</span>
                <span>Hiệu Năng &amp; Trải Nghiệm Chơi</span>
              </h3>

              <div className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${subRowClass}`}>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">Đồ họa 3D &amp; 60fps</div>
                  <div className={`text-[10px] font-semibold ${mutedTextClass}`}>
                    Tự động tối ưu mượt mà cho điện thoại &amp; PC
                  </div>
                </div>
                <div className="shrink-0">
                  <GraphicsQualityToggle />
                </div>
              </div>

              <div className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${subRowClass}`}>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">Độ khó Bot AI</div>
                  <div className={`text-[10px] font-semibold ${mutedTextClass}`}>
                    Chọn độ thông minh khi chơi cùng Bot
                  </div>
                </div>
                <div className="shrink-0">
                  <BotDifficultyToggle />
                </div>
              </div>

              <div className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${subRowClass}`}>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">Tốc độ ván đấu</div>
                  <div className={`text-[10px] font-semibold ${mutedTextClass}`}>
                    Điều chỉnh nhịp đánh của Bot và hiệu ứng bàn
                  </div>
                </div>
                <div className="shrink-0">
                  <GamePaceToggle />
                </div>
              </div>

              <div className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${subRowClass}`}>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">Bộ đo FPS hiệu năng</div>
                  <div className={`text-[10px] font-semibold ${mutedTextClass}`}>
                    Hiện khung hình thực tế &amp; WebGL ở góc dưới
                  </div>
                </div>
                <div className="shrink-0">
                  <FpsToggleButton />
                </div>
              </div>

              <div className={`rounded-xl border p-2.5 space-y-2 ${subRowClass}`}>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">
                    💾 Sao Lưu &amp; Chuyển Dữ Liệu (2 Máy iPhone)
                  </div>
                  <div className={`text-[10px] font-semibold ${mutedTextClass}`}>
                    Xuất hồ sơ, 100 huy hiệu, thú cưng &amp; thư tình ra file .json
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    aria-label="Tải file sao lưu dữ liệu cặp đôi dạng JSON"
                    data-studio-backup-export="true"
                    className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl text-[10.5px] font-extrabold border transition active:scale-95 cursor-pointer ${
                      isDark
                        ? 'bg-sky-500/20 border-sky-300/45 text-sky-100 hover:bg-sky-500/30'
                        : 'bg-sky-50 border-sky-200 text-sky-900 hover:bg-sky-100'
                    }`}
                  >
                    <span aria-hidden="true">📤</span>
                    <span className="truncate">Tải File Sao Lưu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Khôi phục dữ liệu cặp đôi từ file JSON"
                    data-studio-backup-import="true"
                    className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl text-[10.5px] font-extrabold border transition active:scale-95 cursor-pointer ${
                      isDark
                        ? 'bg-emerald-500/20 border-emerald-300/45 text-emerald-100 hover:bg-emerald-500/30'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                    }`}
                  >
                    <span aria-hidden="true">📥</span>
                    <span className="truncate">Khôi Phục (.json)</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyBackup();
                  }}
                  aria-label="Sao chép mã sao lưu JSON vào bộ nhớ tạm"
                  data-studio-backup-copy="true"
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[10.5px] font-extrabold border transition active:scale-95 cursor-pointer ${
                    isDark
                      ? 'bg-violet-500/20 border-violet-300/45 text-violet-100 hover:bg-violet-500/30'
                      : 'bg-violet-50 border-violet-200 text-violet-900 hover:bg-violet-100'
                  }`}
                >
                  <span aria-hidden="true">📋</span>
                  <span>Copy Mã Sao Lưu (Dán Notes / Zalo)</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => {
                    void handleRestoreFile(e);
                  }}
                  aria-label="Chọn file sao lưu JSON để khôi phục"
                  data-studio-backup-file-input="true"
                  className="hidden"
                />
                {backupStatus && (
                  <div
                    role="status"
                    data-studio-backup-status={backupStatus.ok ? 'ok' : 'error'}
                    className={`rounded-lg px-2 py-1 text-[10.5px] font-bold ${
                      backupStatus.ok
                        ? isDark
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'bg-emerald-50 text-emerald-800'
                        : isDark
                          ? 'bg-rose-500/20 text-rose-200'
                          : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {backupStatus.text}
                  </div>
                )}
              </div>

              {onOpenGuide && (
                <button
                  type="button"
                  aria-label="Mở Cẩm Nang 100 Trò Chơi và Phím Tắt Pro"
                  data-studio-open-guide="true"
                  onClick={() => {
                    triggerHaptic('light');
                    onClose();
                    onOpenGuide();
                  }}
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border transition active:scale-[0.98] cursor-pointer ${
                    isDark
                      ? 'bg-violet-500/20 border-violet-300/45 text-violet-100 hover:bg-violet-500/30'
                      : 'bg-violet-50 border-violet-200 text-violet-900 hover:bg-violet-100'
                  }`}
                >
                  <span aria-hidden="true">❓</span>
                  <span>Xem Phím Tắt &amp; Mẹo Chơi Pro</span>
                </button>
              )}

              <div
                className={`rounded-xl border px-2.5 py-2 text-[10.5px] font-semibold ${
                  isDark
                    ? 'bg-emerald-500/12 border-emerald-400/25 text-emerald-200'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                ✨ Mọi thiết lập được tự động lưu trên thiết bị này và áp dụng ngay lập tức!
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
