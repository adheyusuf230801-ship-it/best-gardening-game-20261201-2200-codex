// Mulberry32: a local, replayable stream of numbers in [0, 1), with optional rewind.
export function createRandom(seed = 1) {
  const initialSeed = Number(seed) >>> 0;
  let cursor = initialSeed;
  function random() {
    cursor = (cursor + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(cursor ^ (cursor >>> 15), cursor | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  }
  random.reset = () => { cursor = initialSeed; };
  return random;
}
