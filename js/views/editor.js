/* ============================================================
   Créer · Modifier · Importer (chantier D).
   Vues : "create" (shakie), "ckedit" (plat), "import" (lien ou texte).
   Styles : css/editor.css. Lecture d'un lien et analyse du texte : en bas du fichier.

   Actions publiques (utilisées par Recettes / Fiche) :
     addMenu  (feuille « + » : créer un shakie, créer un plat, importer)
     newRecipe, edit, del, revert            (shakies)
     ckNew, ckedit, ckdel, ckrevert          (plats)
     impOpen, window.onSharedText            (import, partage depuis l'APK)
   Les deux éditeurs partagent : héros avec aperçu (gobelet / assiette ou photo), champs groupés,
   lignes d'ingrédients et d'étapes (ajout, retrait avec Annuler, glisser pour réordonner),
   barre fixe Annuler / Enregistrer, confirmation douce si on quitte avec des modifications.
   ============================================================ */

/* ==================== Outils communs ==================== */
const ED_GRIP = '<svg class="ic" viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>';
// nettoyage NON destructeur avant enregistrement : « Fish & Chips », « < 500 g », « 180 °C & servir » restent intacts.
// On retire seulement les caractères de contrôle et les espaces en trop ; l'affichage échappe tout avec esc().
const edClean = s => String(s??"").replace(/[\u0000-\u001F\u007F-\u009F\u200B\u2028\u2029]/g," ").replace(/\s+/g," ").trim();
// emoji choisi à la main : un vrai pictogramme (variantes, teinte de peau, ZWJ), sinon "" (=> emoji automatique)
const ED_EMOJI_RE = /\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}]|\u200D\p{Extended_Pictographic}\uFE0F?)*/u;
const edEmoji = s => (String(s??"").match(ED_EMOJI_RE)||[""])[0];
const edNumIn = v => parseFloat(String(v).replace(",","."))||0;
const edQty = q => q===""||q==null ? "" : String(Math.round(q*100)/100).replace(".",",");

// groupe de champs : titre, carte, pied
function edGroup(title, inner, {aside, foot, cls, id}={}){
  return `<section class="ed-group${cls?" "+cls:""}"${id?` id="${id}"`:""}>${title?`<div class="ed-ghead"><h2>${title}</h2>${aside||""}</div>`:""}<div class="ed-card">${inner}</div>${foot?`<p class="ed-foot">${foot}</p>`:""}</section>`;
}
// ligne « libellé à gauche, contrôle à droite »
const edRow = (label, control, forId) => `<div class="ed-row"><label class="ed-row-lab"${forId?` for="${forId}"`:""}>${label}</label><div class="ed-row-ctl">${control}</div></div>`;
const edSelect = (id, act, key, items, cur) =>
  `<span class="ed-select"><select id="${id}" data-input="${act}" data-k="${key}">${items.map(([v,l])=>`<option value="${esc(v)}" ${v===cur?"selected":""}>${esc(l)}</option>`).join("")}</select>${icon("chevron-down",{size:16})}</span>`;
const edError = id => `<p class="ed-err" id="${id}" role="alert" hidden></p>`;
function edFail(id, msg, focusSel){
  $$(".ed-err").forEach(e=>{ e.hidden=true; e.textContent=""; });
  const e=document.getElementById(id); if(!e) return;
  e.textContent=msg; e.hidden=false;
  const f=focusSel && app.querySelector(focusSel);
  (f||e).scrollIntoView({block:"center", behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  f && setTimeout(()=>f.focus({preventScroll:true}), 260);
}
// bandeau « importé depuis… » et lien source
function edImportBanner(imp, shakie){
  if(!imp) return "";
  // plat : ingrédients trouvés mais aucune étape => avertissement net (la 1re étape reprend le texte non reconnu, s'il y en a)
  if(imp.found && !shakie && !imp.nSteps)
    return `<div class="warn ed-banner ed-banner-strong">${icon("alert",{size:18})}<span><b>J'ai trouvé ${plural(imp.nIng||0,"ingrédient")}, mais pas d'étapes.</b>${imp.rawStep?" La première étape reprend le reste de la description : découpe-la ou corrige-la.":" Ajoute-les à la main."}</span></div>`;
  return imp.found
    ? `<div class="tip ed-banner">${icon("sparkles",{size:18})}<span>Recette lue dans la description${imp.platform?` ${imp.platform==="Instagram"||imp.platform==="Facebook"?"d'":"de "}${esc(imp.platform)}`:""}. Vérifie les quantités${shakie?"":" et les étapes"} avant d'enregistrer.</span></div>`
    : `<div class="warn ed-banner ed-banner-strong">${icon("alert",{size:18})}<span><b>${imp.noDesc?"Description non lue.":"Pas de recette dans la description."}</b> ${imp.url?"Le nom et le lien sont remplis":"Le nom est rempli"} : ajoute les ingrédients et les étapes à la main.</span></div>`;
}
function edSourceRow(act, key, val){
  const ok=/^https?:\/\//i.test(val||"");
  return `<div class="ed-src">${icon("link",{size:18,cls:"ed-src-ic"})}<input id="ed-src" type="url" inputmode="url" data-input="${act}" data-k="${key}" value="${esc(val||"")}" placeholder="Lien de la vidéo (facultatif)" aria-label="Lien de la vidéo">${ok?`<a class="ed-src-open" href="${esc(val)}" target="_blank" rel="noopener" aria-label="Ouvrir la vidéo">${icon("external",{size:18})}</a>`:""}</div>`;
}
// lien source : bouton « ouvrir » seulement si c'est un vrai lien
function edSrcSync(el){
  const box=el.closest(".ed-src"), a=box.querySelector(".ed-src-open"), ok=/^https?:\/\/\S+$/i.test(el.value.trim());
  if(ok && !a) box.insertAdjacentHTML("beforeend", `<a class="ed-src-open" target="_blank" rel="noopener" aria-label="Ouvrir la vidéo">${icon("external",{size:18})}</a>`);
  if(!ok && a) a.remove();
  const b=box.querySelector(".ed-src-open"); if(b) b.href=el.value.trim();
}
// textarea qui grandit avec son contenu
function edAutogrow(t){ t.style.height="auto"; t.style.height=t.scrollHeight+2+"px"; }

/* ---------- confirmation en feuille (remplace confirm()) ---------- */
let edConfirmFn=null;
function edConfirm({title, text, ok, cancel="Annuler", danger, onOk}){
  edConfirmFn=onOk;
  openSheet(`${text?`<p class="ed-confirm-text">${text}</p>`:""}<div class="ed-confirm-btns">
    ${UI.button(ok,{act:"edConfirmOk",variant:danger?"danger":"primary",full:true})}
    ${UI.button(cancel,{act:"sheetClose",variant:"secondary",full:true})}</div>`, {title, cls:"ed-confirm"});
}
ACTIONS.edConfirmOk = () => { const f=edConfirmFn; edConfirmFn=null; UI.closeSheet(); f && f(); };

/* ---------- feuille « + » de Recettes ---------- */
ACTIONS.addMenu = () => {
  openSheet(UI.group(
      UI.row({title:"Créer un shakie", sub:"Ingrédients, consistance, gobelet", lead:icon("cup"), act:"newRecipe", chevron:true})
    + UI.row({title:"Créer un plat", sub:"Ingrédients, étapes, photo", lead:icon("plate"), act:"ckNew", chevron:true})
    + UI.row({title:"Importer", sub:"Lien TikTok, Instagram, Facebook, YouTube ou texte", lead:icon("import"), act:"impOpen", chevron:true})),
    {title:"Ajouter une recette", cls:"ed-addsheet"});
};

/* ---------- modifications non enregistrées ---------- */
const edSig = d => JSON.stringify(d, (k,v)=>k==="_snap"||(k==="c"&&Array.isArray(v))||k==="imp"||k==="warn"?undefined:v);
function edDraft(){ return state.view==="create" ? state.draft : state.view==="ckedit" ? state.ckdraft : null; }
function edDirty(){ const d=edDraft(); return !!d && d._snap!==undefined && edSig(d)!==d._snap; }
function edDrop(){ state.draft=null; state.ckdraft=null; }
// quitter l'éditeur : si rien n'a changé on part tout de suite, sinon on demande gentiment
function edLeave(proceed){
  if(!edDirty()){ if(edDraft()) edDrop(); return proceed(); }
  edConfirm({title:"Abandonner les modifications ?", text:"Ce que tu as saisi dans cette recette sera perdu.",
    ok:"Abandonner", cancel:"Continuer à modifier", danger:true, onOk:()=>{ edDrop(); proceed(); }});
}
{ // le retour (barre du haut, Android, navigateur) et les onglets passent par la garde du routeur (js/core.js)
  NAV.guards.push(proceed => { if(!edDraft()) return false; edLeave(proceed); return true; });
  window.addEventListener("beforeunload", e=>{ if(edDirty()){ e.preventDefault(); e.returnValue=""; } });
}
ACTIONS.edCancel = () => ACTIONS.back();
// après l'enregistrement : la fiche remplace l'éditeur (et la fiche ou l'import d'avant)
function finishEdit(id){
  while(["detail","import"].includes(state.stack.at(-1)?.view)) state.stack.pop();
  state.imp=null; state.id=id; state.size=3; replace("detail");
}

/* ---------- listes éditables : ingrédients et étapes ----------
   Chaque ligne : <div data-row="i"> dans <div data-list="nom">. Ajouter, retirer (avec Annuler),
   glisser la poignée (ou flèches haut/bas au clavier) pour réordonner. Pas de re-rendu complet : le focus reste. */
const ED_LISTS = {
  "sh-ing":  {arr:()=>state.draft.ing, blank:()=>({q:1,u:"",n:""}), tpl:(x,i)=>shIngRow(x,i), after:()=>updateDraftUI(), what:"Ingrédient"},
  "ck-ing":  {arr:()=>state.ckdraft.i, blank:()=>({item:"",q:""}), tpl:(x,i)=>ckIngRow(x,i), after:()=>ckUpdateUI(), what:"Ingrédient"},
  "ck-step": {arr:()=>state.ckdraft.s, blank:()=>"", tpl:(x,i)=>ckStepRow(x,i), after:()=>ckUpdateUI(), what:"Étape"},
};
function edListBox(name){ return app.querySelector(`[data-list="${name}"]`); }
function edRenumber(box){
  [...box.children].forEach((row,i)=>{ row.dataset.row=i;
    const n=row.querySelector(".ed-stepnum b"); if(n) n.textContent=i+1;
    const t=row.querySelector("textarea"); if(t) t.setAttribute("aria-label",`Étape ${i+1}`);
    const g=row.querySelector(".ed-grip"); if(g) g.setAttribute("aria-label",`Déplacer ${box.dataset.list==="ck-step"?"l'étape "+(i+1):"la ligne "+(i+1)}`); });
}
function edListRedraw(name){ const L=ED_LISTS[name], box=edListBox(name); if(!box) return;
  box.innerHTML=L.arr().map(L.tpl).join(""); box.querySelectorAll("textarea").forEach(edAutogrow); L.after(); }
const edRowIndex = el => +el.closest("[data-row]").dataset.row;
ACTIONS.edAdd = el => {
  const name=el.dataset.id, L=ED_LISTS[name], box=edListBox(name), arr=L.arr();
  arr.push(L.blank());
  box.insertAdjacentHTML("beforeend", L.tpl(arr.at(-1), arr.length-1));
  const row=box.lastElementChild; row.classList.add("ed-in");
  row.querySelector(".ed-n, textarea").focus();
  L.after();
};
ACTIONS.edDel = el => {
  const name=el.closest("[data-list]").dataset.list, L=ED_LISTS[name], arr=L.arr(), i=edRowIndex(el), row=el.closest("[data-row]");
  const [gone]=arr.splice(i,1);
  const done=()=>{ row.remove(); edRenumber(edListBox(name)); L.after(); };
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) done();
  else { row.style.height=row.offsetHeight+"px"; row.classList.add("ed-out"); requestAnimationFrame(()=>{ row.style.height="0px"; }); setTimeout(done,200); }
  const empty = typeof gone==="string" ? !gone.trim() : !(gone.n||gone.item||"").trim();
  if(!empty) toast(`${L.what} retiré${L.what==="Étape"?"e":""}`, {action:"Annuler", onAction:()=>{ if(!edListBox(name)) return; L.arr().splice(i,0,gone); edListRedraw(name); }});
};
function edMove(row, dir){
  const box=row.parentElement, name=box.dataset.list, arr=ED_LISTS[name].arr(), i=+row.dataset.row, j=i+dir;
  if(j<0 || j>=arr.length) return false;
  [arr[i],arr[j]]=[arr[j],arr[i]];
  const other=box.children[j], top0=other.getBoundingClientRect().top;
  dir<0 ? box.insertBefore(row, other) : box.insertBefore(other, row);
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches && other.animate){
    const d=top0-other.getBoundingClientRect().top;
    other.animate([{transform:`translateY(${d}px)`},{transform:"none"}],{duration:180,easing:"cubic-bezier(.2,.8,.2,1)"});
  }
  edRenumber(box); return true;
}
// glisser la poignée
document.addEventListener("pointerdown", e=>{
  const g=e.target.closest(".ed-grip"); if(!g || e.button>0) return;
  const row=g.closest("[data-row]"), box=row.parentElement; e.preventDefault();
  try{ g.setPointerCapture(e.pointerId); }catch(_){}
  row.classList.add("ed-drag"); let moved=false;
  const move=ev=>{
    const prev=row.previousElementSibling, next=row.nextElementSibling;
    if(prev && ev.clientY < prev.getBoundingClientRect().top + prev.offsetHeight/2) moved=edMove(row,-1)||moved;
    else if(next && ev.clientY > next.getBoundingClientRect().top + next.offsetHeight/2) moved=edMove(row,1)||moved;
    // défilement auto près des bords
    if(ev.clientY < 90) scrollBy(0,-8); else if(ev.clientY > innerHeight-150) scrollBy(0,8);
  };
  const up=()=>{ row.classList.remove("ed-drag"); g.removeEventListener("pointermove",move); g.removeEventListener("pointerup",up); g.removeEventListener("pointercancel",up);
    if(moved) ED_LISTS[box.dataset.list].after(); };
  g.addEventListener("pointermove",move); g.addEventListener("pointerup",up); g.addEventListener("pointercancel",up);
});
document.addEventListener("keydown", e=>{
  const g=e.target.closest?.(".ed-grip"); if(!g || (e.key!=="ArrowUp" && e.key!=="ArrowDown")) return;
  e.preventDefault(); const row=g.closest("[data-row]");
  if(edMove(row, e.key==="ArrowUp"?-1:1)){ g.focus(); ED_LISTS[row.parentElement.dataset.list].after(); }
});
// coller une liste entière dans un champ d'ingrédient : une ligne par ingrédient
document.addEventListener("paste", e=>{
  const inp=e.target.closest?.('[data-list="sh-ing"] .ed-n, [data-list="ck-ing"] .ed-n'); if(!inp) return;
  const txt=(e.clipboardData||window.clipboardData)?.getData("text")||"";
  const lines=txt.split(/\r?\n/).map(s=>s.trim()).filter(Boolean); if(lines.length<2) return;
  e.preventDefault();
  const name=inp.closest("[data-list]").dataset.list, arr=ED_LISTS[name].arr(), i=edRowIndex(inp);
  const parsed=parseRecipeText("Ingrédients\n"+lines.join("\n"),"").ing; if(!parsed.length) return;
  const rows = name==="sh-ing" ? parsed.map(x=>{ const [q,u]=x.qn?toShakieUnit(x.qn,x.u):[1,""]; return {q,u,n:shakieIngName(x,u)}; }) : parsed.map(x=>({item:x.item,q:x.q}));
  const cur=arr[i], curEmpty=!(cur.n||cur.item||"").trim();
  arr.splice(i, curEmpty?1:0, ...rows);
  edListRedraw(name); toast(`${plural(rows.length,"ingrédient")} ajoutés`);
});

