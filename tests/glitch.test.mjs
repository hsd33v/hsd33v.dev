import { test } from "node:test";
import assert from "node:assert/strict";
import { GLITCH, glitchWindows, glitchActive, noiseClock } from "../assets/js/glitch.js";

const DT = 0.001;
const SEEDS = [1, 7, 33, 2024, 987654];

test("valores pedidos: 8 s después de acabar el fondo, ciclos de 11 s, 3 glitches de 198 ms y uno de ellos de 396 ms", () => {
  assert.equal(GLITCH.start, 8); // s desde que termina el aumento de profundidad
  assert.equal(GLITCH.period, 11);
  assert.equal(GLITCH.perPeriod, 3);
  assert.equal(GLITCH.duration, 0.198); // 99 ms × 2
  assert.equal(GLITCH.longDuration, 0.396); // 99 ms × 4
});

test("en los 8 s siguientes al aumento de profundidad no hay ningún glitch", () => {
  for (const seed of SEEDS) for (let t = -10; t < 8; t += 0.01) assert.equal(glitchActive(t, seed), false);
});

test("cada ciclo: 3 glitches, dos de 198 ms y uno de 396 ms, sin solaparse", () => {
  for (const seed of SEEDS) {
    for (let cycle = 0; cycle < 3; cycle++) {
      const w = glitchWindows(cycle, seed);
      assert.equal(w.length, 3);
      assert.deepEqual(w.map((x) => x.duration).sort(), [0.198, 0.198, 0.396]);
      for (let i = 1; i < 3; i++) assert.ok(w[i].start - (w[i - 1].start + w[i - 1].duration) >= 1, "demasiado juntos");
      assert.ok(w[0].start >= 0 && w[2].start + w[2].duration <= GLITCH.period);

      const t0 = GLITCH.start + cycle * GLITCH.period;
      let edges = 0, on = 0, prev = false;
      for (let t = t0; t < t0 + GLITCH.period; t += DT) {
        const a = glitchActive(t, seed);
        if (a && !prev) edges++;
        if (a) on++;
        prev = a;
      }
      assert.equal(edges, 3, `semilla ${seed}, ciclo ${cycle}`);
      assert.ok(Math.abs(on * DT - 0.792) < 0.005, `encendido ${on * DT} s`);
    }
  }
});

test("con otra semilla (otra carga de la página) cambian los momentos y cuál es el largo", () => {
  const longIndex = (seed) => glitchWindows(0, seed).findIndex((w) => w.duration === 0.396);
  const firsts = SEEDS.map((s) => glitchWindows(0, s)[0].start);
  assert.ok(new Set(firsts).size > 1, "siempre a la misma hora");
  assert.ok(new Set(SEEDS.concat([3, 4, 5, 6, 8, 9]).map(longIndex)).size > 1, "el largo siempre es el mismo");
  assert.deepEqual(glitchWindows(2, 33), glitchWindows(2, 33), "misma semilla, mismo resultado");
});

test("el reloj del ruido de TV se mantiene pequeño aunque la página lleve horas abierta", () => {
  // Con números grandes la GPU pierde precisión y el ruido sale negro.
  for (const t of [0, 25, 61, 600, 3600, 86400]) {
    const c = noiseClock(t);
    assert.ok(c >= 0 && c < 60, `reloj ${c} para t=${t}`);
  }
  assert.ok(noiseClock(30.5) !== noiseClock(30.6), "el ruido debe seguir cambiando");
});
