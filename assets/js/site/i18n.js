// Español e inglés sin recargar
import { EN } from "./textos-en.js";
import { idiomaInicial, normalizar } from "./idioma.js";

// No se traduce
const NO = "script, style, svg, canvas, #canal, #error, [aria-hidden='true'], #hora, #tiempo, .idiomas, .capturas-num";
const CLAVE = "hsd33v:idioma";

// ---- Textos ----

function elementosConTexto() {
  const padres = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode;
    if (n.data.trim() && !n.parentElement.closest(NO)) padres.add(n.parentElement);
  }
  return [...padres].filter((el) => {
    for (let a = el.parentElement; a; a = a.parentElement) if (padres.has(a)) return false;
    return true;
  });
}

const textos = elementosConTexto().map((el) => ({ el, es: el.innerHTML }));
const meta = document.querySelector('meta[name="description"]');
const fijos = { titulo: document.title, descripcion: meta?.content ?? "" };
const etiquetas = ["aria-label", "aria-roledescription"].flatMap((atributo) =>
  [...document.querySelectorAll(`[${atributo}]`)]
    .filter((el) => !el.closest(".idiomas"))
    .map((el) => ({ el, atributo, es: el.getAttribute(atributo) })),
);
const capturas = [...document.querySelectorAll("img[data-texto]")].map((img) => ({ img, es: img.dataset.texto }));

const traducir = (es, idioma) => (idioma === "en" ? EN[normalizar(es)] ?? es : es);

// ---- Cambio de idioma ----

let actual = "es";

function aplicar(idioma, { avisar = true } = {}) {
  actual = idioma;
  document.documentElement.lang = idioma;
  for (const t of textos) t.el.innerHTML = traducir(t.es, idioma);
  document.title = traducir(fijos.titulo, idioma);
  if (meta) meta.content = traducir(fijos.descripcion, idioma);
  for (const e of etiquetas) e.el.setAttribute(e.atributo, traducir(e.es, idioma));
  for (const c of capturas) {
    c.img.dataset.texto = traducir(c.es, idioma);
    c.img.alt = c.img.dataset.texto;
  }
  for (const b of document.querySelectorAll("[data-idioma]")) {
    b.setAttribute("aria-pressed", String(b.dataset.idioma === idioma));
  }
  if (avisar) document.dispatchEvent(new CustomEvent("idioma", { detail: { idioma } }));
}

window.__idioma = () => actual;

// ---- Botón ES / EN ----

const selector = document.createElement("div");
selector.className = "idiomas luz-naranja";
selector.setAttribute("role", "group");
selector.setAttribute("aria-label", "Idioma / Language");
selector.innerHTML =
  '<button type="button" data-idioma="es" lang="es">ES</button><span aria-hidden="true"> / </span>' +
  '<button type="button" data-idioma="en" lang="en">EN</button>';
document.body.append(selector);
selector.addEventListener("click", (e) => {
  const idioma = e.target.closest("[data-idioma]")?.dataset.idioma;
  if (!idioma || idioma === actual) return;
  try { sessionStorage.setItem(CLAVE, idioma); } catch {}
  aplicar(idioma);
});

let guardado = null;
try { guardado = sessionStorage.getItem(CLAVE); } catch {}
aplicar(idiomaInicial(navigator.languages ?? [navigator.language], guardado), { avisar: false });