/* ==================== Shakie : créer / modifier ==================== */
function newDraft(){ return {nom:"",emoji:"🥤",emojiAuto:true,desc:"",tip:"",t:"cremeux",tAuto:true,tags:[],tagsAuto:true,
  ing:[{q:1,u:"",n:""},{q:150,u:"ml",n:""},{q:4,u:"",n:"glaçons"}]}; }
function draftIng(d){ return d.ing.filter(x=>x.n.trim()).map(x=>[x.q||1,x.u,x.n.trim(),guessLayer(x.n,x.u)]); }
let ED_NAMES=null; // noms d'ingrédients connus (suggestions)
function shIngRow(x,i){
  return `<div class="ed-line ed-ing-sh" data-row="${i}">
    <button type="button" class="ed-grip" aria-label="Déplacer la ligne ${i+1}" title="Glisser pour déplacer">${ED_GRIP}</button>
    <input class="ed-n" data-input="draftRow" data-k="n" list="ingList" value="${esc(x.n)}" placeholder="Ingrédient" aria-label="Ingrédient" autocomplete="off">
    <input class="ed-q" data-input="draftRow" data-k="q" inputmode="decimal" value="${edQty(x.q)}" aria-label="Quantité" autocomplete="off">
    <span class="ed-select ed-u"><select data-input="draftRow" data-k="u" aria-label="Unité">${UNITS.map(u=>`<option value="${u}" ${u===x.u?"selected":""}>${u||"pièce"}</option>`).join("")}</select>${icon("chevron-down",{size:14})}</span>
    <button type="button" class="ed-del" data-act="edDel" aria-label="Retirer cet ingrédient">${icon("close",{size:18})}</button></div>`;
}
function viewCreate(){
  const d=state.draft, editing=!!d.id, r=editing && R.find(x=>x.id===d.id);
  ED_NAMES = ED_NAMES || [...new Set(R.flatMap(r=>r.ing.map(i=>i[2])))].sort((a,b)=>a.localeCompare(b,"fr"));
  const allTags=[...new Set(R.flatMap(r=>r.tags))].filter(t=>t!=="perso");
  return `
  ${UI.largeTitle(editing?"Modifier le shakie":"Nouveau shakie")}
  ${edImportBanner(d.imp, true)}
  ${r && !r.custom ? `<p class="ed-note">${icon("info",{size:16})}<span>Recette d'origine : tes changements sont gardés à part. Tu pourras toujours revenir à la version d'origine.</span></p>`:""}
  <div class="ed-hero">
    <div class="ed-scene" id="edScene"><div class="cupwrap" id="pcup"></div></div>
    <div class="ed-hero-side">
      <label class="ed-title-field"><span class="ed-sr">Nom du shakie</span>
        <input class="ed-title-in recipe-title" data-input="draftField" data-f="nom" value="${esc(d.nom)}" placeholder="Nom du shakie" maxlength="40" autocomplete="off"></label>
      ${edError("err-name")}
      <p class="ed-meta" id="edMeta"></p>
    </div>
  </div>
  ${edGroup(`Ingrédients`, `<div class="ed-list" data-list="sh-ing">${d.ing.map(shIngRow).join("")}</div>
      <button type="button" class="ed-addrow" data-act="edAdd" data-id="sh-ing">${icon("plus",{size:20})}<span>Ajouter un ingrédient</span></button>`,
    {aside:`<span class="ed-gnote">recette de base : 1 gobelet solo (≈ 650 ml)</span>`, foot:"La fiche calcule toute seule les quantités pour 3 personnes et pour le pichet 9 cups, et l'ordre de remplissage. Tu peux coller une liste entière dans un champ."})}
  ${edError("err-ing")}
  <datalist id="ingList">${ED_NAMES.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>
  <div id="dup" aria-live="polite"></div>
  ${edGroup("Consistance", `<div class="ed-pad"><div class="chips wrap ed-chips" id="txChips">
      ${UI.chip("Auto",{on:d.tAuto,act:"draftTx",id:"auto",icon:"sparkles"})}
      ${Object.entries(TX).map(([k,v])=>UI.chip(v.label,{on:!d.tAuto&&d.t===k,act:"draftTx",id:k})).join("")}</div>
      <p class="ed-hint" id="tAuto"></p></div>`)}
  ${edGroup("Goûts", `<div class="ed-pad"><div class="chips wrap ed-chips" id="tagChips">${allTags.map(t=>UI.chip(esc((window.RV&&RV.TAG_LABEL&&RV.TAG_LABEL[t])||t),{on:d.tags.includes(t),act:"tagToggle",id:t})).join("")}</div>
      <p class="ed-hint">${d.tagsAuto?"Choisis automatiquement d'après les ingrédients. Touche pour changer.":"Choisis par toi."}</p></div>`)}
  ${edGroup("Détails",
      edRow("Emoji", `<input id="ed-emoji" class="ed-emoji" data-input="draftField" data-f="emoji" value="${esc(d.emoji)}" maxlength="4" aria-label="Emoji">`, "ed-emoji")
    + `<div class="ed-row ed-row-full"><input data-input="draftField" data-f="desc" value="${esc(d.desc)}" placeholder="Description en une phrase (facultatif)" maxlength="90" aria-label="Description"></div>`
    + `<div class="ed-row ed-row-full"><input data-input="draftField" data-f="tip" value="${esc(d.tip)}" placeholder="Astuce (facultatif)" maxlength="120" aria-label="Astuce"></div>`
    + edSourceRow("draftField","src",d.src))}
  ${r && r.edited ? edGroup("", UI.row({title:"Revenir à la recette d'origine", lead:icon("undo"), act:"revert", id:r.id}), {cls:"ed-danger-group"}) : ""}
  ${editing && r && r.custom ? edGroup("", UI.row({title:"Supprimer ce shakie", lead:icon("trash"), act:"del", id:r.id}), {cls:"ed-danger-group"}) : ""}
  ${UI.actionBar(UI.button("Annuler",{act:"edCancel",variant:"secondary"}) + UI.button("Enregistrer",{act:"saveRecipe",variant:"accent",icon:"check"}))}`;
}
let lastPrev="";
function updateDraftUI(){
  const d=state.draft; if(!d) return;
  const ing=draftIng(d), an=analyse(ing);
  if(d.tAuto) d.t=an.t;
  if(d.emojiAuto){ d.emoji=an.emoji; const e=$("#ed-emoji"); if(e && document.activeElement!==e) e.value=d.emoji; }
  if(d.tagsAuto) d.tags=an.tags;
  d.c=an.c;
  const base=BASES[baseOf({custom:true,ing})];
  const meta=$("#edMeta"); if(meta) meta.innerHTML=`${esc(TX[d.t].label)}${base?` · ${esc(base.label)}`:""} · ${plural(ing.length,"ingrédient")}`;
  const ta=$("#tAuto"); if(ta) ta.textContent = d.tAuto ? `Détectée d'après les ingrédients : ${TX[d.t].label.toLowerCase()}.` : "Choisie par toi.";
  $$('#txChips .chip').forEach(b=>{ const on=b.dataset.id==="auto"?d.tAuto:(!d.tAuto&&b.dataset.id===d.t); b.classList.toggle("on",on); b.setAttribute("aria-pressed",on); });
  $$('#tagChips .chip').forEach(b=>{ const on=d.tags.includes(b.dataset.id); b.classList.toggle("on",on); b.setAttribute("aria-pressed",on); });
  const sc=$("#edScene"); if(sc){ sc.style.setProperty("--c0",d.c[0]); sc.style.setProperty("--c1",d.c[1]); }
  const sig=d.t+d.c.join(); const pc=$("#pcup");
  if(pc && sig!==lastPrev){ lastPrev=sig; pc.innerHTML=cupSVG({id:"prev",nom:d.nom||"ma recette",t:d.t,c:d.c}); }
  const sim=findSimilar(ing,d.id), box=$("#dup");
  if(box) box.innerHTML = !sim ? "" : sim.j>=.999
    ? `<div class="ed-dup same">${icon("alert",{size:18})}<span><b>Ce shakie existe déjà.</b> ${esc(sim.r.emoji)} ${esc(sim.r.nom)} a exactement les mêmes ingrédients.</span>${UI.button("Voir",{act:"edPeek",id:sim.r.id,variant:"secondary",size:"sm"})}</div>`
    : `<div class="ed-dup near">${icon("info",{size:18})}<span>Ressemble à ${esc(sim.r.emoji)} <b>${esc(sim.r.nom)}</b> (${Math.round(sim.j*100)} % d'ingrédients en commun).</span>${UI.button("Voir",{act:"edPeek",id:sim.r.id,variant:"secondary",size:"sm"})}</div>`;
}
// aperçu d'un doublon sans quitter l'éditeur
ACTIONS.edPeek = el => {
  const r=R.find(x=>x.id===el.dataset.id); if(!r) return;
  openSheet(`<div class="ed-peek"><div class="ed-peek-cup">${cupSVG(r,false)}</div><div><p class="ed-peek-name recipe-title">${esc(r.emoji)} ${esc(r.nom)}</p><p class="muted">${esc(TX[r.t].label)} · ${esc(r.desc)}</p></div></div>
    <ul class="ed-peek-ing">${r.ing.map(([q,u,n])=>`<li><span class="q">${qty(q,u,1)}</span> ${esc(ingName(n,qty(q,u,1),u))}</li>`).join("")}</ul>
    <div class="ed-confirm-btns ed-peek-btns">${UI.button("Continuer ma recette",{act:"sheetClose",variant:"primary",full:true})}${UI.button("Ouvrir cette fiche",{act:"edPeekOpen",id:r.id,variant:"secondary",full:true})}</div>`, {title:"Recette proche", cls:"ed-peeksheet"});
};
ACTIONS.edPeekOpen = el => { const id=el.dataset.id; UI.closeSheet(); setTimeout(()=>edLeave(()=>{ goBack(); open(id); }), 280); };
function saveRecipe(){
  const d=state.draft, ing=draftIng(d);
  if(!d.nom.trim()) return edFail("err-name","Donne un nom à ton shakie.",".ed-title-in");
  if(ing.length<2) return edFail("err-ing","Ajoute au moins 2 ingrédients.",'[data-list="sh-ing"] .ed-n');
  const sim=findSimilar(ing,d.id);
  if(sim && sim.j>=.999 && !d._dupOk){
    return edConfirm({title:"Ce shakie existe déjà", text:`« ${esc(sim.r.nom)} » a exactement les mêmes ingrédients. L'enregistrer quand même ?`,
      ok:"Enregistrer quand même", onOk:()=>{ d._dupOk=true; saveRecipe(); }});
  }
  const an=analyse(ing), cl=edClean;
  const prev=d.id && R.find(x=>x.id===d.id), builtin=!!(prev && !prev.custom);
  const r={id:d.id||"perso-"+Date.now().toString(36), nom:cl(d.nom), emoji:edEmoji(d.emoji)||an.emoji, c:an.c, t:d.t,
    tags:d.tags.length?d.tags:["perso"], desc:cl(d.desc)||"Ma recette maison.", ing:ing.map(([q,u,n,l])=>[q,u,cl(n),l]),
    tip:cl(d.tip)||"Recette maison : ajuste les quantités à ton goût.", src:cl(d.src)||undefined, custom:!builtin};
  const i=R.findIndex(x=>x.id===r.id);
  if(builtin){ // recette d'origine modifiée : enregistrée à part, l'original reste disponible
    if(!SH_ORIG[r.id]) SH_ORIG[r.id]=prev;
    const e=store.get("shedits",{}); e[r.id]={...r}; store.set("shedits",e); r.edited=true; R[i]=r;
  } else { if(i>=0) R[i]=r; else R.push(r); saveCustom(); }
  delete NEED[r.id]; ED_NAMES=null;
  state.draft=null; if(!builtin) state.filter="perso";
  finishEdit(r.id);
  toast("Shakie enregistré");
}
function editRecipe(id){
  const r=R.find(x=>x.id===id); if(!r) return;
  state.draft={id, nom:r.nom, emoji:r.emoji, emojiAuto:false, desc:r.desc, tip:r.tip, t:r.t, tAuto:false, tags:[...r.tags], tagsAuto:false,
    ing:r.ing.map(([q,u,n])=>({q,u,n})), src:r.src};
  push("create");
}
function deleteRecipe(id){
  const r=R.find(x=>x.id===id); if(!r) return;
  edConfirm({title:"Supprimer ce shakie ?", text:`« ${esc(r.nom)} » sera supprimé définitivement de tes recettes.`, ok:"Supprimer", danger:true, onOk:()=>{
    R.splice(R.indexOf(r),1); favs.delete(id); store.set("favs",[...favs]);
    state.pick=state.pick.filter(x=>x!==id); store.set("pick",state.pick);
    if(state.randomId===id) state.randomId=null;
    saveCustom(); edDrop(); go("recipes"); toast("Shakie supprimé");
  }});
}
defineView("create", {
  sub:true, backLabel:"Retour", largeTitle:true,
  title: () => state.draft?.id ? "Modifier le shakie" : "Nouveau shakie",
  render: () => { if(!state.draft) state.draft=newDraft(); return viewCreate(); },
  mount: () => { lastPrev=""; updateDraftUI(); const d=state.draft; if(d._snap===undefined) d._snap = d.imp ? "" : edSig(d); },
});
ACTIONS.newRecipe = () => { state.draft=newDraft(); push("create"); };
ACTIONS.draftField = el => { const d=state.draft, f=el.dataset.f||el.dataset.k; d[f]=el.value; if(f==="emoji") d.emojiAuto=!el.value.trim();
  if(f==="nom") $$(".ed-err").forEach(e=>e.hidden=true);
  if(f==="src") edSrcSync(el);
  updateDraftUI(); };
