import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIARS_DICE_SETTINGS,
  LIARS_DICE_STARTING_DICE,
  applyLiarsDiceAction,
  computeLiarsDiceRecommendation,
  countLiarsDiceMatches,
  createInitialLiarsDiceState,
  getMinimumNextLiarsBid,
  getNextLiarsDiceBotAction,
  getPendingLiarsDiceBotPlayerId,
  isValidLiarsBid,
  type LiarsDicePlayerInput,
  type RngProvider,
} from '../liarsdice/index.js';

function createSeededRng(seed = 9292): RngProvider {
  let s = seed >>> 0;
  let nowTick = 1_760_000_000_000;
  const nextFloat = () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    rollDie: () => Math.floor(nextFloat() * 6) + 1,
    nextFloat,
    now: () => {
      nowTick += 1000;
      return nowTick;
    },
  };
}

const HUMAN_COUPLE: LiarsDicePlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Linh', avatarId: 'bunny', color: '#2563EB', isBot: false },
];

const HUMAN_VS_BOT: LiarsDicePlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'bot1', name: 'Cướp Biển Bot', avatarId: 'cat', color: '#2563EB', isBot: true },
];

const BOT_VS_BOT: LiarsDicePlayerInput[] = [
  { id: 'bot1', name: 'Bot A', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot2', name: 'Bot B', avatarId: 'bunny', color: '#2563EB', isBot: true },
];

const FOUR_BOTS: LiarsDicePlayerInput[] = [
  { id: 'b1', name: 'Bot 1', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'b2', name: 'Bot 2', avatarId: 'bunny', color: '#2563EB', isBot: true },
  { id: 'b3', name: 'Bot 3', avatarId: 'cat', color: '#16A34A', isBot: true },
  { id: 'b4', name: 'Bot 4', avatarId: 'fox', color: '#D97706', isBot: true },
];

function findHighUnicodeTofu(text: string): string[] {
  const bad: string[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((cp >= 0x1f9c0 && cp <= 0x1f9ff) || cp >= 0x1fa70) {
      bad.push(`${ch}(U+${cp.toString(16).toUpperCase()})`);
    }
  }
  return bad;
}

describe('liarsdice engine (Game #92 — Xúc Xắc Nói Dối)', () => {
  it('enforces strict bid escalation, wrong-turn guard, and pre-bid CALL_LIAR rejection', () => {
    const rng = createSeededRng(101);
    let state = createInitialLiarsDiceState(HUMAN_COUPLE, DEFAULT_LIARS_DICE_SETTINGS, rng);

    expect(state.phase).toBe('bidding');
    expect(state.totalDiceOnTable).toBe(LIARS_DICE_STARTING_DICE * 2);
    expect(state.players[0].dice.length).toBe(4);
    expect(state.players[1].dice.length).toBe(4);

    // Pre-bid CALL_LIAR rejected
    expect(applyLiarsDiceAction(state, { type: 'CALL_LIAR', playerId: 'p1' }, rng).ok).toBe(false);

    // Wrong-turn player rejected
    expect(
      applyLiarsDiceAction(
        state,
        { type: 'PLACE_BID', playerId: 'p2', quantity: 2, face: 4 },
        rng
      ).ok
    ).toBe(false);

    // Invalid face 1 or quantity > totalDice rejected
    expect(isValidLiarsBid(2, 1 as never, null, 8)).toBe(false);
    expect(isValidLiarsBid(9, 4, null, 8)).toBe(false);

    // P1 bids 2×[4] -> turn passes to P2
    const res1 = applyLiarsDiceAction(
      state,
      { type: 'PLACE_BID', playerId: 'p1', quantity: 2, face: 4 },
      rng
    );
    expect(res1.ok).toBe(true);
    state = res1.state;
    expect(state.currentTurnIndex).toBe(1);
    expect(state.currentBid?.quantity).toBe(2);
    expect(state.currentBid?.face).toBe(4);

    // P2 cannot bid equal or lower (2×[4], 2×[3], 1×[6])
    expect(
      applyLiarsDiceAction(state, { type: 'PLACE_BID', playerId: 'p2', quantity: 2, face: 4 }, rng)
        .ok
    ).toBe(false);
    expect(
      applyLiarsDiceAction(state, { type: 'PLACE_BID', playerId: 'p2', quantity: 2, face: 3 }, rng)
        .ok
    ).toBe(false);
    expect(
      applyLiarsDiceAction(state, { type: 'PLACE_BID', playerId: 'p2', quantity: 1, face: 6 }, rng)
        .ok
    ).toBe(false);

    // Minimum next bid from 2×[4] is 2×[5]; from 2×[6] is 3×[2]; from 8×[6] is null!
    expect(getMinimumNextLiarsBid(state.currentBid, 8)).toEqual({ quantity: 2, face: 5 });
    expect(
      getMinimumNextLiarsBid({ playerId: 'p1', playerName: 'Minh', quantity: 2, face: 6 }, 8)
    ).toEqual({ quantity: 3, face: 2 });
    expect(
      getMinimumNextLiarsBid({ playerId: 'p1', playerName: 'Minh', quantity: 8, face: 6 }, 8)
    ).toBeNull();
  });

  it('counts Wild 1s accurately during CALL_LIAR reveal for both successful bluff catch and false accusation', () => {
    const rng = createSeededRng(202);
    expect(countLiarsDiceMatches([1, 1, 3, 5], 5)).toEqual({ total: 3, wilds: 2 });

    let state = createInitialLiarsDiceState(HUMAN_COUPLE, { startingDice: 4 }, rng);
    // Craft exact dice: P1 has [1, 5, 6, 6] (two 5s counting wild 1); P2 has [1, 2, 3, 4] (one wild 1 -> total 3 matches for face 5!)
    state = {
      ...state,
      players: [
        { ...state.players[0], dice: [1, 5, 6, 6] },
        { ...state.players[1], dice: [1, 2, 3, 4] },
      ],
    };

    // Case A: P1 bids 3×[5] (truthful thanks to TWO Wild 1s!) -> P2 falsely calls Liar -> P2 loses 1 die!
    state = applyLiarsDiceAction(
      state,
      { type: 'PLACE_BID', playerId: 'p1', quantity: 3, face: 5 },
      rng
    ).state;
    const falseCall = applyLiarsDiceAction(state, { type: 'CALL_LIAR', playerId: 'p2' }, rng);
    expect(falseCall.ok).toBe(true);
    state = falseCall.state;
    expect(state.phase).toBe('reveal');
    expect(state.lastReveal?.actualCount).toBe(3);
    expect(state.lastReveal?.wildCount).toBe(2);
    expect(state.lastReveal?.liarCaught).toBe(false);
    expect(state.lastReveal?.loserId).toBe('p2');
    expect(state.players[0].diceCount).toBe(4);
    expect(state.players[1].diceCount).toBe(3);

    // Advance to Round 2 (loser P2 opens!), craft dice with zero 6s & zero 1s -> P2 bluffs 4×[6] -> P1 catches bluff -> P2 loses another die!
    state = applyLiarsDiceAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng).state;
    expect(state.phase).toBe('bidding');
    expect(state.currentTurnIndex).toBe(1);
    state = {
      ...state,
      players: [
        { ...state.players[0], dice: [2, 3, 4, 5] },
        { ...state.players[1], dice: [2, 2, 4] },
      ],
    };

    state = applyLiarsDiceAction(
      state,
      { type: 'PLACE_BID', playerId: 'p2', quantity: 4, face: 6 },
      rng
    ).state;
    state = applyLiarsDiceAction(state, { type: 'CALL_LIAR', playerId: 'p1' }, rng).state;
    expect(state.phase).toBe('reveal');
    expect(state.lastReveal?.actualCount).toBe(0);
    expect(state.lastReveal?.liarCaught).toBe(true);
    expect(state.lastReveal?.loserId).toBe('p2');
    expect(state.players[1].diceCount).toBe(2);
    expect(state.players[0].bluffsCaught).toBe(1);
  });

  it('maintains strict O(1) getPendingLiarsDiceBotPlayerId parity across Human-vs-Bot, 2P Bot-vs-Bot, and 4P Bot matches + REMATCH', () => {
    const rng = createSeededRng(2026);

    // 1. Human-vs-Bot: Round 1 is Human -> pending bot is null; after Human bids -> pending bot is 'bot1'
    let hvb = createInitialLiarsDiceState(HUMAN_VS_BOT, DEFAULT_LIARS_DICE_SETTINGS, rng);
    expect(getPendingLiarsDiceBotPlayerId(hvb)).toBeNull();
    const rec = computeLiarsDiceRecommendation(hvb, 'p1');
    expect(rec?.action.type).toBe('PLACE_BID');
    expect(findHighUnicodeTofu(rec!.reason)).toEqual([]);

    hvb = applyLiarsDiceAction(
      hvb,
      { type: 'PLACE_BID', playerId: 'p1', quantity: 7, face: 6 },
      rng
    ).state;
    expect(getPendingLiarsDiceBotPlayerId(hvb)).toBe('bot1');

    // Bot calls liar on crazy 7×[6] bid -> enters 'reveal' -> pending bot MUST be null so Human reads lifted cups!
    const botAct = getNextLiarsDiceBotAction(hvb, rng)!;
    expect(botAct.playerId).toBe('bot1');
    hvb = applyLiarsDiceAction(hvb, botAct, rng).state;
    if (hvb.phase === 'reveal') {
      expect(getPendingLiarsDiceBotPlayerId(hvb)).toBeNull();
      expect(getNextLiarsDiceBotAction(hvb, rng)).toBeNull();
    }

    // 2. Full 2-Bot match to elimination victory verifying strict O(1) parity every tick
    let bvb = createInitialLiarsDiceState(BOT_VS_BOT, DEFAULT_LIARS_DICE_SETTINGS, rng);
    let ticks = 0;
    while (bvb.phase !== 'game_over' && ticks < 200) {
      const pendingId = getPendingLiarsDiceBotPlayerId(bvb);
      const action = getNextLiarsDiceBotAction(bvb, rng);
      expect(pendingId).toBeTruthy();
      expect(action).not.toBeNull();
      expect(action!.playerId).toBe(pendingId);

      const res = applyLiarsDiceAction(bvb, action!, rng);
      expect(res.ok).toBe(true);
      bvb = res.state;
      ticks += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.winnerId).toBeTruthy();
    expect(getPendingLiarsDiceBotPlayerId(bvb)).toBeNull();
    expect(getNextLiarsDiceBotAction(bvb, rng)).toBeNull();

    // Zero tofu across all logs
    const allLogs = [bvb.statusText, bvb.lastEvent, bvb.winReason ?? '', ...bvb.logs.map((l) => `${l.emoji} ${l.message}`)].join(' ');
    expect(findHighUnicodeTofu(allLogs)).toEqual([]);

    // REMATCH restores 4 dice each & preserves roundWins
    const prevWins = (bvb.roundWins.bot1 ?? 0) + (bvb.roundWins.bot2 ?? 0);
    expect(prevWins).toBe(1);
    const rematched = applyLiarsDiceAction(bvb, { type: 'REMATCH', playerId: 'bot1' }, rng);
    expect(rematched.ok).toBe(true);
    expect(rematched.state.phase).toBe('bidding');
    expect(rematched.state.totalDiceOnTable).toBe(8);
    expect((rematched.state.roundWins.bot1 ?? 0) + (rematched.state.roundWins.bot2 ?? 0)).toBe(1);

    // 3. 4-Player Bot match finishes cleanly to single survivor!
    let b4 = createInitialLiarsDiceState(FOUR_BOTS, { startingDice: 3 }, rng);
    let ticks4 = 0;
    while (b4.phase !== 'game_over' && ticks4 < 300) {
      const action = getNextLiarsDiceBotAction(b4, rng)!;
      expect(action.playerId).toBe(getPendingLiarsDiceBotPlayerId(b4));
      b4 = applyLiarsDiceAction(b4, action, rng).state;
      ticks4 += 1;
    }
    expect(b4.phase).toBe('game_over');
    expect(b4.players.filter((p) => !p.eliminated).length).toBe(1);
  });

  it('rejects NEXT_ROUND while still bidding cleanly', () => {
    const rng = createSeededRng(77);
    const state = createInitialLiarsDiceState(HUMAN_COUPLE, DEFAULT_LIARS_DICE_SETTINGS, rng);
    expect(applyLiarsDiceAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng).ok).toBe(false);
  });
});
