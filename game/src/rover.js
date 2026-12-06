// The rover "Mote": driving physics and battery.
// Side view: x moves along the terrain, y follows the ground, speed is
// pushed by the motor and pulled by the slope. Battery is the game's
// fuel: driving drains it, hills and night drain it faster, beacons refill it.
import { clamp } from './rng.js';

export const BATTERY_MAX = 100;

export function makeRover(world) {
  return {
    x: world.lander.x + 60,
    y: world.heightAt(world.lander.x + 60),
    vx: 0,
    dir: 1, // 1 facing right, -1 facing left
    battery: BATTERY_MAX,
    driving: false,
    uphill: false,
    stalled: false,
    wheelSpin: 0,
  };
}

export function nearestBeacon(world, x) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.beacons) {
    const d = Math.abs(b.x - x);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return { beacon: best, dist: bestD };
}

// dt in seconds. input: {left, right}. night: boolean. Returns events.
export function stepRover(rover, world, input, dt, night) {
  const events = [];
  const slope = world.slopeAt(rover.x);
  const accel = 420; // px/s^2 from the motor
  const gravity = 140; // px/s^2 pull of the slope
  const drag = 0.9; // per-second velocity damping while driving
  const maxSpeed = 190;

  let thrust = 0;
  if (input.left) thrust -= 1;
  if (input.right) thrust += 1;

  rover.driving = thrust !== 0 && !rover.stalled;
  if (rover.driving) rover.dir = thrust > 0 ? 1 : -1;

  // Brakes: with no throttle the rover stops dead and stays put, even
  // on a slope (static friction). Without this the rover slides off
  // every scan spot and a scan can never finish.
  if (thrust === 0) {
    rover.vx *= Math.pow(0.02, dt);
    if (Math.abs(rover.vx) < 6) rover.vx = 0;
  } else {
    // Slope pulls the rover downhill; climbing costs more battery.
    const slopePull = -slope * gravity;
    rover.vx += (thrust * accel + slopePull) * dt;
    rover.vx *= Math.pow(drag, dt * 2.2);
    rover.vx = clamp(rover.vx, -maxSpeed, maxSpeed);
  }
  rover.x = clamp(rover.x + rover.vx * dt, 40, world.width - 40);
  rover.y = world.heightAt(rover.x);
  rover.wheelSpin += rover.vx * dt;
  rover.uphill = rover.driving && Math.sign(slope) === Math.sign(rover.vx) && Math.abs(slope) > 0.12;

  // Battery: base drain while driving, more uphill, more at night, trickle at idle.
  const nightMult = night ? 1.6 : 1.0;
  let drain = 0;
  if (rover.driving) drain = rover.uphill ? 0.62 : 0.38;
  else drain = 0.08;
  drain *= nightMult;
  rover.battery = clamp(rover.battery - drain * dt, 0, BATTERY_MAX);

  // Recharge near a beacon: solar, so slower at night.
  const { dist } = nearestBeacon(world, rover.x);
  if (dist < 130) {
    const rate = night ? 1.1 : 2.6;
    rover.battery = clamp(rover.battery + rate * dt, 0, BATTERY_MAX);
  }

  if (rover.battery <= 0 && !rover.stalled) {
    rover.stalled = true;
    rover.vx = 0;
    events.push({ kind: 'battery-empty' });
  }
  return events;
}

export function resetRoverAfterRescue(rover, world) {
  const { beacon } = nearestBeacon(world, rover.x);
  rover.x = beacon.x + 40;
  rover.y = world.heightAt(rover.x);
  rover.vx = 0;
  rover.battery = 55;
  rover.stalled = false;
}
