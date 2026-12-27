/* 맞춤형 비서톡(대표 개발 순서 2단계 — 2026-12-27) — 화면 없음, 계산만. 시험: node tools/asst-tailor-test.js
   알림 순간에 그 사람의 내 집·관심 단지·관심 지역·이전 질문 주제를 오늘 바뀐 소식과 이어서
     ① '왜 나에게 중요한지' 쉬운 말 한 줄(숫자·기간은 공용 계산 rep-core — 지도·AI 와 같은 기간·같은 값)  ② 그 사람에게 가장 쓸모 있는 다음 질문 2~3개  ③ AI(v2)가 이어 받을 근거 줄 을 만들어요.
   - 모두 기기 안에서 공개 자료로 계산해요. 서버로 아무것도 보내지 않아요(관심 단지·질문 문장 그대로 — 지금 알림 구조와 같음).
   - AI 는 부르지 않아요. 사용자가 알림·단추를 눌러 질문할 때만 내 비서 화면이 v2 를 불러요(비용 0원 → 물을 때만).
   - 숫자는 소식 카드에 이미 있는 집예보 자료 값만 써요. 수익률·미래 가격·전망은 만들지 않아요. 광고성 항목(ad·lead·web)은 다루지 않아요(정보 알림만).
   - 질문 단추 값은 '^q:질문' — 손으로 친 질문과 같은 경로(v2 가 켜져 있으면 v2 가 앞 대화·카드 근거와 함께 답).
   - 켜짐: assets/config.js ASST_TAILOR === true(기본 꺼짐) 또는 이 기기 미리 보기(jdj_tailor_preview=1, 주소 ?preview=tailor). 꺼져 있으면 부르는 쪽이 지금 그대로.
   window.JDJ_ATAILOR = { on, topicsOf, roleOf, why, asks, basis, tailor, push, rank, repOf, moveLine } */
