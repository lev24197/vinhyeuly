import type { GameLogEntry } from '../monopoly/types.js';
import {
  CARDWAR_RANK_LABELS,
  CARDWAR_SUIT_SYMBOLS,
  DEFAULT_CARDWAR_SETTINGS,
  type CardWarAction,
  type CardWarActionResult,
  type CardWarPlayer,
  type CardWarPlayerInput,
  type CardWarRngProvider,
  type CardWarSettings,
  type CardWarState,
} from './types.js';

const defaultCardWarRng: CardWarRngProvider = {
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let cardWarLogCounter = 1;

function addLog(
  state: CardWarState,
  emoji: string,
  message: string,
  rng: CardWarRngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `cw_log_${rng.now()}_${cardWarLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
  state.lastEvent = message;
}

export function getCardWarRank(cardId: number): number {
  return Math.floor(cardId / 4);
}

export function getCardWarSuit(cardId: number): number {
  return cardId % 4;
}

export function formatCardWarLabel(cardId: number): string {
  const rank = CARDWAR_RANK_LABELS[getCardWarRank(cardId)] ?? '?';
  const suit = CARDWAR_SUIT_SYMBOLS[getCardWarSuit(cardId)] ?? '?';
  return `${rank}${suit}`;
}

export function getCardWarTotalCards(player: Pick<CardWarPlayer, 'hand' | 'drawPile' | 'wonPile'>): number {
  return player.hand.length + player.drawPile.length + player.wonPile.length;
}

function shuffleCards(cards: number[], rng: CardWarRngProvider): number[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function sortHandAsc(hand: number[]): number[] {
  return [...hand].sort((a, b) => {
    const rd = getCardWarRank(a) - getCardWarRank(b);
    return rd !== 0 ? rd : getCardWarSuit(a) - getCardWarSuit(b);
  });
}

function ensureDrawPile(player: CardWarPlayer, rng: CardWarRngProvider): void {
  if (player.drawPile.length === 0 && player.wonPile.length > 0) {
    player.drawPile = shuffleCards(player.wonPile, rng);
    player.wonPile = [];
  }
}

function refillHand(player: CardWarPlayer, handSize: number, rng: CardWarRngProvider): void {
  while (player.hand.length < handSize) {
    ensureDrawPile(player, rng);
    if (player.drawPile.length === 0) break;
    const nextCard = player.drawPile.shift();
    if (nextCard !== undefined) {
      player.hand.push(nextCard);
    }
  }
  player.hand = sortHandAsc(player.hand);
  player.eliminated = getCardWarTotalCards(player) === 0;
}

function buildMatchState(
  basePlayers: Array<Pick<CardWarPlayer, 'id' | 'name' | 'avatarId' | 'color' | 'isBot'>>,
  settings: CardWarSettings,
  roundNumber: number,
  scores: Record<string, number>,
  rng: CardWarRngProvider
): CardWarState {
  const deck = shuffleCards(
    Array.from({ length: 52 }, (_, i) => i),
    rng
  );
  const count = basePlayers.length;
  const perPlayer = Math.floor(deck.length / count);

  const players: CardWarPlayer[] = basePlayers.map((p, idx) => {
    const slice = deck.slice(idx * perPlayer, (idx + 1) * perPlayer);
    const player: CardWarPlayer = {
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: Boolean(p.isBot),
      hand: [],
      drawPile: slice,
      wonPile: [],
      roundWins: 0,
      cardsCaptured: 0,
      eliminated: false,
    };
    refillHand(player, settings.handSize, rng);
    return player;
  });

  const activeContenderIds = players.filter((p) => p.hand.length > 0).map((p) => p.id);
  const selectedCards: Record<string, number | null> = {};
  for (const id of activeContenderIds) {
    selectedCards[id] = null;
  }

  const state: CardWarState = {
    phase: 'picking',
    settings: { ...settings },
    players,
    roundNumber,
    battleNumber: 1,
    warDepth: 0,
    activeContenderIds,
    selectedCards,
    revealedCards: {},
    burnedCards: {},
    battlePot: [],
    lastBattleWinnerId: null,
    lastBattlePotSize: 0,
    lastWarTriggered: false,
    winnerId: null,
    isDraw: false,
    lastEvent: '',
    scores: { ...scores },
    logs: [],
  };

  addLog(
    state,
    '⚔️',
    `Trận ${roundNumber} Chiến Trận Bài 3 Làn bắt đầu! Mỗi người giữ ${settings.handSize} lá và chọn 1 lá xuất trận.`,
    rng
  );
  return state;
}

export function createInitialCardWarState(
  playerInputs: CardWarPlayerInput[],
  settings?: Partial<CardWarSettings>,
  rng: CardWarRngProvider = defaultCardWarRng
): CardWarState {
  const mergedSettings: CardWarSettings = {
    ...DEFAULT_CARDWAR_SETTINGS,
    ...settings,
  };
  mergedSettings.handSize = Math.max(1, Math.min(5, Math.floor(mergedSettings.handSize)));
  mergedSettings.targetWins = Math.max(1, Math.floor(mergedSettings.targetWins));
  mergedSettings.maxRounds = Math.max(1, Math.floor(mergedSettings.maxRounds));
  mergedSettings.warBurnCount = Math.max(1, Math.min(3, Math.floor(mergedSettings.warBurnCount)));

  let normalized: CardWarPlayerInput[];
  if (playerInputs.length >= 2) {
    normalized = playerInputs.slice(0, 4);
  } else {
    normalized = [
      playerInputs[0] ?? {
        id: 'p1',
        name: 'Người chơi 1',
        avatarId: 'cat',
        color: '#ef4444',
        isBot: false,
      },
      {
        id: 'bot_cardwar',
        name: 'Bot Chiến Binh',
        avatarId: 'robot',
        color: '#3b82f6',
        isBot: true,
      },
    ];
  }

  const scores: Record<string, number> = {};
  for (const p of normalized) {
    scores[p.id] = 0;
  }

  return buildMatchState(
    normalized.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: Boolean(p.isBot),
    })),
    mergedSettings,
    1,
    scores,
    rng
  );
}

function cloneState(prev: CardWarState): CardWarState {
  const burnedCopy: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(prev.burnedCards)) {
    burnedCopy[k] = [...v];
  }
  return {
    ...prev,
    settings: { ...prev.settings },
    players: prev.players.map((p) => ({
      ...p,
      hand: [...p.hand],
      drawPile: [...p.drawPile],
      wonPile: [...p.wonPile],
    })),
    activeContenderIds: [...prev.activeContenderIds],
    selectedCards: { ...prev.selectedCards },
    revealedCards: { ...prev.revealedCards },
    burnedCards: burnedCopy,
    battlePot: [...prev.battlePot],
    scores: { ...prev.scores },
    logs: [...prev.logs],
  };
}

function determineMatchWinner(players: CardWarPlayer[]): { winnerId: string | null; isDraw: boolean } {
  const alive = players.filter((p) => !p.eliminated);
  if (alive.length === 1) {
    return { winnerId: alive[0].id, isDraw: false };
  }

  const ranked = [...players].sort((a, b) => {
    if (b.roundWins !== a.roundWins) return b.roundWins - a.roundWins;
    const totalDiff = getCardWarTotalCards(b) - getCardWarTotalCards(a);
    if (totalDiff !== 0) return totalDiff;
    return b.cardsCaptured - a.cardsCaptured;
  });

  if (
    ranked.length >= 2 &&
    ranked[0].roundWins === ranked[1].roundWins &&
    getCardWarTotalCards(ranked[0]) === getCardWarTotalCards(ranked[1]) &&
    ranked[0].cardsCaptured === ranked[1].cardsCaptured
  ) {
    return { winnerId: null, isDraw: true };
  }

  return { winnerId: ranked[0]?.id ?? null, isDraw: false };
}

function finalizeBattle(
  state: CardWarState,
  battleWinnerId: string | null,
  rng: CardWarRngProvider
): void {
  const potSize = state.battlePot.length;
  state.lastBattleWinnerId = battleWinnerId;
  state.lastBattlePotSize = potSize;
  state.lastWarTriggered = state.warDepth > 0;

  if (battleWinnerId) {
    const winner = state.players.find((p) => p.id === battleWinnerId);
    if (winner) {
      winner.wonPile.push(...state.battlePot);
      winner.roundWins += 1;
      winner.cardsCaptured += potSize;
      const warNote = state.warDepth > 0 ? ' sau trận CHIẾN TRANH kịch tính' : '';
      addLog(
        state,
        state.warDepth > 0 ? '🔥' : '🏆',
        `${winner.name} thắng hiệp ${state.battleNumber}${warNote}, thu toàn bộ ${potSize} lá!`,
        rng,
        winner.id
      );
    }
  } else {
    addLog(
      state,
      '🤝',
      `Hiệp ${state.battleNumber} kết thúc hòa do hết bài khi Chiến Tranh!`,
      rng
    );
  }

  state.battlePot = [];

  for (const player of state.players) {
    refillHand(player, state.settings.handSize, rng);
  }

  const alivePlayers = state.players.filter((p) => !p.eliminated && p.hand.length > 0);
  const reachedTarget = state.players.some((p) => p.roundWins >= state.settings.targetWins);
  const reachedRoundLimit = state.battleNumber >= state.settings.maxRounds;

  if (alivePlayers.length <= 1 || reachedTarget || reachedRoundLimit) {
    const { winnerId, isDraw } = determineMatchWinner(state.players);
    state.phase = 'game_over';
    state.winnerId = winnerId;
    state.isDraw = isDraw;
    state.activeContenderIds = [];
    if (winnerId && !isDraw) {
      state.scores[winnerId] = (state.scores[winnerId] ?? 0) + 1;
      const champ = state.players.find((p) => p.id === winnerId);
      addLog(
        state,
        '👑',
        `${champ?.name ?? winnerId} giành chiến thắng chung cuộc Chiến Trận Bài!`,
        rng,
        winnerId
      );
    } else {
      addLog(state, '🤝', 'Trận Chiến Trận Bài kết thúc bất phân thắng bại!', rng);
    }
    return;
  }

  state.phase = 'round_reveal';
}

function burnCardsForWar(
  player: CardWarPlayer,
  burnCount: number,
  rng: CardWarRngProvider
): number[] {
  const burned: number[] = [];
  for (let i = 0; i < burnCount; i++) {
    // Always preserve at least 1 total card if possible so player can fight the war
    if (getCardWarTotalCards(player) <= 1) break;
    ensureDrawPile(player, rng);
    if (player.drawPile.length > 0) {
      const card = player.drawPile.shift();
      if (card !== undefined) burned.push(card);
    } else if (player.hand.length > 1) {
      // Burn lowest card from hand while keeping at least 1 card to fight
      const card = player.hand.shift();
      if (card !== undefined) burned.push(card);
    } else {
      break;
    }
  }
  refillHand(player, Math.max(1, player.hand.length), rng);
  return burned;
}

export function applyCardWarAction(
  prevState: CardWarState,
  action: CardWarAction,
  rng: CardWarRngProvider = defaultCardWarRng
): CardWarActionResult {
  switch (action.type) {
    case 'reset_game': {
      const zeroScores: Record<string, number> = {};
      for (const p of prevState.players) {
        zeroScores[p.id] = 0;
      }
      const next = buildMatchState(prevState.players, prevState.settings, 1, zeroScores, rng);
      return { state: next, ok: true };
    }

    case 'next_round': {
      const next = buildMatchState(
        prevState.players,
        prevState.settings,
        prevState.roundNumber + 1,
        prevState.scores,
        rng
      );
      return { state: next, ok: true };
    }

    case 'advance_round': {
      if (prevState.phase !== 'round_reveal') {
        return { state: prevState, ok: false, error: 'Chưa ở giai đoạn chuyển hiệp.' };
      }
      const actor = prevState.players.find((p) => p.id === action.playerId);
      if (!actor) {
        return { state: prevState, ok: false, error: 'Người chơi không tồn tại.' };
      }

      const state = cloneState(prevState);
      state.battleNumber += 1;
      state.warDepth = 0;
      state.battlePot = [];
      state.burnedCards = {};
      state.revealedCards = {};
      state.activeContenderIds = state.players
        .filter((p) => !p.eliminated && p.hand.length > 0)
        .map((p) => p.id);

      const nextSelected: Record<string, number | null> = {};
      for (const id of state.activeContenderIds) {
        nextSelected[id] = null;
      }
      state.selectedCards = nextSelected;
      state.phase = 'picking';

      addLog(
        state,
        '⚔️',
        `Hiệp ${state.battleNumber}/${state.settings.maxRounds}: Chọn 1 lá bài để xung trận!`,
        rng,
        actor.id
      );
      return { state, ok: true };
    }

    case 'play_card': {
      if (prevState.phase !== 'picking' && prevState.phase !== 'war') {
        return { state: prevState, ok: false, error: 'Không phải lúc chọn bài xuất trận.' };
      }

      if (!prevState.activeContenderIds.includes(action.playerId)) {
        return { state: prevState, ok: false, error: 'Bạn không tham gia lượt xuất bài này.' };
      }

      if (prevState.selectedCards[action.playerId] !== null) {
        return { state: prevState, ok: false, error: 'Bạn đã chọn bài cho hiệp này rồi.' };
      }

      const prevPlayer = prevState.players.find((p) => p.id === action.playerId);
      if (!prevPlayer || !prevPlayer.hand.includes(action.cardId)) {
        return { state: prevState, ok: false, error: 'Lá bài không nằm trong tay bạn.' };
      }

      const state = cloneState(prevState);
      const player = state.players.find((p) => p.id === action.playerId)!;
      const idx = player.hand.indexOf(action.cardId);
      player.hand.splice(idx, 1);

      state.selectedCards[action.playerId] = action.cardId;
      state.battlePot.push(action.cardId);

      // Check if all active contenders have chosen their card
      const allPicked = state.activeContenderIds.every((id) => state.selectedCards[id] !== null);
      if (!allPicked) {
        return { state, ok: true };
      }

      // Reveal all chosen cards simultaneously
      const revealed: Record<string, number> = {};
      let maxRank = -1;
      for (const id of state.activeContenderIds) {
        const card = state.selectedCards[id]!;
        revealed[id] = card;
        const rank = getCardWarRank(card);
        if (rank > maxRank) {
          maxRank = rank;
        }
      }
      state.revealedCards = revealed;

      const topIds = state.activeContenderIds.filter(
        (id) => getCardWarRank(revealed[id]) === maxRank
      );

      if (topIds.length === 1) {
        finalizeBattle(state, topIds[0], rng);
        return { state, ok: true };
      }

      // TIE -> Trigger CHIẾN TRANH (WAR)!
      state.warDepth += 1;
      const tieNames = topIds
        .map((id) => {
          const p = state.players.find((pl) => pl.id === id);
          return `${p?.name ?? id} (${formatCardWarLabel(revealed[id])})`;
        })
        .join(' vs ');

      for (const id of topIds) {
        const tiedPlayer = state.players.find((p) => p.id === id)!;
        // Refill up to handSize before burning if drawPile has cards, or burn directly from drawPile
        const burned = burnCardsForWar(tiedPlayer, state.settings.warBurnCount, rng);
        // Ensure they have up to handSize cards ready if drawPile/wonPile still has cards
        refillHand(tiedPlayer, state.settings.handSize, rng);
        state.burnedCards[id] = [...(state.burnedCards[id] ?? []), ...burned];
        state.battlePot.push(...burned);
      }

      const warCapableIds = topIds.filter((id) => {
        const p = state.players.find((pl) => pl.id === id)!;
        return p.hand.length > 0;
      });

      if (warCapableIds.length === 0) {
        // Nobody has cards left to resolve war: return pot cards evenly to tied players
        for (let i = 0; i < state.battlePot.length; i++) {
          const recipient = state.players.find((p) => p.id === topIds[i % topIds.length])!;
          recipient.wonPile.push(state.battlePot[i]);
        }
        finalizeBattle(state, null, rng);
        return { state, ok: true };
      }

      if (warCapableIds.length === 1) {
        // Opponent ran out of cards during war -> survivor wins the war pot!
        addLog(
          state,
          '⚔️',
          `CHIẾN TRANH (WAR)! ${tieNames} hòa điểm nhưng chỉ còn 1 người đủ bài tiếp chiến!`,
          rng
        );
        finalizeBattle(state, warCapableIds[0], rng);
        return { state, ok: true };
      }

      state.phase = 'war';
      state.activeContenderIds = warCapableIds;
      const nextSelected: Record<string, number | null> = {};
      for (const id of warCapableIds) {
        nextSelected[id] = null;
      }
      state.selectedCards = nextSelected;

      addLog(
        state,
        '🔥',
        `CHIẾN TRANH (WAR #${state.warDepth})! ${tieNames} hòa điểm! Đã úp bài cược vào chiến trường (${state.battlePot.length} lá), chọn lá quyết chiến!`,
        rng
      );
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
