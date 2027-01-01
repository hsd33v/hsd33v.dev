// En Safari las escenas se dibujan directas, sin halo (?halo=1 o 0)

export function esSafari(ua) {
  return /AppleWebKit/.test(ua) && !/Chrome|Chromium|Android/.test(ua);
}

export function conHalo(search, ua) {
  const pedido = new URLSearchParams(search).get("halo");
  if (pedido === "1" || pedido === "0") return pedido === "1";
  return !esSafari(ua);
}
