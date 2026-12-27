/* 지번·도로명 주소 시세(대표 2026-12-21 20:37 '심각하다') 시험 — node tools/asst-parcel-test.js
   ① 주소 알아보기(지번·산·도로명·동호수·금액 말 구분) ② 상가 건물: 필지·건물 표, 같은 읍면 실거래(실제 공개 자료 줄), 세 방법 추정, 수익률표, 끝 질문
   ③ 앞 대화 세금 숫자(매입가 12억·매도가 30억)를 끌어오지 않음 · 세금 카드(미리 계산)가 끼지 않음 · AI 에 지번을 보내지 않음
   ④ AI 꺼짐도 같은 표 ⑤ '월세 200만' 이어 묻기 ⑥ 아파트 → 단지 이름 시세로 ⑦ 건물 없는 임야 → 지목별 표·면적 묻기
   ⑧ 서버 v192 landAddr full=1 — 건축물대장 표제부·부속 지번·용도지역·층별(fetchAll), 브이월드 막힘 10분 기억, 국가공간정보 대체.
   지번은 모두 가짜(실제 고객 주소 아님). 실거래 줄은 공개 자료(tx/bldg·land 12770, 지번 가림 그대로). 바깥 서버에 접속하지 않음. */
'use strict';
const assert = require('assert');
const vm = require('vm');
const AP = require('../assets/asst-parcel.js');
const HY = require('../assets/assistant-hybrid.js');
const L = require('../assets/trade-list.js');
const FX = require('./parcel-1221-fixture.json');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

/* ① 주소 알아보기 */
const W = q => (AP.want(q) || {}).addr || null;
ok(W('장흥군 회진면 회진리 123-4번지 시세 알려줘') === '장흥군 회진면 회진리 123-4', '지번 + 번지 + 시세');
ok(W('서울 강남구 대치동 316') === '서울 강남구 대치동 316', '주소만 적어도');
ok(W('강원 홍천군 서석면 수하리 산 12 임야 시세') === '강원 홍천군 서석면 수하리 산 12', '산 번지');
ok(AP.want('장흥군 회진면 회진로 400-1 얼마야').kind === 'road', '도로명 주소');
ok(W('강남구 대치동 101동 1203호 시세') === null, '동·호수는 주소 아님');
ok(W('대치동 3억이면?') === null && W('평가 3점') === null && W('금리 4% 이동 3번') === null && W('은마 34평 얼마') === null, '금액·평형·흔한 말은 주소 아님');
ok(W('장흥군 회진리 123-4 양도세') === null, '세금만 묻는 말은 기존 세금 경로');
ok(W('공시가격 1,800,000,000원짜리 1주택 종부세 계산해 주세요') === null && W('10억짜리 2채') === null && W('회진리 100 시세') === null, "'원짜리 1주택'·읍면 없는 리 한 단어는 주소 아님");

/* 가짜 공적 자료(서버 v192 모양) — 숫자·지번은 가짜 */
const J0 = { ok: true, v: 192, label: '전남광주통합특별시 장흥군 회진면 회진리 123-4', road: '전남광주통합특별시 장흥군 회진면 회진로 400-1', many: false, asOf: '2026-12-21', stored: [],
  bld: { n: 1, use: '제1종근린생활시설', struct: '철근콘크리트구조', area: 470.5, year: 1991, floors: 2, under: null },
  bx: { n: 1, tot: 470.5, plat: 520, park: 2, main: { use: '제1종근린생활시설', struct: '철근콘크리트구조', area: 470.5, year: 1991, day: '1991-05-02', floors: 2, under: null, name: '', bc: 45.2, vl: 90.4 },
    atch: [{ san: 0, bun: 125, ji: 2, same: true, pnu: '1277038025101250002', area: 50, jimok: '대' }], zones: [['계획관리지역', '지역']], floors: [['지상', 1, '소매점', 260.1], ['지상', 2, '사무소', 210.4]] },
  feat: { year: '2026', area: 470, jimok: '대', zone: '계획관리지역' }, price: [['2026', 120000]],
  stdval: { per: 300000, total: 141150000, f: { base: 860000, struct: 1, use: 1.12, loc: 0.84, rest: 0.235, age: 35 }, year: 2026 },
  bjd: '1277038025', sgg: '12770', emd: '회진면', ri: '회진리', miss: [] };
const rowsOf = k => (FX[k] || []).map(t => { const r = L.txRow(k, t); r.date = String(r.date); return r; }).sort((a, b) => b.date.localeCompare(a.date));
const asked = [];
const E = { today: '2026-12-21', landAddrFull: async addr => { asked.push(addr); return /123-4|회진로/.test(addr) ? JSON.parse(JSON.stringify(J0)) : { ok: false, err: 'notfound' }; },
  parcelTx: async (kind, code) => code === '12770' ? rowsOf(kind) : null };

