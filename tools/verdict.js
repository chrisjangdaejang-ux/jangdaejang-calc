/* 시험 판정 공용 도우미 — 통과·실패·확인 못 함·원래 없음을 따로 센다(대표 1/2 '자료 없음·조회 실패·빈 결과는 통과로 세지 않는다').
   시험 파일 맨 위에 const V = require('./verdict.js'); 한 줄을 넣으면 아래를 저절로 잡아요.
   · 브라우저(playwright·chromium)를 못 불러옴        → 확인 못 함(브라우저)
   · 바깥 자료(fetch·https)를 끝내 못 받음            → 확인 못 함(자료)   같은 주소를 다시 받아 성공하면 지움
   그 밖에 시험 스스로 건너뛰는 자리는 V.unknown(종류, 말) 로 적어요. 대상이 정말 없는 것(404·원래 없는 종류)은 V.na(말).
   끝 코드: 0 = 모두 확인 · 1 등 = 실패 · 3 = 실패는 없지만 확인 못 한 것이 있음(초록 아님).
   V.pub(파일들) = 공개 자료를 옆 폴더(JDJ_DATA_DIR)나 공개 주소에서 받아 둔 폴더 경로. 하나라도 못 받으면 확인 못 함. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const KINDS = { browser: '브라우저', data: '자료', part: '일부' }, CODE = 3;
const S = { ok: 0, fail: 0, unknown: [], na: [] };
const pw = { miss: '', got: false }, net = new Map();
const isLocal = u => /^(https?:\/\/)?(127\.0\.0\.1|localhost|\[::1\])([:/]|$)/.test(u);

function unknown(kind, msg) {
  if (!KINDS[kind]) throw new Error('모르는 종류: ' + kind);
  if (!S.unknown.some(x => x.kind === kind && x.msg === msg)) S.unknown.push({ kind, msg: String(msg) });
}
function na(msg) { S.na.push(String(msg)); }
function check(name, ok, got) { if (ok) S.ok++; else { S.fail++; console.log('  실패: ' + name + (got === undefined ? '' : ' → ' + JSON.stringify(got))); } return !!ok; }
function all() {
  const u = S.unknown.slice();
  if (pw.miss && !pw.got && !u.some(x => x.kind === 'browser')) u.push({ kind: 'browser', msg: pw.miss });
  for (const [k, why] of net) u.push({ kind: 'data', msg: k + ' ' + why });
  return u;
}

/* ---- 저절로 잡기 ---- */
const Mod = require('module'), load0 = Mod._load;
Mod._load = function (req) {
  if (!/(^|\/)playwright(-core)?$/.test(req)) return load0.apply(this, arguments);
  let m; try { m = load0.apply(this, arguments); } catch (e) { pw.miss = 'playwright 없음'; throw e; }
  pw.got = true;
  for (const t of ['chromium', 'webkit', 'firefox']) {
    const b = m && m[t]; if (!b || b.__jdjVerdict) continue;
    const l0 = b.launch; b.__jdjVerdict = true;
    b.launch = async function () { try { return await l0.apply(b, arguments); } catch (e) { unknown('browser', t + ' 를 켜지 못함'); throw e; } };
  }
  return m;
};
const netSay = (u, why) => { const k = String(u).split('?')[0]; if (why) net.set(k, why); else net.delete(k); };
const judge = (u, st) => netSay(u, st === 404 || st < 400 ? '' : '상태 ' + st);
if (typeof globalThis.fetch === 'function') {
  const f0 = globalThis.fetch;
  globalThis.fetch = async function (u, o) {
    const s = String((u && u.url) || u); if (!/^https?:/.test(s) || isLocal(s)) return f0(u, o);
    try { const r = await f0(u, o); judge(s, r.status); return r; } catch (e) { netSay(s, '연결 안 됨'); throw e; }
  };
}
for (const p of ['https', 'http']) {
  const h = require(p), g0 = h.request;
  const wrap = f => function (a) {
    const s = typeof a === 'string' ? a : a && a.href ? a.href : p + '://' + ((a && (a.hostname || a.host)) || '') + ((a && a.path) || '');
    const r = f.apply(this, arguments); if (isLocal(s)) return r;
    r.on('response', x => judge(s, x.statusCode)); r.on('error', () => netSay(s, '연결 안 됨')); r.on('timeout', () => netSay(s, '시간 초과')); return r;
  };
  const get0 = h.get; h.request = wrap(g0); h.get = wrap(get0);
}

