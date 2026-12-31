/* 화면 실사용 시험 9 — 갈아타기: 매매 갈아타기 계산기(switch/) + 전월세 갈아타는 타이밍(switch/timing/)
   실행: JD_GIT=<jangdaejang-data gh-pages 저장소> node tools/page-sweep/switch-sweep.js [개수=30] [씨앗=날짜]   (ONLY='단지명|단지명' 으로 골라 보기)
   대표 12/17 21:18 '모든 유형·모든 카테고리로 다양하게 써 보면 찾을 수 있을 텐데' → 매물·지도·내 집·전월세·청약·세금·대출·재개발에 이어 갈아타기.
   실제 공개 자료로 전국 시·도 고르게, 여러 가격대·주택 수·보유/거주 기간·대출·지역을 섞어 휴대폰 360px·PC 1280px 에서:
   [매매 갈아타기 switch/] 지금 집 고르기 — 짝수: 단지 검색칸에 사람 말투로 쳐서 고르기(이름·띄어쓰기 없앰·'아파트' 붙임·앞 글자만) / 홀수: 내 집 시세에서 넘어오기(?src=mine)
     상식 검사: ① 단지를 못 찾음·고른 단지/평형이 다름 ② 예상 매도가 ≠ 화면에 적힌 추정 시세 · 시세가 ㎡당 50만~1억 밖
     ③ 양도세 표 산수(양도차익 = 양도가액 − 취득가액 − 필요경비, 합계 ≤ 차익, 비과세면 0원) · 1주택·2년 보유·(조정이면 2년 거주)·12억 이하인데 과세
     ④ 매도 정산 산수(손에 남는 돈 = 매도가 − 대출 − 양도세 − 중개보수, 자기자본 = 남는 돈 + 보탤 현금)
     ⑤ ③번 '지금 갈 수 있는 단지' — 추정 시세가 최대 집값보다 큼 · 필요 현금이 자기자본보다 큼 · 고른 지역 밖 단지 ⑥ 깨진 글 ⑦ 같은 낱말 두 번 ⑧ 가로 넘침 ⑨ 페이지 오류
   [전월세 타이밍 switch/timing/] 실제 전월세 계약(data/rent/{구}.json)의 보증금·월세로 지금 집·갱신·새 집 조건을 넣고 동네 시세(지금 동네·희망 동네)를 고른 뒤
     상식 검사: ① 카드 3개(재계약·만기 이사·지금 이사)가 없음·음수 ② '가장 적게' 표시가 실제 가장 작은 카드와 다름 · 강조 글과 차이 금액이 카드 숫자와 다름
     ③ 한 번 드는 비용 표 합계 ≠ 줄 합 ④ 보증금 자금(돌려받을 = 보증금 − 대출, 새 집 낼 = 보증금 − 대출) 틀림 ⑤ 동네 시세 '불러오지 못했어요' ⑥~⑨ 같음
   PAGE=switch|timing 으로 한 화면만. 결과 원문: /tmp/page-sweep/switch-<씨앗>.json */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { bigFit } = require('./fit');
