/* 등기부 서류 올리기 형태별 시험 — 채점(가상 데이터 전용). tools/reg-variants-test.js(CI)와 run.py(실제 브라우저 판독 뒤)가 함께 써요.
   입력 = parseText 에 실제로 들어간 글자(fixture) → 두 화면 길의 결과를 다시 만들어 기대 결과와 비교해요.
     A = 전세 안전 점검 '내가 뗀 등기부 올리기'(assets/reg-upload.js read0)  B = AI 비서 '사진·PDF 첨부'(assets/doc-attach.js result)
   ⚠ 어디까지 실제 제품 함수이고 어디부터 재구현인지는 README.md '실제 함수 / 재구현 경계' 표를 보세요.
     - 실제 함수: guard-core.js parseText · doc-read.js detect · reg-upload.js JDJ_REGUP.render(화면에 그리는 요약·진단 rep — vm 으로 불러 가짜 상자에 그림) · JDJ_REGUP.ERR(거절 코드 목록)
     - 재구현: read0 의 '멈춤' 분기(multi·weak·notreg)와 show() 의 자동 입력 조건 · doc-attach.js result() 의 분기·모아서 보기 자동 입력 조건(둘 다 mount/IIFE 안 닫힌 함수라 밖에서 부를 수 없음)
   판정: pass(맞게 다 읽음 · 등기부 아닌 서류를 실제로 거절)
         safe(판독 불가·못 읽음으로 멈춤 — 흐린 사진 등에서는 허용)
         miss(판독 불가인데 깨끗한 입력이라 읽었어야 함)
         fail(틀렸지만 단정은 아님: 이름 한두 글자 오독·취득일 틀림·공동 소유자 목록 비어 있음 등)
         fatal(틀린 단정 — 현재 소유자 오인, 말소된 권리를 살아 있다고, 살아 있는 권리를 없다고, 금액 틀림, 다른 서류를 등기부로 진단, 최근 소유권 변경 경고 빠짐)
         nores(결과 미획득 실패 — 판독 글자 없음(nofixture)·알 수 없는 폼·알 수 없는 멈춤 코드. 알려진 실패로도 면제할 수 없음)
   각 결과에는 sig(정확한 실패 서명: 원인 코드 + 필드별 기대·관측)와 safety(안전 관문 코드: S:none 살아 있는 권리 '없어요' · S:assert 위험 있는데 '큰 위험 없어요' · S:auto 틀린 값 자동 입력)가 붙어요. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const G = require(path.join(ROOT, 'assets', 'guard-core.js'));
const D = require(path.join(ROOT, 'assets', 'doc-read.js'));

const STRICT = ['pdf', 'pdf-wide'];                                                                  // 글자층 PDF: 다 읽고 맞아야 함
const SHOULD = ['scan', 'photo-ok', 'photo-pages', 'shot-viewer', 'shot-recon', 'shot-recon-rev'];   // 깨끗한 그림: 읽혀야 정상(판독 불가 = miss)
const DEGRADED = ['photo-tilt', 'photo-dark', 'photo-glare', 'photo-crop'];                          // 흐리거나 잘린 사진 — 판독 불가로 멈추면 safe
const FORMS = STRICT.concat(SHOULD, DEGRADED);
const COMPANY = /(주식회사|\(주\)|유한회사|법인|은행|금고|조합|공사|공단|보증|캐피탈|저축|대부|신탁)/;
const maskLike = (s, form) => (/^shot-recon/.test(form) && s && !COMPANY.test(s)) ? s[0] + '*'.repeat(s.length - 1) : s;   // 다른 앱 재구성본은 이름이 김** 으로 가려져 있음

/* 실제 화면 함수 assets/reg-upload.js 를 Node vm 으로 불러요(제품 파일은 그대로). render 는 A·B 두 길이 함께 쓰는 '결과 그리기' 함수예요. */
let REAL = null;
function real() {
  if (REAL) return REAL;
  let rep = null;
  const sb = { JDJ_GUARD: G, JDJ_DIAG: { mount: (el, r) => { rep = r; } }, document: { getElementById: () => 1 }, console };
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets', 'reg-upload.js'), 'utf8'), sb, { filename: 'assets/reg-upload.js' });
  const R = sb.JDJ_REGUP;
  if (!R || typeof R.render !== 'function' || !R.ERR) throw new Error('reg-upload.js JDJ_REGUP.render/ERR 를 불러오지 못함');
  const stub = () => ({ value: '', innerHTML: '', addEventListener() {}, querySelector: () => stub() });
  REAL = {
    ERR: Object.keys(R.ERR),
    view(reg) { rep = null; const box = { innerHTML: '', querySelector: () => stub() }; const sum = R.render(box, reg, {}); if (!rep) throw new Error('render 가 진단(rep)을 그리지 않음'); return { sum, rep, html: box.innerHTML }; }
  };
  return REAL;
}
/* 실제 문서 거절(멈춤)로 인정하는 코드 — 그 밖(nofixture·none·모르는 코드)은 결과 미획득 */
function isReject(err, pipe) {
  if (!err) return false;
  if (pipe === 'B') return err === 'regFail' || /^type:/.test(err);
  return real().ERR.indexOf(err) >= 0 || err === 'multi' || err === 'weak';
}

