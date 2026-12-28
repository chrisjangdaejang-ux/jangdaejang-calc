/* 주말·오늘 전국 부동산 핫이슈 시험(대표 2026-12-07 08:05) — 실행: node tools/hotnews-test.js </dev/null
   묶기(같은 이슈) · 순위(언론사 수) · 날짜 창(72시간, 월요일은 주말 포함, 날짜 불확실 제외) · 종류·지역 · 설명(기사 문장 복사 아님)
   · 나와 관련된 이유(대출↔매수 계획, 세금↔내 집, 청약↔가점, 전세↔전세 만기, 지역↔관심 지역, 없으면 '전국 이슈') · 아침 소식 순서 · 알림 제목 · 반복 금지
   자료: 가상 기사 제목(시험용으로 만든 문장 — 실제 기사 아님). 개인 정보 없음 */
'use strict';
const NC = require('./news-collect.js'), A = require('../assets/assistant-core.js');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } }

const NOW = Date.parse('2026-12-07T08:00:00+09:00');   // 월요일 아침
const pd = s => new Date(Date.parse(s)).toUTCString();
const item = (t, src, at, u) => `<item><title>${t} - ${src}</title><link>${u || 'https://news.example.com/' + encodeURIComponent(src + t).slice(0, 40)}</link><pubDate>${at}</pubDate><source url="https://x">${src}</source></item>`;
const X = [
  /* 이슈 A: 대출 규제(4곳) */
  item('주담대 한도 축소… 스트레스 DSR 3단계 내년 확대 적용', '가일보', pd('2026-12-06T10:00:00+09:00')),
  item('스트레스 DSR 3단계 확대, 주담대 한도 더 줄어든다', '나경제', pd('2026-12-06T12:00:00+09:00')),
  item('"대출 한도 줄어든다" 스트레스 DSR 3단계 확대 적용', '다뉴스', pd('2026-12-06T15:00:00+09:00')),
  item('스트레스 DSR 3단계 확대 적용…주담대 한도 축소 불가피', '라방송', pd('2026-12-07T06:00:00+09:00')),
  /* 이슈 B: 송파 재건축(2곳) */
  item('송파 잠실 재건축 단지 정비계획 확정 고시', '가일보', pd('2026-12-05T20:00:00+09:00')),
  item('잠실 재건축 정비계획 확정 고시…송파 정비사업 속도', '마투데이', pd('2026-12-06T09:00:00+09:00')),
  /* 이슈 C: 전세(3곳) */
  item('서울 아파트 전세가격 상승세 지속… 세입자 부담 커져', '나경제', pd('2026-12-06T08:00:00+09:00')),
  item('서울 아파트 전세가격 상승세 계속, 세입자 부담 늘어', '바신문', pd('2026-12-06T11:00:00+09:00')),
  item('서울 전세가격 상승세 지속에 세입자 부담 커져', '사뉴스', pd('2026-12-07T07:00:00+09:00')),
  /* 이슈 D: 종부세(2곳) */
  item('올해 종부세 고지서 발송… 공시가격 올라 납부액 늘어', '다뉴스', pd('2026-12-05T21:00:00+09:00')),
  item('종부세 고지서 발송 시작, 공시가격 상승에 납부액 늘어', '아경제', pd('2026-12-06T07:00:00+09:00')),
  /* 이슈 E: 청약(1곳) */
  item('연말 수도권 아파트 청약 물량 쏟아진다', '자일보', pd('2026-12-06T13:00:00+09:00')),
  /* 같은 언론사 중복(같은 제목) — 한 번만 */
  item('연말 수도권 아파트 청약 물량 쏟아진다', '자일보', pd('2026-12-06T13:05:00+09:00')),
  /* 버림: 창 밖(5일 전) · 날짜 없음 · 미래 · 사진 기사 · 부동산과 무관 · 링크 없음(http) */
  item('스트레스 DSR 3단계 확대 적용 검토', '차뉴스', pd('2026-12-02T10:00:00+09:00')),
  item('잠실 재건축 정비계획 확정 고시 소식', '카뉴스', ''),
  item('스트레스 DSR 3단계 확대 적용 내일 발표', '타뉴스', pd('2026-12-08T10:00:00+09:00')),
  item('[포토] 잠실 재건축 단지 전경', '파뉴스', pd('2026-12-06T10:00:00+09:00')),
  item('프로야구 연말 시상식 열려', '하뉴스', pd('2026-12-06T10:00:00+09:00')),
  item('주담대 한도 축소 스트레스 DSR 3단계', '거뉴스', pd('2026-12-06T10:00:00+09:00'), 'http://insecure.example.com/a')
].join('\n');

