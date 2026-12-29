/* 내 비서 '방금 보낸 소식 카드 이어 묻기'(대표 휴대폰 2026-12-08 07:52~07:54 — 아침 소식 '자체 분석 · 삼익세라믹 가격 비교 +14.4%' 바로 뒤
   "삼익세라믹이 시세가 많이 오른 이유는?" → 비서가 같은 이름 단지 여럿이라 되묻고, "위에 알려줬잖아?" → '알려드렸다면 정정' + 다른 평형(74㎡대)·다른 기간(1년 전) 숫자).
   원칙(engine 00-PRIORITIES 1-2 · 37 문서):
     ① 비서가 보낸 소식 카드(단지·평형·기간·숫자)는 대화의 일부 — 실제 AI 요청의 최근 대화(turnsOf)와 규칙 경로(answer) 모두 그 카드로 해석하고 되묻지 않음, 자기 말 부정 금지
     ② 같은 단지라도 카드 기준(평형·기간)을 먼저 이어서 설명하고, 다른 평형은 '참고로'로 구분
     ③ '왜 올랐어요?'는 단정 대신 자료로 확인한 가능한 요인(거래 건수·면적/층 구성·앞선 하락·같은 동·구 흐름·같은 평형 다른 단지·1·2인 세대·전세·주변 계획·금리)
        + '이걸로 단정할 수 없는 이유' + 이어질 질문. 숫자는 모두 공개 자료 계산(비용 0원) — 실거래 원자료로 카드 숫자를 다시 만들어 맞을 때만 구성 분석을 보여 줌
   하는 일만: 사실 집계·나누기. 오른다·내린다 예측, 사라·팔라 권유 없음.
   쓰는 곳: 내 비서 화면(mountChat ctxAnswer·turnsOf) · tools/assistant-eval/run.js · 시험 tools/assistant-context-test.js
   window.JDJ_ACARD / node require */
