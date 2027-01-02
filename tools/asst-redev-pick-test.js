/* 재개발·재건축 구역 추천(redev_pick) · 웹 매물 칸(webList) — node tools/asst-redev-pick-test.js
   대표 12/17 14:20·14:23·14:25: '광주에서 3억원으로 투자할 수 있는 재개발 매물 추천'에 집예보는 '근거 없어요'·단추는 다른 구역,
   일반 AI 는 1·2·3순위·매물·총투자금 → 위에 집예보 분석(구역 순위·실거래 진입가·신축 시세), 아래에 웹에서 찾은 매물 광고
   자료: tools/fixtures/redev-pick — jangdaejang-data 2026-12-15 광주 구역·빌라·신축 일부(지번 없음) */
'use strict';
const fs = require('fs'), path = require('path');
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'redev-pick', p + '.json'), 'utf8'));
const P = require('../assets/asst-redev-pick.js'), TL = require('../assets/assistant-tools.js'), HY = require('../assets/assistant-hybrid.js'), M = require('../assets/mine-core.js');
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 500) : ''); } };
const ZI = FX('zone-index'), DT = FX('zone-detail'), VL = FX('villa'), UN = FX('s04-units'), IX = FX('ix');
/* 대표값 창구: 점수 줄마다 그 달 거래 한 건을 만들어 넣은 가짜 시세 파일(시험용) */
const MS = IX.months || [], repJ = async p => { const m = /^price\/(\d{5})\.json$/.exec(p); if (!m) throw Object.assign(new Error(p), { status: 404 }); const li = MS.length - 1;
  return { months: MS, units: UN.filter(u => u[0] === m[1]).map(u => { const x = u.slice(), s = u[6] || [], v = s.slice(-12).filter(z => z > 0).pop(); x[11] = v ? [[+(MS[li] + '05'), u[4], 3, M.toPrice(v, u[4]), 0, 0]] : []; return x; }) }; };
const E = { ix: IX, M, repJ, loadSido: async s => s === 's04' ? UN : null,
  loadAux: async p => { if (p === 'redev/zone/index') return ZI; let m = /^redev\/zone\/(.+)$/.exec(p); if (m) return DT[m[1]] || null; m = /^villa\/(\d{5})$/.exec(p); return m ? VL[m[1]] || null : null; } };