const raw = NC.parseRss('<rss><channel>' + X + '</channel></rss>');
check('RSS 읽기: 제목 뒤 " - 언론사" 떼기', raw[0].t === '주담대 한도 축소… 스트레스 DSR 3단계 내년 확대 적용' && raw[0].src === '가일보', raw[0]);
const W = NC.windowOf(NOW);
check('월요일 창: 금요일 0시부터(주말 포함)', new Date(W.from).toISOString() === '2026-12-03T15:00:00.000Z', new Date(W.from).toISOString());
check('월요일 9시 실행도 금요일 오전 기사 포함', NC.windowOf(Date.parse('2026-12-07T09:00:00+09:00')).from <= Date.parse('2026-12-04T06:00:00+09:00'));
check('평일은 72시간 그대로', NC.windowOf(Date.parse('2026-12-09T09:00:00+09:00')).from === Date.parse('2026-12-06T09:00:00+09:00'));
check('행사: 선정·우수·표창·공모 제외', ['경기도, 전세사기 예방 우수 공인중개사 20명 선정', '국토부, 도시재생 공모 결과 발표', '구청 부동산 유공자 표창'].every(t => NC.RE_EVENT.test(t)) && !NC.RE_EVENT.test('스트레스 DSR 3단계 확대, 주담대 한도 더 줄어든다'));
check('화요일 창: 72시간', NC.windowOf(Date.parse('2026-12-08T08:00:00+09:00')).from === Date.parse('2026-12-05T08:00:00+09:00'));
const N = NC.build(raw, NOW);
const its = N.items;
check('이슈 5개(버릴 기사는 모두 빠짐)', its.length === 5, its.map(x => [x.t, x.n]));
check('순위 1: 대출 규제 이슈, 언론사 4곳', its[0].k === '대출' && its[0].n === 4, its[0]);
check('순위 2: 전세 이슈 3곳', its[1].k === '전세' && its[1].n === 3, its[1]);
check('같은 언론사 같은 제목은 한 번만(청약 1곳)', (its.find(x => x.k === '청약') || {}).n === 1);
check('창 밖·날짜 없음·미래·사진·무관·http 링크 기사는 묶음에도 안 들어감', its[0].n === 4 && !its.some(x => /포토|프로야구/.test(x.t)));
const B = its.find(x => x.k === '재건축');
check('재건축 이슈 묶음 2곳 + 지역 송파구', B && B.n === 2 && B.rg === '송파구', B);
check('전세 이슈 지역 서울', its[1].rg === '서울', its[1]);
check('종부세 → 세금', (its.find(x => /종부세/.test(x.t)) || {}).k === '세금');
check('청약 이슈 지역 수도권', (its.find(x => x.k === '청약') || {}).rg === '수도권');
check('설명(why)은 집예보 문장(기사 제목을 옮기지 않음)·요로 끝남', its.every(x => x.why && x.why.indexOf(x.t.slice(0, 10)) < 0 && /요\.$/.test(x.why)), its.map(x => x.why));
/* 대표 12/7 순위 품질: 같은 사건만 묶기 · 행사·시상·홍보 제외 · 전국 영향 큰 종류 가중 · 이슈마다 핵심 숫자·의미 한 줄 */
const Q = [
  item('경기 아파트 전세 매물 1년 새 33% 급감… 세입자 주거 불안 심화', '가일보', pd('2026-12-05T10:00:00+09:00')),
  item('경기 전세 매물 33% 급감, 세입자 불안 커져', '나경제', pd('2026-12-05T11:00:00+09:00')),
  item('서울 아파트 전세 갱신분 3만4천건 내년 만기…보증금 1.7억↑', '다뉴스', pd('2026-12-06T10:00:00+09:00')),
  item('인천 오피스텔 전세 사기 피해자 지원 확대', '라방송', pd('2026-12-06T10:00:00+09:00')),
  item('전세 대출 보증 비율 하향…세입자 이자 부담', '마투데이', pd('2026-12-06T12:00:00+09:00')),
  item('경기도, 전세사기 예방에 앞장선 공인중개사 20명 시상', '바신문', pd('2026-12-06T10:00:00+09:00')),
  item('시흥시, 재건축·재개발 정비사업 아카데미 남부권 전문과정 마무리', '사뉴스', pd('2026-12-06T10:00:00+09:00')),
  item('분양 가뭄 길어진 세종…새 아파트 귀해진 시장에 ‘세종스마트시티 엘 수자인’ 2,191가구 분양', '아경제', pd('2026-12-06T10:00:00+09:00')),
  item('분양 가뭄 세종 ‘세종스마트시티 엘 수자인’ 2191가구 분양', '자일보', pd('2026-12-06T11:00:00+09:00')),
  item('스트레스 DSR 3단계 확대, 주담대 한도 더 줄어든다', '차뉴스', pd('2026-12-06T10:00:00+09:00')),
  item('주담대 한도 더 줄어든다…스트레스 DSR 3단계 확대', '카뉴스', pd('2026-12-06T11:00:00+09:00'))
].join('\n');
const NQ = NC.build(NC.parseRss('<rss>' + Q + '</rss>'), NOW).items;
check('흔한 낱말(전세)만 같은 다른 사건은 따로 — 경기 매물 묶음 2곳', (NQ.find(x => /매물/.test(x.t)) || {}).n === 2 && NQ.filter(x => /전세/.test(x.t)).length >= 3, NQ.map(x => [x.n, x.t]));
check('행사·시상·교육 기사 제외', !NQ.some(x => /시상|아카데미/.test(x.t)));
check('전국 영향 큰 대출 이슈가 같은 2곳인 지역 분양 홍보보다 앞', NQ.findIndex(x => x.k === '대출') < NQ.findIndex(x => /수자인/.test(x.t)), NQ.map(x => [x.k, x.n, x.t]));
const wq = t => (NQ.find(x => x.t.indexOf(t) >= 0) || {}).why || '';
check('why: 핵심 숫자·방향(경기 전세 매물 33% 줄었다는)', /경기 전세 매물이 33% 줄었다는 소식이에요\. 전세 구하기가/.test(wq('매물')), wq('매물'));
check('why: 대출 한도 줄어든다는 + 빌릴 수 있는 돈', /대출 한도가 줄어든다는 소식이에요\. 집 살 때 빌릴 수 있는 돈이 줄 수 있어요/.test(wq('DSR')), wq('DSR'));
check('why: 보증금 1.7억 올랐다는', /보증금이 1\.7억 올랐다는/.test(wq('갱신분')), wq('갱신분'));
check('why: 부정·전망 제목은 의견 기사라고만', /전망·의견 기사예요/.test(NC.whyOf('시장', '서울', '"서울 집값 하락 전환 아니다"…전문가가 꼽은 내년 부동산 반전 시점')));
check('필드: id·t·src·u(https)·d·k·rg·n·why', its.every(x => x.id && x.t && x.src && /^https:\/\//.test(x.u) && /^\d{4}-\d\d-\d\d$/.test(x.d) && x.k && typeof x.rg === 'string' && x.n >= 1 && x.why));
check('win = [금요일, 오늘]', N.win[0] === '2026-12-04' && N.win[1] === '2026-12-07', N.win);
check('같은 이슈는 다시 모아도 같은 id(재실행·순서 무관)', NC.build(raw.slice().reverse(), NOW).items.find(x => x.k === '대출').id === its[0].id);
check('종류: 낱말별', NC.kindOf('GTX-C 착공 연기') === '교통' && NC.kindOf('3기 신도시 공급 일정') === '공급' && NC.kindOf('토지거래허가구역 해제') === '정책' && NC.kindOf('아파트값 하락 전환') === '시장');
check('지역: 제목에 있을 때만', NC.regionOf('강남 아파트값') === '강남구' && NC.regionOf('부동산 세금 개편') === '' && NC.regionOf('전국 아파트값') === '전국' && NC.regionOf('분당 재건축') === '분당');

/* ---------- 나와 관련된 이유 ---------- */
const T = '2026-12-07';
const rel = (k, rc, rg) => A.hotRelate({ k, t: '시험 제목', rg: rg || '' }, Object.assign({ today: T }, rc));
let r = rel('대출', { plans: [{ id: 'a', d: '2027-01-10', k: 'contract' }] });
check('대출 ↔ 계약 일정 → 한도·이자 + [내 대출 한도 다시 계산]', r.hit === 3 && /대출 한도/.test(r.why) && r.act.t === '내 대출 한도 다시 계산' && r.act.href === 'loan/', r);
r = rel('대출', { f: { buy: 1 } }); check('대출 ↔ 집 살 계획 표시', r.hit === 2 && /한도가 줄/.test(r.why), r);
r = rel('대출', { plans: [{ id: 'j', d: '2027-02-01', k: 'jeonse' }] }); check('대출 ↔ 전세 만기 → 전세대출', r.hit === 3 && /전세대출/.test(r.why), r);
r = rel('세금', { homes: [{ apt: '시험아파트' }] }); check('세금 ↔ 내 집 → [내 집 세금 미리 보기]', r.hit === 3 && /내 집\(시험아파트\)/.test(r.why) && r.act.t === '내 집 세금 미리 보기', r);
r = rel('세금', { f: { own: 1 } }); check('세금 ↔ 내 집 표시(알림 — 기기 안 표시만)', r.hit === 3, r);
r = rel('청약', { cyScore: 54 }); check('청약 ↔ 가점', r.hit === 3 && /54점/.test(r.why) && r.act.href === 'chungyak/', r);
r = rel('전세', { plans: [{ id: 'j', d: '2027-03-01', k: 'jeonse' }] }); check('전세 ↔ 전세 만기 일정 → 만기 체크리스트', r.hit === 3 && r.act.href === 'jeonse/checklist/', r);
r = rel('재건축', { areas: [{ g: '11710', n: '송파구', sd: '서울특별시' }] }, '송파구'); check('지역 ↔ 관심 지역(송파구)', r.hit >= 2 && /관심 지역 송파구 소식/.test(r.why) && r.ar === '송파구', r);
r = rel('전세', { areas: [{ g: '11710', n: '송파구', sd: '서울특별시' }] }, '서울'); check('시·도 ↔ 관심 지역이 속한 서울', r.hit >= 1 && /송파구가 속한 서울/.test(r.why), r);
r = rel('세금', {}); check('관련 없으면 지어내지 않음 — 전국 이슈', r.hit === 0 && /^전국 이슈예요/.test(r.why), r);
r = rel('시장', {}, '부산'); check('다른 지역이면 그 지역 소식이라고만', r.hit === 0 && /^부산 소식이에요/.test(r.why), r);
r = rel('대출', { plans: [{ id: 'old', d: '2026-11-01', k: 'contract' }] }); check('지난 일정은 연결하지 않음', r.hit === 0, r);
r = rel('대출', { qs: [{ t: '대출 한도 얼마?', at: Date.parse('2026-12-01') }], now: NOW }); check('최근 질문(30일)', r.hit === 2 && /물어보셨어요/.test(r.why), r);

/* ---------- 아침 소식 순서 · 알림 제목 · 반복 금지 ---------- */
const S = { g: '11710', name: '송파구', sd: '서울특별시', date: T, win: { t: { from: '2026-12-06', to: '2026-12-06', fresh: 1 } }, trades: [{ j: '7-1', d: '잠실동', a: '시험아파트', b: '', ar: 84.9, dt: '20261204', p: 250000, f: 10 }], rents: [] };
const ctx = { today: T, now: NOW, qa: { date: T, mode: 'normal' }, M: { date: T, rate: { base: { ym: '2026-11', v: 2.5, chg: 0 } } }, briefs: { 11710: S }, prefs: { areas: [{ g: '11710', n: '송파구', sd: '서울특별시' }] }, plans: [], news: N, f: { own: 1 } };
const msgs = A.proactive(ctx);
check('① 핫이슈 3개가 맨 앞', msgs.slice(0, 3).every(m => m.kind === 'hot') && msgs.filter(m => m.kind === 'hot').length === 3, msgs.map(m => m.kind));
check('② 그 뒤 내 지역 숫자(오늘의 한 줄)·③ 금리', msgs.findIndex(m => m.kind === 'today') > 2 && msgs.findIndex(m => m.kind === 'rate') > 2);
{ const hs = msgs.filter(m => m.kind === 'hot'), nb = hs.filter(m => !m.big);
  check('전국 큰 이슈(여러 언론이 다룬 대출 규제)는 맨 앞 1~2개 자리(대표 12/8 08:22) · 나머지는 나와 관련 순(송파 재건축·종부세)', hs[0].big === 1 && hs.filter(m => m.big).length <= 2 && (!nb.length || nb[0].hk === '재건축' || nb[0].hk === '세금'), hs.map(m => [m.hk, m.big, m.why])); }
check('관련 없는 이슈는 "전국 이슈"', msgs.filter(m => m.kind === 'hot').every(m => m.why));
check('핫이슈 카드: 원문 링크(https)·행동 단추·보도 수는 출처 줄에만(본문·핵심 숫자에 보도 건수 없음 — 대표 12/7 11:20)', msgs[0].links.some(l => l.ext && /^https:/.test(l.href)) && !/곳이 다뤘어요/.test(msgs[0].body) && /보도/.test(msgs[0].at));
const p = A.pushText(msgs);
check('알림 제목: 주말 부동산 이슈 3가지 · 송파구 소식', p.title === '주말 부동산 이슈 3가지 · 송파구 소식', p);
check('알림 본문: 1위 이슈 짧은 제목 먼저·90자 안', p.body.indexOf('① ' + msgs[0].short) === 0 && p.body.length <= 90, p);
check('평일은 "오늘 부동산 이슈"', /^오늘 부동산 이슈/.test(A.pushText(A.proactive(Object.assign({}, ctx, { today: '2026-12-09', qa: { date: '2026-12-09', mode: 'normal' }, news: Object.assign({}, N, { at: '2026-12-09T00:00:00Z', items: N.items.map(x => Object.assign({}, x, { d: '2026-12-08' })) }) }))).title));
/* 반복 금지: 같은 이슈 = 같은 열쇠 → 이미 보냈으면 다시 안 보냄. 새 이슈는 새 열쇠라 같은 날 두 번째 알림에도 나감 */
const keys = msgs.map(m => A.msgKey(m, T));
check('같은 이슈는 다시 만들어도 같은 열쇠', A.proactive(ctx).filter(m => m.kind === 'hot').every(m => keys.indexOf(A.msgKey(m, T)) >= 0));
const p2 = A.pushPick(msgs, [], keys, T);
check('이미 보낸 소식뿐이면 같은 소식 다시 안 보냄', p2.none === true, p2);
const oldKeys = msgs.filter(m => m.kind !== 'hot').map(m => A.msgKey(m, T));   // 같은 날 아침 알림(핫이슈 전)으로 이미 보낸 것
const p3 = A.pushPick(msgs, [], oldKeys, T);
check('같은 날 두 번째 아침 소식: 새 핫이슈는 새 열쇠라 나감', p3.m && p3.m.kind === 'hot' && /부동산 이슈/.test(p3.title), p3);
check('오래된 news.json(5일 전)은 쓰지 않음', A.hotNews(Object.assign({}, N, { at: '2026-12-02T00:00:00Z' }), { today: T }).length === 0);
check('news.json 없으면 핫이슈 없이 기존 순서 그대로', A.proactive(Object.assign({}, ctx, { news: null }))[0].kind !== 'hot');
check('품질검사 차단 날에도 핫이슈(기사 제목)는 나감', A.proactive(Object.assign({}, ctx, { qa: { date: T, mode: 'hold' } })).some(m => m.kind === 'hot'));


/* ---------- A. 전국 눈에 띄는 거래(7일 모음) + 주의할 점 + 나와 관련된 이유 ---------- */
const MK = d => ({ date: d, kr: { hi: [], drop: [] } });
const HI1 = { g: '11680', sd: '서울', gn: '강남구', d: '대치동', j: '1', a: '시험래미안', b: '84㎡대', ar: 84.9, p: 260000, dt: '20261203', f: 2, pm: 240000, pmd: '20211010', up: 8.3 };
const HI2 = { g: '11200', sd: '서울', gn: '성동구', d: '행당동', j: '2', a: '시험대단지', b: '84㎡대', ar: 84.9, p: 245000, dt: '20261204', f: 12, pm: 230000, pmd: '20250901', up: 6.5 };
const HI3 = { g: '26350', sd: '부산', gn: '해운대구', d: '우동', j: '3', a: '시험마린', b: '114㎡대', ar: 114, p: 150000, dt: '20261202', f: 20, pm: 140000, pmd: '20250101', up: 7.1, x: 1 };
const DR1 = { g: '41135', sd: '경기', gn: '성남시 분당구', d: '정자동', j: '4', a: '시험파크', b: '84㎡대', ar: 84.9, p: 120000, dt: '20261201', f: 7, m2: 150000, m2d: '20250605', dr: -20 };
const M1 = { date: '2026-12-04', kr: { hi: [HI1, HI3], drop: [DR1] } }, M2 = { date: '2026-12-05', kr: { hi: [HI2], drop: [] } };
let deals = NC.mergeDeals([], M1, '2026-12-04'); deals = NC.mergeDeals(deals, M2, '2026-12-05'); deals = NC.mergeDeals(deals, MK('2026-12-07'), '2026-12-07');
check('거래 모음: 매일 브리핑을 7일 동안 쌓음(주말 0건이어도 남음)', deals.length === 4 && deals.every(x => x.at && x.ty), deals.map(x => [x.a, x.at, x.ty]));
check('거래 모음: 같은 거래는 한 번만', NC.mergeDeals(deals, M1, '2026-12-07').length === 4);
check('거래 모음: 7일 지난 것은 뺌', NC.mergeDeals(deals, MK('2026-12-12'), '2026-12-12').every(x => x.at >= '2026-12-05'));
const ND = Object.assign({}, N, { deals });
const rcJ = { today: T, areas: [{ g: '11710', n: '송파구', sd: '서울특별시' }], px: [{ apt: '잠실엘스', p: 250000 }], danji: [{ apt: '잠실엘스', code: '11710' }] };
const dc = A.dealCards(ND, { date: T, kr: { hi: [], drop: [] } }, rcJ);
check('거래 카드 3개: 신고가 2 + 큰 하락 1', dc.length === 3 && dc.filter(m => m.ty === 'hi').length === 2 && dc.filter(m => m.ty === 'drop').length === 1, dc.map(m => [m.ty, m.head]));
check('특수 거래 의심(x)은 신고가 위쪽에서 밀림', !dc.some(m => /시험마린/.test(m.head)));
check('잠실엘스 관심 → 비슷한 가격대 강남·성동 신고가가 나와 관련', dc.filter(m => m.ty === 'hi').every(m => /잠실엘스\(최근 25억 원\)와 비슷한 가격대/.test(m.why)), dc.map(m => m.why));
check('카드: 단지명·지역·평형·가격·직전 대비', /강남구 시험래미안 84㎡대 신고가 26억 원/.test(dc.map(m => m.head).join('|')) && dc.some(m => /이전 최고 24억 원보다 8\.3% 높아요/.test(m.body)), dc.map(m => [m.head, m.body]));
const cR = dc.find(m => /시험래미안/.test(m.head));
check('주의할 점: 저층·직전 최고가 오래전 등 2가지만, 짧게', /^주의할 점 · 2층 거래라/.test(cR.tip) && /2021년/.test(cR.tip) && cR.tip.split('. ').length <= 2, cR.tip);
check('주의할 점: 기본은 한 건 거래라 단정 금지', /시세로 단정하긴 일러요|신고 기한/.test(dc.find(m => /시험대단지/.test(m.head)).tip));
check('[단지 정보 보기] 링크(그 단지 화면)', dc.every(m => m.links[0] && m.links[0].t === '단지 정보 보기' && /^mine\/\?d=/.test(m.links[0].href)));
check('관련 없으면 지어내지 않음', /직접 연결은 확인되지 않았어요/.test(A.dealCards(ND, null, { today: T })[0].why));
check('투자 권유·단정 문구 없음', !/(사세요|오를 거예요|확실|무조건|추천합니다)/.test(JSON.stringify(dc)));
const wkN = Object.assign({}, N, { deals: [], wk: { w: '2026-49', from: '2026-11-30', to: '2026-12-06', status: 'prov', up: [{ c: '44133', nm: '천안시 서북구', sd: '충남', chg: 2.38 }], down: [{ c: '48250', nm: '김해시', sd: '경남', chg: -1.44 }] } });
const wc = A.dealCards(wkN, null, { today: T });
check('거래가 없으면 주간 자료(지역 움직임)로', wc.length === 1 && wc[0].ty === 'wk' && /천안시 서북구 \+2\.38%/.test(wc[0].body) && /잠정/.test(wc[0].at), wc);

/* ---------- C. 아침 소식 최종 순서 ---------- */
const ctxC = Object.assign({}, ctx, { news: ND, watch: [{ code: '11710', dong: '잠실동', apt: '시험아파트', band: '' }] });
const mc = A.proactive(ctxC), kinds = mc.map(m => m.kind);
const lastHot = kinds.lastIndexOf('hot'), firstDeal = kinds.indexOf('deal'), lastDeal = kinds.lastIndexOf('deal');
check('순서(대표 12/7 11:17 집예보 자료 먼저 · 12/8 전국 큰 이슈는 맨 앞 1~2개): 큰 이슈 → ① 눈에 띄는 거래(실거래) → ② 내 단지 새 거래 → ③ 그 밖 언론 이슈 → ④ 오늘의 한 줄·금리', (kk => kk.lastIndexOf('deal') < kk.findIndex(k => k === 'trade' || k === 'hi') && kk.findIndex(k => k === 'trade' || k === 'hi') < (kk.indexOf('hot') < 0 ? 99 : kk.indexOf('hot')) && kk.indexOf('today') < kk.indexOf('rate'))(mc.filter(m => !m.big).map(m => m.kind)) && lastHot < kinds.indexOf('today') && (mc.findIndex(m => m.big) < 0 || mc.findIndex(m => m.big) < firstDeal), mc.map(m => m.kind + (m.big ? '*' : '')));

/* ---------- B. 이어질 질문 ---------- */
const asks = mc.map(m => (m.ask || []).filter(q => q[0][0] === '~').map(q => q[1]));
check('소식마다 이어질 질문 2~3개(핫이슈·거래)', mc.filter(m => m.kind === 'hot' || m.kind === 'deal').every(m => (m.ask || []).length >= 2 && (m.ask || []).length <= 3), mc.map(m => [m.kind, m.ask]));
const flat = [].concat(...asks);
check('같은 질문 반복 추천 없음(오늘 소식 전체)', new Set(flat.map(q => q.replace(/\s/g, ''))).size === flat.length, flat);
check('누르면 바로 질문으로(~ 단추)', mc.some(m => (m.ask || []).some(q => q[0] === '~' + q[1])));
check('대출 이슈 → "이 대출 규제면 내 한도는…" 류', mc.filter(m => m.hk === '대출').every(m => m.ask.some(q => /한도|전세대출|사도 될까요|이자/.test(q[1]))));
check('거래 카드 → 내 단지 vs 그 단지 비교·시세 질문', mc.filter(m => m.kind === 'deal' && m.apt).some(m => m.ask.some(q => / vs |시세 어때요|오를까요/.test(q[1]))), mc.filter(m => m.kind === 'deal').map(m => m.ask));
const asked = A.proactive(Object.assign({}, ctxC, { mem: { qs: flat.slice(0, 3).map(t => ({ t, at: NOW })) } }));
check('이미 한 질문은 다시 추천 안 함', ![].concat(...asked.map(m => (m.ask || []).map(q => q[1]))).some(q => flat.slice(0, 3).indexOf(q) >= 0));
const tmr = A.proactive(Object.assign({}, ctxC, { today: '2026-12-08', qa: { date: '2026-12-08', mode: 'normal' } }));
check('날마다 바뀜(같은 이슈도 다음 날 첫 질문이 달라짐)', JSON.stringify(tmr.filter(m => m.kind === 'hot').map(m => m.ask[0])) !== JSON.stringify(mc.filter(m => m.kind === 'hot').map(m => m.ask[0])));
const MEMC = require('../assets/amem.js');
const sn = MEMC.snap({ areas: [] }, { areas: [], danji: [], cmps: [], qs: [{ t: '질문' }] }, [], [], 0, { own: true, buy: true, cy: 54.2, tp: ['loan', 'BAD!'] });
check('알림용 표시(f)는 내 집·집 살 계획·가점·관심 주제만(질문·금액 없음)', JSON.stringify(sn.f) === '{"own":1,"buy":1,"cy":54,"tp":["loan"]}' && !/질문/.test(JSON.stringify(sn)), sn.f);


/* ---------- 대표 08:20: 관심 단지 시세 ±15% 비슷한 가격대 단지 · 그 시세 기준 세금 미리 보기 · 카드마다 기능 링크 ---------- */
const BASE = { apt: '잠실엘스', band: '84㎡대', p: 250000, at: '202611', gs: 180000, gy: 2026, t26: 6123000, t27: 7000000 };
const mb = A.proactive(Object.assign({}, ctxC, { base: BASE }));
const sim = mb.find(m => m.ty === 'sim');
check('비슷한 가격대 카드: 잠실엘스 84㎡대 시세 기준 ±15% 같은 평형대', sim && /잠실엘스 84㎡대 시세\(25억 원\)와 비슷한 가격대/.test(sim.head) && /시험래미안 26억 원\(신고가/.test(sim.body) && /시험대단지/.test(sim.body) && !/시험파크/.test(sim.body), sim);
check('비슷한 가격대 카드: 단지 비교·미래가치 링크', sim && sim.links.some(l => l.href === 'ask/') && sim.links.some(l => l.href === 'value/'));
const tx = mb.find(m => m.kind === 'tax');
check('세금 미리 보기: 1세대 1주택이라면 종부세 2026·2027(하한) + [내 경우로 계산]', tx && /1세대 1주택이라면 종부세 2026년분 약 612만 원/.test(tx.head) && /2027년분은 약 700만 원\(국회 통과 개정법으로 본 하한/.test(tx.body) && tx.links[0].t === '내 경우로 계산' && tx.links[0].href === 'tax/', tx);
check('세금 카드에도 이어질 질문', tx && tx.ask.length >= 2, tx && tx.ask);
check('비슷한 가격대 카드가 있으면 거래 카드는 2개(아침 소식 짧게)', mb.filter(m => m.kind === 'deal' && m.ty !== 'sim').length === 2);
check('순서(대표 12/7 11:17 · 12/8 큰 이슈 맨 앞): 전국 큰 이슈 → 거래·비슷한 가격대 → 내 단지 세금 → 그 밖 언론 이슈 → 오늘의 한 줄 → 금리', (k => k.lastIndexOf('deal') < k.indexOf('tax') && k.indexOf('tax') < (k.indexOf('hot') < 0 ? 99 : k.indexOf('hot')) && k.lastIndexOf('hot') < k.indexOf('today') && k.indexOf('today') < k.indexOf('rate'))(mb.filter(m => !m.big).map(m => m.kind)) && mb.findIndex(m => m.big) < mb.findIndex(m => m.kind === 'deal'), mb.map(m => m.kind + (m.big ? '*' : '')));
check('공시가격·시세 없으면 세금·비슷한 가격대 카드 없음(지어내지 않음)', !A.proactive(Object.assign({}, ctxC, { base: { apt: '잠실엘스', band: '84㎡대' } })).some(m => m.kind === 'tax' || m.ty === 'sim'));
check('모든 소식 카드 끝에 이어질 질문', mb.filter(m => /^(hot|deal|tax|today)$/.test(m.kind)).every(m => (m.ask || []).length >= 1), mb.map(m => [m.kind, (m.ask || []).length]));


const BS = Object.assign({}, BASE, { code: '11710', sim: [{ j: '7-1', ty: 'hi', g: '11650', gn: '서초구', a: '시험반포', b: '84㎡대', ar: 84.9, p: 265000, dt: '20261120', pm: 250000, up: 6 }, { j: '7-1', ty: 'drop', g: '11440', gn: '마포구', a: '시험마포', b: '84㎡대', ar: 84.9, p: 230000, dt: '20261111', m2: 270000, dr: -14.8 }] });
const sim2 = A.proactive(Object.assign({}, ctxC, { news: Object.assign({}, N, { deals: [] }), base: BS })).find(m => m.ty === 'sim');
check('7일 거래가 없어도 같은 시·도 최근 신고가·하락(race)으로 비슷한 가격대 카드', sim2 && /서초구 시험반포 26억 5,000만 원\(신고가 11\/20\)/.test(sim2.body) && /마포구 시험마포 23억 원\(최근 3개월 중간값, 2년 최고보다 14\.8% 낮음\)/.test(sim2.body) && /최근 30일 신고가/.test(sim2.at), sim2);


/* ---------- 대표 08:49 한눈에: 카드 = 짧은 제목·핵심 숫자·꼬리표, 맨 위 요약, 맨 아래 질문 3개 ---------- */
const mbB = A.proactive(Object.assign({}, ctxC, { base: BS }));
check('카드마다 짧은 제목(≤24자)·핵심 숫자·꼬리표', mbB.filter(m => /^(hot|deal|tax)$/.test(m.kind)).every(m => m.short && m.short.length <= 24 && (m.num || m.kind === 'hot') && !/곳 보도/.test(m.num || '') && m.tag && (m.short + (m.num || '') + m.tag).length <= 52), mbB.map(m => [m.kind, m.short, m.num, m.tag]));
const dgs = A.digest(mbB);
check('맨 위 한 줄 요약', /이슈 \d/.test(dgs) && /종부세 미리 보기/.test(dgs) && dgs.length <= 60, dgs);
const qq = A.asksOf(mbB.slice(0, 5), 3);
check('맨 아래 질문 3개 — 여러 소식에서 고루', qq.length === 3 && new Set(qq.map(q => q[1])).size === 3, qq);
check('세금 카드 숫자: 약 612만 원 · 꼬리표 내 관심 단지', (m => m && m.num === '약 612만 원' && m.tag === '내 관심 단지')(mbB.find(m => m.kind === 'tax')), mbB.find(m => m.kind === 'tax'));


check('지난주 카드 숫자: 시 이름 붙여 "천안 서북구 +2.38%"', A.brief({ kind: 'deal', ty: 'wk', head: 'x', body: '오른 곳 충남 천안시 서북구 +2.38% · 경기 남양주시 +0.97% / 내린 곳 경남 김해시 −1.44%.', why: '' }).num === '천안 서북구 +2.38%');
check('지난주 카드 숫자: 구 없는 시는 "남양주 +0.97%"', A.brief({ kind: 'deal', ty: 'wk', head: 'x', body: '오른 곳 경기 남양주시 +0.97%.', why: '' }).num === '남양주 +0.97%');


/* ---------- 12/7 재실행 보완: 같은 사건 다른 표현 묶기 · 해외 기사 제외 · 조·억 숫자 ---------- */
const Y = [item('95주만에 꺾인 집값, 95주째 오른 전세…서울 집값 어디로', '가일보', pd('2026-12-04T08:00:00+09:00')), item('서울 집값 하락 전환…95주 만에 상승 멈춤', '나경제', pd('2026-12-04T10:00:00+09:00')),
  item('서울 아파트값 95주 만에 상승 멈췄다', '다뉴스', pd('2026-12-04T11:00:00+09:00')), item('서울 아파트값 상승세 멈춰…강남 보합', '라방송', pd('2026-12-05T11:00:00+09:00')),
  item('경기 아파트 전세 매물 1년 새 33% 급감', '마투데이', pd('2026-12-05T11:00:00+09:00')), item('하나증권 "美 2년만에 최대 은행파산, 아파트대출 부실이 원인"', '바신문', pd('2026-12-05T11:00:00+09:00')),
  item('국토부 내년 예산 69조4395억 확정…공적주택 21만8000가구 공급', '사뉴스', pd('2026-12-05T11:00:00+09:00'))].join('\n');
const NY = NC.build(NC.parseRss('<rss>' + Y + '</rss>'), Date.parse('2026-12-07T09:00:00+09:00')).items;
check('같은 사건 다른 표현(꺾인·하락 전환·상승 멈춤, 95주만에·95주 만에) 한 묶음 4곳 — 1위', NY[0] && /95주/.test(NY[0].t) && NY[0].n === 4, NY.map(x => [x.n, x.t]));
check('다른 사건(경기 전세 매물)은 따로', NY.some(x => /매물/.test(x.t) && x.n === 1));
check('해외(미국 은행 파산) 기사 제외, 국내 맥락 있으면 유지', !NY.some(x => /美/.test(x.t)) && !NC.isForeign('미국 금리 인하에 국내 주담대 금리 내린다'));
check('조·억 숫자 온전히: 69조4395억', /69조4395억/.test((NY.find(x => /예산/.test(x.t)) || {}).why || ''), NY.map(x => x.why));
check('카드 숫자도 조 단위', A.brief({ kind: 'hot', head: '국토부 내년 예산 69조4395억 확정…공적주택 21만8000가구 공급', body: '언론사 3곳이 다뤘어요.', why: '' }).num === '69조4395억');

check('why: 쉼표로 갈린 제목도 방향 읽기(서울 집값, 95주 만에 하락 전환)', /서울 집값이 내렸다는 소식이에요/.test(NC.whyOf('시장', '서울', '서울 집값, 95주 만에 하락 전환')), NC.whyOf('시장', '서울', '서울 집값, 95주 만에 하락 전환'));
/* 선정 점수·왜 중요한지(대표 12/13 08:45 — ChatGPT #132 와 같은 기준) */
{ const now = Date.parse('2026-12-13T08:00:00+09:00'), g = (t, k, rg, n, hAgo) => ({ t, k, rg, n, _last: now - hAgo * 3600e3 });
  const a = NC.scoreOf(g('주담대 한도 축소 발표', '대출', '전국', 3, 5), now), b = NC.scoreOf(g('주담대 한도 축소 발표', '대출', '전국', 3, 40), now);
  check('점수: 최근 24시간이 더 높음', a > b, [a, b]);
  check('점수: 매체 수 많을수록', NC.scoreOf(g('주담대 한도 축소', '대출', '전국', 5, 5), now) > a);
  check('점수: 세금·대출 > 기타', NC.scoreOf(g('양도세 중과 유예', '세금', '전국', 3, 5), now) > NC.scoreOf(g('부동산 박람회 소식', '기타', '전국', 3, 5), now));
  check('점수: 급변(최고가·급락) 가점', NC.scoreOf(g('강북 아파트 최고가 거래', '시장', '서울', 3, 5), now) > NC.scoreOf(g('강북 아파트 거래 소식', '시장', '서울', 3, 5), now));
  check('점수: 서울 핵심지 가점', NC.scoreOf(g('반포 아파트 거래 흐름', '시장', '서울', 3, 5), now) > NC.scoreOf(g('노원 아파트 거래 흐름', '시장', '서울', 3, 5), now));
  check('점수: 분양 홍보 감점', NC.scoreOf(g("'○○ 더퍼스트' 분양 청약 접수", '청약', '경기', 3, 5), now) < NC.scoreOf(g('청약 가점 제도 개편', '청약', '경기', 3, 5), now));
  check('왜 중요한지: 종류별 한 줄·매체 수', /3개 언론이 다뤘어요\. 대출 한도/.test(NC.impOf('대출', 5, 3)) && NC.impOf('기타', 5, 1) === NC.IMP['기타']);
  check('왜 중요한지: 권유·다른 앱 이름 없음', Object.values(NC.IMP).every(x => !/(사세요|팔세요|매수하|매도하|직방|호갱|네이버)/.test(x)));
  const its2 = NC.build(raw, NOW).items; check('결과 항목에 점수·왜 중요한지', its2.length && its2.every(x => typeof x.sc === 'number' && typeof x.matter === 'string' && x.matter.length > 10 && !('imp' in x)), its2[0]); }
console.log(`핫이슈 시험: 통과 ${pass} · 실패 ${fail}`);
if (fail) process.exitCode = 1;
