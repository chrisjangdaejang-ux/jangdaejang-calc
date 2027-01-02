/* 나열된 부동산 이름 누르기 — 실제 화면 시험(대표 2027-01-02 09:42 · engine #632 5번)
   실제 비서 화면 + 가짜 AI(도구 부르기만 대신함, 유료 호출 없음) + 실제 공개 자료. 표의 첫·가운데·끝 이름을 실제로 누르고, 도착한 화면이 '바로 그 부동산'인지(시·군·구 코드·동·지번을 주소와 화면 글 양쪽에서),
   거래 내역과 그래프가 정말 보이는지, 대장·토지 단추가 그 주소를 그대로 넘기는지, 돌아오면 보던 줄인지 확인
   node tools/name-links-screen-test.js [--mode=ask|pages] [--sd=제주,서울|all|sgg] [--kinds=apt,shop] [--dev=phone,pc|alt] [--skip=N] [--sec=110]
     sd=all 시·도 전부 · sd=sgg 시·군·구 전부 · dev=alt 휴대폰·PC 번갈아 · mode=pages 비서 밖 화면(지역을 고른 뒤 이름이 눌리는지, 상세로 가는지)
   category-e2e-test.js 가 브라우저 있는 칸(e2e)에서 함께 실행 — 브라우저가 없으면 '건너뜀'(통과로 세지 않음)
   합격(종료 0) = 계획한 표를 모두 돌렸고 실패·자료 못 받음·까닭 모르는 '표 없음'이 하나도 없음. 지번이 가려져 잇지 못한 것은 '확인 불가'로 따로 세고 정상에 넣지 않음 */
'use strict';
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); } catch (e2) { chromium = null; } }
if (require.main === module && (!chromium || !fs.existsSync(chromium.executablePath()))) { console.log('이름 누르기 화면 시험: 브라우저가 없어 건너뜀'); process.exit(0); }
const arg = (k, d) => (process.argv.find(a => a.startsWith('--' + k + '=')) || '=' + d).split('=')[1].split(',').filter(Boolean);
const nr = kind => r => ['nonres_rank', { kind, region: r }];
const KINDS = { apt: [r => ['region_rank', { region: r, metric: 'hi' }], '가장 비싼 아파트는 어떤 아파트지?'], offi: [nr('offi'), '비싼 오피스텔 순위'], villa: [nr('villa'), '비싼 빌라 순위'], house: [nr('house'), '비싼 단독주택 순위'], shop: [nr('shop'), '비싼 상가 순위'],
  building: [nr('building'), '비싼 건물 순위'], factory: [nr('factory'), '비싼 공장 순위'], land: [nr('land'), '비싼 땅 순위'], jeonse: [nr('jeonse'), '전세 비싼 곳 순위'], budget: [r => ['budget_search', { deal: 'sale', kind: 'apt', region: r, max: 50000 }], '5억 이하 아파트 추천'],
  notice: [r => ['cy_notices', { region: r }], '청약 공고 알려줘'], redev: [r => ['redev_pick', { region: r }], '재개발 구역 추천'] };
