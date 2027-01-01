// Tecleo del texto, letra a letra
import { planRenglones, letrasVisibles, LOAD_LETTER_VENTANA, LOAD_LETTER_CONTENIDO, LOAD_LETTER_HEADER } from "./loadLetterTime.js";
import { teclaSalta } from "./teclas.js";

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Nunca se teclea
const NUNCA = "#canal, #error, script, style, noscript, svg, canvas, [hidden], [aria-hidden='true']";
const MENU = document.querySelector("nav.pill");
const estado = (window.__loadLetter = { done: false });

// ---- Letras y líneas ----

function nodosDeTexto(raiz, excluir) {
  const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      !n.data.trim() || n.parentElement.closest(excluir) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const nodos = [];
  while (walker.nextNode()) nodos.push(walker.currentNode);
  return nodos;
}

// Una <span> por letra
function envolver(nodos) {
  const envoltorios = [];
  const letras = [];
  for (const nodo of nodos) {
    const env = document.createElement("span");
    env.className = "load-letter";
    for (const c of nodo.data) {
      if (/\s/.test(c)) {
        env.append(c);
        continue;
      }
      const s = document.createElement("span");
      s.className = "tc";
      s.textContent = c;
      env.append(s);
      letras.push(s);
    }
    envoltorios.push({ env, texto: nodo.data });
    nodo.replaceWith(env);
  }
  return { envoltorios, letras };
}

// Agrupa las letras por línea
function lineas(letras) {
  const out = [];
  let actual = null;
  let top = null;
  for (const s of letras) {
    const r = s.getBoundingClientRect();
    if (actual && Math.abs(r.top - top) < r.height / 2) {
      actual.push(s);
      continue;
    }
    actual = [s];
    top = r.top;
    out.push(actual);
  }
  return out;
}

const medida = (fila) => ({ top: fila[0].getBoundingClientRect().top, n: fila.length });

// ---- Un bloque ----

