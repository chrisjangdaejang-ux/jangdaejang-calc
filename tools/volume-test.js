/* 단독·다가구·분양권·입주권 거래량 자동 검증(engine docs/collab/43 — 대표 12/5 17:49) — 실행: node tools/volume-test.js </dev/null
   ① assets/volume-core.js: 월별 비교(끝 달 = 신고가 거의 끝난 달), 늘었어요/줄었어요 문장, 지역 칸, 시·도 이름, 동 찾기, 조회 결과 모양
   ② assets/asst-volume.js: 거래량 질문만 받음(세금·전매 제한·대출은 길잡이 몫), 지역 되묻기, 이어지는 답 합치기
   ③ 내 비서 도구 trade_volume(assets/assistant-tools.js): 허용 목록·인자·결과, 서버 허용 목록(tools/agent-backend.gs)
   ④ 화면 연결: 시장 온도(temp-view mini·full·overview)·첫 화면 오늘의 집값 소식·길잡이(guide.js)·내 비서 화면, 버전 번호·서비스 워커
   자료: tools/fixtures/volume.json(엔진 scripts/volume_feed.py 실제 출력 일부) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const V = require('../assets/volume-core.js'), AV = require('../assets/asst-volume.js'), TL = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const FX = JSON.parse(rd('tools/fixtures/volume.json'));
FX.land = JSON.parse(rd('tools/fixtures/land-volume.json'));   // 토지(대표 12/14 09:57 '세종시 토지거래' 오답) — 엔진 land_feed.py 실제 출력 일부
V.setFetch(async u => { const m = /data\/(house|presale|land)\/(\w+)\.json/.exec(u); return m && FX[m[1]] ? FX[m[1]][m[2]] || null : null; });
const CTX = JSON.parse(rd('tools/guide-eval/ctx.json'));
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info).slice(0, 300)); } }

(async () => {
  /* ① 계산 */
  const arr = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 9];   // 25달, 마지막(to) = 신고 중
  const c = V.cmp(arr, '202611', '202610', 3);
  check('비교: 끝 달(신고 중) 빼고 ok 달까지 3개월', c.now === 6 && c.yago === 3 && c.prev === 6 && c.to === '202610' && c.from === '202608', c);
  check('비교: 1년 전 대비 %', c.pct === 100 && V.dirKo(c) === '1년 전 같은 때보다 100% 많아요', [c.pct, V.dirKo(c)]);
  check('비교: ±10% 안은 비슷해요', V.dirKo({ now: 105, yago: 100, pct: 5 }) === '1년 전 같은 때와 비슷해요');
  check('비교: 1년 전 0건이면 비율 없음', V.cmp([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], '202611', '202610', 3).pct === null);
  check('비교: 앞이 모자라면 null', V.cmp([1, 2], '202611', '202610', 3) === null);
  /* 엔진 #74(12/6 감사): null = 모름(일부 시군구만 받은 달·못 읽은 파일) — 0건·부분합으로 비교하지 않음 */
  const an = arr.slice(); an[22] = null;
  check('#74 비교 기간에 null 있으면 비교 안 함', V.cmp(an, '202611', '202610', 3) === null);
  const ay = arr.slice(); ay[10] = null;
  check('#74 1년 전 기간에 null 있으면 비교 안 함(0건으로 보지 않음)', V.cmp(ay, '202611', '202610', 3) === null);
  const ae = arr.slice(); ae[0] = null;
  check('#74 비교 밖의 앞쪽 null 은 상관없음', V.cmp(ae, '202611', '202610', 3).now === 6);
  const sm = V.addArr({ b: [1, null, 3], i: [1, 1, 1] }, ['b', 'i']);
  check('#74 분양권+입주권 더할 때 null 은 null 로', sm[0] === 2 && sm[1] === null && sm[2] === 4, sm);
  check('비교: 거래가 적으면 few', c.few === true && V.cmp(arr.map(x => x * 10), '202611', '202610', 3).few === false);
  check('시·도 이름 → sNN', V.sidOf('서울 분양권') === 's00' && V.sidOf('경기도') === 's08' && V.sidOf('제주특별자치도') === 's15' && V.sidOf('없는곳') === '');
  check('종류 고르기', V.kindOf('분양권 거래') === 'bunyang' && V.kindOf('입주권') === 'ipju' && V.kindOf('분양권 입주권') === 'presale' && V.kindOf('다가구 전월세') === 'house_rent' && V.kindOf('단독주택 매매') === 'house' && V.kindOf('아파트 거래') === 'apt');   // 아파트는 12/14 engine #358 로 거래량 종류가 됨(전에는 '')
  const HI = FX.house.index, PI = FX.presale.index;
  check('index: 시군구 칸 25달·전국·시도 칸', HI.g['11680'].t.length === 25 && Array.isArray(HI.kr.t) && HI.sid.s00 && PI.sid.s08);
  const ln = V.line(HI, PI, '11440');
  check('지역 한 줄(시장 온도 mini)', /^최근 3개월\(\d{4}년 \d{1,2}~\d{1,2}월\) 단독·다가구 매매 \d+건\(1년 전 \d+건\) · 분양권·입주권 \d+건\(1년 전 \d+건\)$/.test(ln), ln);
  const rs = V.rows(HI, PI, 'kr');
  check('지역 상세 줄 4개(전국)', rs.length === 4 && rs.every(r => /건$/.test(r.v) && /계약/.test(r.s)), rs);
  check('동 찾기', V.dongIn('아현동 분양권', FX.presale['11440']) === '아현동' && V.dongIn('마포구', FX.presale['11440']) === '');
  const q = await V.query({ kind: 'bunyang', code: '11440', dong: '아현동' });
  check('조회: 마포구 분양권(따로 더한 값 5·36)', q.ok && q.value.now === 5 && q.value.yago === 36, q.value);
  check('조회: 동 최근 12개월(아현동 11·2)', q.value.dongSum && q.value.dongSum.now === 11 && q.value.dongSum.yago === 2, q.value.dongSum);
  check('조회: 근거·기준일·출처·가정', q.basis.length >= 2 && /계약까지/.test(q.asOf) && q.src[0].url === 'https://rt.molit.go.kr/' && q.assume.some(a => /오르거나 내린다는 뜻이 아니/.test(a)));
  check('조회: 분양권만 물으면 최근 거래도 분양권만', q.value.recent.every(r => r.kind === '분양권'));
  const qi = await V.query({ kind: 'ipju', code: '11290', months: 12 });
  check('조회: 입주권 많은 단지 순(입주권 0건 단지 뺌)', qi.ok && qi.value.top.every(x => x.i12 > 0) && qi.value.top.every((x, i, a) => !i || a[i - 1].i12 >= x.i12), qi.value.top);
  check('조회: 시·도·전국', (await V.query({ kind: 'house_rent', code: 's00' })).value.now === 33235 && (await V.query({ kind: 'house' })).value.area === '전국');
  check('조회: 없는 종류는 되묻기', (await V.query({ kind: 'apt' })).ok === false);

  /* ② 대화 */
  for (const t of ['마포구 분양권 거래 늘었어요?', '강남 다가구 전월세 거래 많아요?', '성북구 입주권 거래 몇 건이에요', '단독주택 거래량 어때요', '아파트 거래 늘었어요?', '세종시 아파트 거래량 알려줘'])
    check(`거래량 질문: ${t}`, !!AV.detect(t));
  for (const t of ['분양권 양도세 얼마예요?', '입주권 전매 제한 언제 풀려요?', '다가구 주택 사려는데 대출 얼마나 나와요?', '분양권 취득세', '입주권 자격 되나요', '아파트 양도세 거래 늘었어요?'])
    check(`거래량 아님: ${t}`, !AV.detect(t));
  const E = { G, ctx: { sgg: CTX.sgg, sido: CTX.sido }, VOL: V };
  const a1 = await AV.answer('아현동 분양권 거래 늘었어요?', E);
  check('답: 동네 이름 → 구 + 동', a1 && a1.card && /마포구 아현동/.test(a1.card.head) && a1.card.nums.length <= 4 && /국토교통부/.test(a1.card.asOf), a1 && a1.card);
  check('답: 사실만(오른다·내린다·사라·팔라 없음)', !/(오릅니다|내립니다|오를 거|떨어질 거|사세요|파세요|매수하세요|매도하세요|추천)/.test(JSON.stringify(a1.card)));
  const a2 = await AV.answer('논현동 단독주택 거래 늘었나요?', E);
  check('답: 구를 모르는 동은 되묻기(이유 한 줄)', a2 && a2.ask && /논현동/.test(a2.ask.t) && /이걸 여쭤보는 이유/.test(a2.ask.why), a2);
  const a3 = await AV.answer(AV.follow('논현동 단독주택 거래 늘었나요?', '강남구'), E);
  check('답: 되물은 뒤 지역을 합쳐 답', a3 && a3.card && /강남구 논현동/.test(a3.card.head), a3 && a3.card);
  const a4 = await AV.answer('분양권 거래량 요즘 어때요?', E);
  check('답: 지역 없으면 전국 + 구·동 안내', a4 && /전국/.test(a4.card.head) && /구·동 이름/.test(a4.card.ex));
  check('기간 읽기', AV.monthsOf('6개월 동안') === 6 && AV.monthsOf('1년 동안') === 12 && AV.monthsOf('요즘') === 3);
  const mh = await AV.maybe('마포구 분양권 거래 늘었어요?', null, E);
  check('혼합 비서 모양(lead·card·next)', mh && mh.msgs.map(m => m.hy.kind).join(',') === 'lead,card,next');

  /* ③ 도구 */
  check('도구: trade_volume 허용 목록', TL.NAMES.indexOf('trade_volume') >= 0);
  check('도구: 인자 확인(종류 필수·기간 1~12 — 넘으면 12로, 3회차 qa0607)', !TL.checkCall({ tool: 'trade_volume', args: {} }).ok && TL.checkCall({ tool: 'trade_volume', args: { kind: 'house', months: 24 } }).call.args.months === 12 && TL.checkCall({ tool: 'trade_volume', args: { kind: 'ipju', code: '11290', months: 12 } }).ok);
  const TE = { G, sggList: CTX.sgg, sidoList: CTX.sido, VOL: V };
  const t1 = await TL.run({ tool: 'trade_volume', args: { kind: 'house', region: '강남구' } }, TE);
  check('도구: 구 이름 → 강남구 9·16건', t1.ok && t1.value.code === '11680' && t1.value.now === 9 && t1.value.yago === 16, t1.value);
  const t2 = await TL.run({ tool: 'trade_volume', args: { kind: 'bunyang', region: '없는동네' } }, TE);
  check('도구: 모르는 지역은 되묻기(이유 줄)', !t2.ok && t2.need[0] === 'region' && /이걸 여쭤보는 이유/.test((t2.ask || {}).why || ''), t2);
  const gs = rd('tools/agent-backend.gs');
  check('서버(v88): 허용 도구·지시문 11', /const LLM_TOOL_NAMES = \[[^\]]*'trade_volume'/.test(gs) && /'11\. [^']*토지[^']*단독·다가구[^']*trade_volume[^']*kind land[^']*아파트는 apt[^']*yago 없음/.test(gs));

  /* ⑤ 토지 거래량(대표 12/14 09:57 실기기 '세종시 토지거래는 요즘 많이 거래되?' → trade_volume 에 토지 종류가 없어 AI 가 house 로 불러
     '세종시 단독·다가구 매매 … 49건'으로 답하고 '토지 거래량을 확인해 드릴까요?'로 끝남). 숫자는 tools/fixtures/land-volume.json 을 따로 더한 값 */
  for (const t of ['세종시 토지거래는 요즘 많이 거래되?', '땅 거래 많아요?', '세종 토지 매매 늘었나요', '임야 거래량 어때요', '농지 거래 줄었어?', '논밭 매매 요즘 활발해요?', '나대지 거래 몇 건이에요', '세종 논 거래 줄었어?', '맹지 거래 많아요?'])
    check(`토지 종류: ${t}`, V.kindOf(t) === 'land' && !!AV.detect(t), [V.kindOf(t), AV.detect(t)]);
  for (const t of ['논현동 단독주택 거래 늘었나요?', '대지지분 큰 아파트 거래', '아파트 거래 늘었어요?', '분양권 거래'])
    check(`토지 아님: ${t}`, V.kindOf(t) !== 'land', V.kindOf(t));
  for (const t of ['세종시 토지거래허가구역이에요?', '땅 양도세 얼마예요?', '농지 취득 자격 되나요', '임야 공시지가 알려줘', '세종 땅값 많이 올랐어?', '임야 시세 많이 떨어졌나요'])
    check(`토지 거래량 아님(세금·규제·공시지가): ${t}`, !AV.detect(t));
  check('땅 종류 읽기', V.jimokOf('임야 거래') === '임야' && V.jimokOf('농지 거래') === 'farm' && V.jimokOf('밭 매매') === '전' && V.jimokOf('세종 논 거래') === '답' && V.jimokOf('논현동 거래') === '' && V.jimokOf('나대지') === '대' && V.jimokOf('토지 거래') === '');
  const l6 = await V.query({ kind: 'land', code: '36110', months: 6 });
  check('토지: 세종 6개월(따로 더한 값 1,383·1,425)', l6.ok && l6.value.kind === 'land' && l6.value.kindKo === '토지 매매' && l6.value.area === '세종시' && l6.value.now === 1383 && l6.value.yago === 1425 && l6.value.from === '202605' && l6.value.to === '202610', l6.value);
  check('토지: 단독·다가구 말 없음(종류 바꿔치기 금지)', !/단독|다가구/.test(JSON.stringify(l6)), l6.basis);
  check('토지: 지분 거래 961건·근거·출처·가정', l6.value.share.now === 961 && l6.basis.some(b => /지분 거래/.test(b)) && /토지 매매 실거래가/.test(l6.src[0].t) && l6.assume.some(a => /오르거나 내린다는 뜻이 아니/.test(a)));
  const ls = await V.query({ kind: 'land', code: 's07', months: 3 });
  check('토지: 시·도 이름(세종 s07) → 세종시 557·586', ls.ok && ls.value.now === 557 && ls.value.yago === 586, ls.value);
  const lsw = await V.query({ kind: 'land', code: '41110', months: 3 });
  check('토지: 구가 있는 시(수원시 41110 → 4개 구 합계 164·194)', lsw.ok && lsw.value.now === 164 && lsw.value.yago === 194 && lsw.value.nFiles === 4, lsw.value);
  const ld = await V.query({ kind: 'land', code: '36110', months: 3, dong: '장군면', jimok: '임야' });
  check('토지: 읍·면(장군면 45·69)·임야 연도 건수·㎡당 가운데값', ld.value.dongSum && ld.value.dongSum.now === 45 && ld.value.dongSum.yago === 69 && ld.value.years.map(x => x.n).join() === '276,246,143' && ld.value.years[2].part === 11 && ld.value.prices[0].med === 137418, ld.value);
  const lk = await V.query({ kind: 'land' });
  check('토지: 전국은 합계 파일이 없어 지역 되묻기(이유 줄)', !lk.ok && lk.why === 'need' && /이걸 여쭤보는 이유/.test(lk.ask.why), lk);
  check('도구: trade_volume 종류에 land·jimok', TL.TOOLS.trade_volume.args.kind.opts.indexOf('land') >= 0 && TL.TOOLS.trade_volume.args.jimok && /토지 질문을 단독·다가구로 답하기 금지/.test(TL.TOOLS.trade_volume.d) && TL.checkCall({ tool: 'trade_volume', args: { kind: 'land', region: '세종시', jimok: 'farm' } }).ok);
  const tl = await TL.run({ tool: 'trade_volume', args: { kind: 'land', region: '세종시', months: 6 } }, TE);
  check('도구: 세종시 토지 → 1,383건', tl.ok && tl.value.kind === 'land' && tl.value.now === 1383, tl);
  const tl2 = await TL.run({ tool: 'trade_volume', args: { kind: 'land', region: '세종특별자치시', months: 6 } }, TE);
  check('도구: 세종특별자치시도 같은 숫자', tl2.ok && tl2.value.now === 1383, tl2);
  const al = await AV.answer('세종시 토지거래는 요즘 많이 거래되?', E);
  check('답(규칙 경로): 세종시 토지 매매 카드·땅 위험 신호 링크', al && al.card && /세종시 토지 매매 거래량/.test(al.card.head) && /세종시 토지 매매 거래는/.test(al.say) && !/단독|다가구/.test(al.say) && al.links.some(l => /^land\/\?c=36110$/.test(l.href)), al && (al.card || al.ask));
  const al2 = await AV.answer('땅 거래 많아요?', E);
  check('답(규칙 경로): 지역 없는 토지 질문은 되묻기', al2 && al2.ask && /시·도나 시·군·구/.test(al2.ask.t), al2);
  /* AI 경로 인자 바로잡기(assistant-hybrid groundArgs): 사용자가 토지를 물었는데 AI 가 kind house 를 고르면 land 로 */
  global.window = undefined;
  const HYB = require('../assets/assistant-hybrid.js');
  const g1 = HYB.groundArgs('trade_volume', { kind: 'house', region: '세종시', months: 6 }, ['세종시 토지거래는 요즘 많이 거래되?'], [], { today: '2026-12-14' });
  check('AI 인자: 토지 질문 + kind house → land', g1.args.kind === 'land' && g1.args.region === '세종시', g1);
  const g2 = HYB.groundArgs('trade_volume', { kind: 'house_rent', region: '세종시' }, ['세종 임야 매매 많이 되나요'], [], {});
  check('AI 인자: 임야 → land + jimok 임야', g2.args.kind === 'land' && g2.args.jimok === '임야', g2);
  const g3 = HYB.groundArgs('trade_volume', { kind: 'land', region: '강남구' }, ['강남구 단독주택 거래 늘었어요?'], [], {});
  check('AI 인자: 단독주택 질문 + kind land → house', g3.args.kind === 'house' && !g3.args.jimok, g3);
  const g4 = HYB.groundArgs('trade_volume', { kind: 'bunyang', region: '마포구' }, ['마포구 거래 요즘 어때요'], [], {});
  check('AI 인자: 종류를 말하지 않으면 AI 선택 그대로', g4.args.kind === 'bunyang', g4);

  /* ④ 화면 연결·버전 */
  const tv = rd('assets/temp-view.js');
  check('시장 온도: mini·full·overview 에 거래량 줄(온도 계산엔 안 넣음)', /tmp-vol/.test(tv) && /tmp-volw/.test(tv) && (tv.match(/volIdx\(\)\.then/g) || []).length === 3 && /온도 계산에는 넣지 않았어요/.test(tv));
  const home = rd('index.html');
  check('첫 화면 오늘의 집값 소식: 전국 거래량 한 줄', /id="t3Vol"/.test(home) && /assets\/volume-core\.js\?v=([5-9]|[1-9]\d)/.test(home) && /VC\.line\(IH, IPr, 'kr'\)/.test(home));
  const gd = rd('assets/guide.js');
  check('길잡이: 거래량 질문을 안내 카드 다음·혼합 경로 앞에서 받음', gd.indexOf('JDJ_AVOL.detect(volQ)') > gd.indexOf('C().infoAnswer(t)') && gd.indexOf('JDJ_AVOL.detect(volQ)') < gd.indexOf('if (o.hybrid && t && qv === undefined)'));
  const as = rd('assistant/index.html');
  check('내 비서 화면: 거래량 부품·지역 목록', /volume-core\.js\?v=([5-9]|[1-9]\d)/.test(as) && /asst-volume\.js\?v=3/.test(as) && /HYE\.sggList = /.test(as));
  const sw = rd('sw.js');
  check('서비스 워커: 새 파일·바뀐 버전', sw.includes("'./assets/volume-core.js?v=7'") && sw.includes("'./assets/asst-volume.js?v=3'") && sw.includes("'./assets/temp-view.js?v=3'") && /'\.\/assets\/guide\.js\?v=(4[1-9]|[5-9]\d|1\d\d)'/.test(sw));
  const vers = new Set(); (function walk(d) { for (const f of fs.readdirSync(path.join(ROOT, d))) { if (/^(node_modules|\.git|tools)$/.test(f)) continue; const p = path.join(d, f), st = fs.statSync(path.join(ROOT, p)); if (st.isDirectory()) walk(p); else if (/\.(html|js)$/.test(f)) (rd(p).match(/volume-core\.js\?v=\d+/g) || []).forEach(x => vers.add(x)); } })('.');
  check('volume-core.js 버전이 모든 곳에서 같음', vers.size === 1, [...vers]);
  const NEW = rd('assets/volume-core.js') + rd('assets/asst-volume.js');
  check('새 파일: 다른 서비스 이름 없음', !/(호갱|직방|아실|리치고|밸류맵|네이버|다방|부동산114)/.test(NEW));
  console.log(`거래량 시험 ${pass}/${pass + fail}`);
  process.exit(fail ? 1 : 0);
})();
