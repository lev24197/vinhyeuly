import {
  BAIL_AMOUNT,
  BOARD_TILES,
  COLOR_GROUP_META,
  getAvatarById,
  getCurrentPlayer,
  getPlayer,
  type MonopolyAction,
  type MonopolyState,
  type ReactionEvent,
} from '@couple-games/shared';
import {
  ArrowRight,
  Gavel,
  Handshake,
  Home,
  Sparkles,
  AlertTriangle,
  Dices,
} from 'lucide-react';

interface CenterPanelProps {
  state: MonopolyState;
  actingPlayerId: string;
  isMyTurn: boolean;
  isRollingVisual: boolean;
  floatingReactions: Array<ReactionEvent & { leftPct: number }>;
  onAction: (action: MonopolyAction) => void;
  onOpenTrade: () => void;
  onOpenManage: () => void;
  onInspectTile: (tileIndex: number) => void;
}

const PIP_MAP: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DieFace({ value, rolling }: { value: number; rolling: boolean }) {
  const pips = PIP_MAP[value] ?? PIP_MAP[1];
  return (
    <div
      className={`w-7 h-7 @sm:w-11 @sm:h-11 @md:w-14 @md:h-14 rounded-xl @sm:rounded-2xl bg-white border-2 border-rose-200 shadow-md @sm:shadow-lg shadow-rose-200/50 p-1 @sm:p-1.5 @md:p-2 grid grid-cols-3 grid-rows-3 gap-0.5 place-items-center ${
        rolling ? 'animate-dice-roll' : ''
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`w-1.5 h-1.5 @sm:w-2 @sm:h-2 @md:w-2.5 @md:h-2.5 rounded-full transition ${
            pips.includes(idx) ? 'bg-rose-500 shadow-xs' : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
}

export function CenterPanel({
  state,
  actingPlayerId,
  isMyTurn,
  isRollingVisual,
  floatingReactions,
  onAction,
  onOpenTrade,
  onOpenManage,
  onInspectTile,
}: CenterPanelProps) {
  const currentPlayer = getCurrentPlayer(state);
  const currentAvatar = getAvatarById(currentPlayer.avatarId);
  const dice = state.lastDice ?? [3, 4];
  const pendingTile =
    state.pendingTileIndex !== null ? BOARD_TILES[state.pendingTileIndex] : null;
  const pendingGroup = pendingTile?.group ? COLOR_GROUP_META[pendingTile.group] : null;

  const isMyDebt = state.phase === 'resolving_debt' && state.debt?.debtorId === actingPlayerId;
  const debtor = state.debt ? getPlayer(state, state.debt.debtorId) : null;
  const creditorName =
    state.debt?.creditorId === 'bank'
      ? 'Ngân hàng'
      : state.debt
      ? getPlayer(state, state.debt.creditorId)?.name ?? 'Đối phương'
      : '';

  return (
    <div
      style={{ gridColumn: '2 / 11', gridRow: '2 / 11' }}
      className="@container relative min-h-0 min-w-0 bg-gradient-to-br from-[#FFFDF9] via-[#FFF6F0] to-[#FFEFF3] p-1.5 @sm:p-2.5 @md:p-3.5 flex flex-col justify-between gap-1 @sm:gap-2 overflow-hidden"
    >
      {/* Decorative soft pattern */}
      <div className="absolute -top-12 -right-12 w-32 @sm:w-40 h-32 @sm:h-40 rounded-full bg-rose-200/25 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-12 -left-12 w-32 @sm:w-40 h-32 @sm:h-40 rounded-full bg-amber-200/25 blur-2xl pointer-events-none" />

      {/* Floating Emoji Reactions Layer */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
        {floatingReactions.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.leftPct}%`, bottom: '18%' }}
            className="absolute animate-float-reaction flex flex-col items-center"
          >
            <span className="text-2xl @sm:text-3xl @md:text-4xl drop-shadow-md">{r.emoji}</span>
            <span className="text-[9px] @sm:text-[10px] font-black px-1.5 @sm:px-2 py-0.5 rounded-full bg-white/90 text-rose-600 shadow-xs whitespace-nowrap">
              {r.senderName}
            </span>
          </div>
        ))}
      </div>

      {/* Top Bar: Title + Round + Free Parking Pot */}
      <div className="relative z-10 shrink-0 flex flex-wrap items-center justify-between gap-1">
        <div className="flex items-center gap-1 @sm:gap-1.5">
          <span className="hidden @sm:flex text-xs @md:text-sm font-black text-rose-500 items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            Hành Trình Yêu Thương
          </span>
          <span className="text-[9px] @sm:text-[11px] @md:text-xs font-extrabold px-1.5 @sm:px-2 py-0.5 rounded-full bg-white border border-rose-200 text-slate-600">
            Vòng {state.round}
            {state.settings.mode === 'quick' ? `/${state.settings.maxRounds}` : ''}
          </span>
        </div>

        {state.settings.freeParkingBonus && (
          <div className="text-[9px] @sm:text-[11px] @md:text-xs font-extrabold px-1.5 @sm:px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
            ☕ <span className="hidden @sm:inline">Quỹ Trạm Nghỉ: </span>
            {state.freeParkingPot.toLocaleString('vi-VN')} Xu
          </div>
        )}
      </div>

      {/* Center Action Showcase */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 @sm:gap-2.5 @md:gap-3 overflow-y-auto py-0.5">
        {/* Turn Pill */}
        <div
          className="inline-flex items-center gap-1.5 @sm:gap-2 px-2.5 py-0.5 @sm:px-3.5 @sm:py-1.5 rounded-full bg-white shadow-xs @sm:shadow-sm border-2 max-w-full"
          style={{ borderColor: currentPlayer.color }}
        >
          <span className="text-sm @sm:text-lg leading-none shrink-0">{currentAvatar.emoji}</span>
          <span className="text-[10px] @sm:text-xs @md:text-sm font-black text-[#2D1B2E] truncate">
            {currentPlayer.name}
            {currentPlayer.inJail && ' 🏝️'}
          </span>
          {state.mustRollAgain && !currentPlayer.inJail && (
            <span className="text-[9px] @sm:text-[10px] font-black px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 shrink-0">
              +1 lượt
            </span>
          )}
        </div>

        {/* Dice Tray */}
        <div className="flex items-center gap-2 @sm:gap-3 @md:gap-4">
          <DieFace value={dice[0]} rolling={isRollingVisual} />
          <DieFace value={dice[1]} rolling={isRollingVisual} />
        </div>

        {/* Contextual Action Controls */}
        <div className="w-full max-w-[230px] @sm:max-w-sm space-y-1.5 @sm:space-y-2">
          {/* PHASE: ROLLING */}
          {state.phase === 'rolling' && isMyTurn && (
            <div className="space-y-1.5 @sm:space-y-2">
              <button
                type="button"
                onClick={() => onAction({ type: 'ROLL_DICE', playerId: actingPlayerId })}
                className="w-full py-1.5 @sm:py-2.5 @md:py-3.5 px-3 @sm:px-5 rounded-xl @sm:rounded-2xl bg-gradient-to-r from-[#FF6B8B] to-[#FF8E72] text-white font-black text-[11px] @sm:text-sm @md:text-base shadow-md @sm:shadow-lg shadow-rose-300/60 hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-1.5 @sm:gap-2 cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5 @sm:w-5 @sm:h-5 shrink-0" />
                <span className="truncate">
                  {currentPlayer.inJail
                    ? `Tung Đôi (${currentPlayer.jailTurns + 1}/3)`
                    : state.mustRollAgain
                    ? 'Tung Tiếp! 🎲'
                    : 'Tung Xúc Xắc! 🎲'}
                </span>
              </button>

              {currentPlayer.inJail && (
                <div className="flex gap-1.5 @sm:gap-2">
                  <button
                    type="button"
                    disabled={currentPlayer.money < BAIL_AMOUNT}
                    onClick={() => onAction({ type: 'PAY_BAIL', playerId: actingPlayerId })}
                    className="flex-1 py-1 @sm:py-2 px-2 @sm:px-3 rounded-lg @sm:rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 font-extrabold text-[10px] @sm:text-xs disabled:opacity-45 transition cursor-pointer"
                  >
                    ⛵ {BAIL_AMOUNT} Xu
                  </button>
                  {currentPlayer.jailFreeCards > 0 && (
                    <button
                      type="button"
                      onClick={() => onAction({ type: 'USE_JAIL_CARD', playerId: actingPlayerId })}
                      className="flex-1 py-1 @sm:py-2 px-2 @sm:px-3 rounded-lg @sm:rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-extrabold text-[10px] @sm:text-xs transition cursor-pointer"
                    >
                      🚤 Miễn phí ({currentPlayer.jailFreeCards})
                    </button>
                  )}
                </div>
              )}

              <div className="hidden @sm:flex gap-2 justify-center">
                <button
                  type="button"
                  onClick={onOpenTrade}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-600 font-bold text-xs inline-flex items-center gap-1 transition cursor-pointer"
                >
                  <Handshake className="w-3.5 h-3.5" /> Giao dịch
                </button>
                <button
                  type="button"
                  onClick={onOpenManage}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-200 text-amber-700 font-bold text-xs inline-flex items-center gap-1 transition cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" /> Xây nhà / Đất
                </button>
              </div>
            </div>
          )}

          {/* PHASE: AWAITING BUY */}
          {state.phase === 'awaiting_buy' && pendingTile && isMyTurn && (
            <div className="bg-white/95 rounded-xl @sm:rounded-2xl p-1.5 @sm:p-3 border-2 border-rose-200 shadow-md space-y-1.5 @sm:space-y-2.5 animate-pop-in">
              <div className="flex items-center justify-between gap-1.5 @sm:gap-2">
                <button
                  type="button"
                  onClick={() => onInspectTile(pendingTile.index)}
                  className="flex items-center gap-1.5 @sm:gap-2 text-left min-w-0 cursor-pointer hover:opacity-80"
                >
                  <span className="text-base @sm:text-2xl shrink-0">{pendingTile.emoji}</span>
                  <div className="min-w-0">
                    <div className="font-black text-[11px] @sm:text-sm text-[#2D1B2E] flex items-center gap-1 truncate">
                      <span className="truncate">{pendingTile.name}</span>
                      {pendingGroup && (
                        <span
                          className="w-2.5 h-2.5 @sm:w-3 @sm:h-3 rounded-full inline-block shrink-0"
                          style={{ backgroundColor: pendingGroup.hex }}
                        />
                      )}
                    </div>
                    <div className="hidden @sm:block text-[11px] font-bold text-slate-400 truncate">
                      {pendingTile.subtitle}
                    </div>
                  </div>
                </button>
                <span className="text-xs @sm:text-base font-black text-rose-500 shrink-0">
                  {pendingTile.price} Xu
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 @sm:gap-2">
                <button
                  type="button"
                  disabled={currentPlayer.money < (pendingTile.price ?? 0)}
                  onClick={() => onAction({ type: 'BUY_PROPERTY', playerId: actingPlayerId })}
                  className="py-1.5 @sm:py-2.5 px-2 @sm:px-3 rounded-lg @sm:rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-[10px] @sm:text-xs @md:text-sm shadow-sm hover:brightness-105 disabled:opacity-45 transition cursor-pointer"
                >
                  🏡 Mua Ngay
                </button>
                <button
                  type="button"
                  onClick={() => onAction({ type: 'START_AUCTION', playerId: actingPlayerId })}
                  className="py-1.5 @sm:py-2.5 px-2 @sm:px-3 rounded-lg @sm:rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-800 font-black text-[10px] @sm:text-xs @md:text-sm transition inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Gavel className="w-3 h-3 @sm:w-3.5 @sm:h-3.5" />
                  {state.settings.auctionEnabled ? 'Đấu Giá' : 'Bỏ Qua'}
                </button>
              </div>
            </div>
          )}

          {/* PHASE: RESOLVING DEBT */}
          {state.phase === 'resolving_debt' && state.debt && debtor && (
            <div className="bg-red-50/95 rounded-xl @sm:rounded-2xl p-1.5 @sm:p-3 border-2 border-red-200 shadow-md space-y-1.5 @sm:space-y-2 animate-pop-in">
              <div className="flex items-start gap-1.5 @sm:gap-2 text-red-700">
                <AlertTriangle className="w-4 h-4 @sm:w-5 @sm:h-5 shrink-0 mt-0.5" />
                <div className="text-[10px] @sm:text-xs font-bold leading-snug">
                  <strong>{debtor.name}</strong> trả{' '}
                  <strong>{state.debt.amount.toLocaleString('vi-VN')} Xu</strong> cho{' '}
                  <strong>{creditorName}</strong> ({state.debt.reason}). Có{' '}
                  <strong>{debtor.money.toLocaleString('vi-VN')} Xu</strong>.
                </div>
              </div>

              {isMyDebt && (
                <div className="space-y-1 @sm:space-y-1.5">
                  <div className="grid grid-cols-2 gap-1.5 @sm:gap-2">
                    <button
                      type="button"
                      disabled={debtor.money < state.debt.amount}
                      onClick={() => onAction({ type: 'PAY_DEBT', playerId: actingPlayerId })}
                      className="py-1.5 @sm:py-2 rounded-lg @sm:rounded-xl bg-emerald-500 text-white font-black text-[10px] @sm:text-xs disabled:opacity-45 hover:brightness-105 transition cursor-pointer"
                    >
                      ✅ Trả Nợ
                    </button>
                    <button
                      type="button"
                      onClick={onOpenManage}
                      className="py-1.5 @sm:py-2 rounded-lg @sm:rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-800 font-black text-[10px] @sm:text-xs transition cursor-pointer"
                    >
                      🏦 Xoay Vốn
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAction({ type: 'DECLARE_BANKRUPTCY', playerId: actingPlayerId })}
                    className="w-full py-1 @sm:py-1.5 rounded-lg @sm:rounded-xl bg-white border border-red-200 text-red-500 hover:bg-red-100 font-extrabold text-[10px] @sm:text-[11px] transition cursor-pointer"
                  >
                    💔 Tuyên Bố Phá Sản
                  </button>
                </div>
              )}
            </div>
          )}

          {/* PHASE: TURN END */}
          {state.phase === 'turn_end' && isMyTurn && (
            <div className="space-y-1.5 @sm:space-y-2">
              <button
                type="button"
                onClick={() => onAction({ type: 'END_TURN', playerId: actingPlayerId })}
                className="w-full py-1.5 @sm:py-2.5 @md:py-3 px-3 @sm:px-5 rounded-xl @sm:rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-black text-[11px] @sm:text-sm @md:text-base shadow-md @sm:shadow-lg shadow-emerald-200 hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-1.5 @sm:gap-2 cursor-pointer"
              >
                Kết Thúc Lượt
                <ArrowRight className="w-3.5 h-3.5 @sm:w-4 @sm:h-4" />
              </button>
              <div className="hidden @sm:flex gap-2 justify-center">
                <button
                  type="button"
                  onClick={onOpenTrade}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-600 font-bold text-xs inline-flex items-center gap-1 transition cursor-pointer"
                >
                  <Handshake className="w-3.5 h-3.5" /> Giao dịch
                </button>
                <button
                  type="button"
                  onClick={onOpenManage}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-200 text-amber-700 font-bold text-xs inline-flex items-center gap-1 transition cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" /> Xây nhà / Thế chấp
                </button>
              </div>
            </div>
          )}

          {/* WAITING FOR PARTNER OR BOT */}
          {!isMyTurn && state.phase !== 'resolving_debt' && state.phase !== 'auction' && state.phase !== 'game_over' && (
            <div className="text-center py-1 @sm:py-2 px-2.5 @sm:px-4 rounded-xl @sm:rounded-2xl bg-white/80 border border-rose-100 text-[10px] @sm:text-xs @md:text-sm font-bold text-slate-500 truncate">
              {currentPlayer.isBot
                ? `🤖 ${currentPlayer.name} đang đi...`
                : `⏳ Chờ ${currentPlayer.name}...`}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Mini Activity Ticker */}
      <div className="relative z-10 shrink-0 bg-white/85 backdrop-blur-xs rounded-xl @sm:rounded-2xl p-1 @sm:p-2 border border-rose-100 space-y-0.5">
        {state.logs.slice(0, 2).map((log, i) => (
          <div
            key={log.id}
            className={`text-[9px] @sm:text-[11px] font-bold truncate ${
              i === 0 ? 'text-[#2D1B2E]' : 'hidden @sm:block text-slate-400'
            }`}
          >
            <span className="mr-1 @sm:mr-1.5">{log.emoji}</span>
            {log.message}
          </div>
        ))}
      </div>
    </div>
  );
}
