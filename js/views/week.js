/* ============================================================
   Vue Semaine : Menu | Courses. Commune aux deux univers (pas de sélecteur), accent = encre.
   - Menu : state.pick (shakies) + state.ckPick (plats), modifiable ligne par ligne.
   - Courses : calculées en direct depuis le menu (weekLists, js/shop-model.js).
     Deux états par article, mémorisés : « déjà à la maison » (avant) et « dans le panier » (au magasin).
   Styles : css/week.css. Modèle : js/shop-model.js. Toutes les actions commencent par "wk".
   ============================================================ */
const rayLabel = r => r.replace(/^\S+\s+/,""); // les noms de rayon portent un emoji (clé de données) : on ne l'affiche pas
if(!ICONS.home) ICONS.home='<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5H9v5.5H5.5A1.5 1.5 0 0 1 4 19z"/>';
if(!ICONS.store) ICONS.store='<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12v8h13v-8M10 20v-4.5h4V20"/>';

// état d'interface (non mémorisé, sauf l'onglet Menu / Courses)
const WK = { seg:store.get("wkSeg","menu"), fold:{cart:false, home:false, placard:false}, ptab:null, pq:"", lock:null,
  fill:null, timer:null };
// espace insécable entre un nombre et ce qui le suit (« 4 pers. », « 1 sachet de 1 kg », « 2,50 € ») : jamais coupés en fin de ligne
const wkNb = s => String(s).replace(/(\d) (?=\S)/g,"$1\u00a0");
const wkReduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wkSnap = () => ({pick:state.pick.slice(), ckPick:state.ckPick.slice(), ckx:{...weekState().ckx}});
function wkRestore(s){ state.pick=s.pick; state.ckPick=s.ckPick; weekState().ckx=s.ckx; Week.save(); saveWeek(); keepY(render); }

/* Compteurs : on compte des recettes (un shakie prévu 3 fois = 1 recette), les répétitions à part.
   Le badge de l'onglet (Week.total, js/core.js) compte de la même façon. */
function wkCounts(){
  const w=weekState(), sh=new Set(state.pick).size, ck=state.ckPick.length;
  const ckTimes=state.ckPick.reduce((s,id)=>s+(w.ckx[id]||1),0);
  return {sh, shTimes:state.pick.length, ck, ckTimes, rec:sh+ck, times:state.pick.length+ckTimes};
}
// « 2 recettes, 3 fois » quand il y a des répétitions, sinon « 2 »
const wkCountLabel = (rec, times, word=false) => times>rec ? `${plural(rec,"recette")}, ${times} fois` : (word?plural(rec,"recette"):String(rec));

/* ---------- Menu ---------- */
// photo d'un plat seulement proche (pas la vraie recette) : l'illustration, comme dans Recettes (RV.near, js/views/recipes.js)
const wkNear = r => typeof RV!=="undefined" && RV.near ? RV.near(r) : false;
function wkThumb(r, sh){
  return sh ? `<span class="wk-thumb" style="background:${grad(r)}">${esc(r.emoji)}</span>`
    : `<span class="wk-thumb" style="background:${ckGrad(r)}"><span>${esc(r.emoji)}</span>${wkNear(r)?"":ckImg(r,120)}</span>`;
}
function wkMenuRow(id, n, sh){
  const r = sh ? R.find(x=>x.id===id) : ckGet(id); if(!r) return "";
  const name = sh ? r.nom : ckShort(r.n);
  const sub = sh ? `Shakie · ${TX[r.t]?.label||""}` : `${CK_GROUPS[r.grp]?.[2]||"Plat"} · ${ckTime(r.t)} · ${dishPeople(id)}\u00a0pers.`;
  return `<div class="wk-item">
    <button class="wk-open" data-act="open" data-id="${esc(id)}">${wkThumb(r,sh)}<span class="wk-main"><span class="wk-name">${esc(name)}</span><span class="wk-sub">${esc(sub)}</span></span></button>
    <div class="wk-ctl">
      ${UI.iconButton("swap",`Changer ${name}`,{act:"wkSwap",id,cls:"wk-swap"})}
      <div class="wk-step" role="group" aria-label="Nombre de fois : ${n}">
        ${UI.iconButton(n>1?"minus":"trash", n>1?"Une fois de moins":`Retirer ${name}`,{act:"wkMinus",id})}
        <span class="wk-n">${n}</span>
        ${UI.iconButton("plus","Une fois de plus",{act:"wkPlus",id})}
      </div>
    </div></div>`;
}
// « Nous sommes N » : nombre de personnes des plats de la semaine (quantités et courses, js/qty-engine.js)
function wkPeopleRow(){
  const w=weekState(), N=weekPeople(), S=QTY.SIZES, i=S.indexOf(N);
  const own=Object.keys(w.ppl||{}).filter(id=>state.ckPick.includes(id) && QTY.SIZES.includes(+w.ppl[id]) && +w.ppl[id]!==N).length;
  return `<div class="wk-ppl"><div class="wk-ppl-txt"><b>Nous sommes ${N}</b><span>${own?`${plural(own,"plat")} avec ${own>1?"leur":"son"} propre nombre · <button class="wk-link" data-act="wkPplAll">Tout mettre à ${N}</button>`:`Quantités des plats et courses calculées pour ${N} personnes`}</span></div>
    <div class="wk-step" role="group" aria-label="Nombre de personnes : ${N}">
      ${UI.iconButton("minus","Une personne de moins",{act:"wkPpl",id:"-1",attrs:i<=0?"disabled":""})}<span class="wk-n">${N}</span>${UI.iconButton("plus","Une personne de plus",{act:"wkPpl",id:"1",attrs:i>=S.length-1?"disabled":""})}
    </div></div>`;
}
function wkMenu(){
  const w=weekState(), pc={}; state.pick.forEach(id=>pc[id]=(pc[id]||0)+1);
  const nSh=state.pick.length, nCk=state.ckPick.length;
  if(!nSh && !nCk) return UI.empty({icon:"calendar", title:"Rien de prévu pour l'instant",
    text:"Ajoute des recettes depuis leur fiche, ou laisse le hasard composer un menu qui réutilise les mêmes ingrédients.",
    action:`<div class="wk-empty-acts">${UI.button("Compléter au hasard",{act:"wkFill",icon:"dice"})}${UI.button("Choisir des recettes",{act:"wkPicker",icon:"plus",variant:"secondary"})}</div>`});
  // Foodies : plats principaux, puis « À côté » (snacks, accompagnements, sauces), puis le sucré ; l'ordre d'ajout est gardé dans chaque groupe
  const ckGroup = (role, title) => { const ids=state.ckPick.filter(id=>ckRole(ckGet(id))===role); if(!ids.length) return "";
    const times=ids.reduce((s,id)=>s+(w.ckx[id]||1),0);
    return UI.group(ids.map(id=>wkMenuRow(id,w.ckx[id]||1,false)).join(""),{title:`${title} <span>· ${wkCountLabel(ids.length,times)}</span>`, cls:"wk-menu"}); };
  return (nSh?UI.group(Object.keys(pc).map(id=>wkMenuRow(id,pc[id],true)).join(""),{title:`Shakies <span>· ${wkCountLabel(Object.keys(pc).length,nSh)}</span>`, cls:"wk-menu"}):"")
    + (nCk?wkPeopleRow()+ckGroup("main","Plats")+ckGroup("side","À côté")+ckGroup("sweet","Desserts & boulangerie"):"")
    + `<div class="wk-menu-acts">${UI.button("Ajouter une recette",{act:"wkPicker",icon:"plus",variant:"secondary"})}${UI.button("Compléter au hasard",{act:"wkFill",icon:"dice",variant:"secondary"})}</div>`
    + `<p class="wk-foot">${icon("swap",{size:16})}<span>« Changer » propose une recette du même genre (un plat pour un plat, une sauce pour une sauce), qui réutilise ce que tu achètes déjà.</span></p>`
    + `<div class="wk-new">${UI.button("Nouvelle semaine",{act:"wkNewWeek",icon:"refresh",variant:"ghost",size:"sm"})}<span>Vide le menu et décoche les courses. Tes réglages restent.</span></div>`;
}

