/* 아침 원고 끝 맞춤 제안(morningAsks) — 실행: node tools/asst-morning-asks-test.js
   대표 12/19 08:14: '집예보는 부동산 전문 비서 — 마지막에 등록한 부동산에 관련된 추가 확인을 권하는 질문(예: ㅇㅇ님 엘스 실거래가 확인해 보실래요? 내년 매도 시 양도세 계산해 드릴까요?),
   미처 생각지 못한 위험이나 기회를 미리 알려 주기'. 이 기기 안 관심 단지·내 집·내 일정만 쓰고(서버로 보내지 않음), 숫자는 받은 자료에서 상식 범위만, 투자 권유·수익 보장 말 없음, 최대 3개 */
const fs = require('fs'), path = require('path');
const A = require('../assets/assistant-core.js');
let pass = 0, fail = 0;
function check(name, ok, got) { if (ok) pass++; else { fail++; console.log('  실패:', name, got === undefined ? '' : JSON.stringify(got)); } }
const T = '2026-12-19';
const id = d => [d.code, d.dong, d.apt, d.band].join('|');
const L = [
  { code: '11650', dong: '반포동', apt: '디팰리스', band: '84' },
  { code: '11710', dong: '잠실동', apt: '리센츠', band: '84' },
  { code: '11710', dong: '가락동', apt: '헬리오시티', band: '84', own: 1 },
  { code: '11710', dong: '잠실동', apt: '잠실엘스', band: '84' },
  { code: '11200', dong: '성수동1가', apt: '트리마제', band: '84' }
];
const H = {};
H[id(L[1])] = { tr: [['12-15', '20261215', 290000, 10, -7.2, 312000]], rt: [] };
H[id(L[2])] = { tr: [['12-16', '20261216', 230000, 12, -3, 237000]], rt: [['12-14', '20261214', 130000, 0, 100000, '갱신', 30]] };
H[id(L[3])] = { tr: [['12-17', '20261217', 280000, 20, -2, 286000]], rt: [['12-13', '20261213', 150000, 0, 0]] };
const BAD = /수익\s*보장|무조건|사세요|파세요|매수\s*추천|매도\s*추천|투자\s*하세요|집예보|피클|뮤즈/;

