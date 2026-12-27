/* 2026 세제개편(엔진 #166) 양도일 기준 규칙표 시험 — node tools/tax-reform-test.js
   ① 정부 시뮬레이션(언론 보도: 25억 취득·75억 양도·10년 실거주 1주택 — 2027 약 3.2억, 2028 약 9.2억, 2029 이후 약 13.7억)
      보도 숫자는 양도소득세(지방소득세 빼고)를 억 원 소수 첫째 자리로 반올림한 값이라 허용 범위 ±0.05억 원(500만 원)
   ② 법무법인 표(2027 현행 · 2028 보유 2%+거주 6%·한도 20억 · 2029 거주 8%·한도 10억, 다주택 비조정 보유 1%/거주 2%)
   ③ 은마 사례(2017-06 20억 취득 · 40억 양도 · 1주택 · 실거주/안 살았음) 연도별 회귀
   ④ '늦게 팔면 세금이 준다' 안내가 개편 때문에 틀리지 않는지(길잡이·내 비서·[챙겨 줘]) */
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
const T = require(path.join(ROOT, 'tax/tax-engine.js'));
let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) pass++; else { fail++; console.log('FAIL ' + name + (info !== undefined ? ' — ' + JSON.stringify(info) : '')); } };
const EOK = 1e8, MAN = 1e4;
const cg = p => T.calcCGT(Object.assign({ expenses: 0, residMonths: 0, houses: 1, acqAdj: false, saleAdj: false }, p));

/* ---------- 규칙표 형식 ---------- */
check('규칙표: 규칙마다 시작일·내용·상태·근거', T.CGT_RULES.every(r => /^\d{4}-\d{2}-\d{2}$/.test(r.from) && r.what && T.RULE_STATUS[r.status] && r.src), T.CGT_RULES.map(r => r.id));
check('규칙표: 상태 이름 3가지', Object.values(T.RULE_STATUS).join('|') === '시행 중|정부안·국회 처리 확인 필요|국회 통과·공포');   // 2026-12-22 공포(소득세법 법률 제22151호·종합부동산세법 법률 제22153호 — 국가법령정보센터 연혁, 2026-12-26 확인)
check('세법 개편 안내 한 줄(reformLine): 한 가지 상태·확인한 날 · 심의 중 말 없음', /국회를 통과하고 2026년 12월 22일 공포된 2026년 세제개편/.test(T.reformLine()) && /2026년 12월 2[67]일 확인/.test(T.reformLine()) && !/심의 중|확정/.test(T.reformLine()), T.reformLine());
check('규칙표: 국회 처리 상태 = 2026-12-02 본회의 통과 · 2026-12-22 공포', T.REFORM.status === 'passed' && T.REFORM.passedOn === '2026-12-02' && T.REFORM.promulgated === true && T.REFORM.promulgatedOn === '2026-12-22');
check('규칙표: 양도일로 고름 — 2027-12-31 은 현행 공제, 2028-01-01 부터 ltd28, 2029-01-01 부터 ltd29',
  T.rulesAt('2027-12-31').map(r => r.id).join() === 'now,heavy27,basic27' && T.rulesAt('2028-01-01').map(r => r.id).join() === 'now,heavy28,ltd28,basic27' && T.rulesAt('2029-01-01').map(r => r.id).join() === 'now,ltd29,basic27' && T.rulesAt('2026-12-26').map(r => r.id).join() === 'now' && T.rulesAt('2026-10-31').map(r => r.id).join() === 'now');   // 부칙 제14조②는 신고 시점 기준이라 규칙표가 아니라 fileAfter2027 입력(#742 C·D)
check('규칙표: law=current 면 개편 규칙을 하나도 안 씀', T.rulesAt('2030-01-01', 'current').map(r => r.id).join() === 'now');

