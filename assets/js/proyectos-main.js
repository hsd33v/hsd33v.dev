// Arranque de Proyectos
import * as THREE from "three";
import { createStage } from "./scene/stage.js";
import { createSuelo } from "./scene/suelo.js";
import { loadRetinas } from "./scene/retinas.js";
import { createEyeController, LIMITS } from "./eye-motion.js";
import { glitchActive, newGlitchSeed, noiseClock } from "./glitch.js";
import { THEMES, pickTheme } from "./theme.js";
import {
  PROY, CAMERA_Z, enMovil, retinasActivas, retinaPlacement, retinaSeeds, lookAngles, modoApagadas, popupProyecto, urlProyecto,
  miraDeFrente, glitchDeEspera, clicRecordado, glitchNormal, fundidoApagada, centralNerviosa, nervios,
} from "./proyectos.js";
import { modoLigero, esMovil } from "./ligero.js";
import { modeloOjos, archivoOjos } from "./modelo-ojo.js";
import { conHalo } from "./navegador.js";
import { encender, apagar } from "./site/televisor.js";

const themeName = pickTheme(location.search, document.documentElement.dataset.tema);
document.documentElement.dataset.tema = themeName;
const theme = { ...THEMES[themeName], bg: 0x000000, fog: 0x000000 };
window.__eyeBooted = true;
if (window.__bootErrorShown) document.getElementById("error").hidden = true;

const now = () => performance.now() / 1000;
const canvas = document.querySelector("#escena canvas");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ligero = modoLigero(location.search, esMovil());
const proy = (window.__proy = { ready: false, frames: 0, retinas: [], popup: null, ligero });
const RETINAS = retinasActivas(ligero);
const halo = conHalo(location.search, navigator.userAgent);
const modelo = modeloOjos(location.search, document.documentElement.dataset.ojos);

let stage;
try {
  stage = createStage(canvas, theme, { finalTan: PROY.finalTan, ligero, halo });
} catch (err) {
  window.showEyeError("Tu navegador no puede mostrar 3D (WebGL no está disponible).");
  throw err;
}
new ResizeObserver(() => stage.resize()).observe(canvas);
window.addEventListener("resize", () => stage.resize());
stage.resize();
stage.setView(1);

const world = new THREE.Group();
stage.scene.add(world);
const suelo = createSuelo({ color: theme.accent, halo });
suelo.renderOrder = -1; // se ve a través de los ojos
world.add(suelo);
// Oculta hasta compilar los shaders
const capaRetinas = new THREE.Group();
world.add(capaRetinas);

const camPos = new THREE.Vector3(0, 0, CAMERA_Z);
// Hueco entre el título y el menú
function espacioLibre() {
  const escena = canvas.getBoundingClientRect();
  const ndc = (y) => 1 - (2 * y) / escena.height;
  const titulo = document.getElementById("titulo").getBoundingClientRect().bottom - escena.top;
  const menu = document.querySelector("nav.pill").offsetTop;
  return { arriba: ndc(titulo), abajo: ndc(Math.min(menu, escena.height)) };
}
const placements = () => {
  const { aspect } = stage.camera;
  const libre = ligero && aspect < 1 ? espacioLibre() : null;
  return RETINAS.map((r) => ({ ...retinaPlacement(libre ? enMovil(r, aspect, libre) : r, aspect), color: r.color, visible: r.visible }));
};
const seeds = retinaSeeds(newGlitchSeed());
const start = now();
const controllers = RETINAS.map(() => createEyeController({ reducedMotion, start }));
let retinas = null;
let avisado = false;
let cargaFin = null; // fin de la carga (s)
// Clic recordado en la sesión
const CLAVE_CLIC = "hsd33v:clic-proyecto";
const almacen = {
  leer: () => { try { return sessionStorage.getItem(CLAVE_CLIC); } catch { return null; } },
  poner: (v) => { try { v ? sessionStorage.setItem(CLAVE_CLIC, "1") : sessionStorage.removeItem(CLAVE_CLIC); } catch {} },
};
const tipoNavegacion = performance.getEntriesByType("navigation")[0]?.type;
if (tipoNavegacion === "reload") almacen.poner(false);
let clicEnProyecto = clicRecordado(tipoNavegacion, almacen.leer());

// ---- Cursor ----
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const center = new THREE.Vector3();
const edge = new THREE.Vector3();
const right = new THREE.Vector3();
let ojoBajoCursor = null;
function puntoDelRayo(x, y, eye) {
  raycaster.setFromCamera(ndc.set(x, y), stage.camera);
  const { origin, direction } = raycaster.ray;
  const dist = (0.55 * (CAMERA_Z - eye.z)) / Math.max(1e-3, -direction.z);
  return origin.clone().addScaledVector(direction, dist);
}

