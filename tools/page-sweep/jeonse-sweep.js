/* 화면 실사용 시험 5 — 전월세(jeonse/): 종류 탭(아파트·빌라·오피스텔·단독) → 시·도(→시·군·구) → 이름 검색(여러 말투) → 결과 누르기 → 시세 카드 → 전세 vs 월세 계산
   실행: JD_GIT=<jangdaejang-data gh-pages 저장소> node tools/page-sweep/jeonse-sweep.js [개수=30] [씨앗=날짜]   (ONLY='이름|이름' 으로 골라 보기)
   대표 12/17 21:18 '모든 유형·모든 카테고리로 다양하게 써 보면 찾을 수 있을 텐데' → 매물·지도·내 집에 이어 전월세.
   실제 공개 전월세 자료(전국 시·도 고르게, 낮은·중간·높은 보증금, 아파트·빌라·오피스텔·단독)에서 집을 골라 휴대폰 360px·PC 1280px 에서 상식 검사:
   ① 검색 결과에 그 집이 없음 ② 누른 뒤 시세 카드가 안 뜸/다른 집 ③ 카드의 '최근 전세 시세'가 그 평형 최근 1년 순수 전세 계약 범위와 동떨어짐
   ④ 화면 가로 넘침 ⑤ undefined·NaN·null 같은 깨진 글 ⑥ 같은 낱말 두 번 ⑦ 페이지 오류
   ⑧ 전세 vs 월세 계산: [이 집 최근 시세로 채우기]+금리 4% → 매달 이자·손익분기 금리가 손 계산과 다름
   ⑨ 사람이 '3억 5,000'·'2억5천'처럼 한글로 넣은 금액을 만 원 숫자와 똑같이 읽지 못함
   결과 원문: /tmp/page-sweep/jeonse-<씨앗>.json */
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
const eok = man => { const e = Math.floor(man / 10000), m = Math.round(man % 10000); return e ? e + '억' + (m ? ' ' + m.toLocaleString('ko-KR') : '') : m.toLocaleString('ko-KR') + '만'; };
/* 사람이 넣는 한글 금액 말투(만 원 값 → 글) */
const KO = [man => eok(man), man => { const e = Math.floor(man / 10000), m = man % 10000; return e && m && m % 1000 === 0 ? e + '억' + (m / 1000) + '천' : e ? e + '억' + (m ? m : '') : man + '만'; }, man => man >= 10000 ? (man / 10000) + '억' : man.toLocaleString('ko-KR') + '만원'];

