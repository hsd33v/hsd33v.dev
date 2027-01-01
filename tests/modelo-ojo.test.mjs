import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { MODELOS, modeloOjos, archivoOjos, enBola, BOLA, GLOBO, abrirHueco, piezasIris } from "../assets/js/modelo-ojo.js";

const RAIZ = new URL("../", import.meta.url);

test("manda la URL, luego el HTML y, si ninguno vale, el iris", () => {
  assert.equal(modeloOjos("?ojos=globo", "iris"), "globo");
  assert.equal(modeloOjos("", "sin-globo"), "sin-globo");
  assert.equal(modeloOjos("?ojos=otro", "globo"), "globo");
  assert.equal(modeloOjos("?ojos=otro", undefined), "iris");
});

test("proyectos.html elige un modelo que existe", () => {
  const html = readFileSync(new URL("proyectos.html", RAIZ), "utf8");
  assert.ok(MODELOS.includes(html.match(/data-ojos="([^"]*)"/)?.[1]));
});

test("cada modelo tiene su archivo, y el del iris pesa menos de la mitad que el del globo", () => {
  const peso = (m) => statSync(new URL(`assets/models/${archivoOjos(m)}`, RAIZ)).size;
  for (const m of MODELOS) assert.ok(existsSync(new URL(`assets/models/${archivoOjos(m)}`, RAIZ)));
  assert.ok(peso("iris") < peso("globo") / 2);
});

test("el iris enrollado queda sobre la bola: el centro delante y el borde casi de perfil", () => {
  assert.deepEqual(enBola(0, 0), { x: 0, y: 0, z: 1 });
  for (const r of [0.1, 0.25, BOLA.borde]) {
    const p = enBola(r * Math.cos(1), r * Math.sin(1));
    assert.ok(Math.abs(Math.hypot(p.x, p.y, p.z) - 1) < 1e-9);
    assert.ok(Math.abs(Math.atan2(p.y, p.x) - 1) < 1e-9); // cada fibra conserva su dirección
  }
  assert.ok(enBola(BOLA.borde, 0).x > 0.99);
});

const HUECO = { r: Math.sqrt(1 - 0.9075 ** 2), z: 0.9075 };

test("globo: el hueco de la esclera encaja con el iris, sea cual sea su tamaño", () => {
  for (const k of [1, 1.11, GLOBO.iris]) {
    const { escala, z } = piezasIris(k);
    const p = abrirHueco(HUECO.r, 0, HUECO.z, k);
    assert.ok(Math.abs(p.x - HUECO.r * escala) < 1e-9);
    assert.ok(Math.abs(p.z - (HUECO.z * escala + z)) < 1e-9);
  }
});

test("globo: la esclera no cambia de tamaño y por detrás no se mueve", () => {
  const p = abrirHueco(0.6, 0.3, -0.4);
  assert.ok(Math.abs(Math.hypot(p.x, p.y, p.z) - Math.hypot(0.6, 0.3, 0.4)) < 1e-9);
  assert.deepEqual(abrirHueco(0, 0, -1), { x: 0, y: 0, z: -1 });
});