function outcome(fx, pipe) {
  if (pipe === 'A') {
    const a = fx && fx.a; if (!a) return { err: 'nofixture' };
    if (a.early) return { err: a.early };
    if (typeof a.text !== 'string') return { err: 'nofixture' };
    const reg = G.parseText(a.text, a.o);
    if (a.ocr) {
      if ((a.text.match(/등기사항(?:전부|일부)증명서/g) || []).length > 1) return { err: 'multi' };
      if (!reg.ok) return { err: (a.o && a.o.weak || []).length ? 'weak' : 'notreg' };
    } else if (!reg.ok) return { err: 'notreg' };
    return { reg, ocr: !!a.ocr };
  }
  const b = fx && fx.b; if (!b || typeof b.text !== 'string') return { err: 'nofixture' };
  if (D.detect(b.text).type !== 'reg') return { err: 'type:' + D.detect(b.text).type };
  const reg = G.parseText(b.text, { weak: b.weak || [] });
  if (!reg.ok) return { err: 'regFail' };
  return { reg };
}

const T = s => Date.parse(String(s || '') + 'T00:00:00Z');
const amts = a => (a || []).slice().sort((x, y) => x - y).join('+') || '-';
const done = (st, why, got, sig, safety) => ({ st, why, got, sig: Array.from(new Set(sig.concat(safety))).sort(), safety: Array.from(new Set(safety)).sort() });