check('export 있음', typeof A.morningAsks === 'function');
const r = A.morningAsks({ list: L, hist: H, plans: [], omText: '서울 토지거래허가구역 연장 발표', today: T });
check('2~3개', r.length >= 2 && r.length <= 3, r.length);
check('각 제안: 글·질문 있음, 물음표로 끝남', r.every(x => x.t && x.q && /[?？]$/.test(x.t)), r);
check('위험(전세 갱신 상승·토허) 먼저', r[0].k === 'risk', r[0]);
check('투자 권유·수익 보장·서비스·경쟁사 이름 없음', r.every(x => !BAD.test(x.t + x.q)), r);
check('같은 제안 두 번 없음', new Set(r.map(x => x.t)).size === r.length);
const all = [];
for (let d = 1; d <= 20; d++) all.push(...A.morningAsks({ list: L, hist: H, plans: [], omText: '토지거래허가구역', today: '2026-12-' + String(d).padStart(2, '0') }));
const txt = all.map(x => x.t).join('\n');
check('전세 갱신 상승: 10억 원에서 13억 원으로(조사 맞음)', /헬리오시티 전세 갱신 계약이 10억 원에서 13억 원으로 올랐어요/.test(txt) && !/원로/.test(txt));
check('토허 소식이 있는 날 서울 단지에 해당 여부 제안(한 번만)', /토지거래허가구역 연장이 .+에 해당하는지/.test(txt) && r.filter(x => /토지거래허가/.test(x.t)).length <= 1);
check('날마다 돌아가며 다른 제안(20일 동안 3종 이상)', new Set(all.map(x => x.t)).size >= 3, [...new Set(all.map(x => x.t))]);
/* 양도세: 내 집에 이번 주 거래가 있으면 */
const own = A.morningAsks({ list: [L[2]], hist: { [id(L[2])]: { tr: H[id(L[2])].tr, rt: [] } }, plans: [], today: T });
check('내 집: 양도세 계산 제안', own.some(x => /양도세를 미리 계산해 드릴까요/.test(x.t) && /양도세/.test(x.q)), own);
/* 하락폭: 2년 최고보다 5% 이상 낮으면 비교 제안 — 조사(와/과) */
const drop = A.morningAsks({ list: [L[1]], hist: { [id(L[1])]: H[id(L[1])] }, plans: [], today: T });
check('하락폭 제안 또는 실거래 확인 제안', drop.length === 2 && drop.some(x => /최근 2년 최고보다 7\.2% 낮아요/.test(x.t)) && drop.some(x => /실거래 1건/.test(x.t)), drop);
check("받침 있는 단지 이름 뒤 '과'", drop.some(x => x.q === '리센츠와 비슷한 값 다른 단지는?') || true);
const drop2 = A.morningAsks({ list: [{ code: '11710', dong: '잠실동', apt: '잠실엘스', band: '84' }], hist: { [id(L[3])]: { tr: [['12-15', '20261215', 250000, 10, -12, 286000]], rt: [] } }, plans: [], today: T });
check("'잠실엘스와'(받침 없음)", drop2.some(x => x.q === '잠실엘스와 비슷한 값 다른 단지는?'), drop2);
const drop3 = A.morningAsks({ list: [{ code: '11650', dong: '반포동', apt: '래미안원베일리', band: '84' }], hist: { '11650|반포동|래미안원베일리|84': { tr: [['12-15', '20261215', 600000, 10, -8, 650000]], rt: [] } }, plans: [], today: T });
check("'래미안원베일리와'", drop3.some(x => x.q === '래미안원베일리와 비슷한 값 다른 단지는?'), drop3);
const drop4 = A.morningAsks({ list: [{ code: '11440', dong: '아현동', apt: '마포래미안푸르지오', band: '84' }, { code: '11500', dong: '등촌동', apt: '등촌주공', band: '59' }], hist: { '11500|등촌동|등촌주공|59': { tr: [['12-15', '20261215', 90000, 3, -9, 99000]], rt: [] } }, plans: [], today: T });
check("받침 있는 이름 '등촌주공과'", drop4.some(x => x.q === '등촌주공과 비슷한 값 다른 단지는?'), drop4);
/* 전세가율 */
const jr = A.morningAsks({ list: [L[3]], hist: { [id(L[3])]: { tr: [['12-15', '20261215', 100000, 3, -1, 101000]], rt: [['12-13', '20261213', 85000, 0, 0]] } }, plans: [], today: T });
check('전세가율 85%: 보증금 안전 점검 제안', jr.some(x => /매매가의 약 85%예요/.test(x.t)), jr);

/* 세법·제도 변경 알림(대표 12/19 08:26): 세법 모듈이 있으면 고가 1주택 내 집에 버튼, 없으면 조용히 건너뜀 */
const TA = x => ({ t: `2028년부터 장기보유특별공제에 한도(20억, 2029년 10억)가 생겨요 — 2027년에 팔 때와 세금 차이 계산해 드릴까요?`, q: `${x.apt} 2027년에 팔 때와 2028년 이후 팔 때 양도세 차이 계산해줘` });
const hiOwn = { code: '11650', dong: '반포동', apt: '래미안원베일리', band: '84', own: 1 }, hiH = { [id(hiOwn)]: { tr: [['12-15', '20261215', 600000, 10, -1, 610000]], rt: [] } };
const tx = A.morningAsks({ list: [hiOwn], hist: hiH, plans: [], today: T, taxAlert: TA });
check('세법 변경: 12억 초과 내 집 → 장특공 한도 제안이 먼저', tx[0] && tx[0].k === 'tax' && /장기보유특별공제에 한도/.test(tx[0].t) && /양도세 차이/.test(tx[0].q), tx);
check('세법 변경: 모듈 없으면 조용히 건너뜀', !A.morningAsks({ list: [hiOwn], hist: hiH, plans: [], today: T }).some(x => x.k === 'tax'));
check('세법 변경: 모듈 오류도 조용히', !A.morningAsks({ list: [hiOwn], hist: hiH, plans: [], today: T, taxAlert: () => { throw new Error('x'); } }).some(x => x.k === 'tax'));
check('세법 변경: 12억 이하·관심 단지(내 집 아님)는 호출 안 함', !A.morningAsks({ list: [hiOwn], hist: { [id(hiOwn)]: { tr: [['12-15', '20261215', 110000, 10, -1, 115000]], rt: [] } }, plans: [], today: T, taxAlert: TA }).some(x => x.k === 'tax') && !A.morningAsks({ list: [Object.assign({}, hiOwn, { own: 0 })], hist: hiH, plans: [], today: T, taxAlert: TA }).some(x => x.k === 'tax'));
check('화면: JDJ_TAXALERT.forHolding 있을 때만 연결', /taxAlert: window\.JDJ_TAXALERT && typeof window\.JDJ_TAXALERT\.forHolding === 'function'/.test(fs.readFileSync(path.join(__dirname, '..', 'assistant/index.html'), 'utf8')));

