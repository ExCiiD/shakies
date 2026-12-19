/* ============================================================
   Vues Recettes (liste + filtres), Fiche (detail), Carnet (favoris + mes recettes),
   mode cuisine plein écran et minuteurs.
   Styles : css/recipes.css.
   Tout ce qui est propre à ce fichier vit dans l'objet RV (pas de nouveau nom global à part
   card(), ckCard() et RV). Les actions nouvelles commencent par « rc ».
   ============================================================ */
const RV = {
  CHUNK: 60,           // cartes affichées d'un coup (puis « voir plus » automatique)
  checks: {},          // cases cochées par recette : {id: Set("i:0","s:2")} (partagées fiche ↔ mode cuisine)
  hay: new WeakMap(),  // texte de recherche (sans accents) par recette
};
RV.norm = s => String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
RV.isChef = () => state.univers==="chef";
RV.cap = s => s ? s[0].toUpperCase()+s.slice(1) : s;
RV.ckName = r => r.n.replace(/\s*\(.*\)/,"");
// photo « plat proche » (g:1) : on préfère l'assiette illustrée, comme à l'accueil
RV.near = r => !r.photo && !r.nophoto && (window.CKP||{})[r.id]?.g===1;

/* ---------- cartes ---------- */
RV.favBtn = id => {
  const on=favs.has(id);
  return `<button class="rc-fav${on?" on":""}" data-act="rcFav" data-id="${id}" aria-pressed="${on}" aria-label="${on?"Retirer du carnet":"Ajouter au carnet"}">${icon("heart",{size:18,fill:on})}</button>`;
};
RV.card = r => {
  const ck = !!r.n, name = ck ? RV.ckName(r) : r.nom;
  const meta = ck
    ? `${esc(r.cu)} · ${ckTime(r.t)}`
    : `${r.custom?"Ma recette · ":""}${TX[r.t]?.label||""} · ${BASE_SHORT[baseOf(r)]||""}`;
  return `<div class="rc-card">
    <button class="rc-card-hit" data-act="open" data-id="${r.id}">
      <span class="rc-thumb" style="background:${ck?ckGrad(r):grad(r)}"><span class="rc-emo" aria-hidden="true">${esc(r.emoji)}</span>${ck&&!RV.near(r)?ckImg(r,330):""}</span>
      <span class="rc-name">${esc(name)}</span>
      <span class="rc-meta">${ck&&r.custom?"Ma recette · ":""}${meta}</span>
    </button>${RV.favBtn(r.id)}</div>`;
};
// noms gardés pour les autres vues
const card = r => RV.card(r), ckCard = r => RV.card(r);

/* ---------- filtres ----------
   Shakies : state.base, state.texture, state.filter (goût ou « perso »), state.fete (occasion).
   Plats : state.ckf = {grp, sub, fe, reg, cu, di, m}.
   Fêtes (les deux univers) : « tous » = sans filtre, « fetes » = toutes les occasions, sinon une clé de FETES. */
RV.feteOpts = () => [["tous","Tous"],["fetes","Toutes les fêtes"],...Object.entries(FETES).map(([k,f])=>[k,f.label])];
RV.feteNote = v => FETES[v]?.hint ? RV.cap(FETES[v].hint) : "";
// tags de goût dont le libellé se confond avec une consistance (TX.leger « Léger ») : libellé distinct, données inchangées
RV.TAG_LABEL = {"léger":"Light"};
RV.filterDefs = () => {
  if(!RV.isChef()){
    if(TX[state.filter]){ state.texture=state.filter; state.filter="tous"; }
    state.texture = state.texture || "tous"; state.base = state.base || "toutes"; state.filter = state.filter || "tous"; state.fete = state.fete || "tous";
    const bases = Object.keys(BASES).filter(b=>R.some(r=>baseOf(r)===b));
    const tags = [...new Set(R.flatMap(r=>r.tags))].filter(t=>t!=="perso");
    return [
      {key:"base", label:"Base", def:"toutes", val:state.base, set:v=>state.base=v,
        opts:[["toutes","Tous"],...bases.map(b=>[b,BASE_SHORT[b]])],
        note: state.base==="vegetal" ? "N'importe quel lait végétal marche : amande, avoine, soja, riz, noisette…" : ""},
      {key:"texture", label:"Consistance", def:"tous", val:state.texture, set:v=>state.texture=v,
        opts:[["tous","Tous"],...Object.entries(TX).map(([k,t])=>[k,t.label])]},
      {key:"filter", label:"Goût", def:"tous", val:state.filter, set:v=>state.filter=v,
        opts:[["tous","Tous"],...(R.some(r=>r.custom)?[["perso","Mes recettes"]]:[]),...tags.map(t=>[t,RV.TAG_LABEL[t]||RV.cap(t)])]},
      {key:"fete", label:"Fêtes", def:"tous", val:state.fete, set:v=>state.fete=v, opts:RV.feteOpts(), note:RV.feteNote(state.fete)},
    ];
  }
  const D=ckData(), f=state.ckf||(state.ckf={});
  f.grp=f.grp||"tous"; f.sub=f.sub||"tous"; f.fe=f.fe||"tous"; f.reg=f.reg||"tous"; f.cu=f.cu||"toutes"; f.di=f.di||"toutes"; f.m=f.m||"toutes";
  const S=(k,v)=>{ f[k]=v; if(k==="grp") f.sub="tous"; };
  const defs=[{key:"grp", label:"Type", def:"tous", val:f.grp, set:v=>S("grp",v), opts:[["tous","Tous"],...Object.entries(CK_GROUPS).map(([k,g])=>[k,g[0]])]}];
  if(f.grp!=="tous") defs.push({key:"sub", label:CK_GROUPS[f.grp][0], def:"tous", val:f.sub, set:v=>S("sub",v),
    opts:[["tous","Tous"],...CK_GROUPS[f.grp][3].filter(s=>D.some(r=>r.grp===f.grp&&r.sub===s[0])).map(s=>[s[0],s[1]])]});
  defs.push(
    {key:"fe", label:"Fêtes", def:"tous", val:f.fe, set:v=>S("fe",v), opts:RV.feteOpts(), note:RV.feteNote(f.fe)},
    {key:"reg", label:"Régime", def:"tous", val:f.reg, set:v=>S("reg",v), opts:[["tous","Tous"],["veg","Végétarien"],["vegan","Vegan"]]},
    {key:"cu", label:"Cuisine", def:"toutes", val:f.cu, set:v=>S("cu",v), opts:[["toutes","Tous"],...Object.keys(CK_CUISINES).filter(c=>D.some(r=>r.cu===c)).map(c=>[c,c])]},
    {key:"di", label:"Difficulté", def:"toutes", val:f.di, set:v=>S("di",v), opts:[["toutes","Tous"],...Object.entries(CK_DIFF).map(([k,v])=>[k,v.label])]},
    {key:"m", label:"Cuisson", def:"toutes", val:f.m, set:v=>S("m",v), opts:[["toutes","Tous"],["onepot","Un seul récipient"],...Object.keys(CK_COOK).filter(k=>D.some(r=>r.m===k)).map(k=>[k,k])]},
  );
  return defs;
};
RV.activeDefs = () => RV.filterDefs().filter(d=>d.val!==d.def);
RV.haystack = r => {
  let h=RV.hay.get(r);
  if(!h){ h=RV.norm(r.n ? `${r.n} ${r.cu} ${r.ingTxt}` : `${r.nom} ${r.desc} ${r.tags.join(" ")} ${r.ing.map(i=>i[2]).join(" ")}`); RV.hay.set(r,h); }
  return h;
};
RV.results = () => {
  RV.filterDefs(); // normalise l'état
  let list;
  if(!RV.isChef()){
    list=R;
    if(state.texture!=="tous") list=list.filter(r=>r.t===state.texture);
    if(state.filter==="perso") list=list.filter(r=>r.custom);
    else if(state.filter!=="tous") list=list.filter(r=>r.tags.includes(state.filter));
    if(state.base!=="toutes") list=list.filter(r=>baseOf(r)===state.base);
    if(state.fete!=="tous") list=list.filter(r=>isFete(r,state.fete));
  } else {
    const f=state.ckf; list=ckData();
    if(f.grp!=="tous") list=list.filter(r=>r.grp===f.grp);
    if(f.grp!=="tous" && f.sub!=="tous") list=list.filter(r=>r.sub===f.sub);
    if(f.fe!=="tous") list=list.filter(r=>f.fe==="fetes" ? r.occ.length : r.occ.includes(f.fe));
    if(f.reg==="veg") list=list.filter(r=>r.veg); else if(f.reg==="vegan") list=list.filter(r=>r.vegan);
    if(f.cu!=="toutes") list=list.filter(r=>r.cu===f.cu);
    if(f.di!=="toutes") list=list.filter(r=>r.di===f.di);
    if(f.m==="onepot") list=list.filter(r=>r.op); else if(f.m!=="toutes") list=list.filter(r=>r.m===f.m);
  }
  const words=RV.norm(state.q).trim().split(/\s+/).filter(Boolean);
  if(words.length) list=list.filter(r=>{ const h=RV.haystack(r); return words.every(w=>h.includes(w)); });
  return list;
};
// nombre de cartes affichées : retenu tant que la recherche et les filtres ne changent pas (retour à la position)
RV.sig = () => JSON.stringify([state.univers, state.q.trim(), state.base, state.texture, state.filter, state.fete, state.ckf]);
RV.limit = () => state.rcLim && state.rcLim.sig===RV.sig() ? state.rcLim.n : RV.CHUNK;
RV.setLimit = n => { state.rcLim={sig:RV.sig(), n}; };

