import { describe, expect, it } from 'vitest';
import {
  ALL_CARDS_BY_ID,
  BAIL_AMOUNT,
  BOARD_TILES,
  CHANCE_CARDS,
  COMMUNITY_CARDS,
  applyMonopolyAction,
  calculatePlayerNetWorth,
  calculateRent,
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canUnmortgageProperty,
  createInitialMonopolyState,
  getNextBotAction,
  type MonopolyState,
  type RngProvider,
} from '../../../index.js';

function createSeededRng(
  diceQueue: number[],
  startTime = 1700000000000,
  initialSeed = 42
): RngProvider {
  let idx = 0;
  let floatSeed = initialSeed;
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

function findStrictTofuCodepoints(text: string): string[] {
  const hits: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if ((cp >= 0x1f000 && cp <= 0x1f0ce) || (cp >= 0x1f9c0 && cp <= 0x1f9ff) || cp >= 0x1fa00) {
      hits.push(`${ch} (U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return hits;
}

function assertFiniteMonopolyInvariants(state: MonopolyState): void {
  expect(Number.isFinite(state.freeParkingPot)).toBe(true);
  expect(Number.isInteger(state.freeParkingPot)).toBe(true);
  expect(state.freeParkingPot).toBeGreaterThanOrEqual(0);
  expect(state.chanceDeck).toHaveLength(CHANCE_CARDS.length);
  expect(state.communityDeck).toHaveLength(COMMUNITY_CARDS.length);

  for (const p of state.players) {
    expect(Number.isFinite(p.money)).toBe(true);
    expect(Number.isInteger(p.money)).toBe(true);
    expect(p.money).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(p.position)).toBe(true);
    expect(p.position).toBeGreaterThanOrEqual(0);
    expect(p.position).toBeLessThan(BOARD_TILES.length);
    expect(p.jailTurns).toBeGreaterThanOrEqual(0);
    expect(p.jailTurns).toBeLessThanOrEqual(3);
    expect(p.jailFreeCards).toBeGreaterThanOrEqual(0);
    const worth = calculatePlayerNetWorth(state, p.id);
    expect(Number.isFinite(worth)).toBe(true);
    expect(worth).toBeGreaterThanOrEqual(0);
  }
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

  it('Gold-Master card deck audit: unique titles/descriptions/emojis, valid effects, balanced economy & strict zero-tofu', () => {
    const allCards = [...CHANCE_CARDS, ...COMMUNITY_CARDS];
    expect(CHANCE_CARDS).toHaveLength(16);
    expect(COMMUNITY_CARDS).toHaveLength(16);
    expect(Object.keys(ALL_CARDS_BY_ID)).toHaveLength(32);

    const ids = new Set<string>();
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    const emojis = new Set<string>();
    const placeholderRe = /\b(todo|fixme|tbd|placeholder|lorem)\b/i;

    for (const card of allCards) {
      expect(ALL_CARDS_BY_ID[card.id]).toBe(card);
      expect(card.deck).toBe(CHANCE_CARDS.includes(card) ? 'chance' : 'community');

      const normTitle = card.title.normalize('NFC').trim().toLowerCase();
      const normDesc = card.description.normalize('NFC').trim().toLowerCase();
      expect(card.title.trim().length).toBeGreaterThanOrEqual(6);
      expect(card.description.trim().length).toBeGreaterThanOrEqual(16);
      expect(card.emoji.trim().length).toBeGreaterThan(0);

      expect(ids.has(card.id), `Duplicate card id: ${card.id}`).toBe(false);
      expect(titles.has(normTitle), `Duplicate card title: ${card.title}`).toBe(false);
      expect(descriptions.has(normDesc), `Duplicate card desc: ${card.description}`).toBe(false);
      expect(emojis.has(card.emoji), `Duplicate card emoji: ${card.emoji}`).toBe(false);
      ids.add(card.id);
      titles.add(normTitle);
      descriptions.add(normDesc);
      emojis.add(card.emoji);

      expect(placeholderRe.test(card.title)).toBe(false);
      expect(placeholderRe.test(card.description)).toBe(false);

      expect(findStrictTofuCodepoints(card.title), `Tofu in title of ${card.id}`).toEqual([]);
      expect(findStrictTofuCodepoints(card.description), `Tofu in desc of ${card.id}`).toEqual([]);
      expect(findStrictTofuCodepoints(card.emoji), `Tofu in emoji of ${card.id}`).toEqual([]);

      // Validate effect integrity against BOARD_TILES
      switch (card.effect.kind) {
        case 'money':
          expect(Number.isInteger(card.effect.amount)).toBe(true);
          expect(card.effect.amount).not.toBe(0);
          expect(Math.abs(card.effect.amount)).toBeGreaterThanOrEqual(10);
          expect(Math.abs(card.effect.amount)).toBeLessThanOrEqual(500);
          break;
        case 'move_to':
          expect(Number.isInteger(card.effect.tileIndex)).toBe(true);
          expect(card.effect.tileIndex).toBeGreaterThanOrEqual(0);
          expect(card.effect.tileIndex).toBeLessThan(BOARD_TILES.length);
          expect(BOARD_TILES[card.effect.tileIndex]).toBeDefined();
          break;
        case 'move_relative':
          expect(Number.isInteger(card.effect.steps)).toBe(true);
          expect(card.effect.steps).not.toBe(0);
          break;
        case 'move_nearest':
          expect(['railroad', 'utility']).toContain(card.effect.tileType);
          break;
        case 'each_player_pays_you':
        case 'pay_each_player':
          expect(Number.isInteger(card.effect.amount)).toBe(true);
          expect(card.effect.amount).toBeGreaterThan(0);
          break;
        case 'repairs':
          expect(card.effect.perHouse).toBeGreaterThan(0);
          expect(card.effect.perHotel).toBeGreaterThan(card.effect.perHouse);
          break;
        case 'go_to_jail':
        case 'jail_free':
          break;
      }
    }

    // Balanced deck composition across both Cơ Hội & Khí Vận
    for (const deck of [CHANCE_CARDS, COMMUNITY_CARDS]) {
      expect(deck.some((c) => c.effect.kind === 'money' && c.effect.amount > 0)).toBe(true);
      expect(deck.some((c) => c.effect.kind === 'money' && c.effect.amount < 0)).toBe(true);
      expect(deck.some((c) => c.effect.kind === 'go_to_jail')).toBe(true);
      expect(deck.some((c) => c.effect.kind === 'jail_free')).toBe(true);
      expect(deck.some((c) => c.effect.kind === 'repairs')).toBe(true);
    }

    // Also guard all 40 board tiles against strict tofu
    for (const tile of BOARD_TILES) {
      expect(findStrictTofuCodepoints(`${tile.name} ${tile.subtitle ?? ''} ${tile.emoji}`)).toEqual(
        []
      );
    }
  });

  it('executes every single Chance & Community Chest card cleanly with finite balances', () => {
    for (const card of [...CHANCE_CARDS, ...COMMUNITY_CARDS]) {
      const rng = createSeededRng([1, 2]); // sum = 3
      let state = createInitialMonopolyState(twoPlayers, { freeParkingBonus: true }, rng);

      // Give Vinh a brown monopoly with 2 houses + a hotel on tile 3 so repair cards charge real Xu,
      // and give Ly Ga Đà Nẵng (15) & Điện Mặt Trời (12) so move_nearest tests real rent multipliers.
      state.properties[1].ownerId = 'vinh';
      state.properties[1].houses = 2;
      state.properties[3].ownerId = 'vinh';
      state.properties[3].houses = 5;
      state.properties[12].ownerId = 'ly';
      state.properties[15].ownerId = 'ly';

      if (card.deck === 'chance') {
        state.players[0].position = 4; // +3 -> tile 7 (Cơ Hội)
        state.chanceDeck = [card.id, ...state.chanceDeck.filter((id) => id !== card.id)];
      } else {
        state.players[0].position = 39; // +3 -> tile 2 (Khí Vận), crossing Go
        state.communityDeck = [card.id, ...state.communityDeck.filter((id) => id !== card.id)];
      }

      const rollRes = applyMonopolyAction(state, { type: 'ROLL_DICE', playerId: 'vinh' }, rng);
      expect(rollRes.ok, `Card ${card.id} failed on draw`).toBe(true);
      state = rollRes.state;
      expect(state.activeCard?.card.id).toBe(card.id);
      assertFiniteMonopolyInvariants(state);

      // Dismiss card cleanly
      const dismissRes = applyMonopolyAction(state, { type: 'DISMISS_CARD', playerId: 'vinh' }, rng);
      expect(dismissRes.ok).toBe(true);
      expect(dismissRes.state.activeCard).toBeNull();
    }
  });

  it('handles 3-turn forced jail bail, all-pass auction, invalid bids, mortgaged rent-free landing & debt liquidation', () => {
    // 1. All-pass auction leaves property unowned and rejects invalid bids
    const rngAuction = createSeededRng([1, 2]); // tile 3 Bến Tre
    let s1 = createInitialMonopolyState(twoPlayers, undefined, rngAuction);
    s1 = applyMonopolyAction(s1, { type: 'ROLL_DICE', playerId: 'vinh' }, rngAuction).state;
    s1 = applyMonopolyAction(s1, { type: 'START_AUCTION', playerId: 'vinh' }, rngAuction).state;
    expect(s1.phase).toBe('auction');

    // Bid below minIncrement rejected
    const badLow = applyMonopolyAction(s1, { type: 'BID_AUCTION', playerId: 'ly', amount: 5 }, rngAuction);
    expect(badLow.ok).toBe(false);
    // Bid above player's cash rejected
    const badHigh = applyMonopolyAction(
      s1,
      { type: 'BID_AUCTION', playerId: 'ly', amount: 99999 },
      rngAuction
    );
    expect(badHigh.ok).toBe(false);

    // Both players pass -> unowned & turn_end
    s1 = applyMonopolyAction(s1, { type: 'PASS_AUCTION', playerId: 'ly' }, rngAuction).state;
    s1 = applyMonopolyAction(s1, { type: 'PASS_AUCTION', playerId: 'vinh' }, rngAuction).state;
    expect(s1.phase).toBe('turn_end');
    expect(s1.auction).toBeNull();
    expect(s1.properties[3].ownerId).toBeNull();

    // 2. Jail 3 consecutive failed non-double rolls -> forced 50 Xu bail + movement on turn 3
    const rngJail = createSeededRng([1, 2, 1, 3, 2, 4]);
    let s2 = createInitialMonopolyState(twoPlayers, { freeParkingBonus: true }, rngJail);
    s2.players[0].inJail = true;
    s2.players[0].position = 10;

    // Turn 1 fail
    s2 = applyMonopolyAction(s2, { type: 'ROLL_DICE', playerId: 'vinh' }, rngJail).state;
    expect(s2.players[0].inJail).toBe(true);
    expect(s2.players[0].jailTurns).toBe(1);
    s2.phase = 'rolling'; // jump back to Vinh's next turn

    // Turn 2 fail
    s2 = applyMonopolyAction(s2, { type: 'ROLL_DICE', playerId: 'vinh' }, rngJail).state;
    expect(s2.players[0].inJail).toBe(true);
    expect(s2.players[0].jailTurns).toBe(2);
    s2.phase = 'rolling';

    // Turn 3 fail -> auto-bail 50 Xu to Free Parking pot & advance 2+4=6 steps to tile 16 (Huế)
    s2 = applyMonopolyAction(s2, { type: 'ROLL_DICE', playerId: 'vinh' }, rngJail).state;
    expect(s2.players[0].inJail).toBe(false);
    expect(s2.players[0].jailTurns).toBe(0);
    expect(s2.players[0].position).toBe(16);
    expect(s2.players[0].money).toBe(1500 - BAIL_AMOUNT);
    expect(s2.freeParkingPot).toBe(BAIL_AMOUNT);

    // 3. Debt recovery via mortgage + PAY_DEBT (and mortgaged property charges 0 rent)
    const rngDebt = createSeededRng([1, 2]); // Ly moves 36 -> 39 (TP.HCM)
    let s3 = createInitialMonopolyState(twoPlayers, undefined, rngDebt);
    s3.currentPlayerIndex = 1;
    s3.players[1].position = 36;
    s3.players[1].money = 20;
    s3.properties[34].ownerId = 'ly'; // Đà Lạt mortgageValue = 160
    s3.properties[39].ownerId = 'vinh'; // TP.HCM rent = 50

    s3 = applyMonopolyAction(s3, { type: 'ROLL_DICE', playerId: 'ly' }, rngDebt).state;
    expect(s3.phase).toBe('resolving_debt');
    expect(s3.debt?.amount).toBe(50);

    // Raise 160 Xu by mortgaging Đà Lạt, then pay debt cleanly
    s3 = applyMonopolyAction(s3, { type: 'MORTGAGE_PROPERTY', playerId: 'ly', tileIndex: 34 }, rngDebt).state;
    expect(s3.players[1].money).toBe(180);
    const payRes = applyMonopolyAction(s3, { type: 'PAY_DEBT', playerId: 'ly' }, rngDebt);
    expect(payRes.ok).toBe(true);
    expect(payRes.state.phase).toBe('turn_end');
    expect(payRes.state.debt).toBeNull();
    expect(payRes.state.players[1].money).toBe(130);
    expect(payRes.state.players[0].money).toBe(1550);
    assertFiniteMonopolyInvariants(payRes.state);
  });

  it('maintains zero NaN/Infinity balances and zero stalls across 6 multi-seed 2-Bot & 4-Bot simulations', () => {
    const scenarios = [
      { seed: 101, count: 2, maxRounds: 14 },
      { seed: 202, count: 2, maxRounds: 14 },
      { seed: 303, count: 2, maxRounds: 14 },
      { seed: 404, count: 4, maxRounds: 10 },
      { seed: 505, count: 4, maxRounds: 10 },
      { seed: 606, count: 4, maxRounds: 10 },
    ];

    const roster = [
      { id: 'b1', name: 'Bot Gấu', avatarId: 'bear', color: '#E11D48', isBot: true },
      { id: 'b2', name: 'Bot Thỏ', avatarId: 'bunny', color: '#EA580C', isBot: true },
      { id: 'b3', name: 'Bot Mèo', avatarId: 'cat', color: '#2563EB', isBot: true },
      { id: 'b4', name: 'Bot Cáo', avatarId: 'fox', color: '#059669', isBot: true },
    ];

    for (const { seed, count, maxRounds } of scenarios) {
      const rng = createSeededRng([], 1700000000000 + seed * 10000, seed);
      let state = createInitialMonopolyState(
        roster.slice(0, count),
        { mode: 'quick', maxRounds, freeParkingBonus: true, auctionEnabled: true },
        rng
      );

      let steps = 0;
      while (state.phase !== 'game_over' && steps < 900) {
        const action = getNextBotAction(state);
        expect(action, `Bot stalled on seed=${seed} step=${steps} phase=${state.phase}`).not.toBeNull();
        const res = applyMonopolyAction(state, action!, rng);
        expect(res.ok, `Action ${action?.type} rejected on seed=${seed}: ${res.error}`).toBe(true);
        state = res.state;
        assertFiniteMonopolyInvariants(state);
        steps++;
      }

      expect(state.phase, `Seed ${seed} did not finish within 900 steps`).toBe('game_over');
      expect(state.winnerId).not.toBeNull();
      const winner = state.players.find((p) => p.id === state.winnerId);
      expect(winner?.bankrupt).toBe(false);
      expect(calculatePlayerNetWorth(state, state.winnerId!)).toBeGreaterThan(0);
    }
  });
});
