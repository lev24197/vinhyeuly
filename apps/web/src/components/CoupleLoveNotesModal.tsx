import { useEffect, useState, type FormEvent } from 'react';
import { Heart, Mail, Pin, Send, Sparkles, Trash2, X } from 'lucide-react';
import {
  LOVE_NOTE_COLORS,
  addLoveNote,
  deleteLoveNote,
  getLoveNoteColorMeta,
  heartLoveNote,
  togglePinLoveNote,
  useLoveNotes,
  type LoveNoteColor,
} from '../utils/loveNotesStore';
import { soundManager, triggerHaptic } from '../utils/sound';

const SWEET_QUICK_TEMPLATES: readonly string[] = [
  'Anh nhớ em quá 💕',
  'Tối nay làm kèo BO3 nha 🎮',
  'Thắng ván tới dẫn đi ăn ốc nha 🍜',
  'Cảm ơn em luôn bên anh 🌸',
  'Chúc người thương ngủ ngon 🌙',
  'Hôm nay em siêu đỉnh 🌟',
  'Cuối tuần hẹn hò Đà Lạt nhé 🌲',
  'Mãi bên nhau nhé hai đứa 💖',
] as const;

export interface CoupleLoveNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  isDark?: boolean;
}

function formatNoteDate(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (sameDay) return `Hôm nay ${hh}:${mm}`;
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mo} · ${hh}:${mm}`;
}

export function CoupleLoveNotesModal({
  isOpen,
  onClose,
  playerName,
  isDark = false,
}: CoupleLoveNotesModalProps) {
  const notes = useLoveNotes();
  const [draft, setDraft] = useState('');
  const [selectedColor, setSelectedColor] = useState<LoveNoteColor>('rose');
  const [instantSendMode, setInstantSendMode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = addLoveNote({
      text: draft,
      author: playerName || 'Người thương',
      color: selectedColor,
    });
    if (!res.ok) {
      soundManager.playAlert();
      setErrorMsg(res.error ?? 'Không thể lưu lời nhắn.');
      return;
    }
    setDraft('');
    setErrorMsg(null);
    soundManager.playWin();
    triggerHaptic('success');
    setToast('💌 Đã dán thư tình lên bảng kỷ niệm!');
  };

  const handleUseTemplate = (templateText: string) => {
    setErrorMsg(null);
    if (instantSendMode) {
      const res = addLoveNote({
        text: templateText,
        author: playerName || 'Người thương',
        color: selectedColor,
      });
      if (res.ok) {
        soundManager.playWin();
        triggerHaptic('success');
        setToast(`💌 Đã gửi nhanh: "${templateText}"`);
      }
      return;
    }
    setDraft(templateText);
    soundManager.playReaction();
    triggerHaptic('light');
  };

  const handlePin = (id: string) => {
    togglePinLoveNote(id);
    soundManager.playReaction();
    triggerHaptic('light');
  };

  const handleHeart = (id: string) => {
    heartLoveNote(id);
    soundManager.playReaction();
    triggerHaptic('light');
  };

  const handleDelete = (id: string) => {
    deleteLoveNote(id);
    soundManager.playReaction();
  };

  const modalShellClass = isDark
    ? 'bg-slate-900 border-pink-300/35 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const composerCardClass = isDark
    ? 'bg-slate-800/95 border-white/15 text-slate-100'
    : 'bg-rose-50/75 border-rose-200/90 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';

  const pinnedCount = notes.filter((n) => n.pinned).length;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Hộp Thư Tình Hẹn Hò"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-3xl max-h-[92dvh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${modalShellClass}`}
      >
        {/* Header */}
        <div
          className={`shrink-0 px-4 py-2.5 sm:py-3 [@media(max-height:500px)]:py-2 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'border-white/12 bg-gradient-to-r from-rose-500/20 via-pink-500/15 to-amber-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-rose-50 via-pink-50 to-amber-50'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-pink-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Mail className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                💌 Hộp Thư Tình &amp; Lời Nhắn Hẹn Hò
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Ghi lại lời hứa ngọt ngào, kèo trà sữa và kỷ niệm hẹn hò của hai đứa!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl border cursor-pointer shrink-0 ${
              isDark
                ? 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                : 'bg-white hover:bg-rose-50 border-rose-200 text-slate-600'
            }`}
            aria-label="Đóng hộp thư tình"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable 2-Column Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 space-y-2.5">
          {toast && (
            <div className="anim-tile-pop px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-black text-center shadow-sm">
              {toast}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
            {/* Left Column: Love Note Composer */}
            <form
              onSubmit={handleSubmit}
              className={`md:col-span-5 rounded-2xl border p-3 space-y-2.5 ${composerCardClass}`}
            >
              <div className="flex items-center justify-between text-xs font-black">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                  Viết Lời Nhắn Mới
                </span>
                <span className={`text-[10px] font-bold tabular-nums ${mutedTextClass}`}>
                  {draft.length}/180
                </span>
              </div>

              <textarea
                rows={3}
                maxLength={180}
                value={draft}
                aria-label="Nội dung lời nhắn yêu thương"
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="VD: Tối nay đi ăn bún đậu mắm tôm nhé 💕"
                className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm font-bold resize-none outline-none ${
                  isDark
                    ? 'bg-slate-900 border-white/20 text-white placeholder:text-slate-400 focus:border-rose-400'
                    : 'bg-white border-rose-200 text-slate-900 placeholder:text-slate-500 focus:border-rose-400'
                }`}
              />

              {errorMsg && (
                <p className={`text-[11px] font-extrabold ${isDark ? 'text-rose-300' : 'text-rose-600'}`}>
                  {errorMsg}
                </p>
              )}

              {/* Curated Quick-Send Sweet Templates */}
              <div data-lovenote-templates="true" className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] font-black uppercase tracking-wider ${mutedTextClass}`}>
                    ✨ Mẫu Tin Ngọt Ngào ({SWEET_QUICK_TEMPLATES.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setInstantSendMode((prev) => !prev)}
                    aria-pressed={instantSendMode}
                    aria-label={
                      instantSendMode
                        ? 'Đang bật chế độ 1 chạm gửi luôn'
                        : 'Bật chế độ 1 chạm gửi luôn'
                    }
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border cursor-pointer transition ${
                      instantSendMode
                        ? 'bg-rose-500 text-white border-rose-400'
                        : isDark
                          ? 'bg-slate-900 border-white/15 text-slate-300'
                          : 'bg-white border-rose-200 text-rose-700'
                    }`}
                  >
                    ⚡ {instantSendMode ? '1 chạm gửi luôn' : 'Chạm để điền'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {SWEET_QUICK_TEMPLATES.map((idea, idx) => (
                    <button
                      key={idea}
                      type="button"
                      data-lovenote-template={idx}
                      onClick={() => handleUseTemplate(idea)}
                      className={`text-left text-[10px] font-bold px-2 py-1 rounded-lg border cursor-pointer truncate max-w-full transition ${
                        draft === idea
                          ? 'bg-rose-500 text-white border-rose-400'
                          : isDark
                            ? 'bg-slate-900/75 border-white/15 text-slate-200 hover:border-rose-400'
                            : 'bg-white border-rose-200 text-rose-900 hover:bg-rose-50'
                      }`}
                    >
                      {idea}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Pastel Paper Color Swatches */}
              <div className="space-y-1">
                <div className={`text-[10px] font-extrabold uppercase ${mutedTextClass}`}>
                  Chọn màu giấy thư:
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {LOVE_NOTE_COLORS.map((c) => {
                    const active = selectedColor === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedColor(c.id)}
                        aria-pressed={active}
                        aria-label={`Chọn màu giấy ${c.label}`}
                        className={`rounded-xl border-2 px-1.5 py-1 flex flex-col items-center gap-0.5 text-[10px] font-extrabold cursor-pointer transition-transform ${
                          active
                            ? isDark
                              ? 'border-rose-400 bg-rose-500/20 text-white scale-[1.03] shadow-xs'
                              : 'border-rose-500 bg-rose-50 text-[#2D1B2E] scale-[1.03] shadow-xs'
                            : isDark
                            ? 'border-white/15 bg-slate-900/60 text-slate-200'
                            : 'border-rose-100 bg-white text-slate-700'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-white/80 shadow-xs"
                          style={{ backgroundColor: c.swatchHex }}
                        />
                        <span className="truncate">{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                aria-label="Dán lời nhắn lên bảng thư tình"
                className="arcade-btn-3d w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>💌 Dán Lên Bảng Thư Tình</span>
              </button>
            </form>

            {/* Right Column: Pastel Pinboard */}
            <div className="md:col-span-7 space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <h3 className="font-black text-xs sm:text-sm">
                  📌 Bảng Thư Của Hai Đứa ({notes.length})
                </h3>
                {pinnedCount > 0 && (
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      isDark
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    📌 {pinnedCount} đã ghim
                  </span>
                )}
              </div>

              {notes.length === 0 ? (
                <div
                  className={`rounded-2xl border-2 border-dashed p-6 text-center space-y-1.5 ${
                    isDark
                      ? 'border-white/15 text-slate-300'
                      : 'border-rose-200 text-slate-600'
                  }`}
                >
                  <div className="text-2xl">💌</div>
                  <div className="font-black text-xs sm:text-sm">Bảng thư đang trống nè!</div>
                  <p className="text-[11px] font-semibold opacity-85">
                    Viết một lời nhắn thật dễ thương bên trái để giữ làm kỷ niệm nhé 💕
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {notes.map((note) => {
                    const meta = getLoveNoteColorMeta(note.color);
                    const paperClasses = isDark
                      ? `${meta.darkBg} ${meta.darkBorder} ${meta.darkInk}`
                      : `${meta.lightBg} ${meta.lightBorder} ${meta.lightInk}`;
                    return (
                      <article
                        key={note.id}
                        className={`rounded-2xl border-2 p-2.5 flex flex-col justify-between gap-2 shadow-xs ${paperClasses}`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold opacity-85">
                            <span className="truncate">✍️ {note.author}</span>
                            <span className="shrink-0 tabular-nums">
                              {formatNoteDate(note.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs sm:text-[13px] font-bold leading-snug break-words">
                            {note.text}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-current/15">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleHeart(note.id)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black cursor-pointer transition-transform active:scale-95 ${
                                isDark
                                  ? 'bg-white/12 hover:bg-white/20 text-rose-200'
                                  : 'bg-white/90 hover:bg-white text-rose-600 border border-rose-200'
                              }`}
                              aria-label="Thả tim lời nhắn"
                            >
                              <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                              <span className="tabular-nums">{note.hearts}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePin(note.id)}
                              aria-pressed={note.pinned}
                              className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-black cursor-pointer ${
                                note.pinned
                                  ? 'bg-amber-500 text-white'
                                  : isDark
                                  ? 'bg-white/10 hover:bg-white/20 text-slate-200'
                                  : 'bg-white/85 hover:bg-white text-slate-700 border border-slate-200'
                              }`}
                              aria-label={note.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
                            >
                              <Pin className="w-3 h-3" />
                              <span>{note.pinned ? 'Đã ghim' : 'Ghim'}</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDelete(note.id)}
                            className={`p-1 rounded-lg cursor-pointer opacity-75 hover:opacity-100 ${
                              isDark ? 'hover:bg-white/15' : 'hover:bg-rose-200/50'
                            }`}
                            aria-label="Xóa lời nhắn"
                            title="Xóa lời nhắn"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
