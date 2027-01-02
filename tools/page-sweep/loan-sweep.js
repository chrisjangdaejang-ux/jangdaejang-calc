/* 화면 실사용 시험 7 — 대출 한도(loan/): 지역(규제지역·수도권·지방)·보유(무주택·생애최초·1주택·2주택 이상)·연소득·다른 대출·금리 방식(변동·혼합·주기형·고정)·
   금리·기간·빌리는 곳(은행·2금융권) · 단지 이름으로 시세 채우기 · 단지 화면에서 넘어오기(?p=&g=&n=) · 한 번에 하나씩 묻기 · 잘못된 값
   실행: JD_GIT=<jangdaejang-data gh-pages 저장소> node tools/page-sweep/loan-sweep.js [개수=40] [씨앗=날짜]   (ONLY='L03|D02' 로 골라 보기)
   대표 12/17 21:18 '모든 유형·모든 카테고리로 다양하게 써 보면 찾을 수 있을 텐데' → 매물·지도·내 집·전월세·청약·세금에 이어 대출.
   집값은 실제 공개 실거래 자료(data/price/<시군구>.json 최근 12개월 거래 중간값, 전국 시·도 돌아가며)에서 뽑고,
   기대 한도는 이 도구가 공식 발표 숫자로 따로 계산해요(화면 계산 코드 loan-core.js·loan-rules.js 를 쓰지 않음):
     규제지역 — 서울 25개 구 + 경기 과천·광명·성남 수정·중원·분당·수원 장안·팔달·영통·안양 동안·용인 수지·의왕·하남(2025.10.16) + 화성 동탄구·용인 기흥구·구리(2026.7.1)
     LTV — 규제지역 무주택·1주택(처분) 40%·생애최초 70%·2주택 이상 0% / 수도권(규제 아님) 70%·70%·70%·0% / 지방 70%·80%(생애최초)·70%·60%  (금융위 2025.6.27·10.15)
     가격대별 최대(수도권·규제지역) — 15억 이하 6억·25억 이하 4억·25억 초과 2억 (금융위 2025.10.15)
     DSR — 은행 40%·2금융권 50%, 모든 대출 1억 원 초과일 때만(다른 대출이 없고 집값 기준 한도가 1억 이하면 안 따짐) · 스트레스 금리: 수도권·규제지역 3.0%×100%(3단계),
           지방 1.5%×50%(2단계, 2027.6.30까지) × 금리 방식 비율(3단계 혼합 80·60·40·0%, 주기형 40·30·20% / 2단계 혼합 60·40·20·0%, 주기형 30·20·10%, 고정 0)
     DTI — 규제지역 40%·수도권(규제 아님) 60%, 실제 금리로 · 수도권·규제지역 만기 30년까지
   휴대폰 360px · PC 1280px 에서 상식 검사:
   ① 최대 대출이 기대와 다름 ② 지역 판정(규제지역·수도권·지방 표시) 다름 ③ 매달 갚을 돈 ≠ 원리금 균등 계산 · 내 돈 ≠ 집값−대출 · 이유 문장이 가장 작은 한도와 다름
   ④ 단지 이름 찾기에서 그 단지가 안 나오거나 채운 집값이 엉뚱함 ⑤ undefined·NaN·null·[object 같은 깨진 글 ⑥ 화면 가로 넘침 ⑦ 페이지 오류 ⑧ 결과가 안 나옴 ⑨ 잘못된 값을 받아 계산함
   결과 원문: /tmp/page-sweep/loan-<씨앗>.json */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { bigFit } = require('./fit');
