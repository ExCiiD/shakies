/* Tests du moteur de quantités Foodies (js/qty-engine.js) sur toutes les recettes.
   Lancer depuis la racine du projet :  node tests/qty-engine.test.js [--show id1,id2] [--all]
   Vérifie : aucune exception, taux d'analyse, distribution des parts de base, cas fixés à la main. */
const fs=require("fs"), vm=require("vm"), path=require("path"), assert=require("assert");
const root=path.join(__dirname,"..");
const ctx={window:{}, location:{protocol:"http:"}, store:{get:(k,d)=>d}, console};
ctx.globalThis=ctx; vm.createContext(ctx);
const load=f=>vm.runInContext(fs.readFileSync(path.join(root,f),"utf8").replace(/^const (\w+)\s*=/gm,"var $1 ="), ctx, {filename:f});
["chefskiss-data.js","chefskiss-data2.js","chefskiss.js","js/qty-engine.js"].forEach(load);
const QTY=ctx.QTY, D=ctx.ckData();
const args=process.argv.slice(2);
let fails=0; const check=(ok,msg)=>{ if(!ok){ fails++; console.log("  ÉCHEC : "+msg); } };

/* 1. aucune exception, toutes tailles */
let lines=0, numeric=0, nonNum=0, errs=0;
const dist={};
for(const r of D){
  try{
    const A=QTY.analyze(r); dist[A.base]=(dist[A.base]||0)+1;
    A.lines.forEach(l=>{ lines++; if(l.p.v!=null) numeric++; else nonNum++; });
    for(const N of QTY.SIZES) r.i.forEach((_,k)=>{ const s=QTY.scaleLine(r,k,N,A); if(/NaN|undefined|Infinity/.test(s.q+s.name)) throw new Error(`${r.id} [${k}] N=${N} : ${s.q}`); });
    QTY.mouldNote(r,10);
  }catch(e){ errs++; if(errs<10) console.log("Exception", r.id, e.message); }
}
console.log(`${D.length} recettes, ${lines} lignes ; chiffrées ${numeric} (${(100*numeric/lines).toFixed(1)} %), non chiffrées ${nonNum} ; exceptions ${errs}`);
console.log("Parts de base :", Object.keys(dist).sort((a,b)=>a-b).map(k=>`${k}:${dist[k]}`).join("  "));
check(errs===0, "exceptions");

