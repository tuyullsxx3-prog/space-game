// The world of Keita-3b: terrain, anomaly sites, solar beacons and the lander.
// Layout is fixed and seeded, so every player surveys the same planet.
import { makeNoise, mulberry32, clamp } from './rng.js';

export const WORLD_WIDTH = 6000;
export const GROUND_Y = 560; // terrain baseline in world pixels (canvas is 800 tall)

const SAMPLE_TYPES = ['ice', 'ore', 'biosign'];
const SAMPLE_VALUE = { ice: 50, ore: 80, biosign: 120 };
const REGION_NAMES = ['Ember Flats', 'Glass Dunes', 'The Hollow Reach', 'Farlight Basin'];
const SITE_NAMES = [
  'Vesper Hollow', 'Cinder Vent', 'Frost Vein',
  'Mirror Field', 'Singing Dune', 'Pale Arch',
  'Widow Crater', 'Hollow Spire', 'Quiet Spring',
  'Last Lantern', 'Blue Ember', 'The Long Scar',
];

function terrainHeightAt(x) {
  const n1 = makeNoise(1337, 420);
  const n2 = makeNoise(4242, 150);
  const n3 = makeNoise(777, 55);
  const base = GROUND_Y
    + n1(x) * 90
    + n2(x) * 34
    + n3(x) * 10;
  // Flatten the landing pad near the start so the lander sits level.
  const pad = clamp((320 - x) / 320, 0, 1);
  return base * (1 - pad) + GROUND_Y * pad;
}

export function buildWorld() {
  const rand = mulberry32(20261204);
  // Terrain sampled every 8px for drawing and driving.
  const heights = [];
  for (let x = 0; x <= WORLD_WIDTH; x += 8) heights.push(terrainHeightAt(x));
  const heightAt = (x) => {
    const i = clamp(x / 8, 0, heights.length - 1);
    const lo = Math.floor(i);
    const hi = Math.min(lo + 1, heights.length - 1);
    return heights[lo] + (heights[hi] - heights[lo]) * (i - lo);
  };
  const slopeAt = (x) => (heightAt(x + 10) - heightAt(x - 10)) / 20;

  // 12 anomaly sites in 4 regions of 3. Outer regions pay more.
  const siteX = [560, 980, 1420, 1980, 2420, 2880, 3450, 3920, 4380, 4870, 5350, 5750];
  const sites = siteX.map((x, i) => {
    const region = Math.floor(i / 3);
    const type = SAMPLE_TYPES[(i + region) % 3];
    return {
      id: i + 1,
      name: SITE_NAMES[i],
      region,
      regionName: REGION_NAMES[region],
      type,
      value: SAMPLE_VALUE[type] * (region + 1),
      x,
      y: heightAt(x),
      logged: false,
      revealed: region === 0,
    };
  });

  // Solar beacons: safe charging stops. One per region gap, plus one near home.
  const beaconX = [330, 1700, 3150, 4600, 5560];
  const beacons = beaconX.map((x, i) => ({ id: i + 1, x, y: heightAt(x) }));

  return {
    width: WORLD_WIDTH,
    heightAt,
    slopeAt,
    sites,
    beacons,
    lander: { x: 170, y: heightAt(170) },
    regionNames: REGION_NAMES,
    rand,
  };
}

export function siteById(world, id) {
  return world.sites.find((s) => s.id === id);
}
