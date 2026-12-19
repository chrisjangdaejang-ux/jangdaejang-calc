/* 지도 화면(map/)용 시·도 경계 상자와 시·군·구 가운데 좌표 만들기
   실행: node tools/map-bounds.js [자료 폴더, 기본 /tmp/dchk/data]
         node tools/map-bounds.js ref <엔진 저장소 폴더>   ← tools/map-geo-ref.json(행정동 대조표)을 새로 만들 때만
   공개 자료의 단지 좌표(data/sNN_xy.json)를 읽어서 assets/map-geo.json 을 쓴다. (점수·시세 값은 넣지 않음 — 위치만)
   - sido[id] = { b: [서, 남, 동, 북] 좌표를 모두 담는 상자(조금 여유), c: [경도, 위도] 단지 좌표 중앙값 }
   - sgg[구코드] = [경도, 위도] 그 시·군·구 단지 좌표 중앙값 (구 묶음 말풍선 자리 · '지도에서 보기' 자리)
   - 단지 좌표가 없는 시·군·구(아파트 단지가 적은 군 — 곡성·신안·울릉·군위 등)는 빠지면 지도가 서울로 열렸다(2026-12-19).
     그래서 행정안전부 법정동코드의 시·군·구(assets/bjd.json) 전부를 채운다:
       ① assets/xy/{시·도}.json(실거래 공동주택 주소 → 공공 지오코딩) 그 시·군·구 좌표 중앙값 — 위 단지 좌표와 같은 '집 있는 곳' 기준
       ② 그것도 없으면(옹진군) 공개 실거래 자료(자료 폴더의 rent/{a,v,o,d}·villa/h·offi/{코드}.json)에서 거래가 가장 많은 읍·면의
          통계청 SGIS 행정동 가운데 점(tools/map-geo-ref.json emd) — 옹진군은 영흥면(육지와 다리로 이어지고 거래가 가장 많음)
       ③ 실거래 자료도 없으면 SGIS 행정동 점 중 그 군 넓이 가운데에 가장 가까운 점
     어느 쪽으로 채웠는지 fill[코드] = 'xy' | 'trade' | 'sgis' 로 남긴다. 손으로 짐작한 좌표는 넣지 않는다.
     ②를 쓰려면 자료 폴더에 그 군의 실거래 파일이 있어야 한다(없으면 경고하고 ③).
   - nm[코드] = 시·군·구 이름(지도 자료 목록에 없는 군도 이름을 보여 주려고)
   - sd[시·도 앞 두 자리] = 지도 시·도 id(s00…) — 코드만으로 시·도를 찾기(모르는 코드면 시·도 가운데로)
   - alias[예전 코드] = 지금 코드(전라남도 46·광주광역시 29 → 전남광주통합특별시 12, 강원 42 → 51, 전북 45 → 52, 군위 47720 → 대구 27720)
     둘 이상으로 나뉜 곳(인천 중구·동구·서구, 화성시)은 한 곳으로 정할 수 없어 넣지 않는다 → 지도는 그 시·도 가운데 + 안내.
   단지 좌표가 바뀌거나 새 시·도가 생기면 다시 실행한다. 지도는 이 파일이 없어도 시·도 파일을 모두 읽어 동작한다(느릴 뿐). */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const REF = path.join(__dirname, 'map-geo-ref.json');
const med = a => { const v = a.slice().sort((x, y) => x - y), n = v.length; return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2; };
const r5 = v => Math.round(v * 1e5) / 1e5;
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8'));

