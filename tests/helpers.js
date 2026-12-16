/* Outils communs des tests Node (aucune dépendance : node:vm, node:fs, node:assert).
   loadApp({files, storage, date}) crée un contexte vm qui imite le navigateur juste assez pour charger les scripts
   classiques de l'app, dans l'ordre d'index.html, puis renvoie le contexte.
   - Les déclarations « const / let » de haut niveau restent telles quelles : dans un même contexte vm, elles sont
     partagées entre scripts comme dans le navigateur, mais ne sont pas des propriétés du contexte. Pour les lire,
     utiliser ctx.$eval("state.pick") (les « function » sont, elles, accessibles directement : ctx.weekLists()).
   - storage : {clé: chaîne brute} placé dans le faux localStorage (permet le JSON invalide) ;
     une valeur non-chaîne est sérialisée avec JSON.stringify.
   - date : la date « du jour » vue par l'app (les prix dépendent de la saison) ; fixe par défaut pour des sorties stables. */
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, "..");

const DEFAULT_DATE = "2026-06-15T12:00:00Z";

/* Sources : par défaut les fichiers du disque ; avec --head (ou TEST_SOURCE=HEAD, ou TEST_SOURCE=<commit>), la version
   committée via « git show » : permet de comparer l'état de travail à la version de référence (v4.3 = commit 11c8150). */
const HEAD_ARG = process.argv.find(a => a === "--head" || a.startsWith("--rev="));
const SOURCE_REV = HEAD_ARG ? (HEAD_ARG === "--head" ? "HEAD" : HEAD_ARG.slice(6)) : (process.env.TEST_SOURCE || null);
const srcCache = {};
function readSource(f){
  if(!SOURCE_REV) return fs.readFileSync(path.join(ROOT, f), "utf8");
  const k = SOURCE_REV + ":" + f;
  return srcCache[k] ??= require("child_process").execSync(`git show ${k}`, {cwd:ROOT, encoding:"utf8", maxBuffer:64<<20});
}

// Ordre réel de chargement : lu dans index.html (de la même source : disque, ou commit avec --head / --rev)
const INDEX_ORDER = [...readSource("index.html").matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
// Modèle seul : index.html sans icônes, UI, vues ni js/storage.js (ceux-ci touchent davantage au DOM / à l'app entière)
const MODEL_FILES = INDEX_ORDER.filter(f => !/^js\/(icons|ui|storage)\.js$|^js\/views\//.test(f));
// App entière, comme le navigateur (vues comprises) : marche avec les faux DOM ci-dessous
const APP_FILES = INDEX_ORDER;

function memoryStorage(init = {}){
  const m = new Map();
  for(const [k, v] of Object.entries(init)) m.set(k, typeof v === "string" ? v : JSON.stringify(v));
  return {
    getItem: k => m.has(k) ? m.get(k) : null,
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    clear: () => m.clear(),
    key: i => [...m.keys()][i] ?? null,
    get length(){ return m.size; },
    _map: m,
  };
}

function fakeDocument(){
  const el = () => ({ innerHTML:"", value:"", style:{}, dataset:{}, classList:{add(){},remove(){},toggle(){},contains(){return false;}},
    setAttribute(){}, getAttribute(){ return null; }, appendChild(){}, addEventListener(){}, querySelector(){ return null; }, querySelectorAll(){ return []; } });
  return {
    body: el(), documentElement: el(), visibilityState: "visible",
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
    createElement: el, addEventListener(){}, removeEventListener(){},
  };
}

function createContext({storage = {}, date = DEFAULT_DATE} = {}){
  const ls = memoryStorage(storage);
  const ctx = {
    // console.warn de l'app (données ignorées…) masqué sauf avec --verbose
    console: process.argv.includes("--verbose") ? console : Object.assign(Object.create(console), {warn(){}}), location:{protocol:"http:", href:"http://localhost/", reload(){}},
    localStorage: ls, document: fakeDocument(),
    navigator: {userAgent:"node", clipboard:null},           // pas de serviceWorker : core.js saute l'enregistrement
    matchMedia: () => ({matches:false, addEventListener(){}, addListener(){}}),
    scrollY: 0, scrollTo(){}, setTimeout, clearTimeout, requestAnimationFrame: f => setTimeout(f, 0),
    addEventListener(){}, removeEventListener(){},
  };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  // date figée (Date() sans argument et Date.now())
  if(date){
    const t = new Date(date).getTime();
    vm.runInContext(`(() => { const D = Date; const T = ${t};
      globalThis.Date = class extends D { constructor(...a){ a.length ? super(...a) : super(T); } static now(){ return T; } }; })();`, ctx);
  }
  ctx.$eval = code => vm.runInContext(code, ctx);
  ctx.$load = f => vm.runInContext(readSource(f), ctx, {filename: f});
  ctx.$storage = ls;
  return ctx;
}

function loadApp({files = MODEL_FILES, storage, date} = {}){
  const ctx = createContext({storage, date});
  for(const f of files) ctx.$load(f);
  return ctx;
}

/* Golden master : compare une valeur à tests/golden/<name>.json ; avec --update (ou si absent), l'écrit. */
const UPDATE = process.argv.includes("--update");
function golden(name, value){
  const dir = path.join(__dirname, "golden"), file = path.join(dir, name + ".json");
  const json = JSON.stringify(value, null, 1) + "\n";
  if(UPDATE || !fs.existsSync(file)){
    fs.mkdirSync(dir, {recursive:true}); fs.writeFileSync(file, json);
    return {ok:true, written:true, file};
  }
  const prev = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  return {ok: prev === json, written:false, file, prev: JSON.parse(prev), json: JSON.parse(json)};
}
// première différence entre deux valeurs JSON (pour un message d'échec lisible)
function firstDiff(a, b, p = ""){
  if(JSON.stringify(a) === JSON.stringify(b)) return null;
  if(a && b && typeof a === "object" && typeof b === "object"){
    for(const k of new Set([...Object.keys(a), ...Object.keys(b)])){ const d = firstDiff(a[k], b[k], p + (Array.isArray(a) ? `[${k}]` : "." + k)); if(d) return d; }
  }
  return `${p || "(racine)"} : attendu ${JSON.stringify(a)}, obtenu ${JSON.stringify(b)}`;
}

/* Petit compteur de contrôles commun */
function checker(){
  const c = {fails:0, count:0,
    check(ok, msg){ c.count++; if(!ok){ c.fails++; console.log("  ÉCHEC : " + msg); } },
    golden(name, value){ const g = golden(name, value); c.count++;
      if(g.written) console.log(`  golden écrit : tests/golden/${name}.json`);
      else if(!g.ok){ c.fails++; console.log(`  ÉCHEC golden ${name} : ${firstDiff(g.prev, g.json)}  (relancer avec --update si le changement est voulu)`); }
    },
    done(title){ console.log(c.fails ? `\n${title} : ${c.fails} échec(s) sur ${c.count} contrôles` : `\n${title} : ${c.count} contrôles, tous passent.`); if(c.fails) process.exitCode = 1; },
  };
  return c;
}

module.exports = { ROOT, SOURCE_REV, readSource, MODEL_FILES, APP_FILES, INDEX_ORDER, createContext, loadApp, memoryStorage, golden, firstDiff, checker, UPDATE };