/* ---------- Recettes : liste ---------- */
RV.noun = n => RV.isChef() ? plural(n,"recette") : plural(n,"shakie");
RV.filterBar = () => {
  const act=RV.activeDefs();
  const chips=act.map(d=>{ const o=d.opts.find(o=>o[0]===d.val); return `<button class="rc-active" data-act="rcClear" data-id="${d.key}" aria-label="Retirer le filtre ${esc(o?o[1]:d.val)}"><span>${esc(o?o[1]:d.val)}</span>${icon("close",{size:14,stroke:2.2})}</button>`; }).join("");
  return `<button class="rc-fbtn${act.length?" on":""}" data-act="rcFilters" aria-haspopup="dialog">${icon("sliders",{size:18})}<span>Filtres</span>${act.length?`<i class="rc-fcount">${act.length}</i>`:""}</button>${chips}`;
};
RV.resultsHTML = list => {
  RV._list=list;
  if(!list.length){
    const hasF=RV.activeDefs().length;
    return UI.empty({icon:"search", title:RV.isChef()?"Aucune recette ne correspond":"Aucun shakie ne correspond",
      text: state.q.trim() ? `Rien pour « ${esc(state.q.trim())} »${hasF?" avec ces filtres":""}. Essaie un autre mot.` : "Retire un filtre pour voir plus de recettes.",
      action: hasF ? UI.button("Retirer les filtres",{act:"rcClearAll",variant:"secondary"}) : ""});
  }
  const n=RV.limit();
  return `<div class="rc-grid" id="rcGrid">${list.slice(0,n).map(RV.card).join("")}</div>`
    + (list.length>n ? `<div class="rc-more" id="rcMore">${UI.button(`Voir plus (${list.length-n})`,{act:"rcMore",variant:"secondary"})}</div>` : "");
};
RV.viewList = () => {
  const list=RV.results(), chef=RV.isChef();
  return `${UI.largeTitle("Recettes",{sub:`<span id="rcCount">${RV.noun(list.length)}</span>`})}
  <div class="rc-tools">
    <label class="search rc-search">${icon("search",{size:18})}<input type="search" data-input="rcSearch" enterkeyhint="search" autocomplete="off"
      placeholder="${chef?"Un plat, un ingrédient…":"Un fruit, un nom…"}" value="${esc(state.q)}" aria-label="Rechercher une recette">
      <button class="rc-search-x" data-act="rcSearchClear" aria-label="Effacer la recherche" tabindex="-1">${icon("close",{size:16,stroke:2.2})}</button></label>
    <div class="rc-frow" id="rcFilterBar">${RV.filterBar()}</div>
  </div>
  <div id="rcResults">${RV.resultsHTML(list)}</div>`;
};
// à la frappe ou au changement de filtre : on ne redessine que la grille (pas toute l'app)
RV.refreshResults = () => {
  const box=$("#rcResults"); if(!box) return;
  const list=RV.results();
  box.innerHTML=RV.resultsHTML(list);
  const c=$("#rcCount"); if(c) c.textContent=RV.noun(list.length);
  const fb=$("#rcFilterBar"); if(fb) fb.innerHTML=RV.filterBar();
  RV.watchMore();
};
RV.loadMore = () => {
  const grid=$("#rcGrid"), more=$("#rcMore"), list=RV._list||[]; if(!grid) return;
  const n=RV.limit(), next=Math.min(list.length, n+RV.CHUNK);
  grid.insertAdjacentHTML("beforeend", list.slice(n,next).map(RV.card).join(""));
  RV.setLimit(next);
  if(next>=list.length) more?.remove();
  else more.querySelector("span").textContent=`Voir plus (${list.length-next})`;
};
// « voir plus » automatique quand on approche du bas
RV.watchMore = () => {
  RV._io && RV._io.disconnect();
  const m=$("#rcMore"); if(!m || !("IntersectionObserver" in window)) return;
  RV._io=new IntersectionObserver(es=>{ if(es.some(e=>e.isIntersecting)) RV.loadMore(); }, {rootMargin:"0px 0px 600px 0px"});
  RV._io.observe(m);
};

defineView("recipes", {
  tab:"recipes", univ:true, title:"Recettes", largeTitle:true, version:true,
  top: () => UI.iconButton("plus","Ajouter une recette",{act:"addMenu"}),
  render: () => RV.viewList(),
  mount: () => RV.watchMore(),
});

/* ---------- feuille des filtres ---------- */
RV.sheetHTML = () => {
  const defs=RV.filterDefs(), n=RV.results().length, act=defs.filter(d=>d.val!==d.def).length;
  return defs.map(d=>`<section class="rc-fgroup"><h3>${d.label}</h3><div class="chips wrap">${
      d.opts.map(([v,l])=>UI.chip(esc(l),{on:d.val===v,act:"rcSet",id:d.key+":"+v})).join("")}</div>${d.note?`<p class="rc-fnote">${d.note}</p>`:""}</section>`).join("")
    + `<div class="rc-fsheet-bar">${UI.button("Retirer les filtres",{act:"rcClearAll",variant:"ghost",attrs:act?"":"disabled"})}${UI.button(n?`Voir ${RV.noun(n)}`:"Aucun résultat",{act:"sheetClose",variant:"primary"})}</div>`;
};
RV.refreshSheet = () => {
  const body=document.querySelector(".rc-fsheet .sheet-body"); if(!body) return;
  const sh=body.closest(".sheet"), y=sh.scrollTop; body.innerHTML=RV.sheetHTML(); sh.scrollTop=y;
};
RV.applyFilters = () => { RV.refreshResults(); RV.refreshSheet(); };

/* ---------- Fiche recette ---------- */
RV.checked = (id, k) => !!RV.checks[id]?.has(k);
RV.toggleCheck = (id, k) => { const s=RV.checks[id]||(RV.checks[id]=new Set()); s.has(k)?s.delete(k):s.add(k); return s.has(k); };
// étape (k = "s:n") : la case est le numéro ; le texte (qui contient les boutons de durée) ne coche pas
RV.ckRow = (id, k, title, o={}) => {
  const step=/^s:/.test(k);
  return UI.checkRow({title, act:"rcCheck", id:id+"|"+k, checked:RV.checked(id,k),
    ...(step?{label:`Étape ${+k.slice(2)+1} faite`, rowTap:false}:{}), ...o});
};

