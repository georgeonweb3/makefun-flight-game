// render.js: everything the player sees, drawn on one canvas. Chase view over
// the Green Valley: golden-hour sky, mountain layers, a perspective ground
// of fields, river and road, the home runway, glowing rings, storm clouds,
// the courier plane itself, and a lit instrument HUD. All drawing is pure
// canvas 2D — no images, no network — so a screenshot is a render of this
// file and nothing else.

import { clamp, lerp } from './random.js';
import {
  COLORS,
  FOCAL,
  HORIZON_Y,
  RING,
  VALLEY_HALF_WIDTH,
  VIEW_H,
  VIEW_W,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

// Project a world point (x feet lateral, y feet up, z feet ahead) to the
// screen. The camera rides just behind and above the plane: at z = 0 a point
// at the plane's altitude lands on the plane's screen position, and the
// ground rushes to the bottom edge as it closes in.
export const PLANE_SCREEN_Y = 468;
export function project(plane, x, y, z) {
  const s = FOCAL / Math.max(60, z + FOCAL);
  const horizon = HORIZON_Y + (plane.y - 220) * 0.1 - plane.pitch * 260;
  return {
    x: VIEW_W / 2 + (x - plane.x * 0.92) * s * 0.85,
    y:
      horizon +
      (PLANE_SCREEN_Y - horizon) * s +
      (plane.y - y) * s * 1.25,
    s,
  };
}

function sky(ctx, plane, time) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 120);
  g.addColorStop(0, COLORS.skyTop);
  g.addColorStop(0.55, COLORS.skyMid);
  g.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, HORIZON_Y + 130);
  // Low sun, stage right, with a halo.
  const sunX = VIEW_W * 0.78 - plane.x * 0.02;
  const sunY = HORIZON_Y - 105 - plane.pitch * 120;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, COLORS.sunCore);
  halo.addColorStop(0.25, COLORS.sunGlow);
  halo.addColorStop(1, 'rgba(255,207,125,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = COLORS.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();
  // A few high clouds drifting.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 331 + time * 6) % (VIEW_W + 320)) - 160;
    const cy = 52 + (i % 3) * 46 - plane.y * 0.02;
    cloudPuff(ctx, cx, cy, 46 + (i % 2) * 22, 0.8);
  }
}

