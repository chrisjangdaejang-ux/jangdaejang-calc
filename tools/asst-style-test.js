/* 답 구성 규칙(대표 12/26 21:21 "ChatGPT식 대화 + 숫자는 집예보 데이터") 시험 — assets/asst-style.js
   ① 서버 v2 지시문 칸(LLM_V2_STYLE)이 asst-style.js 와 같고 LLM_SYS_V2 끝에 붙어 있음
   ② 유형 11개 모두 틀·필수 칸 · 질문 분류
   ③ 유형별 답 구성 검사: 모든 칸이 있는 답은 통과, 필수 칸을 하나라도 빼면 그 칸 이름으로 실패
   ④ 숫자 출처 검사: 도구 결과·사용자 말에 있는 숫자는 통과, 지어낸 숫자는 실패(llm-gateway allowSet 과 같은 읽기)
   ⑤ 꼬마빌딩 기준 상수 한 곳 · 답 첫 줄 기준 검사 */
const fs = require('fs'), path = require('path');
const S = require('../assets/asst-style.js'), SY = require('./asst-style-sync.js'), GW = require('../assets/llm-gateway.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };

/* ① 서버 칸 */
const GS = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
t(SY.current(GS) === SY.block(), '서버 LLM_V2_STYLE 칸이 asst-style.js 와 같음(다르면 node tools/asst-style-sync.js --write)');
const i = GS.indexOf('const LLM_SYS_V2 = ['), j = GS.indexOf("].join('\\n');", i), B = GS.slice(i, j);
t(/\.\.\.LLM_V2_STYLE\s*$/.test(B.trim()), 'LLM_SYS_V2 끝에 ...LLM_V2_STYLE');
t(GS.indexOf(SY.BEGIN) < i, 'LLM_V2_STYLE 이 LLM_SYS_V2 보다 먼저 정의');
t(/14 답 구성 순서를 따른다/.test(B) && !/정해진 양식을 억지로 채우지 않는다/.test(B), '규칙 5 가 14 답 구성을 가리킴(예전 "양식 채우지 않음"과 충돌 없음)');
const sysAll = B.length + S.sysLines().join('\n').length;
/* 12/31 1만 2천 → 1만 2,100(engine #367 원인 A 규칙 3번 — main 이 11,999 로 여유 0, 3번을 줄여 쓰고도 +90자 · 턴당 입력 약 45토큰, 1% 미만) */
t(sysAll < 12100, 'v2 지시문 전체 1만 2,100 자 안(비용)', sysAll);
/* 서버에서 실제로 합쳐진 글(GAS 와 같은 계산 — 상수 두 개만 떼어 실행) */
{ const vm = require('vm'), k = GS.indexOf(SY.BEGIN), code = 'const SITE_NAME="집예보";' + GS.slice(k, j) + "].join('\\n'); this.OUT = LLM_SYS_V2;", c = {};
  vm.runInNewContext(code.replace('const LLM_SYS_V2 =', 'var LLM_SYS_V2 ='), c);
  t(typeof c.OUT === 'string' && c.OUT.indexOf('14. 답 구성') > 0 && c.OUT.indexOf('14-4. 꼬마빌딩') > 0, '합쳐진 v2 지시문에 14~14-4');
  t((c.OUT.match(/^14\. /gm) || []).length === 1, '14번 한 벌'); }

/* ② 유형 */
const KEYS = ['sise', 'rank', 'compare', 'judge', 'tax', 'loan', 'cy', 'lease', 'comm', 'land', 'area'];
t(KEYS.every(k => S.TYPES[k] && S.TYPES[k].f && S.TYPES[k].need.length >= 5), '유형 11개 틀·필수 칸', Object.keys(S.TYPES));
t(KEYS.every(k => S.sysLines().join('\n').indexOf('[' + S.TYPES[k].t + ']') > 0), '지시문에 유형 11개 모두');
t(S.ORDER.length === 9 && S.ORDER.map(x => x[0]).join() === 'interp,head,table,reasons,deep,purpose,calc,limit,next', '공통 순서 9칸');
const CQ = [['서울 중구 꼬마빌딩 순위 알려줘', 'comm'], ['은마아파트 시세 얼마야', 'sise'], ['강남구 아파트 추천해줘', 'rank'], ['잠실엘스랑 헬리오시티 비교', 'compare'],
  ['이 매물 15억이면 비싼 거야?', 'judge'], ['6억 집 취득세 얼마', 'tax'], ['연봉 6천 주담대 얼마까지', 'loan'], ['청약 가점 52점이면 당첨돼?', 'cy'],
  ['수원 오피스텔 월세 시세', 'lease'], ['양평 땅 3.3㎡당 얼마', 'land'], ['성수동 동네 분석해줘', 'area'], ['부산 해운대 전세가율', 'lease']];
CQ.forEach(([q, k]) => t(S.classify(q) === k, '분류 ' + q, S.classify(q)));

/* ③ 답 구성 검사 — 칸마다 겹치지 않는 문장 */
const SEG = {
  interp: '질문을 중구 꼬마빌딩 순위로 이해하고 거래금액 높은 순 기준으로 정리했어요.',
  head: '1위는 장충동1가 거래로 83억 5,000만 원이에요.',
  table: '| 순 | 위치 | 금액 |\n|---|---|---|\n| 1 | 장충동1가 | 83억 5,000만 원 |\n| 2 | 신당동 | 31억 5,000만 원 |',
  reasons: '- 1위 이유: 대지가 가장 넓어요.\n- 2위 이유: 3.3㎡당 값이 낮아요.',
  deep: '## 1위 장충동1가 심층\n건물이 크고 큰길과 가까워요.',
  purpose: '### 목적별 정리\n- 수익형: 신당동\n- 개발형: 을지로7가',
  calc: '### 목표 수익 역산\n연 3% 수익률이면 필요한 월 순수입은 788만 원이에요.',
  limit: '### 한계와 확인할 점\n매물 호가가 아니라 신고된 거래예요. 임대료는 자료 없음이에요.',
  period: '기간: 2025.12.01~2026.11.30 계약',
  scope: '범위: 중구 전체 국토교통부 실거래 기준',
  next: '이어서 2위 건물도 자세히 볼까요?'
};
const ORD = ['interp', 'head', 'table', 'reasons', 'deep', 'purpose', 'calc', 'limit', 'period', 'scope', 'next'];
const build = drop => ORD.filter(k => k !== drop).map(k => SEG[k]).join('\n\n');
KEYS.forEach(k => {
  const need = S.TYPES[k].need, full = build(), o = { type: k, calc: true };
  const r = S.check(full, o); t(r.ok, `[${S.TYPES[k].t}] 모든 칸 있는 답 통과`, r.miss);
  need.concat(['calc']).forEach(p => { const r2 = S.check(build(p), o); t(!r2.ok && r2.miss.indexOf(p) >= 0, `[${S.TYPES[k].t}] '${p}' 빠지면 실패`, r2.miss); });
});
/* 계산 칸: 도구에 계산 결과가 없으면 요구하지 않음(대출은 늘 — 월 상환액) */
t(S.check(build('calc'), { type: 'rank' }).ok, '도구 계산 결과가 없으면 계산 칸 요구 안 함');
t(!S.check(build('calc'), { type: 'loan' }).ok, '대출은 월 상환 계산 칸 필수');
/* 화면 도구 표가 있으면 AI 글 표는 없어도 됨(화면 dupTbl 이 같은 표를 뺌) */
t(S.check(build('table'), { type: 'rank', tbl: { rows: [[1]] } }).ok, '화면 도구 표가 있으면 글 표 없어도 통과');
/* 되묻기만 하는 답은 실패(대표: 기준 제안하면서도 바로 답) */
{ const askOnly = '장대장님, 서울 중구의 꼬마빌딩을 어떤 기준으로 순위를 매겨드릴까요?\n\n실거래가 순위\n\n투자가치 순위\n\n예산 범위도 알려주시면 좋겠습니다.';
  const r = S.check(askOnly, { q: '서울 중구 꼬마빌딩 순위 알려줘' }); t(!r.ok && r.miss.indexOf('table') >= 0 && r.miss.indexOf('head') >= 0, '되묻기만 한 답은 실패(표·핵심 숫자 없음)', r.miss); }

/* ⑤ 꼬마빌딩 기준 */
t(S.KKOMA.capital.pMin === 200000 && S.KKOMA.capital.pMax === 1000000 && !('maxWon' in S.KKOMA), '꼬마빌딩: 수도권 주요 20억~100억 · 100억·3,000㎡ 고정 기준 없음');
t(S.sysLines().join('\n').indexOf(S.KKOMA.label) > 0, '지시문에 꼬마빌딩 기준');
{ const first = '꼬마빌딩 기준은 서울·수도권 주요 지역 기본 20억~100억 원 · 연면적 1,000㎡ 미만으로 잡고, 중구 전체 거래를 봤어요.';
  t(S.check(first + '\n\n' + build('interp'), { type: 'comm', kkoma: 1, calc: 1 }).ok, '꼬마빌딩 금액·규모 기준을 첫 문단에 밝힌 답 통과');
  t(S.check(build(), { type: 'comm', kkoma: 1, calc: 1 }).miss.indexOf('kkoma') >= 0, '꼬마빌딩 기준이 첫 문단에 없으면 실패'); }
/* 꼬마빌딩 기준 숫자는 asst-nonres.js KKOMA 한 곳(도구가 거르는 값 = 지시문 값) */
{ const dir = path.join(__dirname, '..', 'assets'), has = fs.readdirSync(dir).filter(f => /\.js$/.test(f) && /const KKOMA = \{/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
  t(has.length === 1 && has[0] === 'asst-nonres.js', '꼬마빌딩 기준 상수는 asst-nonres.js 한 곳', has);
  t(S.KKOMA === require('../assets/asst-nonres.js').KKOMA, 'asst-style 이 같은 상수를 씀'); }
t(/kkoma y/.test(S.sysLines().join('\n')) && /metric value/.test(S.sysLines().join('\n')), '지시문: 꼬마빌딩 kkoma y · 투자가치 metric value');
/* 유형별 기본 기준·좁히기 단추(대표 12/26 22:54) */
['building', 'apt', 'shop', 'land', 'offi'].forEach(k => t(S.PICK[k] && S.PICK[k].base && S.PICK[k].q.length >= 3 && S.quickFor(k, {}).every(q => /^~/.test(q[0]) && q[1]), `유형 단추 ${k}`));
{ const q = S.quickFor('building', { lo: 200000, hi: 1000000 }).map(x => x[1]);
  t(q.join('|') === '20억 이하|20억~50억|50억~100억|임대수익 중심|자산가치 상승 가능성 중심|신축·리모델링 가능성 중심', '꼬마빌딩 단추(수도권 주요)', q);
  const q2 = S.quickFor('building', { lo: 33000, hi: 120000 }).map(x => x[1]); t(q2.length === 6 && /3억 3,000만 이하/.test(q2[0]) && /12억$/.test(q2[2]), '지방은 그 지역 범위로 가격대', q2);
  const A = S.PICK.apt.q.map(x => x[1]).join('|'); t(/59㎡/.test(A) && /실거주/.test(A) && /투자/.test(A) && /학군/.test(A) && /역세권/.test(A), '아파트: 평형·실거주/투자·학군/역세권', A);
  t(/업종|카페/.test(S.PICK.shop.q.map(x => x[1]).join()) && /수익/.test(S.PICK.shop.q.map(x => x[1]).join()), '상가: 업종·수익');
  t(/농지|임야/.test(S.PICK.land.q.map(x => x[1]).join()) && /개발 가능성/.test(S.PICK.land.q.map(x => x[1]).join()), '토지: 지목·개발 가능성');
  t(/수익률/.test(S.PICK.offi.q.map(x => x[1]).join()) && /실거주/.test(S.PICK.offi.q.map(x => x[1]).join()), '오피스텔: 수익률·실거주');
  const L = S.sysLines().join('\n'); t(/검색 조건부터 요구하는 검색기가 아니라/.test(L) && /14-5\./.test(L) && /우선 ○억~○억 원 꼬마빌딩을 대상으로/.test(L) && /정의가 아니다/.test(L), '지시문 14-4·14-5'); }
/* 비교 문장 = 표 · %p (#612 g03·g09) */
{ const tbl = { head: ['단지', '전용면적', '매매가', '준공'], rows: [['1. 목련마을SK', '84.7㎡', '9억 5,000만 원', '1995년'], ['2. SK-VIEW', '84.9㎡', '10억 2,000만 원', '2004년'], ['3. 한신', '59.9㎡', '7억 원', '1992년']] };
  const b = S.supCheck('목련마을SK가 면적이 가장 넓어요. 한신이 가장 싸요. SK-VIEW가 제일 비싸요. 한신이 가장 오래됐어요. 목련마을SK가 가장 새 건물이에요.', tbl);
  t(b.length === 2 && b[0].said === '목련마을SK' && b[0].best === 'SK-VIEW' && /준공/.test(b[1].col), 'g03 면적 최댓값·준공 틀린 문장만 잡음', b);
  t(!S.supCheck('세 단지 중 SK-VIEW가 면적이 가장 넓어요.', tbl).length, '맞는 비교는 통과');
  t(S.ppCheck('여수 전세가율은 79.8%로 1년 전보다 7.1% 높아졌어요.').length === 1, 'g09 비율 변화 % → 잡음');
  t(!S.ppCheck('전세가율은 79.8%로 1년 전보다 7.1%p 높아졌어요. 수익률은 4.2%예요. 금리는 0.25%포인트 내려갔어요.').length, '%p·%포인트·단순 비율은 통과');
  t(/%p\(퍼센트포인트\)/.test(S.sysLines().join('\n')), '지시문 14-1-1'); }
/* ④ 숫자 출처 */
{ const tool = { ok: true, value: { head: '서울 중구 통건물 거래 높은 순', rows: ['서울 중구 장충동1가 — 대지 412.9㎡ — 83억 5,000만 원 (대지 3.3㎡당 6,687만 원) — 2026.03.12 계약 · 1988년 준공'] }, asOf: '2026.11.30 계약까지' };
  const A = GW.allowSet([tool, '서울 중구 꼬마빌딩 순위 알려줘']);
  const good = '1위는 장충동1가 83억 5,000만 원(대지 3.3㎡당 6,687만 원, 2026.03.12 계약, 1988년 준공)이에요.';
  t(S.numCheck(good, A).ok, '도구 숫자만 쓴 답 통과', S.numCheck(good, A).bad);
  const fake = '1위는 장충동1가 83억 5,000만 원이고 임대수익률은 4.2%예요.';
  const r = S.numCheck(fake, A); t(!r.ok && r.bad.indexOf('4.2') >= 0, '도구에 없는 숫자(4.2%) 잡음', r.bad);
  const fake2 = '대지 3.3㎡당 9,059만 원이 중구 가운데값이에요.';
  t(!S.numCheck(fake2, A).ok, '남의 사이트 숫자(9,059만) 잡음'); }

console.log(`asst-style: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
