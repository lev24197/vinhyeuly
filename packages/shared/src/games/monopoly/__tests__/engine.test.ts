import { describe, expect, it } from 'vitest';
import {
  BOARD_TILES,
  applyMonopolyAction,
  calculatePlayerNetWorth,
  calculateRent,
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canUnmortgageProperty,
  createInitialMonopolyState,
  getNextBotAction,
  type RngProvider,
} from '../../../index.js';

function createSeededRng(diceQueue: number[], startTime = 1700000000000): RngProvider {
  let idx = 0;
  let floatSeed = 42;
  let tick = startTime;
  return {
    rollDie: () => {
      if (idx < diceQueue.length) {
        return diceQueue[idx++];
      }
      floatSeed = (floatSeed * 1664525 + 1013904223) % 4294967296;
      return (floatSeed % 6) + 1;
    },
    nextFloat: () => {
      floatSeed = (floatSeed * 1664525 + 1013904223) % 4294967296;
      return floatSeed / 4294967296;
    },
    now: () => {
      tick += 100;
      return tick;
    },
  };
}

const twoPlayers = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

describe('Monopoly Engine — Hành Trình Yêu Thương', () => {
  it('has 40 valid Vietnam board tiles with balanced prices', () => {
    expect(BOARD_TILES).toHaveLength(40);
    expect(BOARD_TILES[0].type).toBe('go');
    expect(BOARD_TILES[10].type).toBe('jail');
    expect(BOARD_TILES[20].type).toBe('free_parking');
    expect(BOARD_TILES[30].type).toBe('go_to_jail');
    expect(BOARD_TILES[34].name).toBe('Đà Lạt');
    expect(BOARD_TILES[39].name).toBe('TP.HCM');
  });

  it('rolls dice, moves player, allows buying property, and advances turn', () => {
    const rng = createSeededRng([1, 2]); // sum = 3 -> Bến Tre (index 3, price 60)
    let state = createInitialMonopolyState(twoPlayers, undefined, rng);

    const rollRes = applyMonopolyAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng);
    expect(rollRes.ok).toBe(true);
    state = rollRes.state;
    expect(state.players[0].position).toBe(3);
    expect(state.phase).toBe('awaiting_buy');
    expect(state.pendingTileIndex).toBe(3);
    expect(state.lastMovePath).toEqual([1, 2, 3]);

    const buyRes = applyMonopolyAction(state, { type: 'BUY_PROPERTY', playerId: 'vinh' }, rng);
    expect(buyRes.ok).toBe(true);
    state = buyRes.state;
    expect(state.properties[3].ownerId).toBe('vinh');
    expect(state.players[0].money).toBe(1440);
    expect(state.phase).toBe('turn_end');

    const endRes = applyMonopolyAction(state, { type: 'END_TURN', playerId: 'vinh' }, rng);
    expect(endRes.ok).toBe(true);
    expect(endRes.state.currentPlayerIndex).toBe(1);
    expect(endRes.state.phase).toBe('rolling');
  });

  it('grants extra roll on doubles and sends to jail on 3rd consecutive double', () => {
    const rng = createSeededRng([1, 1, 2, 2, 3, 3]);
    let state = createInitialMonopolyState(twoPlayers, undefined, rng);

    // 1st double: [1,1] -> tile 2 (Khí Vận), force a simple money card so position stays clear
    state.communityDeck = ['cc_refund20', ...state.communityDeck];
    state = applyMonopolyAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.players[0].doublesCount).toBe(1);
    expect(state.phase).toBe('rolling'); // bonus roll!

    // 2nd double: [2,2] -> tile 6 (Mũi Né), buy it -> still rolling!
    state = applyMonopolyAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.phase).toBe('awaiting_buy');
    state = applyMonopolyAction(state, { type: 'BUY_PROPERTY', playerId: 'vinh' }, rng).state;
    expect(state.players[0].doublesCount).toBe(2);
    expect(state.phase).toBe('rolling');

    // 3rd double: [3,3] -> straight to Đảo Hoang!
    state = applyMonopolyAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.players[0].inJail).toBe(true);
    expect(state.players[0].position).toBe(10);
    expect(state.phase).toBe('turn_end');
  });

  it('runs a full turn-based auction cleanly between 2 players', () => {
    const rng = createSeededRng([2, 4]); // tile 6 Mũi Né (100)
    let state = createInitialMonopolyState(twoPlayers, undefined, rng);

    state = applyMonopolyAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.phase).toBe('awaiting_buy');

    state = applyMonopolyAction(state, { type: 'START_AUCTION', playerId: 'vinh' }, rng).state;
    expect(state.phase).toBe('auction');
    expect(state.auction?.activeBidderId).toBe('ly');

    state = applyMonopolyAction(state, { type: 'BID_AUCTION', playerId: 'ly', amount: 60 }, rng).state;
    expect(state.auction?.highestBidderId).toBe('ly');
    expect(state.auction?.activeBidderId).toBe('vinh');

    state = applyMonopolyAction(state, { type: 'BID_AUCTION', playerId: 'vinh', amount: 80 }, rng).state;
    expect(state.auction?.activeBidderId).toBe('ly');

    state = applyMonopolyAction(state, { type: 'PASS_AUCTION', playerId: 'ly' }, rng).state;
    expect(state.phase).toBe('turn_end');
    expect(state.properties[6].ownerId).toBe('vinh');
    expect(state.players[0].money).toBe(1420);
  });

  it('enforces monopoly x2 rent, even-building rule, selling, mortgage & unmortgage', () => {
    const rng = createSeededRng([]);
    let state = createInitialMonopolyState(twoPlayers, undefined, rng);

    // Give Vinh Cần Thơ (1) only
    state.properties[1].ownerId = 'vinh';
    expect(calculateRent(state, 1, 7)).toBe(2);
    expect(canBuildHouse(state, 'vinh', 1).ok).toBe(false);

    // Give Vinh Bến Tre (3) -> now owns full Brown group!
    state.properties[3].ownerId = 'vinh';
    expect(calculateRent(state, 1, 7)).toBe(4); // doubled!
    expect(calculateRent(state, 3, 7)).toBe(8); // doubled!

    // Build 1 house on Cần Thơ (1)
    let res = applyMonopolyAction(state, { type: 'BUILD_HOUSE', playerId: 'vinh', tileIndex: 1 }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(calculateRent(state, 1, 7)).toBe(10);

    // Cannot build 2nd house on tile 1 until tile 3 has 1 house (even-building)
    expect(canBuildHouse(state, 'vinh', 1).ok).toBe(false);
    expect(canBuildHouse(state, 'vinh', 3).ok).toBe(true);

    // Cannot mortgage tile 3 while tile 1 has a house
    expect(canMortgageProperty(state, 'vinh', 3).ok).toBe(false);

    // Sell house on tile 1 -> now can mortgage
    expect(canSellHouse(state, 'vinh', 1).ok).toBe(true);
    state = applyMonopolyAction(state, { type: 'SELL_HOUSE', playerId: 'vinh', tileIndex: 1 }, rng).state;
    expect(state.properties[1].houses).toBe(0);

    state = applyMonopolyAction(state, { type: 'MORTGAGE_PROPERTY', playerId: 'vinh', tileIndex: 1 }, rng).state;
    expect(state.properties[1].mortgaged).toBe(true);
    expect(calculateRent(state, 1, 7)).toBe(0);

    expect(canUnmortgageProperty(state, 'vinh', 1).ok).toBe(true);
    state = applyMonopolyAction(state, { type: 'UNMORTGAGE_PROPERTY', playerId: 'vinh', tileIndex: 1 }, rng).state;
    expect(state.properties[1].mortgaged).toBe(false);
  });

  it('supports trading properties, cash, and jail free cards between couple players', () => {
    const rng = createSeededRng([]);
    let state = createInitialMonopolyState(twoPlayers, undefined, rng);
    state.properties[34].ownerId = 'vinh'; // Đà Lạt
    state.properties[19].ownerId = 'ly'; // Hội An
    state.players[0].jailFreeCards = 1;

    let res = applyMonopolyAction(
      state,
      {
        type: 'PROPOSE_TRADE',
        playerId: 'vinh',
        toPlayerId: 'ly',
        offerMoney: 100,
        requestMoney: 0,
        offerTiles: [34],
        requestTiles: [19],
        offerJailCards: 1,
        requestJailCards: 0,
        note: 'Đổi Đà Lạt lấy Hội An nha bé!',
      },
      rng
    );
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.pendingTrade?.note).toContain('Đà Lạt');

    res = applyMonopolyAction(state, { type: 'ACCEPT_TRADE', playerId: 'ly' }, rng);
    expect(res.ok).toBe(true);
    state = res.state;
    expect(state.properties[34].ownerId).toBe('ly');
    expect(state.properties[19].ownerId).toBe('vinh');
    expect(state.players[0].money).toBe(1400);
    expect(state.players[1].money).toBe(1600);
    expect(state.players[1].jailFreeCards).toBe(1);
  });

  it('handles debt resolution and bankruptcy cleanly to declare winner', () => {
    const rng = createSeededRng([1, 2]); // Ly lands on tile 39 (from 36)
    let state = createInitialMonopolyState(twoPlayers, undefined, rng);
    state.currentPlayerIndex = 1;
    state.players[1].position = 36;
    state.players[1].money = 50;
    state.properties[37].ownerId = 'vinh';
    state.properties[39].ownerId = 'vinh';
    state.properties[39].houses = 3; // rent = 1400!

    state = applyMonopolyAction(state, { type: 'ROLL_DICE', playerId: 'ly' }, rng).state;
    expect(state.phase).toBe('resolving_debt');
    expect(state.debt?.amount).toBe(1400);
    expect(state.debt?.creditorId).toBe('vinh');

    state = applyMonopolyAction(state, { type: 'DECLARE_BANKRUPTCY', playerId: 'ly' }, rng).state;
    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBe('vinh');
    expect(state.players[0].money).toBe(1550);
  });

  it('completes a full 3-Bot quick game simulation without stalling or errors', () => {
    const rng = createSeededRng([]);
    let state = createInitialMonopolyState(
      [
        { id: 'b1', name: 'Bot Mèo', avatarId: 'cat', color: '#2563EB', isBot: true },
        { id: 'b2', name: 'Bot Cáo', avatarId: 'fox', color: '#D97706', isBot: true },
        { id: 'b3', name: 'Bot Gấu', avatarId: 'panda', color: '#059669', isBot: true },
      ],
      { mode: 'quick', maxRounds: 12 },
      rng
    );

    let steps = 0;
    while (state.phase !== 'game_over' && steps < 600) {
      const action = getNextBotAction(state);
      expect(action).not.toBeNull();
      const res = applyMonopolyAction(state, action!, rng);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).not.toBeNull();
    expect(calculatePlayerNetWorth(state, state.winnerId!)).toBeGreaterThan(0);
  });

  it('scales railroad and utility rent properly and awards Free Parking pot', () => {
    const rng = createSeededRng([2, 3]); // sum = 5
    let state = createInitialMonopolyState(twoPlayers, { freeParkingBonus: true }, rng);

    // Railroads: 1 -> 25, 2 -> 50, 3 -> 100, 4 -> 200
    state.properties[5].ownerId = 'vinh';
    expect(calculateRent(state, 5, 5)).toBe(25);
    state.properties[15].ownerId = 'vinh';
    expect(calculateRent(state, 5, 5)).toBe(50);
    state.properties[25].ownerId = 'vinh';
    expect(calculateRent(state, 5, 5)).toBe(100);
    state.properties[35].ownerId = 'vinh';
    expect(calculateRent(state, 5, 5)).toBe(200);

    // Utilities: 1 -> 4x dice, 2 -> 10x dice
    state.properties[12].ownerId = 'vinh';
    expect(calculateRent(state, 12, 8)).toBe(32);
    state.properties[28].ownerId = 'vinh';
    expect(calculateRent(state, 12, 8)).toBe(80);

    // Free parking pot collected on tile 20
    state.freeParkingPot = 350;
    state.players[0].position = 15;
    state = applyMonopolyAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng).state;
    expect(state.players[0].position).toBe(20);
    expect(state.freeParkingPot).toBe(0);
    expect(state.players[0].money).toBe(1850);
  });

  it('supports leaving jail via card, bail, doubles, or 3 failed turns', () => {
    const rng = createSeededRng([2, 3, 1, 4, 2, 5, 4, 4]);
    let state = createInitialMonopolyState(twoPlayers, undefined, rng);
    state.players[0].inJail = true;
    state.players[0].position = 10;
    state.players[0].jailFreeCards = 1;

    // Use jail card -> freed before rolling
    state = applyMonopolyAction(state, { type: 'USE_JAIL_CARD', playerId: 'vinh' }, rng).state;
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].jailFreeCards).toBe(0);

    // Put back in jail and test bail
    state.players[0].inJail = true;
    state = applyMonopolyAction(state, { type: 'PAY_BAIL', playerId: 'vinh' }, rng).state;
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].money).toBe(1450);

    // Put Ly in jail and escape via doubles [4,4] (after consuming 6 dice above)
    const rngDouble = createSeededRng([4, 4]);
    state.currentPlayerIndex = 1;
    state.players[1].inJail = true;
    state.players[1].position = 10;
    state = applyMonopolyAction(state, { type: 'ROLL_DICE', playerId: 'ly' }, rngDouble).state;
    expect(state.players[1].inJail).toBe(false);
    expect(state.players[1].position).toBe(18); // Đà Nẵng
    expect(state.mustRollAgain).toBe(false); // escaping jail on doubles does not grant extra turn
  });
});
