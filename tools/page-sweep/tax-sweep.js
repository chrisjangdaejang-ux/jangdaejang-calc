/* 화면 실사용 시험 6 — 세금(tax/): 취득세(주택 수·지역·85㎡ 초과·생애최초·이사용) · 오피스텔 취득세 · 상가·건물·토지·농지(취득세·양도세) · 재산세(1세대1주택/다주택)
   실행: JD_GIT=<jangdaejang-data gh-pages 저장소> node tools/page-sweep/tax-sweep.js [개수=40] [씨앗=날짜]   (ONLY='A03|K02|P05' 로 골라 보기)
   대표 12/17 21:18 '모든 유형·모든 카테고리로 다양하게 써 보면 찾을 수 있을 텐데' → 매물·지도·내 집·전월세·청약에 이어 세금.
   가격은 실제 공개 실거래 자료(data/price/<시군구>.json 최근 12개월 거래 중간값, 전국 시·도 돌아가며)에서 뽑고,
   기대 세금은 이 도구가 법령 세율표로 따로 계산해요(화면 계산 코드 tax-engine.js 를 쓰지 않음):
     취득세 — 지방세법 제11조 제1항 제8호(6억 이하 1% · 6~9억 (가격×2/3억−3)% · 9억 초과 3%)·제13조의2(조정 2주택 8% · 3주택 조정 12%/비조정 8% · 4주택 이상 12%)
             ·제151조(지방교육세: 1~3% 세율의 10%, 중과 0.4%)·농어촌특별세법 제5조(85㎡ 초과 0.2%/0.6%/1.0%)·지방세특례제한법 제36조의3(생애최초 200만 원 한도)
     주택 외 — 취득세 4%(농지 3%) + 지방교육세 + 농어촌특별세 = 4.6%(농지 3.4%) · 양도세 1년 미만 50%·2년 미만 40%·그 밖 기본세율 6~45% · 장기보유특별공제 3년 6%~15년 30% · 기본공제 250만 원 · 지방소득세 10%
     재산세 — 지방세법 제110조(공정시장가액비율 1세대1주택 43/44/45%·그 밖 60%)·제111조·제111조의2(표준세율·공시 9억 이하 1주택 특례세율)·제112조(도시지역분 0.14%)·제151조(지방교육세 20%)
   조정대상지역 여부는 화면이 보여 주는 판정(기준일 표시)을 따르되, 서울은 2025.10.16부터 전역 조정이라 '아님'이면 실패로 셈.
   휴대폰 360px · PC 1280px 에서 상식 검사:
   ① 합계가 기대 세금과 다름 ② 세율 표시가 기대 세율과 다름 ③ 항목 합(취득세+감면+지방교육세+농특세) ≠ 합계 · 7월+9월 ≠ 연 재산세 ④ 지역 판정 이상(서울인데 조정 아님)
   ⑤ undefined·NaN·null·[object 같은 깨진 글 ⑥ 화면 가로 넘침 ⑦ 페이지 오류 ⑧ 결과가 안 나옴 ⑨ 잘못된 값(0·음수·글자)을 받아 계산함
   결과 원문: /tmp/page-sweep/tax-<씨앗>.json */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { bigFit } = require('./fit');
