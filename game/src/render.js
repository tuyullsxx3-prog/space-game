// All canvas drawing for Dustline Survey: sky, ringed planet, moons,
// layered mountains, dusty terrain, lander, beacons, anomaly sites,
// the rover, scan pings and dust. One frame, one function per layer.
import { mulberry32, clamp, lerp } from './rng.js';

const VIEW_W = 1280;
const VIEW_H = 800;

// Seeded stars, fixed in the sky.
const starRand = mulberry32(99);
const STARS = [];
for (let i = 0; i < 160; i++) {
  STARS.push({ x: starRand() * VIEW_W, y: starRand() * 420, r: 0.4 + starRand() * 1.3, tw: starRand() * 6.28 });
}
// Seeded dust speckles on the terrain.
const speckRand = mulberry32(7);
const SPECKS = [];
for (let i = 0; i < 420; i++) {
  SPECKS.push({ x: speckRand() * 6000, dy: speckRand() * 90, r: 1 + speckRand() * 2.4, dark: speckRand() > 0.5 });
}

function nightFactor(game) {
  // 0 in daylight, ramping to 1 deep into the night half of the sol.
  return clamp((game.solTime - 40) / 8, 0, 1);
}

function mixColor(c1, c2, t) {
  const a = [parseInt(c1.slice(1, 3), 16), parseInt(c1.slice(3, 5), 16), parseInt(c1.slice(5, 7), 16)];
  const b = [parseInt(c2.slice(1, 3), 16), parseInt(c2.slice(3, 5), 16), parseInt(c2.slice(5, 7), 16)];
  const m = a.map((v, i) => Math.round(lerp(v, b[i], t)));
  return 'rgb(' + m[0] + ',' + m[1] + ',' + m[2] + ')';
}

function drawSky(ctx, game, time) {
  const n = nightFactor(game);
  const top = mixColor('#7d9cc4', '#0b1030', n);
  const mid = mixColor('#e8a06a', '#3a2560', n);
  const low = mixColor('#f2c184', '#6b3a5e', n);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(0.75, low);
  g.addColorStop(1, '#2a1a2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars fade in at night.
  if (n > 0.05) {
    for (const s of STARS) {
      const a = (0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + s.tw))) * n;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawPlanet(ctx, game) {
  const n = nightFactor(game);
  const cx = 850;
  const cy = 140;
  const r = 74;
  // Glow.
  const glow = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 2.1);
  glow.addColorStop(0, 'rgba(214,164,110,0.30)');
  glow.addColorStop(1, 'rgba(214,164,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
  // Ring (behind the disc first).
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.42);
  ctx.strokeStyle = 'rgba(232,196,138,0.75)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, Math.PI, 2 * Math.PI);
  ctx.stroke();
  ctx.restore();
  // Disc.
  const disc = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  disc.addColorStop(0, mixColor('#e8b478', '#8a6a9a', n));
  disc.addColorStop(0.55, mixColor('#c98d54', '#6a4a7a', n));
  disc.addColorStop(1, mixColor('#a86a42', '#4a3260', n));
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 6.29);
  ctx.fill();
  // Bands.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 6.29);
  ctx.clip();
  ctx.fillStyle = 'rgba(120,70,50,0.35)';
  ctx.fillRect(cx - r, cy - 18, r * 2, 10);
  ctx.fillRect(cx - r, cy + 22, r * 2, 7);
  ctx.restore();
  // Ring front.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.42);
  ctx.strokeStyle = 'rgba(240,210,150,0.85)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
  // Two moons.
  ctx.fillStyle = mixColor('#e8e2d2', '#9a94a8', n);
  ctx.beginPath();
  ctx.arc(700, 82, 16, 0, 6.29);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(648, 156, 9, 0, 6.29);
  ctx.fill();
}

function ridge(ctx, camX, parallax, baseY, amp, color, seed) {
  const noise = (x) => {
    const r = mulberry32(seed);
    const pts = [];
    for (let i = 0; i < 64; i++) pts.push(r());
    const gx = x / 260;
    const i = Math.floor(gx);
    const f = gx - i;
    const u = (1 - Math.cos(f * Math.PI)) / 2;
    return pts[i % 64] * (1 - u) + pts[(i + 1) % 64] * u;
  };
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let sx = 0; sx <= VIEW_W; sx += 16) {
    const wx = camX * parallax + sx;
    ctx.lineTo(sx, baseY - noise(wx) * amp);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

function drawTerrain(ctx, world, camX, game) {
  const n = nightFactor(game);
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let sx = 0; sx <= VIEW_W; sx += 8) {
    const wx = camX + sx;
    ctx.lineTo(sx, world.heightAt(wx) - 0);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 420, 0, VIEW_H);
  g.addColorStop(0, mixColor('#c97e4e', '#4a2c4a', n));
  g.addColorStop(0.5, mixColor('#a85f38', '#3a2240', n));
  g.addColorStop(1, mixColor('#7a452c', '#241430', n));
  ctx.fillStyle = g;
  ctx.fill();
  // Speckles.
  for (const s of SPECKS) {
    const sx = s.x - camX;
    if (sx < -10 || sx > VIEW_W + 10) continue;
    const sy = world.heightAt(s.x) + 6 + s.dy * 0.9;
    if (sy > VIEW_H) continue;
    ctx.fillStyle = s.dark ? 'rgba(60,30,20,0.5)' : 'rgba(240,190,140,0.35)';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, 6.29);
    ctx.fill();
  }
  // Ground line highlight.
  ctx.strokeStyle = 'rgba(255,210,160,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let sx = 0; sx <= VIEW_W; sx += 8) {
    const wx = camX + sx;
    const y = world.heightAt(wx);
    if (sx === 0) ctx.moveTo(sx, y);
    else ctx.lineTo(sx, y);
  }
  ctx.stroke();
}

