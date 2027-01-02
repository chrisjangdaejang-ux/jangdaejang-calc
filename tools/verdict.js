/* 시험 판정 공용 도우미 — 통과·실패·확인 못 함·원래 없음을 따로 센다(대표 1/2 '자료 없음·조회 실패·빈 결과는 통과로 세지 않는다').
   시험 파일 맨 위에 const V = require('./verdict.js'); 한 줄을 넣으면 아래를 저절로 잡아요.
   · 브라우저(playwright·chromium)를 못 불러옴        → 확인 못 함(브라우저)
   · 바깥 자료(fetch·https)를 끝내 못 받음            → 확인 못 함(자료)   같은 주소를 다시 받아 성공하면 지움
   그 밖에 시험 스스로 건너뛰는 자리는 V.unknown(종류, 말) 로 적어요. 대상이 정말 없는 것(404·원래 없는 종류)은 V.na(말).
   끝 코드: 0 = 모두 확인 · 1 등 = 실패 · 3 = 실패는 없지만 확인 못 한 것이 있음(초록 아님).
   실제 자료는 V.real(파일들, 더 받을 목록), 견준 수는 V.need(이름, 수, 최소) — 못 받음·빈 자료·0개 비교는 통과가 아니에요. */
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
  for (const [k, why] of net) u.push({ kind: 'data', msg: k.split('?')[0] + ' ' + why });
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
/* 주소 열쇠: 묻는 값(지역 등)이 다르면 다른 자료. 캐시 피하기용 값(v·_)만 뺌 — 달(m)·시각(t)은 묻는 값일 수 있음 */
const keyOf = u => { try { const q = new URL(String(u)); ['v', '_'].forEach(k => q.searchParams.delete(k)); return q.href; } catch (e) { return String(u); } };
const netSay = (u, why) => { const k = keyOf(u); if (why) net.set(k, why); else net.delete(k); };
/* 상태 200 만으로는 아무것도 확인한 것이 아님: 200 을 받으면 '내용을 읽지 않음'으로 적어 두고, 본문을 끝까지 읽어 내용까지 멀쩡할 때만 지움 */
const judge = (u, st) => { netSay(u, st >= 400 ? '상태 ' + st : '내용을 읽지 않음'); };   // 404 도 확인 못 함 — 원래 없는 것이 맞으면 시험이 none(주소, 까닭)으로 밝힘
const asJson = new Set();   // .json() 으로 읽은 적이 있는 주소 — 다음에 글자로 받아도 JSON 이어야 함
/** 본문(바이트)을 보고 못 쓰는 까닭을 돌려줌('' = 멀쩡). 압축은 풀어 보고, JSON 자료(주소가 .json·.json.gz, 형식이 json, 전에 JSON 으로 읽은 주소, { [ 로 시작)는 해석까지 */
function bodyWhy(u, buf, type) {
  let b = Buffer.from(buf || []), k = keyOf(u); if (!b.length) return '비어 있음';
  const gz = b[0] === 0x1f && b[1] === 0x8b; if (gz) try { b = require('zlib').gunzipSync(b); } catch (e) { return '압축이 깨짐'; }
  const p = k.split('?')[0], t = b.toString('utf8').replace(/^\uFEFF/, '').trim(); if (!t) return '비어 있음';
  if (!gz && /\.gz$/.test(p) && !/^[[{]/.test(t)) return '압축이 깨짐';
  if (!(/\.json(\.gz)?$/.test(p) || /json/i.test(type || '') || asJson.has(k) || /^[[{]/.test(t))) return '';
  let v; try { v = JSON.parse(t); } catch (e) { return '내용이 깨짐'; }
  return v == null || v === '' || (typeof v === 'object' && !Object.keys(v).length) ? '비어 있음' : '';
}
function none(u, why) { if (!why) throw new Error('까닭을 적어요'); net.delete(keyOf(u)); na(u.split('?')[0] + ' — ' + why); }
if (typeof globalThis.fetch === 'function') {
  const f0 = globalThis.fetch;
  globalThis.fetch = async function (u, o) {
    const s = String((u && u.url) || u); if (!/^https?:/.test(s) || isLocal(s)) return f0(u, o);
    let r; try { r = await f0(u, o); } catch (e) { netSay(s, '연결 안 됨'); throw e; }
    const head = String((o && o.method) || (u && u.method) || 'GET').toUpperCase() === 'HEAD'; if (head) { netSay(s, r.status >= 400 ? '상태 ' + r.status : net.get(keyOf(s)) || ''); return r; }
    judge(s, r.status); if (!r.ok) return r;
    /* 읽는 방법이 무엇이든(json·text·arrayBuffer·blob) 바이트를 한 번 받아 같은 눈으로 살핀 뒤 부른 쪽이 바란 모양으로 돌려줌 */
    const ab = r.arrayBuffer.bind(r), type = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
    const take = async () => { let b; try { b = await ab(); } catch (e) { netSay(s, '받다가 끊김'); throw e; } netSay(s, bodyWhy(s, b, type)); return b; };
    r.arrayBuffer = take;
    r.text = async () => new TextDecoder('utf-8').decode(await take());
    r.json = async () => { asJson.add(keyOf(s)); return JSON.parse(await r.text()); };
    r.blob = async () => new Blob([await take()], { type });
    return r;
  };
}
for (const p of ['https', 'http']) {
  const h = require(p), g0 = h.request;
  const wrap = f => function (a) {
    const s = typeof a === 'string' ? a : a && a.href ? a.href : p + '://' + ((a && (a.hostname || a.host)) || '') + ((a && a.path) || '');
    const r = f.apply(this, arguments); if (isLocal(s)) return r;
    const head = a && a.method === 'HEAD';
    r.on('response', x => {
      if (head && x.statusCode < 400) return; judge(s, x.statusCode);
      if (x.statusCode < 400) { const L = [], e0 = x.emit; x.emit = function (ev, d) { if (ev === 'data') L.push(Buffer.from(d)); else if (ev === 'end') netSay(s, bodyWhy(s, Buffer.concat(L), x.headers && x.headers['content-type'])); return e0.apply(this, arguments); }; }   // 듣기만 함(흐름을 바꾸지 않게 emit 을 엿봄)
      x.on('aborted', () => netSay(s, '받다가 끊김')); x.on('error', () => netSay(s, '받다가 끊김'));
    }); r.on('error', () => netSay(s, '연결 안 됨')); r.on('timeout', () => netSay(s, '시간 초과')); return r;
  };
  const get0 = h.get; h.request = wrap(g0); h.get = wrap(get0);
}

/* ---- 공개 자료 ---- */
const ORIGIN = process.env.JDJ_DATA_ORIGIN || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/';
const CACHE = path.join(os.tmpdir(), 'jdj-pub-' + (process.env.GITHUB_RUN_ID || process.ppid));
/* 시험의 '실제 자료' 부분이 쓸 폴더(data/). 손으로 준 경로(명령 뒤 첫 말)나 JDJ_DATA_DIR/data 가 있으면 거기서, 없으면 공개 주소에서.
   files = 꼭 있어야 하는 파일. more(읽기, 시군구) → 처음 받은 파일(색인)을 보고 더 필요한 목록. 시군구는 시·도마다 한 곳 — 전국은 JDJ_NATION=1
   하나라도 없거나(404 도) 깨졌거나 비었으면 확인 못 함. 정말 없는 것은 색인을 보고 목록에 넣지 않아요. 돌려주는 폴더에는 달라고 한 파일만 보여요 */
let view = '';
const empty = (v, may) => v == null || typeof v !== 'object' || (Array.isArray(v) ? !v.length : !Object.keys(v).length) || ['sgg', 'units', 'sido', 'rows', 'projects', 'g'].some(k => !(may || []).includes(k) && v[k] && typeof v[k] === 'object' && !Object.keys(v[k]).length);
function real(files, more) {
  const how = new Map();   // more 가 글자 대신 { f, na: '없을 수 있는 까닭', may: ['비어도 되는 칸'] } 를 주면: 공개 주소가 404 라고 답한 것만 원래 없음, 연결 실패는 여전히 확인 못 함
  const arg = process.argv[2] && !/^-/.test(process.argv[2]) ? process.argv[2] : '', near = process.env.JDJ_DATA_DIR ? path.join(process.env.JDJ_DATA_DIR, 'data') : '', from = arg || near;
  if (!view) { view = fs.mkdtempSync(path.join(os.tmpdir(), 'jdj-view-')); process.on('exit', () => { try { fs.rmSync(view, { recursive: true, force: true }); } catch (e) { /* 임시 폴더 */ } }); }
  const dir = path.join(view, 'data'); fs.mkdirSync(dir, { recursive: true }); let n = 0, gone = 0;
  const rd = f => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { return null; } };
  const take = L => {
    const src = from || path.join(CACHE, 'data'), why = new Map();
    if (!from) for (const [f, st] of pull(L.filter(f => !fs.existsSync(path.join(src, f))))) why.set(f, st ? '상태 ' + st : '연결 안 됨');
    for (const f of L) {
      const s = path.resolve(src, f), d = path.join(dir, f); if (fs.existsSync(d)) continue;
      if (!fs.existsSync(s) && why.get(f) === '상태 404' && (how.get(f) || {}).na) { na(f + ' — ' + how.get(f).na); gone++; continue; }
      if (!fs.existsSync(s)) { unknown('data', f + ' ' + (why.get(f) || '파일 없음')); continue; }
      let v; try { v = JSON.parse(fs.readFileSync(s, 'utf8')); } catch (e) { unknown('data', f + ' 내용이 깨짐'); continue; }
      if (empty(v, (how.get(f) || {}).may)) { unknown('data', f + ' 비어 있음'); continue; }
      fs.mkdirSync(path.dirname(d), { recursive: true }); fs.symlinkSync(s, d); n++;
    }
  };
  if (!files.length) unknown('data', '무엇을 확인할지 적히지 않음(빈 목록)');
  take(files); const ix = rd('index.json'); let codes = [];
  if (ix && ix.sgg) { const seen = new Set(); codes = Object.keys(ix.sgg).sort().filter(c => process.env.JDJ_NATION === '1' || (!seen.has(ix.sgg[c].sido) && seen.add(ix.sgg[c].sido))); }
  if (more) { let add = []; try { add = more(rd, codes).map(x => { if (x && x.f) { how.set(x.f, x); return x.f; } return x; }).filter(f => !files.includes(f)); } catch (e) { unknown('data', '색인을 읽지 못해 확인할 파일을 정하지 못함'); } if (!add.length) unknown('data', '색인에 확인할 것이 하나도 없음'); take(add); files = files.concat(add); }
  console.log(`  실제 자료 ${n}/${files.length - gone}개 파일${gone ? `(원래 없음 ${gone})` : ''}${codes.length ? ` · 시군구를 쓰는 확인은 ${codes.length}곳${process.env.JDJ_NATION === '1' ? '(전국)' : '(시·도마다 한 곳 — 전국 확인 아님)'}` : ''}`);
  return dir;
}
/* 실제로 견준 수: 0 이거나 모자라면 통과가 아니라 확인 못 함 */
function need(name, got, min) { const m = min === undefined ? 1 : min; if (!(got >= m)) unknown('data', `${name}: 견준 것 ${got || 0}개(적어도 ${m}개 필요)`); return got >= m; }
/* 분모와 견주기(지역 × 종류 한 칸마다): want = 원자료에 있어야 하는 열쇠들, have = 화면·지도 자료의 열쇠들, seen = 실제로 값을 견준 열쇠들.
   빠짐·더 있음·같은 열쇠가 겹침은 실패, 견준 것이 분모보다 적거나 분모가 0 이면 확인 못 함 — 합계가 많다고 다른 칸의 0 을 덮지 않음.
   → { want, seen, miss, extra, dup } */
function match(name, want, have, seen) {
  const W = new Set(want), H = new Set(have), D = new Set(seen), dupOf = (L, s) => L.length - s.size, miss = [...W].filter(k => !H.has(k)), extra = [...H].filter(k => !W.has(k)), un = [...W].filter(k => H.has(k) && !D.has(k));
  const dup = dupOf([...have], H), wdup = dupOf([...want], W), ex = L => L.slice(0, 3).join(' · ');
  if (miss.length) check(`${name}: 원자료에 있는데 빠진 것 ${miss.length}/${W.size}`, false, ex(miss));
  if (extra.length) check(`${name}: 원자료에 없는 것 ${extra.length}`, false, ex(extra));
  if (dup) check(`${name}: 같은 것이 겹침 ${dup}`, false);
  if (wdup) unknown('data', `${name}: 원자료 열쇠가 겹쳐 어느 것과 견줄지 모름 ${wdup}`);
  if (un.length) unknown('data', `${name}: 견주지 않은 것 ${un.length}/${W.size} (${ex(un)})`);
  if (!W.size) unknown('data', `${name}: 견줄 것이 0`);
  return { want: W.size, seen: D.size, miss: miss.length, extra: extra.length, dup };
}
/* 공개 주소에서 CACHE 로 받기 → 못 받은 [파일, 상태] */
function pull(L) {
  if (!L.length) return []; const r = require('child_process').spawnSync(process.execPath, ['-e', PULL, CACHE, ORIGIN], { input: JSON.stringify(L), encoding: 'utf8', maxBuffer: 1 << 26, timeout: 280000, env: Object.assign({}, process.env, { NODE_OPTIONS: '' }) });
  try { return JSON.parse(r.stdout); } catch (e) { return []; }   // 중간에 끊김: 없는 파일은 take 가 '파일 없음'으로 셈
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
module.exports = { unknown, na, check, real, need, match, bodyWhy, none, all, CODE, KINDS, state: S };
