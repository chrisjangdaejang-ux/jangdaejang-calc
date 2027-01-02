/* 내 비서 시세 질문(규칙 경로 — 비용 0원) · 2026-12-09 일반 공개 직후 실제 사용자 질문 점검
   고친 것: ① '잠실엘스 전세는 얼마예요?'가 매매 시세로 답하던 것 → 거래 종류(매매·전세·월세)를 먼저 읽어 전세면 전세 시세(면적별·최근 거래·전세가율)
           ② '송파구 아파트 시세'가 '내 집 시세' 안내 링크만 → 구·시·동 단위 시세 요약(중간값·면적대·최근 흐름·거래량, 집예보 자체 자료)
           ③ '전세로 들어가려면 얼마 있어야 해요?'가 '바로 계산하지 못해요' → 지역·면적을 짧게 되묻고(이유 한 줄) 바로 대표 지역 어림 범위도 함께
           ④ '우리 동네 시세'가 이름에 '동네'가 든 단지(강동네스빌)로 → 일반어 사전(GENERIC)으로 거르고 지역을 되묻기
   자료: 공개 jangdaejang-data — price/{구}.json(매매 단지·평형별 실거래), rent/{구}.json(전월세), rent/index.json(구 전세 단가·전세가율),
         index.json(구 월별 매매 단가·거래 수), 사이트 assets/bjd.json(법정동 사전). 숫자는 이 자료에서만(지어내지 않음), 표본이 적으면 적다고 씀.
   쓰는 곳: assets/guide.js 대화(내 비서·고민 해결 대화) — window.JDJ_AMKT / node require. 시험: tools/asst-public-quality-test.js */
