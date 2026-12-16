/* Caractérisation de l'import de recette depuis une description (js/views/editor.js : parseRecipeText, toShakieUnit, platformOf).
   Lancer depuis la racine :  node tests/import.test.js [--update] [--show]
   L'app entière est chargée (ordre d'index.html, faux DOM de tests/helpers.js) et on appelle les fonctions globales :
   aucune extraction de code, donc le test suit editor.js même quand le parseur est réécrit.
   Le résultat ACTUEL est figé dans tests/golden/import-*.json ; --update le régénère. --show affiche chaque résultat.
   Les défauts relevés puis corrigés sont des attentes strictes (IMPORT_EXPECT, UNIT_EXPECT) ; un défaut encore non corrigé
   irait dans IMPORT_BUGS / UNIT_BUGS avec l'attendu : il ne fait pas échouer le test, il est seulement signalé. */
const {loadApp, APP_FILES, checker} = require("./helpers.js");
const T = checker();
const SHOW = process.argv.includes("--show");

const app = loadApp({files: APP_FILES});
const {platformOf, cleanLine, parseRecipeText, toShakieUnit} = app;
for(const f of ["platformOf","cleanLine","parseRecipeText","toShakieUnit"]) if(typeof app[f] !== "function") throw new Error(`${f} introuvable après chargement de l'app`);

/* ---------- descriptions réalistes ---------- */
const CASES = {
  "tiktok-fr-smoothie": {title:"", text:
`Smoothie mangue passion 🥭✨ parfait pour le petit déj !
Ingrédients :
- 1 mangue
- 2 fruits de la passion
- 200 ml de lait de coco
- 1 c. à s. de miel
Mixer 1 minute et servir bien frais 🧊
#smoothie #recette #healthy #fyp`},
  "instagram-en-une-ligne": {title:"", text:
`Tropical green smoothie 🌴 1 cup mango, 1 banana, 1/2 cup oat milk, 1 handful spinach, 1 tbsp chia seeds. Blend until smooth! #smoothie #vegan`},
  "youtube-fr-etapes-numerotees": {title:"Poulet curry coco facile et rapide", text:
`Aujourd'hui je vous montre mon poulet curry coco !
INGRÉDIENTS (pour 4 personnes)
500 g de blancs de poulet
1 oignon
2 gousses d'ail
400 ml de lait de coco
2 c. à s. de curry
Sel, poivre
PRÉPARATION
1. Couper le poulet en morceaux et émincer l'oignon finement.
2. Faire revenir l'oignon et l'ail dans un peu d'huile pendant 5 minutes.
3. Ajouter le poulet, le curry, puis le lait de coco et laisser mijoter 20 minutes.
Abonnez-vous pour plus de recettes 🔔`},
  "en-tbsp-blend-enjoy": {title:"", text:
`Peanut butter banana shake
1 banana
250 ml milk
2 tbsp peanut butter
2 tbsp honey. Blend and enjoy`},
  "sans-accent-c-a-c": {title:"", text:
`Golden milk
250 ml de lait d'amande
1 c. a c. de curcuma
1/2 c. a c. de cannelle
1 pincee de poivre`},
  "sans-recette": {title:"", text:
`Trop contente de vous retrouver aujourd'hui ! Petite journée à la plage avec les copines ☀️🌊 On se retrouve demain pour une nouvelle vidéo. #vlog #reunion #summer`},
  "titre-pour-4-personnes": {title:"", text:
`Gratin dauphinois pour 4 personnes
1 kg de pommes de terre
50 cl de crème liquide
1 gousse d'ail
Sel, poivre, muscade
Préchauffer le four à 180°C. Éplucher et couper les pommes de terre en fines rondelles.`},
  "emojis-puces": {title:"", text:
`🍓 SMOOTHIE BOWL FRAISE 🍓
👉 150 g de fraises surgelées
👉 1 banane congelée
👉 100 g de yaourt grec
👉 2 c. à s. de granola
✨ Mixer les fruits avec le yaourt, verser dans un bol et ajouter le granola ✨
#smoothiebowl #fraise #recettefacile`},
  "en-ingredients-instructions": {title:"Easy pancakes", text:
`Ingredients:
1 cup flour
2 tbsp sugar
1 tsp baking powder
1 egg
3/4 cup milk
Instructions:
Whisk dry ingredients together.
Add egg and milk, mix until smooth.
Cook on a hot pan 2 minutes per side.`},
  "etapes-sur-une-ligne": {title:"", text:
`Cookies express 🍪 Ingrédients : 200 g de farine, 100 g de beurre, 80 g de sucre, 1 œuf, 100 g de pépites de chocolat. 1. Mélanger le beurre mou et le sucre. 2. Ajouter l'œuf puis la farine et les pépites. 3. Cuire 10 minutes à 180°C.`},
  "quantites-plages-et-fractions": {title:"", text:
`Pâtes à l'ail
250 g de spaghetti
2-3 gousses d'ail
½ bouquet de persil
3 à 4 c. à s. d'huile d'olive
1 pincée de piment`},
  "tiktok-oembed-titre-auteur": {title:"Recette de chef_maison", text:
`Le meilleur banana bread 🍌 250g farine, 3 bananes mûres, 100g sucre, 2 oeufs, 80g beurre fondu, 1 sachet levure #bananabread #baking #fyp`},
  "instagram-en-cups-cloves": {title:"", text:
`Creamy garlic pasta 🍝
What you'll need:
8 oz spaghetti
4 cloves garlic, minced
1 cup heavy cream
1/2 cup parmesan
Salt and pepper to taste
Cook pasta. Sauté garlic in butter, add cream and parmesan, toss with pasta.`},
  "texte-vide": {title:"", text:""},
  "liste-sans-quantites": {title:"", text:
`Salade fraîcheur
Ingrédients
concombre
tomates cerises
feta
menthe
huile d'olive
Étapes
Tout couper, mélanger et assaisonner.`},
  "titre-long-fourni": {title:"Ce smoothie va changer votre vie : la recette secrète que tout le monde me demande depuis des mois !!!", text:
`200 g de framboises
1 banane
200 ml de lait`},
};