const ROOT = path.join(__dirname, '..', '..'), JD = process.env.JD_GIT || '';
const N = +(process.argv[2] || 30), SEED = process.argv[3] || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
if (!JD) { console.log('JD_GIT 이 없어 건너뜀(jangdaejang-data 저장소 경로)'); process.exit(0); }
const MEMO = new Map();
const gs = f => { if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
const J = f => { const b = gs(f); try { return b ? JSON.parse(b) : null; } catch (e) { return null; } };
let h = 2166136261; for (const c of SEED) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
const pickOne = a => a[Math.floor(rnd() * a.length)];
const r100 = v => Math.round(v / 100) * 100;

const IX = J('data/index.json');
if (!IX || !IX.sgg || !IX.sido) { console.log('단지 색인(data/index.json)을 못 읽음'); process.exit(1); }
const SHORT = {}; IX.sido.forEach(s => SHORT[s.name] = s.short || s.name);
const bySido = {}; Object.keys(IX.sgg).forEach(g => { const s = IX.sgg[g]; (bySido[s.sido] = bySido[s.sido] || []).push(g); });
const sidos = IX.sido.map(s => s.name).filter(n => bySido[n]);
const lastNZ = a => { for (let i = (a || []).length - 1; i >= 0; i--) if (a[i] > 0) return a[i]; return 0; };
const QSTYLE = [a => a, a => a.replace(/\s+/g, ''), a => /아파트$/.test(a) ? a : a + '아파트', a => a.replace(/\s+/g, '').slice(0, Math.max(3, Math.ceil(a.replace(/\s+/g, '').length * 0.7)))];

/* ---------- 매매 갈아타기 시험 고르기 ---------- */
const sw = []; let guard = 0;
while (sw.length < N && guard++ < N * 40) {
  const sd = sidos[sw.length % sidos.length], g = pickOne(bySido[sd]);
  const P = J('data/price/' + g + '.json'); if (!P || !Array.isArray(P.units) || !P.units.length) continue;
  const us = P.units.filter(u => u[0] === g && lastNZ(u[6]) > 0 && u[2] && u[3]); if (!us.length) continue;
  const u = pickOne(us); if (sw.some(x => x.apt === u[2] && x.g === g)) continue;
  const i = sw.length, sdo = IX.sido.find(s => s.name === sd);
  const houses = [1, 1, 1, 2, 3][Math.floor(rnd() * 5)];
  const acqY = 2008 + Math.floor(rnd() * 18), acqD = `${acqY}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-15`;
  const holdMax = Math.max(0, 2026.9 - acqY - 0.1);
  const live = Math.round(rnd() * holdMax * 2) / 2;
  /* 갈아탈 지역: 화면처럼 시·도 → 시·군·구(선택)로 고름 — 지금 집과 같은 시·도 60% */
  const tsd = rnd() < 0.6 ? sd : pickOne(sidos), tg = rnd() < 0.5 ? pickOne(bySido[tsd]) : '';
  sw.push({ i, mode: i % 2 ? 'mine' : 'search', sd, sdId: sdo && sdo.id, g, gn: IX.sgg[g].name, dong: u[1], jb: u[8], apt: u[2], band: u[3], area: u[4],
    q: QSTYLE[Math.floor(i / 2) % QSTYLE.length](u[2]), acqRatio: 0.35 + rnd() * 0.6, acqDate: acqD, live, houses,
    loanRatio: [0, 0.1, 0.3, 0.5][Math.floor(rnd() * 4)], tsd, tg, extra: pickOne([0, 1000, 5000, 20000]), income: pickOne([3000, 5000, 8000, 12000, 20000]) });
}
/* ---------- 전월세 타이밍 시험 고르기 ---------- */
const tm = []; guard = 0;
const NT = Math.max(6, Math.round(N / 2));
while (tm.length < NT && guard++ < NT * 40) {
  const sd = sidos[(tm.length * 3 + 1) % sidos.length], g = pickOne(bySido[sd]);
  const R = J('data/rent/' + g + '.json'); if (!R || !Array.isArray(R.units) || !R.units.length) continue;
  const kind = rnd() < 0.5 ? 'jeonse' : 'wolse';
  const ok = R.units.filter(u => kind === 'jeonse' ? lastNZ(u[7]) > 0 : lastNZ(u[8]) > 0 && lastNZ(u[9]) > 0); if (ok.length < 2) continue;
  const a = pickOne(ok), b = pickOne(ok);
  const g1 = pickOne(bySido[sd]), R1 = J('data/rent/' + g1 + '.json'), d1 = R1 && R1.units && R1.units.length ? pickOne(R1.units)[0] : '';
  const dep0 = kind === 'jeonse' ? lastNZ(a[7]) : lastNZ(a[8]), rent0 = kind === 'jeonse' ? 0 : lastNZ(a[9]);
  const dep2 = kind === 'jeonse' ? lastNZ(b[7]) : lastNZ(b[8]), rent2 = kind === 'jeonse' ? 0 : lastNZ(b[9]);
  tm.push({ i: tm.length, sd, g, gn: IX.sgg[g].name, dong: a[0], apt: a[1], g1, d1, kind, mLeft: Math.floor(rnd() * 23), dep0, rent0, fee0: pickOne([0, 10, 20, 35]),
    loan0: kind === 'jeonse' ? r100(dep0 * pickOne([0, 0, 0.3, 0.6])) : 0, rate: pickOne([3.2, 3.9, 4.5]),
    depR: kind === 'jeonse' ? r100(dep0 * (1 + rnd() * 0.05)) : dep0, rentR: kind === 'jeonse' ? 0 : Math.round(rent0 * 1.05),
    dep2, rent2, fee2: pickOne([0, 15, 25]), loan2: kind === 'jeonse' ? r100(dep2 * pickOne([0, 0.5, 0.8])) : 0, move: pickOne(['', 80, 150]),
    est: pickOne(['agreed', 'none', 'unknown']), eAmt: pickOne(['', 50, 200]), overlap: pickOne(['', 0, 1, 2]) });
}
if (process.env.ONLY) { const keep = process.env.ONLY.split('|'), f = a => a.filter(x => keep.some(k => (x.apt || '').indexOf(k) >= 0)); sw.splice(0, sw.length, ...f(sw)); tm.splice(0, tm.length, ...f(tm)); }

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
/* '1억 3,000만원' · '−2,500만' · '0' · '1.3억' → 만원 */
const man = s => { s = String(s || '').replace(/[\s\u2060+]/g, ''); const neg = /^[−-]/.test(s); s = s.replace(/^[−-]/, '');
  const m = /^(?:([\d.]+)억)?(?:([\d,]+)만)?/.exec(s); if (!m || (!m[1] && !m[2])) { const z = /^0/.test(s) ? 0 : NaN; return z; }
  const v = (m[1] ? parseFloat(m[1]) * 10000 : 0) + (m[2] ? +m[2].replace(/,/g, '') : 0); return neg ? -v : v; };
const OVER = () => { const W = document.documentElement.clientWidth; let over = '';
  for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (!b.width || b.right <= W + 1 || getComputedStyle(e).visibility === 'hidden') continue;
    if (e.closest('table,svg,canvas,[class*="chips"],.qbar,.qrow')) continue;
    let p = e.parentElement, skip = false; while (p && p !== document.body) { const cs = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(cs.overflowX)) { skip = true; break; } p = p.parentElement; }
    if (skip) continue; over = (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30)) + ' ' + Math.round(b.right) + 'px'; break; }
  return { sw: document.documentElement.scrollWidth, W, over }; };
