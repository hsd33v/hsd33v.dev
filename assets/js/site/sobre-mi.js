// Sobre mí: globo, tiempo y hora
import { OVIEDO, giroGlobo, proyectarGlobo, textoTiempo, urlTiempo } from "./oviedo.js";
import { TIERRA } from "./tierra.js";

const rgb = getComputedStyle(document.documentElement).getPropertyValue("--phosphor-rgb").trim().split(/\s+/).map(Number);

// ---- Globo y tiempo ----
const globo = document.querySelector("[data-globo] canvas");
const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let globoVisible = true;
function dibujarGlobo(t) {
  if (!globo || !globo.clientWidth) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const lado = globo.clientWidth;
  if (globo.width !== Math.round(lado * dpr)) globo.width = globo.height = Math.round(lado * dpr);
  const g = globo.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, lado, lado);
  const c = lado / 2;
  const radio = lado * 0.47;
  const [cr, cg, cb] = rgb.length === 3 ? rgb : [51, 255, 102];
  const giro = giroGlobo(t);
  g.strokeStyle = `rgba(${cr},${cg},${cb},0.18)`;
  g.lineWidth = 1;
  g.beginPath();
  g.arc(c, c, radio, 0, Math.PI * 2);
  g.stroke();
  const tam = Math.max(0.8, lado / 190);
  for (let i = 0; i < TIERRA.length; i += 2) {
    const p = proyectarGlobo({ lat: TIERRA[i], lon: TIERRA[i + 1] }, giro);
    g.fillStyle = p.z > 0 ? `rgba(${cr},${cg},${cb},${0.3 + 0.65 * p.z})` : `rgba(${cr},${cg},${cb},0.07)`;
    g.fillRect(c + p.x * radio - tam / 2, c - p.y * radio - tam / 2, tam, tam);
  }
  const o = proyectarGlobo(OVIEDO, giro);
  const ox = c + o.x * radio;
  const oy = c - o.y * radio;
  const delante = o.z > 0;
  g.fillStyle = delante ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.35)";
  g.beginPath();
  g.arc(ox, oy, tam * 1.6, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = delante ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.25)";
  g.strokeRect(ox - tam * 4, oy - tam * 4, tam * 8, tam * 8);
}
if (globo) {
  const t0 = performance.now();
  new IntersectionObserver(([e]) => { globoVisible = e.isIntersecting; }).observe(globo);
  const bucle = (now) => {
    if (globoVisible) dibujarGlobo((now - t0) / 1000);
    if (!reducido) requestAnimationFrame(bucle);
  };
  requestAnimationFrame(bucle);
  window.addEventListener("resize", () => dibujarGlobo((performance.now() - t0) / 1000));
}

const tiempo = document.getElementById("tiempo");
if (tiempo) {
  let dato = null;
  const idioma = () => window.__idioma?.() ?? "es";
  const texto = () => (dato ? textoTiempo(dato.temperature_2m, dato.weather_code, idioma()) : "--");
  const poner = () => {
    if (!window.__loadLetter?.empezado || !window.__loadLetterText) tiempo.textContent = texto();
    else window.__loadLetterText(tiempo, texto());
  };
  const pedir = () =>
    fetch(urlTiempo())
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(({ current }) => {
        dato = current;
        poner();
      })
      .catch(() => {});
  document.addEventListener("idioma", () => {
    if (dato) tiempo.textContent = texto();
  });
  pedir();
  setInterval(pedir, 15 * 60 * 1000);
}

// ---- Hora ----
const hora = document.getElementById("hora");
if (hora) {
  const fmt = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
  const poner = () => { hora.textContent = fmt.format(new Date()); };
  poner();
  setInterval(poner, 15000);
}
