// Harbor Cup — match state machine: clock, score, kickoff, goal, full time.
// Pure logic over plain state; no DOM, no canvas.
import { MATCH_SECONDS, FORMATION, pitchPoint, SPEED } from './config.js';
import { createBall, dribble, stepBall, tryTrap, tackleCheck, clampToPitch } from './physics.js';

export function createPlayer(team, role, num, fx, fy) {
  const spot = pitchPoint(team === 'blue' ? fx : 1 - fx, fy);
  return {
    team, role, num, x: spot.x, y: spot.y, vx: 0, vy: 0,
    faceX: team === 'blue' ? 1 : -1, faceY: 0,
    stamina: 100, sprinting: false,
    homeX: spot.x, homeY: spot.y,
  };
}

export function createState() {
  const players = [];
  for (const [role, num, fx, fy] of FORMATION) {
    players.push(createPlayer('blue', role, num, fx, fy));
    players.push(createPlayer('red', role, num, fx, fy));
  }
  const state = {
    phase: 'kickoff', // kickoff | play | goal | fulltime
    phaseT: 0, // seconds spent in the current phase
    clock: MATCH_SECONDS,
    score: { blue: 0, red: 0 },
    ball: createBall(),
    players,
    possession: null, // the player holding the ball, or null
    activeIndex: 4, // blue FW starts as the active player
    banner: null, // { text, sub, t }
    cheer: 0, // 0..1 crowd excitement, decays over time
    lastScorer: null,
    result: null, // full-time result text
  };
  resetKickoff(state, 'blue'); // blue kicks off first
  return state;
}

export function teamPlayers(state, team) {
  return state.players.filter((p) => p.team === team);
}
export function opponentsOf(state, team) {
  return state.players.filter((p) => p.team !== team);
}

export function resetKickoff(state, kickingTeam) {
  for (const p of state.players) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
    p.faceX = p.team === 'blue' ? 1 : -1; p.faceY = 0;
  }
  state.ball = createBall();
  const fw = teamPlayers(state, kickingTeam).find((p) => p.role === 'FW');
  state.possession = fw ?? null;
  if (fw) dribble(state.ball, fw);
  state.activeIndex = state.players.indexOf(
    teamPlayers(state, 'blue').find((p) => p.role === 'FW'),
  );
  state.phase = 'kickoff';
  state.phaseT = 0;
}

export function scoreGoal(state, team) {
  state.score[team] += 1;
  state.lastScorer = team;
  state.possession = null;
  state.ball.vx = 0; state.ball.vy = 0;
  state.cheer = 1;
  state.banner = {
    text: 'GOAL!',
    sub: team === 'blue' ? 'Azure Harbor FC scores!' : 'Crimson Ember Rovers scores!',
    t: 0,
  };
  state.phase = 'goal';
  state.phaseT = 0;
}

export function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function finalResult(state) {
  const { blue, red } = state.score;
  if (blue > red) return 'Azure Harbor FC wins!';
  if (red > blue) return 'Crimson Ember Rovers wins!';
  return "It's a draw!";
}

// One match tick. `drive` is called by main.js each frame with the active
// player's input already applied; this handles ball, clock and phases.
export function tickMatch(state, dt) {
  state.phaseT += dt;
  state.cheer = Math.max(0, state.cheer - dt * 0.25);

  if (state.phase === 'kickoff') {
    if (state.phaseT >= 1.0) { state.phase = 'play'; state.phaseT = 0; }
    return;
  }
  if (state.phase === 'goal') {
    if (state.phaseT >= 2.6) {
      state.banner = null;
      resetKickoff(state, state.lastScorer === 'blue' ? 'red' : 'blue');
    }
    return;
  }
  if (state.phase === 'fulltime') return;

  // phase === 'play'
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = 'fulltime';
    state.phaseT = 0;
    state.result = finalResult(state);
    state.banner = { text: 'FULL TIME', sub: state.result, t: 0 };
    state.possession = null;
    return;
  }

  // Ball: carried, or free and moving.
  if (state.possession) {
    const carrier = state.possession;
    dribble(state.ball, carrier);
    // An opponent brushing the carrier knocks the ball loose.
    if (tackleCheck(state.ball, carrier, opponentsOf(state, carrier.team))) {
      state.possession = null;
    }
  } else {
    const scorer = stepBall(state.ball, dt);
    if (scorer) { scoreGoal(state, scorer); return; }
    // Anyone close to a slow ball traps it.
    for (const p of state.players) {
      if (tryTrap(state.ball, p)) { state.possession = p; break; }
    }
  }
}

// Pass the ball from `from` toward a point (teammate or target).
export function passBall(state, from, tx, ty, power = SPEED.pass) {
  const dx = tx - from.x, dy = ty - from.y;
  const d = Math.hypot(dx, dy) || 1;
  state.ball.x = from.x + (dx / d) * 20;
  state.ball.y = from.y + (dy / d) * 20;
  state.ball.vx = (dx / d) * power;
  state.ball.vy = (dy / d) * power;
  state.ball.vz = 0; state.ball.z = 0;
  state.ball.trail = [];
  state.possession = null;
}

// Shoot at a point (usually the opponent goal). The ball "rises" in flight.
export function shootBall(state, from, tx, ty) {
  passBall(state, from, tx, ty, SPEED.shoot);
  state.ball.vz = 55; // rising arc; render scales the ball while z > 0
}

// Nearest teammate of `player` roughly in the direction the player faces.
export function passTarget(state, player) {
  const mates = teamPlayers(state, player.team).filter((p) => p !== player);
  let best = null, bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - player.x, dy = m.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const facing = (dx * player.faceX + dy * player.faceY) / d;
    const score = facing * 2 - d / 400;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

// Auto-switch: the active blue player is the one nearest the ball.
export function updateActivePlayer(state) {
  const blues = teamPlayers(state, 'blue');
  let best = blues[0], bestD = Infinity;
  for (const p of blues) {
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  state.activeIndex = state.players.indexOf(best);
}

export function activePlayer(state) { return state.players[state.activeIndex]; }
export { clampToPitch };
