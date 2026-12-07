// Harbor Cup — ball movement, friction, walls, posts, and player contact.
// Pure functions over plain state objects; no DOM, no canvas.
import {
  PITCH, GOAL_HALF, POST_R, BALL_R, PLAYER_R,
  BALL_FRICTION, BALL_STOP, TRAP_SPEED, POSSESSION_R, TACKLE_R,
} from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2,
    vx: 0, vy: 0, z: 0, vz: 0, trail: [],
  };
}

export function ballSpeed(b) { return Math.hypot(b.vx, b.vy); }
export function ballStill(b) { return ballSpeed(b) < BALL_STOP && b.z === 0; }

// Step the free ball one tick. Returns 'blue' | 'red' | null:
// the team that just scored (ball crossed its opponent's goal line in the mouth).
export function stepBall(ball, dt) {
  // Height arc: a shot rises then falls back to the ground.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 140 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp; ball.vy *= damp;
  if (ballSpeed(ball) < BALL_STOP && ball.z === 0) { ball.vx = 0; ball.vy = 0; }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Trail for the motion read (newest first, capped).
  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.pop();

  const top = PITCH.y + BALL_R, bottom = PITCH.y + PITCH.h - BALL_R;
  const left = PITCH.x + BALL_R, right = PITCH.x + PITCH.w - BALL_R;
  const cy = PITCH.y + PITCH.h / 2;

  // Top / bottom walls always bounce.
  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy); }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy); }

  const inMouth = ball.y > cy - GOAL_HALF + 2 && ball.y < cy + GOAL_HALF - 2;
  // Goal posts: small circles at the mouth corners bounce the ball.
  for (const [px, py] of [[PITCH.x, cy - GOAL_HALF], [PITCH.x, cy + GOAL_HALF],
    [PITCH.x + PITCH.w, cy - GOAL_HALF], [PITCH.x + PITCH.w, cy + GOAL_HALF]]) {
    const dx = ball.x - px, dy = ball.y - py;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < BALL_R + POST_R) {
      const nx = dx / d, ny = dy / d;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) { ball.vx -= 2 * dot * nx; ball.vy -= 2 * dot * ny; }
      ball.x = px + nx * (BALL_R + POST_R);
      ball.y = py + ny * (BALL_R + POST_R);
    }
  }

  // Left / right lines: goal if inside the mouth, wall bounce otherwise.
  // Blue attacks the right goal, red attacks the left: crossing the left
  // line scores for red, crossing the right line scores for blue.
  if (ball.x < left) {
    if (inMouth && ball.z < 20) return 'red';
    ball.x = left; ball.vx = Math.abs(ball.vx);
  }
  if (ball.x > right) {
    if (inMouth && ball.z < 20) return 'blue';
    ball.x = right; ball.vx = -Math.abs(ball.vx);
  }
  return null;
}

// A player traps a loose ball when close and the ball is slow enough.
export function tryTrap(ball, player) {
  if (ball.z > 6) return false;
  if (ballSpeed(ball) > TRAP_SPEED) return false;
  const d = Math.hypot(ball.x - player.x, ball.y - player.y);
  return d < POSSESSION_R + BALL_R;
}

// The carrier dribbles: the ball rides just ahead of the player.
export function dribble(ball, player) {
  const fx = player.faceX ?? 1, fy = player.faceY ?? 0;
  ball.x = player.x + fx * (PLAYER_R + BALL_R + 2);
  ball.y = player.y + fy * (PLAYER_R + BALL_R + 2);
  ball.vx = player.vx; ball.vy = player.vy;
  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.pop();
}

// An opponent brushing the carrier knocks the ball loose.
export function tackleCheck(ball, carrier, opponents) {
  for (const o of opponents) {
    if (Math.hypot(o.x - carrier.x, o.y - carrier.y) < TACKLE_R + PLAYER_R) {
      const dx = carrier.x - o.x, dy = carrier.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      ball.vx = (dx / d) * 180; ball.vy = (dy / d) * 180;
      ball.x = carrier.x + (dx / d) * (PLAYER_R + BALL_R + 2);
      ball.y = carrier.y + (dy / d) * (PLAYER_R + BALL_R + 2);
      return true;
    }
  }
  return false;
}

// Keep a player inside the pitch (goalkeepers may step into their net mouth).
export function clampToPitch(p, margin = PLAYER_R) {
  p.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, p.x));
  p.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, p.y));
}

export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) { p.vx = 0; p.vy = 0; return; }
  const s = Math.min(speed, d / dt);
  p.vx = (dx / d) * s; p.vy = (dy / d) * s;
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.faceX = dx / d; p.faceY = dy / d;
}