(async () => {
  /* ① 광주 3억 */
  const r = await P.run({ region: '광주', budget: 30000 }, E);
  check('광주: 결과·5곳', r.ok && r.value.rows.length === 5, r);
  const top2 = r.value.items.slice(0, 2).map(x => x.name);
  check('광주: 1·2순위 = 관리처분 대단지(광천동·신가동)', top2.indexOf('광천동') >= 0 && top2.indexOf('신가동') >= 0, top2);
  check('광주: 줄마다 근거(단계·세대수·동네 빌라 실거래·신축 84㎡·예산)', r.value.rows.every(t => /관리처분|착공|사업시행|조합|심의|구역/.test(t) && /빌라 실거래/.test(t)), r.value.rows);
  check('광주: 신축 비교 시세', r.value.items.some(x => x.newApt && x.newApt.med > 20000), r.value.items.map(x => x.newApt));
  check('광주: 예산 안 구역 수를 첫 줄에', /예산 3억 원으로 .* 들어오는 곳 \d+곳/.test(r.value.head), r.value.head);
  check('광주: 전남 구역은 섞지 않음', r.value.items.every(x => !/전남|전라남/.test(String(x.sido || ''))));
  check('광주: 표·구역 화면 주소', r.tbl && r.tbl.rows.length === 5 && r.tbl.hrefs.every(h => /^villa\/z\/.+\/$/.test(h)), r.tbl);
  check('광주: 이어 묻기(1순위 총투자금 어림)', r.quick.some(q => /총투자금/.test(q[1])), r.quick);
  check('광주: 예측 아님·빌라 실거래 한계 안내', r.value.notes.some(t => /예측이 아니에요/.test(t)) && r.value.notes.some(t => /구역 안 물건과 다를 수/.test(t)));
  check('광주: 조사 "원으로"·같은 값 범위 표기 없음', !/원로/.test(r.value.head) && !r.value.rows.some(t => /(\d(\.\d)?억)~\1\(/.test(t)), r.value.rows);
  const b = await P.run({ region: '광주 서구', budget: 30000 }, E);
  check('광주 서구만', b.ok && b.value.items.every(x => x.gu === '서구'), b.value && b.value.items.map(x => x.gu));
  check('구역 이름 → 동', P.dongOf('광천동') === '광천동' && P.dongOf('계림4') === '계림동' && P.dongOf('신가동') === '신가동');
  check('지역 없으면 되물음', (await P.run({}, E)).why === 'need');
  /* ② 등록·서버 */
  check('등록: redev_pick 도구·설명 600자 안', TL.TOOLS.redev_pick && TL.TOOLS.redev_pick.d.length <= 600 && TL.NAMES.indexOf('redev_pick') >= 0);
  const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  check('서버: 허용 목록·규칙 56·v162·webList', /const LLM_TOOL_NAMES = \[[^\]]*'redev_pick'/.test(gs) && /'56\. 매물 질문/.test(gs) && /webList: 1/.test(gs) && /if \(b\.action === 'webList'\) return webList\(b\);/.test(gs));
  const AD = require('../assets/asst-data-tools.js');
  check('화면: 공개 자료 허용(villa/구 코드)', AD.AUX_RE.test('villa/12240') && !AD.AUX_RE.test('villa/../x'));
  const html = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  check('화면: 스크립트·오프라인 목록', /asst-redev-pick\.js\?v=\d+/.test(html) && /asst-redev-pick\.js\?v=\d+/.test(sw));
  check('조건 입력: redev_pick → 재개발 지도', HY.condOf([{ tool: 'redev_pick', args: { region: '광주', budget: 30000 } }], { t: '광주 3억 재개발' }).href === 'villa/zone/');
  /* ③ 답에 없는 구역 단추 빼기(서동·도산7통) */
  { const H = HY.create({ gw: null, E: {} }); check('단추: 생성기 있음', !!H); }
  /* ④ 웹 매물 칸 — 서버 함수(구글 서버 원본을 그대로 실행) */
  const G = {}; { const lines = gs.split('\n'), pick = re => { const i = lines.findIndex(l => re.test(l)); let j = i + 1; while (j < lines.length && !/^(function |const |let |\/\*|\/\/)/.test(lines[j])) j++; return lines.slice(i, j).join('\n'); };
    const src = ['^const WEB_FEE_USD', '^const WEB_LIST_SYS', '^const WEB_LIST_SCHEMA', '^function webListPayload\\(', '^function webListRead\\(', '^function webTake\\('].map(s => pick(new RegExp(s))).join('\n');
    new Function('G', 'const LLM_MODEL = { luna: "gpt-6-luna" }; const ymd = d => "2026-12-17";\n' + src + '\nObject.assign(G, { webListPayload, webListRead, webTake, WEB_MAX_SEARCH });')(G); }
  const pl = G.webListPayload('광주 3억 재개발 매물 추천', '광주 · 예산 3억 원 / 집예보 후보: 광천동, 신가동', 'dk');
  check('웹: 요청 본문(웹 검색 도구·검색 최대 3회·JSON 모양·Luna)', pl.tools[0].type === 'web_search' && pl.max_tool_calls === 3 && pl.text.format.type === 'json_schema' && pl.model === 'gpt-6-luna' && /집예보 후보: 광천동/.test(pl.input[0].content[0].text));
  const fake = { output: [{ type: 'web_search_call', action: { type: 'search' } }, { type: 'web_search_call', action: { type: 'search' } }, { type: 'web_search_call', action: { type: 'open_page' } },
    { type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ note: '광천동 위주', items: [
      { title: '광천동 재개발 84A 신청', kind: '재개발 입주권', deal: '매매', price: '2억 2,000만', place: '광주 서구 광천동 563-25', detail: '권리가액 5,384만 · 연락 010-2544-0282', posted: '2026-12-12', url: 'https://example.com/a' },
      { title: '주소 없는 광고', kind: '', deal: '매매', price: '2억', place: '광천동', detail: '', posted: '', url: '' },
      { title: '같은 광고', kind: '', deal: '매매', price: '2억', place: '광천동', detail: '', posted: '어제', url: 'https://example.com/a' },
      { title: '나쁜 주소', kind: '', deal: '', price: '', place: '', detail: '', posted: '', url: 'javascript:alert(1)' }] }) }] }], usage: { input_tokens: 9000, output_tokens: 400 } };
  const rd = G.webListRead(fake);
  check('웹: 검색 횟수(search 만) 2', rd.n === 2, rd.n);
  check('웹: 주소 없는·같은·나쁜 주소 버림 → 1건', rd.items.length === 1, rd.items);
  check('웹: 전화번호 지움', !/010|2544|0282/.test(JSON.stringify(rd.items)), rd.items);
  check('웹: 지번 지움(동까지만)', rd.items[0].place === '광주 서구 광천동', rd.items[0].place);
  const PS = {}, PP = { getProperty: k => PS[k] == null ? null : PS[k], setProperty: (k, v) => { PS[k] = String(v); } };
  let t1 = 0; for (let i = 0; i < 16; i++) if (G.webTake(PP, 'devA').ok) t1++;
  check('웹: 기기 하루 15회 한도', t1 === 15 && G.webTake(PP, 'devA').stop === 'dev');
  PS.LLM_WEB_USE = JSON.stringify({ d: '2026-12-17', won: 3000, n: 1, dev: {} });
  check('웹: 하루 전체 3,000원 한도', G.webTake(PP, 'devB').stop === 'day');
  /* ⑤ 새 서버 공통 정의·화면 */
  const B = require('../worker/build.js'); check('새 서버: 웹 칸 정의를 원본에서 가져옴', ['webListPayload', 'webListRead', 'webTake', 'webFee'].every(n => B.FUNCS.indexOf(n) >= 0) && B.CONSTS.indexOf('WEB_LIST_SCHEMA') >= 0);
  const wi = fs.readFileSync(path.join(__dirname, '..', 'worker', 'src', 'index.js'), 'utf8'), lg = fs.readFileSync(path.join(__dirname, '..', 'worker', 'src', 'ledger.js'), 'utf8'), as = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-stream.js'), 'utf8');
  check('새 서버: webList 갈래(동의·확인·하루 한도·검색 요금)', /b\.action === 'webList'/.test(wi) && /L\.webTake\(g\.devKey\)/.test(wi) && /search: r\.n/.test(wi) && /S\.webFee\(A, \+o\.search, who\)/.test(lg));
  check('화면 연결: 새 서버로 보냄·첫 응답 제한 없이', /body\.action === 'webList'\)/.test(as) && /webList' \? TOTAL_MS/.test(as));
  check('화면: 매물 질문만', HY.webWant('광주에서 3억원으로 투자할수 있는 재개발 매물 추천해줘') && HY.webWant('강남 급매 있어?') && !HY.webWant('매물 뜻이 뭐야') && !HY.webWant('서울에서 청약 당첨되려면 몇 점'));
  check('화면: 웹 검색에 집예보 조건·후보 넘김', HY.webCtx([{ hy: { kind: 'ai', tbl: { rows: [['서구 광천동', 'x'], ['광산구 신가동', 'y']] }, cond: { sum: ['광주', '예산 3억 원'] } } }]) === '광주 · 예산 3억 원 / 집예보 후보: 서구 광천동, 광산구 신가동');
  const es = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const wh = HY.webH({ kind: 'web', items: [{ title: '광천동 84A', deal: '매매', price: '2억 2,000만', place: '광주 서구 광천동', kind: '입주권', posted: '2026-12-12', detail: '권리가액 5,384만', url: 'https://example.com/a' }, { title: 'x', url: 'javascript:1' }] }, es, u => '../' + u);
  check('화면: 웹 매물 칸(원문 새 창·확인 안내·나쁜 주소 없음)', /지금 올라온 매물 광고/.test(wh) && /집예보가 확인한 매물이 아니에요/.test(wh) && /href="https:\/\/example\.com\/a" target="_blank" rel="noopener nofollow ugc"/.test(wh) && !/javascript/.test(wh) && (wh.match(/<li>/g) || []).length === 1, wh);
  check('화면: 찾는 중·못 찾음·한도', /찾고 있어요/.test(HY.webH({ kind: 'web', wait: 1, t0: Date.now() }, es)) && /한도/.test(HY.webH({ kind: 'web', fail: 'webcap' }, es, u => u)) && /찾지 못했어요/.test(HY.webH({ kind: 'web', items: [] }, es, u => u)));
  check('화면: 매물 질문이면 답 아래 웹 칸 부름', /HYB\.webWant\(t\)\) try \{ webKick\(t, r\.msgs\)/.test(html) && /action: 'webList'/.test(html));
  /* ⑥ v163 미래 비교 꼴(앞 대화 두 대상 '5년 뒤 어느 쪽이 더 오를까') — 회피 금지 <답 모양> */
  { const m = /const futQ = !cmpQ && (\/.*\/)\.test/.exec(gs), re = m ? eval(m[1]) : null;
    check('v163: 미래 비교 꼴 잡기', re && re.test('5년뒤 어느쪽이 더 많이 오를까?') && re.test('앞으로 어디가 더 오를까요') && !re.test('5년 뒤 집값 어때'));
    check('v163: 미래 비교 답 모양(회피 금지·조건부 전망)', /const futForm = '[^']*말할 수 없어요·예측하기 어려워요"로 시작하지 않는다/.test(gs) && /: futQ \? futForm : ''/.test(gs)); }
  console.log(`asst-redev-pick(재개발 구역 추천·웹 매물 칸): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
