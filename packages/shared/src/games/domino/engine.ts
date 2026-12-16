import {
  DEFAULT_DOMINO_SETTINGS,
  DOMINO_HAND_SIZE,
  DOMINO_MAX_PIP,
  type DominoAction,
  type DominoActionResult,
  type DominoChainEnd,
  type DominoCreatePlayerInput,
  type DominoLegalMove,
  type DominoPhase,
  type DominoPlayer,
  type DominoSettings,
  type DominoSide,
  type DominoState,
  type DominoTile,
  type GameLogEntry,
  type PlacedDominoTile,
  type RngProvider,
} from './types.js';

const MAX_LOGS = 40;
const PLAYER_COLORS: readonly [string, string] = ['#FBBF24', '#38BDF8'];

export type DominoRng = RngProvider | (() => number);

export const defaultDominoRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

function nextFloat(rng?: DominoRng): number {
  if (typeof rng === 'function') return rng();
  if (rng && typeof rng.nextFloat === 'function') return rng.nextFloat();
  return Math.random();
}

export function createDominoSet(maxPip = DOMINO_MAX_PIP): DominoTile[] {
  const tiles: DominoTile[] = [];
  for (let a = 0; a <= maxPip; a += 1) {
    for (let b = a; b <= maxPip; b += 1) {
      tiles.push({ id: `${a}-${b}`, a, b });
    }
  }
  return tiles;
}

export function sumDominoHandPips(hand: readonly DominoTile[]): number {
  let sum = 0;
  for (let i = 0; i < hand.length; i += 1) {
    sum += hand[i].a + hand[i].b;
  }
  return sum;
}

export function countAllDominoTiles(state: DominoState): number {
  return (
    state.chain.length +
    state.boneyard.length +
    state.players.reduce((acc, p) => acc + p.hand.length, 0)
  );
}

/**
 * Checks whether `tile` can be placed on `side` given current open ends and returns
 * the properly oriented `PlacedDominoTile` + resulting open ends, or `null` if illegal.
 */
export function orientDominoPlacement(
  tile: DominoTile,
  side: DominoChainEnd,
  leftEnd: number | null,
  rightEnd: number | null,
  playedBy: string
): { placed: PlacedDominoTile; nextLeftEnd: number; nextRightEnd: number } | null {
  if (leftEnd === null || rightEnd === null) {
    return {
      placed: {
        id: tile.id,
        left: tile.a,
        right: tile.b,
        isDouble: tile.a === tile.b,
        playedBy,
      },
      nextLeftEnd: tile.a,
      nextRightEnd: tile.b,
    };
  }

  if (side === 'left') {
    if (tile.b === leftEnd) {
      return {
        placed: {
          id: tile.id,
          left: tile.a,
          right: tile.b,
          isDouble: tile.a === tile.b,
          playedBy,
        },
        nextLeftEnd: tile.a,
        nextRightEnd: rightEnd,
      };
    }
    if (tile.a === leftEnd) {
      return {
        placed: {
          id: tile.id,
          left: tile.b,
          right: tile.a,
          isDouble: tile.a === tile.b,
          playedBy,
        },
        nextLeftEnd: tile.b,
        nextRightEnd: rightEnd,
      };
    }
    return null;
  }

  // side === 'right'
  if (tile.a === rightEnd) {
    return {
      placed: {
        id: tile.id,
        left: tile.a,
        right: tile.b,
        isDouble: tile.a === tile.b,
        playedBy,
      },
      nextLeftEnd: leftEnd,
      nextRightEnd: tile.b,
    };
  }
  if (tile.b === rightEnd) {
    return {
      placed: {
        id: tile.id,
        left: tile.b,
        right: tile.a,
        isDouble: tile.a === tile.b,
        playedBy,
      },
      nextLeftEnd: leftEnd,
      nextRightEnd: tile.a,
    };
  }
  return null;
}

