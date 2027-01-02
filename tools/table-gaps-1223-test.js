/* engine #333 매트릭스 4회차 '표 없는 턴 33개' 원인별 고침 — 자료·계산이 있는데 표가 없던 것
   ① 주택 외(오피스텔·상가·건물·토지) 취득세 계산표 ② 땅 면적 + 용도지역 → 최대 규모 계산표 ③ 동에 거래가 없으면 시·군·구 전체 + 그렇다고 밝힘(area_trades) · 실행: node tools/table-gaps-1223-test.js */
'use strict';
require('../assets/zone-ord-data.js');
const AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), RT = require('../assets/asst-rule-tools.js'), G = require('../assets/guide-core.js'), fs = require('fs'), path = require('path');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } else console.log('✓ ' + k); };
const E = { T, today: '2026-12-23', ADJ: { isAdjusted: () => false } };
(async () => {
  for (const [kind, price, tot] of [['offi', 20000, 920], ['building', 300000, 13800], ['comm', 50000, 2300], ['land', 30000, 1380]]) {
    const r = await AT.run({ id: 'x', tool: 'acq_tax', args: { price, kind, houses: 1 } }, E), cv = r.value && r.value.calcView;
    const sum = cv ? cv.rows.filter(x => /^(취득세|지방교육세|농어촌특별세)/.test(x.label)).reduce((a, x) => a + parseInt(String(x.value).replace(/[^\d]/g, '')), 0) : 0;
    check(`① ${kind} ${price}만 원 취득세 계산표: 취득세+지방교육세+농특세 = 합계 ${tot}만 원(엔진 값)`, r.ok && cv && r.value.total === tot && sum === tot && cv.result.value === AT.won(tot), cv);
  }
  const T2 = RT.make({ G });
  for (const [q, base, gfa] of [['부산 해운대구 계획관리지역 땅 300평에 건물 얼마나 지을 수 있어?', '396.7㎡(120평)', '991.7㎡(300평)'], ['제주 계획관리지역 1000㎡ 땅에 몇 평까지 지을 수 있어?', null, null]]) {
    const r = await T2.run('info', q), cv = r && r.value && r.value.calcView;
    check(`② "${q.slice(0, 24)}…" → 최대 규모 계산표(바닥·연면적·층수 어림)`, cv && cv.rows.length === 3 && (!base || (cv.rows[0].value === base && cv.result.value === gfa)), cv);
  }
  const cg = await AT.run({ id: 'x', tool: 'transfer_tax', args: { acq: '2021-12-23', acqp: 50000, salep: 60000, hh: 1, kind: 'comm', sale_date: '2026-12-23' } }, Object.assign({}, E, { ADJ: { isAdjusted: () => false, info: () => null } }));
  check('④ 상가 양도세 계산표: 차익·장특공·과표·산출세액·지방세·합계(엔진 값 1,676만 원)', cg.ok && cg.value.total === 1676 && cg.value.calcView && ['양도차익', '장기보유특별공제', '과세표준', '산출세액', '지방소득세', '납부할 세금'].every(k => cg.value.calcView.rows.some(x => x.label.indexOf(k) === 0)) && cg.value.calcView.rows[cg.value.calcView.rows.length - 1].value === AT.won(1676) && cg.value.calcView.result.value === AT.won(1676), cg.value && cg.value.calcView);
  const RS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-rule-tools.js'), 'utf8');
  check('⑤ 계산기 도구 설명: 취득세·양도세·대출 한도 금액은 계산표 도구(acq_tax·transfer_tax·loan_limit)로', /취득세·양도세·대출 한도 금액은 계산표가 나오는 acq_tax·transfer_tax·loan_limit 로/.test(RS));
  const o2 = await AT.run({ id: 'x', tool: 'acq_tax', args: { price: 18000, kind: 'offi' } }, E), h2 = await AT.run({ id: 'x', tool: 'acq_tax', args: { price: 60000 } }, E);
  check('⑥ 주택 외 취득세는 집 수(houses) 없이도 계산표 · 주택은 집 수를 물음(지어내지 않음)', o2.ok && o2.value.total === 828 && o2.value.calcView && !h2.ok && h2.need[0] === 'houses');
  const HS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8');
  check('⑦ 취득세·양도세 질문엔 계산기 카드를 미리 붙이지 않음(AI 가 계산표 도구를 부르게)', /if \(!follow && !\/\(취득세\|양도세\|양도소득세\)\/\.test\(t\)\) qs\.splice\(1, 0, \['calc_card', t\]\)/.test(HS));
  check('⑧ 주택 외 kind 를 넣은 acq_tax 는 규칙 안내로 바꾸지 않음(계산표 유지) — 주택 세율로 부를 때만 바꿈', /nonRes\(t\) && !\(g\.args && \/\^\(offi\|comm\|building\|land\|farmland\)\$\/\.test/.test(HS));
  check('⑨ 주택 외 취득세는 집 수 근거가 없어도 되묻지 않음(houses 를 miss 에서 뺌)', /if \(name === 'acq_tax' && \/\^\(offi\|comm\|building\|land\|farmland\)\$\/\.test\(String\(\(args && args\.kind\) \|\| ''\)\)\) \{ g\.miss = \(g\.miss \|\| \[\]\)\.filter\(k => k !== 'houses'\)/.test(HS));
  /* ⑩ 운영 12/23 '마포 2017년 6억 → 12억, 1주택 계속 거주': AI 가 live acq 와 rs_months 0 을 같이 넣어 0개월 거주로 계산 → 조정지역을 되묻고 표 없음 */
  const EA = Object.assign({}, E, { ADJ: { isAdjusted: () => 'ask', info: () => null } });
  const m0 = await AT.run({ id: 'x', tool: 'transfer_tax', args: { acq: '2017', acqp: 60000, salep: 120000, hh: 1, rs_months: 0, live: 'acq', gu: '마포구', sale_date: '2026-12-23' } }, EA);
  const m1 = await AT.run({ id: 'x', tool: 'transfer_tax', args: { acq: '2017', acqp: 60000, salep: 120000, hh: 1, live: 'acq', gu: '마포구', sale_date: '2026-12-23' } }, EA);
  const m2 = await AT.run({ id: 'x', tool: 'transfer_tax', args: { acq: '2021-06', acqp: 60000, salep: 120000, hh: 1, rs_months: 6, gu: '마포구', sale_date: '2026-12-23' } }, EA);
  check('⑩ 쭉 거주(live acq)+rs_months 0 은 쭉 거주로 계산 — 되묻지 않고 계산표(rs_months 없을 때와 같은 값) · 실제 6개월 거주는 그대로 조정지역 질문', m0.ok && m1.ok && m0.value.total === m1.value.total && m0.value.residM > 24 && m0.value.calcView && !m2.ok && m2.need[0] === 'adj', [m0.value, m2.need]);
  const SC = require('../assets/answer-schema.js'), cvC = (await AT.run({ id: 'x', tool: 'acq_tax', args: { price: 120000, kind: 'comm' } }, E)).value.calcView;
  const kp = SC.build({ kind: 'ai', t: '결론\n\n본문', calcViews: [cvC], nums: [{ what: '취득세', value: '4,800만 원', basis: 'x' }, { what: '농어촌특별세', value: '240만 원', basis: 'x' }, { what: '대출 한도', value: '9억 원', basis: '' }] }).kpis;
  check('⑪ 핵심 수치 타일은 만들지 않음(계산표와 겹치는 숫자·나머지 모두 — 대표 12/23 22:46)', kp.length === 0, kp);
  check('⑫ 주택 외 취득세 \'이렇게 이해했어요\'는 \'집값\'·집 수 대신 \'상가 매매가\' 등', /nk \? nk \+ ' 매매가' : '집값'/.test(HS) && /a\.houses && !nk/.test(HS));
  const m9 = await AT.run({ id: 'x', tool: 'transfer_tax', args: { acq: '2017', acqp: 60000, salep: 120000, hh: 1, rs_months: 108, live: 'acq', gu: '마포구', sale_date: '2026-12-23' } }, EA);
  check('⑬ 실제로 산 기간은 가진 기간(2017-12-31~2026-12-23, 107개월)보다 길 수 없음', m9.ok && m9.value.residM === 107, m9.value && m9.value.residM);
  const HY = require('../assets/assistant-hybrid.js'), cvO = (await AT.run({ id: 'x', tool: 'acq_tax', args: { price: 30000, kind: 'offi' } }, E)).value.calcView;
  const tD = '결론 1,380만 원이에요.\n\n세금 구성\n| 항목 | 금액 |\n|---|---|\n| 취득세 | 1,200만 원 |\n| 지방교육세 | 120만 원 |\n| 합계 | 1,380만 원 |\n\n주의 문장이에요.', tK = '비교\n| 지역 | 금액 |\n|---|---|\n| 해운대 | 1,200만 원 |\n| 수영 | 3억 2,000만 원 |';
  check('⑭ 계산표와 같은 금액만 담은 AI 본문 표는 뺌(제목 줄 포함) · 계산표에 없는 금액이 있는 표는 그대로', HY.stripCalcDupMd(tD, [cvO]) === '결론 1,380만 원이에요.\n\n주의 문장이에요.' && HY.stripCalcDupMd(tK, [cvO]) === tK);
  /* 운영 12/23 20턴 대화 L2-14 '팔 때 양도세는? 5년 보유 후 6억에 판다면'(상가 5억 매수 대화): 판 값·보유 기간·집 수가 '근거 없음'으로 막혀 표 없는 답 */
  const L2 = ['그럼 상가 5억에 월세 250이면?', '세금까지 생각하면?', '팔 때 양도세는? 5년 보유 후 6억에 판다면'];
  const ga = HY.groundArgs('transfer_tax', { acq: '2021', acqp: 50000, salep: 60000, hh: 1, kind: 'comm', sale_date: '2026', assume: 'x' }, L2, [], { today: '2026-12-23' });
  const gb = HY.groundArgs('transfer_tax', { acq: '2019', acqp: 50000, salep: 60000, hh: 1, kind: 'comm', sale_date: '2026' }, L2, [], { today: '2026-12-23' });
  const gc = HY.groundArgs('transfer_tax', { acq: '2021', acqp: 50000, salep: 60000, hh: 2, sale_date: '2026' }, L2, [], { today: '2026-12-23' });
  check('⑮ \'5년 보유 후 6억에 판다면\': 판 값(판다면)·산 날/판 날(해 차이 5년)·상가 집 수 → 되묻지 않음 · 해 차이가 다르면(7년) 막음 · 주택 집 수는 그대로 물음', ga.miss.length === 0 && ga.args.salep === 60000 && ga.args.hold_months === 60 && ga.args.acq == null && gb.miss.length === 0 && gb.args.hold_months === 60 && gc.miss.join() === 'hh', [ga.miss, gb.miss, gc.miss]);   /* 12/25 점검 P0: 말한 보유 기간이 AI 산 날보다 우선(hold_months) — 다른 해(7년)를 넣어도 막지 않고 말한 5년으로 */
  const gd = HY.groundArgs('transfer_tax', { acq: '2021-12-31', acqp: 50000, salep: 60000, kind: 'comm', sale_date: '2026-01-01' }, L2, [], { today: '2026-12-23' });
  const ge = HY.groundArgs('transfer_tax', { acq: '2019-01-01', acqp: 50000, salep: 60000, kind: 'comm', sale_date: '2026-01-01' }, ['7년 보유가 아니라 5년 보유 후 6억에 판다면', '그럼 상가 5억에 월세 250이면?'], [], { today: '2026-12-23' });
  const gf = HY.groundArgs('transfer_tax', { acq: '2021-01-01', acqp: 50000, salep: 60000, kind: 'comm', sale_date: '2026-01-01' }, ['7년 보유가 아니라 5년 보유 후 6억에 판다면', '그럼 상가 5억에 월세 250이면?'], [], { today: '2026-12-23' });
  check('⑮-2 날짜까지 넣으면 실제 만 보유 기간으로(2021-12-31→2026-01-01 은 만 4년 → 막음) · 고쳐 말한 마지막 기간(7년 아니라 5년) 기준', gd.miss.length === 0 && gd.args.hold_months === 60 && ge.miss.length === 0 && ge.args.hold_months === 60 && gf.miss.length === 0 && gf.args.hold_months === 60, [gd.miss, ge.miss, gf.miss]);   /* 12/25: 날짜 대신 말한 보유 기간(마지막 말 5년) 그대로 */
  const DS = require('../assets/asst-deal-scope.js');
  check('⑯ \'6억에 판다면\'의 금액은 매매가(산 값)가 아님 — \'고친 금액: 매매가 5억 → 6억\' 안 생김 · \'5억에 사면\'은 매매가', DS.amountsOf('팔 때 양도세는? 5년 보유 후 6억에 판다면', G)[0].role === '' && DS.amountsOf('5억에 사면 취득세?', G)[0].role === 'price');
  const sdY = await AT.run({ id: 'x', tool: 'transfer_tax', args: { acq: '2017', acqp: 60000, salep: 120000, hh: 1, live: 'acq', gu: '마포구', sale_date: '2026' } }, EA);
  const sdN = await AT.run({ id: 'x', tool: 'transfer_tax', args: { acq: '2017', acqp: 60000, salep: 120000, hh: 1, live: 'acq', gu: '마포구', sale_date: '2027' } }, EA);
  check('⑰ 판 날을 올해(\'2026\')만 말하면 오늘(2026-12-23)로 — 12월 31일로 잡지 않음 · 다른 해는 그해 12월 31일', sdY.ok && sdY.value.saleDate === '2026-12-23' && sdN.ok && sdN.value.saleDate === '2027-12-31', [sdY.value && sdY.value.saleDate, sdN.value && sdN.value.saleDate]);
  const AS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-tools.js'), 'utf8');
  check('③ area_trades: 동 거래가 없으면 시·군·구 전체로 + "최근 신고된 거래가 없어" 밝힘', /if \(\(!G0 \|\| !G0\.length\) && a\.dong\)/.test(AS) && /최근 신고된 거래가 없어/.test(AS));
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
