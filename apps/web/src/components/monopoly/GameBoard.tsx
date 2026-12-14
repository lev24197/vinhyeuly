import {
  BOARD_TILES,
  getCurrentPlayer,
  type MonopolyAction,
  type MonopolyState,
  type ReactionEvent,
} from '@couple-games/shared';
import { BoardTile } from './BoardTile';
import { CenterPanel } from './CenterPanel';

interface GameBoardProps {
  state: MonopolyState;
  actingPlayerId: string;
  isMyTurn: boolean;
  isRollingVisual: boolean;
  animatedPositions: Record<string, number>;
  floatingReactions: Array<ReactionEvent & { leftPct: number }>;
  onAction: (action: MonopolyAction) => void;
  onSelectTile: (tileIndex: number) => void;
  onOpenTrade: () => void;
  onOpenManage: () => void;
}

function getTilePlacement(index: number): {
  row: number;
  col: number;
  side: 'bottom' | 'left' | 'top' | 'right' | 'corner';
} {
  if (index === 0) return { row: 11, col: 11, side: 'corner' };
  if (index > 0 && index < 10) return { row: 11, col: 11 - index, side: 'bottom' };
  if (index === 10) return { row: 11, col: 1, side: 'corner' };
  if (index > 10 && index < 20) return { row: 11 - (index - 10), col: 1, side: 'left' };
  if (index === 20) return { row: 1, col: 1, side: 'corner' };
  if (index > 20 && index < 30) return { row: 1, col: 1 + (index - 20), side: 'top' };
  if (index === 30) return { row: 1, col: 11, side: 'corner' };
  return { row: 1 + (index - 30), col: 11, side: 'right' };
}

export function GameBoard({
  state,
  actingPlayerId,
  isMyTurn,
  isRollingVisual,
  animatedPositions,
  floatingReactions,
  onAction,
  onSelectTile,
  onOpenTrade,
  onOpenManage,
}: GameBoardProps) {
  const currentPlayer = getCurrentPlayer(state);
  const activeTileIndex =
    state.pendingTileIndex ?? animatedPositions[currentPlayer.id] ?? currentPlayer.position;

  return (
    <div className="monopoly-board-square h-full aspect-square max-w-full max-h-full mx-auto bg-[#FFF3EB] p-0.5 lg:p-1.5 rounded-2xl lg:rounded-3xl shadow-xl lg:shadow-2xl shadow-rose-200/60 border-2 lg:border-4 border-white">
      <div
        className="w-full h-full grid rounded-xl lg:rounded-2xl overflow-hidden border border-rose-200"
        style={{
          gridTemplateColumns: 'minmax(0, 1.38fr) repeat(9, minmax(0, 1fr)) minmax(0, 1.38fr)',
          gridTemplateRows: 'minmax(0, 1.38fr) repeat(9, minmax(0, 1fr)) minmax(0, 1.38fr)',
        }}
      >
        {BOARD_TILES.map((tile) => {
          const { row, col, side } = getTilePlacement(tile.index);
          const property = state.properties[tile.index];
          const owner = property?.ownerId
            ? state.players.find((p) => p.id === property.ownerId)
            : undefined;
          const playersHere = state.players.filter(
            (p) => !p.bankrupt && (animatedPositions[p.id] ?? p.position) === tile.index
          );

          return (
            <BoardTile
              key={tile.index}
              tile={tile}
              side={side}
              gridRow={row}
              gridCol={col}
              property={property}
              owner={owner}
              playersHere={playersHere}
              isHighlighted={activeTileIndex === tile.index}
              isAnimatedLanding={
                state.lastMovePlayerId !== null &&
                playersHere.some((p) => p.id === state.lastMovePlayerId)
              }
              onSelect={onSelectTile}
            />
          );
        })}

        <CenterPanel
          state={state}
          actingPlayerId={actingPlayerId}
          isMyTurn={isMyTurn}
          isRollingVisual={isRollingVisual}
          floatingReactions={floatingReactions}
          onAction={onAction}
          onOpenTrade={onOpenTrade}
          onOpenManage={onOpenManage}
          onInspectTile={onSelectTile}
        />
      </div>
    </div>
  );
}
