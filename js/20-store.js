/* Teriyaki : données de l'utilisateur.
   Dans Claude, tout est gardé côté serveur dans l'espace privé du visiteur (data/users/<id>/…),
   donc synchronisé entre téléphone et ordinateur. Hors de Claude, repli sur le navigateur. */
(function () {
  "use strict";
  const T = window.T;
  const LS_KEY = "teriyaki:v1";

  /* --- Magasin local : même interface que db, pour le sous-ensemble utilisé --- */
  function LocalDB() {
    let data = {};
    let mem = false;
    try {
      data = JSON.parse(localStorage.getItem(LS_KEY) || "{}") || {};
    } catch (e) {
      data = {};
      mem = true;
    }
    const subs = new Set();
    const persist = () => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(data));
        mem = false;
      } catch (e) {
        mem = true;
      }
    };
    const meta = { fromCache: false, hasPendingWrites: false };
    const snapDoc = (path) => {
      const d = data[path];
      return { id: path.split("/").pop(), exists: d !== undefined, data: () => (d === undefined ? undefined : T.clone(d)), metadata: meta };
    };
    const inCol = (col, path) => path.startsWith(col + "/") && path.slice(col.length + 1).indexOf("/") === -1;
    const snapCol = (col) => {
      const docs = Object.keys(data).filter((k) => inCol(col, k)).sort().map(snapDoc);
      return { docs, size: docs.length, empty: !docs.length, metadata: meta };
    };
    const notify = (path) => {
      for (const s of Array.from(subs)) {
        if (s.type === "doc" && s.path === path) s.cb(snapDoc(path));
        else if (s.type === "col" && inCol(s.path, path)) s.cb(snapCol(s.path));
      }
    };
    const sub = (type, path, cb, snap) => {
      const s = { type, path, cb };
      subs.add(s);
      queueMicrotask(() => subs.has(s) && cb(snap(path)));
      return () => subs.delete(s);
    };
    const docRef = (path) => ({
      id: path.split("/").pop(),
      path,
      get: async () => snapDoc(path),
      set: async (d) => {
        data[path] = T.clone(d);
        persist();
        notify(path);
      },
      delete: async () => {
        delete data[path];
        persist();
        notify(path);
      },
      onSnapshot: (cb) => sub("doc", path, cb, snapDoc),
      collection: (p) => colRef(path + "/" + p),
    });
    const colRef = (path) => ({
      path,
      doc: (id) => docRef(path + "/" + (id || T.uid())),
      get: async () => snapCol(path),
      onSnapshot: (cb) => sub("col", path, cb, snapCol),
    });
    return { doc: docRef, collection: colRef, memoryOnly: () => mem };
  }

  /* --- État en mémoire ------------------------------------------------------ */
  const CORE0 = { v: 1, profile: null, meal: null, snack: null, plan: null, plans: 0, seen: {}, favs: [] };
  /* ready : on peut afficher. loaded : chaque liste est arrivée au moins une fois (copie gardée d'une visite précédente comprise).
     fresh : le serveur a confirmé chaque liste. settled : on laisse la main (confirmé, ou 4 s écoulées).
     slow : toujours rien de confirmé après 10 s. error : "quota" | "retry" | "refused" pour les enregistrements. dead : l'écoute s'est arrêtée. */
  const S = (T.S = { mode: "local", ready: false, loaded: false, fresh: false, settled: false, slow: false, error: null, dead: null, core: T.clone(CORE0), foods: {}, days: {}, batches: {}, recipes: {} });
  const COLS = ["foods", "days", "batches", "recipes"];
  let root = null;
  let local = null;
  const listeners = new Set();
  T.onChange = (fn) => listeners.add(fn);
  const emit = () => listeners.forEach((fn) => fn());

  /* --- File d'écriture : une écriture à la fois par document ---------------- */
  const queues = new Map();
  /* Écritures pas encore confirmées : on les repose par-dessus chaque instantané reçu,
     pour qu'une réponse du serveur plus ancienne ne fasse pas reculer l'écran. */
  const pending = new Map();
  function enqueue(ref, data) {
    let q = queues.get(ref.path);
    if (!q) queues.set(ref.path, (q = { busy: false, next: undefined, ref }));
    q.next = { data };
    pending.set(ref.path, data);
    if (!q.busy) pump(q);
  }
  function overlay(col, map) {
    const prefix = root.path + "/" + col + "/";
    for (const [path, data] of pending) {
      if (!path.startsWith(prefix)) continue;
      const id = path.slice(prefix.length);
      if (data === null) delete map[id];
      else map[id] = T.clone(data);
    }
    return map;
  }
  /* Au plus trois écritures en même temps, tous documents confondus : un import ne noie pas le serveur */
  let active = 0;
  const waiters = [];
  const acquire = () => (active < 3 ? (active++, Promise.resolve()) : new Promise((r) => waiters.push(r)));
  const release = () => {
    const next = waiters.shift();
    if (next) next();
    else active--;
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* Enregistrements en échec : chemin → code. Un échec passager est retenté tout seul, un refus ne l'est pas. */
  const failures = new Map();
  const REFUSED = { invalid_argument: 1, quota_exceeded: 1, revoked: 1, not_granted: 1, capability_disabled: 1, capability_removed: 1, transform_error: 1 };
  const passing = () => Array.from(failures.values()).some((c) => !REFUSED[c]);
  let retryTimer = 0;
  let retryN = 0;
  function retryFailed() {
    for (const [path, code] of Array.from(failures)) {
      if (REFUSED[code]) continue;
      const q = queues.get(path);
      if (q && !q.busy && !q.next && pending.has(path)) {
        q.next = { data: pending.get(path) };
        pump(q);
      }
    }
  }
  function syncError() {
    const codes = Array.from(failures.values());
    const next = codes.indexOf("quota_exceeded") >= 0 ? "quota" : passing() ? "retry" : codes.length ? "refused" : null;
    if (next !== S.error) {
      S.error = next;
      emit();
    }
    if (!passing()) {
      clearTimeout(retryTimer);
      retryTimer = 0;
      retryN = 0;
    } else if (!retryTimer) {
      /* nouvel essai après 15 s, 45 s, puis toutes les 2 min tant que la page est affichée */
      retryTimer = setTimeout(() => {
        retryTimer = 0;
        retryN++;
        if (document.hidden) syncError();
        else retryFailed();
      }, [15000, 45000, 120000][Math.min(retryN, 2)]);
    }
  }
  async function pump(q) {
    q.busy = true;
    while (q.next) {
      const job = q.next;
      q.next = undefined;
      let tries = 0;
      await acquire();
      /* une version plus récente est arrivée entre-temps : inutile d'écrire celle-ci */
      if (q.next) {
        release();
        continue;
      }
      for (;;) {
        try {
          if (job.data === null) await q.ref.delete();
          else await q.ref.set(job.data);
          if (!q.next) pending.delete(q.ref.path);
          failures.delete(q.ref.path);
          break;
        } catch (e) {
          const code = (e && e.code) || "unavailable";
          /* une version plus récente attend : c'est elle qui sera écrite au tour suivant */
          if (q.next) break;
          /* passager : on réessaie tout de suite, en laissant de plus en plus de temps */
          if ((!REFUSED[code] && code !== "resource_exhausted" && tries < 2) || (code === "resource_exhausted" && tries < 5)) {
            tries++;
            await wait(700 * tries + Math.random() * 600);
            continue;
          }
          failures.set(q.ref.path, code);
          break;
        }
      }
      release();
    }
    q.busy = false;
    syncError();
  }
  T.pendingWrites = () => Array.from(queues.values()).some((q) => q.busy || q.next);

  const colRefOf = (name) => root.collection(name);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* --- Démarrage ------------------------------------------------------------ */
  T.Store = {
    async init() {
      let db = null;
      let uid = null;
      if (window.claude && typeof window.claude.use === "function") {
        try {
          const [d, u] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
          if (d && u) {
            uid = await u.id();
            if (uid) db = d;
          }
        } catch (e) {
          db = null;
        }
      }
      if (db) {
        S.mode = "cloud";
        root = db.doc("data/users/" + uid + "/core");
      } else {
        S.mode = "local";
        local = LocalDB();
        root = local.doc("data/users/local/core");
      }
      if (S.mode === "cloud") {
        /* au retour de la connexion ou de l'appli au premier plan, on retente ce qui attend */
        window.addEventListener("online", retryFailed);
        document.addEventListener("visibilitychange", () => { if (!document.hidden) retryFailed(); });
      }
      return new Promise((resolve) => {
        const got = new Set();
        const sure = new Set();
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          S.ready = true;
          /* Pas plus de 4 s de garde : passé ce délai on laisse la main, même sans confirmation du serveur */
          if (!S.settled) setTimeout(() => { if (!S.settled) { S.settled = true; emit(); } }, 4000);
          resolve();
          emit();
        };
        /* Une liste est confirmée quand le serveur a répondu, pas quand on relit une copie gardée */
        const serverSaid = (k, snap) => {
          if (S.fresh || (snap.metadata && snap.metadata.fromCache === true)) return false;
          sure.add(k);
          if (sure.size < COLS.length + 1) return false;
          S.fresh = true;
          S.settled = true;
          S.slow = false;
          return true;
        };
        const mark = (k) => {
          got.add(k);
          if (got.size === COLS.length + 1 && !S.loaded) {
            S.loaded = true;
            finish();
          }
        };
        const fail = (e) => {
          S.dead = (e && e.code) || "unavailable";
          finish();
          emit();
        };
        root.onSnapshot((snap) => {
          /* Un instantané vide venu du cache ne prouve rien : on attend la réponse du serveur */
          if (!snap.exists && snap.metadata && snap.metadata.fromCache && !got.has("core")) return;
          let d = snap.exists ? Object.assign(T.clone(CORE0), T.clone(snap.data())) : T.clone(CORE0);
          if (pending.has(root.path) && pending.get(root.path)) d = Object.assign(T.clone(CORE0), T.clone(pending.get(root.path)));
          const changed = !same(d, S.core);
          S.core = d;
          const flipped = serverSaid("core", snap);
          mark("core");
          if ((changed || flipped) && done) emit();
        }, fail);
        for (const name of COLS) {
          colRefOf(name).onSnapshot((snap) => {
            const map = {};
            for (const doc of snap.docs) {
              const d = doc.data();
              if (d) map[doc.id] = T.clone(d);
            }
            overlay(name, map);
            const changed = !same(map, S[name]);
            S[name] = map;
            const flipped = serverSaid(name, snap);
            mark(name);
            if ((changed || flipped) && done) emit();
          }, fail);
        }
        /* Si le serveur n'a rien confirmé en 10 s, on affiche ce qu'on a et on le dit. */
        setTimeout(() => {
          if (!S.fresh) {
            S.slow = true;
            finish();
            emit();
          }
        }, 10000);
      });
    },

    retry: () => retryFailed(),
    memoryOnly: () => !!(local && local.memoryOnly()),

    saveCore(patch) {
      S.core = Object.assign({}, S.core, patch);
      enqueue(root, T.clone(S.core));
      emit();
    },
    put(col, id, data) {
      const clean = T.clone(data);
      S[col] = Object.assign({}, S[col], { [id]: clean });
      enqueue(colRefOf(col).doc(id), clean);
      emit();
    },
    remove(col, id) {
      const next = Object.assign({}, S[col]);
      delete next[id];
      S[col] = next;
      enqueue(colRefOf(col).doc(id), null);
      emit();
    },

    exportAll() {
      return { app: "teriyaki", v: 1, at: new Date().toISOString(), core: S.core, foods: S.foods, days: S.days, batches: S.batches, recipes: S.recipes };
    },
    /* Remplace tout par le contenu d'une sauvegarde. */
    importAll(dump) {
      if (!dump || dump.app !== "teriyaki" || typeof dump.core !== "object") throw new Error("format");
      for (const col of COLS) {
        const incoming = dump[col] && typeof dump[col] === "object" ? dump[col] : {};
        for (const id of Object.keys(S[col])) if (!(id in incoming)) enqueue(colRefOf(col).doc(id), null);
        for (const id of Object.keys(incoming)) enqueue(colRefOf(col).doc(id), T.clone(incoming[id]));
        S[col] = T.clone(incoming);
      }
      S.core = Object.assign(T.clone(CORE0), T.clone(dump.core));
      enqueue(root, T.clone(S.core));
      emit();
    },
    wipeAll() {
      for (const col of COLS) {
        for (const id of Object.keys(S[col])) enqueue(colRefOf(col).doc(id), null);
        S[col] = {};
      }
      S.core = T.clone(CORE0);
      enqueue(root, null);
      emit();
    },
  };
})();