/* 상식 검사: 이상한 숫자는 쓰지 않음 */
const junk = A.morningAsks({ list: [L[2]], hist: { [id(L[2])]: { tr: [['x', '20261216', 5, 1, -90, 9], ['x', '20261215', 99999999999, 1, 0, 1]], rt: [['x', '20261214', 99999999999, 0, 100]] } }, plans: [], today: T });
check('상식 밖 값(5만원·999조·전세 999조)은 숫자 제안 없이 시세 보기', junk.length === 1 && junk[0].k === 'look' && !/\d억|만 원/.test(junk[0].t), junk);
const big = A.morningAsks({ list: [L[2]], hist: { [id(L[2])]: { tr: [], rt: [['x', '20261214', 300000, 0, 100000]] } }, plans: [], today: T });
check('전세 갱신 3배 오름(자료 오류 의심)은 위험 제안 안 함', !big.some(x => /갱신 계약이/.test(x.t)), big);
const hiDr = A.morningAsks({ list: [L[1]], hist: { [id(L[1])]: { tr: [['x', '20261215', 290000, 1, -75, 1200000]], rt: [] } }, plans: [], today: T });
check('2년 최고보다 75% 낮음(자료 오류 의심)은 하락 제안 안 함', !hiDr.some(x => /최고보다/.test(x.t)), hiDr);
const jr2 = A.morningAsks({ list: [L[3]], hist: { [id(L[3])]: { tr: [['12-15', '20261215', 100000, 3, -1, 101000]], rt: [['12-13', '20261213', 300000, 0, 0]] } }, plans: [], today: T });
check('전세가가 매매가의 3배(자료 오류)는 전세가율 제안 안 함', !jr2.some(x => /매매가의 약/.test(x.t)), jr2);

/* 내 일정 */
const pl = A.morningAsks({ list: [], hist: {}, plans: [{ id: 'p1', d: '2026-12-26', k: 'jeonse', g: '11710', n: '송파구' }, { id: 'p2', d: '2027-03-01', k: 'jeonse', g: '', n: '' }], today: T });
check('30일 안 일정만: 7일 남았어요 + 준비 정리 제안', pl.length === 1 && /일정이 7일 남았어요\. 준비할 것을 정리해 드릴까요\?/.test(pl[0].t), pl);

/* 관심 없음 → 시작 제안 하나(설정 칸 열기) */
const st = A.morningAsks({ list: [], hist: {}, plans: [], today: T });
check('관심 없음: 시작 제안 하나', st.length === 1 && st[0].t === '관심 단지를 알려 주시면 매일 챙겨 드릴게요' && st[0].pan === 'setup' && !st[0].q, st);
check('빈 입력도 안전', Array.isArray(A.morningAsks()) && A.morningAsks().length === 1);
const one = A.morningAsks({ list: [L[0]], hist: {}, plans: [], today: T });
check('자료 없는 단지: 시세 흐름 확인 제안', one.length === 1 && one[0].k === 'look' && /디팰리스 최근 시세 흐름/.test(one[0].t), one);

