// SUNSET STRIKERS vs HARBOR WAVE — the match simulation.
// Pure logic, no DOM: a fixed-step world of ten outfield players, two
// goalkeepers and one ball. The browser drives it with human input for
// the highlighted Striker; Node drives it with the autopilot to prove a
// full match can be played, scored in and finished.

import {
  BALL_R, BALL_ROLL, DRIBBLE_SPEED, FORMATION, GOAL_CELEBRATION,
  KICKOFF_COUNT, MATCH_SECONDS, PASS_POWER, PITCH, PLAYER_R,
  POSSESS_RANGE, SHOT_POWER, SPRINT_MULT, TACKLE_RANGE, TEAMS,
} from './config.js';
import { angleTo, clamp, dist, makeRng } from './random.js';

export const EV_KICK = 'kick';
export const EV_GOAL = 'goal';
export const EV_WHISTLE = 'whistle';
export const EV_SAVE = 'save';
export const EV_TACKLE = 'tackle';
export const EV_WALL = 'wall';

function homeFor(teamIdx, slot) {
  const f = FORMATION[slot];
  const x01 = TEAMS[teamIdx].dir === 1 ? f.x : 1 - f.x;
  return {
    x: PITCH.left + x01 * (PITCH.right - PITCH.left),
    y: PITCH.top + f.y * (PITCH.bottom - PITCH.top),
    role: f.role,
    speed: f.speed,
  };
}

function makePlayer(teamIdx, slot) {
  const home = homeFor(teamIdx, slot);
  return {
    team: teamIdx,
    slot,
    role: home.role,
    home,
    baseSpeed: home.speed,
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    face: TEAMS[teamIdx].dir === 1 ? 0 : Math.PI,
    stamina: 1,
    tackleCd: 0,
    kickCd: 0,
    dive: 0,
  };
}

export class Match {
  constructor(seed = 7) {
    this.rng = makeRng(seed * 7919 + 13);
    this.resetMatch();
  }

  resetMatch() {
    this.players = [];
    for (let t = 0; t < 2; t += 1) {
      for (let s = 0; s < FORMATION.length; s += 1) this.players.push(makePlayer(t, s));
    }
    this.ball = { x: PITCH.centreX, y: PITCH.centreY, vx: 0, vy: 0, owner: -1 };
    this.score = [0, 0];
    this.clock = 0;
    this.phase = 'kickoff'; // kickoff | play | goal | fulltime
    this.phaseT = KICKOFF_COUNT;
    this.kickoffTeam = 0;
    this.controlled = 4; // index into team-0 players (the FW)
    this.lastTouch = -1;
    this.goalScorer = -1;
    this.shots = [0, 0];
    this.resetKickoff(0);
  }

  resetKickoff(concededBy) {
    // The team that conceded kicks off; everyone walks back home and the
    // ball waits on the centre spot.
    this.kickoffTeam = concededBy === 0 ? 1 : 0;
    if (this.phase !== 'kickoff' && this.phase !== 'goal') this.kickoffTeam = concededBy;
    for (const p of this.players) {
      p.x = p.home.x;
      p.y = p.home.y;
      p.vx = 0;
      p.vy = 0;
      p.face = TEAMS[p.team].dir === 1 ? 0 : Math.PI;
      p.stamina = Math.min(1, p.stamina + 0.4);
    }
    this.ball.x = PITCH.centreX;
    this.ball.y = PITCH.centreY;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.owner = -1;
    // Give the kickoff team a carrier on the spot so play restarts cleanly.
    const taker = this.players[this.kickoffTeam * 5 + 4];
    taker.x = PITCH.centreX - TEAMS[this.kickoffTeam].dir * 16;
    taker.y = PITCH.centreY;
  }

  teamPlayers(teamIdx) {
    return this.players.filter((p) => p.team === teamIdx);
  }

  player(idx) {
    return this.players[idx];
  }

  controlledPlayer() {
    return this.players[this.controlled];
  }

  goalX(teamAttacking) {
    // x of the goal that `teamAttacking` shoots at.
    return TEAMS[teamAttacking].dir === 1 ? PITCH.right : PITCH.left;
  }

