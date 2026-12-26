/* 질문 이해 대량 시험(층 A — 비용 0원, 실제 AI 안 부름) — 실행: node tools/asst-understand-test.js [--show=갈래] [--n=숫자]
   대표 12/12 08:06 "질문 자체를 잘 이해를 못하고 있다. 수천 수만 번의 질문과 답변 … 오류는 다 고쳐야" — '가장동' 오류는 질문이 다양하지 않아 못 잡은 것.
   모든 시·도·시·군·구 이름 × 고민(시세·순위·거래량·취득세·양도세·종부세·증여·상속·대출·전세 안전·월세 전환·갈아타기·중개보수·청약·재건축) × 주택 종류(아파트·빌라·단독·오피스텔·상가·건물·토지)
   × 말 바꿈(존댓말·반말·줄임·붙여 쓰기·오타 섞기·어순 바꾸기·금액 표기 10억/1.5억/15000만원/3억5천) × 이름 충돌 동(가장동·제일동·신동·중동·남동·대신동…)을 만들어
   화면 이해 층(guide-core chatStart 고민 고르기 · guide-core moneys 금액 읽기 · asst-rank 순위 의도·지역 읽기)을 그대로 통과시킴.
   검사: ① 고민이 맞는 갈래 ② 순위 질문만 순위 의도(다른 고민에 '가장'이 섞여도 아님) ③ 말한 지역을 그대로 읽음(지역 밖으로 새지 않음) ④ 금액을 정확히 읽음 ⑤ 이름 충돌 동이 순위·지역으로 새지 않음.
   갈래별 실패 수는 기준선(BASE) 이하여야 통과 — 새로 생긴 오류는 바로 빨간불, 고친 갈래는 기준선을 낮춤(ratchet). 운영 적응형 시험 횟수에는 합산하지 않음(1-0-6 보조 시험). */
'use strict';
const fs = require('fs'), path = require('path');
const G = require('../assets/guide-core.js'), R = require('../assets/asst-rank.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide', 'scenarios.json'), 'utf8'));
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'asst-rank.json'), 'utf8'));
const IX = { sido: FX.sido, sgg: FX.sgg, months: FX.months };
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const SHOW = arg('show') || '', LIMIT = +(arg('n') || 0);

/* 결정적 난수(매번 같은 질문) */
let seed = 20261212; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = a => a[Math.floor(rnd() * a.length)];

