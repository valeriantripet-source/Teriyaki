/* Teriyaki : démarrage. */
(function () {
  "use strict";
  const T = window.T;
  const UI = T.UI;

  const fromHash = location.hash.slice(1);
  if (["jour", "plan", "aliments", "medailles", "profil"].includes(fromHash)) UI.route = fromHash;

  T.render(); /* écran d'attente */
  T.Store.init().then(() => {
    T.onChange(() => T.refresh());
    T.render();
    T.afterSheets();
  });

  /* Quand le clavier du téléphone réduit la fenêtre, les panneaux suivent et le champ actif reste visible */
  const vv = window.visualViewport;
  if (vv) {
    const fit = () => document.documentElement.style.setProperty("--vvh", Math.round(vv.height) + "px");
    vv.addEventListener("resize", fit);
    fit();
  }
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (t && t.matches && t.matches(".sheet input") && t.type !== "file" && t.type !== "range") setTimeout(() => t.scrollIntoView({ block: "center", behavior: "smooth" }), 280);
  });

  /* Si la page reste ouverte passé minuit, on bascule sur le nouveau jour */
  let lastDay = T.today();
  setInterval(() => {
    const now = T.today();
    if (now !== lastDay) {
      if (UI.date === lastDay) UI.date = now;
      lastDay = now;
      T.refresh();
    }
  }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      const now = T.today();
      if (now !== lastDay) {
        if (UI.date === lastDay) UI.date = now;
        lastDay = now;
      }
      T.refresh();
    }
  });
})();
