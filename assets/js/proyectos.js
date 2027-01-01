// Ojos de Proyectos: posición, mirada y tiempos

export const PROY = {
  finalTan: 0.55,
  // "invisible" o "bn"
  apagadas: "invisible",
  graciaPopup: 1.5, // s con el cursor fuera
  // Espera del clic (s)
  deFrenteTras: 4,
  glitchTras: 2,
  glitchDura: 3,
  glitchCada: 5,
  restoFundido: 0.67,
};

// El clic se olvida al recargar
export function clicRecordado(tipo, guardado) {
  return tipo !== "reload" && guardado === "1";
}

export function esperando({ t, cargaFin, clic }) {
  if (clic || cargaFin === null) return false;
  return t - cargaFin >= PROY.deFrenteTras;
}

const desdeGlitchEspera = ({ t, cargaFin }) => t - cargaFin - PROY.deFrenteTras - PROY.glitchTras;

export function conGlitch(retina) {
  return !retina.proyecto;
}

// Deja el cursor y mira de frente
export function miraDeFrente(retina, estado) {
  return Boolean(retina.proyecto) && esperando(estado);
}

export function glitchDeEspera(retina, estado) {
  if (!miraDeFrente(retina, estado)) return false;
  const desde = desdeGlitchEspera(estado);
  if (desde < 0) return false;
  return desde % PROY.glitchCada < PROY.glitchDura;
}

export function glitchNormal(retina) {
  return conGlitch(retina);
}

// Se transparenta en la espera
export function fundidoApagada(retina, estado) {
  if (retina.color !== false || !esperando(estado)) return 1;
  const p = Math.min(1, (estado.t - estado.cargaFin - PROY.deFrenteTras) / PROY.glitchTras);
  const suave = p * p * (3 - 2 * p);
  return 1 - (1 - PROY.restoFundido) * suave;
}

export function centralNerviosa(retina, estado) {
  return Boolean(retina.central) && esperando(estado) && desdeGlitchEspera(estado) >= 0;
}

const azar = (k) => {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return 2 * (x - Math.floor(x)) - 1;
};

// Temblor del ojo central
export function nervios(t) {
  const PASO = 0.22;
  const SALTO = 0.06;
  const k = Math.floor(t / PASO);
  const p = Math.min(1, (t - k * PASO) / SALTO);
  const mezcla = (a, b) => a + (b - a) * p;
  const DEG = Math.PI / 180;
  return {
    yaw: mezcla(azar(k - 1), azar(k)) * 7 * DEG,
    pitch: mezcla(azar(1000 + k - 1), azar(1000 + k)) * 5 * DEG,
  };
}

export function modoApagadas(search) {
  const pedido = new URLSearchParams(search).get("apagadas");
  return pedido === "bn" || pedido === "invisible" ? pedido : PROY.apagadas;
}

export const CAMERA_Z = 3;
export const FLOOR_Y = -3;
const FLOOR_MARGIN = 0.15;

// Aleja sin cambiar el tamaño real
function alejar({ sx, sy, d, size, ...rest }, dNew) {
  const k = d / dNew;
  return { sx: sx * k, sy: sy * k, d: dNew, size: size * k, ...rest };
}

// Posición en pantalla (sx, sy), distancia (d) y tamaño (size)
const CENTRAL_D = 4.6;
export const RETINAS = [
  { sx: 0.04, sy: -0.12, syVertical: 0.02, d: CENTRAL_D, size: 0.33, color: true, central: true },
  { sx: -0.46, sy: 0.36, d: 6.5, size: 0.2, color: true, proyecto: "crushers" }, // Crushers
  { sx: 0.5, sy: 0.3, d: 6.0, size: 0.23, color: true, proyecto: "vitalead" }, // Vitalead
  { sx: -0.06, sy: 0.66, d: 9.0, size: 0.13, color: false, visible: 0.2, escritorio: true },
  { sx: 0.88, sy: 0.62, d: 8.0, size: 0.17, color: false, visible: 0.33, escritorio: true },
  { sx: -0.92, sy: 0.22, d: 10.0, size: 0.11, color: false, visible: 0.33, escritorio: true },
  alejar({ sx: -0.74, sy: -0.56, d: 2.2, size: 0.61, color: false, visible: 0.55, escritorio: true }, (2.2 + CENTRAL_D) / 2),
  alejar({ sx: 0.76, sy: -0.66, d: 2.6, size: 0.5, color: false, visible: 0.55, escritorio: true }, (2.6 + CENTRAL_D) / 2),
];

