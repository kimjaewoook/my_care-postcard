// Checks that rank.js gives the same order as the Notebook's Python version. Open photos only. Usage: node test/rank-parity.mjs test/rank-cases.json
import { readFileSync } from 'node:fs'; import { top, parseKinds, decode } from '../public/js/rank.js';
const I = JSON.parse(readFileSync(process.argv[2])), S = parseKinds(JSON.parse(readFileSync(import.meta.dirname + '/../public/data/kinds.json'))), V = Object.fromEntries(Object.entries(I.v).map(([k, x]) => [k, decode(x)]));
let same = 0; const bad = []; for (const c of I.cases) { const r = top(c.ids.map(id => ({ id, v: V[id] })), S, c.kind, c.species).map(p => p.id); JSON.stringify(r) === JSON.stringify(c.top) ? same++ : bad.push([c.kind, c.species, r, c.top]); }
console.log('same order', same, '/', I.cases.length, bad.slice(0, 3)); process.exit(bad.length ? 1 : 0);
