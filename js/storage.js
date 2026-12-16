/* ============================================================
   Données de l'utilisateur : sauvegarde, restauration, réinitialisation, écran de secours.
   Tout vit dans le localStorage de l'app (favoris, semaine, recettes perso, réglages).
   Chargé en dernier : les réglages lus au démarrage sont vérifiés ici, une fois tout le modèle connu.
   ============================================================ */
const DATA = {
  FORMAT: "shakies-sauvegarde",
  // clés de l'app, et seulement elles : l'origine exciid.github.io est partagée avec les autres sites du compte
  KEYS: ["favs","pick","ckpick","ckweek","week","custom","shedits","ckedits","ckcustom","univers","region","priceMode",
         "exFmt","side","seasonOnly","ckN","ckPeople","wkSeg","fetesHome","discHint"],
  keys(){ return DATA.KEYS.filter(k=>localStorage.getItem(k)!==null); },
  snapshot(){
    const data={}; DATA.keys().forEach(k=>{ try{ data[k]=JSON.parse(localStorage.getItem(k)); }catch{ data[k]=localStorage.getItem(k); } });
    return {format:DATA.FORMAT, version:APP_VERSION, date:new Date().toISOString(), data};
  },
  fileName(){ const d=new Date(), p=n=>String(n).padStart(2,"0"); return `shakies-sauvegarde-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}.json`; },
  save(){
    const txt=JSON.stringify(DATA.snapshot()), name=DATA.fileName();
    if(window.Android?.saveText){ try{ toast(window.Android.saveText(name, txt)); return; }catch(e){} }
    const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([txt],{type:"application/json"})); a.download=name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    toast(`Sauvegarde téléchargée : ${name}`);
  },
  // contenu d'une sauvegarde → {data} ou message d'erreur
  parse(txt){
    let o; try{ o=JSON.parse(String(txt||"").trim()); }catch{ return {error:"Ce n'est pas une sauvegarde lisible (fichier .json de Shakies)."}; }
    if(!o || o.format!==DATA.FORMAT || !o.data || typeof o.data!=="object" || Array.isArray(o.data)) return {error:"Ce fichier n'est pas une sauvegarde de Shakies."};
    return {data:o.data, date:o.date, version:o.version};
  },
  restore(txt){
    const r=DATA.parse(txt); if(r.error){ toast(r.error); return false; }
    const before=DATA.snapshot().data;
    try{
      DATA.keys().forEach(k=>localStorage.removeItem(k));
      Object.entries(r.data).filter(([k])=>DATA.KEYS.includes(k)).forEach(([k,v])=>localStorage.setItem(k, JSON.stringify(v)));
    }catch(e){ // mémoire pleine : on remet tout comme avant
      DATA.keys().forEach(k=>localStorage.removeItem(k));
      Object.entries(before).forEach(([k,v])=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch{} });
      toast("Restauration impossible : la mémoire de l'app est pleine."); return false;
    }
    location.reload(); return true;
  },
  reset(){ DATA.keys().forEach(k=>localStorage.removeItem(k)); location.reload(); },

  /* feuille « Mes données » (pied de page des onglets) */
  sheetHTML(){
    const n=DATA.keys().length;
    return `<p class="data-p">Tes favoris, ta semaine et tes recettes perso restent sur cet appareil. Garde une sauvegarde : elle sert si tu changes d'appareil ou réinstalles l'app.</p>
      ${UI.group(
          UI.row({title:"Sauvegarder mes données", sub:"Un fichier .json dans Téléchargements", lead:icon("download"), act:"dataSave"})
        + `<label class="row data-file">${`<span class="row-lead">${icon("import")}</span>`}<span class="row-main"><span class="row-title">Restaurer une sauvegarde</span><span class="row-sub">Remplace les données actuelles</span></span><input type="file" accept="application/json,.json" data-change="dataFile" hidden></label>`
        + UI.row({title:"Coller une sauvegarde", sub:"Si le choix de fichier ne marche pas", lead:icon("copy"), act:"dataPaste"}))}
      ${UI.group(UI.row({title:`<span class="rc-danger">Effacer mes données</span>`, sub:`${plural(n,"donnée")} enregistrée${n>1?"s":""} sur cet appareil`, lead:icon("trash"), act:"dataReset"}))}`;
  },
  confirmRestore(txt){
    const r=DATA.parse(txt); if(r.error) return toast(r.error);
    const when=r.date ? new Date(r.date).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"}) : "date inconnue";
    openSheet(`<p class="data-p">Sauvegarde du ${esc(when)}${r.version?` (version ${esc(r.version)})`:""}. Elle remplace tout ce qui est enregistré maintenant sur cet appareil.</p>
      <div class="data-btns">${UI.button("Restaurer",{act:"dataRestoreOk",variant:"primary",full:true})}${UI.button("Annuler",{act:"sheetClose",variant:"secondary",full:true})}</div>`,
      {title:"Restaurer cette sauvegarde ?"});
    DATA._pending=txt;
  },

  /* écran de secours : le démarrage a échoué */
  rescue(err){
    document.body.classList.add("data-rescue");
    try{ tabEl.innerHTML=""; topEl.innerHTML=""; }catch{}
    app.innerHTML=`<div class="empty data-rescue-box">
      <p class="empty-title">L'app n'a pas pu démarrer</p>
      <p class="empty-text">Une donnée enregistrée est sans doute abîmée. Sauvegarde d'abord tes données, puis réessaie. Si ça recommence, efface tout et restaure ta sauvegarde.</p>
      <div class="data-btns">
        <button class="btn btn-primary btn-full" data-act="dataSave"><span>Sauvegarder mes données</span></button>
        <button class="btn btn-secondary btn-full" data-act="dataRetry"><span>Réessayer</span></button>
        <button class="btn btn-danger btn-full" data-act="dataReset"><span>Effacer mes données</span></button>
      </div>
      <p class="data-err">${esc(String(err&&err.message||err||""))}</p></div>`;
  },
};

