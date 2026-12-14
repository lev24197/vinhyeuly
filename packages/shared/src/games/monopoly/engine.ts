import {
  BAIL_AMOUNT,
  BOARD_TILES,
  COLOR_GROUP_META,
  GO_SALARY,
  GO_TILE_INDEX,
  JAIL_TILE_INDEX,
  MAX_BANK_HOTELS,
  MAX_BANK_HOUSES,
  RAILROAD_TILES,
  UTILITY_TILES,
  getGroupTiles,
  isOwnableTile,
} from './board.js';
import { ALL_CARDS_BY_ID, CHANCE_CARDS, COMMUNITY_CARDS } from './cards.js';
import {
  DEFAULT_MONOPOLY_SETTINGS,
  type ActionResult,
  type BoardTile,
  type ColorGroup,
  type GameLogEntry,
  type MonopolyAction,
  type MonopolyPlayer,
  type MonopolySettings,
  type MonopolyState,
  type PropertyState,
  type RngProvider,
} from './types.js';

export const defaultRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let logCounter = 1;

function addLog(
  state: MonopolyState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `log_${rng.now()}_${logCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function shuffle<T>(items: T[], rng: RngProvider): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface CreatePlayerInput {
  id: string;
  name: string;
  avatarId: string;
  color: string;
  isBot?: boolean;
}

export function createInitialMonopolyState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<MonopolySettings>,
  rng: RngProvider = defaultRng
): MonopolyState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Cờ Tỷ Phú.');
  }

  const settings: MonopolySettings = {
    ...DEFAULT_MONOPOLY_SETTINGS,
    ...partialSettings,
  };

  const properties: Record<number, PropertyState> = {};
  for (const tile of BOARD_TILES) {
    if (isOwnableTile(tile)) {
      properties[tile.index] = {
        ownerId: null,
        houses: 0,
        mortgaged: false,
      };
    }
  }

  const players: MonopolyPlayer[] = playerInputs.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    position: GO_TILE_INDEX,
    money: settings.startingMoney,
    inJail: false,
    jailTurns: 0,
    jailFreeCards: 0,
    bankrupt: false,
    doublesCount: 0,
  }));

  const state: MonopolyState = {
    phase: 'rolling',
    settings,
    players,
    properties,
    currentPlayerIndex: 0,
    round: 1,
    turnCount: 1,
    lastDice: null,
    mustRollAgain: false,
    pendingTileIndex: null,
    auction: null,
    debt: null,
    activeCard: null,
    pendingTrade: null,
    chanceDeck: shuffle(
      CHANCE_CARDS.map((c) => c.id),
      rng
    ),
    communityDeck: shuffle(
      COMMUNITY_CARDS.map((c) => c.id),
      rng
    ),
    freeParkingPot: 0,
    logs: [],
    winnerId: null,
    winReason: null,
    lastMovePath: [],
    lastMovePlayerId: null,
  };

  addLog(
    state,
    '✨',
    `Chuyến du lịch Cờ Tỷ Phú bắt đầu! Lượt đầu tiên thuộc về ${players[0].name}.`,
    rng,
    players[0].id
  );

  return state;
}

export function getPlayer(state: MonopolyState, playerId: string): MonopolyPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getCurrentPlayer(state: MonopolyState): MonopolyPlayer {
  return state.players[state.currentPlayerIndex];
}

export function getActivePlayers(state: MonopolyState): MonopolyPlayer[] {
  return state.players.filter((p) => !p.bankrupt);
}

export function getUnmortgageCost(tile: BoardTile): number {
  return Math.ceil((tile.mortgageValue ?? 0) * 1.1);
}

export function getPlayerOwnedTiles(state: MonopolyState, playerId: string): number[] {
  return Object.entries(state.properties)
    .filter(([, prop]) => prop.ownerId === playerId)
    .map(([idx]) => Number(idx))
    .sort((a, b) => a - b);
}

export function hasFullColorGroup(
  state: MonopolyState,
  playerId: string,
  group: ColorGroup
): boolean {
  const tiles = getGroupTiles(group);
  return tiles.every((idx) => state.properties[idx]?.ownerId === playerId);
}

export function getRemainingBankBuildings(state: MonopolyState): {
  houses: number;
  hotels: number;
} {
  let usedHouses = 0;
  let usedHotels = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.houses === 5) {
      usedHotels += 1;
    } else if (prop.houses > 0) {
      usedHouses += prop.houses;
    }
  }
  return {
    houses: Math.max(0, MAX_BANK_HOUSES - usedHouses),
    hotels: Math.max(0, MAX_BANK_HOTELS - usedHotels),
  };
}

export function calculatePlayerNetWorth(state: MonopolyState, playerId: string): number {
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 0;

  let total = player.money;
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = BOARD_TILES[Number(idxStr)];
    if (!tile) continue;
    if (prop.mortgaged) {
      total += tile.mortgageValue ?? 0;
    } else {
      total += tile.price ?? 0;
      if (prop.houses > 0 && tile.houseCost) {
        total += prop.houses * tile.houseCost;
      }
    }
  }
  return total;
}

export function calculateLiquidationCapacity(state: MonopolyState, playerId: string): number {
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 0;

  let capacity = player.money;
  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = BOARD_TILES[Number(idxStr)];
    if (!tile) continue;
    if (prop.houses > 0 && tile.houseCost) {
      capacity += prop.houses * Math.floor(tile.houseCost / 2);
    }
    if (!prop.mortgaged) {
      capacity += tile.mortgageValue ?? 0;
    }
  }
  return capacity;
}

export function calculateRent(
  state: MonopolyState,
  tileIndex: number,
  diceSum: number,
  multiplier = 1
): number {
  const tile = BOARD_TILES[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile || !prop || !prop.ownerId || prop.mortgaged) {
    return 0;
  }

  if (tile.type === 'railroad') {
    const ownedCount = RAILROAD_TILES.filter(
      (idx) => state.properties[idx]?.ownerId === prop.ownerId && !state.properties[idx]?.mortgaged
    ).length;
    const base = 25 * Math.pow(2, Math.max(0, ownedCount - 1));
    return base * multiplier;
  }

  if (tile.type === 'utility') {
    const ownedCount = UTILITY_TILES.filter(
      (idx) => state.properties[idx]?.ownerId === prop.ownerId && !state.properties[idx]?.mortgaged
    ).length;
    const factor = multiplier > 1 ? 10 : ownedCount >= 2 ? 10 : 4;
    return factor * Math.max(2, diceSum);
  }

  if (tile.type === 'property' && tile.rents && tile.group) {
    if (prop.houses > 0) {
      return tile.rents[Math.min(5, prop.houses)] * multiplier;
    }
    const base = tile.rents[0];
    const hasMonopoly = hasFullColorGroup(state, prop.ownerId, tile.group);
    return (hasMonopoly ? base * 2 : base) * multiplier;
  }

  return 0;
}

export function canBuildHouse(
  state: MonopolyState,
  playerId: string,
  tileIndex: number
): { ok: boolean; reason?: string; cost?: number } {
  const player = getPlayer(state, playerId);
  const tile = BOARD_TILES[tileIndex];
  const prop = state.properties[tileIndex];

  if (!player || player.bankrupt) return { ok: false, reason: 'Người chơi không hợp lệ.' };
  if (state.phase !== 'rolling' && state.phase !== 'turn_end') {
    return { ok: false, reason: 'Chỉ có thể xây nhà trong lượt của bạn.' };
  }
  if (getCurrentPlayer(state).id !== playerId) {
    return { ok: false, reason: 'Chưa tới lượt của bạn.' };
  }
  if (!tile || tile.type !== 'property' || !tile.group || !tile.houseCost || !prop) {
    return { ok: false, reason: 'Ô này không thể xây nhà.' };
  }
  if (prop.ownerId !== playerId) {
    return { ok: false, reason: 'Bạn không sở hữu địa điểm này.' };
  }
  if (!hasFullColorGroup(state, playerId, tile.group)) {
    return { ok: false, reason: 'Cần sở hữu trọn bộ màu trước khi xây nhà.' };
  }

  const groupTiles = getGroupTiles(tile.group);
  if (groupTiles.some((idx) => state.properties[idx]?.mortgaged)) {
    return { ok: false, reason: 'Không thể xây khi có ô trong bộ màu đang thế chấp.' };
  }
  if (prop.houses >= 5) {
    return { ok: false, reason: 'Đã đạt cấp Khách sạn tối đa.' };
  }

  const minHouses = Math.min(...groupTiles.map((idx) => state.properties[idx]?.houses ?? 0));
  if (prop.houses > minHouses) {
    return { ok: false, reason: 'Phải xây đều các ô trong cùng nhóm màu.' };
  }

  const bank = getRemainingBankBuildings(state);
  if (prop.houses === 4 && bank.hotels <= 0) {
    return { ok: false, reason: 'Ngân hàng đã hết Khách sạn.' };
  }
  if (prop.houses < 4 && bank.houses <= 0) {
    return { ok: false, reason: 'Ngân hàng đã hết Nhà.' };
  }

  if (player.money < tile.houseCost) {
    return { ok: false, reason: `Cần ${tile.houseCost} Xu để xây.` };
  }

  return { ok: true, cost: tile.houseCost };
}

export function canSellHouse(
  state: MonopolyState,
  playerId: string,
  tileIndex: number
): { ok: boolean; reason?: string; refund?: number } {
  const player = getPlayer(state, playerId);
  const tile = BOARD_TILES[tileIndex];
  const prop = state.properties[tileIndex];

  if (!player || player.bankrupt) return { ok: false, reason: 'Người chơi không hợp lệ.' };
  const isTurnOwner =
    (state.phase === 'rolling' || state.phase === 'turn_end') &&
    getCurrentPlayer(state).id === playerId;
  const isDebtor = state.phase === 'resolving_debt' && state.debt?.debtorId === playerId;
  if (!isTurnOwner && !isDebtor) {
    return { ok: false, reason: 'Không thể bán nhà vào lúc này.' };
  }
  if (!tile || tile.type !== 'property' || !tile.group || !tile.houseCost || !prop) {
    return { ok: false, reason: 'Ô này không có nhà.' };
  }
  if (prop.ownerId !== playerId) {
    return { ok: false, reason: 'Bạn không sở hữu ô này.' };
  }
  if (prop.houses <= 0) {
    return { ok: false, reason: 'Ô này chưa có nhà để bán.' };
  }

  const groupTiles = getGroupTiles(tile.group);
  const maxHouses = Math.max(...groupTiles.map((idx) => state.properties[idx]?.houses ?? 0));
  if (prop.houses < maxHouses) {
    return { ok: false, reason: 'Phải bán nhà đều từ ô có nhiều nhà nhất trong nhóm màu.' };
  }

  return { ok: true, refund: Math.floor(tile.houseCost / 2) };
}

export function canMortgageProperty(
  state: MonopolyState,
  playerId: string,
  tileIndex: number
): { ok: boolean; reason?: string; value?: number } {
  const player = getPlayer(state, playerId);
  const tile = BOARD_TILES[tileIndex];
  const prop = state.properties[tileIndex];

  if (!player || player.bankrupt) return { ok: false, reason: 'Người chơi không hợp lệ.' };
  const isTurnOwner =
    (state.phase === 'rolling' || state.phase === 'turn_end') &&
    getCurrentPlayer(state).id === playerId;
  const isDebtor = state.phase === 'resolving_debt' && state.debt?.debtorId === playerId;
  if (!isTurnOwner && !isDebtor) {
    return { ok: false, reason: 'Không thể thế chấp vào lúc này.' };
  }
  if (!tile || !isOwnableTile(tile) || !prop) {
    return { ok: false, reason: 'Ô này không thể thế chấp.' };
  }
  if (prop.ownerId !== playerId) {
    return { ok: false, reason: 'Bạn không sở hữu ô này.' };
  }
  if (prop.mortgaged) {
    return { ok: false, reason: 'Ô này đã được thế chấp.' };
  }
  if (tile.group) {
    const groupTiles = getGroupTiles(tile.group);
    if (groupTiles.some((idx) => (state.properties[idx]?.houses ?? 0) > 0)) {
      return { ok: false, reason: 'Phải bán hết nhà trong nhóm màu trước khi thế chấp.' };
    }
  }

  return { ok: true, value: tile.mortgageValue ?? 0 };
}

export function canUnmortgageProperty(
  state: MonopolyState,
  playerId: string,
  tileIndex: number
): { ok: boolean; reason?: string; cost?: number } {
  const player = getPlayer(state, playerId);
  const tile = BOARD_TILES[tileIndex];
  const prop = state.properties[tileIndex];

  if (!player || player.bankrupt) return { ok: false, reason: 'Người chơi không hợp lệ.' };
  if (state.phase !== 'rolling' && state.phase !== 'turn_end') {
    return { ok: false, reason: 'Chỉ có thể chuộc đất trong lượt của bạn.' };
  }
  if (getCurrentPlayer(state).id !== playerId) {
    return { ok: false, reason: 'Chưa tới lượt của bạn.' };
  }
  if (!tile || !isOwnableTile(tile) || !prop) {
    return { ok: false, reason: 'Ô này không hợp lệ.' };
  }
  if (prop.ownerId !== playerId) {
    return { ok: false, reason: 'Bạn không sở hữu ô này.' };
  }
  if (!prop.mortgaged) {
    return { ok: false, reason: 'Ô này không đang thế chấp.' };
  }

  const cost = getUnmortgageCost(tile);
  if (player.money < cost) {
    return { ok: false, reason: `Cần ${cost} Xu để chuộc lại.` };
  }

  return { ok: true, cost };
}

function getResumePhaseAfterLanding(state: MonopolyState): 'rolling' | 'turn_end' {
  const current = getCurrentPlayer(state);
  if (state.mustRollAgain && !current.inJail && !current.bankrupt) {
    return 'rolling';
  }
  return 'turn_end';
}

function finishLanding(state: MonopolyState): void {
  if (state.phase === 'game_over') return;
  state.pendingTileIndex = null;
  state.phase = getResumePhaseAfterLanding(state);
}

function sendToJail(state: MonopolyState, player: MonopolyPlayer, rng: RngProvider): void {
  player.position = JAIL_TILE_INDEX;
  player.inJail = true;
  player.jailTurns = 0;
  player.doublesCount = 0;
  state.mustRollAgain = false;
  state.lastMovePath = [JAIL_TILE_INDEX];
  state.lastMovePlayerId = player.id;
  state.pendingTileIndex = null;
  state.phase = 'turn_end';
  addLog(state, '🏝️', `${player.name} bị kẹt ở Đảo Hoang!`, rng, player.id);
}

function chargePlayer(
  state: MonopolyState,
  debtor: MonopolyPlayer,
  amount: number,
  creditorId: string | 'bank',
  reason: string,
  rng: RngProvider,
  addToFreeParking = false
): void {
  if (amount <= 0) {
    finishLanding(state);
    return;
  }

  if (debtor.money >= amount) {
    debtor.money -= amount;
    if (creditorId === 'bank') {
      if (addToFreeParking && state.settings.freeParkingBonus) {
        state.freeParkingPot += amount;
      }
      addLog(state, '💸', `${debtor.name} trả ${amount} Xu (${reason}).`, rng, debtor.id);
    } else {
      const creditor = getPlayer(state, creditorId);
      if (creditor && !creditor.bankrupt) {
        creditor.money += amount;
        addLog(
          state,
          '💰',
          `${debtor.name} trả ${amount} Xu tiền thuê cho ${creditor.name} (${reason}).`,
          rng,
          debtor.id
        );
      }
    }
    finishLanding(state);
    return;
  }

  const resumePhase = getResumePhaseAfterLanding(state);
  state.phase = 'resolving_debt';
  state.debt = {
    debtorId: debtor.id,
    creditorId,
    amount,
    reason,
    resumePhase,
  };
  addLog(
    state,
    '⚠️',
    `${debtor.name} cần trả ${amount} Xu (${reason}) nhưng chỉ có ${debtor.money} Xu! Hãy xoay vốn hoặc tuyên bố phá sản.`,
    rng,
    debtor.id
  );
}

function findNextActivePlayerIndex(state: MonopolyState, fromIndex: number): number {
  const total = state.players.length;
  for (let offset = 1; offset <= total; offset++) {
    const idx = (fromIndex + offset) % total;
    if (!state.players[idx].bankrupt) {
      return idx;
    }
  }
  return fromIndex;
}

function movePlayerTo(
  state: MonopolyState,
  player: MonopolyPlayer,
  targetIndex: number,
  passGo: boolean,
  diceSum: number,
  rng: RngProvider,
  rentMultiplier = 1
): void {
  const start = player.position;
  const steps = (targetIndex - start + 40) % 40;
  const path: number[] = [];
  for (let s = 1; s <= steps; s++) {
    path.push((start + s) % 40);
  }
  if (steps === 0 && passGo && targetIndex === GO_TILE_INDEX) {
    // Moving directly to GO when already on GO still gives GO salary on card
    player.money += GO_SALARY;
    addLog(state, '🚀', `${player.name} nhận +${GO_SALARY} Xu tại Khởi Hành!`, rng, player.id);
  } else if (passGo && start + steps >= 40) {
    player.money += GO_SALARY;
    addLog(state, '🚀', `${player.name} đi qua Khởi Hành và nhận +${GO_SALARY} Xu!`, rng, player.id);
  }

  player.position = targetIndex;
  state.lastMovePath = path.length > 0 ? path : [targetIndex];
  state.lastMovePlayerId = player.id;
  resolveLanding(state, player, diceSum, rng, rentMultiplier);
}

function movePlayerRelative(
  state: MonopolyState,
  player: MonopolyPlayer,
  steps: number,
  diceSum: number,
  rng: RngProvider
): void {
  const start = player.position;
  const path: number[] = [];

  if (steps > 0) {
    for (let s = 1; s <= steps; s++) {
      path.push((start + s) % 40);
    }
    if (start + steps >= 40) {
      player.money += GO_SALARY;
      addLog(
        state,
        '🚀',
        `${player.name} đi qua Khởi Hành và nhận +${GO_SALARY} Xu!`,
        rng,
        player.id
      );
    }
    player.position = (start + steps) % 40;
  } else if (steps < 0) {
    for (let s = 1; s <= Math.abs(steps); s++) {
      path.push((start - s + 40) % 40);
    }
    player.position = (start + steps + 40) % 40;
  }

  state.lastMovePath = path;
  state.lastMovePlayerId = player.id;
  resolveLanding(state, player, diceSum, rng, 1);
}

function drawCard(
  state: MonopolyState,
  player: MonopolyPlayer,
  deck: 'chance' | 'community',
  diceSum: number,
  rng: RngProvider
): void {
  const deckArr = deck === 'chance' ? state.chanceDeck : state.communityDeck;
  if (deckArr.length === 0) {
    const source = deck === 'chance' ? CHANCE_CARDS : COMMUNITY_CARDS;
    const refilled = shuffle(
      source.map((c) => c.id),
      rng
    );
    if (deck === 'chance') state.chanceDeck = refilled;
    else state.communityDeck = refilled;
  }

  const activeDeck = deck === 'chance' ? state.chanceDeck : state.communityDeck;
  const cardId = activeDeck.shift()!;
  activeDeck.push(cardId);
  const card = ALL_CARDS_BY_ID[cardId];
  if (!card) {
    finishLanding(state);
    return;
  }

  state.activeCard = {
    deck,
    card,
    drawnBy: player.id,
    timestamp: rng.now(),
  };

  addLog(
    state,
    card.emoji,
    `${player.name} rút thẻ ${deck === 'chance' ? 'Cơ Hội' : 'Khí Vận'}: "${card.title}"`,
    rng,
    player.id
  );

  const effect = card.effect;
  switch (effect.kind) {
    case 'money': {
      if (effect.amount >= 0) {
        player.money += effect.amount;
        addLog(state, '✨', `${player.name} nhận +${effect.amount} Xu.`, rng, player.id);
        finishLanding(state);
      } else {
        chargePlayer(state, player, Math.abs(effect.amount), 'bank', card.title, rng, true);
      }
      break;
    }
    case 'move_to': {
      movePlayerTo(state, player, effect.tileIndex, effect.passGo ?? true, diceSum, rng, 1);
      break;
    }
    case 'move_relative': {
      movePlayerRelative(state, player, effect.steps, diceSum, rng);
      break;
    }
    case 'move_nearest': {
      const targets = effect.tileType === 'railroad' ? [...RAILROAD_TILES] : [...UTILITY_TILES];
      let nearest = targets.find((idx) => idx > player.position);
      if (nearest === undefined) {
        nearest = targets[0];
      }
      const mult = effect.tileType === 'railroad' && effect.doubleRent ? 2 : effect.tileType === 'utility' ? 10 : 1;
      movePlayerTo(state, player, nearest, true, diceSum, rng, mult);
      break;
    }
    case 'go_to_jail': {
      sendToJail(state, player, rng);
      break;
    }
    case 'jail_free': {
      player.jailFreeCards += 1;
      addLog(state, '🚤', `${player.name} nhận 1 thẻ Miễn Phí Rời Đảo Hoang!`, rng, player.id);
      finishLanding(state);
      break;
    }
    case 'each_player_pays_you': {
      let totalReceived = 0;
      for (const other of state.players) {
        if (other.id === player.id || other.bankrupt) continue;
        const paid = Math.min(other.money, effect.amount);
        other.money -= paid;
        totalReceived += paid;
      }
      player.money += totalReceived;
      addLog(
        state,
        '🎉',
        `${player.name} nhận tổng cộng ${totalReceived} Xu quà tặng từ mọi người!`,
        rng,
        player.id
      );
      finishLanding(state);
      break;
    }
    case 'pay_each_player': {
      const others = state.players.filter((p) => p.id !== player.id && !p.bankrupt);
      const totalOwed = others.length * effect.amount;
      if (player.money >= totalOwed) {
        player.money -= totalOwed;
        for (const other of others) {
          other.money += effect.amount;
        }
        addLog(
          state,
          '🍲',
          `${player.name} khao mỗi người ${effect.amount} Xu (tổng ${totalOwed} Xu).`,
          rng,
          player.id
        );
        finishLanding(state);
      } else {
        chargePlayer(state, player, totalOwed, 'bank', card.title, rng, true);
      }
      break;
    }
    case 'repairs': {
      let houseCount = 0;
      let hotelCount = 0;
      for (const prop of Object.values(state.properties)) {
        if (prop.ownerId !== player.id) continue;
        if (prop.houses === 5) hotelCount += 1;
        else houseCount += prop.houses;
      }
      const totalCost = houseCount * effect.perHouse + hotelCount * effect.perHotel;
      if (totalCost === 0) {
        addLog(state, '🛠️', `${player.name} chưa có nhà/khách sạn nên không tốn phí bảo dưỡng.`, rng, player.id);
        finishLanding(state);
      } else {
        chargePlayer(
          state,
          player,
          totalCost,
          'bank',
          `${card.title} (${houseCount} nhà, ${hotelCount} khách sạn)`,
          rng,
          true
        );
      }
      break;
    }
  }
}

function resolveLanding(
  state: MonopolyState,
  player: MonopolyPlayer,
  diceSum: number,
  rng: RngProvider,
  rentMultiplier = 1
): void {
  const tile = BOARD_TILES[player.position];
  if (!tile) {
    finishLanding(state);
    return;
  }

  switch (tile.type) {
    case 'go':
      finishLanding(state);
      break;

    case 'jail':
      addLog(state, '🏝️', `${player.name} ghé thăm Đảo Hoang ngắm cảnh.`, rng, player.id);
      finishLanding(state);
      break;

    case 'free_parking':
      if (state.settings.freeParkingBonus && state.freeParkingPot > 0) {
        const bonus = state.freeParkingPot;
        player.money += bonus;
        state.freeParkingPot = 0;
        addLog(
          state,
          '☕',
          `${player.name} ghé Trạm Nghỉ và trúng quỹ thưởng +${bonus} Xu!`,
          rng,
          player.id
        );
      } else {
        addLog(state, '☕', `${player.name} dừng chân nghỉ ngơi tại Trạm Nghỉ.`, rng, player.id);
      }
      finishLanding(state);
      break;

    case 'go_to_jail':
      sendToJail(state, player, rng);
      break;

    case 'tax':
      chargePlayer(state, player, tile.taxAmount ?? 100, 'bank', tile.name, rng, true);
      break;

    case 'chance':
      drawCard(state, player, 'chance', diceSum, rng);
      break;

    case 'community':
      drawCard(state, player, 'community', diceSum, rng);
      break;

    case 'property':
    case 'railroad':
    case 'utility': {
      const prop = state.properties[tile.index];
      if (!prop || prop.ownerId === null) {
        state.phase = 'awaiting_buy';
        state.pendingTileIndex = tile.index;
        addLog(
          state,
          tile.emoji,
          `${player.name} dừng tại ${tile.name} (giá ${tile.price} Xu) — có thể mua ngay hoặc đấu giá.`,
          rng,
          player.id
        );
        return;
      }

      if (prop.ownerId === player.id) {
        addLog(state, '🏡', `${player.name} về thăm địa điểm của mình: ${tile.name}.`, rng, player.id);
        finishLanding(state);
        return;
      }

      if (prop.mortgaged) {
        addLog(
          state,
          '🏷️',
          `${tile.name} đang được thế chấp nên ${player.name} được nghỉ miễn phí!`,
          rng,
          player.id
        );
        finishLanding(state);
        return;
      }

      const rent = calculateRent(state, tile.index, diceSum, rentMultiplier);
      chargePlayer(state, player, rent, prop.ownerId, tile.name, rng, false);
      break;
    }
  }
}

function getNextAuctionBidder(
  state: MonopolyState,
  fromPlayerId: string,
  passedPlayerIds: string[]
): string | null {
  const fromIdx = state.players.findIndex((p) => p.id === fromPlayerId);
  const total = state.players.length;
  for (let offset = 1; offset <= total; offset++) {
    const candidate = state.players[(fromIdx + offset) % total];
    if (!candidate.bankrupt && !passedPlayerIds.includes(candidate.id)) {
      return candidate.id;
    }
  }
  return null;
}

function checkWinnerIfSingleSurvivor(state: MonopolyState, rng: RngProvider): boolean {
  const active = getActivePlayers(state);
  if (active.length <= 1) {
    state.phase = 'game_over';
    state.winnerId = active[0]?.id ?? null;
    state.winReason = active[0]
      ? `${active[0].name} là tỷ phú cuối cùng trụ lại trên bản đồ Việt Nam!`
      : 'Ván chơi kết thúc.';
    if (active[0]) {
      addLog(state, '👑', `CHÚC MỪNG! ${state.winReason}`, rng, active[0].id);
    }
    return true;
  }
  return false;
}

function checkQuickModeEnd(state: MonopolyState, rng: RngProvider): boolean {
  if (state.settings.mode !== 'quick') return false;
  if (state.round <= state.settings.maxRounds) return false;

  const ranked = getActivePlayers(state)
    .map((p) => ({ player: p, worth: calculatePlayerNetWorth(state, p.id) }))
    .sort((a, b) => b.worth - a.worth);

  const winner = ranked[0];
  state.phase = 'game_over';
  state.winnerId = winner?.player.id ?? null;
  state.winReason = winner
    ? `Hết ${state.settings.maxRounds} vòng! ${winner.player.name} thắng với tổng tài sản ${winner.worth.toLocaleString('vi-VN')} Xu!`
    : 'Ván chơi kết thúc.';
  addLog(state, '👑', state.winReason, rng, winner?.player.id);
  return true;
}

function validateTradeTiles(state: MonopolyState, ownerId: string, tileIndices: number[]): string | null {
  const seen = new Set<number>();
  for (const idx of tileIndices) {
    if (seen.has(idx)) return 'Danh sách ô trao đổi bị trùng.';
    seen.add(idx);
    const tile = BOARD_TILES[idx];
    const prop = state.properties[idx];
    if (!tile || !prop || prop.ownerId !== ownerId) {
      return 'Có địa điểm không thuộc quyền sở hữu.';
    }
    if (tile.group) {
      const groupTiles = getGroupTiles(tile.group);
      if (groupTiles.some((gIdx) => (state.properties[gIdx]?.houses ?? 0) > 0)) {
        return `Cần bán hết nhà trong nhóm ${COLOR_GROUP_META[tile.group].name} trước khi trao đổi.`;
      }
    }
  }
  return null;
}

export function applyMonopolyAction(
  prevState: MonopolyState,
  action: MonopolyAction,
  rng: RngProvider = defaultRng
): ActionResult {
  const state: MonopolyState = structuredClone(prevState);

  if (state.phase === 'game_over' && action.type !== 'DISMISS_CARD') {
    return { state: prevState, ok: false, error: 'Ván chơi đã kết thúc.' };
  }

  const actor = getPlayer(state, action.playerId);
  if (!actor) {
    return { state: prevState, ok: false, error: 'Không tìm thấy người chơi.' };
  }

  switch (action.type) {
    case 'DISMISS_CARD': {
      state.activeCard = null;
      return { state, ok: true };
    }

    case 'PAY_BAIL': {
      const current = getCurrentPlayer(state);
      if (state.phase !== 'rolling' || current.id !== actor.id) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt tung xúc xắc của bạn.' };
      }
      if (!actor.inJail) {
        return { state: prevState, ok: false, error: 'Bạn không đang ở Đảo Hoang.' };
      }
      if (actor.money < BAIL_AMOUNT) {
        return { state: prevState, ok: false, error: `Bạn cần ${BAIL_AMOUNT} Xu để thuê tàu rời đảo.` };
      }

      actor.money -= BAIL_AMOUNT;
      if (state.settings.freeParkingBonus) {
        state.freeParkingPot += BAIL_AMOUNT;
      }
      actor.inJail = false;
      actor.jailTurns = 0;
      addLog(
        state,
        '⛵',
        `${actor.name} trả ${BAIL_AMOUNT} Xu thuê tàu rời Đảo Hoang và chuẩn bị tung xúc xắc!`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'USE_JAIL_CARD': {
      const current = getCurrentPlayer(state);
      if (state.phase !== 'rolling' || current.id !== actor.id) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn.' };
      }
      if (!actor.inJail) {
        return { state: prevState, ok: false, error: 'Bạn không đang ở Đảo Hoang.' };
      }
      if (actor.jailFreeCards <= 0) {
        return { state: prevState, ok: false, error: 'Bạn không có thẻ Miễn Phí Rời Đảo.' };
      }

      actor.jailFreeCards -= 1;
      actor.inJail = false;
      actor.jailTurns = 0;
      addLog(
        state,
        '🚤',
        `${actor.name} dùng thẻ Vé Ca Nô rời Đảo Hoang miễn phí!`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'ROLL_DICE': {
      const current = getCurrentPlayer(state);
      if (state.phase !== 'rolling' || current.id !== actor.id) {
        return { state: prevState, ok: false, error: 'Không phải lượt tung xúc xắc của bạn.' };
      }

      state.activeCard = null;
      const d1 = rng.rollDie();
      const d2 = rng.rollDie();
      const sum = d1 + d2;
      const isDouble = d1 === d2;
      state.lastDice = [d1, d2];

      if (actor.inJail) {
        if (isDouble) {
          actor.inJail = false;
          actor.jailTurns = 0;
          actor.doublesCount = 0;
          state.mustRollAgain = false;
          addLog(
            state,
            '🎲',
            `${actor.name} tung ra đôi [${d1}-${d2}] và thoát khỏi Đảo Hoang ngoạn mục!`,
            rng,
            actor.id
          );
          movePlayerRelative(state, actor, sum, sum, rng);
          return { state, ok: true };
        }

        actor.jailTurns += 1;
        if (actor.jailTurns >= 3) {
          addLog(
            state,
            '🎲',
            `${actor.name} tung [${d1}-${d2}] (lượt 3 ở Đảo Hoang) — bắt buộc trả ${BAIL_AMOUNT} Xu để rời đảo và đi ${sum} bước.`,
            rng,
            actor.id
          );
          actor.inJail = false;
          actor.jailTurns = 0;
          state.mustRollAgain = false;

          if (actor.money >= BAIL_AMOUNT) {
            actor.money -= BAIL_AMOUNT;
            if (state.settings.freeParkingBonus) {
              state.freeParkingPot += BAIL_AMOUNT;
            }
            movePlayerRelative(state, actor, sum, sum, rng);
            return { state, ok: true };
          } else {
            chargePlayer(state, actor, BAIL_AMOUNT, 'bank', 'Phí rời Đảo Hoang (hết 3 lượt)', rng, true);
            return { state, ok: true };
          }
        }

        state.mustRollAgain = false;
        state.phase = 'turn_end';
        state.lastMovePath = [];
        addLog(
          state,
          '🎲',
          `${actor.name} tung [${d1}-${d2}] chưa ra đôi — vẫn ở Đảo Hoang (lượt ${actor.jailTurns}/3).`,
          rng,
          actor.id
        );
        return { state, ok: true };
      }

      // Normal roll (not in jail)
      if (isDouble) {
        actor.doublesCount += 1;
        if (actor.doublesCount >= 3) {
          addLog(
            state,
            '🚨',
            `${actor.name} tung đôi [${d1}-${d2}] 3 lần liên tiếp! Lỡ chuyến tàu — đi thẳng ra Đảo Hoang!`,
            rng,
            actor.id
          );
          sendToJail(state, actor, rng);
          return { state, ok: true };
        }
        state.mustRollAgain = true;
        addLog(
          state,
          '🎲',
          `${actor.name} tung đôi [${d1}-${d2}] (đi ${sum} bước & được tung thêm lượt!).`,
          rng,
          actor.id
        );
      } else {
        actor.doublesCount = 0;
        state.mustRollAgain = false;
        addLog(state, '🎲', `${actor.name} tung được [${d1}-${d2}] (${sum} bước).`, rng, actor.id);
      }

      movePlayerRelative(state, actor, sum, sum, rng);
      return { state, ok: true };
    }

    case 'BUY_PROPERTY': {
      const current = getCurrentPlayer(state);
      if (state.phase !== 'awaiting_buy' || current.id !== actor.id || state.pendingTileIndex === null) {
        return { state: prevState, ok: false, error: 'Không có địa điểm nào đang chờ mua.' };
      }

      const tile = BOARD_TILES[state.pendingTileIndex];
      const prop = state.properties[state.pendingTileIndex];
      if (!tile || !prop || prop.ownerId !== null || !tile.price) {
        return { state: prevState, ok: false, error: 'Địa điểm không khả dụng để mua.' };
      }
      if (actor.money < tile.price) {
        return { state: prevState, ok: false, error: 'Bạn không đủ Xu để mua địa điểm này.' };
      }

      actor.money -= tile.price;
      prop.ownerId = actor.id;
      addLog(
        state,
        '🎉',
        `${actor.name} đã mua ${tile.name} với giá ${tile.price} Xu!`,
        rng,
        actor.id
      );
      finishLanding(state);
      return { state, ok: true };
    }

    case 'START_AUCTION': {
      const current = getCurrentPlayer(state);
      if (state.phase !== 'awaiting_buy' || current.id !== actor.id || state.pendingTileIndex === null) {
        return { state: prevState, ok: false, error: 'Không có địa điểm nào để đấu giá.' };
      }

      const tileIndex = state.pendingTileIndex;
      const tile = BOARD_TILES[tileIndex];

      if (!state.settings.auctionEnabled) {
        addLog(state, '👋', `${actor.name} bỏ qua không mua ${tile?.name ?? 'địa điểm'}.`, rng, actor.id);
        finishLanding(state);
        return { state, ok: true };
      }

      const firstBidder = getNextAuctionBidder(state, actor.id, []) ?? actor.id;
      state.phase = 'auction';
      state.auction = {
        tileIndex,
        currentBid: 0,
        highestBidderId: null,
        passedPlayerIds: [],
        activeBidderId: firstBidder,
        minIncrement: 10,
        resumePhase: getResumePhaseAfterLanding(state),
      };
      addLog(
        state,
        '🔨',
        `${actor.name} mở phiên đấu giá cho ${tile?.name ?? 'địa điểm'}! Mời ${getPlayer(state, firstBidder)?.name} ra giá đầu tiên.`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'BID_AUCTION': {
      if (state.phase !== 'auction' || !state.auction) {
        return { state: prevState, ok: false, error: 'Không có phiên đấu giá nào đang diễn ra.' };
      }
      const auction = state.auction;
      if (auction.activeBidderId !== actor.id) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt đấu giá của bạn.' };
      }
      if (auction.passedPlayerIds.includes(actor.id)) {
        return { state: prevState, ok: false, error: 'Bạn đã rút khỏi phiên đấu giá này.' };
      }

      const minRequired = Math.max(auction.minIncrement, auction.currentBid + auction.minIncrement);
      const bid = Math.floor(action.amount);
      if (bid < minRequired) {
        return { state: prevState, ok: false, error: `Giá đặt tối thiểu là ${minRequired} Xu.` };
      }
      if (bid > actor.money) {
        return { state: prevState, ok: false, error: 'Bạn không đủ Xu để đặt mức giá này.' };
      }

      auction.currentBid = bid;
      auction.highestBidderId = actor.id;
      const tile = BOARD_TILES[auction.tileIndex];
      addLog(state, '🔨', `${actor.name} trả giá ${bid} Xu cho ${tile.name}!`, rng, actor.id);

      const remaining = getActivePlayers(state).filter((p) => !auction.passedPlayerIds.includes(p.id));
      if (remaining.length === 1 && remaining[0].id === actor.id) {
        // Already sole remaining bidder -> wins immediately
        actor.money -= auction.currentBid;
        state.properties[auction.tileIndex].ownerId = actor.id;
        addLog(
          state,
          '🏆',
          `${actor.name} thắng đấu giá ${tile.name} với mức ${auction.currentBid} Xu!`,
          rng,
          actor.id
        );
        const resumePhase = auction.resumePhase;
        state.auction = null;
        state.pendingTileIndex = null;
        state.phase = resumePhase;
        return { state, ok: true };
      }

      const nextBidder = getNextAuctionBidder(state, actor.id, auction.passedPlayerIds);
      if (!nextBidder || nextBidder === actor.id) {
        actor.money -= auction.currentBid;
        state.properties[auction.tileIndex].ownerId = actor.id;
        addLog(
          state,
          '🏆',
          `${actor.name} thắng đấu giá ${tile.name} với mức ${auction.currentBid} Xu!`,
          rng,
          actor.id
        );
        const resumePhase = auction.resumePhase;
        state.auction = null;
        state.pendingTileIndex = null;
        state.phase = resumePhase;
        return { state, ok: true };
      }

      auction.activeBidderId = nextBidder;
      return { state, ok: true };
    }

    case 'PASS_AUCTION': {
      if (state.phase !== 'auction' || !state.auction) {
        return { state: prevState, ok: false, error: 'Không có phiên đấu giá nào đang diễn ra.' };
      }
      const auction = state.auction;
      if (auction.activeBidderId !== actor.id) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt đấu giá của bạn.' };
      }

      auction.passedPlayerIds.push(actor.id);
      const tile = BOARD_TILES[auction.tileIndex];
      addLog(state, '🙅', `${actor.name} rút khỏi phiên đấu giá ${tile.name}.`, rng, actor.id);

      const remaining = getActivePlayers(state).filter((p) => !auction.passedPlayerIds.includes(p.id));

      if (remaining.length === 0) {
        addLog(state, '📦', `Không ai mua ${tile.name} trong phiên đấu giá.`, rng);
        const resumePhase = auction.resumePhase;
        state.auction = null;
        state.pendingTileIndex = null;
        state.phase = resumePhase;
        return { state, ok: true };
      }

      if (remaining.length === 1 && remaining[0].id === auction.highestBidderId) {
        const winner = remaining[0];
        winner.money -= auction.currentBid;
        state.properties[auction.tileIndex].ownerId = winner.id;
        addLog(
          state,
          '🏆',
          `${winner.name} thắng đấu giá ${tile.name} với giá ${auction.currentBid} Xu!`,
          rng,
          winner.id
        );
        const resumePhase = auction.resumePhase;
        state.auction = null;
        state.pendingTileIndex = null;
        state.phase = resumePhase;
        return { state, ok: true };
      }

      const nextBidder = getNextAuctionBidder(state, actor.id, auction.passedPlayerIds);
      auction.activeBidderId = nextBidder ?? remaining[0].id;
      return { state, ok: true };
    }

    case 'BUILD_HOUSE': {
      const check = canBuildHouse(state, actor.id, action.tileIndex);
      if (!check.ok || !check.cost) {
        return { state: prevState, ok: false, error: check.reason };
      }

      const tile = BOARD_TILES[action.tileIndex];
      const prop = state.properties[action.tileIndex];
      actor.money -= check.cost;
      prop.houses += 1;
      const label = prop.houses === 5 ? 'Khách sạn 🏨' : `Nhà cấp ${prop.houses} 🏠`;
      addLog(
        state,
        prop.houses === 5 ? '🏨' : '🏠',
        `${actor.name} xây ${label} tại ${tile.name} (-${check.cost} Xu).`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'SELL_HOUSE': {
      const check = canSellHouse(state, actor.id, action.tileIndex);
      if (!check.ok || !check.refund) {
        return { state: prevState, ok: false, error: check.reason };
      }

      const tile = BOARD_TILES[action.tileIndex];
      const prop = state.properties[action.tileIndex];
      prop.houses -= 1;
      actor.money += check.refund;
      addLog(
        state,
        '🏚️',
        `${actor.name} bán 1 cấp nhà tại ${tile.name} (+${check.refund} Xu).`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'MORTGAGE_PROPERTY': {
      const check = canMortgageProperty(state, actor.id, action.tileIndex);
      if (!check.ok || check.value === undefined) {
        return { state: prevState, ok: false, error: check.reason };
      }

      const tile = BOARD_TILES[action.tileIndex];
      const prop = state.properties[action.tileIndex];
      prop.mortgaged = true;
      actor.money += check.value;
      addLog(
        state,
        '🏦',
        `${actor.name} thế chấp ${tile.name} nhận +${check.value} Xu.`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'UNMORTGAGE_PROPERTY': {
      const check = canUnmortgageProperty(state, actor.id, action.tileIndex);
      if (!check.ok || !check.cost) {
        return { state: prevState, ok: false, error: check.reason };
      }

      const tile = BOARD_TILES[action.tileIndex];
      const prop = state.properties[action.tileIndex];
      actor.money -= check.cost;
      prop.mortgaged = false;
      addLog(
        state,
        '✅',
        `${actor.name} chuộc lại ${tile.name} (-${check.cost} Xu).`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'PROPOSE_TRADE': {
      if (state.phase !== 'rolling' && state.phase !== 'turn_end' && state.phase !== 'resolving_debt') {
        return { state: prevState, ok: false, error: 'Không thể đề nghị giao dịch ngay lúc này.' };
      }
      if (state.pendingTrade) {
        return { state: prevState, ok: false, error: 'Đang có một đề nghị giao dịch khác chờ phản hồi.' };
      }
      const target = getPlayer(state, action.toPlayerId);
      if (!target || target.bankrupt || target.id === actor.id) {
        return { state: prevState, ok: false, error: 'Người nhận giao dịch không hợp lệ.' };
      }

      const offerMoney = Math.max(0, Math.floor(action.offerMoney));
      const requestMoney = Math.max(0, Math.floor(action.requestMoney));
      const offerJailCards = Math.max(0, Math.floor(action.offerJailCards));
      const requestJailCards = Math.max(0, Math.floor(action.requestJailCards));

      if (offerMoney > actor.money) {
        return { state: prevState, ok: false, error: 'Bạn không đủ Xu để đề nghị.' };
      }
      if (requestMoney > target.money) {
        return { state: prevState, ok: false, error: `${target.name} không đủ Xu theo yêu cầu.` };
      }
      if (offerJailCards > actor.jailFreeCards) {
        return { state: prevState, ok: false, error: 'Bạn không đủ thẻ Miễn Phí Rời Đảo.' };
      }
      if (requestJailCards > target.jailFreeCards) {
        return { state: prevState, ok: false, error: `${target.name} không đủ thẻ Miễn Phí Rời Đảo.` };
      }

      const hasAnything =
        offerMoney > 0 ||
        requestMoney > 0 ||
        action.offerTiles.length > 0 ||
        action.requestTiles.length > 0 ||
        offerJailCards > 0 ||
        requestJailCards > 0;
      if (!hasAnything) {
        return { state: prevState, ok: false, error: 'Hãy chọn ít nhất một tài sản hoặc số Xu để trao đổi.' };
      }

      const offerErr = validateTradeTiles(state, actor.id, action.offerTiles);
      if (offerErr) return { state: prevState, ok: false, error: offerErr };
      const reqErr = validateTradeTiles(state, target.id, action.requestTiles);
      if (reqErr) return { state: prevState, ok: false, error: reqErr };

      state.pendingTrade = {
        id: `trade_${rng.now()}`,
        fromPlayerId: actor.id,
        toPlayerId: target.id,
        offerMoney,
        requestMoney,
        offerTiles: [...action.offerTiles],
        requestTiles: [...action.requestTiles],
        offerJailCards,
        requestJailCards,
        note: action.note?.trim().slice(0, 120),
      };

      addLog(
        state,
        '🤝',
        `${actor.name} gửi đề nghị trao đổi cho ${target.name}.`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'ACCEPT_TRADE': {
      const trade = state.pendingTrade;
      if (!trade) {
        return { state: prevState, ok: false, error: 'Không có đề nghị giao dịch nào.' };
      }
      if (trade.toPlayerId !== actor.id) {
        return { state: prevState, ok: false, error: 'Chỉ người nhận mới có thể đồng ý giao dịch.' };
      }

      const from = getPlayer(state, trade.fromPlayerId);
      const to = getPlayer(state, trade.toPlayerId);
      if (!from || !to || from.bankrupt || to.bankrupt) {
        state.pendingTrade = null;
        return { state, ok: false, error: 'Giao dịch không còn hợp lệ.' };
      }

      if (
        from.money < trade.offerMoney ||
        to.money < trade.requestMoney ||
        from.jailFreeCards < trade.offerJailCards ||
        to.jailFreeCards < trade.requestJailCards ||
        validateTradeTiles(state, from.id, trade.offerTiles) !== null ||
        validateTradeTiles(state, to.id, trade.requestTiles) !== null
      ) {
        state.pendingTrade = null;
        return { state, ok: false, error: 'Tài sản đã thay đổi nên giao dịch tự động hủy.' };
      }

      from.money = from.money - trade.offerMoney + trade.requestMoney;
      to.money = to.money - trade.requestMoney + trade.offerMoney;
      from.jailFreeCards = from.jailFreeCards - trade.offerJailCards + trade.requestJailCards;
      to.jailFreeCards = to.jailFreeCards - trade.requestJailCards + trade.offerJailCards;

      for (const idx of trade.offerTiles) {
        state.properties[idx].ownerId = to.id;
      }
      for (const idx of trade.requestTiles) {
        state.properties[idx].ownerId = from.id;
      }

      state.pendingTrade = null;
      addLog(
        state,
        '💞',
        `${to.name} đã đồng ý giao dịch với ${from.name}!`,
        rng,
        to.id
      );
      return { state, ok: true };
    }

    case 'REJECT_TRADE': {
      const trade = state.pendingTrade;
      if (!trade || trade.toPlayerId !== actor.id) {
        return { state: prevState, ok: false, error: 'Không có giao dịch nào để từ chối.' };
      }
      const from = getPlayer(state, trade.fromPlayerId);
      state.pendingTrade = null;
      addLog(
        state,
        '🙅',
        `${actor.name} từ chối lời đề nghị trao đổi từ ${from?.name ?? 'đối phương'}.`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'CANCEL_TRADE': {
      const trade = state.pendingTrade;
      if (!trade || trade.fromPlayerId !== actor.id) {
        return { state: prevState, ok: false, error: 'Bạn không thể hủy giao dịch này.' };
      }
      state.pendingTrade = null;
      addLog(state, '↩️', `${actor.name} đã rút lại lời đề nghị trao đổi.`, rng, actor.id);
      return { state, ok: true };
    }

    case 'PAY_DEBT': {
      if (state.phase !== 'resolving_debt' || !state.debt) {
        return { state: prevState, ok: false, error: 'Không có khoản nợ nào cần thanh toán.' };
      }
      if (state.debt.debtorId !== actor.id) {
        return { state: prevState, ok: false, error: 'Không phải khoản nợ của bạn.' };
      }
      if (actor.money < state.debt.amount) {
        return {
          state: prevState,
          ok: false,
          error: `Cần thêm ${state.debt.amount - actor.money} Xu để thanh toán.`,
        };
      }

      const debt = state.debt;
      actor.money -= debt.amount;
      if (debt.creditorId === 'bank') {
        if (state.settings.freeParkingBonus) {
          state.freeParkingPot += debt.amount;
        }
        addLog(state, '✅', `${actor.name} đã thanh toán đủ ${debt.amount} Xu (${debt.reason}).`, rng, actor.id);
      } else {
        const creditor = getPlayer(state, debt.creditorId);
        if (creditor && !creditor.bankrupt) {
          creditor.money += debt.amount;
          addLog(
            state,
            '✅',
            `${actor.name} đã thanh toán đủ ${debt.amount} Xu cho ${creditor.name}!`,
            rng,
            actor.id
          );
        }
      }

      state.debt = null;
      state.phase = debt.resumePhase;
      return { state, ok: true };
    }

    case 'DECLARE_BANKRUPTCY': {
      if (state.phase !== 'resolving_debt' || !state.debt) {
        return { state: prevState, ok: false, error: 'Bạn không đang trong tình trạng nợ.' };
      }
      if (state.debt.debtorId !== actor.id) {
        return { state: prevState, ok: false, error: 'Không phải khoản nợ của bạn.' };
      }

      const debt = state.debt;
      let liquidatedCash = Math.max(0, actor.money);
      actor.money = 0;

      // Liquidate houses first at 50%
      for (const [idxStr, prop] of Object.entries(state.properties)) {
        if (prop.ownerId !== actor.id) continue;
        const tile = BOARD_TILES[Number(idxStr)];
        if (prop.houses > 0 && tile?.houseCost) {
          liquidatedCash += prop.houses * Math.floor(tile.houseCost / 2);
          prop.houses = 0;
        }
      }

      if (debt.creditorId !== 'bank') {
        const creditor = getPlayer(state, debt.creditorId);
        if (creditor && !creditor.bankrupt) {
          creditor.money += liquidatedCash;
          creditor.jailFreeCards += actor.jailFreeCards;
          for (const prop of Object.values(state.properties)) {
            if (prop.ownerId === actor.id) {
              prop.ownerId = creditor.id;
            }
          }
          addLog(
            state,
            '💔',
            `${actor.name} tuyên bố phá sản! Toàn bộ tài sản được chuyển cho ${creditor.name}.`,
            rng,
            actor.id
          );
        }
      } else {
        for (const prop of Object.values(state.properties)) {
          if (prop.ownerId === actor.id) {
            prop.ownerId = null;
            prop.houses = 0;
            prop.mortgaged = false;
          }
        }
        addLog(
          state,
          '💔',
          `${actor.name} tuyên bố phá sản! Toàn bộ đất được trả về ngân hàng.`,
          rng,
          actor.id
        );
      }

      actor.jailFreeCards = 0;
      actor.bankrupt = true;
      actor.inJail = false;
      state.debt = null;
      state.pendingTrade = null;
      state.mustRollAgain = false;

      if (checkWinnerIfSingleSurvivor(state, rng)) {
        return { state, ok: true };
      }

      // Advance turn to next active player
      const nextIndex = findNextActivePlayerIndex(state, state.currentPlayerIndex);
      if (nextIndex <= state.currentPlayerIndex) {
        state.round += 1;
      }
      state.currentPlayerIndex = nextIndex;
      state.turnCount += 1;
      if (checkQuickModeEnd(state, rng)) {
        return { state, ok: true };
      }

      state.phase = 'rolling';
      return { state, ok: true };
    }

    case 'END_TURN': {
      const current = getCurrentPlayer(state);
      if (state.phase !== 'turn_end' || current.id !== actor.id) {
        return { state: prevState, ok: false, error: 'Chưa thể kết thúc lượt lúc này.' };
      }

      current.doublesCount = 0;
      state.mustRollAgain = false;
      state.pendingTrade = null;
      state.activeCard = null;

      const prevIndex = state.currentPlayerIndex;
      const nextIndex = findNextActivePlayerIndex(state, prevIndex);
      if (nextIndex <= prevIndex) {
        state.round += 1;
      }
      state.currentPlayerIndex = nextIndex;
      state.turnCount += 1;

      if (checkQuickModeEnd(state, rng)) {
        return { state, ok: true };
      }

      state.phase = 'rolling';
      addLog(
        state,
        '➡️',
        `Tới lượt của ${state.players[nextIndex].name} (Vòng ${state.round}).`,
        rng,
        state.players[nextIndex].id
      );
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
