// Editor de retrato: carga, controles, vista previa y exportación
(() => {
  const { LISTA, RECETAS, porDefecto, procesar, aGrises } = globalThis.Efectos;
  const $ = (id) => document.getElementById(id);
  const CLAVE = "editor-retrato";
  const MARCOS = [["escritorio", 249, 317], ["movil", 388, 299]]; // px del retrato en Sobre mí
  const PUNTOS = { w: 240, h: 320 };
  const PASO = 4; // px entre puntos
  const RECORTE = { y: 0.07, h: 0.87 }; // como en retrato.js

  const NOTAS = {
    imagen: "Todos los efectos, a color. Para usarla en Sobre mí, expórtala en WebP a 720 × 960 y sustituye una de las tres de assets/img/retrato.",
    puntos: "El retrato de puntos verdes que tenía antes Sobre mí: 240 × 320 en grises. La web ya no lo usa.",
  };

  const ENCUADRE = [
    { tipo: "rango", id: "zoom", nombre: "Zoom", min: 0.3, max: 5, paso: 0.01, valor: 1 },
    { tipo: "rango", id: "x", nombre: "Horizontal", min: -100, max: 100, paso: 0.5, valor: 0 },
    { tipo: "rango", id: "y", nombre: "Vertical", min: -100, max: 100, paso: 0.5, valor: 0 },
    { tipo: "rango", id: "giro", nombre: "Giro", min: -180, max: 180, paso: 1, valor: 0 },
  ];
  const SALIDA = [
    { tipo: "opcion", id: "ancho", nombre: "Tamaño", valor: "720", opciones: [["480", "480 × 640"], ["720", "720 × 960"], ["960", "960 × 1280"], ["1200", "1200 × 1600"]] },
    { tipo: "opcion", id: "formato", nombre: "Formato", valor: "webp", opciones: [["webp", "WebP"], ["png", "PNG"], ["jpeg", "JPG"]] },
    { tipo: "rango", id: "calidad", nombre: "Calidad", min: 40, max: 100, paso: 1, valor: 85, si: { formato: ["webp", "jpeg"] } },
  ];

  // ---- Estado ----
  const valores = (lista) => Object.fromEntries(lista.map((c) => [c.id, c.valor]));
  const efectosDe = (receta = {}) =>
    Object.fromEntries(LISTA.map((e) => [e.id, { ...porDefecto(e), ...(receta[e.id] && { activo: true, ...receta[e.id] }) }]));
  const inicial = () => ({ destino: "imagen", encuadre: valores(ENCUADRE), efectos: efectosDe(), salida: valores(SALIDA) });

  function recuperar() {
    const base = inicial();
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE));
      if (!g) return base;
      const efectos = Object.fromEntries(LISTA.map((e) => [e.id, { ...base.efectos[e.id], ...g.efectos?.[e.id] }]));
      return { destino: g.destino === "puntos" ? "puntos" : "imagen", encuadre: base.encuadre, efectos, salida: { ...base.salida, ...g.salida } };
    } catch {
      return base;
    }
  }

  let estado = recuperar();
  let previo = JSON.stringify(estado);
  const historia = [];
  let imagen = null;
  let comparando = false;
  let pendiente = 0;
  let reposo = 0;
  let borrador = false;

  // Un paso de deshacer por cada cambio terminado
  function anotar() {
    const ahora = JSON.stringify(estado);
    if (ahora === previo) return;
    historia.push(previo);
    if (historia.length > 60) historia.shift();
    previo = ahora;
    $("deshacer").disabled = false;
    try { localStorage.setItem(CLAVE, ahora); } catch {}
  }

  function deshacer() {
    if (!historia.length) return;
    previo = historia.pop();
    estado = JSON.parse(previo);
    $("deshacer").disabled = !historia.length;
    try { localStorage.setItem(CLAVE, previo); } catch {}
    montar();
  }

  function avisar(texto, error = false) {
    $("aviso").textContent = texto;
    $("aviso").classList.toggle("error", error);
  }

  // ---- Dibujo ----
  function medidas() {
    if (estado.destino === "puntos") return PUNTOS;
    const w = Number(estado.salida.ancho);
    return { w, h: (w * 4) / 3 };
  }

  function encuadrar(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    const { zoom, x, y, giro } = estado.encuadre;
    const k = Math.max(w / imagen.naturalWidth, h / imagen.naturalHeight) * zoom;
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    g.imageSmoothingQuality = "high";
    g.translate(w / 2 + (x / 100) * w, h / 2 + (y / 100) * h);
    g.rotate((giro * Math.PI) / 180);
    g.scale(k, k);
    g.drawImage(imagen, -imagen.naturalWidth / 2, -imagen.naturalHeight / 2);
    return c;
  }

  const atlasHechos = new Map();
  // Máscaras de las letras, de menos a más tinta
  function atlas(caracteres, w, h) {
    const clave = `${caracteres}|${w}|${h}`;
    if (atlasHechos.has(clave)) return atlasHechos.get(clave);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.font = `600 ${h * 0.95}px "IBM Plex Mono", Menlo, monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#fff";
    const letras = [...new Set([" ", ...caracteres])].map((letra) => {
      g.clearRect(0, 0, w, h);
      g.fillText(letra, w / 2, h / 2);
      const mascara = g.getImageData(0, 0, w, h).data.filter((_, i) => i % 4 === 3);
      return { mascara, tinta: mascara.reduce((a, b) => a + b, 0) };
    });
    const orden = letras.sort((a, b) => a.tinta - b.tinta).map((l) => l.mascara);
    if (atlasHechos.size > 20) atlasHechos.clear();
    atlasHechos.set(clave, orden);
    return orden;
  }

  function componer({ w, h }) {
    const puntos = estado.destino === "puntos";
    const c = encuadrar(w, h);
    const g = c.getContext("2d");
    const datos = g.getImageData(0, 0, w, h);
    const img = { d: datos.data, w, h };
    if (!comparando) procesar(img, estado.efectos, { puntos, atlas });
    if (puntos) aGrises(img);
    g.putImageData(datos, 0, 0);
    return c;
  }

  function cubrir(g, fuente, w, h) {
    const k = Math.max(w / fuente.width, h / fuente.height);
    g.drawImage(fuente, (w - fuente.width * k) / 2, (h - fuente.height * k) / 2, fuente.width * k, fuente.height * k);
  }

  const rgb = getComputedStyle(document.documentElement).getPropertyValue("--phosphor-rgb").trim().split(/\s+/).join(",");

  // El retrato de puntos
  function dibujarPuntos(destino, fuente, w, h, escala) {
    destino.width = Math.round(w * escala);
    destino.height = Math.round(h * escala);
    const cols = Math.floor(w / PASO);
    const filas = Math.floor(h / PASO);
    const s = document.createElement("canvas");
    s.width = cols;
    s.height = filas;
    const sg = s.getContext("2d", { willReadFrequently: true });
    sg.imageSmoothingQuality = "medium";
    cubrir(sg, fuente, cols, filas);
    const d = sg.getImageData(0, 0, cols, filas).data;
    const g = destino.getContext("2d");
    g.fillStyle = "#000";
    g.fillRect(0, 0, destino.width, destino.height);
    g.scale(escala, escala);
    for (let i = 0; i < cols * filas; i++) {
      const v = Math.sqrt(d[i * 4] / 255);
      if (v < 0.06) continue;
      g.fillStyle = `rgba(${rgb},${0.35 + 0.65 * v})`;
      g.beginPath();
      g.arc((i % cols) * PASO + PASO / 2, Math.floor(i / cols) * PASO + PASO / 2, (PASO / 2) * 0.95 * v, 0, Math.PI * 2);
      g.fill();
    }
  }

  function dibujarImagen(destino, fuente, w, h, escala) {
    destino.width = Math.round(w * escala);
    destino.height = Math.round(h * escala);
    const g = destino.getContext("2d");
    g.imageSmoothingQuality = "high";
    cubrir(g, fuente, destino.width, destino.height);
  }

  // Mismo encaje que en retrato.js
  function dibujarEnFicha(destino, fuente, w, h, escala) {
    destino.width = Math.round(w * escala);
    destino.height = Math.round(h * escala);
    const g = destino.getContext("2d");
    g.imageSmoothingQuality = "high";
    const alto = destino.height / RECORTE.h;
    const ancho = (alto * fuente.width) / fuente.height;
    g.drawImage(fuente, (destino.width - ancho) / 2, -RECORTE.y * alto, ancho, alto);
  }

  function dibujar() {
    pendiente = 0;
    if (!imagen) return;
    const m = medidas();
    const c = componer(borrador && m.w > 360 ? { w: 360, h: 480 } : m);
    const puntos = estado.destino === "puntos";
    if (puntos) dibujarPuntos($("vista"), c, MARCOS[0][1], MARCOS[0][2], 4);
    else dibujarImagen($("vista"), c, c.width, c.height, 1);
    if (borrador) return;
    const enWeb = puntos ? dibujarPuntos : dibujarEnFicha;
    for (const [id, w, h] of MARCOS) enWeb($(id), c, w, h, 2);
  }

  function pedir() {
    borrador = false;
    clearTimeout(reposo);
    if (!pendiente) pendiente = requestAnimationFrame(dibujar);
  }

  // Mientras se mueve un control se dibuja en pequeño; al parar, a tamaño real
  function pedirBorrador() {
    borrador = true;
    clearTimeout(reposo);
    reposo = setTimeout(pedir, 180);
    if (!pendiente) pendiente = requestAnimationFrame(dibujar);
  }

  // ---- Controles ----
  function crearControl(c, datos, refrescar) {
    const fila = document.createElement("label");
    fila.className = "control";
    const nombre = document.createElement("span");
    nombre.textContent = c.nombre;
    const campo = document.createElement(c.tipo === "opcion" ? "select" : "input");
    const salida = c.tipo === "rango" ? document.createElement("output") : null;
    if (c.tipo === "opcion") for (const [v, t] of c.opciones) campo.add(new Option(t, v));
    else campo.type = { rango: "range", casilla: "checkbox", color: "color", texto: "text" }[c.tipo];
    if (c.tipo === "rango") Object.assign(campo, { min: c.min, max: c.max, step: c.paso });
    if (c.tipo === "casilla") campo.checked = datos[c.id];
    else campo.value = datos[c.id];
    if (salida) salida.textContent = datos[c.id];
    campo.addEventListener("input", () => {
      datos[c.id] = { rango: Number(campo.value), casilla: campo.checked }[c.tipo] ?? campo.value;
      if (salida) salida.textContent = datos[c.id];
      refrescar();
      pedirBorrador();
    });
    campo.addEventListener("change", anotar);
    fila.append(nombre, campo);
    if (salida) fila.append(salida);
    return fila;
  }

  function crearGrupo(caja, controles, datos) {
    const filas = controles.map((c) => [c, crearControl(c, datos, () => refrescar())]);
    const refrescar = () => {
      for (const [c, fila] of filas) {
        fila.hidden = !!c.si && !Object.entries(c.si).every(([k, v]) => v.includes(datos[k]));
      }
    };
    refrescar();
    caja.replaceChildren(...filas.map(([, fila]) => fila));
  }

  function crearEfecto(e) {
    const datos = estado.efectos[e.id];
    const apagado = estado.destino === "puntos" && !!e.soloImagen;
    const grupo = document.createElement("fieldset");
    grupo.className = "efecto";
    grupo.classList.toggle("apagado", apagado);
    const titulo = document.createElement("label");
    const marca = document.createElement("input");
    marca.type = "checkbox";
    marca.checked = datos.activo;
    marca.disabled = apagado;
    const ajustes = document.createElement("div");
    ajustes.className = "ajustes";
    ajustes.hidden = !datos.activo || apagado;
    marca.addEventListener("change", () => {
      datos.activo = marca.checked;
      ajustes.hidden = !datos.activo;
      anotar();
      pedir();
    });
    titulo.append(marca, e.nombre);
    crearGrupo(ajustes, e.controles, datos);
    grupo.append(titulo, ajustes);
    return grupo;
  }

  function montar() {
    const puntos = estado.destino === "puntos";
    crearGrupo($("encuadre"), ENCUADRE, estado.encuadre);
    crearGrupo($("salida"), SALIDA, estado.salida);
    $("salida").hidden = puntos;
    $("efectos").replaceChildren(...LISTA.map(crearEfecto));
    $("nota").textContent = NOTAS[estado.destino];
    for (const b of document.querySelectorAll("[data-destino]")) {
      b.setAttribute("aria-pressed", String(b.dataset.destino === estado.destino));
    }
    pedir();
  }

  function aplicarReceta(efectos) {
    estado.efectos = efectos;
    anotar();
    montar();
  }

  // Entre dos y cuatro efectos con valores al azar
  function sorpresa() {
    const elegibles = LISTA.filter((e) => !e.fijo && !(estado.destino === "puntos" && e.soloImagen));
    const elegidos = elegibles.sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 3));
    const efectos = efectosDe();
    efectos.ajuste = estado.efectos.ajuste;
    for (const e of elegidos) {
      const datos = efectos[e.id];
      datos.activo = true;
      for (const c of e.controles) {
        if (c.tipo === "opcion") datos[c.id] = c.opciones[Math.floor(Math.random() * c.opciones.length)][0];
        if (c.tipo === "color") datos[c.id] = `#${Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, "0")}`;
        if (c.tipo !== "rango") continue;
        const t = 0.1 + 0.6 * Math.random();
        datos[c.id] = Number((c.min + Math.round(((c.max - c.min) * t) / c.paso) * c.paso).toFixed(2));
      }
    }
    // Sombras oscuras, para que el retrato se siga leyendo
    efectos.color.sombras = "#050805";
    efectos.color.mezcla = 100;
    aplicarReceta(efectos);
  }

  // ---- Carga ----
  function cargar(archivo) {
    if (!archivo) return;
    const url = URL.createObjectURL(archivo);
    const nueva = new Image();
    nueva.onload = () => {
      URL.revokeObjectURL(url);
      imagen = nueva;
      estado.encuadre = valores(ENCUADRE);
      previo = JSON.stringify(estado);
      historia.length = 0;
      $("deshacer").disabled = true;
      $("vacio").hidden = true;
      $("vista").hidden = $("en-web").hidden = false;
      $("exportar").disabled = $("comparar").disabled = false;
      avisar(`${archivo.name}, ${nueva.naturalWidth} × ${nueva.naturalHeight} px. Arrastra sobre la imagen para encuadrarla.`);
      montar();
    };
    nueva.onerror = () => {
      URL.revokeObjectURL(url);
      avisar(`El navegador no puede abrir ${archivo.name}. Guárdala como PNG, JPG o WebP.`, true);
    };
    nueva.src = url;
  }

  // ---- Exportación ----
  function nombreArchivo(w, h, ext) {
    const f = new Date();
    const dos = (n) => String(n).padStart(2, "0");
    const fecha = [f.getFullYear(), dos(f.getMonth() + 1), dos(f.getDate())].join("");
    const hora = [f.getHours(), f.getMinutes(), f.getSeconds()].map(dos).join("");
    return `retrato-${estado.destino}-${w}x${h}-${fecha}-${hora}.${ext}`;
  }

  async function exportar() {
    if (comparando) comparar();
    const c = componer(medidas());
    const tipo = estado.destino === "puntos" ? "image/png" : `image/${estado.salida.formato}`;
    const blob = await new Promise((ok) => c.toBlob(ok, tipo, estado.salida.calidad / 100));
    if (!blob) return avisar("No se ha podido crear el archivo. Prueba con un tamaño menor.", true);
    // Safari no crea WebP y devuelve PNG
    const ext = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" }[blob.type];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nombreArchivo(c.width, c.height, ext);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    const cambio = blob.type === tipo ? "" : " Este navegador no crea ese formato, así que va en PNG.";
    avisar(`Exportado: ${a.download}, ${Math.round(blob.size / 1024)} KB, en Descargas.${cambio}`);
  }

  function comparar() {
    comparando = !comparando;
    $("comparar").setAttribute("aria-pressed", String(comparando));
    pedir();
  }

  // ---- Eventos ----
  $("abrir").onclick = $("abrir-vacio").onclick = () => $("archivo").click();
  $("archivo").onchange = (e) => {
    cargar(e.target.files[0]);
    e.target.value = "";
  };
  $("comparar").onclick = comparar;
  $("deshacer").onclick = deshacer;
  $("exportar").onclick = exportar;
  $("restablecer").onclick = () => {
    estado.encuadre = valores(ENCUADRE);
    aplicarReceta(efectosDe());
  };
  for (const b of document.querySelectorAll("[data-destino]")) {
    b.onclick = () => {
      estado.destino = b.dataset.destino;
      anotar();
      montar();
    };
  }
  for (const r of [...RECETAS, { nombre: "Sorpresa" }]) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = r.nombre;
    b.onclick = r.efectos ? () => aplicarReceta(efectosDe(r.efectos)) : sorpresa;
    $("recetas").append(b);
  }

  addEventListener("dragover", (e) => {
    e.preventDefault();
    $("lienzo").classList.add("encima");
  });
  addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) $("lienzo").classList.remove("encima");
  });
  addEventListener("drop", (e) => {
    e.preventDefault();
    $("lienzo").classList.remove("encima");
    cargar(e.dataTransfer.files[0]);
  });
  addEventListener("paste", (e) => cargar(e.clipboardData.files[0]));
  addEventListener("keydown", (e) => {
    if (e.key !== "z" || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.target.type === "text") return;
    e.preventDefault();
    deshacer();
  });

  // Mover la imagen arrastrando
  const vista = $("vista");
  let agarre = null;
  vista.addEventListener("pointerdown", (e) => {
    vista.setPointerCapture(e.pointerId);
    agarre = { px: e.clientX, py: e.clientY, x: estado.encuadre.x, y: estado.encuadre.y };
  });
  vista.addEventListener("pointermove", (e) => {
    if (!agarre) return;
    const mover = (ini, delta, lado) => Math.max(-100, Math.min(100, Math.round((ini + (delta / lado) * 100) * 2) / 2));
    estado.encuadre.x = mover(agarre.x, e.clientX - agarre.px, vista.clientWidth);
    estado.encuadre.y = mover(agarre.y, e.clientY - agarre.py, vista.clientHeight);
    pedirBorrador();
  });
  for (const fin of ["pointerup", "pointercancel"]) {
    vista.addEventListener(fin, () => {
      agarre = null;
      anotar();
      crearGrupo($("encuadre"), ENCUADRE, estado.encuadre);
    });
  }

  montar();
  // El ASCII necesita la fuente cargada
  document.fonts.load('600 16px "IBM Plex Mono"').then(() => {
    atlasHechos.clear();
    pedir();
  }).catch(() => {});
})();
