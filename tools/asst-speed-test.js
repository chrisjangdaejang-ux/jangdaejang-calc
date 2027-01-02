/* 내 비서 답 속도 회귀 시험(대표 12/9 '단순 조회 95%는 3초 안') — 실행: node tools/asst-speed-test.js </dev/null
   시간은 기계마다 달라 느슨한 상한만 두고, 대신 '얼마나 많이 받고 얼마나 많이 도는지' 구조 지표를 본다.
   ① 단지 전월세 조각(rent/q/{구}/{b}.json — 엔진 rent_site.py q_bucket): 조각 번호 식이 엔진과 같음, 단지 전세 답이 구 파일(최대 3MB)을 받지 않음,
      조각이 아직 없으면(자료 생성 전) 한 번만 실패하고 구 파일로, 조각으로 낸 답 = 구 파일로 낸 답
   ② 상담 주제 말뿐인 문장('리모델링하면 수익 어때?')은 단지 이름 찾기(전국 목록)를 건너뜀 — 단지 이름·오타가 있으면 그대로 찾음
   ③ 오타 단지 찾기(fuzzy): 편집 거리 계산을 두 글자(자모) 겹침 하한으로 거른 뒤만 — 결과는 전부 계산과 같고 계산 횟수는 단지 수보다 훨씬 적음
   ④ 화면 연결: guide.js·assistant/index.html 이 조각 받기(loadRentDj)를 넘기고, 주제 말 문장은 단지 찾기·되짚기(dnames)를 건너뜀
   실제 자료(../jangdaejang-data 또는 JDJ_DATA_DIR)가 있으면 전국 단지 이름 7만여 개로 ②·③을 한 번 더 확인 */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const M = require('../assets/mine-core.js'); globalThis.JDJ_MINE = M;
const AC = require('../assets/ask-core.js'), CARD = require('../assets/asst-card.js'), AMKT = require('../assets/asst-market.js'), ATOP = require('../assets/asst-topics.js');
let ok = 0, bad = 0;
const check = (name, cond, got) => { if (cond) ok++; else { bad++; console.log('  실패: ' + name + (got !== undefined ? ' — ' + JSON.stringify(got).slice(0, 300) : '')); } };

