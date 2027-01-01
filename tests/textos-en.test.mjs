// Avisa si un texto en español de las páginas no tiene inglés en textos-en.js: sin su clave, ese
// texto sale en español en la versión inglesa sin que nada lo diga.
//
// Si falla al cambiar un texto: añade su inglés en assets/js/site/textos-en.js con la clave que
// sale en el aviso. Si el texto es igual en los dos idiomas (un nombre, una tecnología), añádelo a
// IGUALES, aquí abajo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { EN } from "../assets/js/site/textos-en.js";
import { normalizar } from "../assets/js/site/idioma.js";
import { htmlPaneles } from "../assets/js/site/paneles.js";

const RAIZ = new URL("../", import.meta.url);

// Textos que se escriben igual en español y en inglés.
const IGUALES = new Set([
  "Crushers · hsd33v",
  "hsd33v",
  "// web_dev",
  "STACK",
  "WooCommerce · PHP · js · Tailwind",
  "WEB",
  "crushers.hsd33v.dev ↗",
  "‹",
  "›",
  "<span>02</span> // CRUSHERS",
  "<span>02</span> // CUSTOM THEME",
  "<span>03</span> // WOOCOMMERCE",
  "<span>04</span> // MU-PLUGINS",
  "<span>07</span> // STACK",
  "WordPress · WooCommerce · PHP",
  "Tailwind CSS 3.4 · PostCSS · JavaScript (vanilla)",
  "GSAP + ScrollTrigger · model-viewer · Local · Hostinger",
  "<span>01</span> // VITALEAD",
  "WordPress · WooCommerce · PHP · Tailwind · JS",
  "CLICK THE EYE",
  "+",
  "WordPress · WooCommerce · PHP · Tailwind · GSAP",
  "Vitalead",
  "Crushers",
  "HUGO",
  "********",
  "WEB / FRONT-END",
  "HTML + CSS + JS",
  "VScode",
  "33V-2026-HS",
  "REF",
  "33V-2026 / BIO",
  "01 / 01",
  "Vitalead · hsd33v",
  "404 · hsd33v",
  "33V-2026 / 404",
  "E-COMMERCE · CUSTOM-THEME",
  "WooCommerce · PHP · JS · Tailwind",
  "vitalead.hsd33v.dev ↗",
  "Node.js + sharp (WebP) · Local · Hostinger",
  "<span>03</span> // STACK",
  "HTML",
  "CSS",
  "JavaScript",
  "PHP",
  "WordPress",
  "WooCommerce",
  "Tailwind CSS",
  "mail@hsd33v.dev",
  "GitHub",
  "https://github.com/hsd33v",
  "LinkedIn",
  "https://www.linkedin.com/in/hsd33v",
]);

// ---- Lectura del HTML (lo justo para estas páginas, sin dependencias) ----

const SIN_CIERRE = new Set(["area", "br", "hr", "img", "input", "link", "meta", "source", "wbr"]);
const SOLO_TEXTO = new Set(["script", "style"]);
// Un bloque nuevo cierra el <p> que siga abierto, como hace el navegador.
const CIERRA_P = /^(address|article|aside|blockquote|div|dl|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|main|nav|ol|p|pre|section|table|ul)$/;
const ETIQUETA = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/gi;

const sinEntidades = (t) => t.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

function atributosDe(texto) {
  const out = {};
  for (const [, nombre, a, b, c] of texto.matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    out[nombre.toLowerCase()] = sinEntidades(a ?? b ?? c ?? "");
  }
  return out;
}

/** Árbol { tag, attrs, hijos } y las etiquetas mal cerradas que haya por el camino. */
function leer(html) {
  const raiz = { tag: "#raiz", attrs: {}, hijos: [], padre: null };
  const mal = [];
  let actual = raiz;
  let pos = 0;
  const cerrarP = () => {
    if (actual.tag !== "p") return;
    mal.push("<p> sin cerrar");
    actual = actual.padre;
  };
  ETIQUETA.lastIndex = 0;
  for (let m; (m = ETIQUETA.exec(html)); ) {
    if (m.index > pos) actual.hijos.push(html.slice(pos, m.index));
    pos = ETIQUETA.lastIndex;
    const tag = m[2]?.toLowerCase();
    if (!tag) continue; // comentario o doctype
    if (m[1]) {
      let n = actual;
      while (n && n.tag !== tag) n = n.padre;
      if (!n) {
        mal.push(`</${tag}> sin abrir`);
        continue;
      }
      for (; actual !== n; actual = actual.padre) mal.push(`<${actual.tag}> sin cerrar`);
      actual = n.padre;
      continue;
    }
    if (CIERRA_P.test(tag)) cerrarP();
    const nodo = { tag, attrs: atributosDe(m[3]), crudo: m[3].replace(/\s+/g, " "), hijos: [], padre: actual };
    actual.hijos.push(nodo);
    if (SOLO_TEXTO.has(tag)) {
      const fin = html.indexOf(`</${tag}`, pos);
      pos = ETIQUETA.lastIndex = html.indexOf(">", fin) + 1;
      continue;
    }
    // Solo dentro de un <svg> se cierra una etiqueta con «/>».
    const cerrada = SIN_CIERRE.has(tag) || (actual.tag === "svg" && m[0].endsWith("/>"));
    if (!cerrada) actual = nodo;
  }
  for (; actual !== raiz; actual = actual.padre) mal.push(`<${actual.tag}> sin cerrar`);
  return { raiz, mal };
}