// durées dans un texte (« 10 min », « 20 à 25 min », « 1 h 30 », « 45 s ») → minuteurs
RV.DUR_RE = /(\d+(?:[.,]\d+)?)(?:\s*(?:à|-|–)\s*(\d+(?:[.,]\d+)?))?\s*(minutes?|mins?|heures?|h(?:\s*(\d{2}))?|secondes?|sec|s)(?![a-zà-ÿ])/gi;
RV.durations = text => {
  const out=[]; let m; RV.DUR_RE.lastIndex=0;
  while((m=RV.DUR_RE.exec(text))){
    const u=m[3].toLowerCase(), a=parseFloat(m[1].replace(",",".")), b=m[2]?parseFloat(m[2].replace(",",".")):a;
    const k = /^h/.test(u) ? 3600 : /^s/.test(u) ? 1 : 60;
    let sec=Math.round(Math.max(a,b)*k) + (m[4]?+m[4]*60:0);
    if(u==="s" && a>300) continue;               // « 600 s » improbable : ce n'est pas une durée
    if(sec<5 || sec>4*3600) continue;            // marinades d'une nuit, etc. : pas de minuteur
    out.push({i:m.index, end:m.index+m[0].length, txt:m[0], sec, label:RV.durLabel(m,u,a,b)});
  }
  return out;
};
// libellé normalisé à la façon de l'app : « 1 h », « 1 h 30 », « 20 min », « 20 à 25 min », « 45 s »
RV.durLabel = (m, u, a, b) => {
  const n=x=>String(x).replace(".",",");
  if(/^h/.test(u)){
    if(m[2]) return `${n(a)} à ${n(b)} h`;
    const t=Math.round(a*60)+(m[4]?+m[4]:0), h=Math.floor(t/60), mn=t%60;
    return h ? h+" h"+(mn?" "+String(mn).padStart(2,"0"):"") : mn+" min";
  }
  const unit=/^s/.test(u)?"s":"min";
  return (m[2]?`${n(a)} à ${n(b)}`:n(a))+" "+unit;
};
// texte d'étape avec durées touchables ; la ponctuation qui suit reste collée à la pastille
RV.stepHTML = (text, label) => {
  const ds=RV.durations(text); let h="", p=0;
  for(const d of ds){
    const tail=(text.slice(d.end).match(/^[.,;:!?)»…]+/)||[""])[0];
    h+=esc(text.slice(p,d.i))+`<span class="rc-dur-w"><button class="rc-dur" data-act="rcTimer" data-id="${d.sec}" data-label="${esc(label)}" aria-label="Lancer un minuteur de ${esc(d.label)}">${icon("timer",{size:15})}${esc(d.label)}</button>${esc(tail)}</span>`;
    p=d.end+tail.length; }
  return h+esc(text.slice(p));
};

RV.facts = items => `<div class="rc-facts">${items.map(([l,v])=>`<div><span>${l}</span><b>${v}</b></div>`).join("")}</div>`;

/* Shakie */
// Tout se mixe dans le pichet 9 cups : liquides d'abord, puis frais, feuilles, extras, glacé en dernier
RV.shOrder = r => r.ing.map((x,k)=>({x,k})).sort((a,b)=>a.x[3]-b.x[3]).sort((a,b)=>(a.x[3]===3?0:1)-(b.x[3]===3?0:1));
RV.shProg = r => TX[r.t].prog;
RV.shSize = () => SH_SIZES[state.size] ? state.size : 3;
RV.shBody = r => {
  const size=RV.shSize(), mult=shMult(r,size), prog=RV.shProg(r), T=TX[r.t];
  const ings=RV.shOrder(r);
  return `${RV.facts([["Texture",T.label],["Base",esc(BASE_SHORT[baseOf(r)]||"")],["Blender",prog],["Durée",`≈ ${prog==="MAX BLEND"?60:45} s`]])}
  <div class="rc-cols">
  <section class="rc-sec" aria-labelledby="rcIngH">
    <div class="rc-sec-head"><h2 class="rc-h" id="rcIngH">Ingrédients</h2><span class="rc-h-note">${r.ing.length}</span></div>
    ${UI.segmented([["3","3 personnes"],["9","6 à 9 personnes"]], String(size), "rcSize", {cls:"rc-size", label:"Pour combien"})}
    <p class="rc-hint">${size===3?"≈ 0,9 L dans le pichet 9 cups. Dans l'ordre où les mettre.":"≈ 1,9 L : le pichet 9 cups rempli jusqu'à la ligne MAX. Dans l'ordre où les mettre."}</p>
    <ul class="ing rc-list">${ings.map(({x,k})=>RV.ckRow(r.id,"i:"+k,`<span class="q">${qty(x[0],x[1],mult)}</span> ${esc(ingName(x[2],qty(x[0],x[1],mult),x[1]))}`,{trail:`<span class="rc-layer">${L[x[3]]}</span>`})).join("")}</ul>
  </section>
  <section class="rc-sec" aria-labelledby="rcStepH">
    <div class="rc-sec-head"><h2 class="rc-h" id="rcStepH">Préparation</h2></div>
    <ol class="rc-steps">${RV.shSteps(r).map(s=>`<li>${s}</li>`).join("")}</ol>
    <div class="tip">${icon("sparkles",{size:18})}<span>${esc(r.tip)}</span></div>
  </section>
  </div>`;
};
RV.shSteps = r => {
  const prog=RV.shProg(r);
  const fix = r.t==="epais"?"Trop épais ? Ajoute 2 ou 3 c. à s. de liquide et relance quelques <b>PULSE</b>."
    : r.t==="slushy"?"Pour plus de cristaux, arrête plus tôt et termine en <b>PULSE</b>."
    : "Trop épais ? Un trait de liquide et quelques <b>PULSE</b>.";
  return [
    "Remplis le pichet <b>dans l'ordre de la liste</b> : les liquides d'abord, puis le frais, les feuilles, les extras, et la glace ou les surgelés en dernier.",
    "Ne dépasse pas la ligne <b>MAX</b> du pichet.",
    "Installe la lame, ferme et verrouille le couvercle.",
    `Lance <b>${prog}</b> : le programme Auto-iQ s'arrête tout seul.`, fix,
    "Sers tout de suite, bien frais.",
  ];
};
RV.viewShakie = r => `
  <article class="rc-detail">
    <div class="rc-top">
      <figure class="rc-scene" style="--halo:${halo(r)}"><div class="cupwrap">${cupSVG(r)}</div></figure>
      <header class="rc-title">
        <h1 class="recipe-title">${esc(r.nom)}</h1>
        <p class="rc-sub">${esc(r.desc)}</p>${RV.occLine(occOf(r))}
      </header>
      ${RV.videoBlock(r)}
    </div>
    <div id="rcBody">${RV.shBody(r)}</div>
  </article>
  ${RV.bar(r.id)}`;

