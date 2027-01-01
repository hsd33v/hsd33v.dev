import { test } from "node:test";
import assert from "node:assert/strict";
import { PROY, CAMERA_Z, RETINAS, enMovil, retinasActivas, retinaPlacement, retinaSeeds, lookAngles, FLOOR_Y, modoApagadas, popupProyecto, urlProyecto, conGlitch, miraDeFrente, glitchDeEspera, glitchNormal, fundidoApagada, centralNerviosa, nervios } from "../assets/js/proyectos.js";
import { glitchWindows, glitchActive } from "../assets/js/glitch.js";
import { modoLigero } from "../assets/js/ligero.js";

const LANDSCAPE = 1440 / 900;
const PORTRAIT = 390 / 844;
const CENTRAL = 0;
const OJO_2 = 1; // arriba a la izquierda
const OJO_1 = 2; // arriba a la derecha
const CERCANAS = [6, 7]; // las dos grandes de abajo, a izquierda y derecha
// Dónde estaban las dos cercanas antes del cambio.
const ANTES = {
  6: { sx: -0.74, sy: -0.56, d: 2.2, size: 0.61 },
  7: { sx: 0.76, sy: -0.66, d: 2.6, size: 0.5 },
};

test("hay 8 retinas con tamaños distintos", () => {
  assert.equal(RETINAS.length, 8);
  assert.equal(new Set(RETINAS.map((r) => r.size)).size, 8);
});

test("solo la central, ojo-1 y ojo-2 tienen color; las demás están apagadas", () => {
  const conColor = RETINAS.map((r, i) => (r.color ? i : -1)).filter((i) => i >= 0);
  assert.deepEqual(conColor.sort(), [CENTRAL, OJO_2, OJO_1].sort());
});

test("las dos invisibles de primer plano se ven al 55 %", () => {
  for (const i of CERCANAS) assert.equal(RETINAS[i].visible, 0.55);
});

const FONDO_CENTRAL = 3; // la del fondo que está arriba en el centro
test("de las tres invisibles del fondo, la central se ve al 20 % y las otras dos al 33 %", () => {
  const fondo = RETINAS.map((r, i) => i).filter((i) => !RETINAS[i].color && !CERCANAS.includes(i));
  assert.equal(fondo.length, 3);
  const central = fondo.reduce((a, b) => (Math.abs(RETINAS[a].sx) <= Math.abs(RETINAS[b].sx) ? a : b));
  assert.equal(central, FONDO_CENTRAL);
  for (const i of fondo) assert.equal(RETINAS[i].visible, i === FONDO_CENTRAL ? 0.2 : 0.33);
});

test("en el móvil (modo ligero) solo quedan la central y las de los proyectos", () => {
  assert.deepEqual(retinasActivas(true), [RETINAS[CENTRAL], RETINAS[OJO_2], RETINAS[OJO_1]]);
  assert.equal(retinasActivas(false), RETINAS);
});

test("la central es la que está en el centro de la pantalla", () => {
  const c = RETINAS[CENTRAL];
  for (const r of RETINAS) assert.ok(Math.hypot(c.sx, c.sy) <= Math.hypot(r.sx, r.sy));
});

test("ojo-1 está arriba a la derecha y ojo-2 arriba a la izquierda", () => {
  assert.ok(RETINAS[OJO_1].sx > 0 && RETINAS[OJO_1].sy > 0);
  assert.ok(RETINAS[OJO_2].sx < 0 && RETINAS[OJO_2].sy > 0);
});

for (const i of CERCANAS) {
  test(`la retina cercana ${i} se aleja hasta la mitad del camino hacia la central (en profundidad)`, () => {
    const antes = retinaPlacement(ANTES[i], LANDSCAPE);
    const ahora = retinaPlacement(RETINAS[i], LANDSCAPE);
    const central = retinaPlacement(RETINAS[CENTRAL], LANDSCAPE);
    const mitad = antes.z + 0.5 * (central.z - antes.z);
    assert.ok(Math.abs(ahora.z - mitad) < 1e-6, `z ${ahora.z} ≠ ${mitad}`);
  });

  test(`la retina cercana ${i} conserva su tamaño real: en pantalla se ve más pequeña en proporción a la distancia`, () => {
    const antes = retinaPlacement(ANTES[i], LANDSCAPE);
    const ahora = retinaPlacement(RETINAS[i], LANDSCAPE);
    assert.ok(Math.abs(ahora.scale - antes.scale) < 1e-6);
    assert.ok(Math.abs(ahora.x - antes.x) < 1e-6 && Math.abs(ahora.y - antes.y) < 1e-6); // se aleja en línea recta hacia el fondo
    const dAntes = CAMERA_Z - antes.z;
    const dAhora = CAMERA_Z - ahora.z;
    assert.ok(Math.abs(RETINAS[i].size - ANTES[i].size * (dAntes / dAhora)) < 1e-6);
  });
}

