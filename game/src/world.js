// The Veil Nebula in v6: twelve charted systems strung from Home
// Anchorage on the west rim to the Heart of the Veil in the east, plus
// six hidden echo signals adrift between the systems. A system holds
// planets of one of eight kinds and at most one hidden feature — a fuel
// vent, a relic cache, a storm cell, or nothing but rock. Echoes are
// placed off the main route so a scan, not a straight flight, finds them.
// Everything is seeded: seed 1 always builds this exact nebula.
import { mulberry32, range, pick } from './rng.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const SYSTEM_COUNT = 12;
export const EXPEDITION_DAYS = 60;
export const START_FUEL = 100;
export const ECHO_COUNT = 6;

export const PLANET_KINDS = {
  ember: { name: 'Ember world', base: '#c1440e', dark: '#5f1d05', glow: '#ff7a2f', ring: false },
  ocean: { name: 'Ocean world', base: '#1d6fb8', dark: '#0a2e52', glow: '#4fc3ff', ring: false },
  ringed: { name: 'Ringed giant', base: '#c9a35f', dark: '#6d5326', glow: '#ffe1a1', ring: true },
  ice: { name: 'Ice world', base: '#a8d8e8', dark: '#4a7d94', glow: '#dff6ff', ring: false },
  crater: { name: 'Cratered rock', base: '#8d7d6b', dark: '#453a2f', glow: '#d8c3a5', ring: false },
  verdant: { name: 'Verdant world', base: '#3f9e4d', dark: '#14532a', glow: '#8dff9e', ring: false },
  storm: { name: 'Storm world', base: '#7a5fc0', dark: '#33244d', glow: '#c9a8ff', ring: true },
  bone: { name: 'Bone-white dead world', base: '#ddd5c2', dark: '#8a8271', glow: '#fffbe8', ring: false },
};

const SYSTEM_NAMES = [
  'Home Anchorage', 'Tallow Drift', 'The Pale Sisters', 'Cinder Choir',
  'Glasshouse', 'Marrow Deep', 'The Widow Star', 'Salt Cathedral',
  'Hollow Choir', 'The Long Night', 'Ember Court', 'Heart of the Veil',
];

const PLANET_NAMES = [
  'Ash', 'Bram', 'Celia', 'Dusk', 'Ember', 'Fallow', 'Gilt', 'Harrow',
  'Ivo', 'Juno', 'Kest', 'Lumen', 'Mire', 'Nadir', 'Orin', 'Pell',
  'Quill', 'Rook', 'Sable', 'Tarn', 'Umbra', 'Vey', 'Wren', 'Yara',
  'Bex', 'Corin', 'Dara', 'Elowen', 'Fenn', 'Galen', 'Hessa', 'Ilya',
  'Joren', 'Kira', 'Lorel', 'Mira', 'Nyx', 'Ostro', 'Perrin', 'Tove',
];

export function planetKindList() {
  return Object.keys(PLANET_KINDS);
}

