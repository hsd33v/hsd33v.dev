import { test } from "node:test";
import assert from "node:assert/strict";
import { togglePanel } from "../assets/js/site/nav-logic.js";

test("con todo cerrado, pulsar Stack abre Stack", () => {
  assert.equal(togglePanel(null, "stack"), "stack");
});

test("volver a pulsar el mismo botón lo cierra", () => {
  assert.equal(togglePanel("stack", "stack"), null);
});

test("pulsar otro botón cambia de panel: solo uno abierto a la vez", () => {
  assert.equal(togglePanel("stack", "contacto"), "contacto");
});