/* ---------- Courses ---------- */
const wkPrice = i => i.cost==null ? "" : (state.priceMode==="moyen" && i.volatile && i.hi-i.lo>.05
  ? `<span class="wk-p">${wkNb(eur(i.cost))}<small>${wkNb(eur(i.lo))} – ${wkNb(eur(i.hi))}</small></span>` : `<span class="wk-p">${wkNb(eur(i.cost))}</span>`);
function wkSub(i){
  const bits=[];
  if(i.qty) bits.push(esc(wkNb(i.qty)));
  if(i.extra) bits.push("ajouté à la main");
  if(i.needed) bits.push("à racheter pour le placard");
  if(state.priceMode==="precis" && i.saison) bits.push(i.saison==="in"?`<span class="wk-in">${icon("leaf",{size:13})}de saison</span>`:"hors saison");
  return bits.join(" · ");
}
// nom accessible d'une ligne : l'article et son état (« déjà à la maison », « dans le panier » ou « à acheter »)
const wkRowLabel = (base, home, on) => `${base} : ${on ? (home?"déjà à la maison":"dans le panier") : "à acheter"}`;
// st : "" (à acheter) | "have" (à la maison) | "cart" (dans le panier)
function wkItem(i, st, act){
  // deux cases différentes : maison (carré arrondi, maison en filigrane) avant les courses ; rond + coche pour le panier
  const home = act==="wkHave", boxIc = home ? "home" : "check";
  const on=!!st;
  const label = home ? (st?"Remettre dans la liste":"Déjà à la maison") : (st?"Ressortir du panier":"Mettre dans le panier");
  const base = [i.nom, i.qty, i.cost!=null?eur(i.cost):""].filter(Boolean).join(", ");
  return `<li class="wk-row${on?" is-"+st:""}" role="checkbox" aria-checked="${on}" tabindex="0" data-act="${act}" data-id="${esc(i.k)}" data-lbl="${esc(base)}" aria-label="${esc(wkRowLabel(base,home,on))}" title="${label}">
    <span class="wk-box${home?" wk-box-home":""}">${icon(boxIc,{size:16,stroke:2.4})}</span>
    <span class="wk-main"><span class="wk-name">${esc(i.nom)}</span>${wkSub(i)?`<span class="wk-sub">${wkSub(i)}</span>`:""}</span>
    ${wkPrice(i)}
    ${i.extra?`<button class="wk-del" data-act="wkExtraDel" data-id="${esc(i.k)}" aria-label="Supprimer ${esc(i.nom)}">${icon("close",{size:16})}</button>`:""}
  </li>`;
}
function wkRayons(items, act){
  return ALL_RAYONS.map(ray=>{ const its=items.filter(i=>i.rayon===ray); if(!its.length) return "";
    return `<section class="group wk-ray"><h2 class="group-title">${rayLabel(ray)} <span>${its.length}</span></h2>
      <ul class="group-body wk-list">${its.map(i=>wkItem(i,"",act)).join("")}</ul></section>`; }).join("");
}
function wkFold(key, title, n, inner){
  if(!n) return "";
  return `<details class="wk-fold" data-fold="${key}"${WK.fold[key]?" open":""}>
    <summary><span>${title}</span><b>${n}</b>${icon("chevron-down",{size:18,cls:"wk-chev"})}</summary>${inner}</details>`;
}
const wkAddForm = () => `<form class="wk-add" data-wkadd autocomplete="off">
  ${icon("plus",{size:20,cls:"wk-add-ic"})}<input name="item" maxlength="60" enterkeyhint="done" placeholder="Ajouter un article" aria-label="Ajouter un article à la liste">
  <button type="submit" class="btn btn-sm btn-primary">Ajouter</button></form>`;

