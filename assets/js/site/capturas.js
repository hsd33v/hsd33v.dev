// Slider de capturas
import { LOAD_LETTER, RITMO, letrasVisibles } from "./loadLetterTime.js";

const INTERVALO = 6000;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

for (const raiz of document.querySelectorAll(".capturas")) iniciar(raiz);

function iniciar(raiz) {
  const marco = raiz.querySelector(".capturas-marco");
  const imgs = [...marco.querySelectorAll("img")];
  const texto = raiz.querySelector(".capturas-texto");
  const num = raiz.querySelector(".capturas-num");
  const barra = raiz.querySelector(".capturas-barra > i");
  const total = String(imgs.length).padStart(2, "0");
  let actual = 0;
  let transcurrido = 0;
  let ultimo = null;
  let pausado = false;

  function mostrar(i) {
    imgs[actual].classList.remove("activa");
    actual = (i + imgs.length) % imgs.length;
    const img = imgs[actual];
    img.classList.add("activa");
    marco.href = img.dataset.url;
    loadLetter(num, `${String(actual + 1).padStart(2, "0")} / ${total}`);
    loadLetter(texto, img.dataset.texto);
    transcurrido = 0;
  }

  // ---- Tecleo ----

  const loadLetters = new Map();
  function loadLetter(el, frase) {
    cancelAnimationFrame(loadLetters.get(el));
    if (reduced) {
      el.textContent = frase;
      return;
    }
    el.textContent = "";
    const letras = [];
    for (const c of frase) {
      if (/\s/.test(c)) {
        el.append(c);
        continue;
      }
      const s = document.createElement("span");
      s.className = "tc";
      s.textContent = c;
      el.append(s);
      letras.push(s);
    }
    const t0 = performance.now();
    let vistas = 0;
    const paso = (now) => {
      const n = letrasVisibles((now - t0) / 1000, 0, letras.length, LOAD_LETTER.cps * RITMO);
      for (let k = vistas; k < n; k++) letras[k].className = "";
      vistas = n;
      if (n < letras.length) {
        loadLetters.set(el, requestAnimationFrame(paso));
        return;
      }
      loadLetters.delete(el);
      el.textContent = frase;
    };
    loadLetters.set(el, requestAnimationFrame(paso));
  }

  // ---- Avance automático ----

  function tick(now) {
    requestAnimationFrame(tick);
    if (ultimo === null || pausado || document.hidden || !window.__loadLetter?.done) {
      ultimo = now;
      return;
    }
    transcurrido += now - ultimo;
    ultimo = now;
    barra.style.width = `${Math.min(1, transcurrido / INTERVALO) * 100}%`;
    if (transcurrido >= INTERVALO) mostrar(actual + 1);
  }

  document.addEventListener("idioma", () => loadLetter(texto, imgs[actual].dataset.texto));

  raiz.querySelector("[data-capturas='anterior']").addEventListener("click", () => mostrar(actual - 1));
  raiz.querySelector("[data-capturas='siguiente']").addEventListener("click", () => mostrar(actual + 1));

  if (reduced) {
    barra.parentElement.hidden = true;
    return;
  }
  const pausar = (v) => () => (pausado = v);
  raiz.addEventListener("pointerenter", pausar(true));
  raiz.addEventListener("pointerleave", pausar(false));
  raiz.addEventListener("focusin", pausar(true));
  raiz.addEventListener("focusout", pausar(false));
  requestAnimationFrame(tick);
}