  // ---- input -------------------------------------------------------------
  // human: {mx,my,sprint,pass,shoot,shootAngle(null=auto),switchPlayer}
  step(dt, human) {
    const events = [];
    if (this.phase === 'fulltime') return events;

    if (this.phase === 'kickoff' || this.phase === 'goal') {
      this.phaseT -= dt;
      this.idlePlayers(dt);
      if (this.phaseT <= 0) {
        if (this.phase === 'goal') {
          this.resetKickoff(this.goalScorer === 0 ? 1 : 0);
          this.phase = 'kickoff';
          this.phaseT = KICKOFF_COUNT * 0.6;
        } else {
          this.phase = 'play';
          events.push(EV_WHISTLE);
        }
      }
      return events;
    }

    this.clock += dt;
    if (this.clock >= MATCH_SECONDS) {
      this.clock = MATCH_SECONDS;
      this.phase = 'fulltime';
      events.push(EV_WHISTLE);
      return events;
    }

    const input = human || emptyInput();
    if (input.switchPlayer) this.switchControlled(false);

    // Decide every player's intent, then move.
    const intents = this.players.map((p, i) => this.decideIntent(p, i, input));
    this.movePlayers(dt, intents, events);
    this.moveBall(dt, events);
    this.resolvePossession(events);
    this.autoSwitch();
    for (const p of this.players) {
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.kickCd = Math.max(0, p.kickCd - dt);
      p.dive = Math.max(0, p.dive - dt);
    }
    return events;
  }

  idlePlayers(dt) {
    // During kickoff/celebration players drift home, ball stays put.
    for (const p of this.players) {
      const d = dist(p.x, p.y, p.home.x, p.home.y);
      if (d > 4) {
        const a = angleTo(p.x, p.y, p.home.x, p.home.y);
        const sp = Math.min(120, d * 3);
        p.x += Math.cos(a) * sp * dt;
        p.y += Math.sin(a) * sp * dt;
        p.face = a;
      }
    }
  }