function wkCourses(S){
  const w=weekState(), store_=!!w.store;
  if(!S.items.length) return UI.empty({icon:"basket", title:"Pas encore de courses",
    text:"La liste se remplit toute seule à partir du menu. Tu peux aussi ajouter des articles à la main.",
    action:UI.button("Voir le menu",{act:"wkSeg",id:"menu",variant:"secondary"})}) + wkAddForm();
  const mode = store_ ? "" : `<button class="wk-go" data-act="wkMode" data-id="store">${icon("store",{size:24,cls:"wk-go-ic"})}
    <span class="wk-main"><span class="wk-name">Je pars faire les courses</span><span class="wk-sub">Grandes lignes, coche d'une main, écran allumé</span></span>${icon("chevron",{size:18,cls:"row-chev"})}</button>`;
  const hasFrozenBanana = state.pick.some(id=>R.find(r=>r.id===id)?.ing.some(i=>/banane surgel/.test(i[2])));
  const notes = `<div class="wk-notes">
    ${hasFrozenBanana?`<div class="tip">${icon("snowflake",{size:18})}<span>Congèle une partie des bananes en rondelles dès ton retour : plusieurs shakies les veulent surgelées.</span></div>`:""}
    <p>Quantités arrondies au lot à acheter (bloc, paquet, barquette…). Prix indicatifs pour ${REGIONS[state.region].nom}${state.priceMode==="precis"?`, en ${MOIS[new Date().getMonth()]}`:", moyenne sur l'année"} : ils varient selon le magasin.
    ${S.unknown?plural(S.unknown,"article")+" sans prix connu. ":""}Glaçons et eau non comptés.</p>
    ${w.have.length||w.cart.length||w.need.length?UI.button("Tout réinitialiser",{act:"wkReset",icon:"refresh",variant:"ghost",cls:"wk-reset"}):""}
  </div>`;
  const placard = wkFold("placard","Au placard, à vérifier", S.placard.length,
    `<p class="wk-fold-hint">Sel, huile, épices… Touche ce qui manque pour l'ajouter à la liste.</p><ul class="group-body wk-list">${S.placard.map(i=>
      `<li><button class="wk-row wk-pl" data-act="wkNeed" data-id="${esc(i.k)}" aria-label="Il manque : ${esc(i.nom)}. Ajouter à la liste">
        <span class="wk-box wk-box-add">${icon("plus",{size:16,stroke:2.2})}</span><span class="wk-main"><span class="wk-name">${esc(i.nom)}</span></span></button></li>`).join("")}</ul>`);

  if(!store_){
    return mode + `<p class="wk-hint">${icon("home",{size:18})}<span>Touche ce que tu as déjà à la maison : l'article sort de la liste, sans être effacé.</span></p>`
      + (S.left.length ? wkRayons(S.left,"wkHave")
         : `<div class="wk-allset">${icon("check",{size:22})}<span>${S.inCart.length?"Tout le reste est dans le panier.":"Tu as déjà tout à la maison."}</span></div>`)
      + wkAddForm()
      + wkFold("cart","Dans le panier", S.inCart.length, `<ul class="group-body wk-list">${S.inCart.map(i=>wkItem(i,"cart","wkCart")).join("")}</ul>`)
      + wkFold("home","Déjà à la maison", S.atHome.length, `<ul class="group-body wk-list">${S.atHome.map(i=>wkItem(i,"have","wkHave")).join("")}</ul>`)
      + placard + notes;
  }
  // mode magasin
  const n=S.toBuy.length, x=S.inCart.length, pct=n?Math.round(x/n*100):0;
  return mode + `<div class="wk-progress" role="status" aria-live="polite">
      <div class="wk-prog-top"><span><b>${x}</b> sur ${n} dans le panier</span>${UI.button("Terminer",{act:"wkMode",id:"plan",variant:"secondary",size:"sm"})}</div>
      <div class="wk-bar"><i style="width:${pct}%"></i></div></div>`
    + (S.left.length ? `<p class="wk-hint wk-hint-store">${icon("check",{size:18,stroke:2.4})}<span>Touche un article quand il est dans ton panier.</span></p><div class="wk-store">${wkRayons(S.left,"wkCart")}</div>`
       : `<div class="wk-done">${icon("check",{size:30,stroke:2.4})}<p class="wk-done-t">Tout est dans le panier</p>
          <p>Bonnes courses. Les cases restent cochées jusqu'à ce que tu réinitialises la liste.</p>${UI.button("Terminer les courses",{act:"wkMode",id:"plan"})}</div>`)
    + wkAddForm()
    + (x?`<section class="group wk-ray wk-incart"><h2 class="group-title">Dans le panier <span>${x}</span></h2><ul class="group-body wk-list">${S.inCart.map(i=>wkItem(i,"cart","wkCart")).join("")}</ul></section>`:"")
    + (S.atHome.length?`<p class="wk-foot">${icon("home",{size:16})}<span>${plural(S.atHome.length,"article")} déjà à la maison, masqué${S.atHome.length>1?"s":""} ici.</span></p>`:"")
    + placard + notes;
}

