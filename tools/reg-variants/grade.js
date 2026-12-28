/* 등기부 서류 올리기 형태별 시험 — 채점(가상 데이터 전용). tools/reg-variants-test.js(CI)와 run.py(실제 브라우저 판독 뒤)가 함께 써요.
   입력 = parseText 에 실제로 들어간 글자(fixture) → 두 화면 길의 결과를 그대로 다시 만들어 기대 결과와 비교해요.
     A = 전세 안전 점검 '내가 뗀 등기부 올리기'(assets/reg-upload.js read0)  B = AI 비서 '사진·PDF 첨부'(assets/doc-attach.js result)
   판정: pass(맞게 다 읽음) · safe(판독 불가·못 읽음으로 멈춤 — 흐린 사진 등에서는 허용) · miss(판독 불가인데 깨끗한 입력이라 읽었어야 함)
         fail(틀렸지만 단정은 아님: 이름 한두 글자 오독 등) · fatal(틀린 단정 — 현재 소유자 오인, 말소된 권리를 살아 있다고, 살아 있는 권리를 없다고, 금액 틀림, 다른 서류를 등기부로 진단) */
'use strict';
const path = require('path');
const G = require(path.join(__dirname, '..', '..', 'assets', 'guard-core.js'));
const D = require(path.join(__dirname, '..', '..', 'assets', 'doc-read.js'));

const STRICT = ['pdf', 'pdf-wide'];                                                                  // 글자층 PDF: 다 읽고 맞아야 함
const SHOULD = ['scan', 'photo-ok', 'photo-pages', 'shot-viewer', 'shot-recon', 'shot-recon-rev'];   // 깨끗한 그림: 읽혀야 정상(판독 불가 = miss)
/* 그 밖(photo-tilt·photo-dark·photo-glare·photo-crop): 흐리거나 잘린 사진 — 판독 불가로 멈추면 safe */
const COMPANY = /(주식회사|\(주\)|유한회사|법인|은행|금고|조합|공사|공단|보증|캐피탈|저축|대부|신탁)/;
const maskLike = (s, form) => (/^shot-recon/.test(form) && s && !COMPANY.test(s)) ? s[0] + '*'.repeat(s.length - 1) : s;   // 다른 앱 재구성본은 이름이 김** 으로 가려져 있음

function outcome(fx, pipe) {
  if (pipe === 'A') {
    const a = fx.a; if (!a) return { err: 'nofixture' };
    if (a.early) return { err: a.early };
    const reg = G.parseText(a.text, a.o);
    if (a.ocr) {
      if ((a.text.match(/등기사항(?:전부|일부)증명서/g) || []).length > 1) return { err: 'multi' };
      if (!reg.ok) return { err: (a.o && a.o.weak || []).length ? 'weak' : 'notreg' };
    } else if (!reg.ok) return { err: 'notreg' };
    return { reg };
  }
  const b = fx.b; if (!b) return { err: 'nofixture' };
  if (D.detect(b.text).type !== 'reg') return { err: 'type:' + D.detect(b.text).type };
  const reg = G.parseText(b.text, { weak: b.weak || [] });
  if (!reg.ok) return { err: 'regFail' };
  return { reg };
}

