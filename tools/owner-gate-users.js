/* 비서톡 다수 가상 사용자 검사(대표 12/13 14:21 '내 것만 할 게 아니라 더 많은 사람을 동시에') — 보내기 전 검증 관문(owner-gate.js)의 한 항목.
   가상 사용자 N명(기본 50) — 사람마다 기기 저장 상태가 다름: 관심 단지 0~5개(공개 실거래 브리핑에 실제로 있는 단지 · 일부는 거래 없는 평형),
   관심 지역 전국 분산, 관심 종류(아파트·빌라·오피스텔·상가), 유형(소유자·전세입자·월세입자·무주택자·자영업자·중개사).
   사람마다 오늘 비서톡을 운영 화면 412px 로 열어:
   ① 원고가 펼쳐져 보이는지 ② 그 사람의 단지 블록이 맞는 단지·숫자인지(같은 날 공개 자료로 assistant-core myWeek 계산값과 글자 그대로 대조)
   ③ 단지가 없는 사람에게 빈 블록·어색한 문장(undefined·NaN·'내 단지' 빈칸)이 없는지 ④ 내부 메모·금지 문구가 화면에 없는지 ⑤ 표시 시간(원고가 보일 때까지)
   서버: 오늘 원고 접수만 흉내(보내기 전이라), 다른 서버 쓰기는 보내지 않음(표시 확인 ACK·AI 요청 없음 — OpenAI 비용 0). 관심 단지 이름이 서버 요청에 실리면 실패.
   사진: 표본 3장만(단지 0개·2개·5개). 실패율이 0이 아니면 관문 실패(보내지 않음). */
'use strict';
const fs = require('fs'), path = require('path');
const A = require('../assets/assistant-core.js');

