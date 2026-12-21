/* 내 비서 대화 문맥·관심사·다음 행동(engine #239 — 대표 2026-12-09 15:38 'AI 비서톡의 정확성, 응답 속도, 사용자별 관심사 분석, 자연스러운 연속 상담, 능동적인 해결책 제시를 최우선').
   역할(00-PRIORITIES 1-6): 이 파일은 Claude 담당 '연결·계산' 부분 — 문장·단추 글(LABELS)은 ChatGPT 가 다듬는 자리(로직을 건드리지 않고 LABELS 만 바꾸면 됨).
     ① subject(log) — 방금 대화의 대상(단지·지역·거래 종류·면적·시세). 대화 줄의 비서 답에 붙은 cx(이 파일이 정한 모양)·dj 에서 읽음
     ② follow(t, log) — 대상 없이 짧게 이어 묻는 말을 완전한 질문으로: '그럼 전세는?'→'잠실엘스 84㎡ 전세 시세', '59는?'→'래미안대치팰리스 59㎡ 시세',
        '강남구는?'(지역 시세 뒤)→'강남구 아파트 전세 시세', '대출 얼마나 나와?'(단지 시세 뒤)→'32억 아파트 대출 얼마나 나와?', '옆 단지랑 비교해줘'→{act:'near'}
     ③ nearRows(units, dj) — 옆 단지 후보(같은 동·같은 면적대, 거래 많은 순 — 공개 실거래 자료 price/{구}.json 그대로)
     ④ nextActs(cx) — 답 끝에 붙이는 다음 행동 1~3개(실제 화면 링크 + 바로 물어보기 단추)
     ⑤ interest(log, now) — 이 기기 대화 줄(이미 기기 안에 저장된 것)에서 최근 30일 관심 단지·지역·주제 요약. 새로 저장하지 않고 서버로 보내지 않음
     ⑥ starters(I) — 첫 화면 시작 질문 앞에 붙일 '이어서 보기' 단추(관심이 있을 때만, 최대 2개)
   개인정보: 새 수집·서버 전송 없음(개인정보처리방침 PR #62 승인 전). 대화 줄은 원래 이 기기 안에만 30일(assets/asst-thread.js).
   쓰는 곳: assets/guide.js 대화 · 내 비서 화면(입력창 위 단추) · tools/assistant-eval/run.js(같은 순서) · 시험 tools/asst-ctx-test.js
   window.JDJ_ACTX / node require */
