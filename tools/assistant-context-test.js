/* 내 비서 '보낸 소식 카드 이어 묻기' 재현 시험(대표 휴대폰 2026-12-08 07:52~07:54 · 08:07 추가 지시)
   흐름: 아침 소식 카드 '자체 분석 · 삼익세라믹 가격 비교 +14.4% — 서울 쌍문동 40㎡ 이하 · 7~9월 3억 500만 원(10건) → 10~12월 3억 4,900만 원(8건)'
        → "삼익세라믹이 시세가 많이 오른 이유는?" → "지금 위에 쌍문동 삼익세라믹이 많이 상승했다고 알려줬잖아?"
   ① 규칙 경로(assets/asst-card.js answer — 비용 0원): 되묻지 않고 카드 단지·평형·기간으로, 자기 말 부정 없음, 74㎡대·1년 전 숫자 없음, 요인·단정 못 하는 이유·질문 단추
   ② 실제 AI 경로 흉내(서버 응답 대신 가짜 서버): 보내는 대화 기록(turns)에 카드가 맨 앞에, 카드 숫자가 숫자 확인(numGuard)을 통과, 같은 이름 단지 여럿이면 카드 동으로, 자기 말 부정 문장 빠짐
   ③ 서버 지시문(tools/agent-backend.gs v89 규칙 13~16) + 서버가 만드는 사용자 메시지(llmUserMsg)에 카드 줄
   ④ 화면: 안전한 마크다운(escape·XSS)·얼굴 말풍선·작은 표·[더 보기]·답 준비 표시·삼성 인터넷 어두운 모드 안내
   ⑤ 아침 카드 고르기(관심 지역·단지·비슷한 가격대 우선, 없으면 전국 참고 1개·표본 8건 미만 제외, 제목 '값이 오른 곳', 같은 내용 다시 안 보냄), 이슈 카드 짧은 제목
   실행: node tools/asst-card... → node tools/assistant-context-test.js </dev/null */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const AC = require('../assets/asst-card.js'), A = require('../assets/assistant-core.js'), HYB = require('../assets/assistant-hybrid.js'), LLM = require('../assets/llm-gateway.js');
const TL = require('../assets/assistant-tools.js'), RSTAT = require('../assets/region-stats-core.js'), FC = require('../assets/future-core.js');
let ok = 0, bad = 0;
const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
const F = JSON.parse(read('tools/fixtures/card-ctx.json'));
try { const RM = JSON.parse(read('tools/fixtures/region-more.json')); RSTAT.setFetch(async () => RM); } catch (e) {}
const E = { today: F.today, rate: F.rate, RSTAT, FC, sggName: c => c === '11320' ? '도봉구' : '', danjiHref: TL.danjiHref,
  future: { D: JSON.parse(read('data/plans/future-plans.json')), xyOf: async d => F.xy[`${d.code}|${d.dong}|${d.jibun || ''}`] || null },
  loadUnits: async c => c === '11320' ? F.units : [], loadRent: async c => c === '11320' ? F.rent : null, loadBrief: async c => c === '11320' ? F.brief : null,
  findDanji: async n => /삼익세라믹/.test(n) ? { pick: { code: '11320', dong: '쌍문동', jibun: '56', apt: '삼익세라믹', sd: 's00' } } : null };
/* 대표 휴대폰에 저장된 그대로의 예전 카드(카드 사실 cx 없음) */
const OLD = { kind: 'insight', tag: '자체 분석', short: '삼익세라믹 가격 비교', head: '가격 회복 후보: 삼익세라믹', num: '+14.4%', body: '서울 쌍문동 40㎡ 이하 · 7~9월 3억 500만 원(10건) → 10~12월 3억 4,900만 원(8건)', links: [{ t: '해당 지역 실거래 보기', href: 'brief/?d=11320' }], ask: [['~서울 쌍문동 삼익세라믹 40㎡ 이하 가격과 거래량 비교해줘', '가격 회복 여부 확인']] };
const HOT = { kind: 'hot', short: '강남 이어 한강권도 꺾였다…2027…', head: '강남 이어 한강권도 꺾였다…2027년 집값 향방은', num: '' };
const now = Date.now();
const morning = () => [{ who: 'bot', hello: 1, t: '좋은 아침이에요 ☀️ 오늘 눈여겨볼 소식 3가지 골라 왔어요', id: 'hello@' + F.today, at: now - 9000 },
  { who: 'bot', am: HOT, id: 'p:h', at: now - 8000 }, { who: 'bot', am: OLD, id: 'p:o', at: now - 7000 },
  { who: 'bot', qrow: [['~지금 사도 될까요, 기다릴까요?', '지금 사도 될까요, 기다릴까요?'], OLD.ask[0]], id: 'q@x', at: now - 6000 }];
const NOGOOD = /(여러 곳|어느 (동의 )?(단지|삼익)|74㎡|알려\s*드렸다면|정정할게요|1년 전)/;

