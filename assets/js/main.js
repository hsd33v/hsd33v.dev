// Arranque del inicio
import * as THREE from "three";
import { createStage, CAMERA_DIR } from "./scene/stage.js";
import { createGridCube } from "./scene/cube.js";
import { loadEye, EYE_SCALE } from "./scene/eye.js";
import { INTRO, introState, resplandor } from "./intro.js";
import { createEyeController, SEGUIMIENTO } from "./eye-motion.js";
import { glitchActive, newGlitchSeed, noiseClock } from "./glitch.js";
import { THEMES, pickTheme } from "./theme.js";
import { modoLigero, esMovil } from "./ligero.js";
import { conHalo } from "./navegador.js";
import { teclaSalta } from "./site/teclas.js";

const themeName = pickTheme(location.search, document.documentElement.dataset.tema);
document.documentElement.dataset.tema = themeName;
const theme = THEMES[themeName];
const niebla = document.documentElement.dataset.niebla !== "no";
const resplandorFijo = document.documentElement.dataset.resplandor === "fijo";
const ligero = modoLigero(location.search, esMovil());
const halo = conHalo(location.search, navigator.userAgent);
// En Safari el dibujo llega más tarde a la pantalla
const seguimiento = halo ? SEGUIMIENTO : 900;

window.__eyeBooted = true;
if (window.__bootErrorShown) document.getElementById("error").hidden = true;
// Estado para depurar
const hero = (window.__hero = {
  ready: false, introStart: null, introT: 0, introDone: false,
  eye: { yaw: 0, pitch: 0 }, frames: 0, eyeRect: null, samples: 0,
});

const now = () => performance.now() / 1000;
const canvas = document.querySelector("#hero canvas");
const nav = document.querySelector("nav.pill");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function showMenu() {
  nav.style.opacity = "1";
  nav.classList.add("is-visible");
}

let stage;
try {
  stage = createStage(canvas, theme, { niebla, resplandorFijo, ligero, halo });
} catch (err) {
  window.showEyeError("Tu navegador no puede mostrar 3D (WebGL no está disponible).");
  window.__canalListo?.();
  showMenu();
  throw err;
}
hero.samples = stage.samples;
hero.niebla = niebla;
hero.resplandorFijo = resplandorFijo;
hero.ligero = ligero;
new ResizeObserver(() => stage.resize()).observe(canvas);
window.addEventListener("resize", () => stage.resize());
stage.resize();

const cube = createGridCube({ color: theme.accent, halo });
stage.scene.add(cube.group);
hero.eyeScale = EYE_SCALE;
hero.theme = themeName;
const glitchSeed = newGlitchSeed();
hero.glitchSeed = glitchSeed;
cube.group.position.copy(CAMERA_DIR).multiplyScalar(INTRO.startZ);

const controller = createEyeController({ reducedMotion, start: now(), seguimiento });
let eye = null;
let introStart = null;
let skipped = false;
let skipRequested = false;
let skippedAt = null;
let eyeFailed = false;
let firstFrame = null;
let eyeFrames = 0;
const ENSAYO = [INTRO.adelanto, INTRO.adelanto, 3.5, 4.8, INTRO.duration, INTRO.adelanto, INTRO.adelanto];
// Espera máxima al ojo (s)
const EYE_WAIT = 4;

function skip() {
  if (introStart === null) {
    skipRequested = true;
    return;
  }
  skipped = true;
  skippedAt = now();
  hero.introT = INTRO.duration;
  hero.introDone = true;
}

// ---- Puntero y teclado ----
const pointerNdc = (e) => {
  const box = canvas.getBoundingClientRect();
  return [((e.clientX - box.left) / box.width) * 2 - 1, -(((e.clientY - box.top) / box.height) * 2 - 1)];
};
window.addEventListener("pointermove", (e) => {
  const [nx, ny] = pointerNdc(e);
  controller.pointerMove(nx, ny, now());
  const r = hero.eyeRect;
  if (r) {
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    controller.hover(Math.hypot(e.clientX - cx, e.clientY - cy) < r.width / 2);
  }
});
window.addEventListener("pointerdown", (e) => {
  if (!hero.introDone) skip();
  const [nx, ny] = pointerNdc(e);
  controller.pointerMove(nx, ny, now());
});
window.addEventListener("keydown", (e) => { if (!hero.introDone && teclaSalta(e)) skip(); });
document.documentElement.addEventListener("pointerleave", (e) => {
  if (e.pointerType === "mouse") controller.pointerLeave(now());
});
window.addEventListener("blur", () => controller.pointerLeave(now()));