/* ---------- golden ---------- */
const results = {};
for(const [name, c] of Object.entries(CASES)){
  let r; try{ r = parseRecipeText(c.text, c.title); }catch(e){ r = {exception:e.message}; }
  results[name] = r;
  if(SHOW) console.log(`\n--- ${name}\n${JSON.stringify(r, null, 1)}`);
  T.check(!r.exception, `${name} : exception ${r.exception}`);
}
T.golden("import-parseRecipeText", results);

const UNITS = [["200","g"],["1,5","kg"],["50","cl"],["1","l"],["250","ml"],["1","cup"],["1/2","cups"],["2","tbsp"],["1","tsp"],["1","c. à s."],["1","c. à c."],
  ["1","c. a c."],["2","càs"],["1","cac"],["½",""],["¾","tasse"],["8","oz"],["1","pincée"],["10","feuilles"],["3","gousses"],["2","verres"],["1","lb"],["","g"],["abc",""]];
const unitRes = Object.fromEntries(UNITS.map(([q,u]) => [`${q}|${u}`, toShakieUnit(q, u)]));
T.golden("import-toShakieUnit", unitRes);

const URLS = ["https://www.tiktok.com/@a/video/1","https://vm.tiktok.com/ZM123/","https://www.instagram.com/reel/abc/","https://youtu.be/xyz",
  "https://www.youtube.com/shorts/xyz","https://fb.watch/abc","https://www.facebook.com/x/videos/1","https://www.marmiton.org/recettes/x.aspx",""];
T.golden("import-platformOf", Object.fromEntries(URLS.map(u => [u, platformOf(u)])));

