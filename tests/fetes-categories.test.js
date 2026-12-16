/* Tests du chantier G : catégories Boulangerie et Pâtisserie, occasions de fête, nouvelles recettes.
   Lancer depuis la racine du projet :  node tests/fetes-categories.test.js [--list]
   Vérifie :
   1. classement : aucune recette existante ne disparaît des filtres ; seuls Sucré / Accompagnements → Boulangerie / Pâtisserie
      changent de groupe ; le régime (végé, vegan) ne change pas ; le tirage au hasard de la Semaine (plats et snacks) garde
      toutes ses recettes ; le type choisi à la main (grpSel) est respecté ;
   2. comptes par catégorie (Boulangerie et Pâtisserie : au moins 25) ;
   3. fêtes : occasions valides, id marqués existants, comptes par occasion dans les deux univers ;
   4. nouvelles recettes : groupe attendu, régime attendu, analyse par js/qty-engine.js sans exception ni NaN ;
   5. nouveaux shakies : format, consistance, ingrédients analysés, volume raisonnable. */
const fs=require("fs"), vm=require("vm"), path=require("path");
const root=path.join(__dirname,"..");
const src=f=>fs.readFileSync(path.join(root,f),"utf8").replace(/^const (\w+)\s*=/gm,"var $1 =").replace(/^let (\w+)\s*=/gm,"var $1 =");
const mkctx=()=>{ const c={window:{}, location:{protocol:"http:"}, store:{get:(k,d)=>d,set(){}}, console, state:{region:"reunion"}, render(){}}; c.globalThis=c; vm.createContext(c); return c; };
let fails=0; const check=(ok,msg)=>{ if(!ok){ fails++; console.log("  ÉCHEC : "+msg); } };
const list=process.argv.includes("--list");

/* --- avant : main (chefskiss.js de HEAD~ n'est pas disponible ici) : on recharge l'ancien classement depuis git si possible --- */
function loadCK(files, chefSrc){
  const c=mkctx();
  vm.runInContext(src("js/shakies.js").split("/* ---------- Gobelet illustré")[0].replace(/^var R = \[[\s\S]*?\]\.concat[^\n]*\n/m,"var R=[];\n"), c, {filename:"js/shakies.js (début)"});
  files.forEach(f=>vm.runInContext(src(f), c, {filename:f}));
  vm.runInContext(chefSrc.replace(/^const (\w+)\s*=/gm,"var $1 ="), c, {filename:"chefskiss.js"});
  return c;
}
let beforeSrc=null;
try{ beforeSrc=require("child_process").execSync("git show f4cd505:chefskiss.js",{cwd:root,encoding:"utf8",stdio:["ignore","pipe","ignore"]}); }catch(e){}
const after=loadCK(["chefskiss-data.js","chefskiss-data2.js","chefskiss-data3.js"], fs.readFileSync(path.join(root,"chefskiss.js"),"utf8"));
["js/qty-engine.js"].forEach(f=>vm.runInContext(src(f), after, {filename:f}));
const D=after.ckData(), G=after.CK_GROUPS, byId=Object.fromEntries(D.map(r=>[r.id,r]));
const newIds=new Set(after.window.CK3.map(r=>r[0]));

