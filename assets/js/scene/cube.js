// Cubo de rejilla que crece hasta ser una sala
import * as THREE from "three";
import { cellAlpha } from "../intro.js";

const GLOW = 2.6;
const LINE_OPACITY = 0.7;
const GLOW_SIN_HALO = 2.1;

// mulberry32
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALPHA_VERTEX = `
  attribute float alpha;
  varying float vAlpha;
  #include <fog_pars_vertex>
  void main() {
    vAlpha = alpha;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRONT_FRAGMENT = `
  uniform vec3 color;
  uniform float opacity;
  varying float vAlpha;
  #include <fog_pars_fragment>
  void main() {
    if (vAlpha <= 0.0) discard;
    #ifdef SIN_HALO
      gl_FragColor = vec4(color * vAlpha * opacity, 1.0);
    #else
      gl_FragColor = vec4(color, vAlpha * opacity);
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export function createGridCube({ size = 6, cells = 12, color = 0x33ff66, seed = 33, maxWidth = 2, maxDepth = 3, halo = true } = {}) {
  const half = size / 2;
  const step = size / cells;
  const lineColor = new THREE.Color(color).multiplyScalar(halo ? GLOW : GLOW_SIN_HALO);
  // Sin halo, la opacidad va en el color y las líneas se suman
  const mezcla = halo ? THREE.NormalBlending : THREE.AdditiveBlending;
  const group = new THREE.Group();
  group.name = "cubo";

  // ---- Paredes ----
  const maxVerts = 2 * (2 * (cells * maxWidth + 3 + cells * maxDepth + 3) + 2 * (cells + 1 + cells * maxDepth + 3) + cells * maxWidth + 3 + cells + 1);
  const wallPos = new Float32Array(maxVerts * 3);
  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute("position", new THREE.BufferAttribute(wallPos, 3).setUsage(THREE.DynamicDrawUsage));
  const walls = new THREE.LineSegments(
    wallGeo,
    new THREE.LineBasicMaterial({ color: lineColor, transparent: true, opacity: LINE_OPACITY, depthWrite: false, blending: mezcla, toneMapped: halo }),
  );
  walls.name = "paredes";
  walls.frustumCulled = false;
  group.add(walls);

  const across = (h) => {
    const out = [];
    const n = Math.floor(h / step + 1e-9);
    for (let k = -n; k <= n; k++) out.push(k * step);
    if (h - n * step > 1e-6) out.unshift(-h), out.push(h);
    return out;
  };
  const rings = (back) => {
    const out = [];
    for (let z = half; z > back + 1e-6; z -= step) out.push(z);
    out.push(back);
    return out;
  };

  let widthFactor = 1;
  let depthFactor = 1;

  function rebuild() {
    const hw = half * widthFactor;
    const back = half - size * depthFactor;
    const xs = across(hw);
    const ys = across(half);
    const zs = rings(back);
    let i = 0;
    const seg = (x0, y0, z0, x1, y1, z1) => {
      wallPos[i++] = x0; wallPos[i++] = y0; wallPos[i++] = z0;
      wallPos[i++] = x1; wallPos[i++] = y1; wallPos[i++] = z1;
    };
    for (const y of [-half, half]) { // suelo y techo
      for (const x of xs) seg(x, y, half, x, y, back);
      for (const z of zs) seg(-hw, y, z, hw, y, z);
    }
    for (const x of [-hw, hw]) { // laterales
      for (const y of ys) seg(x, y, half, x, y, back);
      for (const z of zs) seg(x, -half, z, x, half, z);
    }
    for (const x of xs) seg(x, -half, back, x, half, back); // fondo
    for (const y of ys) seg(-hw, y, back, hw, y, back);
    wallGeo.setDrawRange(0, i / 3);
    wallGeo.attributes.position.needsUpdate = true;
  }

  // ---- Cara frontal ----
  const rand = seeded(seed);
  const fpos = [];
  const delay = [];
  for (let iy = 0; iy < cells; iy++) {
    for (let ix = 0; ix < cells; ix++) {
      const x0 = -half + ix * step;
      const y0 = -half + iy * step;
      const x1 = x0 + step;
      const y1 = y0 + step;
      fpos.push(
        x0, y0, half, x1, y0, half,
        x1, y0, half, x1, y1, half,
        x1, y1, half, x0, y1, half,
        x0, y1, half, x0, y0, half,
      );
      const d = rand() * 0.999;
      for (let k = 0; k < 8; k++) delay.push(d);
    }
  }
  const frontGeo = new THREE.BufferGeometry();
  frontGeo.setAttribute("position", new THREE.Float32BufferAttribute(fpos, 3));
  frontGeo.setAttribute("delay", new THREE.Float32BufferAttribute(delay, 1));
  frontGeo.setAttribute("alpha", new THREE.Float32BufferAttribute(new Float32Array(delay.length).fill(1), 1));
  const frontMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { color: { value: lineColor }, opacity: { value: LINE_OPACITY } },
    ]),
    vertexShader: ALPHA_VERTEX,
    fragmentShader: FRONT_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: mezcla,
    toneMapped: halo,
    defines: halo ? {} : { SIN_HALO: "" },
    fog: true,
  });
  const front = new THREE.LineSegments(frontGeo, frontMat);
  front.name = "frontal";
  group.add(front);

  function setDissolve(d) {
    const alpha = frontGeo.attributes.alpha;
    const delays = frontGeo.attributes.delay.array;
    for (let i = 0; i < alpha.count; i++) alpha.array[i] = cellAlpha(delays[i], d);
    alpha.needsUpdate = true;
  }

  // Ancho 1–2, fondo 1–3
  function setShape(w, d) {
    const nw = Math.min(maxWidth, Math.max(1, w));
    const nd = Math.min(maxDepth, Math.max(1, d));
    if (nw === widthFactor && nd === depthFactor && wallGeo.drawRange.count > 0) return;
    widthFactor = nw;
    depthFactor = nd;
    front.scale.x = widthFactor;
    rebuild();
  }

  function setDim(k) {
    if (halo) walls.material.opacity = LINE_OPACITY * k;
    else walls.material.color.copy(lineColor).multiplyScalar(LINE_OPACITY * k);
    frontMat.uniforms.opacity.value = LINE_OPACITY * k;
  }

  wallGeo.setDrawRange(0, 0);
  setShape(1, 1);
  if (!halo) walls.material.opacity = 1;
  setDim(1);

  return {
    group, setDissolve, setShape, setDim,
    width: () => size * widthFactor,
    depth: () => size * depthFactor,
  };
}
