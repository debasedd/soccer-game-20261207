// Harbor Cup — everything drawn: pitch, goals, players, ball, banners.
// Reads state, writes pixels; no game logic lives here.
import {
  CANVAS_W, CANVAS_H, PITCH, GOAL_HALF, GOAL_DEPTH, POST_R,
  PLAYER_R, BALL_R, TEAMS, SHOT_RISE,
} from './config.js';
import { fmtClock } from './match.js';
import { drawCrowd } from './crowd.js';

function drawPitch(ctx) {
  // Grass with mowing stripes.
  ctx.fillStyle = '#2f9e44';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const stripeW = PITCH.w / 12;
  for (let i = 0; i < 12; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = '#2b8f3e';
      ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW, PITCH.h);
    }
  }
  ctx.fillStyle = '#2f9e44';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

  // Pitch boundary + markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  // Center circle + spot.
  const cx = PITCH.x + PITCH.w / 2, cy = PITCH.y + PITCH.h / 2;
  ctx.beginPath(); ctx.arc(cx, cy, 92, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes + arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? x0 : x0 - 168, cy - 158, 168, 316,
    );
    ctx.strokeRect(
      side === 0 ? x0 : x0 - 72, cy - 96, 72, 192,
    );
    ctx.beginPath();
    ctx.arc(x0 + dir * 118, cy, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath(); ctx.arc(x0 + dir * 118, cy, 4, 0, Math.PI * 2); ctx.fill();
    // Corner arcs.
    for (const cy2 of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy2, 16, side === 0 ? (cy2 === PITCH.y ? 0 : -Math.PI / 2) : (cy2 === PITCH.y ? Math.PI / 2 : Math.PI), side === 0 ? (cy2 === PITCH.y ? Math.PI / 2 : 0) : (cy2 === PITCH.y ? Math.PI : Math.PI * 3 / 2));
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    // Net box.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(
      side === 0 ? x0 - GOAL_DEPTH : x0,
      cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2,
    );
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * (GOAL_DEPTH * i / 4), cy - GOAL_HALF);
      ctx.lineTo(x0 + dir * (GOAL_DEPTH * i / 4), cy + GOAL_HALF);
      ctx.stroke();
    }
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(side === 0 ? x0 - GOAL_DEPTH : x0, cy - GOAL_HALF + (GOAL_HALF * 2 * i / 5));
      ctx.lineTo(side === 0 ? x0 : x0 + GOAL_DEPTH, cy - GOAL_HALF + (GOAL_HALF * 2 * i / 5));
      ctx.stroke();
    }
    // Posts + crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, cy - GOAL_HALF); ctx.lineTo(x0, cy + GOAL_HALF);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    for (const py of [cy - GOAL_HALF, cy + GOAL_HALF]) {
      ctx.beginPath(); ctx.arc(x0, py, POST_R + 2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawPlayer(ctx, p, isActive, hasBall) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Shirt.
  ctx.fillStyle = team.kit;
  ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = team.trim;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * (PLAYER_R + 4), p.y + p.faceY * (PLAYER_R + 4));
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Active-player ring + ball-carrier marker.
  if (isActive) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2); ctx.stroke();
  }
  if (hasBall) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(p.x, p.y - PLAYER_R - 10, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // Stamina bar under the active player.
  if (isActive) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - 18, p.y + PLAYER_R + 8, 36, 5);
    ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.fillRect(p.x - 18, p.y + PLAYER_R + 8, 36 * (p.stamina / 100), 5);
  }
}

function drawBall(ctx, ball) {
  // Motion trail (older = fainter).
  for (let i = ball.trail.length - 1; i >= 1; i--) {
    const t = ball.trail[i];
    const a = 0.5 * (1 - i / ball.trail.length);
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(t.x, t.y, BALL_R * (1 - i / ball.trail.length * 0.4), 0, Math.PI * 2); ctx.fill();
  }
  // Ground shadow, offset while the ball is in the air.
  const lift = ball.z;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R - 1, BALL_R * (1 - lift / 90), 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself: scales up slightly as a shot rises.
  const scale = 1 + (lift / SHOT_RISE) * 0.35;
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ball.x, by, BALL_R * scale, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath(); ctx.arc(ball.x, by, 2.6 * scale, 0, Math.PI * 2); ctx.fill();
}

function drawBanner(ctx, banner) {
  if (!banner) return;
  const cx = CANVAS_W / 2, cy = CANVAS_H / 2 - 30;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - 330, cy - 64, 660, 128);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.strokeRect(cx - 330, cy - 64, 660, 128);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(banner.text, cx, cy - 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(banner.sub, cx, cy + 36);
}

function drawHint(ctx, state) {
  if (state.phase !== 'kickoff') return;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(CANVAS_W / 2 - 330, CANVAS_H - 44, 660, 30);
  ctx.fillStyle = '#fff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('WASD / arrows move  •  Space pass (shoot near goal)  •  Shift sprint  •  Click a teammate to pass, click to shoot', CANVAS_W / 2, CANVAS_H - 29);
}

// The DOM scoreboard above the canvas (updated every frame).
export function updateScoreboard(state) {
  const el = document.getElementById('scoreboard');
  if (!el) return;
  const clock = fmtClock(state.clock);
  const phase = state.phase === 'fulltime' ? 'FULL TIME'
    : state.phase === 'goal' ? 'GOAL!'
    : state.phase === 'kickoff' ? 'KICK-OFF' : 'LIVE';
  el.innerHTML =
    `<span class="team blue">${TEAMS.blue.name}</span>` +
    `<span class="score">${state.score.blue} – ${state.score.red}</span>` +
    `<span class="team red">${TEAMS.red.name}</span>` +
    `<span class="clock">${clock}</span>` +
    `<span class="phase">${phase}</span>`;
}

export function drawGame(ctx, state, crowd) {
  drawPitch(ctx);
  drawCrowd(ctx, crowd, state.cheer);
  drawGoals(ctx);
  const active = state.players[state.activeIndex];
  for (const p of state.players) {
    drawPlayer(ctx, p, p === active, state.possession === p);
  }
  drawBall(ctx, state.ball);
  drawBanner(ctx, state.banner);
  drawHint(ctx, state);
}
