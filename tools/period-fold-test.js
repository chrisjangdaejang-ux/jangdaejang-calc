/* 기간별 거래 표 — 대표 12/24 22:17 "최근거래면 최근 1개월부터 보여 주고 3개월·6개월·12개월은 접어 두고, 고객에게 알고 싶은 기간을 3개 정도 선택하게"
   ① 순서: 1개월 → 3개월 → 6개월 → 1년(고른 기간이 있으면 그 기간이 맨 위) ② 접기: 첫 줄만 펼침, 나머지는 [다른 기간 보기](접힌 줄도 HTML 에 그대로 — 숫자 보존)
   ③ 기간 고르기 단추 3개(지역 이름이 있을 때만, 말한 기간은 단추에서 뺌) ④ 날짜 규칙: 기준일이 말일이면 그 달 1일부터(6개월만 05.31~ 이던 것)
   ⑤ 칸 두 줄('2,507건' + '직거래 93건 포함') ⑥ 내 비서 답(answer-render)·길잡이(guide.js foldHtml)·AI 도구 글·재개발 표가 같은 순서
   실행: node tools/period-fold-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const L = require('../assets/trade-list.js'), AV = require('../assets/answer-render.js'), AS = require('../assets/answer-schema.js'), HY = require('../assets/assistant-hybrid.js');
const RP = require('../assets/asst-redev-pick.js');
let n = 0, fail = 0;
const check = (name, ok, extra) => { n++; if (!ok) { fail++; console.log('✗ ' + name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } else console.log('✓ ' + name); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

/* ④ 날짜 규칙 */
const F = (t, m) => L.periodFrom(t, m);
check('④ 말일 기준(11.30): 1개월 11.01 · 3개월 09.01 · 6개월 06.01 · 1년 2025.12.01', F('20261130', 1) === '20261101' && F('20261130', 3) === '20260901' && F('20261130', 6) === '20260601' && F('20261130', 12) === '20251201', [1, 3, 6, 12].map(m => F('20261130', m)));
check('④ 말일 기준(10.31·02.28·윤년 02.29): 그 달 1일부터 · 3년 = 3년 전 다음 달 1일', F('20261031', 1) === '20261001' && F('20261031', 6) === '20260501' && F('20260228', 1) === '20260201' && F('20240229', 12) === '20230301' && F('20261130', 36) === '20231201');
check('④ 말일이 아니면 기존 규칙(12.12 → 1개월 11.13, 12.20 → 1년 2025.12.21)', F('20261212', 1) === '20261113' && F('20261220', 12) === '20251221' && F('20260330', 1) === '20260301');
check('④ 재개발 기간표도 같은 날짜 규칙', [1, 3, 6, 12, 36].every(m => RP.periodFrom('20261130', m) === F('20261130', m)) && RP.periodFrom('20261220', 6) === F('20261220', 6));

