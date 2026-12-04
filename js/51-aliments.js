/* Teriyaki : garde-manger, fiche d'un aliment, choix d'un aliment, scan d'une étiquette. */
(function () {
  "use strict";
  const T = window.T;
  const h = T.h;
  const S = T.S;
  const UI = T.UI;

  /* --- Claude dans la page : lecture d'étiquette et idées de plats ----------------------- */
  const AI = (T.AI = { sample: null, images: false });
  AI.ready = (async function () {
    try {
      if (!window.claude || typeof window.claude.use !== "function") return;
      const s = await window.claude.use("sample");
      if (!s) return;
      AI.sample = s;
      /* si les limites tardent ou ne se lisent pas, on propose quand même la photo : l'appel lui-même dira si c'est possible */
      const lim = await Promise.race([s.limits().catch(() => null), new Promise((r) => setTimeout(() => r(null), 4000))]);
      AI.images = lim ? !!lim.images : true;
    } catch (e) { /* pas de Claude ici : la saisie à la main reste possible */ }
  })();
  /* Message d'erreur selon le contexte : lecture d'étiquette ("label") ou idées de recettes ("ideas") */
  AI.errText = function (e, what) {
    const code = (e && e.code) || "";
    const lab = what !== "ideas";
    const hand = lab ? " Tu peux saisir les valeurs à la main." : "";
    if (code === "not_granted") return "Tu n'as pas autorisé l'appli à faire appel à Claude." + hand;
    if (code === "rate_limited") return (e.reason === "usage_limit" ? "Tu as atteint ta limite d'utilisation de Claude pour le moment. Réessaie plus tard." : "Trop de demandes d'un coup. Attends un instant avant de réessayer.") + hand;
    if (code === "session_expired") return "Ta session Claude a expiré. Reconnecte-toi puis réessaie.";
    if (code === "image_rejected") return "Cette photo n'a pas pu être lue. Essaie avec une autre photo, au format JPEG ou PNG.";
    if (code === "images_unavailable" || code === "sampling_disabled" || code === "not_declared" || code === "capability_disabled") return (lab ? "La lecture automatique n'est pas disponible ici." : "Claude n'est pas disponible ici.") + hand;
    if (code === "refused" || code === "empty_completion" || code === "invalid_json") return lab ? "La lecture n'a rien donné sur cette photo. Reprends-la bien à plat et de près, ou saisis les valeurs." : "Claude n'a rien proposé d'utilisable cette fois. Réessaie.";
    return lab ? "La lecture a été interrompue. Réessaie, ou saisis les valeurs à la main." : "La demande a été interrompue. Réessaie.";
  };
  /* Remet la photo droite, la réduit et la convertit en JPEG */
  async function prepImage(file) {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("image"))), "image/jpeg", 0.88));
  }
  const LABEL_PROMPT = [
    "Tu regardes la photo d'un tableau de valeurs nutritionnelles sur un emballage alimentaire, souvent en français, allemand ou italien.",
    "Relève les valeurs de la colonne « pour 100 g » ou « pour 100 ml », jamais celles par portion.",
    "Réponds uniquement avec un objet JSON, sans texte autour, de cette forme :",
    '{"lisible": true, "nom": "nom du produit si on le voit, sinon null", "base": "100g", "kcal": 212, "kj": 887, "lipides": 15, "glucides": 0, "proteines": 19, "portion_g": null, "famille": "prot"}',
    "Règles : nombres avec un point décimal et sans unité. Une valeur illisible vaut null. « <0.5 » devient 0.5. « base » vaut \"100g\" ou \"100ml\".",
    "Si la photo ne montre pas de tableau nutritionnel lisible, réponds seulement {\"lisible\": false}.",
    "« famille » est un seul de ces codes : prot (viande, poisson, œufs, tofu, légumineuses), fec (pâtes, riz, pain, céréales, pommes de terre), leg (légumes), fruit (fruits), lait (lait, yaourt, fromage), gras (huiles, beurre, noix, graines), douc (chocolat, biscuits, glaces, chips, snacks sucrés ou salés), bois (boissons), divers (sauces, épices, plats préparés et tout le reste).",
  ].join("\n");
  AI.readLabel = async function (blob, signal) {
    const r = await AI.sample.json(LABEL_PROMPT, { images: [blob], signal, cache: false });
    if (!r || typeof r !== "object" || r.lisible === false) return null;
    const n = (v) => { const x = T.num(v); return x === null || x < 0 ? null : x; };
    let kcal = n(r.kcal);
    if (kcal === null && n(r.kj) !== null) kcal = Math.round(n(r.kj) / 4.184);
    if (kcal === null && n(r.proteines) === null) return null;
    return {
      name: typeof r.nom === "string" ? r.nom.slice(0, 80) : "",
      unit: r.base === "100ml" ? "ml" : "g",
      kcal, p: n(r.proteines), gl: n(r.glucides), l: n(r.lipides),
      portion: n(r.portion_g),
      fam: T.FAM[r.famille] ? r.famille : null,
    };
  };

  /* --- Écran Garde-manger --------------------------------------------------------------- */
  const matches = (f, q, fam) => (!fam || f.fam === fam) && (!q || T.norm(f.name).includes(q));
  const foodRow = (f, onclick) =>
    h("button.row", { type: "button", onclick: () => onclick(f) },
      T.Tile(f.fam),
      h("span.grow", h("span.name", { style: { display: "block" } }, f.name), h("span.meta", { style: { display: "block" } }, f.fam === "prot" ? "Protéines, " + T.gram(f.p) + " g pour 100 " + (f.unit || "g") : T.FAM[f.fam].nom + ", " + T.gram(f.p) + " g de protéines")),
      h("span.val", h("b", T.n0(f.kcal)), h("span", "kcal")));

  function foodLists(q, fam, onclick, opts) {
    const o = opts || {};
    const out = [];
    const nq = T.norm(q || "").trim();
    const mine = T.userFoods().filter((f) => matches(f, nq, fam));
    const base = T.baseFoods().filter((f) => matches(f, nq, fam));
    if (o.recent && !nq && !fam) {
      const rec = T.recentFoods(6);
      if (rec.length) {
        out.push(h("div.group-h", "Récents"));
        out.push(h("div.bloc", rec.map((r) => foodRow(r.food, onclick))));
      }
    }
    if (mine.length) {
      out.push(h("div.group-h", "Mes aliments", h("span.badge", String(mine.length))));
      out.push(h("div.bloc", mine.map((f) => foodRow(f, onclick))));
    }
    if (base.length) {
      out.push(h("div.group-h", "Valeurs moyennes", h("span.badge", String(base.length))));
      if (!o.compact) out.push(h("p.small.muted", { style: { margin: "-2px 0 8px" } }, T.w("Des repères pour démarrer. Scanne ton produit pour remplacer la moyenne par ta vraie étiquette.", "Des repères pour démarrer. Saisis les valeurs de ton produit pour remplacer la moyenne.")));
      out.push(h("div.bloc", base.map((f) => foodRow(f, onclick))));
    }
    if (!mine.length && !base.length) {
      out.push(h("div.empty", { style: { marginTop: "16px" } }, h("b", "Aucun aliment trouvé" + (q ? " pour « " + q.trim() + " »." : ".")), T.w(" Tu peux le créer en photographiant son étiquette.", " Tu peux le créer avec les valeurs du paquet."),
        h("div", { style: { marginTop: "12px" } }, h("button.btn.sec", { type: "button", onclick: () => o.oncreate && o.oncreate(q.trim()) }, T.icon(T.w("camera", "plus"), 20), q && q.trim() ? "Créer « " + q.trim() + " »" : T.w("Scanner un aliment", "Nouvel aliment")))));
    }
    return out;
  }

  T.views.aliments = {
    top() {
      const n = Object.keys(S.foods).length;
      return T.topbar("Garde-manger", n ? n + " " + T.plural(n, "aliment rangé", "aliments rangés") : T.w("Scanne une fois, garde pour de bon", "Saisis une fois, garde pour de bon"), [
        T.ibtn(T.w("camera", "plus"), T.w("Scanner un aliment", "Nouvel aliment"), () => T.openScan({}), ".ring"),
      ]);
    },
    render(el) {
      const list = h("div");
      const paint = () => {
        T.clear(list);
        T.add(list, foodLists(UI.q, UI.famFilter, (f) => T.openFood(f), { oncreate: (name) => T.openScan({ name }) }));
      };
      const input = h("input.input", { id: "food-q", type: "text", enterkeyhint: "search", placeholder: "Chercher un aliment", value: UI.q, autocomplete: "off", "aria-label": "Chercher un aliment", oninput: () => { UI.q = input.value; repaint(); } });
      if (!Object.keys(S.foods).length && !UI.q && !UI.famFilter) {
        el.appendChild(h("div.empty", { style: { margin: "8px 0 16px" } }, h("b", "Ton garde-manger attend ton premier aliment."), T.w(" Photographie le tableau nutritionnel au dos du paquet, donne-lui un nom, et tu n'auras plus jamais à le rescanner.", " Recopie les valeurs au dos du paquet, donne-lui un nom, et tu n'auras plus jamais à les ressaisir."),
          h("div", { style: { marginTop: "12px" } }, h("button.btn", { type: "button", onclick: () => T.openScan({}) }, T.icon(T.w("camera", "plus"), 20), T.w("Scanner un aliment", "Nouvel aliment")))));
      }
      /* le dernier aliment rangé, en fiche : on le voit tant qu'on ne cherche rien */
      const last = h("div");
      const paintLast = () => {
        T.clear(last);
        const f = !UI.q && !UI.famFilter ? T.userFoods()[0] : null;
        if (f) last.appendChild(h("div", { style: { marginTop: "22px" } }, T.FoodCard(f, { head: f.src === "scan" ? "Dernier scanné" : "Dernier ajouté", name: true, onclick: () => T.openFood(f) })));
      };
      const repaint = () => { paintLast(); paint(); };
      el.appendChild(h("div.stack", h("div.searchbox", T.icon("search", 18), input), T.FamChips({ value: UI.famFilter, all: true, scroll: true, short: true, optional: true, onchange: (v) => { UI.famFilter = v; repaint(); } })));
      el.appendChild(last);
      el.appendChild(list);
      repaint();
    },
  };

  /* --- Fiche d'un aliment ----------------------------------------------------------------- */
  /* La fiche d'un aliment : un cadre à l'encre, quatre chiffres pour 100 g. Le tampon rouge dit qu'il est à toi, rangé. */
  T.FoodCard = function (f, o) {
    const opt = o || {};
    const u = f.unit || "g";
    const mine = !!S.foods[f.id];
    const fam = T.FAM[f.fam] ? f.fam : "divers";
    const kids = [
      mine ? h("span.stamp", { "aria-hidden": "true" }, T.icon("check", 18)) : null,
      h("span.lh", opt.head || "Valeurs pour 100 " + u, h("span", T.icon(fam, 14), T.FAM[fam].nom)),
      opt.name ? h("span.ln", f.name) : null,
      opt.name ? h("span.lu", "Valeurs pour 100 " + u) : null,
      h("span.lv",
        h("div", h("b", T.n0(f.kcal)), h("span", "kcal")),
        h("div", h("b", T.gram(f.p) + " g"), h("span", "protéines")),
        h("div", h("b", T.gram(f.gl) + " g"), h("span", "glucides")),
        h("div", h("b", T.gram(f.l) + " g"), h("span", "lipides")))];
    const cls = ".label" + (mine ? ".stamped" : "");
    return opt.onclick ? h("button" + cls, { type: "button", "aria-label": (opt.head ? opt.head + " : " : "") + f.name + ", " + T.n0(f.kcal) + " kcal pour 100 " + u, onclick: opt.onclick }, kids) : h("div" + cls, kids);
  };
  T.NutriLabel = (f) => T.FoodCard(f);
  T.openFood = function (food) {
    const mine = !!S.foods[food.id];
    const src = food.src === "scan" ? "Lu sur ton étiquette" : food.src === "base" ? "Valeur moyenne" : "Saisi par toi";
    T.sheet({
      title: food.name,
      body: (el, api) => {
        el.appendChild(h("div.stack.lg",
          h("p.small.muted", src + (mine && food.updatedAt ? ", le " + T.dateShort(food.updatedAt.slice(0, 10)) : "")),
          T.NutriLabel(food),
          food.portion ? h("p.small.muted", "Portion habituelle : " + food.portion.label + ", soit " + T.qty(food.portion.g, food.unit) + ".") : null,
          mine ? h("div.btns",
            h("button.btn.line", { type: "button", onclick: async () => {
              if (await T.confirm({ title: "Supprimer cet aliment ?", text: "Il disparaît du garde-manger. Ce que tu as déjà noté dans ton journal ne change pas.", ok: "Supprimer" })) {
                api.close();
                T.removeFood(food.id);
                T.toast("Supprimé du garde-manger");
              }
            } }, T.icon("trash", 20), "Supprimer"),
            h("button.btn.sec", { type: "button", onclick: () => { api.close(); T.openScan({ edit: food }); } }, T.icon("pencil", 20), "Modifier"))
            : h("button.btn.sec", { type: "button", onclick: () => { api.close(); T.openScan({ name: food.name, fam: food.fam, replaces: food.id }); } }, T.icon(T.w("camera", "pencil"), 20), T.w("Remplacer par mon étiquette", "Remplacer par mes valeurs"))));
      },
      footer: (el, a) => {
        el.appendChild(h("button.btn", { type: "button", onclick: () => { a.close(); T.openAddFood(food, UI.route === "jour" ? UI.date : T.today()); } }, "Ajouter à ma journée"));
      },
    });
  };

  /* --- Choisir un aliment (pour le journal ou une préparation) --------------------------- */
  T.openPicker = function (o) {
    let q = "";
    let fam = null;
    T.sheet({
      title: o.title || "Choisir un aliment",
      full: true,
      body: (el, api) => {
        const list = h("div");
        const pick = (f) => { api.close(); o.onpick(f); };
        const create = (name) => T.openScan({ name, onsaved: (f) => { api.close(); o.onpick(f); } });
        const paint = () => {
          T.clear(list);
          T.add(list, foodLists(q, fam, pick, { recent: true, compact: true, oncreate: create }));
        };
        const input = h("input.input", { id: "pick-q", type: "text", enterkeyhint: "search", placeholder: "Chercher un aliment", autocomplete: "off", "aria-label": "Chercher un aliment", oninput: () => { q = input.value; paint(); } });
        el.appendChild(h("div.stack",
          h("div.searchbox", T.icon("search", 18), input),
          T.FamChips({ value: fam, all: true, scroll: true, short: true, optional: true, onchange: (v) => { fam = v; paint(); } }),
          h("button.btn.sec", { type: "button", onclick: () => create(q.trim()) }, T.icon(T.w("camera", "plus"), 20), T.w("Scanner un nouvel aliment", "Créer un nouvel aliment"))));
        el.appendChild(list);
        paint();
      },
    });
  };

  /* --- Scanner une étiquette, ou saisir à la main ------------------------------------------ */
  T.openScan = function (opts) {
    const o = opts || {};
    const ed = o.edit || null;
    const f = ed ? T.clone(ed) : { name: o.name || "", fam: o.fam || null, unit: "g", kcal: null, p: null, gl: null, l: null, portion: null };
    let famTouched = !!(ed || o.fam);
    let photoUrl = null;
    let ctl = null;
    let src = ed ? ed.src : "manuel";
    T.sheet({
      title: ed ? "Modifier l'aliment" : o.replaces ? T.w("Mon étiquette", "Mes valeurs") : "Nouvel aliment",
      full: true,
      onclose: () => { ctl && ctl.abort(); photoUrl && URL.revokeObjectURL(photoUrl); },
      body: (el, api) => {
        const foot = api.foot;
        const show = (...kids) => { T.clear(el); T.add(el, kids); el.scrollTop = 0; };

        /* Étape 1 : choisir comment entrer l'aliment */
        function stepChoose(msg) {
          T.clear(foot);
          foot.hidden = true;
          const pickFile = (capture) => {
            const inp = h("input", { type: "file", accept: "image/*", capture: capture ? "environment" : null, class: "vh", onchange: () => inp.files && inp.files[0] && stepRead(inp.files[0]) });
            return inp;
          };
          const cam = pickFile(true);
          const gal = pickFile(false);
          const body = h("div.stack.lg",
            msg ? T.Note("alert", msg) : null,
            h("p.muted", o.replaces ? "Photographie le tableau nutritionnel de ton produit : ses valeurs remplaceront la moyenne partout dans l'appli." : "Photographie le tableau nutritionnel au dos du paquet. L'appli lit les valeurs, tu vérifies, tu donnes un nom."),
            h("div.spinner", { id: "scan-wait" }));
          /* la saisie à la main est là tout de suite ; les boutons photo arrivent dès que Claude a répondu */
          const hand = h("button.btn.line", { type: "button", onclick: () => stepForm() }, T.icon("pencil", 20), "Saisir à la main");
          body.appendChild(hand);
          show(body);
          AI.ready.then(() => {
            const wait = body.querySelector("#scan-wait");
            wait && wait.remove();
            if (!hand.isConnected) return; /* on a déjà quitté cette étape */
            if (AI.images) {
              for (const n of [cam, gal,
                h("button.btn", { type: "button", onclick: () => cam.click() }, T.icon("camera", 22), "Photographier l'étiquette"),
                h("button.btn.sec", { type: "button", onclick: () => gal.click() }, T.icon("photo", 22), "Choisir une photo")]) body.insertBefore(n, hand);
              body.appendChild(h("p.small.muted", "La lecture passe par Claude, sur ton compte : la première fois, il te demande ton accord. La photo sert à lire les valeurs et n'est pas gardée par l'appli."));
            } else {
              body.insertBefore(T.Note("info", "La lecture automatique des photos n'est pas disponible dans cette fenêtre. Ouvre l'appli dans Claude pour l'utiliser, ou saisis les quatre valeurs à la main."), hand);
              hand.classList.remove("line");
            }
          });
        }

        /* Étape 2 : lecture de la photo */
        async function stepRead(file) {
          let blob;
          try {
            blob = await prepImage(file);
          } catch (e) {
            return stepChoose("Cette image n'a pas pu être ouverte. Essaie avec une photo au format JPEG ou PNG.");
          }
          photoUrl && URL.revokeObjectURL(photoUrl);
          photoUrl = URL.createObjectURL(blob);
          ctl = new AbortController();
          show(h("div.stack.lg", h("img.photo", { src: photoUrl, alt: "Ta photo de l'étiquette" }),
            h("div.rowx", h("span.spinner"), h("div", h("div.h3", "Lecture de l'étiquette"), h("div.small.muted", "Quelques secondes. Si Claude te demande ton accord, réponds-lui."))),
            h("button.btn.sec", { type: "button", onclick: () => { ctl.abort(); stepChoose(); } }, "Annuler")));
          try {
            const r = await AI.readLabel(blob, ctl.signal);
            if (api.closed) return;
            if (!r) return stepForm("Je n'ai pas trouvé de tableau nutritionnel lisible sur cette photo. Reprends-la bien à plat et de près, ou saisis les valeurs.", true);
            if (!f.name && r.name) f.name = r.name;
            f.unit = r.unit;
            f.kcal = r.kcal; f.p = r.p; f.gl = r.gl; f.l = r.l;
            if (r.portion && !f.portion) f.portion = { label: "1 portion", g: r.portion };
            if (!famTouched) f.fam = r.fam || T.guessFamily(f.name) || f.fam;
            src = "scan";
            stepForm(null, false, true);
          } catch (e) {
            if (api.closed || (e && e.code === "cancelled")) return;
            stepForm(AI.errText(e), true);
          }
        }

        /* Étape 3 : vérifier, nommer, ranger */
        function stepForm(msg, retry, read) {
          foot.hidden = false;
          const warn = h("div");
          const check = () => {
            T.clear(warn);
            const calc = T.macroGap(f.kcal, f.p, f.gl, f.l);
            if (calc !== null && (f.p !== null || f.gl !== null || f.l !== null)) {
              warn.appendChild(T.Note("alert", "Les calories ne collent pas avec les autres valeurs : d'après les protéines, glucides et lipides, on attendrait environ " + T.n0(calc) + " kcal. Vérifie les chiffres sur le paquet."));
            }
          };
          const famChips = T.FamChips({ value: f.fam, onchange: (v) => { f.fam = v; famTouched = true; } });
          const name = h("input.input", { id: "sc-name", type: "text", placeholder: "Bœuf haché Migros", value: f.name, autocomplete: "off", maxlength: "80", oninput: () => {
            f.name = name.value;
            if (!famTouched) { const g = T.guessFamily(f.name); if (g) { f.fam = g; famChips.set(g); } }
          } });
          if (!f.name) name.setAttribute("data-focus", "1");
          if (!f.fam && f.name) { f.fam = T.guessFamily(f.name); famChips.set(f.fam); }
          const num = (id, key, unit, int) => T.NumInput({ id, value: f[key], unit, int, oninput: (v) => { f[key] = v; check(); } });
          const porLab = h("input.input", { id: "sc-plab", type: "text", placeholder: "1 pot", value: f.portion ? f.portion.label : "", autocomplete: "off", maxlength: "24" });
          const porG = T.NumInput({ id: "sc-pg", value: f.portion ? f.portion.g : null, unit: f.unit });
          check();
          show(h("div.stack.lg",
            msg ? T.Note("alert", msg) : null,
            /* hors de Claude, on arrive directement ici : un mot pour dire quoi recopier */
            !T.inClaude() && !ed ? h("p.muted", o.replaces ? "Recopie les valeurs de ton produit : elles remplaceront la moyenne partout dans l'appli." : "Recopie les valeurs du tableau nutritionnel au dos du paquet.") : null,
            photoUrl ? h("img.photo", { src: photoUrl, alt: "Ta photo de l'étiquette" }) : null,
            read ? T.Note("check", "Valeurs lues sur ta photo. Compare-les au paquet avant de ranger.") : null,
            T.Field("Nom de l'aliment", name),
            h("div.field", h("span.lab", "Famille"), famChips),
            h("div.field", h("span.lab", "Valeurs pour"), T.Seg({ label: "Base", value: f.unit, options: [["g", "100 g"], ["ml", "100 ml"]], onchange: (v) => { f.unit = v; } })),
            h("div.grid2",
              T.Field("Calories", num("sc-kcal", "kcal", "kcal", true)),
              T.Field("Protéines", num("sc-p", "p", "g")),
              T.Field("Glucides", num("sc-gl", "gl", "g")),
              T.Field("Lipides", num("sc-l", "l", "g"))),
            warn,
            h("details", f.portion ? { open: true } : null, h("summary", { class: "link", style: { display: "inline-block", cursor: "pointer" } }, "Ajouter une portion habituelle"),
              h("p.small.muted", { style: { margin: "4px 0 10px" } }, "Pour aller plus vite quand tu en manges toujours la même quantité : un pot, une tranche, une cuillère."),
              h("div.grid2", T.Field("Comment tu l'appelles", porLab), T.Field("Son poids", porG))),
            retry && AI.images ? h("button.btn.sec", { type: "button", onclick: () => stepChoose() }, T.icon("camera", 20), "Reprendre une photo") : null));
          T.clear(foot);
          foot.appendChild(h("button.btn", { type: "button", onclick: () => {
            const nm = (f.name || "").trim();
            if (!nm) { name.classList.add("bad"); name.focus(); T.toast("Donne un nom à l'aliment."); return; }
            if (f.kcal === null || f.kcal < 0 || f.kcal > 950) { T.toast("Indique les calories pour 100 " + f.unit + ", entre 0 et 950."); return; }
            if (!f.fam) { T.toast("Choisis une famille."); return; }
            const pg = T.num(porG.input.value);
            const saved = T.saveFood({
              id: ed ? ed.id : undefined, createdAt: ed ? ed.createdAt : undefined, name: nm, fam: f.fam, unit: f.unit,
              kcal: f.kcal, p: f.p || 0, gl: f.gl || 0, l: f.l || 0, src,
              replaces: ed ? ed.replaces || null : o.replaces || null,
              portion: pg && pg > 0 ? { label: (porLab.value || "1 portion").trim(), g: pg } : null,
            });
            api.close();
            if (ed) T.toast("Aliment enregistré");
            else if (o.onsaved) T.toast("Rangé dans le garde-manger");
            else T.toast("Rangé dans le garde-manger", { label: "En manger", fn: () => T.openAddFood(saved, T.today()) });
            o.onsaved && o.onsaved(saved);
          } }, ed ? "Enregistrer" : "Ranger dans le garde-manger"));
        }

        /* le choix « photo ou saisie » n'a de sens que dans Claude ; ailleurs, la saisie à la main est la seule voie */
        if (ed || o.manual || !T.inClaude()) stepForm();
        else stepChoose();
      },
      footer: () => {},
    });
  };
})();
