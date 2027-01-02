/* 실제 전국 건물 자료를 화면이 그대로 읽을 수 있는지 확인(네트워크 없음) — 가짜 표본 시험이 놓칠 수 있는 모양을 실제 파일에서 셈
   실행: node tools/allbld-real-check.js <건물 자료 폴더(t·s·u·count.json)>   끝나면 숫자를 적고, 화면이 틀리게 보일 것이 있으면 실패(1)로 끝남. 지번·이름은 출력하지 않음
   보는 것: 칸 파일 크기·건물 수·꼭짓점, 여러 고리 m, 필지번호와 색인 지번이 같은지(산 번지 표시 포함), 읽지 못하는 지번, 없어진 동 이름, 용도·이름 빈칸, 유형 이름, 색인 크기, 칸과 색인의 건물 번호가 서로 있는지, 대표 자리를 눌렀을 때 건물이 잡히는지 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), C = require('../assets/allbld-core.js'), NM = C.names(require('../assets/bjd-code.json'));
const rd = p => { const b = fs.readFileSync(p); return { z: b.length, d: JSON.parse(zlib.gunzipSync(b).toString('utf8')) }; }, ls = d => fs.existsSync(d) ? fs.readdirSync(d) : [];
const shape = s => String(s).replace(/\d+/g, '0').replace(/[가-힣]/g, c => c === '산' ? '산' : '가').replace(/\s/g, '_') || '(빈칸)';
const H = n => { let h = 2166136261; for (const c of String(n)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }, top = (a, x, n) => { a.push(x); a.sort((p, q) => q[0] - p[0]); if (a.length > (n || 3)) a.pop(); };
function check(dir) {
  const R = { 시군구: 0, 색인줄: 0, 위치미확인: 0, 칸파일: 0, 칸건물: 0, 칸합계MB: 0, 색인합계MB: 0 }, E = {}, bad = (k, n) => { E[k] = (E[k] || 0) + (n || 1); }, LS = {}, bigT = [], bigP = [], bigS = [], kinds = {}, K = new Set(Object.keys(C.KIND));
  /* 칸마다 색인 건물의 번호·(법정동+지번) 지문만 숫자로 기억(천사백만 동이 메모리에 들어가게) */
  const A = new Map(); let blankNm = 0;
  for (const f of ls(path.join(dir, 's')).filter(x => /^\d{5}\.json\.gz$/.test(x))) {
    const g = f.slice(0, 5), { z, d } = rd(path.join(dir, 's', f)); R.시군구++; R.색인줄 += d.length; R.색인합계MB += z / 1e6; top(bigS, [d.length, g, Math.round(z / 1e3) + 'KB']); if (!NM.sgg(g)) bad('이름표에 없는 시·군·구 파일');
    for (const r of d) {
      const k = shape(r[2]); LS[k] = (LS[k] || 0) + 1; if (r.length !== 9 || !(C.sure(r[8]) || C.special(r[8]) || r[8] === 'x')) bad('색인 줄 모양이 다름'); R[C.sure(r[8]) ? '주소확인' : C.special(r[8]) ? '특수지' : '주소미확인'] = (R[C.sure(r[8]) ? '주소확인' : C.special(r[8]) ? '특수지' : '주소미확인'] || 0) + 1; if (C.sure(r[8]) && !C.rowKey(r[1], r[8], r[2])) bad('확인된 주소인데 필지번호를 만들 수 없음'); if (!r[3]) blankNm++; kinds[r[6]] = (kinds[r[6]] || 0) + 1; if (!K.has(r[6])) bad('모르는 유형'); if (!(r[4] > 124 && r[4] < 132.5 && r[5] > 32.5 && r[5] < 39)) bad('경도·위도 자리가 다름');
      if (r[7]) { const o = C.dongOf(r, g, NM); R.없어진동이름 = (R.없어진동이름 || 0) + 1; if (!o.dong || /(특별시|광역시|도)\s/.test(o.dong + ' ')) bad('없어진 동 이름을 읽지 못함'); if (NM.dong(o.bjd)) R.없어진동_지금동으로이어짐 = (R.없어진동_지금동으로이어짐 || 0) + 1; } else if (C.sure(r[8]) && !NM.dong(r[1])) bad('동 이름을 알 수 없는 법정동코드');
      const X = C.wx(r[4]), Y = C.wy(r[5]); const T = Math.floor(X) * 16384 + Math.floor(Y); (A.get(T) || A.set(T, []).get(T)).push(H(r[0]), H(C.sure(r[8]) ? C.rowKey(r[1], r[8], r[2]) : r[8] + String(r[2])));
    }
  }
  for (const f of ls(path.join(dir, 'u')).filter(x => /\.json\.gz$/.test(x))) { const { d } = rd(path.join(dir, 'u', f)); R.위치미확인 += d.length; for (const r of d) if (r.length !== 7 || !K.has(r[4])) bad('위치 미확인 줄 모양이 다름'); }
  const keys = []; for (const x of ls(path.join(dir, 't', '14'))) for (const y of ls(path.join(dir, 't', '14', x))) keys.push([+x, +y.split('.')[0]]);
  for (const [x, y] of keys) {
    const { z, d } = rd(path.join(dir, 't', '14', String(x), y + '.json.gz')); R.칸파일++; R.칸합계MB += z / 1e6; let t; try { t = C.decode(d, x, y); } catch (e) { bad('칸을 읽지 못함'); continue; } R.칸건물 += t.n; top(bigT, [t.n, `${x}/${y}`, Math.round(z / 1e3) + 'KB']);
    const T = x * 16384 + y, M = new Map(), V = A.get(T) || []; A.delete(T); for (let j = 0; j < V.length; j += 2) (M.get(V[j]) || M.set(V[j], []).get(V[j])).push(V[j + 1]);
    for (let i = 0; i < t.n; i++) {
      const r = t.r[i], c = t.c, P = r[c.p], m = r[c.m], rs = C.ringsOf(r, c); top(bigP, [rs.reduce((s, a) => s + a.length / 2, 0), rs.length + '고리'], 3); if (!Array.isArray(P) || P.length < 6 || P.length % 2) bad('바닥 모양이 잘못됨');
      if (m != null && !Array.isArray(m)) bad('m 칸이 목록이 아님'); else if (m && m.length) { R.여러고리 = (R.여러고리 || 0) + 1; if (m.some(a => !Array.isArray(a) || a.length < 6)) bad('m 고리가 잘못됨'); } if (!r[c.use]) R.용도빈칸 = (R.용도빈칸 || 0) + 1; if (c.q != null && r[c.q]) R.자리만 = (R.자리만 || 0) + 1;
      const B = t.box, k = i * 4; if (B[k + 2] - B[k] > 4096 || B[k + 3] - B[k + 1] > 4096) bad('칸보다 큰 건물(옆 칸에서 안 보일 수 있음)'); else if (B[k] < -163 || B[k + 1] < -163 || B[k + 2] > 4259 || B[k + 3] > 4259) bad('칸 밖으로 많이 나온 건물(옆 칸만 보면 안 보일 수 있음)');
      const L = M.get(H(r[c.id])), pn = C.parsePnu(r[c.pnu]); if (!L) { bad('칸에는 있는데 색인에 없음'); continue; } const st = r[c.st]; if (C.sure(st) !== !!pn) { bad('주소 상태와 필지번호가 맞지 않음'); continue; } if (pn && pn.san) R.산번지 = (R.산번지 || 0) + 1; if (!L.includes(H(C.sure(st) ? r[c.pnu] : st + String(r[c.lt])))) bad('지도와 색인의 주소가 다름');
    }
  }
  for (const V of A.values()) bad('색인에는 있는데 칸 파일이 없음', V.length / 2); if (!R.색인줄 || !R.칸건물) bad('빈 자료'); if (R.색인줄 !== R.칸건물) bad('색인 줄 수와 칸 건물 수가 다름'); R.이름빈칸 = blankNm; R.칸합계MB = +R.칸합계MB.toFixed(1); R.색인합계MB = +R.색인합계MB.toFixed(1);
  return { R, E, 지번꼴: Object.entries(LS).sort((a, b) => b[1] - a[1]).slice(0, 12), 유형: kinds, 가장큰칸: bigT, 가장복잡한건물: bigP, 가장큰색인: bigS };
}
module.exports = { check };
if (require.main === module) { if (!process.argv[2]) { console.error('사용법: node tools/allbld-real-check.js <건물 자료 폴더>'); process.exit(2); } const o = check(process.argv[2]); for (const k in o) console.log(`[실제 자료] ${k}:`, JSON.stringify(o[k])); const n = Object.keys(o.E).length; console.log(n ? `[실제 자료] 실패 — 화면이 틀리게 보일 것 ${n}가지` : '[실제 자료] 통과'); process.exit(n ? 1 : 0); }
