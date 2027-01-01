import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createGridCube } from "../assets/js/scene/cube.js";

const named = (cube, name) => cube.group.getObjectByName(name);

function drawnVertices(cube) {
  const geo = named(cube, "paredes").geometry;
  const pos = geo.attributes.position;
  const out = [];
  for (let i = geo.drawRange.start; i < geo.drawRange.start + geo.drawRange.count; i++) {
    out.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  }
  return out;
}
const range = (vs, k) => [Math.min(...vs.map((v) => v[k])), Math.max(...vs.map((v) => v[k]))];
const r3 = (x) => Math.round(x * 1000) / 1000;

test("setShape(1, 1): un cubo de 6 × 6 × 6", () => {
  const cube = createGridCube();
  cube.setShape(1, 1);
  const vs = drawnVertices(cube);
  assert.deepEqual(range(vs, 0), [-3, 3]);
  assert.deepEqual(range(vs, 1), [-3, 3]);
  assert.deepEqual(range(vs, 2), [-3, 3]);
  assert.equal(cube.width(), 6);
  assert.equal(cube.depth(), 6);
});

test("setShape(2, 3): sala 2 veces más ancha y 3 veces más profunda (12 × 6 × 18)", () => {
  const cube = createGridCube();
  cube.setShape(2, 3);
  const vs = drawnVertices(cube);
  assert.deepEqual(range(vs, 0), [-6, 6]);
  assert.deepEqual(range(vs, 1), [-3, 3]);
  assert.deepEqual(range(vs, 2), [-15, 3]);
  assert.equal(cube.width(), 12);
  assert.equal(cube.depth(), 18);
});

test("las celdas siguen siendo cuadradas al crecer (líneas cada 0,5 desde el centro)", () => {
  const cube = createGridCube();
  cube.setShape(2, 3);
  for (const v of drawnVertices(cube)) {
    for (const c of v) assert.ok(Math.abs(c * 2 - Math.round(c * 2)) < 1e-6, `fuera de la rejilla: ${v}`);
  }
});

test("a mitad de crecimiento las paredes y el fondo cierran bien (bordes incluidos)", () => {
  const cube = createGridCube();
  cube.setShape(1.37, 2.21);
  const vs = drawnVertices(cube);
  const halfW = 3 * 1.37;
  const back = 3 - 6 * 2.21;
  assert.deepEqual(range(vs, 0).map(r3), [-halfW, halfW].map(r3));
  assert.equal(r3(range(vs, 2)[0]), r3(back));
});

test("la cara frontal se estira a lo ancho con la sala mientras se deshace", () => {
  const cube = createGridCube();
  cube.setShape(1.6, 2);
  assert.equal(named(cube, "frontal").scale.x, 1.6);
});

test("la cara frontal es de 12 × 12 celdas, con retardo y opacidad por vértice", () => {
  const front = named(createGridCube(), "frontal").geometry;
  assert.equal(front.attributes.position.count, 12 * 12 * 4 * 2);
  assert.ok(front.attributes.delay && front.attributes.alpha);
});

test("setDissolve(0) muestra toda la cara y setDissolve(1) la borra entera", () => {
  const cube = createGridCube();
  const alpha = named(cube, "frontal").geometry.attributes.alpha;
  cube.setDissolve(0);
  assert.ok(Array.from(alpha.array).every((a) => a === 1));
  cube.setDissolve(1);
  assert.ok(Array.from(alpha.array).every((a) => a === 0));
});

test("los vértices de una misma celda comparten retardo y el orden es reproducible", () => {
  const delays = (seed) => Array.from(named(createGridCube({ seed }), "frontal").geometry.attributes.delay.array);
  const a = delays(33);
  assert.deepEqual(a, delays(33));
  assert.notDeepEqual(a, delays(7));
  for (let cell = 0; cell < 144; cell++) {
    const block = a.slice(cell * 8, cell * 8 + 8);
    assert.ok(block.every((d) => d === block[0]));
  }
});

test("la cara frontal está en z = +3 y mide 6 × 6 antes de crecer", () => {
  const cube = createGridCube();
  const box = new THREE.Box3().setFromObject(named(cube, "frontal"));
  const size = box.getSize(new THREE.Vector3());
  assert.deepEqual([size.x, size.y].map((v) => Math.round(v * 1000) / 1000), [6, 6]);
  assert.equal(box.min.z, 3);
});

test("todas las líneas brillan igual (misma opacidad) y setDim las atenúa juntas", () => {
  const cube = createGridCube({ color: 0xff5c00 });
  const ops = () => [
    named(cube, "paredes").material.opacity,
    named(cube, "frontal").material.uniforms.opacity.value,
  ];
  const [a, b] = ops();
  assert.equal(a, b);
  cube.setDim(0.5);
  assert.deepEqual(ops(), [a * 0.5, a * 0.5]);
});
