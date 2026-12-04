/* Teriyaki : charpente de l'écran, feuilles, messages et composants partagés. */
(function () {
  "use strict";
  const T = window.T;
  const h = T.h;
  const S = T.S;

  const UI = (T.UI = { route: "jour", date: T.today(), q: "", famFilter: null, sheets: 0, planMode: null, detail: false });
  T.views = {};

  /* --- Composants ----------------------------------------------------------------- */
  const famId = (f) => (T.FAM[f] ? f : "divers");
  /* Une famille se reconnaît à son pictogramme, à l'encre pâle : aucune couleur ne la désigne. */
  const pic = (size) => (size === "sm" ? 16 : size === "lg" ? 26 : 18);
  T.Tile = function (fam, size) {
    const f = famId(fam);
    return h("span.tile" + (size ? "." + size : ""), { role: "img", "aria-label": T.FAM[f].nom, title: T.FAM[f].nom }, T.icon(f, pic(size)));
  };
  /* Pictogramme d'un plat : sa famille s'il n'en a presque qu'une, sinon un pictogramme neutre */
  T.TileFor = function (famMap, icon, size) {
    const parts = T.famParts(famMap);
    const top = parts.slice().sort((a, b) => b.part - a.part)[0];
    if (top && top.part >= 0.85) return T.Tile(top.id, size);
    return h("span.tile" + (size ? "." + size : ""), { "aria-hidden": "true" }, T.icon(icon || "pot", pic(size)));
  };
  T.dominant = function (famMap) {
    let best = "divers";
    let v = -1;
    for (const k in famMap || {}) if (famMap[k] > v) { v = famMap[k]; best = k; }
    return best;
  };
  const famLabel = (parts) => "Répartition par famille : " + parts.map((p) => p.nom + " " + Math.round(p.part * 100) + " %").join(", ");
  /* Ce qu'il y a dans un plat, en un coup d'œil : les pictogrammes de ses familles, de la plus présente à la moins présente */
  T.Band = function (famMap) {
    const parts = T.famParts(famMap).sort((a, b) => b.part - a.part);
    if (!parts.length) return h("span.fams", { role: "img", "aria-label": "Rien pour l'instant" });
    return h("span.fams", { role: "img", "aria-label": famLabel(parts), title: parts.map((p) => p.nom).join(", ") }, parts.filter((p, i) => i < 5 && (p.part >= 0.08 || i === 0)).map((p) => T.icon(p.id, 15)));
  };
  /* La répartition détaillée : une ligne par famille, un filet d'encre à la mesure de sa part, ses calories */
  T.FamRows = function (famMap) {
    const parts = T.famParts(famMap).sort((a, b) => b.part - a.part);
    if (!parts.length) return null;
    /* le filet le plus long est celui de la première famille : les autres se lisent par rapport à elle */
    const top = parts[0].part;
    return h("div.famrows", { role: "img", "aria-label": famLabel(parts) }, parts.map((p) =>
      h("div", h("span.tile.sm", T.icon(p.id, 16)), h("span.n", p.nom),
        h("span.bar", h("i", { style: { width: Math.max(2, Math.round((p.part / top) * 100)) + "%" } })),
        h("span.k", h("b", T.n0(p.kcal)), "kcal"))));
  };
  T.Meter = function (value, max, cls) {
    const pct = max > 0 ? T.clamp((value / max) * 100, 0, 100) : 0;
    return h("div.meter" + (cls ? "." + cls : ""), { role: "img", "aria-label": Math.round(pct) + " %" }, h("i", { vars: { "--p": pct + "%" } }));
  };
  T.Stepper = function (o) {
    let v = o.value;
    const out = h("span.v.num");
    const paint = () => {
      T.clear(out);
      T.add(out, [o.format ? o.format(v) : T.n0(v), o.unit ? h("small", o.unit) : null]);
    };
    const set = (nv) => {
      v = T.clamp(nv, o.min, o.max);
      paint();
      o.onchange && o.onchange(v);
    };
    paint();
    return h("div.stepper", { role: "group", "aria-label": o.label || "" },
      h("button", { type: "button", "aria-label": "Moins", onclick: () => set(v - (o.step || 1)) }, T.icon("minus")),
      out,
      h("button", { type: "button", "aria-label": "Plus", onclick: () => set(v + (o.step || 1)) }, T.icon("plus")));
  };
  /* Puces à choix unique ou multiple. options : [[valeur, libellé]] */
  T.Chips = function (o) {
    let val = o.multi ? new Set(o.value || []) : o.value;
    const wrap = h("div.chips", { role: "group", "aria-label": o.label || "" });
    const paint = () => {
      for (const b of wrap.children) b.setAttribute("aria-pressed", String(o.multi ? val.has(b._v) : val === b._v));
    };
    for (const [v, lab] of o.options) {
      const b = h("button.chip", { type: "button", onclick: () => {
        if (o.multi) { val.has(v) ? val.delete(v) : val.add(v); o.onchange(Array.from(val)); }
        else { val = val === v && o.optional ? null : v; o.onchange(val); }
        paint();
      } }, lab);
      b._v = v;
      wrap.appendChild(b);
    }
    paint();
    return wrap;
  };
  T.FamChips = function (o) {
    let val = o.value;
    const wrap = h((o.scroll ? "div.hscroll" : "div.chips"), { role: "group", "aria-label": "Famille" });
    const paint = () => {
      for (const b of wrap.children) b.setAttribute("aria-pressed", String(val === b._v));
    };
    const mk = (v, kids, cls) => {
      const b = h("button.chip" + (cls || ""), { type: "button", onclick: () => { val = val === v && o.optional ? null : v; paint(); o.onchange(val); } }, kids);
      b._v = v;
      return b;
    };
    if (o.all) wrap.appendChild(mk(null, "Tout"));
    for (const f of T.FAMILIES) wrap.appendChild(mk(f.id, [T.icon(f.id, 15), o.short ? f.court : f.nom], ".fam"));
    paint();
    wrap.set = (v) => { val = v; paint(); };
    return wrap;
  };
  T.Seg = function (o) {
    let val = o.value;
    const wrap = h("div.seg", { role: "group", "aria-label": o.label || "" });
    const paint = () => {
      for (const b of wrap.children) b.setAttribute("aria-pressed", String(val === b._v));
    };
    for (const [v, lab] of o.options) {
      const b = h("button", { type: "button", onclick: () => { val = v; paint(); o.onchange(v); } }, lab);
      b._v = v;
      wrap.appendChild(b);
    }
    paint();
    return wrap;
  };
  T.Field = function (label, control, hint) {
    const id = control.id || (control.querySelector && control.querySelector("input,select") && control.querySelector("input,select").id);
    return h("div.field", h("label", id ? { for: id } : null, label), control, hint ? h("div.tiny.muted", hint) : null);
  };
  T.NumInput = function (o) {
    const input = h("input.input", { id: o.id, type: "text", inputmode: o.int ? "numeric" : "decimal", autocomplete: "off", placeholder: o.placeholder || "0", value: o.value === null || o.value === undefined ? "" : String(o.value).replace(".", ","), "aria-label": o.label || null, oninput: () => o.oninput && o.oninput(T.num(input.value)),
      /* à la prise du curseur, tout est sélectionné : taper remplace la valeur déjà là */
      onfocus: () => { try { input.select(); } catch (e) { /* sans gravité */ } } });
    const wrap = o.unit ? h("div.unit-wrap", input, h("span.unit", o.unit)) : input;
    wrap.input = input;
    return wrap;
  };
  T.Section = function (title, right, ...kids) {
    return h("section.sect", h("div.sect-h", h("h2.h2", title), right || null), kids);
  };
  T.Note = function (icon, ...kids) {
    return h("div.note", T.icon(icon || "info", 20), h("div", kids));
  };

  let toastEl = null;
  let toastTimer = null;

  /* Le sceau de l'appli : un petit carré rouge, posé légèrement de travers */
  T.Hanko = () => h("div.hanko", { "aria-hidden": "true" }, "T");

  /* Le cercle du jour : un trait de pinceau qui se referme à mesure que le budget se remplit.
     pct : part du budget mangée, de 0 à 100. */
  const ensoTpl = document.createElement("template");
  T.Enso = function (pct, label) {
    const p = Math.round(T.clamp(pct, 0, 100) * 10) / 10;
    const ink = 'stroke="currentColor"';
    let arcs = '<circle cx="130" cy="130" r="104" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/>';
    if (p >= 1) {
      const c = (r, w, extra) => '<circle cx="130" cy="130" r="' + r + '" ' + ink + ' stroke-width="' + w + '" pathLength="100" ' + extra + "/>";
      /* le trait plein, puis deux poils de pinceau qui le bordent */
      arcs += c(104, 17, 'stroke-linecap="round" stroke-dasharray="' + p + ' 100" transform="rotate(-88 130 130)"');
      if (p > 8) arcs += c(111.5, 4, 'stroke-linecap="round" stroke-dasharray="' + (p - 5) + ' 100" opacity="0.8" transform="rotate(-82 130 130)"');
      arcs += c(96, 3.5, 'stroke-linecap="round" stroke-dasharray="' + Math.min(100, p + 2) + ' 100" opacity="0.7" transform="rotate(-90 130 130)"');
      /* la fin du geste : l'encre s'épuise */
      const tail = (r, w, from, len, op) => {
        const l = Math.min(len, 100 - from);
        if (l > 0.5) arcs += c(r, w, 'stroke-dasharray="0 ' + from + " " + l + " " + (100 - from - l) + '" opacity="' + op + '" transform="rotate(-88 130 130)"');
      };
      tail(104, 10, p, 6, 0.4);
      tail(100, 2, p + 2, 8, 0.5);
      tail(108.5, 1.5, p + 1, 6, 0.45);
    }
    ensoTpl.innerHTML = '<svg viewBox="0 0 260 260" fill="none" role="img" aria-label="' + label.replace(/[&<>"]/g, "") + '">' + arcs + "</svg>";
    return ensoTpl.content.firstChild;
  };

  /* Médaille : un sceau rouge une fois décrochée, son emplacement en pointillé d'ici là. */
  T.Seal = function (x, glyph) {
    const on = x.tier > 0;
    const tilt = T.MEDALS.indexOf(x.m) % 3;
    return h("span.disc" + (on ? (tilt ? ".r" + tilt : "") : ".off"), T.icon(x.m.glyph, glyph || 30));
  };
  /* La prochaine médaille à portée : son nom, où on en est, un filet de progression */
  T.NextMedal = function (nx, onclick) {
    const nom = nx.m.nom + (nx.unique ? "" : ", " + T.TIERS[nx.tier].toLowerCase());
    const ou = T.n0(nx.v) + " sur " + nx.next + (nx.m.unite ? " " + nx.m.unite : "");
    const kids = [
      h("span.next-h", h("span", h("span.lab", "Prochaine médaille"), h("span.nm", nx.m.nom)), h("span.num", ou)),
      h("span.meter", h("i", { vars: { "--p": Math.round(T.clamp(nx.v / nx.next, 0, 1) * 100) + "%" } }))];
    return onclick ? h("button.next", { type: "button", "aria-label": "Prochaine médaille, " + nom + " : " + ou + ". Voir toutes les médailles", onclick }, kids) : h("div.next", kids);
  };

  /* --- Feuilles (panneaux qui montent du bas) ----------------------------------------- */
  T.sheet = function (o) {
    const prev = document.activeElement;
    if (toastEl && !o.keepToast) { toastEl.remove(); toastEl = null; }
    const bodyEl = h("div.sheet-b");
    const footEl = o.footer ? h("div.sheet-f") : null;
    const titleEl = h("h2", o.title || "");
    const api = { body: bodyEl, foot: footEl, closed: false };
    const wrap = h("div.sheet-wrap", { style: { zIndex: String(50 + UI.sheets) } });
    const sh = h("div.sheet" + (o.full ? ".full" : ""), { role: "dialog", "aria-modal": "true", "aria-label": o.title || "" },
      h("div.sheet-h", titleEl, h("button.ibtn", { type: "button", "aria-label": "Fermer", onclick: () => api.close() }, T.icon("x"))), bodyEl, footEl);
    wrap.appendChild(sh);
    wrap.addEventListener("mousedown", (e) => { if (e.target === wrap) api.close(); });
    /* Entrée dans un champ valide le panneau, comme le bouton du bas */
    sh.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.target.tagName !== "INPUT" || e.target.type === "range" || e.target.type === "file") return;
      const b = footEl && footEl.querySelector(".btn:not(.sec):not(.line)");
      if (b && !footEl.hidden) { e.preventDefault(); e.target.blur(); b.click(); }
    });
    const onKey = (e) => { if (e.key === "Escape" && wrap === document.body.lastElementChild) api.close(); };
    api.setTitle = (t) => { titleEl.textContent = t; sh.setAttribute("aria-label", t); };
    api.close = function (result) {
      if (api.closed) return;
      api.closed = true;
      document.removeEventListener("keydown", onKey);
      wrap.remove();
      UI.sheets--;
      if (prev && prev.focus && document.contains(prev)) prev.focus();
      o.onclose && o.onclose(result);
      /* un cran plus tard : un message affiché juste après la fermeture ne recouvre pas une médaille */
      setTimeout(T.afterSheets, 40);
    };
    UI.sheets++;
    document.addEventListener("keydown", onKey);
    document.body.appendChild(wrap);
    o.body && o.body(bodyEl, api);
    o.footer && o.footer(footEl, api);
    const first = sh.querySelector("[data-focus]");
    (first || sh.querySelector(".ibtn")).focus();
    return api;
  };
  T.confirm = function (o) {
    return new Promise((resolve) => {
      const prev = document.activeElement;
      const done = (v) => {
        wrap.remove();
        document.removeEventListener("keydown", onKey);
        if (prev && prev.focus) prev.focus();
        resolve(v);
      };
      const onKey = (e) => { if (e.key === "Escape") done(false); };
      const okBtn = h("button.btn", { type: "button", onclick: () => done(true) }, o.ok || "Confirmer");
      const wrap = h("div.dialog-wrap", { onmousedown: (e) => { if (e.target === wrap) done(false); } },
        h("div.dialog", { role: "alertdialog", "aria-modal": "true", "aria-label": o.title },
          h("h2", o.title), h("p", o.text || ""),
          h("div.btns", h("button.btn.sec", { type: "button", onclick: () => done(false) }, o.cancel || "Annuler"), okBtn)));
      document.addEventListener("keydown", onKey);
      document.body.appendChild(wrap);
      okBtn.focus();
    });
  };
  T.toast = function (text, action) {
    if (toastEl) toastEl.remove();
    clearTimeout(toastTimer);
    toastEl = h("div.toast", { role: "status" }, h("span", { style: { padding: "6px 8px 6px 0" } }, text),
      action ? h("button", { type: "button", onclick: () => { toastEl && toastEl.remove(); action.fn(); } }, action.label) : null);
    document.body.appendChild(toastEl);
    toastTimer = setTimeout(() => toastEl && toastEl.remove(), action ? 6000 : 3200);
  };

  /* --- Navigation ---------------------------------------------------------------------- */
  const ROUTES = ["jour", "plan", "aliments", "medailles", "profil"];
  T.go = function (route) {
    if (!ROUTES.includes(route)) route = "jour";
    UI.route = route;
    try {
      if (location.hash !== "#" + route) history.replaceState(null, "", "#" + route);
    } catch (e) { /* le cadre peut refuser, sans conséquence */ }
    const v = document.getElementById("view");
    if (v) v.scrollTop = 0;
    T.render();
  };
  window.addEventListener("hashchange", () => {
    const r = location.hash.slice(1);
    if (ROUTES.includes(r) && r !== UI.route) { UI.route = r; T.render(); }
  });

  const TABS = [["jour", "Jour"], ["plan", "Plan"], ["scan", "Scanner"], ["aliments", "Aliments"], ["medailles", "Médailles"]];
  let shell = null;
  function buildShell(app) {
    const top = h("header.top");
    const banner = h("div.banner", { hidden: true });
    const view = h("main#view", { tabindex: "-1" });
    /* l'onglet Scanner n'existe que dans Claude, seul endroit où une photo peut être lue */
    const tabs = h("nav.tabs", { "aria-label": "Navigation principale" }, TABS.filter(([id]) => id !== "scan" || T.inClaude()).map(([id, lab]) => {
      /* des mots, pas d'icônes : un point rouge marque l'onglet où l'on est */
      const b = h("button.tab", { type: "button", onclick: () => (id === "scan" ? T.openScan({}) : T.go(id)) }, h("i", { "aria-hidden": "true" }), h("span", lab));
      b._id = id;
      return b;
    }));
    T.clear(app);
    T.add(app, [top, banner, view, tabs]);
    shell = { top, banner, view, tabs };
  }

  T.render = function () {
    const app = document.getElementById("app");
    /* Tant que le serveur n'a pas confirmé les données (4 s au plus), on montre mais on ne laisse pas modifier :
       une copie gardée d'une visite précédente ne doit jamais écraser ce qu'un autre appareil a enregistré depuis. */
    app.classList.toggle("syncing", S.ready && S.mode === "cloud" && !S.settled);
    if (!S.ready) {
      shell = null;
      T.clear(app).appendChild(h("div.splash", T.Hanko(), h("div.brand", "Teriyaki"), h("div.rowx.muted", h("span.spinner"), "Chargement de tes données")));
      return;
    }
    if (!S.loaded && !S.core.profile) {
      /* Le serveur n'a pas encore répondu : on n'affiche pas l'accueil, pour ne jamais écraser un profil existant */
      shell = null;
      T.clear(app).appendChild(h("div.splash", T.Hanko(), h("div.brand", "Teriyaki"),
        T.Note("alert", S.dead ? "Tes données sont inaccessibles pour l'instant. Ferme puis rouvre l'appli un peu plus tard." : "Tes données mettent du temps à arriver. L'appli s'ouvrira dès qu'elles seront là, tu n'as rien à faire.")));
      return;
    }
    if (!S.core.profile) {
      shell = null;
      T.renderOnboarding(app);
      return;
    }
    if (!shell || !app.contains(shell.view)) buildShell(app);
    const view = T.views[UI.route] || T.views.jour;
    const act = document.activeElement;
    const fid = act && act.id && shell.view.contains(act) ? act.id : null;
    const sel = fid ? act.selectionStart : null;
    const scroll = shell.view.scrollTop;
    T.clear(shell.top);
    T.add(shell.top, view.top());
    for (const b of shell.tabs.children) b._id === UI.route ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
    /* État de la sauvegarde : on le dit seulement quand il y a un souci */
    T.clear(shell.banner);
    let msg = null;
    let again = false;
    if (S.error === "quota") msg = "L'espace de stockage est plein. Supprime d'anciens aliments ou d'anciennes journées.";
    else if (S.dead) msg = "La synchronisation s'est interrompue. Ferme puis rouvre l'appli pour la relancer.";
    else if (S.error === "retry") { msg = "Tes dernières modifications ne sont pas encore enregistrées. L'appli réessaie toute seule dès que la connexion revient."; again = true; }
    else if (S.error === "refused") msg = "Une modification n'a pas pu être enregistrée. Elle reste affichée ici, mais disparaîtra à la fermeture de l'appli.";
    else if (S.slow) msg = "Le serveur ne répond pas pour l'instant. Ce qui s'affiche date peut-être de ta dernière visite.";
    else if (S.mode === "local" && T.Store.memoryOnly()) msg = "Ce navigateur ne garde rien : tes saisies disparaîtront à la fermeture de la page.";
    shell.banner.hidden = !msg;
    if (msg) shell.banner.appendChild(T.Note("alert", msg, again ? h("button.link", { type: "button", onclick: () => T.Store.retry() }, "Réessayer maintenant") : null));
    T.clear(shell.view);
    try {
      view.render(shell.view);
    } catch (e) {
      /* un écran qui casse ne doit pas bloquer toute l'appli : on le dit, les autres onglets restent utilisables */
      console.error(e);
      T.clear(shell.view).appendChild(h("div", { style: { marginTop: "12px" } }, T.Note("alert", "Cet écran n'a pas pu s'afficher. Tes données ne sont pas touchées : essaie un autre onglet, ou ferme puis rouvre l'appli.")));
    }
    shell.view.scrollTop = scroll;
    if (fid) {
      const n = document.getElementById(fid);
      if (n) {
        n.focus();
        try { n.setSelectionRange(sel, sel); } catch (e) { /* champ sans sélection */ }
      }
    }
  };
  let raf = 0;
  T.refresh = function () {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      T.render();
      T.afterSheets();
    });
  };
  T.topbar = function (title, sub, actions) {
    return [h("div", sub ? h("div.sub", sub) : null, h("h1", title)), actions ? h("div.top-actions", actions) : null];
  };
  T.ibtn = (icon, label, fn, cls) => h("button.ibtn" + (cls || ""), { type: "button", "aria-label": label, title: label, onclick: fn }, T.icon(icon, 22));

  /* --- Médailles : on fête une nouvelle médaille quand aucun panneau n'est ouvert ------ */
  let celebrating = false;
  T.afterSheets = function () {
    /* jamais sur une copie non confirmée : fêter une médaille enregistre qu'elle a été vue */
    if (UI.sheets > 0 || celebrating || !S.ready || !S.core.profile || (S.mode === "cloud" && !S.fresh)) return;
    const list = T.newMedals();
    if (!list.length) return;
    celebrating = true;
    T.markMedalsSeen(list);
    const top = list.sort((a, b) => b.tier - a.tier)[0];
    T.sheet({
      title: list.length > 1 ? list.length + " médailles décrochées" : "Médaille décrochée",
      onclose: () => { celebrating = false; },
      body: (el) => {
        el.appendChild(h("div.celebrate",
          T.Seal(top, 56),
          h("div.h2", top.m.nom + (top.unique ? "" : ", " + T.TIERS[top.tier - 1].toLowerCase())),
          h("p.muted", top.m.desc),
          list.length > 1 ? h("p.small", "Et aussi : " + list.filter((x) => x !== top).map((x) => x.m.nom + (x.unique ? "" : " (" + T.TIERS[x.tier - 1].toLowerCase() + ")")).join(", ") + ".") : null));
      },
      footer: (el, api) => {
        el.appendChild(h("div.btns", h("button.btn.sec", { type: "button", onclick: () => { api.close(); T.go("medailles"); } }, "Mes médailles"), h("button.btn", { type: "button", "data-focus": "1", onclick: () => api.close() }, "Continuer")));
      },
    });
  };
})();
