// Idioma inicial y claves

export function idiomaInicial(navegador, guardado) {
  if (guardado === "es" || guardado === "en") return guardado;
  for (const l of navegador ?? []) {
    const base = String(l).toLowerCase().slice(0, 2);
    if (base === "es" || base === "en") return base;
  }
  return "en";
}

export function normalizar(html) {
  return html.replace(/\s+/g, " ").trim();
}
