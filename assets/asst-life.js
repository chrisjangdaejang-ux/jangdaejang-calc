/* 내 비서·길잡이 '관리비 · 가까운 대형마트 · 공매 물건' 상담(engine 44 문서 78·75·81번, 대표 12/7 19:52 활용신청 자료)
   "은마 관리비 얼마예요?" · "헬리오시티 근처 대형마트 있어요?" · "송파구 공매 물건 있어요?" → 정해진 순서로 바로 답(비용 0원, 바깥 전송 없음)
     관리비: 단지 찾기(ask.js find — 오타·후보 여럿이면 되묻기) → 공개 data/kcost/{시·도}.json(assets/kcost-view.js) → ㎡당·평형 어림·장기수선충당금·구 가운데값
     대형마트: 단지 찾기 → 공개 data/life/{시·도}.json m 칸(assets/life-view.js, 행정안전부 생활_대규모점포 직선 거리)
     버스정류장(12/10): 단지 찾기 → 단지 좌표(sNN_xy.json) → assets/near-core.js bus(지도 카드·단지 상세·빌라·오피스텔과 같은 계산 — 직선 300·500m 안 개수, 가장 가까운 곳 직선 거리·걸어서 추정)
     주변 생활(12/10): 단지 찾기 → 학군·생활(life) + 가까운 역(station-near) + 버스정류장(near-core) 한 카드. 목적(아이·은퇴·출퇴근)이 보이면 그 항목부터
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
  const NR = () => root.JDJ_NEAR || req('./near-core.js');
  const STN = () => root.JDJ_STN || req('./station-near.js');
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  let FETCH = typeof fetch === 'function' ? (u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)) : (() => Promise.resolve(null));
  const LC = {};
  function setFetch(f) { FETCH = f; for (const k in LC) delete LC[k]; const k = KC(); if (k) k.setFetch(f); const o = OB(); if (o) o.setFetch(f); const n = NR(); if (n) n.setFetch(f); }
  const DATA = () => JB.DATA + 'data/';
  const n0 = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const mText = m => m >= 1000 ? (m % 1000 ? `${(m / 1000).toFixed(1)}km` : `${m / 1000}km`) : `${m}m`;

  const COST = /(관리비|관리\s*비용|장기\s*수선\s*충당금|장충금|수선\s*충당금)/;
  const MART = /(대형\s*마트|마트|백화점|쇼핑몰|쇼핑\s*센터|아울렛|이마트|홈플러스|롯데마트|코스트코|트레이더스)/;
  const MARTQ = /(가까|근처|주변|거리|있어|있나|있는|있을|어디|몇\s*분|걸어|멀어|멀|편해|편리|장보)/;
  const BUS = /(버스|정류장|정류소)/;
  const BUSQ = /(가까|근처|주변|거리|있어|있나|있는|있을|어디|몇|걸어|멀|많|편해|편리|타기|다녀|다니)/;
  const BUSNOT = /(신설|개통|착공|계획|예정|생기|들어오|BRT|노선\s*(바뀌|변경|폐선)|요금)/i;
  const LIFEQ = /(미세먼지|공기\s*질|대기\s*질|주변\s*생활|생활\s*환경|생활\s*편의|편의\s*시설|주변\s*시설|생활\s*인프라|인프라|살기\s*(좋|편|어때|어떤)|주변\s*환경|동네\s*환경)/;
  /* 학교·학군(대표 12/10 12:57 — '○○ 학교 어디로 배정돼?'·'○○ 학군 어때요'가 메뉴 카드로 끝나던 것): 단지 이름이 있을 때만 주변 생활 카드(학교부터).
     단지를 못 찾으면 가로채지 않음(학군 좋은 동네 추천·학교 때문에 이사 고민은 다른 상담 몫) */
  const SCHOOL = /(학교|초등|중학교|고등학교|학군|학원가|배정)/;
  const SCHOOLQ = /(어디|어때|어떤|알려|가까|근처|주변|배정|있어|있나|좋아|좋나|좋은가|궁금|몇|다니|보내|\?)/;
  const SCHOOLNOT = /(추천|찾아|어느\s*(동네|지역|구|곳)|동네\s*(어디|추천)|이사|전학|특목|자사고|입시|수능|정시|수시)/;
  const isSchool = t => SCHOOL.test(t) && SCHOOLQ.test(t) && !SCHOOLNOT.test(t);
  const SCH_STRIP = /(배정\s*(받는|되는)?\s*(초등)?학교|초등학교|중학교|고등학교|학교|학군|학원가|배정돼요?|배정되나요|배정받나요|배정|어디로|어디예요|어디|(?:^|\s)초등(?=\s|$)|(?:^|\s)중학(?=\s|$))/g;
  const AUC = /(공매|온비드|경매)/;
  const AUCQ = /(있어|있나|있는|있을|나왔|나온|몇\s*건|얼마나|알려|보여|찾아|궁금|물건|매물|목록|어디|많아|진행)/;
  /* 세금·대출·청약·분양가 계산 같은 고민은 다른 길(길잡이·청약)이 맡음 — '관리비 포함 대출'처럼 섞이면 가로채지 않음 */
  const NOT = /(양도세|취득세|종부세|재산세|세금|비과세|대출|주담대|가점|당첨|청약|분담금|이주비|조합원|증여|상속|낙찰\s*받으면\s*세금)/;
  /** 질문 종류 → 'cost' | 'mart' | 'auction' | '' */
  const RECO = /(추천|가장|제일|젤|어디가|어디(가|로)?\s*(좋|나아|낫)|어느\s*(동네|지역|단지|아파트|곳)|순위|베스트|top\s*\d|\d+\s*(억|만\s*원)\s*(으로|이면|정도|대|안에서|이하|까지))/i;
  function topicOf(text) {
    const t = String(text || ''); if (t.length < 3 || t.length > 200) return '';
    if (NOT.test(t)) return '';
    /* '서울에서 가장 살기 좋은 아파트 추천해줘'·'전세 10억으로 살기 좋은 동네 어디야'처럼 여러 단지·지역 중에서 골라 달라는 말은
       한 단지의 생활환경 질문이 아님 — 여기서 잡지 않고 추천(AI·지역 순위) 몫으로(대표 12/15 10:30: '서울 가장 살기'를 단지 이름으로 읽음) */
    if (RECO.test(t)) return '';
    if (COST.test(t)) return 'cost';
    if (AUC.test(t) && AUCQ.test(t)) return 'auction';
    if (MART.test(t) && MARTQ.test(t) && !/(상가|임대료|매출|창업|점포\s*(내|차리))/.test(t)) return 'mart';
    if (BUS.test(t) && BUSQ.test(t) && !BUSNOT.test(t)) return 'bus';
    if (LIFEQ.test(t) || isSchool(t)) return 'life';
    return '';
  }
  const STRIP = /(미세먼지|공기\s*질|대기\s*질|공기|주변\s*생활\s*환경|생활\s*환경|생활\s*편의\s*시설|생활\s*편의|편의\s*시설|주변\s*시설|생활\s*인프라|인프라|주변\s*환경|동네\s*환경|살기\s*(좋아요|좋나요|좋은가요|편해요|어때요|어때)|버스\s*정류장|버스\s*정류소|정류장|정류소|버스|아이\s*키우기|(?<![가-힣A-Za-z])아이(?=\s|$|[가를는들랑와의](?:\s|$))|자녀|은퇴|출퇴근|직장인|관리비|관리\s*비용|장기\s*수선\s*충당금|장충금|수선\s*충당금|대형\s*마트|마트|백화점|쇼핑몰|쇼핑\s*센터|아울렛|이마트|홈플러스|롯데마트|코스트코|트레이더스|근처|주변|가까운|가까워요|가깝나요|가까운가요|가까워|거리|한\s*달|매달|평균|보통|대략|정도|얼마|나와요|나오나요|나와|나오|예요|에요|인가요|이에요|있어요|있나요|있는지|알려\s*줘요?|알려\s*주세요|궁금해요|궁금|어때요|어떤가요|비싼가요|비싸요|싼가요|편이에요|편인가요)/g;
  /* 조사(은·는·이·가·에서)와 '월'은 낱말 끝·홀로일 때만 지움 — 전에는 글자 어디서나 지워 '은마'→'마', '은행주공'→'행주공', '월드메르디앙'→'드메르디앙'이 되던 것(12/10 대량 시험) */
  /* 받침에 맞는 조사만 지움 — '반포자이'·'춘천파크자이'의 '이'(받침 없는 글자 뒤 '이'는 조사가 아님)를 지워 '반포자'가 되던 것(12/10 대량 시험) */
  const bat = c => { const k = String(c).charCodeAt(0); return k >= 0xAC00 && k <= 0xD7A3 ? (k - 0xAC00) % 28 > 0 : /[0-9)]/.test(c) ? null : null; };
  const jok = (c, j) => { const b = bat(c); if (j === '에서') return true; if (b === null) return j === '은' || j === '는' ? false : false; return (j === '은' || j === '이') ? b : !b; };
  const PART = /([가-힣A-Za-z0-9)])(은|는|이|가|에서)(?=\s|$)/g, MONTH = /(^|\s)월(?=\s|$)/g;
  /** 문장 속 단지 이름 + 평형 힌트 */
  function danjiName(text, AC) {
    AC = AC || root.JDJ_ASK_CORE || req('./ask-core.js');
    const t = String(text || '').replace(STRIP, ' ').replace(SCH_STRIP, ' ').replace(MONTH, ' ').replace(PART, (m, c, j) => (jok(c, j) ? c : m)).replace(/\s+/g, ' ').trim();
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
    const sch = topic === 'life' && !LIFEQ.test(String(text)) && isSchool(String(text));   // 학교 질문 — 단지를 못 찾으면 다른 상담으로 넘김
    if (sch && (!nm.name || /^[가-힣]{1,5}(동|구|시|군|읍|면)$/.test(nm.name))) return null;   // '대치동 학군 어때요?'(지역)는 동네 상담 몫
    if (!nm.name || !E.findDanji) return { topic, ask: { key: 'danji', t: topic === 'cost' ? '어느 단지 관리비가 궁금하세요? ‘은마 관리비’처럼 단지 이름을 적어 주세요.' : topic === 'bus' ? '어느 단지 주변 버스정류장이 궁금하세요? ‘헬리오시티 근처 버스정류장’처럼 단지 이름을 적어 주세요.' : topic === 'life' ? '어느 단지 주변 생활환경이 궁금하세요? ‘헬리오시티 주변 생활환경’처럼 단지 이름을 적어 주세요.' : '어느 단지 주변이 궁금하세요? ‘헬리오시티 근처 대형마트’처럼 단지 이름을 적어 주세요.', why: WHY_DJ }, card: null, links: [] };
    const f = await E.findDanji(nm.name).catch(() => null);
    if (sch && (!f || (!f.pick && !(f.cands || []).length))) return null;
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
      if (!o) {
        /* 대안(12/10 — 자료 없는 단지도 숫자로): 같은 동 단지들의 ㎡당 관리비 가운데값, 없으면 같은 구 가운데값(5곳 이상) — '이 단지 값이 아닌 추정'으로 분명히 */
        const pre = `${d.code}|${d.dong}|`, near = F && F.u ? Object.keys(F.u).filter(k => k.indexOf(pre) === 0).map(k => F.u[k]).filter(r => r && r[0] > 0) : [];
        const md = a => { const x = a.slice().sort((p, q) => p - q), k = x.length; return k ? (k % 2 ? x[(k - 1) / 2] : Math.round((x[k / 2 - 1] + x[k / 2]) / 2)) : 0; };
        const g = F && F.g && F.g[d.code], useDong = near.length >= 2, per = useDong ? md(near.map(r => r[0])) : (g && g[1] >= 5 ? g[0] : 0);
        if (per > 0) {
          const e = K.est({ t: per }, area), lbl = useDong ? `${d.dong} 단지 ${near.length}곳 가운데값` : `${gu} 단지 ${g[1]}곳 가운데값`;
          const say = loose + `${d.apt} 관리비는 아직 공개 자료를 받지 못했어요. 대신 ${lbl}으로 어림하면 전용 ${e.a}㎡ 한 달 약 ${K.manWon(e.w)}이에요(㎡당 ${n0(per)}원). 이 단지 실제 금액이 아닌 추정이라 난방 방식·연식·세대수에 따라 달라요. K-apt에서 이 단지 실제 금액을 확인할 수 있어요.`;
          return { topic, d, est: 1, say, card: { head: `${d.apt} 관리비(추정)`, ex: say, nums: [{ k: `전용 ${e.a}㎡ 한 달 어림(추정)`, v: `약 ${K.manWon(e.w)}` }, { k: `㎡당 · ${lbl}`, v: `${n0(per)}원` }], asOf: `국토교통부 K-apt 관리비 공개 · ${K.ymKo(F.ym || '')} 부과분 · 이 단지 자료 아님(주변 단지로 추정)` },
            links: [L0, { t: 'K-apt 공동주택관리정보시스템', href: 'https://www.k-apt.go.kr', ext: 1 }] };
        }
      }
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
    if (topic === 'bus' || topic === 'life') return lifeAnswer(topic, text, d, key, loose, L0, E);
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
  /* 목적별 순서(대표 12/10 지시 4번): 아이 → 학교·학원 먼저, 은퇴 → 병원·공원 먼저, 출퇴근 → 역·버스 먼저 */
  const PURPOSE = [['kid', /(아이|자녀|애들|초등|학군|육아|키우|학교|배정|중학|고등학)/, ['배정 초등학교', '가까운 중학교', '학원·교습소', '가까운 고등학교', '공원'], '아이 키우는 집이라면 학교·학원부터 보세요'],
    ['retire', /(은퇴|노후|부모님|어르신|노인|실버)/, ['병원·의원', '가까운 종합병원', '공원', '대형마트·백화점', '가까운 지하철역'], '은퇴 후 사실 집이라면 병원·공원부터 보세요'],
    ['commute', /(출퇴근|직장|회사|통근)/, ['가까운 지하철역', '역 출구', '버스정류장', '버스 노선'], '출퇴근이 중요하면 역·버스부터 보세요']];
  async function xyOf(d, sd) {
    if (!sd) return null;
    const X = await (LC['xy' + sd] || (LC['xy' + sd] = Promise.resolve(FETCH(DATA() + sd + '_xy.json')).then(j => j, () => null)));
    return X && X.xy ? X.xy[[d.code, d.dong, d.jibun || ''].join('|')] || null : null;
  }
  async function lifeAnswer(topic, text, d, key, loose, L0, E) {
    const sd = d.sd || (E.sdOf && E.sdOf(d.code)), N = NR();
    const xy = await xyOf(d, sd).catch(() => null);
    const B = xy && N ? await N.bus(xy, d.code, DATA()).catch(() => null) : null;
    const RL = B && N && N.routeLine ? N.routeLine(B) : '';             // 지나는 버스 노선(국토부 경유정류장 — 정류장 이름으로 맞춤), 없으면 ''
    const busSrc = B ? `${N.busSrc(B)}(직선 거리)${RL ? ' · ' + N.routeSrc(B) : ''}` : '';
    if (topic === 'bus') {
      if (!B) return { topic, d, card: { head: `${d.apt} 주변 버스정류장`, ex: loose + `${d.apt} 위치나 버스정류장 자료를 아직 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.`, nums: [] }, links: [L0] };
      if (B.miss) return { topic, d, say: loose + `${d.apt}가 있는 지역은 공공 버스정류장 자료(버스정보시스템 연계 지역)에 아직 없어 확인하지 못했어요. 정류장이 없다는 뜻은 아니에요.`,
        card: { head: `${d.apt} 주변 버스정류장`, ex: loose + `${d.apt}가 있는 지역은 공공 버스정류장 자료(버스정보시스템 연계 지역)에 아직 없어 확인하지 못했어요. 정류장이 없다는 뜻은 아니에요.`, nums: [], asOf: busSrc }, links: [L0] };
      const head = B.m == null ? `${d.apt}에서 직선 1km 안에는 버스정류장이 없어요.` : `${d.apt}에서 직선 500m 안 버스정류장은 ${n0(B.n5)}곳이에요.`;
      const say = loose + head + (B.m == null ? '' : ` 가장 가까운 곳은 직선 ${N.mTxt(B.m)}로 걸어서 약 ${B.w}분 걸릴 것으로 추정돼요(직선 × 1.3 ÷ 분당 67m).`
        + (RL ? ` ${RL}${N.routeNos(B) ? `(${N.routeNos(B)})` : ''}이에요. 배차 간격·첫차·막차는 공공 자료에 없어 확인하지 못했어요(미확인).` : ' 정류장 이름·지나는 노선·배차 간격은 아직 자료가 없어 알려 드리지 못해요.'));
      const nums = [{ k: '직선 300m 안', v: `${n0(B.n3)}곳` }, { k: '직선 500m 안', v: `${n0(B.n5)}곳` }];
      if (RL && B.rt.k5) nums.push({ k: '500m 안 지나는 노선', v: `${n0(B.rt.list.length)}개`, s: B.rt.u5 ? `정류장 ${B.rt.u5}곳 미확인` : '' });
      if (B.m != null) nums.push({ k: '가장 가까운 정류장', v: `직선 ${N.mTxt(B.m)}`, s: `걸어서 약 ${B.w}분(추정)` });
      return { topic, d, B, say, card: { head: `${d.apt} 주변 버스정류장`, ex: say, nums, asOf: busSrc }, links: [L0, { t: '지도에서 주변 보기', href: `map/?sd=${encodeURIComponent(sd || '')}&d=${encodeURIComponent([d.code, d.dong, d.jibun || '', d.apt].join('|'))}&f=1` }] };
    }
    /* 주변 생활 한 카드 */
    const L = LV(), F = await loadLife(sd), o = F && F.u && F.u[key];
    /* 카드 한 줄은 짧게(휴대폰 한 줄) — 자세한 목록은 단지 상세 '학군·생활 정보'(같은 life 자료) */
    const mt = m => (N ? N.mTxt(m) : m + 'm'), rows = [];
    if (o) {
      if (o.e && o.e.length) rows.push(['배정 초등학교', o.e.length > 1 ? `${o.e[0]} 등 ${o.e.length}곳 중` : o.e[0]]);
      if (o.sc && o.sc.length) rows.push(['가까운 중학교', `${o.sc[0][0]} 직선 ${mt(o.sc[0][1])}`]);
      if (o.hs && o.hs.length) rows.push(['가까운 고등학교', `${o.hs[0][0]} 직선 ${mt(o.hs[0][1])}`]);
      if (o.a) rows.push(['학원·교습소', `500m 안 ${n0(o.a[0])}곳 · 1km 안 ${n0(o.a[1])}곳`]);
      if (o.h) rows.push(['병원·의원', `1km 안 ${n0(o.h[0])}곳`]);
      if (o.h && o.h[1]) rows.push(['가까운 종합병원', `${o.h[1]} 직선 ${mt(o.h[2])}`]);
      if (o.p) rows.push(['공원', o.p[2] ? `${o.p[2]} 직선 ${mt(o.p[3])}` : '1km 안 도시공원 없음']);
      if (o.m && o.m[1]) rows.push(['대형마트·백화점', `${String(o.m[1]).replace(/\(.*\)$/, '')} 직선 ${mt(o.m[2])}`]);
    }
    const S = STN();
    let st = [];
    if (S && xy && sd) { const P = await S.load(DATA(), sd, u => FETCH(u)).catch(() => null); st = P ? S.nearest(P, xy, { n: 2 }) : []; }
    const [EX, AIR] = N && xy ? await Promise.all([N.exits(DATA()).catch(() => null), N.air(xy, DATA()).catch(() => null)]) : [null, null];
    const ex0 = st[0] && EX ? N.exitOf(EX, st[0].n) : null;
    if (st.length) rows.unshift(['가까운 지하철역', `${st[0].n}역 걸어서 약 ${st[0].w}분(추정)`.replace(/역역/, '역')]);
    if (ex0) rows.splice(1, 0, ['역 출구', `출구 ${ex0.x}개 · 출구 쪽 버스 ${ex0.b}개 노선`]);
    if (B) rows.splice(st.length ? 1 + (ex0 ? 1 : 0) : 0, 0, ['버스정류장', B.miss ? '자료 미확인' : B.m == null ? '직선 1km 안 없음' : `500m 안 ${n0(B.n5)}곳 · 가장 가까운 곳 ${mt(B.m)}`]);
    if (RL) { const i = rows.findIndex(x => x[0] === '버스정류장'); rows.splice(i + 1, 0, ['버스 노선', B.rt.k5 ? `500m 안 ${n0(B.rt.list.length)}개 · 배차 미확인` : '미확인']); }
    if (AIR) rows.push(['미세먼지', AIR.p10 == null || AIR.f10 ? '미확인' : `${Math.round(AIR.p10)}㎍/㎥ ${AIR.g10 || ''} · ${String(AIR.t).slice(5)}`.replace(/\s+·/, ' ·')]);
    else if (/(미세먼지|공기|대기)/.test(text)) rows.push(['미세먼지', '미확인']);
    if (!rows.length) return { topic, d, card: { head: `${d.apt} 주변 생활`, ex: loose + `${d.apt} 위치 자료가 없어 주변 생활 정보를 정리하지 못했어요.`, nums: [] }, links: [L0] };
    const pp = PURPOSE.find(p => p[1].test(text)) || (/(미세먼지|공기|대기)/.test(text) ? ['air', /x/, ['미세먼지'], '공기 질은 가장 가까운 측정소 값이에요'] : null);
    if (pp) rows.sort((a, b) => { const ia = pp[2].indexOf(a[0]), ib = pp[2].indexOf(b[0]); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    const nums = [];
    if (st[0]) nums.push({ k: '가까운 역', v: `걸어서 약 ${st[0].w}분`, s: `${st[0].n} 직선 ${N ? N.mTxt(st[0].m) : st[0].m + 'm'}(추정)` });
    if (B && !B.miss) nums.push({ k: '버스정류장 500m 안', v: `${n0(B.n5)}곳` });
    if (o && o.a) nums.push({ k: '학원·교습소 1km 안', v: `${n0(o.a[1])}곳` });
    if (o && o.h) nums.push({ k: '병·의원 1km 안', v: `${n0(o.h[0])}곳` });
    const say = loose + `${d.apt} 주변을 공공 자료로 정리했어요.${pp ? ' ' + pp[3] + '.' : ''} 거리는 모두 직선 거리이고, 걷는 시간은 추정이에요.`
      + (pp && pp[0] === 'air' ? (AIR ? ` 미세먼지는 ${N.airVal(AIR)}이에요 — ${N.airWhere(AIR)}. 한 시각의 값이라 ${N.AIR_USUAL.replace('평소 수준은 미확인', '평소 수준은 아직 미확인')}.` : ' 미세먼지는 아직 확인하지 못했어요(미확인).') : '');
    const srcs = [L && F ? L.srcText(F, ['zone', 'sc', 'aca', 'hos', 'park', 'mart']).replace(/^출처: /, '') : '', busSrc, st.length && S ? S.asOf(await S.load(DATA(), sd, u => FETCH(u))) + '(지하철역)' : '',
      ex0 ? `국토교통부 TAGO 지하철정보(출구 — ${N.EXIT_NOTE})` : '', AIR ? `${N.airSrc(AIR)} · 측정 시각 ${AIR.t} · ${N.AIR_USUAL}` : ''].filter(Boolean);
    return { topic, d, B, AIR, say, purpose: pp ? pp[0] : '', card: { head: pp && pp[0] === 'kid' && isSchool(String(text)) && !LIFEQ.test(String(text)) ? `${d.apt} 학교·학군과 주변 생활` : `${d.apt} 주변 생활`, ex: say, nums: nums.slice(0, 4), ex2: rows.slice(0, 10), asOf: srcs.join(' · ') }, links: [L0, { t: '지도에서 주변 보기', href: `map/?sd=${encodeURIComponent(sd || '')}&d=${encodeURIComponent([d.code, d.dong, d.jibun || '', d.apt].join('|'))}&f=1` }] };
  }
  /** 되물은 뒤 이어지는 답(지역·단지 이름만 적음)을 앞 질문과 합치기 */
  function follow(prevQ, text) { return `${String(text || '').trim()} ${String(prevQ || '').trim()}`.trim(); }
  const API = { topicOf, danjiName, answer, follow, setFetch, NOT };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ALIFE = API;
})(typeof window !== 'undefined' ? window : globalThis);
