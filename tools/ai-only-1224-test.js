/* engine #333 2단계 — 갈아타기 추천 도구(switch_recommend, 처분 B3)·재건축 어림 매수가 표시·1억 아래 금액 · 실행: node tools/ai-only-1224-test.js */
'use strict';
const AT = require('../assets/assistant-tools.js'), L = require('../assets/loan-core.js'), TX = require('../tax/tax-engine.js'), G = require('../assets/guide-core.js'), SR = require('../assets/asst-switch-recommend.js'), fs = require('fs'), path = require('path');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } else console.log('✓ ' + k); };
const E = { L, T: TX, G, today: '2026-12-23' };
(async () => {
  const r = await AT.TOOLS.switch_recommend.run({ sale: 120000, cash: 20000, debt: 30000, region: '서울 송파구' }, E);
  const saleCost = L.brokerSale(120000).broker, avail = Math.floor(120000 + 20000 - saleCost - 30000);
  check('갈아타기 추천: 쓸 수 있는 돈 = 판 값 + 현금 − 매도 중개보수 − 남은 대출(화면 규칙 경로와 같은 식)', r.ok && r.value.available === avail, [r.value && r.value.available, avail]);
  const c = L.costDetail(r.value.max, { own: 'none' }, true), c1 = L.costDetail(r.value.max + 1, { own: 'none' }, true);
  check('갈아타기 추천: 새 집 상한 = 취득비용 넣어 쓸 수 있는 돈 안의 최대 가격', r.value.max + c.total <= avail && r.value.max + 1 + c1.total > avail, [r.value.max, c.total, avail]);
  check('갈아타기 추천: 계산표(calcView)·가정(말 안 한 양도세)', r.value.calcView && r.value.calcView.result.value === AT.won(r.value.max) && r.assume.some(a => /양도세/.test(a)));
  const inc = await AT.TOOLS.switch_recommend.run({ sale: 120000, cash: 50000, included: 'y' }, E);
  check('변형: 현금에 판 돈 포함(included) → 현금만', inc.ok && inc.value.available === 50000);
  const none = await AT.TOOLS.switch_recommend.run({ sale: 30000, debt: 40000 }, E);
  check('변형: 대출이 판 값보다 크면 상한 0 · 남는 돈 없다고', none.ok && none.value.max === 0 && /남지 않아요/.test(none.value.head));
  const need = await AT.TOOLS.switch_recommend.run({ cash: 1000 }, E);
  check('변형: 판 값이 없으면 되물음(지어내지 않음)', !need.ok && need.need[0] === 'sale');
  check('도구 등록: 화면 목록·서버 허용 목록(v205)·규칙 모듈에 tool', AT.NAMES.indexOf('switch_recommend') >= 0 && typeof SR.tool === 'function' && /'switch_recommend'\]/.test(fs.readFileSync(path.join(__dirname, '..', 'tools', 'agent-backend.gs'), 'utf8')));
  const DS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-data-tools.js'), 'utf8'), HS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8');
  check("재건축 어림: 사용자가 말하지 않은 매수가는 '말씀하신 값' 아님(price_said n)", /a\.price_said === 'n'/.test(DS) && /name === 'redev_value' && g\.args && \+g\.args\.price > 0/.test(HS));
  const DT = require('../assets/asst-data-tools.js');
  check('1억 아래 금액은 만 원으로(취득세 어림 0억 → 360만)', /if \(Math\.abs\(m\) < 10000\)/.test(DS));
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
