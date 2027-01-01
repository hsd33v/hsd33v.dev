// Separa la palabra del título para que parpadee
function encenderTitulos() {
  for (const titulo of document.querySelectorAll("h1, h2")) {
    const numero = titulo.firstElementChild;
    const resto = numero?.nextSibling;
    if (numero?.tagName !== "SPAN" || resto?.nodeType !== Node.TEXT_NODE) continue;
    const m = resto.data.match(/^(\s*\/\/\s*)(\S.*?)(\s*)$/s);
    if (!m) continue;
    const luz = document.createElement("span");
    luz.className = "titulo-luz";
    luz.textContent = m[2];
    resto.replaceWith(document.createTextNode(m[1]), luz, document.createTextNode(m[3]));
  }
}
encenderTitulos();
document.addEventListener("idioma", encenderTitulos);
