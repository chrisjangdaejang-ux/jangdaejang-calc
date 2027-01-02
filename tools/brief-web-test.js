/* 모닝 브리핑 화면 공용 계산(assets/brief-core.js) 자동 검증 — 실행: node tools/brief-web-test.js */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const B = require('../assets/brief-core.js');
let pass = 0, fail = 0;
const check = (n, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : (fail++, console.log('  실패:', n, JSON.stringify(got), '≠', JSON.stringify(want))); };
check('P0 자료 지연 표시(degInfo)', [B.degInfo({ status: 'ok' }), B.degInfo(null), B.degInfo({ status: 'degraded', basis: { from: '2026-11-26', to: '2026-11-27' } }), B.degInfo({ status: 'degraded', fail: { why: '사유' } })],
  [null, null, { on: true, why: '국토교통부 매매 자료 제공 지연', basis: '11/26~11/27 신고분' }, { on: true, why: '사유', basis: '' }]);
check('주소 해석(구)', B.parseD('11710'), { g: '11710', dn: '' });
check('주소 해석(동)', B.parseD('11710-잠실동'), { g: '11710', dn: '잠실동' });
check('잘못된 주소', [B.parseD('1171'), B.parseD('11710-<b>'), B.parseD('')], [null, null, null]);
check('금액', [B.won(310000), B.won(312000), B.won(9500), B.wonS(312000), B.wonS(9500)], ['31억 원', '31억 2,000만 원', '9,500만 원', '31.2억', '9,500만']);
check('날짜', B.dateLabel('2026-11-21'), '11월 21일(토)');
check('기간 문구', [B.windowText({ from: '2026-11-19', to: '2026-11-20' }), B.windowText({ from: '2026-11-13', to: '2026-11-19' }), B.windowText({ to: '2026-11-19' })],
  ['어제 새로 올라온', '11/13 이후 새로 올라온', '처음 확인']);
check('기간 자세히', [B.windowDetail({ from: '2026-11-13', to: '2026-11-19' }), B.windowDetail({ none: true, to: '2026-11-19' })], ['11/13 확인 뒤 ~ 11/19 확인 사이에 처음 보인 거래', '새 확인 없음(마지막 확인 11/19)']);
check('#66 기간 자세히: 받기 실패·일부 실패', [B.windowDetail({ none: true, st: 'fail', to: '2026-11-24' }), B.windowDetail({ from: '2026-11-24', to: '2026-11-25', st: 'part' })],
  ['국토부 자료 받기 실패 — 거래 없음 아님(마지막 정상 확인 11/24)', '11/24 확인 뒤 ~ 11/25 확인 사이에 처음 보인 거래(일부 자료 받기 실패 — 더 있을 수 있어요)']);
check('#66 빈 칸 문구: 실패 ≠ 0건', [B.emptyTrade({ none: true, st: 'fail', to: '2026-11-24' }), B.emptyTrade({ none: true }), B.emptyTrade({ to: '2026-11-25', st: 'ok' }), B.emptyTrade({ st: 'part', to: 'x' })],
  ['오늘은 국토부 자료 받기에 실패해 확인하지 못했어요. 거래가 없었다는 뜻이 아니에요(마지막 정상 확인 11/24).', '오늘은 국토부 자료를 새로 확인하지 못했어요. 내일 다시 알려 드려요.',
   '새로 올라온 아파트 매매가 없어요(자료 정상 확인).', '확인된 새 매매가 없어요. 일부 자료 받기에 실패해 더 있을 수 있어요.']);
check('꼬리표', [B.tags({ hi: 1 }), B.tags({ dr: -12.4 }), B.tags({ dr: -5, x: 1 })], [[{ c: 'hi', t: '신고가' }], [{ c: 'dn', t: '최근 2년 최고가보다 12% 낮음' }], [{ c: 'x', t: '직거래' }]]);
const S = { g: '11710', name: '송파구', sd: '서울', date: '2026-11-21', win: { t: { from: '2026-11-13', to: '2026-11-19' } },
  trades: [{ d: '잠실동', a: '가', b: '84㎡대', p: 300000, dt: 20261101, hi: 1 }, { d: '잠실동', a: '나', b: '59㎡대', p: 200000, dt: 20261102, dr: -15 }, { d: '가락동', a: '다', b: '84㎡대', p: 150000, dt: 20261103 }],
  rents: [{ d: '잠실동', a: '가', dep: 100000, mo: 0 }, { d: '가락동', a: '다', dep: 500, mo: 100 }], monthly: 4, nrent: 2,
  lines: { '': { fact: '구 전체' }, '잠실동': { fact: '잠실동 한 줄', cmp: '비교' } }, pro: { '': ['"구"'], '잠실동': ['"잠실 1"', '"잠실 2"'] },
  m30: { chg: -2.1, n: 10 }, m30_dong: {}, dongs: [['잠실동', 2, 1, 1], ['가락동', 1, 0, 1]], notices: [{ n: '공고', d: '신천동', rc: ['20261123', '20261124'] }] };
