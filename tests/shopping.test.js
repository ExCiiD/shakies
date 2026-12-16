/* Caractérisation de la liste de courses (js/shop-model.js) : buildMerged, weekLists, weekText, ckParseQty, ckRayon, migrateWeek.
   Lancer depuis la racine :  node tests/shopping.test.js [--update]
   Fige le comportement ACTUEL (v4.3) : les sorties sont comparées à tests/golden/shopping-*.json.
   --update régénère ces fichiers (à faire seulement quand un changement de résultat est voulu, après l'avoir relu).
   Date figée au 15/06/2026 (les prix dépendent de la saison) ; région par défaut de l'app (La Réunion). */
const {loadApp, checker} = require("./helpers.js");
const T = checker();
const round = v => v == null ? v : Math.round(v * 100) / 100;

/* ---------- 1. Menus de référence ---------- */
const MENUS = {
  "3-shakies":   {pick:["tropical","berry","green"], ckpick:[]},
  "3-plats":     {pick:[], ckpick:["ita-mea-carbonara-28","asi-mea-curry-06","mex-mea-chili-55"]},
  "melange":     {pick:["tropical","tropical","pbj"], ckpick:["ita-mea-carbonara-28","fra-mea-omelette-124","fra-brk-crepes-53"]},
  "plat-x2":     {pick:[], ckpick:["mex-mea-chili-55"], week:{ckx:{"mex-mea-chili-55":2}}},
  "plat-ppl":    {pick:["green"], ckpick:["asi-mea-curry-06","ita-mea-carbonara-28"], week:{people:2, ppl:{"asi-mea-curry-06":8}}},
};
const weekOf = extra => ({v:2, budget:30, nSh:3, nCk:3, ckx:{}, have:[], cart:[], need:[], extra:[], store:false, ...extra});

const item = i => ({k:i.k, nom:i.nom, rayon:i.rayon, qty:i.qty, cost:round(i.cost), ...(i.staple?{staple:true}:{}), ...(i.needed?{needed:true}:{}), ...(i.extra?{extra:true}:{})});
const listOut = L => ({
  total:round(L.total), lo:round(L.lo), hi:round(L.hi), unknown:L.unknown,
  counts:{items:L.items.length, buy:L.buy.length, toBuy:L.toBuy.length, left:L.left.length, placard:L.placard.length},
  items:L.items.map(item),
});

const out = {};
for(const [name, m] of Object.entries(MENUS)){
  const c = loadApp({storage:{pick:m.pick, ckpick:m.ckpick, week:weekOf(m.week)}});
  let L, simple, detail;
  try{ L = c.weekLists(); simple = c.weekText("simple", true); detail = c.weekText("detail", false); }
  catch(e){ T.check(false, `${name} : exception ${e.message}`); continue; }
  // invariants (indépendants du golden)
  T.check(L.items.every(i => i.nom && i.rayon), `${name} : article sans nom ou sans rayon`);
  T.check(L.items.every(i => !/NaN|undefined|Infinity/.test(String(i.qty)+i.nom)), `${name} : NaN / undefined dans la liste`);
  T.check(new Set(L.items.map(i=>i.k)).size === L.items.length, `${name} : clés d'article en double`);
  T.check(Number.isFinite(L.total) && L.total >= 0, `${name} : total invalide`);
  T.check(Math.abs(L.items.reduce((s,i)=>s+(i.cost||0),0) - L.total) < 1e-6, `${name} : total ≠ somme des articles`);
  out[name] = {menu:m, list:listOut(L), weekText:{simple, detail}};
}
// buildMerged sans pplOf : quantités de la recette d'origine (pas de mise à l'échelle)
{
  const c = loadApp();
  const raw = c.buildMerged([], MENUS["3-plats"].ckpick);
  const scaled4 = c.buildMerged([], MENUS["3-plats"].ckpick, () => 4);
  out["buildMerged-sans-ppl"] = {total:round(raw.total), count:raw.count, unknown:raw.unknown, items:raw.items.map(item)};
  out["buildMerged-ppl-4"] = {total:round(scaled4.total), count:scaled4.count, unknown:scaled4.unknown, items:scaled4.items.map(item)};
  out["buildMerged-vide"] = c.buildMerged([], []);
  out["buildMerged-id-inconnu"] = c.buildMerged(["n-existe-pas"], ["n-existe-pas-non-plus"]);
}
T.golden("shopping-menus", out);

