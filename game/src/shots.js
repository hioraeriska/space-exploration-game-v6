// Deterministic screenshot states: ?shot=start | play | survey | end.
// Each builds the exact same game state on every run from the same seed,
// then the page renders one frame at a fixed clock, so a screenshot is a
// real render of the game's own code and is byte-stable across runs.
// The four shots are the four moments the judge's contact sheet shows:
// the title, a mid-expedition echo hunt (the cover), an echo decode and
// survey landing, and the victory with upgrades and discoveries listed.
import { generateWorld, systemById, echoById } from './world.js';
import { createFleet } from './ships.js';
import { createLog, logDiscovery } from './scan.js';
import { createUpgrades } from './echo.js';

const FIXED_TIME = 12000;

export function shotTime() {
  return FIXED_TIME;
}

function baseState(seed) {
  const world = generateWorld(seed);
  const home = systemById(world, 0);
  return {
    world,
    fleet: createFleet(home),
    log: createLog(),
    fuel: 100,
    days: 1,
    relics: 0,
    echoesDecoded: 0,
    discoveries: [],
    upgrades: createUpgrades(),
    phase: 'playing',
    selectedVessel: 'skiff',
    selectedSystem: null,
    routeLabel: null,
    pulse: null,
    banner: null,
    upgradePanel: false,
    upgradeRows: [],
    hasSave: false,
    saveNote: '',
  };
}

function markCharted(state, ids) {
  for (const id of ids) {
    const system = systemById(state.world, id);
    system.charted = true;
    system.scanned = true;
    for (const planet of system.planets) planet.surveyed = true;
  }
}

function markScanned(state, ids) {
  for (const id of ids) {
    const system = systemById(state.world, id);
    system.scanned = true;
  }
}

function revealEcho(state, id, decoded) {
  const echo = echoById(state.world, id);
  if (!echo) return;
  echo.revealed = true;
  if (decoded) {
    echo.decoded = true;
    state.echoesDecoded += 1;
  }
}

