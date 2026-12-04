/* Teriyaki : outils communs (DOM, icônes, nombres, dates). */
(function () {
  "use strict";
  const T = (window.T = window.T || {});

  /* --- DOM ---------------------------------------------------------------
     h("div.carte#id", {onclick, style, attr...}, enfants...) : les chaînes deviennent du texte,
     jamais du HTML, donc un nom d'aliment ou une réponse de Claude ne peut rien injecter. */
  T.h = function (spec, props, ...kids) {
    const m = spec.match(/^([a-z0-9]+)?(.*)$/i);
    const el = document.createElement(m[1] || "div");
    const rest = m[2] || "";
    const idm = rest.match(/#([\w-]+)/);
    if (idm) el.id = idm[1];
    const cls = (rest.match(/\.[\w-]+/g) || []).map((c) => c.slice(1));
    if (cls.length) el.className = cls.join(" ");
    if (props && (props.nodeType || typeof props !== "object" || Array.isArray(props))) {
      kids.unshift(props);
      props = null;
    }
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === "class") el.className = (el.className ? el.className + " " : "") + v;
        else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
        else if (k === "vars") for (const n in v) el.style.setProperty(n, v[n]);
        else if (k === "dataset") Object.assign(el.dataset, v);
        else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
        else if (k === "value") el.value = v;
        else if (k === "checked" || k === "disabled" || k === "selected" || k === "hidden") el[k] = !!v;
        else el.setAttribute(k, v === true ? "" : String(v));
      }
    }
    T.add(el, kids);
    return el;
  };
  T.add = function (el, kids) {
    for (const kid of kids) {
      if (kid === null || kid === undefined || kid === false) continue;
      if (Array.isArray(kid)) T.add(el, kid);
      else el.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  };
  T.clear = function (el) {
    while (el.firstChild) el.removeChild(el.firstChild);
    return el;
  };

  /* --- Icônes (chaînes statiques uniquement) ------------------------------ */
  /* trait fin, comme à la plume */
  const S = 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
  const ICONS = {
    // interface
    sun: `<g ${S}><circle cx="12" cy="12" r="4"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/></g>`,
    plan: `<g ${S}><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></g>`,
    calendar: `<g ${S}><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14.5l2.5 2.5 5-5"/></g>`,
    camera: `<g ${S}><path d="M3 9a2 2 0 0 1 2-2h2.2l1.5-2.5h6.6L16.8 7H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.6"/></g>`,
    jar: `<g ${S}><path d="M8 3h8v3H8z"/><path d="M7 6h10l1.5 2.6V19a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V8.600z"/><path d="M9 13h6"/></g>`,
    medal: `<g ${S}><circle cx="12" cy="14.5" r="5.5"/><path d="M8.600 10.200L6 3h4.200l1.800 4.200M15.400 10.200L18 3h-4.200L12 7.200"/></g>`,
    sliders: `<g ${S}><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/></g>`,
    plus: `<g ${S}><path d="M12 5v14M5 12h14"/></g>`,
    minus: `<g ${S}><path d="M5 12h14"/></g>`,
    search: `<g ${S}><circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/></g>`,
    x: `<g ${S}><path d="M6 6l12 12M18 6L6 18"/></g>`,
    check: `<g ${S}><path d="M5 12.500l4.500 4.500L19 7"/></g>`,
    right: `<g ${S}><path d="M9 5l7 7-7 7"/></g>`,
    left: `<g ${S}><path d="M15 5l-7 7 7 7"/></g>`,
    down: `<g ${S}><path d="M5 9l7 7 7-7"/></g>`,
    trash: `<g ${S}><path d="M4 7h16M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10 11v5.500M14 11v5.500"/></g>`,
    pencil: `<g ${S}><path d="M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 3L8 18.500z"/><path d="M14.500 6l3 3"/></g>`,
    info: `<g ${S}><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.400v.200"/></g>`,
    copy: `<g ${S}><rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></g>`,
    clock: `<g ${S}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/></g>`,
    snow: `<g ${S}><path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9"/></g>`,
    cart: `<g ${S}><path d="M3 4h2.500l2.200 11h10.500l2-8H7"/><circle cx="9" cy="19" r="1.500"/><circle cx="17" cy="19" r="1.500"/></g>`,
    list: `<g ${S}><path d="M9 6h11M9 12h11M9 18h11M4 6h.500M4 12h.500M4 18h.500"/></g>`,
    flame: `<g ${S}><path d="M12 3c.500 3.500 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 .800-3.300 2-4.500.300 1.600 1 2.400 2 3 .300-3.200-.800-5.500 1-9z"/></g>`,
    target: `<g ${S}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></g>`,
    box: `<g ${S}><path d="M4 8l8-4.500L20 8v8.500l-8 4.500-8-4.500z"/><path d="M4 8l8 4.500L20 8M12 12.500V21"/></g>`,
    pot: `<g ${S}><path d="M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M3 10h18M9.500 6.500c0-1.500 1-1.500 1-3M14 6.500c0-1.500 1-1.500 1-3"/></g>`,
    toque: `<g ${S}><path d="M7.500 14.500a4 4 0 0 1-.600-7.900 5.200 5.200 0 0 1 10.200 0 4 4 0 0 1-.600 7.900V19a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1z"/><path d="M7.500 17h9"/></g>`,
    bowl: `<g ${S}><path d="M3.500 11.500h17a8.500 8.500 0 0 1-17 0z"/><path d="M9 4.500c0 1.500 1.200 1.500 1.200 3M13.500 4.500c0 1.500 1.200 1.500 1.200 3"/></g>`,
    rainbow: `<g ${S}><path d="M3 18a9 9 0 0 1 18 0M6.500 18a5.500 5.500 0 0 1 11 0M10 18a2 2 0 0 1 4 0"/></g>`,
    sparkle: `<g ${S}><path d="M11 3l1.900 5.600L18.500 10.500l-5.600 1.900L11 18l-1.900-5.600L3.500 10.500l5.600-1.900z"/><path d="M19 16v5M16.500 18.500h5"/></g>`,
    download: `<g ${S}><path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/></g>`,
    upload: `<g ${S}><path d="M12 16V5M7 9.500l5-5 5 5M5 20h14"/></g>`,
    refresh: `<g ${S}><path d="M4.500 10a8 8 0 0 1 14-3.500M19.500 4v4h-4M19.500 14a8 8 0 0 1-14 3.500M4.500 20v-4h4"/></g>`,
    cloud: `<g ${S}><path d="M7 18.500a4.500 4.500 0 0 1-.500-9A6 6 0 0 1 18 11a3.800 3.800 0 0 1-.500 7.500z"/></g>`,
    phone: `<g ${S}><rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/></g>`,
    alert: `<g ${S}><path d="M12 4l9.500 16h-19z"/><path d="M12 10v4.500M12 17.400v.200"/></g>`,
    scale: `<g ${S}><path d="M4 9.500h16l-1.200 9a2 2 0 0 1-2 1.700H7.200a2 2 0 0 1-2-1.700z"/><path d="M7 9.500a5 5 0 0 1 10 0M12 9.500l2.500-3M3 6h4M17 6h4"/></g>`,
    photo: `<g ${S}><rect x="3.500" y="5" width="17" height="14" rx="2.500"/><circle cx="9" cy="10" r="1.500"/><path d="M5 17l4.500-4 3.500 3 2.500-2 3.500 3"/></g>`,
    swap: `<g ${S}><path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/></g>`,
    // familles (pleines)
    prot: `<g fill="currentColor"><circle cx="14.6" cy="9.4" r="6.4"/><path d="M9.800 14.200l-4.200 4.200" stroke="currentColor" stroke-width="3.200" stroke-linecap="round"/><circle cx="4.500" cy="17.300" r="2.100"/><circle cx="6.700" cy="19.500" r="2.100"/></g>`,
    fec: `<g fill="currentColor"><path d="M12 22V10" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/><ellipse cx="12" cy="5.200" rx="2.300" ry="3.400"/><ellipse cx="8.300" cy="9.800" rx="2.100" ry="3.300" transform="rotate(-38 8.300 9.800)"/><ellipse cx="15.700" cy="9.800" rx="2.100" ry="3.300" transform="rotate(38 15.700 9.800)"/><ellipse cx="8.300" cy="15.200" rx="2.100" ry="3.300" transform="rotate(-38 8.300 15.200)"/><ellipse cx="15.700" cy="15.200" rx="2.100" ry="3.300" transform="rotate(38 15.700 15.200)"/></g>`,
    leg: `<g fill="currentColor"><circle cx="7.600" cy="9.800" r="4.100"/><circle cx="16.400" cy="9.800" r="4.100"/><circle cx="12" cy="6.600" r="4.300"/><path d="M9.400 12.500h5.200l-.900 8.200a1 1 0 0 1-1 .900h-1.400a1 1 0 0 1-1-.900z"/></g>`,
    fruit: `<g fill="currentColor"><circle cx="7.400" cy="16.600" r="4.400"/><circle cx="16.800" cy="17" r="4.200"/><path d="M7.600 12.400C8.200 8.400 11 5.400 15.400 3.600c.900 2.800 1.300 6 1.300 9.400" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/><path d="M15.200 3.700c2.300-1.200 4.600-.700 6 1.100-1.900 1.500-4.400 1.300-6-1.100z"/></g>`,
    lait: `<g fill="currentColor"><path fill-rule="evenodd" d="M2.500 19v-3.200L17.800 6.300a3.300 3.300 0 0 1 3.700 3.200V19zM8 15.200a1.600 1.600 0 1 0 3.200 0a1.600 1.600 0 1 0-3.200 0zM14.600 12.400a1.900 1.900 0 1 0 3.800 0a1.900 1.900 0 1 0-3.800 0z"/></g>`,
    gras: `<g fill="currentColor"><path fill-rule="evenodd" d="M12 2.500c2.700 0 4.300 2.200 4.800 5.100.300 1.900 1.700 3.300 2.200 5.500.900 4.500-2.500 8.400-7 8.400s-7.900-3.900-7-8.400c.500-2.200 1.900-3.600 2.200-5.500.500-2.900 2.100-5.100 4.800-5.100zM8.400 14.400a3.600 3.600 0 1 0 7.200 0a3.600 3.600 0 1 0-7.200 0z"/><circle cx="12" cy="14.400" r="2.100"/></g>`,
    douc: `<g fill="currentColor"><ellipse cx="12" cy="12" rx="5.200" ry="4.600"/><path d="M7.600 12L2.500 7.800v8.400zM16.400 12l5.100-4.200v8.400z"/></g>`,
    bois: `<g fill="currentColor"><path d="M5.800 7.500h12.400l-1.300 12.200a2 2 0 0 1-2 1.800H9.100a2 2 0 0 1-2-1.800z"/><path d="M12.600 7.200l2.200-4.400h3.400" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    divers: `<g fill="currentColor"><path d="M10 2.500h4v3.200l2.200 3.200V20a1.500 1.500 0 0 1-1.500 1.500H9.300A1.500 1.500 0 0 1 7.800 20V8.900L10 5.700z"/></g>`,
  };
  const tpl = document.createElement("template");
  T.icon = function (name, size) {
    const s = size || 24;
    tpl.innerHTML = `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ""}</svg>`;
    return tpl.content.firstChild;
  };

  /* --- Nombres ------------------------------------------------------------ */
  const nf0 = new Intl.NumberFormat("fr-CH", { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat("fr-CH", { maximumFractionDigits: 1 });
  T.n0 = (v) => nf0.format(Math.round(v || 0)).replace(/ | |’|'/g, " ");
  T.n1 = (v) => nf1.format(Math.round((v || 0) * 10) / 10);
  /* Protéines et autres macros : une décimale sous 10 g, entier au-dessus */
  T.gram = (v) => (Math.abs(v || 0) < 10 ? T.n1(v) : T.n0(v));
  /* Accepte la virgule ou le point, renvoie null si ce n'est pas un nombre */
  T.num = function (str) {
    if (typeof str === "number") return isFinite(str) ? str : null;
    const s = String(str || "").replace(/\s/g, "").replace(",", ".").replace(/[^0-9.\-]/g, "");
    if (s === "" || s === "-" || s === ".") return null;
    const v = parseFloat(s);
    return isFinite(v) ? v : null;
  };
  T.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  T.r1 = (v) => Math.round(v * 10) / 10;
  /* Arrondi de cuisine : au gramme sous 20 g, aux 5 g au-dessus */
  T.roundQty = (g) => (g < 20 ? Math.max(1, Math.round(g)) : Math.round(g / 5) * 5);
  T.qty = function (g, unit) {
    const u = unit === "ml" ? ["ml", "l"] : ["g", "kg"];
    if (g >= 1000) return T.n1(g / 1000) + " " + u[1];
    return T.n0(g) + " " + u[0];
  };

  /* --- Dates (jour local, pas UTC) ---------------------------------------- */
  const pad = (n) => String(n).padStart(2, "0");
  T.dstr = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  T.today = () => T.dstr(new Date());
  T.parseDate = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d, 12);
  };
  T.addDays = (s, n) => {
    const d = T.parseDate(s);
    d.setDate(d.getDate() + n);
    return T.dstr(d);
  };
  const dfLong = new Intl.DateTimeFormat("fr-CH", { weekday: "long", day: "numeric", month: "long" });
  const dfShort = new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "short" });
  T.dateLong = (s) => {
    const t = dfLong.format(T.parseDate(s));
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  T.dateShort = (s) => dfShort.format(T.parseDate(s));
  /* L'appli tourne-t-elle dans Claude ? La lecture d'une étiquette en photo n'existe que là.
     Hors de Claude (GitHub Pages), il n'y a pas de scanner du tout : on saisit les valeurs à la main. */
  T.inClaude = () => !!(window.claude && typeof window.claude.use === "function");
  /* Un texte ou une valeur selon le cas : avec scanner (dans Claude), sans scanner (ailleurs) */
  T.w = (avec, sans) => (T.inClaude() ? avec : sans);

  /* Pour l'en-tête d'un jour passé : le jour de la semaine en titre, la date dessous */
  const dfWeek = new Intl.DateTimeFormat("fr-CH", { weekday: "long" });
  const dfDay = new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "long" });
  const dfDayY = new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "long", year: "numeric" });
  T.weekday = (s) => {
    const t = dfWeek.format(T.parseDate(s));
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  T.dayMonth = (s) => (s.slice(0, 4) === T.today().slice(0, 4) ? dfDay : dfDayY).format(T.parseDate(s));
  T.relDay = function (s) {
    const t = T.today();
    if (s === t) return "Aujourd'hui";
    if (s === T.addDays(t, -1)) return "Hier";
    if (s === T.addDays(t, 1)) return "Demain";
    return null;
  };

  /* --- Divers ------------------------------------------------------------- */
  T.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  T.norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/œ/g, "oe");
  T.debounce = function (fn, ms) {
    let t;
    return function (...a) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, a), ms);
    };
  };
  T.plural = (n, one, many) => (Math.abs(n) < 2 ? one : many);
  T.clone = (o) => JSON.parse(JSON.stringify(o));
})();
