/* 집예보 통계 모음(/stats/) 시험 — node tools/stats-hub-test.js [--real]
   ① 목록(assets/stats-catalog.js): 종류·주제·바로가기 경로가 실제 화면과 맞는지, 금지 문구 없음
   ② 기준일: 공개 자료 파일에 적힌 날짜만 쓰고, 없으면 지어내지 않음
   ③ 같은 함수: 화면 '바로 보기'는 AI 비서 도구(assets/assistant-tools.js run)를 같은 인자로 부르고, 보이는 숫자는 도구 값 그대로
   --real: 공개 자료(github.io)로 모든 바로 보기를 실제 실행(여러 지역) */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require('../assets/stats-catalog.js'), T = require('../assets/assistant-tools.js'), ENV = require('../assets/stats-env.js'), RS = require('../assets/region-stats-core.js');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else { fail++; console.log('  실패:', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)); } };
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

/* ① 목록 */
const ids = C.ITEMS.map(i => i.id);
check('항목 id 겹침 없음', new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i));
check('항목 40가지 이상(대표: 보유한 모든 통계)', C.ITEMS.length >= 40, C.ITEMS.length);
const KN = C.KINDS.map(k => k[0]).slice(1), TP = C.TOPICS.map(t => t[0]);
check('종류는 정해진 7가지 안', C.ITEMS.every(i => i.k.length && i.k.every(k => KN.includes(k))), C.ITEMS.filter(i => !i.k.every(k => KN.includes(k))).map(i => i.id));
check('주제는 정해진 목록 안', C.ITEMS.every(i => TP.includes(i.tp)));
check('종류마다 항목이 있음(전체·아파트·오피스텔·빌라·단독·상가건물·토지·청약분양)', KN.every(k => C.ITEMS.some(i => i.k.includes(k))));
check('주제마다 항목이 있음', TP.every(t => C.ITEMS.some(i => i.tp === t)), TP.filter(t => !C.ITEMS.some(i => i.tp === t)));
check('모든 항목에 이름·설명·지역 단위·출처', C.ITEMS.every(i => i.t && i.d && i.u && i.src));
check('항목마다 열 방법이 하나 이상(바로가기·지도·바로 보기)', C.ITEMS.every(i => i.go || i.gog || i.map || i.devmap || i.v), C.ITEMS.filter(i => !(i.go || i.gog || i.map || i.devmap || i.v)).map(i => i.id));
const dirOK = h => { const p = String(h).split(/[?#]/)[0]; return p === '' || fs.existsSync(path.join(ROOT, p, 'index.html')) || fs.existsSync(path.join(ROOT, p)); };
const bad = []; C.ITEMS.forEach(i => { [i.go, i.gog].filter(Boolean).forEach(h => { if (h.charAt(0) === '#') { if (read('stats/index.html').indexOf('id="' + h.slice(1) + '"') < 0) bad.push(i.id + ' ' + h); } else if (!dirOK(h.replace('{g}', '11680'))) bad.push(i.id + ' ' + h); }); });
check('바로가기 경로가 실제 화면(폴더)에 있음', !bad.length, bad);
const txt = C.ITEMS.map(i => [i.t, i.d, i.u, i.src, i.tags].join(' ')).join(' ');
check('화면 문구에 \'실시간\'·옛 서비스명·경쟁 서비스 이름 없음', !/실시간|집코드|장대장|호갱노노|직방|다방|네이버\s*부동산|부동산\s*지인|아실/.test(txt));
check('예측·단정 표현 없음(오른다·내린다 확정)', !/오를\s*거|내릴\s*거|무조건|확실히/.test(txt));
check('기준일 열쇠 모양', C.ITEMS.every(i => !i.dt || /^(tr:[a-z_]+|rs:(price|out|sup|uns|dev)|more:(hh|age|vac|com|jacc|bp|own)|wide:(cci|kicox|hai|live)|weekly|temp|cys|cyn|cyr|loan|onbid|devmap|brief)$/.test(i.dt)), C.ITEMS.filter(i => i.dt && !/^(tr|rs|more|wide|weekly|temp|cys|cyn|cyr|loan|onbid|devmap|brief)/.test(i.dt)).map(i => i.id));

/* 바로 보기 → AI 도구 */
const R0 = { code: '11680', gn: '강남구', sdn: '서울특별시', sds: '서울' };
const views = C.ITEMS.filter(i => i.v);
check('바로 보기 항목은 모두 VIEWS 에 있음', views.every(i => C.VIEWS[i.v]));
check('바로 보기 도구는 모두 AI 비서 도구 목록에 있음', Object.values(C.VIEWS).every(v => T.TOOLS[v.tool]), Object.values(C.VIEWS).filter(v => !T.TOOLS[v.tool]).map(v => v.tool));
const badCall = views.map(i => [i.id, T.checkCall(C.callOf(i.v, R0))]).filter(x => !x[1].ok);
check('바로 보기 인자가 AI 도구 인자 검사를 통과(같은 모양)', !badCall.length, badCall);
check('바로 보기 항목은 지금 도구가 모두 받음(usable)', views.every(i => C.usable(i, T.TOOLS)));
check('화면 없던 통계 10가지 이상을 바로 보기로', views.length >= 10, views.length);

/* 찾기·고르기 */
const f = (o) => C.filter(C.ITEMS, o).map(i => i.id);
check('찾기 \'전세가율\' → 지도·아파트·빌라', ['mapjr', 'lease_apt', 'lease_villa'].every(x => f({ q: '전세가율' }).includes(x)), f({ q: '전세가율' }));
check('찾기 \'수익률\' → 오피스텔·상가', ['lease_offi', 'commmkt'].every(x => f({ q: '수익률' }).includes(x)), f({ q: '수익률' }));
check('찾기 \'빈집\'·\'공실률\'·\'가점\'', f({ q: '빈집' }).includes('vac') && f({ q: '공실률' }).includes('commmkt') && f({ q: '가점' }).includes('cyscore'));
check('찾기 낱말 여러 개(오피스텔 수익률) = 모두 들어간 것만', JSON.stringify(f({ q: '오피스텔 수익률' })) === JSON.stringify(['lease_offi']), f({ q: '오피스텔 수익률' }));
check('없는 말 → 0가지', f({ q: '없는통계이름' }).length === 0);
check('종류 고르기: 오피스텔만', C.filter(C.ITEMS, { kind: 'offi' }).every(i => i.k.includes('offi')));
check('종류×주제', C.filter(C.ITEMS, { kind: 'presale', topic: 'cy' }).every(i => i.k.includes('presale') && i.tp === 'cy') && C.filter(C.ITEMS, { kind: 'presale', topic: 'cy' }).length >= 3);
check('숫자 세기', C.counts(C.ITEMS).all === C.ITEMS.length && C.counts(C.ITEMS).apt === C.filter(C.ITEMS, { kind: 'apt' }).length);

/* 바로가기 주소 */
const geo = JSON.parse(read('assets/map-geo.json')), it = id => C.ITEMS.find(i => i.id === id);
check('지도 항목: 지역 + 지도 가운데', /^map\/\?m=reg&ri=jr&rg=11680&lng=[\d.]+&lat=[\d.]+&z=12$/.test(C.hrefOf(it('mapjr'), R0, geo)), C.hrefOf(it('mapjr'), R0, geo));
check('지도 항목: 지역 없으면 지도 전체', C.hrefOf(it('mapjr'), null, geo) === 'map/?m=reg&ri=jr');
check('지역이 필요한 바로가기: 지역 없으면 빈 값(누르면 지역 고르기)', C.hrefOf(it('landtr'), null, geo) === '' && C.hrefOf(it('landtr'), R0, geo) === 'trades/?k=land&g=11680&gu=' + encodeURIComponent('강남구'));
check('지역 바로가기: 전월세·원룸·상가', C.hrefOf(it('jeonse'), R0) === 'jeonse/?k=a&g=11680' && C.hrefOf(it('oneroom'), R0) === 'oneroom/?g=11680' && C.hrefOf(it('commlist'), R0) === 'comm/11680/');
check('trades 종류 코드가 실거래 목록 화면 KINDS 에 있음', (() => { const TL = require('../assets/trade-list.js'); return C.ITEMS.filter(i => /^trades\//.test(i.gog || '')).every(i => TL.KINDS[/k=([a-z]+)/.exec(i.gog)[1]]); })());
check('바로 보기 항목은 주소 대신 화면 안에서', C.hrefOf(it('hh'), R0) === '');

/* ② 기준일 */
const F = {
  ss: { trades: { items: [{ k: 'apt_trade', from: '2006-01', updated: '2026-12-24T10:16+09:00' }] } },
  rs: { dataTo: '202611', src: { uns: { ym: '202610' }, sup: { at: '2026-12-24' }, out: { ym: '202610' }, dev: { at: '2026-12-24' } } },
  more: { src: { hh: { ym: '202611' }, vac: { y: '2025' }, jacc: { at: '20260831' }, bp: { ym: '202610' } }, sd: { 서울: { bp: [1, 2, '202609'] }, 경기: { bp: [1, 2, '202610'] } } },
  wide: { cci: { a: [['202609', 1], ['202610', 2]] }, src: { kicox: { file: '26-2 산업단지현황조사_2026년 2분기_작업완(공표용).xlsx' } } },
  wk: { weeks: [{ from: '2026-12-14', to: '2026-12-20', status: 'prov' }] }, temp: { lm: '202611' }, cy: { updated: '2026-12-24', scores: { fromD: '20231025', toD: '20261203' } },
  loan: { masof: '2026-12-24' }, onbid: { from: '20261223', to: '20270221' }, dev: { asof: '2026-12-24' }, brief: { date: '2026-12-24' }
};
const D = k => C.dateOf(k, F);
check('실거래: 시작 달 ~ 실제 받은 날 신고분', D('tr:apt_trade') === '2006년 1월 ~ 2026년 12월 24일 신고분', D('tr:apt_trade'));
check('가격 지도: 계약 달까지', D('rs:price') === '2026년 11월 계약까지');
check('미분양·입주 예정·정비사업', D('rs:uns') === '2026년 10월 기준' && D('rs:sup') === '2026년 12월 24일 공고까지' && D('rs:dev') === '2026년 12월 24일 기준');
check('세대·빈집·전세보증 사고', D('more:hh') === '2026년 11월 기준' && D('more:vac') === '2025년 조사 기준' && D('more:jacc') === '2026년 8월 31일 공표', [D('more:hh'), D('more:vac'), D('more:jacc')]);
check('분양가: 시·도마다 달이 다르면 그렇게 적고 가장 최근 달', D('more:bp') === '시·도마다 다름 · 최근 2026년 10월 기준', D('more:bp'));
check('공사비지수·산업단지', D('wide:cci') === '2026년 10월 기준' && D('wide:kicox') === '2026년 2분기 기준');
check('주간·온도·청약·금리·공매·개발·흐름', D('weekly') === '2026년 12월 14일 ~ 2026년 12월 20일 계약(잠정)' && D('temp') === '2026년 11월 계약까지' && D('cys') === '2023년 10월 25일 ~ 2026년 12월 3일 청약 결과'
  && D('cyn') === '2026년 12월 24일 공고까지' && D('loan') === '2026년 12월 24일 공시 기준' && D('onbid') === '2026년 12월 23일 ~ 2027년 2월 21일 입찰 공고' && D('devmap') === '2026년 12월 24일 확인' && D('brief') === '2026년 12월 24일 신고분까지');
check('자료가 없으면 지어내지 않음(빈 글)', C.dateOf('tr:land_trade', F) === '' && C.dateOf('more:age', F) === '' && C.dateOf('rs:price', {}) === '' && C.dateOf('nope', F) === '');
check('달 단위 표기만 쓰지 않음(실거래는 날짜까지)', /\d+일/.test(D('tr:apt_trade')));

/* ③ 같은 함수 — 결과 모양(숫자는 도구 값 그대로) */
const rStat = { ok: true, value: { nums: [{ k: '1·2인 세대 비중', v: '60.8%', s: '서울 평균 68.6%' }, { k: '1인 세대', v: '39.9%' }] }, asOf: '2026년 11월 기준', src: [{ t: '행정안전부', url: 'https://www.data.go.kr/x' }] };
const m1 = C.model(rStat);
check('숫자 칸 = 도구 nums 그대로', JSON.stringify(m1.nums) === JSON.stringify([{ k: '1·2인 세대 비중', v: '60.8%', s: '서울 평균 68.6%' }, { k: '1인 세대', v: '39.9%', s: '' }]));
check('기준·출처 그대로', m1.asOf === '2026년 11월 기준' && m1.src[0].url === 'https://www.data.go.kr/x');
const mL = C.model({ ok: true, value: { head: 'h', rows: ['매매 중간값 — 2억 7,700만 원 — 908건', '단순 수익률(연, 같은 건물 짝) — 4.6% — 짝 107곳'] }, basis: ['b'] });
check('전세가율·수익률 줄 → 숫자 칸(글 그대로 나눔)', mL.nums.length === 2 && mL.nums[1].v === '4.6%' && mL.nums[0].s === '908건' && !mL.rows.length);
const mC = C.model({ ok: true, value: { rone: [{ area: '서울 › 강남', items: [{ type: '소규모상가', metric: '공실률', value: '4.0%', at: '2026년 3분기' }] }] }, basis: ['x'] });
check('상권 표 = 도구 rone 그대로', mC.table.rows[0].join('|') === '서울 › 강남|소규모상가|공실률|4.0%|2026년 3분기');
check('실패 결과 → 그리지 않음 + 쉬운 이유', C.model({ ok: false, why: 'nodata' }) === null && /자료가 아직 없거나/.test(C.whyText({ ok: false, why: 'nodata' })) && C.whyText({ ok: false, value: { msg: '이 지역은 없어요' } }) === '이 지역은 없어요');
check('외부 주소는 https 만', C.model({ ok: true, value: { head: 'h' }, src: [{ t: 'a', url: 'javascript:alert(1)' }] }).src[0].url === '');
check('자세한 화면 주소는 사이트 안 경로만', C.model({ ok: true, value: { head: 'h' }, screen: 'https://evil.example/' }).screen === '' && C.model({ ok: true, value: { head: 'h' }, screen: 'oneroom/?g=11680' }).screen === 'oneroom/?g=11680');

/* 화면 파일 */
const html = read('stats/index.html'), hub = read('assets/stats-hub.js'), css = read('assets/stats-hub.css');
check('통계 화면에 통계 모음 자리·스크립트·색', /id="statsHub"/.test(html) && /stats-catalog\.js\?v=\d+/.test(html) && /stats-hub\.js\?v=\d+/.test(html) && /stats-hub\.css\?v=\d+/.test(html));
check('진한 민트 체계(#087F60·#096F55·#E5F5EF·#B8DDD0), 보라색 없음', /#087F60/.test(css) && /#096F55/.test(css) && /#E5F5EF/.test(css) && /#B8DDD0/.test(css) && !/#4338ca|#6658dc|#5144cf|#eeecff/i.test(css));
const toolJs = (/TOOL_JS = \[([\s\S]*?)\]/.exec(hub) || [])[1] || '';
const files = (toolJs.match(/'([^']+)'/g) || []).map(s => s.slice(1, -1).split('?')[0]);
check('바로 보기 계산 모듈 파일이 모두 있음', files.length >= 10 && files.every(fl => fs.existsSync(path.join(ROOT, 'assets', fl))), files.filter(fl => !fs.existsSync(path.join(ROOT, 'assets', fl))));
check('assistant-tools.js 는 등록 모듈(asst-tool-market) 다음에', files.indexOf('assistant-tools.js') > files.indexOf('asst-tool-market.js'));
const asstV = {}; (read('assistant/index.html').match(/assets\/[a-z0-9-]+\.js\?v=\d+/g) || []).forEach(s => { const m = /assets\/([a-z0-9-]+\.js)\?v=(\d+)/.exec(s); asstV[m[1]] = m[2]; });
const diffV = (toolJs.match(/'([^']+)'/g) || []).map(s => s.slice(1, -1)).filter(s => { const [fl, v] = s.split('?v='); return asstV[fl] && asstV[fl] !== v; });
if (diffV.length) console.log('  알림(실패 아님): 비서 화면과 ?v= 가 다른 계산 모듈 — 같은 값으로 맞추면 휴대폰 캐시를 함께 써요:', diffV.join(', '));
check('찾는 말은 밖으로 보내지 않음(fetch·주소에 q 없음)', !/fetch\([^)]*S\.q|set\('q'/.test(hub));
const sw = read('sw.js');
check('서비스 워커가 새 파일을 미리 받음', ['stats-catalog.js', 'stats-hub.js', 'stats-hub.css', 'stats-env.js'].every(fl => new RegExp("'\\./assets/" + fl.replace('.', '\\.') + "\\?v=\\d+'").test(sw)));
check('전체 기능 맨 위 통계 모음 큰 칸', /class="avalue astats" href="\.\.\/stats\/"/.test(read('all/index.html')));
check('홈 자료 계기판 아래 통계 모두 보기', /h2-dmore[^\n]*stats\//.test(read('assets/home2.js')));
/* PC 옆 메뉴 '통계' — 대표 12/25 07:43 '통계 메뉴 넣어' 승인 */
check('PC 옆 메뉴 통계(휴대폰 아래 탭은 5칸 그대로)', /jt-pc/.test(read('assets/tabbar.js')) && /\.jtab a\.jt-pc\{display:none\}@media\(min-width:1024px\)/.test(read('assets/tabbar.js')));

/* 같은 함수(고정 자료로 실제 실행): 동네 구성 통계 — 화면 모양 숫자 = 도구 숫자 */
(async () => {
  try {
    const fx = JSON.parse(read('tools/fixtures/region-more.json'));
    RS.setFetch(async () => fx);
    const ix = { sgg: { 11110: { sido: '서울특별시', name: '종로구' } }, sido: [{ name: '서울특별시', short: '서울', id: 's00' }], months: [], updated: '2026-12-24' };
    const E = await ENV.make({ json: async u => /index\.json$/.test(u) ? ix : null }).ready();
    for (const v of ['hh', 'vac', 'age', 'com', 'jacc']) {
      const call = C.callOf(v, { code: '11110', gn: '종로구', sdn: '서울특별시', sds: '서울' });
      const raw = await T.run(call, E), m = C.model(raw);
      if (!raw.ok) { check('고정 자료 ' + v + ' 실행', false, raw.why); continue; }
      check('같은 함수 ' + v + ': 화면 숫자 = AI 도구 숫자', JSON.stringify(m.nums.map(n => [n.k, n.v])) === JSON.stringify((raw.value.nums || []).filter(n => n && n.k && n.v != null).map(n => [n.k, String(n.v)])));
    }
  } catch (e) { check('고정 자료 실행', false, e.message); }
  if (process.argv.includes('--real')) {
    const J = async u => { const r = await fetch(u); return r.ok ? r.json() : null; };
    RS.setFetch(async () => J(ENV.DATA + 'region/more.json'));
    const E = await ENV.make({ json: J }).ready();
    const codes = ['11680', '41111', '27200', '36110', '50110', '47130', '26350', '43113', '12150', '41135', '51110'];
    let nOk = 0, nNo = 0;
    for (const code of codes) {
      const g = E.ix.sgg[code]; if (!g) { check('지역 ' + code, false); continue; }
      const sd = E.sidoList.find(s => s.name === g.sido) || {}, r = { code, gn: g.name, sdn: g.sido, sds: sd.short || '' };
      for (const i of views) {
        const raw = await T.run(C.callOf(i.v, r), E), m = C.model(raw);
        if (raw.ok) { nOk++; check(`실제 ${g.name} ${i.id}: 결과를 그림`, !!m, raw.why); if (m && raw.value.nums) check(`실제 ${g.name} ${i.id}: 숫자 그대로`, m.nums.slice(0, (raw.value.nums || []).length).every((n, k) => n.v === String(raw.value.nums[k].v))); }
        else { nNo++; check(`실제 ${g.name} ${i.id}: 못 낸 이유를 쉬운 말로`, C.whyText(raw).length > 5); }
      }
    }
    console.log(`  실제 자료: 결과 ${nOk}건 · 자료 없음 ${nNo}건(지역에 자료가 없는 경우 — 이유 문구로 안내)`);
  }
  console.log(`stats-hub-test: ${pass} 통과, ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
