// Menú: página actual y paneles
import { togglePanel } from "./nav-logic.js";
import { encender, apagar } from "./televisor.js";

const nav = document.querySelector("nav.pill");
const page = document.body.dataset.pagina;

if (nav) {
  if (!document.getElementById("hero")) {
    nav.style.opacity = "1";
    nav.classList.add("is-visible");
  }
  for (const a of nav.querySelectorAll("a[data-pagina]")) {
    if (a.dataset.pagina === page) a.setAttribute("aria-current", "page");
  }

  const buttons = [...nav.querySelectorAll("button[data-panel]")];
  const panelOf = (id) => document.getElementById(`panel-${id}`);
  let open = null;

  function show(next, { focus = false } = {}) {
    const prev = open;
    open = next;
    for (const b of buttons) {
      const id = b.dataset.panel;
      const isOpen = id === open;
      b.setAttribute("aria-expanded", String(isOpen));
      if (isOpen) encender(panelOf(id));
      else apagar(panelOf(id));
    }
    if (open && focus) panelOf(open).focus();
    if (!open && prev && focus) buttons.find((b) => b.dataset.panel === prev)?.focus();
  }

  for (const b of buttons) {
    b.addEventListener("click", () => show(togglePanel(open, b.dataset.panel)));
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open) show(null, { focus: true });
  });
  document.addEventListener("pointerdown", (e) => {
    if (!open) return;
    if (panelOf(open).contains(e.target) || nav.contains(e.target)) return;
    show(null);
  });
  window.__nav = { open: () => open };
}