const DEV = { phone: { viewport: { width: 412, height: 839 }, isMobile: true, hasTouch: true }, pc: { viewport: { width: 1366, height: 850 } } };
/* 도구 결과 첫 줄의 이름을 답에 적음(실제 AI 처럼 표의 이름을 말함) */
const lead = a => { let n = ''; try { const m = /rows\\*":\[\\*"(?:\d+\. )?(.+?) — /.exec(JSON.stringify(a.items || a)); n = m ? m[1] : ''; } catch (e) {} return (n ? `첫 번째는 ${n}예요. ` : '') + '국토교통부 실거래와 공식 공고 기준이에요.'; };
const toolOut = a => { try { const s = JSON.stringify(a.items || a).replace(/\\+/g, ''), i = s.lastIndexOf('function_call_output'), x = s.slice(i); return { ok: !/"ok":false/.test(x), why: (/"why":"([^"]*)"/.exec(x) || [])[1] || '', head: (/"head":"([^"]*)"/.exec(x) || [])[1] || '' }; } catch (e) { return { ok: false, why: '?' }; } };
const nj = s => String(s || '').replace(/\s+/g, '');
/** 누른 주소 → 도착해야 할 대상(시·군·구 코드·동·지번·이름) */
function target(h) {
  const u = new URL(h, 'http://x/'), q = u.searchParams, P = u.pathname.replace(/^\/jangdaejang-calc/, ''), cut = (v, f) => { const a = String(v || '').split('|'); return f.reduce((o, k, i) => { o[k] = i === f.length - 1 ? a.slice(i).join('|') : a[i]; return o; }, {}); };
  if (P === '/mine/') { const t = q.get('t'); if (t === 'v') return Object.assign({ p: 'mine', sec: '#vlRes', g: q.get('vg') }, cut(q.get('vb'), ['d', 'j', 'n'])); if (t === 'o') return Object.assign({ p: 'mine', sec: '#ofRes', g: q.get('og') }, cut(q.get('ob'), ['d', 'j'])); if (t === 'c') return Object.assign({ p: 'mine', sec: '#cmRes', g: q.get('cg') }, cut(q.get('cb'), ['d', 'j'])); return Object.assign({ p: 'mine', sec: '#res', b: q.get('b') || '' }, cut(q.get('d'), ['g', 'd', 'j', 'n'])); }
  if (P === '/jeonse/') return q.get('k') === 'a' ? Object.assign({ p: 'jeonse', sec: '#res', k: 'a', b: q.get('b') || '' }, cut(q.get('d'), ['g', 'd', 'j', 'n'])) : Object.assign({ p: 'jeonse', sec: '#res', k: q.get('k'), b: q.get('b') || '', g: q.get('g') }, cut(q.get('d'), ['d', 'j', 'n']));
  if (P === '/trades/') return { p: 'trades', sec: 'main', g: q.get('g'), d: q.get('d') || '', j: q.get('j') || '', n: q.get('n') || '' };
  const z = /^\/villa\/z\/(.+?)\/?$/.exec(decodeURIComponent(P)); if (z) return { p: 'zone', sec: '#zdeal', id: z[1] };
  if (P === '/bunyang/') return { p: 'bunyang', sec: '#sheet', id: q.get('no') || '' };
  return { p: P };
}
/* 도착 화면 읽기(브라우저 안) — 상세 칸 안에서 보이는 것만. 거래 줄 = 날짜와 금액이 함께 있는 줄, 그래프 = 선(좌표 둘 이상)이나 막대·점 둘 이상 */
function look(T) {
  const vis = (e, w, h) => { if (!e) return false; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > w && r.height > h && s.visibility !== 'hidden' && s.display !== 'none'; };
  const S = document.querySelector(T.sec), tx = e => (e ? e.innerText.replace(/\s+/g, ' ').trim() : ''), q = new URLSearchParams(location.search), A = T.p === 'trades' ? document.querySelector('main') : S;
  const o = { u: decodeURIComponent(location.pathname + location.search), on: vis(S, 100, 40), g: 0, tr: 0, loc: '', few: '', no: '', doc: null, mk: '' }; if (!o.on) return o;
  o.g = [...A.querySelectorAll('svg')].filter(e => !e.closest('button,a,[data-ad-slot],[class^="ad-"]') && vis(e, 180, 50)).filter(e => [...e.querySelectorAll('path,polyline')].some(p => ((p.getAttribute('d') || p.getAttribute('points') || '').match(/-?\d+(\.\d+)?/g) || []).length >= 4) || e.querySelectorAll('rect:not(.hit),circle').length > 1).length;
  o.tr = [...A.querySelectorAll(T.p === 'trades' ? '#rows tr' : 'table tr, li')].filter(e => vis(e, 120, 12) && /\d{2,4}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}/.test(e.innerText) && /\d\s*(억|만)/.test(e.innerText)).length;
  const x = tx(A); o.few = [...A.querySelectorAll('.jps-note,#grTip,.cm-chart,#zchart')].map(tx).filter(s => /그릴 수 없어요|보여 드릴 값이 적/.test(s))[0] || '';
  o.no = (/.{0,20}(찾지 못했|정해지지 않았|불러오지 못했).{0,20}/.exec(x) || [''])[0];
  if (T.p === 'trades') o.loc = tx(document.getElementById('scope')); else if (T.p === 'zone') { const z = document.getElementById('zmain'); o.loc = z ? z.dataset.id || '' : ''; o.mk = /(따로 골라낼 수 없어요|하나로 확인하지 못했어요|특정할 수 없어요)/.test(x) ? 'why' : ''; o.al = [...S.querySelectorAll('a[href*="trades/?k="]')].filter(a => vis(a, 40, 20)).length; }
  else if (T.p === 'bunyang') { o.loc = (S.querySelector('a[href*="' + T.id + '"]') || {}).href || ''; o.nm = tx(document.getElementById('dName')); o.sch = /당첨자 발표/.test(x) && /입주자모집공고/.test(x); o.al = S.querySelectorAll('#dTr a').length; }
  else { o.loc = tx([...S.querySelectorAll('.dhead .loc')].find(e => vis(e, 30, 8))); o.h2 = tx([...S.querySelectorAll('.dhead h2')].find(e => vis(e, 20, 8))); }
  /* 대장·토지 단추를 실제로 눌러 넘기는 주소만 읽음(화면은 옮기지 않음) */
  const b = document.getElementById('docGo'), a = b && (b.tagName === 'A' ? b : b.querySelector('a')); if (a && vis(a, 40, 20)) { try { sessionStorage.removeItem('jdj_parcel_q'); } catch (e) {} const st = ev => ev.preventDefault(); window.addEventListener('click', st, { once: true }); a.click(); try { o.doc = sessionStorage.getItem('jdj_parcel_q') || ''; sessionStorage.removeItem('jdj_parcel_q'); } catch (e) {} }
  return o;
}
/** 도착 판정(순수 함수 — 단위 시험 name-links-test 가 거짓 합격을 걸러내는지 확인). T 기대 대상 · d 화면 · gu 시·군·구 {sido,name} */
function judge(T, d, gu, masked) {
  const why = [], bad = s => { why.push(s); return { v: '실패', why }; }; if (!d) return bad('도착 화면을 읽지 못함'); if (!d.on) return bad('상세 칸이 보이지 않음');
  const D = target('http://x' + encodeURI(d.u).replace(/\|/g, '%7C'));
  if (T.p === 'zone') { if (D.id !== T.id || d.loc !== T.id) return bad('다른 구역: ' + d.loc); if (d.tr && d.g) return { v: '정상', why }; if (d.tr && d.few) return { v: '거래 적어 그래프 없음', why: [d.few] }; if (d.mk === 'why') return { v: '확인 불가(구역 안 거래)', why: d.al ? [] : ['동네 거래 길 없음'] }; return bad(`거래 ${d.tr}·그래프 ${d.g} ${d.no}`); }
  if (T.p === 'bunyang') return D.id === T.id && d.loc.indexOf(T.id) > 0 && d.sch && d.nm ? { v: '공고 상세(거래 전)', why: d.al ? [] : ['동네 거래 길 없음'] } : bad('다른 공고이거나 일정이 안 보임');
  if (!/^(mine|jeonse|trades)$/.test(T.p)) return bad('상세 화면이 아님: ' + T.p);
  if (D.p !== T.p || D.g !== T.g || nj(D.d) !== nj(T.d) || nj(D.j) !== nj(T.j)) return bad('주소가 다른 곳: ' + d.u.slice(0, 80));
  if (T.b && D.b !== T.b) return bad(`면적이 다름: ${T.b} → ${D.b}`); if (T.k && D.k !== T.k) return bad('건물 종류가 다름');
  if (T.n && T.p !== 'trades' && nj(d.h2).indexOf(nj(T.n)) < 0) return bad(`이름이 다름: ${T.n} → ${d.h2}`);
  const L = d.loc, tk = L.split(/\s+/);
  if (T.p === 'trades') { if (!masked && !T.j && !T.n) return bad('지역 목록으로 감'); const ds = L.split(' · ')[0]; if (T.j ? nj(ds) !== nj(T.d + T.j) : ds !== T.d && !(ds.split(' ')[0] === T.d.split(' ')[0] || ds.indexOf(T.d) === 0)) return bad('다른 동·지번: ' + L.slice(0, 50)); }
  else { if (!gu) return bad('시·군·구 이름표에 없는 코드 ' + T.g); const at = tk.indexOf(gu.sido); if (at < 0 || L.indexOf(`${gu.sido} ${gu.name} ${T.d}`) < 0) return bad('화면의 지역·동이 다름: ' + L.slice(0, 60)); if (T.j && !/^#/.test(T.j) && !new RegExp('(^|\\s)' + T.j.replace(/[-\s]/g, m => (m === '-' ? '-' : '\\s*')) + '(?![\\d-])').test(L.slice(L.indexOf(T.d) + T.d.length))) return bad('화면의 지번이 다름: ' + L.slice(0, 60)); }
  if (d.no && !(d.tr && d.g)) return bad(d.no);
  if (!d.tr) return bad('거래 내역이 안 보임'); if (!d.g && !d.few) return bad('그래프가 안 보임');
  if (masked) return { v: '확인 불가(가린 지번 → 동네 거래)', why };
  const jo = T.j && !/^#/.test(T.j); if (jo && gu) { const w = `${gu.sido === '세종특별자치시' ? '' : gu.sido + ' '}${gu.name} ${T.d} ${T.j}`; if (d.doc == null) return bad('대장·토지 단추가 없음'); if (nj(d.doc) !== nj(w)) return bad(`대장 주소가 다름: ${d.doc}`); }
  return d.g ? { v: '정상', why } : { v: '거래 적어 그래프 없음', why: [d.few.slice(0, 70)] };
}
/** 마지막 판정: 계획한 것을 다 하지 못했거나 하나라도 실패·미수신이면 합격이 아님 */
function gate(total, out) { const C = {}; out.forEach(r => { C[r.v] = (C[r.v] || 0) + 1; }); const miss = total - new Set(out.filter(r => !r.sub).map(r => [r.sd, r.k, r.dv, r.n && r.k.indexOf('공장 호실') === 0 ? r.h : ''].join('|'))).size, bad = ['실패', '자료 못 받음', '표 없음', '안 눌리는 이름 있음'].reduce((s, k) => s + (C[k] || 0), 0); return { C, miss, ok: !miss && !bad && (C['정상'] || 0) > 0 }; }
module.exports = { target, look, judge, gate };
if (require.main !== module) return;

const SV = require('./e2e/server'), L = require('./e2e/lib'), SEC = +arg('sec', '140')[0], T0 = Date.now(), left = () => SEC * 1000 - (Date.now() - T0), MODE = arg('mode', 'ask')[0];
(async () => {
  const srv = await SV.start(0), base = `http://127.0.0.1:${srv.address().port}${L.SITE}`, dataB = base.replace('/jangdaejang-calc/', '/jangdaejang-data/') + 'data/', b = await chromium.launch(), TX = new Map(), out = [];
  const ix = await (await fetch(dataB + 'index.json')).json(), gOf = g => ix.sgg[g] && { sido: ix.sgg[g].sido, name: ix.sgg[g].name }, shortOf = s => (ix.sido.find(x => x.name === s) || {}).short;
  async function ctx(dv, ask) {
    const cx = await b.newContext(DEV[dv]), miss = []; await L.blockOutside(cx);
    await cx.route(u => !String(u).startsWith(base.replace(/\/jangdaejang-calc\/$/, '')), async rt => {
      const q = rt.request(), u = q.url(), H = { 'access-control-allow-origin': '*' }, m = /workers\.dev\/((?:tx|silv)\/[^?]+)/.exec(u);
      if (m && q.method() === 'GET') { if (!TX.has(u)) TX.set(u, fetch(u, { signal: AbortSignal.timeout(20000) }).then(async z => ({ s: z.status, b: Buffer.from(await z.arrayBuffer()) })).catch(e => ({ s: 0, e: String(e.message) })));
        const z = await TX.get(u); if (z.s !== 200) { if (z.s !== 404) { miss.push(m[1] + ' ' + (z.s || z.e)); TX.delete(u); } return z.s ? rt.fulfill({ status: z.s, headers: H, body: '' }) : rt.abort(); } return rt.fulfill({ status: 200, headers: H, body: z.b }); }
      if (q.method() === 'POST' && ask) { let a = {}; try { a = JSON.parse(q.postData() || '{}'); } catch (e) {}
        if (/^llm/.test(a.action || '')) { let o = { ok: true, live: true, why: '' }, z = { ok: true, live: true, tier: 'luna', model: 'x', won: 0, round: 1 };
          if (a.action === 'llm') { if (!ask.st) { ask.st = 1; o = Object.assign(z, { step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c1', name: ask.call[0], arguments: JSON.stringify(ask.call[1]) }] }); } else { ask.out = toolOut(a); o = Object.assign(z, { step: 'final', text: lead(a) }); } }
          return rt.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(o) }); } }
      return rt.abort(); });
    const er = []; cx.on('weberror', e => er.push(String(e.error()).slice(0, 120))); return { cx, miss, er };
  }
  const shot = async (pg, n) => { try { fs.mkdirSync('/tmp/cat-e2e', { recursive: true }); await pg.screenshot({ path: `/tmp/cat-e2e/nl_${n.replace(/[^가-힣\w-]/g, '_')}.png` }); } catch (e) { /* 사진은 참고용 */ } };
  const say = r => { r.why = (r.why || []).filter(Boolean); out.push(r); console.log([r.v, `${r.sd} ${r.k} ${r.dv}${r.at ? ' ' + r.at : ''}`, r.n || '', r.d ? `거래 ${r.d.tr}·그래프 ${r.d.g}` : '', r.h || '', r.why.join(' / ')].join(' | ')); };
  const arrive = async (pg, T, masked, gu) => { let d = null, j = null; for (let i = 0; i < 60; i++) { await pg.waitForTimeout(i < 5 ? 200 : 400); d = await pg.evaluate(look, T).catch(() => null); j = judge(T, d, gu, masked); if (d && j.v !== '실패') break; } return { d, j }; };

  /* ① 비서에게 물어 나온 표 */
  async function ask(j) {
    const A = { call: KINDS[j.k][0](j.r || j.sd) }, { cx, miss, er } = await ctx(j.dv, A), head = { sd: j.r || j.sd, k: j.k, dv: j.dv };
    try {
      const pg = await cx.newPage(); await pg.goto(base + 'assistant/', { waitUntil: 'domcontentloaded', timeout: 30000 }); await pg.waitForSelector('#gcIn', { timeout: 30000 }); await pg.waitForTimeout(900);
      const n0 = await pg.evaluate(() => document.querySelectorAll('.gch-log .hy-ai').length); await pg.fill('#gcIn', `${head.sd}에서 ${KINDS[j.k][1]}`); await pg.press('#gcIn', 'Enter');
      await pg.waitForFunction(n => document.querySelectorAll('.gch-log .hy-ai').length > n, n0, { timeout: 45000 }); await pg.waitForTimeout(400);
      const t = await pg.evaluate(() => { const a = [...document.querySelectorAll('.gch-log .hy-ai')].pop(), tb = a.querySelector('table.hy-t2'); return tb && [...tb.querySelectorAll('tbody tr')].map((tr, i) => { const l = tr.querySelector('a.hy-tgo'), s = tr.querySelector('th small.tl-sub'), ar = tr.querySelector('a.hy-area'), z = (l || tr).getBoundingClientRect(); return { i, n: (l || tr.querySelector('th') || tr).innerText.trim().split('\n')[0], h: l ? l.getAttribute('href') : '', ht: Math.round(z.height), why: s ? s.textContent.trim() : '', area: ar ? ar.getAttribute('href') : '' }; }); });
      if (!t) { const o = A.out || {}; /* 도구가 '이 지역에는 없다'고 답한 것만 자료 없음, 그 밖은 까닭을 모르는 표 없음 = 합격 아님 */ say(Object.assign(head, { v: miss.length ? '자료 못 받음' : o.ok && /없어요|0곳|0건/.test(o.head) || !o.ok && /^(empty|none|nodata)$/.test(o.why) ? '그 지역 자료 없음' : '표 없음', why: [o.ok ? o.head : 'why=' + o.why, miss[0]] })); return; }
      const gap = t.filter(x => !x.h && !x.why), K = t.filter(x => x.h), M = t.filter(x => !x.h && x.area), low = K.filter(x => x.ht < 24);
      const pick = [K[0], K[Math.floor(K.length / 2)], K[K.length - 1], !K.length || j.k === 'factory' ? M[0] : null].filter((x, i, a) => x && a.indexOf(x) === i);
      if (gap.length) say(Object.assign({ sub: 1 }, head, { v: '실패', why: [`이름도 까닭도 없는 줄 ${gap.length}`] })); if (low.length) say(Object.assign({ sub: 1 }, head, { v: '실패', why: ['누르는 곳이 낮음 ' + low[0].ht] }));
      if (!pick.length) { say(Object.assign(head, { v: '확인 불가(까닭만)', n: t[0].n, why: [t[0].why] })); return; }
      for (let q = 0; q < pick.length; q++) { const x = pick[q], mk = !x.h, r = Object.assign(q ? { sub: 1 } : {}, head, { at: `${x.i + 1}/${t.length}`, n: x.n, why: [] }), T = target(new URL(mk ? x.area : x.h, base + 'assistant/').href); r.h = decodeURIComponent((mk ? x.area : x.h).replace(/^.*?jangdaejang-calc|^\.\./, '')); er.length = 0;
        try {
          const a = pg.locator('.gch-log .hy-ai').last().locator('table.hy-t2 tbody tr').nth(x.i).locator(mk ? 'a.hy-area' : 'a.hy-tgo').first(); await a.scrollIntoViewIfNeeded(); await a.click({ timeout: 15000 }); await pg.waitForURL(u => !/\/assistant\/$/.test(u.pathname), { timeout: 20000 });
          const z = await arrive(pg, T, mk, gOf(T.g)); r.d = z.d; r.v = z.j.v; r.why = z.j.why.slice(); if (r.v === '실패' && miss.length) { r.v = '자료 못 받음'; r.why.push(miss.slice(0, 2).join(' · ')); } if (r.v === '실패') await shot(pg, `${head.sd}_${j.k}_${j.dv}_${x.i}`);
          await pg.goBack({ waitUntil: 'domcontentloaded' }); let bk = '?'; for (let i = 0; i < 20 && bk; i++) { await pg.waitForTimeout(300); bk = await pg.evaluate(s => { const m = [...document.querySelectorAll('.gch-log table.hy-t2 tbody th')].filter(y => y.innerText.trim().indexOf(s) === 0); if (!m.length) return '답 없음'; return m.some(y => { const c = y.getBoundingClientRect(); return c.bottom > 0 && c.top < innerHeight; }) ? '' : '보던 줄이 화면 밖'; }, x.n).catch(() => '읽는 중'); }
          if (bk) { r.why.push('돌아오기: ' + bk); r.v = '실패'; } if (er.length) { r.why.push('화면 오류 ' + er[0]); r.v = '실패'; }
        } catch (e) { r.v = '실패'; r.why.push(String(e.message).split('\n')[0].slice(0, 120)); say(r); return; }
        say(r); }
    } catch (e) { say(Object.assign(head, { v: '실패', why: [String(e.message).split('\n')[0].slice(0, 120)] })); } finally { await cx.close().catch(() => {}); }
  }
  /* ② 지번이 공개된 공장·창고 호실: 순위 맨 위에 잘 안 나와 공개 자료의 줄 주소를 바로 엶(표에서 누른 것이 아님 — 따로 적음) */
  async function direct(j) { const PL = require('../assets/place-link.js'), g = j.g, r = { sd: ix.sgg[g].name, k: '공장 호실(주소로 엶)', dv: j.dv, why: [] }, { cx, miss } = await ctx(j.dv);
    try { const D = await (await fetch(dataB + `comm/${g}.json`)).json(), m = {}; (((D.ind || {}).tr || {}).c || []).forEach(x => { if (/^\d+(-\d+)?$/.test(x[2] || '')) { const z = x[1] + '|' + x[2]; m[z] = (m[z] || 0) + 1; } });
      const S = Object.entries(m).sort((x, y) => y[1] - x[1]), z = j.last ? S[S.length - 1] : S[0], [d, jb] = z[0].split('|'), h = PL.linkOf({ k: 'indu', g, gu: ix.sgg[g].name, d, j: jb }).href, T = target(base + h); r.n = `공개 거래 ${z[1]}건`; r.h = decodeURIComponent(h);
      const pg = await cx.newPage(); await pg.goto(base + h, { waitUntil: 'domcontentloaded' }); const y = await arrive(pg, T, false, gOf(g)); r.d = y.d; r.v = y.j.v; r.why = y.j.why; if (r.v !== '실패' && y.d.tr !== Math.min(50, z[1])) { r.v = '실패'; r.why = [`거래 줄 ${y.d.tr} ≠ 공개 자료 ${z[1]}`]; } if (r.v === '실패' && miss.length) r.v = '자료 못 받음';
    } catch (e) { r.v = '실패'; r.why = [String(e.message).split('\n')[0]]; } finally { await cx.close().catch(() => {}); } say(r); }
  /* ③ 비서 밖 화면: 지역을 차례로 고른 뒤 보이는 단지·건물 이름이 모두 눌리는지, 종류마다 하나씩 눌러 상세로 가는지 */
  async function page(j) { const { cx, miss, er } = await ctx(j.dv), head = { sd: j.p, k: '화면', dv: j.dv };
    try { const pg = await cx.newPage(); await pg.goto(base + j.p, { waitUntil: 'domcontentloaded', timeout: 30000 }); await pg.waitForTimeout(3500);
      const N = NAMES, seen = new Map(); let acts = 0;
      const audit = async st => { const r = await pg.evaluate(NM => { const S = new Set(NM), o = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.textContent.trim(); if (t.length < 4 || t.length > 90) continue; const el = n.parentElement; if (!el || /^(SCRIPT|STYLE|OPTION|TEXTAREA)$/.test(el.tagName)) continue; const c = el.getBoundingClientRect(); if (!c.width || !c.height || getComputedStyle(el).visibility === 'hidden') continue;
          const ws = t.split(/[\s·,()|]+/); let hit = S.has(t.replace(/\s/g, '')) ? t.replace(/\s/g, '') : ''; for (let i = 0; i < ws.length && !hit; i++) for (let k = 1; k <= 3; k++) { const x = ws.slice(i, i + k).join(''); if (S.has(x)) { hit = x; break; } } if (!hit) continue;
          const a = el.closest('a[href],button,[role=button],[onclick],label,summary,[data-k],[data-i],[tabindex="0"]'), key = (el.tagName + '.' + String(el.className).split(' ')[0]) + ' < ' + (el.parentElement.id ? '#' + el.parentElement.id : el.parentElement.tagName + '.' + String(el.parentElement.className).split(' ')[0]); o.push({ hit, on: !!a, h: a && a.getAttribute('href') || '', tag: a ? a.tagName : '', key, h1: !!el.closest('h1,h2,.dhead,.djbar') }); } return o; }, N).catch(() => []); r.forEach(x => { const k = x.key + '|' + x.on; if (!seen.has(k)) seen.set(k, Object.assign({ c: 0, st }, x)); seen.get(k).c++; }); };
      await audit('처음');
      for (const want of [/^서울(특별시)?$/, /강남구/, /(대치동|역삼동)/]) { const did = await pg.evaluate(src => { const rx = new RegExp(src), vis = e => { const r = e.getBoundingClientRect(); return r.width > 20 && r.height > 10; }; for (const s of document.querySelectorAll('select')) { if (!vis(s) || s.disabled) continue; const o = [...s.options].find(x => rx.test(x.textContent.trim())); if (o && s.value !== o.value) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; } if (o) return 2; } const b = [...document.querySelectorAll('button,[role=tab]')].find(x => vis(x) && rx.test(x.textContent.trim())); if (b) { b.click(); return 3; } return 0; }, want.source).catch(() => 0); if (did) { acts++; await pg.waitForTimeout(3000); await audit('고른 뒤'); } }
      for (const s of await pg.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.getBoundingClientRect().height > 20 && /^(찾기|검색|조회|결과 보기|순위 보기|계산하기|비교하기|보기)$/.test(x.textContent.trim())).slice(0, 1).map(x => { x.click(); return x.textContent.trim(); })).catch(() => [])) { acts++; await pg.waitForTimeout(3500); await audit('단추 ' + s); }
      for (const w of ['단지별', '단지', '아파트', '오피스텔', '빌라', '상가', '최근 거래', '실거래', '목록', '목록으로 보기']) { if (acts > 9) break; const did = await pg.evaluate(t => { const x = [...document.querySelectorAll('main button,main [role=tab],main summary')].find(y => y.getBoundingClientRect().height > 20 && y.textContent.trim() === t && y.getAttribute('aria-selected') !== 'true' && y.getAttribute('aria-pressed') !== 'true'); if (!x) return 0; x.click(); return 1; }, w).catch(() => 0); if (did) { acts++; await pg.waitForTimeout(2200); await audit('단추 ' + w); } }
      const L1 = [...seen.values()], off = L1.filter(x => !x.on && !x.h1), links = L1.filter(x => x.on && x.h && !/^#|^javascript/.test(x.h));
      say(Object.assign({}, head, { v: off.length ? '안 눌리는 이름 있음' : L1.length ? '이름 모두 눌림' : '단지 이름 없음', n: `조작 ${acts}`, why: off.map(x => `${x.key} ${x.c}곳 예 ${x.hit}(${x.st})`).concat(er.slice(0, 1).map(e => '화면 오류 ' + e), miss.slice(0, 1)) }));
      for (const x of links.slice(0, 6)) { const u = new URL(x.h, base + j.p), T = target(u.href), r = Object.assign({ sub: 1 }, head, { at: x.key, n: x.hit, h: decodeURIComponent(u.pathname + u.search).replace('/jangdaejang-calc', '') }); if (u.origin !== new URL(base).origin) { say(Object.assign(r, { v: '바깥 주소' })); continue; }
        const p2 = await cx.newPage(); await p2.goto(u.href, { waitUntil: 'domcontentloaded' }).catch(() => {}); const z = await arrive(p2, T, false, gOf(T.g)); say(Object.assign(r, { v: z.j.v, why: z.j.why, d: z.d })); await p2.close(); }
      for (const x of L1.filter(y => y.on && !y.h && !y.h1).slice(0, 3)) say(Object.assign({ sub: 1 }, head, { v: '단추(주소 없음)', at: x.key, n: x.hit, why: [] }));
    } catch (e) { say(Object.assign(head, { v: '실패', why: [String(e.message).split('\n')[0].slice(0, 120)] })); } finally { await cx.close().catch(() => {}); } }

  let NAMES = []; const Q = [], DV = arg('dev', 'phone,pc'), KS = arg('kinds', Object.keys(KINDS).join(',')), sd0 = arg('sd', '제주'), dvs = i => (DV[0] === 'alt' ? [i % 2 ? 'pc' : 'phone'] : DV);
  if (MODE === 'pages') { const S = new Set(); for (const g of ['11680', '11650', '50110']) for (const f of ['price/', 'offi/']) { const d = await (await fetch(dataB + f + g + '.json')).json().catch(() => null); ((d || {}).units || []).forEach(u => { const n = String(Array.isArray(u) ? u[2] : u.n || '').replace(/\s/g, ''); if (n.length >= 4 && /[가-힣]/.test(n)) S.add(n); }); } NAMES = [...S];
    arg('pages', ['', 'stats/', 'rank/', 'rank/?sd=s00', 'brief/', 'alerts/', 'weekly/', 'dongne/', 'value/', 'buy/', 'buy/report/', 'switch/', 'switch/rent/', 'check/', 'comm/', 'villa/', 'villa/zone/', 'bunyang/', 'chungyak/', 'ask/', 'temp/', 'map/', 'all/', 'track/', 'retire/', 'plan/', 'oneroom/', 'jeonse/', 'community/', 'factors/', 'mine/', 'mine/?t=o', 'mine/?t=v', 'mine/?t=c', 'trades/?k=apt&g=11680&gu=%EA%B0%95%EB%82%A8%EA%B5%AC&d=%EB%8C%80%EC%B9%98%EB%8F%99', 'mine/?d=11680%7C%EB%8C%80%EC%B9%98%EB%8F%99%7C316%7C%EC%9D%80%EB%A7%88', 'jeonse/?k=a&g=11680'].join(',')).forEach((p, i) => dvs(i).forEach(dv => Q.push({ page: 1, p, dv }))); }
  else if (sd0[0] === 'sgg') { let i = 0; Object.keys(ix.sgg).sort().forEach(g => KS.forEach(k => dvs(i++ + (+g % 2)).forEach(dv => Q.push({ sd: ix.sgg[g].name, r: `${shortOf(ix.sgg[g].sido)} ${ix.sgg[g].name}`, k, dv })))); }
  else { (sd0[0] === 'all' ? ix.sido.map(s => s.short) : sd0).forEach(sd => KS.forEach((k, i) => dvs(i).forEach(dv => Q.push({ sd, k, dv }))));
    /* 전국 누르기에서 그래프가 비었던 곳(거래가 드문 동·코드 없는 구역)과 공장 호실은 기본 시험에 늘 함께 */
    if (sd0.join() === '제주' && KS.length === Object.keys(KINDS).length) DV.forEach(dv => { [['서울', 'building'], ['서울', 'land'], ['서울', 'redev'], ['세종', 'building'], ['세종', 'redev']].forEach(([sd, k]) => Q.push({ sd, k, dv })); ['28200', '11530'].forEach((g, i) => Q.push({ g, last: !!i, dv })); }); }
  Q.splice(0, +arg('skip', '0')[0] || 0); const total = Q.length;
  await Promise.all(Array.from({ length: +(process.env.NL_PAR || 6) }, async () => { while (Q.length && left() > 32000) { const j = Q.shift(); await (j.page ? page(j) : j.g ? direct(j) : ask(j)); } }));
  await b.close(); srv.close(); const G = gate(total, out);
  console.log(`이름 누르기: 계획 ${total} 가운데 ${total - G.miss} · 누른 횟수 ${out.filter(r => r.d).length} — ` + Object.keys(G.C).map(k => `${k} ${G.C[k]}`).join(' · ') + (G.miss ? ` · 못 돌린 것 ${G.miss}` : ''));
  process.exit(G.ok ? 0 : 1);
})().catch(e => { console.log('이름 누르기 화면 시험이 멈춤: ' + e.stack); process.exit(1); });
