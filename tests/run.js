/* Lance tous les tests (tests/*.test.js), chacun dans son propre processus Node, et résume.
   Lancer depuis la racine :  node tests/run.js [--update] [--head | --rev=<commit>] [--verbose]
   Les options sont transmises à chaque test (--update régénère les golden ; --head / --rev chargent la version committée).
   Code de sortie non nul si un test échoue. */
const fs = require("fs"), path = require("path"), {spawnSync} = require("child_process");
const dir = __dirname, args = process.argv.slice(2);
const files = fs.readdirSync(dir).filter(f => f.endsWith(".test.js")).sort();
const results = [];
for(const f of files){
  console.log(`\n━━━━ ${f} ━━━━`);
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(dir, f), ...args], {cwd: path.join(dir, ".."), stdio: "inherit"});
  results.push({f, ok: r.status === 0, status: r.status, ms: Date.now() - t0});
}
console.log("\n━━━━ Résumé ━━━━");
for(const r of results) console.log(`${r.ok ? "OK    " : "ÉCHEC "} ${r.f.padEnd(28)} ${(r.ms/1000).toFixed(1)} s${r.ok ? "" : `  (code ${r.status})`}`);
const failed = results.filter(r => !r.ok).length;
console.log(failed ? `\n${failed} fichier(s) de test en échec sur ${results.length}.` : `\n${results.length} fichiers de test, tous passent.`);
process.exitCode = failed ? 1 : 0;