const ROOT = path.join(__dirname, '..', '..'), JD = process.env.JD_GIT || '';
const ID = require('./identity.js');
const N = +(process.argv[2] || 40), SEED = process.argv[3] || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
if (!JD) { console.log('JD_GIT 이 없어 건너뜀(jangdaejang-data 저장소 경로)'); process.exit(0); }
const MEMO = new Map();
const gs = f => { if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
const J = f => { const b = gs(f); return b ? JSON.parse(b) : null; };
let h = 2166136261; for (const c of SEED) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
const pickOne = a => a[Math.floor(rnd() * a.length)];

/* ---------- 공식 발표 숫자로 기대 한도(만 원) ---------- */
const REG_GG = ['41111', '41115', '41117', '41131', '41133', '41135', '41173', '41210', '41290', '41310', '41430', '41450', '41463', '41465', '41597'];
const groupOf = code => (code.slice(0, 2) === '11' || REG_GG.includes(code)) ? 'reg' : ['28', '41'].includes(code.slice(0, 2)) ? 'capfree' : 'local';
const LTV = { reg: { none: 0.4, one: 0.4, first: 0.7, multi: 0 }, capfree: { none: 0.7, one: 0.7, first: 0.7, multi: 0 }, local: { none: 0.7, one: 0.7, first: 0.8, multi: 0.6 } };
const TYPE = { 3: { var: 1, fixed: 0, mix: { '5-9': 0.8, '9-15': 0.6, '15-21': 0.4, '21+': 0 }, cyc: { '5-9': 0.4, '9-15': 0.3, '15-21': 0.2 } },
  2: { var: 1, fixed: 0, mix: { '5-9': 0.6, '9-15': 0.4, '15-21': 0.2, '21+': 0 }, cyc: { '5-9': 0.3, '9-15': 0.2, '15-21': 0.1 } } };
const ann = (r, t) => { const i = r / 1200, n = t * 12; return i === 0 ? n : (1 - Math.pow(1 + i, -n)) / i; };
function expect(x) {
  const g = groupOf(x.code), cap = g === 'local' ? Infinity : x.price <= 150000 ? 60000 : x.price <= 250000 ? 40000 : 20000;
  const term = g === 'local' ? x.term : Math.min(30, x.term);
  const st = g === 'local' ? 2 : 3, tr = x.rtype === 'var' || x.rtype === 'fixed' ? TYPE[st][x.rtype] : TYPE[st][x.rtype][x.band];
  const stress = Math.round((g === 'local' ? 1.5 * 0.5 : 3.0) * tr * 10000) / 10000;
  const ltv = LTV[g][x.own], a = x.price * ltv, ab = Math.min(a, cap);
  const room = x.income * (x.lender === 'nonbank' ? 0.5 : 0.4) - x.debt, d = room <= 0 ? 0 : room / 12 * ann(x.rate + stress, term);
  const dsrOff = ab <= 10000 && !(x.debt > 0);
  const dr = g === 'reg' ? 0.4 : g === 'capfree' ? 0.6 : null, dti = dr == null ? Infinity : Math.max(0, x.income * dr - x.debt) / 12 * ann(x.rate, term);
  const L = Math.max(0, Math.min(ab, dsrOff ? Infinity : d, dti));
  const by = ltv === 0 ? 'BAN' : dti < Math.min(ab, dsrOff ? Infinity : d) ? 'DTI' : (!dsrOff && d < ab) ? 'DSR' : cap < a ? 'CAP' : 'LTV';
  const pay = L <= 0 ? 0 : (x.rate === 0 ? L / (term * 12) : L * (x.rate / 1200) / (1 - Math.pow(1 + x.rate / 1200, -term * 12)));
  return { g, ltv, cap, stress, term, a, d, dti, dsrOff, L, by, pay };
}

/* ---------- 실제 실거래 집값 뽑기(전국 시·도 돌아가며) ---------- */
const IX = J('data/index.json'); if (!IX) { console.log('자료 index.json 을 못 읽음'); process.exit(1); }
const to = IX.months[IX.months.length - 1], ymAdd = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(4) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + String(m).padStart(2, '0'); };
const from12 = ymAdd(to, -11);
const bySido = {}; for (const c of Object.keys(IX.sgg)) (bySido[IX.sgg[c].sido] = bySido[IX.sgg[c].sido] || []).push(c);
const sidos = Object.keys(bySido).sort();
/* 서울·경기 규제지역이 충분히 나오게: 셋 중 하나는 서울·경기·인천 */
const MC = require('../../assets/mine-core.js');
/** 화면과 따로, 자료의 그 평형에서 바로 구한 최근 시세(만원) */
const M_LAST = x => { if (!x.unit) return null; const b = MC.bandSummary(x.unit, IX.months); if (b && b.price) return b.price; const l = MC.lastDeal(x.unit, IX.months); return l ? l.price : null; };
const order = []; for (let i = 0; order.length < N * 2; i++) { order.push(sidos[i % sidos.length]); if (i % 3 === 0) order.push(pickOne(sidos.filter(s => /^(서울|경기|인천)/.test(s)))); }
const real = []; let guard = 0;
while (real.length < N && guard++ < N * 30) {
  const sd = order[real.length], code = pickOne(bySido[sd]);
  const P = J('data/price/' + code + '.json'); if (!P || !P.units) continue;
  const us = P.units.filter(u => Array.isArray(u[11]) && u[11].filter(t => String(t[0]).slice(0, 6) >= from12 && t[4] !== 1).length >= 1 && +u[4] >= 20 && +u[4] <= 250 && u[2] && String(u[2]).length >= 2);
  if (!us.length) continue;
  const u = pickOne(us), tr = u[11].filter(t => String(t[0]).slice(0, 6) >= from12).map(t => t[3]).sort((a, b) => a - b);
  real.push({ unit: u, code, sido: sd, gu: IX.sgg[code].name, dong: u[1], apt: u[2], jibun: String(u[8] || ''), area: +u[4], price: tr[Math.floor(tr.length / 2)] });
}

