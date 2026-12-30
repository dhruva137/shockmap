// The shock model. No page code in here, so it can be tested on its own.

export const DEFAULTS = { stock: 10, resupply: 30, substitute: 0.6 };

// Part of India's imports of an ingredient that stops, from 0 to 1. China's
// share is split evenly between the provinces listed for that ingredient.
export function lost(medicine, stopped) {
  const hit = medicine.provinces.filter((p) => stopped.has(p)).length;
  return (medicine.share / 100) * (hit / medicine.provinces.length);
}

// How far the medicine leans on this ingredient: 1 means nothing can stand in.
// 0.9 and 0.7 are the project's original values for no substitute.
export function hardToReplace(medicine, substitute = DEFAULTS.substitute) {
  if (medicine.substitute) return 1 - substitute;
  return medicine.tier === 1 ? 0.9 : 0.7;
}

// Shock score, 0 to 100: imports lost, times how hard it is to replace, times
// how little the stock covers of the time a new supplier takes.
export function score(medicine, stopped, { stock, resupply, substitute } = DEFAULTS) {
  const days = medicine.tier === 1 ? stock : stock * 2;
  return 100 * lost(medicine, stopped) * hardToReplace(medicine, substitute) * Math.exp(-days / resupply);
}

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Change every assumed input at random and count how often each medicine still
// lands in the top five. Official import shares are left alone.
export function topFiveCounts(medicines, stopped, settings = DEFAULTS, runs = 1000) {
  const next = random(137);
  const counts = Object.fromEntries(medicines.map((m) => [m.id, 0]));
  for (let run = 0; run < runs; run++) {
    medicines
      .map((m) => {
        const share = m.official ? 1 : 0.7 + 0.6 * next();
        const hard = 0.7 + 0.6 * next();
        const days = (m.tier === 1 ? settings.stock : settings.stock * 2) * 2 ** (2 * next() - 1);
        const value = Math.min(1, lost(m, stopped) * share)
          * Math.min(1, hardToReplace(m, settings.substitute) * hard)
          * Math.exp(-days / settings.resupply);
        return [m.id, value];
      })
      .filter((x) => x[1] > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .forEach(([id]) => counts[id]++);
  }
  return counts;
}
