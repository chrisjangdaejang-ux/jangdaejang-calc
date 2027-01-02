/* 전국 모든 건물(assets/allbld-core.js · allbld.js) — 실행: node tools/allbld-test.js (네트워크 없음, 가짜 표본). 화면 시험은 tools/allbld-e2e-test.js */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), C = require('../assets/allbld-core.js'), F = require('./allbld-fixture.js'), rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 300) : ''); } }, eq = (n, a, b) => t(n, JSON.stringify(a) === JSON.stringify(b), [a, b]);
const NM = C.names(require('../assets/bjd-code.json')), sleep = ms => new Promise(r => setTimeout(r, ms));
/* ① 켜기 — 기본은 꺼짐 */
const W = {}; new Function('window', 'document', rd('assets/config.js'))(W, undefined);
t('설정: 모두에게는 꺼짐', W.JDJ_SITE.ALLBLD_ENABLED === false && C.base(W.JDJ_SITE) === '' && /^https:\/\/jipyebo-bld\.[a-z0-9.-]+\.workers\.dev\/$/.test(C.base(W.JDJ_SITE, true)) && /^https:\/\/jipyebo-bld-\{g\}\{i\}\./.test(C.tplOf(W.JDJ_SITE)) && !/jipyebo-ai/.test(C.base(W.JDJ_SITE, true) + C.tplOf(W.JDJ_SITE)), W.JDJ_SITE.ALLBLD_DATA);
/* ①-2 미리 보기 기기 */
{ const run = (href, ls0, cfg, block) => { const ls = Object.assign({}, ls0), st = {}; let url = href; const root = { JDJ_BASE: { SITE: '/', DATA: '/' }, location: { get href() { return url; }, pathname: '/' }, get localStorage() { if (block) throw new Error('막힘'); return this._ls; }, _ls: { getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = v; }, removeItem: k => { delete ls[k]; } }, history: { state: null, replaceState: (a, b, u) => { url = String(u); } } };
    new Function('window', rd('assets/map-engine.js').replace("typeof module !== 'undefined'", 'false'))(root); return [root.JDJ_MAPE.allbldOn(cfg || { ALLBLD_ENABLED: false }), ls.jdj_allbld_preview || '', url]; }, U = 'https://x.example/map/';
  eq('일반 방문자: 꺼짐·기기에 남기는 것 없음·주소 그대로', run(U + '?lat=1&k=bld'), ['', '', U + '?lat=1&k=bld']);
  eq('미리 보기 주소로 한 번 열면 그 기기만, 주소에서는 표시를 지움', run(U + '?k=bld&preview=allbld&lat=1'), ['preview', '1', U + '?k=bld&lat=1']);
  eq('저장소가 막힌 기기: 이번만 켜지고, 주소에서는 표시를 지움', run(U + '?preview=allbld&lat=1', {}, null, true), ['preview', '', U + '?lat=1']); eq('저장소가 막힌 일반 방문자', run(U, {}, null, true)[0], '');
  eq('다음부터는 표시 없이도', run(U, { jdj_allbld_preview: '1' })[0], 'preview'); eq('끄기', run(U + '?preview=off', { jdj_allbld_preview: '1' }).slice(0, 2), ['', '']);
  eq('다른 미리 보기·비슷한 값으로는 켜지지 않음', ['?preview=fv', '?preview=land', '?preview=allbld2', '?preview=1', '?allbld=1', '#preview=allbld'].map(q => run(U + q)[0]), Array(6).fill('')); eq('모두에게 켠 뒤에는 on', run(U, {}, { ALLBLD_ENABLED: true })[0], 'on'); }
{ const T = '/bld/{g}{i}/', S = C.source(T, { v: '20261209-ab12', g: 'a', n: 2 }); eq('파일마다 정해진 묶음 주소', ['t/14/13970/6351.json.gz', 't/14/13970/6352.json.gz', 's/11680.json.gz', 's/28155.json.gz', 'u/28155.json.gz', 'n/7.json.gz', 'n/index.json', 'count.json'].map(S.url), ['a1', 'a0', 'a0', 'a1', 'a1', 'a1', 'a0', 'a0'].map((h, i) => `/bld/${h}/20261209-ab12/` + ['t/14/13970/6351.json.gz', 't/14/13970/6352.json.gz', 's/11680.json.gz', 's/28155.json.gz', 'u/28155.json.gz', 'n/7.json.gz', 'n/index.json', 'count.json'][i]));
  eq('판·자리·묶음 수가 이상하면 쓰지 않음', [{ v: '../x', g: 'a', n: 2 }, { v: '', g: 'a', n: 2 }, { v: 'x', g: 'c', n: 2 }, { v: 'x', g: 'a.b', n: 2 }, { v: 'x', g: 'a', n: 0 }, { v: 'x', g: 'a', n: 10 }, { v: 'x', g: 'a', n: '2' }, {}, null].map(j => C.source(T, j)), Array(9).fill(null));
  eq('묶음 주소 틀', [T, 'https://x-{g}{i}.a.example/', 'https://x.example/', 'http://x-{g}{i}.a.example/', '//x-{g}{i}/', '', undefined].map(u => C.tplOf({ ALLBLD_PARTS: u })), [T, 'https://x-{g}{i}.a.example/', '', '', '', '', '']);
  const n = [0, 0]; for (let x = 13900; x < 14100; x++) for (let y = 6300; y < 6430; y++) n[C.part(`t/14/${x}/${y}.json.gz`, 2)]++; eq('묶음이 고르게 나뉨', n, [13000, 13000]); }