/* ---------- invariants qui tiennent aujourd'hui ---------- */
T.check(results["sans-recette"].found === false, "texte sans recette : found = false");
T.check(results["texte-vide"].title === "Recette importée" && results["texte-vide"].found === false, "texte vide");
T.check(results["tiktok-fr-smoothie"].found === true, "smoothie TikTok trouvé");
T.check(results["youtube-fr-etapes-numerotees"].steps.length >= 3, "au moins les 3 étapes numérotées");
T.check(results["etapes-sur-une-ligne"].ing.length === 5 && results["etapes-sur-une-ligne"].steps.length === 3, "« 1. 2. 3. » sur une ligne : 5 ingrédients, 3 étapes");
T.check(results["en-tbsp-blend-enjoy"].ing.at(-1).item === "honey", "« 2 tbsp honey. Blend and enjoy » -> honey");
T.check(results["liste-sans-quantites"].ing.length === 5, "ingrédients sans quantité sous « Ingrédients »");
T.check(cleanLine("👉 150 g de fraises #yum") === "150 g de fraises", "cleanLine retire puces et hashtags");
T.check(JSON.stringify(toShakieUnit("1,5","kg")) === "[1500,\"g\"]", "toShakieUnit 1,5 kg");

/* ---------- anciens défauts du parseur, corrigés : attentes strictes (échouent si le défaut revient) ----------
   Chaque entrée : [cas, attendu, fonction (résultat) -> true si l'attendu est respecté]. */
