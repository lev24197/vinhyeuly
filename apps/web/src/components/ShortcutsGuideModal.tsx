import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

export interface ShortcutsGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
}

interface MobileTipItem {
  emoji: string;
  title: string;
  body: string;
}

interface ShortcutRow {
  keys: readonly string[];
  description: string;
}

const MOBILE_PRO_TIPS: readonly MobileTipItem[] = [
  {
    emoji: '📱',
    title: 'Quét Mã QR vào phòng trong 1 giây',
    body: 'Mở Camera iPhone quét Mã QR ngay trong Sảnh Phòng để ghép đôi chơi Online cực nhanh.',
  },
  {
    emoji: '⚡',
    title: 'Chế độ Auto·Mượt 60fps & Bộ đo FPS',
    body: 'Mặc định chạy mượt 60fps, mát máy không làm nóng pin; bật nút FPS trong Cài Đặt để xem tốc độ thực.',
  },
  {
    emoji: '🎛️',
    title: 'Tùy biến bố cục từng game (Sửa UI)',
    body: 'Kéo thanh mép trái (Sửa UI) để kéo thả & kéo giãn nút bấm vừa khít tay cầm của hai đứa.',
  },
  {
    emoji: '💾',
    title: 'Sao Lưu .json chuyển dữ liệu 2 máy',
    body: 'Dùng Sao Lưu .json trong Cài Đặt để chuyển trọn Thú Cưng, XP, Thư Tình & 75 Huy Hiệu sang máy khác.',
  },
] as const;

const KEYBOARD_SHORTCUTS: readonly ShortcutRow[] = [
  {
    keys: ['Ctrl', 'E'],
    description: 'Mở/Đóng Chế Độ Sửa Giao Diện (HUD Studio)',
  },
  {
    keys: ['?'],
    description: 'Mở/Đóng Bảng Mẹo & Phím Tắt này',
  },
  {
    keys: ['Esc'],
    description: 'Đóng hộp thoại đang mở',
  },
  {
    keys: ['WASD', '←↑↓→'],
    description: 'Điều khiển Rắn Neon, Xếp Gạch, Phá Gạch, Bóng Đá, 2048',
  },
  {
    keys: ['Space'],
    description: 'Vỗ Cánh Flappy, Rơi Nhanh Tetris, Sút Mạnh Bóng Đá, Bắn Bóng',
  },
  {
    keys: ['D F J K', '1–4'],
    description: 'Chơi Giai Điệu Đôi Ta, Tính Nhanh, Ghi Nhớ Sắc Màu, Đập Chuột (1–9)',
  },
  {
    keys: ['A', 'L'],
    description: 'Đọ Phản Xạ Tia Chớp 2 Người Trên Cùng 1 Máy!',
  },
] as const;

