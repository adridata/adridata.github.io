// TransporteMadrid por dentro. Cada capa enseña sus tiras de papel cuando llega a la pantalla:
//   bronze     las tiras llegan descolocadas y ahí se quedan (el XML no se toca)
//   silver     las mismas lecturas, ordenadas; la que trae error se marca, pero no se borra
//   cuarentena la que no se puede leer ni guardar, con su motivo
//   gold       solo las válidas, ordenadas de más a menos tráfico
// La tira azul claro (.seguida) es la misma lectura en todas las capas.
// Cada tira se mueve solo dentro de su propia capa: así nunca se pisan dos capas, en ningún momento.
// El estado final está en tuberia.css. Se anima una vez, con anime.js.
(() => {
  const pieza = document.querySelector(".tuberia");
  if (!pieza || typeof anime === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { animate, stagger, utils } = anime;

  const tiras = (capa) => [...pieza.querySelectorAll(`.${capa} .tira`)];
  const marca = pieza.querySelector(".marcada span"); // "error, no cuenta"
  const capas = ["bronze", "silver", "cuarentena", "gold"].map((c) => [c, tiras(c)]);
  utils.set([...capas.flatMap(([, t]) => t), marca], { opacity: 0 });

  // Espera a que una capa se vea. El margen de arriba cuenta también las que ya han pasado de largo
  const alVer = (capa) => new Promise((seguir) => {
    new IntersectionObserver(([e], vigia) => {
      if (!e.isIntersecting) return;
      vigia.disconnect();
      seguir();
    }, { threshold: 0.6, rootMargin: "99999px 0px 0px" }).observe(pieza.querySelector(`.${capa} .tiras`));
  });

  async function contar() {
    for (const [capa, t] of capas) {
      await alVer(capa);
      // Entran deslizándose de lado, sin salir de su capa (así no se pisan unas con otras)
      if (capa === "silver") animate(marca, { opacity: { from: 0, to: 1 }, scale: { from: 1.3 }, duration: 300, delay: 450, ease: "out(3)" });
      await animate(t, { opacity: { from: 0, to: 1, duration: 200, ease: "linear" }, translateX: { from: -40 }, duration: 450, delay: stagger(70), ease: "out(3)" });
    }
  }
  contar();
})();
