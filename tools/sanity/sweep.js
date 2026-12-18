/* 상식 시험 돌리기 — 질문(gen.js) → 실제 화면과 같은 자료 도구(asst-nonres.js rank · 질문 종류 읽기 kindOf/intent · 답 글 그리기 md) → 상식 판정(grade.js).
   비용 0원(AI·네트워크 없음). 두 가지 자료:
   - 고정 자료(기본, CI): tools/fixtures/nonres + tools/fixtures/owner-seq/index.json (운영 자료를 줄인 것)
   - 운영 자료(밤 전체 시험): JD_GIT=<jangdaejang-data gh-pages blobless clone 폴더> — git show FETCH_HEAD:data/... 로 읽음(github.io 가 막힌 환경)
   node tools/sanity/sweep.js [--full] [--seed N] [--n N] [--json out.json]
   require: run({ full, seed, n, git }) → { stats, fails: [{q, code, why, row}], families } */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const NR = require(path.join(ROOT, 'assets', 'asst-nonres.js'));
const AR = require(path.join(ROOT, 'assets', 'asst-rank.js'));
const HY = require(path.join(ROOT, 'assets', 'assistant-hybrid.js'));
const SG = require('./grade.js'), G = require('./gen.js');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const strip = h => String(h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function loader(git) {
  const FX = path.join(ROOT, 'tools', 'fixtures', 'nonres'), cache = new Map();
  if (git) {
    const show = p => { try { return JSON.parse(cp.execFileSync('git', ['-C', git, 'show', 'FETCH_HEAD:data/' + p], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8')); } catch (e) { return null; } };
    return { ix: show('index.json'), doc: (f, c) => { const k = f + '/' + c; if (!cache.has(k)) cache.set(k, show(`${f}/${c}.json`)); return cache.get(k); }, mode: 'git' };
  }
  const ix = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'fixtures', 'owner-seq', 'index.json'), 'utf8'));
  return { ix, doc: (f, c) => { const k = f + '/' + c; if (!cache.has(k)) { const p = path.join(FX, f, c + '.json'); cache.set(k, fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null); } return cache.get(k); }, mode: 'fixture' };
}

/** 같은 종류 전체 거래 줄(중간값 계산용) — rank 의 행 모양({g, amt, la, ba, a}) */
function poolOf(kind, docs) {
  const out = [];
  docs.forEach(x => {
    const d = x.doc || {}, g = x.name;
    if (kind === 'building' || kind === 'shop') ((d.tr || {})[kind === 'building' ? 'g' : 'c'] || []).forEach(t => { if (Array.isArray(t) && !(+t[9] & 2)) out.push({ g, amt: +t[8], ba: +t[5] || 0, la: +t[6] || 0 }); });
    else if (kind === 'factory') [].concat(((d.ind || {}).tr || {}).g || [], ((d.ind || {}).tr || {}).c || []).forEach(t => { if (Array.isArray(t) && !(+t[9] & 2)) out.push({ g, amt: +t[8], ba: +t[5] || 0, la: +t[6] || 0 }); });
    else if (kind === 'house') (d.rt || []).forEach(t => out.push({ g, amt: +t[7], ba: +t[4] || 0, la: +t[5] || 0 }));
    else if (kind === 'villa') (d.b || []).forEach(b => out.push({ g, amt: +b.p, a: +b.a || 0 }));
  });
  return out;
}

const FILE = { building: 'comm', shop: 'comm', factory: 'comm', land: 'land', offi: 'offi', villa: 'villa', house: 'house' };
const METRIC = { lo: 'lo', hi: 'hi', pp: 'pp', lo3: 'lo' };

/** 질문 하나 */
function one(Q, L, out) {
  const ix = L.ix, sdFull = (G.SIDO.filter(s => s[0] === Q.sido)[0] || [])[1];
  const fail = (code, why, row, sev) => out.push({ id: Q.id, q: Q.q, src: Q.src, code, why, row, sev: sev || 'fatal' });
  /* ① 질문 종류 읽기(화면·AI 도구 고르기 앞단) */
  const kq = NR.kindOf(Q.q), ai = AR.intent ? AR.intent(Q.q) : null, routed = kq || (ai ? 'apt' : '');
  const want = Q.kind === 'presale' || Q.kind === 'redev' ? null : Q.kind;
  if (want && routed !== want && !(want === 'apt' && !kq)) fail('route_kind', `질문 종류를 '${routed || '못 읽음'}'(으)로 읽음 — 정답 '${want}'`);
  /* ② 자료 도구(비주거 순위) — '가장 많이 오른/내린'·아파트·분양권은 다른 도구라 여기서는 종류 읽기만 */
  if (!FILE[Q.kind] || !METRIC[Q.metric] || !sdFull) return;
  let codes = Object.keys(ix.sgg || {}).filter(c => (ix.sgg[c] || {}).sido === sdFull);
  if ((Q.kind === 'villa' || Q.kind === 'offi') && codes.length > 6) codes = codes.slice(0, 6);
  const docs = codes.map(c => { const d = L.doc(FILE[Q.kind], c); return d ? { code: c, name: ix.sgg[c].name, doc: d } : null; }).filter(Boolean);
  if (!docs.length) return;   // 고정 자료에 그 시·도 파일이 없으면 건너뜀(운영 자료 밤 시험에서 봄)
  Q._data = 1;
  const metric = METRIC[Q.metric], off = Q.metric === 'lo3' ? 2 : 0, n = Q.metric === 'lo3' ? 1 : 5;
  const R = NR.rank(docs, { kind: Q.kind, metric, n, off, regionName: sdFull });
  const to = docs.map(x => String((x.doc || {}).to || '')).filter(Boolean).sort().pop() || '';
  const pool = poolOf(Q.kind, docs);
  SG.gradeRows(Q.kind, R.rows, { pool, period: Q.period === 'none' ? '' : Q.period, to, regionNames: docs.map(x => x.name), metric: metric === 'pp' ? '' : metric })
    .forEach(v => fail(v.code, v.why, v.row, v.sev));
  /* ③ 답 글 그리기: 가린 지번('6**')이 굵은 글씨 표시로 먹히지 않는지 — 화면과 같은 md() */
  const text = R.lines.join('\n'), html = HY.md(text, esc), plain = strip(html);
  R.rows.forEach(r => { if (r.j && /\*/.test(r.j) && plain.indexOf(r.j) < 0) fail('mask_eaten_by_md', `가린 지번 '${r.j}'의 별표가 화면에서 굵은 글씨 표시로 먹혀 사라짐`, { g: r.g, d: r.d }); });
  if (/<b>/.test(html) && !/\*\*[^*]+\*\*/.test(text.replace(/\d\*\*/g, ''))) fail('mask_made_bold', '가린 지번 별표 때문에 엉뚱한 글자가 굵게 표시됨');
  SG.gradeText(text, { kind: Q.kind }).forEach(v => fail(v.code, v.why, null, v.sev));
  /* ④ 이어 묻기 '그다음은?' — 같은 기준·겹침 없음·순서 이어짐 */
  (Q.follow || []).forEach(F => {
    if (!F.expect || !F.expect.same || !F.expect.offset) return;
    const m2 = F.expect.metric || metric;
    if (m2 !== metric) return;   // '최고가' 다음 '그다음으로 저렴한' 처럼 기준을 바꾼 이어 묻기는 새 질문으로 봄(겹침·순서 판정 안 함)
    const R2 = NR.rank(docs, { kind: Q.kind, metric: m2, n: 5, off: off + n, regionName: sdFull });
    SG.gradeFollow(R, R2, { metric }).forEach(v => fail(v.code, `[이어 묻기 '${F.q}'] ` + v.why, null, v.sev));
    SG.gradeRows(Q.kind, R2.rows, { pool, period: Q.period === 'none' ? '' : Q.period, to, regionNames: docs.map(x => x.name), metric: metric === 'pp' ? '' : metric })
      .forEach(v => fail(v.code, `[이어 묻기 '${F.q}'] ` + v.why, v.row, v.sev));
  });
}

function run(o) {
  o = o || {};
  const L = loader(o.git || '');
  const Qs = G.generate({ seed: o.seed || 20261218, n: o.n || 400, full: !!o.full, sidos: o.sidos, kinds: o.kinds });
  const fails = [];
  let graded = 0;
  Qs.forEach(Q => { const before = fails.length; one(Q, L, fails); graded++; Q._f = fails.length - before; });
  const fam = {};
  fails.forEach(f => { const k = f.code; if (!fam[k]) fam[k] = { n: 0, q: new Set(), ex: [] }; fam[k].n++; fam[k].q.add(f.q); if (fam[k].ex.length < 3) fam[k].ex.push({ q: f.q, why: f.why, row: f.row }); });
  const families = Object.keys(fam).map(k => ({ code: k, n: fam[k].n, questions: fam[k].q.size, ex: fam[k].ex })).sort((a, b) => b.n - a.n);
  const failedQ = Qs.filter(Q => Q._f > 0).length, withData = Qs.filter(Q => Q._data).length, failedData = Qs.filter(Q => Q._data && Q._f > 0).length;
  return { mode: L.mode, stats: { questions: Qs.length, graded, failedQuestions: failedQ, withData, failedWithData: failedData, passRate: withData ? +(100 * (1 - failedData / withData)).toFixed(1) : 0, verdicts: fails.length }, families, fails };
}

if (require.main === module) {
  const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
  const r = run({ full: a.includes('--full'), seed: +arg('--seed') || 0, n: +arg('--n') || 0, git: process.env.JD_GIT || '' });
  console.log(`상식 시험(${r.mode}): 질문 ${r.stats.questions}개(자료로 답 확인 ${r.stats.withData}개) · 오류 난 질문 ${r.stats.failedQuestions}개 · 자료 확인 질문 통과율 ${r.stats.passRate}% · 판정 ${r.stats.verdicts}건`);
  r.families.forEach(f => console.log(`  ${f.code}: ${f.n}건(질문 ${f.questions}개) — 예: ${f.ex[0].q} → ${f.ex[0].why}`));
  const out = arg('--json'); if (out) fs.writeFileSync(out, JSON.stringify(r, null, 1));
}
module.exports = { run, poolOf, loader };