/* 지역: 시·도 짧은 이름 + 같은 이름 없는 시·군·구 + 시·도 + 구 */
const byName = {}; Object.entries(FX.sgg).forEach(([c, g]) => { (byName[g.name] = byName[g.name] || []).push(c); });
const sdShort = n => (FX.sido.find(x => x.name === n) || {}).short || n;
const sdId = n => (FX.sido.find(x => x.name === n) || {}).id || '';
const REG = [];
FX.sido.forEach(s => REG.push({ w: s.short === '전남광주' ? '광주' : s.short, kind: 'sido', id: s.id }));
Object.entries(FX.sgg).forEach(([code, g]) => {
  const one = Object.values(FX.sgg).filter(x => x.sido === g.sido).length === 1;
  if (one) return;
  if (byName[g.name].length === 1) REG.push({ w: g.name, kind: 'sgg', code, id: sdId(g.sido) });
  REG.push({ w: `${sdShort(g.sido)} ${g.name}`, kind: 'sgg', code, id: sdId(g.sido) });
});
const PRICES = [['10억', 100000], ['5억', 50000], ['1.5억', 15000], ['15000만원', 15000], ['3억5천', 35000], ['8억 5천만 원', 85000], ['25억', 250000], ['7억원', 70000], ['2억 3천', 23000]];
const TYPES = ['아파트', '빌라', '단독주택', '오피스텔', '상가', '꼬마빌딩', '토지'];
/* calc #385: 상가·건물·토지·오피스텔 매수 대출은 주택 대출 시나리오(loan_limit 등)로 시작하지 않고 확인 방법 안내 카드(infoAnswer scope_loan) */
const NONHOUSE_T = /^(오피스텔|상가|꼬마빌딩|토지)$/;
/* 고민: [이름, 기대 갈래(scenario id 중 하나), 문장 틀들({R} 지역 {T} 종류 {P} 금액)] */
const TOPIC = [
  ['acq_tax', ['acq_tax', 'buy_cost'], ['{R} {T} {P}에 사면 취득세 얼마예요', '{P} {T} 취득세 얼마야 {R}', '{R}에서 {T} {P} 매수하면 취득세랑 부대비용', '취득세 {P} {T} {R}']],
  ['transfer_tax', ['transfer_tax', 'sell_when', 'exempt', 'temp2', 'multi_order'], ['{R} {T} {P}에 팔면 양도세 얼마나 나와요', '{P}에 {T} 팔면 양도세 {R}', '양도세 계산 {R} {T} 매도가 {P}', '{R} {T} 팔 때 양도소득세']],
  ['prop_tax', ['prop_tax'], ['{R} {T} 공시가격 {P}이면 종부세 얼마', '{P} {T} 보유세 종부세 {R}', '{R} {T} 재산세 종부세 계산']],
  ['gift', ['gift_when'], ['{R} {T} {P} 자녀에게 증여하면 세금', '{T} 증여세 {P} 아들한테 {R}', '{R} {T}를 딸한테 증여할까 고민']],
  ['loan', ['loan_limit', 'special_loan', 'budget', 'first_home', 'budget_apts'], ['{R} {T} {P} 대출 얼마나 나와요', '{P} {T} 주담대 한도 {R}', '{R}에서 {P}짜리 {T} 살 때 대출 한도']],
  ['jeonse_safe', ['deposit_safe', 'contract_check'], ['{R} {T} 전세 {P} 들어가도 안전할까요', '전세사기 걱정돼요 {R} {T} 보증금 {P}', '{R} {T} 전세 {P} 깡통전세 아닌가요']],
  ['wolse', ['wolse_conv', 'rent_raise'], ['{R} {T} 전세 {P}를 월세로 바꾸면 얼마', '전세 {P} 월세 전환 {R} {T}', '{R} {T} 전월세 전환율 전세 {P}']],
  ['switch', ['switch_order', 'multi_order', 'sell_when', 'buy_when', 'move_time'], ['{R} {T} 팔고 다른 데로 갈아타기 하고 싶어요', '{R}에서 갈아타기 순서 팔고 살까 사고 팔까', '{R} {T} {P}에 팔고 갈아타기']],
  ['broker', ['broker_fee'], ['{R} {T} {P} 중개보수 얼마예요', '{P} {T} 복비 {R}', '{R} {T} 매매 {P} 중개수수료']],
  ['chungyak', ['cy_where'], ['{R} 청약 가점 계산해줘', '{R} 아파트 청약 넣을 수 있는 곳', '청약 가점 몇 점이면 {R} 당첨']],
  ['redev', ['redev_stage', 'redev_budget', 'rebuild_live'], ['{R} 재건축 단계 어디까지 왔어요', '{R} 재개발 분담금 얼마나 나와요', '{R} 재건축 들어가면 이주는 언제']]];
const RANK = [['가장 비싼', 'hi'], ['제일 비싼', 'hi'], ['젤 비싼', 'hi'], ['가장 싼', 'lo'], ['제일 저렴한', 'lo'], ['거래 제일 많은', 'vol'], ['평당가 가장 비싼', 'pp'], ['최고로 비싼', 'hi']];
const RTAIL = ['아파트는?', '아파트 어디야', '아파트 알려줘', '아파트 순위', '단지 top 5', '아파트 어디에요?'];
/* 말 바꿈 */
const POL = [s => s, s => s + '?', s => s.replace(/예요$|에요$|요$/, '') + ' 알려줘', s => '혹시 ' + s, s => s + 'ㅠㅠ', s => '근데 ' + s + '요', s => s.replace(/\s+/g, ''), s => s.replace(/얼마/, '얼마쯤'), s => s + ' 궁금합니다'];
const COLL = ['가장동', '제일동', '신동', '중동', '남동', '대신동', '중앙동', '역삼동', '시장동', '최고동'];