/* 자료: 강남구 아파트 비슷한 모양(가장 최근 계약 11.30) */
const mk = (d, amt, area, direct) => ({ date: d, dong: '역삼동', name: '테스트', area, floor: 5, amt, direct, sup: null });
const rows = [];
for (let i = 0; i < 400; i++) { const dt = new Date(Date.UTC(2026, 10, 30) - i * 864e5 * 2.6); rows.push(mk(dt.toISOString().slice(0, 10).replace(/-/g, ''), 150000 + (i % 37) * 1000, 59 + (i % 3) * 25, i % 9 === 0 ? 1 : 0)); }
rows.sort((a, b) => b.date.localeCompare(a.date));
const st = L.statsTable('apt', rows, { g: '11680', gu: '강남구' });
const cnt = m => rows.filter(r => r.date >= F(rows[0].date, m) && r.date <= rows[0].date);
check('① 순서: 최근 1개월 → 3개월 → 6개월 → 1년', st.rows.map(r => r[0].split('\n')[0]).join(',') === '최근 1개월,최근 3개월,최근 6개월,최근 1년', st.rows.map(r => r[0]));
check('① 기간 칸 = 이름 + 실제 날짜(1개월 2026.11.01~11.30 — 같은 해면 끝은 월.일 · 1년 2025.12.01~2026.11.30)', st.rows[0][0] === '최근 1개월\n2026.11.01~11.30' && st.rows[2][0] === '최근 6개월\n2026.06.01~11.30' && st.rows[3][0] === '최근 1년\n2025.12.01~2026.11.30', st.rows.map(r => r[0]));
check('⑤ 건수 칸 두 줄: "N건" + "직거래 M건 포함"(원자료 다시 세기)', [1, 3, 6, 12].every((m, i) => { const R = cnt(m), nd = R.filter(r => r.direct === 1).length; return st.rows[i][1] === `${R.length.toLocaleString('ko-KR')}건${nd ? `\n직거래 ${nd}건 포함` : ''}`; }), st.rows.map(r => r[1]));
check('⑤ 중간값 칸 두 줄: 금액 + "N건 기준"', /^\S.*\n\d[\d,]*건 기준$/.test(st.rows[3][2]), st.rows[3][2]);
check('② 접기: 첫 줄(1개월)만 펼침 · 단추 글 "다른 기간 보기(3개월·6개월·1년)"', st.fold === 1 && st.foldLabel === '다른 기간 보기(3개월·6개월·1년)', [st.fold, st.foldLabel]);
check('③ 기간 고르기: "알고 싶은 기간을 골라 주세요." + 단추 3개(3개월·1년·3년) · 보낼 말에 지역·종류 · ^q: = 손으로 친 질문과 같은 경로(실제 AI 먼저)', st.pick && st.pick.t === '알고 싶은 기간을 골라 주세요.' && st.pick.opts.map(x => x[1]).join() === '최근 3개월,최근 1년,최근 3년' && st.pick.opts[0][0] === '^q:강남구 아파트 최근 3개월 거래' && src('assets/guide.js').includes("/^\\^q:/.test(String(qv))"), st.pick);
const s36 = L.statsTable('apt', rows, { g: '11680', gu: '강남구', months: 36 });
check('③ 고른 기간(3년)이 맨 위 · 나머지는 짧은 순으로 접힘 · 단추에서 3년 빠짐(질문 반복 없음)', s36.rows[0][0] === '최근 3년\n2023.12.01~2026.11.30' && s36.rows.slice(1).map(r => r[0].split('\n')[0]).join() === '최근 1개월,최근 3개월,최근 6개월,최근 1년' && s36.fold === 1 && s36.foldLabel === '다른 기간 보기(1개월·3개월·6개월·1년)' && s36.pick.opts.every(x => x[1] !== '최근 3년'), [s36.rows.map(r => r[0]), s36.foldLabel, s36.pick]);
const s3 = L.statsTable('apt', rows, { gu: '강남구', months: 3 });
check('③ 고른 기간(3개월)이면 3개월 → 1개월 → 6개월 → 1년, 단추는 1년·3년·6개월', s3.rows.map(r => r[0].split('\n')[0]).join() === '최근 3개월,최근 1개월,최근 6개월,최근 1년' && s3.pick.opts.map(x => x[1]).join() === '최근 1년,최근 3년,최근 6개월', [s3.rows.map(r => r[0]), s3.pick && s3.pick.opts]);
const s36s = L.statsTable('apt', rows, { gu: '강남구', months: 36, loadedFrom: '20250101' });
check('④ 불러온 자료보다 긴 기간은 "O부터 센 값"을 밝힘(모자란 건수를 3년 전체처럼 보이지 않게)', /\n2025\.01\.01부터 센 값$/.test(s36s.rows[0][1]) && !/부터 센 값/.test(s36s.rows[1][1]), s36s.rows.map(r => r[1]));
/* 거래가 드문 동: 1개월 0건이면 처음 거래가 있는 기간까지 펼침 */
const sp = rows.filter(r => r.date < '20260801'), ssp = L.statsTable('apt', sp, { to: '20261130', gu: '강남구', dong: '역삼동' });
check('② 1개월·3개월 0건이면 처음 거래가 있는 6개월까지 펼침(빈 줄만 보이지 않게)', ssp.rows[0][1] === '0건' && ssp.rows[1][1] === '0건' && ssp.fold === 3 && ssp.foldLabel === '다른 기간 보기(1년)' && ssp.pick.opts[0][0] === '^q:강남구 역삼동 아파트 최근 3개월 거래', [ssp.rows.map(r => r[1]), ssp.fold, ssp.foldLabel]);
check('③ 단지 하나(지역 이름 없음) 답에는 기간 단추 없음 · 접기는 그대로', L.statsTable('apt', rows, { dong: '역삼동', name: '테스트' }).pick === null && L.statsTable('apt', rows, { dong: '역삼동', name: '테스트' }).fold === 1);
const rent = L.statsTable('rent', [{ date: '20261130', dep: 50000, mon: 0, area: 84, renew: '신규' }, { date: '20261001', dep: 10000, mon: 200, area: 59, renew: '신규' }], { gu: '강남구' });
check('⑤ 전월세 표도 같은 순서·두 줄(보증금 · 월세 / N건 기준) · 단추 "강남구 아파트 전월세 최근 3개월 거래"', rent.rows[0][0].startsWith('최근 1개월') && /\n1건 기준$/.test(rent.rows[3][3]) && rent.pick.opts[0][0] === '^q:강남구 아파트 전월세 최근 3개월 거래', [rent.rows, rent.pick]);
const land = L.statsTable('house', [{ date: '20261115', amt: 200000, area: 300, land: 150, direct: 1 }], { gu: '강남구' });
check('⑤ 단독·다가구(땅 기준 먼저) 표도 같은 순서·두 줄', land.rows[0][0].startsWith('최근 1개월') && land.rows[0][1] === '1건\n직거래 1건 포함' && land.rows.length === 4, land.rows);

