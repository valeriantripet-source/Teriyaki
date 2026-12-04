/* Teriyaki : écran Jour (budget, portions prêtes, journal, familles, idées de collation). */
(function () {
  "use strict";
  const T = window.T;
  const h = T.h;
  const S = T.S;
  const UI = T.UI;

  const entryMeta = function (e) {
    if (e.kind === "food") return T.qty(e.grams, e.unit);
    if (e.kind === "batch") return T.n1(e.qty) + " " + T.plural(e.qty, "portion", "portions");
    if (e.kind === "snack") return e.qty === 1 ? "1 part" : T.n1(e.qty) + " parts";
    return "estimation";
  };
  const mealLabel = Object.fromEntries(T.MEALS);

  T.views.jour = {
    top() {
      const d = UI.date;
      const rel = T.relDay(d);
      const isToday = d === T.today();
      return T.topbar(rel || T.weekday(d), rel ? T.dateLong(d) : T.dayMonth(d), [
        T.ibtn("left", "Jour précédent", () => { UI.date = T.addDays(d, -1); T.render(); }),
        isToday ? null : T.ibtn("right", "Jour suivant", () => { UI.date = T.addDays(d, 1); T.render(); }),
        T.ibtn("sliders", "Réglages", () => T.go("profil")),
      ]);
    },
    render(el) {
      const date = UI.date;
      const b = T.budget(date);
      const t = T.dayTotals(date);
      const left = Math.round(b.kcal - t.tot.kcal);
      const over = left < 0;

      /* 1. Le cercle du jour : il se referme à mesure que le budget se remplit */
      const eaten = Math.round(t.tot.kcal);
      el.appendChild(h("section",
        h("div.day-hero",
          h("div.enso",
            T.Enso(b.kcal > 0 ? (t.tot.kcal / b.kcal) * 100 : 0, "Le cercle du jour : " + T.n0(eaten) + " kcal mangées sur " + T.n0(b.kcal)),
            h("div.enso-in", { "aria-hidden": "true" },
              h("div.pre", over ? "Tu dépasses de" : "Il te reste"),
              h("div.hero", T.n0(Math.abs(left))),
              h("p.hero-cap", "kcal sur " + T.n0(b.kcal)))),
          T.Hanko()),
        h("div.vh", (over ? "Tu es à " + Math.abs(left) + " kcal au-dessus" : "Il te reste " + left + " kcal") + " sur un budget de " + b.kcal + "."),
        b.prot ? h("div.meter-row", { style: { marginTop: "8px" } },
          h("span.lab", "Protéines"),
          T.Meter(t.tot.p, b.prot),
          h("span.val", T.gram(t.tot.p) + " sur " + T.n0(b.prot) + " g")) : null,
        UI.detail ? h("p.eaten", { style: { marginTop: "4px" } }, T.n0(eaten) + " kcal mangées, glucides " + T.gram(t.tot.gl) + " g, lipides " + T.gram(t.tot.l) + " g") : null,
        h("div.btns.wrap", { style: { marginTop: "12px" } },
          h("button.btn", { type: "button", style: { flex: "1 1 200px" }, onclick: () => T.openPicker({ title: "Ajouter un aliment", onpick: (food) => T.openAddFood(food, date) }) }, T.icon("plus", 18), "Ajouter un aliment"),
          h("button.btn.sec", { type: "button", style: { flex: "1 1 104px" }, onclick: () => T.openQuick(date) }, "Estimation"))));

      /* 1 bis. Les trois premiers pas, tant qu'ils ne sont pas faits */
      const st = { scan: Object.keys(S.foods).length > 0, quiz: !!S.core.meal, prep: Object.keys(S.batches).length > 0 };
      if (!S.core.startDone && !(st.scan && st.quiz && st.prep) && date === T.today()) {
        /* une étape faite devient une simple ligne cochée ; une étape à faire reste un bouton */
        const step = (done, name, meta, fn) => {
          const kids = [h("span.cb", T.icon("check", 16)), h("span.grow", h("span.name.strike", { style: { display: "block" } }, name), h("span.meta", { style: { display: "block" } }, done ? "C'est fait" : meta)), done ? null : T.icon("right", 18)];
          return done ? h("div.row.done", ...kids) : h("button.row", { type: "button", onclick: fn }, ...kids);
        };
        el.appendChild(T.Section("Pour démarrer", h("button.link", { type: "button", onclick: () => T.Store.saveCore({ startDone: true }) }, "Masquer"), h("div.bloc",
          step(st.scan, T.w("Scanner un premier aliment", "Ranger un premier aliment"), T.w("Une photo de l'étiquette, un nom, c'est rangé", "Les valeurs du paquet, un nom, c'est rangé"), () => T.openScan({})),
          step(st.quiz, "Composer ton plan de la semaine", "Sept questions, puis des recettes à ta mesure", () => (S.core.meal ? T.go("plan") : T.openMealQuiz())),
          step(st.prep, "Enregistrer une première préparation", "Tu pèses une fois, l'appli divise en portions", () => T.go("plan")))));
      }

      /* 2. Portions prêtes : le haut de la fiche ouvre le détail, le bas coche une portion */
      const ready = T.readyBatches();
      if (ready.length) {
        el.appendChild(T.Section("Portions prêtes", null, h("div.cards", ready.map((bt) =>
          h("div.ready",
            h("button.ready-b", { type: "button", "aria-label": bt.name + ", détails", onclick: () => T.openEat(bt, date) },
              h("span.name", bt.name),
              h("span.meta", T.n0(bt.per.kcal) + " kcal, reste " + T.n1(bt.left))),
            h("button.ready-go", { type: "button", "aria-label": "Manger une portion de " + bt.name, onclick: () => eat(bt, 1, date) }, "Manger"))))));
      }

      /* 3. La journée par famille */
      if (t.count) {
        el.appendChild(T.Section("Ta journée par famille", h("button.link", { type: "button", onclick: () => T.openCode() }, "Les familles"), T.FamRows(t.fam)));
      }

      /* 4. Journal */
      const day = S.days[date];
      const sec = T.Section("Mangé", t.count ? h("button.link", { type: "button", onclick: () => { UI.detail = !UI.detail; T.render(); } }, UI.detail ? "Moins de détail" : "Plus de détail") : null);
      if (!t.count) {
        sec.appendChild(h("div.empty", h("b", "Rien de noté pour ce jour."), " Coche une portion prête, ajoute un aliment pesé, ou entre une estimation quand tu manges dehors."));
      } else {
        for (const [mid, mlab] of T.MEALS) {
          const list = day.entries.filter((e) => e.meal === mid);
          if (!list.length) continue;
          const sub = list.reduce((a, e) => a + e.kcal, 0);
          sec.appendChild(h("div.group-h", mlab, h("span.muted", T.n0(sub) + " kcal")));
          sec.appendChild(h("div.bloc", list.map((e) =>
            h("button.row", { type: "button", onclick: () => T.openEntry(date, e) },
              T.TileFor(e.fam, e.kind === "batch" ? "pot" : "bowl"),
              h("span.grow", h("span.name", { style: { display: "block" } }, e.name),
                h("span.meta", { style: { display: "block" } }, entryMeta(e) + (UI.detail ? ", " + T.gram(e.p) + " g de protéines" : ""))),
              h("span.val", h("b", T.n0(e.kcal)))))));
        }
      }
      el.appendChild(sec);

      /* 5. Douceurs et collations */
      const sn = S.core.snack;
      const ssec = T.Section("Une douceur ?", sn ? h("button.link", { type: "button", onclick: () => T.openSnackQuiz() }, "Mes goûts") : null);
      if (!sn) {
        ssec.appendChild(h("div.empty", h("b", "Des idées de collation à ta mesure."), " Cinq questions sur tes envies, et l'appli te propose chaque jour ce qui rentre dans ce qu'il te reste.",
          h("div", { style: { marginTop: "12px" } }, h("button.btn.sec", { type: "button", onclick: () => T.openSnackQuiz() }, "Répondre aux 5 questions"))));
      } else if (left < 60) {
        ssec.appendChild(h("div.empty", "Ton budget du jour est atteint, il n'y a plus de place pour une collation aujourd'hui."));
      } else {
        const ideas = T.snackIdeas(sn, left, date, 3);
        if (!ideas.length) ssec.appendChild(h("div.empty", "Aucune idée ne rentre dans ce qu'il te reste avec tes réglages actuels. Tu peux augmenter les calories par collation dans tes goûts."));
        else ssec.appendChild(h("div.bloc", ideas.map((it) =>
          h("div.row",
            h("button", { type: "button", class: "rowx grow", style: { background: "none", border: "0", padding: "0", textAlign: "left", gap: "12px", minHeight: "44px" }, onclick: () => T.openSnack(it.snack, date) },
              T.TileFor(it.calc.fam, "bowl"),
              h("span.grow", h("span.name", { style: { display: "block" } }, it.snack.name),
                h("span.meta", { style: { display: "block" } }, T.n0(it.calc.tot.kcal) + " kcal, " + T.gram(it.calc.tot.p) + " g de protéines"))),
            h("button.btn.sm.sec", { type: "button", onclick: () => { const e = T.logSnack(date, it.snack); T.toast("Ajouté à ta journée", { label: "Annuler", fn: () => T.removeEntry(date, e.id) }); } }, "Ajouter")))));
      }
      el.appendChild(ssec);

      /* 6. La prochaine médaille à portée : un cap discret en bas de la journée, seulement s'il y a déjà du chemin de fait */
      if (date === T.today()) {
        const nx = T.medals().filter((x) => x.next && x.v > 0).sort((a, b) => b.pct - a.pct)[0];
        if (nx) el.appendChild(h("section.sect", T.NextMedal(nx, () => T.go("medailles"))));
      }
    },
  };

  function eat(batch, qty, date, meal) {
    const e = T.logBatch(date, batch, qty, meal);
    T.toast(T.n1(qty) + " " + T.plural(qty, "portion mangée", "portions mangées"), { label: "Annuler", fn: () => T.removeEntry(date, e.id) });
  }

  /* --- Détail d'une préparation : combien de portions, à quel repas ------------------ */
  T.openEat = function (batch, date) {
    let qty = Math.min(1, batch.left);
    let meal = date === T.today() ? T.mealNow() : "midi";
    T.sheet({
      title: batch.name,
      body: (el, api) => {
        const out = h("div.total");
        const paint = () => {
          T.clear(out);
          T.add(out, [h("div", h("div.num.big", T.n0(batch.per.kcal * qty)), h("div.tiny", "kcal")), h("div", { style: { textAlign: "right" } }, h("div.num", { style: { fontSize: "22px" } }, T.gram(batch.per.p * qty) + " g"), h("div.tiny", "de protéines"))]);
        };
        paint();
        el.appendChild(h("div.stack.lg",
          T.FamRows(batch.fam),
          out,
          T.Field("Combien de portions", T.Seg({ label: "Portions", value: qty, options: [[0.5, "½"], [1, "1"], [1.5, "1½"], [2, "2"]].filter(([v]) => v <= batch.left + 0.01), onchange: (v) => { qty = v; paint(); } })),
          T.Field("À quel repas", T.Seg({ label: "Repas", value: meal, options: T.MEALS, onchange: (v) => (meal = v) })),
          h("details", h("summary", { class: "link", style: { display: "inline-block", cursor: "pointer" } }, "Ce qu'il y a dedans"),
            h("div.bloc", { style: { marginTop: "8px" } }, (batch.ing || []).map((i) => h("div.row", { style: { minHeight: "48px" } }, T.Tile(i.fam, "sm"), h("span.grow.name", i.name), h("span.val", T.qty(i.grams))))),
            h("p.small.muted", { style: { marginTop: "8px" } }, "Préparé le " + T.dateShort(batch.madeAt.slice(0, 10)) + " pour " + batch.portions + " portions égales."),
            h("button.link", { type: "button", onclick: async () => {
              if (await T.confirm({ title: "Jeter le reste ?", text: "Les portions déjà mangées restent dans ton journal.", ok: "Jeter le reste" })) {
                T.Store.put("batches", batch.id, Object.assign({}, S.batches[batch.id], { left: 0 }));
                api.close();
              }
            } }, "Je n'en ai plus, jeter le reste"))));
      },
      footer: (el, api) => {
        el.appendChild(h("button.btn", { type: "button", onclick: () => { api.close(); eat(S.batches[batch.id] || batch, qty, date, meal); } }, "Manger"));
      },
    });
  };

  /* --- Ajouter un aliment pesé --------------------------------------------------------- */
  T.openAddFood = function (food, date, preset) {
    let grams = preset || (food.portion ? food.portion.g : null);
    let meal = date === T.today() ? T.mealNow() : "midi";
    const u = food.unit || "g";
    T.sheet({
      title: food.name,
      body: (el) => {
        const out = h("div.total");
        const paint = () => {
          const n = T.nutr(food, grams || 0);
          T.clear(out);
          T.add(out, [h("div", h("div.num.big", T.n0(n.kcal)), h("div.tiny", "kcal")), h("div", { style: { textAlign: "right" } }, h("div.num", { style: { fontSize: "22px" } }, T.gram(n.p) + " g"), h("div.tiny", "de protéines"))]);
        };
        const ni = T.NumInput({ id: "add-grams", value: grams, unit: u, label: "Quantité", oninput: (v) => { grams = v; paint(); } });
        ni.input.setAttribute("data-focus", "1");
        const quick = [food.portion ? [food.portion.g, food.portion.label] : null, [50, "50 " + u], [100, "100 " + u], [150, "150 " + u], [200, "200 " + u]].filter(Boolean);
        paint();
        el.appendChild(h("div.stack.lg",
          h("div.rowx", T.Tile(food.fam, "lg"), h("div", h("div.h3", T.FAM[food.fam].nom), h("div.small.muted", T.n0(food.kcal) + " kcal et " + T.gram(food.p) + " g de protéines pour 100 " + u))),
          T.Field("Quantité pesée", ni),
          h("div.chips", quick.map(([g, lab]) => h("button.chip", { type: "button", onclick: () => { grams = g; ni.input.value = String(g); paint(); } }, lab))),
          out,
          T.Field("À quel repas", T.Seg({ label: "Repas", value: meal, options: T.MEALS, onchange: (v) => (meal = v) }))));
      },
      footer: (el, api) => {
        el.appendChild(h("button.btn", { type: "button", onclick: () => {
          if (!grams || grams <= 0) { T.toast("Indique une quantité."); return; }
          api.close();
          const e = T.logFood(date, food, grams, meal);
          T.toast("Ajouté à ta journée", { label: "Annuler", fn: () => T.removeEntry(date, e.id) });
        } }, "Ajouter à ma journée"));
      },
    });
  };

  /* --- Estimation rapide (restaurant, invitation, inconnu) ----------------------------- */
  T.openQuick = function (date, entry) {
    const o = entry ? { name: entry.name, kcal: entry.kcal, p: entry.p, fam: Object.keys(entry.fam || {})[0] || "divers" } : { name: "", kcal: null, p: null, fam: "divers" };
    let meal = entry ? entry.meal : date === T.today() ? T.mealNow() : "midi";
    T.sheet({
      title: entry ? "Modifier l'estimation" : "Estimation rapide",
      body: (el) => {
        const name = h("input.input", { id: "q-name", type: "text", placeholder: "Pizza au restaurant", value: o.name, autocomplete: "off", oninput: () => (o.name = name.value) });
        const kc = T.NumInput({ id: "q-kcal", value: o.kcal, unit: "kcal", int: true, oninput: (v) => (o.kcal = v) });
        kc.input.setAttribute("data-focus", "1");
        el.appendChild(h("div.stack.lg",
          entry ? null : h("p.muted", "Pour un repas que tu ne peux pas peser. Une estimation honnête vaut mieux qu'un trou dans la journée."),
          h("div.grid2", T.Field("Calories", kc), T.Field("Protéines, si tu sais", T.NumInput({ id: "q-prot", value: o.p || null, unit: "g", oninput: (v) => (o.p = v) }))),
          T.Field("C'était quoi", name),
          h("div.field", h("span.lab", "Famille principale"), T.FamChips({ value: o.fam, short: true, onchange: (v) => (o.fam = v || "divers") })),
          T.Field("À quel repas", T.Seg({ label: "Repas", value: meal, options: T.MEALS, onchange: (v) => (meal = v) }))));
      },
      footer: (el, api) => {
        const save = h("button.btn", { type: "button", onclick: () => {
          if (!o.kcal || o.kcal <= 0) { T.toast("Indique les calories."); return; }
          api.close();
          if (entry) T.updateEntry(date, entry.id, { kcal: o.kcal, p: o.p || 0, name: o.name || "Estimation", fam: o.fam, meal });
          else {
            const e = T.logQuick(date, { name: o.name || "Estimation", kcal: o.kcal, p: o.p || 0, fam: o.fam }, meal);
            T.toast("Ajouté à ta journée", { label: "Annuler", fn: () => T.removeEntry(date, e.id) });
          }
        } }, entry ? "Enregistrer" : "Ajouter à ma journée");
        if (entry) el.appendChild(h("div.btns", h("button.btn.line", { type: "button", onclick: () => { api.close(); const old = T.removeEntry(date, entry.id); T.toast("Supprimé", old ? { label: "Annuler", fn: () => T.logEntry(date, old) } : null); } }, "Supprimer"), save));
        else el.appendChild(save);
      },
    });
  };

  /* --- Modifier une ligne du journal ----------------------------------------------------- */
  T.openEntry = function (date, e) {
    if (e.kind === "quick") return T.openQuick(date, e);
    let grams = e.grams;
    let qty = e.qty;
    let meal = e.meal;
    T.sheet({
      title: e.name,
      body: (el) => {
        const out = h("div.total");
        const k = () => (e.kind === "food" ? (grams || 0) / e.grams : (qty || 0) / e.qty);
        const paint = () => {
          T.clear(out);
          T.add(out, [h("div", h("div.num.big", T.n0(e.kcal * k())), h("div.tiny", "kcal")), h("div", { style: { textAlign: "right" } }, h("div.num", { style: { fontSize: "22px" } }, T.gram(e.p * k()) + " g"), h("div.tiny", "de protéines"))]);
        };
        paint();
        let control;
        if (e.kind === "food") control = T.Field("Quantité pesée", T.NumInput({ id: "e-grams", value: grams, unit: e.unit || "g", oninput: (v) => { grams = v; paint(); } }));
        else control = T.Field(e.kind === "batch" ? "Portions" : "Parts", T.Stepper({ label: "Quantité", value: qty, min: 0.5, max: 6, step: 0.5, format: T.n1, onchange: (v) => { qty = v; paint(); } }));
        el.appendChild(h("div.stack.lg", T.FamRows(e.fam), control, out,
          h("p.small.muted", "Glucides " + T.gram(e.gl) + " g, lipides " + T.gram(e.l) + " g pour la quantité enregistrée."),
          T.Field("À quel repas", T.Seg({ label: "Repas", value: meal, options: T.MEALS, onchange: (v) => (meal = v) }))));
      },
      footer: (el, api) => {
        el.appendChild(h("div.btns",
          h("button.btn.line", { type: "button", onclick: () => { api.close(); const old = T.removeEntry(date, e.id); T.toast("Supprimé", old && old.kind !== "batch" ? { label: "Annuler", fn: () => T.logEntry(date, old) } : null); } }, "Supprimer"),
          h("button.btn", { type: "button", onclick: () => {
            if (e.kind === "food" && (!grams || grams <= 0)) { T.toast("Indique une quantité."); return; }
            api.close();
            T.updateEntry(date, e.id, e.kind === "food" ? { grams, meal } : { qty, meal });
          } }, "Enregistrer")));
      },
    });
  };

  /* --- Fiche d'une idée de collation ------------------------------------------------------- */
  T.openSnack = function (snack, date) {
    const calc = T.recipeCalc(snack, 1);
    const fav = () => (S.core.favs || []).includes(snack.id);
    T.sheet({
      title: snack.name,
      body: (el) => {
        el.appendChild(h("div.stack.lg",
          T.FamRows(calc.fam),
          h("div.total", h("div", h("div.num.big", T.n0(calc.tot.kcal)), h("div.tiny", "kcal la part")), h("div", { style: { textAlign: "right" } }, h("div.num", { style: { fontSize: "22px" } }, T.gram(calc.tot.p) + " g"), h("div.tiny", "de protéines"))),
          h("div", h("div.h3", { style: { marginBottom: "6px" } }, "Pour une part"),
            h("div.bloc", calc.items.map((i) => h("div.row", { style: { minHeight: "48px" } }, T.Tile(i.food.fam, "sm"), h("span.grow.name", i.food.name), h("span.val", T.qty(i.grams, i.food.unit)))))),
          snack.steps ? h("div", h("div.h3", "Préparation"), h("ol.steps", snack.steps.map((s) => h("li", s)))) : null,
          T.Note("info", T.w("Calories calculées avec des valeurs moyennes, ou avec tes étiquettes quand tu as scanné l'aliment.", "Calories calculées avec des valeurs moyennes, ou avec tes propres valeurs quand tu as rangé l'aliment."))));
      },
      footer: (el, api) => {
        const favBtn = h("button.btn.line", { type: "button", "aria-pressed": String(fav()), onclick: () => {
          const favs = new Set(S.core.favs || []);
          favs.has(snack.id) ? favs.delete(snack.id) : favs.add(snack.id);
          T.Store.saveCore({ favs: Array.from(favs) });
          favBtn.textContent = fav() ? "Dans mes préférées" : "J'aime bien";
        } }, fav() ? "Dans mes préférées" : "J'aime bien");
        el.appendChild(h("div.btns", favBtn, h("button.btn", { type: "button", onclick: () => { api.close(); const e = T.logSnack(date, snack); T.toast("Ajouté à ta journée", { label: "Annuler", fn: () => T.removeEntry(date, e.id) }); } }, "Ajouter")));
      },
    });
  };

  /* --- Les neuf familles, rappel -------------------------------------------------------------- */
  T.FamList = () => h("div.famlist", T.FAMILIES.map((f) => h("div", T.Tile(f.id), h("div", h("b", f.nom), h("span.ex", f.ex)))));
  T.openCode = function () {
    T.sheet({ title: "Les familles d'aliments", body: (el) => { el.appendChild(h("p.muted", "Chaque aliment est rangé dans une des neuf familles. Son pictogramme l'accompagne partout dans l'appli.")); el.appendChild(T.FamList()); } });
  };
})();
