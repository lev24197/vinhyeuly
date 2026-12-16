import { describe, expect, it } from 'vitest';
import {
  MAHJONG_CLEAR_BONUS,
  MAHJONG_COMBO_STEP_POINTS,
  MAHJONG_KIND_COUNT,
  MAHJONG_PAIR_BASE_POINTS,
  MAHJONG_TILE_DEFS,
  MAHJONG_TOTAL_PAIRS,
  MAHJONG_TOTAL_TILES,
  applyMahjongSolAction,
  createInitialMahjongSolState,
  createMahjongBoard,
  findFreeMahjongPair,
  getFreeMahjongTileIds,
  getNextMahjongSolBotAction,
  getPendingMahjongSolBotPlayerId,
  isMahjongTileFree,
  matchMahjongPair,
  shuffleRemainingMahjongTiles,
  stepMahjongBotBoard,
  type MahjongBoard,
  type RngProvider,
} from '../mahjongsol/index.js';

function makeSeededRng(seedStart = 500): RngProvider {
  let s = seedStart >>> 0;
  let clock = 1_750_000_000_000;
  const nextFloat = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    rollDie: () => Math.floor(nextFloat() * 6) + 1,
    nextFloat,
    now: () => {
      clock += 300;
      return clock;
    },
  };
}

function assertZeroTofuText(text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    const cp = text.codePointAt(i)!;
    if (cp > 0xffff) i += 1;
    expect(cp < 0x1f000 || cp > 0x1f02f).toBe(true);
    expect(cp < 0x1f9c0 || cp > 0x1f9ff).toBe(true);
    expect(cp < 0x1fa00).toBe(true);
  }
}