/* Plat : quantités pour N personnes (js/qty-engine.js) */
RV.PPL_KEY = "ckPeople"; // dernier nombre de personnes choisi sur une fiche Foodies
RV.people = () => { const n=+store.get(RV.PPL_KEY, 0); return QTY.SIZES.includes(n) ? n : 4; };
// lignes mises à l'échelle : [[nom, quantité, note], …]
RV.ckLines = (r, N=RV.people()) => { const A=QTY.analyze(r); return r.i.map((_,k)=>{ const x=QTY.scaleLine(r,k,N,A); return [x.name, x.q, x.note||""]; }); };
RV.pplStepper = N => {
  const S=QTY.SIZES, i=S.indexOf(N);
  return `<div class="rc-ppl" role="group" aria-label="Nombre de personnes">
    ${UI.iconButton("minus","Une personne de moins",{act:"rcPpl",id:"-1",attrs:i<=0?"disabled":""})}
    <span class="rc-ppl-n" aria-live="polite"><b>${N}</b> ${N>1?"personnes":"personne"}</span>
    ${UI.iconButton("plus","Une personne de plus",{act:"rcPpl",id:"1",attrs:i>=S.length-1?"disabled":""})}
  </div>`;
};
RV.ckIngs = r => {
  const N=RV.people(), A=QTY.analyze(r), L=RV.ckLines(r,N), mould=QTY.mouldNote(r,N);
  return `${RV.pplStepper(N)}
    <p class="rc-hint rc-base">Recette de base : ${plural(A.base,"personne")} (estimé). <button class="rc-link" data-act="rcPplWhy">Comment ?</button></p>
    ${mould?`<p class="rc-note">${icon("info",{size:16})}<span>${esc(mould)}</span></p>`:""}
    <ul class="ing rc-list">${L.map(([item,q,note],k)=>RV.ckRow(r.id,"i:"+k,`<span class="q">${esc(q||"—")}</span> ${esc(item)}${note?`<small class="rc-qnote">${esc(note)}</small>`:""}`)).join("")}</ul>`;
};
// la ligne « mode de cuisson » n'apparaît que si elle précise autre chose que le mode déjà affiché dans les faits
// (« Vapeur » / « Vapeur », « Poêle » / « Poêle & gril » : masquée ; « Four (Bain-Marie) » / « Four » : affichée)
RV.mrUseful = r => { const k=s=>RV.norm(s).replace(/[^a-z0-9]+/g," ").trim(); return !!r.mr && !(" "+k(r.m)+" ").includes(" "+k(r.mr)+" "); };
RV.ckBody = r => {
  const d=CK_DIFF[r.di]?.label||r.di, label=ckShort(r.n);
  return `${RV.facts([["Prépa",ckTime(r.p)],["Cuisson",r.cook?ckTime(r.cook):"—"],["Niveau",esc(d)],["Mode",esc(r.m)]])}
  ${r.op||RV.mrUseful(r)?`<p class="rc-hint rc-mr">${icon("flame",{size:16})}<span>${r.op?"Tout cuit dans un seul récipient":esc(r.mr)}</span></p>`:""}
  <div class="rc-cols">
  <section class="rc-sec" aria-labelledby="rcIngH">
    <div class="rc-sec-head"><h2 class="rc-h" id="rcIngH">Ingrédients</h2><span class="rc-h-note">${r.i.length}</span></div>
    <div id="rcIngs">${RV.ckIngs(r)}</div>
  </section>
  <section class="rc-sec" aria-labelledby="rcStepH">
    <div class="rc-sec-head"><h2 class="rc-h" id="rcStepH">Préparation</h2><span class="rc-h-note">${plural(r.s.length,"étape")}</span></div>
    <ol class="ing rc-list rc-stepsck">${r.s.map((s,k)=>RV.ckRow(r.id,"s:"+k,RV.stepHTML(s,`Étape ${k+1} · ${label}`),{lead:`<span class="num">${k+1}</span>`})).join("")}</ol>
  </section>
  </div>`;
};
// occasions de fête d'une recette (fiche)
RV.occLine = occ => occ&&occ.length ? `<p class="rc-occ">${icon("sparkles",{size:15})}<span>${occ.map(k=>esc(FETES[k]?.label||k)).join(" · ")}</span></p>` : "";
RV.credit = r => {
  const c=ckCredit(r).replace(/^📷\s*/,""); if(!c) return "";
  return `<figcaption class="rc-credit">${icon("camera",{size:14})}<span>${c}</span></figcaption>`;
};
RV.viewDish = r => {
  const photo=RV.near(r)?null:ckPhoto(r,960), si=ckSubInfo(r);
  const sub=[CK_GROUPS[r.grp]?.[2], si?.[1], r.cu, r.vegan?"Vegan":r.veg?"Végétarien":""].filter(Boolean).map(esc).join(" · ");
  return `
  <article class="rc-detail">
    <div class="rc-top">
      ${photo ? `<figure class="rc-photo"><div class="rc-photo-img"><img src="${esc(photo)}" alt="${esc(ckShort(r.n))}" data-fallback="figure"></div>${RV.credit(r)}</figure>`
              : `<figure class="rc-scene" style="--halo:${halo(r)}"><div class="cupwrap platewrap">${plateSVG(r)}</div></figure>`}
      <header class="rc-title">
        <h1 class="recipe-title">${esc(r.n)}</h1>
        <p class="rc-sub">${sub}</p>${RV.occLine(r.occ)}
      </header>
      ${RV.videoBlock(r)}
    </div>
    <div id="rcBody">${RV.ckBody(r)}</div>
  </article>
  ${RV.bar(r.id)}`;
};

// barre fixe : Ajouter à ma semaine (shakie : plusieurs fois ; plat : une fois) + Préparer (shakie) / Cuisiner (plat)
RV.bar = id => {
  const n=Week.count(id), sh=Week.isShakie(id);
  let wk;
  if(!n) wk=UI.button("Ajouter à ma semaine",{act:"weekAdd",id,variant:"primary",cls:"rc-wk"});
  else if(sh) wk=`<div class="stepper rc-wk" role="group" aria-label="Dans ma semaine">
      ${UI.iconButton("minus","Retirer une fois",{act:"weekRemove",id})}
      <span class="stepper-val">Semaine <b>× ${n}</b></span>
      ${UI.iconButton("plus","Ajouter encore",{act:"weekAdd",id})}</div>`;
  else wk=UI.button("Dans ma semaine",{act:"weekRemove",id,icon:"check",variant:"secondary",cls:"rc-wk"});
  return UI.actionBar(`${wk}${UI.button(sh?"Préparer":"Cuisiner",{act:"rcCook",id,icon:"play",variant:"secondary",cls:"rc-cookbtn"})}`);
};
RV.refreshBar = () => {
  const b=app.querySelector(".actionbar"); if(!b || state.view!=="detail") return;
  b.outerHTML=RV.bar(state.id);
};
RV.recipe = id => isCK(id) ? ckGet(id) : R.find(x=>x.id===id);

defineView("detail", {
  sub:true,
  title: () => isCK(state.id) ? ckShort(ckGet(state.id)?.n||"") : (R.find(x=>x.id===state.id)?.nom||""),
  top: () => {
    const on=favs.has(state.id);
    return UI.iconButton("heart", on?"Retirer du carnet":"Ajouter au carnet",{act:"fav",fill:on,cls:on?"is-on":""})
      + UI.iconButton("share","Partager la recette",{act:"rcShare"})
      + UI.iconButton("more","Plus d'actions",{act:"rcMenu"});
  },
  render: () => {
    const r=RV.recipe(state.id);
    if(!r) return UI.empty({icon:"info",title:"Recette introuvable",text:"Elle a peut-être été supprimée.",action:UI.button("Retour",{act:"back",variant:"secondary"})});
    return r.n ? RV.viewDish(r) : RV.viewShakie(r);
  },
});

/* ---------- partager ---------- */
RV.shareText = r => {
  if(r.n){ const N=RV.people(); return `${r.n}\n\nIngrédients pour ${plural(N,"personne")}\n${RV.ckLines(r,N).map(([it,q])=>`• ${q?q+" ":""}${it}`).join("\n")}\n\nPréparation\n${r.s.map((s,k)=>`${k+1}. ${s}`).join("\n")}\n\nShakies & Foodies`; }
  const size=RV.shSize(), mult=shMult(r,size);
  return `${r.emoji} ${r.nom}\n${r.desc}\n\nPour ${SH_SIZES[size].label} (pichet 9 cups)\n${RV.shOrder(r).map(({x})=>`• ${qty(x[0],x[1],mult)} ${ingName(x[2],qty(x[0],x[1],mult),x[1])}`).join("\n")}\n\nProgramme ${RV.shProg(r)}. ${r.tip}\n\nShakies & Foodies`;
};
RV.share = async r => {
  const text=RV.shareText(r), title=r.n||r.nom;
  if(navigator.share){ try{ await navigator.share({title, text}); }catch(e){ if(e.name!=="AbortError") RV.copy(text); } return; }
  if(window.Android?.share){ window.Android.share(text); return; }
  RV.copy(text);
};
RV.copy = async text => {
  try{ if(window.Android?.copy) window.Android.copy(text); else await navigator.clipboard.writeText(text); toast("Recette copiée"); }
  catch(e){ toast("Impossible de copier ici"); }
};
/* ---------- vidéo source intégrée (chargée seulement au toucher) ----------
   YouTube (Shorts compris), TikTok, Instagram : lecteur officiel ; Facebook ou lien non reconnu : lien externe seul. */
