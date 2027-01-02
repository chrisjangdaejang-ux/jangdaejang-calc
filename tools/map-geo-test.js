/* 지도 위치(assets/map-geo.json) 빠짐없이 맞는지 시험 — 실행: node tools/map-geo-test.js [--no-e2e]   (CI 에서는 ①~③만, MG_E2E=1 이면 화면까지)
   왜: 2026-12-19 곡성·신안·울릉·군위 등 20개 군이 map-geo.json 에 없어서 '지도에서 보기'(map/?fg=)가 서울로 열렸어요.
   ① 사이트 화면이 쓰는 시·군·구 코드 전부(법정동코드 assets/bjd.json · 지도 자료 index.json · 동 가운데 점 · 공동주택 좌표 · 단지 페이지 apt/ ·
      지역 안내 region-notes · 규제 이력 reg-zones)가 지도 좌표로 풀리는지 — 지금 코드는 시·군·구 점, 예전 코드는 지금 코드(alias) 또는 시·도 가운데
   ② 모든 시·군·구 점이 한국 안 · 그 시·도 상자 안(지도 파일 상자 + 통계청 SGIS 행정동 상자) · 그 시·군·구 행정동 점 상자 안
   ③ 모르는 코드도 서울로 말없이 가지 않음(rank-core mapUrl → 시·도 가운데)
   ④ 화면: 해남·함평·신안·울릉·군위·곡성·옹진(영흥면) '지도에서 보기' 주소를 390·1280 화면에서 열어 지도 가운데가 그 군 가까이인지(주소에 남는 lat·lng)
      + 예전 코드(46910 신안) · 나뉜 코드(28110 인천 중구 → 인천 가운데) · 없는 코드(99999 → 안내 카드)
   ④는 tools/e2e/server.js(이 저장소 + 공개 데이터 gh-pages 한 판)로 띄워요. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rd = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const GEO = rd('assets/map-geo.json'), REF = rd('tools/map-geo-ref.json'), BJ = rd('assets/bjd.json');
const rows = [];
const check = (name, ok, why) => rows.push({ ok: !!ok, name, why: ok ? '' : why || '' });
const KOR = [124.5, 33.0, 131.0, 38.7];   // 서·남·동·북(백령도~울릉도, 마라도~고성)
const inBox = (p, b, pad) => p[0] >= b[0] - pad && p[0] <= b[2] + pad && p[1] >= b[1] - pad && p[1] <= b[3] + pad;
const nm = c => (GEO.nm && GEO.nm[c]) || c;

/* 지도 화면과 같은 규칙으로 코드 → 자리 (map/index.html focusInit · rank-core mapUrl) */
function resolve(code) {
  const c = (GEO.alias && GEO.alias[code]) || code;
  if (GEO.sgg[c]) return { kind: c === code ? 'sgg' : 'alias', code: c, p: GEO.sgg[c] };
  const id = GEO.sd && GEO.sd[String(code).slice(0, 2)], s = id && GEO.sido[id];
  if (s && s.c) return { kind: 'sido', id, p: s.c };
  return null;
}

