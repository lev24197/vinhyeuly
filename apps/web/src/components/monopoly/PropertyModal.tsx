import { useEffect } from 'react';
import {
  BOARD_TILES,
  COLOR_GROUP_META,
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canUnmortgageProperty,
  getAvatarById,
  getPlayer,
  getUnmortgageCost,
  isOwnableTile,
  type MonopolyAction,
  type MonopolyState,
} from '@couple-games/shared';
import { Building2, Landmark, RotateCcw, Trash2, X } from 'lucide-react';

interface PropertyModalProps {
  tileIndex: number;
  state: MonopolyState;
  actingPlayerId: string;
  onAction: (action: MonopolyAction) => void;
  onClose: () => void;
}

export function PropertyModal({
  tileIndex,
  state,
  actingPlayerId,
  onAction,
  onClose,
}: PropertyModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const tile = BOARD_TILES[tileIndex];
  if (!tile) return null;

  const prop = state.properties[tileIndex];
  const owner = prop?.ownerId ? getPlayer(state, prop.ownerId) : null;
  const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
  const isOwner = owner?.id === actingPlayerId;

  const buildCheck = canBuildHouse(state, actingPlayerId, tileIndex);
  const sellCheck = canSellHouse(state, actingPlayerId, tileIndex);
  const mortgageCheck = canMortgageProperty(state, actingPlayerId, tileIndex);
  const unmortgageCheck = canUnmortgageProperty(state, actingPlayerId, tileIndex);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2D1B2E]/72 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Thông tin ô ${tile.name}`}
        className="bg-white rounded-3xl max-w-sm w-full max-h-[92dvh] flex flex-col shadow-2xl border-2 border-rose-200 overflow-hidden animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Banner */}
        <div
          className="px-4 py-3 sm:px-5 sm:py-4 [@media(max-height:500px)]:py-2.5 text-white flex items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: groupMeta?.hex ?? '#FF6B8B',
            color: groupMeta?.textHex ?? '#FFFFFF',
          }}
        >
          <div className="min-w-0">
            {groupMeta && (
              <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-95">
                {groupMeta.name}
              </div>
            )}
            <h3 className="text-lg sm:text-xl font-black flex items-center gap-2 truncate">
              <span aria-hidden="true">{tile.emoji}</span>
              <span className="truncate">{tile.name}</span>
            </h3>
            {tile.subtitle && <div className="text-xs font-bold opacity-95 truncate">{tile.subtitle}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Đóng thông tin ô ${tile.name}`}
            title="Đóng"
            className="p-1.5 rounded-xl bg-black/15 hover:bg-black/25 transition cursor-pointer shrink-0"
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 [@media(max-height:500px)]:p-3.5 space-y-3.5">
          {/* Ownership Info */}
          {isOwnableTile(tile) ? (
            <>
              <div className="flex items-center justify-between p-3 rounded-2xl bg-[#FFF8F3] border border-rose-100">
                <span className="text-xs font-bold text-slate-500">Chủ sở hữu</span>
                {owner ? (
                  <span className="font-extrabold text-sm flex items-center gap-1.5 text-[#2D1B2E]">
                    <span>{getAvatarById(owner.avatarId).emoji}</span>
                    {owner.name}
                    {prop?.mortgaged && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                        Đang thế chấp
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-xs font-extrabold text-emerald-600">
                    Đất trống • Giá {tile.price} Xu
                  </span>
                )}
              </div>

              {/* Rent Table */}
              {tile.type === 'property' && tile.rents && (
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between font-bold text-slate-600">
                    <span>Thuê cơ bản (đất trống)</span>
                    <span className="font-black text-[#2D1B2E]">{tile.rents[0]} Xu</span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-600">
                    <span>Sở hữu cả bộ màu (x2)</span>
                    <span className="font-black text-rose-600">{tile.rents[0] * 2} Xu</span>
                  </div>
                  <div className="border-t border-rose-100 my-1.5" />
                  {[1, 2, 3, 4].map((h) => (
                    <div
                      key={h}
                      className={`flex justify-between px-2 py-1 rounded-lg ${
                        prop?.houses === h ? 'bg-emerald-50 font-black text-emerald-700' : 'text-slate-600 font-semibold'
                      }`}
                    >
                      <span>{'🏠'.repeat(h)} ({h} nhà)</span>
                      <span>{tile.rents![h]} Xu</span>
                    </div>
                  ))}
                  <div
                    className={`flex justify-between px-2 py-1 rounded-lg ${
                      prop?.houses === 5 ? 'bg-amber-50 font-black text-amber-700' : 'text-slate-600 font-semibold'
                    }`}
                  >
                    <span>🏨 Khách sạn</span>
                    <span>{tile.rents[5]} Xu</span>
                  </div>
                  <div className="border-t border-rose-100 pt-2 flex justify-between text-[11px] font-bold text-slate-600">
                    <span>Giá xây mỗi nhà: {tile.houseCost} Xu</span>
                    <span>Thế chấp: {tile.mortgageValue} Xu</span>
                  </div>
                </div>
              )}

              {tile.type === 'railroad' && (
                <div className="space-y-1.5 text-xs font-bold text-slate-600">
                  <div className="flex justify-between">
                    <span>Sở hữu 1 Nhà Ga</span>
                    <span>25 Xu</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Sở hữu 2 Nhà Ga</span>
                    <span>50 Xu</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Sở hữu 3 Nhà Ga</span>
                    <span>100 Xu</span>
                  </div>
                  <div className="flex justify-between text-rose-600 font-black">
                    <span>Sở hữu đủ 4 Nhà Ga</span>
                    <span>200 Xu</span>
                  </div>
                  <div className="pt-2 border-t border-rose-100 text-[11px] text-slate-600 flex justify-between">
                    <span>Giá mua: {tile.price} Xu</span>
                    <span>Thế chấp: {tile.mortgageValue} Xu</span>
                  </div>
                </div>
              )}

              {tile.type === 'utility' && (
                <div className="space-y-2 text-xs font-bold text-slate-600">
                  <p>
                    • Sở hữu 1 Tiện Ích: Tiền thuê = <strong>4 × tổng điểm xúc xắc</strong>.
                  </p>
                  <p>
                    • Sở hữu cả 2 Tiện Ích (Điện Mặt Trời + Suối Khoáng): Tiền thuê ={' '}
                    <strong className="text-rose-600">10 × tổng điểm xúc xắc</strong>.
                  </p>
                  <div className="pt-2 border-t border-rose-100 text-[11px] text-slate-600 flex justify-between">
                    <span>Giá mua: {tile.price} Xu</span>
                    <span>Thế chấp: {tile.mortgageValue} Xu</span>
                  </div>
                </div>
              )}

              {/* Owner Management Actions */}
              {isOwner && (
                <div className="pt-2 border-t border-rose-100 space-y-2">
                  {tile.type === 'property' && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!buildCheck.ok}
                        title={buildCheck.reason}
                        aria-label={`${prop?.houses === 4 ? 'Nâng cấp khách sạn' : 'Xây nhà'} tại ${tile.name} giá ${tile.houseCost} Xu`}
                        onClick={() =>
                          onAction({ type: 'BUILD_HOUSE', playerId: actingPlayerId, tileIndex })
                        }
                        className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs disabled:opacity-40 flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Building2 aria-hidden="true" className="w-3.5 h-3.5" />
                        {prop?.houses === 4 ? 'Lên KS' : 'Xây nhà'} ({tile.houseCost}đ)
                      </button>

                      <button
                        type="button"
                        disabled={!sellCheck.ok}
                        title={sellCheck.reason}
                        aria-label={`Bán nhà tại ${tile.name}`}
                        onClick={() =>
                          onAction({ type: 'SELL_HOUSE', playerId: actingPlayerId, tileIndex })
                        }
                        className="py-2.5 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold text-xs disabled:opacity-40 flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Trash2 aria-hidden="true" className="w-3.5 h-3.5" />
                        Bán nhà (+{Math.floor((tile.houseCost ?? 0) / 2)}đ)
                      </button>
                    </div>
                  )}

                  {!prop?.mortgaged ? (
                    <button
                      type="button"
                      disabled={!mortgageCheck.ok}
                      title={mortgageCheck.reason}
                      aria-label={`Thế chấp ${tile.name} nhận ${tile.mortgageValue} Xu`}
                      onClick={() =>
                        onAction({ type: 'MORTGAGE_PROPERTY', playerId: actingPlayerId, tileIndex })
                      }
                      className="w-full py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs disabled:opacity-40 flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Landmark aria-hidden="true" className="w-3.5 h-3.5" />
                      Thế chấp nhận +{tile.mortgageValue} Xu
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!unmortgageCheck.ok}
                      title={unmortgageCheck.reason}
                      aria-label={`Chuộc lại ${tile.name} với giá ${getUnmortgageCost(tile)} Xu`}
                      onClick={() =>
                        onAction({ type: 'UNMORTGAGE_PROPERTY', playerId: actingPlayerId, tileIndex })
                      }
                      className="w-full py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs disabled:opacity-40 flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
                      Chuộc lại đất (-{getUnmortgageCost(tile)} Xu)
                    </button>
                  )}

                  {!buildCheck.ok && tile.type === 'property' && buildCheck.reason && (
                    <p className="text-[11px] font-semibold text-slate-600 text-center">
                      💡 {buildCheck.reason}
                    </p>
                  )}
                </div>
              )}
            </>
          ) : (
            <p className="text-sm font-semibold text-slate-600 leading-relaxed">
              {tile.type === 'go' && 'Mỗi lần đi qua hoặc dừng tại Khởi Hành, bạn nhận ngay +200 Xu quỹ du lịch!'}
              {tile.type === 'jail' && 'Đảo Hoang — ghé thăm thoải mái nếu chỉ đi ngang. Nếu bị kẹt đảo, hãy tung đôi, dùng thẻ miễn phí hoặc trả 50 Xu để thuê tàu về bờ.'}
              {tile.type === 'free_parking' && 'Trạm Dừng Chân — nghỉ ngơi miễn phí và nhận toàn bộ Quỹ Trạm Nghỉ tích lũy từ tiền thuế (nếu bật luật thưởng).'}
              {tile.type === 'go_to_jail' && 'Lỡ Chuyến Tàu! Đi thẳng ra Đảo Hoang (không nhận 200 Xu khi qua Khởi Hành).'}
              {tile.type === 'chance' && 'Thư Tình Bất Ngờ (Cơ Hội) — rút 1 lá bài ngẫu nhiên mang đến bất ngờ thú vị!'}
              {tile.type === 'community' && 'Hộp Quà Kỷ Niệm (Khí Vận) — mở hộp quà kỷ niệm với phần thưởng hoặc thử thách dễ thương.'}
              {tile.type === 'tax' && `Ô chi phí du lịch: thanh toán ${tile.taxAmount} Xu vào ngân hàng / quỹ Trạm Nghỉ.`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
