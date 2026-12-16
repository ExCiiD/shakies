/* ============================================================
   Modèle des courses : prix par région et saison, génération de la
   semaine, liste fusionnée shakies + plats en unités d'achat, texte d'export.
   Dépend de : js/shakies.js (CAT, needFor, R…), chefskiss.js (ckData, ckGet…)
   ============================================================ */

/* ---------- Prix : région, saison, mode ---------- */
// Prix absolus pour les DOM tropicaux (fruits locaux moins chers, fruits importés plus chers)
const TROPIQUES = {
 banane:{prix:.35}, ananas:{prix:2.0,label:"ananas Victoria",pack:400},
 ananas_s:{nom:"Ananas Victoria (à congeler)",rayon:FL,prix:2.0,pack:400,label:"ananas"},
 mangue_s:{nom:"Mangues (à congeler)",rayon:FL,prix:1.0,pack:300,label:"mangue"},
 pitaya_s:{nom:"Pitaya (à congeler)",rayon:FL,prix:2.5,pack:300,label:"pitaya"},
 papaye:{prix:1.6}, litchi:{prix:3.5,label:"barquette ~500 g"}, passion:{prix:.3}, citronvert:{prix:.25},
 goyavier:{prix:2.5}, carambole:{prix:.6}, corossol:{prix:4.0}, avocat:{prix:.8}, coco_lait:{prix:2.0}, eau_coco:{prix:3.5},
 gingembre:{prix:1.0}, pomme:{prix:.75}, poire:{prix:.95}, kiwi:{prix:.7}, fraises:{prix:6.0}, raisin:{prix:5.5},
 abricot:{prix:.7}, peche:{prix:1.2}, figues:{prix:1.3}, melon:{prix:3.5}, pasteque:{prix:3.0},
};
const M = (...a)=>a; // mois (1 = janvier)
const SEASONS = {
 nord:{ fraises:M(4,5,6,7), abricot:M(6,7,8), peche:M(6,7,8,9), melon:M(6,7,8,9), pasteque:M(6,7,8,9), raisin:M(8,9,10),
   figues:M(8,9,10), clementine:M(11,12,1,2), kiwi:M(11,12,1,2,3,4), pomme:M(9,10,11,12,1,2,3), poire:M(9,10,11,12,1,2),
   epinards:M(3,4,5,9,10,11), orange:M(12,1,2,3), citron:M(12,1,2,3,4), concombre:M(5,6,7,8,9), kale:M(10,11,12,1,2),
   grenade:M(9,10,11,12), basilic:M(6,7,8,9), menthe:M(5,6,7,8,9) },
 austral:{ litchi:M(11,12,1), mangue_s:M(11,12,1,2), ananas:M(9,10,11,12,1), ananas_s:M(9,10,11,12,1), passion:M(1,2,3,4,5,6),
   goyavier:M(3,4,5,6), carambole:M(3,4,5,6,7), corossol:M(12,1,2,3,4), avocat:M(3,4,5,6,7,8), fraises:M(7,8,9,10,11),
   pasteque:M(10,11,12,1,2), melon:M(10,11,12,1,2), pitaya_s:M(12,1,2,3), orange:M(5,6,7,8), clementine:M(5,6,7,8) },
 caraibes:{ mangue_s:M(4,5,6,7,8), passion:M(6,7,8,9,10), avocat:M(7,8,9,10), pasteque:M(3,4,5,6,7), melon:M(2,3,4,5,6),
   pitaya_s:M(6,7,8,9,10), corossol:M(4,5,6,7,8), carambole:M(9,10,11,12,1,2) },
};
const REGIONS = {
 reunion:   {nom:"La Réunion", saison:"austral", mult:{[FL]:1.2,[SG]:1.5,[FR]:1.35,[EP]:1.35}, over:TROPIQUES},
 mayotte:   {nom:"Mayotte", saison:"austral", mult:{[FL]:1.35,[SG]:1.7,[FR]:1.5,[EP]:1.5}, over:TROPIQUES},
 martinique:{nom:"Martinique", saison:"caraibes", mult:{[FL]:1.25,[SG]:1.5,[FR]:1.4,[EP]:1.4}, over:TROPIQUES},
 guadeloupe:{nom:"Guadeloupe", saison:"caraibes", mult:{[FL]:1.25,[SG]:1.5,[FR]:1.4,[EP]:1.4}, over:TROPIQUES},
 guyane:    {nom:"Guyane", saison:"caraibes", mult:{[FL]:1.3,[SG]:1.6,[FR]:1.45,[EP]:1.45}, over:TROPIQUES},
 metro:     {nom:"France métropolitaine", saison:"nord", mult:{}, over:{}},
 belgique:  {nom:"Belgique", saison:"nord", mult:{[FL]:1.05,[SG]:1.05,[EP]:1.05}, over:{}},
};
// région enregistrée inconnue (ancienne version, donnée abîmée) : La Réunion
if(!REGIONS[state.region]) state.region="reunion";
const IN_SEASON=.8, OFF_SEASON=1.5;
const MOIS=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
let priceMemo={};
function cat(k){
  const memoKey=state.region+"|"+state.priceMode+"|"+k;
  if(priceMemo[memoKey]) return priceMemo[memoKey];
  const c=CAT[k], reg=REGIONS[state.region]||REGIONS.metro, o=reg.over[k]||{};
  const base = o.prix ?? (c[5]||0)*(reg.mult[c[1]]||1);
  const months = SEASONS[reg.saison][k];
  let prix=base, lo=base, hi=base, saison=null;
  if(months){
    lo=base*IN_SEASON; hi=base*OFF_SEASON;
    const avg = base*(IN_SEASON*months.length + OFF_SEASON*(12-months.length))/12;
    const now = new Date().getMonth()+1, inS = months.includes(now);
    saison = inS ? "in" : "off";
    prix = state.priceMode==="moyen" ? avg : (inS ? lo : hi);
  }
  return priceMemo[memoKey]={nom:o.nom||c[0], rayon:o.rayon||c[1], pack:o.pack||c[3], label:o.label||c[4],
    prix, lo, hi, saison, volatile:!!months, staple:c[1]===PL};
}