const BAD = txt => { const f = []; const bad = /undefined|NaN|\bnull\b|\[object|Infinity/.exec(txt); if (bad) f.push('⑥ 깨진 글 ' + bad[0] + ' — ' + txt.slice(Math.max(0, bad.index - 30), bad.index + 20).replace(/\s+/g, ' '));
  const dup = /(?:^|[^가-힣])(원|만|억|세|년|개월|곳|만원|아파트|단지)[ \t]+\1(?=\s|$|[^가-힣])/m.exec(txt); if (dup) f.push("⑦ 같은 낱말 두 번 '" + dup[0] + "'"); return f; };
/* 칸 채우기: 사람이 치듯 fill — 5초 안에 안 되면 어느 칸인지 적고 넘어감(시험 도구가 멈추지 않게) */
async function put(p, id, v, rec) {
  try { await p.fill('#' + id, String(v), { timeout: 5000 }); await p.dispatchEvent('#' + id, 'input'); }
  catch (e) { const st = await p.evaluate(i => { const e = document.getElementById(i); if (!e) return '없음'; const b = e.getBoundingClientRect(); return (e.offsetParent ? '보임' : '숨음') + (e.disabled ? '·잠김' : '') + (e.readOnly ? '·읽기 전용' : '') + ' ' + Math.round(b.width) + 'px ' + e.type; }, id).catch(() => '?');
    rec.fails.push(`시험 오류: '${id}' 칸에 못 넣음(${st}) — ${String(e.message).split('\n')[0].slice(0, 80)}`); }
}
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 2 : t);

