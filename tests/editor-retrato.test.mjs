import { test } from "node:test";
import assert from "node:assert/strict";
import "../recursos/editor-retrato/efectos.js";

const { LISTA, RECETAS, porDefecto, procesar, aGrises } = globalThis.Efectos;

// Degradado con un círculo claro
function muestra(w = 60, h = 80) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dentro = Math.hypot(x - w / 2, y - h / 2) < w / 3;
      d.set(dentro ? [230, 120 + y, 90 + x] : [x, y, 20], (y * w + x) * 4);
      d[(y * w + x) * 4 + 3] = 255;
    }
  }
  return { d, w, h };
}
const atlas = (texto, w, h) => [...texto].map((_, i) => new Uint8ClampedArray(w * h).fill(i * 15));
const activar = (ids, extra = {}) =>
  Object.fromEntries(LISTA.map((e) => [e.id, { ...porDefecto(e), ...(ids.includes(e.id) && { activo: true }), ...extra[e.id] }]));

test("editor: sin efectos la imagen queda igual", () => {
  const img = muestra();
  const antes = img.d.slice();
  procesar(img, activar([]), { atlas });
  assert.deepEqual(img.d, antes);
});

for (const e of LISTA.filter((x) => !x.fijo)) {
  test(`editor: ${e.nombre} cambia la imagen, se repite igual y no toca la opacidad`, () => {
    const a = muestra();
    const b = muestra();
    const antes = a.d.slice();
    const extra = { [e.id]: { fuerza: 80 } };
    procesar(a, activar([e.id], extra), { atlas });
    procesar(b, activar([e.id], extra), { atlas });
    assert.notDeepEqual(a.d, antes);
    assert.deepEqual(a.d, b.d);
    for (let i = 3; i < a.d.length; i += 4) assert.equal(a.d[i], 255);
  });

  test(`editor: ${e.nombre} aguanta los extremos de sus controles`, () => {
    for (const lado of ["min", "max"]) {
      const p = { activo: true };
      for (const c of e.controles) if (c.tipo === "rango") p[c.id] = c[lado];
      assert.doesNotThrow(() => procesar(muestra(), activar([e.id], { [e.id]: p }), { atlas }));
    }
  });
}

test("editor: todos los tipos de trama dan resultados distintos", () => {
  const tipos = LISTA.find((e) => e.id === "trama").controles[0].opciones.map(([v]) => v);
  const vistos = tipos.map((tipo) => {
    const img = muestra();
    procesar(img, activar(["trama"], { trama: { tipo } }), { atlas });
    return img.d.join();
  });
  assert.equal(new Set(vistos).size, tipos.length);
});

test("editor: el destino de puntos ignora lo que la web no puede mostrar", () => {
  const img = muestra();
  const antes = img.d.slice();
  procesar(img, activar(LISTA.filter((e) => e.soloImagen).map((e) => e.id)), { puntos: true, atlas });
  assert.deepEqual(img.d, antes);
});

test("editor: en grises, el canal rojo lleva el brillo", () => {
  const img = { d: new Uint8ClampedArray([0, 255, 0, 255]), w: 1, h: 1 };
  aGrises(img);
  assert.deepEqual([...img.d], [150, 150, 150, 255]);
});

test("editor: las recetas usan efectos y controles que existen", () => {
  for (const r of RECETAS) {
    for (const [id, p] of Object.entries(r.efectos)) {
      const e = LISTA.find((x) => x.id === id);
      assert.ok(e, `${r.nombre}: ${id}`);
      for (const k of Object.keys(p)) assert.ok(e.controles.some((c) => c.id === k), `${r.nombre}: ${id}.${k}`);
    }
  }
});
