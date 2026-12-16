/* ============================================================
   Vues Créer / Modifier (shakie : "create", plat : "ckedit") et Importer ("import").
   Styles : css/editor.css. Analyse d'un texte importé : en bas de ce fichier.
   ============================================================ */

/* ==================== Shakie : créer / modifier ==================== */
function newDraft(){ return {nom:"",emoji:"🥤",emojiAuto:true,desc:"",tip:"",t:"cremeux",tAuto:true,tags:[],tagsAuto:true,
  ing:[{q:1,u:"",n:""},{q:150,u:"ml",n:""},{q:4,u:"",n:"glaçons"}]}; }
function draftIng(d){ return d.ing.filter(x=>x.n.trim()).map(x=>[x.q||1,x.u,x.n.trim(),guessLayer(x.n,x.u)]); }

function viewCreate(){
  const d=state.draft, names=[...new Set(R.flatMap(r=>r.ing.map(i=>i[2])))].sort();
  const allTags=[...new Set(R.flatMap(r=>r.tags))];
  return `
  ${UI.largeTitle(d.id?"Modifier ma recette":"Nouvelle recette")}
  <section class="panel">
    <label class="fl">Nom du shakie<input data-input="draftField" data-f="nom" value="${esc(d.nom)}" placeholder="ex : Mon Tropical Maison" maxlength="40"></label>
    <label class="fl">Description <span class="muted">(facultatif)</span><input data-input="draftField" data-f="desc" value="${esc(d.desc)}" placeholder="En une phrase…" maxlength="90"></label>
    <label class="fl">Lien de la vidéo <span class="muted">(facultatif)</span><input data-input="draftField" data-f="src" value="${esc(d.src||"")}" placeholder="https://…"></label>
  </section>
  <section class="panel">
    <h3>Ingrédients <span class="h-note">pour 1 gobelet 700 ml</span></h3>
    ${d.ing.map((x,i)=>`<div class="irow">
      <input data-input="draftRow" data-row="${i}" data-k="q" type="number" inputmode="decimal" step="any" min="0" value="${x.q}" aria-label="Quantité">
      <select data-input="draftRow" data-row="${i}" data-k="u" aria-label="Unité">${UNITS.map(u=>`<option value="${u}" ${u===x.u?"selected":""}>${u||"pièce"}</option>`).join("")}</select>
      <input data-input="draftRow" data-row="${i}" data-k="n" list="ingList" value="${esc(x.n)}" placeholder="ex : banane" aria-label="Ingrédient">
      ${UI.iconButton("close","Retirer l'ingrédient",{act:"delRow",id:i,cls:"iconbtn-sm"})}</div>`).join("")}
    <datalist id="ingList">${names.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>
    ${UI.chip("Ajouter un ingrédient",{act:"addRow",icon:"plus"})}
    <p class="muted small">L'ordre de remplissage du gobelet sera calculé automatiquement.</p>
  </section>
  <section class="panel"><label class="fl" style="margin:0">Astuce <span class="muted">(facultatif)</span><input data-input="draftField" data-f="tip" value="${esc(d.tip)}" maxlength="120"></label></section>
  <section class="panel">
    <h3>Type de shakie</h3>
    <div class="tprev">
      <div class="cupwrap" id="pcup"></div>
      <div style="flex:1;min-width:0">
        <select data-input="draftField" data-f="t" class="tsel" aria-label="Consistance">${Object.entries(TX).map(([k,v])=>`<option value="${k}" ${k===d.t?"selected":""}>${v.label}</option>`).join("")}</select>
        <div class="auto" id="tAuto">${d.tAuto?"Détecté automatiquement":"Choisi par toi"}</div>
        <div class="auto muted" id="bAuto"></div>
        <label class="fl">Emoji<input data-input="draftField" data-f="emoji" value="${esc(d.emoji)}" maxlength="4" class="emoji-in"></label>
      </div>
    </div>
    <div class="chips wrap" id="tagChips">${allTags.map(t=>UI.chip(t,{on:d.tags.includes(t),act:"tagToggle",id:t})).join("")}</div>
    <div id="dup"></div>
  </section>
  <div class="err" id="formErr" role="alert"></div>
  ${UI.actionBar(UI.button("Enregistrer ma recette",{act:"saveRecipe",icon:"check",full:true}))}`;
}
let lastPrev="";
function updateDraftUI(){
  const d=state.draft, ing=draftIng(d), an=analyse(ing);
  if(d.tAuto){ d.t=an.t; const s=$('select[data-f="t"]'); if(s) s.value=d.t; }
  if(d.emojiAuto){ d.emoji=an.emoji; const e=$('input[data-f="emoji"]'); if(e) e.value=d.emoji; }
  if(d.tagsAuto){ d.tags=an.tags; }
  d.c=an.c;
  const ta=$("#tAuto"); if(ta) ta.textContent=d.tAuto?"Détecté automatiquement":"Choisi par toi";
  const ba=$("#bAuto"); if(ba){ const b=BASES[baseOf({custom:true,ing:draftIng(d)})]; ba.textContent="Base : "+b.label; }
  document.querySelectorAll('#tagChips [data-act="tagToggle"]').forEach(b=>{ const on=d.tags.includes(b.dataset.id); b.classList.toggle("on",on); b.setAttribute("aria-pressed",on); });
  const sig=d.t+d.c.join(); const pc=$("#pcup");
  if(pc && sig!==lastPrev){ lastPrev=sig; pc.innerHTML=cupSVG({id:"prev",nom:d.nom||"ma recette",t:d.t,c:d.c}); }
  const sim=findSimilar(ing,d.id), box=$("#dup");
  if(box) box.innerHTML = !sim ? "" : sim.j>=.999
    ? `<div class="dup same">${icon("alert",{size:18})}<span>Cette recette existe déjà : <b>${sim.r.emoji} ${esc(sim.r.nom)}</b> a exactement les mêmes ingrédients.</span>${UI.button("Voir",{act:"open",id:sim.r.id,variant:"secondary",size:"sm"})}</div>`
    : `<div class="dup near">${icon("info",{size:18})}<span>Ça ressemble beaucoup à <b>${sim.r.emoji} ${esc(sim.r.nom)}</b> (${Math.round(sim.j*100)} % d'ingrédients en commun).</span>${UI.button("Voir",{act:"open",id:sim.r.id,variant:"secondary",size:"sm"})}</div>`;
}
// après l'enregistrement : la fiche remplace l'éditeur (et la fiche d'avant, si on venait d'elle)
function finishEdit(id){
  if(state.stack.at(-1)?.view==="detail") state.stack.pop();
  state.id=id; state.size=1; replace("detail");
}
function saveRecipe(){
  const d=state.draft, ing=draftIng(d), err=$("#formErr");
  if(!d.nom.trim()) return err.textContent="Donne un nom à ton shakie.";
  if(ing.length<2) return err.textContent="Ajoute au moins 2 ingrédients.";
  const sim=findSimilar(ing,d.id);
  if(sim && sim.j>=.999 && !confirm(`Cette recette existe déjà (${sim.r.nom}). L'enregistrer quand même ?`)) return;
  const an=analyse(ing), cl=s=>String(s).replace(/[<>"&]/g,"").trim();
  const prev=d.id && R.find(x=>x.id===d.id), builtin=!!(prev && !prev.custom);
  const r={id:d.id||"perso-"+Date.now().toString(36), nom:cl(d.nom), emoji:cl(d.emoji)||an.emoji, c:an.c, t:d.t,
    tags:d.tags.length?d.tags:["perso"], desc:cl(d.desc)||"Ma recette maison.", ing:ing.map(([q,u,n,l])=>[q,u,cl(n),l]),
    tip:cl(d.tip)||"Recette maison : ajuste les quantités à ton goût.", src:d.src||undefined, custom:!builtin};
  const i=R.findIndex(x=>x.id===r.id);
  if(builtin){ // recette d'origine modifiée : enregistrée à part, l'original reste disponible
    if(!SH_ORIG[r.id]) SH_ORIG[r.id]=prev;
    const e=store.get("shedits",{}); e[r.id]={...r}; store.set("shedits",e); r.edited=true; R[i]=r;
  } else { if(i>=0) R[i]=r; else R.push(r); saveCustom(); }
  delete NEED[r.id];
  state.draft=null; if(!builtin) state.filter="perso";
  finishEdit(r.id);
  toast("Recette enregistrée");
}
function editRecipe(id){
  const r=R.find(x=>x.id===id);
  state.draft={id, nom:r.nom, emoji:r.emoji, emojiAuto:false, desc:r.desc, tip:r.tip, t:r.t, tAuto:false, tags:[...r.tags], tagsAuto:false,
    ing:r.ing.map(([q,u,n])=>({q,u,n})), src:r.src};
  push("create");
}
function deleteRecipe(id){
  const r=R.find(x=>x.id===id);
  if(!confirm(`Supprimer « ${r.nom} » ? Cette action est définitive.`)) return;
  R.splice(R.indexOf(r),1); favs.delete(id); store.set("favs",[...favs]);
  state.pick=state.pick.filter(x=>x!==id); store.set("pick",state.pick);
  if(state.randomId===id) state.randomId=null;
  saveCustom(); go("recipes"); toast("Recette supprimée");
}
defineView("create", {
  sub:true, backLabel:"Annuler", largeTitle:true,
  title: () => state.draft?.id ? "Modifier ma recette" : "Nouvelle recette",
  render: () => { if(!state.draft) state.draft=newDraft(); return viewCreate(); },
  mount: () => { lastPrev=""; updateDraftUI(); },
});
ACTIONS.newRecipe = () => { state.draft=newDraft(); push("create"); };
ACTIONS.draftField = el => { const d=state.draft, f=el.dataset.f; d[f]=el.value; if(f==="t") d.tAuto=false; if(f==="emoji") d.emojiAuto=false; updateDraftUI(); };
ACTIONS.draftRow = el => { const x=state.draft.ing[+el.dataset.row], k=el.dataset.k;
  x[k] = k==="q" ? (parseFloat(String(el.value).replace(",","."))||0) : el.value; updateDraftUI(); };
ACTIONS.addRow = () => { state.draft.ing.push({q:1,u:"",n:""}); keepY(render); const ins=app.querySelectorAll('[data-k="n"]'); ins[ins.length-1]?.focus(); };
ACTIONS.delRow = el => { state.draft.ing.splice(+el.dataset.id,1); keepY(render); };
ACTIONS.tagToggle = el => { const d=state.draft, g=el.dataset.id; d.tagsAuto=false; d.tags=d.tags.includes(g)?d.tags.filter(x=>x!==g):[...d.tags,g]; updateDraftUI(); };
ACTIONS.saveRecipe = () => saveRecipe();
ACTIONS.edit = el => editRecipe(el.dataset.id);
ACTIONS.del = el => deleteRecipe(el.dataset.id);
ACTIONS.revert = el => { if(confirm("Revenir à la recette d’origine ? Tes modifications seront perdues.")){ revertShakie(el.dataset.id); toast("Recette d'origine rétablie"); } };

/* ==================== Plat : créer / modifier ==================== */
const GRP_TY = {plat:"Meal", snack:"Snack", sucre:"Dessert", accomp:"Side", sauce:"Sauce"};
const GRP_CA = {plat:"Copieux", snack:"Fast Food", sucre:"Pâtisserie", accomp:"Healthy", sauce:"Healthy"};
const COOK_MODES = ["Four","Poêle & gril","Wok","Casserole","Mijoté","Vapeur","Friture","Sans cuisson","Mixeur"];
function ckNewDraft(){ return {n:"", grp:"plat", cu:"Français", di:"Rapide/Facile", p:15, c:20, m:"Poêle & gril", mr:"", op:false,
  i:[{item:"",q:""},{item:"",q:""},{item:"",q:""}], s:[""], src:"", photo:""}; }
function ckEditRecipe(id){
  const r=ckGet(id);
  state.ckdraft={id, n:r.n, grp:r.grp, cu:r.cu, di:r.di, p:r.p, c:r.cook, m:r.m, mr:r.mr, op:!!r.op,
    i:r.i.map(([item,q])=>({item,q})), s:[...r.s], src:r.src||"", photo:r.photo||"", builtin:!r.custom};
  push("ckedit");
}
function ckEditorView(){
  const d=state.ckdraft, opt=(v,cur,lab)=>`<option value="${esc(v)}" ${v===cur?"selected":""}>${esc(lab||v)}</option>`;
  return `
  ${UI.largeTitle(d.id?"Modifier la recette":"Nouvelle recette")}
  ${d.builtin?`<p class="muted small">C'est une recette d'origine : tes changements sont enregistrés à part, tu pourras revenir à la version d'origine.</p>`:""}
  ${d.warn?`<div class="warn">${icon("alert",{size:18})}<span>${d.warn}</span></div>`:""}
  <section class="panel">
    <label class="fl">Nom du plat<input data-input="ckField" data-ck="n" value="${esc(d.n)}" maxlength="80" placeholder="ex : Curry de pois chiches"></label>
    <div class="grid2">
      <label class="fl">Type<select class="tsel" data-input="ckField" data-ck="grp">${Object.entries(CK_GROUPS).map(([k,g])=>opt(k,d.grp,g[0])).join("")}</select></label>
      <label class="fl">Cuisine<select class="tsel" data-input="ckField" data-ck="cu">${Object.keys(CK_CUISINES).map(c=>opt(c,d.cu)).join("")}</select></label>
      <label class="fl">Difficulté<select class="tsel" data-input="ckField" data-ck="di">${Object.entries(CK_DIFF).map(([k,v])=>opt(k,d.di,v.label)).join("")}</select></label>
      <label class="fl">Cuisson<select class="tsel" data-input="ckField" data-ck="m">${COOK_MODES.map(m=>opt(m,d.m)).join("")}</select></label>
      <label class="fl">Préparation (min)<input data-input="ckField" data-ck="p" type="number" inputmode="numeric" min="0" value="${d.p}"></label>
      <label class="fl">Cuisson (min)<input data-input="ckField" data-ck="c" type="number" inputmode="numeric" min="0" value="${d.c}"></label>
    </div>
    <label class="fl">Précision sur la cuisson <span class="muted">(facultatif)</span><input data-input="ckField" data-ck="mr" value="${esc(d.mr)}" placeholder="ex : Four 180 °C, Cocotte, One pot…"></label>
  </section>
  <section class="panel">
    <h3>Ingrédients</h3>
    ${d.i.map((x,k)=>`<div class="irow ck"><input data-input="ckRow" data-row="${k}" data-k="q" value="${esc(x.q)}" placeholder="200 g" aria-label="Quantité"><input data-input="ckRow" data-row="${k}" data-k="item" value="${esc(x.item)}" placeholder="ex : pois chiches" aria-label="Ingrédient">${UI.iconButton("close","Retirer l'ingrédient",{act:"ckDelRow",id:k,cls:"iconbtn-sm"})}</div>`).join("")}
    ${UI.chip("Ajouter un ingrédient",{act:"ckAddRow",icon:"plus"})}
  </section>
  <section class="panel">
    <h3>Étapes</h3>
    ${d.s.map((x,k)=>`<div class="srow"><span class="num">${k+1}</span><textarea data-input="ckStep" data-row="${k}" rows="2" placeholder="Décris l'étape…" aria-label="Étape ${k+1}">${esc(x)}</textarea>${UI.iconButton("close","Retirer l'étape",{act:"ckDelStep",id:k,cls:"iconbtn-sm"})}</div>`).join("")}
    ${UI.chip("Ajouter une étape",{act:"ckAddStep",icon:"plus"})}
  </section>
  <section class="panel">
    <h3>Photo <span class="h-note">facultatif</span></h3>
    ${d.photo?`<img src="${d.photo}" alt="" class="ck-photo-prev">${UI.chip("Retirer la photo",{act:"ckDelPhoto",icon:"close"})}`:""}
    <label class="chip">${icon("camera",{size:16})}${d.photo?"Changer":"Ajouter"} une photo<input type="file" accept="image/*" data-change="ckPhoto" hidden></label>
    <label class="fl">Lien de la vidéo <span class="muted">(facultatif)</span><input data-input="ckField" data-ck="src" value="${esc(d.src)}" placeholder="https://…"></label>
  </section>
  <div class="err" id="ckErr" role="alert"></div>
  ${UI.actionBar(UI.button("Enregistrer",{act:"ckSave",icon:"check",full:true}))}`;
}
function ckFam(m){ return COOK_MODES.includes(m)?m:"Autre"; }
function ckSaveDraft(){
  const d=state.ckdraft, err=$("#ckErr"), cl=s=>String(s||"").replace(/[<>"&]/g,"").trim();
  if(!cl(d.n)) return err.textContent="Donne un nom au plat.";
  const i=d.i.filter(x=>cl(x.item)).map(x=>[cl(x.item), cl(x.q)||"au goût"]);
  if(i.length<1) return err.textContent="Ajoute au moins un ingrédient.";
  const s=d.s.map(cl).filter(Boolean);
  const raw={id:d.id||"ckperso-"+Date.now().toString(36), n:cl(d.n), ty:GRP_TY[d.grp], ca:GRP_CA[d.grp], grpSel:d.grp, cu:d.cu, di:d.di,
    p:+d.p||0, c:+d.c||0, mr:cl(d.mr)||d.m, m:ckFam(d.m), op:/one.?pot/i.test(d.mr)?1:0, i, s:s.length?s:["Voir la vidéo ou ajoute les étapes."],
    src:cl(d.src)||undefined, photo:d.photo||undefined};
  try{
    if(d.builtin){ const e=store.get("ckedits",{}); e[raw.id]=raw; localStorage.setItem("ckedits",JSON.stringify(e)); }
    else { const c=store.get("ckcustom",[]); const k=c.findIndex(x=>x.id===raw.id); if(k>=0) c[k]=raw; else c.push(raw); localStorage.setItem("ckcustom",JSON.stringify(c)); }
  }catch(e){ return err.textContent="Mémoire du téléphone pleine : essaie avec une photo plus petite ou sans photo."; }
  CKD=null; state.ckdraft=null;
  finishEdit(raw.id);
  toast("Recette enregistrée");
}
function ckDeleteRecipe(id){
  const r=ckGet(id); if(!confirm(`Supprimer « ${r.n} » ? Cette action est définitive.`)) return;
  store.set("ckcustom", store.get("ckcustom",[]).filter(x=>x.id!==id)); favs.delete(id); store.set("favs",[...favs]);
  state.ckPick=(state.ckPick||[]).filter(x=>x!==id); store.set("ckpick",state.ckPick);
  if(state.ckRandom===id) state.ckRandom=null; CKD=null; go("recipes"); toast("Recette supprimée");
}
function ckRevert(id){ const e=store.get("ckedits",{}); delete e[id]; store.set("ckedits",e); CKD=null; render(); }
// photo choisie dans la galerie : réduite à 800 px pour tenir dans la mémoire de l'app
function ckLoadPhoto(file){
  const img=new Image(), url=URL.createObjectURL(file);
  img.onload=()=>{ const k=Math.min(1,800/Math.max(img.width,img.height)), c=document.createElement("canvas");
    c.width=Math.round(img.width*k); c.height=Math.round(img.height*k); c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    state.ckdraft.photo=c.toDataURL("image/jpeg",.72); URL.revokeObjectURL(url); keepY(render); };
  img.src=url;
}
defineView("ckedit", {
  sub:true, backLabel:"Annuler", largeTitle:true,
  title: () => state.ckdraft?.id ? "Modifier la recette" : "Nouvelle recette",
  render: () => { if(!state.ckdraft) state.ckdraft=ckNewDraft(); return ckEditorView(); },
});
ACTIONS.ckNew = () => { state.ckdraft=ckNewDraft(); push("ckedit"); };
ACTIONS.ckedit = el => ckEditRecipe(el.dataset.id);
ACTIONS.ckdel = el => ckDeleteRecipe(el.dataset.id);
ACTIONS.ckrevert = el => { if(confirm("Revenir à la recette d’origine ? Tes modifications seront perdues.")){ ckRevert(el.dataset.id); toast("Recette d'origine rétablie"); } };
ACTIONS.ckField = el => { state.ckdraft[el.dataset.ck]=el.value; };
ACTIONS.ckRow = el => { state.ckdraft.i[+el.dataset.row][el.dataset.k]=el.value; };
ACTIONS.ckStep = el => { state.ckdraft.s[+el.dataset.row]=el.value; };
ACTIONS.ckAddRow = () => { state.ckdraft.i.push({item:"",q:""}); keepY(render); const ins=app.querySelectorAll('[data-input="ckRow"][data-k="q"]'); ins[ins.length-1]?.focus(); };
ACTIONS.ckDelRow = el => { state.ckdraft.i.splice(+el.dataset.id,1); keepY(render); };
ACTIONS.ckAddStep = () => { state.ckdraft.s.push(""); keepY(render); const ts=app.querySelectorAll('[data-input="ckStep"]'); ts[ts.length-1]?.focus(); };
ACTIONS.ckDelStep = el => { state.ckdraft.s.splice(+el.dataset.id,1); keepY(render); };
ACTIONS.ckDelPhoto = () => { state.ckdraft.photo=""; keepY(render); };
ACTIONS.ckPhoto = el => { if(el.files && el.files[0]) ckLoadPhoto(el.files[0]); };
ACTIONS.ckSave = () => ckSaveDraft();

/* ==================== Importer ==================== */
function viewImport(){
  const im=state.imp||(state.imp={url:"",text:"",target:state.univers==="chef"?"chef":"shakies",msg:"",busy:false});
  return `
  ${UI.largeTitle("Importer une recette")}
  <section class="panel">
    <p class="muted small">Colle le lien d'un reel ou d'un short <b>TikTok, Instagram, Facebook ou YouTube</b> : je lis la description et je prépare la recette.</p>
    <label class="fl">Lien de la vidéo<input id="impUrl" type="url" inputmode="url" value="${esc(im.url)}" placeholder="https://www.tiktok.com/@…/video/…"></label>
    ${UI.button(im.busy?"Lecture…":"Lire la description",{act:"impRead",icon:"search",full:true,attrs:im.busy?"disabled":""})}
    ${im.msg?`<div class="warn">${icon("info",{size:18})}<span>${im.msg}</span></div>`:""}
    <label class="fl">Description <span class="muted">(remplie automatiquement, ou colle-la ici)</span>
      <textarea id="impText" rows="7" placeholder="Copie la description sous la vidéo et colle-la ici…">${esc(im.text)}</textarea></label>
    ${UI.segmented([["shakies","C'est un shakie"],["chef","C'est un plat"]], im.target, "impTarget", {label:"Type de recette"})}
    ${UI.button("Créer la recette",{act:"impGo",icon:"sparkles",variant:"accent",full:true,cls:"imp-go"})}
  </section>
  <p class="muted small">${hasNativeFetch()
    ? "L'app lit toute seule la description des vidéos <b>TikTok</b> et <b>YouTube</b>. Instagram et Facebook cachent la description aux applis : copie-la sous la vidéo et colle-la ici."
    : "Depuis le navigateur, les plateformes bloquent la lecture : copie la description sous la vidéo et colle-la ici. L'app Android 3.0 lit toute seule TikTok et YouTube."}
    Astuce${hasNativeFetch()?"":" (app Android)"} : dans TikTok, Instagram ou YouTube, touche « Partager » puis Shakies.</p>`;
}
async function impRead(){
  const im=state.imp; im.url=($("#impUrl")?.value||"").trim(); im.text=$("#impText")?.value||im.text;
  if(!im.url){ im.msg="Colle d'abord le lien de la vidéo."; return render(); }
  im.busy=true; im.msg=""; render();
  const r=await readLink(im.url); im.busy=false;
  if(r.error){ im.msg=r.error; return render(); }
  im.platform=r.platform; im.title=r.title;
  if(r.text){ im.text=r.text; const p=parseRecipeText(r.text, r.title);
    im.msg = p.found ? `Description lue : ${p.ing.length} ingrédients${p.steps.length?` et ${p.steps.length} étapes`:""} trouvés. Vérifie, puis « Créer la recette ».`
      : `<b>Il n'y a pas de recette dans la description</b> de cette vidéo. Tu vas devoir ajouter les ingrédients et les étapes <b>à la main</b> : touche « Créer la recette », le nom et le lien seront déjà remplis.`;
  } else im.msg = r.partial ? `${r.platform} ne laisse lire que le titre depuis ici (« ${esc(r.title)} »). Ouvre la vidéo, copie la description et colle-la ci-dessous.`
      : /Instagram|Facebook/.test(r.platform) ? `${r.platform} ne laisse pas les applis lire la description. Ouvre la vidéo, copie la description et colle-la ci-dessous.`
      : `Impossible de lire la description sur ${r.platform}${hasNativeFetch()?" (vidéo privée ou supprimée ?)":" depuis le navigateur"}. Copie la description sous la vidéo et colle-la ci-dessous.`;
  render();
}
function impGo(){
  const im=state.imp; im.text=$("#impText")?.value||""; im.url=($("#impUrl")?.value||im.url).trim();
  const p=parseRecipeText(im.text, im.title||"");
  const warn = p.found ? "" : "Pas de recette dans la description : ajoute les ingrédients et les étapes à la main.";
  if(!p.found && !confirm("Il n'y a pas de recette dans la description.\nTu vas devoir ajouter la recette manuellement. Continuer ?")) return;
  const title=p.title||"Recette importée";
  state.imp=null;
  if(im.target==="shakies"){
    const d=newDraft(); d.nom=title.slice(0,40); d.src=im.url; d.desc=im.platform?`Recette trouvée sur ${im.platform}.`:"";
    if(p.found) d.ing=p.ing.map(x=>{ const [q,u]=toShakieUnit(x.qn,x.u); return {q,u,n:x.item}; });
    state.draft=d; state.univers="shakies"; store.set("univers","shakies"); replace("create");
    if(warn){ const e=$("#formErr"); if(e) e.textContent=warn; }
  } else {
    const d=ckNewDraft(); d.n=title; d.src=im.url;
    if(p.found){ d.i=p.ing.map(x=>({item:x.item,q:x.q})); if(p.steps.length) d.s=p.steps; }
    d.warn=warn; state.ckdraft=d; state.univers="chef"; store.set("univers","chef"); replace("ckedit");
  }
}
defineView("import", {
  sub:true, backLabel:"Annuler", largeTitle:true, title:"Importer",
  render: viewImport,
});
ACTIONS.impOpen = () => { state.imp=null; push("import"); };
ACTIONS.impRead = () => impRead();
ACTIONS.impGo = () => impGo();
ACTIONS.impTarget = el => { const im=state.imp; im.target=el.dataset.id; im.text=$("#impText")?.value||im.text; im.url=$("#impUrl")?.value||im.url; keepY(render); };
// texte partagé vers l'app depuis TikTok / Instagram / YouTube (APK) : on ouvre l'import
window.onSharedText = txt => {
  const url=(String(txt).match(/https?:\/\/\S+/)||[""])[0];
  state.imp={url, text:"", target:state.univers==="chef"?"chef":"shakies", msg:"", busy:false};
  if(state.view==="import") render(); else push("import");
  if(url) impRead();
};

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
    try{ window.Android.fetchUrl(url, cb); }catch(e){ res(null); }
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
  if(!platform) return {error:"Ce lien ne vient pas de TikTok, Instagram, Facebook ou YouTube."};
  let title="", text="", partial=false;
  if(platform==="TikTok"){
    try{ const j=await fetch("https://www.tiktok.com/oembed?url="+encodeURIComponent(url)).then(r=>r.json()); text=j.title||""; title=j.author_name?("Recette de "+j.author_name):""; }catch(e){}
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
const QTY_RE = /^((?:\d+[.,/]?\d*|[½¼¾⅓⅔])(?:\s*(?:à|-|–)\s*\d+[.,]?\d*)?)\s*(kg|g|gr|grammes?|mg|l|cl|ml|dl|c\.?\s?à\s?s\.?|c\.?\s?à\s?c\.?|càs|cas|càc|cac|cs|cc|cuill[eè]res?(?: à (?:soupe|café))?|tbsp|tsp|tablespoons?|teaspoons?|cups?|tasses?|verres?|oz|lbs?|pinc[eé]es?|pinch|gousses?|cloves?|tranches?|slices?|bottes?|poign[eé]es?|sachets?|bo[iî]tes?|cans?|pi[eè]ces?|feuilles?)?\.?\s+(?:de\s+|d['’]\s*|of\s+)?(.+)$/i;
function cleanLine(s){ return s.replace(/^[\s\-–—•·*▪◾◽▫️✅✔☑️➡️👉🔸🔹⭐️🌟✨💛❤️🧡💚💙💜🖤🤍🥄🍴🔥📌📍👇]+/u,"").replace(/#[\p{L}\d_]+/gu,"").replace(/\s+/g," ").trim(); }
function parseRecipeText(raw, fallbackTitle){
  let lines=String(raw||"").split(/\r?\n|(?<=[.!?])\s+(?=\d+[.)]\s)/).map(s=>s.trim()).filter(Boolean);
  // listes écrites sur une ligne : « 1 cup mango, 1 banana, 1/2 cup oat milk »
  lines=lines.flatMap(l=>{
    if((l.match(/[,;]\s*(?:\d|[½¼¾])/g)||[]).length<2) return [l];
    const parts=l.split(/[,;]\s*(?=\d|[½¼¾])/), first=parts[0], k=first.search(/(?:^|\s)(?:\d+[.,/]?\d*|[½¼¾])\s*[a-zéèà.]*\s+\S/i);
    return (k>0 ? [first.slice(0,k).trim(), first.slice(k).trim()] : [first]).concat(parts.slice(1)).map(s=>s.trim()).filter(Boolean);
  });
  const ingHead=/^(ingr[ée]dients?|ingredients|what you('|’)ll need|you('|’)ll need|liste|pour \d+ (?:personnes|pers)|for \d+|serves \d+)\b/i;
  const stepHead=/^(pr[ée]paration|[ée]tapes?|instructions?|m[ée]thode|method|directions?|steps?|how to|recette|d[ée]roul[ée])\b/i;
  let mode=null; const ing=[], steps=[], other=[];
  for(const l0 of lines){
    const l=cleanLine(l0); if(!l) continue;
    if(ingHead.test(l)){ mode="ing"; const rest=l.replace(ingHead,"").replace(/\([^)]*\)/g,"").replace(/^[\s:–-]+|[\s:]+$/g,""); if(rest.length>2) ing.push(rest); continue; }
    if(stepHead.test(l) && l.length<40){ mode="step"; continue; }
    const numStep=/^\d+\s*[.)/-]\s+\S/.test(l0.trim()) && l.length>25;
    const looksIng=QTY_RE.test(l) && l.length<70;
    if(mode==="ing" && !numStep && l.length<90) ing.push(l);
    else if(mode==="step" || numStep) steps.push(l.replace(/^\d+\s*[.)/-]\s*/,""));
    else if(looksIng) ing.push(l);
    else other.push(l);
  }
  const title = (fallbackTitle && fallbackTitle.length<70 ? fallbackTitle : "") || (other[0]||"").replace(/[.!?].*$/,"").slice(0,60) || "Recette importée";
  const cut = s => s.split(/[.!?](?:\s|$)/)[0].trim(); // « 1 tbsp honey. Blend and enjoy » -> « honey »
  const parsed = ing.map(l=>{ const m=l.match(QTY_RE); return m ? {q:m[1]+(m[2]?" "+m[2]:""), item:cut(m[3]), qn:m[1], u:m[2]||""} : {q:"", item:cut(l), qn:"", u:""}; }).filter(x=>x.item);
  return {title:cleanLine(title), ing:parsed, steps, found: parsed.length>=2};
}
// conversion vers une recette Shakies
function toShakieUnit(qn,u){
  const s=String(qn).replace(",",".").replace("½","0.5").replace("¼","0.25").replace("¾","0.75").replace("⅓","0.33").replace("⅔","0.66");
  const fr=s.match(/^(\d+)\s*\/\s*(\d+)$/); let q=fr ? (+fr[1])/(+fr[2]) : (parseFloat(s)||1); u=(u||"").toLowerCase();
  if(/^(g|gr|gramm)/.test(u)) return [q,"g"]; if(u==="kg") return [q*1000,"g"]; if(u==="ml") return [q,"ml"]; if(u==="cl") return [q*10,"ml"]; if(u==="l") return [q*1000,"ml"];
  if(/cups?|tasses?/.test(u)) return [q*240,"ml"]; if(/verres?/.test(u)) return [q*200,"ml"]; if(/oz/.test(u)) return [q*28,"g"];
  if(/s\b|soupe|tbsp|tablespoon|cs|càs|cas/.test(u)) return [q,"c. à s."]; if(/c\b|café|tsp|teaspoon|cc|càc|cac/.test(u)) return [q,"c. à c."];
  if(/pinc|pinch/.test(u)) return [q,"pincée"]; if(/feuille/.test(u)) return [q,"feuilles"];
  return [q,""];
}
