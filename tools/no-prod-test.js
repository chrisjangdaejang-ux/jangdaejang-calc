/* 시험이 운영 서버를 부르면 막고 실패시키는지 — 실제 요청은 보내지 않음. node tools/no-prod-test.js */
'use strict';
const cp = require('child_process'), path = require('path'), fs = require('fs'), G = path.join(__dirname, 'e2e', 'no-prod.js'), W = 'https://jipyebo-ai.chrisjangdaejang.workers.dev';
let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? '통과: ' : '실패: ') + n + (c ? '' : ' ' + JSON.stringify(x))); };
const run = (code, env) => { const r = cp.spawnSync(process.execPath, ['--require', G, '-e', code], { encoding: 'utf8', timeout: 20000, env: Object.assign({}, process.env, { NODE_OPTIONS: '', JDJ_TX_DIR: '', JDJ_ALLOW_PROD: '' }, env) }); return { c: r.status, o: r.stdout + r.stderr }; };
{ const r = run(`fetch('${W}/tx/apt/11680/1999.json.gz').catch(() => {})`); t('없는 원자료: 시험이 실패를 삼켜도 종료 코드 1', r.c === 1 && /운영 서버를 1번/.test(r.o), r); }
{ const r = run(`try { require('https').get('${W}/x', () => {}); } catch (e) {} try { require('https').request({ hostname: 'jipyebo-ai.chrisjangdaejang.workers.dev', path: '/y' }); } catch (e) {}`); t('https 로 부르는 것도 막음', r.c === 1 && /2번/.test(r.o), r); }
{ const r = run(`fetch('${W}/', { method: 'POST', body: '{}' }).catch(() => {})`); t('쓰기·AI 호출도 막음', r.c === 1, r); }
{ const r = run(`fetch('${W}/tx/land/11680/2026.json.gz').then(async z => { const j = JSON.parse(require('zlib').gunzipSync(Buffer.from(await z.arrayBuffer()))); if (!(j.r.length > 100 && j.r.every(x => x[2] === ''))) process.exit(3); })`); t('저장본이 있으면 그것으로(지번 칸은 비어 있음)', r.c === 0, r); }
{ const r = run(`fetch('${W}/tx/../../lib.js').catch(() => {})`); t('저장 폴더 밖은 주지 않음', r.c === 1, r); }
{ const N = require(G); t('운영 서버 주소만 막음', N.isProd(W + '/tx/a') && !N.isProd('https://a.example.workers.dev/') && !N.isProd('http://127.0.0.1:1/?u=' + W) && !N.isProd('https://chrisjangdaejang-ux.github.io/x')); }
{ const D = path.join(__dirname, 'e2e', 'tx', 'tx'), miss = []; for (const k of fs.readdirSync(D)) for (const f of fs.readdirSync(path.join(D, k)).filter(x => /\.json$/.test(x))) { const ix = JSON.parse(fs.readFileSync(path.join(D, k, f))), g = f.slice(0, 5), d = path.join(D, k, g); if (fs.existsSync(d)) for (const y of fs.readdirSync(d)) { const j = JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(d, y)))); if (j.r.length !== ix.y[y.slice(0, 4)]) miss.push([k, g, y]); } } t('저장본: 연도 파일의 줄 수 = 색인 건수', !miss.length, miss.slice(0, 5)); }
t('시험을 모두 돌리는 곳과 화면 시험 도구가 이 막기를 씀', /no-prod\.js/.test(fs.readFileSync(path.join(__dirname, 'run-tests.sh'), 'utf8')) && /NP\.guard\(ctx\)/.test(fs.readFileSync(path.join(__dirname, 'e2e', 'lib.js'), 'utf8')));
console.log(`운영 서버 막기: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
