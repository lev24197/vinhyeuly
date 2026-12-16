import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Sparkles, X } from 'lucide-react';
import {
  PASSPORT_STYLES,
  collectCouplePassportData,
  downloadCouplePassportPng,
  renderCouplePassportPngDataUrl,
  type PassportThemeStyle,
} from '../utils/couplePassportPng';
import { soundManager, triggerHaptic } from '../utils/sound';

export interface CouplePassportModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  avatarId: string;
  isDark?: boolean;
}

export function CouplePassportModal({
  isOpen,
  onClose,
  playerName,
  avatarId,
  isDark = false,
}: CouplePassportModalProps) {
  const [style, setStyle] = useState<PassportThemeStyle>('peach');
  const [downloadToast, setDownloadToast] = useState<string | null>(null);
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

  const passportData = useMemo(() => {
    if (!isOpen) return null;
    return collectCouplePassportData({ playerName, avatarId, style });
  }, [isOpen, playerName, avatarId, style]);

  const previewUrl = useMemo(() => {
    if (!passportData) return '';
    return renderCouplePassportPngDataUrl(passportData);
  }, [passportData]);

  if (!isOpen || !passportData) return null;

  const handleDownload = () => {
    const res = downloadCouplePassportPng(passportData);
    if (res.ok) {
      soundManager.playWin();
      triggerHaptic('success');
      setDownloadToast(`✨ Đã tải ảnh Hộ Chiếu PNG (1080×600): ${res.filename}`);
    } else {
      setDownloadToast('Không thể xuất ảnh PNG trên trình duyệt này.');
    }
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setDownloadToast(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  const modalShellClass = isDark
    ? 'bg-slate-900 border-amber-300/40 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Hộ Chiếu Tình Yêu Của Hai Đứa"
      data-passport-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[92dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
      >
        {/* Header */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/12 bg-gradient-to-r from-rose-500/20 via-amber-500/15 to-violet-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-rose-50 via-amber-50 to-pink-50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                🎫 Hộ Chiếu Tình Yêu · Thẻ Kỷ Niệm 1080×600
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Lưu giữ trọn vẹn dấu ấn tình yêu, huy hiệu, thú cưng &amp; Top 3 game của hai đứa
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộ chiếu tình yêu"
            className={`p-1.5 rounded-xl border transition cursor-pointer shrink-0 ${
              isDark
                ? 'bg-slate-800 border-white/15 text-slate-200 hover:bg-slate-700'
                : 'bg-white border-rose-200 text-slate-600 hover:bg-rose-50'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 space-y-3 [@media(max-height:500px)]:space-y-2">
          {/* Theme Style Selector + Download CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`text-[11px] font-extrabold ${mutedTextClass}`}>Mẫu bìa:</span>
              {PASSPORT_STYLES.map((opt) => {
                const active = style === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStyle(opt.id)}
                    aria-pressed={active}
                    aria-label={`Chọn mẫu bìa Hộ Chiếu ${opt.label}`}
                    data-passport-style={opt.id}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white border-transparent shadow-xs'
                        : isDark
                          ? 'bg-slate-800 border-white/12 text-slate-200 hover:bg-slate-700'
                          : 'bg-white border-rose-200 text-slate-700 hover:bg-rose-50'
                    }`}
                  >
                    <span aria-hidden="true">{opt.emoji}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleDownload}
              aria-label="Tải ảnh Hộ Chiếu Tình Yêu PNG độ phân giải 1080x600"
              data-passport-download="true"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-rose-600 via-pink-600 to-amber-500 text-white text-xs font-black shadow-sm hover:brightness-105 active:scale-95 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Tải Ảnh Hộ Chiếu PNG (1080×600)</span>
            </button>
          </div>

          {downloadToast && (
            <div
              role="status"
              data-passport-toast="true"
              className={`rounded-xl px-3 py-1.5 text-xs font-extrabold anim-tile-pop ${
                isDark
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              {downloadToast}
            </div>
          )}

          {/* Crisp Live 1080x600 Preview */}
          <div
            className={`rounded-2xl border-2 overflow-hidden shadow-md ${
              isDark ? 'border-amber-300/35 bg-slate-950' : 'border-rose-200 bg-rose-50/60'
            }`}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Xem trước Hộ Chiếu Tình Yêu 1080x600"
                data-passport-preview-img="true"
                className="block w-full h-auto"
              />
            ) : (
              <div className="py-12 text-center text-xs font-bold opacity-75">
                Đang tạo bản xem trước Hộ Chiếu...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
