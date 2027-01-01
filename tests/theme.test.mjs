import { test } from "node:test";
import assert from "node:assert/strict";
import { THEMES, pickTheme } from "../assets/js/theme.js";

test("el tema naranja usa #ff5c00 y el verde se conserva para volver a él", () => {
  assert.equal(THEMES.naranja.accent, 0xff5c00);
  assert.equal(THEMES.verde.accent, 0x33ff66);
});

test("pickTheme: ?tema= manda, luego el atributo del html, y por defecto naranja", () => {
  assert.equal(pickTheme("?tema=verde", "naranja"), "verde");
  assert.equal(pickTheme("", "verde"), "verde");
  assert.equal(pickTheme("?tema=morado", "naranja"), "naranja");
  assert.equal(pickTheme("", undefined), "naranja");
});

test("tema mixto: escena en verde (rejillas, bruma y reflejos)", () => {
  assert.equal(THEMES.mixto.accent, 0x33ff66);
  assert.equal(pickTheme("", "mixto"), "mixto");
});
