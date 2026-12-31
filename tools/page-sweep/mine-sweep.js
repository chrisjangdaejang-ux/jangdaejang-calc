/* 화면 실사용 시험 4 — 내 집 시세(mine/): 시·도 고르기 → 단지 이름 검색(여러 말투) → 결과에서 그 단지 누르기 → 시세 카드
   실행: JD_GIT=<jangdaejang-data gh-pages 저장소> node tools/page-sweep/mine-sweep.js [개수=30] [씨앗=날짜]   (ONLY='이름|이름' 으로 골라 보기)
   대표 12/17 21:18 '모든 유형·모든 카테고리로 다양하게 써 보면 찾을 수 있을 텐데' → check(매물)·map(지도)에 이어 내 집 시세.
   실제 공개 실거래 자료(전국 시·도 고르게, 여러 가격대)에서 단지를 골라 휴대폰 360px·PC 1280px 에서 찾아 눌러 보고 상식 검사:
   ① 검색 결과에 그 단지가 없음 ② 누른 뒤 시세 카드가 안 뜸/다른 단지 ③ 카드 앞부분 금액이 모두 그 단지 거래가 범위(모든 평형)에서 ±50% 넘게 벗어남(대표 시세가 엉뚱)
   ④ 화면 가로 넘침 ⑤ undefined·NaN·null·[object 같은 깨진 글 ⑥ 같은 낱말 두 번 ⑦ 페이지 오류
   결과 원문: /tmp/page-sweep/mine-<씨앗>.json */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { bigFit } = require('./fit');
const ROOT = path.join(__dirname, '..', '..'), JD = process.env.JD_GIT || '';
const N = +(process.argv[2] || 30), SEED = process.argv[3] || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
if (!JD) { console.log('JD_GIT 이 없어 건너뜀(jangdaejang-data 저장소 경로)'); process.exit(0); }
const MEMO = new Map();
const gs = f => { if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
const J = f => { const b = gs(f); return b ? JSON.parse(b) : null; };
/* 씨앗 고정 난수(같은 날 같은 시험) */
let h = 2166136261; for (const c of SEED) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
const pickOne = a => a[Math.floor(rnd() * a.length)];
const PY = 3.305785;
const eok = man => { const e = Math.floor(man / 10000), m = Math.round((man % 10000) / 100) * 100; return e ? e + '억' + (m ? ' ' + m.toLocaleString('ko-KR') : '') : m.toLocaleString('ko-KR') + '만'; };
const eokDot = man => (man / 10000).toFixed(1).replace(/\.0$/, '') + '억';

/* ---------- 시험 글 만들기 ---------- */
const IX = J('data/index.json'); if (!IX) { console.log('자료 index.json 을 못 읽음'); process.exit(1); }
const to = IX.months[IX.months.length - 1], ymAdd = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(4) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + String(m).padStart(2, '0'); };
const from12 = ymAdd(to, -11);
const codes = Object.keys(IX.sgg).filter(c => gs('data/price/' + c + '.json') !== null || true);
const sidoOf = c => IX.sgg[c].sido, cases = [];
/* 시·도 고르게: 시·도마다 돌아가며 */
const bySido = {}; for (const c of Object.keys(IX.sgg)) (bySido[sidoOf(c)] = bySido[sidoOf(c)] || []).push(c);
const sidos = Object.keys(bySido).sort();
const STYLES = [
  x => `${x.dong} ${x.nm} ${x.py}평 ${eok(x.price)}`,
  x => `${x.gu} ${x.nm} ${x.py}평형 매매 ${eokDot(x.price)}`,
  x => `${x.dong} ${x.nm} 전용 ${x.area}㎡ ${x.floor}층 ${eok(x.price)}`,
  x => `[${x.dong}] ${x.nm} ${x.py}평 ${x.floor}/${x.top}층 급매 ${eok(x.price)} 융자없음`,
  x => `${x.nm} ${x.py}평 ${x.dong} 매매가 ${eok(x.price)} 남향 올수리`,
  x => `${x.gu} ${x.dong} ${x.nm} ${x.area}㎡ ${x.price.toLocaleString('ko-KR')}만원`,
];
const variant = nm => { let s = nm.replace(/\(.*?\)/g, '').trim(); const r = rnd();
  if (r < 0.25) s = s.replace(/e-?편한/g, '이편한').replace(/이-편한/g, '이편한');
  else if (r < 0.45) s = s.replace(/(\d+)차/, ' $1차').replace(/(\d+)단지/, ' $1단지');
  else if (r < 0.55 && !/아파트$/.test(s)) s += '아파트';
  return s.replace(/\s+/g, ' ').trim(); };
