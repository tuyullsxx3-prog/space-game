// Dustline Survey bootstrap: game loop, HUD sync, overlays and the
// ?shot= staging mode. The loop is fixed-step (60 Hz) so a run plays
// the same on any machine.
import { buildWorld } from './world.js';
import { makeRover, stepRover, nearestBeacon } from './rover.js';
import {
  makeGame, startRun, stepGame, isNight, starsFor,
  TOTAL_SOLS,
} from './game.js';
import { makeInput, bindInput, consumePress } from './input.js';
import { render } from './render.js';
import { makeSound } from './sound.js';
import { applyShot } from './shots.js';
import { clamp } from './rng.js';

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);

const world = buildWorld();
const rover = makeRover(world);
const game = makeGame(world);
const input = makeInput();
const sound = makeSound();

let camX = 0;
let time = 0;

const params = new URLSearchParams(location.search);
const shotMode = applyShot(params.get('shot'), world, rover, game);

// Expose state for the test driver.
window.__game = { world, rover, game, input, camX: () => camX };

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function bestScore() {
  try {
    return Number(localStorage.getItem('dustline-best') || 0);
  } catch (e) {
    return 0;
  }
}

function syncHud() {
  $('battery-num').textContent = String(Math.round(rover.battery));
  const fill = $('battery-fill');
  fill.style.width = rover.battery + '%';
  fill.classList.toggle('low', rover.battery < 25);
  $('sol').textContent = Math.min(game.sol, TOTAL_SOLS) + ' / ' + TOTAL_SOLS;
  $('daynight').textContent = isNight(game) ? 'NIGHT' : 'DAY';
  $('sites').textContent = game.sitesLogged + ' / 12';
  $('score').textContent = String(game.score);
  $('ice').textContent = String(game.samples.ice);
  $('ore').textContent = String(game.samples.ore);
  $('bio').textContent = String(game.samples.biosign);
  const logEl = $('log');
  const html = game.log.slice(0, 7).map((e) => {
    const tag = '<span class="sol-tag">S' + e.sol + '</span> ';
    return '<li class="' + e.kind + '">' + tag + escapeHtml(e.text) + '</li>';
  }).join('');
  if (logEl._html !== html) {
    logEl._html = html;
    logEl.innerHTML = html;
  }
  const banner = $('banner');
  if (game.banner) {
    banner.textContent = game.banner.text;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
  $('best').textContent = String(bestScore());
}

if (shotMode) {
  // Staged shot: render one frozen moment, then stop. No loop, no clock.
  camX = game.camOverride !== undefined
    ? game.camOverride
    : clamp(rover.x - 640, 0, world.width - 1280);
  syncHud();
  render(ctx, world, rover, game, camX, 0);
  $('title-card').classList.toggle('hidden', game.phase !== 'title');
  if (game.phase === 'won' || game.phase === 'lost') {
    const card = $('end-card');
    $('end-title').textContent = game.phase === 'won' ? 'ATLAS COMPLETE' : 'SURVEY FAILED';
    $('end-stars').textContent = game.phase === 'won'
      ? '★'.repeat(starsFor(game)) + '☆'.repeat(3 - starsFor(game)) : '☆☆☆';
    $('end-text').textContent = game.reason;
    $('end-score').textContent = 'FINAL SCORE ' + game.score + ' · ' + game.sitesLogged + '/12 SITES · ' + game.rescues + ' RESCUES';
    card.classList.remove('hidden');
  }
} else {
  startLiveGame();
}

function startLiveGame() {
  let lastScanTick = 0;
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  let ended = false;

  function saveBest(score) {
    try {
      if (score > bestScore()) localStorage.setItem('dustline-best', String(score));
    } catch (e) { /* storage unavailable */ }
  }

  function showEnd(won) {
    const card = $('end-card');
    $('end-title').textContent = won ? 'ATLAS COMPLETE' : 'SURVEY FAILED';
    $('end-stars').textContent = won ? '★'.repeat(starsFor(game)) + '☆'.repeat(3 - starsFor(game)) : '☆☆☆';
    $('end-text').textContent = game.reason;
    $('end-score').textContent = 'FINAL SCORE ' + game.score + ' · ' + game.sitesLogged + '/12 SITES · ' + game.rescues + ' RESCUES';
    card.classList.remove('hidden');
    if (won) {
      saveBest(game.score);
      sound.win();
    } else {
      sound.lose();
    }
  }

  function onAction(kind) {
    if (kind === 'mute') {
      const on = sound.toggle();
      $('sound-btn').textContent = on ? 'SOUND ON' : 'SOUND OFF';
    }
    if (kind === 'help') {
      $('help-card').classList.remove('hidden');
    }
    if (kind === 'enter') {
      if (game.phase === 'title') {
        startRun(game, world, rover);
        $('title-card').classList.add('hidden');
        sound.unlock();
      } else if (game.phase === 'won' || game.phase === 'lost') {
        startRun(game, world, rover);
        $('end-card').classList.add('hidden');
      }
    }
  }

  bindInput(input, onAction);

  $('start-btn').addEventListener('click', () => onAction('enter'));
  $('again-btn').addEventListener('click', () => onAction('enter'));
  $('help-close').addEventListener('click', () => $('help-card').classList.add('hidden'));
  $('sound-btn').addEventListener('click', () => onAction('mute'));

  function bindPad(id, flag) {
    const el = $(id);
    const on = (e) => { e.preventDefault(); input[flag] = true; sound.unlock(); };
    const off = (e) => { e.preventDefault(); input[flag] = false; };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointerleave', off);
  }
  bindPad('pad-left', 'left');
  bindPad('pad-right', 'right');
  bindPad('pad-scan', 'scan');

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;

    if (consumePress(input, 'Enter')) onAction('enter');

    if (game.phase === 'playing' || game.phase === 'scanning') {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const night = isNight(game);
        const roverEvents = stepRover(rover, world, input, STEP, night);
        const gameEvents = stepGame(game, world, rover, input, STEP);
        for (const ev of [...roverEvents, ...gameEvents]) {
          if (ev.kind === 'site-logged') sound.discovery();
          if (ev.kind === 'rescue') sound.rescue();
          if (ev.kind === 'won' || ev.kind === 'lost') ended = true;
        }
        if (game.phase === 'scanning' && time - lastScanTick > 0.25) {
          lastScanTick = time;
          sound.scanTick();
        }
      }
      if (ended) {
        ended = false;
        showEnd(game.phase === 'won');
      }
    }

    sound.engine(clamp(Math.abs(rover.vx) / 190, 0, 1), rover.driving && (game.phase === 'playing' || game.phase === 'scanning'));
    camX = clamp(rover.x - 640, 0, world.width - 1280);
    syncHud();
    render(ctx, world, rover, game, camX, time);
  }

  syncHud();
  requestAnimationFrame(frame);
}

void nearestBeacon;