/* 1. classement des recettes existantes */
if(beforeSrc){
  const bctx=loadCK(["chefskiss-data.js","chefskiss-data2.js"], beforeSrc), before=bctx.ckData();
  vm.runInContext(require("child_process").execSync("git show f4cd505:js/qty-engine.js",{cwd:root,encoding:"utf8"}).replace(/^const (\w+)\s*=/gm,"var $1 ="), bctx);
  bctx.QTY=bctx.QTY||bctx.window.QTY;
  const MOELLEUX=["aut-snk-cookies-11","fra-des-farbreton-326","fra-des-clafoutiscerise-520"];
  let moved=0, baseDiff=0;
  const pool=r=>r.grp==="plat"||r.grp==="snack";
  for(const b of before){
    const a=byId[b.id];
    if(!a){ check(false, `${b.id} a disparu`); continue; }
    // seule exception voulue : « moelleux » n'est plus pris pour de la moelle (CK_MEAT) : ces 3 desserts redeviennent végétariens
    if(!MOELLEUX.includes(b.id)) check(a.veg===b.veg && a.vegan===b.vegan, `${b.id} : régime changé`);
    else check(!b.veg && a.veg, `${b.id} : « moelleux » végétarien`);
    // le moteur de quantités donne la même base qu'avant (les nouveaux groupes sont traduits en sucré / accompagnement)
    // exceptions voulues (review, passe 2) : crêpes déjà faites comptées 2 par personne, riz gluant à 60 g par personne
    const BASE_FIX={"fra-des-suzette-106":4, "asi-des-mango-02":4};
    const qa=after.QTY.analyze(a).base, qb=BASE_FIX[b.id] ?? bctx.QTY.analyze(b).base; if(qa!==qb){ baseDiff++; check(false, `${b.id} : base ${qb} → ${qa} personnes`); }
    if(pool(b)) check(pool(a), `${b.id} sort du tirage au hasard de la Semaine (${b.grp} → ${a.grp})`);
    if(a.grp!==b.grp){
      moved++;
      const ok=(b.grp==="sucre"&&(a.grp==="patisserie"||a.grp==="boulangerie")) || (b.grp==="accomp"&&a.grp==="boulangerie");
      check(ok, `${b.id} : ${b.grp} → ${a.grp} inattendu`);
      if(list) console.log(`  ${b.grp}/${b.sub} → ${a.grp}/${a.sub} : ${b.n}`);
    } else if(a.sub!==b.sub){
      const ok=(b.grp==="sucre"&&b.sub==="boulangerie"&&a.sub==="petitdej") || (b.grp==="accomp"&&b.sub==="pain"&&a.sub==="legume");
      check(ok, `${b.id} : sous-type ${b.grp}/${b.sub} → ${a.sub} inattendu (${b.n})`);
    }
  }
  console.log(`Classement : ${before.length} recettes existantes, ${moved} changent de groupe ; tirage de la Semaine et régime inchangés (sauf ${MOELLEUX.length} « moelleux » corrigés) ; bases du moteur de quantités changées : ${baseDiff}.`);
} else console.log("(git indisponible : comparaison avec l'ancien classement sautée)");
// chaque recette est dans un groupe et un sous-type existants (donc visible avec les filtres Type et sous-type)
D.forEach(r=>{ check(G[r.grp] && G[r.grp][3].some(s=>s[0]===r.sub), `${r.id} : groupe/sous-type ${r.grp}/${r.sub} introuvable`); });
// type choisi à la main respecté
const forced=after.ckClassify({n:"Croissants au beurre", i:[["Beurre","100g"]], ty:"Dessert", grpSel:"sucre"});
check(forced.grp==="sucre", "grpSel non respecté");
check(after.ckClassify({n:"Tarte au citron", i:[], ty:"Dessert"}).grp==="patisserie", "tarte sucrée → pâtisserie");
check(after.ckClassify({n:"Quiche lorraine", i:[["Lardons","200g"]], ty:"Meal"}).grp==="plat", "quiche reste un plat");
check(after.ckClassify({n:"Focaccia barese", i:[], ty:"Snack"}).grp==="snack", "un snack ne bouge pas");

/* 2. comptes par catégorie */
const cnt={}; D.forEach(r=>{ cnt[r.grp]=(cnt[r.grp]||0)+1; });
console.log("Groupes :", Object.keys(G).map(k=>`${G[k][0]} ${cnt[k]||0}`).join(", "), `(total ${D.length})`);
["boulangerie","patisserie"].forEach(k=>{
  console.log(`  ${G[k][0]} :`, G[k][3].map(s=>`${s[1]} ${D.filter(r=>r.grp===k&&r.sub===s[0]).length}`).join(", "));
  check((cnt[k]||0)>=25, `${k} : seulement ${cnt[k]} recettes`);
});

