/* 지번으로 건물 찾기(대표 12/25 13:17 — 이름 없는 빌라는 지번으로 표기·검색) · node tools/asst-lot-test.js
   가상 자료(실제 지번 아님): 가상동 9001-7(이름 없는 다세대 — 엔진이 이름 칸에 지번), 9001-8(가상빌라), 9002(가상오피스텔)
   ① 사용자 글에서 '동 + 지번' 읽기(층·호·금액과 헷갈리지 않음) ② 부번까지 → 그 건물(이름 없으면 label '동 + 지번')
   ③ 본번만 → 같은 본번 후보 되묻기(need pick) ④ 없는 지번 → gap ⑤ 전세 대표값은 신규 2건 이상만, 1건은 사례
   ⑥ v2: 서버가 번지를 ○로 가려도 화면이 사용자 원래 글의 지번을 넣음 ⑦ 도구 등록(화면·서버) */
'use strict';
const L = require('../assets/asst-lot.js'), AT = require('../assets/assistant-tools.js'), V2 = require('../assets/assistant-v2.js'), fs = require('fs'), path = require('path');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const C = (d, dep, rent, kind) => [d, 30, 3, dep, rent, kind];
const RV = { to: '202612', units: [
  ['가상동', '9001-7', '40㎡ 이하', '9001-7', 22.7, 0, 0, null, [], [], [C(20261120, 9000, 0, 0), C(20261020, 9500, 0, 0), C(20260915, 8000, 0, 1), C(20261101, 1000, 40, 0)]],
  ['가상동', '가상빌라', '59㎡대', '9001-8', 55.1, 0, 0, null, [], [], [C(20261110, 15000, 0, 0)]],
  ['다른동', '9001-7', '40㎡ 이하', '9001-7', 20.1, 0, 0, null, [], [], [C(20261110, 7000, 0, 0), C(20261111, 7100, 0, 0)]]] };
const RO = { to: '202612', units: [['가상동', '가상오피스텔', '40㎡ 이하', '9002', 24.0, 0, 0, null, [], [], [C(20261201, 1000, 60, 0)]]] };
const VB = { b: [{ n: '', d: '가상동', j: '9001-7', y: 1999, t: '다세대', p: 16000, a: 22.7, dt: '20261105', f: '3', tr: [['20261105', 16000, 22.7, 10, '3', 0], ['20260301', 15000, 22.7, 10, '2', 0]] }] };
const E = { loadNR: async (f, c) => c !== '99999' ? null : f === 'rent/v' ? RV : f === 'rent/o' ? RO : f === 'villa' ? VB : null, ix: { sgg: { '99999': { name: '가상구', sido: '가상시' } } } };
(async () => {
  check('① 글에서 동 + 지번', JSON.stringify(L.lotInText('가상동 9001-7 전세 얼마야?')) === JSON.stringify({ dong: '가상동', san: false, main: '9001', sub: '7' }), L.lotInText('가상동 9001-7 전세 얼마야?'));
  check('① 금액·층·평·호는 지번이 아님', !L.lotInText('가상동 3억 전세') && !L.lotInText('가상동 12평 빌라') && !L.lotInText('가상동 5층') && !!L.lotInText('가상동 산 12-3 땅'), [L.lotInText('가상동 3억 전세'), L.lotInText('가상동 12평 빌라')]);
  const r1 = await L.lotLookup({ code: '99999', dong: '가상동', jibun: '9001-7' }, E);
  const it = r1.ok && r1.value.items[0];
  check('② 부번까지 → 그 건물 하나(다른 동 같은 지번은 제외) · 이름 없음 → label "가상동 9001-7"', r1.ok && r1.value.items.length === 1 && it.label === '가상동 9001-7' && it.no_name === true, r1.value);
  check('⑤ 전세 대표값: 신규 2건 중간값 9,250만(갱신 8,000 제외) · 월세 따로 · 매매 마지막 1억 6,000만', it.bands[0].lease.jeonse.v === 9250 && it.bands[0].lease.jeonse.n === 2 && it.bands[0].lease.wolse.rent === 40 && it.sale.last.price === 16000, it);
  check('② 같은 본번 다른 건물은 other_lots 로 알림', (r1.value.other_lots || []).some(x => /가상빌라\(9001-8\)/.test(x)), r1.value.other_lots);
  const r2 = await L.lotLookup({ code: '99999', dong: '가상동', jibun: '9001' }, E);
  check('③ 본번만 → 후보 되묻기(need pick) · 후보 2곳', !r2.ok && r2.why === 'need' && r2.need[0] === 'pick' && r2.value.candidates.length === 2, r2);
  const r3 = await L.lotLookup({ code: '99999', dong: '가상동', jibun: '9001-8' }, E);
  check('⑤ 신규 1건은 대표값이 아니라 사례', r3.ok && !r3.value.items[0].bands[0].lease.jeonse && r3.value.items[0].bands[0].lease.jeonse_one.dep === 15000, r3.value && r3.value.items[0].bands);
  const r4 = await L.lotLookup({ code: '99999', dong: '가상동', jibun: '9100-1' }, E);
  check('④ 없는 지번 → gap(지어내지 않음)', !r4.ok && r4.why === 'gap', r4);
  const r5 = await L.lotLookup({ code: '99999', dong: '가상동', jibun: '9002' }, E);
  check('② 본번만 있는 지번(9002)도 정확히 맞으면 그 건물(오피스텔)', r5.ok && r5.value.items[0].kind === '오피스텔', r5);
  /* ⑥ v2: AI 는 ○ 로 가려진 지번을 받음 → 화면이 원래 글에서 */
  const seen = []; const TL = { NAMES: AT.NAMES, TOOLS: AT.TOOLS, run: async c => { seen.push(Object.assign({ tool: c.tool }, c.args)); return { ok: true, value: {} }; } };
  const gw = { chat: async (req, run) => ({ ok: true, text: '네.', results: [{ tool: 'lot_lookup', args: { region: '가상구', jibun: '○' }, r: await run('lot_lookup', { region: '가상구', jibun: '○' }) }] }) };
  await V2.create({ gw, E: {}, TL }).handle('가상동 9001-7 전세 얼마야?', null, {});
  check('⑥ 서버가 번지를 가려도 화면이 사용자 글의 지번·동을 넣음', seen[0] && seen[0].jibun === '9001-7' && seen[0].dong === '가상동', seen);
  check('⑦ 화면 도구 목록에 lot_lookup', AT.NAMES.indexOf('lot_lookup') >= 0);
  const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  check('⑦ 서버 허용 도구 목록·지시문에 lot_lookup', /const LLM_TOOL_NAMES = \[[^\]]*'lot_lookup'\]/.test(gs) && /lot_lookup 을 부른다/.test(gs));
  const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-lot.js'), 'utf8');
  const code0 = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check('⑧ 실제 지번을 코드에 고정하지 않음(asst-lot.js 코드 안 숫자-숫자 지번 문자열 없음 — 설명 예시는 가상)', !/['"`]\d{2,5}-\d{1,4}['"`]/.test(code0));
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
