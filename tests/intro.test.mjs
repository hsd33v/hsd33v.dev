import { test } from "node:test";
import assert from "node:assert/strict";
import { INTRO, introState, cellAlpha, resplandor } from "../assets/js/intro.js";

const close = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

test("t = 0: cubo lejos, cara entera, profundidad normal, sin expandir y sin menú", () => {
  const s = introState(0);
  assert.equal(s.cubeZ, -60);
  assert.equal(s.travel, 0);
  assert.equal(s.dissolve, 0);
  assert.equal(s.depth, 1);
  assert.equal(s.expand, 0);
  assert.equal(s.menu, 0);
});

test("la entrada es frontal: el cubo no gira", () => {
  for (let t = 0; t <= INTRO.duration; t += 0.1) assert.ok(!("cubeTurn" in introState(t)) || introState(t).cubeTurn === 0);
});

test("el cubo avanza sin retroceder y llega a z=0 al acabar el fondo (5,6 s)", () => {
  let prev = -Infinity;
  for (let t = 0; t <= INTRO.travelEnd; t += 0.05) {
    const z = introState(t).cubeZ;
    assert.ok(z >= prev, `retrocede en t=${t}`);
    prev = z;
  }
  assert.equal(INTRO.travelEnd, 5.6);
  assert.equal(introState(5.6).cubeZ, 0);
  assert.equal(introState(5.6).travel, 1);
});

test("el cubo ya avanza nada más empezar (se ve moverse al acabar el cambio de canal)", () => {
  assert.ok(introState(0.25).cubeZ - introState(0).cubeZ > 5);
});

test("la cara frontal empieza a deshacerse justo al 77 % del recorrido", () => {
  const tOpen = INTRO.openAt;
  assert.ok(close(introState(tOpen).travel, 0.77, 1e-9), `recorrido en tOpen: ${introState(tOpen).travel}`);
  assert.equal(introState(tOpen - 0.01).dissolve, 0);
  assert.ok(introState(tOpen - 0.01).travel < 0.77);
  assert.ok(introState(tOpen + 0.05).dissolve > 0);
  assert.ok(close(introState(tOpen + INTRO.dissolveTime / 2).dissolve, 0.5, 1e-9));
  assert.equal(introState(tOpen + INTRO.dissolveTime).dissolve, 1);
});

test("la profundidad hacia delante (llegada) y hacia atrás (fondo) empiezan y acaban a la vez", () => {
  const p = Object.fromEntries(INTRO.phases.map((x) => [x.name, x]));
  assert.deepEqual(Object.keys(p), ["llegada", "tapa", "ancho", "fondo"]);
  assert.equal(p.llegada.start, p.fondo.start);
  assert.equal(p.llegada.end, p.fondo.end);
  assert.equal(p.fondo.end, INTRO.growEnd);
  for (let t = 0; t <= INTRO.growEnd; t += 0.05) {
    const s = introState(t);
    assert.ok(Math.abs(s.travel - (s.depth - 1) / 2) < 1e-9, `desfasadas en t=${t}`);
  }
});

test("la tapa y el ancho ocurren durante la llegada", () => {
  const [llegada, tapa, ancho] = INTRO.phases;
  for (const p of [tapa, ancho]) assert.ok(p.start > llegada.start && p.end < llegada.end, p.name);
});

test("sin paradas: desde el primer instante hasta el final del fondo siempre hay algo moviéndose", () => {
  const h = 0.005;
  const v = (t) => {
    const a = introState(t), b = introState(t + h);
    return (Math.abs(b.travel - a.travel) + Math.abs(b.dissolve - a.dissolve) +
      Math.abs(b.width - a.width) + Math.abs(b.depth - a.depth) / 2) / h;
  };
  // Solo el final frena suave (los últimos 0,6 s).
  for (let t = 0.01; t < INTRO.growEnd - 0.6; t += 0.005) {
    assert.ok(v(t) > 0.01, `parada en t=${t.toFixed(3)} (velocidad ${v(t).toFixed(4)})`);
  }
});

test("ancho ×2 entre 2 y 3,4 s; fondo ×3 al final", () => {
  const [, , ancho, fondo] = INTRO.phases;
  assert.equal(introState(ancho.start - 0.01).width, 1);
  assert.equal(introState(ancho.end).width, 2);
  assert.equal(introState(fondo.end).depth, 3);
});

test("un solo proceso de profundidad: la cámara entra a la vez que crece el fondo", () => {
  for (let t = 0; t <= INTRO.duration; t += 0.01) {
    const s = introState(t);
    assert.ok(Math.abs(s.expand - (s.depth - 1) / 2) < 1e-9);
  }
});

test("al acabar de crecer, el ojo despierta y aparece el menú", () => {
  for (const k of ["awake", "menu"]) {
    assert.equal(introState(INTRO.growEnd)[k], 0);
    assert.equal(introState(INTRO.duration)[k], 1);
  }
});

test("pasado el final todo queda igual y dura como mucho 6 s", () => {
  assert.deepEqual(introState(99), introState(INTRO.duration));
  assert.deepEqual(introState(-3), introState(0));
  assert.ok(INTRO.duration <= 6);
});

test("cellAlpha: 1 al principio, 0 al final y nunca vuelve a aparecer", () => {
  for (const delay of [0, 0.3, 0.99]) {
    assert.equal(cellAlpha(delay, 0), 1);
    assert.equal(cellAlpha(delay, 1), 0);
    let prev = 1;
    for (let d = 0; d <= 1; d += 0.01) {
      const a = cellAlpha(delay, d);
      assert.ok(a <= prev + 1e-9 && a >= 0 && a <= 1);
      prev = a;
    }
  }
});

test("resplandor fijo: líneas como la cuadrícula final y sin halo, para que brille igual en toda la sala", () => {
  for (const e of [0, 0.3, 0.7, 1]) {
    assert.equal(resplandor(e, true).lineas, resplandor(1, false).lineas);
    assert.equal(resplandor(e, true).bloom, 0);
  }
});

test("resplandor sin fijar (versión verde): las líneas y el bloom bajan al entrar en la sala", () => {
  assert.deepEqual(resplandor(0, false), { lineas: 1, bloom: 1 });
  assert.deepEqual(resplandor(1, false), { lineas: 0.6, bloom: 0.5 });
});

test("resplandor fijo con el cubo pequeño y lejos: líneas más tenues (están más juntas)", () => {
  const final = resplandor(1, false);
  const lejos = resplandor(0, true, 0.3);
  assert.ok(Math.abs(lejos.lineas - final.lineas * 0.3) < 1e-9);
  assert.ok(Math.abs(resplandor(0, true, 0.01).lineas - final.lineas * 0.15) < 1e-9);
  assert.equal(resplandor(0, true, 3).lineas, final.lineas); // nunca por encima del final
});

test("la entrada arranca un 38 % más avanzada", () => {
  assert.ok(Math.abs(INTRO.adelanto - 0.38 * INTRO.growEnd) < 1e-9);
  assert.ok(INTRO.adelanto > 2.1 && INTRO.adelanto < 2.2);
});
