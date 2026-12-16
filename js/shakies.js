/* ============================================================
   Shakies : modèle de l'univers des smoothies.
   Données (R), textures, bases, gobelet illustré, catalogue d'achat
   des ingrédients (besoins de chaque recette), recettes perso,
   analyse d'une recette (type, couleur, emoji), tirage au hasard.
   Dépend de : js/core.js (store, state, esc, rng…)
   ============================================================ */
/* Ordre de remplissage des gobelets :
   1 fruits/légumes frais → 2 feuilles/herbes → 3 liquides/yaourt → 4 graines/poudres/beurres → 5 glace/surgelés */
const L = {1:"frais",2:"feuilles",3:"liquide",4:"extras",5:"glacé"};
/* Textures : leger | cremeux | epais | slushy | glace */
const TX = {
  leger:  {label:"Léger",   icon:"💧", A:7,   d:2.4, lvl:80, prog:"BLEND"},
  cremeux:{label:"Crémeux", icon:"☁️", A:4,   d:4.5, lvl:74, prog:"BLEND"},
  epais:  {label:"Épais",   icon:"🥄", A:2,   d:9,   lvl:70, prog:"MAX BLEND"},
  slushy: {label:"Granité", icon:"❄️", A:2.5, d:6,   lvl:72, prog:"MAX BLEND"},
  glace:  {label:"Glacé",   icon:"🧊", A:5,   d:3.2, lvl:84, prog:"BLEND"},
};

/* Bases liquides : « vegetal » = n'importe quel lait végétal convient ; les autres laits sont imposés par la recette */
const BASES = {
  eau:     {icon:"💧", label:"À l'eau"},
  jus:     {icon:"🧃", label:"Au jus"},
  lait:    {icon:"🥛", label:"Au lait"},
  vegetal: {icon:"🌱", label:"Lait végétal (au choix)"},
  amande:  {icon:"🥜", label:"Lait d'amande"},
  avoine:  {icon:"🌾", label:"Lait d'avoine"},
  coco:    {icon:"🥥", label:"Lait de coco"},
  noisette:{icon:"🌰", label:"Lait de noisette"},
  soja:    {icon:"🫘", label:"Lait de soja"},
  riz:     {icon:"🍚", label:"Lait de riz"},
  yaourt:  {icon:"🥄", label:"Au yaourt"},
  fruits:  {icon:"🍉", label:"Sans liquide"},
};
const BASE_SHORT = {eau:"Eau",jus:"Jus",lait:"Lait",vegetal:"Végétal au choix",amande:"Amande",avoine:"Avoine",coco:"Coco",
  noisette:"Noisette",soja:"Soja",riz:"Riz",yaourt:"Yaourt",fruits:"Sans liquide"};