function cloudPuff(ctx, x, y, r, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.arc(x + r * 0.5, y + r * 0.1, r * 0.45, 0, Math.PI * 2);
  ctx.arc(x - r * 0.5, y + r * 0.12, r * 0.42, 0, Math.PI * 2);
  ctx.arc(x + r * 0.1, y - r * 0.28, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function mountains(ctx, plane, time) {
  // Two jagged ridges, parallaxed by the plane's lateral position.
  const layers = [
    { color: COLORS.mountainFar, amp: 46, base: HORIZON_Y - 6, shift: 0.03, seed: 7 },
    { color: COLORS.mountainNear, amp: 66, base: HORIZON_Y + 4, shift: 0.07, seed: 23 },
  ];
  for (const L of layers) {
    ctx.fillStyle = L.color;
    ctx.beginPath();
    ctx.moveTo(-4, HORIZON_Y + 120);
    for (let x = -4; x <= VIEW_W + 4; x += 42) {
      const n = Math.sin((x + L.seed * 131 + plane.x * L.shift * 40) * 0.011 + L.seed) *
        Math.cos((x + L.seed * 57) * 0.004 + L.seed * 2);
      ctx.lineTo(x, L.base - Math.abs(n) * L.amp - 8);
    }
    ctx.lineTo(VIEW_W + 4, HORIZON_Y + 120);
    ctx.closePath();
    ctx.fill();
  }
}

// The valley floor: perspective bands of field, with a river on the left
// and a road on the right, both snaking gently down the valley.
function ground(ctx, plane, world, time) {
  const horizon = HORIZON_Y + (plane.y - 220) * 0.1 - plane.pitch * 260;
  ctx.fillStyle = COLORS.fieldB;
  ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
  const steps = 26;
  const zMax = 9000;
  // Field bands: nearer bands are taller on screen, so step z geometrically.
  // Each band is split into three lateral plots, so the valley reads as a
  // patchwork of fields instead of flat stripes.
  let prev = null;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const z = 40 + (zMax - 40) * t * t;
    const left = project(plane, -VALLEY_HALF_WIDTH, 0, z);
    const right = project(plane, VALLEY_HALF_WIDTH, 0, z);
    if (prev) {
      const edges = [-VALLEY_HALF_WIDTH, -300, 300, VALLEY_HALF_WIDTH];
      const palette = [COLORS.fieldA, COLORS.fieldB, COLORS.fieldC];
      for (let seg = 0; seg < 3; seg += 1) {
        const a0 = project(plane, edges[seg], 0, prev.z);
        const a1 = project(plane, edges[seg + 1], 0, prev.z);
        const b0 = project(plane, edges[seg], 0, z);
        const b1 = project(plane, edges[seg + 1], 0, z);
        const hash = (i * 7 + seg * 13 + world.seed) % 3;
        ctx.fillStyle = palette[(hash + (i % 2)) % 3];
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.moveTo(a0.x, a0.y);
        ctx.lineTo(a1.x, a1.y);
        ctx.lineTo(b1.x, b1.y);
        ctx.lineTo(b0.x, b0.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Tree dots along the field edges, sparse.
      if (i % 3 === 0) {
        ctx.fillStyle = '#3f6d2a';
        for (const tx of [-760, -420, 430, 780]) {
          const p = project(plane, tx + Math.sin(z * 0.01 + tx) * 60, 0, z);
          if (p.s > 0.12) {
            ctx.beginPath();
            ctx.arc(p.x, p.y - 4 * p.s, Math.max(1.5, 7 * p.s), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    prev = { left, right, z };
  }
  // Distance haze: the far valley melts into the golden-hour sky.
  const haze = ctx.createLinearGradient(0, horizon, 0, horizon + 260);
  haze.addColorStop(0, 'rgba(247,201,139,0.4)');
  haze.addColorStop(1, 'rgba(247,201,139,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon, VIEW_W, 260);
  // River (left) and road (right) as projected ribbons.
  ribbon(ctx, plane, (z) => -430 + Math.sin(z * 0.00045) * 260, COLORS.river, 85, 9000);
  ribbon(ctx, plane, (z) => 520 + Math.sin(z * 0.0003 + 2) * 180, COLORS.road, 26, 9000);
  // The home runway, while it is still in view ahead.
  const rz0 = -plane.distance - 300;
  const rz1 = -plane.distance + 2600;
  if (rz1 > 120) {
    const zNear = Math.max(120, rz0);
    const a = project(plane, -70, 0, zNear);
    const b = project(plane, 70, 0, zNear);
    const c = project(plane, 70, 0, rz1);
    const d = project(plane, -70, 0, rz1);
    ctx.fillStyle = COLORS.runway;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
    // Centre dashes.
    ctx.fillStyle = COLORS.runwayMark;
    for (let z = zNear; z < rz1; z += 420) {
      const p1 = project(plane, -6, 0, z);
      const p2 = project(plane, 6, 0, z + 150);
      const w = Math.max(1, 10 * p1.s);
      ctx.fillRect(p1.x - w / 2, p1.y, w, Math.max(2, (p2.y - p1.y) * 0.7));
    }
    // Threshold bars at the near end.
    if (rz0 > 100) {
      const p = project(plane, 0, 0, rz0 + 60);
      ctx.fillStyle = COLORS.runwayMark;
      ctx.font = `bold ${Math.max(10, 26 * p.s)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('27', p.x, p.y - 10);
    }
  }
}

function ribbon(ctx, plane, xAt, color, halfWidth, zMax) {
  ctx.fillStyle = color;
  ctx.beginPath();
  let started = false;
  for (let z = 9000; z >= 40; z -= 240) {
    const cx = xAt(z);
    const a = project(plane, cx - halfWidth, 0, z);
    const b = project(plane, cx + halfWidth, 0, z);
    if (!started) {
      ctx.moveTo(a.x, a.y);
      started = true;
    } else {
      ctx.lineTo(a.x, a.y);
    }
    void b;
  }
  for (let z = 40; z <= 9000; z += 240) {
    const cx = xAt(z);
    const b = project(plane, cx + halfWidth, 0, z);
    ctx.lineTo(b.x, b.y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawRing(ctx, plane, ring) {
  if (ring.z < 40 || ring.z > 9000) return;
  const p = project(plane, ring.x, ring.y, ring.z);
  const r = Math.max(2, RING.radius * p.s * 0.85);
  if (r < 2 || p.y < -80 || p.y > VIEW_H + 80) return;
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.4, p.x, p.y, r * 1.9);
  glow.addColorStop(0, 'rgba(255,210,62,0.28)');
  glow.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, 0.92);
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.strokeStyle = COLORS.ring;
  ctx.shadowColor = COLORS.ringGlow;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Chevrons above the ring point the way in.
  if (ring.z < 2600) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `bold ${Math.max(11, 20 * p.s)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('▼', p.x, p.y - r - 10);
  }
}

function drawFuel(ctx, plane, f, time) {
  if (f.taken || f.z < 40 || f.z > 9000) return;
  const p = project(plane, f.x, f.y, f.z);
  const r = Math.max(3, 26 * p.s);
  const bob = Math.sin(time * 3 + f.x) * 4 * p.s;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.shadowColor = '#39d353';
  ctx.shadowBlur = 14;
  ctx.fillStyle = COLORS.fuelCan;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(9, r * 0.9)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F', 0, 1);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function drawCloud(ctx, plane, c, time) {
  if (c.z < 30 || c.z > 9000) return;
  const wob = Math.sin(c.wobble) * 24;
  const p = project(plane, c.x + wob, c.y, c.z);
  const r = Math.max(4, c.r * p.s * 0.85);
  if (p.y < -100 || p.y > VIEW_H + 100) return;
  ctx.fillStyle = c.storm
    ? 'rgba(74,78,96,0.92)'
    : 'rgba(255,255,255,0.92)';
  cloudPuff(ctx, p.x, p.y, r, 1);
  if (c.storm) {
    // Lightning tint + a warning bolt flicker.
    ctx.fillStyle = 'rgba(255,210,62,0.9)';
    ctx.font = `bold ${Math.max(10, 22 * p.s)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('⚡', p.x, p.y - r * 0.7);
  }
}

function drawBird(ctx, plane, b) {
  if (b.z < 30 || b.z > 9000) return;
  const p = project(plane, b.x, b.y, b.z);
  const s = Math.max(0.4, 26 * p.s * 0.12);
  const flap = Math.sin(b.flap) * 0.7;
  ctx.strokeStyle = COLORS.bird;
  ctx.lineWidth = Math.max(1.5, 3 * p.s);
  ctx.beginPath();
  ctx.moveTo(p.x - 14 * s, p.y - flap * 8 * s);
  ctx.quadraticCurveTo(p.x, p.y + 3 * s, p.x + 14 * s, p.y - flap * 8 * s);
  ctx.stroke();
}

// The courier plane, seen from behind and slightly above: red fuselage,
// cream wings, blue trim, a spinning prop disc and blinking nav lights.
function drawPlane(ctx, plane, time, screen) {
  const cx = VIEW_W / 2;
  const cy = PLANE_SCREEN_Y + plane.pitch * 60;
  const bank = plane.bank;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  // Soft shadow on the ground far below.
  ctx.restore();
  const groundP = project(plane, plane.x, 0, 260);
  ctx.save();
  ctx.globalAlpha = clamp(0.34 - plane.y / 2400, 0.06, 0.3);
  ctx.fillStyle = '#1d2b1a';
  ctx.beginPath();
  ctx.ellipse(groundP.x, groundP.y + 6, 46 * groundP.s + 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  const scale = 1 + plane.pitch * 0.4;
  ctx.scale(scale, scale);
  // Wings.
  ctx.fillStyle = COLORS.planeWing;
  ctx.beginPath();
  ctx.moveTo(-14, 2);
  ctx.lineTo(-118, 16);
  ctx.lineTo(-112, 30);
  ctx.lineTo(-12, 14);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, 2);
  ctx.lineTo(118, 16);
  ctx.lineTo(112, 30);
  ctx.lineTo(12, 14);
  ctx.closePath();
  ctx.fill();
  // Tail.
  ctx.fillStyle = COLORS.planeTrim;
  ctx.beginPath();
  ctx.moveTo(-8, -34);
  ctx.lineTo(-44, -58);
  ctx.lineTo(-38, -64);
  ctx.lineTo(-4, -44);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -34);
  ctx.lineTo(44, -58);
  ctx.lineTo(38, -64);
  ctx.lineTo(4, -44);
  ctx.closePath();
  ctx.fill();
  // Fuselage.
  const body = ctx.createLinearGradient(0, -70, 0, 26);
  body.addColorStop(0, '#ff6a4d');
  body.addColorStop(0.5, COLORS.planeBody);
  body.addColorStop(1, '#a3230f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.quadraticCurveTo(20, -40, 17, 4);
  ctx.quadraticCurveTo(15, 22, 0, 26);
  ctx.quadraticCurveTo(-15, 22, -17, 4);
  ctx.quadraticCurveTo(-20, -40, 0, -72);
  ctx.fill();
  // Cockpit glass.
  ctx.fillStyle = '#bfe6ff';
  ctx.beginPath();
  ctx.ellipse(0, -34, 10, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-3, -40, 3.5, 8, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Prop disc, spinning.
  const propA = (time * 22) % Math.PI;
  ctx.save();
  ctx.translate(0, -70);
  ctx.rotate(propA);
  ctx.fillStyle = 'rgba(40,40,50,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 4, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(0, -70, 5, 0, Math.PI * 2);
  ctx.fill();
  // Nav lights, blinking.
  const blink = Math.sin(time * 5) > 0;
  ctx.fillStyle = blink ? '#ff4040' : '#7a2020';
  ctx.beginPath();
  ctx.arc(-116, 22, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = blink ? '#40ff70' : '#1d5c2a';
  ctx.beginPath();
  ctx.arc(116, 22, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  void screen;
}

function drawParticles(ctx, plane, world) {
  for (const p of world.particles) {
    const alpha = 1 - p.life / p.ttl;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 + p.x * 0.12, 468 + p.y * 0.12, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- HUD -----------------------------------------------------------------

function gauge(ctx, x, y, r, label, value, max, unit, warnBelow) {
  ctx.save();
  ctx.translate(x, y);
  // Lit dial.
  const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  g.addColorStop(0, 'rgba(16,34,52,0.92)');
  g.addColorStop(1, 'rgba(8,18,30,0.92)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(234,246,255,0.85)';
  ctx.stroke();
  // Ticks.
  ctx.strokeStyle = 'rgba(159,198,224,0.8)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8));
    ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  const frac = clamp(value / max, 0, 1);
  const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle =
    warnBelow !== undefined && value < warnBelow
      ? COLORS.hudWarn
      : COLORS.hudGood;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12));
  ctx.stroke();
  ctx.fillStyle = COLORS.hud;
  ctx.font = `bold ${Math.round(r * 0.42)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), 0, r * 0.34);
  ctx.font = `${Math.round(r * 0.24)}px system-ui, sans-serif`;
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(label, 0, -r * 0.52);
  ctx.fillText(unit, 0, r * 0.58);
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(8,18,30,0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4);
  ctx.strokeStyle = 'rgba(234,246,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
}

function drawHud(ctx, plane, world, time) {
  // Top-left: score, level, rings.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,18,30,0.72)';
  roundRect(ctx, 16, 14, 250, 84, 10);
  ctx.fill();
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), 30, 48);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(`LEVEL ${world.level}  ·  RINGS ${world.ringsThisLevel}/12`, 30, 72);
  ctx.fillStyle = world.combo > 1 ? COLORS.ring : COLORS.hudDim;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(
    world.combo > 1 ? `COMBO x${world.combo}` : 'FLY THE RINGS',
    30,
    90,
  );
  // Ring progress dots.
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle =
      i < world.ringsThisLevel ? COLORS.ring : 'rgba(234,246,255,0.35)';
    ctx.beginPath();
    ctx.arc(30 + i * 19, 106, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Heading tape, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,18,30,0.72)';
  roundRect(ctx, VIEW_W / 2 - 130, 14, 260, 34, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 17px system-ui, sans-serif';
  const hdg = Math.round(plane.heading);
  ctx.fillText(
    `HDG ${String(hdg).padStart(3, '0')}°  ·  ${compassPoint(hdg)}`,
    VIEW_W / 2,
    37,
  );
  // Top-right: fuel + hull.
  bar(ctx, VIEW_W - 250, 34, 220, 16, plane.fuel / 100,
    plane.fuel < 25 ? COLORS.hudWarn : COLORS.hudGood, 'FUEL');
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HULL', VIEW_W - 250, 74);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < plane.hull ? COLORS.hudGood : 'rgba(255,90,78,0.4)';
    ctx.beginPath();
    ctx.arc(VIEW_W - 196 + i * 26, 70, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(8,18,30,0.72)';
  roundRect(ctx, VIEW_W - 250, 84, 234, 24, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('P pause · M sound · R restart', VIEW_W - 22, 100);

  // Bottom instruments: airspeed, altitude, vertical speed.
  gauge(ctx, 84, VIEW_H - 84, 56, 'AIRSPEED', plane.speed, 200, 'kts',
    plane.stalled ? 999 : undefined);
  gauge(ctx, 210, VIEW_H - 84, 56, 'ALTITUDE', plane.y, 650, 'ft', 60);
  // Vertical-speed needle, small.
  ctx.save();
  ctx.translate(318, VIEW_H - 84);
  ctx.fillStyle = 'rgba(8,18,30,0.72)';
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(234,246,255,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const vs = clamp(plane.vspeed / 150, -1, 1);
  ctx.strokeStyle = COLORS.hudGood;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -vs * 22);
  ctx.stroke();
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('V/S', 0, 26);
  ctx.restore();

  // Warnings, centre screen.
  if (plane.fuel < 25 && !world.over) {
    ctx.fillStyle = COLORS.hudWarn;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ LOW FUEL — CATCH A GREEN CAN ⚠', VIEW_W / 2, 150);
  }
  if (plane.y <= 70 && !world.over) {
    ctx.fillStyle = COLORS.hudWarn;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PULL UP!', VIEW_W / 2, 180);
  }
  // Messages.
  ctx.textAlign = 'center';
  world.messages.forEach((m, i) => {
    const alpha = 1 - m.t / m.ttl;
    ctx.globalAlpha = alpha;
    ctx.fillStyle =
      m.kind === 'warn' ? COLORS.hudWarn : m.kind === 'good' ? COLORS.hudGood : COLORS.hud;
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(m.text, VIEW_W / 2, 210 + i * 30);
  });
  ctx.globalAlpha = 1;
  // Damage flash + shake are applied by the caller via ctx transform.
}

function compassPoint(hdg) {
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return pts[Math.round(hdg / 45) % 8];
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

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,18,30,0.82)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, plane, world, best, time) {
  ctx.fillStyle = 'rgba(10,20,34,0.34)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 330, 48, 660, 356);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ring;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SKY COURIER', VIEW_W / 2, 128);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Ring Run over the Green Valley', VIEW_W / 2, 166);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Thread 12 golden rings to finish a delivery.', VIEW_W / 2, 204);
  ctx.fillText('Catch green fuel cans. Dodge storm clouds and birds.', VIEW_W / 2, 230);
  ctx.fillText('Three hits and the courier goes down.', VIEW_W / 2, 256);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('A / D or ← → — steer      W / S — climb & descend', VIEW_W / 2, 300);
  ctx.fillText('↑ / ↓ — throttle      SPACE — boost      P pause      M sound', VIEW_W / 2, 326);
  const pulse = 0.8 + Math.sin(time * 3) * 0.2;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = COLORS.ring;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY', VIEW_W / 2, 372);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(
    best > 0 ? `BEST SCORE ${best}` : 'First flight? The valley is waiting.',
    VIEW_W / 2,
    396,
  );
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10,20,34,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 220, VIEW_H / 2 - 90, 440, 180);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 8);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('P to resume · R to restart', VIEW_W / 2, VIEW_H / 2 + 34);
}

function drawEnd(ctx, world, best, plane, time) {
  ctx.fillStyle = 'rgba(10,20,34,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const complete = world.levelDone && !world.crashed;
  panel(ctx, VIEW_W / 2 - 300, 100, 600, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = complete ? COLORS.hudGood : COLORS.hudWarn;
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(
    complete ? 'DELIVERY COMPLETE!' : 'COURIER DOWN',
    VIEW_W / 2,
    170,
  );
  ctx.fillStyle = COLORS.hud;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(
    complete
      ? `Level ${world.level} flown — the valley cheers you on.`
      : world.cause === 'GROUND'
        ? 'You kissed the grass at full speed.'
        : world.cause === 'STORM CLOUD'
          ? 'A storm cloud tore the wings off.'
          : 'A bird met the propeller. The bird won.',
    VIEW_W / 2,
    208,
  );
  const rows = [
    ['SCORE', String(world.score)],
    ['RINGS FLOWN', String(world.ringsPassed)],
    ['BEST COMBO', `x${world.bestCombo}`],
    ['DISTANCE', `${Math.round(plane.distance / 5280 * 10) / 10} mi`],
    ['BEST SCORE', String(Math.max(best, world.score))],
  ];
  ctx.font = 'bold 20px system-ui, sans-serif';
  rows.forEach(([k, v], i) => {
    const y = 256 + i * 34;
    ctx.fillStyle = COLORS.hudDim;
    ctx.textAlign = 'right';
    ctx.fillText(k, VIEW_W / 2 - 12, y);
    ctx.fillStyle = COLORS.hud;
    ctx.textAlign = 'left';
    ctx.fillText(v, VIEW_W / 2 + 12, y);
  });
  const pulse = 0.8 + Math.sin(time * 3) * 0.2;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = COLORS.ring;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    complete ? 'PRESS ENTER — NEXT VALLEY' : 'PRESS R TO FLY AGAIN',
    VIEW_W / 2,
    452,
  );
  ctx.globalAlpha = 1;
}

// ---- frame ----------------------------------------------------------------

export function render(ctx, state) {
  const { plane, world, screen, time, best } = state;
  ctx.save();
  if (world.shake > 0) {
    const m = world.shake * 7;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  sky(ctx, plane, time);
  mountains(ctx, plane, time);
  ground(ctx, plane, world, time);
  for (const r of world.rings) drawRing(ctx, plane, r);
  // Guide line to the next ring: a dashed thread from the nose so the
  // player always knows where the delivery is.
  if (screen === SCREEN_PLAY) {
    const next = world.rings.find((r) => r.z > 0 && !r.passed);
    if (next && next.z < 3500) {
      const p = project(plane, next.x, next.y, next.z);
      ctx.save();
      ctx.setLineDash([7, 9]);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(VIEW_W / 2, PLANE_SCREEN_Y - 40);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(234,246,255,0.9)';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(next.z)} ft`, p.x, p.y + RING.radius * p.s * 0.85 + 22);
    }
  }
  for (const f of world.fuels) drawFuel(ctx, plane, f, time);
  for (const c of world.clouds) drawCloud(ctx, plane, c, time);
  for (const b of world.birds) drawBird(ctx, plane, b);
  // Speed lines at high speed.
  if (plane.speed > 150 && screen === SCREEN_PLAY) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const y = 120 + ((i * 97 + Math.floor(time * 900)) % 520);
      const x = (i % 2 === 0 ? 30 : VIEW_W - 30) + (i % 3) * 14;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (i % 2 === 0 ? 90 : -90), y + 8);
      ctx.stroke();
    }
  }
  drawPlane(ctx, plane, time, screen);
  drawParticles(ctx, plane, world);
  // Damage flash.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,40,30,${world.flash * 0.28})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Vignette.
  const vg = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42,
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95,
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.26)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();

  if (screen === SCREEN_PLAY || screen === SCREEN_PAUSE) {
    drawHud(ctx, plane, world, time);
  }
  if (screen === SCREEN_TITLE) drawTitle(ctx, plane, world, best, time);
  if (screen === SCREEN_PAUSE) drawPause(ctx);
  if (screen === SCREEN_OVER) drawEnd(ctx, world, best, plane, time);
  if (screen === SCREEN_COMPLETE) drawEnd(ctx, world, best, plane, time);
}
