/* 화면 실사용 시험 3 — 지도(map/): 단지 검색 → 결과 누르기 → 단지 카드(개요), 지역만 검색, 종류 전환(아파트·상가·건물)
   실행: JD_GIT=<jangdaejang-data gh-pages 저장소> node tools/page-sweep/map-sweep.js [개수=32] [씨앗=날짜]   (ONLY='이름|이름' 으로 골라 보기)
   대표 12/17 21:18 '모든 유형·모든 카테고리로 다양하게 써 보면 찾을 수 있을 텐데. 지도도 마찬가지.'
   실제 공개 실거래 자료(전국 시·도 고르게, 여러 가격대)에서 단지를 골라 사람들이 쓰는 여러 말투(이름만·동+이름·시·도+이름·'아파트' 붙임·띄어쓰기 바꿈)로
   휴대폰 360px·PC 1280px 지도 검색 칸에 넣고, 결과에서 그 단지를 눌러 카드가 뜨는지 봐요.
   상식 검사: ① 실제 단지인데 결과 없음 ② 결과 위 3줄에 그 단지 없음(맨 위가 아니면 주의) ③ 눌러도 카드 안 뜸 ④ 카드 이름·동이 다름
              ⑤ 카드 최근 시세가 최근 거래 중간값과 ±40% 넘게 차이 ⑥ 가로 넘침 ⑦ 같은 낱말 두 번·NaN·undefined ⑧ 페이지 오류
              ⑨ 종류 전환(아파트 ↔ 상가·건물) 뒤 화면이 비거나 오류.  지역만 검색: '지도에서 이 지역 보기' 줄이 있고 누르면 지도가 그 지역으로 움직이는지. 주의: 맨 위 결과가 아님·카드 최근 시세 없음·흔한 이름을 지역 없이 검색
   결과 원문: /tmp/page-sweep/map-<씨앗>.json */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), JD = process.env.JD_GIT || '';
