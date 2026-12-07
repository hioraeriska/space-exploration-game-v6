// The ECHO SCANNER and the expedition's two catalogues — the signature
// of VEILWARDEN v6. Six echo signals drift hidden between the systems;
// a scan pulse reveals any inside its ring, and the skiff can decode one
// up close for fuel, at the cost of the mystery. Every surveyed planet
// also yields one named discovery from the catalogue below, with a
// rarity and a reward that changes the next move. Relics banked from
// discoveries buy ship upgrades (also below). Names were drafted with a
// second model and finished here; every line is original to this game.
export const DECODE_COST = 6;
export const DECODE_RANGE = 64;
export const ECHO_REWARD_RELIC = 1;

export const DISCOVERIES = [
  { name: 'Ashglass Nodule', rarity: 'COMMON', flavor: 'Cooled tears of the Veil, still warm to the touch.', reward: 'fuel' },
  { name: 'Driftmoss Frond', rarity: 'COMMON', flavor: 'A featherlight growth that drinks starlight and exhales heat.', reward: 'fuel' },
  { name: 'Cinderloom Spores', rarity: 'COMMON', flavor: 'These seeds glow briefly when they land, then smolder for days.', reward: 'fuel' },
  { name: 'Emberwax Slab', rarity: 'COMMON', flavor: 'Cut from a ruined hive-wall, it burns slow and sings slower.', reward: 'fuel' },
  { name: 'Palekelp Strand', rarity: 'COMMON', flavor: 'Nebula kelp braided into cord, prized as slow-burning tinder.', reward: 'fuel' },
  { name: 'Tarnished Waymarker', rarity: 'COMMON', flavor: "An expedition's guidepost, its arrow still pointing somewhere.", reward: 'chart' },
  { name: 'Hollow Choir Stone', rarity: 'RARE', flavor: 'Hold it to your ear and a vanished congregation hums back.', reward: 'relic' },
  { name: 'Whisperlotus Bloom', rarity: 'RARE', flavor: 'It opens only in radio silence, petals tuned to dead frequencies.', reward: 'chart' },
  { name: 'Meridian Lattice', rarity: 'RARE', flavor: "A cartographer's web of wires that maps rooms no ship has entered.", reward: 'chart' },
  { name: 'Gloompearl', rarity: 'RARE', flavor: "Grown in the dark of a sunken ruin, it refracts light that isn't there.", reward: 'fuel' },
  { name: 'Echo-Etched Plaque', rarity: 'RARE', flavor: 'The inscription changes each time you read it, always one word worse.', reward: 'chart' },
  { name: 'Lantern Coral Sprig', rarity: 'RARE', flavor: 'Nebula coral that pulses in the rhythm of a heartbeat not your own.', reward: 'fuel' },
  { name: 'Singing Veinstone', rarity: 'RARE', flavor: 'Strike it and it repeats a song it heard a thousand years ago.', reward: 'chart' },
  { name: 'Vaultkey of the Drowned Order', rarity: 'RARE', flavor: 'Cold iron shaped like a question, and one ruin answers.', reward: 'relic' },
  { name: 'The Unbreathing Crown', rarity: 'LEGENDARY', flavor: 'A circlet that never knew a head, yet remembers every one.', reward: 'relic' },
  { name: 'Heartstone of the Veil', rarity: 'LEGENDARY', flavor: 'A shard of the Heart itself, warm as a held breath.', reward: 'relic' },
  { name: 'Codex of Silent Currents', rarity: 'LEGENDARY', flavor: 'Its pages chart tides that run between the stars.', reward: 'relic' },
  { name: 'First Beacon of Aurelith', rarity: 'LEGENDARY', flavor: 'The first light the lost ever lit — and the last they saw.', reward: 'relic' },
];

export const ECHOES = [
  { title: 'The Hum Beneath', fragment: 'Every seven cycles, the Veil exhales a word no one taught it.' },
  { title: 'Last Transmission of the Meridian Choir', fragment: 'We were wrong about the silence. It was listening.' },
  { title: 'Signal from the Drowned Vault', fragment: 'Coordinates arrive handwritten, though no hand remains.' },
  { title: 'The Repeating Lullaby', fragment: 'It plays for a crew that has not yet been born.' },
  { title: 'Whispers in the Ash Corridor', fragment: 'The message ends mid-sentence, and the rest is static.' },
  { title: "The Cartographer's Last Word", fragment: 'Do not chart the Heart. It charts you back.' },
];

export const RARITY_COLOR = { COMMON: '#dfe6ff', RARE: '#4fc3ff', LEGENDARY: '#ffd166' };

// A planet's discovery is fixed by its position in the world: the
// catalogue is dealt round-robin across planets in world order, so the
// same seed always deals the same finds; names repeat once the eighteen
// are exhausted, which is fine — the reward and rarity still differ.
export function discoveryForPlanet(world, systemId, planetIndex) {
  let seen = 0;
  for (const system of world.systems) {
    for (let i = 0; i < system.planets.length; i++) {
      if (system.id === systemId && i === planetIndex) return DISCOVERIES[seen % DISCOVERIES.length];
      seen++;
    }
  }
  return DISCOVERIES[0];
}

export function decodeCost(upgrades) {
  return upgrades && upgrades.echoDecoder ? 3 : DECODE_COST;
}

export function echoEntry(echo) {
  return ECHOES[echo.id % ECHOES.length];
}

// Eight ship upgrades, bought with banked relics from the upgrade
// panel (U). Each is a single purchase; costs are in relics. The panel
// shows what each does before the player spends.
export const UPGRADES = [
  { id: 'wideScan', name: 'Wide Scan Array', cost: 1, blurb: 'Scan pulse reaches +140 farther.' },
  { id: 'longTether', name: 'Long Tether Spool', cost: 1, blurb: 'Kite may roam +140 from Wayfinder.' },
  { id: 'efficientBurn', name: 'Efficient Burn', cost: 1, blurb: 'Every plotted course costs 25% less fuel.' },
  { id: 'swiftSkiff', name: 'Swift Skiff Thrusters', cost: 1, blurb: 'Kite thrusts 35% harder.' },
  { id: 'deepSurvey', name: 'Deep Survey Rig', cost: 1, blurb: 'Survey range +30, from farther off.' },
  { id: 'echoDecoder', name: 'Echo Decoder', cost: 1, blurb: 'Decoding an echo costs 3 fuel, not 6.' },
  { id: 'stormPlating', name: 'Storm Plating', cost: 2, blurb: 'Storm cells burn half as much fuel.' },
  { id: 'richCharts', name: 'Rich Charts', cost: 2, blurb: 'Each charted system is worth +75 score.' },
];

export function createUpgrades() {
  const owned = {};
  for (const u of UPGRADES) owned[u.id] = false;
  return owned;
}

export function upgradesOwnedCount(upgrades) {
  return UPGRADES.filter((u) => upgrades[u.id]).length;
}

export function buyUpgrade(state, id) {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return null;
  if (state.upgrades[id]) return null;
  if (state.relics < def.cost) return null;
  state.relics -= def.cost;
  state.upgrades[id] = true;
  return def;
}

export function scanRadius(upgrades) {
  return 330 + (upgrades && upgrades.wideScan ? 140 : 0);
}

export function surveyRange(upgrades) {
  return 66 + (upgrades && upgrades.deepSurvey ? 30 : 0);
}
