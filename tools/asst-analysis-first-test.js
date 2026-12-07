/* engine #132 / calc PR #49(ChatGPT) 통합 — 집예보 자체 분석(실거래 기간 비교)이 언론 이슈보다 먼저, 보도 건수는 핵심 숫자 아님
   실행: node tools/asst-analysis-first-test.js */
const fs = require('fs'), path = require('path');
const A = require('../assets/assistant-core.js');
let ok = 0, bad = 0;
const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };
const today = '2026-12-07';
const M = { date: today, status: 'ok', rise: [{ g: '26230', d: '당감동', a: '국제백양', b: '84㎡대', chg: 25.8, sd: '부산', w: [['4~6월', 16850, 8], ['7~9월', 15500, 5], ['10~12월', 19500, 3]] }] };
const B = { g: '11710', name: '송파구', date: today, m30: { n: 108, chg: -0.7, up: 43, days: 30, base: 90, from: '2026-11-02', to: '2026-12-01' } };
const news = { at: today + 'T06:00:00+09:00', items: [{ id: 'n1', t: '올해 종부세 고지서 발송 시작', why: '공시가격이 올라 고지액이 늘 수 있어요.', k: '세금', n: 7, d: today, src: '시험일보', u: 'https://example.com/a' }] };
const ctx = { today, now: Date.parse(today + 'T08:00:00+09:00'), qa: { date: today }, M, news, briefs: { 11710: B }, prefs: { areas: [{ g: '11710', n: '송파구', sd: '서울' }], topics: [] } };
const ms = A.proactive(ctx), kinds = ms.map(m => m.tag === '자체 분석' ? 'own' : m.kind);
const own = ms.filter(m => m.tag === '자체 분석');
check('자체 분석 카드: 관심 지역 30일 비교 1장 — 관심과 무관하고 마지막 기간 거래 3건뿐인 전국 상승 단지는 넣지 않음(대표 12/8 08:07)', own.length === 1 && !own.some(m => /^own-mv-/.test(m.id)), kinds);
const m30 = own.find(m => /^own-m30-/.test(m.id));
check('30일 비교: 108건·−0.7%·43/65, 기간·출처·한계', m30 && /108건/.test(m30.body) && /108건 중 43건이 같은 단지·평형 직전 3개월 중간값보다 비싸게, 65건/.test(m30.body) && /2026-11-02~2026-12-01/.test(m30.at) && /신고 지연/.test(m30.at) && m30.num && /0\.7/.test(m30.num), m30);
check('자체 분석이 언론 이슈보다 앞', kinds.indexOf('own') >= 0 && (kinds.indexOf('hot') < 0 || kinds.indexOf('own') < kinds.indexOf('hot')), kinds);
check('언론 이슈 본문·핵심 숫자에 보도 건수 없음(출처 줄에만)', ms.filter(m => m.kind === 'hot').every(m => !/곳이 다뤘어요/.test(m.body) && !/곳 보도/.test(m.num || '') && /보도/.test(m.at)), ms.filter(m => m.kind === 'hot'));
check('오늘 자료가 아니면 자체 분석 안 함(어제 자료를 오늘로 안 보냄)', !A.proactive(Object.assign({}, ctx, { M: Object.assign({}, M, { date: '2026-12-06' }) })).some(m => m.tag === '자체 분석'));
check('품질검사 차단이면 자체 분석 안 함', !A.proactive(Object.assign({}, ctx, { qa: { date: today, mode: 'hold' } })).some(m => m.tag === '자체 분석'));
check('표본 10건 미만이면 30일 비교 안 함', !A.proactive(Object.assign({}, ctx, { briefs: { 11710: Object.assign({}, B, { m30: Object.assign({}, B.m30, { n: 8, up: 3 }) }) } })).some(m => /^own-m30-/.test(m.id)));
check('수집 실패 지역은 자체 분석에서 뺌', !A.proactive(Object.assign({}, ctx, { qa: { date: today, areas_fail: ['11710'] } })).some(m => /^own-m30-/.test(m.id)));
const page = fs.readFileSync(path.join(__dirname, '../assistant/index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
check('화면: 자체 분석 꼬리표·본문 한 줄 요약 · 관심 단지 있어도 자체 분석 먼저(pinMine)', /'자체 분석'\) k = \['k-my', '자체 분석'\]/.test(page) && /talk-summary/.test(page) && page.indexOf("take(function (m) { return m.tag === '자체 분석'; })") < page.indexOf("take(function (m) { return m.kind === 'hot'; })"));
check('알림(서비스 워커)도 같은 시장 자료(market.json)로 계산 · 링크·질문 단추 보존', /M: market/.test(sw) && /links: \(m\.links \|\| \[\]\)\.slice\(0, 5\)/.test(sw) && /ask: Array\.isArray\(x\.ask\)/.test(page));
console.log(`자체 분석 먼저 시험: 통과 ${ok} · 실패 ${bad}`);
if (bad) process.exit(1);
