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
  if (!api || !tok) { console.log('서버 주소·PUSH_TOKEN 없음 — 건너뜀'); process.exitCode = 1; return; }
  const emd = JSON.parse(fs.readFileSync(path.join(root, 'data/agent-emd.json'), 'utf8'));
  const pd = await pdAll();
  const vw = NO_VW ? { ok: false, why: '--no-vw' } : await vwAll(Object.keys(emd.sgg));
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
module.exports = { gas };
