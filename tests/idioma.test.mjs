import { test } from "node:test";
import assert from "node:assert/strict";
import { idiomaInicial, normalizar } from "../assets/js/site/idioma.js";
import { EN } from "../assets/js/site/textos-en.js";

test("el idioma inicial es el del navegador", () => {
  assert.equal(idiomaInicial(["es-ES", "en"], null), "es");
  assert.equal(idiomaInicial(["en-GB"], null), "en");
  assert.equal(idiomaInicial(["fr-FR", "es"], null), "es");
  assert.equal(idiomaInicial(["fr-FR"], null), "en"); // ni español ni inglés: inglés
});

test("lo elegido a mano en la visita manda sobre el navegador", () => {
  assert.equal(idiomaInicial(["es-ES"], "en"), "en");
  assert.equal(idiomaInicial(["en-US"], "es"), "es");
  assert.equal(idiomaInicial(["en-US"], "xx"), "en");
});

test("las claves del inglés ya están normalizadas y hay traducción del menú", () => {
  for (const k of Object.keys(EN)) assert.equal(normalizar(k), k);
  assert.equal(EN["Inicio"], "Home");
  assert.equal(EN["Sobre mí"], "About");
  assert.ok(Object.keys(EN).length > 100);
});