export function getMatchingEndsForTile(
  tile: DominoTile,
  leftEnd: number | null,
  rightEnd: number | null
): DominoChainEnd[] {
  if (leftEnd === null || rightEnd === null) {
    return ['right'];
  }
  const ends: DominoChainEnd[] = [];
  if (tile.a === leftEnd || tile.b === leftEnd) ends.push('left');
  if (tile.a === rightEnd || tile.b === rightEnd) ends.push('right');
  return ends;
}

export function getLegalDominoMoves(
  hand: readonly DominoTile[],
  leftEnd: number | null,
  rightEnd: number | null
): DominoLegalMove[] {
  const moves: DominoLegalMove[] = [];
  for (let i = 0; i < hand.length; i += 1) {
    const tile = hand[i];
    if (leftEnd === null || rightEnd === null) {
      moves.push({
        tile,
        side: 'right',
        nextLeftEnd: tile.a,
        nextRightEnd: tile.b,
      });
      continue;
    }

    const leftRes = orientDominoPlacement(tile, 'left', leftEnd, rightEnd, '');
    if (leftRes) {
      moves.push({
        tile,
        side: 'left',
        nextLeftEnd: leftRes.nextLeftEnd,
        nextRightEnd: leftRes.nextRightEnd,
      });
    }
    const rightRes = orientDominoPlacement(tile, 'right', leftEnd, rightEnd, '');
    if (rightRes) {
      moves.push({
        tile,
        side: 'right',
        nextLeftEnd: rightRes.nextLeftEnd,
        nextRightEnd: rightRes.nextRightEnd,
      });
    }
  }
  return moves;
}

function shuffleTiles(tiles: DominoTile[], rng: DominoRng): DominoTile[] {
  const copy = [...tiles];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const r = Math.min(0.999999, Math.max(0, nextFloat(rng)));
    const j = Math.floor(r * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function makeLog(
  message: string,
  emoji: string,
  timestamp: number,
  playerId?: string
): GameLogEntry {
  return {
    id: `domino-${timestamp}-${Math.floor(Math.random() * 100000)}`,
    timestamp,
    emoji,
    message,
    playerId,
  };
}

function appendLog(logs: GameLogEntry[], entry: GameLogEntry): GameLogEntry[] {
  const next = [...logs, entry];
  return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
}

function syncScores(players: DominoPlayer[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of players) out[p.id] = p.score;
  return out;
}

function dealDominoes(
  inputs: DominoCreatePlayerInput[],
  settings: DominoSettings,
  rng: DominoRng
): { players: DominoPlayer[]; boneyard: DominoTile[] } {
  const trimmed = inputs.slice(0, 2);
  while (trimmed.length < 2) {
    const idx = trimmed.length;
    trimmed.push({
      id: `domino-bot-${idx + 1}`,
      name: idx === 0 ? 'Bé Gấu' : 'Bot Domino',
      avatarId: idx === 0 ? 'peach' : 'bunny',
      isBot: idx === 1,
    });
  }

  const deck = shuffleTiles(createDominoSet(settings.maxPip), rng);
  const hand0 = deck.slice(0, settings.handSize);
  const hand1 = deck.slice(settings.handSize, settings.handSize * 2);
  const boneyard = deck.slice(settings.handSize * 2);

  const players: DominoPlayer[] = trimmed.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color ?? PLAYER_COLORS[idx],
    isBot: Boolean(p.isBot),
    side: (idx === 0 ? 0 : 1) as DominoSide,
    hand: idx === 0 ? hand0 : hand1,
    score: 0,
    tilesPlayed: 0,
    drawsCount: 0,
  }));

  return { players, boneyard };
}

