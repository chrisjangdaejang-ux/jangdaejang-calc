/* 비서톡 가상 사용자 50명 검사(대표 12/13 14:21 · 15:50 · 15:57 — '나만 테스트하면 확인하기 어려우니 가상사용자 50명 테스트') — 보내기 전 관문(owner-gate.js)의 ⑥.
   두 묶음: 단지가 저장된 40명(1·2·3·5곳, 내 집·전세/월세 사는 곳·사업장·관심 목록·최근 대화 단지·기억한 단지, 여러 지역, 아파트·빌라·오피스텔) +
   빈·오류 상태 10명(저장 없음 · 동의 안 함 · 지운 단지 · 이름이 바뀐 단지 · 최근 거래 없는 단지 · 자료 못 받음 · 오래된 기록 · 깨진 저장).
   사람마다 앱이 실제로 읽는 저장 칸(jdj_myhome · jdj_watch · jdj_amem · jdj_asst_thread · jdj_asst · jdj_mydj_wk)에 값을 실제로 넣고 운영 화면을 412px 로 열어:
   ① 원고가 펼쳐져 보이는지 ② '내 단지 이번 주' 줄이 사람·단지·줄마다 독립 계산기(tools/owner-gate-oracle.js — 화면 계산 함수를 쓰지 않고 공개 원자료만으로)와 같은지
   ③ 줄 순서·보임·잘림 ④ 다른 사람 단지가 섞이지 않았는지 ⑤ 빈 사람에게 빈 블록·어색한 문장이 없는지 ⑥ 표시 시간(p50·p95·최댓값).
   서버: 오늘 원고 접수만 흉내(보내기 전이라), 다른 서버 쓰기는 보내지 않음. 관심 단지 이름이 서버 요청에 실리면 실패. 원고는 합성(원고 파일을 바꾸지 않고 발송 경로도 없음).
   결과: users.json(사람마다 실제 li 줄·순서·보임·글자·기대값·판정 — 개인 정보 없음) · shots/users-*.png(0·1·2·3·5곳 표본). 한 명이라도 실패면 관문 실패. */
'use strict';
const fs = require('fs'), path = require('path');
const O = require('./owner-gate-oracle.js');

