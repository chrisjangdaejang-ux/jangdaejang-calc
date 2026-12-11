/* 내 비서 대화 문맥·관심사·다음 행동 시험(engine #239 — 대표 2026-12-09 15:38 '정확성·응답 속도·사용자별 관심사·자연스러운 연속 상담·능동적인 해결책')
   실행: node tools/asst-ctx-test.js </dev/null
   ① asst-ctx follow — 짧게 이어 묻는 말 46개(이어 받아야 할 것 34 + 이어 받으면 안 되는 것 12)
   ② subject 만료(2시간·날짜·사용자 말 3번) ③ nearRows(같은 동·같은 면적대·거래 많은 순, 모자라면 같은 구 시세 ±25%)
   ④ nextActs — 링크가 실제 있는 화면, 3개 이하, 대출 한도 링크에 시세가 채워짐 ⑤ interest·starters — 이 기기 대화 줄만(저장·전송 코드 없음)
   ⑥ 연속 상담 실행기(tools/assistant-eval/run.js converse — 화면 guide.js 와 같은 순서, 고정 자료)로 16개 대화·34 발화
   ⑦ engine PR #262(ChatGPT 독립 회귀 6건) — 미래 날짜 기사·미래 검색 이력 제외, 동 이름만 같을 때 '단지 이름이 제목에' 라고 하지 않음
   ⑧ 아침 분양 소식 카드가 다른 단지 질문('은마 재건축 언제 돼?')을 가로채지 않음 ⑨ 화면 연결(guide.js·assistant/index.html) */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const X = require('../assets/asst-ctx.js');
let ok = 0, bad = 0;
const check = (name, cond, got) => { if (cond) ok++; else { bad++; console.log('  실패: ' + name + (got !== undefined ? ' — ' + JSON.stringify(got).slice(0, 400) : '')); } };
const NOW = Date.parse('2026-12-09T15:00:00+09:00');
const djLog = (o) => [{ who: 'me', t: '잠실엘스 시세', at: NOW - 60000 }, { who: 'bot', at: NOW - 59000, card: { head: '잠실엘스 84㎡대 최근 실거래 시세는 32억 원이에요' }, dj: { code: '11710', dong: '잠실동', apt: '잠실엘스', band: '84㎡대' },
  cx: Object.assign({ kind: 'danji', dj: { sd: 's00', code: '11710', dong: '잠실동', jibun: '19', apt: '잠실엘스', band: '84㎡대' }, deal: 'sale', px: 320000, gu: '송파구' }, o || {}) }, { who: 'bot', t: '이어서 바로 볼 수 있어요.', at: NOW - 58000 }];
const rgLog = (deal) => [{ who: 'me', t: '송파구 아파트 전세 시세', at: NOW - 60000 }, { who: 'bot', at: NOW - 59000, card: { head: '송파구 아파트 전세는 최근 3개월 중간 8억 원이에요' }, cx: { kind: 'region', rg: { n: '송파구' }, deal: deal || 'jeonse', band: '' } }];

