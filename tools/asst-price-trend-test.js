/* 지역 집값 흐름(price_trend) — 대표 12/16 09:09 '강남권 아파트 가격이 많이 떨어지고 있어?'에 '알 수 없어요' */
const fs = require('fs'), path = require('path');
const T = require(path.join(__dirname, '../assets/asst-trend.js'));
const TL = require(path.join(__dirname, '../assets/assistant-tools.js'));
const LLM = require(path.join(__dirname, '../assets/llm-gateway.js'));
const FX = path.join(__dirname, 'fixtures/trend/');
const ix = JSON.parse(fs.readFileSync(FX + 'index.json', 'utf8'));
const rd = f => fs.existsSync(FX + f) ? JSON.parse(fs.readFileSync(FX + f, 'utf8')) : null;
const M = require(path.join(__dirname, '../assets/mine-core.js'));
const E = { ix, M, loadSido: async sd => sd === 's00' ? rd('s00-11680.json').units : null, loadAux: async p => { const m = /^brief\/(wk\/)?(\d{5})$/.exec(p); return m ? rd((m[1] ? 'wk-' : 'brief-') + m[2] + '.json') : null; } };
let pass = 0, fail = 0; const check = (n, c, i) => { if (c) pass++; else { fail++; console.log('  실패: ' + n, i === undefined ? '' : JSON.stringify(i).slice(0, 400)); } };
(async () => {
  const g = await TL.run({ id: 't', tool: 'price_trend', args: { region: '강남권' } }, E);
  check('강남권 = 강남·서초·송파 세 구', g.ok && g.value.region === '강남구·서초구·송파구' && g.value.rows.length === 3, g.value && g.value.region);
  const b = rd('brief-11680.json'), s = rd('brief-11650.json'), p = rd('brief-11710.json');
  const n = +b.m30.n + +s.m30.n + +p.m30.n, w = Math.round((b.m30.chg * b.m30.n + s.m30.chg * s.m30.n + p.m30.chg * p.m30.n) / n * 10) / 10;
  check('같은 단지·평형 30일 비교 = 브리핑 값 건수 가중(독립 계산)', g.value.m30.n === n && g.value.m30.chg === w, [g.value.m30, n, w]);
  check('첫 문장: 몇 건·몇 %·방향', new RegExp(`${n}건이 직전 3개월 중간값보다 ${w > 0 ? '\\+' : ''}${w}%`).test(g.value.head) && /(내림|오름|그대로)/.test(g.value.head), g.value.head);
  const k = await TL.run({ id: 't2', tool: 'price_trend', args: { region: '강남구' } }, E);
  check('강남구 한 구: 브리핑 m30 그대로·동별·주간 한 줄', k.ok && k.value.m30.chg === +b.m30.chg && k.value.m30.n === +b.m30.n && k.value.lines.some(l => /^동별/.test(l)) && k.value.lines.some(l => /^주간 브리핑/.test(l)), k.value && k.value.lines);
  /* 1년 전 대비: index.json 월별 중간값·건수로 독립 계산 */
  const G = ix.sgg['11680'], M = ix.months.length, off = M - G.s.length, at = i => G.s[i - off];
  const now = [M - 3, M - 2, M - 1].map(at), ya = [M - 15, M - 14, M - 13].map(at), av = a => a.reduce((x, y) => x + y, 0) / a.length;
  const yoy = Math.round((av(now) / av(ya) - 1) * 1000) / 10;
  check('1년 전 같은 3개월 대비(독립 계산)', k.value.all.yoy === yoy, [k.value.all.yoy, yoy]);
  check('같은 집 비교가 아니라는 안내·실거래 신고 지연 안내', k.value.notes.some(x => /같은 집 비교가 아니에요/.test(x)) && k.value.notes.some(x => /30일 안/.test(x)));
  /* 대표 12/16 09:33: 퍼센트를 실제 가격으로 */
  const ex = k.value.examples || [];
  check('실제 가격 예시: 거래 많은 단지·평형 직전 3개월 → 최근 달(억 원)', ex.length >= 3 && ex.every(x => x.before > 0 && x.now > 0 && x.apt) && k.value.lines.some(l => /^금액으로 바꿔 보면\(추정/.test(l)) && k.value.lines.some(l => /억.*→.*억/.test(l)), k.value.lines);
  const e0 = ex[0]; check('예시 변화율 = (지금 ÷ 이전 − 1)(독립 계산, 반올림 차 0.2% 안)', e0 && Math.abs(e0.chg - (e0.now / e0.before - 1) * 100) < 0.2, e0);
  check('쉽게 말해: OO억 집이면 약 OO만 원(100만 원 단위)', k.value.lines.some(l => /^쉽게 말해: 최근 30일 변화 -?\d+(\.\d)?%는 .*억.*짜리 집이면 약 .*00만 원 (낮게|높게) 거래된 정도예요\.$/.test(l)), k.value.lines.filter(l => /쉽게/.test(l)));
  check('지금이 최고 수준이면 "지금이 3년 안 가장 높은 수준"(최고 대비 0% 대신)', !k.value.lines.some(l => /최고[^\n]*보다 0%/.test(l)));
  const m = await TL.run({ id: 't3', tool: 'price_trend', args: { region: '마용성' } }, E);
  check('마용성 = 마포·용산·성동', m.ok && /마포구/.test(m.value.region) && /용산구/.test(m.value.region) && /성동구/.test(m.value.region));
  const c = await TL.run({ id: 't4', tool: 'price_trend', args: { region: '강남구, 송파구' } }, E);
  check('여러 구 쉼표', c.ok && c.value.rows.length === 2, c.value && c.value.region);
  const sd = await TL.run({ id: 't5', tool: 'price_trend', args: { region: '서울' } }, E);
  check('서울 전체: 구별은 가장 내린·오른 곳만(줄 수 제한)', sd.ok && sd.value.lines.length <= 20, sd.value && sd.value.lines.length);
  const x = await TL.run({ id: 't6', tool: 'price_trend', args: { region: '없는동네구' } }, E);
  check('모르는 지역: 되묻기', !x.ok && x.why === 'need');
  const d = LLM.toolDefs(TL).find(t => t.name === 'price_trend');
  check('AI 도구 설명 600자 안·오르나·내리나 안내', d && d.description.length <= 600 && /내리나/.test(d.description));
  const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  check('서버 허용·규칙 48', /LLM_TOOL_NAMES = \['danji_find', 'price_trend',/.test(gs) && /'48\. 지역 집값이 오르는지[^\n]*반드시 price_trend 를 먼저 부른다/.test(gs));
  const page = fs.readFileSync(path.join(__dirname, '../assistant/index.html'), 'utf8'), ad = require(path.join(__dirname, '../assets/asst-data-tools.js'));
  check('화면: 스크립트·공개 자료 허용(brief)', /asst-trend\.js\?v=\d+/.test(page) && ad.AUX_RE.test('brief/11680') && ad.AUX_RE.test('brief/wk/11680') && !ad.AUX_RE.test('brief/qa'));
  console.log(`asst-price-trend: ${pass} 통과 · ${fail} 실패`); if (fail) process.exitCode = 1;
})();
