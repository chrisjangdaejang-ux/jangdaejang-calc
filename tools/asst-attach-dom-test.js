/* 서류 올리기 단추 — 실제 답 경로(v1 assistant-hybrid · v2 assistant-v2) → 실제 렌더러(HYB.html) → 실제 브라우저(크로미움) 클릭 → 실제 첨부 창(doc-attach.js) 열림.
   12/28 ChatGPT 독립 QA #923 HOLD 반례: docAsk 가 m.hy.quick 에 '^attach' 를 넣었지만 HYB.html qk 가 data-qv 로 그려 누르면 질문으로 보내지고 첨부 창이 안 열림(AI 0/2).
   + 서류 분석 의도가 아닌 말('발급 방법'·'주민등록등본 발급 어디서'·'갱신청구권'·'분석은 하지 말고 시세만')에 단추가 붙던 것, 첨부 모듈이 없을 때 단추가 보이던 것.
   실행: node tools/asst-attach-dom-test.js   (playwright 없으면 화면 부분만 건너뜀) */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('./assistant-eval/run.js'), HYB = require('../assets/assistant-hybrid.js'), AV = require('../assets/asst-view.js');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; });
/* v1: 실제 AI(서버) 답 경로 — 가짜 창구는 글만 돌려줌 */
const E1 = Object.assign(R.envOf(), { rules: R.rulesOf() });
const gw1 = text => ({ cfg: { on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678' }, adapter: () => ({ ready: () => true }), state: { srvLive: true, live: true },
  chat: async () => ({ ok: true, text, results: [], won: 0.1, tier: 'luna', model: 'x', rounds: 1 }) });
const v1 = async (q, text, tn) => { const H = HYB.create({ gw: gw1(text || '등기부등본을 올리거나 내용을 붙여 주시면 쉬운 말로 정리해 드릴게요.'), E: E1 }); const o = await H.handle(q, null, { live: true, first: 1, turns: tn || [], users: (tn || []).filter(x => x.r === 'u').map(x => x.t), noPre: 1 }); return o && o.msgs ? o.msgs[o.msgs.length - 1].hy : null; };
/* v2 */
const gw2 = text => LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => b.action === 'llmStatus' ? { ok: true, live: true } : { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text } });
const v2 = async (q, text, tn) => { const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async () => ({ ok: true, value: { head: 'ok', rows: ['1. 가'] } }) };
  const A = V2.create({ gw: gw2(text || '등기부등본을 올리거나 내용을 붙여 주시면 갑구·을구를 쉬운 말로 정리해 드릴게요.'), E: { G, sggList, sidoList: IX.sido, today: '2026-12-28' }, TL, retryMs: 0 });
  const r = await A.handle(q, null, tn ? { turns: tn, users: tn.filter(x => x.r === 'u').map(x => x.t) } : {}); return r && r.msgs && r.msgs[0] && r.msgs[0].hy; };
const hasAtt = hy => !!(hy && Array.isArray(hy.quick) && hy.quick.some(x => x && x[0] === '^attach'));
const view = hy => HYB.html(hy, { esc, href: x => x, row: 1 });

const POS = [['등기부등본 분석하려고 해', '등기부등본'], ['전세 계약서 특약 괜찮은지 봐 줘', '계약서'], ['이 집 등기부 근저당 있는지 확인해 줘', '등기부등본'], ['등기부등본 떼 왔는데 위험한지 봐줘', '등기부등본'],
  ['매매계약서 검토해 줘', '계약서'], ['등기부 말고 계약서 봐 줘', '계약서'], ['등기부 올릴게', '등기부등본'], ['등기사항전부증명서 해석해 주세요', '등기부등본'], ['월세 계약서 사진 찍었는데 문제 없는지 봐줄래?', '계약서'],
  /* ChatGPT 재검증 HOLD(12/28 17시) + 변형 */
  ['등기사항전부증명서 위험한 부분 알려주세요', '등기부등본'], ['등기부등본 위험한 내용 알려줘', '등기부등본'], ['등기부등본 문제점 알려줘', '등기부등본'], ['등기부등본 사진을 어떻게 보내?', '등기부등본'], ['이 서류를 분석해 주세요', '서류'], ['이 서류 첨부할게', '서류'],
  ['시세는 됐고 등기부등본 분석해 줘', '등기부등본'], ['등기부등본 떼 왔는데 위험하지 않은지 봐줘', '등기부등본'], ['계약서 사진 있어. 어떻게 보내면 돼?', '계약서'], ['이 집 계약서 봐 주고 등기부는 빼고', '계약서'], ['등기부등본에 근저당이 없는지 확인해 줘', '등기부등본']];
