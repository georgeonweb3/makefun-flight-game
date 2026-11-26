// main.js: boot and the game loop. Fixed 60 Hz simulation, a state machine
// (title -> play -> pause / over / complete), best score in localStorage,
// and the ?shot= staging hook for deterministic screenshots.

import { STEP, VIEW_H, VIEW_W } from './config.js';
import { makePlane, stepPlane } from './plane.js';
import {
  EVENT_CRASH,
  EVENT_FUEL,
  EVENT_LEVEL,
  EVENT_RING,
  attractWorld,
  makeWorld,
  stepWorld,
} from './world.js';
import {
  SCREEN_COMPLETE,
  SCREEN_OVER,
  SCREEN_PAUSE,
  SCREEN_PLAY,
  SCREEN_TITLE,
  render,
} from './render.js';
import {
  crashThud,
  ensureAudio,
  fuelBlip,
  levelFanfare,
  ringChime,
  setEngine,
  toggleMute,
  warnBeep,
} from './audio.js';
import { bindInput, makeInput, readInput, takePressed } from './input.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'sky-courier-best';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private mode: the score just does not persist.
  }
}

function newRun(seed) {
  return {
    plane: makePlane(),
    world: makeWorld(seed, 1),
    screen: SCREEN_PLAY,
  };
}

export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') ?? Date.now() % 2147483647) || 1;

  const audio = { started: false, muted: false };
  const input = makeInput();
  bindInput(input, canvas);

  let best = loadBest();
  let state;
  let screen;
  let time = 0;
  let acc = 0;
  let last = performance.now();
  let warnedLowFuel = false;

  if (shot) {
    // Staged screenshot: one deterministic frame, then signal readiness.
    const staged = stageShot(shot, seed);
    state = { plane: staged.plane, world: staged.world };
    screen = staged.screen;
    best = staged.best;
    time = 12.5;
    render(ctx, { plane: state.plane, world: state.world, screen, time, best });
    window.__shotReady = true;
    return;
  }

  state = { plane: makePlane(), world: makeWorld(Date.now() % 2147483647, 1) };
  screen = SCREEN_TITLE;

  function startRun(level = 1) {
    const seedNow = (Date.now() + level * 7919) % 2147483647;
    state = newRun(seedNow);
    state.world.level = level;
    screen = SCREEN_PLAY;
    warnedLowFuel = false;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      time += STEP;
      tick(STEP);
    }
    render(ctx, { plane: state.plane, world: state.world, screen, time, best });
  }

  function tick(dt) {
    const pressed = takePressed(input);
    for (const p of pressed) {
      if (p === 'mute') {
        ensureAudio(audio);
        toggleMute(audio);
      }
      if (p === 'start') {
        ensureAudio(audio);
        if (screen === SCREEN_TITLE) startRun(1);
        else if (screen === SCREEN_COMPLETE) startRun(state.world.level + 1);
        else if (screen === SCREEN_OVER) startRun(1);
      }
      if (p === 'pause' && (screen === SCREEN_PLAY || screen === SCREEN_PAUSE)) {
        screen = screen === SCREEN_PLAY ? SCREEN_PAUSE : SCREEN_PLAY;
      }
      if (p === 'restart' && screen !== SCREEN_TITLE) startRun(1);
    }
    // A click/tap on the title or end screens also starts.
    if (input.pointerDown && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_COMPLETE)) {
      ensureAudio(audio);
      if (screen === SCREEN_TITLE) startRun(1);
      else if (screen === SCREEN_COMPLETE) startRun(state.world.level + 1);
      else startRun(1);
      input.pointerDown = false;
    }

    if (screen === SCREEN_TITLE) {
      attractWorld(state.world, state.plane, dt);
      return;
    }
    if (screen !== SCREEN_PLAY) return;

    const intent = readInput(input);
    stepPlane(state.plane, intent, state.world.level, dt);
    const events = stepWorld(state.world, state.plane, dt);
    ensureAudio(audio);
    setEngine(audio, state.plane.throttle, state.plane.speed, intent.boost);
    if (events & EVENT_RING) ringChime(audio, state.world.combo);
    if (events & EVENT_FUEL) fuelBlip(audio);
    if (events & EVENT_LEVEL) {
      levelFanfare(audio);
      screen = SCREEN_COMPLETE;
      if (state.world.score > best) {
        best = state.world.score;
        saveBest(best);
      }
    }
    if (events & EVENT_CRASH) {
      crashThud(audio);
      screen = SCREEN_OVER;
      if (state.world.score > best) {
        best = state.world.score;
        saveBest(best);
      }
    }
    if (state.world.over && screen === SCREEN_PLAY) {
      screen = SCREEN_OVER;
    }
    if (state.plane.fuel < 25 && !warnedLowFuel && !state.world.over) {
      warnedLowFuel = true;
      warnBeep(audio);
    }
    if (state.plane.fuel > 30) warnedLowFuel = false;
  }

  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', boot);
