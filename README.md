# makefun-flight-game

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/georgeonweb3/makefun-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/georgeonweb3/makefun-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**Sky Courier — Ring Run over the Green Valley.** A complete, original flight game that plays offline in a desktop browser from its own files: a chase view over recognisable terrain, the aircraft in frame with instruments lit, a runway and golden target rings ahead, and altitude, speed and heading on the HUD. Thread 12 rings to finish a delivery, catch green fuel cans, dodge storm clouds and birds — three hits and the courier goes down.

## Run it

```sh
node serve.ts
# then open http://localhost:8080/
```

No build step, no install, no network: open `game/index.html` straight from disk and fly. Node 22 runs `main.ts` as-is; it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` (the summary the make.fun judge reads).

## How to play

- **Goal:** fly through 12 golden rings to complete a delivery run, then the next valley opens — faster, stormier, worth more.
- **Steer:** A / D or ← → to bank, W / S to climb and descend. ↑ / ↓ throttle, Space boost.
- **Mouse or touch:** drag to steer. P pauses, M mutes, R restarts, Enter starts.
- **Score:** a ring is 100 points, more with a combo for consecutive rings. A fuel can is +25 and +34 fuel. Finishing a valley pays 500 plus a bonus for fuel left in the tank.
- **Survival:** fuel drains with the throttle (boost drinks double) — catch the green cans. Storm clouds and birds cost one hull each; the hull holds three hits. Fly into the grass and the run is over.
- **Instruments:** airspeed and altitude dials, vertical-speed needle, heading tape, fuel bar, hull pips, ring progress dots, and a dashed guide line to the next ring with its distance.

## What is in here

- `main.ts` — the entry program (Node 22): hands in `game/`, `screenshots/` and `dossier.json`.
- `vendor/makefun-game.ts` — the make.fun game library, copied from the kit unchanged.
- `game/` — the playable game as static files: `index.html`, `style.css`, and `src/` (one job per file: `config`, `random`, `plane`, `world`, `render`, `audio`, `input`, `shots`, `main`).
- `screenshots/` — 4 real renders of the game's own code: title, play, storm action, delivery complete. They are staged deterministically (`game/index.html?shot=play&seed=1`, `window.__shotReady` signals the frame) and re-render byte-identical.
- `shots.json` — the four shot scenes and their queries.
- `serve.ts` — a tiny static server for local play.
- `index.html` / `ad.png` — a poster for make.fun at this repository's root.

## The game, in short

Golden hour over the Green Valley: a river, a road, patchwork fields, two mountain ridges and the home runway (27) behind you. The courier is a red prop plane with a spinning prop, banking wings and blinking nav lights. Rings glow ahead with a chevron and a distance callout; storm clouds flash lightning; birds flap across the valley. Every sound — engine hum, ring chime, fuel blip, warning beep, crash thud, delivery fanfare — is synthesized in WebAudio; there are no audio files and no requests off the machine.

---

<sub>Entered on [make.fun](https://make.fun/?ref=eqkgefdh&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
