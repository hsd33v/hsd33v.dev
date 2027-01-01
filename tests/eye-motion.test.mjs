import { test } from "node:test";
import assert from "node:assert/strict";
import { createEyeController, LIMITS } from "../assets/js/eye-motion.js";

/** Segundos que tarda el ojo en hacer el 90 % del giro hasta el borde de la pantalla. */
function tiempoDeRespuesta(dt) {
  const ojo = createEyeController();
  ojo.pointerMove(1, 0, 0);
  for (let t = dt; t < 2; t += dt) if (ojo.update(t, dt).yaw >= 0.9 * LIMITS.yaw) return t;
  return Infinity;
}

test("el ojo llega al cursor en menos de 0,26 s", () => {
  const t = tiempoDeRespuesta(1 / 60);
  assert.ok(t < 0.26, `${t}`);
});

test("no se pasa de largo ni tiembla, tampoco a pocos fotogramas por segundo", () => {
  for (const dt of [1 / 60, 1 / 20, 0.25]) {
    const ojo = createEyeController();
    ojo.pointerMove(1, 0, 0);
    let previo = 0;
    for (let t = dt; t < 1.5; t += dt) {
      const { yaw } = ojo.update(t, dt);
      assert.ok(yaw >= previo - 1e-9 && yaw <= LIMITS.yaw + 1e-9);
      previo = yaw;
    }
  }
});
