// Emberfall — deterministic randomness. One seeded stream (mulberry32) drives
// world generation and every staged screenshot, so the same seed always
// builds the same valley. Gameplay ambience draws from the same stream.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }
export function chance(rng, p) { return rng() < p; }

// Tiny value-noise field for terrain: smooth blobs of forest, meadow and water.
export function makeNoise(seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const size = 32;
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i += 1) grid[i] = rng();
  function at(ix, iy) {
    const x = ((ix % size) + size) % size;
    const y = ((iy % size) + size) % size;
    return grid[y * size + x];
  }
  function smooth(t) { return t * t * (3 - 2 * t); }
  return function (x, y) {
    const fx = x * (size / 110);
    const fy = y * (size / 110);
    const ix = Math.floor(fx); const iy = Math.floor(fy);
    const tx = smooth(fx - ix); const ty = smooth(fy - iy);
    const a = at(ix, iy); const b = at(ix + 1, iy);
    const c = at(ix, iy + 1); const d = at(ix + 1, iy + 1);
    return (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
  };
}
