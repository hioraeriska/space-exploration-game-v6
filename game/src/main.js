// VEILWARDEN v6 — bootstrap, input and the game loop. One canvas, one
// loop: read the pointer and keys, move the two vessels on thrust and
// drift, scan, survey and decode echoes when the player asks, buy
// upgrades from the panel, pause, and save the expedition to local
// storage so it can be continued. In shot mode (?shot=start|play|survey|
// end) the game builds a fixed state and renders one frozen frame, so
// screenshots are real renders of this code.
import { generateWorld, systemById, START_FUEL, EXPEDITION_DAYS } from './world.js';
import { createFleet, steerToward, applyThrust, integrateVessel, fuelCostFor, daysFor, skiffBeyondTether } from './ships.js';
import { createLog, logDiscovery, scanFrom, surveyPlanet, decodeEcho, checkStormCrossing, checkEnd, describeFeature, planetPosition } from './scan.js';
import { makeRenderer, renderGame } from './render.js';
import { ensureAudio, setMuted, playScanPing, playDiscoveryChime, playHazardThud, playEchoChime, playUpgradeBlip, playArrival } from './audio.js';
import { buildShotState, shotTime } from './shots.js';
import { hashSeed } from './rng.js';
import { createUpgrades, buyUpgrade, decodeCost } from './echo.js';

const BOUNDS = { x0: 16, x1: 1264, y0: 60, y1: 636 };
const SAVE_KEY = 'veilwarden-v6-save';

function readQuery() {
  const params = new URLSearchParams(window.location.search);
  return {
    shot: params.get('shot'),
    seed: params.get('seed') ? Number(params.get('seed')) || hashSeed(params.get('seed')) : 1,
  };
}

export function createGameState(seed) {
  const world = generateWorld(seed);
  const home = systemById(world, 0);
  return {
    world,
    fleet: createFleet(home),
    log: createLog(),
    fuel: START_FUEL,
    days: 1,
    relics: 0,
    echoesDecoded: 0,
    discoveries: [],
    upgrades: createUpgrades(),
    phase: 'title',
    selectedVessel: 'skiff',
    selectedSystem: systemById(world, 0),
    routeLabel: null,
    pulse: null,
    banner: null,
    upgradePanel: false,
    upgradeRows: [],
    hasSave: false,
    saveNote: '',
  };
}

