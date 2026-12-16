/* ============================================================
   Composants d'interface (renvoient du HTML) + feuille (bottom sheet) + toast.
   Styles : css/base.css. Tous les clics passent par data-act (voir js/core.js).
   ============================================================ */
const attrs = o => Object.entries(o||{}).filter(([,v])=>v!=null && v!==false).map(([k,v])=>v===true?k:`${k}="${esc(v)}"`).join(" ");

const UI = {
  /* Bouton. variant : primary (encre) | accent | secondary | ghost | danger ; size : "sm" ; full : pleine largeur */
  button(label, {act, id, variant="primary", icon:ic, size, full, cls, attrs:a}={}){
    return `<button class="btn btn-${variant}${size?" btn-"+size:""}${full?" btn-full":""}${cls?" "+cls:""}" ${attrs({"data-act":act,"data-id":id})} ${a||""}>${ic?icon(ic,{size:size==="sm"?18:20}):""}${label?`<span>${label}</span>`:""}</button>`;
  },
  /* Bouton icône rond (44 px). label obligatoire (accessibilité) */
  iconButton(name, label, {act, id, cls, fill, attrs:a}={}){
    return `<button class="iconbtn${cls?" "+cls:""}" aria-label="${esc(label)}" title="${esc(label)}" ${attrs({"data-act":act,"data-id":id})} ${a||""}>${icon(name,{fill})}</button>`;
  },
  /* Contrôle segmenté : items = [[valeur, libellé], …] */
  segmented(items, current, act, {cls, label}={}){
    return `<div class="seg${cls?" "+cls:""}" role="tablist"${label?` aria-label="${esc(label)}"`:""}>${items.map(([v,l])=>
      `<button role="tab" aria-selected="${v===current}" class="${v===current?"on":""}" data-act="${act}" data-id="${esc(v)}">${l}</button>`).join("")}</div>`;
  },
  /* Pastille / filtre */
  chip(label, {on, act, id, icon:ic, attrs:a}={}){
    return `<button class="chip${on?" on":""}" aria-pressed="${!!on}" ${attrs({"data-act":act,"data-id":id})} ${a||""}>${ic?icon(ic,{size:16}):""}${label}</button>`;
  },
  /* Pastille d'information (non cliquable) */
  pill(label, ic){ return `<span class="pill">${ic?icon(ic,{size:15}):""}${label}</span>`; },
  /* Rangée de pastilles défilante, avec flèches si des choix sont cachés */
  scrollRow(inner){
    return `<div class="scroller"><button class="arr l" data-act="scrollRow" data-id="-1" aria-label="Précédent">${icon("back",{size:18})}</button><div class="chips">${inner}</div><button class="arr r" data-act="scrollRow" data-id="1" aria-label="Suivant">${icon("chevron",{size:18})}</button></div>`;
  },
  /* En-tête à grand titre (se réduit dans la barre du haut au défilement) */
  largeTitle(title, {sub, aside}={}){
    return `<header class="lt"><div class="lt-row"><h1 class="lt-title">${title}</h1>${aside?`<div class="lt-aside">${aside}</div>`:""}</div>${sub?`<p class="lt-sub">${sub}</p>`:""}</header>`;
  },
  /* Liste groupée : rows = HTML de lignes .row ; title/footer facultatifs */
  group(rows, {title, footer, cls}={}){
    return `<section class="group${cls?" "+cls:""}">${title?`<h2 class="group-title">${title}</h2>`:""}<div class="group-body">${rows}</div>${footer?`<p class="group-foot">${footer}</p>`:""}</section>`;
  },
  /* Ligne de liste (bouton si act) */
  row({title, sub, lead, trail, act, id, chevron}={}){
    const tag=act?"button":"div";
    return `<${tag} class="row" ${attrs({"data-act":act,"data-id":id})}>${lead?`<span class="row-lead">${lead}</span>`:""}<span class="row-main"><span class="row-title">${title}</span>${sub?`<span class="row-sub">${sub}</span>`:""}</span>${trail?`<span class="row-trail">${trail}</span>`:""}${chevron?icon("chevron",{size:18,cls:"row-chev"}):""}</${tag}>`;
  },
  /* Ligne à case à cocher */
  checkRow({title, sub, trail, checked, act="check", id, lead}={}){
    return `<li class="row row-check${checked?" done":""}" role="checkbox" aria-checked="${!!checked}" tabindex="0" ${attrs({"data-act":act,"data-id":id})}><span class="box">${icon("check",{size:16,stroke:2.6})}</span>${lead?`<span class="row-lead">${lead}</span>`:""}<span class="row-main"><span class="row-title">${title}</span>${sub?`<span class="row-sub">${sub}</span>`:""}</span>${trail?`<span class="row-trail">${trail}</span>`:""}</li>`;
  },
  /* Carte (surface blanche) */
  card(inner, {title, cls}={}){ return `<section class="panel${cls?" "+cls:""}">${title?`<h3>${title}</h3>`:""}${inner}</section>`; },
  /* Barre d'actions fixe en bas d'écran */
  actionBar(inner){ return `<div class="actionbar"><div class="actionbar-in">${inner}</div></div>`; },
  /* État vide */
  empty({icon:ic="info", title, text, action}={}){
    return `<div class="empty">${icon(ic,{size:34,cls:"empty-ic"})}${title?`<p class="empty-title">${title}</p>`:""}${text?`<p class="empty-text">${text}</p>`:""}${action||""}</div>`;
  },

  /* ---------- après chaque rendu ---------- */
  afterRender(){ UI.setupScrollers(); UI.watchTitle(); },
  // Rangées de filtres : flèches visibles seulement s'il reste des choix cachés de ce côté
  setupScrollers(){
    document.querySelectorAll(".scroller").forEach(sc=>{
      const c=sc.querySelector(".chips"); if(!c) return;
      const upd=()=>{ const over=c.scrollWidth>c.clientWidth+2;
        sc.classList.toggle("can-l", over && c.scrollLeft>4);
        sc.classList.toggle("can-r", over && c.scrollLeft+c.clientWidth<c.scrollWidth-4); };
      const on=c.querySelector(".on");
      if(on && on.offsetLeft+on.offsetWidth>c.clientWidth-40){
        c.style.scrollBehavior="auto"; c.scrollLeft=on.offsetLeft-c.clientWidth/2+on.offsetWidth/2; c.style.scrollBehavior=""; }
      c.addEventListener("scroll",upd,{passive:true}); upd();
    });
  },
  // Grand titre : quand il sort de l'écran, son petit frère apparaît dans la barre du haut
  watchTitle(){
    UI._io && UI._io.disconnect();
    const lt=app.querySelector(".lt-title");
    topEl.classList.remove("scrolled");
    if(!lt || !("IntersectionObserver" in window)) return;
    UI._io=new IntersectionObserver(([e])=>topEl.classList.toggle("scrolled", !e.isIntersecting && e.boundingClientRect.top<80),
      {rootMargin:`-${topEl.offsetHeight}px 0px 0px 0px`});
    UI._io.observe(lt);
  },

  /* ---------- feuille (bottom sheet) ----------
     openSheet(html, {title, label, onClose, cls}) : monte depuis le bas ; se ferme au fond, au glisser, à Échap,
     au bouton retour Android, ou avec closeSheet(). Le contenu utilise data-act comme le reste de l'app. */
  openSheet(html, {title, label, onClose, cls}={}){
    UI.closeSheet(true);
    const host=$("#sheets");
    UI._sheet={onClose, focus:document.activeElement};
    host.innerHTML=`<div class="sheet-backdrop" data-act="sheetClose"></div>
      <div class="sheet${cls?" "+cls:""}" role="dialog" aria-modal="true" aria-label="${esc(label||title||"Feuille")}" tabindex="-1">
        <div class="sheet-grip" aria-hidden="true"></div>
        ${title?`<div class="sheet-head"><h2>${title}</h2>${UI.iconButton("close","Fermer",{act:"sheetClose"})}</div>`:""}
        <div class="sheet-body">${html}</div></div>`;
    document.body.classList.add("sheet-open");
    const sh=host.querySelector(".sheet");
    requestAnimationFrame(()=>requestAnimationFrame(()=>host.classList.add("open")));
    (sh.querySelector("input,select,textarea")||sh).focus({preventScroll:true});
    UI._dragSheet(sh);
    return sh;
  },
  closeSheet(silent){
    const host=$("#sheets");
    if(!host || !host.firstElementChild) return false;
    if(!silent && host.classList.contains("closing")) return false;
    const s=UI._sheet||{}; UI._sheet=null;
    if(silent){ host.innerHTML=""; host.classList.remove("open","closing"); document.body.classList.remove("sheet-open"); return true; }
    host.classList.remove("open"); host.classList.add("closing");
    document.body.classList.remove("sheet-open");
    setTimeout(()=>{ host.innerHTML=""; host.classList.remove("closing"); }, matchMedia("(prefers-reduced-motion: reduce)").matches?0:260);
    s.onClose && s.onClose();
    s.focus && s.focus.focus && document.contains(s.focus) && s.focus.focus({preventScroll:true});
    return true;
  },
  _dragSheet(sh){
    const grip=[sh.querySelector(".sheet-grip"), sh.querySelector(".sheet-head")].filter(Boolean);
    let y0=null, dy=0, t0=0;
    const move=e=>{ if(y0==null) return; dy=Math.max(0,e.clientY-y0); sh.style.transform=`translateY(${dy}px)`; };
    const up=()=>{ if(y0==null) return; const v=dy/Math.max(1,Date.now()-t0); y0=null; sh.style.transition=""; sh.style.transform="";
      if(dy>90 || v>.6) UI.closeSheet(); window.removeEventListener("pointermove",move); window.removeEventListener("pointerup",up); };
    grip.forEach(g=>g.addEventListener("pointerdown",e=>{ if(e.target.closest("button")) return; y0=e.clientY; dy=0; t0=Date.now(); sh.style.transition="none";
      window.addEventListener("pointermove",move); window.addEventListener("pointerup",up); }));
  },

  /* ---------- toast ----------
     toast("Retiré du carnet", {action:"Annuler", onAction:()=>…, ms:4500}) */
  toast(msg, {action, onAction, ms}={}){
    const host=$("#toasts"); if(!host) return;
    clearTimeout(UI._tt);
    host.innerHTML=`<div class="toast" role="status"><span>${esc(msg)}</span>${action?`<button class="toast-act">${esc(action)}</button>`:""}</div>`;
    const t=host.firstElementChild;
    requestAnimationFrame(()=>t.classList.add("in"));
    const hide=()=>{ t.classList.remove("in"); setTimeout(()=>t.remove(),240); };
    if(action) t.querySelector(".toast-act").addEventListener("click",()=>{ clearTimeout(UI._tt); hide(); onAction && onAction(); });
    UI._tt=setTimeout(hide, ms || (action?5000:3000));
  },
};
const openSheet = UI.openSheet, closeSheet = () => UI.closeSheet(), toast = UI.toast;

ACTIONS.sheetClose = () => UI.closeSheet();
ACTIONS.scrollRow = el => { const c=el.parentElement.querySelector(".chips"); c.scrollBy({left:+el.dataset.id*c.clientWidth*.7}); };
// ligne à cocher simple (ingrédients, étapes) : état visuel seulement
ACTIONS.check = el => { const on=!el.classList.contains("done"); el.classList.toggle("done",on); el.setAttribute("aria-checked",on); };
window.addEventListener("resize", ()=>document.querySelectorAll(".scroller .chips").forEach(c=>c.dispatchEvent(new Event("scroll"))));