const v = B.scope(S, '잠실동');
check('동 거르기', [v.n, v.nhi, v.drops.length, v.jeonse.length, v.lines.fact, v.pro.length, v.m30], [2, 1, 1, 1, '잠실동 한 줄', 2, null]);
check('다른 동 공고는 같은 구로 표시', v.notices.map(n => !!n.near), [true]);
check('구 전체', [B.scope(S, '').n, B.scope(S, '').monthly, B.scope(S, '').lines.fact], [3, 4, '구 전체']);
const c = B.card(S, '잠실동', false);
check('카드 값', [c.area, c.top.name, c.top.tag, c.stats.map(s => s.v), c.line], ['송파구 잠실동', '가 84㎡대', '신고가', ['2건', '1건', '1건'], '잠실동 한 줄']);
check('카드(중개사) 첫 줄', B.card(S, '잠실동', true).line, '"잠실 1"');
check('관심 단지 먼저', B.sortMine(S.trades, ['다']).map(t => t.a), ['다', '가', '나']);
check('공고 문구', B.noticeText({ n: '공고', k: '아파트', rc: ['20261123', '20261124'], pw: '20261127', hh: 1200, new: true }), { name: '공고', kind: '아파트', when: '접수 11/23~11/24', pw: '발표 11/27', hh: '1,200세대', isNew: true });
check('이름: 서비스 이름 + 모닝 브리핑', [B.NAME, B.PRICE.brief.name, B.PRICE.brief_pro.name], [B.SITE + ' 모닝 브리핑', B.SITE + ' 모닝 브리핑', B.SITE + ' 모닝 브리핑 중개사용']);
check('시장 거래 한 줄(신고가)', B.topText({ sd: '서울', gn: '강남구', d: '압구정동', a: '현대7차', b: '245㎡대', p: 1150000, dt: 20261102, pm: 1050000, pmd: 20260301, up: 9.5 }),
  { name: '현대7차 245㎡대', where: '서울 강남구 압구정동', price: '115억 원', when: '11/2 계약', sub: '이전 최고 105억 원(2026.3)보다 +9.5%' });
check('시장 거래 한 줄(하락)', B.topText({ sd: '경기', gn: '화성시', a: '예시', b: '84㎡대', p: 60000, dt: 20261101, m2: 80000, m2d: 20250501, dr: -25 }).sub, '최근 2년 최고 8억 원(2025.5)보다 −25.0%');
check('금리 문구(자료 있을 때만)', [B.rateText(null), B.rateText({ base: { ym: '202610', v: 2.25, chg: -0.25 }, mort: { ym: '202609', v: 4.1 } })],
  [[], ['한국은행 기준금리 2.25%(2026.10) · 지난달보다 −0.25%p', '은행 주택담보대출 신규 금리 4.10%(2026.9)']]);
check('이번 주 청약 한 줄', B.cyText({ n: '단지', sd: '서울', gn: '송파구', k: '아파트', sp: ['20261117', ''], rc: ['20261118', '20261119'], hh: 300 }),
  { name: '단지', where: '서울 송파구', kind: '아파트', when: '특별공급 11/17 · 접수 11/18~11/19', hh: '300세대' });
check('내 관심 단지만', (m => [m.trades.map(t => t.a), m.rents.map(r => r.a)])(B.mine(S, ['가'])), [['가'], ['가']]);
check('관심 단지 없으면 빈 칸', B.mine(S, []).trades, []);
check('급매 한 줄·표시', B.urgentText({ a: '가', b: '84㎡대', p: 65000, dt: 20261102, med: 100000, n3: 3, disc: -35, sus: 1, x: 1 }),
  { name: '가 84㎡대', price: '6억 5,000만 원', when: '11/2 계약', sub: '최근 3개월 같은 평형 중간값 10억 원(3건)보다 35% 낮아요', tags: ['직거래', '특수 거래 의심'] });