const TYPES = ['소유자', '전세입자', '월세입자', '무주택자', '자영업자', '중개사'];
const KINDS = ['아파트', '빌라', '오피스텔', '상가'];
const BAD = /undefined|NaN|\bnull\b|\[object|\{\{|내 단지 이번 주\s*$|보유\s*목록|미확인으로|사례로\s*안내했|내부\s*메모/;
function rng(seed) { let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** 가상 사용자 만들기 — ix: data/brief/index.json, briefs: {g: 브리핑}. 같은 날이면 같은 사람들(재현 가능) */
function makeUsers(ix, briefs, today, n) {
  const R = rng('jdj-users-' + today), pick = a => a[Math.floor(R() * a.length)];
  const areas = (ix && Array.isArray(ix.areas) ? ix.areas : []).filter(a => a && /^\d{5}$/.test(String(a.g)));
  const bySd = {}; areas.forEach(a => { (bySd[a.sd || '-'] = bySd[a.sd || '-'] || []).push(a); });
  const sds = Object.keys(bySd);
  const withDj = areas.filter(a => briefs[a.g] && (briefs[a.g].trades || []).length);
  const users = [];
  for (let i = 0; i < n; i++) {
    const type = TYPES[i % TYPES.length], kind = KINDS[Math.floor(i / TYPES.length) % KINDS.length];
    const k = kind === '아파트' || type === '소유자' ? i % 6 : (i % 3 === 0 ? 1 : 0);   // 아파트 관심·소유자는 0~5곳, 나머지는 대부분 0곳
    const home = pick(bySd[sds[i % sds.length]] || areas) || areas[0];
    const watch = [], used = {};
    for (let j = 0; j < k && withDj.length; j++) {
      const a = j === 0 && briefs[home.g] && (briefs[home.g].trades || []).length ? home : pick(withDj), S = briefs[a.g];
      const t = pick(S.trades || []); if (!t || !t.a || !t.b) continue;
      const key = a.g + '|' + t.a; if (used[key]) continue;   // 화면도 같은 구·단지 이름은 한 번만 used[key] = 1;
      /* 셋 중 하나는 같은 단지 다른 평형(그 평형은 이번 주 거래 없음 — '이번 주 새 거래 없음' 문장 확인용) */
      /* 관심 단지 저장 모양(watch-core)은 시·도 칸이 영문·숫자 코드 — 공개 index 의 '서울' 같은 한글을 넣으면 기기가 버림(12/13 첫 운영 검사 50명 블록 빈칸의 원인) */
      watch.push({ sd: /^[0-9A-Za-z_-]{1,12}$/.test(String(a.sd || '')) ? String(a.sd) : 'k' + String(a.g).slice(0, 2), code: String(a.g), dong: t.d || '', apt: t.a, band: (i + j) % 3 === 2 ? '999' : String(t.b) });
    }
    users.push({ id: 'U' + String(i + 1).padStart(2, '0'), type, kind, areas: home ? [{ g: String(home.g), n: home.n || home.g, sd: home.sd || '' }] : [], watch });
  }
  return users;
}
/** 화면이 그릴 블록 줄(기대값) — 화면과 같은 함수·같은 자료·빈 기록 */
function expected(u, briefs, today) { const r = A.myWeek(u.watch.slice(0, 5), briefs, {}, today); return r.card ? r.card.list : []; }

async function usersCheck(c, site, outDir, o) {
  o = o || {};
  const today = c.date, N = o.n || 50, DATA = (o.data || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/') + 'data/brief/';
  let pw; try { pw = require('playwright'); } catch (e) { return [{ id: '⑥ 가상 사용자', ok: false, why: 'playwright 없음' }]; }
  const get = async u => { try { const r = await (o.fetch || fetch)(u, { signal: AbortSignal.timeout(20000) }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  const ix = o.ix || await get(DATA + 'index.json'); if (!ix) return [{ id: '⑥ 가상 사용자', ok: false, why: '공개 자료 index 를 받지 못함' }];
  const briefs = o.briefs || {};
  if (!o.briefs) { const gs = (ix.areas || []).map(a => String(a.g)).filter(g => /^\d{5}$/.test(g)).slice(0, 60); for (const g of gs) { const S = await get(DATA + g + '.json'); if (S && S.g === g) briefs[g] = S; } }
  const users = makeUsers(ix, briefs, today, N);
  fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });
  const br = await pw.chromium.launch(), rows = [], SAMPLE = { 0: 1, 2: 1, 5: 1 }, shot = {};
  const one = async u => {
    const ctx = await br.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(s => { try { localStorage.setItem('jdj_assistant_preview', '1'); localStorage.setItem('jdj_ai_runner', '1'); localStorage.setItem('jdj_watch', JSON.stringify(s.watch)); localStorage.setItem('jdj_asst', JSON.stringify({ areas: s.areas, topics: [], apts: [], allApts: true })); } catch (e) {} }, u);
    const posts = [];
    await ctx.route(/script\.google\.com|workers\.dev/, r => { const b = r.request().postData() || ''; if (r.request().method() === 'POST') posts.push(b);
      if (/"action":"ownerToday"/.test(b)) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, fresh: true, mid: c.id, msha: c.sha256, day: c.date }) });
      if (r.request().method() === 'POST') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
      return r.continue(); });
    await ctx.route(/\/assistant\/owner-msg\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(c) }));
    if (o.route) await o.route(ctx);
    const pg = await ctx.newPage(), t0 = Date.now(), errs = [];
    pg.on('pageerror', e => errs.push(String(e && e.message).slice(0, 100)));
    const fails = []; let ms = null, v = null;
    try {
      await pg.goto(site.replace(/\/?$/, '/') + 'assistant/', { waitUntil: 'load', timeout: 60000 });
      const seen = await pg.waitForSelector('#chat .gb.bot.om', { timeout: 30000 }).then(() => true).catch(() => false); ms = Date.now() - t0;
      const exp = expected(u, briefs, today);
      if (exp.length) await pg.waitForSelector('#chat .gb.bot.om .omdj', { timeout: 20000 }).catch(() => null); else await pg.waitForTimeout(3000);
      v = await pg.evaluate(() => { const e = document.querySelector('#chat .gb.bot.om'), b = e && e.querySelector('.omdj');
        return { om: !!e, closed: !!(e && e.closest('details:not([open])')), wide: document.documentElement.scrollWidth > window.innerWidth + 1, lines: b ? Array.from(b.querySelectorAll('li')).map(x => x.innerText.trim()) : [], omText: e ? e.innerText : '', chat: (document.querySelector('#chat') || {}).innerText || '' }; });
      if (!seen || !v.om) fails.push('① 원고 안 보임'); else if (v.closed) fails.push('① 접힌 채'); else if (v.wide) fails.push('① 가로 넘침');
      if (JSON.stringify(v.lines) !== JSON.stringify(exp)) fails.push('② 단지 블록이 자료 계산과 다름: 화면 ' + JSON.stringify(v.lines).slice(0, 160) + ' / 자료 ' + JSON.stringify(exp).slice(0, 160));
      if (!exp.length && /내 단지 이번 주/.test(v.omText)) fails.push('③ 단지가 없는데 블록이 보임');
      const bad = BAD.exec(v.chat); if (bad) fails.push('③④ 어색·금지 문구: ' + bad[0]);
      if (u.watch.some(w => posts.some(p => p.indexOf(w.apt) >= 0))) fails.push('관심 단지 이름이 서버 요청에 실림');
      if (errs.length) fails.push('화면 오류: ' + errs[0]);
      const nk = Math.min(5, u.watch.length);
      if (SAMPLE[nk] && !shot[nk]) { shot[nk] = 1; await pg.evaluate(() => { const e = document.querySelector('#chat .gb.bot.om'); if (e) e.scrollIntoView({ block: 'start' }); }).catch(() => null); await pg.waitForTimeout(300); await pg.screenshot({ path: path.join(outDir, 'shots', `users-${u.id}-${nk}곳.png`) }).catch(() => null); }
    } catch (e) { fails.push('오류: ' + String(e && e.message || e).slice(0, 100)); }
    await ctx.close();
    rows.push({ id: u.id, type: u.type, kind: u.kind, n: u.watch.length, ms, ok: !fails.length, fails });
  };
  try { const q = users.slice(); const W = Math.max(1, o.par || 5); await Promise.all(Array.from({ length: W }, async () => { while (q.length) await one(q.shift()); })); }
  finally { await br.close(); }
  rows.sort((a, b) => a.id.localeCompare(b.id));
  const bad = rows.filter(r => !r.ok), ms = rows.map(r => r.ms).filter(x => x != null).sort((a, b) => a - b), p95 = ms.length ? ms[Math.min(ms.length - 1, Math.floor(ms.length * 0.95))] : null;
  fs.writeFileSync(path.join(outDir, 'users.json'), JSON.stringify({ today, n: rows.length, fail: bad.length, p95, rows }, null, 1));
  const byN = {}; rows.forEach(r => { byN[r.n] = (byN[r.n] || 0) + 1; });
  return [{ id: `⑥ 가상 사용자 ${rows.length}명(412px)`, ok: rows.length >= N && !bad.length,
    why: `실패 ${bad.length}명 · 표시 p95 ${p95 == null ? '-' : (p95 / 1000).toFixed(1) + '초'} · 단지 수 분포 ${Object.keys(byN).sort().map(k => k + '곳 ' + byN[k] + '명').join(', ')}` + (bad.length ? ' · ' + bad.slice(0, 3).map(r => r.id + ' ' + r.fails[0]).join(' / ') : ''),
    shot: 'shots/users-*.png · users.json' }];
}
module.exports = { usersCheck, makeUsers, expected, TYPES, KINDS, BAD };
