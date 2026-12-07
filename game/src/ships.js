// The two vessels of VEILWARDEN v6: the mothership Wayfinder and her
// survey skiff Kite. Both fly on real thrust and drift — a burn adds
// velocity, the ship keeps gliding when the burn stops, and a faint drag
// slowly settles her. The skiff is quick and cheap but may not stray far
// from the mothership; the mothership is slow and dear to move, and she
// carries the expedition. Every burn spends shared fuel, so a route is
// a decision. Upgrades (echo.js) bend these numbers: a swift skiff burns
// harder, a long tether lets her roam further, an efficient drive sips.
export const SKIFF_TETHER = 260;
export const MOTHERSHIP_THRUST = 26;
export const SKIFF_THRUST = 46;
export const DRAG = 0.985;
export const MAX_SPEED = 150;

export function createVessel(kind, x, y) {
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    target: null,
    trail: [],
  };
}

export function createFleet(home) {
  return {
    mothership: createVessel('mothership', home.x - 46, home.y + 30),
    skiff: createVessel('skiff', home.x + 40, home.y - 18),
  };
}

export function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function tetherLimit(upgrades) {
  return SKIFF_TETHER + (upgrades && upgrades.longTether ? 140 : 0);
}

export function thrustPower(vessel, upgrades) {
  if (vessel.kind === 'mothership') return MOTHERSHIP_THRUST;
  return SKIFF_THRUST * (upgrades && upgrades.swiftSkiff ? 1.35 : 1);
}

export function applyThrust(vessel, ax, ay, dt, upgrades) {
  const power = thrustPower(vessel, upgrades);
  vessel.vx += ax * power * dt;
  vessel.vy += ay * power * dt;
  const speed = Math.hypot(vessel.vx, vessel.vy);
  if (speed > MAX_SPEED) {
    vessel.vx = (vessel.vx / speed) * MAX_SPEED;
    vessel.vy = (vessel.vy / speed) * MAX_SPEED;
  }
  if (speed > 4) vessel.angle = Math.atan2(vessel.vy, vessel.vx);
  vessel.thrusting = true;
}

export function steerToward(vessel, tx, ty, dt, upgrades) {
  const dx = tx - vessel.x;
  const dy = ty - vessel.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) {
    vessel.target = null;
    return 0;
  }
  const want = Math.atan2(dy, dx);
  let diff = want - vessel.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.max(-3.2 * dt, Math.min(3.2 * dt, diff));
  vessel.angle += turn;
  const aligned = Math.abs(diff) < 0.5;
  if (aligned) applyThrust(vessel, Math.cos(vessel.angle), Math.sin(vessel.angle), dt, upgrades);
  return d;
}

export function integrateVessel(vessel, dt, bounds) {
  vessel.vx *= DRAG;
  vessel.vy *= DRAG;
  vessel.x += vessel.vx * dt;
  vessel.y += vessel.vy * dt;
  if (vessel.x < bounds.x0) { vessel.x = bounds.x0; vessel.vx = Math.abs(vessel.vx) * 0.4; }
  if (vessel.x > bounds.x1) { vessel.x = bounds.x1; vessel.vx = -Math.abs(vessel.vx) * 0.4; }
  if (vessel.y < bounds.y0) { vessel.y = bounds.y0; vessel.vy = Math.abs(vessel.vy) * 0.4; }
  if (vessel.y > bounds.y1) { vessel.y = bounds.y1; vessel.vy = -Math.abs(vessel.vy) * 0.4; }
  vessel.trail.push({ x: vessel.x, y: vessel.y, life: 1 });
  if (vessel.trail.length > 26) vessel.trail.shift();
  for (const p of vessel.trail) p.life -= dt * 1.6;
  vessel.trail = vessel.trail.filter((p) => p.life > 0);
}

// A plotted course costs fuel by distance and vessel, and days by how
// far the burn carries the expedition. Efficient Burn (upgrade) cuts
// every fuel cost by a quarter.
export function fuelCostFor(distancePx, kind, upgrades) {
  const per = kind === 'mothership' ? 0.055 : 0.016;
  const raw = Math.max(0.5, distancePx * per);
  return upgrades && upgrades.efficientBurn ? raw * 0.75 : raw;
}

export function daysFor(distancePx, kind) {
  if (kind === 'mothership') return distancePx > 240 ? 3 : 2;
  return distancePx > 200 ? 1 : 0;
}

export function skiffBeyondTether(fleet, upgrades) {
  return distance(fleet.skiff, fleet.mothership) > tetherLimit(upgrades);
}
