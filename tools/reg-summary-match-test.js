/* 등기부 분석 = '주요 등기사항 요약' 수준 대조 시험(대표 12/28 16:00 "지난번 당근 등기부 분석 이상은 돼야 해")
   가상 등기부(tools/reg-variants · tools/fixtures/reg-rebuilt)를 두 화면 길(A 전세 안전 점검 · B AI 비서 첨부)로 읽어
   판독 완료(판독 불가 아님)라고 보여 준 결과는 아래 네 가지가 기대값·맨 뒤 요약과 100% 같아야 해요. 하나라도 다르면 실패.
     ① 지금 집주인 · 단독/공유(공유면 이름·지분 전부) · 취득일
     ② 갑구 살아 있는 기타 권리(압류·가압류·가처분·경매개시결정·신탁·가등기) — 있는 것만 '있어요'
     ③ 을구 살아 있는 근저당·전세권·임차권 건수·금액
     ④ 말소된 권리는 '있어요'·금액에 넣지 않음(①~③에 포함)
   판독 불가로 멈춘 결과는 '확인 필요'로만 보여야 해요(틀린 집주인·지워진 권리 '있어요'·틀린 금액 목록 금지).
   자료는 모두 지어낸 값이에요. 서버·외부로 보내지 않아요. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const G = require(path.join(ROOT, 'assets', 'guard-core.js'));
const { outcome, real } = require(path.join(__dirname, 'reg-variants', 'grade.js'));
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'reg-variants', 'cases.json'), 'utf8'));
const FX = path.join(__dirname, 'reg-variants', 'fixtures');
const COMPANY = /(주식회사|\(주\)|유한회사|법인|은행|금고|조합|공사|공단|보증|캐피탈|저축|대부|신탁)/;
const maskLike = (s, form) => (/^shot-recon/.test(form) && s && !COMPANY.test(s)) ? s[0] + '*'.repeat(s.length - 1) : s;
const FLAGS = ['seize', 'auction', 'trust', 'prov', 'lease'];
let full = 0, held = 0, bad = 0, total = 0, rej = 0;
const fails = [];
const amts = a => a.slice().sort((x, y) => x - y).join('+') || '-';

/* 맨 뒤 요약 자체와 우리 결과가 같은지(요약을 읽었을 때만) */
function summaryAgree(reg, sum) {
  const S = reg.sumOwn, out = [];
  if (!S) return out;
  const liveE = (reg.eul || []).filter(x => !x.cancelled && !x.sub && !x.rec && !/^\d+(?:-\d+)?번/.test(x.purpose));
  if (S.eul && S.eul.st === 'items') {
    const sn = S.eul.items.map(z => z.no).sort().join(','), bn = liveE.map(x => x.no).sort().join(',');
    if (sn !== bn) out.push(`요약 을구 ${sn} ≠ 본문 살아 있는 을구 ${bn}`);
  }
  if (S.eul && S.eul.st === 'none' && liveE.length) out.push(`요약 을구 없음 ≠ 본문 살아 있는 을구 ${liveE.length}건`);
  if (S.rows && S.rows.length) {
    if (sum.co !== (S.rows.length >= 2)) out.push(`요약 소유자 ${S.rows.length}명 ≠ ${sum.co ? '공유' : '단독'}`);
    const names = sum.co ? (sum.owners || []).map(w => w.name) : [sum.owner];
    S.rows.forEach(r => { if (!names.some(n => G.nameCmp(n, r.name) !== 'diff')) out.push(`요약 소유자 ${r.name} 가 결과(${names.join('·')})에 없음`); });
  }
  return out;
}