  decideIntent(p, idx, human) {
    const ball = this.ball;
    const isControlled = idx === this.controlled && p.team === 0;
    const intent = { tx: p.home.x, ty: p.home.y, speed: 0.55, wantPass: false, wantShoot: false, shootAngle: null };

    if (isControlled) {
      const hasBall = ball.owner === idx;
      intent.tx = p.x + (human.mx || 0) * 100;
      intent.ty = p.y + (human.my || 0) * 100;
      intent.speed = human.sprint && p.stamina > 0.05 ? SPRINT_MULT : 1;
      intent.direct = { mx: human.mx || 0, my: human.my || 0 };
      if (hasBall) {
        if (human.pass) intent.wantPass = true;
        if (human.shoot) {
          intent.wantShoot = true;
          intent.shootAngle = human.shootAngle;
        }
      }
      return intent;
    }

    // Goalkeepers guard their line, tracking the ball.
    if (p.role === 'GK') {
      const myGoalX = this.goalX(1 - p.team);
      const guardX = myGoalX + (myGoalX === PITCH.left ? 20 : -20);
      const ballThreat = clamp((ball.y - PITCH.centreY) * 0.72, -PITCH.goalHalf + 16, PITCH.goalHalf - 16);
      intent.tx = guardX;
      intent.ty = PITCH.centreY + ballThreat;
      intent.speed = 0.98;
      // Rush a loose ball that rolls into the box.
      const inBox = Math.abs(ball.x - myGoalX) < 120 && Math.abs(ball.y - PITCH.centreY) < 130;
      if (ball.owner === -1 && inBox) {
        intent.tx = ball.x;
        intent.ty = ball.y;
        intent.speed = 1.05;
      }
      return intent;
    }

    const myTeamHas = ball.owner >= 0 && this.players[ball.owner].team === p.team;
    const oppHas = ball.owner >= 0 && this.players[ball.owner].team !== p.team;
    const carrier = ball.owner >= 0 ? this.players[ball.owner] : null;

    if (ball.owner === idx) {
      // AI carrier: run at the goal, shoot in range, pass when pressed.
      const gx = this.goalX(p.team);
      const gy = PITCH.centreY + clamp((p.y - PITCH.centreY) * 0.25, -30, 30);
      intent.tx = gx;
      intent.ty = gy;
      intent.speed = 0.94;
      const dGoal = dist(p.x, p.y, gx, PITCH.centreY);
      const presser = this.nearestOpponent(p);
      const pressed = presser && dist(p.x, p.y, presser.x, presser.y) < 74;
      if (dGoal < 330) intent.wantShoot = true;
      else if (pressed && this.rng() < 0.4) intent.wantPass = true;
      return intent;
    }

    if (ball.owner === -1) {
      // Loose ball: the closest outfielder on each side goes for it.
      if (this.isClosestOutfielder(p)) {
        intent.tx = ball.x;
        intent.ty = ball.y;
        intent.speed = 1;
      } else {
        this.formationIntent(p, intent, 0.6);
      }
      return intent;
    }

    if (myTeamHas) {
      // Support: forwards push up beyond the carrier, others hold shape
      // shifted toward the attack.
      const shift = (ball.x - PITCH.centreX) * 0.34 * TEAMS[p.team].dir;
      intent.tx = clamp(p.home.x + shift + TEAMS[p.team].dir * (p.role === 'FW' ? 56 : 18), PITCH.left + 24, PITCH.right - 24);
      intent.ty = clamp(p.home.y + (ball.y - PITCH.centreY) * 0.22, PITCH.top + 24, PITCH.bottom - 24);
      intent.speed = 0.72;
      if (carrier && dist(p.x, p.y, carrier.x, carrier.y) < 60) {
        intent.tx = p.x + TEAMS[p.team].dir * 60;
        intent.ty = p.y + (p.slot % 2 === 0 ? -46 : 46);
      }
      return intent;
    }

    if (oppHas) {
      // Press: closest chases the carrier, second contains, rest fall back.
      const rank = this.pressRank(p);
      if (rank === 0) {
        intent.tx = carrier.x;
        intent.ty = carrier.y;
        intent.speed = 1;
      } else if (rank === 1) {
        intent.tx = carrier.x - TEAMS[p.team].dir * 52;
        intent.ty = carrier.y;
        intent.speed = 0.88;
      } else {
        this.formationIntent(p, intent, 0.78);
      }
      return intent;
    }

    this.formationIntent(p, intent, 0.6);
    return intent;
  }

  formationIntent(p, intent, speed) {
    const shift = (this.ball.x - PITCH.centreX) * 0.26 * TEAMS[p.team].dir;
    intent.tx = clamp(p.home.x + shift, PITCH.left + 22, PITCH.right - 22);
    intent.ty = clamp(p.home.y + (this.ball.y - PITCH.centreY) * 0.18, PITCH.top + 22, PITCH.bottom - 22);
    intent.speed = speed;
  }

  isClosestOutfielder(p) {
    let best = null;
    let bestD = Infinity;
    for (const q of this.players) {
      if (q.team !== p.team || q.role === 'GK') continue;
      const d = dist(q.x, q.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = q; }
    }
    return best === p;
  }

