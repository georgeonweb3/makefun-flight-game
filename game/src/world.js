// world.js: the Green Valley — the corridor the plane flies down. Rings to
// thread, fuel cans to catch, storm clouds and birds to dodge, and the ground
// itself (fields, a river, a road, the home runway). Everything is placed by
// a seeded generator, and every object marches toward the plane at its speed.

import { clamp, lerp, mulberry32, range } from './random.js';
import {
  BIRD,
  CLOUD,
  FUEL,
  LEVEL,
  RING,
  SCORE,
  VALLEY_HALF_WIDTH,
} from './config.js';

export const EVENT_RING = 1;
export const EVENT_FUEL = 2;
export const EVENT_HIT = 4;
export const EVENT_LEVEL = 8;
export const EVENT_OVER = 16;
export const EVENT_CRASH = 32;

export function makeWorld(seed, level = 1) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    level,
    rng,
    ringsPassed: 0,
    ringsThisLevel: 0,
    combo: 0,
    bestCombo: 0,
    score: 0,
    rings: [],
    fuels: [],
    clouds: [],
    birds: [],
    particles: [],
    messages: [], // { text, t, ttl, kind }
    nextRingZ: RING.firstAt,
    nextCloudZ: 2600,
    nextBirdZ: 3200,
    time: 0,
    over: false,
    crashed: false,
    cause: '',
    levelDone: false,
    flash: 0, // red damage flash 0..1
    shake: 0,
  };
  seedRing(world, RING.firstAt);
  return world;
}

function ringY(rng) {
  return range(rng, 130, 520);
}

function ringX(rng) {
  return range(rng, -VALLEY_HALF_WIDTH * 0.72, VALLEY_HALF_WIDTH * 0.72);
}

function seedRing(world, z) {
  const { rng } = world;
  world.rings.push({
    x: ringX(rng),
    y: ringY(rng),
    z,
    r: RING.radius,
    passed: false,
    hue: 42 + world.ringsPassed * 4,
  });
  // Every 4th ring carries a fuel can just past it.
  if ((world.ringsPassed + 1) % FUEL.canEveryRings === 0) {
    world.fuels.push({
      x: clamp(ringX(rng) * 0.5, -500, 500),
      y: range(rng, 140, 480),
      z: z + 420,
      taken: false,
    });
  }
  world.nextRingZ =
    z +
    Math.max(
      LEVEL.gapFloor,
      range(
        rng,
        RING.gapMin,
        RING.gapMax,
      ) -
        (world.level - 1) * LEVEL.gapShrinkPerLevel,
    );
}

function seedCloud(world, z) {
  const { rng } = world;
  const storm = rng() < 0.55;
  world.clouds.push({
    x: range(rng, -VALLEY_HALF_WIDTH, VALLEY_HALF_WIDTH),
    y: range(rng, 150, 560),
    z,
    r: storm ? CLOUD.radius : CLOUD.radius * 1.35,
    storm,
    wobble: rng() * Math.PI * 2,
    taken: false,
  });
}

function seedBird(world, z) {
  const { rng } = world;
  world.birds.push({
    x: range(rng, -VALLEY_HALF_WIDTH * 0.8, VALLEY_HALF_WIDTH * 0.8),
    y: range(rng, 120, 480),
    z,
    vx: range(rng, -60, 60),
    flap: rng() * Math.PI * 2,
    taken: false,
  });
}

export function addMessage(world, text, kind = 'info') {
  world.messages.push({ text, t: 0, ttl: kind === 'warn' ? 2.2 : 1.6, kind });
  if (world.messages.length > 3) world.messages.shift();
}

function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const v = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0,
      ttl: range(world.rng, 0.4, 0.9),
      size: range(world.rng, 2, 5),
      color,
    });
  }
}