/* ① follow */
const YES = [
  [djLog(), '그럼 전세는?', '잠실동 잠실엘스 84㎡ 전세 시세'], [djLog(), '전세는요?', '잠실동 잠실엘스 84㎡ 전세 시세'], [djLog(), '월세는?', '잠실동 잠실엘스 84㎡ 월세 시세'], [djLog(), '반전세는', '잠실동 잠실엘스 84㎡ 월세 시세'],
  [djLog(), '전셋값은 얼마야?', '잠실동 잠실엘스 84㎡ 전세 시세'], [djLog(), '그러면 전세 시세는?', '잠실동 잠실엘스 84㎡ 전세 시세'], [djLog(), '전세 가격 알려줘', '잠실동 잠실엘스 84㎡ 전세 시세'],
  [djLog(), '59는?', '잠실엘스 59㎡ 시세'], [djLog(), '59㎡는?', '잠실엘스 59㎡ 시세'], [djLog(), '25평은?', '잠실엘스 25평 시세'], [djLog(), '34평형은요?', '잠실엘스 34평 시세'], [djLog(), '114㎡ 얼마', '잠실엘스 114㎡ 시세'],
  [djLog(), '59는 전세 얼마?', '잠실엘스 59㎡ 전세 시세'], [djLog({ deal: 'jeonse' }), '59는?', '잠실엘스 59㎡ 전세 시세'],
  [djLog(), '대출 얼마나 나와?', '송파구 32억 원 아파트 대출 얼마나 나와?'], [djLog(), '그럼 취득세는?', '송파구 32억 원 아파트 취득세는?'], [djLog(), '한도는?', '송파구 32억 원 아파트 한도는?'],
  [djLog(), '종부세는?', '잠실엘스 84㎡ 종부세는?'], [djLog(), '재산세 얼마 나와?', '잠실엘스 84㎡ 재산세 얼마 나와?'], [djLog(), '보유세는요', '잠실엘스 84㎡ 보유세는요'],
  [djLog(), '강남구는?', '강남구 아파트 매매 시세'], [djLog(), '대치동은요?', '대치동 아파트 매매 시세'], [djLog(), '분당구 전세는?', '분당구 아파트 전세 시세'],
  [rgLog(), '강남구는?', '강남구 아파트 전세 시세'], [rgLog(), '서초구는요?', '서초구 아파트 전세 시세'], [rgLog(), '월세는?', '송파구 아파트 월세 시세'], [rgLog(), '매매는?', '송파구 아파트 매매 시세'],
  [rgLog(), '84㎡는?', '송파구 84㎡ 전세 시세'], [rgLog('sale'), '마포구 쪽은?', '마포구 아파트 매매 시세'], [rgLog(), '잠실동은 어때?', '잠실동 아파트 전세 시세'], [rgLog(), '수원시는?', '수원시 아파트 전세 시세']
];
for (const [L, q, want] of YES) { const r = X.follow(q, L, NOW); check(`이어 받기 '${q}' → '${want}'`, r && r.t === want, r); }
{ /* engine #168 PR #263 — 이번 말에 적은 거래 유형이 이전 문맥(전세·월세)보다 우선, '말고/아니고'로 부정한 것은 제외 */
  const cxL = (c, deal) => [{ who: 'bot', at: NOW - 1000, cx: { ...c, deal } }];
  const DJ = { kind: 'danji', dj: { apt: '시험단지', band: '84㎡대' } }, RG = { kind: 'region', rg: { n: '송파구' } };
  for (const [c, d, q, want] of [
    [DJ, 'jeonse', '59㎡는 매매 얼마?', '시험단지 59㎡ 매매 시세'], [DJ, 'wolse', '59㎡는 매매 얼마?', '시험단지 59㎡ 매매 시세'],
    [RG, 'jeonse', '59㎡는 매매 얼마?', '송파구 59㎡ 매매 시세'], [RG, 'wolse', '59㎡는 매매 얼마?', '송파구 59㎡ 매매 시세'],
    [DJ, 'sale', '59㎡는 전세 얼마?', '시험단지 59㎡ 전세 시세'], [DJ, 'jeonse', '59㎡는?', '시험단지 59㎡ 전세 시세'], [DJ, 'sale', '59㎡는?', '시험단지 59㎡ 시세'],
    [DJ, 'sale', '59㎡는 매매 말고 전세?', '시험단지 59㎡ 전세 시세'], [DJ, 'jeonse', '59㎡ 전세 말고 매매는?', '시험단지 59㎡ 매매 시세'],
    [RG, 'sale', '59㎡ 매매 아니고 월세는?', '송파구 59㎡ 월세 시세'], [DJ, 'wolse', '59㎡ 반전세는?', '시험단지 59㎡ 월세 시세'],
    [RG, 'jeonse', '강남구는 전세 말고 매매는?', '강남구 아파트 매매 시세'],
  ]) { const r = X.follow(q, cxL(c, d), NOW); check(`명시한 거래 우선(${d}) '${q}' → '${want}'`, r && r.t === want, r); }
}
for (const q of ['옆 단지랑 비교해줘', '근처 아파트랑 비교', '주변 단지는 어때?', '비교해줘']) { const r = X.follow(q, djLog(), NOW); check(`옆 단지 '${q}' → act near`, r && r.act === 'near' && r.subj.dj.apt === '잠실엘스', r); }
const NO = [
  [djLog(), '잠실엘스 전세는?'], [djLog(), '헬리오시티 시세'], [djLog(), '전세 사기 안 당하려면 어떻게 해야 하나요?'], [djLog(), '1억 대출이면?'], [djLog(), '그 단지 전세가율은?'],
  [djLog(), '84'], [djLog(), '30세는?'], [djLog(), '그건?'], [[], '전세는?'], [rgLog(), '옆 단지랑 비교해줘'], [rgLog(), '대출 얼마나 나와?'], [djLog(), '청약 가점 계산해줘']
];
for (const [L, q] of NO) { const r = X.follow(q, L, NOW); check(`이어 받지 않음 '${q}'${L.length ? '' : '(앞 대화 없음)'}`, r == null, r); }

