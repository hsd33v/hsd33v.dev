// Línea de tiempo de la entrada (segundos)

const OPEN_FRACTION = 0.77;
const GROW_END = 5.6;
const TRAVEL_END = GROW_END;
const OPEN_AT = TRAVEL_END * (1 - Math.cbrt(1 - OPEN_FRACTION));
const DISSOLVE_TIME = 1.2;

const PHASES = [
  { name: "llegada", start: 0, end: TRAVEL_END },
  { name: "tapa", start: OPEN_AT, end: OPEN_AT + DISSOLVE_TIME },
  { name: "ancho", start: 2.0, end: 3.4 },
  { name: "fondo", start: 0, end: GROW_END },
];

export const INTRO = {
  duration: 6,
  travelEnd: TRAVEL_END,
  openAt: OPEN_AT,
  dissolveTime: DISSOLVE_TIME,
  phases: PHASES,
  growEnd: GROW_END,
  widthFactor: 2,
  depthFactor: 3,
  startZ: -60,
  // empieza ya avanzada
  adelanto: 0.38 * GROW_END,
};

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutCubic = (x) => 1 - (1 - x) ** 3;
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const progress = (phase, t) => clamp01((t - phase.start) / (phase.end - phase.start));

export function introState(t) {
  const time = Math.min(INTRO.duration, Math.max(0, t));
  const [llegada, tapa, ancho, fondo] = PHASES;
  const travel = easeOutCubic(progress(llegada, time));
  const widen = easeInOutCubic(progress(ancho, time));
  const deepen = easeOutCubic(progress(fondo, time));
  const wake = clamp01((time - INTRO.growEnd) / (INTRO.duration - INTRO.growEnd));
  return {
    cubeZ: INTRO.startZ * (1 - travel) + 0, // evita -0
    travel,
    dissolve: progress(tapa, time),
    width: 1 + widen * (INTRO.widthFactor - 1),
    depth: 1 + deepen * (INTRO.depthFactor - 1),
    expand: deepen,
    awake: wake,
    menu: wake,
  };
}

const FADE = 0.15; // fundido de cada celda

// Opacidad de una celda frontal
export function cellAlpha(delay, dissolve) {
  const start = delay * (1 - FADE);
  return 1 - smoothstep(start, start + FADE, dissolve);
}

// Brillo de la rejilla y del bloom
export function resplandor(expand, fijo = false, fraccion = 1) {
  if (fijo) {
    const f = Math.min(1, Math.max(0, fraccion));
    return { lineas: 0.6 * Math.max(0.15, f), bloom: 0 };
  }
  const e = Math.min(1, Math.max(0, expand));
  return { lineas: 1 - 0.4 * e, bloom: 1 - 0.5 * e };
}
