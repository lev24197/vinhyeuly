import {
  MINI_SOCCER_CENTER_Y,
  type MiniSoccerAction,
  type MiniSoccerDifficulty,
  type MiniSoccerFrame,
  type MiniSoccerInput,
  type MiniSoccerSide,
  type MiniSoccerState,
} from './types.js';

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function getMiniSoccerBotSpeedScale(difficulty: MiniSoccerDifficulty = 'normal'): number {
  switch (difficulty) {
    case 'easy':
      return 0.76;
    case 'hard':
      return 1.06;
    case 'normal':
    default:
      return 0.92;
  }
}

/**
 * Smart 60fps Mini Soccer AI:
 * - Defends goal cleanly when ball threatens own penalty box (never self-goals).
 * - Angles behind the ball along the strike line toward the opponent's goal mouth.
 * - Fires a Dash Power Kick when aligned for a clean shot or urgent goal-line clear!
 */
export function computeMiniSoccerBotMove(
  frame: MiniSoccerFrame,
  side: MiniSoccerSide = 'right',
  difficulty: MiniSoccerDifficulty = 'normal'
): MiniSoccerInput {
  const me = side === 'left' ? frame.leftPlayer : frame.rightPlayer;
  const ball = frame.ball;
  const attackDir = side === 'left' ? 1 : -1;
  const ownGoalX = side === 'left' ? 32 : frame.width - 32;
  const oppGoalX = side === 'left' ? frame.width - 10 : 10;

  // Short lookahead so Bot intercepts rolling balls smoothly
  const lookahead = difficulty === 'hard' ? 0.22 : difficulty === 'normal' ? 0.14 : 0.06;
  const predBallX = clamp(ball.x + ball.vx * lookahead, 26, frame.width - 26);
  const predBallY = clamp(ball.y + ball.vy * lookahead, 26, frame.height - 26);

  // Check if ball is dangerously behind us (between us and our own goal)
  const ballBehindMe = side === 'left' ? predBallX < me.x - 10 : predBallX > me.x + 10;
  const ballThreateningOwnGoal =
    side === 'left'
      ? predBallX < frame.width * 0.34 && (ball.vx < -40 || predBallX < 180)
      : predBallX > frame.width * 0.66 && (ball.vx > 40 || predBallX > frame.width - 180);

  // Detour to grab nearby Heart Speedup powerup if safe
  if (frame.powerup && !ballThreateningOwnGoal) {
    const distToPowerup = Math.hypot(frame.powerup.x - me.x, frame.powerup.y - me.y);
    const distToBall = Math.hypot(predBallX - me.x, predBallY - me.y);
    if (distToPowerup < 145 && distToPowerup < distToBall * 0.85) {
      return {
        targetX: frame.powerup.x,
        targetY: frame.powerup.y,
        dash: false,
      };
    }
  }

  // Defensive recovery: swing wide around the ball to avoid kicking toward own goal
  if (ballBehindMe) {
    const evadeY =
      predBallY < MINI_SOCCER_CENTER_Y
        ? Math.min(frame.height - 52, predBallY + 72)
        : Math.max(52, predBallY - 72);
    const recoverX = clamp(
      ownGoalX + attackDir * Math.max(36, Math.abs(predBallX - ownGoalX) * 0.52),
      44,
      frame.width - 44
    );
    return {
      targetX: recoverX,
      targetY: evadeY,
      dash: difficulty === 'hard' && ballThreateningOwnGoal && me.dashCooldown <= 0,
    };
  }

  // Aim slightly toward the open upper/lower corner of opponent's goal
  const oppPlayer = side === 'left' ? frame.rightPlayer : frame.leftPlayer;
  const aimOffsetY = oppPlayer.y > MINI_SOCCER_CENTER_Y ? -42 : 42;
  const aimGoalY = MINI_SOCCER_CENTER_Y + aimOffsetY;

  const toGoalX = oppGoalX - predBallX;
  const toGoalY = aimGoalY - predBallY;
  const toGoalDist = Math.hypot(toGoalX, toGoalY) || 1;
  const ux = toGoalX / toGoalDist;
  const uy = toGoalY / toGoalDist;

  // Position behind the ball on the shooting vector, then drive through
  const distToBall = Math.hypot(predBallX - me.x, predBallY - me.y);
  const alignedWithGoal =
    ((predBallX - me.x) * ux + (predBallY - me.y) * uy) / Math.max(1, distToBall);

  const shouldDriveThrough = distToBall < 86 && alignedWithGoal > 0.65;
  const targetX = shouldDriveThrough
    ? clamp(predBallX + ux * 24, 34, frame.width - 34)
    : clamp(predBallX - ux * 36, 36, frame.width - 36);
  const targetY = shouldDriveThrough
    ? clamp(predBallY + uy * 24, 34, frame.height - 34)
    : clamp(predBallY - uy * 36, 36, frame.height - 36);

  // Trigger Power Kick Dash when aligned for a shot on target
  const dashThreshold = difficulty === 'hard' ? 0.72 : difficulty === 'normal' ? 0.82 : 0.93;
  const shouldDash =
    me.dashCooldown <= 0 &&
    distToBall < 76 &&
    alignedWithGoal > dashThreshold &&
    (difficulty !== 'easy' || toGoalDist < 420);

  return {
    targetX,
    targetY,
    dash: shouldDash,
  };
}

/**
 * State-level Bot action driver:
 * - Resumes from `'goal_pause'` via `NEXT_KICKOFF` automatically.
 * - During live Human-vs-Bot play (`phase === 'playing'`), returns `null` because the 60fps Canvas drives Bot movement smoothly.
 * - During pure Bot-vs-Bot stress simulations (`every player isBot`), simulates goals cleanly to `game_over` with 0 stalls!
 */
export function getNextMiniSoccerBotAction(state: MiniSoccerState): MiniSoccerAction | null {
  if (state.phase === 'game_over') {
    return null;
  }

  const botPlayer = state.players.find((p) => p.isBot);
  if (!botPlayer) {
    return null;
  }

  if (state.phase === 'goal_pause') {
    return { type: 'NEXT_KICKOFF', playerId: botPlayer.id };
  }

  if (!state.players.every((p) => p.isBot)) {
    return null;
  }

  const totalGoals = state.players.reduce((sum, p) => sum + p.goals, 0);
  const scorerSide: MiniSoccerSide = (totalGoals + state.roundNumber) % 3 === 0 ? 'right' : 'left';
  return {
    type: 'SCORE_GOAL',
    playerId: state.players[0].id,
    scorerSide,
  };
}