function buildList(plan){
  const need={};
  plan.forEach(id=>{ const n=needFor(id); for(const k in n) need[k]=(need[k]||0)+n[k]; });
  let total=0, lo=0, hi=0, distinct=0; const items=[];
  for(const k in need){
    const c=cat(k), staple=c.staple;
    const packs = staple?0:Math.max(1,Math.ceil(need[k]/c.pack-1e-6));
    const cost = staple?0:packs*c.prix;
    total+=cost; lo+=staple?0:packs*c.lo; hi+=staple?0:packs*c.hi; if(!staple) distinct++;
    items.push({k,nom:c.nom,rayon:c.rayon,packs,label:c.label,cost,lo:packs*c.lo,hi:packs*c.hi,saison:c.saison,volatile:c.volatile,staple});
  }
  return {items,total,lo,hi,distinct};
}
const score = L => L.total + 1.3*L.distinct;
// Les calculs longs (Compléter au hasard) sont des générateurs : chaque `yield` est un point où l'on peut
// rendre la main au navigateur (weekFillAsync). Les versions synchrones les déroulent d'une traite (même résultat).
function runSteps(gen){ let r; while(!(r=gen.next()).done); return r.value; }
function yieldMain(){ return globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise(res=>setTimeout(res,0)); }
async function runStepsAsync(gen, slice=12){
  let r, t=performance.now();
  while(!(r=gen.next()).done) if(performance.now()-t>slice){ await yieldMain(); t=performance.now(); }
  return r.value;
}
function* greedyRunSteps(N, fixed=[]){
  const plan=[...fixed], count={};
  plan.forEach(id=>count[id]=(count[id]||0)+1);
  if(!plan.length){ const first=R[Math.floor(Math.random()*R.length)].id; plan.push(first); count[first]=1; }
  while(plan.length<N){
    let opts=[];
    for(const r of R){
      if((count[r.id]||0)>=2) continue;
      const L=buildList([...plan,r.id]);
      opts.push([score(L)+(count[r.id]?1.5:0)+Math.random()*1.2, r.id]);
    }
    opts.sort((a,b)=>a[0]-b[0]);
    const id=opts[Math.floor(Math.random()*Math.min(3,opts.length))][1];
    plan.push(id); count[id]=(count[id]||0)+1;
    yield;
  }
  return plan;
}
function greedyRun(N, fixed=[]){ return runSteps(greedyRunSteps(N, fixed)); }
function* generateWeekSteps(N,budget,fixed=[]){
  if(fixed.length>=N) return {plan:fixed.slice(0,N), reduced:false, over:buildList(fixed).total>budget};
  const runs=[]; for(let i=0;i<70;i++) runs.push(yield* greedyRunSteps(N,fixed));
  for(let n=N;n>=Math.max(1,fixed.length);n--){
    const fits = runs.map(p=>p.slice(0,n)).map(p=>({p,L:buildList(p)})).filter(x=>x.L.total<=budget);
    if(fits.length){
      fits.sort((a,b)=>score(a.L)-score(b.L));
      const pick=fits[Math.floor(Math.random()*Math.min(4,fits.length))];
      return {plan:pick.p, reduced:n<N};
    }
    yield;
  }
  if(fixed.length) return {plan:fixed, reduced:true, over:true};
  return {plan:[], reduced:true};
}
function generateWeek(N,budget,fixed=[]){ return runSteps(generateWeekSteps(N,budget,fixed)); }
const eur = v => v.toFixed(2).replace(".",",")+" €";

