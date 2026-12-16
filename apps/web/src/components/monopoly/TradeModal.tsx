import { useEffect, useState } from 'react';
import {
  BOARD_TILES,
  COLOR_GROUP_META,
  getAvatarById,
  getGroupTiles,
  getPlayer,
  getPlayerOwnedTiles,
  type MonopolyAction,
  type MonopolyState,
} from '@couple-games/shared';
import { ArrowLeftRight, Check, X } from 'lucide-react';

interface TradeModalProps {
  state: MonopolyState;
  actingPlayerId: string;
  onAction: (action: MonopolyAction) => void;
  onClose: () => void;
}

export function TradeModal({ state, actingPlayerId, onAction, onClose }: TradeModalProps) {
  const me = getPlayer(state, actingPlayerId);
  const partners = state.players.filter((p) => p.id !== actingPlayerId && !p.bankrupt);

  const [targetId, setTargetId] = useState(partners[0]?.id ?? '');
  const [offerMoney, setOfferMoney] = useState(0);
  const [requestMoney, setRequestMoney] = useState(0);
  const [offerTiles, setOfferTiles] = useState<number[]>([]);
  const [requestTiles, setRequestTiles] = useState<number[]>([]);
  const [offerJailCards, setOfferJailCards] = useState(0);
  const [requestJailCards, setRequestJailCards] = useState(0);
  const [note, setNote] = useState('');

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

  if (!me || partners.length === 0) return null;
  const target = getPlayer(state, targetId) ?? partners[0];

  const isTradeableTile = (idx: number): boolean => {
    const tile = BOARD_TILES[idx];
    if (!tile?.group) return true;
    return !getGroupTiles(tile.group).some((gIdx) => (state.properties[gIdx]?.houses ?? 0) > 0);
  };

  const myTiles = getPlayerOwnedTiles(state, me.id).filter(isTradeableTile);
  const targetTiles = getPlayerOwnedTiles(state, target.id).filter(isTradeableTile);

  const toggle = (list: number[], setList: (v: number[]) => void, idx: number) => {
    setList(list.includes(idx) ? list.filter((x) => x !== idx) : [...list, idx]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAction({
      type: 'PROPOSE_TRADE',
      playerId: actingPlayerId,
      toPlayerId: target.id,
      offerMoney,
      requestMoney,
      offerTiles,
      requestTiles,
      offerJailCards,
      requestJailCards,
      note,
    });
    onClose();
  };

  const canSend =
    offerMoney > 0 ||
    requestMoney > 0 ||
    offerTiles.length > 0 ||
    requestTiles.length > 0 ||
    offerJailCards > 0 ||
    requestJailCards > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2D1B2E]/72 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Đề nghị trao đổi tài sản"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[92dvh] flex flex-col shadow-2xl border-2 border-rose-200 overflow-hidden animate-pop-in"
      >
        <div className="bg-gradient-to-r from-[#FF6B8B] to-[#FF9A76] px-4 py-3 sm:px-5 sm:py-4 [@media(max-height:500px)]:py-2.5 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="font-black text-base sm:text-lg flex items-center gap-2 truncate">
              <ArrowLeftRight aria-hidden="true" className="w-5 h-5 shrink-0" />
              <span className="truncate">Đề Nghị Trao Đổi Tài Sản</span>
            </h3>
            <p className="text-[11px] sm:text-xs font-semibold text-rose-50">
              Thương lượng đổi đất, Xu hoặc thẻ rời Đảo Hoang với người thương 💕
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng đề nghị trao đổi"
            title="Đóng"
            className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30 cursor-pointer shrink-0"
          >
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 [@media(max-height:500px)]:p-3.5 space-y-3.5">
          {partners.length > 1 && (
            <div role="group" aria-label="Chọn đối phương để trao đổi" className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-slate-600">Trao đổi với:</span>
              {partners.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={target.id === p.id}
                  aria-label={`Chọn trao đổi với ${p.name}`}
                  onClick={() => {
                    setTargetId(p.id);
                    setRequestTiles([]);
                    setRequestMoney(0);
                    setRequestJailCards(0);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                    target.id === p.id
                      ? 'border-rose-400 bg-rose-50 text-rose-700'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {getAvatarById(p.avatarId).emoji} {p.name}
                </button>
              ))}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            {/* Left: Your offer */}
            <div className="p-4 rounded-2xl bg-[#FFF8F3] border border-rose-200 space-y-3">
              <div className="font-black text-sm text-rose-600">
                {getAvatarById(me.avatarId).emoji} Bạn đưa ra ({me.name})
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 flex justify-between">
                  <span>Tiền Xu:</span>
                  <span className="text-rose-600 font-black">{offerMoney} / {me.money} Xu</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={me.money}
                  step={10}
                  value={offerMoney}
                  aria-label="Số tiền Xu bạn đưa ra"
                  onChange={(e) => setOfferMoney(Number(e.target.value))}
                  className="w-full accent-rose-500 mt-1"
                />
              </div>

              {me.jailFreeCards > 0 && (
                <label className="flex items-center justify-between text-xs font-bold bg-white p-2 rounded-xl border border-rose-100">
                  <span>🚤 Thẻ miễn phí rời đảo (có {me.jailFreeCards})</span>
                  <input
                    type="checkbox"
                    checked={offerJailCards > 0}
                    onChange={(e) => setOfferJailCards(e.target.checked ? 1 : 0)}
                    className="accent-rose-500"
                  />
                </label>
              )}

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-500">Đất bạn chọn gửi ({offerTiles.length}):</div>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {myTiles.length === 0 ? (
                    <span className="text-[11px] text-slate-400">Chưa có đất trống nhà để đổi</span>
                  ) : (
                    myTiles.map((idx) => {
                      const tile = BOARD_TILES[idx];
                      const selected = offerTiles.includes(idx);
                      const color = tile.group ? COLOR_GROUP_META[tile.group].hex : '#64748B';
                      return (
                        <button
                          key={idx}
                          type="button"
                          aria-pressed={selected}
                          aria-label={selected ? `Bỏ chọn đưa ${tile.name}` : `Chọn đưa ${tile.name}`}
                          onClick={() => toggle(offerTiles, setOfferTiles, idx)}
                          className={`px-2 py-1 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1 transition cursor-pointer ${
                            selected
                              ? 'border-rose-500 bg-rose-100 text-rose-700'
                              : 'border-rose-100 bg-white text-slate-700'
                          }`}
                        >
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                          {tile.name}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Right: Partner's side */}
            <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200 space-y-3">
              <div className="font-black text-sm text-sky-700">
                {getAvatarById(target.avatarId).emoji} Bạn muốn nhận ({target.name})
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 flex justify-between">
                  <span>Tiền Xu:</span>
                  <span className="text-sky-700 font-black">{requestMoney} / {target.money} Xu</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={target.money}
                  step={10}
                  value={requestMoney}
                  aria-label={`Số tiền Xu bạn muốn nhận từ ${target.name}`}
                  onChange={(e) => setRequestMoney(Number(e.target.value))}
                  className="w-full accent-sky-500 mt-1"
                />
              </div>

              {target.jailFreeCards > 0 && (
                <label className="flex items-center justify-between text-xs font-bold bg-white p-2 rounded-xl border border-sky-100">
                  <span>🚤 Thẻ miễn phí rời đảo (có {target.jailFreeCards})</span>
                  <input
                    type="checkbox"
                    checked={requestJailCards > 0}
                    onChange={(e) => setRequestJailCards(e.target.checked ? 1 : 0)}
                    className="accent-sky-500"
                  />
                </label>
              )}

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-500">Đất bạn muốn nhận ({requestTiles.length}):</div>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {targetTiles.length === 0 ? (
                    <span className="text-[11px] text-slate-400">Đối phương chưa có đất trống nhà</span>
                  ) : (
                    targetTiles.map((idx) => {
                      const tile = BOARD_TILES[idx];
                      const selected = requestTiles.includes(idx);
                      const color = tile.group ? COLOR_GROUP_META[tile.group].hex : '#64748B';
                      return (
                        <button
                          key={idx}
                          type="button"
                          aria-pressed={selected}
                          aria-label={selected ? `Bỏ chọn nhận ${tile.name}` : `Chọn muốn nhận ${tile.name}`}
                          onClick={() => toggle(requestTiles, setRequestTiles, idx)}
                          className={`px-2 py-1 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1 transition cursor-pointer ${
                            selected
                              ? 'border-sky-500 bg-sky-100 text-sky-800'
                              : 'border-sky-100 bg-white text-slate-700'
                          }`}
                        >
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                          {tile.name}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            aria-label="Lời nhắn năn nỉ gửi kèm đề nghị trao đổi"
            placeholder="Lời nhắn năn nỉ dễ thương (tùy chọn, vd: Đổi Đà Lạt cho em đi anh 💕)..."
            maxLength={120}
            className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF8F3] border border-rose-200 text-xs font-bold text-[#2D1B2E] focus:outline-none focus:border-rose-400"
          />

          <button
            type="submit"
            disabled={!canSend}
            aria-label={`Gửi đề nghị giao dịch tới ${target.name}`}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-sm shadow-md disabled:opacity-45 hover:brightness-105 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check aria-hidden="true" className="w-4 h-4" />
            Gửi Đề Nghị Giao Dịch 💕
          </button>
        </div>
      </form>
    </div>
  );
}

interface IncomingTradeBannerProps {
  state: MonopolyState;
  actingPlayerId: string;
  onAction: (action: MonopolyAction) => void;
}

export function IncomingTradeBanner({
  state,
  actingPlayerId,
  onAction,
}: IncomingTradeBannerProps) {
  const trade = state.pendingTrade;
  if (!trade) return null;

  const from = getPlayer(state, trade.fromPlayerId);
  const to = getPlayer(state, trade.toPlayerId);
  if (!from || !to) return null;

  const isRecipient = trade.toPlayerId === actingPlayerId;
  const isSender = trade.fromPlayerId === actingPlayerId;

  const formatSide = (money: number, tiles: number[], jailCards: number) => {
    const parts: string[] = [];
    if (money > 0) parts.push(`${money} Xu`);
    if (tiles.length > 0) parts.push(tiles.map((i) => BOARD_TILES[i].name).join(', '));
    if (jailCards > 0) parts.push(`${jailCards} thẻ rời đảo`);
    return parts.length > 0 ? parts.join(' + ') : 'Không có';
  };

  return (
    <div className="bg-gradient-to-r from-rose-50 to-amber-50 border-2 border-rose-300 rounded-2xl p-3.5 shadow-md space-y-2 animate-pop-in">
      <div className="flex items-center justify-between gap-2">
        <div className="font-black text-xs sm:text-sm text-rose-700">
          🤝 Giao dịch: {from.name} ⇄ {to.name}
        </div>
        {isSender && (
          <button
            type="button"
            aria-label="Rút lại đề nghị giao dịch"
            onClick={() => onAction({ type: 'CANCEL_TRADE', playerId: actingPlayerId })}
            className="text-[11px] font-extrabold text-slate-600 hover:text-red-600 underline cursor-pointer"
          >
            Rút lại
          </button>
        )}
      </div>

      <div className="text-xs font-bold text-slate-700 space-y-0.5">
        <div>
          • <strong>{from.name}</strong> đưa: {formatSide(trade.offerMoney, trade.offerTiles, trade.offerJailCards)}
        </div>
        <div>
          • <strong>{to.name}</strong> đưa: {formatSide(trade.requestMoney, trade.requestTiles, trade.requestJailCards)}
        </div>
        {trade.note && (
          <div className="italic text-rose-600 pt-0.5">“{trade.note}”</div>
        )}
      </div>

      {isRecipient && (
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            aria-label={`Đồng ý giao dịch với ${from.name}`}
            onClick={() => onAction({ type: 'ACCEPT_TRADE', playerId: actingPlayerId })}
            className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer"
          >
            💞 Đồng Ý Giao Dịch
          </button>
          <button
            type="button"
            aria-label={`Từ chối giao dịch của ${from.name}`}
            onClick={() => onAction({ type: 'REJECT_TRADE', playerId: actingPlayerId })}
            className="flex-1 py-2 rounded-xl bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 font-black text-xs cursor-pointer"
          >
            🙅 Từ Chối
          </button>
        </div>
      )}
    </div>
  );
}