/* ---------- ① 정부 시뮬레이션 대조 ---------- */
const GOV = { acqDate: '2016-01-01', acqPrice: 25 * EOK, salePrice: 75 * EOK };
const gov = (d, rm) => cg(Object.assign({}, GOV, { saleDate: d, residMonths: rm }));
const near = (v, eok) => Math.abs(v - eok * EOK) <= 0.05 * EOK;
const g27 = gov('2027-06-01', 136), g28 = gov('2028-06-01', 148), g29 = gov('2029-06-01', 160), g31 = gov('2031-06-01', 184);
check('정부 시뮬레이션 2027년 양도 약 3.2억(±500만)', near(g27.tax, 3.2) && g27.ltdRate === 0.8 && !g27.ltdCapped, g27.tax);
check('정부 시뮬레이션 2028년 양도 약 9.2억(±500만) — 공제 한도 20억', near(g28.tax, 9.2) && g28.ltdCapped && g28.ltd === 20 * EOK, g28.tax);
check('정부 시뮬레이션 2029년 이후 약 13.7억(±500만) — 공제 한도 10억', near(g29.tax, 13.7) && g29.ltdCapped && g29.ltd === 10 * EOK && near(g31.tax, 13.7), [g29.tax, g31.tax]);
check('언론 수치(YTN): 2027 공제액 33억 원 넘음', g27.ltd > 33 * EOK, g27.ltd);
check('양도가 30억 넘으면 10년 거주해도 기본공제 250만', g28.basicDed === 2500000 && g29.basicDed === 2500000);

/* ---------- ② 법무법인 표 공제율 ---------- */
const one = (d, hy, ry) => cg({ acqDate: T.addYears(d, -hy), acqPrice: 10 * EOK, saleDate: d, salePrice: 20 * EOK, residMonths: ry * 12 });
check('표: 2027년 1주택 보유 10년·거주 10년 80%(보유 40 + 거주 40, 한도 없음)', (r => r.ltdRate === 0.8 && r.ltdHold === 0.4 && !r.ltdCap)(one('2027-12-31', 10, 10)));
check('표: 2028년 1주택 보유 10·거주 10 = 보유 20% + 거주 60% = 80%', (r => r.ltdRate === 0.8 && r.ltdHold === 0.2 && r.ltdResid === 0.6 && r.ltdCap === 20 * EOK)(one('2028-03-02', 10, 10)));
check('표: 2028년 1주택 보유 10·거주 2 = 20% + 12% = 32%', one('2028-03-02', 10, 2).ltdRate === 0.32);
check('표: 2029년 1주택 보유 10·거주 2 = 거주만 16%', (r => r.ltdRate === 0.16 && r.ltdHold === 0)(one('2029-03-02', 10, 2)));
check('표: 2029년 1주택 거주 10년 80%', one('2029-03-02', 12, 10).ltdRate === 0.8);
const multi = (d, hy, ry) => cg({ acqDate: T.addYears(d, -hy), acqPrice: 5 * EOK, saleDate: d, salePrice: 8 * EOK, residMonths: ry * 12, houses: 2, saleAdj: false });
check('표: 다주택(비조정) 2027 보유 15년 30%', multi('2027-06-01', 15, 0).ltdRate === 0.3);
check('표: 다주택(비조정) 2028 보유 15년·안 살았음 15% / 거주 15년 30%', multi('2028-06-01', 15, 0).ltdRate === 0.15 && multi('2028-06-01', 15, 15).ltdRate === 0.3);
check('표: 다주택(비조정) 2029 안 살았으면 0% · 거주 15년 30%', multi('2029-06-01', 15, 0).ltdRate === 0 && multi('2029-06-01', 15, 15).ltdRate === 0.3);
check('기본공제 2,500만: 10년 거주·양도가 30억 이하 1주택(2027년 양도분부터 — 부칙 제13조 "이 법 시행 이후 양도")', one('2028-03-02', 10, 10).basicDed === 25000000 && one('2027-01-01', 10, 10).basicDed === 25000000 && one('2026-12-31', 10, 10).basicDed === 2500000 && one('2028-03-02', 10, 9).basicDed === 2500000);
const hv = (d, hs, hy) => cg({ acqDate: T.addYears(d, -hy), acqPrice: 5 * EOK, saleDate: d, salePrice: 8 * EOK, houses: hs, saleAdj: true });
check('다주택 중과 한시 완화: 2027 +5·10%p, 2028 +10·15%p, 2029 +20·30%p, 보유 2년 미만은 완화 없음',
  [hv('2027-06-01', 2, 3).heavy, hv('2027-06-01', 3, 3).heavy, hv('2028-06-01', 2, 3).heavy, hv('2028-06-01', 3, 3).heavy, hv('2029-06-01', 2, 3).heavy, hv('2029-06-01', 3, 3).heavy, hv('2027-06-01', 2, 1).heavy].join() === '0.05,0.1,0.1,0.15,0.2,0.3,0.2');