/* invariants relus à la main */
{
  const g = out;
  // un plat prévu 2 fois coûte au moins autant qu'une fois
  const c1 = loadApp({storage:{ckpick:["mex-mea-chili-55"], week:weekOf()}});
  T.check(g["plat-x2"].list.total >= round(c1.weekLists().total), "plat ×2 moins cher que ×1");
  // 8 personnes pour un plat : au moins aussi cher que 2
  const c2 = loadApp({storage:{pick:["green"], ckpick:["asi-mea-curry-06","ita-mea-carbonara-28"], week:weekOf({people:2})}});
  T.check(g["plat-ppl"].list.total >= round(c2.weekLists().total), "plat pour 8 moins cher que pour 2");
}

/* ---------- 2. ckParseQty ---------- */
{
  const c = loadApp();
  const Q = ["200 g","200g","1,5 kg","1.5 kg","50cl","1 l","2 dl","500 mg","2 c. à s.","2 càs","1 c. à c.","1/2","1/2 boîte (environ 100g)",
    "au goût","Au goût","3 gousses","2 à 3 gousses","2-3 pièces","4 pièces","1 pièce","3 gros","1 sachet (11g)","2 boîtes","1 botte",
    "1 pincée","2 tranches","1 verre","10 feuilles","800g (2 boîtes)","Beaucoup","1 lot","", "  12  ","1 càs (optionnel)","2 tasses","1 bocal"];
  const res = Object.fromEntries(Q.map(q => [q, c.ckParseQty(q)]));
  T.golden("shopping-ckParseQty", res);
  // quelques attentes certaines (comportement correct aujourd'hui)
  const eq = (q, v, u) => { const r = c.ckParseQty(q); T.check(r && Math.abs(r.v - v) < 1e-9 && r.u === u, `ckParseQty("${q}") = ${JSON.stringify(r)}, attendu {v:${v},u:"${u}"}`); };
  eq("200 g",200,"g"); eq("1,5 kg",1500,"g"); eq("50cl",500,"ml"); eq("2 càs",2,"c. à s."); eq("3 gousses",3,"gousse"); eq("4 pièces",4,"pc");
  T.check(c.ckParseQty("au goût") === null, "au goût -> null");
}

/* ---------- 3. ckRayon ---------- */
{
  const c = loadApp();
  const N = ["Sel fin","Poivre noir","Lait de coco","Lait demi-écrémé","Poulet","Saumon frais","Tomates","Oignon jaune","Riz basmati","Huile d'olive",
    "Eau","Crème fraîche","Tofu ferme","Cumin","Gousses d'ail","Mangue","Bar de ligne","Chocolat noir","Pommes de terre","Sucre"];
  T.golden("shopping-ckRayon", Object.fromEntries(N.map(n => [n, c.ckRayon(n)])));
}

/* ---------- 4. migrateWeek / weekState ---------- */
{
  // ancien format v3.0 : {n, budget, plan, cp, checked, fixed, cfixed, reduced, over}
  const V3 = {n:4, budget:40, plan:["tropical","tropical","berry","n-existe-pas"], cp:["ita-mea-carbonara-28","id-inconnu"],
    checked:["b:oeufs","b:oeufs","tropical"], fixed:["tropical"], cfixed:[], reduced:false, over:false};
  const res = {};
  const run = (label, old, storage={}) => {
    const c = loadApp({storage});
    let w; try{ w = c.migrateWeek(old); }catch(e){ res[label] = {exception:e.message}; return; }
    res[label] = {week:w, pick:c.$eval("state.pick"), ckPick:c.$eval("state.ckPick"),
      storedPick:c.$storage.getItem("pick"), storedCkpick:c.$storage.getItem("ckpick")};
  };
  run("v3", V3);
  run("v3-budget-100", {...V3, budget:100, n:30});
  run("v3-avec-menu-existant", V3, {pick:["berry"], ckpick:["ita-mea-carbonara-28"]});
  run("null", null);
  run("undefined", undefined);
  run("chaine", "x");
  run("objet-vide", {});
  run("champs-faux-types", {n:"abc", budget:"x", plan:"tropical", cp:{}, checked:"b:oeufs"});
  // weekState() au démarrage avec un ancien format stocké sous "week"
  {
    const c = loadApp({storage:{week:V3}});
    const w = c.weekState();
    res["weekState-v3-stocke"] = {week:w, pick:c.$eval("state.pick"), ckPick:c.$eval("state.ckPick"), storedWeek:JSON.parse(c.$storage.getItem("week"))};
    T.check(w.v === 2, "weekState migre en v2");
    T.check(c.$eval("state.pick").filter(x=>x==="tropical").length === 2, "plan v3 : tropical ×2 rejoint le menu");
  }
  T.golden("shopping-migrateWeek", res);
  T.check(res["null"].week && res["null"].week.v === 2 && res["null"].week.budget === 30, "migrateWeek(null) -> réglages par défaut");
  T.check(res["v3-budget-100"].week.budget === null, "budget ≥ 81 -> sans limite");
}

T.done("Courses");
