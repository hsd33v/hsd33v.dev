// Escenario: renderer, cámara, niebla y bloom
import * as THREE from "three";
import { resplandor } from "../intro.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

export const CAMERA_DIR = new THREE.Vector3(0, 0, 1);

const FAR_FOV = 32;
const FRAME_H = 7.8; // encuadre del cubo
const FRAME_W = 7.2;
const FOG_K = 0.9;
const NEAR_DIST = 3;
const FINAL_TAN = 0.9; // tan(fov/2) final
const FINAL_FOG = 0.055;

const LIGERO = { maxDpr: 1.5, bloom: 0.5 };

function crearEfectos(renderer, scene, camera) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 1.0, 0.45, 0.5);
  for (const paso of [new RenderPass(scene, camera), bloom, new OutputPass()]) composer.addPass(paso);
  return { composer, bloom };
}

export function createStage(canvas, theme, { finalTan = FINAL_TAN, niebla = true, resplandorFijo = false, ligero = false, halo = true } = {}) {
  // Con halo, el antialias lo pone el render target
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !halo, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const fondo = halo ? theme.bg : 0x000000; // con halo, el tono ya lo deja en negro
  renderer.setClearColor(fondo, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(fondo);
  scene.fog = new THREE.FogExp2(theme.fog, 0.05);

  const camera = new THREE.PerspectiveCamera(FAR_FOV, 1, 0.05, 200);

  const efectos = halo ? crearEfectos(renderer, scene, camera) : null;
  function ponerBloom(v) {
    if (!efectos) return;
    efectos.bloom.strength = v;
    efectos.bloom.enabled = v > 0;
  }

  let farDist = 20;
  let expand = 0;
  const dir = new THREE.Vector3();

  // 0 = lejos, 1 = en la boca del cubo
  function setView(e) {
    expand = e;
    const finalFov = THREE.MathUtils.radToDeg(2 * Math.atan(finalTan / Math.min(1, camera.aspect)));
    dir.copy(CAMERA_DIR);
    camera.fov = THREE.MathUtils.lerp(FAR_FOV, Math.min(finalFov, 125), e);
    camera.position.copy(dir).multiplyScalar(THREE.MathUtils.lerp(farDist, NEAR_DIST, e));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    scene.fog.density = niebla ? THREE.MathUtils.lerp(FOG_K / farDist, FINAL_FOG, e) : 0;
    ponerBloom(resplandor(e, resplandorFijo).bloom * (ligero ? LIGERO.bloom : 1));
  }

  function resize() {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(window.devicePixelRatio, ligero ? LIGERO.maxDpr : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    efectos?.composer.setPixelRatio(dpr);
    efectos?.composer.setSize(w, h);
    camera.aspect = w / h;
    const visibleH = Math.max(FRAME_H, FRAME_W / camera.aspect);
    farDist = visibleH / 2 / Math.tan(THREE.MathUtils.degToRad(FAR_FOV / 2)) + 3;
    setView(expand);
  }

  // Compila para el destino en que se dibuja
  function compilar(objeto = scene) {
    const antes = renderer.getRenderTarget();
    renderer.setRenderTarget(efectos?.composer.readBuffer ?? null);
    const listo = renderer.compileAsync(objeto, camera, scene);
    renderer.setRenderTarget(antes);
    return listo;
  }

  // Enlaza un programa por tarea
  async function enlazar() {
    const pausa = () => new Promise((r) => setTimeout(r, 0));
    for (const programa of renderer.info.programs) {
      programa.getUniforms();
      await pausa();
    }
  }

  return {
    renderer, scene, camera, resize, setView, compilar, enlazar,
    setBloom: ponerBloom,
    samples: efectos?.composer.readBuffer.samples ?? 0,
    render: () => (efectos ? efectos.composer.render() : renderer.render(scene, camera)),
  };
}
