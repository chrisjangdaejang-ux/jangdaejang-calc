/* 주간 통계 쉬운 말 시험(대표 12/23 22:40 — '가운데 50% 평균, 중간값 0.00%, 비교…' 대신 일반 AI 답처럼 풀어 쓴 문장)
   숫자·계산은 그대로(판 자료 값을 그대로 읽어 문장만 바꿈). 홈 주간 카드(home2.js plainWeek)와 주간 화면(weekly-core plainLine)이 같은 문장을 만드는지도 봐요. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const K = require('../assets/weekly-core.js');
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) pass++; else { fail++; console.log('실패:', n, d !== undefined ? JSON.stringify(d) : ''); } };
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
ok('내림: 평균 0.27% 낮게', K.plainLine('전국', { chg: -0.27 }) === '지난주 전국 아파트는 같은 집의 바로 전 거래보다 평균 0.27% 낮게 팔렸어요.', K.plainLine('전국', { chg: -0.27 }));
ok('오름: 평균 1.53% 높게', K.plainLine('서울', { chg: 1.53 }) === '지난주 서울 아파트는 같은 집의 바로 전 거래보다 평균 1.53% 높게 팔렸어요.');
ok('0.00% → 거의 같은 값에(‘평균 0.00% 높게’ 같은 말 없음)', K.plainLine('전국', { chg: 0 }) === '지난주 전국 아파트는 같은 집의 바로 전 거래보다 거의 같은 값에 팔렸어요.' && K.upDown(-0.004) === '거의 같은 값에');
ok('표본 부족이면 문장 없음(0%로 만들지 않음)', K.plainLine('전국', { chg: null }) === '' && K.plainMore({ chg: null }) === '');
const more = K.plainMore({ chg: -0.27, np: 1597, up: 46.27, dn: 49.03, med: 0 }, { med: 1 });
ok('덧붙임: 비교 건수·비싸게/싸게 비율·한가운데 거래', /1,597건을 비교했어요/.test(more) && /46\.3%는 더 비싸게, 49\.0%는 더 싸게/.test(more) && /한가운데 거래만 보면 값이 거의 그대로였어요/.test(more), more);
const BAN = /가운데 50% 평균|중간값 \d|비교 \d/;
ok('쉬운 말 문장에 전문 표현 없음', !BAN.test(K.plainLine('전국', { chg: -0.27 }) + more));
ok('변동률 칸 보조 글: "중간값" 대신 "한가운데 거래"', K.chgCell({ chg: -0.14, lo: -0.34, hi: 0.06, med: 0, np: 3813 }, 'w', 30).med === '한가운데 거래 0.00%');
ok('방법 쉬운 이름', K.methodPlain({ method: { m: 2 } }) === '튀는 거래 뺀 평균' && K.methodPlain({ method: { m: 1 } }) === '한가운데 거래 기준');
/* 홈 카드: home2.js plainWeek 를 꺼내 같은 자료로 */
const H = rd('assets/home2.js'), m = /function plainWeek\(w\) \{[\s\S]*?\n  \}/.exec(H);
ok('홈: plainWeek 함수 있음 + kr_line 보다 먼저', !!m && /\$\('h2WL'\)\.textContent = plainWeek\(w\) \|\| firstSentence/.test(H));
if (m) {
  const ctx = {}; vm.runInNewContext(m[0] + '; this.f = plainWeek;', ctx);
  const w = { rows: { '00': { chg: -0.27, np: 1597, n: 2457, med: 0 } }, kr_line: '전국 지난주(12/14~12/20) 아파트 매매 2,457건(잠정), 같은 집 직전 거래 대비 −0.27%(가운데 50% 평균, 중간값 0.00%, 비교 1,597건 중 오른 거래 46%, 내린 거래 49%)' };
  const t = ctx.f(w);
  ok('홈 카드 = "지난주 전국 아파트는 … 평균 0.27% 낮게 팔렸어요." ', t === '지난주 전국 아파트는 같은 집의 바로 전 거래보다 평균 0.27% 낮게 팔렸어요.', t);
  ok('홈 카드 첫 문장 = 주간 화면 plainLine 과 같은 말', t.startsWith(K.plainLine('전국', w.rows['00'])));
  ok('홈 카드: 숫자 없으면 빈 값(기존 한 줄로 돌아감)', ctx.f({ rows: { '00': { chg: null } } }) === '' && ctx.f({}) === '');
  [0.004, -1.234, 2.5].forEach(v => ok(`홈·주간 같은 문장 ${v}`, ctx.f({ rows: { '00': { chg: v } } }).startsWith(K.plainLine('전국', { chg: v }))));
}
const WV = rd('assets/weekly-view.js');
ok('주간 화면: 카드·표·설명에 "가운데 50%"·"중간값 ${" 직접 노출 없음(예전 방법 비교 기록 칸 제외)', !/\(가운데 50%\)|· 중간값 \$\{|중간값은 \$\{/.test(WV.replace(/\$\('cmpA'\)[\s\S]*$/, '')) && /K\.plainLine\(nm, r, '지난주'\)/.test(WV), null);
const BM = rd('assets/bldmap.js');
ok('지도 땅 표: "가운데 50% 범위" → "흔한 가격대"', !/가운데 50% 범위/.test(BM) && /흔한 가격대/.test(BM) && /중간 가격/.test(BM));
console.log(`주간 통계 쉬운 말: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
