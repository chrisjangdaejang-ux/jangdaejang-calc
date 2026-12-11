// 내 비서 — 이름으로 묻는 청약 일정에 청약홈 공고 날짜 그대로(assets/asst-notice.js, engine #239·#109 — 47 문서 7장 ①)
// 자료: tools/fixtures/asst-notice/notices.json(2026-12-09 공개 notices.json 일부, 주소 칸 뺌)
const fs = require('fs'), path = require('path');
const N = require('../assets/asst-notice.js'), J = require('./fixtures/asst-notice/notices.json');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', name, JSON.stringify(got).slice(0, 300)); } };
const T = '2026-12-10';
const A = q => N.answer(q, J, T);
const head = q => { const a = A(q); return a && a.card ? a.card.head : a && a.ask ? 'ASK' : null; };
const num = (q, k) => { const a = A(q); const x = a && a.card && a.card.nums.find(n => n.k === k); return x ? x.v : null; };

check('이름 전체 + 언제 → 공고 카드', head('서초 롯데캐슬 아트팰리스 청약 일정 언제야?') === '서초 롯데캐슬 아트팰리스 청약 일정', head('서초 롯데캐슬 아트팰리스 청약 일정 언제야?'));
check('지역 빠진 이름 + 1순위', head('롯데캐슬 아트팰리스 1순위 언제') === '서초 롯데캐슬 아트팰리스 청약 일정', head('롯데캐슬 아트팰리스 1순위 언제'));
check('1순위 날짜 = 공고 그대로', num('롯데캐슬 아트팰리스 1순위 언제', '1순위 접수') === '12월 15일(화)~16일(수)', num('롯데캐슬 아트팰리스 1순위 언제', '1순위 접수'));
check('당첨자 발표 날짜', num('송도 대광로제비앙 모아엘가 당첨자 발표 언제?', '당첨자 발표') === '12월 15일(화)', num('송도 대광로제비앙 모아엘가 당첨자 발표 언제?', '당첨자 발표'));
check('계약 기간', num('고양 한신더휴 퍼스트원 계약일 언제야', '계약') === '12월 21일(월)~23일(수)', num('고양 한신더휴 퍼스트원 계약일 언제야', '계약'));
check('영문 섞인 이름(일광 THE S)', head('일광 THE S 청약 언제 해?') === '일광 THE S 청약 일정', head('일광 THE S 청약 언제 해?'));
check('붙여 쓴 이름(천안 라크원 → 더샵 천안라크원)', head('천안 라크원 청약 언제') === '더샵 천안라크원 청약 일정', head('천안 라크원 청약 언제'));
check('괄호 안 이름(한림풀에버)', head('한림풀에버 청약 언제') === '사천선인지구 S4블록(한림풀에버) 청약 일정', head('한림풀에버 청약 언제'));
const s4 = A('세종스마트시티 엘 수자인 청약 일정');
check('여러 블록 → 고르기(라벨은 블록 이름)', s4 && s4.ask && s4.ask.quick.length === 4 && s4.ask.quick.every(x => /꽃나루마을 \d+단지/.test(x[1])), s4);
check('고른 블록 → 그 블록 하나', s4 && s4.ask && s4.ask.quick.every(x => (A(x[0].slice(1)) || {}).card && A(x[0].slice(1)).card.head.indexOf(x[1]) >= 0), s4 && s4.ask);
check('괄호 안 블록 이름만(꽃나루마을 28단지)', /28단지/.test(head('꽃나루마을 28단지 발표 언제') || ''), head('꽃나루마을 28단지 발표 언제'));
const ks = q => ((A(q) || { card: { nums: [] } }).card.nums || []).map(n => n.k);
check('큰 칸 4개(특공·1순위·발표·계약)', ks('서초 롯데캐슬 아트팰리스 청약 언제').join() === '특별공급 접수,1순위 접수,당첨자 발표,계약', ks('서초 롯데캐슬 아트팰리스 청약 언제'));
check('물은 것 맨 앞(발표)', ks('일광 THE S 당첨자 발표 언제')[0] === '당첨자 발표', ks('일광 THE S 당첨자 발표 언제'));
check('물은 것 맨 앞(계약)', ks('고양 한신더휴 퍼스트원 계약일 언제야')[0] === '계약', ks('고양 한신더휴 퍼스트원 계약일 언제야'));
check('2순위 마감은 1순위 칸 보조 줄', ((A('서초 롯데캐슬 아트팰리스 청약 언제').card.nums[1]) || {}).s === '2순위까지 12월 17일(목)', A('서초 롯데캐슬 아트팰리스 청약 언제').card.nums[1]);
check('설명 줄: 세대·입주 예정·모집공고일', /146세대 민영 · 입주 2027년 2월 예정 · 모집공고 12월 3일\(목\)/.test(A('서초 롯데캐슬 아트팰리스 청약 언제').card.ex), A('서초 롯데캐슬 아트팰리스 청약 언제').card.ex);
check('접수 끝난 공고는 다음 말이 다름', /접수는 끝났어요/.test(A('일광 THE S 청약 언제').next), A('일광 THE S 청약 언제').next);
/* 단계 — 오늘 2026-12-10 */
const ex = q => (A(q) || { card: {} }).card.ex || '';
check('접수 전', /접수 전/.test(ex('서초 롯데캐슬 아트팰리스 청약 언제')), ex('서초 롯데캐슬 아트팰리스 청약 언제'));
check('발표 대기', /당첨자 발표를 기다리는/.test(ex('일광 THE S 청약 언제')), ex('일광 THE S 청약 언제'));
check('오늘 발표', /오늘이 당첨자 발표일/.test(ex('트리븐 가흥 분양 일정')), ex('트리븐 가흥 분양 일정'));
check('계약 앞둠', /계약을 앞두고/.test(ex('고양 한신더휴 퍼스트원 청약 일정')), ex('고양 한신더휴 퍼스트원 청약 일정'));
/* 안 잡아야 하는 것 — 기존 흐름 그대로 */
for (const q of ['이번 달 청약 일정 알려줘', '래미안 원베일리 청약 언제', '푸르지오 청약 언제야', '잠실엘스 전세 시세', '서초 롯데캐슬 아트팰리스 시세', '청약 가점 계산해 줘', '롯데캐슬 청약 자격 돼?'])
  check(`안 잡음: ${q}`, A(q) === null, A(q));
