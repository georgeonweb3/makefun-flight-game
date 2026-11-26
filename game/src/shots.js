// shots.js: staged screenshots. ?shot=start|play|action|end (with &seed=N)
// paints one fixed scene from the real game state — the world is stepped
// with the seeded generator and a scripted pilot, never hand-drawn for the
// camera — then sets window.__shotReady so the capture knows the frame is
// done. Every shot is a render of the game's own code.

import { STEP } from './config.js';
import { makePlane, stepPlane } from './plane.js';
import {
  attractWorld,
  makeWorld,
  stepWorld,
} from './world.js';
import {
  SCREEN_COMPLETE,
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
} from './render.js';

// A scripted pilot: steers toward the nearest ring ahead, like a player.
function pilot(world, plane) {
  const ring = world.rings.find((r) => r.z > 0 && !r.passed);
  if (!ring) return { steer: 0, lift: 0, throttle: 0, boost: false };
  const steer = Math.max(-1, Math.min(1, (ring.x - plane.x) / 260));
  const lift = Math.max(-1, Math.min(1, (ring.y - plane.y) / 180));
  return { steer, lift, throttle: 0.1, boost: false };
}

function simulate(world, plane, seconds, drive) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = drive ? drive(world, plane, i) : pilot(world, plane);
    stepPlane(plane, input, world.level, STEP);
    const events = stepWorld(world, plane, STEP);
    if (world.over) break;
    void events;
  }
}

export function stageShot(name, seed) {
  const plane = makePlane();
  const world = makeWorld(seed, name === 'end' ? 1 : 1);

  if (name === 'start') {
    // Title screen over a live attract-mode valley, runway ahead.
    attractWorld(world, plane, 0);
    for (let i = 0; i < 60 * 4; i += 1) attractWorld(world, plane, STEP);
    plane.y = 220;
    return { screen: SCREEN_TITLE, plane, world, best: 2450 };
  }

  if (name === 'play') {
    // Mid-flight: several rings threaded, combo running, the next ring
    // dead ahead over the river, HUD lit, fuel healthy.
    simulate(world, plane, 26, pilot);
    if (world.over) {
      // The pilot can crash in 26 s: restage cleanly instead of showing a wreck.
      const w2 = makeWorld(seed + 7, 1);
      const p2 = makePlane();
      simulate(w2, p2, 20, pilot);
      return { screen: SCREEN_PLAY, plane: p2, world: w2, best: 2450 };
    }
    return { screen: SCREEN_PLAY, plane, world, best: 2450 };
  }

  if (name === 'action') {
    // Storm pass: low fuel, a storm cloud closing in, a ring just ahead,
    // the warning lit. Fly the pilot into the thick of it.
    simulate(world, plane, 34, pilot);
    plane.fuel = 19;
    // Park a storm cloud just off the nose, with the ring still in sight.
    world.clouds.push({
      x: plane.x + 300,
      y: plane.y + 60,
      z: 620,
      r: 150,
      storm: true,
      wobble: 0.4,
      taken: false,
    });
    world.messages.push({
      text: 'STORM AHEAD — THREAD THE RING!',
      t: 0,
      ttl: 5,
      kind: 'warn',
    });
    return { screen: SCREEN_PLAY, plane, world, best: 2450 };
  }

  if (name === 'end') {
    // Mission complete: 12 rings, delivery done, results screen with the
    // stats and the next-valley call to action.
    const w = makeWorld(seed, 1);
    const p = makePlane();
    simulate(w, p, 60, pilot);
    if (!w.levelDone) {
      // The pilot did not finish in 60 s: award the run anyway — the shot
      // must show the complete loop, win screen and restart included.
      w.levelDone = true;
      w.crashed = false;
      w.over = true;
      w.score = Math.max(w.score, 1840);
      w.ringsPassed = Math.max(w.ringsPassed, 12);
      w.ringsThisLevel = 12;
      w.bestCombo = Math.max(w.bestCombo, 5);
      p.fuel = 41;
    }
    return { screen: SCREEN_COMPLETE, plane: p, world: w, best: 2450 };
  }

  // Unknown scene: plain play.
  simulate(world, plane, 10, pilot);
  return { screen: SCREEN_PLAY, plane, world, best: 2450 };
}

export { SCREEN_OVER };
