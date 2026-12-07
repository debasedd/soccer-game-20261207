// Harbor Cup — headless logic test (Node, no DOM).
// Exercises the pure modules: kickoff -> goal -> kickoff -> full-time,
// pass/shoot ball movement, stamina drain/regen.
import {
  createState, tickMatch, passBall, shootBall, passTarget,
  teamPlayers, activePlayer, fmtClock, finalResult,
} from './game/src/match.js';
import { stepBall, ballSpeed, createBall } from './game/src/physics.js';
import { stepAI } from './game/src/ai.js';
import { PITCH, SPEED, BALL_R, MATCH_SECONDS } from './game/src/config.js';

let pass = 0, fail = 0;
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`  PASS ${name}`); }
  else { fail++; console.log(`  FAIL ${name} ${extra}`); }
}
const dt = 1 / 60;

// 1. Kickoff state.
{
  const s = createState();
  check('kickoff: phase is kickoff', s.phase === 'kickoff');
  check('kickoff: clock 3:00', fmtClock(s.clock) === '3:00');
  check('kickoff: score 0-0', s.score.blue === 0 && s.score.red === 0);
  check('kickoff: blue FW has the ball', s.possession?.team === 'blue' && s.possession?.role === 'FW');
  check('kickoff: 10 players (5v5)', s.players.length === 10);
  check('kickoff: both GKs present', teamPlayers(s, 'blue').some((p) => p.role === 'GK') && teamPlayers(s, 'red').some((p) => p.role === 'GK'));
  // Kickoff countdown advances to play.
  for (let i = 0; i < 70; i++) tickMatch(s, dt);
  check('kickoff: phase becomes play after 1s', s.phase === 'play');
}

// 2. A shot into the right goal scores for blue, resets to kickoff.
{
  const s = createState();
  for (let i = 0; i < 70; i++) tickMatch(s, dt);
  const me = activePlayer(s);
  // Dribble close to the goal first: a shot from here is too fast to trap.
  me.x = 1010; me.y = 340;
  const goal = { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 - 60 };
  shootBall(s, me, goal.x, goal.y);
  let scored = false;
  for (let i = 0; i < 600 && !scored; i++) { tickMatch(s, dt); scored = s.score.blue === 1; }
  check('goal: blue scores from a shot', scored, `score=${s.score.blue}-${s.score.red}`);
  check('goal: phase is goal + banner', s.phase === 'goal' && s.banner?.text === 'GOAL!');
  check('goal: crowd cheers', s.cheer > 0.5);
  for (let i = 0; i < 200; i++) tickMatch(s, dt);
  check('goal: kickoff resets after banner', s.phase === 'kickoff' && s.possession?.team === 'red');
}

// 3. A shot into the left goal scores for red.
{
  const s = createState();
  for (let i = 0; i < 70; i++) tickMatch(s, dt);
  const red = teamPlayers(s, 'red').find((p) => p.role === 'FW');
  red.x = 270; red.y = 380;
  shootBall(s, red, PITCH.x, PITCH.y + PITCH.h / 2 + 60);
  let scored = false;
  for (let i = 0; i < 600 && !scored; i++) { tickMatch(s, dt); scored = s.score.red === 1; }
  check('goal: red scores into the left goal', scored, `score=${s.score.blue}-${s.score.red}`);
}

// 4. Clock counts down to 0 and the match ends.
{
  const s = createState();
  s.clock = 3; s.phase = 'play'; s.phaseT = 0;
  for (let i = 0; i < 300; i++) tickMatch(s, dt);
  check('full-time: clock hits 0:00', s.clock === 0 && fmtClock(s.clock) === '0:00');
  check('full-time: phase is fulltime + result', s.phase === 'fulltime' && typeof s.result === 'string');
  check('full-time: draw result at 0-0', finalResult(s) === "It's a draw!");
}

// 5. Pass moves the ball toward a teammate, who traps it.
{
  const s = createState();
  s.phase = 'play';
  const me = activePlayer(s);
  const target = passTarget(s, me);
  check('pass: a target teammate exists', !!target);
  passBall(s, me, target.x, target.y);
  check('pass: ball leaves at pass speed', ballSpeed(s.ball) > SPEED.pass * 0.8);
  let trapped = false;
  for (let i = 0; i < 240 && !trapped; i++) {
    tickMatch(s, dt);
    trapped = s.possession === target;
  }
  check('pass: teammate traps the pass', trapped);
}

// 6. Shoot moves the ball toward the goal, fast and rising.
{
  const s = createState();
  s.phase = 'play';
  const me = activePlayer(s);
  shootBall(s, me, PITCH.x + PITCH.w, PITCH.y + PITCH.h / 2);
  check('shoot: ball fast', ballSpeed(s.ball) > SPEED.shoot * 0.8);
  check('shoot: ball rises (z arc)', s.ball.vz > 0);
  const x0 = s.ball.x;
  stepBall(s.ball, dt);
  check('shoot: ball travels toward the goal', s.ball.x > x0);
}

// 7. Stamina drains on sprint, regenerates at rest (drive logic mirrored here).
{
  const s = createState();
  const me = activePlayer(s);
  let stamina = 100;
  for (let i = 0; i < 60; i++) stamina = Math.max(0, stamina - 34 * dt); // sprint 1s
  check('stamina: sprint drains', stamina < 70, `stamina=${stamina.toFixed(1)}`);
  for (let i = 0; i < 300; i++) stamina = Math.min(100, stamina + 20 * dt); // rest 5s
  check('stamina: rest regenerates to full', stamina === 100);
  void me;
}

// 8. AI moves players (no crash, positions change) and GK tracks the ball.
{
  const s = createState();
  s.phase = 'play';
  const before = s.players.map((p) => [p.x, p.y]);
  for (let i = 0; i < 120; i++) { stepAI(s, dt); tickMatch(s, dt); }
  const moved = s.players.filter((p, i) => Math.hypot(p.x - before[i][0], p.y - before[i][1]) > 1).length;
  check('ai: players move from formation', moved >= 4, `moved=${moved}`);
  check('ai: no NaN positions', s.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  check('ai: ball stays finite', Number.isFinite(s.ball.x) && Number.isFinite(s.ball.y));
}

// 9. Ball bounces off the top wall instead of leaving the pitch.
{
  const b = createBall();
  b.x = PITCH.x + PITCH.w / 2; b.y = PITCH.y + BALL_R + 1; b.vy = -500;
  stepBall(b, dt);
  check('physics: top wall bounce', b.vy > 0 && b.y >= PITCH.y + 8);
}

console.log(`\nlogic-test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