export function ShortcutsGuideModal({
  isOpen,
  onClose,
  isDark = false,
}: ShortcutsGuideModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const modalShellClass = isDark
    ? 'bg-slate-900 border-violet-400/40 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const sectionCardClass = isDark
    ? 'bg-slate-800/90 border-white/12 text-slate-100'
    : 'bg-rose-50/75 border-rose-200/80 text-[#2D1B2E]';
  const subRowClass = isDark
    ? 'bg-slate-900/80 border-white/10'
    : 'bg-white border-rose-100';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';
  const keycapClass = isDark
    ? 'bg-slate-800 border-violet-300/45 text-violet-100 shadow-[0_2px_0_rgba(15,23,42,0.9)]'
    : 'bg-rose-50 border-rose-300 text-rose-900 shadow-[0_2px_0_rgba(244,63,94,0.2)]';

  return (
    <div
      className="fixed inset-0 z-[76] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bảng Phím Tắt và Mẹo Chơi Pro"
      data-shortcuts-guide-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-3xl max-h-[90dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
      >
        {/* Header */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/12 bg-gradient-to-r from-violet-500/20 via-fuchsia-500/15 to-amber-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-rose-50 via-amber-50 to-violet-50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Keyboard className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                Bảng Phím Tắt &amp; Mẹo Chơi Pro
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Làm chủ 60 trò chơi Góc Game Hai Đứa 4.0 Gold trên iPhone &amp; Máy Tính
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng phím tắt"
            className={`p-1.5 rounded-xl border transition cursor-pointer shrink-0 ${
              isDark
                ? 'bg-slate-800 border-white/15 text-slate-200 hover:bg-slate-700'
                : 'bg-white border-rose-200 text-slate-600 hover:bg-rose-50'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Landscape-safe 2-column Pro Guide */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Left Column: iPhone & Online Pro Tips */}
            <section
              data-guide-section="mobile-tips"
              className={`rounded-2xl border p-3 space-y-2 ${sectionCardClass}`}
            >
              <h3 className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                <span aria-hidden="true">📱</span>
                <span>Mẹo Chơi Đỉnh Trên iPhone &amp; Online</span>
              </h3>

              <div className="space-y-1.5">
                {MOBILE_PRO_TIPS.map((tip) => (
                  <div
                    key={tip.title}
                    className={`rounded-xl border p-2.5 flex items-start gap-2 ${subRowClass}`}
                  >
                    <span
                      aria-hidden="true"
                      className="text-base leading-none mt-0.5 shrink-0"
                    >
                      {tip.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold leading-snug">
                        {tip.title}
                      </div>
                      <p className={`text-[11px] font-medium leading-snug mt-0.5 ${mutedTextClass}`}>
                        {tip.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Right Column: Desktop Keyboard Shortcuts */}
            <section
              data-guide-section="keyboard-shortcuts"
              className={`rounded-2xl border p-3 space-y-2 ${sectionCardClass}`}
            >
              <h3 className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                <span aria-hidden="true">⌨️</span>
                <span>Phím Tắt Nhanh Trên Máy Tính</span>
              </h3>

              <div className="space-y-1.5">
                {KEYBOARD_SHORTCUTS.map((row) => (
                  <div
                    key={row.keys.join('+')}
                    className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 ${subRowClass}`}
                  >
                    <div className="flex items-center gap-1 flex-wrap shrink-0">
                      {row.keys.map((keyLabel, idx) => (
                        <span key={keyLabel} className="inline-flex items-center gap-1">
                          {idx > 0 && row.keys[0] === 'Ctrl' && (
                            <span className={`text-[10px] font-black ${mutedTextClass}`}>+</span>
                          )}
                          {idx > 0 && row.keys[0] === 'A' && (
                            <span className={`text-[10px] font-bold ${mutedTextClass}`}>vs</span>
                          )}
                          {idx > 0 && row.keys[0] !== 'Ctrl' && row.keys[0] !== 'A' && (
                            <span className={`text-[10px] font-bold ${mutedTextClass}`}>/</span>
                          )}
                          <kbd
                            className={`px-1.5 py-0.5 rounded-md border font-mono text-[10.5px] font-black whitespace-nowrap ${keycapClass}`}
                          >
                            {keyLabel}
                          </kbd>
                        </span>
                      ))}
                    </div>
                    <span className={`text-[11px] font-semibold text-right leading-snug ${mutedTextClass}`}>
                      {row.description}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* Footer */}
        <div
          className={`shrink-0 px-4 py-2 border-t flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/10 bg-slate-950/60'
              : 'border-rose-100 bg-rose-50/60'
          }`}
        >
          <span className={`text-[10.5px] font-semibold truncate ${mutedTextClass}`}>
            ✨ Nhấn phím <strong className="font-mono">?</strong> bất kỳ lúc nào trên máy tính để mở nhanh bảng này!
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 hover:brightness-110 text-white text-xs font-black shrink-0 cursor-pointer transition active:scale-95"
          >
            Đã hiểu!
          </button>
        </div>
      </div>
    </div>
  );
}
