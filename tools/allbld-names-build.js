/* 전국 건물 이름 묶음 만들기(지역을 안 적은 이름 찾기) — 엔진 scripts/master_bld.py 가 만든 폴더의 s/·u/ 를 읽어 n/ 을 만듦. 네트워크 없음.
   먼저 용량만:  node tools/allbld-names-build.js <건물 자료 폴더> --measure
   만들기:       node tools/allbld-names-build.js <건물 자료 폴더> <출력 폴더(비어 있어야 함)>     → 출력 폴더/index.json · {묶음}.json.gz
   한 이름이 어느 시·군·구에 몇 동인지만 적음(건물 번호·지번·좌표 없음). 사람 이름 꼴 괄호는 화면과 같은 규칙(assets/nm-tidy.js)으로 뺌. 규칙은 assets/allbld-core.js 와 한 곳.
   끝나면 만든 파일을 다시 읽어, 실은 이름마다 이름 전체와 낱말 앞으로 찾았을 때 그 이름이 나오는지 확인하고 아니면 실패로 끝남 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), C = require('../assets/allbld-core.js'), T = require('../assets/nm-tidy.js');
const KEYMAX = 60000, FILEMAX = 300000, AIM = 120000;      // 한 열쇠 최대 글자 수(넘으면 더 나눔) · 묶음 하나 압축 한도 · 묶음 하나 목표 글자 수(압축 전)
const rows = p => JSON.parse(zlib.gunzipSync(fs.readFileSync(p)).toString('utf8'));
function collect(src) {
  const M = new Map(), st = { rows: 0, named: 0, plain: 0, sgg: 0 };
  for (const d of ['s', 'u']) { const dir = path.join(src, d); if (!fs.existsSync(dir)) { if (d === 's') throw new Error('s/ 폴더가 없음: ' + src); continue; }
    for (const f of fs.readdirSync(dir).filter(x => /^\d{5}\.json\.gz$/.test(x)).sort()) { const g = f.slice(0, 5); if (d === 's') st.sgg++;
      for (const r of rows(path.join(dir, f))) { st.rows++; const nm = C.baseNm(T.tidyName(String(r[3] || ''))), k = nm.replace(/\s/g, '').toLowerCase(); if (!k) continue; st.named++; if (k.length < 2 || C.PLAIN.test(k)) { st.plain++; continue; }
        let m = M.get(nm); if (!m) M.set(nm, m = new Map()); m.set(g, (m.get(g) || 0) + 1); } } }
  st.names = M.size; return { M, st };
}
function pack(M) {
  const line = nm => { const a = [nm]; for (const [g, n] of M.get(nm)) a.push(g, n); return a; }, size = new Map(), split = [];
  let L = new Map(); const len = new Map(); for (const nm of M.keys()) len.set(nm, JSON.stringify(line(nm)).length + 1);
  const words = nm => { const w = C.heads(nm), p = nm.split(/\s+/); for (let i = 1; i < p.length; i++) w.push(p.slice(i).join('').toLowerCase()); return [...new Set(w)]; };      // '청담 롯데 캐슬' → 청담롯데캐슬·청담·롯데·캐슬·롯데캐슬
  for (const nm of M.keys()) for (const k of new Set(words(nm).map(w => w.slice(0, 2)))) (L.get(k) || L.set(k, []).get(k)).push(nm);
  const done = new Map(); let n = 2;
  while (L.size) { const next = new Map(); for (const [k, A] of L) { const z = A.reduce((s, x) => s + len.get(x), 0); if (z <= KEYMAX || n >= C.MAXK) { done.set(k, A); size.set(k, z); continue; }
      split.push(k); for (const nm of A) for (const w of words(nm)) if (w.startsWith(k)) { const q = w.slice(0, n + 1); if (q.length <= n) continue; const B = next.get(q) || next.set(q, []).get(q); if (B[B.length - 1] !== nm) B.push(nm); } }
    L = next; n++; }
  const total = [...size.values()].reduce((a, b) => a + b, 0), b = Math.max(1, Math.ceil(total / AIM)), F = Array.from({ length: b }, () => []);
  for (const k of done.keys()) F[C.bucketOf(k, b)].push(k);
  return { b, split: split.sort(), F, done, line, total, words };
}
function build(src, out) {
  const { M, st } = collect(src), P = pack(M), gz = []; let max = 0, sum = 0;
  if (out) { if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error('출력 폴더가 비어 있지 않음'); fs.mkdirSync(out, { recursive: true }); }
  for (let i = 0; i < P.b; i++) { const o = {}; for (const k of P.F[i].sort()) o[k] = P.done.get(k).map(P.line); const z = zlib.gzipSync(JSON.stringify(o)); gz.push(z.length); sum += z.length; if (z.length > max) max = z.length; if (out) fs.writeFileSync(path.join(out, i + '.json.gz'), z); }
  const ix = { v: 1, b: P.b, split: P.split, names: st.names }; if (out) fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(ix)); gz.sort((a, b) => a - b);
  const rep = Object.assign({}, st, { keys: P.done.size, split: P.split.length, files: P.b, total_mb: +(sum / 1e6).toFixed(1), file_mid_kb: +(gz[gz.length >> 1] / 1e3).toFixed(1), file_max_kb: +(max / 1e3).toFixed(1), index_kb: +(JSON.stringify(ix).length / 1e3).toFixed(1) });
  if (max > FILEMAX) throw new Error(`묶음 하나가 너무 큼: ${max}바이트 — ` + JSON.stringify(rep)); if (out) rep.checked = check(M, out, P); return rep;
}
function check(M, out, P) {
  const ix = JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8')), D = new Map(), want = new Map(); let n = 0;
  for (const nm of M.keys()) for (const w of P.words(nm)) { const k = C.nameKey(w, ix); if (k.more) continue; (want.get(k.b) || want.set(k.b, []).get(k.b)).push([k.key, nm]); }
  for (const [b, L] of want) { const d = rows(path.join(out, b + '.json.gz')); D.clear(); for (const [k, nm] of L) { let s = D.get(k); if (!s) D.set(k, s = new Map((d[k] || []).map(r => [r[0], r]))); const r = s.get(nm); if (!r || JSON.stringify(r) !== JSON.stringify(P.line(nm))) throw new Error('만든 묶음에 이름이 빠지거나 다름: ' + k); n++; } }
  return n;
}
module.exports = { build, collect, pack };
if (require.main === module) { const [src, out] = process.argv.slice(2); if (!src || !out) { console.error('사용법: node tools/allbld-names-build.js <건물 자료 폴더> <출력 폴더 | --measure>'); process.exit(1); }
  try { console.log('[건물 이름]', JSON.stringify(build(src, out === '--measure' ? null : out))); } catch (e) { console.error('[건물 이름] 실패:', e.message); process.exit(1); } }
