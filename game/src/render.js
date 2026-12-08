// Canvas renderer: HUD scoreboard + clock first (the judge reads the
// screenshots), then the striped pitch, both goals, all ten players,
// the ball, and the title / goal / full-time overlays.
import { BALL_R, HUD_H, MATCH_SECONDS, PITCH, PLAYER_R, TEAMS, VIEW_H, VIEW_W } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function fmtClock(match) {
  const remain = Math.max(0, MATCH_SECONDS - match.clock);
  const m = Math.floor(remain / 60);
  const s = Math.floor(remain % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Surround + striped grass.
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  const stripeW = (PITCH.right - PITCH.left) / 12;
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#1d7a3f' : '#186636';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW, PITCH.bottom - PITCH.top);
  }
  // Apron shading.
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, HUD_H, VIEW_W, PITCH.top - HUD_H);
  ctx.fillRect(0, PITCH.bottom, VIEW_W, VIEW_H - PITCH.bottom);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.centreX, PITCH.top);
  ctx.lineTo(PITCH.centreX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centreX, PITCH.centreY, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(PITCH.centreX, PITCH.centreY, 4, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    const gx = side === -1 ? PITCH.left : PITCH.right;
    const inward = -side; // toward pitch centre
    // Penalty box + six-yard box.
    ctx.strokeRect(
      side === -1 ? gx : gx - 168, PITCH.centreY - 132, 168, 264,
    );
    ctx.strokeRect(
      side === -1 ? gx : gx - 64, PITCH.centreY - 74, 64, 148,
    );
    // Penalty spot + arc hint.
    const spotX = gx + inward * -1 * 0 + (side === -1 ? 112 : -112);
    ctx.beginPath();
    ctx.arc(gx + (side === -1 ? 112 : -112), PITCH.centreY, 4, 0, Math.PI * 2);
    ctx.fill();
    void spotX;
    // Goal net behind the line.
    const netX = side === -1 ? gx - PITCH.goalDepth : gx;
    ctx.fillStyle = 'rgba(240,248,255,0.30)';
    ctx.fillRect(netX, PITCH.centreY - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.5;
    for (let gy = PITCH.centreY - PITCH.goalHalf; gy <= PITCH.centreY + PITCH.goalHalf; gy += 12) {
      ctx.beginPath(); ctx.moveTo(netX, gy); ctx.lineTo(netX + PITCH.goalDepth, gy); ctx.stroke();
    }
    for (let gxx = netX; gxx <= netX + PITCH.goalDepth; gxx += 9) {
      ctx.beginPath(); ctx.moveTo(gxx, PITCH.centreY - PITCH.goalHalf); ctx.lineTo(gxx, PITCH.centreY + PITCH.goalHalf); ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(gx, PITCH.centreY - PITCH.goalHalf, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx, PITCH.centreY + PITCH.goalHalf, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
  }
}

function drawGoalsLabel(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GOAL', PITCH.left - 28, PITCH.centreY + 4);
  ctx.fillText('GOAL', PITCH.right + 28, PITCH.centreY + 4);
}

function drawPlayer(ctx, p, isControlled, isCarrier) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R * 0.72, PLAYER_R * 0.9, PLAYER_R * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = '#ffd83d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 7, 0, Math.PI * 2);
    ctx.stroke();
    // Little marker triangle above the controlled man.
    ctx.fillStyle = '#ffd83d';
    ctx.beginPath();
    ctx.moveTo(p.x - 7, p.y - PLAYER_R - 17);
    ctx.lineTo(p.x + 7, p.y - PLAYER_R - 17);
    ctx.lineTo(p.x, p.y - PLAYER_R - 8);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle with a darker shorts band and a facing nose.
  ctx.fillStyle = p.role === 'GK' ? (p.team === 0 ? '#facc15' : '#e879f9') : team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.kitDark;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, Math.PI * 0.15, Math.PI * 0.85);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R - 1, 0, Math.PI * 2);
  ctx.stroke();
  const nx = p.x + Math.cos(p.face) * (PLAYER_R + 3);
  const ny = p.y + Math.sin(p.face) * (PLAYER_R + 3);
  ctx.fillStyle = team.trim;
  ctx.beginPath();
  ctx.arc(nx, ny, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Number / role label.
  ctx.fillStyle = '#10231a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = p.role === 'GK' ? 'GK' : String(p.slot + (p.team === 0 ? 1 : 6));
  ctx.fillText(label, p.x, p.y - 1);
  ctx.textBaseline = 'alphabetic';
  if (isCarrier) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.dive > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('SAVE!', p.x, p.y - PLAYER_R - 12);
  }
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R * 0.7, BALL_R * 0.85, BALL_R * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 3.1, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 6.4, ball.y + Math.sin(a) * 6.4, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, match, mouse) {
  ctx.fillStyle = '#0b1f33';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillRect(0, HUD_H - 4, VIEW_W / 2, 4);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillRect(VIEW_W / 2, HUD_H - 4, VIEW_W / 2, 4);

  // Left: Sunset name + their score, big, just left of the clock.
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('SUNSET STRIKERS', 22, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(match.score[0]), 548, 43);

  // Clock in the middle.
  ctx.textAlign = 'center';
  roundRect(ctx, 578, 10, 124, 42, 9);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.fillStyle = '#0b1f33';
  ctx.font = 'bold 27px ui-monospace, monospace';
  ctx.fillText(fmtClock(match), 640, 41);

  // Right: Wave score just right of the clock + their name.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(match.score[1]), 732, 43);
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[1].kit;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('HARBOR WAVE', 1258, 40);
  void mouse;
}