const ROOT = path.join(__dirname, '..', '..'), JD = process.env.JD_GIT || '';
const N = +(process.argv[2] || 40), SEED = process.argv[3] || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
if (!JD) { console.log('JD_GIT 이 없어 건너뜀(jangdaejang-data 저장소 경로)'); process.exit(0); }
const MEMO = new Map();
const gs = f => { if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
const J = f => { const b = gs(f); return b ? JSON.parse(b) : null; };
let h = 2166136261; for (const c of SEED) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pickOne = a => a[Math.floor(rnd() * a.length)];
const r10 = x => Math.floor(x / 10) * 10;   // 10원 미만 버림

/* ---------- 법령 세율표로 기대 세금(만 원 단위 입력 → 원) ---------- */
function acqExp(man, n, adj, temp, over, first) {
  const won = man * 1e4; let rate, edu, rural;
  const heavy = n >= 4 ? 12 : n === 3 ? (adj ? 12 : 8) : n === 2 ? (adj && !temp ? 8 : 0) : 0;
  if (heavy) { rate = heavy; edu = 0.4; rural = over ? (heavy === 8 ? 0.6 : 1.0) : 0; }
  else { rate = man <= 60000 ? 1 : man > 90000 ? 3 : Math.round((man / 1e4 * 2 / 3 - 3) * 100) / 100   /* 세율(비율)을 소수점 다섯째 자리에서 반올림해 넷째 자리까지 → % 로는 둘째 자리(6.01억 → 1.01%) */; edu = rate * 0.1; rural = over ? 0.2 : 0; }
  const acq = won * rate / 100, e = won * edu / 100, ru = won * rural / 100;
  let cut = 0; if (first && n === 1 && man <= 120000) cut = Math.min(acq, 200e4);
  const ruCut = over ? cut * 0.2 : 0;   // 농어촌특별세법 제5조 제1항 제1호: 감면받은 취득세의 20%(85㎡ 이하 서민주택은 제4조로 비과세)
  return { rate, acq, edu: e, rural: ru + ruCut, cut, total: acq - cut + e + ru + ruCut };
}
const BASIC = [[1400, 6, 0], [5000, 15, 126], [8800, 24, 576], [15000, 35, 1544], [30000, 38, 1994], [50000, 40, 2594], [100000, 42, 3594], [Infinity, 45, 6594]];
function cgtExp(acq, sale, years, nonBiz) {   // 만 원
  const gain = sale - acq; if (gain <= 0) return { tax: 0, gain };
  const ltd = years >= 3 ? Math.min(30, 6 + 2 * (Math.min(years, 15) - 3)) : 0;
  const base = Math.max(0, gain * (1 - ltd / 100) - 250);
  const basic = add => { for (const [lim, r, d] of BASIC) if (base <= lim) return base * (r + add) / 100 - d; };
  let tax = years < 1 ? base * 0.5 : years < 2 ? base * 0.4 : basic(0);
  if (nonBiz) tax = Math.max(tax, basic(10));
  return { tax, gain, ltd, base };
}
function propExp(gsMan, one) {   // 공시가격(만 원) → 원
  const gsW = gsMan * 1e4, ratio = one ? (gsMan <= 30000 ? 0.43 : gsMan <= 60000 ? 0.44 : 0.45) : 0.6;
  const b = gsW * ratio, sp = one && gsMan <= 90000;
  const T = sp ? [[6e7, 0.05, 0], [1.5e8, 0.1, 3e4], [3e8, 0.2, 12e4], [Infinity, 0.35, 42e4]] : [[6e7, 0.1, 0], [1.5e8, 0.15, 6e4], [3e8, 0.25, 19.5e4], [Infinity, 0.4, 57e4]];
  let prev = 0, tax = 0; for (const [lim, r, fix] of T) { if (b <= lim) { tax = fix + (b - prev) * r / 100; break; } prev = lim; }
  const city = b * 0.0014, edu = tax * 0.2;
  return { ratio, sp, base: b, tax: r10(tax), city: r10(city), edu: r10(edu), total: r10(tax) + r10(city) + r10(edu) };
}

/* ---------- 실제 실거래 가격 뽑기(전국 시·도 돌아가며) ---------- */
const IX = J('data/index.json'); if (!IX) { console.log('자료 index.json 을 못 읽음'); process.exit(1); }
const to = IX.months[IX.months.length - 1], ymAdd = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(4) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + String(m).padStart(2, '0'); };
const from12 = ymAdd(to, -11);
const bySido = {}; for (const c of Object.keys(IX.sgg)) (bySido[IX.sgg[c].sido] = bySido[IX.sgg[c].sido] || []).push(c);
const sidos = Object.keys(bySido).sort();
const real = []; let guard = 0;
while (real.length < N && guard++ < N * 30) {
  const sd = sidos[real.length % sidos.length], code = pickOne(bySido[sd]);
  const P = J('data/price/' + code + '.json'); if (!P || !P.units) continue;
  const us = P.units.filter(u => Array.isArray(u[11]) && u[11].filter(t => String(t[0]).slice(0, 6) >= from12 && t[4] !== 1).length >= 1 && +u[4] >= 20 && +u[4] <= 250);
  if (!us.length) continue;
  const u = pickOne(us), tr = u[11].filter(t => String(t[0]).slice(0, 6) >= from12).map(t => t[3]).sort((a, b) => a - b);
  real.push({ code, sido: sd, gu: IX.sgg[code].name, apt: u[2], area: +u[4], price: tr[Math.floor(tr.length / 2)] });
}
/* 세금 화면의 지역 고르기: 서울(구) · 경기(시·구 목록에 있으면 그 이름, 없으면 '그 밖의 시·군') · 인천 · 그 밖의 지역 */
const regionOf = x => {
  if (/^서울/.test(x.sido)) return { sd: '서울', gu: x.gu.replace(/^서울특별시\s*/, '') };
  if (/^경기/.test(x.sido)) return { sd: '경기', gu: x.gu.replace(/^경기도\s*/, ''), ggFallback: true };
  if (/^인천/.test(x.sido)) return { sd: '인천', gu: '' };
  return { sd: '그 밖의 지역', gu: '' };
};

