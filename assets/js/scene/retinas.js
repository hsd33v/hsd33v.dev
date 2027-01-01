// Ojos de Proyectos: copias de un mismo modelo
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { enBola, BOLA, archivoOjos, abrirHueco, piezasIris } from "../modelo-ojo.js";
import { createStatic, gridEnvironment, corneaMaterial, corneaDeReflejos, materialEstandar } from "./eye.js";

// ---- Blanco y negro ----
const APAGADA = 0.38;
const grises = new Map();
function materialApagado(m) {
  if (!grises.has(m)) {
    const g = m.clone();
    g.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        gl_FragColor.rgb = vec3(dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114))) * ${APAGADA.toFixed(2)};`,
      );
    };
    g.customProgramCacheKey = () => "retina-apagada";
    grises.set(m, g);
  }
  return grises.get(m);
}

// ---- Invisibles: silueta y color ----
const ORDEN = { silueta: 1, color: 2 };
const silueta = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true });
const invisibles = new Map();
function materialInvisible(m, visibilidad) {
  const clave = `${m.uuid}:${visibilidad}`;
  if (!invisibles.has(clave)) {
    const g = m.clone();
    g.transparent = true;
    g.depthWrite = false;
    g.depthFunc = THREE.LessEqualDepth;
    g.opacity = visibilidad;
    g.side = THREE.FrontSide;
    if (g.transmission > 0 || m.userData.cornea) {
      g.transmission = 0;
      g.opacity = (m.userData.soloReflejos ? 1 : 0.12) * visibilidad;
    }
    g.userData.opacidad = g.opacity;
    invisibles.set(clave, g);
  }
  return invisibles.get(clave);
}
const esCornea = (obj) => obj.name === "Cornea";

const irisDe = (model) => {
  let iris = null;
  model.traverse((obj) => {
    if (obj.morphTargetDictionary && "pupil_dilate" in obj.morphTargetDictionary) iris = obj;
  });
  return iris;
};

// ---- Modelos ----

const BRILLO_IRIS = 3;
const GEO_PUPILA = () => new THREE.SphereGeometry(0.955, 48, 32);
const GEO_CORNEA = () => new THREE.SphereGeometry(1, 48, 32);

// Enrolla el iris sobre la bola
function enrollarIris(geometria) {
  const base = geometria.attributes.position;
  const baseNormal = geometria.attributes.normal;
  const morph = geometria.morphAttributes.position[0];
  const morphNormal = geometria.morphAttributes.normal?.[0];
  for (let i = 0; i < base.count; i++) {
    const a = enBola(base.getX(i), base.getY(i));
    // el morph es una diferencia
    const b = enBola(base.getX(i) + morph.getX(i), base.getY(i) + morph.getY(i));
    const d = [b.x - a.x, b.y - a.y, b.z - a.z];
    base.setXYZ(i, a.x * BOLA.radio, a.y * BOLA.radio, a.z * BOLA.radio);
    baseNormal.setXYZ(i, a.x, a.y, a.z);
    morph.setXYZ(i, ...d.map((v) => v * BOLA.radio));
    morphNormal?.setXYZ(i, ...d);
  }
  geometria.computeBoundingSphere();
}

// Copia con el iris más grande
function conIrisGrande(escena) {
  const copia = escena.clone(true);
  const pieza = (nombre) => copia.getObjectByName(nombre);
  const { escala, z } = piezasIris();
  for (const nombre of ["Iris", "Pupil", "Cornea"]) {
    pieza(nombre).scale.setScalar(escala);
    pieza(nombre).position.z = z;
  }
  const esclera = pieza("Sclera");
  esclera.geometry = esclera.geometry.clone();
  const pos = esclera.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const p = abrirHueco(pos.getX(i), pos.getY(i), pos.getZ(i));
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  return copia;
}

function adaptarModelo(escena, modelo) {
  if (modelo === "globo") return;
  const pieza = (nombre) => escena.getObjectByName(nombre);
  pieza("Iris").material.color.multiplyScalar(BRILLO_IRIS);
  if (modelo === "sin-globo") {
    const k = 1 / BOLA.borde;
    escena.scale.setScalar(k);
    escena.position.z = -0.9 * k;
    return;
  }
  enrollarIris(pieza("Iris").geometry);
  pieza("Pupil").geometry = GEO_PUPILA();
  pieza("Cornea").geometry = GEO_CORNEA();
}

function corneaDe(modelo, { ligero, halo }) {
  if (modelo !== "globo") return corneaDeReflejos({ roughness: 0.16, envMapIntensity: 1.5 });
  return halo ? corneaMaterial({ ligero }) : corneaDeReflejos();
}

// Luces
function addLights(parent, accent) {
  parent.add(new THREE.AmbientLight(0x0b140d, 0.5));
  const top = new THREE.PointLight(accent, 4, 22, 1.4);
  top.position.set(0, 2.6, -2);
  const warm = new THREE.DirectionalLight(0xffd2a8, 1.5);
  warm.position.set(-2.5, 2.2, 8);
  warm.target.position.set(0, 0, -3);
  const glint = new THREE.PointLight(accent, 4, 18, 1.2);
  glint.position.set(1.3, 1.5, 3.2);
  parent.add(top, warm, warm.target, glint);
}

export function loadRetinas({ scene, renderer }, parent, theme, placements, lookFrom, { apagadas = "invisible", ligero = false, modelo = "iris", halo = true } = {}) {
  scene.environment = gridEnvironment(renderer, theme.accent);
  scene.environmentIntensity = 0.18;
  addLights(parent, theme.accent);

  return new Promise((resolve, reject) => {
    new GLTFLoader().load(
      new URL(`../../models/${archivoOjos(modelo)}`, import.meta.url).href,
      (gltf) => {
        const cornea = corneaDe(modelo, { ligero, halo });
        adaptarModelo(gltf.scene, modelo);
        gltf.scene.traverse((obj) => {
          if (!obj.isMesh) return;
          if (ligero) obj.material = materialEstandar(obj.material);
          if (obj.name === "Cornea") {
            obj.material = cornea;
            obj.renderOrder = 2;
          }
        });
        const encendido = modelo === "globo" ? conIrisGrande(gltf.scene) : gltf.scene;
        const retinas = placements.map((p) => {
          const aim = new THREE.Group();
          aim.position.set(p.x, p.y, p.z);
          aim.lookAt(lookFrom);
          const gaze = new THREE.Group();
          gaze.rotation.order = "YXZ";
          aim.add(gaze);
          const model = (p.color === false ? gltf.scene : encendido).clone(true);
          const cuerpo = new THREE.Group();
          cuerpo.add(model);
          const irises = [];
          if (p.color === false && apagadas === "bn") {
            model.traverse((obj) => {
              if (obj.isMesh) obj.material = materialApagado(obj.material);
            });
          } else if (p.color === false) {
            const mallas = [];
            model.traverse((obj) => obj.isMesh && mallas.push(obj));
            for (const obj of mallas) {
              obj.material = materialInvisible(obj.material, p.visible ?? 0.66);
              obj.renderOrder = ORDEN.color;
              if (esCornea(obj)) continue; // la córnea no pone silueta
              const sombra = new THREE.Mesh(obj.geometry, silueta);
              sombra.morphTargetInfluences = obj.morphTargetInfluences;
              sombra.renderOrder = ORDEN.silueta;
              obj.add(sombra);
            }
          }
          irises.push(irisDe(model));
          const pupilIndex = irises[0]?.morphTargetDictionary.pupil_dilate ?? -1;
          const noise = createStatic();
          gaze.add(cuerpo);
          gaze.add(noise);
          aim.scale.setScalar(p.scale);
          parent.add(aim);
          return {
            root: aim,
            radius: p.scale,
            setPose({ yaw, pitch, pupil }) {
              gaze.rotation.y = yaw;
              gaze.rotation.x = -pitch;
              for (const iris of irises) if (iris) iris.morphTargetInfluences[pupilIndex] = pupil;
            },
            setFundido(k) {
              model.traverse((obj) => {
                const m = obj.material;
                if (obj.isMesh && m?.userData.opacidad !== undefined) m.opacity = m.userData.opacidad * k;
              });
            },
            setNoise(active, t) {
              cuerpo.visible = !active;
              noise.visible = active;
              noise.material.uniforms.uTime.value = t;
            },
          };
        });
        resolve(retinas);
      },
      undefined,
      reject,
    );
  });
}
