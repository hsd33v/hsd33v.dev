// Calendario de glitches del ojo (segundos)

export const GLITCH = {
  start: 8,
  period: 11,
  perPeriod: 3,
  duration: 0.198,
  longDuration: 0.396,
  minGap: 1.5, // entre cortes
};

// mulberry32
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newGlitchSeed() {
  return Math.floor(Math.random() * 2 ** 31);
}

// Cortes de un ciclo
export function glitchWindows(cycle, seed) {
  const rand = rng(Math.imul(seed >>> 0, 2654435761) ^ (cycle + 1));
  const { period, perPeriod, duration, longDuration, minGap } = GLITCH;
  const longIndex = Math.floor(rand() * perPeriod);
  const durations = Array.from({ length: perPeriod }, (_, i) => (i === longIndex ? longDuration : duration));
  const busy = durations.reduce((a, b) => a + b, 0) + minGap * (perPeriod - 1);
  const offsets = Array.from({ length: perPeriod }, () => rand() * (period - busy)).sort((a, b) => a - b);
  let used = 0;
  return durations.map((d, i) => {
    const w = { start: offsets[i] + used, duration: d };
    used += d + minGap;
    return w;
  });
}

// Reloj acotado: evita perder precisión en la GPU
export function noiseClock(t) {
  return ((t % 60) + 60) % 60;
}

export function glitchActive(t, seed) {
  if (t < GLITCH.start) return false;
  const since = t - GLITCH.start;
  const cycle = Math.floor(since / GLITCH.period);
  const local = since - cycle * GLITCH.period;
  return glitchWindows(cycle, seed).some((w) => local >= w.start && local < w.start + w.duration);
}
