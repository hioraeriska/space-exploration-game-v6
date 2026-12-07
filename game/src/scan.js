// Scanning, surveying, echo decoding and the expedition log. A scan
// answers: it lights the systems and the hidden echo signals inside its
// ring and names what hides there. A survey lands: the skiff parks
// beside a planet, charts it, and the planet's named discovery is written
// into the log with its rarity and reward. An echo decode costs fuel and
// returns a relic plus one fragment of the signal's story. Discoveries
// change the next move — that is the game.
import { distance } from './ships.js';
import { discoveryForPlanet, decodeCost, echoEntry, scanRadius, surveyRange, ECHO_REWARD_RELIC, DECODE_RANGE } from './echo.js';

export const SCAN_RADIUS = 330;
export const SURVEY_RANGE = 66;

export function createLog() {
  return [];
}

export function logDiscovery(log, text, kind) {
  log.unshift({ text, kind: kind || 'info', at: Date.now() });
  if (log.length > 6) log.length = 6;
  return log;
}

// The pulse reveals unscanned systems AND unrevealed echo signals in
// range. It returns both lists so the caller can log each find.
export function scanFrom(state, cx, cy) {
  const radius = scanRadius(state.upgrades);
  const foundSystems = [];
  const foundEchoes = [];
  for (const system of state.world.systems) {
    if (system.scanned) continue;
    const d = Math.hypot(system.x - cx, system.y - cy);
    if (d <= radius) {
      system.scanned = true;
      foundSystems.push(system);
    }
  }
  for (const echo of state.world.echoes) {
    if (echo.revealed) continue;
    const d = Math.hypot(echo.x - cx, echo.y - cy);
    if (d <= radius) {
      echo.revealed = true;
      foundEchoes.push(echo);
    }
  }
  return { systems: foundSystems, echoes: foundEchoes };
}

export function describeFeature(system) {
  if (system.feature === 'vent') return 'Fuel vent — the skiff can refill here.';
  if (system.feature === 'relic') return 'Relic cache — chart value banked on survey.';
  if (system.feature === 'storm') return 'Storm cell — crossing it burns fuel and days.';
  if (system.feature === 'heart') return 'The Heart of the Veil — chart it to end the expedition.';
  if (system.feature === 'anchorage') return 'Home Anchorage — where the expedition began.';
  return 'Rock and dust — nothing the charts want.';
}

export function planetPosition(system, planet) {
  return {
    x: system.x + Math.cos(planet.angle) * planet.orbit,
    y: system.y + Math.sin(planet.angle) * planet.orbit * 0.82,
  };
}

// Grants a named discovery's reward and logs it with its rarity.
export function grantDiscovery(state, discovery, planetName) {
  state.discoveries.push({ name: discovery.name, rarity: discovery.rarity });
  if (discovery.reward === 'fuel') {
    state.fuel = Math.min(100, state.fuel + 8);
    logDiscovery(state.log, `${planetName}: ${discovery.name} · ${discovery.rarity} — ${discovery.flavor} (+8 fuel)`, 'discovery');
  } else if (discovery.reward === 'relic') {
    state.relics += 1;
    logDiscovery(state.log, `${planetName}: ${discovery.name} · ${discovery.rarity} — ${discovery.flavor} (+1 relic)`, 'discovery');
  } else {
    const far = state.world.systems.find((s) => !s.scanned);
    if (far) far.scanned = true;
    logDiscovery(state.log, `${planetName}: ${discovery.name} · ${discovery.rarity} — ${discovery.flavor} (a far system is revealed)`, 'discovery');
  }
}

