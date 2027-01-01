import { test } from "node:test";
import assert from "node:assert/strict";
import { teclaSalta } from "../assets/js/site/teclas.js";

test("las modificadoras solas no saltan la entrada", () => {
  for (const key of ["Shift", "Control", "Alt", "Meta", "CapsLock"]) assert.equal(teclaSalta({ key }), false, key);
  assert.equal(teclaSalta({ key: "Meta", metaKey: true }), false);
});

test("los atajos con Cmd, Ctrl o Alt tampoco", () => {
  assert.equal(teclaSalta({ key: "c", metaKey: true }), false);
  assert.equal(teclaSalta({ key: "Tab", ctrlKey: true }), false);
});

test("cualquier otra tecla sí, también con Shift", () => {
  for (const key of ["Enter", " ", "Escape", "a", "Tab"]) assert.equal(teclaSalta({ key }), true, key);
  assert.equal(teclaSalta({ key: "Tab", shiftKey: true }), true);
});
