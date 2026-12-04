/* Teriyaki : l'ouverture animée, cinq secondes au lancement.
   Le cercle se trace au pinceau, le sceau se pose, le nom s'écrit, puis le logo va prendre sa place :
   son cercle devient le cercle du jour de l'écran Jour. Si cet écran n'est pas affiché (premier lancement,
   autre onglet, feuille ouverte), le logo s'efface simplement. Toucher l'écran passe l'animation.
   Ce fichier ne dépend de rien d'autre : il pilote le bloc #intro posé dans index.html. */
(function () {
  "use strict";
  var root = document.getElementById("intro");
  if (!root) return;
  var html = document.documentElement;
  var D = 5000;        /* durée totale, en millisecondes */
  var LAND = 4300;     /* instant où le logo part se ranger */
  var over = false;
  var started = false;
  var anims = [];
  var timers = [];

  /* Tout enlever et rendre la main à l'appli */
  function stop() {
    if (over) return;
    over = true;
    timers.forEach(clearTimeout);
    anims.forEach(function (a) { try { a.cancel(); } catch (e) { /* rien */ } });
    html.classList.remove("intro-on");
    if (root.parentNode) root.parentNode.removeChild(root);
    setTimeout(function () { html.classList.remove("intro-land"); }, 400);
  }
  function later(fn, ms) { timers.push(setTimeout(function () { if (!over) fn(); }, ms)); }

  try {
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!root.animate || still) { stop(); return; }

    var q = function (s) { return root.querySelector(s); };
    var enso = q("svg"), seal = q(".i-seal"), word = q(".i-word"), tag = q(".i-tag"), paper = q(".i-paper");
    var a1 = q(".a1"), a2 = q(".a2"), a3 = q(".a3");
    var px = function (n) { return Math.round(n * 100) / 100 + "px"; };

    /* Mise en place : le logo au centre, à la mesure de l'écran */
    var vw = window.innerWidth, vh = window.innerHeight;
    var S = Math.round(Math.max(150, Math.min(240, vw * 0.564, vh * 0.3)));   /* diamètre du cercle */
    var u = S / 220;
    var cx = vw / 2, cy = Math.round(vh * 0.415);
    var ss = 56 * u;                                                         /* côté du sceau */
    var sx = cx + 75.7 * u, sy = cy + 77.4 * u;                              /* centre du sceau */
    enso.style.cssText = "left:" + px(cx - S / 2) + ";top:" + px(cy - S / 2) + ";width:" + px(S) + ";height:" + px(S);
    seal.style.cssText = "left:" + px(sx - ss / 2) + ";top:" + px(sy - ss / 2) + ";width:" + px(ss) + ";height:" + px(ss) +
      ";font-size:" + px(ss * 24 / 34) + ";line-height:" + px(ss * 32 / 34) + ";border-radius:" + px(ss * 5 / 34);
    var wordTop = cy + S / 2 + 36 * u;
    word.style.cssText = "top:" + px(wordTop) + ";font-size:" + px(58 * u) + ";line-height:" + px(72 * u);
    tag.style.cssText = "top:" + px(wordTop + 76 * u) + ";font-size:" + px(Math.max(12.5, 14 * u));

    /* Une piste : une propriété d'un élément, décrite par des points [instant en ms, valeur, courbe vers le point suivant] */
    var track = function (el, prop, points) {
      var kf = points.map(function (p) {
        var k = { offset: p[0] / D };
        k[prop] = p[1];
        if (p[2]) k.easing = p[2];
        return k;
      });
      if (kf[0].offset > 0) { var first = { offset: 0 }; first[prop] = points[0][1]; kf.unshift(first); }
      if (kf[kf.length - 1].offset < 1) { var last = { offset: 1 }; last[prop] = points[points.length - 1][1]; kf.push(last); }
      anims.push(el.animate(kf, { duration: D, fill: "both", easing: "linear" }));
    };
    /* Une animation simple, lancée en cours de route */
    var go = function (el, kf, ms, easing, delay) {
      anims.push(el.animate(kf, { duration: ms, delay: delay || 0, easing: easing || "linear", fill: "both" }));
    };
    var BRUSH = "cubic-bezier(0.45, 0, 0.15, 1)";   /* le pinceau part vite et finit lentement */
    var MOVE = "cubic-bezier(0.6, 0, 0.2, 1)";      /* le logo qui va se ranger */
    var st = function (r, s) { return "rotate(" + r + "deg) scale(" + s + ")"; };

    var start = function () {
      if (started || over) return;
      started = true;
      /* 0 à 0,4 s : le cercle vide, à peine visible */
      track(q(".ring"), "opacity", [[0, 0, "ease-out"], [400, 1]]);
      /* 0,35 à 2,25 s : le trait de pinceau, et les deux poils qui le bordent */
      track(a1, "opacity", [[340, 0], [350, 1]]);
      track(a2, "opacity", [[410, 0], [420, 1]]);
      track(a3, "opacity", [[340, 0], [350, 1]]);
      track(a1, "strokeDasharray", [[350, "0 100", BRUSH], [2250, "78 100"]]);
      track(a2, "strokeDasharray", [[420, "0 100", BRUSH], [2230, "73 100"]]);
      track(a3, "strokeDasharray", [[350, "0 100", BRUSH], [2280, "80 100"]]);
      track(q(".tail"), "opacity", [[2150, 0, "ease-out"], [2400, 1], [LAND, 1], [LAND + 120, 0]]);
      /* 2,45 à 2,9 s : le sceau tombe, s'écrase un peu, se pose */
      track(seal, "opacity", [[2450, 0], [2560, 1]]);
      track(seal, "transform", [[2450, st(-9, 1.67), "cubic-bezier(0.5, 0, 1, 0.6)"], [2700, st(4, 0.941), "ease-out"], [2800, st(4, 1.026), "ease-in-out"], [2900, st(4, 1)]]);
      /* 2,95 à 3,65 s : le nom s'écrit de gauche à droite, puis la phrase */
      track(word, "opacity", [[2950, 0], [3050, 1], [4200, 1, "ease-in"], [4400, 0]]);
      track(word, "clipPath", [[2950, "inset(-10% 100% -10% 0)", "cubic-bezier(0.3, 0, 0.2, 1)"], [3650, "inset(-10% 0% -10% 0)"]]);
      track(tag, "opacity", [[3450, 0, "ease-out"], [3900, 1], [4200, 1, "ease-in"], [4380, 0]]);
      /* 4,4 à 5 s : le papier s'efface et l'appli apparaît */
      track(paper, "opacity", [[4440, 1, "ease-in-out"], [4980, 0]]);
      later(land, LAND);
      later(stop, D + 20);
    };

    /* 4,3 s : le logo va se ranger sur l'écran Jour, s'il est là */
    var land = function () {
      var hero = document.querySelector("#view .enso");
      var hanko = document.querySelector("#view .day-hero .hanko");
      var busy = document.querySelector(".sheet-wrap, .dialog-wrap, .onb");
      var r = hero ? hero.getBoundingClientRect() : null;
      var ok = !!(hero && hanko && !busy && r.width > 60 && r.top >= 0 && r.bottom <= window.innerHeight + 1);
      if (!ok) {
        /* pas d'écran Jour sous la main : le logo s'efface avec le papier */
        html.classList.remove("intro-on");
        go(enso, { opacity: [1, 0], transform: ["scale(1)", "scale(1.05)"] }, 520, "ease-in-out", 140);
        go(seal, { opacity: [1, 0] }, 520, "ease-in-out", 140);
        return;
      }
      /* le cercle : même tracé que celui de l'appli, il suffit de le déplacer et de le régler sur la journée */
      var main = hero.querySelector("svg circle[stroke-linecap]");
      var p = main ? parseFloat(main.getAttribute("stroke-dasharray")) || 0 : 0;
      var k = r.width / S;
      go(enso, { transform: ["translate(0px, 0px) scale(1)", "translate(" + px(r.left + r.width / 2 - cx) + ", " + px(r.top + r.height / 2 - cy) + ") scale(" + k + ")"] }, 700, MOVE);
      go(a1, { strokeDasharray: ["78 100", p + " 100"] }, 700, MOVE);
      go(a2, { strokeDasharray: ["73 100", (p > 8 ? p - 5 : 0) + " 100"] }, 700, MOVE);
      go(a3, { strokeDasharray: ["80 100", (p >= 1 ? Math.min(100, p + 2) : 0) + " 100"] }, 700, MOVE);
      if (p < 1) { go(a1, { opacity: [1, 0] }, 200, "ease-in", 480); go(a2, { opacity: [1, 0] }, 200, "ease-in", 480); go(a3, { opacity: [1, 0] }, 200, "ease-in", 480); }
      /* le sceau : il rejoint le coin du cercle */
      var h = hanko.getBoundingClientRect();
      go(seal, { transform: ["translate(0px, 0px) rotate(4deg) scale(1)", "translate(" + px(h.left + h.width / 2 - sx) + ", " + px(h.top + h.height / 2 - sy) + ") rotate(4deg) scale(" + hanko.offsetWidth / ss + ")"] }, 700, MOVE);
      /* dernier dixième de seconde : le vrai cercle et le vrai sceau prennent le relais, en fondu */
      later(function () {
        html.classList.add("intro-land");
        html.classList.remove("intro-on");
        go(enso, { opacity: [1, 0] }, 150, "ease-in");
        go(seal, { opacity: [1, 0] }, 150, "ease-in");
      }, 560);
    };

    html.classList.add("intro-on");
    root.addEventListener("click", stop);
    /* on attend les polices du logo, sans jamais bloquer plus d'une seconde */
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load('500 58px "Cormorant Garamond"'), document.fonts.load('600 24px "Cormorant Garamond"')]).then(start, start);
    }
    setTimeout(start, 1100);
    /* filet de sécurité : quoi qu'il arrive, l'appli est rendue au bout de 9 secondes */
    setTimeout(stop, 9000);
  } catch (e) {
    stop();
  }
})();