(function (root) {
  'use strict';
  const PV = 'jdj_tailor_preview';
  function on(cfg, ls) {
    try { if (cfg && cfg.ASST_TAILOR === true) return true; return !!(ls && ls.getItem && ls.getItem(PV) === '1'); } catch (e) { return false; }
  }

  /* ---------- 이전 질문 주제(낱말 이름만 — 문장은 남기지 않아요) ---------- */
  const TOPIC_RX = {
    tax: /(세금|종부세|재산세|양도세|양도소득|취득세|보유세|증여|상속|비과세)/,
    loan: /(대출|금리|이자|DSR|LTV|한도|주담대)/i,
    jeonse: /(전세|월세|보증금|세입자|보증보험|역전세|깡통)/,
    cy: /(청약|분양|가점|특공|특별공급)/,
    sell: /(팔|매도|처분|내놓)/,
    buy: /(살까|사도|매수|구입|사려|살\s*만)/,
    redev: /(재개발|재건축|정비구역|분담금|입주권)/
  };
  /** qs = [{t, at}](이 기기 기억 — amem summary qs) → 최근 30일 주제 이름 ['tax', …](최근 것이 앞, 같은 주제 한 번) */
  function topicsOf(qs, now) {
    now = +now || Date.now();
    const out = [];
    (Array.isArray(qs) ? qs : []).filter(q => q && q.t && (!q.at || (q.at <= now && now - q.at < 30 * 864e5)))
      .sort((a, b) => (+b.at || 0) - (+a.at || 0))
      .forEach(q => Object.keys(TOPIC_RX).forEach(k => { if (TOPIC_RX[k].test(String(q.t)) && out.indexOf(k) < 0) out.push(k); }));
    return out.slice(0, 6);
  }

  /* ---------- 공통 글 도구 ---------- */
  const sameApt = (a, b) => !!(a && b && a.apt && b.apt && String(a.apt).replace(/\s/g, '') === String(b.apt).replace(/\s/g, '') && (!a.code || !b.code || String(a.code) === String(b.code) || String(a.code) === String(b.g || '') || String(a.g || '') === String(b.code)));
  const jong = w => { const c = String(w || '').charCodeAt(String(w || '').length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? 1 : 0; };
  const iga = w => jong(w) ? '이' : '가';
  const eunNeun = w => jong(w) ? '은' : '는';
  function won(m) {   // 만 원 → '1억 6,300만 원'
    m = Math.round(+m || 0); if (!m) return '';
    const e = Math.floor(m / 1e4), r = m % 1e4;
    return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`;
  }
  const pctTxt = x => `${Math.abs(Math.round(x * 10) / 10)}%`;
  const NO_FUTURE = /(오를\s*(거|것)|내릴\s*(거|것)|전망|예상\s*수익|수익률|오를\s*가능성|상승\s*예상|하락\s*예상)/;

  /* ---------- 이 소식이 누구 이야기인지 ---------- */
  /** item = 내 비서 소식(assistant-core proactive — kind·cx·apt·ar·pk …) 또는 알림 센터 사건(alerts-core — k·apt·code)
      ctx = { homes:[{code,dong,apt,band}], watch:[…], areas:[{g,n}], topics:['tax',…], plans:[{k,d,g}] }
      → { r:'own'|'watch'|'area'|'topic'|'', d(그 단지·지역), tp(맞은 주제) } */
  function subjOf(item) {
    if (!item) return null;
    if (item.cx && item.cx.apt) return { apt: item.cx.apt, code: item.cx.g, dong: item.cx.dong, band: item.cx.band };
    if (item.apt) return { apt: item.apt, code: item.code || item.g || '', dong: item.dong || '', band: item.band || '' };
    return null;
  }
  const KIND_TOPIC = { policy: o => o.pk === 'tax' ? 'tax' : o.pk === 'loan' ? 'loan' : o.pk === 'cy' ? 'cy' : o.pk === 'supply' ? 'redev' : '', rate: () => 'loan', tax: () => 'tax', cy: () => 'cy', cynear: () => 'cy', jeonse: () => 'jeonse', rent: () => 'jeonse', gap: () => 'jeonse', zone: () => 'redev', reg: () => 'loan' };
  function kindOf(item) { return String((item && (item.kind || item.k)) || ''); }
  function roleOf(item, ctx) {
    ctx = ctx || {};
    const s = subjOf(item), homes = ctx.homes || [], watch = ctx.watch || [], k = kindOf(item);
    if (s) {
      const h = homes.find(d => sameApt(d, s)); if (h) return { r: 'own', d: h };
      const w = watch.find(d => sameApt(d, s)); if (w) return { r: 'watch', d: w };
    }
    const g = String((s && s.code) || item.g || item.code || '');
    if (/^\d{5}$/.test(g)) {
      const h = homes.find(d => String(d.code) === g); if (h) return { r: 'area', d: { g, n: h.dong || '', own: 1, apt: h.apt } };
      const a = (ctx.areas || []).find(x => String(x.g) === g); if (a) return { r: 'area', d: a };
    }
    if (k === 'reg' && item.where) return { r: 'area', d: { n: item.where } };
    const tf = KIND_TOPIC[k] ? KIND_TOPIC[k](item) : '';
    if (tf && (ctx.topics || []).indexOf(tf) >= 0) return { r: 'topic', tp: tf };
    return { r: '' };
  }

  /* ---------- ① 왜 나에게 중요한지(쉬운 말 한 줄 — 근거 있는 것만) ---------- */
  const TOPIC_KO = { tax: '세금', loan: '대출·금리', jeonse: '전세', cy: '청약', sell: '집 팔기', buy: '집 사기', redev: '재개발·재건축' };
  /* 기간·값은 공용 계산 rep-core(window.JDJ_REP — 지도·AI 도구와 같은 계산, engine/calc #850) 하나로:
     시·군·구 공개 자료의 마지막 계약일부터 최근 3개월(값에 쓴 거래 5건 미만이면 최근 1년), 비교는 그 직전 같은 길이. 끝 날은 확인일이 아니라 실제 마지막 계약일.
     ctx.units = { 시군구코드: price/{구}.json units } (이 기기가 공개 자료를 받아 넘김) · units 행 [11] = [계약일, 전용㎡, 층, 금액(만원), 유형, 신고가] */
  const toRows = u => (Array.isArray(u && u[11]) ? u[11] : []).filter(x => Array.isArray(x) && +x[3] > 0).map(x => ({ date: String(x[0]), area: +x[1], amt: +x[3], share: 0, direct: x[4] === 1 ? 1 : 0 }));
  function dayBefore(d) { const s = String(d || ''); if (!/^\d{8}$/.test(s)) return ''; const t = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) - 864e5); return t.getUTCFullYear() + String(t.getUTCMonth() + 1).padStart(2, '0') + String(t.getUTCDate()).padStart(2, '0'); }
  /** 소식의 단지·평형 → { m, label, period, n, v(총액 중간값 만원), ppy(3.3㎡당 만원), why1, prev:{label, period, n, v}|null, chg(%)|null } | null(자료 없음) */
  function repOf(item, ctx) {
    ctx = ctx || {};
    const REP = ctx.REP || root.JDJ_REP, s = subjOf(item), U = s && ctx.units ? ctx.units[String(s.code)] : null;
    if (!REP || !s || !Array.isArray(U) || !U.length) return null;
    const all = []; U.forEach(u => toRows(u).forEach(r => all.push(r)));
    const win = REP.window(REP.lastDay(all)); if (!win) return null;
    const u = U.find(r => r && r[2] === s.apt && (!s.dong || r[1] === s.dong) && (!s.band || r[3] === s.band)); if (!u) return null;
    const rows = toRows(u), cur = REP.pick(rows, win); if (!cur || !cur.lead) return null;
    const pp = REP.pick(rows, win, { val: r => (r.area > 0 && r.amt > 0 ? r.amt * REP.PY / r.area : null) }), ppB = pp ? (cur.m === 3 ? pp.m3 : pp.y1) : null;
    const pw = REP.window(dayBefore(cur.from)), P = pw ? REP.pick(rows, pw, { min: 1 }) : null, pb = P ? (cur.m === 3 ? P.m3 : P.y1) : null;
    const prev = pb && pb.v != null && pb.n > 0 ? { label: cur.m === 3 ? '그 전 3개월' : '그 전 1년', period: REP.span(pb.from, pb.to), n: pb.n, v: pb.v } : null;
    return { m: cur.m, label: cur.label, period: cur.period, n: cur.n, v: cur.v, ppy: ppB && ppB.v != null ? Math.round(ppB.v) : null, why1: cur.why || '',
      prev, chg: prev ? Math.round((cur.v / prev.v - 1) * 1000) / 10 : null };
  }
  /** rp(repOf) → 쉬운 말 한 줄. short: 알림용 짧은 꼴 */
  function moveLine(rp, short) {
    if (!rp || !(rp.v > 0)) return '';
    const dir = rp.chg == null ? '' : Math.abs(rp.chg) < 0.05 ? `${rp.prev.label}과 같아요` : `${rp.prev.label}보다 ${pctTxt(rp.chg)} ${rp.chg > 0 ? '올랐어요' : '내렸어요'}`;
    if (short) return `${rp.label}(${rp.period}) 실거래 중간값 ${won(rp.v)}(${rp.n}건)${dir ? ', ' + dir : '이에요'}`;
    return `실거래 중간값이 ${rp.label}(${rp.period}) ${won(rp.v)}${rp.ppy ? `(3.3㎡당 ${won(rp.ppy)}` + `·${rp.n}건)` : `(${rp.n}건)`}이에요.` +
      (rp.prev ? ` ${rp.prev.label}(${rp.prev.period}) ${won(rp.prev.v)}(${rp.prev.n}건)${rp.chg != null && Math.abs(rp.chg) >= 0.05 ? `보다 ${pctTxt(rp.chg)} ${rp.chg > 0 ? '올랐어요' : '내렸어요'}` : '과 같아요'}.` : '') +
      (rp.why1 ? ` ${rp.why1}.` : '');
  }
  /** 문장 끝에서 자르기(낱말 중간에서 끊지 않음) */
  function cut(s, n) {
    s = String(s || ''); if (s.length <= n) return s;
    const parts = s.split(/(?<=[.?!요])\s+/); let out = '';
    for (const p of parts) { if ((out ? out + ' ' + p : p).length > n) break; out = out ? out + ' ' + p : p; }
    return out || s.slice(0, n - 1) + '…';
  }
  function why(item, ctx) {
    const R = roleOf(item, ctx), k = kindOf(item), s = subjOf(item), nm = s ? s.apt : '';
    const rp = repOf(item, ctx), mv = moveLine(rp);
    const who = R.r === 'own' ? `내 집 ${nm}` : R.r === 'watch' ? `관심 단지 ${nm}` : '';
    let out = '';
    if (k === 'insight' && (who || R.r === 'area')) {
      const sb = who || `내 동네 ${nm}`, band = s && s.band ? ' ' + s.band : '';
      /* 공용 계산 값이 있을 때만 숫자 — 없으면 숫자 없이(카드의 분기 이름 값은 알림 문장에 옮기지 않음) */
      out = mv ? `${sb}${band}${eunNeun(band || sb)} ${mv}` : `${sb}${band}의 실거래 흐름이 바뀌었어요. 눌러서 최근 3개월 실거래를 확인해 보세요.`;
      if (R.r === 'own') out += ' 팔거나 갈아탈 계획이 있다면 세금과 함께 보면 좋아요.';
    } else if ((k === 'high' || k === 'trade' || k === 'drop') && who) {
      const t = String(item.t || '').replace(/^[^:]+:\s*/, '');
      out = `${who}에 ${k === 'high' ? '신고가' : k === 'drop' ? '눈에 띄게 낮은' : '새'} 거래가 올라왔어요${t ? `(${t})` : ''}.` + (R.r === 'own' ? ' 내 집 시세를 다시 확인해 볼 때예요.' : '');
    } else if (k === 'jeonse' && who) {
      out = `${who}의 ${String(item.t || '전세가율이 바뀌었어요')}.` + (item.jr >= 80 ? ' 전세가율이 80% 이상이면 보증금을 돌려받기 어려워질 수 있어 계약 전 꼭 확인해요.' : '');
    } else if (k === 'reg') {
      out = `${item.where ? `내 동네(${item.where})` : '내 동네'}에 규제 변화가 있어요. 대출 한도와 세금이 달라질 수 있어요.`;
    } else if (k === 'zone') {
      out = String(item.t || '');
    } else if (R.r === 'topic') {
      out = `최근 ${TOPIC_KO[R.tp] || ''}에 대해 물어보셔서 먼저 챙겨 드려요.`;
    }
    if (!out && item && typeof item.why === 'string' && !/직접 연결은 확인되지/.test(item.why)) out = item.why;   // 소식 카드가 이미 만든 연결 이유(근거 있는 것만)
    out = String(out || '').replace(/\s+/g, ' ').trim();
    return NO_FUTURE.test(out) ? '' : cut(out, 220);
  }

  /* ---------- ② 그 사람에게 가장 쓸모 있는 다음 질문 ---------- */
  const Q = (q, label) => ['^q:' + q.slice(0, 120), label.slice(0, 24)];
  function asks(item, ctx, n) {
    ctx = ctx || {}; n = n || 3;
    const R = roleOf(item, ctx), k = kindOf(item), s = subjOf(item), tp = ctx.topics || [];
    const nm = s ? [s.dong, s.apt, s.band].filter(Boolean).join(' ') : '';
    const up = item && item.cx ? item.cx.chg > 0 : k === 'high';
    const jeonsePlan = (ctx.plans || []).some(p => p && p.k === 'jeonse') || tp.indexOf('jeonse') >= 0;
    let L = [];
    if (nm && R.r === 'own' && /^(insight|high|trade|drop|mydj)$/.test(k)) {
      L = [Q(`${nm} 지금 팔면 양도세는 얼마예요?`, '지금 팔면 세금은?'), Q(`${nm} 팔고 갈아탈 만한 비슷한 값 단지는?`, '갈아탈 만한 단지는?'), Q(`${nm} 전세 놓으면 보증금은 얼마쯤 받아요?`, '전세 놓으면 얼마?')];
      if (tp.indexOf('loan') >= 0) L.splice(1, 0, Q(`${nm} 담보로 대출은 얼마까지 돼요?`, '담보 대출 한도는?'));
    } else if (nm && R.r === 'watch' && /^(insight|high|trade|drop|mydj)$/.test(k)) {
      L = up ? [Q(`${nm} 왜 올랐어요?`, '왜 올랐어요?'), Q(`${nm} 사려면 현금이 얼마 필요해요?`, '필요한 현금은?'), Q(`${nm}와 비슷한 값 다른 단지는?`, '비슷한 값 다른 단지')]
        : k === 'drop' ? [Q(`${nm} 이번 거래가 급매인지 어떻게 알아요?`, '급매인지 확인'), Q(`${nm} 사려면 현금이 얼마 필요해요?`, '필요한 현금은?'), Q(`${nm} 최근 전세 시세는?`, '전세 시세는?')]
        : [Q(`${nm} 왜 내렸어요?`, '왜 내렸어요?'), Q(`${nm} 사려면 현금이 얼마 필요해요?`, '필요한 현금은?'), Q(`${nm}와 비슷한 값 다른 단지는?`, '비슷한 값 다른 단지')];
      if (tp.indexOf('loan') >= 0) L.splice(1, 0, Q(`${nm} 살 때 대출은 얼마까지 돼요?`, '대출 한도는?'));
      if (tp.indexOf('tax') >= 0) L.splice(1, 0, Q(`${nm} 사면 취득세는 얼마예요?`, '취득세는?'));
    } else if (k === 'jeonse' && nm) {
      L = R.r === 'own' ? [Q(`${nm} 전세가율이 바뀌면 지금 전세 보증금은 얼마가 적당해요?`, '보증금 얼마가 적당?'), Q(`${nm} 지금 팔면 양도세는 얼마예요?`, '지금 팔면 세금은?')]
        : [Q(`${nm} 전세로 들어가면 전세보증보험 들 수 있어요?`, '보증보험 들 수 있어?'), Q(`${nm} 전세가율 높으면 위험해요?`, '전세가율 위험해?'), Q(`${nm} 최근 전세 시세는?`, '전세 시세는?')];
      if (jeonsePlan && R.r !== 'own') L.unshift(L.splice(0, 1)[0]);
    } else if (k === 'reg') {
      const w = item.where || '내 동네';
      L = [Q(`${w} 규제가 바뀌면 내 대출 한도는 어떻게 돼요?`, '대출 한도 변화는?'), Q(`${w} 규제 바뀌면 세금은 어떻게 달라져요?`, '세금 변화는?'), Q(`${w} 토지거래허가구역이면 실거주해야 해요?`, '실거주 의무는?')];
    } else if (k === 'zone') {
      const z = String(item.t || '').replace(/^따라보는 구역\s*/, '').split(/이 다음 단계|가 다음 단계/)[0].trim();
      L = [Q(`${z} 다음 단계까지 보통 얼마나 걸려요?`, '다음 단계까지 얼마나?'), Q(`${z} 분담금은 어떻게 정해져요?`, '분담금은 어떻게?')];
    } else if (k === 'rate' || (k === 'policy' && item.pk === 'loan')) {
      L = [Q('금리가 바뀌면 내 대출 이자는 한 달에 얼마나 달라져요?', '내 이자 변화는?'), Q('지금 조건이면 대출은 얼마까지 돼요?', '대출 한도는?')];
    } else if (k === 'tax' || (k === 'policy' && item.pk === 'tax')) {
      const h = (ctx.homes || [])[0];
      L = h ? [Q(`${[h.dong, h.apt, h.band].filter(Boolean).join(' ')} 올해 보유세는 얼마예요?`, '내 집 보유세는?'), Q(`${[h.dong, h.apt].filter(Boolean).join(' ')} 지금 팔면 양도세는 얼마예요?`, '지금 팔면 세금은?')]
        : [Q('이번 세법 변화가 나한테 해당돼요?', '나한테 해당돼요?')];
    }
    /* 소식 카드가 이미 가진 질문('~…')은 그 뒤에 — 중복 없이 */
    (Array.isArray(item && item.ask) ? item.ask : []).forEach(a => { if (a && typeof a[0] === 'string' && a[0][0] === '~') { const q = a[0].slice(1); if (!L.some(x => x[0].slice(3) === q)) L.push(Q(q, String(a[1] || q))); } });
    const seen = {}; L = L.filter(x => x && !seen[x[1]] && (seen[x[1]] = 1) && !NO_FUTURE.test(x[0]));
    return L.slice(0, n);
  }

  /* ---------- ③ AI 가 이어 받을 근거 줄(대화 기록 카드 줄 — 200자) ---------- */
  function basis(item, ctx) {
    const R = roleOf(item, ctx), s = subjOf(item), k = kindOf(item), rp = k === 'insight' ? repOf(item, ctx) : null;
    const who = R.r === 'own' ? '사용자의 내 집' : R.r === 'watch' ? '사용자의 관심 단지' : R.r === 'area' ? '사용자의 관심 지역' : '';
    const subj = s ? [s.dong, s.apt, s.band].filter(Boolean).join(' ') : '';
    const src = String((item && item.at) || '').slice(0, 60);
    if (rp && rp.v > 0) {   // 다음 턴 AI 가 그대로 이어 받는 숫자(공용 계산 한 묶음 — 지도·AI 도구와 같은 기간·값)
      const pv = rp.prev ? `, ${rp.prev.label}(${rp.prev.period}) ${won(rp.prev.v)}(${rp.prev.n}건) 대비 ${rp.chg > 0 ? '+' : rp.chg < 0 ? '−' : ''}${pctTxt(rp.chg || 0)}` : '';
      return `알림 근거(${who || '소식'} · 집예보 공용 계산, 지도·AI와 같은 기간·값): ${subj} ${rp.label}(${rp.period}) 중간값 ${won(rp.v)}(${rp.ppy ? `3.3㎡당 ${won(rp.ppy)}·` : ''}${rp.n}건)${pv}`.replace(/\s+/g, ' ').slice(0, 200);
    }
    const fact = k === 'insight' ? String(item.head || '') : String((item && (item.t || item.body || item.head)) || '').slice(0, 100);
    return `알림으로 보낸 소식(${k || '소식'}${who ? ' · ' + who : ''}): ${subj ? subj + ' — ' : ''}${fact}${src ? ' · 출처 ' + src : ''}`.replace(/\s+/g, ' ').slice(0, 200);
  }

  /* ---------- 고르기·한 벌로 묶기 ---------- */
  const ROLE_PTS = { own: 4, watch: 3, area: 2, topic: 1, '': 0 };
  const isAd = m => !!(m && (m.ad || m.lead || /^(web|lead|ad|hot)$/.test(kindOf(m))));
  /** 내 집 > 관심 단지 > 관심 지역 > 이전 질문 주제 > 그 밖, 같은 자리면 원래 중요도(pri) 순. 광고성·자동 뉴스·자료 확인 중(hold)은 뺌 */
  function rank(msgs, ctx) {
    return (msgs || []).filter(m => m && !isAd(m) && kindOf(m) !== 'hold' && kindOf(m) !== 'fail')
      .map((m, i) => ({ m, i, p: ROLE_PTS[roleOf(m, ctx).r] || 0 }))
      .sort((a, b) => b.p - a.p || (+b.m.pri || 0) - (+a.m.pri || 0) || a.i - b.i).map(x => x.m);
  }
  /** → { m, role, why, asks:[[qv,label]], basis, cls:'info' } | null */
  function tailor(msgs, ctx) {
    const L = rank(msgs, ctx), m = L[0]; if (!m) return null;
    const rp = kindOf(m) === 'insight' ? repOf(m, ctx) : null, sj = subjOf(m) || {};
    /* 카드 글도 같은 공용 계산 값으로(한 카드 안에 엔진 분기 값과 공용 계산 값이 섞이지 않게) — 공용 값이 없으면 카드는 원래 그대로 */
    const card = rp && rp.v > 0 ? { head: `${rp.chg == null ? '실거래 흐름' : rp.chg > 0 ? '값이 오른 곳' : rp.chg < 0 ? '값이 내린 곳' : '값이 그대로인 곳'}: ${sj.apt}`,
      short: `${rp.chg == null ? '실거래 흐름' : rp.chg > 0 ? '값이 오른 곳' : rp.chg < 0 ? '값이 내린 곳' : '값이 그대로'} · ${sj.apt}`.slice(0, 40),
      num: rp.chg == null ? '' : `${rp.chg > 0 ? '+' : rp.chg < 0 ? '−' : ''}${pctTxt(rp.chg)}`, body: moveLine(rp, false),
      at: '국토교통부 실거래 공개 자료 · 집예보 공용 계산(지도·AI와 같은 기간·값)' } : null;
    return { m, role: roleOf(m, ctx).r, why: why(m, ctx), asks: asks(m, ctx, 3), basis: basis(m, ctx), rp, card, code: sj.code || '', cls: 'info', more: L.length - 1 };
  }
  /** 알림 한 벌: { title, body, actions:[{action:'a0'|'a1', title}], asks } — 알림 단추는 2개까지(안드로이드), 단추 글은 짧게 */
  function push(T) {
    if (!T || !T.m) return null;
    const m = T.m, head = String(m.short || m.head || m.t || '').replace(/\*\*/g, '').trim();
    const pre = T.role === 'own' ? '내 집 소식' : T.role === 'watch' ? '관심 단지 소식' : T.role === 'area' ? '내 동네 소식' : '오늘 챙길 소식';
    const title = `집예보 비서 · ${pre}`.slice(0, 60);
    const s = subjOf(m), mv = moveLine(T.rp, true);
    const lead = mv && s ? `${T.role === 'own' ? '내 집' : T.role === 'watch' ? '관심 단지' : ''} ${s.apt} ${s.band || ''}: ${mv}.`.replace(/\s+/g, ' ').trim() : (T.why || head);
    const tail = T.more > 0 ? ` 외 ${Math.min(T.more, 2)}가지` : '';
    const body = cut(lead, 140 - tail.length) + tail;
    const acts = (T.asks || []).slice(0, 2).map((a, i) => ({ action: 'a' + i, title: String(a[1]).slice(0, 20) }));
    return { title, body, actions: acts, asks: (T.asks || []).slice(0, 3) };
  }

  const API = { PV, TOPIC_RX, on, topicsOf, roleOf, why, asks, basis, rank, tailor, push, repOf, moveLine, NO_FUTURE };
  root.JDJ_ATAILOR = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