/* ---- 공개 자료 ---- */
const ORIGIN = process.env.JDJ_DATA_ORIGIN || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/';
const CACHE = path.join(os.tmpdir(), 'jdj-pub-' + (process.env.GITHUB_RUN_ID || process.ppid));
let view = '';
/* files: ['price/s00.json', …] → data/ 폴더 경로. 못 받은 파일은 확인 못 함, 공개 주소에 없는 파일(404)은 원래 없음 */
function pub(files) {
  const near = process.env.JDJ_DATA_DIR || path.join(__dirname, '..', '..', 'jangdaejang-data');
  if (files.length && files.every(f => fs.existsSync(path.join(near, 'data', f)))) return path.join(near, 'data');
  const need = files.filter(f => !fs.existsSync(path.join(CACHE, 'data', f)));
  const r = need.length ? require('child_process').spawnSync(process.execPath, ['-e', PULL, CACHE, ORIGIN], { input: JSON.stringify(need), encoding: 'utf8', maxBuffer: 1 << 26, timeout: 280000, env: Object.assign({}, process.env, { NODE_OPTIONS: '' }) }) : { stdout: '[]' };
  let out; try { out = JSON.parse(r.stdout); } catch (e) { out = null; }
  if (!out) unknown('data', '공개 자료 받기가 끊김(' + need.length + '개 파일)');
  else for (const [f, st] of out) { if (st === 404) na('공개 자료에 없음: ' + f); else unknown('data', f + ' ' + (st ? '상태 ' + st : '연결 안 됨')); }
  /* 이 시험이 달라고 한 파일만 보이는 폴더 — 다른 시험이 받아 둔 파일이 섞이면 폴더를 훑는 시험이 짝이 없는 파일을 읽음 */
  if (!view) { view = fs.mkdtempSync(path.join(os.tmpdir(), 'jdj-view-')); process.on('exit', () => { try { fs.rmSync(view, { recursive: true, force: true }); } catch (e) { /* 임시 폴더 */ } }); }
  for (const f of files) { const s = path.join(CACHE, 'data', f), d = path.join(view, 'data', f); if (fs.existsSync(s) && !fs.existsSync(d)) { fs.mkdirSync(path.dirname(d), { recursive: true }); fs.symlinkSync(s, d); } }
  return path.join(view, 'data');
}
/* 시험의 '실제 자료' 부분이 쓸 폴더: 손으로 준 경로(명령 뒤 첫 말)가 있으면 그대로, 없으면 공개 주소에서.
   more(읽기, 시군구) → 처음 받은 파일을 보고 더 받을 목록. 시군구는 시·도마다 한 곳(16곳) — 전국은 JDJ_NATION=1 */
function real(files, more, given) {
  const g = given === undefined ? process.argv[2] : given; if (g) return g;
  let dir = pub(files); if (!more) return dir;
  const rd = f => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { return null; } };
  const ix = rd('index.json'); let codes = [];
  if (ix && ix.sgg) { const seen = new Set(); codes = Object.keys(ix.sgg).sort().filter(c => process.env.JDJ_NATION === '1' || (!seen.has(ix.sgg[c].sido) && seen.add(ix.sgg[c].sido))); }
  const add = more(rd, codes).filter(f => !files.includes(f)); dir = pub(files.concat(add));
  console.log(`  실제 자료 ${files.length + add.length}개 파일${codes.length ? ` · 시군구를 쓰는 확인은 ${codes.length}곳${process.env.JDJ_NATION === '1' ? '(전국)' : '(시·도마다 한 곳 — 전국 확인 아님)'}` : ''}`);
  return dir;
}
const PULL = `const fs=require('fs'),p=require('path');const [D,O]=process.argv.slice(1);const L=JSON.parse(fs.readFileSync(0,'utf8')),bad=[];
(async()=>{let i=0;const one=async()=>{while(i<L.length){const f=L[i++];let st=0;for(let t=0;t<3;t++){try{const r=await fetch(O+'data/'+f,{signal:AbortSignal.timeout(40000)});st=r.status;if(r.ok){const b=await r.text();JSON.parse(b);const q=p.join(D,'data',f);fs.mkdirSync(p.dirname(q),{recursive:true});fs.writeFileSync(q+'.part',b);fs.renameSync(q+'.part',q);st=200;break}if(st===404)break}catch(e){st=0}await new Promise(r=>setTimeout(r,800*(t+1)))}if(st!==200)bad.push([f,st])}};
await Promise.all([1,2,3,4,5,6].map(one));process.stdout.write(JSON.stringify(bad))})()`;

/* ---- 끝날 때 ---- */
process.on('exit', code => {
  const u = all(), c = process.exitCode || code || (S.fail ? 1 : 0);
  if (u.length || S.na.length || S.ok + S.fail) console.log(`[판정] ${c ? '실패' : u.length ? '확인 못 함' : '통과'} · 확인 못 함 ${u.length} · 원래 없음 ${S.na.length}` + u.slice(0, 20).map(x => `\n  확인 못 함(${KINDS[x.kind]}): ${x.msg}`).join(''));
  if (process.env.JDJ_VERDICT) try { fs.appendFileSync(process.env.JDJ_VERDICT, JSON.stringify({ f: path.basename(process.argv[1] || ''), fail: c !== 0, unknown: u, na: S.na.length }) + '\n'); } catch (e) { /* 기록 파일이 없어도 끝 코드로 알 수 있음 */ }
  if (!c && u.length) process.exitCode = CODE; else if (!code && c) process.exitCode = c;
});
module.exports = { unknown, na, check, pub, real, all, CODE, KINDS, state: S };
