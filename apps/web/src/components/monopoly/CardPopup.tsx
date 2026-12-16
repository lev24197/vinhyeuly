import { useEffect } from 'react';
import { getPlayer, type ActiveCardDisplay, type MonopolyState } from '@couple-games/shared';

interface CardPopupProps {
  activeCard: ActiveCardDisplay;
  state: MonopolyState;
  onDismiss: () => void;
}

export function CardPopup({ activeCard, state, onDismiss }: CardPopupProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  const drawer = getPlayer(state, activeCard.drawnBy);
  const isChance = activeCard.deck === 'chance';

  return (
    <div
      className="fixed inset-0 z-40 bg-[#2D1B2E]/65 flex items-center justify-center p-3 sm:p-4"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          isChance
            ? `Thẻ Cơ Hội: ${activeCard.card.title}`
            : `Thẻ Khí Vận: ${activeCard.card.title}`
        }
        onClick={(e) => e.stopPropagation()}
        className={`max-w-sm w-full max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-6 [@media(max-height:500px)]:p-4 text-center shadow-2xl border-4 border-white animate-pop-in ${
          isChance
            ? 'bg-gradient-to-br from-rose-50 via-pink-50 to-orange-50'
            : 'bg-gradient-to-br from-amber-50 via-yellow-50 to-emerald-50'
        }`}
      >
        <div
          className={`inline-block text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full mb-2.5 ${
            isChance ? 'bg-rose-600 text-white' : 'bg-amber-600 text-white'
          }`}
        >
          {isChance ? '💌 Cơ Hội — Thư Tình Bất Ngờ' : '🎁 Khí Vận — Hộp Quà Kỷ Niệm'}
        </div>

        <div aria-hidden="true" className="text-4xl sm:text-5xl my-1.5">
          {activeCard.card.emoji}
        </div>
        <h3 className="text-lg sm:text-xl font-black text-[#2D1B2E] leading-snug">
          {activeCard.card.title}
        </h3>
        <p className="text-xs sm:text-sm font-semibold text-slate-700 mt-2 leading-relaxed">
          {activeCard.card.description}
        </p>

        {drawer && (
          <div className="text-xs font-bold text-slate-600 mt-2.5">
            Người rút: {drawer.name}
          </div>
        )}

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thẻ bài và tiếp tục hành trình"
          className="mt-4 sm:mt-5 w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-sm shadow-md hover:brightness-105 transition cursor-pointer"
        >
          Tiếp tục hành trình ✨
        </button>
      </div>
    </div>
  );
}