const cases = [];
const add = c => { if (!LIMIT || cases.length < LIMIT) cases.push(c); };
/* ① 고민 × 지역 × 종류 × 금액 × 말 바꿈 */
for (const rg of REG) for (const [k, want, tpls] of TOPIC) {
  const n = rg.kind === 'sido' ? 24 : 7;
  for (let i = 0; i < n; i++) {
    const T = k === 'chungyak' || k === 'redev' ? '아파트' : pick(TYPES), P = pick(PRICES), tp = pick(tpls), pol = pick(POL);
    const q = pol(tp.replace('{R}', rg.w).replace('{T}', T).replace('{P}', P[0]));
    add({ g: 'topic', k, q, want: k === 'loan' && NONHOUSE_T.test(T) ? [''] : want, scope: k === 'loan' && NONHOUSE_T.test(T), rg, money: tp.indexOf('{P}') >= 0 && pol !== POL[6] ? P[1] : null });
  }
}
/* ② 순위 × 지역 × 말 바꿈 */
for (const rg of REG) for (const [w, m] of RANK) for (let v = 0; v < 2; v++) { const pol = pick(POL.slice(0, 6)); add({ g: 'rank', q: pol(`${rg.w}${pick(['', '에서', '에서는'])} ${w} ${pick(RTAIL)}`), m, rg }); }
/* ③ 다른 고민에 '가장·제일'이 섞여도 순위 아님 */
for (const rg of REG.filter((x, i) => i % 3 === 0)) for (const [k, want0, tpls] of TOPIC) { const T3 = pick(TYPES), want = k === 'loan' && NONHOUSE_T.test(T3) ? [''] : want0; add({ g: 'notrank', k, q: `${rg.w} ${T3} ${pick(['가장 중요한 게 뭐예요', '제일 먼저 뭘 봐야 해요', '가장 큰 걱정은'])} ${tpls[0].replace(/\{R\}\s*/, '').replace('{T}', '').replace('{P}', pick(PRICES)[0]).trim()}`, want, rg }); }
/* ⑤ 규칙 가로채기 0건(대표 12/12 13:13 '서울에서 제일 비싼 건물은?'): 아파트가 아닌 순위 질문은 아파트 순위 카드로 가로채지 않음(실제 AI 가 자료 범위를 말하고 대안 제시) */
const NONAPT = ['건물', '빌딩', '꼬마빌딩', '상가', '상가건물', '오피스텔', '땅', '토지', '빌라', '단독주택', '다가구', '공장', '창고', '지식산업센터', '분양권'];
for (const rg of REG.filter((x, i) => i % 2 === 0)) for (const ty of NONAPT) { const [w] = pick(RANK); add({ g: 'hijack', q: pick(POL.slice(0, 6))(`${rg.w}${pick(['', '에서'])} ${w} ${ty}${pick(['은?', ' 어디야', ' 알려줘', '는 어디예요', ' 순위'])}`) }); }
/* ④ 이름 충돌 동 */
for (const dn of COLL) for (const t of ['{D} 아파트 시세', '{D} {T} 전세 얼마', '{D} 아파트 실거래가', '{D}에 있는 빌라 월세', '{D} 재건축']) add({ g: 'coll', q: t.replace('{D}', dn).replace('{T}', pick(TYPES)) });