async function runSwitch(p, base, w, x, rec) {
  const set = (id, v) => put(p, id, v, rec);
  if (x.mode === 'mine') {
    const q = new URLSearchParams({ src: 'mine', sd: x.sdId, d: [x.g, x.dong, x.jb, x.apt].join('|'), b: x.band });
    await p.goto(base + 'switch/?' + q, { waitUntil: 'load' });
    await p.waitForFunction(() => { const s = document.querySelector('#pkHome .sel'); return s && s.textContent.trim(); }, null, { timeout: 20000 }).catch(() => {});
  } else {
    await p.goto(base + 'switch/', { waitUntil: 'load' });
    await p.focus('#pkHome .psido'); await p.waitForFunction(() => document.querySelector('#pkHome .psido').options.length > 1, null, { timeout: 15000 });
    await p.selectOption('#pkHome .psido', x.sd); await sleep(100);
    await p.selectOption('#pkHome .psgg', x.g); await sleep(200);
    await p.fill('#pkHome .pq', x.q); await p.dispatchEvent('#pkHome .pq', 'input');
    await sleep(900);   /* 구를 고를 때 이미 '전체 목록'이 떠 있어서, 친 글로 다시 찾을 때까지(200ms 뒤 검색) 기다림 */
    await p.waitForFunction(() => document.querySelector('#pkHome .res [data-k], #pkHome .res .mini'), null, { timeout: 15000 }).catch(() => {});
    const items = await p.evaluate(() => [...document.querySelectorAll('#pkHome .res [data-k]')].map(d => d.dataset.k));
    const want = [x.dong, x.jb, x.apt].join('|'), at = items.indexOf(want);
    if (at < 0) { rec.fails.push(`① 단지 검색 '${x.q}'에서 ${x.apt}(${x.dong})을 못 찾음 — ${items.length ? '첫째: ' + items.slice(0, 3).map(k => k.split('|')[2]).join('·') : '결과 없음'}`); return; }
    rec.pos = at + 1; if (at >= 10) rec.warns.push(`검색 결과 ${at + 1}번째`);
    await p.click(`#pkHome .res [data-k]:nth-child(${at + 1})`);
    await sleep(200);
    const bi = await p.evaluate(b => [...document.querySelectorAll('#pkHome .bands button')].findIndex(e => e.textContent.replace(/\u2060/g, '').trim().startsWith(b + ' ·')), x.band);
    if (bi < 0) { rec.fails.push(`① 평형 ${x.band} 단추가 없음`); return; }
    if (!(await p.evaluate(() => document.querySelector('#pkHome .bands button.on')))) await p.click(`#pkHome .bands button:nth-child(${bi + 1})`);
    await p.waitForFunction(() => { const s = document.querySelector('#pkHome .sel'); return s && s.textContent.trim(); }, null, { timeout: 15000 }).catch(() => {});
  }
  const sel = await p.evaluate(() => ((document.querySelector('#pkHome .sel') || {}).textContent || '').replace(/\u2060/g, ''));
  rec.sel = sel.replace(/\s+/g, ' ').slice(0, 200);
  if (!sel.trim()) { rec.fails.push('① 지금 집이 안 골라짐'); return; }
  if (sel.indexOf(x.apt) < 0 || sel.indexOf(x.band) < 0) rec.fails.push(`① 고른 집이 다름: '${sel.slice(0, 60)}' ← ${x.apt} ${x.band}`);
  const sm = /추정 시세 ([^원(]+)원/.exec(sel), shown = sm ? man(sm[1]) : NaN, sale0 = man((await p.inputValue('#sale')).replace(/,/g, '') + '만');
  if (!(shown > 0)) rec.fails.push('② 추정 시세가 없음: ' + sel.slice(0, 80));
  else {
    if (!near(shown, sale0, 1)) rec.fails.push(`② 예상 매도가 ${sale0}만 ≠ 화면 추정 시세 ${shown}만`);
    const pm = shown / x.area; if (pm < 20 || pm > 10000) rec.fails.push(`② 추정 시세 ㎡당 ${Math.round(pm)}만 원(전용 ${x.area}㎡ ${shown}만) — 말이 안 되는 값`);
  }
  const sale = shown > 0 ? shown : sale0;
  rec.in = { sale, acq: r100(sale * x.acqRatio), acqDate: x.acqDate, live: x.live, houses: x.houses, oldLoan: r100(sale * x.loanRatio), to: x.tsd + (x.tg ? ' ' + IX.sgg[x.tg].name : ''), extra: x.extra, income: x.income };
  await set('acq', rec.in.acq); await set('acqDate', x.acqDate); await p.dispatchEvent('#acqDate', 'change');
  await set('live', x.live); await set('oldLoan', rec.in.oldLoan); await set('extra', x.extra); await set('income', x.income);
  await p.click(`#houses button[data-v="${x.houses}"]`);
  try { await p.selectOption('#rSido', x.tsd, { timeout: 8000 }); if (x.tg) await p.selectOption('#rSgg', x.tg, { timeout: 5000 }); }
  catch (e) { rec.fails.push('시험 오류: 갈아탈 지역 고르기 실패 — ' + String(e.message).split('\n')[0].slice(0, 80)); }
  rec.in.cat = await p.inputValue('#region');
  await sleep(300);
  /* 고른 지역으로 다시 찾을 때까지(앞 지역 목록이 잠깐 남아 있음 — recLead 첫머리가 고른 지역 이름으로 바뀜) */
  await p.waitForFunction(lab => { const b = document.getElementById('recList'), l = document.getElementById('recLead'); return b && !/불러오는 중/.test(b.textContent) && l && l.textContent.indexOf(lab) === 0; }, rec.in.to, { timeout: 25000 }).catch(() => rec.warns.push('단지 목록이 25초 안에 고른 지역으로 안 바뀜'));
  await sleep(300);
  const D = await p.evaluate(() => {
    const rows = id => [...document.querySelectorAll('#' + id + ' tr')].map(t => [...t.children].map(c => c.textContent.trim()));
    return { verdict: (document.getElementById('verdict') || {}).textContent || '', cgt: rows('cgtTbl'), sale: rows('saleTbl'), maxP: (document.getElementById('maxP') || {}).textContent || '',
      hold: (document.getElementById('holdHint') || {}).textContent || '', adjOn: (document.querySelector('#adj button.on') || {}).dataset ? document.querySelector('#adj button.on').dataset.v : '',
      recs: [...document.querySelectorAll('#recList .rc')].map(e => ({ nm: (e.querySelector('h3') || {}).textContent || '', loc: (e.querySelector('.loc') || {}).textContent || '', v: [...e.querySelectorAll('.nums .v')].map(v => v.textContent.trim()) })),
      recMsg: (document.getElementById('recList') || {}).innerText || '', all: document.getElementById('app') ? document.getElementById('app').innerText : document.body.innerText };
  });
  rec.out = { verdict: D.verdict, maxP: D.maxP, hold: D.hold, adj: D.adjOn, cgt: D.cgt.map(r => r.join(' ')).join(' / '), sale: D.sale.map(r => r.join(' ')).join(' / '), recs: D.recs.slice(0, 3).map(r => r.nm + ' ' + r.v.join('·')), recN: D.recs.length };
  const row = (tb, k) => { const r = tb.find(r => r[0].replace(/\s+/g, ' ').startsWith(k)); return r ? man(r[1]) : NaN; };
  /* ③ 양도세 */
  const ga = row(D.cgt, '양도가액'), aq = -row(D.cgt, '취득가액'), ex = -row(D.cgt, '필요경비'), gain = row(D.cgt, '양도차익'), tot = row(D.cgt, '양도세 합계');
  if ([ga, aq, ex, gain, tot].some(v => isNaN(v))) rec.fails.push('③ 양도세 표 칸이 비었음: ' + rec.out.cgt.slice(0, 120));
  else {
    if (!near(gain, Math.max(0, ga - aq - ex), 2)) rec.fails.push(`③ 양도차익 ${gain}만 ≠ ${ga} − ${aq} − ${ex}`);
    if (tot < 0 || tot > Math.max(0, gain) + 1) rec.fails.push(`③ 양도세 합계 ${tot}만이 차익 ${gain}만보다 큼/음수`);
    if ((/^✓/.test(D.verdict) || /양도세가 없어요/.test(D.verdict)) && !/12억 초과/.test(D.verdict) && tot !== 0) rec.fails.push(`③ '${D.verdict}'인데 양도세 ${tot}만`);
    const hy = /보유 (\d+)년/.exec(D.hold), holdY = hy ? +hy[1] : 0;
    if (x.houses === 1 && holdY >= 2 && (D.adjOn === 'n' || x.live >= 2) && ga <= 120000 && gain > 0 && tot > 0) rec.fails.push(`③ 1주택·보유 ${holdY}년·거주 ${x.live}년·12억 이하인데 양도세 ${tot}만('${D.verdict}')`);
  }
  /* ④ 매도 정산 */
  const s1 = row(D.sale, '매도가'), lo = -row(D.sale, '기존 대출'), ct = -row(D.sale, '양도세'), fe = -row(D.sale, '매도 중개보수'), net = row(D.sale, '매도 후'), ad = row(D.sale, '추가로'), cash = row(D.sale, '새 집에');
  if ([s1, lo, ct, fe, net, ad, cash].some(v => isNaN(v))) rec.fails.push('④ 매도 정산 표 칸이 비었음: ' + rec.out.sale.slice(0, 120));
  else {
    if (!near(net, s1 - lo - ct - fe, 3)) rec.fails.push(`④ 손에 남는 돈 ${net}만 ≠ ${s1} − ${lo} − ${ct} − ${fe}`);
    if (!near(cash, net + ad, 2)) rec.fails.push(`④ 자기자본 ${cash}만 ≠ ${net} + ${ad}`);
    if (!isNaN(tot) && !near(ct, tot, 1)) rec.fails.push(`④ 정산 양도세 ${ct}만 ≠ 양도세 표 ${tot}만`);
    /* ⑤ 갈 수 있는 단지 */
    const P = man(D.maxP.replace(/원$/, ''));
    if (D.recs.length && !(P > 0)) rec.fails.push(`⑤ 최대 집값 '${D.maxP}'인데 단지 ${D.recs.length}곳`);
    for (const r of D.recs) {
      const pr = man(r.v[0]), nd = man(r.v[1]);
      if (P > 0 && pr > P * 1.06 + 600) { rec.fails.push(`⑤ ${r.nm} 추정 시세 ${r.v[0]} > 최대 집값 ${D.maxP}`); break; }
      if (cash >= 0 && nd > cash * 1.03 + 600) { rec.fails.push(`⑤ ${r.nm} 필요 현금 ${r.v[1]} > 자기자본 ${cash}만`); break; }
      if (r.loc.trim().indexOf(x.tsd) !== 0) { rec.fails.push(`⑤ 고른 지역(${rec.in.to}) 밖 단지: ${r.nm} ${r.loc.slice(0, 30)}`); break; }
      if (x.tg && r.loc.indexOf(IX.sgg[x.tg].name) < 0) rec.warns.push(`고른 시·군·구(${IX.sgg[x.tg].name}) 밖 단지: ${r.nm} ${r.loc.slice(0, 30)}`);
    }
    if (!D.recs.length && P > 30000) rec.warns.push(`최대 집값 ${D.maxP}인데 갈 수 있는 단지 0곳 — ${D.recMsg.slice(0, 50)}`);
  }
  rec.fails.push(...BAD(D.all));
}

async function runTiming(p, base, w, x, rec) {
  await p.goto(base + 'switch/timing/', { waitUntil: 'load' });
  await p.waitForFunction(() => document.querySelector('#cards .cd'), null, { timeout: 15000 });
  await p.click('#openForm'); await sleep(150);
  await p.selectOption('#kind', x.kind); await p.dispatchEvent('#kind', 'change');
  const V = { mLeft: x.mLeft, c_dep: x.dep0, c_rent: x.rent0, c_fee: x.fee0, c_loan: x.loan0, c_rate: x.loan0 ? x.rate : '', c_total: '', r_dep: x.depR, r_rent: x.rentR, r_fee: x.fee0, r_loan: x.loan0, r_rate: x.loan0 ? x.rate : '', r_total: '',
    n_dep: x.dep2, n_rent: x.rent2, n_fee: x.fee2, n_loan: x.loan2, n_rate: x.loan2 ? x.rate : '', n_total: '', n_broker: '', n_move: x.move, overlap: x.overlap, end: '' };
  for (const [k, v] of Object.entries(V)) await put(p, k, v, rec);
  await p.click(`#eSt [data-e="${x.est}"]`);
  if (await p.isEnabled('#e_amt')) { await p.fill('#e_amt', String(x.eAmt)); await p.dispatchEvent('#e_amt', 'input'); }
  await p.click('#closeForm').catch(() => {}); await sleep(250);
  /* 동네 시세: 지금 동네·희망 동네 */
  const kk = { a: 'a' }; void kk;
  await p.selectOption('#g0', x.g).catch(() => {}); await p.dispatchEvent('#g0', 'change'); await sleep(500);
  await p.selectOption('#d0', x.dong).catch(() => rec.warns.push('지금 동네 동 목록에 ' + x.dong + ' 없음')); await p.dispatchEvent('#d0', 'change');
  if (x.g1 && x.d1) { await p.selectOption('#g1', x.g1).catch(() => {}); await p.dispatchEvent('#g1', 'change'); await sleep(500); await p.selectOption('#d1', x.d1).catch(() => {}); await p.dispatchEvent('#d1', 'change'); }
  await sleep(900);
  const D = await p.evaluate(() => ({
    cards: [...document.querySelectorAll('#cards .cd')].map(e => ({ t: (e.querySelector('h3') || {}).textContent || '', v: (e.querySelector('.v') || {}).textContent || '', best: e.classList.contains('best') })),
    hl: (document.getElementById('hl') || {}).innerText || '',
    one: [...document.querySelectorAll('#oneT tbody tr')].map(t => [...t.children].map(c => c.textContent.trim())),
    fund: [...document.querySelectorAll('#fund .row')].map(r => [r.children[0].textContent.trim(), r.children[1].textContent.trim()]),
    mk: (document.getElementById('mk') || {}).innerText || '', all: document.getElementById('app').innerText }));
  rec.out = { cards: D.cards.map(c => c.t + ' ' + c.v + (c.best ? '★' : '')).join(' / '), hl: D.hl.replace(/\s+/g, ' ').slice(0, 160), one: D.one.map(r => r.join('|')).join(' / '), fund: D.fund.map(r => r.join(' ')).join(' / '), mk: D.mk.replace(/\s+/g, ' ').slice(0, 200) };
  const val = c => +String(c.v).replace(/[^\d-]/g, '');
  if (D.cards.length !== 3) { rec.fails.push('① 카드가 ' + D.cards.length + '개'); return; }
  const vs = D.cards.map(val);
  if (vs.some(v => isNaN(v) || v < 0)) rec.fails.push('① 카드 숫자 이상: ' + rec.out.cards);
  const bi = D.cards.findIndex(c => c.best), mn = Math.min(...vs);
  if (bi < 0 || vs[bi] !== mn) rec.fails.push(`② '가장 적게' 표시(${bi < 0 ? '없음' : D.cards[bi].t})가 가장 작은 카드(${D.cards[vs.indexOf(mn)].t} ${mn}만)와 다름`);
  const big = /\n?([\d억 ,만]+원) 적게/.exec(D.hl), bv = big ? man(big[1].replace(/원$/, '').replace(/\s/g, '')) : null;
  if (/재계약이 가장 적게/.test(D.hl)) { if (bv != null && !near(bv, Math.min(vs[1], vs[2]) - vs[0], 1)) rec.fails.push(`② 강조 '${big[1]} 적게' ≠ 카드 차이 ${Math.min(vs[1], vs[2]) - vs[0]}만`); }
  else if (/지금 이사가 만기 이사보다/.test(D.hl)) { if (!(vs[2] < vs[1]) || (bv != null && !near(bv, vs[1] - vs[2], 1))) rec.fails.push(`② '지금 이사가 적게'인데 카드 만기 ${vs[1]}·지금 ${vs[2]}`); }
  else if (/만기 이사가 지금 이사보다/.test(D.hl)) { if (!(vs[1] < vs[2]) || (bv != null && !near(bv, vs[2] - vs[1], 1))) rec.fails.push(`② '만기 이사가 적게'인데 카드 만기 ${vs[1]}·지금 ${vs[2]}`); }
  /* ③ 한 번 드는 비용 합계 */
  const sum = D.one.find(r => r[0] === '합계'), body = D.one.filter(r => r[0] !== '합계');
  if (sum) for (const c of [1, 2]) { if (/~|미정/.test(sum[c]) || body.some(r => /~|미정/.test(r[c]))) continue; const s = body.reduce((a, r) => a + man(r[c].replace(/\s?원$/, '')), 0), t = man(sum[c].replace(/\s?원$/, ''));
    if (!isNaN(s) && !isNaN(t) && !near(s, t, 1)) rec.fails.push(`③ 한 번 드는 비용 ${c === 1 ? '만기 이사' : '지금 이사'} 합계 ${sum[c]} ≠ 줄 합 ${s}만`); }
  /* ④ 보증금 자금 */
  const fv = k => { const r = D.fund.find(r => r[0].startsWith(k)); return r ? man(r[1].replace(/\s?원$/, '')) : null; };
  const back = fv('돌려받을'), need2 = fv('새 집에 낼');
  if (back != null && !near(back, Math.max(0, x.dep0 - x.loan0), 1)) rec.fails.push(`④ 돌려받을 보증금 ${back}만 ≠ ${x.dep0} − ${x.loan0}`);
  if (need2 != null && !near(need2, Math.max(0, x.dep2 - x.loan2), 1)) rec.fails.push(`④ 새 집에 낼 보증금 ${need2}만 ≠ ${x.dep2} − ${x.loan2}`);
  if ((x.dep0 || x.dep2) && back == null && need2 == null) rec.fails.push('④ 보증금을 넣었는데 보증금 자금이 안 나옴');
  if (/불러오지 못했어요/.test(D.mk)) rec.fails.push('⑤ 동네 시세를 불러오지 못함: ' + D.mk.slice(0, 80));
  /* 12/26 찾음: 앞서 쓴 전세 조건의 자동 보증금 구간이 되살아나 월세 새 집인데도 '전세(월세 없음)' 시세를 보여 줌 */
  const mkLab = D.mk.split('\n')[0];
  if (x.kind === 'wolse' && x.rent2 > 0 && /^전세/.test(mkLab)) rec.fails.push(`⑤ 새 집이 월세(${x.dep2}/${x.rent2})인데 동네 시세가 '${mkLab.slice(0, 30)}'`);
  if (x.kind === 'jeonse' && x.dep2 > 0 && mkLab && !/^전세/.test(mkLab)) rec.fails.push(`⑤ 새 집이 전세(${x.dep2})인데 동네 시세가 '${mkLab.slice(0, 30)}'`);
  rec.fails.push(...BAD(D.all));
}

srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/`;
  const br = await pw.chromium.launch(), out = [];
  const WS = (process.env.WIDTHS || '360,1280').split(',').map(Number);
  for (const w of WS) {
    const ctx = await br.newContext(w < 600 ? { viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'ko-KR', serviceWorkers: 'block' } : { viewport: { width: w, height: 900 }, locale: 'ko-KR', serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    for (const [page, list, fn] of [['switch', sw, runSwitch], ['timing', tm, runTiming]].filter(t => !process.env.PAGE || t[0] === process.env.PAGE)) for (const x of list) {
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      const rec = { page, w, sd: x.sd, gn: x.gn, apt: x.apt, band: x.band || '', mode: x.mode || x.kind, q: x.q || '', fails: [], warns: [] };
      if (page === 'timing') rec.in = { kind: x.kind, mLeft: x.mLeft, cur: [x.dep0, x.rent0, x.fee0, x.loan0], renew: [x.depR, x.rentR], nw: [x.dep2, x.rent2, x.fee2, x.loan2], move: x.move, early: [x.est, x.eAmt], overlap: x.overlap, mk: [x.gn, x.dong, (IX.sgg[x.g1] || {}).name, x.d1] };
      try { await fn(p, base, w, x, rec); } catch (e) { rec.fails.push('시험 오류: ' + String(e && e.message || e).split('\n')[0].slice(0, 140)); }
      try { const ov = await p.evaluate(OVER); if (ov.sw > ov.W + 1 || ov.over) rec.fails.push('⑧ 화면 가로 넘침 ' + ov.sw + 'px > ' + ov.W + (ov.over ? ' — ' + ov.over : '')); } catch (e) {}
      if (errs.length) rec.fails.push('⑨ 페이지 오류: ' + errs[0].slice(0, 120));
      await bigFit(p, w, rec, rec.kind || 'x'); out.push(rec); await p.close();
      process.stdout.write(rec.fails.length ? '✗' : rec.warns.length ? '·' : '✓');
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  fs.mkdirSync('/tmp/page-sweep', { recursive: true });
  fs.writeFileSync('/tmp/page-sweep/switch-' + SEED + '.json', JSON.stringify(out, null, 1));
  for (const pg of ['switch', 'timing']) {
    const o = out.filter(r => r.page === pg), ok = o.filter(r => !r.fails.length).length, kinds = {};
    o.forEach(r => r.fails.forEach(f => { const k = f.slice(0, 1); kinds[k] = (kinds[k] || 0) + 1; }));
    console.log(`\n${pg === 'switch' ? '매매 갈아타기' : '전월세 갈아타는 타이밍'} 실사용 시험(${SEED}): ${o.length}건(${WS.join('·')}px) 중 통과 ${ok} · 주의 ${o.filter(r => !r.fails.length && r.warns.length).length} · 실패 ${o.length - ok}`);
    console.log('실패 종류: ' + JSON.stringify(kinds));
    o.filter(r => r.fails.length || r.warns.length).slice(0, 30).forEach(r => console.log(`  ${r.fails.length ? '✗' : '·'} [${r.w}px ${SHORT[r.sd] || r.sd} ${r.gn}] ${r.mode} ${r.q ? "'" + r.q + "' " : ''}(${r.apt} ${r.band}) → ${r.fails.concat(r.warns).join(' / ')}`));
  }
});
