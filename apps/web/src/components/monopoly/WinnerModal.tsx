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
      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#FF6B8B', '#FF9A76', '#FBBF24', '#34D399', '#60A5FA'],
      });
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
    <div className="fixed inset-0 z-50 bg-[#2D1B2E]/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center shadow-2xl border-4 border-amber-200 animate-pop-in space-y-5">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-amber-300 to-rose-400 flex items-center justify-center text-white shadow-lg">
          <Trophy className="w-9 h-9" />
        </div>

        <div>
          <div className="text-xs font-black uppercase tracking-widest text-amber-600">
            Tỷ Phú Du Lịch Việt Nam
          </div>
          <h2 className="text-2xl font-black text-[#2D1B2E] mt-1">
            🎉 {winner ? `${getAvatarById(winner.avatarId).emoji} ${winner.name} Chiến Thắng!` : 'Kết Thúc Ván Chơi!'}
          </h2>
          {state.winReason && (
            <p className="text-xs font-bold text-slate-500 mt-1.5">{state.winReason}</p>
          )}
        </div>

        <div className="space-y-2 text-left">
          {ranked.map(({ player, worth }, idx) => (
            <div
              key={player.id}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border ${
                idx === 0
                  ? 'bg-amber-50 border-amber-300 font-black'
                  : 'bg-[#FFFDFB] border-rose-100 font-bold'
              }`}
            >
              <div className="flex items-center gap-2 text-sm">
                <span className="w-6 text-center">{idx === 0 ? '👑' : `#${idx + 1}`}</span>
                <span>{getAvatarById(player.avatarId).emoji}</span>
                <span>{player.name}</span>
              </div>
              <span className="text-sm text-rose-600">
                {player.bankrupt ? 'Phá sản' : `${worth.toLocaleString('vi-VN')} Xu`}
              </span>
            </div>
          ))}
        </div>

        <div className="flex gap-2.5 pt-2">
          {isHost && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-sm shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Chơi Ván Mới
            </button>
          )}
          <button
            type="button"
            onClick={onLeave}
            className="flex-1 py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Về Trang Chủ
          </button>
        </div>
      </div>
    </div>
  );
}