/* 3. fêtes */
const FK=Object.keys(after.FETES);
Object.entries(after.window.CK_FETES).forEach(([id,o])=>{ check(!!byId[id], `CK_FETES : ${id} inconnu`); o.split(",").forEach(k=>check(FK.includes(k), `CK_FETES ${id} : occasion ${k}`)); });
after.window.CK3.forEach(r=>{ (r[12]||"").split(",").filter(Boolean).forEach(k=>check(FK.includes(k), `${r[0]} : occasion ${k}`)); });
const fe=D.filter(r=>r.occ.length);
console.log(`Fêtes Foodies : ${fe.length} recettes (${fe.filter(r=>newIds.has(r.id)).length} nouvelles) ;`, FK.map(k=>`${after.FETES[k].label} ${D.filter(r=>r.occ.includes(k)).length}`).join(", "));
check(D.filter(r=>r.occ.includes("noel")).length>=20, "assez de recettes de Noël");

/* 4. nouvelles recettes */
const WANT={ // groupe attendu (et sous-type quand il compte), régime attendu (v = végé, V = vegan, - = viande/poisson)
 "ck3-pain-beurre":"boulangerie/brioche v","ck3-pain-bouchon":"boulangerie/pain V","ck3-pain-de-mie":"boulangerie/pain v","ck3-baguettes":"boulangerie/pain V",
 "ck3-fougasse":"boulangerie/pain V","ck3-pains-raisins":"boulangerie/viennoiserie v","ck3-pains-au-lait":"boulangerie/brioche v","ck3-bagels":"boulangerie/pain v",
 "ck3-pain-complet-graines":"boulangerie/pain v","ck3-couronne-rois":"boulangerie/brioche v","ck3-stollen":"boulangerie/brioche v","ck3-panettone":"boulangerie/brioche v",
 "ck3-buche-chocolat":"patisserie/entremets v","ck3-buche-mangue-passion":"patisserie/entremets v","ck3-galette-rois":"patisserie/tartes v","ck3-layer-cake":"patisserie/entremets v",
 "ck3-number-cake":"patisserie/entremets v","ck3-croquembouche":"patisserie/choux v","ck3-foret-noire":"patisserie/entremets v","ck3-pavlova-exotique":"patisserie/entremets v",
 "ck3-charlotte-fraises":"patisserie/entremets v",
 "ck3-gateau-patate":"sucre/gateaux v","ck3-truffes":"sucre/gateaux v","ck3-sables-noel":"sucre/gateaux v","ck3-mendiants":"sucre/gateaux V","ck3-cupcakes":"sucre/gateaux v","ck3-coeurs-coulants":"sucre/gateaux v",
 "ck3-cari-poulet":"plat/mijote -","ck3-cari-porc":"plat/mijote -","ck3-massale-cabri":"plat/mijote -","ck3-rougail-morue":"plat/mijote -","ck3-cari-legumes":"plat/mijote V",
 "ck3-bouchons":"snack/vapeur -","ck3-samoussas":"snack/friture -","ck3-bonbons-piment":"snack/friture V","ck3-achards":"accomp/legume V","ck3-rougail-tomate":"sauce/sauce V",
 "ck3-gratin-chouchou":"accomp/legume v","ck3-dinde-marrons":"plat/four -","ck3-saumon-croute":"plat/viande -","ck3-filet-mignon-croute":"plat/viande -","ck3-magret-orange":"plat/viande -",
 "ck3-saint-jacques":"plat/viande -","ck3-foie-gras":"snack/froid -","ck3-blinis":"snack/feuillete v","ck3-verrines-crevettes":"snack/froid -","ck3-palmiers-pesto":"snack/feuillete v",
 "ck3-roules-saumon":"snack/froid -","ck3-veloute-chataignes":"plat/soupe v","ck3-bouchees-reine":"plat/viande -","ck3-oeufs-benedicte":"plat/oeufs -","ck3-wellington-vege":"plat/autre v",
 "ck3-friands-saucisse":"snack/feuillete -",
};
const QTY=after.QTY; let qErr=0, lines=0, num=0;
for(const id of newIds){
  const r=byId[id]; check(!!r, `${id} absent`); if(!r) continue;
  const w=WANT[id]; check(!!w, `${id} : pas d'attendu dans le test`);
  if(w){ const [gs,reg]=w.split(" "); check(`${r.grp}/${r.sub}`===gs, `${id} : ${r.grp}/${r.sub} au lieu de ${gs}`);
    const got=r.vegan?"V":r.veg?"v":"-"; check(got===reg, `${id} : régime ${got} au lieu de ${reg}`); }
  check(r.i.length>=3 && r.s.length>=3, `${id} : recette trop courte`);
  check(r.i.every(([n,q])=>n&&q), `${id} : ingrédient sans nom ou sans quantité`);
  check(after.CK_COOK[r.m]!==undefined, `${id} : famille de cuisson ${r.m}`);
  check(!!after.CK_CUISINES[r.cu], `${id} : cuisine ${r.cu}`);
  try{
    const A=QTY.analyze(r); A.lines.forEach(l=>{ lines++; if(l.p.v!=null) num++; });
    for(const N of QTY.SIZES) r.i.forEach((_,k)=>{ const s=QTY.scaleLine(r,k,N,A); if(/NaN|undefined|Infinity/.test(s.q+s.name)) throw new Error(`[${k}] N=${N} : ${s.q}`); });
    QTY.mouldNote(r,10);
    if(list) console.log(`  ${id} : base ${A.base} pers. ; ${r.i.map((_,k)=>QTY.scaleLine(r,k,6,A).q).join(" / ")}`);
  }catch(e){ qErr++; check(false, `${id} : moteur de quantités : ${e.message}`); }
}
console.log(`Nouvelles recettes Foodies : ${newIds.size} ; lignes ${lines}, chiffrées ${(100*num/lines).toFixed(1)} % ; exceptions du moteur ${qErr}`);
check(newIds.size===Object.keys(WANT).length, "liste des attendus à jour");
check(new Set(D.map(r=>r.id)).size===D.length, "id en double");