(function (root) {
  'use strict';
  const flat = s => String(s || '').replace(/\s/g, '');
  function won(m) {
    if (m == null || m === '' || !isFinite(+m)) return '';
    m = Math.round(Number(m)); const neg = m < 0; m = Math.abs(m); const e = Math.floor(m / 10000), r = m % 10000;
    return (neg ? '−' : '') + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`);
  }
  const pct = x => (x > 0 ? '+' : x < 0 ? '−' : '') + (Math.round(Math.abs(x) * 10) / 10).toFixed(1).replace(/\.0$/, '') + '%';
  const pctp = x => (x > 0 ? '+' : x < 0 ? '−' : '') + (Math.round(Math.abs(x) * 100) / 100).toString() + '%p';
  const p1 = x => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, '') + '%';
  const ymKo = ym => /^\d{6}$/.test(String(ym || '')) ? `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월` : '';
  const isoKo = iso => /^\d{4}-\d{2}-\d{2}$/.test(String(iso || '')) ? `${iso.slice(0, 4)}년 ${+iso.slice(5, 7)}월 ${+iso.slice(8, 10)}일` : '';
  /* 조사: 받침 있으면 a, 없으면 b */
  const J = (w, a, b) => { w = String(w || ''); const c = w.charCodeAt(w.length - 1); const j = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : /[136780]$/.test(w) ? 1 : 0; return w + (j ? a : b); };
  const med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
  /** '3억 4,900만 원' → 34900(만 원) */
  function moneyOf(s) { const m = /(?:(\d+)\s*억)?\s*(?:([\d,]+)\s*만)?/.exec(String(s || '').trim()); if (!m || (!m[1] && !m[2])) return null; return (+(m[1] || 0)) * 10000 + (+(String(m[2] || '0').replace(/,/g, ''))); }

  /* 상수(엔진 scripts/brief_plus.py 와 같은 값 — 카드 숫자를 다시 만들 때) */
  const LOW_FLOOR = 2, SUS = 0.30, FEW = 10;

  /* ---------- ① 카드 → 사실(단지·평형·기간·숫자) ---------- */
  /* 평형 이름 표시 — '40㎡ 이하' 열쇠는 실제 전용 0~45㎡ 미만(assistant-core bandName 과 같은 말) */
  const bandName = b => b === '40㎡ 이하' ? '45㎡ 미만' : (b || '');
  const bandKey = b => b === '45㎡ 미만' ? '40㎡ 이하' : (b || '');
  const BODY_RX = /^(?:(\S+)\s+)?(\S+?(?:동|읍|면|리|가))\s+(.+?)\s+·\s+(\d{1,2}~\d{1,2}월)\s+([\d억,\s만]+원)\((\d+)건\)\s+→\s+(\d{1,2}~\d{1,2}월)\s+([\d억,\s만]+원)\((\d+)건\)/;
  /** 소식 카드(am) → { kind, apt, dong, sd, g, band, w:[[기간, 만 원, 건]], chg, prev, low, dir, few, id } 또는 null(단지 카드가 아님) */
  function facts(am) {
    if (!am || typeof am !== 'object') return null;
    if (am.cx && am.cx.apt) { const c = am.cx; return Object.assign({ kind: 'rise', dir: c.chg > 0 ? 'up' : c.chg < 0 ? 'down' : '' }, c, { few: fewOf(c.w) }); }
    const short = String(am.short || ''), head = String(am.head || ''), body = String(am.body || '');
    if (am.tag === '자체 분석' && (/가격 비교$/.test(short) || /^(가격 회복 후보|가격 비교|값이 (오른|내린) 곳)/.test(head))) {
      const m = BODY_RX.exec(body);
      const apt = (/가격 비교$/.test(short) ? short.replace(/\s*가격 비교$/, '') : head.replace(/^(가격 회복 후보|가격 비교|값이 (오른|내린) 곳):\s*/, '')).trim();
      if (!apt || !m) return null;
      const g = (/brief\/\?d=(\d{5})/.exec(((am.links || [])[0] || {}).href || '') || [])[1] || '';
      const w = [[m[4], moneyOf(m[5]), +m[6]], [m[7], moneyOf(m[8]), +m[9]]];
      const chg = Math.round((w[1][1] / w[0][1] - 1) * 1000) / 10;
      return { kind: 'rise', apt, dong: m[2], sd: m[1] || '', g, band: bandKey(m[3]), w, chg, prev: null, low: null, dir: chg > 0 ? 'up' : chg < 0 ? 'down' : '', few: fewOf(w) };
    }
    /* 신고가·하락 거래 카드(전국 눈에 띄는 거래)·관심 단지 새 거래 — 단지만 이어 받기(구성 분석은 기간 비교 카드만) */
    if (am.apt && (am.kind === 'deal' || am.kind === 'hi' || am.kind === 'trade')) {
      const dir = /신고가/.test(head + short) || am.kind === 'hi' ? 'up' : /낮아요|하락/.test(head + short) ? 'down' : '';
      return { kind: am.kind, apt: String(am.apt), dong: '', sd: '', g: '', band: '', w: null, chg: null, dir, few: '', line: head };
    }
    return null;
  }
  /** 마지막 기간 거래가 적으면 '거래 8건 · 표본 적음' */
  function fewOf(w) { const n = Array.isArray(w) && w.length ? +w[w.length - 1][2] : NaN; return n > 0 && n < FEW ? `거래 ${n}건 · 표본 적음` : ''; }
  /** 비서·대화가 쓰는 한 줄(실제 AI 요청 대화 줄·평가 기록) */
  function line(f) {
    if (!f) return '';
    if (f.w && f.w.length >= 2) {
      const a = f.w[f.w.length - 2], b = f.w[f.w.length - 1];
      return `아침 소식(자체 분석)으로 비서가 보낸 카드: ${[f.sd, f.dong, f.apt].filter(Boolean).join(' ')} ${bandName(f.band)} 실거래 중간값 ${a[0]} ${won(a[1])}(${a[2]}건) → ${b[0]} ${won(b[1])}(${b[2]}건), ${pct(f.chg)}${f.few ? ` · ${f.few}` : ''}`;
    }
    return `아침 소식으로 비서가 보낸 카드: ${f.line || f.apt}`;
  }
  const who = f => `${f.dong ? f.dong + ' ' : ''}${f.apt}${f.band ? ' ' + bandName(f.band) : ''}`;

  /* ---------- ② 어떤 카드를 말하는지 ---------- */
  const REF = /(알려\s*줬|알려\s*주셨|알려줬|알려준|알려\s*준|말했잖|말해\s*줬|말씀하신|얘기했|얘기한|위에|아까|방금|앞에서|보내\s*준|보내\s*주신|소식에|카드|그\s*단지|이\s*단지|거기)/;
  const WHY = /(왜|이유|까닭|원인|무슨\s*일|어째서|배경|요인)/;
  const MOVE = /(올랐|오른|오르|상승|뛰었|뛴|비싸졌|내렸|내린|떨어|하락|빠졌|빠진)/;
  const SIMILAR = /(비슷한\s*(값|가격|가격대|시세|금액)|비슷한\s*다른|다른\s*단지|대안|대신\s*볼)/;
  const BUY = /(지금\s*사|사도\s*될|사도\s*돼|살까|사는\s*게|매수해도|들어가도|사야)/;
  const PRICE = /(시세|얼마|실거래|가격)/;
  function nameKey(apt) { return flat(apt).replace(/(아파트|apt)$/i, ''); }
  function mentions(f, text) {
    const t = flat(text), k = nameKey(f.apt);
    if (k.length < 3 || t.indexOf(k) < 0) return false;
    /* 다른 동의 같은 이름 단지('길동 삼익세라믹')는 아님 */
    const dm = new RegExp('([가-힣0-9]+?(?:동|읍|면|가))' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).exec(t);
    if (dm && f.dong && dm[1] !== flat(f.dong) && !flat(f.dong).endsWith(dm[1])) return false;
    return true;
  }
  /** 대화 줄의 소식 카드·카드 이어 받은 답 → [{ f, i, row }] (최근 것 먼저) */
  function cardsIn(log, now) {
    const out = [], L = Array.isArray(log) ? log : [], t0 = (now == null ? Date.now() : now) - 3 * 864e5;
    for (let i = L.length - 1; i >= 0; i--) {
      const r = L[i]; if (!r || r.gone || r.typing || (+r.at && +r.at < t0)) continue;
      if (r.am) { const f = facts(r.am); if (f) out.push({ f, i, row: r }); }
      else if (r.hy && r.hy.cx && r.hy.cx.apt) out.push({ f: Object.assign({}, r.hy.cx, { few: fewOf(r.hy.cx.w) }), i, row: r, ans: 1 });
      else if (r.more && Array.isArray(r.more)) r.more.forEach(x => { const f = facts(x); if (f) out.push({ f, i, row: r, more: 1 }); });
    }
    return out;
  }
  /** 이번 말이 가리키는 카드 → { f, by:'name'|'ref'|'last' } 또는 null */
  function pick(log, text, now) {
    const C = cardsIn(log, now); if (!C.length) return null;
    const byName = C.find(c => mentions(c.f, text));
    if (byName) return { f: byName.f, by: 'name' };
    const t = String(text || '');
    if (REF.test(t)) { const c = C.find(x => !x.more && x.f.w) || C.find(x => !x.more); if (c) return { f: c.f, by: 'ref' }; }
    /* 바로 앞 비서 말이 카드 이어 받은 답이면 '왜요?'·'전세는요?' 같은 짧은 말도 그 단지로 */
    const L = Array.isArray(log) ? log : []; let lastBot = null;
    for (let i = L.length - 1; i >= 0; i--) { const r = L[i]; if (r && !r.typing && r.who === 'bot') { lastBot = r; break; } if (r && r.who === 'me') continue; }
    if (lastBot && lastBot.hy && lastBot.hy.cx && t.length <= 30 && (WHY.test(t) || SIMILAR.test(t) || BUY.test(t))) return { f: lastBot.hy.cx, by: 'last' };
    return null;
  }
  /** 무엇을 묻는지: why · recall · similar · buy · price · '' */
  function intent(text, by) {
    const t = String(text || '');
    if (SIMILAR.test(t)) return 'similar';
    if (BUY.test(t)) return 'buy';
    if (WHY.test(t) || (MOVE.test(t) && /\?|요$|나요|가요|어요|죠/.test(t.trim()))) return /(알려\s*줬|알려줬|말했잖|얘기했|위에)/.test(t) ? 'recall' : 'why';
    if (by === 'ref' && REF.test(t)) return 'recall';
    if (by === 'name' && PRICE.test(t)) return 'price';
    return '';
  }

  /* ---------- ③ 실제 AI 요청의 최근 대화(turns) ---------- */
  /** 대화 줄 → [{ r:'u'|'b', t, k? }] — 소식 카드는 '비서(아침 소식)' 줄로 넣고(k:'card' — 숫자 확인 허용), 가리키는 카드는 맨 앞에 고정. 최대 n줄(서버 LLM_TURNS 6 과 같게) */
  function turnsOf(log, text, n, now) {
    n = n || 6;
    const L = (Array.isArray(log) ? log : []).filter(m => m && !m.typing && !m.gone);
    const conv = [];
    L.forEach(m => {
      if (m.who === 'me' && m.t) conv.push({ r: 'u', t: String(m.t) });
      else if (Array.isArray(m.more) && m.more.length && !m.am) m.more.forEach(x => { if (x && (x.head || x.short)) { const f = facts(x); conv.push({ r: 'b', t: f ? line(f) : `아침 소식으로 비서가 보낸 카드: ${x.short || x.head || ''}${x.num ? ' ' + x.num : ''}${x.body ? ' — ' + x.body : ''}`.slice(0, 200), k: 'card' }); } });   // 아침 소식 묶음(omm.more — #239)
      else if (m.am) { const f = facts(m.am); conv.push({ r: 'b', t: f ? line(f) : `아침 소식으로 비서가 보낸 카드: ${m.am.short || m.am.head || ''}${m.am.num ? ' ' + m.am.num : ''}${m.am.body ? ' — ' + m.am.body : ''}`.slice(0, 200), k: 'card', id: m.id }); }
      else if (m.hy) { const tx = m.hy.t || m.hy.head || ''; if (tx) { const s0 = String(tx).replace(/\*\*/g, ''); conv.push({ r: 'b', t: s0.length > 200 ? s0.slice(0, 140) + ' … ' + s0.slice(-57) : s0, full: s0, k: m.hy.cx ? 'card' : undefined }); } }
      /* 앞 답의 도구 근거(hy.facts — 숫자 포함): 다음 턴 AI 가 '그 금액·그 상권'을 이어 받고 숫자 근거로도 쓰게(카드 줄로 — 한 줄 200자) */
      if (m.hy && m.hy.facts) conv.push({ r: 'b', t: ('직전 답의 근거 자료 — ' + String(m.hy.facts)).slice(0, 200), k: 'card' });   // 긴 답은 앞 140자 + 끝 57자 — 끝의 되묻기('~볼까요?')가 남아 '네'·'아니요'를 이어 받게(12/11)
      else if (m.who === 'bot' && m.card && m.card.head && Array.isArray(m.card.ex2) && m.card.ex2.length) {
        /* 지역 순위 카드: 제목만 넘기면 AI 가 '왜 이렇게 비싸요?'에 순위 단지를 몰라 '확인하지 못했어요'(12/12 실제 화면 시험 대구·대전·부산) → 위 3곳 이름·값까지(한 줄 200자) */
        const rows = m.card.ex2.slice(0, 3).map(r => `${String(r[0] || '').replace(/^\d+\.\s*/, '').replace(/ · 전용 /, ' 전용 ')} ${String(r[1] || '').split(' (')[0]}`).join(' / ');
        conv.push({ r: 'b', t: `${m.card.head}: ${rows}`.slice(0, 200), k: 'card' });
      }
      else if (m.who === 'bot' && m.card && m.card.head) conv.push({ r: 'b', t: String(m.card.head) });
      else if (m.who === 'bot' && m.t && !m.hello && !m.greet) conv.push({ r: 'b', t: String(m.t), full: String(m.t) });
    });
    const P = pick(L, text, now);
    /* 가리키는 카드가 없으면 가장 최근 소식 카드를 앞에 고정(비서톡 연속 상담 채점 #239 — 카드 뒤 세 번째 말부터 카드가 6줄 밖으로 밀려 '그거'가 무엇인지 잃던 것) */
    const lastCard = P ? null : conv.filter(x => x.k === 'card').slice(-1)[0] || null;
    const pin = P ? [{ r: 'b', t: line(P.f), k: 'card' }] : lastCard ? [lastCard] : [];
    const rest = conv.filter(x => !(pin.length && x.k === 'card' && x.t === pin[0].t));
    /* 줄 수가 넘치면 사용자 말(최근 3개 — 현금·무주택 같은 개인 조건)을 먼저 남기고 남는 자리에 최근 비서 말 */
    const room = n - pin.length, users = rest.map((x, i) => x.r === 'u' ? i : -1).filter(i => i >= 0).slice(-3), keep = new Set(users);
    for (let i = rest.length - 1; i >= 0 && keep.size < room; i--) keep.add(i);
    const tail = rest.filter((x, i) => keep.has(i)).slice(-room);
    /* v144 최근 비서 답 2개는 900자까지 그대로(f:1 — 대표 12/15: 예전엔 앞 140자+끝 57자만 보내 숫자만 남고 그 숫자를 만든 가정(집값·금리·기간)이 사라져 대출 한도 1억500만→6천만→3억61만으로 뒤집힘). 더 오래된 답은 예전 줄임 그대로 */
    const lastFull = new Set(); for (let i = tail.length - 1; i >= 0 && lastFull.size < 2; i--) if (tail[i].r === 'b' && tail[i].full && !tail[i].k) lastFull.add(i);
    return pin.concat(tail).map((x, i) => { const f = lastFull.has(i - pin.length); const o = { r: x.r, t: f ? x.full.slice(0, 900) : x.t }; if (x.k) o.k = x.k; if (f && x.full.length > x.t.length) o.f = 1; return o; });
  }
  /** 실제 AI 상담에서 같은 이름 단지 여럿(danji_find many)이면 가리킨 카드의 동·구 단지로 고르기 */
  function resolveMany(f, cands) {
    if (!f || !Array.isArray(cands)) return null;
    return cands.find(d => d && flat(d.apt) === flat(f.apt) && (!f.dong || d.dong === f.dong) && (!f.g || d.code === f.g)) || null;
  }

  /* ---------- ④ 카드 숫자 다시 만들기(같은 단지·평형 실거래 원자료) ---------- */
  /** '7~9월' 같은 기간 이름들(오래된 것부터) + 오늘 → [{ lab, from:YYYYMM, to:YYYYMM }] */
  function windows(labs, today) {
    const ty = +String(today || '').slice(0, 4), tm = +String(today || '').slice(5, 7);
    if (!ty || !tm || !labs.length) return null;
    const out = []; let endY = null, endM = null;
    for (let i = labs.length - 1; i >= 0; i--) {
      const m = /^(\d{1,2})~(\d{1,2})월$/.exec(labs[i]); if (!m) return null;
      const a = +m[1], b = +m[2];
      if (endY == null) { endY = b <= tm ? ty : ty - 1; endM = b; }
      else if (endM !== b) return null;
      const sy = a > b ? endY - 1 : endY;
      out.unshift({ lab: labs[i], from: sy * 100 + a, to: endY * 100 + b });
      endY = a === 1 ? sy - 1 : sy; endM = a === 1 ? 12 : a - 1;
    }
    return out;
  }
  const inW = (dt, w) => { const ym = Math.floor(dt / 100); return ym >= w.from && ym <= w.to; };
  /** 단지 한 평형의 거래(units 행 [11]) → 기간별 { ok:[거래], low:[1~2층], all } — 엔진과 같은 거르기 */
  function cleanTrades(u, W) {
    const tr = (Array.isArray(u && u[11]) ? u[11] : []).map(x => ({ dt: +x[0], ar: +x[1], f: x[2] == null ? null : +x[2], p: +x[3] })).filter(x => x.p > 0 && W.some(w => inW(x.dt, w)));
    const low = tr.filter(x => x.f != null && x.f <= LOW_FLOOR), ok0 = tr.filter(x => !(x.f != null && x.f <= LOW_FLOOR));
    const m9 = med(ok0.map(x => x.p)); const ok = m9 ? ok0.filter(x => Math.abs(x.p / m9 - 1) <= SUS) : [];
    return { ok, low, sus: ok0.length - ok.length };
  }
  /** 사실 f + units 행 → 구성 분석 { rep(다시 만든 값이 카드와 맞는지), win:[{lab, m, n, floors, areas}], area:{main, m1, m2, chg, small:[n1,n2]}, floor:{f1,f2}, low } */
  function composition(f, rows, today) {
    if (!f || !f.w || f.w.length < 2 || !Array.isArray(rows)) return null;
    const u = rows.find(r => r && r[1] === f.dong && r[2] === f.apt && r[3] === f.band && (!f.g || r[0] === f.g));
    if (!u) return null;
    const labs = f.w.map(x => x[0]); const W9 = windows(labs.length >= 3 ? labs : labs, today); if (!W9) return null;
    /* 엔진은 9개월(세 기간) 중간값으로 튀는 값을 거름 — 카드에 두 기간만 있으면 앞 3개월을 붙여 같은 범위로 */
    const Wall = W9.length >= 3 ? W9 : windows([prevLab(labs[0])].concat(labs), today) || W9;
    const T = cleanTrades(u, Wall);
    const win = W9.map(w => { const xs = T.ok.filter(x => inW(x.dt, w)); return { lab: w.lab, m: med(xs.map(x => x.p)), n: xs.length, xs }; });
    const a = win[win.length - 2], b = win[win.length - 1];
    const ca = f.w[f.w.length - 2], cb = f.w[f.w.length - 1];
    const close = (x, y) => x != null && y != null && Math.abs(x - y) <= Math.max(100, y * 0.01);
    const rep = close(a.m, ca[1]) && close(b.m, cb[1]) && a.n === ca[2] && b.n === cb[2];
    /* 면적 구성: 같은 평형 구간 안에 전용면적이 둘 이상이면 가장 많이 거래된 면적끼리만 다시 비교 */
    const key = x => Math.round(x.ar * 10) / 10, cnt = {};
    a.xs.concat(b.xs).forEach(x => { cnt[key(x)] = (cnt[key(x)] || 0) + 1; });
    const areas = Object.keys(cnt).map(Number).sort((x, y) => cnt[y] - cnt[x] || y - x);
    let area = null;
    if (areas.length >= 2) {
      const main = areas[0], sa = a.xs.filter(x => key(x) === main), sb = b.xs.filter(x => key(x) === main);
      if (sa.length >= 2 && sb.length >= 2) {
        const m1 = med(sa.map(x => x.p)), m2 = med(sb.map(x => x.p));
        area = { main, m1, m2, n1: sa.length, n2: sb.length, chg: Math.round((m2 / m1 - 1) * 1000) / 10, other: areas.slice(1), o1: a.n - sa.length, o2: b.n - sb.length };
      }
    }
    const fl = xs => med(xs.filter(x => x.f != null).map(x => x.f));
    const lowN = T.low.filter(x => inW(x.dt, W9[W9.length - 2]) || inW(x.dt, W9[W9.length - 1])).length;
    return { rep, win: win.map(w => ({ lab: w.lab, m: w.m, n: w.n })), area, floor: { f1: fl(a.xs), f2: fl(b.xs) }, low: lowN, sus: T.sus };
  }
  function prevLab(lab) { const m = /^(\d{1,2})~(\d{1,2})월$/.exec(lab); if (!m) return lab; const a = +m[1]; const e = a === 1 ? 12 : a - 1, s = ((e - 3 + 12) % 12) + 1; return `${s}~${e}월`; }
  /** 같은 구·같은 평형 다른 단지 — 두 기간 모두 2건 이상인 단지마다 변화율 → 가운데 값 */
  function sameBand(f, rows, today, self) {
    const W = windows(f.w.map(x => x[0]), today); if (!W) return null;
    const a = W[W.length - 2], b = W[W.length - 1], ch = [], near = [];
    (rows || []).forEach(u => {
      if (!u || u[3] !== f.band || (u[1] === f.dong && u[2] === f.apt)) return;
      const T = cleanTrades(u, [a, b]); const xa = T.ok.filter(x => inW(x.dt, a)), xb = T.ok.filter(x => inW(x.dt, b));
      if (xa.length >= 2 && xb.length >= 2) { const c = (med(xb.map(x => x.p)) / med(xa.map(x => x.p)) - 1) * 100; ch.push(c); if (u[1] === f.dong) near.push(c); }
    });
    return ch.length >= 2 ? { n: ch.length, chg: Math.round(med(ch) * 10) / 10, dongN: near.length, dongChg: near.length >= 2 ? Math.round(med(near) * 10) / 10 : null } : null;
  }
  /** 비슷한 값(카드 최근 기간 중간값 ±10%) 다른 단지 — 같은 구, 평형 상관없이 최근 기간 거래 2건 이상, 거래 많은 순·값 차이 작은 순 3곳(같은 단지 여러 평형이면 하나) */
  function similar(f, rows, today) {
    const W = windows(f.w.map(x => x[0]), today); if (!W) return [];
    const b = W[W.length - 1], p0 = f.w[f.w.length - 1][1], out = [];
    (rows || []).forEach(u => {
      if (!u || (u[1] === f.dong && u[2] === f.apt)) return;
      const T = cleanTrades(u, [b]); const xs = T.ok.filter(x => inW(x.dt, b)); if (xs.length < 2) return;
      const m = med(xs.map(x => x.p)); if (Math.abs(m / p0 - 1) > 0.10) return;
      out.push({ code: u[0], dong: u[1], apt: u[2], jibun: u[8], band: u[3], m, n: xs.length });
    });
    const seen = {};
    return out.sort((x, y) => y.n - x.n || Math.abs(x.m - p0) - Math.abs(y.m - p0)).filter(x => { const k = x.dong + x.apt; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 3);
  }
  /** 단지 전월세 조각(엔진 rent_site.py q_bucket 과 같은 식 — 2026-12-09 속도): rent/q/{구}/{(동|이름) 해시 % 8}.json 에 그 단지 행이 rent/{구}.json 과 똑같이 들어 있음 */
  const RQ_N = 8;
  function rentQ(code, dong, apt) { let h = 0; for (const ch of `${dong}|${apt}`) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return `rent/q/${code}/${h % RQ_N}.json`; }
  /** 단지 하나의 전월세 자료 받기: 조각(수백 KB) 먼저, 조각이 아직 없거나(자료 생성 전) 실패하면 구 파일(최대 3MB)로 — 고른 단지 행은 어느 쪽이든 같음.
      get(key, url): 기억하는 fetch · has(key): 구 파일을 이미 받았으면 그것을 그대로 */
  function rentLoader(get, DATA, has) {
    let off = false;
    const full = c => get('rent' + c, DATA + 'rent/' + c + '.json');
    return (code, dong, apt) => {
      if (off || !dong || !apt || (has && has('rent' + code))) return full(code);
      const p = rentQ(code, dong, apt);
      return get('rq' + p, DATA + p).then(j => { if (!j || !Array.isArray(j.units)) throw new Error('rq'); return j; }).catch(() => { off = true; return full(code); });
    };
  }
  /** 전세: rent/{구}.json units 행 [동, 이름, 평형, 지번, 전용, 전세 수, 월세 수, J, WD, WR, 계약, 덧붙임] → 최근·6개월 전 3개월 중간값·전세가율 */
  function jeonse(f, R) {
    if (!R || !Array.isArray(R.units) || !/^\d{6}$/.test(String(R.m0 || ''))) return null;
    const u = R.units.find(x => x && x[0] === f.dong && x[1] === f.apt && x[2] === f.band); if (!u) return null;
    const J0 = u[7]; if (!Array.isArray(J0) || J0.length < 3) return null;
    const vals = J0.slice(1), start = +J0[0];
    const ymAt = i => { const y = Math.floor(R.m0 / 100), m = R.m0 % 100 - 1 + start + i; return (y + Math.floor(m / 12)) * 100 + (m % 12) + 1; };
    let li = vals.length - 1; while (li >= 0 && !(vals[li] > 0)) li--;
    if (li < 0) return null;
    const pi = li - 6 >= 0 && vals[li - 6] > 0 ? li - 6 : null;
    const x = u[11] || {}, jr = x.jr || null;
    return { now: vals[li], at: ymAt(li), before: pi != null ? vals[pi] : null, bAt: pi != null ? ymAt(pi) : null, jr: jr && jr.r ? { r: jr.r, at: jr.at, s: jr.s, j: jr.j } : null, by: x.by || null };
  }

  /* ---------- ⑤ 답 만들기 ---------- */
  const SRC_RT = { t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' };
  /** E: { today, loadUnits(code), loadRent(code), loadRentDj(code, dong, apt)(있으면 단지 조각),  loadBrief(code), RSTAT, FC, future:{D, xyOf}, rate, sggName(code), danjiHref(d, band) } — 없는 자료는 그 줄만 빠짐 */
  async function answer(text, log, E, opt) {
    opt = opt || {}; E = E || {};
    const P = pick(log, text, opt.now); if (!P) return null;
    let it = intent(text, P.by);
    if (!it) return null;
    if (it === 'price' && !(P.f.w)) return null;      // 거래 카드 단지 시세는 기존 단지 카드 경로
    const f = Object.assign({}, P.f);
    /* 예전에 저장된 카드(구 코드 없음): 단지 찾기로 그 동 단지 */
    if ((!f.g || !f.sdId) && E.findDanji) { try { const r = await E.findDanji(`${f.dong} ${f.apt}`.trim()); const d = r && (r.pick || resolveMany(f, r.cands)); if (d && (!f.dong || d.dong === f.dong) && flat(d.apt) === flat(f.apt) && (!f.g || d.code === f.g)) { f.g = d.code; f.jibun = d.jibun; f.sdId = d.sd; } } catch (e) {} }
    const gu = f.g && E.sggName ? E.sggName(f.g) : '';
    const say = [], det = [], links = [], asOf = [], src = [SRC_RT], quick = [];
    let tbl = null;
    const name = who(f), nm = `${f.dong ? f.dong + ' ' : ''}${f.apt}`;
    const q = (txt, lab) => quick.push(['~' + txt, lab]);
    let rows = null; if (f.g && E.loadUnits) { try { rows = await E.loadUnits(f.g); } catch (e) { rows = null; } }
    if (rows && !f.jibun) { const u0 = rows.find(r => r && r[1] === f.dong && r[2] === f.apt && (!f.band || r[3] === f.band)); if (u0) f.jibun = String(u0[8] || ''); }
    const C = f.w && rows ? composition(f, rows, E.today) : null;
    const dh = E.danjiHref ? E.danjiHref({ code: f.g, dong: f.dong, jibun: f.jibun || '', apt: f.apt, sd: f.sdId || '' }, f.band) : '';
    if (dh) links.push({ t: `${f.apt} 단지 정보 보기(시세·실거래·점수)`, href: dh });

    if (it === 'similar') {
      if (!f.w) return null;
      const S = rows ? similar(f, rows, E.today) : [];
      const b = f.w[f.w.length - 1];
      say.push(`**${name}** ${b[0]} 실거래 중간값 **${won(b[1])}**과 비슷한 값(±10%)으로 거래된 ${gu || '같은 구'} 다른 단지예요.`);
      if (S.length) S.forEach(s => det.push(`- **${s.dong} ${s.apt} ${bandName(s.band)}** ${won(s.m)}(${b[0]} ${s.n}건, ${s.m >= b[1] ? '+' : '−'}${p1(Math.abs(s.m / b[1] - 1) * 100)})`));
      else det.push(`- ${b[0]}에 거래가 2건 이상이면서 값이 비슷한 다른 단지는 ${gu || '이 구'} 안에 없었어요.`);
      det.push('', '**함께 보면 좋은 것**', '- 지은 해·세대수·역까지 거리가 달라서 값만으로 비교하긴 일러요. 단지 정보에서 나란히 비교해 보세요.');
      S.forEach(s => { const h = E.danjiHref ? E.danjiHref({ code: s.code, dong: s.dong, jibun: s.jibun, apt: s.apt }, s.band) : ''; if (h && links.length < 4) links.push({ t: `${s.apt} 단지 정보`, href: h }); });
      q(`${nm} ${bandName(f.band)} 왜 올랐어요?`, '왜 올랐어요?');
      asOf.push(`국토교통부 실거래 — ${isoKo(E.today)} 자료, 1~2층·튀는 값 뺀 중간값`);
      return done();
    }
    if (it === 'buy') {
      if (!f.w) return null;
      const b = f.w[f.w.length - 1];
      say.push(`지금 사도 될지는 제가 단정할 수 없어요. 다만 **${name}**${J(name, '이라면', '라면').slice(name.length)} 먼저 확인할 것을 정리했어요.`);
      det.push('**먼저 확인할 것**');
      if (C && C.rep && C.area) det.push(`- 같은 면적끼리 값: 전용 ${C.area.main}㎡ 최근 중간값 **${won(C.area.m2)}**(${b[0]} ${C.area.n2}건) — 매물 값이 이보다 높은지 '매물 가격 확인'으로 비교해 보세요.`);
      else det.push(`- 최근 값: ${b[0]} 실거래 중간값 **${won(b[1])}**(${b[2]}건) — 매물 값이 이보다 높은지 '매물 가격 확인'으로 비교해 보세요.`);
      let JS = null; if (f.g && E.loadRent) { try { JS = jeonse(f, await (E.loadRentDj ? E.loadRentDj(f.g, f.dong, f.apt) : E.loadRent(f.g))); } catch (e) { JS = null; } }
      if (JS && JS.jr) det.push(`- 전세를 끼고 산다면: 전세가율 ${p1(JS.jr.r * 100)}(${ymKo(JS.jr.at)}) — 매매 ${won(JS.jr.s)}, 전세 ${J(won(JS.jr.j), '이라', '라')} 차이 **${won(JS.jr.s - JS.jr.j)}**${J(won(JS.jr.s - JS.jr.j), '은', '는').slice(-1)} 내 돈·대출로 채워야 해요.`);
      det.push('- 내 대출 한도·달마다 갚을 돈: 소득·집 수에 따라 크게 달라져요. 대출 계산으로 먼저 확인해 보세요.');
      if (JS && JS.by) det.push(`- ${JS.by}년에 지은 단지예요. 수리비·재건축 가능성은 단지 정보에서 함께 보세요.`);
      if (f.few) det.push(`- ${f.few}: 최근 값은 거래 몇 건으로 정해져서 한두 건으로도 크게 바뀔 수 있어요.`);
      links.push({ t: '매물 가격 확인', href: 'check/' }, { t: '대출 한도 계산', href: 'loan/' });
      q('지금 사도 될까요, 기다릴까요?', '내 조건으로 따져 보기');
      q(`${nm} ${bandName(f.band)}와 비슷한 값 다른 단지는?`, '비슷한 값 다른 단지는?');
      if (JS) asOf.push(`전월세 실거래 ${ymKo(JS.at)}까지`);
      asOf.push(`국토교통부 실거래 — ${isoKo(E.today)} 자료`);
      return done();
    }

    /* why · recall · price — 카드 기준(평형·기간)부터 이어서 */
    if (!f.w) {
      say.push(`네, ${it === 'recall' ? '앞서 소식으로 알려 드린 ' : ''}**${f.apt}** 거래 얘기예요.${f.line ? ` (${f.line})` : ''} 거래 한두 건으로는 오른 이유를 말하기 어려워요 — 단지 정보에서 같은 평형 최근 거래와 나란히 보세요.`);
      q(`${f.apt} 시세 어때요?`, `${f.apt} 시세 보기`);
      return done();
    }
    const a = f.w[f.w.length - 2], b = f.w[f.w.length - 1], up = f.chg > 0;
    const lead = it === 'recall' ? `네, 맞아요. 오늘 아침 소식에서 제가 알려 드린 **${name}** 얘기예요. ` : it === 'price' ? `**${name}** 최근 실거래 흐름이에요. ` : `아침 소식에서 알려 드린 **${name}**${J(name, '은', '는').slice(name.length)} `;
    say.push(`${lead}${a[0]} 실거래 중간값 ${won(a[1])}(${a[2]}건) → ${b[0]} ${won(b[1])}(${b[2]}건)으로 **${pct(f.chg)}**예요.${f.few ? ` 거래가 ${b[2]}건이라 표본이 적은 편이에요.` : ''}`);
    /* 가장 큰 요인 한 줄 */
    let key = '';
    if (C && C.rep && C.area && Math.abs(C.area.chg) < Math.abs(f.chg) * 0.75) key = `다만 같은 면적(전용 ${C.area.main}㎡)끼리만 보면 **${pct(C.area.chg)}**라, ${up ? '오른 폭' : '내린 폭'}의 상당 부분은 어떤 크기의 집이 거래됐는지(구성) 차이예요.`;
    else if (f.prev != null && f.prev * f.chg < 0 && f.w.length >= 3) key = `${f.w[0][0]}보다 ${f.prev < 0 ? '내렸다가' : '올랐다가'} 되돌아온 면이 커요(${f.w[0][0]} ${won(f.w[0][1])}과 비교하면 ${pct((b[1] / f.w[0][1] - 1) * 100)}).`;
    else if (f.few) key = `거래가 ${a[2]}건·${b[2]}건뿐이라 몇 건만 달라도 크게 움직이는 숫자예요.`;
    if (key) say.push(key);

    det.push('**자료로 확인한 사실**');
    const maybe = [];
    if (C && C.rep && C.area && Math.abs(C.area.chg) < Math.abs(f.chg) * 0.75) maybe.push(`- ${C.area.other[0] < C.area.main ? '작은' : '큰'} 면적 거래 비중이 바뀌어 중간값이 실제보다 크게 ${up ? '올라' : '내려'} 보였을 가능성이 커요(같은 면적 기준 ${pct(C.area.chg)}).`);
    if (f.w.length >= 3 && f.prev != null && f.prev * f.chg < 0) maybe.push(`- 앞서 ${f.prev < 0 ? '내렸던' : '올랐던'} 값을 되돌리는 흐름일 수 있어요.`);
    const ws = v => won(v).replace(/ 원$/, '');
    tbl = { cap: `${name} 실거래 중간값(원, 1~2층·튀는 값 뺌)`, head: ['기간', '중간값', '거래'], rows: f.w.slice(-3).map(w => [w[0], ws(w[1]), `${w[2]}건`]).concat(C && C.rep && C.area ? [[`${C.area.main}㎡만 ${a[0]}`, ws(C.area.m1), `${C.area.n1}건`], [`${C.area.main}㎡만 ${b[0]}`, ws(C.area.m2), `${C.area.n2}건 · ${pct(C.area.chg)}`]] : []) };
    /* 1 거래 구성(면적) */
    if (C && C.rep && C.area) det.push(`- 거래된 집의 크기: ${a[0]}엔 ${a[2]}건 중 ${C.area.o1}건이 더 ${C.area.other[0] < C.area.main ? '작은' : '큰'} 전용 ${C.area.other.join('·')}㎡였는데, ${b[0]}엔 ${b[2]}건 중 ${C.area.o2}건이에요. 같은 ${C.area.main}㎡끼리는 ${won(C.area.m1)}(${C.area.n1}건) → ${won(C.area.m2)}(${C.area.n2}건), **${pct(C.area.chg)}**예요.`);
    /* 2 앞선 하락·상승 되돌리기 */
    if (f.w.length >= 3 && f.prev != null) det.push(`- 앞선 흐름: ${f.w[0][0]} ${won(f.w[0][1])}(${f.w[0][2]}건) → ${a[0]} ${won(a[1])}로 ${pct(f.prev)} ${f.prev < 0 ? '내렸다가' : '올랐다가'} 다시 ${up ? '올랐어요' : '내렸어요'}. ${f.w[0][0]}과 비교하면 ${pct((b[1] / f.w[0][1] - 1) * 100)}예요.`);
    /* 3 층 구성 */
    if (C && C.rep && C.floor.f1 != null && C.floor.f2 != null) det.push(`- 층: 1~2층 거래${C.low ? ` ${C.low}건` : ''}은 값이 낮게 나오기 쉬워 계산에서 뺐어요. 남은 거래의 가운데 층은 ${C.floor.f1}층 → ${C.floor.f2}층${Math.abs(C.floor.f1 - C.floor.f2) <= 2 ? '으로 층 구성 차이는 크지 않아요' : '이라 층 구성 차이도 일부 있어요'}.`);
    /* 4 같은 동·구 흐름 */
    let B = null; if (f.g && E.loadBrief) { try { B = await E.loadBrief(f.g); } catch (e) { B = null; } }
    const md = B && B.m30_dong && f.dong ? B.m30_dong[f.dong] : null, mg = B && B.m30;
    if (md && md.n >= 5 && Math.abs(f.chg) > Math.abs(md.chg) * 3) maybe.push(`- 동네 전체(${pct(md.chg)})보다 훨씬 커서, 동네 분위기보다 이 단지 거래 구성의 영향이 더 클 수 있어요.`);
    if (md && md.n >= 5) det.push(`- 동네 흐름: ${f.dong} 최근 30일 아파트 거래 ${md.n}건 중 ${md.up}건이 같은 단지·평형 직전 3개월 중간값보다 비싸게 거래됐어요(가운데 ${pct(md.chg)}).${mg && mg.n ? ` ${gu || '구'} 전체는 ${mg.n}건 중 ${mg.up}건(${pct(mg.chg)})이에요.` : ''} 이 단지 ${pct(f.chg)}는 동네 흐름보다 훨씬 커요.`);
    else if (mg && mg.n >= 10) det.push(`- 동네 흐름: ${gu || '이 구'} 최근 30일 아파트 거래 ${mg.n}건 중 ${mg.up}건이 직전 3개월보다 비싸게 거래됐어요(가운데 ${pct(mg.chg)}).`);
    if (md || mg) asOf.push(`동네 흐름 ${((md || mg).from || '')}~${((md || mg).to || '')} 계약`);
    /* 5 같은 평형 다른 단지 */
    const SB = rows ? sameBand(f, rows, E.today) : null;
    if (SB) det.push(`- 같은 평형 다른 단지: ${gu || '같은 구'} ${bandName(f.band)} 다른 단지 ${SB.n}곳(두 기간 모두 2건 이상)의 같은 기간 변화는 가운데 ${pct(SB.chg)}예요.${SB.dongChg != null ? ` ${f.dong}만 보면 ${SB.dongN}곳 ${pct(SB.dongChg)}.` : ''}`);
    /* 6 작은 집 수요 — 1·2인 세대 */
    if (f.g && E.RSTAT && /(40㎡ 이하|59㎡대|60㎡대)/.test(f.band)) {
      try { const r = await E.RSTAT.query({ topic: 'hh', code: f.g, name: gu }); if (r && r.ok) { const v = r.value; det.push(`- 작은 집 수요: ${gu || '이 구'}는 1·2인 세대가 ${v.main.v}예요(${v.nums[0].s}). 작은 평형을 찾는 세대가 많은 동네라는 통계 사실이에요 — 이것만으로 값이 오른다는 뜻은 아니에요.`); asOf.push(`1·2인 세대 ${r.asOf}`); (r.src || []).forEach(s => s && s.t && src.push(s)); } } catch (e) {}
    }
    /* 7 전세 흐름·전세가율 */
    let JS = null; if (f.g && E.loadRent) { try { JS = jeonse(f, await (E.loadRentDj ? E.loadRentDj(f.g, f.dong, f.apt) : E.loadRent(f.g))); } catch (e) { JS = null; } }
    if (JS && JS.before && JS.now > JS.before && up) maybe.push('- 전세가 오른 것이 매매 값을 받쳐 줬을 수 있어요.');
    if (JS) { det.push(`- 전세: 같은 평형 전세 3개월 중간값 ${JS.before ? `${won(JS.before)}(${ymKo(JS.bAt)}) → ` : ''}${won(JS.now)}(${ymKo(JS.at)})${JS.jr ? `, 전세가율 ${p1(JS.jr.r * 100)}` : ''}이에요.`); asOf.push(`전월세 실거래 ${ymKo(JS.at)}까지`); }
    /* 8 주변 개발·교통 계획 */
    const FC = E.FC, FU = E.future;
    if (FC && FU && FU.D && FU.xyOf && f.g) {
      try {
        const xy = await FU.xyOf({ code: f.g, dong: f.dong, jibun: f.jibun || '', apt: f.apt });
        if (xy) {
          const n = FC.near(FU.D, xy), items = [];
          n.lines.slice(0, 2).forEach(x => items.push(`${x.L.name}${x.st ? `(${x.st.n}역 약 ${(x.dm / 1000).toFixed(1)}km)` : ''} ${FC.stageKo(FU.D, x.L)} · 확실성 ${FC.certainty(x.L)}`));
          n.areas.slice(0, 2).forEach(x => items.push(`${x.A.name} ${FC.stageKo(FU.D, x.A)}(약 ${x.dm >= 1000 ? (x.dm / 1000).toFixed(1) + 'km' : Math.round(x.dm / 10) * 10 + 'm'}) · 확실성 ${FC.certainty(x.A)}`));
          if (items.length) { det.push(`- 주변 계획: ${items.join(' / ')}. 공식 발표로 확인한 단계예요 — 이미 값에 들어갔는지, 일정이 늦어질지는 알 수 없어요.`); asOf.push(`미래 계획 확인일 ${FU.D.checked}`); }
          else det.push('- 주변 계획: 반경 안(철도 2km·개발 3km·정비구역 1km)에 공식 발표로 확인된 새 계획은 없어요.');
        }
      } catch (e) {}
    }
    /* 9 금리 */
    const RT = E.rate;
    if (RT && RT.base && RT.base.v != null) det.push(`- 금리: 기준금리 ${RT.base.v}%(${ymKo(RT.base.ym)}${RT.base.chg ? `, ${pctp(RT.base.chg)}` : ''})${RT.mort && RT.mort.v != null ? `, 주택담보대출 평균 ${RT.mort.v}%(${ymKo(RT.mort.ym)})` : ''}. ${(RT.base.chg || 0) > 0 || (RT.mort && RT.mort.chg > 0) ? '금리는 오히려 오른 쪽이라 값을 끌어올린 요인으로 보긴 어려워요.' : (RT.base.chg || 0) < 0 ? '금리가 내려 대출 부담이 조금 줄었어요.' : '금리 변화는 크지 않았어요.'}`);
    if (RT && RT.base) src.push({ t: '한국은행 기준금리·예금은행 대출금리', url: 'https://ecos.bok.or.kr/' });

    if (maybe.length) det.push('', '**가능한 해석 — 단정은 아니에요**', ...maybe);
    det.push('', '**이걸로 단정할 수 없는 이유**');
    det.push(`- 거래가 ${a[2]}건·${b[2]}건뿐이라 한두 건만 달라도 중간값이 크게 움직여요.`);
    det.push(`- ${b[0]}은 아직 진행 중이고, 실거래 신고는 계약 뒤 30일 안에 하면 돼서 거래가 더 늘 수 있어요.`);
    det.push('- 실제 거래된 값이에요. 지금 나와 있는 매물 값(호가)과 다를 수 있어요.');
    det.push(`- 그래서 '앞으로도 ${up ? '오른다' : '내린다'}'는 뜻은 아니에요.`);
    q(`${nm} ${bandName(f.band)}와 비슷한 값 다른 단지는?`, '비슷한 값 다른 단지는?');
    q(`${nm} ${bandName(f.band)} 지금 사도 될까요?`, '지금 사도 될까요?');
    asOf.unshift(`국토교통부 실거래 — ${isoKo(E.today)} 자료, 1~2층·튀는 값 뺀 중간값`);
    return done();

    function done() {
      const head = say.join(' ');
      const t = head + (det.length ? '\n\n' + det.join('\n') : '') + '\n\n' + (it === 'similar' ? '이 중 한 곳을 나란히 비교해 볼까요?' : it === 'buy' ? '내 조건(현금·소득·집 수)으로 따져 볼까요?' : '비슷한 값의 다른 단지나, 지금 사도 될지도 함께 볼까요?');
      const cx = { kind: 'rise', apt: f.apt, dong: f.dong, sd: f.sd || '', g: f.g || '', band: f.band || '', w: f.w || null, chg: f.chg, prev: f.prev == null ? null : f.prev, jibun: f.jibun || '' };
      const seen = {}; const src2 = src.filter(s => s && s.t && !seen[s.t] && (seen[s.t] = 1));
      return { intent: it, by: P.by, f, comp: C, msgs: [{ who: 'bot', hy: Object.assign({ kind: 'ai', t, head: head.replace(/\*\*/g, ''), links: links.slice(0, 4), asOf: asOf.slice(0, 4), src: src2.slice(0, 4), quick, cx, ctx: it }, tbl ? { tbl } : {}) }] };
    }
  }

  /* ---------- ⑥ 소식 카드 꼬리표·질문 단추(카드 방향에 맞게) ---------- */
  /** 예전에 저장된 질문 단추('가격 회복 여부 확인' — 상승 카드에 하락용 말)를 카드 방향에 맞는 말로 */
  function fixAsk(q, am) {
    if (!Array.isArray(q) || q[1] !== '가격 회복 여부 확인') return q;
    const f = am ? facts(am) : null, base = String(q[0] || '').replace(/^~/, '').replace(/\s*가격과 거래량 비교해줘$/, '');
    if (f && f.dir === 'down') return ['~' + base + ' 왜 내렸어요?', `${f.apt} 왜 내렸어요?`];
    const apt = f ? f.apt : (base.split(' ').slice(-3, -2)[0] || '');
    return ['~' + base + ' 왜 올랐어요?', apt ? `${apt} 왜 올랐어요?` : '왜 올랐어요?'];
  }

  const API = { facts, line, fewOf, pick, intent, turnsOf, resolveMany, windows, composition, sameBand, similar, jeonse, rentQ, rentLoader, RQ_N, answer, fixAsk, moneyOf, won, pct, FEW };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ACARD = API;
})(typeof window !== 'undefined' ? window : globalThis);