const items = r => r.ing.map(i => i.item);
const EMOJI = /\p{Extended_Pictographic}/u;
const IMPORT_EXPECT = [
  ["sans-accent-c-a-c", "« 1 c. a c. de curcuma » / « 1/2 c. a c. de cannelle » (sans accent) -> items « curcuma » et « cannelle », unité c. à c.",
    r => items(r).includes("curcuma") && items(r).includes("cannelle") && r.ing.filter(i => /curcuma|cannelle/.test(i.item)).every(i => /c\. à c\./.test(i.q))],
  ["titre-pour-4-personnes", "titre « Gratin dauphinois » (sans « pour 4 personnes »)", r => r.title === "Gratin dauphinois"],
  ["titre-pour-4-personnes", "« Sel, poivre, muscade » gardé comme ingrédient", r => items(r).some(i => /sel/i.test(i))],
  ["titre-pour-4-personnes", "« Préchauffer le four à 180°C. Éplucher… » est une étape", r => r.steps.some(s => /pr[ée]chauffer/i.test(s))],
  ["en-tbsp-blend-enjoy", "« 2 tbsp honey. Blend and enjoy » -> étape « Blend and enjoy »", r => r.steps.some(s => /blend/i.test(s))],
  ["instagram-en-une-ligne", "liste sur une ligne : étape « Blend until smooth! » gardée", r => r.steps.some(s => /blend/i.test(s))],
  ["instagram-en-une-ligne", "« 1 handful spinach » -> item « spinach », unité handful", r => r.ing.some(i => i.item === "spinach" && i.u === "handful")],
  ["instagram-en-une-ligne", "titre sans emoji « Tropical green smoothie »", r => r.title === "Tropical green smoothie"],
  ["tiktok-fr-smoothie", "titre « Smoothie mangue passion » (l'emoji sépare le nom du commentaire)", r => r.title === "Smoothie mangue passion"],
  ["emojis-puces", "titre « Smoothie bowl fraise » (sans 🍓, sans majuscules criées)", r => r.title === "Smoothie bowl fraise" && !EMOJI.test(r.title)],
  ["emojis-puces", "« ✨ Mixer les fruits avec le yaourt… ✨ » est une étape", r => r.steps.some(s => /^mixer/i.test(s))],
  ["etapes-sur-une-ligne", "titre « Cookies express » (sans « Ingrédients : »)", r => r.title === "Cookies express"],
  ["youtube-fr-etapes-numerotees", "« Abonnez-vous pour plus de recettes 🔔 » n'est pas une étape : 3 étapes", r => r.steps.length === 3 && !r.steps.some(s => /abonnez/i.test(s))],
  ["instagram-en-cups-cloves", "« 4 cloves garlic, minced » -> item « garlic »", r => items(r).includes("garlic")],
  ["instagram-en-cups-cloves", "« Cook pasta. Sauté garlic… » est une étape, pas un ingrédient", r => !items(r).some(i => /cook pasta/i.test(i)) && r.steps.some(s => /^cook pasta/i.test(s))],
  ["quantites-plages-et-fractions", "« ½ bouquet de persil » -> item « persil », unité bouquet", r => r.ing.some(i => i.item === "persil" && i.u === "bouquet")],
  ["tiktok-oembed-titre-auteur", "titre « Le meilleur banana bread » préféré à « Recette de chef_maison » (auteur oEmbed)", r => r.title === "Le meilleur banana bread"],
  ["titre-long-fourni", "titre fourni de plus de 70 caractères raccourci (« Ce smoothie va changer votre vie »), pas « Recette importée »", r => r.title === "Ce smoothie va changer votre vie"],
];
const UNIT_EXPECT = [
  ["1|pincée", "pincée reste pincée", [1,"pincée"]],
  ["10|feuilles", "feuilles reste feuilles", [10,"feuilles"]],
  ["3|gousses", "gousses -> 3 pièces, pas 3 g", [3,""]],
  ["1|lb", "lb -> 454 g", [454,"g"]],
  ["|g", "quantité vide -> 1 pièce, pas 1 g", [1,""]],
  ["8|oz", "oz -> 224 g", [224,"g"]],
];
for(const [name, msg, ok] of IMPORT_EXPECT) T.check(ok(results[name]), `${name} : ${msg} (obtenu ${JSON.stringify(results[name])})`);
for(const [key, msg, want] of UNIT_EXPECT) T.check(JSON.stringify(unitRes[key]) === JSON.stringify(want), `toShakieUnit ${key} : ${msg} (obtenu ${JSON.stringify(unitRes[key])})`);
// le nom Shakies garde l'unité sans équivalent : « 3 gousses ail » -> « gousses d'ail », « 1 handful spinach » -> « poignée de spinach »
T.check(typeof app.shakieIngName === "function", "shakieIngName défini");
if(typeof app.shakieIngName === "function"){
  T.check(app.shakieIngName({item:"ail", u:"gousses"}, "") === "gousses d'ail", "shakieIngName gousses d'ail");
  T.check(app.shakieIngName({item:"spinach", u:"handful"}, "") === "poignée de spinach", "shakieIngName handful -> poignée");
  T.check(app.shakieIngName({item:"lait", u:"ml"}, "ml") === "lait", "shakieIngName unité convertie : nom inchangé");
}

/* ---------- défauts connus encore présents (ne font pas échouer le test) ----------
   [cas, description, fonction (résultat) -> true si le défaut est TOUJOURS là]. Vide : tous les défauts relevés sont corrigés. */
const IMPORT_BUGS = [];
const UNIT_BUGS = [];
let still = 0; const fixed = [];
for(const [name, msg, isBug] of IMPORT_BUGS){ const r = results[name]; if(isBug(r)) still++; else fixed.push(`${name} : ${msg}`); }
for(const [key, msg, isBug] of UNIT_BUGS){ if(isBug(unitRes[key])) still++; else fixed.push(`toShakieUnit ${key} : ${msg}`); }
if(IMPORT_BUGS.length + UNIT_BUGS.length) console.log(`Import : ${still} défaut(s) connu(s) encore présents sur ${IMPORT_BUGS.length + UNIT_BUGS.length}.`);
if(fixed.length) console.log("  Défauts connus qui ne se reproduisent plus (à passer en attentes strictes) :\n   - " + fixed.join("\n   - "));

T.done("Import");
module.exports = {IMPORT_BUGS, UNIT_BUGS, IMPORT_EXPECT, UNIT_EXPECT};