RV.video = src => {
  let u; try{ u=new URL(src); }catch(e){ return null; }
  const host=u.hostname.replace(/^(www|m|vm|vt)\./,""), path=u.pathname;
  let m;
  if(/(^|\.)youtube\.com$|^youtube-nocookie\.com$/.test(host)){
    if((m=path.match(/^\/shorts\/([\w-]{6,})/))) return {kind:"YouTube", url:`https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&playsinline=1&rel=0`, vertical:true};
    const id=u.searchParams.get("v") || (path.match(/^\/(?:embed|live|v)\/([\w-]{6,})/)||[])[1];
    return id && /^[\w-]{6,}$/.test(id) ? {kind:"YouTube", url:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`} : {kind:"YouTube"};
  }
  if(host==="youtu.be"){ const id=(path.match(/^\/([\w-]{6,})/)||[])[1]; return id ? {kind:"YouTube", url:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`} : {kind:"YouTube"}; }
  if(/(^|\.)tiktok\.com$/.test(host)){
    m=path.match(/\/(?:video|v|embed(?:\/v2)?|player\/v1)\/(\d{8,})/);
    return m ? {kind:"TikTok", url:`https://www.tiktok.com/player/v1/${m[1]}?autoplay=1&rel=0`, vertical:true} : {kind:"TikTok"};
  }
  if(/(^|\.)instagram\.com$/.test(host)){
    m=path.match(/^\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]{5,})/);
    return m ? {kind:"Instagram", url:`https://www.instagram.com/${m[1]==="p"?"p":"reel"}/${m[2]}/embed`, vertical:true, ig:true} : {kind:"Instagram"};
  }
  if(/(^|\.)(facebook\.com|fb\.watch|fb\.com)$/.test(host)) return {kind:"Facebook"};
  return {kind:host};
};
RV.videoBlock = r => {
  if(!r.src) return "";
  const v=RV.video(r.src); if(!v) return "";
  const link=`<button class="rc-video-link" data-act="rcOpenSrc">${icon("external",{size:16})}<span>Ouvrir sur ${esc(v.kind)}</span></button>`;
  if(!v.url) return `<section class="rc-video is-link" aria-label="Vidéo source">${link}</section>`;
  return `<section class="rc-video${v.vertical?" is-vertical":""}${v.ig?" is-ig":""}" aria-label="Vidéo source">
    <div class="rc-video-frame idle"><button class="rc-video-poster" data-act="rcVideo" style="background:${r.n?ckGrad(r):grad(r)}">
      <span class="rc-video-play">${icon("play",{size:22,fill:true})}</span><span class="rc-video-tx"><span class="rc-video-t">Voir la vidéo</span><span class="rc-video-k">${esc(v.kind)} · se charge au toucher</span></span></button></div>
    ${link}</section>`;
};
RV.openUrl = url => {
  // seuls les liens web s'ouvrent (pas de javascript:, data:, intent:…)
  let u; try{ u=new URL(String(url||"")); }catch(e){ return; }
  if(u.protocol!=="https:" && u.protocol!=="http:") return;
  url=u.href;
  if(window.Android?.openUrl) window.Android.openUrl(url); else window.open(url,"_blank","noopener"); };

/* ============================================================
   Mode cuisine plein écran : une étape à la fois, écran allumé, minuteurs.
   ============================================================ */
