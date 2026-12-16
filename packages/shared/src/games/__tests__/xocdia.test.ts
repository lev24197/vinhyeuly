import { describe, expect, it } from 'vitest';
import {
  DEFAULT_XOCDIA_SETTINGS,
  XOCDIA_SPOT_META,
  XOCDIA_STARTING_BALANCE,
  applyXocDiaAction,
  calculateXocDiaReturn,
  createEmptyXocDiaBets,
  createInitialXocDiaState,
  evaluateXocDiaTokens,
  getNextXocDiaBotAction,
  getPendingXocDiaBotPlayerId,
  type RngProvider,
  type XocDiaPlayerInput,
} from '../xocdia/index.js';

function createSeededRng(seed = 8888): RngProvider {
  let s = seed >>> 0;
  let nowTick = 1_750_000_000_000;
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

const HUMAN_COUPLE: XocDiaPlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'p2', name: 'Linh', avatarId: 'bunny', color: '#2563EB', isBot: false },
];

const HUMAN_VS_BOT: XocDiaPlayerInput[] = [
  { id: 'p1', name: 'Minh', avatarId: 'bear', color: '#E11D48', isBot: false },
  { id: 'bot1', name: 'Thần Tài Bot', avatarId: 'cat', color: '#2563EB', isBot: true },
];

