/* 내 비서 도구 층 — 상권 지표(상가·오피스 공실률·임대료·수익률 + 서울 상권 매출) · engine #333 v2 도구 층(도구 층 담당, 대표 12/24 08:49)
   같은 자료·같은 함수: 상가·건물 화면(comm-view.js)이 쓰는 공개 파일 comm/{시·군·구}.json 의 rone(한국부동산원 상업용부동산 임대동향)·sk(서울 상권)를
   JDJ_COMM.roneRows · roneVal · skRows · skSummary 로 그대로 읽어요(새 계산 없음).
   독립 검증 12/24 04:33 원문 검토(S14248-P10): public_stats shop 은 '임대료·공실 준비 중'인데 같은 턴 consult_topic 은 공실률을 말해 답이 서로 어긋났던 것 — 이 도구 하나로 같은 값.
   자료가 없으면 지어내지 않고 { ok:false, why:'nodata' } · 지역을 모르면 { need:['region'] }.
   브라우저 window.JDJ_XMKT · node require. 시험: node tools/tool-screen-equiv-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const K_ = E => (E && E.COMM) || root.JDJ_COMM || req('./comm-core.js');
  const ADT = E => (E && E.ADT) || root.JDJ_ADATA || req('./asst-data-tools.js');
  async function ixOf(E) { try { return E ? (E.ix || (E.ixP ? await E.ixP() : null)) : null; } catch (e) { return null; } }
  /* 상가·건물 화면이 먼저 받는 comm/index.json(압축 약 27KB) — 비서 자료 창구(loadAux 허용 목록)에 없으면 공개 자료에서 한 번만 받아 둠 */
  let CIXP = null;
  async function commIndex(E) {
    let j = null; try { j = E && E.loadAux ? await E.loadAux('comm/index') : null; } catch (e) { j = null; }
    if (j) return j;
    if (typeof fetch !== 'function' || typeof window === 'undefined') return null;   // 화면(브라우저)에서만 — 시험(node)은 넘겨준 자료만
    const B = (root.JDJ_BASE && root.JDJ_BASE.DATA) || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/';
    if (!CIXP) CIXP = fetch(B + 'data/comm/index.json').then(r => (r.ok ? r.json() : null)).catch(() => null).then(x => { if (!x) CIXP = null; return x; });
    return CIXP;
  }
  async function commMarket(a, E) {
    const K = K_(E); if (!K || !K.roneRows) return { ok: false, why: 'nodata' };
    let code = /^\d{5}$/.test(String(a.code || '')) ? String(a.code) : '', name = '';
    if (!code && a.region) { const X = ADT(E), IX = await ixOf(E), R = X && X.regionOf ? X.regionOf({ region: a.region }, E, IX) : null; if (R && R.code) { code = R.code; name = R.name; } }
    if (!code) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '어느 시·군·구 상권인가요?', why: '이걸 여쭤보는 이유: 공실률·임대료는 한국부동산원이 상권(지역)별로 발표해서 시·군·구를 알아야 그 지역 값을 찾아요' } };
    let DOC = null; try { DOC = E && E.loadAux ? await E.loadAux('comm/' + code) : null; } catch (e) { DOC = null; }
    if (!DOC) return { ok: false, why: 'nodata', value: { code } };
    let want = a.type ? String(a.type) : '';
    /* 고른 유형(예: 집합상가)이 이 구 상권에는 없고 시·도 평균에만 있으면 유형 거르기를 하지 않음(12/26 연속 대화: '마포 상가 공실률'에 type 집합상가 → 서울 평균만 남아 '마포구 공실률 없음'으로 답하던 것) */
    if (want) { const R0 = K.roneRows(DOC.rone); if (!R0.some(x => !/시·도/.test(String(K.HOW[x.how] || x.how)) && x.items.some(i => i.typ.indexOf(want) >= 0))) want = ''; }
    const rone = K.roneRows(DOC.rone).map(x => ({ area: x.area, how: K.HOW[x.how] || x.how, items: x.items.filter(i => !want || i.typ.indexOf(want) >= 0).map(i => ({ area: x.area, type: i.typ, metric: K.RMET[i.met] || i.met, value: K.roneVal(i), raw: i.v, y: i.y, unit: i.unit, at: i.at })) })).filter(x => x.items.length);
    /* 시·도 평균과 비교(독립 검증 5차 판정 M4-ST3: 소규모 4.1% vs 부산 8.5%인데 '모두 낮지 않다') — 같은 유형·지표·같은 조사 분기끼리만 도구가 계산(분기가 다르면 비교하지 않음) */
    const sidoR = rone.find(x => x.how === K.HOW.sido), compare = [];
    if (sidoR) rone.filter(x => x !== sidoR).forEach(x => x.items.forEach(i => { const b = sidoR.items.find(j => j.type === i.type && j.metric === i.metric && j.at === i.at); if (!b || !Number.isFinite(+i.raw) || !Number.isFinite(+b.raw)) return;
      const pct = i.unit === '%', d = pct ? Math.round((+i.raw - +b.raw) * 10) / 10 : Math.round((+i.raw / +b.raw - 1) * 1000) / 10;
      compare.push({ area: x.area, type: i.type, metric: i.metric, at: i.at, local: i.value, sido_area: sidoR.area, sido: b.value, diff: pct ? `${d > 0 ? '+' : ''}${d}%p` : `${d > 0 ? '+' : ''}${d}%`, word: Math.abs(d) < 0.05 ? '시·도 평균과 같음' : d < 0 ? '시·도 평균보다 낮음' : '시·도 평균보다 높음' }); }));
    const sks = K.skSummary ? K.skSummary(DOC.sk) : null, skr = K.skRows ? K.skRows(DOC.sk).slice(0, 5) : [];
    /* 영업 중인 가게 수·업종 구성(소상공인시장진흥공단 상가정보 — 상가·건물 화면 comm-view '영업 중인 가게 수·업종 구성'과 같은 DOC.shop 값 그대로)
       12/26 운영 AI 시험: '강남구에 가게 몇 개 있어? 업종 구성'에 화면에는 66,722곳이 있는데 AI 는 '확인되지 않아요'라고 답하던 것 */
    const SH = DOC.shop && +DOC.shop.n > 0 ? DOC.shop : null, ql = q => (K.qLabel ? K.qLabel(q) : String(q || ''));
    const stores = SH ? { n: +SH.n, at: ql(SH.at), mix: (SH.mix || []).slice(0, 6).map(x => ({ type: x[0], n: x[1], change: x[2] })), prev: SH.prev ? ql(SH.prev) : '', dong: (SH.dong || []).slice(0, 3).map(x => `${x[0]} ${x[1]}`),
      note: '영업 중인 가게 수(개업·폐업 수 아님)' } : null;
    /* 근무지 기준 취업자(통계청 지역별고용조사 — 상가·건물 화면 '주변 수요' 칸과 같은 comm/index.json dem.job) */
    let jobs = null; try { const CI = await commIndex(E), J = CI && CI.sgg && CI.sgg[code] && CI.sgg[code].dem && CI.sgg[code].dem.job;
      /* 글자도 화면(comm-core demandRows '이 지역에서 일하는 사람(일자리)')과 같게: 천 명 단위 반올림 · 1년 변화 · 구가 있는 시는 시 전체 값 */
      if (J && J.v != null) jobs = { v: `${Math.round(+J.v).toLocaleString('ko-KR')}천 명`, at: /^\d{6}$/.test(String(J.at)) ? `${String(J.at).slice(0, 4)}년 ${+String(J.at).slice(4)}월` : String(J.at || ''), c1: J.c1 != null ? `${J.c1 > 0 ? '+' : ''}${(J.c1 * 100).toFixed(1)}%` : '', whole_city: J.grp > 1 ? '구가 있는 시는 시 전체 값' : undefined, src: ((CI.src || {}).job) || '통계청 지역별고용조사' }; } catch (e) { jobs = null; }
    if (!rone.length && !sks && !stores) return { ok: false, why: 'nodata', value: { code, msg: '이 지역은 한국부동산원 상권 조사 지역과 이어지는 곳이 없어요(공식 경계 자료가 없어 이름이 같은 상권만 이어요)' } };
    /* 근거 줄(basis)은 최근 조사 상권 하나 + 원래 순서 첫 상권(engine #333 N-4#1 천안·N-2 춘천: 본문은 2026Q3 상권 값인데 근거 줄은 앞 두 상권(2023Q3 조사 종료)만 나와 시점이 어긋나던 것) */
    const at = rone.length ? rone[0].items.map(i => i.at).filter(Boolean).sort().pop() || '' : '';
    /* 조사 분기를 상권마다 밝힘(통계 모음 #605 — 해운대 2012 4분기·수원 장안 2016 4분기·제주 2020 4분기처럼 조사가 끝난 상권을 '최근'으로 말하던 것) */
    const aAt = x => x.items.map(i => i.at).filter(Boolean).sort().pop() || '';
    const newest = rone.map(aAt).filter(Boolean).sort().pop() || '', yr = q => +String(q).slice(0, 4) || 0;
    const old = rone.filter(x => aAt(x) && yr(aAt(x)) < yr(newest || '9999') - 1).map(x => `${x.area}(${aAt(x)})`).concat(rone.filter(x => aAt(x) && yr(aAt(x)) < new Date().getFullYear() - 2 && !(yr(aAt(x)) < yr(newest) - 1)).map(x => `${x.area}(${aAt(x)})`));
    /* 예시 계산(전국 대화 시험 N-14#2 '여수 3억 상가 사서 월세 놓으면 수익률?' — 통계만 보여 주고 어림이 없던 것): price 를 주면 상권별 소득수익률(연)로 연·월 임대소득 어림 — 도구가 계산, 개별 점포 수익 아님 */
    let example;
    if (+a.price > 0) { const P = +a.price, rows = [];
      /* 소득수익률은 분기 값(R-ONE) — 연으로 바꿀 때 최근 4개 분기 합(y)이 있으면 그 값, 없으면 그 분기 값 × 4(어림이라고 밝힘). 분기 값을 그대로 1년 값으로 쓰면 4분의 1로 작아져요 */
      rone.forEach(x => x.items.forEach(i => { if (i.metric !== K.RMET.inc || !Number.isFinite(+i.raw)) return; const hasY = i.y != null && Number.isFinite(+i.y), ry = hasY ? +i.y : Math.round(+i.raw * 4 * 100) / 100, annual = Math.round(P * ry / 100);
        rows.push({ area: i.area, type: i.type, at: i.at, q_rate_pct: +i.raw, rate_pct: ry, rate_how: hasY ? '최근 4개 분기 합' : '그 분기 값 × 4(어림)', annual, monthly: Math.round(annual / 12) }); }));
      if (rows.length) example = { price: P, rows: rows.slice(0, 8), formula: '매입가 × 상권 소득수익률(연 — 최근 4개 분기 합, 없으면 분기 값 × 4) = 연 임대소득 어림, ÷ 12 = 월', note: '한국부동산원 상권 평균 소득수익률(임대료 수입 − 운영비용을 자산가치로 나눈 값)을 그대로 곱한 예시예요 — 개별 점포의 실제 월세·공실·관리비와 달라요' }; }
    /* AI 에 넘기는 상권(앞 5곳): 최근 조사 상권 먼저 고르고 순서는 화면 그대로(12/26 운영 AI 시험 '마포구 상가 공실률': 화면 앞 4곳 중 3곳이 2012·2016년에 조사가 끝난 상권이라
       지금 조사 중인 영등포신촌>공덕역·망원역 상가 값이 AI 에 가지 않았음). 항목 안 원값·단위는 빼서 결과 6,000자 안 */
    const curR = rone.filter(x => aAt(x) && yr(aAt(x)) >= yr(newest || '0') - 1 && !(compare.length && x === sidoR)), base0 = curR.length ? curR : rone.filter(x => !(compare.length && x === sidoR));   // 시·도 평균 상권은 compare 에 이미 있으면 빼요(결과 6,000자 안 — 망원역이 잘려 가던 것)
    /* 이름이 다른 상권부터(같은 '공덕역'이 상위 권역 셋에 겹쳐 앞자리를 차지해 망원역이 AI 에 잘려 가던 것 — 12/26 통계 점검 '마포 공실률'): 끝 이름마다 가장 최근 조사 하나 먼저, 남는 자리에 나머지 */
    const lastNm = x => String(x.area || '').split(/[›>]/).pop().trim(), seenN = new Set(), firstR = base0.slice().sort((p, q) => String(aAt(q) || '').localeCompare(String(aAt(p) || ''))).filter(x => { const k = lastNm(x); if (seenN.has(k)) return false; seenN.add(k); return true; });
    const selR = firstR.slice(0, 4), pickR = base0.filter(x => selR.indexOf(x) >= 0);   // 순서는 화면 그대로 · 4곳(결과 6,000자 안)
    if (a.type && (!pickR.length || pickR.every(x => x === sidoR))) return commMarket(Object.assign({}, a, { type: '' }), E);   // 고른 유형이 이 구 최근 조사 상권에 없으면 유형 없이 다시(서울 평균만 남지 않게)
    const areasN = [...new Set(pickR.map(x => String(x.area || '').split(/[›>]/).pop().trim()).filter(Boolean))];   // '서울 › 영등포신촌 › 망원역' → 망원역
    return { ok: true, value: { code, name, use: areasN.length > 1 ? `상권 ${areasN.length}곳(${areasN.join('·')}) 값을 모두 답에 적어요 — 한 상권만 고르지 않기(같은 구 안에서도 상권마다 공실률·임대료가 달라요)` : undefined, example, compare: compare.slice(0, 10), compare_note: compare.length ? '높다·낮다는 compare 의 word 그대로 쓰고 항목마다 상권(area)·조사 분기(at)를 함께 — 분기가 다른 값끼리는 비교하지 않기' : '', quarter_note: old.length ? `${old.join('·')}은 그 분기에 조사가 끝난 상권이에요 — 그 분기 기준이라고 밝히고 '최근'이라고 하지 마세요` : `조사 기준 ${newest} — 분기를 함께 밝히세요`, rone: pickR.map(x => Object.assign({}, x, { items: x.items.map(({ y, raw, unit, ...i }) => i) })), seoul_sk: sks ? { n: sks.n, up: sks.up, down: sks.down, q: K.qLabel ? K.qLabel(sks.q) : sks.q, top: skr.map(x => ({ name: x.name, kind: x.kind, change: x.c, stores: x.stores, open: x.open, close: x.close })) } : null, stores, jobs },
      basis: (() => { const nw = rone.find(x => aAt(x) === newest); return (nw ? [nw] : []).concat(rone.filter(x => x !== nw)).slice(0, 2); })().map(x => `${x.area}(${aAt(x) || '조사 분기 모름'} 조사 기준): ${x.items.slice(0, 3).map(i => `${i.type} ${i.metric} ${i.value}`).join(' · ')}`).concat(sks ? [`서울시 지정 상권 ${sks.n}곳 중 매출 증가 ${sks.up}곳·감소 ${sks.down}곳`] : []).concat(stores ? [`영업 중인 가게 ${stores.n.toLocaleString('ko-KR')}곳(${stores.at} 소상공인시장진흥공단 상가정보) — 많은 업종: ${stores.mix.slice(0, 4).map(x => `${x.type} ${x.n.toLocaleString('ko-KR')}곳`).join(' · ')}`] : []).concat(jobs ? [`이 지역에서 일하는 사람(근무지 기준 취업자) ${jobs.v}(${jobs.at} 기준${jobs.c1 ? ` · 1년 ${jobs.c1}` : ''}${jobs.whole_city ? ` · ${jobs.whole_city}` : ''}, 통계청 지역별고용조사)`] : []),
      asOf: newest ? `한국부동산원 상업용부동산 임대동향 ${newest}${old.length ? ` (일부 상권은 더 이전 조사 — ${old.join('·')})` : ''}` : '', assume: ['부동산원 조사 지역(상권)은 공식 경계 자료가 없어 이 시·군·구 이름·동 이름과 같은 상권만 이어 보여 드려요(상가·건물 화면과 같음)', '소득·투자수익률은 분기 값이에요(최근 1년 합이 있으면 함께)'],
      src: [{ t: '한국부동산원 상업용부동산 임대동향조사(R-ONE)', url: 'https://www.reb.or.kr/r-one/' }].concat(sks ? [{ t: '서울시 상권분석서비스', url: 'https://golmok.seoul.go.kr/' }] : []).concat(stores ? [{ t: '소상공인시장진흥공단 상가(상권)정보', url: 'https://www.data.go.kr/data/15012005/openapi.do' }] : []), screen: 'comm/' };
  }
  /* ---------- 시장 온도(temp/ 화면·주간 동향·지도·길잡이와 같은 temp/index.json · JDJ_TEMP region·summary·comps·official) ---------- */
  const TM_ = E => (E && E.TEMP) || root.JDJ_TEMP || req('./temp-core.js');
  async function marketTemp(a, E) {
    const T = TM_(E); if (!T || !T.summary) return { ok: false, why: 'nodata' };
    let I = null; try { I = E && E.loadAux ? await E.loadAux('temp/index') : null; } catch (e) { I = null; }
    if (!I) return { ok: false, why: 'nodata' };
    let code = /^\d{5}$/.test(String(a.code || '')) ? String(a.code) : '';
    if (!code && a.region) {
      const t = String(a.region).replace(/\s/g, '');
      if (/^(전국|전체|대한민국|한국)$/.test(t)) code = 'kr';
      else { const sd = Object.keys(I.sido || {}).find(k => { const x = I.sido[k]; return t === String(x.nm || '').replace(/\s/g, '') || t === x.short; }); if (sd) code = sd;
        else { const X = ADT(E), IX = await ixOf(E), R = X && X.regionOf ? X.regionOf({ region: a.region }, E, IX) : null; if (R && R.code) code = R.code; } }
    }
    if (!code) code = a.region ? '' : 'kr';
    if (!code) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '어느 지역(시·도나 시·군·구) 시장 온도를 볼까요?', why: '이걸 여쭤보는 이유: 시장 온도는 지역마다 그 지역 지난 기록과 비교해 매겨요' } };
    const r = T.region(I, code); if (!r) return { ok: false, why: 'nodata', value: { code } };
    const sm = T.summary(I, r), cp = T.comps(r), of = T.official ? T.official(I, r) : [];
    return { ok: true, value: { region: r.nm, code, level: sm.l, label: sm.t, short: sm.short, why: sm.why || sm.none, indicators: cp.map(x => ({ name: x.t, value: x.v, note: x.s })), official: of.map(x => ({ name: x.t, value: x.v, note: x.s })).slice(0, 4), week: I.week || '' },
      basis: [sm.l != null ? `${r.nm} 시장 온도 '${sm.t}' — ${sm.why}` : `${r.nm}: ${sm.none}`, sm.basis], asOf: `${sm.basis}`,
      assume: ['온도는 그 지역 지난 기록과 비교한 단계예요(다른 지역과 견주는 점수가 아니에요) · 사라·팔라는 뜻이 아니에요'],
      src: [{ t: '국토교통부 아파트 매매 실거래가 · 한국부동산원 주간 지수(집예보 계산)', url: '' }], screen: 'temp/' };
  }
  /* ---------- 분양권·입주권 거래·웃돈(presale-core: 입력형 거래 목록 trade-list·유료 리포트와 같은 silv/{구} 파일·같은 함수) ---------- */
  const PS_ = E => (E && E.PRESALE) || root.JDJ_PRESALE || req('./presale-core.js');
  async function presaleDeal(a, E) {
    const P = PS_(E); if (!P || !P.findComplex) return { ok: false, why: 'nodata' };
    let code = /^\d{5}$/.test(String(a.code || '')) ? String(a.code) : '';
    if (!code && a.region) { const X = ADT(E), IX = await ixOf(E), R = X && X.regionOf ? X.regionOf({ region: a.region }, E, IX) : null; if (R && R.code) code = R.code; }
    if (!code) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '그 단지는 어느 시·군·구에 있나요?', why: '이걸 여쭤보는 이유: 분양권 거래는 시·군·구 파일에서 단지를 찾아요(같은 이름 단지가 다른 지역에도 있어요)' } };
    const L = async p => { try { return E && E.loadAux ? await E.loadAux(p) : null; } catch (e) { return null; } };
    const ix = await L('silv/' + code + '/index'); if (!ix) return { ok: false, why: 'nodata', value: { code } };
    /* 단지 이름이 없으면 되묻기만 하지 않고 그 지역(동) 분양권·입주권 단지를 최근 거래 순으로(3차 매트릭스 '둔산동 분양권 거래 있어?' — 대표 원칙: 있는 자료를 날짜와 함께) */
    if (!a.name) {
      const dn = a.dong || (String(a.region || '').split(/\s+/).find(w => /(동|\d가|읍|면)$/.test(w) && (ix.c || []).some(c => c.dong === w)) || '');
      const all = (ix.c || []).slice().sort((x, y) => String(y.last).localeCompare(String(x.last)));
      const inD = dn ? all.filter(c => c.dong === dn) : all, use = (inD.length ? inD : all).slice(0, 6);
      const dt = d => String(d || '').replace(/^(\d{4})(\d{2})(\d{2})$/, '$1.$2.$3');
      const head = `${ix.gn || ''}${dn ? ' ' + dn : ''} 분양권·입주권 단지 — 최근 거래 순${dn && !inD.length ? ` (${dn}에는 공개된 분양권·입주권 거래가 없어 ${ix.gn} 전체)` : ''}`;
      return { ok: false, why: 'need', need: ['name'], ask: { key: 'name', t: '어느 단지 분양권(입주권)인가요?', why: '이걸 여쭤보는 이유: 웃돈은 단지·주택형마다 달라요' },
        value: { head, cands: use.map(c => ({ name: c.nm, dong: c.dong, n: c.n, presale: c.nb, ticket: c.ni, first: dt(c.first), last: dt(c.last) })), msg: '단지 목록(cands — 거래 수·첫/마지막 계약일)을 먼저 보여 주고 어느 단지인지 물으세요' },
        basis: use.map(c => `${c.nm}(${c.dong}) 분양권 ${c.nb}건·입주권 ${c.ni}건 · 마지막 계약 ${dt(c.last)}`) };
    }
    const cx = P.findComplex(ix, String(a.name), a.dong || ''); if (!cx) return { ok: false, why: 'notfound', value: { code, name: a.name, cands: (ix.c || []).slice(0, 5).map(x => x.nm) } };
    /* 기간을 말하지 않으면 이 단지 마지막 계약일부터 거꾸로 1년 — '마지막 연도 파일 하나'만 보면 해가 바뀐 직후 지난해 거래가 통째로 빠짐 */
    const TLp = (E && E.TL) || root.JDJ_TLIST || req('./trade-list.js'), last0 = String(cx.last || '').replace(/\D/g, ''), auto = !a.from && !a.to && /^\d{8}$/.test(last0), pf = auto ? TLp.periodFrom(last0, 12) : a.from || '', pt = auto ? last0 : a.to || '';
    const ys = P.yearsFor(ix, pf, pt, cx), lostY = []; let rows = [];
    for (const y of ys) { const j = await L('silv/' + code + '/' + y); if (j && j.rows) rows = rows.concat(j.rows); else lostY.push(y); }
    const dt8 = d => String(d).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1.$2.$3'), lostT = lostY.length ? `${lostY.join('·')}년 거래 자료를 지금 받지 못했어요` : '';
    const tr = P.rowsOf(rows, { id: cx.id, kind: a.kind === 'i' || a.kind === 'b' ? a.kind : '', area: a.area || 0 }).filter(t => (!pf || t.ymd >= pf) && (!pt || t.ymd <= pt));
    if (!tr.length && lostT) return { ok: false, why: 'nodata', value: { name: cx.nm, msg: `${lostT} — 거래가 없다고 말하지 말고 자료를 못 받았다고 밝히세요` } };
    const sm = P.summary(tr), pj = cx.pj && ix.pj ? ix.pj[cx.pj] : null;
    return { ok: true, value: { name: cx.nm, dong: cx.dong, years: ys, period: pf || pt ? `${pf ? dt8(pf) : '처음'}~${pt ? dt8(pt) : '지금'} 계약` : '', missing: lostT || undefined, n: sm.n, med: sm.med, lo: sm.lo, hi: sm.hi, premium: sm.pmN ? { n: sm.pmN, med: sm.pmMed, lo: sm.pmLo, hi: sm.pmHi } : null, last: sm.last ? { date: sm.last.ymd, amt: sm.last.amt, area: sm.last.area, floor: sm.last.floor, kind: sm.last.kind === 'i' ? '입주권' : '분양권', pm: sm.last.pm } : null, direct: sm.direct,
        notice: pj ? { pb: pj.pb, move_in: pj.mv, hh: pj.hh } : null, recent: tr.slice().sort((x, y) => y.ymd.localeCompare(x.ymd)).slice(0, 5).map(t => ({ date: t.ymd, amt: t.amt, area: t.area, floor: t.floor, pm: t.pm })) },
      basis: [`${cx.nm} ${auto ? `최근 1년(${dt8(pf)}~${dt8(pt)} 계약)` : ys.join('·') + '년'} 거래 ${sm.n}건(해제 뺌${lostT ? ' · ' + lostT : ''}) · 중간값 ${sm.med != null ? sm.med + '만 원' : '-'}`, sm.basis], asOf: sm.last ? `마지막 계약 ${sm.last.ymd}` : '',
      assume: [auto ? `기간을 말하지 않아 이 단지 마지막 계약일(${dt8(pt)})부터 거꾸로 1년을 봤어요` : '', lostT ? `${lostT} — 그 해를 뺀 건수예요` : '', '입주권은 조합원 분양가가 달라 웃돈을 계산하지 않아요'].filter(Boolean),
      src: [{ t: '국토교통부 분양권·입주권 실거래가 · 청약홈 주택형 분양가', url: 'https://rt.molit.go.kr/' }], screen: 'trades/?k=presale' };
  }
  /* ---------- 깡통전세 확률(아파트) — 전세 안전 점검 화면(jsafe-core itemKk)과 같은 KK.estimate({ kk, code, dep, senior, price }) ·
     price = 내 집 시세와 같은 3개월 실거래 중간값(recent_trades = mine-core bandSummary) ---------- */
  const KK_ = E => (E && E.KK) || root.JDJ_KK || req('./kk-core.js');
  const AT_ = () => root.JDJ_ATOOLS || req('./assistant-tools.js');
  async function kkangProb(a, E) {
    const K = KK_(E); if (!K || !K.estimate) return { ok: false, why: 'nodata' };
    if (!a.danji) return { ok: false, why: 'need', need: ['danji'], ask: { key: 'danji', t: '어느 아파트 단지인가요? (danji_find 로 먼저 찾기)', why: '이걸 여쭤보는 이유: 깡통전세 확률은 그 단지·평형의 지금 매매 시세와 그 구의 과거 2년 집값 변화로 계산해요' } };
    if (!(a.dep > 0)) return { ok: false, why: 'need', need: ['dep'], ask: { key: 'dep', t: '전세 보증금은 얼마인가요?', why: '이걸 여쭤보는 이유: 보증금이 시세에 비해 클수록 2년 뒤 집값이 보증금보다 낮아질 확률이 커져요' } };
    if (a.senior == null) return { ok: false, why: 'need', need: ['senior'], ask: { key: 'senior', t: '등기부에 먼저 잡힌 빚(근저당 등)은 얼마인가요? 없으면 0', why: '이걸 여쭤보는 이유: 보증금보다 먼저 받는 빚까지 더해 시세와 비교해요' } };
    let kk = null; try { kk = E && E.loadAux ? await E.loadAux('rent/kk') : null; } catch (e) { kk = null; }
    if (!kk) return { ok: false, why: 'nodata' };
    const AT = AT_(); const rt = AT ? await AT.run({ id: 'kk', tool: 'recent_trades', args: Object.assign({ danji: a.danji }, a.area ? { area: a.area } : {}) }, E) : null;
    if (!rt || !rt.ok || !(rt.value.price > 0)) return { ok: false, why: 'noprice', value: { msg: '지금 매매 시세를 알 수 없어 계산하지 않았어요(전세 안전 점검 화면과 같음)' } };
    const e = K.estimate({ kk, code: a.danji.code, dep: a.dep, senior: a.senior, price: rt.value.price });
    if (e.miss) return { ok: false, why: 'nodata', value: { miss: e.miss, msg: '이 지역은 과거 거래가 적어 계산하지 않았어요' } };
    return { ok: true, value: { danji: a.danji.apt, band: rt.value.band, price: rt.value.price, price_at: rt.value.at, ratio_pct: Math.round(e.ratio * 100), prob: e.ref ? null : K.pText(e.p), prob_raw: e.p, ref_only: e.ref,
        similar: { label: e.sim.label, n: e.sim.n, k: e.sim.k }, range2y: e.range },
      basis: [`보증금+선순위 ${e.owe}만 원 ÷ 시세 ${rt.value.price}만 원 = ${Math.round(e.ratio * 100)}%`, `${(kk.bt && kk.bt.from) || ''} 과거 비슷한 계약 ${e.sim.n}건 중 ${e.sim.k}건이 2년 뒤 역전`].concat(e.ref ? ['확률은 검증 기준을 통과하지 못해 참고로만 — 숫자 확률로 단정하지 말 것'] : []),
      asOf: `시세 ${rt.value.at || ''} · 자료 ${kk.at || ''}`, assume: ['2년 뒤 시세는 그 구 아파트의 과거 2년 집값 변화 분포로 본 참고 값이에요(예측 아님)'],
      src: [{ t: '국토교통부 아파트 매매·전월세 실거래가(집예보 계산)', url: 'https://rt.molit.go.kr/' }], screen: 'jeonse/safety/' };
  }
  /* ---------- 원룸·투룸 전월세(oneroom/ 화면 render 와 같은 순서: rentDeals → priceWindow(자료 있는 날짜까지 12개월) → rentStats · convRate) ---------- */
  const OR_ = E => (E && E.ONEROOM) || root.JDJ_ONEROOM || req('./oneroom-core.js');
  const PD_ = E => (E && E.PERIOD) || root.JDJ_PERIOD || req('./period-core.js');
  async function oneroomRent(a, E) {
    const O = OR_(E), PD = PD_(E); if (!O || !O.rentDeals) return { ok: false, why: 'nodata' };
    let code = /^\d{5}$/.test(String(a.code || '')) ? String(a.code) : '';
    if (!code && a.region) { const X = ADT(E), IX = await ixOf(E), R = X && X.regionOf ? X.regionOf({ region: a.region }, E, IX) : null; if (R && R.code) code = R.code; }
    if (!code) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '어느 시·군·구(동까지면 더 좋아요) 원룸·투룸인가요?', why: '이걸 여쭤보는 이유: 원룸 월세는 동네마다 수십만 원씩 달라요' } };
    const L = async p => { try { return E && E.loadAux ? await E.loadAux(p) : null; } catch (e) { return null; } };
    const [v, o, d] = await Promise.all([L('rent/v/' + code), L('rent/o/' + code), L('rent/d/' + code)]);
    const f = { v, o, d }, m = v || o || d; if (!m) return { ok: false, why: 'nodata', value: { code } };
    const band = a.band === '2' ? '2' : '1', B = O.bandOf(band), to = m.to;
    const DL = String(a.dong || '').split(',').map(x => x.trim()).filter(Boolean), deals = DL.length > 1 ? O.rentDeals(f, { band, dong: '', to }).filter(x => DL.indexOf(x.dong) >= 0) : O.rentDeals(f, { band, dong: a.dong || '', to });   // 여러 법정동(생활권·행정동 묶음)
    const got = [v && v.v, o && o.v, d && d.v, E && E.dataAt].map(x => PD && PD.ymdOf ? PD.ymdOf(x) : '').find(Boolean) || '';
    const win = O.priceWindow([v, o, d], got), st = win ? O.rentStats(deals, win) : O.rentStats(deals, O.closedTo(to), 12);
    const w = st.wolse, j = st.jeonse, conv = (j.n >= 3 && w.n >= 3) ? O.convRate(j.dep.med, w.dep.med, w.rent.med) : null;
    const span = win && PD && PD.dayKo ? `${PD.dayKo(win.from)} ~ ${PD.dayKo(win.to)}` : `${O.ymKo(st.from)} ~ ${O.ymKo(st.to)}`;
    const dd = x => x && x.med != null ? { med: x.med, p25: x.p25, p75: x.p75, n: x.n } : null;
    return { ok: true, value: { code, dong: a.dong || '', size: B.label, size_desc: B.desc, period: span, wolse: { n: w.n, deposit: dd(w.dep), rent: dd(w.rent) }, jeonse: { n: j.n, deposit: dd(j.dep) }, conv_rate: conv, renew_skipped: st.renew,
        by_kind: st.byKind.filter(x => x.w.n || x.j.n).map(x => ({ kind: O.KL[x.k], wolse_n: x.w.n, rent_med: x.w.med, dep_med: x.wd.med, jeonse_n: x.j.n, jeonse_med: x.j.med })) },
      basis: [`${span} ${B.label}(${B.desc}) 신규 계약 — 월세 ${w.n}건 중간값 ${w.rent && w.rent.med != null ? w.rent.med + '만 원' : '-'}(보증금 ${w.dep && w.dep.med != null ? w.dep.med + '만 원' : '-'}) · 전세 ${j.n}건 중간값 ${j.dep && j.dep.med != null ? j.dep.med + '만 원' : '-'}`, conv != null ? `전월세 전환율 연 ${conv}%` : ''].filter(Boolean),
      asOf: span, assume: ['방 개수는 신고 항목에 없어 전용면적으로 나눴어요(원룸 33㎡ 이하·투룸 33~60㎡) · 갱신 계약은 빼고 신규만', '빌라·오피스텔 계약이에요(단독·다가구는 묶음 자료라 따로)'],
      src: [{ t: '국토교통부 연립다세대·오피스텔 전월세 실거래가', url: 'https://rt.molit.go.kr/' }], screen: `oneroom/?g=${code}` };
  }
  /* ---------- 주간 실거래 동향(weekly/latest.json — 주간 동향 화면·첫 화면 주간 브리핑과 같은 파일, 숫자·문장 그대로) ---------- */
  const WK_ = E => (E && E.WEEKLY) || root.JDJ_WEEKLY || req('./weekly-core.js');
  async function weeklyTrend(a, E) {
    let W = null; try { W = E && E.loadAux ? await E.loadAux('weekly/latest') : null; } catch (e) { W = null; }
    if (!W || !W.rows) return { ok: false, why: 'nodata' };
    const K = WK_(E), rows = W.rows;
    let code = /^\d{5}$/.test(String(a.code || '')) ? String(a.code) : '';
    if (!code && a.region) {
      const t = String(a.region).replace(/\s/g, '');
      if (/^(전국|전체|대한민국|한국)$/.test(t)) code = '00';
      else { const sd = Object.keys(rows).find(c => c.length === 2 && rows[c].lv === 'sd' && (rows[c].nm === t || t.indexOf(rows[c].nm) === 0)); if (sd && t.length <= 4) code = sd;
        else { const X = ADT(E), IX = await ixOf(E), R = X && X.regionOf ? X.regionOf({ region: a.region }, E, IX) : null; if (R && R.code) code = R.code; else if (sd) code = sd; } }
    }
    if (!code) code = a.region ? '' : '00';
    const r = code === '00' ? (rows['00'] || null) : rows[code];
    if (!r && code !== '00') return { ok: false, why: 'nodata', value: { code, msg: '이 지역은 지난주 표본이 적어 주간 통계에 따로 없어요 — 시·도 값을 보세요' } };
    const top = W.top && W.top.w ? { up: (W.top.w.up || []).slice(0, 3), down: (W.top.w.down || []).slice(0, 3) } : null;
    return { ok: true, value: { region: r ? r.nm : '전국', code, week: W.w, from: W.from, to: W.to, status: K && K.statusText ? K.statusText(W) : W.status, n: r ? r.n : null, chg: r ? r.chg : null, med: r ? r.med : null, new_high_pct: r ? r.hs : null, line: r ? r.line || '' : W.kr_line || '', kr_line: W.kr_line || '', top },
      basis: [r && r.line ? r.line : W.kr_line || ''].filter(Boolean), asOf: `${W.from}~${W.to} 계약 · ${W.status === 'final' ? '확정' : '잠정(신고 진행 중)'} · 발표 ${String(W.release || '').slice(0, 10)}`,
      assume: ['같은 집(같은 단지·면적)의 직전 거래와 비교한 변동률이에요 — 표본이 적은 곳은 변동률을 내지 않아요'], src: [{ t: '국토교통부 아파트 매매 실거래가(집예보 주간 계산)', url: W.url || '' }], screen: 'weekly/' };
  }
  const DEFS = {
    weekly_trend: { t: '지난주 아파트 실거래 동향(같은 집 직전 거래 대비 변동·거래 수·신고가 비율)', d: '지난주·이번 주 집값 흐름 질문에. code 또는 region(전국·시·도·시군구).',
      args: { code: { type: 'code' }, region: { type: 'str', max: 40 } }, run: weeklyTrend },
    oneroom_rent: { t: '원룸·투룸 월세·전세 시세(빌라·오피스텔 신규 계약)', d: 'code 또는 region 필수, dong·band(1 원룸 33㎡ 이하·2 투룸) 선택.',
      args: { code: { type: 'code' }, region: { type: 'str', max: 40 }, dong: { type: 'str', max: 12 }, band: { type: 'enum', opts: ['1', '2'] } }, run: oneroomRent },
    kkang_prob: { t: '아파트 깡통전세 확률(2년 뒤 시세 < 보증금+선순위 채권)', d: 'danji(danji_find 결과)·dep 보증금·senior 선순위 채권(없으면 0) 필수, area 선택.',
      args: { danji: { type: 'danji', req: 1 }, area: { type: 'int', min: 20, max: 300 }, dep: { type: 'money' }, senior: { type: 'int', min: 0, max: 9999999 } }, run: kkangProb },
    presale_deal: { t: '분양권·입주권 실거래·웃돈(거래가 − 최고 분양가)', d: 'code 또는 region·name(단지) 필수, area 전용㎡·kind b 분양권/i 입주권·from·to(YYYYMMDD) 선택.',
      args: { code: { type: 'code' }, region: { type: 'str', max: 40 }, name: { type: 'str', max: 60 }, dong: { type: 'str', max: 20 }, area: { type: 'int', min: 10, max: 300, dec: 1 }, kind: { type: 'enum', opts: ['b', 'i'] }, from: { type: 'str', max: 8 }, to: { type: 'str', max: 8 } }, run: presaleDeal },
    market_temp: { t: '지역 아파트 시장 온도(이번 주 — 거래량·오른 거래·신고가·수급지수)', d: '요즘 분위기·시장 온도 질문에. code 또는 region(전국·시·도·시군구). 그 지역 지난 기록과 비교한 단계.',
      args: { code: { type: 'code' }, region: { type: 'str', max: 40 } }, run: marketTemp },
    comm_market: { t: '상권 지표(상가·오피스 공실률·임대료·수익률, 서울 상권 매출 변화)', d: '상가·오피스 공실률·임대료·수익률(한국부동산원 분기)·서울 상권 매출·가게 수·업종(stores)·근무지 취업자(jobs). code 또는 region, type 거르기. 사용자가 매입가를 말하고 수익·월세를 물으면 price(만 원)를 넣으세요 — 결과 example(상권 소득수익률로 연·월 임대소득 어림)을 예시로 그대로 쓰고, 개별 점포 수익이 아니라고 함께 말하세요.',
      args: { code: { type: 'code' }, region: { type: 'str', max: 40 }, type: { type: 'enum', opts: ['중대형상가', '소규모상가', '집합상가', '오피스'], soft: 1 }, price: { type: 'money' } },
      run: commMarket }
  };
  const API = { DEFS, commMarket, marketTemp, presaleDeal, kkangProb, oneroomRent, weeklyTrend };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XMKT = API;
})(typeof window !== 'undefined' ? window : globalThis);