/* ---------- ① 사이트가 쓰는 코드 모으기 ---------- */
function siteCodes(ixSgg) {
  const cur = new Set(Object.keys(BJ.g)), from = {};
  const add = (c, src) => { (from[c] = from[c] || new Set()).add(src); };
  Object.keys(BJ.g).forEach(c => add(c, 'bjd'));
  Object.keys(ixSgg || {}).forEach(c => add(c, 'index.json'));
  for (const dir of ['assets/dong', 'assets/xy']) for (const f of fs.readdirSync(path.join(ROOT, dir)).filter(f => /^\d\d\.json$/.test(f))) Object.keys(rd(dir + '/' + f).rows || {}).forEach(k => add(k.split('|')[0], dir));
  if (fs.existsSync(path.join(ROOT, 'apt'))) fs.readdirSync(path.join(ROOT, 'apt')).filter(d => /^\d{5}$/.test(d)).forEach(c => add(c, 'apt/'));
  const PRE = new Set([...Object.keys(BJ.sd), '29', '42', '45', '46']);
  for (const f of ['assets/region-notes.js', 'assets/reg-zones.js']) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of t.matchAll(/['"](\d{5})['"]/g)) if (PRE.has(m[1].slice(0, 2)) && (cur.has(m[1]) || /0$|5$/.test(m[1]))) add(m[1], f.replace('assets/', ''));
  }
  return { cur, from };
}

function staticChecks(ixSgg) {
  const { cur, from } = siteCodes(ixSgg);
  /* 지금 코드: 시·군·구 점이 바로 있어야 함 */
  const missCur = [...cur].filter(c => !GEO.sgg[c]);
  check(`법정동코드 시·군·구 ${cur.size}곳 모두 지도 점 있음`, !missCur.length, '없음: ' + missCur.map(c => c + ' ' + BJ.g[c]).join(', '));
  if (ixSgg) check('지도 자료(index.json) 시·군·구가 모두 법정동코드에 있음', Object.keys(ixSgg).every(c => cur.has(c)), Object.keys(ixSgg).filter(c => !cur.has(c)).join(', '));
  else console.log('참고: 공개 데이터 index.json 을 못 받아 그 목록 대조는 건너뜀(법정동코드·동·좌표·단지 페이지 코드는 대조함)');
  /* 화면이 쓰는 코드 전부 */
  const bad = [], kinds = { sgg: 0, alias: 0, sido: 0 };
  for (const [c, srcs] of Object.entries(from)) {
    const r = resolve(c);
    if (!r) { bad.push(`${c}(${[...srcs].join('·')}) 자리 없음`); continue; }
    kinds[r.kind]++;
    if (cur.has(c) && r.kind !== 'sgg') bad.push(`${c} ${BJ.g[c]} 은 지금 코드인데 시·군·구 점이 없음`);
  }
  check(`화면이 쓰는 코드 ${Object.keys(from).length}개 모두 지도 자리로 풀림(시·군·구 ${kinds.sgg} · 예전 코드 ${kinds.alias} · 시·도 가운데 ${kinds.sido})`, !bad.length, bad.join(' / '));
  /* 예전 코드 → 지금 코드: 이름이 같은지 */
  const OLD = { '46910': '12870', '46720': '12720', '46820': '12790', '46860': '12820', '47720': '27720', '42770': '51770', '45720': '52720', '29110': '12210' };
  for (const [o, n] of Object.entries(OLD)) check(`예전 코드 ${o} → ${n} ${BJ.g[n]}`, GEO.alias[o] === n, '지금: ' + GEO.alias[o]);
  check('나뉜 코드(인천 중구 28110 · 화성 41590)는 한 곳으로 정하지 않고 시·도 가운데', ['28110', '41590'].every(c => !GEO.alias[c] && resolve(c) && resolve(c).kind === 'sido'), JSON.stringify(['28110', '41590'].map(resolve)));
  check('예전 코드가 가리키는 지금 코드는 모두 점이 있음', Object.values(GEO.alias).every(c => GEO.sgg[c] && cur.has(c)), '');
  check('시·도 앞자리 → 지도 시·도 id 16곳', Object.keys(BJ.sd).every(sd => GEO.sd[sd] && GEO.sido[GEO.sd[sd]]), JSON.stringify(GEO.sd));
  check('모든 시·군·구 이름표(nm) 있음', [...cur].every(c => GEO.nm[c] === BJ.g[c]), '');

  /* ---------- ② 점이 제자리에 있는지 ---------- */
  const out = [];
  for (const [c, p] of Object.entries(GEO.sgg)) {
    const why = [];
    if (!(Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]))) { out.push(c + ' 좌표 아님'); continue; }
    if (!inBox(p, KOR, 0)) why.push('한국 밖');
    const id = GEO.sd[c.slice(0, 2)], sb = id && GEO.sido[id] && GEO.sido[id].b;
    if (!sb || !inBox(p, sb, 0)) why.push(`지도 시·도 상자(${id}) 밖`);
    const rs = REF.sido[c.slice(0, 2)];
    if (!rs || !inBox(p, rs, 0.05)) why.push('SGIS 시·도 상자 밖');
    const rg = REF.sgg[c];
    if (!rg || !inBox(p, rg.b, 0.05)) why.push('SGIS 그 시·군·구 행정동 상자 밖');
    if (why.length) out.push(`${c} ${nm(c)} [${p}] ${why.join('·')}`);
  }
  check(`시·군·구 점 ${Object.keys(GEO.sgg).length}곳 모두 한국 안 · 시·도 상자 안 · 그 시·군·구 행정동 상자 안`, !out.length, out.join(' / '));
  const fills = Object.entries(GEO.fill || {});
  check(`채운 점 ${fills.length}곳은 공개 자료 출처(xy=공동주택 좌표 · trade=거래가 가장 많은 읍·면의 행정동 점 · sgis=행정동 점)만`, fills.every(([c, w]) => w === 'xy'
    || (w === 'trade' && GEO.town && REF.emd[c] && JSON.stringify(REF.emd[c][GEO.town[c]]) === JSON.stringify(GEO.sgg[c]))
    || (w === 'sgis' && REF.sgg[c] && JSON.stringify(REF.sgg[c].m) === JSON.stringify(GEO.sgg[c]))), JSON.stringify(fills));
  check('옹진군 = 거래가 가장 많은 읍·면 영흥면(육지와 다리로 이어짐) 행정동 점 — 연평면 아님', GEO.fill['28720'] === 'trade' && GEO.town['28720'] === '영흥면' && JSON.stringify(GEO.sgg['28720']) === JSON.stringify(REF.emd['28720']['영흥면']) && GEO.sgg['28720'][0] > 126.3, JSON.stringify([GEO.fill['28720'], GEO.town && GEO.town['28720'], GEO.sgg['28720']]));
  for (const c of ['12790', '12820', '12870', '47940', '27720', '12720', '28720']) check(`${nm(c)}(${c}) 점 있음`, !!GEO.sgg[c], '');
  check('울릉군은 경북 상자 안(울릉도 130.9°E)', inBox(GEO.sgg['47940'], GEO.sido.s13.b, 0) && GEO.sgg['47940'][0] > 130.7, JSON.stringify(GEO.sgg['47940']));
  check('군위군은 대구(27) 코드 · 대구 상자 안', inBox(GEO.sgg['27720'], GEO.sido.s02.b, 0), '');

  /* ---------- ③ 모르는 코드도 서울로 말없이 가지 않음 ---------- */
  global.window = undefined;
  const R = require('../assets/rank-core.js');
  const u1 = R.mapUrl(GEO, '12870'), u2 = R.mapUrl(GEO, '46910'), u3 = R.mapUrl(GEO, '28110'), u4 = R.mapUrl(GEO, '47940');
  const ll = u => { const q = new URLSearchParams(u.split('?')[1] || ''); return [+q.get('lng'), +q.get('lat'), +q.get('z')]; };
  check('순위 → 지도: 신안군은 신안 점(z13)', JSON.stringify(ll(u1).slice(0, 2).map(v => +v.toFixed(5))) === JSON.stringify(GEO.sgg['12870']) && ll(u1)[2] === 13, u1);
  check('순위 → 지도: 예전 코드 46910 도 신안 점', ll(u2)[0] === ll(u1)[0] && ll(u2)[1] === ll(u1)[1], u2);
  check('순위 → 지도: 나뉜 코드 28110 은 인천 가운데(z10) — 서울 아님', ll(u3)[2] === 10 && Math.abs(ll(u3)[0] - GEO.sido.s03.c[0]) < 1e-4, u3);
  check('순위 → 지도: 울릉군 점', Math.abs(ll(u4)[0] - GEO.sgg['47940'][0]) < 1e-4, u4);
}

