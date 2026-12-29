/* 12/30 실제 AI 답 78개를 읽고 찾은 네 가지: 대출 원금의 월 상환액 · 기계용 줄 누출 · 면적대 건수 이름 · 단지 이름 뒤 지역 값. node tools/loan-pay-meta-test.js */
'use strict';
const path = require('path'), A = f => require(path.join(__dirname, '..', 'assets', f)), X = A('asst-tool-costs.js'), M = A('asst-meta.js'), F = A('asst-facts.js'), T = A('assistant-tools.js'), L = A('llm-gateway.js');
let ok = 0, bad = 0; const t = (c, n, x) => { if (c) ok++; else { bad++; console.log('실패', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
/* 월 상환액: 달마다 실제로 갚아 나가 잔액이 0 이 되는지(공식을 다시 쓰지 않고 확인) — 원금·기간·금리·거치 조합 전부 */
for (const P of [3000, 10000, 40000, 95000, 200000]) for (const y of [1, 5, 10, 30, 40, 50]) for (const r of [0, 1.85, 3.5, 4, 4.75, 7.2, 15]) for (const g of [0, 6]) {
  const v = X.loanPayment({ principal: P, years: y, rate: r, grace: g }).value, i = r / 1200, n = y * 12 - g; let lo = 0, hi = P * 2; for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; let b = P; for (let j = 0; j < n; j++) b = b * (1 + i) - m; if (b > 0) lo = m; else hi = m; }
  t(Math.abs(v.month - hi) < 0.06, `원리금균등 ${P}/${y}/${r}/${g}`, [v.month, hi]); let b = P, sum = P * i * g, first = 0; for (let j = 0; j < n; j++) { const p = P / n + b * i; if (!j) first = p; sum += b * i; b -= P / n; }
  const q = X.loanPayment({ principal: P, years: y, rate: r, grace: g, type: 'pr' }).value; t(Math.abs(q.month - first) < 0.06 && Math.abs(q.total_interest - sum) < 1, `원금균등 ${P}/${y}/${r}/${g}`, [q.month, first, q.total_interest, sum]); }
{ const v = X.loanPayment({ principal: 40000, years: 30 }); t(Math.round(v.value.month) === 191 && v.assume.length === 1 && v.value.other_rates.length === 3, '4억 30년(금리 말 안 함) = 월 191만 원, 가정을 밝힘', v.value); t(!X.loanPayment({ principal: 40000, years: 30, rate: 4 }).assume.length, '금리를 말했으면 가정 없음'); t(X.loanPayment({ years: 30 }).ok === false && X.loanPayment({ principal: 100 }).ok === false && X.loanPayment({ principal: 100, years: 1, grace: 12 }).ok === false, '모자란 값은 계산하지 않음'); }
{ const d = L.toolDefs(T).find(x => x.name === 'loan_payment'); t(d && d.parameters.required.indexOf('principal') >= 0 && d.parameters.required.indexOf('years') >= 0, 'AI 에게 도구가 보임'); t(require('fs').readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8').indexOf("'loan_payment'") > 0, '서버 허용 목록'); }
/* 기계용 줄: 어디에 적어도 화면에 안 보이고 내용은 읽음 */
for (const [s, want] of [['어느 중구인가요? @@{"show":[],"attach":"n"}', '어느 중구인가요?'], ['답이에요.\n@@{"show":["q1"],"attach":"n"}', '답이에요.'], ['가.\n\n나(출처). @@{"show":["q2"],"attach":"n"}\n\n다.', '가.\n\n나(출처).\n\n다.'], ['가. `@@{"attach":"n"}`', '가.'], ['가. @@{"show":["q1"', '가.']]) { const r = M.parse(s); t(r.text === want, '표시 줄 뺌', [s, r.text]); t(M.hide(s).indexOf('@@') < 0, '쓰는 중에도 숨김', M.hide(s)); }
t(M.parse('나. @@{"show":["q2"],"attach":"n"}').meta.show[0] === 'q2', '이어 쓴 줄의 내용도 읽음'); t(M.parse('문의 a@@b.com 표시').text === '문의 a@@b.com 표시', '다른 글은 그대로');
{ const s = '어느 곳인가요? @@{"show":["q1"],"attach":"n"}'; for (let k = 1; k <= s.length; k++) t(!/@@|show|attach/.test(M.hide(s.slice(0, k))), '한 글자씩 받는 중', M.hide(s.slice(0, k))); }
/* 단지 이름 뒤에는 그 단지 번호만 */
{ const r = { ok: true, value: {}, tradeTables: [{ cap: '강남구 청담동 · 아파트 40평대 기간별 거래 수·중간값', months: [12], head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [['최근 1년\n2025.12.27~2026.12.26', '37건', '28억 5,000만 원\n37건 기준']] },
    { cap: '강남구 청담동 · 아파트 40평대 단지별 최근 거래(2025.12.27~2026.12.26 계약)', head: ['단지', '가장 최근 거래', '1년 거래 · 가운데값'], rows: [['래미안청담로이뷰\n전용 110㎡', '34억 8,000만 원\n2026.05.09 · 8층', '6건\n34억 2,500만 원'], ['청담아이파크\n전용 110㎡', '35억 원\n2026.07.03 · 14층', '3건\n30억 5,000만 원']] }] };
  const f = F.factsOf('area_trades', r).map((x, i) => Object.assign({ id: 'F' + (i + 1) }, x)), id = re => f.find(x => re.test(x.t)).id, reg = id(/^최근 1년 거래가 가운데값/), ra = id(/^래미안청담로이뷰 최근 1년/), ai = id(/^청담아이파크 최근 1년/);
  t(/34억 2,500만/.test(F.fill(`래미안청담로이뷰는 {{${ra}}}이에요.`, f).text), '단지 번호 채움'); t(F.fill(`래미안청담로이뷰 {{${reg}.v}}, 청담아이파크 {{${reg}.v}}에 거래돼요. 청담동은 {{${reg}}}이에요.`, f).text.indexOf('래미안') < 0, '지역 값을 단지 값으로 쓴 문장은 뺌');
  t(F.fill(`**래미안청담로이뷰**의 가장 최근 거래는 {{${ai}.v}}이에요. 끝.`, f).text.indexOf('래미안') < 0, '다른 단지 번호도 뺌'); t(/28억 5,000만/.test(F.fill(`청담동 40평대는 {{${reg}}}이에요. 래미안청담로이뷰보다 낮은 {{${reg}.v}}이 지역 값이에요.`, f).text), '비교하는 말은 그대로'); }
t(/모든 면적을 더한/.test(require('fs').readFileSync(path.join(__dirname, '..', 'assets', 'asst-market.js'), 'utf8')), '면적대 시세 카드의 전체 건수 이름');
console.log(`대출 상환·표시 줄·건수·단지 값: 통과 ${ok}, 실패 ${bad}`); process.exit(bad ? 1 : 0);
