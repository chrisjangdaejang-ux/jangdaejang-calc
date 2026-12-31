/* 화면 실사용 시험 8 — 재개발·재건축 구역 지도(villa/zone/): 구역 이름 찾기(여러 말투) · 시·도/시·군·구/사업 종류/단계 거르기 → 구역 누르기 → 요약·단계 이력
   실행: JD_GIT=<jangdaejang-data gh-pages 저장소> node tools/page-sweep/redev-sweep.js [개수=30] [씨앗=날짜]   (ONLY='이름|이름' 으로 골라 보기)
   대표 12/17 21:18 '모든 유형·모든 카테고리로 다양하게 써 보면 찾을 수 있을 텐데' → 매물·지도·내 집·전월세·청약·세금·대출에 이어 재개발.
   실제 공개 구역 자료(data/redev/zone/index.json — 전국, 시·도 고르게, 사업 종류·단계 골고루)에서 구역을 골라 휴대폰 360px·PC 1280px 에서:
   ㉮ 찾기 — 사람 말투로 검색칸에 쳐 보기: 이름만 · '구 이름' · '이름 재개발/재건축' · '부산 이름'(시·도 줄임말) · '수송 1-2'(띄어 씀) · '이름구역'
   ㉯ 거르기 — 주소창(?sido=&gu=&type=&stage=)으로 시·도·시·군·구·사업 종류·단계를 고른 목록
   그 뒤 구역 누르기(휴대폰: '지도에서 보기' → 아래 요약 창 / PC: '단계 이력·자세히 보기') 하고 상식 검사:
   ① 목록에 그 구역이 없음(더 보기를 눌러도) ② 요약 창·자세히가 안 열림 / 다른 구역 ③ 카드 위치(시·도·시·군·구)가 자료와 다름
   ④ 단계 이력 날짜가 기준 달보다 미래 · 지금 단계 날짜가 이력에 없음 ⑤ 깨진 글(undefined·NaN·null) ⑥ 같은 낱말 두 번 ⑦ 화면 가로 넘침 ⑧ 페이지 오류
   주의(실패 아님): 목록 21번째 이후(더 보기 눌러야 보임) · 조건 맞는 구역 0곳 안내
   결과 원문: /tmp/page-sweep/redev-<씨앗>.json */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { bigFit } = require('./fit');
