/* 전세대출 보증기관별 한도(assets/jeonse-guar.js) 경계 시험 — HUG 공식 상품안내(2026-12-26) · 금융위 보증비율 · HF/SGI '확인 필요' 표시 */
'use strict';
const path = require('path'), J = require(path.join(__dirname, '../assets/jeonse-guar.js'));
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('FAIL', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const row = (o, k) => J.compare(Object.assign({ date: '2026-12-26' }, o)).rows.find(r => r.key === k);
/* HUG ① 보증금 80%·② 상한·③ 소득 */
check('HUG 수도권 무주택 보증금 5억 → min(4억, 4억) = 4억', row({ deposit: 50000, region: 'metro' }, 'hug').limit === 40000);
check('HUG 수도권 보증금 6억 → ② 상한 4억', (r => r.limit === 40000 && /금액 상한/.test(r.binding))(row({ deposit: 60000, region: 'metro' }, 'hug')));
check('HUG 지방 보증금 5억 → ② 3.2억', row({ deposit: 50000, region: 'local' }, 'hug').limit === 32000);
check('HUG 보증금 상한 경계: 수도권 7억 가능 / 7억 1만 원 불가 · 지방 5억 가능 / 5억 1만 원 불가', row({ deposit: 70000 }, 'hug').ok && !row({ deposit: 70001 }, 'hug').ok && row({ deposit: 50000, region: 'local' }, 'hug').ok && !row({ deposit: 50001, region: 'local' }, 'hug').ok);
check('HUG 1주택자 상한 2억', row({ deposit: 50000, houses: 1 }, 'hug').limit === 20000);
check('HUG 2주택 이상 불가(이유)', (r => !r.ok && /2주택/.test(r.reasons.join()))(row({ deposit: 30000, houses: 2 }, 'hug')));
check('HUG 청년(34세·연소득 5천만) 90%·수도권 4.5억 / 35세는 일반', row({ deposit: 60000, age: 34, income: 5000 }, 'hug').limit === Math.min(54000, 45000, Math.floor(5000 * 0.4 / 0.04)) && row({ deposit: 60000, age: 35, income: 5000 }, 'hug').parts[0].k === '① 보증금 대비 한도(보증금의 80%)');
check('HUG 청년 소득 경계 5천만 원 초과는 일반', row({ deposit: 40000, age: 30, income: 5001 }, 'hug').parts[0].k === '① 보증금 대비 한도(보증금의 80%)');
check('HUG 신혼(연소득 6천만) 90% · 6천만 1만 원은 일반', row({ deposit: 30000, newlywed: true, income: 6000 }, 'hug').parts[0].k === '① 보증금 대비 한도(보증금의 90%)' && row({ deposit: 30000, newlywed: true, income: 6001 }, 'hug').parts[0].k === '① 보증금 대비 한도(보증금의 80%)');
check('HUG ③ 소득 기준: 연소득 3천만·금리 4% → 3억 / 금리 5% → 2.4억', row({ deposit: 50000, income: 3000, rate: 4 }, 'hug').parts[2].v === 30000 && row({ deposit: 50000, income: 3000, rate: 5 }, 'hug').limit === 24000);
check('HUG 금리를 안 넣으면 4.0% 가정 + 확인 필요 표시', (r => r.parts[2].state === '확인 필요' && /가정/.test(r.parts[2].f))(row({ deposit: 50000, income: 3000 }, 'hug')));
check('만 19세 미만 불가', !row({ deposit: 10000, age: 18 }, 'hug').ok);
/* 보증비율 */
check('보증비율: 수도권 80%·지방 90%·지방 규제지역 80%', row({ deposit: 30000 }, 'hug').guar === 0.8 && row({ deposit: 30000, region: 'local' }, 'hug').guar === 0.9 && row({ deposit: 30000, region: 'local', reg: true }, 'hug').guar === 0.8);
check('1주택자 2027.1.1부터 수도권 70%·지방 80% (2026.12.31은 80%·90%)', row({ deposit: 30000, houses: 1, date: '2027-01-01' }, 'hug').guar === 0.7 && row({ deposit: 30000, houses: 1, region: 'local', date: '2027-01-01' }, 'hug').guar === 0.8 && row({ deposit: 30000, houses: 1, date: '2026-12-31' }, 'hug').guar === 0.8 && row({ deposit: 30000, houses: 1, region: 'local', date: '2026-12-31' }, 'hug').guar === 0.9);
check('무주택은 2027년에도 80%', row({ deposit: 30000, date: '2027-03-01' }, 'hug').guar === 0.8);
check('보증금액 = 한도 × 보증비율', (r => r.guarAmt === Math.floor(r.limit * r.guar))(row({ deposit: 45000 }, 'hug')));
/* HF·SGI */
/* HF·SGI: 공식 원문 확인 전 — 금액을 밖으로 내지 않음(SHOW 설정 한 곳), 계산은 _calc 에 남김 */
check('HF·SGI 무주택: 대출 가능액 숨김(공식 기준 확인 중) + 공식 누리집', ['hf', 'sgi'].every(k => (r => r.pending && r.limit === null && r.ok === null && !r.parts.length && /공식 기준 확인 중/.test(r.msg) && /^https:\/\/www\.(hf\.go\.kr|sgic\.co\.kr)/.test(r.official.url))(row({ deposit: 60000 }, k))));
check('HF 계산 값은 남아 있음(무주택 4억·1주택 2억)', row({ deposit: 60000 }, 'hf')._calc.limit === 40000 && row({ deposit: 60000, houses: 1 }, 'hf')._calc.limit === 20000);
check('SGI 계산 값은 남아 있음(5억·1주택 3억)', row({ deposit: 80000 }, 'sgi')._calc.limit === 50000 && row({ deposit: 80000, houses: 1 }, 'sgi')._calc.limit === 30000);
check('밖으로 나가는 출처에 2차 자료(언론·정리 글)가 없음', !Object.keys(J.compare({ deposit: 30000 }).SRC).some(k => /News$/.test(k)) && !Object.keys(J.compare({ deposit: 30000, houses: 1 }).SRC).some(k => /News$/.test(k)));
check('설정 한 곳(SHOW)으로 켜면 금액이 보임', (() => { J.SHOW.hf = true; const r = row({ deposit: 60000 }, 'hf'); J.SHOW.hf = false; return r.limit === 40000 && !r.pending; })());
/* 공통 안내 */
const c1 = J.compare({ deposit: 30000, houses: 1, date: '2027-02-01' });
check('1주택 수도권: 이자 DSR 반영·2027 비거주 1주택 제한 안내', c1.common.some(x => /DSR/.test(x.t)) && c1.common.some(x => /비거주 1주택자/.test(x.t)));
check('모든 결과에 은행 심사로 확정 안내', J.compare({ deposit: 30000 }).common.some(x => /심사/.test(x.t)));
check('가장 큰 한도 기관(best)은 보이는 기관만: 보증금 5억 → HUG, 8억(HUG 상한 초과) → 없음', J.compare({ deposit: 50000 }).best === 'hug' && J.compare({ deposit: 80000 }).best === null);
/* ChatGPT 공식 근거(#801 14:36Z) — 금융위 2025-09-08: 1주택자 수도권·규제지역 전세대출 한도 HF·HUG·SGI 모두 2억(보유 주택 위치 무관) */
['hug', 'hf', 'sgi'].forEach(k => check(k + ': 1주택 수도권 → 2억(확정 상한)', (r => r.limit === 20000 && (k === 'hug' ? r.ok : r.capOnly))(row({ deposit: 60000, houses: 1 }, k))));
check('SGI 1주택 수도권은 3억이 아니라 2억 · 지방 1주택은 확인 중(금액 숨김)', row({ deposit: 60000, houses: 1 }, 'sgi').limit === 20000 && row({ deposit: 40000, houses: 1, region: 'local' }, 'sgi').limit === null);
check('지방 규제지역 1주택 → HF·SGI 2억', row({ deposit: 40000, houses: 1, region: 'local', reg: true }, 'hf').limit === 20000 && row({ deposit: 40000, houses: 1, region: 'local', reg: true }, 'sgi').limit === 20000);
check('2025-09-07 계약은 1주택 2억 상한 규칙 전(HF·SGI 숨김) / 09-08부터 적용', row({ deposit: 60000, houses: 1, date: '2025-09-07' }, 'sgi').limit === null && row({ deposit: 60000, houses: 1, date: '2025-09-08' }, 'sgi').limit === 20000);
check('보유 주택 위치는 결과에 영향 없음(입력해도 같음)', JSON.stringify(row({ deposit: 60000, houses: 1, ownRegion: 'local' }, 'hf')) === JSON.stringify(row({ deposit: 60000, houses: 1 }, 'hf')));
check('HF 4억은 보증금액 상한 — 대출금 상한처럼 쓰지 않음(무주택 limit 숨김, 문구 구분)', row({ deposit: 60000 }, 'hf').limit === null && /보증해 주는 금액의 상한이지 대출금 상한이 아니에요/.test(row({ deposit: 60000 }, 'hf').facts[0].t));
check('HF 청년(만 34세·무주택·소득 7천만 이하) 최대 보증금액 2억 / 7천만 1만 원은 4억', /2억 원\(청년/.test(row({ deposit: 30000, age: 34, income: 7000 }, 'hf').facts[0].t) && /4억 원/.test(row({ deposit: 30000, age: 34, income: 7001 }, 'hf').facts[0].t));
check('HF 확정 이유: 2주택(부부 합산 1주택 이내)·보증금 상한 초과는 금액 없이 어려워요', (r => r.ok === false && /1주택 이내/.test(r.reasons.join()))(row({ deposit: 30000, houses: 2 }, 'hf')) && row({ deposit: 50001, region: 'local' }, 'hf').ok === false);
check('12/31 → 1/1 경계: 1주택 보증비율 80% → 70%(세 기관 같은 비율)', ['hug', 'hf', 'sgi'].every(k => row({ deposit: 30000, houses: 1, date: '2026-12-31' }, k).guar === 0.8 && row({ deposit: 30000, houses: 1, date: '2027-01-01' }, k).guar === 0.7));
check('소득을 모르면 HUG ③ 소득 기준을 빼고 안내 · HF 청년 판단도 하지 않음', row({ deposit: 30000 }, 'hug').parts.length === 2 && /연소득을 넣으면/.test(row({ deposit: 30000 }, 'hug').notes.join()) && /4억 원/.test(row({ deposit: 30000, age: 30 }, 'hf').facts[0].t));
console.log(`jeonse-guar-test: ${pass} 통과, ${fail} 실패`); process.exitCode = fail ? 1 : 0;
