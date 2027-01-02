/* 운영 점검표 — 공개 중인 판에서 같은 단지·같은 지역의 숫자를 화면마다 한꺼번에 견줌(휴대폰 390 · PC 1280)
   실행: NODE_USE_ENV_PROXY=1 node tools/ops-compare.js        BASE=주소(기본 공개 사이트) · OUT=결과 폴더 · ONLY=이름 일부 · VIEWS=390,1280
   정답 = 국토교통부 공개 거래(data/price/{구} 의 개별 거래 + price_recent/{구})에서 이 파일이 따로 셈한 값. 화면 코드의 계산 함수를 빌려 쓰지 않아요.
   단지: 내 집 · 지도 카드 · 단지 비교(ask) · 예산 리포트 비교 · 갈아타기 · 대출(내 집에서 이어진 집값) · 취득세·양도세(내 집에서 이어진 집값)
   지역: 통계(종류별 거래량) = 거래 목록 = 정답(같은 날짜 범위)
   안 하는 것: 비서 질문(유료)·회원·신청·알림. 쓰는 요청은 모두 막고, 공개 거래 파일(GET /tx/)만 지나가게 함.
   판정: 같음 / 다름 / 확인 못 함(화면이 값을 안 보임·못 받음). 끝 코드 1 = 다름 있음, 3 = 다름은 없지만 확인 못 한 칸이 있음, 0 = 모두 같음 */
'use strict';
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/', DATA = new URL('/jangdaejang-data/data/', BASE).href, OUT = process.env.OUT || '/tmp/ops-compare';
const e = encodeURIComponent, VIEWS = (process.env.VIEWS || '390,1280').split(',').map(Number), ONLY = process.env.ONLY || '';
/* 까닭이 서로 다른 단지를 고름: 거래 많은 곳 · 같은 지번에 단지 둘 · 읍·면(리) 단지 · 3개월 거래가 적은 곳 · 직거래만 있는 곳(아래 둘은 공개 자료에서 그때그때 고름) */
const APT = [
  { nm: '헬리오시티 84', sd: 's00', g: '11710', dong: '가락동', jb: '913', apt: '헬리오시티', b: '84㎡대' },
  { nm: '극동2 84(같은 지번에 단지 둘)', sd: 's00', g: '11215', dong: '광장동', apt: '극동2', b: '84㎡대' },
  { nm: '극동1 84(같은 지번에 단지 둘)', sd: 's00', g: '11215', dong: '광장동', apt: '극동1', b: '84㎡대' },
  { nm: '부산 일광읍(읍·면 단지)', g: '26710', dongRe: /^일광읍 /, b: '84㎡대' },
  { nm: '제주 애월읍(읍·면 단지)', g: '50110', dongRe: /^애월읍 /, b: '84㎡대' },
  { nm: '송파구 직거래만 있던 곳', g: '11710', direct: true }
];
const REGION = [{ nm: '송파구 아파트 3개월', g: '11710', sido: '서울특별시', gu: '송파구', k: 'apt', t: '아파트 매매', m: 3 }, { nm: '제주시 아파트 3개월', g: '50110', sido: '제주특별자치도', gu: '제주시', k: 'apt', t: '아파트 매매', m: 3 }];

/* ---------- 정답(따로 셈) ---------- */
const get = async (f, ok404) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(DATA + f, { cache: 'no-store' }); if (r.status === 404 && ok404) return null; if (r.ok) return await r.json(); } catch (x) { /* 다시 */ } await new Promise(k => setTimeout(k, 1000)); } throw new Error('못 받음 ' + f); };
const ymd = d => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
function back(to, n) { const y = +to.slice(0, 4), m = +to.slice(4, 6) - 1, d = +to.slice(6), eom = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), last = new Date(Date.UTC(y, m - n + 1, 0)).getUTCDate(); return ymd(new Date(Date.UTC(y, m - n, (d === eom ? last : Math.min(d, last)) + 1))); }
const med = a => { const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const eom = ym => ym ? ymd(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(4, 6), 0))) : '';
async function guData(g) {
  const p = await get(`price/${g}.json`), r = (await get(`price_recent/${g}.json`, true)) || { u: {} }, cut = [eom(p.months[p.months.length - 1]), eom(String(r.to || ''))].sort().pop();
  let to = /^\d{8}$/.test(String(r.last || '')) ? String(r.last) : ''; for (const u of p.units) for (const t of u[11] || []) if (String(t[0]) > to) to = String(t[0]);
  return { to, units: p.units.map(u => ({ u, deals: (u[11] || []).map(t => [String(t[0]), +t[3], t[4]]).concat(((r.u || {})[`${u[1]}|${u[8]}|${u[2]}`] || []).filter(t => t[6] !== 1 && t[5] === u[3] && String(t[0]) > cut).map(t => [String(t[0]), +t[3], t[4]])) })) };
}
function answer(G, x) {
  const ok = x.deals.filter(t => +t[1] > 0);   // 금액이 0·음수·빈칸인 줄은 거래로 세지 않음
  const in3 = ok.filter(t => t[0] >= back(G.to, 3) && t[0] <= G.to), in12 = ok.filter(t => t[0] >= back(G.to, 12) && t[0] <= G.to), L = in3.length >= 5 ? in3 : in12;
  return L.length ? { v: Math.round(med(L.map(t => t[1]))), n: L.length, m: in3.length >= 5 ? 3 : 12 } : null;
}
/** '28억 6,000만원' · '9,500만 원' → 만원 */
const won = s => { const m = /(?:(\d[\d,]*(?:\.\d+)?)\s*억)?\s*(?:(\d[\d,]*)\s*만)?\s*원?/.exec(String(s || '').replace(/\u2060/g, '').replace(/^[^\d]*/, '')); if (!m || (!m[1] && !m[2])) return null; return Math.round((m[1] ? +m[1].replace(/,/g, '') * 10000 : 0) + (m[2] ? +m[2].replace(/,/g, '') : 0)); };
module.exports = { won, back, med, answer };
if (require.main !== module) return;

