/* 내 비서 먼저 보여 주기 회귀 시험(v20 — 대표 12/10 18:55 '서버에서 한번 오가는데만 4.7초면 누가 답을 기다리고 있겠어?', engine #239) — 화면 쪽만, 비용 0원
   ① 미리 계산 카드(assistant-hybrid preCard): 숫자 줄이 있는 규칙 도구 결과만 카드로, 숫자는 도구 결과 그대로
   ② onPre 는 서버 왕복보다 먼저 불림(가짜 서버 1.5초 지연 — 카드가 먼저, AI 답은 그 뒤), AI 답에는 카드가 섞이지 않음(카드 중복 없음)
   ③ 화면 연결(guide.js 실제 AI 먼저 자리): '확인하고 있어요' 진행 표시(stage ai) · 카드를 진행 표시 위에 · 12초 기다림 · 실패·시간 초과면 카드로 마무리(오류 문구 없음)
   ④ 서버 깨우기(입력창 포커스·글쓰기 — 실제 AI 기기만, GET ping) · 실제 AI 시험 실행기의 첫 내용 표시 시간·완료 시간·깨우기 효과 지표
   node tools/asst-first-paint-test.js — 바깥 호출 없음 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const R = require('./assistant-eval/run.js'), LLM = require('../assets/llm-gateway.js'), HYB = require('../assets/assistant-hybrid.js'), RUN = require('./ai-live/run.js'), GR = require('./ai-live/grade.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 400) : ''); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  /* ① preCard */
  const preR = { tool: 'consult_topic', args: { q: 'x' }, r: { ok: true, value: { head: '월세 300만 원 상가 8억이면 연 4.5%예요', nums: [{ k: '연 수익률', v: '4.5%', s: '월세×12 ÷ 매매가' }, { k: '', v: 'x' }], links: [{ t: '수익률 계산기', href: 'solve/' }], next: '공실을 넣어 볼까요?' }, asOf: '2026-12-10', src: [{ t: '집예보 계산' }] } };
  const info0 = { tool: 'rule_info', r: { ok: true, value: { head: 'DSR은 소득 대비 빚 상환 비율이에요', nums: [] } } };
  let c = HYB.preCard([info0, preR]);
  check('숫자 줄 없는 안내는 건너뛰고 숫자 카드만', c && c.kind === 'card' && c.head === preR.r.value.head && c.nums.length === 1 && c.nums[0].v === '4.5%' && c.tag === '먼저 계산한 것', c);
  check('카드 기준·근거·화면 링크·다음 질문을 함께(마무리용)', c.asOf[0] === '2026-12-10' && c.src[0].t === '집예보 계산' && c.links[0].href === 'solve/' && /공실/.test(c.next));
  check('ok 가 아니거나 숫자 없으면 카드 없음', HYB.preCard([info0]) === null && HYB.preCard([{ tool: 'calc_card', r: { ok: false, why: 'need', value: { head: 'h', nums: [{ k: 'a', v: '1' }] } } }]) === null && HYB.preCard([]) === null);
  check('카드 html: 머리·숫자 줄', /먼저 계산한 것/.test(HYB.html(c, { esc: s => String(s), row: 1 })) && /4\.5%/.test(HYB.html(c, { esc: s => String(s), row: 1 })));

  /* ② 실제 흐름(가짜 서버 1.5초): onPre 가 서버 답보다 먼저, AI 답 msgs 는 AI 문장만 */
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  let srvAt = 0;
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefabcdef1234', post: async b => { if (b.action !== 'llm') return { ok: true, live: true }; await sleep(1500); srvAt = Date.now(); return { ok: true, step: 'final', text: '상가 수익률은 월세와 공실에 따라 달라져요. 공실 기간도 함께 보시면 좋아요.', won: 1, tier: 'luna', model: 'fake' }; } });
  gw.state.srvLive = true;
  const HY = HYB.create({ gw, E });
  let preAt = 0, preC = null; const t0 = Date.now();
  const r = await HY.handle('월세 300 받을 상가 8억이면?', null, { first: 1, live: true, turns: [], onPre: x => { preAt = Date.now(); preC = x; return true; } });
  check('카드가 서버 답보다 먼저(0.3초 안)', preC && preAt && preAt - t0 < 300 && preAt < srvAt, { pre: preAt - t0, srv: srvAt - t0, head: preC && preC.head });
  check('카드 숫자 = 규칙 도구 결과(지어낸 숫자 없음)', preC && preC.nums.every(n => r.trace.res.some(x => JSON.stringify(x.r).indexOf(n.v) >= 0)), preC && preC.nums);
  check('AI 답 msgs 는 AI 문장 하나(카드 중복 없음)', r && r.msgs && r.msgs.length === 1 && r.msgs[0].hy.kind === 'ai', r && r.msgs);
  const gwF = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefabcdef1234', post: async b => b.action !== 'llm' ? { ok: true, live: true } : { ok: false, why: 'fail' } });
  gwF.state.srvLive = true;
  let preF = null; const rF = await HYB.create({ gw: gwF, E }).handle('월세 300 받을 상가 8억이면?', null, { first: 1, live: true, turns: [], onPre: x => { preF = x; return true; } });
  check('AI 실패여도 카드는 이미 나감 + fallback(부르는 쪽이 카드로 마무리)', preF && rF && rF.fallback && !rF.msgs, rF);
  let thrown = await HYB.create({ gw, E }).handle('월세 300 받을 상가 8억이면?', null, { first: 1, live: true, turns: [], onPre: () => { throw new Error('화면 오류'); } });
  check('화면 쪽 onPre 오류는 답에 영향 없음', thrown && thrown.msgs && thrown.msgs.length === 1);

  /* ③ 화면 연결 */
  const GJ = read('assets/guide.js'), AH = read('assistant/index.html');
  check('guide: 진행 표시 stage ai 를 먼저 · 미리 계산 카드는 들고 있다가 AI 실패 때만', /const ty = \{ who: 'bot', t: '…', typing: 1, stage: 'ai' \};\s*LOG\.push\(ty\); paint\(\);/.test(GJ) && /const onPre = c => \{ if \(!open1 \|\| preHold \|\| !c\) return false; preHold = c; return false; \};/.test(GJ) && /if \(preHold && !preM\) \{ preM = /.test(GJ) && /onPre, (users: usersOf\(prev\), (bots: botsOf\(prev\), )?)?turns:/.test(GJ));
  check('guide: 카드 있으면 12초·없으면 40초(12초 뒤 ai2 문구, 12/12 규칙 답으로 몰래 바뀌던 것) — 새 서버 답 글이 흐르는 중이면 최대 45초까지 미룸', /const AI_WAIT = 12000, AI_WAIT_LONG = 40000;/.test(GJ) && /if \(preM \|\| w2 <= w1\) return chk\(res\);\s*ty\.stage = 'ai2'; paint\(\);/.test(GJ) && /setTimeout\(\(\) => chk\(res\), w2 - w1\)/.test(GJ) && /res\(\{ fallback: 'wait' \}\)/.test(GJ) && /JDJ_ASTREAM_AT[\s\S]{0,120}110000/.test(GJ));   // 대표 12/22: 규칙 카드는 AI 실패 때만 · 긴 답 흐르는 중이면 110초까지
  check("내 비서: 12초 넘은 복잡한 상담 '자세히 계산하고 있어요' + '조금만 기다려 주세요'", /m\.stage === 'ai2' \? '자세히 계산하고 있어요'/.test(AH) && /ai2: \['조금만 기다려 주세요'\]/.test(AH) && /data-k'\) === 'ai2'\) \{ st\.textContent = L\[0\]; return; \}/.test(AH));
  check('guide: 카드 보여 줬으면 실패·시간 초과에 카드 + 링크로 마무리(규칙 경로로 다시 가지 않음, 오류 문구 없음)', /if \(preM\) \{[\s\S]{0,700}kind: 'next', head: '이어서 보기'[\s\S]{0,200}save\(\); paint\(\); return;\s*\}/.test(GJ) && !/(오류|실패했어요|에러)/.test(GJ.slice(GJ.indexOf('v20 먼저 보여 주기'), GJ.indexOf('if (aiFirstOn && await planTry(null))'))));
  check('guide: AI 답은 카드 아래에(같은 카드 다시 안 넣음, 같은 기준·근거 줄 빼기)', /m\.hy\.head === preM\.hy\.head/.test(GJ) && /asOf: \(m\.hy\.asOf \|\| \[\]\)\.filter\(x => a0\.indexOf\(x\) < 0\)/.test(GJ) && /o\.keepPre\(preM\.id\)/.test(GJ));
  check("내 비서: '확인하고 있어요' + 단계(자료 찾는 중 → 계산 중 → 정리 중)", /ai: \['자료 찾는 중', '계산 중', '정리 중'\]/.test(AH) && /m\.stage === 'ai' \? '확인하고 있어요'/.test(AH) && /keepPre: keepPre/.test(AH));
  check('내 비서: 서버 깨우기는 실제 AI 기기만·GET ping·20초 간격·입력창 포커스/글쓰기', /var aiWarm = function \(\) \{ (if \(AST && AST\.wkOn\(\{ action: 'llm' \}\)\) return; \/\*[^*]*\*\/ )?if \(!AI_WARM \|\| \(!HYLIVE && !HYPUB && !HYBETA\) \|\| Date\.now\(\) - SRV_AT < AI_WARM_GAP\) return;/.test(AH) && /\?action=ping/.test(AH) && /AI_WARM_GAP = 20000/.test(AH) && /focusin[\s\S]{0,80}gcIn/.test(AH));
  check('파일 번호: guide v82 · assistant-hybrid v21 (화면·서비스 워커)', ['index.html', 'assistant/index.html', 'solve/index.html', 'sw.js'].every(f => /guide\.js\?v=(10[5-9]|1[1-9]\d)/.test(read(f))) && (t => +((/assistant-hybrid\.js\?v=(\d+)/.exec(t) || [])[1] || 0) >= 24)(AH));

  /* ④ 실제 AI 시험 실행기 지표 */
  check('ASST_TEST.ask: 첫 내용 표시 시간·완료 시간·카드 머리', /first: tf \? tf - t0 : done, done: done, preCard: pc/.test(AH));
  const sp = RUN.speedOf([{ live: true, ms: 6000, first: 200, preCard: 'a' }, { live: true, ms: 8000, first: 8000, preCard: '' }, { live: true, ms: 13000, first: 300, preCard: 'b' }, { live: false, ms: 1 }]);
  check('speedOf: 첫 내용 p50·완료 p50·카드 먼저·12초 넘은 답', sp.n === 3 && sp.firstP50 === 300 && sp.doneP50 === 8000 && sp.preCardN === 2 && sp.over12 === 1 && sp.in1s === 66.7, sp);
  const md = GR.markdown(GR.summary([]), [], { speed: sp, warm: { coldMed: 900, warmMed: 400, gain: 500, pingMed: 700 } });
  check('요약에 화면 속도·서버 깨우기 효과 줄', /첫 내용 표시 p50 0\.3초/.test(md) && /서버 깨우기 효과\(AI 안 부름\): 차가운 요청 중간값 900ms/.test(md));
  check('warmProbe: Apps Script 주소가 아니면 재지 않음', (await RUN.warmProbe(null, 0, 'https://example.com/x', 1)) === null);

  console.log(`\n내 비서 먼저 보여 주기 시험: ${ok}/${ok + bad} 통과`);
  if (bad) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