(function (root) {
  'use strict';
  const flat = s => String(s || '').replace(/\s/g, '');
  function won(m) {
    if (m == null || !isFinite(+m)) return '';
    m = Math.round(Number(m)); const e = Math.floor(m / 10000), r = m % 10000;
    return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`;
  }
  /** 큰 금액은 천만 원 단위로 반올림해 읽기 쉽게(중간값·어림) */
  const wonR = m => won(Math.round(m));   // 거래 표(trade-list)와 같은 값 그대로 — 1,000만 원 단위로 반올림하면 같은 답의 표와 달라 보였음(12/26 연속 대화 수완동 첫 문장 6억 3,000만 vs 표·다음 답 6억 2,500만)
  const WHY = '이걸 여쭤보는 이유: ';
  const q = (t, label) => ['~' + t, label || t];
  const median = a => { const x = a.filter(v => v > 0).sort((p, r) => p - r), n = x.length; return n ? (n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2) : null; };
  /* 변동률의 가운데값: 내림(0보다 작음)·보합(0)도 그대로 셈 — 위 median 은 가격용이라 0 이하를 버려서, 내린 단지가 모두 빠지고 늘 '오름'으로 답하던 것(2027-01-02 잠실동 실제 −5.1% → 답 +6.9%) */
  const medianR = a => { const x = a.filter(v => typeof v === 'number' && isFinite(v)).sort((p, r) => p - r), n = x.length; return n ? (n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2) : null; };
  /* 조사: 공통 받침 판별(assets/plain-words.js J) — 그 파일이 없을 때만 같은 규칙 */
  const PLJ = () => root.JDJ_PLAIN && root.JDJ_PLAIN.J ? root.JDJ_PLAIN.J : (typeof require === 'function' ? (() => { try { return require('./plain-words.js').J; } catch (e) { return null; } })() : null);
  const J = (w, a, b) => { const f = PLJ(); if (f) return f(String(w || ''), a, b); w = String(w || ''); const c = w.charCodeAt(w.length - 1); const j = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : /[136780]$/.test(w) ? 1 : 0; return w + (j ? a : b); };

  /* ---------- ① 무엇을 묻는지 ---------- */
  /** 일반어 사전: 단지 이름이 아닌 말(이것만 남으면 단지를 찾지 않음) */
  const MYDJ = /(우리|저희|제|내)\s*(단지|아파트)/;
  const GENERIC = /^(집값|아파트값|단지|우리단지|우리아파트|거래|거래량|요즘|우리|저희|제|내|이|그|저|동네|우리동네|이동네|저희동네|근처|주변|집근처|사는곳|사는|사는데|여기|거기|지역|우리지역|집|우리집|아파트|빌라|오피스텔|시세|시세가|전세|전셋값|전세가|월세|반전세|매매|매매가|가격|값|얼마|얼마예요|얼마에요|얼마야|얼마나|평균|중간값|요즘|요새|지금|최근|현재|알려줘|알려주세요|궁금해요|정도|수준|대략|대충|보통)(은|는|이|가|을|를|도|만|요|에|의|로|으로)?$/;
  const RX_WOLSE = /(월세|반전세|보증금\s*\d[^월]*월\s*\d)/;
  const RX_JEONSE = /(전세|전셋|전세가|전세금|전세보증금)/;
  const RX_SALE = /(매매|매매가|집값|사려면|살\s*때|사는\s*데|매수|살려면|구입)/;
  const RX_PRICE = /(시세|얼마|가격|평균|중간값|값|수준|비싸|싼\s*곳|올랐|내렸|추세|흐름|거래량|거래\s*(많|적|늘|줄|얼마|몇)|몇\s*억)/;
  const RX_LOCAL = /(우리\s*동네|이\s*동네|저희\s*동네|우리\s*지역|집\s*근처|사는\s*(곳|데|동네)|^동네|\s동네\s|근처|주변|여기)/;
  const RX_BUDGET = /(얼마\s*(정도\s*)?(있어야|필요|들어|모아야|준비)|돈이?\s*얼마|들어가려면|구하려면|얻으려면|살려면|있어야\s*(해|돼|하나|되나|할까)|얼마면\s*(돼|될까|되나|가능))/;
  /* 다른 상담이 맡을 말(세금·대출 한도·청약·조건으로 집 찾기·안전 점검·비교) — 가로채지 않음 */
  const RX_OTHER = /(세금|양도세|취득세|종부세|보유세|재산세|증여|상속|대출\s*한도|DSR|LTV|청약|가점|분양|재건축|재개발|분담금|찾아\s*줘|추천|방\s*\d|\d\s*개\s*있는|깡통|안전|보증보험|사기|비교|vs|VS|갱신|계약갱신|만기|이사|관리비|역까지|지하철|학군|학교|인구|가구|경매|공매|오를까|떨어질까|전망|미래|언제\s*(살|사|팔)|팔까|팔고|왜|공시|대출|이자|수익률|상가|빌라|오피스텔|토지|땅|단독|다가구|분양권|입주권|신고가|급매|호가|가정|대지|건물|리모델링|용적률|건폐율|공실|임대료|수익)/;
  /* 금액 조건('5억 이하'·'4억에')이 있으면 조건으로 집 찾기·계산 상담 몫 — 가로채지 않음 */
  const RX_AMT = /\d+(\.\d+)?\s*(억|천\s*만|천만|만\s*원)/;
  function intent(text) {
    const t = String(text || '').trim(), f = flat(t);
    const deal = RX_WOLSE.test(t) ? 'wolse' : RX_JEONSE.test(t) ? 'jeonse' : RX_SALE.test(t) ? 'sale' : null;
    return { deal, price: RX_PRICE.test(t), local: RX_LOCAL.test(t), budget: RX_BUDGET.test(t) && (deal === 'jeonse' || deal === 'wolse'), other: RX_OTHER.test(t) || RX_AMT.test(t), f };
  }
  /** 일반어만 남는지(단지 이름 없음) */
  const VERB = /^(있어야|있어야해요|있어야하나요|해요|돼요|하나요|되나요|필요해요|필요한가요|필요할까요|들어가려면|들어가고|구하려면|얻으려면|살려면|사려면|해|돼|들까요|들어요|드나요|되나|될까요|가능해요|가능할까요|준비해야|모아야|들어가|들어갈|구할|얻을|싶어요|싶은데|하는데|인데|정도면|있으면|없어요|몰라요|어떻게|어때요|보면|볼까요|보여줘|보여주세요)$/;
  const isGen = w => GENERIC.test(w) || VERB.test(w) || (w.length >= 3 && w.length <= 6 && !/(마을|단지|타운|빌|파크|하나|캐슬|자이|시티)/.test(w) && /(요|까|죠|니|냐|어|야|해|나)$/.test(w) && /(았|었|였|많|적|있|없|올|내|되|돼|하|할|할까|볼|봐|줘|드|들|싸|비싸)/.test(w)) || RX_BUDGET.test(w) || /^\d+(평|평형|㎡|m2|억|천|만|원|타입)/.test(w) || /^(국평|국민평형|전용)$/.test(w);
  function generic(text) {
    const toks = String(text || '').replace(/[?!？！.,~"'“”‘’()]/g, ' ').split(/\s+/).filter(Boolean);
    return !toks.length || toks.every(isGen);
  }
  /** 면적 낱말 → 면적대 이름('84㎡'·'34평'·'국평') */
  function bandOf(text) {
    const t = String(text || '');
    if (/국평|국민\s*평형/.test(t)) return 84;
    let m = /(\d{2,3})\s*(㎡|m2|제곱|타입)/.exec(t); if (m) return +m[1];
    m = /(\d{2})\s*평/.exec(t); if (m) { const p = +m[1]; return p <= 18 ? 40 : p <= 27 ? 59 : p <= 37 ? 84 : 114; }   // 공급 평형 → 전용 면적대(24평 → 59㎡, 34평 → 84㎡)
    return null;
  }
  const GROUPS = [{ k: 's', t: '60㎡ 이하', s: '20평형대 이하', lo: 0, hi: 60 }, { k: 'm', t: '60~85㎡', s: '30평형대', lo: 60, hi: 85.0001 }, { k: 'l', t: '85㎡ 초과', s: '40평형 이상', lo: 85.0001, hi: 1e9 }];
  const grpOf = a => GROUPS.find(g => a > g.lo && a <= g.hi) || GROUPS[0];
  const grpOfBand = b => b ? (b <= 60 ? GROUPS[0] : b <= 85 ? GROUPS[1] : GROUPS[2]) : null;

  /* ---------- ② 지역 찾기(법정동 사전 assets/bjd.json) ---------- */
  const PARTS = ['에서는', '에서', '으로', '에는', '쪽은', '쪽', '은', '는', '이', '가', '을', '를', '도', '의', '에', '로'];
  /* 받침에 맞는 조사만(은·이·을·으로는 받침 뒤, 는·가·를·로는 받침 없는 글자·ㄹ 뒤) — '두진백로'·'연화마을'·'반포자이'처럼 이름 끝 글자를 조사로 지우던 것(12/10 대량 시험) */
  const jok = (c, p) => { const k = String(c).charCodeAt(0); if (!(k >= 0xAC00 && k <= 0xD7A3)) return /^(은|는|이|가|을|를|으로|로)$/.test(p) ? false : true; const jj = (k - 0xAC00) % 28; if (/^(은|이|을|으로)$/.test(p)) return jj > 0; if (/^(는|가|를)$/.test(p)) return jj === 0; if (p === '로') return jj === 0 || jj === 8; return true; };
  function toks(text) {
    return String(text || '').replace(/[?!？！.,~"'“”‘’()]/g, ' ').split(/\s+/).filter(Boolean).map(w => {
      for (const p of PARTS) if (w.length - p.length >= 2 && w.endsWith(p) && jok(w.charAt(w.length - p.length - 1), p)) return w.slice(0, -p.length);
      return w;
    });
  }
  /** → { codes:[구 코드], name, dong, sd, amb:[{g, name}] 동 이름이 여러 구에 있음 } | null */
  function regionFind(text, B) {
    if (!B || !B.g) return null;
    const ws = toks(text), G = B.g, D = B.d || {}, SD = B.sd || {};
    let sd = null;
    /* '경기 광주(시)'의 광주는 경기도 광주시 — 광주광역시(전남광주) 시·도로 덮어쓰지 않음(12/26 시험: '경기 광주시 아파트 시세'가 전남광주 구 고르기로 끝나던 것) */
    const ggGj = /경기\s*도?\s*광주/.test(String(text || ''));
    for (const w of ws) for (const k in SD) if (SD[k].some(n => n === w || (n.length >= 2 && w === n + '시')) && !(ggGj && /^광주(시)?$/.test(w))) sd = k;
    const inSd = g => !sd || String(g).slice(0, 2) === sd;
    let codes = [], name = '';
    const used = [];
    for (const w of ws) {
      if (w.length < 2 || GENERIC.test(w)) continue;
      /* 일상어와 같은 구 이름 줄임말 — '월세 0원으로 수정'이 성남시 수정구로, '사상 최고'가 부산 사상구로 가던 것(engine #278) */
      if ((w === '수정' && /(으로|로)\s*수정|수정\s*(해|할|하|했|돼|된|요|부탁|좀|$)/.test(String(text))) || (w === '사상' && /사상\s*(최|첫|처음|유례)/.test(String(text)))) continue;
      /* '1년 동안 몇 건'의 '동안'이 안양시 동안구로 가던 것(calc #463 운영 점검) — 기간 말 '○년·○개월·그·한 동안', '동안에·동안만'은 구 이름 아님 */
      if (w === '동안' && /(\d+\s*(년|개월|달|주|일|시간)|그|한|오랫|이|저)\s*동안|동안\s*(에|만|은|몇|얼마|거래|쭉)/.test(String(text))) continue;
      const hit = [];
      for (const g in G) {
        const nm = G[g], parts = nm.split(' '), last = parts[parts.length - 1], city = parts.length > 1 ? parts[0] : '';
        const stem = x => x.replace(/(특별자치시|특별시|광역시|시|군|구)$/, '');
        if (w === nm.replace(/\s/g, '') || w === last || (stem(last).length >= 2 && w === stem(last) && !/^(중|동|서|남|북)$/.test(stem(last)))) hit.push([g, nm, 0]);
        else if (city && (w === city || (stem(city).length >= 2 && w === stem(city)))) hit.push([g, nm, 1]);
      }
      if (!hit.length) continue;
      let h = hit.filter(x => inSd(x[0]));
      if (!h.length) continue;
      if (h.some(x => x[2] === 0)) h = h.filter(x => x[2] === 0);
      if (h.length > 1 && h[0][2] === 0) { const se = h.filter(x => String(x[0]).slice(0, 2) === '11'); if (se.length === 1) h = se; }   // '강서구'·'중구' — 시·도 말이 없으면 서울
      codes = h.map(x => x[0]); used.push(w);
      name = h[0][2] === 1 ? w.replace(/시$/, '') + '시' : h.length === 1 ? h[0][1] : w;
    }
    /* 동·읍·면 */
    let dong = '', amb = null;
    for (const w of ws) {
      if (used.indexOf(w) >= 0 || w.length < 2 || GENERIC.test(w)) continue;
      if (!/(동|\d가|읍|면)$/.test(w)) continue;   // 동 이름은 '잠실동'처럼 끝말까지 쓴 것만('대지 100평'의 '대지'가 대지동으로 잡히던 것)
      const cand = [w];
      const hit = [];
      for (const g in D) { if (codes.length && codes.indexOf(g) < 0) continue; if (!inSd(g)) continue; for (const c of cand) if (D[g].indexOf(c) >= 0) hit.push([g, c]); }
      if (!hit.length) continue;
      used.push(w);
      if (hit.length === 1) { codes = [hit[0][0]]; dong = hit[0][1]; name = `${G[hit[0][0]]} ${dong}`; }
      else amb = hit.slice(0, 4).map(x => ({ g: x[0], name: `${G[x[0]]} ${x[1]}`, dong: x[1] }));   // 같은 이름 동이 여러 구에(신사동 — 강남·관악·은평) → 되묻기
      break;
    }
    for (const w of ws) for (const k in SD) if (SD[k].some(n => n === w || w === n + '시')) used.push(w);
    /* 구·시가 하나뿐인 시·도(세종)는 시·도 이름만으로 그 지역 — '어느 구(시)를 볼까요?'로 되묻던 것(12/22 '세종시 아파트 전세 시세') */
    if (!codes.length && !amb && sd) { const one = Object.keys(G).filter(g => inSd(g)); if (one.length === 1) return { codes: one, name: G[one[0]], dong: '', sd, amb: null, used }; }
    /* '광주광역시'·'광주'(전남 말 없이)만 → 광주광역시 다섯 구 묶음(전남광주통합특별시 전체·순천시 등으로 되묻지 않게 — 대표 12/26 09:38) */
    if (!codes.length && !amb && sd && (SD[sd] || []).indexOf('광주') >= 0 && /광주/.test(String(text || '')) && !/(전남|전라\s*남도|전남\s*광주)/.test(String(text || ''))) {
      const m = Object.keys(G).filter(g => inSd(g) && /^(동구|서구|남구|북구|광산구)$/.test(G[g])).sort(); if (m.length) return { codes: m, name: '광주광역시', dong: '', sd, amb: null, used }; }
    if (!codes.length && !amb) return sd ? { codes: [], sd, name: (SD[sd] || [])[1] || (SD[sd] || [])[0] || '', sdOnly: 1, used } : null;
    return { codes, name, dong, sd, amb, used };
  }

  /* ---------- ③ 요약 계산(자체 자료) ---------- */
  const ymd = d => { const s = String(d); return { y: +s.slice(0, 4), m: +s.slice(4, 6) }; };
  const mIdx = d => { const x = ymd(d); return x.y * 12 + x.m - 1; };
  const ymK = i => `${Math.floor(i / 12)}년 ${i % 12 + 1}월`;
  /** 매매(price/{구}.json units): [구, 동, 단지, 면적대, 전용, n, …, [11] 거래 [날짜, 전용, 층, 금액, 유형, 신고가]] */
  /* 최근 3개월 = 공개 자료 마지막 계약일부터 거꾸로 3개월(이번 달 신고 중 계약 포함 — 메인 12/26 결정, 1년과 같은 원칙). 거래 목록(trade-list periodFrom)과 같은 셈 */
  const d8n = d => { const x = String(d || '').replace(/\D/g, ''); return x.length >= 8 ? +x.slice(0, 8) : x.length === 6 ? +(x + '01') : 0; };
  const backM = (to, mo) => { const TL = TLOF(); if (TL && TL.periodFrom) return +String(TL.periodFrom(String(to), mo)).replace(/\D/g, ''); const s = String(to), y = +s.slice(0, 4), m = +s.slice(4, 6) - mo, dt = new Date(Date.UTC(y, m - 1, +s.slice(6, 8) + 1)); return +dt.toISOString().slice(0, 10).replace(/-/g, ''); };
  const dK = d => { const s = String(d); return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`; };
  const dSpan = (f, t) => { const a = dK(f), b = dK(t); return `${a}~${a.slice(0, 4) === b.slice(0, 4) ? b.slice(5) : b}`; };
  function saleSummary(files, dong) {
    const tr = [], per = [];
    for (const F of files) for (const u of (F && F.units) || []) {
      if (dong && u[1] !== dong) continue;
      const TLr = TLOF(), rows = TLr && TLr.tradesWithRecent ? TLr.tradesWithRecent(u) : (Array.isArray(u[11]) ? u[11] : []);   // 이번 달 신고 중 계약도(거래 목록과 같게)
      rows.forEach(r => { if (r && r[3] > 0 && r[1] > 0) tr.push({ d: r[0], a: r[1], p: r[3], dir: r[4] === 1, u }); });
    }
    /* 구 전체 파일(hist)이면 시세 목록에 아직 없는 단지·평형의 이번 달 신고 중 계약도(거래 목록 rowsOf 와 같게 — 12/26 '노형동 시세' 첫 문장 62건 vs 표 64건) */
    { const TLr = TLOF(); if (TLr && TLr.rowsOf) for (const F of files) { if (!F || !F.hist || !Array.isArray(F.units) || !F.units[0]) continue;
      const have = {}, kk = (dg, d, p, a) => [dg, +d, +p, Math.round(+a * 10)].join('|'); tr.forEach(x => { const k = kk(x.u[1], x.d, x.p, x.a); have[k] = (have[k] || 0) + 1; });
      TLr.rowsOf('apt', F).forEach(r => { if (!r.rc || (dong && r.dong !== dong) || !(r.amt > 0) || !(r.area > 0)) return; const k = kk(r.dong, r.date, r.amt, r.area); if (have[k] > 0) { have[k]--; return; }
        tr.push({ d: +r.date, a: r.area, p: r.amt, dir: r.direct === 1, u: [F.units[0][0], r.dong, r.name, '', 0, 0, 0, 0, r.jibun] }); }); } }
    if (!tr.length) return null;
    /* 끝 날 = 그 시·군·구 공개 자료의 마지막 계약일(동만 거를 때도 — 12/26 연속 대화 '노형동 시세' 첫 문장이 동 마지막 계약 12.21까지 센 64건·5억 8,000만, 같은 답 표와 다음 답은 구 마지막 계약 12.24까지 5억 6,400만) */
    let rEnd = 0; if (dong) for (const F of files) for (const u of (F && F.units) || []) { const TLr = TLOF(), rows = TLr && TLr.tradesWithRecent ? TLr.tradesWithRecent(u) : (Array.isArray(u[11]) ? u[11] : []); rows.forEach(r => { if (r && r[0]) { const v = d8n(r[0]); if (v > rEnd) rEnd = v; } }); }
    const last = Math.max(...tr.map(x => mIdx(x.d))), toD = Math.max(rEnd, ...tr.map(x => d8n(x.d))), fromD = backM(toD, 3), pfD = backM(fromD - 1 > 0 ? fromD : fromD, 3);
    const rec = tr.filter(x => d8n(x.d) >= fromD && d8n(x.d) <= toD), prev = tr.filter(x => d8n(x.d) >= pfD && d8n(x.d) < fromD);
    /* 같은 단지·같은 평형끼리 직전 3개월과 비교(단지 구성 차이를 뺀 흐름) */
    const key = x => x.u[1] + '|' + x.u[2] + '|' + x.u[3], A = {}, P = {};
    rec.forEach(x => (A[key(x)] = A[key(x)] || []).push(x.p)); prev.forEach(x => (P[key(x)] = P[key(x)] || []).push(x.p));
    const ratios = Object.keys(A).filter(k => P[k]).map(k => median(A[k]) / median(P[k]) - 1);
    const by = GROUPS.map(g => { const xs = rec.filter(x => grpOf(x.a) === g); return { g, n: xs.length, med: median(xs.map(x => x.p)) }; });
    const mon = []; for (let i = last - 5; i <= last; i++) mon.push({ i, n: tr.filter(x => mIdx(x.d) === i).length });
    return { n: rec.length, nd: rec.filter(x => x.dir).length, med: median(rec.map(x => x.p)), by, chg: ratios.length >= 5 ? medianR(ratios) : null, nCmp: ratios.length, mon, last, from: last - 2, fromD, toD };
  }
  /** 전월세(rent/{구}.json units): [동, 단지, 면적대, …, [7] 월별 전세 중간값, …, [10] 계약 [날짜, 전용, 층, 보증금, 월세, 신규/갱신, 기간], [11] {jr} ] */
  function rentSummary(files, deal, dong, apt) {
    const tr = [], jrs = [];
    for (const F of files) for (const u of (F && F.units) || []) {
      if (dong && u[0] !== dong) continue;
      if (apt && u[1] !== apt) continue;
      (Array.isArray(u[10]) ? u[10] : []).forEach(r => { if (r && r[3] > 0 && r[1] > 0 && (deal === 'wolse' ? r[4] > 0 : !(r[4] > 0))) tr.push({ d: r[0], a: r[1], dep: r[3], mo: r[4] || 0, f: r[2], u, rn: r[5] === 1 }); });   // rn = 갱신 계약(r[5] 1 갱신·0 신규·2 표시 없음 — 표시 없음은 신규로, rep-core rentRep 와 같은 규칙)
      const x = u[11] || {}; if (x.jr && x.jr.r > 0 && x.jr.r < 1.5) jrs.push(x.jr.r);
    }
    if (!tr.length) return null;
    let rEnd = 0; if (dong || apt) for (const F of files) for (const u of (F && F.units) || []) (Array.isArray(u[10]) ? u[10] : []).forEach(r => { if (r && r[0]) { const v = d8n(r[0]); if (v > rEnd) rEnd = v; } });   // 끝 날 = 구 자료 마지막 계약일(위 매매와 같게)
    const last = Math.max(...tr.map(x => mIdx(x.d))), toD = Math.max(rEnd, ...tr.map(x => d8n(x.d))), fromD = backM(toD, 3), pfD = backM(fromD, 3);
    /* 전세·월세 대표값은 신규 계약 기준(메인 12/27 기준 — 갱신은 예전 가격이 섞여 지금 시세를 낮게 보이게 함 · 4회차 m00 '전세는?' 갱신 포함 1,909건 값): 갱신 포함 건수·값은 참고(nAll·depAll) */
    const recAll = tr.filter(x => d8n(x.d) >= fromD && d8n(x.d) <= toD), rec = recAll.filter(x => !x.rn), prev = tr.filter(x => !x.rn && d8n(x.d) >= pfD && d8n(x.d) < fromD);
    if (!rec.length) return null;
    const key = x => x.u[0] + '|' + x.u[1] + '|' + x.u[2], A = {}, P = {};
    rec.forEach(x => (A[key(x)] = A[key(x)] || []).push(x.dep)); prev.forEach(x => (P[key(x)] = P[key(x)] || []).push(x.dep));
    const ratios = deal === 'wolse' ? [] : Object.keys(A).filter(k => P[k]).map(k => median(A[k]) / median(P[k]) - 1);
    const by = GROUPS.map(g => { const xs = rec.filter(x => grpOf(x.a) === g); return { g, n: xs.length, dep: median(xs.map(x => x.dep)), mo: median(xs.map(x => x.mo)) }; });
    const mon = []; for (let i = last - 5; i <= last; i++) mon.push({ i, n: tr.filter(x => mIdx(x.d) === i).length });
    return { n: rec.length, nAll: recAll.length, depAll: median(recAll.map(x => x.dep)), basis: '신규 계약', dep: median(rec.map(x => x.dep)), mo: median(rec.map(x => x.mo)), by, chg: ratios.length >= 5 ? medianR(ratios) : null, nCmp: ratios.length, jr: median(jrs), jrN: jrs.length, mon, last, from: last - 2, recent: tr.sort((a, b) => b.d - a.d), fromD, toD };
  }
  const pctS = r => (r >= 0 ? '+' : '−') + Math.abs(Math.round(r * 1000) / 10).toFixed(1) + '%';
  const flowS = (chg, n) => chg == null ? '' : `${Math.abs(chg) < 0.005 ? '보합' : chg > 0 ? '오름' : '내림'} ${pctS(chg)}`;
  const monS = mon => mon.map(m => `${m.i % 12 + 1}월 ${m.n}`).join(' · ');
  const dateS = d => { const s = String(d); return `${+s.slice(4, 6)}월 ${+s.slice(6, 8) || ''}${+s.slice(6, 8) ? '일' : ''}`.trim(); };

  /* ---------- ④ 답 만들기 ---------- */
  const LK = { map: { t: '지도에서 단지별 시세 보기', href: 'map/' }, jeonse: { t: '전월세 비교 계산', href: 'jeonse/' }, loan: { t: '전세대출·주담대 한도 계산', href: 'loan/' },
    weekly: { t: '주간 실거래 동향', href: 'weekly/' }, safe: { t: '전세 안전 점검', href: 'jeonse/safety/' }, buy: { t: '내 예산으로 살 수 있는 집', href: 'buy/' } };
  const SRC_S = '출처: 국토교통부 아파트 매매 실거래(집예보 자체 집계)', SRC_R = '출처: 국토교통부 아파트 전월세 실거래(집예보 자체 집계)';
  const DEAL_KO = { sale: '매매', jeonse: '전세', wolse: '월세' };
  /** 지역 되묻기(우리 동네·지역 없는 예산 질문) */
  function askRegion(it, extra) {
    const d = it.deal || 'sale', w = DEAL_KO[d];
    const ex = ['송파구', '마포구', '분당구'];
    return { kind: 'ask_region', ask: { t: `어느 동네를 볼까요? 구나 동 이름(예: 송파구, 잠실동)만 알려 주시면 ${w} 시세를 바로 정리해 드릴게요.`, why: WHY + `같은 ${w}라도 동네·면적에 따라 몇 억 원씩 달라서, 지역을 알아야 실제 거래 중간값으로 답할 수 있어요.`,
      quick: ex.map(g => q(`${g} 아파트 ${w} 시세`, g)) }, pend: { kind: 'region', deal: d, band: bandOf(it.t), budget: !!it.budget, at: Date.now() }, extra };
  }
  /** 지역 없는 전세 예산: 짧게 되묻기 + 대표 지역 어림(구 전세 단가 × 면적 — rent/index.json) */
  function budgetHint(RI, sggName, deal) {
    if (!RI || !RI.sgg) return null;
    const lastOf = g => { const a = g && g.js; if (!Array.isArray(a)) return null; for (let i = a.length - 1; i >= 1; i--) if (a[i] > 0) return a[i]; return null; };
    const pick = sd => { const v = Object.keys(RI.sgg).filter(g => g.slice(0, 2) === sd).map(g => lastOf(RI.sgg[g])).filter(Boolean); return median(v); };
    const rows = [['서울', '11'], ['경기', '41'], ['인천', '28']].map(([n, sd]) => { const p = pick(sd); return p ? [n, p] : null; }).filter(Boolean);
    if (!rows.length) return null;
    /* 전용 59㎡ ≈ 17.8평·84㎡ ≈ 25.7평(전용 3.3㎡당 전세 단가 × 전용 평수 — 구별 중간 수준의 어림) */
    return rows.map(([n, p]) => [`${n} 59㎡ · 84㎡`, `${wonR(p * 17.8)} · ${wonR(p * 25.7)}`]);
  }
  async function answer(text, E, pend) {
    E = E || {};
    const t = String(text || '').trim(); if (!t || t.length > 60) return null;
    let it = intent(t); it.t = t;
    /* 되물은 지역 답('송파구'·'잠실동 84㎡')을 앞 질문과 합침 */
    if (pend && pend.kind === 'region' && Date.now() - (pend.at || 0) < 2 * 3600e3 && t.length <= 30) {
      const B0 = E.bjd ? await E.bjd() : null, R0 = regionFind(t, B0);
      if (R0 && (R0.codes.length || R0.amb)) { it = Object.assign(intent(t), { deal: it.deal || pend.deal, price: true, budget: pend.budget, t }); if (!bandOf(t) && pend.band) it.band = pend.band; }
    }
    /* 아파트 거래량 질문('영양군 아파트 거래량 알려줘')은 시세 카드가 아니라 거래량 전용 답(calc #488 — 기간별 건수·1년 전 같은 때 대비·직거래 포함·실제 날짜, assets/asst-volume.js) */
    if (VOLQ.test(t) && !/(시세|가격|얼마|값|평당|중간값|전세|월세)/.test(t)) { const VA = await volAnswer(t, E).catch(() => null); if (VA) return VA; }
    if (it.other) return null;
    if (!it.deal && !it.price && !it.budget) return null;
    const band = it.band || bandOf(t);
    const B = E.bjd ? await E.bjd().catch(() => null) : null;
    const R = regionFind(t, B);
    const nm = E.nameText ? E.nameText(t) : { name: '' };
    const usedR = R && R.used ? toks(R.used.join(' ')) : [];
    const nameLeft = toks(nm.name || '').filter(w => w && !isGen(w) && usedR.indexOf(w) < 0);
    /* (가) 단지 + 전세·월세 → 그 단지 전월세(매매는 기존 단지 시세 경로) */
    if (nameLeft.length && (it.deal === 'jeonse' || it.deal === 'wolse') && (it.price || toks(t).length <= 3) && nameLeft.length <= 3 && E.findDanji) {   // '잠실엘스 전세'·'헬리오시티 전세 얼마야' — 이야기 문장('집을 처분하고 전셋집으로 옮길래')은 아님
      let d = await E.findDanji(nameLeft.join(' ')).catch(() => null);
      /* 조사처럼 보이는 끝 글자가 이름의 일부('두진백로'·'연화마을')면 지운 이름으로는 못 찾거나 여러 단지가 나와요 → 적은 그대로 한 번 더(12/10 대량 시험) */
      const rawLeft = String(nm.name || '').replace(/[?!？！.,~"'“”‘’()]/g, ' ').split(/\s+/).filter(w => w && nameLeft.indexOf(toks(w)[0]) >= 0);
      if ((!d || !d.code) && rawLeft.join(' ') !== nameLeft.join(' ')) { const d2 = await E.findDanji(rawLeft.join(' ')).catch(() => null); if (d2 && (d2.code || (d2.cands || []).length)) d = d2; }
      /* 동 이름을 함께 적었으면('신길동 삼성래미안 월세') 그 동 + 이름으로 한 번 더 — 같은 이름 단지가 전국에 많아 후보 몇 개 안에 그 동 단지가 없던 것(12/10 대량 시험) */
      { const dn0 = usedR.find(w => /(동|가|리)$/.test(w)); if (dn0 && (!d || !d.code)) { const d3 = await E.findDanji(`${dn0} ${(rawLeft.length ? rawLeft : nameLeft).join(' ')}`).catch(() => null); if (d3 && d3.code) d = d3; } }
      /* 동 이름이 함께 있으면('방이동 코오롱아파트 전세') 같은 이름 단지 후보 중 그 동 단지로 — 동을 지역으로만 쓰고 지우면 후보 되묻기가 돌던 것(12/10 대량 시험) */
      if (d && !d.code && (d.cands || []).length && (usedR.length || (R && R.codes && R.codes.length))) {
        const dn = usedR.find(w => /(동|가|리)$/.test(w));
        let one = dn ? d.cands.filter(c => c.dong === dn) : d.cands.slice();
        if (R && R.codes && R.codes.length && one.length !== 1) { const o2 = (one.length ? one : d.cands).filter(c => R.codes.indexOf(String(c.code)) >= 0); if (o2.length) one = o2; }   // '구로구 주공2 전세'·'강릉시 삼우그린 월세' — 구·시로 좁힘(12/10 대량 시험)
        if (one.length === 1) { const d2 = await E.findDanji(`${one[0].dong} ${one[0].apt}`).catch(() => null); if (d2 && d2.code) d = d2; else d = Object.assign({}, one[0]); }
        else if (one.length > 1 && one.length < d.cands.length) d = Object.assign({}, d, { cands: one });
      }
      if (d && d.code) {
        const r = await danjiRent(d, it.deal, band, E);
        if (r && d.loose && d.said) r.say = `‘${d.said}’ 단지는 없어서 이름이 가장 비슷한 ‘${d.apt}’로 찾았어요. 다른 단지면 알려 주세요.`;   // 오타 이름(단지 시세 경로와 같은 안내)
        return r;
      }
      if (d && d.cands && d.cands.length) {   // 이름이 같은 단지가 여럿(마포래미안푸르지오 1~4단지) → 단추로 되묻기
        const w = DEAL_KO[it.deal];
        return { kind: 'ask_pick', ask: { t: d.fuzzy ? `‘${nameLeft.join(' ')}’ 단지는 없어서 이름이 비슷한 단지를 찾았어요. 어느 단지를 볼까요?` : `${J(nameLeft.join(' '), '이', '가')} 여러 단지예요. 어느 단지를 볼까요?`, why: WHY + '단지마다 크기·연식이 달라 전월세 시세도 달라요.', quick: d.cands.slice(0, 4).map(c => q(`${c.dong ? c.dong + ' ' : ''}${c.apt}${band ? ` ${band}㎡` : ''} ${w} 시세`, `${c.dong ? c.dong + ' ' : ''}${c.apt}`)) } };   // 단추 글에 동 이름까지(같은 이름 단지 단추를 눌러도 다시 같은 되묻기가 돌던 것 — 12/10 대량 시험)
      }
      return null;
    }
    if (nameLeft.length) return null;   // 단지 이름이 남으면 다른 경로(단지 시세 등)
    /* (나) 지역 시세 */
    if (R && R.amb && R.amb.length) {
      const w = DEAL_KO[it.deal || 'sale'];
      return { kind: 'ask_dong', ask: { t: `${R.amb[0].dong}이 여러 곳에 있어요. 어디를 볼까요?`, why: WHY + '같은 이름의 동이라도 구마다 시세가 크게 달라요.', quick: R.amb.map(a => q(`${a.name} 아파트 ${w} 시세`, a.name)) }, pend: { kind: 'region', deal: it.deal, band, budget: it.budget, at: Date.now() } };
    }
    if (R && R.codes.length) { const RA = await regionAnswer(R, it.deal || 'sale', band, it.budget, E); if (RA) Object.assign(RA, { rg: R.name || (E.sggName ? E.sggName(R.codes[0]) : ''), deal: it.deal || 'sale', band: band || '' }); return RA; }   // rg·deal·band: 이어 묻는 말('강남구는?'·'전세는?') 문맥(assets/asst-ctx.js)
    /* (다) 지역 없음: 우리 동네·전세 예산·'시세 알려줘' */
    if (R && R.sdOnly) {
      const w = DEAL_KO[it.deal || 'sale'];
      const ex = (E.sggOf ? E.sggOf(R.sd) : []).slice(0, 3);
      return { kind: 'ask_gu', ask: { t: `${R.name} 안에서도 구·시마다 차이가 커요. 어느 구(시)를 볼까요?`, why: WHY + `${R.name} 전체를 한 숫자로 묶으면 실제 사려는 동네 시세와 많이 달라져요.`, quick: ex.map(n => q(`${n} 아파트 ${w} 시세`, n)) }, pend: { kind: 'region', deal: it.deal, band, budget: it.budget, at: Date.now() } };
    }
    if (MYDJ.test(t) && generic(t)) return { kind: 'ask_danji', ask: { t: '어느 단지인지 이름을 알려 주세요(예: 잠실엘스, 헬리오시티). 평형도 함께 적어 주시면 그 평형으로 볼게요.', why: WHY + '단지 이름을 알아야 그 단지의 실제 거래로 시세를 계산할 수 있어요(기기 안에만 쓰고 저장하지 않아요).', quick: [] } };
    if (it.local || it.budget || (generic(t) && it.price)) {
      const A = askRegion(it);
      if (it.budget && (it.deal === 'jeonse' || it.deal === 'wolse')) {
        const RI = E.rentIndex ? await E.rentIndex().catch(() => null) : null;
        const rows = it.deal === 'jeonse' ? budgetHint(RI) : null;
        if (rows) A.card = { head: '지역을 알려 주시기 전, 대략적인 전세 수준이에요', ex: '아래는 구별 아파트 전세 단가의 중간 수준으로 어림한 값이에요(지역·단지·층에 따라 크게 달라요). 전세대출을 쓰면 직접 필요한 돈은 이보다 적어요. 지역을 알려 주시면 실제 계약 중간값으로 다시 계산해 드릴게요.', ex2: rows, asOf: '출처: 국토교통부 전월세 실거래(집예보 자체 집계) · 어림' };
        A.links = [LK.loan, LK.jeonse];
      }
      return A;
    }
    return null;
  }
  const VOLQ = /(거래량|거래\s*건수|몇\s*건|거래\s*(가|는|이)?\s*(많|적|늘|줄|활발|뜸|없|있))/;
  async function volAnswer(t, E) {
    const AV = root.JDJ_AVOL || (typeof require === 'function' ? (() => { try { return require('./asst-volume.js'); } catch (e) { return null; } })() : null);
    if (!AV || AV.detect(t) !== 'apt') return null;
    const B = E.bjd ? await E.bjd().catch(() => null) : null, R = regionFind(t, B);
    if (!R || !R.codes || !R.codes.length) return null;   // 지역 없는 거래량 질문은 기존 경로(전국·되묻기)
    const code = R.codes.length === 1 ? R.codes[0] : R.codes[0].slice(0, 4) + '0';   // 구가 여럿인 시(수원시 등)는 시 코드 — volume-core 가 구들을 더함
    const G = { extract: () => ({ region: { code } }) };
    const A = await AV.answer(t, { G, ctx: {} });
    if (!A || (!A.card && !A.ask) || (A.card && !(A.r && A.r.ok))) return null;   // 거래량 자료를 못 받으면 시세 카드(월별 거래 수 포함)로
    /* 실제 날짜(대표 12/20 — 달 단위 금지)·직거래 건수 표기(대표 12/21) — 거래량 답의 기간 글을 첫날~말일로 바꾸고 이번 기간 건수에 직거래 건수를 붙임 */
    const v = A.r && A.r.value, VC = root.JDJ_VOL || (typeof require === 'function' ? (() => { try { return require('./volume-core.js'); } catch (e) { return null; } })() : null);
    if (A.card && v && VC && VC.span) {
      const dd = (ym, end) => { ym = String(ym || ''); const y = +ym.slice(0, 4), m = +ym.slice(4, 6); return `${y}년 ${m}월 ${end ? new Date(Date.UTC(y, m, 0)).getUTCDate() : 1}일`; };
      const rep = (x, f, to) => { const sp = VC.span(f, to); return sp && f && to ? String(x || '').split(sp).join(`${dd(f)} ~ ${dd(to, 1)}`) : x; };
      const ya = v.from ? VC.ymAdd(v.from, -12) : '', yb = v.to ? VC.ymAdd(v.to, -12) : '';
      const fix = x => rep(rep(x, v.from, v.to), ya, yb);
      A.card.head = fix(A.card.head); A.card.ex = fix(A.card.ex); if (A.card.asOf) A.card.asOf = fix(A.card.asOf).split(`${VC.ymKo(v.to)} 계약까지`).join(`${dd(v.to, 1)} 계약까지`);
      (A.card.nums || []).forEach((n, i) => { n.k = fix(n.k); n.s = fix(n.s); if (i === 0 && v.nDir && /건$/.test(String(n.v))) n.v = `${n.v}(직거래 ${VC.n0(v.nDir)}건 포함)`; if (/^1년 전 같은 때$/.test(n.k) && !n.s && ya) n.s = `${dd(ya)} ~ ${dd(yb, 1)}`; });
      const dir = x => v.nDir && x ? String(x).replace(/계약 ([\d,]+)건으로/, `계약 $1건(직거래 ${VC.n0(v.nDir)}건 포함)으로`) : x;
      A.card.ex = dir(A.card.ex);
      if (typeof A.say === 'string') A.say = dir(fix(A.say));   // 카드 위 말풍선 글도 같은 기간·표기
    }
    return Object.assign({ kind: 'region_volume' }, A, { kind: 'region_volume', rg: R.name || '', deal: 'sale' });
  }
  async function regionAnswer(R, deal, band, budget, E) {
    const codes = R.codes.slice() /* 시·도 질문도 구·군 전부(SSOT 12/26 구조 점검 — 앞 6곳만 계산해 '서울'·'경기' 값이 일부 구 값이던 것) */, w = DEAL_KO[deal], where = R.name || (E.sggName ? E.sggName(codes[0]) : '');
    const many = codes.length > 1;
    /* 자료 파일을 하나도 못 받았으면 '거래 없음(0건)'이 아니라 '불러오지 못함'(engine #239 대량 시험 12/10 — 수집·받기 실패를 0건처럼 말하지 않기, 서버 지시문 규칙 19와 같은 원칙) */
    const noFile = (files, k) => ({ kind: 'region_nodata', card: { head: `${where} 아파트 ${k} 자료를 지금 불러오지 못했어요`, ex: '거래가 없다는 뜻이 아니라 자료를 받지 못한 거예요. 잠시 뒤 다시 물어봐 주시거나 지도에서 확인해 주세요.', asOf: '' },
      links: [LK.map], next: '잠시 뒤 다시 물어봐 주세요.', quick: [] });
    if (deal === 'sale') {
      const files = await Promise.all(codes.map(g => (E.loadPrice ? E.loadPrice(g) : Promise.resolve(null)).catch(() => null)));
      if (!files.some(Boolean)) return noFile(files, '매매');
      { const TLp = TLOF(); if (TLp && TLp.preRecent && E.loadAux) await Promise.all(codes.map(g => TLp.preRecent(g, pth => Promise.resolve(E.loadAux(pth))).catch(() => null))); }   // 이번 달 신고 중 계약(최근 3개월 끝 날 = 공개 자료 마지막 계약일 — 거래 목록과 같게)
      const S = saleSummary(files.filter(Boolean), R.dong);
      const G1 = grpOfBand(band), h1 = S && G1 ? S.by.find(x => x.g === G1 && x.med) : null;
      if (!S || S.n < SPARSE_MIN) {   // 거래가 적은 지역(calc #488) — 숫자를 안 만들고 끝내지 않고 기간을 넓혀 실제 거래로 답함
        const SP = await sparseAnswer({ where, codes, files, deal, band, dong: R.dong, budget, E, n3: S ? S.n : 0, many });
        if (SP) return SP;
        if (!S || S.n < 3) return { kind: 'region_none', card: { head: `${where} 아파트 매매 거래가 공개 자료에 없어요`, ex: '국토교통부 공개 실거래에서 이 지역 아파트 매매 신고를 찾지 못했어요. 거래가 없다는 뜻이 아니라 신고·공개된 거래가 없다는 뜻이에요. 숫자를 짐작해서 드리지 않을게요.', asOf: SRC_S }, links: [LK.map], next: '단지 이름을 알려 주시면 그 단지 시세를 볼게요.' };
      }
      const G0 = grpOfBand(band), hi = G0 ? S.by.find(x => x.g === G0) : null;
      const nums = [{ k: hi && hi.med ? `${G0.t} 중간값` : '최근 3개월 중간값', v: wonR(hi && hi.med ? hi.med : S.med), s: `${dSpan(S.fromD, S.toD)} 계약 ${(hi && hi.med ? hi.n : S.n).toLocaleString('ko-KR')}건` }];
      if (S.chg != null) nums.push({ k: '직전 3개월보다', v: flowS(S.chg), s: `같은 단지·평형 ${S.nCmp}곳 비교` });
      nums.push({ k: hi && hi.med ? '모든 면적을 더한 최근 3개월 거래(위 면적대만의 건수 아님)' : '최근 3개월 거래', v: `${S.n.toLocaleString('ko-KR')}건`, s: `해제 신고 제외${S.nd ? ` · 직거래 ${S.nd.toLocaleString('ko-KR')}건 포함` : ' · 직거래 포함'}` });   // 직거래도 빼지 않음(대표 12/21)
      const ex2 = S.by.filter(x => x.n).map(x => [`${x.g.t}(${x.g.s})`, `${wonR(x.med)} · ${x.n}건${x.n < 5 ? '(표본 적음)' : ''}`]);
      return { kind: 'region_sale', card: { head: `${where} 아파트 ${h1 ? G1.t + ' ' : ''}매매는 최근 3개월 중간 ${wonR(h1 ? h1.med : S.med)}이에요`, nums, ex2, ex: `월별 거래 수: ${monS(S.mon)}${many ? ` · ${codes.length}개 구 합계` : ''}. 단지마다 차이가 커서 '중간값'(가운데 순서 거래)으로 보여 드려요.${S.mon[S.mon.length - 1].n < S.mon[S.mon.length - 2].n / 2 ? ' 마지막 달은 신고 기한(30일)이 남아 건수가 더 늘 수 있어요.' : ''}`, asOf: SRC_S + ` · ${dK(S.toD)} 계약까지` },
        links: [LK.map, LK.weekly], next: `${where} 전세 시세나 특정 단지도 볼까요?`, quick: [q(`${where} 아파트 전세 시세`, `${where} 전세`), q(`${where} 아파트 월세 시세`, '월세')] };
    }
    const files = await Promise.all(codes.map(g => (E.loadRent ? E.loadRent(g) : Promise.resolve(null)).catch(() => null)));
    if (!files.some(Boolean)) return noFile(files, w);
    const S = rentSummary(files.filter(Boolean), deal, R.dong);
    if (!S || S.n < SPARSE_MIN) {   // 거래가 적은 지역(calc #488)
      const SP = await sparseAnswer({ where, codes, files, deal, band, dong: R.dong, budget, E, n3: S ? S.n : 0, many });
      if (SP) return SP;
      if (!S || S.n < 3) return { kind: 'region_none', card: { head: `${where} 아파트 ${w} 계약이 공개 자료에 없어요`, ex: `국토교통부 공개 전월세 실거래에서 이 지역 아파트 ${w} 신고를 찾지 못했어요. 계약이 없다는 뜻이 아니라 신고·공개된 계약이 없다는 뜻이에요. 숫자를 짐작해서 드리지 않을게요.`, asOf: SRC_R }, links: [LK.map], next: '가까운 구나 단지 이름으로 다시 물어봐 주세요.' };
    }
    const G0 = grpOfBand(band), hi = G0 ? S.by.find(x => x.g === G0) : null;
    const RI = !R.dong && !many && E.rentIndex ? await E.rentIndex().catch(() => null) : null, gj = RI && RI.sgg && RI.sgg[codes[0]] && RI.sgg[codes[0]].jr;
    /* 전세가율 정의 하나로(10회차 c0-3 — 이 답은 엔진 색인 56%, region_lease 는 같은 건물 매매·전세 짝 58.7%): region_lease 와 같은 계산(asst-view leaseStats — 같은 건물·평형 짝, 최근 1년)을 먼저, 못 내면 예전 값 */
    let jrLs = null; if (!R.dong && !many && codes.length === 1) { try { const AV = root.JDJ_AVIEW || (typeof require === 'function' ? require('./asst-view.js') : null); const ls = AV && AV.leaseStats ? await AV.leaseStats('apt', { region: where }, E) : null; if (ls && ls.o && ls.o.ratio != null && !ls.empty) jrLs = { v: +ls.o.ratio / 100, rb: ls.o.rb, y: ls.o.ratioY || 1 }; } catch (e) { jrLs = null; } }
    const jr = jrLs ? jrLs.v : gj && gj[0] > 0 ? gj[0] : S.jr;
    let nums, head, ex2;
    if (deal === 'jeonse') {
      const v = hi && hi.dep ? hi.dep : S.dep;
      head = budget ? `${where}에서 아파트 전세로 들어가려면 ${G0 && hi && hi.dep ? G0.t + ' 기준 ' : ''}중간 ${wonR(v)} 정도예요` : `${where} 아파트 ${G0 && hi && hi.dep ? G0.t + ' ' : ''}전세는 최근 3개월 신규 계약 중간 ${wonR(v)}이에요`;
      nums = [{ k: G0 && hi && hi.dep ? `${G0.t} 전세 중간값(신규 계약)` : '전세 중간값(신규 계약)', v: wonR(v), s: `${dSpan(S.fromD, S.toD)} 신규 계약 ${(G0 && hi && hi.dep ? hi.n : S.n).toLocaleString('ko-KR')}건` }];
      /* 전세가율 정의·표본(독립 검증 5차 판정 MX-L1#4: 44.9%의 면적·짝 수·기간이 없어 단순 중간값 비율 55.0%와 구분이 안 되던 것) — 면적 구간 값이 아님 */
      if (jr) nums.push({ k: jrLs ? '전세가율(같은 건물 짝)' : '전세가율(같은 단지·평형 짝)', v: `${Math.round(jr * 1000) / 10}%`, s: jrLs ? `${jrLs.y === 3 ? '최근 3년' : '최근 1년'} 같은 건물·평형 매매·전세 짝 ${jrLs.rb}곳(지역 전세가율 도구와 같은 계산)` : gj && gj[0] > 0 ? '시·군·구 전체 · 같은 단지·같은 평형의 매매·전세 중간값 짝으로 낸 값(면적 구간별 아님) — 지역 매매·전세 중간값끼리 나눈 값과 다른 지표' : `단지·평형 ${(S.jrN || 0).toLocaleString('ko-KR')}곳의 전세가율 중간값(같은 평형 매매·전세 짝, 면적 구간별 아님) — 지역 매매·전세 중간값끼리 나눈 값과 다른 지표` });
      if (S.chg != null) nums.push({ k: '직전 3개월보다', v: flowS(S.chg), s: `같은 단지·평형 ${S.nCmp}곳 비교` });
      nums.push({ k: '최근 3개월 신규 계약', v: `${S.n.toLocaleString('ko-KR')}건`, s: `대표값은 신규 계약 기준 · 갱신 포함 ${(S.nAll || S.n).toLocaleString('ko-KR')}건${S.depAll != null && deal === 'jeonse' ? `(갱신 포함 전세 중간값 ${wonR(S.depAll)} — 참고)` : ''}` });
      ex2 = S.by.filter(x => x.n).map(x => [`${x.g.t}(${x.g.s})`, `${wonR(x.dep)} · ${x.n}건${x.n < 5 ? '(표본 적음)' : ''}`]);
    } else {
      const group = hi && hi.n ? hi : null;
      const stats = group || S;
      const scope = group ? G0.t : '전체';
      head = `${where} 아파트 ${group ? scope + ' ' : ''}월세는 최근 3개월 중간 보증금 ${wonR(stats.dep)}에 월 ${Math.round(stats.mo)}만 원이에요`;
      nums = [{ k: '보증금 중간값', v: wonR(stats.dep), s: `계약 ${stats.n}건` }, { k: '월세 중간값', v: `${Math.round(stats.mo)}만 원`, s: scope }];
      ex2 = S.by.filter(x => x.n).map(x => [`${x.g.t}(${x.g.s})`, `보증금 ${wonR(x.dep)} · 월 ${Math.round(x.mo)}만 원 · ${x.n}건`]);
    }
    const tail = budget && deal === 'jeonse' ? ' 전세대출을 쓰면 직접 준비할 돈은 이보다 적어요 — 소득·보증기관에 따라 한도가 달라 [전세대출·주담대 한도 계산]에서 확인해 보세요.' : '';
    return { kind: 'region_' + deal, card: { head, nums, ex2, ex: `월별 계약 수: ${monS(S.mon)}${many ? ` · ${codes.length}개 구 합계` : ''}. 단지마다 차이가 커서 중간값으로 보여 드려요.${tail}`, asOf: SRC_R + ` · ${dK(S.toD)} 계약까지` },
      links: budget ? [LK.loan, LK.jeonse, LK.safe] : [LK.jeonse, LK.safe], next: deal === 'jeonse' ? '면적이나 단지를 알려 주시면 더 좁혀 볼게요.' : '전세와 월세 중 어느 쪽이 나을지도 계산해 볼까요?',
      quick: deal === 'jeonse' ? [q(`${where} 84㎡ 전세 시세`, '84㎡ 전세'), q(`${where} 아파트 매매 시세`, '매매 시세')] : [q('전세 5억 월세 1억에 150 비교', '전세·월세 비교'), q(`${where} 아파트 전세 시세`, '전세 시세')] };
  }
  /* ---------- ④-2 거래가 적은 지역(calc #488, 운영 12/21 17:40 '영양군 아파트 시세'가 "최근 3개월 2건뿐 — 숫자를 만들지 않았어요"로 끝나던 것)
     대표 지시: 전국 어디든 실제 자료로 답한다. 최근 3개월 거래가 SPARSE_MIN 건 미만이면 3개월 → 6개월 → 1년 → 3년으로 넓혀 처음으로 SPARSE_MIN 건이 되는
     기간의 중간값·전용 3.3㎡당 중간값을 보이고, 기간은 실제 계약일로 밝힘. 실제 최근 거래 5건(단지·면적·층·금액·계약일·직거래)과 기간별 건수 표,
     [최근 거래 더 보기](공용 trades/)를 함께. 거래 줄·중간값·표는 공용 assets/trade-list.js(직거래 포함 — 대표 12/21 '모든 거래 그대로') 함수 그대로. ---------- */
  const SPARSE_MIN = 10;
  const WINS = [[3, '최근 3개월'], [6, '최근 6개월'], [12, '최근 1년']];
  const TLOF = () => root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null);
  const ro = lab => /월$/.test(lab) ? lab + '로' : lab + '으로';
  async function sparseAnswer(o) {
    const { where, codes, files, deal, band, dong, budget, E, n3, many } = o;
    const TL = (E.tlist ? await Promise.resolve(E.tlist()).catch(() => null) : null) || TLOF();
    if (!TL || !TL.rowsOf) return null;
    const kind = deal === 'sale' ? 'apt' : 'rent', w = DEAL_KO[deal], SRC = deal === 'sale' ? SRC_S : SRC_R;
    if (deal === 'sale' && E.preSupply) await Promise.all(codes.map(g => Promise.resolve(E.preSupply(g)).catch(() => null)));   // 평형(공급면적) — 없으면 '평형 확인 중'
    let all = [];
    files.forEach(F => { if (F) all = all.concat(TL.rowsOf(kind, F)); });
    all = all.filter(r => (!dong || r.dong === dong) && (deal === 'sale' ? r.amt > 0 && !r.share : deal === 'jeonse' ? r.mon === 0 && r.dep > 0 : r.mon > 0 && r.dep != null));
    if (!all.length) return null;
    all.sort((a, b) => b.date.localeCompare(a.date) || (b.amt || b.dep || 0) - (a.amt || a.dep || 0));
    const G = grpOfBand(band), gRows = G ? all.filter(r => r.area > G.lo && r.area <= G.hi) : all;
    const base = gRows.length ? gRows : all, gMiss = !!G && !gRows.length;
    /* 기준일 = 공개 자료가 담은 마지막 날(전월세 파일 last, 매매 파일 hist.to 달의 말일) — 이 지역 마지막 거래일이 아님(몇 달 전 거래를 '최근 3개월'로 세지 않게) */
    const mEnd = ym => { ym = String(ym || ''); if (!/^\d{6}$/.test(ym)) return ''; return ym + String(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(4, 6), 0)).getUTCDate()).padStart(2, '0'); };
    const cut = files.map(F => F && (/^\d{8}$/.test(String(F.last || '')) ? String(F.last) : F.hist ? mEnd(F.hist.to) : '')).filter(Boolean).sort().pop() || '';
    const to = cut && cut > all[0].date ? cut : all[0].date;
    const n3r = base0 => base0.filter(r => r.date >= TL.periodFrom(to, 3) && r.date <= to).length;
    /* 대표 12/21 21:30: 시세(중간값)는 최근 1년 안 거래로만. 1년 안 5건 이상 → 중간값, 1~4건 → 실제 거래 N건(사례), 0건 → 최근 2년 실제 거래(사례), 그것도 없으면 가장 최근 거래(사례). 3년 넓힘 없음 */
    let pick = null;
    for (const [mo, lab] of WINS) { if (mo > 12) continue; const fr = TL.periodFrom(to, mo), R = base.filter(r => r.date >= fr && r.date <= to); if (R.length >= SPARSE_MIN || (mo === 12 && R.length)) { pick = { mo, lab, fr, R, mode: R.length >= 5 ? 'med' : 'few' }; break; } }
    if (!pick) { const fr = TL.periodFrom(to, 24), R = base.filter(r => r.date >= fr && r.date <= to); pick = R.length ? { mo: 24, lab: '최근 2년', fr, R, mode: 'case' } : { mo: 0, lab: '가장 최근', fr: base[Math.min(base.length, 5) - 1].date, R: base.slice(0, 5), mode: 'case' }; }
    const n3x = n3r(base);
    const s = TL.summary(kind, pick.R), n = pick.R.length, nd = pick.R.filter(r => r.direct === 1).length;
    const per = `${TL.dateLong(pick.fr)} ~ ${TL.dateLong(to)} 계약`, cntS = `${n.toLocaleString('ko-KR')}건${nd ? `(직거래 ${nd}건 포함)` : ''}`;
    const scope = G && !gMiss ? G.t + ' ' : '';
    const few = n < 30 || pick.mo >= 12;
    const dg = r => String(r.dong || '').split(' ').pop();
    const lineOf = r => [`${TL.dateKo(r.date)} · ${dg(r)} ${r.name || ''} · 전용 ${r.area}㎡${r.floor != null && r.floor !== '' ? ` · ${r.floor}층` : ''}${r.direct === 1 ? ' · 직거래' : ''}${r.renew ? ' · 갱신' : ''}`.replace(/\s+/g, ' '),
      deal === 'sale' ? won(r.amt) : deal === 'jeonse' ? `전세 ${won(r.dep)}` : `보증금 ${won(r.dep)} · 월 ${(+r.mon || 0).toLocaleString('ko-KR')}만 원`];
    const latest = base.slice(0, 5);
    let head, nums;
    if (deal === 'sale') {
      head = `${where} 아파트 ${scope}매매는 ${pick.lab} 거래 중간값 ${won(s.med)}이에요`;
      nums = [{ k: `${pick.lab} 중간값`, v: won(s.med), s: `${TL.dateKo(pick.fr)}~${TL.dateKo(to)} 계약 ${cntS}` }];
      if (s.umed) nums.push({ k: '전용 3.3㎡당 중간값', v: won(s.umed), s: '거래가 × 3.305785 ÷ 전용면적' });
      if (s.smed) nums.push({ k: '평형(공급) 기준 3.3㎡당', v: won(s.smed), s: `공급면적 확인 ${s.sn}건` });
    } else if (deal === 'jeonse') {
      head = budget ? `${where}에서 아파트 ${scope}전세로 들어가려면 ${pick.lab} 계약 중간값 ${wonR(s.jmed)} 정도예요` : `${where} 아파트 ${scope}전세는 ${pick.lab} 계약 중간값 ${wonR(s.jmed)}이에요`;
      nums = [{ k: `${pick.lab} 전세 중간값`, v: wonR(s.jmed), s: `${TL.dateKo(pick.fr)}~${TL.dateKo(to)} 계약 ${cntS}` }];
      const u = med2(pick.R.map(r => r.area > 0 ? r.dep * 3.305785 / r.area : 0)); if (u) nums.push({ k: '전용 3.3㎡당 전세 중간값', v: won(u), s: '보증금 × 3.305785 ÷ 전용면적' });
    } else {
      head = `${where} 아파트 ${scope}월세는 ${pick.lab} 계약 중간값 보증금 ${wonR(s.wdep)}에 월 ${Math.round(s.wmon || 0)}만 원이에요`;
      nums = [{ k: '보증금 중간값', v: wonR(s.wdep), s: `${TL.dateKo(pick.fr)}~${TL.dateKo(to)} 계약 ${cntS}` }, { k: '월세 중간값', v: `${Math.round(s.wmon || 0)}만 원`, s: pick.lab }];
    }
    if (pick.mode !== 'med') {   // 사례 중심: '시세·중간값'이라 하지 않고 실제 거래 그대로
      const t0 = pick.R[0], v0 = lineOf(t0)[1], dw = deal === 'sale' ? '거래' : '계약';
      head = pick.mode === 'few' ? `${where} 아파트 ${scope}${w} ${dw}는 최근 1년 실제 ${n}건이에요 — 가장 최근 ${TL.dateLong(t0.date)} ${v0}`
        : `${where} 아파트 ${scope}${w}는 최근 1년 ${dw}가 없어 실제 ${dw} 사례로 보여 드려요 — 가장 최근 ${TL.dateLong(t0.date)} ${v0}`;
      head = head.replace('계약는', '계약은').replace('계약가', '계약이');
      nums = [{ k: `가장 최근 ${dw}`, v: v0, s: lineOf(t0)[0] }, { k: `${pick.mode === 'few' ? '최근 1년' : pick.lab} ${dw}`, v: cntS, s: per }];
    }
    nums.push({ k: '최근 3개월 거래', v: `${(n3x || 0).toLocaleString('ko-KR')}건`, s: deal === 'sale' ? '해제 신고 제외' : '신규·갱신 포함' });
    const dw2 = deal === 'sale' ? '거래' : '계약';
    const wid = pick.mode === 'case' ? (pick.mo === 24 ? `최근 1년 ${dw2}가 없어 최근 2년 실제 ${dw2}를 그대로 보여 드려요(시세가 아니라 사례예요). ` : `최근 2년에도 ${dw2}가 없어 가장 최근 실제 ${dw2}를 날짜와 함께 보여 드려요(시세가 아니라 사례예요). `).replace(/계약가/g, '계약이').replace(/계약를/g, '계약을').replace(/거래를/g, '거래를')
      : pick.mode === 'few' ? `최근 1년 실제 ${dw2}가 ${n}건뿐이라 중간값 대신 실제 ${dw2}를 그대로 보여 드려요. `.replace('계약가', '계약이').replace('계약를', '계약을')
      : pick.mo === 3 ? '' : `최근 3개월 ${deal === 'sale' ? '거래가' : '계약이'} ${n3x ? n3x + '건뿐이라' : '없어서'} 기간을 ${ro(pick.lab)} 넓혀 셌어요. `;
    const ex = `${wid}${per} · ${cntS}${pick.mode === 'med' ? ' 기준 중간값이에요' : '이에요'}${gMiss ? `(${G.t} 거래가 없어 전체 면적으로 셌어요)` : ''}.${pick.mode !== 'med' ? ' ' : ' '}${pick.mode !== 'med' ? '' : few ? `거래가 적어 단지·면적·층에 따라 값이 크게 달라질 수 있으니 아래 실제 최근 ${deal === 'sale' ? '거래를' : '계약을'} 함께 보세요.` : '단지마다 차이가 커서 가운데 순서 값(중간값)으로 보여 드려요.'}${deal === 'sale' ? (pick.mode === 'med' ? ' ' : '') + '직거래도 빼지 않고 넣었어요.' : ''}${budget && deal === 'jeonse' && pick.mode === 'med' ? ' 전세대출을 쓰면 직접 준비할 돈은 이보다 적어요.' : ''}`;
    /* 기간별 건수 표(공용 statsTable: 1개월·3개월·6개월·1년 — 1개월 펼침, 나머지 [다른 기간 보기]) */
    let trades = [];
    if (TL.statsTable) {
      const st = TL.statsTable(kind, base, { g: codes[0], gu: many ? '' : where, dong: dong || '', to });
      if (st && Array.isArray(st.rows) && st.rows.length) { /* 공용 표가 이미 1개월·3개월·6개월·1년 순(대표 12/24 22:17 — 1개월만 펼침, 나머지 접기) */ if (scope) st.cap = st.cap.replace(/ 기간별/, ` ${scope.trim()} 기간별`); trades.push(st); }
    }
    /* 실제 최근 거래 5건 표(공용 table — 다른 답과 같은 칸: 계약일·단지·평형/전용·층·금액·직거래). 화면 목록(ex2)은 4줄까지라 5건은 이 표로 */
    if (TL.table) { const tb = TL.table(kind, base, { g: codes[0], gu: many ? '' : where, dong: dong || '', from: base[Math.min(base.length, 5) - 1].date, to }); if (tb && tb.rows && tb.rows.length) { tb.href = ''; if (scope) tb.cap = tb.cap.replace(/ 최근 계약/, ` ${scope.trim()} 최근 계약`); trades.push(tb); } }
    const more = !many && TL.href ? TL.href(kind, { g: codes[0], gu: where, dong: dong || '', from: pick.fr, to }) : '';
    const links = (more ? [{ t: `최근 거래 더 보기 (${n.toLocaleString('ko-KR')}건)`, href: more }] : []).concat(deal === 'sale' ? [LK.map] : [LK.jeonse, LK.map]);
    const lines = trades.length ? trades[0].rows.map(r => r.filter(x => x && x !== '-' && x !== '평형 확인 중').map(x => String(x).replace(/\n/g, ' ')).join(' · ')) : [];   // AI 켜진 경로(market_lookup)용 기간별 건수 — 화면 카드에는 표로
    return { kind: 'region_' + deal, sparse: { mo: pick.mo, n, nd, from: pick.fr, to, n3: n3x },
      card: { head, nums, ex2: trades.length > 1 ? undefined : latest.map(lineOf), rows: latest.map(lineOf), ex, lines, trades, asOf: `${SRC} · ${TL.dateLong(to)} 계약까지` },
      links, next: few ? '단지 이름을 알려 주시면 그 단지 거래만 따로 볼게요.' : '면적이나 단지를 알려 주시면 더 좁혀 볼게요.',
      quick: deal === 'sale' ? [q(`${where} 아파트 전세 시세`, `${where} 전세`)] : [q(`${where} 아파트 매매 시세`, '매매 시세')] };
  }
  const med2 = a => { const x = a.filter(v => v > 0).sort((p, r) => p - r), k = x.length; return k ? (k % 2 ? x[(k - 1) / 2] : (x[k / 2 - 1] + x[k / 2]) / 2) : 0; };
  /** 단지 전월세 — 면적대별 최근 시세·최근 계약 3건·전세가율 */
  async function danjiRent(d, deal, band, E) {
    const F = E.loadRentDj ? await E.loadRentDj(d.code, d.dong, d.apt).catch(() => null) : E.loadRent ? await E.loadRent(d.code).catch(() => null) : null;   // 단지 조각(작은 파일) 먼저
    const us = ((F && F.units) || []).filter(u => u[0] === d.dong && u[1] === d.apt);
    const w = DEAL_KO[deal];
    if (!us.length) return { kind: 'danji_' + deal + '_none', card: { head: `${d.apt} ${w} 계약 자료를 찾지 못했어요`, ex: '전월세 신고가 적거나 자료를 불러오지 못했을 수 있어요. 확인 안 된 숫자는 지어내지 않을게요.', asOf: SRC_R }, links: [LK.map], next: '매매 시세를 먼저 볼까요?', quick: [q(`${d.apt} 시세`, '매매 시세')] };
    const bnum = b => parseInt(String(b), 10) || 0;
    const rows = us.map(u => {
      const tr = (Array.isArray(u[10]) ? u[10] : []).filter(r => r && r[3] > 0 && (deal === 'wolse' ? r[4] > 0 : !(r[4] > 0)));
      const last = tr.length ? Math.max(...tr.map(r => mIdx(r[0]))) : 0, rec = tr.filter(r => mIdx(r[0]) > last - 6);
      let now = null; if (deal === 'jeonse' && Array.isArray(u[7])) { for (let i = u[7].length - 1; i >= 1; i--) if (u[7][i] > 0) { now = u[7][i]; break; } }
      const x = u[11] || {};
      return { b: u[2], bn: bnum(u[2]), n: tr.length, rec, now: now || median(rec.map(r => r[3])), mo: median(rec.map(r => r[4])), jr: x.jr && x.jr.r > 0 ? x.jr.r : null, tr };
    }).filter(r => r.n).sort((a, b) => a.bn - b.bn);
    if (!rows.length) return { kind: 'danji_' + deal + '_none', card: { head: `${J(d.apt, '은', '는')} 최근 ${w} 계약 신고가 없어요`, ex: deal === 'wolse' ? '월세 계약이 없어 전세 시세로 대신 볼 수 있어요.' : '전세 계약이 없어 월세 시세로 대신 볼 수 있어요.', asOf: SRC_R }, links: [LK.map], next: '다른 쪽으로 볼까요?', quick: [q(`${d.apt} ${deal === 'wolse' ? '전세' : '월세'} 시세`, deal === 'wolse' ? '전세' : '월세')] };
    const main = (band && rows.find(r => Math.abs(r.bn - band) <= 6)) || rows.find(r => r.bn >= 80 && r.bn <= 90) || rows.slice().sort((a, b) => b.n - a.n)[0];
    const recent = main.tr.slice().sort((a, b) => b[0] - a[0]).slice(0, 3);
    if (deal === 'jeonse') {
      const nums = [{ k: `${main.b} 전세 시세`, v: wonR(main.now), s: '최근 3개월 계약 중간값' }];
      if (main.jr) nums.push({ k: '전세가율', v: `${Math.round(main.jr * 1000) / 10}%`, s: '같은 평형 매매가 대비' });
      nums.push({ k: '최근 계약', v: recent.length ? `${dateS(recent[0][0])} ${wonR(recent[0][3])}` : '-', s: recent.length ? `${recent[0][2]}층 · ${recent[0][5] === 1 ? '갱신' : '신규'}` : '' });
      const ex2 = rows.filter(r => r !== main).slice(0, 2).map(r => [`${r.b} 전세`, `${wonR(r.now)}${r.jr ? ` · 전세가율 ${Math.round(r.jr * 1000) / 10}%` : ''}`])
        .concat(recent.slice(1).map(r => [`${dateS(r[0])} ${main.b} ${r[2]}층`, `${wonR(r[3])}${r[5] === 1 ? ' (갱신)' : ''}`])).slice(0, 4);
      return { kind: 'danji_jeonse', dj: { code: d.code, dong: d.dong, apt: d.apt, band: main.b }, card: { head: `${d.apt} ${main.b} 전세는 최근 ${wonR(main.now)} 수준이에요`, nums, ex2, ex: `매매가가 아니라 전세 계약(월세 없는 것)만 모은 값이에요. 갱신 계약은 시세보다 낮게 이어질 수 있어요.${rows.length > 1 ? ` 면적대 ${rows.length}개 중 ${main.b} 기준.` : ''}`, asOf: SRC_R + (recent.length ? ` · ${String(recent[0][0]).slice(0, 4)}년 ${+String(recent[0][0]).slice(4, 6)}월 계약까지` : '') },
        links: [LK.safe, LK.jeonse], next: '다른 평형이나 월세도 볼까요?', quick: rows.filter(r => r !== main).slice(0, 1).map(r => q(`${d.apt} ${r.b.replace('대', '')} 전세`, `${r.b} 전세`)).concat([q(`${d.apt} 월세 시세`, '월세'), q(`${d.apt} 시세`, '매매 시세')]) };
    }
    const nums = [{ k: `${main.b} 보증금`, v: wonR(median(main.rec.map(r => r[3])) || main.now), s: '최근 6개월 월세 계약 중간값' }, { k: '월세', v: `${Math.round(main.mo || 0)}만 원`, s: `계약 ${main.rec.length}건` }];
    nums.push({ k: '최근 계약', v: recent.length ? `${wonR(recent[0][3])} / ${recent[0][4]}만` : '-', s: recent.length ? `${dateS(recent[0][0])} · ${recent[0][2]}층` : '' });
    const ex2 = recent.slice(1).map(r => [`${dateS(r[0])} ${main.b} ${r[2]}층`, `보증금 ${wonR(r[3])} · 월 ${r[4]}만 원`]).concat(rows.filter(r => r !== main).slice(0, 2).map(r => [`${r.b} 월세`, `보증금 ${wonR(median(r.rec.map(x => x[3])) || r.now)} · 월 ${Math.round(r.mo || 0)}만 원`])).slice(0, 4);
    return { kind: 'danji_wolse', dj: { code: d.code, dong: d.dong, apt: d.apt, band: main.b }, card: { head: `${d.apt} ${main.b} 월세는 보증금 ${wonR(median(main.rec.map(r => r[3])) || main.now)}에 월 ${Math.round(main.mo || 0)}만 원 안팎이에요`, nums, ex2, ex: '보증금이 클수록 월세는 낮아져요. 같은 평형 월세 계약만 모은 값이에요.', asOf: SRC_R + (recent.length ? ` · ${String(recent[0][0]).slice(0, 4)}년 ${+String(recent[0][0]).slice(4, 6)}월 계약까지` : '') },
      links: [LK.jeonse], next: '전세와 비교해 볼까요?', quick: [q(`${d.apt} 전세 시세`, '전세 시세'), q('전세 5억 월세 1억에 150 비교', '전세·월세 비교')] };
  }

  /* 기간 명시 계약 조회: 월별 중간값으로 대체하지 않는다. KST 월요일~오늘, 최근 7일=오늘 포함. */
  function periodOf(text, today) {
    const t=String(text||''), m=/이번\s*주|지난\s*주|최근\s*7\s*일|오늘|어제|이번\s*달|지난\s*달/.exec(t);
    /* 작년·올해·지난 분기·작년 상반기·2025년 3월도 같은 곳(trade-list calKey·calRange — 오늘 기준)에서 */
    if(!m && /^\d{4}-\d{2}-\d{2}$/.test(today||'')){const TL=TLOF(),k=TL&&TL.calKey?TL.calKey(t):'',C=k?TL.calRange(k,today):null,iso=x=>x.slice(0,4)+'-'+x.slice(4,6)+'-'+x.slice(6);return C?{from:iso(C.from),to:iso(C.to),label:C.label}:null;}
    if(!m || !/^\d{4}-\d{2}-\d{2}$/.test(today||'')) return null;
    const now=new Date(today+'T00:00:00Z'); if(!Number.isFinite(+now)) return null;
    const day=(d,n)=>new Date(+d+n*86400000), fmt=d=>d.toISOString().slice(0,10);
    let a=now,b=now, label=m[0].replace(/\s/g,'');
    if(label==='이번주'||label==='지난주'){a=day(now,-((now.getUTCDay()+6)%7));if(label==='지난주'){b=day(a,-1);a=day(a,-7);}}
    else if(label==='최근7일')a=day(now,-6);
    else if(label==='어제')a=b=day(now,-1);
    else if(label==='이번달')a=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1));
    else if(label==='지난달'){b=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),0));a=new Date(Date.UTC(b.getUTCFullYear(),b.getUTCMonth(),1));}
    return {from:fmt(a),to:fmt(b),label};
  }
  function periodRows(file,d,deal,area,p){
    const out=[], rent=deal!=='sale', units=file&&file.units;
    if(!Array.isArray(units)) return null;
    const us=units.filter(u=>rent ? u[0]===d.dong&&u[1]===d.apt : String(u[0])===String(d.code)&&u[1]===d.dong&&u[2]===d.apt&&(!d.jibun||String(u[8])===String(d.jibun)));
    if(!us.length || !us.some(u=>Array.isArray(u[rent?10:11]))) return null;
    for(const u of us)for(const r of (Array.isArray(u[rent?10:11])?u[rent?10:11]:[])){
      if(!r||!(r[1]>0)||!(r[3]>0)||(area&&Math.abs(r[1]-area)>2))continue;
      if(rent&&(deal==='wolse'?!(r[4]>0):r[4]>0))continue;
      const s=String(r[0]);if(!/^\d{8}$/.test(s)||s.slice(6)==='00')continue;
      const date=s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6);
      out.push({date,area:r[1],floor:r[2],amt:r[3],monthly:rent?r[4]||0:0,type:rent?'':r[4]===1?'직거래':r[4]===0?'중개':''});
    }
    out.sort((a,b)=>b.date.localeCompare(a.date)||b.amt-a.amt);
    /* 이 파일이 담은 기간(첫 달 · 가장 늦은 계약일) — 밖을 물으면 0건이 아니라 '자료가 없는 기간' */
    let lo=rent?'':String((file.months||[])[0]||''),hi='';for(const u of units)for(const r of (Array.isArray(u[rent?10:11])?u[rent?10:11]:[])){const s=String(r&&r[0]);if(!/^\d{8}$/.test(s))continue;if(s>hi)hi=s;if((rent||!lo)&&(!lo||s.slice(0,6)<lo))lo=s.slice(0,6);}
    const iso=x=>x.slice(0,4)+'-'+x.slice(4,6)+'-'+(x.slice(6)||'01');
    return {rows:out.filter(x=>x.date>=p.from&&x.date<=p.to),latest:out.find(x=>x.date<p.from)||null,since:/^\d{6}$/.test(lo)?iso(lo):'',until:hi?iso(hi):''};
  }
  async function periodAnswer(text,E,today,subject,range0){
    if(E.tlist)await Promise.resolve(E.tlist()).catch(()=>null);
    const t=String(text||'').trim(), it=intent(t), explicit=periodOf(t,today);
    const short=/^(?:그럼\s*|그러면\s*|옆\s*단지\s*|인근\s*단지\s*)?([가-힣A-Za-z0-9·\s]{2,22}?)(?:은|는|도)\s*[?？]$/.exec(t);
    const inherited=!explicit&&subject&&subject.period&&short&&!it.other&&!/^(전세|월세|매매|가격|시세|얼마|거래|대출)/.test(short[1])?subject.period:null;
    const p=range0||explicit||inherited;
    if(!p||it.other||(!inherited&&!/실거래|거래|계약|얼마에\s*(?:팔|됐|되|거래)|시세|가격/.test(t)))return null;
    const deal=it.deal||(inherited&&subject.deal)||'sale', w=DEAL_KO[deal], area=bandOf(t)||null;
    const name=inherited?short[1].trim():t.replace(/이번\s*주|지난\s*주|최근\s*7\s*일|오늘|어제|이번\s*달|지난\s*달/g,' ').replace(/(재작년|작년|지난\s*해(?!운대|남)|올해|금년|20\d\d\s*년|올(?=\s*(?:상반기|하반기)))(?:\s*도)?|(?:이번|지난|직전)\s*(?:분기|반기)|[상하]반기|[1-4]\s*분기|(?<!\d)\d{1,2}\s*월(?:\s*(?:부터|~)\s*\d{1,2}\s*월)?(?:\s*까지)?/g,' ').replace(/\s+/g,' ').trim();
    let d=null;try{d=E.findDanji?await E.findDanji(name):null;}catch(e){}
    const ask=(x)=>({ask:{t:x,quick:[]},period:p,deal});
    if(!d||!d.code||!d.apt){
      if(d&&d.cands&&d.cands.length)return {ask:{t:'같은 이름의 단지가 여러 곳이에요. 어느 단지인가요?',quick:d.cands.slice(0,4).map(c=>q(c.dong+' '+c.apt+' '+p.label+' '+w+' 실거래',c.dong+' '+c.apt))},period:p,deal};
      return ask(p.from+'~'+p.to+' '+w+' 거래를 보려면 정확한 아파트 단지 이름을 알려 주세요.');
    }
    if(d.loose)return ask('입력하신 이름과 비슷한 '+d.apt+' 단지를 찾았어요. 이 단지가 맞다면 단지 이름과 기간을 다시 알려 주세요.');
    let file=null;try{file=deal==='sale'?await E.loadPrice(d.code):await E.loadRent(d.code);}catch(e){}
    const result=periodRows(file,d,deal,area,p), range=p.from+'~'+p.to, title=d.apt+' '+(area?area+'㎡ 안팎 ':'')+w;
    const item=x=>x.date+' · '+x.area+'㎡ · '+x.floor+'층'+(x.type?' · '+x.type:'');
    const value=x=>deal==='wolse'?'보증금 '+won(x.amt)+' / 월 '+won(x.monthly):won(x.amt);
    const koD=x=>+x.slice(0,4)+'년 '+ +x.slice(5,7)+'월'+(x.slice(8)==='01'?'':' '+ +x.slice(8)+'일');
    const before=!!(result&&result.since&&p.to<result.since), after=!!(result&&result.until&&p.from>result.until), part=!!(result&&!before&&result.since&&p.from<result.since);
    const ex='계약일 기준 집예보 공개 집계 자료예요. 최근 신고 지연이나 갱신 지연으로 추가 거래가 나타날 수 있어요.';
    const card=before?{head:title+' '+p.label+' 거래 자료가 없는 기간이에요',asOf:range,ex:'이 화면의 단지별 거래 자료는 '+koD(result.since)+' 계약부터 있어요. 그 앞은 확인하지 못한 것이지 거래 0건이 아니에요.'}
      :after?{head:title+' '+p.label+' 거래는 아직 확인할 수 없어요',asOf:range,ex:'이 지역 공개 자료에 들어온 가장 늦은 계약일이 '+koD(result.until).replace(/월$/,'월 1일')+'이에요. 계약 뒤 30일 안에 신고하므로 새 거래는 나중에 나타나요. 거래 0건이라는 뜻이 아니에요.'}
      :result?{head:title+' '+p.label+' 확인 거래 '+result.rows.length+'건',asOf:range+' · '+(deal==='sale'?SRC_S:SRC_R),ex:result.rows.length?ex:'이 기간에 공개 자료에서 확인된 거래가 없어요. 실제 거래가 없다는 뜻은 아니에요. '+ex,ex2:result.rows.slice(0,4).map(x=>[item(x),value(x)])}:{head:title+' '+p.label+' 거래 자료 미확인',asOf:range,ex:'해당 단지의 개별 계약 자료를 불러오지 못했어요. 거래 0건으로 판단하지 않았어요.'};
    if(part)card.ex='자료가 '+koD(result.since)+' 계약부터 있어 그 앞은 세지 못했어요. '+card.ex;
    if(result&&result.rows.length>4)card.ex+=' 최신 4건만 표시했어요.';
    if(result&&!before&&!result.rows.length&&result.latest)card.ex2=[['기간 이전 가장 최근 확인 거래 · '+item(result.latest),value(result.latest)]];
    const url='mine/?sd='+encodeURIComponent(d.sd||'')+'&d='+encodeURIComponent([d.code,d.dong,d.jibun||'',d.apt].join('|'));
    return {card,links:d.sd?[{t:'단지 실거래 자세히 보기',href:url}]:[LK.map],dj:d,period:p,deal};
  }

  /** 단지나 기간을 여럿 말한 기간 질문('잠실엘스랑 리센츠 작년 실거래'·'은마 작년과 재작년 실거래') → 단지 × 기간마다 periodAnswer 하나씩(말한 것을 말없이 빼지 않음).
      found = ask-core parse 결과({segs, more}). 단지·기간이 하나뿐이면 null — periodAnswer 가 그대로 답함 */
  async function periodMany(text,E,today,found){
    if(E.tlist)await Promise.resolve(E.tlist()).catch(()=>null);
    const p0=periodOf(text,today); if(!p0)return null;
    const TL=TLOF(), iso=x=>x.slice(0,4)+'-'+x.slice(4,6)+'-'+x.slice(6), A=TL&&TL.calAll?TL.calAll(text,today):[];
    const S=((found&&found.segs)||[]).filter(x=>x.pick||(x.cands||[]).length), R=A.length>1?A.map(c=>({from:iso(c.from),to:iso(c.to),label:c.label})):[p0];
    if(!S.length||(S.length<2&&R.length<2&&!(found&&found.more)))return null;
    const list=[];
    for(const s of S){ const d=s.pick?{sd:s.pick.sd,code:s.pick.code,dong:s.pick.dong,jibun:s.pick.jibun,apt:s.pick.apt}:{cands:s.cands.slice(0,4).map(c=>({code:c.code,dong:c.dong,apt:c.apt}))};
      for(const p of (d.cands?R.slice(0,1):R.slice(0,4))){ const a=await periodAnswer(text,Object.assign({},E,{findDanji:async()=>d}),today,null,p); if(!a)return null; if(a.ask&&d.cands)a.ask.t="'"+s.q+"'은(는) 같은 이름의 단지가 여러 곳이에요. 어느 단지인가요?"; list.push(a); } }
    const cut=[]; if(found&&found.more)cut.push('단지는 한 번에 '+S.length+'곳까지 보여 드려요. 나머지는 이름을 따로 적어 주세요.'); if(R.length>4)cut.push('기간은 한 번에 4개까지 보여 드려요.');
    return {list,note:cut.join(' ')};
  }
  const API = { periodMany, intent, generic, regionFind, saleSummary, rentSummary, answer, bandOf, won, GENERIC, periodOf, periodRows, periodAnswer, sparseAnswer, SPARSE_MIN };
  if (typeof module === 'object' && module.exports) module.exports = API;
  root.JDJ_AMKT = API;
})(typeof window !== 'undefined' ? window : globalThis);
