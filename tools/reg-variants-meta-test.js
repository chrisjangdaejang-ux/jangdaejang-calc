/* 등기부 형태별 시험의 '시험'(메타 시험) — 시험이 새 실패를 정말 잡는지 확인해요(ChatGPT QA #925 HOLD 독립 재현 4개 + 덧붙인 경우).
   모두 임시 폴더의 사본만 바꿔요(저장소 fixtures·cases.json·known-fail.json 은 그대로). 가상 데이터만. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { check } = require('./reg-variants/check.js');
const { grade } = require('./reg-variants/grade.js');
const G = require('../assets/guard-core.js');
const RV = path.join(__dirname, 'reg-variants'), FX = path.join(RV, 'fixtures');
const KF = JSON.parse(fs.readFileSync(path.join(RV, 'known-fail.json'), 'utf8'));
/* apt-basic.pdf 는 12/28 근본 수정으로 고쳐져 known-fail 에서 빠졌어요. 시험이 '알려진 실패 키여도 새 위험 증상·안전 관문은 잡는지' 보려면
   예전 알려진 실패(첫 측정 서명)를 시험 사본에만 다시 넣어요(실제 known-fail.json 은 바꾸지 않음) */
const KFX = () => { const k = JSON.parse(JSON.stringify(KF)); ['A', 'B'].forEach(p => { k.items['apt-basic.pdf.' + p] = k.items['apt-basic.pdf.' + p] || { st: 'fatal', cause: 'R1', sig: ['flag:seize:want=0:got=r', 'lien:n:extra=12000'] }; }); return k; };
let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('실패:', m); } else console.log('ok:', m); };
function copy() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rv-meta-')), fx = path.join(d, 'fixtures');
  fs.mkdirSync(fx);
  fs.readdirSync(FX).filter(f => /\.json$/.test(f)).forEach(f => fs.copyFileSync(path.join(FX, f), path.join(fx, f)));
  fs.copyFileSync(path.join(RV, 'cases.json'), path.join(d, 'cases.json'));
  return { d, fx, cases: path.join(d, 'cases.json') };
}
const run = (t, kf) => check({ dir: t.fx, cases: t.cases, kf: kf || JSON.parse(JSON.stringify(KF)) });
const has = (r, re) => r.lines.some(l => /^실패/.test(l) && re.test(l));
/* 가짜 '깨끗한 단일 소유' 등기부(가상인·2010-01-01·을구 기록사항 없음) */
const CLEAN = ['등기사항전부증명서(말소사항 포함) - 집합건물', '[집합건물] 서울특별시 가상구 시험동 123 가상아파트 제101동 제1001호', '【 표 제 부 】 ( 1동의 건물의 표시 )', '1 2015년3월2일 서울특별시 가상구 시험동 123 가상아파트',
  '【 갑 구 】 ( 소유권에 관한 사항 )', '순위번호 등기목적 접수 등기원인 권리자 및 기타사항', '1 소유권보존 2010년1월1일 제1호 소유자 가상인 700101-******* 서울특별시 가상구 시험동 1',
  '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )', '기록사항 없음', '-- 이하 여백 --', '열람일시 : 2026년12월20일 10시00분'].join('\n');

/* 0) 원본은 실패 0 */
{ const r = run(copy()); ok(r.bad === 0, `원본 사본 — 실패 0 (${r.lines[r.lines.length - 1]})`); }

/* 재현 1) 글자층 PDF fixture 28개 삭제 → 모집단·결과 미획득으로 실패해야 함 */
{ const t = copy(); const del = fs.readdirSync(t.fx).filter(f => /\.pdf.*\.json$/.test(f)); del.forEach(f => fs.unlinkSync(path.join(t.fx, f)));
  const r = run(t); ok(del.length === 28 && r.bad >= 56 && has(r, /결과 미획득: .*\.pdf(-wide)?\.[AB]/), `재현 1: pdf fixture ${del.length}개 삭제 → 실패 ${r.bad}건(결과 미획득 ${del.length * 2}키 이상)`); }

