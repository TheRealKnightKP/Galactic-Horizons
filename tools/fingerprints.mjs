// node tools/fingerprints.mjs : writes the fingerprints of all pictures, sounds and films into sw.js.
// Run it after changing, adding or removing anything in assets/. sw.js uses them to keep what a player already has instead of downloading everything again with each update.
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), file = path.join(root, 'sw.js'); let s = fs.readFileSync(file, 'utf8');
const list = [...new Set([...s.slice(s.indexOf('const ASSETS'), s.indexOf('];', s.indexOf('const ASSETS'))).matchAll(/"\.\/(assets\/[^"]+)"/g)].map(m => m[1]))], miss = list.filter(f => !fs.existsSync(path.join(root, f))); if (miss.length) { console.error('not there:', miss); process.exit(1); }
const rows = list.map(f => `  "./${f}": "${crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 12)}",`).join('\n'), a = s.indexOf('const PRINTS = {'), b = s.indexOf('\n};', a); if (a < 0) { console.error('no PRINTS in sw.js'); process.exit(1); }
const out = s.slice(0, a) + 'const PRINTS = {\n' + rows + s.slice(b); if (out !== s) fs.writeFileSync(file, out); console.log(list.length + ' files, ' + (out === s ? 'nothing changed' : 'updated'));
