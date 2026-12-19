#!/usr/bin/env node
/* 전국 중개사무소 수 집계(engine #416 — 대표 12/19 승인).
   GitHub Actions(agent-census.yml)에서 서버(brkCensus·brkCensusVw, PUSH_TOKEN)를 여러 번 불러
   공공데이터포털 '전국공인중개사사무소표준데이터' 전체를 쪽마다 받아 **주소 앞부분(시도·시군구·읍면동)별 사무소 수**로 합쳐요.
   - 등록번호 짧은 지문으로 전국 중복 제거(지문은 이 실행 안에서만 쓰고 파일에 남기지 않음)
   - 브이월드(getEBOfficeInfo)가 되면 영업 상태(휴업·폐업 등)를 맞춰 보고 영업 중이 아닌 사무소를 뺌 — 안 되면 그 사실을 기록
   - 결과: out/agent-census.json (숫자만 — 이름·대표자·전화·지번 없음). 권역 만들기는 tools/agent-zones-build.js
   사용: PUSH_TOKEN=... node tools/agent-census.js [--pages-per-call 5] [--no-vw] */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const PER = Math.min(6, Math.max(1, Number(arg('--pages-per-call', 5)) || 5));
const NO_VW = process.argv.includes('--no-vw');
const MODE = arg('--mode', process.env.DATA_GO_KR_KEY ? 'direct' : 'gas');
const DKEY = (process.env.DATA_GO_KR_KEY || '').trim();
let RESOLVE = () => ({ code: 'x' });
try { const B = require('./agent-zones-build.js'); RESOLVE = B.makeResolver(B.loadEmd()); } catch (e) { console.log('주소 맞추기 표를 못 읽음 — 격자 묶음 없이 집계'); }
const api = (/const API = '([^']+)'/.exec(fs.readFileSync(path.join(root, 'assets/agents.js'), 'utf8')) || [])[1];
const tok = process.env.PUSH_TOKEN || '';
/* 2026 행정구역 개편 전 시군구 코드(브이월드가 아직 예전 코드를 쓸 수 있어 함께 조회) */
const OLD_SGG = ['28110', '28140', '28260', '41590', '29110', '29140', '29155', '29170', '29200'];

async function gas(body, tries = 4) {
  for (let t = 1; t <= tries; t++) {
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ tok }, body)), redirect: 'follow' });
      if (r.ok) { const j = await r.json(); if (j && j.ok) return j; console.log('서버 응답 오류', body.action, JSON.stringify(j).slice(0, 200)); }
      else console.log('http', r.status, body.action);
    } catch (e) { console.log('연결 오류', body.action, String(e.message || e).slice(0, 120)); }
    await new Promise(r => setTimeout(r, 3000 * t));
  }
  return null;
}

async function pdAll() {
  const keys = {}, seen = new Map(), cat = {}, days = {}, fields = new Set(), bad = [];
  let total = 0, got = 0, dup = 0, p0 = 1, emptyRuns = 0;
  while (true) {
    const j = await gas({ action: 'brkCensus', p0, n: PER, rows: 1000 });
    if (!j) { bad.push({ p0, why: 'call_failed' }); if (bad.length > 6) break; p0 += PER; continue; }
    if (j.total) total = j.total;
    (j.fields || []).forEach(f => fields.add(f));
    Object.entries(j.days || {}).forEach(([d, n]) => { days[d] = (days[d] || 0) + n; });
    Object.entries(j.cat || {}).forEach(([f, m]) => { const c = cat[f] || (cat[f] = {}); Object.entries(m).forEach(([v, n]) => { c[v] = (c[v] || 0) + n; }); });
    (j.pages || []).forEach(p => { if (p.http !== 200 || (p.rc && p.rc !== '00' && p.rc !== '03')) bad.push({ p0: p.p, http: p.http, rc: p.rc }); });
    got += j.got || 0;
    Object.entries(j.keys || {}).forEach(([k, o]) => {
      const K = keys[k] || (keys[k] = { n: 0, la: 0, lo: 0, c: 0, h: [] });
      o.h.forEach(h => { if (seen.has(h)) { dup++; return; } seen.set(h, k); K.n++; K.h.push(h); });
      K.la += o.la; K.lo += o.lo; K.c += o.c;
    });
    console.log(`표준데이터 ${p0}~${p0 + PER - 1}쪽: 받은 ${j.got} · 누적 ${got}/${total}`);
    if (!j.got) emptyRuns++; else emptyRuns = 0;
    p0 += PER;
    if ((total && (p0 - 1) * 1000 >= total) || emptyRuns >= 2 || p0 > 400) break;
  }
  return { keys, seen, cat, days, fields: [...fields].sort(), bad, total, got, dup };
}


