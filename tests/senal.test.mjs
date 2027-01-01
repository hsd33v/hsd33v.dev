import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { TOMAS, modoEn, otraToma, planCiclo } from "../assets/js/site/senal.js";

// Azar repetible
function rng(a) {
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

test("retrato: nunca repite seguida, take-1 sale 2 de cada 5 y las demás por igual", () => {
  const azar = rng(33);
  const veces = new Map(TOMAS.map((x) => [x, 0]));
  const total = 80000;
  let actual = null;
  for (let i = 0; i < total; i++) {
    const n = otraToma(actual, TOMAS, azar);
    assert.notEqual(n, actual);
    veces.set((actual = n), veces.get(n) + 1);
  }
  const [uno, ...resto] = TOMAS.map((x) => veces.get(x) / total);
  assert.ok(Math.abs(uno - 0.4) < 0.01, String(uno));
  for (const v of resto) assert.ok(Math.abs(v - 0.6 / resto.length) < 0.01, String(v));
});

test("retrato: están las imágenes de todas las tomas", () => {
  for (const { archivo } of TOMAS) assert.ok(existsSync(new URL(`../assets/img/retrato/${archivo}.webp`, import.meta.url)), archivo);
});

test("retrato: con una sola imagen cargada, se queda esa", () => {
  assert.equal(otraToma(TOMAS[0], [TOMAS[0]]), TOMAS[0]);
});

test("retrato: el fallo es corto y take-1 se ve más tiempo que las otras", () => {
  for (const azar of [() => 0, () => 0.5, () => 0.999, Math.random]) {
    const [uno, dos] = TOMAS.map((toma) => planCiclo(toma, azar));
    const vista = ([fallo, limpia]) => limpia.fin - fallo.fin;
    assert.ok(vista(uno) > vista(dos));
    for (const plan of [uno, dos]) {
      let antes = 0;
      for (const { modo, fin } of plan) {
        assert.ok(fin > antes);
        if (modo === "fallo") assert.ok(fin - antes <= 0.33);
        antes = fin;
      }
      assert.equal(modoEn(plan, antes), null);
    }
  }
});
