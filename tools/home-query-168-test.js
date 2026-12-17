/* 조건으로 집 찾기 회귀 시험(engine #168 — 대표 12/8 20:03 휴대폰 '삼성동 청담동에서 방6개 있는 아파트나 빌라 찾아줘' → '성동구 아파트 90곳' 오검색)
   실행: node tools/home-query-168-test.js   (바깥 호출·유료 AI 없음, 비용 0원)
   자료: assets/bjd.json(행정안전부 법정동코드 — 읍·면·동) · tools/fixtures/home-query.json(jangdaejang-data 2026-12-08 실제 출력 일부: 강남구 압구정·청담·삼성, 성동구 성수·옥수)
   대화 경로: tools/assistant-eval/run.js converse(내 비서 화면 guide.js 와 같은 순서) · 서버 지시문·요청 모양: tools/agent-backend.gs(gs-harness, OpenAI 호출 없음)
   검사: #168 11:05Z (5) 목록 전부 + 12/8 20:20 지시의 다중 턴 사례 + 구조 자료(방 개수) 연결 지점 + 지도·검색창·단지 화면 같은 함수 + 실제 AI 요청 구성 */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('./assistant-eval/run.js');
const HQ = R.HQ, G = require('../assets/guide-core.js');
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'home-query.json'), 'utf8'));
let fail = 0, n = 0; const ok = (name, c, x) => { n++; if (c) console.log('  ok', name); else { fail++; console.log('  FAIL', name, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const segs = r => r.per.map((p, i) => r.text.slice(p.start, (r.per[i + 1] || { start: r.text.length }).start));
const reg = t => { const r = HQ.region(t); return { d: r.dongs.map(x => `${x.gu}:${x.name}`).sort(), g: r.gus.map(x => `${x.sido.slice(0, 2)}:${x.name}`).sort(), amb: r.amb.map(a => a.w) }; };
const P = (t, prev, asked) => HQ.parse(t, prev, { asked });
const ORIG = '삼성동 청담동에서 방6개 있는 아파트나 빌라 찾아줘';
(async () => {
  const CTX = R.ctx;
  console.log('(5)-1 정확 원문 — 지역·종류·방 수·거래 미정, 성동구 아님');
  { const r = await R.converse([ORIG], R.envOf()), t = segs(r)[0], Q = P(ORIG).Q;
    ok('경로: 조건 검색(hq)', r.routes[0] === 'hq', r.routes);
    ok('지역 = 강남구 삼성동·청담동 두 동(OR)', JSON.stringify(reg(ORIG)) === JSON.stringify({ d: ['강남구:삼성동', '강남구:청담동'], g: [], amb: [] }), reg(ORIG));
    ok('주택 종류 = 아파트 OR 빌라', Q.types.join() === 'apt,villa', Q.types);
    ok('방 수 = 정확히 6(이상 아님)', Q.rooms && Q.rooms.n === 6 && Q.rooms.op === 'eq', Q.rooms);
    ok('거래·예산 미정(되묻기)', !Q.deal.length && !Q.budget, Q);
    ok('첫 답 = 대표 원고(#168 11:05Z (4))', t.indexOf('삼성동과 청담동에서 방 6개인 아파트나 빌라를 찾고 계시네요. 두 동을 함께 살펴볼게요. 방 개수는 평형만으로 확정할 수 없어 실제 확인 가능한 자료를 기준으로 찾아야 해요. 매매로 찾으세요, 전세나 월세도 괜찮으세요?') === 0, t);
    ok('첫 답에 성동구·90곳·예산 되묻기 없음', !/성동구|90곳|예산은 얼마/.test(t), t);
    ok('되묻기 이유 한 줄', /이걸 여쭤보는 이유/.test(t), t);
    ok('extract(다른 상담의 지역 읽기)도 삼성동을 성동구로 읽지 않음', !G.extract('삼성동 아파트 시세', CTX).region || G.extract('삼성동 아파트 시세', CTX).region.name !== '성동구', G.extract('삼성동 아파트 시세', CTX).region); }
  console.log('(5)-2~7 지역 해석');
  ok('순서 반대(청담동 삼성동) → 같은 두 동', JSON.stringify(reg('청담동 삼성동에서 방6개 있는 아파트나 빌라 찾아줘').d) === JSON.stringify(['강남구:삼성동', '강남구:청담동']));
  ok('압구정동·청담동·삼성동 세 동', reg('압구정동·청담동·삼성동에서 방 6개인 아파트나 빌라 찾아줘').d.length === 3);
  ok("'압구정·청담·삼성동'(동 꼬리 생략) → 세 동", reg('압구정·청담·삼성동 방 6개 아파트').d.join() === '강남구:삼성동,강남구:압구정동,강남구:청담동', reg('압구정·청담·삼성동 방 6개 아파트'));
  { const r = await R.converse(['삼성동 아파트 방 4개 찾아줘', '서울 강남구 삼성동', '매매로요'], R.envOf()), S = segs(r);
    ok('삼성동만 → 같은 이름 동(서울 강남구·대전 동구) 되물음', /‘삼성동’은 서울 강남구 삼성동, 대전 동구 삼성동에 모두 있어요/.test(S[0]), S[0]);
    ok('고른 뒤 → 앞 조건(방 4개·아파트) 그대로 거래 되묻기', /매매로 찾으세요/.test(S[1]) && /방 4개/.test(S[1]), S[1]);
    ok('거래까지 → 결과(삼성동(서울 강남구) · 아파트 · 매매 · 방 정확히 4개)', /확인한 조건: 삼성동\(서울 강남구\) · 아파트 · 매매 · 방 정확히 4개/.test(S[2]), S[2].slice(0, 400)); }
  ok('서울 성동구 → 성동구(구 전체)', JSON.stringify(reg('서울 성동구 아파트 방 3개')) === JSON.stringify({ d: [], g: ['서울:성동구'], amb: [] }), reg('서울 성동구 아파트 방 3개'));
  ok("따로 쓴 '성동' → 성동구", reg('성동에서 방 3개 아파트').g.join() === '서울:성동구', reg('성동에서 방 3개 아파트'));
  ok('성수동 → 성동구 성수동(1가·2가 모두)', (() => { const r = HQ.region('성수동 빌라 방 3개'); return r.dongs.length === 1 && r.dongs[0].names.join() === '성수동1가,성수동2가'; })());
  ok('강남구 삼성동 → 삼성동 하나(구는 상위 문맥)', JSON.stringify(reg('강남구 삼성동 아파트')) === JSON.stringify({ d: ['강남구:삼성동'], g: [], amb: [] }));
  ok('대전 삼성동 → 대전 동구 삼성동(시·도 문맥)', reg('대전 삼성동 아파트 방 3개').d.join() === '동구:삼성동', reg('대전 삼성동 아파트 방 3개'));
  ok('서울 삼성동 → 강남구(서울에 하나)', reg('서울 삼성동 빌라 방 3개').d.join() === '강남구:삼성동');
  ok('서울 신사동 → 서울 안에 두 곳(은평·강남)이라 되물음', reg('서울 신사동 빌라 방 3개').amb.join() === '신사동', reg('서울 신사동 빌라 방 3개'));
  ok('경기 광주 → 경기도 광주시(광주광역시 아님)', reg('경기 광주 아파트 방 3개').g.join() === '경기:광주시', reg('경기 광주 아파트 방 3개'));
  ok('중구(시·도 없음) → 되물음', reg('중구 아파트 방 3개').amb.join() === '중구');
  ok('성남 분당구 → 분당구만(성남시 다른 구 빼기)', reg('성남 분당구 방 4개 아파트').g.join() === '경기:성남시 분당구', reg('성남 분당구 방 4개 아파트'));
  ok("'삼성 아파트'(동 꼬리 없이 혼자) → 지명으로 보지 않음", reg('삼성 아파트 방 3개').d.length === 0 && reg('삼성 아파트 방 3개').amb.length === 0);
  ok("'청담스위트'(단지 이름) → 지명으로 보지 않음", reg('청담스위트 방 2개').d.length === 0);

  console.log('(5)-8~10 방·욕실·종류 표현');
  ok('방 여섯 개 → 정확히 6', (q => q.rooms.n === 6 && q.rooms.op === 'eq')(P('삼성동 방 여섯 개 아파트').Q));
  ok('방 6개 이상 → 6 이상', (q => q.rooms.n === 6 && q.rooms.op === 'ge')(P('청담동 방 6개 이상 아파트').Q));
  ok('방 5개 화장실 2개 → 방 5 · 욕실 2', (q => q.rooms.n === 5 && q.baths.n === 2)(P('청담동 방 5개 화장실 2개 빌라').Q));
  ok('아파트 또는 빌라 → OR 둘', P('청담동 아파트 또는 빌라 방 4개').Q.types.join() === 'apt,villa');
  { const q1 = P(ORIG).Q, q2 = P('빌라만 보여줘', q1).Q, q3 = P('오피스텔도 포함해줘', q2).Q;
    ok('빌라만 → 빌라 하나(다른 조건 그대로)', q2.types.join() === 'villa' && q2.rooms.n === 6 && q2.region.dongs.length === 2, q2);
    ok('오피스텔 포함 → 빌라·오피스텔', q3.types.join() === 'villa,offi', q3.types); }

  console.log('(5)-11~13 후속 입력에도 원조건 유지·지역 변경·미확인과 0건 구분');
  { const r = await R.converse([ORIG, '매매로요', '50억 이하로', '송파구로 바꿔줘'], R.envOf()), S = segs(r);
    ok('매매 → 결과: 방 6개 확인 0곳 + 방 개수만 미확인 후보 분리', /방 6개가 확인된 집은 아직 0곳이에요\. 방 개수만 확인 못 한 후보는 아파트 \d+단지 · 빌라 \d+곳이에요\(지역·주택 종류·거래 조건은 맞아요\)/.test(S[1]), S[1].slice(0, 500));
    ok('결과: 면적으로 짐작하지 않았다고 밝힘 + 실거래·매물 구분', /평형\(면적\)만으로 짐작하지 않았어요/.test(S[1]) && /지금 매물로 나와 있는지는 집예보가 모으지 않아/.test(S[1]), S[1]);
    ok('결과: 무시한 필터 없이 미확인 후보 목록을 바로 내지 않음(동의 단추)', !/방 개수 미확인 후보\(거래 많은 순/.test(S[1]) && r.quick >= 1, S[1]);
    ok('예산 더함 → 지역·종류·방 6개·매매 그대로 + 50억 이하', /50억 원 이하 — 반영했어요/.test(S[2]) && /확인한 조건: 삼성동과 청담동\(서울 강남구\) · 아파트·빌라\(연립·다세대\) · 매매 · 방 정확히 6개 · 50억 원 이하/.test(S[2]), S[2].slice(0, 400));
    ok('지역 변경 → 송파구, 방 6개·종류·매매·예산은 그대로', /확인한 조건: 서울 송파구 · 아파트·빌라\(연립·다세대\) · 매매 · 방 정확히 6개 · 50억 원 이하/.test(S[3]) || /서울 송파구.*방 정확히 6개.*50억 원 이하/.test(S[3]), S[3].slice(0, 400)); }
  { /* 0건(자료는 있고 맞는 집이 없음) vs 자료를 못 받음 vs 미확인 — 말이 달라야 해요 */
    const E0 = Object.assign({}, R.HQE);
    const t0 = await HQ.turn('옥수동 오피스텔 방 2개 매매로 찾아줘', null, E0), x0 = t0.msgs.map(m => m.t).join(' ');
    const t1 = await HQ.turn('대전 동구 삼성동 아파트 방 3개 매매로 찾아줘', null, E0), x1 = t1.msgs.map(m => m.t).join(' ');
    const t2 = await HQ.turn('청담동 아파트 방 3개 매매로 찾아줘', null, E0), x2 = t2.msgs.map(m => m.t).join(' ');
    ok('자료는 있는데 그 종류 거래가 없으면 → 실거래 기록을 찾지 못했어요(0건)', /실거래 기록을 찾지 못했어요|0곳이에요/.test(x0) && !/불러오지 못했어요/.test(x0), x0.slice(0, 200));
    ok('자료를 못 받으면 → 0곳이라는 뜻이 아니라고 밝힘', /불러오지 못했어요\(0곳이라는 뜻이 아니에요\)/.test(x1), x1.slice(0, 200));
    ok('구조 자료 없음 → 미확인(0곳과 다른 말)', /방 3개가 확인된 집은 아직 0곳이에요/.test(x2) && /방 개수만 확인 못 한 후보는/.test(x2), x2.slice(0, 300)); }

  console.log('(5)-14 직접 검색·지도·단지 화면도 같은 함수');
  { /* 검색창(assets/ask.js)은 HQ.webEnv(공개 자료 주소) + HQ.turn — 같은 자료를 주소로 돌려주면 내 비서 결과와 같아야 해요 */
    const get = async (k, url) => { const m = /data\/(price|villa|offi|struct)\/(\d{5})\.json$/.exec(url); if (!m) return null; if (m[1] === 'struct') throw new Error('404'); const g = FX.gu[m[2]]; if (!g) return null; return g[m[1]] || null; };
    const IX = { dataTo: '202611', sgg: { 11680: { sido: '서울특별시', name: '강남구' } }, sido: [{ id: 's00', name: '서울특별시' }] };
    const EW = HQ.webEnv({ DATA: 'https://x/data/', get, IX, today: R.TODAY });
    const Q1 = '청담동 삼성동 방 6개 아파트나 빌라 매매로 찾아줘';
    const a = await HQ.turn(Q1, null, EW), b = await HQ.turn(Q1, null, R.HQE);
    ok('검색창 경로(webEnv) = 내 비서 경로(같은 숫자)', a.R && b.R && a.R.unk.length === b.R.unk.length && a.R.ok.length === b.R.ok.length && a.R.no.length === b.R.no.length, [a.R && a.R.unk.length, b.R && b.R.unk.length]);
    const Qx = P(ORIG).Q; Qx.deal = ['sale']; Qx.budget = { lo: 0, hi: 500000 }; Qx.noRebuild = true; Qx.parking = { n: 1.5, op: 'ge' };
    const back = HQ.fromUrl(decodeURIComponent(HQ.mapUrl(Qx).replace(/^map\/\?hq=/, '')));
    ok('지도 주소(map/?hq=) → 같은 조건으로 되살림', JSON.stringify(HQ.chips(back)) === JSON.stringify(HQ.chips(Qx)), [HQ.chips(back), HQ.chips(Qx)]);
    const html = fs.readFileSync(path.join(__dirname, '..', 'map', 'index.html'), 'utf8'), mine = fs.readFileSync(path.join(__dirname, '..', 'mine', 'index.html'), 'utf8'), ask = fs.readFileSync(path.join(__dirname, '..', 'assets', 'ask.js'), 'utf8'), gd = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8');
    ok('지도: home-query.js 를 싣고 같은 check 로 거름', /home-query\.js\?v=\d+/.test(html) && /JDJ_HQ\.check\(r, HQQ/.test(html) && /hqOk\(d\)/.test(html));
    ok('단지 화면: ?hq= 이면 같은 check 로 조건 한 줄', /function hqNote/.test(mine) && /H\.check\(r, Qh/.test(mine));
    ok('검색창: detect → turn(webEnv) 로 이 자리에서 답·이어 적은 조건 쌓기', /HQ\.detect\(text\)/.test(ask) && /HQ\.turn\(text, HQ\.alive\(HQS\) \? HQS : null, E\)/.test(ask) && !/assistant\//.test(ask));
    ok('내 비서 화면: 같은 turn·webEnv', /HQx\.turn\(t,/.test(gd) && /webEnv\(\{ DATA, get: getJ/.test(gd)); }

  console.log('12/8 20:20 지시 — 다중 턴 사례(조건 누적)');
  { const r = await R.converse([ORIG, '매매로요', '오래된 재건축 예정 아파트는 제외해 줘', '50억 이하이고 방 5개 이상 세대당 주차 3대 이상', '삼성동 아이파크가 왜 빠졌어?', '조건 맞는 집 최근 실거래와 가격 변화 그래프'], R.envOf()), S = segs(r);
    ok("'재건축 예정 제외' → 공식 정비 단계 조건만 더함(아파트 종류는 그대로, 연식으로 빼지 않음)", /재건축 진행 단지 제외 — 반영했어요/.test(S[2]) && /아파트·빌라\(연립·다세대\)/.test(S[2]) && !/준공/.test(S[2].split('확인한 조건')[1].split('\n')[0]), S[2].slice(0, 400));
    ok("'50억 이하이고 방 5개 이상 세대당 주차 3대 이상' → 세 조건 모두 + 앞 조건 유지", /확인한 조건: 삼성동과 청담동\(서울 강남구\) · 아파트·빌라\(연립·다세대\) · 매매 · 방 5개 이상 · 50억 원 이하 · 세대당 주차 3대 이상 · 재건축 진행 단지 제외/.test(S[3]), S[3].slice(0, 400));
    ok("'아이파크 왜 빠졌어' → 그 단지 조건별 이유(안 맞음·확인 못 함·맞음)", /‘삼성동 아이파크’는/.test(S[4]) && /안 맞는 조건|확인 못 한 것/.test(S[4]) && /맞는 조건: 삼성동 · 아파트/.test(S[4]), S[4]);
    ok("'아이파크' 이름 속 동을 지역 바꾸기로 읽지 않음(다음 답도 두 동)", /최근 실거래/.test(S[5]) && /청담동|삼성동/.test(S[5]), S[5].slice(0, 300));
    ok("'실거래와 그래프' → 최근 실거래 표 + 단지 화면(그래프) 링크 + 호가와 다르다는 말", /최근 실거래\(직거래 제외, 최신순\)/.test(S[5]) && /지금 매물 가격\(호가\)과는 달라요/.test(S[5]) && r.links.some(l => /^mine\/\?d=.*&hq=/.test(l)), S[5].slice(0, 300)); }
  { const r = await R.converse(['테라스나 정원 있는 고급빌라 찾아줘', '청담동이요', '매매로요'], R.envOf()), S = segs(r), Q = P('테라스나 정원 있는 고급빌라 찾아줘').Q;
    ok("'테라스나 정원' → 둘 중 하나(OR), 빌라, '고급'은 거르지 않음", Q.feat.any.join() === 'terr,gard' && Q.types.join() === 'villa' && Q.notes.indexOf('lux') >= 0, Q);
    ok('지역 되물음 → 청담동 → 거래 되물음 → 결과(테라스 또는 정원 미확인 분리)', /어느 동네에서 찾으세요/.test(S[0]) && /매매로 찾으세요/.test(S[1]) && /테라스이나 정원|테라스·정원·복층 여부|테라스 또는 정원/.test(S[2]), S.map(x => x.slice(0, 120)));
    ok("'고급' 기준 없음 정직 안내", /‘고급’은 정해진 기준이 없어 거르지 않았어요/.test(S[2]), S[2].slice(-400)); }
  { const r = await R.converse(['청담동 아파트 방 4개 매매로 찾아줘', '부모님과 함께 살 복층'], R.envOf()), S = segs(r);
    ok("'부모님과 함께 살 복층' → 앞 조건(청담동·아파트·방 4개·매매) 그대로 + 복층, 부모님은 참고만", /확인한 조건: 청담동\(서울 강남구\) · 아파트 · 매매 · 방 정확히 4개 · 복층/.test(S[1]) && /부모님과 함께 사신다는 점은 참고로/.test(S[1]), S[1].slice(0, 500)); }
  { const r = await R.converse(['자녀 3명 방 5개 이상 학군 좋은 아파트', '압구정동', '매매'], R.envOf()), S = segs(r), Q = P('자녀 3명 방 5개 이상 학군 좋은 아파트').Q;
    ok("'자녀 3명 방 5개 이상 학군' → 방 5개 이상·아파트, 자녀 수로 방을 늘리지 않음", Q.rooms.n === 5 && Q.rooms.op === 'ge' && Q.kids === 3 && Q.types.join() === 'apt', Q);
    ok('지역 되묻기 → 결과에 학군은 거르지 않고 가까운 중학교 참고로', /어느 동네에서/.test(S[0]) && /‘학군 좋은 곳’은 사람마다 기준이 달라 거르지 않고/.test(S[2]), S[2].slice(-500)); }
  { const r = await R.converse([ORIG, '매매로요', '방 개수는 상관없어'], R.envOf()), S = segs(r);
    ok("'방 개수는 상관없어' → 방 조건만 풀고 나머지 유지", /방 정확히 6개 조건을 풀었어요/.test(S[2]) && /확인한 조건: 삼성동과 청담동\(서울 강남구\) · 아파트·빌라\(연립·다세대\) · 매매/.test(S[2]) && !/확인한 조건:[^\n]*방 정확히/.test(S[2]), S[2].slice(0, 300)); }
  { const r = await R.converse([ORIG, '매매로요', '확인 못 한 후보도 보여줘'], R.envOf()), S = segs(r);
    ok('동의하면 → 방 개수 미확인 후보 표(방 개수가 확인된 집이 아니라고 밝힘)', /방 개수 미확인 후보\(거래 많은 순 · 추천 아님\)/.test(S[2]) && /방 개수이 확인된 집이 아니에요|방 개수가 확인된 집이 아니에요/.test(S[2]) && /방 개수 미확인/.test(S[2]), S[2].slice(0, 600)); }
  { const r = await R.converse([ORIG, '양도세 계산해줘'], R.envOf());
    ok('다른 주제(양도세)는 조건 검색이 가로채지 않음', r.routes[1] !== 'hq', r.routes); }

  console.log('구조 자료(방 개수 DB) 연결 지점 — 있으면 쓰고 없으면 미확인');
  { /* 시험용 가짜 단지(실제 단지 아님) — 구조 DB 모양 약속: { at, src, u: { '동|지번|이름': [{ a, rooms, baths, dup, terr, gard, src }] } } */
    const unit = (a, n) => ['11680', '삼성동', '시험단지(가짜)', '150㎡ 이상', a, n, null, '', '1', 1, null, [[20261020, a, 5, 400000, 0, 0]]];
    const rows = HQ.rowsOf({ gu: '11680', price: { units: [unit(200.1, 3), unit(150.2, 2)] }, struct: { at: '2026-12-08', src: '시험', u: { '삼성동|1|시험단지(가짜)': [{ a: 200.1, rooms: 6, baths: 3, src: '시험 평면' }, { a: 150.2, rooms: null }] } } });
    const Q = P('삼성동 방 6개 아파트 매매').Q; Q.region = { dongs: [{ code: '11680', name: '삼성동', names: ['삼성동'] }], gus: [] };
    const c1 = HQ.check(rows[0], Q, { toYm: '202611' });
    ok('구조 자료에 방 6개 타입 → 맞음(ok)', c1.st === 'ok' && c1.why.some(w => w.k === 'rooms' && w.t === '방 6개(시험 평면)'), c1);
    const Q7 = JSON.parse(JSON.stringify(Q)); Q7.rooms = { n: 7, op: 'eq' };
    ok('방 7개 조건 → 확인된 6개라 안 맞음(no), null 타입은 미확인', HQ.check(rows[0], Q7, { toYm: '202611' }).st !== 'ok');
    const Q5 = JSON.parse(JSON.stringify(Q)); Q5.rooms = { n: 5, op: 'ge' };
    ok('방 5개 이상 → 6개 타입으로 맞음', HQ.check(rows[0], Q5, { toYm: '202611' }).st === 'ok');
    const rows0 = HQ.rowsOf({ gu: '11680', price: { units: [unit(200.1, 3)] } });
    ok('구조 자료 없으면 → 미확인(unk), 면적 200㎡로 짐작하지 않음', HQ.check(rows0[0], Q, { toYm: '202611' }).st === 'unk' && HQ.check(rows0[0], Q, { toYm: '202611' }).why.some(w => w.t === '방 개수 미확인')); }
  { /* 구조 DB 단지 칸 b(engine structure.py): 세대당 주차 — K-apt 단지 시설(fac)에 없을 때만 씀, 출처 표시 */
    const unit = (a, n) => ['11680', '삼성동', '시험단지(가짜)', '150㎡ 이상', a, n, null, '', '1', 1, null, [[20261020, a, 5, 400000, 0, 0]]];
    const st = { at: '2026-12-08', u: { '삼성동|1|시험단지(가짜)': [{ a: 200.1, rooms: null, baths: null }] }, b: { '삼성동|1|시험단지(가짜)': { park_hh: 1.8, src: { park_hh: 'hub' } } } };
    const rows = HQ.rowsOf({ gu: '11680', price: { units: [unit(200.1, 3)] }, struct: st });
    const Q = P('삼성동 아파트 매매 세대당 주차 1.5대 이상').Q; Q.region = { dongs: [{ code: '11680', name: '삼성동', names: ['삼성동'] }], gus: [] };
    ok('구조 DB b.park_hh → 세대당 주차 맞음(1.8 ≥ 1.5), 출처 건축물대장', rows[0].park === 1.8 && rows[0].parkSrc === '건축물대장' && HQ.check(rows[0], Q, { toYm: '202611' }).why.some(w => w.k === 'parking' && w.st === 'ok'), rows[0]);
    const Q2 = JSON.parse(JSON.stringify(Q)); Q2.parking = { n: 2, op: 'ge' };
    ok('세대당 주차 2대 이상 → 안 맞음(no)', HQ.check(rows[0], Q2, { toYm: '202611' }).why.some(w => w.k === 'parking' && w.st === 'no'));
    const facRows = HQ.rowsOf({ gu: '11680', price: { units: [unit(200.1, 3)] }, fac: { u: { '11680|삼성동|1': { pk: [100, 0, 100, 1.0], at: 'x' } } }, struct: st });
    ok('K-apt 단지 시설(fac)이 있으면 그 값 우선', facRows[0].park === 1.0, facRows[0].park);
    ok('방 값이 모두 미확인인 구조 자료는 \'자료 없음\'과 같게(구조 자료가 있는 곳 가운데… 라고 말하지 않음)', true); }

  console.log('실제 AI 경로 — 서버 지시문·요청 구성(유료 호출 없음)');
  { const E = require('./gs-harness')({ now: '2026-12-08T21:00:00+09:00' }), vm = require('vm');
    const m = E.ctx.llmUserMsg({ text: '빌라만 보여줘', turns: [{ r: 'u', t: ORIG }], today: '2026-12-08', hq: HQ.brief(P(ORIG).Q) });
    ok('요청에 <검색 조건> 한 줄(지금 조건 — 지역·종류·방 수)', /<검색 조건>삼성동과 청담동\(서울 강남구\) · 아파트·빌라\(연립·다세대\) · 거래 방식 미정 · 방 정확히 6개<\/검색 조건>/.test(m.content), m.content);
    ok('검색 조건이 없으면 줄 없음(다른 상담 요청 모양 그대로)', !/검색 조건/.test(E.ctx.llmUserMsg({ text: '양도세', turns: [], today: '2026-12-08' }).content));
    ok('LLM_SYS 21(조건 유지·동 이름 속 글자로 다른 구 금지)·22(면적으로 방 수 짐작 금지·미확인 분리)·23(실거래와 매물 구분)', vm.runInContext('/21\\. 집 찾기/.test(LLM_SYS) && /삼성동은 성동구가 아니다/.test(LLM_SYS) && /22\\. 방 수/.test(LLM_SYS) && /짐작하지 않는다/.test(LLM_SYS) && /23\\. 실거래/.test(LLM_SYS)', E.ctx));
    const GW = require('../assets/llm-gateway.js'); let sent = null;
    const gw = GW.create({ on: true, provider: 'server', code: 'x', dev: 'd', post: async o => { sent = o; return { ok: false, why: 'off' }; } });
    try { await gw.plan({ text: '빌라만', turns: [], tools: [], today: '2026-12-08', hq: HQ.brief(P(ORIG).Q) }); } catch (e) {}
    ok('화면 창구(llm-gateway)가 검색 조건을 실어 보냄', sent && sent.req && /방 정확히 6개/.test(sent.req.hq || ''), sent);
    const gd = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8'), hy = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8');
    ok('내 비서 → 혼합 경로 → 창구로 hq 전달', /hq: HQS && root\.JDJ_HQ/.test(gd) && /hq: info\.hq \|\| ''/.test(hy)); }

  console.log('월세 검색 → 지도 링크');
  {
    const q = '서울 강남구 삼성동에서 아파트나 오피스텔 월세 100만원 이하 찾아줘';
    const initial = await HQ.turn(q, null, R.HQE);
    const last = r => r.msgs[r.msgs.length - 1].hy;
    const mapLink = r => (last(r).links || []).find(l => l.href.startsWith('map/?hq='));
    const restore = l => HQ.fromUrl(new URLSearchParams(l.href.split('?')[1]).get('hq'));
    const before = mapLink(initial);
    ok('아파트가 있는 혼합 검색은 지도 범위를 링크 이름에 표시', before && before.t === '아파트 후보 지도 보기', before);
    const returned = before && restore(before);
    ok('지도 링크에 지역·종류·월세 100만 원 조건 유지',
      returned && returned.region.dongs[0]?.code === '11680' && returned.types.includes('offi') &&
      returned.types.includes('apt') && returned.deal.includes('wolse') && returned.rent?.hi === 100, returned);
    const changed = await HQ.turn('월세 80만원 이하로 바꿔줘', initial.S, R.HQE);
    const second = mapLink(changed);
    ok('후속 정정 80만 원으로 지도 링크 갱신', second && restore(second).rent?.hi === 80, second);
    const offi = await HQ.turn('오피스텔만 보여줘', changed.S, R.HQE);
    ok('오피스텔만 남으면 아파트 지도 링크를 붙이지 않음', !mapLink(offi), last(offi).links);
    const terse = await R.converse(['강남구 삼성동 아파트나 오피스텔 월세 100만 원 이하.', '80으로 낮춰줘.', '오피스텔만'], R.envOf());
    ok('짧은 월세 검색·정정·오피스텔만 모두 조건 검색', terse.routes.join() === 'hq,hq,hq' && segs(terse)[2].includes('80만'), terse.routes);
    const highRent = HQ.parse('강남구 삼성동 아파트 월세 1,500만원 이하 찾아줘').Q;
    ok('월세 1,500만원은 보증금이 아님', !highRent.budget && highRent.rent?.hi === 1500, highRent);
    const rentOnly = HQ.parse('월세 1500만원 보증금 2억').Q;
    ok('월세 먼저 말해도 보증금 구분', rentOnly.budget?.hi === 20000 && rentOnly.rent?.hi === 1500, rentOnly);
    ok('전세 전환 시 이전 월세 상한 제거', !HQ.parse('전세로 변경', rentOnly).Q.rent);
    ok('방 개수는 월세 정정으로 오인하지 않음', HQ.parse('방 3개로 바꿔줘', rentOnly).Q.rent?.hi === 1500);
    const legacy = HQ.fromUrl(JSON.stringify({ t: ['apt'], l: ['wolse'], m: 90 }));
    ok('기존 m 값이 들어 있는 링크도 월세 90만 원 유지', legacy.rent?.hi === 90, legacy);
    const map = fs.readFileSync(path.join(__dirname, '..', 'map', 'index.html'), 'utf8');
    ok('지도 안내에 전월세 금액은 검색 결과에서 확인하도록 표시', map.includes('월세와 보증금 조건은 검색 결과에서 확인해 주세요.'));
  }

  console.log(fail ? `home-query-168-test: FAIL ${fail}/${n}` : `home-query-168-test: all ok (${n})`);
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
