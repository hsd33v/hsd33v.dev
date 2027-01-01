import { test } from "node:test";
import assert from "node:assert/strict";
import { LOAD_LETTER, RITMO, planLoadLetter as planReal, planRenglones as renglonesReal, letrasVisibles } from "../assets/js/site/loadLetterTime.js";

// Los tests de ritmo van sin el 11 % más lento de toda la web (RITMO), que tiene el suyo.
const planLoadLetter = (l, o = {}) => planReal(l, { ritmo: 1, ...o });
const planRenglones = (l, o = {}, t) => renglonesReal(l, { ritmo: 1, ...o }, t);

test("la siguiente línea empieza cuando a la anterior le falta un 11 %", () => {
  const { inicios, cps } = planLoadLetter([100, 100, 100], { cps: 100, maxTotal: 10 });
  assert.equal(cps, 100);
  assert.ok(Math.abs(inicios[1] - 0.89) < 1e-9);
  assert.ok(Math.abs(inicios[2] - 1.78) < 1e-9);
});

test("el tecleo termina cuando acaba la última letra", () => {
  const { fin } = planLoadLetter([100, 100, 100], { cps: 100, maxTotal: 10 });
  assert.ok(Math.abs(fin - 2.78) < 1e-9);
});

test("una línea larga puede acabar después que la corta que la sigue", () => {
  const { fin } = planLoadLetter([100, 5], { cps: 100, maxTotal: 10, lineaMin: 0 });
  assert.equal(fin, 1);
});

test("sin el límite de percepción nunca pasa de 1 s: con más texto, teclea más rápido", () => {
  const lineas = Array.from({ length: 80 }, () => 60);
  const { fin, cps } = planLoadLetter(lineas, { lineaMin: 0 });
  assert.ok(fin <= LOAD_LETTER.maxTotal + 1e-9, `fin ${fin}`);
  assert.ok(cps > LOAD_LETTER.cps);
});

test("ninguna línea se teclea en menos de 0,1 s / 0,78, aunque la página tarde más", async () => {
  const { LINEA_MIN, LOAD_LETTER_VENTANA, LOAD_LETTER_CONTENIDO, LOAD_LETTER_HEADER } = await import("../assets/js/site/loadLetterTime.js");
  assert.ok(Math.abs(LINEA_MIN - 0.1 / 0.78) < 1e-12);
  const lineas = [80, 60, 12, 3, 45, 70];
  for (const o of [{}, LOAD_LETTER_VENTANA, LOAD_LETTER_CONTENIDO, LOAD_LETTER_HEADER]) {
    const p = planLoadLetter(lineas, o);
    lineas.forEach((n, i) => assert.ok(n / p.cpsLineas[i] >= LINEA_MIN - 1e-9));
    for (let i = 1; i < lineas.length; i++) assert.ok(p.inicios[i] > p.inicios[i - 1]); // de arriba abajo
  }
});

test("con poco texto teclea a la velocidad mínima, sin acelerar", () => {
  const { cps, fin } = planLoadLetter([16, 10]);
  assert.equal(cps, LOAD_LETTER.cps);
  assert.ok(fin < LOAD_LETTER.maxTotal);
});

test("sin texto no hay nada que esperar", () => {
  assert.deepEqual(planLoadLetter([]), { cps: LOAD_LETTER.cps, cpsLineas: [], inicios: [], fin: 0 });
});

test("letras visibles de izquierda a derecha", () => {
  assert.equal(letrasVisibles(0.5, 1, 10, 10), 0);
  assert.equal(letrasVisibles(1, 1, 10, 10), 1);
  assert.equal(letrasVisibles(1.45, 1, 10, 10), 5);
  assert.equal(letrasVisibles(9, 1, 10, 10), 10);
});

test("las líneas a la misma altura (columnas) se teclean a la vez", async () => {
    const p = planRenglones([{ top: 0, n: 20 }, { top: 30, n: 20 }, { top: 1, n: 10 }, { top: 31, n: 5 }], { cps: 100, maxTotal: 10 });
  assert.equal(p.inicios[0], p.inicios[2]); // primera fila de las dos columnas
  assert.equal(p.inicios[1], p.inicios[3]);
  assert.ok(Math.abs(p.inicios[1] - 0.178) < 1e-9);
  assert.ok(Math.abs(p.fin - (0.178 + 0.2)) < 1e-9);
});

