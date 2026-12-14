import { getPlayer, type ActiveCardDisplay, type MonopolyState } from '@couple-games/shared';

interface CardPopupProps {
  activeCard: ActiveCardDisplay;
  state: MonopolyState;
  onDismiss: () => void;
}

export function CardPopup({ activeCard, state, onDismiss }: CardPopupProps) {
  const drawer = getPlayer(state, activeCard.drawnBy);
  const isChance = activeCard.deck === 'chance';

  return (
    <div
      className="fixed inset-0 z-40 bg-[#2D1B2E]/35 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`max-w-sm w-full rounded-3xl p-6 text-center shadow-2xl border-4 border-white animate-pop-in ${
          isChance
            ? 'bg-gradient-to-br from-rose-50 via-pink-50 to-orange-50'
            : 'bg-gradient-to-br from-amber-50 via-yellow-50 to-emerald-50'
        }`}
      >
        <div
          className={`inline-block text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full mb-3 ${
            isChance ? 'bg-rose-500 text-white' : 'bg-amber-500 text-white'
          }`}
        >
          {isChance ? '💌 Cơ Hội — Thư Tình Bất Ngờ' : '🎁 Khí Vận — Hộp Quà Kỷ Niệm'}
        </div>

        <div className="text-5xl my-2">{activeCard.card.emoji}</div>
        <h3 className="text-xl font-black text-[#2D1B2E] leading-snug">
          {activeCard.card.title}
        </h3>
        <p className="text-sm font-semibold text-slate-600 mt-2 leading-relaxed">
          {activeCard.card.description}
        </p>

        {drawer && (
          <div className="text-xs font-bold text-slate-400 mt-3">
            Người rút: {drawer.name}
          </div>
        )}

        <button
          type="button"
          onClick={onDismiss}
          className="mt-5 w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-sm shadow-md hover:brightness-105 transition cursor-pointer"
        >
          Tiếp tục hành trình ✨
        </button>
      </div>
    </div>
  );
}
