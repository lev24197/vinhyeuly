import {
  BOARD_TILES,
  COLOR_GROUP_META,
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canUnmortgageProperty,
  getPlayerOwnedTiles,
  getUnmortgageCost,
  type MonopolyAction,
  type MonopolyState,
} from '@couple-games/shared';
import { Building2, Landmark, RotateCcw, Trash2, X } from 'lucide-react';

interface ManagePropertiesModalProps {
  state: MonopolyState;
  actingPlayerId: string;
  onAction: (action: MonopolyAction) => void;
  onClose: () => void;
}

export function ManagePropertiesModal({
  state,
  actingPlayerId,
  onAction,
  onClose,
}: ManagePropertiesModalProps) {
  const owned = getPlayerOwnedTiles(state, actingPlayerId);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2D1B2E]/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-xl w-full max-h-[82vh] flex flex-col shadow-2xl border-2 border-rose-200 overflow-hidden animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#FF6B8B] to-[#FF9A76] px-5 py-4 text-white flex items-center justify-between">
          <div>
            <h3 className="font-black text-lg">🏗️ Quản Lý Bất Động Sản Của Bạn</h3>
            <p className="text-xs font-semibold text-rose-50">
              Xây nhà/khách sạn khi đủ bộ màu, bán nhà hoặc thế chấp xoay vốn nhanh
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {owned.length === 0 ? (
            <div className="py-12 text-center text-sm font-bold text-slate-400">
              Bạn chưa sở hữu địa điểm nào. Hãy tung xúc xắc và sưu tầm các điểm du lịch Việt Nam nhé! 🏝️
            </div>
          ) : (
            owned.map((idx) => {
              const tile = BOARD_TILES[idx];
              const prop = state.properties[idx];
              const group = tile.group ? COLOR_GROUP_META[tile.group] : null;
              const build = canBuildHouse(state, actingPlayerId, idx);
              const sell = canSellHouse(state, actingPlayerId, idx);
              const mort = canMortgageProperty(state, actingPlayerId, idx);
              const unmort = canUnmortgageProperty(state, actingPlayerId, idx);

              return (
                <div
                  key={idx}
                  className="p-3 rounded-2xl border border-rose-100 bg-[#FFFDFB] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-10 rounded-full shrink-0"
                      style={{ backgroundColor: group?.hex ?? '#64748B' }}
                    />
                    <span className="text-2xl">{tile.emoji}</span>
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#2D1B2E] flex items-center gap-1.5">
                        {tile.name}
                        {prop.mortgaged && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                            Thế chấp
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold text-slate-400">
                        {prop.houses === 5
                          ? '🏨 Khách sạn'
                          : prop.houses > 0
                          ? `🏠 ${prop.houses} nhà`
                          : group
                          ? group.name
                          : tile.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {tile.type === 'property' && (
                      <>
                        <button
                          type="button"
                          disabled={!build.ok}
                          title={build.reason}
                          onClick={() =>
                            onAction({ type: 'BUILD_HOUSE', playerId: actingPlayerId, tileIndex: idx })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-500 text-white font-extrabold text-[11px] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Building2 className="w-3 h-3" /> +{tile.houseCost}đ
                        </button>
                        <button
                          type="button"
                          disabled={!sell.ok}
                          title={sell.reason}
                          onClick={() =>
                            onAction({ type: 'SELL_HOUSE', playerId: actingPlayerId, tileIndex: idx })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-800 font-extrabold text-[11px] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> Bán
                        </button>
                      </>
                    )}

                    {!prop.mortgaged ? (
                      <button
                        type="button"
                        disabled={!mort.ok}
                        title={mort.reason}
                        onClick={() =>
                          onAction({ type: 'MORTGAGE_PROPERTY', playerId: actingPlayerId, tileIndex: idx })
                        }
                        className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-extrabold text-[11px] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Landmark className="w-3 h-3" /> Cầm +{tile.mortgageValue}đ
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!unmort.ok}
                        title={unmort.reason}
                        onClick={() =>
                          onAction({ type: 'UNMORTGAGE_PROPERTY', playerId: actingPlayerId, tileIndex: idx })
                        }
                        className="px-2.5 py-1.5 rounded-xl bg-rose-500 text-white font-extrabold text-[11px] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Chuộc -{getUnmortgageCost(tile)}đ
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