check('law=current 는 2029년에도 현행 표 그대로(비교용)', cg(Object.assign({}, GOV, { saleDate: '2029-06-01', residMonths: 160, law: 'current' })).ltd === g27.ltd);
/* 인별 연간 한도: 같은 해 두 채 */
{
  const a = cg({ acqDate: '2015-01-01', acqPrice: 10 * EOK, saleDate: '2029-03-02', salePrice: 50 * EOK, residMonths: 170 });
  const b = cg({ acqDate: '2015-01-01', acqPrice: 10 * EOK, saleDate: '2029-09-02', salePrice: 50 * EOK, residMonths: 170 });
  const its = [{ r: a }, { r: b }], y = T.combineYear(its);
  check('공제 한도는 인별 연간도 — 같은 해 두 채 공제 합계를 10억으로 묶음', a.ltd === 10 * EOK && b.ltd === 10 * EOK && its[1].r.ltd === 0 && its[1].r.ltdYearCapped && y.tax > a.tax + b.tax, [its[1].r.ltd, y.tax, a.tax + b.tax]);
}

/* ---------- ③ 은마 회귀(2017-06-04 20억 → 40억, 1주택, 조정대상지역) ---------- */
const EM = { acqDate: '2017-06-04', acqPrice: 20 * EOK, salePrice: 40 * EOK, acqAdj: true, saleAdj: true };
const em = (d, lived, law) => cg(Object.assign({}, EM, { saleDate: d, law, residMonths: lived ? T.fullMonths('2017-06-04', d) : 0 }));
const EXP = { // [날짜, 실거주 여부, 지금 법 그대로(만 원), 바뀐 세법(만 원)] — 2026-12-04 계산 고정값
  rows: [['2026-12-04', 1, 14284.6, 14284.6], ['2027-12-31', 1, 9406.1, 9406.1], ['2028-06-04', 1, 9406.1, 9406.1], ['2029-06-04', 1, 9406.1, 14636.6],
    ['2026-12-04', 0, 49448.85, 49448.85], ['2027-12-31', 0, 48062.85, 48062.85], ['2028-06-04', 0, 46676.85, 54299.85], ['2029-06-04', 0, 45290.85, 61922.85], ['2031-06-04', 0, 42518.85, 61922.85]] };
EXP.rows.forEach(([d, lv, c, n]) => {
  const a = em(d, lv, 'current').total / MAN, b = em(d, lv, 'auto').total / MAN;
  check(`은마 ${d} ${lv ? '실거주' : '안 살았음'}: 지금 법 ${c}만 · 바뀐 세법 ${n}만`, Math.abs(a - c) < 0.01 && Math.abs(b - n) < 0.01, [a, b]);
});

/* ---------- ④ 안내 문장 ---------- */
const H = (lived) => ({ acqDate: '2017-06-04', acqPrice: 20 * EOK, price: 40 * EOK, expenses: 0, residMonths: lived ? 113 : 0, living: !!lived, houses: 1, acqAdj: true, adjAt: () => true });
const LA0 = T.lawAdvice(H(false), { today: '2026-12-04', months: 60 });
check('안 살았음: 예전 법이면 2031-06-04 에 6,930만 원 준다던 날 → 바뀐 세법으로 오히려 늘어난다고 먼저 말함',
  LA0.cur.best.date === '2031-06-04' && LA0.cur.now.total - LA0.cur.best.total === 69300000 && /^바뀐 세법으로 2028년부터 공제가 줄어 2031년 6월 4일에 팔 때 오늘보다 오히려 세금이 1억 2,474만 원 늘어요\(예전 법이면 6,930만 원 줄어드는 날이었어요\) — 2026년 12월 2일 국회를 통과했고 2026년 12월 22일 공포됐어요$/.test(LA0.lead), LA0.lead);