const NEG = ['등기부 분석은 하지 말고 시세만 확인해 줘', '등기부등본 발급 방법이 어떻게 돼?', '주민등록등본 발급 어디서 확인해?', '임대차 계약 갱신청구권 어떻게 행사해?', '계약서 작성 방법 알려줘',
  '등기부등본 어디서 떼?', '등기부등본 열람 비용 얼마야', '등기부등본 인터넷으로 발급하는 법', '특약 어떻게 써야 해?', '등기부 확인은 됐고 시세 알려줘', '등기부등본 분석 필요 없어 시세만',
  '가족관계증명서 떼는 곳', '등기 수수료 얼마야?', '오피스텔 취득세 얼마야?', '계약서 쓸 때 중개수수료는?', '주민등록 등본 무인 발급기 어디 있어?', '계약서 양식 있어?', '등기부등본 빼고 실거래가만 보여 줘',
  /* ChatGPT 재검증 HOLD(12/28 17시) + 변형 */
  '등기부등본 검토하지 않아도 돼. 아파트 시세 확인해 줘', '등기부등본 분석 안 할래. 시세 확인해 줘', '등기부등본은 안 봐도 돼, 시세 봐줘', '계약서 검토는 필요 없고 매물 위험한지 봐줘', '계약서 보고 싶지 않아. 세금 확인해 줘', '대출 서류 뭐가 필요해?', '청약 서류 어떻게 보내?', '사진 어떻게 보내?', '아파트 시세 확인해 줘'];

