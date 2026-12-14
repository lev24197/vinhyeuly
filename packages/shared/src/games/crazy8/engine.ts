import {
  DEFAULT_CRAZY8_SETTINGS,
  type Crazy8Action,
  type Crazy8ActionResult,
  type Crazy8Card,
  type Crazy8Player,
  type Crazy8PlayerInput,
  type Crazy8Rank,
  type Crazy8Rng,
  type Crazy8Settings,
  type Crazy8State,
  type Crazy8Suit,
} from './types.js';

export const CRAZY8_SUITS: readonly Crazy8Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'] as const;

export const CRAZY8_RANKS: readonly Crazy8Rank[] = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
] as const;

const SUIT_LABEL_VI: Record<Crazy8Suit, string> = {
  spades: 'Bích ♠',
  hearts: 'Cơ ♥',
  diamonds: 'Rô ♦',
  clubs: 'Chuồn ♣',
};

const RANK_ORDER: Record<Crazy8Rank, number> = {
  A: 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
};

const SUIT_ORDER: Record<Crazy8Suit, number> = {
  spades: 0,
  clubs: 1,
  diamonds: 2,
  hearts: 3,
};

const defaultCrazy8Rng: Crazy8Rng = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

export function createCrazy8Deck(): Crazy8Card[] {
  const deck: Crazy8Card[] = [];
  for (const suit of CRAZY8_SUITS) {
    for (const rank of CRAZY8_RANKS) {
      deck.push({ id: `${rank}_${suit}`, suit, rank });
    }
  }
  return deck;
}

export function getCrazy8CardPoints(card: Crazy8Card): number {
  if (card.rank === '8') return 50;
  if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 10;
  if (card.rank === 'A') return 1;
  return Number(card.rank);
}

export function getCrazy8HandPoints(hand: readonly Crazy8Card[]): number {
  let total = 0;
  for (const card of hand) {
    total += getCrazy8CardPoints(card);
  }
  return total;
}

export function sortCrazy8Hand(hand: readonly Crazy8Card[]): Crazy8Card[] {
  return [...hand].sort((a, b) => {
    if (a.rank === '8' && b.rank !== '8') return 1;
    if (b.rank === '8' && a.rank !== '8') return -1;
    if (SUIT_ORDER[a.suit] !== SUIT_ORDER[b.suit]) {
      return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    }
    return RANK_ORDER[a.rank] - RANK_ORDER[b.rank];
  });
}

