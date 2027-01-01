import { test } from "node:test";
import assert from "node:assert/strict";
import { CANAL, canalState, resolucionCanal } from "../assets/js/site/canal-tiempo.js";

test("el cambio de canal dura unos 0,7 s", () => {
  assert.equal(CANAL.duration, 0.7);
});

test("al cargar la página la nieve tapa toda la pantalla", () => {
  const s = canalState(0);
  assert.equal(s.opacity, 1);
  assert.equal(s.done, false);
});

test("al acabar la capa es transparente y se da por terminada", () => {
  const s = canalState(CANAL.duration);
  assert.equal(s.opacity, 0);
  assert.equal(s.done, true);
});

test("la imagen se encoge a una línea al sintonizar (desde 0,45 s)", () => {
  assert.equal(canalState(0.2).squeeze, 1);
  assert.ok(canalState(0.5).squeeze < 0.2);
});

test("ya sintonizada, la nieve no vuelve: queda la línea mientras se desvanece", () => {
  assert.ok(canalState(0.65).squeeze <= 0.05);
});

test("el destello solo aparece alrededor de los 0,5 s", () => {
  assert.equal(canalState(0.2).flash, 0);
  assert.ok(canalState(0.5).flash > 0.5);
  assert.equal(canalState(0.68).flash, 0);
});

test("la imagen rueda en vertical mientras hay nieve", () => {
  assert.notEqual(canalState(0.1).roll, canalState(0.3).roll);
});

test("tiempos fuera de rango quedan acotados", () => {
  assert.deepEqual(canalState(-5), canalState(0));
  assert.deepEqual(canalState(999), canalState(CANAL.duration));
});

test("si la página pide esperar, la nieve sigue mientras no esté lista", () => {
  const s = canalState(3, { listo: Infinity });
  assert.equal(s.opacity, 1);
  assert.equal(s.squeeze, 1);
  assert.equal(s.done, false);
});

test("cuando la página está lista, sintoniza y termina con los mismos tiempos de siempre", () => {
  const listo = 2;
  assert.equal(canalState(listo + 0.01, { listo }).squeeze < 1, true);
  assert.equal(canalState(listo + (CANAL.duration - CANAL.tuneStart), { listo }).done, true);
  assert.equal(canalState(listo + (CANAL.duration - CANAL.tuneStart) - 0.01, { listo }).done, false);
});

test("si la página ya estaba lista antes de los 0,45 s, el canal dura lo normal", () => {
  assert.deepEqual(canalState(0.5, { listo: 0.1 }), canalState(0.5));
  assert.equal(canalState(CANAL.duration, { listo: 0.1 }).done, true);
});

test("nunca espera más del límite, aunque la página no avise", () => {
  assert.equal(canalState(CANAL.maxWait + CANAL.duration, { listo: Infinity }).done, true);
});

test("el cambio de canal se dibuja en HD: a la resolución real de la pantalla", () => {
  const r = resolucionCanal(1440, 900, 2);
  assert.ok(r.w >= 1280 / CANAL.pixel, `ancho ${r.w}`);
  assert.equal(Math.round(r.w / r.h * 100), Math.round(1440 / 900 * 100));
});

test("…con un tope de 1920 de ancho para no ir lento en pantallas enormes", () => {
  assert.equal(resolucionCanal(2560, 1440, 2).w, Math.round(1920 / CANAL.pixel));
  assert.equal(resolucionCanal(390, 844, 3).w, Math.round(1170 / CANAL.pixel));
});

test("el grano de la nieve es un 33 % más grande que un píxel", () => {
  assert.equal(CANAL.pixel, 1.33);
  assert.equal(resolucionCanal(1000, 500, 1).w, Math.round(1000 / 1.33));
});