/* ---------- vue ---------- */
function wkView(){
  const w=weekState(), S=weekLists(), C=wkCounts(), nRec=C.rec;
  const seg = WK.seg==="courses" ? "courses" : "menu";
  // un seul montant à l'écran : ce qui reste à acheter (sans « déjà à la maison » ni le panier), le même dans les deux onglets.
  // Le coût du menu entier n'apparaît que dans « Compléter au hasard », nommé « coût du menu ».
  const sub = nRec ? `${wkCountLabel(nRec,C.times,true)} · ${REGIONS[state.region].nom}` : REGIONS[state.region].nom;
  const sum = `<div class="wk-sum"><b>${S.left.length?priceSpan(S.leftCost,S.leftLo,S.leftHi):"0\u00a0€"}</b><span>${S.left.length?plural(S.left.length,"article")+" à acheter":S.inCart.length?"tout est dans le panier":"rien à acheter"}</span></div>`;
  let bar="";
  if(seg==="menu" && nRec)
    bar=UI.actionBar(`${sum}${UI.button("Voir les courses",{act:"wkSeg",id:"courses",icon:"basket"})}`);
  else if(seg==="courses" && S.items.length)
    bar=UI.actionBar(`${sum}${UI.button("Partager",{act:"wkExport",icon:"share",variant:w.store?"secondary":undefined})}`);
  return UI.largeTitle("Ma semaine",{sub})
    + UI.segmented([["menu",`Menu · ${nRec}`],["courses",`Courses · ${S.left.length}`]], seg, "wkSeg", {cls:"wk-seg", label:"Menu ou courses"})
    + `<div class="wk-body wk-${seg}${w.store&&seg==="courses"?" is-store":""}">${seg==="menu"?wkMenu():wkCourses(S)}</div>` + bar;
}
function wkMount(){
  const f=app.querySelectorAll("form[data-wkadd]");
  f.forEach(form=>form.addEventListener("submit",e=>{ e.preventDefault(); wkAddExtra(form); }));
  app.querySelectorAll("details.wk-fold").forEach(d=>d.addEventListener("toggle",()=>{ WK.fold[d.dataset.fold]=d.open; }));
  document.body.classList.toggle("wk-storemode", !!weekState().store && WK.seg==="courses");
  wkLock(!!weekState().store && WK.seg==="courses");
}
defineView("week", {
  tab:"week", title:"Ma semaine", largeTitle:true, version:true,
  top: () => UI.iconButton("settings","Réglages des prix",{act:"wkSettings"}),
  render: wkView,
  mount: wkMount,
});

// ancien format v3.0 : on migre dès le chargement, pour que le badge de l'onglet compte tout le menu
if(state.week && state.week.v!==2) weekState();

/* ---------- écran allumé au magasin (Screen Wake Lock, si disponible) ---------- */
async function wkLock(on){
  try{
    if(on && !WK.lock && navigator.wakeLock && document.visibilityState==="visible"){
      WK.lock=await navigator.wakeLock.request("screen"); WK.lock.addEventListener("release",()=>{ WK.lock=null; });
    } else if(!on && WK.lock){ const l=WK.lock; WK.lock=null; await l.release(); }
  }catch{ WK.lock=null; }
}
const wkInStore = () => state.view==="week" && WK.seg==="courses" && !!state.week?.store;
document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible" && wkInStore()) wkLock(true); });
// on quitte la Semaine (onglet, fiche, retour) : on rend l'écran et on enlève la classe du mode magasin
document.addEventListener("click",()=>setTimeout(()=>{ if(!wkInStore()){ wkLock(false); if(state.view!=="week") document.body.classList.remove("wk-storemode"); } },0));
// feuille Partager : « Autres options » reste ouvert d'un changement de format à l'autre (toggle ne remonte pas : capture)
document.addEventListener("toggle",e=>{ if(e.target.classList?.contains("wk-exmore")) WK.exOpen=e.target.open; },true);

/* ---------- feuilles ---------- */
function wkSheetRefresh(html){ const b=$("#sheets .sheet-body"); if(b) b.innerHTML=html; }

// Réglages : région, mode de prix, saison
function wkSettingsHTML(){
  const reg=REGIONS[state.region]||REGIONS.metro, m=new Date().getMonth()+1, precis=state.priceMode==="precis";
  const names=[...new Set(Object.entries(SEASONS[reg.saison]||{}).filter(([k,ms])=>ms.includes(m)&&CAT[k])
    .map(([k])=>CAT[k][0].replace(/\s*\(.*?\)\s*/g,"").toLowerCase()))];
  return `<label class="wk-field">${icon("map-pin",{size:20})}<span>Prix pour</span>
      <select class="wk-select" data-change="wkRegion" aria-label="Région des prix">${Object.entries(REGIONS).map(([k,v])=>`<option value="${k}"${k===state.region?" selected":""}>${v.nom}</option>`).join("")}</select></label>
    <h3 class="wk-set-h">Calcul des prix</h3>
    ${UI.segmented([["precis","Prix du mois"],["moyen","Moyenne sur l'année"]], state.priceMode, "wkPmode", {label:"Calcul des prix"})}
    <p class="wk-set-p">${precis
      ? `Le prix de ${MOIS[m-1]} : un fruit de saison coûte moins cher, un fruit hors saison plus cher.`
      : "Une moyenne sur toute l'année. Pour les fruits qui changent selon la saison, la liste affiche une fourchette."}</p>
    ${names.length?`<div class="wk-season">${icon("leaf",{size:18})}<span>De saison en ${MOIS[m-1]} : ${esc(names.join(", "))}.</span></div>`:""}
    <p class="wk-set-note">Prix indicatifs, arrondis au lot à acheter. Ils varient selon le magasin et les arrivages.</p>`;
}

