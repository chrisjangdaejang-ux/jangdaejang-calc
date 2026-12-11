/* 내 비서 '오늘 부동산 뉴스 · 금리 · 전국 새 거래' 바로 답(대표 2026-12-10 실기기 P0 — '오늘 부동산 가장 중요한 뉴스는 뭐야?'에 뉴스 없이 모닝 브리핑 메뉴 카드만 나오던 것, engine #239)
   "오늘 부동산 뉴스 알려줘" · "요즘 중요한 부동산 이슈는?" · "기준금리 지금 얼마야?" · "주담대 금리 얼마예요?" · "전세대출 금리 은행별로" · "오늘 신고가 많이 나왔어?"
     뉴스: 공개 data/news.json(tools/news-collect.js — 언론사 제목·링크만, 같은 이슈 묶음 n = 다룬 언론사 수) — 많이 다룬 순 3~5개, 날짜·언론사·원문 링크. 4일 넘은 파일은 '최신 뉴스 아님'을 밝힘
           + 오늘 정부 발표(market.json pnews — 국토교통부 등 보도자료 원문)
     금리: market.json rate(한국은행 기준금리·은행 주택담보대출 평균 금리 — 값마다 기준 달) · data/loan_rates.json(한국주택금융공사 전세자금대출 은행별 금리, 최근 1개월 실행분)
           + data/fss_loans.json(금융감독원 금융상품한눈에 은행 주담대·전세대출 공시 금리 — 엔진 scripts/fss_loans.py, 2026-12-12): 금리 유형별 가장 낮은 공시·은행 평균, 최저 공시가 낮은 은행 몇 곳, 공시월·받은 날.
           공시는 확정 제안이 아니고 신용·조건에 따라 달라진다는 말을 꼭 붙임. 자료가 없으면 '아직 금리 자료를 받기 전이에요'(지어내지 않음)
     전국 새 거래: market.json kr·seoul(오늘 새로 공개된 실거래 건수·신고가·하락 거래 — 국토교통부 공개 실거래로 집예보가 집계)
   원칙: 자료에 있는 숫자·제목만(요약·해석을 지어내지 않음). 집값이 오른다·내린다 예측, 사라·팔라는 말 없음. 무관 기사(공공기관 IT·인증·인사)는 아침 소식과 같은 규칙(JDJ_ASSIST.offTopic)으로 뺌.
   비용 0원 · 바깥 전송 없음(공개 자료만 받음). window.JDJ_ANEWS / node require — 시험 tools/asst-news-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const AS = () => root.JDJ_ASSIST || req('./assistant-core.js');
  const NEWS = /(뉴스|소식|이슈|헤드라인|기사|화제|핫이슈)/;
  const NEWSQ = /(오늘|요즘|최근|최신|새로운|이번\s*주|어제|주요|중요|큰|핫|알려|정리|뭐|무슨|있어|있나|어떤|읽을|챙길|궁금)/;
  const RATE = /(기준\s*금리|주담대\s*금리|주택\s*담보\s*대출\s*금리|대출\s*금리|전세\s*대출\s*금리|전세\s*자금\s*대출\s*금리|금리\s*(지금|현재|요즘|얼마|몇)|한국은행\s*금리|금통위)/;
  const RATEQ = /(얼마|몇|지금|현재|요즘|알려|어때|올랐|내렸|바뀌|은행별|평균|최근|최저|가장\s*낮|제일\s*낮|어디)/;
  /* '전세대출 어디가 싸?'·'주담대 제일 싼 은행' — 금리 낱말 없이 싼 곳을 묻는 말(대출 낱말이 있을 때만) */
  const LOANW = /(주담대|주택\s*담보\s*대출|담보\s*대출|전세\s*(자금)?\s*대출|은행\s*대출)/;
  const CHEAP = /(어디(가|서|이)?\s*(제일|가장)?\s*(싸|싼|저렴|낮)|싼\s*(곳|데|은행)|저렴한\s*(곳|데|은행)|(제일|가장)\s*(싸|싼|저렴|낮)|최저\s*금리|금리\s*(가|는)?\s*(제일|가장)?\s*낮은)/;
  const MORT = /(주담대|주택\s*담보\s*대출|담보\s*대출|아파트\s*담보)/;
  const DEAL = /((오늘|어제|이번\s*주).*(신고가|거래\s*(많|몇|건수)|실거래\s*(몇|많))|신고가\s*(몇|많이|얼마나)\s*(나왔|있))/;
  /* 계산·내 조건 질문은 다른 길(대출 한도·세금 계산 등)이 맡음 — '금리 5%면 대출 얼마'·'금리 오르면 이자 얼마' */
  const NOT = /(한도|이자\s*(얼마|계산)|갚|상환|계산|금리\s*\d|\d\s*%|내\s*대출|오르면|내리면|떨어지면|전망|예측|오를까|내릴까|떨어질까)/;
  function topicOf(text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t || t.length > 80) return '';
    if (((RATE.test(t) && RATEQ.test(t)) || (LOANW.test(t) && CHEAP.test(t))) && !NOT.test(t))
      return /전세\s*(자금)?\s*대출/.test(t) ? 'jrate' : MORT.test(t) ? 'mrate' : 'rate';
    if (DEAL.test(t) && !NOT.test(t)) return 'deal';
    if (NEWS.test(t) && NEWSQ.test(t) && !/(뉴스레터|알림\s*(설정|끄|켜)|구독|모닝\s*브리핑\s*(신청|결제|가격))/.test(t)) return 'news';
    return '';
  }
  const ymKo = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : s; };
  const dKo = d => { const s = String(d || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? `${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일` : s; };
  const days = (a, b) => Math.round((Date.parse(String(b).slice(0, 10) + 'T00:00:00Z') - Date.parse(String(a).slice(0, 10) + 'T00:00:00Z')) / 864e5);
  const pp = v => `${v > 0 ? '+' : ''}${Math.round(v * 100) / 100}%p`;
  /** 따옴표로 묶은 제목 뒤 '이에요/예요'(마지막 글자 받침 기준) */
  const ieyo = w => { const c = String(w || '').replace(/[\s'"’”.…!?)\]]+$/, '').slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '이에요' : /[0-9]$/.test(String(w || '').trim()) ? '이에요' : '예요'; };
  const n0 = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const KOF = { '전세': ['전세 안전 확인', 'jeonse/safety/'], '대출': ['대출 한도 계산', 'loan/'], '세금': ['세금 계산', 'tax/'], '청약': ['청약 공고·가점', 'chungyak/'], '재건축': ['재개발·재건축 구역', 'villa/'], '교통': ['지도에서 교통 예정 보기', 'map/?fu=1'], '공급': ['지도에서 공급 예정 보기', 'map/?fu=1'] };

  /** 뉴스: 많이 다룬 순(n), 같은 n 이면 최근 날짜. 4일 넘은 기사는 뺌(아침 소식과 같은 기준). 파일이 4일 넘게 묵었으면 그 사실을 먼저 */
  const regionWord = text => { const m = /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/.exec(String(text || '')); return m ? m[1] : ''; };
  function newsCard(N, M, today, text) {
    const items = (N && Array.isArray(N.items) ? N.items : []).filter(x => x && x.t && !(AS() && AS().offTopic && AS().offTopic(x.t)));
    const fresh = items.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(String(x.d || '')) && days(x.d, today) >= 0 && days(x.d, today) <= 4);
    const stale = !N || !N.at || days(String(N.at).slice(0, 10), today) > 4;
    /* '서울 부동산 뉴스'·'부산 소식' — 그 시·도를 다룬 기사(rg·제목)를 먼저, 없으면 없다고 밝히고 전국 소식(engine #274 교차 검증: 지역을 물었는데 전국 순서 그대로였던 것) */
    const reg = regionWord(text);
    const byN = (a, b) => (+b.n || 0) - (+a.n || 0) || String(b.d).localeCompare(String(a.d));
    const inReg = reg ? fresh.filter(x => String(x.rg || '').indexOf(reg) >= 0 || String(x.t || '').indexOf(reg) >= 0).sort(byN) : [];
    const pick = (inReg.length ? inReg.concat(fresh.filter(x => inReg.indexOf(x) < 0).sort(byN)) : fresh.slice().sort(byN)).slice(0, 5);
    const pn = (M && M.pnews && Array.isArray(M.pnews.items) ? M.pnews.items : []).filter(x => x && x.t && /^\d{4}-\d{2}-\d{2}$/.test(String(x.d || '')) && days(x.d, today) >= 0 && days(x.d, today) <= 2).slice(0, 3);
    if (!pick.length && !pn.length) return { kind: 'news', none: 1, card: { head: '최근 4일 안 부동산 뉴스를 아직 모으지 못했어요', ex: stale ? '뉴스 모으기가 늦어지고 있어요. 지어내지 않고, 모이면 바로 보여 드릴게요.' : '최근 4일 안에 여러 언론이 다룬 부동산 기사가 없어요.', nums: [], asOf: N && N.at ? `뉴스 모은 때 ${dKo(String(N.at).slice(0, 10))}` : '' },
      links: [{ t: '오늘 브리핑 보기', href: 'brief/' }], next: '관심 지역을 알려 주시면 그 지역 실거래·시세부터 볼게요.' };
    const top = pick[0];
    const regNote = reg ? (inReg.length ? `${reg} 관련 기사 ${inReg.length}건을 먼저 보여 드려요. ` : `최근 4일 안에 ${reg}${(reg.charCodeAt(reg.length - 1) - 0xAC00) % 28 ? '을' : '를'} 직접 다룬 부동산 기사는 모으지 못해서 전국 소식을 보여 드려요. `) : '';
    const head = reg && inReg.length ? `${reg} 관련 최근 많이 다룬 부동산 뉴스는 ‘${String(inReg[0].t).replace(/\s+/g, ' ').slice(0, 60)}’${ieyo(String(inReg[0].t).slice(0, 60))}` : top ? `${top.d === today ? '오늘' : '최근'} 가장 많이 다룬 부동산 뉴스는 ‘${String(top.t).replace(/\s+/g, ' ').slice(0, 60)}’${ieyo(String(top.t).slice(0, 60))}` : `오늘 정부 발표는 ‘${String(pn[0].t).slice(0, 60)}’${ieyo(String(pn[0].t).slice(0, 60))}`;
    /* 줄 모양 [제목(왼쪽, 줄바꿈), 짧은 꼬리(오른쪽 한 줄)] — 대화 카드 오른쪽 칸은 줄바꿈이 없어 긴 제목을 넣으면 390px 화면 밖으로 넘침(12/10 화면 확인) */
    const ex2 = pick.map(x => [String(x.t).replace(/\s+/g, ' '), `${dKo(x.d)} · ${n0(x.n || 1)}곳`]);
    const gov = pn.map(x => [String(x.t).replace(/\s+/g, ' '), `${dKo(x.d)} ${String(x.org || '정부').replace(/^국토교통부$/, '국토부')}`]);
    const k0 = top ? top.k : (pn[0] && pn[0].c) || '';
    const act = KOF[k0];
    return { kind: 'news', top, card: { head, ex: regNote + (top && top.why ? String(top.why) + ' ' : '') + '여러 언론이 다룬 순서예요(오른쪽 = 날짜 · 다룬 언론사 수). 내용은 원문에서 확인해 주세요.',
      nums: top ? [{ k: '다룬 언론사', v: `${n0(top.n || 1)}곳`, s: `${dKo(top.d)} 기사 묶음` }] : [], ex2: ex2.concat(gov).slice(0, 7),
      asOf: `${N && N.at ? `뉴스 ${dKo(String(N.at).slice(0, 10))} 모음(${N.src || '언론 제목·링크'})` : ''}${pn.length ? ' · 정부 보도자료 원문' : ''}` },
      links: pick.filter(x => /^https:\/\//.test(String(x.u || ''))).slice(0, 2).map(x => ({ t: `원문: ${String(x.t).slice(0, 24)}…`, href: x.u, ext: 1 }))
        .concat(pn.filter(x => /^https:\/\//.test(String(x.u || ''))).slice(0, 1).map(x => ({ t: `${x.org || '정부'} 발표 원문`, href: x.u, ext: 1 })))
        .concat(act ? [{ t: act[0], href: act[1] }] : []).slice(0, 3),
      next: '이 중 궁금한 기사가 내 집·관심 지역과 어떻게 이어지는지 물어보셔도 돼요.' };
  }
  /* 금융감독원 금융상품한눈에 공시(data/fss_loans.json) — 은행 묶음 요약(sum)만 씀. 모양이 다르거나 비면 null */
  const FSS_SRC = { t: '금융감독원 금융상품한눈에 원문', href: 'https://finlife.fss.or.kr/', ext: 1 };
  const FSS_CAVEAT = '공시 금리는 은행이 알린 범위예요. 실제 금리는 신용·소득·담보·우대 조건에 따라 달라지고, 공시가 대출을 약속하는 것은 아니에요.';
  function fssPart(F, k) {
    const p = F && F[k], sm = p && p.sum, by = sm && sm.by_type;
    if (!by || typeof by !== 'object' || !Object.keys(by).length || !/^\d{4}-\d{2}-\d{2}$/.test(String(F.collected || ''))) return null;
    const types = ['고정', '혼합', '변동'].filter(t => by[t] && isFinite(by[t].min));
    if (!types.length) return null;
    const lo = Math.min.apply(null, types.map(t => +by[t].min)), hi = Math.max.apply(null, types.map(t => +by[t].max));
    return { by, types, lo, hi, top: (Array.isArray(sm.top) ? sm.top : []).filter(r => r && r.company && isFinite(r.min)).slice(0, 3), basis: sm.basis || '은행', banks: sm.banks || 0 };
  }
  const fssAsOf = F => `${(F && F.label) || '금융감독원 금융상품한눈에 공시 기준'}, ${F.collected}${F.month ? ` (${ymKo(F.month)} 공시)` : ''}`;
  const fssNums = (P, word) => P.types.map(t => ({ k: `${word} ${t}금리 가장 낮은 공시`, v: `${P.by[t].min}%`, s: `${P.by[t].avg != null && isFinite(P.by[t].avg) ? `은행 평균 ${P.by[t].avg}% · ` : ''}은행 ${n0(P.by[t].banks || 0)}곳` }));
  const fssRows = P => P.top.map(r => [`${r.company} ${r.product || ''}${r.rate_type ? ` (${r.rate_type})` : ''}`.replace(/\s+/g, ' ').trim(), `${r.min}~${r.max}%`]);
  /** 주담대 금리: 은행 공시(금융상품한눈에) 먼저 + 한국은행 평균(실제 새 대출) 한 줄. 공시가 없으면 한국은행 카드 + '공시 금리는 아직 받기 전' */
  function mortCard(M, F) {
    const P = fssPart(F, 'mortgage');
    if (!P) {
      const c = rateCard(M, null, 'rate');
      if (c.none) return { kind: 'mrate', none: 1, card: { head: '아직 금리 자료를 받기 전이에요', ex: '지어내지 않고, 은행 공시 금리가 들어오면 바로 보여 드릴게요. 금융감독원 금융상품한눈에서 직접 확인할 수도 있어요.', nums: [], asOf: '' }, links: [FSS_SRC, { t: '내 대출 한도·이자 계산', href: 'loan/' }] };
      c.kind = 'mrate'; c.card.ex = (c.card.ex || '') + ' 은행별 공시 금리는 아직 금리 자료를 받기 전이에요.'; return c;
    }
    const m = M && M.rate && M.rate.mort, nums = fssNums(P, '주담대');
    if (m && isFinite(m.v)) nums.push({ k: `실제 새 대출 평균(${ymKo(m.ym)})`, v: `${m.v}%`, s: '은행 평균 · 한국은행' });
    return { kind: 'mrate', card: { head: `은행 주택담보대출 공시 금리는 연 ${P.lo}% ~ ${P.hi}%예요`, ex: `${P.basis} 기준이에요. ${FSS_CAVEAT}`, nums, ex2: fssRows(P),
      asOf: fssAsOf(F) + (m && m.ym ? ` · 실제 평균 ${ymKo(m.ym)} 한국은행` : '') },
      links: [{ t: '내 대출 한도·이자 계산', href: 'loan/' }, FSS_SRC], next: '대출 금액과 기간을 알려 주시면 이 범위로 한 달에 갚을 돈을 계산해 드릴게요.' };
  }
  function rateCard(M, LR, kind, F) {
    const b = M && M.rate && M.rate.base, m = M && M.rate && M.rate.mort;
    if (kind === 'jrate') {
      const rows = LR && Array.isArray(LR.jeonse) ? LR.jeonse.filter(r => r && isFinite(r.avg) && +r.n >= 30) : [];
      const P = fssPart(F, 'rent');
      if (!rows.length && P) return { kind, card: { head: `은행 전세자금대출 공시 금리는 연 ${P.lo}% ~ ${P.hi}%예요`, ex: `${P.basis} 기준이에요. ${FSS_CAVEAT}`, nums: fssNums(P, '전세대출'), ex2: fssRows(P), asOf: fssAsOf(F) },
        links: [{ t: '전세대출 한도·이자 계산', href: 'loan/' }, FSS_SRC], next: '보증금과 소득을 알려 주시면 한 달 이자를 계산해 드릴게요.' };
      if (!rows.length) return { kind, none: 1, card: { head: '아직 금리 자료를 받기 전이에요', ex: '은행별 전세대출 금리 자료가 들어오면 바로 보여 드릴게요(지어내지 않아요). 한국주택금융공사·금융감독원 금융상품한눈에 공개 자료로 확인할 수 있어요.', nums: [], asOf: '' }, links: (LR && LR.src ? [{ t: LR.src.nm, href: LR.src.url, ext: 1 }] : []).concat([FSS_SRC]).slice(0, 2) };
      const s = rows.slice().sort((x, y) => x.avg - y.avg);
      /* 금융상품한눈에 공시가 있으면 '은행 공시 범위' 한 줄을 더함(실행 평균과 공시는 다른 값이라 따로 적음) */
      const pn = P ? [{ k: '은행 공시 범위(금융상품한눈에)', v: `${P.lo}~${P.hi}%`, s: `${F.month ? ymKo(F.month) + ' 공시' : '공시'} · 확정 금리 아님` }] : [];
      return { kind, card: { head: `전세대출 평균 금리는 은행별로 ${s[0].avg}% ~ ${s[s.length - 1].avg}%예요`, ex: `${LR.per || '최근 실행분'} 평균이에요. 같은 은행도 소득·보증 기관·우대 조건에 따라 달라요.${P ? ' 은행 공시 금리도 확정 제안이 아니에요.' : ''}`,
        nums: [{ k: '가장 낮은 평균', v: `${s[0].avg}%`, s: `${s[0].bank} · ${n0(s[0].n)}건` }, { k: '가장 높은 평균', v: `${s[s.length - 1].avg}%`, s: `${s[s.length - 1].bank} · ${n0(s[s.length - 1].n)}건` }].concat(pn),
        ex2: s.slice(0, 6).map(r => [`${r.bank} (${r.min}~${r.max}%, ${n0(r.n)}건)`, `평균 ${r.avg}%`]), asOf: `${LR.asof || ''} 받음 · ${LR.per || ''} · ${(LR.src && LR.src.nm) || '한국주택금융공사'}${P ? ' · ' + fssAsOf(F) : ''}` },
        links: [{ t: '전세대출 한도·이자 계산', href: 'loan/' }].concat(LR.src && /^https:/.test(LR.src.url || '') ? [{ t: '공공데이터 원문', href: LR.src.url, ext: 1 }] : []), next: '보증금과 소득을 알려 주시면 한 달 이자를 계산해 드릴게요.' };
    }
    if (!b || !isFinite(b.v)) return { kind, none: 1, card: { head: '금리 자료를 아직 받지 못했어요', ex: '지어내지 않고, 한국은행 공표 자료가 들어오면 바로 보여 드릴게요.', nums: [], asOf: '' }, links: [{ t: '한국은행 기준금리', href: 'https://www.bok.or.kr/portal/singl/baseRate/list.do?dataSeCd=01&menuNo=200643', ext: 1 }] };
    const nums = [{ k: `한국은행 기준금리(${ymKo(b.ym)})`, v: `${b.v}%`, s: isFinite(b.chg) && b.chg !== 0 ? `${b.pym ? ymKo(b.pym) : '직전'}보다 ${pp(b.chg)}` : '직전과 같아요' }];
    if (m && isFinite(m.v)) nums.push({ k: `주택담보대출 평균 금리(${ymKo(m.ym)} 새 대출)`, v: `${m.v}%`, s: `은행 평균 · 한국은행이 다음 달 발표${isFinite(m.chg) && m.chg !== 0 && m.pym ? ` · ${ymKo(m.pym)}보다 ${pp(m.chg)}` : ''}` });
    return { kind, card: { head: `한국은행 기준금리는 ${b.v}%예요(${ymKo(b.ym)} 기준)`, ex: m && isFinite(m.v) ? `은행이 실제로 새로 내준 주택담보대출 평균 금리는 ${m.v}%예요(${ymKo(m.ym)} 기준). 내 금리는 소득·신용·고정/변동에 따라 달라요.` : '내 대출 금리는 소득·신용·고정/변동에 따라 달라요.',
      nums, asOf: `기준금리 ${ymKo(b.ym)}${m && m.ym ? ` · 대출 금리 ${ymKo(m.ym)}` : ''} 기준 · 한국은행(KOSIS 국가통계포털)` },
      links: [{ t: '내 대출 한도·이자 계산', href: 'loan/' }, { t: '한국은행 기준금리 원문', href: 'https://www.bok.or.kr/portal/singl/baseRate/list.do?dataSeCd=01&menuNo=200643', ext: 1 }], next: '대출 금액과 기간을 알려 주시면 한 달에 갚을 돈을 계산해 드릴게요.' };
  }
  function dealCard(M, today) {
    const k = M && M.kr, s = M && M.seoul;
    if (!k || !isFinite(k.n) || (M.date && days(M.date, today) > 1) || (M.status && M.status !== 'ok')) return { kind: 'deal', none: 1, card: { head: '오늘 새로 공개된 실거래 집계가 아직 없어요', ex: '수집이 늦거나 주말·공휴일이면 새 거래가 적어요. 거래 0건으로 보지 말고, 집계가 들어오면 바로 보여 드릴게요.', nums: [], asOf: M && M.date ? `마지막 집계 ${dKo(M.date)}` : '' }, links: [{ t: '오늘 브리핑 보기', href: 'brief/' }] };
    const nums = [{ k: '전국 새 아파트 매매', v: `${n0(k.n)}건`, s: '오늘 새로 공개된 실거래' }, { k: '그중 신고가', v: `${n0(k.nhi)}건`, s: '같은 단지·평형 이전 최고보다 높음' }];
    if (isFinite(k.ndrop)) nums.push({ k: '이전 최고보다 낮은 거래', v: `${n0(k.ndrop)}건`, s: '같은 단지·평형 기준' });
    if (s && isFinite(s.n)) nums.push({ k: '서울 새 매매', v: `${n0(s.n)}건`, s: `신고가 ${n0(s.nhi)}건` });
    const hi = (k.hi || []).slice(0, 3).map(r => [`${r.sd || ''} ${r.gn || ''} ${r.a || ''} ${r.b || ''}${isFinite(r.up) ? ` — 이전 최고보다 +${r.up}%` : ''}`.replace(/\s+/g, ' ').trim(), `${Math.floor(r.p / 10000) ? Math.floor(r.p / 10000) + '억 ' : ''}${r.p % 10000 ? n0(r.p % 10000) + '만 ' : ''}원`.replace(/ 원$/, ' 원')]);
    return { kind: 'deal', card: { head: `오늘 새로 공개된 전국 아파트 매매는 ${n0(k.n)}건, 그중 신고가는 ${n0(k.nhi)}건이에요`, ex: '신고 기한이 계약 후 30일이라 며칠 전 계약이 오늘 공개되기도 해요. 한두 건으로 시세 전체를 판단하지는 마세요.', nums, ex2: hi, asOf: `${dKo(M.date)} 공개분 · 국토교통부 실거래로 집예보가 집계` },
      links: [{ t: '오늘 브리핑 보기', href: 'brief/' }, { t: '지도에서 보기', href: 'map/' }], next: '관심 단지를 알려 주시면 같은 평형 최근 거래와 비교해 드릴게요.' };
  }
  /** answer(text, E) — E = { today, news(), market(), loanRates(), fssLoans() }(모두 Promise·공개 자료) → { kind, card, links, next } | null */
  async function answer(text, E) {
    E = E || {};
    const k = topicOf(text); if (!k) return null;
    const today = E.today || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const safe = f => (typeof f === 'function' ? Promise.resolve(f()).catch(() => null) : Promise.resolve(null));
    if (k === 'news') { const [N, M] = await Promise.all([safe(E.news), safe(E.market)]); return newsCard(N, M, today, text); }
    if (k === 'mrate') { const [M, F] = await Promise.all([safe(E.market), safe(E.fssLoans)]); return mortCard(M, F); }
    if (k === 'rate' || k === 'jrate') { const [M, LR, F] = await Promise.all([safe(E.market), k === 'jrate' ? safe(E.loanRates) : null, k === 'jrate' ? safe(E.fssLoans) : null]); return rateCard(M, LR, k, F); }
    if (k === 'deal') return dealCard(await safe(E.market), today);
    return null;
  }
  const API = { topicOf, answer, newsCard, rateCard, mortCard, dealCard };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ANEWS = API;
})(typeof window !== 'undefined' ? window : globalThis);