const N = +(process.argv[2] || 32), SEED = process.argv[3] || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const WIDTHS = (process.env.WIDTHS || '360,1280').split(',').map(Number);
if (!JD) { console.log('JD_GIT 이 없어 건너뜀(jangdaejang-data 저장소 경로)'); process.exit(0); }
const MEMO = new Map();
const gs = f => { if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
const J = f => { const b = gs(f); try { return b ? JSON.parse(b) : null; } catch (e) { return null; } };
let h = 2166136261; for (const c of 'map' + SEED) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
const pickOne = a => a[Math.floor(rnd() * a.length)];
const eok = man => { const e = Math.floor(man / 10000), m = Math.round((man % 10000) / 100) * 100; return e ? e + '억' + (m ? ' ' + m.toLocaleString('ko-KR') : '') : m.toLocaleString('ko-KR') + '만'; };
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
/* 화면 금액 글('12억 3,000만 원'·'9,800만 원') → 만원 */
const toMan = t => { const m = /(?:(\d+)\s*억)?\s*(?:([\d,]+)\s*만)?/.exec(String(t || '').replace(/\s+/g, ' ')); if (!m || (!m[1] && !m[2])) return 0; return (+(m[1] || 0)) * 10000 + (+(String(m[2] || '0').replace(/,/g, ''))); };

const IX = J('data/index.json'); if (!IX) { console.log('자료 index.json 을 못 읽음'); process.exit(1); }
const to = IX.months[IX.months.length - 1], ymAdd = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(4) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + String(m).padStart(2, '0'); };
const from12 = ymAdd(to, -11);
const bySido = {}; for (const c of Object.keys(IX.sgg)) (bySido[IX.sgg[c].sido] = bySido[IX.sgg[c].sido] || []).push(c);
const sidos = Object.keys(bySido).sort();
const SHORT = s => s.replace(/특별자치도|특별자치시|특별시|광역시|통합특별시|도$/g, '').replace(/^(충청|전라|경상)(남|북)$/, (m, a, b) => a[0] + b) || s;
const STYLES = [
  x => x.nm,
  x => `${x.dong.split(' ').pop()} ${x.nm}`,
  x => `${SHORT(x.sido)} ${x.nm}`,
  x => /아파트$/.test(x.nm) ? x.nm.replace(/아파트$/, '') : x.nm + '아파트',
  x => x.nm.replace(/(\d+)(차|단지)/, ' $1$2').replace(/\s+/g, ' ').trim(),
  x => `${x.gu.split(' ').pop()} ${x.nm}`
];
const cases = [], tiers = [[0, 20000], [20000, 60000], [60000, 1e9]];
let guard = 0;
while (cases.length < N && guard++ < N * 60) {
  const sd = sidos[cases.length % sidos.length], code = pickOne(bySido[sd]);
  const P = J('data/price/' + code + '.json'); if (!P || !P.units) continue;
  const tier = tiers[cases.length % tiers.length];
  const us = P.units.filter(u => Array.isArray(u[11]) && u[11].filter(t => String(t[0]).slice(0, 6) >= from12 && t[4] !== 1).length >= 2 && /㎡대$/.test(u[3]) && String(u[2]).length >= 2 && !/상가동|\./.test(String(u[2])));   // '삼익아파트.상가동' 같은 자료 표기 이름은 사람이 치지 않음
  if (!us.length) continue;
  const inTier = us.filter(u => { const m = median(u[11].filter(t => String(t[0]).slice(0, 6) >= from12).map(t => t[3])); return m >= tier[0] && m < tier[1]; });
  const u = pickOne(inTier.length ? inTier : us);
  const med = median(u[11].filter(t => String(t[0]).slice(0, 6) >= from12).map(t => t[3]));
  const nm = String(u[2]).replace(/\(.*?\)/g, '').trim() || String(u[2]);
  const x = { code, sido: sd, gu: IX.sgg[code].name, dong: u[1], apt: u[2], nm, band: u[3], med };
  if (cases.some(c => c.apt === x.apt && c.code === x.code)) continue;
  const st = Math.floor(rnd() * STYLES.length); x.style = st; x.q = STYLES[st](x);
  cases.push(x);
}
/* 지역만 검색(시·군·구 이름) — 지금 지도 검색은 단지 이름용이라 어떻게 답하는지 기록만(주의) */
const regions = []; for (let i = 0; i < 4; i++) { const c = pickOne(Object.keys(IX.sgg)); regions.push({ region: 1, code: c, q: IX.sgg[c].name.split(' ').pop(), gu: IX.sgg[c].name, sido: IX.sgg[c].sido }); }
if (process.env.ONLY) { const keep = process.env.ONLY.split('|'); for (let i = cases.length - 1; i >= 0; i--) if (!keep.some(k => cases[i].q.indexOf(k) >= 0 || cases[i].apt.indexOf(k) >= 0)) cases.splice(i, 1); regions.length = 0; }

