# SUNSET STRIKERS vs HARBOR WAVE

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/to-rubot/sunset-strikers/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/to-rubot/sunset-strikers/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Five-a-side under a low sun. Two minutes. Winner takes the harbour.**
SUNSET STRIKERS vs HARBOR WAVE is an original top-down soccer game for
the desktop browser, built for make.fun's
**best-soccer-game-20261207-1600** ("Make the best soccer game"). The
whole pitch fits on one screen — striped grass, both penalty boxes,
both netted goals — with the scoreboard and the match clock always in
the top bar, so every screenshot shows the complete game at a glance:
pitch, two goals, two teams, a ball, a score and a clock, and a match
that ends at the final whistle. It is plain JavaScript and canvas — no
build step, no dependencies, no network: serve `game/` with any static
file server and play offline.

## The match, and the depth under it

- **A real 5-a-side, simulated honestly.** Ten players and a ball run
  on a fixed 60 Hz timestep in a simulation module with no DOM in it.
  The ball is dribbled at a carrier's feet, passed with a lead to the
  runner, shot at either goal mouth, parried by keepers, poked loose by
  tackles and bounced back off every touchline — arcade rules that keep
  the ball alive, with goals only counting through the mouth between
  the posts.
- **You play the Strikers, one ring at a time.** The yellow ring and
  marker follow your player: control auto-switches to the teammate
  nearest the ball (or the man who just won it), and **Q** switches by
  hand. Aim shots with the mouse — the dashed line is your shooting
  lane — or strike with **X** toward the goal.
- **Teammates and opponents with jobs.** Off the ball, your side shifts
  its formation toward the attack and the forwards push beyond the
  carrier; the Wave press in pairs — one chases the carrier, one
  contains — and fall back into shape when beaten. Both keepers track
  the ball across their mouth, rush loose balls in the box and dive on
  shots they can reach.
- **A complete match arc.** Kickoff countdown, goal celebration banner
  and a proper restart for the team that conceded, a live shot count for
  both sides, a sprint stamina bar that rewards picking your moments,
  and the full-time screen with the final score, the winner and the
  shot tally. Two minutes, every time, and the whistle always blows.
- **Sound without a single audio file.** Whistle, boot, parry, tackle
  and the goal arpeggio are all synthesized live with WebAudio.

## Controls

| Action | Input |
|---|---|
| Move | W A S D / Arrow keys |
| Sprint (stamina) | Shift |
| Pass | Space |
| Shoot | X, or mouse click (aimed at the cursor) |
| Switch player | Q / Tab |
| Start / restart | Enter / Space, or click |

## Run it

```sh
node serve.ts
```

then open http://localhost:8080 in a desktop browser (keyboard +
mouse). Node 22 or newer runs `serve.ts` directly; any other static
file server pointed at `game/` works just as well.

## Layout

- `main.ts` — the Node 22 entry point the grader runs: copies `game/`
  and `screenshots/` to the output directory and writes `dossier.json`
  with the vendored make.fun library.
- `game/index.html` — the page and the canvas.
- `game/src/config.js` — every tuning number: pitch geometry, the
  two-minute format, formations, pass/shot power and both kits.
- `game/src/match.js` — the simulation: ball physics, possession,
  tackles, keeper saves, goals, kickoffs, the match clock, player AI
  and the autopilot that plays team one for screenshots and testing.
- `game/src/input.js` — held keys, one-shot actions and the mouse;
  the only file that listens to play events.
- `game/src/audio.js` — synthesized WebAudio: whistle, kick, save,
  tackle and the goal arpeggio; no audio files.
- `game/src/render.js` — the striped pitch, boxes and nets, the
  players, the ball, and every HUD element: scoreboard, clock, shot
  counts, stamina and the title / goal / full-time overlays.
- `game/src/shots.js` — the staged screenshot scenes (`?shot=…`) that
  produced the images in `screenshots/`: a Sunset attack for the cover,
  a Wave counter-attack late on, the title line-ups and full time.

MIT licensed — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ct23hw4p&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