check('안 살았음: 바뀐 세법 기준 가장 적은 날은 2027-06-04(오늘보다 1,386만 원) · 2028-01-01 부터 늘어난다는 줄', LA0.main.best.date === '2027-06-04' && /2028년 1월 1일부터는 바뀐 세법으로 세금이 6,930만 원 늘어요/.test(LA0.upLine), [LA0.main.best.date, LA0.upLine]);
check('안 살았음: 나란히 계산한 표에 2028-01-01·2029-01-01 두 결과', LA0.rows.some(r => r[0] === '2029-01-01' && r[1] < r[2]) && LA0.rows.some(r => r[0] === '2028-01-01'));
const LA1 = T.lawAdvice(H(true), { today: '2026-12-04', months: 60 });
check('실거주: 줄어드는 날은 그대로(2027-07-04, 4,879만 원) + 2029-01-01 부터 5,231만 원 늘어난다는 줄 · 먼저 말할 반대 문장은 없음',
  !LA1.lead && LA1.main.best.date === '2027-07-04' && /4,879만 원 줄어요/.test(LA1.head) && /2029년 1월 1일부터는 바뀐 세법으로 세금이 5,231만 원 늘어요/.test(LA1.upLine), [LA1.head, LA1.upLine]);
check('[챙겨 줘] 주의 문구: 개편 영향 있으면 세무 전문가 확인', /세무 전문가/.test(LA1.dueWarn) && /공포된 세법 개편/.test(LA1.dueWarn));
/* 확정 전(정부안 단계)으로 바꿔 두 결과·주의 문장 확인 */
{
  const keep = T.REFORM.status; T.REFORM.status = 'bill'; T.CGT_RULES.forEach(r => { if (r.id !== 'now') r.status = 'bill'; });
  const P = T.lawAdvice(H(false), { today: '2026-12-04', months: 60 });
  check('정부안 단계: 기본 계산은 지금 법(auto=current) · 개편안은 나란히', P.pending && P.main.best.date === '2031-06-04' && P.rows.some(r => r[0] === '2031-06-04' && r[2] > r[1]));
  check('정부안 단계: \'정부 개편안대로 2028년부터 공제가 바뀌면 … 늘 수 있어요 — 국회 처리 결과를 확인 중이에요\'를 먼저', /^정부 개편안대로 2028년부터 공제가 바뀌면 2031년 6월 4일에 팔 때 오늘보다 오히려 세금이 1억 2,474만 원 늘 수 있어요\(현행 법이 그대로면 6,930만 원 줄어요\) — 국회 처리 결과를 확인 중이에요$/.test(P.lead), P.lead);
  check('정부안 단계: [챙겨 줘] 주의 = 국회 처리 확인 중', /국회 처리 확인 중/.test(P.dueWarn));
  T.REFORM.status = keep; T.CGT_RULES.forEach(r => { if (r.id !== 'now') r.status = keep; });
}
/* 길잡이 카드 · 내 비서 [챙겨 줘] */
{
  const GC = require(path.join(ROOT, 'assets/guide-core.js')), A = require(path.join(ROOT, 'assets/assistant-core.js')), ADJ = require(path.join(ROOT, 'tax/adjusted-areas.js'));
  const SCJ = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/guide/scenarios.json'), 'utf8')), LEX = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/guide/lexicon.json'), 'utf8'));
  const D = { sc: SCJ.sc, lex: LEX, q: SCJ.q, narrow: SCJ.narrow };
  const CTX = { today: '2026-12-04', sgg: [{ code: '11680', name: '강남구', sido: '서울특별시', short: '서울' }] };
  const E = { T, ADJ, today: '2026-12-04' };
  const run = (first, answers) => {
    let st = GC.chatStart(first, D, CTX, { m: {}, from: {} }); const shown = [];
    const step = () => { const sc = D.sc.find(x => x.id === st.id), a = Object.assign({}, st.a); if (a.adj === '?') a.adj = null; const Q = GC.quick(sc, a, E), nx = GC.chatNext(st, D, Q); if (Q && Q.card && !(nx && nx.must)) shown.push(Q.card); st.asked = nx ? { key: nx.key } : null; return nx; };
    step(); for (const v of answers) { GC.chatAnswer(st, Array.isArray(v) ? '' : v, D, CTX, Array.isArray(v) ? v[0] : undefined); step(); }
    return shown[shown.length - 1];
  };
  const c0 = run('은마 20억에 2017년 6월에 샀는데 40억 되면 언제 팔까 강남구 집은 이거 하나고 안 살았어요', []);
  check('길잡이(안 살았음): 머리글이 \'오히려 늘어요\'부터 · \'줄어요\' 단정 머리글 아님', c0 && /^바뀐 세법으로 2028년부터 공제가 줄어 .*오히려 세금이 .*늘어요/.test(c0.head) && !/^20\d\d년 \d+월 \d+일부터 팔면 오늘보다 세금이 .* 줄어요$/.test(c0.head), c0 && c0.head);
  check('길잡이(안 살았음): 바뀐 세법·예전 법 두 숫자를 나란히 · 세무 전문가 확인 안내', c0 && c0.nums.some(n => /바뀐 세법/.test(n.k) && /예전 법/.test(n.s)) && c0.warn.some(w => /세무 전문가/.test(w)), c0 && c0.nums);
  const due0 = A.dueFrom(c0, '2026-12-04');
  check('[챙겨 줘](안 살았음): 늘어나는 날(2031-06-04)은 제안하지 않고, 제안 날에는 세법 개편 주의', due0.every(d => d.d !== '2031-06-04') && due0.filter(d => d.k === 'tax').every(d => /세무 전문가/.test(d.w || '')), due0);
  const c1 = run('은마 20억에 2017년 6월에 샀는데 40억 되면 언제 팔까 강남구', [['1'], ['acq']]);
  check('길잡이(실거주): 줄어드는 날 + 2029년부터 늘어난다는 경고가 맨 앞 주의', c1 && /줄어요/.test(c1.head) && /2029년 1월 1일부터는 바뀐 세법으로 세금이 .* 늘어요/.test(c1.warn[0]), c1 && [c1.head, c1.warn[0]]);
  const due1 = A.dueFrom(c1, '2026-12-04');
  check('[챙겨 줘](실거주): 세금이 줄어드는 날에 주의(w) 붙음', due1.length >= 1 && due1[0].k === 'tax' && /국회를 통과(한(\(공포 전\))?|하고 2026년 12월 22일 공포된) 세법 개편/.test(due1[0].w || ''), due1);
  check('[챙겨 줘] 머리글만 있고 \'늘어요\' 문장이면 날짜로 제안 안 함', A.dueFrom({ head: '바뀐 세법으로 2028년부터 공제가 줄어 2031년 6월 4일에 팔 때 오늘보다 오히려 세금이 1억 원 늘어요' }, '2026-12-04').length === 0);
  const page = fs.readFileSync(path.join(ROOT, 'assistant/index.html'), 'utf8');
  check('내 비서 화면: 챙길 날 카드에 주의(cc.w) 표시', /cc\.w \? '<p class="bd" style="color:#9A3412">주의: ' \+ esc\(cc\.w\)/.test(page));
  const ui = fs.readFileSync(path.join(ROOT, 'tax/tax-ui.js'), 'utf8');
  check('세금 화면: 매도 타이밍이 lawAdvice 두 결과(예전 법·바뀐 세법)를 함께', /T\.lawAdvice\(/.test(ui) && /예전 법 ' \+ krw\(x\[1\]\) \+ ' · 바뀐 세법 ' \+ krw\(x\[2\]\)/.test(ui));
  check('화면 문구에 투자 권유·단정 표현 없음', ![c0, c1].some(c => /(사세요|파세요|무조건|반드시 오릅|확실히)/.test(JSON.stringify(c))));
}

/* ---------- ⑤ 종부세 과세 연도 규칙표(engine #167, 2026.12.2 국회 통과·공포 전) ---------- */
{
  const ct = (pr, o) => T.compTax(Object.assign({ prices: pr.map(x => x * EOK) }, o || {}));
  check('종부세: year 없으면 2026년분 지금 법 그대로(1주택 15억 60세·8년 414,720)', ct([15], { one: true, age: 60, years: 8 }).total === 414720 && ct([15], { one: true, age: 60, years: 8 }).rule === 'cpt-now');
  check('종부세 2027: 실거주 1주택 공시 14억 → 종부세 없음(공제 14억)', ct([14], { one: true, year: 2027, resident: true }).total === 0 && ct([14], { one: true, year: 2027, resident: true }).ded === 14 * EOK);
  check('종부세 2027: 안 사는 1주택도 공시 14억 이하면 0원(제7조 납세의무자 14억 초과) — 13억·14억 0원, 14억 1만 원부터 12억 공제로 과세', ct([14], { one: true, year: 2027, resident: false }).total === 0 && ct([13], { one: true, year: 2027, resident: false }).total === 0 && ct([14.0001], { one: true, year: 2027, resident: false }).ded === 12 * EOK && ct([14.0001], { one: true, year: 2027, resident: false }).total > 0);
  check('종부세 2027: 실거주 모르면 12억으로 계산 + 되묻는 주석', ct([15], { one: true, year: 2027 }).ded === 12 * EOK && /사는지 몰라/.test(ct([15], { one: true, year: 2027 }).notes.join(' ')));
  const r15 = ct([15], { one: true, year: 2027, resident: true }), n15 = ct([15], { one: true, year: 2027, resident: false });
  check('종부세 2027: 보도 사례 공시 15억 → 공제 뒤 실거주 1억·비거주 3억', r15.sum - r15.ded === 1 * EOK && n15.sum - n15.ded === 3 * EOK, [r15.ded, n15.ded]);
  check('종부세 2027: 공정시장가액비율 70%(법정 하한) → 실거주 15억 과세표준 7천만', r15.base === 0.7 * EOK && r15.fmr === 0.7, r15.base);
  check('종부세 2027: 6억~12억 구간 1.3%(과세표준 10억 → 880만 = 3억×0.5%+3억×0.7%+4억×1.3%, 지금 법이면 640만) — 다주택 사는 집 없음(공제 4억)', Math.abs(ct([4 + 10 / 0.7], { year: 2027 }).calc - 880e4) <= 1, ct([4 + 10 / 0.7], { year: 2027 }).calc);
  check('종부세 2027·2028: 과세되면 하한(lowerBound) 표시·주석, 비과세면 아님', r15.lowerBound === true && /최저 70%/.test(r15.notes.join(' ')) && ct([14], { one: true, year: 2027, resident: true }).lowerBound === false);
  const big = ct([60], { one: true, year: 2027, resident: true, age: 72, years: 16 }), big8 = ct([60], { one: true, year: 2028, resident: true, age: 72, years: 16 });
  check('종부세 세액공제 한도: 2027 800만·2028 600만', big.credit === 800e4 && big8.credit === 600e4, [big.credit, big8.credit]);
  check('종부세: 같은 조건이면 2027년분 ≥ 2026년분(안 사는 1주택·다주택)', ct([20], { one: true, year: 2027, resident: false }).total >= ct([20], { one: true }).total && ct([10, 15], { year: 2027 }).total >= ct([10, 15]).total);
  check('종부세 규칙표: 연도별 3개·상태 law/passed', T.CPT_RULES.map(r => r.id + ':' + r.status).join(',') === 'cpt-now:law,cpt-2027:passed,cpt-2028:passed');
  const ui = fs.readFileSync(path.join(ROOT, 'tax/tax-ui.js'), 'utf8');
  check('세금 화면: 종부세 결과에 2027년분(실거주 14억·안 살면 12억) 나란히 + 공포 전·하한 안내', /\['실제로 살면 \(공제 14억\)', \{ resident: true/.test(ui) && /\{ resident: false/.test(ui) && /calcY\(2027\)/.test(ui) && /calcY\(2028\)/.test(ui) && /REFORM\.note/.test(ui) && /적어도/.test(ui));
  const cd = require(path.join(ROOT, 'tax/changes-data.js'));
  check('세법 바뀌는 날: 종부세 2027 항목(국회 통과·2026.12.22 공포) — 예전 입법예고 항목은 없앰', cd.LIST.some(x => x.id === 'cpt-2027' && /14억/.test(x.what)) && !cd.LIST.some(x => x.id === 'cpt-bill'));
}

console.log(`tax-reform-test: ${pass} 통과, ${fail} 실패`);
if (fail) process.exit(1);