/* 카드 모양 — 원문 링크·후속 주제·출처 */
const a = A('서초 롯데캐슬 아트팰리스 청약 언제');
check('청약홈 원문 링크(공고 번호)', a.links[0].ext && /applyhome\.co\.kr.*houseManageNo=/.test(a.links[0].href), a.links);
check('대상 기억(subj kind bun) → 이어 묻기', a.subj && a.subj.kind === 'bun' && a.subj.name === '서초 롯데캐슬 아트팰리스', a.subj);
check('기준 표시(청약홈 공고·갱신일)', /청약홈 입주자모집공고 · 집예보 자료 2026-12-09 갱신/.test(a.card.asOf), a.card.asOf);
check('지번 주소 안 씀(시·군·구까지)', !/\d+-\d+번지|번지/.test(JSON.stringify(a)), a.card.ex);
/* 화면 연결 */
const G = read('assets/guide.js'), SW = read('sw.js');
check('guide.js 가 asst-notice 를 불러 답함', /assets\/asst-notice\.js\?v=2/.test(G) && /JDJ_ANOTICE\.answer\(/.test(G), '');
check('서비스 워커 캐시 목록', /'\.\/assets\/asst-notice\.js\?v=2'/.test(SW), '');
console.log(`asst-notice: ${pass} 통과 · ${fail} 실패`);
if (fail) process.exit(1);