const BOT_VS_BOT: XocDiaPlayerInput[] = [
  { id: 'bot1', name: 'Bot A', avatarId: 'bear', color: '#E11D48', isBot: true },
  { id: 'bot2', name: 'Bot B', avatarId: 'bunny', color: '#2563EB', isBot: true },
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

describe('xocdia engine (Game #88 — Xóc Đĩa 4 Vị Tết)', () => {
  it('computes authentic payout multipliers for Chẵn/Lẻ (1:1), 3 Đỏ/3 Trắng (×3), and 4 Đỏ/4 Trắng (×12) with zero tofu', () => {
    const tofuHits: string[] = [];
    for (const meta of Object.values(XOCDIA_SPOT_META)) {
      for (const hit of findHighUnicodeTofu(`${meta.label} ${meta.shortLabel} ${meta.payoutLabel}`)) {
        tofuHits.push(`${meta.id}:${hit}`);
      }
    }
    expect(tofuHits).toEqual([]);

    // 4 Đỏ -> Chẵn (1:1) + 4 Đỏ (×12)
    const fourRed = evaluateXocDiaTokens(['red', 'red', 'red', 'red']);
    expect(fourRed.parity).toBe('chan');
    expect(fourRed.winningSpots).toEqual(['chan', 'four_red']);
    const b1 = { ...createEmptyXocDiaBets(), chan: 100, four_red: 50, le: 100 };
    expect(calculateXocDiaReturn(b1, fourRed.winningSpots)).toBe(200 + 650);

    // 4 Trắng -> Chẵn (1:1) + 4 Trắng (×12)
    const fourWhite = evaluateXocDiaTokens(['white', 'white', 'white', 'white']);
    expect(fourWhite.parity).toBe('chan');
    expect(fourWhite.winningSpots).toEqual(['chan', 'four_white']);
    expect(
      calculateXocDiaReturn({ ...createEmptyXocDiaBets(), four_white: 100 }, fourWhite.winningSpots)
    ).toBe(1300);

    // 3 Đỏ -> Lẻ (1:1) + 3 Đỏ (×3)
    const threeRed = evaluateXocDiaTokens(['red', 'red', 'red', 'white']);
    expect(threeRed.parity).toBe('le');
    expect(threeRed.winningSpots).toEqual(['le', 'three_red']);
    expect(
      calculateXocDiaReturn(
        { ...createEmptyXocDiaBets(), le: 100, three_red: 100 },
        threeRed.winningSpots
      )
    ).toBe(200 + 400);

    // 3 Trắng -> Lẻ (1:1) + 3 Trắng (×3)
    const threeWhite = evaluateXocDiaTokens(['white', 'white', 'white', 'red']);
    expect(threeWhite.parity).toBe('le');
    expect(threeWhite.winningSpots).toEqual(['le', 'three_white']);
    expect(
      calculateXocDiaReturn({ ...createEmptyXocDiaBets(), three_white: 50 }, threeWhite.winningSpots)
    ).toBe(200);

    // 2 Đỏ 2 Trắng -> Chẵn (1:1) only
    const twoTwo = evaluateXocDiaTokens(['red', 'white', 'red', 'white']);
    expect(twoTwo.parity).toBe('chan');
    expect(twoTwo.winningSpots).toEqual(['chan']);
  });

  it('handles PLACE_BET, balance guard, CLEAR_BETS, CONFIRM_AND_SHAKE, and REBET_LAST accurately', () => {
    // Deterministic RNG returning 0.1 (<0.5 -> all 4 RED!)
    const allRedRng: RngProvider = {
      rollDie: () => 1,
      nextFloat: () => 0.1,
      now: () => 1_750_000_000_000,
    };

    let state = createInitialXocDiaState(HUMAN_COUPLE, { totalRounds: 3 }, allRedRng);
    expect(state.phase).toBe('betting');
    expect(state.players[0].balance).toBe(XOCDIA_STARTING_BALANCE);

    // Over-balance bet rejected
    const tooMuch = applyXocDiaAction(
      state,
      { type: 'PLACE_BET', playerId: 'p1', spot: 'chan', amount: 5000 },
      allRedRng
    );
    expect(tooMuch.ok).toBe(false);

    // REBET_LAST before any previous round rejected
    const noLast = applyXocDiaAction(state, { type: 'REBET_LAST', playerId: 'p1' }, allRedRng);
    expect(noLast.ok).toBe(false);

    // P1 places 100 on 'le', then clears -> full refund to 1000
    state = applyXocDiaAction(
      state,
      { type: 'PLACE_BET', playerId: 'p1', spot: 'le', amount: 100 },
      allRedRng
    ).state;
    expect(state.players[0].balance).toBe(900);
    state = applyXocDiaAction(state, { type: 'CLEAR_BETS', playerId: 'p1' }, allRedRng).state;
    expect(state.players[0].balance).toBe(1000);

    // P1 bets 100 on chan + 50 on four_red (balance 850); P2 bets 250 on le (balance 750)
    state = applyXocDiaAction(
      state,
      { type: 'PLACE_BET', playerId: 'p1', spot: 'chan', amount: 100 },
      allRedRng
    ).state;
    state = applyXocDiaAction(
      state,
      { type: 'PLACE_BET', playerId: 'p1', spot: 'four_red', amount: 50 },
      allRedRng
    ).state;
    state = applyXocDiaAction(
      state,
      { type: 'PLACE_BET', playerId: 'p2', spot: 'le', amount: 250 },
      allRedRng
    ).state;

    // P1 confirms -> still betting waiting for P2
    state = applyXocDiaAction(state, { type: 'CONFIRM_AND_SHAKE', playerId: 'p1' }, allRedRng).state;
    expect(state.phase).toBe('betting');

    // P2 confirms -> shakes bowl -> 4 RED!
    state = applyXocDiaAction(state, { type: 'CONFIRM_AND_SHAKE', playerId: 'p2' }, allRedRng).state;
    expect(state.phase).toBe('result');
    expect(state.currentTokens).toEqual(['red', 'red', 'red', 'red']);
    expect(state.history.length).toBe(1);
    // P1: 850 + 200 (chan) + 650 (4 red) = 1700 (+700 net!)
    expect(state.players[0].balance).toBe(1700);
    expect(state.players[0].lastNetDelta).toBe(700);
    // P2: 750 + 0 = 750 (-250 net)
    expect(state.players[1].balance).toBe(750);
    expect(state.players[1].lastNetDelta).toBe(-250);

    // Advance to Round 2 -> test REBET_LAST for P1 (replays 100 chan + 50 four_red = 150)
    state = applyXocDiaAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, allRedRng).state;
    expect(state.phase).toBe('betting');
    expect(state.currentRound).toBe(2);

    const rebet = applyXocDiaAction(state, { type: 'REBET_LAST', playerId: 'p1' }, allRedRng);
    expect(rebet.ok).toBe(true);
    expect(rebet.state.players[0].bets.chan).toBe(100);
    expect(rebet.state.players[0].bets.four_red).toBe(50);
    expect(rebet.state.players[0].balance).toBe(1550);
  });

  it('maintains strict O(1) getPendingXocDiaBotPlayerId parity across Human-vs-Bot and full 8-round Bot-vs-Bot matches + REMATCH', () => {
    const rng = createSeededRng(2026);

    // 1. Human-vs-Bot: Bot places bet & confirms, then waits for Human; on 'result', pending bot MUST be null!
    let hvb = createInitialXocDiaState(HUMAN_VS_BOT, DEFAULT_XOCDIA_SETTINGS, rng);
    expect(getPendingXocDiaBotPlayerId(hvb)).toBe('bot1');

    // Bot places bet
    const bAct1 = getNextXocDiaBotAction(hvb, rng)!;
    expect(bAct1.playerId).toBe('bot1');
    expect(bAct1.type).toBe('PLACE_BET');
    hvb = applyXocDiaAction(hvb, bAct1, rng).state;

    // Bot confirms
    const bAct2 = getNextXocDiaBotAction(hvb, rng)!;
    expect(bAct2.playerId).toBe('bot1');
    expect(bAct2.type).toBe('CONFIRM_AND_SHAKE');
    hvb = applyXocDiaAction(hvb, bAct2, rng).state;

    // Bot already confirmed, waiting for Human -> pending bot MUST be null!
    expect(hvb.phase).toBe('betting');
    expect(getPendingXocDiaBotPlayerId(hvb)).toBeNull();
    expect(getNextXocDiaBotAction(hvb, rng)).toBeNull();

    // Human bets & opens bowl -> 'result' -> pending bot MUST stay null so Human reads reveal!
    hvb = applyXocDiaAction(
      hvb,
      { type: 'PLACE_BET', playerId: 'p1', spot: 'chan', amount: 100 },
      rng
    ).state;
    hvb = applyXocDiaAction(hvb, { type: 'CONFIRM_AND_SHAKE', playerId: 'p1' }, rng).state;
    expect(hvb.phase).toBe('result');
    expect(getPendingXocDiaBotPlayerId(hvb)).toBeNull();
    expect(getNextXocDiaBotAction(hvb, rng)).toBeNull();

    // 2. Full 8-round Bot-vs-Bot match with exact O(1) parity every single tick
    let bvb = createInitialXocDiaState(BOT_VS_BOT, DEFAULT_XOCDIA_SETTINGS, rng);
    let ticks = 0;
    while (bvb.phase !== 'game_over' && ticks < 100) {
      const pendingId = getPendingXocDiaBotPlayerId(bvb);
      const action = getNextXocDiaBotAction(bvb, rng);
      expect(pendingId).toBeTruthy();
      expect(action).not.toBeNull();
      expect(action!.playerId).toBe(pendingId);

      const res = applyXocDiaAction(bvb, action!, rng);
      expect(res.ok).toBe(true);
      bvb = res.state;
      ticks += 1;
    }

    expect(bvb.phase).toBe('game_over');
    expect(bvb.history.length).toBe(8);
    expect(getPendingXocDiaBotPlayerId(bvb)).toBeNull();
    expect(getNextXocDiaBotAction(bvb, rng)).toBeNull();

    // Verify all logs contain zero tofu emojis
    const allText = [bvb.statusText, bvb.lastEvent, bvb.winReason ?? '', ...bvb.logs.map((l) => `${l.emoji} ${l.message}`)].join(' ');
    expect(findHighUnicodeTofu(allText)).toEqual([]);

    // REMATCH preserves roundWins and resets balances to 1000
    const prevWins = (bvb.roundWins.bot1 ?? 0) + (bvb.roundWins.bot2 ?? 0);
    expect(prevWins).toBeGreaterThanOrEqual(1);

    const rematched = applyXocDiaAction(bvb, { type: 'REMATCH', playerId: 'bot1' }, rng);
    expect(rematched.ok).toBe(true);
    expect(rematched.state.phase).toBe('betting');
    expect(rematched.state.currentRound).toBe(1);
    expect(rematched.state.players[0].balance).toBe(XOCDIA_STARTING_BALANCE);
    expect((rematched.state.roundWins.bot1 ?? 0) + (rematched.state.roundWins.bot2 ?? 0)).toBe(
      prevWins
    );
  });

  it('rejects post-confirmation bets and out-of-phase NEXT_ROUND cleanly', () => {
    const rng = createSeededRng(77);
    let state = createInitialXocDiaState(HUMAN_COUPLE, { totalRounds: 3 }, rng);

    expect(applyXocDiaAction(state, { type: 'NEXT_ROUND', playerId: 'p1' }, rng).ok).toBe(false);

    state = applyXocDiaAction(state, { type: 'CONFIRM_AND_SHAKE', playerId: 'p1' }, rng).state;
    expect(
      applyXocDiaAction(state, { type: 'PLACE_BET', playerId: 'p1', spot: 'chan', amount: 50 }, rng)
        .ok
    ).toBe(false);
    expect(applyXocDiaAction(state, { type: 'CLEAR_BETS', playerId: 'p1' }, rng).ok).toBe(false);
  });
});