const MILKS = ["lait","vegetal","amande","avoine","coco","noisette","soja","riz"];
function liquidKind(n){
  n=n.toLowerCase();
  if(/végétal/.test(n)) return "vegetal";
  if(/lait de noisette|boisson noisette|hazelnut milk/.test(n)) return "noisette";
  if(/lait de soja|boisson soja|soy ?milk/.test(n)) return "soja";
  if(/lait de riz|boisson riz|rice milk/.test(n)) return "riz";
  if(/(lait|boisson) d'amande|almond milk/.test(n)) return "amande";
  if(/(lait|boisson) d'avoine|oat ?milk/.test(n)) return "avoine";
  if(/lait de coco|boisson coco|coconut milk/.test(n)) return "coco";
  if(/^lait|^(whole |skim |semi-skimmed )?milk\b/.test(n)) return "lait";
  if(/^jus|juice\b/.test(n)) return "jus";
  if(/^eau|thé|café|limonade|^water\b|\btea\b|coffee/.test(n)) return "eau";
  if(/yaourt|fromage|petit-suisse|skyr|yog(h)?urt|kefir/.test(n)) return "yaourt";
  return null;
}
const baseMemo={};
function baseOf(r){
  if(!r.custom && baseMemo[r.id]) return baseMemo[r.id];
  const vol={};
  for(const [q,u,n] of r.ing){ const k=liquidKind(n||""); if(k) vol[k]=(vol[k]||0)+(u==="ml"||u==="g"?q:q*50); }
  let b = MILKS.filter(m=>vol[m]).sort((a,c)=>vol[c]-vol[a])[0];
  if(!b) b = vol.jus||vol.eau ? ((vol.jus||0)>=(vol.eau||0)?"jus":"eau") : vol.yaourt ? "yaourt" : "fruits";
  return r.custom ? b : (baseMemo[r.id]=b);
}

const R = [
 {id:"tropical",nom:"Tropical Sunrise",emoji:"🥭",c:["#ffd36e","#ff8a5b"],t:"cremeux",tags:["fruité","vitaminé"],desc:"Mangue, ananas et coco : des vacances dans un gobelet.",
  ing:[[1,"","banane",1],[100,"ml","jus d'orange",3],[100,"ml","lait de coco",3],[1,"c. à c.","jus de citron vert",3],[120,"g","mangue surgelée",5],[80,"g","ananas surgelé",5]],tip:"Ajoute la pulpe d'un fruit de la passion juste avant de servir."},
 {id:"berry",nom:"Berry Blast",emoji:"🫐",c:["#c8a2ff","#d6336c"],t:"epais",tags:["fruité","antioxydant"],desc:"Le classique fruits rouges, épais et acidulé.",
  ing:[[0.5,"","banane",1],[150,"ml","lait",3],[100,"g","yaourt grec",3],[1,"c. à s.","miel",4],[150,"g","fruits rouges surgelés",5]],tip:"Pour une version bowl, réduis le lait à 80 ml."},
 {id:"green",nom:"Green Detox",emoji:"🥬",c:["#c9f5a8","#4fc38a"],t:"leger",tags:["vert","léger"],desc:"Épinards, pomme et concombre. Frais et pas du tout amer.",
  ing:[[1,"","pomme verte en quartiers",1],[0.25,"","concombre",1],[40,"g","épinards frais",2],[3,"feuilles","menthe",2],[180,"ml","eau de coco",3],[1,"c. à c.","jus de citron",3],[60,"g","ananas surgelé",5]],tip:"Le gingembre frais (1 cm) lui donne un vrai coup de fouet."},
 {id:"pbj",nom:"Peanut Power",emoji:"🥜",c:["#f3c98b","#a8673a"],t:"epais",tags:["protéiné","post-sport"],desc:"Banane, beurre de cacahuète et cacao : un vrai goûter.",
  ing:[[1,"","banane mûre",1],[200,"ml","lait",3],[1.5,"c. à s.","beurre de cacahuète",4],[1,"c. à s.","cacao non sucré",4],[30,"g","flocons d'avoine",4],[4,"","glaçons",5]],tip:"Congèle la banane en rondelles la veille pour un effet milkshake."},
 {id:"fraise-banane",nom:"Fraise Banane",emoji:"🍓",c:["#ffc2c7","#ff6b7a"],t:"cremeux",tags:["fruité","enfants"],desc:"L'indémodable, doux et crémeux.",
  ing:[[1,"","banane",1],[150,"g","fraises fraîches",1],[150,"ml","lait",3],[80,"g","yaourt nature",3],[1,"c. à c.","sucre vanillé",4],[4,"","glaçons",5]],tip:"Remplace le lait par du jus de pomme pour une version plus fruitée."},
 {id:"cafe",nom:"Café Frappé Banane",emoji:"☕",c:["#e6c9a8","#8a5a3c"],t:"glace",tags:["énergie","petit-déj"],desc:"Ton café du matin version shakie glacé.",
  ing:[[120,"ml","café froid",3],[120,"ml","lait d'avoine",3],[1,"c. à s.","beurre d'amande",4],[1,"c. à c.","sirop d'érable",4],[1,"","banane surgelée",5],[3,"","glaçons",5]],tip:"Prépare le café la veille et garde-le au frigo."},
 {id:"pina",nom:"Piña Colada (sans alcool)",emoji:"🍍",c:["#fff6c2","#ffd166"],t:"slushy",tags:["fruité","été"],desc:"Ananas et coco, ambiance plage.",
  ing:[[150,"ml","lait de coco",3],[100,"ml","jus d'ananas",3],[1,"c. à s.","noix de coco râpée",4],[180,"g","ananas surgelé",5],[4,"","glaçons",5]],tip:"Une demi-banane rend le tout plus onctueux."},
 {id:"kiwi",nom:"Kiwi Zen",emoji:"🥝",c:["#d6f5a0","#7bc950"],t:"leger",tags:["vert","vitaminé"],desc:"Kiwi, poire et citron vert : acidulé et rafraîchissant.",
  ing:[[2,"","kiwis pelés",1],[1,"","poire",1],[30,"g","jeunes pousses d'épinard",2],[150,"ml","eau",3],[1,"c. à c.","jus de citron vert",3],[1,"c. à c.","graines de chia",4],[4,"","glaçons",5]],tip:"Laisse reposer 5 min : le chia épaissit le shakie."},
 {id:"choco-cerise",nom:"Forêt Noire",emoji:"🍒",c:["#ff9db0","#7a1f3d"],t:"epais",tags:["gourmand","antioxydant"],desc:"Cerise et chocolat, comme le gâteau.",
  ing:[[0.5,"","banane",1],[200,"ml","lait végétal au choix",3],[1,"c. à s.","cacao",4],[1,"c. à c.","miel",4],[150,"g","cerises dénoyautées surgelées",5]],tip:"Quelques copeaux de chocolat noir dessus, et c'est un dessert."},
 {id:"carotte",nom:"Carrot Cake",emoji:"🥕",c:["#ffcf99","#ff8c42"],t:"cremeux",tags:["épicé","petit-déj"],desc:"Carotte, cannelle et noix : le gâteau en version liquide.",
  ing:[[1,"","carotte moyenne en rondelles",1],[1,"","banane",1],[180,"ml","lait",3],[60,"g","yaourt grec",3],[1,"c. à c.","cannelle",4],[10,"g","noix",4],[1,"c. à c.","sirop d'érable",4],[3,"","glaçons",5]],tip:"Utilise MAX BLEND pour bien pulvériser la carotte crue."},
 {id:"peche",nom:"Pêche Melba",emoji:"🍑",c:["#ffd5b8","#ff9a76"],t:"cremeux",tags:["fruité","été"],desc:"Pêche et framboise, doux et parfumé.",
  ing:[[150,"ml","lait",3],[80,"g","yaourt vanille",3],[150,"g","pêches surgelées",5],[60,"g","framboises surgelées",5]],tip:"Une pincée de vanille en poudre sublime la pêche."},
 {id:"matcha",nom:"Matcha Coco",emoji:"🍵",c:["#dff2c8","#8db96a"],t:"glace",tags:["vert","énergie"],desc:"Thé matcha, banane et coco : un boost tout en douceur.",
  ing:[[1,"","banane",1],[30,"g","épinards",2],[200,"ml","lait de coco (boisson)",3],[1,"c. à c.","matcha",4],[1,"c. à c.","miel",4],[5,"","glaçons",5]],tip:"Le matcha contient de la caféine : plutôt le matin !"},
 {id:"pasteque",nom:"Pastèque Menthe",emoji:"🍉",c:["#ffc4c4","#ff4f62"],t:"slushy",tags:["léger","été"],desc:"Ultra désaltérant, presque un granité.",
  ing:[[300,"g","pastèque sans pépins",1],[5,"feuilles","menthe",2],[1,"c. à c.","jus de citron vert",3],[6,"","glaçons",5]],tip:"Pas besoin de liquide : la pastèque en a assez."},
 {id:"proteine-vanille",nom:"Vanilla Protein",emoji:"💪",c:["#f9f0d8","#d8b36a"],t:"cremeux",tags:["protéiné","post-sport"],desc:"Après la séance, simple et efficace.",
  ing:[[250,"ml","lait",3],[100,"g","fromage blanc",3],[1,"dose","protéine vanille",4],[20,"g","flocons d'avoine",4],[1,"","banane surgelée",5],[3,"","glaçons",5]],tip:"Mets la poudre après les liquides pour éviter les grumeaux."},
 {id:"orange-carotte",nom:"Sunshine ACE",emoji:"🍊",c:["#ffe08a","#ff9f43"],t:"leger",tags:["vitaminé","petit-déj"],desc:"Orange, carotte, citron : la vitamine C du matin.",
  ing:[[1,"","orange pelée",1],[1,"","carotte",1],[1,"cm","gingembre frais",1],[150,"ml","jus d'orange",3],[1,"c. à c.","jus de citron",3],[100,"g","mangue surgelée",5]],tip:"Retire bien la peau blanche de l'orange, elle est amère."},
 {id:"avocat",nom:"Avocat Velours",emoji:"🥑",c:["#e4f5cf","#6fae4f"],t:"epais",tags:["vert","gourmand"],desc:"Texture veloutée grâce à l'avocat, goût doux de banane.",
  ing:[[0.5,"","avocat",1],[1,"","banane",1],[30,"g","épinards",2],[200,"ml","lait végétal au choix",3],[1,"c. à c.","miel",4],[4,"","glaçons",5]],tip:"Un trait de citron vert garde la couleur bien verte."},
 {id:"myrtille-avoine",nom:"Overnight Myrtille",emoji:"🥣",c:["#c5d0ff","#6a7bd8"],t:"epais",tags:["petit-déj","rassasiant"],desc:"Un vrai petit-déjeuner complet à boire.",
  ing:[[1,"","banane",1],[200,"ml","lait",3],[60,"g","yaourt",3],[40,"g","flocons d'avoine",4],[1,"c. à c.","graines de lin",4],[100,"g","myrtilles surgelées",5]],tip:"Fais tremper l'avoine dans le lait 10 min avant pour une texture plus lisse."},
 {id:"framboise-citron",nom:"Lemon Raspberry",emoji:"🍋",c:["#fff6a6","#ff6f91"],t:"slushy",tags:["fruité","léger"],desc:"Acidulé et givré, plein de peps.",
  ing:[[0.5,"","banane",1],[150,"ml","eau",3],[100,"g","yaourt citron",3],[1,"c. à c.","zeste de citron",4],[150,"g","framboises surgelées",5],[4,"","glaçons",5]],tip:"Un filet de miel si tu le préfères moins acide."},
 {id:"pomme-tarte",nom:"Tarte aux Pommes",emoji:"🍏",c:["#f7e2b5","#d49a50"],t:"cremeux",tags:["épicé","gourmand"],desc:"Pomme, cannelle, avoine : le goût de la tarte de mamie.",
  ing:[[1,"","pomme en quartiers",1],[180,"ml","lait",3],[80,"g","yaourt vanille",3],[20,"g","flocons d'avoine",4],[1,"c. à c.","cannelle",4],[1,"c. à c.","sirop d'érable",4],[5,"","glaçons",5]],tip:"Une pincée de muscade et tu y es vraiment."},
 {id:"figue",nom:"Figue Amande",emoji:"🌰",c:["#e7c6d8","#9c5f86"],t:"cremeux",tags:["gourmand","automne"],desc:"Figues, amandes et miel, saveur d'automne.",
  ing:[[3,"","figues fraîches",1],[0.5,"","banane",1],[200,"ml","lait d'amande",3],[1,"c. à s.","purée d'amande",4],[1,"c. à c.","miel",4],[4,"","glaçons",5]],tip:"Hors saison, 4 figues sèches trempées 15 min font l'affaire."},

 {id:"vmojito",nom:"Virgin Mojito Givré",emoji:"🌿",c:["#e3ffd1","#7fd88a"],t:"slushy",tags:["léger","été"],desc:"Pomme, citron vert et menthe, façon granité.",
  ing:[[1,"","pomme verte",1],[8,"feuilles","menthe",2],[150,"ml","eau",3],[2,"c. à s.","jus de citron vert",3],[1,"c. à c.","sirop d'agave",4],[10,"","glaçons",5]],tip:"Sers avec une feuille de menthe et une rondelle de citron vert."},
 {id:"granite-fraise",nom:"Granité Fraise Basilic",emoji:"🍓",c:["#ffd0d6","#ff4d6d"],t:"slushy",tags:["fruité","été"],desc:"Fraise et basilic, croquant de glace.",
  ing:[[4,"feuilles","basilic",2],[100,"ml","eau",3],[1,"c. à s.","jus de citron",3],[1,"c. à s.","sucre",4],[200,"g","fraises surgelées",5],[4,"","glaçons",5]],tip:"Fais 3 PULSE au lieu du programme complet pour garder des cristaux."},
 {id:"limonade-framboise",nom:"Limonade Rose Glacée",emoji:"🍋",c:["#ffe3ec","#ff7aa8"],t:"slushy",tags:["léger","été"],desc:"Une limonade frappée, rose et pétillante de goût.",
  ing:[[1,"","citron pelé",1],[200,"ml","eau froide",3],[2,"c. à s.","sirop d'agave",4],[80,"g","framboises surgelées",5],[8,"","glaçons",5]],tip:"Filtre au chinois si tu veux zéro pépin."},
 {id:"the-peche",nom:"Thé Glacé Pêche",emoji:"🍑",c:["#ffe6c7","#f4a261"],t:"glace",tags:["léger","été"],desc:"Le thé glacé maison, en bien plus frais.",
  ing:[[1,"","pêche fraîche",1],[200,"ml","thé noir infusé et refroidi",3],[1,"c. à c.","miel",4],[6,"","glaçons",5]],tip:"Infuse le thé en double dose : la glace va le diluer."},
 {id:"lassi",nom:"Mango Lassi",emoji:"🥭",c:["#ffe9a8","#ffb627"],t:"cremeux",tags:["fruité","épicé"],desc:"Le classique indien, yaourt et mangue.",
  ing:[[150,"g","yaourt nature",3],[100,"ml","lait",3],[1,"pincée","cardamome",4],[1,"c. à c.","miel",4],[180,"g","mangue surgelée",5]],tip:"La cardamome, c'est le secret du lassi."},
 {id:"acai",nom:"Açaí Bowl",emoji:"🫐",c:["#b18bd6","#4b2a6b"],t:"epais",tags:["antioxydant","petit-déj"],desc:"Ultra épais, à manger à la cuillère.",
  ing:[[0.5,"","banane",1],[60,"ml","lait végétal au choix",3],[100,"g","purée d'açaí surgelée",5],[80,"g","myrtilles surgelées",5]],tip:"Arrête et racle les bords si ça bloque. Garnis de granola et fruits."},
 {id:"pitaya",nom:"Pitaya Rose",emoji:"🐉",c:["#ffb3e6","#e0218a"],t:"epais",tags:["fruité","antioxydant"],desc:"Un rose fluo naturel, doux et exotique.",
  ing:[[1,"","banane",1],[80,"ml","lait de coco",3],[100,"g","pitaya rose surgelée",5],[60,"g","mangue surgelée",5]],tip:"Parfait en bowl avec kiwi et noix de coco."},
 {id:"choco-banane",nom:"Choco Banane Avoine",emoji:"🍫",c:["#d9b38c","#5c3a21"],t:"epais",tags:["gourmand","petit-déj"],desc:"Le goûter chocolat qui cale jusqu'au soir.",
  ing:[[180,"ml","lait",3],[1,"c. à s.","cacao",4],[30,"g","flocons d'avoine",4],[1,"c. à c.","sirop d'érable",4],[1.5,"","banane surgelée",5]],tip:"Ajoute une pincée de sel : le chocolat ressort mieux."},
 {id:"golden",nom:"Golden Mango",emoji:"✨",c:["#fff1a8","#f9a825"],t:"cremeux",tags:["épicé","vitaminé"],desc:"Curcuma, gingembre et mangue, tout doré.",
  ing:[[1,"cm","gingembre frais",1],[200,"ml","lait de coco (boisson)",3],[0.5,"c. à c.","curcuma",4],[1,"pincée","poivre noir",4],[1,"c. à c.","miel",4],[150,"g","mangue surgelée",5]],tip:"Le poivre aide l'absorption du curcuma."},
 {id:"betterave",nom:"Betterave Boost",emoji:"🍎",c:["#ff9fb2","#9d0b45"],t:"leger",tags:["antioxydant","post-sport"],desc:"Betterave, pomme et framboise, couleur rubis.",
  ing:[[1,"","petite betterave cuite",1],[1,"","pomme",1],[180,"ml","jus de pomme",3],[1,"c. à c.","jus de citron",3],[80,"g","framboises surgelées",5]],tip:"Les betteraves cuites sous vide sont parfaites ici."},
 {id:"melon",nom:"Melon Menthe",emoji:"🍈",c:["#fff0c2","#ffb26b"],t:"leger",tags:["léger","été"],desc:"Melon bien mûr et menthe fraîche.",
  ing:[[300,"g","melon",1],[4,"feuilles","menthe",2],[50,"ml","eau",3],[5,"","glaçons",5]],tip:"Choisis un melon lourd et parfumé."},
 {id:"ananas-gingembre",nom:"Ananas Gingembre",emoji:"🍍",c:["#fff5b0","#f6c90e"],t:"leger",tags:["vitaminé","léger"],desc:"Piquant, frais et ultra vitaminé.",
  ing:[[200,"g","ananas frais",1],[2,"cm","gingembre",1],[150,"ml","eau de coco",3],[1,"c. à c.","jus de citron vert",3],[5,"","glaçons",5]],tip:"Retire bien le cœur fibreux de l'ananas."},
 {id:"pamplemousse",nom:"Pamplemousse Rose",emoji:"🍊",c:["#ffd1c1","#ff6f61"],t:"glace",tags:["léger","vitaminé"],desc:"Acidulé et rafraîchissant, version frappée.",
  ing:[[1,"","pamplemousse rose pelé",1],[3,"feuilles","menthe",2],[100,"ml","eau",3],[1,"c. à s.","miel",4],[8,"","glaçons",5]],tip:"Pèle à vif pour enlever toute la peau blanche amère."},
 {id:"cookie",nom:"Cookie Dough",emoji:"🍪",c:["#f1d6a8","#b07d48"],t:"epais",tags:["gourmand","protéiné"],desc:"Le goût de pâte à cookie, sans culpabiliser.",
  ing:[[200,"ml","lait",3],[1,"c. à s.","beurre de cajou",4],[2,"","dattes dénoyautées",4],[30,"g","flocons d'avoine",4],[1,"c. à s.","pépites de chocolat",4],[1,"","banane surgelée",5]],tip:"Garde quelques pépites pour le dessus."},
 {id:"tiramisu",nom:"Tiramisu",emoji:"☕",c:["#efe0cc","#7b4b2a"],t:"cremeux",tags:["gourmand","énergie"],desc:"Café, cacao et crème : le dessert italien à boire.",
  ing:[[0.5,"","banane",1],[100,"ml","café froid",3],[100,"ml","lait",3],[80,"g","fromage blanc",3],[1,"c. à c.","cacao",4],[1,"c. à c.","sucre vanillé",4],[4,"","glaçons",5]],tip:"Saupoudre de cacao au moment de servir."},
 {id:"snickers",nom:"Snickers Shake",emoji:"🥜",c:["#e0b98a","#6b3e1f"],t:"epais",tags:["gourmand","protéiné"],desc:"Caramel de dattes, cacahuète et chocolat.",
  ing:[[200,"ml","lait",3],[3,"","dattes Medjool",4],[1,"c. à s.","beurre de cacahuète",4],[1,"c. à s.","cacao",4],[1,"pincée","fleur de sel",4],[1,"","banane surgelée",5]],tip:"Fais tremper les dattes 10 min dans le lait si elles sont sèches."},
 {id:"pumpkin",nom:"Pumpkin Spice",emoji:"🎃",c:["#ffd09b","#e07a1f"],t:"cremeux",tags:["épicé","automne"],desc:"Potiron et épices, l'automne dans un verre.",
  ing:[[100,"g","purée de potiron",1],[0.5,"","banane",1],[200,"ml","lait",3],[1,"c. à c.","épices à pain d'épices",4],[1,"c. à s.","sirop d'érable",4],[4,"","glaçons",5]],tip:"La purée de potiron en conserve marche très bien."},
 {id:"chai",nom:"Chai Banane",emoji:"🫖",c:["#f0dcc0","#a26b3c"],t:"cremeux",tags:["épicé","automne"],desc:"Le thé chai épicé, en shakie réconfortant.",
  ing:[[1,"","banane",1],[200,"ml","thé chai infusé froid",3],[80,"g","yaourt grec",3],[1,"c. à c.","miel",4],[4,"","glaçons",5]],tip:"Infuse le chai dans du lait chaud la veille, puis refroidis."},
 {id:"abricot",nom:"Abricot Nectarine",emoji:"🍑",c:["#ffe0a3","#ff9e40"],t:"cremeux",tags:["fruité","été"],desc:"Les fruits d'été à noyau, tout en douceur.",
  ing:[[3,"","abricots dénoyautés",1],[1,"","nectarine",1],[150,"ml","lait végétal au choix",3],[60,"g","yaourt",3],[5,"","glaçons",5]],tip:"Plus les fruits sont mûrs, moins besoin de sucre."},
 {id:"raisin",nom:"Raisin Givré",emoji:"🍇",c:["#d7c4ff","#6d3fc0"],t:"slushy",tags:["fruité","enfants"],desc:"Le slushy violet que les enfants adorent.",
  ing:[[100,"ml","jus de raisin",3],[50,"ml","eau",3],[200,"g","raisins surgelés",5],[3,"","glaçons",5]],tip:"Congèle les grains de raisin à plat sur une plaque."},
 {id:"cranberry",nom:"Cranberry d'Hiver",emoji:"🍒",c:["#ffc1cc","#b5173b"],t:"leger",tags:["antioxydant","automne"],desc:"Orange et cranberry, acidulé et vif.",
  ing:[[1,"","orange pelée",1],[150,"ml","jus de cranberry",3],[1,"c. à c.","miel",4],[80,"g","cranberries surgelées",5],[3,"","glaçons",5]],tip:"Ajoute une pincée de cannelle pour un côté Noël."},
 {id:"clementine",nom:"Granité Clémentine",emoji:"🍊",c:["#ffe0b0","#ff8c1a"],t:"slushy",tags:["vitaminé","enfants"],desc:"Le granité d'hiver plein de vitamines.",
  ing:[[3,"","clémentines pelées",1],[50,"ml","eau",3],[1,"c. à c.","miel",4],[10,"","glaçons",5]],tip:"Sers tout de suite, avant que la glace ne fonde."},
 {id:"datte",nom:"Banane Datte Cannelle",emoji:"🌴",c:["#f4dfc0","#9b6a3d"],t:"epais",tags:["rassasiant","petit-déj"],desc:"Naturellement sucré, épais comme un milkshake.",
  ing:[[220,"ml","lait",3],[3,"","dattes",4],[1,"c. à c.","cannelle",4],[1,"c. à s.","purée d'amande",4],[1.5,"","banane surgelée",5]],tip:"Les dattes Medjool sont les plus moelleuses."},
 {id:"cassis",nom:"Cassis Vanille",emoji:"🫐",c:["#e0b6f0","#5a1a6e"],t:"cremeux",tags:["antioxydant","fruité"],desc:"Le cassis acidulé adouci par la vanille.",
  ing:[[0.5,"","banane",1],[150,"ml","lait",3],[100,"g","yaourt vanille",3],[120,"g","cassis surgelé",5]],tip:"Ajoute du miel si ton cassis est très acide."},
 {id:"mure",nom:"Mûre Pomme",emoji:"🍎",c:["#d9a7c7","#5e1f4d"],t:"cremeux",tags:["fruité","automne"],desc:"Comme une crumble mûre-pomme, en verre.",
  ing:[[1,"","pomme",1],[150,"ml","jus de pomme",3],[60,"g","yaourt",3],[130,"g","mûres surgelées",5]],tip:"Une cuillère de flocons d'avoine pour le côté crumble."},
 {id:"green-trop",nom:"Green Tropical",emoji:"🌴",c:["#eafbb0","#5bbf5b"],t:"leger",tags:["vert","vitaminé"],desc:"Tout vert mais goût 100 % tropical.",
  ing:[[40,"g","épinards",2],[200,"ml","eau de coco",3],[100,"g","ananas surgelé",5],[80,"g","mangue surgelée",5]],tip:"Personne ne sentira les épinards, promis."},
 {id:"kale",nom:"Kale Power",emoji:"🥬",c:["#cfeec0","#2e8b57"],t:"leger",tags:["vert","léger"],desc:"Le shakie vert costaud, plein de fibres.",
  ing:[[1,"","pomme",1],[0.5,"","banane",1],[30,"g","chou kale sans tiges",2],[200,"ml","eau",3],[1,"c. à s.","jus de citron",3],[1,"c. à c.","graines de chanvre",4],[4,"","glaçons",5]],tip:"Retire bien les côtes du kale ; MAX BLEND si ça reste filandreux."},
 {id:"concombre-melon",nom:"Concombre Melon Lime",emoji:"🥒",c:["#e4fbd3","#8fd16a"],t:"glace",tags:["léger","été"],desc:"Le plus rafraîchissant de tous, en pleine canicule.",
  ing:[[200,"g","melon miel",1],[0.5,"","concombre",1],[100,"ml","eau de coco",3],[1,"c. à s.","jus de citron vert",3],[6,"","glaçons",5]],tip:"Mets le gobelet 10 min au congélateur avant."},
 {id:"rhubarbe",nom:"Fraise Rhubarbe",emoji:"🍓",c:["#ffd1dc","#e8476b"],t:"cremeux",tags:["fruité","printemps"],desc:"L'acidité de la rhubarbe, la douceur de la fraise.",
  ing:[[80,"g","compote de rhubarbe",1],[150,"ml","lait",3],[80,"g","yaourt",3],[1,"c. à s.","miel",4],[150,"g","fraises surgelées",5]],tip:"Ne mets jamais de rhubarbe crue : toujours cuite."},
 {id:"coco-framboise",nom:"Coco Framboise",emoji:"🥥",c:["#ffe4ee","#ff5c8a"],t:"cremeux",tags:["fruité","gourmand"],desc:"Douceur coco et framboise acidulée.",
  ing:[[0.5,"","banane",1],[200,"ml","lait de coco (boisson)",3],[1,"c. à s.","noix de coco râpée",4],[150,"g","framboises surgelées",5]],tip:"Fais griller la coco râpée à la poêle pour le dessus."},
 {id:"banana-bread",nom:"Banana Bread",emoji:"🍞",c:["#f3dfb6","#a8743c"],t:"epais",tags:["gourmand","rassasiant"],desc:"Le gâteau à la banane, version shake.",
  ing:[[200,"ml","lait",3],[30,"g","flocons d'avoine",4],[10,"g","noix de pécan",4],[1,"c. à c.","cannelle",4],[1,"c. à c.","sirop d'érable",4],[1.5,"","banane surgelée",5]],tip:"Plus la banane est tachetée, plus c'est bon."},
 {id:"cheesecake",nom:"Strawberry Cheesecake",emoji:"🍰",c:["#ffe0e6","#f25c78"],t:"epais",tags:["gourmand","protéiné"],desc:"Fraise, fromage frais et biscuit.",
  ing:[[150,"ml","lait",3],[100,"g","fromage frais type cream cheese",3],[1,"","biscuit sablé",4],[1,"c. à c.","sucre vanillé",4],[180,"g","fraises surgelées",5]],tip:"Émiette un biscuit sur le dessus pour le croquant."},
 {id:"mint-choc",nom:"Mint Choc Chip",emoji:"🌱",c:["#d4f5dc","#3fae6a"],t:"epais",tags:["gourmand","vert"],desc:"Menthe-chocolat, comme la glace.",
  ing:[[30,"g","épinards",2],[6,"feuilles","menthe",2],[180,"ml","lait",3],[1,"c. à s.","pépites de chocolat noir",4],[1.5,"","banane surgelée",5]],tip:"Ajoute les pépites à la fin avec 2 PULSE pour garder des morceaux."},
 {id:"papaye",nom:"Papaye Lime",emoji:"🧡",c:["#ffd9b0","#ff8243"],t:"leger",tags:["vitaminé","fruité"],desc:"Papaye fondante et citron vert.",
  ing:[[200,"g","papaye",1],[150,"ml","jus d'orange",3],[1,"c. à s.","jus de citron vert",3],[5,"","glaçons",5]],tip:"Retire bien toutes les graines noires."},
 {id:"grenade",nom:"Grenade Gingembre",emoji:"🔴",c:["#ffc4cf","#c1121f"],t:"glace",tags:["antioxydant","léger"],desc:"Rubis, piquant et glacé.",
  ing:[[80,"g","grains de grenade",1],[1,"cm","gingembre",1],[150,"ml","jus de grenade",3],[50,"ml","eau",3],[1,"c. à c.","miel",4],[6,"","glaçons",5]],tip:"Filtre si tu n'aimes pas les petits pépins."},
 {id:"litchi",nom:"Litchi Rose",emoji:"🌸",c:["#fff0f4","#ffa3c4"],t:"slushy",tags:["fruité","été"],desc:"Litchi, rose et framboise, très parfumé.",
  ing:[[10,"","litchis pelés",1],[100,"ml","eau de coco",3],[1,"c. à c.","eau de rose",3],[60,"g","framboises surgelées",5],[8,"","glaçons",5]],tip:"Les litchis en conserve marchent aussi (égouttés)."},
 {id:"mangue-chili",nom:"Mango Chili",emoji:"🌶️",c:["#ffe08a","#ff5e3a"],t:"glace",tags:["épicé","fruité"],desc:"Mangue glacée avec une pointe de piment.",
  ing:[[150,"ml","jus d'orange",3],[1,"c. à s.","jus de citron vert",3],[1,"pincée","piment d'Espelette",4],[150,"g","mangue surgelée",5],[4,"","glaçons",5]],tip:"Givre le bord du verre avec sel + piment + sucre."},
 {id:"cerise-amande",nom:"Cerise Amande",emoji:"🍒",c:["#ffc6d0","#a4133c"],t:"cremeux",tags:["fruité","gourmand"],desc:"Le duo cerise-amande façon Bakewell.",
  ing:[[200,"ml","lait d'amande",3],[60,"g","yaourt",3],[1,"c. à s.","purée d'amande",4],[2,"gouttes","extrait d'amande amère",4],[150,"g","cerises surgelées",5]],tip:"Pas plus de 2 gouttes d'extrait, c'est puissant."},
 {id:"poire-vanille",nom:"Poire Vanille Épices",emoji:"🍐",c:["#f5f0c8","#c9b458"],t:"cremeux",tags:["épicé","automne"],desc:"Poire fondante, vanille et muscade.",
  ing:[[1.5,"","poire mûre",1],[180,"ml","lait",3],[60,"g","yaourt vanille",3],[1,"pincée","cannelle",4],[1,"pincée","muscade",4],[4,"","glaçons",5]],tip:"Une poire bien mûre = zéro sucre ajouté."},
 {id:"kids",nom:"Banane Myrtille Kids",emoji:"🧸",c:["#d6dcff","#6c7ae0"],t:"cremeux",tags:["enfants","fruité"],desc:"Doux, violet et sans sucre ajouté.",
  ing:[[1,"","banane",1],[200,"ml","lait",3],[60,"g","petit-suisse ou yaourt",3],[100,"g","myrtilles surgelées",5]],tip:"Sers avec une paille rigolote, succès garanti."},

 /* ---- Péi & nouveautés ---- */
 {id:"letchi-coco",nom:"Letchi Coco Péi",emoji:"🌸",c:["#fff3f0","#f7b2b7"],t:"cremeux",tags:["péi","fruité"],desc:"Letchis de saison et lait de coco, le goût des fêtes à La Réunion.",
  ing:[[12,"","letchis pelés",1],[150,"ml","lait de coco",3],[50,"ml","eau",3],[1,"c. à c.","jus de citron vert",3],[6,"","glaçons",5]],tip:"Retire bien tous les noyaux, ils abîmeraient la lame."},
 {id:"passion-mangue",nom:"Mangue Passion",emoji:"🥭",c:["#ffe27a","#ff9f1c"],t:"cremeux",tags:["péi","fruité"],desc:"Mangue et fruit de la passion, acidulé et ensoleillé.",
  ing:[[2,"","fruits de la passion (pulpe)",1],[150,"ml","jus d'orange",3],[80,"g","yaourt nature",3],[180,"g","mangue surgelée",5]],tip:"Passe la pulpe de passion au tamis si tu n'aimes pas les graines."},
 {id:"goyavier",nom:"Goyavier Givré",emoji:"🔴",c:["#ffc2c2","#c9184a"],t:"slushy",tags:["péi","antioxydant"],desc:"Le petit fruit rouge des hauts, en granité.",
  ing:[[150,"g","goyaviers",1],[150,"ml","eau",3],[1,"c. à s.","sirop d'agave",4],[8,"","glaçons",5]],tip:"Filtre au chinois : les goyaviers ont plein de petites graines."},
 {id:"carambole",nom:"Carambole Ananas",emoji:"⭐",c:["#fff7b0","#e9c46a"],t:"leger",tags:["péi","léger"],desc:"Carambole juteuse et ananas, ultra rafraîchissant.",
  ing:[[1,"","carambole",1],[150,"g","ananas frais",1],[150,"ml","eau de coco",3],[5,"","glaçons",5]],tip:"Garde une tranche en étoile pour décorer le verre."},
 {id:"corossol",nom:"Corossol Velours",emoji:"🤍",c:["#fbfbf2","#cfe3bd"],t:"cremeux",tags:["péi","gourmand"],desc:"La chair douce et parfumée du corossol, façon milk-shake.",
  ing:[[150,"g","pulpe de corossol",1],[150,"ml","lait",3],[1,"c. à c.","sucre vanillé",4],[1,"pincée","muscade",4],[5,"","glaçons",5]],tip:"Retire toutes les graines noires du corossol."},
 {id:"papaye-passion",nom:"Papaye Passion",emoji:"🧡",c:["#ffd3a5","#fd6f3c"],t:"leger",tags:["péi","vitaminé"],desc:"Papaye fondante relevée au fruit de la passion.",
  ing:[[200,"g","papaye",1],[2,"","fruits de la passion (pulpe)",1],[150,"ml","jus d'orange",3],[5,"","glaçons",5]],tip:"Une papaye bien orange et souple est parfaite."},
 {id:"banane-vanille",nom:"Banane Vanille Bourbon",emoji:"🍦",c:["#fff4d6","#e9c46a"],t:"epais",tags:["péi","gourmand"],desc:"Banane et vraie vanille Bourbon, comme une glace.",
  ing:[[220,"ml","lait",3],[0.25,"","gousse de vanille (grains)",4],[1,"c. à c.","miel",4],[2,"","bananes surgelées",5]],tip:"Gratte les grains de la gousse, garde la gousse pour parfumer du sucre."},
 {id:"tamarin",nom:"Tamarin Gingembre",emoji:"🟤",c:["#e8c9a0","#8b5a2b"],t:"glace",tags:["péi","épicé"],desc:"Acidulé, sucré et piquant, très désaltérant.",
  ing:[[1,"cm","gingembre",1],[200,"ml","eau",3],[30,"g","pâte de tamarin",4],[1,"c. à s.","sucre",4],[8,"","glaçons",5]],tip:"Dilue la pâte de tamarin dans un peu d'eau tiède avant."},
 {id:"victoria-coco",nom:"Victoria Coco Givré",emoji:"🍍",c:["#fff6c4","#f4d35e"],t:"slushy",tags:["péi","été"],desc:"Ananas Victoria et coco en granité.",
  ing:[[200,"g","ananas frais",1],[100,"ml","lait de coco",3],[1,"c. à c.","jus de citron vert",3],[10,"","glaçons",5]],tip:"L'ananas Victoria est plus sucré : pas besoin de sucre."},
 {id:"citron-gingembre",nom:"Citron Vert Gingembre Givré",emoji:"🍋",c:["#f1ffd0","#a7d948"],t:"slushy",tags:["péi","léger"],desc:"Une citronnade givrée qui pique un peu.",
  ing:[[2,"","citrons verts pelés",1],[1,"cm","gingembre",1],[200,"ml","eau",3],[2,"c. à s.","sucre",4],[10,"","glaçons",5]],tip:"Pèle les citrons à vif, la peau donne de l'amertume."},
 {id:"mangue-letchi",nom:"Mangue Letchi",emoji:"🥭",c:["#fff0c9","#ffb347"],t:"leger",tags:["péi","fruité"],desc:"Les deux stars de l'été austral réunies.",
  ing:[[8,"","letchis pelés",1],[100,"ml","eau de coco",3],[150,"g","mangue surgelée",5]],tip:"Congèle tes mangues en dés quand c'est la pleine saison."},
 {id:"bounty",nom:"Bounty Shake",emoji:"🥥",c:["#f5ebe0","#6f4e37"],t:"epais",tags:["gourmand","péi"],desc:"Coco et chocolat, comme la barre.",
  ing:[[150,"ml","lait de coco",3],[50,"ml","lait",3],[1,"c. à s.","cacao",4],[1,"c. à s.","noix de coco râpée",4],[1.5,"","banane surgelée",5]],tip:"Ajoute la coco râpée sur le dessus pour le croquant."},
 {id:"fraise-kiwi",nom:"Fraise Kiwi",emoji:"🥝",c:["#ffd6d6","#e85d75"],t:"leger",tags:["fruité","vitaminé"],desc:"Le duo acidulé plein de vitamine C.",
  ing:[[2,"","kiwis pelés",1],[150,"g","fraises fraîches",1],[150,"ml","jus de pomme",3],[4,"","glaçons",5]],tip:"Ne mixe pas trop longtemps : les graines de kiwi deviennent amères."},
 {id:"orange-banane",nom:"Orange Banane",emoji:"🍊",c:["#ffe8b0","#ffa94d"],t:"cremeux",tags:["petit-déj","enfants"],desc:"Le classique du matin, simple et efficace.",
  ing:[[1,"","banane",1],[200,"ml","jus d'orange",3],[60,"g","yaourt nature",3],[4,"","glaçons",5]],tip:"Avec du jus pressé maison c'est encore meilleur."},
 {id:"raita",nom:"Concombre Menthe Yaourt",emoji:"🥒",c:["#eefbe6","#a3d98b"],t:"cremeux",tags:["léger","vert"],desc:"Façon lassi salé, très frais par temps chaud.",
  ing:[[0.5,"","concombre",1],[6,"feuilles","menthe",2],[150,"g","yaourt nature",3],[100,"ml","eau",3],[1,"pincée","sel",4],[5,"","glaçons",5]],tip:"Une pincée de cumin le rend encore plus parfumé."},
 {id:"blue-chia",nom:"Blue Chia",emoji:"🫐",c:["#cdd5ff","#3a4cc0"],t:"epais",tags:["antioxydant","rassasiant"],desc:"Myrtilles et chia, épais et rassasiant.",
  ing:[[1,"","banane",1],[200,"ml","lait végétal au choix",3],[1,"c. à s.","graines de chia",4],[120,"g","myrtilles surgelées",5]],tip:"Laisse reposer 5 min, il épaissit encore."},
 {id:"sunset",nom:"Sunset Framboise Mangue",emoji:"🌅",c:["#ffd6a5","#ff5d8f"],t:"cremeux",tags:["fruité","été"],desc:"Mangue et framboise, couleur coucher de soleil.",
  ing:[[150,"ml","jus d'orange",3],[60,"g","yaourt nature",3],[100,"g","mangue surgelée",5],[80,"g","framboises surgelées",5]],tip:"Verse en deux couches pour un effet dégradé."},
 {id:"peche-gingembre",nom:"Pêche Gingembre Glacé",emoji:"🍑",c:["#ffe3c4","#f79d65"],t:"glace",tags:["épicé","léger"],desc:"Pêche juteuse et pointe de gingembre.",
  ing:[[1,"","pêche fraîche",1],[1,"cm","gingembre",1],[150,"ml","eau de coco",3],[1,"c. à c.","miel",4],[6,"","glaçons",5]],tip:"Garde la peau de la pêche, elle donne de la couleur."},
 {id:"ananas-menthe",nom:"Ananas Menthe Slush",emoji:"🍍",c:["#fbffc7","#c6e05a"],t:"slushy",tags:["léger","été"],desc:"Granité d'ananas à la menthe fraîche.",
  ing:[[6,"feuilles","menthe",2],[100,"ml","eau",3],[1,"c. à c.","jus de citron vert",3],[200,"g","ananas surgelé",5],[4,"","glaçons",5]],tip:"Sers dans un verre passé au congélateur."},
 {id:"cerise-coco",nom:"Cerise Coco",emoji:"🍒",c:["#ffd1dc","#b5174a"],t:"cremeux",tags:["fruité","gourmand"],desc:"Cerises et coco, doux et fruité.",
  ing:[[200,"ml","lait de coco (boisson)",3],[1,"c. à c.","miel",4],[150,"g","cerises surgelées",5],[0.5,"","banane surgelée",5]],tip:"Un peu de cacao en plus et c'est un dessert."},
 {id:"pbj-fraise",nom:"Peanut Butter Jelly",emoji:"🥪",c:["#ffd0c8","#c0485e"],t:"epais",tags:["protéiné","gourmand"],desc:"Fraise et beurre de cacahuète, le goûter américain.",
  ing:[[180,"ml","lait",3],[1,"c. à s.","beurre de cacahuète",4],[150,"g","fraises surgelées",5],[0.5,"","banane surgelée",5]],tip:"Une pincée de sel fait ressortir le goût cacahuète."},
 {id:"proteine-choco",nom:"Chocolate Protein",emoji:"🍫",c:["#e2c8ae","#5c3a21"],t:"cremeux",tags:["protéiné","post-sport"],desc:"Le shake chocolat d'après séance.",
  ing:[[250,"ml","lait",3],[1,"dose","protéine chocolat",4],[1,"c. à s.","cacao",4],[1,"","banane surgelée",5],[3,"","glaçons",5]],tip:"Mets la poudre après les liquides pour éviter les grumeaux."},
 {id:"moka",nom:"Moka Avoine",emoji:"☕",c:["#e8d2bb","#6b4226"],t:"epais",tags:["énergie","petit-déj"],desc:"Café, cacao et avoine : petit-déj complet.",
  ing:[[120,"ml","café froid",3],[120,"ml","lait",3],[30,"g","flocons d'avoine",4],[1,"c. à c.","cacao",4],[1,"","banane surgelée",5]],tip:"Parfait à emporter dans le gobelet avec son couvercle."},
 {id:"vert-poire",nom:"Vert Poire Gingembre",emoji:"🍐",c:["#e9f7c9","#86c06c"],t:"leger",tags:["vert","léger"],desc:"Poire douce, épinards et gingembre.",
  ing:[[1,"","poire",1],[1,"cm","gingembre",1],[40,"g","épinards",2],[200,"ml","eau",3],[1,"c. à c.","jus de citron",3],[4,"","glaçons",5]],tip:"Une poire bien mûre masque totalement les épinards."},
 {id:"abricot-amande",nom:"Abricot Amande",emoji:"🍑",c:["#ffe6b8","#f2994a"],t:"cremeux",tags:["fruité","gourmand"],desc:"Abricot et amande, le duo pâtissier.",
  ing:[[4,"","abricots dénoyautés",1],[200,"ml","lait d'amande",3],[1,"c. à s.","purée d'amande",4],[1,"c. à c.","miel",4],[5,"","glaçons",5]],tip:"Hors saison, utilise des abricots secs trempés."},
 {id:"melon-fraise",nom:"Melon Fraise",emoji:"🍈",c:["#ffe9d6","#ff8f7a"],t:"leger",tags:["été","fruité"],desc:"Melon et fraise, l'été en version légère.",
  ing:[[200,"g","melon",1],[100,"g","fraises fraîches",1],[50,"ml","eau",3],[5,"","glaçons",5]],tip:"Pas de sucre : les fruits suffisent."},
 {id:"pasteque-fraise",nom:"Pastèque Fraise Slush",emoji:"🍉",c:["#ffd0d0","#ff4060"],t:"slushy",tags:["été","enfants"],desc:"Le slush rouge préféré des enfants.",
  ing:[[250,"g","pastèque",1],[1,"c. à c.","jus de citron vert",3],[100,"g","fraises surgelées",5],[4,"","glaçons",5]],tip:"Retire les pépins noirs de la pastèque."},
 {id:"mangue-chia",nom:"Mangue Coco Chia",emoji:"🥭",c:["#fff0b8","#ffb000"],t:"epais",tags:["petit-déj","rassasiant"],desc:"Façon pudding de chia mangue-coco.",
  ing:[[150,"ml","lait de coco (boisson)",3],[1,"c. à s.","graines de chia",4],[180,"g","mangue surgelée",5],[0.5,"","banane surgelée",5]],tip:"Prépare-le la veille, il sera encore plus épais."},
 {id:"rouge-avoine",nom:"Fruits Rouges Avoine",emoji:"🍓",c:["#f6c6d4","#b3245a"],t:"epais",tags:["petit-déj","antioxydant"],desc:"Fruits rouges, yaourt et avoine pour bien démarrer.",
  ing:[[200,"ml","lait",3],[60,"g","yaourt nature",3],[30,"g","flocons d'avoine",4],[1,"c. à c.","miel",4],[150,"g","fruits rouges surgelés",5]],tip:"Ajoute une poignée de granola sur le dessus."},
 {id:"kiwi-banane",nom:"Kiwi Banane",emoji:"🥝",c:["#eef8c8","#8cc63f"],t:"cremeux",tags:["vitaminé","enfants"],desc:"Doux et un peu acidulé, très vert.",
  ing:[[2,"","kiwis pelés",1],[1,"","banane",1],[150,"ml","jus de pomme",3],[60,"g","yaourt nature",3],[4,"","glaçons",5]],tip:"Utilise des kiwis bien mûrs, moins acides."},
 {id:"pomme-carotte",nom:"Pomme Carotte Gingembre",emoji:"🥕",c:["#ffe2b8","#ff8c32"],t:"leger",tags:["vitaminé","léger"],desc:"Le jus vitaminé version shakie.",
  ing:[[1,"","pomme",1],[1,"","carotte",1],[1,"cm","gingembre",1],[200,"ml","jus de pomme",3],[4,"","glaçons",5]],tip:"MAX BLEND si la carotte reste en morceaux."},
 {id:"lemon-blue",nom:"Lemon Blueberry",emoji:"🍋",c:["#e6e9ff","#5f6fd6"],t:"cremeux",tags:["fruité","antioxydant"],desc:"Myrtille et zeste de citron, façon muffin.",
  ing:[[0.5,"","banane",1],[150,"ml","lait",3],[80,"g","yaourt nature",3],[1,"c. à c.","zeste de citron",4],[120,"g","myrtilles surgelées",5]],tip:"Zeste uniquement la partie jaune du citron."},
 {id:"cranberry-pomme",nom:"Cranberry Pomme Glacé",emoji:"🍎",c:["#ffd0d6","#c9184a"],t:"glace",tags:["léger","automne"],desc:"Acidulé et frais, tout simple.",
  ing:[[1,"","pomme",1],[150,"ml","jus de cranberry",3],[50,"ml","eau",3],[6,"","glaçons",5]],tip:"Une pomme rouge pour une jolie couleur."},
 {id:"cafe-coco",nom:"Café Coco Glacé",emoji:"☕",c:["#efe2d0","#7a5236"],t:"glace",tags:["énergie","été"],desc:"Café frappé au lait de coco.",
  ing:[[150,"ml","café froid",3],[100,"ml","lait de coco",3],[1,"c. à c.","sucre",4],[8,"","glaçons",5]],tip:"Fais des glaçons de café pour ne pas diluer."},
 {id:"the-mangue",nom:"Thé Glacé Mangue",emoji:"🥭",c:["#fff2c2","#f2b134"],t:"glace",tags:["léger","été"],desc:"Thé vert et mangue, frais et parfumé.",
  ing:[[200,"ml","thé vert infusé froid",3],[1,"c. à c.","miel",4],[120,"g","mangue surgelée",5],[4,"","glaçons",5]],tip:"N'infuse pas le thé vert plus de 3 min, il devient amer."},
 {id:"popeye",nom:"Popeye Shake",emoji:"💚",c:["#dff5c8","#4e9a3e"],t:"epais",tags:["vert","protéiné"],desc:"Épinards, banane et cacahuète : de la force !",
  ing:[[40,"g","épinards",2],[200,"ml","lait",3],[1,"c. à s.","beurre de cacahuète",4],[1.5,"","banane surgelée",5]],tip:"On ne sent pas du tout les épinards, promis."},
 {id:"dragon-trop",nom:"Dragon Tropical",emoji:"🐉",c:["#ffc6ec","#d0006f"],t:"slushy",tags:["fruité","été"],desc:"Pitaya et ananas givrés, rose fluo.",
  ing:[[100,"ml","eau de coco",3],[100,"g","pitaya rose surgelée",5],[100,"g","ananas surgelé",5],[3,"","glaçons",5]],tip:"Spectaculaire en verre transparent."},
 {id:"raisin-pomme",nom:"Raisin Pomme",emoji:"🍇",c:["#e9dcff","#8a5cd6"],t:"leger",tags:["enfants","fruité"],desc:"Doux et fruité, sans sucre ajouté.",
  ing:[[150,"g","raisin",1],[1,"","pomme",1],[100,"ml","eau",3],[5,"","glaçons",5]],tip:"Du raisin sans pépins, c'est plus simple."},
 {id:"pain-epices",nom:"Pain d'Épices",emoji:"🎄",c:["#f3dcc0","#a0612b"],t:"cremeux",tags:["épicé","gourmand"],desc:"Miel et épices, l'ambiance de Noël.",
  ing:[[1,"","banane",1],[200,"ml","lait",3],[1,"c. à c.","épices à pain d'épices",4],[1,"c. à s.","miel",4],[20,"g","flocons d'avoine",4],[4,"","glaçons",5]],tip:"Émiette un morceau de pain d'épices dessus."},
 {id:"clementine-carotte",nom:"Clémentine Carotte",emoji:"🍊",c:["#ffe4c2","#ff8a1f"],t:"leger",tags:["vitaminé","enfants"],desc:"Orange vif, doux et vitaminé.",
  ing:[[3,"","clémentines pelées",1],[1,"","carotte",1],[100,"ml","jus d'orange",3],[5,"","glaçons",5]],tip:"Coupe la carotte en rondelles fines."},
 {id:"cassis-pomme",nom:"Cassis Pomme Slush",emoji:"🫐",c:["#ead0f5","#6a1b7a"],t:"slushy",tags:["antioxydant","enfants"],desc:"Un granité violet acidulé.",
  ing:[[150,"ml","jus de pomme",3],[120,"g","cassis surgelé",5],[6,"","glaçons",5]],tip:"Un peu de miel si c'est trop acide."},
 {id:"mure-vanille",nom:"Mûre Banane Vanille",emoji:"🫐",c:["#e5c6dc","#5e1f4d"],t:"epais",tags:["antioxydant","gourmand"],desc:"Mûres et vanille, épais et gourmand.",
  ing:[[180,"ml","lait",3],[60,"g","yaourt vanille",3],[130,"g","mûres surgelées",5],[1,"","banane surgelée",5]],tip:"Parfait en bowl avec des flocons d'avoine."},
 {id:"avocat-mangue",nom:"Avocat Mangue",emoji:"🥑",c:["#f1f7c4","#9cbf3b"],t:"cremeux",tags:["vert","fruité"],desc:"Avocat crémeux et mangue sucrée.",
  ing:[[0.5,"","avocat",1],[200,"ml","jus d'orange",3],[150,"g","mangue surgelée",5]],tip:"Un avocat bien mûr donne une texture de crème."},
 {id:"matcha-mangue",nom:"Matcha Mangue",emoji:"🍵",c:["#eef5c8","#9bbf4a"],t:"cremeux",tags:["énergie","vert"],desc:"Matcha et mangue, un mariage étonnant.",
  ing:[[200,"ml","lait végétal au choix",3],[1,"c. à c.","matcha",4],[1,"c. à c.","miel",4],[150,"g","mangue surgelée",5]],tip:"Le matcha contient de la caféine : plutôt le matin."},
 {id:"golden-banane",nom:"Golden Banane",emoji:"✨",c:["#fff3c0","#f2b705"],t:"cremeux",tags:["épicé","petit-déj"],desc:"Lait d'or à la banane, doux et épicé.",
  ing:[[1,"","banane",1],[200,"ml","lait",3],[0.5,"c. à c.","curcuma",4],[1,"pincée","cannelle",4],[1,"c. à c.","miel",4],[4,"","glaçons",5]],tip:"Le safran péi (curcuma frais) marche aussi : 1 cm."},
 {id:"tropical-bowl",nom:"Tropical Bowl",emoji:"🌺",c:["#fff0a8","#ff9f43"],t:"epais",tags:["petit-déj","péi"],desc:"Le bowl tropical à garnir de fruits frais.",
  ing:[[60,"ml","lait de coco",3],[120,"g","ananas surgelé",5],[1,"","banane surgelée",5],[80,"g","mangue surgelée",5]],tip:"Arrête et racle les bords si ça bloque, c'est très épais."},
 {id:"fraise-mojito",nom:"Fraise Mojito",emoji:"🍓",c:["#ffd6dc","#e63958"],t:"glace",tags:["été","léger"],desc:"Fraise, menthe et citron vert sur glace.",
  ing:[[150,"g","fraises fraîches",1],[6,"feuilles","menthe",2],[150,"ml","eau",3],[1,"c. à s.","jus de citron vert",3],[1,"c. à c.","sirop d'agave",4],[6,"","glaçons",5]],tip:"Décore avec une fraise coupée sur le bord du verre."},
 {id:"belle-helene",nom:"Poire Belle-Hélène",emoji:"🍐",c:["#efe6d0","#6b4a2e"],t:"cremeux",tags:["gourmand","automne"],desc:"Poire et chocolat, le dessert classique.",
  ing:[[1,"","poire mûre",1],[200,"ml","lait",3],[1,"c. à s.","cacao",4],[1,"c. à c.","sucre vanillé",4],[5,"","glaçons",5]],tip:"Une poire très mûre suffit à sucrer."},
 {id:"grenade-framboise",nom:"Grenade Framboise",emoji:"🔴",c:["#ffd0da","#b8003b"],t:"slushy",tags:["antioxydant","été"],desc:"Un granité rubis plein d'antioxydants.",
  ing:[[150,"ml","jus de grenade",3],[120,"g","framboises surgelées",5],[6,"","glaçons",5]],tip:"Filtre si tu n'aimes pas les pépins de framboise."},
 {id:"rocket",nom:"Morning Rocket",emoji:"🚀",c:["#f0d9b5","#7a4b26"],t:"epais",tags:["énergie","protéiné"],desc:"Café, banane et cacahuète pour décoller.",
  ing:[[100,"ml","café froid",3],[150,"ml","lait",3],[1,"c. à s.","beurre de cacahuète",4],[1,"","banane surgelée",5]],tip:"Remplace le café par du lait pour une version sans caféine."},

 /* ---- Laits végétaux ---- */
 {id:"veg-latte",nom:"Iced Latte Végétal",emoji:"☕",c:["#efe2d0","#8a5a3c"],t:"glace",tags:["énergie","été"],desc:"Café glacé avec le lait végétal de ton choix.",
  ing:[[120,"ml","café froid",3],[150,"ml","lait végétal au choix",3],[1,"c. à c.","sirop d'érable",4],[8,"","glaçons",5]],tip:"Avoine pour le côté crémeux, amande pour la légèreté."},
 {id:"veg-matcha",nom:"Iced Matcha Végétal",emoji:"🍵",c:["#e6f3cf","#7fb24a"],t:"glace",tags:["vert","énergie"],desc:"Le matcha latte glacé, version végétale.",
  ing:[[220,"ml","lait végétal au choix",3],[1,"c. à c.","matcha",4],[1,"c. à c.","miel",4],[8,"","glaçons",5]],tip:"Mixe d'abord le matcha avec le lait, puis ajoute la glace."},
 {id:"veg-fraise-givree",nom:"Fraise Givrée Végétale",emoji:"🍓",c:["#ffd6dc","#ff4d6d"],t:"slushy",tags:["fruité","été"],desc:"Un granité fraise tout doux au lait végétal.",
  ing:[[100,"ml","lait végétal au choix",3],[50,"ml","eau",3],[1,"c. à c.","sirop d'agave",4],[150,"g","fraises surgelées",5],[6,"","glaçons",5]],tip:"Fais quelques PULSE à la fin pour garder des cristaux."},
 {id:"veg-mangue-givree",nom:"Mangue Givrée Végétale",emoji:"🥭",c:["#fff0b8","#ffa630"],t:"slushy",tags:["péi","été"],desc:"Mangue et lait végétal en granité.",
  ing:[[100,"ml","lait végétal au choix",3],[1,"c. à c.","jus de citron vert",3],[120,"g","mangue surgelée",5],[8,"","glaçons",5]],tip:"Le lait de riz rend ce granité naturellement sucré."},
 {id:"veg-melon",nom:"Melon Végétal Léger",emoji:"🍈",c:["#fff2d0","#ffb26b"],t:"leger",tags:["été","léger"],desc:"Melon juteux allongé de lait végétal.",
  ing:[[200,"g","melon",1],[100,"ml","lait végétal au choix",3],[50,"ml","eau",3],[4,"","glaçons",5]],tip:"Un melon bien mûr, sinon c'est fade."},
 {id:"veg-ananas",nom:"Ananas Végétal Léger",emoji:"🍍",c:["#fff8c8","#f6c90e"],t:"leger",tags:["léger","péi"],desc:"Ananas frais, eau de coco et lait végétal.",
  ing:[[150,"g","ananas frais",1],[100,"ml","lait végétal au choix",3],[100,"ml","eau de coco",3],[4,"","glaçons",5]],tip:"Le lait de soja peut cailler avec l'ananas : prends plutôt amande ou avoine."},
 {id:"veg-peche",nom:"Pêche Végétale",emoji:"🍑",c:["#ffe3c4","#f79d65"],t:"cremeux",tags:["fruité","été"],desc:"Pêche fondante et lait végétal, tout simple.",
  ing:[[1,"","pêche fraîche",1],[200,"ml","lait végétal au choix",3],[1,"c. à c.","sirop d'agave",4],[4,"","glaçons",5]],tip:"Hors saison, 150 g de pêches surgelées et pas de glaçons."},
 {id:"veg-pb-bowl",nom:"PB Végétal Bowl",emoji:"🥜",c:["#f1d6a8","#9a6a3a"],t:"epais",tags:["protéiné","gourmand"],desc:"Bowl cacahuète-cacao ultra épais, sans lactose.",
  ing:[[120,"ml","lait végétal au choix",3],[1,"c. à s.","beurre de cacahuète",4],[1,"c. à c.","cacao",4],[2,"","bananes surgelées",5]],tip:"Racle les bords entre deux PULSE, c'est très épais."},
 {id:"amande-glace",nom:"Amande Vanille Glacé",emoji:"🥛",c:["#faf3e6","#d9c0a0"],t:"glace",tags:["gourmand","été"],desc:"Lait d'amande vanillé sur glace, très rafraîchissant.",
  ing:[[220,"ml","lait d'amande",3],[1,"c. à c.","sucre vanillé",4],[1,"gouttes","extrait d'amande amère",4],[8,"","glaçons",5]],tip:"Une seule goutte d'extrait suffit."},
 {id:"amande-cerise-givree",nom:"Cerise Amande Givrée",emoji:"🍒",c:["#ffd1dc","#a4133c"],t:"slushy",tags:["fruité","été"],desc:"Cerise et amande en granité.",
  ing:[[120,"ml","lait d'amande",3],[1,"c. à c.","miel",4],[150,"g","cerises surgelées",5],[5,"","glaçons",5]],tip:"Vérifie qu'il ne reste aucun noyau."},
 {id:"amande-datte",nom:"Amande Datte",emoji:"🌴",c:["#f4e2c6","#a07040"],t:"epais",tags:["rassasiant","gourmand"],desc:"Épais, doux et naturellement sucré.",
  ing:[[180,"ml","lait d'amande",3],[1,"c. à s.","purée d'amande",4],[3,"","dattes",4],[1,"","banane surgelée",5]],tip:"Les dattes Medjool se mixent le mieux."},
 {id:"avoine-granite-cafe",nom:"Granité Café Avoine",emoji:"☕",c:["#ecdcc8","#6b4226"],t:"slushy",tags:["énergie","été"],desc:"Le café givré au lait d'avoine.",
  ing:[[100,"ml","café froid",3],[100,"ml","lait d'avoine",3],[1,"c. à c.","sucre",4],[10,"","glaçons",5]],tip:"Des glaçons de café donnent un granité plus intense."},
 {id:"avoine-myrtille",nom:"Myrtille Avoine",emoji:"🫐",c:["#d6dcff","#5a6ad0"],t:"cremeux",tags:["petit-déj","antioxydant"],desc:"Myrtilles et lait d'avoine, doux et violet.",
  ing:[[0.5,"","banane",1],[200,"ml","lait d'avoine",3],[1,"c. à c.","graines de lin",4],[120,"g","myrtilles surgelées",5]],tip:"Le lait d'avoine rend tout plus crémeux."},
 {id:"avoine-poire",nom:"Poire Avoine Légère",emoji:"🍐",c:["#f5f0d0","#c9b458"],t:"leger",tags:["léger","automne"],desc:"Poire, lait d'avoine et cannelle, tout léger.",
  ing:[[1,"","poire",1],[100,"ml","lait d'avoine",3],[100,"ml","eau",3],[1,"pincée","cannelle",4],[4,"","glaçons",5]],tip:"Garde la peau de la poire : plus de fibres."},
 {id:"soja-choco-glace",nom:"Choco Soja Glacé",emoji:"🍫",c:["#e6d0ba","#5c3a21"],t:"glace",tags:["gourmand","protéiné"],desc:"Chocolat froid au lait de soja, plein de protéines.",
  ing:[[220,"ml","lait de soja",3],[1,"c. à s.","cacao",4],[1,"c. à c.","sirop d'agave",4],[8,"","glaçons",5]],tip:"Le soja chocolat du commerce marche aussi : enlève le cacao."},
 {id:"soja-myrtille-bowl",nom:"Myrtille Soja Bowl",emoji:"🫐",c:["#d0d6ff","#4b5bd6"],t:"epais",tags:["protéiné","antioxydant"],desc:"Le bowl violet protéiné.",
  ing:[[100,"ml","lait de soja",3],[20,"g","flocons d'avoine",4],[120,"g","myrtilles surgelées",5],[1,"","banane surgelée",5]],tip:"Garnis de granola et de graines."},
 {id:"soja-mangue-givree",nom:"Mangue Soja Givrée",emoji:"🥭",c:["#fff2c0","#ffb000"],t:"slushy",tags:["protéiné","été"],desc:"Mangue et soja en granité.",
  ing:[[120,"ml","lait de soja",3],[1,"c. à c.","jus de citron vert",3],[130,"g","mangue surgelée",5],[6,"","glaçons",5]],tip:"Le citron vert équilibre le goût du soja."},
 {id:"horchata",nom:"Horchata Glacée",emoji:"🍚",c:["#fbf5ea","#d9b98a"],t:"glace",tags:["épicé","été"],desc:"Lait de riz, cannelle et vanille, façon horchata.",
  ing:[[220,"ml","lait de riz",3],[0.5,"c. à c.","cannelle",4],[1,"c. à c.","sucre vanillé",4],[8,"","glaçons",5]],tip:"Saupoudre de cannelle au moment de servir."},
 {id:"riz-fraise",nom:"Fraise Riz Léger",emoji:"🍓",c:["#ffe0e4","#ff6b7a"],t:"leger",tags:["fruité","léger"],desc:"Fraises fraîches et lait de riz, très léger.",
  ing:[[150,"g","fraises fraîches",1],[150,"ml","lait de riz",3],[50,"ml","eau",3],[4,"","glaçons",5]],tip:"Pas besoin de sucre : le lait de riz l'est déjà."},
 {id:"riz-coco-bowl",nom:"Riz Coco Bowl",emoji:"🥥",c:["#fbf3e2","#e0b96a"],t:"epais",tags:["péi","gourmand"],desc:"Banane, mangue, riz et coco en bowl épais.",
  ing:[[120,"ml","lait de riz",3],[1,"c. à s.","noix de coco râpée",4],[60,"g","mangue surgelée",5],[1.5,"","banane surgelée",5]],tip:"Garnis de fruits frais et de coco râpée."},
 {id:"noisette-givree",nom:"Noisette Givrée",emoji:"🌰",c:["#efdcc6","#7a4b26"],t:"slushy",tags:["gourmand","énergie"],desc:"Un granité noisette-cacao.",
  ing:[[150,"ml","lait de noisette",3],[1,"c. à c.","cacao",4],[1,"c. à c.","sirop d'érable",4],[10,"","glaçons",5]],tip:"Une pincée de sel fait ressortir la noisette."},
 {id:"figue-noisette",nom:"Figue Noisette",emoji:"🌰",c:["#ead0dc","#8c5a76"],t:"cremeux",tags:["automne","gourmand"],desc:"Figues fraîches et lait de noisette.",
  ing:[[3,"","figues fraîches",1],[200,"ml","lait de noisette",3],[1,"c. à c.","miel",4],[4,"","glaçons",5]],tip:"Hors saison, 4 figues sèches trempées."},
 {id:"coco-passion-leger",nom:"Coco Passion Léger",emoji:"🥥",c:["#fff6dc","#ffb627"],t:"leger",tags:["péi","léger"],desc:"Boisson coco, eau de coco et passion.",
  ing:[[2,"","fruits de la passion (pulpe)",1],[150,"ml","lait de coco (boisson)",3],[100,"ml","eau de coco",3],[4,"","glaçons",5]],tip:"Filtre les graines si tu préfères."},
 /* ---- Spécial lait d'avoine (idées trouvées sur le web, adaptées au gobelet 700 ml) ---- */
 {id:"oat-pb-datte",nom:"Peanut Datte Avoine",emoji:"🥜",c:["#f3dcb8","#9a6a3a"],t:"epais",tags:["protéiné","gourmand"],desc:"Banane, dattes et beurre de cacahuète : un milkshake sans sucre ajouté.",
  ing:[[220,"ml","lait d'avoine",3],[2,"","dattes dénoyautées",4],[1,"c. à s.","beurre de cacahuète",4],[1,"pincée","cannelle",4],[1,"","banane surgelée",5],[3,"","glaçons",5]],tip:"Fais tremper les dattes 10 min dans le lait si elles sont sèches."},
 {id:"oat-cherry-ginger",nom:"Cerise Gingembre Vert",emoji:"🍒",c:["#ffc9d4","#b5174a"],t:"leger",tags:["antioxydant","vert"],desc:"Cerises, fruits rouges, épinards et une pointe de gingembre.",
  ing:[[1,"cm","gingembre frais",1],[30,"g","épinards",2],[220,"ml","lait d'avoine",3],[100,"g","cerises surgelées",5],[60,"g","fruits rouges surgelés",5]],tip:"Les épinards ne se sentent pas : la cerise domine."},
 {id:"oat-dreamsicle",nom:"Dreamsicle Orange Pêche",emoji:"🍊",c:["#ffe2b8","#ff9a3c"],t:"cremeux",tags:["fruité","été"],desc:"Le goût d'une glace orange-vanille, en version avoine.",
  ing:[[1,"","orange pelée",1],[200,"ml","lait d'avoine",3],[1,"c. à c.","sucre vanillé",4],[150,"g","pêches surgelées",5],[3,"","glaçons",5]],tip:"Une pointe de vanille en poudre fait tout le goût « crème glacée »."},
 {id:"oat-framboise-fb",nom:"Framboise Banane Avoine",emoji:"🍓",c:["#ffd0dc","#e8336e"],t:"cremeux",tags:["petit-déj","protéiné"],desc:"Banane, framboises, fromage blanc et flocons : un vrai petit-déj.",
  ing:[[1,"","banane",1],[180,"ml","lait d'avoine",3],[80,"g","fromage blanc",3],[20,"g","flocons d'avoine",4],[120,"g","framboises surgelées",5]],tip:"Plus de fromage blanc = plus de protéines et plus épais."},
 {id:"oat-mangue-orange",nom:"Mangue Orange Chia",emoji:"🥭",c:["#fff0b8","#ffa630"],t:"cremeux",tags:["vitaminé","péi"],desc:"Mangue, orange et dattes, épaissi aux graines de chia.",
  ing:[[1,"","orange pelée",1],[200,"ml","lait d'avoine",3],[2,"","dattes dénoyautées",4],[1,"c. à c.","graines de chia",4],[150,"g","mangue surgelée",5]],tip:"Laisse reposer 5 min : le chia rend le smoothie plus onctueux."},
 {id:"oat-shamrock",nom:"Menthe Épinards Givré",emoji:"🌿",c:["#dff7e3","#3fae6a"],t:"cremeux",tags:["vert","été"],desc:"Façon milkshake à la menthe, mais avec des épinards.",
  ing:[[30,"g","épinards",2],[8,"feuilles","menthe",2],[220,"ml","lait d'avoine",3],[1,"c. à c.","sirop d'érable",4],[1,"","banane surgelée",5],[3,"","glaçons",5]],tip:"Ajoute quelques pépites de chocolat en PULSE pour un « mint choc »."},
 {id:"oat-matcha",nom:"Matcha Avoine Crémeux",emoji:"🍵",c:["#e6f3cf","#7fb24a"],t:"cremeux",tags:["énergie","vert"],desc:"Matcha, banane et avoine : doux, crémeux et tonique.",
  ing:[[220,"ml","lait d'avoine",3],[1,"c. à c.","matcha",4],[20,"g","flocons d'avoine",4],[1,"c. à c.","miel",4],[1,"","banane surgelée",5]],tip:"Un lait d'avoine « barista » rend le tout encore plus crémeux."},
 {id:"oat-green-boost",nom:"Green Boost Framboise",emoji:"💚",c:["#e3f5cc","#5fae4a"],t:"leger",tags:["vert","énergie"],desc:"Banane, épinards et matcha, avec des framboises écrasées au fond.",
  ing:[[1,"","banane",1],[30,"g","épinards",2],[200,"ml","lait d'avoine",3],[0.5,"c. à c.","matcha",4],[60,"g","framboises surgelées",5],[3,"","glaçons",5]],tip:"Écrase 3 ou 4 framboises au fond du verre avant de verser."},
 {id:"oat-pb-berry",nom:"PB & Berries Avoine",emoji:"🫐",c:["#d6dcff","#5a6ad0"],t:"epais",tags:["protéiné","antioxydant"],desc:"Myrtilles, framboises et beurre de cacahuète.",
  ing:[[0.5,"","banane",1],[180,"ml","lait d'avoine",3],[1,"c. à s.","beurre de cacahuète",4],[80,"g","myrtilles surgelées",5],[60,"g","framboises surgelées",5]],tip:"Pour un bowl, réduis le lait à 100 ml et garnis de granola."},
 {id:"oat-mango-pine",nom:"Mangue Ananas Avoine",emoji:"🍍",c:["#fff5b8","#f2b134"],t:"glace",tags:["fruité","péi"],desc:"Tropical et frais, adouci au lait d'avoine.",
  ing:[[180,"ml","lait d'avoine",3],[1,"c. à c.","jus de citron vert",3],[100,"g","mangue surgelée",5],[80,"g","ananas surgelé",5],[4,"","glaçons",5]],tip:"Avec des fruits frais du bazar, ajoute 6 glaçons."},
 {id:"oat-myrtille-mangue",nom:"Myrtille Mangue",emoji:"🫐",c:["#e2d6ff","#6a4fc0"],t:"cremeux",tags:["fruité","antioxydant"],desc:"Le duo violet-orangé, doux et fruité.",
  ing:[[0.5,"","banane",1],[200,"ml","lait d'avoine",3],[80,"g","myrtilles surgelées",5],[80,"g","mangue surgelée",5]],tip:"Sers en deux couches pour un joli dégradé."},
 {id:"oat-pomme-banane",nom:"Pomme Banane Flocons",emoji:"🍎",c:["#f3eac6","#c0a25a"],t:"cremeux",tags:["petit-déj","enfants"],desc:"Pomme, banane et avoine : prêt en 5 minutes.",
  ing:[[1,"","pomme",1],[1,"","banane",1],[200,"ml","lait d'avoine",3],[20,"g","flocons d'avoine",4],[1,"pincée","cannelle",4],[4,"","glaçons",5]],tip:"Garde la peau de la pomme, MAX BLEND s'en charge."},
 {id:"oat-cafe-boost",nom:"Café Boost Avoine",emoji:"☕",c:["#ecdcc8","#6b4226"],t:"glace",tags:["énergie","petit-déj"],desc:"Café, banane et avoine pour bien démarrer.",
  ing:[[100,"ml","café froid",3],[150,"ml","lait d'avoine",3],[1,"c. à c.","cacao",4],[1,"c. à c.","sirop d'érable",4],[1,"","banane surgelée",5],[4,"","glaçons",5]],tip:"Des glaçons de café évitent de diluer."},
 {id:"oat-fruits-rouges",nom:"Fruits Rouges Overnight",emoji:"🍓",c:["#f6c6d4","#b3245a"],t:"epais",tags:["petit-déj","rassasiant"],desc:"Fruits rouges et flocons, épais comme un porridge froid.",
  ing:[[200,"ml","lait d'avoine",3],[40,"g","flocons d'avoine",4],[1,"c. à c.","miel",4],[150,"g","fruits rouges surgelés",5]],tip:"Fais tremper les flocons dans le lait la veille au frigo."},
 {id:"oat-automne",nom:"Poire Cannelle d'Automne",emoji:"🍐",c:["#f5ecd0","#b08a4a"],t:"cremeux",tags:["épicé","automne"],desc:"Poire, pomme et cannelle, réconfortant.",
  ing:[[1,"","poire mûre",1],[0.5,"","pomme",1],[200,"ml","lait d'avoine",3],[0.5,"c. à c.","cannelle",4],[1,"pincée","muscade",4],[1,"c. à c.","sirop d'érable",4],[4,"","glaçons",5]],tip:"Une poire bien mûre suffit à sucrer."},
 {id:"oat-recup",nom:"Récup' Cacahuète Cacao",emoji:"💪",c:["#e2c8ae","#5c3a21"],t:"epais",tags:["protéiné","post-sport"],desc:"Le smoothie d'après séance : protéines, cacao et avoine.",
  ing:[[250,"ml","lait d'avoine",3],[1,"dose","protéine en poudre",4],[1,"c. à s.","beurre de cacahuète",4],[1,"c. à c.","cacao",4],[20,"g","flocons d'avoine",4],[1,"","banane surgelée",5]],tip:"Mets la poudre après le lait pour éviter les grumeaux."},
 {id:"oat-fraise-banane",nom:"Fraise Banane Avoine",emoji:"🍓",c:["#ffd0d6","#ff4d6d"],t:"cremeux",tags:["fruité","enfants"],desc:"Le classique fraise-banane, version 100 % végétale.",
  ing:[[1,"","banane",1],[200,"ml","lait d'avoine",3],[20,"g","flocons d'avoine",4],[150,"g","fraises surgelées",5]],tip:"Ajoute un peu de vanille si ton lait d'avoine n'est pas sucré."},
 {id:"noisette-choco",nom:"Choco Noisette",emoji:"🌰",c:["#ead2b8","#6b3e1f"],t:"epais",tags:["gourmand","énergie"],desc:"Le goût de la pâte à tartiner, en shake.",
  ing:[[200,"ml","lait de noisette",3],[1,"c. à s.","cacao",4],[1,"c. à s.","purée de noisette",4],[1,"c. à c.","sirop d'érable",4],[1.5,"","banane surgelée",5]],tip:"Torréfie quelques noisettes à la poêle pour le dessus."},
 {id:"noisette-cafe",nom:"Noisette Latte Glacé",emoji:"☕",c:["#efdcc6","#8a5a3c"],t:"glace",tags:["énergie","gourmand"],desc:"Café et lait de noisette sur glace.",
  ing:[[120,"ml","café froid",3],[150,"ml","lait de noisette",3],[1,"c. à c.","sirop d'érable",4],[8,"","glaçons",5]],tip:"Le lait de noisette mousse bien : mixe 10 s de plus."},
 {id:"poire-noisette",nom:"Poire Noisette",emoji:"🍐",c:["#f3ead2","#b08a4a"],t:"cremeux",tags:["automne","gourmand"],desc:"Poire fondante et noisette, très doux.",
  ing:[[1,"","poire mûre",1],[200,"ml","lait de noisette",3],[1,"pincée","cannelle",4],[1,"c. à c.","miel",4],[4,"","glaçons",5]],tip:"Une poire très mûre suffit à sucrer."},
 {id:"banane-noisette",nom:"Banane Noisette Avoine",emoji:"🌰",c:["#f2e2c2","#a8743c"],t:"epais",tags:["petit-déj","rassasiant"],desc:"Le petit-déj complet à la noisette.",
  ing:[[220,"ml","lait de noisette",3],[30,"g","flocons d'avoine",4],[1,"c. à c.","cannelle",4],[1,"","banane surgelée",5]],tip:"Prépare-le la veille, il sera encore meilleur."},
 {id:"soja-vanille",nom:"Soja Vanille Protéiné",emoji:"🫘",c:["#f7efd8","#d8c08a"],t:"cremeux",tags:["protéiné","post-sport"],desc:"Le shake végétal le plus riche en protéines.",
  ing:[[250,"ml","lait de soja",3],[1,"c. à c.","sucre vanillé",4],[20,"g","flocons d'avoine",4],[1,"c. à s.","beurre de cacahuète",4],[1,"","banane surgelée",5]],tip:"Le soja apporte autant de protéines que le lait de vache."},
 {id:"soja-fraise",nom:"Fraise Soja",emoji:"🍓",c:["#ffd6dc","#e8476b"],t:"cremeux",tags:["fruité","protéiné"],desc:"Fraise et soja, doux et protéiné.",
  ing:[[200,"ml","lait de soja",3],[1,"c. à c.","miel",4],[150,"g","fraises surgelées",5],[0.5,"","banane surgelée",5]],tip:"Un soja à la vanille rend le tout encore plus gourmand."},
 {id:"riz-cannelle",nom:"Riz au Lait Cannelle",emoji:"🍚",c:["#fbf4e6","#d9b98a"],t:"cremeux",tags:["gourmand","épicé"],desc:"Le goût du riz au lait, en version végétale.",
  ing:[[1,"","banane",1],[200,"ml","lait de riz",3],[1,"c. à c.","cannelle",4],[1,"c. à c.","sucre vanillé",4],[4,"","glaçons",5]],tip:"Le lait de riz est naturellement sucré : pas besoin d'en rajouter."},
 {id:"riz-mangue",nom:"Mango Sticky Rice",emoji:"🥭",c:["#fff1c4","#ffb627"],t:"cremeux",tags:["fruité","péi"],desc:"Mangue, riz et coco, comme le dessert thaï.",
  ing:[[150,"ml","lait de riz",3],[50,"ml","lait de coco",3],[150,"g","mangue surgelée",5],[3,"","glaçons",5]],tip:"Saupoudre de graines de sésame grillées."},
 {id:"avoine-latte",nom:"Oat Latte Cannelle",emoji:"🌾",c:["#efe2cf","#9b6a3d"],t:"glace",tags:["énergie","épicé"],desc:"Café glacé au lait d'avoine et cannelle.",
  ing:[[120,"ml","café froid",3],[150,"ml","lait d'avoine",3],[1,"pincée","cannelle",4],[1,"c. à c.","sirop d'érable",4],[7,"","glaçons",5]],tip:"Le lait d'avoine « barista » mousse encore mieux."},
 {id:"avoine-pomme",nom:"Pomme Avoine Crumble",emoji:"🍏",c:["#f1ebc8","#b9954a"],t:"epais",tags:["petit-déj","automne"],desc:"Pomme, avoine et cannelle façon crumble.",
  ing:[[1,"","pomme",1],[200,"ml","lait d'avoine",3],[30,"g","flocons d'avoine",4],[1,"c. à c.","cannelle",4],[1,"c. à c.","sirop d'érable",4],[4,"","glaçons",5]],tip:"Garde une cuillère de flocons pour le dessus."},
 {id:"vegetal-banane",nom:"Banane Végétale Express",emoji:"🍌",c:["#fff6cc","#f2c94c"],t:"cremeux",tags:["petit-déj","enfants"],desc:"Le plus simple : banane et lait végétal, c'est tout.",
  ing:[[1,"","banane",1],[200,"ml","lait végétal au choix",3],[1,"pincée","cannelle",4],[4,"","glaçons",5]],tip:"Marche avec tous les laits végétaux : à toi de choisir."},
 {id:"vegetal-rouge",nom:"Fruits Rouges Végétal",emoji:"🍓",c:["#f6c6d4","#c0305e"],t:"cremeux",tags:["fruité","antioxydant"],desc:"Fruits rouges et lait végétal, sans lactose.",
  ing:[[0.5,"","banane",1],[200,"ml","lait végétal au choix",3],[1,"c. à c.","sirop d'agave",4],[150,"g","fruits rouges surgelés",5]],tip:"Le lait d'avoine donne le résultat le plus crémeux."},
 {id:"vegetal-mangue",nom:"Mangue Végétale",emoji:"🥭",c:["#fff0b8","#ffa630"],t:"cremeux",tags:["fruité","péi"],desc:"Mangue et lait végétal, simple et doux.",
  ing:[[200,"ml","lait végétal au choix",3],[1,"c. à c.","jus de citron vert",3],[180,"g","mangue surgelée",5]],tip:"Avec du lait de riz, c'est naturellement plus sucré."},
 {id:"vegetal-choco",nom:"Choco Végétal",emoji:"🍫",c:["#e2c8ae","#5c3a21"],t:"epais",tags:["gourmand","enfants"],desc:"Le chocolat chaud… en version froide et sans lait.",
  ing:[[220,"ml","lait végétal au choix",3],[1,"c. à s.","cacao",4],[2,"","dattes",4],[1,"","banane surgelée",5]],tip:"Avec le lait de noisette, c'est le top."},
 {id:"vegetal-vert",nom:"Green Végétal",emoji:"🥬",c:["#e0f5c8","#5fae4a"],t:"cremeux",tags:["vert","petit-déj"],desc:"Épinards, banane et lait végétal, doux et vert.",
  ing:[[1,"","banane",1],[40,"g","épinards",2],[200,"ml","lait végétal au choix",3],[1,"c. à c.","graines de chia",4],[4,"","glaçons",5]],tip:"La banane masque complètement le goût des épinards."},
].concat((window.SHAKIES_EXTRA||[]).concat(window.SHAKIES_EXTRA3||[]).map(expandShakie));

/* ---------- Fêtes : occasions (les deux univers) ----------
   Une recette peut avoir des occasions (r.occ) : nouvelles recettes (10e champ de shakies-data3.js, 13e de chefskiss-data3.js)
   et recettes existantes marquées dans window.SHAKIES_FETES / window.CK_FETES ({id:"noel,reveillon"}). */
const FETES = {
  anniv:    {label:"Anniversaire", emoji:"🎂"},
  noel:     {label:"Noël", emoji:"🎄"},
  reveillon:{label:"Réveillon & fin d'année", short:"Réveillon", emoji:"🥂"},
  special:  {label:"Occasions spéciales", short:"Occasions", emoji:"✨", hint:"brunch, apéro dînatoire, Saint-Valentin…"},
};
const occSplit = s => String(s||"").split(",").map(x=>x.trim()).filter(k=>FETES[k]);
// saison des fêtes : du 1er décembre au 6 janvier (Épiphanie) ; l'année de saison sert à remettre la pastille d'accueil chaque hiver
const fetesSeason = (d=new Date()) => d.getMonth()===11 || (d.getMonth()===0 && d.getDate()<=6);
const fetesYear = (d=new Date()) => d.getMonth()===11 ? d.getFullYear() : d.getFullYear()-1;
const SH_OCC = {};
Object.entries(window.SHAKIES_FETES||{}).forEach(([id,o])=>SH_OCC[id]=occSplit(o));
R.forEach(r=>{ if(r.occ&&r.occ.length) SH_OCC[r.id]=[...new Set([...(SH_OCC[r.id]||[]),...r.occ])]; });
const occOf = r => r.occ&&r.occ.length ? r.occ : SH_OCC[r.id]||[];
const isFete = (r, k) => { const o=occOf(r); return k&&k!=="fetes" ? o.includes(k) : o.length>0; };

/* ---------- Gobelet illustré (style dessin : contour épais, paille rayée, garnitures selon la consistance) ---------- */
let uid=0;
const INK="#2b1d16";
function mixHex(a,b,t){ const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)); const A=p(a),B=p(b);
  return "#"+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,"0")).join(""); }
