// Enciende y apaga ventanas con glitch

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function encender(panel) {
  panel.classList.remove("apagando");
  panel.hidden = false;
}

export function apagar(panel) {
  if (panel.hidden || panel.classList.contains("apagando")) return;
  if (reduced) {
    panel.hidden = true;
    return;
  }
  panel.classList.add("apagando");
  panel.addEventListener(
    "animationend",
    () => {
      if (!panel.classList.contains("apagando")) return; // se reabrió a medias
      panel.classList.remove("apagando");
      panel.hidden = true;
    },
    { once: true },
  );
}
