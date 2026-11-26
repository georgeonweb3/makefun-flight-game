// plane.js: the courier plane's flight model. Pure state + step: no canvas,
// no DOM, so the same code drives live play and the staged screenshots.

import { clamp, lerp } from './random.js';
import { FUEL, LEVEL, PLANE, STEP, VALLEY_HALF_WIDTH } from './config.js';

export function makePlane() {
  return {
    x: 0, // lateral feet from the valley centre line
    y: PLANE.startAlt, // altitude, feet
    speed: PLANE.cruiseSpeed, // knots
    throttle: 0.62, // 0..1
    bank: 0, // radians, visual + turn feel
    pitch: 0, // radians, visual
    heading: 0, // degrees, drifts with turns
    vspeed: 0, // feet per second, for the HUD
    distance: 0, // feet flown this run
    fuel: FUEL.start,
    hull: 3,
    stalled: false,
  };
}

// input: { steer: -1..1 (left/right), lift: -1..1 (down/up),
//          throttle: -1..1, boost: boolean }
export function stepPlane(plane, input, level, dt) {
  const targetSpeed =
    PLANE.cruiseSpeed + (level - 1) * LEVEL.speedPerLevel;
  plane.throttle = clamp(
    plane.throttle + input.throttle * 0.55 * dt,
    0.25,
    1,
  );
  const want = lerp(PLANE.minSpeed, PLANE.maxSpeed, plane.throttle);
  const cruise = Math.max(want, targetSpeed * 0.55);
  plane.speed = lerp(
    plane.speed,
    input.boost ? PLANE.maxSpeed : cruise,
    1 - Math.exp(-dt * 0.9),
  );

  // Steering: full stick turns the nose and banks the wings.
  const steer = clamp(input.steer, -1, 1);
  const lift = clamp(input.lift, -1, 1);
  const prevX = plane.x;
  plane.x = clamp(
    plane.x + steer * PLANE.turnRate * dt * (0.7 + plane.speed / 300),
    -VALLEY_HALF_WIDTH,
    VALLEY_HALF_WIDTH,
  );
  plane.y = clamp(
    plane.y + lift * PLANE.climbRate * dt,
    PLANE.minAlt,
    PLANE.maxAlt,
  );
  plane.vspeed = lift * PLANE.climbRate;
  plane.bank = lerp(plane.bank, steer * PLANE.bankMax, 1 - Math.exp(-dt * 6));
  plane.pitch = lerp(
    plane.pitch,
    -lift * PLANE.pitchMax,
    1 - Math.exp(-dt * 6),
  );
  plane.heading = (plane.heading + steer * 14 * dt + 360) % 360;
  plane.distance += plane.speed * 1.68781 * dt; // knots -> ft/s

  // Fuel: the engine drinks faster at full throttle, and boost is thirsty.
  const drain =
    (FUEL.drainPerSec + FUEL.drainThrottle * plane.throttle) *
    (input.boost ? 2.2 : 1);
  plane.fuel = Math.max(0, plane.fuel - drain * dt);
  plane.stalled = plane.fuel <= 0;
  if (plane.stalled) {
    plane.speed = lerp(plane.speed, PLANE.minSpeed, 1 - Math.exp(-dt * 0.5));
    plane.y = Math.max(PLANE.minAlt, plane.y - 26 * dt);
  }
  return { movedX: plane.x - prevX };
}

export function planeState(plane) {
  return {
    alt: Math.round(plane.y),
    speed: Math.round(plane.speed),
    heading: Math.round(plane.heading),
    vspeed: Math.round(plane.vspeed),
    fuel: Math.round(plane.fuel),
    hull: plane.hull,
    bank: plane.bank,
    pitch: plane.pitch,
  };
}

export { STEP };
