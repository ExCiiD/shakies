/* ============================================================
   Vue Découvrir : une recette au hasard (gobelet animé, photo ou assiette)
   et le rail « Ça pourrait te plaire ».
   Styles : css/discover.css (+ css/illus.css pour le gobelet et l'assiette).
   Clés localStorage propres à l'écran : discHint (l'astuce « touche le gobelet » a servi),
   fetesHome ({y: année de la saison, on}) : pastille « Fêtes », visible du 1er décembre au 6 janvier, active d'office chaque saison.
   ============================================================ */
const MOIS_COURT=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
const disc = { busy:false, lp:false, lpT:0, tipT:0 };

/* ---------- données de la scène, selon l'univers ---------- */
function discShakie(){
  if(!state.randomId || !R.some(x=>x.id===state.randomId)) pickRandom();
  const r=R.find(x=>x.id===state.randomId);
  return {
    r, id:r.id, title:r.nom, desc:r.desc,
    kicker:fetesOn()&&isFete(r)?"Spécial fêtes":"Au hasard",
    meta:[TX[r.t].label, BASES[baseOf(r)].label],
    art:enter=>`<button class="cupwrap hero-cup" data-act="discReroll" aria-label="Un autre shakie">${cupSVG(r, enter)}</button>`,
    tapWhat:"le gobelet", cta:"Préparer", other:"Un autre shakie",
    picks:state.picks.map(id=>R.find(x=>x.id===id)).filter(Boolean).map(p=>({id:p.id, name:p.nom, meta:TX[p.t].label, bg:grad(p), emoji:p.emoji, img:""})),
  };
}
function discDish(){
  if(!state.ckRandom || !ckGet(state.ckRandom)) ckPickRandom();
  const r=ckGet(state.ckRandom), p=(!r.nophoto && (window.CKP||{})[r.id])||{};
  // photo « plat proche » (g===1) : à l'accueil, on préfère l'assiette illustrée
  const photo = r.photo || (p.g!==1 && ckPhoto(r));
  const credit = r.photo ? "Ta photo" : (p.a||"Wikimedia Commons");
  const sub = ckSubInfo(r)?.[1];
  return {
    r, id:r.id, title:ckShort(r.n),
    desc: ckSub(r.n) || `${r.mr}${r.op?", un seul récipient":""} · ${plural(r.i.length,"ingrédient")}`,
    kicker:(fetesOn()&&r.occ.length?"Spécial fêtes":"Au hasard")+(sub?" · "+sub:""),
    meta:[r.cu, ckTime(r.t)],
    art:enter=> photo
      ? `<button class="hero-photo${enter?" enter":""}" data-act="discReroll" aria-label="Un autre plat"><span class="ph-fb" style="background:${ckGrad(r)}">${esc(r.emoji)}</span><img src="${esc(photo)}" alt="${esc(ckShort(r.n))}"><span class="ph-credit">${icon("camera",{size:13})}${esc(credit)}</span></button>`
      : `<button class="cupwrap platewrap hero-cup" data-act="discReroll" aria-label="Un autre plat">${plateSVG(r, enter)}</button>`,
    tapWhat: photo ? "la photo" : "l'assiette", cta:"Cuisiner", other:"Un autre plat",
    picks:(state.ckPicks||[]).map(ckGet).filter(Boolean).map(q=>{ const g=!q.nophoto && ((window.CKP||{})[q.id]||{}).g===1;
      return {id:q.id, name:ckShort(q.n), meta:`${q.cu} · ${ckTime(q.t)}`, bg:ckGrad(q), emoji:q.emoji, img:(q.photo||!g)?ckImg(q,120):""}; }),
  };
}

