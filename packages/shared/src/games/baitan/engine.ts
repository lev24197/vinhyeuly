import type { GameLogEntry } from '../monopoly/types.js';
import {
  BAITAN_SUIT_SYMBOLS,
  canAttackBaiTanWithCard,
  canDefendBaiTanCard,
  formatBaiTanCardLabel,
  getBaiTanCardSuit,
  sortBaiTanHand,
} from './rules.js';
import {
  DEFAULT_BAITAN_SETTINGS,
  type BaiTanAction,
  type BaiTanActionResult,
  type BaiTanPlayer,
  type BaiTanPlayerInput,
  type BaiTanRngProvider,
  type BaiTanSettings,
  type BaiTanState,
} from './types.js';

const defaultBaiTanRng: BaiTanRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let baiTanLogCounter = 1;

function addLog(
  state: BaiTanState,
  emoji: string,
  message: string,
  rng: BaiTanRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `bt_log_${rng.now()}_${baiTanLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function shuffleDeck(rng: BaiTanRngProvider): number[] {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cloneState(state: BaiTanState): BaiTanState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p, hand: [...p.hand] })),
    deck: [...state.deck],
    discardPile: [...state.discardPile],
    tablePairs: state.tablePairs.map((pair) => ({ ...pair })),
    scores: { ...state.scores },
    logs: [...state.logs],
  };
}

function refillHand(
  player: BaiTanPlayer,
  deck: number[],
  targetSize: number,
  trumpSuit: number
): void {
  while (player.hand.length < targetSize && deck.length > 0) {
    const card = deck.pop();
    if (card !== undefined) {
      player.hand.push(card);
    }
  }
  player.hand = sortBaiTanHand(player.hand, trumpSuit);
}

export function getBaiTanPlayer(
  state: BaiTanState,
  playerId: string
): BaiTanPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getBaiTanActiveActor(state: BaiTanState): BaiTanPlayer {
  const idx =
    state.phase === 'defending' ? state.defenderIndex : state.attackerIndex;
  return state.players[idx] ?? state.players[0];
}

function declareWinner(
  state: BaiTanState,
  winner: BaiTanPlayer,
  rng: BaiTanRngProvider
): void {
  state.phase = 'round_over';
  state.winnerId = winner.id;
  state.previousWinnerId = winner.id;
  state.scores[winner.id] = (state.scores[winner.id] ?? 0) + 1;
  state.lastBanner = '🏆 HẾT BÀI — CHIẾN THẮNG!';
  state.winReason = `${winner.name} đánh hết bài và thắng Vòng ${state.round}!`;
  addLog(state, '🏆', state.winReason, rng, winner.id);
}

function concludeDefendedBout(state: BaiTanState, rng: BaiTanRngProvider): void {
  const attacker = state.players[state.attackerIndex];
  const defender = state.players[state.defenderIndex];

  // Move all table cards into discard pile (conserving all 52 cards!)
  for (const pair of state.tablePairs) {
    state.discardPile.push(pair.attackCard);
    if (pair.defenseCard !== null) {
      state.discardPile.push(pair.defenseCard);
    }
  }
  state.tablePairs = [];

  // Refill hands back to 8 starting with attacker, then defender, then remaining clockwise
  refillHand(attacker, state.deck, state.settings.handSize, state.trumpSuit);
  refillHand(defender, state.deck, state.settings.handSize, state.trumpSuit);
  for (let i = 0; i < state.players.length; i++) {
    if (i !== state.attackerIndex && i !== state.defenderIndex) {
      refillHand(state.players[i], state.deck, state.settings.handSize, state.trumpSuit);
    }
  }

  // Check empty-deck victory after refill
  if (state.deck.length === 0) {
    if (attacker.hand.length === 0) {
      declareWinner(state, attacker, rng);
      return;
    }
    if (defender.hand.length === 0) {
      declareWinner(state, defender, rng);
      return;
    }
  }

  // Defender becomes the next Attacker!
  const nextAttackerIdx = state.defenderIndex;
  const nextDefenderIdx = (nextAttackerIdx + 1) % state.players.length;
  state.attackerIndex = nextAttackerIdx;
  state.defenderIndex = nextDefenderIdx;
  state.phase = 'attacking';
  state.lastBanner = '🛡️ THỦ THÀNH CÔNG!';
  addLog(
    state,
    '🛡️',
    `${defender.name} đỡ sạch đợt tấn — đổi lượt, ${defender.name} tấn ${state.players[nextDefenderIdx].name}!`,
    rng,
    defender.id
  );
}

function dealFreshRound(
  basePlayers: Array<{
    id: string;
    name: string;
    avatarId: string;
    color: string;
    isBot: boolean;
  }>,
  settings: BaiTanSettings,
  round: number,
  previousWinnerId: string | null,
  existingScores: Record<string, number>,
  existingLogs: GameLogEntry[],
  rng: BaiTanRngProvider
): BaiTanState {
  const deck = shuffleDeck(rng);
  const scores: Record<string, number> = { ...existingScores };

  const rawHands: number[][] = basePlayers.map(() => []);
  for (let c = 0; c < settings.handSize; c++) {
    for (let p = 0; p < basePlayers.length; p++) {
      const card = deck.pop();
      if (card !== undefined) rawHands[p].push(card);
    }
  }

  // Bottom card of remaining deck (`deck[0]`) is flipped face-up as Trump card (drawn very last!)
  const trumpCardId = deck[0] ?? 0;
  const trumpSuit = getBaiTanCardSuit(trumpCardId);

  const players: BaiTanPlayer[] = basePlayers.map((p, idx) => {
    if (scores[p.id] === undefined) scores[p.id] = 0;
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
      hand: sortBaiTanHand(rawHands[idx], trumpSuit),
    };
  });

  // Round 1: player holding lowest trump card leads (fallback 0); Round > 1: previous winner leads!
  let attackerIndex = 0;
  if (round > 1 && previousWinnerId) {
    const prevIdx = players.findIndex((p) => p.id === previousWinnerId);
    attackerIndex = prevIdx >= 0 ? prevIdx : 0;
  } else {
    let lowestTrump = 52;
    for (let i = 0; i < players.length; i++) {
      for (const cid of players[i].hand) {
        if (getBaiTanCardSuit(cid) === trumpSuit && cid < lowestTrump) {
          lowestTrump = cid;
          attackerIndex = i;
        }
      }
    }
  }

  const defenderIndex = (attackerIndex + 1) % players.length;

  const state: BaiTanState = {
    phase: 'attacking',
    settings: { ...settings },
    players,
    deck,
    trumpCardId,
    trumpSuit,
    discardPile: [],
    tablePairs: [],
    attackerIndex,
    defenderIndex,
    round,
    turnCount: 1,
    lastBanner: null,
    winnerId: null,
    previousWinnerId,
    winReason: null,
    scores,
    logs: [...existingLogs],
  };

  addLog(
    state,
    '⚔️',
    `Vòng ${round} Bài Tấn! Chất Chưởng: ${BAITAN_SUIT_SYMBOLS[trumpSuit]} (${formatBaiTanCardLabel(trumpCardId)}). ${players[attackerIndex].name} tấn ${players[defenderIndex].name}!`,
    rng,
    players[attackerIndex].id
  );
  return state;
}

export function createInitialBaiTanState(
  playerInputs: BaiTanPlayerInput[],
  partialSettings?: Partial<BaiTanSettings>,
  rng: BaiTanRngProvider = defaultBaiTanRng
): BaiTanState {
  if (playerInputs.length < 2 || playerInputs.length > 4) {
    throw new Error('Bài Tấn hỗ trợ từ 2 đến 4 người chơi.');
  }

  const settings: BaiTanSettings = {
    ...DEFAULT_BAITAN_SETTINGS,
    ...partialSettings,
  };

  const basePlayers = playerInputs.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
  }));

  const scores: Record<string, number> = {};
  for (const p of basePlayers) scores[p.id] = 0;

  return dealFreshRound(basePlayers, settings, 1, null, scores, [], rng);
}

export function applyBaiTanAction(
  prevState: BaiTanState,
  action: BaiTanAction,
  rng: BaiTanRngProvider = defaultBaiTanRng
): BaiTanActionResult {
  if (action.type === 'REMATCH') {
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }
    const basePlayers = prevState.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
    }));
    const resetScores: Record<string, number> = {};
    for (const p of basePlayers) resetScores[p.id] = 0;

    return {
      state: dealFreshRound(basePlayers, prevState.settings, 1, null, resetScores, [], rng),
      ok: true,
    };
  }

  if (action.type === 'NEXT_ROUND') {
    if (prevState.phase !== 'round_over') {
      return { state: prevState, ok: false, error: 'Vòng chơi hiện tại chưa kết thúc.' };
    }
    const requester = prevState.players.find((p) => p.id === action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }

    const basePlayers = prevState.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
    }));

    return {
      state: dealFreshRound(
        basePlayers,
        prevState.settings,
        prevState.round + 1,
        prevState.winnerId ?? prevState.previousWinnerId,
        prevState.scores,
        prevState.logs,
        rng
      ),
      ok: true,
    };
  }

  if (prevState.phase === 'round_over') {
    return {
      state: prevState,
      ok: false,
      error: 'Vòng chơi đã kết thúc — hãy bấm Ván Tiếp Theo!',
    };
  }

  // ATTACKING PHASE
  if (action.type === 'ATTACK_CARD') {
    if (prevState.phase !== 'attacking') {
      return { state: prevState, ok: false, error: 'Đang chờ người thủ đỡ bài.' };
    }
    const attacker = prevState.players[prevState.attackerIndex];
    const defender = prevState.players[prevState.defenderIndex];
    if (!attacker || attacker.id !== action.playerId) {
      return { state: prevState, ok: false, error: 'Chưa tới lượt tấn của bạn.' };
    }
    if (!attacker.hand.includes(action.cardId)) {
      return { state: prevState, ok: false, error: 'Bạn không có lá bài này trên tay.' };
    }
    if (
      !canAttackBaiTanWithCard(
        action.cardId,
        prevState.tablePairs,
        defender.hand.length,
        prevState.settings.maxAttacksPerBout
      )
    ) {
      return {
        state: prevState,
        ok: false,
        error:
          prevState.tablePairs.length >= prevState.settings.maxAttacksPerBout
            ? 'Đã đạt tối đa 6 lá tấn trong một đợt!'
            : 'Lá tấn thêm phải cùng số với một lá đã có trên bàn!',
      };
    }

    const state = cloneState(prevState);
    const att = state.players[state.attackerIndex];
    att.hand = att.hand.filter((cid) => cid !== action.cardId);
    state.tablePairs.push({ attackCard: action.cardId, defenseCard: null });
    state.turnCount += 1;

    addLog(
      state,
      '⚔️',
      `${att.name} tấn ${formatBaiTanCardLabel(action.cardId)}.`,
      rng,
      att.id
    );

    // Immediate win if deck is empty and attacker just emptied hand!
    if (state.deck.length === 0 && att.hand.length === 0) {
      declareWinner(state, att, rng);
      return { state, ok: true };
    }

    state.phase = 'defending';
    state.lastBanner = state.tablePairs.length > 1 ? '⚔️ TẤN THÊM!' : null;
    return { state, ok: true };
  }

  if (action.type === 'END_BOUT') {
    if (prevState.phase !== 'attacking') {
      return { state: prevState, ok: false, error: 'Không thể thôi tấn khi đối thủ chưa đỡ.' };
    }
    const attacker = prevState.players[prevState.attackerIndex];
    if (!attacker || attacker.id !== action.playerId) {
      return { state: prevState, ok: false, error: 'Chỉ người tấn mới có thể thôi tấn.' };
    }
    if (prevState.tablePairs.length === 0) {
      return { state: prevState, ok: false, error: 'Bạn phải tấn ít nhất 1 lá bài trước!' };
    }
    if (prevState.tablePairs.some((p) => p.defenseCard === null)) {
      return { state: prevState, ok: false, error: 'Vẫn còn lá tấn chưa được đỡ.' };
    }

    const state = cloneState(prevState);
    state.turnCount += 1;
    concludeDefendedBout(state, rng);
    return { state, ok: true };
  }

  // DEFENDING PHASE
  if (action.type === 'DEFEND_CARD') {
    if (prevState.phase !== 'defending') {
      return { state: prevState, ok: false, error: 'Hiện không ở lượt đỡ bài.' };
    }
    const defender = prevState.players[prevState.defenderIndex];
    if (!defender || defender.id !== action.playerId) {
      return { state: prevState, ok: false, error: 'Chưa tới lượt đỡ của bạn.' };
    }
    if (!defender.hand.includes(action.cardId)) {
      return { state: prevState, ok: false, error: 'Bạn không sở hữu lá bài này.' };
    }

    const openPair = prevState.tablePairs[prevState.tablePairs.length - 1];
    if (!openPair || openPair.defenseCard !== null) {
      return { state: prevState, ok: false, error: 'Không có lá tấn mở nào để đỡ.' };
    }

    if (!canDefendBaiTanCard(action.cardId, openPair.attackCard, prevState.trumpSuit)) {
      return {
        state: prevState,
        ok: false,
        error: `Cần lá cùng chất lớn hơn ${formatBaiTanCardLabel(openPair.attackCard)} hoặc Chất Chưởng ${BAITAN_SUIT_SYMBOLS[prevState.trumpSuit]}!`,
      };
    }

    const state = cloneState(prevState);
    const def = state.players[state.defenderIndex];
    const att = state.players[state.attackerIndex];
    def.hand = def.hand.filter((cid) => cid !== action.cardId);
    state.tablePairs[state.tablePairs.length - 1].defenseCard = action.cardId;
    state.turnCount += 1;

    const usedTrump =
      getBaiTanCardSuit(action.cardId) === state.trumpSuit &&
      getBaiTanCardSuit(openPair.attackCard) !== state.trumpSuit;

    addLog(
      state,
      '🛡️',
      `${def.name} đỡ ${formatBaiTanCardLabel(openPair.attackCard)} bằng ${formatBaiTanCardLabel(action.cardId)}${usedTrump ? ' (Chưởng!)' : ''}.`,
      rng,
      def.id
    );

    // Immediate win if deck is empty and defender just emptied hand!
    if (state.deck.length === 0 && def.hand.length === 0) {
      declareWinner(state, def, rng);
      return { state, ok: true };
    }

    // If max attacks reached or either player has 0 cards (with deck still non-empty), auto-conclude defended bout!
    if (
      state.tablePairs.length >= state.settings.maxAttacksPerBout ||
      att.hand.length === 0 ||
      def.hand.length === 0
    ) {
      concludeDefendedBout(state, rng);
      return { state, ok: true };
    }

    state.phase = 'attacking';
    state.lastBanner = usedTrump ? '⚡ ĐỠ CHƯỞNG!' : null;
    return { state, ok: true };
  }

  if (action.type === 'TAKE_CARDS') {
    if (prevState.phase !== 'defending') {
      return { state: prevState, ok: false, error: 'Chỉ được ôm bài khi đang ở lượt đỡ.' };
    }
    const defender = prevState.players[prevState.defenderIndex];
    if (!defender || defender.id !== action.playerId) {
      return { state: prevState, ok: false, error: 'Chưa tới lượt đỡ của bạn.' };
    }
    if (prevState.tablePairs.length === 0) {
      return { state: prevState, ok: false, error: 'Không có bài trên bàn để ôm.' };
    }

    const state = cloneState(prevState);
    const att = state.players[state.attackerIndex];
    const def = state.players[state.defenderIndex];

    let pickedCount = 0;
    for (const pair of state.tablePairs) {
      def.hand.push(pair.attackCard);
      pickedCount++;
      if (pair.defenseCard !== null) {
        def.hand.push(pair.defenseCard);
        pickedCount++;
      }
    }
    def.hand = sortBaiTanHand(def.hand, state.trumpSuit);
    state.tablePairs = [];
    state.turnCount += 1;

    // Attacker refills back to 8 cards from deck!
    refillHand(att, state.deck, state.settings.handSize, state.trumpSuit);

    addLog(
      state,
      '😅',
      `${def.name} không đỡ nổi — ôm ${pickedCount} lá! ${att.name} giữ quyền tấn!`,
      rng,
      def.id
    );

    if (state.deck.length === 0 && att.hand.length === 0) {
      declareWinner(state, att, rng);
      return { state, ok: true };
    }

    // Attacker keeps attacking the next player (or attacks again in 2p!)
    const n = state.players.length;
    let nextDefIdx = (state.defenderIndex + 1) % n;
    if (nextDefIdx === state.attackerIndex) {
      nextDefIdx = (nextDefIdx + 1) % n;
    }
    state.defenderIndex = nextDefIdx;
    state.phase = 'attacking';
    state.lastBanner = '😅 ÔM BÀI!';
    return { state, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không được hỗ trợ.' };
}
