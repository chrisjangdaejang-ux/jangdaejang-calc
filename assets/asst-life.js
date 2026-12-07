/* 내 비서·길잡이 '관리비 · 가까운 대형마트 · 공매 물건' 상담(engine 44 문서 78·75·81번, 대표 12/7 19:52 활용신청 자료)
   "은마 관리비 얼마예요?" · "헬리오시티 근처 대형마트 있어요?" · "송파구 공매 물건 있어요?" → 정해진 순서로 바로 답(비용 0원, 바깥 전송 없음)
     관리비: 단지 찾기(ask.js find — 오타·후보 여럿이면 되묻기) → 공개 data/kcost/{시·도}.json(assets/kcost-view.js) → ㎡당·평형 어림·장기수선충당금·구 가운데값
     대형마트: 단지 찾기 → 공개 data/life/{시·도}.json m 칸(assets/life-view.js, 행정안전부 생활_대규모점포 직선 거리)
     공매: 지역(구·시·군 — 없으면 이유와 함께 되묻기) → 공개 data/region/onbid.json(assets/onbid-view.js, 온비드 공고목록)
   원칙: 자료에 있는 숫자만. 없으면 '아직 자료가 없어요'(지어내지 않음). 사라·팔라·오른다는 말 없음. 세금·대출·청약 질문은 가로채지 않음.
   화면 모양: 길잡이 카드(assets/guide.js — head·ex·nums·ex2·asOf) · 링크(기존 단지 상세·지역 분석).
   window.JDJ_ALIFE / node require — 시험 tools/kcost-test.js · 채점 tools/assistant-eval/cases-life.json */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? require(p) : null);
  const KC = () => root.JDJ_KCOST || req('./kcost-view.js');
  const OB = () => root.JDJ_ONBID || req('./onbid-view.js');
  const LV = () => root.JDJ_LIFE || req('./life-view.js');
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  let FETCH = typeof fetch === 'function' ? (u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)) : (() => Promise.resolve(null));
  const LC = {};
  function setFetch(f) { FETCH = f; for (const k in LC) delete LC[k]; const k = KC(); if (k) k.setFetch(f); const o = OB(); if (o) o.setFetch(f); }
  const DATA = () => JB.DATA + 'data/';
  const n0 = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const mText = m => m >= 1000 ? (m % 1000 ? `${(m / 1000).toFixed(1)}km` : `${m / 1000}km`) : `${m}m`;

  const COST = /(관리비|관리\s*비용|장기\s*수선\s*충당금|장충금|수선\s*충당금)/;
  const MART = /(대형\s*마트|마트|백화점|쇼핑몰|쇼핑\s*센터|아울렛|이마트|홈플러스|롯데마트|코스트코|트레이더스)/;
  const MARTQ = /(가까|근처|주변|거리|있어|있나|있는|있을|어디|몇\s*분|걸어|멀어|멀|편해|편리|장보)/;
  const AUC = /(공매|온비드|경매)/;
  const AUCQ = /(있어|있나|있는|있을|나왔|나온|몇\s*건|얼마나|알려|보여|찾아|궁금|물건|매물|목록|어디|많아|진행)/;
  /* 세금·대출·청약·분양가 계산 같은 고민은 다른 길(길잡이·청약)이 맡음 — '관리비 포함 대출'처럼 섞이면 가로채지 않음 */
  const NOT = /(양도세|취득세|종부세|재산세|세금|비과세|대출|주담대|가점|당첨|청약|분담금|이주비|조합원|증여|상속|낙찰\s*받으면\s*세금)/;
  /** 질문 종류 → 'cost' | 'mart' | 'auction' | '' */
  function topicOf(text) {
    const t = String(text || ''); if (t.length < 3 || t.length > 200) return '';
    if (NOT.test(t)) return '';
    if (COST.test(t)) return 'cost';
    if (AUC.test(t) && AUCQ.test(t)) return 'auction';
    if (MART.test(t) && MARTQ.test(t) && !/(상가|임대료|매출|창업|점포\s*(내|차리))/.test(t)) return 'mart';
    return '';
  }
  const STRIP = /(관리비|관리\s*비용|장기\s*수선\s*충당금|장충금|수선\s*충당금|대형\s*마트|마트|백화점|쇼핑몰|쇼핑\s*센터|아울렛|이마트|홈플러스|롯데마트|코스트코|트레이더스|근처|주변|가까운|가까워요|가깝나요|가까운가요|가까워|거리|한\s*달|매달|월|평균|보통|대략|정도|얼마|나와요|나오나요|나와|나오|예요|에요|인가요|이에요|있어요|있나요|있는지|알려\s*줘요?|알려\s*주세요|궁금해요|궁금|어때요|어떤가요|비싼가요|비싸요|싼가요|편이에요|편인가요|에서|은|는|이|가)/g;
  /** 문장 속 단지 이름 + 평형 힌트 */
  function danjiName(text, AC) {
    AC = AC || root.JDJ_ASK_CORE || req('./ask-core.js');
    const t = String(text || '').replace(STRIP, ' ').replace(/\s+/g, ' ').trim();
    const nt = AC && AC.nameText ? AC.nameText(t) : { name: t, hint: null };
    return { name: (nt.name || '').trim(), hint: nt.hint || null };
  }
  function loadLife(sd) {
    const L = LV(); if (L && L.load && typeof window !== 'undefined') return L.load(DATA(), sd);
    return LC[sd] || (LC[sd] = Promise.resolve(FETCH(DATA() + 'life/' + sd + '.json')).then(j => (j && j.u ? j : null), () => null));
  }
  const WHY_DJ = '이걸 여쭤보는 이유: 관리비·주변 시설은 단지마다 달라서, 어느 단지인지 알아야 그 단지 숫자로 정확히 알려 드려요';
  const WHY_RG = '이걸 여쭤보는 이유: 공매 공고는 물건 주소의 구·시·군으로 나눠 세서, 지역을 알아야 그 동네 공고를 보여 드려요';
  const href = d => `mine/?${d.sd ? 'sd=' + encodeURIComponent(d.sd) + '&' : ''}d=${encodeURIComponent([d.code, d.dong, d.jibun || '', d.apt].join('|'))}&from=asst`;
  const sggName = (E, code) => { const s = ((E && E.ctx && E.ctx.sgg) || (E && E.sggList) || []).find(x => x.code === code); return s ? s.name : ''; };

  /** 답 만들기. E: { G(guide-core), ctx:{sgg, sido}, findDanji(name) → {pick, cands, loose} } → { topic, card, links, ask?, say } | null */
  async function answer(text, E) {
    const topic = topicOf(text); if (!topic) return null;
    E = E || {};
    if (topic === 'auction') {
      const G = E.G, ctx = E.ctx || { sgg: E.sggList || [], sido: E.sidoList || [] };
      const ex = G && G.extract ? G.extract(text, ctx) : null;
      const code = ex && ex.region && /^\d{5}$/.test(ex.region.code || '') ? ex.region.code : '';
      const court = /경매/.test(text) && !/공매|온비드/.test(text);
      if (!code) return { topic, ask: { key: 'region', t: '어느 지역 공매 물건이 궁금하세요? ‘송파구’, ‘수원시 영통구’처럼 구·시 이름을 적어 주세요.', why: WHY_RG }, card: null, links: [] };
      const name = (ex.region.name || sggName(E, code) || '').trim();
      const r = await OB().get(code);
      if (!r) return { topic, card: { head: '공매 공고 자료를 아직 불러오지 못했어요', ex: '잠시 뒤 다시 물어봐 주세요. 온비드 공고를 하루 한 번 새로 받아요.', nums: [] }, links: [{ t: '온비드에서 직접 찾기', href: OB().ONBID, ext: 1 }] };
      const say = OB().say(r, name, court);
      const nums = [{ k: `${name} 입찰 중·예정 공고`, v: `${n0(r.n)}건` }];
      if (r.n) nums.push({ k: '매각 · 임대', v: `${n0(r.sale)} · ${n0(r.lease)}건` });
      nums.push({ k: '전국 부동산 공매 공고', v: `${n0(r.all)}건` });
      const ex2 = r.items.slice(0, 3).map(x => [x.t, `${OB().dt(x.end)} 마감 · ${x.org} · ${x.kind}`]);
      const links = [{ t: `${name} 지역 분석 보기`, href: `map/?m=reg&rg=${code}` }, { t: '온비드에서 공고 보기', href: OB().ONBID, ext: 1 }];
      if (court || /경매/.test(text)) links.push({ t: '대법원 법원경매정보', href: OB().COURT, ext: 1 });
      return { topic, code, r, say, card: { head: `${name} 공매 물건`, ex: say, nums, ex2, asOf: `한국자산관리공사 온비드 공고목록 · ${r.at} 기준` }, links };
    }
    /* 관리비·대형마트: 단지부터 */
    const nm = danjiName(text, E.A);
    if (!nm.name || !E.findDanji) return { topic, ask: { key: 'danji', t: topic === 'cost' ? '어느 단지 관리비가 궁금하세요? ‘은마 관리비’처럼 단지 이름을 적어 주세요.' : '어느 단지 주변이 궁금하세요? ‘헬리오시티 근처 대형마트’처럼 단지 이름을 적어 주세요.', why: WHY_DJ }, card: null, links: [] };
    const f = await E.findDanji(nm.name).catch(() => null);
    if (!f || (!f.pick && !(f.cands || []).length)) return { topic, ask: { key: 'danji', t: `‘${nm.name}’ 단지를 찾지 못했어요. 구·동 이름과 함께 단지 이름을 다시 적어 주세요(예: ‘대치동 은마’).`, why: WHY_DJ }, card: null, links: [] };
    if (!f.pick) {
      const c = f.cands.slice(0, 4);
      return { topic, ask: { key: 'pick', t: `‘${nm.name}’ 이름의 단지가 여러 곳이에요. 어느 단지인가요? ${c.map(d => `${sggName(E, d.code)} ${d.dong} ${d.apt}`.trim()).join(' / ')}`, why: WHY_DJ, cands: c }, card: null, links: [] };
    }
    const d = f.pick, gu = sggName(E, d.code), key = [d.code, d.dong, d.jibun || ''].join('|');
    const loose = f.loose ? `이름이 똑같은 단지가 없어 가장 비슷한 ${gu} ${d.dong} ${d.apt}(으)로 찾았어요. 다른 단지면 알려 주세요. ` : '';
    const L0 = { t: `${d.apt} 시세·실거래 보기`, href: href(d) };
    if (topic === 'cost') {
      const K = KC(), F = await K.load(DATA(), d.sd || E.sdOf && E.sdOf(d.code));
      const o = K.unit(F, key, d.apt), area = nm.hint && nm.hint.area;
      if (!o) return { topic, d, card: { head: `${d.apt} 관리비`, ex: loose + `${d.apt} 관리비 자료는 아직 받지 못했어요. 국토교통부 K-apt 공개 관리비를 하루 약 160단지씩 받는 중이에요(수도권·큰 단지부터). K-apt 누리집에서 바로 확인할 수 있어요.`, nums: [] },
        links: [L0, { t: 'K-apt 공동주택관리정보시스템', href: 'https://www.k-apt.go.kr', ext: 1 }] };
      const e = K.est(o, area), c = K.cmp(o, F, gu);
      const nums = [{ k: '전용 ㎡당 월 관리비', v: `${n0(o.t)}원`, s: `공용 ${n0(o.c)} + 개별 ${n0(o.i)}` }, { k: `전용 ${e.a}㎡ 한 달 어림`, v: `약 ${K.manWon(e.w)}` }];
      if (o.l) nums.push({ k: '장기수선충당금(㎡당)', v: `${n0(o.l)}원`, s: `${e.a}㎡ 월 약 ${K.manWon(e.l)}` });
      if (c) nums.push({ k: `${gu} 가운데값(㎡당)`, v: `${n0(c.med)}원`, s: `단지 ${n0(c.n)}곳` });
      const say = loose + K.say(o, F, area, d.apt, gu);
      return { topic, d, o, say, card: { head: `${d.apt} 관리비`, ex: say, nums: nums.slice(0, 4), ex2: (o.big || []).map(b => [b[0], `㎡당 ${n0(b[1])}원`]), asOf: `국토교통부 K-apt 관리비 공개 · ${K.ymKo(o.ym)} 부과분` },
        links: [L0, { t: 'K-apt 공동주택관리정보시스템', href: 'https://www.k-apt.go.kr', ext: 1 }] };
    }
    /* 대형마트·백화점 */
    const F = await loadLife(d.sd || (E.sdOf && E.sdOf(d.code)));
    const u = F && F.u && F.u[key], m = u && u.m;
    if (!m) return { topic, d, card: { head: `${d.apt} 주변 대형마트·백화점`, ex: loose + `${d.apt} 위치 자료나 대형마트 자료를 아직 정리하지 못했어요. 단지 화면의 학군·생활 칸이 채워지면 같은 숫자로 알려 드릴게요.`, nums: [] }, links: [L0] };
    const W = (F.r && F.r.walk) || 1000, R = (F.r && F.r.mart) || 3000;
    const walkMin = Math.max(1, Math.round(m[2] * 1.3 / 67));     // 직선 × 1.3 ÷ 분당 67m(어림)
    const near = m[1] ? `가장 가까운 곳은 ${m[1]} — 직선 ${mText(m[2])}, 걸어서 약 ${walkMin}분 어림이에요.` : `직선 ${mText(R)} 안에는 영업 중인 대형마트·백화점이 없어요.`;
    const head = m[0] ? `${d.apt}에서 직선 ${mText(W)} 안 대형마트·백화점은 ${n0(m[0])}곳이에요.` : `${d.apt}에서 직선 ${mText(W)} 안에는 대형마트·백화점이 없어요.`;
    const say = loose + `${head} ${near} 행정안전부 대규모점포 인허가 자료(영업 중인 대형마트·백화점·복합쇼핑몰·쇼핑센터) 기준 직선 거리라 실제 걷는 길은 더 길 수 있어요.`;
    const nums = [{ k: `직선 ${mText(W)} 안`, v: `${n0(m[0])}곳` }];
    if (m[1]) nums.push({ k: '가장 가까운 곳', v: mText(m[2]), s: m[1] });
    return { topic, d, say, card: { head: `${d.apt} 주변 대형마트·백화점`, ex: say, nums, asOf: `행정안전부 생활_대규모점포 · ${(F.at && F.at.mart) || ''} 받음` }, links: [L0] };
  }
  /** 되물은 뒤 이어지는 답(지역·단지 이름만 적음)을 앞 질문과 합치기 */
  function follow(prevQ, text) { return `${String(text || '').trim()} ${String(prevQ || '').trim()}`.trim(); }
  const API = { topicOf, danjiName, answer, follow, setFetch, NOT };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ALIFE = API;
})(typeof window !== 'undefined' ? window : globalThis);
