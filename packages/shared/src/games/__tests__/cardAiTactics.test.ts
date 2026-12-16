import { describe, expect, it } from 'vitest';
import type { RngProvider } from '../monopoly/types.js';
import {
  applyTienLenAction,
  classifyCombo,
  createInitialTienLenState,
  getNextTienLenBotAction,
  type TienLenState,
} from '../tienlen/index.js';
import {
  applySamLocAction,
  classifySamLocCombo,
  createInitialSamLocState,
  getNextSamLocBotAction,
  type SamLocState,
} from '../samloc/index.js';
import {
  applyGinRummyAction,
  createInitialGinRummyState,
  getNextGinRummyBotAction,
  type GinCard,
  type GinRummyState,
} from '../ginrummy/index.js';
import {
  applyHeartsAction,
  createInitialHeartsState,
  getNextHeartsBotAction,
  type HeartsCard,
  type HeartsState,
} from '../hearts/index.js';
import {
  applySpadesAction,
  createInitialSpadesState,
  getNextSpadesBotAction,
  type SpadesCard,
  type SpadesState,
} from '../spades/index.js';
import {
  applyCribbageAction,
  createInitialCribbageState,
  getNextCribbageBotAction,
  makeCribbageCard,
  type CribbageState,
} from '../cribbage/index.js';

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  let tick = 1_700_000_000_000 + seed * 1000;
  const nextFloat = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    nextFloat,
    rollDie: () => 1 + Math.floor(nextFloat() * 6),
    now: () => {
      tick += 100;
      return tick;
    },
  };
}

function ginCard(suit: GinCard['suit'], rank: GinCard['rank']): GinCard {
  const prefix = suit[0].toUpperCase();
  return { id: `${prefix}-${rank}`, suit, rank };
}

function heartsCard(rank: HeartsCard['rank'], suit: HeartsCard['suit']): HeartsCard {
  return { id: `${rank}_${suit}`, rank, suit };
}

function spadesCard(suit: SpadesCard['suit'], rank: SpadesCard['rank']): SpadesCard {
  return { id: `${suit}-${rank}`, suit, rank };
}