/* ② subject 만료 */
const old = djLog().map(m => Object.assign({}, m, { at: m.at - 3 * 3600e3 }));
check('2시간 지난 대상은 버림', X.subject(old, NOW) == null);
const yday = djLog().map(m => Object.assign({}, m, { at: Date.parse('2026-12-08T23:50:00+09:00') }));
check('날짜가 바뀌면 버림(10분 전이어도)', X.subject(yday, Date.parse('2026-12-09T00:01:00+09:00')) == null);
check('사용자 말 3번 넘게 지나면 버림', X.subject(djLog().concat([1, 2, 3].map(i => ({ who: 'me', t: '다른 얘기 ' + i, at: NOW - 1000 + i }))), NOW) == null);
check('예전 대화 줄(cx 없이 dj 만) — 단지로 읽음', (s => s && s.kind === 'danji' && s.dj.apt === '은마' && s.deal === 'jeonse')(X.subject([{ who: 'bot', at: NOW - 1000, dj: { code: '11680', dong: '대치동', apt: '은마' }, card: { head: '은마 84㎡대 전세는 …' } }], NOW)));

/* ③ nearRows */
const U = [['11710', '잠실동', '잠실엘스', '84㎡대', 84, 120, [], '', '19'], ['11710', '잠실동', '리센츠', '84㎡대', 84, 140, [], '', '22'], ['11710', '잠실동', '트리지움', '84㎡대', 84, 90, [], '', '35'],
  ['11710', '잠실동', '작은단지', '84㎡대', 84, 2, [], '', '1'], ['11710', '잠실동', '리센츠', '59㎡대', 59, 300, [], '', '22'], ['11710', '신천동', '파크리오', '84㎡대', 84, 200, [], '', '1'], ['11710', '잠실동', '주공5', '84㎡대', 82, 60, [], '', '5']];
const N1 = X.nearRows(U, { dong: '잠실동', apt: '잠실엘스', band: '84㎡대' }, 3);
check('옆 단지: 같은 동·같은 면적대·거래 많은 순, 거래 3건 미만·자기 단지·다른 면적대 빼기', N1.rows.map(r => r.apt).join(',') === '리센츠,트리지움,주공5' && !N1.wide && N1.rows[0].jibun === '22', N1);
const N2 = X.nearRows(U, { dong: '신천동', apt: '파크리오', band: '84㎡대', px: 300000 }, 3, x => ({ 리센츠: 330000, 트리지움: 310000, 주공5: 420000, 잠실엘스: 320000 })[x[2]] || 0);
check('같은 동에 없으면 같은 구에서 시세 ±25% 가까운 순(넓힘 표시)', N2.wide && N2.rows.map(r => r.apt).join(',') === '트리지움,잠실엘스,리센츠', N2);