/* ---------- rendu ---------- */
function discView(){
  const chef=state.univers==="chef", d=chef?discDish():discShakie();
  const enter=state.enter!==false; state.enter=false; // animation d'arrivée : chargement, changement de recette ou d'univers
  const hint=!store.get("discHint",false);
  return `<div class="disc${state.side?"":" rail-closed"}">
    <article class="hero${enter?" enter":""}" style="--c0:${d.r.c[0]};--c1:${d.r.c[1]}" aria-labelledby="heroTitle">
      <div class="hero-top"><span class="hero-kicker">${icon(chef?"utensils":"sparkles",{size:15})}<span class="hero-kicker-t">${esc(d.kicker)}</span></span><span class="hero-pills">${fetesPill(chef)}${chef?"":seasonPill()}</span></div>
      <div class="hero-body">
      <div class="hero-art">${d.art(enter)}${hint?`<p class="hero-hint">Touche ${d.tapWhat}${matchMedia("(pointer:coarse)").matches?" ou secoue ton téléphone":""} pour en changer.</p>`:""}</div>
      <div class="hero-info">
        <h1 class="recipe-title hero-title" id="heroTitle">${esc(d.title)}</h1>
        <p class="hero-desc">${esc(d.desc)}</p>
        <p class="hero-meta">${d.meta.filter(Boolean).slice(0,2).map(m=>`<span>${esc(m)}</span>`).join("")}</p>
        <div class="hero-cta">
          ${UI.button(d.cta,{act:"open",id:d.id,variant:"accent",cls:"hero-go"})}
          ${UI.iconButton("dice",d.other,{act:"discReroll",cls:"iconbtn-lg"})}
          ${discAddBtn(d.id)}
        </div>

      </div>
      </div>
    </article>
    ${discRail(d.picks)}
    <div class="rail-tip" id="railTip" role="tooltip" hidden></div>
  </div>`;
}
function seasonPill(){
  const on=state.seasonOnly, m=new Date().getMonth(), reg=(REGIONS[state.region]||REGIONS.metro).nom;
  const n=on ? R.filter(inSeason).length : 0;
  return `<button class="season${on?" on":""}" data-act="seasonToggle" aria-pressed="${on}"
    title="Seulement les shakies aux fruits de saison (${MOIS[m]}, ${esc(reg)}) ou surgelés">${icon(on?"check":"leaf",{size:15,stroke:on?2.4:1.8})}<span>De saison · ${MOIS_COURT[m]}</span>${on?`<b class="num">${n}</b>`:""}</button>`;
}
// pastille « Fêtes » : seulement pendant la saison des fêtes (1er déc. – 6 janv.), même modèle que « De saison »
function fetesPill(chef){
  if(!fetesSeason()) return "";
  const on=fetesOn(), n=on ? (chef ? ckData().filter(r=>r.occ.length).length : shakiePool().length) : 0;
  return `<button class="season fetes${on?" on":""}" data-act="fetesToggle" aria-pressed="${on}"
    title="Seulement les recettes de fête : Noël, réveillon, anniversaires, occasions spéciales">${icon(on?"check":"star",{size:15,stroke:on?2.4:1.8})}<span>Fêtes</span>${on?`<b class="num">${n}</b>`:""}</button>`;
}
// bouton + : un shakie peut être prévu plusieurs fois (compteur), un plat une fois (bascule)
function discAddBtn(id){
  const n=Week.count(id), sh=Week.isShakie(id);
  const label = !n ? "Ajouter à ma semaine" : sh ? `Dans ta semaine (${n}), en ajouter un` : "Dans ta semaine, retirer";
  return `<button class="iconbtn iconbtn-lg disc-add${n?" is-on":""}" data-act="discAdd" data-id="${esc(id)}" aria-label="${label}" title="${label}">${icon(n&&!sh?"check":"plus",{stroke:n&&!sh?2.4:1.8})}${sh&&n?`<i class="disc-badge num">${n}</i>`:""}</button>`;
}
function discRail(items){
  const open=state.side;
  return `<aside class="rail" aria-label="Ça pourrait te plaire">
    <div class="rail-head">
      <h2 class="rail-title">Ça pourrait te plaire</h2>
      <button class="rail-toggle" data-act="toggleSide" aria-expanded="${open}" aria-label="${open?"Replier":"Déplier"} les suggestions" title="${open?"Replier":"Déplier"} les suggestions">${icon("sparkles",{size:18,cls:"rail-spark"})}${icon("chevron",{size:16,cls:"rail-chev"})}</button>
    </div>
    <div class="rail-list">${items.map((p,i)=>`<button class="rail-item" data-act="discOpen" data-id="${esc(p.id)}" aria-label="${esc(p.name)}" style="--i:${i}">
      <span class="rail-tile" style="background:${p.bg}"><span class="rail-emo" aria-hidden="true">${esc(p.emoji)}</span>${p.img}</span>
      <span class="rail-text"><span class="rail-name">${esc(p.name)}</span><span class="rail-meta">${esc(p.meta)}</span></span>
    </button>`).join("")}</div>
  </aside>`;
}

// pastilles d'un plat (cuisine, durée, difficulté) : n'est plus utilisé ici, mais la fiche (js/views/recipes.js) s'en sert encore
function ckBadges(r){
  const d=CK_DIFF[r.di]||{label:r.di};
  return UI.pill(esc(r.cu))+UI.pill(ckTime(r.t),"clock")+UI.pill(d.label);
}

/* ---------- changer de recette (transition douce) ---------- */
function reroll(how){
  if(disc.busy) return; disc.busy=true;
  const hero=app.querySelector(".hero"), still=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(how==="tap" && !store.get("discHint",false)) store.set("discHint",true);
  const go=()=>{ disc.busy=false; state.enter=true; state.univers==="chef" ? ckPickRandom() : pickRandom(); render(); };
  if(!hero || still){ go(); return; }
  if(how==="shake") hero.querySelector(".hero-cup")?.classList.add("shake");
  hero.classList.add("leaving");
  setTimeout(go, how==="shake"?320:160);
}

defineView("discover", {
  tab:"discover", univ:true, title:"Découvrir",
  render: discView,
  mount: discMount,
});