(async () => {
  globalThis.JDJ_ATTACH = { on: () => true, open: () => {} };
  const H = {};
  for (const [q, kind] of POS) for (const [nm, f] of [['v1', v1], ['v2', v2]]) {
    const hy = await f(q); const lab = `${kind} 올리기 (사진·PDF)`;
    check(`${nm} 서류 분석 의도 → 맨 앞 [${lab}] 단추·📎 안내 한 번: ${q}`, hy && hy.quick && hy.quick[0][0] === '^attach' && hy.quick[0][1] === lab && (String(hy.t).match(/📎/g) || []).length === 1, hy);
    const h = hy ? view(hy) : ''; check(`${nm} 렌더: data-attach 단추(질문 단추 data-qv="^attach" 아님): ${q}`, h.indexOf(`<button type="button" data-attach="1">📎 ${lab}</button>`) >= 0 && h.indexOf('data-qv="^attach"') < 0, h.slice(-400));
    if (!H[nm]) H[nm] = hy; }
  for (const q of NEG) for (const [nm, f] of [['v1', v1], ['v2', v2]]) { const hy = await f(q, '네, 안내해 드릴게요.'); check(`${nm} 서류 분석 의도 아님 → 단추·📎 안내 없음: ${q}`, hy && !hasAtt(hy) && !/📎/.test(String(hy.t)), hy && { q: hy.quick, t: hy.t }); }
  /* AI 답이 스스로 서류를 올려 달라고 한 경우 · 이어 묻기 '사진 어떻게 보내?' — 답 글은 그대로 두고 단추만 */
  { const AT0 = '전세 보증금이 걱정되시면 등기부등본을 올려 주시면 선순위 채권을 함께 볼게요.', T1 = [{ r: 'u', t: '등기부등본 분석하려고 해' }, { r: 'b', t: '갑구와 을구를 나눠 볼게요.' }], T2 = [{ r: 'u', t: '이 집 전세 들어가도 될까?' }, { r: 'b', t: '계약서를 첨부해 주시면 특약을 같이 볼게요.' }], T3 = [{ r: 'u', t: '강남구 아파트 시세' }, { r: 'b', t: '강남구 시세예요.' }];
    for (const [nm, f] of [['v1', v1], ['v2', v2]]) {
      let hy = await f('이 집 전세 들어가도 안전할까?', AT0); check(`${nm} AI 가 서류를 올려 달라고 함 → 단추 · AI 글 그대로`, hasAtt(hy) && /등기부등본 올리기/.test(hy.quick[0][1]) && String(hy.t).indexOf(AT0) >= 0, hy && { q: hy.quick, t: hy.t });
      hy = await f('등기부등본 분석 안 할래. 시세 확인해 줘', AT0); check(`${nm} 사용자가 서류를 거절했으면 AI 가 권해도 단추 없음`, hy && !hasAtt(hy), hy && hy.quick);
      hy = await f('전세대출 서류는 어디에 내?', '재직증명서 같은 서류는 은행에 제출해 주세요. 은행 앱에 첨부해 주시면 돼요.'); check(`${nm} 기관에 내라는 안내 → 단추 없음`, hy && !hasAtt(hy), hy && hy.quick);
      hy = await f('사진 어떻게 보내?', '사진으로 보내실 수 있어요.', T1); check(`${nm} 이어 묻기 '사진 어떻게 보내?'(앞 말 등기부 분석) → 등기부등본 단추`, hasAtt(hy) && /등기부등본 올리기/.test(hy.quick[0][1]), hy && hy.quick);
      hy = await f('사진 어떻게 보내?', '사진으로 보내실 수 있어요.', T2); check(`${nm} 이어 묻기(앞 답이 계약서를 요청) → 계약서 단추`, hasAtt(hy) && /계약서 올리기/.test(hy.quick[0][1]), hy && hy.quick);
      hy = await f('사진 어떻게 보내?', '어떤 사진인지 알려 주세요.', T3); check(`${nm} 앞 대화가 서류가 아니면 단추 없음`, hy && !hasAtt(hy), hy && hy.quick);
      hy = await f('그럼 시세는?', '시세를 볼게요.', T1); check(`${nm} 주제를 바꾸면 앞 서류 단추를 이어 붙이지 않음`, hy && !hasAtt(hy), hy && hy.quick); } }
  /* 질문 꼴(ask) 답도 같은 렌더러 */
  { const m = { hy: { kind: 'ask', t: '어느 서류인가요?', quick: [['~x', '가']] } }; AV.docAsk(m, '등기부등본 분석하려고 해'); const h = view(m.hy);
    check('ask 렌더도 data-attach 단추', /<button type="button" data-attach="1">📎 등기부등본 올리기 \(사진·PDF\)<\/button>/.test(h) && h.indexOf('data-qv="^attach"') < 0, h); H.ask = m.hy; }
  /* 첨부 모듈이 없거나 꺼진 화면: 단추 없음(닫힌 상태 유지) */
  for (const [n, A] of [['모듈 미로딩', undefined], ['꺼짐 on()=false', { on: () => false, open: () => {} }], ['open 없음', { on: () => true }]]) {
    if (A === undefined) delete globalThis.JDJ_ATTACH; else globalThis.JDJ_ATTACH = A;
    for (const [nm, f] of [['v1', v1], ['v2', v2]]) { const hy = await f('등기부등본 분석하려고 해'); check(`${nm} ${n}: 단추 없음`, hy && !hasAtt(hy) && !/📎/.test(String(hy.t)), hy && hy.quick); } }
  globalThis.JDJ_ATTACH = { on: () => true, open: () => {} };

  /* 실제 브라우저: 실제 doc-read.js·doc-attach.js + 화면(assistant/index.html)의 실제 클릭 처리 코드 → 단추를 누르면 첨부 창(role=dialog)이 열리고 질문으로 보내지지 않음 */
  let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 화면 시험 건너뜀'); }
  else {
    const page = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
    const i0 = page.indexOf("  document.addEventListener('click', function (e) {\n    var at = "), i1 = page.indexOf('}, true);', i0);   // 서류 올리기 캡처 처리(따로 한 덩어리)
    check('화면 코드: 서류 올리기 단추 클릭 처리(캡처 단계)가 있음', i0 > 0 && i1 > i0);
    const capture = i0 > 0 ? page.slice(i0, i1 + 9) : '';
    const rd = fs.readFileSync(path.join(__dirname, '..', 'assets', 'doc-read.js'), 'utf8'), at = fs.readFileSync(path.join(__dirname, '..', 'assets', 'doc-attach.js'), 'utf8');
    const br = await pw.chromium.launch();
    for (const W of [412, 1440]) {
      for (const nm of ['v1', 'v2', 'ask']) {
        const pg = await br.newPage({ viewport: { width: W, height: 900 } });
        await pg.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body><div id="chat"><div class="arow">${view(H[nm])}</div></div>
<script>window.JDJ_SITE = { ATTACH_ENABLED: true }; window.__sent = []; window.__track = [];</script></body></html>`);
        await pg.addScriptTag({ content: rd }); await pg.addScriptTag({ content: at });
        /* guide.js 처럼 data-qv 를 질문으로 보내는 처리(버블 단계) — 첨부 단추가 질문으로 새면 여기에 잡힘 */
        await pg.addScriptTag({ content: `(function(){ var v2On = function(){ return true; }, T = function(n){ window.__track.push(n); };\n${capture}\n document.getElementById('chat').addEventListener('click', function (e) { var b = e.target.closest('[data-qv]'); if (b) window.__sent.push(b.getAttribute('data-qv')); }); })();` });
        const sel = 'button[data-attach]'; const vis = await pg.isVisible(sel);
        check(`${W}px ${nm}: 단추가 화면에 보임`, vis);
        if (vis) await pg.click(sel);
        await pg.waitForTimeout(150);
        const st = await pg.evaluate(() => { const o = document.querySelector('.dat-ov[role="dialog"]'); return { open: !!o && getComputedStyle(o).display !== 'none', title: o && o.querySelector('#datT') ? o.querySelector('#datT').textContent : '', inputs: o ? o.querySelectorAll('input[type="file"]').length : 0, sent: window.__sent, track: window.__track }; });
        check(`${W}px ${nm}: 누르면 실제 첨부 창이 열림(파일 고르기 칸 있음)·질문으로 안 보냄·기록 asst_attach_btn`, st.open && st.inputs >= 1 && st.sent.length === 0 && st.track.indexOf('asst_attach_btn') >= 0, st);
        if (W === 412 && nm === 'v2') { const f = path.join(require('os').tmpdir(), 'asst-attach-412.png'); await pg.screenshot({ path: f }); console.log('  화면 증거:', f); }
        if (W === 1440 && nm === 'v2') { const f = path.join(require('os').tmpdir(), 'asst-attach-1440.png'); await pg.screenshot({ path: f }); console.log('  화면 증거:', f); }
        /* 옛 판이 남긴 data-qv="^attach" 단추도 첨부 창으로(질문으로 보내지 않음) */
        if (nm === 'v2') { await pg.evaluate(() => { const o = document.querySelector('.dat-ov'); if (o) o.remove(); document.getElementById('chat').insertAdjacentHTML('beforeend', '<div class="ac"><button type="button" data-qv="^attach" id="old">등기부등본 올리기</button></div>'); window.__sent.length = 0; });
          await pg.click('#old'); await pg.waitForTimeout(100);
          const s2 = await pg.evaluate(() => ({ open: !!document.querySelector('.dat-ov[role="dialog"]'), sent: window.__sent }));
          check(`${W}px 옛 data-qv="^attach" 단추도 첨부 창·질문 아님`, s2.open && s2.sent.length === 0, s2); }
        await pg.close(); } }
    await br.close(); }
  delete globalThis.JDJ_ATTACH;
  console.log(`asst-attach-dom: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