test("ninguna retina se mete bajo el suelo, ni en apaisado ni en vertical", () => {
  for (const aspect of [LANDSCAPE, PORTRAIT, 1]) {
    for (const r of RETINAS) {
      const p = retinaPlacement(r, aspect);
      assert.ok(p.y - p.scale > FLOOR_Y, `retina en y=${p.y.toFixed(2)} con radio ${p.scale.toFixed(2)} (aspecto ${aspect.toFixed(2)})`);
    }
  }
});

test("la colocación respeta el tamaño en pantalla con la cámara de la página", () => {
  const r = RETINAS[CENTRAL];
  const p = retinaPlacement(r, LANDSCAPE);
  assert.ok(Math.abs(p.scale - r.size * PROY.finalTan * r.d) < 1e-9);
  assert.ok(Math.abs(p.z - (CAMERA_Z - r.d)) < 1e-9);
});

test("la cámara es menos gran angular que la del hero, para que las retinas no se estiren", () => {
  assert.ok(PROY.finalTan < 0.6);
});

test("ninguna retina hace glitch en los primeros 8 s después de cargar la página", () => {
  for (const seed of retinaSeeds(777)) {
    for (let t = 0; t < 8; t += 0.01) assert.equal(glitchActive(t, seed), false);
  }
  assert.ok(retinaSeeds(777).some((seed) => { for (let t = 8; t < 30; t += 0.01) if (glitchActive(t, seed)) return true; return false; }));
});

test("cada retina tiene su propia semilla y sus propios glitches", () => {
  const seeds = retinaSeeds(12345);
  assert.equal(seeds.length, RETINAS.length);
  assert.equal(new Set(seeds).size, RETINAS.length);
  const firsts = seeds.map((s) => glitchWindows(0, s)[0].start.toFixed(3));
  assert.ok(new Set(firsts).size >= 4);
});

test("una retina que mira a la cámara no gira", () => {
  const a = lookAngles({ x: 1, y: 0.5, z: -2 }, { x: 0, y: 0, z: 3 }, { x: 0, y: 0, z: 3 });
  assert.ok(Math.abs(a.yaw) < 1e-9 && Math.abs(a.pitch) < 1e-9);
});

test("con el objetivo a la derecha gira a la derecha; arriba, mira arriba", () => {
  const eye = { x: 0, y: 0, z: 0 };
  const cam = { x: 0, y: 0, z: 5 };
  assert.ok(lookAngles(eye, cam, { x: 1, y: 0, z: 4 }).yaw > 0);
  assert.ok(lookAngles(eye, cam, { x: 0, y: 1, z: 4 }).pitch > 0);
});

test("las retinas apagadas son invisibles por defecto (el blanco y negro queda desactivado)", () => {
  assert.equal(PROY.apagadas, "invisible");
  assert.equal(modoApagadas(""), "invisible");
});

test("hacer clic en ojo-1 lleva a vitalead.html y en ojo-2 a crushers.html", () => {
  assert.equal(urlProyecto(RETINAS[OJO_1].proyecto), "vitalead.html");
  assert.equal(urlProyecto(RETINAS[OJO_2].proyecto), "crushers.html");
  assert.equal(urlProyecto(null), null);
});

test("ojo-1 (derecha) abre Vitalead y ojo-2 (izquierda) abre Crushers; las demás, nada", () => {
  assert.equal(RETINAS[OJO_1].proyecto, "vitalead");
  assert.equal(RETINAS[OJO_2].proyecto, "crushers");
  assert.equal(RETINAS.filter((r) => r.proyecto).length, 2);
});

const CERRADO = { abierto: null, fueraDesde: null };

test("ventana: al pasar por encima de un ojo con proyecto se abre la suya", () => {
  assert.equal(popupProyecto(CERRADO, { hover: "vitalead", sobrePanel: false, t: 1 }).abierto, "vitalead");
});

test("ventana: sigue abierta mientras el cursor va del ojo a la ventana", () => {
  let s = popupProyecto(CERRADO, { hover: "vitalead", sobrePanel: false, t: 1 });
  s = popupProyecto(s, { hover: null, sobrePanel: false, t: 1.5 });
  assert.equal(s.abierto, "vitalead");
  s = popupProyecto(s, { hover: null, sobrePanel: true, t: 2 });
  assert.equal(s.abierto, "vitalead");
  s = popupProyecto(s, { hover: null, sobrePanel: true, t: 9 });
  assert.equal(s.abierto, "vitalead");
});

