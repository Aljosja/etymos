// Lokale server die GitHub Pages nabootst: de site staat onder /etymos/.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DOCS = fileURLToPath(new URL('../docs/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
export function serve(port = 8080, root = DOCS) {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (!p.startsWith('/etymos/')) { r.writeHead(302, { location: '/etymos/' }); return r.end(); }
    p = path.join(root, p.slice(8) || 'index.html');
    if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('404'); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(p).pipe(r);
  });
  return new Promise((ok) => s.listen(port, () => ok(s)));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { await serve(+process.argv[2] || 8080); console.log('http://localhost:8080/etymos/'); }