/* ---------- direct: GitHub 실행기에서 공공데이터포털 API 를 바로(키 = 저장소 비밀값 DATA_GO_KR_KEY) — 서버 brkCensus 와 같은 집계 ---------- */
const BRK_EMD_RE = /^(.+(동|가|읍|면|로)|[가-힣]+\d+가)$/;
function brkPart(addr, road) {
  const raw = String(addr || '').replace(/\s+/g, ' ').trim(), t = raw.split(' ').filter(Boolean);
  if (!t.length) return '';
  let i = 1; const sg = [];
  while (i < t.length && sg.length < 2 && /(시|군|구)$/.test(t[i]) && !/\d/.test(t[i])) { sg.push(t[i]); i++; }
  let e = t[i] || '';
  if (road) {
    if (!/(읍|면)$/.test(e)) { const m = /\(([^,()]+?(동|가|로))\s*[,)]/.exec(raw); e = m ? m[1].trim() : '?'; }
  } else if (!BRK_EMD_RE.test(e) || /(번길|대로|\d+길)$/.test(e) || /\d.*로$/.test(e)) e = '?';
  return [t[0], sg.join(' '), e].join('|');
}
function brkAddrKey(lot, road) { return brkPart(lot, false) + '~' + brkPart(road, true); }
function brkHash(s) { return crypto.createHash('sha256').update('jdj-brk|' + String(s || '').replace(/[^0-9A-Za-z가-힣]/g, ''), 'utf8').digest('hex').slice(0, 10); }
const keyParam = k => /%[0-9A-Fa-f]{2}/.test(k) ? k : encodeURIComponent(k);
async function pdPage(p) {
  const url = 'https://api.data.go.kr/openapi/tn_pubr_public_med_office_api?serviceKey=' + keyParam(DKEY) + '&pageNo=' + p + '&numOfRows=1000&type=json';
  for (let t = 1; t <= 10; t++) {   // GitHub 실행기 → 공공데이터포털 연결이 가끔 시간 초과(UND_ERR_CONNECT_TIMEOUT) — 넉넉히 다시
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) }), txt = await r.text();
      let j = null; try { j = JSON.parse(txt); } catch (e) {}
      const J = j && (j.response || j), h = J && J.header, b = J && J.body, it = b && b.items;   // 공공데이터포털 JSON 은 {response:{header,body}} 또는 {header,body} 두 모양
      if (h && (String(h.resultCode) === '00' || String(h.resultCode) === '03')) return { ok: true, total: Number(b.totalCount) || 0, items: Array.isArray(it) ? it : it && Array.isArray(it.item) ? it.item : it && it.item ? [it.item] : [] };
      console.log(`쪽 ${p} 응답 http ${r.status} · ${h ? h.resultCode + ' ' + String(h.resultMsg || '').slice(0, 60) : '형식을 읽지 못함(내용은 기록하지 않음 — 공개 실행 기록)'}`);
      if (h && /SERVICE_KEY|등록되지|30|31|32|20/.test(String(h.resultCode) + h.resultMsg)) return { ok: false, fatal: true };
    } catch (e) { console.log(`쪽 ${p} 연결 오류 ${String(e.message || e).slice(0, 80)} 원인 ${String(e.cause && (e.cause.code || e.cause.message) || '').slice(0, 100)}`); }
    await new Promise(r => setTimeout(r, Math.min(30000, 3000 * t)));
  }
  return { ok: false };
}
async function pdDirect() {
  const keys = {}, seen = new Map(), cat = {}, days = {}, fields = new Set(), bad = [];
  let total = 0, got = 0, dup = 0;
  const first = await pdPage(1);
  if (!first.ok) return { keys, seen, cat, days, fields: [], bad: [{ p0: 1, why: first.fatal ? 'key' : 'down' }], total: 0, got: 0, dup: 0 };
  total = first.total; const pages = Math.ceil(total / 1000);
  const eat = (x) => x.items.forEach(it => {
    got++; Object.keys(it).forEach(f => fields.add(f));
    const la0 = Number(it.latitude), lo0 = Number(it.longitude), okXy = la0 > 32 && la0 < 39.5 && lo0 > 124 && lo0 < 132;
    let k = brkAddrKey(it.lctnLotnoAddr, it.lctnRoadNmAddr); const h = brkHash(it.estblRegNo);
    /* 주소로 읍면동을 못 정하면(괄호 동 없는 도로명 등) 시도·시군구 + 약 500m 격자 좌표로 묶음 — 권역 만들기가 같은 시군구의 가장 가까운 동에 붙임(개별 좌표·주소는 남기지 않음) */
    if (okXy && !RESOLVE(k).code) { const p = (k.split('~').find(x => x) || '').split('|'); k = [p[0] || '', p[1] || '', '@' + (Math.round(la0 * 200) / 200).toFixed(3) + ',' + (Math.round(lo0 * 200) / 200).toFixed(3)].join('|') + '~'; }
    const d = String(it.crtrYmd || it.referenceDate || '').slice(0, 10); if (d) days[d] = (days[d] || 0) + 1;
    const ty = String(it.opbizLreaClscSe || '').slice(0, 20); const c = cat.opbizLreaClscSe || (cat.opbizLreaClscSe = {}); c[ty] = (c[ty] || 0) + 1;
    if (seen.has(h)) { dup++; return; }
    seen.set(h, k);
    const K = keys[k] || (keys[k] = { n: 0, la: 0, lo: 0, c: 0, h: [] });
    K.n++; K.h.push(h);
    if (okXy) { K.la += la0; K.lo += lo0; K.c++; }
  });
  eat(first);
  for (let p = 2; p <= pages; p += 5) {
    const batch = []; for (let q = p; q < p + 5 && q <= pages; q++) batch.push(q);
    const res = await Promise.all(batch.map(pdPage));
    res.forEach((x, i) => { if (x.ok) eat(x); else bad.push({ p0: batch[i], why: 'down' }); });
    console.log(`표준데이터 ${batch[0]}~${batch[batch.length - 1]}/${pages}쪽 · 누적 ${got}/${total}`);
  }
  return { keys, seen, cat, days, fields: [...fields].sort(), bad, total, got, dup };
}

