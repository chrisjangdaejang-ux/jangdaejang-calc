/* 구분상가(집합건물) 건물 단위 시험(대표 12/26 05:02): node tools/comm-bldg-test.js
   assets/comm-bldg.js(지도 건물 점·건물 카드·찾기) + asst-tool-comm.js comm_price bldg(내 비서) 가 같은 자료·같은 계산인지.
   시험 자료의 동·지번·이름은 지어낸 값이에요(실제 지번을 쓰지 않음). */
const fs = require('fs'), path = require('path');
const CB = require('../assets/comm-bldg.js'), AT = require('../assets/asst-tool-comm.js');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let ok = 0, bad = 0; const t = (c, m, v) => { if (c) ok++; else { bad++; console.log('  실패:', m, v === undefined ? '' : JSON.stringify(v)); } };
const doc = { to: '202611', hm: '202301', units: [
  { d: '가나동', j: '9901-1', u: '업무', lu: '일반상업', a: 30, n: 5, by: 2010, s: [40, 1000, 1100, 0, 1200],
    t: [[20260510, 30, 3, 9000, 0, 0], [20260420, 40, 5, 14000, 1, 1], [20251101, 30, 2, 8000, 0, 0], [20250301, 20, 1, 3000, 0, 2], [20240801, 50, 7, 15000, 0, 0]] },
  { d: '가나동', j: '9902', u: '제2종근린생활', lu: '제3종일반주거', a: 25, n: 2, t: [[20260101, 25, 1, 5000, 0, 0], [20250101, 26, 2, 5200, 0, 0]] },
  { d: '다라동', j: '9903-4', u: '판매', lu: '일반상업', a: 10, n: 1, xy: [127.1234567, 37.5432109], t: [[20261001, 10, 1, 2000, 0, 0]] }] };
