// Staged screenshot scenes for ?shot=start|play|chase|end.
// Each scene first plays the real simulation forward with the autopilot
// (so positions are genuine match positions), then sets the score and
// clock the scene tells, and tidies the ball carrier into the action.
import { PITCH, STEP } from './config.js';
import { autopilotInput } from './match.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function playSeconds(match, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    match.step(STEP, autopilotInput(match));
    if (match.phase === 'fulltime') break;
  }
  // Scenes are staged from live play: if the sim is mid-celebration or
  // waiting for kickoff, settle it back into open play.
  if (match.phase !== 'play') {
    match.phase = 'play';
    match.phaseT = 0;
  }
}

function place(match, idx, x, y, face) {
  const p = match.players[idx];
  p.x = x;
  p.y = y;
  if (face !== undefined) p.face = face;
}

export function stageShot(name, match) {
  match.resetMatch();
  match.phase = 'play';
  match.phaseT = 0;

  if (name === 'start') {
    // Teams lined up on their formation spots, ball on the centre spot.
    match.clock = 0;
    match.score = [0, 0];
    return { screen: SCREEN_TITLE };
  }

  if (name === 'chase') {
    playSeconds(match, 46);
    match.score = [1, 1];
    match.clock = 98;
    match.shots = [4, 5];
    // Wave break down the left: their FW carries toward the Sunset goal,
    // two Strikers chase back, the Sunset keeper is set on his line.
    const waveFw = match.players[9];
    match.ball.owner = 9;
    place(match, 9, 300, 330, Math.PI);
    place(match, 8, 420, 250, Math.PI);
    place(match, 7, 470, 470, Math.PI);
    place(match, 4, 210, 300, 0);
    place(match, 3, 250, 430, 0);
    place(match, 2, 430, 380, 0);
    place(match, 0, 84, 360, 0);
    match.controlled = 4;
    match.ball.x = waveFw.x - 22;
    match.ball.y = waveFw.y;
    return { screen: SCREEN_PLAY };
  }

  if (name === 'end') {
    playSeconds(match, 30);
    match.score = [2, 1];
    match.clock = 120;
    match.shots = [6, 4];
    match.phase = 'fulltime';
    return { screen: SCREEN_OVER };
  }

  // Default: 'play' — the cover. Sunset attack the right-hand goal:
  // the controlled FW dribbles at the Wave box with runners either side.
  playSeconds(match, 24);
  match.score = [1, 0];
  match.clock = 47;
  match.shots = [3, 1];
  const fw = match.players[4];
  match.ball.owner = 4;
  place(match, 4, 905, 388, 0);
  place(match, 3, 760, 250, 0.3);
  place(match, 2, 735, 520, -0.3);
  place(match, 1, 520, 388, 0);
  place(match, 0, 84, 388, 0);
  place(match, 9, 1010, 330, Math.PI);
  place(match, 8, 1005, 470, Math.PI);
  place(match, 7, 880, 560, Math.PI);
  place(match, 6, 700, 388, Math.PI);
  place(match, 5, 1196, 372, Math.PI);
  match.controlled = 4;
  match.ball.x = fw.x + 22;
  match.ball.y = fw.y;
  void PITCH;
  return { screen: SCREEN_PLAY };
}
