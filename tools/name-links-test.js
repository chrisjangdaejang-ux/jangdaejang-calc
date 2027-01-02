/* 나열된 부동산 이름 → 그 부동산 상세 화면(대표 2027-01-02 09:15 · engine #176)
   ① 종류마다 도착 주소 ② 대표 캡처의 제주 아파트 순위표부터, 순위·찾기 도구의 표 줄마다 주소 ③ AI 가 다시 그린 표·목록은 도구 줄과 정확히 하나일 때만 ④ 새 표가 연결 없이 추가되면 실패(소스 검사)
   node tools/name-links-test.js — 바깥 호출 없음 */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), A = f => require(path.join(ROOT, 'assets', f));
const PL = A('place-link.js'), AT = A('assistant-tools.js'), V = A('answer-render.js'), NR = A('asst-nonres.js'), SC = A('answer-schema.js');
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패 ' + n, d !== undefined ? JSON.stringify(d).slice(0, 500) : ''); } };
const de = x => decodeURIComponent(String(x || '')), e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* ① 종류 × 지번 공개·가림 */
const base = { g: '50110', gu: '제주시', d: '노형동' };
[[{ k: 'apt', j: '4', n: '노형이편한세상', b: '84㎡대', a: 84.96 }, /^mine\/\?d=50110\|노형동\|4\|노형이편한세상&b=84㎡대&a=84\.96/], [{ k: 'offi', j: '12-3', n: '가나' }, /^mine\/\?t=o&og=50110&ob=노형동\|12-3/], [{ k: 'offi', j: '', n: '가나' }, /ob=노형동\|#가나/],
  [{ k: 'villa', j: '5', n: '나빌라' }, /^mine\/\?t=v&vg=50110&vb=노형동\|5\|나빌라/], [{ k: 'house', j: '12' }, /^parcel\/$/], [{ k: 'bldg', j: '12-3' }, /^parcel\/$/], [{ k: 'land', j: '산 12' }, /^parcel\/$/], [{ k: 'presale', n: '새단지' }, /^trades\/\?k=presale.*n=새단지/],
  [{ k: 'cy', id: '2026000621' }, /^bunyang\/\?no=2026000621/], [{ k: 'zone', id: '11170한강맨션아파트' }, /^villa\/z\/11170한강맨션아파트\//]].forEach(([p, rx]) => { const l = PL.linkOf(Object.assign({}, base, p)); t(`도착 주소 ${p.k} ${p.j || ''}`, rx.test(de(l.href)), de(l.href)); });
{ const l = PL.linkOf(Object.assign({}, base, { k: 'comm', j: '12-1' })); t('구분상가(지번 공개): 주소창에 지번을 남기지 않음', l.href === 'parcel/' && l.paddr === '제주시 노형동 12-1', l); }
for (const [k, d] of [['villa'], ['house'], ['bldg'], ['indu', '구좌읍 한동리'], ['land'], ['comm']]) { const l = PL.linkOf(Object.assign({}, base, { k, j: '1**' }, d ? { d } : {})); t(`가린 지번 ${k}: 이름은 잇지 않고 까닭 · 동네 거래는 따로`, !l.href && l.why === '지번 비공개' && de(l.area).indexOf(`trades/?k=${k}&g=50110&gu=제주시&d=${d || '노형동'}`) === 0, l); }
t('동네 평균 땅값은 한 곳이 아니라 잇지 않음', PL.linkOf(Object.assign({}, base, { k: 'land' })).why === '동네 평균' && !PL.linkOf(Object.assign({}, base, { k: 'land' })).href); t('지난 청약 결과는 목록으로 보내지 않음', !PL.linkOf({ k: 'cy', id: '2025000123', past: 1 }).href);
t('기간을 말했으면 동네 거래도 그 기간', /from=20250101&to=20251231/.test(PL.linkOf(Object.assign({}, base, { k: 'house', from: '20250101', to: '20251231' })).area));
{ const T = PL.wire({ ok: true, tbl: { rows: [['제주시 노형동', '9억']] }, places: [Object.assign({ k: 'bldg', j: '1**' }, base)] }).tbl, h = V.body(SC.build({ t: '가', tbl: T }, {}), { esc: e, href: u => '/' + u }); t('화면: 가린 지번 줄에 까닭과 동네 거래 보기', !/hy-tgo/.test(h) && /지번 비공개<\/small>/.test(h) && />동네 거래 보기<\/a>/.test(h) && /특정할 수 없어/.test(h), h); }
t('지역·종류가 없으면 잇지 않음', !PL.linkOf({ k: 'apt', n: '가' }).href && !PL.linkOf(null).href && !PL.linkOf(Object.assign({}, base, { k: 'rent' })).href);
/* ② 도구가 준 표 */
(async () => {
  const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'name-links-jeju.json'), 'utf8')), mo = FX.months, real = FX.units;
  const units = [['50110', '삼화동', '제주삼화사랑으로부영5차', '1'], ['50110', '노형동', '노형이편한세상', '4'], ['50130', '강정동', '강정중흥S클래스', '7'], ['50130', '서호동', '같은이름', '8'], ['50110', '연동', '같은이름', '9']].map(x => { const u = x.slice(0, 3); u[8] = x[3]; return u; });
  const E = { T: {}, M: A('mine-core.js'), today: '2027-01-02', ix: { sido: [{ id: 's15', name: '제주특별자치도', short: '제주' }], sgg: { 50110: { name: '제주시', sido: '제주특별자치도', s: [500] }, 50130: { name: '서귀포시', sido: '제주특별자치도', s: [400] } }, months: mo }, loadSido: async () => real, loadAux: async p => (/^price\/(\d{5})$/.test(p) ? { units: real.filter(u => u[0] === p.slice(6)) } : null), sggList: [], sidoList: [] };
  t('대표 캡처의 단지가 시험 자료에 있음', real.some(u => u[2] === '제주삼화사랑으로부영5차'));
  for (const metric of ['hi', 'pp', 'lo', 'vol']) { const r = await AT.run({ id: 'q', tool: 'region_rank', args: { region: '제주', metric } }, E), T = r.tbl;
    t(`제주 아파트 순위표(${metric}): 모든 줄에 그 단지 주소`, r.ok && T && T.rows.length >= 3 && T.rows.every((x, i) => { const h = de(T.hrefs[i]), p = r.places[i]; return h.indexOf(`mine/?d=${p.g}|${p.d}|${p.j}|${p.n}`) === 0 && String(x[0]).indexOf(p.n) > 0; }), T ? { rows: T.rows, h: (T.hrefs || []).map(de) } : r);
    if (metric === 'hi' && T) { const html = V.body(SC.build({ t: '국토교통부 실거래 기준이에요.', tbl: T, places: PL.compact([r]) }, {}), { esc: e, href: u => '/' + u }); t('화면: 줄마다 누르는 이름', (html.match(/class="hy-tgo"/g) || []).length === T.rows.length, html.slice(0, 600)); } }
  const row = { c: '50110', g: '제주시', d: '노형동', j: '3**', n: '', a: 50 }; for (const k of ['building', 'shop', 'factory', 'land', 'offi', 'villa', 'house']) t(`비주거 순위 줄 → 부동산 또는 까닭 ${k}`, (x => x.href || (x.why && x.area))(PL.linkOf(NR.placeOf(k, Object.assign({}, row, k === 'offi' ? { n: '가' } : {})))));
  for (const s of ['a', 'v', 'o']) t(`전세 순위 줄 ${s}`, /^mine\//.test(PL.linkOf(NR.placeOf('jeonse', Object.assign({}, row, { sub: s, j: '3', n: '가나' }))).href)); t('상권 평균은 부동산이 아니라 잇지 않음', NR.placeOf('rent', row) === null);
  t('줄 수가 안 맞으면 엉뚱한 줄에 잇지 않음', !PL.wire({ ok: true, tbl: { rows: [['가'], ['나']] }, places: [Object.assign({ k: 'apt', n: '가', j: '1' }, base)] }).tbl.hrefs);
  /* ③ AI 가 다시 그린 표·목록 */
  const P = PL.compact([{ ok: true, places: units.map(u => ({ k: 'apt', g: u[0], gu: u[0] === '50110' ? '제주시' : '서귀포시', d: u[1], n: u[2], j: u[8], a: 84.9 })).concat([{ k: 'apt', g: '50110', gu: '제주시', d: '이도동', n: '현대', j: '3' }, { k: 'apt', g: '50110', gu: '제주시', d: '이도동', n: '현대 2차', j: '5' }, { k: 'house', g: '50110', gu: '제주시', d: '오라동', j: '12**' }]) }]), m = s => { const p = PL.match(s, P); return p ? `${p.d} ${p.n || p.j}` : ''; };
  [['1 | **노형이편한세상** | 제주시 노형동 | 9억 원', '노형동 노형이편한세상'], ['노형 이편한세상 | 9억', '노형동 노형이편한세상'], ['같은이름 | 6억', ''], ['같은이름 | 서귀포시 | 6억', '서호동 같은이름'], ['연동 같은이름 | 5억', '연동 같은이름'], ['같은이름 | 대정읍 | 5억', ''], ['노형이편한세상 | 서울 강남구 | 9억', ''], ['노형이편한세상2단지 | 9억', ''], ['새노형이편한세상 | 9억', ''], ['이도동 현대 2차 | 3억', '이도동 현대 2차'], ['이도동 현대 | 3억', '이도동 현대'], ['없는단지 | 3억', ''], ['오라동 12** 단독 | 3억', ''], ['제주시 노형동 | 9억', ''], ['합계 | 9억', '']].forEach(([s, w]) => t(`다시 그린 줄 '${s}'`, m(s) === w, [m(s), w]));
  const md = V.md('| 단지 | 위치 | 값 |\n|---|---|---|\n| **노형이편한세상** | 노형동 | 9억 |\n| 같은이름 | - | 6억 |\n\n1. 강정중흥S클래스(강정동) 7억\n2. 모르는아파트 5억', e, { places: P, href: u => '/' + u });
  t('다시 그린 표·번호 목록: 하나로 맞는 이름만 누름', (md.match(/hy-tgo/g) || []).length === 2 && /노형이편한세상\s›<\/a>/.test(md) && /강정중흥S클래스\s›<\/a>/.test(md) && !/같은이름\s›/.test(md) && /9억/.test(md), md);
  /* 문장 속 이름(AI 본문·비서톡 원고) */
  { const Q = PL.compact([{ ok: true, places: [{ k: 'apt', g: '41115', gu: '팔달구', d: '화서동', n: '가나4단지', j: '1' }, { k: 'apt', g: '11230', gu: '동대문구', d: '이문동', n: '다라마', j: '2' }, { k: 'apt', g: '50110', gu: '제주시', d: '이도동', n: '현대', j: '3' }, { k: 'apt', g: '50110', gu: '제주시', d: '연동', n: '현대', j: '9' }] }]), W = s => de(PL.wrapText(s, Q, e, u => '/' + u)).replace(/<a class="hy-tgo hy-tgi" href="([^"]*)"[^>]*>([^<]*)<\/a>/g, (m, h, x) => `[${x}→${h.split('|')[1]}]`);
    [['화서동 가나4단지는 9억, 이문동 다라마보다 높아요', '화서동 [가나4단지→화서동]는 9억, 이문동 [다라마→이문동]보다 높아요'], ['현대가 비싸요', '현대가 비싸요'], ['연동 현대는 3억', '연동 [현대→연동]는 3억'], ['다라마2차 5억', '다라마2차 5억'], ['<a href="x">다라마</a>', '<a href="x">다라마</a>'], ['새다라마 1억', '새다라마 1억']].forEach(([s, w]) => t(`문장 속 이름 '${s}'`, W(s) === w, W(s))); }
  t('places 가 없으면 예전과 같은 글', V.md('| 가 | 나 |\n|---|---|\n| 1 | 2 |', e) === V.md('| 가 | 나 |\n|---|---|\n| 1 | 2 |', e, { places: [] }));
  /* ④ 새 표가 연결 없이 추가되면 실패 — 부동산을 나열하지 않는 표만 까닭과 함께 예외 */
  const ALLOW = { 'assistant-tools.js': [/항목|월|규칙|구·군/, ''], 'asst-cy-notices.js': [/주변 지난 청약 결과/, '지난 공고 당첨 결과 — 단지별 화면 없음'], 'asst-tool-comm.js': [/최근 호실 거래|최근 거래/, '건물 하나의 호실 거래'], 'asst-tool-cy.js': [/./, '규칙 표'], 'asst-tool-build.js': [/./, '건축비 표'], 'asst-parcel.js': [/./, '필지 하나의 추정표'], 'asst-card.js': [/./, '단지 하나의 기간별 값'], 'asst-tool-costs.js': [/./, '비용 계산'], 'asst-view.js': [/./, '기간·비교 표(hhrefs)'], 'assistant-v2.js': [/./, '도구 줄로 만든 계산 비교'], 'asst-data-tools.js': [/./, '지역·시기 통계'] };
  const seen = []; for (const f of fs.readdirSync(path.join(ROOT, 'assets')).filter(x => /^(assistant-tools|assistant-v2|asst-).*\.js$/.test(x))) { const s = fs.readFileSync(path.join(ROOT, 'assets', f), 'utf8'), rx = /tbl(?::|\s*=)\s*\{\s*cap/g; let x; while ((x = rx.exec(s))) { const a = s.slice(Math.max(0, x.index - 2600), x.index + 2600), linked = /places\s*:|hrefs\s*:/.test(a), al = ALLOW[f]; seen.push(f); t(`표에 연결 정보가 있음: ${f} ${s.slice(0, x.index).split('\n').length}행`, linked || (al && al[0].test(s.slice(x.index, x.index + 400))), s.slice(x.index, x.index + 140)); } }
  t('검사한 표가 20개 이상', seen.length >= 20, seen.length);
  const page = fs.readFileSync(path.join(ROOT, 'assistant', 'index.html'), 'utf8'); t('비서 화면이 연결 모듈을 답 그리기보다 먼저 읽음', page.indexOf('place-link.js') > 0 && page.indexOf('place-link.js') < page.indexOf('answer-render.js'));
  t('누르기 충분한 크기·밑줄·키보드 표시', /\.hy-tgo\{[^}]*underline[^}]*padding:11px 0/.test(V.CSS) && /\.hy-tgo:focus-visible/.test(V.CSS));
  console.log(`name-links: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})().catch(x => { console.log('시험 중단', x); process.exitCode = 1; });