(async () => {
  /* ---------- ① 카드 사실 ---------- */
  const f0 = AC.facts(OLD);
  check('① 예전 카드에서 단지·동·평형·기간·값·건수·지역코드를 읽음', f0 && f0.apt === '삼익세라믹' && f0.dong === '쌍문동' && f0.band === '40㎡ 이하' && f0.g === '11320' && f0.w[0][1] === 30500 && f0.w[1][1] === 34900 && f0.w[1][2] === 8 && f0.chg === 14.4, f0);
  check('① 표본 꼬리표: 마지막 기간 8건 → 거래 8건 · 표본 적음', f0.few === '거래 8건 · 표본 적음');
  check('① 대화 기록 한 줄에 카드 숫자 그대로', /쌍문동 삼익세라믹 45㎡ 미만 실거래 중간값 7~9월 3억 500만 원\(10건\) → 10~12월 3억 4,900만 원\(8건\), \+14\.4%/.test(AC.line(f0)), AC.line(f0));
  check('① 다른 동의 같은 이름 단지(길동 삼익세라믹)는 카드로 보지 않음', !AC.pick(morning(), '길동 삼익세라믹 시세 어때요?'));
  check('① 이름 없이 "위에 알려준 단지"도 카드로', (AC.pick(morning(), '위에 알려준 단지 왜 올랐어?') || {}).by === 'ref');

  /* ---------- ① 규칙 경로 재현 ---------- */
  const L = morning();
  const q1 = '삼익세라믹이 시세가 많이 오른 이유는?';
  const r1 = await AC.answer(q1, L, E);
  const t1 = r1 && r1.msgs[0].hy.t;
  check('① 첫 질문: 되묻지 않고 카드 단지로(why·이름)', r1 && r1.intent === 'why' && r1.by === 'name', r1 && [r1.intent, r1.by]);
  check('① 카드 기준 숫자부터(45㎡ 미만·7~9월 3억 500만 원(10건) → 10~12월 3억 4,900만 원(8건)·+14.4%)', /쌍문동 삼익세라믹 45㎡ 미만/.test(t1) && /실거래가 중간값은 7~9월 3억 500만 원\(10건\)에서 10~12월 3억 4,900만 원\(8건\)으로 올랐습니다\(\*\*\+14\.4%\*\*\)/.test(t1), t1 && t1.slice(0, 300));
  check('① 되묻기·자기 말 부정·다른 평형(74㎡대)·1년 전 숫자 없음', !NOGOOD.test(t1), (NOGOOD.exec(t1) || [])[0]);
  check('① 같은 면적끼리 다시 비교(원자료로 카드 숫자 재현 성공 시만): 42.9㎡ 3억 2,650만 → 3억 5,000만 +7.2%', r1.comp && r1.comp.rep && /42\.9㎡의 중간값은 3억 2,650만 원\(6건\)에서 3억 5,000만 원\(7건\)으로 변했습니다\. 변동률은 \*\*\+7\.2%\*\*/.test(t1), r1.comp);
  check('① 가능한 요인: 거래 건수·층·동네 흐름·같은 평형 다른 단지·1·2인 세대·전세·주변 계획·금리', ['최근 거래가 적어', '1~2층', '쌍문동 최근 30일', '같은 평형 다른 단지', '1·2인 세대', '전세가율', '주변 계획', '기준금리'].every(k => t1.indexOf(k) >= 0), ['최근 거래가 적어', '1~2층', '쌍문동 최근 30일', '같은 평형 다른 단지', '1·2인 세대', '전세가율', '주변 계획', '기준금리'].filter(k => t1.indexOf(k) < 0));
  check('① 사실과 가능성을 나눔 + 단정할 수 없는 이유 + 다음 질문', /\*\*자료로 확인한 사실\*\*/.test(t1) && /\*\*가격 변동의 가능한 원인\*\*/.test(t1) && /\*\*해석할 때 주의할 점\*\*/.test(t1) && /\?$/.test(t1.trim()));
  check('① 작은 표: 카드 기준 기간·중간값·건수 + 같은 면적 줄', r1.msgs[0].hy.tbl && r1.msgs[0].hy.tbl.rows.some(r => r[0] === '7~9월' && r[1] === '3억 500만' && r[2] === '10건') && r1.msgs[0].hy.tbl.rows.some(r => /42\.9㎡/.test(r[0])), r1.msgs[0].hy.tbl);
  check('① 질문 단추: 상승 카드에 맞는 말(비슷한 값 다른 단지·지금 사도 될까요)', r1.msgs[0].hy.quick.map(q => q[1]).join('|') === '비슷한 가격대의 다른 단지는?|지금 사도 될까요?', r1.msgs[0].hy.quick);
  check('① 단지 상세 바로가기(같은 평형)', r1.msgs[0].hy.links.some(l => /^mine\/\?sd=s00&d=11320%7C%EC%8C%8D%EB%AC%B8%EB%8F%99%7C56%7C/.test(l.href) && /b=40/.test(l.href)), r1.msgs[0].hy.links);
  check('① 투자 권유·예측 없음', !/(사세요|오를 거|내릴 거|추천)/.test(t1));
  L.push({ who: 'me', t: q1, at: now - 5000 }, Object.assign({ at: now - 4000 }, r1.msgs[0]));
  const q2 = '지금 위에 쌍문동 삼익세라믹이 많이 상승했다고 알려줬잖아?';
  const r2 = await AC.answer(q2, L, E), t2 = r2 && r2.msgs[0].hy.t;
  check('① 두 번째 말("위에 알려줬잖아?"): 맞다고 이어서 — 자기 말 부정 없음', r2 && r2.intent === 'recall' && /^아침 소식에서 말씀드린 \*\*쌍문동 삼익세라믹 45㎡ 미만\*\*의 거래를 다시 살펴보겠습니다/.test(t2) && !NOGOOD.test(t2), t2 && t2.slice(0, 200));
  const r3 = await AC.answer('쌍문동 삼익세라믹 40㎡ 이하와 비슷한 값 다른 단지는?', L, E);
  check('① 단추 "비슷한 값 다른 단지는?": 같은 구 ±10% 단지 목록', r3 && r3.intent === 'similar' && /3억 4,900만 원/.test(r3.msgs[0].hy.t) && (r3.msgs[0].hy.t.match(/^- \*\*/gm) || []).length >= 1, r3 && r3.msgs[0].hy.t);
  const r4 = await AC.answer('쌍문동 삼익세라믹 40㎡ 이하 지금 사도 될까요?', L, E);
  check('① 단추 "지금 사도 될까요?": 단정 없이 확인할 것(같은 면적 값·전세 끼면 필요한 돈·대출)', r4 && r4.intent === 'buy' && /단정할 수는 없습니다/.test(r4.msgs[0].hy.t) && /1억 4,900만 원/.test(r4.msgs[0].hy.t) && r4.msgs[0].hy.links.some(l => l.href === 'loan/'), r4 && r4.msgs[0].hy.t);
  const cardText = [r1,r2,r3,r4].map(r=>[r.msgs[0].hy.t,...r.msgs[0].hy.quick.flat(),...r.msgs[0].hy.asOf].join(' ')).join(' ');
  check('① 부자연스러운 조사·금액 표현과 근거 없는 단정이 다시 나오지 않음', !/미만와|튀는 값|비슷한 값 다른|아직 진행 중이고|변화는 가운데|제가 알려 드린|통계 사실이에요|동네 흐름보다 훨씬 커요/.test(cardText));
  const missing = await AC.answer('쌍문동 삼익세라믹 40㎡ 이하와 비슷한 가격대의 다른 단지는?', L, Object.assign({}, E, {loadUnits:async()=>null}));
  check('① 자료 미수신 시 주변에 해당 가격대가 없다고 단정하지 않음', /자료를 확인할 수 없어/.test(missing.msgs[0].hy.t) && !/해당 가격대에 맞는 곳을 찾지 못했습니다/.test(missing.msgs[0].hy.t));

  check('① 카드와 상관없는 질문은 가로채지 않음', !(await AC.answer('은마 34평 종부세 얼마예요?', L, E)));

  /* ---------- ② 실제 AI 경로 흉내: 보내는 대화 기록·숫자 확인·같은 이름 단지 ---------- */
  const turns = AC.turnsOf(morning(), q1, 6);
  check('② 대화 기록: 가리키는 카드가 맨 앞(k:card) · 6줄 이하', turns.length <= 6 && turns[0].k === 'card' && /^아침 소식\(자체 분석\)으로 비서가 보낸 카드: 서울 쌍문동 삼익세라믹 45㎡ 미만/.test(turns[0].t), turns);
  const longLog = morning(); for (let i = 0; i < 12; i++) longLog.push({ who: i % 2 ? 'bot' : 'me', t: '다른 이야기 ' + i, at: now - 3000 + i });
  const t2s = AC.turnsOf(longLog, '삼익세라믹 전세는 어때요?', 6);
  check('② 대화가 길어져도 이름을 말하면 카드가 맨 앞에 남음', t2s.length === 6 && t2s[0].k === 'card' && /삼익세라믹/.test(t2s[0].t), t2s.map(x => x.t.slice(0, 20)));
  const t3s = AC.turnsOf(L, q2, 6);
  check('② 앞서 한 답(카드 이어 받은 답)도 대화 기록에(** 없이)', t3s.some(x => x.r === 'b' && /3억 4,900만 원/.test(x.t) && !/\*\*/.test(x.t)), t3s);
  /* 가짜 서버: 계획은 none → 상담(chat) 왕복 — 1번째 danji_find('삼익세라믹'), 2번째 최종 답(카드 숫자 + 자기 말 부정 문장) */
  const sent = [];
  const post = async b => {
    sent.push(JSON.parse(JSON.stringify(b)));
    if (b.kind === 'plan') return { ok: true, plan: { goal: 'none', say: '', slots: {}, calls: [], ask: [], conf: 0.9 }, tier: 'luna', model: 'test', won: 0.1 };
    if (b.kind === 'chat' && b.round === 1) return { ok: true, step: 'calls', calls: [{ name: 'danji_find', call_id: 'c1', arguments: JSON.stringify({ name: '삼익세라믹' }) }], items: [], tier: 'luna', model: 'test', won: 0.1 };
    return { ok: true, step: 'final', text: '제가 앞서 **"삼익세라믹 시세가 많이 상승했다"고 알려드렸다면, 그 표현은 정정할게요.** 아침 소식의 쌍문동 삼익세라믹 45㎡ 미만는 7~9월 3억 500만 원(10건) → 10~12월 3억 4,900만 원(8건)으로 +14.4%예요.\n\n- 거래가 8건뿐이라 표본이 적어요.', tier: 'luna', model: 'test', won: 0.2 };
  };
  const gw = LLM.create({ on: true, provider: 'server', post, code: 'testcode', dev: 'abcdefghijkl12' });
  const findCalls = [];
  const HE = Object.assign({}, E, { findDanji: async n => { findCalls.push(n); return /쌍문동/.test(n) ? { pick: { code: '11320', dong: '쌍문동', jibun: '56', apt: '삼익세라믹', sd: 's00' } } : { cands: [{ code: '11320', dong: '방학동', apt: '삼익세라믹', jibun: '1' }, { code: '11320', dong: '쌍문동', apt: '삼익세라믹', jibun: '56' }, { code: '11740', dong: '길동', apt: '삼익세라믹', jibun: '2' }] }; } });
  const HY = HYB.create({ gw, E: HE, live: () => true });
  const H = await HY.handle(q1, null, { turns, ctxCard: AC.pick(morning(), q1).f, live: true });
  const start = (sent.find(b => b.kind === 'chat') || {}).start || {};
  check('② 실제 AI 요청: 대화 기록 첫 줄이 비서가 보낸 카드', start.turns && start.turns[0] && start.turns[0].r === 'b' && /비서가 보낸 카드: 서울 쌍문동 삼익세라믹 45㎡ 미만 실거래 중간값 7~9월 3억 500만 원\(10건\)/.test(start.turns[0].t), start.turns);
  check('② 보내는 대화 기록에 기기 표시(k)·기기 정보 없음', start.turns && start.turns.every(x => Object.keys(x).join(',') === 'r,t'), start.turns);
  check('② 같은 이름 단지 여럿 → 카드의 동(쌍문동)으로 다시 찾음(되묻지 않음)', findCalls.join('|') === '삼익세라믹|쌍문동 삼익세라믹', findCalls);
  const ht = H && H.msgs && H.msgs[0].hy.t;
  check('② 최종 답: 카드 숫자는 숫자 확인을 통과(빠지지 않음)', /3억 500만 원\(10건\) → 10~12월 3억 4,900만 원\(8건\)으로 \+14\.4%/.test(ht || ''), ht);
  check('② 최종 답: "알려드렸다면 정정" 문장은 뺌', ht && !/알려드렸다면|정정할게요/.test(ht), ht);
  const H0 = await HYB.create({ gw: LLM.create({ on: true, provider: 'server', post, code: 'testcode', dev: 'abcdefghijkl12' }), E: HE, live: () => true }).handle(q1, null, { turns: [], live: true });
  check('② (대조) 카드 기록이 없으면 카드 숫자는 지어낸 숫자로 보고 뺌 — 그래서 대화 기록에 카드를 넣어야 함', !(H0 && H0.msgs && /3억 4,900만/.test(H0.msgs[0].hy.t)), H0 && H0.msgs && H0.msgs[0].hy.t);

  /* ---------- ③ 서버 지시문·서버가 만드는 사용자 메시지 ---------- */
  const gs = read('tools/agent-backend.gs');
  check('③ 서버 v89 — 맨 위 요약 한 줄 + 규칙 13~16(카드 기억·자기 말 부정 금지·카드 기준 숫자·왜 올랐나 요인·마크다운)', /백엔드 \((v9[0-9]:[^/]*\/ )*v89:/.test(gs) && /v89 변경 요약 한 줄:/.test(gs) && /'13\. <대화> 안 "비서가 보낸 카드"[^']*되묻지 말고[^']*자기 말을 부정/.test(gs) && /'14\. [^']*카드와 같은 기준[^']*참고로 74㎡대/.test(gs) && /'15\. "왜 올랐\/내렸나"[^']*거래 건수[^']*면적·층 구성[^']*region_stats hh[^']*전세[^']*future_plans[^']*금리[^']*단정할 수 없는 이유/.test(gs) && /'16\. 글 모양: 굵게[^']*표\(\|\)·제목\(#\)/.test(gs));
  const fnSrc = /function llmUserMsg\(s\) \{[\s\S]*?\n\}/.exec(gs)[0];
  const llmUserMsg = new Function('aiMask', 'LLM_MAX_TEXT', 'LLM_TURNS', 'LLM_TURN_LEN', 'LLM_SLOTS', 'ymd', fnSrc + '; return llmUserMsg;')((t, n) => String(t == null ? '' : t).slice(0, n), 600, 6, 200, [], () => '2026-12-08');
  const um = llmUserMsg(Object.assign({}, start, { today: '2026-12-08' })).content;
  check('③ 서버가 만드는 메시지: <대화> 첫 줄이 "비서: 아침 소식(자체 분석)으로 비서가 보낸 카드…"', /<대화>\n비서: 아침 소식\(자체 분석\)으로 비서가 보낸 카드: 서울 쌍문동 삼익세라믹 45㎡ 미만/.test(um), um.slice(0, 300));
  try { new Function(gs); check('③ 서버 파일 문법', true); } catch (e) { check('③ 서버 파일 문법', false, e.message); }

  /* ---------- ④ 화면 ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const h1 = HYB.html(r1.msgs[0].hy, { esc, href: x => x, row: 1 });
  check('④ 답 말풍선: 별표(**) 없음·굵게(<b>)·목록(<ul>)·작은 표·[더 보기]·질문 단추', !/\*\*/.test(h1) && /<b>\+14\.4%<\/b>/.test(h1) && /<ul><li>/.test(h1) && /<table class="hy-t hy-t2">/.test(h1) && /<details class="hy-more"><summary><span class="o">(설명 더 보기|기준·출처 보기)<\/span>/.test(h1) && /data-qv="~쌍문동 삼익세라믹 45㎡ 미만, 비슷한 가격대의 다른 단지는 어디인가요\?"/.test(h1));
  check('④ 얼굴 말풍선 줄 안에서는 말풍선 머리글 "내 비서" 없음 · 예전 전체 폭 카드(am) 아님', !/class="who"/.test(h1) && !/\bam\b/.test((/class="([^"]+)"/.exec(h1) || [])[1]));
  const first = h1.split('<details')[0];
  check('④ 첫 화면엔 핵심 문단 + 표만(사실·가능성 목록은 [더 보기] 안)', !/자료로 확인한 사실/.test(first) && /자료로 확인한 사실/.test(h1));
  const evil = HYB.html({ kind: 'ai', t: '**<img src=x onerror=alert(1)>** <script>alert(2)</script>\n- [링크](javascript:alert(3))\n## 제목 "따옴표"', tbl: { cap: '<b>표</b>', head: ['<i>'], rows: [['<svg onload=alert(4)>', 'a', 'b']] }, links: [{ t: 'x', href: 'javascript:alert(5)' }], quick: [['~"><img src=x>', '<b>단추</b>']] }, { esc, href: h => /^javascript:/i.test(h) ? '#' : h, row: 1 });
  check('④ XSS: 글·표·단추 모두 escape(태그·이벤트 속성이 살아나지 않음)', !/<img|<script|<svg|<i>|onerror=|onload=/i.test(evil.replace(/&lt;[^&]*&gt;/g, '')) && /&lt;img src=x onerror=alert\(1\)&gt;/.test(evil) && /&lt;script&gt;/.test(evil), evil);
  check('④ 기준 줄 중복 빼기', HYB.dedupAsOf(['2026년 11월 실거래까지', '2026년 11월 실거래까지', '자료 2026-12-08'], '기준은 2026년 11월 실거래까지예요').join('|') === '자료 2026-12-08');
  const page = read('assistant/index.html'), gd = read('assets/guide.js');
  check('④ 화면 연결: 카드 이어 묻기·대화 기록·카드 사실을 길잡이 대화에 넘김', /ctxAnswer: ACARD \? ctxAnswer : null, turnsOf: ACARD \?/.test(page) && /<script src="\.\.\/assets\/asst-card\.js\?v=[5-9]"><\/script>/.test(page) && /o\.ctxAnswer && t && qv === undefined/.test(gd) && /turns: o\.turnsOf \? o\.turnsOf\(prev, t\)/.test(gd) && /ctxCard: o\.ctxCard \? o\.ctxCard\(prev, t\) : null/.test(gd));
  check('④ 카드 이어 묻기는 다른 경로(개념 안내·혼합)보다 먼저', gd.indexOf('o.ctxAnswer && t && qv === undefined') < gd.indexOf('C().infoAnswer(t)') && gd.indexOf('o.ctxAnswer && t && qv === undefined') < gd.indexOf('if (o.hybrid && t && qv === undefined)'));
  check('④ 실제 AI·혼합 답도 얼굴 + 말풍선 줄(row)로', /if \(m\.hy\) \{ var hh = HYB \? HYB\.html\(m\.hy, \{ esc: esc, href: href, row: 1 \}\) : null; return hh \? row\(hh, cont\)/.test(page));
  check('④ 답 준비 표시: 얼굴 + "답을 준비하고 있어요" + 점 3개 + 단계 문구(도구 기준) + 10초 넘으면 "조금만 더 걸려요" + aria-live', /class="gb bot atyp" role="status" aria-live="polite"/.test(page) && /'답을 준비하고 있어요'\) \+ '<\/span><span class="dots" aria-hidden="true"><i><\/i><i><\/i><i><\/i>/.test(page) && /m\.stage === 'ai' \? '확인하고 있어요'/.test(page) && /조금만 더 걸려요/.test(page) && /window\.JDJ_ASTAGE = function/.test(page) && /root\.JDJ_ASTAGE\(STAGE\[name\]/.test(read('assets/assistant-hybrid.js')) && /stage: 'card'/.test(gd) && /prefers-reduced-motion:reduce/.test(page));
  check('④ 삼성 인터넷 어두운 모드 안내(삼성 인터넷 + 어두운 모드일 때만, 닫으면 다시 안 보임)', /\/SamsungBrowser\/i\.test\(navigator\.userAgent/.test(page) && /matchMedia\('\(prefers-color-scheme: dark\)'\)\.matches/.test(page) && /jdj_sdark_off/.test(page) && /다크 모드<\/b>를 꺼 주세요/.test(page));
  check('④ 표본 꼬리표·관련 이유 꼬리표·예전 질문 단추 바꿔 그림', /'<span class="tg few">'/.test(page) && /'<span class="tg rel">'/.test(page) && /ACARD\.fixAsk\(q, m\)/.test(page) && /ACARD\.fixAsk\(q, null\)/.test(page));
  const fx = AC.fixAsk(OLD.ask[0], OLD);
  check('④ 예전 상승 카드 단추 "가격 회복 여부 확인" → "삼익세라믹 왜 올랐어요?"', fx[1] === '삼익세라믹 왜 올랐어요?' && fx[0] === '~서울 쌍문동 삼익세라믹 40㎡ 이하 왜 올랐어요?', fx);

  /* ---------- ⑤ 아침 카드 고르기·제목 ---------- */
  const today = F.today, R0 = F.rise[0];
  const rise = [R0, { g: '11710', d: '잠실동', a: '리센츠', b: '84㎡대', chg: 6.1, prev: -2, sd: '서울', w: [['4~6월', 270000, 9], ['7~9월', 265000, 12], ['10~12월', 281200, 9]] }];
  const base = { today, now: Date.parse(today + 'T08:00:00+09:00'), qa: { date: today }, news: null, briefs: {}, prefs: { areas: [{ g: '11710', n: '송파구', sd: '서울' }], topics: [] } };
  const pickOwn = ctx => A.proactive(ctx).filter(m => /^own-mv-/.test(m.id));
  const a1 = pickOwn(Object.assign({}, base, { M: { date: today, status: 'ok', rise } }));
  check('⑤ 관심 지역(송파구)과 겹치는 단지를 먼저 — 쌍문동은 안 보냄', a1.length === 1 && a1[0].cx.apt === '리센츠' && a1[0].rel === '같은 송파구' && /관심 지역 송파구/.test(a1[0].why), a1.map(m => [m.cx.apt, m.rel, m.why]));
  check('⑤ 제목: 오르면 "값이 오른 곳"(하락용 "가격 회복" 말 없음)', a1[0] && /^값이 오른 곳: 리센츠$/.test(a1[0].head) && !/회복/.test(a1[0].head + a1[0].short) && a1[0].ask.every(q => !/회복/.test(q[1])), a1[0] && [a1[0].head, a1[0].ask]);
  const a2 = pickOwn(Object.assign({}, base, { M: { date: today, status: 'ok', rise: [R0] }, prefs: { areas: [], topics: [] } }));
  check('⑤ 겹치는 게 없으면 전국 참고 1개(표본 8건 이상) + "왜 보내는지" + 표본 꼬리표', a2.length === 1 && a2[0].rel === '전국 참고' && /전국/.test(a2[0].why) && a2[0].few === '거래 8건 · 표본 적음', a2.map(m => [m.rel, m.why, m.few]));
  const R7 = JSON.parse(JSON.stringify(R0)); R7.w[2][2] = 7; R7.n3 = 7;
  check('⑤ 전국 참고는 마지막 기간 거래 8건 미만이면 넣지 않음', pickOwn(Object.assign({}, base, { M: { date: today, status: 'ok', rise: [R7] }, prefs: { areas: [], topics: [] } })).length === 0);
  const a3 = pickOwn(Object.assign({}, base, { M: { date: today, status: 'ok', rise: [R0] }, prefs: { areas: [], topics: [] }, watch: [{ code: '11650', dong: '반포동', apt: '테스트관심', p: 33000 }] }));
  check('⑤ 관심 단지와 비슷한 가격대(±15%)면 그 이유로', a3.length === 1 && a3[0].rel === '비슷한 가격대' && /테스트관심/.test(a3[0].why), a3.map(m => [m.rel, m.why]));
  const idA = a2[0] && a2[0].id, idB = (pickOwn(Object.assign({}, base, { today: '2026-12-09', now: Date.parse('2026-12-09T08:00:00+09:00'), qa: { date: '2026-12-09' }, M: { date: '2026-12-09', status: 'ok', rise: [R0] }, prefs: { areas: [], topics: [] } }))[0] || {}).id;
  check('⑤ 같은 내용(단지·평형·기간·변화율)은 다음 날에도 같은 열쇠 → 다시 안 보냄 · 예전 열쇠(alt)도 함께', idA && idA === idB && /^own-rise-/.test(a2[0].alt), [idA, idB, a2[0] && a2[0].alt]);
  check('⑤ 카드 사실(cx) 보존: 지역코드·동·단지·평형·기간·값·건수·기준일', a2[0] && a2[0].cx.g === '11320' && a2[0].cx.w.length === 3 && a2[0].cx.asOf === today && a2[0].cx.w[2][2] === 8);
  check('⑤ 화면: 예전 열쇠로 이미 보낸 같은 소식은 새로 안 보내고 그 줄만 새 모양으로', /if \(!m\.alt\) return true;/.test(page) && /row0\.am = m; up = 1;/.test(page) && /return !\(row0 \|\| seenOk\(k0\)\);/.test(page));
  check('⑤ 이슈 짧은 제목(말줄임 없이·핵심 숫자)', A.hotShort('강남 이어 한강권도 꺾였다…2027년 집값 향방은') === '강남 이어 한강권도 꺾였다' && A.hotShort('서울 아파트 전세 갱신분 3만4천건 내년 만기…보증금 1.7억↑') === '서울 전세 갱신분 3만4천건 만기' && !/…/.test(A.hotShort('강남 이어 한강권도 꺾였다…2027…')), [A.hotShort('강남 이어 한강권도 꺾였다…2027년 집값 향방은'), A.hotShort('서울 아파트 전세 갱신분 3만4천건 내년 만기…보증금 1.7억↑')]);
  check('⑤ 숫자 없는 서울 집값 이슈: 자체 집계 서울 새 실거래 숫자 + 기사 숫자 아님 표시', /function mktNum\(m, t, jeon\)/.test(page) && /서울 큰 하락 ' \+ k \+ '건'/.test(page) && /기사 숫자가 아니에요/.test(page));

  /* ---------- ⑥ 전국 큰 이슈·분양 뉴스 우리 분석(대표 12/8 08:22 '디에이치 반포124 분양가'가 아침 소식에서 빠짐) ---------- */
  const NC = require('./news-collect.js');
  check('⑥ 뉴스 모으기: 분양가 검색어 추가', NC.QUERIES.indexOf('분양가') >= 0);
  const rss = ['<item><title>[단독] 디에이치 반포124, 분양가 평당 9768만원 확정…이달 청약 돌입 - 머니투데이방송</title><link>https://news.example.com/a1</link><pubDate>Thu, 04 Dec 2026 07:46:47 GMT</pubDate><source url="https://x">머니투데이방송</source></item>',
    '<item><title>디에이치 반포124 분양가 평당 9천768만원…분상제 역대 최고 - 연합뉴스</title><link>https://news.example.com/a2</link><pubDate>Thu, 04 Dec 2026 08:30:00 GMT</pubDate><source url="https://y">연합뉴스</source></item>',
    '<item><title>서울 아파트 전세 갱신분 3만4천건 내년 만기…보증금 1.7억↑ - 연합뉴스</title><link>https://news.example.com/b1</link><pubDate>Sat, 06 Dec 2026 01:00:00 GMT</pubDate><source url="https://y">연합뉴스</source></item>'].join('');
  const NB = NC.build(NC.parseRss('<rss>' + rss + '</rss>'), Date.parse('2026-12-08T07:23:00+09:00'));
  const bp = NB.items.find(x => /반포124/.test(x.t));
  check('⑥ 원인 재현: 목요일(12/4) 오후 단독 보도가 월요일(12/8) 07:23 모으기에서 빠지던 것 → 최고·역대·분양가 소식은 120시간 창으로 남음 + 큰 이슈 표시', bp && bp.big === 1 && bp.n === 2, NB.items);
  const BI = A.bunInfo(bp ? bp.t : '디에이치 반포124 분양가 평당 9천768만원…분상제 역대 최고');
  check('⑥ 분양 제목 읽기: 단지·3.3㎡당 단가(9천768만·9768만 모두)·동 낱말', BI && BI.name === '디에이치 반포124' && BI.ppy === 9768 && BI.place.join() === '반포', BI);
  const BC = A.bunCompare(BI, F.banpo, '반포동');
  check('⑥ 우리 실거래로 비교: 분양가 어림(84㎡=34평형) 33억 2,112만 vs 반포동 84㎡대 최근 3개월 단지별 중간값(1~2층 뺌)', BC && BC.est === 332112 && BC.rows.length >= 2 && BC.rows.every(r => r.m > 0 && r.n >= 1) && BC.lo > 0, BC);
  const NN = { at: '2026-12-07T22:23:06Z', items: [bp, { id: 'loc', t: '송파 재건축 속도…잠실 일대 정비계획 공람', src: '시험일보', u: 'https://news.example.com/c', d: '2026-12-07', k: '재건축', rg: '송파구', n: 1 }].concat(NB.items.filter(x => x !== bp)) };
  const mB = A.proactive({ today, now: Date.parse(today + 'T08:00:00+09:00'), qa: { date: today }, M: { date: today, status: 'ok' }, news: NN, briefs: {}, prefs: { areas: [{ g: '11710', n: '송파구', sd: '서울' }], topics: [] }, base: { apt: '잠실엘스', p: 280000, band: '84㎡대' }, bun: { [bp.id]: Object.assign({}, BC, { dong: '반포동', g: '11650' }) } });
  const hb = mB.find(m => m.kind === 'hot' && /반포124/.test(m.head)), hots = mB.filter(m => m.kind === 'hot');
  check('⑥ 전국 큰 이슈는 관심 지역과 상관없이 앞쪽(관심 지역 소식과 함께)', hb && mB.indexOf(hb) === 0 && hots.some(m => /송파/.test(m.head)), mB.map(m => [m.kind, m.head.slice(0, 16), m.pri]));
  check('⑥ 분양 카드: 큰 숫자 3.3㎡당 단가 + 막대 비교(분양가 어림·실거래 단지들) + 주의(단순 비교·확정 수익 아님) + 실거래 출처(기사 숫자 아님)', hb && hb.num === '3.3㎡당 9,768만 원' && hb.bars.length >= 3 && hb.bars[0].me === 1 && /층·향·옵션·세금을 넣지 않은 단순 비교/.test(hb.tip) && /확정 수익이 아니/.test(hb.tip) && /기사 숫자가 아니에요/.test(hb.numSrc), hb);
  check('⑥ 사용자와 연결 한 줄: 관심 단지 잠실엘스 시세보다 분양가 어림이 얼마 높은지', hb && /^관심 단지 잠실엘스 시세\(28억 원\)보다 분양가 어림이 5억 2,000만 원 높아요/.test(hb.why), hb && hb.why);
  check('⑥ 질문 단추: 청약 자격 돼요? · 필요한 현금은?', hb && hb.ask.map(q => q[1]).slice(0, 2).join('|') === '청약 자격 돼요?|필요한 현금은?', hb && hb.ask);
  const bi2 = A.bunInfo('디에이치 반포124 분양가 평당 9천768만원…17일 입주자모집공고');
  const hb2 = A.proactive({ today, now: Date.parse(today + 'T08:00:00+09:00'), qa: { date: today }, M: { date: today, status: 'ok' }, news: { at: NN.at, items: [Object.assign({}, bp, { id: 'z2', t: '디에이치 반포124 분양가 평당 9천768만원…17일 입주자모집공고' })] }, briefs: {}, prefs: { areas: [], topics: [] } }).find(m => m.kind === 'hot');
  check('⑥ 모집공고일이 제목에 있으면 [일정 알림 받기](내 일정 청약) — 관심 정보 없으면 "전국 관심 이슈"', bi2.day === 17 && hb2 && hb2.ask.some(q => q[0] === '+2026-12-17|디에이치 반포124 입주자모집공고' && q[1] === '일정 알림 받기') && /^전국 관심 이슈/.test(hb2.why) && hb2.tag === '전국 관심 이슈', hb2 && [hb2.ask, hb2.why, hb2.tag]);
  check('⑥ 우리 화면 글에 과장 표현(로또·대박) 없음 — 원제목은 [더 보기] 인용만', !/로또|대박/.test(A.hotShort('연말 청약 최대어 20억 로또 반디클 분양가 평당 9768만원')) && !/로또|대박/.test([hb.short, hb.body, hb.why, hb.tip].join(' ')));
  check('⑥ 화면: 막대 그림·일정 단추(내 일정 청약)·분양 분석 준비(bunPrep)', /function barsHtml\(B\)/.test(page) && /data-plan="/.test(page) && /k: 'cy', t: pc\.t/.test(page) && /function bunPrep\(\)/.test(page) && /bun: BUN,/.test(page));

  console.log(`카드 이어 묻기 시험: 통과 ${ok} · 실패 ${bad}`);
  if (bad) process.exit(1);
})().catch(e => { console.log('  실패: 예외', e && e.stack); process.exit(1); });
