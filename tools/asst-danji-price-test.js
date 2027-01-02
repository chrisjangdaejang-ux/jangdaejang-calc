/* 내 비서 단지+면적+시세 질문 회귀 시험(대표 12/9 '래미안대치팰리스 84 시세' → 숫자 없이 '래미안대치팰리스을 찾았어요') — 실행: node tools/asst-danji-price-test.js </dev/null
   원인: 단지·면적(84·84㎡·34평·국평)은 바르게 읽었는데, 그 평형이 최근 3개월 거래가 없으면(토지거래허가로 거래가 드문 대치동 등)
         3개월 중간값이 0 → guide.js danjiCard 가 숫자 없이 '…을 찾았어요'(조사도 받침 무시)로 끝남.
   고친 것: ① danjiFacts 가 시세 창(price-sheet)과 같은 '마지막 실거래'(M.lastDeal)·거래 드문 평형 '최근 거래'를 함께 냄 → 카드에 금액·연월·'최근 3개월 거래 없음'
            ② 물은 면적이 단지에 없으면(해운대두산위브더제니스 국평 → 99㎡대) 가장 가까운 평형으로 보고 그렇다고 한 줄
            ③ 조사는 공통 받침 판별(assets/plain-words.js J) — 래미안대치팰리스를·은마를·잠실엘스를, 영문·괄호 끝도
            ④ 이름이 같은 단지가 여럿일 때 단추가 면적·전세를 이어 보냄, asst-market 되묻기 글에 단지 이름이 두 번 나오던 것
   자료: tools/fixtures/danji-price.json(jangdaejang-data 2026-12-09 price 일부 — 래미안대치팰리스·은마·잠실엘스·해운대두산위브더제니스)
   변형 30개(단지 20곳 × 84/84㎡/34평/국평/59/25평 … × 시세/매매/전세)는 이름·면적·거래 종류를 읽는 단계까지 모두, 자료가 있는 단지는 카드 숫자까지 확인 */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const M = require('../assets/mine-core.js'), AC = require('../assets/ask-core.js'), G = require('../assets/guide-core.js'), P = require('../assets/plain-words.js');
const AMKT = require('../assets/asst-market.js');
let ok = 0, bad = 0;
const check = (name, cond, got) => { if (cond) ok++; else { bad++; console.log('  실패: ' + name + (got !== undefined ? ' — ' + JSON.stringify(got).slice(0, 300) : '')); } };

/* guide.js 안의 함수(josa·danjiCard·danjiCard0·danjiFacts)를 그대로 꺼내 실행 — 화면 코드와 같은 글자 */
const GS = read('assets/guide.js');
function grab(head) {
  const i = GS.indexOf(head); if (i < 0) throw new Error('guide.js 에 없음: ' + head);
  let d = 0, j = GS.indexOf('{', i);
  for (; j < GS.length; j++) { if (GS[j] === '{') d++; else if (GS[j] === '}') { d--; if (!d) break; } }
  return GS.slice(i, j + 1);
}
const josaSrc = (() => { const i = GS.indexOf('const josa = '), j = GS.indexOf('})());', i); return GS.slice(i, j + 6); })();
const FX = JSON.parse(read('tools/fixtures/danji-price.json'));
const make = new Function('root', 'C', 'BASE', 'DATA', 'getJ', josaSrc + '\n' + grab('function danjiCard(F, picks)') + '\n' + grab('function danjiCard0(F, picks)') + '\n' + grab('async function danjiFacts(d, IX, opt)') + '\nreturn { josa, danjiCard, danjiFacts };');
const units = FX.units;
const ROOT = { JDJ_MINE: M, JDJ_ASK_CORE: AC, JDJ_PLAIN: P, JDJ_PRICE: { loadSgg: async c => ({ units: units.filter(u => u[0] === c) }), scoreUnits: async () => [] } };
const GF = make(ROOT, () => G, '/jangdaejang-calc/', '/d/', async () => null);
const GF0 = make({ JDJ_MINE: M, JDJ_ASK_CORE: AC, JDJ_PRICE: ROOT.JDJ_PRICE }, () => G, '/jangdaejang-calc/', '/d/', async () => null);   // 홈처럼 plain-words 없는 화면
const IX = { months: FX.months, sido: [{ id: 's00', name: '서울특별시', short: '서울' }, { id: 's01', name: '부산광역시', short: '부산' }] };
const DJ = { '래미안대치팰리스': { sd: 's00', code: '11680', dong: '대치동', jibun: '1027', apt: '래미안대치팰리스' }, '은마': { sd: 's00', code: '11680', dong: '대치동', jibun: '316', apt: '은마' },
  '잠실엘스': { sd: 's00', code: '11710', dong: '잠실동', jibun: '19', apt: '잠실엘스' }, '해운대두산위브더제니스': { sd: 's01', code: '26350', dong: '우동', jibun: '1407', apt: '해운대두산위브더제니스' } };
