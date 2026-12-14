import {
  BOARD_TILES,
  COLOR_GROUP_META,
  calculatePlayerNetWorth,
  getAvatarById,
  getCurrentPlayer,
  getPlayerOwnedTiles,
  type MonopolyState,
  type RoomPlayer,
} from '@couple-games/shared';
import { Crown, ShieldAlert, Ticket } from 'lucide-react';

interface PlayerSidebarProps {
  state: MonopolyState;
  roomPlayers: RoomPlayer[];
  actingPlayerId: string;
  onSelectTile: (tileIndex: number) => void;
}

export function PlayerSidebar({
  state,
  roomPlayers,
  actingPlayerId,
  onSelectTile,
}: PlayerSidebarProps) {
  const current = getCurrentPlayer(state);

  return (
    <div className="space-y-2.5">
      {state.players.map((p) => {
        const av = getAvatarById(p.avatarId);
        const roomP = roomPlayers.find((rp) => rp.id === p.id);
        const isCurrent = current.id === p.id && state.phase !== 'game_over';
        const isMe = p.id === actingPlayerId;
        const ownedTiles = getPlayerOwnedTiles(state, p.id);
        const netWorth = calculatePlayerNetWorth(state, p.id);

        return (
          <div
            key={p.id}
            className={`rounded-2xl p-3 bg-white border-2 transition ${
              p.bankrupt
                ? 'opacity-50 grayscale border-slate-200'
                : isCurrent
                ? 'shadow-md'
                : 'border-rose-100'
            }`}
            style={
              isCurrent && !p.bankrupt
                ? { borderColor: p.color, boxShadow: `0 6px 18px ${p.color}25` }
                : undefined
            }
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-xl shrink-0 border-2"
                  style={{ backgroundColor: av.bgColor, borderColor: p.color }}
                >
                  {av.emoji}
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-[#2D1B2E] flex items-center gap-1 truncate">
                    {p.name}
                    {isMe && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-600">
                        Bạn
                      </span>
                    )}
                    {isCurrent && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                  </div>
                  <div className="text-[11px] font-bold text-slate-400 flex items-center gap-2">
                    <span>Tổng TS: {netWorth.toLocaleString('vi-VN')} Xu</span>
                    {!p.isBot && roomP && !roomP.connected && (
                      <span className="text-amber-500">• Đang nối lại</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-black text-base text-rose-600">
                  {p.money.toLocaleString('vi-VN')}
                  <span className="text-[10px] font-bold ml-0.5">Xu</span>
                </div>
                <div className="flex items-center justify-end gap-1">
                  {p.inJail && (
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-700 inline-flex items-center gap-0.5">
                      <ShieldAlert className="w-2.5 h-2.5" /> Đảo Hoang
                    </span>
                  )}
                  {p.jailFreeCards > 0 && (
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 inline-flex items-center gap-0.5">
                      <Ticket className="w-2.5 h-2.5" /> x{p.jailFreeCards}
                    </span>
                  )}
                  {p.bankrupt && (
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-slate-200 text-slate-600">
                      Phá sản
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Owned Property Chips */}
            {ownedTiles.length > 0 && (
              <div className="mt-2 pt-2 border-t border-rose-50 flex flex-wrap gap-1">
                {ownedTiles.map((idx) => {
                  const tile = BOARD_TILES[idx];
                  const prop = state.properties[idx];
                  const bg = tile.group ? COLOR_GROUP_META[tile.group].hex : '#64748B';
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onSelectTile(idx)}
                      title={`${tile.name}${prop.mortgaged ? ' (Thế chấp)' : ''}${
                        prop.houses > 0 ? ` — ${prop.houses === 5 ? 'Khách sạn' : `${prop.houses} nhà`}` : ''
                      }`}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[10px] font-extrabold border transition hover:scale-105 cursor-pointer ${
                        prop.mortgaged
                          ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                          : 'bg-[#FFF9F5] text-[#2D1B2E] border-rose-100'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: bg }}
                      />
                      <span className="truncate max-w-[74px]">{tile.name}</span>
                      {prop.houses > 0 && (
                        <span className="text-[9px]">
                          {prop.houses === 5 ? '🏨' : `🏠${prop.houses}`}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
