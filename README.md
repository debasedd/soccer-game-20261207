# Harbor Cup — 5v5 Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/debasedd/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/debasedd/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original top-down 2D soccer game for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

**Azure Harbor FC** (blue, you) vs **Crimson Ember Rovers** (red) — 5v5 on a marked
pitch with two goals, a ball with a motion trail, a 3-minute clock, and a match
that ends in a full-time result.

## How to play

- **WASD / arrows** — move the active player (auto-switches to the blue player nearest the ball)
- **Space** — pass to the nearest teammate in your facing direction; near the opponent goal it shoots instead
- **Shift** — sprint (drains stamina, regenerates when you stop)
- **Click a teammate** — pass to them; **click toward the goal** — shoot at that point
- **R** — restart at full time

## What is in the game

- Passing, pressing (red AI chases the carrier and marks), shooting with a rising ball, and stamina that rewards shaping a move instead of chasing the ball
- Red AI goalkeeper on the line, defenders pressing, attackers making runs; blue teammates spread out to offer passing lanes
- A goal triggers a GOAL! banner, a cheering crowd (dots around the pitch jump), the score updates, and play restarts from kickoff
- Scoreboard with team names, score, clock, and match phase; full-time screen with the final score and result

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files. `?scene=kickoff|pass|goal|fulltime`
stages a deterministic state for screenshots.

## Layout

- `game/index.html` — page, canvas, scoreboard
- `game/src/config.js` — pitch, teams, tuning
- `game/src/input.js` — keyboard + mouse state
- `game/src/physics.js` — ball, friction, walls, posts, tackles
- `game/src/ai.js` — teammate shape, opponent pressing, goalkeepers
- `game/src/match.js` — clock, score, kickoff, goal, full-time
- `game/src/crowd.js` — crowd dots + cheer
- `game/src/render.js` — pitch, players, ball, banners
- `game/src/main.js` — game loop
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `logic-test.mjs` — headless logic test (27 cases)
