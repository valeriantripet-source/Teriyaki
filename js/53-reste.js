/* Teriyaki : médailles, réglages, premier lancement. */
(function () {
  "use strict";
  const T = window.T;
  const h = T.h;
  const S = T.S;
  const UI = T.UI;

  /* --- Médailles ------------------------------------------------------------------------- */
  const tierWord = (x) => (x.unique ? (x.tier ? "Décrochée" : "À décrocher") : x.tier ? T.TIERS[x.tier - 1] : "À décrocher");
  const disc = (x, size) => T.Seal(x, size || 30);
  /* Sous le nom : où on en est. « Bronze, 4 sur 7 » dit le palier atteint et le chemin vers le suivant. */
  const status = (x) => {
    if (x.unique) return x.tier ? "Décrochée" : "À décrocher";
    if (!x.next) return "Or";
    const ou = T.n0(x.v) + " sur " + x.next;
    return x.tier ? T.TIERS[x.tier - 1] + ", " + ou : ou;
  };

  T.views.medailles = {
    top() {
      const all = T.medals();
      const got = all.filter((x) => x.tier > 0).length;
      return T.topbar("Médailles", got + " " + T.plural(got, "décrochée", "décrochées") + " sur " + all.length);
    },
    render(el) {
      const all = T.medals();
      const st = T.stats();
      const wk = T.week();
      const letter = (d) => ["D", "L", "M", "M", "J", "V", "S"][T.parseDate(d).getDay()];
      const noted = wk.filter((d) => d.count);
      /* La série : un grand chiffre, et les sept derniers jours en points (encre : noté, rouge : aujourd'hui) */
      el.appendChild(h("div.streak",
        h("div", h("span.lab", "Série en cours"),
          h("span.streak-n", h("b", String(st.current)), h("span", T.plural(st.current, "jour d'affilée", "jours d'affilée")))),
        h("div.days", { role: "img", "aria-label": "Les 7 derniers jours : " + noted.length + " " + T.plural(noted.length, "jour noté", "jours notés") },
          wk.map((d) => h("span" + (d.count ? ".on" : "") + (d.today ? ".today" : ""), letter(d.date), h("i"))))));
      el.appendChild(h("p.small.muted", { style: { margin: "8px 0 18px" } }, "Meilleure série : " + st.streak + " " + T.plural(st.streak, "jour", "jours") + ". " + st.days + " " + T.plural(st.days, "jour noté", "jours notés") + " en tout."));
      const nx = all.filter((x) => x.next && x.v > 0).sort((a, b) => b.pct - a.pct)[0];
      if (nx) el.appendChild(T.NextMedal(nx));
      /* Les 7 derniers jours en calories : la ligne en pointillé marque le budget */
      if (noted.length) {
        const bud = T.budget(T.today()).kcal;
        const max = Math.max(bud, ...wk.map((d) => d.kcal)) * 1.12;
        const avg = noted.reduce((a, d) => a + d.kcal, 0) / noted.length;
        el.appendChild(T.Section("Tes 7 derniers jours", null,
          h("div.week",
            h("div.week-line", { "aria-hidden": "true", style: { top: 14 + (1 - bud / max) * 110 + "px" } }),
            wk.map((d) => h("button.week-d" + (d.today ? ".today" : ""), { type: "button", "aria-label": T.dateLong(d.date) + " : " + (d.count ? T.n0(d.kcal) + " kcal" : "rien de noté"), title: T.dateLong(d.date) + " : " + (d.count ? T.n0(d.kcal) + " kcal" : "rien de noté"), onclick: () => { UI.date = d.date; T.go("jour"); } },
              h("span.week-bar", h("i", { style: { height: d.count ? Math.max(3, (d.kcal / max) * 100) + "%" : "0" } })),
              h("span.week-l", letter(d.date))))),
          h("p.small.muted", { style: { marginTop: "10px" } }, "Le pointillé marque ton budget de " + T.n0(bud) + " kcal. En moyenne " + T.n0(avg) + " kcal sur " + noted.length + " " + T.plural(noted.length, "jour noté", "jours notés") + ". Touche un jour pour l'ouvrir.")));
      }
      const grid = (title, list) => (list.length ? T.Section(title, null, h("div.medals", list.map((x) =>
        h("button.medal" + (x.tier ? "" : ".locked"), { type: "button", "aria-label": x.m.nom + ", " + tierWord(x), onclick: () => openMedal(x) },
          disc(x), h("span.nm", x.m.nom), h("span.st", status(x)))))) : null);
      T.add(el, [grid("Décrochées", all.filter((x) => x.tier > 0)), grid("À décrocher", all.filter((x) => x.tier === 0))]);
      el.appendChild(h("p.small.muted", { style: { marginTop: "26px" } }, "Les médailles récompensent la régularité et l'équilibre. Aucune ne s'obtient en mangeant moins."));
    },
  };
  function openMedal(x) {
    T.sheet({
      title: x.m.nom,
      body: (el) => {
        el.appendChild(h("div.celebrate", { style: { paddingBottom: "8px" } },
          disc(x, 56),
          h("p", x.m.desc)));
        if (x.unique) {
          el.appendChild(T.Note(x.tier ? "check" : "info", x.tier ? "Médaille unique, obtenue." : "Médaille unique, à décrocher une fois."));
        } else {
          el.appendChild(h("div.bloc", x.m.paliers.map((p, i) => h("div.row", { style: { minHeight: "52px" } }, h("span.cb", { style: i < x.tier ? { background: "var(--seal)", borderColor: "var(--seal)", color: "var(--on-seal)" } : null }, T.icon("check", 16)),
            h("span.grow.name", T.TIERS[i]), h("span.val", T.n0(p) + " " + x.m.unite)))));
          if (x.next) el.appendChild(h("div.stack", { style: { marginTop: "16px" } }, T.Meter(x.v, x.next), h("p.small.muted", "Tu en es à " + T.n0(x.v) + " sur " + T.n0(x.next) + " pour " + T.TIERS[x.tier].toLowerCase() + ".")));
        }
      },
    });
  }

  /* --- Estimation du budget ---------------------------------------------------------------- */
  T.Estimator = function (onuse) {
    const o = { sex: "h", age: null, cm: null, kg: null, act: 1.375, goal: "maintien" };
    const out = h("div");
    const paint = () => {
      T.clear(out);
      if (!(o.age > 14 && o.age < 100 && o.cm > 120 && o.cm < 230 && o.kg > 35 && o.kg < 250)) {
        out.appendChild(h("p.small.muted", "Remplis ton âge, ta taille et ton poids pour voir l'estimation."));
        return;
      }
      const r = T.estimate(o);
      out.appendChild(h("div.total", h("div", h("div.num.big", T.n0(r.kcal)), h("div.tiny", "kcal par jour")), h("div", { style: { textAlign: "right" } }, h("div.num", { style: { fontSize: "22px" } }, r.prot + " g"), h("div.tiny", "de protéines"))));
      out.appendChild(h("button.btn.sec", { type: "button", style: { marginTop: "10px" }, onclick: () => onuse(r) }, "Utiliser ces valeurs"));
    };
    const num = (id, key, unit) => T.NumInput({ id, value: o[key], unit, int: key !== "kg", oninput: (v) => { o[key] = v; paint(); } });
    paint();
    return h("div.stack",
      T.Seg({ label: "Sexe", value: o.sex, options: [["h", "Homme"], ["f", "Femme"]], onchange: (v) => { o.sex = v; paint(); } }),
      h("div.grid2", T.Field("Âge", num("es-age", "age", "ans")), T.Field("Taille", num("es-cm", "cm", "cm"))),
      T.Field("Poids", num("es-kg", "kg", "kg")),
      h("div.field", h("span.lab", "Activité au quotidien"), T.Seg({ label: "Activité", value: o.act, options: [[1.2, "Assis"], [1.375, "Un peu actif"], [1.55, "Actif"], [1.725, "Très actif"]], onchange: (v) => { o.act = v; paint(); } })),
      h("div.field", h("span.lab", "Objectif"), T.Seg({ label: "Objectif", value: o.goal, options: [["seche", "Perdre"], ["maintien", "Maintenir"], ["masse", "Prendre"]], onchange: (v) => { o.goal = v; paint(); } })),
      out,
      h("p.tiny.muted", "Formule de Mifflin-St Jeor, un repère de départ à ajuster selon ton ressenti. Le résultat ne descend jamais sous ton métabolisme de base. Ton âge, ta taille et ton poids ne sont pas enregistrés."));
  };

  /* --- Réglages ---------------------------------------------------------------------------- */
  function saveProfile(patch) {
    const profile = Object.assign({}, S.core.profile, patch);
    T.Store.saveCore({ profile });
    /* Le budget du jour en cours suit le nouveau réglage */
    const d = S.days[T.today()];
    if (d) T.Store.put("days", d.date, Object.assign({}, d, { kcalBudget: profile.kcal, protTarget: profile.prot }));
  }
  T.views.profil = {
    top() {
      return T.topbar("Réglages", null, [T.ibtn("x", "Fermer les réglages", () => T.go("jour"))]);
    },
    render(el) {
      const p = S.core.profile;
      const meal = S.core.meal;
      const snack = S.core.snack;
      const commit = T.debounce((patch) => saveProfile(patch), 700);
      const kc = T.NumInput({ id: "pf-kcal", value: p.kcal, unit: "kcal", int: true, oninput: (v) => { if (v >= 1000 && v <= 6000) commit({ kcal: Math.round(v) }); } });
      const pr = T.NumInput({ id: "pf-prot", value: p.prot, unit: "g", int: true, oninput: (v) => { if (v === null || (v >= 0 && v <= 400)) commit({ prot: Math.round(v || 0) }); } });
      el.appendChild(T.Section("Ton budget du jour", null,
        h("div.grid2", T.Field("Calories", kc), T.Field("Protéines", pr, "0 pour ne pas les suivre")),
        h("button.link", { type: "button", onclick: () => T.sheet({ title: "Estimer mon budget", full: true, body: (b, api) => b.appendChild(T.Estimator((r) => { api.close(); saveProfile({ kcal: r.kcal, prot: r.prot }); T.toast("Budget mis à jour"); })) }) }, "M'aider à l'estimer")));
      const rowBtn = (icon, name, meta, fn) => h("button.row", { type: "button", onclick: fn }, h("span.tile", T.icon(icon, 20)), h("span.grow", h("span.name", { style: { display: "block" } }, name), h("span.meta", { style: { display: "block" } }, meta)), T.icon("right", 18));
      el.appendChild(T.Section("Tes goûts", null, h("div.bloc",
        rowBtn("plan", "Questionnaire repas", meal ? meal.portions + " portions, " + T.n0(meal.kcal) + " kcal chacune" : "Pas encore rempli", () => T.openMealQuiz()),
        rowBtn("list", "Questionnaire douceurs et collations", snack ? "Autour de " + snack.kcal + " kcal par collation" : "Pas encore rempli", () => T.openSnackQuiz()),
        rowBtn("info", "Les familles d'aliments", "Neuf familles, chacune avec son pictogramme", () => T.openCode()))));

      const data = T.Section("Tes données", null,
        T.Note(S.mode === "cloud" ? "cloud" : "phone", S.mode === "cloud" ? "Enregistrées dans ton espace privé, côté Claude, et synchronisées entre tes appareils. Toi seul y as accès depuis cette appli." : "Enregistrées dans ce navigateur uniquement. Elles ne suivent pas sur un autre appareil et peuvent disparaître si tu vides ses données."));
      const tools = h("div.stack", { style: { marginTop: "12px" } });
      const imp = h("input", { type: "file", accept: "application/json,.json", class: "vh", onchange: async () => {
        const file = imp.files && imp.files[0];
        if (!file) return;
        try {
          const dump = JSON.parse(await file.text());
          if (!(await T.confirm({ title: "Remplacer toutes tes données ?", text: "Le contenu de la sauvegarde prend la place de ce qui est dans l'appli aujourd'hui.", ok: "Remplacer" }))) return;
          T.Store.importAll(dump);
          T.toast("Sauvegarde importée");
        } catch (e) {
          T.toast("Ce fichier n'est pas une sauvegarde Teriyaki.");
        }
        imp.value = "";
      } });
      const exportBtn = h("button.btn.sec", { type: "button", onclick: async () => {
        const txt = JSON.stringify(T.Store.exportAll());
        try {
          const dl = window.claude && window.claude.use ? await window.claude.use("downloads") : null;
          if (dl) {
            await dl.save({ filename: "teriyaki-sauvegarde-" + T.today() + ".json", data: txt });
            T.toast("Sauvegarde enregistrée");
            return;
          }
          await navigator.clipboard.writeText(txt);
          T.toast("Sauvegarde copiée : colle-la dans un fichier texte.");
        } catch (e) {
          if (e && e.code === "declined") return;
          try { await navigator.clipboard.writeText(txt); T.toast("Sauvegarde copiée : colle-la dans un fichier texte."); } catch (e2) { T.toast("L'export n'est pas possible dans cette fenêtre."); }
        }
      } }, T.icon("download", 20), "Exporter une sauvegarde");
      T.add(tools, [exportBtn, imp, h("button.btn.sec", { type: "button", onclick: () => imp.click() }, T.icon("upload", 20), "Importer une sauvegarde"),
        h("button.btn.line", { type: "button", onclick: async () => {
          if (await T.confirm({ title: "Tout effacer ?", text: "Aliments, préparations, journal, médailles et réglages : tout repart de zéro. Impossible de revenir en arrière.", ok: "Tout effacer" })) {
            UI.date = T.today();
            UI.planMode = null;
            UI.planSel = null;
            T.Store.wipeAll();
            T.go("jour");
          }
        } }, T.icon("trash", 20), "Tout effacer")]);
      data.appendChild(tools);
      el.appendChild(data);
      el.appendChild(h("p.small.muted", { style: { marginTop: "26px" } }, "Les valeurs moyennes sont des repères : l'étiquette de ton produit fait foi. L'appli aide à compter, elle ne remplace pas l'avis d'un professionnel de santé."));
    },
  };

  /* --- Premier lancement -------------------------------------------------------------------- */
  let step = 0;
  const draft = { kcal: 2200, prot: 120 };
  T.renderOnboarding = function (app) {
    T.clear(app);
    const dots = h("div.steps-dots", { "aria-hidden": "true" }, [0, 1].map((i) => h("i" + (i <= step ? ".on" : ""))));
    if (step === 0) {
      app.appendChild(h("div.onb",
        h("div.onb-b", dots,
          h("div.rowx", { style: { marginTop: "26px", gap: "14px" } }, T.Hanko(), h("div.brand", "Teriyaki")),
          h("h1", "Compter sans y passer la soirée"),
          h("p", { style: { fontSize: "16px" } }, T.w("Tu scannes une étiquette une fois, tu pèses en cuisinant, et une portion se coche en un geste.", "Tu ranges un aliment une fois, tu pèses en cuisinant, et une portion se coche en un geste.")),
          h("h2.h2", "Neuf familles d'aliments"),
          h("p.muted", { style: { marginTop: "6px" } }, "Chaque aliment est rangé dans une famille. Son pictogramme l'accompagne partout, et te montre d'un coup d'œil de quoi ta journée est faite."),
          T.FamList()),
        h("div.onb-f", h("button.btn", { type: "button", onclick: () => { step = 1; T.render(); } }, "Continuer"))));
      return;
    }
    const kc = T.NumInput({ id: "ob-kcal", value: draft.kcal, unit: "kcal", int: true, oninput: (v) => (draft.kcal = v) });
    const pr = T.NumInput({ id: "ob-prot", value: draft.prot, unit: "g", int: true, oninput: (v) => (draft.prot = v) });
    const est = h("details", h("summary", { class: "link", style: { display: "inline-block", cursor: "pointer" } }, "Je ne connais pas mon budget"),
      h("div", { style: { marginTop: "10px" } }, T.Estimator((r) => { draft.kcal = r.kcal; draft.prot = r.prot; kc.input.value = String(r.kcal); pr.input.value = String(r.prot); est.open = false; T.toast("Valeurs reprises"); })));
    app.appendChild(h("div.onb",
      h("div.onb-b", h("div.rowx", h("button.ibtn", { type: "button", "aria-label": "Retour", onclick: () => { step = 0; T.render(); } }, T.icon("left", 22)), dots),
        h("h1", "Ton budget du jour"),
        h("p.muted", "Deux repères suffisent : les calories et les protéines. Tu pourras les changer quand tu veux dans les réglages."),
        h("div.stack.lg", { style: { marginTop: "20px" } },
          h("div.grid2", T.Field("Calories par jour", kc), T.Field("Protéines par jour", pr)),
          est)),
      h("div.onb-f", h("button.btn", { type: "button", onclick: () => {
        const k = Math.round(draft.kcal || 0);
        if (k < 1000 || k > 6000) { T.toast("Indique un budget entre 1 000 et 6 000 kcal."); return; }
        const p = T.clamp(Math.round(draft.prot || 0), 0, 400);
        step = 0;
        T.Store.saveCore({ profile: { kcal: k, prot: p, at: new Date().toISOString() } });
        T.go("jour");
      } }, "C'est parti"))));
  };
})();
