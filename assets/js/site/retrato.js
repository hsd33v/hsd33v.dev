// Retrato: una imagen al azar por ciclo; con el puntero, take-1 se deshace en partículas
import { avance, crearParticulas } from "./particulas.js";
import { TOMAS, modoEn, otraToma, planCiclo } from "./senal.js";

const FOTOGRAMA = 1 / 18; // s entre dibujos de un fallo
const RECORTE = { y: 0.07, h: 0.87 }; // alto de la imagen que se ve
const TESELA = 256;
const DESHACER = 0.8; // s
const REHACER = 0.55;
const FASES = 97;
const MUESTRA = 0.3; // s que se ve take-1 antes de deshacerse
const TOQUE = 2200; // ms que dura el efecto al tocar

const figura = document.querySelector("[data-retrato]");
const canvas = figura?.querySelector("canvas");
const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function cargar(toma) {
  const img = new Image();
  img.src = new URL(`../../img/retrato/${toma.archivo}.webp`, import.meta.url).href;
  return img.decode().then(() => ({ ...toma, img }));
}

function crearNieve(rgb) {
  const c = document.createElement("canvas");
  c.width = c.height = TESELA;
  const g = c.getContext("2d");
  const datos = g.createImageData(TESELA, TESELA);
  for (let i = 0; i < datos.data.length; i += 4) {
    const v = Math.random() ** 2;
    for (let k = 0; k < 3; k++) datos.data[i + k] = v * (90 + rgb[k] * 0.5);
    datos.data[i + 3] = 255;
  }
  g.putImageData(datos, 0, 0);
  return c;
}

// El ciclo espera a que la ficha termine de encenderse
let abierta = false;
function empezado() {
  abierta ||= !document.getElementById("canal") &&
    !document.documentElement.classList.contains("ventana-cerrada") &&
    !document.querySelector(".ficha.encendiendo");
  return abierta;
}