let heroVisible = true;
new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; }).observe(document.getElementById("hero"));

// ---- Carga del ojo ----
loadEye(stage, cube.group, theme, { ligero })
  .then((loaded) => {
    eye = loaded;
    hero.ready = true;
  })
  .catch((err) => {
    console.warn("No se pudo cargar el ojo", err);
    eyeFailed = true;
    showMenu();
    window.showEyeError(
      "No se pudo cargar <code>assets/models/ojo-hero.glb</code>. Comprueba que existe y que la página " +
        "se abre con <code>npx serve .</code> desde la carpeta <code>hsd33v</code>.",
    );
  });

// ---- Bucle ----
const tmp = new THREE.Vector3();
const camRight = new THREE.Vector3();

function updateEyeRect() {
  const box = canvas.getBoundingClientRect();
  eye.root.getWorldPosition(tmp);
  const center = tmp.clone().project(stage.camera);
  camRight.setFromMatrixColumn(stage.camera.matrixWorld, 0);
  const edge = tmp.addScaledVector(camRight, EYE_SCALE).project(stage.camera);
  const cx = box.left + ((center.x + 1) / 2) * box.width;
  const cy = box.top + ((1 - center.y) / 2) * box.height;
  const r = Math.abs(edge.x - center.x) / 2 * box.width;
  hero.eyeRect = { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r };
}

let lastT = now();
let lastDissolve = -1;
let frame = 0;

stage.renderer.setAnimationLoop(() => {
  const t = now();
  frame++;
  if (!heroVisible && frame % 6 !== 0) return; // fuera de pantalla
  // 30 fps en el móvil
  if (ligero && frame % 2 !== 0) return;
  const dt = Math.min(Math.max(t - lastT, 0), 0.25);
  lastT = t;
  if (firstFrame === null) firstFrame = t;
  if (eye) eyeFrames++;
  // Precalienta la GPU tras el cambio de canal
  if (introStart === null && (eyeFrames > ENSAYO.length || eyeFailed || t - firstFrame > EYE_WAIT)) {
    introStart = t - INTRO.adelanto;
    hero.introStart = introStart;
    if (reducedMotion || skipRequested) {
      skipped = true;
      skippedAt = t;
    }
    window.__canalListo?.();
  }

  const ensayo = introStart === null && eye ? ENSAYO[Math.min(eyeFrames, ENSAYO.length) - 1] : 0;
  const introT = introStart === null ? ensayo : skipped ? INTRO.duration : Math.min(INTRO.duration, t - introStart);
  const s = introState(introT);
  hero.introT = introT;
  hero.introDone = introStart !== null && introT >= INTRO.duration;

  cube.group.position.copy(CAMERA_DIR).multiplyScalar(s.cubeZ);
  cube.setShape(s.width, s.depth);
  stage.setView(s.expand);
  if (resplandorFijo) {
    const dist = stage.camera.position.distanceTo(cube.group.position);
    const fraccion = 6 / (2 * dist * Math.tan((stage.camera.fov * Math.PI) / 360));
    const r = resplandor(s.expand, true, fraccion);
    stage.setBloom(r.bloom);
    cube.setDim(r.lineas);
  } else {
    cube.setDim(resplandor(s.expand, false).lineas);
  }
  hero.cubeDepth = cube.depth();
  hero.cubeWidth = cube.width();
  if (s.dissolve !== lastDissolve) {
    cube.setDissolve(s.dissolve);
    lastDissolve = s.dissolve;
  }

  const ctrl = controller.update(t, dt);
  const pose = { yaw: ctrl.yaw * s.awake, pitch: ctrl.pitch * s.awake, pupil: ctrl.pupil * s.awake };
  if (eye) {
    eye.setPose(pose);
    updateEyeRect();
    // Glitches tras la entrada
    const depthEnd = Math.min(introStart + INTRO.growEnd, skippedAt ?? Infinity);
    const sinceDepthEnd = t - depthEnd;
    const glitch = !reducedMotion && glitchActive(sinceDepthEnd, glitchSeed);
    eye.setGlitch(glitch, noiseClock(t));
    hero.glitch = glitch;
    hero.sinceDepthEnd = sinceDepthEnd;
  }
  hero.eye = { yaw: pose.yaw, pitch: pose.pitch };

  if (eye) {
    nav.style.opacity = String(s.menu);
    nav.classList.toggle("is-visible", s.menu > 0.5);
  }

  // Bajo el ruido, nada que dibujar hasta tener el ojo
  if (eye || introStart !== null || (window.__canal?.done ?? true)) stage.render();
  hero.frames++;
});
