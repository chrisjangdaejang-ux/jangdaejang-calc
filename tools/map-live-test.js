/* 지도 빈 곳 채우기(assets/map-live.js, 대표 12/28 21:09) — 실행: node tools/map-live-test.js (네트워크·카카오 호출 없음, 모의 응답) */
'use strict';
const fs = require('fs'), path = require('path'), L = require('../assets/map-live.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 400) : ''); } };
const C = { lat: 37.52436, lng: 127.04873 };
const doc = (o) => ({ address: Object.assign({ region_1depth_name: '서울', region_2depth_name: '강남구', region_3depth_name: '청담동', b_code: '1168010400', mountain_yn: 'N', main_address_no: '135', sub_address_no: '9', x: '127.0486', y: '37.5236' }, o) });
const w = { code: '11680', dong: '청담동', jibun: '135-9', sido: '서울특별시', sgg: '강남구', center: C };
check('지번 읽기', JSON.stringify([L.lot('135-9'), L.lot('산10-2'), L.lot(' 7 ')]) === JSON.stringify([{ san: false, m: 135, s: 9 }, { san: true, m: 10, s: 2 }, { san: false, m: 7, s: 0 }]));
check('가린 지번·블록·빈칸은 대상 아님', ['1**', '1*', 'B-3', '', null, '0', '12-3 외'].every(x => L.lot(x) === null && L.keyOf('11680', '청담동', x) === ''));
check('물어볼 주소', L.query(w) === '서울특별시 강남구 청담동 135-9' && L.query({ ...w, jibun: '산10-2' }) === '서울특별시 강남구 청담동 산 10-2');
check('같은 동·같은 지번이면 찍음', JSON.stringify(L.pick([doc()], w)) === JSON.stringify({ lat: 37.5236, lng: 127.0486 }));
check('본번·부번·산·동이 다르면 찍지 않음', [doc({ sub_address_no: '8' }), doc({ main_address_no: '13' }), doc({ sub_address_no: '' }), doc({ mountain_yn: 'Y' }), doc({ region_3depth_name: '논현동' })].every(d => L.pick([d], w) === null));
check('같은 이름 동이라도 다른 지역(멀리)이면 찍지 않음', L.pick([doc({ x: '128.6', y: '35.8' })], w) === null);
check('지번 없는 결과(도로명만)·빈 결과', L.pick([{ road_address: {} }], w) === null && L.pick([], w) === null && L.pick(null, w) === null);
check('서로 떨어진 두 곳이 나오면 단정하지 않음', L.pick([doc(), doc({ x: '127.0586' })], w) === null);
check('맞는 것 하나 + 틀린 것 섞임 → 맞는 것', !!L.pick([doc({ sub_address_no: '1' }), doc()], w));
check('시·군·구 코드가 바뀐 지역: 구 이름이 같고 동 가운데와 가까우면 찍음', !!L.pick([doc({ b_code: '2920010100' })], w));
check('반례 #937: 좌표만 가깝고 구 코드·이름이 다르면 찍지 않음', L.pick([doc({ b_code: '2611010100', region_1depth_name: '부산', region_2depth_name: '중구' })], w) === null && L.pick([doc({ b_code: '', region_2depth_name: '' })], w) === null);
check('동 가운데를 모르면 같은 이름 구(부산 중구)도 찍지 않음', L.pick([doc({ region_1depth_name: '부산', region_2depth_name: '중구', region_3depth_name: '중앙동', b_code: '2611010100', x: '129.03', y: '35.1' })], { ...w, code: '11140', dong: '중앙동', sgg: '중구', center: null }) === null);
check('동 가운데를 모르면 코드가 같아야 함', !!L.pick([doc()], { ...w, center: null }) && L.pick([doc({ b_code: '1165010400', region_2depth_name: '서초구' })], { ...w, center: null }) === null);
check('읍·면·리', !!L.pick([doc({ region_3depth_name: '배방읍 공수리', x: '127.10', y: '36.77' })], { ...w, dong: '배방읍 공수리', center: { lat: 36.70, lng: 127.07 } }));
const bb = { s: 37.517, n: 37.522, w: 127.044, e: 127.053 }, rows = { '11680|청담동': [127.04873, 37.52436, 88], '11680|개포동': [127.057, 37.481, 9], '11680|삼성동': [127.0565, 37.5145, 9], '41111|청담동': [127.0487, 37.52, 1] };
let D = L.dongsIn(bb, ['11680'], rows, [{ code: '11680', dong: '논현동', lat: 37.518, lng: 127.045 }]);
check('화면에 걸친 동: 가까운 동 가운데 + 화면 안 건물의 동, 다른 구·먼 동은 뺌', [...D.keys()].sort().join() === ['11680|논현동', '11680|삼성동', '11680|청담동'].sort().join(), [...D.keys()]);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const mk = n => Array.from({ length: n }, (_, i) => ({ ...w, jibun: String(i + 1), key: L.keyOf('11680', '청담동', String(i + 1)) }));
  let calls = 0, mx = 0, cur = 0, batches = [];
  const ask = q => { calls++; cur++; mx = Math.max(mx, cur); return wait(2).then(() => { cur--; const m = q.split(' ').pop(); return +m % 3 ? { st: 'OK', docs: [doc({ main_address_no: m, sub_address_no: '' })] } : { st: 'ZERO_RESULT', docs: [] }; }); };
  let W = L.make({ ask, found: a => batches.push(a.length), cap: 50, conc: 4 }); W.want(mk(30)); await wait(500);
  check('30곳: 한 번씩만·동시 4곳까지·찾은 20곳만 알림', calls === 30 && mx <= 4 && batches.reduce((a, b) => a + b, 0) === 20 && W.stat().n === 20, { calls, mx, batches });
  check('못 찾은 곳은 0(다시 묻지 않음)', W.get(L.keyOf('11680', '청담동', '3')) === 0 && !!W.get(L.keyOf('11680', '청담동', '4')));
  W.want(mk(30)); await wait(60); check('같은 목록을 다시 줘도 다시 묻지 않음', calls === 30);
  W.want(mk(200)); await wait(500); check('한 번 방문 상한(50)에서 멈춤', calls === 50 && W.stat().off, calls);
  calls = 0; W = L.make({ ask: () => { calls++; return Promise.resolve({ st: 'ERROR' }); }, conc: 1 }); W.want(mk(40)); await wait(60);
  check('오류가 5번 이어지면 멈춤', calls === 5 && W.stat().off, calls);
  calls = 0; const seen = []; W = L.make({ ask: q => { calls++; seen.push(q); return wait(5).then(() => ({ st: 'ZERO_RESULT' })); }, conc: 2 }); W.want(mk(20)); await wait(1); W.want([{ ...w, key: L.keyOf('11680', '청담동', '135-9') }]); await wait(80);
  check('지도를 옮기면 남은 줄은 버리고 새 동네부터', calls === 3 && /135-9$/.test(seen[2]), seen);
  /* 반례 #937: 묻는 중에 확대를 풀면 진행 중인 4건만 끝나고 새 물음은 0 — 실제 화면 코드(liveGeo·liveOn·liveStop)를 그대로 실행 */
  { const pg = fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8'), a = pg.indexOf('const MLIVE = window.JDJ_MAPLIVE;'), b = pg.indexOf('function kInView(bb){');
    /* 실제 화면의 이동 시작·멈춤 처리 글을 그대로 꺼내 씀 */
    const cb = n => { const k = pg.indexOf('MAP.' + n + '(() => {') + ('MAP.' + n + '(').length, e = pg.indexOf('});', k); return pg.slice(k, e + 1); };
    const run = async change => { let n = 0; const asked = []; const st = { z: 16, mode: 'price', kd: 'v' }, win = { JDJ_MAPLIVE: Object.assign({}, L, { kakaoAsk: () => q => { n++; asked.push(q); return wait(40).then(() => ({ st: 'ZERO_RESULT', docs: [] })); } }) };
      const KX = { v: { 11680: { st: 'ok', items: [], meta: {}, nx: ['청담동', '개포동'].flatMap(d => Array.from({ length: d === '청담동' ? 20 : 5 }, (_, i) => [d, String(i + 1), '', null, null, [20260101, 1, 1, 1], 1, null, null])) } }, o: { 11680: { st: 'ok', items: [], meta: {}, nx: Array.from({ length: 3 }, (_, i) => ['청담동', String(i + 101), '', '', 1, null, null, [], 0, [], null]) } } };
      const S = { get mode() { return st.mode; }, get kd() { return st.kd; }, dl: 's' }, MAP = { kind: change.kind || 'kakao', zoom: () => st.z, bounds: () => st.bb || bb };
      if (change.lotxy) win.JDJ_LOTXY = change.lotxy; const f = new Function('window', 'KX', 'GU', 'CF', 'SD', 'S', 'MAP', 'K', 'C', 'GEO', 'IX', 'HQQ', 'bShow', 'BTY', 'render', 'bDong', 'sggOf', 'sggName', 'sdOfCode', 'let MOVED = false; const $ = () => null;' + pg.slice(a, b) + '; return { liveGeo, move: ' + cb('onMoveStart') + ', idle: ' + cb('onIdle') + ' };');
      const m = f(win, KX, {}, {}, {}, S, MAP, { shows: (kd, k) => kd === k, villaBld: () => ({}), offiItem: () => ({}) }, { inBox: () => true }, { sgg: { 11680: [127.047, 37.517] } }, { months: [] }, null, () => false, '', () => {}, () => rows, () => ({ sido: '서울특별시' }), () => '강남구', () => 's00');
      m.liveGeo(bb); await wait(change.at); const n0 = n; if (change.drag) { m.move(); m.liveGeo(bb); await wait(700); const mid = n; if (change.st) Object.assign(st, change.st); m.idle(); m.liveGeo(st.bb || bb); await wait(900); return [n0, mid, asked.filter(q => /청담동/.test(q)).length, asked.length - new Set(asked).size, n]; } Object.assign(st, change.st); m.liveGeo(st.bb || bb); if (change.back) { Object.assign(st, change.back); m.liveGeo(st.bb || bb); } await wait(change.after || 900); return [n0, n, asked.filter(q => /청담동/.test(q)).length, asked.length - new Set(asked).size]; };
    let r = await run({ at: 515, st: {} }); check('조건 그대로면 20곳 모두 한 번씩', r[1] === 20, r);
    r = await run({ at: 515, st: { z: 15 } }); check('반례 — 진행 중 4건에서 확대 15: 새 물음 0', r[0] === 4 && r[1] === 4, r);
    r = await run({ at: 515, st: { mode: 'reg' } }); check('반례 — 지역 분석으로 바꿈: 새 물음 0', r[0] === 4 && r[1] === 4, r);
    r = await run({ at: 515, st: { kd: 'land' } }); check('반례 — 대상 없는 종류로 바꿈: 새 물음 0', r[0] === 4 && r[1] === 4, r);
    const bbG = { s: 37.478, n: 37.484, w: 127.052, e: 127.062 };
    r = await run({ at: 515, st: { bb: bbG }, after: 300 }); check('반례 #938: 다른 동으로 옮기면 옛 동네 새 물음 0(나간 4건만)', r[2] === 4, r);
    r = await run({ at: 515, st: { bb: bbG } }); check('옮긴 동네 5곳은 이어서 물음', r[1] === 9 && r[2] === 4, r);
    r = await run({ at: 515, st: { kd: 'o' }, after: 300 }); check('반례 #938: 빌라→오피스텔: 빌라 새 물음 0', r[1] === 4, r);
    r = await run({ at: 515, st: { bb: bbG }, back: { bb: null } }); check('빠르게 갔다 돌아오면 남은 곳만 한 번씩(중복 0)', r[2] === 20 && r[3] === 0, r);
    r = await run({ at: 100, drag: 1, st: { bb: bbG } }); check('반례 #940: 0.5초 전에 끌기 시작 → 끄는 동안 0건, 멈춘 뒤 새 동네 5건만', r[0] === 0 && r[1] === 0 && r[2] === 0 && r[4] === 5, r);
    r = await run({ at: 515, drag: 1, st: { bb: bbG } }); check('반례 #940: 4건 진행 중 끌기(그사이 다시 그려도) → 끄는 동안 추가 0', r[0] === 4 && r[1] === 4 && r[2] === 4 && r[4] === 9, r);
    r = await run({ at: 515, drag: 1 }); check('끌었다가 제자리: 남은 16곳만 이어서(중복 0)', r[1] === 4 && r[4] === 20 && r[3] === 0, r);
    r = await run({ at: 100, st: { z: 14 } }); check('0.5초 전에 확대를 풀면 한 건도 안 물음', r[0] === 0 && r[1] === 0, r);
  /* 전국 건물 자리 자료로 찾기(lotAsk) — 배경지도를 바꿔도 도는지, 못 받음·없음·여러 건물을 가르는지 */
    { const W = { code: '11680', dong: '청담동', jibun: '135-9', center: { lat: 37.5247, lng: 127.0473 }, sgg: '강남구' }, p = { lat: 37.5250, lng: 127.0470 }, ans = async (at, w) => { const r = await L.lotAsk(at)('', w || W); return L.pick(r.docs, w || W); };
      check('건물 자리: 같은 지번 한 동 → 그 자리', JSON.stringify(await ans(async () => [p])) === JSON.stringify(p)); check('건물 자리: 산 지번', !!(await ans(async () => [p], Object.assign({}, W, { jibun: '산10-2' }))));
      check('건물 자리: 그 지번에 건물이 없으면 점 없음', (await ans(async () => [])) === null); check('건물 자리: 한 지번의 먼 건물 둘 → 고르지 않음', (await ans(async () => [p, { lat: 37.5270, lng: 127.0470 }])) === null);
      check('건물 자리: 동에서 먼 자리 → 점 없음', (await ans(async () => [{ lat: 37.60, lng: 127.0470 }])) === null); check('건물 자리: 못 받음(null)은 없음이 아니라 오류', await L.lotAsk(async () => null)('', W).then(() => false, () => true));
      let c = []; const at = async w => { c.push(w); return []; };
      r = await run({ at: 900, st: {}, kind: 'leaflet' }); check('다른 배경지도 + 자료 없음: 아무것도 안 물음', r[1] === 0 && !c.length, r);
      r = await run({ at: 900, st: {}, kind: 'leaflet', lotxy: at }); check('다른 배경지도 + 건물 자리 자료: 20곳 찾고 카카오에는 0번', r[1] === 0 && c.length === 20 && c.every(w => w.code === '11680' && w.dong === '청담동' && w.jibun), [r, c.length]);
      /* 반례(ChatGPT #1085): 카카오로 다 찾은 뒤(못 찾음·찾음) 건물 자리 자료가 켜지면 — 네 종류 모두 새 길로 다시 찾아 그 자리로 바뀌고, 카카오 점은 남지 않고, 두 번 들어가지 않음 */
      const KP = { lat: 37.5243, lng: 127.0470 }, NP = { lat: 37.5251, lng: 127.0478 };
      for (const k of ['v', 'o', 'a', 'c']) for (const hitK of [false, true]) { let nk = 0, no = 0; const win = { JDJ_MAPLIVE: Object.assign({}, L, { kakaoAsk: () => q => { nk++; return Promise.resolve(hitK ? { st: 'OK', docs: [{ address: { mountain_yn: 'N', main_address_no: '7', sub_address_no: '', region_3depth_name: '청담동', b_code: '1168010400', x: KP.lng, y: KP.lat } }] } : { st: 'ZERO_RESULT', docs: [] }); } }) };
        const old = { key: 'old', lat: 37.52, lng: 127.04 }, KX = { v: { 11680: { st: 'ok', items: [old], meta: {}, nx: k === 'v' ? [['청담동', '7', '', null, null, [20260101], 1, null, null]] : [] } }, o: { 11680: { st: 'ok', items: [old], meta: {}, nx: k === 'o' ? [['청담동', '7', '', '', 1, null, null, [], 0, [], null]] : [] } } };
        const SD = { s00: { st: 'ok', list: [old], byKey: new Map([['old', old]]) } }, GU = { 11680: { st: 'ok', done: true, nx: k === 'a' ? [['청담동', '가람', '7', null, null, [[84, 0, 0, 0, 0, 0, 0, 0, [20260101], 0]]]] : [] } }, it = { dong: '청담동', jibun: '7', code: '11680', lat: null, lng: null, xySrc: '', name: '', st: { last: 20260101 } }, CF = k === 'c' ? { 11680: { st: 'ok', items: [it] } } : {};
        const C = { inBox: () => true, mergeGu: (s, j) => { const r = j.d[0], d = { key: 'n' + r[2], dong: r[0], code: '11680', lng: r[3], lat: r[4] }; if (!s.byKey.has(d.key)) { s.list.push(d); s.byKey.set(d.key, d); } } }, mk = ix => q => ({ code: '11680', dong: '청담동', lng: q[ix], lat: q[ix + 1] });
        const f = new Function('window', 'KX', 'GU', 'CF', 'SD', 'S', 'MAP', 'K', 'C', 'GEO', 'IX', 'HQQ', 'bShow', 'BTY', 'render', 'bDong', 'sggOf', 'sggName', 'sdOfCode', 'let MOVED = false; const $ = () => null;' + pg.slice(a, b) + '; return liveGeo;');
        const MP = { kind: 'kakao', zoom: () => 16, bounds: () => bb }, live = f(win, KX, GU, CF, SD, { mode: 'price', kd: k, dl: 's' }, MP, { shows: (kd, x) => kd === x || (kd === 'c' && x === 'bld'), villaBld: mk(3), offiItem: mk(5) }, C, { sgg: { 11680: [127.047, 37.517] } }, { months: [] }, null, () => k === 'c', '', () => {}, () => rows, () => ({ sido: '서울특별시' }), () => '강남구', () => 's00');
        const go = async () => { live(bb); await wait(620); live(bb); live(bb); }, at = () => (k === 'c' ? [it].filter(x => x.lat != null) : (k === 'a' ? SD.s00.list : KX[k][11680].items).filter(x => x !== old)).map(x => [x.lat, x.lng]);
        await go(); const A = at(); win.JDJ_LOTXY = async () => { no++; return [NP]; }; await go(); await go(); const B = at(), keep = k === 'c' || (k === 'a' ? SD.s00.list : KX[k][11680].items).includes(old);
        check(`카카오 ${hitK ? '찾음' : '못 찾음'} 뒤 건물 자리 켜짐(${k}): 카카오 1번·우리 자료 1번, 점은 새 자리 하나`, nk === 1 && no === 1 && A.length === (hitK ? 1 : 0) && JSON.stringify(B) === JSON.stringify([[NP.lat, NP.lng]]) && keep && (k !== 'c' || it.xySrc === 'b'), { nk, no, A, B });
        delete win.JDJ_LOTXY; MP.kind = 'leaflet'; live(bb); check(`건물 자리 자료가 사라지면 그 점도 남지 않음(${k}${hitK ? '·찾음' : ''})`, at().length === 0, at());
      }
      c = []; r = await run({ at: 900, st: {}, lotxy: at }); check('카카오 배경이어도 건물 자리 자료가 있으면 카카오에 묻지 않음', r[1] === 0 && c.length === 20, [r, c.length]); } }
  const src = fs.readFileSync(path.join(__dirname, '../assets/map-live.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), page = fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8');
  check('찾은 위치를 기기·서버에 저장하지 않음', !/localStorage|sessionStorage|indexedDB|fetch\(|sendBeacon|XMLHttpRequest|caches/.test(src));
  check('지도 화면 연결: 스크립트·services·확대 16부터', /assets\/map-live\.js/.test(page) && /liveGeo\(bb\);/.test(page) && /MAP\.zoom\(\) >= 16/.test(page) && /it\.name = `\$\{it\.dong\} \$\{it\.jibun\}`/.test(page) && /libraries=services/.test(fs.readFileSync(path.join(__dirname, '../assets/map-engine.js'), 'utf8')));
  console.log(`map-live(지도 빈 곳 채우기): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})();
