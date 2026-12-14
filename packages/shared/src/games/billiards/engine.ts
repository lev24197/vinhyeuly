import {
  BALL_RADIUS,
  RAIL_MARGIN,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  createInitialBilliardsRack,
  findSafeCuePlacement,
  getBallGroup,
  simulateBilliardsShot,
} from './physics.js';
import {
  DEFAULT_BILLIARDS_SETTINGS,
  type BilliardsAction,
  type BilliardsActionResult,
  type BilliardsPlayer,
  type BilliardsPlayerInput,
  type BilliardsSettings,
  type BilliardsState,
  type GameLogEntry,
  type RngProvider,
} from './types.js';

export const defaultBilliardsRng: RngProvider = {
  rollDie: () => Math.floor(Math.random() * 6) + 1,
  nextFloat: () => Math.random(),
  now: () => Date.now(),
};

let bilLogCounter = 1;

function addLog(
  state: BilliardsState,
  emoji: string,
  message: string,
  rng: RngProvider,
  playerId?: string
): void {
  const entry: GameLogEntry = {
    id: `bil_log_${rng.now()}_${bilLogCounter++}`,
    timestamp: rng.now(),
    emoji,
    message,
    playerId,
  };
  state.logs = [entry, ...state.logs].slice(0, 80);
}

function cloneBilliardsState(state: BilliardsState): BilliardsState {
  return {
    ...state,
    settings: { ...state.settings },
    players: state.players.map((p) => ({ ...p })),
    balls: state.balls.map((b) => ({ ...b })),
    lastShot: state.lastShot
      ? {
          ...state.lastShot,
          pocketedIds: [...state.lastShot.pocketedIds],
          cuePath: state.lastShot.cuePath.map((pt) => ({ ...pt })),
        }
      : null,
    scores: { ...state.scores },
    logs: state.logs.map((l) => ({ ...l })),
  };
}

export function createInitialBilliardsState(
  playerInputs: BilliardsPlayerInput[],
  partialSettings?: Partial<BilliardsSettings>,
  rng: RngProvider = defaultBilliardsRng
): BilliardsState {
  if (playerInputs.length < 2) {
    throw new Error('Cần đúng 2 người chơi để bắt đầu Bi-a 8 Bi.');
  }

  const settings: BilliardsSettings = {
    ...DEFAULT_BILLIARDS_SETTINGS,
    ...partialSettings,
  };
  const selected = playerInputs.slice(0, 2);

  const players: BilliardsPlayer[] = selected.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    color: p.color,
    isBot: Boolean(p.isBot),
    group: null,
    pocketedCount: 0,
  }));

  const state: BilliardsState = {
    phase: 'aiming',
    settings,
    players,
    balls: createInitialBilliardsRack(),
    currentPlayerIndex: 0,
    startingPlayerIndex: 0,
    shotCount: 0,
    lastShot: null,
    scores: { [players[0].id]: 0, [players[1].id]: 0 },
    roundNumber: 1,
    winnerId: null,
    winReason: null,
    lastEvent: `🎱 Ván 1 Bi-a 8 Bi bắt đầu! ${players[0].name} đề-pa trước.`,
    logs: [],
  };

  addLog(state, '🎱', state.lastEvent, rng, players[0].id);
  return state;
}

function updatePocketedCounts(state: BilliardsState): void {
  for (const p of state.players) {
    if (!p.group) {
      p.pocketedCount = 0;
    } else {
      p.pocketedCount = state.balls.filter((b) => b.group === p.group && b.pocketed).length;
    }
  }
}