export function surveyPlanet(state, system, planet, planetIndex) {
  if (state.phase !== 'playing') return null;
  const skiff = state.fleet.skiff;
  const pos = planetPosition(system, planet);
  if (distance(skiff, pos) > surveyRange(state.upgrades)) return null;
  if (planet.surveyed) return null;
  planet.surveyed = true;
  const wasCharted = system.charted;
  system.charted = true;
  const discovery = discoveryForPlanet(state.world, system.id, planetIndex);
  planet.discovery = discovery.name;
  let outcome = { planet: planet.name, system: system.name, fuel: 0, relic: false, discovery };
  if (system.feature === 'vent' && !system.harvested) {
    system.harvested = true;
    const gained = 26;
    state.fuel = Math.min(100, state.fuel + gained);
    outcome.fuel = gained;
    logDiscovery(state.log, `${planet.name}: vent tapped, +${gained} fuel. Tanks refilled from the deep.`, 'fuel');
  } else if (system.feature === 'relic' && !system.harvested) {
    system.harvested = true;
    state.relics += 1;
    outcome.relic = true;
    logDiscovery(state.log, `${planet.name}: relic cache banked. The charts pay for wonders.`, 'relic');
  } else if (system.feature === 'storm') {
    const loss = state.upgrades.stormPlating ? 3 : 6;
    state.fuel = Math.max(0, state.fuel - loss);
    logDiscovery(state.log, `${planet.name}: storm static scorched the hull. -${loss} fuel.`, 'hazard');
  } else {
    logDiscovery(state.log, `${planet.name} charted. ${describeFeature(system)}`, 'info');
  }
  grantDiscovery(state, discovery, planet.name);
  if (!wasCharted) {
    state.days += 1;
    logDiscovery(state.log, `${system.name} is charted. ${state.world.systems.filter((s) => s.charted).length}/12 systems on the chart.`, 'chart');
  }
  return outcome;
}

// Decode the nearest revealed, undecoded echo within range of the skiff.
// Costs fuel; pays one relic and one fragment of the signal's story.
// Decoding all six reveals the Heart and banks two more relics.
export function decodeEcho(state) {
  if (state.phase !== 'playing') return null;
  const skiff = state.fleet.skiff;
  let best = null;
  let bestD = DECODE_RANGE;
  for (const echo of state.world.echoes) {
    if (!echo.revealed || echo.decoded) continue;
    const d = Math.hypot(skiff.x - echo.x, skiff.y - echo.y);
    if (d < bestD) {
      bestD = d;
      best = echo;
    }
  }
  if (!best) return null;
  const cost = decodeCost(state.upgrades);
  if (state.fuel < cost) {
    logDiscovery(state.log, `Not enough fuel to decode the echo (${cost} needed).`, 'hazard');
    return null;
  }
  state.fuel = Math.max(0, state.fuel - cost);
  best.decoded = true;
  state.echoesDecoded += 1;
  state.relics += ECHO_REWARD_RELIC;
  const entry = echoEntry(best);
  logDiscovery(state.log, `ECHO DECODED — ${entry.title}: "${entry.fragment}" (+1 relic)`, 'echo');
  if (state.echoesDecoded === state.world.echoes.length) {
    const heart = state.world.systems[state.world.systems.length - 1];
    heart.scanned = true;
    state.relics += 2;
    logDiscovery(state.log, 'Six echoes decoded. The signal’s origin is the Heart of the Veil. (+2 relics)', 'echo');
  }
  return { echo: best, entry };
}

export function checkStormCrossing(state) {
  for (const system of state.world.systems) {
    if (system.feature !== 'storm' || system.stormHit) continue;
    const d = Math.hypot(state.fleet.skiff.x - system.x, state.fleet.skiff.y - system.y);
    if (d < 54) {
      system.stormHit = true;
      const loss = state.upgrades.stormPlating ? 4 : 8;
      state.fuel = Math.max(0, state.fuel - loss);
      state.days = Math.min(60, state.days + 1);
      logDiscovery(state.log, `Storm cell at ${system.name}: -${loss} fuel, -1 day. Steer around the violet dark.`, 'hazard');
    }
  }
}

export function expeditionScore(state) {
  const charted = state.world.systems.filter((s) => s.charted).length;
  const chartBonus = state.upgrades.richCharts ? 75 : 0;
  return charted * (100 + chartBonus) + state.relics * 150 + state.echoesDecoded * 120 + Math.max(0, 60 - state.days) * 5 + Math.round(state.fuel);
}

export function checkEnd(state) {
  const heart = state.world.systems[state.world.systems.length - 1];
  if (heart.charted && state.phase === 'playing') {
    state.phase = 'won';
    logDiscovery(state.log, 'The Heart of the Veil is charted. Expedition complete.', 'chart');
    return 'won';
  }
  if (state.fuel <= 0 && state.phase === 'playing') {
    state.phase = 'lost';
    logDiscovery(state.log, 'Fuel empty. The Wayfinder drifts dark in the Veil.', 'hazard');
    return 'lost';
  }
  if (state.days >= 60 && state.phase === 'playing') {
    state.phase = 'lost';
    logDiscovery(state.log, 'Day 60. The expedition window closes with the Heart uncharted.', 'hazard');
    return 'lost';
  }
  return null;
}