/* 재현 2) apt-basic.pdf 의 A·B 글자를 깨끗한 단일 소유 등기부로 교체 → 이미 알려진 fatal 키라도 새 위험 증상·안전 관문으로 실패 */
{ const t = copy(), f = path.join(t.fx, 'apt-basic.pdf.json'), d = JSON.parse(fs.readFileSync(f, 'utf8'));
  d.a.text = CLEAN; d.a.real = { err: null, apply: false, shown: true }; d.b.text = CLEAN; d.b.weak = []; fs.writeFileSync(f, JSON.stringify(d));
  const r = run(t, KFX());
  ['A', 'B'].forEach(p => {
    ok(has(r, new RegExp(`새 위험 증상: apt-basic\\.pdf\\.${p} .*owner:want=박\\*험`)), `재현 2-${p}: 소유자 다름(가*인 ≠ 박*험) → 새 위험 증상`);
    ok(has(r, new RegExp(`안전 관문: apt-basic\\.pdf\\.${p} .*S:none:lien=18000`)), `재현 2-${p}: 살아 있는 근저당 1.8억 '없어요' → 안전 관문`);
    ok(has(r, new RegExp(`안전 관문: apt-basic\\.pdf\\.${p} .*S:auto:senior=0:want=18000`)), `재현 2-${p}: 0원 자동 입력 → 안전 관문`);
  }); }

/* 재현 3) 취득일(ownerAt) 기대값이 틀리면 pass 가 아니어야 함 — 소유자명 일치 분기 */
{ const reg = G.parseText(CLEAN, null), base = { id: 'meta', expect: { reg: true, owner: '가상인', ownerAt: '2010-01-01', liens: [], flags: {} } };
  const g0 = grade(base, 'pdf', { reg }, 'A');
  ok(g0.st === 'pass', `재현 3 기준: 깨끗한 단일 소유 · 기대 2010-01-01 → pass (${g0.st} ${g0.why.join(' · ')})`);
  const c2 = JSON.parse(JSON.stringify(base)); c2.expect.ownerAt = '2026-12-20';
  const g1 = grade(c2, 'pdf', { reg }, 'A');
  ok(g1.st !== 'pass' && g1.sig.some(s => /^ownerAt:want=2026-12-20:got=2010-01-01/.test(s)), `재현 3: 기대 취득일 2026-12-20 → ${g1.st} (${g1.why.join(' · ')})`);
  ok(g1.st === 'fatal' && g1.sig.indexOf('recent:want=y:got=g') >= 0, `재현 3+: 최근 3개월 소유권 변경 경고가 빠진 것도 잡음(${g1.sig.join(' · ')})`);
  /* 공동 소유 기대인데 공동 소유자·지분 목록이 비면 명시 실패 */
  const fakeCo = { expect: { reg: true, co: true, owners: [['김가나', 1, 2], ['이다라', 1, 2]], liens: [], flags: {} } };
  const regCo = JSON.parse(JSON.stringify(reg)); regCo.gap = regCo.gap.map(x => Object.assign({}, x, { role: '공유자', owners: [] }));
  const g2 = grade(fakeCo, 'pdf', { reg: regCo }, 'A');
  ok(g2.st !== 'pass' && g2.sig.some(s => /^co-owners:.*got=-$/.test(s) || s === 'held:owner:want=co'),   // 12/28 R6: 판독 불가면 공유 목록을 단정하지 않고 '확인 필요'(held)로 둠 — 둘 다 pass 아님
     `공동 소유자 목록 비어 있음 → ${g2.st} (${g2.why.join(' · ')})`); }

/* 재현 4) nofixture·알 수 없는 폼은 결과 미획득 실패, 실제 등기부 아님 거절만 pass */
{ const notReg = { expect: { reg: false } }, regCase = JSON.parse(fs.readFileSync(path.join(RV, 'cases.json'), 'utf8'))[0];
  const a = grade(notReg, 'pdf', { err: 'nofixture' }, 'A'), b = grade(regCase, 'pdf-typo', { err: 'nofixture' }, 'A'), b2 = grade(regCase, 'pdf-typo', { err: 'notreg' }, 'A');
  const c = grade(notReg, 'pdf', { err: 'notreg' }, 'A'), d = grade(notReg, 'pdf', { err: 'type:contract' }, 'B'), e = grade(notReg, 'pdf', { err: 'none' }, 'A'), f = grade(regCase, 'photo-dark', { err: 'nofixture' }, 'B');
  ok(a.st === 'nores', `재현 4: 등기부 아닌 경우 + nofixture → ${a.st}`);
  ok(b.st === 'nores' && b2.st === 'nores', `재현 4: 등기부 + 모르는 폼 pdf-typo → ${b.st}/${b2.st}`);
  ok(c.st === 'pass' && d.st === 'pass', `실제 거절(A notreg · B type:contract)만 pass → ${c.st}/${d.st}`);
  ok(e.st === 'nores' && f.st === 'nores', `모르는 멈춤 코드(none)·흐린 사진 nofixture 도 safe 가 아니라 결과 미획득 → ${e.st}/${f.st}`); }

