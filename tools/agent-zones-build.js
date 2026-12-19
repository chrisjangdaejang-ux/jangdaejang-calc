#!/usr/bin/env node
/* 전국 중개사 노출 권역 만들기(engine #416 — 대표 12/19 승인, 설계 정본 engine #44 댓글 7857974820).
   입력: 집계 결과(tools/agent-census.js 가 만든 out/agent-census.json — 주소 앞부분별 사무소 수, 숫자만) + data/agent-emd.json(행정안전부 법정동코드 읍·면·동)
   출력:
     data/agent-census.json  — 읍·면·동 코드별 사무소 수(공식 집계 정규화본, 0곳 포함) + 미배정 수·기준일·원천·SHA256
     data/agent-zones.json   — 권역 표(권역 ID·이름·시도·시군구·A/B/C·포함 읍면동·사무소 수·자료일·검증 상태)
     data/agent-zone-map.json — 화면·서버가 쓰는 작은 표(권역 ID → [시군구, 이름, 수, 시도], 시군구별 읍면동 이름 → 권역)
   분류: 서울 25개 구 또는 시군구 800곳 이상 = A(읍면동 단위로 잘게), 300~799 = B(생활권 2~4개), 300 미만 = C(시군구 전체 하나).
         권역 하나 목표 100~250곳(A 는 250 넘으면 다시 나눔, B 는 최대 4개), 읍면동 하나는 권역 하나에만.
   나누는 법: 읍면동 가운데 점(그 동 사무소 좌표 평균 → 없으면 아파트 위치 가운데 점)으로 가장 길게 퍼진 방향을 찾아 사무소 수 절반에서 자르기를 되풀이(가까운 동끼리 묶임).
             가운데 점이 없는 동(사무소 0곳·아파트 없음)은 같은 시군구에서 코드가 가장 가까운 동의 권역에 붙이고 '좌표 없음' 표시.
   예전 주소(인천 중구·동구·서구, 화성시, 광주광역시·전라남도, 부천시·군위군 등)는 동 이름으로 새 코드 하나에만 맞을 때만 배정 — 여러 곳이면 미배정(자동 합산 안 함).
   사용: node tools/agent-zones-build.js out/agent-census.json [--reg out/agent-reg.json]   |   node tools/agent-zones-build.js --check-census out/agent-census.json */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const RULE = { A_MIN: 800, B_MIN: 300, MAX: 250, TARGET: [100, 250], REVIEW: 300, B_MAX_ZONES: 4 };
const SIDO_ALIAS = {
  '서울특별시': '11', '서울시': '11', '서울': '11', '부산광역시': '26', '부산': '26', '대구광역시': '27', '대구': '27', '인천광역시': '28', '인천': '28',
  '광주광역시': '12', '광주': '12', '전라남도': '12', '전남': '12', '전남광주통합특별시': '12', '대전광역시': '30', '대전': '30', '울산광역시': '31', '울산': '31',
  '세종특별자치시': '36', '세종시': '36', '세종': '36', '경기도': '41', '경기': '41', '충청북도': '43', '충북': '43', '충청남도': '44', '충남': '44',
  '경상북도': '47', '경북': '47', '경상남도': '48', '경남': '48', '제주특별자치도': '50', '제주도': '50', '제주': '50',
  '강원도': '51', '강원특별자치도': '51', '강원': '51', '전라북도': '52', '전북특별자치도': '52', '전북': '52'
};
/* 2026 개편 등으로 없어진 시군구 이름 → 이어받은 새 시군구 코드(동 이름으로 하나에만 맞을 때만 씀) */
const OLD_SGG = { '28|중구': ['28125', '28155'], '28|동구': ['28125'], '28|서구': ['28275', '28290'], '28|남구': ['28177'] };

