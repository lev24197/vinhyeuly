import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Check, MapPin, Plus, Trash2, X } from 'lucide-react';
import {
  BUCKET_CATEGORIES,
  BUCKET_REWARD_TREATS,
  BUCKET_REWARD_XP,
  addCustomBucketItem,
  removeBucketItem,
  toggleBucketItem,
  useBucketList,
  type BucketCategory,
} from '../utils/bucketListStore';
import { soundManager, triggerHaptic } from '../utils/sound';

export interface CoupleBucketListModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
}

type BucketFilter = 'all' | BucketCategory;

const QUICK_EMOJIS: readonly string[] = ['💕', '✈️', '🍜', '🌅', '🎬', '📸', '🌟', '🍓'];

export function CoupleBucketListModal({
  isOpen,
  onClose,
  isDark = false,
}: CoupleBucketListModalProps) {
  const items = useBucketList();
  const [filter, setFilter] = useState<BucketFilter>('all');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<BucketCategory>('romance');
  const [draftEmoji, setDraftEmoji] = useState('💕');
  const [rewardToast, setRewardToast] = useState<string | null>(null);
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

  const completedCount = useMemo(
    () => items.filter((item) => item.completed).length,
    [items],
  );
  const totalCount = items.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const visibleItems = useMemo(() => {
    const list = filter === 'all' ? items : items.filter((item) => item.category === filter);
    // Keep uncompleted items cleanly above completed ones while preserving relative order
    return [...list].sort((a, b) => Number(a.completed) - Number(b.completed));
  }, [filter, items]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setRewardToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setRewardToast(null);
      toastTimerRef.current = null;
    }, 2600);
  };

  const handleToggle = (id: string) => {
    const res = toggleBucketItem(id);
    if (res.rewardAwarded) {
      soundManager.playWin();
      triggerHaptic('success');
      showToast(
        `🎉 Hoàn thành ước mơ! Nhận +${res.xpAwarded} Love XP · +${res.treatsAwarded} 🍪 Bánh Quy!`,
      );
    } else if (res.item?.completed) {
      soundManager.playCorrect();
      triggerHaptic('light');
    }
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const added = addCustomBucketItem(draftTitle, draftCategory, draftEmoji);
    if (!added) return;
    setDraftTitle('');
    soundManager.playCorrect();
    triggerHaptic('light');
    showToast(`✨ Đã thêm "${added.title}" vào danh sách ước mơ!`);
  };

  const modalShellClass = isDark
    ? 'bg-slate-900 border-emerald-300/35 text-slate-50'
    : 'bg-[#FFFDFB] border-rose-200 text-[#2D1B2E]';
  const cardClass = isDark
    ? 'bg-slate-800/90 border-white/12 text-slate-100'
    : 'bg-rose-50/70 border-rose-200/80 text-[#2D1B2E]';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/70 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Danh Sách Ước Mơ Của Hai Đứa"
      data-bucket-list-modal="true"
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
              ? 'border-white/12 bg-gradient-to-r from-emerald-500/20 via-teal-500/15 to-rose-500/20'
              : 'border-rose-200/80 bg-gradient-to-r from-rose-50 via-amber-50 to-emerald-50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-emerald-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-black text-sm sm:text-base truncate leading-tight">
                🗺️ Danh Sách Ước Mơ Của Hai Đứa
              </h2>
              <p className={`text-[11px] font-semibold truncate ${mutedTextClass}`}>
                Hoàn thành mỗi mục tiêu nhận ngay +{BUCKET_REWARD_XP} Love XP &amp; +
                {BUCKET_REWARD_TREATS} 🍪 Bánh Quy Tim!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng danh sách ước mơ"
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
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 space-y-2.5 sm:space-y-3">
          {/* Progress Bar + Live Reward Toast */}
          <div className={`rounded-2xl border p-2.5 sm:p-3 space-y-2 ${cardClass}`}>
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
              <span data-bucket-progress-label="true">
                ✨ Đã hoàn thành{' '}
                <strong className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>
                  {completedCount}/{totalCount}
                </strong>{' '}
                ước mơ
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums border ${
                  isDark
                    ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/35'
                    : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                }`}
              >
                {progressPct}%
              </span>
            </div>
            <div
              className={`h-2.5 rounded-full overflow-hidden ${
                isDark ? 'bg-slate-950/70' : 'bg-white border border-rose-200/70'
              }`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {rewardToast && (
              <div
                role="status"
                data-bucket-reward-toast="true"
                className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold anim-tile-pop ${
                  isDark
                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                {rewardToast}
              </div>
            )}
          </div>

          {/* Inline Add Custom Dream Form */}
          <form
            onSubmit={handleAdd}
            className={`rounded-2xl border p-2.5 space-y-2 ${cardClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[11px] font-extrabold">➕ Thêm ước mơ của hai đứa</span>
              <div className="flex items-center gap-1 flex-wrap">
                {BUCKET_CATEGORIES.map((cat) => {
                  const active = draftCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setDraftCategory(cat.id);
                        setDraftEmoji(cat.emoji);
                      }}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border transition cursor-pointer ${
                        active
                          ? 'bg-rose-600 text-white border-transparent'
                          : isDark
                            ? 'bg-slate-900 border-white/15 text-slate-200 hover:bg-slate-700'
                            : 'bg-white border-rose-200 text-slate-700 hover:bg-rose-50'
                      }`}
                    >
                      {cat.emoji} {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={draftEmoji}
                onChange={(e) => setDraftEmoji(e.target.value)}
                aria-label="Chọn biểu tượng ước mơ"
                className={`px-2 py-1.5 rounded-xl border text-sm font-bold shrink-0 cursor-pointer ${
                  isDark
                    ? 'bg-slate-900 border-white/15 text-white'
                    : 'bg-white border-rose-200 text-[#2D1B2E]'
                }`}
              >
                {QUICK_EMOJIS.map((em) => (
                  <option key={em} value={em}>
                    {em}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                maxLength={120}
                aria-label="Nhập ước mơ mới của hai đứa"
                placeholder="Ví dụ: Cùng đi Đà Nẵng ngắm pháo hoa..."
                data-bucket-input="true"
                className={`flex-1 min-w-0 px-3 py-1.5 rounded-xl border text-xs font-bold focus:outline-none ${
                  isDark
                    ? 'bg-slate-900 border-white/15 focus:border-emerald-400 text-white placeholder:text-slate-400'
                    : 'bg-white border-rose-200 focus:border-rose-400 text-[#2D1B2E] placeholder:text-slate-500'
                }`}
              />
              <button
                type="submit"
                disabled={!draftTitle.trim()}
                aria-label="Thêm ước mơ mới"
                data-bucket-submit="true"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-emerald-500 text-white text-xs font-extrabold shadow-xs hover:brightness-105 active:scale-95 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </div>
          </form>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilter('all')}
              aria-pressed={filter === 'all'}
              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer ${
                filter === 'all'
                  ? 'bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white border-transparent'
                  : isDark
                    ? 'bg-slate-800 border-white/12 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-rose-200 text-slate-700 hover:bg-rose-50'
              }`}
            >
              ✨ Tất cả ({totalCount})
            </button>
            {BUCKET_CATEGORIES.map((cat) => {
              const count = items.filter((i) => i.category === cat.id).length;
              const active = filter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilter(cat.id)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white border-transparent'
                      : isDark
                        ? 'bg-slate-800 border-white/12 text-slate-200 hover:bg-slate-700'
                        : 'bg-white border-rose-200 text-slate-700 hover:bg-rose-50'
                  }`}
                >
                  {cat.emoji} {cat.label} ({count})
                </button>
              );
            })}
          </div>

          {/* Checklist Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {visibleItems.map((item) => (
              <div
                key={item.id}
                data-bucket-item-id={item.id}
                data-bucket-completed={item.completed ? 'true' : 'false'}
                className={`rounded-2xl border p-2.5 flex items-center gap-2.5 transition ${
                  item.completed
                    ? isDark
                      ? 'bg-emerald-500/15 border-emerald-400/40'
                      : 'bg-emerald-50/90 border-emerald-300'
                    : isDark
                      ? 'bg-slate-800/85 border-white/12 hover:border-rose-300/45'
                      : 'bg-white border-rose-200/85 hover:border-rose-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleToggle(item.id)}
                  aria-label={
                    item.completed ? `Bỏ đánh dấu ${item.title}` : `Đánh dấu hoàn thành ${item.title}`
                  }
                  className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition cursor-pointer ${
                    item.completed
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : isDark
                        ? 'bg-slate-900 border-violet-300/45 hover:border-emerald-400'
                        : 'bg-rose-50/60 border-rose-300 hover:border-emerald-500'
                  }`}
                >
                  {item.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </button>

                <button
                  type="button"
                  onClick={() => handleToggle(item.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div
                    className={`text-xs font-extrabold leading-snug ${
                      item.completed ? 'line-through opacity-75' : ''
                    }`}
                  >
                    <span aria-hidden="true" className="mr-1">
                      {item.emoji}
                    </span>
                    <span>{item.title}</span>
                  </div>
                  <div className={`text-[10px] font-bold mt-0.5 ${mutedTextClass}`}>
                    {item.rewardClaimed
                      ? `✅ Đã nhận +${BUCKET_REWARD_XP} XP · +${BUCKET_REWARD_TREATS} 🍪`
                      : `🎁 Hoàn thành: +${BUCKET_REWARD_XP} XP · +${BUCKET_REWARD_TREATS} 🍪`}
                  </div>
                </button>

                {item.isCustom && (
                  <button
                    type="button"
                    onClick={() => removeBucketItem(item.id)}
                    aria-label={`Xóa ${item.title}`}
                    title="Xóa ước mơ tự thêm"
                    className={`p-1 rounded-lg transition cursor-pointer shrink-0 ${
                      isDark
                        ? 'text-slate-300 hover:text-rose-300 hover:bg-rose-500/20'
                        : 'text-slate-500 hover:text-rose-600 hover:bg-rose-50'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