// Advance the world one fixed step. Returns an event bitmask.
export function stepWorld(world, plane, dt) {
  let events = 0;
  world.time += dt;
  const advance = plane.speed * 1.68781 * dt; // knots -> ft/s

  // Spawn ahead, cull behind.
  while (world.nextRingZ < 9000) seedRing(world, world.nextRingZ);
  const cloudCount = 3 + (world.level - 1) * LEVEL.cloudsPerLevel;
  while (world.clouds.length < cloudCount && world.nextCloudZ < 9000) {
    seedCloud(world, world.nextCloudZ);
    world.nextCloudZ += range(world.rng, 1400, 2600);
  }
  const birdCount = 1 + (world.level - 1) * LEVEL.birdsPerLevel;
  while (world.birds.length < birdCount && world.nextBirdZ < 9000) {
    seedBird(world, world.nextBirdZ);
    world.nextBirdZ += range(world.rng, 1600, 3000);
  }

  for (const r of world.rings) r.z -= advance;
  for (const f of world.fuels) f.z -= advance;
  for (const c of world.clouds) {
    c.z -= advance;
    c.wobble += dt * 0.7;
  }
  for (const b of world.birds) {
    b.z -= advance;
    b.x += b.vx * dt;
    b.flap += dt * 9;
  }
  world.rings = world.rings.filter((r) => r.z > -400);
  world.fuels = world.fuels.filter((f) => f.z > -400);
  world.clouds = world.clouds.filter((c) => c.z > -600);
  world.birds = world.birds.filter((b) => b.z > -400);

  // Rings: thread the hole as it crosses the plane.
  for (const r of world.rings) {
    if (!r.passed && r.z <= 0) {
      r.passed = true;
      const dx = plane.x - r.x;
      const dy = plane.y - r.y;
      const dist = Math.hypot(dx, dy);
      if (dist < r.r * 0.82) {
        world.combo += 1;
        world.bestCombo = Math.max(world.bestCombo, world.combo);
        const gained =
          SCORE.ring + (world.combo - 1) * SCORE.comboStep;
        world.score += gained;
        world.ringsPassed += 1;
        world.ringsThisLevel += 1;
        burst(world, r.x, r.y, '#ffd23e', 26, 260);
        burst(world, r.x, r.y, '#ffffff', 12, 180);
        addMessage(
          world,
          world.combo > 1
            ? `RING! +${gained}  (combo x${world.combo})`
            : `RING! +${gained}`,
          'good',
        );
        events |= EVENT_RING;
        if (world.ringsThisLevel >= RING.countPerLevel) {
          const bonus =
            SCORE.levelBonus + Math.round(plane.fuel) * SCORE.fuelBonusPerUnit;
          world.score += bonus;
          world.levelDone = true;
          addMessage(world, `DELIVERY DONE! +${bonus} bonus`, 'good');
          events |= EVENT_LEVEL;
        }
      } else {
        if (world.combo > 0) addMessage(world, 'Ring missed — combo lost', 'warn');
        world.combo = 0;
      }
    }
  }

  // Fuel cans.
  for (const f of world.fuels) {
    if (!f.taken && f.z <= 0 && Math.abs(f.z) < 260) {
      const dist = Math.hypot(plane.x - f.x, plane.y - f.y);
      if (dist < 150) {
        f.taken = true;
        plane.fuel = Math.min(100, plane.fuel + FUEL.canValue);
        world.score += SCORE.fuelCan;
        burst(world, f.x, f.y, '#39d353', 18, 200);
        addMessage(world, `FUEL +${FUEL.canValue}  (+${SCORE.fuelCan})`, 'good');
        events |= EVENT_FUEL;
      }
    }
  }

  // Hazards: storm clouds and birds hit the hull.
  const hit = (label) => {
    plane.hull -= 1;
    world.flash = 1;
    world.shake = 1;
    world.combo = 0;
    addMessage(world, `${label}! Hull ${Math.max(0, plane.hull)}/3`, 'warn');
    events |= EVENT_HIT;
    if (plane.hull <= 0) {
      world.over = true;
      world.crashed = true;
      world.cause = label;
      burst(world, plane.x, plane.y, '#ff5a4e', 40, 320);
      burst(world, plane.x, plane.y, '#1d3557', 24, 220);
      events |= EVENT_CRASH | EVENT_OVER;
    }
  };
  for (const c of world.clouds) {
    if (!c.taken && c.storm && c.z <= 0 && Math.abs(c.z) < 200) {
      c.taken = true;
      const dist = Math.hypot(
        plane.x - c.x,
        (plane.y - c.y) * 1.15,
      );
      if (dist < c.r) hit('STORM CLOUD');
    }
  }
  for (const b of world.birds) {
    if (!b.taken && b.z <= 0 && Math.abs(b.z) < 160) {
      b.taken = true;
      const dist = Math.hypot(plane.x - b.x, plane.y - b.y);
      if (dist < BIRD.radius + 40) hit('BIRD STRIKE');
    }
  }

  // The ground is not a suggestion.
  if (plane.y <= 42 && plane.speed > 60) {
    world.over = true;
    world.crashed = true;
    world.cause = 'GROUND';
    events |= EVENT_CRASH | EVENT_OVER;
  }
  if (plane.fuel <= 0 && !world.over) {
    addMessage(world, 'OUT OF FUEL — gliding!', 'warn');
  }

  // Particles and messages age out.
  for (const p of world.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
  }
  world.particles = world.particles.filter((p) => p.life < p.ttl);
  for (const m of world.messages) m.t += dt;
  world.messages = world.messages.filter((m) => m.t < m.ttl);
  world.flash = Math.max(0, world.flash - dt * 1.6);
  world.shake = Math.max(0, world.shake - dt * 2.2);

  return events;
}

// Attract mode behind the title screen: the valley drifts by, no scoring.
export function attractWorld(world, plane, dt) {
  world.time += dt;
  const advance = 120 * 1.68781 * dt;
  for (const r of world.rings) r.z -= advance;
  for (const c of world.clouds) c.z -= advance;
  for (const b of world.birds) b.z -= advance;
  world.rings = world.rings.filter((r) => r.z > -400);
  world.clouds = world.clouds.filter((c) => c.z > -600);
  while (world.nextRingZ < 9000) seedRing(world, world.nextRingZ);
  plane.x = Math.sin(world.time * 0.25) * 160;
  plane.y = 240 + Math.sin(world.time * 0.4) * 40;
  plane.bank = Math.cos(world.time * 0.25) * 0.2;
}

export function worldSummary(world) {
  return {
    score: world.score,
    rings: world.ringsPassed,
    bestCombo: world.bestCombo,
    level: world.level,
  };
}

export { lerp };