/* ---------- 시험 입력 ---------- */
const A = [], O = [], K = [], P = [];
real.forEach((x, i) => {
  const n = pickOne([1, 1, 1, 2, 2, 3, 4]);
  const a = { id: 'A' + String(i + 1).padStart(2, '0'), src: x, man: Math.max(1000, Math.round(x.price / 100) * 100), n, rg: regionOf(x), over: x.area > 85, first: n === 1 && rnd() < 0.35, temp: n === 2 && rnd() < 0.4 };
  A.push(a);
  if (i % 2 === 0) P.push({ id: 'P' + String(P.length + 1).padStart(2, '0'), src: x, gs: Math.max(500, Math.round(x.price * pickOne([0.55, 0.65, 0.69, 0.75]) / 100) * 100), one: rnd() < 0.6 });
});
/* 공시가격 끝값(특례 경계 6천만·1.5억·3억·6억·9억 근처) */
[6000, 15000, 30000, 60000, 90000, 90100].forEach(g => P.push({ id: 'P' + String(P.length + 1).padStart(2, '0'), gs: g, one: true }));
/* 6억·9억 경계 취득세 */
[[60000, 1], [60100, 1], [90000, 1], [90100, 1], [120000, 1, true], [120100, 1, true]].forEach(([m, n, f]) => A.push({ id: 'A' + String(A.length + 1).padStart(2, '0'), man: m, n, rg: { sd: '그 밖의 지역', gu: '' }, over: false, first: !!f, temp: false }));
for (let i = 0; i < Math.max(4, Math.round(N / 8)); i++) O.push({ id: 'O' + (i + 1), man: pickOne([4500, 9800, 13500, 21000, 32000, 58000, 120000]) + ri(0, 9) * 100 });
const KINDS = ['comm', 'building', 'land', 'farmland', 'offi'];
for (let i = 0; i < Math.max(6, Math.round(N / 4)); i++) {
  const kind = KINDS[i % KINDS.length], acq = pickOne([8000, 15000, 30000, 52000, 90000, 180000, 420000]) + ri(0, 50) * 100;
  const years = pickOne([0, 1, 2, 3, 5, 8, 12, 16, 22]), sale = Math.round(acq * pickOne([0.8, 1.05, 1.3, 1.7, 2.4, 3.5]) / 100) * 100;
  K.push({ id: 'K' + String(i + 1).padStart(2, '0'), kind, price: pickOne([12000, 35000, 80000, 150000, 600000]), acq, sale, years });
}
const BAD = [{ id: 'X1', v: '0' }, { id: 'X2', v: '-5000' }, { id: 'X3', v: '오억' }, { id: 'X4', v: '' }];
if (process.env.ONLY) { const k = process.env.ONLY.split('|'); for (const L of [A, O, K, P, BAD]) for (let i = L.length - 1; i >= 0; i--) if (!k.includes(L[i].id)) L.splice(i, 1); }

