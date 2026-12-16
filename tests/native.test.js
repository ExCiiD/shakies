/* Pont natif (js/native.js) : façade à jeton ; actions mises en attente avant le jeton ; APK ancien et navigateur inchangés. */
const vm=require("vm"),fs=require("fs"),path=require("path"),assert=require("assert");
const src=fs.readFileSync(path.join(__dirname,"..","js/native.js"),"utf8");
const calls=[];const real={call:(t,m,a)=>{calls.push([t.slice(0,3),m,JSON.parse(a)]);return m==="readClipboard"?"clip":(m==="saveText"?"ok":"")}};
const w=vm.createContext({Android:real});w.window=w;vm.runInContext(src,w);
const A=w.Android;assert(A!==real,"façade installée");
// avant le jeton : rien n'échoue, rien n'est envoyé
assert.equal(A.readClipboard(),"");
assert.doesNotThrow(()=>A.share("avant"));
assert.match(A.saveText("a.txt","x"),/réessaie/);
assert.equal(calls.length,0);
w.__nativeInit("short"); assert.equal(calls.length,0,"jeton trop court refusé");
w.__nativeInit("x".repeat(32));
assert.deepEqual(calls[0],["xxx","share",["avant"]],"action en attente envoyée à l'arrivée du jeton");
A.openUrl("javascript:alert(1)"); A.openUrl(" https://a.b "); A.fetchUrl("https://tiktok.com/x","__nf123");
assert.equal(A.readClipboard(),"clip"); assert.equal(A.saveText("a.txt","x"),"ok");
assert.deepEqual(calls.map(c=>c[1]),["share","openUrl","fetchUrl","readClipboard","saveText"],"javascript: jamais ouvert");
const w2=vm.createContext({Android:{share(){}}});w2.window=w2;vm.runInContext(src,w2);assert(typeof w2.Android.share==="function"&&!w2.__nativeInit,"APK ancien inchangé");
const w3=vm.createContext({});w3.window=w3;vm.runInContext(src,w3);assert(!w3.Android,"navigateur : pas de pont");
console.log("Pont natif : tous les contrôles passent.");