function drawLander(ctx, world, camX) {
  const x = world.lander.x - camX;
  const y = world.lander.y;
  if (x < -160 || x > VIEW_W + 160) return;
  ctx.save();
  ctx.translate(x, y);
  // Legs.
  ctx.strokeStyle = '#8a8f9a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-34, -52);
  ctx.lineTo(-52, 0);
  ctx.moveTo(34, -52);
  ctx.lineTo(52, 0);
  ctx.moveTo(0, -52);
  ctx.lineTo(0, 0);
  ctx.stroke();
  // Body.
  ctx.fillStyle = '#c8ccd4';
  ctx.fillRect(-42, -96, 84, 48);
  ctx.fillStyle = '#9aa0ac';
  ctx.fillRect(-42, -96, 84, 10);
  // Dish.
  ctx.strokeStyle = '#d8dce4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.lineTo(26, -128);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(30, -130, 14, -0.4, 2.4);
  ctx.stroke();
  // Beacon light.
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.arc(0, -102, 5, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,90,78,0.25)';
  ctx.beginPath();
  ctx.arc(0, -102, 12, 0, 6.29);
  ctx.fill();
  // Flag.
  ctx.strokeStyle = '#e8e2d2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, -96);
  ctx.lineTo(-30, -126);
  ctx.stroke();
  ctx.fillStyle = '#e8a33d';
  ctx.fillRect(-30, -126, 22, 12);
  ctx.restore();
}

const SITE_COLORS = { ice: '#7fd4e8', ore: '#f2b13d', biosign: '#7ee081' };

function drawBeacons(ctx, world, camX, game, time) {
  const n = nightFactor(game);
  for (const b of world.beacons) {
    const x = b.x - camX;
    if (x < -80 || x > VIEW_W + 80) continue;
    const pulse = 0.6 + 0.4 * Math.sin(time * 2 + b.id);
    // Light pool.
    const glow = ctx.createRadialGradient(x, b.y - 20, 4, x, b.y - 20, 110);
    glow.addColorStop(0, 'rgba(255,214,110,' + (0.30 * pulse) + ')');
    glow.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 110, b.y - 130, 220, 160);
    // Pylon.
    ctx.fillStyle = '#5a5f6a';
    ctx.fillRect(x - 4, b.y - 78, 8, 78);
    ctx.fillStyle = '#ffd66e';
    ctx.beginPath();
    ctx.arc(x, b.y - 84, 9, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,214,110,' + (0.5 * pulse + 0.2) + ')';
    ctx.beginPath();
    ctx.arc(x, b.y - 84, 15, 0, 6.29);
    ctx.fill();
    // Solar panel.
    ctx.fillStyle = '#2c4a7a';
    ctx.save();
    ctx.translate(x, b.y - 58);
    ctx.rotate(0.5);
    ctx.fillRect(-16, -5, 32, 10);
    ctx.restore();
    void n;
  }
}

function drawSites(ctx, world, camX, game, time) {
  for (const s of world.sites) {
    if (!s.revealed) continue;
    const x = s.x - camX;
    if (x < -60 || x > VIEW_W + 60) continue;
    const y = s.y - 46;
    const color = SITE_COLORS[s.type];
    if (s.logged) {
      // Logged: a small flag — pole, green pennant with a white check.
      ctx.strokeStyle = '#d8dce4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y + 2);
      ctx.lineTo(x, y - 30);
      ctx.stroke();
      ctx.fillStyle = '#7ee081';
      ctx.beginPath();
      ctx.moveTo(x, y - 30);
      ctx.lineTo(x + 24, y - 24);
      ctx.lineTo(x, y - 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 4, y - 24);
      ctx.lineTo(x + 9, y - 20);
      ctx.lineTo(x + 18, y - 28);
      ctx.stroke();
      continue;
    }
    // Pulsing diamond marker.
    const pulse = 0.65 + 0.35 * Math.sin(time * 2.4 + s.id);
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 46);
    glow.addColorStop(0, color + 'cc');
    glow.addColorStop(1, color + '00');
    ctx.globalAlpha = 0.35 + 0.45 * pulse;
    ctx.fillStyle = glow;
    ctx.fillRect(x - 46, y - 46, 92, 92);
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color;
    ctx.fillRect(-11, -11, 22, 22);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.restore();
    // Site number tag.
    ctx.fillStyle = '#101018';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(s.id), x, y + 1);
    // Label under the marker.
    ctx.fillStyle = 'rgba(16,16,24,0.72)';
    const label = s.name.toUpperCase();
    const w = ctx.measureText(label).width + 14;
    ctx.fillRect(x - w / 2, y + 18, w, 18);
    ctx.fillStyle = '#f2e8d8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(label, x, y + 27);
  }
}

