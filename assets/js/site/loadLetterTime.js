// Ritmo del tecleo

export const LOAD_LETTER = {
  solape: 0.11, // parte que falta al empezar la siguiente
  maxTotal: 1, // s por página
  cps: 60, // letras por segundo
  cpsMax: Infinity,
};

// Ventanas flotantes
const RAPIDEZ_VENTANA = 3.8;
export const LOAD_LETTER_VENTANA = {
  solape: 0.6,
  cps: LOAD_LETTER.cps * RAPIDEZ_VENTANA,
  cpsMax: 110 * RAPIDEZ_VENTANA,
  maxTotal: 1.5 / RAPIDEZ_VENTANA,
};

// Contenido bajo el h1
const RAPIDEZ_CONTENIDO = 5;
export const LOAD_LETTER_CONTENIDO = { cps: LOAD_LETTER.cps * RAPIDEZ_CONTENIDO, maxTotal: LOAD_LETTER.maxTotal / RAPIDEZ_CONTENIDO, ritmo: 0.89 };

// Mínimo por línea para que se vea teclear (s)
export const UMBRAL_INSTANTANEO = 0.1;
export const MARGEN_PERCEPCION = 0.22;
export const LINEA_MIN = UMBRAL_INSTANTANEO / (1 - MARGEN_PERCEPCION);

// Ritmo general
export const RITMO = 0.89 * 0.89 * 0.78;

// Velocidad e inicio de cada línea
export function planLoadLetter(longitudes, { cps = LOAD_LETTER.cps, cpsMax = LOAD_LETTER.cpsMax, solape = LOAD_LETTER.solape, maxTotal = LOAD_LETTER.maxTotal, lineaMin = LINEA_MIN, ritmo = RITMO } = {}) {
  let largo = 0;
  let cursor = 0;
  for (const n of longitudes) {
    largo = Math.max(largo, cursor + n);
    cursor += n * (1 - solape);
  }
  const v = largo > 0 ? Math.min(cpsMax, Math.max(cps, largo / maxTotal)) : cps;
  const inicios = [];
  const cpsLineas = [];
  let t = 0;
  let fin = 0;
  for (const n of longitudes) {
    const dura = n > 0 ? Math.max(n / v, lineaMin) : 0;
    inicios.push(t);
    cpsLineas.push(n > 0 ? n / dura : v);
    fin = Math.max(fin, t + dura);
    t += dura * (1 - solape);
  }
  return { cps: v * ritmo, cpsLineas: cpsLineas.map((c) => c * ritmo), inicios: inicios.map((x) => x / ritmo), fin: fin / ritmo };
}

// Letras visibles en el instante t
export function letrasVisibles(t, inicio, n, cps) {
  if (t < inicio) return 0;
  return Math.min(n, Math.floor((t - inicio) * cps) + 1);
}

// Las líneas a la misma altura van a la vez
export function planRenglones(lineas, opciones = {}, tolerancia = 4) {
  const renglones = [];
  const deLinea = lineas.map(({ top, n }) => {
    let r = renglones.find((x) => Math.abs(x.top - top) <= tolerancia);
    if (!r) renglones.push((r = { top, n: 0 }));
    r.n = Math.max(r.n, n);
    return r;
  });
  renglones.sort((a, b) => a.top - b.top);
  const plan = planLoadLetter(renglones.map((r) => r.n), opciones);
  const de = (r) => renglones.indexOf(r);
  return {
    cps: plan.cps,
    fin: plan.fin,
    inicios: deLinea.map((r) => plan.inicios[de(r)]),
    cpsLineas: deLinea.map((r, i) => Math.min(plan.cpsLineas[de(r)], (lineas[i].n / (opciones.lineaMin ?? LINEA_MIN)) * (opciones.ritmo ?? RITMO))),
  };
}

// Header y menú
const RAPIDEZ_HEADER = 1.1;
export const LOAD_LETTER_HEADER = { cps: LOAD_LETTER.cps * RAPIDEZ_HEADER, maxTotal: LOAD_LETTER.maxTotal / RAPIDEZ_HEADER };
