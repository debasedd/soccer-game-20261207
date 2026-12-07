// Harbor Cup — the crowd: dots in the stands around the pitch that jump
// and cheer when a goal goes in. Deterministic layout, no randomness at run time.
import { PITCH } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#fb923c'];

export function createCrowd() {
  const rnd = mulberry32(20261207);
  const dots = [];
  // Two rows along the top and bottom stands, two columns at the ends.
  for (let row = 0; row < 2; row++) {
    for (let x = PITCH.x + 8; x < PITCH.x + PITCH.w; x += 26) {
      dots.push({
        x: x + (rnd() - 0.5) * 10,
        y: PITCH.y - 14 - row * 16 + (rnd() - 0.5) * 6,
        color: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)],
        phase: rnd() * Math.PI * 2,
      });
      dots.push({
        x: x + (rnd() - 0.5) * 10,
        y: PITCH.y + PITCH.h + 14 + row * 16 + (rnd() - 0.5) * 6,
        color: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)],
        phase: rnd() * Math.PI * 2,
      });
    }
  }
  for (let row = 0; row < 2; row++) {
    for (let y = PITCH.y + 30; y < PITCH.y + PITCH.h; y += 26) {
      dots.push({
        x: PITCH.x - 16 - row * 16 + (rnd() - 0.5) * 6,
        y: y + (rnd() - 0.5) * 10,
        color: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)],
        phase: rnd() * Math.PI * 2,
      });
      dots.push({
        x: PITCH.x + PITCH.w + 16 + row * 16 + (rnd() - 0.5) * 6,
        y: y + (rnd() - 0.5) * 10,
        color: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)],
        phase: rnd() * Math.PI * 2,
      });
    }
  }
  return { dots, time: 0 };
}

export function stepCrowd(crowd, dt) {
  crowd.time += dt;
}

// Jump height for one dot: idle bob, big cheer while excitement is high.
export function crowdJump(dot, time, cheer) {
  const idle = Math.sin(time * 2 + dot.phase) * 1.2;
  const wild = Math.abs(Math.sin(time * 9 + dot.phase)) * 12 * cheer;
  return idle - wild;
}

export function drawCrowd(ctx, crowd, cheer) {
  for (const dot of crowd.dots) {
    const jump = crowdJump(dot, crowd.time, cheer);
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + jump, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