RV.cook = {el:null, i:0, steps:[], id:null, lock:null};
// étapes d'un plat : mise en place, puis les étapes de la recette ; ingrédients cités dans chaque étape
RV.ingKeys = name => RV.norm(name).replace(/\(.*?\)/g," ").split(/[^a-z0-9œæ]+/).filter(w=>w.length>=4 && !/^(avec|pour|sans|dans|bien|frais|fraiche|fraiches|coupe|coupee|coupes|hache|hachee|emince|emincee|emincees|cuit|cuite|cuits|piece|pieces|gros|grosse|petit|petite|morceaux|cubes|tranches|rondelles|moyen|moyenne|environ|quelques|facultatif|feuilles|branche|branches|botte|gousse|gousses|jaunes|rouge|rouges|vert|verte|verts|blanc|blanche)$/.test(w)).slice(0,2).map(w=>w.replace(/(s|x)$/,""));
RV.cookSteps = r => {
  if(r.n){
    const keys=r.i.map(([it])=>RV.ingKeys(it)), label=ckShort(r.n);
    return [{kind:"prep", title:"Avant de commencer", ings:r.i.map((_,k)=>k)}]
      .concat(r.s.map((s,k)=>{ const t=RV.norm(s); return {title:`Étape ${k+1}`, html:RV.stepHTML(s,`Étape ${k+1} · ${label}`), ings:keys.map((ks,j)=>ks.some(w=>t.includes(w))?j:-1).filter(j=>j>=0), sk:"s:"+k}; }))
      .concat({kind:"done", title:"C'est prêt"});
  }
  // shakie : remplissage couche par couche, puis programme
  const prog=RV.shProg(r), order=RV.shOrder(r), sec=prog==="MAX BLEND"?60:45;
  const layers=[...new Set(order.map(o=>o.x[3]))];
  const verb={1:"les fruits et légumes frais",2:"les feuilles et herbes",3:"les liquides",4:"les extras (graines, poudres…)",5:"le glacé et les surgelés"};
  const cont="le pichet";
  return [{kind:"prep", title:"Avant de commencer", ings:order.map(o=>o.k), cup:true}]
    .concat(layers.map((l,n)=>({title:`Couche ${n+1}`, of:layers.length, html:`Mets ${verb[l]} dans ${cont}.`, ings:order.filter(o=>o.x[3]===l).map(o=>o.k)})))
    .concat({title:"Mixer", html:"Installe la lame, ferme et verrouille le couvercle. "
      +`Lance <b>${prog}</b>, il s'arrête tout seul. `+RV.stepHTML(`Mixage : environ ${sec} s`, `Mixage · ${r.nom}`)})
    .concat({kind:"done", title:"C'est prêt", tip:r.tip});
};
RV.cookIngRow = (r, k) => {
  if(r.n){ const [it,q]=RV.ckLines(r)[k]; return RV.ckRow(r.id,"i:"+k,`<span class="q">${esc(q||"")}</span> ${esc(it)}`); }
  const x=r.ing[k]; return RV.ckRow(r.id,"i:"+k,`<span class="q">${qty(x[0],x[1],shMult(r,RV.shSize()))}</span> ${esc(ingName(x[2],qty(x[0],x[1],shMult(r,RV.shSize())),x[1]))}`);
};
RV.cookStepHTML = () => {
  const C=RV.cook, r=RV.recipe(C.id), s=C.steps[C.i];
  let main;
  if(s.kind==="prep") main=`<p class="rc-cook-lead">Sors tout ce qu'il faut et coche au fur et à mesure.${r.n?` Pour <b>${plural(RV.people(),"personne")}</b>.`:""}${r.n?"":` Pour <b>${SH_SIZES[RV.shSize()].label}</b>, dans le pichet 9 cups.`}</p>`;
  else if(s.kind==="done") main=`<div class="rc-cook-done">${icon("check",{size:40,stroke:2.4})}</div><p class="rc-cook-text">${r.n?"Bon appétit.":"Sers tout de suite, bien frais."}</p>${s.tip?`<div class="tip">${icon("sparkles",{size:18})}<span>${esc(s.tip)}</span></div>`:""}`;
  else main=`<p class="rc-cook-text">${s.html}</p>`;
  const ings=s.ings&&s.ings.length ? `<div class="rc-cook-ings"><h3>${s.kind==="prep"?"Ingrédients":"Dans cette étape"}</h3><ul class="ing rc-list">${s.ings.map(k=>RV.cookIngRow(r,k)).join("")}</ul></div>` : "";
  return `<div class="rc-cook-step${s.kind==="prep"?" is-prep":""}">
      <p class="rc-cook-kicker">${esc(s.title)}${s.of?` <span>sur ${s.of}</span>`:r.n&&s.sk?` <span>sur ${r.s.length}</span>`:""}</p>
      ${main}</div>${ings}`;
};
RV.cookNav = () => {
  const C=RV.cook, last=C.i===C.steps.length-1;
  return `${C.i>0?UI.button("Précédent",{act:"rcCookPrev",variant:"secondary",icon:"back"}):`<span></span>`}
    ${last?UI.button("Terminer",{act:"rcCookClose",variant:"primary",icon:"check"}):UI.button(C.i===0?"Commencer":"Suivant",{act:"rcCookNext",variant:"primary"})}`;
};
RV.cookRender = dir => {
  const C=RV.cook; if(!C.el) return;
  const body=C.el.querySelector(".rc-cook-body");
  body.innerHTML=RV.cookStepHTML(); body.scrollTop=0;
  if(dir){ body.classList.remove("in-l","in-r"); void body.offsetWidth; body.classList.add(dir>0?"in-r":"in-l"); }
  C.el.querySelector(".rc-cook-nav").innerHTML=RV.cookNav();
  C.el.querySelectorAll(".rc-cook-prog i").forEach((b,k)=>b.classList.toggle("on",k<=C.i));
};
RV.cookGo = d => { const C=RV.cook, n=Math.max(0,Math.min(C.steps.length-1,C.i+d)); if(n===C.i) return; C.i=n; RV.cookRender(d); };
RV.cookOpen = id => {
  const r=RV.recipe(id); if(!r) return;
  closeSheet();
  const C=RV.cook; C.id=id; C.i=0; C.steps=RV.cookSteps(r);
  if(!C.el) C.from=document.activeElement;
  C.el?.remove();
  const el=document.createElement("div");
  el.className="rc-cook"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label","Mode cuisine : "+(r.n?ckShort(r.n):r.nom));
  el.innerHTML=`<div class="rc-cook-top">
      ${UI.iconButton("close","Quitter le mode cuisine",{act:"rcCookClose"})}
      <div class="rc-cook-name"><b>${esc(r.n?ckShort(r.n):r.nom)}</b><span class="rc-cook-lock" hidden>${icon("sparkles",{size:13})}Écran maintenu allumé</span></div>
      <span class="rc-cook-count" aria-hidden="true"></span></div>
    <div class="rc-cook-prog" aria-hidden="true">${C.steps.map(()=>"<i></i>").join("")}</div>
    <div class="rc-cook-body" aria-live="polite"></div>
    <div class="rc-cook-nav"></div>`;
  document.body.appendChild(el); C.el=el;
  document.body.classList.add("rc-cooking");
  RV.cookRender(0);
  requestAnimationFrame(()=>el.classList.add("open"));
  el.querySelector('[data-act="rcCookClose"]').focus({preventScroll:true});
  RV.cookSwipe(el.querySelector(".rc-cook-body"));
  RV.wake(true);
};
RV.cookClose = () => {
  const C=RV.cook; if(!C.el) return false;
  const el=C.el; C.el=null; el.classList.remove("open");
  document.body.classList.remove("rc-cooking");
  RV.timerSpace(); // minuteurs lancés pendant le mode cuisine : la page se recale maintenant
  setTimeout(()=>el.remove(), matchMedia("(prefers-reduced-motion: reduce)").matches?0:260);
  RV.wake(false);
  if(state.view==="detail" && state.id===C.id) RV.refreshChecks();
  // le focus revient au bouton d'origine (« Cuisiner »), ou à son équivalent si la fiche a été redessinée
  const from=C.from; C.from=null;
  const back=from?.isConnected ? from : app.querySelector('[data-act="rcCook"]');
  back?.focus({preventScroll:true});
  return true;
};
// glisser à gauche / à droite pour changer d'étape
RV.cookSwipe = body => {
  let x0=null, y0=0;
  body.addEventListener("pointerdown", e=>{ if(e.pointerType==="mouse") return; x0=e.clientX; y0=e.clientY; });
  body.addEventListener("pointerup", e=>{ if(x0==null) return; const dx=e.clientX-x0, dy=e.clientY-y0; x0=null;
    if(Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)*1.5) RV.cookGo(dx<0?1:-1); });
  body.addEventListener("pointercancel", ()=>{ x0=null; });
};
// écran maintenu allumé (Screen Wake Lock, si le navigateur le permet)
RV.wake = async on => {
  const C=RV.cook;
  if(!on){ try{ await C.lock?.release(); }catch(e){} C.lock=null; return; }
  if(!("wakeLock" in navigator)) return;
  try{
    C.lock=await navigator.wakeLock.request("screen");
    C.el?.querySelector(".rc-cook-lock")?.removeAttribute("hidden");
  }catch(e){}
};
document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible" && RV.cook.el) RV.wake(true); });
// cases cochées dans le mode cuisine → reportées dans la fiche
RV.refreshChecks = () => app.querySelectorAll('[data-act="rcCheck"]').forEach(b=>{
  const [id,k]=b.dataset.id.split("|"); UI.setChecked(b, RV.checked(id,k)); });
document.addEventListener("keydown", e=>{
  if(!RV.cook.el || document.querySelector("#sheets .sheet")) return;
  if(e.key==="Escape"){ e.stopPropagation(); RV.cookClose(); }
  else if(e.key==="Tab"){ // focus gardé dans le mode cuisine (Tab cyclique)
    // le mode cuisine, plus les minuteurs flottants qui restent visibles par-dessus (pour arrêter une sonnerie)
    const sel='button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])';
    const f=[...RV.cook.el.querySelectorAll(sel), ...document.querySelectorAll("#rcTimers button")].filter(x=>!x.disabled && x.offsetParent!==null);
    if(!f.length) return;
    const i=f.indexOf(document.activeElement), first=f[0], last=f[f.length-1];
    if(e.shiftKey && (i<=0)){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && (i===-1 || i===f.length-1)){ e.preventDefault(); first.focus(); }
  }
  else if(e.key==="ArrowRight") RV.cookGo(1);
  else if(e.key==="ArrowLeft") RV.cookGo(-1);
}, true);
// bouton retour Android : le mode cuisine se ferme d'abord
NAV.firstBack.push(() => RV.cookClose());