/* ---------- 검사 ---------- */
const BASE = { hijack: 0, topic: 0, topic_money: 0, topic_region: 0, topic_rank: 0, rank: 0, rank_region: 0, notrank: 0, notrank_topic: 0, coll: 0 };
const BASE_FILE = path.join(__dirname, 'fixtures', 'asst-understand-base.json');
try { Object.assign(BASE, JSON.parse(fs.readFileSync(BASE_FILE, 'utf8'))); } catch (e) {}
const fails = {}, ex = {};
const bad = (k, c, got) => { fails[k] = (fails[k] || 0) + 1; (ex[k] = ex[k] || []).length < 6 && ex[k].push({ q: c.q, got }); };
/* '광주시'만(경기 말 없이)은 경기 광주시·광주광역시 두 곳 — 되묻기(amb)에 그 곳이 들어 있으면 맞음(대표 12/26 09:38) */
const regOk = (c, rg) => rg && (c.rg.kind === 'sido' ? rg.id === c.rg.id && (rg.kind === 'sido' || rg.kind === 'sgg') : (rg.kind === 'sgg' && rg.codes.indexOf(c.rg.code) >= 0) || (rg.kind === 'amb' && /광주시/.test(c.q) && rg.cands.some(x => String(x.code).split(',').indexOf(String(c.rg.code)) >= 0)));
const ctx = { today: '2026-12-12' };
const t0 = Date.now();
for (const c of cases) {
  if (c.g === 'topic' || c.g === 'notrank') {
    let s = null; try { s = G.chatStart(c.q, D, ctx, {}); } catch (e) { s = null; }
    const id = s && s.id || '';
    if (c.want.indexOf(id) < 0) bad(c.g === 'topic' ? 'topic' : 'notrank_topic', c, id || '(고민 못 고름)');
    if (c.scope) { const ia = G.infoAnswer(c.q); if (!(ia && ia.id === 'scope_loan')) bad('topic', c, '안내 카드 아님: ' + (ia && ia.id)); }   // calc #385
    if (R.intent(c.q)) bad(c.g === 'topic' ? 'topic_rank' : 'notrank', c, R.intent(c.q));
    if (c.g === 'topic') {
      const rg = R.regionOf(c.q, IX); if (!regOk(c, rg)) bad('topic_region', c, rg);
      if (c.money) { const ms = (G.moneys ? G.moneys(c.q) : []).map(x => x.v); if (ms.indexOf(c.money) < 0) bad('topic_money', c, ms); }
    }
  } else if (c.g === 'rank') {
    const it = R.intent(c.q); if (!it || it.metric !== c.m) bad('rank', c, it);
    const rg = R.regionOf(c.q, IX); if (!regOk(c, rg)) bad('rank_region', c, rg);
  } else if (c.g === 'hijack') {
    if (R.intent(c.q)) bad('hijack', c, R.intent(c.q));
  } else if (c.g === 'coll') {
    if (R.intent(c.q)) bad('coll', c, R.intent(c.q));
    const rg = R.regionOf(c.q, IX); if (rg && rg.kind !== 'amb' && /^(가장|제일|최고)/.test(c.q)) bad('coll', c, rg);
  }
}
const ms = Date.now() - t0;
const cnt = {}; cases.forEach(c => { cnt[c.g] = (cnt[c.g] || 0) + 1; });
console.log(`질문 ${cases.length.toLocaleString()}개 생성(${JSON.stringify(cnt)}) · ${ms}ms`);
let over = 0;
Object.keys(BASE).forEach(k => { const n = fails[k] || 0; const st = n > BASE[k] ? '기준선 넘음' : n < BASE[k] ? '줄었음(기준선 낮추기)' : ''; if (n || BASE[k]) console.log(`  ${k}: 실패 ${n}(기준선 ${BASE[k]}) ${st}`); if (n > BASE[k]) over++; if ((SHOW === k || (n > BASE[k])) && ex[k]) ex[k].forEach(e => console.log('     예:', JSON.stringify(e).slice(0, 260))); });
if (arg('write-base')) { fs.writeFileSync(BASE_FILE, JSON.stringify(Object.fromEntries(Object.keys(BASE).map(k => [k, fails[k] || 0])), null, 1)); console.log('기준선 저장'); }
const total = Object.values(fails).reduce((a, b) => a + b, 0);
console.log(`asst-understand(질문 이해 대량 — 층 A): 질문 ${cases.length}개 · 실패 ${total}건 · 기준선 넘은 갈래 ${over}개`);
if (over) process.exitCode = 1;
