/* Pont natif (js/native.js) : façade à jeton, APK ancien et navigateur inchangés. */
const vm=require("vm"),fs=require("fs"),assert=require("assert");
const src=fs.readFileSync(require("path").join(__dirname,"..","js/native.js"),"utf8");
const calls=[];const real={call:(t,m,a)=>{calls.push([t.slice(0,3),m,JSON.parse(a)]);return m==="readClipboard"?"clip":""}};
const w=vm.createContext({Android:real});w.window=w;vm.runInContext(src,w);
const A=w.Android;assert(A!==real,"facade");
assert.equal(A.readClipboard(),"");assert.throws(()=>A.share("a"));
w.__nativeInit("short");assert.throws(()=>A.share("a"));
w.__nativeInit("x".repeat(32));A.share("txt");A.openUrl("javascript:alert(1)");A.openUrl(" https://a.b ");A.fetchUrl("https://tiktok.com/x","__nf123");
assert.equal(A.readClipboard(),"clip");
console.log(JSON.stringify(calls));
const w2=vm.createContext({Android:{share(){}}});w2.window=w2;vm.runInContext(src,w2);assert(typeof w2.Android.share==="function"&&!w2.__nativeInit);
const w3=vm.createContext({});w3.window=w3;vm.runInContext(src,w3);assert(!w3.Android);console.log("OK");