eq('주소 없이 켜면 꺼짐, 이상한 주소도 꺼짐', [{ ALLBLD_ENABLED: true, ALLBLD_DATA: '' }, { ALLBLD_ENABLED: false, ALLBLD_DATA: 'https://a.example/b/' }, { ALLBLD_ENABLED: 'true', ALLBLD_DATA: 'https://a.example/b/' }, ...['http://a.example/b/', '//a.example/b', 'javascript:alert(1)', 'https://a.example/b?x=1', 'https://u:p@a.example/'].map(u => ({ ALLBLD_ENABLED: true, ALLBLD_DATA: u })), null].map(C.base), Array(9).fill(''));
eq('켜짐: 끝 / 맞춤', [C.base({ ALLBLD_ENABLED: true, ALLBLD_DATA: 'https://a.example/b' }), C.base({ ALLBLD_ENABLED: true, ALLBLD_DATA: '/bld//' })], ['https://a.example/b/', '/bld/']);
const MP = rd('map/index.html');
t('지도 화면: 꺼져 있으면 새 파일을 받지 않음', !/<script[^>]*allbld/.test(MP) && /on = allbldOn\(cfg\); if \(!on \|\| !cfg\.ALLBLD_DATA\) return null;/.test(rd('assets/map-engine.js')) && !/allbld-core|allbld\.js'/.test(rd('assets/bldmap.js').replace(/\/\*[\s\S]*?\*\//g, '')) && !/allbld|bjd-code/.test(rd('sw.js')));
/* ② 자리 계산 — 엔진 master_bld.py world() 와 같은 식 */
{ const L = C.toLL(F.TX, F.TY, 1234, 3210); t('칸 안 자리 ↔ 경위도 왕복', Math.abs((C.wx(L.lng) - F.TX) * 4096 - 1234) < 1e-4 && Math.abs((C.wy(L.lat) - F.TY) * 4096 - 3210) < 1e-4); }
t('알려진 값(서울시청 37.5663, 126.9779 → z14 13970/6344 — 엔진 world() 를 돌려 나온 값)', Math.floor(C.wx(126.9779)) === 13970 && Math.floor(C.wy(37.5663)) === 6344, [C.wx(126.9779), C.wy(37.5663)]);
{ const a = C.toLL(F.TX, F.TY, 4000, 2000), b = { w: a.lng - .001, e: a.lng + .0035, s: a.lat - .002, n: a.lat + .002 }; eq('화면에 걸친 칸: 가까운 칸 먼저', C.tilesIn(b).map(x => x.x - F.TX), [1, 0]); t('너무 넓으면 안 받음', C.tilesIn({ w: 124, e: 132, s: 33, n: 39 }).length === 0); }
/* ③ 지번·필지번호 */
eq('필지번호 읽기', ['1168010400101350009', '1168010400200100002', '1168010400100070000', '1168010400300070000', '1168010400100000000', '', null].map(p => (C.parsePnu(p) || {}).lot || ''), ['135-9', '산10-2', '7', '', '', '', '']);
eq('지번 글자(가린 지번·블록은 읽지 않음)', ['135-9', '산 10-2', ' 7번지', '007-0', '1**', '13*-1', 'B-3', '', null, '0', '12-3 외'].map(C.normLot), ['135-9', '산10-2', '7', '7', '', '', '', '', '', '', '']);
t('필지번호 만들기 왕복', ['135-9', '산10-2', '7'].every(l => C.parsePnu(C.pnuOf(F.BJ, l)).lot === l) && C.pnuOf(F.BJ, '1**') === '' && C.pnuOf('1168', '7') === '');
/* ④ 기존 거래와 잇기: 글자가 똑같은 동 + 공개된 지번만 */
t('같은 동·지번이면 이음', C.pnuFor(NM, '11680', '청담동', '9001') === F.BJ + '190010000');
eq('모호하면 잇지 않음(없는 동·없어진 코드·가린 지번·다른 구)', [['11680', '청담', '9001'], ['28110', '중앙동1가', '1'], ['11680', '청담동', '9**'], ['11380', '청담동', '9001'], ['', '청담동', '1'], ['11680', '', '1']].map(a => C.pnuFor(NM, ...a)), ['', '', '', '', '', '']);
t('읍·면 아래 리', NM.dong(C.pnuFor(NM, '26710', '기장읍 동부리', '산3-1').slice(0, 10)) === '기장읍 동부리');
t('이름표: 시·군·구 256·법정동 2만여, 같은 시·군·구에 겹친 이름 0', NM.sggs.length === 256 && NM.sggs.reduce((a, g) => a + NM.list(g).size, 0) > 20000 && NM.sggs.every(g => new Set([...NM.list(g).values()].map(x => x.replace(/\s/g, ''))).size === NM.list(g).size));
/* ⑤ 칸 풀기·누르기 */
const S = F.sample(3000), T = C.decode(JSON.parse(JSON.stringify(S.tile)), F.TX, F.TY), id = (x, y, tol) => { const L = C.toLL(F.TX, F.TY, x, y), h = C.hit([T], L.lat, L.lng, tol); return h ? T.r[h.i][0] : ''; };
eq('누른 건물', [id(F.U + 10, F.V + 10), id(F.U - 110, F.V - 90), id(F.U + 54, F.V + 20)], ['N1', 'A1', 'B1']);
t('ㄷ자 건물의 빈 안마당은 그 건물이 아님 · 손가락 여유 안이면 가까운 건물', id(F.U + 70, F.V + 10) === '' && id(F.U + 70, F.V + 10, 12) === 'B1');
t('자리만 있는 건물도 눌림', id(F.U - 47, F.V + 20, 6) === 'Q1');
eq('떨어진 동: 둘 다 그 건물, 사이는 아님', [id(F.U + 12, F.V + 82), id(F.U + 52, F.V + 82), id(F.U + 32, F.V + 82)], ['M1', 'M1', '']);
eq('안쪽 구멍: 테두리는 그 건물, 구멍은 아님', [id(F.U - 72, F.V + 80), id(F.U - 50, F.V + 80), id(F.U - 50, F.V + 65, 3)], ['H1', '', 'H1']);
{ const i = T.r.findIndex(r => r[0] === 'M1') * 4; eq('건물 상자는 모든 고리를 품음', [T.box[i] - F.U, T.box[i + 2] - F.U], [0, 64]); }
/* m 이 없는 예전 자료 · 칸 차례가 다른 자료도 같은 답 */
{ const old = F.KEEP.filter(k => k !== 'm'), mk = ks => C.decode({ k: ks, r: S.tile.r.slice(0, 12).map(r => ks.map(k => r[F.KEEP.indexOf(k)])) }, F.TX, F.TY), at = (t0, x, y) => { const L = C.toLL(F.TX, F.TY, x, y), h = C.hit([t0], L.lat, L.lng, 0); return h ? C.rowOf(t0, h.i).id : ''; };
  const A = mk(old), B = mk(F.KEEP.slice().reverse()); eq('m 없는 예전 자료', [at(A, F.U + 10, F.V + 10), at(A, F.U + 12, F.V + 82), at(A, F.U + 52, F.V + 82)], ['N1', 'M1', '']); eq('칸 차례가 달라도', [at(B, F.U + 10, F.V + 10), at(B, F.U + 52, F.V + 82), at(B, F.U - 50, F.V + 80)], ['N1', 'M1', '']); }
t('다른 모양의 문서는 멈춤', [null, {}, { k: ['id'], r: [] }, { k: F.KEEP }].every(d => { try { C.decode(d, 0, 0); return false; } catch (e) { return true; } }));
{ const d = { k: F.KEEP, r: [['X', '', 'bld', '역삼동 000-0 업무시설 (홍길동)', '', '', null, null, null, null, null, null, null, null, null, [0, 0, 0, 5, 5, 5], null, 0]] }; t('이름 속 사람 이름 숨김(공용 규칙)', C.decode(d, 0, 0, require('../assets/nm-tidy.js').tidyName).r[0][3] === '역삼동 000-0 업무시설'); }
/* ⑥ 찾는 말 */
const P = q => { const r = C.parse(q, NM); return [r.lot, r.gs.join(), r.name, r.here ? 1 : 0]; };
eq('지번', ['청담동 9001', '강남구 청담동 9001-2', '서울 강남구청담동9001-2번지', '기장읍 동부리 산10-2', '종로구 종로1가 24', '수원시 영통구 매탄동 1-2', '세종 조치원읍 신흥리 12'].map(P), [['9001', '11680', '', 0], ['9001-2', '11680', '', 0], ['9001-2', '11680', '', 0], ['산10-2', '26710', '', 0], ['24', '11110', '', 0], ['1-2', '41117', '', 0], ['12', '36110', '', 0]]);
eq('번지만 적으면 지금 보는 곳', P('135-9'), ['135-9', '', '', 1]);
t('같은 이름 동네가 여럿이면 모두 후보(하나로 정하지 않음)', C.parse('신사동 12', NM).gs.length === 2 && C.parse('신흥리 3', NM).gs.length > 5);
eq("이름 끝 숫자는 번지로 보지 않음", [P('은마 12'), P('강남구 은마'), P('63빌딩')], [['', '', '은마 12', 1], ['', '11680', '은마', 0], ['', '', '63빌딩', 1]]);
t("시·도와 이름이 같은 시('광주 초월읍')", C.parse('광주 초월읍 대쌍령리 12', NM).gs.join() === '41610', C.parse('광주 초월읍 대쌍령리 12', NM));
/* ⑦ 색인에서 찾기 */
const FD = (q, lim) => C.find(S.s, S.u, C.parse(q, NM), '11680', lim);
eq('지번 → 그 지번 건물 모두', [FD('청담동 9001').list.map(x => x.id), FD('강남구 청담동 9002-3').list.map(x => x.id)], [['A1', 'A2', 'A3'], ['V1']]);
t('본번만 적으면 부번 있는 건물도', FD('청담동 9004').list[0].id === 'B1' && FD('청담동 9002').list[0].lot === '9002-3');
t('이름으로', FD('강남구 가짜빌라').list[0].id === 'V1' && FD('강남구 복합빌딩').list[0].id === 'B1' && FD('강남구 없는이름').n === 0);
{ const u = FD('청담동 9009').list[0]; t('위치 미확인 건물도 찾기에는 나오고 좌표는 없음', u && u.id === 'U1' && u.lat === null && u.lng === null); }
t('다른 동 건물은 안 나옴', FD('강남구 삼성동 9001').n === 0);
{ const r = FD('강남구 청담동 9001', 2); t('많으면 전체 수를 함께', r.list.length === 2 && r.n === 3); }
/* ⑦-2 없어진 법정동코드 건물: 원본 법정동명(색인 여덟째 값) */
eq('원본 이름에서 동만', ['인천광역시 중구 중앙동1가', '경기도 화성시 봉담읍 상리', '중앙동1가', '', '세종특별자치시 반곡동'].map(C.dongTail), ['중앙동1가', '봉담읍 상리', '중앙동1가', '', '반곡동']);
{ const f = C.find(S.s, S.u, C.parse('강남구 청담동 산9-1', NM), '11680', 9, NM).list[0]; t('동 이름으로도 찾아지고 지금 코드·주소로 보임', f && f.id === 'O1' && f.bjd === F.BJ && C.addr(NM, f.bjd, f.lot, '11680', f.dong).full === '서울특별시 강남구 청담동 산9-1', f); }
{ const r = S.s.find(x => x[0] === 'O2'), o = C.dongOf(r, '11680', NM); t('이름표에 없는 동은 코드를 지어내지 않고 원본 이름만', o.bjd === '2811010300' && o.dong === '옛마을동' && /옛마을동 9011$/.test(C.addr(NM, o.bjd, '9011', '11680', o.dong).full) && !C.addr(NM, o.bjd, '9011', '11680', o.dong).ok, o); }
t('원본 동 이름이 빈 줄은 그대로', C.dongOf(S.s[0], '11680', NM).bjd === F.BJ && S.s[0].length === 9 && S.s[0][7] === '');
/* ⑦-3 도로명 */
eq('도로명으로 읽는 말', ['테헤란로 152', '강남구 봉은사로12길 7-3', '서울 종로구 세종대로 209', '세종로 1-68', '종로1가 24', '청담동 9001', '가로수길', '은마 12', '회진로 400-1'].map(x => !!C.road(x, NM)), [true, true, true, false, false, false, false, false, true]);
{ const J = (road, many, pnu) => ({ ok: true, road, many, pnu: pnu || F.BJ + '190020003' }), S0 = (q, j) => C.roadSure(q, j, NM);
  eq('적은 주소 하나로 확정될 때만', [S0('가짜로 12', J('서울 강남구 가짜로 12', false)), S0('강남구 가짜로 12', J('서울 강남구 가짜로 12', true)), S0('서울 강남구 가짜로12길 7-3', J('서울 강남구 가짜로12길 7-3', false))], [true, true, true]);
  eq('후보 여럿·이름 비슷·번호 다름·다른 구·도로명 빈 답은 확정하지 않음', [S0('가짜로 12', J('서울 강남구 가짜로 12', true)), S0('서울 가짜로 12', J('서울 강남구 가짜로 12', true)), S0('가짜로 12', J('서울 강남구 새가짜로 12', false)), S0('강남구 가짜로 12', J('서울 강남구 가짜로 12-3', false)), S0('은평구 가짜로 12', J('서울 강남구 가짜로 12', false)), S0('강남구 가짜로 12', J('', false)), S0('강남구 가짜로 12', null)], Array(7).fill(false)); }
/* ⑦-4 전국 이름: 만드는 도구와 찾는 함수가 같은 답 */
{ const os = require('os'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'abn-')), B = require('./allbld-names-build.js'), gz = o => zlib.gzipSync(JSON.stringify(o)); fs.mkdirSync(d + '/s'); fs.mkdirSync(d + '/u');
  const many = Array.from({ length: 9000 }, (_, i) => ['M' + i, F.BJ, '1', '현대' + String.fromCharCode(0xAC00 + i % 300) + '빌라' + i, 127, 37, 'villa']), few = [['a', F.BJ, '1', '청담 롯데 캐슬 101동', 127, 37, 'apt'], ['b', F.BJ, '1', '청담 롯데 캐슬 102동', 127, 37, 'apt'], ['c', F.BJ, '1', '101동', 127, 37, 'apt'], ['d', F.BJ, '1', '주택', 127, 37, 'house'], ['e', F.BJ, '1', '', 127, 37, 'none'], ['f', F.BJ, '1', '역삼동 000-0 업무시설 (홍길동)', 127, 37, 'bld'], ['g', F.BJ, '1', 'SK뷰', 127, 37, 'apt']];
  fs.writeFileSync(d + '/s/11680.json.gz', gz(many.concat(few))); fs.writeFileSync(d + '/s/11380.json.gz', gz([['z', '1138010900', '1', '청담 롯데 캐슬', 127, 37, 'apt']])); fs.writeFileSync(d + '/u/11380.json.gz', gz([['y', '1138010900', '1', '가짜미확인주택', 'house', '까닭']]));
  const rep = B.build(d, d + '/n'), ix = JSON.parse(fs.readFileSync(d + '/n/index.json')), look = q => { const k = C.nameKey(q, ix); return k.more ? 'more' : C.findNames(JSON.parse(zlib.gunzipSync(fs.readFileSync(d + '/n/' + k.b + '.json.gz'))), k.key, q, 99); };
  t('동마다 늘지 않고 시·군·구별 수만', JSON.stringify(look('청담롯데캐슬').list[0]) === JSON.stringify({ nm: '청담 롯데 캐슬', at: [['11380', 1], ['11680', 2]], c: 3 }), look('청담롯데캐슬')); t('낱말 앞으로도 찾음', ['롯데캐슬', '롯데', '캐슬', 'sk뷰', '가짜미확인'].every(q => look(q).n >= 1)); t('이름이 아닌 말·사람 이름은 싣지 않음', look('주택') === 'more' || look('주택').n === 0); { const r = look('역삼동'); t('괄호 속 사람 이름 빠짐', r.list.length === 1 && !/홍길동/.test(r.list[0].nm)); }
  t('아주 많은 앞 글자는 더 나누고, 더 적어 달라고 함', rep.split >= 1 && look('현대') === 'more' && look('현대가').n === 30, [rep, look('현대가').n]); let miss = 0; for (const m of many.filter((_, i) => i % 97 === 0)) { const r = look(m[3]); if (r === 'more' || !r.list.some(x => x.nm === m[3])) miss++; } t('실은 이름은 모두 찾아짐', miss === 0, miss); t('번호·지번·좌표가 들어가지 않음', !fs.readdirSync(d + '/n').some(f => /\.gz$/.test(f) && /127|M12|1168010400/.test(zlib.gunzipSync(fs.readFileSync(d + '/n/' + f)).toString().replace(/빌라\d+/g, ''))));
  t('출력 폴더가 비어 있지 않으면 멈춤', (() => { try { B.build(d, d + '/n'); return false; } catch (e) { return true; } })()); fs.rmSync(d, { recursive: true, force: true }); }
