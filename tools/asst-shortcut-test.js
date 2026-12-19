/* 내 비서 기능 바로가기 단추(대표 12/19 — '등기부등본 분석해줄 수 있어?'에 [조건 직접 입력해서 찾기]만 나오던 것).
   질문·답이 집예보 화면에 있는 기능을 말하면 그 화면으로 바로 가는 단추가 붙는지: 등기부 확인·전세 안전 점검·세금·대출 한도·청약 가점·중개보수.
   실행: node tools/asst-shortcut-test.js */
const fs = require('fs'), path = require('path');
const R = require('./assistant-eval/run.js'), HYB = require('../assets/assistant-hybrid.js');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
(async () => {
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  const mkGw = (ans, calls) => ({ cfg: { on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678' }, adapter: () => ({ ready: () => true }), state: { srvLive: true, live: true },
    chat: async (req, cb) => { const results = []; for (const c of calls || []) results.push({ tool: c.name, args: c.args, r: await cb(c.name, c.args) }); return { ok: true, text: ans || '답이에요.', results, won: 0.3, tier: 'luna', model: 'gpt-6-luna', rounds: 1 }; } });
  const run = async (q, ans, calls) => { const H = HYB.create({ gw: mkGw(ans, calls), E }); const o = await H.handle(q, null, { live: true, first: 1, turns: [], users: [], noPre: 1 }); const hy = o && o.msgs ? o.msgs[o.msgs.length - 1].hy : null; return { hy, h: hy ? HYB.html(hy, { esc, href: x => x, row: 1 }) : '' }; };
  const btns = h => (h.match(/<a [^>]*href="[^"]*"[^>]*>[^<]*<\/a>/g) || []).map(a => [/href="([^"]*)"/.exec(a)[1].replace(/&amp;/g, '&'), a.replace(/<[^>]*>/g, '').replace(/ ›$/, '')]);
  const first = h => btns(h)[0] || ['', ''];

  /* ① 대표가 직접 물은 말 — 첫 단추가 [등기부 확인하러 가기 ›] → 전세 안전 점검의 등기부 올리기 칸(#regup), 같은 화면 [조건 직접 입력해서 찾기]는 없음 */
  for (const q of ['등기부등본 분석해줄 수 있어?', '등기부 확인', '근저당 확인', '등기부등본 확인해 줘', '이 집 압류 있는지 봐 줄 수 있어?', '등기부 올리면 봐줘?']) {
    const { h } = await run(q, '네, 등기부등본을 올려 주시면 근저당·압류를 쉽게 정리해 드려요.');
    check(`① ${q} → 첫 단추 등기부 확인하러 가기(jeonse/safety/#regup)`, first(h)[0] === 'jeonse/safety/#regup' && first(h)[1] === '등기부 확인하러 가기', btns(h));
    check(`① ${q} → 같은 화면 '조건 직접 입력해서 찾기' 없음`, !btns(h).some(b => /^jeonse\/safety\/$/.test(b[0])), btns(h));
    check(`① ${q} → 바로가기 집계 표시`, /data-track="asst_shortcut"/.test(h), '');
  }
  { const { h } = await run('전세 사기 확인', '전세 사기를 피하려면 계약 전에 확인할 게 있어요.');
    check('① 전세 사기 확인 → 등기부 확인하러 가기 + 전세 안전 점검하러 가기', first(h)[0] === 'jeonse/safety/#regup' && btns(h).some(b => b[0] === 'jeonse/safety/' && b[1] === '전세 안전 점검하러 가기') && !/asst_cond/.test(h), btns(h)); }
  { const { h } = await run('깡통전세인지 알 수 있어?', '전세가율로 따져 볼 수 있어요.');
    check('① 깡통전세 → 전세 안전 점검하러 가기', first(h)[0] === 'jeonse/safety/' && first(h)[1] === '전세 안전 점검하러 가기', btns(h)); }
  /* ② 질문에는 없지만 답이 '등기부를 올려 주시면'이라고 하면 바로가기 */
  { const { h } = await run('이 집 계약해도 괜찮을까?', '계약 전에 등기부등본을 올려 주시면 근저당·압류를 짚어 드려요.');
    check('② 답이 등기부 올리기를 말하면 등기부 확인하러 가기', btns(h).some(b => b[0] === 'jeonse/safety/#regup'), btns(h)); }
  /* ③ 다른 기능 */
  const F = [['취득세 얼마 나와?', 'tax/#acq', '취득세 계산하러 가기'], ['양도세 계산해 줘', 'tax/#cgt', '양도세 계산하러 가기'], ['종부세 얼마야', 'tax/#cpt', '보유세 계산하러 가기'], ['증여세 궁금해요', 'tax/', '세금 계산하러 가기'],
    ['대출 한도 얼마나 나와?', 'loan/', '대출 한도 계산하러 가기'], ['DSR 계산', 'loan/', '대출 한도 계산하러 가기'], ['청약 가점 몇 점이야', 'chungyak/', '청약 가점 계산하러 가기'], ['중개보수 얼마예요', 'solve/?s=broker_fee', '중개보수 계산하러 가기'], ['복비 계산', 'solve/?s=broker_fee', '중개보수 계산하러 가기']];
  for (const [q, href, t] of F) { const { h } = await run(q, '답이에요.'); check(`③ ${q} → ${t}`, btns(h).some(b => b[0] === href && b[1] === t), btns(h)); }
  /* ④ 기능과 상관없는 질문에는 바로가기 없음(조건 직접 입력해서 찾기만) */
  for (const q of ['강남 아파트 시세', '오늘 부동산 뉴스', '마포구 살기 어때?']) { const { h } = await run(q, '답이에요.'); check(`④ ${q} → 바로가기 없음`, !/asst_shortcut/.test(h) && /asst_cond/.test(h), btns(h)); }
  /* ⑤ 조건을 실은 [조건 직접 입력해서 찾기]가 같은 화면이면 그 단추 하나(조건이 채워진 쪽이 더 정확) */
  { const { hy, h } = await run('연봉 7천 무주택인데 9억 아파트 사면 대출 얼마나 나와요?', '답이에요.', [{ name: 'loan_limit', args: { price: 90000, income: 7000, own: 'none' } }]);
    check('⑤ 대출 한도(조건 실림) → 조건 단추 하나만, loan/?p=90000…', hy && hy.cond && hy.cond.href === 'loan/?p=90000&o=none#i=7000' && btns(h).filter(b => /^loan\//.test(b[0])).length === 1 && /asst_cond/.test(h), btns(h)); }
  /* ⑥ 표·연결 */
  check('⑥ featLinks: 최대 2개·같은 주소 중복 없음', (l => l.length <= 2 && new Set(l.map(x => x.href)).size === l.length)(HYB.featLinks('등기부 근저당 전세 사기 취득세 대출 한도', '')), HYB.featLinks('등기부 근저당 전세 사기 취득세 대출 한도', ''));
  const SAFE = read('jeonse/safety/index.html');
  check('⑥ 전세 안전 점검에 등기부 올리기 칸(id="regup")·#regup 으로 오면 그 칸으로 내려감', /<div id="regup"><\/div>/.test(SAFE) && /location\.hash === '#regup'/.test(SAFE) && /scrollIntoView/.test(SAFE) && /#regup\{scroll-margin-top/.test(SAFE));
  const GJ = read('assets/guide.js');
  check('⑥ 규칙 답 카드에도 같은 표로 바로가기(guide.js withFeat)', /const withFeat = extra =>/.test(GJ) && /HY\.featLinks\(q,/.test(GJ) && /withTip\(withFeat\(extra\)\)/.test(GJ));
  const AP = read('assistant/index.html'), SW = read('sw.js');
  check('⑥ 화면·서비스 워커 새 번호(guide v126+·assistant-hybrid v63+)', /assistant-hybrid\.js\?v=(6[3-9]|[7-9]\d|\d{3})/.test(AP) && /guide\.js\?v=(12[6-9]|1[3-9]\d)/.test(AP) && /guide\.js\?v=(12[6-9]|1[3-9]\d)/.test(SW));
  console.log(`asst-shortcut: ${ok} 통과 · ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('오류', e && e.stack || e); process.exit(1); });
