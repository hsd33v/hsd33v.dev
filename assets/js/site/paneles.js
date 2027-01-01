// Contenido de Stack y Contacto

export const STACK = ["HTML", "CSS", "JavaScript", "PHP", "WordPress", "WooCommerce", "Tailwind CSS"];

export const CONTACTO = [
  ["Correo", "mail@hsd33v.dev"],
  ["GitHub", "https://github.com/hsd33v"],
  ["LinkedIn", "https://www.linkedin.com/in/hsd33v"],
];

const panel = (id, titulo, contenido) =>
  `<section id="panel-${id}" class="desplegable" aria-labelledby="t-${id}" tabindex="-1" hidden>` +
  `<h2 id="t-${id}">${titulo}</h2>${contenido}</section>`;

export function htmlPaneles() {
  const stack = STACK.map((x) => `<li>${x}</li>`).join("");
  const contacto = CONTACTO.map(([dato, valor]) => `<dt>${dato}</dt><dd>${valor}</dd>`).join("");
  return (
    panel("stack", "<span>03</span> // STACK", `<ul>${stack}</ul>`) +
    panel("contacto", "<span>04</span> // CONTACTO", `<dl>${contacto}</dl>`)
  );
}

if (typeof document !== "undefined") {
  document.querySelector("nav.pill")?.insertAdjacentHTML("afterend", htmlPaneles());
}