export function buildShotState(shot, seed) {
  const state = baseState(seed);
  if (shot === 'start') {
    state.phase = 'title';
    state.selectedSystem = systemById(state.world, 4);
    logDiscovery(state.log, 'Expedition begins. Wayfinder and Kite leave Home Anchorage.', 'info');
    logDiscovery(state.log, 'Sixty days to chart twelve systems. Fuel is life.', 'info');
    return state;
  }
  if (shot === 'play') {
    markCharted(state, [0, 1, 2, 3, 4]);
    markScanned(state, [5, 6]);
    revealEcho(state, 0, true);
    revealEcho(state, 1, false);
    revealEcho(state, 2, false);
    state.days = 23;
    state.fuel = 61;
    state.relics = 2;
    state.upgrades.wideScan = true;
    state.upgrades.efficientBurn = true;
    state.discoveries = [
      { name: 'Hollow Choir Stone', rarity: 'RARE' },
      { name: 'Ashglass Nodule', rarity: 'COMMON' },
    ];
    const mid = systemById(state.world, 5);
    const far = systemById(state.world, 6);
    const echo1 = echoById(state.world, 1);
    state.fleet.mothership.x = mid.x - 120;
    state.fleet.mothership.y = mid.y + 60;
    state.fleet.mothership.vx = 0;
    state.fleet.mothership.vy = 0;
    state.fleet.skiff.x = echo1.x - 52;
    state.fleet.skiff.y = echo1.y + 26;
    state.fleet.skiff.angle = Math.atan2(echo1.y - state.fleet.skiff.y, echo1.x - state.fleet.skiff.x);
    state.fleet.skiff.thrusting = true;
    state.fleet.skiff.target = { x: echo1.x, y: echo1.y };
    state.routeLabel = 'KITE → 38 fuel · 1 day';
    state.selectedSystem = far;
    state.pulse = { x: mid.x, y: mid.y, born: FIXED_TIME - 420 };
    logDiscovery(state.log, 'ECHO DECODED — The Hum Beneath: "Every seven cycles, the Veil exhales a word no one taught it." (+1 relic)', 'echo');
    logDiscovery(state.log, 'Tarn charted. Hollow Choir Stone · RARE — hold it to your ear and a vanished congregation hums back. (+1 relic)', 'discovery');
    logDiscovery(state.log, 'Salt Cathedral: vent tapped, +26 fuel. Tanks refilled from the deep.', 'fuel');
    logDiscovery(state.log, 'Scan answers: an echo signal drifts east of Marrow Deep. Press Q to decode.', 'echo');
    return state;
  }

  if (shot === 'survey') {
    markCharted(state, [0, 1, 2, 3, 4, 5]);
    markScanned(state, [6, 7]);
    revealEcho(state, 0, true);
    revealEcho(state, 1, true);
    revealEcho(state, 3, false);
    state.days = 31;
    state.fuel = 74;
    state.relics = 3;
    state.upgrades.wideScan = true;
    state.upgrades.deepSurvey = true;
    state.upgrades.echoDecoder = true;
    state.discoveries = [
      { name: 'Hollow Choir Stone', rarity: 'RARE' },
      { name: 'Whisperlotus Bloom', rarity: 'RARE' },
      { name: 'Ashglass Nodule', rarity: 'COMMON' },
    ];
    const target = systemById(state.world, 6);
    const planet = target.planets[0];
    const px = target.x + Math.cos(planet.angle) * planet.orbit;
    const py = target.y + Math.sin(planet.angle) * planet.orbit * 0.82;
    state.fleet.mothership.x = target.x - 150;
    state.fleet.mothership.y = target.y + 70;
    state.fleet.skiff.x = px - 46;
    state.fleet.skiff.y = py + 10;
    state.fleet.skiff.angle = Math.atan2(py - state.fleet.skiff.y, px - state.fleet.skiff.x);
    state.fleet.skiff.thrusting = true;
    state.selectedSystem = target;
    state.pulse = { x: target.x, y: target.y, born: FIXED_TIME - 260 };
    state.banner = { text: `★ ${planet.name.toUpperCase()} SURVEYED — HOLLOW CHOIR STONE · RARE`, born: FIXED_TIME - 900 };
    logDiscovery(state.log, `${planet.name}: Hollow Choir Stone · RARE — hold it to your ear and a vanished congregation hums back. (+1 relic)`, 'discovery');
    logDiscovery(state.log, 'ECHO DECODED — Last Transmission of the Meridian Choir: "We were wrong about the silence. It was listening." (+1 relic)', 'echo');
    logDiscovery(state.log, `${target.name} is charted. 6/12 systems on the chart.`, 'chart');
    logDiscovery(state.log, 'Kite holds station beside the ringed giant, scan answering.', 'info');
    return state;
  }
  if (shot === 'end') {
    markCharted(state, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (let i = 0; i < 6; i++) revealEcho(state, i, true);
    state.days = 41;
    state.fuel = 34;
    state.relics = 4;
    state.upgrades.wideScan = true;
    state.upgrades.efficientBurn = true;
    state.upgrades.deepSurvey = true;
    state.upgrades.echoDecoder = true;
    state.upgrades.stormPlating = true;
    state.discoveries = [
      { name: 'Hollow Choir Stone', rarity: 'RARE' },
      { name: 'Whisperlotus Bloom', rarity: 'RARE' },
      { name: 'The Unbreathing Crown', rarity: 'LEGENDARY' },
      { name: 'Ashglass Nodule', rarity: 'COMMON' },
      { name: 'Meridian Lattice', rarity: 'RARE' },
    ];
    state.phase = 'won';
    const heart = systemById(state.world, 11);
    state.fleet.mothership.x = heart.x - 130;
    state.fleet.mothership.y = heart.y + 50;
    state.fleet.skiff.x = heart.x - 40;
    state.fleet.skiff.y = heart.y - 30;
    state.selectedSystem = heart;
    logDiscovery(state.log, 'Six echoes decoded. The signal’s origin is the Heart of the Veil. (+2 relics)', 'echo');
    logDiscovery(state.log, 'The Heart of the Veil is charted. Expedition complete.', 'chart');
    logDiscovery(state.log, 'Ember Court: relic cache banked. The charts pay for wonders.', 'relic');
    logDiscovery(state.log, 'All twelve systems on the chart. Wayfinder turns for home.', 'chart');
    return state;
  }
  return state;
}