(async () => {
  /* ① 조각 번호 — 엔진 tests/test_rent_site.py QFIX 와 같은 값 */
  check('조각 번호 = 엔진 q_bucket(잠실엘스 7·헬리오시티 0·은마 3)', [CARD.rentQ('11710', '잠실동', '잠실엘스'), CARD.rentQ('11710', '가락동', '헬리오시티'), CARD.rentQ('11680', '대치동', '은마')].join(' '),
    'rent/q/11710/7.json rent/q/11710/0.json rent/q/11680/3.json');
  check('조각 수 8 = 엔진 Q_N', CARD.RQ_N === 8);
  const G = read('assets/guide.js');
  check('guide.js 조각 식이 asst-card.js 와 같음', /h = \(Math\.imul\(h, 31\) \+ ch\.charCodeAt\(0\)\) >>> 0/.test(G) && /rent\/q\/\$\{code\}\/\$\{h % 8\}\.json/.test(G));

  /* 실제 송파구 자료 일부(tools/fixtures/asst-market.json) → 조각 만들기(엔진과 같은 식) */
  const F = JSON.parse(read('tools/fixtures/asst-market.json')), RF = F.rent['11710'];
  const shard = b => Object.assign({}, RF, { units: RF.units.filter(u => CARD.rentQ('11710', u[0], u[1]) === `rent/q/11710/${b}.json`), q: [b, 8] });
  const size = o => JSON.stringify(o).length;
  const mkGet = (have) => { const log = []; return { log, get: async (k, url) => { log.push(url); const m = /rent\/q\/(\d+)\/(\d)\.json$/.exec(url); if (m) { if (!have) throw new Error('404'); return shard(+m[2]); } if (/rent\/11710\.json$/.test(url)) return RF; throw new Error('없음 ' + url); } }; };

  const g1 = mkGet(true), L1 = CARD.rentLoader(g1.get, 'D/', null);
  const r1 = await L1('11710', '잠실동', '잠실엘스');
  check('조각이 있으면 구 파일을 받지 않음', g1.log.length === 1 && /rent\/q\/11710\/7\.json$/.test(g1.log[0]), g1.log);
  check('조각 크기 ≤ 구 파일의 1/3', size(r1) * 3 <= size(RF), [size(r1), size(RF)]);
  check('조각 안 잠실엘스 행 = 구 파일 잠실엘스 행', JSON.stringify(r1.units.filter(u => u[1] === '잠실엘스')) === JSON.stringify(RF.units.filter(u => u[1] === '잠실엘스')));
  const g2 = mkGet(false), L2 = CARD.rentLoader(g2.get, 'D/', null);
  const r2 = await L2('11710', '잠실동', '잠실엘스'); await L2('11710', '가락동', '헬리오시티');
  check('조각이 아직 없으면 한 번만 실패하고 구 파일로(다음부터 바로 구 파일)', r2 === RF && g2.log.filter(u => /rent\/q\//.test(u)).length === 1, g2.log);
  const g3 = mkGet(true), L3 = CARD.rentLoader(g3.get, 'D/', k => k === 'rent11710');
  await L3('11710', '잠실동', '잠실엘스');
  check('구 파일을 이미 받았으면 조각을 따로 받지 않음', g3.log.every(u => !/rent\/q\//.test(u)), g3.log);

  /* 같은 답: 시세 질문(asst-market) — 조각 vs 구 파일 */
  const B = JSON.parse(read('assets/bjd.json')), GR = new Map();
  Object.keys(F.price).forEach(g => { for (const [k, d] of M.groupDanji(F.price[g].units)) { d.sd = 's00'; GR.set(g + '|' + k, d); } });
  let fullN = 0;
  const base = { bjd: async () => B, loadPrice: async g => F.price[g] || null, rentIndex: async () => F.rentIndex, nameText: AC.nameText, sggName: g => ({ 11710: '송파구' })[g] || '', sggOf: () => [],
    findDanji: async n => { const r = AC.parse(n, GR), x = r.segs.find(z => z.pick); return x ? { code: x.pick.code, dong: x.pick.dong, apt: x.pick.apt, jibun: x.pick.jibun, sd: x.pick.sd } : null; } };
  const EF = Object.assign({}, base, { loadRent: async g => { fullN++; return F.rent[g] || null; } });
  const g4 = mkGet(true), ES = Object.assign({}, base, { loadRent: async g => { fullN++; return F.rent[g] || null; }, loadRentDj: CARD.rentLoader(g4.get, 'D/', null) });
  for (const q of ['잠실엘스 전세는 얼마예요?', '헬리오시티 전세 시세', '잠실엘스 월세 시세', '리센츠 59㎡ 전세']) {
    const a = await AMKT.answer(q, EF); fullN = 0;
    const b = await AMKT.answer(q, ES);
    check(`'${q}' 조각 답 = 구 파일 답, 구 파일 받지 않음`, a && b && JSON.stringify(a) === JSON.stringify(b) && fullN === 0 && /danji_/.test(b.kind), [a && a.kind, b && b.kind, fullN]);
  }
  fullN = 0; const rg = await AMKT.answer('송파구 아파트 전세 시세', ES);
  check('구 전체 전세 시세는 그대로 구 파일(조각 아님)', rg && rg.kind === 'region_jeonse' && fullN === 1, [rg && rg.kind, fullN]);

  /* 같은 답: 대화 단지 '그 집 전세는?'(asst-topics) */
  const RFD = JSON.parse(read('tools/fixtures/rent-danji.json'));
  const LOG = [{ who: 'bot', card: { head: '잠실엘스' }, dj: { apt: '잠실엘스', code: '11710', dong: '잠실동' } }];
  const ta = await ATOP.danjiRent('잠실엘스 전세는?', LOG, { loadRent: async c => RFD[c], jeonse: CARD.jeonse });
  let tn = 0; const tb = await ATOP.danjiRent('잠실엘스 전세는?', LOG, { loadRent: async c => { tn++; return RFD[c]; }, loadRentDj: async (c, dg, apt) => Object.assign({}, RFD[c], { units: RFD[c].units.filter(u => u[0] === dg && u[1] === apt) }), jeonse: CARD.jeonse });
  check('대화 단지 전세: 조각 답 = 구 파일 답, 구 파일 받지 않음', ta && tb && JSON.stringify(ta.card) === JSON.stringify(tb.card) && tn === 0, [ta && ta.card && ta.card.head, tn]);

  /* ② 상담 주제 말뿐인 문장 */
  const TOPIC = ['리모델링하면 수익 어때?', '재건축하면 얼마 벌어요?', '갭투자 괜찮아요?', '금리 내리면 집값 오를까?', '전세 사기 안 당하려면?', '집 사도 될까요?', '대출 얼마나 나와?', '청약 가점 계산해줘', '1주택자 양도세 비과세 조건', '10억 아파트 취득세', '종부세 얼마 나와?'];
  const NAME = ['잠실엘스 시세', '운마 시세', '은마 리모델링', '잠실엘쓰', '헬리오시티', '도곡랙슬 전세', '한도 시세', '상가 아파트', '계산로 78', '래미안대치팰리스 84 시세', '마래푸 전세 얼마?'];
  check('주제 말뿐인 문장 11개 → 단지 찾기 생략', TOPIC.filter(q => !AC.topicOnly(q)).length === 0, TOPIC.filter(q => !AC.topicOnly(q)));
  check('단지 이름·오타·단지 같은 말이 있으면 찾기(11개)', NAME.filter(q => AC.topicOnly(q)).length === 0, NAME.filter(q => AC.topicOnly(q)));
  check('guide.js: 주제 말 문장은 단지 찾기·되짚기(dnames) 생략', /const topicQ = !!\(root\.JDJ_ASK_CORE && root\.JDJ_ASK_CORE\.topicOnly/.test(G) && /!topicQ && \(t\.split/.test(G) && /async function dnames\(text\) \{\s*if \(!root\.JDJ_ASK \|\| \(root\.JDJ_ASK_CORE && root\.JDJ_ASK_CORE\.topicOnly/.test(G));
  check('guide.js: 시세·대화 단지 전세에 조각 받기(loadRentDj) 연결', /loadRent: rentFull, loadRentDj: rentDj,/.test(G) && /const RENTE = \{ loadRent: rentFull, loadRentDj: rentDj,/.test(G));
  const AH = read('assistant/index.html');
  check('내 비서 화면: 소식 카드 이어 묻기에도 조각 받기(ACARD.rentLoader)', /loadRentDj: ACARD && ACARD\.rentLoader \?/.test(AH));
  check('asst-card 카드 답 두 곳 모두 조각 먼저', (read('assets/asst-card.js').match(/E\.loadRentDj \? E\.loadRentDj\(f\.g, f\.dong, f\.apt\)/g) || []).length === 2);

  /* ③ 오타 찾기 — 작은 목록: 결과 = 전부 계산, 계산 횟수 */
  const mk = (apt, n) => ({ apt, n, al: [], key: apt, dong: '동' });
  const SM = new Map(['은마', '잠실엘스', '도곡렉슬', '헬리오시티', '리센츠', '트리지움', '파크리오', '래미안대치팰리스', '반포자이', '아크로리버파크'].concat(Array.from({ length: 400 }, (_, i) => '가나다라마바사아자차카타파하'[i % 14] + '빌라' + i)).map((a, i) => [a, mk(a, 400 - i)]));
  const e0 = AC.fzStat(); const fz = AC.fuzzy(SM, '잠실엘쓰'), fz2 = AC.fuzzy(SM, '운마 시세');
  check("오타 '잠실엘쓰'→잠실엘스, '운마'→은마 후보", fz && fz.pick && fz.pick.apt === '잠실엘스' && fz2 && [fz2.pick].concat(fz2.cands).some(d => d && d.apt === '은마'), [fz && fz.pick && fz.pick.apt, fz2 && fz2.cands.map(d => d.apt)]);
  check('오타 찾기 편집 거리 계산 횟수 ≤ 단지 수의 10%', AC.fzStat() - e0 <= SM.size * 2 * 0.1, AC.fzStat() - e0);

  /* 실제 자료가 있으면: 전국 단지 이름으로 ②(이름이 주제 말로 잘못 분류되지 않음)·③(시간·계산 횟수) */
  const DD = path.join(require('./verdict.js').real(Array.from({ length: 16 }, (_, i) => `price/s${String(i).padStart(2, '0')}.json`), null, ''), '..');
  if (fs.existsSync(path.join(DD, 'data', 'price', 's00.json'))) {
    const RG = new Map(); let names = 0; const wrong = new Set();
    for (let i = 0; i < 16; i++) {
      const f = path.join(DD, 'data', 'price', 's' + String(i).padStart(2, '0') + '.json'); if (!fs.existsSync(f)) continue;
      for (const [k, d] of M.groupDanji(JSON.parse(fs.readFileSync(f, 'utf8')).units.map(M.listRow))) { d.sd = 's' + i; RG.set(d.sd + '|' + k, d); for (const n of [d.apt].concat(d.al || [])) { names++; if (AC.topicOnly(n) && !AC.STOP.has(n) && !/^\d+$/.test(n)) wrong.add(n); } }
    }
    check(`실제 자료: 단지 이름 ${names.toLocaleString()}개 중 주제 말로 잘못 분류 0개`, wrong.size === 0, [...wrong].slice(0, 10));
    const e1 = AC.fzStat(), t0 = Date.now();
    const z = ['잠실엘쓰', '도곡랙슬 시세', '운마 시세', '헬리오시트'].map(q => AC.fuzzy(RG, q));
    const dt = Date.now() - t0, ed = AC.fzStat() - e1;
    check('실제 자료: 오타 4개 정답(또는 되묻기 후보)', z[0] && z[0].pick && z[0].pick.apt === '잠실엘스' && z[1] && z[1].pick && z[1].pick.apt === '도곡렉슬' && [z[2], z[3]].every((x, i) => x && [x.pick].concat(x.cands).some(d => d && d.apt === ['은마', '헬리오시티'][i])), z.map(x => x && (x.pick ? x.pick.apt : x.cands.map(d => d.apt).join(','))));
    check(`실제 자료: 오타 4개 편집 거리 계산 ${ed}번 ≤ 단지 ${RG.size.toLocaleString()}곳의 2%`, ed <= RG.size * 0.02, ed);
    check(`실제 자료: 오타 4개 ${dt}ms ≤ 3초(느슨한 상한)`, dt <= 3000, dt);
  } else console.log('(실제 자료 저장소가 옆에 없어 전국 단지 이름 확인은 건너뜀 — JDJ_DATA_DIR 로 지정 가능)');

  console.log(`\n내 비서 답 속도 구조 시험: ${ok}/${ok + bad} 통과`);
  if (bad) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