/* ---------- 행정동 대조표 만들기(엔진 data/emd_center.json = 통계청 SGIS 행정동 경계 가운데 점, 공공누리 제1유형) ---------- */
function makeRef(engine) {
  const E = rd(path.join(engine, 'data', 'emd_center.json'));
  const OLD = rd(path.join(engine, 'scripts', 'sgg_codes_fallback.json'));   // 예전 코드 → [시·도, 이름]
  const BJ = rd(path.join(ROOT, 'assets', 'bjd.json'));
  const by = {};
  for (const [k, p] of Object.entries(E.rows || {})) { const c = k.split('|')[0]; if (Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])) (by[c] = by[c] || []).push(p); }
  const ref = { _doc: 'tools/map-bounds.js ref 로 만든 대조표. 시·군·구별 행정동 가운데 점의 상자(b)와 넓이 가운데에 가장 가까운 행정동 점(m). 손으로 고치지 말 것',
    src: E.src, url: E.url, ver: E.ver, at: E.at, sgg: {}, sido: {}, alias: {}, emd: {} };
  for (const [c, ps] of Object.entries(by)) {
    const xs = ps.map(p => p[0]), ys = ps.map(p => p[1]);
    const w = ps.map(p => (p[2] > 0 ? p[2] : 1)), W = w.reduce((a, b) => a + b, 0);
    const cx = ps.reduce((a, p, i) => a + p[0] * w[i], 0) / W, cy = ps.reduce((a, p, i) => a + p[1] * w[i], 0) / W;
    const k = Math.cos(cy * Math.PI / 180);
    let best = ps[0], bd = Infinity; for (const p of ps) { const d = ((p[0] - cx) * k) ** 2 + (p[1] - cy) ** 2; if (d < bd) { bd = d; best = p; } }
    (ref.emd[c] = {}); for (const [k, p] of Object.entries(E.rows)) if (k.split('|')[0] === c && Array.isArray(p)) ref.emd[c][k.split('|')[1]] = [r5(p[0]), r5(p[1])];
    ref.sgg[c] = { b: [r5(Math.min(...xs)), r5(Math.min(...ys)), r5(Math.max(...xs)), r5(Math.max(...ys))], m: [r5(best[0]), r5(best[1])], n: ps.length };
    const sd = c.slice(0, 2), s = ref.sido[sd];
    ref.sido[sd] = s ? [Math.min(s[0], ref.sgg[c].b[0]), Math.min(s[1], ref.sgg[c].b[1]), Math.max(s[2], ref.sgg[c].b[2]), Math.max(s[3], ref.sgg[c].b[3])] : ref.sgg[c].b.slice();
  }
  /* 예전 코드 → 지금 코드: 같은 이름의 시·군·구가 지금 시·도(새 앞자리)에 딱 하나 있을 때만 */
  const NEWSD = { '29': '12', '46': '12', '42': '51', '45': '52', '47720': '27' };
  for (const [old, [, nm]] of Object.entries(OLD)) {
    if (BJ.g[old]) continue;                                   // 지금도 쓰는 코드
    const to = NEWSD[old] || NEWSD[old.slice(0, 2)]; if (!to) continue;   // 나뉜 곳(28110·28140·28260·41590)은 넣지 않음
    const hit = Object.keys(BJ.g).filter(c => c.slice(0, 2) === to && BJ.g[c] === nm);
    if (hit.length === 1) ref.alias[old] = hit[0];
  }
  fs.writeFileSync(REF, JSON.stringify(ref));
  console.log(`행정동 대조표: 시·군·구 ${Object.keys(ref.sgg).length}곳, 예전 코드 ${Object.keys(ref.alias).length}개 → ${REF}`);
}

/* 공개 실거래 자료에서 읍·면별 거래 수 → 가장 많은 곳 {name, n, all} (파일이 없으면 null) */
function topTown(dir, code) {
  const files = ['rent/a', 'rent/v', 'rent/o', 'rent/d', 'villa/h', 'offi'].map(p => path.join(dir, p, code + '.json')).filter(f => fs.existsSync(f));
  if (!files.length) { console.warn(`경고: ${code} 실거래 파일이 자료 폴더에 없어 행정동 넓이 규칙으로 채움 — ${dir}/rent/v/${code}.json 등을 받아 두고 다시 실행`); return null; }
  const cnt = {};
  const isDeal = x => Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 19000101 && x[0] <= 20991231;
  const deals = v => !Array.isArray(v) ? 0 : isDeal(v) ? 1 : v.reduce((a, x) => a + deals(x), 0);
  const town = dong => String(dong || '').trim().split(/\s+/)[0];
  for (const f of files) {
    const j = rd(f);
    for (const u of j.units || []) { const t = town(u[0]), n = deals(u); if (t && n) cnt[t] = (cnt[t] || 0) + n; }
    for (const [k, v] of Object.entries(j.ta || {})) { const t = town(k.split('|')[0]), n = deals(v); if (t && n) cnt[t] = (cnt[t] || 0) + n; }
  }
  const all = Object.values(cnt).reduce((a, b) => a + b, 0), best = Object.entries(cnt).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  return best ? { name: best[0], n: best[1], all } : null;
}