/* ---------- 시험 입력 ---------- */
const L = [], D = [], U = [], WZ = [];
real.forEach((x, i) => {
  const rtype = pickOne(['var', 'var', 'mix', 'cyc', 'fixed']);
  const band = rtype === 'mix' ? pickOne(['5-9', '9-15', '15-21', '21+']) : rtype === 'cyc' ? pickOne(['5-9', '9-15', '15-21']) : null;
  L.push({ id: 'L' + String(i + 1).padStart(2, '0'), src: x, code: x.code, price: Math.max(1000, Math.round(x.price / 100) * 100),
    own: pickOne(['none', 'none', 'first', 'one', 'multi']), income: pickOne([2400, 3600, 4800, 6000, 7500, 9000, 12000, 18000, 30000]) + Math.floor(rnd() * 10) * 100,
    debt: pickOne([0, 0, 0, 480, 1200, 2400]), rtype, band, rate: pickOne([3.2, 3.85, 4, 4.5, 5, 5.5, 6.3]), term: pickOne([10, 20, 30, 30, 35, 40]), lender: rnd() < 0.2 ? 'nonbank' : 'bank' });
  if (i % 3 === 0) D.push({ id: 'D' + String(D.length + 1).padStart(2, '0'), src: x });
  if (i % 5 === 1) U.push({ id: 'U' + String(U.length + 1).padStart(2, '0'), src: x });
});
/* 끝값: 15억·25억 경계, DSR 1억 경계, 소득이 다른 대출보다 적음 */
[[150000, '11680'], [150100, '11680'], [250000, '11650'], [250100, '11650'], [14200, '26350'], [14300, '26350']].forEach(([p, code]) => {
  if (!IX.sgg[code]) return; L.push({ id: 'L' + String(L.length + 1).padStart(2, '0'), code, price: p, own: 'none', income: 4000, debt: 0, rtype: 'var', band: null, rate: 4.5, term: 30, lender: 'bank' }); });
