import { useState } from 'react';
import {
  BOARD_TILES,
  COLOR_GROUP_META,
  getAvatarById,
  getPlayer,
  type MonopolyAction,
  type MonopolyState,
} from '@couple-games/shared';
import { Gavel } from 'lucide-react';

interface AuctionModalProps {
  state: MonopolyState;
  actingPlayerId: string;
  onAction: (action: MonopolyAction) => void;
}

export function AuctionModal({ state, actingPlayerId, onAction }: AuctionModalProps) {
  const auction = state.auction;
  if (state.phase !== 'auction' || !auction) return null;

  const tile = BOARD_TILES[auction.tileIndex];
  const group = tile.group ? COLOR_GROUP_META[tile.group] : null;
  const highestBidder = auction.highestBidderId
    ? getPlayer(state, auction.highestBidderId)
    : null;
  const activeBidder = getPlayer(state, auction.activeBidderId);
  const myPlayer = getPlayer(state, actingPlayerId);
  const isMyBidTurn = auction.activeBidderId === actingPlayerId;
  const minBid = Math.max(auction.minIncrement, auction.currentBid + auction.minIncrement);
  const [customBid, setCustomBid] = useState<string>('');

  const handleQuickBid = (increment: number) => {
    const amount = auction.currentBid === 0 ? increment : auction.currentBid + increment;
    onAction({ type: 'BID_AUCTION', playerId: actingPlayerId, amount });
  };

  const handleCustomBid = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customBid);
    if (!Number.isFinite(val) || val < minBid) return;
    onAction({ type: 'BID_AUCTION', playerId: actingPlayerId, amount: val });
    setCustomBid('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#2D1B2E]/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border-2 border-amber-200 overflow-hidden animate-pop-in">
        <div
          className="px-6 py-4 text-white flex items-center justify-between"
          style={{ backgroundColor: group?.hex ?? '#F59E0B' }}
        >
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-90 flex items-center gap-1.5">
              <Gavel className="w-3.5 h-3.5" /> Phiên Đấu Giá Đang Diễn Ra
            </div>
            <h3 className="text-xl font-black mt-0.5">
              {tile.emoji} {tile.name}
            </h3>
            <div className="text-xs font-bold opacity-90">Giá niêm yết: {tile.price} Xu</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-bold opacity-85">Giá cao nhất</div>
            <div className="text-2xl font-black">{auction.currentBid} Xu</div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs font-bold">
            <span className="text-amber-800">Đang dẫn đầu:</span>
            {highestBidder ? (
              <span className="font-black text-[#2D1B2E]">
                {getAvatarById(highestBidder.avatarId).emoji} {highestBidder.name} ({auction.currentBid} Xu)
              </span>
            ) : (
              <span className="text-amber-600">Chưa có ai ra giá</span>
            )}
          </div>

          {/* Participants status */}
          <div className="flex flex-wrap gap-2">
            {state.players
              .filter((p) => !p.bankrupt)
              .map((p) => {
                const passed = auction.passedPlayerIds.includes(p.id);
                const isTurn = auction.activeBidderId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 ${
                      passed
                        ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                        : isTurn
                        ? 'bg-rose-50 text-rose-600 border-rose-400 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    <span>{getAvatarById(p.avatarId).emoji}</span>
                    {p.name}
                    {isTurn && ' 🎯'}
                  </div>
                );
              })}
          </div>

          {isMyBidTurn && myPlayer ? (
            <div className="space-y-3 pt-1">
              <div className="text-xs font-extrabold text-rose-600 text-center">
                🎯 Tới lượt bạn trả giá! (Bạn đang có {myPlayer.money.toLocaleString('vi-VN')} Xu)
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[10, 50, 100].map((inc) => {
                  const targetBid = auction.currentBid === 0 ? inc : auction.currentBid + inc;
                  return (
                    <button
                      key={inc}
                      type="button"
                      disabled={myPlayer.money < targetBid}
                      onClick={() => handleQuickBid(inc)}
                      className="py-2.5 rounded-xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-xs shadow-sm disabled:opacity-40 hover:brightness-105 transition cursor-pointer"
                    >
                      +{inc} ({targetBid}đ)
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleCustomBid} className="flex gap-2">
                <input
                  type="number"
                  min={minBid}
                  max={myPlayer.money}
                  value={customBid}
                  onChange={(e) => setCustomBid(e.target.value)}
                  placeholder={`Nhập giá ≥ ${minBid} Xu`}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold focus:outline-none focus:border-rose-400"
                />
                <button
                  type="submit"
                  disabled={!customBid || Number(customBid) < minBid || Number(customBid) > myPlayer.money}
                  className="px-4 py-2 rounded-xl bg-emerald-500 text-white font-extrabold text-xs disabled:opacity-40 cursor-pointer"
                >
                  Đặt giá
                </button>
              </form>

              <button
                type="button"
                onClick={() => onAction({ type: 'PASS_AUCTION', playerId: actingPlayerId })}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-extrabold text-xs transition cursor-pointer"
              >
                🙅 Bỏ lượt (Rút khỏi phiên đấu giá)
              </button>
            </div>
          ) : (
            <div className="py-4 text-center text-sm font-bold text-slate-500">
              ⏳ Đang chờ <strong>{activeBidder?.name}</strong> ra giá...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