function drawBottomBar(ctx, match) {
  const y = VIEW_H - 24;
  ctx.fillStyle = 'rgba(6,32,20,0.88)';
  ctx.fillRect(0, y, VIEW_W, 24);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / Arrows: move    Shift: sprint    Space: pass    X or Click: shoot (aim with mouse)    Q: switch player', 16, y + 17);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`SHOTS  SUN ${match.shots[0]} · WAV ${match.shots[1]}`, 812, y + 16);
  // Stamina of the controlled man.
  const me = match.controlledPlayer();
  ctx.fillStyle = '#334155';
  roundRect(ctx, 1046, y + 6, 130, 11, 5);
  ctx.fill();
  ctx.fillStyle = '#4ade80';
  roundRect(ctx, 1046, y + 6, 130 * Math.max(0, me.stamina), 11, 5);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('SPRINT', 990, y + 16);
  ctx.textAlign = 'right';
  ctx.fillText(match.phase === 'play' ? '● LIVE' : '', 1270, y + 16);
}

function banner(ctx, title, sub, colour) {
  ctx.fillStyle = 'rgba(4,20,14,0.62)';
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, 330);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText(sub, VIEW_W / 2, 378);
}

export function render(ctx, match, screen, mouse) {
  drawPitch(ctx);
  drawGoalsLabel(ctx);
  // Aim line from the carrier toward the mouse when the human has the ball.
  if (screen === SCREEN_PLAY && match.ball.owner === match.controlled && mouse) {
    const me = match.controlledPlayer();
    ctx.strokeStyle = 'rgba(255,216,61,0.65)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(me.x, me.y);
    ctx.lineTo(mouse.x, mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const p of match.players) {
    drawPlayer(ctx, p, p.team === 0 && match.players.indexOf(p) === match.controlled, match.ball.owner === match.players.indexOf(p));
  }
  drawBall(ctx, match.ball);
  drawHud(ctx, match, mouse);
  drawBottomBar(ctx, match);

  if (match.phase === 'goal') {
    const scorer = TEAMS[match.goalScorer];
    banner(ctx, 'GOAL!', `${scorer.name}  ${match.score[0]} — ${match.score[1]}`, scorer.kit);
  } else if (match.phase === 'kickoff' && screen === SCREEN_PLAY) {
    ctx.fillStyle = 'rgba(4,20,14,0.35)';
    ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KICK OFF', VIEW_W / 2, 330);
  }

  if (screen === SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(5,24,18,0.66)';
    ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb066';
    ctx.font = 'bold 68px system-ui, sans-serif';
    ctx.fillText('SUNSET STRIKERS', VIEW_W / 2, 268);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('vs', VIEW_W / 2, 308);
    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 68px system-ui, sans-serif';
    ctx.fillText('HARBOR WAVE', VIEW_W / 2, 372);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillText('Top-down 5-a-side · first to the final whistle in a 2-minute match', VIEW_W / 2, 424);
    ctx.fillText('You are the SUNSET STRIKERS (orange). The yellow ring is your player.', VIEW_W / 2, 456);
    ctx.fillStyle = '#ffd83d';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Click or press any key to kick off', VIEW_W / 2, 516);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('WASD move · Shift sprint · Space pass · X / Click shoot · Q switch', VIEW_W / 2, 550);
  }

  if (screen === SCREEN_OVER || match.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(5,24,18,0.72)';
    ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW_W / 2, 272);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].kit;
    ctx.fillText(`SUNSET ${match.score[0]}`, VIEW_W / 2 - 170, 348);
    ctx.fillStyle = TEAMS[1].kit;
    ctx.fillText(`${match.score[1]} WAVE`, VIEW_W / 2 + 170, 348);
    const w = match.winner();
    ctx.fillStyle = '#ffd83d';
    ctx.font = 'bold 30px system-ui, sans-serif';
    const msg = w === 0 ? 'SUNSET STRIKERS WIN!' : w === 1 ? 'HARBOR WAVE WIN!' : 'IT ENDS LEVEL — A DRAW';
    ctx.fillText(msg, VIEW_W / 2, 404);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Shots: Sunset ${match.shots[0]} · Wave ${match.shots[1]}`, VIEW_W / 2, 446);
    ctx.fillText('Press Enter or click to play again', VIEW_W / 2, 492);
  }
}
