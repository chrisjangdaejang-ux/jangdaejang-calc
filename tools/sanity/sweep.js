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
const HY = require(path.join(ROOT, 'assets', 'answer-render.js'));   // 글 그리기(md)는 공용 answer-render.js(v1 파일 삭제)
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

/** 같은 종류 전체 거래 줄(중간값 계산용) — rank 의 행 모양({g, use, amt, la, ba, a, dt}).
    화면과 같은 비교 무리: 같은 기간(from~till)·지분 거래 제외·'건물'에서는 구분상가 한 칸 모양(대지 33㎡ 미만) 제외. */
function poolOf(kind, docs, from, till) {
  const out = [], inWin = d => { const ym = String(d || '').slice(0, 6); return (!from || ym >= from) && (!till || ym <= till); };
  const unit = NR.unitLike;
  const seen = new Set();   // 화면처럼 같은 날·같은 지번·같은 금액 줄은 한 거래로
  const push = (g, t) => { if (!Array.isArray(t)) return; const k = [g, t[0], t[1], t[2], t[8]].join('|'); if (seen.has(k)) return; seen.add(k); if (!(+t[9] & 2) && inWin(t[0])) out.push({ g, use: t[3] || '', amt: +t[8], ba: +t[5] || 0, la: +t[6] || 0, dt: String(t[0]) }); };
  docs.forEach(x => {
    const d = x.doc || {}, g = x.name, T = d.tr || {};
    if (kind === 'building') (T.g || []).filter(t => !unit(t)).forEach(t => push(g, t));
    else if (kind === 'shop') (T.c || []).concat((T.g || []).filter(unit)).forEach(t => push(g, t));
    else if (kind === 'factory') [].concat(((d.ind || {}).tr || {}).g || [], ((d.ind || {}).tr || {}).c || []).forEach(t => push(g, t));
    else if (kind === 'house') (d.rt || []).forEach(t => { if (inWin(t[0])) out.push({ g, use: t[2] || '', amt: +t[7], ba: +t[4] || 0, la: +t[5] || 0, dt: String(t[0]) }); });
    else if (kind === 'villa') (d.b || []).forEach(b => out.push({ g, amt: +b.p, a: +b.a || 0 }));
  });
  return out;
}
const ymAdd = (ym, k) => { let y = +String(ym).slice(0, 4), m = +String(ym).slice(4, 6) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return `${y}${String(m).padStart(2, '0')}`; };
const PKEY = { thisyear: 'ty', m3: 'm3', lastyear: 'ly', none: '' };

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
  /* 물어본 기간: 질문 글에서 읽은 값(화면·AI 도구가 쓰는 같은 함수) — 생성기가 정한 정답과 다르면 기간 읽기 오류 */
  const pk = NR.periodKey ? NR.periodKey(Q.q) : '';
  if (Q.period && Q.period !== 'none' && pk !== PKEY[Q.period]) fail('period_parse', `물어본 기간 '${Q.period}'을(를) '${pk || '못 읽음'}'(으)로 읽음`);
  const R = NR.rank(docs, { kind: Q.kind, metric, n, off, regionName: sdFull, period: pk });
  const to = docs.map(x => String((x.doc || {}).to || '')).filter(Boolean).sort().pop() || '';
  const P = pk && NR.periodRange ? NR.periodRange(pk, to) : null;
  const pool = poolOf(Q.kind, docs, P && !P.empty ? P.from : to ? ymAdd(to, -11) : '', P && !P.empty ? P.till : '');
  if (pk && R.lines.length && !/물어보신 기간|올해|작년|최근|개월|\d{4}년/.test([R.head, R.basis].concat(R.lines).join('\n'))) fail('period_unstated', '답에 어느 기간 거래인지 안 밝힘');
  SG.gradeRows(Q.kind, R.rows, { pool, period: Q.period === 'none' ? '' : Q.period, to, regionNames: docs.map(x => x.name), metric: metric === 'pp' ? '' : metric })
    .forEach(v => fail(v.code, v.why, v.row, v.sev));
  /* ③ 답 글 그리기: 가린 지번('6**')이 굵은 글씨 표시로 먹히지 않는지 — 화면과 같은 md() */
  const text = R.lines.join('\n'), html = HY.md(text, esc), plain = strip(html);
  R.rows.forEach(r => { if ((!NR.SHOWJ || NR.SHOWJ(Q.kind)) && r.j && r.j !== '*' && /\*/.test(r.j) && plain.indexOf(r.j) < 0 && plain.indexOf(NR.mj ? NR.mj(r.j) : r.j) < 0) fail('mask_eaten_by_md', `가린 지번 '${r.j}'의 별표가 화면에서 굵은 글씨 표시로 먹혀 사라짐`, { g: r.g, d: r.d }); });
  /* AI 가 지번을 '7**'·'7\\*\\*'(마크다운 피하려 역슬래시)로 옮겨 적어도 화면 글에 별표·역슬래시가 깨지지 않아야 함 */
  R.rows.slice(0, 2).forEach(r => { if (!r.j || !/\*/.test(r.j)) return; const raw = r.j, esc2 = raw.replace(/\*/g, '\\*');
    [raw, esc2].forEach(v => { const p2 = strip(HY.md(`- **${r.d} ${v}** ${r.g}`, esc)); if (/\\/.test(p2) || (p2.indexOf(raw) < 0 && p2.indexOf(NR.mj ? NR.mj(raw) : raw) < 0 && !/[0-9０-９][＊*]/.test(p2))) fail('mask_ai_text', `AI 글 '${v}' 가린 지번이 화면에서 깨짐: ${p2.slice(0, 40)}`); }); });
  if (/<b>/.test(html) && !/\*\*[^*]+\*\*/.test(text.replace(/\d\*\*/g, ''))) fail('mask_made_bold', '가린 지번 별표 때문에 엉뚱한 글자가 굵게 표시됨');
  SG.gradeText(text, { kind: Q.kind }).forEach(v => fail(v.code, v.why, null, v.sev));
  if (SG.gradeNotes) SG.gradeNotes(R).forEach(v => fail(v.code, v.why, null, v.sev));   // 참고 칸(이상 거래 설명) — 허용하되 이유·겹침 검사
  /* ④ 이어 묻기 '그다음은?' — 같은 기준·겹침 없음·순서 이어짐 */
  (Q.follow || []).forEach(F => {
    if (!F.expect || !F.expect.same || !F.expect.offset) return;
    const m2 = F.expect.metric || metric;
    if (m2 !== metric) return;   // '최고가' 다음 '그다음으로 저렴한' 처럼 기준을 바꾼 이어 묻기는 새 질문으로 봄(겹침·순서 판정 안 함)
    const R2 = NR.rank(docs, { kind: Q.kind, metric: m2, n: 5, off: off + n, regionName: sdFull, period: pk });   // '그다음은?' 은 앞 질문 기간을 이어 받음(assistant-hybrid.js)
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
  Qs.forEach(Q => { const before = fails.length; one(Q, L, fails); graded++; Q._f = fails.slice(before).filter(f => f.sev !== 'warn').length; Q._w = fails.length - before - Q._f; });   // 통과율은 치명 오류만(warn '확인 필요'는 묶음 수로만)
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