function loadLetter(raiz, excluir, { listo = () => true, alAcabar = () => {}, opciones = {} } = {}) {
  const { envoltorios, letras } = envolver(nodosDeTexto(raiz, excluir));
  let filas = null;
  let plan = null;
  let vistas = null;
  let t0 = null;
  let hecho = false;

  function terminar() {
    if (hecho) return;
    hecho = true;
    for (const { env, texto } of envoltorios) env.replaceWith(document.createTextNode(texto));
    alAcabar(plan);
  }

  function tick() {
    const now = performance.now();
    if (hecho) return;
    if (!listo()) return requestAnimationFrame(tick);
    if (t0 === null) {
      t0 = now;
      filas = lineas(letras);
      plan = planRenglones(filas.map(medida), opciones);
      vistas = filas.map(() => 0);
    }
    const t = (now - t0) / 1000;
    filas.forEach((f, i) => {
      const n = letrasVisibles(t, plan.inicios[i], f.length, plan.cpsLineas[i]);
      for (let k = vistas[i]; k < n; k++) f[k].className = "";
      vistas[i] = n;
    });
    if (t >= plan.fin) return terminar();
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
  return { terminar };
}

// ---- La página ----

function canalTerminado() {
  return !document.getElementById("canal") || window.__canal?.done;
}

// La ventana se enciende antes de teclear
const ventana = document.querySelector(".ficha");
let ventanaAbierta = !ventana || reduced;
if (!ventanaAbierta) document.documentElement.classList.add("ventana-cerrada");
let menuArranca = ventana && !reduced ? null : 0;
let menuListo = ventanaAbierta;
if (!menuListo) document.documentElement.classList.add("menu-cerrado");
function encenderMenu() {
  const nav = document.querySelector("nav.pill");
  const listo = () => {
    nav.classList.remove("encendiendo");
    menuListo = true;
  };
  nav.addEventListener("animationend", (e) => e.target === nav && listo());
  setTimeout(listo, 1200);
  nav.classList.add("encendiendo");
  document.documentElement.classList.remove("menu-cerrado");
}
function listoParaTeclear() {
  if (!canalTerminado()) return false;
  if (ventanaAbierta) return true;
  if (!ventana.classList.contains("encendiendo")) {
    const abrir = () => {
      if (ventanaAbierta) return;
      ventana.classList.remove("encendiendo");
      ventanaAbierta = true;
    };
    ventana.addEventListener("animationend", (e) => e.target === ventana && abrir());
    setTimeout(abrir, 1200); // por si no acaba la animación
    ventana.classList.add("encendiendo");
    encenderMenu();
    document.documentElement.classList.remove("ventana-cerrada");
  }
  return false;
}

// Teclea por tandas, de arriba abajo
function loadLetterPage(raiz, excluir, { listo, alPrincipio }) {
  // data-tardio: texto que llega de internet
  const { envoltorios, letras } = envolver(nodosDeTexto(raiz, `${excluir}, [data-tardio]`));
  const enCola = new Set();
  const activas = [];
  const filaDe = new Map();
  let filas = null;
  let quedan = 0;
  let primera = null;
  let libreDesde = 0;
  let hecho = false;
  const programadas = new Set();
  let contenidoSeguido = false;
  const obs = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        obs.unobserve(e.target);
        const f = filaDe.get(e.target);
        if (!programadas.has(f)) enCola.add(f);
      }
    },
    { rootMargin: "0px 0px -6% 0px" },
  );

  function mostrar(fila) {
    for (const s of fila) s.className = "";
  }

  const arribaDelTodo = (f) => f[0].getBoundingClientRect().top + scrollY;

  function principio() {
    if (primera === 0) return;
    primera = 0;
    alPrincipio();
  }

  function acabar() {
    hecho = true;
    principio();
    obs.disconnect();
    for (const { env, texto } of envoltorios) env.replaceWith(document.createTextNode(texto));
  }

  function saltar() {
    if (hecho || filas === null) return;
    for (const a of activas.splice(0)) mostrar(a.fila), quedan--;
    for (const f of enCola) mostrar(f), quedan--;
    enCola.clear();
    principio();
    if (quedan === 0) acabar();
  }

  function tick() {
    if (hecho) return;
    const now = performance.now();
    if (!listo()) return requestAnimationFrame(tick);
    if (filas === null) {
      estado.empezado = true;
      const tardio = envolver([...raiz.querySelectorAll("[data-tardio]")].flatMap((el) => nodosDeTexto(el, excluir)));
      envoltorios.push(...tardio.envoltorios);
      letras.push(...tardio.letras);
      filas = lineas(letras);
      quedan = filas.length;
      for (const f of filas) {
        filaDe.set(f[0], f);
        obs.observe(f[0]);
      }
      if (!filas.length) return acabar();
      // Mismo orden aunque se recargue más abajo
      if (ventana) {
        for (const f of filas) {
          if (!f[0].closest(".ficha, header.brand, .idiomas") && arribaDelTodo(f) >= innerHeight) continue;
          obs.unobserve(f[0]);
          enCola.add(f);
        }
      }
    }
    // Tras el h1, sigue sin esperar al scroll
    const h1Pagina = ventana && document.querySelector("main h1");
    const contenido = (f) => Boolean(h1Pagina) && Boolean(f[0].closest("main")) && !h1Pagina.contains(f[0]) &&
      Boolean(h1Pagina.compareDocumentPosition(f[0]) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (!contenidoSeguido && [...enCola].some((f) => contenido(f) || (h1Pagina && h1Pagina.contains(f[0])))) {
      contenidoSeguido = true;
      const desde = Math.min(...filas.filter(contenido).map(arribaDelTodo));
      for (const f of filas) {
        if (programadas.has(f) || enCola.has(f) || f[0].closest("header.brand, .idiomas")) continue;
        if (!contenido(f) && arribaDelTodo(f) > desde) continue;
        obs.unobserve(f[0]);
        enCola.add(f);
      }
    }
    if (enCola.size) {
      // Tanda nueva
      const tanda = filas.filter((f) => enCola.has(f));
      for (const f of tanda) programadas.add(f);
      enCola.clear();
      const enVentana = (f) => f[0].closest(".ficha");
      const topVentana = ventana ? ventana.getBoundingClientRect().top : Infinity;
      const arriba = (f) => !enVentana(f) && f[0].getBoundingClientRect().top < topVentana;
      const h1 = ventana && document.querySelector("main h1");
      const trasH1 = (f) => Boolean(h1) && !h1.contains(f[0]) && Boolean(h1.compareDocumentPosition(f[0]) & Node.DOCUMENT_POSITION_FOLLOWING);
      const enHeader = (f) => Boolean(f[0].closest("header.brand, .idiomas"));
      const abajo = (f) => !enVentana(f) && !arriba(f) && !enHeader(f);
      let base = Math.max(now, libreDesde);
      for (const [grupo, opciones] of [
        [tanda.filter(enHeader), LOAD_LETTER_HEADER],
        [tanda.filter((f) => arriba(f) && !enHeader(f)), {}],
        [tanda.filter(enVentana), LOAD_LETTER_VENTANA],
        [tanda.filter((f) => abajo(f) && !trasH1(f)), {}],
        [tanda.filter((f) => abajo(f) && trasH1(f)), LOAD_LETTER_CONTENIDO],
      ]) {
        if (!grupo.length) continue;
        const plan = planRenglones(grupo.map(medida), opciones);
        grupo.forEach((fila, i) => activas.push({ fila, inicio: base + plan.inicios[i] * 1000, cps: plan.cpsLineas[i], vistas: 0 }));
        if (opciones === LOAD_LETTER_VENTANA && menuArranca === null) menuArranca = base;
        base += plan.fin * 1000;
      }
      libreDesde = base;
      if (primera === null) primera = base;
    }
    for (let i = activas.length - 1; i >= 0; i--) {
      const a = activas[i];
      const n = letrasVisibles((now - a.inicio) / 1000, 0, a.fila.length, a.cps);
      for (let k = a.vistas; k < n; k++) a.fila[k].className = "";
      a.vistas = n;
      if (n < a.fila.length) continue;
      activas.splice(i, 1);
      quedan--;
    }
    if (primera !== null && now >= primera) principio();
    if (quedan === 0) return acabar();
    requestAnimationFrame(tick);
  }

  function parar() {
    if (!hecho) acabar();
  }

  requestAnimationFrame(tick);
  return { saltar, parar };
}

