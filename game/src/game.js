// Game state: the sol clock, scanning, the discovery log, scoring,
// rescues, and the win / lose conditions. Pure rules, no drawing.
import { clamp } from './rng.js';
import { nearestBeacon, resetRoverAfterRescue } from './rover.js';

export const SOL_SECONDS = 60; // one sol lasts 60 real seconds
export const DAY_SECONDS = 40; // of each sol, the first 40s are daylight
export const TOTAL_SOLS = 12;
export const SCAN_SECONDS = 2; // holding SCAN this long logs a site
export const SCAN_RANGE = 110; // px from a site to scan it
export const RESCUE_PENALTY_SOL = 1;
export const MAX_RESCUES = 3;

export function makeGame(world) {
  return {
    phase: 'title', // title | playing | scanning | won | lost
    sol: 1,
    solTime: 0, // seconds into the current sol
    score: 0,
    samples: { ice: 0, ore: 0, biosign: 0 },
    samplesSinceBeacon: { ice: 0, ore: 0, biosign: 0 },
    sitesLogged: 0,
    rescues: 0,
    scanTarget: null,
    scanProgress: 0,
    log: [],
    banner: null, // { text, until } transient announcement
    reason: '',
    stallTimer: 0,
    muted: false,
  };
}

export function isNight(game) {
  return game.solTime >= DAY_SECONDS;
}

export function nightFraction(game) {
  return clamp((game.solTime - DAY_SECONDS) / (SOL_SECONDS - DAY_SECONDS), 0, 1);
}

export function dayFraction(game) {
  return clamp(game.solTime / DAY_SECONDS, 0, 1);
}

export function logEntry(game, text, kind) {
  game.log.unshift({ text, kind: kind || 'info', sol: game.sol });
  if (game.log.length > 40) game.log.length = 40;
}

export function showBanner(game, text, seconds) {
  game.banner = { text, ttl: seconds };
}

export function nearestRevealedSite(world, x) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.sites) {
    if (s.logged || !s.revealed) continue;
    const d = Math.abs(s.x - x);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return { site: best, dist: bestD };
}

function revealNextRegion(game, world) {
  // When every site of a region is logged, the next region's sites appear.
  for (let r = 1; r < 4; r++) {
    const prevDone = world.sites.filter((s) => s.region === r - 1).every((s) => s.logged);
    const anyHidden = world.sites.some((s) => s.region === r && !s.revealed);
    if (prevDone && anyHidden) {
      for (const s of world.sites) if (s.region === r) s.revealed = true;
      logEntry(game, 'New region charted: ' + world.regionNames[r] + ' — 3 new sites on the map.', 'region');
      showBanner(game, 'NEW REGION CHARTED: ' + world.regionNames[r].toUpperCase(), 4);
      return;
    }
  }
}

function finishScan(game, world, site) {
  site.logged = true;
  game.sitesLogged += 1;
  game.samples[site.type] += 1;
  game.samplesSinceBeacon[site.type] += 1;
  game.score += site.value;
  const label = site.type === 'ice' ? 'ICE' : site.type === 'ore' ? 'ORE' : 'BIOSIGN';
  logEntry(game, 'Site ' + site.id + ' logged: ' + site.name + ' — ' + label + ' sample (+' + site.value + ').', 'discovery');
  revealNextRegion(game, world);
  game.scanTarget = null;
  game.scanProgress = 0;
  if (game.sitesLogged === 12) {
    showBanner(game, 'ATLAS COMPLETE — RETURN TO THE LANDER', 6);
  }
  return { kind: 'site-logged', site };
}