ACTIONS.draftRow = el => { const x=state.draft.ing[edRowIndex(el)], k=el.dataset.k;
  x[k] = k==="q" ? edNumIn(el.value) : el.value; if(k==="n") $$(".ed-err").forEach(e=>e.hidden=true); updateDraftUI(); };
ACTIONS.draftTx = el => { const d=state.draft, k=el.dataset.id; if(k==="auto") d.tAuto=true; else { d.tAuto=false; d.t=k; } updateDraftUI(); };
ACTIONS.tagToggle = el => { const d=state.draft, g=el.dataset.id; d.tagsAuto=false; d.tags=d.tags.includes(g)?d.tags.filter(x=>x!==g):[...d.tags,g];
  const h=el.closest(".ed-pad")?.querySelector(".ed-hint"); if(h) h.textContent="Choisis par toi."; updateDraftUI(); };
ACTIONS.saveRecipe = () => saveRecipe();
ACTIONS.edit = el => editRecipe(el.dataset.id);
ACTIONS.del = el => deleteRecipe(el.dataset.id);
ACTIONS.revert = el => { const id=el.dataset.id, fromEditor=state.view==="create";
  edConfirm({title:"Revenir à la recette d'origine ?", text:"Tes modifications de ce shakie seront effacées.", ok:"Revenir à l'origine", danger:true, onOk:()=>{
    revertShakie(id); if(fromEditor){ state.draft=null; finishEdit(id); } toast("Recette d'origine rétablie"); }}); };

/* ==================== Plat : créer / modifier ==================== */
const GRP_TY = {plat:"Meal", snack:"Snack", sucre:"Dessert", boulangerie:"Dessert", patisserie:"Dessert", accomp:"Side", sauce:"Sauce"};
const GRP_CA = {plat:"Copieux", snack:"Fast Food", sucre:"Pâtisserie", boulangerie:"Boulangerie", patisserie:"Pâtisserie", accomp:"Healthy", sauce:"Healthy"};
const COOK_MODES = ["Four","Poêle & gril","Wok","Casserole","Mijoté","Vapeur","Friture","Sans cuisson","Mixeur"];
function ckNewDraft(){ return {n:"", grp:"plat", cu:"Français", di:"Rapide/Facile", p:15, c:20, m:"Poêle & gril", mr:"", op:false,
  i:[{item:"",q:""},{item:"",q:""},{item:"",q:""}], s:[""], src:"", photo:""}; }