const dentro = (nodo) =>
  nodo.hijos
    .map((h) => (typeof h === "string" ? h : `<${h.tag}${h.crudo}>${SIN_CIERRE.has(h.tag) ? "" : `${dentro(h)}</${h.tag}>`}`))
    .join("");

// ---- Qué se traduce: lo mismo que i18n.js ----

const NO_TAGS = new Set(["script", "style", "svg", "canvas"]);
const NO_IDS = new Set(["canal", "error", "hora", "tiempo"]);
const noSeTraduce = ({ tag, attrs }) =>
  NO_TAGS.has(tag) || NO_IDS.has(attrs.id) || attrs["aria-hidden"] === "true" || /(^| )capturas-num( |$)/.test(attrs.class ?? "");

function textosDe(raiz) {
  const out = [];
  const buscarTexto = (n) => {
    if (noSeTraduce(n)) return;
    // El elemento más externo con texto propio cuenta entero (un <li> con su <strong>, uno).
    if (n.hijos.some((h) => typeof h === "string" && h.trim())) return out.push(dentro(n));
    for (const h of n.hijos) if (typeof h !== "string") buscarTexto(h);
  };
  const recorrer = (n) => {
    if (n.tag === "title") out.push(dentro(n));
    if (n.tag === "meta" && n.attrs.name === "description") out.push(n.attrs.content);
    if (n.tag === "body") buscarTexto(n);
    for (const a of ["aria-label", "aria-roledescription", "data-texto"]) if (n.attrs[a]) out.push(n.attrs[a]);
    for (const h of n.hijos) if (typeof h !== "string") recorrer(h);
  };
  recorrer(raiz);
  return out.map(normalizar);
}

const paginas = readdirSync(RAIZ).filter((f) => f.endsWith(".html")).map((archivo) => ({
  archivo,
  ...leer(readFileSync(new URL(archivo, RAIZ), "utf8")),
}));
const paneles = { archivo: "assets/js/site/paneles.js", ...leer(`<body>${htmlPaneles()}</body>`) };
const todo = [...paginas, paneles].map((p) => ({ ...p, textos: textosDe(p.raiz) }));

// ---- Tests ----

test("todos los textos en español tienen su inglés en textos-en.js", () => {
  const faltan = todo.flatMap(({ archivo, textos }) =>
    [...new Set(textos)].filter((t) => !(t in EN) && !IGUALES.has(t)).map((t) => `${archivo}: ${JSON.stringify(t)}`),
  );
  assert.equal(faltan.length, 0, `Sin inglés (saldrían en español):\n  ${faltan.join("\n  ")}\n`);
});

test("textos-en.js no guarda claves de textos que ya no existen", () => {
  const usados = new Set(todo.flatMap((p) => p.textos));
  const js = readdirSync(new URL("assets/js/", RAIZ), { recursive: true })
    .filter((f) => f.endsWith(".js") && !f.endsWith("textos-en.js"))
    .map((f) => readFileSync(new URL(`assets/js/${f}`, RAIZ), "utf8"))
    .join("\n");
  // Los que pone un script (no el HTML) cuentan si salen tal cual en su código.
  const sobran = Object.keys(EN).filter((k) => !usados.has(k) && !js.includes(k));
  assert.equal(sobran.length, 0, `Claves sin uso:\n  ${sobran.join("\n  ")}\n`);
});

test("ninguna página tiene etiquetas sin cerrar", () => {
  const mal = todo.flatMap(({ archivo, mal }) => mal.map((m) => `${archivo}: ${m}`));
  assert.deepEqual(mal, []);
});
