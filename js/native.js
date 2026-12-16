/* ============================================================
   Pont natif de l'APK (Android), chargé avant tout le reste.
   APK récent : l'objet injecté n'a qu'une méthode, call(jeton, méthode, argsJSON). Le jeton est donné
   par l'APK à la page principale seulement (après le chargement), jamais aux iframes (vidéos) :
   une frame tierce ne peut donc ni lire le presse-papiers ni lancer de requête.
   On remplace window.Android par une façade qui garde les anciens noms (share, copy, fetchUrl…),
   pour que le reste de l'app n'ait rien à savoir. APK ancien (sans call) : window.Android reste tel quel.
   Avant l'arrivée du jeton (premiers instants), les actions attendent puis partent ; rien n'échoue.
   ============================================================ */
(() => {
  const real = window.Android;
  if(!real || typeof real.call !== "function") return; // navigateur, ou APK d'avant la v4.4
  let token = null;
  const waiting = [];
  window.__nativeInit = t => {
    if(typeof t !== "string" || t.length < 16) return;
    token = t;
    while(waiting.length){ try{ waiting.shift()(); }catch(e){} }
  };
  const call = (method, ...args) => real.call(token, method, JSON.stringify(args));
  // action sans retour : tout de suite si le pont est prêt, sinon dès qu'il l'est
  const later = (method, ...args) => { if(token) call(method, ...args); else if(waiting.length < 20) waiting.push(() => call(method, ...args)); };
  const safeUrl = u => /^(https?:|mailto:|sms:)/i.test(String(u||"").trim());
  const facade = {
    share: text => later("share", String(text)),
    shareTo: (pkg, text) => later("shareTo", String(pkg), String(text)),
    copy: text => later("copy", String(text)),
    openUrl: url => { if(safeUrl(url)) later("openUrl", String(url).trim()); },
    saveText: (name, text) => token ? String(call("saveText", String(name), String(text))||"") : "L'app démarre encore : réessaie dans un instant.",
    // synchrone : "" tant que le pont n'est pas prêt
    readClipboard: () => { try{ return token ? String(call("readClipboard")||"") : ""; }catch(e){ return ""; } },
    // la réponse arrive par window[cb](html) ; cb doit être de la forme __nf<chiffres>
    fetchUrl: (url, cb) => later("fetchUrl", String(url), String(cb)),
  };
  try{ window.Android = facade; }catch(e){}
  if(window.Android !== facade){
    try{ Object.defineProperty(window, "Android", {value:facade, configurable:true, writable:true}); }catch(e){}
  }
})();