/* 기간 말 읽기 */
const M = L.monthsOf;
check('③ 질문 속 기간 읽기: 3개월·한 달·반년·1년·3년 · 기간 없는 질문·세금 보유 기간은 0', M('강남구 아파트 최근 3개월 거래') === 3 && M('한 달 동안 거래') === 1 && M('반년 거래') === 6 && M('최근 1년 실거래') === 12 && M('강남구 아파트 최근 3년 거래') === 36 && M('강남구 아파트 최근 거래') === 0 && M('1년 보유 양도세') === 0, ['3개월', '한 달', '반년', '1년', '3년', '없음', '양도세'].map((x, i) => M(['강남구 아파트 최근 3개월 거래', '한 달 동안 거래', '반년 거래', '최근 1년 실거래', '강남구 아파트 최근 3년 거래', '강남구 아파트 최근 거래', '1년 보유 양도세'][i])));

/* 화면: 내 비서 답(answer-render) */
const g2 = L.groups('apt', rows, { g: '11680', gu: '강남구' });
const h = AV.tradeTablesH(g2, esc, u => '../' + u);
const hidden = (h.match(/<tr class="tl-fr">/g) || []).length;
check('② 내 비서 답: 접힌 줄 3개(class tl-fr) · 체크 상자 + [다른 기간 보기] 이름표 · <details> 없음', hidden === 3 && /<input type="checkbox" class="tl-fold-ck" id="hyf\w+"/.test(h) && /<label class="tl-fold-btn" for="hyf\w+"><span class="o">다른 기간 보기\(3개월·6개월·1년\) ▾<\/span><span class="c">접기 ▴<\/span><\/label>/.test(h) && !/<details/.test(h), hidden);
check('② 접혀도 숫자 보존: 네 기간의 건수·중간값이 화면 HTML 에 모두 그대로', st.rows.every(r => r.every(c => String(c).split('\n').every(p => text(h).indexOf(p) >= 0))));
check('⑤ 칸 두 줄 = 아래 작은 줄(<small class="tl-sub">직거래 N건 포함</small>)', /<td>[\d,]+건<small class="tl-sub">직거래 \d+건 포함<\/small><\/td>/.test(h) && /<th scope="row">최근 1개월<small class="tl-sub">2026\.11\.01~11\.30<\/small><\/th>/.test(h));
check('③ 기간 고르기 단추(data-qv — 기존 후속 단추와 같은 방식) 3개', (h.match(/data-track="asst_period_pick"/g) || []).length === 3 && h.includes('data-qv="^q:강남구 아파트 최근 1년 거래"') && h.includes('알고 싶은 기간을 골라 주세요.'));
check('② 최근 5건 표는 접지 않음(fold 없음)', !/tl-fold/.test(AV.tblH(g2[1], esc, x => x)));
check('② 접기 CSS: 체크 안 됨 → 접힌 줄 숨김 · 체크 → [접기]', AV.CSS.includes('.tl-fold-ck:not(:checked)~div tr.tl-fr{display:none!important}') && AV.CSS.includes('.tl-fold-ck:checked~.tl-fold-btn .c{display:inline}') && L.FOLD_CSS.includes('.tl-fold-ck:not(:checked)~div tr.tl-fr{display:none!important}'));
const full = HY.html({ kind: 'ai', t: '강남구 아파트 최근 거래예요.', tradeTables: g2 }, { esc, href: u => '../' + u, row: 1 });
check('⑥ 혼합 답 전체(구조 → 화면)에도 접기·단추 그대로', full.includes('tl-fold-btn') && full.includes('asst_period_pick') && (full.match(/<tr class="tl-fr">/g) || []).length === 3);
check('⑥ 글자만 대체 답(toPlain)에도 네 기간 숫자', (() => { const S = AS.build({ kind: 'ai', t: '답', tradeTables: g2 }), P = AS.toPlain(S); return AS.numbers(S).every(x => P.indexOf(x) >= 0); })());