function drawRover(ctx, rover, camX, game, time) {
  const x = rover.x - camX;
  const y = rover.y;
  const n = nightFactor(game);
  // Headlight cone at night.
  if (n > 0.15) {
    const grad = ctx.createLinearGradient(x, y - 30, x + rover.dir * 260, y - 10);
    grad.addColorStop(0, 'rgba(255,240,180,' + (0.34 * n) + ')');
    grad.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x + rover.dir * 26, y - 34);
    ctx.lineTo(x + rover.dir * 260, y - 66);
    ctx.lineTo(x + rover.dir * 260, y + 6);
    ctx.lineTo(x + rover.dir * 26, y - 18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  // Wheels.
  const wheelY = -9;
  for (const wx of [-24, 0, 24]) {
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.arc(wx, wheelY, 11, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = '#8a8f9a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wheelY, 11, 0, 6.29);
    ctx.stroke();
    // Spokes rotate with travel.
    const a = rover.wheelSpin * 0.05;
    ctx.beginPath();
    ctx.moveTo(wx - Math.cos(a) * 8, wheelY - Math.sin(a) * 8);
    ctx.lineTo(wx + Math.cos(a) * 8, wheelY + Math.sin(a) * 8);
    ctx.moveTo(wx - Math.cos(a + 1.57) * 8, wheelY - Math.sin(a + 1.57) * 8);
    ctx.lineTo(wx + Math.cos(a + 1.57) * 8, wheelY + Math.sin(a + 1.57) * 8);
    ctx.stroke();
  }
  // Chassis.
  ctx.fillStyle = '#d8b25e';
  ctx.beginPath();
  ctx.roundRect(-34, -34, 68, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#8a6a2e';
  ctx.fillRect(-34, -16, 68, 5);
  // Mast + camera head.
  ctx.strokeStyle = '#d8b25e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(14, -34);
  ctx.lineTo(14, -52);
  ctx.stroke();
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(6, -58, 20, 9);
  ctx.fillStyle = '#7fd4e8';
  ctx.fillRect(22, -56, 4, 5);
  // Sample arm.
  ctx.strokeStyle = '#8a8f9a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, -30);
  ctx.lineTo(-34, -12);
  ctx.stroke();
  // Headlight dot.
  ctx.fillStyle = '#fff2b0';
  ctx.beginPath();
  ctx.arc(rover.dir * 32, -28, 3.5, 0, 6.29);
  ctx.fill();
  ctx.restore();
  void time;
}

function drawScan(ctx, world, camX, game) {
  if (!game.scanTarget) return;
  const s = game.scanTarget;
  const x = s.x - camX;
  const y = s.y - 46;
  const p = game.scanProgress;
  // Expanding rings.
  for (let i = 0; i < 3; i++) {
    const t = ((p * 2 + i / 3) % 1);
    ctx.strokeStyle = 'rgba(127,212,232,' + (0.8 * (1 - t)) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 12 + t * 70, 0, 6.29);
    ctx.stroke();
  }
  // Progress ring.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, 6.29);
  ctx.stroke();
  ctx.strokeStyle = '#7fd4e8';
  ctx.beginPath();
  ctx.arc(x, y, 30, -1.57, -1.57 + p * 6.28);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SCANNING ' + Math.round(p * 100) + '%', x, y - 44);
}

export function drawDust(ctx, rover, camX, game, time) {
  // Dust puffs kicked up behind the wheels while driving.
  if (!rover.driving) return;
  const x = rover.x - camX - rover.dir * 30;
  const y = rover.y - 6;
  for (let i = 0; i < 5; i++) {
    const t = ((time * 1.4 + i * 0.2) % 1);
    const px = x - rover.dir * t * 46 + Math.sin(i * 7 + time) * 6;
    const py = y - t * 26;
    ctx.fillStyle = 'rgba(214,164,110,' + (0.35 * (1 - t)) + ')';
    ctx.beginPath();
    ctx.arc(px, py, 3 + t * 9, 0, 6.29);
    ctx.fill();
  }
  void game;
}

export function render(ctx, world, rover, game, camX, time) {
  drawSky(ctx, game, time);
  drawPlanet(ctx, game);
  ridge(ctx, camX, 0.12, 470, 120, 'rgba(70,44,80,0.85)', 11);
  ridge(ctx, camX, 0.3, 500, 90, 'rgba(94,54,78,0.9)', 23);
  drawTerrain(ctx, world, camX, game);
  drawLander(ctx, world, camX);
  drawBeacons(ctx, world, camX, game, time);
  drawSites(ctx, world, camX, game, time);
  drawScan(ctx, world, camX, game);
  drawRover(ctx, rover, camX, game, time);
  drawDust(ctx, rover, camX, game, time);
}