test("con columnas, el ritmo es más lento que tecleándolas una detrás de otra", async () => {
    const lineas = [];
  for (let f = 0; f < 15; f++) for (const col of [0, 1, 2]) lineas.push({ top: f * 30, n: 25, col });
  const juntas = planRenglones(lineas, { lineaMin: 0 });
  const seguidas = planLoadLetter(lineas.map((l) => l.n), { lineaMin: 0 });
  assert.ok(juntas.cps < seguidas.cps / 2);
  assert.ok(juntas.fin <= LOAD_LETTER.maxTotal + 1e-9);
});

test("ventanas flotantes: velocidad con tope y líneas más solapadas, para que se vea teclear", async () => {
  const { LOAD_LETTER_VENTANA } = await import("../assets/js/site/loadLetterTime.js");
  const lineas = Array.from({ length: 12 }, () => 30);
  const normal = planLoadLetter(lineas);
  const ventana = planLoadLetter(lineas, LOAD_LETTER_VENTANA);
  assert.ok(normal.cps > 300); // tan rápido que parecía un barrido vertical
  assert.ok(ventana.cps <= LOAD_LETTER_VENTANA.cpsMax);
  assert.ok(ventana.inicios[1] - ventana.inicios[0] < 30 / ventana.cps); // la siguiente empieza antes de acabar
  assert.ok(ventana.fin < 2.5);
});

test("el contenido de debajo del h1 (Sobre mí, Vitalead, Crushers) se teclea 5 veces más rápido", async () => {
  const { LOAD_LETTER_CONTENIDO } = await import("../assets/js/site/loadLetterTime.js");
  const lineas = [80, 80, 80, 80, 80, 80];
  const normal = planLoadLetter(lineas, { lineaMin: 0 });
  const rapido = planLoadLetter(lineas, { ...LOAD_LETTER_CONTENIDO, lineaMin: 0, ritmo: 1 });
  assert.ok(Math.abs(rapido.fin - normal.fin / 5) < 1e-9);
  assert.equal(planLoadLetter([20], { ...LOAD_LETTER_CONTENIDO, ritmo: 1 }).cps, LOAD_LETTER.cps * 5);
});

test("header y menú 1,1 veces más rápido; ventanas 3,8 veces más rápido que antes", async () => {
  const { LOAD_LETTER_HEADER, LOAD_LETTER_VENTANA } = await import("../assets/js/site/loadLetterTime.js");
  const lineas = [40, 12, 30];
  assert.ok(Math.abs(planLoadLetter(lineas, { ...LOAD_LETTER_HEADER, lineaMin: 0 }).fin - planLoadLetter(lineas, { lineaMin: 0 }).fin / 1.1) < 1e-9);
  const antes = { solape: 0.6, cpsMax: 110, maxTotal: 1.5, lineaMin: 0 };
  for (const ventana of [[30, 30, 30, 30, 30, 30, 30, 30, 30, 30], Array(40).fill(40)]) {
    const r = planLoadLetter(ventana, antes).fin / planLoadLetter(ventana, { ...LOAD_LETTER_VENTANA, lineaMin: 0 }).fin;
    assert.ok(Math.abs(r - 3.8) < 1e-9, `x${r}`);
  }
});

test("todo el tecleo un 11 %, otro 11 % y un 22 % más lento, en el mismo orden", () => {
  assert.ok(Math.abs(RITMO - 0.89 * 0.89 * 0.78) < 1e-12);
  const lineas = [40, 12, 30, 3];
  const antes = planLoadLetter(lineas);
  const ahora = planReal(lineas);
  assert.ok(Math.abs(ahora.fin - antes.fin / RITMO) < 1e-9);
  lineas.forEach((_, i) => {
    assert.ok(Math.abs(ahora.cpsLineas[i] - antes.cpsLineas[i] * RITMO) < 1e-9);
    assert.ok(Math.abs(ahora.inicios[i] - antes.inicios[i] / RITMO) < 1e-9);
  });
});

test("el contenido de debajo del h1 se queda en un solo 11 % más lento", async () => {
  const { LOAD_LETTER_CONTENIDO } = await import("../assets/js/site/loadLetterTime.js");
  const lineas = [70, 65, 60];
  const base = planLoadLetter(lineas, LOAD_LETTER_CONTENIDO); // ritmo 0,89 de LOAD_LETTER_CONTENIDO
  const sin = planLoadLetter(lineas, { ...LOAD_LETTER_CONTENIDO, ritmo: 1 });
  assert.ok(Math.abs(base.fin - sin.fin / 0.89) < 1e-9);
  assert.ok(Math.abs(planReal(lineas, LOAD_LETTER_CONTENIDO).fin - base.fin) < 1e-9);
});