/* 화면: 길잡이·입력폼(guide.js) — 같은 공용 함수 */
const fh = L.foldHtml(g2[0], esc, { wcls: 'hy-tw', ncls: 'msr' });
check('⑥ 길잡이 답: trade-list foldHtml(같은 순서·접기·단추) · guide.js 가 이 함수를 씀', (fh.match(/<tr class="tl-fr">/g) || []).length === 3 && fh.includes('tl-fold-btn') && fh.includes('asst_period_pick') && src('assets/guide.js').includes('TLm.foldHtml(g, esc') && src('assets/guide.js').includes("st.id = 'tl-fold-css'"));
check('⑥ 접기 없는 표(fold 0)는 단추 없이 그대로', !/tl-fold/.test(L.foldHtml(Object.assign({}, g2[0], { fold: 0 }), esc)));

/* AI 도구 글(v1·v2 모두 같은 도구 결과) */
const AT = src('assets/assistant-tools.js');
check('⑥ area_trades: months 인자(고객이 말한 기간) · 도구 글 칸에 줄바꿈 없음(" · " 한 줄) · 기간 순서 안내(periodOrder)', /area_trades[\s\S]{0,1500}months: \{ type: 'int', min: 1, max: 120(, clamp: 1)? \}/.test(AT) && AT.includes("String(x).replace(/\\n/g, ' ')") && AT.includes('periodOrder') && (AT.match(/H\.tradesFor\(k, \{ region: a\.region[^}]*months: mo \|\| undefined(, sub)? \}/g) || []).length >= 1 && /refOf = async m => .*months: m \|\| undefined/.test(AT));
const HS = src('assets/assistant-hybrid.js') + src('assets/asst-view.js');   // 거래 표 함수는 공용 asst-view.js(12/26 v2·v1 분리)
check('⑥ v1: 이번 말의 기간을 area_trades·자동 거래 표에 넣음(AI 가 지어낸 기간은 빼고) · tradesFor 가 그 기간만큼 연도 파일을 받음', HS.includes("if (name === 'area_trades' && g.args)") && HS.includes('autoTrades(r.results, E, TLx && TLx.monthsOf ? TLx.monthsOf(t) : 0, t)') && /* '올해 − N년'이 아니라 자료 끝 날부터 거꾸로(해 넘김 — asst-numbers-test ②) */ (V => V.loadFrom(L, L.KINDS.land, { to: '20261230' }, 36, '', '2027-01-01') === '20230101' && V.loadFrom(L, L.KINDS.land, { to: '20261230' }, 0, '', '2027-01-01') === '20250101')(require('../assets/asst-view.js')) && HS.includes('months: mo || undefined, loadedFrom'));
check('⑥ 거래 드문 지역 답(asst-market)은 표를 뒤집지 않음(공용 순서 그대로)', !/st\.rows = st\.rows\.slice\(\)\.reverse\(\)/.test(src('assets/asst-market.js')));
check('⑥ 재개발 기간표: 1개월 먼저 · 접기 · 기간 칸 두 줄', RP.periodStats([], '20261130').map(x => x.months).join() === '1,3,6,12' && /fold:has\?1:0/.test(src('assets/asst-redev-pick.js')) && RP.formatStat({ label: '최근 1개월', from: '20261101', to: '20261130', n: 3, unitN: 1, unitMedian: 1000 })[0] === '최근 1개월\n2026.11.01~2026.11.30');
check('⑥ 전체 목록 화면(trades/·villa/trades/): 기간 칸 두 줄 표시(pre-line)', /\.st td\{white-space:pre-line\}/.test(src('trades/index.html')) && /#statsRows td\{white-space:pre-line\}/.test(src('villa/trades/index.html')));
check('화면 문구: "실시간"·경쟁 서비스 이름 없음', ![JSON.stringify(st), JSON.stringify(s36), h].some(x => /실시간|네이버|호갱노노|직방|다방|아실/.test(x)));

console.log(`\n${n - fail}/${n} 통과`);
process.exit(fail ? 1 : 0);