export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 220; i++) {
    stars.push({
      x: rng() * WORLD_WIDTH,
      y: rng() * WORLD_HEIGHT,
      r: range(rng, 0.5, 1.8),
      twinkle: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }
  const clouds = [];
  const cloudTints = ['#3b2a6e', '#0e4d5c', '#6e2a3b', '#24406e', '#5c3a0e', '#1c3a5e', '#4a1e4e'];
  for (let i = 0; i < 11; i++) {
    clouds.push({
      x: range(rng, 60, WORLD_WIDTH - 60),
      y: range(rng, 90, WORLD_HEIGHT - 90),
      r: range(rng, 130, 260),
      tint: pick(rng, cloudTints),
      alpha: range(rng, 0.10, 0.22),
    });
  }
  const systems = [];
  const usedNames = new Set();
  for (let i = 0; i < SYSTEM_COUNT; i++) {
    const t = i / (SYSTEM_COUNT - 1);
    const x = 110 + t * 1020 + range(rng, -28, 28);
    const y = 350 + Math.sin(t * Math.PI * 1.6) * 190 + range(rng, -34, 34);
    const planetCount = i === 0 ? 2 : 1 + Math.floor(rng() * 3);
    const planets = [];
    for (let p = 0; p < planetCount; p++) {
      let pname = pick(rng, PLANET_NAMES);
      while (usedNames.has(pname)) pname = pick(rng, PLANET_NAMES);
      usedNames.add(pname);
      const kind = pick(rng, planetKindList());
      const orbit = 34 + p * 26 + range(rng, -4, 8);
      planets.push({
        name: pname,
        kind,
        orbit,
        angle: range(rng, 0, Math.PI * 2),
        size: kind === 'ringed' || kind === 'storm' ? range(rng, 17, 22) : range(rng, 11, 17),
        spin: range(rng, 0.05, 0.3) * (rng() < 0.5 ? -1 : 1),
        surveyed: false,
        discovery: null,
      });
    }
    let feature = 'none';
    if (i === 0) feature = 'anchorage';
    else if (i === SYSTEM_COUNT - 1) feature = 'heart';
    else {
      const roll = rng();
      if (roll < 0.30) feature = 'vent';
      else if (roll < 0.58) feature = 'relic';
      else if (roll < 0.78) feature = 'storm';
      else feature = 'none';
    }
    systems.push({
      id: i,
      name: SYSTEM_NAMES[i],
      x: Math.round(x),
      y: Math.round(Math.max(96, Math.min(592, y))),
      planets,
      feature,
      charted: i === 0,
      scanned: i === 0,
      harvested: false,
      stormHit: false,
      stormAngle: range(rng, 0, Math.PI * 2),
    });
  }

  // Push neighbouring systems apart so no two labels or orbits collide.
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    for (let a = 0; a < systems.length; a++) {
      for (let b = a + 1; b < systems.length; b++) {
        const sa = systems[a];
        const sb = systems[b];
        const dx = sb.x - sa.x;
        const dy = sb.y - sa.y;
        const d = Math.hypot(dx, dy);
        const min = 155;
        if (d >= min || d === 0) continue;
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        sa.x = Math.round(Math.max(96, Math.min(1170, sa.x - nx * push)));
        sa.y = Math.round(Math.max(100, Math.min(592, sa.y - ny * push)));
        sb.x = Math.round(Math.max(96, Math.min(1170, sb.x + nx * push)));
        sb.y = Math.round(Math.max(100, Math.min(592, sb.y + ny * push)));
        moved = true;
      }
    }
    if (!moved) break;
  }
  // Six echo signals: hidden points adrift between systems, each bound to
  // one entry of the echo catalogue (echo.js). They sit off the main
  // route, at least 90px from any system, so only a scan finds them.
  const echoes = [];
  for (let e = 0; e < ECHO_COUNT; e++) {
    let x = 0;
    let y = 0;
    let ok = false;
    let tries = 0;
    while (!ok && tries < 60) {
      tries++;
      x = range(rng, 130, WORLD_WIDTH - 130);
      y = range(rng, 110, WORLD_HEIGHT - 130);
      ok = systems.every((s) => Math.hypot(s.x - x, s.y - y) > 90)
        && echoes.every((o) => Math.hypot(o.x - x, o.y - y) > 170);
    }
    echoes.push({ id: e, x: Math.round(x), y: Math.round(y), revealed: false, decoded: false, marked: false });
  }
  return { seed, stars, clouds, systems, echoes };
}

export function systemById(world, id) {
  return world.systems.find((s) => s.id === id);
}

export function echoById(world, id) {
  return world.echoes.find((e) => e.id === id);
}

export function chartProgress(world) {
  const done = world.systems.filter((s) => s.charted).length;
  return { done, total: world.systems.length, pct: Math.round((done / world.systems.length) * 100) };
}

export function echoProgress(world) {
  const done = world.echoes.filter((e) => e.decoded).length;
  return { done, total: world.echoes.length };
}
