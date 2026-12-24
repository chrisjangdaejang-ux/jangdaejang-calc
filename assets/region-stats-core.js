/* 동네 구성 통계(engine #193·#194 — 대표 지시 '상담에 필요한 공개 자료는 모두 받아 둔다', 코디네이터 12/7 '받은 자료를 화면·비서에 연결')
   자료: 공개 data/region/more.json(엔진 region_pulse.build_more — pubstats_more.json 원값):
     gu[시군구] = { hh:[전체 세대, 1인, 2인], own:[가구, 무주택, 1건, 2건, 3건 이상], age:[30년 이상 주택, 20~30년, 전체 주택], vac:[빈집 비율 %, 빈집, 전체 주택],
                   com:[통근·통학하는 사람, 사는 읍면동 안, 같은 시군구 다른 읍면동, 같은 시도 다른 시군구, 다른 시도] }
     sd[시도 약칭] = { bp:[㎡당 분양가(천원), 1년 전, 기준 연월] } · sdn[코드 앞 두 자리] = [시도 이름, 약칭] · src[주제] = {nm, ym|y, got, url}
   계산은 나누기·더하기만(시·도·전국 평균 = 그 안 시군구 합 ÷ 합). 새 점수·판정 없음. 사실만 말하고 오른다·내린다·사라는 말은 하지 않음.
   쓰는 곳: 내 비서·길잡이(answer/maybe — guide.js·assistant-eval run.js), 비서 도구 region_stats(assistant-tools.js), 지도 '지역 분석' 카드(card).
   window.JDJ_RSTAT / node require — 시험 tools/region-stats-test.js · 채점 tools/assistant-eval/cases-region.json */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const URL = JB.DATA + 'data/region/more.json';
  let FETCH = typeof fetch === 'function' ? (u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null)) : (() => Promise.resolve(null));
  let P = null;
  function setFetch(f) { FETCH = f; P = null; }
  function load() { return P || (P = Promise.resolve(FETCH(URL)).then(d => (d && d.gu ? d : null), () => null)); }

  const TOPIC = {
    hh: { t: '1·2인 세대 비중', w: /(1\s*[·,.]?\s*2\s*인|1인|2인|일인|혼자\s*사는|혼자\s*살|싱글|나홀로|세대\s*원|세대원|소형\s*가구|가구\s*구성|세대\s*구성)/ },
    age: { t: '오래된 집(30년 이상) 비중', w: /(오래된|오래\s*된|노후|낡은|낡았|연식|구축|지은\s*지|30년\s*(넘|이상)|헌\s*집)/ },
    own: { t: '무주택·다주택 가구 비중', w: /(무주택|집\s*없는|집\s*없이|다주택|집\s*가진|집을\s*가진|주택\s*소유|자가\s*비율|집\s*있는\s*사람)/ },
    vac: { t: '빈집 비율', w: /(빈\s*집|미거주)/ },
    com: { t: '출퇴근·통학 지역', w: /(출퇴근|출근|통근|통학|직주\s*근접|어디로\s*출근|일하러)/ },
    jacc: { t: '전세보증 사고', w: /(전세\s*(금|보증금)?\s*(반환\s*)?보증\s*사고|보증\s*사고|전세\s*사고|전세\s*사기\s*(많|얼마|몇|건))/ },
    bp: { t: '민간아파트 평균 분양가', w: /((평균|지역|시도|요즘|최근|민간)\s*(아파트\s*)?분양가|분양가\s*(평균|동향|추이|흐름|얼마나|수준))/ }
  };
  /* 세금·대출·청약 자격·특정 단지 분양가 계산은 다른 길(길잡이·청약)이 맡음 */
  const NOT = /(양도세|취득세|종부세|재산세|세금|대출|주담대|연봉|가점|당첨|자격|특공|특별공급|전매|분담금|이주비|조합원|증여|상속|계약금|중도금|청약\s*(넣|신청|해도)|사도|사두|살까|사면|사려|살\s*만|팔까|팔면|돈\s*되|투자|재개발\s*될|될까)/;
  /* 통계를 묻는 말이 있어야 함 — '무주택이고 마포구 보고 있어요'처럼 자기 소개로 쓴 말은 가로채지 않음(300문항 buy-04·loan-09·redev-07 12/7) */
  const Q = /(비중|비율|몇\s*%|퍼센트|많아|많은\s*편|많은가|많나|많이|적어|적은\s*편|적나|편이에요|편인가|편이야|편이죠|편임|수준|통계|평균|몇\s*명|몇\s*가구|몇\s*세대|구성|어디로|얼마나\s*(돼|되|많|있)|알려\s*줘|알려\s*주)/;
  const OWNQ = /((무주택|다주택|집\s*없는|주택\s*소유|집\s*가진)\s*(가구|세대|사람|집)?\s*(비율|비중|몇|많|얼마)|(가구|세대)\s*(중|의)?\s*(무주택|다주택))/;
  function topicOf(text) {
    const t = String(text || ''); if (t.length < 3 || t.length > 200) return '';
    if (NOT.test(t)) return '';
    for (const k of ['bp', 'jacc', 'vac', 'own', 'hh', 'age', 'com']) {
      if (!TOPIC[k].w.test(t)) continue;
      if (k === 'bp' || k === 'jacc') return k;
      if (k === 'own' && !OWNQ.test(t)) continue;
      if (Q.test(t)) return k;
    }
    return '';
  }

  const pct = (a, b) => (b > 0 && a != null ? a / b * 100 : null);
  const p1 = v => v == null ? '-' : `${(Math.round(v * 10) / 10).toFixed(1)}%`;
  const n0 = v => v == null ? '-' : Math.round(v).toLocaleString('ko-KR');
  const ymKo = v => v ? `${String(v).slice(0, 4)}년 ${+String(v).slice(4, 6)}월` : '';
  const ppy = c => c == null ? '-' : `${n0(c * 3.3058 / 10)}만 원`;      // ㎡당 천원 → 3.3㎡(평)당 만 원

  /** 주제별 값 하나(시군구 값 배열 → 비율 %) — 합산 평균에도 씀 */
  const RATE = {
    hh: v => v && v[0] ? [(v[1] || 0) + (v[2] || 0), v[0]] : null,
    own: v => v && v[0] && v[1] != null ? [v[1], v[0]] : null,
    age: v => v && v[2] && v[0] != null ? [v[0], v[2]] : null,
    vac: v => v && v[2] && v[1] != null ? [v[1], v[2]] : null,
    com: v => v && v[0] ? [(v[3] || 0) + (v[4] || 0), v[0]] : null
  };
  function avg(D, topic, pre) {
    let a = 0, b = 0;
    for (const [c, g] of Object.entries(D.gu)) { if (pre && c.slice(0, 2) !== pre) continue; const r = RATE[topic](g[topic]); if (r) { a += r[0]; b += r[1]; } }
    return b > 0 ? a / b * 100 : null;
  }
  function srcOf(D, topic) { const s = (D.src || {})[topic] || {}; return { nm: s.nm || '', when: s.ym ? ymKo(s.ym) : s.y ? `${s.y}년` : s.at ? `${s.at.slice(0, 4)}년 ${+s.at.slice(4, 6)}월` : '', got: s.got || '', url: s.url || '' }; }

  /** 한 시군구·주제 → { ok, value:{area, topic, main:{k,v}, nums, cmp, say}, asOf, src, assume } */
  async function query(a) {
    const D = await load(); if (!D) return { ok: false, why: 'nodata' };
    const topic = a.topic || 'hh', code = String(a.code || '');
    const sdn = D.sdn || {}, pre = code.slice(0, 2), sido = (sdn[pre] || [])[0] || '', sshort = (sdn[pre] || [])[1] || '';
    const name = a.name || '';
    const S = srcOf(D, topic);
    if (topic === 'bp') {
      const key = a.sidoShort || sshort; const x = key && D.sd && D.sd[key];
      if (!x || !x.bp) return { ok: false, why: key ? 'none' : 'need', need: key ? null : ['region'] };
      const [now, ago, ym] = x.bp, ch = ago ? (now / ago - 1) * 100 : null;
      const nums = [{ k: `${key} ㎡당 평균 분양가(${ymKo(ym)})`, v: `${n0(now / 10)}만 원`, s: `3.3㎡당 약 ${ppy(now)}` }];
      if (ago) nums.push({ k: '1년 전 같은 달', v: `${n0(ago / 10)}만 원`, s: `${ch >= 0 ? '+' : ''}${p1(ch)}` });
      return { ok: true, value: { area: key, topic, main: nums[0], nums, say: `${key} 민간아파트 평균 분양가는 ${ymKo(ym)} 기준 ㎡당 ${n0(now / 10)}만 원(3.3㎡당 약 ${ppy(now)})이에요.${ago ? ` 1년 전 같은 달(㎡당 ${n0(ago / 10)}만 원)보다 ${p1(Math.abs(ch))} ${ch >= 0 ? '높아요' : '낮아요'}.` : ''} 그달 분양한 단지가 적으면 평균이 크게 흔들려요.` },
        asOf: `${ymKo(ym)} 기준(주택도시보증공사 공표)`, src: [{ t: S.nm, url: S.url }], assume: ['분양 보증을 받은 민간아파트 평균이라 지역 안 단지마다 크게 달라요', '시·도 단위 숫자예요(시·군·구 숫자는 공표되지 않아요)'] };
    }
    if (!/^\d{5}$/.test(code)) return { ok: false, why: 'need', need: ['region'] };
    if (topic === 'jacc') {
      const j = D.gu[code] && D.gu[code].jacc; if (!j) return { ok: false, why: 'none', value: { area: name } };
      const sj = D.sd && D.sd[sshort] && D.sd[sshort].jacc, at = ((D.src || {}).jacc || {}).at || '';
      const when = at ? `${at.slice(0, 4)}년 ${+at.slice(4, 6)}월 ${+at.slice(6, 8)}일 공표 파일` : '공표 파일';
      const eok = v => v == null ? '-' : v >= 1e8 ? `${(Math.round(v / 1e7) / 10).toLocaleString('ko-KR')}억 원` : `${n0(v / 1e4)}만 원`;
      const nums = [{ k: '전세보증 사고', v: `${n0(j[0])}건`, s: `사고 금액 ${eok(j[1])}` }, { k: '사고율(공사 공표)', v: `${j[2]}%` }];
      if (sj) nums.push({ k: `${sshort} 전체`, v: `${n0(sj[0])}건`, s: `사고율 ${sj[2]}%` });
      const area = name || code;
      return { ok: true, value: { area, topic, main: { k: '전세보증 사고', v: nums[0].v }, nums, cmp: { me: j[2], sido: sj ? sj[2] : null },
        say: `주택도시보증공사가 낸 ${when} 기준으로 ${area}의 전세금반환보증 사고는 ${n0(j[0])}건(사고 금액 ${eok(j[1])}), 공사가 공표한 사고율은 ${j[2]}%예요${sj ? `(${sshort} 전체 ${n0(sj[0])}건 · ${sj[2]}%)` : ''}. 사고가 있었다고 그 동네 전세가 모두 위험하다는 뜻은 아니에요 — 계약 전에 등기부(근저당)·먼저 들어온 보증금·전세가율을 꼭 확인하세요.` },
        asOf: `${when}${S.got ? ` · 집예보가 받은 날 ${S.got}` : ''}`, src: [{ t: S.nm || '주택도시보증공사 지역별 전세금반환보증 사고현황', url: S.url }],
        assume: ['보증에 가입한 전세 계약만 세요(가입 안 한 계약의 사고는 빠져요)', '사고율의 정확한 정의는 주택도시보증공사 원문을 따라요'] };
    }
    const g = D.gu[code] && D.gu[code][topic];
    if (!g || (topic !== 'vac' && !RATE[topic](g)) || (topic === 'vac' && g[0] == null)) return { ok: false, why: 'none', value: { area: name } };
    const r = RATE[topic](g), me = r ? pct(r[0], r[1]) : null, sa = avg(D, topic, pre), ka = avg(D, topic, '');
    const cmpTxt = `${sshort || sido} 평균 ${p1(sa)} · 전국 ${p1(ka)}`;
    const nums = [], area = name || code;
    const avgTile = { k: `${sshort || sido} 평균`, v: p1(sa), s: `전국 ${p1(ka)}` };   // 같은 값 두 번 보이지 않게(1-2장) — 개수 대신 비교 칸
    let say = '', mainK = '';
    if (topic === 'hh') {
      mainK = '1·2인 세대 비중';
      nums.push({ k: mainK, v: p1(me), s: cmpTxt }, { k: '1인 세대', v: p1(pct(g[1], g[0])), s: `${n0(g[1])}세대` }, { k: '2인 세대', v: p1(pct(g[2], g[0])), s: `${n0(g[2])}세대` }, avgTile);
      say = `${area}는 전체 ${n0(g[0])}세대 중 1인 세대가 ${p1(pct(g[1], g[0]))}, 2인 세대가 ${p1(pct(g[2], g[0]))}로, 1·2인 세대가 ${p1(me)}예요(${cmpTxt}). 주민등록 세대 기준이라 실제 함께 사는 가구와는 조금 달라요.`;
    } else if (topic === 'own') {
      mainK = '무주택 가구 비중';
      const multi = pct((g[3] || 0) + (g[4] || 0), g[0]);
      nums.push({ k: mainK, v: p1(me), s: cmpTxt }, { k: '1채 가진 가구', v: p1(pct(g[2], g[0])) }, { k: '2채 이상 가진 가구', v: p1(multi), s: `3채 이상 ${p1(pct(g[4], g[0]))}` }, avgTile);
      say = `${area}는 ${S.when} 기준 가구의 ${p1(me)}가 집이 없고(무주택), ${p1(multi)}가 2채 이상 가지고 있어요(${cmpTxt}).`;
    } else if (topic === 'age') {
      mainK = '지은 지 30년 넘은 집';
      nums.push({ k: mainK, v: p1(me), s: cmpTxt }, { k: '20~30년 된 집', v: p1(pct(g[1], g[2])), s: `${n0(g[1])}호` }, avgTile, { k: '전체 주택', v: `${n0(g[2])}호` });
      say = `${area} 주택 ${n0(g[2])}호 중 지은 지 30년이 넘은 집이 ${p1(me)}(${n0(g[0])}호)예요(${cmpTxt}). 20~30년 된 집도 ${p1(pct(g[1], g[2]))}예요. ${me != null && sa != null ? (me > sa + 3 ? `${sshort || sido} 평균보다 오래된 집이 많은 편이에요.` : me < sa - 3 ? `${sshort || sido} 평균보다 새 집이 많은 편이에요.` : `${sshort || sido} 평균과 비슷해요.`) : ''} 오래됐다고 곧 재건축이 되는 것은 아니에요 — 안전진단·정비구역 지정 같은 절차가 따로 있어요.`;
    } else if (topic === 'vac') {
      mainK = '빈집 비율';
      nums.push({ k: mainK, v: p1(g[0]), s: cmpTxt }, { k: '빈집', v: `${n0(g[1])}호` }, avgTile, { k: '전체 주택', v: `${n0(g[2])}호` });
      say = `${area}의 빈집(사람이 살지 않는 집)은 ${n0(g[1])}호로 전체 주택의 ${p1(g[0])}예요(${cmpTxt}). 새로 지어 아직 입주 전인 집·매매나 이사로 잠시 빈 집도 들어가요.`;
    } else if (topic === 'com') {
      mainK = '다른 시·군·구로 출퇴근·통학';
      const same = pct((g[1] || 0) + (g[2] || 0), g[0]), other = pct(g[4], g[0]);
      nums.push({ k: mainK, v: p1(me), s: cmpTxt }, { k: '같은 시·군·구 안', v: p1(same) }, { k: '다른 시·도로', v: p1(other) }, avgTile);
      say = `${area}에 사는 사람 중 출퇴근·통학하는 ${n0(g[0])}명 가운데 ${p1(same)}는 같은 시·군·구 안으로, ${p1(me)}는 다른 시·군·구로 다녀요(다른 시·도 ${p1(other)}). ${cmpTxt.replace('평균', '평균(다른 시·군·구)')}.`;
    }
    const asOf = `${S.when} 기준${S.got ? ` · 집예보가 받은 날 ${S.got}` : ''}`;
    return { ok: true, value: { area, topic, main: { k: mainK, v: nums[0].v }, nums, cmp: { sido: sa, kr: ka, me }, say },
      asOf, src: [{ t: S.nm, url: S.url }], assume: ['시·도·전국 평균은 그 안 시·군·구 숫자를 모두 더해 나눈 값이에요', '사실(통계)이지 집값이 오르거나 내린다는 뜻은 아니에요'] };
  }

  /** 지역 찾기: guide-core extract → 시군구 코드, 없으면 시·도(분양가만) */
  const SIDO_RX = [['서울', /서울/], ['부산', /부산/], ['대구', /대구/], ['인천', /인천/], ['광주', /광주광역|광주시/], ['대전', /대전/], ['울산', /울산/], ['세종', /세종/], ['경기', /경기/], ['강원', /강원/], ['충북', /충북|충청북/], ['충남', /충남|충청남/], ['전북', /전북|전라북/], ['전남', /전남|전라남/], ['경북', /경북|경상북/], ['경남', /경남|경상남/], ['제주', /제주/]];
  function sidoOf(text) { const t = String(text || ''); for (const [k, r] of SIDO_RX) if (r.test(t)) return k; return ''; }

  async function answer(text, E) {
    const topic = topicOf(text); if (!topic) return null;
    const ctx = (E && E.ctx) || { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] };
    const G = E && E.G, ex = G && G.extract ? G.extract(text, ctx) : null, rg = ex && ex.region;
    const code = rg && /^\d{5}$/.test(rg.code || '') ? rg.code : '', name = rg ? (rg.name || rg.t || '') : '';
    const sidoShort = sidoOf(text);
    if (!code && !(topic === 'bp' && sidoShort)) {
      return { topic, ask: { key: 'region', t: `어느 동네의 ${TOPIC[topic].t}이 궁금하세요? ‘송파구’, ‘수원시 영통구’처럼 구·시 이름을 적어 주세요.`,
        why: '이걸 여쭤보는 이유: 이 통계는 시·군·구마다 크게 달라서(예: 1·2인 세대 비중은 서울 안에서도 40%대~70%대) 지역을 알아야 정확한 숫자를 보여 드려요' }, card: null, links: [] };
    }
    const r = await query({ topic, code, name: name || '', sidoShort });
    if (!r || !r.ok) {
      const msg = r && r.why === 'nodata' ? '동네 통계 자료를 아직 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.' : `${name || sidoShort || '이 지역'}의 ${TOPIC[topic].t} 통계는 공식 자료에 없어요(구가 있는 시는 구 이름으로 물어봐 주세요).`;
      return { topic, r, card: { head: TOPIC[topic].t, ex: msg, nums: [] }, links: [], hy: null, say: msg };
    }
    const v = r.value;
    const card = { head: `${v.area} ${TOPIC[topic].t}`, ex: v.say, nums: v.nums.slice(0, 4), asOf: r.asOf };
    const hy = { kind: 'card', tag: '동네 통계', head: card.head, nums: v.nums.slice(0, 4).map(x => ({ k: x.k, v: x.v, s: x.s })), asOf: [r.asOf], assume: r.assume, src: r.src };
    const links = [{ t: `${v.area} 지역 분석 보기`, href: code ? `map/?m=reg&rg=${code}` : 'map/?m=reg' }];
    if (topic === 'jacc') links.push({ t: '내 전세 안전 점검하기', href: 'jeonse/safety/' });
    if (r.src[0] && r.src[0].url) links.push({ t: '공식 통계 원문', href: r.src[0].url, ext: 1 });
    return { topic, r, card, hy, say: v.say, links, code };
  }
  function follow(prevQ, text) { return `${String(text || '').trim()} ${String(prevQ || '').trim()}`.trim(); }

  /** 지도 '지역 분석' 카드: 핵심 숫자 1개 + 더 보기(접기) — 00-PRIORITIES 1-2 */
  async function card(code, name, esc) {
    esc = esc || (s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
    const D = await load(); if (!D || !D.gu[code]) return '';
    const rows = [];
    for (const topic of ['hh', 'age', 'own', 'vac', 'com', 'jacc']) {
      const r = await query({ topic, code, name }); if (r && r.ok) rows.push(r);
    }
    const bp = await query({ topic: 'bp', code });
    if (!rows.length) return '';
    const top = rows[0], v = top.value;
    const more = rows.slice(1).concat(bp && bp.ok ? [bp] : []).map(r => {
      const isBp = r.value.topic === 'bp', k = isBp ? `${r.value.area} 평균 분양가(㎡당)` : r.value.main.k;
      const sub = [r.value.nums[0].s, isBp ? r.asOf.replace(/\(.*\)/, '').trim() : r.asOf.split(' · ')[0]].filter(Boolean).join(' · ');
      return `<li><div class="rs-row"><span>${esc(k)}</span><b>${esc(r.value.main.v)}</b></div><small>${esc(sub)}</small></li>`;
    }).join('');
    const srcs = rows.concat(bp && bp.ok ? [bp] : []).map(r => r.src[0]).filter(s => s && s.t);
    return `<div class="rs-card"><p class="rs-k">${esc(name || '')} 동네 구성</p>
      <p class="rs-main"><span>${esc(v.main.k)}</span> <b>${esc(v.main.v)}</b></p><p class="rs-sub">${esc(v.nums[0].s || '')} · ${esc(top.asOf.split(' · ')[0])}</p>
      <details class="rs-more"><summary>더 보기</summary><ul>${more}</ul><p class="rs-src">출처: ${srcs.map(s => s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.t)}</a>` : esc(s.t)).join(' · ')}. 사실(통계)이지 집값이 오르거나 내린다는 뜻은 아니에요.</p></details></div>`;
  }

  const API = { URL, TOPIC, NOT, setFetch, load, topicOf, query, answer, follow, card, sidoOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_RSTAT = API;
})(typeof window !== 'undefined' ? window : globalThis);