check('전세가율: 오르면 갭 기회·전세 위험 둘 다', (x => [x.val, x.dlt, /갭 기회/.test(x.why) && /전세 위험/.test(x.why)])(B.gapText({ a: '가', b: '84㎡대', jr0: 50, jr: 60, dlt: 10 })), ['50% → 60%', '+10.0%p', true]);
check('전세가율: 내리면 보증금 안전·갭 부담', /더 안전/.test(B.gapText({ a: '가', b: '', jr0: 60, jr: 50, dlt: -10 }).why), true);
check('순위 한 줄', B.rankText({ a: '가', b: '84㎡대', sd: '서울', d: '잠실동', r0: 120, r1: 45, mv: 75 }), { name: '가 84㎡대', where: '서울 잠실동', val: '120위 → 45위', up: true, mv: '▲75' });
check('상승 전환 한 줄: 엔진 글(t) 그대로 + 1~2층 뺀 수', B.riseText({ a: '반등', b: '84㎡대', chg: 10.3, t: '84㎡대(약 34평) · 6~8월 중간값 8억 7,000만(3건) → 9~11월 9억 6,000만(3건), +10%', low: 1 }),
  { name: '반등', line: '84㎡대(약 34평) · 6~8월 중간값 8억 7,000만(3건) → 9~11월 9억 6,000만(3건), +10%', chg: '+10.3%', low: '1~2층 거래 1건은 뺐어요' });