test("ventana: se cierra si el cursor pasa un rato fuera del ojo y de la ventana", () => {
  let s = popupProyecto(CERRADO, { hover: "crushers", sobrePanel: false, t: 1 });
  s = popupProyecto(s, { hover: null, sobrePanel: false, t: 1.1 });
  s = popupProyecto(s, { hover: null, sobrePanel: false, t: 1.1 + PROY.graciaPopup });
  assert.equal(s.abierto, null);
});

test("ventana: pasar al otro ojo cambia de proyecto", () => {
  let s = popupProyecto(CERRADO, { hover: "crushers", sobrePanel: false, t: 1 });
  s = popupProyecto(s, { hover: "vitalead", sobrePanel: false, t: 2 });
  assert.equal(s.abierto, "vitalead");
});

test("se puede volver al blanco y negro para comparar con ?apagadas=bn", () => {
  assert.equal(modoApagadas("?apagadas=bn"), "bn");
  assert.equal(modoApagadas("?apagadas=invisible"), "invisible");
  assert.equal(modoApagadas("?apagadas=otra"), "invisible");
});

test("los ojos de los proyectos no tienen glitches; los demás sí", () => {
  for (const r of RETINAS) assert.equal(conGlitch(r), !r.proyecto);
});

test("a los 4 s de acabar la carga, sin clic, los ojos de los proyectos vuelven a mirar de frente (antes 9 s)", () => {
  const ojo1 = RETINAS.find((r) => r.proyecto === "vitalead");
  const central = RETINAS[0];
  assert.equal(PROY.deFrenteTras, 4);
  assert.equal(miraDeFrente(ojo1, { t: 5.9, cargaFin: 2, clic: false }), false);
  assert.equal(miraDeFrente(ojo1, { t: 6, cargaFin: 2, clic: false }), true);
  assert.equal(miraDeFrente(ojo1, { t: 6, cargaFin: 2, clic: true }), false);
  assert.equal(miraDeFrente(ojo1, { t: 99, cargaFin: null, clic: false }), false);
  assert.equal(miraDeFrente(central, { t: 99, cargaFin: 2, clic: false }), false);
});

test("después, glitch de 3 s cada 5 s en los dos ojos a la vez, hasta el clic", () => {
  const [ojo2, ojo1] = RETINAS.filter((r) => r.proyecto);
  const g = (r, t, clic = false) => glitchDeEspera(r, { t, cargaFin: 0, clic });
  const t0 = PROY.deFrenteTras + PROY.glitchTras;
  assert.equal(PROY.glitchTras, 2);
  assert.equal(g(ojo1, t0 - 0.01), false);
  for (const t of [t0, t0 + 2.9, t0 + 5, t0 + 7.9, t0 + 50.5]) {
    assert.equal(g(ojo1, t), true, `t=${t}`);
    assert.equal(g(ojo2, t), true, `t=${t}`);
  }
  for (const t of [t0 + 3.1, t0 + 4.9, t0 + 8.5]) assert.equal(g(ojo1, t), false, `t=${t}`);
  assert.equal(g(ojo1, t0 + 1, true), false);
  assert.equal(g(RETINAS[0], t0 + 1), false);
});

test("modo ligero: en el móvil, salvo que la URL diga otra cosa", () => {
  assert.equal(modoLigero("", true), true);
  assert.equal(modoLigero("", false), false);
  assert.equal(modoLigero("?ligero=0", true), false);
  assert.equal(modoLigero("?ligero=1", false), true);
});

test("en el móvil (vertical) la retina central sube; en horizontal no cambia", () => {
  const central = RETINAS[0];
  assert.ok(retinaPlacement(central, 390 / 844).y > retinaPlacement({ ...central, syVertical: undefined }, 390 / 844).y);
  assert.deepEqual(retinaPlacement(central, 1.6), retinaPlacement({ ...central, syVertical: undefined }, 1.6));
});

test("antes del glitch de espera, las apagadas se transparentan un 33 % poco a poco (y siguen con sus glitches)", () => {
  const apagada = RETINAS.find((r) => r.color === false);
  const e = (t, clic = false) => ({ t, cargaFin: 0, clic });
  const t9 = PROY.deFrenteTras;
  // Las apagadas tienen sus glitches siempre, también durante la espera; las de
  // los proyectos, no (tienen el suyo de espera).
  assert.equal(glitchNormal(apagada), true);
  assert.equal(glitchNormal(RETINAS[0]), true);
  assert.equal(glitchNormal(RETINAS[OJO_1]), false);
  assert.equal(fundidoApagada(apagada, e(t9 - 0.1)), 1);
  const medio = fundidoApagada(apagada, e(t9 + PROY.glitchTras / 2));
  assert.ok(medio < 1 && medio > 0.67);
  assert.ok(Math.abs(fundidoApagada(apagada, e(t9 + PROY.glitchTras)) - 0.67) < 1e-9);
  assert.ok(Math.abs(fundidoApagada(apagada, e(t9 + 99)) - 0.67) < 1e-9);
  // la central y las de los proyectos no se transparentan
  for (const r of RETINAS.filter((r) => r.color !== false)) assert.equal(fundidoApagada(r, e(t9 + 99)), 1);
});

