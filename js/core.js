/* ============================================================
   Noyau de l'app : version, stockage, état, utilitaires,
   API Semaine, registre d'actions, routeur, rendu, service worker.
   Chargé en premier (scripts classiques, pas de modules : file:// doit marcher).
   ============================================================ */
const APP_VERSION = "4.2 · 16/12/2026"; // à changer à chaque publication : permet de vérifier que l'app est à jour

/* ---------- utilitaires ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const app = $("#app"), topEl = $("#top"), tabEl = $("#tabbar");
const store = {
  get(k,d){ try{ return JSON.parse(localStorage.getItem(k)) ?? d }catch{ return d } },
  set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)) }catch{} }
};
function frac(n){
  const map={0.25:"¼",0.5:"½",0.75:"¾",1.25:"1¼",1.5:"1½",1.75:"1¾",2.5:"2½",3.75:"3¾"};
  if(map[n]) return map[n];
  return Number.isInteger(n)? String(n) : String(Math.round(n*10)/10).replace(".",",");
}
function qty(q,u,mult){
  let v=q*mult;
  if(u==="g"||u==="ml") v = v>=100 ? Math.round(v/10)*10 : Math.round(v/5)*5;
  else if(u==="" && v>=5) v=Math.round(v);
  else if(u==="" && v>=2) v=Math.round(v*2)/2;
  else v=Math.round(v*4)/4;
  return (frac(v)+" "+u).trim();
}
const grad = r => `linear-gradient(160deg, ${r.c[0]}, ${r.c[1]})`;
const halo = r => `radial-gradient(120% 80% at 50% 30%, ${r.c[0]}, transparent 70%)`;
const esc = s => String(s??"").replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function rng(seed){ let h=0; for(const ch of seed) h=(h*31+ch.charCodeAt(0))>>>0; return ()=>{ h=(h*1664525+1013904223)>>>0; return h/4294967296; }; }
const plural = (n, one, many) => `${n} ${n>1?(many||one+"s"):one}`;
const keepY = fn => { const y=scrollY; fn(); scrollTo(0,y); }; // re-rendre sans perdre la position

/* ---------- état (les clés localStorage sont celles des versions précédentes) ---------- */
let favs = new Set(store.get("favs",[]));
let state = {view:"discover", stack:[], seasonOnly:store.get("seasonOnly",false), univers:store.get("univers","shakies"),
  ckPick:store.get("ckpick",[]), ckWeek:store.get("ckweek",null), ckN:store.get("ckN",3), ckf:{}, randomId:null, picks:[],
  filter:"tous", base:"toutes", q:"", size:3, side:store.get("side",true), week:store.get("week",null), pick:store.get("pick",[]),
  picker:false, region:store.get("region","reunion"), priceMode:store.get("priceMode","precis"), exFmt:store.get("exFmt","simple")};
if(!Array.isArray(state.pick)) state.pick=[];
if(!Array.isArray(state.ckPick)) state.ckPick=[];

/* ---------- Semaine : API stable utilisée par les fiches ----------
   Shakies : state.pick (un même shakie peut être prévu plusieurs fois, 12 au plus).
   Plats : state.ckPick (une fois chacun). */
const Week = {
  MAX_SHAKIES: 12,
  isShakie: id => typeof R!=="undefined" && R.some(r=>r.id===id),
  list: id => Week.isShakie(id) ? state.pick : state.ckPick,
  save(){ store.set("pick",state.pick); store.set("ckpick",state.ckPick); },
  add(id){
    if(Week.isShakie(id)){ if(state.pick.length>=Week.MAX_SHAKIES) return false; state.pick.push(id); }
    else if(!state.ckPick.includes(id)) state.ckPick.push(id);
    Week.save(); return true;
  },
  remove(id){
    if(Week.isShakie(id)){ const i=state.pick.lastIndexOf(id); if(i<0) return false; state.pick.splice(i,1); }
    else { if(!state.ckPick.includes(id)) return false; state.ckPick=state.ckPick.filter(x=>x!==id); }
    Week.save(); return true;
  },
  has: id => Week.count(id)>0,
  count: id => Week.list(id).filter(x=>x===id).length,
  total: () => state.pick.length + state.ckPick.length,
};

/* ---------- registre d'actions ----------
   Dans le HTML : data-act="nom" (clic), data-input="nom" (saisie), data-change="nom" (changement), + data-id au besoin.
   Chaque vue enregistre ses actions : ACTIONS.nom = (el, ev) => { … } */
const ACTIONS = {};
function runAction(kind, ev){
  const el = ev.target.closest(`[data-${kind}]`);
  if(!el || el.disabled || el.getAttribute("aria-disabled")==="true") return;
  const name = el.dataset[kind], fn = ACTIONS[name];
  if(!fn) return console.warn(`Action inconnue : ${name}`);
  fn(el, ev);
}
document.addEventListener("click", e=>runAction("act", e));
document.addEventListener("input", e=>runAction("input", e));
document.addEventListener("change", e=>runAction("change", e));
// éléments non-boutons (lignes à cocher…) : Entrée / Espace = clic
document.addEventListener("keydown", e=>{
  if(e.key==="Escape" && UI.closeSheet()) return;
  const el=e.target;
  if((e.key==="Enter"||e.key===" ") && el.matches?.("[data-act]:not(button):not(a):not(input):not(select):not(textarea)")){ e.preventDefault(); el.click(); }
});

