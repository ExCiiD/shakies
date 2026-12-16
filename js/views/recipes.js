/* ============================================================
   Vues Recettes (liste + filtres), Fiche (detail) et Carnet (favoris + mes recettes).
   Styles : css/recipes.css.
   ============================================================ */
const favMark = id => favs.has(id) ? icon("heart",{size:14,fill:true,cls:"fav-mark",label:"Favori"}) : "";

/* ---------- cartes ---------- */
function card(r){
  return `<button class="card" data-act="open" data-id="${r.id}">
    <div class="sw" style="background:${grad(r)}">${r.emoji}</div>
    <h3>${favMark(r.id)}${r.custom?icon("star",{size:14,cls:"fav-mark",label:"Ma recette"}):""}${esc(r.nom)}</h3>
    <div class="d">${esc(r.desc)}</div>
  </button>`;
}
function ckCard(r){
  return `<button class="card" data-act="open" data-id="${r.id}">
    <div class="sw" style="background:${ckGrad(r)}">${ckImg(r,330)}${r.emoji}</div>
    <h3>${favMark(r.id)}${esc(r.n.replace(/\s*\(.*\)/,""))}</h3>
    <div class="d">${ckTime(r.t)} · ${(CK_DIFF[r.di]||{}).label||""}${r.op?" · One pot":""}</div>
  </button>`;
}
const searchBox = ph => `<label class="search">${icon("search",{size:18})}<input type="search" data-input="search" placeholder="${esc(ph)}" value="${esc(state.q)}" aria-label="Rechercher"></label>`;
const frow = (label, inner) => `<div class="frow"><div class="flabel">${label}</div>${UI.scrollRow(inner)}</div>`;

