/* engine #333 12/23 — 지역 전세가율·월세 수익률 도구(region_lease): 같은 건물 매매·전월세 짝으로 계산(지역 전체 중간값끼리 나눠 '전세가율 141%·231%'가 나오던 것)
   자료: tools/fixtures/lease(창원시 성산구 오피스텔 공개 실거래 사본) · 실행: node tools/region-lease-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const AT = require('../assets/assistant-tools.js'), L = require('../assets/loan-core.js'), G = require('../assets/guide-core.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } else console.log('✓ ' + k); };
const FX = path.join(__dirname, 'fixtures', 'lease'), get = p => { try { return JSON.parse(fs.readFileSync(path.join(FX, p.replace(/\//g, '_') + '.json'), 'utf8')); } catch (e) { return null; } };
const E = { L, G, today: '2026-12-23', loadAux: p => Promise.resolve(get(p)), ixP: () => Promise.resolve(get('index')) };
(async () => {
  const r = await AT.TOOLS.region_lease.run({ kind: 'offi', region: '창원시 성산구' }, E);
  check('창원 성산구 오피스텔: 매매·전세·월세 중간값 + 전세가율·수익률(같은 건물 짝 3곳 이상)', r.ok && r.value.ratio != null && r.value.yield != null && r.tbl.rows.length === 5, r.value);
  check('전세가율은 같은 건물 짝이라 상식 범위(40~110%) — 지역 중간값끼리 나눈 141%·231% 아님', r.value.ratio >= 40 && r.value.ratio <= 110, r.value.ratio);
  check('단순 수익률 계산표(calcView)·기준 줄(짝·세금 전)', r.value.calcView && /단순 수익률/.test(r.value.calcView.result.label) && /같은 건물/.test(r.basis[0]) && /세금·관리비·공실 빼기 전/.test(r.basis[0]));
  const k = await AT.TOOLS.region_lease.run({ kind: 'offi', region: '창원시 성산구', mode: 'rank' }, E);
  check('전세가율 높은 동 순위: 정렬 기준·높은 순·짝 수 표시', k.ok && k.tbl.sort_basis === '전세가율 높은 순' && k.tbl.rows.length >= 1 && k.tbl.rows.every((x, i, a) => i === 0 || parseFloat(a[i - 1][3]) >= parseFloat(x[3])) && k.tbl.rows.every(x => /짝 \d+곳/.test(x[4])), k.tbl);
  const a = await AT.TOOLS.region_lease.run({ kind: 'offi', region: '창원시 성산구', area: 30 }, E);
  check('면적대(전용 30㎡ ±15%)를 주면 그 면적만(거래 수 줄어듦)', a.ok && /26~35㎡|25~35㎡|26~34㎡/.test(a.tbl.cap) && parseInt(a.tbl.rows[0][2]) <= parseInt(r.tbl.rows[0][2]), [a.tbl.cap, a.tbl.rows[0], r.tbl.rows[0]]);
  const x = await AT.TOOLS.region_lease.run({ kind: 'offi', region: '없는시 없는구' }, E);
  check('지역을 못 찾으면 지어내지 않음', !x.ok);
  check('서버 허용 목록·지시문 0-11 에 region_lease', /'region_lease'[\],]/.test(fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8')) && /region_lease 전세가율/.test(fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8')));
/* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 줄 뺌) */
  /* 대표 12/24 22:05: 동에 짝이 없으면 숨기지 않고 시·군·구 전체로(밝힘) */
  { const r2 = await AT.TOOLS.region_lease.run({ kind: 'offi', region: '창원시 성산구', dong: '대방동' }, E);
    check('동에 거래가 없으면 시·군·구 전체로 넓히고 밝힘', r2.ok && /대방동에는 최근 3년 매매·전월세가 함께 신고된 거래가 없어 .*전체로/.test(r2.value.head), r2.value); }
  /* ChatGPT 12/25 00:33 반례: 같은 건물 50㎡ — 매매 2억(2026.12.01)·전세 1억(2025.06.01), 기준 2026.12.25 → 1년 매매는 그대로, 전세가율만 최근 3년 짝(1곳 — 참고)으로 · 표·근거가 같은 기간·짝 수 */
/* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 줄 뺌) */
    const mk = (sd, jd) => ({ today: '2026-12-25', L, G, tradesFor: async k => (/rent/.test(k) ? { sd: '경상남도', gu: '창원시 성산구', dong: '', rows: [{ dong: '중앙동', name: 'A빌', area: 50, dep: 10000, mon: 0, date: jd }] } : { sd: '경상남도', gu: '창원시 성산구', dong: '', rows: [{ dong: '중앙동', name: 'A빌', area: 50, amt: 20000, date: sd }] }) });
    /* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 줄 뺌) */
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
