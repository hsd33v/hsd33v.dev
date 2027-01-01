// Tiempos del cambio de canal (segundos)

export const CANAL = {
  duration: 0.7,
  tuneStart: 0.45,
  tuneEnd: 0.55,
  maxWait: 10, // espera máxima
  pixel: 1.33, // tamaño del grano
};

const clamp01 = (x) => Math.min(1, Math.max(0, x));

// listo: cuándo está lista la página
export function canalState(t, { listo = 0 } = {}) {
  const espera = Math.max(0, Math.min(listo, CANAL.maxWait) - CANAL.tuneStart);
  const { tuneStart, tuneEnd, duration } = CANAL;
  const end = duration + espera;
  const time = Math.min(end, Math.max(0, t));
  const local = time <= tuneStart ? time : Math.max(tuneStart, time - espera);
  const tune = clamp01((local - tuneStart) / (tuneEnd - tuneStart));
  const inTune = local > tuneStart && local < tuneEnd;
  const squeeze = local > tuneStart ? Math.max(0.02, 1 - 2 * tune) : 1;
  const flash = inTune ? Math.sin(Math.PI * tune) : 0;
  const opacity = local < tuneEnd ? 1 : 1 - clamp01((local - tuneEnd) / (duration - tuneEnd));
  return {
    opacity: opacity + 0, // evita -0
    roll: (time * 3.7) % 1,
    squeeze,
    flash,
    done: time >= end,
  };
}

// Tamaño del lienzo
export function resolucionCanal(width, height, dpr = 1) {
  const w = Math.max(1, Math.round(Math.min(1920, width * dpr) / CANAL.pixel));
  return { w, h: Math.max(1, Math.round((w * height) / Math.max(1, width))) };
}
