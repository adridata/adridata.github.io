// Cómo funciona Agerox, contado con recortes de papel (usa anime.js).
// Las posiciones están en agente.css. Aquí solo se decide qué se mueve y cuándo.
(() => {
  const raiz = document.querySelector(".agente");
  if (!raiz || !window.anime || matchMedia("(prefers-reduced-motion: reduce)").matches) return; // queda la lista

  const { createTimeline, stagger, utils } = anime;
  const mesa = raiz.querySelector(".mesa");
  const textos = [...raiz.querySelectorAll(".recorrido li")];
  const movil = matchMedia("(max-width: 700px)");

  const FIN = 18000;
  // Cada paso: cuándo empieza (ms), el verbo de su botón y dónde se para si se elige con ese botón
  const PASOS = [[0, "Pide", 1700], [1700, "Decide", 3500], [3500, "Traduce", 5450], [6000, "por significado", 7750],
    [8000, "Busca", 11400], [11400, "Redacta", 13000], [13000, "Comprueba", FIN]];
  const REESCRIBE = [15700, 16700]; // dentro del último paso, el rato en que vuelve a trabajar el modelo

  const NUMEROS = ["1", "2", "3", "o", "4", "5", "6"]; // «o»: el otro camino, no un paso más

  // Los 15 bultos de ejemplo: figuras genéricas, sin ningún dato
  mesa.querySelector(".bultos").innerHTML = Array.from({ length: 15 }, (_, i) =>
    `<svg viewBox="0 0 100 90"><use href="#f-${i % 3 === 1 ? "bobina" : "chapa"}"/></svg>`).join("");

  // Botones: uno por paso, pausar y repetir. Se crean aquí porque sin JavaScript no harían nada
  const marcas = document.createElement("div");
  marcas.className = "marcas";
  marcas.setAttribute("role", "group");
  marcas.setAttribute("aria-label", "Ir a un paso");
  marcas.innerHTML = PASOS.map(([, verbo], i) =>
    `<button type="button" class="${textos[i].className}">${NUMEROS[i]} <span>${verbo}</span></button>`).join("");
  const mandos = document.createElement("div");
  mandos.className = "mandos";
  mandos.innerHTML = `<button type="button" class="boton pausa">Empezar</button><button type="button" class="repetir">Repetir</button>`;
  const pie = document.createElement("div");
  pie.className = "pie-mesa";
  mesa.after(marcas, pie);
  pie.append(mandos, raiz.querySelector(".recorrido"));
  raiz.classList.add("con-mesa");
  const botones = [...marcas.children];
  const pausa = mandos.querySelector(".pausa");

  let linea;              // la línea de tiempo de anime.js
  let parada = FIN;       // dónde se detiene: al final, o al acabar el paso elegido
  let empezada = false;
  let lectura = 0;        // reloj de la parada para leer entre un paso y el siguiente
  let siguiente = 0;      // próximo paso en el que toca pararse a leer
  let fuera = false;      // en pausa porque la mesa ha salido de la pantalla

  function crear() {
    const $ = (s) => [...mesa.querySelectorAll(s)];
    // cqw y cqh son el 1 % del ancho y del alto de la mesa: valen para cualquier pantalla
    const en = (x, y) => ({ translateX: `${x}cqw`, translateY: `${y}cqh` });
    const cruzar = movil.matches ? en(0, 50) : en(46, 0);   // del papel del modelo al del código
    const volver = en(0, 0);
    const ancho = movil.matches ? 18.4 : 9.8;               // una casilla de .bultos
    const talla = movil.matches ? 0.32 : 0.36;              // la chapa cortada, ya en su casilla

    const bultos = $(".bultos svg");
    const buenos = [bultos[2], bultos[8]];                  // los que pasan el filtro
    const resto = bultos.filter((b) => !buenos.includes(b));
    const citados = $(".respuesta svg");
    const encontrados = [...buenos, $(".chapa-grande")[0]];

    utils.set([...$(".papel, .orden, .respuesta, .inventado, .chapa-grande, .sobra"), ...bultos], { ...en(0, 0), rotate: 0, scale: 1 });
    utils.set($(".retal b"), { scaleY: 0 });
    utils.set($(".respuesta i"), { scaleX: 0 });

    const l = createTimeline({ autoplay: false, defaults: { duration: 500, ease: "out(3)" }, onUpdate: alAvanzar });
    const aparece = { to: 1, duration: 100 };
    const rotulo = (cual, entra, sale) => l
      .add($(cual), { opacity: 1, duration: 200 }, entra)
      .add($(cual), { opacity: 0, duration: 200 }, sale);

    // 1. La petición cae sobre la mesa, en trozos
    l.add($(".frase, .retal"), { opacity: aparece, translateY: ["-60cqh", "0cqh"], rotate: [-14, 0], duration: 700, ease: "outBack(1.4)", delay: stagger(170) }, 100)

    // 2. El modelo la lee y escribe un encargo
      .add($(".retal"), { scale: [1, 1.14, 1], delay: stagger(180) }, 1700)
      .add($(".o1"), { opacity: aparece, scale: [0.4, 1], ease: "outBack(2)" }, 2600)

    // 3. El encargo cruza, y cada trozo cruza con él y se da la vuelta
      .add($(".o1"), { ...cruzar, ease: "inOut(3)", duration: 600 }, 3500)
      .add($(".retal"), { ...cruzar, ease: "inOut(3)", duration: 600, delay: stagger(100) }, 3600)
      .add($(".retal span"), { scaleY: 0, duration: 160, ease: "in(2)", delay: stagger(180) }, 4400)
      .add($(".retal b"), { scaleY: 1, duration: 260, ease: "outBack(2)", delay: stagger(180) }, 4560)
      .add($(".o1"), { opacity: 0, duration: 200 }, 5000)
      .add($(".retal"), { ...volver, ease: "inOut(3)", duration: 600, delay: stagger(60) }, 5500);
    rotulo(".u-diccionario", 3800, 5900);
    // El otro camino. La petición se apaga porque no pasa por aquí: es otro cliente, que cuenta un uso.
    // La ficha que más se parece se acerca y las demás se apartan
    l.add($(".frase, .retal"), { opacity: 0.2, duration: 200 }, 6000)
      .add($(".uso"), { opacity: aparece, scale: [0.6, 1], ease: "outBack(1.6)" }, 6100)
      .add($(".hoja-ficha"), { opacity: aparece, translateY: ["30cqh", "0cqh"], delay: stagger(80) }, 6200)
      .add($(".f2"), { translateY: movil.matches ? "-6cqh" : "-9cqh", scale: 1.15, ease: "outBack(2)" }, 6950)
      .add($(".f1, .f3"), { translateY: "9cqh", opacity: 0.25 }, 6950)
      .add($(".mia"), { opacity: aparece, scale: [0.4, 1], ease: "outBack(2)", duration: 350 }, 7150)
      .add($(".uso, .hoja-ficha, .mia"), { opacity: 0, duration: 150 }, 7800)
      .add($(".frase, .retal"), { opacity: 1, duration: 150 }, 7800);
    rotulo(".u-fichas", 6100, 7800);

    // 4. Los datos se juntan en el segundo encargo: cae el inventario, se filtra y quedan los que encajan
    l.add($(".retal"), { opacity: 0, duration: 120 }, 8050)
      .add($(".o2"), { opacity: aparece, scale: [0.4, 1], ease: "outBack(2)", duration: 350 }, 8000)
      .add($(".o2"), { ...cruzar, ease: "inOut(3)" }, 8350)
      .add(bultos, { opacity: aparece, translateY: ["-30cqh", "0cqh"], rotate: [-20, 0], duration: 420, delay: stagger(28) }, 8400)
      .add($(".o2"), { opacity: 0, duration: 150 }, 8900)
      .add(resto, { opacity: 0, translateY: "26cqh", rotate: 24, ease: "in(2)", duration: 420, delay: stagger(16) }, 9400)
      .add(buenos[0], { translateX: `${2 * ancho}cqw`, ease: "inOut(3)" }, 9950)
      .add(buenos[1], { translateX: `${ancho}cqw`, ease: "inOut(3)" }, 10000)
    // Si nada encaja: se corta uno más grande y sobra un trozo
      .add($(".chapa-grande"), { opacity: aparece, scale: [0.7, 1], duration: 350 }, 10150)
      .add($(".sobra"), { translateX: "120%", translateY: "60%", rotate: 25, opacity: 0, ease: "in(2)", duration: 450 }, 10600)
      .add($(".chapa-grande"), { ...(movil.matches ? en(51, 11) : en(26.5, 20)), scale: talla, ease: "inOut(3)", duration: 300 }, 11050);
    rotulo(".u-inventario", 8500, 10050);
    rotulo(".u-reglas", 10150, 11200);

    // 5. El modelo escribe la respuesta. El tercer bulto, el azul, no ha salido de ninguna búsqueda
    l.add($(".frase"), { opacity: 0, duration: 200 }, 11400)
      .add($(".respuesta"), { opacity: aparece, translateY: ["40cqh", "0cqh"], rotate: [6, 0], ease: "outBack(1.2)" }, 11450)
      .add($(".respuesta i"), { scaleX: 1, duration: 350, delay: stagger(250) }, 11800)
      .add([citados[0], citados[1]], { opacity: aparece, scale: [0.3, 1], duration: 300, ease: "outBack(2)", delay: stagger(250) }, 11950)
      .add($(".inventado"), { opacity: aparece, scale: [0.3, 1], duration: 300, ease: "outBack(2)" }, 12450)

    // 6. El verificador compara cada bulto citado con los encontrados
      .add($(".respuesta, .inventado"), { ...cruzar, ease: "inOut(3)", duration: 550 }, 13000);
    rotulo(".u-verificador", 13300, 14350);
    rotulo(".u-no", 14550, 16500);
    l.add($(".u-verificador"), { opacity: 1, duration: 150 }, 16750)
      .add($(".u-verificador"), { opacity: 0, duration: 100 }, 17400)
      .add($(".u-si"), { opacity: 1, duration: 150 }, 17500);
    const pareja = (i, cuando) => {
      const t = i === 2 ? talla : 1;
      l.add(citados[i], { scale: [1, 1.3, 1], duration: 300 }, cuando)
        .add(encontrados[i], { scale: [t, t * 1.3, t], duration: 300 }, cuando);
    };
    pareja(0, 13600);
    pareja(1, 13850);
    // El tercero no tiene pareja: NO, y fuera
    l.add($(".inventado"), { rotate: [0, -10, 10, 0], duration: 300 }, 14100)
      .add($(".no"), { opacity: 1, duration: 60 }, 14400)
      .add($(".no path"), { scale: [2.6, 1], duration: 260, ease: "in(3)", delay: stagger(130) }, 14400)
      .add($(".inventado"), { translateY: movil.matches ? "95cqh" : "60cqh", rotate: 140, ease: "in(2)", duration: 650 }, 14850)
      .add($(".inventado"), { opacity: 0, duration: 100 }, 15500)
    // Vuelve al modelo, que lo cambia por uno de los encontrados, y se comprueba otra vez
      .add($(".no"), { opacity: 0, duration: 200 }, 15700)
      .add($(".respuesta"), { ...volver, ease: "inOut(3)" }, 15700)
      .add(citados[2], { opacity: aparece, scale: [0.3, 1], duration: 300, ease: "outBack(2)" }, 16200)
      .add($(".respuesta"), { ...cruzar, ease: "inOut(3)" }, 16500);
    pareja(0, 17000);
    pareja(1, 17130);
    pareja(2, 17260);
    l.add(encontrados, { opacity: 0, duration: 150 }, 17400)
      .add($(".si"), { opacity: 1, duration: 60 }, 17500)
      .add($(".si path"), { scale: [2.6, 1], duration: 240, ease: "in(3)", delay: stagger(80) }, 17500)
      .add({ duration: 1 }, FIN);                         // un respiro con el SÍ a la vista
    return l;
  }

  // Cada paso dura al menos lo que se tarda en leerlo por encima: 170 ms por palabra
  const paraLeer = PASOS.map(([inicio, , fin], i) => Math.max(400, textos[i].textContent.trim().split(/\s+/).length * 170 - (fin - inicio)));
  const andando = () => !linea.paused || lectura > 0;
  function detener() {
    clearTimeout(lectura);
    lectura = 0;
    linea.pause();
  }

  // En cada fotograma: marca el paso actual y se detiene donde toca
  function alAvanzar() {
    if (!linea) return;
    const t = linea.currentTime;
    if (t >= parada && !linea.paused) linea.pause();
    else if (parada === FIN && !linea.paused && t >= PASOS[siguiente][2]) {
      linea.pause();
      lectura = setTimeout(() => { lectura = 0; linea.play(); }, paraLeer[siguiente++]);
    }
    pintar(Math.min(t, parada - 1));
  }

  function pintar(t) {
    const paso = PASOS.filter(([inicio]) => t >= inicio).length - 1;
    mesa.dataset.quien = t >= REESCRIBE[0] && t < REESCRIBE[1] ? "modelo" : textos[paso].classList[0] || "";
    textos.forEach((li, i) => li.classList.toggle("actual", i === paso));
    botones.forEach((b, i) => (i === paso ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    // Al acabar no queda nada que pausar. No se esconde, para no perder el foco del teclado
    const acabada = !andando() && linea.currentTime >= FIN;
    pausa.setAttribute("aria-disabled", acabada);
    pausa.textContent = andando() || acabada ? "Pausar" : empezada ? "Seguir" : "Empezar";
  }

  function ir(desde, hasta) {
    detener();
    empezada = true;
    parada = hasta;
    siguiente = PASOS.findIndex(([, , fin]) => fin > desde || fin === FIN);
    linea.seek(desde);
    linea.play();
    pintar(desde);
  }

  pausa.addEventListener("click", () => {
    if (pausa.getAttribute("aria-disabled") === "true") return;
    if (!andando()) ir(linea.currentTime, FIN);
    else { detener(); pintar(linea.currentTime); }
  });
  mandos.querySelector(".repetir").addEventListener("click", () => ir(0, FIN));
  // Un paso elegido se reproduce y se queda quieto al acabar, para poder leerlo
  botones.forEach((b, i) => b.addEventListener("click", () => ir(PASOS[i][0], PASOS[i][2])));

  linea = crear();
  pintar(0);

  // Al girar el móvil cambia el recorrido: se rehace la línea y se sigue donde estaba
  movil.addEventListener("change", () => {
    const t = linea.currentTime, andaba = andando();
    detener();
    linea.revert();
    linea = crear();
    linea.seek(t);
    if (andaba) ir(t, parada);
    else pintar(Math.min(t, parada - 1));
  });

  // Empieza al verse media mesa; si sale de la pantalla, espera
  new IntersectionObserver((entradas) => {
    const e = entradas[entradas.length - 1];
    if (e.intersectionRatio >= 0.5) {
      if (!empezada || fuera) ir(linea.currentTime, parada);
      fuera = false;
    } else if (!e.isIntersecting && andando()) {
      detener();
      pintar(linea.currentTime);
      fuera = true;
    }
  }, { threshold: [0, 0.5] }).observe(mesa);
})();
