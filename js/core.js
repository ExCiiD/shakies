/* ============================================================
   Noyau de l'app : version, stockage, état, utilitaires,
   API Semaine, registre d'actions, routeur, rendu, service worker.
   Chargé en premier (scripts classiques, pas de modules : file:// doit marcher).
   ============================================================ */
const APP_VERSION = "4.3 · 17/12/2026"; // à changer à chaque publication : permet de vérifier que l'app est à jour

/* ---------- utilitaires ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const app = $("#app"), topEl = $("#top"), tabEl = $("#tabbar");
/* Stockage local. get(clé, défaut) : une valeur illisible, ou d'un autre genre que le défaut
   (chaîne au lieu de liste, liste au lieu d'objet…), est ignorée au profit du défaut : une donnée
   abîmée ne peut plus bloquer l'app. set() renvoie false si l'écriture échoue (mémoire pleine),
   et prévient l'utilisateur une fois. */
const kindOf = v => v===null ? "null" : Array.isArray(v) ? "array" : typeof v;
const store = {
  get(k,d){
    let v; try{ v=JSON.parse(localStorage.getItem(k)); }catch{ return d; }
    if(v==null) return d;
    if(d!=null && kindOf(v)!==kindOf(d)){ console.warn(`Donnée « ${k} » ignorée : ${kindOf(v)} au lieu de ${kindOf(d)}`); return d; }
    return v;
  },
  set(k,v){
    try{ localStorage.setItem(k,JSON.stringify(v)); return true; }
    catch(e){
      if(!store._warned && typeof toast==="function"){ store._warned=true;
        toast("La mémoire de l'app est pleine : ce changement n'est pas enregistré. Sauvegarde tes données (bas du Carnet).", {ms:7000}); }
      return false;
    }
  }
};
// erreurs pendant le chargement des scripts : l'écran de secours les affichera (voir démarrage)
const BOOT_ERRORS = [];
window.addEventListener("error", e=>{ if(!document.body?.dataset.view) BOOT_ERRORS.push(e.message||String(e.error)); });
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
const isStr = x => typeof x==="string" && x.length>0;
let favs = new Set(store.get("favs",[]).filter(isStr));
let state = {view:"discover", stack:[], seasonOnly:store.get("seasonOnly",false), univers:store.get("univers","shakies"),
  ckPick:store.get("ckpick",[]), ckWeek:store.get("ckweek",null), ckN:store.get("ckN",3), ckf:{}, randomId:null, picks:[],
  filter:"tous", base:"toutes", q:"", size:3, side:store.get("side",true), week:store.get("week",null), pick:store.get("pick",[]),
  picker:false, region:store.get("region","reunion"), priceMode:store.get("priceMode","precis"), exFmt:store.get("exFmt","simple")};
state.pick=state.pick.filter(isStr); state.ckPick=state.ckPick.filter(isStr);
if(!(state.ckN>=0 && state.ckN<=10)) state.ckN=3;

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
  total: () => new Set(state.pick).size + state.ckPick.length, // recettes différentes (un shakie prévu 3 fois compte 1)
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
/* Points d'extension de la navigation, déclarés par les vues (au lieu de redéfinir les actions) :
   NAV.firstBack : appelées au début de tout retour Android ou navigateur ; true = retour déjà traité (mode cuisine…).
   NAV.guards    : peuvent retenir un départ (éditeur modifié : « Abandonner ? ») ; true = elles s'en chargent
                   et appelleront proceed() si l'utilisateur confirme. */
const NAV = { firstBack:[], guards:[] };
function guarded(proceed){ for(const g of NAV.guards) if(g(proceed)) return; proceed(); }
ACTIONS.tab = el => guarded(()=>{
  const id=el.dataset.id;
  if(id===state.view && !state.stack.length){ window.scrollTo({top:0, behavior:"smooth"}); return; }
  state.filter="tous"; go(id);
});
ACTIONS.back = () => guarded(()=>goBack());
ACTIONS.open = el => open(el.dataset.id);
ACTIONS.univ = el => {
  const u=el.dataset.id; if(state.univers===u) return;
  state.univers=u; store.set("univers",u); state.q=""; state.enter=true;
  render(); window.scrollTo({top:0});
};