/* ---------- routeur ----------
   Vues d'onglet (tab) : discover, recipes, week, carnet. Sous-vues (sub) : detail, create, ckedit, import.
   go(vue)     : changer d'onglet (vide la pile)
   push(vue)   : ouvrir une sous-vue (mémorise la vue et la position de défilement)
   open(id)    : ouvrir la fiche d'une recette
   goBack()    : revenir, à la position où on était dans la liste */
const VIEWS = {};
const TABS = [
  {id:"discover", icon:"dice", label:"Découvrir"},
  {id:"recipes", icon:"book", label:"Recettes"},
  {id:"week", icon:"calendar", label:"Semaine"},
  {id:"carnet", icon:"heart", label:"Carnet"},
];
/* defineView(nom, {tab, sub, univ, title, backLabel, version, top(), render(), mount()})
   tab : onglet allumé ; sub : sous-vue (bouton retour) ; univ : sélecteur d'univers dans l'en-tête ;
   title : titre (petit titre de la barre quand le grand titre a défilé) ; version : version de l'app en pied ;
   top() : boutons à droite de la barre ; render() : HTML ; mount() : après insertion (facultatif) */
function defineView(name, def){ VIEWS[name]=def; }
const viewDef = () => VIEWS[state.view] || VIEWS.discover;
function currentTab(){
  const v=viewDef(); if(v.tab) return v.tab;
  for(let i=state.stack.length-1;i>=0;i--){ const t=VIEWS[state.stack[i].view]?.tab; if(t) return t; }
  return "discover";
}
function go(view){ UI.closeSheet(); state.stack=[]; state.view=view; render(); window.scrollTo({top:0}); }
function push(view){ UI.closeSheet(); state.stack.push({view:state.view, y:scrollY}); state.view=view; render(); window.scrollTo({top:0}); }
function replace(view){ state.view=view; render(); window.scrollTo({top:0}); }
function open(id){
  state.id=id; state.size=3;
  if(state.view==="detail"){ replace("detail"); return; }
  push("detail");
}
function goBack(){
  UI.closeSheet();
  const p=state.stack.pop();
  if(!p){ go(currentTab()); return; }
  state.view=p.view; render(); window.scrollTo(0, p.y||0);
}
ACTIONS.tab = el => {
  const id=el.dataset.id;
  if(id===state.view && !state.stack.length){ window.scrollTo({top:0, behavior:"smooth"}); return; }
  state.filter="tous"; go(id);
};
ACTIONS.back = () => goBack();
ACTIONS.open = el => open(el.dataset.id);
ACTIONS.univ = el => {
  const u=el.dataset.id; if(state.univers===u) return;
  state.univers=u; store.set("univers",u); state.q=""; state.enter=true;
  render(); window.scrollTo({top:0});
};

// Bouton retour Android : feuille ouverte, sous-vue, puis onglet Découvrir avant de quitter
window.appBack = () => {
  if(UI.closeSheet()) return true;
  if(viewDef().sub || state.stack.length){ goBack(); return true; }
  if(state.view!=="discover"){ go("discover"); return true; }
  return false;
};

/* ---------- rendu ---------- */
function renderTabs(){
  const on=currentTab();
  tabEl.innerHTML = `<div class="tab-brand">Shakies <span>&amp; Foodies</span></div>`+TABS.map(t=>
    `<button class="tab${t.id===on?" on":""}" data-act="tab" data-id="${t.id}" ${t.id===on?'aria-current="page"':""}>${icon(t.icon)}<span>${t.label}</span>${t.id==="week"&&Week.total()?`<i class="tab-badge" aria-label="${Week.total()} recettes prévues">${Week.total()}</i>`:""}</button>`).join("");
}
function univSwitch(){
  const chef=state.univers==="chef";
  return UI.segmented([["shakies","Shakies"],["chef","Foodies"]], chef?"chef":"shakies", "univ", {cls:"seg-univ", label:"Univers"});
}
function renderTop(v){
  const left = v.sub
    ? `<button class="top-back" data-act="back">${icon("back")}<span>${esc(v.backLabel||"Retour")}</span></button>`
    : v.univ ? univSwitch() : "";
  const title = typeof v.title==="function" ? v.title() : (v.title||"");
  topEl.className = "top"+(v.largeTitle?"":" no-lt")+(v.univ&&!v.sub?" has-univ":"");
  topEl.innerHTML = `<div class="top-l">${left}</div><div class="top-title" aria-hidden="true">${esc(title)}</div><div class="top-r">${v.top?v.top():""}</div>`;
}
const versionFooter = () => `<p class="ver">Shakies &amp; Foodies · version ${esc(APP_VERSION)}</p>`;
function render(){
  const v=viewDef();
  document.body.classList.toggle("u-chef", state.univers==="chef");
  document.body.dataset.view = state.view;
  renderTabs(); renderTop(v);
  app.innerHTML = v.render() + (v.version ? versionFooter() : "");
  document.body.classList.toggle("has-actionbar", !!app.querySelector(".actionbar"));
  v.mount && v.mount();
  UI.afterRender();
}

/* ---------- démarrage ---------- */
// Mises à jour automatiques : on vérifie la nouvelle version au lancement et au retour dans l'app,
// et on recharge une fois quand elle est installée.
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js", {updateViaCache:"none"}).then(reg=>{
    document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible") reg.update().catch(()=>{}); });
  }).catch(()=>{});
  let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(hadController && !reloaded){ reloaded=true; location.reload(); } });
}
// tous les scripts (modèle + vues) sont chargés avant DOMContentLoaded
document.addEventListener("DOMContentLoaded", ()=>render());