describe('mahjongsol engine & bot', () => {
  it('builds a valid 36-tile 2-layer pyramid with exact upper-blocking and left/right-blocking free-tile rules and zero tofu glyphs', () => {
    // Verify 9 Mahjong tile definitions contain zero Mahjong Unicode / high-Unicode tofu
    expect(MAHJONG_TILE_DEFS).toHaveLength(MAHJONG_KIND_COUNT);
    for (const def of MAHJONG_TILE_DEFS) {
      assertZeroTofuText(`${def.glyph}${def.cornerTag}${def.label}`);
    }

    const boardA = createMahjongBoard(2026500);
    const boardB = createMahjongBoard(2026500);
    expect(boardA.tiles).toEqual(boardB.tiles);
    expect(boardA.tiles).toHaveLength(MAHJONG_TOTAL_TILES);
    expect(boardA.remainingTiles).toBe(MAHJONG_TOTAL_TILES);

    const layer0 = boardA.tiles.filter((t) => t.layer === 0);
    const layer1 = boardA.tiles.filter((t) => t.layer === 1);
    expect(layer0).toHaveLength(24);
    expect(layer1).toHaveLength(12);

    // Every kind appears exactly 4 times (2 pairs each)
    for (let k = 0; k < MAHJONG_KIND_COUNT; k += 1) {
      expect(boardA.tiles.filter((t) => t.kindId === k)).toHaveLength(4);
    }

    // Exact free-tile checks:
    // 1) Layer 0 center tile (0,1,2) is covered by (1,1,2) AND flanked by (0,1,1) & (0,1,3) -> BLOCKED!
    const buriedCenter = boardA.tiles.find((t) => t.layer === 0 && t.row === 1 && t.col === 2)!;
    expect(isMahjongTileFree(boardA, buriedCenter.id)).toBe(false);

    // 2) Layer 1 middle tile (1,1,2) is NOT covered above, BUT flanked on BOTH sides by (1,1,1) & (1,1,3) -> BLOCKED!
    const flankedUpper = boardA.tiles.find((t) => t.layer === 1 && t.row === 1 && t.col === 2)!;
    expect(isMahjongTileFree(boardA, flankedUpper.id)).toBe(false);

    // 3) Layer 1 outer tile (1,1,1) has empty left -> FREE!
    const freeUpperEdge = boardA.tiles.find((t) => t.layer === 1 && t.row === 1 && t.col === 1)!;
    expect(isMahjongTileFree(boardA, freeUpperEdge.id)).toBe(true);

    // 4) Layer 0 outer tile (0,0,0) has no upper tile & empty left -> FREE!
    const freeBaseEdge = boardA.tiles.find((t) => t.layer === 0 && t.row === 0 && t.col === 0)!;
    expect(isMahjongTileFree(boardA, freeBaseEdge.id)).toBe(true);

    // Total opening free tiles = 8 (layer 1 edges) + 8 (layer 0 outer columns) = 16
    expect(getFreeMahjongTileIds(boardA)).toHaveLength(16);
    expect(findFreeMahjongPair(boardA)).not.toBeNull();
  });

  it('clears guaranteed-solvable boards completely to 0 tiles via stepMahjongBotBoard with combo & +120 clear bonus', () => {
    const rng = makeSeededRng(777);

    for (let seed = 1001; seed <= 1012; seed += 1) {
      let board = createMahjongBoard(seed);
      let steps = 0;
      let prevCombo = 0;

      while (!board.completed && steps < 40) {
        const res = stepMahjongBotBoard(board, rng);
        expect(res.moved).toBe(true);
        board = res.board;
        steps += 1;

        if (!res.shuffled) {
          expect(board.combo).toBe(prevCombo + 1);
          prevCombo = board.combo;
        } else {
          prevCombo = 0;
        }
      }

      expect(board.completed).toBe(true);
      expect(board.remainingTiles).toBe(0);
      expect(board.pairsMatched).toBe(MAHJONG_TOTAL_PAIRS);
      // Even at minimum combo + 18 pairs + 120 clear bonus, score must exceed 18*25 + 120 = 570
      expect(board.score).toBeGreaterThanOrEqual(
        MAHJONG_TOTAL_PAIRS * MAHJONG_PAIR_BASE_POINTS + MAHJONG_CLEAR_BONUS
      );
    }
  });

  it('rejects invalid/blocked matches, applies combo scoring cleanly, and recovers from deadlock via shuffleRemainingMahjongTiles', () => {
    const rng = makeSeededRng(909);

    // Custom mini-board with 4 tiles: 2 free matching, 1 blocked by upper tile, 1 mismatched
    const custom: MahjongBoard = {
      seed: 42,
      tiles: [
        { id: 't_top', kindId: 6, layer: 1, row: 1, col: 2, removed: false }, // 紅中 (free)
        { id: 't_under', kindId: 6, layer: 0, row: 1, col: 2, removed: false }, // 紅中 (BLOCKED by t_top!)
        { id: 't_left', kindId: 7, layer: 0, row: 0, col: 0, removed: false }, // 發財 (free)
        { id: 't_right', kindId: 7, layer: 0, row: 0, col: 5, removed: false }, // 發財 (free)
      ],
      remainingTiles: 4,
      pairsMatched: 16,
      score: 400,
      combo: 0,
      maxCombo: 0,
      shufflesUsed: 0,
      completed: false,
    };

    // Reject matching a free tile with a tile blocked directly underneath it!
    const blockedRes = matchMahjongPair(custom, 't_top', 't_under');
    expect(blockedRes.ok).toBe(false);

    // Reject mismatched kinds
    const mismatchRes = matchMahjongPair(custom, 't_top', 't_left');
    expect(mismatchRes.ok).toBe(false);

    // Reject matching same tile with itself
    const sameTileRes = matchMahjongPair(custom, 't_left', 't_left');
    expect(sameTileRes.ok).toBe(false);

    // Match the two free 發財 tiles -> +25 (combo 1), leaving ONLY the vertically-stacked pair (deadlock!)
    const match1 = matchMahjongPair(custom, 't_left', 't_right');
    expect(match1.ok).toBe(true);
    expect(match1.pointsDelta).toBe(MAHJONG_PAIR_BASE_POINTS);
    expect(match1.combo).toBe(1);
    expect(match1.board.remainingTiles).toBe(2);
    expect(findFreeMahjongPair(match1.board)).toBeNull(); // trapped vertical stack!

    // Reshuffle MUST un-trap the vertical stack and produce an immediately matchable pair!
    const shuf = shuffleRemainingMahjongTiles(match1.board, rng);
    expect(shuf.ok).toBe(true);
    expect(shuf.relocatedTiles).toBe(1);
    expect(shuf.board.shufflesUsed).toBe(1);
    expect(shuf.board.combo).toBe(0);

    const rescuedPair = findFreeMahjongPair(shuf.board);
    expect(rescuedPair).not.toBeNull();

    // Final match clears the board (+25 + 120 clear bonus!)
    const clearRes = matchMahjongPair(shuf.board, rescuedPair!.tileIdA, rescuedPair!.tileIdB);
    expect(clearRes.ok).toBe(true);
    expect(clearRes.completedNow).toBe(true);
    expect(clearRes.board.completed).toBe(true);
    expect(clearRes.pointsDelta).toBe(MAHJONG_PAIR_BASE_POINTS + MAHJONG_CLEAR_BONUS);

    // Verify combo streak escalation on consecutive matches
    const comboBoard: MahjongBoard = {
      seed: 43,
      tiles: [
        { id: 'a1', kindId: 0, layer: 0, row: 0, col: 0, removed: false },
        { id: 'a2', kindId: 0, layer: 0, row: 0, col: 5, removed: false },
        { id: 'b1', kindId: 1, layer: 0, row: 1, col: 0, removed: false },
        { id: 'b2', kindId: 1, layer: 0, row: 1, col: 5, removed: false },
        { id: 'c1', kindId: 2, layer: 0, row: 2, col: 0, removed: false },
        { id: 'c2', kindId: 2, layer: 0, row: 2, col: 5, removed: false },
      ],
      remainingTiles: 6,
      pairsMatched: 15,
      score: 0,
      combo: 0,
      maxCombo: 0,
      shufflesUsed: 0,
      completed: false,
    };
    const m1 = matchMahjongPair(comboBoard, 'a1', 'a2');
    const m2 = matchMahjongPair(m1.board, 'b1', 'b2');
    expect(m1.pointsDelta).toBe(MAHJONG_PAIR_BASE_POINTS);
    expect(m2.pointsDelta).toBe(MAHJONG_PAIR_BASE_POINTS + MAHJONG_COMBO_STEP_POINTS);
    expect(m2.board.maxCombo).toBe(2);
  });

  it('runs Human-vs-Bot & 6 Bot-vs-Bot races cleanly with strict O(1) pending-bot parity and REMATCH', () => {
    const rng = makeSeededRng(5000);

    // 1. Human vs Bot O(1) parity test
    let vsBot = createInitialMahjongSolState(
      [
        { id: 'human_1', name: 'Bé Gấu', avatarId: 'bear', isBot: false },
        { id: 'bot_1', name: 'Bot Mạt Chược', avatarId: 'cat', isBot: true },
      ],
      { durationSec: 90 },
      rng
    );

    // While human is playing, pending bot MUST be null (UI drives live Rival Bot!)
    expect(getPendingMahjongSolBotPlayerId(vsBot)).toBeNull();
    expect(getNextMahjongSolBotAction(vsBot, rng)).toBeNull();

    // Live progress reports for both human & Rival Bot
    vsBot = applyMahjongSolAction(
      vsBot,
      {
        type: 'REPORT_PROGRESS',
        playerId: 'human_1',
        score: 360,
        pairsMatched: 10,
        maxCombo: 10,
        elapsedMs: 25000,
      },
      rng
    ).state;

    vsBot = applyMahjongSolAction(
      vsBot,
      {
        type: 'REPORT_PROGRESS',
        playerId: 'bot_1',
        score: 290,
        pairsMatched: 8,
        maxCombo: 6,
        elapsedMs: 26000,
      },
      rng
    ).state;
    expect(vsBot.scores['human_1']).toBe(360);
    expect(vsBot.scores['bot_1']).toBe(290);
    expect(getPendingMahjongSolBotPlayerId(vsBot)).toBeNull();

    // Human finishes with Full Clear -> pending bot immediately wakes up!
    vsBot = applyMahjongSolAction(
      vsBot,
      {
        type: 'FINISH_MAHJONG',
        playerId: 'human_1',
        score: 945,
        pairsMatched: 18,
        maxCombo: 18,
        elapsedMs: 39000,
        cleared: true,
      },
      rng
    ).state;

    expect(vsBot.phase).toBe('playing');
    expect(getPendingMahjongSolBotPlayerId(vsBot)).toBe('bot_1');

    const botAct = getNextMahjongSolBotAction(vsBot, rng);
    expect(botAct).not.toBeNull();
    expect(botAct?.type).toBe('FINISH_MAHJONG');
    if (botAct?.type === 'FINISH_MAHJONG') {
      expect(botAct.score).toBe(290);
      expect(botAct.pairsMatched).toBe(8);
    }

    vsBot = applyMahjongSolAction(vsBot, botAct!, rng).state;
    expect(vsBot.phase).toBe('game_over');
    expect(vsBot.winnerId).toBe('human_1');
    expect(vsBot.matchWins['human_1']).toBe(1);
    expect(getPendingMahjongSolBotPlayerId(vsBot)).toBeNull();

    // REMATCH rotates dealSeed & resets stats while preserving matchWins
    const prevSeed = vsBot.dealSeed;
    const rematch = applyMahjongSolAction(vsBot, { type: 'REMATCH', playerId: 'human_1' }, rng);
    expect(rematch.ok).toBe(true);
    expect(rematch.state.phase).toBe('playing');
    expect(rematch.state.roundNumber).toBe(2);
    expect(rematch.state.dealSeed).not.toBe(prevSeed);
    expect(rematch.state.matchWins['human_1']).toBe(1);
    expect(rematch.state.scores['human_1']).toBe(0);

    // 2. 6 full Bot-vs-Bot stress matches verifying strict O(1) parity
    for (let matchIdx = 0; matchIdx < 6; matchIdx += 1) {
      let state = createInitialMahjongSolState(
        [
          { id: 'bot_a', name: 'Bot A', avatarId: 'bear', isBot: true },
          { id: 'bot_b', name: 'Bot B', avatarId: 'cat', isBot: true },
        ],
        { durationSec: 90 },
        rng
      );

      let safety = 0;
      while (state.phase === 'playing' && safety < 10) {
        const pendingId = getPendingMahjongSolBotPlayerId(state);
        const action = getNextMahjongSolBotAction(state, rng);
        expect(Boolean(pendingId)).toBe(Boolean(action));
        if (!action) break;
        if (action.type === 'FINISH_MAHJONG') {
          expect(action.playerId).toBe(pendingId);
        }
        const applied = applyMahjongSolAction(state, action, rng);
        expect(applied.ok).toBe(true);
        state = applied.state;
        safety += 1;
      }

      expect(state.phase).toBe('game_over');
      expect(getPendingMahjongSolBotPlayerId(state)).toBeNull();
      expect(getNextMahjongSolBotAction(state, rng)).toBeNull();
    }
  });
});