// Bouton retour Android : feuille ouverte, sous-vue, puis onglet Découvrir avant de quitter
window.appBack = () => {
  if(UI.closeSheet()) return true;
  for(const f of NAV.firstBack) if(f()) return true;
  if(!(viewDef().sub || state.stack.length || state.view!=="discover")) return false;
  guarded(()=>{ if(viewDef().sub || state.stack.length) goBack(); else go("discover"); });
  return true;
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
const versionFooter = () => `<p class="ver"><span>Shakies &amp; Foodies · version ${esc(APP_VERSION)}</span> <button class="ver-data" data-act="dataMenu">Mes données</button></p>`;
function render(){
  const v=viewDef();
  document.body.classList.toggle("u-chef", state.univers==="chef");
  document.body.dataset.view = state.view;
  renderTabs(); renderTop(v);
  app.innerHTML = v.render() + (v.version ? versionFooter() : "");
  document.body.classList.toggle("has-actionbar", !!app.querySelector(".actionbar"));
  v.mount && v.mount();
  UI.afterRender();
  navSync();
}

/* ---------- historique du navigateur (web et PWA ; l'APK passe par appBack) ----------
   Une seule entrée « piège » au-dessus de l'entrée de base tant qu'on n'est pas à l'accueil d'un onglet
   Découvrir : le geste retour d'Android revient dans l'app au lieu de la quitter. La fiche a une adresse
   (#/recette/<id>) qu'on peut ouvrir directement. */
let navIgnorePop=false;
function navHash(){ return state.view==="detail" && state.id ? "#/recette/"+encodeURIComponent(state.id) : ""; }
function navSync(){
  if(!window.history?.pushState || navIgnorePop) return; // un retour est en cours : on se recale à son arrivée
  const trap = state.stack.length>0 || state.view!=="discover", url=location.pathname+location.search+navHash();
  if(trap && !history.state?.sub) history.pushState({sub:true}, "", url);
  else if(trap) history.replaceState({sub:true}, "", url);
  else if(history.state?.sub){ navIgnorePop=true; history.back(); }
  else history.replaceState(history.state, "", url);
}
window.addEventListener("popstate", ()=>{
  if(navIgnorePop){ navIgnorePop=false; navSync(); return; }
  // adresse d'une autre fiche tapée ou collée : c'est hashchange qui l'ouvre, pas un retour
  if(/^#\/recette\//.test(location.hash) && location.hash!==navHash()) return;
  // geste retour : même chemin que le bouton retour Android (feuille, mode cuisine, éditeur, sous-vue, onglet)
  if(!window.appBack || !window.appBack()) return;
  if(!history.state?.sub && (state.stack.length>0 || state.view!=="discover")) history.pushState({sub:true}, "", location.pathname+location.search+navHash());
});
// lien direct vers une fiche (au démarrage, ou adresse changée à la main)
const NAV_START_HASH = location.hash; // lu avant le premier rendu, qui réécrit l'adresse
// page rechargée sur une entrée « piège » : elle redevient l'entrée de base (la pile de l'app est vide)
if(window.history?.replaceState && history.state?.sub) history.replaceState(null, "", location.href);
function navFromHash(hash){
  const m=(typeof hash==="string"?hash:location.hash).match(/^#\/recette\/(.+)$/); if(!m) return;
  let id; try{ id=decodeURIComponent(m[1]); }catch{ return; }
  if(state.view==="detail" && state.id===id) return;
  const sh=R.some(r=>r.id===id);
  if(sh || (typeof ckGet==="function" && ckGet(id))){ state.univers=sh?"shakies":"chef"; store.set("univers",state.univers); open(id); }
}
document.addEventListener("DOMContentLoaded", ()=>setTimeout(()=>navFromHash(NAV_START_HASH),0));
window.addEventListener("hashchange", navFromHash);

/* ---------- démarrage ---------- */
// Mises à jour automatiques : on vérifie la nouvelle version au lancement et au retour dans l'app,
// et on recharge une fois quand elle est installée.
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js", {updateViaCache:"none"}).then(reg=>{
    document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible") reg.update().catch(()=>{}); });
  }).catch(()=>{});
  // nouvelle version prête : on recharge, mais jamais au milieu d'une saisie (éditeur, import) ni d'une feuille
  let reloaded=false;
  const busy = () => ["create","ckedit","import"].includes(state.view) || document.body.classList.contains("sheet-open") || document.body.classList.contains("rc-cooking");
  const reloadSoon = () => { if(reloaded) return; if(busy()) return setTimeout(reloadSoon, 4000); reloaded=true; location.reload(); }; // même en arrière-plan : le brouillon n'est qu'en mémoire
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(hadController) reloadSoon(); });
}
// tous les scripts (modèle + vues) sont chargés avant DOMContentLoaded
// Si le démarrage échoue (donnée ou script abîmé), écran de secours au lieu d'une page blanche (js/storage.js).
document.addEventListener("DOMContentLoaded", ()=>{
  try{
    if(BOOT_ERRORS.length) throw new Error(BOOT_ERRORS[0]);
    render();
    if(location.protocol==="file:") toast("Mode secours hors-ligne : tes favoris, ta semaine et tes recettes perso reviendront avec le réseau.", {ms:8000});
  }catch(e){
    console.error(e);
    if(typeof DATA!=="undefined") DATA.rescue(e); else app.textContent="L'app n'a pas pu démarrer : "+e.message;
  }
});

/* ---------- images introuvables (photo absente, hors-ligne) ----------
   Un seul écouteur pour toute l'app (pas de onerror dans le HTML, ce qui permet une CSP stricte) :
   l'image est retirée ; avec data-fallback="figure", la figure passe en mode « sans photo ». */
document.addEventListener("error", e=>{
  const img=e.target; if(!img || img.tagName!=="IMG") return;
  if(img.dataset.fallback==="figure") img.closest("figure")?.classList.add("broken"); else img.remove();
}, true);

/* ---------- accord des ingrédients comptés à la pièce ----------
   « 2 banane surgelée » → « 2 bananes surgelées ». Seuls les mots avant la première préposition sont accordés
   (« 2 feuilles de menthe »), les noms propres et les mots déjà au pluriel restent tels quels. */
const PLURAL_STOP = /^(de|d'|d’|du|des|à|au|aux|en|pour|sans|avec|ou|et|bien|très|\(.*)$/i;
function pluralWord(w){
  if(!w || /[sxz]$/i.test(w) || /^[A-ZÉÈ]/.test(w) || /\d/.test(w)) return w;
  if(/(eau|au|eu)$/i.test(w)) return w+"x";
  return w+"s";
}
function ingName(name, qtyText, u){
  const n=String(name||""); if(u) return n;
  const v=parseInt(String(qtyText||""),10); if(!(v>=2)) return n;
  const words=n.split(" "); let stop=false;
  return words.map(w=>{ if(stop || PLURAL_STOP.test(w) || /^d['’]/i.test(w)){ stop=true; return w; } return w.split("-").map(pluralWord).join("-"); }).join(" ");
}