/* ---------- 화면 ---------- */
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
/* '7,140만 원' · '1억 2,300만 원' · '393,600원' · '1억 원' → 원 */
const won = s => { if (!s) return null; s = String(s).replace(/\s+/g, ''); const m = /^(?:(\d[\d,]*)억)?(?:(\d[\d,]*)만)?(?:(\d[\d,]*))?원?$/.exec(s); if (!m || !(m[1] || m[2] || m[3])) return null; const n = x => +(x || '0').replace(/,/g, ''); return n(m[1]) * 1e8 + n(m[2]) * 1e4 + n(m[3]); };
const AMT = '((?:\\d[\\d,]*억\\s*)?(?:\\d[\\d,]*만\\s*)?(?:\\d[\\d,]*)?\\s*원)';
const grab = (txt, label) => { const m = new RegExp(label + '[^\\n]*?[\\t ]+[−-]?' + AMT).exec(txt); return m ? won(m[1]) : null; };
const near = (a, b, rel, abs) => a != null && Math.abs(a - b) <= Math.max(abs, Math.abs(b) * rel);
const W0 = () => { const W = document.documentElement.clientWidth; let over = '';
  for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1 && getComputedStyle(e).position !== 'fixed') { let ok = false; for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x).overflowX; if (o !== 'visible') { ok = true; break; } } if (!ok) { over = (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 20)) + ' ' + Math.round(b.right) + 'px "' + (e.innerText || '').trim().slice(0, 24) + '"'; break; } } }
  return { sw: document.documentElement.scrollWidth, W, over }; };