// Compléter au hasard
function wkFillHTML(){
  const f=WK.fill, nSh=state.pick.length, nCk=mainDishCount();
  const free=(f.nSh-nSh)+(f.nCk-nCk);
  const cur=weekLists().total;
  // menu complet (12 shakies et 10 plats) : on l'explique au lieu d'un bouton mort
  if(nSh>=Week.MAX_SHAKIES && nCk>=WEEK_MAX_CK)
    return `<p class="wk-fill-full"><b>Le menu est complet</b>${Week.MAX_SHAKIES} shakies et ${WEEK_MAX_CK} plats, le maximum pour une semaine. Retire une recette du menu pour laisser le hasard en ajouter.</p>
      ${UI.button("Fermer",{act:"sheetClose",variant:"secondary",full:true})}`;
  const step=(key,label,val,min,max)=>`<div class="wk-fill-row"><span class="wk-fill-l">${label}<small>${min?`dont ${min} déjà prévu${min>1?"s":""}`:"aucun prévu"}</small></span>
    <div class="wk-step">${UI.iconButton("minus",`${label} : moins`,{act:"wkFillStep",id:key+":-1",attrs:val<=min?"disabled":""})}<span class="wk-n">${val}</span>${UI.iconButton("plus",`${label} : plus`,{act:"wkFillStep",id:key+":1",attrs:val>=max?"disabled":""})}</div></div>`;
  return `<p class="wk-set-p">Tes recettes restent en place. Le hasard remplit les places libres avec des recettes qui partagent les mêmes ingrédients.</p>
    <div class="group-body wk-fill">${step("nSh","Shakies",f.nSh,nSh,Week.MAX_SHAKIES)}${step("nCk","Plats",f.nCk,nCk,WEEK_MAX_CK)}</div>
    <p class="wk-set-note">Côté plats, seuls les plats principaux comptent : ce qui est « À côté » et les desserts ne prennent pas de place.</p>
    <h3 class="wk-set-h">Budget de la semaine</h3>
    <div class="chips wrap wk-budgets">${wkBudgets(cur,f.budget).map(b=>UI.chip(budgetLabel(b),{on:f.budget===b,act:"wkFillBudget",id:String(b)})).join("")}</div>
    <p class="wk-set-note">${nSh+nCk?`Coût du menu actuel : ${priceSpan(cur,cur,cur)} (ce que tu as déjà à la maison compris). `:""}Si le budget est trop juste, on ajoute moins de recettes.</p>
    ${UI.button(free>0?`Ajouter ${plural(free,"recette")}`:"Choisis combien de recettes ajouter",{act:"wkFillGo",icon:"dice",full:true,attrs:free>0?"":"disabled"})}`;
}
// budgets proposés : seulement ceux au-dessus du coût du menu actuel (sinon rien ne peut être ajouté),
// complétés par paliers au-dessus de ce coût quand le menu dépasse déjà les budgets fixes ; « Sans limite » toujours
function wkBudgets(cur, chosen){
  const fixed=WEEK_BUDGETS.filter(b=>b!=null && b>cur);
  const step=cur<100?10:cur<300?20:50;
  for(let b=Math.ceil((cur+1)/step)*step; fixed.length<4; b+=step) if(!fixed.includes(b)) fixed.push(b);
  if(chosen!=null && !fixed.includes(chosen)) fixed.push(chosen);
  return [...fixed.sort((a,b)=>a-b), null];
}

// Ajouter une recette (sans quitter la Semaine)
function wkPickRow(r, sh){
  const id=r.id, n=sh?Week.count(id):(state.ckPick.includes(id)?1:0);
  const name=sh?r.nom:ckShort(r.n), meta=sh?(TX[r.t]?.label||""):`${r.cu} · ${ckTime(r.t)}`;
  return `<button class="wk-prow${n?" is-in":""}" data-act="wkPickAdd" data-id="${esc(id)}" aria-label="${esc(name)}${n?` (${sh?"×"+n:"au menu"})`:""}">
    ${wkThumb(r,sh)}<span class="wk-main"><span class="wk-name">${esc(name)}</span><span class="wk-sub">${esc(meta)}</span></span>
    <span class="wk-pbadge">${n?(sh?"× "+n:icon("check",{size:16,stroke:2.4})):icon("plus",{size:16,stroke:2.2})}</span></button>`;
}
// ~650 recettes : on n'en dessine que WK_PAGE à la fois, la suite arrive au défilement (IntersectionObserver).
// La recherche filtre toujours toute la liste (texte précalculé), puis dessine les premiers résultats.
const WK_PAGE=40;
const wkPickText = (r, sh) => (sh?r.nom+" "+r.ing.map(i=>i[2]).join(" "):r.n+" "+r.cu+" "+r.ingTxt).toLowerCase();
function wkPickItems(){
  const sh=WK.ptab==="sh", base=sh?R:ckData(), n=base.length;
  if(!WK.pall || WK.pall.base!==base || WK.pall.n!==n || WK.pall.sh!==sh)
    WK.pall={base, n, sh, all:(sh?base:base.filter(r=>r.grp!=="sauce")).map(r=>({r, s:wkPickText(r,sh)}))};
  const q=WK.pq.trim().toLowerCase();
  return q ? WK.pall.all.filter(x=>x.s.includes(q)) : WK.pall.all;
}
function wkPickRows(from){
  const sh=WK.ptab==="sh", list=wkPickItems(), end=Math.min(list.length, from+WK_PAGE);
  WK.pshown=end;
  const rows=list.slice(from,end).map(x=>wkPickRow(x.r,sh)).join("");
  return rows + (end<list.length ? `<div class="wk-pmore" aria-hidden="true"></div>` : "");
}
function wkPickerHTML(){
  const sh=WK.ptab==="sh";
  return `<div class="wk-pick-head">${UI.segmented([["sh","Shakies"],["ck","Plats"]], WK.ptab, "wkPtab")}
    <label class="search">${icon("search",{size:18})}<input type="search" data-input="wkPickSearch" placeholder="Chercher ${sh?"un shakie":"un plat"}…" value="${esc(WK.pq)}" aria-label="Chercher"></label></div>
    <div class="wk-plist">${wkPickRows(0)}</div>
    <p class="wk-pnone" hidden>Aucune recette ne correspond.</p>`;
}
function wkPickObserve(){
  WK.pio?.disconnect();
  const more=$("#sheets .wk-pmore"), root=$("#sheets .sheet");
  if(!more) return;
  if(!("IntersectionObserver" in window)){ more.outerHTML=wkPickRows(WK.pshown); return wkPickObserve(); }
  WK.pio=new IntersectionObserver(es=>{ if(!es.some(e=>e.isIntersecting)) return;
    WK.pio.disconnect(); const m=$("#sheets .wk-pmore"); if(!m) return;
    m.insertAdjacentHTML("beforebegin", wkPickRows(WK.pshown)); m.remove(); wkPickObserve();
  },{root, rootMargin:"0px 0px 600px 0px"});
  WK.pio.observe(more);
}
function wkPickFilter(){
  const list=$("#sheets .wk-plist"); if(!list) return;
  list.innerHTML=wkPickRows(0);
  const none=$("#sheets .wk-pnone"); if(none) none.hidden=!!list.children.length;
  wkPickObserve();
}