  pressRank(p) {
    const mates = this.players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, this.ball.x, this.ball.y) - dist(b.x, b.y, this.ball.x, this.ball.y));
    return mates.indexOf(p);
  }

  nearestOpponent(p) {
    let best = null;
    let bestD = Infinity;
    for (const q of this.players) {
      if (q.team === p.team) continue;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < bestD) { bestD = d; best = q; }
    }
    return best;
  }

  bestPassTarget(p) {
    // Teammate who gains the most ground toward goal and is not marked tight.
    let best = null;
    let bestScore = -Infinity;
    for (const q of this.players) {
      if (q.team !== p.team || q === p || q.role === 'GK') continue;
      const forward = (q.x - p.x) * TEAMS[p.team].dir;
      const lane = dist(p.x, p.y, q.x, q.y);
      if (lane < 42) continue;
      const marker = this.nearestOpponent(q);
      const space = marker ? dist(q.x, q.y, marker.x, marker.y) : 120;
      const score = forward * 1.4 + space * 0.7 - lane * 0.25;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    return best;
  }

  movePlayers(dt, intents, events) {
    this.players.forEach((p, idx) => {
      const intent = intents[idx];
      let mx = 0;
      let my = 0;
      if (intent.direct && (intent.direct.mx !== 0 || intent.direct.my !== 0)) {
        mx = intent.direct.mx;
        my = intent.direct.my;
        const len = Math.hypot(mx, my) || 1;
        mx /= len;
        my /= len;
      } else {
        const d = dist(p.x, p.y, intent.tx, intent.ty);
        if (d > 6) {
          mx = (intent.tx - p.x) / d;
          my = (intent.ty - p.y) / d;
        }
      }
      const hasBall = this.ball.owner === idx;
      let speed = p.baseSpeed * intent.speed * (hasBall ? DRIBBLE_SPEED : 1);
      if (intent.speed > 1 && p.stamina > 0.05 && !hasBall) p.stamina = Math.max(0, p.stamina - dt * 0.34);
      else p.stamina = Math.min(1, p.stamina + dt * 0.11);
      p.vx = mx * speed;
      p.vy = my * speed;
      p.x = clamp(p.x + p.vx * dt, PITCH.left - 6, PITCH.right + 6);
      p.y = clamp(p.y + p.vy * dt, PITCH.top + 10, PITCH.bottom - 10);
      if (p.role === 'GK') {
        const gx = this.goalX(1 - p.team);
        p.x = clamp(p.x, Math.min(gx, gx + 46) - (gx === PITCH.left ? 0 : 46), Math.max(gx, gx + 46));
        // (kept simple: clamp into a 46px band in front of the line below)
        p.x = gx === PITCH.left ? clamp(p.x, PITCH.left - 4, PITCH.left + 52) : clamp(p.x, PITCH.right - 52, PITCH.right + 4);
      }
      if (Math.abs(p.vx) + Math.abs(p.vy) > 4) p.face = Math.atan2(p.vy, p.vx);

      if (hasBall && p.kickCd <= 0) {
        if (intent.wantShoot) this.shoot(p, intent.shootAngle, events);
        else if (intent.wantPass) this.pass(p, events);
      }
    });

    // Gentle separation so players do not stack into one blob.
    for (let i = 0; i < this.players.length; i += 1) {
      for (let j = i + 1; j < this.players.length; j += 1) {
        const a = this.players[i];
        const b = this.players[j];
        const d = dist(a.x, a.y, b.x, b.y);
        const min = PLAYER_R * 2 - 4;
        if (d > 0.01 && d < min) {
          const push = ((min - d) / 2) * 0.6;
          const ux = (b.x - a.x) / d;
          const uy = (b.y - a.y) / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
        }
      }
    }
  }

  shoot(p, angle, events) {
    const gx = this.goalX(p.team);
    let a;
    if (angle !== null && angle !== undefined) a = angle;
    else {
      // Aim at a corner of the mouth — keepers guard the middle best.
      const corner = (this.rng() < 0.5 ? -1 : 1) * PITCH.goalHalf * (0.45 + this.rng() * 0.4);
      a = angleTo(p.x, p.y, gx, PITCH.centreY + corner);
    }
    this.ball.owner = -1;
    this.ball.vx = Math.cos(a) * SHOT_POWER;
    this.ball.vy = Math.sin(a) * SHOT_POWER;
    this.ball.x = p.x + Math.cos(a) * (PLAYER_R + BALL_R + 2);
    this.ball.y = p.y + Math.sin(a) * (PLAYER_R + BALL_R + 2);
    p.kickCd = 0.45;
    this.lastTouch = p.team;
    this.shots[p.team] += 1;
    events.push(EV_KICK);
  }

  pass(p, events) {
    const target = this.bestPassTarget(p);
    if (!target) return;
    // Lead the runner a little.
    const tx = target.x + target.vx * 0.28;
    const ty = target.y + target.vy * 0.28;
    const a = angleTo(p.x, p.y, tx, ty);
    const d = dist(p.x, p.y, tx, ty);
    const power = clamp(d * 2.1, 300, PASS_POWER + 130);
    this.ball.owner = -1;
    this.ball.vx = Math.cos(a) * power;
    this.ball.vy = Math.sin(a) * power;
    this.ball.x = p.x + Math.cos(a) * (PLAYER_R + BALL_R + 2);
    this.ball.y = p.y + Math.sin(a) * (PLAYER_R + BALL_R + 2);
    p.kickCd = 0.35;
    this.lastTouch = p.team;
    events.push(EV_KICK);
  }

  moveBall(dt, events) {
    const ball = this.ball;
    if (ball.owner >= 0) {
      const owner = this.players[ball.owner];
      const fx = owner.x + Math.cos(owner.face) * (PLAYER_R + BALL_R - 2);
      const fy = owner.y + Math.sin(owner.face) * (PLAYER_R + BALL_R - 2);
      ball.x = fx;
      ball.y = fy;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const decay = Math.exp(-BALL_ROLL * dt);
    ball.vx *= decay;
    ball.vy *= decay;
    if (Math.hypot(ball.vx, ball.vy) < 7) { ball.vx = 0; ball.vy = 0; }

    const inMouth = Math.abs(ball.y - PITCH.centreY) <= PITCH.goalHalf;

    // Goals first: crossing either line inside the mouth scores.
    if (ball.x - BALL_R <= PITCH.left && inMouth) return this.goal(1, events);
    if (ball.x + BALL_R >= PITCH.right && inMouth) return this.goal(0, events);

    // Walls: bounce everywhere else (arcade keep-it-alive rule).
    if (ball.y - BALL_R < PITCH.top) { ball.y = PITCH.top + BALL_R; ball.vy = Math.abs(ball.vy) * 0.72; events.push(EV_WALL); }
    if (ball.y + BALL_R > PITCH.bottom) { ball.y = PITCH.bottom - BALL_R; ball.vy = -Math.abs(ball.vy) * 0.72; events.push(EV_WALL); }
    if (ball.x - BALL_R < PITCH.left && !inMouth) { ball.x = PITCH.left + BALL_R; ball.vx = Math.abs(ball.vx) * 0.72; events.push(EV_WALL); }
    if (ball.x + BALL_R > PITCH.right && !inMouth) { ball.x = PITCH.right - BALL_R; ball.vx = -Math.abs(ball.vx) * 0.72; events.push(EV_WALL); }
    // Inside the mouth but past the line the goal already fired; net stop:
    ball.x = clamp(ball.x, PITCH.left - PITCH.goalDepth + BALL_R, PITCH.right + PITCH.goalDepth - BALL_R);
    return events;
  }

  goal(scorerTeam, events) {
    this.score[scorerTeam] += 1;
    this.goalScorer = scorerTeam;
    // Remember who scored for the banner: closest scorer-team player to ball.
    this.phase = 'goal';
    this.phaseT = GOAL_CELEBRATION;
    this.ball.owner = -1;
    this.ball.vx = 0;
    this.ball.vy = 0;
    events.push(EV_GOAL);
    events.push(EV_WHISTLE);
  }

  resolvePossession(events) {
    const ball = this.ball;
    if (this.phase !== 'play') return;

    // Goalkeeper saves: a fast ball reaching the keeper is parried away.
    for (let i = 0; i < this.players.length; i += 1) {
      const p = this.players[i];
      if (p.role !== 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      const speed = Math.hypot(ball.vx, ball.vy);
      if (ball.owner === -1 && d < PLAYER_R + BALL_R + 7 && speed > 240 && this.lastTouch !== p.team) {
        // Parry wide toward the nearest touchline so the box clears.
        const side = ball.y <= PITCH.centreY ? -1 : 1;
        ball.vx = TEAMS[p.team].dir * 300;
        ball.vy = side * 360;
        p.dive = 0.5;
        events.push(EV_SAVE);
        return;
      }
    }

    if (ball.owner >= 0) {
      // Tackles: a defender arriving front-on can poke the ball loose or win it.
      const carrier = this.players[ball.owner];
      for (let i = 0; i < this.players.length; i += 1) {
        const p = this.players[i];
        if (p.team === carrier.team || p.role === 'GK' || p.tackleCd > 0) continue;
        const d = dist(p.x, p.y, carrier.x, carrier.y);
        if (d < TACKLE_RANGE) {
          p.tackleCd = 0.9;
          if (this.rng() < 0.42) {
            ball.owner = i;
            this.lastTouch = p.team;
            carrier.kickCd = Math.max(carrier.kickCd, 0.3);
            events.push(EV_TACKLE);
          } else {
            // Poked loose.
            const a = angleTo(carrier.x, carrier.y, p.x, p.y) + (this.rng() - 0.5);
            ball.owner = -1;
            ball.vx = Math.cos(a) * 210;
            ball.vy = Math.sin(a) * 210;
            events.push(EV_TACKLE);
          }
          return;
        }
      }
      return;
    }

    // Loose ball pickup: first player to arrive takes it, unless it is a
    // shot still flying fast (only keepers handle those, above).
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 430) return;
    for (let i = 0; i < this.players.length; i += 1) {
      const p = this.players[i];
      if (p.kickCd > 0.18) continue;
      if (dist(p.x, p.y, ball.x, ball.y) < POSSESS_RANGE) {
        ball.owner = i;
        this.lastTouch = p.team;
        ball.vx = 0;
        ball.vy = 0;
        return;
      }
    }
  }

  switchControlled(manual) {
    // Hand control to the Striker outfielder nearest the ball (not the GK).
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < 5; i += 1) {
      const p = this.players[i];
      if (p.role === 'GK') continue;
      if (manual && i === this.controlled) continue;
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best >= 0) this.controlled = best;
  }

  autoSwitch() {
    if (this.phase !== 'play') return;
    const cur = this.controlledPlayer();
    if (this.ball.owner === this.controlled) return;
    // Switch when a teammate is clearly better placed, or a teammate wins it.
    if (this.ball.owner >= 0 && this.ball.owner < 5 && this.ball.owner !== this.controlled
      && this.players[this.ball.owner].role !== 'GK') {
      this.controlled = this.ball.owner;
      return;
    }
    const curD = dist(cur.x, cur.y, this.ball.x, this.ball.y);
    if (curD > 150) this.switchControlled(false);
  }

  winner() {
    if (this.score[0] > this.score[1]) return 0;
    if (this.score[1] > this.score[0]) return 1;
    return -1;
  }
}

