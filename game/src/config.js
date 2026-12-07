// Harbor Cup — pitch, teams and tuning constants. One job: numbers, no logic.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Pitch rect inside the canvas (stands/crowd live in the margin around it).
export const PITCH = { x: 56, y: 36, w: 1168, h: 648 };
export const GOAL_HALF = 78; // goal mouth half-height (mouth is 156px tall)
export const GOAL_DEPTH = 30; // net depth drawn outside the pitch
export const POST_R = 5;

export const MATCH_SECONDS = 180; // 3-minute match
export const PLAYER_R = 13;
export const BALL_R = 8;

export const SPEED = {
  walk: 178, // px/s, active player
  sprint: 258, // px/s while Shift is held
  ai: 168, // AI outfield top speed
  gk: 200, // goalkeeper shuffle speed
  dribble: 150, // ball carrier top speed
  pass: 560, // pass ball speed
  shoot: 760, // shot ball speed
};

export const STAMINA = { max: 100, drain: 34, regen: 20, minSprint: 12 };

export const BALL_FRICTION = 1.15; // exponential damping per second
export const BALL_STOP = 12; // below this speed the ball is "still"
export const TRAP_SPEED = 340; // ball slower than this can be trapped
export const POSSESSION_R = 22; // pick the ball up inside this radius
export const TACKLE_R = 19; // opponent this close knocks the ball loose
export const SHOT_RISE = 30; // peak visual height of a shot (px)

export const TEAMS = {
  blue: { name: 'Azure Harbor FC', short: 'AZURE', color: '#2563eb', dark: '#1e40af', kit: '#3b82f6', trim: '#ffffff' },
  red: { name: 'Crimson Ember Rovers', short: 'CRIMSON', color: '#dc2626', dark: '#991b1b', kit: '#ef4444', trim: '#ffffff' },
};

// Formation spots as fractions of the pitch (blue attacks +x, red is mirrored).
// [role, number, fx, fy]
export const FORMATION = [
  ['GK', 1, 0.05, 0.50],
  ['DF', 2, 0.24, 0.26],
  ['DF', 3, 0.24, 0.74],
  ['MF', 4, 0.46, 0.50],
  ['FW', 5, 0.62, 0.50],
];

export function pitchPoint(fx, fy) {
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + fy * PITCH.h };
}
export function goalCenter(team) {
  // The goal a team ATTACKS: blue attacks the right goal, red the left.
  const x = team === 'blue' ? PITCH.x + PITCH.w : PITCH.x;
  return { x, y: PITCH.y + PITCH.h / 2 };
}
export function goalMouth(team) {
  // The goal a team DEFENDS (its own net).
  const x = team === 'blue' ? PITCH.x : PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  return { x, top: cy - GOAL_HALF, bottom: cy + GOAL_HALF, cy };
}