/* ---------- minuteurs (plusieurs à la fois, visibles partout) ---------- */
RV.timers = [];
RV.timerHost = () => { let h=$("#rcTimers"); if(!h){ h=document.createElement("div"); h.id="rcTimers"; h.className="rc-timers"; h.setAttribute("aria-live","polite"); document.body.appendChild(h); } return h; };
RV.fmt = s => { s=Math.max(0,Math.ceil(s)); const h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=s%60; return (h?h+":"+String(m).padStart(2,"0"):m)+":"+String(x).padStart(2,"0"); };
RV.timerStart = (sec, label) => {
  const t={id:Date.now().toString(36)+Math.random().toString(36).slice(2,5), label, total:sec, end:Date.now()+sec*1000, done:false};
  RV.timers.push(t); RV.timerDraw();
  clearInterval(RV._tick); RV._tick=setInterval(RV.timerTick, 500);
  RV.audio(); // débloque le son pendant le geste de l'utilisateur
  // pas de toast « Minuteur lancé » : la pastille du minuteur qui apparaît suffit
};
RV.timerTick = () => {
  const now=Date.now();
  for(const t of RV.timers) if(!t.done && now>=t.end){ t.done=true; RV.ring(t); }
  if(!RV.timers.length){ clearInterval(RV._tick); }
  RV.timerDraw();
};
RV.timerDraw = () => {
  const h=RV.timerHost(), now=Date.now(), sig=RV.timers.map(t=>t.id+t.done).join();
  if(h.dataset.sig===sig){ // même liste : on ne change que les chiffres (pas d'animation relancée)
    RV.timers.forEach((t,k)=>{ const b=h.children[k]?.querySelector(".rc-timer-t"); if(b && !t.done) b.textContent=RV.fmt((t.end-now)/1000); });
    return;
  }
  h.dataset.sig=sig;
  h.innerHTML=RV.timers.map(t=>`<div class="rc-timer${t.done?" done":""}">
    ${icon("timer",{size:18})}<span class="rc-timer-l">${esc(t.label)}</span><b class="rc-timer-t">${t.done?"Terminé":RV.fmt((t.end-now)/1000)}</b>
    <button class="rc-timer-x" data-act="rcTimerStop" data-id="${t.id}" aria-label="${t.done?"Fermer le minuteur":"Arrêter le minuteur"}">${icon("close",{size:16,stroke:2.2})}</button></div>`).join("");
  RV.timerSpace();
};
// place réservée aux minuteurs flottants (--timers-h) : la fiche descend sous eux, le mode cuisine garde ses boutons visibles
RV.timerSpace = () => {
  const h=$("#rcTimers"), n=RV.timers.length;
  document.body.classList.toggle("has-timers", !!n);
  const px=n&&h ? h.offsetHeight+16 : 0;
  document.body.style.setProperty("--timers-h", px+"px");
  // la page descend de la même hauteur : on compense le défilement pour que rien ne bouge sous le doigt.
  // En mode cuisine la page est cachée : la compensation attend la fermeture (cookClose rappelle timerSpace).
  if(document.body.classList.contains("rc-cooking")) return;
  const prev=RV._timersH||0; RV._timersH=px;
  if(px!==prev) window.scrollTo({top:Math.max(0, window.scrollY+(px-prev)), behavior:"instant"});
};
RV.audio = () => { try{ RV._ac=RV._ac||new (window.AudioContext||window.webkitAudioContext)(); RV._ac.resume?.(); }catch(e){} return RV._ac; };
RV.ring = t => {
  navigator.vibrate?.([300,150,300,150,300]);
  const ac=RV.audio(); if(ac){ for(let k=0;k<3;k++){ const o=ac.createOscillator(), g=ac.createGain(), t0=ac.currentTime+k*.45;
    o.frequency.value=880; g.gain.setValueAtTime(.0001,t0); g.gain.exponentialRampToValueAtTime(.25,t0+.02); g.gain.exponentialRampToValueAtTime(.0001,t0+.35);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0+.4); } }
  toast(`Minuteur terminé : ${t.label}`);
};

/* ---------- Carnet : favoris + mes recettes (de l'univers choisi) ---------- */
RV.viewCarnet = () => {
  const chef=RV.isChef(), all=chef?ckData():R, other=chef?R:ckData();
  const fav=all.filter(r=>favs.has(r.id)), mine=all.filter(r=>r.custom||r.edited);
  const tab=state.carnetTab==="mine"?"mine":"fav", list=tab==="fav"?fav:mine;
  const otherFav=other.filter(r=>favs.has(r.id)).length;
  const seg=UI.segmented([["fav",`Favoris${fav.length?` <span class="rc-segn">${fav.length}</span>`:""}`],["mine",`Mes recettes${mine.length?` <span class="rc-segn">${mine.length}</span>`:""}`]], tab, "rcCarnetTab", {cls:"rc-carnet-seg", label:"Carnet"});
  const noun=chef?"plats":"shakies";
  const empty = tab==="fav"
    ? UI.empty({icon:"heart", title:"Aucun favori pour l'instant", text:`Touche le cœur sur un${chef?" plat":" shakie"} pour le retrouver ici.`,
        action:UI.button("Parcourir les recettes",{act:"tab",id:"recipes",variant:"secondary"})})
    : UI.empty({icon:"edit", title:"Pas encore de recette à toi", text:`Les ${noun} que tu crées, importes ou modifies sont rangés ici.`,
        action:UI.button("Créer ou importer",{act:"addMenu",variant:"secondary",icon:"plus"})});
  const hint = tab==="fav" && otherFav ? `<p class="rc-other">${plural(otherFav,"favori")} côté ${chef?"Shakies":"Foodies"}. ${UI.button(`Voir`,{act:"univ",id:chef?"shakies":"chef",variant:"ghost",size:"sm"})}</p>` : "";
  return UI.largeTitle("Carnet") + seg
    + (list.length ? `<div class="rc-grid">${list.map(RV.card).join("")}</div>` : empty) + hint;
};
defineView("carnet", {
  tab:"carnet", univ:true, title:"Carnet", largeTitle:true, version:true,
  render: () => RV.viewCarnet(),
});