// Export
function wkExportHTML(){
  const fmt=state.exFmt||"simple", left=state.exLeft!==false, canShare=!!(navigator.share||window.Android);
  const b=(kind,label,ic)=>`<button data-act="wkEx" data-id="${kind}">${icon(ic,{size:20})}<span>${label}</span></button>`;
  const txt=weekText(fmt,left);
  // sans partage natif, pas de titre « Autres options » au-dessus d'une option principale absente : la grille seule.
  // une icône par canal : Messenger = éclair (celui de son logo), WhatsApp = bulle de message, SMS = téléphone
  const grid=`<div class="wk-exgrid">
        ${b("messenger","Messenger","zap")}${b("whatsapp","WhatsApp","message")}${b("sms","SMS","phone")}
        ${b("mail","E-mail","mail")}${b("copy","Copier","copy")}${b("file","Fichier .txt","download")}
      </div>`;
  return `${UI.segmented([["simple","Liste simple"],["detail","Détaillée"]], fmt, "wkExFmt", {label:"Format"})}
    <p class="wk-set-p">${fmt==="simple"
      ? "Un article par ligne, à coller dans Bring!, Google Keep ou une autre appli de courses."
      : "Par rayon, avec quantités, prix et le menu de la semaine. Pratique pour un message."}</p>
    <label class="wk-check-l"><input type="checkbox" data-change="wkExLeft"${left?" checked":""}> Sans ce qui est déjà dans le panier</label>
    <p class="wk-set-note">Ce que tu as déjà à la maison n'est jamais exporté.</p>
    ${canShare?`<button data-act="wkEx" data-id="share" class="wk-exmain">${icon("share",{size:22})}<span>Partager…<small>Messenger, WhatsApp, appli de courses…</small></span></button>`:""}
    ${canShare?`<details class="wk-exmore"${WK.exOpen?" open":""}>
      <summary><span>Autres options</span>${icon("chevron-down",{size:18,cls:"wk-chev"})}</summary>
      ${grid}
    </details>`:grid}
    <pre class="wk-pre">${esc(txt||"Rien à exporter : tout est déjà acheté ou à la maison.")}</pre>`;
}
async function copyText(txt){
  try{ await navigator.clipboard.writeText(txt); return true; }
  catch{ const ta=document.createElement("textarea"); ta.value=txt; document.body.appendChild(ta); ta.select();
    let ok=false; try{ ok=document.execCommand("copy"); }catch{} ta.remove(); return ok; }
}
async function doExport(kind){
  const txt=weekText(), title="Courses de la semaine", enc=encodeURIComponent(txt);
  if(!txt.trim()) return toast("Rien à exporter pour l'instant");
  const A=window.Android; // pont natif quand l'app tourne dans l'APK
  if(A){
    if(kind==="share") return A.share(txt);
    if(kind==="messenger") return A.shareTo("com.facebook.orca", txt);
    if(kind==="whatsapp") return A.shareTo("com.whatsapp", txt);
    if(kind==="sms") return A.openUrl("sms:?body="+enc);
    if(kind==="mail") return A.openUrl("mailto:?subject="+encodeURIComponent(title)+"&body="+enc);
    if(kind==="copy"){ A.copy(txt); return toast("Copié dans le presse-papiers"); }
    if(kind==="file") return toast(A.saveText("courses-shakies.txt", txt));
  }
  if(kind==="share" || (kind==="messenger" && navigator.share)){
    try{ await navigator.share({title, text:txt}); }catch(e){ if(e.name!=="AbortError") toast("Partage impossible ici, utilise « Copier »."); }
    return;
  }
  if(kind==="messenger"){ // pas d'API texte pour Messenger sur ordinateur : on copie puis on ouvre Messenger
    const ok=await copyText(txt); window.open("https://www.messenger.com/","_blank");
    return toast(ok?"Liste copiée : colle-la dans ta conversation Messenger.":"Copie impossible, sélectionne le texte de l'aperçu.");
  }
  if(kind==="whatsapp") return void window.open("https://wa.me/?text="+enc,"_blank");
  if(kind==="sms") return void (location.href="sms:?&body="+enc);
  if(kind==="mail") return void (location.href="mailto:?subject="+encodeURIComponent(title)+"&body="+enc);
  if(kind==="copy") return toast(await copyText(txt)?"Copié dans le presse-papiers":"Copie impossible, sélectionne le texte de l'aperçu.");
  if(kind==="file"){
    const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([txt],{type:"text/plain;charset=utf-8"}));
    a.download="courses-shakies.txt"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    return toast("Fichier courses-shakies.txt téléchargé");
  }
}

/* ---------- actions : menu ---------- */
const wkName = id => Week.isShakie(id) ? R.find(r=>r.id===id)?.nom : ckShort(ckGet(id)?.n||"");
ACTIONS.wkPpl = el => keepY(()=>{
  const w=weekState(), S=QTY.SIZES, i=S.indexOf(weekPeople());
  w.people=S[Math.max(0,Math.min(S.length-1,i+(+el.dataset.id)))]; saveWeek(); render();
  $(`[data-act="wkPpl"][data-id="${el.dataset.id}"]:not([disabled])`)?.focus();
});
ACTIONS.wkPplAll = () => keepY(()=>{ const w=weekState(), old={...(w.ppl||{})}; w.ppl={}; saveWeek(); render();
  toast("Tous les plats suivent la semaine", {action:"Annuler", onAction:()=>{ weekState().ppl=old; saveWeek(); keepY(render); }}); });
