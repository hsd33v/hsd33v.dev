// Efectos del editor de retrato: cada uno recibe { d, w, h, u } (u = ancho / 480) y sus ajustes
(() => {
  // ---- Utilidades ----
  const luz = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const px = (img, v) => Math.max(1, Math.round(v * img.u));

  function azar(semilla) {
    let a = Math.imul(semilla + 1, 0x9e3779b1);
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function mapaLuz({ d, w, h }) {
    const out = new Float32Array(w * h);
    for (let i = 0; i < out.length; i++) out[i] = luz(d, i * 4);
    return out;
  }

  // Media móvil en horizontal y en vertical
  function desenfocar(src, w, h, radio) {
    const r = Math.max(1, Math.round(radio));
    const n = 2 * r + 1;
    const pasada = (a, b, largo, lineas, salto, salteLinea) => {
      for (let l = 0; l < lineas; l++) {
        const o = l * salteLinea;
        let suma = 0;
        for (let k = -r; k <= r; k++) suma += a[o + Math.min(largo - 1, Math.max(0, k)) * salto];
        for (let k = 0; k < largo; k++) {
          b[o + k * salto] = suma / n;
          suma += a[o + Math.min(largo - 1, k + r + 1) * salto] - a[o + Math.max(0, k - r) * salto];
        }
      }
    };
    const t = new Float32Array(src.length);
    const out = new Float32Array(src.length);
    pasada(src, t, w, h, 1, w);
    pasada(t, out, h, w, w, 1);
    return out;
  }

  // Cada píxel de salida se lee de otro punto del original
  function deformar(img, origen) {
    const { d, w, h } = img;
    const s = d.slice();
    const p = [0, 0];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        origen(x, y, p);
        const fx = p[0];
        const fy = p[1];
        if (fx < 0 || fy < 0 || fx > w - 1 || fy > h - 1) {
          d[i] = d[i + 1] = d[i + 2] = 0;
          continue;
        }
        const x0 = fx | 0;
        const y0 = fy | 0;
        const ax = fx - x0;
        const ay = fy - y0;
        const a = (y0 * w + x0) * 4;
        const b = x0 < w - 1 ? a + 4 : a;
        const abajo = y0 < h - 1 ? w * 4 : 0;
        for (let c = 0; c < 3; c++) {
          const arr = s[a + c] * (1 - ax) + s[b + c] * ax;
          const aba = s[a + abajo + c] * (1 - ax) + s[b + abajo + c] * ax;
          d[i + c] = arr * (1 - ay) + aba * ay;
        }
      }
    }
  }

  // Pinta la trama en blanco o con el color original
  function pintarTrama({ d }, i, v, color) {
    const j = i * 4;
    for (let c = 0; c < 3; c++) d[j + c] = color ? Math.min(255, d[j + c] * 1.25) * v : 255 * v;
  }

  // ---- Ajuste ----
  function ajuste({ d }, { brillo, contraste, medios, saturacion, invertir }) {
    const tabla = new Uint8ClampedArray(256);
    const k = Math.tan(((contraste + 100) / 200) * (Math.PI / 2));
    for (let v = 0; v < 256; v++) {
      let t = Math.pow(v / 255, 1 / medios);
      t = (t - 0.5) * k + 0.5 + brillo / 200;
      tabla[v] = (invertir ? 1 - t : t) * 255;
    }
    const s = saturacion / 100;
    for (let i = 0; i < d.length; i += 4) {
      if (s !== 1) {
        const g = luz(d, i);
        for (let c = 0; c < 3; c++) d[i + c] = g + (d[i + c] - g) * s;
      }
      for (let c = 0; c < 3; c++) d[i + c] = tabla[d[i + c]];
    }
  }

  // ---- Forma ----
  function onda(img, { amplitud, frecuencia, fase }) {
    const { w, h, u } = img;
    const A = amplitud * u;
    const f = (fase * Math.PI) / 180;
    const k = (2 * Math.PI * frecuencia) / h;
    const tope = (v, max) => Math.min(max, Math.max(0, v));
    deformar(img, (x, y, p) => {
      p[0] = tope(x + A * Math.sin(y * k + f), w - 1);
      p[1] = tope(y + A * 0.5 * Math.sin(x * k * 1.7 + f), h - 1);
    });
  }

  function eco({ d, w, h }, { copias, escala, giro, fuerza }) {
    const s = d.slice();
    const cx = w / 2;
    const cy = h / 2;
    for (let n = 1; n <= copias; n++) {
      const k = 1 / Math.pow(escala, n);
      const a = (-giro * n * Math.PI) / 180;
      const cos = Math.cos(a) * k;
      const sen = Math.sin(a) * k;
      const peso = Math.pow(fuerza / 100, n);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const sx = Math.round(cx + (x - cx) * cos - (y - cy) * sen);
          const sy = Math.round(cy + (x - cx) * sen + (y - cy) * cos);
          if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
          const i = (y * w + x) * 4;
          const j = (sy * w + sx) * 4;
          for (let c = 0; c < 3; c++) d[i + c] = Math.max(d[i + c], s[j + c] * peso);
        }
      }
    }
  }

  // Ordena por brillo los tramos claros de cada línea
  function derretir(img, { umbral, longitud, sentido }) {
    const { d, w, h } = img;
    const s = d.slice();
    const vertical = sentido === "vertical";
    const largo = vertical ? h : w;
    const lineas = vertical ? w : h;
    const max = px(img, longitud);
    const rnd = azar(7);
    const pos = (l, k) => (vertical ? k * w + l : l * w + k) * 4;
    for (let l = 0; l < lineas; l++) {
      let k = 0;
      while (k < largo) {
        if (luz(s, pos(l, k)) < umbral) { k++; continue; }
        const ini = k;
        const fin = Math.min(largo, k + Math.ceil(max * (0.4 + 0.6 * rnd())));
        while (k < fin && luz(s, pos(l, k)) >= umbral) k++;
        const tramo = [];
        for (let q = ini; q < k; q++) tramo.push(pos(l, q));
        tramo.sort((a, b) => luz(s, a) - luz(s, b));
        for (let q = 0; q < tramo.length; q++) {
          const i = pos(l, ini + q);
          for (let c = 0; c < 3; c++) d[i + c] = s[tramo[q] + c];
        }
      }
    }
  }

  function curvas(img, { niveles, grosor, suavizado, fondo }) {
    const { d, w, h, u } = img;
    const l = desenfocar(desenfocar(mapaLuz(img), w, h, suavizado * u), w, h, suavizado * u);
    const g = px(img, grosor);
    const nivel = (x, y) => Math.floor((l[Math.min(h - 1, y) * w + Math.min(w - 1, x)] / 256) * niveles);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const n = nivel(x, y);
        const m = Math.max(nivel(x + g, y), nivel(x, y + g), n);
        const linea = m !== n || nivel(x + g, y) !== n || nivel(x, y + g) !== n;
        const v = linea ? 110 + (145 * m) / Math.max(1, niveles - 1) : 0;
        for (let c = 0; c < 3; c++) d[i + c] = Math.max(v, (d[i + c] * fondo) / 100);
      }
    }
  }

  // ---- Trama ----
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];

  function rejilla(img, cw, ch) {
    const { d, w, h } = img;
    const cols = Math.ceil(w / cw);
    const filas = Math.ceil(h / ch);
    const g = new Float32Array(cols * filas);
    const n = new Uint32Array(cols * filas);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = Math.floor(y / ch) * cols + Math.floor(x / cw);
        g[k] += luz(d, (y * w + x) * 4);
        n[k]++;
      }
    }
    for (let k = 0; k < g.length; k++) g[k] /= n[k];
    return { g, cols, filas };
  }

  function difundir(g, cols, filas) {
    const out = g.slice();
    for (let y = 0; y < filas; y++) {
      for (let x = 0; x < cols; x++) {
        const k = y * cols + x;
        const v = out[k] >= 128 ? 255 : 0;
        const e = out[k] - v;
        out[k] = v;
        if (x + 1 < cols) out[k + 1] += (e * 7) / 16;
        if (y + 1 >= filas) continue;
        if (x > 0) out[k + cols - 1] += (e * 3) / 16;
        out[k + cols] += (e * 5) / 16;
        if (x + 1 < cols) out[k + cols + 1] += e / 16;
      }
    }
    return out;
  }

  function trama(img, { tipo, celda, angulo, relieve, color, caracteres }, { atlas }) {
    const { w, h } = img;
    const c = Math.max(2, px(img, celda));

    if (tipo === "bayer" || tipo === "difusion") {
      const { g, cols, filas } = rejilla(img, c, c);
      const v = tipo === "difusion" ? difundir(g, cols, filas) : g.map((l, k) => {
        const corte = (BAYER[((Math.floor(k / cols) % 8) * 8) + ((k % cols) % 8)] + 0.5) * 4;
        return l > corte ? 255 : 0;
      });
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          pintarTrama(img, y * w + x, v[Math.floor(y / c) * cols + Math.floor(x / c)] / 255, color);
        }
      }
      return;
    }

    if (tipo === "ascii") {
      const ch = Math.max(4, px(img, celda * 2));
      const cw = Math.max(2, Math.round(ch * 0.6));
      const letras = atlas(caracteres, cw, ch);
      const { g, cols } = rejilla(img, cw, ch);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const l = g[Math.floor(y / ch) * cols + Math.floor(x / cw)] / 256;
          const letra = letras[Math.floor(l * letras.length)];
          const tinta = letra[(y % ch) * cw + (x % cw)] / 255;
          pintarTrama(img, y * w + x, tinta * (0.45 + 0.55 * l), color);
        }
      }
      return;
    }

    const l = desenfocar(mapaLuz(img), w, h, c / 3);
    const a = (angulo * Math.PI) / 180;
    const cos = Math.cos(a);
    const sen = Math.sin(a);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const rx = x * cos + y * sen;
        const ry = y * cos - x * sen;
        if (tipo === "lineas") {
          const t = l[i] / 255;
          const p = ry / c + t * relieve;
          const dist = Math.abs(p - Math.floor(p) - 0.5) * c;
          pintarTrama(img, i, Math.min(1, t * c, Math.max(0, t * c * 0.5 - dist + 0.5)), color);
          continue;
        }
        const gx = (Math.floor(rx / c) + 0.5) * c;
        const gy = (Math.floor(ry / c) + 0.5) * c;
        const sx = Math.min(w - 1, Math.max(0, Math.round(gx * cos - gy * sen)));
        const sy = Math.min(h - 1, Math.max(0, Math.round(gy * cos + gx * sen)));
        const radio = Math.sqrt(l[sy * w + sx] / 255) * c * 0.6;
        const dist = Math.sqrt((rx - gx) ** 2 + (ry - gy) ** 2);
        pintarTrama(img, i, radio < 0.4 ? 0 : Math.min(1, Math.max(0, radio - dist + 0.5)), color);
      }
    }
  }

  // ---- Color ----
  const aRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  function color({ d }, { sombras, medios, luces, mezcla }) {
    const [a, b, c] = [aRgb(sombras), aRgb(medios), aRgb(luces)];
    const m = mezcla / 100;
    for (let i = 0; i < d.length; i += 4) {
      const t = (luz(d, i) / 255) * 2;
      for (let k = 0; k < 3; k++) {
        const v = t < 1 ? a[k] + (b[k] - a[k]) * t : b[k] + (c[k] - b[k]) * (t - 1);
        d[i + k] += (v - d[i + k]) * m;
      }
    }
  }

  function aberracion(img, { distancia, radial }) {
    const { d, w, h, u } = img;
    const s = d.slice();
    const D = distancia * u;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = radial ? (D * (x - w / 2)) / (w / 2) : D;
        const dy = radial ? (D * (y - h / 2)) / (w / 2) : 0;
        const i = (y * w + x) * 4;
        const leer = (sx, sy, c) => {
          const X = Math.min(w - 1, Math.max(0, Math.round(sx)));
          const Y = Math.min(h - 1, Math.max(0, Math.round(sy)));
          return s[(Y * w + X) * 4 + c];
        };
        d[i] = leer(x - dx, y - dy, 0);
        d[i + 2] = leer(x + dx, y + dy, 2);
      }
    }
  }

  // ---- Señal ----
  function glitch(img, { fuerza, bandas, semilla }) {
    const { d, w, h, u } = img;
    const s = d.slice();
    const rnd = azar(semilla);
    for (let n = 0; n < bandas; n++) {
      const y0 = Math.floor(rnd() * h);
      const alto = Math.max(1, Math.floor(rnd() * rnd() * h * 0.14));
      const dx = Math.round((rnd() - 0.5) * 2 * fuerza * u);
      const rojo = Math.round(dx * 0.25);
      for (let y = y0; y < Math.min(h, y0 + alto); y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const leer = (sx) => (y * w + (((sx % w) + w) % w)) * 4;
          d[i] = s[leer(x - dx - rojo)];
          d[i + 1] = s[leer(x - dx) + 1];
          d[i + 2] = s[leer(x - dx + rojo) + 2];
        }
      }
    }
  }

  function halo({ d, w, h, u }, { fuerza, radio, umbral }) {
    const k = fuerza / 100;
    const canales = [];
    const l = mapaLuz({ d, w, h });
    for (let c = 0; c < 3; c++) {
      const canal = l.map((v, i) => (v >= umbral ? d[i * 4 + c] : 0));
      canales.push(desenfocar(desenfocar(canal, w, h, radio * u), w, h, radio * u));
    }
    for (let i = 0; i < w * h; i++) {
      for (let c = 0; c < 3; c++) {
        const v = d[i * 4 + c];
        d[i * 4 + c] = v + (255 - v) * Math.min(1, (canales[c][i] / 255) * k);
      }
    }
  }

  function scanlines(img, { fuerza, paso, rejillaRgb }) {
    const { d, w, h } = img;
    const p = Math.max(2, px(img, paso));
    const col = px(img, 1);
    const k = 1 - fuerza / 100;
    for (let y = 0; y < h; y++) {
      const f = y % p < p / 2 ? 1 : k;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const activo = Math.floor(x / col) % 3;
        for (let c = 0; c < 3; c++) d[i + c] *= f * (rejillaRgb && c !== activo ? 0.55 : 1);
      }
    }
  }

  function curvatura(img, { fuerza }) {
    const { w, h } = img;
    const k = fuerza / 400;
    deformar(img, (x, y, p) => {
      const nx = (x / w) * 2 - 1;
      const ny = (y / h) * 2 - 1;
      p[0] = ((nx * (1 + k * ny * ny) + 1) / 2) * w;
      p[1] = ((ny * (1 + k * nx * nx) + 1) / 2) * h;
    });
  }

  function grano(img, { fuerza, tamano }) {
    const { d, w, h } = img;
    const c = px(img, tamano);
    const cols = Math.ceil(w / c);
    const rnd = azar(33);
    const ruido = Float32Array.from({ length: cols * Math.ceil(h / c) }, () => (rnd() - 0.5) * fuerza * 2);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const n = ruido[Math.floor(y / c) * cols + Math.floor(x / c)];
        for (let k = 0; k < 3; k++) d[i + k] += n;
      }
    }
  }

  function vineta({ d, w, h }, { fuerza }) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (x / w) * 2 - 1;
        const ny = (y / h) * 2 - 1;
        const r = Math.sqrt((nx * nx + ny * ny) / 2);
        const t = Math.max(0, (r - 0.35) / 0.65);
        const k = 1 - (fuerza / 100) * t * t * (3 - 2 * t);
        const i = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) d[i + c] *= k;
      }
    }
  }

  // ---- Lista, en orden de aplicación ----
  const rango = (id, nombre, min, max, valor, paso = 1) => ({ tipo: "rango", id, nombre, min, max, valor, paso });
  const casilla = (id, nombre, valor = false) => ({ tipo: "casilla", id, nombre, valor });
  const opcion = (id, nombre, valor, opciones) => ({ tipo: "opcion", id, nombre, valor, opciones });
  const tinte = (id, nombre, valor) => ({ tipo: "color", id, nombre, valor });

  // soloImagen: el retrato de puntos de la web no puede mostrarlo
  const LISTA = [
    { id: "ajuste", nombre: "Luz y contraste", fijo: true, aplicar: ajuste, controles: [
      rango("brillo", "Brillo", -100, 100, 0),
      rango("contraste", "Contraste", -100, 100, 0),
      rango("medios", "Tonos medios", 0.3, 3, 1, 0.05),
      rango("saturacion", "Saturación", 0, 200, 100),
      casilla("invertir", "Negativo"),
    ] },
    { id: "onda", nombre: "Onda", aplicar: onda, controles: [
      rango("amplitud", "Amplitud", 0, 80, 16),
      rango("frecuencia", "Frecuencia", 0.5, 20, 4, 0.5),
      rango("fase", "Fase", 0, 360, 0),
    ] },
    { id: "eco", nombre: "Eco", aplicar: eco, controles: [
      rango("copias", "Copias", 1, 10, 5),
      rango("escala", "Escala", 0.7, 1.4, 1.12, 0.01),
      rango("giro", "Giro", -45, 45, 8),
      rango("fuerza", "Fuerza", 10, 95, 65),
    ] },
    { id: "derretir", nombre: "Derretido (pixel sorting)", aplicar: derretir, controles: [
      rango("umbral", "Umbral", 0, 250, 30),
      rango("longitud", "Longitud", 5, 640, 160),
      opcion("sentido", "Sentido", "vertical", [["vertical", "Vertical"], ["horizontal", "Horizontal"]]),
    ] },
    { id: "curvas", nombre: "Curvas de nivel", aplicar: curvas, controles: [
      rango("niveles", "Niveles", 2, 30, 12),
      rango("grosor", "Grosor", 1, 6, 1),
      rango("suavizado", "Suavizado", 1, 16, 4),
      rango("fondo", "Imagen de fondo", 0, 100, 10),
    ] },
    { id: "trama", nombre: "Trama", soloImagen: true, aplicar: trama, controles: [
      opcion("tipo", "Tipo", "ascii", [["ascii", "ASCII"], ["bayer", "Dithering ordenado"], ["difusion", "Dithering difuso"], ["semitono", "Semitono"], ["lineas", "Grabado"]]),
      rango("celda", "Tamaño", 2, 20, 5),
      { ...rango("angulo", "Ángulo", 0, 90, 20), si: { tipo: ["semitono", "lineas"] } },
      { ...rango("relieve", "Relieve", 0, 8, 3, 0.25), si: { tipo: ["lineas"] } },
      { tipo: "texto", id: "caracteres", nombre: "Caracteres", valor: " .:-+=*hsd33v#@", si: { tipo: ["ascii"] } },
      casilla("color", "Color original"),
    ] },
    { id: "color", nombre: "Color", soloImagen: true, aplicar: color, controles: [
      tinte("sombras", "Sombras", "#050805"),
      tinte("medios", "Medios", "#33ff66"),
      tinte("luces", "Luces", "#ffffff"),
      rango("mezcla", "Mezcla", 0, 100, 100),
    ] },
    { id: "aberracion", nombre: "Aberración cromática", soloImagen: true, aplicar: aberracion, controles: [
      rango("distancia", "Distancia", 0, 40, 5),
      casilla("radial", "Desde el centro", true),
    ] },
    { id: "glitch", nombre: "Glitch", aplicar: glitch, controles: [
      rango("fuerza", "Fuerza", 0, 240, 60),
      rango("bandas", "Bandas", 1, 60, 16),
      rango("semilla", "Variación", 1, 99, 33),
    ] },
    { id: "halo", nombre: "Halo", aplicar: halo, controles: [
      rango("fuerza", "Fuerza", 0, 200, 70),
      rango("radio", "Radio", 1, 50, 10),
      rango("umbral", "Umbral", 0, 250, 90),
    ] },
    { id: "scanlines", nombre: "Scanlines", soloImagen: true, aplicar: scanlines, controles: [
      rango("fuerza", "Fuerza", 0, 100, 45),
      rango("paso", "Separación", 1, 12, 3),
      casilla("rejillaRgb", "Rejilla RGB"),
    ] },
    { id: "curvatura", nombre: "Curvatura de tubo", aplicar: curvatura, controles: [
      rango("fuerza", "Fuerza", 0, 100, 35),
    ] },
    { id: "grano", nombre: "Grano", soloImagen: true, aplicar: grano, controles: [
      rango("fuerza", "Fuerza", 0, 100, 22),
      rango("tamano", "Tamaño", 1, 6, 1),
    ] },
    { id: "vineta", nombre: "Viñeta", aplicar: vineta, controles: [
      rango("fuerza", "Fuerza", 0, 100, 60),
    ] },
  ];

  // ---- Recetas ----
  const FOSFORO = { sombras: "#050805", medios: "#33ff66", luces: "#eafff0" };
  const NARANJA = { sombras: "#070504", medios: "#ff5c00", luces: "#ffe2d1" };
  const RECETAS = [
    { nombre: "Monitor", efectos: { color: FOSFORO, halo: { fuerza: 60 }, scanlines: {}, curvatura: {}, grano: { fuerza: 12 }, vineta: {} } },
    { nombre: "ASCII", efectos: { trama: { tipo: "ascii" }, color: FOSFORO, halo: { fuerza: 45, radio: 5 } } },
    { nombre: "Derretido", efectos: { derretir: {}, color: NARANJA, grano: { fuerza: 14 } } },
    { nombre: "Topográfico", efectos: { curvas: {}, color: FOSFORO, halo: { radio: 5, umbral: 60 } } },
    { nombre: "Señal rota", efectos: { glitch: { fuerza: 90, bandas: 24 }, aberracion: { distancia: 8, radial: false }, scanlines: { fuerza: 30 }, grano: {} } },
    { nombre: "Grabado", efectos: { trama: { tipo: "lineas", celda: 6 }, color: NARANJA } },
    { nombre: "Túnel", efectos: { eco: { copias: 8, escala: 0.82, giro: 14, fuerza: 82 }, color: { sombras: "#050805", medios: "#33ff66", luces: "#ff5c00" }, aberracion: {} } },
    { nombre: "1 bit", efectos: { trama: { tipo: "bayer", celda: 3 }, color: { sombras: "#050805", medios: "#19843a", luces: "#33ff66" } } },
  ];

  // ---- Cadena ----
  const porDefecto = (e) => ({ activo: !!e.fijo, ...Object.fromEntries(e.controles.map((c) => [c.id, c.valor])) });

  function procesar(img, efectos, { puntos = false, atlas } = {}) {
    img.u = img.w / 480;
    for (const e of LISTA) {
      const p = efectos[e.id];
      if (!p?.activo || (puntos && e.soloImagen)) continue;
      e.aplicar(img, p, { atlas });
    }
    return img;
  }

  // La web solo lee el canal rojo: los tres llevan el brillo
  function aGrises({ d }) {
    for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = luz(d, i);
  }

  globalThis.Efectos = { LISTA, RECETAS, porDefecto, procesar, aGrises };
})();
