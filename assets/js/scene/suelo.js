// Suelo de rejilla de Proyectos
import * as THREE from "three";

const GLOW = 2.6;
const GLOW_SIN_HALO = 1.6;
const OPACITY = 0.42;
const OPACITY_SIN_HALO = 1;
const STEP = 0.5;
const Y = -3;
const HALF_W = 40;
const NEAR = 3;
const FAR = -70;

export function createSuelo({ color = 0xff5c00, halo = true } = {}) {
  const positions = [];
  const steps = (a, b) => {
    const out = [];
    for (let v = a; v <= b + 1e-6; v += STEP) out.push(Math.round(v / STEP) * STEP);
    return out;
  };
  for (const x of steps(-HALF_W, HALF_W)) positions.push(x, Y, NEAR, x, Y, FAR);
  for (const z of steps(FAR, NEAR)) positions.push(-HALF_W, Y, z, HALF_W, Y, z);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const suelo = new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(halo ? GLOW : GLOW_SIN_HALO),
      toneMapped: halo, // sin halo, el tono apagaría el verde
      transparent: true,
      opacity: halo ? OPACITY : OPACITY_SIN_HALO,
      depthWrite: false,
    }),
  );
  suelo.name = "suelo";
  suelo.frustumCulled = false;
  return suelo;
}
