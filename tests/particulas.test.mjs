import { test } from "node:test";
import assert from "node:assert/strict";
import { avance, crearParticulas } from "../assets/js/site/particulas.js";

test("partículas: enteras al empezar y todas en su destino al acabar", () => {
  for (const orden of [0, 0.5, 1]) {
    assert.equal(avance(0, orden), 0);
    assert.equal(avance(1, orden), 1);
  }
  assert.ok(avance(0.4, 0) > avance(0.4, 0.5));
});

test("partículas: solo los píxeles con luz, en su sitio y con su color", () => {
  const d = new Uint8ClampedArray(4 * 4 * 4);
  d.set([10, 200, 30, 255], (2 * 4 + 1) * 4);
  const p = crearParticulas({ d, w: 4, h: 4 });
  assert.equal(p.n, 1);
  assert.deepEqual([p.x[0], p.y[0]], [1, 2]);
  assert.deepEqual([...p.rgb], [10, 200, 30]);
});

test("partículas: los destinos llenan todo el recuadro", () => {
  const [w, h] = [40, 60];
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 20; y < 40; y++) for (let x = 10; x < 30; x++) d.fill(255, (y * w + x) * 4, (y * w + x) * 4 + 4);
  const p = crearParticulas({ d, w, h });
  const zonas = new Set();
  for (let i = 0; i < p.n; i++) {
    const x = p.x[i] + p.dx[i];
    const y = p.y[i] + p.dy[i];
    assert.ok(x >= 0 && x <= w && y >= 0 && y <= h);
    zonas.add(`${Math.floor((x / w) * 3)},${Math.floor((y / h) * 3)}`);
  }
  assert.ok(zonas.size >= 9);
});