const IX = J('data/index.json'), RX = J('data/rent/index.json');
if (!IX || !RX) { console.log('자료 index.json / rent/index.json 을 못 읽음'); process.exit(1); }
const to = String(RX.to), ymAdd = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(4) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + String(m).padStart(2, '0'); };
const from12 = ymAdd(to, -11);
const bySido = {}; for (const c of Object.keys(IX.sgg)) (bySido[IX.sgg[c].sido] = bySido[IX.sgg[c].sido] || []).push(c);
const sidos = Object.keys(bySido).sort();
const ID = require('./identity.js');
const KIND = ['a', 'v', 'o', 'a', 'd', 'a', 'o', 'v'];
const SUB = { a: '', v: 'v/', o: 'o/', d: 'd/' }, KN = { a: '아파트', v: '빌라', o: '오피스텔', d: '단독·다가구' };
const TIER = [[0, 15000], [15000, 40000], [40000, 1e9]];   // 전세 보증금 낮음·중간·높음(만 원)
const cases = []; let guard = 0;
while (cases.length < N && guard++ < N * 60) {
  const i = cases.length, kind = KIND[i % KIND.length], sd = sidos[i % sidos.length], code = pickOne(bySido[sd]);
  if (!((RX.sgg[code] || {}).k || {})[kind]) continue;
  const P = J('data/rent/' + SUB[kind] + code + '.json'); if (!P || !P.units) continue;
  if (kind === 'd') {
    const us = P.units.filter(u => Array.isArray(u) && u[0]); if (!us.length) continue;
    const u = pickOne(us); if (cases.some(c => c.kind === 'd' && c.code === code && c.dong === u[0])) continue;
    cases.push({ kind, code, sido: sd, gu: IX.sgg[code].name, dong: u[0], apt: u[0] + ' 단독·다가구', q: '' }); continue;
  }
  const tier = TIER[i % 3];
  const recJ = u => (Array.isArray(u[10]) ? u[10] : []).filter(t => String(t[0]).slice(0, 6) >= from12 && !(t[4] > 0)).map(t => t[3]);
  let us = P.units.filter(u => u[1] && !/^\(?[\d\-]+\)?$/.test(u[1]) && recJ(u).length >= 2);
  const inTier = us.filter(u => { const r = recJ(u).sort((a, b) => a - b), m = r[r.length >> 1]; return m >= tier[0] && m < tier[1]; });
  if (inTier.length) us = inTier;
  if (!us.length) continue;
  const u = pickOne(us), r = recJ(u).sort((a, b) => a - b);
  const x = { kind, code, sido: sd, gu: IX.sgg[code].name, dong: u[0], apt: u[1], jibun: String(u[3]), band: u[2], lo: r[0], hi: r[r.length - 1], med: r[r.length >> 1] };
  if (cases.some(c => c.apt === x.apt && c.code === x.code)) continue;
  /* 검색 말투: 이름만 · 동+이름 · 이름+종류 · 이름 앞부분 */
  const nm = x.apt.replace(/\(.*?\)/g, '').trim() || x.apt, st = i % 4;
  x.q = st === 0 ? nm : st === 1 ? x.dong + ' ' + nm : st === 2 ? nm + (kind === 'a' ? '아파트' : kind === 'o' ? ' 오피스텔' : ' 빌라') : nm.slice(0, Math.max(2, Math.ceil(nm.length * 0.6)));
  if (/아파트아파트|오피스텔 오피스텔|빌라 빌라$/.test(x.q)) x.q = nm;
  cases.push(x);
}
if (process.env.ONLY) { const keep = process.env.ONLY.split('|'); for (let i = cases.length - 1; i >= 0; i--) if (!keep.some(k => cases[i].apt.indexOf(k) >= 0)) cases.splice(i, 1); }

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
const won2man = t => { const m = /(\d+(?:\.\d+)?)\s*억(?:\s*([\d,]+)\s*만?)?|([\d,]+)\s*만/.exec(t || ''); if (!m) return null; return m[1] ? Math.round(+m[1] * 10000 + (m[2] ? +m[2].replace(/,/g, '') : 0)) : +m[3].replace(/,/g, ''); };
const OVER = () => { const W = document.documentElement.clientWidth; let over = '';
  for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1 && !e.closest('[style*="overflow"],.chips,.mtabs,.tbl,table,.scroll,svg,canvas')) { const cs = getComputedStyle(e.parentElement); if (/auto|scroll|hidden/.test(cs.overflowX)) continue; over = (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + e.className) + ' ' + Math.round(b.right) + 'px'; break; } }
  return { sw: document.documentElement.scrollWidth, W, over }; };

srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/jeonse/`;
  const br = await pw.chromium.launch(), out = [];
  const W = (process.env.WIDTHS || '360,1280').split(',').map(Number);
  for (const w of W) {
    const ctx = await br.newContext(w < 600 ? { viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'ko-KR', serviceWorkers: 'block' } : { viewport: { width: w, height: 900 }, locale: 'ko-KR', serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    for (const [ci, x] of cases.entries()) {
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      const rec = { w, kind: KN[x.kind], code: x.code, sido: x.sido, gu: x.gu, dong: x.dong, apt: x.apt, band: x.band, lo: x.lo, hi: x.hi, med: x.med, q: x.q, fails: [], warns: [] };
      try {
        await p.goto(base, { waitUntil: 'load' });
        await p.waitForFunction(() => { const s = document.getElementById('sido'); return s && s.options.length > 2 && document.querySelector('#ktabs [data-kind]'); }, null, { timeout: 15000 });
        if (x.kind !== 'a') { await p.click(`#ktabs [data-kind="${x.kind}"]`); await sleep(300); }
        const sdId = ((IX.sido || []).find(s => s.name === IX.sgg[x.code].sido) || {}).id;
        await p.selectOption('#sido', sdId); await sleep(300);
        if (x.kind !== 'a') {
          await p.waitForFunction(c => [...document.getElementById('sgg').options].some(o => o.value === c), x.code, { timeout: 15000 }).catch(() => {});
          const has = await p.evaluate(c => [...document.getElementById('sgg').options].some(o => o.value === c), x.code);
          if (!has) { rec.fails.push('① 시·군·구 목록에 ' + x.gu + ' 없음'); throw 0; }
          await p.selectOption('#sgg', x.code);
          await p.waitForFunction(() => document.getElementById('dong').options.length > 1, null, { timeout: 15000 }).catch(() => {});
        } else {
          await p.waitForFunction(() => !/불러오는 중/.test(document.getElementById('loadMsg').textContent), null, { timeout: 20000 }).catch(() => {});
        }
        if (x.kind === 'd') {
          const has = await p.evaluate(d => [...document.getElementById('dong').options].some(o => o.value === d || o.textContent === d), x.dong);
          if (!has) { rec.fails.push('① 동 목록에 ' + x.dong + ' 없음'); throw 0; }
          await p.selectOption('#dong', x.dong);
        } else {
          await p.fill('#q', x.q); await p.dispatchEvent('#q', 'input');
          await p.waitForFunction(() => { const b = document.getElementById('sres'); return b && b.innerText.trim() && !/불러오는 중/.test(b.innerText); }, null, { timeout: 20000 }).catch(() => {}); await sleep(300);
          const hits = await p.evaluate(() => [...document.querySelectorAll('#sres button[data-k]')].map(b => ({ k: b.dataset.k, t: b.innerText.replace(/\s+/g, ' ') })));
          rec.hits = hits.slice(0, 5).map(t => t.t.slice(0, 80));
          const want = x.kind === 'a' ? [x.code, x.dong, x.jibun, x.apt].join('|') : [x.dong, x.jibun, x.apt].join('|');
          const pk = ID.pickKey(hits, { key: want, apt: x.apt }), idx = pk.i;
          if (pk.skip) { rec.skip = pk.skip; throw 0; }
          if (pk.none) { rec.fails.push('① 검색 결과에 그 집 없음(' + hits.length + '개' + (hits[0] ? ', 첫째: ' + hits[0].t.slice(0, 40) : '') + ')'); throw 0; }
          if (idx > 2) rec.warns.push('검색 결과 ' + (idx + 1) + '번째');
          await p.evaluate(i => document.querySelectorAll('#sres button[data-k]')[i].click(), idx);
        }
        await p.waitForFunction(() => { const r = document.getElementById('res'); return r && !r.hidden && r.innerText.length > 200; }, null, { timeout: 20000 }).catch(() => {});
        await sleep(800);
        if (x.kind !== 'd' && x.band) {   // 고른 평형으로(화면은 84㎡대·계약 많은 평형을 먼저 보여 줌)
          const bb = await p.$(`#res .bands button[data-b="${x.band}"]`); if (bb) { await bb.click(); await sleep(500); }
        }
        const res = await p.evaluate(() => { const r = document.getElementById('res'); const jl = r.querySelector('.jlast b, .jlast'), big = r.querySelector('.rf-big b, .st.key .v'), hh = r.querySelector('.dhead h2'), hl = r.querySelector('.dhead .loc'); return { jlast: jl ? jl.textContent.replace(/\s+/g, ' ').trim() : '', head: { title: hh ? hh.textContent.trim() : '', loc: hl ? hl.textContent.trim() : '' }, shown: r && !r.hidden, all: r ? r.innerText : '', big: big ? big.innerText : '', band: ((r.querySelector('.bands button.on') || {}).textContent || '').replace(/\u2060/g, '') }; });
        Object.assign(res, await p.evaluate(OVER));
        rec.head = res.all.replace(/\s+/g, ' ').slice(0, 300); rec.big = res.big;
        if (!res.shown || res.all.length < 200) rec.fails.push('② 시세 카드가 안 뜸');
        else {
          /* 카드 제목·동·지번이 그 집과 똑같은지(12/29 ChatGPT 검증 #968 — 앞 네 글자만 맞아도 통과했음) */
          if (x.kind === 'd') { if (ID.sq(res.head.title) !== ID.sq(x.dong + ' 단독·다가구')) rec.fails.push(`② 카드 제목 '${res.head.title}' ≠ ${x.dong} 단독·다가구`); else { const c = ID.cardIs({ title: x.dong, loc: res.head.loc }, { apt: x.dong, dong: x.dong, sido: x.sido, sidoShort: (IX.sido.find(s => s.name === IX.sgg[x.code].sido) || {}).short, gu: x.gu }); if (c.bad) rec.fails.push('② ' + c.bad); else if (c.skip) { rec.skip = c.skip; throw 0; } } }
          else { const c = ID.cardIs(res.head, Object.assign({ sidoShort: (IX.sido.find(s => s.name === IX.sgg[x.code].sido) || {}).short }, x)); if (c.bad) rec.fails.push('② ' + c.bad); else if (c.skip) { rec.skip = c.skip; throw 0; } }
          if (x.kind !== 'd' && x.band && res.band.trim() !== x.band) rec.skip = `고른 평형이 '${res.band.trim() || '빈칸'}'이라 '${x.band}' 시세를 확인 못 함`;   // 확인 못 한 것을 통과로 세지 않음(#975)
          if (x.kind !== 'd' && x.band && res.band.trim() === x.band) {
            const v = won2man(res.big);
            if (v == null) { if (!/계약 없음/.test(res.big)) rec.fails.push(`③ 최근 전세 시세 칸을 못 읽음 '${res.big}'`);
              /* 1/1: '계약 없음'이면 '참고: 마지막 순수 전세 시세'가 함께 나와야 하고, 그 값이 최근 1년 계약 범위 근처여야 함 */
              else if (!res.jlast) rec.warns.push('최근 1년 전세 계약이 있는데 카드는 \'계약 없음\'(3개월 기준) — 마지막 시세 참고 없음');
              else { const lv = won2man(res.jlast.replace(/^.*?\d{4}\.\d{2}\s*/, '')); if (lv == null || lv < x.lo * 0.7 || lv > x.hi * 1.3) rec.fails.push(`③ 참고 마지막 전세 시세 '${res.jlast}'가 최근 1년 전세 계약 ${eok(x.lo)}~${eok(x.hi)}와 동떨어짐`); } }
            else if (v < x.lo * 0.7 || v > x.hi * 1.3) rec.fails.push(`③ 최근 전세 시세 ${eok(v)}가 이 평형 최근 1년 전세 계약 ${eok(x.lo)}~${eok(x.hi)}와 동떨어짐`);
          }
          const bad = /undefined|NaN|\bnull\b|\[object|Infinity/.exec(res.all); if (bad) rec.fails.push('⑤ 깨진 글 ' + bad[0] + ' — ' + res.all.slice(Math.max(0, bad.index - 30), bad.index + 20).replace(/\s+/g, ' '));
          const dup = /(매매|전세|월세|원|억|평형|전용|거래|보증금)\s+\1(?=\s|$|[^가-힣])/.exec(res.all); if (dup) rec.fails.push("⑥ 같은 낱말 두 번 '" + dup[0] + "'");
          /* ⑧ 전세 vs 월세 계산 */
          const can = await p.evaluate(() => { const b = document.getElementById('cFill'); return !!(b && !b.disabled); });
          if (can) {
            await p.evaluate(() => document.getElementById('cFill').scrollIntoView());
            await p.click('#cFill'); await p.fill('#cRt', '4'); await p.dispatchEvent('#cRt', 'input'); await sleep(150);
            const c = await p.evaluate(() => ({ j: document.getElementById('cJe').value, d: document.getElementById('cWd').value, r: document.getElementById('cWr').value, t: document.getElementById('cRes').innerText }));
            const n = s => +String(s).replace(/[^\d.]/g, '') || 0, Jv = n(c.j), Dv = n(c.d), Rv = n(c.r);
            rec.calc = { j: Jv, d: Dv, r: Rv, t: c.t.replace(/\s+/g, ' ').slice(0, 200) };
            if (Jv > Dv && Rv > 0) {
              const jc = Math.round((Jv - Dv) * 0.04 / 12).toLocaleString('ko-KR'), be = (Rv * 12 / (Jv - Dv) * 100).toFixed(2);
              if (c.t.indexOf('월 ' + jc + '만원') < 0) rec.fails.push(`⑧ 계산: 전세 이자 월 ${jc}만원이 결과에 없음 — '${rec.calc.t.slice(0, 90)}'`);
              if (c.t.indexOf(be + '%') < 0) rec.fails.push(`⑧ 계산: 손익분기 금리 ${be}%가 결과에 없음`);
              /* ⑨ 같은 금액을 한글로 넣기 */
              const ko = KO[ci % KO.length];
              await p.fill('#cJe', ko(Jv)); await p.dispatchEvent('#cJe', 'input');
              await p.fill('#cWd', Dv ? ko(Dv) : '0'); await p.dispatchEvent('#cWd', 'input'); await sleep(150);
              const t2 = await p.evaluate(() => document.getElementById('cRes').innerText);
              rec.calc.ko = [ko(Jv), Dv ? ko(Dv) : '0']; rec.calc.t2 = t2.replace(/\s+/g, ' ').slice(0, 200);
              if (t2.indexOf('월 ' + jc + '만원') < 0) rec.fails.push(`⑨ 한글 금액 '${ko(Jv)}'·'${Dv ? ko(Dv) : '0'}'을 숫자와 다르게 읽음 — '${rec.calc.t2.slice(0, 90)}'`);
            }
          }
          const o2 = await p.evaluate(OVER); if (o2.sw > res.sw) Object.assign(res, o2);
        }
        if (res.sw > res.W + 1) rec.fails.push('④ 화면 가로 넘침 ' + res.sw + 'px > ' + res.W + ' — ' + res.over);
      } catch (e) { if (e !== 0) rec.fails.push('시험 오류: ' + String(e && e.message || e).slice(0, 120)); }
      if (errs.length) rec.fails.push('⑦ 페이지 오류: ' + errs[0].slice(0, 120));
      await bigFit(p, w, rec, rec.kind || 'x'); out.push(rec); await p.close();
      process.stdout.write(rec.fails.length ? '✗' : rec.skip ? '?' : rec.warns.length ? '·' : '✓');
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  fs.mkdirSync('/tmp/page-sweep', { recursive: true });
  fs.writeFileSync('/tmp/page-sweep/jeonse-' + SEED + '.json', JSON.stringify(out, null, 1));
  const skip = out.filter(r => !r.fails.length && r.skip), nf = out.filter(r => r.fails.length).length, ok = out.length - nf - skip.length, kinds = {};
  out.forEach(r => r.fails.forEach(f => { const k = f.slice(0, 1); kinds[k] = (kinds[k] || 0) + 1; }));
  console.log(`\n전월세 실사용 시험(${SEED}): ${out.length}건(${W.join('·')}px, ${[...new Set(cases.map(c => KN[c.kind]))].join('·')}) 중 통과 ${ok} · 주의 ${out.filter(r => !r.fails.length && !r.skip && r.warns.length).length} · 실패 ${nf} · 미판정 ${skip.length}`);
  skip.slice(0, 20).forEach(r => console.log(`  ? [${r.w}px ${r.kind} ${r.sido} ${r.gu}] '${r.q}' → 미판정: ${r.skip}`));
  console.log('실패 종류: ' + JSON.stringify(kinds));
  out.filter(r => r.fails.length || r.warns.length).slice(0, 50).forEach(r => console.log(`  ${r.fails.length ? '✗' : '·'} [${r.w}px ${r.kind} ${r.sido} ${r.gu}] '${r.q || r.dong}' → ${r.fails.concat(r.warns).join(' / ')}`));
  process.exitCode = nf ? 1 : skip.length ? 2 : 0;   // 2 = 실패는 없지만 못 가린 것이 있음(통과 아님)
});