// The expedition auto-saves after every chart, decode and purchase, so
// a closed tab never loses the run. A save that fails to write (private
// mode, no storage) is ignored — the game never depends on it.
export function saveExpedition(state) {
  try {
    const data = {
      seed: state.world.seed,
      fuel: state.fuel,
      days: state.days,
      relics: state.relics,
      echoesDecoded: state.echoesDecoded,
      discoveries: state.discoveries,
      upgrades: state.upgrades,
      charted: state.world.systems.filter((s) => s.charted).map((s) => s.id),
      scanned: state.world.systems.filter((s) => s.scanned).map((s) => s.id),
      surveyed: state.world.systems.flatMap((s) => s.planets.map((p, i) => (p.surveyed ? `${s.id}:${i}` : null)).filter(Boolean)),
      harvested: state.world.systems.filter((s) => s.harvested).map((s) => s.id),
      echoes: state.world.echoes.map((e) => ({ id: e.id, revealed: e.revealed, decoded: e.decoded })),
      fleet: {
        mothership: { x: state.fleet.mothership.x, y: state.fleet.mothership.y },
        skiff: { x: state.fleet.skiff.x, y: state.fleet.skiff.y },
      },
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Storage is a convenience, never a requirement.
  }
}

export function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function loadExpedition(state, data) {
  const fresh = createGameState(data.seed);
  fresh.fuel = data.fuel;
  fresh.days = data.days;
  fresh.relics = data.relics;
  fresh.echoesDecoded = data.echoesDecoded || 0;
  fresh.discoveries = data.discoveries || [];
  fresh.upgrades = { ...createUpgrades(), ...(data.upgrades || {}) };
  for (const id of data.charted || []) systemById(fresh.world, id).charted = true;
  for (const id of data.scanned || []) systemById(fresh.world, id).scanned = true;
  for (const key of data.surveyed || []) {
    const [sid, pi] = key.split(':').map(Number);
    systemById(fresh.world, sid).planets[pi].surveyed = true;
  }
  for (const id of data.harvested || []) systemById(fresh.world, id).harvested = true;
  for (const e of data.echoes || []) {
    const echo = fresh.world.echoes.find((x) => x.id === e.id);
    if (echo) { echo.revealed = e.revealed; echo.decoded = e.decoded; }
  }
  if (data.fleet) {
    fresh.fleet.mothership.x = data.fleet.mothership.x;
    fresh.fleet.mothership.y = data.fleet.mothership.y;
    fresh.fleet.skiff.x = data.fleet.skiff.x;
    fresh.fleet.skiff.y = data.fleet.skiff.y;
  }
  fresh.phase = 'playing';
  return fresh;
}

function startGame(canvas) {
  const query = readQuery();
  const ctx = makeRenderer(canvas);
  let state;
  let frozen = false;
  if (query.shot) {
    state = buildShotState(query.shot, query.seed);
    frozen = true;
    document.body.classList.add('shot');
  } else {
    state = createGameState(query.seed);
    const save = readSave();
    if (save) {
      state.hasSave = true;
      state.saveNote = `Day ${save.days}, ${save.charted.length}/12 charted, ${save.echoesDecoded || 0}/6 echoes`;
    }
    logDiscovery(state.log, 'Expedition begins. Wayfinder and Kite leave Home Anchorage.', 'info');
    logDiscovery(state.log, 'Sixty days to chart twelve systems. Fuel is life.', 'info');
  }
  const game = { state, canvas, ctx, frozen, keys: {}, muted: false };
  window.__veilwarden = { state, version: 'v6' };
  wireInput(game);
  if (frozen) {
    renderGame(ctx, state, shotTime());
    document.title = 'VEILWARDEN READY';
    return game;
  }
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    tickGame(game, dt, now);
    renderGame(ctx, state, now);
    requestAnimationFrame(loop);
  };
  renderGame(ctx, state, performance.now());
  document.title = 'VEILWARDEN READY';
  requestAnimationFrame(loop);
  return game;
}

function wireInput(game) {
  const { canvas, state } = game;
  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    if (state.phase === 'title') {
      state.phase = 'playing';
      logDiscovery(state.log, 'Wayfinder answers the helm. The Veil waits.', 'info');
      return;
    }
    if (state.phase === 'won' || state.phase === 'lost') return;
    if (state.phase === 'paused') return;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    if (state.upgradePanel) {
      for (const row of state.upgradeRows || []) {
        if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) {
          const bought = buyUpgrade(state, row.id);
          if (bought) {
            playUpgradeBlip();
            logDiscovery(state.log, `Upgrade bought: ${bought.name}. The Wayfinder grows sharper.`, 'relic');
            saveExpedition(state);
          } else {
            playHazardThud();
            logDiscovery(state.log, 'That upgrade is owned already, or the relics are short.', 'hazard');
          }
          return;
        }
      }
      state.upgradePanel = false;
      return;
    }
    const echo = nearestEcho(state, x, y);
    if (echo) {
      tryDecode(game, echo);
      return;
    }
    setCourse(game, x, y);
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    game.keys[event.key.toLowerCase()] = true;
    if (event.key === ' ') event.preventDefault();
    if (state.phase === 'title') {
      if (event.key === 'Enter' || event.key === ' ') {
        state.phase = 'playing';
        return;
      }
      if (event.key === 'c' || event.key === 'C') {
        const save = readSave();
        if (save) {
          const loaded = loadExpedition(state, save);
          Object.assign(state, loaded);
          logDiscovery(state.log, 'The expedition resumes where it left off.', 'info');
        }
        return;
      }
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      restartGame(game);
      return;
    }
    if (event.key === 'm' || event.key === 'M') {
      game.muted = !game.muted;
      setMuted(game.muted);
      return;
    }
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') {
      if (state.upgradePanel) { state.upgradePanel = false; return; }
      if (state.phase === 'playing') state.phase = 'paused';
      else if (state.phase === 'paused') state.phase = 'playing';
      return;
    }
    if (state.phase !== 'playing') return;
    if (event.key === '1') state.selectedVessel = 'mothership';
    if (event.key === '2') state.selectedVessel = 'skiff';
    if (event.key === ' ') doScan(game);
    if (event.key === 'e' || event.key === 'E') doSurvey(game);
    if (event.key === 'q' || event.key === 'Q') tryDecode(game);
    if (event.key === 'u' || event.key === 'U') state.upgradePanel = !state.upgradePanel;
  });
  window.addEventListener('keyup', (event) => {
    game.keys[event.key.toLowerCase()] = false;
  });
}

