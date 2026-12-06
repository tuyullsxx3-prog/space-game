// Staged screenshot states for Dustline Survey (?shot=1..4).
// Each shot renders a deterministic moment of a real game, so the
// screenshots are true renders of the game's own code.
import { makeGame, startRun, logEntry, showBanner } from './game.js';
import { makeRover } from './rover.js';

function logSite(game, world, id, text) {
  const s = world.sites.find((v) => v.id === id);
  s.logged = true;
  game.sitesLogged += 1;
  game.samples[s.type] += 1;
  game.score += s.value;
  logEntry(game, text, 'discovery');
}

export function applyShot(shot, world, rover, game) {
  const n = parseInt(shot || '0', 10);
  if (!n || n < 1 || n > 4) return false;
  startRun(game, world, rover);
  game.phase = 'playing';

  if (n === 1) {
    // Cover: dusk ridge, 5 sites logged, ringed planet, title card.
    game.sol = 3;
    game.solTime = 42; // dusk: the sky turns purple, headlights just on
    game.score = 480;
    rover.x = 1560;
    rover.y = world.heightAt(1560);
    rover.vx = 40;
    rover.dir = 1;
    rover.battery = 82;
    // Frame the rover right of the title card instead of behind it.
    game.camOverride = rover.x - 1080;
    logSite(game, world, 1, 'Site 1 logged: Vesper Hollow — ICE sample (+50).');
    logSite(game, world, 2, 'Site 2 logged: Cinder Vent — ORE sample (+80).');
    logSite(game, world, 3, 'Site 3 logged: Frost Vein — BIOSIGN sample (+120).');
    logSite(game, world, 4, 'Site 4 logged: Mirror Field — ICE sample (+100).');
    logSite(game, world, 5, 'Site 5 logged: Singing Dune — ORE sample (+160).');
    logEntry(game, 'New region charted: Glass Dunes — 3 new sites on the map.', 'region');
    for (const s of world.sites) if (s.region === 1) s.revealed = true;
    game.phase = 'title';
    return true;
  }

  if (n === 2) {
    // Gameplay: driving toward site 6, scan ping about to start.
    game.sol = 5;
    game.solTime = 12;
    game.score = 730;
    rover.x = 2310;
    rover.y = world.heightAt(2310);
    rover.vx = 120;
    rover.dir = 1;
    rover.battery = 64;
    rover.driving = true;
    logSite(game, world, 1, 'Site 1 logged: Vesper Hollow — ICE sample (+50).');
    logSite(game, world, 2, 'Site 2 logged: Cinder Vent — ORE sample (+80).');
    logSite(game, world, 3, 'Site 3 logged: Frost Vein — BIOSIGN sample (+120).');
    logSite(game, world, 4, 'Site 4 logged: Mirror Field — ICE sample (+100).');
    logSite(game, world, 5, 'Site 5 logged: Singing Dune — ORE sample (+160).');
    logEntry(game, 'New region charted: Glass Dunes — 3 new sites on the map.', 'region');
    for (const s of world.sites) if (s.region === 1) s.revealed = true;
    logEntry(game, 'Approaching site 6: Pale Arch. Hold E to scan.', 'info');
    return true;
  }

  if (n === 3) {
    // Discovery: site 8 just scanned, new region revealed.
    game.sol = 7;
    game.solTime = 44; // night, headlights on
    game.score = 1190;
    rover.x = 3920;
    rover.y = world.heightAt(3920);
    rover.vx = 0;
    rover.battery = 41;
    logSite(game, world, 1, 'Site 1 logged: Vesper Hollow — ICE sample (+50).');
    logSite(game, world, 2, 'Site 2 logged: Cinder Vent — ORE sample (+80).');
    logSite(game, world, 3, 'Site 3 logged: Frost Vein — BIOSIGN sample (+120).');
    logSite(game, world, 4, 'Site 4 logged: Mirror Field — ICE sample (+100).');
    logSite(game, world, 5, 'Site 5 logged: Singing Dune — ORE sample (+160).');
    logSite(game, world, 6, 'Site 6 logged: Pale Arch — BIOSIGN sample (+240).');
    logSite(game, world, 7, 'Site 7 logged: Widow Crater — ICE sample (+150).');
    logSite(game, world, 8, 'Site 8 logged: Hollow Spire — ORE sample (+240).');
    logEntry(game, 'New region charted: Farlight Basin — 3 new sites on the map.', 'region');
    for (const s of world.sites) if (s.region === 2) s.revealed = true;
    for (const s of world.sites) if (s.region === 3) s.revealed = true;
    showBanner(game, 'DISCOVERY: HOLLOW SPIRE — ORE SAMPLE SECURED', 6);
    game.scanTarget = world.sites.find((s) => s.id === 8);
    game.scanProgress = 1;
    return true;
  }

  // Finale: atlas complete, rover home at the lander.
  game.sol = 11;
  game.solTime = 20;
  game.score = 2340;
  rover.x = world.lander.x + 60;
  rover.y = world.heightAt(rover.x);
  rover.vx = 0;
  rover.battery = 58;
  for (const s of world.sites) {
    s.revealed = true;
    s.logged = true;
  }
  game.sitesLogged = 12;
  game.samples = { ice: 4, ore: 4, biosign: 4 };
  logEntry(game, 'Site 12 logged: The Long Scar — BIOSIGN sample (+480).', 'discovery');
  logEntry(game, 'Atlas complete — Mote is home. Final score 2340.', 'win');
  game.phase = 'won';
  game.reason = 'Atlas complete. 200 time bonus.';
  return true;
}