ACTIONS.wkSeg = el => { WK.seg=el.dataset.id; store.set("wkSeg",WK.seg); render(); window.scrollTo({top:0}); };
ACTIONS.wkPlus = el => keepY(()=>{
  const id=el.dataset.id, w=weekState();
  if(Week.isShakie(id)){ if(!Week.add(id)) toast(`${Week.MAX_SHAKIES} shakies au plus dans la semaine`); }
  else if((w.ckx[id]||1)>=4) toast("4 fois au plus pour un plat");
  else { w.ckx[id]=(w.ckx[id]||1)+1; saveWeek(); }
  render();
});
ACTIONS.wkMinus = el => keepY(()=>{
  const id=el.dataset.id, w=weekState(), snap=wkSnap();
  const n = Week.isShakie(id) ? Week.count(id) : (w.ckx[id]||1);
  if(Week.isShakie(id)) Week.remove(id);
  else if(n>1){ w.ckx[id]=n-1; if(w.ckx[id]===1) delete w.ckx[id]; saveWeek(); }
  else { Week.remove(id); delete w.ckx[id]; saveWeek(); }
  render();
  if(n===1) toast(`${wkName(id)} retiré du menu`,{action:"Annuler", onAction:()=>wkRestore(snap)});
});
ACTIONS.wkSwap = el => {
  const id=el.dataset.id, nid=weekSwap(id);
  if(!nid) return toast("Pas d'autre recette de ce genre à proposer");
  const snap=wkSnap(), w=weekState();
  if(Week.isShakie(id)) state.pick=state.pick.map(x=>x===id?nid:x);
  else { state.ckPick=state.ckPick.map(x=>x===id?nid:x); if(w.ckx[id]){ w.ckx[nid]=w.ckx[id]; delete w.ckx[id]; } saveWeek(); }
  Week.save();
  keepY(render);
  const row=app.querySelector(`.wk-open[data-id="${CSS.escape(nid)}"]`)?.closest(".wk-item");
  if(row && !wkReduced()) row.classList.add("wk-swapped");
  toast(`Remplacé par ${wkName(nid)}`,{action:"Annuler", onAction:()=>wkRestore(snap)});
};
ACTIONS.wkPicker = () => {
  WK.ptab = WK.ptab || (state.univers==="chef"?"ck":"sh"); WK.pq="";
  const sh=openSheet(wkPickerHTML(),{title:"Ajouter au menu", cls:"wk-sheet wk-sheet-pick", onClose:()=>WK.pio?.disconnect()});
  // openSheet (js/ui.js) focalise le premier champ : sur écran tactile, ça ouvrirait le clavier par-dessus la liste.
  // On rend le focus à la feuille elle-même, dans la même tâche (avant que le clavier ne s'ouvre).
  if(matchMedia("(pointer:coarse)").matches) sh?.focus({preventScroll:true});
  wkPickObserve();
};
ACTIONS.wkPtab = el => { WK.ptab=el.dataset.id; WK.pq=""; wkSheetRefresh(wkPickerHTML()); $("#sheets .sheet").scrollTop=0; wkPickObserve(); };
ACTIONS.wkPickSearch = el => { WK.pq=el.value; wkPickFilter(); };
ACTIONS.wkPickAdd = el => {
  const id=el.dataset.id, sh=Week.isShakie(id);
  if(sh){ if(!Week.add(id)) return toast(`${Week.MAX_SHAKIES} shakies au plus dans la semaine`); }
  else if(Week.has(id)){ Week.remove(id); delete weekState().ckx[id]; saveWeek(); }
  else Week.add(id);
  const r=sh?R.find(x=>x.id===id):ckGet(id);
  el.outerHTML=wkPickRow(r,sh);
  keepY(render);
};

// Compléter au hasard
ACTIONS.wkFill = () => {
  const w=weekState(), nCk=mainDishCount(), cur=weekLists().total;
  // budget : celui de la dernière fois (30 € au départ), mais jamais en dessous de ce que coûte déjà le menu
  let budget = w.budget===undefined ? 30 : w.budget;
  if(budget!=null && cur>=budget) budget = WEEK_BUDGETS.find(b=>b==null || b>cur);
  WK.fill={ nSh:Math.min(Week.MAX_SHAKIES,Math.max(state.pick.length, w.nSh??3)),
    nCk:Math.min(WEEK_MAX_CK,Math.max(nCk, w.nCk??3)), budget };
  if(WK.fill.nSh+WK.fill.nCk===state.pick.length+nCk){
    if(WK.fill.nSh<Week.MAX_SHAKIES) WK.fill.nSh++; else if(WK.fill.nCk<WEEK_MAX_CK) WK.fill.nCk++; }
  openSheet(wkFillHTML(),{title:"Compléter au hasard", cls:"wk-sheet"});
};
ACTIONS.wkFillStep = el => { const [k,d]=el.dataset.id.split(":"); WK.fill[k]+=+d; wkSheetRefresh(wkFillHTML()); };
ACTIONS.wkFillBudget = el => { WK.fill.budget = el.dataset.id==="null" ? null : +el.dataset.id; wkSheetRefresh(wkFillHTML()); };
// le calcul (jusqu'à ~1 s) rend la main au navigateur toutes les ~12 ms : l'écran reste réactif pendant la recherche
ACTIONS.wkFillGo = async el => {
  if(WK.busy) return;
  WK.busy=true; el.disabled=true; el.setAttribute("aria-busy","true");
  const sp=el.querySelector("span"); if(sp) sp.textContent="Je cherche…";
  const f={...WK.fill}, w=weekState(), snap=wkSnap(), before=JSON.stringify([state.pick,state.ckPick]);
  let res;
  try{ res=await weekFillAsync(f.nSh,f.nCk,f.budget); }
  finally{ WK.busy=false; }
  // le menu a changé pendant la recherche (autre onglet, fiche…) : on ne l'écrase pas
  if(JSON.stringify([state.pick,state.ckPick])!==before){ if(el.isConnected){ el.disabled=false; if(sp) sp.textContent="Réessayer"; } return toast("Le menu a changé pendant la recherche : réessaie."); }
  w.nSh=f.nSh; w.nCk=f.nCk; w.budget=f.budget; state.ckN=f.nCk; store.set("ckN",f.nCk);
  state.pick=res.pick; state.ckPick=res.ckPick; Week.save(); saveWeek();
  if(el.isConnected) closeSheet();
  WK.seg="menu"; store.set("wkSeg","menu");
  if(state.view==="week") keepY(render); else renderTabs();
  const added=res.addedSh+res.addedCk;
  if(!added) toast(`Le budget de ${budgetLabel(f.budget)} est déjà atteint : rien n'a été ajouté.`);
  else toast(`${plural(added,"recette ajoutée","recettes ajoutées")}${res.short?", le budget ne permettait pas plus":""}`,{action:"Annuler", onAction:()=>wkRestore(snap)});
};