Object.values(DJ).forEach(d => { const u = units.find(x => x[0] === d.code && x[2] === d.apt); if (u) d.jibun = u[8]; d.bands = units.filter(x => x[0] === d.code && x[2] === d.apt); d.n = d.bands.reduce((s, u) => s + (u[5] || 0), 0); });

(async () => {
  /* ① 조사(공통 받침 판별) */
  const J = P.J;
  check('을/를: 래미안대치팰리스를·은마를·잠실엘스를·e편한세상을·롯데캐슬(1단지)를·HILL을', ['래미안대치팰리스', '은마', '잠실엘스', 'e편한세상', '롯데캐슬(1단지)', 'HILL'].map(w => J(w, '을', '를')).join(' ') === '래미안대치팰리스를 은마를 잠실엘스를 e편한세상을 롯데캐슬(1단지)를 HILL을');
  check('이/가: 강남구가·송파동이·84㎡가·3단지가·101이', ['강남구', '송파동', '84㎡', '3단지', '101'].map(w => J(w, '이', '가')).join(' ') === '강남구가 송파동이 84㎡가 3단지가 101이');
  check('guide.js josa = 공통 함수와 같은 결과(plain-words 있는 화면·없는 화면)', ['래미안대치팰리스', '헬리오시티', '은마', 'SK', '롯데캐슬(1단지)', '반포자이, 은마'].every(w => GF.josa(w, '을', '를') === J(w, '을', '를') && GF0.josa(w, '을', '를') === J(w, '을', '를')),
    ['래미안대치팰리스', 'SK'].map(w => [GF.josa(w, '을', '를'), GF0.josa(w, '을', '를')]));
  check("guide.js 에 '}을 찾았어요' 같은 고정 조사 없음", !/\}을 찾았어요/.test(GS));
  check("asst-market 되묻기: 단지 이름 한 번만('송도더샵퍼스트파크가 여러 단지예요')", !/\$\{nameLeft\.join\(' '\)\}\$\{J\(/.test(read('assets/asst-market.js')));
  check('asst-market 전월세 없음 문구 조사 함수', /\$\{J\(d\.apt, '은', '는'\)\} 최근/.test(read('assets/asst-market.js')));
  check('assistant-hybrid 지역 조사(강남구가 산 날)', /\$\{J\(A\.gu \|\| '그 지역', '이\/가'\)\} 산 날/.test(read('assets/assistant-hybrid.js')));

  /* ② 변형 30개 — 이름·면적·거래 종류 읽기 */
  const V = [
    ['래미안대치팰리스 84 시세', '래미안대치팰리스', 84, 'sale'], ['래미안대치팰리스 84㎡ 매매', '래미안대치팰리스', 84, 'sale'], ['래대팰 34평 전세', '래대팰', 84, 'jeonse'],
    ['잠실엘스 84 시세', '잠실엘스', 84, 'sale'], ['잠실엘스 국평 전세', '잠실엘스', 84, 'jeonse'], ['헬리오시티 84㎡ 시세', '헬리오시티', 84, 'sale'], ['헬리오시티 59 매매', '헬리오시티', 59, 'sale'],
    ['은마 84 시세', '은마', 84, 'sale'], ['은마 31평 전세', '은마', 77, 'jeonse'], ['반포자이 84㎡ 시세', '반포자이', 84, 'sale'], ['아크로리버파크 84 매매', '아크로리버파크', 84, 'sale'],
    ['리센츠 국평 시세', '리센츠', 84, 'sale'], ['파크리오 34평 매매', '파크리오', 84, 'sale'], ['도곡렉슬 84 전세', '도곡렉슬', 84, 'jeonse'], ['고덕그라시움 59㎡ 시세', '고덕그라시움', 59, 'sale'],
    ['래미안원베일리 84 시세', '래미안원베일리', 84, 'sale'], ['경희궁자이 국평 매매', '경희궁자이', 84, 'sale'], ['마포래미안푸르지오 84 시세', '마포래미안푸르지오', 84, 'sale'],
    ['목동신시가지7단지 66㎡ 시세', '목동신시가지7단지', 66, 'sale'], ['디에이치아너힐즈 84 전세', '디에이치아너힐즈', 84, 'jeonse'], ['트리지움 25평 시세', '트리지움', 62, 'sale'],
    ['올림픽선수기자촌 34평 매매', '올림픽선수기자촌', 84, 'sale'], ['고덕아르테온 84㎡ 전세', '고덕아르테온', 84, 'jeonse'], ['래미안퍼스티지 84 시세', '래미안퍼스티지', 84, 'sale'],
    ['개포자이프레지던스 국평 시세', '개포자이프레지던스', 84, 'sale'], ['광교중흥S클래스 84 시세', '광교중흥S클래스', 84, 'sale'], ['해운대두산위브더제니스 국평 매매', '해운대두산위브더제니스', 84, 'sale'],
    ['송도더샵퍼스트파크 84 전세', '송도더샵퍼스트파크', 84, 'jeonse'], ['판교푸르지오그랑블 34평 시세', '판교푸르지오그랑블', 84, 'sale'], ['헬리오시티 국민평형 시세', '헬리오시티', 84, 'sale']];
  check('변형 30개 · 단지 20곳 이상', V.length === 30 && new Set(V.map(v => v[1].replace('래대팰', '래미안대치팰리스'))).size >= 20);
  const miss = [];
  for (const [q, name, area, deal] of V) {
    const nt = AC.nameText(q), it = AMKT.intent(q);
    const dealOk = deal === 'jeonse' ? it.deal === 'jeonse' : it.deal !== 'jeonse' && it.deal !== 'wolse';
    /* 단지 매매 시세: 단지 이름이 남아 asst-market 이 넘기고(null) → 단지 시세 카드 경로 / 전세: asst-market 단지 전월세 경로 */
    const route = !it.other && (deal === 'jeonse' ? (it.price || q.split(/\s+/).length <= 3) : true);
    if (nt.name !== name || !nt.hint || nt.hint.area !== area || !dealOk || !route || AC.topicOnly(q)) miss.push([q, nt, it.deal]);
  }
  check('30개 모두 단지 이름·면적·거래 종류를 바르게 읽음(단지 찾기 생략 안 함)', !miss.length, miss);

  /* ③ 자료가 있는 단지: 카드에 금액이 나옴(숫자 없이 '찾았어요'로 끝나지 않음) */
  const W = G.won;
  async function card(apt, area) {
    const d = Object.assign({}, DJ[apt]); const band = AC.pickBand({ bands: d.bands }, area ? { area } : null);
    const F = await GF.danjiFacts(Object.assign({}, d, { band }), IX, { fast: true, want: area });
    return { F, c: GF.danjiCard(F, [d]) };
  }
  const R84 = await card('래미안대치팰리스', 84);
  const u84 = units.find(u => u[2] === '래미안대치팰리스' && u[3] === '84㎡대'), L84 = M.lastDeal(u84, FX.months);
  check('래미안대치팰리스 84 — 최근 3개월 거래가 없어 최근 1년 대표값', M.bandSummary(u84, FX.months, units).rep.m === 12 && M.bandSummary(u84, FX.months, units).rep.n3 === 0);
  check('래미안대치팰리스 84 — 카드 첫 줄 = 내 집·지도와 같은 대표값', R84.c.head === `래미안대치팰리스 84㎡대 최근 실거래 시세는 ${W(M.bandSummary(u84, FX.months, units).price)}이에요` && L84.price > 0, R84.c.head);
  check('래미안대치팰리스 84 — 숫자 칸: 1년 값이라는 까닭 + 최근 1년 범위', R84.c.nums[0].k === '최근 시세' && /최근 1년.*최근 3개월 거래가 없어 1년 값/.test(R84.c.nums[0].s) && R84.c.nums.some(n => /^최근 1년 거래 범위\(\d+건\)$/.test(n.k)), R84.c.nums);
  check('래미안대치팰리스 84 — 기준(asOf)에 기간과 건수', /최근 1년\(.*건 가운데값/.test(R84.c.asOf || ''), R84.c.asOf);
  for (const [apt, area, re] of [['래미안대치팰리스', 84, /억/], ['래미안대치팰리스', 0, /억/], ['은마', 84, /최근 실거래 시세는 \d+억/], ['은마', 77, /최근 실거래 시세는 \d+억/], ['잠실엘스', 84, /최근 실거래 시세는 \d+억/], ['잠실엘스', 59, /59㎡대 최근 실거래 시세는 \d+억/], ['해운대두산위브더제니스', 84, /억/]]) {
    const R = await card(apt, area);
    check(`${apt}${area ? ' ' + area : ''} 시세 카드에 금액(${R.c.head})`, re.test(R.c.head) && !/찾았어요/.test(R.c.head), R.c.head);
  }
  const RH = await card('해운대두산위브더제니스', 84);
  check('해운대두산위브더제니스 국평 — 84㎡ 평형이 없어 가장 가까운 평형이라고 한 줄', /전용 84㎡ 안팎 평형은 이 단지에 거래가 없어 가장 가까운 \d+㎡대로/.test(RH.c.ex || ''), RH.c.ex);
  const RE = await card('은마', 84);
  check('은마 84 — 맞는 평형이 있으면 그런 줄 없음', !/가장 가까운/.test(RE.c.ex || ''), RE.c.ex);
  /* 자료를 못 받았을 때(F 없음)도 조사 바르게 */
  check("자료 없음 카드: '래미안대치팰리스를 찾았어요'", GF.danjiCard(null, [{ apt: '래미안대치팰리스', n: 111 }]).head === '래미안대치팰리스를 찾았어요');
  check("자료 없음 카드: '헬리오시티, 잠실엘스를 찾았어요'", GF.danjiCard(null, [{ apt: '헬리오시티', n: 1 }, { apt: '잠실엘스', n: 1 }]).head === '헬리오시티, 잠실엘스를 찾았어요');

  /* ④ 화면 연결 */
  check('guide.js: 대화·첫 화면 두 경로 모두 물은 면적(want)을 넘김', (GS.match(/danjiFacts\(dj, IX, \{ fast: true, want: res && res\.hint && res\.hint\.area \}\)/g) || []).length === 2);
  check('guide.js: 비슷한 단지 단추가 면적·전세를 이어 보냄(candTail)', /const candTail = \(res && res\.hint && res\.hint\.area/.test(GS) && /'~' \+ d\.apt \+ candTail/.test(GS));
  check('asst-market: 여러 단지 단추가 면적을 이어 보냄', /c\.apt\}\$\{band \? ` \$\{band\}㎡` : ''\} \$\{w\} 시세/.test(read('assets/asst-market.js')));

  console.log(`단지+면적+시세 질문: ${ok}개 통과, ${bad}개 실패`);
  process.exit(bad ? 1 : 0);
})();
