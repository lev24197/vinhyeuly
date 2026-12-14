import {
  BATTLESHIP_FLEET,
  DEFAULT_BATTLESHIP_SETTINGS,
  type BattleshipAction,
  type BattleshipActionResult,
  type BattleshipOrientation,
  type BattleshipPlacedShip,
  type BattleshipPlayer,
  type BattleshipPlayerInput,
  type BattleshipSettings,
  type BattleshipShipId,
  type BattleshipShipSpec,
  type BattleshipShotCell,
  type BattleshipState,
  type GameLogEntry,
  type RngProvider,
} from './types.js';

export const defaultBattleshipRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let battleshipLogCounter = 1;

function addLog(
  state: BattleshipState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `bs_log_${rng.now()}_${battleshipLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneBattleshipState(state: BattleshipState): BattleshipState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      ships: p.ships.map((s) => ({
        ...s,
        cells: s.cells.map(([r, c]) => [r, c] as [number, number]),
      })),
      incomingShots: [...p.incomingShots],
    })),
    lastShot: state.lastShot ? { ...state.lastShot } : null,
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function getBattleshipCurrentPlayer(state: BattleshipState): BattleshipPlayer {
  return state.players[state.currentPlayerIndex];
}

export function getBattleshipPlayer(
  state: BattleshipState,
  playerId: string
): BattleshipPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getBattleshipOpponent(
  state: BattleshipState,
  playerId: string
): BattleshipPlayer | undefined {
  return state.players.find((p) => p.id !== playerId);
}

export function getShipSpec(shipId: BattleshipShipId): BattleshipShipSpec | undefined {
  return BATTLESHIP_FLEET.find((s) => s.id === shipId);
}

export function computeShipCells(
  row: number,
  col: number,
  length: number,
  orientation: BattleshipOrientation
): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let i = 0; i < length; i++) {
    cells.push(orientation === 'H' ? [row, col + i] : [row + i, col]);
  }
  return cells;
}

export function canPlaceBattleship(
  existingShips: ReadonlyArray<BattleshipPlacedShip>,
  shipId: BattleshipShipId,
  row: number,
  col: number,
  orientation: BattleshipOrientation,
  boardSize = 10
): { ok: boolean; cells: Array<[number, number]>; error?: string } {
  const spec = getShipSpec(shipId);
  if (!spec) {
    return { ok: false, cells: [], error: 'Loại tàu không hợp lệ.' };
  }
  if (orientation !== 'H' && orientation !== 'V') {
    return { ok: false, cells: [], error: 'Hướng đặt tàu phải là Ngang (H) hoặc Dọc (V).' };
  }
  if (!Number.isInteger(row) || !Number.isInteger(col)) {
    return { ok: false, cells: [], error: 'Tọa độ đặt tàu không hợp lệ.' };
  }

  const cells = computeShipCells(row, col, spec.length, orientation);
  for (const [r, c] of cells) {
    if (r < 0 || r >= boardSize || c < 0 || c >= boardSize) {
      return { ok: false, cells: [], error: 'Tàu vượt ra ngoài phạm vi vùng biển 10×10!' };
    }
  }

  const occupied = new Set<string>();
  for (const s of existingShips) {
    if (s.shipId === shipId) continue; // Allow repositioning the same ship
    for (const [r, c] of s.cells) {
      occupied.add(`${r},${c}`);
    }
  }

  for (const [r, c] of cells) {
    if (occupied.has(`${r},${c}`)) {
      return { ok: false, cells: [], error: 'Vị trí này bị trùng lên tàu khác!' };
    }
  }

  return { ok: true, cells };
}

export function generateRandomBattleshipFleet(
  boardSize = 10,
  rng: RngProvider = defaultBattleshipRng
): BattleshipPlacedShip[] {
  const placed: BattleshipPlacedShip[] = [];

  for (const spec of BATTLESHIP_FLEET) {
    let success = false;

    // Fast random probing
    for (let attempt = 0; attempt < 250; attempt++) {
      const orientation: BattleshipOrientation = rng.nextFloat() < 0.5 ? 'H' : 'V';
      const maxRow = orientation === 'H' ? boardSize - 1 : boardSize - spec.length;
      const maxCol = orientation === 'H' ? boardSize - spec.length : boardSize - 1;
      const row = Math.floor(rng.nextFloat() * (maxRow + 1));
      const col = Math.floor(rng.nextFloat() * (maxCol + 1));

      const check = canPlaceBattleship(placed, spec.id, row, col, orientation, boardSize);
      if (check.ok) {
        placed.push({
          shipId: spec.id,
          name: spec.name,
          emoji: spec.emoji,
          length: spec.length,
          row,
          col,
          orientation,
          cells: check.cells,
          hits: 0,
          sunk: false,
        });
        success = true;
        break;
      }
    }

    // Deterministic exhaustive fallback so generation can never fail
    if (!success) {
      outer: for (const orientation of ['H', 'V'] as const) {
        for (let r = 0; r < boardSize; r++) {
          for (let c = 0; c < boardSize; c++) {
            const check = canPlaceBattleship(placed, spec.id, r, c, orientation, boardSize);
            if (check.ok) {
              placed.push({
                shipId: spec.id,
                name: spec.name,
                emoji: spec.emoji,
                length: spec.length,
                row: r,
                col: c,
                orientation,
                cells: check.cells,
                hits: 0,
                sunk: false,
              });
              break outer;
            }
          }
        }
      }
    }
  }

  return placed;
}

function normalizeSettings(partial?: Partial<BattleshipSettings>): BattleshipSettings {
  const merged: BattleshipSettings = {
    ...DEFAULT_BATTLESHIP_SETTINGS,
    ...partial,
  };
  const boardSize = Number.isFinite(merged.boardSize)
    ? Math.max(8, Math.min(12, Math.floor(merged.boardSize)))
    : DEFAULT_BATTLESHIP_SETTINGS.boardSize;

  return {
    boardSize,
    bonusTurnOnHit: merged.bonusTurnOnHit !== false,
  };
}

export function createInitialBattleshipState(
  playerInputs: BattleshipPlayerInput[],
  partialSettings?: Partial<BattleshipSettings>,
  rng: RngProvider = defaultBattleshipRng
): BattleshipState {
  if (playerInputs.length < 2) {
    throw new Error('Cần đúng 2 người chơi để bắt đầu ván Bắn Tàu Hải Chiến.');
  }

  const settings = normalizeSettings(partialSettings);
  const selected = playerInputs.slice(0, 2);
  const gridCells = settings.boardSize * settings.boardSize;

  const players: BattleshipPlayer[] = selected.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    ready: false,
    ships: [],
    incomingShots: new Array<BattleshipShotCell>(gridCells).fill(0),
    shotsFired: 0,
    hitsLanded: 0,
  }));

  const state: BattleshipState = {
    phase: 'setup',
    settings,
    players,
    currentPlayerIndex: 0,
    startingPlayerIndex: 0,
    round: 1,
    turnCount: 0,
    lastShot: null,
    lastBanner: '⚓ Hãy bố trí 5 chiến hạm rồi bấm Sẵn Sàng!',
    scores: {
      [players[0].id]: 0,
      [players[1].id]: 0,
    },
    winnerId: null,
    winReason: null,
    logs: [],
  };

  addLog(
    state,
    '🚢',
    `Trận Hải Chiến #1: ${players[0].name} vs ${players[1].name}! Hãy xếp hạm đội 5 tàu.`,
    rng
  );

  return state;
}