// Nouvelle semaine : vide le menu et décoche les courses. Gardés : nombre de personnes, région, prix, budget,
// et les articles ajoutés à la main (souvent des achats récurrents ; on les supprime un par un si besoin). Annuler via le toast.
ACTIONS.wkNewWeek = () => {
  const w=weekState();
  const snap={pick:state.pick.slice(), ckPick:state.ckPick.slice(), ckx:{...w.ckx}, ppl:{...(w.ppl||{})},
    have:w.have.slice(), cart:w.cart.slice(), need:w.need.slice(), store:!!w.store};
  state.pick=[]; state.ckPick=[]; w.ckx={}; w.ppl={}; w.have=[]; w.cart=[]; w.need=[]; w.store=false;
  Week.save(); saveWeek(); WK.seg="menu"; store.set("wkSeg","menu"); render(); window.scrollTo({top:0});
  toast("Nouvelle semaine : menu vidé, courses décochées", {action:"Annuler", ms:7000, onAction:()=>{
    const w2=weekState(); state.pick=snap.pick; state.ckPick=snap.ckPick;
    Object.assign(w2,{ckx:snap.ckx, ppl:snap.ppl, have:snap.have, cart:snap.cart, need:snap.need, store:snap.store});
    Week.save(); saveWeek(); render(); }});
};

/* ---------- actions : courses ---------- */
// coche : on dessine la coche, puis l'article glisse hors de sa section (un seul re-rendu pour des coches rapides)
function wkSettle(el){
  clearTimeout(WK.timer);
  if(el && !wkReduced()){ el.style.height=el.offsetHeight+"px"; el.offsetHeight; requestAnimationFrame(()=>el.classList.add("wk-leave")); }
  WK.timer=setTimeout(()=>keepY(render), wkReduced()?0:420);
}
function wkToggle(el, field){
  const w=weekState(), k=el.dataset.id, other=field==="have"?"cart":"have";
  // placard « à racheter » coché « à la maison » : il retourne simplement au placard
  if(field==="have" && w.need.includes(k)){ w.need=w.need.filter(x=>x!==k); saveWeek(); return wkSettle(el); }
  const on=!w[field].includes(k);
  w[field] = on ? [...w[field],k] : w[field].filter(x=>x!==k);
  if(on) w[other]=w[other].filter(x=>x!==k);
  saveWeek();
  if(on && field==="cart" && navigator.userActivation?.isActive) navigator.vibrate?.(8);
  el.classList.toggle("is-"+field, on); el.setAttribute("aria-checked", on);
  if(el.dataset.lbl) el.setAttribute("aria-label", wkRowLabel(el.dataset.lbl, field==="have", on));
  const box=el.querySelector(".wk-box"); if(box) box.innerHTML=icon(field==="have"?"home":"check",{size:16,stroke:2.4});
  wkSettle(el);
}
ACTIONS.wkHave = el => wkToggle(el,"have");
ACTIONS.wkCart = el => wkToggle(el,"cart");
ACTIONS.wkNeed = el => { const w=weekState(), k=el.dataset.id; if(!w.need.includes(k)) w.need.push(k); saveWeek();
  toast("Ajouté à la liste"); wkSettle(el.closest("li")); };
ACTIONS.wkMode = el => { const w=weekState(); w.store = el.dataset.id==="store"; saveWeek(); clearTimeout(WK.timer); render(); window.scrollTo({top:0}); };
ACTIONS.wkReset = () => {
  const w=weekState(), snap={have:w.have, cart:w.cart, need:w.need};
  w.have=[]; w.cart=[]; w.need=[]; saveWeek(); keepY(render);
  toast("Cases décochées",{action:"Annuler", onAction:()=>{ Object.assign(weekState(),snap); saveWeek(); keepY(render); }});
};
function wkAddExtra(form){
  const inp=form.querySelector("input"), nom=inp.value.trim().replace(/\s+/g," ");
  if(!nom) return inp.focus();
  const w=weekState(), id=Date.now().toString(36);
  const ray=ckRayon(nom); w.extra.push({id, nom:nom[0].toUpperCase()+nom.slice(1), rayon:ray===CK_RAYONS[5]?CK_RAYONS[4]:ray});
  saveWeek(); keepY(render);
  const ni=app.querySelector("form[data-wkadd] input"); if(ni) ni.focus({preventScroll:true});
}
ACTIONS.wkExtraDel = el => {
  const w=weekState(), id=el.dataset.id.slice(2), i=w.extra.findIndex(x=>String(x.id??x.nom)===id); if(i<0) return;
  const it=w.extra[i]; w.extra.splice(i,1); saveWeek(); keepY(render);
  toast(`${it.nom} supprimé`,{action:"Annuler", onAction:()=>{ weekState().extra.splice(i,0,it); saveWeek(); keepY(render); }});
};

/* ---------- actions : réglages et export ---------- */
ACTIONS.wkSettings = () => openSheet(wkSettingsHTML(),{title:"Réglages des prix", cls:"wk-sheet"});
ACTIONS.wkRegion = el => { state.region=el.value; store.set("region",state.region); priceMemo={}; keepY(render); wkSheetRefresh(wkSettingsHTML()); };
ACTIONS.wkPmode = el => { state.priceMode=el.dataset.id; store.set("priceMode",state.priceMode); priceMemo={}; keepY(render); wkSheetRefresh(wkSettingsHTML()); };
ACTIONS.wkExport = () => openSheet(wkExportHTML(),{title:"Partager la liste", cls:"wk-sheet"});
ACTIONS.wkExFmt = el => { state.exFmt=el.dataset.id; store.set("exFmt",state.exFmt); wkSheetRefresh(wkExportHTML()); };
ACTIONS.wkExLeft = el => { state.exLeft=el.checked; wkSheetRefresh(wkExportHTML()); };
ACTIONS.wkEx = el => doExport(el.dataset.id);