const offi = { b: [['가나동', '9901-1', '시험타워', 2010, 30, 127.0501234, 37.5009876]] };
const apt = { d: [['가나동', '시험아파트', '9902', 127.0611111, 37.4999999]] };
const xy = CB.xyIndex(offi, apt), L = CB.buildings(doc, '11680', xy);
t(L.length === 3, '건물 3곳(위치 없는 건물도 목록에)', L.length);
const A = L.find(b => b.jibun === '9901-1'), Bb = L.find(b => b.jibun === '9902'), Cc = L.find(b => b.jibun === '9903-4');
t(A.cb && A.kind === 'bld' && A.key === 'cb|11680|가나동|9901-1', '건물 항목: 구분상가 표시·키', A.key);
t(A.name === '시험타워' && A.xySrc === 'o' && A.lng === 127.05 && A.lat === 37.501, '같은 지번 오피스텔 이름·자리(소수 셋째 자리, 약 100m)', [A.name, A.lng, A.lat]);
t(Bb.name === '시험아파트' && Bb.xySrc === 'a', '같은 지번 아파트 이름·자리', Bb.name);
/* 자기 자리가 없어 같은 지번 오피스텔·아파트 자리를 빌릴 때: 그 자리의 불확실함까지 가져옴(ChatGPT #1081) */
for (const many of [-1, 4, 0]) for (const src of ['o', 'a']) {
  const D = { to: '202612', ex: 1, units: [{ d: '가동', j: '9100-1', u: '업무', by: 2001, t: [[20261101, 30, 2, 9000, 0, 0]] }] }, k = '가동|9100-1|빌림', pn = many ? { [k]: many } : undefined;
  const o = src === 'o' ? { ex: 1, pn, b: [['가동', '9100-1', '빌림', 2001, 30, 127.123456, 37.654321]] } : null, a = src === 'a' ? { ex: 1, pn, d: [['가동', '빌림', '9100-1', 127.123456, 37.654321, []]] } : null;
for (const ex of [{ ex: 1 }, { ex: 1, late: 1 }, { late: 1 }]) for (const src of ['o', 'a']) for (const j of ['10-2', '산10-2']) { const b = CB.buildings(Object.assign({ units: [{ d: '가동', j, t: [[20260901, 30, 1, 9000, 0, 0]] }] }, ex), '11680', CB.xyIndex(src === 'o' ? { b: [['가동', j, '옛이름', 2001, 30, 127.123, 37.654]] } : null, src === 'a' ? { d: [['가동', '옛이름', j, 127.123, 37.654]] } : null))[0];
  t(b.lat === null && b.lng === null && b.n === 1 && b.name === '옛이름', '공공 자리 문서의 자리 없는 건물에 예전 좌표를 쓰지 않음 ' + JSON.stringify(ex) + src + j, b); }
for (const g of ['11680', '47760', '50110']) for (const j of ['10-2', '산10-2']) for (const src of ['o', 'a']) { const two = [['가람동', 127.123456, 37.456789], ['누리동', 127.123751, 37.45692]], mk = T => CB.buildings({ ex: 1, units: [{ d: '가동', j, nm: '', t: [[20260901, 30, 1, 9000, 0, 0]] }] }, g, CB.xyIndex(src === 'o' ? { ex: 1, b: T.map(x => ['가동', j, x[0], 2001, 30, x[1], x[2]]) } : null, src === 'a' ? { ex: 1, d: T.map(x => ['가동', x[0], j, x[1], x[2]]) } : null))[0], a = mk(two), b = mk(two.slice().reverse()), c = mk(two.slice(0, 1));
  t([a, b].every(x => x.lat === null && x.name === '' && x.n === 1) && c.lat === 37.456789, '같은 지번에 공식 후보가 둘이면 어느 쪽도 고르지 않음(차례와 상관없이), 하나면 씀 ' + g + j + src, [a, b, c]); }
  const b = CB.buildings(D, '11680', CB.xyIndex(o, a))[0]; t(b && b.ex && b.many === many && b.lat === 37.654321, `빌려 온 자리의 안내(${src}, ${many})`, b);
}
{ const q = CB.buildings(Object.assign({}, doc, { ex: 1, pn: { '다라동|9903-4|': 4 } }), '11680', CB.xyIndex(Object.assign({}, offi, { ex: 1 }), apt)), c = q.find(b => b.jibun === '9903-4'); t(c.lng === 127.1234567 && c.lat === 37.5432109 && c.ex && c.many === 4, '실제 건물 자리 자료(ex)는 자릿수를 줄이지 않음 · 주 건물 동 수', c); }
t(Cc.xySrc === 'p' && Cc.lng === 127.123 && Cc.lat === 37.543, '엔진이 넣은 건물 좌표(units.xy)가 있으면 그것 먼저 · 소수 셋째 자리', [Cc.lng, Cc.lat]);
const st = A.st;
t(st.n === 5 && st.np === 4, '건수: 전체 5건 · 지분 뺀 일반 거래 4건', st);
const want = CB.med([9000 / 30, 14000 / 40, 8000 / 30, 15000 / 50].map(v => v * 3.305785));
t(Math.abs(st.um - want) < 1e-9, '전용 3.3㎡당 가운데값 = 금액 ÷ 전용 × 3.305785(지분 뺌, 직거래 포함)', [st.um, want]);
t(st.last === 20260510 && st.first === 20240801 && st.lastAmt === 9000, '최근 거래 날짜·금액, 첫 거래', st);
t(Bb.st.um == null && Bb.st.n === 2, '일반 거래 3건 미만이면 가운데값 없음', Bb.st);
const R = CB.rows(A);
t(R.length === 5 && R[0].date === 20260510 && R[1].nh && R[1].direct && R[3].share, '호실 거래 한 건씩 최근 순 · 신고가·직거래·지분 표시', R.map(r => [r.date, r.nh, r.direct, r.share]));
t(Math.abs(R[0].up - 9000 / 30 * 3.305785) < 1e-9 && Math.abs(R[0].um - 300) < 1e-9, '줄마다 ㎡당·3.3㎡당');
const S = CB.series(A, doc.hm);
t(S && S.months[0] === '202605' && S.months.length === 4 && Math.round(S.a[0]) === Math.round(1000 * 3.305785) && S.a[2] === 0, '달별 시세: s 칸 0 = hm 달, ㎡당 × 3.305785, 0 = 거래 없음', S);
t(CB.find(L, '가나동 9901-1')[0] === A && CB.find(L, '9902')[0] === Bb, '지번으로 찾기(동+지번, 지번만)');
t(CB.find(L, '시험타워 상가')[0] === A && CB.find(L, '시험아파트 상가 시세')[0] === Bb, '건물 이름으로 찾기(상가·시세 낱말은 빼고)');
t(CB.find(L, '가나동 상가').length === 0, "동 이름만 적으면 건물이 아니라 동 요약으로('가나동'이 든 이름을 찾지 않음)");
const jm = CB.jibunMap(doc);
t(CB.jibunFor(jm, { k: 'c', dong: '가나동', date: 20260510, amt: 9000, area: 30.0, floor: 3 }) === '9901-1', '동 카드 상가 목록 줄에 지번 잇기(동·계약일·금액, 가까운 면적)');
t(CB.jibunFor(jm, { k: 'g', dong: '가나동', date: 20260510, amt: 9000, area: 30, floor: 3 }) === '', '통건물 줄에는 지번을 붙이지 않음');
t(CB.jibunFor(jm, { k: 'c', dong: '가나동', date: 20260510, amt: 9000, area: 45, floor: 3 }) === '', '면적이 1㎡ 넘게 다르면 잇지 않음');
/* 이번 달 신고 거래 이어 붙이기(12/26 D) */
{
  const tx = { comm: [{ date: '20261208', dong: '가나동', jibun: '9901-1', sub: '업무', zone: '일반상업', area: 30, floor: 9, amt: 9900, direct: 0, share: 0 }, { date: '20261210', dong: '마바동', jibun: '9905', sub: '판매', zone: '', area: 15, floor: 1, amt: 3000 }, { date: '20261211', dong: '가나동', jibun: '9**', area: 10, amt: 100 }, { date: '20261101', dong: '가나동', jibun: '9901-1', area: 30, amt: 9000 }],
    bldg: [{ date: '20261221', dong: '가나동', jibun: '1**', sub: '숙박', zone: '', area: 800, land: 300, amt: 900000 }], indu: [] };
  const m = CB.mergeTx(Object.assign({}, doc, { to: '202611' }), tx.comm);
  const A2 = CB.buildings(m, '11680', xy).find(b => b.jibun === '9901-1'), N2 = CB.buildings(m, '11680', xy).find(b => b.jibun === '9905');
  t(A2.n === 6 && A2.st.last === 20261208 && N2 && N2.n === 1 && m.toDay === '20261210', '구분상가 건물에 이번 달 거래 붙임(없던 건물은 새로, 가린 지번·지난달 거래는 넣지 않음)', [A2.n, A2.st.last, N2 && N2.n]);
  t(doc.units[0].t.length === 5, '원래 문서는 그대로');
  const md = CB.mergeDoc(Object.assign({}, doc, { to: '202611', tr: { c: [[20261120, '가나동', '9901-1', '업무', '', 30, null, 3, 9000, 0, 2010]], g: [] } }), tx);
  t(md.tr.c[0][0] === 20261211 && md.tr.c.length === 4 && md.tr.g[0][0] === 20261221 && md.tr.g[0][2] === '1**' && md.toDay === '20261221', '내 집 상가 화면: 최근 거래 목록 앞에 이번 달 거래(구분·통건물)', md.tr);
  t(/CB\.mergeDoc\(doc, \{ comm: c \|\| \[\], bldg: b \|\| \[\], indu: i \|\| \[\] \}\)/.test(read('assets/comm-view.js')) && /trade-list\.js\?v=\d+"><\/script>\s*<script src="\.\.\/assets\/comm-bldg\.js\?v=\d+"><\/script>\s*<script src="\.\.\/assets\/comm-view\.js/.test(read('mine/index.html')), '내 집 상가 화면이 같은 함수로 이어 붙임');
  t(/CB\.mergeTx\(doc, r \|\| \[\]\)/.test(read('map/index.html')), '지도 구분상가 건물도 이번 달 거래까지');
}
/* 내 비서 comm_price bldg — 같은 자료·같은 계산 */
(async () => {
  const E = { loadNR: (f, code) => Promise.resolve(f === 'comm' ? doc : f === 'offi' ? { units: [{ d: '가나동', j: '9901-1', n: '시험타워' }] } : null), CBLD: CB };
  const r = await AT.commPrice({ code: '11680', dong: '가나동', bldg: '9901-1' }, E);
  t(r && r.ok && r.value.unit_med === Math.round(st.um) && r.value.n === 4 && r.value.n_all === 5 && r.value.last === 20260510, '비서 comm_price bldg = 지도 건물 카드와 같은 값', r && r.value);
  t(r && /시험타워/.test(r.value.head) && /전용 3\.3㎡당 가운데값/.test(r.value.head) && /최근 거래 2026\.05\.10/.test(r.value.head), '비서 첫 문장: 건물 이름·3.3㎡당 가운데값·최근 거래 날짜', r && r.value.head);
  const r2 = await AT.commPrice({ code: '11680', bldg: '시험타워' }, E);
  t(r2 && r2.ok && r2.value.bldg.jibun === '9901-1', '비서: 건물 이름으로도', r2 && r2.value);
  const r3 = await AT.commPrice({ code: '11680', bldg: '없는빌딩' }, E);
  t(r3 && !r3.ok && r3.why === 'nomatch', '못 찾으면 그렇다고(통건물은 지번이 가려져 건물 단위가 없다고)', r3);
  t(AT.DEFS.comm_price.args.bldg && AT.DEFS.comm_price.args.bldg.type === 'str', 'comm_price 인자 bldg');
  /* 화면 연결 */
  const map = read('map/index.html'), asst = read('assistant/index.html'), sw = read('sw.js');
  t(/<script src="\.\.\/assets\/comm-bldg\.js\?v=\d+"><\/script>/.test(map) && /<script src="\.\.\/assets\/comm-bldg\.js\?v=\d+"><\/script>\s*<script src="\.\.\/assets\/asst-tool-comm\.js\?v=\d+">/.test(asst) && /'\.\/assets\/comm-bldg\.js\?v=\d+'/.test(sw), '지도·비서 화면에 comm-bldg.js, 미리 저장 목록');
  t(/function cEnsure\(gs\)/.test(map) && /J\(DATA \+ 'comm\/' \+ g \+ '\.json'\)/.test(map), '지도: 구 상가 파일(comm) 받아 건물 목록');
  t(/MAP\.zoom\(\) >= 16\) for \(const g in CF\)/.test(map), '지도: 확대 16부터 구분상가 건물 점');
  t(/if \(it\.cb\) return openCommBldgCard\(it\);/.test(map) && /function openCommBldgCard\(b\)/.test(map) && /function cbChart\(\)/.test(map) && /function cbTrades\(\)/.test(map), '건물 카드: 대표 시세·그래프·호실 거래 목록');
  t(/id="cbBox"/.test(map) && /function cbDraw\(\)/.test(map), "동 카드 '구분상가 건물별' 목록(위치 없는 건물도)");
  t(/r\.jibun = CB\.jibunFor\(cf\.jm/.test(map), '동 카드 상가 거래 줄에 구분상가 지번');
  t(/out\.cb = CB\.find\(/.test(map) && /data-cbk="\$\{esc\(b\.key\)\}"/.test(map) && /구분상가\(집합건물\) 도 지번으로|구분상가\(집합건물\)도 지번으로/.test(map), '찾기: 건물 이름·지번(지번 찾기에도)');
  t(/구분상가는 지번으로 찾을 수 있어요/.test(map) && !/단독·다가구·상가·건물·토지 거래는 국토교통부가 지번을 가려 공개해서 지번으로는 찾을 수 없어요/.test(map), '안내 문구: 통건물·공장·토지만 지번이 가려짐');
  console.log(`구분상가 건물 단위: ${ok}개 통과, ${bad}개 실패`);
  process.exit(bad ? 1 : 0);
})();
