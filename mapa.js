// El viaje: el nombre llena la pantalla. Al bajar se encoge y deja sitio a la
// presentación; después se deshace en puntos, los puntos se ordenan como
// un archivo, los que no valen se apartan y el resto dibuja Madrid.
// Cada punto es una lectura de datos/sensores.js. Sin este archivo se ve la versión fija.

(() => {
  const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pantallaBaja = innerHeight < 540; // por ejemplo, un móvil en horizontal
  if (sinMovimiento || pantallaBaja || typeof SENSORES === "undefined") return;

  const viaje = document.querySelector(".viaje");
  const escena = document.querySelector(".escena");
  const cabecera = document.querySelector(".cabecera");
  const presentacion = document.querySelector(".presentacion");
  const intro = document.querySelector(".intro");         // franja pequeña de la portada (0 px de scroll)
  const posicion = document.querySelector(".posicion");  // "Estudiante de Ingeniería..."
  const lineas = [...posicion.children];
  const sitio = document.querySelector(".sitio");       // sitio del nombre ya encogido
  const hueco = document.querySelector(".hueco");       // sitio del mapa
  const caja = document.querySelector(".apartadas");    // sitio de las lecturas que no valen
  const lienzo = document.querySelector(".puntos");
  const ctx = lienzo.getContext("2d");
  document.documentElement.classList.add("con-viaje");

  // Colores de la paleta, en números para poder mezclarlos
  const MARRON = [122, 78, 53], BEIS = [241, 233, 220], BRONCE = [176, 125, 85];
  const TINTA = [35, 23, 15], TERRACOTA = [192, 101, 74], AZUL = [94, 143, 192];
  const NIVELES = [AZUL, BRONCE, TERRACOTA, [35, 23, 15]]; // fluido, lento, retenciones, congestión
  const RADIOS = [2.4, 3.6, 5.2, 8];

  const N = SENSORES.puntos.length;
  const COLUMNAS = 70;
  // Un número fijo "al azar" por punto, para que no salgan todos a la vez
  const azar = Array.from({ length: N }, (_, i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1);
  let puntos = [], radioLetra = 3, radioFila = 2, escalaMapa = 1;
  const INTRO = 0.2; // parte del recorrido dedicada al nombre y la presentación
  let altos = [], antes = 0;
  let nombre = null, grande = null, pequeno = null;
  let meta = 0, actual = -1, pendiente = false, anchoPrevio = 0;

  const limitar = (v) => Math.min(Math.max(v, 0), 1);
  const tramo = (p, desde, hasta) => limitar((p - desde) / (hasta - desde));
  const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const mezcla = (a, b, t) => a + (b - a) * t;
  const color = (a, b, t) => `rgb(${a.map((v, i) => Math.round(mezcla(v, b[i], t))).join()})`;
  const turno = (t, retraso, peso) => suave(limitar(t * (1 + peso) - retraso * peso));

  // Reparte N puntos dentro de las letras, en una trama regular medida en píxeles
  function rellenarLetras(svg, ancho, alto) {
    const vista = svg.viewBox.baseVal;
    const formas = [...svg.querySelectorAll("path")].map((el) => new Path2D(el.getAttribute("d")));
    let paso = Math.sqrt((ancho * alto * 0.62) / N), dentro = [];
    for (let intento = 0; intento < 12; intento++) {
      dentro = [];
      for (let y = paso / 2, fila = 0; y < alto; y += paso, fila++) {
        for (let x = (fila % 2 ? paso : paso / 2); x < ancho; x += paso) {
          const u = (x / ancho) * vista.width, v = (y / alto) * vista.height;
          if (formas.some((f) => ctx.isPointInPath(f, u, v, "evenodd"))) dentro.push([x, y]);
        }
      }
      if (dentro.length >= N) break;
      paso *= Math.sqrt(dentro.length / N) * 0.998; // ajusta la trama hasta que quepan justos
    }
    const elegidos = Array.from({ length: N }, (_, i) => dentro[Math.floor((i * dentro.length) / N)]);
    return { elegidos, paso };
  }

  function medir() {
    const base = escena.getBoundingClientRect();
    const densidad = Math.min(devicePixelRatio || 1, 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const svg = [...document.querySelectorAll(".letras")].find((s) => getComputedStyle(s).display !== "none");
    svg.style.transform = "none";
    nombre = svg;
    grande = svg.getBoundingClientRect();
    altos = lineas.map((linea) => linea.offsetHeight * 1.05);
    // Recogido, el nombre no se aplasta: como mucho, 4,6 veces más ancho que alto
    const banda = sitio.getBoundingClientRect();
    pequeno = { left: banda.left, top: banda.top, height: banda.height, width: Math.min(banda.width, banda.height * 4.6) };
    const { elegidos, paso } = rellenarLetras(svg, pequeno.width, pequeno.height);

    lienzo.width = Math.round(base.width * densidad);
    lienzo.height = Math.round(base.height * densidad);
    ctx.setTransform(densidad, 0, 0, densidad, 0, 0);

    const s = pequeno, m = hueco.getBoundingClientRect(), c = caja.getBoundingClientRect();
    const celda = m.width / COLUMNAS;
    radioLetra = paso * 0.46;
    radioFila = celda * 0.34;
    escalaMapa = Math.max(m.width / 1000, 0.5);

    // Cada columna del archivo recibe la franja de letras que le queda más cerca
    elegidos.sort((a, b) => a[0] - b[0]);
    const letra = new Array(N);
    let usados = 0;
    for (let col = 0; col < COLUMNAS; col++) {
      const filas = Math.ceil((N - col) / COLUMNAS);
      const franja = elegidos.slice(usados, usados + filas).sort((a, b) => a[1] - b[1]);
      franja.forEach((punto, fila) => { letra[fila * COLUMNAS + col] = punto; });
      usados += filas;
    }

    const hueco2 = 6.5, porFila = Math.max(Math.floor(c.width / hueco2), 1);
    let apartados = 0;
    puntos = SENSORES.puntos.map(([x, y, nivel], i) => {
      const p = {
        nivel, fuera: nivel >= 0 && (x < 0 || x > 1000 || y < 0 || y > 1000), col: (i % COLUMNAS) / COLUMNAS, azar: azar[i],
        x0: s.left - base.left + letra[i][0], y0: s.top - base.top + letra[i][1],
        x1: m.left - base.left + ((i % COLUMNAS) + 0.5) * celda,
        y1: m.top - base.top + (Math.floor(i / COLUMNAS) + 0.5) * celda,
        x2: m.left - base.left + (x / 1000) * m.width, y2: m.top - base.top + (y / 1000) * m.height,
      };
      if (nivel < 0) { // no vale: su destino es la caja
        p.x2 = c.left - base.left + ((apartados % porFila) + 0.5) * hueco2;
        p.y2 = c.top - base.top + (Math.floor(apartados / porFila) + 0.5) * hueco2;
        apartados++;
      }
      return p;
    });
  }

  function dibujar(total) {
    // Primera parte: el nombre pasa de llenar la pantalla a su sitio
    const encoge = suave(tramo(total, 0.004, 0.05)), entra = tramo(total, 0.06, 0.09);
    const x = mezcla(0, pequeno.left - grande.left, encoge), y = mezcla(0, pequeno.top - grande.top, encoge);
    const sx = mezcla(1, pequeno.width / grande.width, encoge), sy = mezcla(1, pequeno.height / grande.height, encoge);
    nombre.style.transform = `translate(${x}px, ${y}px) scale(${sx}, ${sy})`;

    // Segunda parte: el viaje de los puntos, de 0 a 1
    const p = tramo(total, INTRO, 1);
    const ordenar = tramo(p, 0.07, innerWidth < 700 ? 0.115 : 0.15) /* en móvil, más corto: se ve menos tiempo la mancha de puntos a medio ordenar */, marcar = tramo(p, 0.35, 0.41), apartar = tramo(p, 0.41, 0.56);
    const volar = tramo(p, 0.6, 0.82), pintar = tramo(p, 0.83, 0.91), claro = tramo(p, 0.04, 0.075);

    escena.style.backgroundColor = color(MARRON, BEIS, claro);
    const sale = 1 - tramo(p, 0.015, 0.045), seVen = entra * sale;
    lineas.forEach((linea, i) => {
      // Cada línea aparece con opacidad y sube un poco, sin recorte: nunca se ve a medias
      const sube = 1 - suave(tramo(total, 0.03 + i * 0.004, 0.048 + i * 0.004));
      linea.style.overflow = "visible";
      linea.style.opacity = 1 - sube;
      for (const trozo of linea.children) trozo.style.transform = `translateY(${sube * altos[i] * 0.3}px)`;
    });
    // La franja pequeña se apaga en el primer tramo, antes de que entre la frase grande: nunca se ven las dos
    const apaga = tramo(total, 0.003, 0.02);
    intro.style.opacity = 1 - apaga;
    intro.style.visibility = apaga < 1 ? "visible" : "hidden";
    posicion.style.opacity = sale;
    posicion.style.visibility = total > 0.028 && sale > 0 ? "visible" : "hidden";
    nombre.style.visibility = p < 0.012 ? "visible" : "hidden";
    cabecera.style.opacity = entra;
    cabecera.style.pointerEvents = entra > 0.5 ? "" : "none";
    presentacion.style.opacity = seVen;
    presentacion.style.pointerEvents = seVen > 0.5 ? "" : "none";
    escena.classList.toggle("claro", claro > 0.5);
    cabecera.classList.toggle("clara", claro > 0.5);    // sobre beis, el menú va en oscuro
    cabecera.classList.toggle("fondo", claro === 1);   // y tapa lo que pasa por debajo
    escena.dataset.paso = p < 0.127 ? 0 : p < 0.35 ? 1 : p < 0.59 ? 2 : p < 0.83 ? 3 : 4;

    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    if (p < 0.012) return;

    // Un trazo por grupo: es mucho más rápido que pintar punto a punto
    // Mientras vuelan hay dos grupos por nivel: los que aún son bronce y los que ya son azules
    const volando = volar > 0 && volar < 1;
    for (const [nivel, llegando] of volando
      ? [[0, false], [1, false], [2, false], [3, false], [0, true], [1, true], [2, true], [3, true], [-1]]
      : [[0], [1], [2], [3], [-1]]) {
      // El fondo pasa de marrón a beis: los puntos cruzan por tinta oscura para no confundirse con él
      if (claro < 1) ctx.fillStyle = claro < 0.5 ? color(BEIS, TINTA, tramo(claro, 0.15, 0.3)) : color(TINTA, BRONCE, tramo(claro, 0.6, 1));
      else if (nivel < 0) ctx.fillStyle = color(BRONCE, TERRACOTA, marcar);
      else if (volar < 1) ctx.fillStyle = color(BRONCE, AZUL, llegando ? 1 : 0);
      else ctx.fillStyle = color(AZUL, NIVELES[nivel], pintar);
      ctx.beginPath();
      for (const q of puntos) {
        if (q.nivel !== nivel) continue;
        const a = turno(ordenar, q.col, 0.25);
        const b = nivel < 0 ? turno(apartar, q.azar, 1.2) : turno(volar, q.azar, 1);
        if (volando && nivel >= 0 && (b > 0.5) !== llegando) continue;
        const x = mezcla(mezcla(q.x0, q.x1, a), q.x2, b);
        const y = mezcla(mezcla(q.y0, q.y1, a), q.y2, b);
        let r = mezcla(radioLetra, radioFila, a);
        if (nivel < 0) r = mezcla(r * (1 + 0.6 * marcar), 2.4, b);
        else r = mezcla(r, mezcla(2.4, RADIOS[nivel], pintar) * escalaMapa, b);
        if (q.fuera) r *= 1 - b; // los sensores fuera del encuadre se apagan
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  // El dibujo persigue al scroll con suavidad y se para cuando lo alcanza
  function fotograma(ahora) {
    // Depende del tiempo, no de los fotogramas: va igual de rápido en cualquier pantalla
    const avance = 1 - Math.exp(-Math.min(Math.max(ahora - antes, 0), 100) / 90);
    antes = ahora;
    const falta = meta - actual;
    actual = Math.abs(falta) < 0.0004 ? meta : actual + falta * avance;
    dibujar(actual);
    if (actual !== meta) requestAnimationFrame(fotograma);
    else pendiente = false;
  }
  function alBajar() {
    const recorrido = viaje.offsetHeight - escena.offsetHeight;
    meta = limitar(-viaje.getBoundingClientRect().top / recorrido);
    if (actual < 0) actual = meta;
    if (!pendiente) { pendiente = true; antes = performance.now(); requestAnimationFrame(fotograma); }
  }
  function alCambiarTamano() {
    // En el móvil la barra del navegador cambia el alto sin parar: solo importa el ancho
    if (innerWidth === anchoPrevio && matchMedia("(pointer: coarse)").matches) return;
    anchoPrevio = innerWidth;
    medir();
    alBajar();
  }

  // Con el teclado: si el foco entra en algo que aún no se ve, se baja hasta donde se ve
  for (const zona of [cabecera, presentacion]) {
    zona.addEventListener("focusin", () => {
      const lugar = 0.14 * (viaje.offsetHeight - escena.offsetHeight);
      if (Number(getComputedStyle(zona).opacity) < 0.5) scrollTo({ top: lugar, behavior: "instant" });
    });
  }

  addEventListener("scroll", alBajar, { passive: true });
  addEventListener("resize", alCambiarTamano);
  document.fonts.ready.then(() => { medir(); alBajar(); });
  alCambiarTamano();
  // Las transiciones de los textos se activan después de colocarlos, para que no destellen al cargar
  setTimeout(() => document.documentElement.classList.add("listo"), 100);
})();
