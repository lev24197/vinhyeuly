import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  calculatePlayerNetWorth,
  getAvatarById,
  type MonopolyState,
} from '@couple-games/shared';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { soundManager } from '../../utils/sound';

interface WinnerModalProps {
  state: MonopolyState;
  isHost: boolean;
  onPlayAgain: () => void;
  onLeave: () => void;
}

export function WinnerModal({ state, isHost, onPlayAgain, onLeave }: WinnerModalProps) {
  useEffect(() => {
    soundManager.playWin();
    try {
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reducedMotion) {
        confetti({
          particleCount: 110,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#FF6B8B', '#FF9A76', '#FBBF24', '#34D399', '#60A5FA'],
        });
      }
    } catch {
      // ignore in headless environments without canvas
    }
  }, []);

  const ranked = [...state.players]
    .map((p) => ({ player: p, worth: calculatePlayerNetWorth(state, p.id) }))
    .sort((a, b) => {
      if (a.player.id === state.winnerId) return -1;
      if (b.player.id === state.winnerId) return 1;
      return b.worth - a.worth;
    });

  const winner = ranked[0]?.player;

  return (
    <div className="fixed inset-0 z-50 bg-[#2D1B2E]/75 flex items-center justify-center p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Kết quả ván chơi Cờ Tỷ Phú"
        className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-6 [@media(max-height:500px)]:p-4 text-center shadow-2xl border-4 border-amber-200 animate-pop-in space-y-4 [@media(max-height:500px)]:space-y-2.5"
      >
        <div className="w-14 h-14 sm:w-16 sm:h-16 [@media(max-height:500px)]:w-11 [@media(max-height:500px)]:h-11 mx-auto rounded-3xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-lg">
          <Trophy aria-hidden="true" className="w-8 h-8 sm:w-9 sm:h-9 [@media(max-height:500px)]:w-6 [@media(max-height:500px)]:h-6" />
        </div>

        <div>
          <div className="text-xs font-black uppercase tracking-widest text-amber-700">
            Tỷ Phú Du Lịch Việt Nam
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#2D1B2E] mt-1">
            🎉 {winner ? `${getAvatarById(winner.avatarId).emoji} ${winner.name} Chiến Thắng!` : 'Kết Thúc Ván Chơi!'}
          </h2>
          {state.winReason && (
            <p className="text-xs font-bold text-slate-600 mt-1">{state.winReason}</p>
          )}
        </div>

        <div className="space-y-1.5 text-left">
          {ranked.map(({ player, worth }, idx) => (
            <div
              key={player.id}
              className={`flex items-center justify-between px-3.5 py-2 rounded-2xl border text-[#2D1B2E] ${
                idx === 0
                  ? 'bg-amber-50 border-amber-300 font-black'
                  : 'bg-[#FFFDFB] border-rose-100 font-bold'
              }`}
            >
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="w-6 text-center shrink-0">{idx === 0 ? '👑' : `#${idx + 1}`}</span>
                <span aria-hidden="true">{getAvatarById(player.avatarId).emoji}</span>
                <span className="truncate">{player.name}</span>
              </div>
              <span className="text-sm text-rose-700 shrink-0 tabular-nums">
                {player.bankrupt ? 'Phá sản' : `${worth.toLocaleString('vi-VN')} Xu`}
              </span>
            </div>
          ))}
        </div>

        <div className="flex gap-2.5 pt-1">
          {isHost && (
            <button
              type="button"
              onClick={onPlayAgain}
              aria-label="Chơi ván Cờ Tỷ Phú mới"
              className="flex-1 py-2.5 sm:py-3 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-sm shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw aria-hidden="true" className="w-4 h-4" />
              Chơi Ván Mới
            </button>
          )}
          <button
            type="button"
            onClick={onLeave}
            aria-label="Rời phòng và về trang chủ"
            className="flex-1 py-2.5 sm:py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Home aria-hidden="true" className="w-4 h-4" />
            Về Trang Chủ
          </button>
        </div>
      </div>
    </div>
  );
}
