/* ============================================================
   Pont natif de l'APK (Android), chargé avant tout le reste.
   APK récent : l'objet injecté n'a qu'une méthode, call(jeton, méthode, argsJSON). Le jeton est donné
   par l'APK à la page principale seulement (après le chargement), jamais aux iframes (vidéos) :
   une frame tierce ne peut donc ni lire le presse-papiers ni lancer de requête.
   On remplace window.Android par une façade qui garde les anciens noms (share, copy, fetchUrl…),
   pour que le reste de l'app n'ait rien à savoir. APK ancien (sans call) : window.Android reste tel quel.
   ============================================================ */
(() => {
  const real = window.Android;
  if(!real || typeof real.call !== "function") return; // navigateur, ou APK d'avant la v4.4
  let token = null;
  window.__nativeInit = t => { if(typeof t === "string" && t.length >= 16) token = t; };
  const call = (method, ...args) => {
    if(!token) throw new Error("Pont natif pas encore prêt");
    return real.call(token, method, JSON.stringify(args));
  };
  const safeUrl = u => /^(https?:|mailto:|sms:)/i.test(String(u||"").trim());
  const facade = {
    share: text => call("share", String(text)),
    shareTo: (pkg, text) => call("shareTo", String(pkg), String(text)),
    copy: text => call("copy", String(text)),
    openUrl: url => { if(safeUrl(url)) call("openUrl", String(url).trim()); },
    saveText: (name, text) => call("saveText", String(name), String(text)),
    // synchrone : "" tant que le pont n'est pas prêt
    readClipboard: () => { try{ return token ? String(call("readClipboard")||"") : ""; }catch(e){ return ""; } },
    // la réponse arrive par window[cb](html) ; cb doit être de la forme __nf<chiffres>
    fetchUrl: (url, cb) => call("fetchUrl", String(url), String(cb)),
  };
  try{ window.Android = facade; }catch(e){}
  if(window.Android !== facade){
    try{ Object.defineProperty(window, "Android", {value:facade, configurable:true, writable:true}); }catch(e){}
  }
})();
