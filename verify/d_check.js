/* D 몫 대조 — 정답(d_answer.py)과 화면 함수가 낸 값을 시군구 × 종류 × 거래 × 검사마다 셈. node d_check.js 폴더 결과.json
   target = pass + error + missing + masked + unknown 이 한 줄이라도 안 맞거나 target 이 모두 0 이면 도구 실패(2). 단지 이름·지번은 결과에 넣지 않음 */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'); const [, , T, OUT, W, STAGE] = process.argv;
const PUB = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/', rd = f => { try { return JSON.parse(fs.readFileSync(path.join(T, f), 'utf8')); } catch (e) { return null; } }, M = rd('meta.json');
/* 누락 가운데 '자료를 다 받아 본 결과 거래가 없음'인 까닭 — 그 밖의 누락은 자료 미확보로 보아 통과로 끝내지 않음 */
const NO_DEAL = /^(1년 안 거래 없음|1년 안 신규 거래 없음|1년 안 매매나 신규 계약 없음|매매와 전월세의 크기가 다름|보증금이 매매가 이상)$/;
if (!W) {   // 판마다 따로(같은 이름의 화면 함수가 섞이지 않게 프로세스를 나눔)
  let rows = [], bad = false;
  for (const [st, dir] of [['now', process.env.NOW_DIR], ['fixed', process.env.CALC_DIR]]) { if (!dir) continue; const o = path.join(T, 'out_' + st + '.json'), r = cp.spawnSync(process.execPath, [__filename, T, o, dir, st], { stdio: 'inherit', maxBuffer: 1 << 28 }); if (r.status !== 0) { console.error('대조가 멈춤: ' + st); process.exit(2); } rows = rows.concat(JSON.parse(fs.readFileSync(o, 'utf8'))); }
  for (const r of rows) if (r.target !== r.pass + r.error + r.missing + r.masked + r.unknown || Object.values(r.why).reduce((a, b) => a + b, 0) !== r.target - r.pass) { bad = true; console.error('합이 안 맞음', JSON.stringify(r)); }
  const sum = k => rows.reduce((s, r) => s + r[k], 0); if (!sum('target') || M.codes.some(c => !rows.some(r => r.sgg === c && r.target))) { bad = true; console.error('대상이 0이거나 빠진 시군구가 있음'); }
  fs.writeFileSync(OUT, JSON.stringify({ part: 'D', asof: M.asof, raw_sha: M.raw_sha, pub_sha: M.pub_sha, rows }));
  for (const [g, w] of M.skip || []) console.log('확인 못 한 시군구', g, w);
  const by = {}; for (const r of rows) { const k = [r.stage, r.type, r.deal, r.check].join(' '), b = by[k] = by[k] || [0, 0, 0, 0, 0, 0]; ['target', 'pass', 'error', 'missing', 'masked', 'unknown'].forEach((x, i) => { b[i] += r[x]; }); }
  console.log('판 종류 거래 검사 | 대상 통과 오류 누락 비공개 확인못함'); for (const k in by) console.log(k + ' | ' + by[k].join(' '));
  process.exit(bad ? 2 : rows.some(r => r.stage === 'fixed' && r.error) ? 1 : (M.skip || []).length || rows.some(r => r.stage === 'fixed' && (r.unknown || Object.keys(r.miss || {}).some(w => !NO_DEAL.test(w)))) ? 3 : 0);
}
(async () => {
  const A = f => require(path.join(W, 'assets', f)), fixed = STAGE === 'fixed'; globalThis.window = undefined;
  const R = A('rep-core.js'); globalThis.JDJ_REP = R; globalThis.JDJ_TLIST = A('trade-list.js'); globalThis.JDJ_MINE = A('mine-core.js'); const K = A('map-kinds.js'); globalThis.JDJ_MAPK = K; const C = A('map-core.js'); globalThis.JDJ_MAPC = C; const P = A('price-sheet.js'), REC = A('rec-core.js');
  const OV = path.join(T, 'out'), asked = new Set(), loc = f => { const p = path.join(OV, f); return fixed && fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };   // out/ = 엔진 만들기를 끝까지 돌린 파일(D_FULL)
  const get = async f => { asked.add(f); const o = loc(f); if (o) return o; for (let i = 0; i < 4; i++) { try { const r = await fetch(PUB + f); if (r.status === 404) return null; if (r.ok) return await r.json(); } catch (e) { /* 다시 */ } await new Promise(k => setTimeout(k, 900 * (i + 1))); } throw new Error('못 받음 ' + f); };
  const need = async f => { const j = await get(f); if (!j) throw Object.assign(new Error(f), { status: 404 }); return j; };
  const out = [], SEEN = {}, SCORE = {}, IX = await get('index.json');
  for (const g of M.codes) {
    const D = rd(g + '.json'), sd = (M.sgg[g] || {}).sido || '', L = {};
    let KEY = ''; const put = (type, deal, check, res, why) => { const sk = [type, deal, check].join('|'); ((SEEN[sk] = SEEN[sk] || {})[g] = SEEN[sk][g] || []).push(KEY); const k = [type, deal, check].join('|'), r = L[k] = L[k] || { type, deal, sido: sd, sgg: g, check, stage: STAGE, target: 0, pass: 0, error: 0, missing: 0, masked: 0, unknown: 0, why: {} }; r.target++; r[res]++; if (res !== 'pass') r.why[why] = (r.why[why] || 0) + 1; if (res === 'missing') (r.miss = r.miss || {})[why] = (r.miss[why] || 0) + 1; };
    KEY = g; put('apt', 'all', '지역 이름표', ...(M.noname.includes(g) ? ['error', '공개 색인에 이 시군구가 없음'] : ['pass']));
    /* 종류마다 공개 거래 파일이 있었는지 — 없으면 '거래 없음'이 아니라 확인 못 함 */
    for (const k of ['apt', 'rent', 'offi', 'orent', 'villa', 'vrent', 'house', 'hrent', 'comm', 'bldg', 'indu', 'land']) put(k, 'all', '거래 파일', ...((D.stale || {})[k] ? ['unknown', D.stale[k].replace(/:.*/, '')] : (D.absent || [k]).includes(k) ? ['unknown', '공개 거래 파일이 없음'] : ['pass']));
    /* ---- 아파트 ---- */
    const p = await get(`price/${g}.json`), rc = await get(`price_recent/${g}.json`), pm0 = await get(`pmap/${g}.json`), rt = await get(`rent/${g}.json`);
    if (p) {
      P.RECX[g] = rc || { u: {} }; P.PTO[g] = p.months[p.months.length - 1]; asked.clear(); const pm = fixed && R.freshMap ? await R.freshMap(pm0, g, need) : pm0; if (fixed && fs.existsSync(OV)) put('apt', 'sale', '미리 센 파일 사용', ...(asked.has(`price/${g}.json`) ? ['error', '판·지문이 안 맞아 원래 파일에서 셈'] : ['pass'])); const cell = new Map(); for (const d of (pm ? pm.d.concat(pm.nx || []) : [])) if (d[6]) for (const b in d[6]) cell.set([d[0], d[2], d[1], b].join('|'), d[6][b]);
      const sid = (IX.sido.find(s => s.name === sd) || {}).id; if (sid && !SCORE[sid]) SCORE[sid] = (await get(sid + '.json')).units; const sc = new Map((SCORE[sid] || []).filter(u => u[0] === g).map(u => [[u[1], u[8], u[2], u[3]].join('|'), u]));
      if (fixed) await R.attach([...sc.values()], [g], () => sid, need);
      const rent = new Map(); for (const u of (rt || {}).units || []) { const k = [u[0], u[3], u[1], u[2]].join('|'); rent.set(k, (rent.get(k) || []).concat(u[10] || [])); }
      const last = P.sggLast(g, p.units), one = [[g, , , , , , , , , , , [[+last]]]], ans = new Map(D.apt.map(x => [x[0].join('|'), x]));
      for (const u of p.units) {
        const k = [u[1], u[8], u[2], u[3]].join('|'), a = (KEY = k, ans.get(k)), judge = (chk, v, src) => { if (!a) return put('apt', 'sale', chk, 'unknown', '정답을 만든 뒤 공개 자료가 바뀜'); const w = a[1] ? a[1][0] : 0; if (!w) return v > 0 && src !== 'est' ? put('apt', 'sale', chk, 'error', '1년 거래가 없는데 값을 보임') : put('apt', 'sale', chk, 'missing', '1년 안 거래 없음'); put('apt', 'sale', chk, ...(v === w ? ['pass'] : !(v > 0) ? ['error', '거래가 있는데 값이 없음'] : ['error', src === 'est' ? '추정값을 대표값으로 보임' : '값이 다름'])); };
        const r = P.bandRep(u, one); judge('내 집 대표값', r ? r.med : 0, r && r.src); const q = pm && C.periodPick(cell.get(k), pm.pr); judge('지도 대표값', q ? q.med : 0, q && q.src);
        const s = sc.get(k); if (s) judge('예산 리포트·갈아타기 대표값', REC.unitPrice(s), s.rep === undefined ? 'est' : s.rep ? s.rep.src : '');
        if (!R.gapOf) { for (const c of ['전세가율·갭', '월세 수익률']) put('apt', c[0] === '전' ? 'jeonse' : 'wolse', c, 'unknown', '이 판에는 공통 함수가 없음'); continue; }
        const z = R.gapOf({ sale: P.withRecent(u)[11] || [], rent: rent.get(k) || [], to: last, same: true });
        [['jeonse', '전세가율·갭', z.gap, a && a[2], x => [x.v, x.r]], ['wolse', '월세 수익률', z.yld, a && a[3], x => [null, x.v]]].forEach(([dl, c, x, w, f]) => { if (!a) return put('apt', dl, c, 'unknown', '정답을 만든 뒤 공개 자료가 바뀜'); if (typeof w === 'string') return x.ok || !x.why ? put('apt', dl, c, 'error', '못 내는 값인데 숫자를 보임') : put('apt', dl, c, 'missing', w); const y = f(x); put('apt', dl, c, ...(x.ok && x.m === w[0] && (w[1] === null || y[0] === w[1]) && Math.abs(y[1] - w[2]) < 1e-6 ? ['pass'] : ['error', x.ok ? '값이 다름' : '값이 있는데 안 보임'])); });
      }
    }
    /* ---- 오피스텔 건물 · 빌라 동 · 단독·다가구 동(읍·면은 읍·면 단위) ---- */
    const N = fixed ? rd('cells_' + g + '.json') : { offi: await get(`pmap/o/${g}.json`), villa: await get(`pmap/v/${g}.json`), house: await get(`pmap/d/${g}.json`) };
    const jb = x => String(x == null ? '' : x).trim().replace(/-0*$/, '').replace(/^0+(?=\d)/, '');
    for (const [t, dl, mk] of [['offi', 's', K.offiItem], ['villa', 's', K.villaDong], ['villa', 'j', K.villaDong], ['villa', 'w', K.villaDong], ['house', 's', K.houseDong], ['house', 'j', K.houseDong], ['house', 'w', K.houseDong]]) {
      const deal = { s: 'sale', j: 'jeonse', w: 'wolse' }[dl], W0 = D.A[t + ' ' + deal] || {}, doc = N && N[t], H = new Map(), seen = new Set(); const ri = [];
      for (const r of doc ? (t === 'offi' ? (doc.b || []).concat(doc.nx || []) : (doc.dn || []).concat(doc.dnx || [])) : []) { if (t !== 'offi' && / /.test(r[0])) { if (t === 'villa' && D.ri && D.ri[deal]) { const w = D.ri[deal][String(r[0]).trim().replace(/\s+/g, ' ')], v = K.valueOf(mk(r, doc, g), dl), m = v.main && !v.last ? v.v : 0; seen.add(KEY = String(r[0]).trim().replace(/\s+/g, ' ')); put(t, deal, '리 단위 대표값', ...(!w ? (m ? ['error', '1년 신규 거래가 없는데 값을 보임'] : ['missing', '1년 안 신규 거래 없음']) : m === w[0] ? ['pass'] : ['error', m ? '값이 다름' : '거래가 있는데 값이 없음'])); continue; } ri.push(String(r[0]).trim().replace(/\s+/g, ' ')); continue; } const k = t === 'offi' ? String(r[0]).split(' ')[0] + '|' + (jb(r[1]) || '#' + String(r[2]).trim()) : r[0]; if (!H.has(k)) H.set(k, K.valueOf(mk(r, doc, g), dl)); }
      for (const k in W0) { KEY = k; const v = H.get(k), w = W0[k][0]; if (!N) { put(t, deal, '지도 대표값', 'unknown', '고친 엔진 칸을 만들지 않음'); continue; } put(t, deal, '지도 대표값', ...(!v ? ['error', '지도에 줄이 없음'] : v.v === w ? ['pass'] : !(v.v > 0) ? ['error', '거래가 있는데 값이 없음'] : ['error', '값이 다름'])); }
      if (N) for (const [k, v] of H) if (KEY = k, !(k in W0)) put(t, deal, '지도 대표값', ...(v.main && !v.last ? ['error', '1년 신규 거래가 없는데 값을 보임'] : ['missing', '1년 안 신규 거래 없음']));
      if (t === 'villa' && D.ri && D.ri[deal]) for (const k in D.ri[deal]) if (KEY = k, !seen.has(k)) put(t, deal, '리 단위 대표값', 'error', '지도에 줄이 없음');
      for (const k of ri) (KEY = k, put(t, deal, '리 단위 대표값', 'unknown', '공개 거래 파일에 리가 없어 따로 셈하지 못함'));
      if (t === 'house' && dl !== 's') for (const k of H.keys()) (KEY = k, put(t, deal, dl === 'j' ? '전세가율·갭' : '월세 수익률', 'masked', '지번이 가려져 같은 건물끼리 견줄 수 없음'));
    }
    for (const [t, k] of [['shop', 'comm'], ['bldg', 'bldg'], ['indu', 'indu'], ['land', 'land']]) for (let i = 0; i < D.n[k]; i++) put(t, 'sale', '지도 대표값', 'unknown', '이 몫에서 아직 견주지 않음');
    out.push(...Object.values(L));
  }
  if (fixed) fs.writeFileSync(path.join(T, 'seen.json'), JSON.stringify(SEEN)); fs.writeFileSync(OUT, JSON.stringify(out));
})().catch(e => { console.error(e); process.exit(2); });