function loadEmd() { return JSON.parse(fs.readFileSync(path.join(root, 'data/agent-emd.json'), 'utf8')); }
function makeResolver(E) {
  const byName = {};
  Object.entries(E.emd).forEach(([c, n]) => { (byName[n] = byName[n] || []).push(c); });
  const sggOf = c => E.sgg[c.slice(0, 5)] || '';
  function one(sd, sg, em) {
    const sido = SIDO_ALIAS[sd] || '';
    let cands = byName[em] || [];
    if (!cands.length) { const em2 = em.replace(/\d+(동)$/, '$1').replace(/제(\d)/, '$1'); if (em2 !== em) cands = byName[em2] || []; }
    if (!cands.length) return { why: 'noname' };
    const inSido = sido ? cands.filter(c => c.slice(0, 2) === sido) : [];
    const tries = [];
    if (sg) {
      tries.push(inSido.filter(c => sggOf(c) === sg));
      tries.push(inSido.filter(c => sggOf(c).startsWith(sg + ' ')));
      if (OLD_SGG[sido + '|' + sg]) tries.push(inSido.filter(c => OLD_SGG[sido + '|' + sg].indexOf(c.slice(0, 5)) >= 0));
      tries.push(cands.filter(c => sggOf(c) === sg || sggOf(c).startsWith(sg + ' ')));   // 시도가 바뀐 곳(군위군 등)
    } else tries.push(inSido);
    for (const t of tries) { if (t.length === 1) return { code: t[0] }; if (t.length > 1) return { why: 'ambiguous', n: t.length }; }
    return { why: 'nosgg' };
  }
  /** 'lot~road' → {code} | {why, sgg} */
  return function resolve(key) {
    const parts = String(key).split('~');
    let last = { why: 'empty' };
    for (const p of parts) {
      if (!p) continue;
      const [sd, sg, em] = p.split('|');
      if (!em || em === '?') { last = { why: 'noemd', sd, sg }; continue; }
      const r = one(sd, sg || '', em);
      if (r.code) return r;
      last = Object.assign(r, { sd, sg });
    }
    /* 미배정이라도 시군구는 알 수 있으면 표시 */
    const sido = SIDO_ALIAS[last.sd] || '';
    const sggCodes = Object.keys(E.sgg).filter(c => c.slice(0, 2) === sido && (E.sgg[c] === (last.sg || '') || (sido === '36' && !last.sg)));
    return Object.assign(last, { sgg: sggCodes.length === 1 ? sggCodes[0] : '' });
  };
}

function sggCands(E, sd, sg) {
  const sido = SIDO_ALIAS[sd] || '', all = Object.keys(E.sgg).filter(c => c.slice(0, 2) === sido);
  if (sido === '36') return all;
  let c = all.filter(g => E.sgg[g] === sg); if (c.length) return c;
  c = all.filter(g => E.sgg[g].startsWith(sg + ' ')); if (c.length) return c;
  if (OLD_SGG[sido + '|' + sg]) return OLD_SGG[sido + '|' + sg];
  return Object.keys(E.sgg).filter(g => E.sgg[g] === sg || E.sgg[g].startsWith(sg + ' '));
}
function normalize(census, E, apt) {
  const resolve = makeResolver(E), counts = {}, xy = {}, unassigned = {}, why = {}, grid = [];
  Object.keys(E.emd).forEach(c => { counts[c] = 0; });
  let assigned = 0, un = 0, closed = 0, byXy = 0;
  Object.entries(census.keys).forEach(([k, o]) => {
    closed += o.closed || 0;
    if (!o.n) return;
    if (/\|@[\d.]+,[\d.]+~?$/.test(k.split('~')[0])) { grid.push([k, o]); return; }
    const r = resolve(k);
    if (r.code) {
      counts[r.code] += o.n; assigned += o.n;
      if (o.la && o.lo) { const p = xy[r.code] || (xy[r.code] = [0, 0, 0]); p[0] += o.lo * o.n; p[1] += o.la * o.n; p[2] += o.n; }
    } else {
      un += o.n; const g = r.sgg || '?'; unassigned[g] = (unassigned[g] || 0) + o.n; why[r.why] = (why[r.why] || 0) + o.n;
    }
  });
  const cxy = {}; Object.entries(xy).forEach(([c, p]) => { cxy[c] = [+(p[0] / p[2]).toFixed(5), +(p[1] / p[2]).toFixed(5)]; });
  /* 2차: 주소로 못 정한 사무소(약 500m 격자) → 같은 시군구 안 가장 가까운 읍면동 가운데 점(1차 사무소 좌표 평균 → 없으면 아파트 위치) — 동 경계 근사 */
  const bySggC = {}; Object.keys(E.emd).forEach(c => { const p = cxy[c] || (apt && apt[c]); if (p) (bySggC[c.slice(0, 5)] = bySggC[c.slice(0, 5)] || []).push([c, p]); });
  grid.forEach(([k, o]) => {
    const [sd, sg, cell] = k.split('~')[0].split('|'), [la, lo] = cell.slice(1).split(',').map(Number);
    const gs = sggCands(E, sd, sg || ''), kx = Math.cos(la * Math.PI / 180);
    let best = '', d = Infinity;
    gs.forEach(g => (bySggC[g] || []).forEach(([c, p]) => { const dd = ((p[0] - lo) * kx) ** 2 + (p[1] - la) ** 2; if (dd < d) { d = dd; best = c; } }));
    if (best) { counts[best] += o.n; assigned += o.n; byXy += o.n; }
    else { un += o.n; const g = gs.length === 1 ? gs[0] : '?'; unassigned[g] = (unassigned[g] || 0) + o.n; why.noxy = (why.noxy || 0) + o.n; }
  });
  return { counts, cxy, unassigned, why, assigned, un, closed, byXy };
}