async function arrancar() {
  // Primero take-1; las demás entran en el bucle según cargan
  const tomas = [];
  const sumar = (toma) => cargar(toma).then((lista) => tomas.push(lista), () => {});
  const [primera, ...resto] = TOMAS;
  await sumar(primera);
  const cargas = resto.map(sumar);
  if (!tomas.length) await Promise.all(cargas);
  if (!tomas.length) return;

  const g = canvas.getContext("2d");
  const estilo = getComputedStyle(document.documentElement);
  const fondo = estilo.getPropertyValue("--bg").trim();
  const nieve = crearNieve(estilo.getPropertyValue("--phosphor-rgb").trim().split(/\s+/).map(Number));
  let w = 0;
  let h = 0;
  let dpr = 1;
  let actual = tomas.find((toma) => toma.particulas) ?? tomas[0];
  let plan = planCiclo(actual);
  let t = 0;
  let dentro = false;
  let visible = true;
  let antes = 0;
  let ultimoFallo = 0;
  let dibujado = null;
  let suelta = null; // partículas de la toma actual
  let progreso = 0;
  let quieta = 0; // s con el puntero encima
  let puntero = null;
  let toque = 0;
  const vaiven = new Float32Array(FASES * 2);

  // ---- Imagen y fallo ----
  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.width = Math.round(canvas.clientWidth * dpr);
    h = canvas.height = Math.round(canvas.clientHeight * dpr);
    g.imageSmoothingQuality = "high";
    suelta = null;
    progreso = 0;
  }

  function pintarImagen() {
    const alto = h / RECORTE.h;
    const ancho = (alto * actual.img.naturalWidth) / actual.img.naturalHeight;
    g.fillStyle = fondo;
    g.fillRect(0, 0, w, h);
    g.drawImage(actual.img, (w - ancho) / 2, -RECORTE.y * alto, ancho, alto);
  }

  function pintarFallo() {
    const lado = TESELA * dpr;
    const ox = Math.random() * lado;
    const oy = Math.random() * lado;
    g.globalAlpha = 0.34;
    for (let y = -oy; y < h; y += lado) for (let x = -ox; x < w; x += lado) g.drawImage(nieve, x, y, lado, lado);
    g.globalAlpha = 1;
    // Franjas corridas del propio lienzo
    for (let i = 0; i < 12; i++) {
      const y = Math.floor(Math.random() * h);
      const alto = Math.max(1, Math.floor(Math.random() ** 2 * h * 0.12));
      g.drawImage(canvas, 0, y, w, alto, Math.round((Math.random() - 0.5) * 0.3 * w), y, w, alto);
    }
  }

  function dibujar(modo, ahora) {
    if (modo === "fallo") {
      if (dibujado === modo && ahora - ultimoFallo < FOTOGRAMA * 1000) return;
      ultimoFallo = ahora;
      pintarImagen();
      pintarFallo();
    } else if (dibujado !== modo) pintarImagen();
    dibujado = modo;
  }

  // ---- Partículas ----
  function soltar(e) {
    pintarImagen();
    const datos = g.getImageData(0, 0, w, h);
    const p = crearParticulas({ d: datos.data, w, h });
    const caja = canvas.getBoundingClientRect();
    const px = (e.clientX - caja.left) * dpr;
    const py = (e.clientY - caja.top) * dpr;
    // Salen antes las más cercanas al puntero
    const orden = p.x.map((x, i) => Math.min(1, (Math.hypot(x - px, p.y[i] - py) / Math.hypot(w, h)) * 0.8 + p.a[i] * 0.2));
    const [r, v, a] = datos.data;
    suelta = { p, orden, datos, vacio: (255 << 24) | (a << 16) | (v << 8) | r };
  }

  function dibujarParticulas(ahora) {
    const { p, orden, datos, vacio } = suelta;
    const d = datos.data;
    const d32 = new Uint32Array(d.buffer);
    const grano = Math.round(dpr);
    d32.fill(vacio);
    // Vaivén común para cada grupo de partículas
    for (let f = 0; f < FASES; f++) {
      vaiven[f * 2] = Math.sin(ahora / 900 + f) * 9 * dpr;
      vaiven[f * 2 + 1] = Math.cos(ahora / 1100 + f * 1.7) * 9 * dpr;
    }
    const { rgb } = p;
    for (let i = 0; i < p.n; i++) {
      const k = avance(progreso, orden[i]);
      const f = (i % FASES) * 2;
      // Al llegar siguen flotando
      const x = (p.x[i] + (p.dx[i] + vaiven[f]) * k + 0.5) | 0;
      const y = (p.y[i] + (p.dy[i] + vaiven[f + 1]) * k + 0.5) | 0;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      // La mayoría se apaga, para que se vean granos sueltos y no ruido
      const luz = 1 - k * (i % 9 ? 0.35 + 0.5 * p.a[i] : 0);
      const j = (y * w + x) * 4;
      const verde = rgb[i * 3 + 1] * luz;
      if (verde < d[j + 1]) continue;
      const color = (255 << 24) | ((rgb[i * 3 + 2] * luz) << 16) | (verde << 8) | (rgb[i * 3] * luz);
      const m = y * w + x;
      d32[m] = color;
      // Unas pocas, más grandes al soltarse
      if (i % 9 || k < 0.3 || x > w - 1 - grano || y > h - 1 - grano) continue;
      for (let fy = 0; fy <= grano; fy++) for (let fx = 0; fx <= grano; fx++) d32[m + fy * w + fx] = color;
    }
    g.putImageData(datos, 0, 0);
  }

  // ---- Bucle ----
  function bucle(ahora) {
    requestAnimationFrame(bucle);
    const dt = Math.min((ahora - antes) / 1000, 0.1);
    antes = ahora;
    if (!visible) return;
    if (suelta) {
      progreso = Math.min(1, Math.max(0, progreso + (dentro ? dt / DESHACER : -dt / REHACER)));
      if (dentro || progreso > 0) return dibujarParticulas(ahora);
      suelta = null;
      dibujado = null;
    }
    if (dentro && actual.particulas && (quieta += dt) >= MUESTRA) return soltar(puntero);
    if (dentro || !empezado()) return dibujar("limpia", ahora);
    t += dt;
    if (!modoEn(plan, t)) {
      actual = otraToma(actual, tomas);
      plan = planCiclo(actual);
      t = 0;
      dibujado = null;
    }
    dibujar(modoEn(plan, t), ahora);
  }

  function entrar(e) {
    clearTimeout(toque);
    dentro = true;
    puntero = e;
    if (suelta) return;
    quieta = 0;
    dibujado = null;
    actual = tomas.find((toma) => toma.particulas) ?? actual;
    // Al salir, sigue desde esta imagen
    plan = planCiclo(actual);
    t = plan[0].fin;
  }
  const salir = () => { dentro = false; };
  const mover = (e) => { puntero = e; };

  medir();
  window.addEventListener("resize", () => {
    medir();
    pintarImagen();
  });
  if (reducido) return pintarImagen();
  figura.addEventListener("pointerenter", entrar);
  figura.addEventListener("pointerleave", (e) => (e.pointerType === "touch" ? (toque = setTimeout(salir, TOQUE)) : salir()));
  figura.addEventListener("pointermove", mover);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(figura);
  requestAnimationFrame(bucle);
}

if (canvas) arrancar();