(function (root) {
  'use strict';
  /* ---------- 문구(ChatGPT 담당 — 숫자·링크 자리 {..} 는 그대로 두고 말만 바꿔 주세요) ---------- */
  const LABELS = {
    nextHead: '이어서 바로 볼 수 있어요.',
    jeonseOf: '{apt} 전세 시세', saleOf: '{apt} 매매 시세', wolseOf: '{apt} 월세 시세',
    near: '옆 단지와 비교', loanOf: '이 집 대출 한도 계산', taxOf: '이 가격 취득세', safety: '전세 보증금 안전 점검',
    rgJeonse: '{rg} 전세 시세', rgSale: '{rg} 매매 시세', rgBudget: '내 예산으로 살 수 있는 곳',
    again: '{apt} 다시 보기', againRg: '{rg} 시세 다시 보기',
    nearHead: '{apt} 옆 단지 {band} 시세를 나란히 볼게요',
    nearEx: '같은 동({dong}) {band} 단지 중 최근 거래가 많은 곳이에요. 층·향·연식은 넣지 않은 단순 비교예요.',
    nearExSgg: '같은 동에 비교할 단지가 적어 같은 구 {band} 단지 중 시세가 가까운 곳을 골랐어요. 층·향·연식은 넣지 않은 단순 비교예요.',
    nearNone: '{apt} 근처에 같은 면적대로 비교할 만한 단지 거래가 최근에 없어요',
    nearCmp: '나란히 비교 화면에서 보기',
    nearNext: '비교하고 싶은 단지 이름을 적어 주시면 그 단지와도 나란히 볼게요.'
  };
  const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (o && o[k] != null ? o[k] : ''));
  const DEAL_KO = { sale: '매매', jeonse: '전세', wolse: '월세' };
  const HOLD = 2 * 3600e3;   // 2시간 지나면 새 대화(다른 되묻기와 같은 기준)
  const kstDay = ms => new Date((+ms || 0) + 9 * 3600e3).toISOString().slice(0, 10);
  const bandNum = b => { const m = /(\d{2,3})/.exec(String(b || '')); return m ? +m[1] : 0; };
  const bandTxt = b => { const n = bandNum(b); return n ? n + '㎡' : ''; };
  const eok = v => { v = Math.round(+v || 0); if (!(v > 0)) return ''; v = Math.round(v / 100) * 100; const e = Math.floor(v / 10000), r = v % 10000;   /* 100만 단위 반올림 먼저 — '1억 10,000만' 자리올림 방지(calc #481) */ return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만` : e ? `${e}억` : `${r.toLocaleString('ko-KR')}만`; };

  /* ---------- ① 대상 ---------- */
  /** 비서 답 한 줄 → 문맥(cx) 또는 null. cx 모양: { kind:'danji'|'region', dj?:{code,dong,apt,band,sd}, rg?:{n}, deal:'sale'|'jeonse'|'wolse', px?(만 원), ym?('2026년 11월') } */
  function cxOf(m) {
    if (!m || m.who !== 'bot') return null;
    if (m.cx && (m.cx.dj || m.cx.rg)) return m.cx;
    if (m.dj && m.dj.apt) return { kind: 'danji', dj: m.dj, deal: /전세/.test(String(m.card && m.card.head || '')) ? 'jeonse' : /월세/.test(String(m.card && m.card.head || '')) ? 'wolse' : 'sale' };
    return null;
  }
  /** 방금 대화의 대상 — 최근 사용자 말 2번 안(이번 말 빼고), 2시간 안, 같은 날. 없으면 null */
  function subject(log, now) {
    const L = Array.isArray(log) ? log : [], t0 = (now == null ? Date.now() : now);
    let me = 0;
    for (let i = L.length - 1; i >= 0; i--) {
      const m = L[i]; if (!m || m.typing || m.gone) continue;
      if (m.at && (t0 - m.at > HOLD || kstDay(m.at) !== kstDay(t0))) break;
      if (m.who === 'me') { if (++me > 2) break; continue; }   // 사이에 다른 질문이 두 번 넘게 오면 새 이야기
      const c = cxOf(m); if (c) return c;
    }
    return null;
  }

  /* ---------- ② 이어 묻는 짧은 말 ---------- */
  const END = '\\s*(?:요|은요|는요|이요|가요|얼마|얼마예요|얼마야|어때|어때요|어떄|봐\\s*줘|알려\\s*줘|알려\\s*주세요|보여\\s*줘)?\\s*[?？.!~]*$';
  const LEAD = '^(?:그럼|그러면|그럼요|그리고|혹시|참|아\\s*그럼)?\\s*';
  const RE_DEAL = new RegExp(LEAD + '(전세|월세|반전세|매매|전셋값|매매가)\\s*(?:는|은|가|도|로는|시세|가격|값|시세는|가격은)?' + END);
  const DEAL_W = '(?:반전세|전셋값|전세|월세|매매가|매매)';
  const DEAL_REQ = '(?:' + DEAL_W + '\\s*(?:는|은|가|도)?\\s*(?:말고|아니고|빼고|대신)\\s*)?' + DEAL_W;   // '전세 말고 매매' 처럼 바꿔 묻기
  const RE_BAND = new RegExp(LEAD + '(\\d{2,3})\\s*(㎡|m2|제곱미터|평형|평|형)?\\s*(?:(?:은|는|이면|짜리는|짜리|도|으로|로)\\s*(?:' + DEAL_REQ + ')?|' + DEAL_REQ + ')\\s*(?:는|은|가|도)?' + END);
  const RE_BAND2 = new RegExp(LEAD + '(\\d{2,3})\\s*(㎡|m2|평형|평)' + END);
  const RE_REGION = new RegExp(LEAD + '([가-힣]{1,6}(?:구|시|군|동|읍|면))\\s*(?:은|는|도|이면|쪽은|쪽|에서는|이랑|하고)?\\s*(?:' + DEAL_REQ + ')?\\s*(?:는|은|가|도)?' + END);
  const RE_NEAR = /(옆|근처|주변|인근|이웃|가까운|비슷한\s*위치)\s*(?:에\s*있는\s*)?(단지|아파트|집|곳)?\s*(?:들)?\s*(?:이랑|랑|하고|와|과)?\s*(?:도\s*)?(비교|어때|어떤|는|은|시세|가격)|^(?:다른\s*단지(?:랑|와|하고)?\s*)?비교\s*해\s*(?:줘|주세요|봐|볼래)\s*[?？.!~]*$/;
  const RE_LOAN = /^(?:그럼|그러면)?\s*(대출|주담대|담보\s*대출|한도|월\s*상환|이자|취득세|세금|사려면|살\s*수\s*있|필요한\s*(?:돈|현금))/;
  const RE_HOLDTAX = /^(?:그럼|그러면)?\s*(종부세|종합부동산세|재산세|보유세)/;
  const MONEY_IN = /\d\s*(억|천|만)/;
  /** → { t, why, subj } | { act:'near', subj } | null */
  // 문장에 적은 거래 유형 — '…말고/아니고/빼고/대신' 으로 부정한 것은 빼고, 여럿이면 마지막에 말한 것
  function dealSaid(s) {
    const re = /(반전세|월세|전셋값|전세|매매가|매매)(\s*(?:는|은|가|도|로)?\s*(?:말고|아니고|아닌|빼고|대신|말구))?/g;
    let m, last = null;
    while ((m = re.exec(s))) if (!m[2]) last = m[1];
    return !last ? null : /월세|반전세/.test(last) ? 'wolse' : /전세|전셋/.test(last) ? 'jeonse' : 'sale';
  }
  function follow(text, log, now) {
    const s = String(text || '').trim();
    if (!s || s.length > 26) return null;
    const S = subject(log, now); if (!S) return null;
    const dj = S.dj, apt = dj && dj.apt, dk = DEAL_KO[S.deal] || '매매';
    if (apt && s.replace(/\s/g, '').indexOf(String(apt).replace(/\s/g, '')) >= 0) return null;   // 단지 이름을 직접 말했으면 그대로
    let m;
    if ((m = RE_DEAL.exec(s))) {
      const d = /월세|반전세/.test(m[1]) ? 'wolse' : /전세|전셋/.test(m[1]) ? 'jeonse' : 'sale', k = DEAL_KO[d];
      if (apt) return { t: `${dj.dong && dj.code ? dj.dong + ' ' : ''}${apt}${dj.band ? ' ' + bandTxt(dj.band) : ''} ${k} 시세`, why: 'deal', subj: S };   // 동 이름을 붙여 같은 이름 단지(코오롱아파트 등)도 앞에서 찾은 그 단지로(12/10 대량 시험)
      if (S.rg) {
        const band = bandTxt(S.band);
        return { t: `${S.rg.n}${band ? ' ' + band : ''} 아파트 ${k} 시세`, why: 'deal', subj: S };
      }
    }
    if ((m = RE_BAND.exec(s) || RE_BAND2.exec(s))) {
      const n = +m[1], u = m[2] || '';
      if (n >= 10 && n <= 300 && !/\d\s*(억|만|천|세|살|년|개월|%)/.test(s)) {
        const area = /평|형/.test(u) && !/㎡|m2|제곱/.test(u) ? `${n}평` : `${n}㎡`;
        const said = dealSaid(s), d = said || S.deal, k = DEAL_KO[d] || '매매';   // 이번 말에 적은 거래가 이전 문맥보다 우선(engine #168 PR #263)
        if (apt) return { t: `${apt} ${area} ${d === 'sale' && !said ? '' : k + ' '}시세`.replace(/\s+/g, ' '), why: 'band', subj: S };
        if (S.rg) return { t: `${S.rg.n} ${area} ${k} 시세`, why: 'band', subj: S };
      }
    }
    if ((m = RE_REGION.exec(s)) && !/^[그이저](?:쪽|곳)?(?:구|시|군|동|읍|면)$/.test(m[1])) {   // 지시어(그 동·이 구·그쪽 동)만 빼고 이천시·이문동·저전동 같은 실제 지명은 살림(engine PR #265)
      const d = dealSaid(s) || S.deal, k = DEAL_KO[d] || '매매';
      const bd = S.kind === 'region' && S.band ? ` ${bandTxt(S.band)}` : '';
      return { t: `${m[1]}${bd} 아파트 ${k} 시세`.replace(/\s+/g, ' '), why: 'region', subj: S };
    }
    if (apt && RE_NEAR.test(s)) return { act: 'near', subj: S };
    if (apt && S.px > 0 && RE_LOAN.test(s) && !MONEY_IN.test(s)) return { t: `${S.gu ? S.gu + ' ' : ''}${eok(S.px)} 원 아파트 ${s.replace(/^(?:그럼|그러면)\s*/, '')}`.replace(/\s+/g, ' '), why: 'money', subj: S };   // 구 이름을 함께 — 규제지역(LTV) 판단이 집값만으로 '비규제'가 되지 않게
    if (apt && RE_HOLDTAX.test(s) && !MONEY_IN.test(s)) return { t: `${apt}${dj.band ? ' ' + bandTxt(dj.band) : ''} ${s.replace(/^(?:그럼|그러면)\s*/, '')}`, why: 'holdtax', subj: S };
    return null;
  }

  /** 후보 되묻기 뒤 이어 묻기(47 문서 10장 남은 것 — '경희궁자이 시세' → 1~4단지 후보 → '그럼 전세는?'): 바로 앞 비서 말이 단지 후보 단추면
      그 후보들을 같은 거래·면적으로 다시 보여 주며 하나를 고르게 → { ask:{ t, quick:[[값, 글]] } } | null */
  function pickFollow(text, log, now) {
    const s = String(text || '').trim(); if (!s || s.length > 26) return null;
    const t0 = now == null ? Date.now() : now, L = Array.isArray(log) ? log : [];
    let m = null; for (let i = L.length - 1; i >= 0; i--) { const x = L[i]; if (!x || x.typing || x.gone) continue; if (x.who === 'me') continue; m = x; break; }
    if (!m || (m.at && (t0 - m.at > HOLD || kstDay(m.at) !== kstDay(t0)))) return null;
    const cands = (m.quick || []).filter(q => Array.isArray(q) && /^~/.test(String(q[0])) && /시세/.test(String(q[0])));
    if (cands.length < 2 || !/(혹시 이 단지|여러 단지|어느 단지)/.test(String(m.t || ''))) return null;
    let d = '', area = '';
    const md = RE_DEAL.exec(s); if (md) d = /월세|반전세/.test(md[1]) ? 'wolse' : /전세|전셋/.test(md[1]) ? 'jeonse' : 'sale';
    const mb = !md ? (RE_BAND.exec(s) || RE_BAND2.exec(s)) : null; if (mb && +mb[1] >= 10 && +mb[1] <= 300) area = /평|형/.test(mb[2] || '') ? `${+mb[1]}평` : `${+mb[1]}㎡`;
    if (!d && !area) return null;
    const k = d ? DEAL_KO[d] : '';
    return { ask: { t: `${LABELS.pickHead || '어느 단지'}의 ${area ? area + ' ' : ''}${k ? k + ' ' : ''}시세를 볼까요? 아래에서 골라 주세요.`, why: '이걸 여쭤보는 이유: 이름이 같은 단지가 여러 곳이라 단지마다 시세가 달라요.',
      quick: cands.slice(0, 4).map(q => { const lb = String(q[1] || q[0]).replace(/^~/, ''); return ['~' + `${lb} ${area ? area + ' ' : ''}${k ? k + ' ' : ''}시세`.replace(/\s+/g, ' '), lb]; }) } };
  }

  /* ---------- ③ 옆 단지 ---------- */
  /** price/{구}.json units → 비교할 단지 [{code,dong,apt,band,jibun,n}] 최대 k개. 같은 동·같은 면적대 거래 많은 순, 모자라면 같은 구에서 시세가 가까운 곳(px 기준 ±25%) */
  function nearRows(units, dj, k, pxOf) {
    k = k || 3; const U = Array.isArray(units) ? units : [];
    const band = dj.band || '84㎡대', key = x => x[1] + '|' + x[2];
    const seen = new Set([dj.dong + '|' + dj.apt]);
    const row = x => ({ code: x[0], dong: x[1], apt: x[2], band: x[3], jibun: x[8] != null ? String(x[8]) : '', n: +x[5] || 0 });
    const same = U.filter(x => x && x[1] === dj.dong && x[3] === band && x[2] !== dj.apt && (+x[5] || 0) >= 3).sort((a, b) => (+b[5] || 0) - (+a[5] || 0));
    const out = [];
    for (const x of same) { if (seen.has(key(x))) continue; seen.add(key(x)); out.push(row(x)); if (out.length >= k) break; }
    let wide = false;
    if (out.length < 2 && pxOf && dj.px > 0) {
      const cand = U.filter(x => x && x[3] === band && !seen.has(key(x)) && (+x[5] || 0) >= 5).map(x => ({ x, p: pxOf(x) })).filter(o => o.p > 0 && Math.abs(o.p / dj.px - 1) <= 0.25)
        .sort((a, b) => Math.abs(a.p - dj.px) - Math.abs(b.p - dj.px));
      for (const o of cand) { if (out.length >= k) break; seen.add(key(o.x)); out.push(row(o.x)); wide = true; }
    }
    return { rows: out, wide };
  }

  /* ---------- ④ 다음 행동 ---------- */
  /** cx → { quick:[[보낼 글('~' 시작), 단추 글]], links:[{t, href(사이트 안 상대 주소)}] } — 합쳐 최대 3개 */
  function nextActs(cx, I) {
    if (!cx) return { quick: [], links: [] };
    const q = [], l = [], dj = cx.dj, apt = dj && dj.apt;
    if (cx.kind === 'danji' && apt) {
      const b = dj.band ? ' ' + bandTxt(dj.band) : '';
      if (cx.deal === 'sale') {
        q.push(['~' + apt + b + ' 전세 시세', fill(LABELS.jeonseOf, { apt: short(apt) })]);
        q.push(['~옆 단지랑 비교해줘', LABELS.near]);
        if (cx.px > 0) l.push({ t: LABELS.loanOf, href: `loan/?p=${Math.round(cx.px)}${dj.code ? '&g=' + dj.code : ''}&n=${encodeURIComponent(apt)}${dj.band ? '&b=' + encodeURIComponent(dj.band) : ''}` });
      } else {
        q.push(['~' + apt + b + ' 시세', fill(LABELS.saleOf, { apt: short(apt) })]);
        if (cx.deal === 'jeonse') { q.push(['~' + apt + b + ' 월세 시세', fill(LABELS.wolseOf, { apt: short(apt) })]); l.push({ t: LABELS.safety, href: 'jeonse/safety/' }); }
        else q.push(['~' + apt + b + ' 전세 시세', fill(LABELS.jeonseOf, { apt: short(apt) })]);
      }
    } else if (cx.kind === 'region' && cx.rg && cx.rg.n) {
      const rg = cx.rg.n;
      if (cx.deal !== 'jeonse') q.push(['~' + rg + ' 아파트 전세 시세', fill(LABELS.rgJeonse, { rg })]);
      if (cx.deal !== 'sale') q.push(['~' + rg + ' 아파트 매매 시세', fill(LABELS.rgSale, { rg })]);
      l.push({ t: LABELS.rgBudget, href: 'solve/?s=budget_apts&from=chat' });
    }
    /* 관심(이 기기 대화 줄): 다른 관심 단지가 있으면 그 단지 다시 보기 한 개 */
    const other = I && (I.danji || []).find(d => d.apt && d.apt !== apt);
    if (other && q.length + l.length < 3) q.push(['~' + other.apt + ' 시세', fill(LABELS.again, { apt: short(other.apt) })]);
    const all = q.slice(0, 3); return { quick: all, links: l.slice(0, Math.max(0, 3 - all.length)) };
  }
  const short = a => { a = String(a || ''); return a.length > 10 ? a.slice(0, 10) + '…' : a; };

  /* ---------- ⑤ 관심 요약(이 기기 안, 새로 저장 없음) ---------- */
  const TOPIC_RE = [['jeonse', /(전세|월세|보증금|세입자|전월세)/], ['loan', /(대출|주담대|DSR|LTV|금리|이자|한도)/i], ['tax', /(세금|취득세|양도세|종부세|재산세|증여)/], ['cy', /(청약|분양|가점|특공)/], ['redev', /(재건축|재개발|리모델링|정비구역)/], ['buy', /(내\s*집|매수|살까|사도|갈아타)/]];
  function interest(log, now) {
    const L = Array.isArray(log) ? log : [], t0 = (now == null ? Date.now() : now), from = t0 - 30 * 864e5;
    const dj = new Map(), rg = new Map(), tp = new Map();
    const bump = (M, k, v, at) => { const o = M.get(k) || Object.assign({ c: 0, at: 0 }, v); o.c++; o.at = Math.max(o.at, at || 0); M.set(k, o); };
    for (const m of L) {
      if (!m || m.gone || m.typing || (m.at && m.at < from)) continue;
      if (m.who === 'me' && m.t) { for (const [k, re] of TOPIC_RE) if (re.test(m.t)) bump(tp, k, { k }, m.at); continue; }
      const c = cxOf(m); if (!c) continue;
      if (c.dj && c.dj.apt) bump(dj, c.dj.code + '|' + c.dj.apt, { apt: c.dj.apt, code: c.dj.code, dong: c.dj.dong, band: c.dj.band || '' }, m.at);
      if (c.rg && c.rg.n) bump(rg, c.rg.n, { n: c.rg.n }, m.at);
      else if (c.dj && c.dj.dong) bump(rg, c.dj.dong, { n: c.dj.dong, from: 'danji' }, m.at);
    }
    const top = M => [...M.values()].sort((a, b) => b.c - a.c || b.at - a.at).slice(0, 3);
    return { danji: top(dj), areas: top(rg), topics: top(tp).map(x => x.k), n: dj.size + rg.size + tp.size };
  }
  /* ---------- ⑥ 첫 화면 '이어서 보기' ---------- */
  function starters(I) {
    if (!I || !I.n) return [];
    const out = [];
    const d = (I.danji || [])[0]; if (d) out.push(['~' + d.apt + ' 시세', fill(LABELS.again, { apt: short(d.apt) })]);
    const a = (I.areas || []).find(x => x.from !== 'danji'); if (a) out.push(['~' + a.n + ' 아파트 매매 시세', fill(LABELS.againRg, { rg: a.n })]);
    return out.slice(0, 2);
  }

  const API = { LABELS, fill, cxOf, subject, follow, pickFollow, nearRows, nextActs, interest, starters, eok, bandTxt };
  if (typeof module === 'object' && module.exports) module.exports = API;
  root.JDJ_ACTX = API;
})(typeof self !== 'undefined' ? self : this);