const STAR="M0 -10 Q1.8 -1.8 10 0 Q1.8 1.8 0 10 Q-1.8 1.8 -10 0 Q-1.8 -1.8 0 -10Z";
function cupSVG(r, enter=true){
  const id="k"+(++uid), t=r.t, rnd=rng(r.id||"x"), c0=r.c[0], c1=r.c[1];
  const light=mixHex(c0,"#ffffff",.45), deep=mixHex(c1,INK,.25);
  const lvl={slushy:66,leger:98,cremeux:86,glace:70,epais:78}[t]||86;
  const body="M50 84 L190 84 L172 256 Q171 262 165 262 L75 262 Q69 262 68 256 Z";
  const R2=n=>Math.round(n*10)/10;
  let inside="", top="", around="";

  /* --- contenu propre à chaque consistance --- */
  if(t==="slushy"){
    for(let i=0;i<7;i++) inside+=`<ellipse class="drift" cx="${R2(60+rnd()*120)}" cy="${R2(100+rnd()*150)}" rx="${R2(14+rnd()*16)}" ry="${R2(8+rnd()*12)}" fill="${i%2?light:"#ffffff"}" opacity="${R2(.35+rnd()*.3)}" style="--dl:${R2(-rnd()*6)}s"/>`;
    top+=`<g class="pop"><path d="M50 70 Q52 46 72 50 Q78 34 98 40 Q108 26 124 34 Q140 26 150 40 Q168 36 172 52 Q190 52 190 70 Z" fill="${light}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
    for(let i=0;i<9;i++){ const x=62+rnd()*112, y=46+rnd()*18, s=6+rnd()*7;
      top+=`<path d="M${R2(x)} ${R2(y)} l${R2(s)} ${R2(-s*.4)} l${R2(s*.3)} ${R2(s*.8)} l${R2(-s*.9)} ${R2(s*.3)}Z" fill="#fff" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`; }
    top+=`<g transform="translate(98 40) rotate(-35)"><path d="M0 0 Q14 -16 32 -6 Q16 8 0 0Z" fill="#43b05c" stroke="${INK}" stroke-width="2.5"/><path d="M3 -1 Q16 -6 28 -6" stroke="#1f6b33" stroke-width="1.5" fill="none"/></g>
      <g transform="translate(104 42) rotate(-120)"><path d="M0 0 Q12 -14 28 -5 Q14 7 0 0Z" fill="#5cc46d" stroke="${INK}" stroke-width="2.5"/></g>
      <g transform="translate(110 40) rotate(-75)"><path d="M0 0 Q13 -15 30 -6 Q15 8 0 0Z" fill="#3a9e51" stroke="${INK}" stroke-width="2.5"/></g></g>`;
    for(let i=0;i<7;i++){ const a=rnd()*Math.PI*2, d=70+rnd()*40, x=120+Math.cos(a)*d, y=60+Math.sin(a)*d*.55-20, s=5+rnd()*5;
      around+=`<path class="shard" d="M${R2(x)} ${R2(y)} l${R2(s)} ${R2(-s*.5)} l${R2(-s*.2)} ${R2(s)}Z" fill="${light}" stroke="${INK}" stroke-width="1.4" style="--dx:${R2(x-120)}px;--dy:${R2(y-80)}px;--dl:${R2(-rnd()*3)}s"/>`; }
  }
  if(t==="leger"){
    inside+=`<ellipse cx="120" cy="${lvl}" rx="70" ry="6" fill="${light}" stroke="${INK}" stroke-width="2" opacity=".9"/>`;
    for(let i=0;i<14;i++) inside+=`<circle class="bub" cx="${R2(62+rnd()*116)}" cy="${R2(240-rnd()*20)}" r="${R2(1.8+rnd()*3)}" fill="#fff" fill-opacity=".55" stroke="${INK}" stroke-width="1.2" style="--t:${R2(2.2+rnd()*2.5)}s;--dl:${R2(-rnd()*4)}s"/>`;
    for(let i=0;i<5;i++){ const x=66+rnd()*100, y=lvl-4+rnd()*14, s=10+rnd()*6;
      top+=`<rect class="chunk" x="${R2(x)}" y="${R2(y)}" width="${R2(s)}" height="${R2(s*.85)}" rx="3" transform="rotate(${R2(rnd()*50-25)} ${R2(x+s/2)} ${R2(y+s/2)})" fill="${mixHex(c0,c1,.35)}" stroke="${INK}" stroke-width="2" style="--dl:${R2(i*.12)}s"/>`; }
    for(let i=0;i<5;i++){ const x=50+rnd()*140, y=20+rnd()*30;
      around+=`<path class="tw" d="M${R2(x)} ${R2(y)} q-4 6 0 9 q4 -3 0 -9z" fill="${c0}" stroke="${INK}" stroke-width="1.4" style="--dl:${R2(-rnd()*2)}s"/>`; }
  }
  if(t==="cremeux"){
    for(let i=0;i<26;i++) inside+=`<circle cx="${R2(60+rnd()*120)}" cy="${R2(lvl+8+rnd()*160)}" r="${R2(.8+rnd()*1.3)}" fill="${deep}" opacity=".35"/>`;
    top+=`<path class="foam" d="M50 72 Q56 58 70 62 Q80 52 94 58 Q106 50 120 56 Q134 50 146 58 Q160 52 170 62 Q186 58 190 72 Z" fill="${mixHex(c0,"#fff8ee",.6)}" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>`;
    for(let i=0;i<16;i++) top+=`<circle cx="${R2(64+rnd()*112)}" cy="${R2(60+rnd()*10)}" r="${R2(.9+rnd()*1.2)}" fill="#8a4b23" opacity=".75"/>`;
    top+=`<g class="drop" style="--dl:0s"><g transform="translate(70 14) rotate(-24)"><rect width="13" height="58" rx="4" fill="#a0522d" stroke="${INK}" stroke-width="2.8"/><path d="M4 2 V56" stroke="#6b3216" stroke-width="2"/></g>
        <g transform="translate(82 10) rotate(-16)"><rect width="12" height="56" rx="4" fill="#b8642f" stroke="${INK}" stroke-width="2.8"/><path d="M4 2 V54" stroke="#6b3216" stroke-width="2"/></g></g>
      <g class="drop" style="--dl:.15s"><path d="M126 66 Q132 30 120 6" stroke="${INK}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M126 66 Q132 30 120 6" stroke="#5a3a22" stroke-width="4.5" fill="none" stroke-linecap="round"/>
        <path d="M134 66 Q146 34 142 12" stroke="${INK}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M134 66 Q146 34 142 12" stroke="#6e4628" stroke-width="4.5" fill="none" stroke-linecap="round"/></g>`;
    for(let i=0;i<6;i++) around+=`<circle class="tw" cx="${R2(40+rnd()*160)}" cy="${R2(10+rnd()*40)}" r="${R2(1.5+rnd()*2)}" fill="#8a4b23" style="--dl:${R2(-rnd()*2)}s"/>`;
  }
  if(t==="glace"){
    for(let i=0;i<20;i++) inside+=`<circle cx="${R2(60+rnd()*120)}" cy="${R2(lvl+16+rnd()*160)}" r="${R2(.8+rnd()*1.4)}" fill="#fff" opacity=".55"/>`;
    const scoop=mixHex(c0,c1,.4);
    top+=`<g class="scoop"><path d="M76 68 Q66 34 96 20 Q122 6 148 20 Q176 36 164 68 Z" fill="${scoop}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M92 34 Q104 24 118 26" stroke="#fff" stroke-opacity=".6" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    const sp=["#ffd166","#06d6a0","#118ab2","#ef476f","#ffffff"];
    for(let i=0;i<9;i++){ const x=90+rnd()*64, y=24+rnd()*30; top+=`<rect x="${R2(x)}" y="${R2(y)}" width="7" height="2.6" rx="1.3" transform="rotate(${R2(rnd()*180)} ${R2(x+3.5)} ${R2(y+1.3)})" fill="${sp[i%5]}" stroke="${INK}" stroke-width=".8"/>`; }
    top+=`<g class="cherry"><path d="M150 14 Q156 0 166 -4" stroke="${INK}" stroke-width="2.4" fill="none"/><circle cx="150" cy="18" r="9" fill="#d62839" stroke="${INK}" stroke-width="2.6"/><circle cx="147" cy="15" r="2.4" fill="#fff" opacity=".7"/></g></g>
      <g class="gdrip"><path d="M86 66 Q86 86 92 90 Q98 86 97 66Z" fill="${scoop}" stroke="${INK}" stroke-width="2.6"/><path d="M146 66 Q146 80 151 83 Q156 80 156 66Z" fill="${scoop}" stroke="${INK}" stroke-width="2.6"/></g>`;
  }
  if(t==="epais"){
    for(let i=0;i<16;i++){ const x=60+rnd()*120, y=lvl+14+rnd()*160;
      inside+=`<ellipse cx="${R2(x)}" cy="${R2(y)}" rx="4.2" ry="2.4" transform="rotate(${R2(rnd()*180)} ${R2(x)} ${R2(y)})" fill="#f1d9a8" stroke="${INK}" stroke-width="1.2"/>`; }
    for(let i=0;i<6;i++){ const x=64+rnd()*112, y=lvl+20+rnd()*150; inside+=berry(x,y,5.5,deep); }
    top+=`<path class="gloop" d="M50 ${lvl+2} Q60 ${lvl-8} 74 ${lvl-4} Q88 ${lvl-12} 104 ${lvl-5} Q120 ${lvl-13} 136 ${lvl-5} Q152 ${lvl-12} 166 ${lvl-4} Q182 ${lvl-8} 190 ${lvl+2} Z" fill="${deep}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
    for(let i=0;i<7;i++){ const x=62+rnd()*114, y=lvl-8+rnd()*6;
      top+=`<ellipse class="popb" cx="${R2(x)}" cy="${R2(y)}" rx="5" ry="2.8" transform="rotate(${R2(rnd()*180)} ${R2(x)} ${R2(y)})" fill="#f1d9a8" stroke="${INK}" stroke-width="1.4" style="--dl:${R2(i*.08)}s"/>`; }
    for(let i=0;i<3;i++){ const x=80+i*36+rnd()*10, y=lvl-10; top+=`<g class="popb" style="--dl:${R2(.3+i*.1)}s">${berry(x,y,7,deep)}</g>`; }
    for(let i=0;i<5;i++){ const x=40+rnd()*160, y=8+rnd()*40;
      around+= i%2 ? `<circle class="tw" cx="${R2(x)}" cy="${R2(y)}" r="4" fill="${c1}" stroke="${INK}" stroke-width="1.4" style="--dl:${R2(-rnd()*2)}s"/>`
        : `<ellipse class="tw" cx="${R2(x)}" cy="${R2(y)}" rx="4.5" ry="2.5" fill="#f1d9a8" stroke="${INK}" stroke-width="1.2" style="--dl:${R2(-rnd()*2)}s"/>`; }
  }

  // éclaboussures au sol et étincelles
  let ground="";
  for(let i=0;i<7;i++){ const x=36+rnd()*168, y=284+rnd()*10, rx=3+rnd()*7;
    ground+=`<ellipse cx="${R2(x)}" cy="${R2(y)}" rx="${R2(rx)}" ry="${R2(rx*.45)}" fill="${i%3?c1:c0}" opacity=".85"/>`; }
  const sparks=[[28,70,1.1],[212,90,.9],[34,232,.8],[206,200,.7]].map(([x,y,s],i)=>
    `<path class="spark" d="${STAR}" transform="translate(${x} ${y}) scale(${s})" fill="#f6d365" stroke="${INK}" stroke-width="2" style="--dl:${i*.5}s"/>`).join("");
  const motion=`<g class="ml" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round">
    <path d="M30 128 q-8 14 0 28"/><path d="M20 134 q-6 9 0 18"/><path d="M210 150 q8 14 0 28"/><path d="M220 156 q6 9 0 18"/></g>`;
  const straw=`<g class="straw"><g transform="translate(150 132) rotate(14)"><rect x="-6.5" y="-128" width="13" height="236" rx="5" fill="url(#${id}st)" stroke="${INK}" stroke-width="3"/></g></g>`;

  return `<svg viewBox="0 0 240 300" role="img" aria-label="Gobelet de ${esc(r.nom||"")}" class="cupsvg t-${t}${enter?" enter":""}">
  <defs>
    <clipPath id="${id}c"><rect x="48" y="62" width="144" height="24"/><path d="M53 84 L187 84 L169 254 Q168 259 163 259 L77 259 Q72 259 71 254 Z"/></clipPath>
    <clipPath id="${id}up"><rect x="0" y="-60" width="240" height="122"/></clipPath>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient>
    <pattern id="${id}hd" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".95" fill="${INK}" opacity=".22"/></pattern>
    <pattern id="${id}st" width="13" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="13" height="16" fill="#fff"/><rect width="13" height="7" fill="#e63946"/></pattern>
  </defs>
  <ellipse cx="120" cy="284" rx="74" ry="8" fill="${INK}" opacity=".07"/>
  ${ground}${motion}
  <g class="cupb">
    ${straw}
    <path d="${body}" fill="#ffffff" fill-opacity=".35"/>
    <rect x="44" y="60" width="152" height="26" rx="7" fill="#ffffff" fill-opacity=".35"/>
    <g clip-path="url(#${id}c)"><g class="liq">
      <rect x="40" y="${lvl}" width="160" height="${262-lvl}" fill="url(#${id}g)" opacity=".93"/>
      ${inside}
      <rect x="40" y="${lvl}" width="160" height="${262-lvl}" fill="url(#${id}hd)"/>
    </g></g>
    <g stroke="${INK}" stroke-opacity=".14" stroke-width="2"><path d="M86 90 L94 252"/><path d="M120 90 V254"/><path d="M154 90 L146 252"/></g>
    <path d="M60 92 L76 250" stroke="#fff" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/>
    <path d="M176 96 L168 200" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round"/>
    <path d="M68 260 L172 260 L175 280 L65 280 Z" fill="#f4ede6" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    <g fill="${INK}">${[76,92,108,124,140,156].map(x=>`<rect x="${x}" y="272" width="8" height="8" rx="2"/>`).join("")}</g>
    <path d="${body}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="44" y="60" width="152" height="26" rx="7" fill="none" stroke="${INK}" stroke-width="4"/>
    <path d="M50 73 H190" stroke="${INK}" stroke-width="2" stroke-opacity=".5"/>
    <g class="top">${top}</g>
    <g clip-path="url(#${id}up)">${straw}</g>
    ${t==="slushy"||t==="glace"?"":`<ellipse cx="120" cy="60" rx="76" ry="7" fill="none" stroke="${INK}" stroke-width="3"/>`}
  </g>
  ${around}${sparks}
  </svg>`;
}
function berry(x,y,r,col){
  return `<circle cx="${Math.round(x)}" cy="${Math.round(y)}" r="${r}" fill="${col}" stroke="${INK}" stroke-width="1.6"/>`
   +`<circle cx="${Math.round(x-r*.35)}" cy="${Math.round(y-r*.3)}" r="${(r*.22).toFixed(1)}" fill="#fff" opacity=".7"/>`
   +`<circle cx="${Math.round(x+r*.3)}" cy="${Math.round(y+r*.25)}" r="${(r*.18).toFixed(1)}" fill="#fff" opacity=".45"/>`;
}

