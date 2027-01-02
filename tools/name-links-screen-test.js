/* 나열된 부동산 이름 누르기 — 실제 화면 시험(대표 2027-01-02 09:42 · engine #632 5번)
   실제 비서 화면 + 가짜 AI(도구 부르기만 대신함, 유료 호출 없음) + 실제 공개 자료. 표의 첫·가운데·끝 이름을 실제로 누르고, 도착한 화면이 '바로 그 부동산'인지(시·군·구 코드·동·지번을 주소와 화면 글 양쪽에서),
   거래 내역과 그래프가 정말 보이는지, 대장·토지 단추가 그 주소를 그대로 넘기는지, 돌아오면 보던 줄인지 확인
   node tools/name-links-screen-test.js [--mode=ask|detail|pages] [--sd=제주,서울|all|sgg] [--kinds=apt,shop] [--dev=phone,pc|alt] [--skip=N] [--sec=110]
     sd=all 시·도 전부 · sd=sgg 시·군·구 전부 · dev=alt 휴대폰·PC 번갈아 · mode=pages 비서 밖 화면(지역을 고른 뒤 이름이 눌리는지, 상세로 가는지)
   누른 뒤 화면에 적힌 값(최근 거래 날짜·금액, 거래 줄 수, 대표 전용, 준공, 최근 3개월·1년 가운데값)을 공개 원자료에서 따로 센 값과 견줌(대표 2027-01-02 13:44 전국 자동 검증 E 몫). 제품 계산 코드는 쓰지 않음.
     대상 = 통과 + 오류 + 누락(자료 없음) + 정부 비공개 + 확인 안 됨 — 다섯을 더해 대상과 다르면 합격 아님
   category-e2e-test.js 가 브라우저 있는 칸(e2e)에서 함께 실행 — 브라우저가 없으면 '건너뜀'(통과로 세지 않음)
   합격(종료 0) = 계획한 표를 모두 돌렸고 실패·자료 못 받음·까닭 모르는 '표 없음'이 하나도 없음. 지번이 가려져 잇지 못한 것은 '확인 불가'로 따로 세고 정상에 넣지 않음 */
