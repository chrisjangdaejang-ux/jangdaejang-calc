/* 브이월드 브라우저 직접 조회 시험(대표 12/26 09:18) — node tools/vw-direct-test.js. 실제 외부 서버에 접속하지 않음(가상 응답·가상 지번만).
   ① 사용자 브라우저가 JSONP 로 토지특성·공시지가·토지이용계획 → 새 서버(/vw/land)와 같은 모양
   ② 조회 순서: 브라우저 직접 → 실패하면 새 서버 → 둘 다 없으면 칸 숨김(공시지가 줄 없음)
   ③ 필지 경계: 브라우저 직접 → 새 서버 /vw/bound
   ④ 등록 주소 표기 오류면 한 번만 다른 표기(https://)로
   ⑤ 실제 화면처럼(window·document·script) — callback 이름·뒷정리·키는 메모리에만·구글 서버에는 action=vwKey 만(지번·PNU 안 보냄)
   ⑥ 구글 서버 action=vwKey(스크립트 속성 VWORLD_KEY → 화면) · 저장소에 키 없음 */
'use strict';
const fs = require('fs'), path = require('path');
let fail = 0, n = 0;
const check = (name, ok, got) => { n++; if (!ok) { fail++; console.log('실패:', name, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const AP = require('../assets/asst-parcel.js'), P = require('../assets/prop-core.js');
const PN = '9999910100100120003', KEY = 'ABCDEF12-3456-7890-ABCD-EF1234567890';
const NED = {
  getLandCharacteristics: { landCharacteristicss: { field: [{ stdrYear: '2025', lndpclAr: '330.5', lndcgrCodeNm: '대', prposArea1Nm: '제2종일반주거지역', ladUseSittnNm: '상업용', tpgrphHgCodeNm: '평지', tpgrphFrmCodeNm: '세로장방', roadSideCodeNm: '세로한면(가)', pblntfPclnd: '5000000' },
    { stdrYear: '2026', lndpclAr: '330.5', lndcgrCodeNm: '대', prposArea1Nm: '제2종일반주거지역', ladUseSittnNm: '상업용', tpgrphHgCodeNm: '평지', tpgrphFrmCodeNm: '세로장방', roadSideCodeNm: '세로한면(가)', pblntfPclnd: '5300000' }], totalCount: '2' } },
  getIndvdLandPriceAttr: { indvdLandPrices: { field: [{ stdrYear: '2024', pblntfPclnd: '4800000' }, { stdrYear: '2025', pblntfPclnd: '5000000' }, { stdrYear: '2026', pblntfPclnd: '5300000' }], totalCount: '3' } },
  getLandUseAttr: { landUses: { field: [{ prposAreaDstrcCodeNm: '제2종일반주거지역', cnflcAtNm: '포함' }, { prposAreaDstrcCodeNm: '가축사육제한구역', cnflcAtNm: '포함' }, { prposAreaDstrcCodeNm: '제2종일반주거지역', cnflcAtNm: '포함' }] } } };
const BOUND = { response: { status: 'OK', result: { featureCollection: { features: [{ geometry: { type: 'MultiPolygon', coordinates: [[[[127.1000001, 37.5], [127.1001, 37.5], [127.1001, 37.5001], [127.1000001, 37.5]]]] } }] } } } };
const fake = (seen, mode) => async url => {
  seen.push(url);
  if (mode === 'abroad') return null;                               // 해외·차단 — 응답 없음
  const dom = decodeURIComponent((/[?&]domain=([^&]+)/.exec(url) || [])[1] || '');
  if (mode === 'domerr' && !/^https:\/\//.test(dom)) return { response: { status: 'ERROR', error: { code: 'INCORRECT_KEY', text: '등록되지 않은 도메인' } } };
  if (/req\/data/.test(url)) return BOUND;
  const op = (/ned\/data\/(\w+)/.exec(url) || [])[1]; return NED[op] || null;
};

(async () => {
  /* ① */
  { const seen = [], E = { vwKey: async () => ({ key: KEY, dom: 'chrisjangdaejang-ux.github.io' }), jsonp: fake(seen) };
    const v = await AP.vwLandDirect(PN, E);
    check('① 토지특성(최근 연도)', v && v.ok && v.via === 'browser' && v.feat.year === '2026' && v.feat.area === 330.5 && v.feat.jimok === '대' && v.feat.zone === '제2종일반주거지역' && v.feat.road === '세로한면(가)', v);
    check('① 공시지가 연도별', v && JSON.stringify(v.price) === JSON.stringify([['2024', 4800000], ['2025', 5000000], ['2026', 5300000]]), v && v.price);
    check('① 토지이용계획(이름 겹침 하나로)', v && v.rules.length === 2 && v.rules[1][0] === '가축사육제한구역', v && v.rules);
    check('① 세 가지를 한 번씩(ned/data)', seen.length === 3 && seen.every(u => /^https:\/\/api\.vworld\.kr\/ned\/data\/(getLandCharacteristics|getIndvdLandPriceAttr|getLandUseAttr)\?/.test(u) && u.indexOf('pnu=' + PN) > 0 && /format=json/.test(u) && /domain=chrisjangdaejang-ux\.github\.io/.test(u) && u.indexOf('key=' + KEY) > 0), seen);
    check('① 키 없으면(서버 vwKey 실패) 묻지 않음', (await AP.vwLandDirect(PN, { vwKey: async () => null, jsonp: async () => { throw new Error('asked'); } })) === null); }

  /* ② build 조회 순서 */
  const base = { ok: true, label: '가상시 가상구 가상동 12-3', emd: '가상동', sgg: '99999', pnu: PN, bx: { n: 1, main: { use: '제2종근린생활시설', area: 300, year: 1999, floors: 4, plat: 330.5 }, tot: 300, plat: 330.5 } };
  const E0 = { today: '2026-12-26', parcelTx: async () => [], landAddrFull: async () => JSON.parse(JSON.stringify(base)) };
  { let wk = 0; const B = await AP.build('가상시 가상구 가상동 12-3 시세', Object.assign({}, E0, { vwKey: async () => ({ key: KEY, dom: 'chrisjangdaejang-ux.github.io' }), jsonp: fake([]), vwLand: async () => { wk++; return null; } }));
    check('② 브라우저 직접이 되면 새 서버를 부르지 않음', B && B.j && B.j.vwVia === 'browser' && B.j.price.length === 3 && wk === 0, B && B.j);
    const T = B && B.msgs && B.msgs[0].hy.tradeTables && B.msgs[0].hy.tradeTables[0];
    check('② 화면 표에 공시지가(2026년)·토지이용계획', T && T.rows.some(r => /개별공시지가\(2026년\)/.test(r[0]) && /530만|5,300,000/.test(r[1])) && T.rows.some(r => r[0] === '토지이용계획' && /가축사육제한구역/.test(r[1])), T && T.rows);
    check('② 내 비서 근거(AI 에 넘기는 도구 결과)에도 같은 공시지가', B && B.pre && /5300000|5,300,000|530만/.test(JSON.stringify(B.pre.r)), B && B.pre); }
  { const seen = [], B = await AP.build('가상시 가상구 가상동 12-3 시세', Object.assign({}, E0, { vwKey: async () => ({ key: KEY, dom: 'chrisjangdaejang-ux.github.io' }), jsonp: fake(seen, 'abroad'),
      vwLand: async () => ({ ok: true, colo: 'ICN', price: [['2026', 5300000]], feat: { year: '2026', area: 330.5, jimok: '대', zone: '제2종일반주거지역' } }) }));
    check('② 브라우저가 막히면(해외) 새 서버 경로로', B && B.j && B.j.vwVia === 'ICN' && B.j.price[0][1] === 5300000 && seen.length === 3, B && B.j); }
  { const E1 = Object.assign({}, E0, { vwKey: async () => ({ key: KEY, dom: 'x' }), jsonp: async () => null, vwLand: async () => ({ ok: false, why: 'blocked' }) });
    const B = await AP.build('가상시 가상구 가상동 12-3 시세', E1), o = await P.get('가상시 가상구 가상동 12-3', E1);
    check('② 둘 다 없으면 상세의 공시지가·토지이용계획·토지 칸이 비어 숨김', o && o.ok && o.lp.length === 0 && o.rules.length === 0 && !o.land, o && { lp: o.lp, rules: o.rules, land: o.land });
    check('② 둘 다 없어도 나머지(건물 정보)는 그대로', B && B.msgs && o.bld && o.bld.area === 300); }
  { const o = await P.get('가상시 가상구 가상동 12-3', Object.assign({}, E0, { vwKey: async () => ({ key: KEY, dom: 'chrisjangdaejang-ux.github.io' }), jsonp: fake([]) }));
    check('② 필지 상세(prop-core)도 같은 값 — 공시지가 3개 연도·토지 칸', o && o.lp.length === 3 && o.land && o.land.jimok === '대' && o.rules.length === 2, o && { lp: o.lp, land: o.land });
    const bf = P.brief(o); check('② 상세 → AI 짧은 근거에 공시지가(지번 없이)', bf && bf.공시지가.length === 3 && !/12-3/.test(JSON.stringify(bf)), bf); }

  /* ③ 필지 경계 */
  { const seen = [], E = { vwKey: async () => ({ key: KEY, dom: 'chrisjangdaejang-ux.github.io' }), jsonp: fake(seen), vwBound: async () => ({ ok: true, ring: [[[0, 0]]], via: 'wk' }) };
    const r = await P.bound(PN, E);
    check('③ 경계: 브라우저 직접(LP_PA_CBND_BUBUN, 소수 여섯째 자리)', r && r.ok && r.via === 'browser' && r.ring[0].length === 4 && r.ring[0][0][0] === 127.1 && /req\/data\?service=data&request=GetFeature&version=2\.0&data=LP_PA_CBND_BUBUN/.test(seen[0]) && /attrFilter=pnu%3A%3D%3A9999910100100120003/.test(seen[0]), { r, seen });
    const r2 = await P.bound(PN, Object.assign({}, E, { jsonp: fake([], 'abroad') }));
    check('③ 경계: 브라우저가 막히면 새 서버 /vw/bound', r2 && r2.via === 'wk', r2);
    check('③ 경계: 잘못된 번호는 묻지 않음', (await P.bound('123', E)) === null); }

  /* ④ 등록 주소 표기 */
  { const seen = [], K = { key: KEY, dom: 'chrisjangdaejang-ux.github.io' }, E = { vwKey: async () => K, jsonp: fake(seen, 'domerr') };
    const v = await AP.vwLandDirect(PN, E);
    check('④ 등록 주소 오류면 https:// 표기로 한 번 더', v && v.ok && seen.length === 6 && /domain=https%3A%2F%2Fchrisjangdaejang-ux\.github\.io/.test(seen[5]), seen);
    check('④ 맞은 표기는 이 탭 동안 기억', K.dom === 'https://chrisjangdaejang-ux.github.io');
    const seen2 = [], v2 = await AP.vwLandDirect(PN, { vwKey: async () => ({ key: KEY, dom: 'x' }), jsonp: fake(seen2) });
    check('④ 정상 응답이면 다시 묻지 않음', v2 && v2.ok && seen2.length === 3); }

  /* ⑤ 실제 화면처럼(JSONP 스크립트) */
  { const fetched = [], scripts = [], store = [];
    const win = { JDJ_AGENTS: { api: 'https://gas.test/exec' } };
    const doc = { createElement: () => ({}), head: { appendChild(s) { scripts.push(s); s.parentNode = { removeChild: () => { s.removed = 1; } };
      const cb = (/[?&]callback=([^&]+)/.exec(s.src) || [])[1], op = (/ned\/data\/(\w+)/.exec(s.src) || [])[1];
      setTimeout(() => { if (/req\/data/.test(s.src)) win[cb](BOUND); else if (op && NED[op]) win[cb](NED[op]); else if (s.onerror) s.onerror(); }, 5); } } };
    const keep = ['window', 'document', 'fetch', 'localStorage', 'sessionStorage'], save = {}; keep.forEach(k => { save[k] = Object.getOwnPropertyDescriptor(global, k); });
    const def = (k, v) => Object.defineProperty(global, k, { value: v, configurable: true, writable: true });
    def('window', win); def('document', doc); def('fetch', async u => { fetched.push(u); return { ok: true, json: async () => ({ ok: true, key: KEY, domain: 'chrisjangdaejang-ux.github.io' }) }; });
    const st = { setItem: (k, v) => store.push([k, v]), getItem: () => null }; def('localStorage', st); def('sessionStorage', st);
    const src = fs.readFileSync(path.join(__dirname, '../assets/asst-parcel.js'), 'utf8');
    win.document = doc; new Function('window', 'module', 'require', src)(win, undefined, undefined);
    const A2 = win.JDJ_APARCEL;
    const v = await A2.vwLandDirect(PN), v2 = await A2.vwLandDirect(PN), bd = await A2.vwBoundDirect(PN);
    check('⑤ 화면: JSONP 로 받은 값', v && v.ok && v.price.length === 3 && v2 && v2.ok && bd && bd.ok, { v, bd });
    check('⑤ 화면: 구글 서버에는 action=vwKey 한 번만(지번·PNU 안 보냄)', fetched.length === 1 && fetched[0] === 'https://gas.test/exec?action=vwKey', fetched);
    check('⑤ 화면: callback 붙이고 응답 뒤 스크립트·함수 정리', scripts.length === 7 && scripts.every(s => /&callback=__jdjVw[0-9a-z]+$/.test(s.src) && s.removed) && !Object.keys(win).some(k => /^__jdjVw/.test(k) && typeof win[k] === 'function'), scripts.map(s => String(s.src).slice(0, 60)));
    check('⑤ 화면: 키를 저장소(localStorage·sessionStorage)에 두지 않음', store.length === 0, store);
    doc.head.appendChild = s => { scripts.push(s); s.parentNode = { removeChild: () => {} }; setTimeout(() => s.onerror && s.onerror(), 5); };
    const v3 = await A2.vwLandDirect('9999910100100990000');
    check('⑤ 화면: 브이월드가 막히면 null(다음 경로로)', v3 === null, v3);
    keep.forEach(k => { if (save[k]) Object.defineProperty(global, k, save[k]); else delete global[k]; }); }

  /* ⑥ 구글 서버 action=vwKey · 저장소에 키 없음 */
  { const H = require('./gs-harness'), E = H({ cache: true, fetch: () => null });
    const get = p => { const r = E.get(p); return JSON.parse(r.s || r.getContent()); };
    check('⑥ 서버: 키가 없으면 nokey', get({ action: 'vwKey' }).why === 'nokey');
    E.props.VWORLD_KEY = KEY;
    const k = get({ action: 'vwKey' });
    check('⑥ 서버: 스크립트 속성 키·등록 주소(github.io)', k.ok && k.key === KEY && k.domain === 'chrisjangdaejang-ux.github.io', k);
    E.props.VWORLD_DOMAIN = 'zipyebo.example'; check('⑥ 서버: VWORLD_DOMAIN 속성이 있으면 그 값', get({ action: 'vwKey' }).domain === 'zipyebo.example'); }
  { const files = ['assets/asst-parcel.js', 'assets/prop-core.js', 'tools/agent-backend.gs', 'worker/src/index.js', 'parcel/index.html', 'map/index.html'];
    const bad = files.filter(f => (fs.readFileSync(path.join(__dirname, '..', f), 'utf8').match(/['"=][0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}['"&]/ig) || []).some(m => !/^.0{8}-0{4}-0{4}-0{4}-0{12}.$/.test(m)));   // 모두 0 인 빈 번호(시험용)는 제외
    check('⑥ 사이트·서버 코드에 브이월드 키 모양(UUID) 글자 없음', bad.length === 0, bad); }

  console.log(fail ? `실패 ${fail}/${n}` : `vw-direct: 통과 ${n}/${n}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
