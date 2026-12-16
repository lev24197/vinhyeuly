import { useEffect, useState } from 'react';
import { BookOpen, X } from 'lucide-react';

export interface ShortcutsGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
}

type GuideTabId = 'shortcuts' | 'online' | 'studio';

interface GuideTabMeta {
  id: GuideTabId;
  emoji: string;
  label: string;
  shortLabel: string;
}

interface GuideTipCard {
  emoji: string;
  title: string;
  body: string;
  badge?: string;
}

interface ShortcutRow {
  keys: readonly string[];
  separator?: '+' | '/' | 'vs';
  description: string;
}

const GUIDE_TABS: readonly GuideTabMeta[] = [
  {
    id: 'shortcuts',
    emoji: '⌨️',
    label: 'Phím Tắt Pro',
    shortLabel: 'Phím Tắt',
  },
  {
    id: 'online',
    emoji: '💑',
    label: '2 Người Online',
    shortLabel: 'Chơi Online',
  },
  {
    id: 'studio',
    emoji: '⚡',
    label: 'Giao Diện & 60fps iPhone',
    shortLabel: 'HUD & 60fps',
  },
] as const;

const CATALOG_PILLARS: readonly { emoji: string; label: string }[] = [
  { emoji: '♠️', label: 'Game Bài' },
  { emoji: '♟️', label: 'Cờ & Trí Tuệ' },
  { emoji: '🏮', label: 'Dân Gian' },
  { emoji: '🚀', label: 'Arcade 60fps' },
  { emoji: '💕', label: 'Cặp Đôi' },
] as const;

const KEYBOARD_SHORTCUTS: readonly ShortcutRow[] = [
  {
    keys: ['?'],
    description: 'Mở / Đóng Cẩm Nang 100 Trò Chơi & Phím Tắt Pro này',
  },
  {
    keys: ['/'],
    description: 'Mở nhanh thanh tìm kiếm trong kho 100 trò chơi ngay tại Sảnh',
  },
  {
    keys: ['H'],
    description: 'Xem gợi ý nhanh trong game chữ / đố vui hoặc về Sảnh khi rảnh',
  },
  {
    keys: ['Space'],
    description: 'Vỗ cánh Flappy, Rơi nhanh Tetris, Sút bóng, Bắn đạn, Thả đèn trời',
  },
  {
    keys: ['1–6', 'D F J K'],
    separator: '/',
    description: 'Chọn nhanh đáp án, ô Bầu Cua, lá bài, Giai Điệu & Đập Chuột',
  },
  {
    keys: ['←↑↓→', 'WASD'],
    separator: '/',
    description: 'Điều khiển Rắn Neon, Qua Đường, Nhảy Lên Trời, 2048, Xếp Gạch',
  },
  {
    keys: ['Esc'],
    description: 'Đóng hộp thoại đang mở hoặc thoát chế độ xem nhanh',
  },
  {
    keys: ['Ctrl', 'E'],
    separator: '+',
    description: 'Bật / Tắt Chế Độ Sửa Giao Diện (HUD Studio kéo thả)',
  },
  {
    keys: ['A', 'L'],
    separator: 'vs',
    description: 'Đấu Phản Xạ Tia Chớp & Mini Soccer 2 người trên cùng 1 máy',
  },
] as const;

const ONLINE_PRO_TIPS: readonly GuideTipCard[] = [
  {
    emoji: '🔢',
    title: 'Mã Phòng 3 Chữ Số Siêu Nhanh',
    badge: '3 Số',
    body: 'Chủ phòng tạo bàn nhận ngay mã 3 số cực dễ đọc — nửa kia nhập đúng 3 số là ghép đôi P2P/Online ngay lập tức.',
  },
  {
    emoji: '📱',
    title: 'Quét Mã QR & Link Vào Thẳng Phòng',
    badge: '1 Giây',
    body: 'Mở Camera iPhone quét Mã QR ngay trên Sảnh Phòng hoặc bấm link ?room=XXX gửi qua Zalo/Messenger để tự động điền mã.',
  },
  {
    emoji: '💌',
    title: 'Copy Lời Mời 1 Chạm Cực Tiện',
    badge: 'Zalo · Mess',
    body: 'Nhấn nút Sao Chép Lời Mời trong Sảnh Phòng để gửi trọn tên trò chơi, mã phòng và đường dẫn mời bạn thương vào chơi.',
  },
  {
    emoji: '🎮',
    title: 'Đổi Liền Mạch 100 Trò Trong Phòng',
    badge: '100 Trò',
    body: 'Chơi xong không cần thoát tạo phòng mới — Chủ phòng chọn Đổi Trò ngay trong sảnh để chuyển giữa cả 100 game & Cúp BO3/BO5.',
  },
] as const;