function aimAt(clientX, clientY, t) {
  if (!retinas) return;
  let masCerca = Infinity;
  ojoBajoCursor = null;
  const box = canvas.getBoundingClientRect();
  const nx = ((clientX - box.left) / box.width) * 2 - 1;
  const ny = -(((clientY - box.top) / box.height) * 2 - 1);
  right.setFromMatrixColumn(stage.camera.matrixWorld, 0);
  retinas.forEach((r, i) => {
    const eye = r.root.position;
    if (!miraDeFrente(RETINAS[i], { t, cargaFin, clic: clicEnProyecto })) {
      const { yaw, pitch } = lookAngles(eye, camPos, puntoDelRayo(nx, ny, eye));
      controllers[i].pointerMove(yaw / LIMITS.yaw, pitch / LIMITS.pitch, t);
    }
    ndc.set(nx, ny);
    center.copy(eye).project(stage.camera);
    edge.copy(eye).addScaledVector(right, r.radius).project(stage.camera);
    const rad = Math.abs(edge.x - center.x);
    const encima = Math.hypot(ndc.x - center.x, (ndc.y - center.y) / stage.camera.aspect) < rad;
    controllers[i].hover(encima);
    if (encima && center.z < masCerca) {
      masCerca = center.z;
      ojoBajoCursor = RETINAS[i].proyecto ?? null;
    }
  });
}
window.addEventListener("pointermove", (e) => aimAt(e.clientX, e.clientY, now()));
window.addEventListener("pointerdown", (e) => aimAt(e.clientX, e.clientY, now()));
document.documentElement.addEventListener("pointerleave", (e) => {
  if (e.pointerType === "mouse") {
    controllers.forEach((c, i) => !deFrente.has(i) && c.pointerLeave(now()));
    ojoBajoCursor = null;
  }
});
window.addEventListener("blur", () => controllers.forEach((c, i) => !deFrente.has(i) && c.pointerLeave(now())));

// ---- Ventanas ----
const ventanas = Object.fromEntries(
  [...document.querySelectorAll("[data-popup-proyecto]")].map((el) => [el.dataset.popupProyecto, el]),
);
let popup = { abierto: null, fueraDesde: null };
let sobrePanel = false;
for (const el of Object.values(ventanas)) {
  el.addEventListener("pointerenter", () => { sobrePanel = true; });
  el.addEventListener("pointerleave", () => { sobrePanel = false; });
  el.addEventListener("focusin", () => { sobrePanel = true; });
  el.addEventListener("focusout", () => { sobrePanel = false; });
}

// ---- Teclado ----
const enlacesOjos = [...document.querySelectorAll("a[data-ojo]")];
let ojoConFoco = null;
for (const a of enlacesOjos) {
  a.addEventListener("focus", () => {
    if (!a.matches(":focus-visible")) return;
    const box = a.getBoundingClientRect();
    aimAt(box.left + box.width / 2, box.top + box.height / 2, now());
    ojoBajoCursor = null;
    ojoConFoco = a.dataset.ojo;
  });
  a.addEventListener("blur", () => {
    ojoConFoco = null;
    controllers.forEach((c, i) => (deFrente.has(i) ? c.hover(false) : c.pointerLeave(now())));
  });
}
function colocarEnlaces() {
  stage.camera.updateMatrixWorld();
  right.setFromMatrixColumn(stage.camera.matrixWorld, 0);
  for (const a of enlacesOjos) {
    const r = retinas[RETINAS.findIndex((x) => x.proyecto === a.dataset.ojo)];
    center.copy(r.root.position).project(stage.camera);
    edge.copy(r.root.position).addScaledVector(right, r.radius).project(stage.camera);
    a.style.left = `${(center.x + 1) * 50}%`;
    a.style.top = `${(1 - center.y) * 50}%`;
    a.style.width = `${Math.abs(edge.x - center.x) * 100}%`;
    a.hidden = false;
  }
}
function mostrarPopup() {
  for (const [id, el] of Object.entries(ventanas)) {
    if (id === popup.abierto) encender(el);
    else apagar(el);
  }
  proy.popup = popup.abierto;
}
function actualizarPopup(t) {
  canvas.style.cursor = ojoBajoCursor ? "pointer" : "";
  const antes = popup.abierto;
  popup = popupProyecto(popup, { hover: ojoBajoCursor ?? ojoConFoco, sobrePanel, t });
  if (popup.abierto === antes) return;
  mostrarPopup();
}
// Vuelve al estado inicial
function clicProyecto() {
  clicEnProyecto = true;
  almacen.poner(true);
  deFrente.clear();
}
canvas.addEventListener("click", (e) => {
  aimAt(e.clientX, e.clientY, now());
  const url = urlProyecto(ojoBajoCursor);
  if (!url) return;
  clicProyecto();
  window.location.href = url;
});
for (const a of document.querySelectorAll('a[href="vitalead.html"], a[href="crushers.html"]')) {
  a.addEventListener("click", clicProyecto);
}