ACTIONS.discReroll = el => reroll(el.closest(".hero-art")?"tap":"btn");
ACTIONS.reroll = () => reroll("btn"); // ancien nom, gardé pour compatibilité
ACTIONS.discOpen = el => { if(disc.lp){ disc.lp=false; return; } open(el.dataset.id); };
ACTIONS.toggleSide = () => { state.side=!state.side; store.set("side",state.side); app.querySelector(".disc")?.classList.toggle("rail-closed",!state.side);
  const b=app.querySelector(".rail-toggle"); if(b){ const t=`${state.side?"Replier":"Déplier"} les suggestions`; b.setAttribute("aria-expanded",state.side); b.setAttribute("aria-label",t); b.title=t; } };
ACTIONS.seasonToggle = () => { state.seasonOnly=!state.seasonOnly; store.set("seasonOnly",state.seasonOnly); state.enter=true; pickRandom(); render(); };
ACTIONS.fetesToggle = () => { store.set("fetesHome",{y:fetesYear(), on:!fetesOn()}); state.enter=true;
  state.univers==="chef" ? ckPickRandom() : pickRandom(); render(); };
ACTIONS.discAdd = el => {
  const id=el.dataset.id, sh=Week.isShakie(id), name=el.closest(".hero")?.querySelector(".hero-title")?.textContent||"";
  const refresh=()=>{ const b=app.querySelector(".disc-add"); if(b && b.dataset.id===id) b.outerHTML=discAddBtn(id); renderTabs(); };
  if(!sh && Week.has(id)){
    Week.remove(id); refresh();
    toast("Retiré de ta semaine",{action:"Annuler",onAction:()=>{ Week.add(id); refresh(); }});
    return;
  }
  if(!Week.add(id)){ toast(`${Week.MAX_SHAKIES} shakies au plus dans la semaine`); return; }
  refresh();
  const b=app.querySelector(".disc-add"); b && (b.classList.add("pop"), b.focus({preventScroll:true}));
  toast(sh&&Week.count(id)>1 ? `${name} ×${Week.count(id)} dans ta semaine` : "Ajouté à ta semaine",{action:"Annuler",onAction:()=>{ Week.remove(id); refresh(); }});
};

/* ---------- rail : nom au toucher long quand seules les vignettes sont visibles ---------- */
function discMount(){
  const list=app.querySelector(".rail-list"), tip=$("#railTip"); if(!list||!tip) return;
  const hide=()=>{ tip.hidden=true; tip.classList.remove("in"); };
  const tilesOnly=item=>getComputedStyle(item.querySelector(".rail-text")).display==="none";
  list.addEventListener("pointerdown",e=>{
    const item=e.target.closest(".rail-item"); if(!item || !tilesOnly(item)) return;
    clearTimeout(disc.lpT); clearTimeout(disc.tipT); disc.lp=false;
    disc.lpT=setTimeout(()=>{
      disc.lp=true; const r=item.getBoundingClientRect();
      tip.textContent=item.getAttribute("aria-label"); tip.hidden=false;
      tip.style.top=`${r.top+r.height/2}px`; tip.style.right=`${innerWidth-r.left+10}px`;
      requestAnimationFrame(()=>tip.classList.add("in"));
      navigator.vibrate && navigator.vibrate(8);
    },420);
  });
  const end=()=>{ clearTimeout(disc.lpT); if(!tip.hidden) disc.tipT=setTimeout(hide,1400); };
  list.addEventListener("pointerup",end); list.addEventListener("pointercancel",end); list.addEventListener("pointerleave",end);
  list.addEventListener("scroll",()=>{ clearTimeout(disc.lpT); hide(); },{passive:true});
  list.addEventListener("contextmenu",e=>{ if(e.target.closest(".rail-item")) e.preventDefault(); });
  // survol (souris) : même bulle, sans délai
  list.addEventListener("pointerover",e=>{ if(e.pointerType!=="mouse") return; const item=e.target.closest(".rail-item"); if(!item||!tilesOnly(item)) return;
    const r=item.getBoundingClientRect(); clearTimeout(disc.tipT); tip.textContent=item.getAttribute("aria-label"); tip.hidden=false;
    tip.style.top=`${r.top+r.height/2}px`; tip.style.right=`${innerWidth-r.left+10}px`; requestAnimationFrame(()=>tip.classList.add("in")); });
  list.addEventListener("pointerout",e=>{ if(e.pointerType==="mouse" && !e.relatedTarget?.closest?.(".rail-item")) hide(); });
}

// secouer le téléphone = autre recette
let lastShake=0;
window.addEventListener("devicemotion", e=>{
  const a=e.accelerationIncludingGravity; if(!a||state.view!=="discover"||document.body.classList.contains("sheet-open")) return;
  const f=Math.abs(a.x||0)+Math.abs(a.y||0)+Math.abs(a.z||0);
  if(f>38 && Date.now()-lastShake>1200){ lastShake=Date.now(); reroll("shake"); }
});
