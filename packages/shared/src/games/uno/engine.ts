import { defaultRng, type CreatePlayerInput } from '../monopoly/engine.js';
import type { GameLogEntry, RngProvider } from '../monopoly/types.js';
import {
  UNO_COLOR_META,
  canPlayUnoCard,
  createUnoDeck,
  formatUnoCardLabel,
  getUnoCardPoints,
  isValidUnoColor,
  sortUnoHand,
} from './rules.js';
import {
  DEFAULT_UNO_SETTINGS,
  type UnoAction,
  type UnoActionResult,
  type UnoCard,
  type UnoColor,
  type UnoDirection,
  type UnoPlayer,
  type UnoSettings,
  type UnoState,
} from './types.js';

let unoLogCounter = 1;

function addUnoLog(
  state: UnoState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `uno_log_${rng.now()}_${unoLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function shuffleCards<T>(items: T[], rng: RngProvider): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng.nextFloat() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cloneUnoState(state: UnoState): UnoState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({
      ...p,
      hand: p.hand.map((c) => ({ ...c })),
    })),
    drawPile: state.drawPile.map((c) => ({ ...c })),
    discardPile: state.discardPile.map((c) => ({ ...c })),
    scores: { ...state.scores },
    lastPlayedCard: state.lastPlayedCard ? { ...state.lastPlayedCard } : null,
    logs: [...state.logs],
  };
}

function normalizeUnoSettings(partial?: Partial<UnoSettings>): UnoSettings {
  return {
    stackDrawTwo:
      typeof partial?.stackDrawTwo === 'boolean'
        ? partial.stackDrawTwo
        : DEFAULT_UNO_SETTINGS.stackDrawTwo,
  };
}

function getNextPlayerIndex(
  currentIndex: number,
  direction: UnoDirection,
  steps: number,
  playerCount: number
): number {
  return (((currentIndex + direction * steps) % playerCount) + playerCount) % playerCount;
}

export function getCurrentUnoPlayer(state: UnoState): UnoPlayer {
  return state.players[state.currentPlayerIndex] ?? state.players[0];
}

export function getUnoPlayer(state: UnoState, playerId: string): UnoPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getUnoTopDiscard(state: UnoState): UnoCard | undefined {
  return state.discardPile[state.discardPile.length - 1];
}

/**
 * Draws `count` cards from `state.drawPile`, automatically reshuffling
 * `discardPile` (preserving the top discard card) whenever `drawPile` runs out.
 */
function drawCardsFromDeck(state: UnoState, count: number, rng: RngProvider): UnoCard[] {
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length <= 1) {
        break;
      }
      const topCard = state.discardPile[state.discardPile.length - 1];
      const recyclable = state.discardPile.slice(0, -1);
      state.drawPile = shuffleCards(recyclable, rng);
      state.discardPile = [topCard];
      addUnoLog(state, '♻️', 'Hết nọc rút — tự động xào lại chồng bài bỏ!', rng);
    }

    const nextCard = state.drawPile.pop();
    if (!nextCard) break;
    drawn.push(nextCard);
  }

  return drawn;
}

function buildDealtUnoState(
  basePlayers: Array<{
    id: string;
    name: string;
    avatarId: string;
    color: string;
    isBot: boolean;
  }>,
  settings: UnoSettings,
  round: number,
  scores: Record<string, number>,
  startingPlayerIndex: number,
  rng: RngProvider
): UnoState {
  const deck = shuffleCards(createUnoDeck(), rng);

  const players: UnoPlayer[] = basePlayers.map((p) => {
    const dealt = deck.splice(0, 7);
    return {
      ...p,
      hand: sortUnoHand(dealt),
      calledUno: false,
    };
  });

  // Flip first non-wild card onto discard pile
  let starterIdx = deck.findIndex((c) => c.color !== 'wild');
  if (starterIdx === -1) starterIdx = 0;
  const [starterCard] = deck.splice(starterIdx, 1);
  const activeColor: UnoColor = starterCard.color === 'wild' ? 'red' : starterCard.color;

  const safeStartIdx =
    ((startingPlayerIndex % players.length) + players.length) % players.length;

  const state: UnoState = {
    phase: 'playing',
    settings,
    players,
    currentPlayerIndex: safeStartIdx,
    direction: 1,
    drawPile: deck,
    discardPile: [starterCard],
    activeColor,
    pendingDrawCount: 0,
    drawnPlayableCardId: null,
    unoVulnerablePlayerId: null,
    round,
    turnCount: 1,
    scores: { ...scores },
    lastRoundPoints: 0,
    lastPlayedBy: null,
    lastPlayedCard: starterCard,
    lastBanner: null,
    logs: [],
    winnerId: null,
    winReason: null,
  };

  addUnoLog(
    state,
    '🃏',
    `Ván ${round} Uno Tình Yêu bắt đầu! Lá mở đầu: ${formatUnoCardLabel(starterCard)}. ${players[safeStartIdx].name} đánh trước!`,
    rng,
    players[safeStartIdx].id
  );

  return state;
}

export function createInitialUnoState(
  playerInputs: CreatePlayerInput[],
  partialSettings?: Partial<UnoSettings>,
  rng: RngProvider = defaultRng
): UnoState {
  if (playerInputs.length < 2) {
    throw new Error('Cần ít nhất 2 người chơi để bắt đầu ván Uno Tình Yêu.');
  }

  const trimmed = playerInputs.slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
  }));
  const settings = normalizeUnoSettings(partialSettings);
  const scores: Record<string, number> = {};
  for (const p of trimmed) {
    scores[p.id] = 0;
  }

  return buildDealtUnoState(trimmed, settings, 1, scores, 0, rng);
}

export function applyUnoAction(
  prevState: UnoState,
  action: UnoAction,
  rng: RngProvider = defaultRng
): UnoActionResult {
  if (action.type === 'NEXT_ROUND' || action.type === 'REMATCH') {
    const requester = getUnoPlayer(prevState, action.playerId);
    if (!requester) {
      return { state: prevState, ok: false, error: 'Người chơi không tồn tại trong phòng.' };
    }

    const basePlayers = prevState.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarId: p.avatarId,
      color: p.color,
      isBot: p.isBot,
    }));

    if (action.type === 'REMATCH') {
      const freshScores: Record<string, number> = {};
      for (const p of basePlayers) freshScores[p.id] = 0;
      const next = buildDealtUnoState(
        basePlayers,
        { ...prevState.settings },
        1,
        freshScores,
        0,
        rng
      );
      return { state: next, ok: true };
    }

    const nextRound = prevState.round + 1;
    const nextStarter = (nextRound - 1) % basePlayers.length;
    const next = buildDealtUnoState(
      basePlayers,
      { ...prevState.settings },
      nextRound,
      prevState.scores,
      nextStarter,
      rng
    );
    return { state: next, ok: true };
  }

  if (prevState.phase !== 'playing') {
    return { state: prevState, ok: false, error: 'Ván đấu đã kết thúc.' };
  }

  // CALL_UNO can be invoked out-of-turn by any player holding 1–2 cards
  if (action.type === 'CALL_UNO') {
    const caller = getUnoPlayer(prevState, action.playerId);
    if (!caller) {
      return { state: prevState, ok: false, error: 'Người chơi không tồn tại.' };
    }
    if (caller.hand.length > 2) {
      return { state: prevState, ok: false, error: 'Chỉ được hô UNO khi còn 1–2 lá bài!' };
    }

    const next = cloneUnoState(prevState);
    const nextCaller = getUnoPlayer(next, action.playerId)!;
    nextCaller.calledUno = true;
    if (next.unoVulnerablePlayerId === nextCaller.id) {
      next.unoVulnerablePlayerId = null;
    }
    next.lastBanner = `🔥 ${nextCaller.name} HÔ UNO!!`;
    addUnoLog(next, '🔥', `${nextCaller.name} đã hô UNO kịp thời!`, rng, nextCaller.id);
    return { state: next, ok: true };
  }

  // CATCH_UNO can be invoked by any other player before the next play/draw finishes
  if (action.type === 'CATCH_UNO') {
    const catcher = getUnoPlayer(prevState, action.playerId);
    const target = getUnoPlayer(prevState, action.targetPlayerId);
    if (!catcher || !target) {
      return { state: prevState, ok: false, error: 'Người chơi không hợp lệ.' };
    }
    if (catcher.id === target.id) {
      return { state: prevState, ok: false, error: 'Không thể tự bắt lỗi chính mình!' };
    }
    if (
      prevState.unoVulnerablePlayerId !== target.id ||
      target.hand.length !== 1 ||
      target.calledUno
    ) {
      return { state: prevState, ok: false, error: 'Không có lỗi quên hô UNO để bắt!' };
    }

    const next = cloneUnoState(prevState);
    const nextTarget = getUnoPlayer(next, target.id)!;
    const penaltyCards = drawCardsFromDeck(next, 2, rng);
    nextTarget.hand = sortUnoHand([...nextTarget.hand, ...penaltyCards]);
    nextTarget.calledUno = false;
    next.unoVulnerablePlayerId = null;
    next.lastBanner = `😈 BẮT LỖI UNO! ${nextTarget.name} +${penaltyCards.length} LÁ!`;
    addUnoLog(
      next,
      '😈',
      `${catcher.name} bắt lỗi quên hô UNO! ${nextTarget.name} bị phạt rút ${penaltyCards.length} lá!`,
      rng,
      catcher.id
    );
    return { state: next, ok: true };
  }

  // Turn-scoped actions: PLAY_CARD, DRAW_CARD, PASS_AFTER_DRAW
  const current = getCurrentUnoPlayer(prevState);
  if (current.id !== action.playerId) {
    return { state: prevState, ok: false, error: 'Chưa đến lượt của bạn!' };
  }

  if (action.type === 'PASS_AFTER_DRAW') {
    if (prevState.drawnPlayableCardId === null) {
      return { state: prevState, ok: false, error: 'Hãy đánh bài hoặc rút 1 lá trước!' };
    }

    const next = cloneUnoState(prevState);
    const activePlayer = getCurrentUnoPlayer(next);
    next.drawnPlayableCardId = null;
    next.lastBanner = null;
    next.currentPlayerIndex = getNextPlayerIndex(
      next.currentPlayerIndex,
      next.direction,
      1,
      next.players.length
    );
    next.turnCount += 1;
    addUnoLog(next, '⏭️', `${activePlayer.name} giữ lá vừa rút và chuyển lượt.`, rng, activePlayer.id);
    return { state: next, ok: true };
  }

  if (action.type === 'DRAW_CARD') {
    if (prevState.drawnPlayableCardId !== null) {
      return {
        state: prevState,
        ok: false,
        error: 'Bạn đã rút bài rồi! Hãy đánh lá vừa rút hoặc chọn Bỏ Qua.',
      };
    }

    const next = cloneUnoState(prevState);
    const activePlayer = getCurrentUnoPlayer(next);

    // Close any prior player's UNO catch window once turn moves forward
    if (next.unoVulnerablePlayerId && next.unoVulnerablePlayerId !== activePlayer.id) {
      next.unoVulnerablePlayerId = null;
    }

    // Accepting accumulated +2 stack penalty
    if (next.pendingDrawCount > 0) {
      const penalty = next.pendingDrawCount;
      const drawn = drawCardsFromDeck(next, penalty, rng);
      activePlayer.hand = sortUnoHand([...activePlayer.hand, ...drawn]);
      activePlayer.calledUno = false;
      next.pendingDrawCount = 0;
      next.lastBanner = `💥 ${activePlayer.name} RÚT PHẠT +${drawn.length} LÁ!`;
      addUnoLog(
        next,
        '💥',
        `${activePlayer.name} rút phạt ${drawn.length} lá và mất lượt!`,
        rng,
        activePlayer.id
      );
      next.currentPlayerIndex = getNextPlayerIndex(
        next.currentPlayerIndex,
        next.direction,
        1,
        next.players.length
      );
      next.turnCount += 1;
      return { state: next, ok: true };
    }

    // Standard draw 1 card
    const drawn = drawCardsFromDeck(next, 1, rng);
    if (drawn.length === 0) {
      next.lastBanner = null;
      addUnoLog(next, '🃏', `Nọc rút đã hết bài — chuyển lượt tiếp theo!`, rng, activePlayer.id);
      next.currentPlayerIndex = getNextPlayerIndex(
        next.currentPlayerIndex,
        next.direction,
        1,
        next.players.length
      );
      next.turnCount += 1;
      return { state: next, ok: true };
    }

    const drawnCard = drawn[0];
    activePlayer.hand = sortUnoHand([...activePlayer.hand, drawnCard]);
    activePlayer.calledUno = false;

    const topDiscard = getUnoTopDiscard(next);
    const canPlayDrawn = canPlayUnoCard(
      drawnCard,
      topDiscard,
      next.activeColor,
      0,
      next.settings.stackDrawTwo
    );

    if (canPlayDrawn) {
      next.drawnPlayableCardId = drawnCard.id;
      next.lastBanner = null;
      addUnoLog(
        next,
        '✨',
        `${activePlayer.name} rút 1 lá đánh được ngay!`,
        rng,
        activePlayer.id
      );
      return { state: next, ok: true };
    }

    next.lastBanner = null;
    addUnoLog(next, '🃏', `${activePlayer.name} rút 1 lá và chuyển lượt.`, rng, activePlayer.id);
    next.currentPlayerIndex = getNextPlayerIndex(
      next.currentPlayerIndex,
      next.direction,
      1,
      next.players.length
    );
    next.turnCount += 1;
    return { state: next, ok: true };
  }

  if (action.type === 'PLAY_CARD') {
    if (
      prevState.drawnPlayableCardId !== null &&
      action.cardId !== prevState.drawnPlayableCardId
    ) {
      return {
        state: prevState,
        ok: false,
        error: 'Sau khi rút bài, bạn chỉ có thể đánh lá vừa rút hoặc chọn Bỏ Qua!',
      };
    }

    const cardIdx = current.hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx === -1) {
      return { state: prevState, ok: false, error: 'Lá bài không có trên tay bạn!' };
    }

    const card = current.hand[cardIdx];
    const topDiscard = getUnoTopDiscard(prevState);

    if (
      !canPlayUnoCard(
        card,
        topDiscard,
        prevState.activeColor,
        prevState.pendingDrawCount,
        prevState.settings.stackDrawTwo
      )
    ) {
      return {
        state: prevState,
        ok: false,
        error:
          prevState.pendingDrawCount > 0
            ? 'Đang có phạt rút bài! Hãy chồng thêm lá +2 hoặc rút bài phạt.'
            : 'Lá bài không trùng màu hoặc trùng giá trị với lá trên bàn!',
      };
    }

    if (card.color === 'wild' && !isValidUnoColor(action.chosenColor)) {
      return { state: prevState, ok: false, error: 'Vui lòng chọn màu mới cho lá Đổi Màu!' };
    }

    const next = cloneUnoState(prevState);
    const activePlayer = getCurrentUnoPlayer(next);

    // Close previous player's catch window once next player makes a play
    if (next.unoVulnerablePlayerId && next.unoVulnerablePlayerId !== activePlayer.id) {
      next.unoVulnerablePlayerId = null;
    }

    // Remove card from hand & push onto discard pile
    activePlayer.hand.splice(cardIdx, 1);
    next.discardPile.push({ ...card });
    next.drawnPlayableCardId = null;
    next.lastPlayedBy = activePlayer.id;
    next.lastPlayedCard = { ...card };

    const nextColor: UnoColor = card.color === 'wild' ? action.chosenColor! : card.color;
    next.activeColor = nextColor;

    // Check immediate round victory (0 cards left!)
    if (activePlayer.hand.length === 0) {
      // Official UNO rule: if finishing with +2 or +4, next player draws penalty cards before scoring
      if (card.value === 'draw2' || card.value === 'wild4') {
        const victimIdx = getNextPlayerIndex(
          next.currentPlayerIndex,
          next.direction,
          1,
          next.players.length
        );
        const victim = next.players[victimIdx];
        const drawAmt = card.value === 'wild4' ? 4 : next.pendingDrawCount + 2;
        const penaltyCards = drawCardsFromDeck(next, drawAmt, rng);
        victim.hand = sortUnoHand([...victim.hand, ...penaltyCards]);
      }

      next.pendingDrawCount = 0;
      next.unoVulnerablePlayerId = null;

      let roundPoints = 0;
      for (const opp of next.players) {
        if (opp.id === activePlayer.id) continue;
        for (const oppCard of opp.hand) {
          roundPoints += getUnoCardPoints(oppCard);
        }
      }

      next.scores[activePlayer.id] = (next.scores[activePlayer.id] ?? 0) + roundPoints;
      next.lastRoundPoints = roundPoints;
      next.phase = 'game_over';
      next.winnerId = activePlayer.id;
      next.winReason = `${activePlayer.name} đánh hết bài và ghi +${roundPoints} điểm!`;
      next.lastBanner = `👑 ${activePlayer.name} THẮNG UNO (+${roundPoints}đ)!`;
      addUnoLog(
        next,
        '🏆',
        `${activePlayer.name} về nhất với lá ${formatUnoCardLabel(card)} và ghi +${roundPoints} điểm!`,
        rng,
        activePlayer.id
      );
      return { state: next, ok: true };
    }

    // Handle UNO callout status when dropping to 1 card
    let unoShoutPrefix = '';
    if (activePlayer.hand.length === 1) {
      if (action.callUno || activePlayer.calledUno) {
        activePlayer.calledUno = true;
        next.unoVulnerablePlayerId = null;
        unoShoutPrefix = '🔥 UNO!! ';
      } else {
        activePlayer.calledUno = false;
        next.unoVulnerablePlayerId = activePlayer.id;
      }
    } else {
      activePlayer.calledUno = false;
      if (next.unoVulnerablePlayerId === activePlayer.id) {
        next.unoVulnerablePlayerId = null;
      }
    }

    // Apply action card effects & advance turn
    let stepAdvance = 1;
    let effectBanner: string | null = null;
    const colorName = UNO_COLOR_META[nextColor].name;

    if (card.value === 'reverse') {
      next.direction = (next.direction * -1) as UnoDirection;
      if (next.players.length === 2) {
        // Official 2-player UNO rule: Reverse acts like Skip so player goes again!
        stepAdvance = 2;
        effectBanner = '🔄 ĐỔI CHIỀU (2 NGƯỜI) — ĐI TIẾP!';
        addUnoLog(
          next,
          '🔄',
          `${activePlayer.name} đánh ${formatUnoCardLabel(card)} — luật 2 người được đi tiếp!`,
          rng,
          activePlayer.id
        );
      } else {
        stepAdvance = 1;
        effectBanner = '🔄 ĐỔI CHIỀU VÒNG CHƠI!';
        addUnoLog(
          next,
          '🔄',
          `${activePlayer.name} đánh ${formatUnoCardLabel(card)} — đảo chiều vòng chơi!`,
          rng,
          activePlayer.id
        );
      }
    } else if (card.value === 'skip') {
      const skipped =
        next.players[
          getNextPlayerIndex(next.currentPlayerIndex, next.direction, 1, next.players.length)
        ];
      stepAdvance = 2;
      effectBanner = `🚫 CẤM LƯỢT ${skipped.name}!`;
      addUnoLog(
        next,
        '🚫',
        `${activePlayer.name} đánh ${formatUnoCardLabel(card)} — cấm lượt ${skipped.name}!`,
        rng,
        activePlayer.id
      );
    } else if (card.value === 'draw2') {
      if (next.settings.stackDrawTwo) {
        next.pendingDrawCount += 2;
        stepAdvance = 1;
        effectBanner =
          next.pendingDrawCount > 2
            ? `⚡ CHỒNG +${next.pendingDrawCount} LÁ!`
            : '💥 +2 LÁ!';
        addUnoLog(
          next,
          '💥',
          `${activePlayer.name} đánh ${formatUnoCardLabel(card)} (cộng dồn phạt +${next.pendingDrawCount} lá)!`,
          rng,
          activePlayer.id
        );
      } else {
        const victimIdx = getNextPlayerIndex(
          next.currentPlayerIndex,
          next.direction,
          1,
          next.players.length
        );
        const victim = next.players[victimIdx];
        const drawn = drawCardsFromDeck(next, 2, rng);
        victim.hand = sortUnoHand([...victim.hand, ...drawn]);
        victim.calledUno = false;
        stepAdvance = 2;
        effectBanner = `💥 ${victim.name} +${drawn.length} LÁ & MẤT LƯỢT!`;
        addUnoLog(
          next,
          '💥',
          `${activePlayer.name} đánh ${formatUnoCardLabel(card)} — ${victim.name} rút ${drawn.length} lá và mất lượt!`,
          rng,
          activePlayer.id
        );
      }
    } else if (card.value === 'wild4') {
      const victimIdx = getNextPlayerIndex(
        next.currentPlayerIndex,
        next.direction,
        1,
        next.players.length
      );
      const victim = next.players[victimIdx];
      const drawn = drawCardsFromDeck(next, 4, rng);
      victim.hand = sortUnoHand([...victim.hand, ...drawn]);
      victim.calledUno = false;
      stepAdvance = 2;
      effectBanner = `💣 +${drawn.length} LÁ & ĐỔI MÀU ${colorName.toUpperCase()}!`;
      addUnoLog(
        next,
        '💣',
        `${activePlayer.name} đánh Đổi Màu +4 (chọn ${colorName}) — ${victim.name} rút ${drawn.length} lá & mất lượt!`,
        rng,
        activePlayer.id
      );
    } else if (card.value === 'wild') {
      stepAdvance = 1;
      effectBanner = `🌈 ĐỔI MÀU ${colorName.toUpperCase()}!`;
      addUnoLog(
        next,
        '🌈',
        `${activePlayer.name} đánh Đổi Màu — chuyển sang màu ${colorName}!`,
        rng,
        activePlayer.id
      );
    } else {
      stepAdvance = 1;
      addUnoLog(
        next,
        '🃏',
        `${activePlayer.name} đánh ${formatUnoCardLabel(card)}.`,
        rng,
        activePlayer.id
      );
    }

    next.lastBanner =
      unoShoutPrefix || effectBanner
        ? `${unoShoutPrefix}${effectBanner ?? ''}`.trim()
        : null;
    next.currentPlayerIndex = getNextPlayerIndex(
      next.currentPlayerIndex,
      next.direction,
      stepAdvance,
      next.players.length
    );
    next.turnCount += 1;

    return { state: next, ok: true };
  }

  return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
}
