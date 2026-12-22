/* 새 AI 상담 서버 wk11 /vw/land 시험(#493 필지 공시 자료) — node tools/worker-vwland-test.js
   ① 키 없으면 nokey ② 브이월드 응답 → 토지특성·공시지가(연도별)·토지이용계획 ③ 막히면 blocked ④ PNU 형식 확인 ⑤ 키가 결과에 없음. 실제 바깥 서버에 접속하지 않음 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vwl-'));
for (const f of fs.readdirSync(path.join(ROOT, 'worker', 'src'))) if (/\.js$/.test(f) && f !== 'gas.gen.js') fs.copyFileSync(path.join(ROOT, 'worker', 'src', f), path.join(TMP, f.replace(/\.js$/, '.mjs')));
fs.writeFileSync(path.join(TMP, 'gas.gen.mjs'), require('../worker/build.js').generate());
for (const f of fs.readdirSync(TMP)) { const p = path.join(TMP, f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/from '\.\/([a-z0-9.]+)\.js'/g, "from './$1.mjs'")); }
const Mod = require('module');
if (typeof Mod.register === 'function') Mod.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'cloudflare:workers') return { url: 'data:text/javascript,' + encodeURIComponent('export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }'), shortCircuit: true }; return n(s, c); }`));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
let mode = 'ok';
globalThis.fetch = async u => {
  u = String(u);
  if (mode === 'down') throw Object.assign(new Error('x'), { name: 'TypeError' });
  const f = a => new Response(JSON.stringify({ x: { field: a, totalCount: String(a.length) } }), { status: 200 });
  if (/getLandCharacteristics/.test(u)) return f([{ stdrYear: '2025', lndpclAr: '530', lndcgrCodeNm: '대' }, { stdrYear: '2026', lndpclAr: '531', lndcgrCodeNm: '대', prposArea1Nm: '계획관리지역', roadSideCodeNm: '소로한면', pblntfPclnd: '120000' }]);
  if (/getIndvdLandPriceAttr/.test(u)) return f([{ stdrYear: '2025', pblntfPclnd: '115000' }, { stdrYear: '2026', pblntfPclnd: '120000' }]);
  if (/getLandUseAttr/.test(u)) return f([{ prposAreaDstrcCodeNm: '계획관리지역', cnflcAtNm: '포함' }]);
  return new Response('x', { status: 404 });
};
(async () => {
  const W = await import(require('url').pathToFileURL(path.join(TMP, 'index.mjs')).href);
  const req = q => { const r = new Request('https://jipyebo-ai.test/vw/land?' + q, { headers: { Origin: 'https://chrisjangdaejang-ux.github.io' } }); Object.defineProperty(r, 'cf', { value: { colo: 'ICN', country: 'KR' } }); return r; };
  const env = { VWORLD_KEY: 'VW-SECRET', ALLOWED_ORIGINS: 'https://chrisjangdaejang-ux.github.io' };
  let j = await (await W.default.fetch(req('pnu=1277038025119010011'), {}, { waitUntil() {} })).json();
  ok(j.ok === false && j.why === 'nokey', '키 없으면 nokey');
  j = await (await W.default.fetch(req('pnu=12'), env, { waitUntil() {} })).json();
  ok(j.ok === false && j.why === 'pnu', 'PNU 19자리만');
  const res = await W.default.fetch(req('pnu=1277038025119010011'), env, { waitUntil() {} }); j = await res.json();
  ok(j.ok && j.colo === 'ICN' && j.feat.area === 531 && j.feat.jimok === '대' && j.feat.zone === '계획관리지역' && j.feat.road === '소로한면', '토지특성: 최신 연도 한 줄');
  ok(JSON.stringify(j.price) === JSON.stringify([['2025', 115000], ['2026', 120000]]) && j.rules[0][0] === '계획관리지역', '공시지가 연도별·토지이용계획');
  ok(!/VW-SECRET|key=/.test(JSON.stringify(j)) && res.headers.get('Access-Control-Allow-Origin') === 'https://chrisjangdaejang-ux.github.io', '키 없음·사이트에서만 읽기 허용');
  mode = 'down'; j = await (await W.default.fetch(req('pnu=1277038025119010011'), env, { waitUntil() {} })).json();
  ok(j.ok === false && j.why === 'blocked', '막히면 blocked');
  console.log(`worker-vwland: ${n}개 통과`);
})().catch(e => { console.error(e); process.exit(1); });
