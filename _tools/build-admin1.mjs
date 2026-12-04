// The names of the states, provinces, regions and districts that the metros stand in (for the Progress: Atlas list): public/data/admin1.json, { "CN.23": "Shanghai", "CA.08": "Ontario", ... }
// from GeoNames' admin1CodesASCII.txt (download.geonames.org/export/dump, CC BY 4.0), only the ones some metro uses. A metro's id is <country>-<code>-<name>.
//   node _tools/build-admin1.mjs path/to/admin1CodesASCII.txt
import fs from 'node:fs';
const [file] = process.argv.slice(2);
const index = JSON.parse(fs.readFileSync('public/data/index.json', 'utf8'));
const names = new Map(fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { const [k, name, ascii] = l.split('\t'); return [k, ascii || name]; }));
const out = {};
let missing = 0;
for (const m of index) {
  const code = m.id.split('-')[1];
  const key = `${m.country}.${String(code).toUpperCase()}`;
  const n = names.get(key);
  if (n) out[key] = n; else missing++;
}
fs.writeFileSync('public/data/admin1.json', JSON.stringify(out));
console.log('wrote', Object.keys(out).length, 'names;', missing, 'metros without one');
