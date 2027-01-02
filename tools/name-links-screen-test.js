/* 나열된 부동산 이름 누르기 — 실제 화면 시험(대표 2027-01-02 09:42 · engine #632 5번)
   실제 비서 화면 + 가짜 AI(도구 부르기만 대신함, 유료 호출 없음) + 실제 공개 자료. 표의 첫 이름을 실제로 누르고, 도착한 화면에 그 부동산의 거래 내역과 그래프가 정말 보이는지, 돌아오면 보던 줄인지 확인
   node tools/name-links-screen-test.js [--sd=제주,서울|all] [--kinds=apt,shop] [--dev=phone,pc] [--sec=110]
   기본은 대표가 캡처한 제주. category-e2e-test.js 가 브라우저 있는 칸(e2e)에서 함께 실행 — 브라우저가 없으면 '건너뜀'(통과로 세지 않음)
   판정을 나눠 셈: 정상(거래+그래프) · 거래 적어 그래프 없음(화면이 까닭을 말함) · 거래 없는 종류(정비구역·공고) · 이을 수 없음(까닭+동네 거래) · 표 없음 · 자료 못 받음 · 실패 · 시간이 모자라 못 한 것 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); } catch (e2) { chromium = null; } }
if (!chromium || !fs.existsSync(chromium.executablePath())) { console.log('이름 누르기 화면 시험: 브라우저가 없어 건너뜀'); process.exit(0); }
const arg = (k, d) => (process.argv.find(a => a.startsWith('--' + k + '=')) || '=' + (process.env['NL_' + k.toUpperCase()] || d)).split('=')[1].split(',').filter(Boolean);
const SV = require('./e2e/server'), L = require('./e2e/lib'), SEC = +arg('sec', '110')[0], T0 = Date.now(), left = () => SEC * 1000 - (Date.now() - T0);
const nr = kind => r => ['nonres_rank', { kind, region: r }];
const KINDS = { apt: [r => ['region_rank', { region: r, metric: 'hi' }], '가장 비싼 아파트는 어떤 아파트지?'], offi: [nr('offi'), '비싼 오피스텔 순위'], villa: [nr('villa'), '비싼 빌라 순위'], house: [nr('house'), '비싼 단독주택 순위'], shop: [nr('shop'), '비싼 상가 순위'],
  building: [nr('building'), '비싼 건물 순위'], factory: [nr('factory'), '비싼 공장 순위'], land: [nr('land'), '비싼 땅 순위'], jeonse: [nr('jeonse'), '전세 비싼 곳 순위'], budget: [r => ['budget_search', { deal: 'sale', kind: 'apt', region: r, max: 50000 }], '5억 이하 아파트 추천'],
  notice: [r => ['cy_notices', { region: r }], '청약 공고 알려줘'], redev: [r => ['redev_pick', { region: r }], '재개발 구역 추천'] };
const NOTRADE = { notice: 1 }, LOOSE = { notice: 1, redev: 1 };   // 거래가 아직 없는 종류 — 거래·그래프 대신 그 공고 자료가 열리는지. LOOSE = 이름 끝말·동 비교를 느슨하게(공고·구역 이름)
const DEV = { phone: { viewport: { width: 412, height: 839 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, pc: { viewport: { width: 1366, height: 850 } } };
/* 도구 결과 첫 줄의 이름을 답에 적음(실제 AI 처럼 표의 이름을 말함) */
const lead = a => { let n = ''; try { const m = /rows\\*":\[\\*"(?:\d+\. )?(.+?) — /.exec(JSON.stringify(a.items || a)); n = m ? m[1] : ''; } catch (e) {} return (n ? `첫 번째는 ${n}예요. ` : '') + '국토교통부 실거래와 공식 공고 기준이에요.'; };
const norm = s => String(s || '').replace(/\s/g, '');
/* 도착 화면 읽기(브라우저 안) — 보이는 것만 셈. 거래 줄 = 날짜와 금액이 함께 있는 줄, 그래프 = 눈에 보이는 크기에 선·막대·점이 둘 이상 */
function look() {
  const vis = (e, w, h) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > w && r.height > h && s.visibility !== 'hidden' && s.display !== 'none'; };
  const own = e => !e.closest('header,nav,footer,button,a,[data-ad-slot],[class^="ad-"]');
  const g = [...document.querySelectorAll('main svg')].filter(e => own(e) && vis(e, 180, 60)).filter(e => [...e.querySelectorAll('path,polyline')].some(p => ((p.getAttribute('d') || p.getAttribute('points') || '').match(/-?\d+(\.\d+)?/g) || []).length >= 4) || e.querySelectorAll('rect:not(.hit),circle').length > 1).length;
  const cv = [...document.querySelectorAll('main canvas')].filter(e => own(e) && vis(e, 180, 60)).length;
  const tr = [...document.querySelectorAll('main table tr, main li')].filter(e => vis(e, 120, 12) && /\d{2,4}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}/.test(e.innerText) && /\d\s*(억|만)/.test(e.innerText)).length;
  const x = (document.querySelector('main') || document.body).innerText.replace(/\s+/g, ' ');
  const zn = document.querySelector('#zdeal .links a') && /(따로 골라낼 수 없어요|하나로 확인하지 못했어요)/.exec(x) || /거래를 특정할 수 없어요/.exec(x);
  return { zn: !!zn, u: decodeURIComponent(location.pathname + location.search), g: g + cv, tr, x, doc: !!document.querySelector('#docGo:not([hidden])') || /건축물대장/.test(x), few: (/[^.]{0,40}(그래프를 그릴 수 없|차트로 보여 드릴 값이 적)[^.]{0,40}/.exec(x) || [''])[0].trim(), no: (/.{0,20}(찾지 못했|정해지지 않았|불러오지 못했).{0,20}/.exec(x) || [''])[0] };
}
(async () => {
  const srv = await SV.start(0), base = `http://127.0.0.1:${srv.address().port}${L.SITE}`, b = await chromium.launch(), TX = new Map();
  const ix = await (await fetch(base.replace('/jangdaejang-calc/', '/jangdaejang-data/') + 'data/index.json')).json(), sd0 = arg('sd', '제주'), SD = sd0[0] === 'all' ? ix.sido.map(s => s.short) : sd0, KS = arg('kinds', Object.keys(KINDS).join(',')), Q = [], out = [];
  for (const sd of SD) for (const k of KS) for (const dv of arg('dev', 'phone,pc')) Q.push({ sd, k, dv });
  if (sd0[0] === '제주' && KS.length === Object.keys(KINDS).length) for (const [sd, k] of [['서울', 'building'], ['서울', 'land'], ['서울', 'redev'], ['세종', 'building'], ['세종', 'redev'], ['인천', 'factory']]) Q.push({ sd, k, dv: 'phone' });   // 1/2 전국 누르기 384회에서 그래프가 비었던 곳(거래가 드문 동·코드 없는 구역)은 늘 함께
  Q.splice(0, +arg('skip', '0')[0] || 0);   // 나눠 돌릴 때 앞에서 이미 한 것
  const total = Q.length;
  async function one(j) {
    const r = Object.assign({}, j, { why: [] }), cx = await b.newContext(DEV[j.dv]), miss = []; let st = 0; const CALL = KINDS[j.k][0](j.sd);
    try {
      await L.blockOutside(cx);
      await cx.route(u => !String(u).startsWith(base.replace(/\/jangdaejang-calc\/$/, '')), async rt => {
        const q = rt.request(), u = q.url(), H = { 'access-control-allow-origin': '*' }, m = /workers\.dev\/((?:tx|silv)\/[^?]+)/.exec(u);
        if (m && q.method() === 'GET') { if (!TX.has(u)) TX.set(u, fetch(u, { signal: AbortSignal.timeout(20000) }).then(async z => ({ s: z.status, b: Buffer.from(await z.arrayBuffer()) })).catch(e => ({ s: 0, e: String(e.message) })));
          const z = await TX.get(u); if (z.s !== 200) { if (z.s !== 404) miss.push(m[1] + ' ' + (z.s || z.e)); return z.s ? rt.fulfill({ status: z.s, headers: H, body: '' }) : rt.abort(); } return rt.fulfill({ status: 200, headers: H, body: z.b }); }
        if (q.method() === 'POST') { let a = {}; try { a = JSON.parse(q.postData() || '{}'); } catch (e) {}
          if (/^llm/.test(a.action || '')) { let o = { ok: true, live: true, why: '' }, z = { ok: true, live: true, tier: 'luna', model: 'x', won: 0, round: 1 };
            if (a.action === 'llm') { if (!st) { st = 1; o = Object.assign(z, { step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c1', name: CALL[0], arguments: JSON.stringify(CALL[1]) }] }); } else o = Object.assign(z, { step: 'final', text: lead(a) }); }
            return rt.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(o) }); } }
        return rt.abort(); });
      const pg = await cx.newPage(), er = []; pg.on('pageerror', e => er.push(String(e).slice(0, 120)));
      await pg.goto(base + 'assistant/', { waitUntil: 'domcontentloaded', timeout: 30000 }); await pg.waitForSelector('#gcIn', { timeout: 30000 }); await pg.waitForTimeout(1200);
      const n0 = await pg.evaluate(() => document.querySelectorAll('.gch-log .hy-ai').length); await pg.fill('#gcIn', `${j.sd}에서 ${KINDS[j.k][1]}`); await pg.press('#gcIn', 'Enter');
      await pg.waitForFunction(n => document.querySelectorAll('.gch-log .hy-ai').length > n, n0, { timeout: 45000 }); await pg.waitForTimeout(500);
      const t = await pg.evaluate(() => { const a = [...document.querySelectorAll('.gch-log .hy-ai')].pop(), tb = a.querySelector('table.hy-t2'); if (!tb) return null; return [...tb.querySelectorAll('tbody tr')].map(tr => { const l = tr.querySelector('a.hy-tgo'), s = tr.querySelector('th small.tl-sub'), z = (l || tr).getBoundingClientRect(); return { n: (l || tr.querySelector('th') || tr).innerText.trim(), l: !!l, h: Math.round(z.height), why: s ? s.textContent.trim() : '', area: !!tr.querySelector('a.hy-area') }; }); });
      if (!t) { r.v = '표 없음'; r.why.push((await pg.evaluate(() => [...document.querySelectorAll('.gch-log .hy-ai')].pop().innerText)).replace(/\s+/g, ' ').slice(0, 90)); return r; }
      r.rows = t.length; r.linked = t.filter(x => x.l).length; r.gap = t.filter(x => !x.l && !x.why).length; if (r.gap) r.why.push(`이름도 까닭도 없는 줄 ${r.gap}`);
      const T = pg.locator('.gch-log .hy-ai').last().locator('table.hy-t2 tbody'), a = r.linked ? T.locator('a.hy-tgo').first() : T.locator('a.hy-area').first();
      if (!r.linked && !t.some(x => x.area)) { r.v = r.gap ? '실패' : '이을 수 없음(까닭만)'; r.why.push(t[0].why); return r; }
      const nm = r.linked ? t.find(x => x.l).n : t.find(x => x.area).n, hh = t.filter(x => x.l).map(x => x.h); if (hh.some(h => h < 24)) r.why.push('누르는 곳이 낮음 ' + Math.min(...hh));
      await a.scrollIntoViewIfNeeded(); await a.click(); await pg.waitForURL(u => !/\/assistant\/$/.test(u.pathname), { timeout: 20000 });
      let d = null; for (let i = 0; i < 40; i++) { await pg.waitForTimeout(500); d = await pg.evaluate(look).catch(() => null); if (d && (NOTRADE[j.k] ? d.x.length > 400 && i > 2 : (d.tr && (d.g || d.few) || d.zn))) break; }
      for (let i = 0; d && !d.doc && r.linked && !NOTRADE[j.k] && i < 6; i++) { await pg.waitForTimeout(400); const z = await pg.evaluate(look).catch(() => null); if (z && z.doc) d.doc = true; }   // 건축물대장·토지 정보로 가는 길(대표 1/2)
      if (process.env.NL_SHOT !== '0' && !(d && (d.zn || d.tr && (d.g || d.few))) && !NOTRADE[j.k]) { fs.mkdirSync('/tmp/cat-e2e', { recursive: true }); await pg.screenshot({ path: `/tmp/cat-e2e/nl_${j.sd}_${j.k}_${j.dv}.png` }).catch(() => {}); }
      if (!d) { r.v = '실패'; r.why.push('도착 화면을 읽지 못함'); return r; }
      r.url = d.u; r.tr = d.tr; r.g = d.g; r.doc = d.doc;
      const w = nm.replace(/^\s*\d+\.\s*/, '').replace(/\s*›$/, '').replace(/\([^()]*\)\s*$/, '').trim().split(/\s+/).filter(Boolean), last = w[w.length - 1] || '', dong = w.filter(z => /(동|읍|면|리|가|로)$/.test(z)).pop() || '', X = norm(d.x);
      r.same = r.linked ? X.includes(norm(last)) && (!dong || LOOSE[j.k] || X.includes(norm(dong))) : !dong || X.includes(norm(dong)); if (!r.same) r.why.push('다른 화면: ' + nm.slice(0, 50)); if (r.linked && !NOTRADE[j.k] && !d.doc) r.why.push('대장·토지 길 없음');
      if (NOTRADE[j.k]) { r.v = r.same && !d.no ? '자료 화면(거래 없는 종류)' : '실패'; r.why.push(d.no); } else if (r.same && d.zn) r.v = '이을 수 없음(구역: 까닭+동네 거래)'; else if (r.same && d.tr && d.g) r.v = r.linked ? '정상' : '이을 수 없음(까닭+동네 거래)';
      else if (r.same && d.tr && d.few) { r.v = '거래 적어 그래프 없음'; r.why.push(d.few.slice(0, 60)); }
      else { r.v = miss.length ? '자료 못 받음' : '실패'; r.why.push(`거래 ${d.tr}·그래프 ${d.g}`, d.no, miss.slice(0, 2).join(' · ')); }
      await pg.goBack({ waitUntil: 'domcontentloaded' }); let bk = ''; for (let i = 0; i < 12; i++) { await pg.waitForTimeout(400); bk = await pg.evaluate(s => { const z = [...document.querySelectorAll('.gch-log table.hy-t2 tbody th')].find(x => x.innerText.trim().indexOf(s) === 0); if (!z) return '답 없음'; const q = z.getBoundingClientRect(); return q.bottom > 0 && q.top < innerHeight ? '' : '보던 줄이 화면 밖 ' + Math.round(q.top); }, nm.split('\n')[0]).catch(() => '읽는 중'); if (!bk) break; }
      r.back = !bk; if (bk) { r.why.push('돌아오기: ' + bk); if (/정상|이을 수 없음|자료 화면|거래 적어/.test(r.v)) r.v = '실패'; }
      if (er.length) { r.why.push('화면 오류 ' + er[0]); r.v = '실패'; } if (r.gap) r.v = '실패';
    } catch (e) { r.v = r.v || '실패'; r.why.push(String(e.message).split('\n')[0].slice(0, 130)); } finally { await cx.close().catch(() => {}); }
    return r;
  }
  await Promise.all(Array.from({ length: +(process.env.NL_PAR || 4) }, async () => { while (Q.length && left() > 25000) { const r = await one(Q.shift()); r.why = r.why.filter(Boolean); out.push(r); console.log(`${r.v} | ${r.sd} ${r.k} ${r.dv} | 줄 ${r.rows || 0}·이음 ${r.linked || 0} | 거래 ${r.tr == null ? '-' : r.tr}·그래프 ${r.g == null ? '-' : r.g}·대장 ${r.doc ? 'O' : 'X'} | ${r.url || ''} | ${r.why.join(' / ')}`); } }));
  /* 지번이 공개된 공장·창고 호실은 순위 맨 위에 잘 안 나와, 공개 자료에서 거래가 가장 많은 곳과 가장 적은 곳을 골라 그 줄의 주소를 바로 엶 */
  if (sd0[0] === '제주' && KS.includes('factory')) for (const g of ['28200', '11530']) try {
    const PL = require('../assets/place-link.js'), D = await (await fetch(base.replace('/jangdaejang-calc/', '/jangdaejang-data/') + `data/comm/${g}.json`)).json(), m = {}; (((D.ind || {}).tr || {}).c || []).forEach(x => { if (/^\d+(-\d+)?$/.test(x[2] || '')) { const z = x[1] + '|' + x[2]; m[z] = (m[z] || 0) + 1; } });
    const L2 = Object.entries(m).sort((x, y) => y[1] - x[1]); for (const z of [L2[0], L2[L2.length - 1]]) { const [d, j] = z[0].split('|'), h = PL.linkOf({ k: 'indu', g, gu: ix.sgg[g].name, d, j }).href, r = { sd: ix.sgg[g].name, k: 'factory-jibun', dv: 'phone', why: [], rows: 1, linked: 1 };
      const cx = await b.newContext(DEV.phone); await L.blockOutside(cx); await cx.route(/workers\.dev\/tx\//, async rt => { try { const q = await fetch(rt.request().url(), { signal: AbortSignal.timeout(20000) }); return rt.fulfill({ status: q.status, headers: { 'access-control-allow-origin': '*' }, body: Buffer.from(await q.arrayBuffer()) }); } catch (e) { return rt.abort(); } });
      const pg = await cx.newPage(); await pg.goto(base + h, { waitUntil: 'domcontentloaded' }); let d1 = null; for (let i = 0; i < 40; i++) { await pg.waitForTimeout(500); d1 = await pg.evaluate(look).catch(() => null); if (d1 && d1.tr && (d1.g || d1.few) && d1.doc) break; }
      const only = await pg.evaluate(w => document.getElementById('scope').textContent.includes(w), d + ' ' + j); Object.assign(r, { tr: d1 && d1.tr, g: d1 && d1.g, doc: d1 && d1.doc, url: decodeURIComponent(h) }); r.v = !d1 || !only || !d1.tr || !d1.doc ? '실패' : d1.g ? '정상' : d1.few ? '거래 적어 그래프 없음' : '실패'; await cx.close(); out.push(r); console.log(`${r.v} | ${r.sd} ${r.k} | 공개 거래 ${z[1]} | 거래 ${r.tr}·그래프 ${r.g}·대장 ${r.doc ? 'O' : 'X'} | ${r.url}`); }
  } catch (e) { out.push({ v: '실패', k: 'factory-jibun' }); console.log('실패 | 공장 지번 ' + g + ' | ' + String(e.message).split('\n')[0]); }
  await b.close(); srv.close();
  const C = {}; out.forEach(r => { C[r.v] = (C[r.v] || 0) + 1; }); const bad = (C['실패'] || 0) + (arg('sd', '제주')[0] === 'all' ? 0 : C['표 없음'] && !out.filter(r => r.v === '표 없음').every(r => NOTRADE[r.k]) ? 1 : 0);
  console.log(`이름 누르기: ${out.length}/${Math.max(total, out.length)}회 — ` + Object.keys(C).map(k => `${k} ${C[k]}`).join(' · ') + (Q.length ? ` · 시간이 모자라 못 한 것 ${Q.length}` : ''));
  process.exit(bad || !(C['정상'] > 0) ? 1 : 0);
})().catch(e => { console.log('이름 누르기 화면 시험이 멈춤: ' + e.stack); process.exit(1); });
