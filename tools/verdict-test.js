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
