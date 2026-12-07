// Harbor Cup — game loop: input, active-player driving, AI, match, render.
// Ties the modules together; no rules live here.
import { CANVAS_W, CANVAS_H, SPEED, STAMINA, goalCenter, PITCH } from './config.js';
import { createInput, moveVector } from './input.js';
import { clampToPitch } from './physics.js';
import { createState, tickMatch, passBall, shootBall, passTarget, updateActivePlayer, activePlayer, teamPlayers } from './match.js';
import { stepAI } from './ai.js';
import { createCrowd, stepCrowd } from './crowd.js';
import { drawGame, updateScoreboard } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const state = createState();
const crowd = createCrowd();
const input = createInput(canvas);

// Space = pass (or shoot when close to the opponent goal); R = restart at full time.
input.onKey = (key, down) => {
  if (!down) return;
  if (key === ' ' && state.phase === 'play') doPassOrShoot();
  if ((key === 'r' || key === 'R') && state.phase === 'fulltime') restartMatch();
};

function restartMatch() {
  const fresh = createState();
  state.phase = fresh.phase; state.phaseT = fresh.phaseT;
  state.clock = fresh.clock; state.score = fresh.score;
  state.ball = fresh.ball; state.players = fresh.players;
  state.possession = fresh.possession; state.activeIndex = fresh.activeIndex;
  state.banner = null; state.cheer = 0; state.lastScorer = null; state.result = null;
}

function doPassOrShoot() {
  const me = activePlayer(state);
  if (state.possession !== me) return;
  const goal = goalCenter('blue');
  const distToGoal = Math.hypot(goal.x - me.x, goal.y - me.y);
  // Close to the opponent goal and facing it: shoot. Otherwise pass.
  if (distToGoal < 340) {
    const gy = goal.y + (me.y - goal.y) * 0.25;
    shootBall(state, me, goal.x, gy);
    return;
  }
  const target = passTarget(state, me);
  if (target) passBall(state, me, target.x, target.y);
}

function handleClicks() {
  while (input.clicks.length > 0) {
    const click = input.clicks.shift();
    if (state.phase !== 'play') continue;
    const me = activePlayer(state);
    if (state.possession !== me) continue;
    // Click on a teammate = pass to them.
    let mate = null;
    for (const p of teamPlayers(state, 'blue')) {
      if (p !== me && Math.hypot(p.x - click.x, p.y - click.y) < 30) { mate = p; break; }
    }
    if (mate) { passBall(state, me, mate.x, mate.y); continue; }
    // Otherwise shoot at the clicked point (toward the opponent goal).
    const goal = goalCenter('blue');
    const tx = click.x > PITCH.x + PITCH.w * 0.6 ? goal.x : click.x;
    const ty = click.x > PITCH.x + PITCH.w * 0.6 ? goal.y + (click.y - goal.y) * 0.4 : click.y;
    shootBall(state, me, tx, ty);
  }
}

// Drive the active blue player from the keyboard, with stamina.
function driveActive(dt) {
  const me = activePlayer(state);
  const mv = moveVector(input);
  const wantSprint = input.sprint && me.stamina > STAMINA.minSprint && (mv.x !== 0 || mv.y !== 0);
  me.sprinting = wantSprint;
  if (wantSprint) me.stamina = Math.max(0, me.stamina - STAMINA.drain * dt);
  else me.stamina = Math.min(STAMINA.max, me.stamina + STAMINA.regen * dt);
  const top = state.possession === me ? SPEED.dribble : wantSprint ? SPEED.sprint : SPEED.walk;
  me.vx = mv.x * top; me.vy = mv.y * top;
  me.x += me.vx * dt; me.y += me.vy * dt;
  if (mv.x !== 0 || mv.y !== 0) { me.faceX = mv.x; me.faceY = mv.y; }
  clampToPitch(me);
}

// ---- Screenshot scenes (?scene=kickoff|pass|goal|fulltime) -----------------
// Deterministic staged states so screenshots show real renders of the game.
function applyScene(name) {
  if (name === 'pass') {
    state.phase = 'play'; state.phaseT = 0; state.clock = 107; state.banner = null;
    const me = teamPlayers(state, 'blue').find((p) => p.role === 'MF');
    const fw = teamPlayers(state, 'blue').find((p) => p.role === 'FW');
    me.x = 560; me.y = 380; fw.x = 830; fw.y = 330;
    const red = teamPlayers(state, 'red').find((p) => p.role === 'MF');
    red.x = 700; red.y = 410;
    state.ball.x = 690; state.ball.y = 356; state.ball.vx = 560; state.ball.vy = -40;
    state.ball.trail = [{ x: 660, y: 361 }, { x: 630, y: 366 }, { x: 600, y: 371 }, { x: 575, y: 376 }];
    state.possession = null;
    state.activeIndex = state.players.indexOf(me);
  } else if (name === 'goal') {
    state.phase = 'goal'; state.phaseT = 0.4; state.clock = 72;
    state.score = { blue: 1, red: 0 }; state.cheer = 1;
    state.banner = { text: 'GOAL!', sub: 'Azure Harbor FC scores!', t: 0.4 };
    state.ball.x = PITCH.x + PITCH.w + 12; state.ball.y = PITCH.y + PITCH.h / 2 - 10;
    state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0;
    state.ball.trail = [{ x: 1200, y: 352 }, { x: 1150, y: 350 }, { x: 1100, y: 348 }];
    state.possession = null;
    const fw = teamPlayers(state, 'blue').find((p) => p.role === 'FW');
    fw.x = 1080; fw.y = 300;
    state.activeIndex = state.players.indexOf(fw);
  } else if (name === 'fulltime') {
    state.phase = 'fulltime'; state.phaseT = 0; state.clock = 0;
    state.score = { blue: 2, red: 1 }; state.cheer = 0.4;
    state.banner = { text: 'FULL TIME', sub: 'Azure Harbor FC wins!', t: 0 };
    state.possession = null;
    state.ball.x = PITCH.x + PITCH.w / 2; state.ball.y = PITCH.y + PITCH.h / 2;
    state.ball.vx = 0; state.ball.vy = 0;
  }
  // 'kickoff' (and anything else) keeps the default fresh state.
}

const params = new URLSearchParams(location.search);
if (params.get('scene')) applyScene(params.get('scene'));
if (params.get('autopause') === '1') {
  // Freeze the loop after the first frame (used by the screenshot driver).
  window.__paused = true;
}

// ---- Main loop -------------------------------------------------------------
let last = performance.now();
function frame(now) {
  // Clamp both ways: the first frame's timestamp can predate module eval,
  // which would otherwise make dt negative and run the clock backwards.
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  if (state.phase === 'play') {
    handleClicks();
    driveActive(dt);
    stepAI(state, dt);
    updateActivePlayer(state);
  } else {
    input.clicks.length = 0;
  }
  tickMatch(state, dt);
  stepCrowd(crowd, dt);
  drawGame(ctx, state, crowd);
  updateScoreboard(state);
  if (!window.__paused) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug handle for the screenshot driver / console-error checks.
window.__game = { state, crowd };
window.__scene = params.get('scene') || 'kickoff';