/* ---------- 지도 좌표 파일 만들기 ---------- */
function makeGeo(dir) {
  const IX = rd(path.join(dir, 'index.json'));
  const BJ = rd(path.join(ROOT, 'assets', 'bjd.json'));
  const RF = rd(REF);
  const out = { _doc: 'tools/map-bounds.js 로 만든 파일(단지 좌표의 상자·중앙값, 빈 시·군·구는 공동주택 좌표 → 행정동 점으로 채움). 손으로 고치지 말 것', sido: {}, sgg: {}, fill: {}, nm: {}, sd: {}, alias: RF.alias || {} };
  const bySgg = {}, box = {};
  for (const s of IX.sido) {
    const f = path.join(dir, s.xy || (s.id + '_xy.json'));
    if (!fs.existsSync(f)) continue;
    const xy = rd(f).xy || {};
    const xs = [], ys = [];
    for (const [k, p] of Object.entries(xy)) {
      if (!Array.isArray(p) || !isFinite(p[0]) || !isFinite(p[1])) continue;
      xs.push(p[0]); ys.push(p[1]);
      const code = k.split('|')[0];
      (bySgg[code] = bySgg[code] || [[], []])[0].push(p[0]); bySgg[code][1].push(p[1]);
    }
    if (!xs.length) continue;
    box[s.id] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    out.sido[s.id] = { c: [r5(med(xs)), r5(med(ys))] };
  }
  for (const [code, [xs, ys]] of Object.entries(bySgg)) out.sgg[code] = [r5(med(xs)), r5(med(ys))];
  /* 시·도 앞 두 자리 → 지도 시·도 id (법정동코드 시·도 이름 = 지도 자료 시·도 이름) */
  for (const [sd2, names] of Object.entries(BJ.sd)) { const s = IX.sido.find(x => x.name === names[0]); if (s) out.sd[sd2] = s.id; }
  /* 빈 시·군·구 채우기 */
  const XY = {};
  for (const code of Object.keys(BJ.g).sort()) {
    out.nm[code] = BJ.g[code];
    if (out.sgg[code]) continue;
    const sd2 = code.slice(0, 2);
    if (!(sd2 in XY)) { const f = path.join(ROOT, 'assets', 'xy', sd2 + '.json'); XY[sd2] = fs.existsSync(f) ? (rd(f).rows || {}) : {}; }
    const ps = Object.entries(XY[sd2]).filter(([k, p]) => k.split('|')[0] === code && Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])).map(([, p]) => p);
    let top = null;
    if (ps.length) { out.sgg[code] = [r5(med(ps.map(p => p[0]))), r5(med(ps.map(p => p[1])))]; out.fill[code] = 'xy'; }
    else if ((top = topTown(dir, code)) && RF.emd && RF.emd[code] && RF.emd[code][top.name]) { out.sgg[code] = RF.emd[code][top.name].slice(); out.fill[code] = 'trade'; out.town = out.town || {}; out.town[code] = top.name; console.log(`${BJ.g[code]}: 거래가 가장 많은 읍·면 ${top.name}(${top.n}건 / ${top.all})`); }
    else if (RF.sgg[code]) { out.sgg[code] = RF.sgg[code].m.slice(); out.fill[code] = 'sgis'; }
    else console.warn('좌표를 못 채움:', code, BJ.g[code]);
  }
  /* 시·도 상자: 단지 좌표 + 채운 시·군·구 점까지 담게(울릉·옹진 섬 포함) */
  for (const [code, p] of Object.entries(out.sgg)) {
    const id = out.sd[code.slice(0, 2)]; if (!id || !box[id]) continue;
    const b = box[id]; b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]);
  }
  const pad = 0.02;
  for (const [id, b] of Object.entries(box)) out.sido[id] = { b: [r5(b[0] - pad), r5(b[1] - pad), r5(b[2] + pad), r5(b[3] + pad)], c: out.sido[id].c };
  const dst = path.join(ROOT, 'assets', 'map-geo.json');
  fs.writeFileSync(dst, JSON.stringify(out));
  console.log(`시·도 ${Object.keys(out.sido).length}곳, 시·군·구 ${Object.keys(out.sgg).length}곳(채움 ${Object.keys(out.fill).length}: ${Object.entries(out.fill).map(([c, w]) => BJ.g[c] + '=' + w).join(', ')}) → ${dst}`);
}

if (require.main === module) {
  if (process.argv[2] === 'ref') makeRef(process.argv[3] || path.join(ROOT, '..', 'jangdaejang-engine'));
  else makeGeo(process.argv[2] || '/tmp/dchk/data');
}