/* ⑦-2 번지 글자가 같은 네 땅(일반·산·특수지·확인 안 됨)을 섞지 않음 — 찾기·지도·거래 연결이 같은 열쇠 */
{ const ids = q => { const f = FD(q, 99); return [f.n, f.list.map(x => x.id), f.un.map(x => x.id)]; }; eq('일반 번지는 일반만, 특수지·확인 중은 따로', ids('청담동 9020-2'), [1, ['S1'], ['S5', 'SX']]); eq('산 번지는 산만', ids('청담동 산9020-2'), [1, ['S2'], ['S5', 'SX']]); eq('본번만 적어도 확인된 일반 번지만', ids('청담동 9020').slice(0, 2), [1, ['S1']]);
  eq('같은 네 땅의 지도 쪽 열쇠', ['S1', 'S2', 'S5', 'SX'].map(i => { const r = S.tile.r.find(x => x[0] === i), q = S.s.find(x => x[0] === i), k = F.KEEP; return [r[k.indexOf('pnu')], C.rowKey(q[1], q[8], q[2])]; }), [['1168010400190200002', '1168010400190200002'], ['1168010400290200002', '1168010400290200002'], ['', ''], ['', '']]);
  eq('상태와 글자가 어긋나면 열쇠 없음', [['1', '산10-2'], ['2', '10-2'], ['x', '10-2'], ['5', '10-2'], [undefined, '10-2'], ['1', '10-2*'], ['1', '']].map(a => C.rowKey(F.BJ, ...a)), Array(7).fill(''));
  const A = (st, lot) => C.addr(NM, F.BJ, lot, '11680', '', st); eq('주소 글자', [A('1', '10-2'), A('2', '산10-2'), A('5', '10-2'), A('x', '10-2'), A('x', '')].map(a => [a.short, a.ok]), [['청담동 10-2', true], ['청담동 산10-2', true], ['청담동 특수지 10-2', false], ['청담동 10-2(지번 확인 중)', false], ['청담동', false]]);
  const old = C.find([['Z', F.BJ, '9020-2', '', 127, 37.5, 'house']], [['Y', F.BJ, '9020-2', '', 'house', '까닭']], C.parse('청담동 9020-2', NM), '11680', 9, NM); eq('상태가 없는 예전 자료는 확인된 주소로 치지 않음', [old.n, old.unN], [0, 2]); }
