/* ============================================================
   Moteur de quantités Foodies : nombre de personnes.
   Les quantités des plats sont des textes libres sans nombre de parts
   (« 100g », « 2 càs », « 1 belle pièce », « 40cl », « 2 à 3 gousses », « Au goût »…).
   Ce module :
     1. analyse chaque quantité (valeur, plage, fraction, unité normalisée, qualificatif, texte non chiffré) ;
     2. classe chaque ingrédient (féculents secs, pommes de terre, protéines, légumes, liquides,
        eau de cuisson, bain de friture, farine/sucre, levure, gras, épices, aromates, condiments…) ;
     3. estime le nombre de parts de la recette d'origine à partir de portions de référence (table REF) ;
     4. met à l'échelle pour N personnes avec des règles par catégorie et des arrondis lisibles.
   Pur JavaScript, sans dépendance : utilisé par la fiche (js/views/recipes.js), la Semaine et les courses
   (js/shop-model.js), et par les tests Node (tests/qty-engine.test.js).
   ============================================================ */
const QTY = (() => {
"use strict";
const SIZES = [2,3,4,5,6,7,8,10];

/* ---------- 1. Analyse d'une quantité ---------- */
const VULG = {"½":.5,"¼":.25,"¾":.75,"⅓":1/3,"⅔":2/3};
const NUM = "(?:\\d+(?:[.,]\\d+)?(?:\\s*\\/\\s*\\d+)?|[½¼¾⅓⅔])";
const num = s => { s=String(s).trim(); if(s in VULG) return VULG[s];
  const f=s.match(/^(\d+)\s*\/\s*(\d+)$/); if(f) return +f[2] ? f[1]/f[2] : NaN; return +s.replace(",","."); };
// qualificatifs placés entre le nombre et l'unité (« 2 grosses càs », « 1 très gros bouquet »)
const QUAL = "(?:tr[eè]s|bien|gros|grosses?|belles?|beaux?|bel|bonnes?|petites?|petits?|grandes?|grands?|moyens?|moyennes?|g[eé]n[eé]reuses?|[eé]normes?|fines?|[eé]paisses?|longues?|demi-?|entiers?|enti[eè]res?|jolies?)";
const QUAL_K = w => /^(gros|grosses?|belles?|beaux?|bel|[eé]normes?|grandes?|grands?|g[eé]n[eé]reuses?|bonnes?)$/i.test(w) ? 1.3
  : /^(petites?|petits?|fines?)$/i.test(w) ? 0.7 : 1;
// unités : [regex (début de chaîne), unité normalisée, ml ou g par unité (null = dépend de l'ingrédient)]
const UNITS = [
  [/^(kg|kilos?)\b/i, "g", 1000], [/^mg\b/i, "g", .001], [/^(g|gr|grammes?)(?![a-zà-ÿ])/i, "g", 1],
  [/^ml\b/i, "ml", 1], [/^cl\b/i, "ml", 10], [/^dl\b/i, "ml", 100], [/^(l|litres?)(?![a-zà-ÿ'])/i, "ml", 1000],
  [/^(c\.?\s?[àa]\s?s\.?|c[àa]s|cs|cuill[eè]res?\s+[àa]\s+soupe|cuill[eè]res?)(?![a-zà-ÿ])/i, "cs", 15],
  [/^(c\.?\s?[àa]\s?c\.?|c[àa]c|cc|cuill[eè]res?\s+[àa]\s+caf[eé])(?![a-zà-ÿ])/i, "cc", 5],
  [/^(pinc[ée]es?|pointes?)\b/i, "pincée", .5], [/^gousses?\b/i, "gousse", 5],
  [/^(bottes?|bouquets?)\b/i, "botte", null], [/^poign[ée]es?\b/i, "poignée", null],
  [/^tranches?\b/i, "tranche", null], [/^feuilles?\b/i, "feuille", null],
  [/^(tiges?|brins?|branches?|branchettes?)\b/i, "tige", null],
  [/^(bo[iî]tes?|bocal|bocaux|pots?|sachets?|paquets?|blocs?|rouleaux?|bouteilles?|briques?|barquettes?|bacs?)\b/i, "cont", null],
  [/^(tasses?)\b/i, "ml", 250], [/^(grands?\s+)?bols?\b/i, "ml", 250], [/^verres?\b/i, "ml", 200],
  [/^noix\b(?!\s+de\s+(coco|cajou|p[eé]can|muscade))/i, "noix", 10], [/^gouttes?\b/i, "goutte", .05],
  [/^cm\b/i, "cm", null],
  [/^(lots?|pr[ée]parations?|bases?|appareils?|abaisses?|p[âa]tons?|doses?|recettes?|garnitures?|sirops?|p[âa]tes?)\b/i, "lot", null],
  [/^portions?(?=\s*(\(|$))/i, "portion", null], [/^portions?\b/i, "lot", null],
  [/^(pi[eè]ces?|morceaux?|t[êe]tes?|pieds?|cubes?|boules?|[ée]toiles?|clous?|b[âa]tons?|pav[ée]s?|filets?|cuisses?|c[oô]tes?|cœurs?|coeurs?|bulbes?|grappes?|miches?|disques?|feuilles?)\b/i, "pc", null],
];
const UNIT_OF = rest => { for(const [re,u,k] of UNITS){ const m=rest.match(re); if(m) return {u, k, len:m[0].length, txt:m[0]}; } return null; };
// début de chaîne qu'on sait mettre à l'échelle (le reste, « Pour la cuisson », « Au goût »…, reste tel quel)
const LEAD = /^\s*(?:(?:environ|env\.?|zestes?\s+d[e'’]\s*|le\s+jus\s+d[e'’]\s*|jus\s+d[e'’]\s*|optionnel\s*[,:;-]?\s*|facultatif\s*[,:;-]?\s*)\s*)?/i;
const PER = /\bpar\s+(personne|pers|crêpe|cr[eê]pe|galette|bol|pain|assiette|verre|taco|burger|part|tortilla|portion|brochette|sandwich|œuf|oeuf)/i;

// Analyse : {v, lo, hi, u, k (g ou ml par unité si connu), qual (facteur gros/petit), txt (non chiffré), per (par personne…)}
function parse(q){
  const s=String(q==null?"":q).trim();
  if(!s) return {txt:"", none:true};
  if(PER.test(s)) return {txt:s, per:true};
  let rest=s.replace(LEAD,""), v=null;
  const une=rest.match(/^(une?|un\s+demi|une\s+demi)\s+(?!filet\b|peu\b|soup[cç]on\b|trait\b)/i);
  if(une){ v=/demi/i.test(une[1])?.5:1; rest=rest.slice(une[0].length); }
  let lo, hi;
  if(v==null){
    const m=rest.match(new RegExp("^("+NUM+")(?:\\s*(?:à|-|–|ou)\\s*("+NUM+"))?"));
    if(!m) return {txt:s};
    lo=num(m[1]); hi=m[2]!=null?num(m[2]):lo; if(!(hi>=lo)) hi=lo;
    rest=rest.slice(m[0].length);
  } else lo=hi=v;
  let qual=1; const qm=rest.match(new RegExp("^\\s*((?:"+QUAL+"\\s+)*)","i"));
  if(qm && qm[1]){ qm[1].trim().split(/\s+/).forEach(w=>qual*=QUAL_K(w)); }
  const afterQual=rest.slice(qm?qm[0].length:0);
  const un=UNIT_OF(afterQual.replace(/^\s+/,""));
  let u="pc", k=null;
  if(un){ u=un.u; k=un.k; }
  if(u!=="g" && u!=="ml" && qm && qm[1]) { const tail=afterQual.trim(); if(/^(pleine?s?|bomb[ée]e?s?|rase?s?)\b/i.test(tail)) qual*=1.2; }
  const rest2=un?afterQual.replace(/^\s+/,"").slice(un.len):afterQual;
  if((u==="cs"||u==="cc") && /^\s*(pleine?s?|bomb[ée]e?s?|g[eé]n[eé]reuses?)\b/i.test(rest2)) qual*=1.3;
  if((u==="cs"||u==="cc") && /^\s*rases?\b/i.test(rest2)) qual*=0.8;
  let gEq=null;
  if(u!=="g" && u!=="ml"){ const e=s.match(new RegExp("\\(\\s*(?:environ|env\\.?|soit)?\\s*("+NUM+")\\s*(kg|g)\\b[^)]*?(chacune?s?)?\\s*\\)","i"));
    if(e){ gEq=num(e[1])*(e[2].toLowerCase()==="kg"?1000:1)*(e[3]?(lo+hi)/2:1); } }
  return {v:(lo+hi)/2, lo, hi, u, k, qual, raw:s, gEq};
}

/* ---------- 2. Catégories d'ingrédients ---------- */
// Exposants de mise à l'échelle (quantité × f^e, f = N / parts de base) : voir scaleFactor
const CATS = {
  feculent:  {label:"Féculents secs",        e:1},
  pdt:       {label:"Pommes de terre, tubercules", e:1},
  proteine:  {label:"Protéines (viande, poisson, tofu)", e:1},
  oeuf:      {label:"Œufs",                   e:1},
  legume:    {label:"Légumes",                e:1},
  fruit:     {label:"Fruits",                 e:1},
  fromage:   {label:"Fromages, laitages",     e:1},
  liquide:   {label:"Liquides de recette",    e:1},
  cuisson:   {label:"Eau de cuisson",         e:null}, // paliers, voir cookingWater
  friture:   {label:"Bain de friture",        e:0},    // même bain, plus de fournées
  patisserie:{label:"Farine, sucre, amidons", e:1},
  levure:    {label:"Levures",                e:1},    // proportionnelle à la farine (chimie de la pâte)
  gras:      {label:"Matières grasses",       e:1},    // huile à la cuillère : 0,85 (surface de la poêle)
  epice:     {label:"Sel, épices, herbes sèches", e:.75},
  aromate:   {label:"Aromates frais (ail, gingembre, herbes, piment)", e:.85},
  condiment: {label:"Sauces, condiments",     e:.9},
  autre:     {label:"Autres",                 e:1},
};
const RX = {
  cuissonEau: /^(eau|gros sel)\b(?!\s+de\s+(fleur|rose|coco|riz\b))/i,
  cuissonUse: /cuisson|cuire|bouillante|grande eau|blanchi|p[âa]tes|pocher|pochage|court-bouillon|ébullition|des nouilles|des gnocchi|des raviol/i,
  friture: /friture|frire|bain|fritures|beignets?|pour frire/i,
  huile: /^(huile|ghee|saindoux|graisse)|\bhuile\b/i,
  oeuf: /(^|[^a-z])(œ|oe)ufs?\b|jaunes? d|blancs? d.(œ|oe)uf/i,
  levure: /levure|bicarbonate|poudre [àa] lever/i,
  epice: /\bsel\b|fleur de sel|poivre(?! (vert frais|rouge|jaune|vert)\b)|[eé]pices?|cumin|paprika|curry en poudre|poudre de curry|garam|masala|ras.el|piment (en poudre|d.espelette|de cayenne|doux|fort)|chili en poudre|flocons de piment|cayenne|herbes de provence|origan|muscade|cannelle|curcuma|gingembre en poudre|gingembre moulu|cardamome|girofle|badiane|anis|safran|laurier|thym s[eé]ch|menthe s[eé]ch|zaatar|za.atar|sumac|cinq [eé]pices|five spice|glutamate|extrait|ar[oô]me|vanille|colorant|bouquet garni|graines de (cumin|coriandre|fenouil|moutarde|nigelle|carvi)|fenugrec|poivre du sichuan|coriandre (en )?poudre|coriandre moulue|cacao amer(?! en poudre)|sel et poivre/i,
  aromate: /\bail\b|gousses? d.ail|gingembre(?! en poudre| moulu)|galanga|citronnelle|piments? (frais|oiseaux?|vert|rouge|jalape|thai|serrano|habanero|bird)|jalape[nñ]o|persil|coriandre|basilic|menthe|aneth|ciboulette|ciboule|cerfeuil|estragon|thym|romarin|sauge|zestes?|kaffir|combava|feuilles? de curry|oignons? verts?|c[eé]bette|herbes fra/i,
  condiment: /sauce soja|soja sal|tamari|nuoc|n[ưu][oớ]c|sauce (de )?poisson|fish sauce|sauce (d.)?hu[iî]tre|vinaigre|moutarde|ketchup|worcester|tabasco|sriracha|harissa|p[âa]te de (curry|piment|tamarin|crevette)|gochujang|doubanjiang|miso|mirin|sak[eé]\b|shaoxing|vin de riz|jus de citron|citron.*jus|kecap|sambal|pesto|chili oil|huile pimentée|tahin|pur[eé]e de s[eé]same|anchois|c[aâ]pres|cornichons?|sauce (piquante|hoisin|teriyaki|barbecue|bbq)|liquid smoke|dashi en poudre|bouillon en (cube|poudre)|cubes? de bouillon/i,
  gras: /\bbeurre\b(?! de (cacahu|cacahou|noix|cajou|s[eé]same|amande))|\bhuile\b|ghee|saindoux|margarine|graisse/i,
  patisserie: /farine|sucre|cassonade|vergeoise|muscovado|[eé]rythritol|stevia|miel|sirop d.(agave|[eé]rable|glucose)|ma[iï]zena|f[eé]cule|amidon|poudre d.amande|amandes? en poudre|cacao|chocolat|p[eé]pites|g[eé]latine|agar|pralin|nappage|glace royale|sucre glace/i,
  pdt: /pommes? de terre|patates?\b|grenaille|manioc|igname|taro|topinambour/i,
  feculent: /p[aâ]tes(?! (feuillet|bris|sabl|[aà] (pizza|choux|tartiner|wonton|raviol|gyoza|pain|beignet|crêpe|crepe))| de (curry|piment|tamarin|sésame|sesame|crevette|haricot|miso|soja|riz gluant|cacahu|pistache|amande))|spaghett|penne|fusilli|tagliatell|fettucc|linguine|bucatini|pappardelle|macaroni|rigatoni|orecchiette|conchigli|farfalle|orzo|lasagne|cannelloni|tortellini|ravioli|ravioles|gnocchi|nouilles?|vermicelles?|udon|soba|ramen|\briz\b(?! (cuit|soufflé)| *gluant cuit)|risotto|arborio|carnaroli|semoule|couscous|boulgour|quinoa|polenta|lentilles?|pois chiches?|haricots? (rouges?|noirs?|blancs?|azuki|mungo|secs?|lingots|borlotti|cannellini|pinto)|f[eè]ves|flageolets?|pois cass[eé]s|orge|[eé]peautre|sarrasin(?! farine)|flocons d.avoine|fregola|freekeh|mil\b|teff/i,
  proteine: /poulet|volaille|dinde|pintade|caille|canard|magret|b[oœ]uf|veau|porc|agneau|mouton|chevreau|lapin|sanglier|cerf|chorizo|saucisses?|merguez|lardons?|bacon|guanciale|pancetta|jambon|prosciutto|salami|viande|steak|escalope|c[oô]tes?\b|c[oô]telettes?|filet mignon|[eé]paule|[eé]chine|jarret|souris|paleron|joue|bavette|onglet|entrec[oô]te|rumsteck|travers|ribs|poitrine|cuisses?|pilons?|blancs? de|ailes?|foie|g[eé]sier|poisson|saumon|thon|cabillaud|colin|lieu|merlu|dorade|daurade|\bbar\b|loup|sole|truite|maquereau|sardines?|bonite|espadon|crevettes?|gambas|langoustines?|calamars?|seiches?|poulpe|encornets?|moules?|palourdes?|coques?|vongole|saint-jacques|noix de st|crabe|homard|fruits de mer|surimi|tofu|tempeh|seitan|pst\b|prot[eé]ines? de soja|paneer|halloumi/i,
  fromage: /fromage|mozzarella|burrata|parmesan|parmigiano|grana|pecorino|feta|f[eé]ta|ricotta|mascarpone|cream cheese|philadelphia|comt[eé]|gruy[eè]re|emmental|ch[eè]vre|cheddar|raclette|reblochon|gorgonzola|roquefort|queso|cotija|labneh|skyr|yaourt|yogourt|fromage blanc|petit-suisse|cottage/i,
  liquide: /bouillon|fumet|fond de|\blait\b|cr[eè]me(?! de (marron|coco solide))|lait de coco|cr[eè]me de coco|\bvin\b|bi[eè]re|cidre|porto|marsala|cognac|rhum|whisky|calvados|jus\b|^eau\b|caf[eé]|expresso|th[eé]\b|sauce tomate|passata|coulis|dashi|consomm|sirop\b/i,
  legume: /tomate|oignon|[eé]chalote|carotte|courgette|aubergine|poivron|champignon|shiitake|pleurote|c[eè]pe|girolle|[eé]pinard|chou|brocoli|poireau|c[eé]leri|fenouil|navet|radis|betterave|potiron|potimarron|courge|butternut|haricots? verts?|petits? pois|pois gourmand|edamame|ma[iï]s|asperge|artichaut|endive|blette|bettes|salade|laitue|roquette|m[aâ]che|mesclun|romaine|concombre|cornichon frais|avocat|germes|pousses|bok ?choy|pak ?cho|kale|chou kale|okra|gombo|petits l[eé]gumes|l[eé]gumes|jardini|tomatillo|piments? (doux|poblano|ancho|guajillo|pasilla|mulato|secs?)|olives?|algue|nori|wakame|kombu|cresson|panais|rutabaga|salsifis|chayotte|christophine|ratatouille|soja frais|haricots? plats|pois mange/i,
  fruit: /pomme(?!s? de terre)|poire|banane|mangue|ananas|fraise|framboise|myrtille|m[uû]re|cassis|groseille|cerise|abricot|p[eê]che|nectarine|prune|pruneau|figue|datte|raisin|orange|cl[eé]mentine|mandarine|pamplemousse|citron|lime|kiwi|melon|past[eè]que|grenade|litchi|passion|papaye|goyave|coco\b|noix de coco|rhubarbe|coing|kaki|fruits? (rouges|secs|confits|de saison)|amandes?|noisettes?|noix|pistaches?|cajou|cacahu[eè]tes?|arachides?|p[eé]can|pignons?|graines|s[eé]same|chia|lin\b|tournesol|courge \(graines|cranberr|canneberge|baies/i,
};
// classement d'un ingrédient (nom, texte de quantité)
function classify(name, q){
  const n=String(name||"").toLowerCase().replace(/\s+/g," ").trim(), qs=String(q||"").toLowerCase(), both=n+" | "+qs;
  const head=n.replace(/\(.*?\)/g," ").trim();
  if(RX.cuissonEau.test(head) && (/cuisson|cuire|grande eau|blanchi|pocher|court-bouillon/.test(qs) || (RX.cuissonUse.test(both) && (()=>{ const p=parse(q); return p.v!=null && p.u==="ml" && p.v*p.k>=500; })()))) return "cuisson";
  if(RX.huile.test(head) && (RX.friture.test(both) || /^huile de friture/.test(head))) return "friture";
  if(/^(huile|beurre|ghee|saindoux)/.test(head) && /^\s*(pour (la|le|les) (cuisson|po[eê]le|wok|plaque|moule|plat)|pour (huiler|graisser|badigeonner|beurrer))/.test(qs)) return "gras";
  if(RX.oeuf.test(head) && !/(œufs?|oeufs?) de (poisson|saumon|lump|truite)|nouilles|p[âa]tes|tarama|pain|blanc de poulet/.test(head)) return "oeuf";
  if(RX.levure.test(head) && !/levure (di[eé]t[eé]tique|maltée|nutritionnelle)/.test(head)) return "levure";
  // l'ordre suit le mot principal : « Lait de coco » est un liquide, « Sucre de palme » un sucre, « Farine de riz » une farine
  const first = head.split(/[ ,:/(]/)[0];
  if(/^graines? de (cumin|coriandre|fenouil|moutarde|nigelle|carvi|fenugrec|cardamome|anis|pavot)/.test(head) || /^(cumin|coriandre|fenouil|moutarde) en graines/.test(head)) return "epice";
  if(/^(sel|poivre|[eé]pices?|cumin|paprika|curcuma|cannelle|muscade|origan|safran|garam|ras|extrait|ar[oô]me|vanille|gousse de vanille|badiane|cardamome|girofle|laurier|zaatar|sumac|piment|flocons|herbes|thym|bouquet)$/.test(first) && RX.epice.test(head) && !RX.aromate.test(head.replace(/piment (en poudre|d.espelette|de cayenne|doux|fort)|thym s[eé]ch\w*|menthe s[eé]ch\w*/,""))) return "epice";
  if(/^(farine|sucre|cassonade|ma[iï]zena|f[eé]cule|amidon|cacao|chocolat|poudre)$/.test(first) && RX.patisserie.test(head)) return "patisserie";
  if(/^(lait|cr[eè]me|bouillon|fumet|vin|bi[eè]re|jus|eau|caf[eé]|dashi|sirop|coulis|passata)$/.test(first) && RX.liquide.test(head) && !/^(jus de (citron|lime|yuzu))/.test(head)) return /^sirop\b/.test(head)&&!/sirop d.(agave|[eé]rable)/.test(head)?"liquide":(/^sirop d/.test(head)?"patisserie":"liquide");
  if(/^(huile|beurre|ghee|saindoux|margarine|graisse)$/.test(first) && RX.gras.test(head)) return "gras";
  if(RX.condiment.test(head) && !RX.proteine.test(head.replace(/anchois/,"")) || /^(sauce|vinaigre|moutarde|ketchup|mayonnaise|harissa|miso|mirin|tahini|nuoc|gochujang|doubanjiang|sambal|pesto|kecap|tamari)\b/.test(head)) return /^mayonnaise|^pesto|^sauce tomate/.test(head)?"autre":"condiment";
  if(RX.pdt.test(head)) return "pdt";
  if(RX.feculent.test(head) && !/germes|pousses|farine|vinaigre|galettes? de riz|feuilles? de riz|papier de riz|lait de riz|pain|cr[eè]me de riz|sirop|riz (cuit|souffl)|flocons de riz|semoule de ma[iï]s fine|f[eé]cule/.test(head)) return "feculent";
  if(RX.proteine.test(head) && !/bouillon|fond de|fumet|sauce|graisse|cubes? de bouillon|g[eé]latine|bouillon dashi|jus de/.test(head)) return "proteine";
  if(RX.fromage.test(head)) return "fromage";
  if(RX.epice.test(head) && !RX.aromate.test(head)) return "epice";
  if(RX.aromate.test(head)) return "aromate";
  if(RX.levure.test(head)) return "levure";
  if(RX.patisserie.test(head)) return "patisserie";
  if(RX.gras.test(head)) return "gras";
  if(RX.liquide.test(head)) return "liquide";
  if(RX.legume.test(head)) return "legume";
  if(RX.fruit.test(head)) return "fruit";
  if(RX.epice.test(head)) return "epice";
  return "autre";
}

/* ---------- Masse d'une pièce (g) pour les ingrédients courants ---------- */
// [regex sur le nom, g par pièce ; pour « botte/poignée/tranche/feuille/cont/cm/tige » : g par unité]
const PIECE_G = [
  [/jaunes? d/i,18],[/blancs? d.(œ|oe)uf/i,35],[/(œ|oe)ufs? de caille/i,10],[/(^|[^a-z])(œ|oe)ufs?\b/i,55],
  [/gousses? d.ail|\bail\b/i,5],[/[eé]chalote/i,30],[/oignons? (verts?|nouveaux?|blancs? frais)|ciboule|c[eé]bette/i,15],[/oignon/i,150],
  [/tomates? cerises?/i,15],[/tomate/i,120],[/patates? douces?/i,300],[/pommes? de terre|grenaille/i,150],
  [/carotte/i,100],[/courgette/i,200],[/aubergine/i,300],[/poivron/i,150],[/concombre/i,300],[/poireau/i,200],
  [/c[eé]leri(?!-rave)/i,50],[/c[eé]leri-rave/i,700],[/fenouil/i,250],[/brocoli/i,400],[/chou-fleur|chou fleur/i,800],
  [/chou (chinois|pointu)|bok ?choy|pak ?cho/i,300],[/\bchou\b/i,900],[/salade|laitue|romaine/i,300],[/avocat/i,170],
  [/champignon|shiitake/i,20],[/piments? (oiseaux?|thai|bird)/i,2],[/piment|jalape/i,15],[/courge|butternut|potimarron/i,1000],
  [/citrons? verts?|lime/i,60],[/citron/i,110],[/orange/i,200],[/pommes?\b/i,150],[/poire/i,160],[/banane/i,120],[/mangue/i,350],
  [/ananas/i,1200],[/p[eê]che|nectarine/i,150],[/abricot/i,45],[/figue/i,50],[/datte/i,15],
  [/blancs? de (poulet|dinde)|escalope|filets? de poulet/i,150],[/c[oô]tes? de (porc|veau)|[eé]chine/i,220],[/c[oô]telettes?/i,90],[/c[oô]te de b[oœ]uf/i,1000],[/sole|maquereau|truite|rouget/i,300],[/dorade|daurade|\bbar\b|loup/i,400],[/cuisses? de lapin/i,200],[/boulettes?/i,30],[/paneer/i,200],[/halloumi/i,250],[/cuisses? de (poulet|canard)|hauts? de cuisse/i,220],[/pilons?/i,110],
  [/poulet (entier|fermier)|^poulet$/i,1500],[/magret/i,350],[/saucisses?|merguez|chorizo/i,70],[/steak|bavette|onglet|entrec[oô]te|pav[ée]|filets? de (saumon|cabillaud|poisson|bar|dorade|lieu|colin)/i,140],
  [/filets? d.anchois|anchois/i,4],[/crevettes?|gambas/i,20],[/tortillas?/i,40],[/pains? pita|pita/i,70],[/naan/i,90],[/galettes? de riz|feuilles? de riz/i,10],
  [/lasagne/i,20],[/feuilles? (de )?(filo|phyllo|brick)/i,15],[/nori/i,3],[/baguette/i,250],[/pain/i,40],
  [/tofu/i,400],[/mozzarella|burrata/i,125],[/yaourt/i,125],[/p[âa]te (feuillet|bris|sabl)|abaisse|rouleau/i,230],
];
const BOTTE_G = n => /[eé]pinard|blette|cresson|roquette|radis|asperge|carotte/i.test(n)?300 : 30;
const POIGNEE_G = n => /[eé]pinard|roquette|pousse|salade|m[aâ]che|feuilles?|germes|kale/i.test(n)?40 : /persil|coriandre|basilic|menthe|aneth|ciboulette|herbe/i.test(n)?15 : 35;
const TRANCHE_G = n => /jarret|osso|gigot|r[oô]ti|darne|thon frais|espadon|veau|porc|b[oœ]uf|agneau/i.test(n)?250 : /saumon fum/i.test(n)?25 : /pain|brioche|mie/i.test(n)?35 : /jambon|prosciutto|bacon|lard/i.test(n)?25 : /fromage|cheddar|emmental|gouda/i.test(n)?20 : /citron|gingembre/i.test(n)?5 : /ananas/i.test(n)?80 : 30;
const FEUILLE_G = n => /lasagne/i.test(n)?20 : /filo|phyllo|brick|pastilla/i.test(n)?15 : /nori|algue/i.test(n)?3 : /chou|vigne|bananier|laitue|salade/i.test(n)?20 : /gélatine|gelatine/i.test(n)?2 : 0.5;
// densité (g par ml) des ingrédients mesurés en volume
const DENS = n => /farine|f[eé]cule|ma[iï]zena|cacao|poudre d.amande|amandes? en poudre|flocons|noix de coco r[aâ]p/i.test(n)?.55 : /sucre glace/i.test(n)?.6 : /sucre|cassonade/i.test(n)?.85 : /huile/i.test(n)?.92 : /riz|semoule|lentille|quinoa|boulgour/i.test(n)?.8 : /miel|sirop/i.test(n)?1.4 : 1;
const CONT = (n,raw) => { const g=String(raw).match(/(\d+(?:[.,]\d+)?)\s*(g|ml|cl)\b/i); if(g) return (+g[1].replace(",","."))*(g[2].toLowerCase()==="cl"?10:1);
  // « 2 pots » (gâteau au yaourt) : un pot de 125 ml, converti en grammes selon la densité de l'ingrédient
  if(/^\s*[\d/½,.]+\s*pots?\b/i.test(raw) && !/yaourt|cr[eè]me/i.test(n)) return 125*DENS(n);
  return /levure/i.test(n)?10 : /sucre vanill/i.test(n)?7.5 : /yaourt/i.test(n)?125 : /p[âa]te|abaisse|rouleau/i.test(n)?230 : /tofu/i.test(n)?400 : /mozzarella/i.test(n)?125 : 400; };
const SPOON_G = (n, u) => { const f=u==="cs"?1:1/3;
  return f*( /farine|ma[iï]zena|f[eé]cule|cacao|poudre|[eé]pices?|paprika|cumin|curry|cannelle/i.test(n)?8 : /sucre|sel|cassonade/i.test(n)?13 : /miel|sirop|p[âa]te|concentr|beurre de|tahin|miso/i.test(n)?20 : 15 ); };
// masse (g) ou volume (ml) d'une quantité analysée ; null si inconnu
function grams(p, name){
  if(!p || p.v==null) return null;
  if(p.gEq) return p.gEq;
  const n=String(name||""), v=p.v*(p.qual||1);
  switch(p.u){
    case "g": case "ml": return p.v*p.k;
    case "cs": case "cc": return v*SPOON_G(n,p.u);
    case "pincée": return v*.5;
    case "gousse": return v*5;
    case "noix": return v*10;
    case "goutte": return 0;
    case "botte": return v*BOTTE_G(n);
    case "poignée": return v*POIGNEE_G(n);
    case "tranche": return v*TRANCHE_G(n);
    case "feuille": return v*FEUILLE_G(n);
    case "tige": return v*(/citronnelle|c[eé]leri|rhubarbe/i.test(n)?40:3);
    case "cm": return v*5;
    case "cont": return v*CONT(n,p.raw);
    case "pc": { const e=PIECE_G.find(([re])=>re.test(n)); return e ? v*e[1] : RX.proteine.test(n) && !/bouillon|sauce|fond/i.test(n) ? v*150 : null; }
    default: return null;
  }
}

/* ---------- 3. Nombre de parts de la recette d'origine ---------- */
// Portions de référence par personne, pour un plat principal (×0,6 en snack ou entrée, ×0,75 en accompagnement).
// Repères courants de cuisine familiale et de restauration (poids crus, sauf mention).
const REF = [
  // [libellé, regex sur le nom, g (ou ml) par personne, catégorie exigée]
  ["feuilles de lasagne (gratin)", /lasagne|cannelloni/i, 60, "feculent"],
  ["pâtes fraîches, gnocchi",  /ravioles|(p[aâ]tes|tagliatelle|ravioli|tortellini|lasagne|nouilles?|udon|ramen).*(fra[iî]ches?|cuites?)|gnocchi|gnudi|udon|nouilles? fra/i, 130, "feculent"],
  ["riz cuit",                 /riz.*cuit|cuit.*riz/i, 180, null],
  ["pâtes sèches",             /p[aâ]tes|spaghett|penne|fusilli|tagliatell|fettucc|linguine|bucatini|pappardelle|macaroni|rigatoni|orecchiette|conchigli|farfalle|orzo|lasagne|cannelloni/i, 90, "feculent"],
  ["nouilles sèches",          /nouilles?|vermicelles?|soba|udon|ramen|mian/i, 80, "feculent"],
  ["riz cru",                  /\briz\b|risotto|arborio|carnaroli/i, 70, "feculent"],
  ["semoule, boulgour, quinoa, polenta", /semoule|couscous|boulgour|quinoa|polenta|fregola|freekeh|sarrasin|[eé]peautre|orge|mil\b|avoine/i, 70, "feculent"],
  ["légumineuses cuites ou en boîte", /(lentilles?|pois chiches?|haricots?|f[eè]ves|flageolets?).*(cuit|bo[iî]te|conserve|égoutt|egoutt)/i, 130, "feculent"],
  ["légumineuses sèches",      /lentilles?|pois chiches?|haricots?|f[eè]ves|flageolets?|pois cass|dal\b/i, 60, "feculent"],
  ["pommes de terre, tubercules", /pommes? de terre|patates?|grenaille|manioc|igname|taro|topinambour/i, 250, "pdt"],
  ["viande ou volaille avec os", /cuisses?|pilons?|hauts? de cuisse|osso|jarret|(?<!entre)c[oô]tes? de b|travers|ribs|poulet (entier|fermier|coup)|^poulet\b(?! (hach|émin|en d))|ailes?|souris|carcasse|queue de b|avec os|carr[ée] d|gigot|canard entier/i, 250, "proteine"],
  ["viande hachée",            /hach[eé]e?|kefta|chair [àa] saucisse/i, 125, "proteine"],
  ["moules, coquillages",      /moules?|palourdes?|coques?|vongole/i, 400, "proteine"],
  ["crevettes, calamars",      /crevettes?|gambas|langoustines?|calamars?|seiches?|encornets?|poulpe/i, 130, "proteine"],
  ["tofu, tempeh, seitan, paneer", /tofu|tempeh|seitan|paneer|halloumi|pst\b|prot[eé]ines? de soja/i, 130, "proteine"],
  ["lardons, charcuterie",     /lardons?|bacon|guanciale|pancetta|jambon|prosciutto|chorizo|salami|saucisson|saucisses?|merguez/i, 45, "proteine"],
  ["viande, volaille, poisson sans os", /./, 150, "proteine"],
];
const REF_MIJOTE = 200; // viande à braiser (bourguignon, daube, blanquette…) : 200 g crus par personne
const median = a => { const s=[...a].sort((x,y)=>x-y), m=s.length>>1; return s.length%2 ? s[m] : (s[m-1]+s[m])/2; };
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
// type de recette (pour le choix des règles)
function kindOf(r){
  const g0=r.grp || (r.ty==="Dessert"?"sucre":r.ty==="Sauce"?"sauce":r.ty==="Side"?"accomp":r.ty==="Snack"?"snack":"plat");
  // Pâtisserie = dessert ; Boulangerie = dessert (viennoiseries, brioches) ou accompagnement (pains, type d'origine Side)
  const grp = g0==="patisserie" ? "sucre" : g0==="boulangerie" ? (r.ty==="Side"?"accomp":"sucre") : g0;
  const nm=r.n||"";
  const soupe = r.ca==="Soupe" || r.sub==="soupe" || /soupe|velout|ramen|ph[ởo]\b|pho |laksa|congee|jook|pozole|tom yum|tom kha|minestrone|gaspacho|gazpacho|bouillabaisse|borscht|harira|potage|[cç]orba|caldo|ajo blanco|ribollita/i.test(nm);
  const crepe = /cr[eê]pes?|galettes? (de )?(bl[eé] noir|sarrasin|bretonne|compl)|pancakes?|gaufres?|blinis?|dorayaki|b[aá]nh x[eè]o|jianbing|okonomiyaki|socca/i.test(nm);
  const steps=(r.s||[]).join(" ");
  // moule à gâteau ou à tarte (la taille change avec le nombre de parts) ; les ramequins et caissettes, eux, se comptent
  const mould = grp==="sucre" && !crepe && !/sans moule/i.test(nm) && /\b(moule|cercle|plat [àa] (gratin|tarte|four)|terrine|tourti[eè]re)/i.test(steps)
    && !/(ramequins?|caissettes?|verrines?|moules? [àa] (muffins?|madeleines?|financiers?|canel[eé]s?)|empreintes?)/i.test(steps);
  const mijote = r.sub==="mijote" || /bourguignon|daube|blanquette|navarin|carbonnade|pot-au-feu|osso|brais|confit|goulash|stroganoff|coq au vin|tajine|tagine|cassoulet|rago[uû]t|mijot|curry|rendang|birria|barbacoa|carnitas|cochinita|chili con/i.test(nm);
  const sauce = grp==="sauce" || r.sub==="dip";
  return {grp, soupe, crepe, mould, mijote, sweet:grp==="sucre", sauce};
}
// portion d'une sauce selon son usage
function saucePortion(r){
  const n=r.n||"";
  if(/rag[uù]|bolo|marinara|arrabbiata|sauce tomate|pomodoro|amatriciana|puttanesca|sugo|sauce (au|à la) viande|curry|cr[eè]me p[aâ]tissi|cr[eè]me anglaise/i.test(n)) return [150,"sauce servie en plat ou garniture"];
  if(r.sub==="dip" || /houmous|hummus|baba|caviar|tzatziki|guacamole|dip|tapenade|tarama|labneh|muhammara|zaalouk|melitzano|skordalia|tirokafteri|ktipiti|salsa|pico de gallo|queso|rillettes|trempette|tartinade/i.test(n)) return [100,"dip, tartinade"];
  if(/b[eé]chamel|mornay|sauce blanche|velout[eé]/i.test(n)) return [100,"sauce de gratin ou nappage"];
  if(/hollandaise|b[eé]arnaise|beurre blanc|mayonnaise|a[iï]oli|rouille|gribiche|tartare/i.test(n)) return [50,"sauce émulsionnée"];
  if(/caramel|chocolat|coulis|chantilly|ganache|cr[eè]me/i.test(n)) return [60,"sauce sucrée"];
  return [40,"condiment, sauce d'accompagnement"];
}
// expansion des lignes « 1 lot » dont les doses sont dans le nom (« Épices : 1 càs cumin, 1 càc paprika »)
const SEG_SPLIT = /\s*(?:,|\+|;|\bet\b)\s*(?=(?:\d|[½¼¾]|une?\s))/i;
function segmentsOf(name){
  const body=String(name).replace(/^[^:]{0,60}:\s*/,"");
  if(!/\d/.test(body)) return [];
  return body.replace(/[()]/g," ").split(SEG_SPLIT).map(s=>s.trim()).filter(s=>new RegExp("^"+NUM).test(s)||/^une?\s/i.test(s))
    .map(s=>{ const p=parse(s), m=s.replace(new RegExp("^"+NUM+"(\\s*(à|-)\\s*"+NUM+")?\\s*"),"");
      const un=UNIT_OF(m); const nm=(un?m.slice(un.len):m).replace(/^\s*(de |d['’])/i,"").trim(); return {p, name:nm, cat:classify(nm, s)}; })
    .filter(x=>x.name && !/^(#|recette)/i.test(x.name));
}
// une ligne « 1 lot / 1 préparation / 1 pâte » dont les doses sont dans le nom
const isLot = l => l.p.u==="lot" || l.p.v==null || (l.p.v===1 && !["g","ml","cs","cc","pincée"].includes(l.p.u));
// masse cuite des féculents secs (pour comparer à une assiette) : pâtes ×2,2, riz et céréales ×2,7, légumineuses ×2,5
const cookedMass = (l, long) => long && (l.cat==="legume"||l.cat==="fruit"||l.cat==="liquide") ? l.g*(l.cat==="legume"?.6:l.cat==="liquide"?.5:.7) : l.cat==="feculent" && !/cuit|bo[iî]te|fra[iî]ch|égoutt|egoutt/i.test(l.name) ? l.g*(/lentille|pois chiche|haricot|f[eè]ve|flageolet|pois cass|dal\b/i.test(l.name)?2.5:/p[aâ]tes|spaghett|penne|fusilli|tagliat|linguine|macaroni|rigatoni|nouille|vermicelle|lasagne|orzo|soba|udon/i.test(l.name)?2.2:2.7) : l.g;
// lignes analysées d'une recette (cache par recette)
const CACHE = new Map();
const rkey = r => r.id+"|"+r.i.length+"|"+r.i.map(x=>x.join("=")).join("¦").length+"|"+(r.i[0]||[]).join("=");
function lines(r){
  const key=rkey(r);
  let L=CACHE.get(key); if(L) return L;
  L=r.i.map(([name,q])=>{
    const p=parse(q), cat=classify(name,q);
    const segs = /:\s*[^:]*\d/.test(name) || (p.u==="lot" && /\d/.test(name)) ? segmentsOf(name) : [];
    return {name, q, p, cat, g:grams(p,name), segs};
  });
  CACHE.set(key,L); return L;
}
// estimation : {base, why:[{label, g, ref, n}], src}
function baseServings(r){
  const L=lines(r), K=kindOf(r), est=[];
  // 1) quantité donnée en portions (« Riz cuit : 4 portions ») : c'est la meilleure information
  const por=L.find(l=>l.p.u==="portion" && l.p.v>=2);
  if(por) return {base:Math.round(clamp(por.p.v,1,12)), why:[{label:"« "+por.q+" » ("+por.name+")", n:por.p.v}], src:"portions"};
  const scale = K.grp==="snack" ? .6 : K.grp==="accomp" ? .75 : 1;
  // tous les ingrédients chiffrés, lignes composées comprises
  const all=[]; L.forEach(l=>{ if(l.segs.length && isLot(l)) l.segs.forEach(s=>all.push({name:s.name, p:s.p, cat:s.cat, g:grams(s.p,s.name), seg:true})); else all.push(l); });
  const eaten = all.filter(l=>l.g!=null && !["cuisson","friture"].includes(l.cat) && !(/^eau\b/i.test(l.name)&&!K.soupe));
  const long = (+r.c||+r.cook||0)>=25 && !/sans cuisson|cru/i.test((r.m||"")+" "+(r.mr||""));   // cuisson longue : légumes et fruits réduits
  const mass = eaten.reduce((s,l)=>s+l.g,0), cooked = eaten.reduce((s,l)=>s+cookedMass(l,long),0);
  // « 24 bâtons (pour 12 pains) », « pour 6 personnes »
  const pour = L.map(l=>String(l.q).match(/pour (\d+) (personnes?|parts?|portions?|pains|crêpes|galettes|pièces|croissants|brioches|muffins|cookies|biscuits)/i)).find(Boolean);
  if(pour) return {base:Math.round(clamp(+pour[1],1,12)), why:[{label:"« "+pour[0]+" »", n:+pour[1]}], src:"texte"};
  const flour = all.filter(l=>/farine|f[eé]cule|ma[iï]zena/i.test(l.name) && !/pour (le plan|fariner|saupoudrer)/i.test(l.q||"") && l.g).reduce((s,l)=>s+l.g,0);
  // crêpes, pancakes, galettes, gaufres : 60 g de farine par personne (250 g de farine : 4 personnes, une quinzaine de crêpes)
  if(K.crepe && flour>0) return {base:Math.round(clamp(flour/(60*(K.grp==="snack"?.6:1)),1,12)), why:[{label:"farine de la pâte (60 g par personne)", g:flour, ref:60, n:flour/60}], src:"crepe"};
  if(K.sauce){
    const meat=all.filter(l=>l.cat==="proteine"&&l.g).reduce((s,l)=>s+l.g,0);
    if(meat>=200) return {base:Math.round(clamp(meat/100,2,12)), why:[{label:"viande de la sauce (100 g par personne)", g:meat, ref:100, n:meat/100}], src:"sauce"};
    const [part,lab]=saucePortion(r); const n=cooked/part;
    return {base:Math.round(clamp(n||4,2,12)), why:[{label:"masse totale ("+lab+", "+part+" g par personne)", g:mass, ref:part, n}], src:"sauce"}; }
  if(K.sweet){
    // desserts : masse totale / part. Gâteaux secs 100 g, tartes, flans et desserts aux fruits 150 g, crèmes 130 g, viennoiseries 90 g
    const n=r.n||"";
    // crêpes, pancakes, gaufres déjà faits, comptés à la pièce : 2 par personne (Crêpes Suzette : 8 crêpes = 4)
    const pcs=all.find(l=>/cr[eê]pes?|pancakes?|galettes?|gaufres?|blinis?/i.test(l.name) && l.p && l.p.u==="pc" && l.p.v>=2);
    if(pcs) return {base:Math.round(clamp(pcs.p.v/2,1,12)), why:[{label:"crêpes ou galettes (2 par personne)", n:pcs.p.v/2}], src:"dessert"};
    // riz, tapioca ou sagou crus d'un dessert sans beaucoup de liquide (mango sticky rice) : 60 g de riz par personne (pas la semoule des gâteaux)
    const grain=all.filter(l=>/\briz\b|tapioca|sagou|\bsago\b/i.test(l.name) && !/farine|lait de riz|feuilles? de riz|vinaigre/i.test(l.name) && l.g).reduce((s,l)=>s+l.g,0);
    const pearls=all.filter(l=>/tapioca|sagou|\bsago\b/i.test(l.name) && l.g).reduce((s,l)=>s+l.g,0), rice=grain-pearls, nG=rice/60+pearls/30;
    const liquid=all.filter(l=>l.cat==="liquide" && l.g).reduce((s,l)=>s+l.g,0);
    // seulement si le grain fait l'essentiel (riz gluant) ; un riz au lait (1 l de lait) garde l'estimation par la masse
    if(grain>=80 && liquid<=2*grain) return {base:Math.round(clamp(nG,1,12)), why:[{label:"riz (60 g) ou perles de tapioca (30 g) crus par personne", g:grain, n:nG}], src:"dessert"};
    const part = /tarte|tatin|clafoutis|\bfar\b|flan|cheesecake|crumble|charlotte|tiramisu|trifle|pavlova|baklava|knafeh|galaktobour|bougatsa|tres leches|fraisier|entremets/i.test(n) ? 150
      : r.sub==="cremes" ? 130 : (r.grp==="boulangerie" || r.sub==="petitdej" || r.sub==="boulangerie") ? 90 : 100;
    return {base:Math.round(clamp(cooked/part || 4,1,12)), why:[{label:"masse du dessert (fruits cuits réduits ; "+part+" g la part)", g:cooked, ref:part, n:cooked/part}], src:"dessert"};
  }
  // 2) composants principaux : féculents, pommes de terre, protéines (somme en portions de référence)
  const groups={}, add=(fam,label,g,ref,gc=g)=>{ const G=groups[fam]||(groups[fam]={label:[],n:0,g:0,parts:[]}); G.parts.push(g/(ref*scale)); G.g+=g; G.gc=(G.gc||0)+gc; G.label.push(label);
    // féculents : le principal compte en entier, les autres (pois chiches d'un couscous…) pour moitié ; protéines : on additionne
    G.n = fam==="feculent" ? (()=>{ const ps=[...G.parts].sort((a,b)=>b-a); return ps[0]+ps.slice(1).reduce((x,y)=>x+y/2,0); })() : G.parts.reduce((x,y)=>x+y,0); };
  all.forEach(l=>{
    if(l.g==null || l.g<=0) return;
    if(r.sub==="salade" && !(l.cat==="feculent" && cookedMass(l,long)>=.15*cooked)) return;  // salade : c'est la masse qui compte
    if(/riz.*cuit/i.test(l.name)) return add("feculent","riz cuit",l.g,180);
    if(!["feculent","pdt","proteine"].includes(l.cat)) return;
    const ref=REF.find(([,re,,c])=>(!c||c===l.cat) && re.test(l.name)); if(!ref) return;
    if(l.cat==="pdt" && cooked>0 && l.g<.4*cooked && !/pommes? de terre|patate|gratin|pur[eé]e|parmentier|r[oö]sti|frites|tartiflette|aligot|potatoes|aloo|tortilla/i.test(r.n||"")) return; // pommes de terre parmi d'autres légumes
    const charcut = ref[0].startsWith("lardons");
    const fam = l.cat==="proteine" ? (charcut?"charcut":"proteine") : l.cat;
    const g = l.cat==="proteine" && K.mijote && ref[2]===150 ? REF_MIJOTE : ref[2];
    // pièces de viande ou de poisson d'une portion (côte, escalope, steak, pavé, cuisse, filet…) : une par personne
    const pw=l.p.gEq ? l.p.gEq/l.p.v : (PIECE_G.find(([re])=>re.test(l.name))||[0,150])[1];
    if(l.cat==="proteine" && l.p.u==="pc" && pw>=120 && pw<=450 && !/entier|coup[ée]|morceaux/i.test(l.name+" "+l.q))
      return add("proteine","pièces de viande ou de poisson (une par personne)", l.p.v*ref[2]*scale, ref[2], cookedMass(l,long));
    add(fam, g===REF_MIJOTE?"viande à mijoter":ref[0], l.g, g, cookedMass(l,long));
  });
  // composant minoritaire (moins de 12 % de l'assiette, féculents mis à part) : pas un vote
  for(const k in groups) if(k!=="feculent" && cooked>0 && groups[k].gc<.12*cooked) delete groups[k];
  if(groups.charcut){ if(!groups.proteine) groups.proteine=groups.charcut; delete groups.charcut; } // lardons : composant seulement s'il n'y a pas d'autre protéine
  // pâte fraîche faite maison (raviolis, nouilles, manti, gyoza) : 100 g de farine par personne
  if(!groups.feculent && flour>=150 && K.grp!=="sucre" && !/pizza|calzone|pide|focaccia|tarte|quiche|tourte|pain|naan|pita/i.test(r.n||"") && /p[aâ]tes?|nouilles?|ravio|manti|gyoza|jiaozi|dumpling|biang|udon|pelmeni|momo|gnocchi|wonton|pierogi|spaetzle/i.test((r.n||"")+" "+all.filter(l=>/farine/i.test(l.name)).map(l=>l.name).join(" ")))
    add("feculent","farine de pâte fraîche (100 g par personne)",flour,100);
  if(/tarte|quiche|tourte|pissaladi|flammekueche|tarte flamb/i.test(r.n||"")){
    const ab=all.filter(l=>/p[âa]te|abaisse|rouleau/i.test(l.name+" "+l.q) && ["lot","cont","pc"].includes(l.p.u) && l.p.v).reduce((s,l)=>s+l.p.v,0);
    if(ab>0){ const per=K.grp==="snack"?6:4; est.push({label:"pâte à tarte ("+per+" parts par abaisse)", g:null, ref:per, n:ab*per}); } }
  if(/pizza|calzone|pide|focaccia|man.ouch|lahmacun/i.test(r.n||"") && flour>0) est.push({label:"farine de pâte à pizza (125 g par personne)", g:flour, ref:125, n:flour/125});
  // œufs comme plat (omelette, shakshuka…) : 2 par personne
  const eggs=all.filter(l=>l.cat==="oeuf" && l.p.u==="pc" && l.p.v && !/jaune|blanc/i.test(l.name));
  if((r.sub==="oeufs" || /omelette|shakshuka|chakchouka|frittata|tortilla de patatas|[oœ]ufs? (brouill|cocotte|mimosa|b[eé]n[eé]dicte|au plat|mollets?|durs?)|huevos|tamagoyaki|kuku|menemen|brik/i.test(r.n||"")) && eggs.length){
    const n=eggs.reduce((s,l)=>s+l.p.v,0); est.push({label:"œufs (2 par personne)", g:null, ref:2, n:n/(2*scale)}); }
  for(const k in groups){ const G=groups[k]; est.push({label:[...new Set(G.label)].join(" + "), g:G.g, n:G.n}); }
  // 3) soupe : 400 ml par personne (liquides + solides), compte double face aux composants
  if(K.soupe){ const vol=all.filter(l=>l.g!=null && !["friture","epice","condiment","gras","aromate"].includes(l.cat) && !(l.cat==="cuisson"&&!/bouillon/i.test(l.name))).reduce((s,l)=>s+l.g,0);
    if(vol>0){ const e={label:"volume de soupe (400 ml par personne)", g:vol, ref:400, n:vol/400}; est.push(e, {...e, dup:true}); } }
  // 4) masse totale de l'assiette (féculents comptés cuits) : un vote de plus, sauf pour les soupes
  if(!K.soupe && cooked>0){
    const starch = all.some(l=>(l.cat==="feculent"||l.cat==="pdt"||/riz.*cuit|pain|p[aâ]te|tortilla|galette|farine|wrap|naan|pita|bao/i.test(l.name)) && l.g);
    const plate = K.grp==="snack" ? 200 : K.grp==="accomp" ? 250 : r.sub==="salade" ? 300 : starch ? 400 : 300;
    est.push({label:"masse de l'assiette ("+plate+" g, féculents cuits)", g:cooked, ref:plate, n:cooked/plate, mass:true});
  }
  if(!est.length) return {base:4, why:[{label:"aucune quantité exploitable : 4 par défaut", n:4}], src:"defaut"};
  // Règle : deux composants ou plus : leur médiane. Un seul : moyenne géométrique pondérée 2/3 composant, 1/3 masse de l'assiette.
  // Aucun : la masse de l'assiette.
  const C=est.filter(e=>!e.mass), M=est.find(e=>e.mass);
  const n = C.length>=2 ? median(C.map(e=>e.n)) : C.length===1 ? (M ? Math.pow(C[0].n,2/3)*Math.pow(M.n,1/3) : C[0].n) : M.n;
  return {base:Math.round(clamp(n,1,12)), why:est.filter(e=>!e.dup), src:"composants"};
}

/* ---------- 4. Mise à l'échelle ---------- */
const fmtNum = (x, dec=2) => { const r=Math.round(x*100)/100; let s=r.toFixed(dec).replace(/\.?0+$/,""); return s.replace(".",","); };
const FRAC = {0:"",.25:"¼",.5:"½",.75:"¾"};
const fmtFrac = x => { const w=Math.floor(x+1e-9), f=Math.round((x-w)*4)/4; if(f===1) return String(w+1); return w ? (FRAC[f]?`${w} ${FRAC[f]}`:String(w)) : (FRAC[f]||"0"); };
const roundTo = (x, step) => Math.round(x/step)*step;
const gStep = g => g<5?.5 : g<25?1 : g<100?5 : g<500?10 : g<1000?25 : g<2000?50 : 100;
const mlStep = ml => ml<20?5 : ml<60?5 : ml<300?10 : ml<1000?25 : 100;
// facteur effectif d'une ligne
function effFactor(f, cat, u, K){
  if(f===1) return 1;
  let e=CATS[cat]?.e ?? 1;
  if(cat==="gras" && (u==="cs"||u==="cc") && !(K&&K.sweet)) e=.85;      // huile de cuisson : surface de la poêle
  if(cat==="epice" && K && K.sweet && /cannelle|vanille|cacao/.test("")) e=1;
  if(e===0) return 1;
  return Math.pow(f,e);
}
// arrondi d'une valeur selon l'unité et l'ingrédient : renvoie la valeur arrondie
function roundVal(v, u, name, cat){
  const n=String(name||"");
  switch(u){
    case "g": return v<1 ? Math.max(.5,roundTo(v,.5)) : Math.max(1, roundTo(v,gStep(v)));
    case "ml": return Math.max(5, roundTo(v,mlStep(v)));
    case "cs": case "cc": return v<2 ? Math.max(.25,roundTo(v,.25)) : v<6 ? roundTo(v,.5) : Math.round(v);
    case "pincée": case "goutte": case "noix": return Math.max(1,Math.round(v));
    case "gousse": case "tranche": case "feuille": case "tige": return Math.max(1,Math.round(v));
    case "cm": return Math.max(1,roundTo(v,.5));
    case "cont": return v<2 ? Math.max(.25,roundTo(v,.25)) : v<3 ? roundTo(v,.5) : Math.round(v);   // pots, sachets, boîtes : au quart jusqu'à 2
    case "botte": case "poignée": case "lot": return v<3 ? Math.max(.5,roundTo(v,.5)) : Math.round(v);
    case "pc": {
      if(cat==="oeuf") return Math.max(1,Math.round(v+1e-9));
      const e=PIECE_G.find(([re])=>re.test(n)), g=e?e[1]:0;
      // grosses pièces (légumes, fruits, ≥ 100 g) : à la demi-unité jusqu'à 3 ; le reste (épices entières, petites pièces, protéines) : à l'unité
      if(g>=100 && (cat==="legume"||cat==="fruit"||cat==="pdt"||cat==="autre")) return v<.375 ? .25 : v<3 ? roundTo(v,.5) : Math.round(v);
      return Math.max(1,Math.round(v));
    }
    default: return v;
  }
}
// texte d'une valeur (unités de masse et volume converties vers la plus lisible)
function unitText(v, u, srcUnit){
  if(u==="g"){ if(v>=1000) return fmtNum(v/1000)+" kg"; return fmtNum(v)+" g"; }
  if(u==="ml"){
    if(v>=1000) return fmtNum(v/1000)+" l";
    if(/^cl/i.test(srcUnit)||/^l|litre/i.test(srcUnit)||/^dl/i.test(srcUnit)) return fmtNum(v/10)+" cl";
    if(/tasse|bol|verre/i.test(srcUnit)) return fmtNum(v/10)+" cl";
    return fmtNum(v)+" ml";
  }
  return null;
}
// accords : mots après le nombre (1 belle pièce -> 2 belles pièces)
const PL = {pièce:"pièces",piece:"pieces",gousse:"gousses",tranche:"tranches",feuille:"feuilles",botte:"bottes",bouquet:"bouquets",poignée:"poignées",pincée:"pincées",
  tige:"tiges",brin:"brins",branche:"branches",boîte:"boîtes",boite:"boites",sachet:"sachets",pot:"pots",paquet:"paquets",bloc:"blocs",rouleau:"rouleaux",bouteille:"bouteilles",brique:"briques",
  tasse:"tasses",bol:"bols",verre:"verres",goutte:"gouttes",lot:"lots",préparation:"préparations",base:"bases",appareil:"appareils",abaisse:"abaisses",pâton:"pâtons",dose:"doses",
  morceau:"morceaux",tête:"têtes",pied:"pieds",cube:"cubes",boule:"boules",étoile:"étoiles",clou:"clous",bâton:"bâtons",pavé:"pavés",filet:"filets",cuisse:"cuisses",côte:"côtes",
  cœur:"cœurs",recette:"recettes",complète:"complètes",pâte:"pâtes",lisse:"lisses",garniture:"garnitures",finale:"finales",bulbe:"bulbes",grappe:"grappes",barquette:"barquettes",portion:"portions",
  belle:"belles",beau:"beaux",grosse:"grosses",petit:"petits",petite:"petites",grand:"grands",grande:"grandes",moyen:"moyens",moyenne:"moyennes",bonne:"bonnes",bon:"bons",
  généreuse:"généreuses",énorme:"énormes",pleine:"pleines",bombée:"bombées",rase:"rases",longue:"longues",fine:"fines",épaisse:"épaisses",entier:"entiers",entière:"entières",jolie:"jolies",
  oignon:"oignons",tomate:"tomates",citron:"citrons",carotte:"carottes",échalote:"échalotes",œuf:"œufs",oeuf:"oeufs",jaune:"jaunes",blanc:"blancs",poivron:"poivrons",piment:"piments",
  courgette:"courgettes",aubergine:"aubergines",pomme:"pommes",orange:"oranges",avocat:"avocats",concombre:"concombres",poireau:"poireaux",gingembre:"gingembre",demi:"demis",
  émincé:"émincés",émincée:"émincées",haché:"hachés",hachée:"hachées",écrasé:"écrasés",écrasée:"écrasées",pressé:"pressés",pressée:"pressées",râpé:"râpés",râpée:"râpées",coupé:"coupés",coupée:"coupées",ciselé:"ciselés",ciselée:"ciselées",pelé:"pelés",pelée:"pelées",dégermé:"dégermés",dégermée:"dégermées",concassé:"concassés",concassée:"concassées",épépiné:"épépinés",épépinée:"épépinées",battu:"battus",battue:"battues",cuit:"cuits",cuite:"cuites",mûr:"mûrs",mûre:"mûres",sec:"secs",sèche:"sèches",vert:"verts",verte:"vertes",rouge:"rouges",fraîche:"fraîches",dur:"durs",mollet:"mollets",émondé:"émondés",effilé:"effilés",tranché:"tranchés",tranchée:"tranchées",égoutté:"égouttés",épluché:"épluchés",épluchée:"épluchées",clou:"clous",feuille:"feuilles",anis:"anis",étoilé:"étoilés",guajillo:"guajillo",ancho:"ancho",pasilla:"pasilla",mulato:"mulato"};
const SG = Object.fromEntries(Object.entries(PL).map(([s,p])=>[p,s]));
function agree(text, plural){
  // text = ce qui suit le nombre ; on accorde jusqu'à 3 mots (arrêt sur « de », « d' », ponctuation)
  let out="", rest=text, n=0;
  while(n<3){
    const m=rest.match(/^(\s+)([A-Za-zÀ-ÿœŒ'-]+)/); if(!m) break;
    const w=m[2], lw=w.toLowerCase();
    if(/^(de|du|des|d'.*|d’.*|à|a|ou|et|pour|en|au|aux)$/i.test(lw)) break;
    let nw=w;
    if(plural && PL[lw]) nw=PL[lw]; else if(!plural && SG[lw] && SG[lw]!==lw) nw=SG[lw];
    else if(plural && n===0 && !PL[lw] && !SG[lw] && lw.length>=3 && /^[a-zàâçéèêëîïôûùüÿœ]+$/.test(lw) && !/[sxz]$/.test(lw) && !/^(ail|cm|mm|env|gr)$/.test(lw)) nw = /(eau|au|eu)$/.test(w) ? w+"x" : w+"s";
    if(w[0]!==w[0].toLowerCase()) nw=nw[0].toUpperCase()+nw.slice(1);
    out+=m[1]+nw; rest=rest.slice(m[0].length); n++;
    if(!PL[lw] && !SG[lw] && n>1) break; // deux mots au plus après un mot inconnu (« oignon émincé »)
  }
  return out+rest;
}

// Met à l'échelle un texte de quantité (ou un nom de ligne composée). ctx = {cat, name, K}
const TOKEN = new RegExp("("+NUM+")(\\s*(?:à|-|–|ou)\\s*("+NUM+"))?", "g");
function scaleText(text, f, ctx){
  const s=String(text==null?"":text).replace(/(\d+)\s+(tasses?|verres?|bols?|litres?|pi[eè]ces?)\s+et\s+demie?/gi,(m,a,u)=>a+",5 "+u);
  if(!s.trim() || PER.test(s)) return s;
  let out="", last=0, first=true, firstUnit=null;
  TOKEN.lastIndex=0; let m;
  while((m=TOKEN.exec(s))){
    const at=m.index, before=s.slice(0,at), after=s.slice(at+m[0].length);
    // pas un nombre de quantité : #131, 45%, 10 min, 2 h, 3 mm, 180°, taille, x2, « chacune »…
    if(/(#|n°)\s*$/.test(before) || /[\d.,/]$/.test(before) || /^\s*(%|min|mn|h\b|heures?|s\b|sec|mm\b|°|ème|e\b|x\b|fois|jours?|ans?\b)/i.test(after)
      || /^\s*\S+\s+chacune?s?/i.test(after) || /^\s*(g|gr|ml|cl)?\s*chacune?s?/i.test(after)
      || /(pi[eè]ces?|tranches?|filets?|pav[ée]s?|morceaux?|boules?|gousses?|cuisses?)\s+(de|d['’]environ|d['’]env\.?|d['’])\s*$/i.test(before)
      || (/^\s*cm\b/i.test(after) && !first && !/^\s*$/.test(before.replace(LEAD,"")))
      || (!first && /\b(type|t)\s*$/i.test(before))
      || /^\s*(cm\b)/i.test(after) && /(fond|[ée]paisseur|hauteur|morceaux|cubes|d[ée]s|tron[cç]ons|carr[ée]s|longueur|diam)/i.test(before.slice(-40))
      || /^\s*(mm)\b/i.test(after)){
      first=false; continue;
    }
    // au premier nombre, il faut qu'il ouvre le texte (après un éventuel « environ », « zeste de »…)
    if(first && before.replace(LEAD,"").trim()!=="" && !/[,(+;:]\s*$|\bet\s*$|\bou\s*$|\bsoit\s*$|\benviron\s*$|\benv\.?\s*$|\bde\s*$|d['’]\s*$/i.test(before)){ return s; }
    first=false;
    const lo=num(m[1]), hi=m[3]!=null?num(m[3]):null;
    const un=UNIT_OF(after.replace(new RegExp("^\\s*(?:"+QUAL+"\\s+)*","i"),""));
    let u=un?un.u:"pc", k=un?un.k:null;
    if(u==="pc"&&ctx.forceUnit) u=ctx.forceUnit;
    const isFirstUnit = firstUnit==null; if(isFirstUnit) firstUnit=u;
    // catégorie : celle du segment (« 2 gousses d'ail » dans une ligne composée), sinon celle de la ligne
    let cat=ctx.cat, nm=ctx.name;
    const segTxt=after.split(/[,;+(]/)[0].replace(/^\s*/,"").replace(un?un.txt:"","").replace(/^\s*(de |d['’])/i,"");
    if(ctx.segments || /,|\+/.test(s)){ const c=classify(segTxt, ""); if(c!=="autre"||ctx.segments){ cat=c==="autre"?ctx.cat:c; nm=segTxt||ctx.name; } }
    if(u==="lot" && ctx.lotFromName){ out+=s.slice(last,at)+m[0]; last=at+m[0].length; continue; }
    let fe=effFactor(f, cat, u, ctx.K);
    if(u==="cm" && cat!=="aromate") fe=f;
    const conv = (x) => {
      let v=x*fe;
      if(u==="g"||u==="ml"){ v*=k; v=roundVal(v,u,nm,cat); return {v, txt:unitText(v,u,un.txt)}; }
      if(u==="cc" || u==="cs"){
        let uu=u; if(uu==="cc" && v>=6){ v/=3; uu="cs"; }
        v=roundVal(v,uu,nm,cat);
        if(uu==="cs" && v>=8 && (cat==="liquide" || /huile|vinaigre|sauce soja|nuoc|jus/i.test(nm))){ const ml=roundVal(v*15,"ml"); return {v:ml, txt:unitText(ml,"ml","cl"), conv:true}; }
        return {v, txt:fmtFrac(v)+" "+(uu==="cs"?"c. à s.":"c. à c."), conv:true};
      }
      if(u==="cont" && hi==null){
        // moins d'un demi-contenant, ou arrondi trop grossier : on passe en grammes, millilitres ou cuillères
        const r=roundVal(v,u,nm,cat);
        if(v<.5 || Math.abs(r-v)/v>.15){
          const g=v*CONT(nm,s), liquid=cat==="liquide"||cat==="gras"||/huile|lait|cr[eè]me|eau|jus|sirop/i.test(nm);
          if(liquid && g<45){ const sp=roundVal(g/15,"cs"); return {v:sp, txt:fmtFrac(sp)+" c. à s.", cont:true}; }
          const gv=roundVal(g, liquid?"ml":"g", nm, cat); return {v:gv, txt:unitText(gv, liquid?"ml":"g", liquid?"cl":"g"), cont:true};
        }
        return {v:r, txt:null};
      }
      const r0=roundVal(v,u,nm,cat);
      if(u==="pc" && x<1 && cat!=="oeuf" && r0>=1 && v<1) return {v:Math.max(.5,roundTo(v,.5)), txt:null};   // « ½ piment » reste un demi
      return {v:r0, txt:null};
    };
    const A=conv(lo), B=hi!=null?conv(hi):null;
    if(A.cont && /\(\s*(?:environ\s+|soit\s+|env\.?\s*)?$/i.test(before) && firstUnit && /^(g|ml)$/.test(firstUnit)){
      const open=before.search(/\s*\(\s*(?:environ\s+|soit\s+|env\.?\s*)?$/), close=s.indexOf(")", at);
      if(open>=last && close>0){ out+=s.slice(last,open); last=close+1; TOKEN.lastIndex=last; continue; }
    }
    let piece;
    const unitConverted = A.txt!=null;
    if(unitConverted){
      // nombre + unité remplacés ; qualificatifs (gros, bombée…) supprimés seulement pour g/ml
      const qPart=after.match(new RegExp("^\\s*((?:"+QUAL+"\\s+)*)","i"))[0];
      const unitEnd = qPart.length + (after.slice(qPart.length).match(/^\s*/)[0].length) + un.len;
      const qual = (u==="g"||u==="ml"||A.cont) ? "" : qPart.trim();
      let txt;
      if(B && Math.abs(B.v-A.v)>1e-9){ const sp=t=>t.match(/^(\d[\d,]*(?: [½¼¾])?|[½¼¾])\s(.*)$/)||[t,t,""], ta=sp(A.txt), tb=sp(B.txt);
        txt = ta[2]===tb[2] ? `${ta[1]} à ${tb[1]} ${tb[2]}` : `${A.txt} à ${B.txt}`; }
      else txt=A.txt;
      if(qual){ const parts=txt.split(" "); const qn=agree(" "+qual, (B?B.v:A.v)>=2).trim(); txt = parts[0]==="½"||parts[0]==="¼"||parts[0]==="¾"||/^\d/.test(parts[0]) ? (txt.replace(/^(\S+(?: [½¼¾])?)\s/,`$1 ${qn} `)) : txt; }
      piece = txt + (u==="g"||u==="ml"? "" : "");
      out+=s.slice(last,at)+piece; last=at+m[0].length+unitEnd;
      // pluriel des mots qui suivaient l'unité (« bombées »)
      const tail=s.slice(last).match(/^\s+(pleine?s?|bomb[ée]e?s?|rase?s?|g[eé]n[eé]reuses?)\b/i);
      if(tail){ out+=agree(tail[0], (B?B.v:A.v)>=2); last+=tail[0].length; }
      // contenant converti : la parenthèse « (11g) » qui suivait ferait doublon
      if(A.cont){ const pm=s.slice(last).match(new RegExp("^\\s*\\(\\s*(?:environ\\s*|env\\.?\\s*)?"+NUM+"\\s*(?:g|ml|cl|kg)\\s*\\)","i")); if(pm) last+=pm[0].length; }
      TOKEN.lastIndex=Math.max(TOKEN.lastIndex,last);
    } else {
      const fmt = x => (u==="pc"||u==="botte"||u==="poignée"||u==="cont"||u==="lot"||u==="cm") ? fmtFrac(x) : fmtNum(x);
      let txt = B && Math.abs(B.v-A.v)>1e-9 ? `${fmt(A.v)} à ${fmt(B.v)}` : fmt(A.v);
      let pre=s.slice(last,at); if(/\bd['’]$/i.test(pre) && !/^(1|8|11)\b/.test(txt)) pre=pre.replace(/d['’]$/i,"de ");
      out+=pre+txt; last=at+m[0].length;
      const big=(B?B.v:A.v)>=2;
      // accord des mots suivants
      const restTxt=s.slice(last), ag=agree(restTxt.match(/^[^,;(+]*/)[0], big);
      out+=ag; last+=restTxt.match(/^[^,;(+]*/)[0].length;
      TOKEN.lastIndex=Math.max(TOKEN.lastIndex,last);
    }
  }
  return out+s.slice(last);
}

// eau de cuisson (pâtes, riz, légumes) : 1 l pour 100 g de pâtes, au moins 2 l, par paliers de 0,5 l, au plus 6 l
function cookingWater(r, line, f){
  const p=line.p; if(!p.v || p.u!=="ml") return null;
  const L=lines(r), pasta=L.filter(l=>l.cat==="feculent" && l.g).reduce((s,l)=>s+l.g,0);
  const orig=p.v*p.k;
  let ml;
  if(pasta>0 && /p[aâ]tes|spaghett|nouilles|gnocchi|raviol|lasagne|penne|tagliat|linguine|macaroni|rigatoni|orecchiette|fusilli|bucatini|udon|soba|ramen/i.test(L.filter(l=>l.cat==="feculent").map(l=>l.name).join(" ")+" "+line.q+" "+line.name)){
    ml=clamp(pasta*f*10, 2000, 6000);                      // 1 l / 100 g
  } else {
    ml=clamp(orig*Math.sqrt(f), Math.min(orig,1000), 6000); // pas proportionnelle : la casserole doit couvrir
  }
  ml=Math.max(500, roundTo(ml,500));
  return line.q.replace(new RegExp("^\\s*"+NUM+"(\\s*(à|-)\\s*"+NUM+")?\\s*\\S+"), unitText(ml,"ml","l"));
}

// ligne mise à l'échelle : {name, q, changed, note}
function scaleLine(r, k, N, info){
  info=info||analyze(r);
  const L=lines(r), line=L[k], f=N/info.base, K=info.K;
  const res={name:line.name, q:line.q, changed:false};
  if(!line) return res;
  if(line.p.per || line.p.txt!=null){ return res; }                 // « Au goût », « Pour la cuisson », « 2 par personne »
  if(line.cat==="friture"){ if(f>1.01) res.note="même bain, en plus de fournées"; return res; }
  if(line.cat==="cuisson"){ if(f!==1){ const q=cookingWater(r,line,f); if(q){ res.q=q; res.changed=q!==line.q; res.note="eau de cuisson : pas proportionnelle"; } } return res; }
  if(line.segs.length && isLot(line)){
    // doses dans le nom : on les met à l'échelle, « 1 lot » ne bouge pas
    res.name=scaleText(line.name, f, {cat:line.cat, name:line.name, K, segments:true});
    res.changed=res.name!==line.name; return res;
  }
  res.q=scaleText(line.q, f, {cat:line.cat, name:line.name, K});
  // doses chiffrées dans le nom aussi (« Pâte : 300g farine… » => 1 préparation)
  if(/\d/.test(line.name) && /:\s*.*\d/.test(line.name)) res.name=scaleText(line.name, f, {cat:line.cat, name:line.name, K, segments:true});
  res.changed = res.q!==line.q || res.name!==line.name;
  return res;
}

// analyse complète d'une recette (cache)
const ACACHE = new Map();
function analyze(r){
  const key=r.id+"|"+r.i.length+"|"+(r.i[0]||[]).join("=");
  let A=ACACHE.get(key); if(A) return A;
  const K=kindOf(r), b=baseServings(r);
  A={base:b.base, why:b.why, src:b.src, K, mould:K.mould, lines:lines(r)};
  ACACHE.set(key,A); return A;
}
// diamètre du moule cité dans les étapes (cm), sinon 24 cm (moule à manqué standard)
function mouldNote(r, N){
  const A=analyze(r); if(!A.mould || N===A.base) return "";
  const steps=(r.s||[]).join(" "), m=steps.match(/(?:moule|cercle|plat)[^.]{0,40}?(\d{2})\s*cm/i), d=m?+m[1]:null;
  const f=N/A.base;
  if(f>=1.7) return `Pour ${N} personnes, fais ${f>=2.6?"plusieurs fournées":"2 moules"}${d?` de ${d} cm`:""}, ou un plus grand moule (temps de cuisson plus long, vérifie à la lame).`;
  const d0=d||24, d1=Math.round(d0*Math.sqrt(f)/2)*2;
  return `La taille du moule change : environ ${d1} cm de diamètre au lieu de ${d0} cm${d?"":" (moule standard supposé)"}. Surveille la cuisson, elle ${f<1?"raccourcit":"s'allonge"}.`;
}
// quantité numérique mise à l'échelle pour les courses : {v,u} au format de ckParseQty (unités d'achat), ou null
function shopFactor(r, k, N){
  if(!N) return 1;
  const A=analyze(r), line=A.lines[k]; if(!line) return 1;
  const f=N/A.base;
  if(line.p.per) return N;                        // « 2 boules par personne » : la quantité vaut pour 1 personne
  if(line.cat==="friture" || line.cat==="cuisson") return 1;
  return effFactor(f, line.cat, line.p.u, A.K);
}
// nombre de personnes conseillé par défaut
const defaultPeople = () => 4;

return {SIZES, parse, classify, grams, lines, analyze, baseServings, scaleText, scaleLine, mouldNote, shopFactor, CATS, REF, defaultPeople,
  _fmtFrac:fmtFrac, _roundVal:roundVal};
})();
if(typeof module!=="undefined") module.exports=QTY;