const STUDIO_PERF_TIPS: readonly GuideTipCard[] = [
  {
    emoji: '⚡',
    title: 'Chế Độ Auto·Mượt 60fps Chuẩn iPhone',
    badge: '60fps',
    body: 'Mặc định tắt hiệu ứng mờ nền nặng GPU giúp iPhone mát máy, giữ 60fps ổn định; bật bộ đo FPS trong Cài Đặt để theo dõi trực tiếp.',
  },
  {
    emoji: '🎛️',
    title: 'Kéo Thả & Kéo Giãn Bố Cục HUD',
    badge: 'Sửa UI',
    body: 'Kéo thanh mép trái (hoặc nhấn Ctrl+E) để kéo thả vị trí và kéo giãn kích thước bảng điểm, nút bấm vừa khít tay cầm từng game.',
  },
  {
    emoji: '🔊',
    title: '6 Bản Nhạc Lo-Fi & 9 Hiệu Ứng SFX',
    badge: '6 BGM · 9 SFX',
    body: 'Đổi 6 bản Lo-Fi (Sakura, Piano, Café, Đà Lạt, Phú Quốc & 🌃 Đêm Tokyo) trong Studio Cài Đặt và bắn 9 hiệu ứng SFX cổ vũ giữa trận.',
  },
  {
    emoji: '🎨',
    title: '8 Giao Diện Sáng · Tối WCAG AAA',
    badge: '8 Theme',
    body: 'Chuyển nhanh 8 bảng màu tương phản cao (Hồng Đào, Đêm Sao Tím, Biển Xanh, Matcha, Hoàng Hôn, Cực Quang, Oải Hương & Cà Phê Sữa Đá).',
  },
  {
    emoji: '📲',
    title: 'Cài PWA & Lối Tắt Màn Hình Chính',
    badge: 'PWA 1 Chạm',
    body: 'Chọn Chia sẻ → Thêm vào Màn hình chính để chơi toàn màn hình; giữ biểu tượng mở thẳng Lối Tắt Chơi Nhanh Với Bot hoặc Tạo Phòng Online.',
  },
  {
    emoji: '💾',
    title: 'Sao Lưu Trọn Bộ 29 Mục (.json)',
    badge: '29 Mục',
    body: 'Dùng Sao Lưu / Khôi Phục .json trong Cài Đặt để giữ trọn Thú Cưng, Love XP, 20 Ước Mơ, 36 Quẻ Xăm, 8 Khung Avatar & 100+ Huy Hiệu.',
  },
] as const;