export function applyBilliardsAction(
  prevState: BilliardsState,
  action: BilliardsAction,
  rng: RngProvider = defaultBilliardsRng
): BilliardsActionResult {
  const actorIdx = prevState.players.findIndex((p) => p.id === action.playerId);
  if (actorIdx === -1) {
    return { state: prevState, ok: false, error: 'Người chơi không thuộc bàn Bi-a này.' };
  }

  const state = cloneBilliardsState(prevState);
  const actor = state.players[actorIdx];
  const opponent = state.players[1 - actorIdx];

  switch (action.type) {
    case 'place_cue': {
      if (state.phase !== 'ball_in_hand') {
        return { state: prevState, ok: false, error: 'Hiện không ở trạng thái đặt lại bi cái!' };
      }
      if (state.currentPlayerIndex !== actorIdx) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt đặt bi của bạn!' };
      }

      const minX = RAIL_MARGIN + BALL_RADIUS + 2;
      const maxX = TABLE_WIDTH - RAIL_MARGIN - BALL_RADIUS - 2;
      const minY = RAIL_MARGIN + BALL_RADIUS + 2;
      const maxY = TABLE_HEIGHT - RAIL_MARGIN - BALL_RADIUS - 2;

      if (
        !Number.isFinite(action.x) ||
        !Number.isFinite(action.y) ||
        action.x < minX ||
        action.x > maxX ||
        action.y < minY ||
        action.y > maxY
      ) {
        return { state: prevState, ok: false, error: 'Vị trí đặt bi cái nằm ngoài mặt bàn!' };
      }

      for (const b of state.balls) {
        if (b.id === 0 || b.pocketed) continue;
        const distSq = (b.x - action.x) ** 2 + (b.y - action.y) ** 2;
        if (distSq < (BALL_RADIUS * 2 + 1) ** 2) {
          return { state: prevState, ok: false, error: 'Bi cái đang chạm vào bi khác!' };
        }
      }

      const cue = state.balls.find((b) => b.id === 0)!;
      cue.x = Math.round(action.x * 100) / 100;
      cue.y = Math.round(action.y * 100) / 100;
      cue.vx = 0;
      cue.vy = 0;
      cue.pocketed = false;

      state.phase = 'aiming';
      state.lastEvent = `🎱 ${actor.name} đã đặt bi cái — sẵn sàng đánh!`;
      return { state, ok: true };
    }

    case 'shoot': {
      if (state.phase !== 'aiming') {
        return { state: prevState, ok: false, error: 'Chưa thể đánh bi lúc này!' };
      }
      if (state.currentPlayerIndex !== actorIdx) {
        return { state: prevState, ok: false, error: 'Chưa tới lượt đánh của bạn!' };
      }
      if (!Number.isFinite(action.angleRad) || !Number.isFinite(action.power)) {
        return { state: prevState, ok: false, error: 'Góc hoặc lực đánh không hợp lệ.' };
      }

      const ownGroupBefore = actor.group;
      const ownRemainingBefore = ownGroupBefore
        ? state.balls.filter((b) => b.group === ownGroupBefore && !b.pocketed).length
        : 7;

      const sim = simulateBilliardsShot(state.balls, action.angleRad, action.power);
      state.balls = sim.balls;
      state.shotCount += 1;

      const eightPocketed = sim.pocketedIds.includes(8);
      let foulReason: string | null = null;

      if (sim.cueScratched) {
        foulReason = 'Rớt bi cái (Scratch)!';
      } else if (sim.firstHitBallId === null) {
        foulReason = 'Đánh hụt không chạm bi nào!';
      } else if (ownGroupBefore) {
        const hitGroup = getBallGroup(sim.firstHitBallId);
        if (ownRemainingBefore > 0 && hitGroup !== ownGroupBefore) {
          foulReason = 'Chạm sai nhóm bi mục tiêu!';
        } else if (ownRemainingBefore === 0 && hitGroup !== 'eight') {
          foulReason = 'Phải chạm bi số 8 trước!';
        }
      }

      state.lastShot = {
        shooterId: actor.id,
        angleRad: action.angleRad,
        power: Math.max(0.1, Math.min(1, action.power)),
        pocketedIds: sim.pocketedIds,
        firstHitBallId: sim.firstHitBallId,
        cueScratched: sim.cueScratched,
        foulReason,
        cuePath: sim.cuePath,
      };

      // 1. Check 8-Ball Win / Immediate Loss!
      if (eightPocketed) {
        const legalEightWin = ownGroupBefore !== null && ownRemainingBefore === 0 && !foulReason;
        state.phase = 'game_over';
        if (legalEightWin) {
          state.winnerId = actor.id;
          state.scores[actor.id] = (state.scores[actor.id] ?? 0) + 1;
          state.winReason = `🏆 ${actor.name} đưa bi số 8 vào lỗ chuẩn xác và giành chiến thắng!`;
        } else {
          state.winnerId = opponent.id;
          state.scores[opponent.id] = (state.scores[opponent.id] ?? 0) + 1;
          state.winReason = foulReason
            ? `💥 ${actor.name} phạm lỗi khi đưa bi 8 vào lỗ (${foulReason}) — ${opponent.name} thắng!`
            : `💥 ${actor.name} đưa bi số 8 vào lỗ quá sớm — ${opponent.name} thắng!`;
        }
        updatePocketedCounts(state);
        state.lastEvent = state.winReason;
        addLog(state, '🎱', state.winReason, rng, state.winnerId);
        return { state, ok: true };
      }

      // 2. Respot cue ball if scratched
      if (sim.cueScratched) {
        const cue = state.balls.find((b) => b.id === 0)!;
        const safe = findSafeCuePlacement(state.balls, 250, TABLE_HEIGHT / 2);
        cue.x = safe.x;
        cue.y = safe.y;
        cue.pocketed = false;
      }

      // 3. Assign Solid / Stripe groups on open table (if legal pocket, non-break or any legal shot)
      const objectPocketed = sim.pocketedIds.filter((id) => id !== 8);
      if (!foulReason && !actor.group && objectPocketed.length > 0) {
        const firstGroup = getBallGroup(objectPocketed[0]);
        if (firstGroup === 'solid' || firstGroup === 'stripe') {
          actor.group = firstGroup;
          opponent.group = firstGroup === 'solid' ? 'stripe' : 'solid';
          addLog(
            state,
            '🎯',
            `${actor.name} nhận bi ${firstGroup === 'solid' ? 'Trơn (1–7)' : 'Sọc (9–15)'}!`,
            rng,
            actor.id
          );
        }
      }

      updatePocketedCounts(state);

      // 4. Foul -> opponent gets Ball-In-Hand!
      if (foulReason) {
        state.currentPlayerIndex = 1 - actorIdx;
        state.phase = 'ball_in_hand';
        state.lastEvent = `⚠️ Lỗi: ${foulReason} ${opponent.name} được đặt bi tự do!`;
        addLog(state, '⚠️', state.lastEvent, rng, actor.id);
        return { state, ok: true };
      }

      // 5. Check whether shooter pocketed at least one legal target ball to keep turn
      const pocketedOwn = objectPocketed.some((id) => {
        const g = getBallGroup(id);
        return actor.group ? g === actor.group : g === 'solid' || g === 'stripe';
      });

      if (pocketedOwn) {
        state.phase = 'aiming';
        state.lastEvent = `🔥 ${actor.name} vào lỗ bi #${objectPocketed.join(', #')} — được đánh tiếp!`;
        addLog(state, '🔥', state.lastEvent, rng, actor.id);
      } else {
        state.currentPlayerIndex = 1 - actorIdx;
        state.phase = 'aiming';
        state.lastEvent = `${actor.name} đánh không vào lỗ — tới lượt ${opponent.name}.`;
      }

      return { state, ok: true };
    }

    case 'next_round': {
      const nextStarter = 1 - state.startingPlayerIndex;
      state.roundNumber += 1;
      state.startingPlayerIndex = nextStarter;
      state.currentPlayerIndex = nextStarter;
      state.phase = 'aiming';
      state.balls = createInitialBilliardsRack();
      state.shotCount = 0;
      state.lastShot = null;
      state.winnerId = null;
      state.winReason = null;
      for (const p of state.players) {
        p.group = null;
        p.pocketedCount = 0;
      }
      state.lastEvent = `🎱 Ván ${state.roundNumber}: ${state.players[nextStarter].name} đề-pa!`;
      addLog(state, '🔄', state.lastEvent, rng, state.players[nextStarter].id);
      return { state, ok: true };
    }

    case 'reset_game': {
      state.roundNumber = 1;
      state.startingPlayerIndex = 0;
      state.currentPlayerIndex = 0;
      state.phase = 'aiming';
      state.balls = createInitialBilliardsRack();
      state.shotCount = 0;
      state.lastShot = null;
      state.winnerId = null;
      state.winReason = null;
      state.scores = { [state.players[0].id]: 0, [state.players[1].id]: 0 };
      state.logs = [];
      for (const p of state.players) {
        p.group = null;
        p.pocketedCount = 0;
      }
      state.lastEvent = `🎱 Làm mới bàn Bi-a 8 Bi! ${state.players[0].name} đề-pa.`;
      addLog(state, '🎱', state.lastEvent, rng, state.players[0].id);
      return { state, ok: true };
    }

    default:
      return { state: prevState, ok: false, error: 'Hành động không hợp lệ.' };
  }
}