// Para textos que llegan después
window.__loadLetterText = (el, texto) => {
  el.textContent = texto;
  if (!reduced) loadLetter(el, NUNCA);
};

if (reduced) {
  estado.done = true;
} else {
  let pagina = loadLetterPage(document.body, `${NUNCA}, nav.pill, .desplegable`, {
    listo: listoParaTeclear,
    alPrincipio: () => {
      estado.done = true;
    },
  });
  window.addEventListener("pointerdown", (e) => pagina.saltar(e));
  window.addEventListener("keydown", (e) => { if (teclaSalta(e)) pagina.saltar(e); });
  document.addEventListener("idioma", () => {
    pagina.parar();
    pagina = loadLetterPage(document.body, `${NUNCA}, nav.pill, .desplegable`, { listo: () => true, alPrincipio: () => {} });
    if (MENU) loadLetter(MENU, NUNCA, { opciones: LOAD_LETTER_HEADER });
  });
  if (MENU) {
    loadLetter(MENU, NUNCA, {
      listo: () =>
        canalTerminado() && menuListo && MENU.classList.contains("is-visible") &&
        menuArranca !== null && performance.now() >= menuArranca,
      opciones: LOAD_LETTER_HEADER,
    });
  }
  observarDesplegables();
}

function observarDesplegables() {
  const activos = new Map();
  const obs = new MutationObserver((cambios) => {
    for (const { target: panel, oldValue } of cambios) {
      if ((oldValue !== null) === panel.hidden) continue;
      activos.get(panel)?.terminar();
      activos.delete(panel);
      if (panel.hidden) continue;
      activos.set(panel, loadLetter(panel, NUNCA, { alAcabar: () => activos.delete(panel) }));
    }
  });
  for (const panel of document.querySelectorAll(".desplegable")) {
    obs.observe(panel, { attributes: true, attributeFilter: ["hidden"], attributeOldValue: true });
  }
}