export function ShortcutsGuideModal({
  isOpen,
  onClose,
  isDark = false,
}: ShortcutsGuideModalProps) {
  const [activeTab, setActiveTab] = useState<GuideTabId>('shortcuts');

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
    ? 'bg-slate-900/85 border-white/10'
    : 'bg-white border-rose-100';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';
  const keycapClass = isDark
    ? 'bg-slate-800 border-violet-300/45 text-violet-100 shadow-[0_2px_0_rgba(15,23,42,0.9)]'
    : 'bg-rose-50 border-rose-300 text-rose-900 shadow-[0_2px_0_rgba(244,63,94,0.2)]';
  const badgeClass = isDark
    ? 'bg-violet-500/20 text-violet-200 border-violet-400/35'
    : 'bg-rose-100 text-rose-700 border-rose-200';

  return (
    <div
      className="fixed inset-0 z-[76] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cẩm Nang 100 Trò Chơi và Phím Tắt Pro"
      data-shortcuts-guide-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-3xl max-h-[92dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
      >
        {/* Header */}
        <div
          className={`shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 [@media(max-height:500px)]:py-1.5 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/12 bg-gradient-to-r from-violet-500/20 via-fuchsia-500/15 to-amber-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-rose-50 via-amber-50 to-violet-50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                📖 Cẩm Nang 100 Trò Chơi &amp; Phím Tắt Pro
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Làm chủ trọn bộ Góc Game Hai Đứa · 100 Trò Chơi trên iPhone &amp; Máy Tính
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cẩm nang 100 trò chơi và phím tắt"
            className={`p-1.5 rounded-xl border transition cursor-pointer shrink-0 ${
              isDark
                ? 'bg-slate-800 border-white/15 text-slate-200 hover:bg-slate-700'
                : 'bg-white border-rose-200 text-slate-600 hover:bg-rose-50'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Tab Pro Handbook Switcher */}
        <div
          data-guide-tabs="true"
          role="tablist"
          aria-label="Danh mục cẩm nang"
          className={`shrink-0 px-3 sm:px-4 py-2 [@media(max-height:500px)]:py-1.5 border-b grid grid-cols-3 gap-1.5 ${
            isDark ? 'border-white/10 bg-slate-950/45' : 'border-rose-100 bg-rose-50/45'
          }`}
        >
          {GUIDE_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Xem mục ${tab.label}`}
                data-guide-tab={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2 py-1.5 rounded-xl border text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer min-w-0 ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600 to-rose-500 text-white border-transparent shadow-sm'
                    : isDark
                      ? 'bg-slate-800/80 border-white/10 text-slate-200 hover:bg-slate-800'
                      : 'bg-white border-rose-200/80 text-slate-700 hover:bg-rose-50'
                }`}
              >
                <span aria-hidden="true" className="shrink-0">
                  {tab.emoji}
                </span>
                <span className="truncate hidden sm:inline">{tab.label}</span>
                <span className="truncate sm:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 space-y-2.5">
          {activeTab === 'shortcuts' && (
            <section
              data-guide-section="keyboard-shortcuts"
              className={`rounded-2xl border p-2.5 sm:p-3 space-y-2.5 ${sectionCardClass}`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                  <span aria-hidden="true">⌨️</span>
                  <span>Phím Tắt Nhanh Trên Máy Tính &amp; Bàn Phím Rời</span>
                </h3>
                <div className="flex items-center gap-1 flex-wrap">
                  {CATALOG_PILLARS.map((pillar) => (
                    <span
                      key={pillar.label}
                      className={`px-1.5 py-0.5 rounded-full border text-[10px] font-extrabold leading-none ${badgeClass}`}
                    >
                      {pillar.emoji} {pillar.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                {KEYBOARD_SHORTCUTS.map((row) => (
                  <div
                    key={row.keys.join('+')}
                    className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 ${subRowClass}`}
                  >
                    <div className="flex items-center gap-1 shrink-0">
                      {row.keys.map((keyLabel, idx) => (
                        <span key={keyLabel} className="inline-flex items-center gap-1">
                          {idx > 0 && row.separator && (
                            <span className={`text-[10px] font-black ${mutedTextClass}`}>
                              {row.separator}
                            </span>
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
          )}

          {activeTab === 'online' && (
            <section
              data-guide-section="online-tips"
              className={`rounded-2xl border p-2.5 sm:p-3 space-y-2.5 ${sectionCardClass}`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                  <span aria-hidden="true">💑</span>
                  <span>Mẹo Chơi 2 Người Online Siêu Mượt</span>
                </h3>
                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${badgeClass}`}>
                  P2P WebRTC · Socket.IO
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ONLINE_PRO_TIPS.map((tip) => (
                  <div
                    key={tip.title}
                    className={`rounded-xl border p-2.5 flex items-start gap-2.5 ${subRowClass}`}
                  >
                    <span
                      aria-hidden="true"
                      className="text-lg leading-none mt-0.5 shrink-0"
                    >
                      {tip.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-extrabold leading-snug truncate">
                          {tip.title}
                        </span>
                        {tip.badge && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full border text-[9.5px] font-black shrink-0 ${badgeClass}`}
                          >
                            {tip.badge}
                          </span>
                        )}
                      </div>
                      <p className={`text-[11px] font-medium leading-snug mt-1 ${mutedTextClass}`}>
                        {tip.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'studio' && (
            <section
              data-guide-section="mobile-tips"
              className={`rounded-2xl border p-2.5 sm:p-3 space-y-2.5 ${sectionCardClass}`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                  <span aria-hidden="true">⚡</span>
                  <span>Tùy Chỉnh Giao Diện &amp; 60fps Trên iPhone</span>
                </h3>
                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${badgeClass}`}>
                  6 BGM · 8 Theme · PWA · 60fps
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STUDIO_PERF_TIPS.map((tip) => (
                  <div
                    key={tip.title}
                    className={`rounded-xl border p-2.5 flex items-start gap-2.5 ${subRowClass}`}
                  >
                    <span
                      aria-hidden="true"
                      className="text-lg leading-none mt-0.5 shrink-0"
                    >
                      {tip.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-extrabold leading-snug truncate">
                          {tip.title}
                        </span>
                        {tip.badge && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full border text-[9.5px] font-black shrink-0 ${badgeClass}`}
                          >
                            {tip.badge}
                          </span>
                        )}
                      </div>
                      <p className={`text-[11px] font-medium leading-snug mt-1 ${mutedTextClass}`}>
                        {tip.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div
          className={`shrink-0 px-3.5 sm:px-4 py-2 [@media(max-height:500px)]:py-1.5 border-t flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/10 bg-slate-950/60'
              : 'border-rose-100 bg-rose-50/60'
          }`}
        >
          <span className={`text-[10.5px] font-semibold truncate ${mutedTextClass}`}>
            ✨ Nhấn <strong className="font-mono">?</strong> mở Cẩm Nang hoặc <strong className="font-mono">/</strong> tìm nhanh 100 trò ngay tại Sảnh!
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cẩm nang sau khi đã xem"
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 hover:brightness-110 text-white text-xs font-black shrink-0 cursor-pointer transition active:scale-95"
          >
            Đã hiểu!
          </button>
        </div>
      </div>
    </div>
  );
}
