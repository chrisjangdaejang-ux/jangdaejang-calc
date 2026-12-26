#!/usr/bin/env node
/* 지도 '지역 분석' 통계 층 요약 파일 만들기 → region/maplayers.json (대표 12/25 08:18 '모든 통계가 지도로도 나와야 하는데')
   지도에서 바로 계산하면 너무 무거운 통계(빌라·오피스텔 전세가율·수익률은 구 하나에 실거래 목록 약 1.7MB)를
   AI 비서 도구(assets/assistant-tools.js run — 통계 모음 '바로 보기'와 같은 인자)로 시·군·구마다 한 번씩 계산해, 지도에 필요한 글자만 모아 둔다.
   숫자는 새로 만들지 않는다: 도구 결과의 글자(stats-catalog model 의 nums·head)를 그대로 옮긴다.
   층(있는 도구만 — 도구에 주제가 생기면 다음 실행부터 저절로 들어감):
     lv·lo 빌라·오피스텔 전세가율·단순 수익률(region_lease) · cv·cr 상가 공실률·임대료(comm_market, 한국부동산원) · nb 신축 현장(supply_info)
     pop·buyer·inc·rix 인구·매수자·근로소득·부동산원 지수(region_stats — 도구가 받을 때만)
     시·도 단위: bp 민간아파트 평균 분양가(region_stats bp) · cy 청약 당첨 가점(cy_scores)
   쓰는 법: node tools/map-layers-build.js [--base <공개 data 주소 또는 폴더>] [--only 11680,11110] [--out 파일] [--today 2026-12-25]
   기본 base = 공개 data 주소. 실패한 시·군·구는 빼고(숫자 지어내지 않음), 전체가 실패하면 파일을 쓰지 않는다(직전 공개본 유지).
   시험: node tools/map-layers-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '../assets/');

/* ---------- 도구 결과 → 지도 글자(순수 함수 — 시험에서 같은 함수로 대조) ---------- */
const keep = n => n ? [n.k, n.v, n.s || ''] : null;
const vs = n => n && n.v && n.v !== '-' ? [n.v, n.s || ''] : null;   // 값 '-'(짝이 없어 계산 못 함)는 비움 — 0으로 바꾸지 않음
const findK = (nums, re) => (nums || []).find(n => re.test(n.k)) || null;
/** region_lease(빌라·오피스텔) → {jr:[값, 짝 수], yl:[값, 짝 수], per:'1년(2025.12.25~'} | null — 값이 있는 칸만 */
function pickLease(m) {
  if (!m || !m.nums || !m.nums.length) return null;
  const jr = vs(findK(m.nums, /^전세가율/)), yl = vs(findK(m.nums, /^단순 수익률/));
  const per = ((m.lines || []).join(' ').match(/최근\s*(\d+\s*년\([^)]*)/) || [])[1] || '';
  const o = { per }; if (jr) o.jr = jr; if (yl) o.yl = yl;   // 지도에는 두 값만(매매·전세·월세 중간값은 통계 모음 '바로 보기'에서) — 파일을 작게
  if (!jr && !yl) return null;
  return o;
}
const CTYPE = ['중대형상가', '소규모상가', '집합상가', '오피스'];
/** comm_market value.rone 첫 상권(그 시·군·구 이름이 든 상권) → {area, vac:[종류, 값, 숫자, 분기], rent:[...]} | null */
function pickComm(v) {
  const a = v && Array.isArray(v.rone) && v.rone[0]; if (!a || !Array.isArray(a.items)) return null;
  if (!/시·군·구 이름/.test(a.how || '')) return null;   // 그 시·군·구 상권이 아니라 시·도 값으로 대신한 곳은 구 동그라미에 쓰지 않음(오해 방지)
  const one = metric => { for (const t of CTYPE) { const i = a.items.find(x => x.type === t && x.metric === metric && x.value); if (i) { const m2 = /\(㎡당 ([\d,]+)원/.exec(String(i.value)); return [t, i.value, typeof i.raw === 'number' ? i.raw : m2 ? +m2[1].replace(/,/g, '') / 1000 : null, i.at || '']; } } return null; };
  const vac = one('공실률'), rent = one('임대료');
  return vac || rent ? { area: a.area || '', vac, rent } : null;
}
/** supply_info value.newbuild → {n, by:[..]} | null */
function pickNew(v) { const b = v && v.newbuild; return b && typeof b.n === 'number' ? { n: b.n, by: (b.by || []).slice(0, 3) } : null; }
/** region_stats 일반(nums 그대로 최대 4개) */
function pickNums(m) { return m && m.nums && m.nums.length ? m.nums.slice(0, 4).map(keep) : null; }
/** cy_scores 머리글 → {mid:'59점', head} — '단지별 최저 가점의 가운데 값 N점'이 도구 글에 있을 때만 */
function pickCy(m) { const h = m && m.head || '', x = /최저 가점의 가운데 값\s*(\d+)점/.exec(h); return x ? { mid: x[1] + '점', head: h } : null; }

module.exports = { pickLease, pickComm, pickNew, pickNums, pickCy };

/* ---------- 실행 ---------- */
if (require.main === module) (async () => {
  const arg = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : ''; };
  const base = (arg('base') || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/').replace(/\/?$/, '/');
  const out = arg('out') || 'maplayers.json';
  const J = /^https?:/.test(base) ? async u => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch (e) { return null; } }
    : async u => { try { return JSON.parse(fs.readFileSync(u, 'utf8')); } catch (e) { return null; } };
  const RS = require(A + 'region-stats-core.js'); RS.setFetch(() => J(base + 'region/more.json'));
  const ON = require(A + 'onbid-view.js'); ON.setFetch(() => J(base + 'region/onbid.json'));
  const T = require(A + 'assistant-tools.js'), ENV = require(A + 'stats-env.js'), C = require(A + 'stats-catalog.js');
  const E = await ENV.make({ json: J, base, today: arg('today') || undefined }).ready();
  if (!E.sggList.length) { console.error('index.json 을 못 받아 멈춰요(파일을 쓰지 않음)'); process.exit(1); }
  const only = arg('only') ? arg('only').split(',') : null;
  const gus = E.sggList.filter(g => !only || only.includes(g.code));
  const topics = (((T.TOOLS.region_stats || {}).args || {}).topic || {}).opts || [];
  const extra = ['pop', 'buyer', 'inc', 'rix'].filter(t => topics.includes(t));
  const run = async (tool, args) => { try { return await T.run({ tool, args }, E); } catch (e) { return null; } };
  const G = {}, asOf = {}, srcs = {}; let ok = 0;
  const note = (k, r) => { if (r && r.ok) { if (!asOf[k] && r.asOf) asOf[k] = Array.isArray(r.asOf) ? r.asOf.join(' · ') : r.asOf; if (!srcs[k] && r.src) srcs[k] = (r.src || []).map(s => s.t).filter(Boolean).join(' · '); } };
  for (const g of gus) {
    const r0 = { code: g.code, gn: g.name, sdn: g.sido, sds: g.short }, o = {};
    for (const [k, id] of [['lv', 'lease_villa'], ['lo', 'lease_offi']]) { const r = await run(C.callOf(id, r0).tool, C.callOf(id, r0).args); const x = pickLease(C.model(r)); if (x) { o[k] = x; note(k, r); } }
    { const r = await run('comm_market', { code: g.code }); const x = r && r.ok ? pickComm(r.value) : null; if (x) { o.c = x; note('c', r); } }
    { const r = await run('supply_info', { code: g.code }); const x = r && r.ok ? pickNew(r.value) : null; if (x) { o.nb = x; note('nb', r); } }
    for (const t of extra) { const r = await run('region_stats', { topic: t, code: g.code }); const x = r && r.ok ? pickNums(C.model(r)) : null; if (x) { o[t] = x; note(t, r); } }
    if (Object.keys(o).length) { G[g.code] = o; ok++; }
    if (ok % 25 === 0) process.stderr.write(`· ${ok}/${gus.length}\n`);
  }
  const SD = {};
  for (const s of E.sidoList) {
    const o = {};
    { const r = await run('region_stats', { topic: 'bp', region: s.short }); const x = r && r.ok ? pickNums(C.model(r)) : null; if (x) { o.bp = x; note('bp', r); } }
    { const r = await run('cy_scores', { region: s.name }); const x = r && r.ok ? pickCy(C.model(r)) : null; if (x) { o.cy = x; note('cy', r); } }
    if (Object.keys(o).length) SD[s.id] = o;
  }
  if (!ok) { console.error('시·군·구 결과가 하나도 없어 파일을 쓰지 않아요'); process.exit(1); }
  /* 같은 이름표(기간까지 같은 글)를 시·군·구마다 되풀이하지 않게 한 번만: 줄 [이름표 번호, 값, 풀이] · 이름표의 시·군·구 이름은 {g} */
  const K = [], KI = new Map();
  const ki = (k, gn) => { const t = gn ? String(k).split(gn).join('{g}') : String(k); if (!KI.has(t)) { KI.set(t, K.length); K.push(t); } return KI.get(t); };
  for (const code in G) { const gn = (E.sggList.find(x => x.code === code) || {}).name || ''; for (const t of extra) if (G[code][t]) G[code][t] = G[code][t].map(a => [ki(a[0], gn), a[1], a[2]]); }
  for (const id in SD) if (SD[id].bp) SD[id].bp = SD[id].bp.map(a => [ki(a[0], ''), a[1], a[2]]);
  const doc = { v: 1, at: E.today, made: '집예보 AI 비서 도구(assistant-tools run) 결과 글자 그대로', asOf, src: srcs, k: K, g: G, sd: SD };
  fs.writeFileSync(out, JSON.stringify(doc));
  console.log(`maplayers: 시·군·구 ${ok}/${gus.length} · 시·도 ${Object.keys(SD).length} · 층 ${Object.keys(asOf).join(',')} · ${fs.statSync(out).size.toLocaleString()}바이트 → ${out}`);
})();
