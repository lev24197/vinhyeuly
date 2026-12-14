import { BAIL_AMOUNT, BOARD_TILES, getGroupTiles } from './board.js';
import {
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canUnmortgageProperty,
  getCurrentPlayer,
  getPlayer,
  getPlayerOwnedTiles,
  getUnmortgageCost,
  hasFullColorGroup,
} from './engine.js';
import type { MonopolyAction, MonopolyState } from './types.js';

function evaluateTileDesirability(state: MonopolyState, botId: string, tileIndex: number): number {
  const tile = BOARD_TILES[tileIndex];
  if (!tile || !tile.price) return 0;

  let value = tile.price;

  if (tile.group) {
    const groupTiles = getGroupTiles(tile.group);
    const ownedByBot = groupTiles.filter((idx) => state.properties[idx]?.ownerId === botId).length;
    const ownedByOthers = groupTiles.filter(
      (idx) => state.properties[idx]?.ownerId && state.properties[idx]?.ownerId !== botId
    ).length;

    if (ownedByBot === groupTiles.length - 1) {
      value = Math.round(tile.price * 1.45); // Completes a monopoly!
    } else if (ownedByOthers === groupTiles.length - 1) {
      value = Math.round(tile.price * 1.25); // Blocks opponent monopoly
    } else if (ownedByBot > 0) {
      value = Math.round(tile.price * 1.15);
    }
  } else if (tile.type === 'railroad') {
    const ownedRails = [5, 15, 25, 35].filter((idx) => state.properties[idx]?.ownerId === botId).length;
    value = Math.round(tile.price * (1 + ownedRails * 0.18));
  }

  return value;
}

export function getNextBotAction(state: MonopolyState): MonopolyAction | null {
  if (state.phase === 'game_over') return null;

  // 1. Handle incoming trade directed at a bot first
  if (state.pendingTrade) {
    const target = getPlayer(state, state.pendingTrade.toPlayerId);
    if (target?.isBot && !target.bankrupt) {
      const trade = state.pendingTrade;
      const incomingValue =
        trade.offerMoney +
        trade.offerJailCards * 50 +
        trade.offerTiles.reduce((sum, idx) => sum + evaluateTileDesirability(state, target.id, idx), 0);

      const outgoingValue =
        trade.requestMoney +
        trade.requestJailCards * 50 +
        trade.requestTiles.reduce((sum, idx) => {
          const tile = BOARD_TILES[idx];
          const base = tile?.price ?? 0;
          const completesOpponent =
            tile?.group &&
            getGroupTiles(tile.group).filter(
              (gIdx) =>
                state.properties[gIdx]?.ownerId === trade.fromPlayerId || trade.requestTiles.includes(gIdx)
            ).length === getGroupTiles(tile.group).length;
          return sum + Math.round(base * (completesOpponent ? 1.55 : 1.05));
        }, 0);

      if (incomingValue >= outgoingValue * 1.05 && target.money - trade.requestMoney >= 80) {
        return { type: 'ACCEPT_TRADE', playerId: target.id };
      }
      return { type: 'REJECT_TRADE', playerId: target.id };
    }
  }

  // 2. Auction turn for a bot
  if (state.phase === 'auction' && state.auction) {
    const bidder = getPlayer(state, state.auction.activeBidderId);
    if (!bidder?.isBot || bidder.bankrupt) return null;

    const minBid = Math.max(
      state.auction.minIncrement,
      state.auction.currentBid + state.auction.minIncrement
    );
    const maxWilling = Math.min(
      bidder.money - 120,
      Math.round(evaluateTileDesirability(state, bidder.id, state.auction.tileIndex) * 0.95)
    );

    if (minBid <= maxWilling && bidder.money >= minBid) {
      return { type: 'BID_AUCTION', playerId: bidder.id, amount: minBid };
    }
    return { type: 'PASS_AUCTION', playerId: bidder.id };
  }

  // 3. Debt resolution for a bot
  if (state.phase === 'resolving_debt' && state.debt) {
    const debtor = getPlayer(state, state.debt.debtorId);
    if (!debtor?.isBot || debtor.bankrupt) return null;

    if (debtor.money >= state.debt.amount) {
      return { type: 'PAY_DEBT', playerId: debtor.id };
    }

    const owned = getPlayerOwnedTiles(state, debtor.id);

    // Sell houses first (starting from cheapest groups)
    for (const idx of owned) {
      if (canSellHouse(state, debtor.id, idx).ok) {
        return { type: 'SELL_HOUSE', playerId: debtor.id, tileIndex: idx };
      }
    }

    // Mortgage non-monopoly tiles first, then any mortgageable tile
    const mortgageOrder = [...owned].sort((a, b) => {
      const ta = BOARD_TILES[a];
      const tb = BOARD_TILES[b];
      const aMono = ta.group && hasFullColorGroup(state, debtor.id, ta.group) ? 1 : 0;
      const bMono = tb.group && hasFullColorGroup(state, debtor.id, tb.group) ? 1 : 0;
      return aMono - bMono || (ta.price ?? 0) - (tb.price ?? 0);
    });

    for (const idx of mortgageOrder) {
      if (canMortgageProperty(state, debtor.id, idx).ok) {
        return { type: 'MORTGAGE_PROPERTY', playerId: debtor.id, tileIndex: idx };
      }
    }

    return { type: 'DECLARE_BANKRUPTCY', playerId: debtor.id };
  }

  // 4. Current player's normal turn
  const current = getCurrentPlayer(state);
  if (!current.isBot || current.bankrupt) return null;

  if (state.phase === 'rolling') {
    if (current.inJail) {
      if (current.jailFreeCards > 0) {
        return { type: 'USE_JAIL_CARD', playerId: current.id };
      }
      if (current.money >= BAIL_AMOUNT + 250 && state.round <= 15) {
        return { type: 'PAY_BAIL', playerId: current.id };
      }
    }
    return { type: 'ROLL_DICE', playerId: current.id };
  }

  if (state.phase === 'awaiting_buy' && state.pendingTileIndex !== null) {
    const tile = BOARD_TILES[state.pendingTileIndex];
    const price = tile?.price ?? 0;
    const reserve = state.round > 10 ? 150 : 80;
    if (current.money >= price + reserve || (current.money >= price && evaluateTileDesirability(state, current.id, tile.index) > price * 1.2)) {
      return { type: 'BUY_PROPERTY', playerId: current.id };
    }
    return { type: 'START_AUCTION', playerId: current.id };
  }

  if (state.phase === 'turn_end') {
    const owned = getPlayerOwnedTiles(state, current.id);

    // Unmortgage if wealthy
    for (const idx of owned) {
      const tile = BOARD_TILES[idx];
      const cost = getUnmortgageCost(tile);
      if (current.money >= cost + 250 && canUnmortgageProperty(state, current.id, idx).ok) {
        return { type: 'UNMORTGAGE_PROPERTY', playerId: current.id, tileIndex: idx };
      }
    }

    // Build houses if cash reserve stays healthy
    for (const idx of owned) {
      const check = canBuildHouse(state, current.id, idx);
      if (check.ok && check.cost && current.money >= check.cost + 240) {
        return { type: 'BUILD_HOUSE', playerId: current.id, tileIndex: idx };
      }
    }

    return { type: 'END_TURN', playerId: current.id };
  }

  return null;
}
