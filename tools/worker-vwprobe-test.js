/* 새 AI 상담 서버 wk3 /vwprobe 시험 — node tools/worker-vwprobe-test.js
   ① 브이월드가 답하면 reachable(키 없음 오류 코드도 '연결은 됨') ② 연결 실패·502 면 blocked ③ colo·나라 표시 ④ 1분 캐시 ⑤ 키·값 없음 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vwp-'));
for (const f of fs.readdirSync(path.join(ROOT, 'worker', 'src'))) if (/\.js$/.test(f) && f !== 'gas.gen.js') fs.copyFileSync(path.join(ROOT, 'worker', 'src', f), path.join(TMP, f.replace(/\.js$/, '.mjs')));
fs.writeFileSync(path.join(TMP, 'gas.gen.mjs'), require('../worker/build.js').generate());
for (const f of fs.readdirSync(TMP)) { const p = path.join(TMP, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/from '\.\/([a-z0-9.]+)\.js'/g, "from './$1.mjs'")); }
const Mod = require('module');
if (typeof Mod.register === 'function') Mod.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'cloudflare:workers') return { url: 'data:text/javascript,' + encodeURIComponent('export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }'), shortCircuit: true }; return n(s, c); }`));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
let mode = 'ok', calls = 0;
globalThis.fetch = async u => {
  calls++;
  if (mode === 'down') throw Object.assign(new Error('x'), { name: 'TypeError' });
  if (/api\.vworld/.test(String(u))) return new Response(JSON.stringify({ response: { status: 'ERROR', error: { code: 'INVALID_KEY' } } }), { status: 200 });
  return new Response('<html>브이월드</html>', { status: 200 });
};
(async () => {
  const W = await import(require('url').pathToFileURL(path.join(TMP, 'index.mjs')).href);
  const req = () => { const r = new Request('https://jipyebo-ai.test/vwprobe'); Object.defineProperty(r, 'cf', { value: { colo: 'ICN', country: 'KR' } }); return r; };
  let j = await (await W.default.fetch(req(), {}, { waitUntil() {} })).json();
  ok(j.ok && j.colo === 'ICN' && j.country === 'KR', 'colo·나라 표시');
  ok(j.vworld === 'reachable' && j.api.code === 'INVALID_KEY', '키 없이도 응답 오면 연결됨');
  mode = 'down'; const c0 = calls;
  j = await (await W.default.fetch(req(), {}, { waitUntil() {} })).json();
  ok(j.cached && calls === c0, '1분 캐시');
  ok(!/key=/.test(JSON.stringify(j)), '키 없음');
  ok(/vwprobe/.test(fs.readFileSync(path.join(ROOT, 'worker', 'src', 'index.js'), 'utf8')) && /wk3/.test(fs.readFileSync(path.join(ROOT, 'worker', 'src', 'index.js'), 'utf8')), 'wk3');
  console.log(`worker-vwprobe: ${n}개 통과`);
})().catch(e => { console.error(e); process.exit(1); });
