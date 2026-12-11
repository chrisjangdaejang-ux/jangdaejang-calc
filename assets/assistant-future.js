/* 내 비서 '미래 계획' 상담 여정(engine #42 — 대표 지시 2026-12-05 10:29)
   "GTX-B 역이 아직 개통 전인데 그 집을 팔려고 하면 → 언제 개통 예정인지, 그래도 더 좋은 지역이 있으면 그쪽으로 이사 가는 게 낫겠다 등
    미래 발표된 계획까지 이야기하고 주의사항까지 검증해 주는 대화"
   흐름('팔까·버틸까·갈아탈까')
     ① 내 집(단지·역·노선·개발 이름) 주변 계획 — 단계·목표 시기(공식 발표·발표 보도만)·지연 이력·확실성·역까지 거리(걸어서·차로 어림)
     ② 꼭 알아 둘 주의사항(assets/future-core.js cautions 규칙)
     ③ 버티기·팔기·갈아타기 장단점(단정·권유 없이 조건별로)
     ④ 집예보가 먼저 묻는 것: 집 수·실제로 산 기간·산 때와 가격·예산·출퇴근하는 곳·가족
     ⑤ 답을 받으면: 팔 때 양도세(assets/assistant-tools.js transfer_tax = tax-engine 그대로) · 비슷한 예산에서 이미 개통했거나 목표가 확실한 대안 2~3곳(역 주변 실거래 시세, 단지 상세 링크 #176) · 확인할 공식 자료
   그 밖: 'GTX 생기면 얼마 오르나요'(예측하지 않음 + 과거 평균·한계) · 없는 노선 · 오타 역·노선 이름(되묻기) · 광고 글 대조 · 재건축 단계 · 신도시 입주
   원칙: 숫자·연도는 자료(data/plans)·도구 결과에서만. 오른다·내린다·사라·팔라 단정 없음. 화면 모양은 assistant-hybrid html(kind vars·card·und·ask·next) 그대로.
   상태(hst — 이 휴대폰 대화 줄 meta.hy): { goal:'future', at, tgt, xy, price, lines[], prof{}, need[] }
   브라우저 window.JDJ_AFUT, node require 둘 다. 시험: node tools/future-plans-test.js */
