// Harbor Cup — team AI: teammate shape, opponent pressing, goalkeepers.
// Moves every player except the human-controlled active blue player.
import { PITCH, SPEED, goalCenter } from './config.js';
import { moveToward, clampToPitch } from './physics.js';
import { teamPlayers } from './match.js';

function nearestTo(players, x, y) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Goalkeeper: hold the line in front of the defended goal, tracking the ball.
function goalkeeperSpot(state, gk) {
  const lineX = gk.team === 'blue'
    ? PITCH.x + 26
    : PITCH.x + PITCH.w - 26;
  const ballY = state.ball.y;
  const cy = PITCH.y + PITCH.h / 2;
  const ty = cy + Math.max(-64, Math.min(64, (ballY - cy) * 0.45));
  return { x: lineX, y: ty };
}

function stepBlueTeammate(state, p, dt) {
  const ball = state.ball;
  const carrier = state.possession;
  if (carrier === p) return; // human drives the carrier (or AI if not active)
  // Spread out: home spot shifted toward the ball, so lanes stay open.
  const shiftX = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.18;
  const shiftY = (ball.y - (PITCH.y + PITCH.h / 2)) * 0.22;
  let tx = p.homeX + shiftX, ty = p.homeY + shiftY;
  // If a teammate has the ball, push up-field to offer a lane.
  if (carrier && carrier.team === 'blue') {
    tx += 60;
    // Winger-ish: drift wide so the pass has somewhere to go.
    if (p.role === 'DF') ty += (p.homeY < PITCH.y + PITCH.h / 2 ? -46 : 46);
  }
  // If the ball is loose nearby, go and get it.
  if (!carrier && Math.hypot(p.x - ball.x, p.y - ball.y) < 190) {
    tx = ball.x; ty = ball.y;
  }
  moveToward(p, tx, ty, SPEED.ai, dt);
  clampToPitch(p);
}

function stepRed(state, p, dt) {
  const ball = state.ball;
  const carrier = state.possession;
  if (p.role === 'GK') {
    const s = goalkeeperSpot(state, p);
    moveToward(p, s.x, s.y, SPEED.gk, dt);
    clampToPitch(p);
    return;
  }
  if (carrier && carrier.team === 'red') {
    if (carrier === p) {
      // Dribble at the blue goal, steering around the nearest blue player.
      const goal = goalCenter('red');
      let tx = goal.x, ty = goal.y;
      const blocker = nearestTo(teamPlayers(state, 'blue'), p.x, p.y);
      if (blocker && Math.hypot(blocker.x - p.x, blocker.y - p.y) < 90) {
        ty += blocker.y < p.y ? 90 : -90;
      }
      moveToward(p, tx, ty, SPEED.dribble, dt);
      // Shoot when close enough to the blue goal.
      if (Math.hypot(goal.x - p.x, goal.y - p.y) < 330) {
        const gy = goal.y + (Math.random() - 0.5) * 90;
        // shootBall is imported lazily by main through match; here we set the
        // ball directly so ai.js stays free of match's pass helpers.
        state.ball.x = p.x - 20; state.ball.y = p.y;
        state.ball.vx = -SPEED.shoot; state.ball.vy = (gy - p.y) / 330 * SPEED.shoot * 0.4;
        state.ball.vz = 55; state.ball.z = 0; state.ball.trail = [];
        state.possession = null;
      }
    } else {
      // Attackers make runs ahead of the carrier; defenders hold shape.
      const ahead = p.role === 'FW' || p.role === 'MF'
        ? { x: PITCH.x + 130, y: p.homeY + (ball.y - p.homeY) * 0.3 }
        : { x: p.homeX + 40, y: p.homeY };
      moveToward(p, ahead.x, ahead.y, SPEED.ai, dt);
    }
    clampToPitch(p);
    return;
  }
  // Blue has the ball (or it is loose): press it.
  const reds = teamPlayers(state, 'red').filter((r) => r.role !== 'GK');
  const pressers = [...reds]
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))
    .slice(0, 2);
  if (pressers.includes(p)) {
    // Chase the carrier / the ball, cutting off the lane to the blue goal.
    const tx = ball.x + (carrier ? (ball.x - (PITCH.x + PITCH.w)) * 0.04 : 0);
    moveToward(p, tx, ball.y, SPEED.ai + 14, dt);
  } else {
    // Mark the nearest blue outfield player, goal-side.
    const blues = teamPlayers(state, 'blue').filter((b) => b.role !== 'GK');
    const mark = nearestTo(blues, p.homeX, p.homeY) ?? blues[0];
    const mx = mark.x + (PITCH.x - mark.x) * 0.12;
    moveToward(p, mx, mark.y, SPEED.ai, dt);
  }
  clampToPitch(p);
}

// Blue goalkeeper is AI too (the human never controls the GK).
function stepBlueGk(state, p, dt) {
  const s = goalkeeperSpot(state, p);
  moveToward(p, s.x, s.y, SPEED.gk, dt);
  clampToPitch(p);
}

export function stepAI(state, dt) {
  const active = state.players[state.activeIndex];
  for (const p of state.players) {
    if (p === active) continue;
    if (p.team === 'blue' && p.role === 'GK') { stepBlueGk(state, p, dt); continue; }
    if (p.team === 'blue') { stepBlueTeammate(state, p, dt); continue; }
    stepRed(state, p, dt);
  }
}