/* ⑦-3 필지번호와 상태가 어긋난 지도 줄: 받자마자 확인 안 됨으로(색칠·카드·거래·땅 정보가 모두 같은 값을 봄) — 전국 모든 동 × 두 방향 */
{ const k = F.KEEP, X = F.sample(0).tile, one = (i, f) => { const q = JSON.parse(JSON.stringify(X)); f(q.r.find(r => r[0] === i)); const d = C.decode(q, F.TX, F.TY), r = d.r.find(x => x[0] === i); return [r[k.indexOf('st')], r[k.indexOf('pnu')], d.bad]; }, st = v => r => { r[k.indexOf('st')] = v; }, pn = v => r => { r[k.indexOf('pnu')] = v; };
  eq('어긋난 줄', [one('S2', st('1')), one('S1', st('2')), one('S1', pn('')), one('SX', pn('1168010400190200002')), one('S5', pn('1168010400190200002')), one('S1', () => {})], [['x', '', 1], ['x', '', 1], ['x', '', 1], ['x', '', 1], ['5', '', 1], ['1', '1168010400190200002', 0]]);
  let n = 0, bad = 0; for (const g of NM.sggs) for (const c of NM.list(g).keys()) for (const [s1, l] of [['1', '산9020-2'], ['2', '9020-2']]) { n++; if (C.card({ bjd: c, lot: l, st: s1, k: 'house' }, NM, g).where.ok) bad++; } eq('상태와 지번이 어긋나면 어느 동에서도 확인된 주소가 아님', [n, bad], [40552, 0]); }
