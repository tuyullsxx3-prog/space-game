// Seeded random numbers and smooth 1D value noise for Dustline Survey.
// Every number the world uses comes from here, so the map is the same
// on every load: the same ridge, the same sites, the same beacons.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 1D value noise: a lattice of random heights, cosine-interpolated.
export function makeNoise(seed, step) {
  const rand = mulberry32(seed);
  const lattice = [];
  for (let i = 0; i < 512; i++) lattice.push(rand() * 2 - 1);
  const at = (i) => lattice[((i % 512) + 512) % 512];
  return function (x) {
    const gx = x / step;
    const i = Math.floor(gx);
    const f = gx - i;
    const u = (1 - Math.cos(f * Math.PI)) / 2;
    return at(i) * (1 - u) + at(i + 1) * u;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
