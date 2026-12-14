import { BATTLESHIP_FLEET, type BattleshipAction, type BattleshipState } from './types.js';

function isInBounds(r: number, c: number, n: number): boolean {
  return r >= 0 && r < n && c >= 0 && c < n;
}

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/**
 * Hunt & Target AI for Battleship:
 * - Setup phase: automatically randomizes fleet & confirms ready.
 * - Battle phase:
 *   1. TARGET MODE: finds active (unsunk) hit cells; prioritizes extending 2+ aligned
 *      horizontal/vertical hits first, then scores orthogonal neighbors by open axis span.
 *   2. HUNT MODE: uses remaining ship-length probability density combined with checkerboard
 *      parity `(r + c) % 2 === 0` for rapid ship discovery.
 * Never fires twice at the same cell.
 */
export function getNextBattleshipBotAction(state: BattleshipState): BattleshipAction | null {
  if (state.phase === 'game_over') return null;

  // 1. Setup phase: auto-randomize & auto-ready any Bot
  if (state.phase === 'setup') {
    for (const p of state.players) {
      if (!p.isBot || p.ready) continue;
      if (p.ships.length < BATTLESHIP_FLEET.length) {
        return { type: 'RANDOMIZE_FLEET', playerId: p.id };
      }
      return { type: 'CONFIRM_READY', playerId: p.id };
    }
    return null;
  }

  // 2. Battle phase
  const bot = state.players[state.currentPlayerIndex];
  if (!bot?.isBot) return null;

  const opponent = state.players[1 - state.currentPlayerIndex];
  const n = state.settings.boardSize;
  const shots = opponent.incomingShots;

  // Track which hit cells belong to already-sunk ships (publicly known!)
  const sunkCellSet = new Set<string>();
  const remainingLengths: number[] = [];
  for (const s of opponent.ships) {
    if (s.sunk) {
      for (const [r, c] of s.cells) {
        sunkCellSet.add(`${r},${c}`);
      }
    } else {
      remainingLengths.push(s.length);
    }
  }

  // Gather active unsunk hit cells
  const unsunkHits: Array<[number, number]> = [];
  const unsunkHitSet = new Set<string>();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (shots[r * n + c] === 2 && !sunkCellSet.has(`${r},${c}`)) {
        unsunkHits.push([r, c]);
        unsunkHitSet.add(`${r},${c}`);
      }
    }
  }

  // TARGET MODE
  if (unsunkHits.length > 0) {
    // 2a. Prioritize line continuation whenever 2+ unsunk hits align horizontally or vertically
    const lineTargets: Array<{ row: number; col: number; score: number }> = [];
    const seenLine = new Set<string>();

    for (const [r, c] of unsunkHits) {
      // Horizontal alignment check
      if (unsunkHitSet.has(`${r},${c + 1}`)) {
        let minC = c;
        while (unsunkHitSet.has(`${r},${minC - 1}`)) minC--;
        let maxC = c + 1;
        while (unsunkHitSet.has(`${r},${maxC + 1}`)) maxC++;
        const runLen = maxC - minC + 1;

        for (const candC of [minC - 1, maxC + 1]) {
          const key = `${r},${candC}`;
          if (isInBounds(r, candC, n) && shots[r * n + candC] === 0 && !seenLine.has(key)) {
            seenLine.add(key);
            lineTargets.push({ row: r, col: candC, score: 100 + runLen * 20 });
          }
        }
      }

      // Vertical alignment check
      if (unsunkHitSet.has(`${r + 1},${c}`)) {
        let minR = r;
        while (unsunkHitSet.has(`${minR - 1},${c}`)) minR--;
        let maxR = r + 1;
        while (unsunkHitSet.has(`${maxR + 1},${c}`)) maxR++;
        const runLen = maxR - minR + 1;

        for (const candR of [minR - 1, maxR + 1]) {
          const key = `${candR},${c}`;
          if (isInBounds(candR, c, n) && shots[candR * n + c] === 0 && !seenLine.has(key)) {
            seenLine.add(key);
            lineTargets.push({ row: candR, col: c, score: 100 + runLen * 20 });
          }
        }
      }
    }

    if (lineTargets.length > 0) {
      lineTargets.sort((a, b) => b.score - a.score || a.row - b.row || a.col - b.col);
      return {
        type: 'FIRE_SHOT',
        playerId: bot.id,
        row: lineTargets[0].row,
        col: lineTargets[0].col,
      };
    }

    // 2b. Single hit (or blocked ends of parallel touching ships): score orthogonal neighbors
    let bestTarget: [number, number] | null = null;
    let bestScore = -1;
    const seenOrtho = new Set<string>();

    for (const [r, c] of unsunkHits) {
      for (const [dr, dc] of ORTHO_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        const key = `${nr},${nc}`;
        if (!isInBounds(nr, nc, n) || shots[nr * n + nc] !== 0 || seenOrtho.has(key)) {
          continue;
        }
        seenOrtho.add(key);

        // Measure open water stretch in the firing direction
        let openSpan = 1;
        for (let step = 1; step <= 4; step++) {
          const sr = nr + dr * step;
          const sc = nc + dc * step;
          if (!isInBounds(sr, sc, n)) break;
          const cell = shots[sr * n + sc];
          if (cell === 1 || sunkCellSet.has(`${sr},${sc}`)) break;
          openSpan++;
        }

        // Count adjacent unsunk hits (bonus if bridges two hits!)
        let adjHits = 0;
        for (const [ar, ac] of ORTHO_DIRS) {
          if (unsunkHitSet.has(`${nr + ar},${nc + ac}`)) adjHits++;
        }

        const score = adjHits * 50 + openSpan * 10;
        if (score > bestScore) {
          bestScore = score;
          bestTarget = [nr, nc];
        }
      }
    }

    if (bestTarget) {
      return {
        type: 'FIRE_SHOT',
        playerId: bot.id,
        row: bestTarget[0],
        col: bestTarget[1],
      };
    }
  }

  // HUNT MODE: Remaining-ship placement probability density + checkerboard parity
  const density = new Float64Array(n * n);
  const lengths = remainingLengths.length > 0 ? remainingLengths : [2];

  for (const len of lengths) {
    // Horizontal placements
    for (let r = 0; r < n; r++) {
      for (let c = 0; c <= n - len; c++) {
        let blocked = false;
        for (let k = 0; k < len; k++) {
          const cell = shots[r * n + (c + k)];
          if (cell === 1 || sunkCellSet.has(`${r},${c + k}`)) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (let k = 0; k < len; k++) {
            const idx = r * n + (c + k);
            if (shots[idx] === 0) density[idx] += 1;
          }
        }
      }
    }

    // Vertical placements
    for (let r = 0; r <= n - len; r++) {
      for (let c = 0; c < n; c++) {
        let blocked = false;
        for (let k = 0; k < len; k++) {
          const cell = shots[(r + k) * n + c];
          if (cell === 1 || sunkCellSet.has(`${r + k},${c}`)) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (let k = 0; k < len; k++) {
            const idx = (r + k) * n + c;
            if (shots[idx] === 0) density[idx] += 1;
          }
        }
      }
    }
  }

  const center = (n - 1) / 2;
  let bestParity: [number, number] | null = null;
  let bestParityScore = -Infinity;
  let bestAny: [number, number] | null = null;
  let bestAnyScore = -Infinity;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      if (shots[idx] !== 0) continue;

      const centerBias = (n - (Math.abs(r - center) + Math.abs(c - center))) * 0.05;
      const score = density[idx] + centerBias;

      if (score > bestAnyScore) {
        bestAnyScore = score;
        bestAny = [r, c];
      }
      if ((r + c) % 2 === 0 && score > bestParityScore) {
        bestParityScore = score;
        bestParity = [r, c];
      }
    }
  }

  const chosen = bestParity ?? bestAny;
  if (!chosen) return null;

  return {
    type: 'FIRE_SHOT',
    playerId: bot.id,
    row: chosen[0],
    col: chosen[1],
  };
}