function aptCenters(E) {
  const out = {}, dir = path.join(root, 'assets/dong');
  const idx = {}; Object.entries(E.emd).forEach(([c, n]) => { idx[c.slice(0, 5) + '|' + n] = c; });
  if (!fs.existsSync(dir)) return out;
  fs.readdirSync(dir).filter(f => /\.json$/.test(f)).forEach(f => {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    Object.entries(j.rows || {}).forEach(([k, v]) => { const c = idx[k] || idx[k.split(' ')[0]]; if (c && !out[c]) out[c] = [v[0], v[1]]; });
  });
  return out;
}

/* 사무소 수 절반에서 자르기 되풀이 */
function bisect(nodes, max, maxParts) {
  const parts = [nodes];
  const weight = g => g.reduce((s, x) => s + x.n, 0);
  for (let guard = 0; guard < 500; guard++) {
    parts.sort((a, b) => weight(b) - weight(a));
    const gi = parts.findIndex(p => p.length >= 2 && weight(p) > max);   // 한 동뿐인 큰 묶음은 건너뛰고 나눌 수 있는 가장 큰 묶음
    if (gi < 0 || (maxParts && parts.length >= maxParts)) break;
    const g = parts[gi];
    const lat0 = g.reduce((s, x) => s + x.p[1], 0) / g.length, k = Math.cos(lat0 * Math.PI / 180);
    const W = g.map(x => x.n + 0.5), sw = W.reduce((a, b) => a + b, 0);
    const mx = g.reduce((s, x, i) => s + W[i] * x.p[0] * k, 0) / sw, my = g.reduce((s, x, i) => s + W[i] * x.p[1], 0) / sw;
    let sxx = 0, syy = 0, sxy = 0;
    g.forEach((x, i) => { const dx = x.p[0] * k - mx, dy = x.p[1] - my; sxx += W[i] * dx * dx; syy += W[i] * dy * dy; sxy += W[i] * dx * dy; });
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
    const s = g.map(x => ({ x, t: (x.p[0] * k - mx) * ux + (x.p[1] - my) * uy })).sort((a, b) => a.t - b.t || a.x.code.localeCompare(b.x.code));
    const half = weight(g) / 2; let acc = 0, cut = 1, best = Infinity;
    for (let i = 0; i < s.length - 1; i++) { acc += s[i].x.n; const d = Math.abs(acc - half); if (d < best) { best = d; cut = i + 1; } }
    parts.splice(gi, 1);
    parts.push(s.slice(0, cut).map(o => o.x), s.slice(cut).map(o => o.x));
  }
  return parts;
}

function shortSgg(sd, name) {
  if (sd === '36') return '세종';
  const t = name.split(' ');
  if (t.length === 2) return t[0].replace(/시$/, '') + ' ' + t[1];
  return /시$/.test(name) && name.length > 2 ? name.replace(/시$/, '') : name;
}