check('상승 전환 한 줄: 예전 자료(t 없음)는 변화율만', B.riseText({ a: 'x', b: '59㎡대', chg: 3.2 }).line, '59㎡대 최근 3개월 +3.2%');
check('근거 문장(사례 있을 때만)', [B.evText(null), /4,000곳 중 57%가 2년 뒤/.test(B.evText({ n: 4000, hit: 57, ex: 1.6, from: '202110', to: '202410', h: 24, np: 4 }, '서울'))], ['', true]);
const CYL = [{ n: 'A', cut: [{ b: 1, lo: 40, hi: 50 }, { b: 2, lo: 60, hi: 70 }] }, { n: 'B', cut: [{ b: 0, lo: 30, hi: 44 }] }];
check('청약 기회: 저장 가점 비교(가능성 높음 먼저)', B.cyMatch(CYL, 45).map(x => [x.n.n, x.band, x.label]), [['B', '60㎡ 이하', '가능성 높음'], ['A', '60~85㎡', '경합']]);
check('청약 기회: 저장값 없으면 생략', [B.cyMatch(CYL, '').length, B.cyMatch(CYL, null).length, B.cyMatch(CYL, 99).length], [0, 0, 0]);
const TC = B.taxCal([{ apt: '가', bd: '2025-03' }, { apt: '나', bd: '' }], '2026-11-21');
check('세금 캘린더: 비과세 보유 2년·장특공 3년·6/1 기준일 D-day 순', TC.map(x => [x.k, x.date, x.dday]), [['nontax', '2027-03-01', 100], ['base', '2027-06-01', 192], ['ltd', '2028-03-01', 466]]);
check('세금 캘린더: 집 정보 없으면 기준일만', B.taxCal([], '2026-05-30').map(x => [x.k, x.dday]), [['base', 2]]);
const PNM = { n: 3, win: ['2026-11-20', '2026-11-21'], note: { 정책: '정책 문장', 공급: '공급 문장' }, items: [
  { t: "[참고] '27년 부동산 공시가격 시세반영률은 전년 수준 유지", d: '2026-11-20', org: '국토교통부', u: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=1', c: '정책', sub: '세금', terms: [['공시가격', '정부가 세금 계산에 쓰려고 …']] },
  { t: '[서남권] 동작구 흑석동 204-104 일대 재개발', d: '2026-11-18', org: '서울특별시', u: 'https://news.seoul.go.kr/citybuild/archives/543916', c: '공급', rg: '서울 동작구', terms: [['재개발', '낡은 집…']] },
  { t: '나쁜 링크', d: '2026-11-21', org: '국토교통부', u: 'javascript:alert(1)', c: '공급' }] };
const PG = B.pnewsGroups(PNM);
check('새 발표: 종류 순(정책→교통→공급), 빈 종류 빼고, 고정 문장', PG.map(g => [g.c, g.note, g.items.length]), [['정책', '정책 문장', 1], ['공급', '공급 문장', 2]]);
check('새 발표: 작은 줄(부처·날짜·작은 종류·지역)·용어', [PG[0].items[0].meta, PG[1].items[0].meta, PG[0].items[0].terms.length], ['국토교통부 · 11/20 발표 · 세금', '서울특별시 · 11/18 발표 · 서울 동작구', 1]);
check('새 발표: https 가 아닌 링크는 버림', PG[1].items[1].u, '');
check('새 발표: 없으면 빈 목록(칸 숨김)', [B.pnewsGroups(null).length, B.pnewsGroups({ items: [] }).length], [0, 0]);
check('새 발표 기간', [B.pnewsWin(PNM), B.pnewsWin(null)], ['11/20~11/21', '']);
const AU = {}; new Function('window', 'addEventListener', 'localStorage', require('fs').readFileSync(require('path').join(__dirname, '../assets/auth.js'), 'utf8'))(AU, () => {}, { getItem: () => null, setItem() {} });
check('머리줄 이름: 기호·빈 값이면 내 정보', ['장대장', '.', '', ' ..', 'kim', '홍길동이름이아주아주긴사람입니다'].map(AU.JDJ_AUTH.chipName), ['장대장 님', '내 정보', '내 정보', '내 정보', 'kim 님', '홍길동이름이아주아주긴사 님']);
/* v25 요금제 표·등록번호·급매 기준 */
check('요금제: 화면에 4개(기본·플러스·중개사용·중개사 플러스) 순서·가격', B.shownTiers().map(t => [t.id, t.label, t.amount]),
  [['brief', '기본', 3900], ['brief_plus', '플러스', 5900], ['brief_pro', '중개사용', 4900], ['brief_pro_plus', '중개사 플러스', 9900]]);
check('요금제 한도: 지역·단지·손님', B.TIERS.map(t => [t.areas, t.apts, t.customers]), [[3, 3, 0], [10, 10, 0], [10, 10, 0], [20, 30, 10]]);
check('중개사 요금제만 등록번호·런칭가, 급매 기준·주간 리포트는 중개사 플러스만', B.TIERS.map(t => [t.broker, t.launch, t.urgPick, t.weekly]),
  [[false, false, false, false], [false, false, false, false], [true, true, false, false], [true, true, true, true]]);
check('저장 최대 = 가장 큰 요금제', B.MAX, { areas: 20, apts: 30 });
check('show:false 요금제는 화면에서 빠짐', (() => { B.TIERS.push({ id: 'x', show: false }); const n = B.shownTiers().length; B.TIERS.pop(); return n; })(), 4);
check('요금제 설명은 쉬운 말(내부 용어 없음)', B.TIERS.every(t => t.inc.every(x => !/tier|plan|id|API|시험|검증|채점/i.test(x))), true);
check('등록번호: 새 형식·옛 형식·틀린 것', ['11680-2020-00123', '제 11680 2020 00123 호', '서울강남-1234', '11680-2030-00123', '99999-2020-00123', '010-1234-5678', '123-45-67890', 'abcd'].map(x => { const r = B.brokerNo(x, 2026); return r.ok ? r.kind + ':' + r.norm : 'X'; }),
  ['new:11680-2020-00123', 'new:11680-2020-00123', 'old:서울강남-1234', 'X', 'X', 'X', 'X', 'X']);
const SU = { urgent: [{ a: '가', disc: -12 }, { a: '나', disc: -25 }], urgent_lo: [{ a: '다', disc: -7 }, { a: '라', disc: -5.2 }] };
check('급매 기준: 기본 10%는 자료 그대로, 6%면 넓게, 15%면 좁게', [10, 6, 5, 15, undefined].map(t => B.urgentFor(SU, t).map(u => u.a).join('')), ['나가', '나가다', '나가다라', '나', '나가']);
check('내 관심 단지 급매도 같은 기준', B.mine(SU, ['다'], 6).urgent.map(u => u.a), ['다']);
check('급매 기준 저장값 없으면 10%', B.myUrg(), 10);
/* v29 웹 브리핑 광고 자리·광고주 통계 */
const BA = require('../assets/brief-ad.js');
const adH = BA.html({ adv: '좋은은행', title: '주담대 <b>비교</b>', desc: '3분 확인', url: 'https://example.com/x' });
check('광고 자리: 광고 표시·광고주·https 링크·글 이스케이프', [/>광고</.test(adH), /좋은은행/.test(adH), /href="https:\/\/example.com\/x"/.test(adH), /&lt;b&gt;/.test(adH), /sponsored/.test(adH)], [true, true, true, true, true]);
check('광고 자리: 광고 없거나 http 링크면 비움', [BA.html(null), BA.html({ title: 't', url: 'http://x.com' })], ['', '']);
globalThis.window = globalThis.window || {}; const BS = require('../assets/brief-stat.js');
check('광고주 통계: 메일 광고 동의자 수(있을 때만)', [/메일 광고 받는 구독자\(광고성 정보·이른 아침 광고 모두 동의\) 12명/.test(BS.html({ n: 40, amAd: 12, at: '2026-11-28' })), /메일 광고/.test(BS.html({ n: 40, amAd: null, at: '2026-11-28' }))], [true, false]);
/* QA 2026-11-21: 자동 결제가 없는데 '다음 결제가 미뤄진다'고 하거나, 4,900원 중개사용을 5,900원 플러스보다 '높은' 요금제로 오해하게 하는 말 */
{
  const rd = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  const pages = ['brief/index.html', 'brief/subscribe/index.html', 'brief/manage/index.html', 'terms/index.html'].map(rd).join('\n');
  check('구독 화면: 자동 결제 없음과 맞게(다음 결제 미룸 표현 없음)', /다음 결제가/.test(pages), false);
  check('약관: 친구 초대 무료 기간 = 지금 이용권이 끝난 다음 날부터 무료 1개월', /지금 이용권이 끝난 다음 날부터 무료 1개월이 이어져요/.test(rd('terms/index.html')), true);
  { const su = rd('brief/subscribe/index.html');
    check('구독 화면: 체험 전이면 맨 위 체험 안내·시작 버튼, 요금제는 접고 결제는 보조 버튼', [/결제 수단 없이 시작<\/span> · <span>자동 결제 없음/.test(su), /id="trialTop"/.test(su), /체험이 끝난 뒤 계속 받고 싶을 때 고르는 요금제예요/.test(su), /지금은 결제되지 않아요/.test(su), /class="btn ghost" id="pay"/.test(su), /const TR = \(!st\.trialUsed && !st\.active\)/.test(su)], [true, true, true, true, true, true]); }
  check("구독 화면: 요금제 올리기·내리기는 '월 요금' 기준으로", [/더 높은 요금제|더 낮은 요금제/.test(pages.replace(rd('terms/index.html'), '')), /월 요금이 더 비싼 요금제/.test(pages)], [false, true]);
}
/* 운영자 [시·도마다 대표 지역 1곳씩 한 번에 넣기] — 지금 자료의 시·도 이름(통합·특별자치도)으로 17곳을 찾고, 강남구는 그대로·겹치지 않게 */
{
  const fs = require('fs'), rd = f => fs.readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  const SDN = { '서울': '서울특별시', '부산': '부산광역시', '대구': '대구광역시', '인천': '인천광역시', '광주': '전남광주통합특별시', '대전': '대전광역시', '울산': '울산광역시', '세종': '세종특별자치시', '경기': '경기도', '강원': '강원특별자치도', '충청북': '충청북도', '충청남': '충청남도', '전북': '전북특별자치도', '전남': '전남광주통합특별시', '경상북': '경상북도', '경상남': '경상남도', '제주': '제주특별자치도' };
  const SGF = {}; B.REP.forEach(([k, n], i) => { SGF[String(10000 + i)] = { sido: SDN[k[0]], name: n }; });
  SGF['99001'] = { sido: '부산광역시', name: '남구' }; SGF['99002'] = { sido: '전남광주통합특별시', name: '남구' };   // 같은 이름 다른 시·도는 고르지 않음
  const cur = [{ g: '10000', gn: '강남구', sd: '서울특별시', dn: '' }, { g: '10001', gn: '해운대구', sd: '부산광역시', dn: '우동' }];
  const x = B.repAreas(SGF, cur, 300);
  check('대표 지역: 17곳 목록', B.REP.length, 17);
  check('대표 지역: 강남구 그대로 + 16곳 더함(겹침 없음)', [x.added, x.areas.length, x.areas[0].gn, x.missing, new Set(x.areas.map(a => a.g + '-' + a.dn)).size], [16, 18, '강남구', [], 18]);
  check('대표 지역: 울산 남구는 울산 것만', x.areas.filter(a => a.gn === '남구').map(a => a.sd), ['울산광역시']);
  check('대표 지역: 두 번 눌러도 그대로', B.repAreas(SGF, x.areas, 300).added, 0);
  check('대표 지역: 한도 넘으면 거기까지', B.repAreas(SGF, cur, 5).areas.length, 5);
  check('대표 지역: 자료에 없으면 못 찾은 곳으로', B.repAreas({}, [], 300).missing.length, 17);
  check('대표 지역: 옛 시·도 이름(광주광역시·전라남도·강원도)도 찾음', B.repAreas({ a: { sido: '광주광역시', name: '서구' }, b: { sido: '전라남도', name: '여수시' }, c: { sido: '강원도', name: '춘천시' } }, [], 300).added, 3);
  const IXP = process.env.JDJ_INDEX || require('path').join(require('./verdict.js').real(['index.json']), 'index.json');   // 실제 자료로도 확인: JDJ_INDEX=/경로/data/index.json node tools/brief-web-test.js
  if (IXP && fs.existsSync(IXP)) { const r = B.repAreas(JSON.parse(fs.readFileSync(IXP, 'utf8')).sgg, [], 300); check('대표 지역: 실제 index.json 에서 17곳 모두 찾음', [r.added, r.missing], [17, []]); }
  const mg = rd('brief/manage/index.html'), su2 = rd('brief/subscribe/index.html');
  check('대표 지역 버튼: 운영자 모드(서버 adm)일 때만 그림', [/\$\{r\.adm \? `<div class="repBox"/.test(mg), /\$\{st\.adm \? `<div class="repBox"/.test(su2), /시·도마다 대표 지역 1곳씩 한 번에 넣기/.test(mg)], [true, true, true]);
}
const pg0 = () => require('fs').readFileSync(require('path').join(__dirname, '..', 'brief/index.html'), 'utf8');
/* 문장·이름표가 말하는 것 = 실제 자료(2026-11-26 '가장 비싼 신고가' 오류 뒤 점검) */
{
  // 엔진이 목록을 40건으로 자른 동네(평택시 43건 → 목록 40건): 건수는 전체 수(S.ntr·S.nhi·동 칸)로
  const T = Array.from({ length: 40 }, (_, i) => ({ d: i < 39 ? '비전동' : '서정동', a: 'x' + i, b: '84㎡대', p: 30000 + i, dt: 20261120, hi: i < 2 ? 1 : 0 }));
  const S2 = { name: '평택시', trades: T, ntr: 43, nhi: 2, more: 3, dongs: [['비전동', 40, 2, 0], ['서정동', 3, 0, 0]], rents: [], lines: { '': { fact: '평택시에서 어제 새로 올라온 매매 거래는 43건이에요.' } }, pro: {} };
  const a = B.scope(S2, ''), b = B.scope(S2, '서정동');
  check('잘린 목록: 구 전체 건수 = 엔진 전체 수(오늘의 한 줄과 같음)', [a.n, a.nhi, a.more, a.trades.length], [43, 2, 3, 40]);
  check('잘린 목록: 동 건수 = 동 칸 전체 수, 목록 밖 건수 표시', [b.n, b.more, b.trades.length], [3, 2, 1]);
  check('카드 숫자 = 전체 수', B.card(S2, '', false).stats.slice(0, 2).map(x => x.v), ['43건', '2건']);
  // 신고가 TOP(상승률 순) 첫 줄 ≠ 가장 비싼 신고가
  const K = { hi: [{ a: '한효', p: 40000, up: 292.2 }, { a: '더샵', p: 342000, up: 5.2 }, { a: '직거래', p: 900000, up: 1, x: 1 }],
              drop: [{ a: '보통', p: 90000, dr: -12 }, { a: '의심', p: 50000, dr: -45, sus: 1 }, { a: '큰하락', p: 80000, dr: -25 }] };
  const pk = B.marketPicks(K);
  check('카드 \'가장 비싼 신고가\' = 금액 1위(직거래도 후보 — 대표 12/21 10:45), 목록 첫 줄 아님', [pk.pricey.a, pk.pricey.x], ['직거래', 1]);
  check('직거래 1위면 그다음 중개 거래 신고가 2건(금액 순)', pk.next.map(x => x.a), ['더샵', '한효']);
  check('특수 거래 의심은 가장 비싼 후보에서 뺌', B.marketPicks({ hi: [{ a: '더샵', p: 342000 }, { a: '의심', p: 900000, sus: 1 }] }).pricey.a, '더샵');
  check('직거래 아니면 다음 거래 없음', B.marketPicks({ hi: [{ a: '더샵', p: 342000 }, { a: '직', p: 1, x: 1 }] }).next, []);
  check('엔진 himax_next 가 있으면 그것을 씀', B.marketPicks({ himax: { a: '엔진', x: 1 }, himax_next: [{ a: 'n1' }] }).next.map(x => x.a), ['n1']);
  check('다음 거래 문장(엔진 rep_next_text 와 같은 말)', B.nextText({ a: '가', b: '84㎡대', d: '가동', p: 350000, x: 1 }, [{ a: '가', b: '84㎡대', d: '가동', p: 342000, dt: 20261203 }, { sd: '서울', gn: '강남구', a: '나', b: '84㎡대', d: '나동', p: 338000, dt: 20261128 }]),
    '중개 거래 신고가로는 34억 2,000만 원(12/3), 서울 강남구 나 84㎡대 33억 8,000만 원(11/28)이에요.');
  check('직거래뿐이면 중개 거래 없다고', B.nextText({ a: '가', x: 1 }, []), '중개 거래 신고가는 이번에 없어요.');
  check('브리핑 카드: 직거래 표기 + 다음 거래 줄', [pg0().includes("x.x ? ' · 직거래' : ''"), pg0().includes('B.nextText(h, pk.next)')], [true, true]);
  check('엔진 himax 가 있으면 그것을 씀', B.marketPicks(Object.assign({ himax: { a: '엔진' } }, K)).pricey.a, '엔진');
  check('카드 \'가장 큰 하락\' = 하락률 1위(특수 거래 의심 제외)', pk.drop.a, '큰하락');
  check('예측 성적: 틀린 해에 두 번 부정(−%p 덜) 안 함', [B.scoreText({ m: '2024-05', h: 2, diff: -1.23 }), B.scoreText({ m: '2024-05', h: 2, diff: 2.5 })],
    ['2024-05에 공개한 2년 예측을 실제 결과와 맞춰 보니, 미래가치 상위 20% 단지가 하위 20%보다 1.2%p 덜 올랐어요(틀림).', '2024-05에 공개한 2년 예측을 실제 결과와 맞춰 보니, 미래가치 상위 20% 단지가 하위 20%보다 2.5%p 더 올랐어요(맞음).']);
  check('신고가 꼬리표: 특수 거래 의심·비교 거래 적음', [B.tags({ hi: 1, sus: 1 }).map(x => x.t), B.tags({ hi: 1, thin: 1 }).map(x => x.t)], [['신고가', '특수 거래 의심'], ['신고가', '비교 거래 적음']]);
  const TD = require('../assets/today-core.js');
  check('첫 화면 카드 꼬리표: 비교 거래 적음', TD.tags({ up: 292.2, thin: 1 }).map(x => x.t), ['신고가', '비교 거래 적음']);
  check('브리핑 화면: 신고가 TOP 목록에 비교 거래 적음 꼬리표', pg0().includes("x.thin ? '비교 거래 적음'"), true);
  // 정렬 설명 이름표 = 실제 정렬(엔진 brief.market_trades: 신고가 TOP 은 1억 원 이상·이전 최고가 대비 상승률 순, 큰 하락은 하락률 순)
  const pg = pg0();
  check('브리핑 화면: 신고가 TOP 을 \'금액 순\'으로 설명하지 않음', [/신고가[^<]{0,40}금액 순/.test(pg), pg.includes('이전 최고가보다 많이 오른 순')], [false, true]);
  check('브리핑 화면: 카드의 최상급 이름표는 marketPicks 값으로만(목록 [0] 아님)', [/k\.hi \|\| \[\]\)\[0\]/.test(pg), /\(k\.drop \|\| \[\]\)\[0\]/.test(pg), pg.includes('B.marketPicks(k)')], [false, false, true]);
}
console.log(`모닝 브리핑 화면 계산 검증: ${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