let guard = 0;
while (cases.length < N && guard++ < N * 40) {
  const sd = sidos[cases.length % sidos.length], code = pickOne(bySido[sd]);
  const P = J('data/price/' + code + '.json'); if (!P || !P.units) continue;
  const us = P.units.filter(u => Array.isArray(u[11]) && u[11].filter(t => String(t[0]).slice(0, 6) >= from12 && t[4] !== 1).length >= 2 && /㎡대$/.test(u[3]) && +u[4] >= 39 && +u[4] <= 170);
  if (!us.length) continue;
  const u = pickOne(us), tr = u[11].filter(t => String(t[0]).slice(0, 6) >= from12).map(t => t[3]).sort((a, b) => a - b), med = tr[Math.floor(tr.length / 2)];
  const price = Math.round(med * (0.92 + rnd() * 0.16) / 100) * 100;
  const x = { code, sido: sd, gu: IX.sgg[code].name, dong: u[1], apt: u[2], nm: variant(u[2]), band: u[3], area: Math.round(+u[4]), py: Math.round(+u[4] / 0.755 / PY), floor: 2 + Math.floor(rnd() * 15), top: 20, price, med };
  x.top = x.floor + 3 + Math.floor(rnd() * 10);
  const st = Math.floor(rnd() * STYLES.length); x.style = st; x.text = STYLES[st](x);
  if (cases.some(c => c.apt === x.apt && c.code === x.code)) continue;
  cases.push(x);
}
if (process.env.ONLY) { const keep = process.env.ONLY.split('|'); for (let i = cases.length - 1; i >= 0; i--) if (!keep.some(k => cases[i].apt.indexOf(k) >= 0)) cases.splice(i, 1); }
/* 검색 말투: 이름만 · 동+이름 · 말투 바꾼 이름 · 구+이름 · 이름+아파트 */
const QS = [x => x.apt.replace(/\(.*?\)/g, '').trim(), x => x.dong.split(' ').pop() + ' ' + x.apt, x => x.nm, x => x.gu.split(' ').pop() + ' ' + x.apt, x => /아파트$/.test(x.apt) ? x.apt : x.apt + '아파트'];
cases.forEach((x, i) => { x.qs = i % QS.length; x.q = QS[x.qs](x);
  /* 화면은 거래 많은 평형을 먼저 보여 줘요 → 그 단지 모든 평형의 최근 거래가 범위로 비교(12/20 — 대하그린파크 59㎡대 8,800만 vs 화면 84㎡대 1.7억 오판) */
  const P = J('data/price/' + x.code + '.json'), all = [];
  for (const u of (P && P.units) || []) if (u[1] === x.dong && u[2] === x.apt && Array.isArray(u[11])) for (const t of u[11]) if (t[4] !== 1) all.push(t[3]);
  all.sort((a, b) => a - b); x.lo = Math.min(x.med, all[0] || x.med); x.hi = Math.max(x.med, all[all.length - 1] || x.med); });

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
/* 화면 글의 '억' 숫자들(만 원) */
const eoks = t => { const o = []; const re = /(\d+(?:\.\d+)?)\s*억(?:\s*([\d,]+)\s*만?)?|(?<![\d.,])([\d,]{4,7})\s*만\s*원/g; let m; while ((m = re.exec(t))) { if (m[1]) o.push(Math.round(+m[1] * 10000 + (m[2] ? +m[2].replace(/,/g, '') : 0))); else o.push(+m[3].replace(/,/g, '')); } return o; };
srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/mine/`;
  const br = await pw.chromium.launch(), out = [];
  const W = (process.env.WIDTHS || '360,1280').split(',').map(Number);
  for (const w of W) {
    const ctx = await br.newContext(w < 600 ? { viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'ko-KR', serviceWorkers: 'block' } : { viewport: { width: w, height: 900 }, locale: 'ko-KR', serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    for (const x of cases) {
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      const rec = { w, lo: x.lo, hi: x.hi, code: x.code, sido: x.sido, gu: x.gu, dong: x.dong, apt: x.apt, band: x.band, med: x.med, q: x.q, fails: [], warns: [] };
      try {
        await p.goto(base, { waitUntil: 'load' }); await sleep(500);
        await p.waitForFunction(() => { const s = document.getElementById('sido'); return s && s.options.length > 2; }, null, { timeout: 15000 });
        const sdId = ((IX.sido || []).find(s => s.name === IX.sgg[x.code].sido) || {}).id;
        if (!sdId) { rec.fails.push('① 시·도 목록에 없음'); throw 0; }
        await p.selectOption('#sido', sdId); await sleep(300);
                await p.fill('#q', x.q); await p.dispatchEvent('#q', 'input');
        await p.waitForFunction(() => { const b = document.getElementById('sres'); return b && b.innerText.trim() && !/불러오는 중/.test(b.innerText); }, null, { timeout: 20000 }).catch(() => {}); await sleep(400);
        const hits = await p.evaluate(() => [...document.querySelectorAll('#sres button[data-k]')].map(b => ({ k: b.dataset.k, t: b.innerText.replace(/\s+/g, ' ') })));
        rec.hits = hits.slice(0, 5).map(h => h.t.slice(0, 80));
        const key = [x.code, x.dong].join('|'), idx = hits.findIndex(h => h.k.startsWith(key + '|') && h.k.split('|')[3] === x.apt);
        const idx2 = idx >= 0 ? idx : hits.findIndex(h => h.k.startsWith(x.code + '|') && h.k.split('|')[3] === x.apt);
        /* 흔한 이름('현대')을 시·도만 고르고 찾았는데 12곳이 넘어 '동 이름을 함께' 안내가 나왔으면 화면 잘못이 아님 — 주의로(12/27) */
        const moreHint = await p.evaluate(() => !!document.querySelector('#sres .more'));
        if (idx2 < 0 && moreHint && x.q.indexOf(x.dong) < 0) { rec.warns.push('흔한 이름 — 12곳 넘어 동 이름 안내(' + hits.length + '개)'); throw 0; }
        if (idx2 < 0) { rec.fails.push('① 검색 결과에 그 단지 없음(' + hits.length + '개' + (hits[0] ? ', 첫째: ' + hits[0].t.slice(0, 40) : '') + ')'); throw 0; }
        if (idx2 > 2) rec.warns.push('검색 결과 ' + (idx2 + 1) + '번째');
        await p.click(`#sres button[data-k]:nth-of-type(${idx2 + 1})`).catch(async () => { await p.evaluate(i => document.querySelectorAll('#sres button[data-k]')[i].click(), idx2); });
        await p.waitForFunction(() => { const r = document.getElementById('res'); return r && !r.hidden && r.innerText.length > 200; }, null, { timeout: 20000 }).catch(() => {});
        await sleep(1500);
        const res = await p.evaluate(() => { const r = document.getElementById('res'); const W = document.documentElement.clientWidth; let over = '';
          for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1 && !e.closest('[style*="overflow"],.chips,.mtabs,.tbl,table,.scroll,svg,canvas')) { const cs = getComputedStyle(e.parentElement); if (/auto|scroll|hidden/.test(cs.overflowX)) continue; over = (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + e.className) + ' ' + Math.round(b.right) + 'px'; break; } }
          return { shown: r && !r.hidden, all: r ? r.innerText : '', sw: document.documentElement.scrollWidth, W, over }; });
        rec.head = res.all.replace(/\s+/g, ' ').slice(0, 400);
        if (!res.shown || res.all.length < 200) rec.fails.push('② 시세 카드가 안 뜸');
        else {
          if (res.all.indexOf(x.apt.replace(/\(.*?\)/g, '').trim().slice(0, 4)) < 0) rec.fails.push('② 카드에 단지 이름이 없음');
          const top = eoks(res.all.slice(0, 1500)).filter(v => v >= 500);
          rec.nums = top.slice(0, 8);
          if (top.length && !top.some(v => v > x.lo * 0.5 && v < x.hi * 1.5)) rec.fails.push(`③ 카드 앞부분 금액(${top.slice(0, 4).map(eok).join('·')})이 이 단지 거래가 범위 ${eok(x.lo)}~${eok(x.hi)}와 동떨어짐`);
          const bad = /undefined|NaN|\bnull\b|\[object|Infinity/.exec(res.all); if (bad) rec.fails.push('⑤ 깨진 글 ' + bad[0] + ' — ' + res.all.slice(Math.max(0, bad.index - 30), bad.index + 20).replace(/\s+/g, ' '));
          const dup = /(매매|전세|월세|원|억|평형|전용|거래)\s+\1(?=\s|$|[^가-힣])/.exec(res.all); if (dup) rec.fails.push("⑥ 같은 낱말 두 번 '" + dup[0] + "'");
        }
        if (res.sw > res.W + 1) rec.fails.push('④ 화면 가로 넘침 ' + res.sw + 'px > ' + res.W + ' — ' + res.over);
      } catch (e) { if (e !== 0) rec.fails.push('시험 오류: ' + String(e && e.message || e).slice(0, 120)); }
      if (errs.length) rec.fails.push('⑦ 페이지 오류: ' + errs[0].slice(0, 120));
      await bigFit(p, w, rec, rec.kind || 'x'); out.push(rec); await p.close();
      process.stdout.write(rec.fails.length ? '✗' : rec.warns.length ? '·' : '✓');
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  fs.mkdirSync('/tmp/page-sweep', { recursive: true });
  fs.writeFileSync('/tmp/page-sweep/mine-' + SEED + '.json', JSON.stringify(out, null, 1));
  const ok = out.filter(r => !r.fails.length).length, kinds = {};
  out.forEach(r => r.fails.forEach(f => { const k = f.slice(0, 1); kinds[k] = (kinds[k] || 0) + 1; }));
  console.log(`\n내 집 시세 실사용 시험(${SEED}): ${out.length}건(${W.join('·')}px) 중 통과 ${ok} · 주의 ${out.filter(r => !r.fails.length && r.warns.length).length} · 실패 ${out.length - ok}`);
  console.log('실패 종류: ' + JSON.stringify(kinds));
  out.filter(r => r.fails.length || r.warns.length).slice(0, 40).forEach(r => console.log(`  ${r.fails.length ? '✗' : '·'} [${r.w}px ${r.sido} ${r.gu}] '${r.q}' → ${r.fails.concat(r.warns).join(' / ')}`));
});
