/* ============================================================
   Vue Découvrir : recette au hasard (gobelet ou photo du plat) et suggestions.
   Styles : css/discover.css (+ css/illus.css pour le gobelet et l'assiette).
   ============================================================ */
const MOIS_COURT=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];

function viewHome(){
  if(!state.randomId || !R.some(x=>x.id===state.randomId)) pickRandom();
  const r = R.find(x=>x.id===state.randomId);
  const enterNow = state.enter!==false; state.enter=false; // animation d'arrivée seulement au chargement et au changement de recette
  const picks = state.picks.map(id=>R.find(x=>x.id===id)).filter(Boolean);
  const reg=(REGIONS[state.region]||REGIONS.metro).nom, mois=new Date().getMonth();
  return `<div class="home">
    <section class="stage" style="--halo:${halo(r)}">
      <div class="kicker">Le shakie du moment</div>
      <button class="seasonbtn ${state.seasonOnly?"on":""}" data-act="seasonToggle" aria-pressed="${state.seasonOnly}" title="Seulement des fruits de saison (${MOIS[mois]}, ${reg}) ou surgelés">${icon("leaf",{size:16})}${state.seasonOnly?"De saison":"Saison"} · ${MOIS_COURT[mois]}${state.seasonOnly?` <small>(${shakiePool().length})</small>`:""}</button>
      <button class="cupwrap" data-act="reroll" aria-label="Changer de shakie">${cupSVG(r, enterNow)}</button>
      <h1 class="recipe-title">${r.emoji} ${esc(r.nom)}</h1>
      <p>${esc(r.desc)}</p>
      <div class="badges">${UI.pill(TX[r.t].label)}${UI.pill(BASES[baseOf(r)].label)}${UI.pill(TX[r.t].prog,"zap")}</div>
      <div class="cta">
        ${UI.button("Je le fais",{act:"open",id:r.id,full:true})}
        ${UI.iconButton("dice","Un autre shakie",{act:"reroll",cls:"iconbtn-lg"})}
      </div>
      <div class="hint">Touche le gobelet pour en changer</div>
    </section>
    ${sideList(picks.map(p=>`<button class="mini" data-act="open" data-id="${p.id}"><span class="dot" style="background:${grad(p)}">${p.emoji}</span>${esc(p.nom)}</button>`).join(""))}
  </div>`;
}

function ckHome(){
  if(!state.ckRandom || !ckGet(state.ckRandom)) ckPickRandom();
  const r=ckGet(state.ckRandom), enterNow=state.enter!==false; state.enter=false;
  const picks=(state.ckPicks||[]).map(ckGet).filter(Boolean), p=(window.CKP||{})[r.id]||{};
  return `<div class="home">
    <section class="stage" style="--halo:${halo(r)}">
      <div class="kicker">Le plat du moment · ${ckSubInfo(r)[1]}</div>
      ${ckPhoto(r)
        ? `<button class="photowrap${enterNow?" enter":""}" data-act="reroll" aria-label="Changer de plat"><span class="ph-fb" style="background:${ckGrad(r)}">${r.emoji}</span><img src="${ckPhoto(r)}" alt="${esc(ckShort(r.n))}" onerror="this.remove()"><span class="ph-credit">${r.photo?"Ta photo":`${p.g?"Photo d’illustration · ":""}${esc(p.a||"Wikimedia Commons")}`}</span></button>`
        : `<button class="cupwrap platewrap" data-act="reroll" aria-label="Changer de plat">${plateSVG(r, enterNow)}</button>`}
      <h1 class="recipe-title">${r.emoji} ${esc(ckShort(r.n))}</h1>${ckSub(r.n)?`<div class="ksub">${esc(ckSub(r.n))}</div>`:""}
      <p>${esc(r.mr)}${r.op?" · One pot":""} · ${plural(r.i.length,"ingrédient")}</p>
      <div class="badges">${ckBadges(r)}</div>
      <div class="cta">
        ${UI.button("Je le cuisine",{act:"open",id:r.id,full:true})}
        ${UI.iconButton("dice","Un autre plat",{act:"reroll",cls:"iconbtn-lg"})}
      </div>
      <div class="hint">Touche ${ckPhoto(r)?"la photo":"l'assiette"} pour en changer</div>
    </section>
    ${sideList(picks.map(p=>`<button class="mini" data-act="open" data-id="${p.id}"><span class="dot" style="background:${ckGrad(p)}">${ckImg(p,120)}${p.emoji}</span>${esc(p.n.replace(/\s*\(.*\)/,""))}</button>`).join(""))}
  </div>`;
}
// pastilles d'un plat : cuisine, durée, difficulté (texte seul : pas d'emoji d'interface)
function ckBadges(r){
  const d=CK_DIFF[r.di]||{label:r.di};
  return UI.pill(esc(r.cu))+UI.pill(ckTime(r.t),"clock")+UI.pill(d.label);
}
function sideList(inner){
  return `<aside class="side ${state.side?"":"closed"}">
      <button class="handle" data-act="toggleSide" aria-expanded="${state.side}" aria-label="Ça pourrait te plaire">${icon("chevron",{size:18})}${state.side?"":'<span class="vlabel">Ça pourrait te plaire</span>'}</button>
      <div class="list">${inner}</div>
    </aside>`;
}
function reroll(){ state.enter=true; state.univers==="chef" ? ckPickRandom() : pickRandom(); render(); }

defineView("discover", {
  tab:"discover", univ:true, title:"Découvrir",
  render: () => state.univers==="chef" ? ckHome() : viewHome(),
});

ACTIONS.reroll = () => reroll();
ACTIONS.toggleSide = () => { state.side=!state.side; store.set("side",state.side); render(); };
ACTIONS.seasonToggle = () => { state.seasonOnly=!state.seasonOnly; store.set("seasonOnly",state.seasonOnly); state.enter=true; pickRandom(); render(); };

// secouer le téléphone = nouvelle recette
let lastShake=0;
window.addEventListener("devicemotion", e=>{
  const a=e.accelerationIncludingGravity; if(!a||state.view!=="discover"||document.body.classList.contains("sheet-open")) return;
  const f=Math.abs(a.x||0)+Math.abs(a.y||0)+Math.abs(a.z||0);
  if(f>38 && Date.now()-lastShake>1200){ lastShake=Date.now(); reroll(); }
});