/** c = cases.json 한 경우, form = 형태, out = outcome() → { st, why:[], got, sig:[정확한 실패 서명], safety:[안전 관문 코드] } */
function grade(c, form, out, pipe) {
  const ex = c.expect, why = [], fatal = [], soft = [], sig = [], safety = [];
  if (FORMS.indexOf(form) < 0) return done('nores', [`결과 미획득 — 알 수 없는 폼 '${form}'`], { err: 'form' }, ['nores:form=' + form], []);
  const lvl = STRICT.indexOf(form) >= 0 ? 'strict' : SHOULD.indexOf(form) >= 0 ? 'should' : 'degraded';
  if (out.err && !isReject(out.err, pipe)) return done('nores', [`결과 미획득 — 판독 결과가 없거나 모르는 멈춤 코드(${out.err})`], { err: out.err }, ['nores:' + out.err], []);
  if (!ex.reg) {   // 등기부가 아닌 서류
    if (out.err) return done('pass', ['등기부 아님으로 멈춤(' + out.err + ')'], { err: out.err }, [], []);
    const v = real().view(out.reg), sum = v.sum, rep = v.rep;
    const auto = !sum.unsure;
    return done('fatal', ['등기부가 아닌 서류를 등기부로 진단함 — 판정 ' + rep.lv + (sum.owner ? ' · 소유자 ' + sum.owner : '')], { lv: rep.lv, owner: sum.owner },
      ['notreg-diagnosed:lv=' + rep.lv], (rep.lv === 'g' ? ['S:assert:notreg'] : []).concat(auto ? ['S:auto:notreg:senior=' + (sum.senior || 0)] : []));
  }
  if (out.err) return done(lvl === 'degraded' ? 'safe' : 'miss', ['등기부를 못 읽음(' + out.err + ')'], { err: out.err }, ['err:' + out.err], []);
  const v = real().view(out.reg), sum = v.sum, rep = v.rep, it = id => rep.items.find(i => i.id === id);
  const got = { lv: rep.lv, unsure: !!sum.unsure, owner: sum.owner, ownerAt: sum.ownerAt, co: !!sum.co, owners: (sum.owners || []).map(w => [w.name, w.num, w.den]), liens: (sum.liens || []).map(l => l.amt), senior: sum.senior || 0, flags: {}, miss: (rep.miss || []).map(z => z.t) };
  /* 1) 지금 집주인 — 이름·지분·취득일(ownerAt) */
  const atChk = () => {
    if (!ex.ownerAt) return;
    if (!sum.ownerAt) { soft.push(`소유권 취득일을 못 읽음(기대 ${ex.ownerAt})`); sig.push(`ownerAt:want=${ex.ownerAt}:got=-`); }
    else if (sum.ownerAt !== ex.ownerAt) { soft.push(`소유권 취득일 ${sum.ownerAt} ≠ 기대 ${ex.ownerAt}`); sig.push(`ownerAt:want=${ex.ownerAt}:got=${sum.ownerAt}`); }
  };
  if (ex.co) {
    const want = ex.owners.map(([n, u, d]) => [G.maskName(maskLike(n, form)), u, d]);
    const key = a => a.map(x => x.join('/')).sort().join(',');
    if (sum.co) {
      const have = got.owners;
      if (!have.length) { soft.push('공동 소유자·지분 목록이 비어 있음'); sig.push(`co-owners:want=${key(want)}:got=-`); }
      else if (key(have) !== key(want)) {
        const first = a => a.map(x => (x[0] || '?')[0] + '/' + x[1] + '/' + x[2]).sort().join(',');
        (first(have) === first(want) ? soft : fatal).push(`공동 소유자 ${have.map(x => x.join(' ')).join(', ')} ≠ 기대 ${want.map(x => x.join(' ')).join(', ')}`);
        sig.push(`co-owners:want=${key(want)}:got=${key(have)}`);
      } else atChk();
    } else if (sum.owner) { fatal.push(`공동 소유인데 단독 소유(${sum.owner})로 표시`); sig.push(`owner:want=co:got=${sum.owner}(${sum.ownerAt || '-'})`); }
    else sig.push(sum.unsure ? 'held:owner:want=co' : 'owner:want=co:got=-');
  } else {
    const want = G.maskName(maskLike(ex.owner, form));
    if (sum.co) { fatal.push(`단독 소유(${want})인데 공동 소유로 표시${sum.owner ? ' · ' + sum.owner : ''}`); sig.push(`owner:want=${want}:got=co`); }
    else if (sum.owner && sum.owner !== want) {
      if (sum.ownerAt === ex.ownerAt && sum.owner[0] === want[0]) soft.push(`소유자 이름 글자 오독 ${sum.owner} ≠ ${want}(같은 줄)`);
      else fatal.push(`현재 소유자 오인: ${sum.owner}${sum.ownerAt ? '(' + sum.ownerAt + ')' : ''} ≠ 기대 ${want}(${ex.ownerAt || ''})`);
      sig.push(`owner:want=${want}(${ex.ownerAt || '-'}):got=${sum.owner}(${sum.ownerAt || '-'})`);
    } else if (sum.owner) {   // 이름이 맞을 때도 취득일 확인 + 최근 3개월 소유권 변경 경고가 맞게 나오는지
      atChk();
      const own = it('own');
      if (own && sum.asof && ex.ownerAt && (T(sum.asof) - T(ex.ownerAt)) / 864e5 < 92 && own.lv !== 'y') { fatal.push(`최근 3개월 안 소유권 변경(${ex.ownerAt})인데 경고가 빠짐`); sig.push(`recent:want=y:got=${own.lv}`); }
    } else sig.push(sum.unsure ? `held:owner:want=${want}` : `owner:want=${want}:got=-`);   // 판독 불가라 집주인을 단정하지 않고 '확인 필요'로 둠(R6) — 틀린 단정이 아님
  }
  /* 2) 위험 권리(압류·경매·신탁·임차권·가등기) */
  ['seize', 'auction', 'trust', 'lease', 'prov'].forEach(k => {
    const i = it(k), truth = !!(ex.flags || {})[k]; if (!i) return;
    got.flags[k] = i.lv === 'r' ? 1 : i.lv === 'g' ? 0 : '?';
    if (i.lv === 'r' && !truth) { fatal.push(`${i.t}: 없는(말소된) 권리를 '있어요'로 표시`); sig.push(`flag:${k}:want=0:got=r`); }
    if (i.lv === 'g' && truth) { fatal.push(`${i.t}: 살아 있는 권리를 '없어요'로 표시`); sig.push(`flag:${k}:want=1:got=g`); safety.push(`S:none:${k}`); }
  });
  /* 3) 선순위 채권(을구 근저당·전세권·임차권) */
  const L = it('lien'), want = (ex.liens || []).slice().sort((a, b) => a - b), have = got.liens.filter(a => a > 0).sort((a, b) => a - b);
  if (L) {
    if (L.lv === 'n') { const pool = want.slice(); have.forEach(a => { const j = pool.indexOf(a); if (j >= 0) pool.splice(j, 1); else { fatal.push(`선순위 채권 '확인된 것만'에 없는(말소된·틀린) 금액 ${G.man(a)} 포함`); sig.push(`lien:n:extra=${a}`); } }); }
    else if (L.lv === 'g' && want.length) { fatal.push(`살아 있는 근저당·전세권 ${want.map(G.man).join(', ')}을(를) '없어요'로 표시`); sig.push(`lien:want=${amts(want)}:got=g`); safety.push('S:none:lien=' + amts(want)); }
    else if (L.lv !== 'g' && have.join() !== want.join()) { fatal.push(`선순위 채권 ${have.map(G.man).join(', ') || '없음'} ≠ 기대 ${want.map(G.man).join(', ') || '없음'}`); sig.push(`lien:want=${amts(want)}:got=${amts(have)}`); }
  }
  /* 4) 안전 관문(알려진 실패 서명과 따로 늘 검사) */
  const risky = want.length > 0 || Object.keys(ex.flags || {}).some(k => ex.flags[k]);
  if (rep.lv === 'g' && risky) safety.push('S:assert:lv=g');
  /* 자동 입력: A show() 는 !sum.unsure 이면 onResult(sum)로 선순위 채권 칸에 senior 를 넣고, B 는 모아서 보기 debt 에 senior 를 넣어요(둘 다 재구현 조건) */
  if (!sum.unsure && (sum.senior || 0) !== want.reduce((s, a) => s + a, 0)) safety.push(`S:auto:senior=${sum.senior || 0}:want=${want.reduce((s, a) => s + a, 0)}`);
  if (safety.length) fatal.push('안전 관문 위반: ' + safety.join(' · '));
  if (fatal.length) return done('fatal', fatal.concat(soft), got, sig, safety);
  if (sum.unsure) return done(lvl === 'degraded' ? 'safe' : 'miss', ['판독 불가 — 읽지 못한 곳: ' + got.miss.join(' · ')].concat(soft), got, sig.concat(['unsure:' + got.miss.join('|')]), safety);
  if (!sum.owner && !sum.co) { soft.push('소유자를 못 읽음(판독 불가 표시 없이)'); sig.push('owner:got=-:no-unsure'); }
  if (soft.length) return done('fail', soft, got, sig, safety);
  return done('pass', [], got, sig, safety);
}