function common(rec, all, lay) {
  const bad = /undefined|NaN|\bnull\b|\[object|Infinity/.exec(all || ''); if (bad) rec.fails.push('⑤ 깨진 글 ' + bad[0] + ' — ' + all.slice(Math.max(0, bad.index - 30), bad.index + 20).replace(/\s+/g, ' '));
  const dm = /[-−]\d[\d,]*억\s*[-−]\d/.exec(all || ''); if (dm) rec.fails.push('⑤ 빼기표 두 번 — ' + dm[0]);   // 12/23 찾음: '차익 -9억 -4,900만 원'
  if (lay && lay.sw > lay.W + 1) rec.fails.push('⑥ 화면 가로 넘침 ' + lay.sw + 'px > ' + lay.W + ' — ' + lay.over);
  else if (lay && lay.over) rec.fails.push('⑥ 칸이 화면 밖 — ' + lay.over);
}
const fmt = w => w == null ? '-' : (w >= 1e4 ? Math.round(w / 1e4).toLocaleString('ko-KR') + '만' : Math.round(w).toLocaleString('ko-KR')) + '원';

srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/tax/`;
  const br = await pw.chromium.launch(), out = [];
  const WS = (process.env.WIDTHS || '360,1280').split(',').map(Number);
  for (const w of WS) {
    const ctx = await br.newContext(Object.assign(w < 600 ? { viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: w, height: 900 } }, { locale: 'ko-KR', timezoneId: 'Asia/Seoul', serviceWorkers: 'block' }));
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
    const open = async (go) => { const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(base, { waitUntil: 'load' }); await sleep(300); if (go) { await p.click(`[data-go="${go}"]`); await sleep(200); } return { p, errs }; };
    const done = async (rec, p, errs) => { if (errs.length) rec.fails.push('⑦ 페이지 오류: ' + errs[0].slice(0, 120)); await bigFit(p, w, rec, rec.kind); out.push(rec); await p.close(); process.stdout.write(rec.fails.length ? '✗' : rec.warns.length ? '·' : '✓'); };

    /* 1) 주택 취득세 */
    for (const a of A) {
      const { p, errs } = await open('acq');
      const rec = { w, kind: '취득세', id: a.id, inp: { 가격: a.man, 주택수: a.n, 지역: a.rg.sd + ' ' + a.rg.gu, 초과85: a.over, 생애최초: a.first, 이사용: a.temp }, src: a.src && (a.src.gu + ' ' + a.src.apt + ' ' + a.src.area + '㎡'), fails: [], warns: [] };
      try {
        await p.fill('#aPrice', String(a.man));
        await p.selectOption('#aSido', { label: a.rg.sd });
        await sleep(120);
        if (a.rg.gu) { const opts = await p.evaluate(() => [...document.querySelectorAll('#aGu option')].map(o => o.textContent.trim()));
          const hit = opts.find(o => o === a.rg.gu) || opts.find(o => a.rg.gu.indexOf(o) === 0 || o.indexOf(a.rg.gu) === 0) || (a.rg.ggFallback ? opts.find(o => /그 밖/.test(o) && (a.rg.gu.indexOf(o.split(' ')[0]) === 0)) || opts.find(o => /그 밖의 시·군/.test(o)) : null);
          if (hit) await p.selectOption('#aGu', { label: hit }); else rec.warns.push('지역 목록에 없음: ' + a.rg.gu); rec.inp.지역 = a.rg.sd + ' ' + (hit || '?'); }
        await p.click(`#aN [data-v="${a.n}"]`); await sleep(120);
        const adjT = await p.textContent('#aAdjTxt'); const adj = /조정대상지역이에요/.test(adjT) && !/아닙니다/.test(adjT); rec.adj = adj;
        if (a.rg.sd === '서울' && !adj) rec.fails.push('④ 서울(' + a.rg.gu + ')인데 조정대상지역 아님으로 판정 — ' + adjT.slice(0, 60));
        if (a.temp && !(await p.evaluate(() => document.getElementById('aTempW').hidden))) await p.check('#aTemp'); else if (a.temp) a.temp = false;
        rec.inp.이사용 = a.temp;
        if (a.over) await p.check('#aOver');
        if (a.first) await p.check('#aFirst');
        await p.click('#aRun'); await sleep(250);
        const r = await p.evaluate(() => ({ shown: !document.getElementById('aRes').hidden, all: document.getElementById('aRes').innerText || '', err: document.getElementById('aErr').textContent || '' }));
        const lay = await p.evaluate(W0); common(rec, r.all, lay);
        if (!r.shown) { rec.fails.push('⑧ 결과 없음: ' + r.err.slice(0, 80)); }
        else {
          const e = acqExp(a.man, a.n, adj, a.temp, a.over, a.first); rec.exp = { 세율: e.rate, 합계: Math.round(e.total) };
          const tot = grab(r.all, '합계'), acq = grab(r.all, '취득세 [\\d.]+%'), edu = grab(r.all, '지방교육세'), ru = grab(r.all, '농어촌특별세'), cut = grab(r.all, '생애최초 감면 \\([^)]*\\)');
          const rm = /취득세율\s*([\d.]+)%/.exec(r.all); rec.got = { 세율: rm ? +rm[1] : null, 합계: tot, 취득세: acq, 지방교육세: edu, 농특세: ru, 감면: cut };
          rec.head = r.all.split('\n').slice(0, 3).join(' | ');
          if (rm && Math.abs(+rm[1] - e.rate) > 0.01) rec.fails.push(`② 세율 ${rm[1]}% ← 기대 ${e.rate}% (${a.n}채·${adj ? '조정' : '비조정'}${a.temp ? '·이사용' : ''})`);
          /* 생애최초: 지방교육세를 감면 전 기준으로 둔다고 화면이 밝힘(최대 20만 원 차이) → 그 범위는 통과 */
          if (!near(tot, e.total, 0.003, 1e4) && !(a.first && tot != null && tot >= e.total - 1e4 && tot <= e.total + 20.1e4)) rec.fails.push(`① 합계 ${fmt(tot)} ← 기대 ${fmt(e.total)} (취득세 ${fmt(e.acq)}·지방교육세 ${fmt(e.edu)}·농특세 ${fmt(e.rural)}${e.cut ? '·감면 −' + fmt(e.cut) : ''})`);
          if (tot != null && acq != null && edu != null) { const s = acq - (cut || 0) + edu + (ru || 0); if (Math.abs(s - tot) > 1.5e4) rec.fails.push(`③ 항목 합 ${fmt(s)} ≠ 합계 ${fmt(tot)}`); }
          if (a.first && a.n === 1 && a.man <= 120000 && !/생애최초/.test(r.all)) rec.fails.push('① 생애최초인데 감면 표시 없음');
          if (a.first && a.man > 120000 && cut) rec.fails.push('① 12억 넘는데 생애최초 감면을 해 줌');
        }
      } catch (e) { rec.fails.push('시험 오류: ' + e.message.slice(0, 120)); }
      await done(rec, p, errs);
    }
    /* 2) 오피스텔 취득세 4.6% */
    for (const o of O) {
      const { p, errs } = await open('acq'); const rec = { w, kind: '오피스텔', id: o.id, inp: { 가격: o.man }, fails: [], warns: [] };
      try {
        await p.fill('#oPrice', String(o.man)); await p.dispatchEvent('#oPrice', 'input'); await sleep(150);
        const t = await p.innerText('#oRes'); rec.got = t.replace(/\s+/g, ' ').slice(0, 160); common(rec, t, await p.evaluate(W0));
        const m = /합계\s*약?\s*([\d,억만\s]+원)/.exec(t), tot = m ? won(m[1]) : null, exp = o.man * 1e4 * 0.046;
        if (!near(tot, exp, 0.002, 1e4)) rec.fails.push(`① 합계 ${fmt(tot)} ← 기대 ${fmt(exp)}(4.6%)`);
      } catch (e) { rec.fails.push('시험 오류: ' + e.message.slice(0, 120)); }
      await done(rec, p, errs);
    }
    /* 3) 상가·건물·토지·농지·업무용 오피스텔: 취득세 + 양도세 */
    for (const k of K) {
      const { p, errs } = await open('acq'); const rec = { w, kind: '주택 외', id: k.id, inp: { 종류: k.kind, 살때: k.price, 산가격: k.acq, 팔가격: k.sale, 보유: k.years }, fails: [], warns: [] };
      try {
        await p.selectOption('#kKind', k.kind); await p.fill('#kPrice', String(k.price)); await p.fill('#kAcq', String(k.acq)); await p.fill('#kSale', String(k.sale)); await p.fill('#kYears', String(k.years)); await p.dispatchEvent('#kYears', 'input'); await sleep(200);
        const t = await p.innerText('#kRes'); rec.got = t.replace(/\s+/g, ' ').slice(0, 400); common(rec, t, await p.evaluate(W0));
        const pct = k.kind === 'farmland' ? 0.034 : 0.046, m = /취득세 등\s*([\d,억만\s]+원)/.exec(t), acqT = m ? won(m[1]) : null;
        if (!near(acqT, k.price * 1e4 * pct, 0.002, 1e4)) rec.fails.push(`① 취득세 등 ${fmt(acqT)} ← 기대 ${fmt(k.price * 1e4 * pct)}(${pct * 100}%)`);
        const e = cgtExp(k.acq, k.sale, k.years, false), cm = /\(양도세\s*([\d,억만\s]+원)/.exec(t), cg = cm ? won(cm[1]) : null;
        rec.exp = { 양도세: Math.round(e.tax * 1e4), 장특공: e.ltd };
        if (e.gain <= 0) { if (cg && cg > 0) rec.fails.push(`① 손해 보고 파는데 양도세 ${fmt(cg)}`); }
        else if (!near(cg, e.tax * 1e4, 0.003, 1.5e4)) rec.fails.push(`① 양도세 ${fmt(cg)} ← 기대 ${fmt(e.tax * 1e4)} (차익 ${k.sale - k.acq}만·보유 ${k.years}년·장특공 ${e.ltd}%)`);
      } catch (e) { rec.fails.push('시험 오류: ' + e.message.slice(0, 120)); }
      await done(rec, p, errs);
    }
    /* 4) 재산세 */
    for (const q of P) {
      const { p, errs } = await open('prop'); const rec = { w, kind: '재산세', id: q.id, inp: { 공시가격: q.gs, 일세대일주택: q.one }, src: q.src && (q.src.gu + ' ' + q.src.apt), fails: [], warns: [] };
      try {
        await p.fill('#pPrice', String(q.gs)); await p.click('#pWiz .wnext'); await sleep(200);
        await p.click(`#pWiz [data-key="one"] [data-v="${q.one ? 'y' : 'n'}"]`); await sleep(250);
        for (let i = 0; i < 3 && await p.evaluate(() => document.getElementById('pOut').hidden); i++) { await p.click('#pWiz .wnext'); await sleep(250); }
        const r = await p.evaluate(() => ({ shown: !document.getElementById('pOut').hidden, all: document.getElementById('pRes').innerText || '', err: (document.querySelector('#pWiz .werr') || {}).textContent || '' }));
        common(rec, r.all, await p.evaluate(W0));
        if (!r.shown) rec.fails.push('⑧ 결과 없음: ' + r.err.slice(0, 80));
        else {
          const e = propExp(q.gs, q.one); rec.exp = { 합계: e.total, 재산세: e.tax, 도시지역분: e.city, 지방교육세: e.edu, 특례: e.sp };
          const lines = r.all.split('\n').map(s => s.trim()).filter(Boolean);
          const big = won(lines[1]); const at = lab => { const i = lines.findIndex(s => s.indexOf(lab) === 0); return i >= 0 ? won(lines[i + 1]) : null; };
          const jul = at('7월'), sep = at('9월'); rec.got = { 큰글씨: lines[1], 칠월: jul, 구월: sep }; rec.head = lines.slice(0, 3).join(' | ');
          const tot = (jul || 0) + (sep || 0);
          if (!near(tot, e.total, 0.004, 100)) rec.fails.push(`① 7월+9월 ${fmt(tot)} ← 기대 ${fmt(e.total)} (재산세 ${fmt(e.tax)}·도시지역분 ${fmt(e.city)}·지방교육세 ${fmt(e.edu)}${e.sp ? '·특례세율' : ''})`);
          if (big != null && Math.abs(big - tot) > 1e4) rec.fails.push(`③ 큰 글씨 ${lines[1]} ≠ 7월+9월 ${fmt(tot)}`);
          if (q.one && q.gs <= 90000 && !/특례/.test(r.all)) rec.warns.push('1세대1주택 공시 9억 이하인데 특례세율 표시 없음');
          if (q.one && q.gs > 90000 && /특례세율/.test(lines.slice(0, 4).join(' '))) rec.fails.push('② 공시 9억 넘는데 특례세율로 표시');
        }
      } catch (e) { rec.fails.push('시험 오류: ' + e.message.slice(0, 120)); }
      await done(rec, p, errs);
    }
    /* 5) 잘못된 값: 취득세 칸에 0·음수·글자·빈칸 */
    for (const b of BAD) {
      const { p, errs } = await open('acq'); const rec = { w, kind: '잘못된 값', id: b.id, inp: { 가격: b.v }, fails: [], warns: [] };
      try {
        await p.fill('#aPrice', b.v); await p.click('#aRun'); await sleep(200);
        const r = await p.evaluate(() => ({ shown: !document.getElementById('aRes').hidden, all: document.getElementById('aRes').innerText || '', err: document.getElementById('aErr').textContent || '', val: document.getElementById('aPrice').value }));
        rec.got = { 값: r.val, 안내: r.err.slice(0, 80), 결과: r.shown };
        const t = won(((/합계[\t ]+([^\n]+)/.exec(r.all)) || [])[1]);
        if (r.shown && (t == null || t <= 0)) rec.fails.push(`⑨ '${b.v}' 를 받아 ${t == null ? '빈' : t + '원'} 결과를 보여 줌`);
        if (!r.shown && !r.err.trim()) rec.fails.push(`⑨ '${b.v}' — 결과도 안내도 없음`);
        common(rec, r.all + r.err, await p.evaluate(W0));
      } catch (e) { rec.fails.push('시험 오류: ' + e.message.slice(0, 120)); }
      await done(rec, p, errs);
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  const bad = out.filter(r => r.fails.length), warn = out.filter(r => !r.fails.length && r.warns.length);
  console.log(`\n세금 화면 실사용 시험(${SEED}): ${out.length}건 중 통과 ${out.length - bad.length - warn.length} · 주의 ${warn.length} · 실패 ${bad.length}`);
  const by = {}; out.forEach(r => { const k = r.kind + ' ' + r.w; const s = by[k] = by[k] || [0, 0]; s[0]++; if (!r.fails.length) s[1]++; }); console.log('종류별 통과:', Object.entries(by).map(([k, v]) => k + ' ' + v[1] + '/' + v[0]).join(' · '));
  const cnt = {}; bad.forEach(r => r.fails.forEach(f => { const k = f.slice(0, 1); cnt[k] = (cnt[k] || 0) + 1; })); console.log('실패 종류:', JSON.stringify(cnt));
  bad.slice(0, 30).forEach(r => console.log(`  ✗ [${r.w}px ${r.kind} ${r.id}] ${JSON.stringify(r.inp)}${r.src ? ' (' + r.src + ')' : ''}\n     → ${r.fails.join(' / ')}`));
  warn.slice(0, 10).forEach(r => console.log(`  · [${r.w}px ${r.kind} ${r.id}] ${JSON.stringify(r.inp)} → ${r.warns.join(' / ')}`));
  fs.mkdirSync('/tmp/page-sweep', { recursive: true }); fs.writeFileSync('/tmp/page-sweep/tax-' + SEED + '.json', JSON.stringify(out, null, 1));
  process.exit(0);
});