let REG = null;
/** 국토부 중개사무소 등록현황(odcloud 줄) → { 시군구코드: 사무소 수 }. 칸 이름을 모르므로 시도·시군구 이름 칸과 수 칸을 찾아 읽음(분사무소는 뺌) */
function parseReg(j, E) {
  const rows = (j && j.rows) || [], out = {}, miss = [];
  if (!rows.length) return null;
  const keys = Object.keys(rows[0]);
  const kSd = keys.find(k => /시도|광역/.test(k)), kSg = keys.find(k => /시군구|시·군·구|자치구/.test(k));
  const kTot = keys.find(k => /^(합계|계|총계|전체)/.test(k) || /사무소\s*수|합계/.test(k));
  const kParts = keys.filter(k => /공인중개사|중개인|법인/.test(k) && !/분사무소|소속|보조/.test(k));
  rows.forEach(r => {
    const sd = String(r[kSd] || '').trim(), sg = String(r[kSg] || '').trim();
    if (!sg || /^(계|합계|소계)$/.test(sg)) return;
    const n = kTot ? Number(String(r[kTot]).replace(/[^\d]/g, '')) : kParts.reduce((t, k) => t + (Number(String(r[k]).replace(/[^\d]/g, '')) || 0), 0);
    const gs = sggCands(E, sd, sg);
    if (gs.length === 1) out[gs[0]] = (out[gs[0]] || 0) + n; else miss.push(sd + ' ' + sg + '(' + gs.length + ')');
  });
  return { counts: out, fields: { sido: kSd, sgg: kSg, total: kTot || kParts.join('+') }, miss };
}
function build(census, opt) {
  opt = opt || {};
  REG = opt.reg ? opt.reg.counts : null;
  const E = loadEmd(), apt = aptCenters(E), N = normalize(census, E, apt);
  const crtr = (census.crtrYmd && census.crtrYmd.max) || '';
  const bySgg = {};
  Object.keys(E.emd).forEach(c => { (bySgg[c.slice(0, 5)] = bySgg[c.slice(0, 5)] || []).push(c); });
  const zones = [], sgg = {};
  Object.keys(bySgg).sort().forEach(g => {
    const sd = g.slice(0, 2), codes = bySgg[g].sort(), name = E.sgg[g] || (sd === '36' ? '세종시' : g);
    const n = codes.reduce((s, c) => s + N.counts[c], 0), un = N.unassigned[g] || 0;
    /* 분류 기준 수: 국토부 등록현황(시군구 공식 수)이 있으면 그것, 없으면 표준데이터 수. 표준데이터에 이 시군구 사무소가 하나도 없으면 '세부 분할 자료 대기' — 시군구 전체 1권역(지금과 같은 노출) */
    const regN = REG && REG[g] != null ? REG[g] : null, basis = regN != null ? regN : n + un, pending = n + un === 0;
    const cls = sd === '11' || basis >= RULE.A_MIN ? 'A' : basis >= RULE.B_MIN ? 'B' : 'C';
    const thin = !pending && cls !== 'C' && n < basis * 0.5;   // 읍면동을 아는 사무소가 절반도 안 되면 나누지 않고 대기(잘못 나누는 것보다 시군구 전체가 안전)
    const S = sgg[g] = { name, sido: E.sido[sd], cls, n, unassigned: un, regN, basis: regN != null ? '등록현황' : '표준데이터', pending: pending || thin, zones: [] };
    const scale = n > 0 ? Math.max(1, basis / n) : 1;   // 읍면동을 아는 사무소가 일부(미배정·등록현황과 차이)면 그만큼 권역 크기 기준을 줄임(나머지도 같은 분포라고 봄)
    let groups;
    if (cls === 'C' || pending || thin) groups = [codes];
    else {
      const pos = c => N.cxy[c] || apt[c] || null;
      let nodes = codes.filter(c => pos(c)).map(c => ({ code: c, n: N.counts[c], p: pos(c) }));
      const wPos = nodes.reduce((t, x) => t + x.n, 0);
      if (nodes.length < 2 || wPos < n * 0.9) {   // 좌표가 모자라면 코드 순서(읍·면·동 번호는 대체로 이웃끼리 이어짐)로 자르기
        nodes = codes.map((c, i) => ({ code: c, n: N.counts[c], p: [127 + i * 1e-3, 36] })); S.byCode = true;
      }
      const max = (cls === 'A' ? RULE.MAX : Math.max(RULE.MAX, Math.ceil(basis / 3))) / scale;
      groups = bisect(nodes, max, cls === 'B' ? RULE.B_MAX_ZONES : 0).map(p => p.map(x => x.code));
      if (!groups.length || !groups[0].length) groups = [codes.slice()];
      const zoneOf = {}; groups.forEach((gr, i) => gr.forEach(c => { zoneOf[c] = i; }));
      const placed = Object.keys(zoneOf).sort();
      codes.filter(c => zoneOf[c] == null).forEach(c => {     // 좌표 없는 동: 코드가 가장 가까운 동의 권역
        let best = placed[0], d = Infinity;
        placed.forEach(p => { const x = Math.abs(Number(p) - Number(c)); if (x < d) { d = x; best = p; } });
        groups[zoneOf[best]].push(c); zoneOf[c] = zoneOf[best]; S.noXy = (S.noXy || 0) + 1;
      });
    }
    groups = groups.map(gr => gr.sort()).sort((a, b) => a[0].localeCompare(b[0]));
    const noXySet = new Set(codes.filter(c => !(N.cxy[c] || apt[c])));
    groups.forEach((gr, i) => {
      const id = groups.length === 1 ? g : g + '-' + String(i + 1).padStart(2, '0');
      const zn = gr.reduce((s, c) => s + N.counts[c], 0);
      const top = gr.slice().sort((a, b) => N.counts[b] - N.counts[a] || a.localeCompare(b));
      const label = groups.length === 1 ? (cls === 'C' ? shortSgg(sd, name) + ' 전체' : shortSgg(sd, name) + ' 전체')
        : shortSgg(sd, name) + ' ' + top.slice(0, 3).sort().map(c => E.emd[c]).join('·') + (gr.length > 3 ? ` 외 ${gr.length - 3}곳` : '');
      const notes = [];
      if (cls !== 'C' && S.byCode) notes.push('동 가운데 점이 모자라 읍·면·동 코드 순서로 나눔');
      else if (cls !== 'C' && gr.some(c => noXySet.has(c))) notes.push('좌표 없는 동(사무소 0곳 등)은 코드가 가장 가까운 동의 권역에 붙임');
      let exceptionReason = '';
      if (zn >= RULE.REVIEW || (cls === 'A' && zn > RULE.MAX)) {
        exceptionReason = gr.length === 1 ? `한 동(${E.emd[gr[0]]})에 ${zn}곳 — 법정동보다 작게 나눌 공식 단위가 없어 단독 권역(행정동·생활권 분할은 6개월 검토 때)`
          : cls === 'B' ? `생활권 분할 최대 ${RULE.B_MAX_ZONES}개 규칙 — 6개월 검토 때 재분할 검토` : `좌표 없는 동을 붙인 뒤 ${RULE.MAX}곳을 넘음 — 6개월 검토`;
      }
      if (cls === 'C' && zn >= RULE.REVIEW) exceptionReason = '시군구 전체';
      if ((pending || thin) && basis >= RULE.B_MIN) exceptionReason = `세부 분할 자료 대기 — 기준 ${basis}곳(읍면동 분포 자료가 들어오면 나눔)`;
      zones.push({ id, name: label, sido: E.sido[sd], sgg: g, sggName: name, cls, n: zn, members: gr.map(c => [c, E.emd[c], N.counts[c]]),
        verify: pending || thin ? '세부 분할 자료 대기(' + (pending ? '표준데이터에 이 시군구 사무소 없음' : `읍면동을 아는 사무소 ${n}곳/${basis}곳`) + (regN != null ? ` · 등록현황 ${regN}곳` : '') + ') — 시군구 전체 1권역' : '공식 집계(표준데이터' + (regN != null ? '·등록현황 시군구 수' : '') + ')' + (census.vworld && census.vworld.ok ? '·브이월드 영업 상태 대조' : ''),
        pending: pending || thin, est: Math.round(zn * scale), regN: groups.length === 1 ? regN : null, note: notes.join(' · '), exceptionReason });
      S.zones.push(id);
    });
  });
  const clsCount = { A: 0, B: 0, C: 0 }; Object.values(sgg).forEach(s => { clsCount[s.cls]++; });
  const version = (crtr || census.run || '').slice(0, 10) + '.v1';
  const srcSha = census.sha256 || crypto.createHash('sha256').update(JSON.stringify(census.keys)).digest('hex');
  const meta = {
    src: census.src, emdSrc: E.src, emdAt: E.at, emdSha256: E.srcSha256, sha256: srcSha, run: census.run, asOf: crtr,
    apiTotal: census.apiTotal, unique: census.unique, dupRemoved: census.dupRemoved, vworld: census.vworld && census.vworld.ok ? { ok: true, closedRemoved: census.vworld.closedRemoved, notInVworld: census.vworld.notInVworld } : { ok: false, why: census.vworld && census.vworld.why || '' }
  };
  const total = N.assigned + N.un;
  const zonesOut = {
    version, rule: RULE, ...meta,
    totals: { offices: total, assigned: N.assigned, unassigned: N.un, unassignedPct: total ? +(N.un * 100 / total).toFixed(2) : 0, unassignedWhy: N.why, byXy: N.byXy, sgg: Object.keys(sgg).length, cls: clsCount, zones: zones.length, emd: Object.keys(E.emd).length },
    sgg, zones
  };
  const counts = {
    version, ...meta, counts: N.counts, unassigned: N.unassigned, unassignedWhy: N.why, totals: zonesOut.totals,
    note: '읍·면·동 코드별 사무소 수(0곳 포함). 이름·전화·대표자·지번·등록번호 없음. 미배정 = 주소로 읍면동을 하나로 정할 수 없던 사무소(시군구 합계·권역 수에는 들어가지 않음)'
  };
  const map = { v: version, at: crtr, z: {}, d: {} };
  zones.forEach(z => { map.z[z.id] = [z.sgg, z.name, z.n]; });
  Object.entries(sgg).forEach(([g, s]) => {
    if (s.zones.length < 2) return;
    const d = map.d[g] = {};
    zones.filter(z => z.sgg === g).forEach(z => z.members.forEach(m => { d[m[1]] = z.id.slice(6); }));
  });
  return { zones: zonesOut, counts, map };
}

