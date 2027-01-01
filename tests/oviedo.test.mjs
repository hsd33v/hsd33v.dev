import { test } from "node:test";
import assert from "node:assert/strict";
import { OVIEDO, GLOBO, proyectarGlobo, giroGlobo, textoTiempo, urlTiempo } from "../assets/js/site/oviedo.js";
import { TIERRA } from "../assets/js/site/tierra.js";

test("el globo tiene tierra en todos los continentes y en Asturias", () => {
  assert.equal(TIERRA.length % 2, 0);
  assert.ok(TIERRA.length / 2 > 1500);
  const cerca = (lat, lon, d) => {
    for (let i = 0; i < TIERRA.length; i += 2) if (Math.abs(TIERRA[i] - lat) < d && Math.abs(TIERRA[i + 1] - lon) < d) return true;
    return false;
  };
  assert.ok(cerca(OVIEDO.lat, OVIEDO.lon, 3)); // norte de España
  assert.ok(cerca(0, 20, 5)); // África
  assert.ok(cerca(-15, -55, 5)); // Sudamérica
  assert.ok(!cerca(0, -30, 5)); // en medio del Atlántico, nada
});

test("al empezar, Oviedo está de frente", () => {
  const o = proyectarGlobo(OVIEDO, giroGlobo(0));
  assert.ok(o.z > 0.7, `z ${o.z}`);
});

test("la Tierra gira hacia el este: lo de delante se mueve a la derecha y vuelve tras una vuelta", () => {
  const a = proyectarGlobo({ lat: 0, lon: 0 }, 0, 0);
  const b = proyectarGlobo({ lat: 0, lon: 0 }, 10, 0);
  assert.ok(b.x > a.x);
  const t1 = proyectarGlobo(OVIEDO, giroGlobo(0));
  const t2 = proyectarGlobo(OVIEDO, giroGlobo(GLOBO.vuelta));
  for (const k of ["x", "y", "z"]) assert.ok(Math.abs(t1[k] - t2[k]) < 1e-9);
  const mitad = proyectarGlobo(OVIEDO, giroGlobo(GLOBO.vuelta / 2));
  assert.ok(mitad.z < 0); // media vuelta después, Oviedo está detrás
});

test("el eje está inclinado 23,44° (el polo norte no queda vertical)", () => {
  const polo = proyectarGlobo({ lat: 90, lon: 0 }, 0);
  assert.ok(Math.abs(Math.atan2(-polo.x, polo.y) * 180 / Math.PI - 23.44) < 1e-6);
  for (let i = 0; i < 200; i += 2) {
    const p = proyectarGlobo({ lat: TIERRA[i], lon: TIERRA[i + 1] }, 37);
    assert.ok(Math.abs(Math.hypot(p.x, p.y, p.z) - 1) < 1e-9);
  }
});

test("el tiempo, en palabras", () => {
  assert.equal(textoTiempo(12.4, 3), "12 °C · NUBLADO");
  assert.equal(textoTiempo(-0.4, 0), "0 °C · DESPEJADO");
  assert.equal(textoTiempo(8, 63), "8 °C · LLUVIA");
  assert.equal(textoTiempo(8, 1234), "8 °C");
  assert.equal(textoTiempo(undefined, 3), "--");
});

test("la consulta va a Open-Meteo con las coordenadas de Oviedo", () => {
  const u = new URL(urlTiempo());
  assert.equal(u.hostname, "api.open-meteo.com");
  assert.equal(u.searchParams.get("latitude"), "43.3614");
  assert.ok(u.searchParams.get("current").includes("weather_code"));
});

test("el tiempo también en inglés", () => {
  assert.equal(textoTiempo(12.4, 3, "en"), "12 °C · CLOUDY");
  assert.equal(textoTiempo(8, 63, "en"), "8 °C · RAIN");
  assert.equal(textoTiempo(8, 63), "8 °C · LLUVIA");
});
