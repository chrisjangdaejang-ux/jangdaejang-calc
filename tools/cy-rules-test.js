/* 청약 법규·자격 도구(cy_rules) 시험 — 대표 12/24 07:04 "청약 관련 특별공급 등 법 규정 내용 모두 있어? 그런 질문을 해도 답변이 나와야 돼"
   집예보 청약 엔진(chungyak/cy-engine.js, 규칙 제1635호 2026. 11. 24. 시행) 문장·조문 그대로인지, 엔진에 없는 규정은 '자료 없음'인지, 질문 → 후보 연결(cyRulesPre)
   실행: node tools/cy-rules-test.js */
'use strict';
const R = require('../assets/asst-tool-cy.js'), C = require('../chungyak/cy-engine.js'), AT = require('../assets/assistant-tools.js'), H = require('../assets/assistant-hybrid.js'), fs = require('fs'), path = require('path');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } else console.log('✓ ' + k); };
const E = { today: '2026-12-24' };
(async () => {
  const sp = R.run({ topic: 'special' }, E);
  check('특별공급 8종 × 민영·국민 — 유형·선정 방식·소득 기준·조문(엔진 문장 그대로)', sp.ok && new Set(sp.value.items.map(x => x.type)).size === 8 && sp.tbl.rows.length === 16 && sp.value.items.every(x => x.law && /규칙/.test(x.law)) && /2026-11-24 시행/.test(sp.asOf), sp.value.items.map(x => x.type));
  const nw = R.run({ topic: 'new', kind: 'p' }, E), eng = C.INCOME_PCT.new('p');
  check('신혼부부(민영): 소득 기준 = 엔진 INCOME_PCT · 선정 방식 = 엔진 how · 제41조', nw.value.items[0].income === eng && /자녀/.test(nw.value.items[0].how) && /제41조/.test(nw.value.items[0].law), nw.value.items[0]);
  const bb = R.run({ topic: 'baby', kind: 'p' }, E);
  check('신생아(민영): 2026. 6. 15. 시행 개정으로 민영에도 · 제35조의3 · 소득 160%', /2026년 6월 15일/.test(bb.value.items[0].how) && /제35조의3/.test(bb.value.items[0].law) && /160%/.test(bb.value.items[0].income), bb.value.items[0]);
  const od = R.run({ topic: 'old' }, E);
  check('노부모 부양: 실제로 함께 살아야(2026. 11. 24. 이후 공고) · 제46조', od.value.items.some(x => x.req.some(r => /실제로 함께 살/.test(r))) && /제46조/.test(od.value.items[0].law) && od.value.notes.some(x => /2026\. 11\. 24\./.test(x)), od.value);
  const yt = R.run({ topic: 'youth', kind: 'p' }, E);
  check('청년: 민영에는 없음(공공분양만) · 자료에 숫자 없는 부분은 밝힘', yt.value.items[0].req.some(r => /민영주택에는 청년 특별공급이 없어요/.test(r)) && yt.value.notes.some(x => /정리돼 있지 않아요/.test(x)), yt.value);
  const rt = R.run({ topic: 'ratio' }, E);
  check('가점제·추첨제 비율 표(규칙 제28조) — 투기과열 85㎡ 이하 40·70, 초과 80 · 그 밖 85㎡ 초과 추첨 100%', JSON.stringify(rt.tbl.rows[0]) === JSON.stringify(['투기과열지구', '가점제 40% · 추첨제 60%', '가점제 70% · 추첨제 30%', '가점제 80% · 추첨제 20%']) && /추첨제 100%/.test(rt.tbl.rows[3][3]), rt.tbl.rows);
  const dp = R.run({ topic: 'deposit' }, E);
  check('예치기준금액(별표 2) — 서울·부산 85㎡ 이하 300만 원 · 모든 면적 1,500만 원', dp.tbl.rows[0][1] === '300만 원' && dp.tbl.rows[0][4] === '1,500만 원', dp.tbl.rows);
  const nh = R.run({ topic: 'nohome' }, E), dps = R.run({ topic: 'deps' }, E);
  check('무주택: 만 30세·혼인신고일·처분일 기준 + 예외(60세 이상 부모 집·소형저가) · 부양가족: 지금 기준과 2027. 11. 25. 이후 바뀌는 것', nh.value.rules.some(x => /만 30세/.test(x)) && nh.value.rules.some(x => /예외/.test(x) && /60세 이상/.test(x)) && dps.value.from === '2027-11-25' && dps.value.changes.length >= 3, [nh.value.rules, dps.value.from]);
  const rw = R.run({ topic: 'rewin' }, E);
  check('재당첨 제한 기간: #589 도구 층 판(asst-tool-cy.js)은 지역에 따라 달라 시·도를 먼저 물음(need sido)', rw.ok === false && rw.why === 'need' && rw.need[0] === 'sido' && /재당첨/.test(rw.ask.why), rw);
  const dd = R.run({ topic: 'dup' }, E), sc = R.run({ topic: 'smallcheap' }, E);
  check('엔진에 없는 규정(특공 중복 신청·소형저가 기준)도 gap 으로 밝힘 — 기억으로 단정 금지(실제 AI 시험 Q31 \'둘 다 넣을 수 있어요\' 오답)', /정리돼 있지 않아요/.test(dd.value.gap) && /숫자로 정리돼 있지 않아요/.test(sc.value.gap));
  const cyx = await H.cyPre('서울 청약 예치금 얼마야?', Object.assign({}, E, { ixP: () => Promise.resolve(null) }));
  check('제도만 묻는 말(서울 청약 예치금)엔 지역 공고 표 후보를 붙이지 않음', cyx == null, cyx);
  const jd = R.run({ topic: 'special', married: '2024-12', house: 0, acc_months: 86 }, E);
  const jn = jd.value.items.find(x => x.type === 'new' && x.kind === '민영'), jm = jd.value.items.find(x => x.type === 'multi');
  check('조건 판정: 결혼 2년·무주택·통장 7년 2개월 → 신혼부부 \'확인 필요\'(소득·자산), 다자녀 \'해당 안 됨\'(자녀 2명 미만)', jn.judged === '확인 필요' && jm.judged === '해당 안 됨' && jd.tbl.head[2] === '판정', [jn, jm]);
  check('도구 등록: cy_rules · 설명 600자 안 · topic 필수', AT.NAMES.indexOf('cy_rules') >= 0 && AT.TOOLS.cy_rules.d.length <= 600 && AT.TOOLS.cy_rules.args.topic.req === 1);
  const SRV = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  check('서버 허용 목록·지시문 0-12(도구 결과가 최신 법 · 자료 없으면 밝힘)', /'cy_rules'[\],]/.test(SRV) && /0-12\. 청약 법규·자격 질문/.test(SRV) && /기억과 다르면 도구 결과가 최신 법/.test(SRV));
  const Q = [['신혼부부 특별공급 소득 기준이 어떻게 돼?', 'new'], ['신생아 특공 민영도 있어?', 'baby'], ['노부모 부양 특공 실제로 같이 살아야 해?', 'old'], ['가점제 추첨제 비율 알려줘', 'ratio'], ['서울 예치금 얼마야?', 'deposit'],
    ['부양가족 인정 기준', 'deps'], ['특별공급 종류 뭐 있어?', 'special'], ['생애최초 특공 조건', 'first'], ['다자녀 특공 자격', 'multi'], ['청년 특공 있어?', 'youth'], ['기관추천 특공 대상', 'inst'], ['민영 1순위 조건', 'rank1'], ['결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?', 'special'], ['지방 102㎡ 예치금', 'deposit'], ['무주택 기간은 언제부터 계산해?', 'nohome'], ['소형 저가주택 있으면 무주택으로 인정돼?', 'smallcheap'], ['분양권 있으면 무주택 아니야?', 'nohome'], ['생애최초랑 신혼부부 특공 둘 다 넣을 수 있어?', 'dup'], ['마포 아파트 시세', null], ['청약 가점 계산해줘', null]];
  const bad = []; for (const [q, tp] of Q) { const r = await H.cyRulesPre(q, E); if ((r ? r.args.topic : null) !== tp) bad.push([q, r && r.args]); }
  check(`질문 → 청약 법규 후보(cyRulesPre) ${Q.length}개 — 법규·자격 질문만, 시세·가점 계산은 아님`, !bad.length, bad);
  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})();
