/* ============================================================
   Vue Semaine : choix des recettes, génération de la liste, courses, export.
   Commune aux deux univers (pas de sélecteur). Accent = encre.
   Styles : css/week.css. Modèle : js/shop-model.js.
   ============================================================ */
const rayLabel = r => r.replace(/^\S+\s+/,""); // les noms de rayon portent un emoji (clé de données) : on ne l'affiche pas

function viewShop(){
  const w=shopDefaults(), has=!!(w.plan && (w.plan.length || (w.cp||[]).length));
  let res="";
  if(w.plan){
    if(!has) res=`<div class="warn">${icon("alert",{size:18})}<span>Budget trop serré. Monte un peu le curseur ou choisis moins de recettes.</span></div>`;
    else{
      const L=buildMerged(w.plan, w.cp), counts={}, mine={};
      w.plan.forEach(id=>counts[id]=(counts[id]||0)+1);
      (w.fixed||[]).forEach(id=>mine[id]=(mine[id]||0)+1);
      const nRec=w.plan.length+(w.cp||[]).length;
      const hasFrozenBanana = w.plan.some(id=>R.find(r=>r.id===id)?.ing.some(i=>/banane surgel/.test(i[2])));
      const pref = state.priceMode==="precis";
      res = `
      ${w.over?`<div class="warn">${icon("alert",{size:18})}<span>Tes recettes choisies coûtent déjà <b>≈ ${eur(L.total)}</b>, au-dessus de ${bLabel(w.budget)}. Rien n'a été ajouté au hasard.</span></div>`
        : w.reduced?`<div class="warn">${icon("info",{size:18})}<span>Avec ${bLabel(w.budget)}, on garde <b>${plural(w.plan.length,"shakie")}</b> au lieu de ${w.n}. Augmente le budget pour en avoir plus.</span></div>`:""}
      <div class="stats"><div><b>${nRec}</b>recettes</div><div><b>${L.count}</b>articles</div><div><b>${eur(L.total).replace(",00","")}</b>${pref?"environ":"en moyenne"}</div></div>
      ${!pref && L.hi-L.lo>0.5 ? `<div class="warn">${icon("info",{size:18})}<span>Prix moyens à ${REGIONS[state.region].nom} : selon la saison et les arrivages, cette liste peut coûter entre <b>${eur(L.lo)}</b> et <b>${eur(L.hi)}</b>. Ces prix ne sont pas exacts.</span></div>`:""}
      <section class="panel shop">
        <h3>Ma liste</h3>
        ${ALL_RAYONS.map(ray=>{ const its=L.items.filter(i=>i.rayon===ray); if(!its.length) return "";
          return `<div class="rayon">${rayLabel(ray)}</div><ul class="ing">${its.map(i=>UI.checkRow({act:"shopCheck", id:i.k, checked:w.checked.includes(i.k),
            title:esc(i.nom), sub:i.qty?esc(i.qty)+(pref&&i.saison?(i.saison==="in"?" · de saison":" · hors saison"):""):"",
            trail:i.cost==null?"":(!pref&&i.volatile?`<span class="p">≈ ${eur(i.cost)}<small class="rg">${eur(i.lo)} – ${eur(i.hi)}</small></span>`:`<span class="p">${eur(i.cost)}</span>`)})).join("")}</ul>`; }).join("")}
        ${hasFrozenBanana?`<div class="tip">${icon("snowflake",{size:18})}<span>Congèle une partie des bananes en rondelles dès ton retour des courses : plusieurs shakies les veulent surgelées.</span></div>`:""}
        <p class="muted small">Quantités arrondies au lot à acheter (bloc, paquet, barquette…), pas au gramme près.
          Prix indicatifs pour ${REGIONS[state.region].nom}${pref?` en ${MOIS[new Date().getMonth()]}, saison comprise`:", moyenne sur l'année"} : ils peuvent varier selon le magasin.
          ${L.unknown?`${plural(L.unknown,"article")} sans prix connu.`:""} Glaçons et eau non comptés.</p>
      </section>
      ${UI.group(
        Object.keys(counts).map(id=>{ const r=R.find(x=>x.id===id); if(!r) return "";
          return UI.row({act:"open", id, chevron:true, lead:`<span class="dot" style="background:${grad(r)}">${r.emoji}</span>`, title:esc(r.nom),
            sub:`Shakie · ${mine[id]?(mine[id]<counts[id]?"choisi + hasard":"choisi"):"hasard"}`, trail:counts[id]>1?`<span class="x">× ${counts[id]}</span>`:""}); }).join("")
        + (w.cp||[]).map(id=>{ const r=ckGet(id); if(!r) return "";
          return UI.row({act:"open", id, chevron:true, lead:`<span class="dot" style="background:${ckGrad(r)}">${ckImg(r,120)}${r.emoji}</span>`, title:esc(ckShort(r.n)),
            sub:`Plat · ${(w.cfixed||[]).includes(id)?"choisi":"hasard"} · ${ckTime(r.t)}`}); }).join(""),
        {title:"Au menu cette semaine", cls:"menu"})}
      <div class="row2">${UI.button("Autre liste",{act:"genWeek",icon:"dice",full:true})}</div>`;
    }
  }
  const pick=state.pick, cpick=state.ckPick||[], pc={};
  pick.forEach(id=>pc[id]=(pc[id]||0)+1);
  const n=Math.min(12,Math.max(pick.length, w.n??3)), cn=state.ckN??3, ptab=state.ptab||(state.univers==="chef"?"ck":"sh");
  const nChosen=pick.length+cpick.length;
  return `
  ${UI.largeTitle("Ma semaine")}
  <section class="panel">
    <div class="ctrl"><label>Mes recettes <span class="muted">${nChosen?plural(nChosen,"choisie"):"facultatif"}</span></label></div>
    <div class="picked">
      ${Object.keys(pc).map(id=>{ const r=R.find(x=>x.id===id); return r?`<button class="pchip" data-act="unpick" data-id="${id}" style="background:${grad(r)}" aria-label="Retirer ${esc(r.nom)}">${r.emoji} ${esc(r.nom)}${pc[id]>1?` ×${pc[id]}`:""} ${icon("close",{size:14})}</button>`:""; }).join("")}
      ${cpick.map(id=>{ const r=ckGet(id); return r?`<button class="pchip" data-act="ckunpick" data-id="${id}" style="background:${ckGrad(r)}" aria-label="Retirer ${esc(ckShort(r.n))}">${r.emoji} ${esc(ckShort(r.n))} ${icon("close",{size:14})}</button>`:""; }).join("")}
      ${UI.chip(state.picker?"Terminé":"Choisir",{act:"togglePicker",icon:state.picker?"check":"plus",attrs:'aria-expanded="'+!!state.picker+'"'})}</div>
    ${state.picker?`<div class="picker">
      ${UI.segmented([["sh","Shakies"],["ck","Plats"]], ptab, "ptab")}
      <label class="search">${icon("search",{size:18})}<input type="search" data-input="pickSearch" placeholder="Chercher ${ptab==="ck"?"un plat":"un shakie"}…" value="${esc(state.pq||"")}" aria-label="Chercher"></label>
      <div class="plist">${ptab==="ck"
        ? ckData().map(r=>`<button class="prow" data-act="ckadd" data-id="${r.id}" data-s="${esc((r.n+" "+r.cu+" "+r.ingTxt).toLowerCase())}">
            <span class="dot" style="background:${ckGrad(r)}">${ckImg(r,120)}${r.emoji}</span><span class="pn">${esc(ckShort(r.n))}<small>${esc(r.cu)} · ${ckTime(r.t)}</small></span>
            <span class="pc">${cpick.includes(r.id)?icon("check",{size:16}):""}</span><b>${icon("plus",{size:16})}</b></button>`).join("")
        : R.map(r=>`<button class="prow" data-act="add" data-id="${r.id}" data-s="${esc((r.nom+" "+r.ing.map(i=>i[2]).join(" ")).toLowerCase())}">
            <span class="dot" style="background:${grad(r)}">${r.emoji}</span><span class="pn">${esc(r.nom)}<small>${TX[r.t].label}</small></span>
            <span class="pc">${pc[r.id]?"×"+pc[r.id]:""}</span><b>${icon("plus",{size:16})}</b></button>`).join("")}</div></div>`:""}
    <div class="ctrl"><label for="nRange">Shakies cette semaine <b id="nVal">${n}</b></label>
      <input type="range" id="nRange" data-input="nRange" min="${pick.length}" max="12" step="1" value="${n}">
      <div class="scale"><span id="mix">${mixLabel(n)}</span><span>12</span></div></div>
    <div class="ctrl"><label for="ckRange">Plats en plus au hasard <b id="ckVal">${cn}</b></label>
      <input type="range" id="ckRange" data-input="ckRange" min="0" max="7" step="1" value="${cn}">
      <div class="scale"><span>${cpick.length?`${cpick.length} choisi${cpick.length>1?"s":""} + au hasard`:"au hasard"}</span><span>7</span></div></div>
    <div class="ctrl"><label for="bRange">Budget de la semaine <b id="bVal">${bLabel(w.budget)}</b></label>
      <input type="range" id="bRange" data-input="bRange" min="5" max="81" step="1" value="${w.budget}"><div class="scale"><span>5 €</span><span>sans limite</span></div></div>
    <div class="ctrl"><label>${icon("map-pin",{size:18})} Prix pour
      <select id="region" class="sel" data-change="region">${Object.entries(REGIONS).map(([k,v])=>`<option value="${k}" ${k===state.region?"selected":""}>${v.nom}</option>`).join("")}</select></label></div>
    ${UI.segmented([["precis","Précis (saison)"],["moyen","Moyen (sur l'année)"]], state.priceMode, "pmode", {label:"Mode de prix"})}
    <p class="muted small">Choisis tes shakies et tes plats, le hasard complète avec des recettes qui réutilisent les mêmes ingrédients. Une seule liste pour tout.</p>
    ${UI.button(w.plan?"Refaire ma liste":"Générer ma liste",{act:"genWeek",icon:w.plan?"refresh":"dice",full:true})}
  </section>
  ${res}`;
}
function mixLabel(n){
  const k=state.pick.length, r=n-k;
  if(!n) return "Pas de shakie cette semaine";
  if(!k) return `${n} au hasard`;
  if(r<=0) return `${k} choisi${k>1?"s":""}, rien au hasard`;
  return `${k} choisi${k>1?"s":""} + ${r} au hasard`;
}
function genWeek(){
  const w=shopDefaults(), fixed=state.pick.slice(), cfixed=[...new Set(state.ckPick||[])];
  const n=Math.max(fixed.length, +($("#nRange")?.value ?? w.n)), b=+($("#bRange")?.value || w.budget);
  const cn=+($("#ckRange")?.value ?? state.ckN ?? 3); state.ckN=cn; store.set("ckN",cn);
  const budget=b>=81?Infinity:b;
  // plats d'abord, puis les shakies avec le budget qui reste
  let cp=pickDishes(cfixed, cn), dishCost=buildMerged([],cp).total;
  while(cp.length>cfixed.length && dishCost>budget){ cp.pop(); dishCost=buildMerged([],cp).total; }
  const g = n ? generateWeek(n, budget-dishCost, fixed) : {plan:[], reduced:false};
  state.week={n,budget:b,plan:g.plan,reduced:g.reduced&&n>0,over:!!g.over||dishCost>budget,fixed,cp,cfixed,checked:[]};
  state.picker=false;
  store.set("week",state.week); render();
}

/* ---------- export ---------- */
function shopExportBar(){
  const w=state.week; if(!(w?.plan?.length || w?.cp?.length)) return "";
  return `<div class="row2">${UI.button(state.exOpen?"Fermer l'export":"Exporter ma liste",{act:"toggleExport",icon:state.exOpen?"close":"share",variant:"secondary",full:true})}</div>
    ${state.exOpen?viewExport():""}`;
}
function viewExport(){
  const fmt=state.exFmt||"simple", left=state.exLeft!==false, canShare=!!(navigator.share||window.Android);
  const b=(kind,label,ic)=>`<button data-act="ex" data-id="${kind}">${icon(ic,{size:20})}<span>${label}</span></button>`;
  return `<section class="panel export">
    <h3>Exporter ma liste</h3>
    ${UI.segmented([["simple","Liste simple"],["detail","Détaillée"]], fmt, "exfmt")}
    <p class="muted small">${fmt==="simple"
      ? "Un article par ligne : à coller dans Bring!, Listonic, Google Keep… chaque ligne devient un article."
      : "Avec rayons, quantités, prix et les recettes au menu : parfait pour un message."}</p>
    <label class="exleft"><input type="checkbox" data-change="exLeft" ${left?"checked":""}> Seulement ce qu'il reste à acheter</label>
    <div class="exgrid">
      ${canShare?`<button data-act="ex" data-id="share" class="exmain">${icon("share",{size:20})}<span>Partager…<small>Messenger, WhatsApp, appli de courses…</small></span></button>`:""}
      ${b("messenger","Messenger","message")}${b("whatsapp","WhatsApp","message")}${b("sms","SMS","phone")}
      ${b("mail","E-mail","mail")}${b("copy","Copier","copy")}${b("file","Fichier .txt","download")}
    </div>
    <pre class="expre">${esc(weekText(fmt,left))}</pre>
  </section>`;
}
async function copyText(txt){
  try{ await navigator.clipboard.writeText(txt); return true; }
  catch{ const ta=document.createElement("textarea"); ta.value=txt; document.body.appendChild(ta); ta.select();
    let ok=false; try{ ok=document.execCommand("copy"); }catch{} ta.remove(); return ok; }
}
async function doExport(kind){
  const txt=weekText(), title="Courses Shakies", enc=encodeURIComponent(txt);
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

defineView("week", {
  tab:"week", title:"Ma semaine", largeTitle:true, version:true,
  render: () => viewShop() + shopExportBar(),
});

/* ---------- actions ---------- */
// garder la recherche et la position dans le sélecteur après un ajout
function keepPicker(fn){
  const sc=$(".plist")?.scrollTop||0; keepY(fn);
  const pl=$(".plist"); if(pl) pl.scrollTop=sc;
  const ps=app.querySelector('[data-input="pickSearch"]'); if(ps && ps.value) ACTIONS.pickSearch(ps);
}
ACTIONS.shopCheck = el => {
  const c=state.week.checked, k=el.dataset.id, i=c.indexOf(k); i<0?c.push(k):c.splice(i,1);
  store.set("week",state.week); el.classList.toggle("done",i<0); el.setAttribute("aria-checked",i<0);
  const pre=$(".expre"); if(pre) pre.textContent=weekText();
};
ACTIONS.unpick = el => keepY(()=>{ Week.remove(el.dataset.id); render(); });
ACTIONS.ckunpick = el => keepY(()=>{ Week.remove(el.dataset.id); render(); });
ACTIONS.togglePicker = () => keepY(()=>{ state.picker=!state.picker; state.pq=""; render(); });
ACTIONS.ptab = el => keepY(()=>{ state.ptab=el.dataset.id; state.pq=""; render(); });
ACTIONS.pickSearch = el => { const q=el.value.trim().toLowerCase(); state.pq=el.value;
  document.querySelectorAll(".prow").forEach(b=>b.style.display = !q || b.dataset.s.includes(q) ? "" : "none"); };
ACTIONS.add = el => keepPicker(()=>{
  if(state.week) state.week.n=Math.max(state.week.n||0, state.pick.length+1);
  if(!Week.add(el.dataset.id)) toast(`${Week.MAX_SHAKIES} shakies au plus dans la semaine`);
  render();
});
ACTIONS.ckadd = el => keepPicker(()=>{ Week.add(el.dataset.id); render(); });
ACTIONS.nRange = el => { $("#nVal").textContent=el.value; $("#mix").textContent=mixLabel(+el.value); };
ACTIONS.ckRange = el => { $("#ckVal").textContent=el.value; };
ACTIONS.bRange = el => { $("#bVal").textContent= +el.value>=81 ? "Sans limite" : el.value+" €"; };
ACTIONS.region = el => keepY(()=>{ state.region=el.value; store.set("region",state.region); priceMemo={}; render(); });
ACTIONS.pmode = el => keepY(()=>{ state.priceMode=el.dataset.id; store.set("priceMode",state.priceMode); priceMemo={}; render(); });
ACTIONS.genWeek = el => { el.disabled=true; el.querySelector("span").textContent="Je cherche…"; setTimeout(genWeek,30); };
ACTIONS.toggleExport = () => { state.exOpen=!state.exOpen; render(); const ex=$(".export"); if(ex) ex.scrollIntoView({behavior:"smooth",block:"start"}); };
ACTIONS.exfmt = el => keepY(()=>{ state.exFmt=el.dataset.id; store.set("exFmt",state.exFmt); render(); });
ACTIONS.exLeft = el => keepY(()=>{ state.exLeft=el.checked; render(); });
ACTIONS.ex = el => doExport(el.dataset.id);
