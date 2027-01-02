/* 화면 실사용 시험 5 — 청약 가점(chungyak/): 질문에 하나씩 답하기(여러 나이·혼인·처분·부양가족·통장·배우자 통장) + 가점 바로 넣기(?score=&sido= 전국 시·도)
   실행: JD_GIT=<jangdaejang-data gh-pages 저장소> node tools/page-sweep/chungyak-sweep.js [개수=30] [씨앗=날짜]   (ONLY='번호|번호' 로 골라 보기, 예: ONLY='Q03|P07')
   대표 12/17 21:18 '모든 유형·모든 카테고리로 다양하게 써 보면 찾을 수 있을 텐데' → 매물·지도·내 집·전월세에 이어 청약.
   답(프로필)은 씨앗 난수로 만들고, 기대 점수는 이 도구가 「주택공급에 관한 규칙」 별표 1 표로 따로 계산해요(화면 계산 코드를 쓰지 않음).
   진단 대상 공고는 실제 공개 자료(data/chungyak/ notices·scores, 청약홈 기준).
   휴대폰 360px · PC 1280px 에서 상식 검사:
   ① 총점이 기대 점수와 다름 ② 항목별 점수(무주택·부양가족·통장)가 기대와 다르거나 항목 합 ≠ 총점 ③ 가점 바로 넣기 — 넣은 점수가 결과에 그대로 안 나옴 / 0~84 밖 값을 받아 줌
   ④ 단지별 진단의 예상 최저 당첨 가점이 0~84 밖 · '가능성 높음'인데 내 점수가 예상 최저 가점보다 낮음 ⑤ undefined·NaN·null·[object 같은 깨진 글 ⑥ 화면 가로 넘침 ⑦ 페이지 오류 ⑧ 질문 진행이 막힘
   결과 원문: /tmp/page-sweep/chungyak-<씨앗>.json */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { bigFit } = require('./fit');
const ROOT = path.join(__dirname, '..', '..'), JD = process.env.JD_GIT || '';
const N = +(process.argv[2] || 30), SEED = process.argv[3] || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
if (!JD) { console.log('JD_GIT 이 없어 건너뜀(jangdaejang-data 저장소 경로)'); process.exit(0); }
const MEMO = new Map();
const gs = f => { if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
let h = 2166136261; for (const c of SEED) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pickOne = a => a[Math.floor(rnd() * a.length)];

/* ---------- 기준일(화면은 기기 날짜 = 한국 시간) ---------- */
const REF = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const S = d => d.toISOString().slice(0, 10);
const back = (y, m, d) => { const r = D(REF); r.setUTCFullYear(r.getUTCFullYear() - y); r.setUTCMonth(r.getUTCMonth() - m); r.setUTCDate(r.getUTCDate() - d); return S(r); };
const mon = (a, b) => { a = D(a); b = D(b); return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) - (b.getUTCDate() < a.getUTCDate() ? 1 : 0); };
const plusY = (s, n) => { const d = D(s); d.setUTCFullYear(d.getUTCFullYear() + n); return S(d); };

/* ---------- 별표 1 기대 점수(이 도구가 따로 계산) ---------- */
function expect(a) {
  let hp = 0;
  if (!a.own) {
    let st = plusY(a.birth, 30);
    if (a.married && a.marDate < st) st = a.marDate;
    if (a.sold && a.soldDate > st) st = a.soldDate;
    if (st <= REF) { const y = Math.floor(mon(st, REF) / 12); hp = Math.min(32, 2 + 2 * y); }   // 1년 미만 2점 · 1년마다 +2 · 15년 이상 32점 (만 30세 미만 미혼은 시작 전 0점)
  }
  const n = a.dep.sp + a.dep.par + a.dep.kid + a.dep.kid30 + a.dep.gk;
  const dp = Math.min(35, 5 + 5 * n);                                                               // 0명 5점 · 1명마다 +5 · 6명 이상 35점 (2027. 11. 25. 전 공고 기준)
  let ac = 0;
  if (a.accDate) { const m = mon(a.accDate, REF); ac = m < 6 ? 1 : m < 12 ? 2 : Math.min(17, 2 + Math.floor(m / 12)); }   // 6개월 미만 1 · 1년 미만 2 · 1년마다 +1 · 15년 이상 17
  if (a.accDate && a.married && a.spAcc) { const m = mon(a.spAcc, REF); ac = Math.min(17, ac + (m < 12 ? 1 : m < 24 ? 2 : 3)); }   // 배우자 통장 최대 3점, 합쳐 17점 한도
  return { hp, dp, ac, sum: hp + dp + ac, n };
}