/* ④ nextActs */
const pageOk = h => { const p = h.split('?')[0]; return fs.existsSync(path.join(root, p, 'index.html')) || fs.existsSync(path.join(root, p)); };
const A1 = X.nextActs(djLog()[1].cx, null);
check('단지 매매 뒤: 전세 시세·옆 단지 단추 + 이 집 대출 한도 링크(시세·구·단지 채움)', A1.quick.map(q => q[0]).join('|') === '~잠실엘스 84㎡ 전세 시세|~옆 단지랑 비교해줘' && A1.links.length === 1 && /^loan\/\?p=320000&g=11710&n=/.test(A1.links[0].href), A1);
const A2 = X.nextActs(rgLog()[1].cx, null), A3 = X.nextActs({ kind: 'danji', dj: { apt: '헬리오시티', band: '84㎡대' }, deal: 'jeonse' }, { danji: [{ apt: '은마' }] });
check('지역 전세 뒤: 매매 시세 + 예산 화면', A2.quick[0][0] === '~송파구 아파트 매매 시세' && A2.links[0].href === 'solve/?s=budget_apts&from=chat', A2);
check('단지 전세 뒤: 매매·월세 + 전세 안전 점검, 관심 단지(은마)는 자리가 없으면 빼기', A3.quick.length + A3.links.length <= 3 && A3.links.some(l => l.href === 'jeonse/safety/'), A3);
const A4 = X.nextActs({ kind: 'danji', dj: { apt: '헬리오시티', band: '84㎡대' }, deal: 'sale' }, { danji: [{ apt: '헬리오시티' }, { apt: '은마' }] });
check('다른 관심 단지 다시 보기 한 개(3개 안)', A4.quick.some(q => q[0] === '~은마 시세') && A4.quick.length + A4.links.length <= 3, A4);
const allLinks = [A1, A2, A3, A4].reduce((a, n) => a.concat(n.links.map(l => l.href)), []);
check('다음 행동 링크는 모두 실제 있는 화면', allLinks.every(pageOk), allLinks.filter(h => !pageOk(h)));