async function vwAll(sggs) {
  const probe = await gas({ action: 'brkCensusVw', q: [{ ld: '11680', p: 1 }] }, 2);
  const r0 = probe && probe.res && probe.res[0];
  if (!r0 || !r0.ok || !r0.total) return { ok: false, why: r0 ? `브이월드 응답 http ${r0.http} · ${r0.err || r0.msg || ''} ${r0.head || ''}`.trim() : '서버 호출 실패', probe: r0 || null };
  const status = new Map(), bySgg = {}, stTotal = {}, fields = new Set(r0.fields || []);
  let queue = sggs.concat(OLD_SGG).map(ld => ({ ld, p: 1 })), calls = 0, fail = 0;
  while (queue.length) {
    const batch = queue.splice(0, 8);
    const j = await gas({ action: 'brkCensusVw', q: batch }, 3); calls++;
    if (!j) { fail += batch.length; continue; }
    j.res.forEach(x => {
      if (!x.ok) { fail++; return; }
      (x.fields || []).forEach(f => fields.add(f));
      const S = bySgg[x.ld] || (bySgg[x.ld] = { total: x.total, st: {} });
      Object.entries(x.st || {}).forEach(([s, o]) => {
        S.st[s] = (S.st[s] || 0) + o.n; stTotal[s] = (stTotal[s] || 0) + o.n;
        o.h.forEach(h => status.set(h, s));
      });
      if (x.p === 1 && x.total > 1000) for (let p = 2; p <= Math.ceil(x.total / 1000); p++) queue.push({ ld: x.ld, p });
    });
    if (calls % 10 === 0) console.log(`브이월드 ${calls}번 호출 · 남은 ${queue.length}`);
  }
  return { ok: true, status, bySgg, stTotal, calls, fail, fields: [...fields].sort() };
}

