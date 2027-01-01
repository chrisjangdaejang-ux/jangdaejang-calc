/* 거래 원자료 보관 파일 읽기 경로(worker/src/txfile.js — GET /tx/…·/silv/… → R2 jipyebo-data) 시험. calc #454, 대표 12/20 20:59 R2 승인.
   실제 Cloudflare·R2 에는 접속하지 않아요(가짜 버킷·가짜 캐시).
   확인: 이름 검사(tx/·silv/ 아래 .json/.json.gz 만, .. · // · 다른 폴더 · 이상한 글자 거절) · 버킷 객체 그대로(바이트 같음) · gzip 은 Content-Encoding 없이 ·
         긴 Cache-Control · ETag · 없는 파일 404(1시간 캐시) · 버킷 없으면 503 · 쓰기(PUT·DELETE) 거절 · HEAD · 캐시 맞으면 버킷 안 읽음 ·
         CORS 머리는 넘겨준 것만 · index.js 연결(GET/HEAD, 허락 주소만 CORS) · wrangler.toml R2 바인딩
   실행: node tools/worker-tx-test.js </dev/null */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } }

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'wktx-'));
fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'txfile.js'), path.join(TMP, 'txfile.mjs'));

(async () => {
  const T = await import(path.join(TMP, 'txfile.mjs'));
  /* 이름 검사 */
  const ok = ['/tx/apt/11680/2006.json.gz', '/tx/index.json', '/tx/land/50110.json', '/silv/11680/index.json', '/silv/11680/2024.json'];
  const bad = ['/tx/../secret.json', '/tx/apt/11680/2006.txt', '/tx//apt.json', '/other/a.json', '/tx/apt/%2e%2e/x.json', '/tx/a b.json', '/tx/apt/11680/2006.json.gz.bak', '/tx/', '/tx/a/b/c/d/e/f.json', '/silv/%E0%A4%A.json'];
  check('이름: 허용 경로', ok.every(p => T.txKey(p) === p.slice(1)), ok.map(p => T.txKey(p)));
  check('이름: 거절 경로', bad.every(p => T.txKey(p) === ''), bad.map(p => T.txKey(p)));

  /* 가짜 버킷·캐시 */
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify({ k: 'apt', g: '11680', y: '2006', r: [[20060105, '대치동']] })));
  const OBJ = { 'tx/apt/11680/2006.json.gz': gz, 'tx/index.json': Buffer.from('{"v":"2026-12-20"}') };
  let gets = 0;
  const TXB = { get: async k => { gets++; const b = OBJ[k]; return b ? { body: new Blob([b]).stream(), size: b.length, httpEtag: '"e-' + k.length + '"' } : null; } };
  const store = new Map();
  globalThis.caches = { default: { match: async r => { const x = store.get(r.url); return x ? x.clone() : undefined; }, put: async (r, res) => { store.set(r.url, res); } } };
  const waits = []; const ctx = { waitUntil: p => waits.push(p) };
  const settle = () => Promise.all(waits.splice(0));
  const CORS = { 'Access-Control-Allow-Origin': 'https://chrisjangdaejang-ux.github.io', Vary: 'Origin' };
  const call = (p, m, cors, env) => T.txFile(new Request('https://wk.test' + p, { method: m || 'GET' }), env === undefined ? { TXB } : env, ctx, cors);

  let r = await call('/tx/apt/11680/2006.json.gz', 'GET', CORS);
  const b = Buffer.from(await r.arrayBuffer());
  check('객체 그대로(바이트 같음)', r.status === 200 && b.equals(gz), r.status);
  check('gzip 은 Content-Encoding 없이 octet-stream', r.headers.get('Content-Encoding') === null && r.headers.get('Content-Type') === 'application/octet-stream');
  check('긴 Cache-Control(하루)', /max-age=86400/.test(r.headers.get('Cache-Control') || ''), r.headers.get('Cache-Control'));
  check('ETag', !!r.headers.get('ETag'));
  check('CORS: 허락 주소 머리 붙음', r.headers.get('Access-Control-Allow-Origin') === CORS['Access-Control-Allow-Origin']);
  await settle();
  const g0 = gets;
  r = await call('/tx/apt/11680/2006.json.gz?v=3', 'GET', {});
  const b2 = Buffer.from(await r.arrayBuffer());
  check('캐시 맞으면 버킷 안 읽음(주소 뒤 ?… 무시)', gets === g0 && b2.equals(gz), { gets, g0 });
  check('CORS: 넘겨주지 않으면 머리 없음(다른 사이트)', r.headers.get('Access-Control-Allow-Origin') === null);
  r = await call('/tx/index.json');
  check('json 은 application/json', r.status === 200 && /application\/json/.test(r.headers.get('Content-Type')));
  r = await call('/tx/apt/11680/1999.json.gz', 'GET', CORS);
  check('없는 파일 404 + 1시간 캐시 + CORS', r.status === 404 && /max-age=3600/.test(r.headers.get('Cache-Control')) && !!r.headers.get('Access-Control-Allow-Origin'));
  r = await call('/tx/../x.json');
  check('나쁜 이름 400(버킷 안 읽음)', r.status === 400);
  r = await call('/tx/apt/11680/2006.json.gz', 'PUT');
  check('쓰기 거절 405', r.status === 405);
  r = await call('/tx/apt/11680/2006.json.gz', 'DELETE');
  check('지우기 거절 405', r.status === 405);
  store.clear();
  r = await call('/tx/apt/11680/2006.json.gz', 'HEAD');
  check('HEAD 는 몸 없이 200', r.status === 200 && (await r.arrayBuffer()).byteLength === 0);
  r = await call('/tx/apt/11680/2006.json.gz', 'GET', {}, {});
  check('버킷 없으면 503', r.status === 503);

  /* 전국 건물 /bld/ — 가리키는 파일은 늘 새로, 판 안의 파일은 길게 */
  { const V = 'bld/20261209-ab12cd34ef/', good = ['bld/current.json', V + 'count.json', V + 't/14/13970/6344.json.gz', V + 's/11680.json.gz', V + 'u/11680.json.gz', V + 'n/index.json', V + 'n/12.json.gz'], no = ['bld/', 'bld/index.json', V + 'manifest.json', V + 'lost.json', V + 'alt.json', V + 'g/11680.txt.gz', V + 't/15/1/1.json.gz', V + 's/1168.json.gz', 'bld/../tx/index.json', 'bld/a.b/count.json', 'bld/current.json.gz', V + 's/11680.json'];
    check('건물: 화면이 읽는 파일만', good.every(k => T.txKey('/' + k) === k) && no.every(k => T.txKey('/' + k) === ''), [good.filter(k => T.txKey('/' + k) !== k), no.filter(k => T.txKey('/' + k))]);
    store.clear(); OBJ['bld/current.json'] = Buffer.from('{"v":"a1"}'); OBJ[V + 's/11680.json.gz'] = gz;
    r = await call('/bld/current.json', 'GET', CORS); check('건물: 가리키는 파일은 저장하지 않음', r.status === 200 && r.headers.get('Cache-Control') === 'no-store' && (await r.json()).v === 'a1'); await settle(); OBJ['bld/current.json'] = Buffer.from('{"v":"b2"}');
    r = await call('/bld/current.json', 'GET', CORS); check('건물: 판을 바꾸면 바로 새 판', (await r.json()).v === 'b2' && store.size === 0); delete OBJ['bld/current.json']; r = await call('/bld/current.json'); check('건물: 아직 없을 때도 저장하지 않음', r.status === 404 && r.headers.get('Cache-Control') === 'no-store');
    r = await call('/' + V + 's/11680.json.gz', 'GET', CORS); check('건물: 판 안의 파일은 1년·그대로', r.status === 200 && /max-age=31536000, immutable/.test(r.headers.get('Cache-Control')) && Buffer.from(await r.arrayBuffer()).equals(gz) && !!r.headers.get('Access-Control-Allow-Origin')); r = await call('/' + V + 't/14/1/1.json.gz'); check('건물: 없는 칸 404 는 5분', r.status === 404 && /max-age=300$/.test(r.headers.get('Cache-Control'))); r = await call('/' + V + 's/11680.json.gz', 'PUT'); check('건물: 쓰기 거절', r.status === 405); }
  r = await call('/tx/index.json'); check('거래 파일 캐시는 예전 그대로(하루)', r.headers.get('Cache-Control') === 'public, max-age=86400');

  /* index.js 연결·설정 */
  const idx = read('worker/src/index.js');
  check('index.js: txfile 가져옴', /import \{ txFile \} from '\.\/txfile\.js';/.test(idx));
  check('index.js: GET·HEAD /tx/·/silv/·/bld/ 만 연결, 허락 주소만 CORS', /\(req\.method === 'GET' \|\| req\.method === 'HEAD'\) && \/\^\\\/\(tx\|silv\|bld\)\\\/\/\.test\(url\.pathname\)\) return txFile\(req, env, ctx, originKind\(origin, env\) \? cors\(origin\) : \{\}\)/.test(idx));
  check('index.js: /health 에 tx(바인딩 있음) 표시', /tx: !!\(env && env\.TXB\)/.test(idx));
  const toml = read('worker/wrangler.toml');
  check('wrangler.toml: R2 바인딩 TXB → jipyebo-data', /\[\[r2_buckets\]\]\s*\nbinding = "TXB"\s*\nbucket_name = "jipyebo-data"/.test(toml));
  check('wrangler.toml: 비밀값 없음', !/(access_key|secret_access|R2_SECRET)/i.test(toml));

  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`${pass}/${pass + fail} 통과`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e && e.stack || e); process.exit(1); });