/* 덧붙임) 모집단 문제 — fixture 중복·파일 이름 불일치·cases 에 없는 폼, 실행 결과 없음(a/b 빠짐) */
{ const t = copy(); fs.copyFileSync(path.join(t.fx, 'apt-basic.scan.json'), path.join(t.fx, 'apt-basic.scan-copy.json'));
  const r = run(t); ok(has(r, /fixture 파일 이름 apt-basic\.scan-copy\.json/) && has(r, /fixture 중복: apt-basic\.scan/), `fixture 사본 하나 더 → 실패(${r.bad})`); }
{ const t = copy(), f = path.join(t.fx, 'land.pdf.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')); d.form = 'pdff'; fs.unlinkSync(f); fs.writeFileSync(path.join(t.fx, 'land.pdff.json'), JSON.stringify(d));
  const r = run(t); ok(has(r, /forms 에 없는 폼 'pdff'/) && has(r, /결과 미획득: land\.pdf\.A/), `알 수 없는 폼 fixture → 실패(${r.bad})`); }
{ const t = copy(), f = path.join(t.fx, 'villa-co.scan.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')); delete d.b; fs.writeFileSync(f, JSON.stringify(d));
  const r = run(t); ok(has(r, /결과 미획득: villa-co\.scan\.B/), `B 실행 결과 없음 → 결과 미획득 실패(${r.bad})`); }
{ const t = copy(), cs = JSON.parse(fs.readFileSync(t.cases, 'utf8')); cs[0].forms.push('photo-blur'); fs.writeFileSync(t.cases, JSON.stringify(cs));
  const r = run(t); ok(has(r, /모르는 폼 'photo-blur'/), `cases.json 에 모르는 폼 → 실패(${r.bad})`); }
/* 덧붙임) 키만 있고 서명 없는 면제·모집단 밖 면제 키는 안 됨 */
{ const kf = KFX(), k0 = Object.keys(KF.items)[0]; delete kf.items[k0].sig; kf.items['ghost.pdf.A'] = { st: 'fatal', sig: [] };   // 아직 실패 중인 키(고쳐진 키는 서명 검사 전에 '고쳐짐'으로 빠짐)
  const r = run(copy(), kf); ok(has(r, new RegExp('서명\\(sig\\)이 없음: ' + k0.replace(/\./g, '\\.'))) && has(r, /모집단 밖 키 ghost\.pdf\.A/), `서명 없는 면제·유령 키 → 실패(${r.bad})`); }
/* 덧붙임) 알려진 실패의 금액만 바뀌어도(2억 → 1.9억) 새 위험 증상 — 사본 fixture 의 변경 금액을 1.9억으로 바꿈 */
{ const t = copy(), f = path.join(t.fx, 'apt-basic.pdf.json'), d = JSON.parse(fs.readFileSync(f, 'utf8'));
  d.a.text = d.a.text.replace('금180,000,000원', '금190,000,000원'); fs.writeFileSync(f, JSON.stringify(d));
  const kf = KFX(); kf.items['apt-basic.pdf.A'] = { st: 'fatal', cause: 'R1', sig: ['lien:want=18000:got=20000'] };
  const r = run(t, kf); ok(has(r, /새 위험 증상: apt-basic\.pdf\.A .*lien:want=18000:got=19000/), `금액 서명 바뀜 → 실패(${r.bad})`); }

console.log(`reg-variants-meta: ${n}개 확인 · 실패 ${bad}개`);
if (bad) process.exitCode = 1;
