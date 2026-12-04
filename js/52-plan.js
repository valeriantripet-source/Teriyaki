/* Teriyaki : plan de la semaine, questionnaires, propositions, liste de courses, préparation. */
(function () {
  "use strict";
  const T = window.T;
  const h = T.h;
  const S = T.S;
  const UI = T.UI;
  const AI = T.AI;

  const recipeMeta = (r) =>
    h("div.recipe-meta",
      h("span", T.icon("clock", 16), r.t + " min"),
      h("span", T.icon("box", 16), "se garde " + r.garde + " " + T.plural(r.garde, "jour", "jours")),
      r.gel ? h("span", T.icon("snow", 16), "se congèle") : null);

  /* --- Écran Plan ------------------------------------------------------------------------- */
  T.views.plan = {
    top() {
      const p = S.core.plan;
      const choosing = S.core.meal && (!p || UI.planMode === "choose");
      return T.topbar(choosing ? "Propositions" : "Plan", choosing ? "Choisis tes recettes de la semaine" : p ? "Composé le " + T.dateShort(p.at.slice(0, 10)) : "Cuisine une fois, mange toute la semaine",
        S.core.meal ? [T.ibtn("sliders", "Modifier mes réponses", () => T.openMealQuiz())] : null);
    },
    render(el) {
      const prefs = S.core.meal;
      const plan = S.core.plan;
      if (!prefs) return renderIntro(el);
      if (!plan || UI.planMode === "choose") return renderChoose(el, prefs);
      renderPlan(el, plan);
    },
  };

  function freePrepBlock() {
    const past = T.pastBatches(5);
    return [T.Section("Ta propre recette", null,
      h("p.muted", { style: { marginBottom: "12px" } }, "Tu cuisines autre chose ? Pèse tes ingrédients une fois, indique le nombre de portions, et l'appli fait le calcul."),
      h("button.btn.sec", { type: "button", onclick: () => T.openPrep({}) }, T.icon("scale", 20), "Préparer autre chose")),
      past.length ? T.Section("Déjà préparé", null, h("div.bloc", past.map((bt) =>
        h("div.row", T.TileFor(bt.fam, "pot"),
          h("span.grow", h("span.name", { style: { display: "block" } }, bt.name),
            h("span.meta", { style: { display: "block" } }, bt.portions + " " + T.plural(bt.portions, "portion", "portions") + " de " + T.n0(bt.per.kcal) + " kcal, le " + T.dateShort(bt.madeAt.slice(0, 10)))),
          h("button.btn.sm.sec", { type: "button", "aria-label": "Refaire " + bt.name, onclick: () => T.openPrep({ from: bt }) }, "Refaire"))))) : null];
  }

  function renderIntro(el) {
    el.appendChild(h("div.stack.lg", { style: { paddingTop: "8px" } },
      h("p", { style: { fontSize: "17px" } }, "Sept questions sur tes goûts et ton temps. L'appli te propose des recettes à cuisiner en une fois, avec leurs calories par portion et la liste de courses."),
      h("div.bloc",
        h("div.row", h("span.step-n", { "aria-hidden": "true" }, "1"), h("span.grow", h("span.name", { style: { display: "block" } }, "Tu réponds au questionnaire"), h("span.meta", { style: { display: "block" } }, "Portions, temps, protéines, envies"))),
        h("div.row", h("span.step-n", { "aria-hidden": "true" }, "2"), h("span.grow", h("span.name", { style: { display: "block" } }, "Tu choisis parmi les propositions"), h("span.meta", { style: { display: "block" } }, "Ajustées à tes calories par portion"))),
        h("div.row", h("span.step-n", { "aria-hidden": "true" }, "3"), h("span.grow", h("span.name", { style: { display: "block" } }, "Tu pèses une fois en cuisinant"), h("span.meta", { style: { display: "block" } }, "Ensuite, une portion se coche en un geste")))),
      h("button.btn", { type: "button", onclick: () => T.openMealQuiz() }, "Répondre au questionnaire")));
    T.add(el, freePrepBlock());
  }

  /* Choix des recettes */
  function renderChoose(el, prefs) {
    if (!UI.planSel) {
      UI.planSel = {};
      const cur = S.core.plan;
      if (cur) for (const it of cur.items) if (!it.batchId) UI.planSel[it.recipeId] = it.portions;
    }
    const sel = UI.planSel;
    const props = T.proposals(prefs);
    const count = () => Object.values(sel).reduce((a, b) => a + b, 0);
    const head = h("div.between");
    const paintHead = () => {
      T.clear(head);
      const c = count();
      T.add(head, [h("div", h("span.num", { style: { fontSize: "26px" } }, c + " sur " + prefs.portions), h("div.small.muted", T.plural(c, "portion choisie", "portions choisies"))),
        h("button.btn.sm.sec", { type: "button", onclick: () => { UI.planSel = Object.fromEntries(T.autoPick(prefs, props).map((x) => [x.recipeId, x.portions])); T.render(); } }, "Composer pour moi")]);
    };
    paintHead();
    el.appendChild(h("div", { style: { padding: "8px 0 14px" } }, head));
    if (!props.length) {
      el.appendChild(h("div.empty", h("b", "Aucune recette ne passe tes filtres."), " Retire un des aliments à éviter, ou demande des idées sur mesure."));
    }
    const list = h("div.stack");
    const defPortions = Math.max(1, Math.round(prefs.portions / Math.max(1, prefs.recipes)));
    for (const p of props.slice(0, 12)) {
      const r = p.recipe;
      const card = h("div.prop");
      const paint = () => {
        const on = sel[r.id] > 0;
        card.classList.toggle("on", on);
        T.clear(card);
        T.add(card, [
          h("button", { type: "button", style: { background: "none", border: "0", padding: "0", textAlign: "left", width: "100%" }, onclick: () => T.openRecipe(r, { scale: p.scale }) },
            h("div.between", { style: { alignItems: "flex-start" } }, h("span.h3", r.name), T.icon("right", 18)),
            T.Band(p.calc.fam),
            h("div.kv", { style: { marginTop: "10px" } },
              h("div", h("b.num", T.n0(p.calc.tot.kcal)), h("span", "kcal la portion")),
              h("div", h("b.num", T.gram(p.calc.tot.p) + " g"), h("span", "de protéines"))),
            recipeMeta(r),
            r.src === "claude" || p.tooLong ? h("div.rowx", { style: { marginTop: "8px", flexWrap: "wrap" } }, r.src === "claude" ? h("span.badge", "Idée de Claude") : null, p.tooLong ? h("span.badge", "Plus long que ton temps") : null) : null),
          h("div", { style: { marginTop: "12px" } }, on
            ? h("div.rowx", h("div.grow", T.Stepper({ label: "Portions", value: sel[r.id], min: 1, max: 20, unit: T.plural(sel[r.id], "portion", "portions"), onchange: (v) => { sel[r.id] = v; paintHead(); } })),
                h("button.btn.sm.line", { type: "button", onclick: () => { delete sel[r.id]; paint(); paintHead(); } }, "Retirer"))
            : h("button.btn.sec", { type: "button", onclick: () => { sel[r.id] = defPortions; paint(); paintHead(); } }, "Ajouter au plan"))]);
      };
      paint();
      list.appendChild(card);
    }
    el.appendChild(list);
    el.appendChild(h("div.stack", { style: { marginTop: "20px" } },
      h("button.btn", { type: "button", onclick: () => {
        const ids = Object.keys(sel).filter((id) => sel[id] > 0);
        if (!ids.length) { T.toast("Ajoute au moins une recette."); return; }
        const old = (S.core.plan && S.core.plan.items) || [];
        const items = old.filter((it) => it.batchId && S.batches[it.batchId] && S.batches[it.batchId].left > 0)
          .concat(ids.map((id) => ({ id: T.uid(), recipeId: id, scale: (props.find((x) => x.recipe.id === id) || { scale: 1 }).scale, portions: sel[id], batchId: null })));
        UI.planMode = null;
        UI.planSel = null;
        T.Store.saveCore({ plan: { at: new Date().toISOString(), items, checked: {} }, plans: (S.core.plans || 0) + 1 });
        document.getElementById("view").scrollTop = 0;
        T.toast("Plan enregistré");
      } }, "Valider mon plan"),
      AI.sample ? h("button.btn.sec", { type: "button", onclick: () => askIdeas(prefs) }, T.icon("sparkle", 20), "Demander d'autres idées à Claude") : null,
      S.core.plan ? h("button.btn.line", { type: "button", onclick: () => { UI.planMode = null; UI.planSel = null; T.render(); } }, "Garder mon plan actuel") : null));
  }

  /* Plan validé */
  function renderPlan(el, plan) {
    const todo = plan.items.filter((it) => !it.batchId);
    const sec = h("div", { style: { paddingTop: "6px" } });
    if (!plan.items.length) sec.appendChild(h("div.empty", "Ton plan est vide."));
    else sec.appendChild(h("div.bloc", plan.items.map((it) => {
      const r = T.recipe(it.recipeId);
      if (!r) return null;
      const calc = T.recipeCalc(r, it.scale);
      const bt = it.batchId && S.batches[it.batchId];
      return h("div.row",
        h("button", { type: "button", class: "rowx grow", style: { background: "none", border: "0", padding: "0", textAlign: "left", gap: "12px", minHeight: "44px" }, onclick: () => T.openRecipe(r, { scale: it.scale, portions: it.portions, item: it }) },
          T.TileFor(bt ? bt.fam : calc.fam, "pot"),
          h("span.grow", h("span.name", { style: { display: "block" } }, r.name),
            h("span.meta", { style: { display: "block" } }, bt ? "Préparé le " + T.dateShort(bt.madeAt.slice(0, 10)) + ", " + T.n1(bt.left) + " " + T.plural(bt.left, "portion restante", "portions restantes") : it.portions + " " + T.plural(it.portions, "portion", "portions") + ", " + T.n0(calc.tot.kcal) + " kcal chacune"),
            h("span.mini", { style: { display: "block" } }, T.Band(bt ? bt.fam : calc.fam)))),
        bt ? h("span.badge", "Fait") : h("button.btn.sm", { type: "button", onclick: () => T.openPrep({ item: it }) }, "Préparer"));
    })));
    el.appendChild(sec);
    el.appendChild(h("div.stack", { style: { marginTop: "16px" } },
      todo.length ? h("button.btn", { type: "button", onclick: () => T.openShopping() }, T.icon("cart", 20), "Liste de courses") : null,
      h("button.btn.sec", { type: "button", onclick: () => { UI.planMode = "choose"; UI.planSel = null; T.render(); } }, T.icon("refresh", 20), todo.length ? "Changer de recettes" : "Composer la semaine suivante")));
    T.add(el, freePrepBlock());
  }

  /* --- Fiche recette -------------------------------------------------------------------------- */
  T.openRecipe = function (r, o) {
    const opt = o || {};
    const scale = opt.scale || 1;
    const n = opt.portions || 1;
    const calc = T.recipeCalc(r, scale);
    const items = T.recipeItems(r, scale, n);
    T.sheet({
      title: r.name,
      full: true,
      body: (el, api) => {
        el.appendChild(h("div.stack.lg",
          T.FamRows(calc.fam),
          h("div.total", h("div", h("div.num.big", T.n0(calc.tot.kcal)), h("div.tiny", "kcal la portion")), h("div", { style: { textAlign: "right" } }, h("div.num", { style: { fontSize: "22px" } }, T.gram(calc.tot.p) + " g"), h("div.tiny", "de protéines"))),
          recipeMeta(r),
          h("div", h("div.h3", { style: { marginBottom: "6px" } }, n > 1 ? "Ingrédients pour " + n + " portions" : "Ingrédients pour une portion"),
            h("div.bloc", items.map((i) => h("div.row", { style: { minHeight: "50px" } }, T.Tile(i.food.fam, "sm"),
              h("span.grow", h("span.name", { style: { display: "block" } }, i.food.name), i.food.src === "base" || i.food.src === "estime" ? null : h("span.meta", { style: { display: "block" } }, "ton étiquette")),
              h("span.val", T.qty(i.grams, i.food.unit)))))),
          h("div", h("div.h3", "Préparation"), h("ol.steps", (r.steps || []).map((s) => h("li", s)))),
          T.Note("info", "Calories estimées avec des valeurs moyennes. Le jour où tu cuisines, tu pèses ce que tu mets vraiment et le calcul devient exact."),
          r.src === "claude" ? h("button.link", { type: "button", onclick: async () => {
            if (await T.confirm({ title: "Supprimer cette idée ?", text: "La recette proposée par Claude disparaît de tes propositions.", ok: "Supprimer" })) { api.close(); T.Store.remove("recipes", r.id); }
          } }, "Supprimer cette idée") : null));
      },
      footer: opt.item && !opt.item.batchId ? (el, api) => {
        el.appendChild(h("button.btn", { type: "button", onclick: () => { api.close(); T.openPrep({ item: opt.item }); } }, "Préparer maintenant"));
      } : null,
    });
  };

  /* --- Liste de courses -------------------------------------------------------------------------- */
  T.openShopping = function () {
    T.sheet({
      title: "Liste de courses",
      full: true,
      body: (el) => {
        const plan = S.core.plan;
        const groups = T.shopping(plan);
        const checked = Object.assign({}, plan.checked || {});
        const total = groups.reduce((a, g) => a + g.lines.length, 0);
        const head = h("p.muted");
        const paintHead = () => { head.textContent = Object.keys(checked).filter((k) => checked[k]).length + " sur " + total + " dans le panier. Rangée par famille, pour suivre les rayons."; };
        const save = T.debounce(() => T.Store.saveCore({ plan: Object.assign({}, S.core.plan, { checked }) }), 500);
        paintHead();
        el.appendChild(head);
        if (!total) el.appendChild(h("div.empty", "Tout est déjà préparé, il n'y a rien à acheter."));
        for (const g of groups) {
          el.appendChild(h("div.group-h", T.Tile(g.fam.id, "sm"), g.fam.nom));
          el.appendChild(h("div.bloc", g.lines.map((ln) => {
            const row = h("button.row", { type: "button", role: "checkbox", "aria-checked": String(!!checked[ln.key]), style: { minHeight: "54px" }, onclick: () => {
              checked[ln.key] = !checked[ln.key];
              row.setAttribute("aria-checked", String(!!checked[ln.key]));
              paintHead();
              save();
            } }, h("span.cb", T.icon("check", 18)), h("span.grow.name.strike", ln.food.name), h("span.val", T.shopQty(ln)));
            return row;
          })));
        }
        if (total) el.appendChild(h("p.small.muted", { style: { marginTop: "16px" } }, "Quantités d'aliments crus, pour toutes les portions du plan qui restent à préparer. Sel, épices, ail et herbes ne sont pas comptés."));
      },
      footer: (el) => {
        el.appendChild(h("button.btn.sec", { type: "button", onclick: async () => {
          const txt = T.shopping(S.core.plan).map((g) => g.fam.nom + "\n" + g.lines.map((l) => "- " + l.food.name + " : " + T.shopQty(l).replace(/ /g, " ")).join("\n")).join("\n\n");
          try { await navigator.clipboard.writeText(txt); T.toast("Liste copiée"); } catch (e) { T.toast("La copie n'est pas possible ici."); }
        } }, T.icon("copy", 20), "Copier la liste"));
      },
    });
  };

  /* --- Préparation : on pèse une fois, l'appli divise ---------------------------------------- */
  T.openPrep = function (o) {
    const item = o.item || null;
    const from = o.from || null;
    const recipe = item ? T.recipe(item.recipeId) : null;
    let name = recipe ? recipe.name : from ? from.name : "";
    let portions = item ? item.portions : from ? from.portions : 4;
    let rows = recipe ? T.recipeItems(recipe, item.scale, item.portions).map((x) => ({ key: T.uid(), food: x.food, grams: x.grams })) : from ? T.batchRows(from) : [];
    T.sheet({
      title: recipe ? "Préparation" : "Ta préparation",
      full: true,
      body: (el, api) => {
        const listEl = h("div.bloc");
        const totalEl = h("div.total");
        const bandEl = h("div");
        const paintTotal = () => {
          const c = T.compose(rows.filter((r) => r.grams > 0));
          const n = Math.max(1, portions);
          T.clear(totalEl);
          T.add(totalEl, [h("div", h("div.num.big", T.n0(c.tot.kcal / n)), h("div.tiny", "kcal la portion")),
            h("div", { style: { textAlign: "right" } }, h("div.num", { style: { fontSize: "22px" } }, T.gram(c.tot.p / n) + " g"), h("div.tiny", "de protéines, " + T.n0(c.tot.kcal) + " kcal en tout"))]);
          T.clear(bandEl);
          bandEl.appendChild(T.Band(c.fam));
        };
        const paintRows = () => {
          T.clear(listEl);
          if (!rows.length) listEl.appendChild(h("div.row.muted", { style: { minHeight: "56px" } }, "Aucun ingrédient pour l'instant."));
          for (const r of rows) {
            const kc = h("span");
            const paintK = () => { kc.textContent = T.n0(T.nutr(r.food, r.grams || 0).kcal) + " kcal"; };
            paintK();
            const ni = T.NumInput({ id: "prep-" + r.key, value: r.grams, unit: r.food.unit || "g", label: "Poids de " + r.food.name, oninput: (v) => { r.grams = v || 0; paintK(); paintTotal(); } });
            const est = r.food.src === "base" || r.food.src === "estime";
            listEl.appendChild(h("div.ing", T.Tile(r.food.fam, "sm"),
              h("button.ing-b", { type: "button", "aria-label": r.food.name + ", options", onclick: () => rowOptions(r) },
                h("span.name", r.food.name, T.icon("down", 14)),
                h("span.meta", kc, h("span", est ? "valeur moyenne" : T.w("ton étiquette", "tes valeurs")))),
              ni));
          }
        };
        /* Options d'un ingrédient : changer d'aliment, scanner le sien, retirer */
        const rowOptions = (r) => {
          T.sheet({
            title: r.food.name,
            body: (b, a2) => {
              const swap = (f) => { r.food = f; paintRows(); paintTotal(); };
              b.appendChild(h("div.stack",
                h("p.muted", "Pour 100 " + (r.food.unit || "g") + " : " + T.n0(r.food.kcal) + " kcal et " + T.gram(r.food.p) + " g de protéines" + (r.food.src === "base" || r.food.src === "estime" ? ", valeur moyenne." : T.w(", lu sur ton étiquette.", ", valeurs saisies par toi."))),
                r.food.src === "base" ? h("button.btn", { type: "button", onclick: () => { a2.close(); T.openScan({ name: r.food.name, fam: r.food.fam, replaces: r.food.id, onsaved: swap }); } }, T.icon(T.w("camera", "pencil"), 20), T.w("Scanner mon produit", "Saisir les valeurs de mon produit")) : null,
                h("button.btn.sec", { type: "button", onclick: () => { a2.close(); T.openPicker({ title: "Remplacer " + r.food.name, onpick: swap }); } }, T.icon("swap", 20), "Prendre un autre aliment"),
                h("button.btn.line", { type: "button", onclick: () => { a2.close(); rows = rows.filter((x) => x !== r); paintRows(); paintTotal(); } }, T.icon("trash", 20), "Retirer de la préparation")));
            },
          });
        };
        const nameInput = h("input.input", { id: "prep-name", type: "text", placeholder: "Poulet, riz et brocoli", value: name, autocomplete: "off", maxlength: "60", oninput: () => (name = nameInput.value) });
        paintRows();
        paintTotal();
        el.appendChild(h("div.stack.lg",
          h("p.muted", recipe ? "Les quantités prévues sont déjà remplies. Pèse ce que tu mets vraiment et corrige seulement ce qui change." : from ? "Les quantités de la dernière fois sont déjà remplies. Corrige seulement ce qui change." : "Ajoute chaque ingrédient avec son poids cru. L'appli additionne et divise par le nombre de portions."),
          recipe ? null : T.Field("Nom de la préparation", nameInput),
          h("div", h("div.between", { style: { marginBottom: "6px" } }, h("div.h3", "Ingrédients pesés")), listEl,
            h("button.btn.sec", { type: "button", style: { marginTop: "10px" }, onclick: () => T.openPicker({ title: "Ajouter un ingrédient", onpick: (f) => { rows.push({ key: T.uid(), food: f, grams: null }); paintRows(); paintTotal(); const i = document.getElementById("prep-" + rows[rows.length - 1].key); i && i.focus(); } }) }, T.icon("plus", 20), "Ajouter un ingrédient")),
          T.Field("Nombre de portions égales", T.Stepper({ label: "Portions", value: portions, min: 1, max: 30, onchange: (v) => { portions = v; paintTotal(); } })),
          h("div.stack", bandEl, totalEl),
          recipe && recipe.steps ? h("details", h("summary", { class: "link", style: { display: "inline-block", cursor: "pointer" } }, "Voir les étapes"), h("ol.steps", recipe.steps.map((s) => h("li", s)))) : null));
        api.save = () => {
          const good = rows.filter((r) => r.grams > 0);
          const nm = (name || "").trim();
          if (!nm) { T.toast("Donne un nom à ta préparation."); const i = document.getElementById("prep-name"); i && i.focus(); return; }
          if (!good.length) { T.toast("Ajoute au moins un ingrédient avec son poids."); return; }
          const batch = T.saveBatch({ name: nm, recipeId: recipe ? recipe.id : from ? from.recipeId || null : null, portions, rows: good });
          if (item && S.core.plan) {
            T.Store.saveCore({ plan: Object.assign({}, S.core.plan, { items: S.core.plan.items.map((it) => (it.id === item.id ? Object.assign({}, it, { batchId: batch.id, portions }) : it)) }) });
          }
          api.close();
          T.toast(portions + " " + T.plural(portions, "portion prête", "portions prêtes"), { label: "Voir", fn: () => { UI.date = T.today(); T.go("jour"); } });
        };
      },
      footer: (el, api) => {
        el.appendChild(h("button.btn", { type: "button", onclick: () => api.save() }, "Enregistrer la préparation"));
      },
    });
  };

  /* --- Questionnaire repas ----------------------------------------------------------------------- */
  T.openMealQuiz = function () {
    const p = Object.assign(T.defaultMealPrefs(), T.clone(S.core.meal || {}));
    T.sheet({
      title: "Tes repas de la semaine",
      full: true,
      body: (el) => {
        const kOut = h("b.num", { style: { fontSize: "24px" } });
        const paintK = () => { kOut.textContent = T.n0(p.kcal) + " kcal"; };
        paintK();
        const q = (n, title, control, hint) => h("div.field", h("span.h3", n + ". " + title), hint ? h("span.small.muted", hint) : null, control);
        el.appendChild(h("div.stack.lg", { style: { gap: "26px" } },
          q(1, "Combien de portions veux-tu préparer ?", T.Stepper({ label: "Portions", value: p.portions, min: 2, max: 24, unit: "portions", onchange: (v) => (p.portions = v) }), "Cinq déjeuners et cinq dîners font dix portions."),
          q(2, "En combien de recettes différentes ?", T.Seg({ label: "Recettes", value: p.recipes, options: [[1, "1"], [2, "2"], [3, "3"], [4, "4"]], onchange: (v) => (p.recipes = v) }), "Moins de recettes, moins de vaisselle. Plus de recettes, moins de lassitude."),
          q(3, "Combien de temps en cuisine ?", T.Seg({ label: "Temps", value: p.time, options: T.Q.temps, onchange: (v) => (p.time = v) })),
          q(4, "Tes protéines préférées", T.Chips({ label: "Protéines", multi: true, value: p.proteins, options: T.Q.proteines, onchange: (v) => (p.proteins = v) }), "Plusieurs choix possibles. Aucun choix : tout te va."),
          q(5, "Tes envies", T.Chips({ label: "Envies", multi: true, value: p.cuisines.concat(p.styles), options: T.Q.cuisines.concat(T.Q.styles), onchange: (v) => { p.cuisines = v.filter((x) => T.Q.cuisines.some((c) => c[0] === x)); p.styles = v.filter((x) => T.Q.styles.some((c) => c[0] === x)); } })),
          q(6, "À éviter", T.Chips({ label: "À éviter", multi: true, value: p.avoid, options: T.Q.eviter, onchange: (v) => (p.avoid = v) }), "Les recettes qui en contiennent ne seront pas proposées."),
          h("div.field", h("span.h3", "7. Combien de calories par portion ?"), h("span.small.muted", "Les quantités de chaque recette sont ajustées pour s'en approcher."),
            h("div.between", kOut, h("span.small.muted", "30 % de ton budget : " + T.n0(Math.round((T.budget(T.today()).kcal * 0.3) / 25) * 25) + " kcal")),
            h("input", { id: "mq-kcal", type: "range", min: "350", max: "900", step: "25", value: String(p.kcal), "aria-label": "Calories par portion", oninput: (e) => { p.kcal = +e.target.value; paintK(); } }))));
      },
      footer: (el, api) => {
        el.appendChild(h("button.btn", { type: "button", onclick: () => {
          api.close();
          UI.planMode = "choose";
          UI.planSel = null;
          T.Store.saveCore({ meal: Object.assign({}, p, { at: new Date().toISOString() }) });
          T.go("plan");
        } }, "Voir les propositions"));
      },
    });
  };

  /* --- Questionnaire douceurs et collations ---------------------------------------------------- */
  T.openSnackQuiz = function () {
    const p = Object.assign({ gout: "both", envies: [], kcal: 200, effort: 5, protein: false }, T.clone(S.core.snack || {}));
    T.sheet({
      title: "Tes douceurs et collations",
      full: true,
      body: (el) => {
        const q = (n, title, control, hint) => h("div.field", h("span.h3", n + ". " + title), hint ? h("span.small.muted", hint) : null, control);
        const prot = h("button.row", { type: "button", role: "checkbox", "aria-checked": String(!!p.protein), style: { minHeight: "56px", border: "0" }, onclick: () => { p.protein = !p.protein; prot.setAttribute("aria-checked", String(p.protein)); } },
          h("span.cb", T.icon("check", 18)), h("span.grow.name", "Riche en protéines de préférence"));
        el.appendChild(h("div.stack.lg", { style: { gap: "26px" } },
          q(1, "Plutôt sucré ou salé ?", T.Seg({ label: "Goût", value: p.gout, options: T.Q.gout, onchange: (v) => (p.gout = v) })),
          q(2, "Ce qui te fait envie", T.Chips({ label: "Envies", multi: true, value: p.envies, options: T.Q.envies, onchange: (v) => (p.envies = v) }), "Plusieurs choix possibles."),
          q(3, "Combien de calories pour une collation ?", T.Seg({ label: "Calories", value: p.kcal, options: T.Q.kcalSnack.map((k) => [k, k + " kcal"]), onchange: (v) => (p.kcal = v) }), "Les idées proposées restent autour de ce chiffre, et toujours dans ce qu'il te reste."),
          q(4, "Tu veux y passer combien de temps ?", T.Seg({ label: "Effort", value: p.effort, options: T.Q.effort, onchange: (v) => (p.effort = v) })),
          h("div.field", h("span.h3", "5. Un petit plus"), h("div.bloc", prot))));
      },
      footer: (el, api) => {
        el.appendChild(h("button.btn", { type: "button", onclick: () => { api.close(); T.Store.saveCore({ snack: Object.assign({}, p, { at: new Date().toISOString() }) }); T.toast("Goûts enregistrés"); } }, "Enregistrer mes goûts"));
      },
    });
  };

  /* --- Idées de recettes par Claude ---------------------------------------------------------------- */
  function ideasPrompt(prefs) {
    const lab = (list, vals) => vals.map((v) => (list.find((x) => x[0] === v) || [v, v])[1]).join(", ") || "sans préférence";
    const tmax = prefs.time >= 150 ? 90 : prefs.time >= 90 ? 50 : 35;
    const names = T.RECIPES.concat(T.customRecipes("repas")).map((r) => r.name).join(" ; ");
    return [
      "Tu proposes des recettes de meal prep, cuisinées en avance en plusieurs portions qui se gardent au frigo, pour une personne en Suisse.",
      "Ses réponses au questionnaire :",
      "- protéines préférées : " + lab(T.Q.proteines, prefs.proteins || []),
      "- envies : " + lab(T.Q.cuisines.concat(T.Q.styles), (prefs.cuisines || []).concat(prefs.styles || [])),
      "- à éviter absolument : " + lab(T.Q.eviter, prefs.avoid || []),
      "- temps maximum par recette : " + tmax + " minutes",
      "- calories visées par portion : " + prefs.kcal + " kcal",
      "Elle connaît déjà ces recettes, propose autre chose : " + names,
      "Propose 3 recettes différentes entre elles. Réponds uniquement avec un tableau JSON de 3 objets, sans texte autour, de cette forme :",
      '[{"name": "Nom du plat", "prot": "poulet", "cui": ["asiatique"], "veg": false, "porc": false, "poisson": false, "lactose": false, "gluten": true, "epice": false, "leger": false, "t": 35, "garde": 4, "gel": true, "ing": [{"name": "Blanc de poulet", "fam": "prot", "g": 150, "kcal": 110, "p": 23, "gl": 0, "l": 1.5}], "steps": ["Première étape.", "Deuxième étape."]}]',
      "Règles :",
      "- « prot » parmi poulet, boeuf, porc, dinde, poisson, oeufs, vegetal. « cui » parmi asiatique, mediterraneen, mexicain, indien, classique.",
      "- les drapeaux porc, poisson, lactose, gluten disent ce que la recette CONTIENT ; veg vaut true si elle est végétarienne.",
      "- « ing » : 4 à 8 ingrédients. « g » est le poids cru en grammes pour UNE portion. kcal, p (protéines), gl (glucides), l (lipides) sont les valeurs moyennes pour 100 g de l'ingrédient. « fam » parmi prot, fec, leg, fruit, lait, gras, douc, bois, divers.",
      "- n'inclus pas le sel, le poivre, les épices, l'ail ni les herbes dans « ing ».",
      "- « steps » : 3 ou 4 étapes courtes en français, à la deuxième personne du singulier.",
      "- « t » en minutes, « garde » en jours au frigo, « gel » true si le plat se congèle bien.",
    ].join("\n");
  }
  function cleanRecipe(r) {
    if (!r || typeof r.name !== "string" || !Array.isArray(r.ing)) return null;
    const known = {};
    for (const f of T.userFoods().concat(Object.values(T.BASE_FOODS))) known[T.norm(f.name)] = known[T.norm(f.name)] || f;
    const ing = [];
    for (const i of r.ing.slice(0, 10)) {
      if (!i || typeof i.name !== "string") continue;
      const g = T.num(i.g);
      if (!g || g <= 0 || g > 800) continue;
      const hit = known[T.norm(i.name)];
      if (hit) { ing.push([hit.id, Math.round(g)]); continue; }
      const kcal = T.num(i.kcal);
      if (kcal === null || kcal < 0 || kcal > 950) continue;
      ing.push({ name: i.name.slice(0, 60), fam: T.FAM[i.fam] ? i.fam : "divers", g: Math.round(g), kcal: Math.round(kcal), p: T.clamp(T.num(i.p) || 0, 0, 100), gl: T.clamp(T.num(i.gl) || 0, 0, 100), l: T.clamp(T.num(i.l) || 0, 0, 100) });
    }
    if (ing.length < 2) return null;
    const prot = T.Q.proteines.some((x) => x[0] === r.prot) ? r.prot : "vegetal";
    return {
      id: "c" + T.uid(), kind: "repas", src: "claude", at: new Date().toISOString(), name: r.name.slice(0, 70), prot,
      cui: (Array.isArray(r.cui) ? r.cui : []).filter((c) => T.Q.cuisines.some((x) => x[0] === c)),
      veg: !!r.veg, porc: !!r.porc, poisson: !!r.poisson, lactose: !!r.lactose, gluten: !!r.gluten, epice: !!r.epice, leger: !!r.leger,
      t: T.clamp(Math.round(T.num(r.t) || 40), 5, 240), garde: T.clamp(Math.round(T.num(r.garde) || 3), 1, 7), gel: !!r.gel, ing,
      steps: (Array.isArray(r.steps) ? r.steps : []).filter((s) => typeof s === "string").slice(0, 6).map((s) => s.slice(0, 240)),
    };
  }
  function askIdeas(prefs) {
    const ctl = new AbortController();
    const sh = T.sheet({
      title: "Idées sur mesure",
      onclose: () => ctl.abort(),
      body: (el) => {
        el.appendChild(h("div.stack.lg", h("div.rowx", h("span.spinner"), h("div", h("div.h3", "Claude cherche trois recettes pour toi"), h("div.small.muted", "Cela peut prendre une minute. Si Claude te demande ton accord, réponds-lui.")))));
      },
      footer: (el, api) => { el.appendChild(h("button.btn.sec", { type: "button", onclick: () => api.close() }, "Annuler")); },
    });
    AI.sample.json(ideasPrompt(prefs), { signal: ctl.signal, cache: false }).then((res) => {
      if (sh.closed) return;
      const list = (Array.isArray(res) ? res : []).map(cleanRecipe).filter(Boolean).slice(0, 3);
      sh.close();
      if (!list.length) { T.toast("Claude n'a rien proposé d'utilisable. Réessaie."); return; }
      /* On garde au plus 12 idées : les plus anciennes hors plan partent */
      const inPlan = new Set(((S.core.plan && S.core.plan.items) || []).map((i) => i.recipeId));
      const old = T.customRecipes("repas").filter((r) => !inPlan.has(r.id)).sort((a, b) => (a.at || "").localeCompare(b.at || ""));
      for (const r of old.slice(0, Math.max(0, old.length + list.length - 12))) T.Store.remove("recipes", r.id);
      for (const r of list) T.Store.put("recipes", r.id, r);
      document.getElementById("view").scrollTop = 0;
      T.toast(list.length + " " + T.plural(list.length, "idée ajoutée", "idées ajoutées") + " aux propositions");
    }).catch((e) => {
      if (sh.closed || (e && e.code === "cancelled")) return;
      sh.close();
      T.toast(AI.errText(e, "ideas"));
    });
  }
})();
