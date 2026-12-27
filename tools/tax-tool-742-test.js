/* #742 ChatGPT HOLD 반례 A~F — AI 도구(checkCall → run)가 엔진과 같은 입력·같은 숫자를 내는지(입력값 유실 금지) */
'use strict';
const path = require('path'), T = require(path.join(__dirname, '../tax/tax-engine.js')), AT = require(path.join(__dirname, '../assets/assistant-tools.js'));
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('FAIL', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const E = { T, today: '2026-12-26', ADJ: { isAdjusted: () => true, info: () => ({}) } };
const run = async (tool, args) => { const c = { id: 'x', tool, args }, ck = AT.checkCall(c); if (!ck.ok) return Object.assign({ ok: false }, ck); return AT.run(c, E); };
(async () => {
  let r = await run('comp_tax', { prices: '50000,50000', year: 2027, resid_idx: 1 });
  check('A: 2주택 5억·5억 한 집 거주 → 공제 6.5억·합계 1,015,546원(엔진 명시 입력과 같음)', r.ok && r.value.ded === 65000 && r.value.total_won === T.compTax({ prices: [5e8, 5e8], year: 2027, residPrice: 5e8 }).total && r.value.total_won === 1015546, r.value);
  r = await run('comp_tax', { prices: '50000,50000', year: 2027 });
  check('A: 사는 집을 모르면 짐작하지 않고 되물음(두 금액을 이유로)', !r.ok && r.why === 'need' && r.need.indexOf('resid_idx') >= 0 && /사는 집이 없을 때/.test(r.ask.why), r);
  r = await run('comp_tax', { prices: '50000,50000', year: 2027, resid_idx: 0 });
  check('A: 사는 집 없음(0) → 공제 4억', r.ok && r.value.ded === 40000);
  r = await run('comp_tax', { price: 400000, year: 2028, resident: 'y', age: 50, years: 15, resid_years: 1 });
  check('B: 거주 1년 명시 → 24,628,800원(유실 없음)', r.ok && r.value.total_won === 24628800, r.value && r.value.total_won);
  r = await run('comp_tax', { price: 400000, year: 2028, resident: 'y', age: 50, years: 15 });
  check('B: 거주 기간 모르면 보유=거주로 짐작 안 함 → 24,628,800원 + 쭉 살았으면 17,428,800원(alt)', r.ok && r.value.total_won === 24628800 && r.value.alt && r.value.alt.total === 17428800);
  for (const [fa, tot] of [['y', 118783500], ['n', 167871000]]) {
    r = await run('transfer_tax', { acq: '2020-01-01', acqp: 50000, salep: 80000, hh: 2, rs_months: 0, code: '11680', gu: '강남구', sale_date: '2026-10-15', exp: 0, file_after: fa });
    check('C·D: 2026-10-15 양도, 2027년 이후 신고 ' + fa + ' → ' + tot, r.ok && r.value.total_won === tot, r.value && r.value.total_won);
  }
  r = await run('transfer_tax', { acq: '2020-01-01', acqp: 50000, salep: 80000, hh: 2, rs_months: 0, code: '11680', gu: '강남구', sale_date: '2026-11-15', exp: 0 });
  check('C·D: 신고 시점 모르면 두 금액(계산표 결과 메모에 2027년 신고 금액)', r.ok && r.value.total_won === 167871000 && r.value.alt && r.value.alt.total === 118783500 && /2027년 1월 1일 이후/.test(r.value.calcView.result.note));
  r = await run('transfer_tax', { acq: '2015-01-01', acqp: 100000, salep: 200000, hh: 1, rs_months: 130, code: '11680', sale_date: '2027-06-01', exp: 0, related: 'y' });
  const r2 = await run('transfer_tax', { acq: '2015-01-01', acqp: 100000, salep: 200000, hh: 1, rs_months: 130, code: '11680', sale_date: '2027-06-01', exp: 0, related: 'n' });
  check('E: 특수관계인 양도 → 기본공제 250만 / 아니면 2,500만', r.ok && r2.ok && r.value.calcView.rows.find(x => x.label === '기본공제').value === '−250만 원' && r2.value.calcView.rows.find(x => x.label === '기본공제').value === '−2,500만 원');
  for (const [res, per] of [['y', 218400], ['n', 873600]]) {
    r = await run('comp_tax', { price: 200000, year: 2027, joint: 'y', resident: res });
    check('F: 공동명의 20억 ' + (res === 'y' ? '실거주 각 9억' : '비거주 각 6억') + ' → 한 사람 ' + per + '원', r.ok && r.value.joint.per_won === per && r.value.joint.ded === (res === 'y' ? 90000 : 60000), r.value && r.value.joint);
  }
  r = await run('comp_tax', { price: 200000, joint: 'y' });
  check('F: 2026년분 공동명의는 지금 법대로 각 9억', r.ok && r.value.joint.ded === 90000);
  /* 재검증(#742 12:03Z) G·I·J */
  r = await run('comp_tax', { prices: '50000,100000', year: 2027, resid_idx: 2 });
  check('G: 5억·10억 2주택, 10억 집 거주 → 2,570,254원(엔진 명시 입력과 같음)', r.ok && r.value.total_won === 2570254 && r.value.total_won === T.compTax({ prices: [5e8, 10e8], year: 2027, residPrice: 10e8 }).total, r.value && r.value.total_won);
  r = await run('comp_tax', { prices: '50000,100000', year: 2027, resid_idx: 3 });
  check('I: 없는 집 번호(3) → 사는 집 없음으로 바꾸지 않고 다시 물음', !r.ok && r.why === 'need' && /2채인데 3번째/.test(r.ask.t), r);
  for (const [res, ded] of [['y', '14억'], ['n', '12억']]) {
    r = await run('comp_tax', { price: 200000, year: 2027, joint: 'y', resident: res });
    check('J: 2027 공동명의 근거 문구가 조건에 맞게(' + ded + ' 공제·각자 ' + (res === 'y' ? '9억' : '6억') + ')', r.ok && r.basis.some(b => b.indexOf('1세대 1주택 특례(공동명의 신청 시, ' + ded + ' 원 공제') >= 0) && !r.basis.some(b => /각자 9억 공제가/.test(b) && res === 'n'), r.basis);
  }
  r = await run('comp_tax', { price: 400000, year: 2028, resident: 'y', age: 50, years: 15, resid_years: 1 });
  check('J: 계산표에 나이·보유 기간·실제로 산 기간이 보임', r.value.calcView.inputs.some(x => x.label === '실제로 산 기간' && x.value === '1년') && r.value.calcView.inputs.some(x => x.label === '나이 · 보유 기간'));
  r = await run('transfer_tax', { acq: '2020-01-01', acqp: 50000, salep: 80000, hh: 2, rs_months: 0, code: '11680', gu: '강남구', sale_date: '2026-10-15', exp: 0, file_after: 'y', related: 'n', share: 50 });
  check('J: 양도세 계산표에 신고 시점·특수관계인·지분이 보임', ['신고 시점', '가족 등 특수관계인에게 양도', '내 지분'].every(k => r.value.calcView.inputs.some(x => x.label === k)), r.value.calcView.inputs);
  /* 재검증(#742 8104572585) M: 주택 수·번호 검증을 공통 진입부에서 */
  r = await run('comp_tax', { prices: '50000', year: 2027, resid_idx: 3 });
  check('M: 1채인데 3번 집 → 0원으로 넘어가지 않고 다시 물음', !r.ok && r.why === 'need' && /1채인데 3번째/.test(r.ask.t), r);
  r = await run('comp_tax', { price: 150000, year: 2027, resid_idx: 2 });
  check('M: price 한 채 + 2번 집 → 다시 물음', !r.ok && r.why === 'need', r);
  r = await run('comp_tax', { prices: '50000,,100000', year: 2027, resid_idx: 2 });
  check('M: 빈 값이 있는 목록 → 빼고 계산하지 않고 다시 물음', !r.ok && r.why === 'need' && r.need[0] === 'prices', r);
  r = await run('comp_tax', { prices: ',50000,100000', year: 2027, resid_idx: 2 });
  check('K(AI): 맨 앞 빈 값 → 번호가 밀리지 않게 다시 물음', !r.ok && r.need[0] === 'prices', r);
  r = await run('comp_tax', { prices: '50000,abc', year: 2027 });
  check('M: 숫자가 아닌 값 → 다시 물음', !r.ok && r.need[0] === 'prices', r);
  r = await run('comp_tax', { prices: '50000 100000', year: 2027, resid_idx: 2 });
  check('M: 띄어쓰기로 나눈 목록도 2채로(예전처럼) → G 2,570,254원', r.ok && r.value.total_won === 2570254, r.value);
  r = await run('comp_tax', { prices: '50000, 100000,', year: 2027, resid_idx: 2 });
  check('M: 끝 쉼표는 무시 → G 2,570,254원', r.ok && r.value.total_won === 2570254, r.value);
  r = await run('comp_tax', { prices: Array(11).fill('50000').join(','), year: 2027, resid_idx: 1 });
  check('M: 11채는 임의로 빼지 않고 다시 물음', !r.ok && r.need[0] === 'prices', r);
  r = await run('comp_tax', { prices: '50000,100000', year: 2027, resid_idx: 0 });
  check('M: 다주택 0 = 사는 집 없음 → 5,224,800원', r.ok && r.value.total_won === 5224800, r.value && r.value.total_won);
  r = await run('comp_tax', { prices: '150000', year: 2027, resid_idx: 1 });
  check('M: 1채 + 1번 집에 산다 → 실거주(공제 14억)', r.ok && r.value.ded === 140000, r.value && r.value.ded);
  r = await run('comp_tax', { prices: '50000,100000', year: 2027, resid_idx: 2 });
  check('G 회귀: 2,570,254원', r.ok && r.value.total_won === 2570254);
  check('세법 기준 표시: 12/22 공포 법률 번호·확인일(\'세법 기준일\' 표지 유지)', /2026년 12월 22일 공포/.test(r.asOf) && /제22153호/.test(r.asOf) && /^세법 기준일 2026년 11월 21일/.test(r.asOf) && !/2027/.test(r.asOf) && /2026년 12월 27일 확인/.test(r.asOf), r.asOf);
  console.log(`tax-tool-742-test: ${pass} 통과, ${fail} 실패`); process.exitCode = fail ? 1 : 0;
})();
