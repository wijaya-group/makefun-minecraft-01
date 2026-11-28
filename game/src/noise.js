// Deterministic randomness: an integer hash, value noise over two and three dimensions, a little
// fractal sum of it, and a small seeded generator for anything that needs a stream of numbers.
// Every function is a pure function of its arguments, so a chunk generates the same blocks in
// whatever order the world asks for it.

/** A 32 bit integer hash of up to four integers. */
export function hash(x, y = 0, z = 0, seed = 0) {
  let h = (seed | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (x | 0), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h ^ (y | 0), 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h ^ (z | 0), 0x27d4eb2f);
  h ^= h >>> 15;
  return h >>> 0;
}

/** The hash as a number in [0, 1). */
export function hash01(x, y = 0, z = 0, seed = 0) {
  return hash(x, y, z, seed) / 4294967296;
}

/** Dolphin-smooth interpolation. */
function smooth(t) {
  return t * t * (3 - 2 * t);
}

/** Value noise on the integer lattice at (x, z), in [0, 1]. */
export function noise2(x, z, seed = 0) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const tx = smooth(x - xi);
  const tz = smooth(z - zi);
  const a = hash01(xi, zi, 0, seed);
  const b = hash01(xi + 1, zi, 0, seed);
  const c = hash01(xi, zi + 1, 0, seed);
  const d = hash01(xi + 1, zi + 1, 0, seed);
  const top = a + (b - a) * tx;
  const bottom = c + (d - c) * tx;
  return top + (bottom - top) * tz;
}

/** Value noise on the integer lattice at (x, y, z), in [0, 1]. */
export function noise3(x, y, z, seed = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const tx = smooth(x - xi);
  const ty = smooth(y - yi);
  const tz = smooth(z - zi);
  const c000 = hash01(xi, yi, zi, seed);
  const c100 = hash01(xi + 1, yi, zi, seed);
  const c010 = hash01(xi, yi + 1, zi, seed);
  const c110 = hash01(xi + 1, yi + 1, zi, seed);
  const c001 = hash01(xi, yi, zi + 1, seed);
  const c101 = hash01(xi + 1, yi, zi + 1, seed);
  const c011 = hash01(xi, yi + 1, zi + 1, seed);
  const c111 = hash01(xi + 1, yi + 1, zi + 1, seed);
  const x00 = c000 + (c100 - c000) * tx;
  const x10 = c010 + (c110 - c010) * tx;
  const x01 = c001 + (c101 - c001) * tx;
  const x11 = c011 + (c111 - c011) * tx;
  const y0 = x00 + (x10 - x00) * ty;
  const y1 = x01 + (x11 - x01) * ty;
  return y0 + (y1 - y0) * tz;
}

/** Two octaves of value noise, in [0, 1]. */
export function fbm2(x, z, seed = 0) {
  return noise2(x, z, seed) * 0.65 + noise2(x * 2.3 + 11, z * 2.3 + 7, seed + 31) * 0.35;
}

/** A seeded stream of numbers (mulberry32) for textures and small layout choices. */
export function createRandom(seed) {
  let a = (seed | 0) >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
