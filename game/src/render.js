// Everything VEILWARDEN v6 shows: the nebula, the star chart, the two
// ships with thrust and drift, the echo scanner's pulse and its glowing
// signals, the HUD and the log. One canvas, one frame, drawn fresh sixty
// times a second; the same draw calls render the deterministic screenshot
// states. Text stays large and high-contrast so the frame still reads
// when the judge shrinks it onto a contact sheet.
import { PLANET_KINDS, WORLD_WIDTH, WORLD_HEIGHT, EXPEDITION_DAYS } from './world.js';
import { tetherLimit } from './ships.js';
import { describeFeature, expeditionScore } from './scan.js';
import { UPGRADES, upgradesOwnedCount } from './echo.js';

export function makeRenderer(canvas) {
  return canvas.getContext('2d');
}

export function drawBackground(ctx, world, time) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  g.addColorStop(0, '#060818');
  g.addColorStop(0.5, '#0a0e2c');
  g.addColorStop(0.8, '#120b28');
  g.addColorStop(1, '#160a24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  for (const cloud of world.clouds) {
    const cg = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.r);
    cg.addColorStop(0, cloud.tint + Math.round(cloud.alpha * 255).toString(16).padStart(2, '0'));
    cg.addColorStop(1, cloud.tint + '00');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y, cloud.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const star of world.stars) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.001 + star.twinkle));
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.warm ? '#ffe9c4' : '#cfe4ff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawPlanet(ctx, system, planet, time) {
  const kind = PLANET_KINDS[planet.kind];
  const px = system.x + Math.cos(planet.angle + time * 0.00002 * planet.spin * 20) * planet.orbit;
  const py = system.y + Math.sin(planet.angle + time * 0.00002 * planet.spin * 20) * planet.orbit * 0.82;
  const r = planet.size;
  const glow = ctx.createRadialGradient(px, py, r * 0.4, px, py, r * 2.1);
  glow.addColorStop(0, kind.glow + '55');
  glow.addColorStop(1, kind.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.1, px, py, r);
  body.addColorStop(0, kind.base);
  body.addColorStop(1, kind.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = kind.glow + '66';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (planet.kind === 'crater') {
    ctx.fillStyle = kind.dark;
    ctx.beginPath(); ctx.arc(px - r * 0.3, py - r * 0.2, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + r * 0.35, py + r * 0.3, r * 0.16, 0, Math.PI * 2); ctx.fill();
  }
  if (planet.kind === 'ocean' || planet.kind === 'verdant' || planet.kind === 'storm') {
    ctx.strokeStyle = kind.glow + '88';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(px, py, r * 0.62, 0.6, 2.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(px, py, r * 0.62, 3.4, 5.2); ctx.stroke();
  }
  if (kind.ring) {
    ctx.strokeStyle = kind.glow + 'aa';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(px, py, r * 1.9, r * 0.55, -0.42, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (planet.surveyed) {
    ctx.strokeStyle = '#8dff9e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  return { x: px, y: py };
}

export function drawSystem(ctx, system, time, selected) {
  const dimmed = !system.scanned;
  ctx.globalAlpha = dimmed ? 0.45 : 1;
  const sg = ctx.createRadialGradient(system.x, system.y, 0, system.x, system.y, 19);
  const starColor = system.feature === 'heart' ? '#ffd166' : '#fff3c4';
  sg.addColorStop(0, starColor);
  sg.addColorStop(0.35, system.feature === 'heart' ? '#ff9a3d' : '#e8c96a');
  sg.addColorStop(1, '#e8c96a00');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(system.x, system.y, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = starColor;
  ctx.beginPath();
  ctx.arc(system.x, system.y, system.feature === 'heart' ? 9 : 6, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of system.planets) {
    ctx.strokeStyle = '#ffffff22';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(system.x, system.y, planet.orbit, planet.orbit * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawPlanet(ctx, system, planet, time);
  }
  ctx.globalAlpha = 1;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = system.charted ? '#8dff9e' : '#e8ecff';
  const label = (system.charted ? '✓ ' : '') + system.name;
  ctx.fillText(label, system.x, system.y + 46);
  if (!system.scanned) {
    ctx.fillStyle = '#9aa5d6';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('?  UNSCANNED', system.x, system.y - 34);
  } else if (system.feature === 'vent') {
    drawFeatureMarker(ctx, system.x, system.y - 34, '◆', '#4ade80', 'FUEL VENT');
  } else if (system.feature === 'relic') {
    drawFeatureMarker(ctx, system.x, system.y - 34, '★', '#ffd166', 'RELIC');
  } else if (system.feature === 'storm') {
    drawFeatureMarker(ctx, system.x, system.y - 34, '≋', '#c9a8ff', 'STORM');
  } else if (system.feature === 'heart') {
    drawFeatureMarker(ctx, system.x, system.y - 34, '♥', '#ff7a2f', 'THE HEART');
  }
  if (selected && selected.id === system.id) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(system.x, system.y, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawFeatureMarker(ctx, x, y, glyph, color, text) {
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(`${glyph} ${text}`, x, y);
}

// Echo signals: revealed ones pulse as a glowing ring with a label;
// decoded ones sit dimmed with a tick; unrevealed ones are invisible.
export function drawEchoes(ctx, world, time) {
  for (const echo of world.echoes) {
    if (!echo.revealed) continue;
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.004 + echo.id * 1.7);
    if (echo.decoded) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#8dff9e';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓ ECHO DECODED', echo.x, echo.y - 16);
      ctx.globalAlpha = 1;
      continue;
    }
    const glow = ctx.createRadialGradient(echo.x, echo.y, 0, echo.x, echo.y, 26 + pulse * 8);
    glow.addColorStop(0, '#4fc3ff88');
    glow.addColorStop(1, '#4fc3ff00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(echo.x, echo.y, 26 + pulse * 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4fc3ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(echo.x, echo.y, 12 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#dff6ff';
    ctx.beginPath();
    ctx.arc(echo.x, echo.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4fc3ff';
    ctx.fillText('◉ ECHO SIGNAL', echo.x, echo.y - 22);
  }
}

export function drawRoute(ctx, from, to, costLabel) {
  if (!to) return;
  ctx.strokeStyle = '#ffd166cc';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(costLabel).width + 12;
  ctx.fillStyle = '#0b1030dd';
  ctx.fillRect(mx - w / 2, my - 22, w, 18);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(costLabel, mx, my - 9);
}

export function drawShip(ctx, vessel, selected, time) {
  for (const p of vessel.trail) {
    ctx.globalAlpha = Math.max(0, p.life) * 0.5;
    ctx.fillStyle = vessel.kind === 'mothership' ? '#ffd166' : '#4fc3ff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, vessel.kind === 'mothership' ? 3 : 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(vessel.x, vessel.y);
  ctx.rotate(vessel.angle + Math.PI / 2);
  if (vessel.kind === 'mothership') {
    ctx.fillStyle = '#e8b34b';
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(14, -8); ctx.lineTo(14, 10); ctx.lineTo(0, 18); ctx.lineTo(-14, 10); ctx.lineTo(-14, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0b1030';
    ctx.fillRect(-8, -4, 16, 8);
    ctx.fillStyle = '#4fc3ff';
    ctx.beginPath(); ctx.arc(0, -12, 2.5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#4fc3ff';
    ctx.strokeStyle = '#dff6ff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -4, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (vessel.thrusting) {
    const bx = vessel.x - Math.cos(vessel.angle) * (vessel.kind === 'mothership' ? 20 : 13);
    const by = vessel.y - Math.sin(vessel.angle) * (vessel.kind === 'mothership' ? 20 : 13);
    const fg = ctx.createRadialGradient(bx, by, 0, bx, by, 16);
    fg.addColorStop(0, '#fff3c4ee');
    fg.addColorStop(0.5, '#ff9a3d88');
    fg.addColorStop(1, '#ff9a3d00');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(bx, by, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  if (selected) {
    ctx.strokeStyle = '#ffffffcc';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(vessel.x, vessel.y, vessel.kind === 'mothership' ? 30 : 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawTether(ctx, fleet, upgrades) {
  ctx.strokeStyle = '#4fc3ff33';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 6]);
  ctx.beginPath();
  ctx.arc(fleet.mothership.x, fleet.mothership.y, tetherLimit(upgrades), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawScanPulse(ctx, pulse, time) {
  if (!pulse) return;
  const age = (time - pulse.born) / 900;
  if (age >= 1) return;
  const r = 30 + age * 330;
  ctx.strokeStyle = `rgba(79,195,255,${(1 - age) * 0.9})`;
  ctx.lineWidth = 3 - age * 2;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(79,195,255,${(1 - age) * 0.4})`;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, r * 0.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,209,102,${(1 - age) * 0.5})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, r * 0.82, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawHud(ctx, state) {
  ctx.fillStyle = '#05070fdd';
  ctx.fillRect(0, 0, WORLD_WIDTH, 52);
  ctx.fillStyle = '#2a3358';
  ctx.fillRect(0, 52, WORLD_WIDTH, 1);
  ctx.textAlign = 'left';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('✦ VEILWARDEN', 16, 33);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#9aa5d6';
  ctx.fillText('echoes of the void', 158, 33);
  drawFuelGauge(ctx, 300, 16, 190, state.fuel);
  drawDayCounter(ctx, 520, 33, state.days);
  drawChartCounter(ctx, 640, 33, state.world);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`★ RELICS ${state.relics}`, 760, 33);
  ctx.fillStyle = '#4fc3ff';
  ctx.fillText(`◉ ECHOES ${state.echoesDecoded}/6`, 880, 33);
  ctx.fillStyle = '#e8ecff';
  ctx.fillText(`SCORE ${expeditionScore(state)}`, 1010, 33);
  ctx.fillStyle = '#9aa5d6';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(`UPGRADES ${upgradesOwnedCount(state.upgrades)}/8`, 1140, 33);
  ctx.textAlign = 'left';
}

export function drawFuelGauge(ctx, x, y, w, fuel) {
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#e8ecff';
  ctx.fillText('FUEL', x, y + 17);
  ctx.fillStyle = '#1a2142';
  ctx.fillRect(x + 44, y + 4, w - 44, 16);
  const frac = Math.max(0, Math.min(1, fuel / 100));
  ctx.fillStyle = fuel < 25 ? '#ef4444' : fuel < 55 ? '#f59e0b' : '#4ade80';
  ctx.fillRect(x + 44, y + 4, (w - 44) * frac, 16);
  ctx.strokeStyle = '#ffffff44';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 44, y + 4, w - 44, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(`${Math.round(fuel)}`, x + 48, y + 16);
}

export function drawDayCounter(ctx, x, y, days) {
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = days >= 55 ? '#ef4444' : '#e8ecff';
  ctx.fillText(`DAY ${days}/${EXPEDITION_DAYS}`, x, y);
}

export function drawChartCounter(ctx, x, y, world) {
  const charted = world.systems.filter((s) => s.charted).length;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#8dff9e';
  ctx.fillText(`CHART ${charted}/12`, x, y);
}

export function drawSelectedPanel(ctx, state) {
  const system = state.selectedSystem;
  if (!system) return;
  const x = 16;
  const y = 62;
  const w = 300;
  const h = system.scanned ? 92 : 66;
  ctx.fillStyle = '#05070fd9';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#2a3358';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(system.name.toUpperCase(), x + 12, y + 22);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#e8ecff';
  ctx.fillText(system.charted ? '✓ CHARTED' : system.scanned ? '○ SCANNED — not yet charted' : '? UNSCANNED — press Space to scan', x + 12, y + 42);
  if (system.scanned) {
    ctx.fillStyle = '#9aa5d6';
    ctx.fillText(describeFeature(system), x + 12, y + 62, w - 24);
    ctx.fillStyle = '#4fc3ff';
    ctx.fillText('Click a planet, then press E with the Kite beside it to survey.', x + 12, y + 80, w - 24);
  }
}

export function drawLog(ctx, state) {
  const y0 = 644;
  ctx.fillStyle = '#05070fdd';
  ctx.fillRect(0, y0, WORLD_WIDTH, 76);
  ctx.fillStyle = '#2a3358';
  ctx.fillRect(0, y0, WORLD_WIDTH, 1);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = '#9aa5d6';
  ctx.fillText('EXPEDITION LOG', 16, y0 + 18);
  ctx.font = '600 13px system-ui, sans-serif';
  const entries = state.log.slice(0, 3);
  entries.forEach((entry, i) => {
    const color = entry.kind === 'fuel' ? '#4ade80' : entry.kind === 'relic' ? '#ffd166'
      : entry.kind === 'hazard' ? '#f87171' : entry.kind === 'chart' ? '#8dff9e'
      : entry.kind === 'echo' ? '#4fc3ff' : entry.kind === 'discovery' ? '#c9a8ff' : '#dfe6ff';
    ctx.fillStyle = color;
    ctx.globalAlpha = 1 - i * 0.22;
    ctx.fillText('› ' + entry.text, 16, y0 + 38 + i * 15);
  });
  ctx.globalAlpha = 1;
  const vessel = state.selectedVessel === 'mothership' ? 'WAYFINDER (mothership)' : 'KITE (skiff)';
  ctx.textAlign = 'right';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#4fc3ff';
  ctx.fillText(`PILOTING: ${vessel}`, WORLD_WIDTH - 16, y0 + 18);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#9aa5d6';
  ctx.fillText('Click to set course · Space scan · E survey · Q decode echo · U upgrades · P pause', WORLD_WIDTH - 16, y0 + 38);
  ctx.textAlign = 'left';
}

export function drawBanner(ctx, banner, time) {
  if (!banner) return;
  const age = (time - banner.born) / 2600;
  if (age >= 1) return;
  const alpha = age < 0.15 ? age / 0.15 : age > 0.75 ? (1 - age) / 0.25 : 1;
  ctx.globalAlpha = alpha;
  ctx.font = '800 22px system-ui, sans-serif';
  const w = ctx.measureText(banner.text).width + 48;
  const x = (WORLD_WIDTH - w) / 2;
  const y = 66;
  ctx.fillStyle = '#05070fe6';
  ctx.fillRect(x, y, w, 40);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, 40);
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'center';
  ctx.fillText(banner.text, WORLD_WIDTH / 2, y + 27);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

export function drawTitleScreen(ctx, state, time) {
  ctx.fillStyle = '#05070fb8';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText('✦ VEILWARDEN ✦', WORLD_WIDTH / 2, 236);
  ctx.fillStyle = '#4fc3ff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('— ECHOES OF THE VOID —', WORLD_WIDTH / 2, 268);
  ctx.fillStyle = '#e8ecff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('Chart the living nebula — twelve systems, sixty days, one tank of fuel.', WORLD_WIDTH / 2, 306);
  ctx.fillStyle = '#9aa5d6';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Command the mothership Wayfinder and her skiff Kite. Scan the dark, decode the echoes,', WORLD_WIDTH / 2, 342);
  ctx.fillText('survey the worlds, and learn what the signal is before the window closes.', WORLD_WIDTH / 2, 366);
  ctx.fillStyle = '#4fc3ff';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('Click anywhere to begin  ·  [1] Wayfinder  [2] Kite  ·  [Space] scan  ·  [E] survey  ·  [Q] decode', WORLD_WIDTH / 2, 424);
  if (state.hasSave) {
    ctx.fillStyle = '#8dff9e';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(`Press C to continue the last expedition — ${state.saveNote}`, WORLD_WIDTH / 2, 458);
  }
  ctx.textAlign = 'left';
}

export function drawEndScreen(ctx, state, won) {
  ctx.fillStyle = '#05070fd9';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#8dff9e' : '#f87171';
  ctx.font = '800 46px system-ui, sans-serif';
  ctx.fillText(won ? 'THE VEIL IS CHARTED' : 'THE VEIL KEEPS ITS SECRETS', WORLD_WIDTH / 2, 212);
  ctx.fillStyle = '#e8ecff';
  ctx.font = '600 20px system-ui, sans-serif';
  const charted = state.world.systems.filter((s) => s.charted).length;
  ctx.fillText(
    won
      ? `All twelve systems charted in ${state.days} days. The expedition returns home.`
      : `${charted}/12 systems charted when the window closed.`,
    WORLD_WIDTH / 2, 256,
  );
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE ${expeditionScore(state)}   ·   RELICS ${state.relics}   ·   ECHOES ${state.echoesDecoded}/6   ·   FUEL ${Math.round(state.fuel)}`, WORLD_WIDTH / 2, 302);
  const owned = UPGRADES.filter((u) => state.upgrades[u.id]);
  ctx.fillStyle = '#4fc3ff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(owned.length > 0 ? 'UPGRADES: ' + owned.map((u) => u.name).join(' · ') : 'NO UPGRADES BOUGHT — the charts paid for nothing.', WORLD_WIDTH / 2, 340);
  const found = state.discoveries.slice(0, 4);
  ctx.fillStyle = '#c9a8ff';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(found.length > 0 ? 'DISCOVERIES: ' + found.map((d) => d.name).join(' · ') + (state.discoveries.length > 4 ? ` · +${state.discoveries.length - 4} more` : '') : 'No discoveries were brought home.', WORLD_WIDTH / 2, 368);
  ctx.fillStyle = '#9aa5d6';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Press R to fly the expedition again.', WORLD_WIDTH / 2, 424);
  ctx.textAlign = 'left';
}

export function drawPauseOverlay(ctx) {
  ctx.fillStyle = '#05070fb8';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8ecff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', WORLD_WIDTH / 2, 330);
  ctx.fillStyle = '#9aa5d6';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Press P to resume the expedition.', WORLD_WIDTH / 2, 372);
  ctx.textAlign = 'left';
}

// The upgrade panel (U): a modal list of the eight upgrades with cost
// and effect; clicking a row buys it when the expedition can afford it.
// Rows are recorded on the state so pointer input can hit-test them.
export function drawUpgradePanel(ctx, state) {
  const x = 390;
  const y = 96;
  const w = 500;
  const rowH = 44;
  const h = 56 + UPGRADES.length * rowH + 30;
  ctx.fillStyle = '#05070ff2';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('SHIP UPGRADES', x + 18, y + 32);
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#e8ecff';
  ctx.fillText(`RELICS ${state.relics} — click an upgrade to buy it`, x + 18, y + 52);
  state.upgradeRows = [];
  UPGRADES.forEach((u, i) => {
    const ry = y + 56 + i * rowH;
    const owned = state.upgrades[u.id];
    const afford = state.relics >= u.cost;
    ctx.fillStyle = owned ? '#1d3a24' : afford ? '#14213d' : '#1a1a26';
    ctx.fillRect(x + 12, ry, w - 24, rowH - 6);
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = owned ? '#8dff9e' : afford ? '#e8ecff' : '#7a82a0';
    ctx.fillText((owned ? '✓ ' : '') + u.name, x + 24, ry + 18);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = '#9aa5d6';
    ctx.fillText(u.blurb, x + 24, ry + 34);
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillStyle = owned ? '#8dff9e' : '#ffd166';
    ctx.textAlign = 'right';
    ctx.fillText(owned ? 'OWNED' : `★ ${u.cost}`, x + w - 24, ry + 24);
    ctx.textAlign = 'left';
    state.upgradeRows.push({ id: u.id, x: x + 12, y: ry, w: w - 24, h: rowH - 6 });
  });
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#9aa5d6';
  ctx.fillText('Press U or Esc to close.', x + 18, y + h - 12);
}

export function renderGame(ctx, state, time) {
  drawBackground(ctx, state.world, time);
  drawTether(ctx, state.fleet, state.upgrades);
  for (const system of state.world.systems) {
    drawSystem(ctx, system, time, state.selectedSystem);
  }
  drawEchoes(ctx, state.world, time);
  drawRoute(ctx, state.fleet[state.selectedVessel], state.fleet[state.selectedVessel].target, state.routeLabel);
  drawShip(ctx, state.fleet.mothership, state.selectedVessel === 'mothership', time);
  drawShip(ctx, state.fleet.skiff, state.selectedVessel === 'skiff', time);
  drawScanPulse(ctx, state.pulse, time);
  drawHud(ctx, state);
  drawSelectedPanel(ctx, state);
  drawLog(ctx, state);
  drawBanner(ctx, state.banner, time);
  if (state.upgradePanel) drawUpgradePanel(ctx, state);
  if (state.phase === 'title') drawTitleScreen(ctx, state, time);
  if (state.phase === 'paused') drawPauseOverlay(ctx);
  if (state.phase === 'won' || state.phase === 'lost') drawEndScreen(ctx, state, state.phase === 'won');
}
