/* 집예보 '맡긴 일' 상태판 · 한 번 누름 버튼 · 다른 기기에서 이어 보기 — 화면 없는 계산 부분(내 비서·전문가 도구·시험이 함께 써요)
   설계: 비공개 엔진 docs/collab/45-taskboard-quickbar-handoff.md (대표 지시 2026-12-05 18:43)
   - 맡긴 일: [챙겨 줘](내 일정 jdj_asst_plan) · 맞춤 소식(알림 요청) · 정해 둔 때 다시 확인하는 일(jdj_tasks — 오늘 브리핑·이번 주 청약·단지 시세)을 한 목록으로.
     상태 4가지: 대기 · 진행 중 · 완료 · 확인 필요. 모두 이 기기 안(localStorage)에만 — 이 파일에는 서버로 보내는 코드가 없어요.
   - 전문가 맡긴 작업(jdj_pro_tasks): 매물 설명서·손님 리포트·주간 지역 리포트·근거표·현장 보고서 결과(글)를 이 기기에 최근 30개·60일.
   - 이어 보기: 대화·맡긴 일을 6자리 확인 코드로 잠가(AES-GCM, 코드→열쇠 PBKDF2) QR·글·파일로 옮겨요. 서버를 거치지 않아요.
   - 자동 이어 보기(카카오 로그인·서버 보관)는 개인정보 설정 변경이라 대표 승인 전까지 SYNC_ENABLED=false(화면에 안 보임).
   window.JDJ_TBC / module.exports */
