/* 부동산 종류별 질문이 같은 공용 계산 함수로 가는지(대표 2026-12-10 22:27) — 실행: node tools/kind-route-test.js
   규칙 경로(내 비서 화면 순서: tools/assistant-eval/run.js converse)·AI 계산 도구(calc_card·acq_tax·transfer_tax)·세금 화면 상자(tax/kind-tax.js)가
   tax-engine acqTaxKind·cgtNonHouse, loan-core brokerKind, rent-core convCap 과 같은 숫자를 내는지 본다.
   고친 오류(이 시험이 다시 생기지 않게 막음): 농지 취득세 4.6%(맞는 값 3.4%)·농지 질문이 농지취득자격증명 안내로만, 법인 아파트 3%(맞는 값 12%),
   상가·땅 양도세가 '집이 하나뿐인가요?'로, 상가 중개보수·상가 전환율이 수익률 안내로, 오피스텔 중개보수가 주택 요율 0.4%(맞는 값 0.5%). */
'use strict';
const R = require('./assistant-eval/run.js');
const TL = require('../assets/assistant-tools.js');
const RT = require('../assets/asst-rule-tools.js');
const T = require('../tax/tax-engine.js');
const L = require('../assets/loan-core.js');
const O = require('./accuracy-oracle.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 500) : ''); } };
const man = w => { const v = Math.round(w / 1e4), e = Math.floor(v / 1e4), m = v % 1e4; return (e ? e.toLocaleString('ko-KR') + '억' : '') + (m ? (e ? ' ' : '') + m.toLocaleString('ko-KR') + '만' : '') + ' 원'; };

(async () => {
  const say = async q => { const a = await R.converse([q], R.envOf()); return { route: a.route, text: String(a.text || '').replace(/\s+/g, ' ') }; };
  const E = 1e8;
  /* ① 취득세 */
  const acq = [['상가 8억 취득세 얼마야', 'comm', 8 * E], ['농지 3억 사면 취득세', 'farmland', 3 * E], ['토지 5억 취득세', 'land', 5 * E], ['꼬마빌딩 20억 사면 취득세', 'building', 20 * E],
    ['오피스텔 3억 취득세', 'offi', 3 * E], ['논 2억 취득세 얼마', 'farmland', 2 * E], ['임야 1억 사면 취득세는', 'land', 1 * E], ['사무실 4억 취득세', 'comm', 4 * E]];
  for (const [q, kind, P] of acq) {
    const a = await say(q), want = O.acq({ kind, price: P }).total;
    check(`취득세 규칙 경로: ${q} → ${man(want)}`, a.route === 'acq_tax' && a.text.includes(man(want)), a);
    check(`취득세 엔진=정답: ${q}`, T.acqTaxKind({ kind, price: P }).total === want);
  }
  { const a = await say('법인으로 아파트 10억 사면 취득세'), want = O.acq({ kind: 'house', price: 10 * E, corp: true }).total;
    check('법인 아파트 10억 → 12.4%(1억 2,400만 원)', a.route === 'acq_tax' && a.text.includes(man(want)) && /12\.4%/.test(a.text), a); }
  { const a = await say('논현동 아파트 10억 취득세 1주택');
    check('논현동(지명 속 논)은 농지가 아님 → 주택 3%', a.route === 'acq_tax' && /3,300만 원/.test(a.text) && !/농지/.test(a.text), a); }
  { const a = await say('논현동 아파트 10억 취득세 2주택');
    check('2주택·지역 모름 → 비조정으로 짐작하지 않고 조정 8,400만·비조정 3,300만 나란히', /조정대상지역이면 8,400만 원/.test(a.text) && /아니면 3,300만 원/.test(a.text), a); }
  /* ② 양도세 */
  const cg = [['상가 5년 보유 3억에 사서 6억에 팔면 양도세', 'comm', 5, 3 * E, 6 * E], ['땅 10년 전에 2억에 사서 5억에 팔면 양도세', 'land', 10, 2 * E, 5 * E],
    ['건물 1년 전에 10억에 사서 12억에 팔면 양도세', 'building', 1, 10 * E, 12 * E], ['비사업용 토지 3년 보유 1억에 사서 4억에 팔면 양도세', 'land', 3, 1 * E, 4 * E]];
  for (const [q, kind, y, ap, sp] of cg) {
    const today = T.todayStr(), p = { kind, acqDate: T.addYears(today, -y), saleDate: today, acqPrice: ap, salePrice: sp, expenses: 0, nonBiz: /비사업용/.test(q) };
    const want = O.cgtNonHouse(p).total, a = await say(q);
    check(`양도세 규칙 경로: ${q} → ${man(want)}(1주택 질문 없이)`, a.route === 'transfer_tax' && a.text.includes(man(want)) && !/집이 이 집 하나뿐/.test(a.text), a);
  }
  { const a = await say('땅 10년 전에 2억에 사서 5억에 팔면 양도세');
    check('땅 양도세: 비사업용이면 얼마인지 함께', /비사업용 토지라면/.test(a.text), a.text.slice(0, 200)); }
  /* ③ 중개보수 */
  const br = [['상가 10억 매매 중개보수 얼마', 'comm', 'sale', 100000, 0], ['오피스텔 3억 매매 중개보수', 'offi', 'sale', 30000, 0], ['상가 보증금 5000 월세 300 중개보수', 'comm', 'lease', 5000, 300],
    ['토지 7억 복비 얼마야', 'land', 'sale', 70000, 0], ['오피스텔 전세 2억 중개보수', 'offi', 'lease', 20000, 0]];
  for (const [q, kind, deal, amt, rent] of br) {
    const b = L.brokerKind(kind, deal, amt, rent), a = await say(q);
    const want = O.broker(kind === 'offi' ? 'offi' : 'other', deal, deal === 'sale' ? amt : O.leaseAmt(amt, rent)).fee;
    check(`중개보수 공용 함수=정답: ${q}`, Math.abs(b.feeBase - want) < 0.01, [b.feeBase, want]);
    const feeTxt = (Math.round(b.fee) >= 10000 ? Math.floor(Math.round(b.fee) / 10000) + '억' : '') + (Math.round(b.fee) % 10000).toLocaleString('ko-KR') + '만 원';
    check(`중개보수 규칙 경로: ${q} → ${feeTxt}`, a.route === 'broker_fee' && a.text.includes(feeTxt), a);
  }
  /* ④ 전환율·보유세 */
  { const a = await say('상가 월세 전환율 얼마까지'); check('상가 전환율 → 12%·기준금리 × 4.5배(수익률 안내 아님)', /12%/.test(a.text) && /4\.5배/.test(a.text) && !/수익률/.test(a.text.slice(0, 60)), a); }
  { const a = await say('전월세 전환율 상한 얼마야'); check('주택 전환율 → 10%·기준금리 + 2%p', /10%/.test(a.text) && /2%p/.test(a.text), a); }
  { const a = await say('상가 재산세 얼마나 나와'); check('상가 재산세 → 건물 0.25%·별도합산(시세로 짐작하지 않음)', /0\.25%/.test(a.text) && /별도합산/.test(a.text) && /매매가로는 계산하지 않아요/.test(a.text), a); }
  /* ⑤ AI 계산 도구(언어모델이 부르는 길) */
  const EV = { T, today: '2026-12-10', ADJ: { isAdjusted: () => false } };
  { const r = await TL.run({ tool: 'acq_tax', args: { price: 80000, houses: 1, kind: 'comm' } }, EV); check('acq_tax kind=comm → 4.6%', r.ok && r.value.total_won === O.acq({ kind: 'comm', price: 8 * E }).total, r); }
  { const r = await TL.run({ tool: 'acq_tax', args: { price: 30000, houses: 1, kind: 'farmland' } }, EV); check('acq_tax kind=farmland → 3.4%', r.ok && r.value.total_won === O.acq({ kind: 'farmland', price: 3 * E }).total, r); }
  { const r = await TL.run({ tool: 'acq_tax', args: { price: 100000, houses: 1, corp: 'y' } }, EV); check('acq_tax corp=y → 12%', r.ok && r.value.rate === 0.12, r); }
  { const r = await TL.run({ tool: 'acq_tax', args: { price: 100000, houses: 1, kind: 'villa' } }, EV); check('acq_tax kind=villa → 주택 3%', r.ok && r.value.rate === 0.03, r); }
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2016-12-10', acqp: 20000, salep: 50000, hh: 1, kind: 'land' } }, EV);
    const want = O.cgtNonHouse({ acqDate: '2016-12-10', saleDate: '2026-12-10', acqPrice: 2 * E, salePrice: 5 * E }).total;
    check('transfer_tax kind=land → 되묻기 없이 토지 세율', r.ok && r.value.total_won === want && r.value.nonbiz_total > r.value.total, r); }
  { const r = await TL.run({ tool: 'transfer_tax', args: { acq: '2026-03-01', acqp: 50000, salep: 60000, hh: 1, kind: 'comm' } }, EV);
    check('transfer_tax 상가 1년 미만 → 50%', r.ok && /50%/.test(r.value.rate), r); }
  /* calc_card(규칙 계산 도구)도 같은 카드 */
  { const rules = R.rulesOf ? R.rulesOf() : null;
    if (rules) { const r = await rules.run('calc', '농지 3억 취득세'); check('calc_card: 농지 3억 → 1,020만 원', r && r.ok && JSON.stringify(r.value).includes('1,020만 원'), r && r.value); }
    else check('calc_card 시험 환경', false); }
  /* ⑥ 세금 화면 상자: 같은 함수를 부르는지(코드 확인) */
  const fs = require('fs'), src = fs.readFileSync(require('path').join(__dirname, '../tax/kind-tax.js'), 'utf8'), html = fs.readFileSync(require('path').join(__dirname, '../tax/index.html'), 'utf8');
  check('세금 화면 상자: acqTaxKind·cgtNonHouse·brokerKind 공용 함수만 씀(세율 숫자 없음)', /acqTaxKind/.test(src) && /cgtNonHouse/.test(src) && /brokerKind/.test(src) && !/0\.04|0\.046|0\.009/.test(src));
  check('세금 화면 상자: 보유세도 propTaxNonHouse·compTaxLand 공용 함수', /propTaxNonHouse/.test(src) && /compTaxLand/.test(src) && /id="kBldg"/.test(html) && /id="kLand"/.test(html) && /id="kLandKind"/.test(html));
  check('세금 화면: #kind 상자와 스크립트', /id="kind"/.test(html) && /kind-tax\.js\?v=\d+/.test(html) && /loan-core\.js\?v=\d+/.test(html));
  console.log(`부동산 종류별 공용 함수 경로 시험: 통과 ${ok} · 실패 ${bad}`);
  process.exit(bad ? 1 : 0);
})();
