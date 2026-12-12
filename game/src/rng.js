// Seeded random numbers for Emberfall Deck: one small deterministic generator
// (mulberry32) so a run, a screenshot setup and the autoplay play-test all replay
// exactly the same way from the same seed.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function pickOne(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function shuffleInto(rng, array) {
  const out = array.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
