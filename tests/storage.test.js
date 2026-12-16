/* Robustesse du démarrage face à un localStorage abîmé.
   Lancer depuis la racine :  node tests/storage.test.js [--verbose]
   Pour chaque clé lue au démarrage (store.get dans js/ et chefskiss.js), et pour chaque valeur abîmée
   (absente, chaîne, objet, nombre, null, tableau de déchets, JSON invalide) : charger
   données + js/core.js + js/shakies.js + chefskiss.js + js/qty-engine.js + js/shop-model.js (ou l'app entière avec --app)
   puis appeler ckData(), weekState(), weekLists(), weekText() ne doit lever aucune exception.
   Le menu de base contient un shakie et un plat, pour que les valeurs abîmées croisent un vrai calcul de courses.

   KNOWN_FAILURES : cas qui ÉCHOUENT AUJOURD'HUI (v4.3), tolérés pour que le test passe.
   Quand le module de stockage sera corrigé, ces cas passeront : le test les affiche, il faut alors les retirer
   de la liste (un cas qui échoue sans être dans la liste fait échouer le test). */
const {loadApp, MODEL_FILES, APP_FILES, checker} = require("./helpers.js");
// --app : charger l'app entière (vues et js/storage.js compris, ordre d'index.html) au lieu du modèle seul
const FILES = process.argv.includes("--app") ? APP_FILES : MODEL_FILES;
const T = checker();
const VERBOSE = process.argv.includes("--verbose");

const KEYS = ["favs","pick","ckpick","ckweek","week","custom","shedits","ckedits","ckcustom","univers","region","priceMode","exFmt",
  "side","seasonOnly","ckN","ckPeople","wkSeg","fetesHome","discHint"];
const VARIANTS = {               // valeur brute placée dans localStorage
  "absente": undefined,
  "chaine": JSON.stringify("x"),
  "objet": "{}",
  "nombre": "42",
  "null": "null",
  "tableau-dechets": '[null,1,"x",{}]',
  "json-invalide": "{pas du json",
};
// variante supplémentaire « contenu-abime » : bon type de conteneur, mais entrées mal formées (clés concernées seulement)
const DAMAGED = {
  custom:   [{id:"perso-1"}],                                   // recette perso sans ing / nom
  ckcustom: [{id:"ck-perso-1"}],                                // plat perso sans i / n
  shedits:  {tropical:{}},                                      // shakie du menu remplacé par un objet vide
  ckedits:  {"ita-mea-carbonara-28":{}},                        // plat du menu remplacé par un objet vide
  week:     {v:2, ckx:[], have:"x", extra:[null], ppl:5, people:"x"},
  favs:     [null, 42],
  pick:     [null, 42, "tropical"],
  ckpick:   [null, 42, "ita-mea-carbonara-28"],
  fetesHome:{y:"x"},
};
const BASE = {pick:'["tropical"]', ckpick:'["ita-mea-carbonara-28"]',
  week: JSON.stringify({v:2, budget:30, nSh:3, nCk:3, ckx:{}, have:[], cart:[], need:[], extra:[], store:false})};

/* Cas qui échouent aujourd'hui : "clé=variante" -> étape et message observés en v4.3 */
const KNOWN_FAILURES = {
  "favs=objet":               "chargement : new Set({}) -> object is not iterable (js/core.js:37)",
  "favs=nombre":              "chargement : new Set(42) -> not iterable (js/core.js:37)",
  "custom=chaine":            "chargement : store.get(\"custom\").forEach is not a function (js/shakies.js:646)",
  "custom=objet":             "chargement : idem (js/shakies.js:646)",
  "custom=nombre":            "chargement : idem (js/shakies.js:646)",
  "custom=tableau-dechets":   "chargement : r.custom=true sur null (js/shakies.js:646)",
  "ckcustom=chaine":          "ckData() : customs.map is not a function (chefskiss.js:157)",
  "ckcustom=objet":           "ckData() : idem (chefskiss.js:157)",
  "ckcustom=nombre":          "ckData() : idem (chefskiss.js:157)",
  "ckcustom=tableau-dechets": "ckData() : r.i.map sur une entrée sans ingrédients (chefskiss.js:160)",
  "ckcustom=contenu-abime":   "ckData() : r.i.map, plat perso sans i (chefskiss.js:160)",
  "ckedits=contenu-abime":    "ckData() : r.i.map, plat modifié vide (chefskiss.js:160)",
  "week=contenu-abime":       "weekLists() : x.id sur extra:[null] (js/shop-model.js:333)",
  "region=chaine":            "weekText() : REGIONS[state.region].nom, région inconnue (js/shop-model.js:403)",
  "region=objet":             "weekText() : idem (js/shop-model.js:403)",
  "region=nombre":            "weekText() : idem (js/shop-model.js:403)",
  "region=tableau-dechets":   "weekText() : idem (js/shop-model.js:403)",
};

function runCase(key, variant){
  const storage = {...BASE}; delete storage[key];
  const raw = variant === "contenu-abime" ? JSON.stringify(DAMAGED[key]) : VARIANTS[variant];
  if(raw !== undefined) storage[key] = raw;
  let step = "chargement";
  try{
    const c = loadApp({storage, files: FILES});
    step = "ckData()"; c.ckData();
    step = "weekState()"; c.weekState();
    step = "weekLists()"; c.weekLists();
    step = "weekText()"; c.weekText("detail", false); c.weekText("simple", true);
    return null;
  }catch(e){
    const at = (e.stack || "").split("\n").find(l => /\.js:\d+/.test(l)) || "";
    return `${step} : ${e.message}${at ? "  (" + at.trim().replace(/^at\s+/, "") + ")" : ""}`;
  }
}

const nowPassing = [], unexpected = [], stillFailing = [];
const CASES = KEYS.flatMap(key => [...Object.keys(VARIANTS).map(v => [key, v]), ...(key in DAMAGED ? [[key, "contenu-abime"]] : [])]);
for(const [key, variant] of CASES){
  const id = `${key}=${variant}`, err = runCase(key, variant);
  T.count++;
  if(err){
    if(id in KNOWN_FAILURES){ stillFailing.push(id); if(VERBOSE) console.log(`  (connu) ${id} -> ${err}`); }
    else { unexpected.push(`${id} -> ${err}`); }
  } else if(id in KNOWN_FAILURES) nowPassing.push(id);
}
for(const id of Object.keys(KNOWN_FAILURES)) if(!KEYS.includes(id.split("=")[0]) || !CASES.some(([k, v]) => `${k}=${v}` === id)) T.check(false, `KNOWN_FAILURES : cas inconnu ${id}`);

console.log(`Stockage : ${CASES.length} cas (${KEYS.length} clés) ; échecs connus encore présents : ${stillFailing.length}/${Object.keys(KNOWN_FAILURES).length}.`);
if(nowPassing.length) console.log("  Cas de KNOWN_FAILURES qui PASSENT désormais (à retirer de la liste) :\n   - " + nowPassing.join("\n   - "));
if(unexpected.length){ T.fails += unexpected.length; console.log("  ÉCHEC : exceptions non attendues :\n   - " + unexpected.join("\n   - ")); }

T.done("Stockage");
module.exports = {KNOWN_FAILURES};