ACTIONS.dataMenu = () => openSheet(DATA.sheetHTML(), {title:"Mes données"});
ACTIONS.dataSave = () => DATA.save();
ACTIONS.dataRetry = () => location.reload();
ACTIONS.dataFile = el => { const f=el.files&&el.files[0]; if(!f) return; const rd=new FileReader(); rd.onload=()=>DATA.confirmRestore(rd.result); rd.onerror=()=>toast("Impossible de lire ce fichier"); rd.readAsText(f); };
ACTIONS.dataPaste = () => openSheet(`<textarea class="data-ta" id="dataTa" rows="6" placeholder="Colle ici le contenu de ta sauvegarde (.json)" aria-label="Contenu de la sauvegarde"></textarea>
  <div class="data-btns">${UI.button("Continuer",{act:"dataPasteGo",variant:"primary",full:true})}</div>`, {title:"Coller une sauvegarde"});
ACTIONS.dataPasteGo = () => { const t=$("#dataTa")?.value||""; if(!t.trim()) return toast("Rien à restaurer"); DATA.confirmRestore(t); };
ACTIONS.dataRestoreOk = () => { const t=DATA._pending; DATA._pending=null; UI.closeSheet(); if(t) DATA.restore(t); };
ACTIONS.dataReset = () => {
  const go=()=>{ UI.closeSheet(); DATA.reset(); };
  openSheet(`<p class="data-p">Favoris, semaine, recettes perso et réglages seront effacés de cet appareil. Les recettes de l'app restent. Pense à sauvegarder avant.</p>
    <div class="data-btns">${UI.button("Effacer mes données",{act:"dataResetOk",variant:"danger",full:true})}${UI.button("Annuler",{act:"sheetClose",variant:"secondary",full:true})}</div>`,
    {title:"Effacer mes données ?"});
  ACTIONS.dataResetOk = go;
};

/* réglages lus au démarrage : une valeur inconnue (ancienne version, donnée abîmée) revient au défaut */
(() => {
  if(!["shakies","chef"].includes(state.univers)) state.univers="shakies";
  if(typeof REGIONS!=="undefined" && !REGIONS[state.region]) state.region="reunion";
  if(!["precis","moyen"].includes(state.priceMode)) state.priceMode="precis";
  if(!["simple","detail"].includes(state.exFmt)) state.exFmt="simple";
  if(typeof state.side!=="boolean") state.side=true;
  if(typeof state.seasonOnly!=="boolean") state.seasonOnly=false;
})();