let pw; try { pw = require('playwright'); } catch (e) { console.log('playwright 없음'); process.exit(0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const m = /^\/jangdaejang-data\/(.*)$/.exec(u);
  if (m) { const b = gs(m[1]); if (!b) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(m[1])] || 'application/json' }); return r.end(b); }
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const norm = s => String(s || '').replace(/\(.*?\)|아파트|[\s·.\-]/g, '').toLowerCase();
const OVER = () => { const W = document.documentElement.clientWidth, o = []; document.querySelectorAll('body *').forEach(e => { if (e.closest('.leaflet-container,#map')) return; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (r.width > 2 && r.right > W + 1 && r.left < W && cs.position !== 'fixed' && !o.length) o.push((e.id ? '#' + e.id : e.tagName.toLowerCase()) + '.' + String(e.className).slice(0, 30) + ' ' + Math.round(r.right) + 'px "' + (e.textContent || '').trim().slice(0, 30) + '"'); }); return { sw: Math.max(document.documentElement.scrollWidth, innerWidth), W, o: o[0] || '' }; };
const BAD = /(매매|전세|월세|원|억|평형|전용|단지)\s+\1(?=\s|$|[^가-힣])|NaN|undefined|\[object/;

srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/`;
  const br = await pw.chromium.launch(), out = [];
  for (const w of WIDTHS) {
    const mob = w < 900;
    const ctx = await br.newContext({ viewport: { width: w, height: mob ? 800 : 900 }, isMobile: mob, hasTouch: mob, deviceScaleFactor: 1, locale: 'ko-KR', serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    /* ⑨ 종류 전환: 아파트 → 상가·건물 → 아파트 */
    { const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      const rec = { w, kind: 1, q: '종류 전환', fails: [], warns: [] };
      try {
        await p.goto(base, { waitUntil: 'load' }); await sleep(1500);
        /* 12/24 뒤로 머리줄 '아파트 | 상가·건물'(#kseg)은 숨고 종류 칩 한 줄(#krow button[data-kd])이 대신함 — 12/27 시험에서 옛 단추를 찾다 '못 누름'으로 잘못 실패 */
        for (const k of ['bld', '']) {
          const sel = `#krow button[data-kd="${k || 'a'}"]`;
          await p.locator(sel).first().click({ timeout: 8000 }).catch(e => rec.fails.push('⑨ 전환 단추 못 누름: ' + (k || 'a')));
          await p.waitForLoadState('load').catch(() => {}); await sleep(2000);
          const s = await p.evaluate(OVER);
          const st = await p.evaluate(() => ({ url: location.search, on: ((document.querySelector('#krow .kc.on') || {}).textContent || '').trim(), map: !!document.querySelector('#map .leaflet-pane, #map canvas, #map svg, #map .leaflet-marker-pane'), q: (document.getElementById('q') || {}).placeholder || '' }));
          rec['to_' + (k || 'apt')] = st;
          if (!st.map) rec.fails.push(`⑨ ${k ? '상가·건물' : '아파트'}로 바꾼 뒤 지도가 안 그려짐`);
          if (k === 'bld' && !/kd=bld/.test(st.url)) rec.fails.push('⑨ 상가·건물로 안 바뀜(주소 ' + st.url + ')');
          if (!k && /kd=bld/.test(st.url)) rec.fails.push('⑨ 아파트로 안 돌아옴(주소 ' + st.url + ')');
          if (!/상가|아파트/.test(st.on)) rec.fails.push('⑨ 고른 종류 칩이 켜져 있지 않음(' + st.on + ')');
          if (s.sw > s.W + 1) rec.fails.push(`⑥ 가로 넘침(${k || '아파트'}) ${s.sw}px — ${s.o}`);
        }
      } catch (e) { rec.fails.push('시험 오류: ' + e.message.slice(0, 100)); }
      if (errs.length) rec.fails.push('⑧ 페이지 오류: ' + errs[0].slice(0, 120));
      out.push(rec); await p.close(); process.stdout.write(rec.fails.length ? '✗' : '✓'); }
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(base, { waitUntil: 'load' }); await sleep(1800);
    for (const x of cases.concat(regions)) {
      const rec = Object.assign({ w }, x, { fails: [], warns: [] }); errs.length = 0;
      try {
        /* 다른 화면으로 갔으면(점수 자료 없는 단지 → 시세 화면) 지도로 돌아오기 */
        if (!/\/map\/$/.test(new URL(p.url()).pathname) || !(await p.$('#q'))) { await p.goto(base, { waitUntil: 'load' }); await sleep(1800); }
        /* 카드가 열려 있으면 닫고 검색 칸 비우기 */
        await p.evaluate(() => { const x = document.querySelector('#sheet:not([hidden]) .x'); if (x) x.click(); const q = document.getElementById('q'); q.value = ''; q.dispatchEvent(new Event('input')); });
        await sleep(300);
        await p.fill('#q', x.q);   // 입력만(사람이 글자를 넣으면 결과가 뜸). Enter 는 결과가 하나면 바로 열어서 결과 목록을 못 봄
        await p.waitForFunction(() => { const s = document.getElementById('sres'); return s && s.children.length && !/불러오는 중|찾는 중/.test(s.textContent); }, null, { timeout: 25000 }).catch(() => {});
        await sleep(300);
        const res = await p.evaluate(() => [...document.querySelectorAll('#sres li')].map(li => { const b = li.querySelector('button'); return { msg: !b, t: (li.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 120), name: b && b.querySelector('b') ? b.querySelector('b').textContent.trim() : '', where: b && b.querySelector('small') ? b.querySelector('small').textContent.trim() : '', href: b ? b.getAttribute('data-href') || '' : '', k: b ? b.getAttribute('data-k') || '' : '' }; }));
        rec.res = res.slice(0, 5);
        const btns = res.filter(r => !r.msg);
        const allTxt = res.map(r => r.t).join(' / ');
        if (BAD.test(allTxt)) rec.fails.push("⑦ 결과 글 이상: '" + (BAD.exec(allTxt) || [''])[0] + "'");
        if (x.region) {   // 12/19부터 지도 검색이 시·도·시·군·구 이름을 알아들어 '지도에서 이 지역 보기' 줄을 맨 위에 보여 줌
          const rb = await p.$('#sres button[data-rlat]');
          if (!rb) rec.fails.push('① 지역 이름인데 지역 보기 줄 없음: ' + (res[0] ? res[0].t.slice(0, 60) : '결과 없음'));
          else {
            const at0 = p.url(); await rb.click();
            /* 멀리 옮길 때(부산 사하구 → 서울 강서구)는 지도가 다 옮겨진 뒤에 주소가 바뀌어 1.5초로는 모자랐음(12/30 시험 오판 — 직접 열어 보면 2초 안에 옮겨짐) → 6초까지 기다림 */
            await p.waitForFunction(u => location.href !== u, at0, { timeout: 6000 }).catch(() => {}); await sleep(300);
            const st = await p.evaluate(() => ({ url: location.search, sres: (document.getElementById('sres') || {}).children.length }));
            rec.moved = st.url;
            if (st.url === new URL(at0).search) rec.fails.push('① 지역 보기를 눌러도 지도가 안 움직임');
            const t0 = (res.find(r => r.where && /지역 보기/.test(r.where)) || {}).name || '';
            if (t0 && t0.split(' ').pop() !== x.q && t0.replace(/\s/g, '') !== x.q) rec.fails.push(`④ 다른 지역(${t0} ← ${x.q})`);
          }
          out.push(rec); process.stdout.write(rec.fails.length ? '✗' : '✓'); continue;
        }
        const dongLast = x.dong.split(' ').pop(), guLast = x.gu.split(' ').pop();
        const hit = btns.findIndex(r => norm(r.name) === norm(x.apt) && r.where.indexOf(dongLast) >= 0 && r.where.indexOf(guLast) >= 0);
        const hitLoose = hit >= 0 ? hit : btns.findIndex(r => (norm(r.name).indexOf(norm(x.nm)) >= 0 || norm(x.nm).indexOf(norm(r.name)) >= 0) && r.where.indexOf(dongLast) >= 0);
        rec.rank = hitLoose;
        if (!btns.length) { rec.fails.push('① 실제 단지인데 결과 없음: ' + (res[0] ? res[0].t.slice(0, 80) : '')); throw 0; }
        const generic = norm(x.nm).length <= 3 && x.q.indexOf(dongLast) < 0 && x.q.indexOf(guLast) < 0 && x.q.indexOf(SHORT(x.sido)) < 0;   // '시영'·'현대'처럼 흔한 이름을 지역 없이 — 전국에 많아 위 12줄에 없을 수 있음
        if (hitLoose < 0) { (generic ? rec.warns : rec.fails).push(`② 결과에 그 단지 없음${generic ? '(흔한 이름·지역 없이 검색)' : ''}(맨 위: ${btns[0].name} ${btns[0].where})`); throw 0; }
        /* 흔한 이름을 지역 없이 찾았고 앞 줄이 모두 이름이 똑같은 다른 지역 단지면(전국 '계룡'·'서해'·'대아' 여러 곳) 화면 잘못이 아님 — 12/30 시험 오판 */
        const baseNm = t => norm(t).replace(/\(.*$/, '').replace(/아파트$/, '');
        const sameAbove = generic && btns.slice(0, Math.max(0, hitLoose)).every(r => baseNm(r.name) === baseNm(x.nm));
        if (hitLoose >= 3 && sameAbove) rec.warns.push(`이름이 같은 다른 지역 단지가 앞에 ${hitLoose}곳(흔한 이름·지역 없이 검색)`);
        else if (hitLoose >= 3) rec.fails.push(`② 그 단지가 ${hitLoose + 1}번째(위 3줄 밖)`);
        else if (hitLoose > 0) rec.warns.push(`맨 위 결과 아님(${hitLoose + 1}번째, 맨 위: ${btns[0].name} ${btns[0].where.slice(0, 20)})`);
        const tgt = btns[hitLoose];
        if (tgt.href) { rec.warns.push('점수 자료 없는 단지 — 시세 화면으로 이동'); rec.card = { href: tgt.href }; throw 0; }
        await p.click(`#sres button[data-k="${tgt.k.replace(/"/g, '\\"')}"]`);
        await p.waitForFunction(() => { const s = document.getElementById('sheet'); return s && !s.hidden && s.querySelector('h2'); }, null, { timeout: 10000 }).catch(() => {});
        await sleep(1500);
        const card = await p.evaluate(() => { const s = document.getElementById('sheet'); if (!s || s.hidden) return null;
          const dd = [...s.querySelectorAll('dl.kv dt')].find(d => /최근 시세/.test(d.textContent));
          return { name: ((s.querySelector('h2') || {}).textContent || '').trim(), meta: ((s.querySelector('.meta') || {}).textContent || '').trim(), pk: ((s.querySelector('.pk') || {}).textContent || '').trim(),
            price: dd && dd.nextElementSibling ? dd.nextElementSibling.innerText.replace(/\s+/g, ' ').trim() : '', trades: s.querySelectorAll('#trV tbody tr').length, all: s.innerText }; });
        if (!card) { rec.fails.push('③ 결과를 눌러도 단지 카드가 안 뜸'); throw 0; }
        rec.card = { name: card.name, meta: card.meta, pk: card.pk, price: card.price.slice(0, 80), trades: card.trades };
        if (norm(card.name) !== norm(tgt.name)) rec.fails.push(`④ 카드 이름 다름(${card.name} ← 누른 ${tgt.name})`);
        if (card.meta.indexOf(dongLast) < 0) rec.fails.push(`④ 카드 동 다름(${card.meta} ← ${x.dong})`);
        const pm = toMan((/^([^가-힣]*\d[\d,]*\s*(?:억(?:\s*[\d,]+\s*만)?|만))/.exec(card.price) || [])[1]);
        if (!pm) rec.warns.push('카드 최근 시세 없음: ' + card.price.slice(0, 40));
        else if (card.pk.indexOf(x.band) >= 0 && x.med && Math.abs(pm / x.med - 1) > 0.4) rec.fails.push(`⑤ 카드 최근 시세 ${eok(pm)} ↔ 최근 1년 거래 중간값 ${eok(x.med)}(${x.band}) — ±40% 넘음`);
        if (BAD.test(card.all)) rec.fails.push("⑦ 카드 글 이상: '" + (BAD.exec(card.all) || [''])[0] + "'");
        const s = await p.evaluate(OVER); if (s.sw > s.W + 1) rec.fails.push(`⑥ 가로 넘침 ${s.sw}px — ${s.o}`);
      } catch (e) { if (e !== 0) rec.fails.push('시험 오류: ' + String(e.message || e).slice(0, 120)); }
      if (errs.length) rec.fails.push('⑧ 페이지 오류: ' + errs[0].slice(0, 120));
      out.push(rec); process.stdout.write(rec.fails.length ? '✗' : rec.warns.length ? '·' : '✓');
    }
    await p.close(); await ctx.close();
  }
  await br.close(); srv.close();
  const dan = out.filter(r => !r.kind && !r.region), bad = out.filter(r => r.fails.length), warn = out.filter(r => !r.fails.length && r.warns.length);
  console.log(`\n지도 실사용 시험(${SEED}): 단지 검색 ${dan.length}건(${WIDTHS.join('·')}px) · 지역만 검색 ${out.filter(r => r.region).length}건 · 종류 전환 ${out.filter(r => r.kind).length}건 — 통과 ${out.length - bad.length - warn.length} · 주의 ${warn.length} · 실패 ${bad.length}`);
  const cnt = {}; bad.forEach(r => r.fails.forEach(f => { const k = f.slice(0, 1); cnt[k] = (cnt[k] || 0) + 1; })); console.log('실패 종류:', JSON.stringify(cnt));
  bad.slice(0, 25).forEach(r => console.log(`  ✗ [${r.w}px ${r.sido || ''} ${r.gu || ''}] 검색: "${r.q}"${r.apt ? ' (찾는 단지: ' + r.apt + ' ' + r.dong + ')' : ''}\n     → ${r.fails.join(' / ')}`));
  warn.slice(0, 12).forEach(r => console.log(`  · [${r.w}px] "${r.q}" → ${r.warns.join(' / ')}`));
  fs.mkdirSync('/tmp/page-sweep', { recursive: true }); fs.writeFileSync('/tmp/page-sweep/map-' + SEED + '.json', JSON.stringify(out, null, 1));
  process.exit(0);
});