if (IX.sgg['41285']) L.push({ id: 'L' + String(L.length + 1).padStart(2, '0'), code: '41285', price: 45000, own: 'none', income: 1500, debt: 900, rtype: 'var', band: null, rate: 4.5, term: 30, lender: 'bank' });
WZ.push({ id: 'W1', src: real[0] });
const BAD = [{ id: 'X1', f: 'price', v: '0' }, { id: 'X2', f: 'price', v: '-5000' }, { id: 'X3', f: 'price', v: '오억' }, { id: 'X4', f: 'price', v: '20000000' }, { id: 'X5', f: 'income', v: '' }, { id: 'X6', f: 'rate', v: '25' }];
if (process.env.ONLY) { const k = process.env.ONLY.split('|'); for (const A of [L, D, U, WZ, BAD]) for (let i = A.length - 1; i >= 0; i--) if (!k.includes(A[i].id)) A.splice(i, 1); }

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
const won = s => { if (!s) return null; s = String(s).replace(/\s+/g, ''); if (s === '0원') return 0; const m = /^(?:(\d[\d,]*)억)?(?:(\d[\d,]*)만)?원$/.exec(s); if (!m || !(m[1] || m[2])) return null; const n = x => +(x || '0').replace(/,/g, ''); return n(m[1]) * 1e4 + n(m[2]); };   // → 만원
const W0 = () => { const W = document.documentElement.clientWidth; let over = '';
  for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1 && getComputedStyle(e).position !== 'fixed') { let ok = false; for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x).overflowX; if (o !== 'visible') { ok = true; break; } } if (!ok) { over = (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 20)) + ' ' + Math.round(b.right) + 'px "' + (e.innerText || '').trim().slice(0, 24) + '"'; break; } } }
  if (!over && document.documentElement.scrollWidth > W + 1) { let mx = null, mr = 0; for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); const r = b.right + scrollX; if (r > mr) { mr = r; mx = e; } } if (mx) over = '가장 오른쪽 ' + (mx.id ? '#' + mx.id : mx.tagName.toLowerCase() + '.' + String(mx.className).slice(0, 30)) + ' ' + Math.round(mr) + 'px(' + getComputedStyle(mx).position + ') "' + (mx.innerText || '').trim().slice(0, 24) + '"'; }
  return { sw: document.documentElement.scrollWidth, W, over }; };
function common(rec, all, lay) {
  const bad = /undefined|NaN|\bnull\b|\[object|Infinity/.exec(all || ''); if (bad) rec.fails.push('⑤ 깨진 글 ' + bad[0] + ' — ' + all.slice(Math.max(0, bad.index - 30), bad.index + 20).replace(/\s+/g, ' '));
  const t0 = (all || '').replace(/\d[\d,.]*/g, '#'), dw = /(?<=^|\s)(\S{2,})[ \t]+\1(?=\s|$)/.exec(t0); if (dw && !/^#/.test(dw[1])) rec.warns.push('겹친 낱말 — ' + t0.slice(Math.max(0, dw.index - 25), dw.index + dw[0].length + 10).replace(/\s+/g, ' '));
  if (lay && lay.sw > lay.W + 1) rec.fails.push('⑥ 화면 가로 넘침 ' + lay.sw + 'px > ' + lay.W + ' — ' + lay.over);
  else if (lay && lay.over) rec.fails.push('⑥ 칸이 화면 밖 — ' + lay.over);
}
const fmt = v => v == null ? '-' : !isFinite(v) ? '제한 없음' : (v >= 1e4 ? Math.floor(v / 1e4) + '억 ' : '') + Math.round(v % 1e4).toLocaleString('ko-KR') + '만';
const GNAME = { reg: '규제지역', capfree: '수도권', local: '지방' };
const BYTXT = { BAN: /막혀 있어요/, DSR: /DSR\)이 가장 먼저/, DTI: /DTI\)이 가장 먼저/, CAP: /최대 금액이 가장 먼저/, LTV: /LTV\)이 가장 먼저/ };

srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/loan/`;
  const br = await pw.chromium.launch(), out = [];
  const WS = (process.env.WIDTHS || '360,1280').split(',').map(Number);
  for (const w of WS) {
    const ctx = await br.newContext(Object.assign(w < 600 ? { viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: w, height: 900 } }, { locale: 'ko-KR', timezoneId: 'Asia/Seoul', serviceWorkers: 'block' }));
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
    const open = async (q) => { const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(base + (q || ''), { waitUntil: 'load' }); await p.waitForFunction(() => document.querySelectorAll('#sido option').length > 3, null, { timeout: 8000 }).catch(() => {}); await sleep(150); return { p, errs }; };
    const done = async (rec, p, errs) => { if (errs.length) rec.fails.push('⑦ 페이지 오류: ' + errs[0].slice(0, 120)); await bigFit(p, w, rec, rec.kind); out.push(rec); await p.close(); process.stdout.write(rec.fails.length ? '✗' : rec.skip ? '?' : rec.warns.length ? '·' : '✓'); };
    const region = async (p, code) => { await p.selectOption('#sido', { label: IX.sgg[code].sido }); await sleep(80); await p.selectOption('#sgg', code); await sleep(120); };
    const readRes = p => p.evaluate(() => { const r = document.getElementById('res'), q = s => (r.querySelector(s) || {}).innerText || '';
      const stat = k => { const s = [...r.querySelectorAll('.stat')].find(x => (x.querySelector('.k') || {}).innerText === k); return s ? (s.querySelector('.v') || {}).innerText || '' : ''; };
      return { all: r.innerText || '', big: q('.big'), why: q('.why'), pay: stat('매달 갚을 돈'), cash: stat('내 돈으로 낼 금액'), badge: (document.querySelector('#rgBox .rgbadge') || {}).className || '', empty: q('.empty'), term: document.getElementById('term').value }; });

    /* 1) 조건을 넣고 한도 보기 */
    for (const x of L) {
      const { p, errs } = await open();
      const rec = { w, kind: '한도', id: x.id, inp: { 지역: IX.sgg[x.code].name, 집값: x.price, 보유: x.own, 연소득: x.income, 다른대출: x.debt, 금리방식: x.rtype + (x.band ? ' ' + x.band : ''), 금리: x.rate, 기간: x.term, 곳: x.lender }, src: x.src && (x.src.apt + ' ' + x.src.area + '㎡'), fails: [], warns: [] };
      try {
        await region(p, x.code);
        await p.fill('#price', String(x.price)); await p.dispatchEvent('#price', 'input');
        await p.click(`#own [data-v="${x.own}"]`);
        await p.fill('#income', String(x.income)); await p.dispatchEvent('#income', 'input');
        if (x.debt) { await p.fill('#debt', String(x.debt)); await p.dispatchEvent('#debt', 'input'); }
        await p.click(`#rtype [data-v="${x.rtype}"]`); if (x.band) await p.selectOption('#band', x.band);
        await p.fill('#rate', String(x.rate)); await p.dispatchEvent('#rate', 'input');
        const terms = await p.evaluate(() => [...document.querySelectorAll('#term option')].map(o => +o.value));
        await p.selectOption('#term', String(terms.includes(x.term) ? x.term : Math.max(...terms)));
        await p.click(`#lender [data-v="${x.lender}"]`); await sleep(200);
        const r = await readRes(p); common(rec, r.all, await p.evaluate(W0));
        const e = expect(x); rec.exp = { 지역: GNAME[e.g], 한도: Math.round(e.L), 이유: e.by, 스트레스: e.stress, 기간: e.term };
        if (!r.big) { rec.fails.push('⑧ 결과 없음: ' + (r.empty || r.all).slice(0, 80)); }
        else {
          const got = won(r.big), pay = won(r.pay), cash = won(r.cash); rec.got = { 한도: r.big, 이유: r.why.slice(0, 40), 매달: r.pay, 내돈: r.cash, 기간: r.term };
          if (!r.badge.includes(e.g)) rec.fails.push(`② 지역 판정 ${r.badge.replace('rgbadge', '').trim() || '없음'} ← 기대 ${e.g}(${IX.sgg[x.code].name})`);
          if (got == null || Math.abs(got - e.L) > Math.max(100, e.L * 0.003)) rec.fails.push(`① 최대 대출 ${r.big} ← 기대 ${fmt(e.L)} (${e.by} · LTV ${e.ltv * 100}% · DSR ${e.dsrOff ? '안 따짐' : fmt(e.d)} · DTI ${fmt(e.dti)} · 스트레스 ${e.stress}%p · ${e.term}년)`);
          if (!BYTXT[e.by].test(r.why) && Math.abs(Math.min(e.a, e.cap) - (e.dsrOff ? Infinity : e.d)) > 50 && Math.abs(e.dti - Math.min(e.a, e.cap)) > 50) rec.fails.push(`③ 이유 '${r.why.slice(0, 30)}' ← 기대 ${e.by}`);
          if (e.L > 0 && (pay == null || Math.abs(pay - e.pay) > Math.max(1.5, e.pay * 0.01))) rec.fails.push(`③ 매달 갚을 돈 ${r.pay} ← 기대 약 ${Math.round(e.pay)}만 원`);
          if (cash != null && got != null && Math.abs(cash - Math.max(0, x.price - got)) > 150) rec.fails.push(`③ 내 돈 ${r.cash} ≠ 집값 ${fmt(x.price)} − 대출 ${r.big}`);
          if (+r.term !== e.term) rec.fails.push(`③ 갚는 기간 ${r.term}년 ← 기대 ${e.term}년`);
        }
      } catch (err) { rec.fails.push('시험 오류: ' + err.message.slice(0, 120)); }
      await done(rec, p, errs);
    }
    /* 2) 단지 이름으로 시세 채우기 */
    for (const d of D) {
      const { p, errs } = await open(); const x = d.src;
      const rec = { w, kind: '단지 찾기', id: d.id, inp: { 지역: x.gu, 단지: x.apt, 면적: x.area }, fails: [], warns: [] };
      try {
        await region(p, x.code);
        if (await p.evaluate(() => document.getElementById('djBox').hidden)) rec.fails.push('④ 시·군·구를 골랐는데 단지 찾기 칸이 안 보임');
        else {
          await p.fill('#djq', x.apt); await p.waitForFunction(() => { const t = document.getElementById('djres').innerText.trim(); return t && !/불러오는 중/.test(t); }, null, { timeout: 20000 }).catch(() => {}); await sleep(150);
          const items = await p.evaluate(() => [...document.querySelectorAll('#djres button[data-i]')].map(b => ({ i: b.dataset.i, t: b.innerText.replace(/\u2060/g, '').replace(/\s+/g, ' ') })));   // 12/29: '전용 102.9\u2060㎡'(줄바꿈 막는 글자) 때문에 면적 맞는 후보를 못 찾고 첫 후보(84㎡대)를 눌렀음
          rec.got = { 후보: items.map(o => o.t.slice(0, 60)).slice(0, 4), 안내: (await p.innerText('#djres')).slice(0, 80) };
          /* 동·지번·단지명·전용면적이 모두 같은 그 평형만 누름 — 없으면 미판정(다른 동 '덕산아내1차'를 누르고 통과로 세던 것, 12/29 ChatGPT 검증 #969) */
          const pk = ID.pickLoan(items, x, (J('data/price/' + x.code + '.json') || {}).units || []), hit = pk.hit;
          if (pk.skip) { rec.skip = pk.skip; throw 0; }
          if (!hit) rec.fails.push(`④ '${x.apt}'(${x.dong})가 후보에 없음 — ${items.length ? items.map(o => o.t.slice(0, 20)).join(' / ') : rec.got.안내}`);
          else {
            if (items[0] !== hit && items[0].t.indexOf(x.apt) !== 0) rec.warns.push('맨 위 후보가 다른 단지: ' + items[0].t.slice(0, 30));
            await p.click(`#djres button[data-i="${hit.i}"]`); await sleep(250);
            const pv = won((await p.inputValue('#price')).replace(/,/g, '') ? (await p.inputValue('#price')) + '만원' : ''), pf = await p.innerText('#prefill');
            rec.got.집값 = pv; rec.got.채움 = pf.slice(0, 80);
            const shown = /최근 시세\s*([\d억만,\s]+원)/.exec(hit.t), sv = shown ? won(shown[1]) : null;
            if (!pv) { if (!/최근 거래 없음/.test(hit.t)) rec.fails.push('④ 단지를 눌렀는데 집값이 안 채워짐'); }
            else {
              if (sv != null && Math.abs(pv - sv) > 100) rec.fails.push(`④ 채운 집값 ${fmt(pv)} ≠ 후보에 보인 시세 ${shown[1]}`);
              const raw = M_LAST(x);
              if (raw && Math.abs(pv - raw) > 100) rec.fails.push(`④ 채운 집값 ${fmt(pv)} ≠ 자료에서 따로 구한 그 평형 시세 ${fmt(raw)}`);
              if (pv < x.price * 0.4 || pv > x.price * 2.5) rec.warns.push(`채운 집값 ${fmt(pv)} — 최근 12개월 중간값 ${fmt(x.price)}과 차이 큼`);
              if (!pf.includes(x.apt)) rec.fails.push('④ 채웠다는 안내에 단지 이름이 없음: ' + pf.slice(0, 60));
            }
          }
        }
        common(rec, await p.innerText('#form'), await p.evaluate(W0));
      } catch (err) { if (err !== 0) rec.fails.push('시험 오류: ' + err.message.slice(0, 120)); }
      await done(rec, p, errs);
    }
    /* 3) 단지 화면에서 '이 집 대출 한도 계산하기'로 넘어오기 */
    for (const u of U) {
      const x = u.src, pr = Math.round(x.price / 100) * 100;
      const { p, errs } = await open(`?p=${pr}&g=${x.code}&n=${encodeURIComponent(x.apt)}&b=${encodeURIComponent(Math.round(x.area / 3.3058) + '평')}&a=${x.area}`);
      const rec = { w, kind: '넘어오기', id: u.id, inp: { 지역: x.gu, 단지: x.apt, 집값: pr }, fails: [], warns: [] };
      try {
        await sleep(300);
        const st = await p.evaluate(() => ({ sgg: document.getElementById('sgg').value, price: document.getElementById('price').value, pf: document.getElementById('prefill').innerText, small: document.getElementById('small').value, badge: (document.querySelector('#rgBox .rgbadge') || {}).className || '' }));
        rec.got = st;
        if (st.sgg !== x.code) rec.fails.push(`④ 지역이 안 채워짐(${st.sgg || '빈칸'} ← ${x.code})`);
        if (won(st.price + '만원') !== pr) rec.fails.push(`④ 집값 ${st.price} ← ${pr}`);
        if (!st.pf.includes(x.apt)) rec.fails.push('④ 안내에 단지 이름 없음: ' + st.pf.slice(0, 60));
        if (st.small !== (x.area <= 85 ? '1' : '0')) rec.fails.push(`④ 85㎡ 이하 칸 ${st.small} ← 전용 ${x.area}㎡`);
        if (!st.badge.includes(groupOf(x.code))) rec.fails.push(`② 지역 판정 ${st.badge} ← ${groupOf(x.code)}`);
        await p.fill('#income', '6000'); await p.dispatchEvent('#income', 'input'); await p.fill('#rate', '4.5'); await p.dispatchEvent('#rate', 'input'); await sleep(200);
        const r = await readRes(p); common(rec, r.all, await p.evaluate(W0));
        const e = expect({ code: x.code, price: pr, own: 'none', income: 6000, debt: 0, rtype: 'var', band: null, rate: 4.5, term: 30, lender: 'bank' });
        if (!r.big) rec.fails.push('⑧ 결과 없음'); else if (Math.abs(won(r.big) - e.L) > Math.max(100, e.L * 0.003)) rec.fails.push(`① 최대 대출 ${r.big} ← 기대 ${fmt(e.L)}`);
      } catch (err) { rec.fails.push('시험 오류: ' + err.message.slice(0, 120)); }
      await done(rec, p, errs);
    }
    /* 4) 한 번에 하나씩 묻기 → 결과 먼저 보기 */
    for (const z of WZ) {
      const { p, errs } = await open(); const x = z.src; const rec = { w, kind: '하나씩 묻기', id: z.id, inp: { 지역: x.gu, 집값: x.price }, fails: [], warns: [] };
      try {
        await p.click('.wiz-start'); await sleep(200);
        await region(p, x.code);
        for (let k = 0; k < 8; k++) {
          const cur = await p.evaluate(() => { const c = document.querySelector('.wiz-cur'); return c ? c.innerText.slice(0, 40) : ''; });
          if (/집값|매매/.test(cur) && !(await p.inputValue('#price'))) { await p.fill('#price', String(Math.round(x.price / 100) * 100)); await p.dispatchEvent('#price', 'input'); }
          if (/연소득/.test(cur) && !(await p.inputValue('#income'))) { await p.fill('#income', '7000'); await p.dispatchEvent('#income', 'input'); }
          if (/금리/.test(cur) && !(await p.inputValue('#rate'))) { await p.fill('#rate', '4.5'); await p.dispatchEvent('#rate', 'input'); }
          const nx = await p.$('.wiz-nav .next'); if (!nx || !(await nx.isVisible())) break;
          const t = (await nx.innerText()).trim(); await nx.click(); await sleep(250); if (t === '결과 보기') break;
        }
        const st = await p.evaluate(() => ({ wiz: document.getElementById('form').classList.contains('wiz-on'), top: document.body.classList.contains('rtop'), sum: document.getElementById('rSumT').innerText, err: (document.querySelector('.wiz-err') || {}).innerText || '' }));
        const r = await readRes(p); rec.got = { 요약: st.sum, 한도: r.big, 안내: st.err };
        if (st.wiz || !r.big) rec.fails.push('⑧ 질문을 끝냈는데 결과가 안 나옴 — ' + (st.err || r.empty).slice(0, 60));
        else if (!st.top) rec.warns.push('결과 먼저 보기로 안 바뀜');
        if (st.top && !st.sum.includes(IX.sgg[x.code].name)) rec.fails.push('③ 결과 위 요약에 지역 이름 없음: ' + st.sum.slice(0, 60));
        common(rec, r.all + st.sum, await p.evaluate(W0));
      } catch (err) { rec.fails.push('시험 오류: ' + err.message.slice(0, 120)); }
      await done(rec, p, errs);
    }
    /* 5) 잘못된 값 */
    for (const b of BAD) {
      const { p, errs } = await open(); const rec = { w, kind: '잘못된 값', id: b.id, inp: { [b.f]: b.v }, fails: [], warns: [] };
      try {
        await region(p, '11680');
        const v = { price: '90000', income: '7000', rate: '4.5' }; v[b.f] = b.v;
        for (const f of ['price', 'income', 'rate']) { await p.fill('#' + f, v[f]); await p.dispatchEvent('#' + f, 'input'); }
        await sleep(200);
        const r = await readRes(p); rec.got = { 값: await p.inputValue('#' + b.f), 결과: r.big, 안내: r.empty.slice(0, 80) };
        if (r.big) rec.fails.push(`⑨ '${b.v}'(${b.f}) 를 받아 ${r.big} 결과를 보여 줌`);
        else if (!r.empty.trim()) rec.fails.push(`⑨ '${b.v}' — 결과도 안내도 없음`);
        common(rec, r.all, await p.evaluate(W0));
      } catch (err) { rec.fails.push('시험 오류: ' + err.message.slice(0, 120)); }
      await done(rec, p, errs);
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  const bad = out.filter(r => r.fails.length), skip = out.filter(r => !r.fails.length && r.skip), warn = out.filter(r => !r.fails.length && !r.skip && r.warns.length);
  console.log(`\n대출 화면 실사용 시험(${SEED}): ${out.length}건 중 통과 ${out.length - bad.length - warn.length - skip.length} · 주의 ${warn.length} · 실패 ${bad.length} · 미판정 ${skip.length}`);
  skip.slice(0, 12).forEach(r => console.log(`  ? [${r.w}px ${r.kind} ${r.id}] ${JSON.stringify(r.inp)} → 미판정: ${r.skip}`));
  const by = {}; out.forEach(r => { const k = r.kind + ' ' + r.w; const s = by[k] = by[k] || [0, 0]; s[0]++; if (!r.fails.length && !r.skip) s[1]++; }); console.log('종류별 통과:', Object.entries(by).map(([k, v]) => k + ' ' + v[1] + '/' + v[0]).join(' · '));
  const cnt = {}; bad.forEach(r => r.fails.forEach(f => { const k = f.slice(0, 1); cnt[k] = (cnt[k] || 0) + 1; })); console.log('실패 종류:', JSON.stringify(cnt));
  bad.slice(0, 30).forEach(r => console.log(`  ✗ [${r.w}px ${r.kind} ${r.id}] ${JSON.stringify(r.inp)}${r.src ? ' (' + r.src + ')' : ''}\n     → ${r.fails.join(' / ')}`));
  warn.slice(0, 12).forEach(r => console.log(`  · [${r.w}px ${r.kind} ${r.id}] ${JSON.stringify(r.inp)} → ${r.warns.join(' / ')}`));
  fs.mkdirSync('/tmp/page-sweep', { recursive: true }); fs.writeFileSync('/tmp/page-sweep/loan-' + SEED + '.json', JSON.stringify(out, null, 1));
  process.exit(0);
});