async function main() {
  if (MODE === 'direct' && !DKEY) { console.log('저장소 비밀값 DATA_GO_KR_KEY 가 없어요 — 대표가 공공데이터포털 일반 인증키를 calc 저장소 Secrets 에 넣어야 해요'); process.exitCode = 1; return; }
  if (MODE !== 'direct' && (!api || !tok)) { console.log('서버 주소·PUSH_TOKEN 없음 — 건너뜀'); process.exitCode = 1; return; }
  const emd = JSON.parse(fs.readFileSync(path.join(root, 'data/agent-emd.json'), 'utf8'));
  const pd = MODE === 'direct' ? await pdDirect() : await pdAll();
  if (pd.bad.some(b => b.why === 'key')) { console.log('인증키가 이 자료(전국공인중개사사무소표준데이터)에 활용 신청되지 않았거나 틀려요 — 공공데이터포털에서 활용 신청 필요'); process.exitCode = 1; return; }
  const vw = NO_VW || !api || !tok ? { ok: false, why: NO_VW ? '--no-vw' : '서버 토큰 없음' } : await vwAll(Object.keys(emd.sgg));
  /* 영업 상태 대조: 브이월드에 있고 '영업' 이 아닌 사무소는 뺌. 브이월드에 없는 사무소는 남기되 수를 기록 */
  let closed = 0, vwMissing = 0, vwOpen = 0;
  const keys = {};
  Object.entries(pd.keys).forEach(([k, o]) => {
    let n = 0, cl = 0, miss = 0;
    o.h.forEach(h => {
      if (vw.ok) {
        const s = vw.status.get(h);
        if (s == null) miss++;
        else if (!/영업/.test(s)) { cl++; return; }
        else vwOpen++;
      }
      n++;
    });
    closed += cl; vwMissing += miss;
    keys[k] = { n, closed: cl, vwMiss: miss, la: o.c ? +(o.la / o.c).toFixed(5) : null, lo: o.c ? +(o.lo / o.c).toFixed(5) : null };
  });
  const daysSorted = Object.keys(pd.days).sort();
  const out = {
    src: '공공데이터포털 전국공인중개사사무소표준데이터(tn_pubr_public_med_office_api, data.go.kr 15123990 계열) — 서버 brkCensus 로 쪽마다 받아 숫자만 집계',
    run: new Date().toISOString(), apiTotal: pd.total, received: pd.got, dupRemoved: pd.dup, unique: pd.seen.size,
    crtrYmd: { min: daysSorted[0] || '', max: daysSorted[daysSorted.length - 1] || '', top: Object.entries(pd.days).sort((a, b) => b[1] - a[1]).slice(0, 5) },
    fields: pd.fields, cat: pd.cat, badPages: pd.bad,
    vworld: vw.ok ? { ok: true, calls: vw.calls, fail: vw.fail, statusTotals: vw.stTotal, bySgg: Object.fromEntries(Object.entries(vw.bySgg).map(([k, v]) => [k, v])), fields: vw.fields, matchedOpen: vwOpen, closedRemoved: closed, notInVworld: vwMissing }
      : { ok: false, why: vw.why, probe: vw.probe || null },
    keys
  };
  out.sha256 = crypto.createHash('sha256').update(JSON.stringify(out.keys)).digest('hex');
  fs.mkdirSync(path.join(root, 'out'), { recursive: true });
  fs.writeFileSync(path.join(root, 'out/agent-census.json'), JSON.stringify(out));
  console.log(`끝: API 전체 ${pd.total} · 받은 ${pd.got} · 중복 뺀 ${pd.seen.size} · 영업 아님 제외 ${closed} · 브이월드 ${vw.ok ? '대조함' : '못 함(' + vw.why + ')'} · 주소 묶음 ${Object.keys(keys).length}`);
  if (pd.got < pd.total * 0.98) { console.log('받은 수가 전체의 98% 미만 — 실패로 처리'); process.exitCode = 1; }
}
if (require.main === module) main();
module.exports = { gas, brkAddrKey, brkHash };