export function applyBattleshipAction(
  prevState: BattleshipState,
  action: BattleshipAction,
  rng: RngProvider = defaultBattleshipRng
): BattleshipActionResult {
  const actorIndex = prevState.players.findIndex((p) => p.id === action.playerId);
  if (actorIndex === -1) {
    return { state: prevState, ok: false, error: 'Người chơi không thuộc trận hải chiến này.' };
  }

  const state = cloneBattleshipState(prevState);
  const actor = state.players[actorIndex];
  const opponent = state.players[1 - actorIndex];
  const n = state.settings.boardSize;

  switch (action.type) {
    case 'PLACE_SHIP': {
      if (state.phase !== 'setup') {
        return { state: prevState, ok: false, error: 'Đã qua giai đoạn bố trí tàu!' };
      }
      if (actor.ready) {
        return { state: prevState, ok: false, error: 'Bạn đã xác nhận sẵn sàng chiến đấu rồi!' };
      }

      const check = canPlaceBattleship(
        actor.ships,
        action.shipId,
        action.row,
        action.col,
        action.orientation,
        n
      );
      if (!check.ok) {
        return { state: prevState, ok: false, error: check.error };
      }

      const spec = getShipSpec(action.shipId)!;
      const nextShip: BattleshipPlacedShip = {
        shipId: spec.id,
        name: spec.name,
        emoji: spec.emoji,
        length: spec.length,
        row: action.row,
        col: action.col,
        orientation: action.orientation,
        cells: check.cells,
        hits: 0,
        sunk: false,
      };

      const existingIdx = actor.ships.findIndex((s) => s.shipId === spec.id);
      if (existingIdx >= 0) {
        actor.ships[existingIdx] = nextShip;
      } else {
        actor.ships.push(nextShip);
      }

      return { state, ok: true };
    }

    case 'RANDOMIZE_FLEET': {
      if (state.phase !== 'setup') {
        return { state: prevState, ok: false, error: 'Đã qua giai đoạn bố trí tàu!' };
      }
      if (actor.ready) {
        return { state: prevState, ok: false, error: 'Bạn đã xác nhận sẵn sàng rồi!' };
      }

      actor.ships = generateRandomBattleshipFleet(n, rng);
      return { state, ok: true };
    }

    case 'CONFIRM_READY': {
      if (state.phase !== 'setup') {
        return { state: prevState, ok: false, error: 'Trận chiến đã bắt đầu rồi!' };
      }
      if (actor.ready) {
        return { state: prevState, ok: false, error: 'Bạn đã sẵn sàng rồi!' };
      }
      if (actor.ships.length < BATTLESHIP_FLEET.length) {
        return {
          state: prevState,
          ok: false,
          error: `Hãy đặt đủ ${BATTLESHIP_FLEET.length} tàu trước khi xuất kích!`,
        };
      }

      actor.ready = true;
      addLog(state, '✅', `${actor.name} đã hoàn tất bố trí hạm đội!`, rng, actor.id);

      // If opponent is a Bot that hasn't readied yet, keep pure flow unless already ready;
      // once both players are ready -> enter battle immediately!
      if (state.players.every((p) => p.ready)) {
        state.phase = 'battle';
        state.currentPlayerIndex = state.startingPlayerIndex;
        const starter = state.players[state.currentPlayerIndex];
        state.lastBanner = `⚓ HẢI CHIẾN BẮT ĐẦU! ${starter.name} khai hỏa trước!`;
        addLog(state, '🔥', state.lastBanner, rng, starter.id);
      }

      return { state, ok: true };
    }

    case 'FIRE_SHOT': {
      if (state.phase !== 'battle') {
        return { state: prevState, ok: false, error: 'Chưa thể khai hỏa lúc này!' };
      }
      if (state.currentPlayerIndex !== actorIndex) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt bắn của bạn!' };
      }

      const { row, col } = action;
      if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row >= n || col < 0 || col >= n) {
        return { state: prevState, ok: false, error: 'Tọa độ bắn nằm ngoài vùng biển!' };
      }

      const idx = row * n + col;
      if (opponent.incomingShots[idx] !== 0) {
        return { state: prevState, ok: false, error: 'Ô biển này đã bị bắn trước đó rồi!' };
      }

      actor.shotsFired += 1;
      state.turnCount += 1;

      const hitShip = opponent.ships.find((s) =>
        s.cells.some(([r, c]) => r === row && c === col)
      );

      if (hitShip) {
        opponent.incomingShots[idx] = 2;
        actor.hitsLanded += 1;
        hitShip.hits += 1;

        let sunkShipId: BattleshipShipId | null = null;
        let sunkShipName: string | null = null;

        if (hitShip.hits >= hitShip.length) {
          hitShip.sunk = true;
          sunkShipId = hitShip.shipId;
          sunkShipName = hitShip.name;
          state.lastBanner = `💥 ĐÁNH CHÌM ${hitShip.name.toUpperCase()}!`;
          addLog(
            state,
            '💥',
            `${actor.name} đã đánh chìm ${hitShip.emoji} ${hitShip.name} của ${opponent.name}!`,
            rng,
            actor.id
          );
        } else {
          state.lastBanner = state.settings.bonusTurnOnHit
            ? `🔥 TRÚNG ĐÍCH! ${actor.name} được bắn tiếp!`
            : `🔥 ${actor.name} bắn trúng mục tiêu!`;
          addLog(
            state,
            '🔥',
            `${actor.name} bắn trúng tọa độ ${String.fromCharCode(65 + col)}${row + 1}!`,
            rng,
            actor.id
          );
        }

        state.lastShot = {
          shooterId: actor.id,
          targetId: opponent.id,
          row,
          col,
          result: 'hit',
          sunkShipId,
          sunkShipName,
        };

        // Check full fleet destruction victory
        if (opponent.ships.every((s) => s.sunk)) {
          state.phase = 'game_over';
          state.winnerId = actor.id;
          state.scores[actor.id] = (state.scores[actor.id] ?? 0) + 1;
          state.winReason = `${actor.name} đã đánh chìm toàn bộ 5 chiến hạm của ${opponent.name}!`;
          state.lastBanner = `🏆 ${actor.name.toUpperCase()} TOÀN THẮNG HẢI CHIẾN!`;
          addLog(state, '🏆', state.winReason, rng, actor.id);
          return { state, ok: true };
        }

        if (!state.settings.bonusTurnOnHit) {
          state.currentPlayerIndex = 1 - state.currentPlayerIndex;
        }
        return { state, ok: true };
      }

      // Miss (splash)
      opponent.incomingShots[idx] = 1;
      state.lastShot = {
        shooterId: actor.id,
        targetId: opponent.id,
        row,
        col,
        result: 'miss',
        sunkShipId: null,
        sunkShipName: null,
      };
      state.lastBanner = null;
      state.currentPlayerIndex = 1 - state.currentPlayerIndex;
      return { state, ok: true };
    }

    case 'REMATCH': {
      const nextStarter = 1 - state.startingPlayerIndex;
      const gridCells = n * n;

      state.phase = 'setup';
      state.startingPlayerIndex = nextStarter;
      state.currentPlayerIndex = nextStarter;
      state.round += 1;
      state.turnCount = 0;
      state.lastShot = null;
      state.lastBanner = `⚓ Ván ${state.round}: Hãy bố trí hạm đội mới!`;
      state.winnerId = null;
      state.winReason = null;

      for (const p of state.players) {
        p.ready = false;
        p.ships = [];
        p.incomingShots = new Array<BattleshipShotCell>(gridCells).fill(0);
        p.shotsFired = 0;
        p.hitsLanded = 0;
      }

      addLog(
        state,
        '🔄',
        `Trận Hải Chiến #${state.round} mở màn! ${state.players[nextStarter].name} sẽ khai hỏa trước.`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
