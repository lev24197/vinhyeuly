import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIENLEN_SETTINGS,
  applyTienLenAction,
  canBeatCombo,
  checkTienLenInstantWin,
  classifyCombo,
  createInitialTienLenState,
  formatCardLabel,
  getCardRank,
  getCardSuit,
  getNextTienLenBotAction,
  makeTienLenCardId,
  sortCardsByGroups,
  sortCardsByValue,
  type TienLenPlayerInput,
  type TienLenRngProvider,
  type TienLenState,
} from '../index.js';

function createSeededRng(seed = 12345, startTime = 1700000000000): TienLenRngProvider {
  let s = seed >>> 0;
  let tick = startTime;
  return {
    nextFloat: () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    now: () => {
      tick += 100;
      return tick;
    },
  };
}

// Helper: rank string ('3'..'A','2') & suit ('♠','♣','♦','♥') -> cardId
const RANK_MAP: Record<string, number> = {
  '3': 0,
  '4': 1,
  '5': 2,
  '6': 3,
  '7': 4,
  '8': 5,
  '9': 6,
  '10': 7,
  J: 8,
  Q: 9,
  K: 10,
  A: 11,
  '2': 12,
};
const SUIT_MAP: Record<string, number> = {
  '♠': 0,
  '♣': 1,
  '♦': 2,
  '♥': 3,
};

function c(label: string): number {
  const suitChar = label.slice(-1);
  const rankStr = label.slice(0, -1);
  const rank = RANK_MAP[rankStr];
  const suit = SUIT_MAP[suitChar];
  if (rank === undefined || suit === undefined) {
    throw new Error(`Invalid card shorthand: ${label}`);
  }
  return makeTienLenCardId(rank, suit);
}