/* ---------- 답(프로필) 만들기: 나이·혼인·처분·가족·통장을 넓게 ---------- */
const cases = [];
const AGES = [24, 28, 29, 30, 31, 33, 35, 38, 41, 45, 49, 52, 58, 63, 70];
for (let i = 0; i < N; i++) {
  const age = pickOne(AGES), birth = back(age, ri(0, 11), ri(0, 27));
  const a = { id: 'Q' + String(i + 1).padStart(2, '0'), own: rnd() < 0.1, birth, married: age >= 26 && rnd() < 0.6, marDate: '', sold: false, soldDate: '', dep: { sp: 0, par: 0, kid: 0, kid30: 0, gk: 0 }, accDate: '', spAcc: '' };
  if (a.married) { const after = ri(24, Math.max(24, age - 1)); a.marDate = S(new Date(Math.min(D(plusY(birth, after)).getTime(), D(back(0, 1, 0)).getTime()))); a.dep.sp = 1; }
  if (!a.own && age >= 32 && rnd() < 0.2) { a.sold = true; a.soldDate = back(ri(0, Math.min(10, age - 31)), ri(0, 11), ri(0, 27)); }
  const fam = pickOne([0, 0, 1, 1, 2, 2, 3, 4, 5, 7]);
  for (let k = 0; k < fam; k++) { const t = pickOne(age >= 45 ? ['kid', 'kid', 'kid30', 'par', 'gk'] : ['kid', 'kid', 'par']); a.dep[t] = Math.min(9, a.dep[t] + 1); }
  const accY = pickOne([-1, 0, 0, 1, 2, 3, 5, 8, 11, 14, 15, 18, 25]);
  if (accY >= 0) a.accDate = accY === 0 ? back(0, ri(0, 11), ri(1, 27)) : back(Math.min(accY, age - 1), ri(0, 11), ri(0, 27));
  if (a.married && a.accDate && rnd() < 0.5) a.spAcc = back(pickOne([0, 1, 2, 6]), ri(0, 11), ri(1, 27));
  a.exp = expect(a); cases.push(a);
}
/* 가점 바로 넣기: 끝값·흔한 값 + 전국 시·도 돌아가며 · 안 되는 값 */
const SIDOS = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
const quick = [0, 84, 12, 33, 45, 52, 57, 60, 64, 69, 74, 79].map((s, i) => ({ id: 'P' + String(i + 1).padStart(2, '0'), score: String(s), sido: SIDOS[(i + ri(0, 16)) % SIDOS.length] }));
['85', '-3', '64.5', '육십'].forEach((s, i) => quick.push({ id: 'X' + (i + 1), score: s, bad: true }));
if (process.env.ONLY) { const k = process.env.ONLY.split('|'); for (const L of [cases, quick]) for (let i = L.length - 1; i >= 0; i--) if (!k.includes(L[i].id)) L.splice(i, 1); }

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

