// Imagen deshecha en partículas (puras)

const LUZ_MIN = 36;

const suave = (v) => {
  const x = Math.min(1, Math.max(0, v));
  return x * x * (3 - 2 * x);
};

// Una partícula por píxel con luz; a: cuánto se aleja hacia un punto al azar del recuadro
export function crearParticulas({ d, w, h }, azar = Math.random) {
  const indices = [];
  for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) >= LUZ_MIN) indices.push(i);
  const n = indices.length;
  const p = { n, x: new Float32Array(n), y: new Float32Array(n), dx: new Float32Array(n), dy: new Float32Array(n), a: new Float32Array(n), rgb: new Uint8Array(n * 3) };
  indices.forEach((i, k) => {
    p.x[k] = (i / 4) % w;
    p.y[k] = Math.floor(i / 4 / w);
    // Unas se quedan cerca y otras llegan a los bordes
    p.a[k] = azar() ** 0.8;
    p.dx[k] = (azar() * w - p.x[k]) * p.a[k];
    p.dy[k] = (azar() * h - p.y[k]) * p.a[k];
    for (let c = 0; c < 3; c++) p.rgb[k * 3 + c] = d[i + c];
  });
  return p;
}

// Avance de una partícula (0 en su sitio, 1 en su destino); orden (0 a 1): cuándo sale
export function avance(progreso, orden) {
  return suave((progreso - orden * 0.5) / 0.5);
}