/* ---------- Catalogue d'achat des ingrédients Shakies ---------- */
const FL="🥬 Fruits & légumes", SG="❄️ Surgelés", FR="🥛 Frais", EP="🥫 Épicerie", PL="🧂 Placard (vérifie que tu en as)";
const RAYONS=[FL,SG,FR,EP,PL];
// clé: [nom, rayon, unité de base, taille du lot, libellé du lot, prix indicatif €, (base par pièce)]
const CAT = {
 banane:["Bananes",FL,"pc",1,"banane",0.3], pomme:["Pommes",FL,"pc",1,"pomme",0.45], poire:["Poires",FL,"pc",1,"poire",0.6],
 orange:["Oranges",FL,"pc",1,"orange",0.5], clementine:["Clémentines",FL,"pc",1,"clémentine",0.25],
 citron:["Citrons",FL,"ml",40,"citron",0.5,40], citronvert:["Citrons verts",FL,"ml",30,"citron vert",0.45,30],
 pamplemousse:["Pamplemousse rose",FL,"pc",1,"pamplemousse",1.0], kiwi:["Kiwis",FL,"pc",1,"kiwi",0.35],
 concombre:["Concombre",FL,"pc",1,"concombre",0.9], carotte:["Carottes",FL,"pc",8,"sachet 1 kg",1.3],
 epinards:["Jeunes pousses d'épinard",FL,"g",125,"sachet 125 g",1.6], kale:["Chou kale",FL,"g",200,"sachet 200 g",2.2],
 menthe:["Menthe fraîche",FL,"feuilles",30,"botte",1.2], basilic:["Basilic",FL,"feuilles",30,"pot",1.8],
 gingembre:["Gingembre frais",FL,"g",100,"morceau ~100 g",1.0], avocat:["Avocats",FL,"pc",1,"avocat",1.0],
 fraises:["Fraises fraîches",FL,"g",500,"barquette 500 g",3.5], pasteque:["Pastèque",FL,"g",1500,"½ pastèque",3.0],
 melon:["Melon",FL,"g",600,"melon",2.5], figues:["Figues fraîches",FL,"pc",1,"figue",0.5],
 peche:["Pêches / nectarines",FL,"pc",1,"fruit",0.6], abricot:["Abricots",FL,"pc",1,"abricot",0.3],
 raisin:["Raisin (à congeler)",FL,"g",500,"grappe 500 g",2.5], ananas:["Ananas frais",FL,"g",600,"ananas",2.5],
 papaye:["Papaye",FL,"g",400,"papaye",3.0], grenade:["Grenade",FL,"g",200,"grenade",1.5],
 litchi:["Litchis",FL,"pc",25,"barquette",4.0], betterave:["Betteraves cuites",FL,"pc",4,"barquette de 4",1.5],
 mangue_s:["Mangue surgelée",SG,"g",500,"sachet 500 g",3.0], ananas_s:["Ananas surgelé",SG,"g",500,"sachet 500 g",2.8],
 fruitsrouges_s:["Fruits rouges surgelés",SG,"g",500,"sachet 500 g",3.5], framboise_s:["Framboises surgelées",SG,"g",500,"sachet 500 g",3.9],
 myrtille_s:["Myrtilles surgelées",SG,"g",500,"sachet 500 g",4.5], fraise_s:["Fraises surgelées",SG,"g",1000,"sachet 1 kg",4.5],
 cerise_s:["Cerises surgelées",SG,"g",500,"sachet 500 g",4.2], peche_s:["Pêches surgelées",SG,"g",500,"sachet 500 g",3.5],
 mure_s:["Mûres surgelées",SG,"g",500,"sachet 500 g",4.0], cassis_s:["Cassis surgelé",SG,"g",500,"sachet 500 g",4.0],
 cranberry_s:["Cranberries surgelées",SG,"g",300,"sachet 300 g",3.5], acai_s:["Purée d'açaí surgelée",SG,"g",400,"4 sachets",5.5],
 pitaya_s:["Pitaya surgelée",SG,"g",400,"sachet 400 g",5.0],
 lait:["Lait",FR,"ml",1000,"brique 1 L",1.1], amande:["Boisson amande",FR,"ml",1000,"brique 1 L",2.0],
 avoine_lait:["Boisson avoine",FR,"ml",1000,"brique 1 L",1.8], coco_boisson:["Boisson coco",FR,"ml",1000,"brique 1 L",2.3],
 yaourt:["Yaourts nature",FR,"g",500,"pack 4 × 125 g",1.2], yaourt_vanille:["Yaourts vanille",FR,"g",500,"pack 4 × 125 g",1.6],
 yaourt_grec:["Yaourt grec",FR,"g",500,"pot 500 g",2.3], fromage_blanc:["Fromage blanc",FR,"g",500,"pot 500 g",1.5],
 cream:["Fromage frais (cream cheese)",FR,"g",150,"barquette 150 g",1.8],
 coco_lait:["Lait de coco",EP,"ml",400,"boîte 400 ml",1.8], jus_orange:["Jus d'orange",EP,"ml",1000,"brique 1 L",1.8],
 jus_pomme:["Jus de pomme",EP,"ml",1000,"brique 1 L",1.5], jus_ananas:["Jus d'ananas",EP,"ml",1000,"brique 1 L",1.8],
 jus_raisin:["Jus de raisin",EP,"ml",1000,"brique 1 L",2.0], jus_cranberry:["Jus de cranberry",EP,"ml",1000,"brique 1 L",2.5],
 jus_grenade:["Jus de grenade",EP,"ml",1000,"bouteille 1 L",3.5], eau_coco:["Eau de coco",EP,"ml",1000,"brique 1 L",3.0],
 miel:["Miel",EP,"g",250,"pot 250 g",3.5], erable:["Sirop d'érable",EP,"ml",250,"bouteille 250 ml",5.0], agave:["Sirop d'agave",EP,"ml",250,"bouteille 250 ml",3.5],
 cacahuete:["Beurre de cacahuète",EP,"g",350,"pot 350 g",3.0], amande_puree:["Purée d'amande",EP,"g",250,"pot 250 g",5.0],
 cajou:["Beurre de cajou",EP,"g",250,"pot 250 g",5.0], cacao:["Cacao non sucré",EP,"g",250,"boîte 250 g",3.0],
 flocons:["Flocons d'avoine",EP,"g",500,"paquet 500 g",1.2], chia:["Graines de chia",EP,"g",200,"sachet 200 g",3.0],
 lin:["Graines de lin",EP,"g",250,"sachet 250 g",2.0], chanvre:["Graines de chanvre",EP,"g",200,"sachet 200 g",5.0],
 coco_rapee:["Noix de coco râpée",EP,"g",125,"sachet 125 g",1.5], noix:["Cerneaux de noix",EP,"g",200,"sachet 200 g",3.0],
 pecan:["Noix de pécan",EP,"g",100,"sachet 100 g",3.0], dattes:["Dattes",EP,"pc",25,"barquette 250 g",3.5],
 pepites:["Pépites de chocolat",EP,"g",100,"sachet 100 g",1.5], proteine:["Protéine en poudre",EP,"g",500,"pot 500 g",15],
 matcha:["Matcha",EP,"g",30,"boîte 30 g",6.0], potiron:["Purée de potiron",EP,"g",400,"boîte 400 g",2.5],
 biscuit:["Biscuits sablés",EP,"pc",20,"paquet",1.5], sucre_vanille:["Sucre vanillé",EP,"g",75,"10 sachets",1.2],
 rhubarbe:["Compote de rhubarbe",EP,"g",400,"pot 400 g",2.8],
 lait_conc:["Lait concentré sucré",EP,"g",397,"boîte 397 g",2.2], eau_petillante:["Eau pétillante",EP,"ml",1000,"bouteille 1 L",0.6],
 marrons:["Crème de marrons",EP,"g",250,"tube 250 g",3.2],
 vegetal:["Lait végétal au choix (amande, avoine, soja…)",FR,"ml",1000,"brique 1 L",1.9],
 noisette_lait:["Boisson noisette",FR,"ml",1000,"brique 1 L",2.5], soja:["Boisson soja",FR,"ml",1000,"brique 1 L",1.6],
 riz:["Boisson riz",FR,"ml",1000,"brique 1 L",1.8], noisettes:["Noisettes / purée de noisette",EP,"g",125,"sachet 125 g",2.5],
 passion:["Fruits de la passion",FL,"pc",1,"fruit",0.5], goyavier:["Goyaviers",FL,"g",250,"barquette 250 g",3.0],
 carambole:["Caramboles",FL,"pc",1,"carambole",0.9], corossol:["Corossol",FL,"g",500,"½ corossol",5.0],
 tamarin:["Pâte de tamarin",EP,"g",200,"bloc 200 g",2.5],
 sucre:["Sucre",PL], cannelle:["Cannelle",PL], epices:["Épices à pain d'épices",PL], sel:["Fleur de sel",PL], poivre:["Poivre",PL],
 curcuma:["Curcuma",PL], cardamome:["Cardamome",PL], muscade:["Muscade",PL], piment:["Piment d'Espelette",PL],
 vanille:["Vanille",PL], extrait:["Extrait d'amande amère",PL], rose:["Eau de rose",PL], the:["Thé (noir / chai)",PL], cafe:["Café",PL],
};
const MAP = [
 [/glaçon|^eau( froide)?$/,null],
 [/lait de coco \(boisson\)/,"coco_boisson"],[/lait de coco/,"coco_lait"],[/eau de coco/,"eau_coco"],[/eau de rose/,"rose"],
 [/lait concentré/,"lait_conc"],[/eau pétillante/,"eau_petillante"],[/marron/,"marrons"],
 [/végétal/,"vegetal"],[/lait de noisette|boisson noisette/,"noisette_lait"],[/lait de soja|boisson soja/,"soja"],[/lait de riz|boisson riz/,"riz"],
 [/lait d'amande|boisson d'amande/,"amande"],[/lait d'avoine/,"avoine_lait"],[/^lait/,"lait"],[/noisette/,"noisettes"],
 [/yaourt grec/,"yaourt_grec"],[/yaourt vanille/,"yaourt_vanille"],[/yaourt|petit-suisse/,"yaourt"],[/fromage blanc/,"fromage_blanc"],[/fromage frais/,"cream"],
 [/jus d'orange/,"jus_orange"],[/jus de pomme/,"jus_pomme"],[/jus d'ananas/,"jus_ananas"],[/jus de raisin/,"jus_raisin"],[/jus de cranberry/,"jus_cranberry"],[/jus de grenade/,"jus_grenade"],
 [/citrons? verts?/,"citronvert"],[/citron/,"citron"],[/banane/,"banane"],
 [/passion/,"passion"],[/goyavier/,"goyavier"],[/carambole/,"carambole"],[/corossol/,"corossol"],[/tamarin/,"tamarin"],[/letchi|litchi/,"litchi"],
 [/mangue/,"mangue_s"],[/ananas surgel/,"ananas_s"],[/fruits rouges/,"fruitsrouges_s"],[/framboise/,"framboise_s"],[/myrtille/,"myrtille_s"],[/fraises surgel/,"fraise_s"],
 [/cerise/,"cerise_s"],[/pêches surgel/,"peche_s"],[/mûre/,"mure_s"],[/cassis/,"cassis_s"],[/cranberries/,"cranberry_s"],[/açaí/,"acai_s"],[/pitaya/,"pitaya_s"],[/raisin/,"raisin"],
 [/fraise/,"fraises"],[/pomme/,"pomme"],[/poire/,"poire"],[/clémentine/,"clementine"],[/pamplemousse/,"pamplemousse"],[/orange/,"orange"],[/kiwi/,"kiwi"],
 [/concombre/,"concombre"],[/carotte/,"carotte"],[/épinard/,"epinards"],[/kale/,"kale"],[/menthe/,"menthe"],[/basilic/,"basilic"],[/gingembre/,"gingembre"],
 [/avocat/,"avocat"],[/pastèque/,"pasteque"],[/melon/,"melon"],[/figue/,"figues"],[/pêche|nectarine/,"peche"],[/abricot/,"abricot"],[/ananas/,"ananas"],
 [/papaye/,"papaye"],[/grenade/,"grenade"],[/litchi/,"litchi"],[/betterave/,"betterave"],[/rhubarbe/,"rhubarbe"],
 [/miel/,"miel"],[/érable/,"erable"],[/agave/,"agave"],[/cacahuète/,"cacahuete"],[/amande amère/,"extrait"],[/amande/,"amande_puree"],[/cajou/,"cajou"],
 [/cacao/,"cacao"],[/avoine/,"flocons"],[/chia/,"chia"],[/graines de lin/,"lin"],[/chanvre/,"chanvre"],[/coco râpée/,"coco_rapee"],[/pécan/,"pecan"],[/noix/,"noix"],
 [/datte/,"dattes"],[/pépites/,"pepites"],[/protéine/,"proteine"],[/matcha/,"matcha"],[/potiron/,"potiron"],[/biscuit/,"biscuit"],
 [/sucre vanillé/,"sucre_vanille"],[/sucre/,"sucre"],[/cannelle/,"cannelle"],[/épices/,"epices"],[/sel/,"sel"],[/poivre/,"poivre"],[/curcuma/,"curcuma"],
 [/cardamome/,"cardamome"],[/muscade/,"muscade"],[/piment/,"piment"],[/vanille/,"vanille"],[/thé|chai/,"the"],[/café/,"cafe"],
];
const UNIT = {"g":1,"ml":1,"c. à s.":15,"c. à c.":5,"pincée":.5,"gouttes":.05,"dose":30,"cm":5,"feuilles":1};
const keyCache = {};
function ingKey(name){
  if(name in keyCache) return keyCache[name];
  const n=name.toLowerCase(); let k;
  const hit = MAP.find(([re])=>re.test(n));
  if(hit) k=hit[1]; else { k="x_"+n; CAT[k]=[name,EP,"pc",1,"",2]; } // filet de sécurité
  return keyCache[name]=k;
}
/* Tailles servies : jamais une seule personne. Les recettes de base sont écrites pour un gobelet solo (≈ 650 ml) ;
   on les ramène à un volume cible selon leur propre volume, et on mixe dans le pichet 9 cups (2,1 L, ligne MAX ≈ 1,9 L). */
const SH_SIZES = {
  3: {label:"3 personnes", note:"≈ 0,9 L", target:900},
  9: {label:"6 à 9 personnes", note:"pichet 9 cups", target:1900},
};
function shVol(r){ return r.ing.reduce((s,[q,u,n])=>s+gOf(q,u,n),0) || 450; }
function shMult(r, size){ return (SH_SIZES[size]||SH_SIZES[3]).target / shVol(r); }
// Besoins de chaque recette par article (calculés à la demande), pour une fournée de 3 personnes
const NEED = {};
function needFor(id){
  if(NEED[id]) return NEED[id];
  const r=R.find(x=>x.id===id), m={}, f=r?shMult(r,3):1;
  if(r) r.ing.forEach(([q,u,n])=>{ const k=ingKey(n); if(!k) return; const c=CAT[k];
    m[k]=(m[k]||0) + f*(u==="" ? q*(c[6]||1) : q*(UNIT[u]??1)); });
  return NEED[id]=m;
}

/* ---------- Recettes perso ---------- */
// Une recette enregistrée abîmée est réparée si possible (champs manquants), sinon ignorée : elle ne bloque plus l'app.
function shNormalize(r){
  if(!r || typeof r!=="object" || typeof r.id!=="string" || !r.id || !Array.isArray(r.ing)) return null;
  const ing=r.ing.filter(x=>Array.isArray(x) && typeof x[2]==="string" && x[2].trim())
    .map(([q,u,n,l])=>[+q>0?+q:1, typeof u==="string"?u:"", n, [1,2,3,4,5].includes(l)?l:guessLayer(n,u||"")]);
  if(!ing.length) return null;
  const hex=/^#[0-9a-f]{6}$/i, an=analyse(ing);
  return {...r, nom:typeof r.nom==="string"&&r.nom.trim()?r.nom:"Ma recette", emoji:typeof r.emoji==="string"?r.emoji:an.emoji,
    c:Array.isArray(r.c)&&hex.test(r.c[0])&&hex.test(r.c[1])?r.c:an.c, t:TX[r.t]?r.t:an.t,
    tags:Array.isArray(r.tags)?r.tags.filter(isStr):["perso"], desc:typeof r.desc==="string"?r.desc:"", tip:typeof r.tip==="string"?r.tip:"", ing};
}
// Recettes d'origine modifiées : on garde l'original pour pouvoir y revenir
const SH_ORIG={};
function loadShakiesPerso(){
  store.get("custom",[]).map(shNormalize).filter(Boolean).filter(r=>!R.some(x=>x.id===r.id)).forEach(r=>{ r.custom=true; R.push(r); });
  Object.entries(store.get("shedits",{})).forEach(([id,o])=>{ const i=R.findIndex(x=>x.id===id), n=shNormalize(o&&{...o,id});
    if(i>=0 && n){ SH_ORIG[id]=R[i]; R[i]={...n, edited:true}; } });
}
function revertShakie(id){ const e=store.get("shedits",{}); delete e[id]; store.set("shedits",e); const i=R.findIndex(x=>x.id===id); if(i>=0 && SH_ORIG[id]) R[i]=SH_ORIG[id]; delete NEED[id]; render(); }
const saveCustom = () => store.set("custom", R.filter(r=>r.custom).map(({custom,...r})=>r));
const UNITS = ["","g","ml","c. à c.","c. à s.","pincée","feuilles","cm","dose"];
function guessLayer(n,u){
  n=n.toLowerCase();
  if(/glaçon|surgel|congel/.test(n)) return 5;
  if(u==="feuilles"||/épinard|kale|menthe|basilic|feuille|salade|persil|coriandre/.test(n)) return 2;
  if(/lait|jus|^eau|café|thé|yaourt|fromage|petit-suisse|boisson|kéfir|skyr/.test(n)||u==="ml") return 3;
  if(/c\. à|pincée|dose|gouttes/.test(u)||/graine|poudre|beurre|miel|sirop|cacao|avoine|purée d'|sucre|épice|cannelle|protéine|datte|noix|pépites|vanille/.test(n)) return 4;
  return 1;
}
function gOf(q,u,n){
  if(u==="g"||u==="ml") return q;
  if(u==="") return q*(/glaçon/.test(n)?25:/datte|letchi|litchi|figue|abricot|passion|kiwi|clémentine/.test(n)?40:120);
  return q*({"c. à s.":15,"c. à c.":5,"feuilles":.5,"cm":5,"dose":30}[u]||0);
}
const PAL = [
 [/fraise/,["#ffc2c7","#ff4d6d"],"🍓"],[/framboise/,["#ffd0dc","#e8336e"],"🍓"],[/myrtille/,["#c5d0ff","#4b5bd6"],"🫐"],
 [/mûre|cassis|açaí/,["#d6b3e6","#5a1a6e"],"🫐"],[/cerise/,["#ffb3c1","#a4133c"],"🍒"],[/pitaya/,["#ffb3e6","#e0218a"],"🐉"],
 [/pastèque/,["#ffc4c4","#ff4f62"],"🍉"],[/betterave|grenade|goyavier/,["#ff9fb2","#9d0b45"],"🔴"],[/mangue/,["#ffe08a","#ffa630"],"🥭"],
 [/ananas/,["#fff5b0","#f6c90e"],"🍍"],[/papaye|carotte|orange|abricot|pêche|clémentine|nectarine/,["#ffd6a5","#ff8c42"],"🍊"],
 [/passion/,["#ffe27a","#ff9f1c"],"🟡"],[/letchi|litchi|corossol/,["#fff3f0","#f7b2b7"],"🌸"],[/kiwi/,["#d6f5a0","#7bc950"],"🥝"],
 [/épinard|kale|avocat|matcha|concombre/,["#d6f5b0","#4fae4f"],"🥬"],[/cacao|chocolat|café/,["#e0c3a0","#6b3e1f"],"🍫"],
 [/cacahuète|datte|avoine/,["#f1d6a8","#b07d48"],"🥜"],[/banane/,["#fff4c2","#f2c94c"],"🍌"],[/pomme/,["#eaf7c8","#9ccc65"],"🍏"],
 [/poire/,["#f5f0c8","#c9b458"],"🍐"],[/raisin/,["#d7c4ff","#6d3fc0"],"🍇"],[/melon/,["#fff0c2","#ffb26b"],"🍈"],[/coco/,["#fbf6ef","#d9c8b4"],"🥥"],
];
const TAGRULES = [
 [/protéine|cacahuète|fromage blanc|yaourt grec|skyr/,"protéiné"],[/épinard|kale|avocat|matcha|concombre/,"vert"],
 [/cacao|chocolat|datte|biscuit|caramel|pépites/,"gourmand"],[/cannelle|gingembre|curcuma|épices|cardamome|chai|piment|muscade/,"épicé"],
 [/letchi|litchi|passion|goyavier|carambole|corossol|tamarin|vanille/,"péi"],[/avoine|chia|graines de lin/,"petit-déj"],[/café|matcha/,"énergie"],
 [/fraise|framboise|mangue|ananas|pêche|cerise|myrtille|kiwi|melon|pastèque|abricot|raisin|papaye|mûre|cassis|pitaya/,"fruité"],
];
function analyse(ing){
  let liquid=0, dairy=0, fresh=0, frozen=0, ice=0, thick=0, banana=false, best=null, bestW=0;
  for(const [q0,u,n0] of ing){
    const n=(n0||"").toLowerCase(), q=+q0||0; if(!n) continue;
    const w=gOf(q,u,n), layer=guessLayer(n,u);
    if(/banane/.test(n)) banana=true;
    if(/glaçon/.test(n)) ice+=q;
    else if(/surgel|congel/.test(n)) frozen+=w;
    else if(/yaourt|fromage|petit-suisse|skyr/.test(n)){ dairy+=w; thick+=w*.5; }
    else if(layer===3){ liquid+=w; if(/lait|coco/.test(n)) dairy+=w*.6; }
    else if(/avoine|chia|beurre|purée d'|datte|avocat|protéine/.test(n)) thick+=w*(/avoine|chia/.test(n)?3:1.5);
    else if(layer!==4) fresh+=w;
    const p=PAL.find(([re])=>re.test(n));
    const ww = layer===3 ? w*.4 : w;
    if(p && ww>bestW){ bestW=ww; best=p; }
  }
  const t = knnTexture(features(ing));
  const all=ing.map(i=>(i[2]||"").toLowerCase()).join(" ");
  const tags=TAGRULES.filter(([re])=>re.test(all)).map(x=>x[1]).slice(0,3);
  return {t, tags, c: best?best[1]:["#f6e7d8","#d8a47f"], emoji: best?best[2]:"🥤"};
}
// Détection du type : on compare la composition aux recettes de base les plus proches (k plus proches voisins)
const WATERY=/pastèque|melon|ananas|orange|clémentine|pamplemousse|concombre|letchi|litchi|raisin|papaye|carambole|kiwi|fraise|citron|pêche|grenade|goyavier/;
function features(ing){
  const f=[0,0,0,0,0,0,0,0,0]; // fin, lait, yaourt, fruit juteux, fruit dense, surgelé, banane surgelée, glace, épaississant
  for(const [q0,u,n0] of ing){
    const n=(n0||"").toLowerCase(), q=+q0||0; if(!n) continue;
    const w=gOf(q,u,n), layer=guessLayer(n,u);
    if(/glaçon/.test(n)) f[7]+=q*25;
    else if(/banane/.test(n) && /surgel|congel/.test(n)) f[6]+=w;
    else if(/surgel|congel/.test(n)) f[5]+=w;
    else if(/yaourt|fromage|petit-suisse|skyr/.test(n)) f[2]+=w;
    else if(/lait|boisson/.test(n)) f[1]+=w;
    else if(layer===3) f[0]+=w;
    else if(/avoine|chia|beurre|purée d'|datte|protéine|cacao/.test(n)) f[8]+=w*(/avoine|chia/.test(n)?3:2);
    else if(layer===4||layer===2) continue;
    else if(WATERY.test(n)) f[3]+=w; else f[4]+=w;
  }
  const s=f.reduce((a,b)=>a+b,0)||1;
  return f.map(x=>x/s);
}
let BASEF=null;
function knnTexture(v, exceptId){
  if(!BASEF) BASEF=R.filter(r=>!r.custom).map(r=>({id:r.id,t:r.t,f:features(r.ing)}));
  const W=[1,1.2,1.2,1,1,1.2,1.3,1.5,1.3];
  const d=BASEF.filter(b=>b.id!==exceptId).map(b=>({t:b.t,d:Math.sqrt(b.f.reduce((a,x,i)=>a+W[i]*(x-v[i])**2,0))})).sort((a,b)=>a.d-b.d).slice(0,5);
  const score={}; d.forEach(x=>score[x.t]=(score[x.t]||0)+1/(x.d+.05));
  return Object.entries(score).sort((a,b)=>b[1]-a[1])[0][0];
}
function keySet(ing){ return new Set(ing.map(i=>ingKey(i[2]||"")).filter(k=>k && !(CAT[k]&&CAT[k][1]===PL))); }
function findSimilar(ing, exceptId){
  const a=keySet(ing); if(a.size<2) return null;
  let best=null;
  for(const r of R){ if(r.id===exceptId) continue;
    const b=keySet(r.ing); let inter=0; a.forEach(k=>{ if(b.has(k)) inter++; });
    const j=inter/(a.size+b.size-inter);
    if(!best||j>best.j) best={r,j};
  }
  return best && best.j>=.6 ? best : null;
}

// Recettes compactes de shakies-data2.js -> format complet
function expandShakie([id,nom,emoji,cols,t,tags,desc,ings,tip,occ]){
  const U={cs:"c. à s.",cc:"c. à c."};
  const ing=ings.split(";").map(s=>s.trim()).filter(Boolean).map(s=>{
    const m=s.match(/^(\d+(?:[.,]\d+)?)\s*(g|ml|cs|cc|pincée|feuilles|cm|dose)?\s+(.+)$/);
    const q=m?parseFloat(m[1].replace(",",".")):1, u=m&&m[2]?(U[m[2]]||m[2]):"", n=m?m[3]:s;
    return [q,u,n,guessLayer(n,u)];
  });
  const o={id,nom,emoji,c:cols.split(" "),t,tags:tags.split(","),desc,ing,tip};
  if(occ) o.occ=String(occ).split(",").map(x=>x.trim()).filter(Boolean);
  return o;
}
// De saison : aucun fruit frais hors saison (les surgelés et les fruits sans saison sont toujours OK)
function inSeason(r){
  const cal=SEASONS[(REGIONS[state.region]||REGIONS.metro).saison], m=new Date().getMonth()+1;
  return r.ing.every(([q,u,n])=>{ if(/surgel|congel|glaçon/i.test(n)) return true;
    const k=ingKey(n), months=k&&cal[k]; return !months || months.includes(m); });
}
function shakiePool(){
  let P=R;
  if(state.seasonOnly){ const p=P.filter(inSeason); if(p.length>5) P=p; }
  if(fetesOn()){ const p=P.filter(r=>isFete(r)); if(p.length>5) P=p; }
  return P;
}
// pastille « Fêtes » de l'accueil : active d'office à chaque saison des fêtes, tant qu'on ne l'a pas coupée cette saison-là
function fetesOn(){
  if(!fetesSeason()) return false;
  const s=store.get("fetesHome",null);
  return !s || s.y!==fetesYear() ? true : !!s.on;
}
function pickRandom(){
  const P=shakiePool();
  let r; do { r = P[Math.floor(Math.random()*P.length)] } while (P.length>1 && r.id===state.randomId);
  state.randomId = r.id;
  // suggestions : même texture ou tag en commun d'abord
  const others = P.filter(x=>x.id!==r.id).sort(()=>Math.random()-.5);
  const near = others.filter(x=>x.t===r.t || x.tags.some(t=>r.tags.includes(t)));
  state.picks = [...new Set([...near.slice(0,4),...others])].slice(0,6).map(x=>x.id);
}

// recettes perso et modifiées : chargées en dernier (analyse() a besoin de tout le modèle ci-dessus)
loadShakiesPerso();
