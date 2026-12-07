[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/imnotripper/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/imnotripper/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# KICKOFF ARENA — five-a-side soccer

**Bounty:** [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600) on make.fun

Five-a-side soccer on a top-down pitch: **RED vs BLU**, a 90-minute match
clock that can end, and a winner declared at full time. You control the RED
player nearest the ball. Aim with the mouse, hold to charge the kick-power
meter, release to shoot — and mind your stamina, because sprinting through
the 89th minute is a choice, not a given.

A complete, original, static game. Zero dependencies, no network requests:
just open it in a desktop browser and play.

## Play it

Serve the folder with any static file server, for example:

```bash
node serve.ts
# then open http://localhost:8080
```

(or simply open `game/index.html` in a browser).

- **WASD / arrows** — run
- **Mouse** — aim your kicks
- **Hold SPACE (or left mouse button)** — charge kick power, release to shoot
- **SHIFT** — sprint (drains stamina; a gassed player runs slower and kicks weaker)
- **TAB** — switch to another RED player
- **P** — pause · **R** — restart · **M** — mute

## The match

- **5v5** — goalkeeper, two defenders, two attackers per side, with formation
  AI: teammates hold shape and support, opponents press the ball, keepers
  track the play and get a hand to shots that come in close.
- **Aimed kicks with a power meter** — a charged shot rises and travels
  further; a tap is a pass. The aim line shows exactly where the ball goes.
- **Stamina economy** — every player has a stamina bar. Sprinting drains it,
  kicking costs a little, standing off restores it. Below 25 a player is
  gassed: slower, weaker, with a warning ring under his feet.
- **A match that can end** — the clock runs 90 match-minutes (about 90 real
  seconds a match). Goals pause the game for a celebration, then the team
  that conceded kicks off again. At 90:00 the whistle blows, FULL TIME shows,
  and the winner is declared — or the draw stands.
- **Sound** — synthesized whistle, kick thump and crowd roar (WebAudio, no
  files). Mute with M.

## Screenshots

- [Kick-off](screenshots/1-start.jpg) — 0-0, 00:00, both teams on their spots.
- [Mid-match](screenshots/2-play.jpg) — RED 2-1 BLU at 67:32, ball contested at the centre spot, kick power charging.
- [Goal!](screenshots/3-goal.jpg) — RED scores, 3-1 at 78:41, ball in the net.
- [Full time](screenshots/4-end.jpg) — RED wins 3-1, the winner declared.

Every screenshot is a real render of the game's own code in a browser
(`?shot=start|play|goal|end&seed=1`), staged by playing the real rules
forward from a fixed seed — the same seed always gives the same frame.

## How it is built

| File | Job |
| --- | --- |
| `game/index.html` | Page + canvas shell |
| `game/src/config.js` | Every tuning number: pitch, teams, timing, stamina |
| `game/src/random.js` | Seeded RNG (mulberry32) — deterministic replays |
| `game/src/input.js` | Keyboard + mouse, aim, kick charging |
| `game/src/world.js` | The match: players, ball physics, AI, goals, clock |
| `game/src/render.js` | Canvas drawing: pitch, players, ball, HUD, overlays |
| `game/src/shots.js` | Staged screenshot scenes from the real rules |
| `game/src/main.js` | Fixed-step loop, sounds, title / goal / full-time flow |
| `tests/playtest.mjs` | Headless playtest: `node tests/playtest.mjs` runs 5 seeded autopilot matches and asserts full time + goals |
| `main.ts` | Entrypoint: copies `game/` + `screenshots/`, writes `dossier.json` |
| `serve.ts` | Tiny static server for local play |

`main.ts` also prints the dossier (`node main.ts`) and serves the game
(`node main.ts --serve [port]`).

## Playtest

Headless autopilot matches (Node, same `world.js` the browser runs):

- Seed 1: full match, RED 4-3 BLU, 7 goals, winner declared at 90:00.
- Seeds 2–5: full matches, 0-5 / 0-5 / 1-5 / 1-4 — the autopilot is a weaker
  striker than a human with a mouse, which is the point: aiming matters.

## License

MIT — see [LICENSE](LICENSE).