test("la central sigue el cursor, pero nerviosa, desde el primer glitch de espera hasta el clic", () => {
  const central = RETINAS.find((r) => r.central);
  assert.equal(central, RETINAS[0]);
  const t0 = PROY.deFrenteTras + PROY.glitchTras;
  const e = (t, clic = false) => ({ t, cargaFin: 0, clic });
  assert.equal(centralNerviosa(central, e(t0 - 0.1)), false);
  assert.equal(centralNerviosa(central, e(t0)), true);
  assert.equal(centralNerviosa(central, e(t0 + 30, true)), false);
  assert.equal(centralNerviosa(RETINAS[1], e(t0)), false);
  assert.equal(miraDeFrente(central, e(t0)), false); // no deja el cursor
});

test("los nervios: saltos pequeños y frecuentes, dentro de ±7° y ±5°", () => {
  const DEG = Math.PI / 180;
  const vistos = new Set();
  for (let t = 0; t < 5; t += 0.01) {
    const n = nervios(t);
    assert.ok(Math.abs(n.yaw) <= 7 * DEG + 1e-9 && Math.abs(n.pitch) <= 5 * DEG + 1e-9);
    vistos.add(n.yaw.toFixed(3));
  }
  assert.ok(vistos.size > 20);
});

test("el clic en un proyecto se recuerda al volver a la página, pero no al recargarla", async () => {
  const { clicRecordado } = await import("../assets/js/proyectos.js");
  assert.equal(clicRecordado("back_forward", "1"), true);
  assert.equal(clicRecordado("navigate", "1"), true);
  assert.equal(clicRecordado("reload", "1"), false);
  assert.equal(clicRecordado("navigate", null), false);
});

// Pantallas de móvil en vertical (iPhone con y sin barras, SE, 320 px y tableta), con el final
// del título y el principio del menú en px
const MOVILES = [[390, 844, 86, 783], [390, 664, 86, 603], [375, 553, 86, 492], [320, 568, 86, 507], [430, 932, 86, 871], [768, 1024, 116, 957]];
const trio = ([w, h, titulo, menu]) => {
  const libre = { arriba: 1 - (2 * titulo) / h, abajo: 1 - (2 * menu) / h };
  // En px: x e y del centro y radio
  return retinasActivas(true).map((r) => enMovil(r, w / h, libre)).map((r) => ({ ...r, x: ((r.sx + 1) * w) / 2, y: ((1 - r.sy) * h) / 2, r: (r.size * w) / 2 }));
};

test("móvil: la central en el eje y las otras dos simétricas, a la misma altura", () => {
  for (const m of MOVILES) {
    const [central, crushers, vitalead] = trio(m);
    assert.equal(central.sx, 0);
    assert.equal(crushers.sx, -vitalead.sx);
    assert.equal(crushers.sy, vitalead.sy);
  }
});

test("móvil: ningún ojo se corta, tapa a otro ni pisa el título o el menú", () => {
  for (const m of MOVILES) {
    const [w, , titulo, menu] = m;
    const ojos = trio(m);
    for (const o of ojos) {
      assert.ok(o.x - o.r > 0 && o.x + o.r < w, `${m}`);
      assert.ok(o.y - o.r > titulo && o.y + o.r < menu, `${m}`);
    }
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {
      assert.ok(Math.hypot(ojos[a].x - ojos[b].x, ojos[a].y - ojos[b].y) > ojos[a].r + ojos[b].r, `${m}`);
    }
  }
});

test("móvil: los ojos no se meten bajo el suelo", () => {
  for (const m of MOVILES) {
    for (const o of trio(m)) {
      const p = retinaPlacement(o, m[0] / m[1]);
      assert.ok(Math.abs(p.y - (o.sy * PROY.finalTan * o.d * m[1]) / m[0]) < 1e-9, `${m}`); // el suelo no lo empuja
    }
  }
});

test("en horizontal los ojos no cambian", () => {
  for (const r of RETINAS) assert.equal(enMovil(r, 844 / 390), r);
});