function check(c, form, pipe, fx) {
  const o = outcome(fx, pipe), ex = c.expect, key = `${c.id}.${form}.${pipe}`;
  total++;
  if (o.err) { rej++; return; }   // 등기부를 못 읽어 멈춤(단정 없음) — 정확도 집계는 tools/reg-variants-test.js
  const v = real().view(o.reg), sum = v.sum, rep = v.rep, it = id => rep.items.find(i => i.id === id), why = [];
  const wantOwner = ex.co ? null : G.maskName(maskLike(ex.owner, form));
  const wantCo = ex.co ? ex.owners.map(([n, u, d]) => [G.maskName(maskLike(n, form)), u, d].join('/')).sort().join(',') : '';
  const wantL = amts(ex.liens || []);
  if (!sum.unsure) {
    /* ① */
    if (ex.co) { const have = (sum.owners || []).map(w => [w.name, w.num, w.den].join('/')).sort().join(','); if (!sum.co || have !== wantCo) why.push(`① 공유 ${have || '-'} ≠ ${wantCo}`); }
    else { if (sum.co || sum.owner !== wantOwner) why.push(`① 집주인 ${sum.co ? '공유' : sum.owner} ≠ ${wantOwner}`); if (ex.ownerAt && sum.ownerAt !== ex.ownerAt) why.push(`① 취득일 ${sum.ownerAt} ≠ ${ex.ownerAt}`); }
    /* ②④ */
    FLAGS.forEach(k => { const i = it(k); if (!i) return; const t = !!(ex.flags || {})[k]; if ((i.lv === 'r') !== t) why.push(`② ${i.t} ${i.v} ≠ ${t ? '있어요' : '없어요'}`); });
    /* ③④ */
    const have = amts((sum.liens || []).map(l => l.amt));
    if (have !== wantL) why.push(`③ 을구 ${have} ≠ ${wantL}`);
    summaryAgree(o.reg, sum).forEach(s => why.push('요약 대조: ' + s));
    if (why.length) { bad++; fails.push(`${key} [판독 완료인데 다름] ${why.join(' · ')}`); } else full++;
  } else {
    held++;
    if (ex.co) { const have = (sum.owners || []).map(w => [w.name, w.num, w.den].join('/')).sort().join(','); if (sum.co && have !== wantCo) why.push(`판독 불가인데 공유 ${have || '-'} 단정(기대 ${wantCo})`); if (!sum.co && sum.owner) why.push(`판독 불가인데 단독 ${sum.owner} 단정`); }
    else { if (sum.co) why.push('판독 불가인데 공유로 단정'); if (sum.owner && sum.owner !== wantOwner) why.push(`판독 불가인데 집주인 ${sum.owner} 단정`); }
    FLAGS.forEach(k => { const i = it(k); if (i && i.lv === 'r' && !(ex.flags || {})[k]) why.push(`판독 불가인데 지워진 ${i.t} '있어요'`); });
    const pool = (ex.liens || []).slice();
    (sum.liens || []).filter(l => l.amt > 0).forEach(l => { const j = pool.indexOf(l.amt);   // 0 = 금액 못 읽음('금액 확인 못 함')
    if (j >= 0) pool.splice(j, 1); else why.push(`판독 불가인데 확인된 금액에 틀린 ${G.man(l.amt)}`); });
    const L = it('lien'); if (L && L.v === '없어요' && (ex.liens || []).length) why.push('판독 불가인데 을구 없어요');
    if (why.length) { bad++; fails.push(`${key} [판독 불가 단정] ${why.join(' · ')}`); }
  }
}

cases.filter(c => c.expect.reg).forEach(c => c.forms.forEach(form => {
  const f = path.join(FX, `${c.id}.${form}.json`); if (!fs.existsSync(f)) { bad++; fails.push(`${c.id}.${form} fixture 없음`); return; }
  const fx = JSON.parse(fs.readFileSync(f, 'utf8'));
  ['A', 'B'].forEach(p => check(c, form, p, fx));
}));

/* 재구성본(당근 '등기사항 재구성' 모양) 대표 제보 재현 — 요약과 완전히 같아야 함 */
{ const T = fs.readFileSync(path.join(__dirname, 'fixtures', 'reg-rebuilt', 'ocr-capture.txt'), 'utf8');
  const reg = G.parseText(T, { weak: [], ocr: true }), sum = G.summary(reg), why = [];
  total++;
  if (sum.unsure) why.push('판독 불가');
  if (sum.owner !== '나**' || sum.co) why.push('집주인 ' + sum.owner);
  if ((sum.liens || []).length) why.push('을구 ' + sum.liens.length + '건');
  if (Object.keys(sum.flags).some(k => sum.flags[k])) why.push('갑구 기타 ' + JSON.stringify(sum.flags));
  summaryAgree(reg, sum).forEach(s => why.push('요약 대조: ' + s));
  if (why.length) { bad++; fails.push('reg-rebuilt 대표 재현: ' + why.join(' · ')); } else full++;
}

fails.forEach(s => console.log('실패:', s));
console.log(`요약 수준 대조: 전체 ${total}건 · 판독 완료하며 100% 일치 ${full}건 · 판독 불가('확인 필요'로 멈춤) ${held}건 · 등기부 못 읽어 멈춤 ${rej}건 · 다름 ${bad}건`);
process.exit(bad ? 1 : 0);