function main() {
  const a = process.argv.slice(2);
  if (a[0] === '--check-census') {
    const census = JSON.parse(fs.readFileSync(a[1], 'utf8'));
    const cur = JSON.parse(fs.readFileSync(path.join(root, 'data/agent-zones.json'), 'utf8'));
    const nb = build(census);
    const diff = Object.keys(nb.zones.sgg).filter(g => cur.sgg[g] && Math.abs(nb.zones.sgg[g].n - cur.sgg[g].n) > Math.max(20, cur.sgg[g].n * 0.1));
    console.log(`지금 권역 표 ${cur.version}(${cur.totals.offices}곳) ↔ 새 집계 ${nb.zones.version}(${nb.zones.totals.offices}곳) · 10% 넘게 바뀐 시군구 ${diff.length}곳: ${diff.slice(0, 30).map(g => cur.sgg[g].name + ' ' + cur.sgg[g].n + '→' + nb.zones.sgg[g].n).join(', ')}`);
    return;
  }
  if (!a[0]) { console.error('사용: node tools/agent-zones-build.js out/agent-census.json'); process.exitCode = 2; return; }
  const census = JSON.parse(fs.readFileSync(a[0], 'utf8'));
  const ri = a.indexOf('--reg'); let reg = null;
  if (ri > 0) { reg = parseReg(JSON.parse(fs.readFileSync(a[ri + 1], 'utf8')), loadEmd()); console.log('등록현황:', reg ? `시군구 ${Object.keys(reg.counts).length}곳 · 칸 ${JSON.stringify(reg.fields)} · 못 맞춘 ${reg.miss.length}: ${reg.miss.slice(0, 10).join(', ')}` : '줄 없음'); }
  const r = build(census, { reg });
  fs.writeFileSync(path.join(root, 'data/agent-zones.json'), JSON.stringify(r.zones));
  fs.writeFileSync(path.join(root, 'data/agent-census.json'), JSON.stringify(r.counts));
  fs.writeFileSync(path.join(root, 'data/agent-zone-map.json'), JSON.stringify(r.map));
  const t = r.zones.totals;
  const pend = Object.values(r.zones.sgg).filter(x => x.pending).length;
  console.log(`좌표로 붙인 사무소 ${t.byXy} · 세부 분할 자료 대기 시군구 ${pend}곳`);
  console.log(`권역 ${t.zones}개 · 시군구 ${t.sgg}(A ${t.cls.A} · B ${t.cls.B} · C ${t.cls.C}) · 사무소 ${t.offices}(배정 ${t.assigned} · 미배정 ${t.unassigned} = ${t.unassignedPct}%) · 기준일 ${r.zones.asOf}`);
}
if (require.main === module) main();
module.exports = { parseReg, build, makeResolver, bisect, RULE, SIDO_ALIAS, loadEmd };
