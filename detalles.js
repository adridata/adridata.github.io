// 1. La frase del cliente se queda fija y el scroll la traduce, trozo a trozo.
// 2. Las barras de la línea temporal crecen cuando se ven.
// 3. El vídeo: YouTube no se carga hasta que alguien lo pulsa.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const frase = document.querySelector(".peticion");
  const fija = frase.querySelector(".fija");
  const trozos = [...frase.querySelectorAll(".trozo")];
  const limitar = (v) => Math.min(Math.max(v, 0), 1);

  if (innerHeight >= 540) {
    frase.classList.add("en-escena");
    const mover = () => {
      const recorrido = frase.offsetHeight - fija.offsetHeight;
      const p = limitar(-frase.getBoundingClientRect().top / recorrido);
      trozos.forEach((trozo, i) => {
        const t = limitar((p - 0.12 - i * 0.2) / 0.18);
        trozo.style.setProperty("--sale", limitar(t * 2));        // primera mitad: gira lo que dijo el cliente
        trozo.style.setProperty("--llega", limitar(t * 2 - 1));   // segunda mitad: aparece el dato
      });
      frase.classList.toggle("traducida", p > 0.68);
    };
    addEventListener("scroll", mover, { passive: true });
    addEventListener("resize", mover);
    mover();
  }

  const linea = document.querySelector(".linea");
  linea.classList.add("por-crecer");
  new IntersectionObserver((entradas, vigia) => {
    if (!entradas.some((e) => e.isIntersecting)) return;
    linea.classList.remove("por-crecer");
    vigia.disconnect();
  }, { threshold: 0.4 }).observe(linea);
})();

(() => {
  const portada = document.querySelector(".video");
  portada.addEventListener("click", (e) => {
    // YouTube no se deja incrustar en un archivo abierto a mano (file://). Ahí funciona el enlace normal
    if (!location.protocol.startsWith("http") || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const marco = document.createElement("iframe");
    marco.className = "reproductor";
    marco.src = "https://www.youtube-nocookie.com/embed/PkOOoqc8cUo?autoplay=1&rel=0&playsinline=1";
    marco.title = "Vídeo de presentación de Adrián Martín";
    marco.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    marco.referrerPolicy = "strict-origin-when-cross-origin";
    portada.replaceWith(marco);
    marco.focus();
  });
})();
