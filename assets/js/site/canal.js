// Cambio de canal al cargar
import { canalState, resolucionCanal } from "./canal-tiempo.js";
import { teclaSalta } from "./teclas.js";

const layer = document.getElementById("canal");
const state = (window.__canal = { t: 0, done: false });
const espera = layer?.hasAttribute("data-esperar");
let start = null;
let listo = espera ? Infinity : 0;
window.__canalListo = () => {
  if (listo !== Infinity) return;
  listo = start === null ? 0 : (performance.now() - start) / 1000;
};

if (layer) run(layer);

function run(layer) {
  const finish = () => {
    if (state.done) return;
    state.done = true;
    layer.remove();
  };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
  window.addEventListener("pointerdown", finish, { once: true });
  window.addEventListener("keydown", (e) => { if (teclaSalta(e)) finish(); });

  const canvas = layer.querySelector("canvas");
  const g = canvas.getContext("2d");
  const { w: W, h: H } = resolucionCanal(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  canvas.width = W;
  canvas.height = H;
  const rgb = getComputedStyle(document.documentElement).getPropertyValue("--phosphor-rgb").trim().split(/\s+/).map(Number);
  const tint = rgb.length === 3 && rgb.every(Number.isFinite) ? rgb : [255, 255, 255];
  // Gris con un toque del color del tema
  const color = new Uint32Array(256);
  for (let v = 0; v < 256; v++) {
    const r = Math.round(v * 0.82 + (tint[0] * v) / 255 * 0.18);
    const gr = Math.round(v * 0.82 + (tint[1] * v) / 255 * 0.18);
    const b = Math.round(v * 0.82 + (tint[2] * v) / 255 * 0.18);
    color[v] = (255 << 24) | (b << 16) | (gr << 8) | r; // RGBA little-endian
  }
  let seed = ((Math.random() * 2 ** 32) >>> 0) || 1;
  const rand = () => { // xorshift
    seed ^= seed << 13; seed >>>= 0;
    seed ^= seed >>> 17;
    seed ^= seed << 5; seed >>>= 0;
    return seed / 4294967296;
  };

  // La nieve se sortea una vez y se desplaza
  const TESELA = 512;
  const tesela = document.createElement("canvas");
  tesela.width = tesela.height = TESELA;
  const tg = tesela.getContext("2d");
  const timg = tg.createImageData(TESELA, TESELA);
  const t32 = new Uint32Array(timg.data.buffer);
  for (let i = 0; i < t32.length; i++) {
    const r = rand();
    t32[i] = color[(r * r * 255) | 0];
  }
  tg.putImageData(timg, 0, 0);
  const nieve = g.createPattern(tesela, "repeat");
  // Líneas de barrido
  const barrido = document.createElement("canvas");
  barrido.width = 1;
  barrido.height = 3;
  const bg = barrido.getContext("2d");
  bg.fillStyle = "rgba(0,0,0,0.35)";
  bg.fillRect(0, 2, 1, 1);
  const lineas = g.createPattern(barrido, "repeat");

  let lastNoise = -1;

  // De la tesela: copiar el lienzo sobre sí mismo frena a Safari
  function filaRota(y) {
    const desde = (rand() * 64) | 0;
    const ancho = TESELA - 64;
    for (let x = 0; x < W; x += ancho) g.drawImage(tesela, desde, y % (TESELA - 2), ancho, 2, x, y, ancho, 2);
  }

  function draw(s, t) {
    const frame = Math.floor(t * 30);
    if (frame !== lastNoise) {
      lastNoise = frame;
      g.save();
      g.translate(-((rand() * TESELA) | 0), -((rand() * TESELA) | 0));
      g.fillStyle = nieve;
      g.fillRect(0, 0, W + TESELA, H + TESELA);
      g.restore();
      // Filas rotas y rayas negras
      for (let y = 0; y < H; y += 2) {
        const r = rand();
        if (r < 0.02) filaRota(y);
        else if (r < 0.035) {
          g.fillStyle = "rgba(0,0,0,0.88)";
          g.fillRect(0, y, W, 2);
        }
      }
      // Barra que rueda
      const bar = Math.floor(s.roll * H);
      const band = H * 0.12;
      for (const y0 of [bar, bar - H]) {
        const grad = g.createLinearGradient(0, y0, 0, y0 + band);
        grad.addColorStop(0, "rgba(0,0,0,0.75)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grad;
        g.fillRect(0, y0, W, band);
      }
      g.fillStyle = lineas;
      g.fillRect(0, 0, W, H);
    }
    canvas.style.transform = `scaleY(${s.squeeze})`;
    canvas.style.filter = s.flash > 0 ? `brightness(${1 + 2.2 * s.flash})` : "";
    layer.style.opacity = String(s.opacity);
  }

  function tick() {
    if (state.done) return;
    const now = performance.now();
    if (start === null) start = now;
    const t = (now - start) / 1000;
    const s = canalState(t, { listo });
    state.t = t;
    draw(s, t);
    if (s.done) finish();
    else requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