/* ⑤ interest·starters */
const IL = djLog().concat(rgLog()).concat([{ who: 'me', t: '전세 보증금 안전할까', at: NOW - 5000 }, { who: 'me', t: '취득세 얼마', at: NOW - 4000 }, { who: 'bot', at: NOW - 40 * 864e5, cx: { kind: 'danji', dj: { apt: '아주옛날단지', code: '11110' }, deal: 'sale' } }]);
const I = X.interest(IL, NOW);
check('관심: 최근 30일 단지·지역·주제(30일 지난 것 빼기)', I.danji.map(d => d.apt).join() === '잠실엘스' && I.areas.some(a => a.n === '송파구') && I.topics.indexOf('jeonse') >= 0 && I.topics.indexOf('tax') >= 0, I);
const ST = X.starters(I);
check('첫 화면 이어 보기 단추 ≤2: 단지 다시 보기 + 지역 다시 보기', ST.length === 2 && ST[0][0] === '~잠실엘스 시세' && ST[1][0] === '~송파구 아파트 매매 시세', ST);
check('관심 없으면 이어 보기 단추 없음', X.starters(X.interest([], NOW)).length === 0);
const SRC = read('assets/asst-ctx.js');
check('asst-ctx: 저장·서버 전송 코드 없음(localStorage·fetch·sendBeacon·XMLHttpRequest)', !/localStorage|fetch\(|sendBeacon|XMLHttpRequest/.test(SRC.replace(/\/\*[\s\S]*?\*\//g, '')));
check('문구는 LABELS 한 곳(ChatGPT 다듬는 자리)', Object.keys(X.LABELS).length >= 15 && X.fill('{apt} 전세', { apt: '은마' }) === '은마 전세');

(async () => {
  /* ⑥ 연속 상담 실행기 */
  const RUN = require('./assistant-eval/run.js'), E = RUN.envOf();
  const J = [
    [['송파구 아파트 전세 시세', '월세는?', '매매는?'], ['mkt_region_jeonse', 'ctx_deal', 'mkt_region_wolse', 'ctx_deal', 'mkt_region_sale']],
    [['헬리오시티 전세 시세', '59는?'], ['mkt_danji_jeonse', 'ctx_band', 'mkt_danji_jeonse'], /헬리오시티 59㎡대 전세/],
    [['헬리오시티 전세 시세', '월세는?'], ['mkt_danji_jeonse', 'ctx_deal', 'mkt_danji_wolse']],
    [['잠실엘스 전세 시세', '반전세는?'], ['mkt_danji_jeonse', 'ctx_deal', 'mkt_danji_wolse']],
    [['은마 시세', '대출 얼마나 나와?'], ['ctx_money'], /34억 8,400만 원 집이면[\s\S]*규제지역/],
    [['은마 시세', '종부세는?'], ['ctx_holdtax'], /공시가격: 27억 200만 원/],
    [['은마 시세', '대출 얼마나 나와?', '종부세는?'], ['ctx_money', 'ctx_holdtax'], /공시가격: 27억 200만 원/],
    [['은마 시세', '대출 얼마나 나와?', '취득세는?'], ['ctx_money', 'ctx_money'], /취득세[\s\S]*34억 8,400만/],
    [['은마 시세', '대출 얼마나 나와?', '대출 없어'], ['ctx_money'], null],
    [['은마 시세', '옆 단지랑 비교해줘'], ['ctx_near'], /은마 옆 단지: 래미안대치팰리스/],
    [['은마 시세', '전세는?'], ['ctx_deal']],
    [['래미안대치팰리스 시세', '그럼 전세는?'], ['ctx_deal']],
    [['송파구 아파트 전세 시세', '84㎡는?'], ['ctx_band', 'mkt_region_jeonse'], /송파구 아파트 60~85㎡/],
    [['송파구 아파트 매매 시세', '전세는?'], ['mkt_region_sale', 'ctx_deal', 'mkt_region_jeonse']],
    [['잠실엘스 전세 시세', '헬리오시티 전세 시세'], ['mkt_danji_jeonse', 'mkt_danji_jeonse'], null, ['ctx_deal']],
    [['청약 가점 계산해줘', '전세는?'], [], null, ['ctx_deal']],
    [['은마 시세', '무주택 7년, 부양가족 2명, 통장 10년'], [], null, ['ctx_band', 'ctx_deal', 'ctx_money']],
    [['송파구 아파트 전세 시세', '옆 단지랑 비교해줘'], [], null, ['ctx_near']]
  ];
  let turns = 0;
  for (const [ts, need, re, never] of J) {
    turns += ts.length;
    const r = await RUN.converse(ts, E, null);
    const seq = r.tools.filter(x => /^(ctx_|mkt_)/.test(x));
    let i = 0; const inOrder = need.every(n => { const k = seq.indexOf(n, i); if (k < 0) return false; i = k + 1; return true; });
    check(`대화 '${ts.join(' / ')}' → ${need.join(' → ') || '(이어 받기 없음)'}${re ? ' + 내용' : ''}`, inOrder && (!re || re.test(r.text)) && !(never || []).some(n => r.tools.indexOf(n) >= 0), [r.tools, r.text.slice(-260)]);
  }
  console.log(`  (연속 상담 ${J.length}개 대화·${turns} 발화)`);

  /* ⑦ engine PR #262 */
  const A = require('../assets/assistant-core.js');
  const now = Date.parse('2026-12-09T10:00:00+09:00'), today = '2026-12-09', rc = { today, now, areas: [], homes: [], danji: [], qs: [], topics: [], plans: [], f: {} };
  const it = (id, d, t, k, rg) => ({ id, d, t, k: k || '시장', rg: rg || '전국', n: 2, src: '시험자료', why: '가상' });
  check('#262 미래 날짜 기사(12/11)는 12/9 아침 소식에서 빼기', A.hotNews({ at: '2026-12-09T00:00:00Z', items: [it('f', '2026-12-11', '전국 주택시장 전망')] }, rc).length === 0);
  check('#262 오늘 기사는 그대로', A.hotNews({ at: '2026-12-09T00:00:00Z', items: [it('t', today, '전국 주택시장 전망')] }, rc).length === 1);
  check('#262 미래 시각 검색 이력은 관련 근거로 안 씀', A.hotRelate(it('l', today, '대출 금리 변경', '대출'), Object.assign({}, rc, { qs: [{ t: '주택담보대출 금리', at: now + 864e5 }] })).hit === 0);
  check('#262 어제 검색 이력은 그대로 근거', A.hotRelate(it('l', today, '대출 금리 변경', '대출'), Object.assign({}, rc, { qs: [{ t: '주택담보대출 금리', at: now - 864e5 }] })).hit === 2);
  const dn = A.hotRelate(it('d', today, '청담동 상가 거래'), Object.assign({}, rc, { homes: [{ apt: '가상아파트', dong: '청담동' }] }));
  check("#262 동 이름만 같으면 '이름이 제목에 나와요' 아님 — '내 집 가상아파트가 있는 청담동 소식', 관련도 2", !/이름이 제목에/.test(dn.why) && /가상아파트가 있는 청담동 소식/.test(dn.why) && dn.hit === 2, dn);
  const ap = A.hotRelate(it('a', today, '가상아파트 신고가'), Object.assign({}, rc, { homes: [{ apt: '가상아파트', dong: '청담동' }] }));
  check('#262 단지 이름이 제목에 있으면 그대로 관련도 3', /이름이 제목에 나와요/.test(ap.why) && ap.hit === 3, ap);

  /* ⑧ 분양 소식 카드 가로채기 */
  const T = require('../assets/asst-topics.js');
  const bunLog = [{ who: 'bot', at: Date.now() - 1000, am: { kind: 'hot', head: '디에이치 반포124 일반분양가 3.3㎡당 9,768만 원…전용 84㎡ 33억 원대', body: '' } }];
  const a1 = T.answer('은마 재건축 언제 돼?', null, { log: bunLog }), a2 = T.answer('그거 청약 언제야?', null, { log: bunLog });
  check("'은마 재건축 언제 돼?'는 아침 분양 카드('디에이치 반포124 청약 일정')로 가지 않음", !(a1 && a1.topic === 'bun'), a1 && a1.card && a1.card.head);
  check("'그거 청약 언제야?'는 그대로 분양 카드", a2 && a2.topic === 'bun', a2 && a2.topic);

  /* ⑨ 화면 연결 */
  const G = read('assets/guide.js'), H = read('assistant/index.html');
  check('guide.js: 가리키는 말 풀기 다음에 이어 묻기(follow) — 옆 단지(nearAnswer)·다음 행동(nextBot)·단지 카드 기준 월(asOf)', /root\.JDJ_ACTX\.follow\(t, prev\)/.test(G) && /async function nearAnswer\(S, IX\)/.test(G) && /nextBot\(cx0,/.test(G) && /asOf: at \? `\$\{at\}까지 3개월 실거래 중간값`/.test(G));
  check('guide.js: 시세 답 대화 줄에 문맥(cx) — 단지·지역·거래 종류', /cx: cxM/.test(G) && /kind: 'region', rg: \{ n: MA\.rg \}/.test(G));
  check('guide.js: 시세 질문 구 파일 열쇠를 단지 시세와 같게(같은 파일 두 번 받지 않음)', /loadPrice: g => getJ\('pg' \+ g/.test(G) && !/getJ\('pr' \+ g/.test(G));
  check('내 비서 화면: asst-ctx 불러오기 + 입력창 위 이어 보기 단추(starters)', /assets\/asst-ctx\.js\?v=\d+/.test(H) && /AX\.starters\(AX\.interest\(CHAT\.log\(\)\)\)/.test(H));
  console.log(`\n대화 문맥·관심사·다음 행동: ${ok}/${ok + bad} 통과`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