(function (root) {
  'use strict';
  const FC = () => root.JDJ_FUT_CORE || (typeof require === 'function' ? require('./future-core.js') : null);
  const TL = () => root.JDJ_ATOOLS || (typeof require === 'function' ? require('./assistant-tools.js') : null);
  const won = m => TL().won(m);
  const flat = s => String(s || '').replace(/\s/g, '');

  /* ---------- 고르기 ---------- */
  const PLAN_W = /(gtx|지티엑스|개통|착공|노선|역세권|신설역|새\s*역|새로\s*생기|호재|트램|경전철|연장선|신도시|입주\s*물량|업무지구|국제업무|복합개발|개발\s*(계획|호재|예정|소식)|교통\s*(계획|호재|망)|철도|지하철\s*(이\s*)?(생기|들어|연장|온다|와요)|(재건축|재개발)\s*(단계|어디까지|언제|진행|속도)|정비구역|예타|예비타당성|기본계획|광역급행)/i;
  const SELL_W = /(팔|매도|처분|버틸|버텨|버티|보유할|갖고\s*있|들고\s*있|갈아타|갈아탈|이사|옮길|옮겨|옮기)/;
  const HOW_W = /(얼마나?\s*(오르|올라|뛸|뛰|상승|떨어|내려)|몇\s*(억|%|퍼센트)|오를까|오르나요|오를지|오르겠|올라갈|떨어질|떨어지나|상승할|상승률|프리미엄|수익률|시세\s*차익|가격\s*(이|은)?\s*(얼마나|어떻게)\s*(될|돼|변)|오를\s*것|투자\s*가치)/;
  const AD_W = /(확정|도보\s*\d|분양|문의|☎|010-?\d|매물|급매|선착순|특별\s*혜택|로열층|잔여\s*세대|프리미엄|초역세권)/;
  const BUY_W = /(살까|사도\s*될|매수|사야|사려|들어갈까|들어가도|청약\s*넣)/;
  /** 이 문장이 미래 계획 상담인지 → { kind, lines, areas, st, unk, unv, fz } 또는 null */
  function detect(text, D) {
    const F = FC(), t = String(text || '').trim(); if (!F || !D || t.length < 2 || t.length > 600) return null;
    const lines = F.findLines(D, t), areas = F.findAreas(D, t), unv = F.findUnverified(D, t), unk = F.unknownLine(D, t), fz = lines.length ? null : F.fuzzyLine(D, t);
    const st = F.findStation(D, t), ex = F.existLine(t);
    const planWord = PLAN_W.test(t);
    if (!planWord && !lines.length && /(팔고|팔아서|팔면|매도하고|처분하고).{0,40}(사려|사고|사면|사도|살까|살\s*수|매수|갈아|옮|가면|가려|가도|들어가)/.test(t)) return null;   // 두 단지 갈아타기('은마 팔고 잠실주공5단지 사면 돈 얼마나 남아요?')는 기존 갈아타기 상담(assistant-hybrid) — 단지 이름이 정비구역 이름과 같아도 가로채지 않음
    const askW = /(언제|단계|어디까지|진행|입주|분양|완공|준공|착공|끝나|이주|확정|생기|들어|호재|계획)/.test(t);
    const hit = lines.length || unv || unk || fz || (areas.length && askW) || (st && st.fuzzy && askW) || (planWord && /(주변|근처|인근|우리\s*동네|일대)/.test(t)) || (areas.length && (planWord || SELL_W.test(t) || HOW_W.test(t))) || (st && (planWord || SELL_W.test(t) || HOW_W.test(t))) || (planWord && /(우리\s*집|내\s*집|이\s*집|아파트|단지|동네|역)/.test(t)) || (ex && planWord);
    if (!hit) return null;
    let kind = 'info';
    if ((t.length >= 40 && AD_W.test(t) || t.length >= 22 && /(문의|분양|급매|매물|잔여\s*세대|선착순|☎|010)/.test(t)) && (lines.length || st || unk)) kind = 'ad';
    else if (HOW_W.test(t)) kind = 'how';
    else if (SELL_W.test(t)) kind = 'sell';
    else if (BUY_W.test(t)) kind = 'buy';
    return { kind, lines, areas, st, unk, unv, fz, ex };
  }

  /* ---------- 메시지 조각 ---------- */
  const M = hy => ({ who: 'bot', hy });
  function srcOf(it) { const F = FC(); return F.srcList(it, [].concat(it.stageSrc || [], it.due ? [it.due.src] : [])).filter((s, i, a) => s && s.url && a.findIndex(x => x.url === s.url) === i).map(s => ({ t: `${s.org} — ${s.title}`, url: s.url })); }
  function itemLine(D, it, ctx) {
    const F = FC(), parts = [F.statusLine(D, it)];
    if (it.progress) parts.push(it.progress);
    if (ctx && ctx.st) parts.push(`가까운 역 ${ctx.st.n}역 — 직선 ${F.km(ctx.dm)}, 걸어서 약 ${F.walkMin(ctx.dm)}분·차로 약 ${F.carMin(ctx.dm)}분(어림)${ctx.opened ? ' · 이 역은 이미 개통' : ''}`);
    else if (ctx && ctx.dm != null) parts.push(`직선 ${F.km(ctx.dm)}(걸어서 약 ${F.walkMin(ctx.dm)}분 어림)`);
    parts.push(`확실성: ${F.certainty(it)}`);
    return parts.join(' · ');
  }
  /** 계획 카드: entries = [{ it, dm?, st?, opened? }] */
  function planCard(D, head, entries) {
    const F = FC(), src = [];
    entries.forEach(e => srcOf(e.it).forEach(s => { if (!src.some(x => x.url === s.url)) src.push(s); }));
    return M({ kind: 'vars', tag: '미래 계획', head, items: entries.map(e => ({ t: `${e.it.name} — ${F.stageKo(D, e.it)}`, d: itemLine(D, e.it, e), src: (e.it.src[e.it.due ? e.it.due.src : (e.it.stageSrc || [])[0]] || {}).org || '' })),
      asOf: [`집예보 확인일 ${String(D.checked).replace(/-/g, '.')}${entries.some(e => e.it.checked !== D.checked) ? ` · 정비구역·일부 개발 ${String(D.devmapChecked).replace(/-/g, '.')}` : ''}`], src: src.slice(0, 5) });
  }
  function cautionCard(D, entries) {
    const F = FC(), seen = {}, items = [];
    const LB = { pre: '착공 전 계획', delay: '지연 이력', target: '목표는 목표일 뿐', nodue: '공식 목표 없음', walk: '실제 걷는 거리', stsrc: '역 위치', priced: '이미 가격에 반영됐을 수 있음', noise: '공사 기간 불편', supply: '입주 물량', risk: '알려진 위험', src: '출처·확인일' };
    entries.slice(0, 3).forEach(e => F.cautions(D, e.it, e).forEach(c => { if (seen[c.t]) return; seen[c.t] = 1; items.push({ t: (entries.length > 1 && c.k !== 'priced' && c.k !== 'noise' ? `${e.it.name} · ` : '') + (LB[c.k] || '주의'), d: c.t }); }));
    const order = ['착공 전', '목표', '지연', '공식 목표', '실제 걷는', '역 위치', '알려진', '이미 가격', '공사 기간', '입주', '출처'];
    items.sort((a, b) => order.findIndex(k => a.t.indexOf(k) >= 0) - order.findIndex(k => b.t.indexOf(k) >= 0));
    const srcIt = items.filter(x => /출처/.test(x.t)), rest = items.filter(x => !/출처/.test(x.t));
    return M({ kind: 'vars', tag: '주의사항', head: '꼭 알아 두세요', items: rest.slice(0, 8).concat(srcIt.slice(0, 2)) });
  }
  const OFFICIAL = [
    { t: '국토교통부 보도자료(철도·신도시 발표)', url: 'https://www.molit.go.kr/' },
    { t: '정부 정책브리핑(국토교통부 발표 모음)', url: 'https://www.korea.kr/' },
    { t: '서울시 내 손안에 서울(서울 철도·개발 발표)', url: 'https://mediahub.seoul.go.kr/' },
    { t: '토지이음 고시·공고(사업 기간 변경·실시계획 고시)', url: 'https://www.eum.go.kr/' }
  ];
  /* 정비구역(재개발·재건축)만 묻는 답이면 철도·개통 말 대신 정비사업 말로(engine #176 교차 점검 — '재개발 언제 돼요?'에 '개통 전에 팔까요'가 붙던 것) */
  const zoneOnly = entries => !!(entries && entries.length) && entries.every(e => e && e.it && e.it.zone);
  function officialCard(entries) {
    if (zoneOnly(entries)) {
      const zi = [{ t: '정비사업 단계', d: '재건축·재개발 단계(구역 지정 → 추진위원회 → 조합 설립 → 사업시행 인가 → 관리처분 인가 → 이주·착공)는 구청 고시와 지자체 정비사업 현황으로 확인해요.' },
        { t: '고시·공고', d: '구역 지정·변경·해제와 인가는 토지이음에 고시로 올라와요. 광고나 소문 속 일정은 고시 날짜와 맞는지 보세요.' }];
      const seoul = entries.some(e => /^11/.test(((e.it.sgg || [])[0]) || '') || e.it.region === '서울');
      if (seoul) zi.push({ t: '서울시 정비사업', d: '서울은 ‘정비사업 정보몽땅’과 서울 열린데이터광장 정비사업 추진현황에서 조합·단계·총회 소식을 볼 수 있어요.' });
      return M({ kind: 'vars', tag: '확인할 공식 자료', head: '직접 확인해 볼 곳', items: zi, src: [{ t: '토지이음 고시·공고(구역 지정·변경·인가)', url: 'https://www.eum.go.kr/' }].concat(seoul ? [{ t: '서울시 정비사업 정보몽땅', url: 'https://cleanup.seoul.go.kr/' }] : []) });
    }
    const items = [{ t: '국토교통부·국가철도공단 발표', d: '노선 단계·착공·개통 목표는 국토교통부 보도자료와 정부 정책브리핑에서 가장 먼저 나와요.' },
      { t: '고시·공고', d: '사업 기간이 바뀌면 토지이음에 변경 고시가 올라와요. 광고 속 일정은 고시 날짜와 맞는지 보세요.' }];
    if (entries.some(e => /^11/.test(((e.it.sgg || [])[0]) || '') || e.it.region === '서울')) items.push({ t: '서울시 발표', d: '서울 노선·개발·정비사업은 서울시 ‘내 손안에 서울’과 서울시 보도자료로 확인해요.' });
    if (entries.some(e => e.it.zone)) items.push({ t: '정비사업 단계', d: '재건축·재개발 단계는 서울시 정비사업 추진현황(열린데이터광장)과 구청 고시로 확인해요.' });
    return M({ kind: 'vars', tag: '확인할 공식 자료', head: '직접 확인해 볼 곳', items, src: OFFICIAL });
  }
  function choicesCard(D, entries) {
    const it = (entries[0] || {}).it, F = FC(); if (!it) return null;
    const pre = (F.RANK[it.stage] || 1) <= 3, dl = (it.delays || []).length;
    const tgt = it.due ? `목표(${it.due.say})` : '공식 목표 시기 없음';
    if (zoneOnly(entries)) return M({ kind: 'vars', tag: '선택지', head: '버티기 · 팔기 · 갈아타기 — 이렇게 달라요', items: [
      { t: '버티기(계속 보유)', d: `좋은 점: 사업이 진행되면 새 아파트를 받을 권리(입주권)로 이어질 수 있어요(지금 ${F.stageKo(D, it)}, ${tgt}). 주의: ${pre ? '조합 설립·인가 전이라 늦어지거나 멈출 수 있고, ' : ''}분담금이 생길 수 있고, 이주 뒤에는 몇 년 동안 직접 살거나 세를 줄 수 없어요. 소식이 이미 가격에 반영됐을 수도 있어요.` },
      { t: '지금 팔기', d: '좋은 점: 사업 일정·분담금 불확실성에서 벗어나요. 주의: 양도세는 보유·실제로 산 기간에 따라 크게 달라져요(1주택 비과세 요건 등) — 아래에서 계산해 드려요. 단계가 오르면 받을 수 있었던 차익은 포기하게 돼요.' },
      { t: '갈아타기', d: '좋은 점: 단계가 더 앞선 구역이나 이미 지은 새 아파트로 옮겨 기다리는 시간을 줄일 수 있어요. 주의: 취득세·중개보수·이사 비용이 들고, 투기과열지구에서는 재건축은 조합 설립 인가 뒤, 재개발은 관리처분 인가 뒤에 산 집이면 원칙적으로 조합원 자격(입주권)을 넘겨받지 못하니(예외 있음) 옮길 곳 단계를 꼭 확인하세요.' }
    ], assume: ['어느 쪽이 낫다고 단정하지 않아요 — 집 수·실제로 산 기간·예산·분담금 감당 여력·가족에 따라 답이 달라져요'] });
    return M({ kind: 'vars', tag: '선택지', head: '버티기 · 팔기 · 갈아타기 — 이렇게 달라요', items: [
      { t: '버티기(계속 보유)', d: `좋은 점: 계획이 실현되면 출퇴근이 편해지고 동네 수요가 늘 수 있어요(${tgt}). 주의: ${pre ? '착공 전이라 늦어지거나 바뀔 수 있고, ' : ''}${dl ? `이미 ${dl}번 미뤄진 이력이 있고, ` : ''}보유세·대출 이자를 기다리는 동안 계속 내야 해요. 소식이 이미 가격에 반영됐을 수도 있어요.` },
      { t: '지금 팔기', d: '좋은 점: 일정 불확실성에서 벗어나고 자금 계획을 지금 확정할 수 있어요. 주의: 양도세는 보유·실제로 산 기간에 따라 크게 달라져요(1주택 비과세 요건 등) — 아래에서 계산해 드려요. 개통 뒤 생활 편의는 누리지 못해요.' },
      { t: '갈아타기', d: '좋은 점: 비슷한 예산으로 이미 개통했거나 목표가 더 확실한 곳으로 옮길 수 있어요. 주의: 취득세·중개보수·이사 비용이 들고, 옮길 곳의 학교·출퇴근도 따로 따져 봐야 해요.' }
    ], assume: ['어느 쪽이 낫다고 단정하지 않아요 — 집 수·실제로 산 기간·예산·출퇴근·가족에 따라 답이 달라져요'] });
  }
  const ASK_Q = [['~1주택이에요', '1주택이에요'], ['~2주택 이상이에요', '2주택 이상이에요'], ['~출퇴근은 강남역이에요', '출퇴근은 강남역이에요(예시)']];
  function askCard(need) {
    const KO = { hh: '우리 세대 집 수(1채·2채 이상)', live: '이 집에 실제로 산 기간', acq: '산 때와 산 가격(양도세 계산용)', budget: '갈아탈 때 예산(대출 포함)', work: '출퇴근하는 곳(역·동네 이름)', family: '가족(아이 학교·부모님 등)' };
    return M({ kind: 'ask', why: '이걸 여쭤보는 이유: 집 수·실제로 산 기간에 따라 팔 때 양도세가 0원(1주택 비과세)일 수도, 수천만~수억 원일 수도 있고, 예산·출퇴근에 따라 갈아탈 곳 후보가 달라져요', t: `더 정확히 비교해 드릴게요. 아는 것만 한 문장으로 알려 주세요 — ${need.map(k => KO[k]).filter(Boolean).join(' · ')}. 예: ‘1주택이고 ○○년에 5억에 사서 쭉 살았어요, 예산 7억, 출퇴근은 강남역, 초등학생 아이 하나’`, quick: ASK_Q });
  }
  /* 정비구역 계획이면 그 구역 페이지(villa/z/<구역 id>/ — 단계 이력·고시·사업 정보)로 바로 가는 링크(engine #176, 기존 화면 유지) */
  function zoneLinks(entries, max) {
    return (entries || []).filter(e => e && e.it && e.it.zone && /^zone_/.test(e.it.id || '')).slice(0, max || 1)
      .map(e => ({ t: `${(e.it.alias || [])[0] || e.it.name} 구역 정보 보기(단계 이력·고시)`, href: `villa/z/${encodeURIComponent(e.it.id.slice(5))}/` }));
  }
  function nextCard(head, links, quick) { return M({ kind: 'next', head, links: (links || []).filter(l => l && l.href).slice(0, 4), quick: quick || [] }); }

  /* ---------- 대상 정하기 ---------- */
  /** 글 → { entries, head, xy, tgt, danji, price } */
  async function target(text, d, E) {
    const F = FC(), D = E.future.D, T = TL();
    /* 단지 이름이 있으면(노선·역·개발 이름이 아닌 것) 단지 → 위치 → 반경 안 계획 */
    let danji = null, xy = null, price = null, said = '';
    const dn = T.danjiText ? T.danjiText(text, E.A) : { name: '' };
    /* 단지 이름 부분: '○○ 주변 개발 계획'처럼 뒤에 붙은 말은 떼고 찾아요 */
    let nm = String(dn.name || '').replace(/\s*(주변|근처|인근|일대|역세권|교통|개발|호재|계획|갖고|들고|있는데|인데|살고|소유|아직|개통|착공|팔|버틸|갈아).*$/, '').trim();
    d.lines.forEach(L => [L.name].concat(L.alias || []).forEach(a => { const i = nm.toLowerCase().indexOf(String(a).toLowerCase()); if (i > 0) nm = nm.slice(0, i).trim(); }));
    nm = nm.replace(/\s*(gtx|지티엑스)\S*$/i, '').trim();
    const nmLooksPlan = !nm || F.findLines(D, nm).length || F.findAreas(D, nm).some(A => A.zone === 0) || /(gtx|지티엑스|노선|신도시|트램|경전철)/i.test(nm) || F.findStation(D, nm + '역') && F.findStation(D, nm + '역').said === nm;
    if (!nmLooksPlan && E.findDanji && (/(아파트|단지|자이|래미안|푸르지오|힐스테이트|아이파크|롯데캐슬|e편한|이편한|더샵|센트레빌|주공|현대|삼성|우성|한신|대림|두산|위브|SK|sk|파크|타운|빌|마을|리오|시티|캐슬|플레이스|드림|스타)/.test(text) || !d.lines.length && !d.st && !d.areas.length)) {
      try { const r = await E.findDanji(nm); if (r && r.pick && !(r.loose && (d.areas.length || d.lines.length || d.st))) danji = Object.assign({}, r.pick, { gu: E.sggName ? E.sggName(r.pick.code) : '' }); } catch (e) { danji = null; }
      if (danji && E.future.xyOf) { try { xy = await E.future.xyOf(danji); } catch (e) { xy = null; } }
      if (danji) { try { const p = await T.run({ id: 'p', tool: 'recent_trades', args: { danji: { code: danji.code, dong: danji.dong, apt: danji.apt, jibun: danji.jibun } } }, E); if (p && p.ok) price = { v: p.value.price, band: p.value.band, at: p.value.at, asOf: p.asOf }; } catch (e) { price = null; } }
    }
    let entries = [], head = '';
    if (danji && xy) {
      const n = F.near(D, xy);
      entries = n.lines.map(x => ({ it: x.L, dm: x.dm, st: x.st, opened: !!x.opened })).concat(n.areas.map(a => ({ it: a.A, dm: a.dm })));
      /* 글에 노선 이름도 있으면 그 노선을 맨 앞에(반경 밖이어도) */
      d.lines.forEach(L => { if (!entries.some(e => e.it === L)) { const s = (L.stations || []).filter(s => s.xy).map(s => ({ s, dm: F.hav(xy, s.xy) })).sort((a, b) => a.dm - b.dm)[0]; entries.unshift(s ? { it: L, dm: s.dm, st: s.s } : { it: L }); } else { const i = entries.findIndex(e => e.it === L); entries.unshift(entries.splice(i, 1)[0]); } });
      d.areas.slice().reverse().forEach(A => { const i = entries.findIndex(e => e.it === A); if (i >= 0) entries.unshift(entries.splice(i, 1)[0]); else entries.unshift({ it: A, dm: A.at ? F.hav(xy, A.at) : null }); });
      head = `${danji.apt} 주변 미래 계획`; said = danji.apt;
    } else if (d.st && d.st.s) {
      xy = d.st.s.xy; said = d.st.s.n + '역';
      const own = d.st.s.lines.map(x => ({ it: x.L, dm: 0, st: { n: d.st.s.n, xy: d.st.s.xy, basis: ((x.L.stations || []).find(s => s.n === d.st.s.n) || {}).basis }, opened: x.st === 'open' && (F.RANK[x.L.stage] || 0) >= 5, onLine: 1 }));
      const n = xy ? F.near(D, xy, { rLine: 1500 }) : { lines: [], areas: [] };
      entries = own.concat(n.lines.filter(x => !own.some(o => o.it === x.L)).map(x => ({ it: x.L, dm: x.dm, st: x.st }))).concat(n.areas.map(a => ({ it: a.A, dm: a.dm })));
      d.lines.forEach(L => { if (!entries.some(e => e.it === L)) entries.unshift({ it: L }); });
      d.areas.forEach(A => { if (!entries.some(e => e.it === A)) entries.push({ it: A }); });
      entries.forEach(e => { if (e.onLine) { delete e.dm; delete e.st; } });
      head = `${d.st.s.n}역 주변 미래 계획`;
    } else if (d.lines.length) {
      entries = d.lines.map(L => ({ it: L })); head = d.lines.length === 1 ? `${d.lines[0].name} 지금 단계` : `${d.lines.map(L => L.name).join(' · ')} 지금 단계`;
    } else if (d.areas.length) {
      entries = d.areas.slice(0, 3).map(A => ({ it: A })); head = d.areas.length === 1 ? `${d.areas[0].name} 지금 단계` : '찾은 개발·정비 계획';
      xy = d.areas[0].at || null;
    }
    return { entries: entries.slice(0, 5), head, xy, danji, price, said };
  }

  /* ---------- 처음 질문 ---------- */
  async function start(text, E, d) {
    const F = FC(), D = E.future.D, msgs = [], t = String(text || '');
    if (d.unv) { msgs.push(M({ kind: 'ask', why: '이걸 여쭤보는 이유: 집예보는 국토교통부·지자체 공식 발표로 확인된 계획만 일정을 말씀드려서, 확인된 노선·역 이름으로 다시 찾아보려고요', t: `‘${d.unv.name}’은(는) 집예보가 아직 공식 원문으로 확인하지 못한 계획이에요(${d.unv.why}). 확인되지 않은 일정은 말씀드리지 않을게요. 국토교통부·지자체 발표로 확인하시거나, 다른 노선·역 이름으로 물어봐 주세요.`, quick: [['~GTX-B 개통 언제예요?', 'GTX-B 지금 단계'], ['~신안산선 개통 언제예요?', '신안산선 지금 단계']] })); msgs.push(officialCard([])); return { msgs, hst: null }; }
    if (d.unk && !d.lines.length) {
      const near = (D.lines || []).filter(L => /^gtx/.test(L.id)).map(L => L.name).join('·');
      msgs.push(M({ kind: 'ask', why: '이걸 여쭤보는 이유: 공식 계획 목록에 없는 이름이라, 다른 이름이나 가까운 역으로 찾아야 맞는 일정을 알려 드릴 수 있어요', t: `‘${d.unk}’은(는) 집예보가 확인한 공식 계획 목록에 없어요(국토교통부·지자체 발표 기준). 아직 집예보가 확인하지 못한 계획일 수도 있고, 발표된 적이 없거나 이름이 다를 수도 있어요. 그래서 일정·단계는 말씀드리지 않을게요.${/GTX/.test(d.unk) ? ` 지금 확인된 GTX는 ${near}예요.` : ''} 공식 발표가 없는 노선을 근거로 한 매물 광고는 특히 조심하세요.`, quick: [['~GTX-B 개통 언제예요?', 'GTX-B 지금 단계'], ['~우리 집 주변 개발 계획 알려 주세요', '우리 집 주변 계획']] }));
      return { msgs, hst: null };
    }
    if (d.fz && !d.lines.length) { msgs.push(M({ kind: 'ask', why: '이걸 여쭤보는 이유: 이름이 비슷한 다른 노선의 일정을 잘못 알려 드리지 않으려고 확인해요', t: `혹시 ‘${d.fz.L.name}’을(를) 말씀하신 건가요?`, quick: [['~' + t.replace(d.fz.said, d.fz.L.name), `네, ${d.fz.L.name}`]] })); return { msgs, hst: null }; }
    if (d.st && d.st.fuzzy) { msgs.push(M({ kind: 'ask', why: '이걸 여쭤보는 이유: 이름이 비슷한 다른 역의 계획을 잘못 알려 드리지 않으려고 확인해요', t: `혹시 ‘${d.st.s.n}역’을 말씀하신 건가요? 역 이름이 조금 달라 확인할게요.`, quick: [['~' + t.replace(d.st.said, d.st.s.n), `네, ${d.st.s.n}역`]] })); return { msgs, hst: null }; }
    if (d.ex && !d.lines.length && !d.st && !d.areas.length) { msgs.push(M({ kind: 'ask', why: '이걸 여쭤보는 이유: 어느 역 근처인지에 따라 주변의 확인된 계획과 거리가 달라져요', t: `${d.ex}은(는) 이미 운행 중인 노선이에요. 연장·새 역 계획은 집예보가 공식 발표로 확인한 목록에 없어요. 어느 역 근처 집인지 알려 주시면 그 주변 계획을 찾아 드릴게요.`, quick: [] })); return { msgs, hst: null }; }
    if (d.kind === 'ad') {
      const cl = F.claims(D, t), V = { ok: '맞음', diff: '다름', unknown: '확인 불가', warn: '주의' };
      msgs.push(M({ kind: 'vars', tag: '광고 확인', head: '광고 속 교통 호재, 자료와 맞춰 봤어요', items: cl.map(c => ({ t: `${V[c.verdict]} — ${c.claim}`, d: c.t })), assume: ['광고 문구는 공식 발표가 아니에요. 아래 공식 자료로 다시 확인해 주세요'] }));
    }
    const tg = await target(t, d, E);
    if (!tg.entries.length) {
      if (tg.danji && !tg.xy) msgs.push(M({ kind: 'ask', why: '이걸 여쭤보는 이유: 집 위치를 알아야 반경 안의 확인된 계획을 거리로 찾을 수 있어요', t: `${tg.danji.apt}의 위치 자료를 찾지 못해 주변 계획을 거리로 찾을 수 없어요. 가까운 역 이름(예: 부평역)이나 노선 이름(예: GTX-B)으로 물어봐 주세요.`, quick: [] }));
      else if (tg.danji) {
        msgs.push(M({ kind: 'ask', why: '이걸 여쭤보는 이유: 다른 노선 이름으로 찾으면 확인된 계획이 나올 수 있어요', t: `${tg.danji.apt} 반경 2km 안에서 집예보가 확인한 새 철도 계획은 찾지 못했어요(개발 3km·정비구역 1km 안도 없음). 확인 목록에 없다고 계획이 없다는 뜻은 아니니, 궁금한 노선 이름으로 물어봐 주세요.`, quick: [['~GTX-B 개통 언제예요?', 'GTX-B 지금 단계']] }));
        msgs.push(nextCard('더 보기', [{ t: `${tg.danji.apt} 단지 정보 보기(시세·실거래·점수)`, href: TL().danjiHref(tg.danji) }].concat(tg.xy ? [{ t: '지도에서 개발·교통 예정 보기', href: `map/?lat=${tg.xy[1]}&lng=${tg.xy[0]}&z=13` }] : []), []));
      }
      else msgs.push(M({ kind: 'ask', why: '이걸 여쭤보는 이유: 어느 집·역·노선인지에 따라 확인된 계획과 일정이 달라져요', t: '어느 집·역·노선 이야기인지 알려 주세요. 예: ‘부평역 근처 아파트인데 GTX-B 개통 전에 팔까요?’, ‘신안산선 개통 언제예요?’', quick: [['~GTX-B 개통 언제예요?', 'GTX-B 지금 단계'], ['~신안산선 개통 언제예요?', '신안산선 지금 단계']] }));
      return { msgs, hst: null };
    }
    msgs.push(planCard(D, tg.head, tg.entries));
    if (d.kind === 'how') {
      msgs.push(M({ kind: 'vars', tag: '얼마나 오를까?', head: '오를지 내릴지, 얼마인지는 예측해 드리지 않아요', items: [
        { t: '왜 예측하지 않나요', d: '교통 호재로 얼마 오른다는 숫자는 근거가 약해요. 금리·공급·경기와 이미 반영된 기대가 함께 움직여서, 같은 노선이라도 단지마다 결과가 달랐어요.' },
        { t: '과거 효과는요', d: '철도 소식이 집값에 준 영향은 집예보가 취소·지연된 노선까지 넣어 다시 검증하고 있어요. 검증을 통과하기 전에는 숫자를 보여 드리지 않아요. 보통 소식이 개통 전에 먼저 가격에 반영되는 경우가 많다는 점만 기억해 두세요.' },
        { t: '대신 이걸 보세요', d: '① 지금 단계와 목표가 공식 발표인지 ② 미뤄진 이력 ③ 집에서 역까지 실제 걷는 거리 ④ 같은 노선의 이미 개통한 역 주변 시세 흐름(단지 상세 화면)' }
      ].filter(Boolean) }));
    }
    msgs.push(cautionCard(D, tg.entries));
    const hst = { goal: 'future', at: Date.now(), kind: d.kind, tgt: tg.said || tg.head, xy: tg.xy, danji: tg.danji ? { code: tg.danji.code, dong: tg.danji.dong, apt: tg.danji.apt, jibun: tg.danji.jibun, sd: tg.danji.sd } : null,
      price: tg.price, lines: tg.entries.filter(e => e.it.type === 'line').map(e => e.it.id), prof: {}, need: [] };
    const links = [];
    if (tg.danji) links.push({ t: `${tg.danji.apt} 단지 정보 보기(시세·실거래·점수)`, href: TL().danjiHref(tg.danji) });
    zoneLinks(tg.entries, tg.danji ? 1 : 2).forEach(l => links.push(l));
    if (tg.xy) links.push({ t: '지도에서 개발·교통 예정 보기', href: `map/?lat=${tg.xy[1]}&lng=${tg.xy[0]}&z=14` });
    if (d.kind === 'sell' || d.kind === 'buy') {
      if (tg.price) msgs.push(M({ kind: 'card', tag: '내 집 시세', head: `${tg.danji.apt} 최근 실거래`, nums: [{ k: `${tg.price.band} 최근 3개월 중간값`, v: won(tg.price.v) }], asOf: [tg.price.asOf], src: [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }] }));
      msgs.push(choicesCard(D, tg.entries));
      hst.need = ['hh', 'live', 'acq', 'budget', 'work', 'family'];
      msgs.push(askCard(hst.need));
      msgs.push(officialCard(tg.entries));
      links.push({ t: '양도세 계산기', href: 'tax/' });
    } else {
      msgs.push(officialCard(tg.entries));
      msgs.push(nextCard('다음에 함께 볼까요?', links, zoneOnly(tg.entries) ? [['~이 구역 안 집, 지금 팔까요 버틸까요?', '팔까 버틸까 비교']] : [['~이 근처 집, 개통 전에 팔까요 버틸까요?', '팔까 버틸까 비교'], ['~비슷한 예산에 이미 개통한 곳은 어디예요?', '이미 개통한 대안 지역']]));
      if (d.kind !== 'how') hst.need = ['budget'];
      return { msgs, hst };
    }
    msgs.push(nextCard('더 보기', links, []));
    return { msgs, hst };
  }

  /* ---------- 이어지는 답(집 수·산 기간·예산·출퇴근·가족) ---------- */
  function profOf(text, E) {
    const t = String(text || ''), f = flat(t), G = E.G, p = {};
    if (/(1주택|한채|1채|집하나|이집하나|이거하나|이집만|무주택)/.test(f)) p.hh = 1; else if (/(2주택|두채|2채)/.test(f)) p.hh = 2; else if (/(3주택|세채|3채|다주택)/.test(f)) p.hh = 3;
    const ry = /(\d{1,2})\s*년\s*(동안\s*|째\s*)?(살|거주|실거주)/.exec(t) || /(거주|살았|실거주)\D{0,6}(\d{1,2})\s*년/.exec(t);
    if (ry) p.live = +(/^\d+$/.test(ry[1]) ? ry[1] : ry[2]); else if (/(쭉살|계속살|산날부터|입주때부터)/.test(f)) p.live = 'acq'; else if (/(안살|세줬|전세줬|월세줬|거주안)/.test(f)) p.live = 0;
    const ay = /(20\d\d|19\d\d)\s*년\s*(?:(\d{1,2})\s*월)?\s*(에|쯤)?\s*[^.]{0,12}?(샀|사서|사고|산\s|매수|구입|분양|취득|입주)/.exec(t);
    if (ay) p.acq = ay[2] ? `${ay[1]}-${String(ay[2]).padStart(2, '0')}` : ay[1];
    const ms = G ? G.moneys(t) : [];
    ms.forEach(m => {
      const before = t.slice(Math.max(0, m.i - 8), m.i).replace(/\s/g, ''), after = t.slice(m.i + m.s.length, m.i + m.s.length + 8).replace(/\s/g, '');
      if (/(예산|갈아탈|옮길|살집|사려는|가용|자금)\S{0,3}$/.test(before) || /^(까지|정도)?(예산|으로갈아|짜리로|로갈아|이하로)/.test(after)) p.budget = m.v;
      else if (/^(에|주고)?(샀|사서|사고|산|매수|구입|분양|취득)/.test(after) || /(산가격|매수가|분양가|취득가)\S{0,2}$/.test(before)) p.acqp = m.v;
      else if (/^(에|이면|정도면|쯤)?(팔|매도)/.test(after) || /(파는|매도가|팔면|호가)\S{0,2}$/.test(before)) p.salep = m.v;
    });
    if (!p.budget) { const b = /예산\D{0,4}(\d+)\s*억/.exec(t); if (b) p.budget = +b[1] * 10000; }
    const F = FC(), D = E.future.D;
    const wk = /(출퇴근|직장|회사|일터|근무)[^.]{0,20}/.exec(t);
    if (wk) { const s = F.findStation(D, wk[0]); if (s && s.s && s.s.xy) p.work = { n: s.s.n + '역', xy: s.s.xy, fuzzy: s.fuzzy }; else { const w = /(?:출퇴근|직장|회사|일터|근무)\S*\s*(?:은|는|이|가)?\s*([가-힣]{2,8})/.exec(wk[0]); if (w) p.work = { n: w[1], xy: null }; } }
    const fam = []; if (/(아이|자녀|애가|아들|딸|초등|중학|고등|학교)/.test(f)) fam.push('아이 학교'); if (/(부모님|어머니|아버지|노부모)/.test(f)) fam.push('부모님'); if (/(신혼|맞벌이|부부)/.test(f)) fam.push('부부'); if (/(혼자|1인)/.test(f)) fam.push('1인 가구');
    if (fam.length) p.family = fam;
    return p;
  }
  const FOLLOW_W = /(주택|채|살았|거주|예산|출퇴근|직장|회사|샀|매수|아이|자녀|부모|신혼|혼자|억)/;
  async function follow(text, hst, E, force) {
    const F = FC(), D = E.future.D, T = TL(), t = String(text || '');
    const p = profOf(t, E); if (!Object.keys(p).length && !force) return null;
    const P = Object.assign({}, hst.prof || {}, p); hst.prof = P; hst.at = Date.now();
    const msgs = [];
    const und = [P.hh ? `우리 세대 집: ${P.hh === 3 ? '3채 이상' : P.hh + '채'}` : '', P.live != null ? `실제로 산 기간: ${P.live === 'acq' ? '산 날부터 쭉' : P.live + '년'}` : '', P.acq ? `산 때: ${P.acq}` : '', P.acqp ? `산 가격: ${won(P.acqp)}` : '', P.budget ? `갈아탈 예산: ${won(P.budget)}` : '', P.work ? `출퇴근: ${P.work.n}${P.work.fuzzy ? '(비슷한 이름으로 찾음)' : ''}` : '', P.family ? `가족: ${P.family.join('·')}` : ''].filter(Boolean);
    if (und.length) msgs.push(M({ kind: 'und', items: und, fix: '예산은 8억이에요' }));
    /* ① 팔 때 세금 — 필요한 칸이 다 있으면 tax-engine 그대로 */
    const sale = P.salep || (hst.price && hst.price.v) || null;
    if (P.hh && P.acq && P.acqp && sale && P.live != null) {
      const args = { acq: String(P.acq), acqp: P.acqp, salep: sale, hh: Math.min(3, P.hh) };
      if (P.live === 'acq') args.live = 'acq'; else args.rs_months = Math.min(720, (+P.live || 0) * 12);
      if (hst.danji) { args.code = hst.danji.code; if (E.sggName) args.gu = E.sggName(hst.danji.code) || undefined; }
      const r = await T.run({ id: 'tx', tool: 'transfer_tax', args }, E);
      const none = r && r.ok && !(r.value.total > 0);
      if (r && r.ok) msgs.push(M({ kind: 'card', tag: '팔 때 세금', head: none ? `오늘 판다면 양도세 없음${r.value.exempt === 'full' ? ' — 1세대 1주택 비과세 요건에 맞는 계산이에요' : ''}` : `오늘 판다면 양도세(지방소득세 포함) 약 ${won(r.value.total)}`, nums: [{ k: '양도세(지방소득세 포함)', v: none ? '없음' : won(r.value.total) }, { k: '차익', v: won(r.value.gain) }, { k: '보유 기간', v: `${r.value.holdY}년` }, { k: '파는 값(가정)', v: won(sale), s: P.salep ? '말씀하신 값' : '최근 3개월 실거래 중간값' }],
        asOf: [r.asOf], assume: r.assume.concat(['파는 시점이 2년·3년 보유·거주 기준일을 넘기면 세금이 크게 달라질 수 있어요 — 양도세 계산기에서 날짜를 바꿔 보세요']), src: r.src }));
    } else {
      const miss = [!P.hh ? '집 수' : '', !P.acq ? '산 때' : '', !P.acqp ? '산 가격' : '', P.live == null ? '실제로 산 기간' : '', !sale ? '팔 가격' : ''].filter(Boolean);
      msgs.push(M({ kind: 'ask', why: '이걸 여쭤보는 이유: 1주택이면 보유·실제로 산 기간에 따라 양도세가 0원일 수도, 수천만~수억 원일 수도 있어서 이 값이 있어야 팔 때 남는 돈을 계산해요', t: `팔 때 양도세를 계산하려면 ${miss.join('·')}을(를) 더 알려 주세요. 1주택은 보유·실제로 산 기간에 따라 세금이 없을 수도, 크게 달라질 수도 있어요.`, quick: [] }));
    }
    /* ② 대안 지역 — 예산(또는 지금 집 시세)과 비슷한 시세, 이미 개통·목표 확실한 역 우선 */
    const base = P.budget || (hst.price && hst.price.v) || null;
    if (base) {
      const A = F.alts(D, E.future.SP, { price: base, budget: !!P.budget, home: hst.xy, commute: P.work && P.work.xy, exclude: (hst.lines || []).filter(id => { const L = D.lines.find(x => x.id === id); return L && (F.RANK[L.stage] || 0) < 5; }) });
      if (A.length) {
        msgs.push(M({ kind: 'vars', tag: '대안 지역', head: `${P.budget ? '예산' : '지금 집 시세'}(${won(base)})과 비슷한 곳 중 교통이 이미 있거나 목표가 확실한 곳`, items: A.map(a => ({ t: `${a.n}역 주변 — ${a.plan.say}`, d: `84㎡대 중간 시세 약 ${won(a.price)}(역 800m 안 ${a.cnt}개 단지, ${a.band === '84㎡대' ? '' : a.band + ' · '}최근 3개월 실거래) · 예산에 가까운 단지 ${a.top[0][3]} ${won(a.top[0][5])}(역까지 직선 ${F.km(a.top[0][6])})${a.dWork != null ? ` · 출퇴근지까지 직선 ${F.km(a.dWork)}` : ''}${a.dHome != null ? ` · 지금 집에서 직선 ${F.km(a.dHome)}` : ''}` })),
          asOf: [`실거래 ${String(E.future.SP.dataTo || '').replace(/(\d{4})(\d\d)/, '$1년 $2월')}까지(자료 ${E.future.SP.asof || ''})`], assume: ['추천이 아니라 같은 예산대에서 비교해 볼 만한 곳이에요 — 학교·생활·단지 상태는 단지 정보에서 꼭 확인하세요', P.family && P.family.indexOf('아이 학교') >= 0 ? '아이가 있으면 학교 배정·통학 거리를 먼저 확인하세요' : '', P.work ? '' : '출퇴근하는 곳을 알려 주시면 그 가까운 곳 위주로 다시 골라 드려요'].filter(Boolean),
          src: [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }] }));
        msgs.push(nextCard('대안 지역 단지 자세히 보기', A.map(a => ({ t: `${a.top[0][3]}(${a.n}역) 단지 정보`, href: T.danjiHref({ code: a.top[0][0], dong: a.top[0][1], jibun: a.top[0][2], apt: a.top[0][3], sd: a.top[0][7] }, a.top[0][4]) })).concat(hst.danji ? [{ t: `${hst.danji.apt} 단지 정보`, href: T.danjiHref(hst.danji) }] : []), []));
      } else msgs.push(M({ kind: 'ask', why: '이걸 여쭤보는 이유: 예산이나 지역을 조금 넓히면 비교할 만한 역 주변 단지가 생길 수 있어요', t: `${won(base)} 안팎에서 비교할 만한 역 주변(단지 3곳 이상)을 찾지 못했어요. 예산을 조금 넓혀 말씀해 주시거나 원하는 지역을 알려 주세요.`, quick: [] }));
    }
    hst.need = ['hh', 'live', 'acq', 'budget', 'work', 'family'].filter(k => (k === 'acq' ? !(P.acq && P.acqp) : P[k] == null));
    if (hst.need.length && hst.need.length < 6) msgs.push(askCard(hst.need.slice(0, 3)));
    const its = (hst.lines || []).map(id => D.lines.find(x => x.id === id)).filter(Boolean).map(it => ({ it }));
    msgs.push(officialCard(its));
    return { msgs, hst };
  }

  /** 부르는 쪽(assistant-hybrid handle): 미래 계획 상담이면 { msgs, hst, trace }, 아니면 null */
  async function maybe(text, hst, E) {
    if (!E || !E.future || !E.future.D) return null;
    const t = String(text || '').trim(), D = E.future.D;
    const live = hst && hst.goal === 'future' && Date.now() - (hst.at || 0) < 3 * 864e5;
    const d = detect(t, D);
    if (live && (!d || !d.lines.length && !d.areas.length && !(d.st && !d.st.fuzzy && /역/.test(t))) && FOLLOW_W.test(t)) {
      const r = await follow(t, JSON.parse(JSON.stringify(hst)), E); if (r) return Object.assign(r, { trace: { future: 'follow' } });
    }
    if (live && /(팔까|버틸까|비교|이미\s*개통한|대안|비슷한\s*예산)/.test(t) && (!d || !d.lines.length && !d.areas.length && !d.st)) {
      if (/(이미\s*개통한|대안|비슷한\s*예산)/.test(t)) {
        const h2 = JSON.parse(JSON.stringify(hst));
        if (!h2.price && !(h2.prof || {}).budget) { h2.need = ['budget', 'work']; h2.at = Date.now(); return { msgs: [askCard(['budget', 'work'])], hst: h2, trace: { future: 'ask' } }; }
        const r = await follow(t, h2, E, true); if (r) return Object.assign(r, { trace: { future: 'alts' } });
      }
      const d2 = detect(`${hst.tgt} ${t}`, D); if (d2) { d2.kind = 'sell'; const r = await start(`${hst.tgt} ${t}`, E, d2); return Object.assign(r, { trace: { future: 'start', kind: 'sell' } }); }
    }
    if (!d) return null;
    const r = await start(t, E, d);
    return Object.assign(r, { trace: { future: 'start', kind: d.kind } });
  }

  const API = { detect, start, follow, maybe, profOf, target, OFFICIAL, PLAN_W, HOW_W };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_AFUT = API;
})(typeof window !== 'undefined' ? window : globalThis);