(async () => {
  /* ② 상가 건물 */
  const B = await AP.build('장흥군 회진면 회진리 123-4번지 시세 알려줘', E);
  const hy = B.msgs[0].hy, T = hy.tradeTables, all = JSON.stringify(hy);
  ok(asked[0] === '장흥군 회진면 회진리 123-4', '서버에는 고객이 말한 주소만');
  ok(B.kind === 'bldg' && T.length === 3 && !T.some(t => /임대료/.test(t.cap)), '표 3개(필지·건물 / 비교 거래 / 추정) — 임대료를 말하지 않으면 수익률 표를 지어내지 않음(대표 12/26 22:33)');
  const info = T[0].rows.map(r => r.join(':')).join(' | ');
  ok(/도로명 주소:장흥군 회진면 회진로 400-1/.test(info) && /대지면적:520㎡\(157\.3평\) — 본 필지 470㎡ \+ 부속 필지 50㎡/.test(info), '도로명 주소·대지면적(본 필지 + 부속 필지)');
  ok(/부속 필지:125-2번지 50㎡/.test(info) && /지목·용도지역:대 · 계획관리지역/.test(info) && /사용승인:1991\.05\.02 \(35년 지남\)/.test(info), '부속 필지·용도지역·사용승인일·경과연수');
  ok(/주차:2대/.test(info) && /층별 용도:1층 소매점 260\.1㎡ · 2층 사무소 210\.4㎡/.test(info) && /개별공시지가\(2026년\):3\.3㎡당 40만 원\(공시지가 ㎡당 120,000원, 공식 고시값\) → 대지 합계 약 6,240만 원/.test(info), '주차·층별 용도·공시지가 합계');
  const cp = T[1];
  ok(/^같은 회진면·같은 용도지역\(계획관리\) 상업·업무용 건물\(통건물\) 최근 2년 실거래 4건\(2025\.03\.12~2026\.07\.22 계약\) — 최근 1년 거래가 모자라 2년 안 실제 거래 사례\(시세 중간값 아님/.test(cp.cap), '비교 거래: 최근 1년 2건뿐 → 2년으로 넓힘(사례 표시), 실제 첫·마지막 계약일');
  ok(/최근 1년 거래가 모자라 2년 안 실제 거래 사례 4건/.test(hy.t) && /사례로 계산한 참고 범위는/.test(hy.t) && !/3년/.test(JSON.stringify(B.msgs)) && /참고 범위/.test(T[2].cap) && /중간값 없음/.test(JSON.stringify(B.pre)), '대표 12/21 21:30: 2년은 사례·참고 범위로만(시세·중간값이라 하지 않음), 3년 넓힘 없음');
  const r0226 = cp.rows.find(r => r[0] === '2026.02.26');
  ok(r0226 && r0226[5] === '1억 2,000만 원 (직거래)' && r0226[3] === '175㎡(52.9평)' && r0226[4] === '179.3㎡(54.2평)' && r0226[6] === '227만 원', '공개 원자료 그대로: 2026.02.26 1억 2,000만 원(직거래 표시)·대지 3.3㎡당 227만 원');
  ok(cp.rows.some(r => r[0] === '2025.03.12' && r[5] === '1억 1,500만 원 (직거래)' && r[6] === '235만 원'), '2025.03.12 1억 1,500만 원·3.3㎡당 235만 원');
  ok(!cp.rows.some(r => r[0] === '2023.02.28' || r[0] === '2024.05.29'), '넓힌 기간 밖 거래는 뺌');
  const es = T[2].rows.map(r => r.join(':')).join(' | ');
  ok(T[2].rows.length === 4 && /주변 건물 대지 3\.3㎡당 가격 적용/.test(es) && /주변 건물 연면적 3\.3㎡당 가격 적용/.test(es) && /땅값과 건물값 나눠 더하기/.test(es) && /종합 판단:세 방법 가운데 값 기준:약 .+ 전후/.test(es), '세 방법 + 종합 판단');
  ok(B.est.mid > 10000 && B.est.mid < 100000 && B.est.lo <= B.est.mid && B.est.mid <= B.est.hi, '종합 판단이 범위 안');
  { const B2 = await AP.build('장흥군 회진면 회진리 123-4번지 시세 알려줘', E, { rents: [200, 300] }), T2 = B2.msgs[0].hy.tradeTables, Y = T2.find(t => /임대료/.test(t.cap));
    ok(Y && /월 임대료/.test(Y.head[0]) && Y.rows.length === 2 && Y.rows[0][0] === '월 200만 원' && Y.rows.every(r => r.length === 4), '말한 임대료가 있을 때만 수익률표(5·6·7%)'); }
  ok(AP.yieldRows({ mid: 6363000000 }).length === 0 && AP.yieldRows({ mid: 50000 }, [0, -1]).length === 0, '근거 없는 임대료(추정값 × 6%)로 줄을 만들지 않음');
  ok(/공공업무시설/.test(AP.hardEst({ use: '업무시설', useEtc: '공공업무시설' }, 93079, [])) && /학교|교육연구/.test(AP.hardEst({ use: '교육연구시설', useEtc: '' }, 5000, [])) && /아주 큰 건물/.test(AP.hardEst({ use: '업무시설', useEtc: '사무소' }, 45000, [])) && AP.hardEst({ use: '제2종근린생활시설', useEtc: '사무소' }, 800, []) === '', '추정 어려운 건물: 공공청사·학교·아주 큰 건물 / 보통 상가는 아님');
  ok(AP.zoneTidy('일반상업지역, 지정되지않음') === '일반상업지역' && AP.zoneTidy('제2종일반주거지역, 방화지구') === '제2종일반주거지역 · 방화지구', '용도지역 칸: 지정되지않음 빼기');
  { const J1 = JSON.parse(JSON.stringify(J0)); J1.bx = Object.assign({}, J1.bx, { main: Object.assign({}, (J1.bx || {}).main || J1.bld || {}, { use: '업무시설', useEtc: '공공업무시설' }) }); if (J1.bld) J1.bld = Object.assign({}, J1.bld, { use: '업무시설', useEtc: '공공업무시설' });
    const E3 = Object.assign({}, E, { landAddrFull: async () => JSON.parse(JSON.stringify(J1)) }), B3 = await AP.build('장흥군 회진면 회진리 123-4번지 시세 알려줘', E3), h3 = B3.msgs[0].hy;
    ok(h3.hard && /추정하기 어려워요/.test(h3.t) && !h3.tradeTables.some(t => /추정|임대료/.test(t.cap)) && !B3.est, '공공청사: 시세 추정·수익률 표 없이 까닭을 말함', h3.t.slice(0, 200)); }
  ok(/약 .+ 전후/.test(hy.t) && /[?]$/.test(hy.t.trim()) && hy.t.split('\n\n').pop().length <= 80, '정해진 문장: 종합 판단 + 끝에 질문 하나(80자 안)');
  ok(!/12억|30억|양도세/.test(all), '앞 대화 숫자·세금 말 없음');
  ok(!/(헤이집|밸류맵|디스코|부동산플래닛|네이버|직방|다방|실시간)/.test(all), '다른 서비스 이름·실시간 말 없음');
  ok(hy.links && /^trades\/\?k=bldg&g=12770&d=%ED%9A%8C%EC%A7%84%EB%A9%B4&from=20241221$/.test(hy.links[0].href), '거래 더 보기 링크');
  ok(hy.links.some(l => l.href === 'https://www.eum.go.kr/' && /토지이음/.test(l.t)) && hy.links.some(l => /kras\.go\.kr/.test(l.href)) && !/pnu=|\d{19}/.test(JSON.stringify(hy)), '답 칸: 공식 열람(토지이음·일사편리) 첫 화면 — 대화 기록에 필지 고유번호 없음');
  { const ol = AP.officialLinks('1277038025101230004'); ok(ol[0].href === 'https://www.eum.go.kr/web/ar/lu/luLandDet.jsp?pnu=1277038025101230004&mode=search&isNoScr=script&selGbn=umd' && /이 필지/.test(ol[0].t) && /kras\.go\.kr:444/.test(ol[1].href) && AP.officialLinks('')[0].href === 'https://www.eum.go.kr/', '필지 상세: 토지이음 그 필지 바로 열기(화면에서만)'); }
  const preS = JSON.stringify(B.pre), stS = JSON.stringify(Object.assign({}, B.st, { at: 0 })); /* 대화 시각(at)은 숫자 검사에서 제외 — 시각에 '123'이 우연히 들어가면 실패하던 문제(12/24) */
  ok(!/123-4|125-2|400-1|회진로/.test(preS) && /번지 가림/.test(preS) && preS.length < 3600, 'AI 근거 묶음에 지번·도로명 번호 없음(3,600자 안)');
  const bd = B.pre.r.value;
  ok(B.pre.bundle === 1 && bd.대상.대지_m2 === 520 && bd.대상.건물.경과_년 === 35 && bd.인근_유사_거래.가장_최근.length === 4 && bd.인근_유사_거래.가장_최근.some(x => x.계약일 === '2026.02.26' && x.금액 === 12000 && x.구분 === '직거래') && /이 필지 거래 아님/.test(bd.인근_유사_거래.구분), '근거 묶음: 대상·인근 거래(구분·단위·출처)·실제 값');
  ok(bd.누락_한계.some(x => /같은 지번의 과거 거래/.test(x)) && /미래 예측 아님/.test(bd.집예보_추정.성격) && /공시지가/.test(JSON.stringify(bd.공시지가)), '근거 묶음: 누락·한계·예측 아님·공시지가(시세 아님)');
  ok(!/123|회진리|회진로/.test(stS) && B.st.mid === B.est.mid, '대화 상태에는 숫자·읍면만');

  /* ③ 혼합 비서: AI 켜짐 — 앞 대화 세금 숫자를 보내지 않고 표를 근거로 */
  const reqs = [], tout = [];
  const gw = { cfg: { on: true, provider: 'server' }, state: { srvLive: true }, adapter: () => ({ ready: () => true }), plan: async () => ({ ok: false }),
    chat: async (req, run) => { reqs.push(req); const ma = { addr: '장흥군 회진면 회진리 ○번지' }, x = await run('parcel_info', ma); tout.push(JSON.stringify({ value: x.value, basis: x.basis, asOf: x.asOf })); return { ok: true, text: `회진면 같은 용도지역 건물 거래와 비교하면 지금 시세는 ${AP.won(B.est.mid)} 전후로 추정돼요. 대지가 넓고 건물이 오래된 점을 함께 보셔야 해요. 표에서 방법별 범위를 확인해 보세요.${x && x.ok ? '' : ' (근거 없음)'}`, won: 3, model: 'm', rounds: 2, results: [{ tool: 'parcel_info', args: ma, r: x }] }; } };
  const TL = require('../assets/assistant-tools.js');
  const E2 = Object.assign({}, E, { T: {}, A: null, L: { R: { groupOf: () => 'local' } } });
  const H = HY.create({ gw, E: E2 });
  const turns = [{ r: 'u', t: '땅 매입가 12억 매도가 30억이면 양도세 얼마야' }, { r: 'b', t: '양도세는 약 5억 원이에요' }];
  const R = await H.handle('장흥군 회진면 회진리 123-4번지 시세 알려줘', null, { first: 1, live: true, turns, users: turns.filter(x => x.r === 'u').map(x => x.t) });
  ok(reqs.length === 1 && reqs[0].known === '' && reqs[0].ctab === '' && reqs[0].pre.length === 0, 'AI 켜짐(대표 12/21 22:53): 규칙 미리 계산 카드 없이 AI 가 직접 이해 — 기억한 금액 조건표는 안 보냄');
  ok(asked.slice(-1)[0] === '장흥군 회진면 회진리 123-4' && tout.length === 1 && !/123-4|125-2|400-1|회진로/.test(tout[0]) && /인근_유사_거래/.test(tout[0]), 'AI 가 가린 주소로 도구를 불러도 이 기기에서 원래 주소로 조회, AI 에 가는 결과는 지번 없는 근거 묶음');
  const m0 = R.msgs[0].hy;
  ok(R.msgs.length === 1 && m0.tradeTables.length === 3 && /전후로 추정돼요/.test(m0.t) && /[?]$/.test(m0.t.trim()) && R.trace.live === true, 'AI 문장 + 같은 표 + 끝 질문');
  ok(!R.msgs.some(m => m.hy && m.hy.kind === 'card'), '세금 카드가 먼저 끼지 않음');
  ok(R.hst && R.hst.goal === 'parcel' && R.trace.tools.indexOf('parcel_info') >= 0, '대화 상태: 주소 시세(AI 가 부른 도구)');
  /* ④ AI 꺼짐 — 같은 표, 정해진 문장 */
  reqs.length = 0;
  const R2 = await H.handle('장흥군 회진면 회진리 123-4 얼마야', null, { first: 1, live: false, turns });
  ok(reqs.length === 0 && R2.msgs[0].hy.tradeTables.length === 3 && /약 .+ 전후/.test(R2.msgs[0].hy.t) && R2.trace.live === false, 'AI 꺼짐: AI 부르지 않고 같은 표');
  /* AI 가 늦거나 실패해도 표·정해진 문장 */
  const gwBad = Object.assign({}, gw, { chat: async () => ({ ok: false, why: 'fail' }) });
  const R3 = await HY.create({ gw: gwBad, E: E2 }).handle('회진면 회진리 123-4 시세', null, { first: 1, live: true, turns: [] });
  ok(R3.msgs[0].hy.tradeTables.length === 3 && /약 .+ 전후/.test(R3.msgs[0].hy.t), 'AI 실패 → 정해진 문장으로');
  /* ⑤ 이어 묻기: 월세 */
  const F = await H.handle('월세 200만 원이에요', R.hst, { first: 1, live: false, turns: [] });
  ok(F && F.trace.parcel === 'follow' && F.msgs[0].hy.tbl.rows.length === 3 && /월세 200만 원이면 연 임대료 2,400만 원이라, 수익률 6%로 보면 약 4억 원/.test(F.msgs[0].hy.t), '월세 200만 → 수익률별 값(6% 4억 원)과 앞 추정 비교');
  const F2 = AP.follow('보증금 3천에 월세 250', R.hst);
  ok(F2 && /보증금 3,000만 원/.test(F2.msgs[0].hy.t) && F2.msgs[0].hy.tbl.rows[1][1] === '5억 3,000만 원', '보증금 더함(250만×12÷6% + 3,000만)');
  ok(AP.follow('월세 200만', Object.assign({}, R.hst, { at: Date.now() - 4 * 3600e3 })) === null, '3시간 지난 대화는 이어 받지 않음');
  /* 주소를 못 찾음 */
  const NF = await AP.build('장흥군 회진면 회진리 999-9 시세', E);
  ok(NF.fail === 'notfound' && /찾지 못했어요/.test(NF.msgs[0].hy.t) && !NF.msgs[0].hy.tradeTables, '주소를 못 찾으면 지어내지 않고 다시 묻기');
  /* ⑥ 아파트 → 단지 이름 시세 */
  const Eapt = Object.assign({}, E, { landAddrFull: async () => ({ ok: true, label: '서울 강남구 대치동 316', emd: '대치동', sgg: '11680', bx: { n: 28, tot: 200000, main: { use: '공동주택', name: '은마아파트', area: 9000, year: 1979 } } }) });
  const AA = await AP.build('서울 강남구 대치동 316 시세', Eapt);
  ok(AA.rewrite === '대치동 은마아파트 시세', '아파트 지번 → 단지 이름 시세 경로');
  ok((await AP.build('대치동 316번지 은마 공시가격 알려 주세요', Eapt)).rewrite === '대치동 은마 공시가격 알려 주세요' && (await AP.build('대치동 316 전세 시세', Eapt)).rewrite === '대치동 은마아파트 전세 시세', '바꿔 물을 때 묻는 말(공시가격·전세)은 그대로');
  ok((await AP.build('대치동 316번지 은마 공시가격 알려 주세요', { today: '2026-12-21', landAddrFull: async () => null })) === null, '창구 응답 없음 + 단지 이름 있음 → 기존 경로가 이어 받음');
  const RA = await HY.create({ gw, E: Object.assign({}, E2, Eapt) }).handle('서울 강남구 대치동 316 시세', null, { first: 1, live: false, turns: [] });
  ok(RA && RA.rewrite === '대치동 은마아파트 시세', '혼합 비서도 바꾼 말을 돌려줌(길잡이가 이어서)');
  const Eapt2 = Object.assign({}, E, { landAddrFull: async () => ({ ok: true, label: '서울 강남구 대치동 316', emd: '대치동', sgg: '11680', bx: { n: 31, tot: 500000, main: { use: '판매시설', name: '은마상가', area: 28000, year: 1979 }, apt: { name: '은마아파트', n: 28, hh: 4424 } } }) });
  ok((await AP.build('서울 강남구 대치동 316 시세', Eapt2)).rewrite === '대치동 은마아파트 시세', '가장 큰 동이 상가여도 아파트 동이 있으면 단지 시세로(운영 v192 대치동 316)');
  /* ⑦ 건물 없는 임야(면적·지목 자료 없음) */
  const Eland = Object.assign({}, E, { landAddrFull: async () => ({ ok: true, label: '전남광주통합특별시 장흥군 회진면 덕산리 산 1', emd: '회진면', sgg: '12770', asOf: '2026-12-21', miss: ['feat', 'price'] }),
    parcelTx: async (k, c) => c === '12770' && k === 'land' ? rowsOf('land').concat([{ date: '20260301', dong: '회진면', jibun: '산1**', sub: '임야', zone: '계획관리지역', area: 5000, amt: 2000, direct: 1, share: 0 }, { date: '20250301', dong: '회진면', jibun: '산2**', sub: '임야', zone: '계획관리지역', area: 8000, amt: 2400, direct: 1, share: 0 }]) : null });
  const LB = await AP.build('장흥군 회진면 덕산리 산 1 임야 시세', Eland);
  const lt = LB.msgs[0].hy.tradeTables;
  ok(LB.kind === 'land' && lt.some(x => /지목별 토지 3\.3㎡당 중간값/.test(x.cap) && x.rows.some(r => r[0] === '임야')), '임야: 지목별 3.3㎡당 중간값 표');
  ok(/지목·면적/.test(LB.msgs[0].hy.t) && /확인 못 함 — 부동산 공시가격 알리미/.test(JSON.stringify(lt[0])), '공시지가·면적이 없으면 확인 못 함 + 지목·면적 묻기');

  /* ⑦-2 ChatGPT 대조 시험(engine #464 7911858291): 같은 질문에 근거만 바꾸면 AI 가 받는 근거·결론이 실제로 달라져야 함 */
  const mkE = (fx, j) => ({ today: '2026-12-21', landAddrFull: async () => JSON.parse(JSON.stringify(j)), parcelTx: async (k, c) => c === '12770' ? fx(k) : null });
  const few = k => k === 'bldg' ? [3, 2, 1].map(i => ({ date: '2026' + String(i + 3).padStart(2, '0') + '01', dong: '회진면', jibun: '1**', sub: '제1종근린생활', zone: '계획관리', area: 100, land: 330, amt: 900 + i * 10, direct: 0, share: 0 })) : [];
  const many = k => k === 'bldg' ? [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ date: '2026' + String(i + 1).padStart(2, '0') + '10', dong: '회진면', jibun: '2**', sub: '제2종근린생활', zone: '계획관리', area: 300, land: 330, amt: 48000 + i * 100, direct: 1, share: 0 })) : [];
  const J2 = Object.assign(JSON.parse(JSON.stringify(J0)), { bx: Object.assign({}, J0.bx, { tot: 990, main: Object.assign({}, J0.bx.main, { area: 990 }) }) });
  const gws = [], gwC = Object.assign({}, gw, { chat: async (req, run) => { const x = await run('parcel_info', { addr: '회진리 ○번지' }); gws.push(JSON.stringify(x.value)); return { ok: true, text: '근거를 보고 비교해 보면 거래 사례 차이가 커서 결론이 달라져요. 대지와 연면적 기준을 함께 보셔야 해요. 한계도 함께 확인하세요.', won: 1, results: [{ tool: 'parcel_info', args: {}, r: x }] }; } });
  const qx = '장흥군 회진면 회진리 123-4 시세';
  const XA = await HY.create({ gw: gwC, E: Object.assign({}, E2, mkE(few, J0)) }).handle(qx, null, { first: 1, live: true, turns: [] });
  const XB = await HY.create({ gw: gwC, E: Object.assign({}, E2, mkE(many, J2)) }).handle(qx, null, { first: 1, live: true, turns: [] });
  ok(gws.length === 2 && gws[0] !== gws[1] && /"금액":900|"금액":910/.test(gws[0]) && /"금액":48/.test(gws[1]) && /"연면적_m2":470.5/.test(gws[0]) && /"연면적_m2":990/.test(gws[1]), '대조: 거래 3건·소액 vs 8건·고액, 연면적 470.5 vs 990 → AI 가 받는 근거가 다름');
  const tA = XA.msgs[0].hy.tradeTables[2].rows.slice(-1)[0][2], tB = XB.msgs[0].hy.tradeTables[2].rows.slice(-1)[0][2];
  ok(tA !== tB && /최근 1년 실거래 3건/.test(XA.msgs[0].hy.tradeTables[1].cap) && /최근 1년 실거래 8건/.test(XB.msgs[0].hy.tradeTables[1].cap), `대조: 종합 판단이 달라짐(${tA} vs ${tB})`);
  /* ⑦-4 공시 자료가 비면 새 서버(wk11 /vw/land)로 한 번 더 — 토지특성·공시지가 추이·토지이용계획 */
  { const Jv = Object.assign(JSON.parse(JSON.stringify(J0)), { pnu: '1277038025101230004' }); delete Jv.feat; delete Jv.price; const asks = [];
    const Bv = await AP.build('장흥군 회진면 회진리 123-4 시세', Object.assign({}, E, { landAddrFull: async () => JSON.parse(JSON.stringify(Jv)), vwLand: async p => { asks.push(p); return { ok: true, colo: 'ICN', feat: { area: 470, jimok: '대', zone: '계획관리지역', road: '소로한면', shape: '부정형' }, price: [['2024', 110000], ['2025', 115000], ['2026', 120000]], rules: [['계획관리지역', '포함']] }; } }));
    const iv = Bv.msgs[0].hy.tradeTables[0].rows.map(r => r.join(':')).join(' | ');
    ok(asks[0] === '1277038025101230004' && /도로 접면·모양:도로 소로한면 · 모양 부정형/.test(iv) && /공시지가 추이\(3\.3㎡당\):2024년 36만 원 → 2025년 38만 원 → 2026년 40만 원 \(9\.1%\)/.test(iv) && /토지이용계획:계획관리지역\(포함\)/.test(iv), '구글 서버에서 공시 자료가 비면 새 서버로 받아 도로 접면·공시지가 추이·토지이용계획까지');
    ok(/"공시지가":\{"단위":"원\/㎡","값":\["2024년 110000"/.test(JSON.stringify(Bv.pre)), '근거 묶음에도 공시지가 추이'); }
  /* ⑦-3 공용 지번 입력칸(parcel-search): 주소는 탭 안 sessionStorage 로만, 주소창(URL)에는 안 남김 */
  { const store = {}; globalThis.sessionStorage = { setItem: (k, v) => { store[k] = v; }, getItem: k => store[k] || null, removeItem: k => { delete store[k]; } };
    globalThis.location = { pathname: '/jangdaejang-calc/trades/', href: '' };
    const PS = require('../assets/parcel-search.js'); PS.go('장흥군 회진면 회진리 123-4');
    ok(store.jdj_parcel_q === '장흥군 회진면 회진리 123-4' && globalThis.location.href === '/jangdaejang-calc/parcel/' && !/123/.test(globalThis.location.href) && PS.take() === '장흥군 회진면 회진리 123-4', '공용 입력칸: 필지 상세로, 주소창에 지번 없음');
    const html = require('fs').readFileSync(__dirname + '/../parcel/index.html', 'utf8'), tr = require('fs').readFileSync(__dirname + '/../trades/index.html', 'utf8'), gd = require('fs').readFileSync(__dirname + '/../assets/guide.js', 'utf8');
    ok(/PS\.take\(\)/.test(html) && /PC\.get\(q, E\)/.test(html) && /AP\(\)\.build\(|A\.build\(label/.test(require('fs').readFileSync(__dirname + '/../assets/prop-core.js', 'utf8')) && !/location\.search/.test(html) && /jdj_asst_ask/.test(html), '필지 상세: 탭 안 주소로 같은 조회·추정, AI 분석은 탭 안 질문으로');
    ok(/parcel-search\.js/.test(tr) && /JDJ_PSEARCH\.mount/.test(tr) && /JDJ_PSEARCH\.go\(pw\.addr\)/.test(gd), '최근 실거래 화면·홈 검색창(길잡이)에 지번 찾기');
    const fs2 = require('fs'), pg = ['mine', 'oneroom', 'jeonse', 'bunyang', 'land', 'comm', 'villa', 'apt', 'stats'].filter(d => !/JDJ_PSEARCH\.auto\(\)/.test(fs2.readFileSync(__dirname + '/../' + d + '/index.html', 'utf8')));
    ok(pg.length === 0 && /JDJ_PSEARCH\.hook\(document\.getElementById\('q'\)\)/.test(fs2.readFileSync(__dirname + '/../map/index.html', 'utf8')), '모든 검색 화면(내 집·원룸·전월세·분양·토지·상가·건물·빌라·아파트·통계)에 칸, 지도는 검색칸이 주소를 알아봄 ' + pg.join(','));
    delete globalThis.location; delete globalThis.sessionStorage; }
  /* ⑧ 서버 v192 */
  const GH = require('./gs-harness');
  const calls = [];
  let vwFail = 0, noB = false;
  const S = GH({ cache: true, fetch(url) {
    calls.push(url);
    const send = (c, j) => ({ getResponseCode: () => c, getContentText: () => typeof j === 'string' ? j : JSON.stringify(j) });
    if (/dapi\.kakao\.com/.test(url)) return send(200, { documents: [{ address: { b_code: '1277038025', mountain_yn: 'N', main_address_no: noB ? '1' : '123', sub_address_no: noB ? '1' : '4', address_name: '전남광주통합특별시 장흥군 회진면 회진리 123-4' }, road_address: { address_name: '전남광주통합특별시 장흥군 회진면 회진로 400-1' } }] });
    if (/api\.vworld\.kr/.test(url)) { vwFail++; throw new Error('Address unavailable: ' + url); }
    if (/jangdaejang-timing/.test(url)) return send(404, '');
    const it = a => send(200, { response: { header: { resultCode: '00' }, body: { items: { item: a } } } });
    if (noB && /BldRgstHubService|1611000/.test(url)) return it([]);
    if (/getBrTitleInfo/.test(url)) return it([{ mainPurpsCdNm: '제1종근린생활시설', strctCdNm: '철근콘크리트구조', totArea: '470.5', useAprDay: '19910502', grndFlrCnt: '2', ugrndFlrCnt: '0', platArea: '520', archArea: '235', bcRat: '45.2', vlRat: '90.4', indrAutoUtcnt: '0', oudrAutoUtcnt: '2', bldNm: '', dongNm: '', mainAtchGbCdNm: '주건축물', ownrNm: '비밀' }]);
    if (/getBrAtchJibunInfo/.test(url)) return it([{ atchSigunguCd: '12770', atchBjdongCd: '38025', atchPlatGbCd: '0', atchBun: '0125', atchJi: '0002' }]);
    if (/getBrJijiguInfo/.test(url)) return it([{ jijiguGbCdNm: '지역', jijiguCdNm: '계획관리지역' }]);
    if (/getBrFlrOulnInfo/.test(url)) return it([{ flrGbCdNm: '지상', flrNo: '1', etcPurps: '소매점', area: '260.1' }, { flrGbCdNm: '지상', flrNo: '2', etcPurps: '사무소', area: '210.4' }]);
    if (/1611000\/nsdi\/LandCharacteristicsService/.test(url)) { const p = (url.match(/pnu=(\d{19})/) || [])[1]; return send(200, { landCharacteristicss: { field: [{ pnu: p, stdrYear: '2026', lndpclAr: p === '1277038025101250002' ? '50' : '470', lndcgrCodeNm: '대', prposArea1Nm: '계획관리지역', pblntfPclnd: '120000', lastUpdtDt: '2026-06-01' }], totalCount: '1' } }); }
    if (/1611000\/nsdi\/IndvdLandPriceService/.test(url)) return send(200, { indvdLandPrices: { field: [{ stdrYear: '2025', pblntfPclnd: '115000', lastUpdtDt: '2025-05-30' }, { stdrYear: '2026', pblntfPclnd: '120000', lastUpdtDt: '2026-05-29' }], totalCount: '2' } });
    if (/1611000\/nsdi\/LandUseService/.test(url)) return send(200, { landUses: { field: [{ prposAreaDstrcCodeNm: '계획관리지역', prposAreaDstrcCode: 'UQA310', cnflcAtNm: '포함' }], totalCount: '1' } });
    return send(404, {});
  } });
  S.props.DATA_GO_KR_KEY = 'DG-SECRET'; S.props.VWORLD_KEY = 'VW-SECRET'; S.props.KAKAO_REST_KEY = 'KK-SECRET';
  const g = JSON.parse(S.get({ action: 'landAddr', addr: '장흥군 회진면 회진리 123-4', full: '1' }).s);
  ok(g.ok !== false && g.v === 192 && g.bx && g.bx.plat === 520 && g.bx.tot === 470.5 && g.bx.main.day === '1991-05-02' && g.bx.park === 2 && g.bx.main.bc === 45.2, '서버: 표제부 전체 칸(대지면적·사용승인일·주차·건폐율)');
  ok(g.bx.atch.length === 1 && g.bx.atch[0].bun === 125 && g.bx.atch[0].area === 50 && g.bx.zones[0][0] === '계획관리지역' && g.bx.floors.length === 2, '서버: 부속 지번(면적은 국가공간정보)·용도지역·층별');
  ok(g.feat && +g.feat.area === 470 && g.price && g.price[g.price.length - 1][1] === 120000 && g.nsdi === 1 && /공공데이터포털/.test(g.src), '서버: 브이월드 막힘 → 국가공간정보로 공시지가·토지특성');
  ok(g.sgg === '12770' && g.bjd === '1277038025' && g.emd === '회진면' && g.ri === '회진리' && !g.energy, '서버: 시군구 코드·읍면·리, full 은 에너지 건너뜀');
  ok(!/비밀|ownrNm|SECRET/.test(JSON.stringify(g)), '서버: 소유자 칸·키 없음');
  ok(vwFail <= 2, '서버: 브이월드 막힘을 기억해 다시 부르지 않음(' + vwFail + '번)');
  ok(calls.filter(u => /BldRgstHubService/.test(u)).length === 4, '서버: 건축물대장 4가지를 한 번에');
  ok(vm.runInContext("JSON.stringify(Object.keys(API_CANDS))", S.ctx).indexOf('land_price') > 0, 'apiProbe 에 국가공간정보 활용신청 확인 칸');
  noB = true;
  const gN = JSON.parse(S.get({ action: 'landAddr', addr: '장흥군 회진면 회진리 1-1', full: '1' }).s);
  ok(gN.ok !== false && gN.noBld === 1 && gN.sgg === '12770' && gN.emd === '회진면', '서버 v194: 건물·토지 자료가 없어도 full 은 주소·시군구·읍면을 돌려줌(source_down 아님)');
  noB = false;
  const g0 = JSON.parse(S.get({ action: 'landAddr', addr: '장흥군 회진면 회진리 123-4' }).s);
  ok(g0.v === 113 && !g0.bx, '서버: full 없으면 예전 모양 그대로(parcel_info 도구)');
  console.log(`asst-parcel: ${n}개 통과`);
})().catch(e => { console.error(e); process.exit(1); });