function shuffleCrazy8Cards(cards: readonly Crazy8Card[], rng: Crazy8Rng): Crazy8Card[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function isValidSuit(suit: unknown): suit is Crazy8Suit {
  return suit === 'spades' || suit === 'hearts' || suit === 'diamonds' || suit === 'clubs';
}

function stepPlayerIndex(
  currentIndex: number,
  direction: 1 | -1,
  steps: number,
  playerCount: number
): number {
  if (playerCount <= 0) return 0;
  return (((currentIndex + direction * steps) % playerCount) + playerCount) % playerCount;
}

export function getCrazy8TopDiscard(state: Crazy8State): Crazy8Card | undefined {
  return state.discardPile[state.discardPile.length - 1];
}

export function canPlayCrazy8Card(state: Crazy8State, card: Crazy8Card): boolean {
  if (state.phase !== 'playing') return false;
  if (state.pendingDraw > 0) {
    return state.settings.stackTwos && card.rank === '2';
  }
  if (card.rank === '8') return true;
  const top = getCrazy8TopDiscard(state);
  if (!top) return true;
  return card.suit === state.activeSuit || card.rank === top.rank;
}

export function getCrazy8PlayableCards(state: Crazy8State, playerId: string): Crazy8Card[] {
  if (state.phase !== 'playing') return [];
  const active = state.players[state.currentPlayerIndex];
  if (!active || active.id !== playerId) return [];
  return active.hand.filter((c) => canPlayCrazy8Card(state, c));
}

function normalizeSettings(partial?: Partial<Crazy8Settings>): Crazy8Settings {
  return {
    initialHandSize: Math.max(
      5,
      Math.min(10, Math.floor(partial?.initialHandSize ?? DEFAULT_CRAZY8_SETTINGS.initialHandSize))
    ),
    stackTwos: partial?.stackTwos ?? DEFAULT_CRAZY8_SETTINGS.stackTwos,
    maxTurns: Math.max(
      40,
      Math.min(400, Math.floor(partial?.maxTurns ?? DEFAULT_CRAZY8_SETTINGS.maxTurns))
    ),
  };
}

function drawFromDeckWithReshuffle(
  drawPile: Crazy8Card[],
  discardPile: Crazy8Card[],
  count: number,
  rng: Crazy8Rng
): { drawn: Crazy8Card[]; reshuffled: boolean } {
  const drawn: Crazy8Card[] = [];
  let reshuffled = false;

  for (let i = 0; i < count; i++) {
    if (drawPile.length === 0) {
      if (discardPile.length <= 1) {
        break;
      }
      const top = discardPile[discardPile.length - 1];
      const recycled = discardPile.slice(0, -1);
      const shuffled = shuffleCrazy8Cards(recycled, rng);
      drawPile.push(...shuffled);
      discardPile.length = 0;
      discardPile.push(top);
      reshuffled = true;
    }

    const next = drawPile.pop();
    if (!next) break;
    drawn.push(next);
  }

  return { drawn, reshuffled };
}

function buildRoundState(
  inputs: Crazy8PlayerInput[],
  settings: Crazy8Settings,
  roundNumber: number,
  startingPlayerIndex: number,
  scores: Record<string, number>,
  roundWins: Record<string, number>,
  rng: Crazy8Rng
): Crazy8State {
  const clamped = inputs.slice(0, 4);
  const deck = shuffleCrazy8Cards(createCrazy8Deck(), rng);

  const players: Crazy8Player[] = clamped.map((p) => {
    const hand = sortCrazy8Hand(deck.splice(0, settings.initialHandSize));
    return {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: Boolean(p.isBot),
      hand,
      score: scores[p.id] ?? 0,
    };
  });

  // Prefer a plain non-action starter card; fallback to any non-8; fallback to first card
  let starterIdx = deck.findIndex(
    (c) => c.rank !== '8' && c.rank !== '2' && c.rank !== 'J' && c.rank !== 'Q'
  );
  if (starterIdx === -1) {
    starterIdx = deck.findIndex((c) => c.rank !== '8');
  }
  if (starterIdx === -1) {
    starterIdx = 0;
  }
  const [starterCard] = deck.splice(starterIdx, 1);
  const activeSuit: Crazy8Suit = starterCard ? starterCard.suit : 'hearts';

  const safeStart =
    players.length > 0
      ? ((startingPlayerIndex % players.length) + players.length) % players.length
      : 0;
  const starterPlayer = players[safeStart];

  return {
    phase: 'playing',
    settings,
    players,
    currentPlayerIndex: safeStart,
    direction: 1,
    drawPile: deck,
    discardPile: starterCard ? [starterCard] : [],
    activeSuit,
    pendingDraw: 0,
    consecutiveEmptyDraws: 0,
    roundNumber,
    turnCount: 0,
    lastEvent: starterPlayer
      ? `Ván ${roundNumber} bắt đầu! Lá mở đầu ${starterCard.rank} ${SUIT_LABEL_VI[activeSuit]}. Đến lượt ${starterPlayer.name}.`
      : `Ván ${roundNumber} bắt đầu!`,
    winnerId: null,
    winReason: null,
    roundWins: { ...roundWins },
  };
}

export function createInitialCrazy8State(
  players: Crazy8PlayerInput[],
  settings?: Partial<Crazy8Settings>,
  rng: Crazy8Rng = defaultCrazy8Rng
): Crazy8State {
  const resolved = normalizeSettings(settings);
  const scores: Record<string, number> = {};
  const roundWins: Record<string, number> = {};
  for (const p of players.slice(0, 4)) {
    scores[p.id] = 0;
    roundWins[p.id] = 0;
  }
  return buildRoundState(players, resolved, 1, 0, scores, roundWins, rng);
}

function finalizeCrazy8RoundByLowestHand(
  players: Crazy8Player[],
  roundWins: Record<string, number>,
  prefix: string
): { winnerId: string | null; winReason: string; updatedWins: Record<string, number> } {
  const ranked = [...players].sort((a, b) => {
    if (a.hand.length !== b.hand.length) return a.hand.length - b.hand.length;
    return getCrazy8HandPoints(a.hand) - getCrazy8HandPoints(b.hand);
  });

  const winner = ranked[0] ?? null;
  const updatedWins = { ...roundWins };

  if (winner) {
    let earned = 0;
    for (const p of players) {
      if (p.id !== winner.id) {
        earned += getCrazy8HandPoints(p.hand);
      }
    }
    winner.score += earned;
    updatedWins[winner.id] = (updatedWins[winner.id] ?? 0) + 1;
    return {
      winnerId: winner.id,
      winReason: `${prefix} ${winner.name} thắng với ít bài nhất (+${earned} điểm)!`,
      updatedWins,
    };
  }

  return { winnerId: null, winReason: prefix, updatedWins };
}

export function applyCrazy8Action(
  state: Crazy8State,
  action: Crazy8Action,
  rng: Crazy8Rng = defaultCrazy8Rng
): Crazy8ActionResult {
  if (!action || typeof action !== 'object') {
    return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }

  const actorIdx = state.players.findIndex((p) => p.id === action.playerId);
  if (actorIdx === -1) {
    return { state, ok: false, error: 'Người chơi không tồn tại trong bàn.' };
  }

  switch (action.type) {
    case 'reset_game': {
      const inputs: Crazy8PlayerInput[] = state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      }));
      return { state: createInitialCrazy8State(inputs, state.settings, rng), ok: true };
    }

    case 'next_round': {
      if (state.phase !== 'game_over') {
        return { state, ok: false, error: 'Ván hiện tại chưa kết thúc.' };
      }
      const inputs: Crazy8PlayerInput[] = state.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        color: p.color,
        isBot: p.isBot,
      }));
      const scores: Record<string, number> = {};
      for (const p of state.players) {
        scores[p.id] = p.score;
      }
      const nextRoundNumber = state.roundNumber + 1;
      const nextStarter = nextRoundNumber % Math.max(1, inputs.length);
      return {
        state: buildRoundState(
          inputs,
          state.settings,
          nextRoundNumber,
          nextStarter,
          scores,
          state.roundWins,
          rng
        ),
        ok: true,
      };
    }

    case 'play_card': {
      if (state.phase !== 'playing') {
        return { state, ok: false, error: 'Ván bài đã kết thúc.' };
      }
      if (actorIdx !== state.currentPlayerIndex) {
        return { state, ok: false, error: 'Chưa đến lượt của bạn.' };
      }

      const actor = state.players[actorIdx];
      const cardIdx = actor.hand.findIndex((c) => c.id === action.cardId);
      if (cardIdx === -1) {
        return { state, ok: false, error: 'Bạn không cầm lá bài này.' };
      }

      const card = actor.hand[cardIdx];
      if (!canPlayCrazy8Card(state, card)) {
        return {
          state,
          ok: false,
          error:
            state.pendingDraw > 0
              ? `Đang bị phạt +${state.pendingDraw} lá! Chỉ có thể đánh lá 2 để cộng dồn hoặc rút bài.`
              : 'Lá bài phải trùng chất, trùng số hoặc là lá 8 Điên.',
        };
      }

      let nextActiveSuit: Crazy8Suit = card.suit;
      if (card.rank === '8') {
        if (action.chosenSuit !== undefined && !isValidSuit(action.chosenSuit)) {
          return { state, ok: false, error: 'Chất bài chọn cho lá 8 không hợp lệ.' };
        }
        nextActiveSuit = action.chosenSuit ?? card.suit;
      }

      const players = state.players.map((p, idx) =>
        idx === actorIdx
          ? { ...p, hand: p.hand.filter((_, i) => i !== cardIdx) }
          : { ...p, hand: [...p.hand] }
      );
      const drawPile = [...state.drawPile];
      const discardPile = [...state.discardPile, card];
      let direction: 1 | -1 = state.direction;
      let pendingDraw = state.pendingDraw;
      const nextTurnCount = state.turnCount + 1;

      const updatedActor = players[actorIdx];

      // Immediate win check if hand emptied
      if (updatedActor.hand.length === 0) {
        let earned = 0;
        for (const p of players) {
          if (p.id !== updatedActor.id) {
            earned += getCrazy8HandPoints(p.hand);
          }
        }
        updatedActor.score += earned;
        const updatedWins = {
          ...state.roundWins,
          [updatedActor.id]: (state.roundWins[updatedActor.id] ?? 0) + 1,
        };
        const winReason = `${updatedActor.name} hết bài với lá ${card.rank} ${SUIT_LABEL_VI[card.suit]} và thắng (+${earned} điểm)!`;
        return {
          state: {
            ...state,
            phase: 'game_over',
            players,
            drawPile,
            discardPile,
            activeSuit: nextActiveSuit,
            pendingDraw: 0,
            consecutiveEmptyDraws: 0,
            turnCount: nextTurnCount,
            winnerId: updatedActor.id,
            winReason,
            lastEvent: winReason,
            roundWins: updatedWins,
          },
          ok: true,
        };
      }

      let stepCount = 1;
      let effectText = '';

      if (card.rank === '8') {
        effectText = ` — đổi chất thành ${SUIT_LABEL_VI[nextActiveSuit]}!`;
      } else if (card.rank === '2') {
        pendingDraw += 2;
        effectText = ` — cộng phạt rút +${pendingDraw} lá cho người kế tiếp!`;
      } else if (card.rank === 'J') {
        stepCount = 2;
        const skippedIdx = stepPlayerIndex(actorIdx, direction, 1, players.length);
        effectText = ` — bỏ lượt ${players[skippedIdx]?.name ?? 'đối thủ'}!`;
      } else if (card.rank === 'Q') {
        direction = direction === 1 ? -1 : 1;
        if (players.length === 2) {
          stepCount = 2;
          effectText = ' — Đảo chiều (2 người: được đi tiếp)!';
        } else {
          stepCount = 1;
          effectText = ' — Đảo chiều vòng chơi!';
        }
      }

      const nextPlayerIndex = stepPlayerIndex(actorIdx, direction, stepCount, players.length);

      if (nextTurnCount >= state.settings.maxTurns) {
        const fin = finalizeCrazy8RoundByLowestHand(
          players,
          state.roundWins,
          'Đạt giới hạn lượt chơi!'
        );
        return {
          state: {
            ...state,
            phase: 'game_over',
            players,
            direction,
            drawPile,
            discardPile,
            activeSuit: nextActiveSuit,
            pendingDraw: 0,
            consecutiveEmptyDraws: 0,
            turnCount: nextTurnCount,
            winnerId: fin.winnerId,
            winReason: fin.winReason,
            lastEvent: fin.winReason,
            roundWins: fin.updatedWins,
          },
          ok: true,
        };
      }

      const lastEvent = `${updatedActor.name} đánh ${card.rank} ${SUIT_LABEL_VI[card.suit]}${effectText}`;

      return {
        state: {
          ...state,
          players,
          currentPlayerIndex: nextPlayerIndex,
          direction,
          drawPile,
          discardPile,
          activeSuit: nextActiveSuit,
          pendingDraw,
          consecutiveEmptyDraws: 0,
          turnCount: nextTurnCount,
          lastEvent,
        },
        ok: true,
      };
    }

    case 'draw_card': {
      if (state.phase !== 'playing') {
        return { state, ok: false, error: 'Ván bài đã kết thúc.' };
      }
      if (actorIdx !== state.currentPlayerIndex) {
        return { state, ok: false, error: 'Chưa đến lượt của bạn.' };
      }

      const players = state.players.map((p) => ({ ...p, hand: [...p.hand] }));
      const drawPile = [...state.drawPile];
      const discardPile = [...state.discardPile];
      const drawCount = state.pendingDraw > 0 ? state.pendingDraw : 1;

      const { drawn, reshuffled } = drawFromDeckWithReshuffle(
        drawPile,
        discardPile,
        drawCount,
        rng
      );

      const updatedActor = players[actorIdx];
      updatedActor.hand = sortCrazy8Hand([...updatedActor.hand, ...drawn]);

      const nextTurnCount = state.turnCount + 1;
      const nextPlayerIndex = stepPlayerIndex(actorIdx, state.direction, 1, players.length);
      const consecutiveEmptyDraws = drawn.length === 0 ? state.consecutiveEmptyDraws + 1 : 0;

      // Deadlock prevention: if deck & discard are totally exhausted and nobody could draw or play
      if (
        consecutiveEmptyDraws >= players.length ||
        nextTurnCount >= state.settings.maxTurns
      ) {
        const fin = finalizeCrazy8RoundByLowestHand(
          players,
          state.roundWins,
          consecutiveEmptyDraws >= players.length
            ? 'Hết bài trên bàn và không còn nước đi!'
            : 'Đạt giới hạn lượt chơi!'
        );
        return {
          state: {
            ...state,
            phase: 'game_over',
            players,
            drawPile,
            discardPile,
            pendingDraw: 0,
            consecutiveEmptyDraws,
            turnCount: nextTurnCount,
            winnerId: fin.winnerId,
            winReason: fin.winReason,
            lastEvent: fin.winReason,
            roundWins: fin.updatedWins,
          },
          ok: true,
        };
      }

      const reshuffleNote = reshuffled ? ' (đã xào lại bài bỏ)' : '';
      const lastEvent =
        state.pendingDraw > 0
          ? `${updatedActor.name} nhận phạt rút ${drawn.length} lá${reshuffleNote}.`
          : drawn.length > 0
            ? `${updatedActor.name} rút ${drawn.length} lá${reshuffleNote} và qua lượt.`
            : `${updatedActor.name} không còn bài để rút và qua lượt.`;

      return {
        state: {
          ...state,
          players,
          currentPlayerIndex: nextPlayerIndex,
          drawPile,
          discardPile,
          pendingDraw: 0,
          consecutiveEmptyDraws,
          turnCount: nextTurnCount,
          lastEvent,
        },
        ok: true,
      };
    }

    default:
      return { state, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