(async () => {
  const { chromium } = require('playwright'), L = require('./e2e/lib');
  fs.mkdirSync(OUT, { recursive: true }); const rows = [], add = (c, view, screen, got, want, note) => { const st = got == null ? '확인 못 함' : got === want ? '같음' : '다름'; rows.push({ c, view, screen, got, want, st, note: note || '' }); console.log(`${st === '같음' ? '  ' : st === '다름' ? '✗ ' : '? '}${c} | ${view} | ${screen} | 화면 ${got == null ? '-' : got.toLocaleString()} | 정답 ${want == null ? '없음' : want.toLocaleString()}${note ? ' | ' + note : ''}`); };
  const IX = await get('index.json'), sdOf = g => (IX.sido.find(s => s.name === IX.sgg[g].sido) || {}).id, GD = {};
  /* 단지 정하기 */
  const list = [];
  for (const a of APT) {
    if (ONLY && !a.nm.includes(ONLY)) continue; const G = GD[a.g] || (GD[a.g] = await guData(a.g)); let c = G.units.filter(x => (!a.b || x.u[3] === a.b) && (!a.apt || x.u[2] === a.apt) && (!a.dong || x.u[1] === a.dong) && (!a.dongRe || a.dongRe.test(x.u[1])));
    if (a.direct) c = c.filter(x => { const y = x.deals.filter(t => t[0] >= back(G.to, 12)); return y.length && y.every(t => t[2] === 1); });
    c.sort((p, q) => q.deals.filter(t => t[0] >= back(G.to, 12)).length - p.deals.filter(t => t[0] >= back(G.to, 12)).length);
    if (!c.length) { add(a.nm, '-', '단지 찾기', null, null, '공개 자료에 조건에 맞는 단지가 없음'); continue; }
    const u = c[0].u; list.push(Object.assign({}, a, { sd: a.sd || sdOf(a.g), dong: u[1], apt: u[2], jb: String(u[8]), b: u[3], ans: answer(G, c[0]), to: G.to }));
  }
  const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });
  for (const w of VIEWS) {
    const mob = w < 700, ctx = await b.newContext({ viewport: { width: w, height: mob ? 844 : 850 }, isMobile: mob, hasTouch: mob, locale: 'ko-KR', timezoneId: 'Asia/Seoul', serviceWorkers: 'block', ignoreHTTPSErrors: !!process.env.HTTPS_PROXY });
    await L.prodGuard(ctx);
    await ctx.route(u => /script\.google(usercontent)?\.com$/.test(u.hostname) || (/workers\.dev$/.test(u.hostname) && !/^\/tx\//.test(u.pathname)), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"ok":false,"why":"nokey"}' }));
    const V = mob ? '휴대폰' : 'PC', shot = (p, n) => p.screenshot({ path: path.join(OUT, `${w}-${n}.png`) }).catch(() => 0);
    /** 화면을 열고 f(브라우저 안) 가 값을 줄 때까지 기다림(60초). 못 주면 null */
    const SC = process.env.SCREEN ? process.env.SCREEN.split(',') : null;   // 예: SCREEN=map/ — 그 주소로 시작하는 화면만(나머지는 확인 못 함)
    const read = async (url, f, arg, before) => { if (SC && !SC.some(s => String(url).startsWith(s))) return null; const p = await ctx.newPage(); p.on('dialog', d => d.dismiss().catch(() => 0)); try { await p.goto(new URL(url, BASE).href, { waitUntil: 'domcontentloaded', timeout: 60000 }); if (before) await before(p); const h = await p.waitForFunction(f, arg, { timeout: 60000, polling: 500 }); await p.waitForTimeout(1500); const v = await p.evaluate(f, arg); return v || await h.jsonValue(); } catch (x) { await shot(p, 'x' + rows.length); return null; } finally { await p.close(); } };
    for (const a of list) {
      const key = [a.g, a.dong, a.jb, a.apt].join('|'), q = `sd=${a.sd}&d=${e(key)}&b=${e(a.b)}`, W = a.ans ? a.ans.v : null, pair = a.g === '11710' && a.apt === '헬리오시티' ? { sd: 's00', g: '11710', dong: '가락동', apt: '헬리오시티', b: '59㎡대', k: 's00|11710|가락동|913|헬리오시티' } : { sd: 's00', g: '11710', dong: '가락동', apt: '헬리오시티', b: '84㎡대', k: 's00|11710|가락동|913|헬리오시티' }, pk = v => e(String(v).replace(/%/g, '%25').replace(/!/g, '%21')), nm = a.nm + (a.nm.includes(a.apt) ? '' : ` ${a.apt} ${a.b}`);
      const mine = await read('mine/?' + q, () => { const k = [...document.querySelectorAll('#res .st.key')].find(x => /최근 시세/.test(x.innerText)); if (!k) return null; const A = s => { const x = [...document.querySelectorAll('#res a[href]')].map(y => y.href).find(y => y.includes(s)); return x || ''; }; if (!A('#acq;pr=')) return null; return { t: k.innerText.replace(/\s+/g, ' '), loan: A('/loan/?src=mine'), acq: A('#acq;pr='), cgt: A('#cgt;sp='), map: A('/map/?') }; });
      const after = t => String(t || '').replace(/\u2060/g, '').replace(/^.*?\([^)]*\)/, '');   // '최근 시세 (84㎡대)28억…' 의 84 를 값으로 읽지 않게
      add(nm, V, '내 집', mine && won(after(mine.t)), W, a.ans ? `정답 ${a.ans.m === 3 ? '3개월' : '1년'} ${a.ans.n}건` : '1년 안 거래 없음');
      const map = await read('map/?' + q, () => { const x = document.querySelector('#r3B'), s = document.querySelector('#r3S'); if (x && s && /\d/.test(x.innerText)) return { t: x.innerText, s: s.innerText }; const c = document.querySelector('#sheet dl.kv'), none = c && c.offsetParent && /최근 시세\s*최근[^\n]*거래 없음/.test(c.innerText); window.__n = none ? (window.__n || 0) + 1 : 0; return window.__n > 16 ? { none: 1, s: '카드에 "거래 없음"으로 나옴' } : null; }); add(nm, V, '지도 카드', map && (map.none ? 0 : won(map.t)), W == null ? 0 : W, map ? map.s.slice(0, 60) : '지도에서 단지 카드가 열리지 않음');
      const ask = await read(`ask/?k=${[a.sd + '|' + key, pair.k].map(pk).join('!')}&b=${[a.b, pair.b].map(pk).join('!')}`, () => { const x = document.querySelector('#res .pr'); if (!x) return null; const m = /최근 시세\s*([\d,억만\s]+원)/.exec(x.innerText); return m ? { t: m[1] } : /최근 거래 없음|거래가 없어요/.test(x.innerText) ? { none: 1, s: x.innerText.replace(/\s+/g, ' ').slice(0, 40) } : null; }); add(nm, V, '단지 비교', ask && (ask.none ? 0 : won(ask.t)), W == null ? 0 : W, ask && ask.none ? '첫 단지 칸 글자: ' + ask.s : '');
      const ck = [[a.sd, a.g, a.dong, a.apt, a.b], [pair.sd, pair.g, pair.dong, pair.apt, pair.b]].map(z => z.map(v => e(v).replace(/~/g, '%7E').replace(/!/g, '%21')).join('~')).join('!');
      const rep = await read(`buy/report/?r=seoul&o=none&mode=cmp&cmp=${e(ck)}`, () => { const r = [...document.querySelectorAll('#report tr')].find(x => /^\s*(?:추정|최근) 시세/.test(x.innerText)); const c = r && r.querySelectorAll('td')[r.querySelector('th') ? 0 : 1]; return c && /\d/.test(c.innerText) ? { t: c.innerText.split('\n')[0].replace(/\u2060/g, '') } : null; }); { /* 이 칸은 '28.6억'처럼 줄여 보임 → 정답도 같은 자리에서 반올림해 견주고 그렇다고 적음 */ const s = rep && /^([\d,]+)\.(\d+)\s*억/.exec(rep.t.trim()), r0 = s ? 10 ** (4 - s[2].length) : 1; add(nm, V, '예산 리포트 비교', rep && won(rep.t), W == null ? null : Math.round(W / r0) * r0, rep ? `화면 글자 ${rep.t.trim()}${s ? '(줄여 보임 — 이보다 작은 차이는 안 보임)' : ''}` : ''); }
      const sw = await read('switch/?' + q, () => { const m = /(?:추정|최근) 시세\s*([\d,]+억(?:\s*[\d,]+만\s*)?원?|[\d,]+만\s*원)/.exec(document.body.innerText.replace(/\u2060/g, '')); return m ? { t: m[1] } : null; }); add(nm, V, '갈아타기', sw && won(sw.t), W);
      const fin = (s, f) => s ? read(s, f) : null;
      const ln = mine && await fin(mine.loan, () => { const p = document.querySelector('#price'); return p && p.value ? { t: p.value } : null; }); add(nm, V, '대출(집값 칸)', ln ? +ln.t.replace(/,/g, '') : null, W);
      const aq = mine && await fin(mine.acq, () => { const p = document.querySelector('#aPrice'); return p && p.value ? { t: p.value } : null; }); add(nm, V, '취득세(집값 칸)', aq ? +aq.t.replace(/,/g, '') : null, W);
      const cg = mine && /sp=(\d+)/.exec(mine.cgt); add(nm, V, '양도세(넘기는 값)', cg ? +cg[1] : null, W);
    }
    /* 지역 거래량: 통계 = 거래 목록 = 정답 */
    for (const r of REGION) {
      if (ONLY && !r.nm.includes(ONLY)) continue;
      const st = await read('stats/', () => { const x = document.querySelector('#result'); if (!x || x.hidden) return null; const t = x.innerText.replace(/\s+/g, ' '), d = /(\d{4})년 (\d+)월 (\d+)일 ~ (\d{4})년 (\d+)월 (\d+)일 계약 비교/.exec(t), n = d && /([\d,]+)\s*건/.exec(t.slice(t.indexOf('1년 전 같은 기간') + 1)), z = v => String(v).padStart(2, '0'); return d && n ? { f: d[1] + z(d[2]) + z(d[3]), to: d[4] + z(d[5]) + z(d[6]), n: n[1], t: t.slice(0, 400) } : null; }, undefined, async p => {
        await p.waitForFunction(() => document.querySelectorAll('#sido option').length > 5 && document.querySelector('#types button'), null, { timeout: 60000 }); await p.click(`#types button:has-text("${r.t}")`); await p.selectOption('#sido', { label: r.sido }); await p.waitForFunction(() => document.querySelectorAll('#district option').length > 1); await p.selectOption('#district', { label: r.gu }); await p.selectOption('#months', String(r.m)); await p.click('#run'); });
      if (!st) { add(r.nm, V, '통계', null, null, '결과가 안 나옴'); continue; }
      if (process.env.DEBUG) console.log(st.t); const { f, to } = st, n = GD[r.g] || (GD[r.g] = await guData(r.g)), W = n.units.reduce((s, x) => s + x.deals.filter(q => q[0] >= f && q[0] <= to).length, 0);
      add(r.nm, V, '통계', +st.n.replace(/,/g, ''), W, `${f}~${to}`);
      const tr = await read(`trades/?k=${r.k}&g=${r.g}&gu=${e(r.gu)}&from=${f}&to=${to}`, () => { const m = /거래\s*([\d,]+)\s*건\s*20\d\d\./.exec(document.body.innerText.replace(/\s+/g, ' ')); return m ? { n: m[1] } : null; }); add(r.nm, V, '거래 목록', tr ? +tr.n.replace(/,/g, '') : null, W, `${f}~${to}`);
    }
    await ctx.close();
  }
  await b.close();
  const N = s => rows.filter(r => r.st === s).length, by = {}; for (const r of rows) { const k = by[r.screen] = by[r.screen] || { 같음: 0, 다름: 0, '확인 못 함': 0 }; k[r.st]++; }
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ base: BASE, at: new Date().toISOString(), data: IX.updated, rows }, null, 1));
  console.log('\n화면별'); for (const k in by) console.log(`  ${k}: 같음 ${by[k].같음} · 다름 ${by[k].다름} · 확인 못 함 ${by[k]['확인 못 함']}`);
  console.log(`\n칸 ${rows.length}개 · 같음 ${N('같음')} · 다름 ${N('다름')} · 확인 못 함 ${N('확인 못 함')} (자료 ${IX.updated})`);
  if (!rows.length) console.log('견준 칸이 0 — 통과가 아니에요(ONLY·VIEWS 를 확인하세요)');
  process.exit(N('다름') ? 1 : N('확인 못 함') || !rows.length ? 3 : 0);
})().catch(x => { console.error('멈춤:', x.message); process.exit(1); });
