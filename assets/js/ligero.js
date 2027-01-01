// Modo ligero en el móvil (?ligero=1 o 0)

export function modoLigero(search, movil) {
  const pedido = new URLSearchParams(search).get("ligero");
  if (pedido === "1" || pedido === "0") return pedido === "1";
  return movil;
}

export function esMovil() {
  return window.matchMedia("(pointer: coarse), (max-width: 820px)").matches;
}