describe('Multi-Seed Flagship Card AI Tactical Verification Suite', () => {
  it('TienLen: plays low winning singles/pairs cleanly and executes 10 full seeds with 0 rejected actions', () => {
    const rng = createSeededRng(1001);
    const base = createInitialTienLenState(
      [
        { id: 'bot-1', name: 'Bot 1', avatarId: 'bear', color: '#E11D48', isBot: true },
        { id: 'bot-2', name: 'Bot 2', avatarId: 'cat', color: '#0EA5E9', isBot: true },
      ],
      {},
      rng,
    );

    // Tactical check 1: on table single 4♠ (4), Bot holding [5♣(9), 9♦(26), 2♥(51)] beats with 5♣ (not passing, not wasting 2♥!)
    const singleCombo = classifyCombo([4])!;
    const singleState: TienLenState = {
      ...base,
      phase: 'playing',
      currentPlayerIndex: 0,
      requiredFirstCardId: null,
      tableCards: [4],
      tableCombo: singleCombo,
      lastPlayPlayerId: 'bot-2',
      passedPlayerIds: [],
      players: [
        { ...base.players[0], hand: [9, 26, 51], finished: false },
        { ...base.players[1], hand: [12, 20, 32], finished: false },
      ],
    };
    const singleAct = getNextTienLenBotAction(singleState);
    expect(singleAct).toEqual({ type: 'PLAY_CARDS', playerId: 'bot-1', cardIds: [9] });
    expect(applyTienLenAction(singleState, singleAct!, rng).ok).toBe(true);

    // Tactical check 2: on table pair [5♠(8), 5♣(9)], Bot holding [6♠(12), 6♥(15), K♦(42), 2♠(48)] plays pair [12, 15]
    const pairCombo = classifyCombo([8, 9])!;
    const pairState: TienLenState = {
      ...singleState,
      tableCards: [8, 9],
      tableCombo: pairCombo,
      players: [
        { ...base.players[0], hand: [12, 15, 42, 48], finished: false },
        { ...base.players[1], hand: [20, 28, 36], finished: false },
      ],
    };
    const pairAct = getNextTienLenBotAction(pairState);
    expect(pairAct).toEqual({ type: 'PLAY_CARDS', playerId: 'bot-1', cardIds: [12, 15] });
    expect(applyTienLenAction(pairState, pairAct!, rng).ok).toBe(true);

    // 10 diverse seeds (2P & 4P full rounds): 0 rejected bot actions!
    for (let seed = 1; seed <= 10; seed += 1) {
      const r = createSeededRng(2000 + seed * 41);
      const count = seed % 2 === 0 ? 4 : 2;
      const roster = Array.from({ length: count }, (_, i) => ({
        id: `tl-bot-${i}`,
        name: `Bot ${i + 1}`,
        avatarId: i % 2 === 0 ? 'bear' : 'cat',
        color: '#E11D48',
        isBot: true,
      }));
      let state = createInitialTienLenState(roster, {}, r);
      let steps = 0;
      while (state.phase === 'playing' && steps < 400) {
        const act = getNextTienLenBotAction(state);
        expect(act).not.toBeNull();
        const res = applyTienLenAction(state, act!, r);
        expect(res.ok).toBe(true);
        expect(res.error).toBeUndefined();
        state = res.state;
        steps += 1;
      }
      expect(state.phase).toBe('round_over');
    }
  });

  it('SamLoc: plays low winning singles/pairs cleanly and executes 10 full seeds with 0 rejected actions', () => {
    const rng = createSeededRng(3001);
    const base = createInitialSamLocState(
      [
        { id: 'sl-1', name: 'Bot Sâm 1', avatarId: 'bear', color: '#E11D48', isBot: true },
        { id: 'sl-2', name: 'Bot Sâm 2', avatarId: 'cat', color: '#0EA5E9', isBot: true },
      ],
      {},
      rng,
    );

    // Tactical check 1: on table single 4♠ (4), Bot holding [5♣(9), 9♦(26), 2♥(51)] plays low single [9]
    const singleCombo = classifySamLocCombo([4])!;
    const singleState: SamLocState = {
      ...base,
      phase: 'playing',
      currentPlayerIndex: 0,
      requiredFirstCardId: null,
      samDeclarerId: null,
      tableCards: [4],
      tableCombo: singleCombo,
      lastPlayPlayerId: 'sl-2',
      passedPlayerIds: [],
      players: [
        { ...base.players[0], hand: [9, 26, 51], finished: false },
        { ...base.players[1], hand: [12, 20, 32], finished: false },
      ],
    };
    const singleAct = getNextSamLocBotAction(singleState);
    expect(singleAct).toEqual({ type: 'PLAY_CARDS', playerId: 'sl-1', cardIds: [9] });
    expect(applySamLocAction(singleState, singleAct!, rng).ok).toBe(true);

    // Tactical check 2: on table pair [5♠(8), 5♣(9)], Bot holding [6♠(12), 6♥(15), Q♦(38), 2♠(48)] plays [12, 15]
    const pairCombo = classifySamLocCombo([8, 9])!;
    const pairState: SamLocState = {
      ...singleState,
      tableCards: [8, 9],
      tableCombo: pairCombo,
      players: [
        { ...base.players[0], hand: [12, 15, 38, 48], finished: false },
        { ...base.players[1], hand: [20, 28, 36], finished: false },
      ],
    };
    const pairAct = getNextSamLocBotAction(pairState);
    expect(pairAct).toEqual({ type: 'PLAY_CARDS', playerId: 'sl-1', cardIds: [12, 15] });
    expect(applySamLocAction(pairState, pairAct!, rng).ok).toBe(true);

    // 10 diverse seeds (2P & 3P full rounds incl. bao_sam): 0 rejected bot actions!
    for (let seed = 1; seed <= 10; seed += 1) {
      const r = createSeededRng(4000 + seed * 37);
      const count = seed % 2 === 0 ? 3 : 2;
      const roster = Array.from({ length: count }, (_, i) => ({
        id: `sl-bot-${i}`,
        name: `Bot ${i + 1}`,
        avatarId: i % 2 === 0 ? 'bear' : 'cat',
        color: '#8B5CF6',
        isBot: true,
      }));
      let state = createInitialSamLocState(roster, {}, r);
      let steps = 0;
      while (state.phase !== 'round_over' && steps < 400) {
        const act = getNextSamLocBotAction(state);
        expect(act).not.toBeNull();
        const res = applySamLocAction(state, act!, r);
        expect(res.ok).toBe(true);
        expect(res.error).toBeUndefined();
        state = res.state;
        steps += 1;
      }
      expect(state.phase).toBe('round_over');
    }
  });

  it('GinRummy: immediately Knocks/Gins on deadwood === 0, never bounces discard, and completes 6 seeded matches', () => {
    const rng = createSeededRng(5001);
    const base = createInitialGinRummyState(
      [
        { id: 'gin-1', name: 'Bot Gin 1', avatarId: 'bear', isBot: true },
        { id: 'gin-2', name: 'Bot Gin 2', avatarId: 'cat', isBot: true },
      ],
      {},
      rng,
    );

    // Tactical check 1: 11 cards where discarding K♠ ('S-13') leaves exact 0 deadwood -> GIN!
    const ginHand11: GinCard[] = [
      ginCard('spades', 1),
      ginCard('hearts', 1),
      ginCard('diamonds', 1),
      ginCard('spades', 7),
      ginCard('hearts', 7),
      ginCard('diamonds', 7),
      ginCard('clubs', 4),
      ginCard('clubs', 5),
      ginCard('clubs', 6),
      ginCard('clubs', 7),
      ginCard('spades', 13), // sole deadwood -> discard to GIN!
    ];
    const ginReadyState: GinRummyState = {
      ...base,
      phase: 'playing',
      turnStage: 'discard',
      currentPlayerIndex: 0,
      drewFromDiscardId: null,
      players: [
        { ...base.players[0], hand: ginHand11 },
        base.players[1],
      ],
    };
    const ginAct = getNextGinRummyBotAction(ginReadyState);
    expect(ginAct).toEqual({
      type: 'KNOCK',
      playerId: 'gin-1',
      discardCardId: 'S-13',
    });
    const ginRes = applyGinRummyAction(ginReadyState, ginAct!, rng);
    expect(ginRes.error).toBeUndefined();
    expect(ginRes.state.phase).toBe('game_over');
    expect(ginRes.state.showdown?.outcome).toBe('gin');
    expect(ginRes.state.winnerId).toBe('gin-1');

    // Tactical check 2: No-bounce-discard guard when drewFromDiscardId is a high card ('H-13')
    const bounceHand11: GinCard[] = [
      ginCard('spades', 2),
      ginCard('spades', 3),
      ginCard('spades', 4),
      ginCard('hearts', 9),
      ginCard('diamonds', 5),
      ginCard('clubs', 8),
      ginCard('clubs', 11),
      ginCard('diamonds', 12),
      ginCard('hearts', 6),
      ginCard('diamonds', 2),
      ginCard('hearts', 13), // just picked from discard -> MUST NOT bounce back!
    ];
    const noBounceState: GinRummyState = {
      ...base,
      phase: 'playing',
      turnStage: 'discard',
      currentPlayerIndex: 0,
      drewFromDiscardId: 'H-13',
      players: [
        { ...base.players[0], hand: bounceHand11 },
        base.players[1],
      ],
    };
    const noBounceAct = getNextGinRummyBotAction(noBounceState);
    expect(noBounceAct).not.toBeNull();
    if (noBounceAct?.type === 'DISCARD_CARD') {
      expect(noBounceAct.cardId).not.toBe('H-13');
    } else if (noBounceAct?.type === 'KNOCK') {
      expect(noBounceAct.discardCardId).not.toBe('H-13');
    }
    expect(applyGinRummyAction(noBounceState, noBounceAct!, rng).error).toBeUndefined();

    // 6 full seeded Bot-vs-Bot matches: 0 rejected bot actions!
    for (let seed = 1; seed <= 6; seed += 1) {
      const r = createSeededRng(5500 + seed * 29);
      let state = createInitialGinRummyState(
        [
          { id: 'gb-1', name: 'Bot 1', avatarId: 'bear', isBot: true },
          { id: 'gb-2', name: 'Bot 2', avatarId: 'cat', isBot: true },
        ],
        {},
        r,
      );
      let steps = 0;
      while (state.phase === 'playing' && steps < 250) {
        const act = getNextGinRummyBotAction(state);
        expect(act).not.toBeNull();
        const res = applyGinRummyAction(state, act!, r);
        expect(res.error).toBeUndefined();
        state = res.state;
        steps += 1;
      }
      expect(state.phase).toBe('game_over');
    }
  });

  it('Hearts: immediately dumps Q♠ when void in lead suit, ducks Q♠ under A♠, and plays 6 clean hands', () => {
    const rng = createSeededRng(6001);
    const base = createInitialHeartsState(
      [
        { id: 'h-1', name: 'Bot H1', avatarId: 'bear', isBot: true },
        { id: 'h-2', name: 'Bot H2', avatarId: 'cat', isBot: true },
      ],
      {},
      rng,
    );

    // Tactical check 1: Opponent leads A♣ (14_0), Bot is void in Clubs and holds Q♠ (12_2) -> dumps Q♠!
    const voidDumpState: HeartsState = {
      ...base,
      phase: 'playing',
      currentPlayerIndex: 1,
      tricksPlayed: 2, // not trick 0 so penalties are unlocked
      currentTrick: [{ playerId: 'h-1', card: heartsCard(14, 0) }],
      players: [
        { ...base.players[0], hand: [heartsCard(5, 0), heartsCard(9, 1), heartsCard(10, 2)] },
        {
          ...base.players[1],
          hand: [
            heartsCard(12, 2), // Q♠!
            heartsCard(9, 1),
            heartsCard(8, 3),
            heartsCard(4, 1),
          ],
        },
      ],
    };
    const dumpAct = getNextHeartsBotAction(voidDumpState);
    expect(dumpAct).toEqual({ type: 'PLAY_CARD', playerId: 'h-2', cardId: '12_2' });
    expect(applyHeartsAction(voidDumpState, dumpAct!, rng).error).toBeUndefined();

    // Tactical check 2: Opponent leads A♠ (14_2), Bot holding [Q♠(12_2), 4♠(4_2)] ducks Q♠ right under A♠!
    const duckQsState: HeartsState = {
      ...voidDumpState,
      currentTrick: [{ playerId: 'h-1', card: heartsCard(14, 2) }],
      players: [
        base.players[0],
        {
          ...base.players[1],
          hand: [heartsCard(12, 2), heartsCard(4, 2), heartsCard(6, 1)],
        },
      ],
    };
    const duckAct = getNextHeartsBotAction(duckQsState);
    expect(duckAct).toEqual({ type: 'PLAY_CARD', playerId: 'h-2', cardId: '12_2' });
    expect(applyHeartsAction(duckQsState, duckAct!, rng).error).toBeUndefined();

    // 6 seeded Bot-vs-Bot full hands: 0 rejected bot actions!
    for (let seed = 1; seed <= 6; seed += 1) {
      const r = createSeededRng(6500 + seed * 43);
      let state = createInitialHeartsState(
        [
          { id: 'hb-1', name: 'Bot 1', avatarId: 'bear', isBot: true },
          { id: 'hb-2', name: 'Bot 2', avatarId: 'cat', isBot: true },
        ],
        {},
        r,
      );
      let steps = 0;
      while (state.phase === 'playing' && steps < 120) {
        const act = getNextHeartsBotAction(state);
        expect(act).not.toBeNull();
        const res = applyHeartsAction(state, act!, r);
        expect(res.error).toBeUndefined();
        state = res.state;
        steps += 1;
      }
      expect(state.phase === 'hand_over' || state.phase === 'game_over').toBe(true);
    }
  });

  it('Spades: cuts cleanly with lowest Trump Spade when void, strictly obeys follow-suit, and plays 6 clean hands', () => {
    const rng = createSeededRng(7001);
    const base = createInitialSpadesState(
      [
        { id: 'sp-1', name: 'Bot S1', avatarId: 'bear', isBot: true },
        { id: 'sp-2', name: 'Bot S2', avatarId: 'cat', isBot: true },
      ],
      {},
      rng,
    );

    // Tactical check 1: Opponent leads A♦ (1-14), Bot needs tricks (bid 3, won 1), void in ♦ -> cuts with lowest Spade 5♠ (3-5)!
    const trumpCutState: SpadesState = {
      ...base,
      phase: 'playing',
      currentPlayerIndex: 1,
      spadesBroken: true,
      currentTrick: [{ playerId: 'sp-1', card: spadesCard(1, 14) }],
      players: [
        { ...base.players[0], bid: 3, tricksWon: 1, hand: [spadesCard(0, 7), spadesCard(2, 9)] },
        {
          ...base.players[1],
          bid: 3,
          tricksWon: 1,
          hand: [
            spadesCard(3, 5), // 5♠ lowest trump!
            spadesCard(3, 13), // K♠ save for later!
            spadesCard(0, 4),
            spadesCard(2, 8),
          ],
        },
      ],
    };
    const cutAct = getNextSpadesBotAction(trumpCutState);
    expect(cutAct).toEqual({ type: 'PLAY_CARD', playerId: 'sp-2', cardId: '3-5' });
    expect(applySpadesAction(trumpCutState, cutAct!, rng).error).toBeUndefined();

    // Tactical check 2: Opponent leads 7♦ (1-7), Bot holds 10♦ (1-10) + Spades -> MUST strictly follow ♦ (never revoke)!
    const followSuitState: SpadesState = {
      ...trumpCutState,
      currentTrick: [{ playerId: 'sp-1', card: spadesCard(1, 7) }],
      players: [
        trumpCutState.players[0],
        {
          ...trumpCutState.players[1],
          hand: [spadesCard(1, 10), spadesCard(3, 2), spadesCard(3, 14)],
        },
      ],
    };
    const followAct = getNextSpadesBotAction(followSuitState);
    expect(followAct).toEqual({ type: 'PLAY_CARD', playerId: 'sp-2', cardId: '1-10' });
    expect(applySpadesAction(followSuitState, followAct!, rng).error).toBeUndefined();

    // 6 seeded Bot-vs-Bot full Spades hands (bidding + playing): 0 rejected bot actions!
    for (let seed = 1; seed <= 6; seed += 1) {
      const r = createSeededRng(7500 + seed * 31);
      let state = createInitialSpadesState(
        [
          { id: 'sb-1', name: 'Bot 1', avatarId: 'bear', isBot: true },
          { id: 'sb-2', name: 'Bot 2', avatarId: 'cat', isBot: true },
        ],
        {},
        r,
      );
      let steps = 0;
      while ((state.phase === 'bidding' || state.phase === 'playing') && steps < 120) {
        const act = getNextSpadesBotAction(state);
        expect(act).not.toBeNull();
        const res = applySpadesAction(state, act!, r);
        expect(res.error).toBeUndefined();
        state = res.state;
        steps += 1;
      }
      expect(state.phase === 'hand_over' || state.phase === 'game_over').toBe(true);
    }
  });

  it('Cribbage: hits exact 15/31/Pair during Pegging, calls CALL_GO cleanly when >31, and finishes 6 seeded matches', () => {
    const rng = createSeededRng(8001);
    const base = createInitialCribbageState(
      [
        { id: 'cr-1', name: 'Bot C1', avatarId: 'bear', isBot: true },
        { id: 'cr-2', name: 'Bot C2', avatarId: 'cat', isBot: true },
      ],
      {},
      rng,
    );

    const basePeg: CribbageState = {
      ...base,
      stage: 'pegging',
      dealerIndex: 0,
      currentPlayerIndex: 1,
      starter: makeCribbageCard(2, 'C'),
      discardedPlayerIds: ['cr-1', 'cr-2'],
    };

    // Tactical check 1: pegCount=5 -> plays 10♠ for exact 15 (+2)!
    const hit15State: CribbageState = {
      ...basePeg,
      pegCount: 5,
      pegSequence: [
        { playerId: 'cr-1', side: 0, card: makeCribbageCard(5, 'H'), countAfter: 5, pointsScored: 0, reason: null },
      ],
      lastPegPlayerIndex: 0,
      players: [
        basePeg.players[0],
        {
          ...basePeg.players[1],
          pegHand: [makeCribbageCard(10, 'S'), makeCribbageCard(3, 'D'), makeCribbageCard(7, 'C')],
        },
      ],
    };
    const act15 = getNextCribbageBotAction(hit15State);
    expect(act15).toEqual({ type: 'PLAY_PEG_CARD', playerId: 'cr-2', cardId: '10S' });
    const res15 = applyCribbageAction(hit15State, act15!, rng);
    expect(res15.error).toBeUndefined();
    expect(res15.state.players[1].score).toBe(2);

    // Tactical check 2: pegCount=24 (10♣, 8♦, 6♥) -> plays 7♠ for exact 31 (+2) AND out-of-order Run 6-7-8 (+3) = +5!
    const hit31State: CribbageState = {
      ...basePeg,
      pegCount: 24,
      pegSequence: [
        { playerId: 'cr-1', side: 0, card: makeCribbageCard(10, 'C'), countAfter: 10, pointsScored: 0, reason: null },
        { playerId: 'cr-2', side: 1, card: makeCribbageCard(8, 'D'), countAfter: 18, pointsScored: 0, reason: null },
        { playerId: 'cr-1', side: 0, card: makeCribbageCard(6, 'H'), countAfter: 24, pointsScored: 0, reason: null },
      ],
      lastPegPlayerIndex: 0,
      players: [
        basePeg.players[0],
        {
          ...basePeg.players[1],
          pegHand: [makeCribbageCard(7, 'S'), makeCribbageCard(2, 'C'), makeCribbageCard(9, 'D')],
        },
      ],
    };
    const act31 = getNextCribbageBotAction(hit31State);
    expect(act31).toEqual({ type: 'PLAY_PEG_CARD', playerId: 'cr-2', cardId: '7S' });
    const res31 = applyCribbageAction(hit31State, act31!, rng);
    expect(res31.error).toBeUndefined();
    expect(res31.state.players[1].score).toBe(5);

    // Tactical check 3: pegCount=9 (9♠) -> plays 9♥ for Pair (+2)!
    const hitPairState: CribbageState = {
      ...basePeg,
      pegCount: 9,
      pegSequence: [
        { playerId: 'cr-1', side: 0, card: makeCribbageCard(9, 'S'), countAfter: 9, pointsScored: 0, reason: null },
      ],
      lastPegPlayerIndex: 0,
      players: [
        basePeg.players[0],
        {
          ...basePeg.players[1],
          pegHand: [makeCribbageCard(9, 'H'), makeCribbageCard(4, 'C'), makeCribbageCard(2, 'D')],
        },
      ],
    };
    const actPair = getNextCribbageBotAction(hitPairState);
    expect(actPair).toEqual({ type: 'PLAY_PEG_CARD', playerId: 'cr-2', cardId: '9H' });
    expect(applyCribbageAction(hitPairState, actPair!, rng).state.players[1].score).toBe(2);

    // Tactical check 4: pegCount=27, holding only [8♠, 10♦] -> emits CALL_GO cleanly (never > 31)!
    const goState: CribbageState = {
      ...basePeg,
      pegCount: 27,
      pegSequence: [
        { playerId: 'cr-1', side: 0, card: makeCribbageCard(10, 'S'), countAfter: 10, pointsScored: 0, reason: null },
        { playerId: 'cr-2', side: 1, card: makeCribbageCard(9, 'C'), countAfter: 19, pointsScored: 0, reason: null },
        { playerId: 'cr-1', side: 0, card: makeCribbageCard(8, 'H'), countAfter: 27, pointsScored: 0, reason: null },
      ],
      lastPegPlayerIndex: 0,
      players: [
        { ...basePeg.players[0], pegHand: [makeCribbageCard(10, 'H')] },
        {
          ...basePeg.players[1],
          pegHand: [makeCribbageCard(8, 'S'), makeCribbageCard(10, 'D')],
        },
      ],
    };
    const actGo = getNextCribbageBotAction(goState);
    expect(actGo).toEqual({ type: 'CALL_GO', playerId: 'cr-2' });
    expect(applyCribbageAction(goState, actGo!, rng).error).toBeUndefined();

    // 6 seeded full 61-point Bot-vs-Bot matches: pegCount NEVER > 31 & 0 rejected bot actions!
    for (let seed = 1; seed <= 6; seed += 1) {
      const r = createSeededRng(8500 + seed * 47);
      let state = createInitialCribbageState(
        [
          { id: 'cb-1', name: 'Bot 1', avatarId: 'bear', isBot: true },
          { id: 'cb-2', name: 'Bot 2', avatarId: 'cat', isBot: true },
        ],
        {},
        r,
      );
      let steps = 0;
      while (state.phase === 'playing' && steps < 450) {
        expect(state.pegCount).toBeLessThanOrEqual(31);
        const act = getNextCribbageBotAction(state);
        expect(act).not.toBeNull();
        const res = applyCribbageAction(state, act!, r);
        expect(res.error).toBeUndefined();
        state = res.state;
        steps += 1;
      }
      expect(state.phase).toBe('game_over');
      expect(state.winnerId).toBeTruthy();
    }
  });
});
