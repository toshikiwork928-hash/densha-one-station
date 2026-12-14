import http from 'node:http';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = await fs.realpath(fileURLToPath(new URL('./game/', import.meta.url)));
const flags = process.argv.slice(2);
const lan = flags[0] === '--lan';
if ((lan && flags.length > 2) || (!lan && flags.length)) {
  console.error('使い方: node start-preview.mjs [--lan [PCのプライベートIPv4アドレス]]');
  process.exit(2);
}
const privateIPv4 = (ip) => {
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
};
let addresses = [];
if (lan) {
  try {
    addresses = [...new Set(Object.values(networkInterfaces()).flat()
      .filter(x => x && x.family === 'IPv4' && !x.internal && privateIPv4(x.address))
      .map(x => x.address))];
  } catch { /* interface enumeration can be unavailable in restricted environments */ }
}
const requested = flags[1];
const validPrivate = ip => /^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(ip)
  && ip.split('.').every(part => Number(part) <= 255) && privateIPv4(ip);
const host = lan ? requested || (addresses.length === 1 ? addresses[0] : undefined) : '127.0.0.1';
if (!host || (lan && (!validPrivate(host) || (addresses.length > 0 && !addresses.includes(host))))) {
  console.error(addresses.length
    ? 'スマホと同じWi-FiにつながっているPCのIPv4を指定してください。候補: ' + addresses.join('、')
    : 'このPCでプライベートIPv4を取得できません。スマホと同じWi-Fiにつなぎ、PCのIPv4を指定してください。');
  process.exit(2);
}
const prefix = lan ? '/' + randomBytes(12).toString('hex') + '/' : '/';
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg',
  '.json':'application/json', '.glb':'model/gltf-binary', '.wasm':'application/wasm',
  '.wav':'audio/wav', '.mp3':'audio/mpeg', '.ogg':'audio/ogg', '.webp':'image/webp' };
const inside = (p) => {
  const rel = path.relative(root, p);
  return !!rel && !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep);
};
const app = http.createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      return res.end();
    }
    if (req.headers.host !== host + ':' + app.address().port) throw new Error('Not found');
    const pathname = new URL(req.url ?? '/', 'http://' + host).pathname;
    if (!pathname.startsWith(prefix)) throw new Error('Not found');
    const sub = decodeURIComponent(pathname.slice(prefix.length)) || 'index.html';
    const resolved = path.resolve(root, sub);
    if (!inside(resolved)) throw new Error('Not found');
    const filePath = await fs.realpath(resolved);
    if (!inside(filePath)) throw new Error('Not found');
    const file = await fs.stat(filePath);
    if (!file.isFile()) throw new Error('Not found');
    res.writeHead(200, { 'Content-Type': types[path.extname(filePath)] ?? 'application/octet-stream',
      'Content-Length': file.size, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy':'no-referrer',
      'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') return res.end();
    createReadStream(filePath).on('error', () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
});
app.on('error', error => { console.error(error.message); process.exitCode = 1; });
app.listen(0, host, () => {
  const base = 'http://' + host + ':' + app.address().port + prefix;
  console.log('このURLをブラウザで開く: ' + base + '?look=standard&scenery=pilot#line=shiokaze');
  console.log('区間をメニューから選ぶ: ' + base + '?look=standard');
  console.log(lan ? '信頼できる同じWi-Fi内だけで使用し、終了したら Ctrl+C を押してください。'
    : 'このPCからだけアクセスできます。終了するときは Ctrl+C を押してください。');
});
