// Globo con Oviedo y tiempo local

export const OVIEDO = { lat: 43.3614, lon: -5.8494 };

export const GLOBO = {
  vuelta: 24, // s
  inclinacion: 23.44, // grados
};

const RAD = Math.PI / 180;

// Proyección ortográfica; z > 0 es la cara visible
export function proyectarGlobo({ lat, lon }, giro, inclinacion = GLOBO.inclinacion) {
  const la = lat * RAD;
  const lo = (lon + giro) * RAD;
  const x = Math.cos(la) * Math.sin(lo);
  const y = Math.sin(la);
  const z = Math.cos(la) * Math.cos(lo);
  const c = Math.cos(inclinacion * RAD);
  const sn = Math.sin(inclinacion * RAD);
  return { x: x * c - y * sn, y: x * sn + y * c, z };
}

// Empieza con Oviedo de frente
export function giroGlobo(t, { vuelta = GLOBO.vuelta } = {}) {
  return -OVIEDO.lon + (360 * t) / vuelta;
}

// Códigos WMO
const CIELO = [
  [[0], "DESPEJADO", "CLEAR"],
  [[1, 2], "POCO NUBOSO", "PARTLY CLOUDY"],
  [[3], "NUBLADO", "CLOUDY"],
  [[45, 48], "NIEBLA", "FOG"],
  [[51, 53, 55, 56, 57], "LLOVIZNA", "DRIZZLE"],
  [[61, 63, 65, 66, 67, 80, 81, 82], "LLUVIA", "RAIN"],
  [[71, 73, 75, 77, 85, 86], "NIEVE", "SNOW"],
  [[95, 96, 99], "TORMENTA", "STORM"],
];

export function textoTiempo(temperatura, codigo, idioma = "es") {
  if (!Number.isFinite(temperatura)) return "--";
  const cielo = CIELO.find(([codigos]) => codigos.includes(codigo))?.[idioma === "en" ? 2 : 1];
  const grados = `${Math.round(temperatura)} °C`;
  return cielo ? `${grados} · ${cielo}` : grados;
}

export function urlTiempo({ lat, lon } = OVIEDO) {
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=Europe%2FMadrid`;
}