'use strict';
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); } catch (e2) { chromium = null; } }
if (require.main === module && !process.argv.includes('--list') && (!chromium || !fs.existsSync(chromium.executablePath()))) { console.log('이름 누르기 화면 시험: 브라우저가 없어 건너뜀'); process.exit(0); }
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return (a ? a.slice(k.length + 3) : String(d)).split(',').filter(Boolean); };   // 값 안의 '=' (주소)에서 잘리지 않게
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
  if (P === '/trades/') return { p: 'trades', sec: 'main', k: q.get('k') || '', g: q.get('g'), d: q.get('d') || '', j: q.get('j') || '', n: q.get('n') || '' };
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
  /* 견줄 글: 상세 맨 위 칸(이름·지번·면적·준공·시세)과 매매(전월세 화면은 그 화면 표) 거래 줄 */
  if (/^(mine|jeonse)$/.test(T.p)) { const P = [...S.querySelectorAll('.panel')]; o.top = (P[0] ? P[0].innerText : '').replace(/\u2060/g, '').replace(/\s+/g, ' ').slice(0, 1500);
    const TB = [...S.querySelectorAll('table')].filter(t => /계약일/.test(t.innerText.slice(0, 40)) && /(거래금액|보증금)/.test((t.querySelector('thead') || t).textContent)), t0 = T.p === 'jeonse' ? TB[0] : TB.find(t => /거래금액/.test(t.querySelector('thead').textContent)); o.rows = t0 ? [...t0.querySelectorAll('tbody tr')].map(r => r.textContent.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim()) : null; }
  { const B = T.p === 'mine' && S.querySelector('#jrNow,#ofGap > div,#vlGap > div'), dl = B ? [...B.querySelectorAll('dl.jps-gap')] : []; o.gapBox = !!B; o.gapWait = !!B && !dl.length && !B.querySelector('.jps-note'); o.gaps = dl.map(x => { const r = {}; x.querySelectorAll('dt').forEach(t => { const v = t.nextElementSibling, b = v && v.querySelector('b'), m = v && v.querySelector('small'); const cl = e => (e ? e.textContent.replace(/[\u2060\u200b]/g, '').replace(/\s+/g, ' ').trim() : ''); r[cl(t)] = [cl(b), cl(m)]; }); return r; }); }
  const x = tx(A); o.few = [...A.querySelectorAll('.jps-note,#grTip,.cm-chart,#zchart')].map(tx).filter(s => /그릴 수 없어요|보여 드릴 값이 적/.test(s))[0] || '';
  o.no = (/.{0,20}(찾지 못했|정해지지 않았|불러오지 못했).{0,20}/.exec(x) || [''])[0];
  if (T.p === 'trades') o.loc = tx(document.getElementById('scope')); else if (T.p === 'zone') { const z = document.getElementById('zmain'); o.loc = z ? z.dataset.id || '' : ''; o.mk = /(따로 골라낼 수 없어요|하나로 확인하지 못했어요|특정할 수 없어요)/.test(x) ? 'why' : ''; o.al = [...S.querySelectorAll('a[href*="trades/?k="]')].filter(a => vis(a, 40, 20)).length; }
  else if (T.p === 'bunyang') { o.loc = (S.querySelector('a[href*="' + T.id + '"]') || {}).href || ''; o.nm = tx(document.getElementById('dName')); o.sch = /당첨자 발표/.test(x) && /입주자모집공고/.test(x); o.al = S.querySelectorAll('#dTr a').length; }
  else { o.loc = tx([...S.querySelectorAll('.dhead .loc')].find(e => vis(e, 30, 8))); o.h2 = tx([...S.querySelectorAll('.dhead h2')].find(e => vis(e, 20, 8))); const V = S.querySelector('.rf-v'); if (V) o.big = { k: tx(V.querySelector('.rf-k')), v: tx(V.querySelector('.rf-big b')) }; }
  /* 대장·토지 단추를 실제로 눌러 넘기는 주소만 읽음(화면은 옮기지 않음) */
  const b = document.getElementById('docGo'), a = b && (b.tagName === 'A' ? b : b.querySelector('a')); if (a && vis(a, 40, 20)) { try { sessionStorage.removeItem('jdj_parcel_q'); } catch (e) {} const st = ev => ev.preventDefault(); window.addEventListener('click', st, { once: true }); a.click(); try { o.doc = sessionStorage.getItem('jdj_parcel_q') || ''; sessionStorage.removeItem('jdj_parcel_q'); } catch (e) {} }
  return o;
}
const FEW = /그릴 수 없어요|보여 드릴 값이 적/;
/** 도착 판정(순수 함수 — 단위 시험 name-links-test 가 거짓 합격을 걸러내는지 확인). T 기대 대상 · d 화면 · gu 시·군·구 {sido,name} */
function judge(T, d, gu, masked) {
  const why = [], bad = s => { why.push(s); return { v: '실패', why }; }; if (!d) return bad('도착 화면을 읽지 못함'); if (!d.on) return bad('상세 칸이 보이지 않음');
  const D = target('http://x' + encodeURI(d.u).replace(/\|/g, '%7C'));
  if (T.p === 'zone') { if (D.id !== T.id || d.loc !== T.id) return bad('다른 구역: ' + d.loc); if (d.tr && d.g) return { v: '정상', why }; if (d.tr && FEW.test(d.few)) return { v: '거래 적어 그래프 없음', why: [d.few] }; if (d.mk === 'why') return { v: '확인 불가(구역 안 거래)', why: d.al ? [] : ['동네 거래 길 없음'] }; return bad(`거래 ${d.tr}·그래프 ${d.g} ${d.no}`); }
  if (T.p === 'bunyang') return D.id === T.id && d.loc.indexOf(T.id) > 0 && d.sch && d.nm ? { v: '공고 상세(거래 전)', why: d.al ? [] : ['동네 거래 길 없음'] } : bad('다른 공고이거나 일정이 안 보임');
  if (!/^(mine|jeonse|trades)$/.test(T.p)) return bad('상세 화면이 아님: ' + T.p);
  if (D.p !== T.p || D.g !== T.g || nj(D.d) !== nj(T.d) || nj(D.j) !== nj(T.j)) return bad('주소가 다른 곳: ' + d.u.slice(0, 80));
  if (T.b && D.b !== T.b) return bad(`면적이 다름: ${T.b} → ${D.b}`); if ((T.k || '') !== (D.k || '') || T.sec !== D.sec) return bad('건물 종류가 다름');
  const nm = nj(T.n).replace(/\((산)?\d+(-\d+)?\)$/, '').replace(/^산?\d+(-\d+)?$/, '');   // 국토교통부가 이름 뒤나 이름 대신 붙인 '(지번)'은 화면이 지번 줄로 보여 줌 — 지번은 아래에서 따로 대조
  if (nm && T.p !== 'trades' && nj(d.h2).indexOf(nm) < 0) return bad(`이름이 다름: ${T.n} → ${d.h2}`);
  const L = d.loc, tk = L.split(/\s+/);
  if (T.p === 'trades') { if (!masked && !T.j && !T.n) return bad('지역 목록으로 감'); const ds = L.split(' · ')[0]; if (T.j ? nj(ds) !== nj(T.d + T.j) : ds !== T.d && !(ds.split(' ')[0] === T.d.split(' ')[0] || ds.indexOf(T.d) === 0)) return bad('다른 동·지번: ' + L.slice(0, 50)); }
  else { if (!gu) return bad('시·군·구 이름표에 없는 코드 ' + T.g); const at = tk.indexOf(gu.sido); if (at < 0 || L.indexOf(`${gu.sido} ${gu.name} ${T.d}`) < 0) return bad('화면의 지역·동이 다름: ' + L.slice(0, 60)); if (T.j && !/^#/.test(T.j) && !new RegExp('(^|\\s)' + T.j.replace(/[-\s]/g, m => (m === '-' ? '-' : '\\s*')) + '(?![\\d-])').test(L.slice(L.indexOf(T.d) + T.d.length))) return bad('화면의 지번이 다름: ' + L.slice(0, 60)); }
  if (d.no) return bad(d.no);
  if (!d.tr) return bad('거래 내역이 안 보임'); if (!d.g && !FEW.test(d.few || '')) return bad('그래프가 안 보임');
  /* '거래가 적어 못 그림'이라면서 거래가 있는 달이 셋 이상이면 거짓 까닭 */
  if (!d.g && new Set((d.rows || []).map(x => (/(\d{2,4})\.(\d{1,2})\.\d/.exec(x) || []).slice(1).join()).filter(Boolean)).size > 2) return bad('거래가 여러 달 있는데 그래프가 없음');
  if (masked) return { v: '확인 불가(가린 지번 → 동네 거래)', why };
  const jo = /^(산\s*)?\d+(-\d+)?$/.test(T.j || '');   /* 블록·롯트 번호(BL-113-11)는 대장 주소가 아니라 단추가 없어도 맞음 */ if (jo && gu) { const w = `${gu.sido === '세종특별자치시' ? '' : gu.sido + ' '}${gu.name} ${T.d} ${T.j}`; if (d.doc == null) return bad('대장·토지 단추가 없음'); if (nj(d.doc) !== nj(w)) return bad(`대장 주소가 다름: ${d.doc}`); }
  return d.g ? { v: '정상', why } : { v: '거래 적어 그래프 없음', why: [d.few.slice(0, 70)] };
}
/** 마지막 판정: 계획한 표(ids)마다 결과가 꼭 하나 있고, 모든 결과가 아래 목록에 있는 말이어야 합격. 모르는 말·계획에 없는 결과·겹친 결과는 합격이 아님.
    OKV 가운데 '정상' 말고는 합격 숫자로 세지 않고 따로 적음 */
const OKV = new Set(['정상', '이름 모두 눌림', '거래 적어 그래프 없음', '공고 상세(거래 전)', '확인 불가(가린 지번 → 동네 거래)', '확인 불가(구역 안 거래)', '확인 불가(까닭만)', '확인 불가(거래 없음)', '그 지역 자료 없음']);
function gate(ids, out) { const C = {}, H = new Map(ids.map(x => [x, 0])); let odd = 0; out.forEach(r => { C[r.v] = (C[r.v] || 0) + 1; if (!H.has(r.id)) odd++; else if (!r.sub) H.set(r.id, H.get(r.id) + 1); }); const n = [...H.values()], miss = ids.length - n.filter(x => x > 0).length, dup = n.filter(x => x > 1).length, bad = out.filter(r => !OKV.has(r.v)).length; return { C, miss, odd, dup, bad, ok: ids.length > 0 && !miss && !odd && !dup && !bad && H.size === ids.length && (C['정상'] || 0) > 0 }; }
/* ---------- 값 대조(E): 공개 원자료에서 제품 코드 없이 따로 셈 ---------- */
const d8 = x => String(x == null ? '' : x).replace(/\D/g, '').slice(0, 8), jn = x => String(x == null ? '' : x).trim().replace(/^0+(?=\d)/, '').replace(/-0*$/, ''), mid = a => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : null; };
/** '35억 5,000만원'·'9,500만원'·'1억원' → 만원(없으면 null) */
const won = s => { const m = /(?:(\d[\d,]*)억)?\s*(?:(\d[\d,]*)만)?\s*원?/.exec(String(s).replace(/^\s+/, '')); return m && (m[1] || m[2]) ? (m[1] ? +m[1].replace(/,/g, '') * 10000 : 0) + (m[2] ? +m[2].replace(/,/g, '') : 0) : null; };
const before = (d, mo) => { const y = +d.slice(0, 4), m = +d.slice(4, 6) - 1, q = +d.slice(6), eom = new Date(Date.UTC(y, m + 1, 0)).getUTCDate() === q, a = new Date(Date.UTC(y, m - mo, 1)), L = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 0)).getUTCDate(); a.setUTCDate((eom ? L : Math.min(q, L)) + 1); return a.toISOString().slice(0, 10).replace(/-/g, ''); };
/** 기대값: J(경로) = 공개 JSON 읽기 → { deals [[날짜, 전용, 금액, 직거래, 월세]] 최신순, last 구 마지막 계약일, by, area } | null(자료 없음) */
async function oracle(T, J) {
  const g = T.g; let deals = [], last = '', by = null, area = null, n = null; const up = d => { d = d8(d); if (d > last) last = d; };
  if (T.p === 'mine' && T.sec === '#res') { const P = await J('price/' + g), R = await J('price_recent/' + g); if (!P) return null; const ms = P.months || [], end = m => { const y = +m.slice(0, 4), q = +m.slice(4, 6); return m + String(new Date(Date.UTC(y, q, 0)).getUTCDate()).padStart(2, '0'); }, cut = [P.hist && P.hist.to, ms[ms.length - 1]].filter(Boolean).map(m => end(String(m))).sort().pop(), cut2 = R && R.to ? [cut, end(String(R.to))].sort().pop() : cut;
    P.units.forEach(u => (u[11] || []).slice(0, 1).forEach(t => up(t[0]))); if (R && R.last) up(R.last); { const E = R && /^\d{8}$/.test(String(R.E || '')) ? String(R.E) : cut2; if (E && last < before(E, 3)) last = E; }   /* 석 달 넘게 거래가 없던 시·군·구는 전국 끝 날부터 */ const u = P.units.find(x => x[1] === T.d && x[2] === T.n && String(x[8] || '') === T.j && x[3] === T.b); if (!u) return null;
    const A = ((R && R.u && R.u[[u[1], u[8] == null ? '' : u[8], u[2]].join('|')]) || []).filter(t => Array.isArray(t) && t[6] !== 1 && t[5] === u[3] && d8(t[0]) > cut2); deals = A.concat(u[11] || []).map(t => [d8(t[0]), +t[1], +t[3]]); by = u[9] && u[9].by || null; area = u[4]; }
  else if (T.p === 'mine' && T.sec === '#ofRes') { const P = await J('offi/' + g); if (!P) return null; P.units.forEach(u => (u.t || []).forEach(t => up(t[0]))); const u = P.units.find(x => x.d === T.d && (jn(x.j) === jn(T.j) || '#' + x.n === T.j)); if (!u) return null; deals = (u.t || []).map(t => [d8(t[0]), +t[1], +t[3]]); by = u.by; area = u.a; n = deals.length; }
  else if (T.p === 'mine' && T.sec === '#vlRes') { const H = await J('villa/h/' + g), P = await J('villa/' + g); const b = P && (P.b || []).find(x => x.d === T.d && jn(x.j) === jn(T.j) && (x.n || '') === (T.n || '')); if (!b) return null; const ta = H && H.ta; if (ta) for (const k in ta) ta[k].forEach(t => up(t[0])); const L = ta && ta[[b.d, b.j, b.n || ''].join('|')]; deals = L ? L.map(t => [d8(t[0]), +t[1], +t[3]]) : (b.tr || []).map(t => [d8(t[0]), +t[2], +t[1]]); by = b.y; n = L ? deals.length : null; }
  else if (T.p === 'mine' && T.sec === '#cmRes') { const P = await J('comm/' + g); const u = P && (P.units || []).find(x => x.d === T.d && x.j === T.j); if (!u) return null; P.units.forEach(x => (x.t || []).forEach(t => up(t[0]))); deals = (u.t || []).map(t => [d8(t[0]), +t[1], +t[3]]); by = u.by; area = u.a; }
  else if (T.p === 'jeonse') { const P = await J('rent/' + ({ a: '', v: 'v/', o: 'o/' })[T.k] + g); const u = P && (P.units || []).find(x => x[0] === T.d && String(x[3]) === T.j && x[1] === T.n && (!T.b || x[2] === T.b)); if (!u) return null; (P.units || []).forEach(x => (x[10] || []).slice(0, 1).forEach(t => up(t[0]))); deals = (u[10] || []).map(t => [d8(t[0]), +t[1], +t[3], 0, +t[4] || 0]); }
  else return undefined;
  deals = deals.filter(t => t[0].length === 8 && (t[2] > 0 || t[4] > 0)).sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0)); const X = { deals, last, by, area, n }, GO = (() => { try { return require('./gap-own.js'); } catch (e) { return null; } })(); if (GO && T.p === 'mine') { if (T.sec === '#res') X.end = last; X.want = await GO.want(T, J, X); } return X;
}
/* 매매-전세 차이·전세가율·수익률: 면적대마다 화면의 값 ↔ 따로 센 정답(tools/gap-own.js). 못 내는 값은 화면에도 숫자가 없어야 통과 */
function gaps(d, W) {
  const I = ['매매-전세 차이', '전세가율', '월세 수익률'], out = [], all = (v, w) => I.forEach(k => out.push([k, v, w])); if (!d.gapBox) { all('확인 안 됨', '이 판 화면에 칸이 없음'); return out; } if (d.gapWait) { all('확인 안 됨', '칸이 채워지지 않음'); return out; }
  const S = d.gaps || []; if (S.length !== W.bands.length) { all('오류', `면적대 수 화면 ${S.length} ↔ 정답 ${W.bands.length}`); return out; } if (!S.length) { all('누락', W.why ? '지번이 가려져 계산하지 않음(화면도 까닭만)' : '최근 1년 매매·신규 전월세가 없음(화면도 숫자 없음)'); return out; }
  for (const b of W.bands) { const s = S.find(x => (x[I[0]] || [])[1] && x[I[0]][1].indexOf(b.band + ' ') === 0); if (!s) { I.forEach(k => out.push([k, '오류', '화면에 ' + b.band + ' 줄이 없음'])); continue; }
    /* 값만이 아니라 부호·단위·기간·건수·면적·바탕 값까지 모두 같은지: 화면 글에서 읽은 것 ↔ 정답 */
    const t = (k, i) => (s[k] || ['', ''])[i || 0], g = b.g, y = b.y, one = x => Math.round(x * 10) / 10, W3 = x => (/^(?:\d[\d,]*억(?: \d[\d,]*만)?|\d[\d,]*만)원$/.test(x) ? won(x) : x === '0원' ? 0 : null);
    const gapV = x => { const m = /^전세가 (.+) 더 높음$/.exec(x), v = W3(m ? m[1] : x); return v == null ? null : m ? -v : v; }, pct = (x, rx) => { const m = rx.exec(x); return m ? +m[1] : null; };
    const per = (x, a) => { const m = /(최근 3개월|최근 1년)\((\d{4})\.(\d\d)\.(\d\d)~(?:(\d{4})\.)?(\d\d)\.(\d\d) 계약\)/.exec(x); return !!m && m[1] === (a[0] === 3 ? '최근 3개월' : '최근 1년') && m[2] + m[3] + m[4] === a[a.length - 2] && (m[5] || m[2]) + m[6] + m[7] === a[a.length - 1]; };
    const A1 = '(?:, 전용 ([\\d.]+)㎡)?', G = new RegExp('매매 가운데값 ([^(]+)\\((\\d+)건' + A1 + '\\) · 신규 전세 가운데값 ([^(]+)\\((\\d+)건' + A1 + '\\)').exec(t(I[0], 1)), Y = new RegExp('신규 월세 (\\d+)건\\(보증금 ([^·]+) · 월 ([\\d.,]+)만원' + A1 + '\\), 매매 (\\d+)건 가운데값 (.+?) 기준').exec(t(I[2], 1));
    const bg = !!g && per(t(I[0], 1), g) && !!G && W3(G[1]) === g[5] && +G[2] === g[1] && +G[3] === one(g[7]) && W3(G[4]) === g[6] && +G[5] === g[2] && +G[6] === one(g[8]), dz = x => (x === '0만원' || x === '0원' ? 0 : W3(x));
    const by = !!y && per(t(I[2], 1), y) && !!Y && +Y[1] === y[2] && dz(Y[2]) === y[5] && +Y[3].replace(/,/g, '') === y[6] && +Y[4] === one(y[7]) && +Y[5] === y[1] && W3(Y[6]) === y[4];
    const c = (k, no, ok, w) => out.push([k, no ? (t(k) ? '오류' : '누락') : ok ? '통과' : '오류', no ? (t(k) ? '낼 수 없는 값인데 숫자가 있음' : '같은 기간·면적의 거래가 없음(화면도 숫자 없음)') : ok ? '' : w]);
    c(I[0], !g, g && gapV(t(I[0])) === g[3] && bg, `${b.band} 화면 ${t(I[0])} · ${t(I[0], 1)} ↔ 정답 ${JSON.stringify(g)}`); c(I[1], !g, g && pct(t(I[1]), /^(\d+)%$/) === Math.round(g[4] * 100) && bg, `${b.band} 화면 ${t(I[1])} ↔ 정답 ${g && g[4]}`);
    c(I[2], !y, y && (v => v != null && Math.abs(v - y[3] * 100) < 0.051)(pct(t(I[2]), /^연 (\d+(?:\.\d)?)%$/)) && by, `${b.band} 화면 ${t(I[2])} · ${t(I[2], 1)} ↔ 정답 ${JSON.stringify(y)}`); }
  return out;
}
/** 화면 글 ↔ 기대값 → [[항목, 통과|오류|누락|확인 안 됨, 까닭]] */
function values(T, d, X) {
  const out = [], add = (k, v, w) => out.push([k, v, w || '']); if (X === undefined) return out; if (X === null) { add('원자료에서 찾기', '누락', '공개 원자료에 그 건물이 없음'); return out; }
  const top = String(d.top || ''), R = d.rows, M = R && R[0] ? /(\d{2,4})\.(\d{1,2})\.(\d{1,2})/.exec(R[0]) : null, D0 = X.deals[0];
  /* 전월세 화면의 첫 표는 전세·월세를 함께 보여 줌 — 같은 규칙으로 견줌 */
  if (!D0) add('최근 거래', R && R.length ? '오류' : '누락', '원자료에 거래 없음'); else if (!M) add('최근 거래', '확인 안 됨', '화면 표에서 날짜를 못 읽음');
  else { const dt = (M[1].length === 2 ? '20' + M[1] : M[1]) + M[2].padStart(2, '0') + M[3].padStart(2, '0'), same = X.deals.filter(t => t[0] === D0[0]), amts = (R[0].slice(M.index + M[0].length).match(/(?:\d[\d,]*억(?:\s*\d[\d,]*만)?|\d[\d,]*만)\s*원?/g) || []).map(won), ok = dt === D0[0] && same.some(t => amts.indexOf(t[2]) >= 0 || (t[2] === 0 && t[4] > 0 && amts.indexOf(t[4]) >= 0)); add('최근 거래', ok ? '통과' : '오류', ok ? '' : `화면 ${dt} ${amts.join('/')} ↔ 원자료 ${D0[0]} ${same.map(t => t[2] + (t[4] ? '/' + t[4] : '')).join(',')}`); }
  if (R && X.n != null) add('거래 건수', R.length === X.n ? '통과' : '오류', R.length === X.n ? '' : `화면 ${R.length} ↔ 원자료 ${X.n}`);
  if (X.by) add('준공연도', top.indexOf(X.by + '년') >= 0 ? '통과' : /\d{4}년 준공/.test(top) ? '오류' : '누락', top.indexOf(X.by + '년') >= 0 ? '' : `원자료 ${X.by}`);
  if (X.area && T.sec !== '#res') { const m = /대표 전용 ([\d.]+)㎡/.exec(top); add('대표 전용면적', !m ? '누락' : +m[1] === +X.area ? '통과' : '오류', m && +m[1] !== +X.area ? `화면 ${m[1]} ↔ 원자료 ${X.area}` : ''); }
  /* 시세: 아파트 = 기간 안 실제 거래의 가운데값(기간·건수까지), 그 밖은 면적당 값으로 낸 어림이므로 '추정·환산·기준'을 밝히는지 */
  if (T.p === 'mine' && T.sec === '#res') { const w = mo => { const f = before(X.last, mo); return X.deals.filter(t => t[0] >= f && t[0] <= X.last); }, a3 = w(3), a = a3.length >= 5 ? a3 : w(12), B = d.big || {}, m0 = /(최근 3개월|최근 1년)\(([\d.~]+) 계약\) ([\d,]+)건 가운데값/.exec(B.k || ''), m = m0 && [m0[0], m0[1], m0[3], B.v, m0[1] === (a === a3 ? '최근 3개월' : '최근 1년')];
    if (!a.length) add('시세(실거래 가운데값)', m ? '오류' : '통과', m ? '1년 안 거래가 없는데 값이 있음' : ''); else if (!m) add('시세(실거래 가운데값)', '확인 안 됨', '맨 위 칸에서 못 읽음'); else { const ok = m[4] && +m[2].replace(/,/g, '') === a.length && won(m[3]) === Math.round(mid(a.map(t => t[2]))); add('시세(실거래 가운데값)', ok ? '통과' : '오류', ok ? '' : `화면 ${m[1]} ${m[2]}건 ${m[3]} ↔ 원자료 ${a.length}건 ${mid(a.map(t => t[2]))}`); } }
  else if (T.p === 'mine') { const has = /(최근 시세|마지막 시세|환산)/.test(top), none = /(최근 시세|마지막 시세) \(전용 [\d.]+㎡\) (거래 없음|확인 불가)|환산 확인 불가/.test(top); add('추정 시세 구분', !has || none ? '누락' : /(추정|어림)/.test(top) ? '통과' : '오류', has && !/(추정|어림)/.test(top) ? '면적당 값으로 낸 시세인데 추정이라고 적지 않음' : ''); }
  if (X.want) gaps(d, X.want).forEach(x => add(x[0], x[1], x[2]));
  return out;
}
module.exports = { gaps, oracle, values, won, target, look, judge, gate };
if (require.main !== module) return;

