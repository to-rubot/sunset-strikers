// SUNSET STRIKERS vs HARBOR WAVE — every tuning number lives here so the
// simulation, the renderer and the screenshot scenes all agree on the world.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HUD_H = 64;

export const PITCH = {
  left: 60,
  right: 1220,
  top: 84,
  bottom: 692,
  goalHalf: 74, // goal mouth spans centreY ± goalHalf
};
PITCH.centreX = (PITCH.left + PITCH.right) / 2;
PITCH.centreY = (PITCH.top + PITCH.bottom) / 2;
PITCH.goalDepth = 26;

export const MATCH_SECONDS = 120;
export const STEP = 1 / 60;
export const GOAL_CELEBRATION = 2.6;
export const KICKOFF_COUNT = 1.2;

export const BALL_R = 9;
export const PLAYER_R = 15;
export const BALL_FRICTION = 0.35; // velocity kept per second is exp(-friction*dt) style below
export const BALL_ROLL = 1.15;

export const TEAMS = [
  {
    name: 'SUNSET STRIKERS',
    short: 'SUN',
    kit: '#ff8b3d',
    kitDark: '#c85a12',
    trim: '#fff3e2',
    dir: 1, // attacks the right-hand goal
  },
  {
    name: 'HARBOR WAVE',
    short: 'WAV',
    kit: '#1fb6a6',
    kitDark: '#0d7c71',
    trim: '#e6fffa',
    dir: -1, // attacks the left-hand goal
  },
];

// Formation homes in pitch-relative coordinates (0..1 across, 0..1 down),
// written for the team attacking right; mirrored for the other side.
// Roles: GK, DF, MF, FW, FW.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50, speed: 238 },
  { role: 'DF', x: 0.24, y: 0.50, speed: 252 },
  { role: 'MF', x: 0.42, y: 0.30, speed: 268 },
  { role: 'MF', x: 0.44, y: 0.70, speed: 268 },
  { role: 'FW', x: 0.62, y: 0.50, speed: 284 },
];

export const PASS_POWER = 560;
export const SHOT_POWER = 820;
export const DRIBBLE_SPEED = 0.82;
export const SPRINT_MULT = 1.22;
export const TACKLE_RANGE = 26;
export const POSSESS_RANGE = 24;