// dt in seconds. input: {scan} whether SCAN is held. Returns events.
export function stepGame(game, world, rover, input, dt) {
  const events = [];
  if (game.phase !== 'playing' && game.phase !== 'scanning') return events;

  game.solTime += dt;
  if (game.banner) {
    game.banner.ttl -= dt;
    if (game.banner.ttl <= 0) game.banner = null;
  }
  if (game.solTime >= SOL_SECONDS) {
    game.solTime -= SOL_SECONDS;
    game.sol += 1;
    if (game.sol > TOTAL_SOLS) {
      game.phase = 'lost';
      game.reason = 'The 12-sol window closed with the atlas incomplete.';
      logEntry(game, 'Window closed. The atlas stays unfinished.', 'bad');
      return [{ kind: 'lost', reason: game.reason }];
    }
    logEntry(game, 'Sol ' + game.sol + ' begins. ' + (TOTAL_SOLS - game.sol + 1) + ' sols left in the window.', 'info');
  }

  // Banking samples at a beacon: samples since the last beacon are safe.
  const { dist } = nearestBeacon(world, rover.x);
  if (dist < 130) {
    game.samplesSinceBeacon = { ice: 0, ore: 0, biosign: 0 };
  }

  // Rescue countdown while stalled.
  if (rover.stalled) {
    game.stallTimer += dt;
    if (game.stallTimer >= 2) {
      game.stallTimer = 0;
      game.rescues += 1;
      // The rescue costs a sol and the samples gathered since the last beacon.
      const lost = game.samplesSinceBeacon;
      const lostTotal = lost.ice + lost.ore + lost.biosign;
      game.samples.ice -= lost.ice;
      game.samples.ore -= lost.ore;
      game.samples.biosign -= lost.biosign;
      game.samplesSinceBeacon = { ice: 0, ore: 0, biosign: 0 };
      game.sol += RESCUE_PENALTY_SOL;
      resetRoverAfterRescue(rover, world);
      logEntry(game, 'RESCUE ' + game.rescues + '/' + MAX_RESCUES + ': towed to the nearest beacon. Lost 1 sol' + (lostTotal ? ' and ' + lostTotal + ' unbanked sample' + (lostTotal > 1 ? 's' : '') : '') + '.', 'bad');
      events.push({ kind: 'rescue', count: game.rescues });
      if (game.rescues >= MAX_RESCUES || game.sol > TOTAL_SOLS) {
        game.phase = 'lost';
        game.reason = game.rescues >= MAX_RESCUES
          ? 'Three rescues. Mission control pulled the rover.'
          : 'The 12-sol window closed with the atlas incomplete.';
        events.push({ kind: 'lost', reason: game.reason });
        return events;
      }
      showBanner(game, 'RESCUED — BACK AT THE BEACON', 3);
    }
    return events;
  }

  // Scanning: hold SCAN near a revealed, unlogged site.
  const { site, dist: siteDist } = nearestRevealedSite(world, rover.x);
  const inRange = site && siteDist < SCAN_RANGE && Math.abs(rover.vx) < 60;
  if (input.scan && inRange) {
    if (game.scanTarget !== site) {
      game.scanTarget = site;
      game.scanProgress = 0;
    }
    game.phase = 'scanning';
    game.scanProgress += dt / SCAN_SECONDS;
    if (game.scanProgress >= 1) {
      game.phase = 'playing';
      events.push(finishScan(game, world, site));
    }
  } else {
    if (game.phase === 'scanning') game.phase = 'playing';
    game.scanTarget = null;
    game.scanProgress = 0;
  }

  // Win: atlas complete and back at the lander.
  if (game.sitesLogged === 12 && Math.abs(rover.x - world.lander.x) < 160) {
    game.phase = 'won';
    const bonus = Math.max(0, (TOTAL_SOLS - game.sol + 1)) * 100;
    game.score += bonus;
    game.reason = 'Atlas complete. ' + bonus + ' time bonus.';
    logEntry(game, 'Atlas complete — Mote is home. Final score ' + game.score + '.', 'win');
    events.push({ kind: 'won', score: game.score, bonus });
  }
  return events;
}

export function starsFor(game) {
  if (game.phase !== 'won') return 0;
  if (game.score >= 2200) return 3;
  if (game.score >= 1600) return 2;
  return 1;
}

export function startRun(game, world, rover) {
  game.phase = 'playing';
  game.sol = 1;
  game.solTime = 0;
  game.score = 0;
  game.samples = { ice: 0, ore: 0, biosign: 0 };
  game.samplesSinceBeacon = { ice: 0, ore: 0, biosign: 0 };
  game.sitesLogged = 0;
  game.rescues = 0;
  game.scanTarget = null;
  game.scanProgress = 0;
  game.log = [];
  game.banner = null;
  game.reason = '';
  game.stallTimer = 0;
  for (const s of world.sites) {
    s.logged = false;
    s.revealed = s.region === 0;
  }
  rover.x = world.lander.x + 60;
  rover.y = world.heightAt(rover.x);
  rover.vx = 0;
  rover.battery = 100;
  rover.stalled = false;
  logEntry(game, 'Sol 1: Mote rolls out from the lander. 12 sites to log, 12 sols on the clock.', 'info');
  logEntry(game, 'Region charted: ' + world.regionNames[0] + ' — 3 sites ahead.', 'region');
}