const SV = require('./e2e/server'), L = require('./e2e/lib'), SEC = +arg('sec', '140')[0], T0 = Date.now(), left = () => SEC * 1000 - (Date.now() - T0), MODE = arg('mode', 'ask')[0], LIVE = process.env.NL_BASE || '', STAGE = LIVE ? 'now' : 'fixed';   // NL_BASE = 지금 공개된 사이트 주소(읽기만)
const SIDO = [['s00','서울특별시','서울'],['s01','부산광역시','부산'],['s02','대구광역시','대구'],['s03','인천광역시','인천'],['s04','전남광주통합특별시','전남광주'],['s05','대전광역시','대전'],['s06','울산광역시','울산'],['s07','세종특별자치시','세종'],['s08','경기도','경기'],['s09','강원특별자치도','강원'],['s10','충청북도','충북'],['s11','충청남도','충남'],['s12','전북특별자치도','전북'],['s13','경상북도','경북'],['s14','경상남도','경남'],['s15','제주특별자치도','제주']];   // 공개 index.json 의 시·도 번호·이름·줄임말
const LIST = process.argv.includes('--list');   // 계획만 적고 끝(브라우저·통신 없이 단위 시험에서 확인)
(async () => {
  const srv = LIVE || LIST ? null : await SV.start(0), base = LIVE || `http://127.0.0.1:${srv ? srv.address().port : 0}${L.SITE}`, dataB = base.replace('/jangdaejang-calc/', '/jangdaejang-data/') + 'data/', b = LIST ? null : await chromium.launch(), TX = new Map(), out = [];
  const NM0 = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'sgg-names.json'), 'utf8')), ix = LIST ? { sgg: {}, sido: SIDO.map(x => ({ id: x[0], name: x[1], short: x[2] })) } : await (await fetch(dataB + 'index.json')).json(), NMS = new Map(NM0.map(x => [x[0], { sido: x[1], name: x[2] }])), gOf = g => NMS.get(String(g)),   // 공식 256곳(공개 이름표에서 빠진 영양군·옹진군까지)
     shortOf = s => (ix.sido.find(x => x.name === s) || {}).short;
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
  const JC = new Map(), JP = p => { if (!JC.has(p)) { if (JC.size > 40) JC.delete(JC.keys().next().value); JC.set(p, fetch(dataB + p + '.json').then(r => (r.status === 404 ? null : r.ok ? r.json() : Promise.reject(new Error(p + ' ' + r.status))))); } return JC.get(p); }, VT = new Map();
  /* 공통 결과 모양(전국 자동 검증 E 몫): type·deal·sido·sgg·check(휴대폰·PC 를 이름으로 나눔)·stage 마다 target = pass + error + missing + masked + unknown */
  const KEY = { 통과: 'pass', 오류: 'error', 누락: 'missing', '정부 비공개': 'masked', '확인 안 됨': 'unknown' }, tyOf = T => (T.p === 'jeonse' ? [({ a: 'apt', v: 'villa', o: 'offi' })[T.k], 'jeonse'] : [({ '#res': 'apt', '#ofRes': 'offi', '#vlRes': 'villa', '#cmRes': 'shop' })[T.sec] || T.p, 'sale']);
  const vput = (ty, g, dv, item, v, w) => { const q = gOf(g) || {}, k = [ty[0], ty[1], g, dv + '·' + item].join('|'); let o = VT.get(k); if (!o) VT.set(k, o = { type: ty[0], deal: ty[1], sido: q.sido || '', sgg: String(g || ''), check: (dv === 'pc' ? 'PC' : '휴대폰') + '·' + item, stage: STAGE, target: 0, pass: 0, error: 0, missing: 0, masked: 0, unknown: 0, why: {} }); o.target++; o[KEY[v]]++; if (v !== '통과' && w) o.why[w] = (o.why[w] || 0) + 1; };
  const check = async (T, d, head) => { let X; try { X = await oracle(T, JP); } catch (e) { vput(tyOf(T), T.g, head.dv, '원자료 받기', '확인 안 됨', '원자료를 못 받음'); return; } for (const [k, v, w] of values(T, d, X)) { vput(tyOf(T), T.g, head.dv, k, v, v === '오류' ? k + ' 다름' : w); if (v === '오류') console.log(`값 다름 | ${head.sd} ${head.dv} ${head.h} | ${tyOf(T).join(' ')} ${k} | ${w}`); } };
  const say = r => { r.why = (r.why || []).filter(Boolean); out.push(r); console.log([r.v, `${r.sd} ${r.k} ${r.dv}${r.at ? ' ' + r.at : ''}`, r.n || '', r.d ? `거래 ${r.d.tr}·그래프 ${r.d.g}` : '', r.h || '', r.why.join(' / ')].join(' | ')); };
  const arrive = async (pg, T, masked, gu) => { let d = null, j = null; for (let i = 0; i < 60; i++) { await pg.waitForTimeout(i < 5 ? 200 : 400); d = await pg.evaluate(look, T).catch(() => null); j = judge(T, d, gu, masked); if (d && j.v !== '실패' && !(d.gapWait && i < 45)) break; } return { d, j }; };

  let ZI = null; const zonesIn = async g => { ZI = ZI || JP('redev/zone/index'); const z = await ZI, q = gOf(g); if (!z || !(z.n > 0)) return 1; const s = JSON.stringify(z.z); return s.indexOf('"' + g) >= 0 || s.indexOf(q.name.split(' ').pop()) >= 0 ? 1 : 0; };   // 구역 목록을 받았고 그 시·군·구가 한 번도 안 나올 때만 0
  /* ① 비서에게 물어 나온 표 */
  async function ask(j) {
    const A = { call: KINDS[j.k][0](j.r || j.sd) }, { cx, miss, er } = await ctx(j.dv, A), head = { id: j.id, sd: j.r || j.sd, k: j.k, dv: j.dv };
    try {
      const pg = await cx.newPage(); await pg.goto(base + 'assistant/', { waitUntil: 'domcontentloaded', timeout: 30000 }); await pg.waitForSelector('#gcIn', { timeout: 30000 }); await pg.waitForTimeout(900);
      const n0 = await pg.evaluate(() => document.querySelectorAll('.gch-log .hy-ai').length); await pg.fill('#gcIn', `${head.sd}에서 ${KINDS[j.k][1]}`); await pg.press('#gcIn', 'Enter');
      await pg.waitForFunction(n => document.querySelectorAll('.gch-log .hy-ai').length > n, n0, { timeout: 45000 }); await pg.waitForTimeout(400);
      const t = await pg.evaluate(() => { const a = [...document.querySelectorAll('.gch-log .hy-ai')].pop(), tb = a.querySelector('table.hy-t2'); return tb && [...tb.querySelectorAll('tbody tr')].map((tr, i) => { const l = tr.querySelector('a.hy-tgo'), s = tr.querySelector('th small.tl-sub'), ar = tr.querySelector('a.hy-area'), z = (l || tr).getBoundingClientRect(); return { i, n: (l || tr.querySelector('th') || tr).innerText.trim().split('\n')[0], h: l ? l.getAttribute('href') : '', ht: Math.round(z.height), why: s ? s.textContent.trim() : '', area: ar ? ar.getAttribute('href') : '' }; }); });
      if (!t) { const o = A.out || {}; if (j.rg && j.k === 'redev' && o.why === 'nomatch' && !(await zonesIn(j.rg))) { say(Object.assign(head, { v: '그 지역 자료 없음', why: ['공개 구역 목록에 0곳'] })); return; } /* 도구가 '이 지역에는 없다'고 답한 것만 자료 없음, 그 밖은 까닭을 모르는 표 없음 = 합격 아님 */ say(Object.assign(head, { v: miss.length ? '자료 못 받음' : o.ok && /없어요|0곳|0건/.test(o.head) || !o.ok && /^(empty|none|nodata)$/.test(o.why) ? '그 지역 자료 없음' : '표 없음', why: [o.ok ? o.head : 'why=' + o.why, miss[0]] })); return; }
      const gap = t.filter(x => !x.h && !x.why), K = t.filter(x => x.h), M = t.filter(x => !x.h && x.area), low = K.filter(x => x.ht < 24);
      const pick = [K[0], K[Math.floor(K.length / 2)], K[K.length - 1], !K.length || j.k === 'factory' ? M[0] : null].filter((x, i, a) => x && a.indexOf(x) === i);
      if (gap.length) say(Object.assign({ sub: 1 }, head, { v: '실패', why: [`이름도 까닭도 없는 줄 ${gap.length}`] })); if (low.length) say(Object.assign({ sub: 1 }, head, { v: '실패', why: ['누르는 곳이 낮음 ' + low[0].ht] }));
      if (!pick.length) { say(Object.assign(head, { v: '확인 불가(까닭만)', n: t[0].n, why: [t[0].why] })); return; }
      for (let q = 0; q < pick.length; q++) { const x = pick[q], mk = !x.h, r = Object.assign(q ? { sub: 1 } : {}, head, { at: `${x.i + 1}/${t.length}`, n: x.n, why: [] }), T = target(new URL(mk ? x.area : x.h, base + 'assistant/').href); r.h = decodeURIComponent((mk ? x.area : x.h).replace(/^.*?jangdaejang-calc|^\.\./, '')); er.length = 0;
        try {
          const a = pg.locator('.gch-log .hy-ai').last().locator('table.hy-t2 tbody tr').nth(x.i).locator(mk ? 'a.hy-area' : 'a.hy-tgo').first(); await a.scrollIntoViewIfNeeded(); await a.click({ timeout: 15000 }); await pg.waitForURL(u => !/\/assistant\/$/.test(u.pathname), { timeout: 30000, waitUntil: 'commit' });
          const z = await arrive(pg, T, mk, gOf(T.g)); r.d = z.d; r.v = z.j.v; r.why = z.j.why.slice(); if (r.v === '실패' && miss.length) { r.v = '자료 못 받음'; r.why.push(miss.slice(0, 2).join(' · ')); } if (r.v === '실패') await shot(pg, `${head.sd}_${j.k}_${j.dv}_${x.i}`);
          if (!mk && r.v !== '실패' && z.d) await check(T, z.d, r); if (/^(mine|jeonse)$/.test(T.p) && !mk) vput(tyOf(T), T.g, j.dv, '눌러서 그 부동산 상세로', r.v === '실패' ? '오류' : r.v === '자료 못 받음' ? '확인 안 됨' : '통과', r.why[0] ? String(r.why[0]).slice(0, 24) : ''); else if (mk) vput([{ house: 'house', building: 'bldg', factory: 'indu', land: 'land' }[j.k] || 'shop', 'sale'], T.g, j.dv, '눌러서 그 부동산 상세로', '정부 비공개', '지번이 가려짐');
          await pg.goBack({ waitUntil: 'domcontentloaded' }); let bk = '?'; for (let i = 0; i < 20 && bk; i++) { await pg.waitForTimeout(300); bk = await pg.evaluate(s => { const m = [...document.querySelectorAll('.gch-log table.hy-t2 tbody th')].filter(y => y.innerText.trim().indexOf(s) === 0); if (!m.length) return '답 없음'; return m.some(y => { const c = y.getBoundingClientRect(); return c.bottom > 0 && c.top < innerHeight; }) ? '' : '보던 줄이 화면 밖'; }, x.n).catch(() => '읽는 중'); }
          if (bk) { r.why.push('돌아오기: ' + bk); r.v = '실패'; } if (er.length) { r.why.push('화면 오류 ' + er[0]); r.v = '실패'; }
        } catch (e) { r.v = '실패'; r.why.push(String(e.message).split('\n')[0].slice(0, 120)); say(r); return; }
        say(r); }
    } catch (e) { say(Object.assign(head, { v: '실패', why: [String(e.message).split('\n')[0].slice(0, 120)] })); } finally { await cx.close().catch(() => {}); }
  }
  /* ② 지번이 공개된 공장·창고 호실: 순위 맨 위에 잘 안 나와 공개 자료의 줄 주소를 바로 엶(표에서 누른 것이 아님 — 따로 적음) */
  async function direct(j) { const PL = require('../assets/place-link.js'), g = j.g, r = { id: j.id, sd: ix.sgg[g].name, k: '공장 호실(주소로 엶)', dv: j.dv, why: [] }, { cx, miss } = await ctx(j.dv);
    try { const D = await (await fetch(dataB + `comm/${g}.json`)).json(), m = {}; (((D.ind || {}).tr || {}).c || []).forEach(x => { if (/^\d+(-\d+)?$/.test(x[2] || '')) { const z = x[1] + '|' + x[2]; m[z] = (m[z] || 0) + 1; } });
      const S = Object.entries(m).sort((x, y) => y[1] - x[1]), z = j.last ? S[S.length - 1] : S[0], [d, jb] = z[0].split('|'), h = PL.linkOf({ k: 'indu', g, gu: ix.sgg[g].name, d, j: jb }).href, T = target(base + h); r.n = `공개 거래 ${z[1]}건`; r.h = decodeURIComponent(h);
      const pg = await cx.newPage(); await pg.goto(base + h, { waitUntil: 'domcontentloaded' }); const y = await arrive(pg, T, false, gOf(g)); r.d = y.d; r.v = y.j.v; r.why = y.j.why; if (r.v !== '실패' && y.d.tr !== Math.min(50, z[1])) { r.v = '실패'; r.why = [`거래 줄 ${y.d.tr} ≠ 공개 자료 ${z[1]}`]; } if (r.v === '실패' && miss.length) r.v = '자료 못 받음';
    } catch (e) { r.v = '실패'; r.why = [String(e.message).split('\n')[0]]; } finally { await cx.close().catch(() => {}); } say(r); }
  /* ②-2 시·군·구 × 종류마다 공개 원자료의 건물을 골라(거래 많은 순 맨 앞·가운데·맨 뒤) 상세를 주소로 열고 값만 대조 — 지금 공개된 사이트(NL_BASE)도 같은 방법으로. 표에서 누른 것이 아니므로 '상세 열기'로 따로 셈 */
  async function detail(j) { const g = j.g, { cx, miss } = await ctx(j.dv), ty = j.ty, nq = encodeURIComponent, head = { id: j.id, sd: gOf(g).name, k: '상세 ' + ty, dv: j.dv };
    try { const PICK = { apt: async () => (((await JP('price/' + g)) || {}).units || []).map(u => ({ n: (u[11] || []).length, ok: /^(산\s*)?\d+(-\d+)?$/.test(String(u[8] || '')), h: 'mine/?d=' + nq([g, u[1], u[8], u[2]].join('|')) + '&b=' + nq(u[3]) })), offi: async () => (((await JP('offi/' + g)) || {}).units || []).filter(u => u.j).map(u => ({ n: (u.t || []).length, h: `mine/?t=o&og=${g}&ob=` + nq(u.d + '|' + u.j) })), villa: async () => (((await JP('villa/' + g)) || {}).b || []).filter(b => b.j).map(b => ({ n: (b.tr || []).length, h: `mine/?t=v&vg=${g}&vb=` + nq([b.d, b.j, b.n || ''].join('|')) })), shop: async () => (((await JP('comm/' + g)) || {}).units || []).filter(u => /^(산\s*)?\d/.test(u.j)).map(u => ({ n: (u.t || []).length, h: `mine/?t=c&cg=${g}&cb=` + nq(u.d + '|' + u.j) })) };
      for (const [k, f] of [['a', 'rent/'], ['v', 'rent/v/'], ['o', 'rent/o/']]) PICK['j' + k] = async () => (((await JP(f + g)) || {}).units || []).filter(u => /^(산\s*)?\d+(-\d+)?$/.test(String(u[3] || ''))).map(u => ({ n: (u[10] || []).length, h: `jeonse/?k=${k}&g=${g}&d=` + nq((k === 'a' ? [g, u[0], u[3], u[1]] : [u[0], u[3], u[1]]).join('|')) + '&b=' + nq(u[2]) }));
      const T0y = ty[0] === 'j' ? [{ a: 'apt', v: 'villa', o: 'offi' }[ty[1]], 'jeonse'] : [ty, 'sale'], L1 = (await PICK[ty]()).filter(x => x.ok !== false).sort((a, b) => b.n - a.n || (a.h < b.h ? -1 : 1)); if (!L1.length) { vput(T0y, g, j.dv, '상세 열기', '누락', '이 시·군·구 공개 자료에 건물이 없음'); say(Object.assign(head, { v: '그 지역 자료 없음' })); return; }
      const S = [...new Set([0, L1.length >> 1, L1.length - 1])].map(i => L1[i]);
      /* 매매-전세 차이·수익률이 둘 다 나와야 하는 건물(거래 많은 순 80곳 안, 없으면 차이만)도 하나 — 표본이 모두 '값 없음'이면 계산을 본 것이 아님 */
      if (/^(apt|offi|villa)$/.test(ty)) { let one = null, two = null; for (const x of L1.slice(0, 80)) { const X = await oracle(target(new URL(x.h, base).href), JP).catch(() => null), B = X && X.want && X.want.bands || []; if (B.some(b => b.g)) { one = one || x; if (B.some(b => b.y)) { two = x; break; } } } const z = two || one; if (z && S.indexOf(z) < 0) S.push(z); }
      let q = 0;
      for (const x of S) { const pg = await cx.newPage(), T = target(new URL(x.h, base).href), r = Object.assign(q++ ? { sub: 1 } : {}, head, { h: decodeURIComponent(x.h), why: [] }); try { await pg.goto(base + x.h, { waitUntil: 'domcontentloaded', timeout: 30000 }); const z = await arrive(pg, T, false, gOf(g)), bare = z.d && z.d.on && z.d.loc.indexOf(T.d) > 0; r.d = z.d; r.v = z.j.v; r.why = z.j.why; if (r.v === '실패' && bare && !x.n) { r.v = '확인 불가(거래 없음)'; }
          if (r.v === '실패' && miss.length) r.v = '자료 못 받음'; vput(T0y, g, j.dv, '상세 열기', r.v === '실패' ? '오류' : r.v === '자료 못 받음' ? '확인 안 됨' : '통과', r.why[0] ? String(r.why[0]).slice(0, 24) : ''); if (bare) await check(T, z.d, r); if (r.v === '실패') await shot(pg, `${g}_${ty}_${j.dv}`); } catch (e) { r.v = '실패'; r.why = [String(e.message).split('\n')[0]]; vput(T0y, g, j.dv, '상세 열기', '오류', '화면이 열리지 않음'); } say(r); await pg.close(); }
    } catch (e) { vput([ty, 'sale'], g, j.dv, '상세 열기', '확인 안 됨', '원자료를 못 받음'); say(Object.assign(head, { v: '자료 못 받음', why: [String(e.message).slice(0, 80)] })); } finally { await cx.close().catch(() => {}); } }
  /* ③ 비서 밖 화면: 지역을 차례로 고른 뒤 보이는 단지·건물 이름이 모두 눌리는지, 종류마다 하나씩 눌러 상세로 가는지 */
  async function page(j) { const { cx, miss, er } = await ctx(j.dv), head = { id: j.id, sd: j.p, k: '화면', dv: j.dv };
    try { const pg = await cx.newPage(); if (/from=guide/.test(j.p)) await pg.addInitScript(() => { try { sessionStorage.setItem('jdj_gfin', JSON.stringify({ i: 20000, c: 250000, d: 0, e: 1000, at: Date.now() })); } catch (e) {} });   // 시험용 가짜 연소득·현금(이 창에만)
      await pg.goto(base + j.p, { waitUntil: 'domcontentloaded', timeout: 30000 }); await pg.waitForTimeout(/from=guide/.test(j.p) ? 9000 : 3500);
      if (/^check\/\?sd=/.test(j.p)) { await pg.waitForSelector('#fPrice', { timeout: 20000 }); await pg.fill('#fPrice', '350000'); await pg.click('#evalBtn'); await pg.waitForTimeout(7000); }   /* 값을 넣어야 비교 단지가 나오는 화면 */
      const N = NAMES, seen = new Map(); let acts = 0;
      const audit = async st => { await pg.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight && y < 30000; y += 700) { scrollTo(0, y); await new Promise(z => setTimeout(z, 25)); } }).catch(() => {}); await pg.waitForTimeout(900);   /* 화면에 보일 때 채우는 칸까지 */ const r = await pg.evaluate(NM => { const S = new Set(NM), o = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.textContent.trim(); if (t.length < 4 || t.length > 90) continue; const el = n.parentElement; if (el && el.closest('p.ex')) continue;   /* '예시'라고 적은 견본 글(날짜가 지난 본보기)은 나열된 부동산이 아님 */ if (!el || /^(SCRIPT|STYLE|OPTION|TEXTAREA)$/.test(el.tagName)) continue; const c = el.getBoundingClientRect(); if (!c.width || !c.height || getComputedStyle(el).visibility === 'hidden') continue;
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
  if (MODE === 'pages') { const S = new Set(); for (const g of LIST ? [] : ['11680', '11650', '11710', '41135', '26350', '36110', '50110']) for (const f of ['price/', 'offi/']) { const d = await (await fetch(dataB + f + g + '.json')).json().catch(() => null); ((d || {}).units || []).forEach(u => { const n = String(Array.isArray(u) ? u[2] : u.n || '').replace(/\s/g, ''); if (n.length >= 4 && /[가-힣]/.test(n)) S.add(n); }); } NAMES = [...S];
    arg('pages', ['./', 'stats/', 'rank/', 'rank/?sd=s00', 'brief/', 'alerts/', 'weekly/', 'dongne/', 'value/', 'buy/', 'buy/report/', 'switch/', 'switch/rent/', 'check/', 'comm/', 'villa/', 'villa/zone/', 'bunyang/', 'chungyak/', 'ask/', 'temp/', 'map/', 'all/', 'track/', 'retire/', 'plan/', 'oneroom/', 'jeonse/', 'community/', 'factors/', 'mine/', 'mine/?t=o', 'mine/?t=v', 'mine/?t=c', 'trades/?k=apt&g=11680&gu=%EA%B0%95%EB%82%A8%EA%B5%AC&d=%EB%8C%80%EC%B9%98%EB%8F%99', 'mine/?d=11680%7C%EB%8C%80%EC%B9%98%EB%8F%99%7C316%7C%EC%9D%80%EB%A7%88', 'jeonse/?k=a&g=11680', 'check/?sd=s00&d=11680%7C%EB%8C%80%EC%B9%98%EB%8F%99%7C316%7C%EC%9D%80%EB%A7%88&b=84%E3%8E%A1%EB%8C%80&t=apt', 'buy/report/?from=guide&sd=%EC%84%9C%EC%9A%B8%ED%8A%B9%EB%B3%84%EC%8B%9C&g=11680'].join(',')).forEach((p, i) => dvs(i).forEach(dv => Q.push({ page: 1, p, dv }))); }
  else if (MODE === 'detail') { let i = 0; (sd0[0] === 'sgg' ? [...NMS.keys()].sort() : sd0).forEach(g => arg('kinds', 'apt,offi,villa,shop,ja,jv,jo').forEach(ty => dvs(i++ + (+g % 2)).forEach(dv => Q.push({ det: 1, g, ty, dv })))); }
  else if (sd0[0] === 'sgg' || /^\d{5}$/.test(sd0[0])) { let i = 0; (sd0[0] === 'sgg' ? [...NMS.keys()].sort() : sd0).forEach(g => KS.forEach(k => dvs(i++ + (+g % 2)).forEach(dv => Q.push({ rg: g, sd: gOf(g).name, r: `${shortOf(gOf(g).sido)} ${gOf(g).name}`, k, dv })))); }
  else { (sd0[0] === 'all' ? ix.sido.map(s => s.short) : sd0).forEach(sd => KS.forEach((k, i) => dvs(i).forEach(dv => Q.push({ sd, k, dv }))));
    /* 전국 누르기에서 그래프가 비었던 곳(거래가 드문 동·코드 없는 구역)과 공장 호실은 기본 시험에 늘 함께 */
    if (sd0.join() === '제주' && KS.length === Object.keys(KINDS).length) { [['서울', 'building'], ['서울', 'land'], ['서울', 'redev'], ['세종', 'building'], ['세종', 'redev']].forEach(([sd, k], i) => dvs(i).forEach(dv => Q.push({ sd, k, dv }))); ['28200', '11530'].forEach((g, i) => dvs(i).forEach(dv => Q.push({ g, last: !!i, dv }))); } }
  Q.splice(0, +arg('skip', '0')[0] || 0);
  { const [i, n] = arg('part', '1/1')[0].split('/').map(Number); if (n > 1) { const K2 = Q.filter((x, k) => k % n === i - 1); Q.splice(0, Q.length, ...K2); } }   /* 여러 칸으로 나눠 돌리기(합치면 빠짐·겹침 없음) */
  Q.forEach((j, i) => { j.id = i + 1; }); const total = Q.length, IDS = Q.map(j => j.id);
  if (LIST) { console.log(JSON.stringify(Q)); return; }
  await Promise.all(Array.from({ length: +(process.env.NL_PAR || 6) }, async () => { while (Q.length && left() > 32000) { const j = Q.shift(); await (j.page ? page(j) : j.det ? detail(j) : j.g ? direct(j) : ask(j)); } }));
  await b.close(); if (srv) srv.close(); const G = gate(IDS, out);
  console.log(`이름 누르기: 계획 ${total} 가운데 ${total - G.miss} · 누른 횟수 ${out.filter(r => r.d).length} — ` + Object.keys(G.C).map(k => `${k} ${G.C[k]}`).join(' · ') + (G.miss ? ` · 못 돌린 것 ${G.miss}` : '') + (G.odd || G.dup ? ` · 계획과 다른 결과 ${G.odd + G.dup}` : ''));
  const rows = [...VT.values()].sort((a, b) => (a.type + a.deal + a.sgg + a.check < b.type + b.deal + b.sgg + b.check ? -1 : 1)), sumOk = rows.every(o => o.target > 0 && o.target === o.pass + o.error + o.missing + o.masked + o.unknown), err = rows.reduce((n, o) => n + o.error, 0), A = {};
  rows.forEach(o => { const k = [o.type, o.deal, o.check].join(' '), a = A[k] = A[k] || { target: 0, pass: 0, error: 0, missing: 0, masked: 0, unknown: 0 }; Object.keys(a).forEach(x => { a[x] += o[x]; }); }); Object.keys(A).forEach(k => console.log(`값 표 | ${k} | 대상 ${A[k].target} · 통과 ${A[k].pass} · 오류 ${A[k].error} · 누락 ${A[k].missing} · 정부 비공개 ${A[k].masked} · 확인 안 됨 ${A[k].unknown}`));
  const DOC = { part: 'E', asof: String(ix.updated || ix.dataTo || ''), raw_sha: '', pub_sha: LIVE ? '' : (SV.snapshot() || {}).sha || '', plan: { total, done: total - G.miss }, rows }; if (process.env.NL_JSON) fs.writeFileSync(process.env.NL_JSON, JSON.stringify(DOC)); if (process.env.NL_ECHO) { const T = rows.map(o => 'E줄 ' + JSON.stringify(o)).join('\n') + '\n'; let b0 = Buffer.from(T); while (b0.length) { let n = 0; try { n = fs.writeSync(1, b0, 0, Math.min(b0.length, 32768)); } catch (e) { if (e.code !== 'EAGAIN') throw e; await new Promise(z => setTimeout(z, 20)); } b0 = b0.subarray(n); } }   /* 끝내기 전에 모두 적음(기록이 잘리지 않게) */
  console.log(`이름 누르기 값 대조: 줄 ${rows.length} · 오류 ${err} · 합계 ${sumOk ? '맞음' : '다름'}`);
  await new Promise(z => process.stdout.write('\n', z)); process.exit(G.ok && sumOk && (!err || process.env.NL_VALUE_WARN === '1') ? 0 : 1);
})().catch(e => { console.log('이름 누르기 화면 시험이 멈춤: ' + e.stack); process.exit(1); });