/* ---------- Courses : plats de la semaine ---------- */
const CK_RAYONS=["🥬 Fruits & légumes","🥩 Boucherie","🐟 Poissonnerie","🥛 Frais","🥫 Épicerie","🧂 Placard (vérifie que tu en as)"];
function ckRayon(n){
  n=n.toLowerCase();
  if(/lait de coco|cr[eè]me de coco/.test(n)) return CK_RAYONS[4];
  if(/sel\b|poivre|[eé]pice|cumin|paprika|cannelle|curcuma|muscade|origan|thym s[eé]ch|laurier|huile|vinaigre|sucre|farine|levure|bicarbonate|ma[iï]zena|f[eé]cule|sauce soja|nuoc|extrait|vanille|piment en poudre|herbes de provence|cardamome|girofle|badiane|anis|eau\b/.test(n)) return CK_RAYONS[5];
  if(/poulet|volaille|b[oœ]uf|porc|veau|agneau|canard|lardon|jambon|bacon|saucisse|chorizo|guanciale|pancetta|viande|hach[eé]|escalope|magret|g[eé]sier|merguez|dinde|c[oô]te|filet mignon|prosciutto|lapin|confit/.test(n)) return CK_RAYONS[1];
  if(/poisson|crevette|saumon|thon|cabillaud|moule|palourde|calamar|poulpe|sole|crabe|homard|anchois|sardine|bar\b|dorade|fruits de mer|tarama|œufs de|oeufs de/.test(n)) return CK_RAYONS[2];
  if(/lait\b|lait (entier|demi)|cr[eè]me|beurre|fromage|yaourt|[oœ]uf|mozzarella|parmesan|parmigiano|pecorino|feta|ricotta|mascarpone|cream cheese|philadelphia|comt[eé]|gruy|emmental|ch[eè]vre|cheddar|halloumi|paneer|tofu|labneh|skyr|cottage|reblochon|burrata/.test(n)) return CK_RAYONS[3];
  if(/tomate|oignon|[eé]chalote|ail\b|carotte|pomme|courgette|aubergine|poivron|champignon|salade|laitue|persil|coriandre|basilic|menthe|ciboule|ciboulette|aneth|citron|lime|gingembre|chou|[eé]pinard|avocat|mangue|banane|concombre|c[eé]leri|poireau|navet|patate|potiron|courge|haricot vert|petit.? pois|brocoli|fenouil|radis|piment frais|piment vert|jalape|fruit|fraise|framboise|cerise|poire|orange|ananas|herbe|thym frais|romarin|sauge|estragon|taro|soja frais|pousses|betterave|ma[iï]s frais|endive|blette|asperge|artichaut|figue/.test(n)) return CK_RAYONS[0];
  return CK_RAYONS[4];
}
const ckNormItem = s => s.replace(/\s*\(.*?\)\s*/g," ").replace(/\s+/g," ").trim();
// nombre de recette : « 2 », « 1.5 », « 1/2 », « 1 1/2 », « ½ », « 1½ »
const CK_NUM="\\d+\\s+\\d+\\/\\d+|\\d+\\s*\\/\\s*\\d+|\\d+(?:\\.\\d+)?[½¼¾]?|[½¼¾]";
const CK_FRAC={"½":.5,"¼":.25,"¾":.75};
function ckNum(s){
  s=s.trim(); let m;
  if((m=s.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[1] + (+m[3] ? m[2]/m[3] : 0);
  if((m=s.match(/^(\d+)\s*\/\s*(\d+)$/))) return +m[2] ? m[1]/m[2] : +m[1];
  if((m=s.match(/^(\d+(?:\.\d+)?)?([½¼¾])$/))) return (m[1]?+m[1]:0)+CK_FRAC[m[2]];
  return +s;
}
const CK_QTY_RE=new RegExp("^\\s*("+CK_NUM+")(?:\\s*(?:à|-|–)\\s*("+CK_NUM+"))?\\s*(kg|g|mg|l|cl|dl|ml|c[aà]s|c\\.? ?[aà] ?s\\.?|c[aà]c|c\\.? ?[aà] ?c\\.?|pi[eè]ces?|gousses?|tranches?|feuilles?|brins?|bottes?|pinc[eé]es?|poign[eé]es?|sachets?|bo[iî]tes?|bocal|bocaux|verres?|tasses?|bols?|cuill[eè]res?)?(?![a-zà-ÿ])","i");
function ckParseQty(q){
  const m=String(q).replace(/(\d),(\d)/g,"$1.$2").match(CK_QTY_RE);
  if(!m) return null;
  // plage « 2 à 3 » : la moyenne (comme js/qty-engine.js)
  const lo=ckNum(m[1]), hi=m[2]!=null?ckNum(m[2]):lo;
  let v=hi>=lo?(lo+hi)/2:lo, u=(m[3]||"pc").toLowerCase();
  if(u==="bocaux") u="bocal";
  if(u==="kg"){v*=1000;u="g";} else if(u==="mg"){v/=1000;u="g";} else if(u==="l"){v*=1000;u="ml";} else if(u==="cl"){v*=10;u="ml";} else if(u==="dl"){v*=100;u="ml";}
  else if(/^c.?.?[aà].?s|^c[aà]s/.test(u)) u="c. à s."; else if(/^c.?.?[aà].?c|^c[aà]c/.test(u)) u="c. à c.";
  else if(/^pi[eè]ce/.test(u)) u="pc"; else u=u.replace(/s$/,"");
  return {v,u};
}
/* ---------- Courses : liste unique shakies + plats, en unités d'achat ---------- */
const BOU="🥩 Boucherie", POI="🐟 Poissonnerie";
const ALL_RAYONS=[CK_RAYONS[0],BOU,POI,"❄️ Surgelés",CK_RAYONS[3],CK_RAYONS[4],CK_RAYONS[5]];
// [regex, clé, nom, rayon, unité de base (g|ml|pc), taille du lot, mot (1), mot (plusieurs), prix indicatif métropole, poids d'une pièce en g]
// clé "placard" = à vérifier au placard ; clé "=xxx" = article du catalogue Shakies
const BUY = [
 [/levure|bicarbonate|ma[iï]zena|f[eé]cule|g[eé]latine|agar|bouillon|cubes? de bouillon|\bsel\b|fleur de sel|poivre(?! vert frais)|[eé]pices?|cumin|paprika|curry en poudre|garam|piment (en poudre|d.espelette|de cayenne)|herbes de provence|origan|muscade|cannelle|curcuma|gingembre en poudre|cardamome|girofle|badiane|anis|huile|vinaigre|sauce soja|soja sal|nuoc|sauce (de poisson|d.hu[iî]tre|worcester)|mirin|sak[eé]|moutarde|ketchup|extrait|ar[oô]me|colorant|s[eé]same|\bthym|romarin|laurier|sauge s[eé]ch|zaatar|sumac|five spice|cinq [eé]pices|glutamate|eau de fleur/i,"placard"],
 [/cream cheese|philadelphia|st m[oô]ret|fromage frais/i,"=cream"],
 [/beurre(?! de cacahu| d.amande| de cajou)/i,"beurre","Beurre",CK_RAYONS[3],"g",200,"bloc de 200 g","blocs de 200 g",2.2],
 [/farine/i,"farine","Farine",CK_RAYONS[4],"g",1000,"paquet de 1 kg","paquets de 1 kg",1.0],
 [/sucre glace/i,"sucreglace","Sucre glace",CK_RAYONS[4],"g",500,"paquet de 500 g","paquets de 500 g",1.5],
 [/cassonade|sucre (roux|brun|complet|de canne)|vergeoise|muscovado/i,"cassonade","Sucre roux",CK_RAYONS[4],"g",750,"paquet","paquets",2.0],
 [/sucre(?! vanill)/i,"sucre","Sucre",CK_RAYONS[4],"g",1000,"paquet de 1 kg","paquets de 1 kg",1.2],
 [/(^|[^b])(œ|oe)ufs?\b/i,"oeufs","Œufs",CK_RAYONS[3],"pc",6,"boîte de 6","boîtes de 6",2.4,55],
 [/pommes? de terre|patates?(?! douce)|grenaille/i,"pdt","Pommes de terre",CK_RAYONS[0],"g",1000,"sac de 1 kg","sacs de 1 kg",1.5,150],
 [/patates? douces?/i,"patatedouce","Patates douces",CK_RAYONS[0],"g",1000,"kg","kg",2.8,300],
 [/[eé]chalote/i,"echalote","Échalotes",CK_RAYONS[0],"pc",1,"","",0.3,25],
 [/ciboulette/i,"ciboulette","Ciboulette",CK_RAYONS[0],"pc",1,"botte","bottes",1.2,40],
 [/ciboule|oignons? verts?|c[eé]bette|oignons? nouveaux/i,"ciboule","Ciboule",CK_RAYONS[0],"pc",1,"botte","bottes",1.2,40],
 [/oignon/i,"oignon","Oignons",CK_RAYONS[0],"pc",1,"","",0.3,150],
 [/\bail\b|gousses? d.ail/i,"ail","Ail",CK_RAYONS[0],"pc",10,"tête d'ail","têtes d'ail",0.6,5],
 [/tomates? cerises?/i,"tomcerise","Tomates cerises",CK_RAYONS[0],"g",250,"barquette de 250 g","barquettes de 250 g",2.0,15],
 [/concentr[eé] de tomate|pur[eé]e de tomate/i,"concentre","Concentré de tomate",CK_RAYONS[4],"g",140,"petite boîte","petites boîtes",0.8],
 [/pulpe|concass|tomates? pel[eé]es|coulis de tomate|passata|sauce tomate|tomates en bo/i,"tomboite","Tomates en boîte (pulpe, concassées)",CK_RAYONS[4],"g",400,"boîte de 400 g","boîtes de 400 g",1.0],
 [/tomate/i,"tomate","Tomates",CK_RAYONS[0],"pc",1,"","",0.4,120],
 [/courgette/i,"courgette","Courgettes",CK_RAYONS[0],"pc",1,"","",0.6,200],
 [/aubergine/i,"aubergine","Aubergines",CK_RAYONS[0],"pc",1,"","",1.0,300],
 [/poivron/i,"poivron","Poivrons",CK_RAYONS[0],"pc",1,"","",0.8,150],
 [/champignon|shiitake|pleurote|c[eè]pe|porcini|girolle/i,"champi","Champignons",CK_RAYONS[0],"g",250,"barquette de 250 g","barquettes de 250 g",2.0,20],
 [/salade|laitue|roquette|mesclun|romaine|m[aâ]che/i,"salade","Salade",CK_RAYONS[0],"pc",1,"","",1.2,200],
 [/chou-fleur|chou fleur/i,"choufleur","Chou-fleur",CK_RAYONS[0],"pc",1,"","",2.0,800],
 [/brocoli/i,"brocoli","Brocoli",CK_RAYONS[0],"pc",1,"","",1.5,400],
 [/\bchou\b|chou chinois|pak ?cho/i,"chou","Chou",CK_RAYONS[0],"pc",1,"","",1.5,800],
 [/poireau/i,"poireau","Poireaux",CK_RAYONS[0],"pc",1,"","",0.8,200],
 [/c[eé]leri/i,"celeri","Céleri",CK_RAYONS[0],"pc",1,"","",1.5,300],
 [/persil|coriandre|aneth|estragon|cerfeuil|herbes fra/i,"herbes","Herbes fraîches (persil, coriandre…)",CK_RAYONS[0],"pc",1,"botte","bottes",1.0,30],
 [/haricots? verts?/i,"haricotsverts","Haricots verts",CK_RAYONS[0],"g",500,"sachet de 500 g","sachets de 500 g",2.5],
 [/petits? pois|edamame/i,"petitspois","Petits pois / edamame",ALL_RAYONS[3],"g",1000,"sachet surgelé de 1 kg","sachets de 1 kg",2.2],
 [/ma[iï]s/i,"mais","Maïs",CK_RAYONS[4],"g",300,"boîte","boîtes",1.0],
 [/pois chiches?/i,"poischiche","Pois chiches",CK_RAYONS[4],"g",400,"boîte de 400 g","boîtes de 400 g",1.0],
 [/lentilles?/i,"lentilles","Lentilles",CK_RAYONS[4],"g",500,"paquet de 500 g","paquets de 500 g",1.8],
 [/haricots? (rouges?|noirs?|blancs?|azuki|mungo)|f[eè]ves/i,"haricots","Haricots / fèves",CK_RAYONS[4],"g",400,"boîte de 400 g","boîtes de 400 g",1.0],
 [/riz gluant/i,"rizgluant","Riz gluant",CK_RAYONS[4],"g",1000,"paquet de 1 kg","paquets de 1 kg",3.0],
 [/\briz\b/i,"riz","Riz",CK_RAYONS[4],"g",1000,"paquet de 1 kg","paquets de 1 kg",2.0],
 [/lasagne/i,"lasagne","Feuilles de lasagne",CK_RAYONS[4],"g",500,"paquet","paquets",1.8],
 [/spaghett|p[aâ]tes(?! [aà] (pizza|choux|tartiner|sabl|bris|feuillet))|penne|fusilli|tagliatell|fettucc|linguine|bucatini|pappardelle|macaroni|rigatoni|orecchiette|conchiglie|farfalle/i,"pates","Pâtes",CK_RAYONS[4],"g",500,"paquet de 500 g","paquets de 500 g",1.2],
 [/nouilles?|vermicelles?|udon|soba|ramen/i,"nouilles","Nouilles",CK_RAYONS[4],"g",250,"paquet de 250 g","paquets de 250 g",1.8],
 [/semoule|couscous|boulgour|quinoa|polenta/i,"semoule","Semoule / boulgour / quinoa",CK_RAYONS[4],"g",500,"paquet de 500 g","paquets de 500 g",1.5],
 [/chapelure|panko/i,"chapelure","Chapelure / panko",CK_RAYONS[4],"g",250,"paquet","paquets",1.5],
 [/p[aâ]te (feuillet|bris|sabl|[aà] pizza)/i,"pateroul","Pâte à étaler (feuilletée, brisée…)",CK_RAYONS[3],"pc",1,"rouleau","rouleaux",1.5,230],
 [/phyllo|filo|brick/i,"filo","Feuilles de filo / brick",CK_RAYONS[3],"pc",10,"paquet","paquets",2.5],
 [/tortilla/i,"tortilla","Tortillas",CK_RAYONS[4],"pc",8,"paquet de 8","paquets de 8",2.0],
 [/pita/i,"pita","Pains pita",CK_RAYONS[4],"pc",6,"paquet de 6","paquets de 6",1.8],
 [/baguette|\bpain\b|brioche|mie/i,"pain","Pain",CK_RAYONS[4],"pc",1,"","",1.2,250],
 [/cr[eè]me (fra[iî]che|[eé]paisse|aigre)|sour cream/i,"cremefr","Crème fraîche",CK_RAYONS[3],"g",200,"pot de 20 cl","pots de 20 cl",1.4],
 [/cr[eè]me(?! de coco| p[aâ]tiss| de marron)/i,"cremeliq","Crème liquide",CK_RAYONS[3],"ml",200,"brique de 20 cl","briques de 20 cl",1.2],
 [/mozzarella|burrata/i,"mozza","Mozzarella",CK_RAYONS[3],"g",125,"boule de 125 g","boules de 125 g",1.0],
 [/parmesan|parmigiano|grana|pecorino/i,"parmesan","Parmesan / pecorino",CK_RAYONS[3],"g",100,"morceau de 100 g","morceaux de 100 g",2.5],
 [/feta/i,"feta","Feta",CK_RAYONS[3],"g",200,"bloc de 200 g","blocs de 200 g",2.5],
 [/ricotta/i,"ricotta","Ricotta",CK_RAYONS[3],"g",250,"pot de 250 g","pots de 250 g",2.3],
 [/mascarpone/i,"mascarpone","Mascarpone",CK_RAYONS[3],"g",250,"pot de 250 g","pots de 250 g",2.5],
 [/emmental|gruy[eè]re|comt[eé]|r[aâ]p[eé]|cheddar|raclette|reblochon|ch[eè]vre|halloumi|paneer|gorgonzola|roquefort|fromage/i,"fromage","Fromage (râpé, comté, cheddar…)",CK_RAYONS[3],"g",200,"paquet de 200 g","paquets de 200 g",2.5],
 [/lardons?|pancetta|guanciale|bacon/i,"lardons","Lardons / pancetta",BOU,"g",200,"barquette de 200 g","barquettes de 200 g",2.2],
 [/jambon|prosciutto|chorizo|saucisson|salami/i,"jambon","Jambon / charcuterie",BOU,"g",160,"paquet (≈ 4 tranches)","paquets",2.5,40],
 [/saucisse|merguez/i,"saucisse","Saucisses",BOU,"pc",6,"paquet de 6","paquets de 6",4.0,70],
 [/poulet|volaille|dinde|pilon|cuisse/i,"poulet","Poulet",BOU,"g",500,"barquette de 500 g","barquettes de 500 g",5.5,150],
 [/hach[eé]/i,"hache","Viande hachée",BOU,"g",500,"barquette de 500 g","barquettes de 500 g",5.0],
 [/b[oœ]uf|steak|veau|bavette|paleron|joue/i,"boeuf","Bœuf / veau",BOU,"g",500,"barquette de 500 g","barquettes de 500 g",9.0,150],
 [/porc|travers|poitrine|ribs|filet mignon/i,"porc","Porc",BOU,"g",500,"barquette de 500 g","barquettes de 500 g",6.0,150],
 [/agneau|mouton/i,"agneau","Agneau",BOU,"g",500,"barquette de 500 g","barquettes de 500 g",12.0],
 [/canard|magret/i,"canard","Canard",BOU,"g",400,"pièce (≈ 400 g)","pièces",9.0,350],
 [/crevette|gambas/i,"crevettes","Crevettes",POI,"g",250,"barquette de 250 g","barquettes de 250 g",5.5,15],
 [/saumon/i,"saumon","Saumon",POI,"g",250,"lot de 2 pavés","lots de 2 pavés",6.0,125],
 [/thon/i,"thon","Thon",POI,"g",140,"boîte","boîtes",2.0],
 [/poisson|cabillaud|colin|dorade|\bbar\b|sole|lieu|merlu/i,"poisson","Poisson blanc",POI,"g",400,"portion de 400 g","portions de 400 g",7.0,150],
 [/moules?|palourdes?|coques?|vongole/i,"moules","Moules / palourdes",POI,"g",1000,"filet de 1 kg","filets de 1 kg",5.0],
 [/tofu/i,"tofu","Tofu",CK_RAYONS[3],"g",400,"bloc de 400 g","blocs de 400 g",2.5],
 [/chocolat/i,"chocolat","Chocolat",CK_RAYONS[4],"g",200,"tablette de 200 g","tablettes de 200 g",2.2],
 [/lait concentr/i,"laitconc","Lait concentré sucré",CK_RAYONS[4],"g",397,"boîte","boîtes",2.2],
 [/poudre d.amande|amandes? en poudre/i,"amandepoudre","Poudre d'amande",CK_RAYONS[4],"g",125,"sachet de 125 g","sachets de 125 g",2.5],
 [/amandes? (effil|enti|hach|grill|concass|mond)|^amandes?$/i,"amandes","Amandes",CK_RAYONS[4],"g",125,"sachet de 125 g","sachets de 125 g",2.5],
 [/pignon|pistache|noisette(?! de lait)|cerneaux|noix de p[eé]can/i,"fruitsecs","Fruits secs (pignons, pistaches, noisettes…)",CK_RAYONS[4],"g",100,"sachet de 100 g","sachets de 100 g",3.0],
 [/raisins? secs?|abricots? secs?|pruneaux|dattes s[eè]ches/i,"fruitssecs2","Fruits séchés",CK_RAYONS[4],"g",200,"sachet de 200 g","sachets",2.5],
 [/vin (blanc|rouge|ros[eé])|\bvin\b|porto|marsala|cognac|rhum|grand marnier|limoncello|bi[eè]re/i,"alcool","Vin / alcool de cuisine",CK_RAYONS[4],"ml",750,"bouteille","bouteilles",5.0],
 [/olives?/i,"olives","Olives",CK_RAYONS[4],"g",200,"bocal","bocaux",2.0],
 [/c[aâ]pres|cornichons?/i,"capres","Câpres / cornichons",CK_RAYONS[4],"g",100,"petit bocal","petits bocaux",1.8],
 [/miso|gochujang|doubanjiang|p[aâ]te de curry|tahin[ei]|pur[eé]e de s[eé]same|harissa/i,"pates_asie","Pâtes (miso, curry, tahini…)",CK_RAYONS[4],"g",200,"pot","pots",3.0],
];
const UNIT_MAP={"g":1,"ml":1,"c. à s.":15,"c. à c.":5,"poignée":30,"verre":200,"tasse":250,"bol":250,"cuillère":15,"pincée":0};
function buyHit(name){
  for(const e of BUY) if(e[0].test(name)) return e;
  const m=MAP.find(([re])=>re.test(name.toLowerCase()));
  if(m && m[1] && CAT[m[1]]) return CAT[m[1]][1]===PL ? [null,"placard"] : [null,"="+m[1]];
  return null;
}
// « A ou B » : le premier produit cité (« Bœuf ou poulet » -> bœuf), sinon le nom entier
function ckBuyHit(name){
  const alt=name.split(/\s+ou\s+/i);
  return (alt.length>1 && alt[0].trim() && buyHit(alt[0])) || buyHit(name);
}
// ingrédient facultatif : jamais acheté, il va au placard « à vérifier »
const CK_OPT=/\b(?:optionnel(?:le)?s?|facultati(?:f|ve)s?|optional)\b/i;
const ckCap = s => s ? s[0].toUpperCase()+s.slice(1) : s;
// sel et poivre sous un seul nom au placard (« Pincée de sel », « Poivre noir du moulin »…)
function ckPlacardName(n){
  const s=n.toLowerCase();
  if(/\bpoivre\b/.test(s) && !/\bsel\b|sichuan|se-?tchouan|timut|rose|baies|long\b|vert|cayenne/.test(s)) return "Poivre";
  if(/\bsel\b|fleur de sel/.test(s) && !/poivre|c[eé]leri|\bail\b|nitrit|sels? min/.test(s)) return "Sel";
  return ckCap(n);
}
// découpe au premier niveau (hors parenthèses)
function ckSplitTop(s, re){
  const out=[]; let depth=0, cur="";
  for(const ch of s){ if(ch==="(") depth++; else if(ch===")") depth=Math.max(0,depth-1);
    if(!depth && re.test(ch)){ out.push(cur); cur=""; } else cur+=ch; }
  out.push(cur); return out.map(x=>x.trim()).filter(Boolean);
}
const CK_SPICE_QTY=new RegExp("^(?:"+CK_NUM+")\\s*(?:(?:c[aà]s|c[aà]c|c\\.? ?[aà] ?[sc]\\.?|pinc[eé]es?|pointes?|b[aâ]tons?|clous?|g|grammes?)(?![a-zà-ÿ]))?\\s*(?:de\\s+|d['’]\\s*)?","i");
// « Épices : 2 càs piment doux, 1 càs cumin moulu » -> [{nom:"Piment doux"}, {nom:"Cumin moulu"}] (+ opt si facultatif)
function ckSpiceParts(item){
  const m=String(item).match(/^\s*[ée]pices\b[^:]{0,20}:\s*(.+)$/i); if(!m) return null;
  return ckSplitTop(m[1].replace(/(\d),(\d)/g,"$1.$2").replace(/,/g,";"), /;/).map(part=>{
    const opt=CK_OPT.test(part);
    let s=ckNormItem(part).replace(/\s+(ou|et)$/i,"").trim();
    const stripped=s.replace(CK_SPICE_QTY,"").trim();
    if(stripped && !/^[ée]pices?\b/i.test(stripped)) s=stripped;
    return {nom:ckCap(s), opt};
  }).filter(x=>x.nom);
}
// quantité de recette -> unité de base de l'article
function toBase(base, pack, pcW, p){
  if(!p) return pack*0.5; // « au goût » : on compte un demi-lot
  const {v,u}=p;
  if(u==="g"||u==="ml") return base==="pc" ? v/(pcW||100) : v;
  if(u in UNIT_MAP) { const g=v*UNIT_MAP[u]; return base==="pc" ? g/(pcW||100) : g; }
  if(/^(sachet|bo[iî]te|bocal|bocaux|paquet)/.test(u)) return v*pack;
  return base==="pc" ? v : v*(pcW||100); // pièces, gousses, tranches, bottes…
}
// « 2 bottes », « 1 barquette de 500 g » ; sans mot de lot : « 4 pièces »
function packWord(e, n){ return e.w ? `${n} ${n>1?e.wp:e.w}` : `${n} ${n>1?"pièces":"pièce"}`; }
// même format pour les articles du catalogue Shakies (libellé CAT : « sachet 1 kg », « citron vert », « morceau ~100 g ») :
// « 1 sachet de 1 kg », « 3 citrons verts », « 1 morceau d'environ 100 g » ; libellé déjà chiffré (« 4 sachets », « ½ pastèque ») : tel quel, « 2 × … » au-delà d'un
const qtyPl = w => /[sxz]$/i.test(w) ? w : /(eau|au|eu)$/i.test(w) ? w+"x" : w+"s";
function catQty(n, label){
  label=String(label||"").trim();
  if(!label) return packWord({}, n);
  if(/^[\d½¼¾]/.test(label)) return n>1 ? `${n} × ${label}` : label;
  const sp=label.indexOf(" "), head=sp<0?label:label.slice(0,sp);
  let rest=sp<0?"":label.slice(sp+1).trim();
  if(/^~/.test(rest)) rest="d'environ "+rest.slice(1).trim();
  else if(/^\d/.test(rest)) rest="de "+rest;
  else if(n>1 && rest && !/^(de|d['’])/.test(rest)) rest=rest.split(" ").map(w=>/^[a-zà-ÿ]/.test(w)?qtyPl(w):w).join(" ");
  return `${n} ${n>1?qtyPl(head):head}${rest?" "+rest:""}`;
}
function regionPrice(rayon, prix){ const m=REGIONS[state.region]?.mult||{}; return prix*(m[rayon] ?? m[CK_RAYONS[3]] ?? 1); }
// montants au centime : la liste, son total et le texte partagé affichent les mêmes chiffres
const cents = v => Math.round(v*100)/100;

// Liste fusionnée : shakies (catalogue Shakies) + plats (catalogue d'achat), un seul article par produit.
// pplOf(id) -> nombre de personnes pour ce plat (quantités mises à l'échelle par js/qty-engine.js) ; sans pplOf : recette d'origine
// Placard (« à vérifier ») : sel, épices, huiles… et les ingrédients facultatifs (jamais achetés ni comptés).
function buildMerged(shPlan, ckPlan, pplOf){
  const catNeed={}, buy={}, placard={}, other={};
  // placard : clé = nom en minuscules ; un article facultatif ne l'est plus s'il est aussi demandé sans condition
  const toPlacard = (n, opt) => { const nom=ckPlacardName(n), k=nom.toLowerCase(), o=opt && nom!=="Sel" && nom!=="Poivre";
    if(placard[k]) placard[k].opt = placard[k].opt && o; else placard[k]={nom, opt:o}; };
  (shPlan||[]).forEach(id=>{ const n=needFor(id); for(const k in n) catNeed[k]=(catNeed[k]||0)+n[k]; });
  (ckPlan||[]).forEach(id=>{ const r=ckGet(id); if(!r) return;
    const N = pplOf && typeof QTY!=="undefined" ? pplOf(id) : null;
    r.i.forEach(([item,q],k)=>{
      const spices=ckSpiceParts(item);
      if(spices){ const lineOpt=CK_OPT.test(String(q??"")); spices.forEach(s=>toPlacard(s.nom, s.opt||lineOpt)); return; }
      const n=ckNormItem(item); if(!n || /^eau\b(?! de)/i.test(n)) return;
      if(CK_OPT.test(item+" "+(q??""))){ toPlacard(n, true); return; }
      let p=ckParseQty(q); const hit=ckBuyHit(n);
      if(p && N){ const f=QTY.shopFactor(r,k,N); if(f!==1) p={...p, v:p.v*f}; }
      if(!hit){ const k=n.toLowerCase(); (other[k]||(other[k]={nom:n,rayon:ckRayon(n)})); return; }
      if(hit[1]==="placard"){
        // « Sel fin et Poivre noir du moulin » -> Sel, Poivre (seulement si chaque partie est du placard)
        const parts=n.split(/\s*[,+]\s*|\s+et\s+/i).filter(Boolean);
        if(parts.length>1 && parts.every(x=>ckBuyHit(x)?.[1]==="placard")) parts.forEach(x=>toPlacard(x,false)); else toPlacard(n,false);
        return; }
      if(hit[1][0]==="="){ const k=hit[1].slice(1), c=CAT[k]; catNeed[k]=(catNeed[k]||0)+toBase(c[2]==="feuilles"?"pc":c[2], c[3], c[6]?c[6]:(c[2]==="pc"?null:150), p); return; }
      const [,key,nom,rayon,base,pack,w,wp,prix,pcW]=hit;
      const e=buy[key]||(buy[key]={key,nom,rayon,base,pack,w,wp,prix,pcW,need:0});
      e.need+=toBase(base,pack,pcW,p); }); });
  const items=[]; let total=0, lo=0, hi=0;
  for(const k in catNeed){ const c=cat(k);
    if(c.staple){ toPlacard(c.nom,false); continue; }
    const packs=Math.max(1,Math.ceil(catNeed[k]/c.pack-0.05));
    const it={k,nom:c.nom,rayon:c.rayon,qty:catQty(packs,c.label),cost:cents(packs*c.prix),lo:cents(packs*c.lo),hi:cents(packs*c.hi),saison:c.saison,volatile:c.volatile};
    items.push(it); total+=it.cost; lo+=it.lo; hi+=it.hi; }
  for(const k in buy){ const e=buy[k], packs=Math.max(1,Math.ceil(e.need/e.pack-0.05)), cost=cents(packs*regionPrice(e.rayon,e.prix));
    items.push({k:"b:"+k,nom:e.nom,rayon:e.rayon,qty:packWord(e,packs),cost,lo:cost,hi:cost}); total+=cost; lo+=cost; hi+=cost; }
  for(const k in other){ const e=other[k]; items.push({k:"o:"+k,nom:e.nom,rayon:e.rayon===CK_RAYONS[5]?CK_RAYONS[4]:e.rayon,qty:"",cost:null}); }
  const names=new Set(items.map(i=>i.nom.toLowerCase()));
  Object.entries(placard).forEach(([k,{nom,opt}])=>{ if(!names.has(k)){ names.add(k);
    items.push({k:"p:"+k,nom:opt?nom+" (facultatif)":nom,rayon:CK_RAYONS[5],qty:"",cost:null,staple:true,...(opt?{optional:true}:{})}); } });
  items.sort((a,b)=>a.nom.localeCompare(b.nom,"fr"));
  return {items,total:cents(total),lo:cents(lo),hi:cents(hi),count:items.filter(i=>!i.staple).length,unknown:items.filter(i=>!i.staple&&i.cost==null).length};
}

// Rôle d'une recette Foodies dans le menu (groupes de CK_GROUPS, chefskiss.js) :
// "main" = plat principal ; "side" = à côté (snack, entrée, accompagnement, sauce) ; "sweet" = sucré, boulangerie, pâtisserie
const CK_ROLE = {plat:"main", snack:"side", accomp:"side", sauce:"side", sucre:"sweet", boulangerie:"sweet", patisserie:"sweet"};
function ckRole(r){ return CK_ROLE[r?.grp] || "main"; }
function isMainDish(id){ return ckRole(ckGet(id))==="main"; }
function mainDishCount(ids=state.ckPick){ return ids.filter(isMainDish).length; }

// Plats principaux au hasard qui réutilisent les ingrédients déjà prévus
function pickDishes(fixed, extra){
  const D=ckData(), plan=[...fixed], keys=new Set(plan.flatMap(id=>(ckGet(id)?.i||[]).map(x=>ckNormItem(x[0]).toLowerCase())));
  for(let n=0;n<extra;n++){
    const cand=D.filter(r=>!plan.includes(r.id)&&r.grp==="plat").sort(()=>Math.random()-.5).slice(0,80)
      .map(r=>{ const its=r.i.map(x=>ckNormItem(x[0]).toLowerCase()); const shared=its.filter(k=>keys.has(k)).length;
        return [shared*2 - its.length*.35 + (r.di==="Rapide/Facile"?1:0) + Math.random()*1.5, r]; })
      .sort((a,b)=>b[0]-a[0]);
    if(!cand.length) break;
    const r=cand[Math.floor(Math.random()*Math.min(3,cand.length))][1];
    plan.push(r.id); r.i.forEach(x=>keys.add(ckNormItem(x[0]).toLowerCase()));
  }
  return plan;
}

/* ============================================================
   Semaine v2 : le menu, c'est state.pick (shakies) + state.ckPick (plats).
   state.week (clé localStorage "week") ne garde plus que les réglages et l'état des courses :
   { v:2, budget (€ ou null = sans limite), nSh, nCk, ckx:{id:n} (plat prévu n fois),
     have:[clés] (déjà à la maison), cart:[clés] (dans le panier), need:[clés] (placard à racheter),
     extra:[{id,nom,rayon}] (articles libres), store:bool (mode magasin) }
   Les clés d'article sont celles de buildMerged (k), stables quand le menu change.
   ============================================================ */
const WEEK_BUDGETS = [20,30,40,60,80,null];
const WEEK_MAX_CK = 10;
const budgetLabel = b => b==null ? "Sans limite" : b+" €"; // espace insécable : « 30 € » ne se coupe pas

// Ancien format (v3.0) : {n,budget,plan,cp,checked,fixed,cfixed,reduced,over} -> v2, sans perte
function migrateWeek(old){
  const w={v:2, budget:30, nSh:3, nCk:state.ckN??3, ckx:{}, have:[], cart:[], need:[], extra:[], store:false};
  if(old && typeof old==="object"){
    if(+old.budget) w.budget = +old.budget>=81 ? null : +old.budget;
    if(Number.isFinite(+old.n)) w.nSh=Math.min(Week.MAX_SHAKIES, +old.n);
    // le plan généré (choisis + hasard) rejoint le menu
    const counts={}; (Array.isArray(old.plan)?old.plan:[]).forEach(id=>counts[id]=(counts[id]||0)+1);
    for(const id in counts){
      if(!R.some(r=>r.id===id)) continue;
      while(Week.count(id)<counts[id] && state.pick.length<Week.MAX_SHAKIES) state.pick.push(id);
    }
    (Array.isArray(old.cp)?old.cp:[]).forEach(id=>{ if(!state.ckPick.includes(id) && ckGet(id)) state.ckPick.push(id); });
    Week.save();
    // anciennes cases cochées : on ne sait pas si c'était avant ou pendant les courses -> panier (décochable)
    if(Array.isArray(old.checked)) w.cart=[...new Set(old.checked)];
  }
  return w;
}
const okExtra = x => !!x && typeof x==="object" && typeof x.nom==="string" && !!x.nom.trim();
function weekState(){
  let w=state.week;
  if(!w || w.v!==2){ w=state.week=migrateWeek(w); store.set("week",w); }
  for(const f of ["have","cart","need","extra"]) if(!Array.isArray(w[f])) w[f]=[];
  // articles libres abîmés (null, sans nom…) : ignorés plutôt que de casser la liste
  if(!w.extra.every(okExtra)) w.extra=w.extra.filter(okExtra);
  if(!w.ckx || typeof w.ckx!=="object") w.ckx={};
  return w;
}
const saveWeek = () => store.set("week", state.week);
// plats avec leurs répétitions (un plat prévu 2 fois compte double dans les courses)
// nombre de personnes : réglage de la semaine (w.people, 4 par défaut), ou celui choisi pour un plat (w.ppl[id])
const weekPeople = () => { const n=+weekState().people; return QTY.SIZES.includes(n) ? n : 4; };
const dishPeople = id => { const w=weekState(), n=+(w.ppl||{})[id]; return QTY.SIZES.includes(n) ? n : weekPeople(); };
function weekDishes(){ const w=weekState(), out=[]; state.ckPick.forEach(id=>{ for(let i=0;i<(w.ckx[id]||1);i++) out.push(id); }); return out; }

/* Courses calculées en direct depuis le menu, mémorisées à deux étages :
   - la fusion (buildMerged, le calcul coûteux) ne dépend que du menu et des réglages : une coche ne la relance pas ;
   - le tri à acheter / panier / maison est refait seulement si have, cart, need ou extra changent.
   Les recettes modifiées (éditeur) changent d'objet : on compare aussi les recettes du menu par référence. */
let weekMergedMemo=null, weekListsMemo=null;
const weekMenuKey = w => JSON.stringify([state.pick, state.ckPick, w.ckx, w.ppl||{}, w.people, state.region, state.priceMode, new Date().getMonth()]);
const weekStateKey = w => JSON.stringify([w.have, w.cart, w.need, w.extra]);
const sameRefs = (a, b) => a.length===b.length && a.every((x,i)=>x===b[i]);
function weekMerged(w){
  const key=weekMenuKey(w), refs=[ckData(), ...state.pick.map(id=>R.find(r=>r.id===id)), ...state.ckPick.map(ckGet)];
  const m=weekMergedMemo;
  if(m && m.key===key && sameRefs(m.refs,refs)) return m.val;
  const val=buildMerged(state.pick, weekDishes(), dishPeople);
  weekMergedMemo={key, refs, val};
  return val;
}
function weekLists(){
  const w=weekState();
  for(const id in w.ckx) if(!state.ckPick.includes(id)) delete w.ckx[id];
  if(w.ppl) for(const id in w.ppl) if(!state.ckPick.includes(id)) delete w.ppl[id];
  const M=weekMerged(w), m=weekListsMemo;
  if(m && m.merged===M && m.key===weekStateKey(w)) return m.val;
  const val=computeWeekLists(w, M);
  // le calcul peut élaguer have/cart/need : la clé mémorisée est celle de l'état après élagage
  weekListsMemo={merged:M, key:weekStateKey(w), val};
  return val;
}
function computeWeekLists(w, M=buildMerged(state.pick, weekDishes(), dishPeople)){
  // copie : la fusion mémorisée n'est jamais modifiée
  const L={...M, items:M.items.slice()};
  w.extra.filter(okExtra).forEach(x=>L.items.push({k:"x:"+(x.id??x.nom), nom:x.nom, rayon:ALL_RAYONS.includes(x.rayon)?x.rayon:CK_RAYONS[4], qty:"", cost:null, extra:true}));
  // placard à racheter : passe dans la liste à acheter
  L.items=L.items.map(i=>i.staple && w.need.includes(i.k) ? {...i, staple:false, needed:true, rayon:CK_RAYONS[4]} : i);
  // les états suivent l'article tant qu'il reste dans la liste
  const keys=new Set(L.items.map(i=>i.k)); let pruned=false;
  for(const f of ["have","cart","need"]){ const n=w[f].filter(k=>keys.has(k)); if(n.length!==w[f].length){ w[f]=n; pruned=true; } }
  if(pruned) saveWeek();
  const have=new Set(w.have), cart=new Set(w.cart);
  const buy=L.items.filter(i=>!i.staple);
  const toBuy=buy.filter(i=>!have.has(i.k));            // à acheter (panier compris)
  const left=toBuy.filter(i=>!cart.has(i.k));            // reste à acheter
  const sum=(arr,f)=>arr.reduce((s,i)=>s+(i[f]||0),0);
  return { items:L.items, buy, toBuy, left,
    inCart:toBuy.filter(i=>cart.has(i.k)), atHome:buy.filter(i=>have.has(i.k)), placard:L.items.filter(i=>i.staple),
    total:L.total, lo:L.lo, hi:L.hi, leftCost:sum(left,"cost"), leftLo:sum(left,"lo"), leftHi:sum(left,"hi"),
    unknown:buy.filter(i=>i.cost==null&&!i.extra).length };
}
// prix lisible : « ≈ 38 € » en mode précis, « 32 – 45 € » en mode moyen
function priceSpan(v, lo, hi, {round=true}={}){
  // espaces insécables : le prix ne se coupe jamais entre le nombre et « € » (affichage seul ; l'export garde eur())
  const f = x => round ? Math.round(x)+" €" : eur(x).replace(" "," ");
  if(state.priceMode==="moyen" && hi-lo>0.5) return `${Math.round(lo)} – ${f(hi)}`;
  return "≈ "+f(v);
}

/* Compléter au hasard : ne touche pas aux recettes déjà prévues, remplit les places libres
   (plats d'abord, puis shakies avec le budget restant ; mêmes algorithmes qu'en v3.0).
   nCk = nombre de plats principaux voulus : les sauces, accompagnements, snacks et desserts déjà au menu
   ne prennent pas de place, et le hasard n'ajoute que des plats principaux.
   weekFill : synchrone (≈ 1 s pour 12 shakies) ; weekFillAsync : même calcul, rend la main au navigateur toutes les ~12 ms. */
function* weekFillSteps(nSh, nCk, budget){
  const B = budget==null ? Infinity : budget, w=weekState();
  const fixedSh=state.pick.slice(), fixedCk=state.ckPick.slice(), mains=mainDishCount(fixedCk);
  const ckCost = ids => buildMerged([], ids.flatMap(id=>Array(w.ckx[id]||1).fill(id)), dishPeople).total;
  let cp = nCk>mains ? pickDishes(fixedCk, nCk-mains) : fixedCk;
  let dishCost=ckCost(cp);
  while(cp.length>fixedCk.length && dishCost>B){ cp=cp.slice(0,-1); dishCost=ckCost(cp); }
  yield;
  const N=Math.min(Week.MAX_SHAKIES, Math.max(nSh, fixedSh.length));
  const g = N>fixedSh.length ? yield* generateWeekSteps(N, B-dishCost, fixedSh) : {plan:fixedSh, reduced:false};
  return { pick:g.plan.length?g.plan:fixedSh, ckPick:cp,
    addedSh:Math.max(0,g.plan.length-fixedSh.length), addedCk:cp.length-fixedCk.length,
    short:(g.plan.length<N) || (mainDishCount(cp)<nCk) };
}
function weekFill(nSh, nCk, budget){ return runSteps(weekFillSteps(nSh, nCk, budget)); }
function weekFillAsync(nSh, nCk, budget){ return runStepsAsync(weekFillSteps(nSh, nCk, budget)); }

/* Changer : une autre recette du même genre, qui réutilise si possible les ingrédients du reste du menu */
function weekSwap(id){
  const pickTop = scored => { scored.sort((a,b)=>b[0]-a[0]); return scored.length ? scored[Math.floor(Math.random()*Math.min(4,scored.length))][1] : null; };
  if(Week.isShakie(id)){
    const cur=R.find(r=>r.id===id), keys=new Set(state.pick.filter(x=>x!==id).flatMap(x=>Object.keys(needFor(x))));
    let cands=R.filter(r=>r.id!==id && !state.pick.includes(r.id) && r.t===cur.t);
    if(cands.length<3) cands=R.filter(r=>r.id!==id && !state.pick.includes(r.id));
    return pickTop(cands.map(r=>{ const ks=Object.keys(needFor(r.id)); return [ks.filter(k=>keys.has(k)).length*2 - ks.length*.4 + Math.random()*1.5, r.id]; }));
  }
  const cur=ckGet(id); if(!cur) return null;
  const keys=new Set(state.ckPick.filter(x=>x!==id).flatMap(x=>(ckGet(x)?.i||[]).map(i=>ckNormItem(i[0]).toLowerCase())));
  const cands=ckData().filter(r=>r.id!==id && !state.ckPick.includes(r.id) && r.grp===cur.grp);
  return pickTop(cands.sort(()=>Math.random()-.5).slice(0,120).map(r=>{ const its=r.i.map(x=>ckNormItem(x[0]).toLowerCase());
    return [its.filter(k=>keys.has(k)).length*2 - its.length*.3 + (r.sub===cur.sub?2:0) + (r.cu===cur.cu?.8:0) + Math.random()*1.5, r.id]; }));
}

/* Export : seulement ce qui est à acheter (jamais « déjà à la maison »).
   onlyLeft : sans ce qui est déjà dans le panier. "simple" = une ligne par article ; "detail" = rayons, prix, menu. */
function weekText(fmt=state.exFmt||"simple", onlyLeft=state.exLeft!==false){
  const S=weekLists(), items=onlyLeft?S.left:S.toBuy;
  if(fmt==="simple") return items.map(i=>i.qty?`${i.nom} (${i.qty})`:i.nom).join("\n");
  const w=weekState(), counts={}; state.pick.forEach(id=>counts[id]=(counts[id]||0)+1);
  const shop=ALL_RAYONS.filter(r=>r!==CK_RAYONS[5]).map(ray=>{ const its=items.filter(i=>i.rayon===ray); if(!its.length) return "";
    return `\n\n${ray}\n`+its.map(i=>`☐ ${i.nom}${i.qty?` — ${i.qty}`:""}${i.cost!=null?` (≈ ${eur(i.cost)})`:""}`).join("\n"); }).join("");
  const cost=items.reduce((s,i)=>s+(i.cost||0),0), lo=items.reduce((s,i)=>s+(i.lo||0),0), hi=items.reduce((s,i)=>s+(i.hi||0),0);
  const menu=[...Object.keys(counts).map(id=>{const r=R.find(x=>x.id===id); return r?`• 🥤 ${r.nom}${counts[id]>1?" ×"+counts[id]:""}`:"";}),
              ...state.ckPick.map(id=>{ const r=ckGet(id); return r?`• 🍽️ ${ckShort(r.n)} (pour ${dishPeople(id)})${(w.ckx[id]||1)>1?" ×"+w.ckx[id]:""}`:""; })].filter(Boolean);
  const nRec=state.pick.length+state.ckPick.length;
  return `🛒 Courses de la semaine — ${plural(items.length,"article")}`+(shop||"\n\nRien à acheter.")
    +(S.placard.length?`\n\n🧂 À vérifier au placard\n`+S.placard.map(i=>"☐ "+i.nom).join("\n"):"")
    +(cost?`\n\n💶 Total ≈ ${eur(cost)}${state.priceMode==="moyen"&&hi-lo>.5?` (entre ${eur(lo)} et ${eur(hi)})`:""} · prix indicatifs, ${REGIONS[state.region].nom}`:"")
    +(nRec?`\n\n🍽️ Au menu\n`+menu.join("\n"):"");
}
