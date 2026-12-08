// Browser entry: wires input, sound and the fixed-step match together.
// In ?shot= mode it stages one deterministic scene and holds it still so
// screenshots are exact renders of the real game.
import { STEP, VIEW_H, VIEW_W } from './config.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Match, emptyInput } from './match.js';
import { render, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = params.get('shot');
const match = new Match(seed);
const sound = new Sound();
const input = new Input(canvas);

let screen = SCREEN_TITLE;
if (shotName) {
  const staged = stageShot(shotName, match);
  screen = staged.screen;
  render(ctx, match, screen, { x: 1010, y: 300 });
  status.textContent = `screenshot scene ${shotName}`;
} else {
  let started = false;
  let accumulator = 0;
  let last = performance.now();

  const startMatch = () => {
    if (!started) {
      started = true;
      screen = SCREEN_PLAY;
      sound.unlock();
      sound.whistle(false);
    } else if (match.phase === 'fulltime') {
      match.resetMatch();
      screen = SCREEN_PLAY;
      sound.unlock();
    }
  };
  canvas.addEventListener('mousedown', startMatch);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' || e.code === 'Space') startMatch();
    else if (!started && input.anyKey) startMatch();
  });

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (started && match.phase !== 'fulltime') {
      accumulator += dt;
      while (accumulator >= STEP) {
        const isCarrier = match.ball.owner === match.controlled;
        const human = input.frame(match.controlledPlayer(), isCarrier);
        const events = match.step(STEP, human);
        if (events.length) sound.play(events);
        accumulator -= STEP;
      }
    } else {
      // Title / full-time backdrop: keep the world gently idling.
      match.idlePlayers(dt);
      input.frame(match.controlledPlayer(), false);
    }
    if (match.phase === 'fulltime') screen = SCREEN_OVER;
    else if (started) screen = SCREEN_PLAY;
    render(ctx, match, screen, input.mouse);
    status.textContent = `Sunset ${match.score[0]} Wave ${match.score[1]}, phase ${match.phase}`;
    requestAnimationFrame(frame);
  }
  render(ctx, match, screen, input.mouse);
  requestAnimationFrame(frame);
}

void emptyInput;