export function emptyInput() {
  return { mx: 0, my: 0, sprint: false, pass: false, shoot: false, shootAngle: null, switchPlayer: false };
}

// The autopilot plays team 0 exactly like a human would through the same
// input shape: chase with the nearest man, dribble at goal, shoot in range.
export function autopilotInput(match) {
  const input = emptyInput();
  const me = match.controlledPlayer();
  const ball = match.ball;
  if (match.phase !== 'play') return input;
  if (ball.owner === match.controlled) {
    const gx = match.goalX(0);
    const a = angleTo(me.x, me.y, gx, PITCH.centreY);
    input.mx = Math.cos(a);
    input.my = Math.sin(a);
    input.sprint = dist(me.x, me.y, gx, PITCH.centreY) > 320;
    if (dist(me.x, me.y, gx, PITCH.centreY) < 300) input.shoot = true;
    return input;
  }
  // When the Wave have it, only chase with the controlled man if he is
  // genuinely the nearest Striker — otherwise hold a midfield line so the
  // opponents get to build attacks too.
  if (ball.owner >= 5) {
    if (!match.isClosestOutfielder(me)) {
      const tx = (me.home.x + ball.x) / 2;
      const ty = (me.home.y + ball.y) / 2;
      const a2 = angleTo(me.x, me.y, tx, ty);
      input.mx = Math.cos(a2);
      input.my = Math.sin(a2);
      return input;
    }
  }
  const a = angleTo(me.x, me.y, ball.x, ball.y);
  input.mx = Math.cos(a);
  input.my = Math.sin(a);
  input.sprint = dist(me.x, me.y, ball.x, ball.y) > 130;
  return input;
}
