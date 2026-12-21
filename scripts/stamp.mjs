// Zet een hash van alle shell-bestanden in docs/sw.js, zodat elke wijziging een nieuwe cache oplevert.
import fs from 'node:fs';
import crypto from 'node:crypto';
const docs = new URL('../docs/', import.meta.url);
const sw = fs.readFileSync(new URL('sw.js', docs), 'utf8');
const list = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => (m[1] === './' ? 'index.html' : m[1]));
const h = crypto.createHash('sha256').update(sw.replace(/const VERSIE = '.*?'/, ''));
for (const f of list) h.update(f).update(fs.readFileSync(new URL(f, docs)));
const v = h.digest('hex').slice(0, 10);
fs.writeFileSync(new URL('sw.js', docs), sw.replace(/const VERSIE = '.*?'/, `const VERSIE = '${v}'`));
console.log('versie', v);
