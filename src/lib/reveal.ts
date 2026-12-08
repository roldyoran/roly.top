/**
 * Entrada de los bloques al hacer scroll.
 *
 * Un único IntersectionObserver para toda la página (Stats y Features lo
 * importan; Vite deduplica el módulo), en lugar de un observer por
 * componente. Se revela una sola vez por elemento y se deja de observar,
 * así no hay trabajo en cada scroll.
 *
 * El estado "oculto" vive en CSS (`html.js .reveal`, ver starwind.css) y
 * solo aplica con JS activo. Aquí hay fallbacks para `prefers-reduced-motion`
 * y para navegadores sin IntersectionObserver: en ambos casos se muestra
 * todo de inmediato.
 */

let observer: IntersectionObserver | null = null;

function revealNow() {
  document
    .querySelectorAll<HTMLElement>(".reveal:not(.is-revealed)")
    .forEach((el) => el.classList.add("is-revealed"));
}

function initReveal() {
  const items = document.querySelectorAll<HTMLElement>(
    ".reveal:not(.is-revealed)",
  );
  if (items.length === 0) return;

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealNow();
    return;
  }

  observer ??= new IntersectionObserver(
    (entries, obs) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        obs.unobserve(entry.target);
      }
      // Sin nada más que observar, se desconecta: cero trabajo en scroll
      // tras la primera visita completa a la página.
      if (
        document.querySelectorAll(".reveal:not(.is-revealed)").length === 0
      ) {
        obs.disconnect();
        observer = null;
      }
    },
    // Dispara un poco antes de que el bloque llegue al borde inferior: la
    // animación termina cuando el usuario lo tiene delante, sin "pop" tardío.
    { rootMargin: "0px 0px -8% 0px", threshold: 0 },
  );

  for (const el of items) observer.observe(el);
}

initReveal();
// Compatible con ClientRouter si se añade en el futuro.
document.addEventListener("astro:page-load", initReveal);
