/* 집예보 AI 비서 구조 점검(대표 12/15 '외부 AI 가 말뜻·의도·상황·앞 대화를 먼저 이해한 뒤 집예보 자료·도구를 쓰게') — 서버 v145
   ① 화면 낱말 규칙의 미리 계산 결과는 AI 가 고른 도구 결과(function_call_output)가 아니라 '참고 후보'(start.cand)로
   ② 조건표(사용자가 말한 사실·정정·비서가 앞서 말한 숫자와 근거) — 12/14 S001 8턴 다시 재생
   ③ 새 도구 afford(연소득·현금 → 살 수 있는 집값·DSR 원금 한도 / 월 상환액 → 빌릴 원금)
   ④ turnsOf: 최근 비서 답 2개 900자
   ⑤ 규칙이 잘못 읽을 수 있는 질문도 후보일 뿐 도구 결과로 박히지 않음 · 서버 요청 모양·규칙 41~43·버전
   node tools/ai-first-context-test.js — 바깥 호출 없음, 비용 0원 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const R = require('./assistant-eval/run.js'), TL = require('../assets/assistant-tools.js'), LLM = require('../assets/llm-gateway.js'), HYB = require('../assets/assistant-hybrid.js'), AC = require('../assets/asst-card.js'), L = require('../assets/loan-core.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 600) : ''); } };

const S001 = ['강서구로 출퇴근하는데, 현금 1억 5천에 연봉 6천이면 서울 아파트 매매가 어느 정도까지 알아봐도 될까요?',
  '앞서 대출 한도가 1억 500만 원이라고 하셨는데, 연봉 6천만 원에 다른 대출이 없다는 조건에서도 그렇게 적은 이유가 뭔가요?',
  '매매가를 아직 정하지 못했는데요.', '먼저 서울 규제 여부부터 확인해 주세요.',
  '매매가를 아직 모르는데 가능한 대출 범위부터 봐주세요. 현금 1억 5천과 연봉 6천 기준으로요.', '월 상환액 기준으로 먼저 볼게요.',
  'DSR 한도를 먼저 구체적으로 계산해 주실 수 있나요?', '이걸로 금리·기간별 대출 원금 한도를 계산해 주세요.'];
const annuity = (ratePct, years) => { const i = ratePct / 1200, n = years * 12; return (1 - Math.pow(1 + i, -n)) / i; };   // 시험 안에서 따로 쓴 연금 현가 공식

(async () => {
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() }); E.L = E.L || L;
  const gs = read('tools/agent-backend.gs');

  /* ---------- ③ afford 도구 ---------- */
  const A = await TL.run({ tool: 'afford', args: { income: 6000, cash: 15000, own: 'none', code: '11500' } }, E);   // 11500 = 서울 강서구
  const v = A.value || {};
  check('afford: 연봉 6천·현금 1.5억·무주택·강서구 → 규제지역·ok', A.ok === true && v.group === 'reg' && v.own === 'none', A);
  const c0 = L.ctx({ g: 'reg', own: 'none', rtype: 'var', income: 6000, cash: 15000, debt: 0, rate: 4 });
  const dsrIndep = Math.floor(6000 * 0.4 / 12 * annuity(4 + c0.stress, 30));   // 독립 계산: 연소득 × DSR 40% ÷ 12 × 연금 현가(실제 금리 + 스트레스)
  check('afford: DSR 기준 대출 원금 한도 = 독립 계산(월 200만 원 × 연금 현가(금리 4% + 스트레스 가산 · 30년))', Math.abs(v.dsrPrincipal - dsrIndep) <= 1 && v.dsrPrincipal > 30000 && v.dsrPrincipal < 30100, { v: v.dsrPrincipal, dsrIndep });
  check('afford: 집값 범위 lo(현금만)<hi(대출 포함 상한) · 상한일 때 대출·취득세·중개보수·기타·남는 현금 있음 · 필요한 돈 ≤ 현금', v.range && v.range.lo > 0 && v.range.hi > v.range.lo && v.at && v.at.loan > 0 && v.at.tax > 0 && v.at.broker > 0 && v.at.etc === 1000 && v.at.own <= 15000 && v.at.left >= 0, v);
  check('afford: 규제지역 담보 비율 40% · 대출 = 집값의 40% 이하', v.ltv === 0.4 && v.at.loan <= v.at.price * 0.4 + 1 && v.at.by === 'LTV', v.at);
  check('afford: 가정이 전부 나옴(금리 4% 가정 표시·스트레스·담보 비율·기준일·기존 대출 없음·기타 비용)', /금리 연 4%\(.*가정/.test(A.assume.join()) && /스트레스 금리 3%p/.test(A.assume.join()) && /담보 비율\(LTV\) 40%/.test(A.assume.join()) && /기존 대출은 없다/.test(A.assume.join()) && /1,000만/.test(A.assume.join()) && /2026-\d\d-\d\d/.test(A.asOf), A.assume);
  const A2 = await TL.run({ tool: 'afford', args: { income: 6000, cash: 15000, own: 'none', code: '11500', rate: 5, term: 20, debt_pay: 50 } }, E);
  const c2 = L.ctx({ g: 'reg', own: 'none', rtype: 'var', income: 6000, cash: 15000, debt: 600, rate: 5, term: 20 });
  check('afford: 금리 5%·20년·기존 대출 월 50만 원이면 한도가 줄고 독립 계산과 같음', Math.abs(A2.value.dsrPrincipal - Math.floor((6000 * 0.4 - 600) / 12 * annuity(5 + c2.stress, 20))) <= 1 && A2.value.dsrPrincipal < v.dsrPrincipal && !A2.assume.some(x => /기존 대출은 없다/.test(x)), A2.value);
  const M = await TL.run({ tool: 'afford', args: { pay: 200, rate: 4, term: 30 } }, E);
  check('afford(월 상환액 모드): 200만 원·30년·연 4% → 원금 = 독립 연금 공식', M.ok && Math.abs(M.value.fromPay.principal - Math.floor(200 * annuity(4, 30))) <= 1 && M.value.fromPay.principal === 41892, M.value);
  check('afford(월 상환액 모드): DSR 심사 기준(스트레스 +3%p)은 더 적은 원금', Math.abs(M.value.fromPay.principalStress - Math.floor(200 * annuity(7, 30))) <= 1 && M.value.fromPay.principalStress < M.value.fromPay.principal, M.value.fromPay);
  const MN = await TL.run({ tool: 'afford', args: { income: 6000 } }, E);
  check('afford: 현금 없이 연봉만이면 되묻지 않고 소득 기준 대출 한도만(현금 0 지어내지 않음 — 살 수 있는 집값 범위는 계산 안 함, 12/16 v156)', MN.ok === true && MN.value.noCash === true && MN.value.dsrPrincipal > 0 && !MN.value.range, MN);
  check('afford: 인자 확인(허용 목록·모양) · 모르는 인자 버림', TL.checkCall({ tool: 'afford', args: { income: 6000, cash: 15000, junk: 1 } }).ok && TL.checkCall({ tool: 'afford', args: { income: '6천' } }).ok === false && TL.NAMES.indexOf('afford') >= 0);
  const defs = LLM.toolDefs();
  check('afford: 도구 설명 600자 안 · 서버 허용 목록(LLM_TOOL_NAMES)에 있음', defs.find(d => d.name === 'afford').description.length <= 600 && /'villa_gap', 'afford'(, 'budget_search')?(, '[a-z_]+')*\]/.test(gs));
  const gArgs = HYB.groundArgs('afford', { income: 6000, cash: 15000, own: 'none', rate: 7 }, [S001[0]], [], { today: '2026-12-15' });
  check('afford: 사용자가 말하지 않은 금리(7%)는 지어낸 값으로 막고, 말한 연소득·현금은 통과', gArgs.miss.indexOf('rate') >= 0 && gArgs.args.income === 6000 && gArgs.args.cash === 15000, gArgs);

  /* ---------- ② 조건표: S001 8턴 재생 ---------- */
  const log = [];   // 화면 대화 기록(guide.js LOG 모양)
  const BOT = [
    '집값이 정해지지 않아 대출 한도를 정확히 말하기 어렵지만, 집값 1억 5천만 원을 가정하면 LTV 40%라 대출 한도는 약 6천만 원이에요. 현금 1억 5천만 원과 합치면 약 2억 1천만 원짜리까지 볼 수 있어요. 규제지역 여부와 기존 대출에 따라 달라져요. 이걸 여쭤보는 이유는 담보 비율이 달라지기 때문이에요. ' + '가정이 길게 이어지는 설명입니다. '.repeat(18) + '끝에 다음 행동을 제안드려요: 규제지역을 먼저 확인해 볼까요?',
    '앞서 대출 한도 1억 500만 원은 집값 2억 6,250만 원을 가정하고 LTV 40%를 적용한 값이에요. 연봉 6천만 원이면 DSR 기준으로는 더 크게 나와요. '.repeat(3),
    '집값이 정해지지 않았다면 먼저 월 상환액을 기준으로 볼 수 있어요. 어떤 기준으로 볼까요?', '서울은 규제지역(조정대상·투기과열)이라 담보 비율이 40%예요.', '현금 1억 5천만 원과 연봉 6천만 원 기준으로 계산할게요.', '월 상환액 기준으로 보겠습니다. ' + '기준을 바꾸면 숫자가 달라져요. '.repeat(25), '', ''];
  let lastInfo = null, prevBotCount = 0;
  const infoAt = (i, text) => {
    const users = log.filter(m => m.who === 'me').map(m => m.t);
    const bots = []; let u = 0; log.forEach(m => { if (m.who === 'me') u++; else if (m.hy) bots.push({ t: m.hy.t, nums: m.hy.nums || null, u }); });
    return { users, bots, turns: AC.turnsOf(log, text, 6) };
  };
  const loanR = await TL.run({ tool: 'loan_limit', args: { price: 26250, income: 6000, own: 'none', code: '11500' } }, E);
  const loanR2 = await TL.run({ tool: 'loan_limit', args: { price: 15000, own: 'none', code: '11500' } }, E);
  const nums1 = HYB.givenFrom([{ tool: 'loan_limit', args: { price: 15000 }, r: Object.assign({}, loanR2, { value: Object.assign({}, loanR2.value, { max: 6000 }) }) }]);
  const nums2 = HYB.givenFrom([{ tool: 'loan_limit', args: { price: 26250, income: 6000 }, r: Object.assign({}, loanR, { value: Object.assign({}, loanR.value, { max: 10500 }) }) }]);
  const numsA = HYB.givenFrom([{ tool: 'afford', args: { income: 6000, cash: 15000 }, r: A }]);
  const replay = [];
  for (let i = 0; i < S001.length; i++) {
    const info = infoAt(i, S001[i]), ct = HYB.ctabOf(S001[i], info);
    replay.push({ i, ct, info });
    log.push({ who: 'me', t: S001[i] });
    if (i === 6) { log.push({ who: 'bot', hy: { kind: 'ai', t: 'DSR 기준으로 매달 200만 원까지 갚을 수 있어 대출 원금은 약 3억 61만 원이에요. ' + '자세한 가정은 앞 설명과 같아요. '.repeat(25), nums: numsA } }); continue; }
    if (i === 7) continue;
    log.push({ who: 'bot', hy: { kind: 'ai', t: BOT[i], nums: i === 0 ? nums1 : i === 1 ? nums2 : null } });
  }
  const last = replay[7].ct;
  check('조건표 재생: 8턴 뒤 표가 1200자 이내', last.length > 0 && last.length <= 1200, last.length);
  check('조건표: 사용자가 말한 사실(현금 1억 5천·소득 6천·무주택 아님은 말한 적 없음·지역 강서구·출퇴근지·매매가 미정)', /현금 1억 5천/.test(last) && /소득 6천/.test(last) && /지역 강서구/.test(last) && /출퇴근지 강서구/.test(last) && /매매가 아직 미정/.test(last), last);
  check('조건표: 같은 값(6천 ↔ 6천만 원)은 정정으로 세지 않음', !/바뀐 값/.test(last), last);
  check('조건표: 앞 답 숫자와 근거 — 대출 한도 6천만 원(집값 1억 5,000만 원 가정·LTV 40%)과 1억 500만 원(집값 2억 6,250만 원 가정) 둘 다 근거와 함께', /\(1번째 답\) 대출 한도 6,000만 원 \(근거: 집값 1억 5,000만 원 가정/.test(last) && /\(2번째 답\) 대출 한도 1억 500만 원 \(근거: 집값 2억 6,250만 원 가정/.test(last) && /LTV 40%/.test(last), last);
  check('조건표: 소득(DSR) 기준 원금 3억 61만 원 · 살 수 있는 집값 상한 2억 2,700만 원과 근거(금리 4%·스트레스·30년·규제지역)', /소득\(DSR\) 기준 대출 원금 한도 3억 61만 원 \(근거: 연소득 6,000만 원/.test(last) && /금리 4%\(스트레스 \+3%p\) · 30년/.test(last) && /살 수 있는 집값 상한 2억 2,700만 원/.test(last), last);
  check('조건표: 4턴째 표에는 아직 나오지 않은 뒷턴 숫자(3억 61만)가 없음 · 2턴째 표에는 1턴 답의 6천만 원 근거', !/3억 61만/.test(replay[3].ct) && /대출 한도 6,000만 원/.test(replay[1].ct), [replay[3].ct, replay[1].ct]);
  const fall = HYB.ctabOf('이제 어떡하죠?', { users: ['현금 3억 있어요'], bots: [{ t: '지금 조건이면 대출 한도는 약 6천만 원이에요. 월 상환은 80만 원쯤이에요.' }] });
  check('조건표: 구조 숫자(hy.nums)가 없는 앞 답은 글에서 한도·월 상환 줄의 금액만 뽑음', /대출 한도 6천만 원/.test(fall) && /월 상환 80만 원/.test(fall) && /현금 3억/.test(fall), fall);
  const cr = HYB.ctabOf('그럼 계산해 주세요', { users: ['현금 9억 있어요', '연봉 5천 말고 6천이에요', '현금 9억 아니고 7억이에요'], bots: [] });
  check('조건표: 정정은 최신 값이 기준이고 정정 전 값은 바뀐 값에 남김(현금 9억→7억 · 소득 5천→6천)', /현금 7억/.test(cr) && !/말한 사실:[^\n]*현금 9억/.test(cr) && /바뀐 값:[^\n]*현금 9억→7억/.test(cr), cr);
  const fl = HYB.ctabOf('x', { users: ['현금 1억'], bots: Array.from({ length: 8 }, (_, i) => ({ t: '', u: i, nums: [{ what: '대출 한도', value: (i + 1) + '억', basis: '가정 '.repeat(70) }] })) });
  check('조건표: 길어지면 오래된 앞 답 숫자부터 버려 1200자 유지·가장 최근 것은 남음', fl.length <= 1200 && /8억/.test(fl) && !/ 1억 \(/.test(fl.split('앞 답 숫자:')[1] || ''), fl.length);
  check('조건표: 말한 것도 앞 답도 없으면 보내지 않음(빈 글)', HYB.ctabOf('안녕하세요', { users: [], bots: [] }) === '');

  /* ---------- ④ turnsOf: 최근 비서 답 2개는 900자 ---------- */
  const longT = n => ('가정 ' + n + ' 집값 3억·LTV 40%·금리 4%·30년 → 대출 한도 1억 2,000만 원. ').repeat(30);
  const lg = []; for (let k = 1; k <= 4; k++) { lg.push({ who: 'me', t: '질문 ' + k }); lg.push({ who: 'bot', hy: { kind: 'ai', t: longT(k) } }); }
  lg.push({ who: 'me', t: '질문 5' });
  const tn = AC.turnsOf(lg, '질문 5', 8), bt = tn.filter(x => x.r === 'b');
  check('turnsOf: 비서 답 4개 중 최근 2개만 f:1 · 900자 이하 · 200자보다 김', bt.length === 4 && bt.slice(-2).every(x => x.f === 1 && x.t.length <= 900 && x.t.length > 600) && bt.slice(0, 2).every(x => !x.f && x.t.length <= 200), bt.map(x => [x.f, x.t.length]));
  const oldLen = bt.length ? tn.reduce((n, x) => n + (x.r === 'b' ? Math.min(x.t.length, 200) : x.t.length), 0) : 0, newLen = tn.reduce((n, x) => n + x.t.length, 0);
  console.log(`  [측정] turnsOf 대화 글자 수: 예전(비서 답 200자 상한) ${oldLen}자 → 지금 ${newLen}자 (+${newLen - oldLen}자, 서버가 가린 뒤 최대 2개×700자 추가)`);
  const gwT = LLM.create({ on: true, provider: 'server', code: 'x', dev: 'abcdefabcdef1234', post: async () => ({ ok: false, why: 'fail' }) });
  const bb = gwT.build({ text: '질문 5', turns: tn, today: '2026-12-15' });
  check('게이트웨이 build: f:1 줄은 900자까지, 나머지 비서 줄은 200자로 자름', bb.turns.filter(x => x.r === 'b' && x.f === 1).length === 2 && bb.turns.filter(x => x.r === 'b' && x.f === 1).every(x => x.t.length > 600 && x.t.length <= 900) && bb.turns.filter(x => x.r === 'b' && !x.f).every(x => x.t.length <= 200), bb.turns.map(x => [x.r, x.f, x.t.length]));
  const fnSrc = /function llmUserMsg\(s\) \{[\s\S]*?\n\}/.exec(gs)[0];
  const llmUserMsg = new Function('aiMask', 'LLM_MAX_TEXT', 'LLM_TURNS', 'LLM_TURN_LEN', 'LLM_SLOTS', 'ymd', fnSrc + '; return llmUserMsg;')((t, n) => String(t == null ? '' : t).slice(0, n), 600, 6, 200, [], () => '2026-12-15');
  const um = llmUserMsg({ text: '질문 5', turns: bb.turns, today: '2026-12-15', ctab: '<조건표 — 시험>\n말한 사실: 현금 1억 5천', cand: '[calc_card {"q":"x"}] {"ok":true,"value":{"head":"후보 제목"}}' }).content;
  const botLines = um.split('\n').filter(x => /^비서: /.test(x));
  check('서버 llmUserMsg: 최근 6줄 안 비서 줄 3개 중 f:1 인 최근 2개만 900자까지 · 나머지 200자(+접두)', botLines.length === 3 && botLines.slice(-2).every(x => x.length > 600 && x.length <= 900 + 4) && botLines.slice(0, 1).every(x => x.length <= 200 + 4), botLines.map(x => x.length));
  check('서버 llmUserMsg: <조건표>와 <참고 후보>(도구 결과가 아니라 후보라는 안내 포함)가 새 문장 앞에', /<조건표>[\s\S]*현금 1억 5천<\/조건표>\n<참고 후보>\(집예보 규칙 계산이 이 문장으로 미리 만든 결과예요 — 도구 결과가 아니라 후보예요[\s\S]*후보 제목[\s\S]*<\/참고 후보>\n<새 문장>/.test(um), um.slice(-700));
  const um0 = llmUserMsg({ text: '질문', turns: [{ r: 'b', t: '가'.repeat(500) }], today: '2026-12-15' }).content;
  check('서버 호환: 옛 화면(조건표·후보·f 없음)은 예전 모양 그대로 — 비서 줄 200자', !/<조건표>|<참고 후보>/.test(um0) && um0.split('\n').find(x => /^비서: /.test(x)).length === 4 + 200, um0.slice(0, 400));
  check('서버 호환: 옛 화면의 round 2 items(function_call_output)도 그대로 받음(llmItems 규칙 유지)', /x\.type === 'function_call_output' && typeof x\.call_id === 'string'/.test(gs) && /if \(kind === 'plan' \|\| round === 1 \|\| \(fx && !Array\.isArray\(b\.items\)\)\) input = \[llmUserMsg/.test(gs));

  /* ---------- ① ⑤ 미리 계산 결과는 후보 ---------- */
  const posts = [];
  const mk = fn => LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefabcdef1234', post: async b => { posts.push(JSON.parse(JSON.stringify(b))); return fn(b, posts.length); } });
  const misread = { tool: 'calc_card', args: { q: '전세 10억으로 서울에서 가장 살기 좋은 아파트' }, r: { ok: true, value: { head: '증여세 10억 계산 결과', nums: [{ k: '증여세', v: '1억 7,000만 원' }] } } };   // 규칙이 잘못 읽은 결과(예)
  const askQ = '전세 10억으로 서울에서 가장 살기 좋은 아파트 추천해줘';
  let gw = mk(() => ({ ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.4, step: 'final', text: '전세 10억 예산이면 지역별 전세 시세를 나란히 비교해서 볼 수 있어요. 어느 출퇴근 지역이 편하세요?' }));
  let r = await gw.chat({ text: askQ, turns: [], today: '2026-12-15', pre: [misread] }, async () => ({ ok: false }));
  const p0 = posts[0], body0 = JSON.stringify(p0);
  check('후보: 미리 계산 결과가 function_call_output·function_call·items 로 전혀 들어가지 않음(round 1 · start)', p0.round === 1 && p0.start && !p0.items && !/function_call/.test(body0) && !/pre_\d/.test(body0), Object.keys(p0));
  check('후보: start.cand 로 전달(도구 이름·질문·결과) · 이번 질문 자체와 분리됨', typeof p0.start.cand === 'string' && /calc_card/.test(p0.start.cand) && /증여세 10억/.test(p0.start.cand) && p0.start.text === askQ, p0.start.cand);
  check('후보: 답이 후보 숫자(1억 7,000만)를 쓰지 않았으니 결과 목록·근거에 후보가 남지 않음(잘못 읽은 후보가 답의 링크·근거가 되지 않음)', r.ok && !r.results.some(x => x.pre) && r.rounds === 1, r.results);
  posts.length = 0;
  gw = mk(() => ({ ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.4, step: 'final', text: '증여세는 1억 7,000만 원이에요. 다른 조건도 볼까요?' }));
  r = await gw.chat({ text: '10억 아파트 증여세', turns: [], today: '2026-12-15', pre: [misread] }, async () => ({ ok: false }));
  check('후보: 질문과 맞아 AI 가 후보 숫자로 바로 답하면 한 번 왕복으로 끝나고(속도 이득 유지) 숫자 확인도 통과 · 쓰인 후보는 결과에 pre 표시', r.ok && posts.length === 1 && /1억 7,000만 원/.test(r.text) && r.results.length === 1 && r.results[0].pre === 1, { posts: posts.length, t: r.text, res: r.results });
  posts.length = 0;
  gw = mk((b, k) => k === 1 ? { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'tool', items: [{ role: 'user', content: 'x' }], calls: [{ call_id: 'a', name: 'region_rank', arguments: '{"region":"서울"}' }] }
    : { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: '서울 순위를 확인했어요.' });
  r = await gw.chat({ text: askQ, turns: [], today: '2026-12-15', pre: [misread] }, async n => ({ ok: true, value: { head: n + ' 결과' } }));
  check('후보: AI 가 후보를 무시하고 필요한 도구를 직접 부르면 그 결과만 도구 결과로 붙음(2번째 요청 items 의 function_call_output 은 AI 가 고른 것 하나뿐)', posts.length === 2 && posts[1].items.filter(i => i.type === 'function_call_output').length === 1 && !/증여세/.test(JSON.stringify(posts[1].items.filter(i => i.type === 'function_call_output'))) && r.ok, posts[1] && posts[1].items);
  /* 화면 전체 경로: 첫 질문(S001 ①)에서 규칙이 만든 후보와 조건표가 start 로 같이 가는지 */
  posts.length = 0;
  const post2 = async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; posts.push(JSON.parse(JSON.stringify(b))); return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.4, step: 'final', text: '현금 1억 5천만 원과 연봉 6천만 원이면 먼저 대출 한도를 계산해 볼까요?' }; };
  const gw2 = LLM.create({ on: true, provider: 'server', mockFallback: true, code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: post2 }); gw2.state.srvLive = true;
  const HY = HYB.create({ gw: gw2, E });
  const info1 = infoAt(0, S001[0]); info1.first = 1; info1.live = true; info1.turns = [];
  const out = await HY.handle(S001[0], null, info1);
  const s0 = posts[0] && posts[0].start;
  check('화면 경로: 첫 질문 → 규칙 후보(calc_card)는 start.cand · 조건표는 start.ctab · 어디에도 function_call_output 없음 · 답 나옴', out && out.msgs && s0 && /calc_card/.test(s0.cand || '') && /현금 1억 5천/.test(s0.ctab || '') && /지역 강서구/.test(s0.ctab) && !/function_call/.test(JSON.stringify(posts[0])), { cand: s0 && (s0.cand || '').slice(0, 120), ctab: s0 && s0.ctab });
  const HYe = HYB.create({ gw: LLM.create({ on: true, provider: 'server', code: 'x', dev: 'abcdefgh12345678', post: async b => (b.action === 'llmStatus' ? { ok: true, live: true } : { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.4, step: 'final', text: '답이에요.' }) }), E });
  const sent = []; const gw3 = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(b); return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.4, step: 'final', text: '답이에요.' }; } }); gw3.state.srvLive = true;
  await HYB.create({ gw: gw3, E }).handle(S001[7], null, Object.assign(infoAt(7, S001[7]), { first: 1, live: true }));
  const s7 = sent[0] && sent[0].start;
  check('화면 경로: 8번째 질문의 요청에 조건표(앞 답 숫자 포함)와 최근 비서 답 f:1 이 실림', s7 && /대출 한도 6,000만 원/.test(s7.ctab) && /3억 61만/.test(s7.ctab) && s7.ctab.length <= 1200 && s7.turns.some(x => x.f === 1), s7 && { c: s7.ctab && s7.ctab.length, t: s7.turns.map(x => [x.r, x.f, x.t.length]) });
  /* engine #367 12/27 MX004: 같은 화면(E)에서 앞 대화가 찾은 후보(제주 아파트 매매)가 새 대화(앞 비서 답 없음)의 '<이 대화의 후보>'로 넘어가지 않음 · 이어 묻기는 그대로 */
  { const Ec = Object.assign(Object.create(Object.getPrototypeOf(E)), E), sc = []; const gw4 = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; sc.push(b); return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.4, step: 'final', text: '답이에요.' }; } }); gw4.state.srvLive = true;
    const H4 = HYB.create({ gw: gw4, E: Ec }), put = () => HYB._candPut(Ec, [{ tool: 'budget_search', r: { value: { items: [{ apt: '외도부영1차', dong: '외도일동', code: '50110', price: 21000, area: 49.9, jr_pct: 80 }, { apt: '광명샤인빌', dong: '조천읍 함덕리', code: '50110', price: 19800, area: 59.3, jr_pct: 82 }] } } }]);
    put(); await H4.handle('제주 제주시 전세 1억 4천 오피스텔 찾아 주세요', null, { first: 1, live: true, turns: [] });
    const n1 = sc.length; check('새 대화: 앞 대화 후보(외도부영1차·광명샤인빌)가 새 대화 첫 질문 조건표에 안 실림', n1 > 0 && !/외도부영1차|광명샤인빌/.test(JSON.stringify(sc[n1 - 1].start || sc[n1 - 1])), String((sc[n1 - 1] && sc[n1 - 1].start && sc[n1 - 1].start.ctab) || '').slice(0, 200));
    put(); await H4.handle('그중 전세가율 낮은 곳은?', null, { first: 1, live: true, turns: [{ r: 'u', t: '제주 아파트 2억 이하' }, { r: 'b', t: '외도부영1차·광명샤인빌을 찾았어요.' }] });
    const s9 = sc[sc.length - 1]; check('이어 묻기: 같은 대화(앞 비서 답 있음)의 후보는 그대로 조건표에 실림', s9 && /이 대화의 후보[^\n]*외도부영1차/.test(String((s9.start && s9.start.ctab) || '')), String((s9 && s9.start && s9.start.ctab) || '').slice(0, 200)); }
  { const so = []; const gw5 = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; so.push(b); return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.4, step: 'final', text: '답이에요.' }; } }); gw5.state.srvLive = true;
    await HYB.create({ gw: gw5, E }).handle('2억 원으로 제주 제주시 아파트 세전 알아보고 있어요', null, { first: 1, live: true, turns: [] }); const st = so[0] && so[0].start;
    check('오타 후보: v1 도 글은 그대로(세전) + 조건표 맨 앞에 <오타 후보>', st && /세전/.test(st.text) && /^<오타 후보>/.test(String(st.ctab || '')), st && { t: st.text, c: String(st.ctab || '').slice(0, 120) }); }
  check('화면: 모든 화면이 쓰는 guide.js 가 앞 답(botsOf)을 hybrid 에 넘김 · hy.nums 저장', /bots: botsOf\(prev\)/.test(read('assets/guide.js')) && /gv\.length \? \{ nums: gv \}/.test(read('assets/assistant-hybrid.js')));

  /* ---------- ⑤ 서버 지시문·버전 ---------- */
  check('서버 지시문: 규칙 41(조건표 일관성·숫자가 달라지면 이유)·42(말뜻 먼저)·43(afford) 추가 · 규칙 27 은 후보로', /'41\. <조건표>/.test(gs) && /왜 다른지/.test(gs) && /'42\. 먼저 사용자의 말뜻·의도/.test(gs) && /'43\. 집값을 아직 모르는 채/.test(gs) && /<참고 후보>는 화면이 낱말 규칙으로 미리 계산해 둔 후보일 뿐/.test(gs) && !/call_id 가 pre_ 로 시작/.test(gs));
  check("서버 버전: SERVER_VERSION v145 · 맨 위 'v145 변경 요약 한 줄' 이 v143 위", /const SERVER_VERSION = 'v(?:1(?:4[5-9]|[5-9]\d)|[2-9]\d\d)';/.test(gs) && gs.indexOf('v145 변경 요약 한 줄') > 0 && gs.indexOf('v145 변경 요약 한 줄') < gs.indexOf('v143 변경 요약 한 줄'));
  const LS = /const LLM_SYS = \[([\s\S]*?)\n\]\.join/.exec(gs)[1];
  console.log(`  [측정] 시스템 지시문(LLM_SYS) 글자 수: 규칙 41~43·27 수정 +${(LS.length - LS.replace(/\n  '4[123]\.[\s\S]*?\/\/ v145/g, '').length)}자 (총 ${LS.length}자) · 요청마다 조건표 최대 1200자 + 후보(질문에 맞는 규칙이 있을 때) 최대 4500자(보통 300~1400자)`);
  try { new Function(gs); check('서버 파일 문법', true); } catch (e) { check('서버 파일 문법', false, e.message); }
  try { require('../worker/build.js').generate(); check('새 서버(worker) 생성 코드: 구글 서버 원본에서 문제없이 만들어짐', true); } catch (e) { check('새 서버(worker) 생성 코드', false, e.message); }

  console.log(`ai-first-context: ${ok} 통과 · ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})();
/* 대표 12/15 11:13 '고객이 생각지도 못한 것을 먼저 짚어 주기' · 10:52 '전세 10억 삼성역 30분' — 서버 지시문 규칙 44·45 */
{
  const gs = require('fs').readFileSync(require('path').join(__dirname, 'agent-backend.gs'), 'utf8');
  const ok44 = /'44\. 먼저 챙겨 주는 비서/.test(gs) && /질문을 하나만 그 이유와 함께/.test(gs) && /제안 없이 짧게 마친다/.test(gs);
  const ok45 = /'45\. [^']*budget_search[^']*"자료가 없다"고 답하기 전에 반드시 먼저 부른다/.test(gs) && /'afford', 'budget_search'(, '[a-z_]+')*\]/.test(gs);
  console.log((ok44 ? '  통과: ' : '  실패: ') + '규칙 44 — 묻지 않은 중요한 것 1~2가지 + 질문 하나, 끝내면 제안 없음');
  console.log((ok45 ? '  통과: ' : '  실패: ') + '규칙 45 — 금액·통근 조건이면 자료 없다 하기 전에 budget_search, 서버 허용');
  if (!(ok44 && ok45)) process.exitCode = 1;
}
