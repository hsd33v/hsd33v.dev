// Ciclo del retrato (segundos, puras)

// Con peso 12 frente a 1 y sin repetir seguidas, take-1 sale 2 de cada 5 veces
export const TOMAS = [
  { archivo: "take-1", peso: 12, dura: [0.36, 0.48], particulas: true },
  ...[2, 3, 4, 5, 6, 7, 8].map((n) => ({ archivo: `take-${n}`, peso: 1, dura: [0.21, 0.33] })),
];
const FALLO = [0.16, 0.32];

const entre = ([min, max], azar) => min + (max - min) * azar();

// Otra toma al azar según su peso, nunca la actual
export function otraToma(actual, tomas, azar = Math.random) {
  const otras = tomas.filter((toma) => toma !== actual);
  let r = azar() * otras.reduce((suma, { peso }) => suma + peso, 0);
  return otras.find(({ peso }) => (r -= peso) < 0) ?? otras.at(-1) ?? actual;
}

// Un fallo y la imagen
export function planCiclo({ dura }, azar = Math.random) {
  const fallo = entre(FALLO, azar);
  return [{ modo: "fallo", fin: fallo }, { modo: "limpia", fin: fallo + entre(dura, azar) }];
}

// Modo en el segundo t, o null si el ciclo ha acabado
export function modoEn(plan, t) {
  return plan.find((tramo) => t < tramo.fin)?.modo ?? null;
}