function ckEditRecipe(id){
  const r=ckGet(id); if(!r) return;
  state.ckdraft={id, n:r.n, grp:r.grp, cu:r.cu, di:r.di, p:r.p, c:r.cook, m:COOK_MODES.includes(r.m)?r.m:"Poêle & gril", mr:r.mr===r.m?"":(r.mr||""), op:!!r.op,
    i:r.i.map(([item,q])=>({item,q})), s:[...r.s], src:r.src||"", photo:r.photo||"", builtin:!r.custom, nophoto:r.nophoto?1:undefined};
  push("ckedit");
}
// recette « décorée » pour l'aperçu (mêmes règles que ckData : emoji, couleurs, type d'illustration)
function ckPreviewRec(d){
  const ty=GRP_TY[d.grp]||"Meal", n=d.n||"", ingTxt=d.i.map(x=>x.item).join(" ");
  const emoji=(CK_EMO.find(([re])=>re.test(n))||[0,CK_TYPES[ty]?.icon||"🍽️"])[1];
  const c=(CK_FOOD.find(([re])=>re.test(n))||CK_FOOD.find(([re])=>re.test(ingTxt))||[0,null])[1] || (CK_CUISINES[d.cu]||CK_CUISINES.Autre).c;
  const kind = /soupe|velout|ramen|ph[ởo]\b|laksa|bouillon|congee|pozole|miso|tom yum|tom kha|minestrone|gaspacho|gazpacho|bouillabaisse|borscht/i.test(n) ? "soupe"
    : ty==="Sauce" ? "bocal"
    : ty==="Dessert" ? (/mousse|cr[eè]me|panna|pudding|riz au lait|sago|tiramisu|sorbet|glace|verrine|chia|mochi/i.test(n) ? "coupe" : "dessert")
    : ty==="Snack" ? (/gyoza|wonton|dim sum|siu mai|bao|dumpling/i.test(n) ? "vapeur" : "planche") : "assiette";
  const cls=ckClassify({n:n||"Plat", i:d.i.filter(x=>x.item.trim()).map(x=>[x.item,x.q]), ty, grpSel:d.grp});
  return {id:d.id||"ckprev", n, cu:d.cu, ty, emoji, c, kind, ...cls, cook:+d.c||0, p:+d.p||0};
}
let ckLastPrev="", ED_CKNAMES=null;
function ckIngRow(x,i){
  return `<div class="ed-line ed-ing-ck" data-row="${i}">
    <button type="button" class="ed-grip" aria-label="Déplacer la ligne ${i+1}" title="Glisser pour déplacer">${ED_GRIP}</button>
    <input class="ed-q" data-input="ckRow" data-k="q" value="${esc(x.q)}" placeholder="200 g" aria-label="Quantité" autocomplete="off">
    <input class="ed-n" data-input="ckRow" data-k="item" list="ckIngList" value="${esc(x.item)}" placeholder="Ingrédient" aria-label="Ingrédient" autocomplete="off">
    <button type="button" class="ed-del" data-act="edDel" aria-label="Retirer cet ingrédient">${icon("close",{size:18})}</button></div>`;
}
function ckStepRow(x,i){
  return `<div class="ed-line ed-step" data-row="${i}">
    <button type="button" class="ed-grip ed-stepnum" aria-label="Déplacer l'étape ${i+1}" title="Glisser pour déplacer"><b>${i+1}</b></button>
    <textarea data-input="ckStep" rows="2" placeholder="Décris l'étape…" aria-label="Étape ${i+1}">${esc(x)}</textarea>
    <button type="button" class="ed-del" data-act="edDel" aria-label="Retirer cette étape">${icon("close",{size:18})}</button></div>`;
}
function ckNudger(key, val, label){
  return `<div class="ed-nudge"><button type="button" class="iconbtn iconbtn-sm" data-act="ckNudge" data-id="${key}:-5" aria-label="${label} : moins 5 minutes">${icon("minus",{size:18})}</button>
    <label class="ed-nudge-val"><input id="ed-${key}" data-input="ckField" data-ck="${key}" inputmode="numeric" value="${esc(val)}" aria-label="${label} en minutes"><span>min</span></label>
    <button type="button" class="iconbtn iconbtn-sm" data-act="ckNudge" data-id="${key}:5" aria-label="${label} : plus 5 minutes">${icon("plus",{size:18})}</button></div>`;
}
function ckSceneInner(d){
  const ph=d.photo || (d.id && ckPhoto({id:d.id}));
  const btns = `<div class="ed-photo-btns">
      <label class="btn btn-secondary btn-sm ed-photo-btn">${icon("camera",{size:18})}<span>${ph?"Changer la photo":"Ajouter une photo"}</span><input type="file" accept="image/*" data-change="ckPhoto" hidden></label>
      ${d.photo?UI.button("",{act:"ckDelPhoto",variant:"secondary",size:"sm",icon:"trash",cls:"ed-photo-del",attrs:'aria-label="Retirer ma photo"'}):""}</div>`;
  return ph
    ? `<img class="ed-photo" src="${ph}" alt="">${d.photo?`<span class="ed-photo-tag">Ta photo</span>`:""}${btns}`
    : `<div class="cupwrap ed-plate" id="pplate"></div>${btns}`;
}
function ckEditorView(){
  const d=state.ckdraft, editing=!!d.id, r=editing && ckGet(d.id);
  if(!ED_CKNAMES){ const cnt={}; ckData().forEach(x=>x.i.forEach(([it])=>{ const k=it.trim(); if(k.length<40) cnt[k]=(cnt[k]||0)+1; }));
    ED_CKNAMES=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,400).map(x=>x[0]).sort((a,b)=>a.localeCompare(b,"fr")); }
  return `
  ${UI.largeTitle(editing?"Modifier le plat":"Nouveau plat")}
  ${edImportBanner(d.imp)}
  ${d.builtin?`<p class="ed-note">${icon("info",{size:16})}<span>Recette d'origine : tes changements sont gardés à part. Tu pourras toujours revenir à la version d'origine.</span></p>`:""}
  <div class="ed-hero">
    <div class="ed-scene ed-scene-ck" id="edScene">${ckSceneInner(d)}</div>
    <div class="ed-hero-side">
      <label class="ed-title-field"><span class="ed-sr">Nom du plat</span>
        <input class="ed-title-in recipe-title" data-input="ckField" data-ck="n" value="${esc(d.n)}" placeholder="Nom du plat" maxlength="80" autocomplete="off"></label>
      ${edError("err-name")}
      <p class="ed-meta" id="edMeta"></p>
    </div>
  </div>
  ${edGroup("En bref",
      edRow("Type", edSelect("ed-grp","ckField","grp",Object.entries(CK_GROUPS).map(([k,g])=>[k,g[0]]),d.grp), "ed-grp")
    + edRow("Cuisine", edSelect("ed-cu","ckField","cu",Object.keys(CK_CUISINES).map(c=>[c,c]),d.cu), "ed-cu")
    + `<div class="ed-row ed-row-seg"><span class="ed-row-lab">Difficulté</span>${UI.segmented(Object.entries(CK_DIFF).map(([k,v])=>[k,v.label]), d.di, "ckDiff", {label:"Difficulté", cls:"ed-seg"})}</div>`
    + edRow("Préparation", ckNudger("p", d.p, "Préparation"), "ed-p")
    + edRow("Cuisson", ckNudger("c", d.c, "Cuisson"), "ed-c")
    + edRow("Mode de cuisson", edSelect("ed-m","ckField","m",COOK_MODES.map(m=>[m,m]),d.m), "ed-m")
    + `<div class="ed-row ed-row-full"><input data-input="ckField" data-ck="mr" value="${esc(d.mr)}" placeholder="Précision : four 180 °C, cocotte, one pot… (facultatif)" aria-label="Précision sur la cuisson"></div>`)}
  ${edGroup("Ingrédients", `<div class="ed-list" data-list="ck-ing">${d.i.map(ckIngRow).join("")}</div>
      <button type="button" class="ed-addrow" data-act="edAdd" data-id="ck-ing">${icon("plus",{size:20})}<span>Ajouter un ingrédient</span></button>`,
    {foot:"Tu peux coller une liste entière dans un champ : une ligne par ingrédient."})}
  ${edError("err-ing")}
  <datalist id="ckIngList">${ED_CKNAMES.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>
  ${edGroup("Étapes", `<div class="ed-list" data-list="ck-step">${d.s.map(ckStepRow).join("")}</div>
      <button type="button" class="ed-addrow" data-act="edAdd" data-id="ck-step">${icon("plus",{size:20})}<span>Ajouter une étape</span></button>`,
    {foot:"Glisse le numéro d'une étape pour la déplacer."})}
  ${edGroup("Source", edSourceRow("ckField","src",d.src))}
  ${r && r.edited ? edGroup("", UI.row({title:"Revenir à la recette d'origine", lead:icon("undo"), act:"ckrevert", id:r.id}), {cls:"ed-danger-group"}) : ""}
  ${editing && r && r.custom ? edGroup("", UI.row({title:"Supprimer ce plat", lead:icon("trash"), act:"ckdel", id:r.id}), {cls:"ed-danger-group"}) : ""}
  ${edError("err-save")}
  ${UI.actionBar(UI.button("Annuler",{act:"edCancel",variant:"secondary"}) + UI.button("Enregistrer",{act:"ckSave",variant:"accent",icon:"check"}))}`;
}
function ckUpdateUI(){
  const d=state.ckdraft; if(!d) return;
  const pr=ckPreviewRec(d), n=d.i.filter(x=>x.item.trim()).length, steps=d.s.filter(s=>s.trim()).length;
  const meta=$("#edMeta"); if(meta) meta.innerHTML=`${esc(CK_GROUPS[d.grp][2])} · ${ckTime((+d.p||0)+(+d.c||0))} · ${plural(n,"ingrédient")}${steps?` · ${plural(steps,"étape")}`:""}`;
  const sc=$("#edScene"); if(sc){ sc.style.setProperty("--c0",pr.c[0]); sc.style.setProperty("--c1",pr.c[1]); }
  const pp=$("#pplate"), sig=[pr.kind,pr.emoji,pr.c.join(),d.cu].join("|");
  if(pp && sig!==ckLastPrev){ ckLastPrev=sig; pp.innerHTML=plateSVG(pr); }
}
function ckFam(m){ return COOK_MODES.includes(m)?m:"Autre"; }
function ckSaveDraft(){
  const d=state.ckdraft, cl=edClean;
  if(!cl(d.n)) return edFail("err-name","Donne un nom au plat.",".ed-title-in");
  const i=d.i.filter(x=>cl(x.item)).map(x=>[cl(x.item), cl(x.q)||"au goût"]);
  if(i.length<1) return edFail("err-ing","Ajoute au moins un ingrédient.",'[data-list="ck-ing"] .ed-n');
  const s=d.s.map(cl).filter(Boolean);
  const raw={id:d.id||"ckperso-"+Date.now().toString(36), n:cl(d.n), ty:GRP_TY[d.grp], ca:GRP_CA[d.grp], grpSel:d.grp, cu:d.cu, di:d.di,
    p:+d.p||0, c:+d.c||0, mr:cl(d.mr)||d.m, m:ckFam(d.m), op:/one.?pot/i.test(d.mr)?1:0, i, s:s.length?s:["Voir la vidéo ou ajoute les étapes."],
    src:cl(d.src)||undefined, photo:d.photo||undefined, nophoto:d.nophoto&&!d.photo?1:undefined};
  try{
    if(d.builtin){ const e=store.get("ckedits",{}); e[raw.id]=raw; localStorage.setItem("ckedits",JSON.stringify(e)); }
    else { const c=store.get("ckcustom",[]); const k=c.findIndex(x=>x.id===raw.id); if(k>=0) c[k]=raw; else c.push(raw); localStorage.setItem("ckcustom",JSON.stringify(c)); }
  }catch(e){ return edFail("err-save","La mémoire de l'app est pleine : essaie avec une photo plus petite, ou sans photo."); }
  CKD=null; ED_CKNAMES=null; state.ckdraft=null;
  finishEdit(raw.id);
  toast("Plat enregistré");
}
function ckDeleteRecipe(id){
  const r=ckGet(id); if(!r) return;
  edConfirm({title:"Supprimer ce plat ?", text:`« ${esc(r.n)} » sera supprimé définitivement de tes recettes.`, ok:"Supprimer", danger:true, onOk:()=>{
    store.set("ckcustom", store.get("ckcustom",[]).filter(x=>x.id!==id)); favs.delete(id); store.set("favs",[...favs]);
    state.ckPick=(state.ckPick||[]).filter(x=>x!==id); store.set("ckpick",state.ckPick);
    if(state.ckRandom===id) state.ckRandom=null; CKD=null; edDrop(); go("recipes"); toast("Plat supprimé");
  }});
}
function ckRevert(id){ const e=store.get("ckedits",{}); delete e[id]; store.set("ckedits",e); CKD=null; }
// photo choisie dans la galerie : réduite à 800 px pour tenir dans la mémoire de l'app
function ckLoadPhoto(file){
  const img=new Image(), url=URL.createObjectURL(file);
  img.onload=()=>{ const k=Math.min(1,800/Math.max(img.width,img.height)), c=document.createElement("canvas");
    c.width=Math.round(img.width*k); c.height=Math.round(img.height*k); c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    URL.revokeObjectURL(url); if(!state.ckdraft) return;
    state.ckdraft.photo=c.toDataURL("image/jpeg",.72); ckRedrawScene(); };
  img.onerror=()=>{ URL.revokeObjectURL(url); toast("Impossible de lire cette image"); };
  img.src=url;
}
function ckRedrawScene(){ const sc=$("#edScene"); if(!sc) return; ckLastPrev=""; sc.innerHTML=ckSceneInner(state.ckdraft); ckUpdateUI(); }
defineView("ckedit", {
  sub:true, backLabel:"Retour", largeTitle:true,
  title: () => state.ckdraft?.id ? "Modifier le plat" : "Nouveau plat",
  render: () => { if(!state.ckdraft) state.ckdraft=ckNewDraft(); return ckEditorView(); },
  mount: () => { ckLastPrev=""; app.querySelectorAll(".ed-step textarea").forEach(edAutogrow); ckUpdateUI();
    const d=state.ckdraft; if(d._snap===undefined) d._snap = d.imp ? "" : edSig(d); },
});
ACTIONS.ckNew = () => { state.ckdraft=ckNewDraft(); push("ckedit"); };
ACTIONS.ckedit = el => ckEditRecipe(el.dataset.id);
ACTIONS.ckdel = el => ckDeleteRecipe(el.dataset.id);
ACTIONS.ckrevert = el => { const id=el.dataset.id, fromEditor=state.view==="ckedit";
  edConfirm({title:"Revenir à la recette d'origine ?", text:"Tes modifications de ce plat seront effacées.", ok:"Revenir à l'origine", danger:true, onOk:()=>{
    ckRevert(id); if(fromEditor){ state.ckdraft=null; finishEdit(id); } else render(); toast("Recette d'origine rétablie"); }}); };
ACTIONS.ckField = el => { const d=state.ckdraft, k=el.dataset.ck||el.dataset.k; d[k]=el.value;
  if(k==="n") $$(".ed-err").forEach(e=>e.hidden=true);
  if(k==="p"||k==="c") d[k]=el.value.replace(/\D/g,"");
  if(k==="src") edSrcSync(el);
  ckUpdateUI(); };
ACTIONS.ckRow = el => { state.ckdraft.i[edRowIndex(el)][el.dataset.k]=el.value; ckUpdateUI(); };
ACTIONS.ckStep = el => { state.ckdraft.s[edRowIndex(el)]=el.value; edAutogrow(el); ckUpdateUI(); };
ACTIONS.ckDiff = el => { state.ckdraft.di=el.dataset.id; el.parentElement.querySelectorAll("button").forEach(b=>{ const on=b===el; b.classList.toggle("on",on); b.setAttribute("aria-selected",on); }); };
ACTIONS.ckNudge = el => { const [k,dv]=el.dataset.id.split(":"), d=state.ckdraft; d[k]=Math.max(0,(+d[k]||0)+(+dv)); const inp=$("#ed-"+k); if(inp) inp.value=d[k]; ckUpdateUI(); };
ACTIONS.ckDelPhoto = () => { const d=state.ckdraft, old=d.photo; d.photo=""; ckRedrawScene();
  toast("Photo retirée", {action:"Annuler", onAction:()=>{ if(state.ckdraft===d){ d.photo=old; ckRedrawScene(); } }}); };
ACTIONS.ckPhoto = el => { if(el.files && el.files[0]) ckLoadPhoto(el.files[0]); };
ACTIONS.ckSave = () => ckSaveDraft();