export function createInitialDominoState(
  playerInputs: DominoCreatePlayerInput[],
  settings?: Partial<DominoSettings>,
  rng: DominoRng = defaultDominoRng
): DominoState {
  const resolvedSettings: DominoSettings = {
    maxPip:
      typeof settings?.maxPip === 'number' && settings.maxPip === DOMINO_MAX_PIP
        ? settings.maxPip
        : DEFAULT_DOMINO_SETTINGS.maxPip,
    handSize:
      typeof settings?.handSize === 'number' && settings.handSize === DOMINO_HAND_SIZE
        ? settings.handSize
        : DEFAULT_DOMINO_SETTINGS.handSize,
  };

  const { players, boneyard } = dealDominoes(playerInputs, resolvedSettings, rng);
  const matchWins: Record<string, number> = {};
  for (const p of players) matchWins[p.id] = 0;

  const ts = Date.now();
  const statusText = `🔳 Lượt ${players[0].name} — Đánh 1 quân Domino để mở bàn!`;

  return {
    phase: 'playing',
    settings: resolvedSettings,
    chain: [],
    leftEnd: null,
    rightEnd: null,
    boneyard,
    currentPlayerIndex: 0,
    players,
    scores: syncScores(players),
    matchWins,
    roundNumber: 1,
    turnCount: 0,
    consecutivePasses: 0,
    lastPlayedTileId: null,
    lastActionKind: null,
    lastActorId: null,
    lastEventSeq: 0,
    winnerId: null,
    winReason: null,
    statusText,
    logs: [makeLog(statusText, '🔳', ts, players[0].id)],
    updatedAt: ts,
  };
}