function restartGame(game) {
  const query = readQuery();
  const fresh = createGameState(query.seed);
  const keep = game.state;
  keep.world = fresh.world;
  keep.fleet = fresh.fleet;
  keep.log = fresh.log;
  keep.fuel = fresh.fuel;
  keep.days = fresh.days;
  keep.relics = fresh.relics;
  keep.echoesDecoded = fresh.echoesDecoded;
  keep.discoveries = fresh.discoveries;
  keep.upgrades = fresh.upgrades;
  keep.phase = 'playing';
  keep.selectedVessel = 'skiff';
  keep.selectedSystem = fresh.selectedSystem;
  keep.routeLabel = null;
  keep.pulse = null;
  keep.banner = null;
  keep.upgradePanel = false;
  logDiscovery(keep.log, 'A new expedition leaves Home Anchorage.', 'info');
}

function nearestEcho(state, x, y) {
  let best = null;
  let bestD = 44;
  for (const echo of state.world.echoes) {
    if (!echo.revealed || echo.decoded) continue;
    const d = Math.hypot(echo.x - x, echo.y - y);
    if (d < bestD) {
      bestD = d;
      best = echo;
    }
  }
  return best;
}

function tryDecode(game, echo) {
  const { state } = game;
  if (echo) {
    const skiff = state.fleet.skiff;
    const d = Math.hypot(skiff.x - echo.x, skiff.y - echo.y);
    if (d > 64) {
      logDiscovery(state.log, 'The Kite must park beside the echo to decode it.', 'info');
      return;
    }
  }
  const outcome = decodeEcho(state);
  if (!outcome) {
    // decodeEcho already logged the fuel-short case; only add the
    // no-echo note when no revealed echo is actually in reach.
    const near = state.world.echoes.some((e) => e.revealed && !e.decoded
      && Math.hypot(state.fleet.skiff.x - e.x, state.fleet.skiff.y - e.y) <= 64);
    if (!near) logDiscovery(state.log, 'No echo in reach. Scan the dark, then fly the Kite close.', 'info');
    return;
  }
  playEchoChime();
  state.banner = { text: `◉ ECHO DECODED — ${outcome.entry.title.toUpperCase()}`, born: performance.now() };
  state.pulse = { x: outcome.echo.x, y: outcome.echo.y, born: performance.now() };
  saveExpedition(state);
}

function setCourse(game, x, y) {
  const { state } = game;
  const vessel = state.fleet[state.selectedVessel];
  const clicked = nearestSystem(state, x, y);
  if (clicked) state.selectedSystem = clicked;
  const d = Math.hypot(x - vessel.x, y - vessel.y);
  if (d < 12) return;
  if (state.selectedVessel === 'skiff') {
    const fromMother = Math.hypot(x - state.fleet.mothership.x, y - state.fleet.mothership.y);
    if (fromMother > 260 + (state.upgrades.longTether ? 140 : 0)) {
      logDiscovery(state.log, 'Kite cannot stray past her tether. Move the Wayfinder first.', 'hazard');
      playHazardThud();
      return;
    }
  }
  const cost = fuelCostFor(d, state.selectedVessel, state.upgrades);
  if (state.fuel < cost) {
    logDiscovery(state.log, `Not enough fuel for that course (${Math.round(cost)} needed).`, 'hazard');
    playHazardThud();
    return;
  }
  state.fuel = Math.max(0, state.fuel - cost);
  const days = daysFor(d, state.selectedVessel);
  if (days > 0) {
    state.days = Math.min(EXPEDITION_DAYS, state.days + days);
    logDiscovery(state.log, `${state.selectedVessel === 'mothership' ? 'Wayfinder' : 'Kite'} burns ${Math.round(cost)} fuel, ${days} day${days > 1 ? 's' : ''} pass.`, 'info');
  }
  vessel.target = { x, y };
  state.routeLabel = `${state.selectedVessel === 'mothership' ? 'WAYFINDER' : 'KITE'} → ${Math.round(cost)} fuel · ${days} day${days === 1 ? '' : 's'}`;
  playArrival();
}

