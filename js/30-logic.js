/* Teriyaki : calculs (nutrition, journal, propositions, courses, médailles). Aucun accès à l'écran ici. */
(function () {
  "use strict";
  const T = window.T;
  const S = T.S;

  /* --- Aliments --------------------------------------------------------------- */
  let repCache = { ref: null, map: {} };
  function replacements() {
    if (repCache.ref !== S.foods) {
      const map = {};
      for (const f of Object.values(S.foods)) {
        if (!f.replaces) continue;
        const cur = map[f.replaces];
        if (!cur || (f.updatedAt || "") > (cur.updatedAt || "")) map[f.replaces] = f;
      }
      repCache = { ref: S.foods, map };
    }
    return repCache.map;
  }
  /* Un aliment de base scanné par l'utilisateur est remplacé partout par sa vraie étiquette. */
  T.food = (id) => S.foods[id] || replacements()[id] || T.BASE_FOODS[id] || null;
  T.userFoods = () => Object.values(S.foods).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  T.baseFoods = () => {
    const rep = replacements();
    return Object.values(T.BASE_FOODS).filter((f) => !rep[f.id]).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  };
  T.saveFood = function (food) {
    const now = new Date().toISOString();
    const given = Object.fromEntries(Object.entries(food).filter(([, v]) => v !== undefined));
    const f = Object.assign({ id: T.uid(), createdAt: now, unit: "g", src: "manuel" }, given, { updatedAt: now });
    f.kcal = Math.round(f.kcal);
    f.p = T.r1(f.p || 0);
    f.gl = T.r1(f.gl || 0);
    f.l = T.r1(f.l || 0);
    T.Store.put("foods", f.id, f);
    return f;
  };
  T.removeFood = (id) => T.Store.remove("foods", id);
  /* Contrôle de cohérence : 4 kcal par gramme de protéines et de glucides, 9 par gramme de lipides */
  T.kcalFromMacros = (p, gl, l) => 4 * (p || 0) + 4 * (gl || 0) + 9 * (l || 0);
  T.macroGap = function (kcal, p, gl, l) {
    if (kcal === null || kcal === undefined) return null;
    const calc = T.kcalFromMacros(p, gl, l);
    if (!calc && !kcal) return null;
    const gap = Math.abs(calc - kcal);
    return gap > Math.max(25, 0.18 * Math.max(kcal, calc)) ? Math.round(calc) : null;
  };

  /* --- Nutrition ---------------------------------------------------------------- */
  const zero = () => ({ kcal: 0, p: 0, gl: 0, l: 0 });
  T.nutr = function (food, grams) {
    const k = (grams || 0) / 100;
    return { kcal: food.kcal * k, p: food.p * k, gl: food.gl * k, l: food.l * k };
  };
  /* items : [{food, grams}] -> totaux, kcal par famille, grammes de fruits et légumes */
  T.compose = function (items) {
    const tot = zero();
    const fam = {};
    let veg = 0;
    for (const it of items) {
      if (!it.food) continue;
      const n = T.nutr(it.food, it.grams);
      tot.kcal += n.kcal;
      tot.p += n.p;
      tot.gl += n.gl;
      tot.l += n.l;
      fam[it.food.fam] = (fam[it.food.fam] || 0) + n.kcal;
      if (it.food.fam === "leg" || it.food.fam === "fruit") veg += it.grams || 0;
    }
    return { tot, fam, veg };
  };
  const scaleN = (o, k) => ({ kcal: o.kcal * k, p: o.p * k, gl: o.gl * k, l: o.l * k });
  const scaleMap = (m, k) => Object.fromEntries(Object.entries(m).map(([a, b]) => [a, b * k]));
  /* Familles dans l'ordre fixe, avec leur part en kcal : sert à toutes les barres */
  T.famParts = function (fam) {
    const total = Object.values(fam || {}).reduce((a, b) => a + b, 0);
    if (total <= 0) return [];
    return T.FAMILIES.filter((f) => (fam[f.id] || 0) > 0.5).map((f) => ({ id: f.id, nom: f.nom, kcal: fam[f.id], part: fam[f.id] / total }));
  };

  /* --- Recettes ----------------------------------------------------------------- */
  const RIDX = Object.fromEntries(T.RECIPES.map((r) => [r.id, Object.assign(r, { kind: "repas" })]));
  const SIDX = Object.fromEntries(T.SNACKS.map((r) => [r.id, Object.assign(r, { kind: "douceur" })]));
  T.recipe = (id) => S.recipes[id] || RIDX[id] || SIDX[id] || null;
  T.customRecipes = (kind) => Object.values(S.recipes).filter((r) => r.kind === kind);
  /* Un ingrédient est soit ["id-aliment", grammes], soit {name, fam, kcal, p, gl, l, g} pour une idée de Claude */
  function ingFood(ing) {
    if (Array.isArray(ing)) return { food: T.food(ing[0]), grams: ing[1] };
    return { food: { id: "est:" + T.norm(ing.name), name: ing.name, fam: T.FAM[ing.fam] ? ing.fam : "divers", kcal: +ing.kcal || 0, p: +ing.p || 0, gl: +ing.gl || 0, l: +ing.l || 0, unit: "g", src: "estime" }, grams: +ing.g || 0 };
  }
  /* Ingrédients d'une recette pour un nombre de portions, quantités arrondies façon cuisine */
  T.recipeItems = function (recipe, scale, portions) {
    return recipe.ing.map(ingFood).filter((x) => x.food).map((x) => ({ food: x.food, grams: T.roundQty(x.grams * (scale || 1)) * (portions || 1) }));
  };
  T.recipeCalc = function (recipe, scale) {
    const items = T.recipeItems(recipe, scale, 1);
    return Object.assign(T.compose(items), { items });
  };
  T.scaleFor = function (recipe, targetKcal) {
    const base = T.recipeCalc(recipe, 1).tot.kcal;
    if (!targetKcal || !base) return 1;
    return Math.round(T.clamp(targetKcal / base, 0.75, 1.35) * 20) / 20;
  };

  /* --- Questionnaire repas : classement des recettes ---------------------------- */
  T.defaultMealPrefs = function () {
    const kcal = (S.core.profile && S.core.profile.kcal) || 2200;
    return { portions: 10, recipes: 2, time: 90, proteins: [], cuisines: [], styles: [], avoid: [], kcal: Math.round((kcal * 0.3) / 25) * 25 };
  };
  T.proposals = function (prefs) {
    const tmax = prefs.time >= 150 ? 999 : prefs.time >= 90 ? 50 : 35;
    const av = new Set(prefs.avoid || []);
    const out = [];
    const all = T.RECIPES.concat(T.customRecipes("repas"));
    for (const r of all) {
      if (av.has("viande") && !r.veg) continue;
      if (av.has("porc") && r.porc) continue;
      if (av.has("poisson") && r.poisson) continue;
      if (av.has("lactose") && r.lactose) continue;
      if (av.has("gluten") && r.gluten) continue;
      let score = 0;
      const why = [];
      if (prefs.proteins && prefs.proteins.length) {
        if (prefs.proteins.includes(r.prot)) {
          score += 3;
          why.push("ta protéine");
        } else score -= 1;
      }
      const cm = (r.cui || []).filter((c) => (prefs.cuisines || []).includes(c)).length;
      if (prefs.cuisines && prefs.cuisines.length) {
        if (cm) {
          score += 2 * cm;
          why.push("ta cuisine");
        } else score -= 1;
      }
      if ((prefs.styles || []).includes("epice") && r.epice) {
        score += 1.5;
        why.push("épicé");
      }
      if ((prefs.styles || []).includes("leger") && r.leger) {
        score += 1.5;
        why.push("léger");
      }
      score += r.t <= tmax ? 1 : -3;
      if (r.src === "claude") score += 0.5;
      const scale = T.scaleFor(r, prefs.kcal);
      const calc = T.recipeCalc(r, scale);
      score -= Math.abs(calc.tot.kcal - prefs.kcal) / 100;
      out.push({ recipe: r, score, scale, calc, why, tooLong: r.t > tmax });
    }
    out.sort((a, b) => b.score - a.score || a.recipe.name.localeCompare(b.recipe.name, "fr"));
    return out;
  };
  /* Choix automatique : les mieux classées, en variant la protéine principale */
  T.autoPick = function (prefs, props) {
    const n = T.clamp(prefs.recipes || 2, 1, Math.min(4, props.length));
    const chosen = [];
    const seen = new Set();
    for (const p of props) {
      if (chosen.length >= n) break;
      if (seen.has(p.recipe.prot)) continue;
      seen.add(p.recipe.prot);
      chosen.push(p);
    }
    for (const p of props) {
      if (chosen.length >= n) break;
      if (!chosen.includes(p)) chosen.push(p);
    }
    const base = Math.floor(prefs.portions / chosen.length);
    let extra = prefs.portions - base * chosen.length;
    return chosen.map((p) => ({ id: T.uid(), recipeId: p.recipe.id, scale: p.scale, portions: base + (extra-- > 0 ? 1 : 0), batchId: null }));
  };

  /* --- Liste de courses ----------------------------------------------------------- */
  T.shopping = function (plan) {
    const acc = {};
    for (const it of (plan && plan.items) || []) {
      if (it.batchId) continue;
      const r = T.recipe(it.recipeId);
      if (!r) continue;
      for (const x of T.recipeItems(r, it.scale, it.portions)) {
        const k = x.food.id;
        if (!acc[k]) acc[k] = { key: k, food: x.food, grams: 0 };
        acc[k].grams += x.grams;
      }
    }
    const groups = [];
    for (const f of T.FAMILIES) {
      const lines = Object.values(acc).filter((a) => a.food.fam === f.id).sort((a, b) => a.food.name.localeCompare(b.food.name, "fr"));
      if (lines.length) groups.push({ fam: f, lines });
    }
    return groups;
  };
  const COUNTABLE = new Set(["oeuf", "banane", "pomme", "orange", "tortilla"]);
  T.shopQty = function (line) {
    const f = line.food;
    let txt = T.qty(line.grams, f.unit);
    if (COUNTABLE.has(f.id) && f.portion) {
      const n = Math.ceil(line.grams / f.portion.g - 0.05);
      txt = n + " " + (f.id === "oeuf" ? T.plural(n, "œuf", "œufs") : f.id === "tortilla" ? T.plural(n, "tortilla", "tortillas") : T.plural(n, f.name.toLowerCase(), f.name.toLowerCase() + "s"));
    }
    return txt;
  };

  /* --- Journal ---------------------------------------------------------------------- */
  T.MEALS = [["matin", "Matin"], ["midi", "Midi"], ["soir", "Soir"], ["collation", "Collations"]];
  T.mealNow = function () {
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    if (h < 10.5) return "matin";
    if (h < 14.5) return "midi";
    if (h < 18) return "collation";
    if (h < 22) return "soir";
    return "collation";
  };
  T.budget = function (date) {
    const d = S.days[date];
    const p = S.core.profile || { kcal: 2200, prot: 120 };
    return { kcal: (d && d.kcalBudget) || p.kcal, prot: d && d.protTarget !== undefined ? d.protTarget : p.prot };
  };
  T.dayTotals = function (date) {
    const d = S.days[date];
    const tot = zero();
    const fam = {};
    let veg = 0;
    for (const e of (d && d.entries) || []) {
      tot.kcal += e.kcal || 0;
      tot.p += e.p || 0;
      tot.gl += e.gl || 0;
      tot.l += e.l || 0;
      veg += e.veg || 0;
      for (const k in e.fam || {}) fam[k] = (fam[k] || 0) + e.fam[k];
    }
    return { tot, fam, veg, count: ((d && d.entries) || []).length };
  };
  function writeDay(date, entries) {
    const prev = S.days[date];
    const p = S.core.profile || { kcal: 2200, prot: 120 };
    const day = { date, kcalBudget: (prev && prev.kcalBudget) || p.kcal, protTarget: prev && prev.protTarget !== undefined ? prev.protTarget : p.prot, entries };
    if (!entries.length) T.Store.remove("days", date);
    else T.Store.put("days", date, day);
  }
  const roundEntry = (e) => {
    e.kcal = Math.round(e.kcal);
    e.p = T.r1(e.p);
    e.gl = T.r1(e.gl);
    e.l = T.r1(e.l);
    e.veg = Math.round(e.veg || 0);
    e.fam = Object.fromEntries(Object.entries(e.fam || {}).map(([k, v]) => [k, Math.round(v)]).filter(([, v]) => v > 0));
    return e;
  };
  T.logEntry = function (date, entry) {
    const e = roundEntry(Object.assign({ id: T.uid(), at: new Date().toISOString(), meal: date === T.today() ? T.mealNow() : "midi" }, entry));
    const cur = (S.days[date] && S.days[date].entries) || [];
    writeDay(date, cur.concat([e]));
    return e;
  };
  T.foodEntry = function (food, grams) {
    const c = T.compose([{ food, grams }]);
    return Object.assign({ kind: "food", ref: food.id, name: food.name, unit: food.unit || "g", grams, fam: c.fam, veg: c.veg }, c.tot);
  };
  T.logFood = (date, food, grams, meal) => T.logEntry(date, Object.assign(T.foodEntry(food, grams), meal ? { meal } : {}));
  T.batchEntry = function (batch, qty) {
    return Object.assign({ kind: "batch", ref: batch.id, name: batch.name, qty, fam: scaleMap(batch.fam || {}, qty), veg: (batch.veg || 0) * qty }, scaleN(batch.per, qty));
  };
  T.logBatch = function (date, batch, qty, meal) {
    const e = T.logEntry(date, Object.assign(T.batchEntry(batch, qty), meal ? { meal } : {}));
    T.Store.put("batches", batch.id, Object.assign({}, batch, { left: Math.max(0, T.r1(batch.left - qty)) }));
    return e;
  };
  T.logSnack = function (date, snack, meal) {
    const c = T.recipeCalc(snack, 1);
    return T.logEntry(date, Object.assign({ kind: "snack", ref: snack.id, name: snack.name, qty: 1, fam: c.fam, veg: c.veg, meal: meal || "collation" }, c.tot));
  };
  T.logQuick = function (date, q, meal) {
    const fam = q.fam || "divers";
    return T.logEntry(date, Object.assign({ kind: "quick", ref: null, name: q.name || "Estimation", kcal: q.kcal, p: q.p || 0, gl: 0, l: 0, fam: { [fam]: q.kcal }, veg: 0 }, meal ? { meal } : {}));
  };
  T.removeEntry = function (date, id) {
    const d = S.days[date];
    if (!d) return null;
    const e = d.entries.find((x) => x.id === id);
    if (!e) return null;
    if (e.kind === "batch" && S.batches[e.ref]) {
      const b = S.batches[e.ref];
      T.Store.put("batches", b.id, Object.assign({}, b, { left: Math.min(b.portions, T.r1(b.left + (e.qty || 0))) }));
    }
    writeDay(date, d.entries.filter((x) => x.id !== id));
    return e;
  };
  /* Change la quantité (grammes ou portions) ou le repas d'une ligne du journal */
  T.updateEntry = function (date, id, patch) {
    const d = S.days[date];
    if (!d) return;
    const entries = d.entries.map((e) => {
      if (e.id !== id) return e;
      let n = Object.assign({}, e);
      if (patch.meal) n.meal = patch.meal;
      if (patch.grams !== undefined && e.kind === "food" && e.grams) {
        const k = patch.grams / e.grams;
        n = Object.assign(n, scaleN(e, k), { grams: patch.grams, fam: scaleMap(e.fam || {}, k), veg: (e.veg || 0) * k });
      }
      if (patch.qty !== undefined && (e.kind === "batch" || e.kind === "snack") && e.qty) {
        const k = patch.qty / e.qty;
        if (e.kind === "batch" && S.batches[e.ref]) {
          const b = S.batches[e.ref];
          T.Store.put("batches", b.id, Object.assign({}, b, { left: T.clamp(T.r1(b.left - (patch.qty - e.qty)), 0, b.portions) }));
        }
        n = Object.assign(n, scaleN(e, k), { qty: patch.qty, fam: scaleMap(e.fam || {}, k), veg: (e.veg || 0) * k });
      }
      if (patch.kcal !== undefined && e.kind === "quick") {
        n.kcal = patch.kcal;
        n.p = patch.p || 0;
        n.name = patch.name || e.name;
        const fam = patch.fam || Object.keys(e.fam || { divers: 1 })[0] || "divers";
        n.fam = { [fam]: patch.kcal };
      }
      return roundEntry(n);
    });
    writeDay(date, entries);
  };
  /* Aliments utilisés récemment, pour les proposer en premier */
  T.recentFoods = function (max) {
    const seen = new Set();
    const out = [];
    const dates = Object.keys(S.days).sort().reverse().slice(0, 30);
    for (const dt of dates) {
      const entries = S.days[dt].entries.slice().reverse();
      for (const e of entries) {
        if (e.kind !== "food" || seen.has(e.ref)) continue;
        const f = T.food(e.ref);
        if (!f) continue;
        seen.add(e.ref);
        out.push({ food: f, grams: e.grams });
        if (out.length >= (max || 8)) return out;
      }
    }
    return out;
  };

  /* --- Préparations -------------------------------------------------------------- */
  T.readyBatches = () => Object.values(S.batches).filter((b) => b.left > 0.01).sort((a, b) => (b.madeAt || "").localeCompare(a.madeAt || ""));
  /* rows : [{food, grams}], portions égales : on pèse une fois, l'appli divise */
  T.saveBatch = function (o) {
    const c = T.compose(o.rows);
    const n = Math.max(1, o.portions);
    const batch = {
      id: T.uid(), name: o.name, recipeId: o.recipeId || null, madeAt: new Date().toISOString(), portions: n, left: n,
      per: { kcal: Math.round(c.tot.kcal / n), p: T.r1(c.tot.p / n), gl: T.r1(c.tot.gl / n), l: T.r1(c.tot.l / n) },
      fam: Object.fromEntries(Object.entries(c.fam).map(([k, v]) => [k, Math.round(v / n)])),
      veg: Math.round(c.veg / n),
      /* On garde les valeurs pour 100 g de chaque ingrédient : la préparation se refait même si l'aliment a été supprimé */
      ing: o.rows.map((r) => ({ foodId: r.food.id, name: r.food.name, fam: r.food.fam, unit: r.food.unit || "g", grams: r.grams, kcal: Math.round(T.nutr(r.food, r.grams).kcal), k100: r.food.kcal, p100: r.food.p, gl100: r.food.gl, l100: r.food.l })),
    };
    T.Store.put("batches", batch.id, batch);
    return batch;
  };
  /* Lignes d'une ancienne préparation, pour la refaire */
  T.batchRows = function (batch) {
    const rows = [];
    for (const i of batch.ing || []) {
      let food = String(i.foodId || "").startsWith("est:") ? null : T.food(i.foodId);
      if (!food && i.k100 !== undefined) food = { id: "est:" + T.norm(i.name), name: i.name, fam: T.FAM[i.fam] ? i.fam : "divers", kcal: i.k100, p: i.p100 || 0, gl: i.gl100 || 0, l: i.l100 || 0, unit: i.unit || "g", src: "estime" };
      if (food) rows.push({ key: T.uid(), food, grams: i.grams });
    }
    return rows;
  };
  /* Dernières préparations distinctes, la plus récente d'abord */
  T.pastBatches = function (max) {
    const seen = new Set();
    const out = [];
    for (const b of Object.values(S.batches).sort((x, y) => (y.madeAt || "").localeCompare(x.madeAt || ""))) {
      const k = T.norm(b.name);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(b);
      if (out.length >= (max || 5)) break;
    }
    return out;
  };
  /* Les 7 derniers jours, pour le petit graphique */
  T.week = function () {
    const today = T.today();
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = T.addDays(today, -i);
      const t = T.dayTotals(d);
      out.push({ date: d, kcal: Math.round(t.tot.kcal), p: t.tot.p, budget: T.budget(d).kcal, count: t.count, today: i === 0 });
    }
    return out;
  };

  /* --- Douceurs et collations ------------------------------------------------------ */
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return ((h >>> 0) % 1000) / 1000;
  }
  T.snackIdeas = function (prefs, remaining, date, max) {
    const all = T.SNACKS.concat(T.customRecipes("douceur"));
    const cap = Math.min(remaining, (prefs.kcal || 200) * 1.15);
    const out = [];
    for (const s of all) {
      if (prefs.gout === "sucre" && s.gout !== "sucre" && !s.deux) continue;
      if (prefs.gout === "sale" && s.gout !== "sale" && !s.deux) continue;
      if ((s.effort || 0) > (prefs.effort === undefined ? 20 : prefs.effort)) continue;
      const calc = T.recipeCalc(s, 1);
      if (calc.tot.kcal > cap) continue;
      let score = 0;
      score += 2 * (s.envies || []).filter((e) => (prefs.envies || []).includes(e)).length;
      if (prefs.protein) score += calc.tot.p >= 15 ? 2.5 : calc.tot.p >= 10 ? 1 : 0;
      score -= Math.abs(calc.tot.kcal - (prefs.kcal || 200)) / 150;
      if ((S.core.favs || []).includes(s.id)) score += 1;
      score += hash((date || "") + s.id) * 1.2;
      out.push({ snack: s, calc, score });
    }
    out.sort((a, b) => b.score - a.score);
    return out.slice(0, max || 3);
  };

  /* --- Budget : estimation de départ (Mifflin-St Jeor) ------------------------------ */
  T.estimate = function (o) {
    const bmr = 10 * o.kg + 6.25 * o.cm - 5 * o.age + (o.sex === "f" ? -161 : 5);
    const tdee = bmr * (o.act || 1.375);
    const adj = o.goal === "seche" ? 0.85 : o.goal === "masse" ? 1.1 : 1;
    /* jamais sous le métabolisme de base */
    const kcal = Math.max(bmr, tdee * adj);
    const gkg = o.goal === "seche" ? 2 : o.goal === "masse" ? 1.8 : 1.6;
    return { kcal: Math.round(kcal / 50) * 50, prot: Math.round((o.kg * gkg) / 5) * 5, bmr: Math.round(bmr) };
  };

  /* --- Médailles -------------------------------------------------------------------- */
  T.stats = function () {
    const today = T.today();
    const dates = Object.keys(S.days).filter((d) => S.days[d].entries && S.days[d].entries.length).sort();
    let best = 0;
    let run = 0;
    let prev = null;
    let cur = 0;
    for (const d of dates) {
      run = prev && T.addDays(prev, 1) === d ? run + 1 : 1;
      best = Math.max(best, run);
      prev = d;
    }
    if (prev && (prev === today || prev === T.addDays(today, -1))) cur = run;
    let portions = 0, target = 0, protein = 0, five = 0, rainbow = 0;
    for (const d of dates) {
      const t = T.dayTotals(d);
      const b = T.budget(d);
      for (const e of S.days[d].entries) if (e.kind === "batch") portions += e.qty || 0;
      if (d < today && b.kcal && Math.abs(t.tot.kcal - b.kcal) <= 0.1 * b.kcal) target++;
      if (b.prot && t.tot.p >= b.prot) protein++;
      if (t.veg >= 600) five++;
      if (["prot", "fec", "leg", "fruit", "lait"].every((k) => (t.fam[k] || 0) > 0)) rainbow++;
    }
    return {
      foods: Object.keys(S.foods).length, plans: S.core.plans || 0, batches: Object.keys(S.batches).length,
      quiz: (S.core.meal ? 1 : 0) + (S.core.snack ? 1 : 0), days: dates.length, streak: best, current: cur,
      portions: Math.floor(portions + 0.001), target, protein, five, rainbow,
    };
  };
  T.medals = function () {
    const st = T.stats();
    return T.MEDALS.map((m) => {
      const v = st[m.stat] || 0;
      const tier = m.paliers.filter((p) => v >= p).length;
      const next = m.paliers[tier] || null;
      const prevT = tier ? m.paliers[tier - 1] : 0;
      return { m, v, tier, max: m.paliers.length, next, pct: next ? T.clamp((v - prevT) / (next - prevT), 0, 1) : 1, unique: m.paliers.length === 1 };
    });
  };
  /* Médailles gagnées depuis la dernière fois qu'on les a fêtées */
  T.newMedals = function () {
    const seen = S.core.seen || {};
    return T.medals().filter((x) => x.tier > (seen[x.m.id] || 0));
  };
  T.markMedalsSeen = function (list) {
    const seen = Object.assign({}, S.core.seen || {});
    for (const x of list) seen[x.m.id] = x.tier;
    T.Store.saveCore({ seen });
  };
})();