export function applyDominoAction(
  state: DominoState,
  action: DominoAction,
  rng: DominoRng = defaultDominoRng
): DominoActionResult {
  const ts = Date.now();

  switch (action.type) {
    case 'PLAY_TILE': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Domino đã kết thúc!' };
      }
      const activeSide = state.currentPlayerIndex;
      const activePlayer = state.players[activeSide];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }

      const tileIdx = activePlayer.hand.findIndex((t) => t.id === action.tileId);
      if (tileIdx < 0) {
        return { ok: false, state, error: 'Quân Domino không nằm trên tay bạn!' };
      }

      const tile = activePlayer.hand[tileIdx];
      const placement = orientDominoPlacement(
        tile,
        action.side,
        state.leftEnd,
        state.rightEnd,
        activePlayer.id
      );
      if (!placement) {
        return {
          ok: false,
          state,
          error: `Quân ${tile.a}-${tile.b} không khớp đầu ${action.side === 'left' ? 'Trái' : 'Phải'}!`,
        };
      }

      const nextChain =
        state.chain.length === 0
          ? [placement.placed]
          : action.side === 'left'
            ? [placement.placed, ...state.chain]
            : [...state.chain, placement.placed];

      const nextHand = activePlayer.hand.filter((_, i) => i !== tileIdx);
      const otherSide: DominoSide = activeSide === 0 ? 1 : 0;

      let nextPlayers: DominoPlayer[] = state.players.map((p, idx) =>
        idx === activeSide
          ? {
              ...p,
              hand: nextHand,
              tilesPlayed: p.tilesPlayed + 1,
            }
          : p
      );

      let nextPhase: DominoPhase = 'playing';
      let winnerId: string | null = null;
      let winReason: string | null = null;
      const nextMatchWins = { ...state.matchWins };
      let statusText = '';
      let logEmoji = '🔳';

      if (nextHand.length === 0) {
        nextPhase = 'game_over';
        const rivalPips = sumDominoHandPips(nextPlayers[otherSide].hand);
        const winPts = rivalPips + 25;
        nextPlayers = nextPlayers.map((p, idx) =>
          idx === activeSide ? { ...p, score: p.score + winPts } : p
        );
        winnerId = activePlayer.id;
        nextMatchWins[winnerId] = (nextMatchWins[winnerId] ?? 0) + 1;
        winReason = `${activePlayer.name} đánh hết bài trước! Thắng +${winPts}đ (đối thủ còn ${rivalPips} nút)!`;
        statusText = `🏆 ${winReason}`;
        logEmoji = '🏆';
      } else {
        const nextP = nextPlayers[otherSide];
        statusText = `🔳 ${activePlayer.name} ghép [${tile.a}|${tile.b}] · Hai đầu: ${placement.nextLeftEnd} — ${placement.nextRightEnd} · Lượt ${nextP.name}`;
      }

      return {
        ok: true,
        state: {
          ...state,
          phase: nextPhase,
          chain: nextChain,
          leftEnd: placement.nextLeftEnd,
          rightEnd: placement.nextRightEnd,
          currentPlayerIndex: otherSide,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          matchWins: nextMatchWins,
          turnCount: state.turnCount + 1,
          consecutivePasses: 0,
          lastPlayedTileId: tile.id,
          lastActionKind: 'play',
          lastActorId: activePlayer.id,
          lastEventSeq: state.lastEventSeq + 1,
          winnerId,
          winReason,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, logEmoji, ts, activePlayer.id)),
          updatedAt: ts,
        },
      };
    }

    case 'DRAW_TILE': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Domino đã kết thúc!' };
      }
      const activeSide = state.currentPlayerIndex;
      const activePlayer = state.players[activeSide];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }

      const legal = getLegalDominoMoves(activePlayer.hand, state.leftEnd, state.rightEnd);
      if (legal.length > 0) {
        return { ok: false, state, error: 'Bạn vẫn có quân đánh được — không cần bốc kho!' };
      }
      if (state.boneyard.length === 0) {
        return { ok: false, state, error: 'Kho bốc đã hết! Hãy bấm Bỏ Lượt.' };
      }

      const drawn = state.boneyard[0];
      const nextBoneyard = state.boneyard.slice(1);
      const nextPlayers: DominoPlayer[] = state.players.map((p, idx) =>
        idx === activeSide
          ? {
              ...p,
              hand: [...p.hand, drawn],
              drawsCount: p.drawsCount + 1,
            }
          : p
      );

      const statusText = `📥 ${activePlayer.name} bốc thêm 1 quân từ kho (còn ${nextBoneyard.length} quân)!`;

      return {
        ok: true,
        state: {
          ...state,
          boneyard: nextBoneyard,
          players: nextPlayers,
          consecutivePasses: 0,
          lastActionKind: 'draw',
          lastActorId: activePlayer.id,
          lastEventSeq: state.lastEventSeq + 1,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '📥', ts, activePlayer.id)),
          updatedAt: ts,
        },
      };
    }

    case 'PASS_TURN': {
      if (state.phase !== 'playing') {
        return { ok: false, state, error: 'Ván Domino đã kết thúc!' };
      }
      const activeSide = state.currentPlayerIndex;
      const activePlayer = state.players[activeSide];
      if (!activePlayer || activePlayer.id !== action.playerId) {
        return { ok: false, state, error: 'Chưa tới lượt của bạn!' };
      }

      const legal = getLegalDominoMoves(activePlayer.hand, state.leftEnd, state.rightEnd);
      if (legal.length > 0) {
        return { ok: false, state, error: 'Bạn có quân khớp bàn, không thể bỏ lượt!' };
      }
      if (state.boneyard.length > 0) {
        return { ok: false, state, error: 'Kho vẫn còn quân — hãy Bốc Kho trước!' };
      }

      const nextPasses = state.consecutivePasses + 1;
      const otherSide: DominoSide = activeSide === 0 ? 1 : 0;

      if (nextPasses >= 2) {
        // Blocked board: lowest remaining pip sum wins!
        const [p0, p1] = state.players;
        const p0Pips = sumDominoHandPips(p0.hand);
        const p1Pips = sumDominoHandPips(p1.hand);
        const nextMatchWins = { ...state.matchWins };
        let nextPlayers = state.players;
        let winnerId: string | null = null;
        let winReason = '';
        let statusText = '';
        let emoji = '🏆';

        if (p0Pips < p1Pips) {
          const pts = p1Pips - p0Pips + 15;
          winnerId = p0.id;
          nextMatchWins[winnerId] = (nextMatchWins[winnerId] ?? 0) + 1;
          nextPlayers = state.players.map((p, i) => (i === 0 ? { ...p, score: p.score + pts } : p));
          winReason = `Khóa bàn! ${p0.name} thắng với ít nút hơn (${p0Pips} vs ${p1Pips} nút · +${pts}đ)!`;
          statusText = `🏆 ${winReason}`;
        } else if (p1Pips < p0Pips) {
          const pts = p0Pips - p1Pips + 15;
          winnerId = p1.id;
          nextMatchWins[winnerId] = (nextMatchWins[winnerId] ?? 0) + 1;
          nextPlayers = state.players.map((p, i) => (i === 1 ? { ...p, score: p.score + pts } : p));
          winReason = `Khóa bàn! ${p1.name} thắng với ít nút hơn (${p1Pips} vs ${p0Pips} nút · +${pts}đ)!`;
          statusText = `🏆 ${winReason}`;
        } else {
          winnerId = null;
          winReason = `Khóa bàn! Hòa hoàn hảo cùng ${p0Pips} nút trên tay!`;
          statusText = `🤝 ${winReason}`;
          emoji = '🤝';
        }

        return {
          ok: true,
          state: {
            ...state,
            phase: 'game_over',
            players: nextPlayers,
            scores: syncScores(nextPlayers),
            matchWins: nextMatchWins,
            consecutivePasses: nextPasses,
            lastActionKind: 'pass',
            lastActorId: activePlayer.id,
            lastEventSeq: state.lastEventSeq + 1,
            winnerId,
            winReason,
            statusText,
            logs: appendLog(state.logs, makeLog(statusText, emoji, ts, winnerId ?? undefined)),
            updatedAt: ts,
          },
        };
      }

      const nextP = state.players[otherSide];
      const statusText = `⏭️ ${activePlayer.name} không có quân khớp (bỏ lượt) · Lượt ${nextP.name}`;

      return {
        ok: true,
        state: {
          ...state,
          currentPlayerIndex: otherSide,
          turnCount: state.turnCount + 1,
          consecutivePasses: nextPasses,
          lastActionKind: 'pass',
          lastActorId: activePlayer.id,
          lastEventSeq: state.lastEventSeq + 1,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '⏭️', ts, activePlayer.id)),
          updatedAt: ts,
        },
      };
    }

    case 'REMATCH':
    case 'reset_game': {
      const nextRound = state.roundNumber + 1;
      const starter: DominoSide = (nextRound % 2 === 1 ? 0 : 1) as DominoSide;
      const { players: dealtPlayers, boneyard } = dealDominoes(
        state.players.map((p) => ({
          id: p.id,
          name: p.name,
          avatarId: p.avatarId,
          color: p.color,
          isBot: p.isBot,
        })),
        state.settings,
        rng
      );
      const nextPlayers: DominoPlayer[] = dealtPlayers.map((p, idx) => ({
        ...p,
        score: state.players[idx]?.score ?? 0,
      }));
      const starterP = nextPlayers[starter];
      const statusText = `🔳 Ván ${nextRound} — Lượt ${starterP.name} đánh quân mở bàn!`;

      return {
        ok: true,
        state: {
          ...state,
          phase: 'playing',
          chain: [],
          leftEnd: null,
          rightEnd: null,
          boneyard,
          currentPlayerIndex: starter,
          players: nextPlayers,
          scores: syncScores(nextPlayers),
          roundNumber: nextRound,
          turnCount: 0,
          consecutivePasses: 0,
          lastPlayedTileId: null,
          lastActionKind: null,
          lastActorId: null,
          lastEventSeq: state.lastEventSeq + 1,
          winnerId: null,
          winReason: null,
          statusText,
          logs: appendLog(state.logs, makeLog(statusText, '🔳', ts, starterP.id)),
          updatedAt: ts,
        },
      };
    }

    default:
      return { ok: false, state, error: 'Hành động Domino không hợp lệ.' };
  }
}