const ROOT = path.join(__dirname, '..', '..'), JD = process.env.JD_GIT || '';
const N = +(process.argv[2] || 30), SEED = process.argv[3] || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
if (!JD) { console.log('JD_GIT 이 없어 건너뜀(jangdaejang-data 저장소 경로)'); process.exit(0); }
const MEMO = new Map();
const gs = f => { if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
const J = f => { const b = gs(f); return b ? JSON.parse(b) : null; };
let h = 2166136261; for (const c of SEED) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
const pickOne = a => a[Math.floor(rnd() * a.length)];

/* ---------- 시험 구역 고르기 ---------- */
const NAT = J('data/redev/zone/index.json'), MAPZ = J('data/redev/zones.json');
if (!NAT || !Array.isArray(NAT.z)) { console.log('구역 자료(data/redev/zone/index.json)를 못 읽음'); process.exit(1); }
const SIDO_NEW = { '광주광역시': '전남광주통합특별시', '전라남도': '전남광주통합특별시', '강원도': '강원특별자치도', '전라북도': '전북특별자치도', '제주도': '제주특별자치도' };
const SHORT = { '서울특별시': '서울', '부산광역시': '부산', '대구광역시': '대구', '인천광역시': '인천', '광주광역시': '광주', '대전광역시': '대전', '울산광역시': '울산', '세종특별자치시': '세종', '경기도': '경기',
  '강원특별자치도': '강원', '충청북도': '충북', '충청남도': '충남', '전북특별자치도': '전북', '전라남도': '전남', '경상북도': '경북', '경상남도': '경남', '제주특별자치도': '제주', '전남광주통합특별시': '광주' };
const byMap = new Map(((MAPZ && MAPZ.z) || []).map(z => [z.id, z]));
const all = NAT.z.map(z => Object.assign({}, z, byMap.get(z.id) || {}, { sido: SIDO_NEW[z.sido] || z.sido, sido0: z.sido })).filter(z => z.n && z.sido);
const asof = String((MAPZ && MAPZ.asof) || '').replace(/-/g, '').slice(0, 6);
const bySido = {}; for (const z of all) (bySido[z.sido] = bySido[z.sido] || []).push(z);
const sidos = Object.keys(bySido).sort();
const TYPEW = t => /^(rb|dd|sr)$/.test(t) ? '재건축' : /^(rd|ct|sd)$/.test(t) ? '재개발' : (NAT.types || {})[t] || '재개발';
const QS = [
  z => z.n,
  z => String(z.gn || '').split(' ').pop() + ' ' + z.n,
  z => z.n + ' ' + TYPEW(z.t),
  z => (SHORT[z.sido0] || SHORT[z.sido] || '') + ' ' + z.n,
  z => z.n.replace(/([가-힣])(\d)/, '$1 $2'),
  z => /구역$/.test(z.n) ? z.n : z.n + '구역',
];
const cases = [];
let guard = 0;
while (cases.length < N && guard++ < N * 50) {
  const sd = sidos[cases.length % sidos.length];
  /* 단계 이력(실제 날짜)이 있는 구역(서울 추진현황)도 꼭 섞기 — 12/25 첫 실행에서 이력 없는 전국 목록 구역만 뽑혀 이력 검사가 비었음 */
  const withH = bySido[sd].filter(z => Array.isArray(z.h) && z.h.length);
  const z = withH.length && rnd() < 0.6 ? pickOne(withH) : pickOne(bySido[sd]);
  if (cases.some(c => c.id === z.id)) continue;
  const i = cases.length, mode = i % 3 === 2 ? 'filter' : 'search';
  const x = { id: z.id, n: z.n, sido: z.sido, g: z.g || '', gn: z.gn || '', t: z.t, lv: z.lv, st: z.st, sn: z.sn, umd: z.umd || '', h: z.h || null, pt: !!z.pt, mode };
  if (mode === 'search') { x.qs = i % QS.length; x.q = QS[x.qs](z).replace(/\s+/g, ' ').trim(); }
  else { x.url = { sido: z.sido }; if (z.g && rnd() < 0.7) x.url.gu = z.g; if (rnd() < 0.6) x.url.type = z.t; }
  cases.push(x);
}
if (process.env.ONLY) { const keep = process.env.ONLY.split('|'); for (let i = cases.length - 1; i >= 0; i--) if (!keep.some(k => cases[i].n.indexOf(k) >= 0 || cases[i].id === k)) cases.splice(i, 1); }

let pw; try { pw = require('playwright'); } catch (e) { console.log('playwright 없음'); process.exit(0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const m = /^\/jangdaejang-data\/(data\/.*)$/.exec(u);
  if (m) { const b = gs(m[1]); if (!b) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'application/json' }); return r.end(b); }
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const ymOf = s => { const m = /(\d{4})년 (\d{1,2})월/.exec(s); return m ? m[1] + String(m[2]).padStart(2, '0') : ''; };
const OVER = () => { const W = document.documentElement.clientWidth; let over = '';
  for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (!b.width || b.right <= W + 1) continue;
    if (e.closest('#map,.chips,.zk,[class*="chips"],table,svg,canvas,.fsheet,#fSheet') ) continue;
    let p = e.parentElement, skip = false; while (p && p !== document.body) { const cs = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(cs.overflowX)) { skip = true; break; } p = p.parentElement; }
    if (skip) continue; over = (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30)) + ' ' + Math.round(b.right) + 'px'; break; }
  return { sw: document.documentElement.scrollWidth, W, over }; };
srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/villa/zone/`;
  const br = await pw.chromium.launch(), out = [];
  const WS = (process.env.WIDTHS || '360,1280').split(',').map(Number);
  for (const w of WS) {
    const ctx = await br.newContext(w < 600 ? { viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'ko-KR', serviceWorkers: 'block' } : { viewport: { width: w, height: 900 }, locale: 'ko-KR', serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    for (const x of cases) {
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      const rec = { w, id: x.id, n: x.n, sido: x.sido, gn: x.gn, t: x.t, sn: x.sn, mode: x.mode, q: x.q || '', url: x.url || null, fails: [], warns: [] };
      try {
        const qs = x.mode === 'filter' ? '?' + new URLSearchParams(x.url).toString() : '';
        await p.goto(base + qs, { waitUntil: 'load' });
        await p.waitForFunction(() => { const l = document.getElementById('list'); return l && (l.querySelector('.zc') || l.querySelector('.empty')); }, null, { timeout: 20000 });
        if (x.mode === 'search') { await p.fill('#fQm', x.q); await p.dispatchEvent('#fQm', 'input'); await sleep(700); }
        await sleep(300);
        /* 그 구역 카드 찾기(없으면 '더 보기'를 끝까지 — 12/31: 10번(220곳)만 눌러 대구 291곳 중 뒤쪽 구역을 '없음'으로 오판) */
        let pos = -1;
        for (let k = 0; k < 80; k++) {
          pos = await p.evaluate(id => [...document.querySelectorAll('#list .zc')].findIndex(e => e.id === 'z-' + id), x.id);
          if (pos >= 0) break;
          const more = await p.$('#moreList'); if (!more) break; await more.click(); await sleep(250);
        }
        const sum = await p.evaluate(() => (document.getElementById('sum') || {}).innerText || '');
        rec.sum = sum.replace(/\s+/g, ' ').slice(0, 80);
        if (pos < 0) {
          const first = await p.evaluate(() => [...document.querySelectorAll('#list .zc .nm')].slice(0, 3).map(e => e.textContent.trim()));
          rec.fails.push(`① 목록에 그 구역 없음(${x.mode === 'search' ? "'" + x.q + "'" : JSON.stringify(x.url)} → ${/구역 ([\d,]+)곳/.exec(sum) ? /구역 ([\d,]+)곳/.exec(sum)[1] + '곳' : '0곳'}${first.length ? ', 첫째: ' + first.join('·') : ''})`);
          throw 0;
        }
        rec.pos = pos + 1; if (pos >= 20) rec.warns.push('목록 ' + (pos + 1) + '번째(더 보기 눌러야 보임)');
        const card = await p.evaluate(id => { const e = document.getElementById('z-' + id); return { nm: (e.querySelector('.nm') || {}).textContent || '', loc: (e.querySelector('.loc') || {}).textContent || '', stg: (e.querySelector('.stg') || {}).textContent || '', all: e.innerText, fly: !!e.querySelector('[data-fly]') }; }, x.id);
        rec.card = card.all.replace(/\s+/g, ' ').slice(0, 300);
        if (card.loc.indexOf(x.sido) < 0 || (x.gn && card.loc.indexOf(x.gn) < 0)) rec.fails.push(`③ 카드 위치 '${card.loc}' ← 자료 ${x.sido} ${x.gn}`);
        /* 구역 누르기: 휴대폰 = '지도에서 보기'(없으면 ?z= 알림 링크) → 요약 창 · PC = '단계 이력·자세히 보기' */
        let det = '';
        if (w < 960) {
          if (card.fly) await p.click(`#z-${CSS_ESC(x.id)} [data-fly]`).catch(async () => p.evaluate(id => document.querySelector('#z-' + CSS.escape(id) + ' [data-fly]').click(), x.id));
          else { await p.goto(base + '?z=' + encodeURIComponent(x.id), { waitUntil: 'load' }); }
          await p.waitForFunction(() => { const s = document.getElementById('zSheet'); return s && !s.hidden && s.classList.contains('open'); }, null, { timeout: 10000 }).catch(() => {});
          await sleep(400);
          const sh = await p.evaluate(() => { const s = document.getElementById('zSheet'); return { open: !!(s && !s.hidden && s.classList.contains('open')), t: (document.getElementById('zSheetTitle') || {}).textContent || '', body: (document.getElementById('zSheetBody') || {}).innerText || '' }; });
          if (!sh.open) rec.fails.push('② 구역을 눌러도 요약 창이 안 열림' + (card.fly ? '' : '(?z= 링크)'));
          else if (sh.t.trim() !== x.n.trim()) rec.fails.push(`② 요약 창이 다른 구역(${sh.t} ← ${x.n})`);
          det = sh.body;
        } else {
          await p.evaluate(id => { const b = document.querySelector('#z-' + CSS.escape(id) + ' [data-more]'); if (b) b.click(); }, x.id); await sleep(400);
          det = await p.evaluate(id => { const e = document.querySelector('#z-' + CSS.escape(id) + ' .det'); return e ? e.innerText : ''; }, x.id);
          if (!det) rec.fails.push('② 단계 이력·자세히 보기가 안 열림');
        }
        rec.det = det.replace(/\s+/g, ' ').slice(0, 500);
        if (det) {
          /* 단계 이력: 실제 날짜(예상·참고 표시 없는 줄)가 기준 달보다 미래면 이상 */
          const lines = det.split('\n').map(s => s.trim()).filter(Boolean);
          /* 기준: 오늘(씨앗 날짜) 달 — 추진현황 기준 달(asof)보다 뒤 날짜도 다른 공개 자료(신속통합기획 선정 등)에서 올 수 있어 오늘보다 미래만 이상으로 봄(12/25 '갈현동 510 일대' 2026년 7월 선정) */
          const asofYm = /^\d{4}-\d{2}/.test(SEED) ? SEED.slice(0, 4) + SEED.slice(5, 7) : (asof || '');
          for (const ln of lines) { const ym = ymOf(ln); if (ym && asofYm && ym > asofYm && !/예상|참고|맞힌|쯤|무렵|~/.test(ln)) { rec.fails.push(`④ 단계 이력 날짜가 오늘(${asofYm})보다 미래: '${ln.slice(0, 40)}'`); break; } }
          const lastYm = ymOf(card.stg);
          if (lastYm && x.h && x.h.length && !x.h.some(r => String(r[1]) === lastYm)) rec.warns.push(`지금 단계 날짜(${lastYm})가 자료 이력에 없음`);
        }
        const txt = card.all + '\n' + det;
        const bad = /undefined|NaN|\bnull\b|\[object|Infinity/.exec(txt); if (bad) rec.fails.push('⑤ 깨진 글 ' + bad[0] + ' — ' + txt.slice(Math.max(0, bad.index - 30), bad.index + 20).replace(/\s+/g, ' '));
        const dup = /(재개발|재건축|구역|단계|인가|년|월|곳|세대)\s+\1(?=\s|$|[^가-힣])/.exec(txt); if (dup) rec.fails.push("⑥ 같은 낱말 두 번 '" + dup[0] + "'");
        const ov = await p.evaluate(OVER);
        if (ov.sw > ov.W + 1 || ov.over) rec.fails.push('⑦ 화면 가로 넘침 ' + ov.sw + 'px > ' + ov.W + (ov.over ? ' — ' + ov.over : ''));
      } catch (e) { if (e !== 0) rec.fails.push('시험 오류: ' + String(e && e.message || e).slice(0, 120)); }
      if (errs.length) rec.fails.push('⑧ 페이지 오류: ' + errs[0].slice(0, 120));
      await bigFit(p, w, rec, rec.kind || 'x'); out.push(rec); await p.close();
      process.stdout.write(rec.fails.length ? '✗' : rec.warns.length ? '·' : '✓');
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  fs.mkdirSync('/tmp/page-sweep', { recursive: true });
  fs.writeFileSync('/tmp/page-sweep/redev-' + SEED + '.json', JSON.stringify(out, null, 1));
  const ok = out.filter(r => !r.fails.length).length, kinds = {};
  out.forEach(r => r.fails.forEach(f => { const k = f.slice(0, 1); kinds[k] = (kinds[k] || 0) + 1; }));
  const bySd = {}; out.forEach(r => { const s = bySd[r.sido] = bySd[r.sido] || [0, 0]; s[1]++; if (!r.fails.length) s[0]++; });
  console.log(`\n재개발 구역 지도 실사용 시험(${SEED}): ${out.length}건(${WS.join('·')}px) 중 통과 ${ok} · 주의 ${out.filter(r => !r.fails.length && r.warns.length).length} · 실패 ${out.length - ok}`);
  console.log('실패 종류: ' + JSON.stringify(kinds));
  console.log('시·도별 통과: ' + Object.entries(bySd).map(([k, v]) => (SHORT[k] || k) + ' ' + v[0] + '/' + v[1]).join(' · '));
  out.filter(r => r.fails.length || r.warns.length).slice(0, 40).forEach(r => console.log(`  ${r.fails.length ? '✗' : '·'} [${r.w}px ${r.sido} ${r.gn}] ${r.mode === 'search' ? "'" + r.q + "'" : JSON.stringify(r.url)} (${r.n}) → ${r.fails.concat(r.warns).join(' / ')}`));
});
function CSS_ESC(s) { return String(s).replace(/[^a-zA-Z0-9_\u00A0-\uFFFF-]/g, c => '\\' + c); }
