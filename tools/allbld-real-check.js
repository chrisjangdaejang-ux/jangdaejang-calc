/* 실제 전국 건물 자료를 화면이 그대로 읽을 수 있는지 확인(네트워크 없음) — 가짜 표본 시험이 놓칠 수 있는 모양을 실제 파일에서 셈
   실행: node tools/allbld-real-check.js <건물 자료 폴더(t·s·u·count.json)>   끝나면 숫자를 적고, 화면이 틀리게 보일 것이 있으면 실패(1)로 끝남. 지번·이름은 출력하지 않음
   보는 것: 칸 파일 크기·건물 수·꼭짓점, 여러 고리 m, 필지번호와 색인 지번이 같은지(산 번지 표시 포함), 읽지 못하는 지번, 없어진 동 이름, 용도·이름 빈칸, 유형 이름, 색인 크기, 칸과 색인의 건물 번호가 서로 있는지, 대표 자리를 눌렀을 때 건물이 잡히는지 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), C = require('../assets/allbld-core.js'), NM = C.names(require('../assets/bjd-code.json'));
const rd = p => { const b = fs.readFileSync(p); return { z: b.length, d: JSON.parse(zlib.gunzipSync(b).toString('utf8')) }; }, ls = d => fs.existsSync(d) ? fs.readdirSync(d) : [];
const sha = f => require('crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const shape = s => String(s).replace(/\d+/g, '0').replace(/[가-힣]/g, c => c === '산' ? '산' : '가').replace(/\s/g, '_') || '(빈칸)';
const H = n => { let h = 2166136261; for (const c of String(n)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }, H2 = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) ^ c; } return (a >>> 0) * 2097152 + ((b >>> 0) & 2097151); }, one = (id, key, k, nm) => H2([id, key, k, nm].join('\u0001')), top = (a, x, n) => { a.push(x); a.sort((p, q) => q[0] - p[0]); if (a.length > (n || 3)) a.pop(); };
function check(dir) {
  const R = { 시군구: 0, 색인줄: 0, 위치미확인: 0, 칸파일: 0, 칸건물: 0, 칸합계MB: 0, 색인합계MB: 0 }, E = {}, bad = (k, n) => { E[k] = (E[k] || 0) + (n || 1); }, LS = {}, bigT = [], bigP = [], bigS = [], kinds = {}, K = new Set(Object.keys(C.KIND));
  const cnt = (() => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'count.json'), 'utf8')).sgg || {}; } catch (e) { bad('count.json 을 읽지 못함'); return {}; } })(), UID = new Set(), seenS = {}, seenU = {};
  for (const f of ls(path.join(dir, 'u')).filter(x => /^\d{5}\.json\.gz$/.test(x))) { const g = f.slice(0, 5), { d } = rd(path.join(dir, 'u', f)); seenU[g] = d.length; R.위치미확인 += d.length;
    for (const r of d) { if (r.length !== 7 || !K.has(r[4]) || !(C.sure(r[6]) || C.special(r[6]) || r[6] === 'x') || !r[5]) bad('위치 미확인 줄 모양이 다름'); else if (C.sure(r[6]) && !C.rowKey(r[1], r[6], r[2])) bad('위치 미확인 건물의 주소 상태와 지번이 어긋남'); if (UID.has(r[0])) bad('위치 미확인 건물이 두 번'); UID.add(r[0]); } }
  /* 칸마다 색인 건물 하나하나의 지문(번호·필지번호 또는 상태+원본 지번·유형·이름)만 숫자로 기억 → 지도와 하나씩 짝지어 지움 */
  const A = new Map(); let blankNm = 0;
  for (const f of ls(path.join(dir, 's')).filter(x => /^\d{5}\.json\.gz$/.test(x))) {
    const g = f.slice(0, 5), { z, d } = rd(path.join(dir, 's', f)); R.시군구++; R.색인줄 += d.length; R.색인합계MB += z / 1e6; top(bigS, [d.length, g, Math.round(z / 1e3) + 'KB']); if (!NM.sgg(g)) bad('이름표에 없는 시·군·구 파일');
    const ids = new Set(); seenS[g] = d.length;
    for (const r of d) {
      const k = shape(r[2]); LS[k] = (LS[k] || 0) + 1; if (r.length !== 9 || !(C.sure(r[8]) || C.special(r[8]) || r[8] === 'x')) bad('색인 줄 모양이 다름'); R[C.sure(r[8]) ? '주소확인' : C.special(r[8]) ? '특수지' : '주소미확인'] = (R[C.sure(r[8]) ? '주소확인' : C.special(r[8]) ? '특수지' : '주소미확인'] || 0) + 1; if (C.sure(r[8]) && !C.rowKey(r[1], r[8], r[2])) bad('확인된 주소인데 필지번호를 만들 수 없음'); if (!r[3]) blankNm++; kinds[r[6]] = (kinds[r[6]] || 0) + 1; if (!K.has(r[6])) bad('모르는 유형'); if (!(r[4] > 124 && r[4] < 132.5 && r[5] > 32.5 && r[5] < 39)) bad('경도·위도 자리가 다름');
      if (r[7]) { const o = C.dongOf(r, g, NM); R.없어진동이름 = (R.없어진동이름 || 0) + 1; if (!o.dong || /(특별시|광역시|도)\s/.test(o.dong + ' ')) bad('없어진 동 이름을 읽지 못함'); if (NM.dong(o.bjd)) R.없어진동_지금동으로이어짐 = (R.없어진동_지금동으로이어짐 || 0) + 1; } else if (C.sure(r[8]) && !NM.dong(r[1])) bad('동 이름을 알 수 없는 법정동코드');
      const X = C.wx(r[4]), Y = C.wy(r[5]); const T = Math.floor(X) * 16384 + Math.floor(Y); (A.get(T) || A.set(T, []).get(T)).push(one(r[0], C.sure(r[8]) ? C.rowKey(r[1], r[8], r[2]) : r[8] + String(r[2]), r[6], r[3])); if (ids.has(r[0])) bad('색인에 같은 건물이 두 번'); ids.add(r[0]); if (UID.has(r[0])) bad('지도에 있는 건물이 위치 미확인에도 있음');
    }
  }
  for (const g of new Set([...Object.keys(cnt), ...Object.keys(seenS), ...Object.keys(seenU)])) { const c = cnt[g] || {}; if ((c.ok || 0) !== (seenS[g] || 0)) bad('색인 줄 수가 집계와 다름'); if ((c.u || 0) !== (seenU[g] || 0)) bad('위치 미확인 줄 수가 집계와 다름'); }
  const keys = []; for (const x of ls(path.join(dir, 't', '14'))) for (const y of ls(path.join(dir, 't', '14', x))) keys.push([+x, +y.split('.')[0]]);
  for (const [x, y] of keys) {
    const { z, d } = rd(path.join(dir, 't', '14', String(x), y + '.json.gz')); R.칸파일++; R.칸합계MB += z / 1e6; let t, pre; try { pre = d.r.map(a => [a[d.k.indexOf('pnu')], a[d.k.indexOf('st')]]); t = C.decode(d, x, y); } catch (e) { bad('칸을 읽지 못함'); continue; } R.칸건물 += t.n; top(bigT, [t.n, `${x}/${y}`, Math.round(z / 1e3) + 'KB']);
    const T = x * 16384 + y, M = new Map(), V = A.get(T) || []; A.delete(T); for (const v of V) M.set(v, (M.get(v) || 0) + 1);
    for (let i = 0; i < t.n; i++) {
      const r = t.r[i], c = t.c, P = r[c.p], m = r[c.m], rs = C.ringsOf(r, c); top(bigP, [rs.reduce((s, a) => s + a.length / 2, 0), rs.length + '고리'], 3); if (!Array.isArray(P) || P.length < 6 || P.length % 2) bad('바닥 모양이 잘못됨');
      if (m != null && !Array.isArray(m)) bad('m 칸이 목록이 아님'); else if (m && m.length) { R.여러고리 = (R.여러고리 || 0) + 1; if (m.some(a => !Array.isArray(a) || a.length < 6)) bad('m 고리가 잘못됨'); } if (!r[c.use]) R.용도빈칸 = (R.용도빈칸 || 0) + 1; if (c.q != null && r[c.q]) R.자리만 = (R.자리만 || 0) + 1;
      const B = t.box, k = i * 4; if (B[k + 2] - B[k] > 4096 || B[k + 3] - B[k + 1] > 4096) bad('칸보다 큰 건물(옆 칸에서 안 보일 수 있음)'); else if (B[k] < -163 || B[k + 1] < -163 || B[k + 2] > 4259 || B[k + 3] > 4259) bad('칸 밖으로 많이 나온 건물(옆 칸만 보면 안 보일 수 있음)');
      const [p0, st] = pre[i], pn = C.parsePnu(p0); if (C.sure(st) ? !(pn && pn.san === (st === '2')) : !!p0) { bad('지도의 주소 상태와 필지번호가 맞지 않음'); continue; } if (pn && pn.san) R.산번지 = (R.산번지 || 0) + 1;
      const h = one(r[c.id], C.sure(st) ? p0 : st + String(r[c.lt]), r[c.k], r[c.nm]), q = M.get(h) || 0; if (!q) bad('지도의 건물이 색인과 하나씩 맞지 않음(번호·주소·유형·이름)'); else if (q === 1) M.delete(h); else M.set(h, q - 1);
    }
    for (const q of M.values()) bad('색인의 건물이 지도에 없음', q);
  }
  for (const V of A.values()) bad('색인에는 있는데 칸 파일이 없음', V.length); if (!R.색인줄 || !R.칸건물) bad('빈 자료'); if (R.색인줄 !== R.칸건물) bad('색인 줄 수와 칸 건물 수가 다름'); R.이름빈칸 = blankNm; R.칸합계MB = +R.칸합계MB.toFixed(1); R.색인합계MB = +R.색인합계MB.toFixed(1);
  return { R, E, 지번꼴: Object.entries(LS).sort((a, b) => b[1] - a[1]).slice(0, 12), 유형: kinds, 가장큰칸: bigT, 가장복잡한건물: bigP, 가장큰색인: bigS };
}
/* 통과하면 check.json(장부 지문)을 남김 — 묶음 만들기(엔진 bld_upload.py)가 이 자료의 증거인지 확인 */
/** 이름 묶음 n/ 이 지금 색인에서 나온 것인지 — 같은 도구로 다시 만들어 파일마다 내용을 견줌 → {n: [파일 수, 지문], bad: 까닭|''} */
function names(dir) {
  const os = require('os'), nd = path.join(dir, 'n'), un = (d, f) => { const b = fs.readFileSync(path.join(d, f)); return f.endsWith('.gz') ? zlib.gunzipSync(b) : b; }, h = b => require('crypto').createHash('sha256').update(b).digest('hex'); if (!fs.existsSync(nd)) return { n: [0, ''], bad: '이름 묶음 n/ 이 없음' };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abn-'));
  try { require('./allbld-names-build.js').build(dir, tmp); const A = fs.readdirSync(nd).sort(), B = fs.readdirSync(tmp).sort(), x = require('crypto').createHash('sha256'); let bad = A.join() === B.join() ? '' : '이름 묶음의 파일 목록이 색인에서 만든 것과 다름'; for (const f of A) { const b = un(nd, f); x.update(`${f} ${h(b)}\n`); if (!bad && !b.equals(un(tmp, f))) bad = '이름 묶음의 내용이 색인에서 만든 것과 다름'; } return { n: [A.length, x.digest('hex')], bad }; }
  catch (e) { return { n: [0, ''], bad: '이름 묶음을 확인하지 못함: ' + e.message }; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
/** 확인하고, 통과했을 때만 증거를 남김(먼저 지워 옛 증거가 남지 않게) */
function prove(dir) {
  const cj = path.join(dir, 'check.json'); if (fs.existsSync(cj)) fs.unlinkSync(cj); const o = check(dir), q = names(dir); if (q.bad) o.E[q.bad] = 1;
  if (!Object.keys(o.E).length) fs.writeFileSync(cj, JSON.stringify({ ok: true, count: sha(path.join(dir, 'count.json')), code: [__filename, path.join(__dirname, '../assets/allbld-core.js'), path.join(__dirname, 'allbld-names-build.js')].map(sha), n: q.n })); return o;
}
module.exports = { check, prove };
if (require.main === module) { if (!process.argv[2]) { console.error('사용법: node tools/allbld-real-check.js <건물 자료 폴더>'); process.exit(2); } const o = prove(process.argv[2]), n = Object.keys(o.E).length; for (const k in o) console.log(`[실제 자료] ${k}:`, JSON.stringify(o[k])); console.log(n ? `[실제 자료] 실패 — 화면이 틀리게 보일 것 ${n}가지` : '[실제 자료] 통과'); process.exit(n ? 1 : 0); }
