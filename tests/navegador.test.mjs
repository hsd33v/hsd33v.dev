import { test } from "node:test";
import assert from "node:assert/strict";
import { conHalo, esSafari } from "../assets/js/navegador.js";

const WEBKIT = "AppleWebKit/605.1.15 (KHTML, like Gecko)";
const SAFARI = [
  `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT} Version/17.6 Safari/605.1.15`,
  `Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) ${WEBKIT} Version/17.6 Mobile/15E148 Safari/604.1`,
  `Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) ${WEBKIT} CriOS/126.0 Mobile/15E148 Safari/604.1`,
];
const OTROS = [
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:127.0) Gecko/20100101 Firefox/127.0",
];

test("reconoce Safari en el Mac y cualquier navegador del iPhone (todos usan su motor)", () => {
  for (const ua of SAFARI) assert.equal(esSafari(ua), true, ua);
  for (const ua of OTROS) assert.equal(esSafari(ua), false, ua);
});

test("sin halo solo en Safari, salvo que la URL diga otra cosa", () => {
  assert.equal(conHalo("", SAFARI[0]), false);
  assert.equal(conHalo("", OTROS[0]), true);
  assert.equal(conHalo("?halo=1", SAFARI[0]), true);
  assert.equal(conHalo("?halo=0", OTROS[0]), false);
});