/* ---------- Recettes : Shakies ---------- */
function viewList(){
  if(TX[state.filter]){ state.texture=state.filter; state.filter="tous"; }
  state.texture = state.texture || "tous";
  const tastes = ["tous",...(R.some(r=>r.custom)?["perso"]:[]),...new Set(R.flatMap(r=>r.tags))];
  const lbl = f => f==="tous" ? "Tous" : f==="perso" ? "Mes recettes" : f[0].toUpperCase()+f.slice(1);
  let list = R;
  if(state.texture!=="tous") list = list.filter(r=>r.t===state.texture);
  if(state.filter==="perso") list = list.filter(r=>r.custom);
  else if(state.filter!=="tous") list = list.filter(r=>r.tags.includes(state.filter));
  const q = state.q.trim().toLowerCase();
  if(q) list = list.filter(r => (r.nom+" "+r.desc+" "+r.ing.map(i=>i[2]).join(" ")).toLowerCase().includes(q));
  const usedBases = Object.keys(BASES).filter(b=>R.some(r=>baseOf(r)===b));
  if(state.base!=="toutes") list = list.filter(r=>baseOf(r)===state.base);
  return `
  ${UI.largeTitle("Recettes",{sub:plural(list.length,"shakie")})}
  ${searchBox("Un fruit, un nom… (ex : mangue)")}
  <div class="fpanel">
    ${frow("Base", ["toutes",...usedBases].map(b=>UI.chip(b==="toutes"?"Toutes":BASE_SHORT[b],{on:state.base===b,act:"base",id:b})).join(""))}
    ${state.base==="vegetal"?`<p class="fnote">N'importe quel lait végétal marche : amande, avoine, soja, riz, noisette…</p>`:""}
    ${frow("Consistance", ["tous",...Object.keys(TX)].map(t=>UI.chip(t==="tous"?"Toutes":TX[t].label,{on:state.texture===t,act:"tex",id:t})).join(""))}
    ${frow("Goût", tastes.map(t=>UI.chip(lbl(t),{on:state.filter===t,act:"tag",id:t})).join(""))}
  </div>
  ${list.length ? `<div class="grid">${list.map(card).join("")}</div>` : UI.empty({icon:"search",title:"Aucun shakie ne correspond",text:"Essaie un autre mot ou retire un filtre."})}`;
}

/* ---------- Recettes : Chef's Kiss ---------- */
function ckList(){
  const D=ckData(), f=state.ckf||(state.ckf={});
  f.grp=f.grp||"tous"; f.sub=f.sub||"tous"; f.reg=f.reg||"tous"; f.cu=f.cu||"toutes"; f.di=f.di||"toutes"; f.m=f.m||"toutes";
  let list = D;
  if(f.grp!=="tous") list=list.filter(r=>r.grp===f.grp);
  if(f.grp!=="tous" && f.sub!=="tous") list=list.filter(r=>r.sub===f.sub);
  if(f.reg==="veg") list=list.filter(r=>r.veg); else if(f.reg==="vegan") list=list.filter(r=>r.vegan);
  if(f.cu!=="toutes") list=list.filter(r=>r.cu===f.cu);
  if(f.di!=="toutes") list=list.filter(r=>r.di===f.di);
  if(f.m==="onepot") list=list.filter(r=>r.op); else if(f.m!=="toutes") list=list.filter(r=>r.m===f.m);
  const q=state.q.trim().toLowerCase();
  if(q) list=list.filter(r=>(r.n+" "+r.cu+" "+r.ingTxt).toLowerCase().includes(q));
  const lim=state.ckLimit||60, shown=list.slice(0,lim);
  const chip=(k,v,label)=>UI.chip(label,{on:f[k]===v,act:"ckf",id:k+":"+v});
  const cuisines=Object.keys(CK_CUISINES).filter(c=>D.some(r=>r.cu===c));
  return `
  ${UI.largeTitle("Recettes",{sub:plural(list.length,"recette")})}
  ${searchBox("Un plat, un ingrédient… (ex : poulet, coco)")}
  <div class="fpanel">
    ${frow("Type", chip("grp","tous","Tous")+Object.entries(CK_GROUPS).map(([k,g])=>chip("grp",k,g[0])).join(""))}
    ${f.grp!=="tous"?frow(CK_GROUPS[f.grp][0], chip("sub","tous","Tous")+CK_GROUPS[f.grp][3].filter(s=>D.some(r=>r.grp===f.grp&&r.sub===s[0])).map(s=>chip("sub",s[0],s[1])).join("")):""}
    ${frow("Régime", chip("reg","tous","Tout")+chip("reg","veg","Végétarien")+chip("reg","vegan","Vegan"))}
    ${frow("Cuisine", chip("cu","toutes","Toutes")+cuisines.map(c=>chip("cu",c,c)).join(""))}
    ${frow("Difficulté", chip("di","toutes","Toutes")+Object.entries(CK_DIFF).map(([k,v])=>chip("di",k,v.label)).join(""))}
    ${frow("Cuisson", chip("m","toutes","Toutes")+chip("m","onepot","One pot")+Object.keys(CK_COOK).filter(k=>D.some(r=>r.m===k)).map(k=>chip("m",k,k)).join(""))}
  </div>
  ${shown.length ? `<div class="grid">${shown.map(ckCard).join("")}</div>` : UI.empty({icon:"search",title:"Aucune recette ne correspond",text:"Essaie un autre mot ou retire un filtre."})}
  ${list.length>lim?UI.button(`Voir plus (${list.length-lim} restantes)`,{act:"ckMore",variant:"secondary",full:true,cls:"more-btn"}):""}`;
}

defineView("recipes", {
  tab:"recipes", univ:true, title:"Recettes", largeTitle:true, version:true,
  top: () => UI.iconButton("plus","Ajouter une recette",{act:"addMenu"}),
  render: () => state.univers==="chef" ? ckList() : viewList(),
});

/* ---------- Fiche recette ---------- */
// barre d'actions : ajouter à la semaine (shakie : plusieurs fois possible ; plat : une fois)
function weekBar(id){
  const n=Week.count(id), sh=Week.isShakie(id);
  if(!n) return UI.actionBar(UI.button("Ajouter à ma semaine",{act:"weekAdd",id,icon:"calendar",full:true}));
  if(sh) return UI.actionBar(`<div class="stepper" role="group" aria-label="Dans ma semaine">
      ${UI.iconButton("minus","Retirer une fois",{act:"weekRemove",id})}
      <span class="stepper-val">Dans ma semaine <b>× ${n}</b></span>
      ${UI.iconButton("plus","Ajouter encore",{act:"weekAdd",id})}</div>`);
  return UI.actionBar(UI.button("Dans ma semaine",{act:"weekRemove",id,icon:"check",variant:"secondary",full:true}));
}
const srcLink = r => r.src ? `<a class="btn btn-secondary btn-sm" href="${esc(r.src)}" target="_blank" rel="noopener">${icon("external",{size:18})}<span>Vidéo source</span></a>` : "";

function viewDetail(id){
  const r = R.find(x=>x.id===id);
  const mult = state.size, T = TX[r.t];
  const sorted = [...r.ing].sort((a,b)=>a[3]-b[3]);
  const prog = mult===1 ? T.prog : "BLEND";
  const ings = mult===1 ? sorted : [...sorted].sort((a,b)=>(a[3]===3?0:1)-(b[3]===3?0:1));
  return `
  <section class="dhero" style="--halo:${halo(r)}">
    <div class="cupwrap">${cupSVG(r)}</div>
    <div class="dhero-txt">
      <h1 class="recipe-title">${esc(r.nom)}</h1>
      <p>${esc(r.desc)}</p>
      <div class="badges">${UI.pill(T.label)}${UI.pill(BASES[baseOf(r)].label)}</div>
    </div>
  </section>
  <div class="dtools">
    ${UI.button("Modifier",{act:"edit",id:r.id,variant:"secondary",size:"sm",icon:"edit"})}
    ${r.custom?UI.button("Supprimer",{act:"del",id:r.id,variant:"secondary",size:"sm",icon:"trash",cls:"btn-danger-text"}):""}
    ${r.edited?UI.button("Recette d'origine",{act:"revert",id:r.id,variant:"secondary",size:"sm",icon:"undo"}):""}
    ${srcLink(r)}
  </div>
  <div class="panel">
    <h3>Ingrédients</h3>
    ${UI.segmented([["1","Gobelet 700 ml"],["2.5","Bol 2,1 L (≈ 3 pers.)"]], mult===1?"1":"2.5", "size")}
    <p class="muted small">${mult===1?"Dans l'ordre où les mettre":"Pour le bol : liquides d'abord"}. Touche pour cocher.</p>
    <ul class="ing">${ings.map(i=>UI.checkRow({title:`<span class="q">${qty(i[0],i[1],mult)}</span> ${esc(i[2])}`, trail:`<span class="layer">${L[i[3]]}</span>`})).join("")}</ul>
  </div>
  <div class="panel">
    <h3>Préparation</h3>
    <div class="prep">
      <div>Contenant<b>${mult===1?"Gobelet":"Bol 2,1 L"}</b></div>
      <div>Programme<b>${prog}</b></div>
      <div>Durée<b>≈ ${prog==="MAX BLEND"?"60":"45"} s</b></div>
    </div>
    <ol class="steps">
      ${mult===1 ? `
      <li>Remplis le gobelet <b>dans l'ordre de la liste</b> : frais, feuilles, liquides, extras, glacé.</li>
      <li>Ne dépasse pas la ligne <b>MAX</b> du gobelet.</li>
      <li>Visse la lame, retourne le gobelet et clipse-le sur la base.</li>
      <li>Lance <b>${prog}</b> : le programme Auto-iQ s'arrête tout seul.</li>
      <li>${r.t==="epais"?"Trop épais ? Ajoute 2 ou 3 c. à s. de liquide et relance quelques <b>PULSE</b>.":r.t==="slushy"?"Pour plus de cristaux, arrête plus tôt et termine en <b>PULSE</b>.":"Trop épais ? Un trait de liquide et quelques <b>PULSE</b>."}</li>` : `
      <li>Mets d'abord les <b>liquides</b> dans le bol, puis le frais et les feuilles, et la glace ou les surgelés en dernier.</li>
      <li>Installe la lame, ferme et verrouille le couvercle.</li>
      <li>Lance <b>BLEND</b> ; termine avec 2 ou 3 <b>PULSE</b> s'il reste des morceaux.</li>
      <li>Respecte la ligne <b>MAX</b> du bol.</li>`}
      <li>Sers tout de suite, bien frais.</li>
    </ol>
    <div class="tip">${icon("sparkles",{size:18})}<span>${esc(r.tip)}</span></div>
  </div>
  ${weekBar(r.id)}`;
}

function ckDetail(id){
  const r=ckGet(id), photo=ckPhoto(r,960), si=ckSubInfo(r);
  return `
  ${photo?`<figure class="ckphoto"><img src="${photo}" alt="${esc(ckShort(r.n))}" onerror="this.parentNode.remove()"><figcaption>${ckCredit(r)}</figcaption></figure>`:""}
  <section class="dhero" style="--halo:${halo(r)}">
    ${photo?"":`<div class="cupwrap platewrap">${plateSVG(r)}</div>`}
    <div class="dhero-txt">
      <h1 class="recipe-title">${esc(r.n)}</h1>
      <p>${CK_GROUPS[r.grp][2]} · ${si[1]}${r.vegan?" · Vegan":r.veg?" · Végétarien":""}</p>
      <div class="badges">${ckBadges(r)}</div>
    </div>
  </section>
  <div class="dtools">
    ${UI.button("Modifier",{act:"ckedit",id:r.id,variant:"secondary",size:"sm",icon:"edit"})}
    ${r.custom?UI.button("Supprimer",{act:"ckdel",id:r.id,variant:"secondary",size:"sm",icon:"trash",cls:"btn-danger-text"}):""}
    ${r.edited?UI.button("Recette d'origine",{act:"ckrevert",id:r.id,variant:"secondary",size:"sm",icon:"undo"}):""}
    ${srcLink(r)}
  </div>
  <div class="panel">
    <div class="prep">
      <div>Préparation<b>${ckTime(r.p)}</b></div><div>Cuisson<b>${r.cook?ckTime(r.cook):"—"}</b></div><div>Mode<b>${esc(r.m)}</b></div>
    </div>
    <p class="muted small">${esc(r.mr)}${r.op?" · Tout cuit dans un seul récipient":""}</p>
  </div>
  <div class="panel">
    <h3>Ingrédients <span class="h-note">${r.i.length} · touche pour cocher</span></h3>
    <ul class="ing">${r.i.map(([item,q])=>UI.checkRow({title:`<span class="q">${esc(q||"—")}</span> ${esc(item)}`})).join("")}</ul>
  </div>
  <div class="panel">
    <h3>Préparation <span class="h-note">${plural(r.s.length,"étape")} · touche pour cocher</span></h3>
    <ol class="ing steps-ck">${r.s.map((s,k)=>UI.checkRow({title:esc(s), lead:`<span class="num">${k+1}</span>`})).join("")}</ol>
  </div>
  <p class="muted small center">Quantités de la recette d'origine (pas de nombre de parts indiqué).</p>
  ${weekBar(r.id)}`;
}

defineView("detail", {
  sub:true,
  title: () => isCK(state.id) ? ckShort(ckGet(state.id)?.n||"") : (R.find(x=>x.id===state.id)?.nom||""),
  top: () => UI.iconButton("dice","Une autre recette au hasard",{act:"randomFromDetail"})
    + UI.iconButton("heart", favs.has(state.id)?"Retirer du carnet":"Ajouter au carnet",{act:"fav",fill:favs.has(state.id),cls:favs.has(state.id)?"is-on":""}),
  render: () => isCK(state.id) ? ckDetail(state.id) : viewDetail(state.id),
});

/* ---------- Carnet : favoris + mes recettes (de l'univers choisi) ---------- */
function viewCarnet(){
  const chef=state.univers==="chef";
  const all = chef ? ckData() : R, cardFn = chef ? ckCard : card;
  const fav = all.filter(r=>favs.has(r.id)), mine = all.filter(r=>r.custom||r.edited);
  const sec = (title, list, emptyTxt) => `<section class="carnet-sec"><h2 class="sec-title">${title} <span class="muted">${list.length||""}</span></h2>
    ${list.length?`<div class="grid">${list.map(cardFn).join("")}</div>`:`<p class="muted small">${emptyTxt}</p>`}</section>`;
  if(!fav.length && !mine.length) return UI.largeTitle("Carnet") + UI.empty({icon:"heart", title:"Ton carnet est vide",
    text:`Touche le cœur sur une recette pour la garder ici. Tes ${chef?"plats":"shakies"} créés ou importés y seront aussi.`,
    action:UI.button("Parcourir les recettes",{act:"tab",id:"recipes",variant:"secondary"})});
  return UI.largeTitle("Carnet")
    + sec("Favoris", fav, "Touche le cœur sur une recette pour la garder ici.")
    + sec("Mes recettes", mine, "Les recettes que tu crées, importes ou modifies apparaissent ici.");
}
defineView("carnet", {
  tab:"carnet", univ:true, title:"Carnet", largeTitle:true, version:true,
  render: viewCarnet,
});

/* ---------- actions ---------- */
ACTIONS.search = el => { state.q=el.value; const pos=el.selectionStart; render(); const n=app.querySelector('[data-input="search"]'); if(n){ n.focus(); n.setSelectionRange(pos,pos); } };
ACTIONS.tag = el => { state.filter=el.dataset.id; render(); };
ACTIONS.base = el => { state.base=el.dataset.id; render(); };
ACTIONS.tex = el => { state.texture=el.dataset.id; render(); };
ACTIONS.ckf = el => { const [k,v]=el.dataset.id.split(":"); state.ckf[k]=v; if(k==="grp") state.ckf.sub="tous"; state.ckLimit=60; render(); };
ACTIONS.ckMore = () => { state.ckLimit=(state.ckLimit||60)+60; const y=scrollY; render(); scrollTo(0,y); };
ACTIONS.size = el => { state.size=+el.dataset.id; const y=scrollY; render(); scrollTo(0,y); };
ACTIONS.addMenu = () => {
  const chef=state.univers==="chef";
  openSheet(UI.group(
      UI.row({title:chef?"Créer un plat":"Créer un shakie", sub:"Nom, ingrédients, étapes", lead:icon("edit"), act:chef?"ckNew":"newRecipe", chevron:true})
    + UI.row({title:"Importer depuis une vidéo", sub:"TikTok, Instagram, Facebook, YouTube", lead:icon("import"), act:"impOpen", chevron:true})),
    {title:"Ajouter une recette"});
};
ACTIONS.fav = () => {
  const id=state.id, had=favs.has(id);
  const apply = on => { on?favs.add(id):favs.delete(id); store.set("favs",[...favs]); if(state.view==="detail"&&state.id===id) renderTop(viewDef()); };
  apply(!had);
  toast(had?"Retiré du carnet":"Ajouté au carnet", {action:"Annuler", onAction:()=>apply(had)});
};
function refreshWeekBar(){ const y=scrollY; render(); scrollTo(0,y); }
ACTIONS.weekAdd = el => {
  const id=el.dataset.id;
  if(!Week.add(id)) return toast(`${Week.MAX_SHAKIES} shakies au plus dans la semaine`);
  refreshWeekBar();
  toast("Ajouté à ma semaine", {action:"Annuler", onAction:()=>{ Week.remove(id); refreshWeekBar(); }});
};
ACTIONS.weekRemove = el => {
  const id=el.dataset.id; Week.remove(id); refreshWeekBar();
  toast("Retiré de ma semaine", {action:"Annuler", onAction:()=>{ Week.add(id); refreshWeekBar(); }});
};
ACTIONS.randomFromDetail = () => {
  if(isCK(state.id)){ ckPickRandom(); state.id=state.ckRandom; } else { pickRandom(); state.id=state.randomId; }
  state.size=1; render(); window.scrollTo({top:0});
};
