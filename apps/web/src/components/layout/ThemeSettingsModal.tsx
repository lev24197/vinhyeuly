import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Palette,
  Type,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  getHapticsEnabled,
  getSfxVolume,
  setHapticsEnabled,
  setSfxVolume,
  soundManager,
} from '../../utils/sound';
import {
  copyStudyBackupToClipboard,
  downloadStudyBackupFile,
  importStudyBackupJson,
  type StudyBackupImportMode,
} from '../../utils/studyBackup';
import {
  applyThemeToDocument,
  loadHanziFontStyle,
  loadThemeId,
  loadToneColorsEnabled,
  saveHanziFontStyle,
  saveThemeId,
  saveToneColorsEnabled,
  STUDIO_THEMES,
  type HanziFontStyle,
  type StudioThemeId,
} from '../../utils/themes';
import { PwaInstallButton } from './PwaInstallHint';

export interface ThemeSettingsModalProps {
  open: boolean;
  onClose: () => void;
  onToneColorsChanged?: (enabled: boolean) => void;
}

export function ThemeSettingsModal({
  open,
  onClose,
  onToneColorsChanged,
}: ThemeSettingsModalProps) {
  const [themeId, setThemeId] = useState<StudioThemeId>(() => loadThemeId());
  const [hanziFont, setHanziFont] = useState<HanziFontStyle>(() => loadHanziFontStyle());
  const [toneColors, setToneColors] = useState<boolean>(() => loadToneColorsEnabled());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => soundManager.isEnabled());
  const [sfxVol, setSfxVol] = useState<number>(() => Math.round(getSfxVolume() * 100));
  const [haptics, setHaptics] = useState<boolean>(() => getHapticsEnabled());

  const [importMode, setImportMode] = useState<StudyBackupImportMode>('merge');
  const [pasteJson, setPasteJson] = useState('');
  const [backupNotice, setBackupNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setThemeId(loadThemeId());
    setHanziFont(loadHanziFontStyle());
    setToneColors(loadToneColorsEnabled());
    setSoundEnabled(soundManager.isEnabled());
    setSfxVol(Math.round(getSfxVolume() * 100));
    setHaptics(getHapticsEnabled());
    setBackupNotice(null);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSelectTheme = (id: StudioThemeId) => {
    setThemeId(id);
    applyThemeToDocument(id);
    saveThemeId(id);
  };

  const handleSelectFont = (font: HanziFontStyle) => {
    setHanziFont(font);
    saveHanziFontStyle(font);
  };

  const handleToggleToneColors = () => {
    const next = !toneColors;
    setToneColors(next);
    saveToneColorsEnabled(next);
    onToneColorsChanged?.(next);
  };

  const handleDownloadBackup = () => {
    const res = downloadStudyBackupFile();
    setBackupNotice({
      ok: true,
      text: `Đã tải xuống ${res.filename} (${res.keyCount} mục cài đặt & tiến độ kỹ năng).`,
    });
  };

  const handleCopyBackup = async () => {
    const res = await copyStudyBackupToClipboard();
    if (res.ok) {
      setBackupNotice({
        ok: true,
        text: `Đã sao chép chuỗi JSON sao lưu (${res.keyCount} mục) vào bộ nhớ tạm!`,
      });
    } else {
      setPasteJson(res.json);
      setBackupNotice({
        ok: false,
        text: 'Không tự sao chép được — chuỗi JSON đã hiện sẵn ở ô bên dưới để bạn tự copy.',
      });
    }
  };

  const applyImportRaw = (raw: string) => {
    const res = importStudyBackupJson(raw, importMode);
    if (res.ok) {
      setThemeId(loadThemeId());
      setHanziFont(loadHanziFontStyle());
      const restoredTone = loadToneColorsEnabled();
      setToneColors(restoredTone);
      onToneColorsChanged?.(restoredTone);
      setSoundEnabled(soundManager.isEnabled());
      setSfxVol(Math.round(getSfxVolume() * 100));
      setHaptics(getHapticsEnabled());
      setPasteJson('');
      setBackupNotice({
        ok: true,
        text:
          res.mode === 'merge'
            ? `Khôi phục Gộp thành công (${res.restoredKeys} mục, đã gộp ${res.mergedKeys} mục tiến độ)!`
            : `Khôi phục Ghi đè thành công (${res.restoredKeys} mục)!`,
      });
      soundManager.playCorrect();
    } else {
      setBackupNotice({
        ok: false,
        text: res.error ?? 'File sao lưu không hợp lệ.',
      });
      soundManager.playWrong();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applyImportRaw(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cài đặt Giao diện, Âm thanh và Sao lưu"
        className="studio-card-raised w-full sm:max-w-xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 space-y-5 animate-pop-in"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 pb-2.5 border-b"
          style={{ borderColor: 'var(--theme-border)' }}
        >
          <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
            <Palette className="w-5 h-5" style={{ color: 'var(--theme-accent)' }} />
            Giao Diện, Chữ Hán &amp; Sao Lưu
          </h2>
          <div className="flex items-center gap-2">
            <PwaInstallButton />
            <button
              type="button"
              onClick={onClose}
              className="studio-press p-2 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface-subtle)',
                borderColor: 'var(--theme-border)',
              }}
              aria-label="Đóng bảng cài đặt"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3 WCAG AAA Themes */}
        <section className="space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--theme-muted-ink)' }}>
            Chủ đề Studio (Chuẩn tương phản WCAG AAA · Zero-Blur 60fps)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {STUDIO_THEMES.map((t) => {
              const selected = themeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTheme(t.id)}
                  className="studio-press rounded-2xl p-3 text-left border-2 cursor-pointer space-y-2"
                  style={{
                    backgroundColor: t.bg,
                    borderColor: selected ? t.accent : t.border,
                    color: t.ink,
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold">{t.name}</span>
                    {selected && (
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: t.accent, color: t.accentInk }}
                      >
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    <span className="w-4 h-4 rounded-full border" style={{ backgroundColor: t.surface, borderColor: t.border }} />
                    <span className="w-4 h-4 rounded-full" style={{ backgroundColor: t.accent }} />
                    <span className="w-4 h-4 rounded-full" style={{ backgroundColor: t.ink }} />
                  </div>
                  <p className="text-[11px] leading-snug" style={{ color: t.mutedInk }}>
                    {t.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Hanzi Typography & Tone Color Toggle */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="studio-card-subtle rounded-2xl p-3.5 space-y-2.5">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Type className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
              Kiểu chữ Hán hiển thị
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSelectFont('kaiti')}
                className="studio-press rounded-xl p-2 border text-center cursor-pointer"
                style={{
                  backgroundColor: hanziFont === 'kaiti' ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
                  borderColor: hanziFont === 'kaiti' ? 'var(--theme-accent)' : 'var(--theme-border)',
                }}
              >
                <div className="font-hanzi-kaiti text-lg font-bold">永好</div>
                <div className="text-[11px] font-semibold mt-0.5">Chữ Khải</div>
              </button>
              <button
                type="button"
                onClick={() => handleSelectFont('sans')}
                className="studio-press rounded-xl p-2 border text-center cursor-pointer"
                style={{
                  backgroundColor: hanziFont === 'sans' ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
                  borderColor: hanziFont === 'sans' ? 'var(--theme-accent)' : 'var(--theme-border)',
                }}
              >
                <div className="font-hanzi-sans text-lg font-bold">永好</div>
                <div className="text-[11px] font-semibold mt-0.5">Chữ In</div>
              </button>
            </div>
          </div>

          <div className="studio-card-subtle rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold">Màu 4 thanh điệu</span>
              <button
                type="button"
                onClick={handleToggleToneColors}
                style={{
                  backgroundColor: toneColors ? 'var(--theme-accent)' : 'var(--theme-surface)',
                  color: toneColors ? 'var(--theme-accent-ink)' : 'var(--theme-muted-ink)',
                  borderColor: toneColors ? 'var(--theme-accent)' : 'var(--theme-border)',
                }}
                className="studio-press px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer"
              >
                {toneColors ? 'Đang Bật' : 'Đang Tắt'}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs font-bold pt-1">
              <span className="tone-color-1">1: mā</span>
              <span className="tone-color-2">2: má</span>
              <span className="tone-color-3">3: mǎ</span>
              <span className="tone-color-4">4: mà</span>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--theme-muted-ink)' }}>
              Tắt màu khi muốn tự kiểm tra đọc thanh điệu không cần gợi ý màu sắc.
            </p>
          </div>
        </section>

        {/* Audio SFX & Haptics */}
        <section className="studio-card-subtle rounded-2xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold flex items-center gap-1.5">
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
              ) : (
                <VolumeX className="w-4 h-4" style={{ color: 'var(--theme-muted-ink)' }} />
              )}
              Hiệu ứng âm thanh &amp; Rung phản hồi
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  soundManager.setEnabled(next);
                  setSoundEnabled(next);
                  if (next) soundManager.playStrokeSnap();
                }}
                className="studio-press px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                style={{
                  backgroundColor: soundEnabled ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
                  borderColor: soundEnabled ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: soundEnabled ? 'var(--theme-accent)' : 'var(--theme-ink)',
                }}
              >
                SFX: {soundEnabled ? 'Bật' : 'Tắt'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !haptics;
                  setHapticsEnabled(next);
                  setHaptics(next);
                }}
                className="studio-press px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                style={{
                  backgroundColor: haptics ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
                  borderColor: haptics ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: haptics ? 'var(--theme-accent)' : 'var(--theme-ink)',
                }}
              >
                Rung: {haptics ? 'Bật' : 'Tắt'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="hzs-sfx-volume" className="tabular-nums text-xs font-semibold shrink-0">
              Âm lượng: {sfxVol}%
            </label>
            <input
              id="hzs-sfx-volume"
              type="range"
              min={0}
              max={100}
              value={sfxVol}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSfxVol(v);
                setSfxVolume(v / 100);
              }}
              className="flex-1 accent-current"
              style={{ color: 'var(--theme-accent)' }}
            />
          </div>
        </section>

        {/* 1-Click JSON Backup & Restore */}
        <section className="studio-card-subtle rounded-2xl p-3.5 space-y-3">
          <div>
            <div className="text-xs font-bold">Sao lưu &amp; Khôi phục tiến độ (JSON)</div>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--theme-muted-ink)' }}>
              Bao gồm tiến độ 5 kỹ năng, Lộ trình 30 ngày, phân tích &amp; cài đặt — lưu cục bộ hoặc chuyển sang thiết bị khác.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-ink)',
              }}
              className="studio-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Tải file .json
            </button>
            <button
              type="button"
              onClick={() => void handleCopyBackup()}
              className="studio-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <Copy className="w-3.5 h-3.5" />
              Sao chép JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="studio-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
              }}
            >
              <Upload className="w-3.5 h-3.5" />
              Nhập từ file .json
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Merge vs Replace Mode */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold" style={{ color: 'var(--theme-muted-ink)' }}>
              Chế độ nhập:
            </span>
            {(
              [
                { id: 'merge' as const, label: 'Gộp thông minh (giữ điểm cao nhất)' },
                { id: 'replace' as const, label: 'Ghi đè toàn bộ' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setImportMode(m.id)}
                className="studio-press px-2.5 py-1 rounded-lg font-semibold border cursor-pointer"
                style={{
                  backgroundColor: importMode === m.id ? 'var(--theme-accent-soft)' : 'var(--theme-surface)',
                  borderColor: importMode === m.id ? 'var(--theme-accent)' : 'var(--theme-border)',
                  color: importMode === m.id ? 'var(--theme-accent)' : 'var(--theme-ink)',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <textarea
              rows={2}
              value={pasteJson}
              onChange={(e) => setPasteJson(e.target.value)}
              placeholder="Hoặc dán trực tiếp chuỗi JSON sao lưu vào đây..."
              className="flex-1 rounded-xl p-2 text-xs font-mono border"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-ink)',
              }}
            />
            <button
              type="button"
              disabled={!pasteJson.trim()}
              onClick={() => applyImportRaw(pasteJson)}
              className="studio-press px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: 'var(--theme-surface)',
                borderColor: 'var(--theme-accent)',
                color: 'var(--theme-accent)',
              }}
            >
              Khôi phục
            </button>
          </div>

          {backupNotice && (
            <div
              className="rounded-xl px-3 py-2 text-xs font-semibold border"
              style={{
                backgroundColor: backupNotice.ok
                  ? 'var(--theme-success-soft)'
                  : 'var(--theme-danger-soft)',
                borderColor: backupNotice.ok ? 'var(--theme-success)' : 'var(--theme-danger)',
                color: backupNotice.ok ? 'var(--theme-success)' : 'var(--theme-danger)',
              }}
            >
              {backupNotice.text}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