/* ---------- ④ 화면 ---------- */
async function e2e() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); }
  const L = require('./e2e/lib'), S = require('./e2e/server');
  /* MG_BASE=운영 주소 → 실제 운영 사이트·실제 카카오맵으로 시험(가짜 서버·지도 대체 없음, 쓰기 동작만 막음 — engine #381 첫 운영 점검 2026-12-20) */
  const PROD = process.env.MG_BASE || '';
  const port = +(process.env.MG_PORT || 8811), srv = PROD ? null : await S.start(port), base = PROD || `http://127.0.0.1:${port}${L.SITE}`;
  console.log('시험 대상: ' + (PROD ? '운영 사이트 ' + PROD : '이 저장소 파일 + 공개 데이터 ' + (S.snapshot().sha || '').slice(0, 12)));
  const ixUrl = PROD ? new URL('/jangdaejang-data/data/index.json', PROD).href : `http://127.0.0.1:${port}/jangdaejang-data/data/index.json`;
  const ix = await fetch(ixUrl).then(r => r.ok ? r.json() : null).catch(() => null);
  staticChecks(ix && ix.sgg);
  const MJ = require('../assets/mapjump.js');
  const browser = await chromium.launch();
  const CASES = [
    { g: '12790', n: '해남군' }, { g: '12820', n: '함평군' }, { g: '12870', n: '신안군' }, { g: '47940', n: '울릉군' }, { g: '27720', n: '군위군' }, { g: '12720', n: '곡성군' }, { g: '28720', n: '옹진군' },
    { g: '46910', n: '신안군', want: '12870', old: 1 },                       // 예전 전라남도 코드
    { g: '28110', n: '인천광역시', sido: 's03' },                             // 나뉜 코드 → 인천 가운데
    { g: '99999', n: '', lost: 1 }                                             // 없는 코드 → 안내 카드
  ];
  const VIEWS = [{ w: 390, h: 844, m: true }, { w: 1280, h: 800, m: false }];
  for (const v of VIEWS) {
    const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.m, hasTouch: v.m, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: v.m ? 2 : 1 });
    if (PROD) await L.prodGuard(ctx); else { await L.blockOutside(ctx); await L.makeMock().install(ctx); }
    for (const K of CASES) {
      const name = `${v.w} ${K.n || K.g} (${K.g})`;
      const p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
      const url = `${base}map/?fk=v&fg=${K.g}&fn=${encodeURIComponent((K.n || '시험 지역') + ' 빌라')}&f=1`;
      await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForFunction(() => /[?&]lat=/.test(location.search), null, { timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(800);
      const st = await p.evaluate(() => { const q = new URLSearchParams(location.search), sh = document.getElementById('sheet');
        return { lat: +q.get('lat'), lng: +q.get('lng'), z: +q.get('z'), sheet: sh && !sh.hidden ? sh.innerText : '', lost: !!document.getElementById('mapLost'), eng: document.documentElement.dataset.mapEngine || '' }; });
      let want = null, tol = 0.05;
      if (K.lost) { check(`${name}: 서울 기본 화면 + '지역 위치를 찾지 못했어요' 안내 카드`, st.lost && /지도 위치 자료가 없어/.test(st.sheet), JSON.stringify(st).slice(0, 200)); await p.close(); continue; }
      if (K.sido) { want = GEO.sido[K.sido].c; tol = 0.3; }
      else want = GEO.sgg[K.want || K.g];
      const d = [Math.abs(st.lng - want[0]), Math.abs(st.lat - want[1])];
      const seoul = Math.abs(st.lat - 37.54) < 0.05 && Math.abs(st.lng - 127.005) < 0.05;
      check(`${name}: 지도 가운데 [${st.lng}, ${st.lat}] z${st.z} ≈ 기대 [${want}] (허용 ${tol}°)`, isFinite(st.lat) && d[0] <= tol && d[1] <= tol && !seoul, `차이 ${d.map(x => x.toFixed(3))} · ${seoul ? '서울로 열림' : ''}`);
      check(`${name}: 카드에 지역 이름`, K.n && st.sheet.includes(K.n), st.sheet.slice(0, 160));
      if (K.sido) check(`${name}: '${K.n} 가운데를 보여 드려요' 안내`, /가운데를 보여 드려요/.test(st.sheet), st.sheet.slice(0, 160));
      check(`${name}: 스크립트 오류 없음`, !errs.length, errs.join(' / '));
      if (PROD) check(`${name}: 실제 카카오 지도로 그림(운영)`, /^kakao/.test(st.eng), '지도 엔진 ' + (st.eng || '없음'));
      await p.close();
    }
    /* 원룸·투룸 화면: 군도 '지도에서 보기' 단추(예전 '지도 연결은 준비 중' 안내 없음) */
    {
      const p = await ctx.newPage();
      await p.goto(`${base}oneroom/?g=12870`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForFunction(() => document.querySelector('#res a.mapj') || /자료가 없|거래가 없/.test((document.getElementById('res') || {}).innerText || ''), null, { timeout: 30000 }).catch(() => {});
      const o = await p.evaluate(() => ({ btn: !!document.querySelector('#res a.mapj'), href: (document.querySelector('#res a.mapj') || {}).href || '', noMap: !!document.getElementById('noMap'), txt: ((document.getElementById('res') || {}).innerText || '').slice(0, 120) }));
      check(`${v.w} 원룸 신안군: 지도 단추 있음 · '준비 중' 안내 없음`, o.btn && !o.noMap && /fg=12870/.test(o.href), JSON.stringify(o));
      await p.close();
    }
    await ctx.close();
  }
  await browser.close(); if (srv) srv.close();
}

(async () => {
  /* 합치기 전 전체 시험(CI)에서는 화면 시험을 건너뛰고 ①~③만(브라우저·바깥 자료) — 직접 실행 또는 MG_E2E=1 이면 화면까지 */
  if (process.argv.includes('--no-e2e') || (process.env.CI && process.env.MG_E2E !== '1')) {
    let ix = null; const f = process.env.MG_INDEX;
    if (f && fs.existsSync(f)) ix = JSON.parse(fs.readFileSync(f, 'utf8'));
    else ix = await fetch('https://raw.githubusercontent.com/chrisjangdaejang-ux/jangdaejang-data/gh-pages/data/index.json', { signal: AbortSignal.timeout(20000) }).then(r => r.ok ? r.json() : null).catch(() => null);
    staticChecks(ix && ix.sgg);
    console.log('화면 시험(④)은 건너뜀 — 직접 실행: node tools/map-geo-test.js');
  } else await e2e();
  /* 월별 시세가 없는 평형(석 달 넘게 거래가 끊김)에서 '월별 시세( 기준)'처럼 빈 날짜를 적지 않음(1/2) — 실제 함수를 그대로 실행 */
  { const H = require('fs').readFileSync(require('path').join(__dirname, '../map/index.html'), 'utf8'), a0 = H.indexOf('const rentAt = '), src = H.slice(a0, H.indexOf('\n', H.indexOf('const atText = ', a0)));
    const f = new Function('ymdK', 'ymL', src + '; return monBit;')(d => d.slice(0, 4) + '.' + d.slice(4, 6) + '.' + d.slice(6), a => String(a).slice(0, 4) + '.' + String(a).slice(4, 6));
    check('월별 시세가 없으면 줄을 내지 않음', f('', '33억') === '' && f('', '') === '' && f('202612', '') === '' && f(undefined, '33억') === '', f('', '33억'));
    check('월별 시세가 있으면 실제 날짜와 금액', /^ · 월별 시세\(2026\.10\.01~12\.31 계약\) 33억$/.test(f('202612', '33억')) && /2026\.12\.20 계약분까지\) 33억$/.test(f('202612', '33억', '20261220')), f('202612', '33억'));
    check('카드의 두 자리 모두 이 함수를 씀 · 대표값을 월별 시세라고 부르지 않음', (H.match(/monBit\(/g) || []).length === 2 && !/M\.ymLabel\(b\.at\)\)\} 기준/.test(H) && /b\.q3 \? \(b\.mprice > 0/.test(H), (H.match(/monBit\(/g) || []).length); }
  /* 단지 위치 규칙(map-core guPlaces) — 이름까지 같은 단지만, 구 밖·자리가 둘인 것은 안 씀(1/2 독립 시험: 3지역 × 8조건) */
  { const C = require('../assets/map-core.js'), H = fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8'), wrong = [], R = (d, n, j, x, y) => [d, n, j, x, y, [['84㎡대', 84, 3, [1000], 1, 35, 1, 1000, [[20261201, 84, 30000]]]]];
    for (const [g, x, y] of [['11680', 127.05, 37.5], ['26350', 129.15, 35.17], ['50110', 126.53, 33.5]]) { const far = g === '50110' ? [127.05, 37.5] : [126.53, 33.5], K0 = (n, j) => `${g}|가동|${j}|${n}`;
      const j = { g, d: [R('가동', '가람', '10', x, y), R('가동', '누리', '10', x + .002, y), R('가동', '두번', '11', x, y), R('가동', '두번', '11', x + .01, y), R('가동', '딴구', '12', ...far), R('가동', '글자', '13', 'bad', 'bad'), R('가동', '빈칸', '14', null, null), R('가동', '나라밖', '15', 999, 999)], nx: [R('가동', '위치없음', '16')] };
      const P = C.guPlaces(j, g, [x, y]), s = { units: [], list: [], byKey: new Map() }; C.mergeGu(s, j, 's', 36, [x, y]); const at = n => { const d = s.list.find(q => q.apt === n); return d ? [d.lng, d.lat] : null; }, eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      if (!eq(P.at[K0('가람', 10)], [x, y]) || !eq(P.at[K0('누리', 10)], [x + .002, y])) wrong.push(g + ' 같은 지번의 두 단지'); if (!eq(at('가람'), [x, y]) || !eq(at('누리'), [x + .002, y])) wrong.push(g + ' 핀: 같은 지번의 두 단지');
      for (const [n, q] of [['두번', 11], ['딴구', 12], ['글자', 13], ['빈칸', 14], ['나라밖', 15], ['없는이름', 10]]) { if (P.at[K0(n, q)]) wrong.push(g + ' 자리 ' + n); if (at(n)) wrong.push(g + ' 핀 ' + n); }
      if (!P.known.has(K0('위치없음', 16)) || P.known.has(K0('없는이름', 10))) wrong.push(g + ' 이름 목록');
      const s2 = { units: [], list: [{ key: K0('누리', 10), code: g, lng: x, lat: y, bands: [] }], byKey: new Map() }; s2.byKey.set(s2.list[0].key, s2.list[0]); C.mergeGu(s2, j, 's', 36, [x, y]); if (!eq([s2.list[0].lng, s2.list[0].lat], [x + .002, y])) wrong.push(g + ' 점수 단지의 지번 자리를 이름 자리로'); }
    check('단지 위치: 이름까지 같은 것만 · 구 밖·두 자리·빈칸은 안 씀(서울·부산·제주)', !wrong.length, wrong.join(', '));
    check('처음 여는 자리와 핀이 같은 규칙을 씀 · 지번만으로 잇지 않음', /C\.guPlaces\(j, g, guCtr\(g\)\)/.test(H) && /C\.mergeGu\(s, G\.j, id, IX\.months\.length, guCtr\(g\)\)/.test(H) && /p = NM\[String\(it\.d\)\] \|\| \(kn \? null : LOT0\[it\.d\]\)/.test(H) && !/!j\.xy/.test(H), ''); }
  const bad = rows.filter(r => !r.ok);
  for (const r of rows) console.log(`${r.ok ? '○' : '✗'} ${r.name}${r.ok ? '' : ' — ' + r.why}`);
console.log(`\n지도 위치 시험: ${rows.length - bad.length}/${rows.length} 통과`);
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