(function (root) {
  'use strict';
  const SYNC_ENABLED = false;   // 대표 승인 후에만 true — 45 문서 4장(보관 항목·기간·삭제)
  const KEYS = { tasks: 'jdj_tasks', pro: 'jdj_pro_tasks' };
  const MAX_TASKS = 12, MAX_PRO = 30, PRO_KEEP = 60 * 864e5, MAX_TEXT = 20000;
  const ST = { chk: '확인 필요', run: '진행 중', wait: '대기', done: '완료' };
  const ORDER = { chk: 0, run: 1, wait: 2, done: 3 };
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const KST = 9 * 3600e3, DAY = 864e5, MORNING = 7 * 60 + 50;   // 아침 확인 07:50(한국 시간 — 아침 알림과 같은 때)
  const txt = (s, n) => String(s == null ? '' : s).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  const jparse = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };

  /* ---------- 시각 ---------- */
  const kday = ms => new Date(ms + KST).toISOString().slice(0, 10);
  /** 한국 시간 그 날 hh:mm 의 ms */
  const atKst = (iso, min) => Date.parse(iso + 'T00:00:00Z') - KST + min * 60e3;
  const md = iso => { const d = new Date(iso + 'T00:00:00Z'); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${DAYS[d.getUTCDay()]})`; };
  /** 다음 확인 시각: day = 다음 아침 07:50, week = 다음 월요일 07:50, once = 없음 */
  function nextAt(every, from) {
    if (every !== 'day' && every !== 'week') return 0;
    const d0 = kday(from);
    let t = atKst(d0, MORNING);
    if (every === 'day') { if (t <= from) t += DAY; return t; }
    const wd = new Date(d0 + 'T00:00:00Z').getUTCDay(), add = (8 - wd) % 7;
    t = atKst(d0, MORNING) + add * DAY; if (t <= from) t += 7 * DAY;
    return t;
  }
  /** '12월 8일(월) 아침' · 오늘이면 '오늘 아침'/'내일 아침' */
  function whenText(ms, now) {
    if (!ms) return '';
    const d = kday(ms), t = kday(now), hm = new Date(ms + KST), h = hm.getUTCHours(), part = h < 12 ? '아침' : h < 18 ? '낮' : '저녁';
    const dd = Math.round((Date.parse(d) - Date.parse(t)) / DAY);
    return (dd === 0 ? '오늘' : dd === 1 ? '내일' : md(d)) + ' ' + part;
  }

  /* ---------- 맡긴 일(정해 둔 때 다시 확인) ---------- */
  const TASK_KINDS = {
    brief: { t: '오늘 브리핑', every: 'day', sub: '관심 지역·단지 새 소식을 아침마다 정리해요' },
    cyweek: { t: '이번 주 청약', every: 'week', sub: '이번 주 접수·발표 청약을 월요일마다 정리해요' },
    q: { t: '다시 계산', every: 'week', sub: '같은 질문을 정해 둔 때 다시 계산해요' }
  };
  function cleanTasks(a) {
    return (Array.isArray(a) ? a : []).map(x => {
      if (!x || !TASK_KINDS[x.k]) return null;
      const every = x.every === 'day' || x.every === 'week' || x.every === 'once' ? x.every : TASK_KINDS[x.k].every;
      const q = x.k === 'q' ? txt(x.q, 80) : '';
      if (x.k === 'q' && !q) return null;
      const last = x.last && typeof x.last === 'object' ? { t: txt(x.last.t, 90), at: +x.last.at || 0, mid: txt(x.last.mid, 120) } : null;
      return { id: txt(x.id, 24) || ('t' + (+x.at || 0).toString(36)), k: x.k, t: txt(x.t, 40) || TASK_KINDS[x.k].t, q, every, at: +x.at || 0, next: +x.next || 0, last, fail: x.fail ? 1 : 0, ...(x.run ? { run: +x.run } : {}) };
    }).filter(Boolean).slice(0, MAX_TASKS);
  }
  const loadTasks = ls => { try { return cleanTasks(jparse(ls && ls.getItem(KEYS.tasks), [])); } catch (e) { return []; } };
  function saveTasks(ls, list) { const c = cleanTasks(list); try { if (!ls) throw 0; ls.setItem(KEYS.tasks, JSON.stringify(c)); return { list: c, ok: true }; } catch (e) { return { list: c, ok: false }; } }
  /** 맡기기: 같은 종류·같은 질문이면 새로 안 만들고 그대로(dup) */
  function addTask(list, x, now) {
    const c = cleanTasks(list);
    const same = c.find(t => t.k === x.k && (t.q || '') === txt(x.q, 80));
    if (same) return { list: c, task: same, dup: true };
    if (c.length >= MAX_TASKS) return { list: c, task: null, full: true };
    const one = cleanTasks([Object.assign({}, x, { id: 't' + now.toString(36) + Math.floor(Math.random() * 1296).toString(36), at: now, next: now })])[0];
    if (!one) return { list: c, task: null };
    return { list: c.concat([one]), task: one };
  }
  const delTask = (list, id) => cleanTasks(list).filter(t => t.id !== id);
  /** 실행 시작(진행 중) */
  const startTask = (list, id, now) => cleanTasks(list).map(t => t.id === id ? Object.assign({}, t, { run: now }) : t);
  /** 실행 끝: 마지막 결과 한 줄·다음 확인 시각. ok=false 면 '확인 필요'로 남기고 다음 때 다시 */
  function doneTask(list, id, now, res) {
    return cleanTasks(list).map(t => {
      if (t.id !== id) return t;
      const n = Object.assign({}, t); delete n.run;
      if (res && res.ok === false) { n.fail = 1; n.last = { t: txt(res.t || '이번에는 확인하지 못했어요 — 다음에 다시 확인해요', 90), at: now, mid: txt(res.mid, 120) }; n.next = nextAt(t.every, now) || 0; return n; }
      n.fail = 0; n.last = { t: txt(res && res.t, 90), at: now, mid: txt(res && res.mid, 120) };
      n.next = t.every === 'once' ? 0 : nextAt(t.every, now);
      return n;
    });
  }
  /** 지금 다시 확인할 일(다음 확인 시각이 지났고 진행 중이 아닌 것). 진행 중 표시가 10분 넘게 남았으면 멈춘 것으로 보고 다시 */
  const dueTasks = (list, now) => cleanTasks(list).filter(t => t.every !== 'once' || !t.last).filter(t => t.next && t.next <= now && (!t.run || now - t.run > 10 * 60e3));

  /* ---------- 상태판 한 줄씩 ---------- */
  /** ctx: {now, today, plans(내 일정 — assistant-core cleanPlans 모양), KINDS, tasks, consent('on'|''), push{on}, lastNews{t, mid, at}, planMsg(id)→{t, mid}} */
  function board(ctx) {
    ctx = ctx || {};
    const now = ctx.now || Date.now(), today = ctx.today || kday(now), out = [], KINDS = ctx.KINDS || {};
    const ddays = d => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / DAY);
    /* ① [챙겨 줘]·내 일정 */
    (ctx.plans || []).forEach(p => {
      const n = ddays(p.d), K = KINDS[p.k] || { t: '챙길 날', todo: [] }, left = (K.todo || []).length - (p.done || []).length;
      const rd = (p.rd && p.rd.length ? p.rd : [30, 7, 1, 0]).slice().sort((a, b) => b - a);
      const nextMs = rd.map(r => n - r).filter(x => x >= 0).map(x => atKst(addDays(today, x), MORNING)).filter(t => t > now).sort((a, b) => a - b)[0];
      let st = n < 0 ? 'done' : n <= 1 && left > 0 ? 'chk' : n <= 30 ? 'run' : 'wait';
      const pm = ctx.planMsg ? ctx.planMsg(p.id) : null;
      const last = n < 0 ? `${md(p.d)}이 지났어요` + (left > 0 ? ` · 할 일 ${left}개 남음` : ' · 할 일 모두 마침')
        : pm && pm.t ? pm.t : n === 0 ? `오늘이에요 · 할 일 ${Math.max(0, left)}개 남음` : n === 1 ? `내일이에요 · 할 일 ${Math.max(0, left)}개 남음` : `${md(p.d)}까지 ${n}일 남았어요`;
      out.push({ id: 'plan:' + p.id, src: 'plan', ref: p.id, title: (p.t || K.t) + (p.n ? ' — ' + p.n : ''), sub: md(p.d), st, last,
        next: n < 0 || !nextMs ? '' : whenText(nextMs, now), mid: pm && pm.mid ? pm.mid : '',
        acts: n < 0 ? [['view', '결과 보기'], ['stop', '목록에서 빼기']] : [['view', '결과 보기'], ['stop', '그만 챙기기']] });
    });
    /* ② 맞춤 소식(알림 요청) */
    if (ctx.consent === 'on') {
      const ln = ctx.lastNews;
      out.push({ id: 'news', src: 'news', title: '새 소식 먼저 알려 주기', sub: ctx.push && ctx.push.on ? '휴대폰 알림 받는 중' : '이 대화창으로 알려 드려요', st: ctx.loadErr ? 'chk' : 'run',
        last: ctx.loadErr ? '오늘 자료를 받지 못했어요 — 거래가 없다는 뜻은 아니에요' : ln && ln.t ? ln.t : '아직 새 소식이 없어요', mid: ln && ln.mid ? ln.mid : '',
        next: whenText(nextAt('day', now), now), acts: [['view', '결과 보기'], ['stop', '그만 챙기기']] });
    }
    /* ③ 정해 둔 때 다시 확인 */
    cleanTasks(ctx.tasks).forEach(t => {
      const running = t.run && now - t.run <= 10 * 60e3, due = t.next && t.next <= now;
      const st = running ? 'run' : t.fail || (due && t.last) ? 'chk' : t.every === 'once' && t.last ? 'done' : !t.last ? 'wait' : 'run';
      out.push({ id: 'task:' + t.id, src: 'task', ref: t.id, title: t.t, sub: t.every === 'day' ? '매일 아침' : t.every === 'week' ? '매주 월요일' : '한 번', st,
        last: running ? '지금 확인하고 있어요…' : t.last && t.last.t ? t.last.t : '아직 확인 전이에요', mid: t.last && t.last.mid ? t.last.mid : '',
        next: t.every === 'once' ? '' : due ? '지금' : whenText(t.next, now), acts: [due || !t.last ? ['run', '지금 확인'] : ['view', '결과 보기'], ['stop', '그만 챙기기']] });
    });
    return out.map(x => Object.assign(x, { stT: ST[x.st] })).sort((a, b) => ORDER[a.st] - ORDER[b.st]);
  }
  function addDays(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  /** 상태판 머리 한 줄: '맡긴 일 3개 · 확인 필요 1개' */
  function summary(items) {
    const live = (items || []).filter(x => x.st !== 'done'), chk = live.filter(x => x.st === 'chk').length;
    return { n: live.length, chk, t: live.length ? `맡긴 일 ${live.length}개` + (chk ? ` · 확인 필요 ${chk}개` : '') : '맡긴 일이 없어요' };
  }
  /** 비어 있을 때 예시 3개(누르면 바로 맡김) — 관심 단지가 있으면 첫째를 그 단지 시세로 */
  function examples(ctx) {
    ctx = ctx || {};
    const d = (ctx.danji || [])[0], out = [];
    if (d && d.apt) out.push({ k: 'q', q: d.apt + ' 시세', t: d.apt + ' 시세 변동', every: 'week', label: `매주 월요일, ${d.apt} 시세 변동 알려 줘` });
    out.push({ k: 'brief', label: '매일 아침, 오늘 브리핑 정리해 줘' });
    out.push({ k: 'cyweek', label: '매주 월요일, 이번 주 청약 정리해 줘' });
    if (out.length < 3) out.push({ k: 'news', label: '새 소식 생기면 먼저 알려 줘' });
    return out.slice(0, 3);
  }

  /* ---------- 한 번 누름 버튼(입력창 바로 위) ---------- */
  /** ctx: {hour(한국 시간), danji:[{apt}], homes:[{apt}], topics:[], cy(청약 관심), plans, consent, nTasks}
      돌려줌 최대 6개 [{id, t, a:'send'|'qv'|'run'|'open', v}] — 상황에 맞는 것 먼저, 남는 칸은 기본 세트 */
  function quick(ctx) {
    ctx = ctx || {};
    const out = [], add = b => { if (out.length < 6 && !out.some(x => x.id === b.id)) out.push(b); };
    const h = ctx.hour == null ? 9 : ctx.hour, d = (ctx.danji || [])[0], hm = (ctx.homes || [])[0];
    const cy = !!ctx.cy || (ctx.topics || []).indexOf('cy') >= 0 || (ctx.plans || []).some(p => p.k === 'cy');
    if (h >= 5 && h < 11) add({ id: 'brief', t: '오늘 브리핑', a: 'run', v: 'brief' });
    if (d && d.apt) add({ id: 'danji', t: '내 단지 시세 변동', a: 'send', v: d.apt + ' 시세' });
    if (hm && hm.apt) add({ id: 'home_tax', t: '내 집 세금 미리 보기', a: 'send', v: hm.apt + ' 종부세 얼마' });
    if (cy) add({ id: 'cyweek', t: '이번 주 청약', a: 'run', v: 'cyweek' });
    if ((ctx.plans || []).some(p => p.k === 'jeonse')) add({ id: 'jeonse', t: '전세 만기 재계약', a: 'qv', v: '@jeonse_renew' });
    if (ctx.nTasks) add({ id: 'tasks', t: '맡긴 일 ' + ctx.nTasks, a: 'open', v: 'tasks' });
    /* 기본 세트 */
    if (h >= 11 || h < 5) add({ id: 'brief', t: '오늘 브리핑', a: 'run', v: 'brief' });
    add({ id: 'cyweek', t: '이번 주 청약', a: 'run', v: 'cyweek' });
    add({ id: 'buy_when', t: '내 집 마련, 언제 살까', a: 'qv', v: '@buy_when' });
    add({ id: 'sell_when', t: '언제 팔면 좋을까', a: 'qv', v: '@sell_when' });
    add({ id: 'cy_where', t: '청약 당첨 가능성', a: 'qv', v: '@cy_where' });
    add({ id: 'jeonse', t: '전세 만기 재계약', a: 'qv', v: '@jeonse_renew' });
    return out;
  }

  /* ---------- 이번 주 청약(공개 청약홈 자료 notices.json) ---------- */
  const d8 = s => String(s || '').replace(/\D/g, '').slice(0, 8);
  const iso8 = s => s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) : '';
  /** 오늘부터 7일 안에 접수(특별공급·1순위·무순위)나 당첨 발표가 있는 공고 → {list:[{n, sd, g, what, d, u}], from, to} (가까운 날 순) */
  function cyWeek(rows, today) {
    const t0 = d8(today), t7 = d8(addDays(today, 6)), list = [];
    (rows || []).forEach(r => {
      if (!r || !r.n) return;
      const evs = [];
      const win = (a, what) => { const s = d8(a && a[0]), e = d8(a && a[1]) || s; if (s && e >= t0 && s <= t7) evs.push({ what, d: s < t0 ? t0 : s, end: e }); };
      win(r.sp, '특별공급 접수'); win(r.r1, '1순위 접수'); if (!evs.length) win(r.rc, '접수');
      const pw = d8(r.pw); if (pw && pw >= t0 && pw <= t7) evs.push({ what: '당첨 발표', d: pw, end: pw });
      if (!evs.length) return;
      evs.sort((a, b) => a.d < b.d ? -1 : 1);
      const e = evs[0];
      list.push({ n: txt(r.n, 60), sd: txt(r.sd, 12), g: txt(r.g, 12), what: e.what, d: iso8(e.d), end: iso8(e.end), u: /^https:\/\/www\.applyhome\.co\.kr\//.test(String(r.u || '')) ? r.u : '' });
    });
    list.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
    return { list, from: today, to: addDays(today, 6) };
  }
  /** 대화 줄 메시지(am 모양) */
  function cyWeekMsg(W, updated) {
    const L = W.list;
    if (!L.length) return { kind: 'cy', head: `이번 주(${md(W.from)}~${md(W.to)})에는 접수·발표하는 청약이 없어요`, body: '새 공고가 올라오면 이 대화창에서 먼저 알려 드릴게요.', at: updated ? '청약홈 공고 · ' + updated : '청약홈 공고', nums: [], links: [{ t: '청약 공고 모두 보기', href: 'chungyak/' }], ask: [['@cy_where', '내 청약 당첨 가능성']] };
    const top = L.slice(0, 3);
    return { kind: 'cy', head: `이번 주 청약 ${L.length}곳이에요`, body: '', list: top.map(x => `${md(x.d).replace(/^\d+월 /, '')} ${x.what} · ${x.n.replace(/\s*\(.*$/, '')}${x.g ? ' (' + x.g + ')' : ''}`).concat(L.length > 3 ? [`외 ${L.length - 3}곳은 [청약 공고 모두 보기]에서`] : []),
      at: updated ? '청약홈 공고 · ' + updated : '청약홈 공고', nums: [{ k: '접수·발표', v: L.length + '곳' }, { k: '가장 가까운 날', v: md(L[0].d) }], links: [{ t: '청약 공고 모두 보기', href: 'chungyak/' }].concat(L[0].u ? [{ t: '청약홈 공고문', href: L[0].u, ext: 1 }] : []), ask: [['@cy_where', '내 청약 당첨 가능성']] };
  }

  /* ---------- 전문가 맡긴 작업(이 기기 안) ---------- */
  const PRO_KINDS = {
    client: { t: '손님 리포트', href: 'agent/pro/report/' },
    listing: { t: '매물 설명서', href: 'agent/listing/' },
    weekly: { t: '주간 지역 리포트', href: 'agent/content/' },
    sheet: { t: '적정 가격 근거표', href: 'agent/sheet/' },
    field: { t: '주간 현장 보고서', href: 'pro/developer/#p-weekly' },
    target: { t: '광고 지역 추천', href: 'pro/developer/#p-target' },
    price: { t: '분양가 리포트', href: 'pro/developer/#p-price' },
    agency: { t: '분양대행 의뢰', href: 'bunyang/agency/#ask' }
  };
  const PRO_SETS = {
    agent: [['client', '오늘 손님 리포트 만들기'], ['listing', '새 매물 설명서'], ['weekly', '이번 주 지역 리포트'], ['sheet', '적정 가격 근거표']],
    bunyang: [['field', '주간 현장 보고서'], ['target', '광고 지역 추천'], ['price', '분양가 리포트'], ['agency', '분양대행 의뢰']]
  };
  function cleanPro(a, now) {
    now = now || Date.now();
    return (Array.isArray(a) ? a : []).map(x => {
      if (!x || !PRO_KINDS[x.k]) return null;
      const at = +x.at || 0; if (!at || now - at > PRO_KEEP) return null;
      const st = x.st === 'done' || x.st === 'chk' || x.st === 'run' ? x.st : 'wait';
      return { id: txt(x.id, 24), k: x.k, t: txt(x.t, 60) || PRO_KINDS[x.k].t, st, at, end: +x.end || 0, text: String(x.text || '').slice(0, MAX_TEXT), link: /^https?:\/\//.test(String(x.link || '')) ? String(x.link).slice(0, 2000) : '', why: txt(x.why, 80) };
    }).filter(x => x && x.id).sort((a, b) => b.at - a.at).slice(0, MAX_PRO);
  }
  const loadPro = (ls, now) => { try { return cleanPro(jparse(ls && ls.getItem(KEYS.pro), []), now); } catch (e) { return []; } };
  function savePro(ls, list, now) {
    let c = cleanPro(list, now);
    for (let i = 0; i < 3; i++) { try { if (!ls) throw 0; ls.setItem(KEYS.pro, JSON.stringify(c)); return { list: c, ok: true }; } catch (e) { if (!ls || c.length < 2) break; c = c.slice(0, Math.ceil(c.length / 2)); } }
    return { list: c, ok: false };
  }
  /** [버튼] 누름 → 대기 작업 하나(같은 종류 대기가 이미 있으면 그것) */
  function proAsk(list, k, now) {
    const c = cleanPro(list, now), w = c.find(x => x.k === k && x.st === 'wait');
    if (w) return { list: c, task: w };
    const one = { id: 'p' + now.toString(36) + Math.floor(Math.random() * 1296).toString(36), k, t: PRO_KINDS[k].t, st: 'wait', at: now };
    return { list: cleanPro([one].concat(c), now), task: one };
  }
  /** 도구 화면에서 결과가 나왔을 때: id(주소 ?tb=) 또는 같은 종류 대기 작업을 완료로, 없으면 새 완료 줄 */
  function proDone(list, info, now) {
    const c = cleanPro(list, now), k = info.k;
    if (!PRO_KINDS[k]) return { list: c, task: null };
    const w = (info.id && c.find(x => x.id === info.id)) || c.find(x => x.k === k && x.st === 'wait');
    const patch = { st: info.ok === false ? 'chk' : 'done', end: now, t: txt(info.t, 60) || PRO_KINDS[k].t, text: String(info.text || '').slice(0, MAX_TEXT), link: info.link || '', why: info.ok === false ? txt(info.why || '만들지 못했어요 — 다시 눌러 주세요', 80) : '' };
    if (w) { const n = c.map(x => x.id === w.id ? Object.assign({}, x, patch) : x); return { list: cleanPro(n, now), task: Object.assign({}, w, patch) }; }
    const one = Object.assign({ id: 'p' + now.toString(36) + Math.floor(Math.random() * 1296).toString(36), k, at: now }, patch);
    return { list: cleanPro([one].concat(c), now), task: one };
  }
  const proDel = (list, id, now) => cleanPro(list, now).filter(x => x.id !== id);
  /** 전문가 상태판 줄: 하루 넘게 대기면 확인 필요 */
  function proBoard(list, now) {
    return cleanPro(list, now).map(x => {
      const st = x.st === 'wait' && now - x.at > DAY ? 'chk' : x.st;
      const when = whenText(x.end || x.at, now).replace(/ (아침|낮|저녁)$/, '');
      const last = st === 'done' ? `${when} 만들었어요` + (x.text ? ` · ${x.text.replace(/\s+/g, ' ').replace(/[.…]+\s*$/, '').slice(0, 40)}…` : '')
        : st === 'chk' ? (x.why || '아직 만들지 않았어요 — 이어서 만들어 주세요') : '만드는 화면에서 [만들기]를 누르면 여기에 결과가 남아요';
      return { id: x.id, k: x.k, title: x.t, st, stT: ST[st], last, href: PRO_KINDS[x.k].href, text: x.text, link: x.link };
    }).sort((a, b) => ORDER[a.st] - ORDER[b.st]);
  }

  /* ---------- 다른 기기에서 이어 보기(서버를 거치지 않음) ---------- */
  const CODE_ABC = 'ACDEFGHJKLMNPQRTUVWXY34679';   // 헷갈리는 글자(0·O·1·I·L·B·8·S·5·Z·2) 뺌
  const CODE_LEN = 6, HX_TTL = 30 * 60e3, PBK = 150000, HX_PREFIX = 'J1';
  function makeCode(rand) {
    const r = rand || (n => { const a = new Uint8Array(n); (root.crypto || require('crypto').webcrypto).getRandomValues(a); return a; });
    const b = r(CODE_LEN * 2); let s = '';
    for (let i = 0; s.length < CODE_LEN && i < b.length; i++) if (b[i] < 26 * 9) s += CODE_ABC[b[i] % 26];
    while (s.length < CODE_LEN) s += CODE_ABC[r(1)[0] % 26];
    return s;
  }
  const normCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
  const showCode = c => c.slice(0, 3) + ' ' + c.slice(3);
  /** 대화 줄을 옮길 모양으로 가볍게(글·카드 제목과 숫자 4개·비서 소식 제목) */
  function slimMsg(m) {
    if (!m || m.typing) return null;
    const o = { id: txt(m.id, 120), at: +m.at || 0, who: m.who === 'me' ? 'me' : 'bot' };
    if (m.who === 'me') { if (!m.t) return null; o.t = String(m.t).slice(0, 400); return o; }
    if (m.card) { o.card = { head: txt(m.card.head, 120), ex: txt(m.card.ex, 200), nums: (m.card.nums || []).slice(0, 4).map(n => ({ k: txt(n.k, 30), v: txt(n.v, 40) })) }; if (m.sid) o.sid = txt(m.sid, 30); return o; }
    if (m.am) { o.am = { kind: txt(m.am.kind, 12), head: txt(m.am.head, 140), body: txt(m.am.body, 300), at: txt(m.am.at, 80), nums: [], links: [], ask: [] }; return o; }
    if (m.care) { o.care = { d: txt(m.care.d, 10), k: txt(m.care.k, 12), t: txt(m.care.t, 30), rd: Array.isArray(m.care.rd) ? m.care.rd.slice(0, 4) : undefined }; return o; }
    if (m.hello) { o.hello = 1; o.t = txt(m.t, 300); return o; }
    if (m.t) { o.t = String(m.t).slice(0, 600); return o; }
    return null;
  }
  /** 옮길 묶음: {v, t, plans, tasks, prefs, log} — log 는 최근 것부터 maxLog 개 */
  function pack(src, now, maxLog) {
    const log = (src.log || []).map(slimMsg).filter(Boolean);
    return { v: 1, t: now, plans: Array.isArray(src.plans) ? src.plans : [], tasks: cleanTasks(src.tasks), prefs: src.prefs || null, log: maxLog == null ? log : maxLog <= 0 ? [] : log.slice(-maxLog), all: log.length };
  }
  /** 받은 묶음 합치기(같은 id 는 하나) — 이 기기의 것은 지우지 않아요 */
  function merge(local, inc) {
    const ids = {}, log = [];
    (local.log || []).concat((inc.log || []).map(slimMsg).filter(Boolean)).forEach(m => { if (!m) return; if (m.id && ids[m.id]) return; if (m.id) ids[m.id] = 1; log.push(m); });
    log.sort((a, b) => (a.at || 0) - (b.at || 0));
    const pk = p => p.d + '|' + (p.t || '') + '|' + p.k, have = {}; (local.plans || []).forEach(p => have[pk(p)] = 1);
    const plans = (local.plans || []).concat((inc.plans || []).filter(p => p && p.d && !have[pk(p)]));
    const tk = t => t.k + '|' + (t.q || ''), ht = {}; (local.tasks || []).forEach(t => ht[tk(t)] = 1);
    const tasks = cleanTasks((local.tasks || []).concat(cleanTasks(inc.tasks).filter(t => !ht[tk(t)])));
    const prefs = local.prefs && local.prefs.t ? local.prefs : inc.prefs || local.prefs || null;
    return { log, plans, tasks, prefs, added: { log: log.length - (local.log || []).length, plans: plans.length - (local.plans || []).length, tasks: tasks.length - cleanTasks(local.tasks).length } };
  }
  const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return (typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const webc = () => root.crypto && root.crypto.subtle ? root.crypto : (typeof require === 'function' ? require('crypto').webcrypto : null);
  async function zipBytes(u8, inflate) {
    const CS = inflate ? root.DecompressionStream : root.CompressionStream;
    if (!CS) return null;
    const s = new Blob([u8]).stream().pipeThrough(new CS('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function keyOf(code, salt) {
    const C = webc(), base = await C.subtle.importKey('raw', new TextEncoder().encode('jipyebo-handoff|' + normCode(code)), 'PBKDF2', false, ['deriveKey']);
    return C.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: PBK, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  /** 잠그기 → 'J1' + z(압축 1|0) + base64url(salt16 + iv12 + 암호문) */
  async function seal(obj, code) {
    const C = webc(), raw = new TextEncoder().encode(JSON.stringify(obj));
    let z = await zipBytes(raw, false).catch(() => null); const zf = z && z.length < raw.length ? 1 : 0; if (!zf) z = raw;
    const salt = C.getRandomValues(new Uint8Array(16)), iv = C.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await C.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(HX_PREFIX + zf) }, await keyOf(code, salt), z));
    const all = new Uint8Array(28 + ct.length); all.set(salt, 0); all.set(iv, 16); all.set(ct, 28);
    return HX_PREFIX + zf + b64u(all);
  }
  /** 열기 → {ok, data} | {ok:false, why:'form'|'code'|'old'} (30분 지난 묶음은 받지 않음) */
  async function open(str, code, now) {
    const s = String(str || '').trim().replace(/^.*[#&]hx=/, '').replace(/&.*$/, '').replace(/\s+/g, '');
    if (s.slice(0, 2) !== HX_PREFIX || !/^[01]$/.test(s[2])) return { ok: false, why: 'form' };
    let all; try { all = unb64u(s.slice(3)); } catch (e) { return { ok: false, why: 'form' }; }
    if (all.length < 45) return { ok: false, why: 'form' };
    let pt;
    try { pt = new Uint8Array(await webc().subtle.decrypt({ name: 'AES-GCM', iv: all.slice(16, 28), additionalData: new TextEncoder().encode(HX_PREFIX + s[2]) }, await keyOf(code, all.slice(0, 16)), all.slice(28))); }
    catch (e) { return { ok: false, why: 'code' }; }
    try { if (s[2] === '1') pt = await zipBytes(pt, true); const data = JSON.parse(new TextDecoder().decode(pt)); if (!data || data.v !== 1) return { ok: false, why: 'form' }; if ((now || Date.now()) - (+data.t || 0) > HX_TTL) return { ok: false, why: 'old' }; return { ok: true, data }; }
    catch (e) { return { ok: false, why: 'form' }; }
  }
  /** QR 에 담을 만큼 줄이기: 주소 길이 maxLen 안에서 대화를 최대한(최근 것부터) */
  async function sealFit(src, code, now, base, maxLen) {
    let lo = 0, hi = (src.log || []).length, best = null;
    const tryN = async n => { const s = await seal(pack(src, now, n), code); return base.length + 4 + s.length <= maxLen ? s : null; };
    const s0 = await tryN(hi); if (s0) return { s: s0, n: hi, all: hi };
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2), s = await tryN(mid); if (s) { best = { s, n: mid }; lo = mid; } else hi = mid - 1; if (hi - lo <= 0) break; }
    if (!best) { const s = await tryN(lo); best = s ? { s, n: lo } : null; }
    return best ? Object.assign(best, { all: (src.log || []).length }) : null;
  }

  /* ---------- 자동 이어 보기(대표 승인 전 — 꺼 둠) ---------- */
  const SYNC = { enabled: SYNC_ENABLED, keep: ['대화 줄(최근 500개)', '맡긴 일·내 일정', '관심 지역·단지'], days: 180, never: ['휴대폰 알림 주소', 'AI 시험 코드', '계약서·등기 사진'], action: 'asstSync' };

  const API = { SYNC_ENABLED, SYNC, KEYS, ST, TASK_KINDS, PRO_KINDS, PRO_SETS, MAX_TASKS, MAX_PRO, HX_TTL, CODE_LEN, kday, nextAt, whenText, md, addDays,
    cleanTasks, loadTasks, saveTasks, addTask, delTask, startTask, doneTask, dueTasks, board, summary, examples, quick, cyWeek, cyWeekMsg,
    cleanPro, loadPro, savePro, proAsk, proDone, proDel, proBoard, makeCode, normCode, showCode, slimMsg, pack, merge, seal, open, sealFit };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_TBC = API;
})(typeof window !== 'undefined' ? window : globalThis);