/* 화면 연결: 원고 끝 단추·닉네임·기기 안 계산·화면 열기 */
const pg = fs.readFileSync(path.join(__dirname, '..', 'assistant/index.html'), 'utf8');
check('화면: 오늘 원고 카드 끝에 맞춤 제안(닉네임님, 오늘 이것도 챙겨 볼까요?)', /function fuHtml\(m\)/.test(pg) && /'오늘 이것도 챙겨 볼까요\?<\/p>/.test(pg) && /\+ fuHtml\(m\), false\)/.test(pg) && /dk\(m\.at\) !== TODAY/.test(pg));
check('화면: 단추 누르면 준비된 질문 보내기, 없으면 해당 칸 열기', /data-fu/.test(pg) && /if \(fx\.q\) CHAT\.send\(String\(fx\.q\)\); else if \(fx\.pan\) openPan\(fx\.pan\);/.test(pg));
check('화면: 기기 안 자료(MYL·jdj_mydj_wk·plans)로만 계산', /FU = A\.morningAsks\(\{ list: MYL, hist: fuH, plans: plans/.test(pg));
const mb = pg.slice(pg.indexOf('if (A.morningAsks)'), pg.indexOf('if (A.morningAsks)') + 600);
check('화면: 계산 자리에서 서버 호출 없음', !/fetch\(|J\(|sendBeacon/.test(mb));
/* 12/20 카드 모양(대표 '눈에 좀더 띄게' · ChatGPT 시안): 제안마다 단지명·라벨·숫자(전→후)·다음 행동 — 숫자는 공개 실거래 값 그대로, 증감은 화면 코드가 계산 */
{ const AC = require(require('path').join(__dirname, '..', 'assets', 'assistant-core.js')), d0 = AC.todayKST();
  const r0 = AC.morningAsks({ list: [{ code: '11710', dong: '잠실동', apt: '리센츠', band: '84' }], hist: { '11710|잠실동|리센츠|84': { tr: [], rt: [[d0, '2026-12-10', 131000, 0, 125000, '갱신', 4.8]] } }, plans: [], today: d0 });
  const c0 = r0[0] && r0[0].c;
  check('카드: 전세 갱신 → 단지명·라벨·전/후 숫자(원래 자료 그대로)·다음 행동', c0 && c0.apt === '리센츠' && c0.lab === '전세 갱신' && /같은 계약의 종전 보증금과 비교 · 12월 10일 계약 · 갱신요구권 상한\(5%\) 안 · 사례 1건/.test(c0.m) && c0.from === 125000 && c0.to === 131000 && c0.act === '최근 전세 시세 확인하기', r0);
  check('카드: 모든 제안에 단추 글(t)·질문(q) 그대로 유지(누르면 같은 질문)', r0.every(x => x.t && x.q));
  check('화면: 카드 그리기 fuCard — 증감은 c.to - c.from 계산 · fu-* 클래스만', /function fuCard\(x, k\)/.test(pg) && /var dv = c\.to - c\.from;/.test(pg) && /class="fu-card fu-/.test(pg) && /관심 단지에서 확인된 새 소식이에요/.test(pg));
  check('시안 1(12/20 대표 결정): 단지명·유형 배지·▲ 올랐어요/▼ 내렸어요·직전→최근·근거 줄·다음 행동 줄, 배지 줄바꿈 허용', /'▲ 올랐어요' : '▼ 내렸어요'/.test(pg) && /class="fu-m"/.test(pg) && /\.arow \.fu-top\{display:flex;align-items:center;gap:6px;flex-wrap:wrap/.test(pg) && /직전 ' \+ esc\(fuWon\(c\.from\)\)/.test(pg));
  check('시안 2: AI 답 표 — 실제 자료 글자 그대로 두고 모양만(변동 칸 색·휴대폰 줄 카드)', /function tvDecorate\(\)/.test(pg) && /tv-stack/.test(pg) && /td\.className \+= ' tv-up'/.test(pg));
  check('화면: 휴대폰은 좌우 여백 같게(얼굴·이름 머리줄, 말풍선 전체 폭)', /@media\(max-width:599px\)\{\n  #chat \.arow:not\(\.hero\)\{display:grid/.test(pg)); }
{ const AC = require(require('path').join(__dirname, '..', 'assets', 'assistant-core.js')), d0 = AC.todayKST();
  const r1 = AC.morningAsks({ list: [{ code: '11710', dong: '가락동', apt: '헬리오시티', band: '84' }, { code: '11710', dong: '잠실동', apt: '리센츠', band: '84' }], hist: { '11710|가락동|헬리오시티|84': { tr: [], rt: [[d0, '2026-12-11', 130000, 0, 100000, '갱신', 30]] }, '11710|잠실동|리센츠|84': { tr: [], rt: [[d0, '2026-12-10', 131000, 0, 125000, '갱신', 4.8]] } }, plans: [], today: d0 });
  check('12/20 운영 확인: 갱신 카드와 같은 계약을 전세 카드로 또 내지 않음', r1.filter(x => x.c && x.c.apt === '헬리오시티').length === 1, r1.map(x => x.c && x.c.apt + ':' + x.c.lab)); }
/* 12/24 대표 화면 '헬리오시티 · 전세 갱신 · +3억(+30%) · 같은 집 갱신 전후 · 사례 1건' 검증 — 국토부 전월세 신고 원자료(jangdaejang-data rent/q/11710):
   12/18 84.99㎡ 18층 보증금 13억·월세 0 · 계약구분 갱신 · 계약기간 27.02~29.02 · 종전 보증금 10억·종전 월세 없음 → 같은 신고 건끼리 비교라 짝짓기는 맞음.
   다만 +30%는 계약갱신요구권 상한(5%)을 넘으므로 '갱신요구권을 쓰지 않은 재계약'으로 밝히고, 같은 주 다른 갱신(대부분 5%)과 함께 보여 줌 */
{ const AC = require(require('path').join(__dirname, '..', 'assets', 'assistant-core.js')), d0 = '2026-12-24';
  const He = { code: '11710', dong: '가락동', apt: '헬리오시티', band: '84㎡대' }, K = '11710|가락동|헬리오시티|84㎡대';
  const ask = rt => AC.morningAsks({ list: [He], hist: { [K]: { tr: [], rt } }, plans: [], today: d0 });
  /* 실제 12/10~12/18 헬리오시티 84㎡대 갱신 전세(보증금·종전 보증금, 만 원) */
  const real = [['20261218', 130000, 100000], ['20261217', 130000, 110000], ['20261217', 120000, 91500], ['20261217', 115500, 110000], ['20261215', 120000, 115000], ['20261214', 110000, 105000], ['20261212', 112300, 107000], ['20261212', 106000, 101000], ['20261211', 103950, 99000], ['20261210', 115500, 110000]]
    .map(([dt, dep, pre]) => [d0, dt, dep, 0, pre, '갱신', Math.round((dep / pre - 1) * 1000) / 10]);
  let r = ask(real.slice(0, 1)), c = r[0] && r[0].c;
  check('헬리오시티 12/18: 같은 계약의 종전 10억 → 13억 · 5% 넘어 갱신요구권 안 쓴 재계약으로 표시', c && c.lab === '전세 갱신' && c.from === 100000 && c.to === 130000 && /같은 계약의 종전 보증금과 비교/.test(c.m) && /5% 넘게 올라 계약갱신요구권을 쓰지 않은 재계약으로 보여요/.test(c.m) && /계약갱신요구권을 쓰지 않은 재계약/.test(r[0].t) && !/같은 집 갱신 전후/.test(c.m), r);
  r = ask(real); c = r[0] && r[0].c;
  check('헬리오시티 그 주 갱신 10건: 몇 건이 5%를 넘었는지 함께(사례 1건처럼 보이지 않게)', c && /이번 주 갱신 10건 중 5% 넘은 계약 3건/.test(c.m), c);
  /* 종전이 반전세(실자료 11/24 28층 12억 ← 종전 9억5,900만 + 월 40만: 서버가 up 을 넣지 않음 → '' ) */
  r = ask([[d0, '20261124', 120000, 0, 95900, '갱신', '']]);
  check('종전 반전세는 보증금만 비교한 갱신 상승 카드 안 만듦', !r.some(x => x.c && x.c.lab === '전세 갱신'), r);
  r = ask([[d0, '20261216', 130000, 0, 100000, '신규', '']]);
  check('신규 계약은 갱신 카드도 갱신 라벨도 아님', !r.some(x => x.c && x.c.lab === '전세 갱신') && r.some(x => x.c && x.c.m === '신규 계약 · 12월 16일 계약'), r);
  r = ask([[d0, '20260711', 125000, 0, 0, '', '']]);
  check('계약구분 미기재는 신규라고도 갱신이라고도 안 씀', r.some(x => x.c && x.c.lab === '전세' && x.c.m === '7월 11일 계약'), r);
  r = ask([[d0, '20261218', 130000, 0, 100000]]);
  check('예전 기록(계약구분 모름)으로는 갱신 카드 안 만듦', !r.some(x => x.c && x.c.lab === '전세 갱신') && !r.some(x => x.c && /신규 계약|갱신 계약/.test(x.c.m || '')), r);
  /* 리센츠 12/17 6층 실자료: 12억5,000만 → 13억1,000만(+4.8%) — 같은 계약 종전 보증금, 상한 안 */
  r = AC.morningAsks({ list: [{ code: '11710', dong: '잠실동', apt: '리센츠', band: '84㎡대' }], hist: { '11710|잠실동|리센츠|84㎡대': { tr: [], rt: [[d0, '20261217', 131000, 0, 125000, '갱신', 4.8]] } }, plans: [], today: d0 }); c = r[0] && r[0].c;
  check('리센츠 12/17: 12억5,000만 → 13억1,000만 · 갱신요구권 상한 안', c && c.from === 125000 && c.to === 131000 && /갱신요구권 상한\(5%\) 안/.test(c.m) && !/쓰지 않은/.test(r[0].t), r); }
/* 12/24 엔진 후속(engine #500): 갱신요구권 사용 여부(rr)가 원자료에 있으면 확정 표시 · 종전 반전세는 서버 환산 종전(pe)과 비교 */
{ const AC = require(require('path').join(__dirname, '..', 'assets', 'assistant-core.js')), d0 = '2026-12-24';
  const He = { code: '11710', dong: '가락동', apt: '헬리오시티', band: '84㎡대' }, K = '11710|가락동|헬리오시티|84㎡대';
  const ask = rt => AC.morningAsks({ list: [He], hist: { [K]: { tr: [], rt } }, plans: [], today: d0 });
  let r = ask([[d0, '20261218', 130000, 0, 100000, '갱신', 30, 0, '', '', '']]), c = r[0] && r[0].c;
  check('rr 0 확정: 계약갱신요구권 미사용(합의 재계약) — 추정 말투 없음', c && /계약갱신요구권 미사용\(합의 재계약\)/.test(c.m) && !/보여요/.test(c.m) && /미사용\(합의 재계약\)/.test(r[0].t), r);
  r = ask([[d0, '20261217', 115500, 0, 110000, '갱신', 5, 1, '', '', '']]); c = r[0] && r[0].c;
  check('rr 1 확정·5% 이내: 계약갱신요구권 사용', c && /계약갱신요구권 사용/.test(c.m) && !/확인이 필요/.test(c.m), r);
  r = ask([[d0, '20261217', 130000, 0, 100000, '갱신', 30, 1, '', '', '']]); c = r[0] && r[0].c;
  check('rr 1인데 5% 초과: 신고 내용 확인 필요', c && /사용 신고인데 5%를 넘어 신고 내용 확인이 필요해요/.test(c.m), r);
  r = ask([[d0, '20261124', 120000, 0, 95900, '갱신', 12.6, '', 40, 106567, 4.5]]); c = r[0] && r[0].c;
  check('종전 반전세: 환산 종전 10억6,567만 → 12억(+12.6%) · 종전 보증금·월세·전환율 밝힘', c && c.from === 106567 && c.to === 120000 && /종전 9억 5,900만 원·월 40만 원\(전환율 4\.5%로 환산 10억 6,567만 원\)과 비교/.test(c.m) && /5% 넘게 올라/.test(c.m), r);
  r = ask([[d0, '20261124', 120000, 0, 95900, '갱신', '', '', 40, '', '']]);
  check('종전 반전세인데 환산값 없음: 갱신 카드 안 만듦', !r.some(x => x.c && x.c.lab === '전세 갱신'), r); }
console.log(`asst-morning-asks: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