const fourBots: TienLenPlayerInput[] = [
  { id: 'bot1', name: 'Gấu Bông', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot2', name: 'Thỏ Trắng', avatarId: 'bunny', color: '#EA580C', isBot: true },
  { id: 'bot3', name: 'Mèo Mướp', avatarId: 'cat', color: '#2563EB', isBot: true },
  { id: 'bot4', name: 'Cáo Nhỏ', avatarId: 'fox', color: '#D97706', isBot: true },
];

const twoHumans: TienLenPlayerInput[] = [
  { id: 'vinh', name: 'Vinh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'ly', name: 'Ly', avatarId: 'bunny', color: '#EA580C', isBot: false },
];

describe('Tiến Lên Miền Nam — Card Encoding & Sorting', () => {
  it('encodes 3♠ as 0 (weakest) and 2♥ as 51 (strongest)', () => {
    expect(c('3♠')).toBe(0);
    expect(c('2♥')).toBe(51);
    expect(getCardRank(0)).toBe(0);
    expect(getCardSuit(0)).toBe(0);
    expect(formatCardLabel(0)).toBe('3♠');
    expect(getCardRank(51)).toBe(12);
    expect(getCardSuit(51)).toBe(3);
    expect(formatCardLabel(51)).toBe('2♥');
    expect(formatCardLabel(c('10♦'))).toBe('10♦');
  });

  it('sorts cards by value and by groups as lossless permutations', () => {
    const hand = [c('2♥'), c('7♦'), c('3♠'), c('7♠'), c('5♣'), c('4♦'), c('6♥'), c('3♥'), c('7♣'), c('7♥')];
    const byVal = sortCardsByValue(hand);
    expect(byVal[0]).toBe(c('3♠'));
    expect(byVal[byVal.length - 1]).toBe(c('2♥'));

    const byGrp = sortCardsByGroups(hand);
    expect(byGrp).toHaveLength(hand.length);
    expect(sortCardsByValue(byGrp)).toEqual(byVal);
    // Tứ quý 7 comes first in group sort, and 2♥ goes to the end
    expect(byGrp.slice(0, 4).every((id) => getCardRank(id) === RANK_MAP['7'])).toBe(true);
    expect(byGrp[byGrp.length - 1]).toBe(c('2♥'));
  });
});

describe('Tiến Lên Miền Nam — Combo Classification', () => {
  it('classifies all 6 valid combo types accurately', () => {
    expect(classifyCombo([c('3♠')])?.type).toBe('single');
    expect(classifyCombo([c('8♠'), c('8♥')])?.type).toBe('pair');
    expect(classifyCombo([c('J♠'), c('J♣'), c('J♦')])?.type).toBe('triple');
    expect(classifyCombo([c('9♠'), c('9♣'), c('9♦'), c('9♥')])?.type).toBe('four_of_kind');

    const straight3 = classifyCombo([c('3♠'), c('4♦'), c('5♥')]);
    expect(straight3?.type).toBe('straight');
    expect(straight3?.length).toBe(3);
    expect(straight3?.maxCardId).toBe(c('5♥'));

    const straightToAce = classifyCombo([c('Q♠'), c('K♣'), c('A♦')]);
    expect(straightToAce?.type).toBe('straight');
    expect(straightToAce?.maxRank).toBe(11);

    const threeDoubleSeq = classifyCombo([c('5♠'), c('5♥'), c('6♣'), c('6♦'), c('7♠'), c('7♣')]);
    expect(threeDoubleSeq?.type).toBe('double_seq');
    expect(threeDoubleSeq?.pairCount).toBe(3);
    expect(threeDoubleSeq?.length).toBe(6);

    const fourDoubleSeq = classifyCombo([
      c('8♠'), c('8♣'), c('9♦'), c('9♥'), c('10♠'), c('10♥'), c('J♣'), c('J♦'),
    ]);
    expect(fourDoubleSeq?.type).toBe('double_seq');
    expect(fourDoubleSeq?.pairCount).toBe(4);
    expect(fourDoubleSeq?.length).toBe(8);
  });

  it('rejects invalid combos including straights/double_seq with 2s', () => {
    expect(classifyCombo([])).toBeNull();
    expect(classifyCombo([-1])).toBeNull();
    expect(classifyCombo([52])).toBeNull();
    expect(classifyCombo([c('3♠'), c('3♠')])).toBeNull(); // duplicate
    expect(classifyCombo([c('3♠'), c('4♠')])).toBeNull(); // 2-card run invalid
    expect(classifyCombo([c('3♠'), c('4♠'), c('6♠')])).toBeNull(); // gap
    // NO 2s allowed in straights!
    expect(classifyCombo([c('Q♠'), c('K♣'), c('A♦'), c('2♥')])).toBeNull();
    expect(classifyCombo([c('K♠'), c('A♣'), c('2♦')])).toBeNull();
    expect(classifyCombo([c('2♠'), c('3♣'), c('4♦')])).toBeNull();
    // NO 2s allowed in double_seq!
    expect(classifyCombo([c('K♠'), c('K♣'), c('A♦'), c('A♥'), c('2♠'), c('2♥')])).toBeNull();
    // Only 2 consecutive pairs (4 cards) is NOT a valid double_seq
    expect(classifyCombo([c('5♠'), c('5♣'), c('6♦'), c('6♥')])).toBeNull();
  });
});

describe('Tiến Lên Miền Nam — Beating Rules & ALL Chặt Heo Cases', () => {
  it('enforces standard same-type same-length comparisons', () => {
    // Singles: higher rank or higher suit wins
    expect(canBeatCombo(classifyCombo([c('3♣')])!, classifyCombo([c('3♠')])!)).toBe(true);
    expect(canBeatCombo(classifyCombo([c('3♠')])!, classifyCombo([c('3♥')])!)).toBe(false);
    expect(canBeatCombo(classifyCombo([c('2♥')])!, classifyCombo([c('2♦')])!)).toBe(true);

    // Pairs: higher top suit beats same rank pair
    expect(canBeatCombo(classifyCombo([c('7♦'), c('7♥')])!, classifyCombo([c('7♠'), c('7♣')])!)).toBe(true);
    expect(canBeatCombo(classifyCombo([c('2♦'), c('2♥')])!, classifyCombo([c('2♠'), c('2♣')])!)).toBe(true);

    // Triples
    expect(canBeatCombo(classifyCombo([c('K♠'), c('K♣'), c('K♦')])!, classifyCombo([c('Q♠'), c('Q♣'), c('Q♥')])!)).toBe(true);

    // Straights: same length & higher maxCardId (even same top rank, higher suit)
    const s1 = classifyCombo([c('4♥'), c('5♥'), c('6♣')])!;
    const s2 = classifyCombo([c('4♠'), c('5♠'), c('6♦')])!;
    const sLong = classifyCombo([c('4♠'), c('5♠'), c('6♠'), c('7♠')])!;
    expect(canBeatCombo(s2, s1)).toBe(true);
    expect(canBeatCombo(s1, s2)).toBe(false);
    expect(canBeatCombo(sLong, s1)).toBe(false); // mismatched length
  });

  it('supports ALL Chặt Heo rules authentically', () => {
    const singleAce = classifyCombo([c('A♥')])!;
    const singlePigBlack = classifyCombo([c('2♠')])!;
    const singlePigRed = classifyCombo([c('2♥')])!;
    const pairPig = classifyCombo([c('2♣'), c('2♥')])!;
    const threeDSLow = classifyCombo([c('3♠'), c('3♣'), c('4♠'), c('4♣'), c('5♠'), c('5♣')])!;
    const threeDSHigh = classifyCombo([c('6♠'), c('6♣'), c('7♠'), c('7♣'), c('8♠'), c('8♥')])!;
    const quadLow = classifyCombo([c('4♠'), c('4♣'), c('4♦'), c('4♥')])!;
    const quadHigh = classifyCombo([c('9♠'), c('9♣'), c('9♦'), c('9♥')])!;
    const fourDSLow = classifyCombo([c('3♠'), c('3♣'), c('4♠'), c('4♣'), c('5♠'), c('5♣'), c('6♠'), c('6♣')])!;
    const fourDSHigh = classifyCombo([c('7♠'), c('7♣'), c('8♠'), c('8♣'), c('9♠'), c('9♣'), c('10♠'), c('10♥')])!;

    // 3 đôi thông beats single 2 (any suit) and smaller 3 đôi thông — NOT pair of 2s or non-2 single
    expect(canBeatCombo(threeDSLow, singlePigBlack)).toBe(true);
    expect(canBeatCombo(threeDSLow, singlePigRed)).toBe(true);
    expect(canBeatCombo(threeDSHigh, threeDSLow)).toBe(true);
    expect(canBeatCombo(threeDSLow, threeDSHigh)).toBe(false);
    expect(canBeatCombo(threeDSLow, pairPig)).toBe(false);
    expect(canBeatCombo(threeDSLow, singleAce)).toBe(false);
    expect(canBeatCombo(threeDSHigh, quadLow)).toBe(false);

    // Tứ quý beats single 2, pair of 2s, 3 đôi thông, and smaller tứ quý — NOT 4 đôi thông
    expect(canBeatCombo(quadLow, singlePigBlack)).toBe(true);
    expect(canBeatCombo(quadLow, singlePigRed)).toBe(true);
    expect(canBeatCombo(quadLow, pairPig)).toBe(true);
    expect(canBeatCombo(quadLow, threeDSHigh)).toBe(true);
    expect(canBeatCombo(quadHigh, quadLow)).toBe(true);
    expect(canBeatCombo(quadLow, quadHigh)).toBe(false);
    expect(canBeatCombo(quadHigh, fourDSLow)).toBe(false);
    expect(canBeatCombo(quadLow, singleAce)).toBe(false);

    // 4 đôi thông beats single 2, pair of 2s, 3 đôi thông, tứ quý, and smaller 4 đôi thông!
    expect(canBeatCombo(fourDSLow, singlePigRed)).toBe(true);
    expect(canBeatCombo(fourDSLow, pairPig)).toBe(true);
    expect(canBeatCombo(fourDSLow, threeDSHigh)).toBe(true);
    expect(canBeatCombo(fourDSLow, quadHigh)).toBe(true);
    expect(canBeatCombo(fourDSHigh, fourDSLow)).toBe(true);
    expect(canBeatCombo(fourDSLow, fourDSHigh)).toBe(false);
  });
});

describe('Tiến Lên Miền Nam — Tới Trắng (Instant Win)', () => {
  it('detects all 4 Tới Trắng hands and ignores normal hands', () => {
    // 1. Tứ quý 2
    const quad2Hand = [
      c('3♠'), c('5♣'), c('7♦'), c('8♠'), c('9♣'), c('10♦'), c('J♠'), c('Q♣'), c('K♦'),
      c('2♠'), c('2♣'), c('2♦'), c('2♥'),
    ];
    expect(checkTienLenInstantWin(quad2Hand)).toBe('tu_quy_2');

    // 2. Sảnh Rồng (3..A + 1 extra card)
    const dragonHand = [
      c('3♠'), c('4♣'), c('5♦'), c('6♥'), c('7♠'), c('8♣'), c('9♦'), c('10♥'),
      c('J♠'), c('Q♣'), c('K♦'), c('A♥'), c('7♦'),
    ];
    expect(checkTienLenInstantWin(dragonHand)).toBe('sanh_rong');

    // 3. 5 đôi thông (3..7 pairs + 3 singles)
    const fiveDoubleSeqHand = [
      c('3♠'), c('3♣'), c('4♠'), c('4♣'), c('5♠'), c('5♣'), c('6♠'), c('6♣'), c('7♠'), c('7♣'),
      c('9♦'), c('J♥'), c('A♠'),
    ];
    expect(checkTienLenInstantWin(fiveDoubleSeqHand)).toBe('nam_doi_thong');

    // 4. 6 đôi (non-consecutive pairs, including a quad counting as 2 pairs)
    const sixPairsHand = [
      c('3♠'), c('3♥'), c('5♠'), c('5♣'), c('5♦'), c('5♥'),
      c('8♣'), c('8♦'), c('J♠'), c('J♥'), c('2♠'), c('2♦'), c('A♣'),
    ];
    expect(checkTienLenInstantWin(sixPairsHand)).toBe('sau_doi');

    // Ordinary hand (only 5 pairs, 4 đôi thông, no dragon, no quad 2) -> null
    const normalHand = [
      c('3♠'), c('3♣'), c('4♠'), c('4♣'), c('5♠'), c('5♣'), c('6♠'), c('6♣'),
      c('9♦'), c('9♥'), c('J♠'), c('K♣'), c('2♥'),
    ];
    expect(checkTienLenInstantWin(normalHand)).toBeNull();
  });

  it('triggers Tới Trắng on deal when rng deals an instant-win hand', () => {
    // Craft an RNG whose Fisher-Yates shuffle leaves deck in ascending order (0..51),
    // giving player 0 cards 0..12 = 3♠,3♣,3♦,3♥, 4♠,4♣,4♦,4♥, 5♠,5♣,5♦,5♥, 6♠ -> 6 pairs!
    const identityShuffleRng: TienLenRngProvider = {
      nextFloat: () => 0.999999, // floor(0.999999 * (i + 1)) === i -> swaps i with i
      now: () => 1700000000000,
    };
    const state = createInitialTienLenState(twoHumans, DEFAULT_TIENLEN_SETTINGS, identityShuffleRng);
    expect(state.phase).toBe('round_over');
    expect(state.lastBanner).toBe('👑 TỚI TRẮNG!');
    expect(state.winnerId).toBe('vinh');
    expect(state.instantWin?.type).toBe('sau_doi');
    expect(state.scores.vinh).toBe(5);
  });
});

describe('Tiến Lên Miền Nam — Engine Turns, Passing, Chặt Heo & Rounds', () => {
  it('enforces Round 1 lowest card lead, trick clearing on pass, and Chặt Heo banner', () => {
    const rng = createSeededRng(777);
    let state = createInitialTienLenState(fourBots, { instantWinEnabled: false }, rng);

    expect(state.phase).toBe('playing');
    expect(state.round).toBe(1);
    expect(state.requiredFirstCardId).toBe(0); // 3♠ in 4-player game!

    const starter = state.players[state.currentPlayerIndex];
    expect(starter.hand).toContain(0);

    // Reject passing on empty table
    const badPass = applyTienLenAction(state, { type: 'PASS_TURN', playerId: starter.id }, rng);
    expect(badPass.ok).toBe(false);

    // Reject first play missing 3♠
    const nonLowestCard = starter.hand.find((id) => id !== 0)!;
    const badFirst = applyTienLenAction(
      state,
      { type: 'PLAY_CARDS', playerId: starter.id, cardIds: [nonLowestCard] },
      rng
    );
    expect(badFirst.ok).toBe(false);

    // Accept play including 3♠
    const okFirst = applyTienLenAction(
      state,
      { type: 'PLAY_CARDS', playerId: starter.id, cardIds: [0] },
      rng
    );
    expect(okFirst.ok).toBe(true);
    state = okFirst.state;
    expect(state.requiredFirstCardId).toBeNull();
    expect(state.tableCards).toEqual([0]);

    // All 3 other players pass -> table clears and starter leads freely again!
    for (let i = 0; i < 3; i++) {
      const curr = state.players[state.currentPlayerIndex];
      const passRes = applyTienLenAction(state, { type: 'PASS_TURN', playerId: curr.id }, rng);
      expect(passRes.ok).toBe(true);
      state = passRes.state;
    }

    expect(state.tableCards).toEqual([]);
    expect(state.tableCombo).toBeNull();
    expect(state.passedPlayerIds).toEqual([]);
    expect(state.players[state.currentPlayerIndex].id).toBe(starter.id);

    // Construct a direct Chặt Heo scenario to verify banner & bonus point
    const chatState: TienLenState = {
      ...state,
      players: [
        {
          ...state.players[0],
          hand: [c('5♠'), c('2♥')],
          finished: false,
          finishRank: null,
        },
        {
          ...state.players[1],
          hand: [c('6♠'), c('6♣'), c('6♦'), c('6♥'), c('K♠')],
          finished: false,
          finishRank: null,
        },
        {
          ...state.players[2],
          hand: [c('8♠'), c('9♣')],
          finished: false,
          finishRank: null,
        },
        {
          ...state.players[3],
          hand: [c('10♠'), c('J♣')],
          finished: false,
          finishRank: null,
        },
      ],
      currentPlayerIndex: 0,
      tableCards: [],
      tableCombo: null,
      lastPlayedBy: null,
      passedPlayerIds: [],
      requiredFirstCardId: null,
      lastBanner: null,
    };

    const pigPlay = applyTienLenAction(
      chatState,
      { type: 'PLAY_CARDS', playerId: chatState.players[0].id, cardIds: [c('2♥')] },
      rng
    );
    expect(pigPlay.ok).toBe(true);

    const prevScore = pigPlay.state.scores[chatState.players[1].id];
    const quadCut = applyTienLenAction(
      pigPlay.state,
      {
        type: 'PLAY_CARDS',
        playerId: chatState.players[1].id,
        cardIds: [c('6♠'), c('6♣'), c('6♦'), c('6♥')],
      },
      rng
    );
    expect(quadCut.ok).toBe(true);
    expect(quadCut.state.lastBanner).toBe('🔥 CHẶT HEO!');
    expect(quadCut.state.scores[chatState.players[1].id]).toBe(prevScore + 1);
  });

  it('handles hưởng sái lead inheritance when trick leader finishes and others pass', () => {
    const rng = createSeededRng(101);
    const base = createInitialTienLenState(fourBots, { instantWinEnabled: false }, rng);
    const custom: TienLenState = {
      ...base,
      players: [
        { ...base.players[0], hand: [c('2♥')], finished: false, finishRank: null },
        { ...base.players[1], hand: [c('3♠'), c('4♣')], finished: false, finishRank: null },
        { ...base.players[2], hand: [c('5♠'), c('6♣')], finished: false, finishRank: null },
        { ...base.players[3], hand: [c('7♠'), c('8♣')], finished: false, finishRank: null },
      ],
      currentPlayerIndex: 0,
      tableCards: [],
      tableCombo: null,
      lastPlayedBy: null,
      passedPlayerIds: [],
      requiredFirstCardId: null,
    };

    // Player 0 plays last card 2♥ and finishes 1st
    let res = applyTienLenAction(custom, { type: 'PLAY_CARDS', playerId: 'bot1', cardIds: [c('2♥')] }, rng);
    expect(res.ok).toBe(true);
    expect(res.state.players[0].finished).toBe(true);
    expect(res.state.players[res.state.currentPlayerIndex].id).toBe('bot2');

    // bot2, bot3, bot4 all pass -> table clears and bot2 (clockwise after bot1) inherits free lead!
    for (const pid of ['bot2', 'bot3', 'bot4']) {
      res = applyTienLenAction(res.state, { type: 'PASS_TURN', playerId: pid }, rng);
      expect(res.ok).toBe(true);
    }
    expect(res.state.tableCombo).toBeNull();
    expect(res.state.passedPlayerIds).toEqual([]);
    expect(res.state.players[res.state.currentPlayerIndex].id).toBe('bot2');
  });

  it('keeps cumulative scores and lets previous winner lead freely on NEXT_ROUND', () => {
    const rng = createSeededRng(2024);
    let state = createInitialTienLenState(fourBots, { instantWinEnabled: false }, rng);

    let steps = 0;
    while (state.phase === 'playing' && steps < 400) {
      const action = getNextTienLenBotAction(state);
      expect(action).not.toBeNull();
      const res = applyTienLenAction(state, action!, rng);
      expect(res.ok).toBe(true);
      state = res.state;
      steps++;
    }

    expect(state.phase).toBe('round_over');
    const round1Winner = state.winnerId!;
    const scoreSnapshot = { ...state.scores };
    expect(scoreSnapshot[round1Winner]).toBeGreaterThanOrEqual(3);

    // Bot returns null during round_over
    expect(getNextTienLenBotAction(state)).toBeNull();

    // Advance to Round 2
    const nextRes = applyTienLenAction(state, { type: 'NEXT_ROUND', playerId: 'bot1' }, rng);
    expect(nextRes.ok).toBe(true);
    const r2 = nextRes.state;
    expect(r2.round).toBe(2);
    expect(r2.scores[round1Winner]).toBeGreaterThanOrEqual(scoreSnapshot[round1Winner]);
    expect(r2.requiredFirstCardId).toBeNull();
    if (r2.phase === 'playing') {
      expect(r2.players[r2.currentPlayerIndex].id).toBe(round1Winner);
    }
  });
});

describe('Tiến Lên Miền Nam — 30-Game 4-Bot Full Simulation (Zero Stalls)', () => {
  it('completes 30 full 4-Bot games cleanly with 0 stalls and 0 invalid actions', () => {
    let totalTurns = 0;
    let instantWins = 0;

    for (let game = 1; game <= 30; game++) {
      const rng = createSeededRng(game * 7919 + 13);
      let state = createInitialTienLenState(fourBots, DEFAULT_TIENLEN_SETTINGS, rng);

      if (state.phase === 'round_over') {
        instantWins++;
        expect(state.instantWin).not.toBeNull();
        expect(state.winnerId).not.toBeNull();
        continue;
      }

      let steps = 0;
      const MAX_STEPS = 450;

      while (state.phase === 'playing' && steps < MAX_STEPS) {
        const action = getNextTienLenBotAction(state);
        expect(action, `Bot stalled on game ${game}, step ${steps}`).not.toBeNull();

        const res = applyTienLenAction(state, action!, rng);
        expect(
          res.ok,
          `Invalid bot action on game ${game}, step ${steps}: ${res.error}`
        ).toBe(true);

        state = res.state;
        steps++;
      }

      totalTurns += steps;
      expect(state.phase, `Game ${game} failed to finish within ${MAX_STEPS} steps`).toBe('round_over');
      expect(state.winnerId).not.toBeNull();
      expect(state.finishOrder).toHaveLength(4);
      expect(new Set(state.finishOrder).size).toBe(4);
      expect(state.lastRoundResults).toHaveLength(4);
      expect(state.players.filter((p) => p.finished).length).toBeGreaterThanOrEqual(3);
    }

    expect(totalTurns + instantWins).toBeGreaterThan(0);
  });

  it('also completes 2-Bot and 3-Bot games cleanly with 0 stalls', () => {
    for (const count of [2, 3]) {
      const players = fourBots.slice(0, count);
      for (let g = 1; g <= 5; g++) {
        const rng = createSeededRng(count * 1000 + g * 97);
        let state = createInitialTienLenState(players, DEFAULT_TIENLEN_SETTINGS, rng);
        let steps = 0;
        while (state.phase === 'playing' && steps < 350) {
          const action = getNextTienLenBotAction(state);
          expect(action).not.toBeNull();
          const res = applyTienLenAction(state, action!, rng);
          expect(res.ok).toBe(true);
          state = res.state;
          steps++;
        }
        expect(state.phase).toBe('round_over');
        expect(state.finishOrder).toHaveLength(count);
      }
    }
  });
});