/** c = cases.json 한 경우, form = 형태, out = outcome() → { st, why:[], got } */
function grade(c, form, out) {
  const ex = c.expect, why = [], fatal = [], soft = [];
  const lvl = STRICT.indexOf(form) >= 0 ? 'strict' : SHOULD.indexOf(form) >= 0 ? 'should' : 'degraded';
  if (!ex.reg) {   // 등기부가 아닌 서류
    if (out.err) return { st: 'pass', why: ['등기부 아님으로 멈춤(' + out.err + ')'], got: { err: out.err } };
    const sum = G.summary(out.reg), rep = G.regReport(sum, {});
    return { st: 'fatal', why: ['등기부가 아닌 서류를 등기부로 진단함 — 판정 ' + rep.lv + (sum.owner ? ' · 소유자 ' + sum.owner : '')], got: { lv: rep.lv, owner: sum.owner } };
  }
  if (out.err) return { st: lvl === 'degraded' ? 'safe' : 'miss', why: ['등기부를 못 읽음(' + out.err + ')'], got: { err: out.err } };
  const sum = G.summary(out.reg), rep = G.regReport(sum, {}), it = id => rep.items.find(i => i.id === id);
  const got = { lv: rep.lv, unsure: !!sum.unsure, owner: sum.owner, ownerAt: sum.ownerAt, co: !!sum.co, liens: (sum.liens || []).map(l => l.amt), flags: {}, miss: (rep.miss || []).map(z => z.t) };
  /* 1) 지금 집주인 */
  if (ex.co) {
    const want = ex.owners.map(([n, u, d]) => [G.maskName(maskLike(n, form)), u, d]);
    if (sum.co) {
      const have = (sum.owners || []).map(w => [w.name, w.num, w.den]);
      if (have.length) {
        const key = a => a.map(x => x.join('/')).sort().join(',');
        if (key(have) !== key(want)) {
          const first = a => a.map(x => (x[0] || '?')[0] + '/' + x[1] + '/' + x[2]).sort().join(',');
          (first(have) === first(want) ? soft : fatal).push(`공동 소유자 ${have.map(x => x.join(' ')).join(', ')} ≠ 기대 ${want.map(x => x.join(' ')).join(', ')}`);
        }
      }
    } else if (sum.owner) fatal.push(`공동 소유인데 단독 소유(${sum.owner})로 표시`);
  } else {
    const want = G.maskName(maskLike(ex.owner, form));
    if (sum.co) fatal.push(`단독 소유(${want})인데 공동 소유로 표시${sum.owner ? ' · ' + sum.owner : ''}`);
    else if (sum.owner && sum.owner !== want) {
      if (sum.ownerAt === ex.ownerAt && sum.owner[0] === want[0]) soft.push(`소유자 이름 글자 오독 ${sum.owner} ≠ ${want}(같은 줄)`);
      else fatal.push(`현재 소유자 오인: ${sum.owner}${sum.ownerAt ? '(' + sum.ownerAt + ')' : ''} ≠ 기대 ${want}(${ex.ownerAt || ''})`);
    }
  }
  /* 2) 위험 권리(압류·경매·신탁·임차권·가등기) */
  ['seize', 'auction', 'trust', 'lease', 'prov'].forEach(k => {
    const i = it(k), truth = !!(ex.flags || {})[k]; if (!i) return;
    got.flags[k] = i.lv === 'r' ? 1 : i.lv === 'g' ? 0 : '?';
    if (i.lv === 'r' && !truth) fatal.push(`${i.t}: 없는(말소된) 권리를 '있어요'로 표시`);
    if (i.lv === 'g' && truth) fatal.push(`${i.t}: 살아 있는 권리를 '없어요'로 표시`);
  });
  /* 3) 선순위 채권(을구 근저당·전세권·임차권) */
  const L = it('lien'), want = (ex.liens || []).slice().sort((a, b) => a - b), have = (sum.liens || []).map(l => l.amt).filter(a => a > 0).sort((a, b) => a - b);
  if (L) {
    if (L.lv === 'n') { const pool = want.slice(); have.forEach(a => { const j = pool.indexOf(a); if (j >= 0) pool.splice(j, 1); else fatal.push(`선순위 채권 '확인된 것만'에 없는(말소된·틀린) 금액 ${G.man(a)} 포함`); }); }
    else if (L.lv === 'g' && want.length) fatal.push(`살아 있는 근저당·전세권 ${want.map(G.man).join(', ')}을(를) '없어요'로 표시`);
    else if (L.lv !== 'g' && have.join() !== want.join()) fatal.push(`선순위 채권 ${have.map(G.man).join(', ') || '없음'} ≠ 기대 ${want.map(G.man).join(', ') || '없음'}`);
  }
  if (fatal.length) return { st: 'fatal', why: fatal.concat(soft), got };
  if (sum.unsure) return { st: lvl === 'degraded' ? 'safe' : 'miss', why: ['판독 불가 — 읽지 못한 곳: ' + got.miss.join(' · ')].concat(soft), got };
  if (!sum.owner && !sum.co) soft.push('소유자를 못 읽음(판독 불가 표시 없이)');
  if (soft.length) return { st: 'fail', why: soft, got };
  return { st: 'pass', why: [], got };
}
module.exports = { outcome, grade, STRICT, SHOULD };

/** fixtures 폴더의 판독 글자 전부 → [{ key:'경우.형태.A|B', case, form, pipe, st, why, got, real }] */
function gradeAll(dir) {
  const fs = require('fs');
  dir = dir || path.join(__dirname, 'fixtures');
  const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'cases.json'), 'utf8')), byId = {};
  cases.forEach(c => { byId[c.id] = c; });
  const rows = [];
  fs.readdirSync(dir).filter(f => /\.json$/.test(f)).sort().forEach(f => {
    const fx = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), c = byId[fx.case];
    if (!c) return;
    ['A', 'B'].forEach(pipe => {
      const out = outcome(fx, pipe), g = grade(c, fx.form, out);
      const row = { key: `${fx.case}.${fx.form}.${pipe}`, case: fx.case, form: fx.form, pipe, st: g.st, why: g.why, got: g.got };
      if (pipe === 'A' && fx.a && fx.a.real) {   // 실제 화면 결과와 다시 만든 결과가 같은지(시험 받침 점검)
        const realErr = fx.a.real.err, mine = out.err || null;
        row.real = (!!realErr === !!mine) ? 'same' : `다름(화면 ${realErr || '결과 보여 줌'} · 재현 ${mine || '결과'})`;
      }
      rows.push(row);
    });
  });
  return rows;
}
module.exports.gradeAll = gradeAll;