export function retinasActivas(ligero) {
  return ligero ? RETINAS.filter((r) => !r.escritorio) : RETINAS;
}

export function urlProyecto(proyecto) {
  return proyecto ? `${proyecto}.html` : null;
}

// Ventana abierta según el cursor
export function popupProyecto(estado, { hover, sobrePanel, t }) {
  if (hover) return { abierto: hover, fueraDesde: null };
  if (!estado.abierto || sobrePanel) return { abierto: estado.abierto, fueraDesde: null };
  const fueraDesde = estado.fueraDesde ?? t;
  if (t - fueraDesde >= PROY.graciaPopup) return { abierto: null, fueraDesde: null };
  return { abierto: estado.abierto, fueraDesde };
}

// De pantalla a escena
// Móvil en vertical: Vitalead y Crushers arriba y la central debajo, todo lo cerca que caben
const MOVIL = { sx: 0.5, lateral: 0.41, central: 0.56, hueco: 0.09, d: 3 };

// libre: espacio entre el título y el menú, de 1 (arriba) a -1 (abajo)
export function trioMovil(aspect, libre) {
  const alto = (libre.arriba - libre.abajo) / aspect; // en medios anchos de pantalla
  const lateral = { sx: MOVIL.sx, size: MOVIL.lateral };
  let size = MOVIL.central;
  let bajada = 0;
  for (; size > 0.3; size -= 0.01) {
    bajada = Math.sqrt((lateral.size + size + MOVIL.hueco) ** 2 - lateral.sx ** 2);
    if (lateral.size + bajada + size <= alto - 2 * MOVIL.hueco) break;
  }
  const sobra = alto - (lateral.size + bajada + size);
  const arriba = libre.arriba - (sobra / 2 + lateral.size) * aspect;
  return { lateral: { ...lateral, sy: arriba }, central: { sx: 0, size, sy: arriba - bajada * aspect } };
}

export function enMovil(retina, aspect, libre) {
  if (aspect >= 1 || retina.escritorio) return retina;
  const { central, lateral } = trioMovil(aspect, libre);
  const sitio = retina.central ? central : { ...lateral, sx: Math.sign(retina.sx) * lateral.sx };
  return { ...retina, ...sitio, syVertical: undefined, d: MOVIL.d };
}

export function retinaPlacement({ sx, sy, syVertical, d, size }, aspect) {
  const { finalTan } = PROY;
  if (aspect < 1 && syVertical !== undefined) sy = syVertical;
  const tanV = aspect >= 1 ? finalTan : finalTan / aspect;
  const tanH = aspect >= 1 ? finalTan * aspect : finalTan;
  const scale = size * finalTan * d;
  const y = Math.max(sy * tanV * d, FLOOR_Y + scale + FLOOR_MARGIN); // nunca bajo el suelo
  return { x: sx * tanH * d, y, z: CAMERA_Z - d, scale };
}

export function retinaSeeds(base) {
  return RETINAS.map((_, i) => (Math.imul((base >>> 0) + i * 7919, 2654435761) >>> 0) % 2 ** 31);
}

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a) => {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

// Giro para mirar a target
export function lookAngles(eye, cam, target) {
  const z = norm(sub(cam, eye));
  const x = norm(cross({ x: 0, y: 1, z: 0 }, z));
  const y = cross(z, x);
  const v = norm(sub(target, eye));
  const lx = dot(v, x);
  const ly = dot(v, y);
  const lz = dot(v, z);
  return { yaw: Math.atan2(lx, lz), pitch: Math.atan2(ly, Math.hypot(lx, lz)) };
}
