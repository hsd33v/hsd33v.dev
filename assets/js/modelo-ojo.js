// Modelos de ojo: iris, sin-globo o globo (data-ojos o ?ojos=)

export const MODELOS = ["iris", "sin-globo", "globo"];

export function modeloOjos(search, delHtml) {
  const pedido = new URLSearchParams(search).get("ojos");
  return [pedido, delHtml].find((m) => MODELOS.includes(m)) ?? "iris";
}

export const archivoOjos = (modelo) => (modelo === "globo" ? "ojo-hero.glb" : "ojo-iris.glb");

// ---- Globo ----

const BORDE_HUECO = 0.9075;

export const GLOBO = {
  iris: 1.22, // tamaño del iris con color
};

const anguloNuevo = (k) => Math.asin(k * Math.sin(Math.acos(BORDE_HUECO)));

// Encaja iris, pupila y córnea en el hueco
export const piezasIris = (k = GLOBO.iris) => ({ escala: k, z: Math.cos(anguloNuevo(k)) - k * BORDE_HUECO });

// Agranda el hueco de la esclera
export function abrirHueco(x, y, z, k = GLOBO.iris) {
  const lado = Math.hypot(x, y);
  if (lado === 0) return { x, y, z };
  const radio = Math.hypot(lado, z);
  const antes = Math.acos(BORDE_HUECO);
  const ahora = anguloNuevo(k);
  const a = ahora + ((Math.atan2(lado, z) - antes) * (Math.PI - ahora)) / (Math.PI - antes);
  const s = (radio * Math.sin(a)) / lado;
  return { x: x * s, y: y * s, z: radio * Math.cos(a) };
}

// ---- Bola de iris ----

export const BOLA = {
  borde: 0.425,
  angulo: (88 * Math.PI) / 180,
  curva: 1.65,
  radio: 0.97,
};

// Del disco a la bola
export function enBola(x, y) {
  const r = Math.hypot(x, y);
  if (r === 0) return { x: 0, y: 0, z: 1 };
  const a = (r / BOLA.borde) ** BOLA.curva * BOLA.angulo;
  const k = Math.sin(a) / r;
  return { x: x * k, y: y * k, z: Math.cos(a) };
}