/* 5. shakies */
const sh=mkctx();
["shakies-data2.js","shakies-data3.js"].forEach(f=>vm.runInContext(src(f), sh, {filename:f}));
vm.runInContext(src("js/shakies.js"), sh, {filename:"js/shakies.js"});
const R=sh.R, rIds=new Set(R.map(r=>r.id)), new3=sh.window.SHAKIES_EXTRA3.map(r=>r[0]);
check(rIds.size===R.length, "shakies : id en double");
Object.entries(sh.window.SHAKIES_FETES).forEach(([id,o])=>{ check(rIds.has(id), `SHAKIES_FETES : ${id} inconnu`); o.split(",").forEach(k=>check(FK.includes(k), `SHAKIES_FETES ${id} : ${k}`)); });
for(const id of new3){
  const r=R.find(x=>x.id===id);
  check(!!sh.TX[r.t], `${id} : consistance ${r.t}`);
  check(r.c.length===2 && r.c.every(c=>/^#[0-9a-f]{6}$/i.test(c)), `${id} : couleurs`);
  check(r.occ && r.occ.length && r.occ.every(k=>FK.includes(k)), `${id} : occasions`);
  check(r.ing.every(([q,u,n])=>q>0 && n && !/^\d/.test(n)), `${id} : ingrédient mal analysé`);
  const vol=sh.shVol(r); check(vol>=350 && vol<=750, `${id} : volume ${vol}`);
  const need=sh.needFor(id); check(Object.keys(need).length>0 && Object.values(need).every(v=>isFinite(v)), `${id} : besoins`);
  const unknown=r.ing.map(i=>sh.ingKey(i[2])).filter(k=>k&&k.startsWith("x_"));
  if(list||unknown.length) console.log(`  ${id} : ${r.t}, ${Math.round(vol)} ml${unknown.length?" ; hors catalogue : "+unknown.join(", "):""}`);
  check(unknown.length===0, `${id} : ingrédient hors catalogue`);
}
const shFe=R.filter(r=>sh.isFete(r));
console.log(`Shakies : ${R.length} (${new3.length} nouveaux) ; fêtes ${shFe.length} ;`, FK.map(k=>`${sh.FETES[k].label} ${R.filter(r=>sh.isFete(r,k)).length}`).join(", "));
// saison des fêtes
check(sh.fetesSeason(new Date(2026,11,1)) && sh.fetesSeason(new Date(2027,0,6)) && !sh.fetesSeason(new Date(2027,0,7)) && !sh.fetesSeason(new Date(2026,10,30)), "fetesSeason");
check(sh.fetesYear(new Date(2027,0,3))===2026 && sh.fetesYear(new Date(2026,11,20))===2026, "fetesYear");

console.log(fails ? `\n${fails} échec(s)` : "\nTout est bon.");
process.exit(fails?1:0);