function nearestSystem(state, x, y) {
  let best = null;
  let bestD = 60;
  for (const system of state.world.systems) {
    const d = Math.hypot(system.x - x, system.y - y);
    if (d < bestD) {
      bestD = d;
      best = system;
    }
  }
  return best;
}

function doScan(game) {
  const { state } = game;
  const vessel = state.fleet[state.selectedVessel];
  state.pulse = { x: vessel.x, y: vessel.y, born: performance.now() };
  const found = scanFrom(state, vessel.x, vessel.y);
  playScanPing();
  if (found.systems.length === 0 && found.echoes.length === 0) {
    logDiscovery(state.log, 'Scan answers: nothing new inside the sweep.', 'info');
    return;
  }
  for (const system of found.systems) {
    logDiscovery(state.log, `Scan answers: ${system.name} — ${describeFeature(system)}`, 'info');
  }
  for (const echo of found.echoes) {
    logDiscovery(state.log, 'Scan answers: an echo signal drifts in the dark. Fly the Kite close and press Q.', 'echo');
  }
}

function doSurvey(game) {
  const { state } = game;
  const skiff = state.fleet.skiff;
  let best = null;
  let bestD = 66 + (state.upgrades.deepSurvey ? 30 : 0);
  let bestIndex = 0;
  for (const system of state.world.systems) {
    for (let i = 0; i < system.planets.length; i++) {
      const planet = system.planets[i];
      if (planet.surveyed) continue;
      const pos = planetPosition(system, planet);
      const d = Math.hypot(skiff.x - pos.x, skiff.y - pos.y);
      if (d < bestD) {
        bestD = d;
        best = { system, planet };
        bestIndex = i;
      }
    }
  }
  if (!best) {
    logDiscovery(state.log, 'Nothing to survey here. Park the Kite beside an unsurveyed planet.', 'info');
    return;
  }
  const outcome = surveyPlanet(state, best.system, best.planet, bestIndex);
  if (!outcome) return;
  playDiscoveryChime();
  state.banner = { text: `★ ${best.planet.name.toUpperCase()} SURVEYED — ${outcome.discovery.name.toUpperCase()} · ${outcome.discovery.rarity}`, born: performance.now() };
  state.pulse = { x: best.system.x, y: best.system.y, born: performance.now() };
  saveExpedition(state);
}

function keyboardThrust(game, dt) {
  const { state, keys } = game;
  const vessel = state.fleet[state.selectedVessel];
  let ax = 0;
  let ay = 0;
  if (keys['arrowup'] || keys['w']) ay -= 1;
  if (keys['arrowdown'] || keys['s']) ay += 1;
  if (keys['arrowleft'] || keys['a']) ax -= 1;
  if (keys['arrowright'] || keys['d']) ax += 1;
  if (ax === 0 && ay === 0) return;
  if (state.fuel <= 0) return;
  const len = Math.hypot(ax, ay);
  vessel.target = null;
  state.routeLabel = null;
  state.fuel = Math.max(0, state.fuel - 2.4 * dt);
  applyThrust(vessel, ax / len, ay / len, dt, state.upgrades);
}

function tickGame(game, dt, now) {
  const { state } = game;
  if (state.phase !== 'playing') return;
  state.fleet.mothership.thrusting = false;
  state.fleet.skiff.thrusting = false;
  keyboardThrust(game, dt);
  const selected = state.fleet[state.selectedVessel];
  if (selected.target) {
    steerToward(selected, selected.target.x, selected.target.y, dt, state.upgrades);
  }
  integrateVessel(state.fleet.mothership, dt, BOUNDS);
  integrateVessel(state.fleet.skiff, dt, BOUNDS);
  if (skiffBeyondTether(state.fleet, state.upgrades)) {
    state.fleet.skiff.vx *= 0.96;
    state.fleet.skiff.vy *= 0.96;
  }
  if (state.pulse && now - state.pulse.born > 900) state.pulse = null;
  if (state.banner && now - state.banner.born > 2600) state.banner = null;
  checkStormCrossing(state);
  checkEnd(state);
}

const canvas = document.getElementById('game');
startGame(canvas);