/* ==================== Importer : un seul écran d'aperçu pour toutes les sources ==================== */
const IMP_PLATFORMS = ["TikTok","Instagram","Facebook","YouTube"];
function impNew(src=""){ return {src, url:"", text:"", title:"", platform:"", target:null, busy:false, msg:"", read:false, needDesc:false}; }
// le champ unique contient un lien, un texte, ou les deux (partage depuis une appli)
function impSplit(im){
  const s=im.src||"", m=s.match(/https?:\/\/[^\s"'<>]+/);
  const url=m?m[0].replace(/[).,;!?]+$/,""):"", rest=(m?s.replace(m[0]," "):s).trim();
  im.url=url;
  // avec un lien, le texte autour n'est gardé que s'il ressemble à une recette (pas « Regarde cette vidéo… »)
  if(!im.read) im.text = !url || (rest.includes("\n") && rest.length>80) || parseRecipeText(rest,"").found ? rest : "";
}
function impGuess(im, p){
  const t=(im.text+" "+(p.title||"")).toLowerCase();
  if(/smoothie|milk.?shake|\bshake\b|frapp[eé]|lassi|blender|ninja|mixeur|\bbowl\b.*(a[cç]a[iï]|fruit)/.test(t)) return "shakies";
  if(/four|po[eê]le|cuisson|mijot|casserole|faire revenir|saisir|feu (doux|moyen|vif)|oven|bake|fry|simmer|boil|\bcook|saut[eé]|pasta|p[âa]tes\b/.test(t)) return "chef";
  return state.univers==="chef" ? "chef" : "shakies";
}
function impPreview(im){
  const p=parseRecipeText(im.text, im.title||"");
  const target=im.target || impGuess(im,p), plat=im.platform || (im.url && platformOf(im.url));
  const hasText = !!im.text.trim();
  const src = im.url ? `<a class="ed-imp-src" href="${esc(im.url)}" target="_blank" rel="noopener">${icon("link",{size:16})}<span>${esc(plat||"Lien")} · ${esc(im.url.replace(/^https?:\/\/(www\.)?/,"").slice(0,42))}${im.url.length>50?"…":""}</span>${icon("external",{size:14})}</a>` : "";
  if(!hasText && !im.read) return {html: src ? `<div class="ed-imp-card">${src}</div>` : "", ready: im.url ? "read" : false, p, target};
  const ingList = p.ing.slice(0,8).map(x=>`<li><span class="q">${esc(x.q)}</span><span>${esc(x.item)}</span></li>`).join("");
  const body = !hasText
    ? `<p class="ed-hint">Sans la description, tu pourras quand même continuer : le nom et le lien seront remplis, tu ajouteras les ingrédients et les étapes à la main.</p>`
    : p.found
      ? `<p class="ed-imp-count">${plural(p.ing.length,"ingrédient")}${p.steps.length?` · ${plural(p.steps.length,"étape")}`:" · pas d'étapes"}</p>
         <ul class="ed-imp-ing">${ingList}${p.ing.length>8?`<li class="more">et ${p.ing.length-8} autres</li>`:""}</ul>`
      : `<div class="warn ed-banner-strong">${icon("alert",{size:18})}<span><b>Il n'y a pas de recette dans ${im.read?"la description de cette vidéo":"ce texte"}.</b> Tu peux continuer : le nom${im.url?" et le lien seront":" sera"} remplis, et tu ajouteras les ingrédients et les étapes à la main.</span></div>`;
  const html = `<div class="ed-imp-card">
    ${src}
    <p class="ed-imp-kicker">${p.found?"Ce que j'ai trouvé":"Aperçu"}</p>
    <p class="ed-imp-title recipe-title">${esc(p.title||"Recette importée")}</p>
    ${body}
    <p class="ed-imp-label">C'est…</p>
    ${UI.segmented([["shakies","Un shakie"],["chef","Un plat"]], target, "impTarget", {label:"Type de recette", cls:"ed-imp-seg"})}
    ${!im.target?`<p class="ed-hint">Deviné d'après le texte. Change si besoin.</p>`:""}
  </div>`;
  return {html, ready:"go", p, target};
}
function viewImport(){
  const im=state.imp||(state.imp=impNew());
  impSplit(im);
  const pv=impPreview(im), clip=impCanRead();
  return `
  ${UI.largeTitle("Importer", {sub:"Un lien TikTok, Instagram, Facebook ou YouTube, ou le texte d'une recette."})}
  <div class="ed-imp-field">
    <textarea id="impSrc" data-input="impSrc" rows="3" placeholder="Colle un lien ou une recette…" aria-label="Lien ou texte de la recette">${esc(im.src)}</textarea>
    <div class="ed-imp-tools">
      <span class="ed-imp-plats">${IMP_PLATFORMS.map(p=>`<span class="ed-plat${im.url&&platformOf(im.url)===p?" on":""}">${p}</span>`).join("")}</span>
      ${clip?UI.button("Coller",{act:"impPaste",variant:"secondary",size:"sm",icon:"copy"}):""}
      ${im.src?UI.iconButton("close","Effacer",{act:"impClear",cls:"iconbtn-sm"}):""}
    </div>
  </div>
  <div id="impClip" aria-live="polite">${impClipHTML()}</div>
  ${im.busy?`<div class="ed-imp-busy" role="status"><span class="ed-spin"></span>Lecture de la description…</div>`:""}
  ${im.msg?`<div class="warn">${icon("info",{size:18})}<span>${im.msg}</span></div>`:""}
  ${im.needDesc?`<label class="ed-imp-desc"><span>Description de la vidéo</span>
     <textarea id="impText" data-input="impText" rows="6" placeholder="Ouvre la vidéo, copie le texte sous la vidéo et colle-le ici…">${esc(im.read?im.text:"")}</textarea></label>`:""}
  <div id="impPrev" aria-live="polite">${pv.html}</div>
  ${!im.src && !im.busy ? `<div class="ed-imp-help">
      <p>${icon("info",{size:16})}<span>${hasNativeFetch()
        ? "L'app lit toute seule la description des vidéos TikTok et YouTube. Instagram et Facebook la cachent : copie-la sous la vidéo et colle-la ici."
        : "Depuis le navigateur, les plateformes bloquent souvent la lecture : colle aussi la description de la vidéo. L'app Android lit toute seule TikTok et YouTube."}</span></p>
      <p>${icon("share",{size:16})}<span>Dans TikTok, Instagram ou YouTube, touche « Partager » puis Shakies${hasNativeFetch()?"":" (app Android)"}.</span></p></div>`:""}
  ${UI.actionBar(UI.button("Annuler",{act:"back",variant:"secondary"}) + impMainButton(im, pv))}`;
}
function impMainButton(im, pv){
  if(pv.ready==="read") return UI.button(im.busy?"Lecture…":"Lire la description",{act:"impRead",variant:"accent",icon:"search",cls:"ed-imp-main",attrs:im.busy?"disabled":""});
  return UI.button("Continuer",{act:"impGo",variant:"accent",cls:"ed-imp-main",attrs:pv.ready?"":"disabled"});
}
// mise à jour légère (pendant la frappe) : aperçu et bouton principal seulement
let impT=0;
function impRefresh(){
  clearTimeout(impT);
  impT=setTimeout(()=>{ const im=state.imp; if(!im || state.view!=="import") return;
    impSplit(im); const pv=impPreview(im), box=$("#impPrev"); if(box) box.innerHTML=pv.html;
    const b=app.querySelector(".ed-imp-main"); if(b) b.outerHTML=impMainButton(im,pv);
    $$(".ed-plat").forEach(e=>e.classList.toggle("on", !!im.url && platformOf(im.url)===e.textContent)); }, 180);
}
async function impRead(){
  const im=state.imp; impSplit(im);
  if(!im.url){ im.msg="Colle d'abord le lien de la vidéo."; return render(); }
  im.busy=true; im.msg=""; render();
  const r=await readLink(im.url);
  if(state.imp!==im) return; // l'utilisateur est parti
  im.busy=false;
  if(r.error){ im.msg=r.error; return keepY(render); }
  im.platform=r.platform; im.title=r.title||""; im.read=true;
  if(r.text){ im.text=r.text; im.needDesc=false; }
  else {
    im.needDesc=true; im.text="";
    im.msg = r.partial ? `${r.platform} ne laisse lire que le titre (« ${esc(r.title)} »). Copie la description sous la vidéo et colle-la ci-dessous.`
      : /Instagram|Facebook/.test(r.platform) ? `${r.platform} ne laisse pas les applis lire la description. Copie-la sous la vidéo et colle-la ci-dessous.`
      : `Impossible de lire la description sur ${r.platform}${hasNativeFetch()?" (vidéo privée ou supprimée ?)":" depuis le navigateur"}. Copie-la sous la vidéo et colle-la ci-dessous.`;
  }
  keepY(render);
  if(im.needDesc) $("#impText")?.focus();
}
function impGo(){
  const im=state.imp; impSplit(im);
  const pv=impPreview(im), p=pv.p, target=pv.target, title=(p.title||"").replace(/\p{Extended_Pictographic}|\uFE0F/gu,"").replace(/\s+/g," ").trim() || "Recette importée";
  const imp={platform:im.platform||(im.url&&platformOf(im.url))||"", url:im.url, found:p.found, noDesc:!im.text.trim(), nIng:p.ing.length, nSteps:p.steps.length};
  const moved=state.univers!==target;
  state.univers=target; store.set("univers",target);
  if(moved) setTimeout(()=>toast(target==="chef"?"Rangé dans Foodies":"Rangé dans Shakies"), 350);
  if(target==="shakies"){
    const d=newDraft(); d.nom=title.slice(0,40); d.src=im.url; d.desc=imp.platform?`Recette trouvée sur ${imp.platform}.`:""; if(p.steps.length) d.tip=p.steps.join(" ").slice(0,120);
    if(p.found) d.ing=p.ing.map(x=>{ const [q,u]=x.qn?toShakieUnit(x.qn,x.u):[1,""]; return {q,u,n:shakieIngName(x,u).slice(0,60)}; });
    d.imp=imp; state.draft=d; push("create");
  } else {
    const d=ckNewDraft(); d.n=title.slice(0,80); d.src=im.url;
    if(p.found){ d.i=p.ing.map(x=>({item:x.item.slice(0,80),q:x.q}));
      if(p.steps.length) d.s=p.steps;
      else if(p.rest){ d.s=[p.rest.slice(0,1200)]; imp.rawStep=true; } } // pas d'étapes reconnues : le texte restant plutôt qu'une étape vide
    d.imp=imp; state.ckdraft=d; push("ckedit");
  }
}
defineView("import", {
  sub:true, backLabel:"Retour", largeTitle:true, title:"Importer",
  render: viewImport,
  mount: () => { const t=$("#impSrc"); if(t){ edAutogrow(t); if(!state.imp.src && !impClip) t.focus({preventScroll:true}); } const d=$("#impText"); if(d) edAutogrow(d);
    if(!state.imp.clipChecked){ state.imp.clipChecked=true; impCheckClip(); } },
});

/* ---------- presse-papiers : « Coller la description copiée ? » ----------
   À l'ouverture de l'import et au retour dans l'app sur cet écran, on PROPOSE (jamais de collage silencieux)
   le contenu du presse-papiers s'il ressemble à une recette ou à un lien TikTok / Instagram / Facebook / YouTube.
   APK : window.Android.readClipboard() (pont natif). Web : lecture auto seulement si la permission est déjà accordée ;
   sinon le bouton « Coller » lit le presse-papiers (geste de l'utilisateur) puis montre le même aperçu. */
let impClip=null, impClipSeen="";
const impNativeClip = () => !!(window.Android && typeof window.Android.readClipboard === "function");
const impCanRead = () => impNativeClip() || !!navigator.clipboard?.readText;
function impLooksUseful(t){
  t=String(t||"").trim(); if(t.length<4 || t.length>8000) return false;
  const u=(t.match(/https?:\/\/\S+/)||[""])[0];
  return (!!u && !!platformOf(u)) || parseRecipeText(t,"").found;
}
async function impReadClip(gesture){
  try{
    if(impNativeClip()) return String(window.Android.readClipboard()||"");
    if(!navigator.clipboard?.readText) return null;
    if(!gesture){ // sans geste : seulement si le navigateur a déjà donné la permission (pas de fenêtre surprise)
      const p=await navigator.permissions?.query({name:"clipboard-read"}).catch(()=>null);
      if(!p || p.state!=="granted") return null;
    }
    return await navigator.clipboard.readText();
  }catch(e){ return null; }
}
async function impCheckClip(){
  if(state.view!=="import" || !state.imp || state.imp.busy) return;
  const t=(await impReadClip(false)||"").trim();
  if(state.view!=="import" || !t || t===impClipSeen || !impLooksUseful(t)) return;
  const im=state.imp; if(t===im.src.trim() || t===im.text.trim()) return;
  impClip={text:t, manual:false}; impClipDraw();
}
function impClipHTML(){
  if(!impClip) return "";
  const t=impClip.text, isLink=/^https?:\/\/\S+$/.test(t), plat=isLink && platformOf(t), useful=impLooksUseful(t);
  const lines=t.split(/\r?\n/).map(s=>s.trim()).filter(Boolean), shown=lines.slice(0,3);
  return `<div class="ed-clip" role="region" aria-label="Presse-papiers">
    <div class="ed-clip-head">${icon("copy",{size:18})}<b>${isLink?`Coller le lien ${plat?esc(plat)+" ":""}copié ?`:"Coller la description copiée ?"}</b></div>
    <div class="ed-clip-prev">${shown.map(l=>`<p>${esc(l.length>90?l.slice(0,90)+"…":l)}</p>`).join("")}${lines.length>3?`<p class="more">+ ${plural(lines.length-3,"ligne")}</p>`:""}</div>
    ${!useful?`<p class="ed-hint">Ça ne ressemble pas à une recette, mais tu peux le coller quand même.</p>`:""}
    <div class="ed-clip-btns">${UI.button("Ignorer",{act:"impClipNo",variant:"ghost",size:"sm"})}${UI.button("Coller",{act:"impClipYes",variant:"accent",size:"sm",icon:"check"})}</div></div>`;
}
function impClipDraw(){ const box=$("#impClip"); if(box) box.innerHTML=impClipHTML(); }
ACTIONS.impClipYes = () => {
  const c=impClip; if(!c) return; impClip=null; impClipSeen=c.text;
  const im=state.imp, isLink=/^https?:\/\/\S+$/.test(c.text);
  if(im.needDesc && !isLink){ im.text=c.text; keepY(render); return; } // description de la vidéo déjà lue en lien
  state.imp=impNew(c.text); state.imp.clipChecked=true; keepY(render);
  impSplit(state.imp); if(state.imp.url && !state.imp.text) impRead();
};
ACTIONS.impClipNo = () => { if(impClip) impClipSeen=impClip.text; impClip=null; impClipDraw(); };
// retour dans l'app (après avoir copié la description dans TikTok / Instagram…)
document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible" && state.view==="import") setTimeout(impCheckClip, 250); });
window.addEventListener("focus", ()=>{ if(state.view==="import" && impNativeClip()) impCheckClip(); });
ACTIONS.impOpen = () => { state.imp=impNew(); impClip=null; push("import"); };
ACTIONS.impSrc = el => { const im=state.imp; const hadUrl=im.url;
  im.src=el.value; edAutogrow(el);
  impSplit(im);
  if(im.url!==hadUrl){ im.read=false; im.needDesc=false; im.msg=""; im.title=""; im.platform=""; keepY(render); const t=$("#impSrc"); if(t){ t.focus(); t.setSelectionRange(t.value.length,t.value.length); } return; }
  impRefresh(); };
ACTIONS.impText = el => { state.imp.text=el.value; edAutogrow(el); impRefresh(); };
ACTIONS.impTarget = el => { state.imp.target=el.dataset.id; impRefresh(); };
// bouton « Coller » : lecture après un geste, puis le même aperçu à confirmer
ACTIONS.impPaste = async () => {
  const t=await impReadClip(true);
  if(t==null){ toast("Colle avec un appui long dans le champ"); $("#impSrc")?.focus(); return; }
  if(!t.trim()) return toast("Le presse-papiers est vide");
  impClip={text:t.trim(), manual:true}; impClipDraw();
};
ACTIONS.impClear = () => { state.imp=impNew(); state.imp.clipChecked=true; impClip=null; render(); $("#impSrc")?.focus(); };
ACTIONS.impRead = () => impRead();
ACTIONS.impGo = () => impGo();
// texte partagé vers l'app depuis TikTok / Instagram / YouTube (APK) : on ouvre l'import et on lit le lien
// partage vers l'app (APK) : on demande d'abord « nouvelle recette » ou « remplacer une recette »
window.onSharedText = txt => shareChoice(String(txt||""));
function impFromShare(txt){
  const go2 = () => {
    state.imp=impNew(String(txt||"")); impClip=null; impClipSeen=String(txt||"").trim();
    if(state.view==="import") render(); else push("import");
    impSplit(state.imp); if(state.imp.url && !state.imp.text) impRead();
  };
  edDraft() ? edLeave(go2) : go2();
}

/* ==================== Import : lecture d'un lien et analyse du texte ==================== */
function platformOf(url){
  if(/tiktok\.com/i.test(url)) return "TikTok"; if(/instagram\.com/i.test(url)) return "Instagram";
  if(/facebook\.com|fb\.watch/i.test(url)) return "Facebook"; if(/youtube\.com|youtu\.be/i.test(url)) return "YouTube";
  return null;
}
const decodeHtml = s => { const t=document.createElement("textarea"); t.innerHTML=s; return t.value; };
const hasNativeFetch = () => !!(window.Android && typeof window.Android.fetchUrl === "function");
function nativeFetch(url){
  return new Promise(res=>{ const cb="__nf"+Date.now(); let done=false;
    window[cb]=html=>{ if(done) return; done=true; delete window[cb]; res(html); };
    try{ window.Android.fetchUrl(url, cb); }catch(e){ done=true; delete window[cb]; res(null); }
    setTimeout(()=>{ if(!done){ done=true; res(null); } },20000); });
}
// description depuis le HTML d'une page (lu par l'app Android, sans les blocages du navigateur)
function descFromHtml(html, platform){
  if(!html) return null;
  const meta = n => { const m=html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*content=["']([^"']*)["']`,"i"))||html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${n}["']`,"i")); return m?decodeHtml(m[1]):""; };
  let text="", title=meta("og:title")||meta("title");
  if(platform==="YouTube"){ const m=html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/); if(m) try{ text=JSON.parse('"'+m[1]+'"'); }catch(e){} }
  if(platform==="TikTok"){ const m=html.match(/"desc":"((?:\\.|[^"\\])*)"/); if(m) try{ text=JSON.parse('"'+m[1]+'"'); }catch(e){} }
  if(!text) text=meta("og:description")||meta("description");
  if(platform==="Instagram"){ const q=text.match(/:\s*["“](.*)["”]\s*\.?$/s); if(q) text=q[1]; }
  return {title, text};
}
async function readLink(url){
  const platform=platformOf(url);
  if(!platform) return {error:"Ce lien ne vient pas de TikTok, Instagram, Facebook ou YouTube. Tu peux aussi coller directement le texte de la recette."};
  let title="", text="", partial=false;
  if(platform==="TikTok"){
    try{ const j=await fetch("https://www.tiktok.com/oembed?url="+encodeURIComponent(url)).then(r=>r.json()); text=j.title||"";
      // pseudo (un seul mot) plutôt que le nom affiché : parseRecipeText fait passer la 1re ligne de la description devant « Recette de <pseudo> »
      const h=String(j.author_url||"").match(/@([\w.-]+)/), who=j.author_unique_id || (h&&h[1]) || j.author_name || ""; title=who?("Recette de "+who):""; }catch(e){}
  }
  if((!text || platform!=="TikTok") && hasNativeFetch()){
    const r=descFromHtml(await nativeFetch(url), platform); if(r){ text=r.text||text; title=r.title||title; }
  }
  if(!text && platform==="YouTube"){
    try{ const j=await fetch("https://www.youtube.com/oembed?format=json&url="+encodeURIComponent(url)).then(r=>r.json()); title=j.title||""; partial=true; }catch(e){}
  }
  return {platform, title, text, partial};
}
// analyse d'une description : titre, ingrédients, étapes
// quantité en tête de ligne : « 200 g », « 200g. », « 1 c. a c. », « 1 cuil. à soupe », « 1 1/2 cups », « 2-3 gousses », « ½ »…
const QTY_NUM = String.raw`(?:\d+\s+\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?\s*[½¼¾⅓⅔]?|[½¼¾⅓⅔])(?:\s*(?:à|-|–|to)\s*\d+(?:[.,]\d+)?)?`;
const QTY_UNIT = String.raw`(?:c(?:uill?(?:[eè]re)?s?)?\.?\s*(?:à|a)\s*\.?\s*(?:s(?:oupe)?|c(?:af[eé])?)\b\.?|cuill?(?:[eè]re)?s?\.?(?:\s*(?:à|a)\s*(?:soupe|caf[eé]))?|c[àa]s|c[àa]c|cs|cc|tbsps?|tbs|tsps?|tablespoons?|teaspoons?|kgs?|grammes?|grams?|gr|g|mg|cl|ml|dl|l|cups?|tasses?|verres?|glass(?:es)?|oz|lbs?|pinc[eé]es?|pinch(?:es)?|gousses?|cloves?|tranches?|slices?|bottes?|bouquets?|branches?|brins?|poign[eé]es?|handfuls?|sachets?|bo[iî]tes?|cans?|pi[eè]ces?|feuilles?|leaves|scoops?|dosettes?|filets?|zestes?|morceaux?|knobs?|dash(?:es)?|splash)`;
const QTY_RE = new RegExp(String.raw`^(${QTY_NUM})\s*(?:(${QTY_UNIT})\.?(?=[\s,:]|$))?\s*(?:de\s+|d['’]\s*|of\s+)?(?=[\p{L}(«"'])(.+)$`, "iu");
// quantité en fin de ligne, seulement dans une liste d'ingrédients : « Farine : 200 g », « Lait 250ml »
const QTY_TAIL = new RegExp(String.raw`^(\p{L}.*?)[\s:–\-<>~≈]+(${QTY_NUM})\s*(?:(${QTY_UNIT})\.?)?\s*$`, "iu");
// une étape : verbe à l'impératif ou à l'infinitif en tête (« Faire revenir », « Ajoute le lait », « Blend until smooth »)
const STEP_FR = /^(?:(?:puis|ensuite|enfin|et|apr[eè]s|d[ée]but)\s*,?\s+)?(?:(?:mix|m[ée]lang|ajout|vers|coup|[ée]minc|hach|[ée]pluch|pel|r[âa]p|laiss|plac|chauff|r[ée]chauff|enfourn|d[ée]coup|pr[ée]chauff|fouett|incorpor|remu|[ée]goutt|dress|saupoudr|assaisonn|port|r[ée]serv|rinc|napp|arros|grill|dor|mijot|d[ée]glac|retourn|badigeonn|[ée]tal|roul|form|d[ée]cor|film|congel|d[ée]pos|tartin|lav|press|d[ée]moul|go[ûu]t|sal|poivr|marin|[ée]miett|filtr|ajust|rectifi|parsem|ferm|coul|poch|r[ée]frig[ée]r|termin|commenc|continu|[ée]cras|pass|plong|zest|piqu|essor|monte|mont|gliss|retir|enlev|[ôo]t|pos|tranch|fourr|cisel|concass|d[ée]tail|cuisin|caram[ée]lis|rissol|saut|fum|r[ée]gal|d[ée]gust|lanc|allum)(?:er|ez)\b|(?:mixe|m[ée]lange|ajoute|verse|coupe|laisse|place|chauffe|enfourne|fouette|incorpore|remue|[ée]goutte|dresse|saupoudre|assaisonne|porte|r[ée]serve|rince|arrose|retourne|[ée]tale|roule|forme|d[ée]pose|tartine|presse|go[ûu]te|sale|marine|parsème|ferme|plonge|retire|enl[eè]ve|pose|tranche|d[ée]coupe|[ée]mince|hache|[ée]pluche|r[âa]pe|pr[ée]chauffe|pr[ée]pare|d[ée]guste|r[ée]gale)(?=\s+(?:le|la|les|l['’]|un|une|tout|bien|ensuite|à|au|aux|dans|sur|avec|ton|ta|tes|tous|toutes|en|puis|pendant|jusqu|ça|ce|cette|ces|mon|ma|mes|doucement|lentement|vite)\b|\s*$)|(?:cui(?:re|sez|s)|fai(?:re|tes|s)|mett(?:re|ez)|mets|serv(?:ir|ez|s)|batt(?:re|ez)|bats|frire|r[ée]part(?:ir|issez|is)|fond(?:re|ez|s)|couvr(?:ir|ez|e)|refroid(?:ir|issez|is)|blanch(?:ir|issez|is)|rempl(?:ir|issez|is)|garn(?:ir|issez|is)|r[ôo]t(?:ir|issez|is)|sort(?:ir|ez|s)|r[ée]dui(?:re|sez|s)|ouvr(?:ir|ez|e)|pren(?:dre|ez|ds)|d[ée]cor(?:er|ez|e))\b)/i;
const STEP_EN = /^(?:(?:then|next|finally|now|and)\s*,?\s+)?(?:brown|mix|blend|add|pour(?!\s+\d)|cook|bake|stir|heat|preheat|serve|place|put|cut|chop|slice|dice|combine|whisk|fold|top|garnish|season|let|leave|transfer|bring|simmer|boil|fry|roast|grill|sprinkle|drizzle|enjoy|freeze|chill|refrigerate|spread|roll|shape|cover|remove|drain|rinse|peel|grate|mince|melt|beat|mash|spoon|layer|sear|saut[ée]|toss|marinate|squeeze|wash|start|cream|knead|whip|scoop|pulse|process|microwave|air.?fry|flip|turn|dip|coat|arrange|assemble|divide|form|press|line|grease)\b/i;
const STEP_JUNK = /^(?:follow|abonn\w*|subscribe|like|partage|share|comment|save (?:this|it)|enregistre|link in bio|lien en bio|tag |identifie|n'h[ée]site|dis.moi|tell me)\b|^(?:enjoy|bon app[ée]tit|merci|thanks?|thank you)\W*$/i;
const edLetters = s => String(s).replace(/[^\p{L}]/gu,"").length;
// verbe conjugué non listé : « Écrase les bananes… », « Saisis la viande… » (au moins 4 mots, suivi d'un article)
const STEP_ANY = /^[\p{L}’']{3,}(?:e|es|ez|er|ir|re|is)\s+(?:le|la|les|l['’]|un|une|des|tout|bien|ensuite)\s+\S+\s+\S/iu;
// appel à s'abonner / lien en bio n'importe où dans une ligne courte : jamais une étape
const JUNK_ANY = /\b(?:abonn(?:e|ez|ée?s?)(?:[\s-]+(?:vous|toi))?|subscribe|lien en bio|link in (?:my )?bio|follow (?:me|us|for)|turn on notifications|active la cloche)\b/i;
// précision de préparation après une virgule : « garlic, minced », « oignon, émincé » (retirée du nom de l'ingrédient)
const PREP_TAIL = /\s*,\s*(?:(?:finely|roughly|thinly|freshly|very)\s+)?(?:minced|chopped|diced|sliced|grated|crushed|melted|softened|peeled|halved|cubed|shredded|beaten|sifted|drained|rinsed|at room temperature|room temperature|[ée]minc[ée]e?s?|hach[ée]e?s?|cisel[ée]e?s?|r[âa]p[ée]e?s?|fondue?s?|ramollie?s?|pel[ée]e?s?|[ée]cras[ée]e?s?|battue?s?|(?:coup[ée]e?s?\s+)?en (?:d[ée]s|rondelles|morceaux|lamelles|cubes|tranches))\s*$/iu;
function isStepLine(l){ return (STEP_FR.test(l) || STEP_ANY.test(l) || (STEP_EN.test(l) && l.split(/\s+/).length>=3)) && !QTY_RE.test(l); }
function cleanLine(s){
  return String(s)
    .replace(/(\d)\uFE0F?\u20E3/gu,"$1. ")                              // chiffre en emoji (keycap) -> « 1. »
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u{1F3FB}-\u{1F3FF}]/gu," ") // emojis (contenu décoratif)
    .replace(/#[\p{L}\d_]+/gu,"").replace(/(^|\s)@[\w.]+/g,"$1")         // hashtags, mentions
    .replace(/^[\s\-–—•·*▪◾◽▫✓✔☑→➡>+=_~]+/u,"")                           // puces
    .replace(/\s+/g," ").trim();
}
// titre : sans « pour 4 personnes / for 4 / serves 4 », sans « Recette : », sans ponctuation en trop
function cleanTitle(t){
  let s=cleanLine(t)
    .replace(/[(\[]?\s*\b(?:pour|for|serves?|x)\s*\d+(?:\s*(?:à|-|–|to)\s*\d+)?\s*(?:personnes?|pers\.?|people|persons?|portions?|servings?|parts?)?\s*[)\]]?/gi," ")
    .replace(/[(\[]\s*\d+\s*(?:personnes?|pers\.?|portions?|servings?)\s*[)\]]/gi," ")
    .replace(/^recette\s*[:–-]\s*/i,"").replace(/^(?:recipe)\s*[:–-]\s*/i,"")
    .replace(/\s+/g," ").replace(/^[\s:–\-|,.!?]+|[\s:–\-|,.!?]+$/g,"").trim();
  if(edLetters(s)>=4 && !/\p{Ll}/u.test(s)) s=s.toLowerCase(); // « SMOOTHIE BOWL FRAISE » -> « Smoothie bowl fraise »
  return s ? s[0].toUpperCase()+s.slice(1) : "";
}
// unité lisible pour un plat : « c. a s. », « cuil. à soupe » -> « c. à s. »
function normUnit(u){
  const x=String(u||"").toLowerCase().replace(/\.$/,"");
  if(!x) return "";
  if(/^c[^a-z]*[àa][^a-z]*c\b|caf[eé]|^c[àa]c$|^cc$/.test(x)) return "c. à c.";
  if(/^c[^a-z]*[àa][^a-z]*s\b|soupe|^c[àa]s$|^cs$|^cuill?/.test(x)) return "c. à s.";
  if(/^(?:gr|grammes?|grams?)$/.test(x)) return "g";
  return u.replace(/\.$/,"");
}
function parseRecipeText(raw, fallbackTitle){
  let lines=String(raw||"").replace(/(\d)\uFE0F?\u20E3/gu,"$1. ").split(/\r?\n|(?<=[.!?])\s+(?=\d+[.)]\s)/).map(s=>s.trim()).filter(Boolean);
  const ingHead=/^(ingr[ée]dients?|ingredients|what you('|’)ll need|you('|’)ll need|liste|pour \d+ (?:personnes|pers)|for \d+|serves \d+)\b/i;
  const stepHead=/^(?:pr[ée]paration|[ée]tapes?|instructions?|m[ée]thode|method|directions?|steps?|how to make(?: it)?|how to|d[ée]roul[ée]|recette)\s*(?:\([^)]*\))?\s*:?\s*$/i;
  // listes écrites sur une ligne : « 1 cup mango, 1 banana, ice, 1/2 cup oat milk »
  lines=lines.flatMap(l=>{
    const head=l.match(ingHead), many=(l.match(/[,;]\s*(?:\d|[½¼¾])/g)||[]).length>=2;
    if(!many && !(head && (l.match(/[,;]/g)||[]).length>=2)) return [l];
    let pre="", body=l;
    if(head){ pre=head[0]; body=l.slice(head[0].length).replace(/^[^,;]*?[:–-]\s*/,s=>(pre+=s,"")); }
    else { const k=l.search(/(?:^|\s)(?:\d+[.,/]?\d*|[½¼¾])\s*[a-zéèà.]*\s+\S/i); if(k>0){ pre=l.slice(0,k); body=l.slice(k); } }
    const parts=body.split(/[,;](?!\d)\s*/).map(s=>s.trim()).filter(Boolean);
    // « Cookies express 🍪 Ingrédients : 200 g… » : le titre d'un côté, l'en-tête de l'autre
    const ph=!head && pre.match(/^(.*?)\s*\b(?:ingr[ée]dients?|what you(?:'|’)ll need)\s*[:–-]?\s*$/i);
    if(ph) return (ph[1].trim()?[ph[1].trim()]:[]).concat(["Ingrédients"], parts);
    return (head?["Ingrédients"]:pre.trim()?[pre.trim()]:[]).concat(parts);
  });
  let mode=null; const ing=[], steps=[], other=[], otherRaw=[];
  const queue=lines.slice();
  while(queue.length){
    const l0=queue.shift(), l=cleanLine(l0); if(!l || edLetters(l)<2) continue;
    if(ingHead.test(l)){ mode="ing"; const rest=l.replace(ingHead,"").replace(/\([^)]*\)/g,"").replace(/^[\s:–-]+|[\s:]+$/g,""); if(rest.length>2 && QTY_RE.test(rest)) queue.unshift(rest); continue; }
    if(stepHead.test(l)){ mode="step"; continue; }
    if((STEP_JUNK.test(l) || JUNK_ANY.test(l)) && l.length<80) continue;
    // ligne numérotée : « 1. », « 2) », « Étape 3 : », « Step 4 - » (sauf « 1/2 cup… », qui est une quantité)
    let num=null; const nm=!QTY_RE.test(l) && l.match(/^(?:(?:step|[ée]tape)\s*)?\d{1,2}\s*[.):/-]\s*(\S.*)$/i) || (!QTY_RE.test(l) && l.match(/^(?:step|[ée]tape)\s*\d{1,2}\s+(\S.*)$/i));
    if(nm) num=nm[1];
    const body=num ?? l, tail=!isStepLine(body) && body.length<50 && QTY_TAIL.exec(body), qty=QTY_RE.test(body) || !!(tail && tail[3]); // « Cabillaud < 500 g »
    const stepLike = isStepLine(body) || (!qty && body.length>=60);
    if(mode==="step"){ steps.push(body); continue; }
    if(num!=null && !qty){ steps.push(body); mode="step"; continue; }
    if(qty || (mode && !stepLike && body.length<90 && (mode==="ing" || (body.length<=40 && body.split(/\s+/).length<=5 && !/[!?]$/.test(body))))){
      // « 2 tbsp honey. Blend and enjoy » : la phrase suivante repart dans la file
      const sp=body.match(/^(.+?[^\d\s.][.!?])\s+(?=[\p{Lu}\d])(.+)$/u);
      if(sp && edLetters(sp[1])>=3){ ing.push(sp[1]); queue.unshift(sp[2]); }
      else ing.push(body);
      if(!mode) mode="ing0"; // liste sans titre « Ingrédients » : les lignes courtes qui suivent en font partie (thym, sel…)
      continue;
    }
    if(mode && stepLike && ing.length){ steps.push(body); mode="step"; continue; }
    other.push(body); otherRaw.push(l0);
  }
  const parsed = ing.map(l=>{
    const tidy=s=>s.replace(PREP_TAIL,"").replace(/^[\s:–-]+|[\s,;:.!–-]+$/g,"").trim();
    let m=l.match(QTY_RE);
    if(m){ const u=m[2]||"", item=tidy(m[3]); if(edLetters(item)>=3) return {q:m[1].trim()+(u?" "+normUnit(u):""), item, qn:m[1].trim(), u}; }
    m=l.match(QTY_TAIL);
    if(m){ const u=m[3]||"", item=tidy(m[1]); if(edLetters(item)>=3) return {q:m[2].trim()+(u?" "+normUnit(u):""), item, qn:m[2].trim(), u}; }
    const item=tidy(l); return {q:"", item, qn:"", u:""};
  }).filter(x=>edLetters(x.item)>=3); // jamais un ingrédient d'une ou deux lettres (« c », « g »)
  // titre fourni (oEmbed…) s'il dit quelque chose, sinon la première ligne libre, coupée à la fin de sa première phrase.
  // « Recette de <auteur> » (TikTok ne donne que l'auteur) passe après la première ligne libre de la description.
  const fbOk = !!fallbackTitle && edLetters(cleanTitle(fallbackTitle).replace(/^recette\s*(?:de\s*)?/i,""))>=3;
  const firstFree = other.length ? titleFromLine(otherRaw[0]) : "";
  const fb = fbOk && !(/^\s*recette\s+de\s+\S+\s*$/i.test(fallbackTitle) && edLetters(firstFree)>=3) ? fallbackTitle : "";
  const titleSrc = fb || firstFree;
  const fromOther = !fb && other.length;
  const rest = other.slice(fromOther?1:0).join(" ").replace(/\s+/g," ").trim();
  return {title:shortTitle(cleanTitle(titleSrc)) || "Recette importée", ing:parsed, steps, found: parsed.length>=2, rest: rest.length>=15 ? rest : ""};
}
// titre tiré d'une ligne brute : « Smoothie mangue passion 🥭✨ parfait pour le petit déj ! » -> « Smoothie mangue passion »
// (l'emoji sépare le nom du commentaire), puis coupé à la fin de la première phrase
function titleFromLine(raw){
  const segs=String(raw||"").split(/[\p{Extended_Pictographic}\uFE0F\u200D]+/u).map(cleanLine).filter(s=>edLetters(s)>=3);
  const s = segs.length>1 && segs[0].split(/\s+/).length>=2 ? segs[0] : cleanLine(raw);
  return s.replace(/(?<=\S{3})\s*[.!?]+(?:\s.*)?$/,"");
}
// titre de 70 caractères au plus : coupé à « : », « | », « - » ou « ! » s'il y en a, sinon au dernier mot entier
function shortTitle(s){
  s=String(s||"").trim(); if(s.length<=70) return s;
  const cut=s.split(/\s*[:|!?]\s*|\s[–—-]\s/).map(x=>x.trim()).find(x=>edLetters(x)>=3);
  if(cut && cut.length<=70 && cut.length<s.length) return cut;
  return s.slice(0,71).replace(/\s+\S*$/,"").replace(/[\s,;:–-]+$/,"") || s.slice(0,70);
}
// conversion vers une recette Shakies
function toShakieUnit(qn,u){
  const s=String(qn).replace(",",".").replace("½","0.5").replace("¼","0.25").replace("¾","0.75").replace("⅓","0.33").replace("⅔","0.66");
  const fr=s.match(/^(\d+)\s*\/\s*(\d+)$/), mx=s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/), rg=s.match(/^(\d+(?:\.\d+)?)\s*(?:à|-|–|to)\s*\d/);
  const known = mx || fr || rg || !isNaN(parseFloat(s));
  let q=mx ? (+mx[1])+(+mx[2])/(+mx[3]) : fr ? (+fr[1])/(+fr[2]) : rg ? +rg[1] : (parseFloat(s)||1);
  u=(u||"").toLowerCase().replace(/\.$/,"");
  if(!known) return [1,""]; // quantité illisible ou vide : 1 pièce, jamais « 1 g »
  if(/^(?:g|gr|grammes?|grams?)$/.test(u)) return [q,"g"]; if(/^(?:lbs?|pounds?)$/.test(u)) return [Math.round(q*454),"g"]; if(/^kgs?$/.test(u)) return [q*1000,"g"]; if(u==="ml") return [q,"ml"]; if(u==="cl") return [q*10,"ml"]; if(u==="dl") return [q*100,"ml"]; if(u==="l") return [q*1000,"ml"];
  if(/cups?|tasses?/.test(u)) return [q*240,"ml"]; if(/verres?|glass/.test(u)) return [q*200,"ml"]; if(/^oz$/.test(u)) return [q*28,"g"];
  if(/caf[eé]|tsp|teaspoon|^cc$|^c[àa]c$|^c[^a-z]*[àa][^a-z]*c\b/.test(u)) return [q,"c. à c."];
  if(/soupe|tbsp|tbs|tablespoon|^cs$|^c[àa]s$|^c[^a-z]*[àa][^a-z]*s\b|^cuill?/.test(u)) return [q,"c. à s."];
  if(/pinc|pinch/.test(u)) return [q,"pincée"]; if(/feuille|leaves/.test(u)) return [q,"feuilles"]; if(/^(?:scoops?|dosettes?)$/.test(u)) return [q,"dose"];
  return [q,""]; // gousses, poignée, bouquet… : à la pièce (l'unité passe dans le nom, voir shakieIngName)
}
// nom d'ingrédient Shakies quand l'unité d'origine n'a pas d'équivalent : « 3 gousses ail » -> 3 × « gousses d'ail »
const SHAKIE_UNIT_FR = {clove:"gousse",cloves:"gousses",handful:"poignée",handfuls:"poignées",slice:"tranche",slices:"tranches",can:"boîte",cans:"boîtes",knob:"noix",knobs:"noix",splash:"trait",dash:"trait",dashes:"traits"};
function shakieIngName(x, u){
  const item=String(x.item||"");
  if(u || !x.u) return item;
  const w=String(x.u).toLowerCase().replace(/\.$/,""), fr=SHAKIE_UNIT_FR[w] || (/^(?:pi[eè]ces?|pieces?)$/.test(w) ? "" : normUnit(x.u));
  if(!fr) return item;
  return `${fr} ${/^[aeiouyhâàéèêîïôœ]/i.test(item) ? "d'" : "de "}${item}`;
}

/* ==================== Remplacer une recette par celle d'une vidéo ====================
   Depuis la fiche (menu « … » → Remplacer par une vidéo) ou après un partage vers l'app (« Remplacer une recette »).
   On lit la description du lien (readLink), on l'analyse (parseRecipeText) et, si une recette s'y trouve,
   on remplace directement la recette choisie : même identifiant, donc favoris et semaine suivent. Toast « Annuler ».
   Recette d'origine : enregistrée comme une modification (shedits / ckedits), « Revenir à la recette d'origine » reste possible.
   Plat remplacé : sa photo d'origine ne correspond plus, on affiche l'illustration (nophoto). */
let REP=null;
const repRec = id => R.find(x=>x.id===id) || ckGet(id);
const repName = r => r ? (r.n ? ckShort(r.n) : r.nom) : "";
const repUrlOf = s => ((String(s||"").match(/https?:\/\/[^\s"'<>]+/)||[""])[0]).replace(/[).,;!?]+$/,"");
function repOpen(id, src=""){
  const r=repRec(id); if(!r) return;
  const url=repUrlOf(src), rest=String(src||"").replace(url," ").trim();
  REP={id, src:url, text:rest && parseRecipeText(rest,"").found ? rest : "", busy:false, msg:"", needText:false, manual:false};
  if(!REP.src){ // lien déjà copié ? (APK : lecture directe ; navigateur : seulement si la permission est déjà donnée)
    try{ if(impNativeClip()){ const c=String(window.Android.readClipboard()||"").trim(); if(platformOf(repUrlOf(c))) REP.src=repUrlOf(c); } }catch(e){}
  }
  openSheet(`<div id="repBox">${repHTML()}</div>`, {title:"Remplacer par une vidéo", label:"Remplacer la recette", cls:"rep-sheet"});
  if(REP.src || REP.text) { if(src) repRun(); }
  else if(!REP.src) impReadClip(false).then(t=>{ const u=repUrlOf(t); if(REP && !REP.src && platformOf(u)){ REP.src=u; repDraw(); } });
}
function repHTML(){
  const R0=REP, r=repRec(R0.id);
  return `<p class="rep-lead">« ${esc(repName(r))} » sera remplacée par la recette de la vidéo. Tu pourras annuler.</p>
    <label class="rep-field">${icon("link",{size:18})}<input id="repUrl" type="url" inputmode="url" data-input="repUrl" value="${esc(R0.src)}" placeholder="Lien TikTok, YouTube, Instagram…" aria-label="Lien de la vidéo" ${R0.busy?"disabled":""}></label>
    ${R0.needText?`<label class="ed-imp-desc rep-desc"><span>Description de la vidéo</span>
      <textarea id="repText" data-input="repText" rows="5" placeholder="Ouvre la vidéo, copie le texte sous la vidéo et colle-le ici…">${esc(R0.text)}</textarea></label>`:""}
    ${R0.busy?`<div class="ed-imp-busy" role="status"><span class="ed-spin"></span>Lecture de la vidéo…</div>`:""}
    ${R0.msg?`<div class="warn">${icon("info",{size:18})}<span>${R0.msg}</span></div>`:""}
    <div class="rep-btns">
      ${R0.manual?UI.button("Modifier à la main",{act:"repManual",variant:"secondary"}):""}
      ${UI.button(R0.busy?"Lecture…":"Remplacer",{act:"repGo",variant:"accent",icon:"import",cls:"rep-go",attrs:R0.busy?"disabled":""})}
    </div>`;
}
function repDraw(){ const b=$("#repBox"); if(b && REP) b.innerHTML=repHTML(); }
async function repRun(){
  const box=REP; if(!box || box.busy) return;
  const url=repUrlOf(box.src); let text=box.text.trim(), title="", platform=(url&&platformOf(url))||"";
  if(!url && !text){ box.msg="Colle le lien de la vidéo."; return repDraw(); }
  if(url && !text){
    box.busy=true; box.msg=""; repDraw();
    const r=await readLink(url); if(REP!==box) return;
    box.busy=false;
    if(r.error){ box.msg=r.error; return repDraw(); }
    platform=r.platform; title=r.title||""; text=r.text||"";
    if(!text){ box.needText=true; box.manual=true;
      box.msg = /Instagram|Facebook/.test(platform)
        ? `${platform} ne laisse aucune appli lire la description. Copie-la sous la vidéo, colle-la ci-dessous, puis touche Remplacer.`
        : `Impossible de lire la description${hasNativeFetch()?" (vidéo privée ou supprimée ?)":" depuis le navigateur : l'app Android la lit toute seule"}. Colle-la ci-dessous, puis touche Remplacer.`;
      repDraw(); setTimeout(()=>$("#repText")?.focus(),60); return; }
  }
  box.title=title||box.title||"";
  const p=parseRecipeText(text, box.title);
  if(!p.found || !p.ing.length){
    box.needText=true; box.manual=true;
    box.msg=`<b>Pas de recette dans ${box.text.trim()?"ce texte":"la description de cette vidéo"}.</b> Rien n'a été remplacé. Si la recette n'est que dite dans la vidéo, utilise « Modifier à la main ».`;
    return repDraw();
  }
  repApply(box.id, p, url, platform);
}
function repTitle(p, fallback){ return edClean((p.title||"").replace(/\p{Extended_Pictographic}|\uFE0F/gu,"")) || fallback; }
// shakie : mêmes règles que l'éditeur (analyse des ingrédients => consistance, couleur, emoji, goûts)
function shReplace(id, p, url, platform){
  const prev=R.find(x=>x.id===id); if(!prev) return null;
  const ing=p.ing.map(x=>{ const [q,u]=x.qn?toShakieUnit(x.qn,x.u):[1,""]; const n=edClean(shakieIngName(x,u)).slice(0,60); return [q,u,n,guessLayer(n,u)]; }).filter(x=>x[2]);
  if(!ing.length) return null;
  const an=analyse(ing), builtin=!prev.custom;
  const r={id, nom:repTitle(p,prev.nom).slice(0,40), emoji:an.emoji, c:an.c, t:an.t, tags:an.tags&&an.tags.length?an.tags:["perso"],
    desc:platform?`Recette trouvée sur ${platform}.`:"Recette importée.", ing,
    tip:edClean(p.steps.join(" ")).slice(0,160)||"Recette importée : ajuste les quantités à ton goût.", src:url||undefined, custom:!builtin};
  const before=store.get("shedits",{})[id];
  if(builtin){ if(!SH_ORIG[id]) SH_ORIG[id]=prev; const e=store.get("shedits",{}); e[id]={...r}; store.set("shedits",e); r.edited=true; }
  R[R.indexOf(prev)]=r; if(!builtin) saveCustom();
  delete NEED[id]; ED_NAMES=null;
  return ()=>{ const k=R.findIndex(x=>x.id===id); if(k>=0) R[k]=prev;
    if(builtin){ const e=store.get("shedits",{}); if(before) e[id]=before; else delete e[id]; store.set("shedits",e); } else saveCustom();
    delete NEED[id]; };
}
// plat : on garde son type, sa cuisine et ses temps (la vidéo ne les donne pas), on remplace nom, ingrédients, étapes et lien
function ckReplace(id, p, url, platform){
  const prev=ckGet(id); if(!prev) return null;
  const cl=edClean, builtin=!prev.custom;
  const i=p.ing.map(x=>[cl(x.item).slice(0,80), cl(x.q)||"au goût"]).filter(x=>x[0]);
  if(!i.length) return null;
  const s=p.steps.length ? p.steps.map(cl).filter(Boolean) : p.rest ? [cl(p.rest).slice(0,1200)] : ["Voir la vidéo."];
  const raw={id, n:repTitle(p,prev.n).slice(0,80), ty:prev.ty, ca:prev.ca, grpSel:prev.grp, cu:prev.cu, di:prev.di, p:prev.p, c:prev.cook,
    mr:prev.mr, m:prev.m, op:prev.op?1:0, i, s, src:url||undefined, nophoto:1};
  const key=builtin?"ckedits":"ckcustom", before=store.get(key, builtin?{}:[]);
  try{
    if(builtin){ const e=store.get("ckedits",{}); e[id]=raw; localStorage.setItem("ckedits",JSON.stringify(e)); }
    else localStorage.setItem("ckcustom",JSON.stringify(store.get("ckcustom",[]).map(x=>x.id===id?raw:x)));
  }catch(e){ return null; }
  CKD=null; ED_CKNAMES=null;
  return ()=>{ store.set(key,before); CKD=null; };
}
function repApply(id, p, url, platform){
  const undo = isCK(id) ? ckReplace(id,p,url,platform) : shReplace(id,p,url,platform);
  if(!undo){ REP.msg="Impossible d'enregistrer : la mémoire de l'app est peut-être pleine."; return repDraw(); }
  REP=null; closeSheet();
  const show=()=>{ if(state.view==="detail" && state.id===id) keepY(render); else open(id); };
  show();
  toast("Recette remplacée",{action:"Annuler",onAction:()=>{ undo(); show(); toast("Recette d'avant remise"); }});
}
ACTIONS.repUrl = el => { if(!REP) return; REP.src=el.value; if(REP.msg && !REP.needText){ REP.msg=""; } };
ACTIONS.repText = el => { if(REP){ REP.text=el.value; edAutogrow(el); } };
ACTIONS.repGo = () => { const u=$("#repUrl"); if(REP && u) REP.src=u.value; const t=$("#repText"); if(REP && t) REP.text=t.value; repRun(); };
ACTIONS.repManual = () => { const id=REP?.id; REP=null; closeSheet(); if(id) setTimeout(()=>ACTIONS[isCK(id)?"ckedit":"edit"]({dataset:{id}}), 60); };

/* ---------- après un partage vers l'app : nouvelle recette ou remplacement ? ---------- */
function shareChoice(txt){
  const url=repUrlOf(txt);
  state.shareTxt=txt;
  openSheet(UI.group(
      UI.row({title:"Ajouter une nouvelle recette", sub:"Lire la vidéo et l'ajouter à tes recettes", lead:icon("plus"), act:"shareNew", chevron:true})
    + UI.row({title:"Remplacer une recette", sub:"Choisir la recette à remplacer par celle de la vidéo", lead:icon("import"), act:"sharePick", chevron:true})),
    {title:url&&platformOf(url)?`Vidéo ${esc(platformOf(url))}`:"Texte partagé", label:"Que faire de ce partage ?", cls:"ed-addsheet"});
}
ACTIONS.shareNew = () => { const t=state.shareTxt||""; closeSheet(); setTimeout(()=>impFromShare(t), 60); };
ACTIONS.sharePick = () => { state.pickQ=""; state.pickU=state.univers; repPickSheet(); };
// choix de la recette à remplacer : recherche dans l'univers choisi (favoris et semaine d'abord)
function repPickList(){
  const chef=state.pickU==="chef", q=(state.pickQ||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const all=chef?ckData():R, norm=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  let list = q ? all.filter(r=>norm(chef?r.n:r.nom).includes(q))
    : all.filter(r=>favs.has(r.id) || Week.count(r.id)).concat(all.filter(r=>r.custom||r.edited));
  list=[...new Set(list)].slice(0,40);
  if(!list.length) return `<p class="rep-empty">${q?"Aucune recette ne correspond.":"Cherche la recette à remplacer."}</p>`;
  return UI.group(list.map(r=>UI.row({title:esc(chef?ckShort(r.n):r.nom), lead:`<span class="rep-emo" aria-hidden="true">${esc(r.emoji||"")}</span>`,
    sub:favs.has(r.id)?"Favori":Week.count(r.id)?"Dans ta semaine":"", act:"repPickDo", id:r.id, chevron:true})).join(""));
}
function repPickSheet(){
  openSheet(`${UI.segmented([["shakies","Shakies"],["chef","Foodies"]], state.pickU, "repPickU", {label:"Univers", cls:"rep-seg"})}
    <label class="rep-field">${icon("search",{size:18})}<input id="repQ" type="search" data-input="repPickQ" value="${esc(state.pickQ||"")}" placeholder="Nom de la recette…" aria-label="Chercher la recette à remplacer" autocomplete="off"></label>
    <div id="repList">${repPickList()}</div>`, {title:"Quelle recette remplacer ?", cls:"rep-sheet rep-pick"});
}
ACTIONS.repPickU = el => { state.pickU=el.dataset.id; el.parentElement.querySelectorAll("button").forEach(b=>{ const on=b===el; b.classList.toggle("on",on); b.setAttribute("aria-selected",on); }); const l=$("#repList"); if(l) l.innerHTML=repPickList(); };
ACTIONS.repPickQ = el => { state.pickQ=el.value; const l=$("#repList"); if(l) l.innerHTML=repPickList(); };
ACTIONS.repPickDo = el => { const id=el.dataset.id, t=state.shareTxt||""; state.shareTxt=null; repOpen(id, t); };