/* 2. catégories : répartition */
const cats={}; D.forEach(r=>QTY.lines(r).forEach(l=>cats[l.cat]=(cats[l.cat]||0)+1));
console.log("Catégories :", Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${v}`).join(", "));

/* 3. analyseur */
const P=QTY.parse;
const eq=(a,b,m)=>check(Math.abs(a-b)<1e-6, `${m} : ${a} ≠ ${b}`);
eq(P("100g").v,100,"100g"); check(P("100g").u==="g","unité g");
eq(P("1,5 kg").v*P("1,5 kg").k,1500,"1,5 kg");
eq(P("40cl").v*P("40cl").k,400,"40cl"); eq(P("1 Litre").v*P("1 Litre").k,1000,"1 Litre");
check(P("2 càs").u==="cs","càs"); check(P("1/2 càc").u==="cc"&&P("1/2 càc").v===.5,"1/2 càc");
eq(P("2 à 3 gousses").v,2.5,"plage 2 à 3"); check(P("2-3").lo===2&&P("2-3").hi===3,"plage 2-3");
check(P("Au goût").txt==="Au goût","au goût"); check(P("Pour la cuisson").v==null,"pour la cuisson");
check(P("1 belle pièce").qual>1,"qualificatif belle"); check(P("2 belles pincées").u==="pincée","pincée");
check(P("Une poignée").v===1&&P("Une poignée").u==="poignée","une poignée");
check(P("2 belles boules par personne").per===true,"par personne");
/* classement */
const C=QTY.classify;
[["Spaghetti","feculent"],["Riz basmati","feculent"],["Lentilles corail","feculent"],["Pommes de terre","pdt"],["Blancs de poulet","proteine"],
 ["Œufs","oeuf"],["Oignon jaune","legume"],["Lait de coco","liquide"],["Bouillon de légumes","liquide"],["Farine de blé","patisserie"],["Sucre en poudre","patisserie"],
 ["Levure chimique","levure"],["Huile d'olive extra vierge","gras"],["Sel fin","epice"],["Cumin en poudre","epice"],["Gousses d'ail","aromate"],["Coriandre fraîche","aromate"],
 ["Sauce soja claire","condiment"],["Huile de friture","friture"],["Parmesan","fromage"],["Tofu ferme","proteine"],["Mangue mûre","fruit"]]
 .forEach(([n,c])=>check(C(n,"")===c, `classify(${n}) = ${C(n,"")} au lieu de ${c}`));
check(C("Eau","1L (pour cuisson)")==="cuisson","eau de cuisson");
check(C("Huile neutre","1 Litre (bain profond)")==="friture","bain de friture");

/* 4. mise à l'échelle de textes (contrôlés à la main) */
const S=(q,f,cat,name)=>QTY.scaleText(q,f,{cat,name:name||""});
const T=(q,f,cat,want,name)=>{ const got=S(q,f,cat,name); check(got===want, `scale("${q}", ×${f}, ${cat}) = "${got}" au lieu de "${want}"`); };
T("100g",2,"feculent","200 g"); T("500g",2.5,"feculent","1,25 kg"); T("400g",.5,"feculent","200 g"); T("125g",.75,"proteine","95 g");
T("40cl",2,"liquide","80 cl"); T("75cl",2,"liquide","1,5 l"); T("400ml",.5,"liquide","200 ml");
T("2 càs",2,"liquide","4 c. à s."); T("1 càc",.5,"patisserie","½ c. à c."); T("2 càc",2,"patisserie","4 c. à c."); T("3 càc",2,"patisserie","2 c. à s.");
T("1 pincée",2,"epice","2 pincées"); T("1 càc",2,"epice","1 ¾ c. à c.");
T("3 pièces",.5,"oeuf","2 pièces","Œufs"); T("1 pièce",2,"legume","2 pièces","Oignon"); T("1 pièce",.5,"legume","½ pièce","Oignon");
T("1 belle pièce",2,"fruit","2 belles pièces","Mangue"); T("2 gousses",2,"aromate","4 gousses","Ail"); T("2 à 3 gousses",2,"aromate","4 à 5 gousses","Ail"); T("4 gousses",.5,"aromate","2 gousses","Ail");
T("Au goût",2,"epice","Au goût"); T("1 sachet (11g)",2,"levure","2 sachets (22 g)");
T("1/2 pièce",2,"legume","1 pièce","Oignon"); T("2 belles pincées",3,"epice","5 belles pincées");

/* 5. parts de base de recettes connues (fourchette jugée crédible à la main) */
[["ita-mea-carbonara-28",4,4],["fra-brk-crepes-53",4,5],["fra-des-gateauyaourt-215",6,8],["ita-sau-bolognaise-14",5,7],["asi-mea-tonkatsu-100",2,2],
 ["ita-mea-risotto-39",4,5],["fra-mea-bourguignon-51",6,8],["ind-mea-daltadka-398",3,4],["fra-mea-nicoise-385",4,5],["asi-mea-curry-06",4,4],
 ["fra-des-tartetatin-457",6,8],["mex-mea-chili-55",5,6],["fra-mea-omelette-124",1,2]]
 .forEach(([id,lo,hi])=>{ const r=D.find(x=>x.id===id); if(!r) return check(false,"recette absente "+id); const b=QTY.analyze(r).base; check(b>=lo&&b<=hi, `${id} : base ${b}, attendu ${lo}-${hi}`); });
/* 6. mise à l'échelle de lignes réelles */
const line=(id,k,N)=>{ const r=D.find(x=>x.id===id); return QTY.scaleLine(r,k,N).q; };
check(line("ita-mea-carbonara-28",0,8)==="800 g", "carbonara pâtes ×2");
check(line("ita-mea-carbonara-28",2,2)==="2 pièces", "carbonara jaunes ÷2");
check(line("asi-brk-congee-62",1,8)!=="1.2 Litre", "congee bouillon mis à l'échelle");

console.log(fails ? `\n${fails} échec(s)` : "\nTous les contrôles passent.");

/* 7. recettes représentatives : quantités à 2 / 4 / 8 / 10 personnes */
const SAMPLE = args.includes("--show") ? args[args.indexOf("--show")+1].split(",") : null;
function show(r){
  const A=QTY.analyze(r);
  console.log(`\n=== ${r.n} [${r.id}] · ${r.grp}/${r.sub} · base ${A.base} (${A.src})`);
  A.why.forEach(w=>console.log(`    ${w.label}${w.g!=null?` : ${Math.round(w.g)} g`:""}${w.ref?` / ${w.ref}`:""} → ${(+w.n).toFixed(2)}`));
  const Ns=[2,4,8,10];
  r.i.forEach(([n,q],k)=>{ const c=Ns.map(N=>{ const s=QTY.scaleLine(r,k,N,A); return (s.name!==n?"«"+s.name+"» ":"")+s.q+(s.note?" ["+s.note+"]":""); });
    console.log(`  ${n.slice(0,38).padEnd(38)} ${String(q).slice(0,22).padEnd(22)} | ${A.lines[k].cat.padEnd(10)} | ${c.join(" | ")}`); });
  const mn=QTY.mouldNote(r,8); if(mn) console.log("  moule (8) : "+mn);
}
if(SAMPLE) SAMPLE.forEach(id=>{ const r=D.find(x=>x.id===id||x.n.toLowerCase().includes(id.toLowerCase())); r?show(r):console.log("introuvable "+id); });
if(args.includes("--list")) D.forEach(r=>{ const A=QTY.analyze(r); console.log(String(A.base).padStart(2), A.src.padEnd(10), r.grp.padEnd(6), r.n); });
process.exitCode = fails||errs ? 1 : 0;