// ---- Espera del clic ----
const deFrente = new Set();
function mirarDeFrente(t) {
  retinas.forEach((r, i) => {
    if (deFrente.has(i) || !miraDeFrente(RETINAS[i], { t, cargaFin, clic: clicEnProyecto })) return;
    deFrente.add(i);
    controllers[i].pointerMove(0, 0, t);
  });
}
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && popup.abierto) {
    // Devuelve el foco al ojo
    if (ventanas[popup.abierto].contains(document.activeElement)) {
      enlacesOjos.find((a) => a.dataset.ojo === popup.abierto)?.focus();
    }
    ojoConFoco = null;
    popup = { abierto: null, fueraDesde: null };
    mostrarPopup();
  }
});
// Cierra al pulsar fuera
window.addEventListener("pointerdown", (e) => {
  if (!popup.abierto || ojoBajoCursor || ventanas[popup.abierto]?.contains(e.target)) return;
  popup = { abierto: null, fueraDesde: null };
  mostrarPopup();
});

let visible = true;
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(document.getElementById("escena"));

let lastAspect = stage.camera.aspect;
function place() {
  if (!retinas) return;
  placements().forEach((p, i) => {
    retinas[i].root.position.set(p.x, p.y, p.z);
    retinas[i].root.lookAt(camPos);
  });
  colocarEnlaces();
}

// Para depurar
proy.centros = () =>
  (retinas ?? []).map((r, i) => {
    const c = r.root.position.clone().project(stage.camera);
    const box = canvas.getBoundingClientRect();
    return { x: box.left + ((c.x + 1) / 2) * box.width, y: box.top + ((1 - c.y) / 2) * box.height, proyecto: RETINAS[i].proyecto ?? null };
  });

loadRetinas(stage, capaRetinas, theme, placements(), camPos, {
  apagadas: modoApagadas(location.search),
  ligero,
  modelo,
  halo,
})
  .then(async (loaded) => {
    await prepararSinBloquear(loaded);
    retinas = loaded;
    colocarEnlaces();
    proy.ready = true;
  })
  .catch((err) => {
    console.warn("No se pudo cargar el ojo", err);
    window.__canalListo?.();
    window.showEyeError(
      `No se pudo cargar <code>assets/models/${archivoOjos(modelo)}</code>. Abre la web con <code>npx serve .</code> ` +
        "desde la carpeta <code>hsd33v</code>.",
    );
  });

// Sube texturas y compila por partes
async function prepararSinBloquear(lista) {
  const pausa = () => new Promise((r) => setTimeout(r, 0));
  const texturas = new Set();
  stage.scene.traverse((o) => {
    for (const m of [o.material ?? []].flat()) for (const v of Object.values(m)) if (v?.isTexture) texturas.add(v);
  });
  for (const tex of texturas) {
    stage.renderer.initTexture(tex);
    await pausa();
  }
  const mallas = [];
  for (const r of lista) r.root.traverse((o) => o.isMesh && mallas.push(o));
  for (const m of mallas) {
    await stage.compilar(m);
    await pausa();
  }
  await stage.compilar();
  await stage.enlazar();
}

let lastT = now();
let frame = 0;
stage.renderer.setAnimationLoop(() => {
  const t = now();
  frame++;
  if (!visible && frame % 6 !== 0) return;
  // Bajo el ruido no se ve: todo el tiempo para cargar los ojos
  if (!retinas && !(window.__canal?.done ?? true)) return;
  // 30 fps en el móvil
  if (ligero && frame % 2 !== 0) return;
  const dt = Math.min(Math.max(t - lastT, 0), 0.25);
  lastT = t;

  actualizarPopup(t);
  if (stage.camera.aspect !== lastAspect) {
    lastAspect = stage.camera.aspect;
    place();
  }

  if (cargaFin === null && retinas && (window.__canal?.done ?? true)) {
    cargaFin = t;
    proy.cargaFin = t;
  }
  if (retinas) {
    mirarDeFrente(t);
    proy.retinas = retinas.map((r, i) => {
      const espera = { t, cargaFin, clic: clicEnProyecto };
      const pose = { ...controllers[i].update(t, dt) };
      const nerviosa = !reducedMotion && centralNerviosa(RETINAS[i], espera);
      if (nerviosa) {
        const n = nervios(t);
        pose.yaw += n.yaw;
        pose.pitch += n.pitch;
      }
      r.setPose(pose);
      const fundido = fundidoApagada(RETINAS[i], espera);
      if (fundido !== r.fundido) {
        r.setFundido(fundido);
        r.fundido = fundido;
      }
      const glitch = !reducedMotion &&
        (glitchNormal(RETINAS[i]) ? glitchActive(t - start, seeds[i]) : glitchDeEspera(RETINAS[i], espera));
      r.setNoise(glitch, noiseClock(t));
      const frente = miraDeFrente(RETINAS[i], espera);
      return { glitch, yaw: pose.yaw, pitch: pose.pitch, color: RETINAS[i].color, proyecto: RETINAS[i].proyecto ?? null, frente, fundido, nerviosa };
    });
  }

  capaRetinas.visible = retinas !== null;
  stage.render();
  capaRetinas.visible = true; // las luces cuentan al compilar
  proy.frames++;
  if (retinas && !avisado) {
    avisado = true;
    window.__canalListo?.();
  }
});