/* ---------- actions ---------- */
ACTIONS.rcSearch = el => {
  state.q=el.value;
  clearTimeout(RV._qt); RV._qt=setTimeout(RV.refreshResults, 140);
};
ACTIONS.rcSearchClear = () => { const i=$('[data-input="rcSearch"]'); state.q=""; if(i){ i.value=""; i.focus(); } RV.refreshResults(); };
document.addEventListener("keydown", e=>{ if(e.key==="Enter" && e.target.matches?.('[data-input="rcSearch"]')) e.target.blur(); });
ACTIONS.rcFilters = () => { openSheet(RV.sheetHTML(), {title:"Filtres", cls:"rc-fsheet"}); };
ACTIONS.rcSet = el => { const [k,...v]=el.dataset.id.split(":"); RV.filterDefs().find(d=>d.key===k)?.set(v.join(":")); RV.applyFilters(); };
ACTIONS.rcClear = el => { const d=RV.filterDefs().find(d=>d.key===el.dataset.id); d && d.set(d.def); RV.applyFilters(); };
ACTIONS.rcClearAll = () => { RV.filterDefs().forEach(d=>d.set(d.def)); RV.applyFilters(); };
ACTIONS.rcMore = () => RV.loadMore();
// cœur sur une carte : ne redessine que le bouton (sauf dans l'onglet Favoris du Carnet)
ACTIONS.rcFav = el => {
  const id=el.dataset.id, had=favs.has(id);
  const apply = on => {
    on?favs.add(id):favs.delete(id); store.set("favs",[...favs]);
    if(state.view==="carnet" && state.carnetTab!=="mine") keepY(render);
    else document.querySelectorAll(`.rc-fav[data-id="${CSS.escape(id)}"]`).forEach(b=>b.outerHTML=RV.favBtn(id));
  };
  apply(!had);
  toast(had?"Retiré du carnet":"Ajouté au carnet", {action:"Annuler", onAction:()=>apply(had)});
};
ACTIONS.fav = el => {
  const id=el?.dataset?.id || state.id, had=favs.has(id);
  const apply = on => { on?favs.add(id):favs.delete(id); store.set("favs",[...favs]); if(state.view==="detail"&&state.id===id) renderTop(viewDef()); };
  apply(!had);
  toast(had?"Retiré du carnet":"Ajouté au carnet", {action:"Annuler", onAction:()=>apply(had)});
};
ACTIONS.rcCheck = el => {
  const [id,k]=el.dataset.id.split("|"), on=RV.toggleCheck(id,k);
  UI.setChecked(el, on);
};
ACTIONS.rcSize = el => {
  state.size=+el.dataset.id;
  const r=RV.recipe(state.id), b=$("#rcBody"); if(!r||!b) return;
  b.innerHTML=RV.shBody(r);
};
ACTIONS.size = ACTIONS.rcSize; // ancien nom
// nombre de personnes d'un plat : ne redessine que la liste des ingrédients
ACTIONS.rcPpl = el => {
  const S=QTY.SIZES, i=S.indexOf(RV.people()), n=S[Math.max(0,Math.min(S.length-1,i+(+el.dataset.id)))];
  store.set(RV.PPL_KEY, n);
  const r=RV.recipe(state.id), b=$("#rcIngs"); if(!r||!b) return;
  b.innerHTML=RV.ckIngs(r);
  const again=b.querySelector(`[data-act="rcPpl"][data-id="${el.dataset.id}"]`);
  (again && !again.disabled ? again : b.querySelector('[data-act="rcPpl"]:not([disabled])'))?.focus();
};
ACTIONS.rcPplWhy = () => {
  const r=RV.recipe(state.id); if(!r) return;
  const A=QTY.analyze(r), fx=v=>(Math.round(v*10)/10).toString().replace(".",",");
  const why=A.why.map(w=>`<li><b>${esc(w.label)}</b>${w.g!=null?` : ${Math.round(w.g)} g`:""}${w.ref?` ÷ ${w.ref}`:""} → ${fx(w.n)}</li>`).join("");
  openSheet(`<div class="rc-why">
    <p>Les recettes ne disent pas pour combien elles sont prévues. On l'estime à partir de portions de référence par personne&nbsp;: 90 g de pâtes sèches, 70 g de riz ou de semoule, 60 g de légumineuses sèches, 250 g de pommes de terre, 150 g de viande ou de poisson (200 g à mijoter), 60 g de farine pour les crêpes, une assiette de 400 g…</p>
    <h3>Pour cette recette : ${plural(A.base,"personne")}</h3><ul>${why}</ul>
    <p>Avec deux estimations ou plus, on prend leur médiane. Avec une seule, elle compte pour deux tiers et la masse de l'assiette pour un tiers. Arrondi à l'entier.</p>
    <h3>Comment les quantités changent</h3>
    <ul><li>Proportionnel pour l'essentiel (féculents, viandes, légumes, liquides, farine, sucre, levure).</li>
    <li>Sel, épices et herbes sèches : un peu moins que proportionnel (×f<sup>0,75</sup>) ; ail, gingembre, herbes fraîches ×f<sup>0,85</sup> ; sauces fortes ×f<sup>0,9</sup> ; huile de cuisson à la cuillère ×f<sup>0,85</sup>.</li>
    <li>Eau des pâtes : 1 l pour 100 g, au moins 2 l. Bain de friture : le même, en plus de fournées.</li>
    <li>Œufs, gousses, pincées à l'unité ; légumes et fruits à la demi-pièce ; grammes arrondis à 1, 5, 10, 25 ou 50 g selon la quantité ; cuillères au quart.</li>
    <li>Gâteaux et tartes : la taille du moule change.</li></ul></div>`, {title:"Nombre de personnes", cls:"rc-whysheet"});
};
ACTIONS.rcCarnetTab = el => { state.carnetTab=el.dataset.id; render(); };
ACTIONS.rcShare = () => { const r=RV.recipe(state.id); r && RV.share(r); };
ACTIONS.rcMenu = () => {
  const r=RV.recipe(state.id); if(!r) return;
  const ck=!!r.n, row=(title,ic,id,extra={})=>UI.row({title, lead:icon(ic), act:"rcMenuDo", id, ...extra});
  openSheet(UI.group(
      row("Modifier","edit","edit",{sub:r.custom?"":"Une copie modifiée remplace l'originale, que tu peux retrouver."})
    + row("Remplacer par une vidéo","import","replace",{sub:"Colle un lien TikTok, YouTube, Instagram… : la recette est remplacée toute seule."})
    + (r.edited?row("Revenir à la recette d'origine","undo","revert"):"")
    + (r.src?row("Voir la vidéo source","external","src"):"")
    + row("Une autre recette au hasard","dice","random")
    + row("Copier le texte de la recette","copy","copy"))
    + (r.custom?`<div class="rc-menu-danger">${UI.group(row(`<span class="rc-danger">Supprimer ${ck?"ce plat":"ce shakie"}</span>`,"trash","del"))}</div>`:""),
    {title:esc(ck?ckShort(r.n):r.nom), label:"Actions sur la recette", cls:"rc-menu"});
};
ACTIONS.rcMenuDo = el => {
  const r=RV.recipe(state.id), what=el.dataset.id, ck=!!r.n, fake={dataset:{id:r.id}};
  closeSheet();
  if(what==="edit") ACTIONS[ck?"ckedit":"edit"](fake);
  else if(what==="revert") setTimeout(()=>ACTIONS[ck?"ckrevert":"revert"](fake), 50);
  else if(what==="del") setTimeout(()=>ACTIONS[ck?"ckdel":"del"](fake), 50);
  else if(what==="replace") setTimeout(()=>repOpen(r.id), 60);
  else if(what==="src") RV.openUrl(r.src);
  else if(what==="copy") RV.copy(RV.shareText(r));
  else if(what==="random") ACTIONS.randomFromDetail();
};
ACTIONS.rcVideo = el => {
  const r=RV.recipe(state.id), v=r && RV.video(r.src||""); if(!v?.url) return;
  const f=el.parentElement; f.classList.remove("idle"); f.innerHTML=`<iframe src="${esc(v.url)}" title="Vidéo source : ${esc(r.n?ckShort(r.n):r.nom)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
};
ACTIONS.rcOpenSrc = () => { const r=RV.recipe(state.id); r?.src && RV.openUrl(r.src); };
ACTIONS.rcCook = el => RV.cookOpen(el.dataset.id||state.id);
ACTIONS.rcCookNext = () => RV.cookGo(1);
ACTIONS.rcCookPrev = () => RV.cookGo(-1);
ACTIONS.rcCookClose = () => { const done=RV.cook.i===RV.cook.steps.length-1; RV.cookClose(); if(done) toast("Bon appétit"); };
ACTIONS.rcTimer = (el, ev) => { ev?.stopPropagation(); RV.timerStart(+el.dataset.id, el.dataset.label||"Minuteur"); };
ACTIONS.rcTimerStop = el => { RV.timers=RV.timers.filter(t=>t.id!==el.dataset.id); RV.timerDraw(); };
ACTIONS.weekAdd = el => {
  const id=el.dataset.id;
  if(!Week.add(id)) return toast(`${Week.MAX_SHAKIES} shakies au plus dans la semaine`);
  let msg="Ajouté à ma semaine";
  if(isCK(id) && state.view==="detail" && typeof weekState==="function"){
    const w=weekState(), N=RV.people();
    if(N!==weekPeople()){ w.ppl=w.ppl||{}; w.ppl[id]=N; } else if(w.ppl) delete w.ppl[id];
    saveWeek(); msg+=` · pour ${N}`;
  }
  RV.afterWeek();
  toast(msg, {action:"Annuler", onAction:()=>{ Week.remove(id); RV.afterWeek(); }});
};
ACTIONS.weekRemove = el => {
  const id=el.dataset.id; Week.remove(id); RV.afterWeek();
  toast("Retiré de ma semaine", {action:"Annuler", onAction:()=>{ Week.add(id); RV.afterWeek(); }});
};
// après un changement de semaine : barre de la fiche + badge de l'onglet (sans tout redessiner)
RV.afterWeek = () => { if(state.view==="detail"){ RV.refreshBar(); renderTabs(); } else keepY(render); };
ACTIONS.randomFromDetail = () => {
  if(isCK(state.id)){ ckPickRandom(); state.id=state.ckRandom; } else { pickRandom(); state.id=state.randomId; }
  state.size=3; render(); window.scrollTo({top:0});
};
