// Ojo 3D: modelo, luces, córnea y ruido
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export const MODEL_URL = new URL("../../models/ojo-hero.glb", import.meta.url).href;
export const EYE_SCALE = 1.22;
export const EYE_Z = -1.2;

const STATIC_VERTEX = `
  void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const STATIC_FRAGMENT = `
  // Nieve de televisor
  uniform float uTime;
  // Sin sin(): estable en todas las GPU
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  void main() {
    float frame = floor(uTime * 30.0);
    float y = gl_FragCoord.y;
    float jitter = (hash(vec2(floor(y / 3.0), frame)) - 0.5) * 6.0;
    vec2 px = floor((gl_FragCoord.xy + vec2(jitter, 0.0)) / 2.0);
    float n = pow(hash(px + mod(frame, 251.0) * vec2(17.0, 31.0)), 1.3);
    float scan = mod(floor(y / 2.0), 2.0) < 1.0 ? 1.0 : 0.45;
    float roll = fract(y / 90.0 + uTime * 1.7);
    float rolling = smoothstep(0.0, 0.05, roll) * smoothstep(0.3, 0.25, roll);
    float stripe = step(0.72, hash(vec2(floor(y / 8.0), frame)));
    float v = n * scan * (1.0 - 0.95 * rolling) * (1.0 - 0.92 * stripe);
    v = (v >= 0.0 && v <= 1.0) ? v : 0.0; // evita NaN
    gl_FragColor = vec4(vec3(v * 0.85), 1.0);
  }
`;

export function createStatic() {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.04, 48, 32),
    new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: STATIC_VERTEX, fragmentShader: STATIC_FRAGMENT }),
  );
  mesh.name = "ruido";
  mesh.visible = false;
  return mesh;
}

// Reflejos de rejilla para la córnea
export function gridEnvironment(renderer, accent) {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  g.fillStyle = "#020402";
  g.fillRect(0, 0, size, size);
  g.strokeStyle = "#" + new THREE.Color(accent).getHexString();
  g.lineWidth = 3;
  for (let i = 0; i <= 12; i++) {
    const p = (i / 12) * size;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, size); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(size, p); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(
    new THREE.BoxGeometry(12, 12, 12),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }),
  ));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.02).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}

// Material simple para el móvil
const estandar = new Map();
export function materialEstandar(m) {
  if (!m.isMeshPhysicalMaterial || m.userData.cornea || m.transmission > 0) return m;
  if (!estandar.has(m)) {
    const g = new THREE.MeshStandardMaterial();
    for (const k of ["name", "color", "map", "normalMap", "normalScale", "roughness", "roughnessMap", "metalness",
      "metalnessMap", "emissive", "emissiveMap", "emissiveIntensity", "aoMap", "envMapIntensity", "side"]) {
      if (m[k]?.isColor || m[k]?.isVector2) g[k].copy(m[k]);
      else if (m[k] !== undefined) g[k] = m[k];
    }
    estandar.set(m, g);
  }
  return estandar.get(m);
}
export function corneaMaterial({ ligero = false } = {}) {
  if (ligero) {
    const m = new THREE.MeshPhysicalMaterial({
      transparent: true, opacity: 0.12, depthWrite: false, roughness: 0.02, ior: 1.376,
      specularIntensity: 1, envMapIntensity: 4,
    });
    m.userData.cornea = true;
    return m;
  }
  return new THREE.MeshPhysicalMaterial({
    transmission: 1, roughness: 0.02, ior: 1.376, thickness: 0.05,
    specularIntensity: 1, envMapIntensity: 4,
  });
}

// Solo reflejos, sin transmisión
export function corneaDeReflejos({ roughness = 0.02, envMapIntensity = 4 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    roughness, ior: 1.376, specularIntensity: 1, envMapIntensity,
  });
  m.userData.cornea = true;
  m.userData.soloReflejos = true;
  return m;
}

// Una textura por tarea
async function subirTexturas(renderer, objeto) {
  const texturas = new Set();
  objeto.traverse((o) => {
    for (const m of [o.material ?? []].flat()) for (const v of Object.values(m)) if (v?.isTexture) texturas.add(v);
  });
  for (const tex of texturas) {
    renderer.initTexture(tex);
    await new Promise((r) => setTimeout(r, 0));
  }
}

export function loadEye({ scene, renderer, compilar, enlazar }, parent, theme, { ligero = false } = {}) {
  scene.environment = gridEnvironment(renderer, theme.accent);
  scene.environmentIntensity = 0.18;

  parent.add(new THREE.AmbientLight(0x0b140d, 0.5));
  const top = new THREE.PointLight(theme.accent, 3, 9, 1.6);
  top.position.set(0, 2.6, 0.4);
  parent.add(top);
  const warm = new THREE.DirectionalLight(0xffd2a8, 1.5);
  warm.position.set(-2.5, 2.2, 8);
  warm.target.position.set(0, 0, EYE_Z);
  parent.add(warm, warm.target);
  const glint = new THREE.PointLight(theme.accent, 3, 14, 1.2);
  glint.position.set(1.3, 1.5, 3.2);
  parent.add(glint);

  const aim = new THREE.Group();
  aim.position.z = EYE_Z;
  aim.scale.setScalar(EYE_SCALE);
  const gaze = new THREE.Group();
  gaze.rotation.order = "YXZ";
  aim.add(gaze);
  parent.add(aim);

  return new Promise((resolve, reject) => {
    new GLTFLoader().load(
      MODEL_URL,
      (gltf) => {
        let iris = null;
        let pupilIndex = -1;
        gltf.scene.traverse((obj) => {
          if (!obj.isMesh) return;
          if (ligero) obj.material = materialEstandar(obj.material);
          if (obj.name === "Cornea") {
            obj.material = ligero ? corneaMaterial({ ligero }) : corneaDeReflejos();
            obj.renderOrder = 2;
          }
          if (obj.morphTargetDictionary && "pupil_dilate" in obj.morphTargetDictionary) {
            iris = obj;
            pupilIndex = obj.morphTargetDictionary.pupil_dilate;
          }
        });
        const noise = createStatic();
        // Shaders listos antes de añadir el ojo
        const listo = compilar ? subirTexturas(renderer, gltf.scene).then(() => compilar(gltf.scene)).then(enlazar) : Promise.resolve();
        listo.catch(() => {}).then(() => {
          gaze.add(gltf.scene);
          gaze.add(noise);
          resolve({
            root: aim,
            setPose({ yaw, pitch, pupil }) {
              gaze.rotation.y = yaw;
              gaze.rotation.x = -pitch;
              if (iris) iris.morphTargetInfluences[pupilIndex] = pupil;
            },
            setGlitch(active, t) {
              gltf.scene.visible = !active;
              noise.visible = active;
              noise.material.uniforms.uTime.value = t;
            },
          });
        });
      },
      undefined,
      reject,
    );
  });
}