/* 결과 화면 읽기 + 공통 검사 */
const READ = () => {
  const $ = id => document.getElementById(id), W = document.documentElement.clientWidth;
  const bars = [...document.querySelectorAll('#bars .bar')].map(b => { const m = /(\d+)\s*\/\s*(\d+)점/.exec(b.querySelector('.h').innerText); return m ? [+m[1], +m[2]] : null; });
  const cuts = [...document.querySelectorAll('#gen .gi')].map(g => { const m = /예상 최저 당첨 가점 (\d+)(?:~(\d+))?점/.exec(g.innerText); const p = g.querySelector('.pill'); return { lo: m ? +m[1] : null, hi: m ? +(m[2] || m[1]) : null, g: p ? p.innerText.trim() : '', t: g.innerText.replace(/\s+/g, ' ').slice(0, 120) }; });
  let over = '';
  for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1) { let ok = false; for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { ok = true; break; } } if (!ok) { over = (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 20)) + ' ' + Math.round(b.right) + 'px "' + (e.innerText || '').trim().slice(0, 24) + '"'; break; } } }
  const res = $('result');
  return { shown: res && !res.hidden, tot: ($('tot') || {}).textContent, bars, cuts, gen: (($('gen') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 500), all: res ? res.innerText : '', sw: document.documentElement.scrollWidth, W, over, qErr: ($('qErr') || {}).textContent || '' };
};
function common(rec, r, my) {
  const bad = /undefined|NaN|\bnull\b|\[object|Infinity/.exec(r.all); if (bad) rec.fails.push('⑤ 깨진 글 ' + bad[0] + ' — ' + r.all.slice(Math.max(0, bad.index - 30), bad.index + 20).replace(/\s+/g, ' '));
  if (r.sw > r.W + 1) rec.fails.push('⑥ 화면 가로 넘침 ' + r.sw + 'px > ' + r.W + ' — ' + r.over);
  rec.nCut = r.cuts.length;
  for (const c of r.cuts) {
    if (c.lo == null) continue;
    if (c.lo < 0 || c.hi > 84 || c.lo > c.hi) { rec.fails.push(`④ 예상 최저 당첨 가점이 이상함(${c.lo}~${c.hi}점) — ${c.t}`); break; }
    if (/가능성 높음/.test(c.g) && my < c.lo) { rec.fails.push(`④ 내 ${my}점이 예상 최저 ${c.lo}점보다 낮은데 '가능성 높음' — ${c.t}`); break; }
    if (/낮음/.test(c.g) && my >= c.hi + 1 && c.hi > 0) { rec.warns.push(`내 ${my}점이 예상 최저 ${c.lo}~${c.hi}점보다 높은데 '낮음' — ${c.t}`); break; }
  }
  if (!/공고/.test(r.gen)) rec.warns.push('단지별 진단 글이 비었음');
}

srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/chungyak/`;
  const br = await pw.chromium.launch(), out = [];
  const WS = (process.env.WIDTHS || '360,1280').split(',').map(Number);
  for (const w of WS) {
    const ctx = await br.newContext(Object.assign(w < 600 ? { viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: w, height: 900 } }, { locale: 'ko-KR', timezoneId: 'Asia/Seoul', serviceWorkers: 'block' }));
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });   // 앞 사람 답이 이 기기에 남아 되살아나지 않게(처음 온 사람처럼)
    /* 1) 질문에 하나씩 답하기 */
    for (const a of cases) {
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      const rec = { w, kind: '질문', id: a.id, ans: { own: a.own, birth: a.birth, married: a.married, marDate: a.marDate, soldDate: a.soldDate, dep: a.dep, accDate: a.accDate, spAcc: a.spAcc }, exp: a.exp, fails: [], warns: [] };
      try {
        await p.goto(base, { waitUntil: 'load' }); await sleep(400);
        let steps = 0;
        while (steps++ < 12) {
          if (await p.evaluate(() => !document.getElementById('result').hidden)) break;
          const q = await p.evaluate(() => (document.querySelector('#qBox .q') || {}).textContent || '');
          if (/집이 없나요/.test(q)) await p.click(`#qBox .opt[data-v="${a.own ? 'y' : 'n'}"]`);
          else if (/생년월일/.test(q)) { await p.fill('#qd', a.birth); await p.click('#next'); }
          else if (/혼인신고를/.test(q)) { await p.click(`#qBox .opt[data-v="${a.married ? 'y' : 'n'}"]`); if (a.married) { await p.fill('#marDate', a.marDate); await p.click('#next'); } }
          else if (/처분한 적/.test(q)) { await p.click(`#qBox .opt[data-v="${a.sold ? 'y' : 'n'}"]`); if (a.sold) { await p.fill('#soldDate', a.soldDate); await p.click('#next'); } }
          else if (/부양가족/.test(q)) {
            for (const k of ['par', 'kid', 'kid30', 'gk']) for (let j = 0; j < a.dep[k]; j++) await p.click(`#qBox .stp button[data-k="${k}"][data-d="1"]`).catch(() => {});
            const shown = await p.evaluate(() => ['sp', 'par', 'kid', 'kid30', 'gk'].reduce((s, k) => s + (+((document.getElementById('dv_' + k) || {}).textContent) || 0), 0));
            if (shown !== a.exp.n) rec.fails.push(`② 부양가족 칸 합 ${shown}명 ≠ 누른 ${a.exp.n}명`);
            await p.click('#next');
          }
          else if (/배우자의 청약통장/.test(q)) { if (a.spAcc) await p.fill('#qd', a.spAcc); else await p.check('#qnone'); await p.click('#next'); }
          else if (/청약통장/.test(q)) { if (a.accDate) await p.fill('#qd', a.accDate); else await p.check('#qnone'); await p.click('#next'); }
          else { rec.fails.push('⑧ 모르는 질문: ' + q.slice(0, 40)); break; }
          await sleep(120);
          const er = await p.evaluate(() => (document.getElementById('err') || {}).textContent || '');
          if (er) { rec.fails.push('⑧ 질문 진행이 막힘: ' + er + ' (' + q.slice(0, 30) + ')'); break; }
        }
        await sleep(1500);
        await p.waitForFunction(() => !/불러오는 중/.test((document.getElementById('gen') || {}).innerText || ''), null, { timeout: 15000 }).catch(() => {});
        const r = await p.evaluate(READ);
        rec.tot = r.tot; rec.bars = r.bars; rec.gen = r.gen.slice(0, 300);
        if (!r.shown) { if (!rec.fails.length) rec.fails.push('⑧ 결과 화면이 안 뜸'); }
        else {
          const tot = +r.tot, e = a.exp;
          if (tot !== e.sum) rec.fails.push(`① 총점 ${r.tot}점 ≠ 기대 ${e.sum}점(무주택 ${e.hp}·부양 ${e.dp}·통장 ${e.ac})`);
          const b = r.bars.filter(Boolean);
          if (b.length !== 3) rec.fails.push('② 항목별 막대가 3개가 아님(' + b.length + ')');
          else {
            if (b[0][0] !== e.hp || b[1][0] !== e.dp || b[2][0] !== e.ac) rec.fails.push(`② 항목 점수 ${b.map(x => x[0]).join('·')} ≠ 기대 ${e.hp}·${e.dp}·${e.ac}`);
            if (b[0][0] + b[1][0] + b[2][0] !== tot) rec.fails.push(`② 항목 합 ${b[0][0] + b[1][0] + b[2][0]} ≠ 총점 ${tot}`);
            if (b[0][1] !== 32 || b[1][1] !== 35 || b[2][1] !== 17) rec.fails.push('② 만점 표기 ' + b.map(x => x[1]).join('·'));
          }
          common(rec, r, tot);
        }
      } catch (e) { rec.fails.push('시험 오류: ' + String(e && e.message || e).slice(0, 140)); }
      if (errs.length) rec.fails.push('⑦ 페이지 오류: ' + errs[0].slice(0, 120));
      await bigFit(p, w, rec, rec.kind || 'x'); out.push(rec); await p.close();
      process.stdout.write(rec.fails.length ? '✗' : rec.warns.length ? '·' : '✓');
    }
    /* 2) 가점 바로 넣기(주소 ?score=&sido= 와 칸에 넣기 번갈아) */
    for (const [i, x] of quick.entries()) {
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      const rec = { w, kind: '바로 넣기', id: x.id, score: x.score, sido: x.sido || '', fails: [], warns: [] };
      try {
        const viaUrl = !x.bad && i % 2 === 0;
        await p.goto(base + (viaUrl ? `?score=${encodeURIComponent(x.score)}&sido=${encodeURIComponent(x.sido)}` : ''), { waitUntil: 'load' }); await sleep(500);
        if (!viaUrl) {
          if (x.sido) await p.evaluate(s => { const e = document.getElementById('eSido'), F = { 충북: '충청북도', 충남: '충청남도', 경북: '경상북도', 경남: '경상남도', 전북: '전북', 전남: '광주·전남', 광주: '광주·전남', 강원: '강원' }, o = [...e.options].find(o => o.value === s || o.textContent.indexOf(s) === 0 || o.textContent.indexOf(F[s] || '@@') >= 0); if (o) { e.value = o.value; e.dispatchEvent(new Event('change')); } }, x.sido);
          await p.evaluate(v => { document.getElementById('qScore').value = v; }, x.score); await p.click('#qGo');
        }
        await sleep(1500);
        await p.waitForFunction(() => !/불러오는 중/.test((document.getElementById('gen') || {}).innerText || ''), null, { timeout: 15000 }).catch(() => {});
        const r = await p.evaluate(READ);
        rec.tot = r.tot; rec.gen = r.gen.slice(0, 300);
        if (x.bad) { if (r.shown) rec.fails.push(`③ 0~84 밖·정수 아닌 '${x.score}'을 받아 결과를 보여 줌(총점 ${r.tot})`); else if (!r.qErr) rec.warns.push(`'${x.score}' 넣었을 때 안내 글이 없음`); }
        else if (!r.shown) rec.fails.push('③ 가점을 넣었는데 결과가 안 뜸 ' + (r.qErr || ''));
        else {
          if (String(r.tot).trim() !== x.score) rec.fails.push(`③ 넣은 ${x.score}점 ≠ 화면 ${r.tot}점`);
          if (r.gen.indexOf('내 가점 ' + x.score + '점') < 0 && /공고/.test(r.gen) && !/공고가 없어요/.test(r.gen)) rec.fails.push(`③ 단지별 진단에 '내 가점 ${x.score}점'이 없음`);
          const sdOn = await p.evaluate(() => { const b = document.querySelector('#genSeg button.on'); return b ? b.textContent : ''; });
          rec.scope = sdOn;
          if (x.sido && sdOn !== '전국' && sdOn.indexOf(x.sido) < 0 && !({ 충북: /충청북/, 충남: /충청남/, 경북: /경상북/, 경남: /경상남/, 전남: /광주·전남/, 광주: /광주/ }[x.sido] || /@@/).test(sdOn)) rec.fails.push(`③ 고른 시·도(${x.sido})와 다른 시·도(${sdOn}) 공고로 진단`);
          common(rec, r, +x.score);
        }
      } catch (e) { rec.fails.push('시험 오류: ' + String(e && e.message || e).slice(0, 140)); }
      if (errs.length) rec.fails.push('⑦ 페이지 오류: ' + errs[0].slice(0, 120));
      await bigFit(p, w, rec, rec.kind || 'x'); out.push(rec); await p.close();
      process.stdout.write(rec.fails.length ? '✗' : rec.warns.length ? '·' : '✓');
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  fs.mkdirSync('/tmp/page-sweep', { recursive: true });
  fs.writeFileSync('/tmp/page-sweep/chungyak-' + SEED + '.json', JSON.stringify(out, null, 1));
  const ok = out.filter(r => !r.fails.length).length, kinds = {};
  out.forEach(r => r.fails.forEach(f => { const k = f.slice(0, 1); kinds[k] = (kinds[k] || 0) + 1; }));
  const cut = out.filter(r => r.nCut).length;
  console.log(`\n청약 가점 실사용 시험(${SEED}, 기준일 ${REF}): ${out.length}건(${WS.join('·')}px · 질문 ${cases.length} · 바로 넣기 ${quick.length}) 중 통과 ${ok} · 주의 ${out.filter(r => !r.fails.length && r.warns.length).length} · 실패 ${out.length - ok} · 단지별 진단이 나온 건 ${cut}`);
  console.log('실패 종류: ' + JSON.stringify(kinds));
  out.filter(r => r.fails.length || r.warns.length).slice(0, 40).forEach(r => console.log(`  ${r.fails.length ? '✗' : '·'} [${r.w}px ${r.kind} ${r.id}${r.score != null ? ' ' + r.score + '점 ' + r.sido : ''}] → ${r.fails.concat(r.warns).join(' / ')}`));
});