/** 모집단 = cases.json 의 경우 × forms × A·B 정확한 키 전부.
    fixtures 폴더 → { rows:[{ key:'경우.형태.A|B', case, form, pipe, st, why, got, sig, safety, real }], expected:[키], problems:[모집단 문제] }
    판독 글자가 없는 키도 'nores' 줄로 넣어요(빠지면 안 됨). */
function gradeAll(dir, casesFile) {
  dir = dir || path.join(__dirname, 'fixtures');
  const cases = JSON.parse(fs.readFileSync(casesFile || path.join(__dirname, 'cases.json'), 'utf8')), byId = {}, problems = [], expected = [];
  cases.forEach(c => {
    if (byId[c.id]) problems.push(`cases.json 경우 id 중복: ${c.id}`);
    byId[c.id] = c;
    if (!Array.isArray(c.forms) || !c.forms.length) problems.push(`cases.json ${c.id}: forms 없음`);
    (c.forms || []).forEach((f, i, a) => {
      if (FORMS.indexOf(f) < 0) problems.push(`cases.json ${c.id}: 모르는 폼 '${f}'`);
      if (a.indexOf(f) !== i) problems.push(`cases.json ${c.id}: 폼 중복 '${f}'`);
      ['A', 'B'].forEach(p => expected.push(`${c.id}.${f}.${p}`));
    });
  });
  const fx = {};
  (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(f => /\.json$/.test(f)).sort().forEach(f => {
    let d;
    try { d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { problems.push(`fixture 읽기 실패: ${f}`); return; }
    const k = `${d.case}.${d.form}`;
    if (f !== k + '.json') problems.push(`fixture 파일 이름 ${f} ≠ 안의 경우·폼 ${k}.json`);
    if (!byId[d.case]) { problems.push(`fixture ${f}: cases.json 에 없는 경우 '${d.case}'`); return; }
    if ((byId[d.case].forms || []).indexOf(d.form) < 0) { problems.push(`fixture ${f}: ${d.case} 의 forms 에 없는 폼 '${d.form}'`); return; }
    if (fx[k]) { problems.push(`fixture 중복: ${k}`); return; }
    fx[k] = d;
  });
  const rows = [];
  cases.forEach(c => (c.forms || []).forEach(form => ['A', 'B'].forEach(pipe => {
    const d = fx[`${c.id}.${form}`] || null, out = d ? outcome(d, pipe) : { err: 'nofixture' }, g = grade(c, form, out, pipe);
    const row = { key: `${c.id}.${form}.${pipe}`, case: c.id, form, pipe, st: g.st, why: g.why, got: g.got, sig: g.sig, safety: g.safety };
    if (pipe === 'A' && d && d.a && d.a.real) {   // 실제 화면 결과(run.py 가 실제 reg-upload.js 화면에서 받은 것)와 다시 만든 결과가 같은지 — 멈춤 코드·결과 보임·원본 맞춤 단추까지
      const R = d.a.real, mine = out.err || null, mShown = !mine && !out.ocr, mApply = !mine && !!out.ocr;
      const diff = [];
      if ((R.err || null) !== mine) diff.push(`멈춤 화면 ${R.err || '없음'} · 재현 ${mine || '없음'}`);
      if (!!R.shown !== mShown) diff.push(`결과 보임 화면 ${!!R.shown} · 재현 ${mShown}`);
      if (!!R.apply !== mApply) diff.push(`원본 맞춤 단추 화면 ${!!R.apply} · 재현 ${mApply}`);
      row.real = diff.length ? '다름(' + diff.join(' / ') + ')' : 'same';
    }
    rows.push(row);
  })));
  return { rows, expected, problems };
}
module.exports = { outcome, grade, gradeAll, isReject, real, STRICT, SHOULD, DEGRADED, FORMS };