/* ⑧ 카드 글자 — 빈칸은 확인 중, 짐작 없음 */
const row = i => { const k = T.r.findIndex(r => r[0] === i), b = C.rowOf(T, k), p = C.parsePnu(b.pnu); b.bjd = p ? p.bjd : F.BJ; b.lot = p ? p.lot : b.lt; return b; }, txt = c => JSON.stringify(c), val = (c, n) => (c.rows.find(r => r[0] === n) || [])[1];
{ const c = C.card(row('N1'), NM); eq('용도 빈 건물', [c.title, val(c, '지번 주소'), val(c, '용도'), val(c, '준공연도'), val(c, '층수')], ['청담동 9003', '서울특별시 강남구 청담동 9003', '용도 확인 중', '1987년', '지상 2층']); eq('면적 ㎡와 평', [val(c, '연면적'), val(c, '대지면적'), val(c, '건축면적')], ['140.2㎡(약 42평)', '120㎡(약 36평)', undefined]); }
{ const c = C.card(row('Q1'), NM); eq('아무 값도 없는 건물은 빈칸을 한 줄로', c.rows.map(r => r.slice(0, 2)), [['지번 주소', '서울특별시 강남구 청담동 9005'], ['확인 중', '용도·준공연도·층수·면적']]); eq('상세를 받는 중에는 칸마다 그대로', ['용도', '준공연도', '층수', '면적'].map(k => val(C.card(Object.assign({}, row('Q1'), { part: true }), NM), k)), Array(4).fill('불러오는 중이에요'));
  eq('찾기 목록 둘째 줄: 용도를 모르면 주소만', [C.sub({ nm: '', k: 'none' }, { full: '가 나 1' }), C.sub({ nm: '이름', k: 'none' }, { full: '가 나 1' }), C.sub({ nm: '', k: 'house' }, { full: '가 나 1' }), C.sub({ nm: '이름', k: 'house' }, { full: '가 나 1' })], ['가 나 1', '가 나 1', '단독·다가구', '가 나 1 · 단독·다가구']); t('자리만 아는 건물 안내', /자리만/.test(c.note)); }
{ const c = C.card(row('O1'), NM); t('지도 칸만으로는 없어진 법정동코드의 동 이름을 짐작하지 않음', /법정동 이름 확인 중/.test(val(c, '지번 주소')) && !c.where.ok); }
{ const c = C.card(Object.assign({ loc: 'no' }, FD('청담동 9009').list[0]), NM); t('위치 미확인 카드', val(c, '위치') === '위치 확인 중' && val(c, '용도') === '단독·다가구'); }
t('값 글자에 undefined·null·NaN 없음', T.r.slice(0, 300).every((r, i) => !/undefined|null|NaN/.test(txt(C.card(row(r[0]), NM)))));
/* ⑧-2 이 지번의 거래(ChatGPT #1027 반례) */
const V = (j, tr) => ({ b: [{ d: '청담동', j, n: '가짜가림건물', tr: tr || [['20261109', 12345, 67.5]] }] }), EM = { price: { units: [] }, offi: { units: [] }, villa: { b: [] }, comm: { units: [] }, rent: { units: [] }, 'rent/o': { units: [] }, 'rent/v': { units: [] } }, DA = (o, lot) => C.dealsAt(Object.assign({}, EM, o), '청담동', lot || '9003');
for (const j of ['9**', '9003*', '9003-1**', '9003 외', '9003-1 외', '산9003*', '산9003', '9003-1', '90031', '블록9003']) t(`지번 '${j}' 거래는 9003 에 잇지 않음`, DA({ villa: V(j) }).list.length === 0 && DA({ villa: V(j) }, '9003-1').list.length === (j === '9003-1' ? 1 : 0));
t('온전히 같은 지번·실제 계약이 있으면 이음', DA({ villa: V('9003') }).list[0].s === '매매(마지막 2026.11.09 계약)');
t('계약 줄이 없는 건물(tr:[])은 거래로 치지 않음', DA({ villa: V('9003', []) }).list.length === 0 && DA({ villa: V('9003', [['20261109', 0, 1], ['', 5, 1]]) }).list.length === 0);
t('다른 동의 같은 지번은 아님', C.dealsAt(Object.assign({}, EM, { villa: V('9003') }), '논현동', '9003').list.length === 0);
{ const un = { price: [['11680', '청담동', '가짜', '84', 84, 1, [], '', '9003', 0, 0, [[20261101, 84, 1, 100, 0, 0]]]], offi: [{ d: '청담동', j: '9003', n: '가짜', t: [[20261101, 20, 1, 100, 0, 0]] }], comm: [{ d: '청담동', j: '9003', t: [[20261101, 20, null, 100, 0, 0]] }] }, rn = [['청담동', '가짜', '59', '9003', 59, 1, 1, [], [], '', [[20261101, 59, 2, 0, 50, 0]], {}]];
  for (const k in un) t(k + ' 만 있어도 찾음(숨긴 종류 포함)', DA({ [k]: { units: un[k] } }).list.length === 1 && DA({ [k]: { units: un[k] } }).miss.length === 0); for (const k of ['rent', 'rent/o', 'rent/v']) t(k + ' 계약도 찾음', /전월세\(마지막 2026\.11\.01/.test((DA({ [k]: { units: rn } }).list[0] || {}).s)); }
for (const s of C.SRC) { const r = DA({ [s.f]: null }), x = C.dealText('err', r.list, r.miss), y = DA({ [s.f]: {} }); t(s.f + ' 을 못 받거나 모양이 다르면 없다고 하지 않음', r.miss.length === 1 && y.miss.length === 1 && !/찾지 못했/.test(x.t) && x.s.includes(s.t) && x.retry); }
t('모두 정상 빈 문서 → 찾지 못했어요', DA({}).miss.length === 0 && /찾지 못했어요/.test(C.dealText('ok', [], []).t));
{ const R = { sgg: { 11680: { k: { a: 5, v: 0 } } } }, N = C.reallyNone; eq('404 는 공개 목록에 그 시·군·구가 없을 때만 빈 곳', [N('rent', R, '11680'), N('rent/v', R, '11680'), N('rent/o', R, '11680'), N('offi', { sgg: { 11380: {} } }, '11680'), N('offi', { sgg: { 11680: { n: 3 } }, status: { trade: 'ok' } }, '11680'), N('offi', { sgg: { 11680: { dem: {} } }, status: { trade: 'ok' } }, '11680'), N('offi', { sgg: { 11680: { dem: {} } }, status: { trade: 'fail' } }, '11680'), N('price', { sgg: { 11380: {} } }, '28720'), N('offi', null, '11680'), N('offi', { sgg: {} }, '11680'), N('villa', { sido: [{ g: [{ c: '11680', b: 3 }] }] }, '11680'), N('villa', { sido: [{ g: [{ c: '11380', b: 3 }] }] }, '11680'), N('villa', {}, '11680')], [false, true, true, true, false, true, false, true, false, false, false, true, false]); }
{ const a = C.dealText('ok', [], []), c = C.dealText('ok', [{ t: '아파트 가짜', s: '' }], []), d = C.dealText('old');
  t('거래 없음은 사실만', /지번을 가려/.test(a.s) && !/추정|예상|시세/.test(a.t + a.s)); t("있어도 '이 지번'까지만 말함(건물 특정 아님)", /^이 지번에/.test(c.t) && /다른 건물 거래일 수도/.test(c.s) && d.t === '확인 중'); }
/* 같은 지번·같은 이름이 아주 많아도 전체 수가 맞고 끝까지 볼 수 있음 */
for (const n of [399, 400, 401, 500, 1500]) { const L = Array.from({ length: n }, (_, i) => ['Z' + i, F.BJ, '9050', '가짜단지 ' + (i + 1) + '동', 127, 37.5, 'apt', '', '1']), r = C.find(L, [], C.parse('청담동 9050', NM), '11680', 1e9), m = C.find(L, [], C.parse('강남구 가짜단지', NM), '11680', 1e9); t(`${n}동: 전체 수·끝까지`, r.n === n && new Set(r.list.map(x => x.id)).size === n && m.n === n && m.list.length === n, [r.n, r.list.length, m.n, m.list.length]); }
/* ⑨ 칸 창고: 취소 · 다시 시도 · 한정된 보관 */
(async () => {
  const until = async f => { for (let i = 0; i < 400 && !f(); i++) await sleep(10); };      // 붐비는 컴퓨터에서도 흔들리지 않게 정해진 시간 대신 끝날 때까지 기다림
  const mk = o => { const log = { got: [], stop: 0, now: 0, top: 0 }; const s = C.store(Object.assign({ conc: 2, wait: () => 1, decode: d => ({ n: d }), get: (k, sig) => { log.got.push(k); log.now++; log.top = Math.max(log.top, log.now); return new Promise((y, n) => { const tm = setTimeout(() => { log.now--; (o.res ? o.res(k, log) : Promise.resolve(10)).then(y, n); }, o.ms || 5); sig.addEventListener('abort', () => { clearTimeout(tm); log.stop++; log.now--; n(new Error('취소')); }); }); } }, o)); return [s, log]; };
  let [s, L] = mk({}); s.want(['a', 'b', 'c', 'd', 'e']); await until(() => s.stat().ok === 5); t('동시에 2칸까지, 모두 한 번씩', L.top === 2 && L.got.join('') === 'abcde' && s.stat().ok === 5, L);
  s.want(['a', 'b']); await sleep(20); t('받은 칸은 다시 받지 않음', L.got.length === 5);
  [s, L] = mk({ ms: 30 }); s.want(['a', 'b', 'c']); await sleep(5); s.want(['x']); await until(() => s.stat().ok === 1); t('이동하면 받던 칸을 멈추고 새 칸만', L.stop === 2 && L.got.join('') === 'abx' && s.stat().ok === 1 && !s.get('a') && s.stat().err === 0, L);
  s.want(['a']); await until(() => s.stat().ok === 1); t('취소한 칸은 돌아오면 다시 받음', s.get('a') && s.get('a').st === 'ok');
  [s, L] = mk({ res: (k, l) => l.got.length < 3 ? Promise.reject(new Error('끊김')) : Promise.resolve(7) }); s.want(['a']); await until(() => s.stat().ok === 1); t('실패하면 3번까지 스스로 다시', L.got.length === 3 && s.get('a').st === 'ok', L.got);
  let good = false; [s, L] = mk({ res: () => good ? Promise.resolve(7) : Promise.reject(new Error('끊김')) }); s.want(['a']); await until(() => s.stat().err === 1); t('계속 실패하면 멈추고 알림(끝없이 묻지 않음)', L.got.length === 3 && s.stat().err === 1); good = true; s.retry(); await until(() => s.stat().ok === 1); t('[다시 시도]로 이어 받음', s.stat().ok === 1 && s.stat().err === 0);
  [s, L] = mk({ res: () => Promise.reject(Object.assign(new Error('못 풂'), { final: true })) }); s.want(['a']); await until(() => s.stat().err === 1); await sleep(20); t('풀 수 없는 브라우저는 되풀이하지 않음', L.got.length === 1 && s.stat().old);
  [s, L] = mk({ res: () => Promise.resolve(null) }); s.want(['a']); await until(() => s.stat().none === 1); t('없는 칸(404)은 실패가 아님', s.stat().none === 1 && s.stat().err === 0); s.retry(); await sleep(20); t('그냥 다시 시도는 없는 칸을 묻지 않음', L.got.length === 1); s.retry('a'); await until(() => L.got.length === 2); t('그 칸을 짚으면 404 였어도 다시 물음', L.got.length === 2);
  [s, L] = mk({ maxTiles: 4, maxRows: 1e9 }); for (let i = 0; i < 20; i++) { s.want(['k' + i]); await until(() => s.stat().ok === 1); } t('보관 칸 수 한도', s.stat().kept <= 4, s.stat()); s.want(['k19']); t('지금 보는 칸은 남김', s.get('k19').st === 'ok');
  [s, L] = mk({ maxTiles: 99, maxRows: 35 }); for (let i = 0; i < 20; i++) { s.want(['k' + i]); await until(() => s.stat().ok === 1); } t('보관 건물 수 한도', s.stat().rows <= 35, s.stat());
  /* ⑩ 파일 받기: 묶음 풀기 · 404 · 오류 */
  const of = global.fetch, rep = (st, b) => () => Promise.resolve(new Response(b, { status: st }));
  global.fetch = rep(200, zlib.gzipSync('{"a":1}')); eq('gzip 풀기', await C.getGz('x'), { a: 1 }); global.fetch = rep(200, '{"a":2}'); eq('이미 풀려 온 것', await C.getGz('x'), { a: 2 }); global.fetch = rep(404, ''); eq('404 → null', await C.getGz('x'), null);
  for (const st of [500, 403, 429]) { global.fetch = rep(st, ''); t(st + ' 은 빈 자료가 아니라 오류', await C.getGz('x').then(() => false, () => true)); } global.fetch = rep(200, '{'); t('깨진 자료는 오류', await C.getGz('x').then(() => false, () => true)); global.fetch = of;
  /* ⑩-2 한쪽 묶음만 새 판인 순간: 없음(404)을 '건물 없음'으로 치지 않음 */
  { const live = { a0: 'v2', a1: 'v1' }; let asks = []; global.fetch = u => { asks.push(u); const m = /^\/b\/(a\d)\/(v\d)\/(.*)$/.exec(u); if (!m || live[m[1]] !== m[2]) return Promise.resolve(new Response('', { status: 404 })); if (m[3] === 'ok.json') return Promise.resolve(new Response(JSON.stringify({ v: m[2], i: +m[1][1], n: 2 }))); return Promise.resolve(new Response('', { status: 404 })); };
    const S = C.source('/b/{g}{i}/', { v: 'v2', g: 'a', n: 2 }), got = p => S.gz(p).then(x => x, e => e.stale ? '판이 다름' : '오류'), E = 't/14/2/2.json.gz', O = 't/14/2/3.json.gz';
    eq('새 판이 올라간 묶음의 없음은 없음, 옛 판에 머문 묶음은 오류', [await got(E), await got(O), await S.json('count.json')], [null, '판이 다름', null]); live.a1 = 'v2'; eq('나머지도 새 판이 되면 그때 확인됨', await got(O), null); asks = []; await got(O); eq('확인된 묶음은 다시 묻지 않음', asks.length, 1); global.fetch = of; }
  /* ⑪ 실제 자료 확인 도구: 바른 자료는 통과, 어긋난 자료는 무엇이 다른지 짚음 */
  { const os = require('os'), { check, prove } = require('./allbld-real-check.js'), run = f => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'abr-')), S = F.sample(50), put = (p, v) => { fs.mkdirSync(path.dirname(d + p), { recursive: true }); fs.writeFileSync(d + p, zlib.gzipSync(JSON.stringify(v))); }; if (f) f(S); put(`/t/14/${F.TX}/${F.TY}.json.gz`, S.tile); put('/s/11680.json.gz', S.s); put('/u/11680.json.gz', S.u); if (!S.noU) 0; else fs.rmSync(d + '/u', { recursive: true }); fs.writeFileSync(d + '/count.json', JSON.stringify({ sgg: { 11680: { ok: S.n0 || S.s.length, u: 1 } } })); const o = check(d); fs.rmSync(d, { recursive: true, force: true }); return o; };
    const a = run(); eq('실제 자료 확인: 바른 자료', [a.E, a.R.여러고리, a.R.산번지, a.R.위치미확인, a.R.없어진동이름, a.R.없어진동_지금동으로이어짐], [{}, 2, 2, 1, 2, 1]);
    const at = (S, id) => S.tile.r.find(r => r[0] === id), ix = (S, id) => S.s.find(r => r[0] === id), ki = S0 => n => S0.tile.k.indexOf(n), fails = f => Object.keys(run(f).E);
    for (const [n, f, w] of [['산 번지가 일반 번지로 바뀐 색인', S => Object.assign(ix(S, 'S2'), { 2: '9020-2', 8: '1' }), '하나씩 맞지 않음'], ['확인된 주소인데 읽을 수 없는 색인', S => { S.s[0][2] = '9001대'; }, '필지번호를 만들 수 없음'], ['확인 안 된 건물에 필지번호가 남은 칸', S => { at(S, 'SX')[1] = '1168010400190200002'; }, '필지번호가 맞지 않음'], ['상태가 없는 예전 색인', S => { S.s[0].length = 7; }, '모양이 다름'],
      ['지도의 산 상태만 일반으로', S => { at(S, 'S2')[ki(S)('st')] = '1'; }, '필지번호가 맞지 않음'], ['지도에서 한 건물이 다른 건물의 복제로 바뀜(수는 같음)', S => { S.tile.r[1] = S.tile.r[0].slice(); }, '하나씩 맞지 않음'], ['위치 미확인 줄 복제', S => S.u.push(S.u[0].slice()), '두 번'], ['위치 미확인 상태가 엉뚱한 글자', S => { S.u[0][6] = 'W'; }, '위치 미확인 줄 모양'], ['위치 미확인 일반 번지에 산 상태', S => { S.u[0][6] = '2'; }, '주소 상태와 지번'],
      ['지도의 유형만 다름', S => { at(S, 'V1')[ki(S)('k')] = 'fac'; }, '하나씩 맞지 않음'], ['지도의 이름만 다름', S => { at(S, 'V1')[ki(S)('nm')] = '다른 이름'; }, '하나씩 맞지 않음'], ['지도와 색인에서 함께 사라짐', S => { S.n0 = S.s.length; S.s = S.s.filter(r => r[0] !== 'V1'); S.tile.r = S.tile.r.filter(r => r[0] !== 'V1'); }, '색인 줄 수가 집계와'], ['위치 미확인 파일이 없음', S => { S.noU = true; }, '위치 미확인 줄 수가 집계와'], ['지도에 있는 건물이 위치 미확인에도', S => { S.u[0][0] = 'V1'; }, '위치 미확인에도']])
      t('실제 자료 확인이 잡음: ' + n, fails(f).some(k => k.includes(w)), fails(f));
    { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'abp-')), S = F.sample(50), put = (p, v) => { fs.mkdirSync(path.dirname(d + p), { recursive: true }); fs.writeFileSync(d + p, zlib.gzipSync(JSON.stringify(v))); }, cj = d + '/check.json', B = require('./allbld-names-build.js');
      put(`/t/14/${F.TX}/${F.TY}.json.gz`, S.tile); put('/s/11680.json.gz', S.s); put('/u/11680.json.gz', S.u); fs.writeFileSync(d + '/count.json', JSON.stringify({ sgg: { 11680: { ok: S.s.length, u: 1 } } })); fs.writeFileSync(cj, '{"ok":"옛 증거"}');
      t('이름 묶음이 없으면 증거를 남기지 않고 옛 증거도 지움', Object.keys(prove(d).E).join() === '이름 묶음 n/ 이 없음' && !fs.existsSync(cj)); B.build(d, d + '/n'); const o = prove(d), j = fs.existsSync(cj) ? JSON.parse(fs.readFileSync(cj)) : {}; t('모두 맞으면 증거', !Object.keys(o.E).length && j.ok === true && j.code.length === 3 && j.n[0] === fs.readdirSync(d + '/n').length, [o.E, j]); if (process.env.KEEP) { fs.cpSync(d, process.env.KEEP, { recursive: true }); }
      const f = fs.readdirSync(d + '/n').find(x => /gz$/.test(x)); fs.writeFileSync(d + '/n/' + f, zlib.gzipSync('{"가짜":[["딴이름","11680",9]]}')); t('이름 묶음 내용이 바뀌면 증거를 남기지 않음', /내용이 색인에서/.test(Object.keys(prove(d).E).join()) && !fs.existsSync(cj)); fs.rmSync(d, { recursive: true, force: true }); }
    eq('칸에 빠진 건물', run(S => { S.tile.r.pop(); }).E, { '색인의 건물이 지도에 없음': 1, '색인 줄 수와 칸 건물 수가 다름': 1 }); eq('m 이 목록이 아님', Object.keys(run(S => { S.tile.r[0][S.tile.k.indexOf('m')] = 'x'; }).E), ['m 칸이 목록이 아님']); }
  console.log(`allbld: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})();
