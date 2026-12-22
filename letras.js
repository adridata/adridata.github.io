// Las letras del nombre y de las palabras grandes son piezas de papel: caen al verse,
// se pueden coger y lanzar, y un muelle las devuelve a su sitio.

(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const RIGIDEZ = 170;  // fuerza con la que el muelle tira de la letra
  const FRENO = 15;     // cuanto más alto, menos rebota
  const piezas = [];
  let enMarcha = false;

  for (const svg of document.querySelectorAll(".letras, .palabra")) {
    const esNombre = svg.classList.contains("letras");
    svg.querySelectorAll("path").forEach((el, i) => {
      const pieza = {
        el, svg, esNombre, x: 0, y: esNombre ? -900 : -50, giro: (i % 2 ? 1 : -1) * (esNombre ? 14 : 4), vx: 0, vy: 0, vg: 0,
        espera: i * 0.045, cogida: false,
        dormida: !esNombre, // las palabras esperan a entrar en pantalla
        entrando: !esNombre, // las palabras entran con un fundido corto y sin salirse de su sitio: nunca pisan lo de al lado
      };
      piezas.push(pieza);
      pintar(pieza);
      el.addEventListener("pointerdown", (e) => coger(e, pieza));
    });
  }
  arrancar();

  const vigia = new IntersectionObserver((entradas) => {
    for (const { isIntersecting, target } of entradas) {
      if (!isIntersecting) continue;
      vigia.unobserve(target);
      for (const p of piezas) if (p.svg === target) p.dormida = false;
      arrancar();
    }
  }, { threshold: 0.35 });
  document.querySelectorAll(".palabra").forEach((svg) => vigia.observe(svg));

  // Si nadie baja, las letras dan un salto en ola para invitar a seguir. Tres veces como mucho
  let saltos = 0;
  const reloj = setInterval(() => {
    if (scrollY > 10 || saltos === 3) return clearInterval(reloj);
    if (document.hidden || piezas.some((p) => p.cogida)) return;
    saltos++;
    piezas.filter((p) => p.esNombre).forEach((p, i) => { p.espera = (i % 12) * 0.035; p.vy = -950; });
    arrancar();
  }, 3500);

  function pintar(p) {
    p.el.style.opacity = p.dormida ? 0 : p.entrando ? 1 - Math.min(Math.abs(p.y) / 50, 1) : 1;
    p.el.style.pointerEvents = p.dormida ? "none" : ""; // mientras espera no debe tapar los enlaces de encima
    p.el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.giro}deg)`;
  }

  function arrancar() {
    if (enMarcha) return;
    enMarcha = true;
    let antes = performance.now();
    requestAnimationFrame(function paso(ahora) {
      const dt = Math.min(Math.max(ahora - antes, 0) / 1000, 0.032); // segundos desde el fotograma anterior
      antes = ahora;
      let quedan = 0;
      for (const p of piezas) {
        if (p.dormida) continue;
        if (p.cogida) { quedan++; continue; }
        if (p.espera > 0) { p.espera -= dt; quedan++; continue; }
        // Muelle: acelera hacia el origen y se frena según su velocidad
        p.vx += (-RIGIDEZ * p.x - FRENO * p.vx) * dt;
        p.vy += (-RIGIDEZ * p.y - FRENO * p.vy) * dt;
        p.vg += (-RIGIDEZ * p.giro - FRENO * p.vg) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.giro += p.vg * dt;
        const quieta = Math.abs(p.x) + Math.abs(p.y) + Math.abs(p.giro) < 0.3
                    && Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vg) < 3;
        if (quieta) { p.x = p.y = p.giro = p.vx = p.vy = p.vg = 0; p.entrando = false; }
        else quedan++;
        pintar(p);
      }
      if (quedan) requestAnimationFrame(paso);
      else enMarcha = false;
    });
  }

  function coger(e, p) {
    if (e.button) return;
    e.preventDefault();
    // De píxeles de pantalla a unidades del dibujo (distintas a lo ancho y a lo alto)
    const caja = p.svg.getBoundingClientRect(), vista = p.svg.viewBox.baseVal;
    const escalaX = vista.width / caja.width, escalaY = vista.height / caja.height;
    let ultimoX = e.clientX, ultimoY = e.clientY, cuando = e.timeStamp;
    p.cogida = true;
    p.entrando = false;
    p.espera = 0;
    p.vx = p.vy = p.vg = 0;
    // Primero pasa delante de las demás y después se captura el ratón: mover un elemento
    // de sitio anula su captura, y con un tirón rápido la letra se quedaba atascada
    p.svg.append(p.el);
    p.el.setPointerCapture(e.pointerId);

    const mover = (m) => {
      const dx = (m.clientX - ultimoX) * escalaX, dy = (m.clientY - ultimoY) * escalaY;
      const dt = Math.max((m.timeStamp - cuando) / 1000, 0.004);
      p.x += dx; p.y += dy;
      p.vx = 0.6 * p.vx + 0.4 * (dx / dt);
      p.vy = 0.6 * p.vy + 0.4 * (dy / dt);
      p.giro = Math.max(-16, Math.min(16, p.x * 0.05));
      ultimoX = m.clientX; ultimoY = m.clientY; cuando = m.timeStamp;
      pintar(p);
    };
    const soltar = () => {
      p.cogida = false;
      p.el.removeEventListener("pointermove", mover);
      p.el.removeEventListener("pointerup", soltar);
      p.el.removeEventListener("pointercancel", soltar);
      arrancar();
    };
    p.el.addEventListener("pointermove", mover);
    p.el.addEventListener("pointerup", soltar);
    p.el.addEventListener("pointercancel", soltar);
    arrancar();
  }
})();
