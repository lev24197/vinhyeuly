import {
  COLOR_GROUP_META,
  getAvatarById,
  type BoardTile as BoardTileType,
  type MonopolyPlayer,
  type PropertyState,
} from '@couple-games/shared';

type EdgeSide = 'bottom' | 'left' | 'top' | 'right' | 'corner';

interface BoardTileProps {
  tile: BoardTileType;
  side: EdgeSide;
  gridRow: number;
  gridCol: number;
  property?: PropertyState;
  owner?: MonopolyPlayer;
  playersHere: MonopolyPlayer[];
  isHighlighted: boolean;
  isAnimatedLanding: boolean;
  onSelect: (tileIndex: number) => void;
}

export function BoardTile({
  tile,
  side,
  gridRow,
  gridCol,
  property,
  owner,
  playersHere,
  isHighlighted,
  isAnimatedLanding,
  onSelect,
}: BoardTileProps) {
  const groupMeta = tile.group ? COLOR_GROUP_META[tile.group] : null;
  const isCorner = side === 'corner';
  const mortgaged = property?.mortgaged ?? false;
  const houses = property?.houses ?? 0;

  const renderHousePips = () => {
    if (houses === 0) return null;
    if (houses === 5) {
      return (
        <span className="text-[10px] leading-none drop-shadow-xs" title="Khách sạn">
          🏨
        </span>
      );
    }
    return (
      <div className="flex items-center justify-center gap-0.5 flex-wrap">
        {Array.from({ length: houses }).map((_, i) => (
          <span
            key={i}
            className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-[2px] bg-white border border-emerald-700 shadow-xs"
            title={`${houses} nhà`}
          />
        ))}
      </div>
    );
  };

  const colorBarPositionClass =
    side === 'bottom'
      ? 'top-0 left-0 right-0 h-2.5 sm:h-3 [@media(max-height:460px)]:h-1.5 flex-row'
      : side === 'top'
      ? 'bottom-0 left-0 right-0 h-2.5 sm:h-3 [@media(max-height:460px)]:h-1.5 flex-row'
      : side === 'left'
      ? 'top-0 bottom-0 right-0 w-2.5 sm:w-3 [@media(max-height:460px)]:w-1.5 flex-col'
      : 'top-0 bottom-0 left-0 w-2.5 sm:w-3 [@media(max-height:460px)]:w-1.5 flex-col';

  const contentPaddingClass =
    !groupMeta
      ? 'p-0.5 [@media(max-height:460px)]:p-[1px]'
      : side === 'bottom'
      ? 'pt-2.5 sm:pt-3 [@media(max-height:460px)]:pt-1.5 px-0.5 pb-0.5 [@media(max-height:460px)]:pb-0'
      : side === 'top'
      ? 'pb-2.5 sm:pb-3 [@media(max-height:460px)]:pb-1.5 px-0.5 pt-0.5 [@media(max-height:460px)]:pt-0'
      : side === 'left'
      ? 'pr-2.5 sm:pr-3 [@media(max-height:460px)]:pr-1.5 pl-0.5 py-0.5 [@media(max-height:460px)]:py-0'
      : 'pl-2.5 sm:pl-3 [@media(max-height:460px)]:pl-1.5 pr-0.5 py-0.5 [@media(max-height:460px)]:py-0';

  const cornerBg =
    tile.type === 'go'
      ? 'bg-gradient-to-br from-rose-100 to-amber-100'
      : tile.type === 'jail'
      ? 'bg-gradient-to-br from-sky-100 to-amber-50'
      : tile.type === 'free_parking'
      ? 'bg-gradient-to-br from-emerald-100 to-teal-50'
      : 'bg-gradient-to-br from-red-100 to-orange-100';

  const specialBg =
    tile.type === 'chance'
      ? 'bg-rose-50/90'
      : tile.type === 'community'
      ? 'bg-amber-50/90'
      : tile.type === 'tax'
      ? 'bg-purple-50/80'
      : 'bg-white/95';

  return (
    <button
      type="button"
      onClick={() => onSelect(tile.index)}
      style={{
        gridRow,
        gridColumn: gridCol,
        boxShadow: isHighlighted
          ? 'inset 0 0 0 2.5px #FF6B8B, 0 0 12px rgba(255,107,139,0.45)'
          : owner
          ? `inset 0 0 0 2px ${owner.color}55`
          : undefined,
      }}
      className={`relative min-h-0 min-w-0 border border-rose-200/90 flex flex-col items-center justify-between text-center select-none overflow-hidden transition hover:z-10 hover:brightness-[0.98] cursor-pointer ${
        isCorner ? cornerBg : specialBg
      } ${mortgaged ? 'mortgaged-pattern opacity-80' : ''} ${contentPaddingClass}`}
      title={`${tile.name}${tile.subtitle ? ` — ${tile.subtitle}` : ''}${tile.price ? ` (${tile.price} Xu)` : ''}`}
    >
      {/* Color Group Strip + Houses */}
      {groupMeta && (
        <div
          className={`absolute flex items-center justify-center ${colorBarPositionClass}`}
          style={{ backgroundColor: groupMeta.hex }}
        >
          {renderHousePips()}
        </div>
      )}

      {/* Owner Indicator Ribbon */}
      {owner && (
        <div
          className="absolute top-0.5 left-0.5 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border border-white shadow-xs z-10 flex items-center justify-center"
          style={{ backgroundColor: owner.color }}
          title={`Thuộc sở hữu: ${owner.name}`}
        />
      )}

      {/* Tile Content */}
      <div className="flex-1 flex flex-col items-center justify-center w-full min-h-0 leading-none gap-0.5 [@media(max-height:460px)]:gap-0">
        <span
          className={
            isCorner
              ? 'text-base sm:text-xl [@media(max-height:460px)]:text-[11px] leading-none'
              : 'text-xs sm:text-sm [@media(max-height:460px)]:text-[9px] leading-none'
          }
        >
          {tile.emoji}
        </span>
        <span
          className={`font-extrabold text-[#2D1B2E] line-clamp-2 px-0.5 leading-[1.08] [@media(max-height:460px)]:leading-[1.02] [@media(max-height:460px)]:px-0 ${
            isCorner
              ? 'text-[8.5px] sm:text-[10px] [@media(max-height:460px)]:text-[6.5px]'
              : 'text-[7px] sm:text-[8.5px] [@media(max-height:460px)]:text-[5.5px]'
          }`}
        >
          {tile.name}
        </span>
        {tile.price && (
          <span className="text-[6.5px] sm:text-[8px] [@media(max-height:460px)]:text-[5px] font-black text-rose-500/90 leading-none">
            {mortgaged ? 'THẾ CHẤP' : `${tile.price}đ`}
          </span>
        )}
        {tile.taxAmount && (
          <span className="text-[6.5px] sm:text-[8px] [@media(max-height:460px)]:text-[5px] font-black text-purple-600 leading-none">
            -{tile.taxAmount}đ
          </span>
        )}
        {isCorner && tile.subtitle && (
          <span className="hidden sm:block [@media(max-height:460px)]:hidden text-[7.5px] font-bold text-slate-500 leading-tight line-clamp-1">
            {tile.subtitle}
          </span>
        )}
      </div>

      {/* Player Pawns on this Tile */}
      {playersHere.length > 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20 p-0.5">
          <div className="flex flex-wrap items-center justify-center gap-0.5 max-w-full">
            {playersHere.map((p) => {
              const av = getAvatarById(p.avatarId);
              return (
                <div
                  key={p.id}
                  className={`w-5 h-5 sm:w-7 sm:h-7 [@media(max-height:460px)]:w-4 [@media(max-height:460px)]:h-4 rounded-full flex items-center justify-center text-xs sm:text-base [@media(max-height:460px)]:text-[9px] shadow-md border-2 [@media(max-height:460px)]:border border-white ${
                    isAnimatedLanding ? 'animate-token-hop' : ''
                  }`}
                  style={{
                    backgroundColor: p.color,
                    boxShadow: `0 2px 6px ${p.color}88`,
                  }}
                >
                  <span className="leading-none">{av.emoji}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </button>
  );
}
