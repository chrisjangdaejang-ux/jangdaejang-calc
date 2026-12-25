/* 개별 부동산 검색 전국 실사용 시험(운영 서버·공개 자료 — 네트워크 필요, CI 자동 시험 아님): node tools/prop-search-live.js [시·도당 표본 수=2]
   대표 12/26 05:20 7번 '전국 17개 시도 × 모든 부동산 유형 × 입력형·지도·AI'. 실제 지번은 이 파일에 적지 않고, 실행할 때마다 공개 자료(jangdaejang-data)에서 무작위로 고름.
   시·도마다:
     ① 지번 검색 — 공개 자료(빌라·오피스텔·구분상가·아파트 전월세)의 건물 지번 → prop-core get → 필지 찾음 · 같은 지번 · 같은 동 · 이 건물 확정 실거래 1건 이상
     ② 도로명 검색 — ①에서 받은 도로명 주소로 다시 → 같은 필지 고유번호
     ③ 지도 누르기 — ①의 좌표(서버가 돌려줄 때) 또는 동 가운데 좌표 → 좌표로 필지(서버 xy 배포 뒤부터)
   결과: 시·도 × 시험별 통과/실패 표와 실패 사례(지번은 '번지 가림'으로만 출력). 종료 코드 = 실패 수(0 이면 모두 통과). */
'use strict';
const P = require('../assets/prop-core.js');
const API = 'https://script.google.com/macros/s/AKfycbyFwqwleAfwHoVSfWHyFVnszvc0fCjsG-WcEVkxRqUz_FmmL4bL-RymfPc3Eh_aNcrRpQ/exec';
const D = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/';
const PER = Math.max(1, +process.argv[2] || 2);
const C = {}; const J = u => C[u] || (C[u] = fetch(u).then(r => r.ok ? r.json() : null).catch(() => null));
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const E = { today, ixP: () => J(D + 'index.json'), loadNR: (f, c) => J(D + f + '/' + c + '.json'),
  landAddrFull: a => fetch(API + '?action=landAddr&full=1&addr=' + encodeURIComponent(a)).then(r => r.json()).catch(() => null),
  landXY: xy => fetch(API + '?action=landAddr&full=1&xy=' + xy[0] + ',' + xy[1]).then(r => r.json()).catch(() => null),
  vwLand: async () => null, parcelTx: async () => [] };
const SIDO = ['서울특별시', '부산광역시', '대구광역시', '인천광역시', '광주광역시', '대전광역시', '울산광역시', '세종특별자치시', '경기도', '강원특별자치도', '충청북도', '충청남도', '전북특별자치도', '전라남도', '경상북도', '경상남도', '제주특별자치도'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const hide = s => String(s || '').replace(/(산\s*)?\d+(-\d+)?(\s*번지)?/g, '○');

async function samples(ix, sd) {
  const GJ = /^(동구|서구|남구|북구|광산구)$/;   // 전남광주통합특별시 안의 옛 광주광역시 구
  const codes = Object.keys(ix.sgg).filter(c => { const g = ix.sgg[c], sn = String(g.sido || ''); if (/전남광주/.test(sn)) return sd === '광주광역시' ? GJ.test(g.name) : sd === '전라남도' && !GJ.test(g.name); return sn.replace(/\s/g, '') === sd || (sd === '광주광역시' && /광주광역시/.test(sn)) || (sd === '전라남도' && /전라남도/.test(sn)); });
  const out = [];
  for (let t = 0; t < 12 && out.length < PER; t++) {
    const c = pick(codes); if (!c) break;
    const f = pick(['villa', 'offi', 'comm', 'rent/v', 'rent']);
    const doc = await J(D + f + '/' + c + '.json'); if (!doc) continue;
    const L = (doc.b || doc.units || []).map(x => Array.isArray(x) ? { d: x[0], j: x[3] } : { d: x.d, j: x.j }).filter(x => x.d && /^\d+(-\d+)?$/.test(String(x.j || '')));
    if (!L.length) continue;
    const s = pick(L); out.push({ code: c, sgg: ix.sgg[c].name, sido: ix.sgg[c].sido, d: s.d, j: s.j, f });
  }
  return out;
}

(async () => {
  const ix = await J(D + 'index.json'); if (!ix) { console.log('공개 자료 색인을 못 받음'); process.exit(1); }
  const res = []; let fails = 0;
  for (const sd of SIDO) {
    const S = await samples(ix, sd);
    if (!S.length) { res.push([sd, '표본 없음', '', '', '']); continue; }
    for (const s of S) {
      const q = `${s.sido} ${s.sgg} ${s.d} ${s.j}`;
      const o = await P.get(q, E).catch(e => ({ ok: false, why: 'ex ' + e.message }));
      const okJ = o.ok && P.normJ(o.jibun) === P.normJ(s.j) && String(o.label).indexOf(String(s.d).split(' ').pop()) >= 0;
      const okX = o.ok && !!o.exact && o.exact.rows.length > 0;
      let okR = null, okXY = null;
      if (o.ok && o.road) { const r = await P.get(o.full.split(' ')[0] + ' ' + o.road, E).catch(() => null); okR = !!(r && r.ok && (r.pnu === o.pnu || r.road === o.road)); }   // 한 건물이 여러 필지에 걸치면 도로명은 대표 지번으로 — 같은 도로명이면 같은 건물
      const xy = o.ok && o.xy;
      if (xy) { const r = await P.get({ xy }, E).catch(() => null); okXY = !!(r && r.ok && r.sgg === o.sgg); }
      const row = [sd, `${s.sgg} ${s.d} (${s.f})`, okJ ? '통과' : '실패(' + (o.why || hide(o.label)) + ')', okX ? `통과(${o.exact.rows.length}건)` : '실패', okR == null ? '도로명 없음' : okR ? '통과' : '실패', okXY == null ? '좌표 없음(서버 배포 전)' : okXY ? '통과' : '실패'];
      fails += [okJ, okX, okR !== false, okXY !== false].filter(x => !x).length;
      res.push(row); console.log(row.join(' | '));
    }
  }
  console.log(`\n실패 ${fails}건 · 표본 ${res.length}건 · ${today}`);
  process.exit(Math.min(fails, 100));
})();
