/* 시험 판정 도우미(verdict.js)·실행 도구(run-tests.sh) 시험 + 새 시험이 조용히 건너뛰지 못하게 막기 — 실행: node tools/verdict-test.js
   1/2: 자료를 못 받거나 브라우저가 없을 때 '건너뜀' 한 줄만 찍고 통과로 끝나는 시험이 많았음. 실제 자료 부분은 경로를 손으로 줄 때만 돌아 자동 시험에서 한 번도 안 돌았음 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패: ' + n + (got === undefined ? '' : ' → ' + JSON.stringify(got).slice(0, 500))); } };
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'jdj-verdict-')), V = path.join(__dirname, 'verdict.js');
fs.mkdirSync(path.join(T, 'tools')); for (const f of ['verdict.js', 'verdict-known.js', 'run-tests.sh']) fs.copyFileSync(path.join(__dirname, f), path.join(T, 'tools', f));
const env = Object.assign({}, process.env, { NODE_PATH: '', NODE_OPTIONS: '', JDJ_VERDICT: '', JDJ_STRICT: '', HTTPS_PROXY: '', https_proxy: '' });
const run = (body, e) => new Promise(ok => { const f = path.join(T, 'x.js'); fs.writeFileSync(f, body); cp.execFile(process.execPath, ['-r', V, f], { env: Object.assign({}, env, e) }, (err, out) => ok({ c: err ? err.code : 0, out: String(out) })); });
(async () => {
  const DEAD = 'https://jdj-no-such-host.invalid/a.json';
  const C = [
    ['모두 확인', 'console.log(1)', 0],
    ['실패는 1', 'process.exit(1)', 1], ['exitCode 로 낸 실패', 'process.exitCode = 2', 2], ['멈춤(예외)', 'throw Error("x")', 1],
    ['브라우저 없음 → 3', "let p = null; try { p = require('playwright'); } catch (e) {} if (!p) { console.log('건너뜀'); process.exit(0); }", 3],
    ['브라우저 없음 + 다른 실패 → 1', "try { require('playwright'); } catch (e) {} process.exit(1)", 1],
    ['첫 이름은 없고 둘째 경로에 있으면 통과', `try { require('playwright'); } catch (e) { require('${T}/playwright'); }`, 0],
    ['브라우저가 안 켜짐 → 3', `(async () => { try { await require('${T}/playwright').chromium.launch(); } catch (e) {} })()`, 3],
    ['자료를 못 받음(삼킨 오류) → 3', `fetch('${DEAD}').then(r => r.json()).catch(() => null).then(j => { if (!j) process.exit(0); })`, 3],
    ['https.get 으로 못 받음 → 3', `require('https').get('${DEAD}', () => {}).on('error', () => process.exit(0))`, 3],
    ['이 컴퓨터 안 주소는 안 셈', "fetch('http://127.0.0.1:9/').catch(() => 0)", 0],
    ['시험이 스스로 바꿔 끼운 fetch 는 안 셈', `globalThis.fetch = async () => { throw Error(); }; fetch('${DEAD}').catch(() => 0)`, 0],
    ['손으로 적은 확인 못 함 → 3', `require('${V}').unknown('part', 'ㄱ')`, 3], ['원래 없음은 통과', `require('${V}').na('ㄱ')`, 0],
    ['모르는 종류는 멈춤', `require('${V}').unknown('ㅋ', 'ㄱ')`, 1],
    ['공용 check 실패 → 1', `require('${V}').check('ㄱ', false)`, 1],
    ['공개 자료 폴더를 못 채움 → 3', `require('${V}').real(['index.json'])`, 3, { JDJ_DATA_ORIGIN: 'https://jdj-no-such-host.invalid/', JDJ_DATA_DIR: T, GITHUB_RUN_ID: 'vt' + process.pid }]
  ];
  /* ChatGPT #1066 반례: 404 · 깨진 내용 · 묻는 값이 다른 성공 · 빈 색인 · 없는 경로 · 일부만 받음 (가짜 서버는 이 컴퓨터 밖 주소처럼 보이게 fetch 를 바꿔 끼운 뒤 도우미를 부름) */
  const fake = (rule, body) => `const f0 = async (u, o) => { const s = String(u); ${rule} }; globalThis.fetch = f0; delete require.cache[require.resolve('${V}')]; delete global.__x; const V = require('${V}'); ${body}`, P = 'https://data.example/a.json', eat = u => `await fetch('${u}').then(r => r.json()).catch(() => null);`;
  const runF = async (rule, body) => { const f = path.join(T, 'y.js'); fs.writeFileSync(f, fake(rule, `(async () => { ${body} })()`)); return new Promise(k => cp.execFile(process.execPath, [f], { env }, (e, o) => k({ c: e ? e.code : 0, out: String(o) }))); };
  const R2 = 'return new Response(';
  for (const [n, rule, body, want] of [
    ['404 는 원래 없음이 아니라 확인 못 함', `${R2}'', { status: 404 });`, eat(P), 3],
    ['시험이 까닭을 적은 404 는 통과', `${R2}'', { status: 404 });`, eat(P) + `V.none('${P}', '이 지역에는 그 종류가 없음');`, 0],
    ['200 인데 내용이 깨짐', `${R2}'{', { status: 200 });`, eat(P), 3],
    ['묻는 값이 다른 주소의 성공이 지우지 않음', `${R2}'{}', { status: /A/.test(s) ? 500 : 200 });`, eat(P + '?region=A') + eat(P + '?region=B'), 3],
    ['달이 다른 주소의 성공이 지우지 않음', `${R2}'{"a":1}', { status: /202611/.test(s) ? 500 : 200 });`, eat(P + '?m=202611') + eat(P + '?m=202612'), 3],
    ['200 인데 빈 목록', `${R2}'[]', { status: 200 });`, eat(P), 3], ['200 인데 null', `${R2}'null', { status: 200 });`, eat(P), 3],
    ['압축 파일이 깨짐', `${R2}'xx', { status: 200 });`, `await fetch('https://data.example/a.json.gz').then(r => r.arrayBuffer()).catch(() => null);`, 3],
    ['받다가 끊김', `const q = ${R2.slice(7)}'x', { status: 200 }); q.arrayBuffer = async () => { throw Error('끊김'); }; return q;`, `await fetch('${P}').then(r => r.arrayBuffer()).catch(() => null);`, 3],
    ['깨진 뒤 다시 받았지만 내용을 안 읽음', `globalThis.n = (globalThis.n || 0) + 1; ${R2}globalThis.n < 2 ? '{' : '{"a":1}', { status: 200 });`, eat(P) + `await fetch('${P}');`, 3],
    ['같은 주소를 다시 받아 성공', `globalThis.n = (globalThis.n || 0) + 1; ${R2}'{"a":1}', { status: globalThis.n < 2 ? 500 : 200 });`, eat(P + '?v=1') + eat(P + '?v=2'), 0],
    ['200 을 받고 내용을 한 번도 안 읽음', `${R2}'{"a":1}', { status: 200 });`, `await fetch('${P}');`, 3],
    ['JSON 이 깨진 뒤 글자로 받은 엉뚱한 본문', `globalThis.n = (globalThis.n || 0) + 1; ${R2}globalThis.n < 2 ? '{' : '잘못된 글', { status: 200 });`, eat('https://data.example/q') + `await fetch('https://data.example/q').then(r => r.text()).then(JSON.parse).catch(() => null);`, 3],
    ['JSON 이 깨진 뒤 빈칸만', `globalThis.n = (globalThis.n || 0) + 1; ${R2}globalThis.n < 2 ? '{' : '  \\n', { status: 200 });`, eat(P) + `await fetch('${P}').then(r => r.text()).then(JSON.parse).catch(() => null);`, 3],
    ['압축은 풀리는데 안의 JSON 이 깨짐', `${R2}require('zlib').gzipSync('{"a":'), { status: 200 });`, `await fetch('https://data.example/a.json.gz').then(r => r.arrayBuffer()).catch(() => null);`, 3],
    ['압축 JSON 이 멀쩡하면 통과', `${R2}require('zlib').gzipSync('{"a":1}'), { status: 200 });`, `await fetch('https://data.example/a.json.gz').then(r => r.arrayBuffer());`, 0],
    ['글자로 받은 JSON 이 멀쩡하면 통과', `${R2}'{"a":1}', { status: 200 });`, `if (JSON.parse(await fetch('${P}').then(r => r.text())).a !== 1) process.exit(1);`, 0],
    ['화면 글(HTML)은 글자만 있으면 통과', `${R2}'<html></html>', { status: 200 });`, `await fetch('https://data.example/x/').then(r => r.text());`, 0]]) { const r = await runF(rule, body); check(n, r.c === want, [r.c, r.out]); }
  { const D = path.join(T, 'd'), w = (f, v) => { const p = path.join(D, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v)); };
    const go = (body, arg, e) => new Promise(k => { const f = path.join(T, 'z.js'); fs.writeFileSync(f, `const V = require('${V}'), fs = require('fs'); ${body}`); cp.execFile(process.execPath, [f].concat(arg || []), { env: Object.assign({}, env, e) }, (er, o) => k({ c: er ? er.code : 0, out: String(o) })); });
    w('index.json', { sgg: { 11110: { sido: '서울' }, 11140: { sido: '서울' }, 50110: { sido: '제주' } } }); w('k/11110.json', { a: 1 }); w('k/50110.json', { a: 1 }); w('e.json', { status: 'ok', sgg: {} }); w('bad.json', '{'); w('nul.json', 'null');
    const more = "(rd, codes) => codes.map(c => 'k/' + c + '.json')", real = f => `const d = V.real(['${f}'], ${more});`;
    /* 분모 대조(match): 빠짐·겹침·더 있음은 실패, 덜 견줌·분모 0 은 확인 못 함 */
    for (const [nm, arg, want] of [['같으면 통과', "['a','b'],['b','a'],['a','b']", 0], ['빠짐', "['a','b'],['a'],['a']", 1], ['하나 빠지고 하나 겹쳐 수가 같음', "['a','b'],['a','a'],['a']", 1], ['원자료에 없는 것', "['a'],['a','c'],['a']", 1], ['덜 견줌', "['a','b'],['a','b'],['a']", 3], ['분모 0', '[],[],[]', 3], ['원자료 열쇠가 겹침', "['a','a'],['a'],['a']", 3]]) check('분모 대조: ' + nm, (await go(`V.match('ㄱ', ${arg})`)).c === want);
    /* https 로 받을 때도 내용까지: 500 뒤 200 인데 비었거나 깨짐 → 3, 멀쩡하면 0 (이 컴퓨터 안 서버를 바깥 주소처럼 부름) */
    for (const [nm, body, want] of [['빈 본문', "''", 3], ['깨진 JSON', `'{"a":'`, 3], ['멀쩡한 JSON', `'{"a":1}'`, 0]]) {
      const c = (await go(`const http = require('http'); let n = 0; const s = http.createServer((q, r) => { n++; r.statusCode = n < 2 ? 500 : 200; r.end(n < 2 ? 'x' : ${body}); }).listen(0, '127.0.0.1', async () => { const port = s.address().port, one = () => new Promise(k => http.get({ hostname: 'data.example', path: '/a.json', port, lookup: (h, o, cb) => (o && o.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4)) }, x => { const L = []; x.on('data', d => L.push(d)); x.on('end', () => k(Buffer.concat(L).toString())); })); await one(); const b = await one(); if (b !== ${body}) process.exitCode = 1; s.close(); })`, [], { HTTP_PROXY: '', http_proxy: '', NODE_USE_ENV_PROXY: '' })); check('https·http: 500 뒤 200 ' + nm, c.c === want, c); }
    check('준 경로가 있으면 시·도마다 한 곳', (await go(real('index.json') + "if (fs.readdirSync(d + '/k').length !== 2) process.exit(1)", D)).c === 0);
    check('없는 경로 → 3', (await go(real('index.json'), T + '/nothing')).c === 3);
    check('전국인데 한 곳이 빠짐 → 3', (await go(real('index.json'), D, { JDJ_NATION: '1' })).c === 3);
    check('달라고 하지 않은 파일은 안 보임', (await go("const d = V.real(['index.json']); if (fs.existsSync(d + '/k')) process.exit(1)", D)).c === 0);
    for (const f of ['e.json', 'bad.json', 'nul.json']) check(`빈·깨진 자료(${f}) → 3`, (await go(`V.real(['${f}'])`, D)).c === 3);
    check('빈 요구 목록 → 3', (await go('V.real([])', D)).c === 3);
    check('색인에 확인할 것이 없음 → 3', (await go("V.real(['index.json'], () => [])", D)).c === 3);
    w('u.json', { units: [], tr: { g: [1] } }); check('비어도 된다고 적은 칸만 비면 통과', (await go("V.real(['index.json'], () => [{ f: 'u.json', may: ['units'] }])", D)).c === 0); check('적지 않으면 → 3', (await go("V.real(['index.json'], () => ['u.json'])", D)).c === 3);
    check('없을 수 있다고 적어도 연결 실패·경로 없음은 확인 못 함', (await go("V.real(['index.json'], () => [{ f: 'no.json', na: 'ㄱ' }])", D)).c === 3);
    check('견준 것이 0개 → 3', (await go("V.need('거래', 0)")).c === 3); check('견준 것이 모자람 → 3', (await go("V.need('거래', 5, 10)")).c === 3); check('충분하면 통과', (await go("V.need('거래', 10, 10)")).c === 0); }
  /* 실제 자료를 쓰는 시험은 없는 경로를 주면 모두 통과가 아니어야 함(시험 파일마다 실제로 실행) */
  { const L = fs.readdirSync(__dirname).filter(f => /-test\.js$/.test(f) && f !== 'verdict-test.js' && /(verdict\.js'\)|\bV)\.real\(\[/.test(fs.readFileSync(path.join(__dirname, f), 'utf8'))), green = [];
    for (const f of L) { const r = await new Promise(k => cp.execFile(process.execPath, [path.join(__dirname, f), T + '/nothing'], { env, timeout: 60000, maxBuffer: 1 << 26 }, e => k(e ? e.code : 0))); if (r === 0) green.push(f); }
    check(`실제 자료 시험 ${L.length}개: 자료가 없으면 하나도 통과가 아님`, L.length >= 26 && !green.length, green); }
  fs.writeFileSync(path.join(T, 'playwright.js'), 'module.exports = { chromium: { launch: async () => { throw Error("no") } } }');
  for (const [n, b, want, e] of C) { const r = await run(b, e); check(n, r.c === want, [r.c, r.out]); }
  /* 실행 도구: 네 가지를 따로 세고, 적히지 않은 확인 못 함은 빨간불 */
  const put = (n, b) => fs.writeFileSync(path.join(T, 'tools', n + '-test.js'), b);
  const go = e => { const r = cp.spawnSync('bash', ['tools/run-tests.sh', '1', '1'], { cwd: T, env: Object.assign({}, env, e), encoding: 'utf8' }); return { c: r.status, out: r.stdout }; };
  const PW = "try { require('playwright'); } catch (e) {}", LIST = path.join(T, 'tools', 'verdict-known.txt');
  put('a', ''); put('b', PW); fs.writeFileSync(LIST, '# 목록\n'); let r = go();
  check('목록에 없는 확인 못 함 → 빨간불, 통과로 안 셈', r.c === 1 && /시험 2 개 = 통과 1 · 실패 0 · 확인 못 함 1 · 확인 못 함\(알고 있음\) 0/.test(r.out) && /::error::확인 못 함: tools\/b-test\.js/.test(r.out), r);
  fs.writeFileSync(LIST, 'b-test.js | browser | 브라우저 없음\n'); r = go();
  check('목록에 있으면 빨간불 대신 경고 · 통과로 안 셈', r.c === 0 && /통과 1 · 실패 0 · 확인 못 함 0 · 확인 못 함\(알고 있음\) 1/.test(r.out) && /::warning::/.test(r.out), r);
  check('엄격 모드에서는 목록에 있어도 빨간불', go({ JDJ_STRICT: '1' }).c === 1);
  put('b', PW + `; require('${path.join(T, 'tools', 'verdict.js')}').unknown('data', 'ㄱ')`); check('목록에 없는 종류가 섞이면 빨간불', go().c === 1);
  fs.writeFileSync(LIST, 'b-test.js | browser |\nb-test.js | data |\n'); check('까닭이 비면 목록으로 안 침', go().c === 1);
  put('b', 'process.exit(1)'); r = go(); check('실패는 목록과 상관없이 빨간불', r.c === 1 && /실패 1 ·/.test(r.out), r);

  /* 새 시험이 조용히 건너뛰지 못하게: '건너뜀' 글이나 '경로를 줄 때만' 부분은 도우미를 거쳐야 함 */
  const files = fs.readdirSync(__dirname).filter(f => /-test\.js$/.test(f) && f !== 'verdict-test.js'), bad = [];
  for (const f of files) {
    const s = fs.readFileSync(path.join(__dirname, f), 'utf8'), use = /require\('\.\/verdict\.js'\)/.test(s) || /verdict:ok /.test(s);   // verdict:ok 까닭 = 사람이 보고 괜찮다고 적은 것
    if (!use && /require\([^)]*playwright/.test(s) && !/Module\._load/.test(s)) bad.push(f + ': 브라우저를 쓰는데 도우미 없음');
    if (!use && /console\.log\([^\n]*(건너뜀|건너뛰|SKIP)/.test(s)) bad.push(f + ': 건너뛴다고만 적음');
    if (!use && /if \((dir|DIR|DD|pub|src|file) && [^\n]*existsSync/.test(s)) bad.push(f + ': 자료 경로를 줄 때만 도는 확인');
    if (!use && /process\.env\.JD_GIT/.test(s)) bad.push(f + ': JD_GIT 이 있을 때만 도는 확인');
  }
  check('조용히 건너뛰는 시험 없음', !bad.length, bad);
  const K = require('./verdict-known.js'), L = K.read(fs.readFileSync(K.LIST, 'utf8'));
  check('목록의 시험이 모두 있고 까닭·종류가 적힘', L.every(x => files.includes(x.f) && /^(browser|data|part)$/.test(x.kind) && x.why), L.filter(x => !files.includes(x.f) || !x.why));
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`시험 판정: ${pass} 통과 · ${fail} 실패 (시험 파일 ${files.length}개 훑음, 알고 있는 확인 못 함 ${L.length}줄)`); process.exit(fail ? 1 : 0);
})();