const TYPES = ['소유자', '전세입자', '월세입자', '무주택자', '자영업자', '중개사'];
const KINDS = ['아파트', '빌라', '오피스텔'];
const BAD = /undefined|NaN|\bnull\b|\[object|\{\{|내 단지 이번 주\s*$|보유\s*목록|미확인으로|사례로\s*안내했|내부\s*메모/;
const EDGES = ['저장 없음', '동의 켬·기억 없음', '동의 안 함(관심 단지만)', '동의 안 함(내 집만)', '지운 단지', '이름·평형 바뀐 단지', '최근 거래 없는 단지', '자료 못 받음', '오래된 기록만', '깨진 저장'];
const COUNTS = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 5, 5, 5, 5, 5, 5, 5, 5];   // 40명
function rng(seed) { let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const clsOf = a => /빌라|맨션|하이츠|연립|주택|빌$/.test(a) ? '빌라' : /오피스텔|텔$|타워|시티|스위트/.test(a) ? '오피스텔' : '아파트';
const d8 = (today, back) => { const t = new Date(today + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - back); return t.toISOString().slice(0, 10); };

/** 공개 자료(구별 브리핑)에서 단지 후보 모으기: 오늘 거래·전월세 줄이 실제로 있는 (구·동·단지·평형대) */
function pool(ix, briefs, savedOnly = false) {
  const out = [];
  (ix && Array.isArray(ix.areas) ? ix.areas : []).forEach(a => {
    const S = briefs[a.g]; if (!S || !/^\d{5}$/.test(String(a.g))) return;
    const m = new Map();
    const add = (r, k) => { if (!r.a || !r.b) return; const key = [r.d || '', r.a, r.b].join('|'); const c = m.get(key) || { code: String(a.g), sd: a.sd || '', gu: a.name || a.n || a.g, dong: r.d || '', apt: r.a, band: r.b, tr: 0, jeonse: 0, wolse: 0, saved: 0, cls: clsOf(r.a) }; c[k]++; m.set(key, c); };
    (S.trades || []).forEach(t => add(t, 'tr')); (S.rents || []).forEach(t => add(t, (+t.mo > 0 ? 'wolse' : 'jeonse')));
    // 신규 신고가 드문 날에도 저장할 단지의 식별자만 보충한다.
    // 전세가율 자료의 가격·건수는 오늘의 거래나 기대값으로 절대 넣지 않는다.
    if (savedOnly && S.g === String(a.g) && S.date === ix.date && Array.isArray(S.trades) &&
        Array.isArray(S.rents) && Array.isArray(S.gap) && S.win && S.win.t && S.win.r &&
        ['none','ok'].includes(S.win.t.st) && ['none','ok'].includes(S.win.r.st)) {
      for (const r of S.gap) {
        if (!r || !r.d || !r.a || !r.b || !r.to || r.to > ix.date || !(r.nj > 0 && r.ns > 0)) continue;
        const key = [r.d, r.a, r.b].join('|');
        if (!m.has(key)) add(r, 'saved');
      }
    }
    m.forEach(c => out.push(c));
  });
  return out;
}
/** 같은 시·도 한글('서울')은 기기 저장 규칙이 영문·숫자 코드만 받으므로 구 코드 앞 두 자리로 */
const sdOf = c => 'k' + String(c.code).slice(0, 2);

/** 가상 사용자 만들기 — 같은 날이면 같은 사람들(재현 가능). 반환: [{id, group, type, kind, edge, spec(기기 저장 칸), store(독립 계산기 입력), fail[]}] */
function makeUsers(ix, briefs, today, n, useSaved = false) {
  n = n || 50;
  const R = rng('jdj-users-v2-' + today), pick = a => a[Math.floor(R() * a.length)];
  // 정상 응답의 빈 목록과 수집 실패를 구별한다. 가상 이름은 시험 기기에만 저장한다.
  const P = pool(ix, briefs, useSaved);
  const emptyDay = !P.length;
  const verified = (ix.areas || []).filter(a => {
    const s = briefs[a.g];
    return /^\d{5}$/.test(String(a.g)) && s && s.g === String(a.g) && ix.date === today &&
      s.date === today && Array.isArray(s.trades) && Array.isArray(s.rents) &&
      (!s.win || [s.win.t, s.win.r].every(w => w && ['none','ok'].includes(w.st)));
  });
  const complete = (ix.areas || []).every(a => briefs[a.g] && briefs[a.g].date === today &&
    String(a.g) === briefs[a.g].g && Array.isArray(briefs[a.g].trades) && Array.isArray(briefs[a.g].rents));
  if ((emptyDay || useSaved) && verified.length >= 5 && complete) {
    // 신규 1~4곳인 날도 실제 후보를 보존하고, 부족한 사용자만 빈 단지 사례로 채운다.
    if (new Set(P.map(c => c.code + '|' + c.apt)).size < 5 ||
        !P.some(c => c.jeonse || c.saved)) {
      verified.forEach((a, j) => P.push({code:String(a.g), sd:a.sd || '', gu:a.name, dong:'',
        apt:'가상단지' + j + (j % 3 === 1 ? '빌라' : j % 3 === 2 ? '오피스텔' : ''),
        band:'84㎡대', tr:0, jeonse:0, wolse:0, saved:1, cls:KINDS[j % 3]}));
    }
  }
  const byRegion = {}; P.forEach(c => { (byRegion[c.sd || '-'] = byRegion[c.sd || '-'] || []).push(c); });
  const regions = Object.keys(byRegion).sort();
  const emptyGus = (ix && ix.areas || []).filter(a => briefs[a.g] && !(briefs[a.g].trades || []).length && !(briefs[a.g].rents || []).length);
  let rr = 0;
  /** 조건(want)에 맞는 단지 k 곳 — 시·도를 돌아가며, 같은 구·단지 이름은 한 번만(대표 지적: 예전 used[key]=1 이 주석 안이라 안 막혔음) */
  const choose = (k, want, kind) => {
    const out = [], used = {};
    for (let tries = 0; out.length < k && tries < 600 && regions.length; tries++) {
      const reg = regions[(rr++) % regions.length], all = byRegion[reg] || [];
      const pref = all.filter(c => (!want || want(c)) && (!kind || c.cls === kind)), alt = all.filter(c => !want || want(c));
      const c = pref.length ? pick(pref) : alt.length ? pick(alt) : null; if (!c) continue;
      const key = c.code + '|' + c.apt; if (used[key]) continue; used[key] = 1; out.push(c);
    }
    return out;
  };
  const dj = c => ({ code: c.code, dong: c.dong, apt: c.apt, band: c.band });
  const wItem = (c, ix2) => ({ sd: sdOf(c), code: c.code, dong: c.dong, jibun: '', apt: c.apt, band: c.band, t: d8(today, 1 + (ix2 || 0)) });
  const hItem = (c) => ({ sd: 's' + String(c.code).slice(0, 2).replace(/\D/g, '0'), code: c.code, dong: c.dong, jibun: '', apt: c.apt, band: c.band, bp: 0, bd: '', t: d8(today, 3) });
  const users = [];
  const base = (i, group) => ({ id: 'U' + String(i + 1).padStart(2, '0'), group, spec: { watch: null, myhome: null, amem: null, thread: null, hist: null, prefs: null, raw: {} }, store: { consent: '', myhome: [], watch: [], chat: [], mem: [] }, fetchFail: [], fail: [] });

  /* ---- 단지가 저장된 40명 ---- */
  for (let i = 0; i < 40; i++) {
    const type = TYPES[i % TYPES.length], kind = KINDS[Math.floor(i / TYPES.length) % KINDS.length], k = COUNTS[i], u = Object.assign(base(i, 'valid'), { type, kind });
    const want = emptyDay ? null : type === '전세입자' ? c => c.jeonse : type === '월세입자' ? c => c.wolse : null;
    let cs = choose(k, want, kind);
    /* 공개 자료에 월세 줄이 하루도 없는 날이 있음(12/13 실제 자료: 월세 0줄) — 월세 사는 사람도 전월세 줄이 있는 단지를 저장할 수 있으니 전세 줄 단지로 대신(없다고 보내기를 막지 않음) */
    if (!cs.length && type === '월세입자') { cs = choose(k, c => c.jeonse || c.wolse, kind); if (cs.length) u.fallback = '월세 줄 없어 전월세 단지로 대신'; }
    if (useSaved && cs.length < k) cs = choose(k, c => c.saved || !want || want(c), kind);
    /* 같은 단지의 다른 평형 둘을 함께 저장한 사람(2곳 이상, 최근 대화형 제외): 평형마다 각각 한 줄이어야 함 */
    if (i % 10 === 4 && k >= 2 && type !== '자영업자') {
      const sib = c => P.find(x => x.code === c.code && x.apt === c.apt && x.band !== c.band), first = choose(1, c => !!sib(c), null)[0];
      if (first) { cs = [first, sib(first)].concat(cs.filter(c => c.apt !== first.apt).slice(0, k - 2)); u.twoBands = true; }
    }
    if (cs.length < k) { u.fail.push('단지 후보 부족 ' + cs.length + '/' + k); users.push(u); continue; }
    const S = u.spec, st = u.store;
    /* 사람 유형별로 앱이 실제로 읽는 저장 칸에 나눠 넣기 */
    const on = type === '소유자' || type === '중개사' || i % 3 === 0;
    if (on) { S.amem = { v: 1, on: d8(today, 20), no: '', it: [] }; st.consent = 'on'; }
    if (type === '소유자') { S.myhome = { v: 1, list: cs.map(hItem) }; st.myhome = cs.map(dj); }
    else if (type === '자영업자') {   // 사업장(가게·사무실 자리) — 최근 대화에서 본 단지 최대 3곳 + 나머지는 관심 목록
      const ch = cs.slice(0, 3), rest = cs.slice(3);
      S.thread = ch.map((c, j) => ({ dj: dj(c), ago: (j + 1) * 600e3 })); st.chat = ch.map(dj);
      if (rest.length) { S.watch = rest.map(wItem); st.watch = rest.map(dj); }
    } else if (type === '중개사') {   // 기억한 단지(동의 후 앱이 적어 둔 '찾아본 단지') + 관심 1곳
      const w = cs.slice(0, 1), mm = cs.slice(1);
      if (w.length) { S.watch = w.map(wItem); st.watch = w.map(dj); }
      if (mm.length) { S.amem.it = mm.map((c, j) => Object.assign({ k: 'search', ago: (j + 1) * 3600e3 }, dj(c))); st.mem = mm.map(dj); }
      if (!mm.length) { S.amem.it = []; }
    } else { S.watch = cs.map(wItem); st.watch = cs.map(dj); }   // 전세·월세 입자(사는 곳)·무주택자: 관심 목록
    if (type === '소유자' && i % 2 === 0 && cs.length >= 2) { S.watch = [wItem(cs[0], 0)]; st.watch = [dj(cs[0])]; }   // 내 집과 관심이 같은 단지 → 한 줄만(출처 간 중복 제거 확인)
    /* 최근 7일 기록(기기에 남은 jdj_mydj_wk): 4명 중 1명 — 기록 합산·중복 한 건·7일 지난 기록 제외 */
    if (i % 4 === 1) {
      const c = cs[0], id = [c.code, c.dong, c.apt, c.band].join('|'), cc = (i % 8 === 1);
      const p = 82000 + i * 100, hi = cc ? 90000 : 80000, dr = Math.round((p / hi - 1) * 1000) / 10;
      const tr = [[d8(today, 2), d8(today, 2).replace(/-/g, ''), p, 7, dr, hi], [d8(today, 9), d8(today, 9).replace(/-/g, ''), 99999, 3, '', 0]];
      S.hist = { [id]: { tr, rt: [[d8(today, 3), d8(today, 3).replace(/-/g, ''), 30000 + i, 0, 0]] } };
      u.hist = true;
    }
    u.cls = cs.map(c => c.cls); u.sds = cs.map(c => c.sd);
    if (S.hist) u.store.hist = S.hist;
    S.prefs = { areas: [{ g: cs[0].code, n: cs[0].gu, sd: sdOf(cs[0]) }], topics: [], apts: [], allApts: true };
    users.push(u);
  }
  /* ---- 빈·오류 상태 10명 ---- */
  const some = (want) => choose(2, want, null);
  for (let e = 0; e < 10; e++) {
    const i = 40 + e, u = Object.assign(base(i, 'edge'), { type: TYPES[i % TYPES.length], kind: KINDS[i % 3], edge: EDGES[e] }), S = u.spec, st = u.store;
    S.prefs = { areas: [], topics: [], apts: [], allApts: true };
    if (e === 1) { S.amem = { v: 1, on: d8(today, 5), no: '', it: [] }; st.consent = 'on'; }
    if (e === 2 || e === 3) {
      const cs = some(null); S.amem = { v: 1, on: '', no: d8(today, 2), it: cs.map((c, j) => Object.assign({ k: 'search', ago: (j + 1) * 3600e3 }, dj(c))) }; st.consent = 'no';   // 거절 기록 + 남은 기억(앱이 버려야 함)
      S.myhome = { v: 1, list: cs.map(hItem) };
      if (e === 2) { const w = some(null); S.watch = w.map(wItem); st.watch = w.map(dj); }
    }
    if (e === 4) {   // 지운 단지: 관심 3곳 중 1곳을 지움 — 지운 단지의 최근 기록이 기기에 남아 있어도 보이면 안 됨
      const cs = choose(3, null, null), keep = cs.slice(0, 2), gone = cs[2];
      if (!gone) { u.fail.push('삭제 시험 단지 후보 부족 ' + cs.length + '/3'); users.push(u); continue; }
      S.watch = keep.map(wItem); st.watch = keep.map(dj);
      S.watchOps = [{ op: 'del', p: wItem(gone), at: Date.parse(today + 'T00:00:00Z') }]; S.hist = { [[gone.code, gone.dong, gone.apt, gone.band].join('|')]: { tr: [[d8(today, 1), d8(today, 1).replace(/-/g, ''), 77777, 4, '', 0]], rt: [] } }; st.hist = S.hist;
    }
    if (e === 5) {   // 이름·평형을 고친 단지: 공개 자료에 그 이름·평형이 없음
      const cs = choose(2, null, null);
      if (cs.length < 2) { u.fail.push('수정 시험 단지 후보 부족 ' + cs.length + '/2'); users.push(u); continue; }
      const w = [Object.assign({}, cs[0], { apt: cs[0].apt + '(고침)' }), Object.assign({}, cs[1], { band: '999' })];
      S.watch = w.map(wItem); st.watch = w.map(dj);
    }
    if (e === 6) {   // 최근 거래가 한 건도 없는 구의 단지
      const g = emptyGus.length ? emptyGus[Math.floor(R() * emptyGus.length)] : null;
      if (g) { const c = { code: String(g.g), sd: g.sd || '', gu: g.name, dong: '', apt: '가상단지', band: '84㎡대' }; S.watch = [wItem(c)]; st.watch = [dj(c)]; } else u.fail.push('거래 없는 구가 없어 이 항목 건너뜀(자료)');
    }
    if (e === 7) { const cs = choose(2, c => c.jeonse || c.tr || c.saved, null); S.watch = cs.map(wItem); st.watch = cs.map(dj); u.fetchFail = Array.from(new Set(cs.map(c => c.code))); }
    if (e === 8) {   // 7일이 지난 기록만 있는 단지
      const cs = choose(1, null, null); if (cs[0]) { const c = Object.assign({}, cs[0], { apt: cs[0].apt + '(옛)' }); S.watch = [wItem(c)]; st.watch = [dj(c)];
        S.hist = { [[c.code, c.dong, c.apt, c.band].join('|')]: { tr: [[d8(today, 8), d8(today, 8).replace(/-/g, ''), 55555, 2, '', 0]], rt: [[d8(today, 12), d8(today, 12).replace(/-/g, ''), 20000, 0, 0]] } }; st.hist = S.hist; }
    }
    if (e === 9) { S.raw = { jdj_watch: '{깨진', jdj_myhome: 'nope', jdj_amem: '[]', jdj_asst_thread: 'x', jdj_mydj_wk: '[1,2' }; }
    users.push(u);
  }
  return users.slice(0, n);
}

/** 사람의 저장 상태 → 화면에서 기대하는 줄(독립 계산기) */
function expectedFor(u, briefs, today) {
  const lst = O.listOf(u.store), hist = u.store.hist || {};
  const all = lst.map(d => {
    const S = (u.fetchFail || []).indexOf(d.code) >= 0 ? null : briefs[d.code] || null;
    const id = O.idOf(d);
    const twin = O.twinOf(d, lst);
    return Object.assign(O.expectLine(d, S, O.histOf(hist, d), today, twin), { d });
  });
  const g = O.groupLines(all); g.all = all; return g;   // g = 화면 줄 차례(거래 없는 단지는 묶음 한 줄) · g.all = 단지마다(이름·기록 확인용)
}

const pctile = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : null;
const stat = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); return { n: s.length, p50: pctile(s, 0.5), p95: pctile(s, 0.95), max: s.length ? s[s.length - 1] : null }; };

async function usersCheck(c, site, outDir, o) {
  o = o || {};
  const today = c.date, N = o.n || 50, DATA = (o.data || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/') + 'data/brief/';
  const get = async u => { for (let k = 0; k < 2; k++) { try { const r = await (o.fetch || fetch)(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) {} } return null; };
  /* 로컬 공개 자료 폴더(--data-dir=jangdaejang-data gh-pages 복제본): 사이트가 받는 자료를 그 폴더에서 그대로 내줌(운영 주소가 막힌 환경 시험용) */
  if (o.dataDir) {
    const dir = path.resolve(o.dataDir), rj = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
    o.ix = o.ix || rj(path.join(dir, 'data/brief/index.json')); o.briefs = o.briefs || {};
    fs.readdirSync(path.join(dir, 'data/brief')).filter(f => /^\d{5}\.json$/.test(f)).forEach(f => { const S = rj(path.join(dir, 'data/brief', f)); if (S && S.g === f.slice(0, 5)) o.briefs[S.g] = S; });
    const H = { 'access-control-allow-origin': '*' };
    o.route = async ctx => { await ctx.route(/jangdaejang-data\//, r => { const m = /jangdaejang-data\/([^?#]*)/.exec(decodeURIComponent(r.request().url())), f = m && path.join(dir, m[1]);
        if (!f || !f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
        return r.fulfill({ status: 200, contentType: /\.json$/.test(f) ? 'application/json' : 'application/octet-stream', headers: H, body: fs.readFileSync(f) }); });
      await ctx.route(/googletagmanager|jsdelivr|fonts\.g/, r => r.fulfill({ status: 204, body: '' })); };
  }
  /* 운영 주소 시험(12/14 06:35·07:45 실패 원인): 50명이 차례로 같은 공개 자료·화면 파일을 매번 새로 받으면 23번째 사람부터 블록 0개·원고 30초 초과(로컬 자료로는 49/50 통과).
     → 처음 한 번만 받아 기억해 두고 모든 가상 사용자에게 같은 응답을 줌(사람마다 다른 건 기기 저장 칸뿐이라 결과는 같음, 운영 서버 부담도 50분의 1) */
  if (!o.dataDir && !o.route) {
    const C = new Map(), H = { 'access-control-allow-origin': '*' }; o.netStat = { hit: 0, miss: 0, bad: {} };
    o.route = async ctx => { await ctx.route(/chrisjangdaejang-ux\.github\.io\/jangdaejang-(data|calc)\//, async r => {
        const q = r.request(), url = q.url();
        if (q.method() !== 'GET' || /owner-msg\.json/.test(url)) return r.fallback();
        const hit = C.get(url); if (hit) { o.netStat.hit++; return r.fulfill(Object.assign({ headers: H }, hit)); }
        let res = null; for (let k = 0; k < 3 && !res; k++) { try { const x = await r.fetch({ timeout: 20000 }); if (x.ok() || x.status() === 404) res = x; else { o.netStat.bad[x.status()] = (o.netStat.bad[x.status()] || 0) + 1; await new Promise(z => setTimeout(z, 1500 * (k + 1))); } } catch (e) { o.netStat.bad.err = (o.netStat.bad.err || 0) + 1; } }
        if (!res) return r.abort();
        o.netStat.miss++; const v = { status: res.status(), contentType: res.headers()['content-type'] || 'application/octet-stream', body: await res.body() };
        if (res.ok()) C.set(url, v); return r.fulfill(Object.assign({ headers: H }, v)); });
      await ctx.route(/googletagmanager|jsdelivr|fonts\.g/, r => r.fulfill({ status: 204, body: '' })); };
  }
  const ix = o.ix || await get(DATA + 'index.json'); if (!ix) return [{ id: '⑥ 가상 사용자', ok: false, why: '공개 자료 index 를 받지 못함' }];
  const briefs = o.briefs || {}, raw = {};
  if (!o.briefs) {
    const gs = (ix.areas || []).map(a => String(a.g)).filter(g => /^\d{5}$/.test(g)), q = gs.slice();
    await Promise.all(Array.from({ length: 8 }, async () => { while (q.length) { const g = q.shift(), S = await get(DATA + g + '.json'); if (S && S.g === g) { briefs[g] = S; raw[g] = JSON.stringify(S); } } }));
  }
  let users = makeUsers(ix, briefs, today, N);
  const short = u => u.fail.some(f => f.includes('단지 후보 부족'));
  const useSaved = (users.some(short) || !pool(ix, briefs).length) && ix.date === today && Array.isArray(ix.areas) &&
    ix.areas.every(a => briefs[a.g] && briefs[a.g].date === today);
  if (useSaved) {
    const backup = makeUsers(ix, briefs, today, N, true);
    users = !pool(ix, briefs).length ? backup : users.map((u, i) => short(u) ? backup[i] : u);
  }
  // 후보 부족은 실제 화면 검증 성공이 아니다. 예외 없이 보류 사유와 미실행 건수를 남긴다.
  const missing = users.filter(short);
  if (missing.length) {
    const received = Object.keys(briefs).length, total = (ix.areas || []).length;
    const candidates = new Set(pool(ix, briefs, useSaved).map(v => v.code + '|' + v.apt)).size;
    const why = '단지 후보 부족 · 지역 자료 ' + received + '/' + total + ' · 후보 ' + candidates +
      '곳 · 준비 실패 ' + missing.length + '명 · 화면 검사 미실행 · 자료 복구 후 재검증';
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'users.json'), JSON.stringify({ today, n: 0, pass: 0, fail: 0, skipped: users.length,
      why, preparation: missing.map(u => ({ id: u.id, fail: u.fail })) }, null, 1));
    return [{ id: '⑥ 가상 사용자 단지 후보 부족', ok: false, why }];
  }
  let pw; try { pw = require('playwright'); } catch (e) { return [{ id: '⑥ 가상 사용자', ok: false, why: 'playwright 없음' }]; }
  const issues = []; Object.keys(briefs).forEach(g => O.dataIssues(briefs[g]).forEach(x => issues.push(x)));
  /* 평형(공급면적) 자료 — 화면과 같은 공개 supply/{구}.json 을 따로 받아 기대 줄 계산(대표 12/29). 없는 구는 '전용 ○㎡대' */
  { const gs = [...new Set([].concat(...users.map(u => O.listOf(u.store).map(d => String(d.code)))))], q = gs.slice(), root0 = DATA.replace(/data\/brief\/$/, 'data/supply/');
    const sx = o.dataDir ? null : await get(root0 + 'index.json');
    await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) { const g = q.shift(); let S = null;
      if (o.dataDir) { try { S = JSON.parse(fs.readFileSync(path.join(path.resolve(o.dataDir), 'data/supply', g + '.json'), 'utf8')); } catch (e) {} }
      else if (!(sx && sx.sgg && sx.sgg[g] && sx.sgg[g].files === false)) S = await get(root0 + g + '.json');
      O.setSupply(g, S); } })); }
  const exps = {}; users.forEach(u => { exps[u.id] = expectedFor(u, briefs, today); });
  fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });
  const br = await pw.chromium.launch(require('./owner-gate.js').launchOpt()), rows = [], shot = {};
  const allLabels = users.map(u => ({ id: u.id, labels: exps[u.id].map(e => e.label), apts: (exps[u.id].all || exps[u.id]).map(e => e.d.apt) }));
  const SHOT_AT = { 0: 'edge', 1: 'valid', 2: 'valid', 3: 'valid', 5: 'valid' };
  const one = async u => {
    const exp = exps[u.id], fails = [], rec = { id: u.id, group: u.group, type: u.type, kind: u.kind, edge: u.edge || null, saved: { home: (u.store.myhome || []).length, watch: (u.store.watch || []).length, chat: (u.store.chat || []).length, mem: (u.store.mem || []).length, hist: !!u.hist || !!u.store.hist, consent: u.store.consent || 'none' }, sd: u.sds || [], cls: u.cls || [] };
    u.fail.forEach(f => fails.push('준비: ' + f));
    const ctx = await br.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await require('./owner-gate.js').pinClock(ctx, today);   // 예행연습(--today 가 실제 날짜와 다를 때)만 화면 시계를 그날로
    await ctx.addInitScript(s => {
      try {
        const now = Date.now(), L = localStorage, set = (k, v) => L.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
        set('jdj_assistant_preview', '1'); set('jdj_ai_runner', '1');
        const sp = s.spec;
        if (sp.prefs) set('jdj_asst', sp.prefs);
        if (sp.watch) set('jdj_watch', sp.watch);
        if (sp.watchOps) set('jdj_watch_ops', sp.watchOps);
        if (sp.myhome) set('jdj_myhome', sp.myhome);
        if (sp.amem) set('jdj_amem', Object.assign({}, sp.amem, { it: (sp.amem.it || []).map(x => Object.assign({}, x, { at: now - (x.ago || 0) })) }));
        if (sp.thread) set('jdj_asst_thread', { v: 1, st: null, meta: {}, log: sp.thread.map((x, i) => ({ id: 'g' + i, who: 'bot', at: now - x.ago, t: '시세를 알려 드렸어요', cx: { kind: 'danji', dj: x.dj, deal: 'sale' } })) });
        if (sp.hist) set('jdj_mydj_wk', sp.hist);
        Object.keys(sp.raw || {}).forEach(k => L.setItem(k, sp.raw[k]));
      } catch (e) {}
    }, { spec: u.spec });
    const posts = [];
    await ctx.route(/script\.google\.com|workers\.dev/, r => { const b = r.request().postData() || ''; if (r.request().method() === 'POST') posts.push(b);
      if (/"action":"ownerToday"/.test(b)) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, fresh: true, mid: c.id, msha: c.sha256, day: c.date }) });
      if (r.request().method() === 'POST') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
      return r.continue(); });
    await ctx.route(/\/assistant\/owner-msg\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(c) }));
    if (o.route) await o.route(ctx);
    /* 자료 못 받음(한 구 파일 요청 실패) — 시험 대상 사람만 */
    for (const g of u.fetchFail || []) await ctx.route(new RegExp('/brief/' + g + '\\.json'), r => r.fulfill({ status: 503, contentType: 'text/plain', body: 'down' }));
    const pg = await ctx.newPage(), t0 = Date.now(), errs = [];
    pg.on('pageerror', e => errs.push(String(e && e.message).slice(0, 100)));
    let ms = null, msBlock = null, v = null;
    try {
      await pg.goto(site.replace(/\/?$/, '/') + 'assistant/', { waitUntil: 'load', timeout: 60000 });
      const seen = await pg.waitForSelector('#chat .gb.bot.om', { timeout: 30000 }).then(() => true).catch(() => false); ms = Date.now() - t0;
      if (exp.length) { const okb = await pg.waitForSelector('#chat .gb.bot.om .omdj li', { timeout: 20000 }).then(() => true).catch(() => false); if (okb) msBlock = Date.now() - t0; } else await pg.waitForTimeout(3000);
      if (exp.length) await pg.waitForTimeout(400);   // 그려진 뒤 다시 그려지는(repaint) 것까지 보고 읽기
      v = await pg.evaluate((LR) => { const liRead = new Function('return ' + LR)();
        const vw = window.innerWidth, e = document.querySelector('#chat .gb.bot.om'), b = e && e.querySelector('.omdj');
        const li = b ? Array.from(b.querySelectorAll('li')).map(x => { const r = x.getBoundingClientRect(), cs = getComputedStyle(x);
          const rd = liRead(x); return { t: rd.t, dl: rd.dl, links: rd.links, sum: rd.sum, sumVis: rd.sumVis, hrefs: rd.hrefs || [], aux: rd.aux || [], vis: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0', inView: r.left >= -1 && r.right <= vw + 1, clip: x.scrollWidth > x.clientWidth + 1, top: Math.round(r.top + window.scrollY) }; }) : [];
        let wk = ''; try { wk = localStorage.getItem('jdj_mydj_wk') || ''; } catch (e2) {}
        return { om: !!e, closed: !!(e && e.closest('details:not([open])')), wide: document.documentElement.scrollWidth > window.innerWidth + 1, blocks: document.querySelectorAll('.omdj').length, li, head: b && b.querySelector('b') ? b.querySelector('b').innerText : '', foot: b && (b.querySelector('small.omdj-at') || b.querySelector('small')) ? (b.querySelector('small.omdj-at') || b.querySelector('small')).textContent : '', body: document.body.innerText || '', chat: (document.querySelector('#chat') || {}).innerText || '', wk };
      }, O.liRead.toString());
      if (!seen || !v.om) fails.push('① 원고 안 보임'); else if (v.closed) fails.push('① 접힌 채'); else if (v.wide) fails.push('① 가로 넘침');
      const lines = v.li.map(x => x.t);
      rec.rendered = v.li.map((x, k) => ({ i: k, text: x.t, visible: x.vis && x.inView, clipped: x.clip, top: x.top }));
      rec.expected = exp.map(e => e.text);
      if (!exp.length) { if (v.blocks || lines.length) fails.push('③ 단지가 없는 사람인데 블록이 보임: ' + (lines[0] || '(빈 블록)').slice(0, 60)); }
      else {
        if (v.blocks !== 1) fails.push(`② '내 단지 이번 주' 블록이 ${v.blocks}개`);
        if (lines.length !== exp.length) fails.push(`② 줄 수 화면 ${lines.length} / 기대 ${exp.length}`);
        if (v.head !== '내 단지 시세 변화') fails.push('② 제목이 다름: ' + v.head);
        if (!/이 기기에서 계산/.test(v.foot)) fails.push('② 안내 문구 없음');
        rec.lines = exp.map((e, k) => { const cmp = lines[k] != null ? O.compareLine(e, lines[k]) : { ok: false, fails: ['줄 없음'], fields: {} }, dom = v.li[k] || {};
          if (!cmp.ok) fails.push(`② ${k + 1}번째 줄(${e.label.slice(0, 14)}): ` + cmp.fails.join(' · ').slice(0, 200));
          if (dom.t != null && (!dom.vis || !dom.inView)) fails.push(`③ ${k + 1}번째 줄이 안 보임`);
          if (dom.clip) fails.push(`③ ${k + 1}번째 줄 글자가 잘림`);
          if (dom.dl && dom.t !== dom.dl) fails.push(`② ${k + 1}번째 줄 화면 글자와 숨은 줄(data-line)이 다름: 화면 ${String(dom.t).slice(0, 60)}`);   // 12/28 보이는 칸이 바뀌거나 빠지면 잡음
          if (dom.t != null && e.state === 'rows') O.checkAux(e, dom.aux).forEach(f => fails.push(`② ${k + 1}번째 줄 ${f}`));   // 갱신 보조 줄도 독립 계산기 자료로
          if (dom.t != null && e.state === 'rows' && dom.links < 1) fails.push(`③ ${k + 1}번째 줄 단지 이름에 단지 정보 링크 없음`);
          if (dom.t != null && e.combo && (dom.sum !== e.sum || !dom.sumVis)) fails.push(`② ${k + 1}번째 묶음 줄 제목 '${dom.sum || ''}' / 기대 '${e.sum}'${dom.sumVis ? '' : '(안 보임)'}`);
          if (dom.t != null && e.combo && dom.links !== (e.names || []).length) fails.push(`③ ${k + 1}번째 묶음 줄 단지 링크 ${dom.links}/${(e.names || []).length}`);
          if (dom.t != null && (e.state === 'rows' || e.combo)) O.checkLinks(e, dom.hrefs, site.replace(/\/?$/, '/') + 'assistant/').forEach(f => fails.push(`③ ${k + 1}번째 줄 ${f}`));   // 12/28 독립 QA: 링크가 그 단지·그 평형인지까지
          return { i: k, label: e.label, expected: e.text, actual: lines[k] == null ? null : lines[k], visible: !!(dom.vis && dom.inView), clipped: !!dom.clip, verdict: cmp.ok ? '일치' : '다름', fields: cmp.fields, fail: cmp.ok ? '' : cmp.fails }; });
        for (let k = 1; k < v.li.length; k++) if (v.li[k].top < v.li[k - 1].top) fails.push('③ 줄 순서가 거꾸로 그려짐');
        /* 순서: 화면 줄의 단지 이름이 기대 순서와 같은지(줄 비교와 별개로 이름만) */
        const order = lines.map(t => (exp.find(e => e.combo ? t.trim() === e.text : t.startsWith(e.label + ' · ')) || {}).label || '?'), want = exp.map(e => e.label);
        if (JSON.stringify(order) !== JSON.stringify(want)) fails.push('② 줄 순서·단지가 기대와 다름: ' + JSON.stringify(order).slice(0, 120));
      }
      /* ④ 다른 사람 단지가 섞였는지 — 다른 사람의 줄 이름('단지 평형 · ')이 이 화면에 있으면 안 됨 */
      const mine = new Set(exp.map(e => e.label));
      const shownLb = new Set((v.li || []).map(x => String(x.t || '').split(' · ')[0])); /* 줄 이름 전체가 같을 때만(‘석남동경남아너스빌’ 안의 ‘경남아너스빌’ 같은 부분 일치 오판 방지, 12/14) */
      const mix = []; allLabels.forEach(x => { if (x.id !== u.id) x.labels.forEach(lb => { if (!mine.has(lb) && shownLb.has(lb)) mix.push(lb); }); });
      if (mix.length) fails.push('④ 다른 사람 단지가 섞임: ' + mix.slice(0, 2).join(', '));
      if (v.wk) { try { const ids = Object.keys(JSON.parse(v.wk) || {}); const own = new Set((exp.all || exp).map(e => O.idOf(e.d))); const hid = Object.keys(u.store.hist || {}); const ex = ids.filter(x => !own.has(x) && hid.indexOf(x) < 0); if (ex.length) fails.push('④ 이 기기 기록에 모르는 단지가 있음'); } catch (e3) {} }
      const bad = BAD.exec(v.chat); if (bad) fails.push('⑤ 어색·금지 문구: ' + bad[0]);
      { const iF = v.chat.indexOf('오늘 이것도 챙겨 볼까요?'), iS = v.chat.lastIndexOf('출처·기준일'); if (iF >= 0 && iS >= 0 && iS < iF) fails.push('⑤ 출처·기준일이 맞춤 제안보다 위에 있음(맨 아래여야 함)'); }   // 12/28 독립 QA #908
      const names = (exp.all || exp).map(e => e.d.apt).concat((u.store.myhome || []).map(h => h.apt), (u.store.watch || []).map(h => h.apt));
      if (names.some(n => n && posts.some(p => p.indexOf(n) >= 0))) fails.push('관심 단지 이름이 서버 요청에 실림');
      if (errs.length) fails.push('화면 오류: ' + errs[0]);
      const nk = exp.length, kindS = u.group === 'edge' ? 'edge' : 'valid';
      if (fails.length) { rec.shot = `shots/users-FAIL-${u.id}-${nk}곳.png`; await pg.evaluate(() => { const e = document.querySelector('#chat .gb.bot.om'); if (e) e.scrollIntoView({ block: 'start' }); }).catch(() => null); await pg.waitForTimeout(250); await pg.screenshot({ path: path.join(outDir, rec.shot) }).catch(() => { rec.shot = ''; }); }   // 실패한 사람은 전부 사진
      if (SHOT_AT[nk] === kindS && !shot[nk]) { shot[nk] = 1; await pg.evaluate(() => { const e = document.querySelector('#chat .gb.bot.om'); if (e) e.scrollIntoView({ block: 'start' }); }).catch(() => null); await pg.waitForTimeout(300); await pg.screenshot({ path: path.join(outDir, 'shots', `users-${u.id}-${nk}곳.png`) }).catch(() => null); }
    } catch (e) { fails.push('오류: ' + String(e && e.message || e).slice(0, 100)); }
    await ctx.close();
    Object.assign(rec, { manuscriptMs: ms, blockMs: msBlock, ok: !fails.length, fails });
    rows.push(rec);
  };
  try { const q = users.slice(); const W = Math.max(1, o.par || 5); await Promise.all(Array.from({ length: W }, async () => { while (q.length) await one(q.shift()); })); }
  finally { await br.close(); }
  rows.sort((a, b) => a.id.localeCompare(b.id));
  const bad = rows.filter(r => !r.ok), tM = stat(rows.map(r => r.manuscriptMs)), tB = stat(rows.map(r => r.blockMs));
  const grp = g => { const x = rows.filter(r => r.group === g); return { n: x.length, pass: x.filter(r => r.ok).length }; };
  const byN = {}; rows.forEach(r => { const k = r.expected ? r.expected.length : 0; byN[k] = (byN[k] || 0) + 1; });
  const lineN = rows.reduce((s, r) => s + (r.lines ? r.lines.length : 0), 0), lineOk = rows.reduce((s, r) => s + (r.lines ? r.lines.filter(l => l.verdict === '일치').length : 0), 0);
  const feat = { sd: Array.from(new Set(rows.flatMap(r => r.sd))).length, cls: Array.from(new Set(rows.flatMap(r => r.cls))).sort(), types: Array.from(new Set(rows.map(r => r.type))).length };
  if (o.netStat) console.log('[50명 네트워크] 기억한 응답 재사용 ' + o.netStat.hit + '회 · 새로 받음 ' + o.netStat.miss + '회 · 실패 ' + JSON.stringify(o.netStat.bad));
  try { bad.slice(0, 12).forEach(r => console.log('[50명 실패] ' + r.id + ' ' + (r.group || '') + ' ' + (r.edge || '') + ' 표시 ' + r.manuscriptMs + 'ms · ' + String((r.fails || []).join(' / ')).slice(0, 300))); } catch (e) {}
  fs.writeFileSync(path.join(outDir, 'users.json'), JSON.stringify({ today, useSaved, n: rows.length, pass: rows.length - bad.length, fail: bad.length, groups: { valid: grp('valid'), edge: grp('edge') }, lines: { total: lineN, match: lineOk }, timeMs: { manuscript: tM, block: tB }, byCount: byN, coverage: feat, dataIssues: issues.slice(0, 20), rows }, null, 1));
  const sec = x => x == null ? '-' : (x / 1000).toFixed(1) + '초';
  return [{ id: `⑥ 가상 사용자 ${rows.length}명(412px · 독립 계산)`, ok: rows.length >= N && !bad.length && lineOk === lineN,
    why: (useSaved ? '저장 단지 식별자 보충 · 당일 자료 대조 · ' : '') + `통과 ${rows.length - bad.length}/${rows.length}(단지 저장 ${grp('valid').pass}/${grp('valid').n} · 빈·오류 ${grp('edge').pass}/${grp('edge').n}) · 줄 ${lineOk}/${lineN} 일치 · 표시 p50 ${sec(tM.p50)} p95 ${sec(tM.p95)} 최대 ${sec(tM.max)}(블록 p95 ${sec(tB.p95)}) · 단지 수 ${Object.keys(byN).sort().map(k => k + '곳 ' + byN[k] + '명').join(', ')} · 시·도 ${feat.sd}곳` + (bad.length ? ' · 실패: ' + bad.slice(0, 4).map(r => r.id + ' ' + r.fails[0]).join(' / ') : ''),
    shot: 'shots/users-*.png · users.json' }];
}
module.exports = { usersCheck, makeUsers, expectedFor, pool, TYPES, KINDS, EDGES, BAD, COUNTS };
