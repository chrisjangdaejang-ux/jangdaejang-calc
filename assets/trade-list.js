/* 최근 거래 공용 목록(calc #411 · engine #168, 대표 2026-12-20 09:59) — "중간값 하나만 보여 주면 정보가 부족해요.
   최근 거래 몇 건과 [최근 거래 더 보기], 3.3㎡당 가격까지 보여 줘야 고객이 이해하기 쉬워요."
   모든 종류(아파트·오피스텔·빌라·단독·다가구·상가·건물·분양권·전월세)의 공개 실거래 파일 → 같은 모양의 거래 줄 → 같은 표·요약·전체 목록 주소.
   숫자는 공개 자료(jangdaejang-data/data/…) 값 그대로 — 손으로 넣은 값·추정 없음. 3.3㎡당 = 금액 × 3.305785 ÷ 면적, 평 = ㎡ ÷ 3.305785(소수 첫째).
   쓰는 곳: 내 비서 답(assistant-tools recent_trades · assistant-hybrid 자동 덧붙임) · 공용 전체 목록 화면 trades/ · 단위 시험 tools/trade-list-test.js */
(function (root) {
  'use strict';
  /** 지분 거래를 면적당 가운데값에 넣는 칸(국토교통부 원자료에서 지분 거래 면적이 '산 몫'인 칸) — bldmap-core shareInUnit 과 같음 */
  const SHARE_UNIT = { land: { area: 1 }, bldg: { land: 1 }, indu: { land: 1 } };
  /** 가운데값 건수가 적을 때 알림 — bldmap-core fewNote 와 같은 기준(5건 미만) */
  const fewSay = n => n > 0 && n < 5 ? ` · ${n}건 기준이라 참고용이에요` : '';
  const HIDEJ = { house: 1, hrent: 1, bldg: 1, indu: 1, land: 1 };   // 지번을 보여 주지 않는 종류(가린 지번) — 구분상가(comm)는 국토교통부가 지번을 공개해서 보여 줘요(대표 12/26 05:02)
  const PY = 400 / 121;
  const LATEST = 5;                  // 답에 바로 보이는 최근 계약 수(대표 12/20 10:0x 추가 지시 — 3건 → 5건)
  /* 종류: 이름 · 면적 기준(쉬운 말) · 공개 파일 · 목록 길이 안내 */
  const KINDS = {
    apt: { t: '아파트', basis: '전용면적', sup: 1, file: g => 'price/' + g },
    offi: { t: '오피스텔', basis: '전용면적', file: g => 'offi/' + g },
    villa: { t: '빌라(연립·다세대)', basis: '전용면적', land: '대지권', file: g => 'villa/h/' + g, file2: g => 'villa/' + g, tx: 'villa' },   // villa/h 는 최근 3년 거래 건물만 → 원자료 전체 tx/villa(calc #454)
    house: { t: '단독·다가구', basis: '연면적', land: '대지면적', landFirst: 1, file: g => 'house/' + g, cap: 30, tx: 'house' },
    comm: { t: '상가·사무실(구분)', basis: '전용면적', file: g => 'comm/' + g, cap: 300, tx: 'comm' },
    bldg: { t: '건물(통건물)', basis: '연면적', land: '대지면적', landFirst: 1, file: g => 'comm/' + g, cap: 300, tx: 'bldg' },
    indu: { t: '공장·창고', basis: '연면적', land: '대지면적', landFirst: 1, file: g => 'tx/indu/' + g, tx: 'indu', txOnly: 1 },
    land: { t: '토지', basis: '토지면적', file: g => 'tx/land/' + g, tx: 'land', txOnly: 1 },
    presale: { t: '분양권·입주권', basis: '전용면적', file: g => 'presale/' + g, cap: 30, silv: 1 },   // 2007-06~ 전체: engine presale.py silv/{구}/ (calc #455 presale-core 와 같은 파일)
    rent: { t: '아파트 전월세', basis: '전용면적', rent: 1, supA: 1, file: g => 'rent/' + g },
    vrent: { t: '빌라 전월세', basis: '전용면적', rent: 1, file: g => 'rent/v/' + g },
    orent: { t: '오피스텔 전월세', basis: '전용면적', rent: 1, file: g => 'rent/o/' + g },
    hrent: { t: '단독·다가구 전월세', basis: '연면적', rent: 1, file: g => 'house/' + g, cap: 30, tx: 'hrent' }
  };
  /* ---------- 평형(공급면적) — 대표 2026-12-20 13:12: "아파트·주택 평당가는 보통 평형(공급면적)으로 말하니 평형을 전용면적 앞에 쓰고,
     3.3㎡당 가격은 평형 기준·전용 기준 둘 다". 공급면적은 엔진이 건축물대장(전용 + 주거공용: 계단·복도·승강기·홀·벽체)에서 계산해 공개한
     supply/{구}.json 값 그대로 — 거래 전용면적이 대장 타입과 이어진 것만. 없으면 '전용 ○㎡'만(일정 비율로 짐작하지 않음 · 12/25 점검 #654-9 — 줄마다 '평형 확인 중'이 반복돼 덜 만든 화면처럼 보이던 것). */
  const SUP = {};                      // 구 코드 → { u: {'동|지번|이름': [[거래 전용, 공급, 대장 전용, 호 수]]}, at, note }
  const PYEONG_SAY = '3.3㎡당 가격은 보통 평형(공급면적)으로 말해요. 같은 집이라도 전용면적으로 나누면 더 높게 나와요.';
  const SUP_SRC = '평형은 건축물대장 공급면적 기준이라 분양 때 부르던 평형과 1평 안팎 다를 수 있어요.';   // 대표 승인 문구(12/20)
  function setSupply(g, j) { if (/^\d{5}$/.test(String(g || ''))) SUP[g] = j && typeof j === 'object' && j.u && typeof j.u === 'object' ? j : { u: {} }; return SUP[g]; }
  const SUPP = {};
  /** 화면에서 구 평형 파일 받기(한 번만) — 실패·없음이면 빈 표(전부 '평형 확인 중') */
  function loadSupply(g) {
    g = String(g || ''); if (!/^\d{5}$/.test(g)) return Promise.resolve(null);
    if (SUP[g]) return Promise.resolve(SUP[g]);
    if (SUPP[g]) return SUPP[g];
    const B = (typeof window !== 'undefined' && window.JDJ_BASE && window.JDJ_BASE.DATA) || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/';
    if (typeof fetch !== 'function') return Promise.resolve(null);
    return (SUPP[g] = supHave(g).then(h => h ? fetch(B + 'data/supply/' + g + '.json').then(r => r.ok ? r.json() : null).catch(() => null) : null).then(j => { if (j && j.u) return setSupply(g, j); delete SUPP[g]; return null; }));
  }
  /** 평형 자료 목록(supply/index.json 의 sgg.{구}.files) — 전국 수집 중이라 아직 파일이 없는 구(files:false)는 받지 않음.
     없는 파일을 받으려다 브라우저 콘솔에 404가 남지 않게(제미나이 T-1 B01, calc #481). 목록을 못 받거나 표시가 없으면 예전처럼 받아 봄 */
  let SUPI = null;
  function supHave(g) {
    if (typeof fetch !== 'function') return Promise.resolve(true);
    const B = (typeof window !== 'undefined' && window.JDJ_BASE && window.JDJ_BASE.DATA) || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/';
    if (!SUPI) SUPI = fetch(B + 'data/supply/index.json').then(r => r.ok ? r.json() : null).catch(() => null);
    return SUPI.then(j => { const e = j && j.sgg && j.sgg[g]; return !(e && e.files === false); });
  }
  /** 비서·길잡이: 이미 쓰는 자료 받기 함수(E.loadAux 등 — 'supply/{구}' 경로)로 평형 파일 미리 받기. 못 받으면 캐시하지 않음(다음에 다시) */
  async function preSupply(g, loader) {
    g = String(g || ''); if (!/^\d{5}$/.test(g)) return null;
    const rp = preRecent(g, loader);            // 이번 달(신고 중) 매매 계약도 같이(평형 자료를 받는 모든 화면이 그대로 받게)
    if (SUP[g]) { await rp; return SUP[g]; }
    let j = null; try { j = loader ? ((await supHave(g)) ? await loader('supply/' + g) : null) : await loadSupply(g); } catch (e) { j = null; }
    await rp;
    return j && j.u ? setSupply(g, j) : null;
  }
  /* ---------- 이번 달(신고 중) 아파트 매매 계약 — 대표 반복 지시(12/20): '거래 목록·통계는 지난달에서 끊지 말고 실제 마지막 계약일까지'.
     시세 파일(price/{구}.json)은 점수·시세와 같은 기간이라 지난달까지 → 엔진 scripts/apt_recent.py 가 따로 낸 price_recent/{구}.json 을 목록에만 더한다.
     u: {'동|지번|표시명': [[계약일, 전용, 층, 금액, 유형, 평형 구간, 해제 0|1]]}, to = 시세 파일 끝 달(이 달 말일 '다음 날'부터만 더함), last = 마지막 계약일.
     시세 중간값·점수에는 쓰지 않음(목록·건수·기간 표시만). 해제 거래는 빼요. */
  const REC = {};
  function setRecent(g, j) { if (/^\d{5}$/.test(String(g || ''))) REC[g] = j && typeof j === 'object' && j.u && typeof j.u === 'object' ? j : { u: {} }; return REC[g]; }
  async function preRecent(g, loader) {
    g = String(g || ''); if (!/^\d{5}$/.test(g)) return null; if (REC[g]) return REC[g];
    let j = null; try { j = loader ? await loader('price_recent/' + g) : null; } catch (e) { j = null; }
    if (!j && !loader && typeof fetch === 'function') {
      const B = (typeof window !== 'undefined' && window.JDJ_BASE && window.JDJ_BASE.DATA) || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/';
      j = await fetch(B + 'data/price_recent/' + g + '.json').then(r => r.ok ? r.json() : null).catch(() => null);
    }
    return j && j.u ? setRecent(g, j) : null;
  }
  const mEnd = ym => { ym = String(ym || ''); if (!/^\d{6}$/.test(ym)) return ''; return ym + String(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(4, 6), 0)).getUTCDate()).padStart(2, '0'); };
  /** 이 단지(동·지번·표시명)·평형 구간(band, 없으면 전부)의 이번 달 계약 → 시세 파일 개별 거래와 같은 모양 [계약일, 전용, 층, 금액, 유형, 0].
      cut = 시세 파일 끝 달과 이 파일 to 중 늦은 달의 말일 — 그 뒤 계약만(같은 거래가 두 번 들어가지 않게). 해제 거래는 뺌 */
  function recentOf(rec, dong, jibun, name, band, toMonth) {
    const L = rec && rec.u && rec.u[`${dong}|${jibun == null ? '' : jibun}|${name}`];
    if (!Array.isArray(L)) return [];
    const a = mEnd(toMonth), b = mEnd(rec.to), cut = a > b ? a : b;
    return L.filter(t => Array.isArray(t) && t[6] !== 1 && (!band || t[5] === band) && /^\d{8}$/.test(String(t[0])) && String(t[0]) > cut && pos(t[3]) && pos(t[1]))
      .map(t => [+t[0], +t[1], t[2] == null ? null : +t[2], +t[3], t[4] === 1 ? 1 : t[4] === 0 ? 0 : 2, 0]);
  }
  /** 시세 파일 단지 행 u 의 개별 거래(u[11]) + 이번 달 계약(같은 평형 구간) — 최신순 */
  function tradesWithRecent(u, toMonth, rec) {
    const base = Array.isArray(u && u[11]) ? u[11] : [];
    rec = rec || (u && REC[String(u[0])]);
    const add = u ? recentOf(rec, u[1], String(u[8] == null ? '' : u[8]), u[2], u[3], toMonth) : [];
    return add.length ? add.concat(base).sort((x, y) => y[0] - x[0] || y[3] - x[3]) : base;
  }
  /** 단지 한 평형의 '최근 3개월' = 공개 자료 마지막 계약일(이번 달 신고 중 계약 포함)부터 거꾸로 3개월 실제 계약(메인 12/26 결정 — 1년과 같은 원칙, 지도·내 집·AI·거래 목록 공통).
      → { from, to('YYYYMMDD'), n, med(만 원, 지분 아닌 거래 전부·직거래 포함), last:{date,amt,floor} } | null */
  function recent3(u, rec, toMonth, dataEnd) {
    rec = rec || (u && REC[String(u[0])]);
    const R = tradesWithRecent(u, toMonth, rec).filter(t => Array.isArray(t) && +t[3] > 0 && /^\d{8}$/.test(String(t[0])));
    if (!R.length) return null;
    /* 끝 날 = 공개 자료 마지막 계약일(구 전체 — 신고 중 파일 last·시세 파일 끝 달 말일 중 늦은 날). 이 단지 마지막 거래일이 아님(몇 달 전 거래를 '최근 3개월'로 부르지 않게) */
    const own = Math.max(...R.map(t => +t[0])), endM = toMonth && /^\d{6}$/.test(String(toMonth)) ? +(String(toMonth) + String(new Date(Date.UTC(+String(toMonth).slice(0, 4), +String(toMonth).slice(4, 6), 0)).getUTCDate()).padStart(2, '0')) : 0;
    const to = String(Math.max(own, +(dataEnd || 0) || 0, rec && /^\d{8}$/.test(String(rec.last || '')) ? +rec.last : 0, endM)), from = periodFrom(to, 3), inP = R.filter(t => String(t[0]) >= from && String(t[0]) <= to), top = R.slice().sort((x, y) => y[0] - x[0])[0];
    return { from, to, n: inP.length, med: inP.length ? med(inP.map(t => +t[3])) : null, last: { date: String(top[0]), amt: +top[3], floor: top[2] } };
  }
  /** 신고 중인 달 안내 — rows.pend('YYYYMM')가 있으면 */
  const pendSay = ym => /^\d{6}$/.test(String(ym || '')) ? `${+String(ym).slice(4, 6)}월 계약은 아직 신고 기간(계약 뒤 30일)이라 앞으로 더 들어올 수 있어요.` : '';
  /** 거래 한 건의 공급면적(㎡) — 같은 구·동·지번·이름 + 전용면적이 0.005㎡ 안으로 같을 때만, 아니면 null */
  function supOf(g, dong, jibun, name, area) {
    const S = SUP[String(g || '')], L = S && S.u && S.u[`${dong}|${jibun}|${name}`];
    if (!Array.isArray(L) || !pos(area)) return null;
    const h = L.filter(x => Array.isArray(x) && Math.abs(+x[0] - +area) < 0.005 && pos(x[1]));
    return h.length === 1 ? +h[0][1] : null;
  }
  /** 평형 글자(소수 첫째) — '33.7평형' */
  /** 평형 글자 — 공급㎡ ÷ 3.305785 정수 반올림 '34평형'(대표 12/20 결정). 평당가 계산은 공급㎡ 그대로(이 글자로 나누지 않음) */
  const pyeong = sup => pos(sup) ? `${Math.round(+sup / PY)}평형` : '';
  /** 단지의 평형대(전용 구간) → 공급면적 평형 글자 '33평형' · 타입마다 다르면 '33~34평형'(대표 12/29: 전용 84㎡를 25평으로 적던 것 — 전용면적을 평으로 바꿔 평형처럼 쓰지 않음).
     d = { code, dong, apt, jibun?, band('84㎡대') }. 구 평형 파일(SUP)이 없거나 건축물대장에서 확인 못 한 단지는 '' — 비율로 짐작하지 않음 */
  const PBE = [0, 45, 55, 65, 80, 90, 105, 125, 150, 1e4];
  const nmKey = s => String(s || '').replace(/["'“”‘’`´ʼ\s]/g, '');
  function pyBand(d) {
    const S = d && SUP[String(d.code || '')], m = /(\d+(?:\.\d+)?)/.exec(String(d && d.band || '')); if (!S || !m || !d.apt) return '';
    const v = /이하|미만/.test(d.band) ? 1 : +m[1], i = PBE.findIndex((e, k) => k > 0 && v < e); if (i < 1) return '';
    const from = T => { const ks = Object.keys(T || {}).filter(k => { const [dg, jb, ...n] = k.split('|'); return (!d.dong || dg === d.dong) && nmKey(n.join('|')) === nmKey(d.apt) && (!d.jibun || jb === String(d.jibun)); });
      if (ks.length !== 1) return '';   // 같은 이름이 여럿이면 어느 단지인지 모르므로 적지 않음
      const ps = (Array.isArray(T[ks[0]]) ? T[ks[0]] : []).filter(x => Array.isArray(x) && +x[0] >= PBE[i - 1] && +x[0] < PBE[i] && pos(x[1])).map(x => Math.round(+x[1] / PY));
      if (!ps.length) return '';
      const lo = Math.min(...ps), hi = Math.max(...ps); return lo === hi ? `${lo}평형` : `${lo}~${hi}평형`; };
    if (!d.jibun) return '';   // 지번을 모르면(내 비서 기억은 지번을 저장하지 않음) 같은 동 같은 이름의 다른 단지일 수 있어 숫자를 적지 않음 — 최근 거래 목록에 하나뿐인 것은 '한 곳뿐'이라는 증거가 아님(ChatGPT #959)
    return from(S.u);   // 전부 확인한 공급면적(u)만 — 일부 호로 어림한 값은 어디에도 쓰지 않음(ChatGPT #959)
  }
  /** 평형 고르기 단추([data-b]·[data-rb])·제목에 공급면적 평형을 덧붙임 — 구 평형 파일을 받은 뒤(없으면 아무것도 안 함). names: 단추 순서대로 평형대 이름(없으면 data-b) */
  function tagBands(box, d, names) {
    if (!box || !d) return Promise.resolve(0);
    /* 부른 순간의 단추만 잡아 둠: 자료를 기다리는 사이 다른 단지로 바뀌면 그 단추들은 화면에서 떨어져 나가므로 새 단지에 앞 단지 평형이 붙지 않음(ChatGPT #959 반례) */
    const L = Array.from(box.querySelectorAll('.bands [data-b],.bands [data-rb]')).map((el, i) => [el, el.dataset.b || (names || [])[i]]).concat(Array.from(box.querySelectorAll('[data-pyb]')).map(el => [el, el.dataset.pyb]));
    const who = { code: d.code, dong: d.dong, jibun: d.jibun, apt: d.apt };
    return loadSupply(who.code).then(() => {
      let n = 0;
      L.forEach(([el, band]) => { if (!box.contains(el)) return; const p = pyBand(Object.assign({ band }, who)); let s = el.querySelector('.pyb'); if (!p) { if (s) s.remove(); return; }
        if (!s) { s = document.createElement('small'); s.className = 'pyb'; s.style.cssText = 'margin-left:4px;font-weight:700'; el.appendChild(s); } s.textContent = p; n++; });
      return n;
    }).catch(() => 0);
  }
  /** 공급㎡ 소수 첫째 */
  const supTxt = sup => pos(sup) ? `공급 ${(Math.round(+sup * 10) / 10).toLocaleString('ko-KR')}㎡` : '';
  const BASIS_SAY = { '전용면적': '전용면적(집 안 실제 사용 면적)', '연면적': '연면적(건물 모든 층 바닥 면적 합)', '대지면적': '대지면적(건물이 선 땅 면적)', '대지권': '대지권(내 몫의 땅 면적)', '토지면적': '토지면적(거래한 땅 면적)' };

  const pos = x => Number.isFinite(+x) && +x > 0 ? +x : null;
  const ymd = x => { const s = String(x == null ? '' : x).replace(/\D/g, ''); return /^\d{8}$/.test(s) ? s : ''; };
  /** 3.3㎡당 가격(만 원) — 금액·면적 중 하나라도 없으면 null(추정 안 함) */
  const unit = (amt, area) => pos(amt) && pos(area) ? +amt * PY / +area : null;   // 반올림은 글자로 바꿀 때만 — 여기서 만 원으로 반올림해 3.3㎡당 5천 원 미만 땅 거래가 0이 되어 가운데값에서 말없이 빠지던 것
  /** ㎡ → 평(소수 첫째) */
  const py = a => pos(a) ? Math.round(+a / PY * 10) / 10 : null;
  const lt1 = m => { const w = Math.round(m * 1e4); return w >= 1000 ? `${Math.round(w / 1000)}천 원` : `${w.toLocaleString('ko-KR')}원`; };   // 1만 원이 안 되는 값(땅 3.3㎡당 3천 원 등)을 0원으로 만들지 않음 — 거래 목록·지도·비서가 같은 글자
  function won(man) {
    if (+man > 0 && +man < 0.95) return lt1(+man);
    man = Math.round(+man || 0); const e = Math.floor(man / 10000), r = man % 10000;
    return man <= 0 ? '0원' : (e ? e.toLocaleString('ko-KR') + '억' : '') + (r ? (e ? ' ' : '') + r.toLocaleString('ko-KR') + '만' : '') + ' 원';
  }
  const dateKo = d => { d = ymd(d); return d ? d.slice(0, 4) + '.' + d.slice(4, 6) + (d.slice(6) === '00' ? '' : '.' + d.slice(6)) : ''; };
  const dateLong = d => { d = ymd(d); return d ? `${+d.slice(0, 4)}년 ${+d.slice(4, 6)}월` + (d.slice(6) === '00' ? '' : ` ${+d.slice(6)}일`) : ''; };
  const areaTxt = a => pos(a) ? `${Math.round(+a * 100) / 100}㎡(${py(a)}평)` : '미확인';
  /** 아파트 면적 글자 — 전용면적은 ㎡만(평으로 바꾸면 평형으로 오해, 대표 12/29), 평형은 확인된 공급면적으로만 */
  const m2Txt = a => pos(a) ? `${Math.round(+a * 100) / 100}㎡` : '미확인';
  const aptArea = r => r.sup ? `${pyeong(r.sup)} · ${supTxt(r.sup)} · 전용 ${m2Txt(r.area)}` : `전용 ${m2Txt(r.area)}`;
  const fl = f => f == null || f === '' || !Number.isFinite(+f) ? null : +f;
  function med(a) { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2)) : null; }

  /* ---------- 종류별 공개 파일 → 같은 모양의 거래 줄 ----------
     줄 = { date, dong, name, jibun, floor, area, land, amt, dep, mon, renew('신규'|'갱신'|''), direct(1 직거래·0 중개·null 모름), share(지분), sub(유형) } */
  function rowsOf(kind, data, data2, g) {   // g: 구 코드(전월세 파일에는 구 코드가 없어 평형을 붙일 때 필요)
    const out = [], K = KINDS[kind];
    if (!K || !data || typeof data !== 'object') return out;
    const push = r => { r.date = ymd(r.date); if (r.date && (pos(r.amt) || r.dep != null)) out.push(r); };
    if (kind === 'apt') {
      /* 이번 달(신고 중) 계약을 같은 단지·평형 줄에 더함(REC, preSupply 가 받아 둠). 구 전체 파일(hist 있음)이면 시세 목록에 아직 없는 단지·평형 계약도 더함 */
      const to = data.hist && data.hist.to, seen = new Set(); let pend = '';
      const one = (g, dong, name, jibun, t, rc) => { push({ date: t[0], dong, name, jibun, floor: fl(t[2]), area: pos(t[1]), amt: pos(t[3]), direct: t[4] === 1 ? 1 : t[4] === 0 ? 0 : null, hi: t[5] === 1 ? 1 : 0,
        sup: supOf(g, dong, jibun, name, t[1]), rc: rc ? 1 : 0 }); if (rc && (!pend || String(t[0]).slice(0, 6) < pend)) pend = String(t[0]).slice(0, 6); };
      for (const u of Array.isArray(data.units) ? data.units : []) {
        if (!Array.isArray(u)) continue;
        const j = String(u[8] == null ? '' : u[8]), rec = REC[String(u[0])];
        for (const t of Array.isArray(u[11]) ? u[11] : []) if (Array.isArray(t)) one(u[0], u[1], u[2], j, t, 0);
        if (rec) { seen.add(`${u[0]}|${u[1]}|${j}|${u[2]}|${u[3]}`); for (const t of recentOf(rec, u[1], j, u[2], u[3], to)) one(u[0], u[1], u[2], j, t, 1); }
      }
      const g0 = data.hist && Array.isArray(data.units) && data.units[0] ? String(data.units[0][0]) : '', rec0 = g0 && REC[g0];
      if (rec0) for (const key of Object.keys(rec0.u)) {
        const [dong, jibun, ...ns] = key.split('|'), name = ns.join('|');
        const L = (rec0.u[key] || []).filter(t => Array.isArray(t) && !seen.has(`${g0}|${dong}|${jibun}|${name}|${t[5]}`));
        for (const t of recentOf({ to: rec0.to, u: { [key]: L } }, dong, jibun, name, '', to)) one(g0, dong, name, jibun, t, 1);
      }
      if (pend) out.pend = pend;
    } else if (kind === 'offi') {
      for (const u of Array.isArray(data.units) ? data.units : []) {
        if (!u || !Array.isArray(u.t)) continue;
        for (const t of u.t) if (Array.isArray(t)) push({ date: t[0], dong: u.d, name: u.n, jibun: String(u.j || ''), floor: fl(t[2]), area: pos(t[1]), amt: pos(t[3]), hi: t[4] === 1 ? 1 : 0, direct: t[5] === 1 ? 1 : t[5] === 0 ? 0 : null });
      }
    } else if (kind === 'villa') {
      /* 전체 이력(villa/h ta) — 대지권은 건물 카드(villa/{구} b.tr)와 계약일·금액·전용·층이 정확히 맞을 때만(충돌하면 비움, PR #413 과 같은 규칙) */
      const land = new Map(), k = (key, d, p, a, f) => key + '|' + [String(d), +p, +a, f == null || f === '' ? '' : String(+f)].join('|');
      for (const b of data2 && Array.isArray(data2.b) ? data2.b : []) {
        for (const t of Array.isArray(b.tr) ? b.tr : []) { if (!Array.isArray(t)) continue; const kk = k([b.d, b.j, b.n].join('|'), t[0], t[1], t[2], t[4]), s = pos(t[3]); if (s) land.set(kk, land.has(kk) && land.get(kk) !== s ? null : s); }
      }
      const ta = data.ta && typeof data.ta === 'object' ? data.ta : {};
      for (const key of Object.keys(ta)) {
        const [dong, jibun, ...ns] = key.split('|');
        for (const t of Array.isArray(ta[key]) ? ta[key] : []) if (Array.isArray(t)) push({ date: t[0], dong, name: ns.join('|'), jibun, floor: fl(t[2]), area: pos(t[1]), amt: pos(t[3]), direct: t[4] === 1 ? 1 : t[4] === 0 ? 0 : null, land: land.get(k(key, t[0], t[3], t[1], t[2])) || null });
      }
    } else if (kind === 'house') {
      const ta = Array.isArray(data.ta);   // 엔진 #505 ta = 최근 2년 매매 전부(rt 와 같은 칸) — 있으면 30건 미리 보기(rt) 대신(대표 12/24 23:37)
      if (ta) out.full2 = data.c2 && data.c2.from ? String(data.c2.from) : '1';
      for (const t of ta ? data.ta : Array.isArray(data.rt) ? data.rt : []) if (Array.isArray(t)) push({ date: t[0], dong: t[1], sub: t[2], jibun: String(t[3] || ''), name: '', area: pos(t[4]), land: pos(t[5]), amt: pos(t[7]), direct: t[8] === '직거래' ? 1 : t[8] === '중개거래' ? 0 : null, by: t[6] || '' });
    } else if (kind === 'comm' || kind === 'bldg') {
      const L = data.tr && Array.isArray(data.tr[kind === 'comm' ? 'c' : 'g']) ? data.tr[kind === 'comm' ? 'c' : 'g'] : [];
      for (const t of L) if (Array.isArray(t)) push({ date: t[0], dong: t[1], jibun: String(t[2] || ''), sub: t[3] || '', zone: t[4] || '', name: '', area: pos(t[5]), land: pos(t[6]), floor: fl(t[7]), amt: pos(t[8]), direct: (+t[9] & 1) ? 1 : 0, share: (+t[9] & 2) ? 1 : 0, hi: (+t[9] & 4) ? 1 : 0, by: t[10] || '' });
    } else if (kind === 'presale') {
      for (const t of Array.isArray(data.rt) ? data.rt : []) if (Array.isArray(t)) push({ date: t[0], dong: t[1], name: t[2], jibun: String(t[3] || ''), area: pos(t[4]), floor: fl(t[5]), amt: pos(t[6]), sub: t[7] === '입' ? '입주권' : '분양권', direct: t[8] === '직거래' ? 1 : t[8] === '중개거래' ? 0 : null });
    } else if (kind === 'rent' || kind === 'vrent' || kind === 'orent') {
      for (const u of Array.isArray(data.units) ? data.units : []) {
        if (!Array.isArray(u)) continue;
        const L = u.find((x, i) => i >= 7 && Array.isArray(x) && x.length && Array.isArray(x[0]) && x[0].length >= 6);   // 계약 목록 칸(아파트 u[10], 빌라·오피스텔도 같은 모양 — 첫 줄이 계약 배열인 칸)
        for (const t of L || []) if (Array.isArray(t)) push({ date: t[0], dong: u[0], name: u[1], jibun: String(u[3] || ''), floor: fl(t[2]), area: pos(t[1]), dep: Number.isFinite(+t[3]) ? +t[3] : null, mon: Number.isFinite(+t[4]) ? +t[4] : null, renew: t[5] === 1 ? '갱신' : t[5] === 0 ? '신규' : '', direct: null, amt: null, sup: kind === 'rent' && g ? supOf(g, u[0], String(u[3] || ''), u[1], t[1]) : null });
      }
    } else if (kind === 'hrent') {
      for (const t of Array.isArray(data.rr) ? data.rr : []) if (Array.isArray(t)) push({ date: t[0], dong: t[1], sub: t[2], name: '', area: pos(t[3]), dep: Number.isFinite(+t[4]) ? +t[4] : null, mon: Number.isFinite(+t[5]) ? +t[5] : null, renew: t[6] === '갱신' ? '갱신' : t[6] === '신규' ? '신규' : '', direct: null, amt: null });
    }
    out.sort((a, b) => b.date.localeCompare(a.date) || (b.amt || b.dep || 0) - (a.amt || a.dep || 0));
    if (K.cap && out.length >= K.cap && !out.full2) out.capped = out[out.length - 1].date;   // 구 전체 최근 N건만 담긴 파일 — 이 날짜보다 앞선 기간 건수는 다 세지 못함
    return out;
  }

  /** 거르기: dong(쉼표 여러 개), name(이름 일부), from/to(YYYYMMDD), amin/amax(㎡), direct('x' 직거래 빼기), deal('j' 전세 'w' 월세) */
  const carry = (o, rows) => { if (rows && rows.miss && rows.miss.length) o.miss = rows.miss; if (rows && rows.none) o.none = true; if (rows && rows.upto) o.upto = rows.upto; if (rows && rows.stale && rows.stale.length) o.stale = rows.stale; return o; };
  function filter(rows, f) {
    f = f || {};
    const ds = String(f.dong || '').split(',').map(s => s.trim()).filter(Boolean), nm = String(f.name || '').replace(/\s/g, '');
    const o = rows.filter(r => (!ds.length || ds.includes(r.dong)) && (!nm || String(r.name || '').replace(/\s/g, '').indexOf(nm) >= 0)
      && (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to)
      && (!f.amin || (r.area && r.area >= +f.amin)) && (!f.amax || (r.area && r.area <= +f.amax))
      && (f.direct !== 'x' || r.direct !== 1) && (f.deal !== 'j' || r.mon === 0) && (f.deal !== 'w' || r.mon > 0));
    if (rows.capped) o.capped = rows.capped;
    carry(o, rows);   // 못 받은 연도·자료 없음 표시 — 거른 뒤에도 '거래 없음'과 가르게
    if (rows.pend && o.some(r => r.rc)) o.pend = rows.pend;
    return o;
  }

  /** ㎡·3.3㎡당 값의 가운데값: 반올림하지 않은 값으로 구하고 1만 원부터는 만 원 단위(지도 bldmap-core stat 과 같은 값) */
  const medX = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
  const medU = a => { const v = medX(a); return v != null && v >= 0.95 ? Math.round(v) : v; };
  /** 요약: 중간값(지분만 제외, 직거래 포함 — 대표 지시 12/21 '모든 거래 그대로') · 건수 · 실제 첫·마지막 계약일 · 최근 3건. nd = 그중 직거래 건수(표시용) */
  function summary(kind, rows) {
    const K = KINDS[kind] || {};
    if (K.rent) {
      /* 전세·월세 대표값 = 신규 계약(갱신 아닌 계약 — 2021.6 이전 구분 칸 없는 계약은 신규로, assets/rep-core.js rentRep 과 같은 규칙, 메인 12/27).
         갱신 포함 값은 참고 칸(jnA·jmedA·wnA·wdepA·wmonA) — 지도 말풍선·AI region_lease 와 같은 정의 */
      const ja = rows.filter(r => r.mon === 0 && r.dep > 0), wa = rows.filter(r => r.mon > 0), nw = r => r.renew !== '갱신';
      const j = ja.filter(nw), w = wa.filter(nw);
      return { n: rows.length, jn: j.length, jmed: med(j.map(r => r.dep)), wn: w.length, wdep: med(w.map(r => r.dep)), wmon: med(w.map(r => r.mon)), basis: '신규 계약',
        jnA: ja.length, jmedA: med(ja.map(r => r.dep)), wnA: wa.length, wdepA: med(wa.map(r => r.dep)), wmonA: med(wa.map(r => r.mon)), from: rows.length ? rows[rows.length - 1].date : '', to: rows.length ? rows[0].date : '', latest: rows.slice(0, LATEST) };
    }
    /* 면적당 가운데값에 지분 거래 넣기(대표 12/26 08:18) — 지분 거래 면적이 산 몫인 칸만: 토지 면적·통건물/공장 대지면적(bldmap-core shareInUnit 과 같은 규칙). 총액 가운데값은 늘 지분 뺌 */
    const SU = SHARE_UNIT[kind] || {}, ok = rows.filter(r => r.amt && !r.share);
    const ua = rows.filter(r => r.amt && (!r.share || SU.area)), ul = rows.filter(r => r.amt && (!r.share || SU.land));
    const u = ua.map(r => unit(r.amt, r.area)).filter(Boolean), lu = ul.map(r => unit(r.amt, r.land)).filter(Boolean);
    const un = ua.filter(r => unit(r.amt, r.area)).length, lun = ul.filter(r => unit(r.amt, r.land)).length, ush = ua.filter(r => r.share && unit(r.amt, r.area)).length, lush = ul.filter(r => r.share && unit(r.amt, r.land)).length;
    const su = K.sup ? ok.map(r => unit(r.amt, r.sup)).filter(Boolean) : [];   // 평형(공급) 기준 — 공급면적이 확인된 거래만
    return { n: rows.length, mn: ok.length, med: med(ok.map(r => r.amt)), umed: medU(u), lumed: K.land ? medU(lu) : null, ulow: kind === 'land' && u.length >= 5 ? (m => u.filter(v => v * 10 < m).length)(medX(u)) : 0,   /* ulow = 가운데값의 10분의 1이 안 되는 땅 거래 수 — 빼지 않고 몇 건인지 밝힘(대표 원칙: 특이 거래는 빼지 말고 설명과 함께) */ un, lun, ush, lush, smed: K.sup ? medU(su) : null, sn: su.length, nd: rows.filter(r => r.direct === 1).length, ndm: ok.filter(r => r.direct === 1).length,   /* ndm = 중간값에 쓴 거래(지분 뺌) 중 직거래 — '3건(직거래 30건 포함)'처럼 기준 건수보다 큰 수가 붙던 것(12/26 값 일치 점검, 개포동 토지) */
      from: rows.length ? rows[rows.length - 1].date : '', to: rows.length ? rows[0].date : '', latest: rows.slice(0, LATEST) };
  }

  /* ---------- 원자료 전체 연도별 파일(engine tx_export, calc #454 대표 12/20 19:32 '확보한 자료 일부만 제공 금지 · 기간 선택') ----------
     tx/<종류>/<구>.json 색인(연도별 건수 y · 공개 시작 연도 pub · 전 연도 건수 all · 실제 첫/마지막 계약일 from/to)
     tx/<종류>/<구>/<연도>.json.gz — 고른 기간의 연도 파일만 받아(기본 최근) 같은 거래 줄로 바꿈. 검색·비서·리포트가 이 함수 하나를 씀. */
  const LOSS = new Map();             // 방금 못 받은 연도 파일 'tx/종류/구/연도' → 시각(도구가 답에 밝힘 — asst-nonres gaps). 다시 받으면 지움
  const TXC = {};                     // '종류|구|연도' → 거래 줄 배열(한 번 받은 연도는 다시 안 받음)
  function txRow(kind, t) {
    if (!Array.isArray(t)) return null;
    if (kind === 'house') return { date: String(t[0]), dong: t[1], sub: t[2], jibun: String(t[3] || ''), name: '', area: pos(t[4]), land: pos(t[5]), amt: pos(t[7]), direct: t[8] === 1 ? 1 : t[8] === 0 ? 0 : null, by: t[6] || '' };
    if (kind === 'hrent') return { date: String(t[0]), dong: t[1], sub: t[2], name: '', area: pos(t[3]), dep: Number.isFinite(+t[4]) ? +t[4] : null, mon: Number.isFinite(+t[5]) ? +t[5] : null, renew: t[6] === 1 ? '갱신' : t[6] === 0 ? '신규' : '', direct: null, amt: null, by: t[7] || '' };
    if (kind === 'comm' || kind === 'bldg' || kind === 'indu') return { date: String(t[0]), dong: t[1], jibun: String(t[2] || ''), sub: t[3] || '', zone: t[4] || '', name: '', area: pos(t[5]), land: pos(t[6]), floor: fl(t[7]), amt: pos(t[8]), direct: (+t[9] & 1) ? 1 : 0, share: (+t[9] & 2) ? 1 : 0, by: t[10] || '' };
    if (kind === 'villa') return { date: String(t[0]), dong: t[1], jibun: String(t[2] || ''), name: t[3] || '', area: pos(t[4]), land: pos(t[5]), floor: fl(t[6]), amt: pos(t[7]), direct: t[8] === 1 ? 1 : t[8] === 0 ? 0 : null, sub: '' };
    if (kind === 'land') return { date: String(t[0]), dong: t[1], jibun: String(t[2] || ''), sub: t[3] || '', zone: t[4] || '', name: '', area: pos(t[5]), amt: pos(t[6]), direct: (+t[7] & 1) ? 1 : 0, share: (+t[7] & 2) ? 1 : 0 };
    return null;
  }
  /* 건물 이름 괄호 속 사람 이름 숨기기(assets/nm-tidy.js — 모든 화면 같은 함수). 연도 묶음(gz)은 Response.json 을 거치지 않아 여기서 정리 */
  const NMT = () => (typeof window !== 'undefined' && window.JDJ_NMT) || (typeof require === 'function' ? (() => { try { return require('./nm-tidy.js'); } catch (e) { return null; } })() : null);
  async function gunzipJson(buf) { const j = await gunzipRaw(buf), T = NMT(); return T ? T.tidyDoc(j) : j; }
  async function gunzipRaw(buf) {
    const u = new Uint8Array(buf);
    if (u[0] === 0x1f && u[1] === 0x8b) {
      if (typeof DecompressionStream === 'function') { const st = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip')); return JSON.parse(await new Response(st).text()); }
      if (typeof require === 'function') return JSON.parse(require('zlib').gunzipSync(Buffer.from(u)).toString('utf8'));
      throw new Error('gzip 풀기 불가');
    }
    return JSON.parse(new TextDecoder('utf-8').decode(u));     // 서버가 이미 풀어 보낸 경우
  }
  const dataBase = () => (typeof window !== 'undefined' && window.JDJ_BASE && window.JDJ_BASE.DATA) || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/';
  /* 보관 저장소(Cloudflare R2, 대표 12/20 20:59 승인): 색인 at === 'r2' 면 연도 파일은 AI 상담 서버(Worker) GET /tx/… 에서 받음
     (GitHub Pages 용량 한도 — Pages 엔 색인만). 그 밖(at 없음)은 예전처럼 공개 사이트 data/tx/… */
  const WK_TX = 'https://jipyebo-ai.chrisjangdaejang.workers.dev';
  const txBase = () => { const u = String((typeof window !== 'undefined' && window.JDJ_SITE && window.JDJ_SITE.AI_WORKER_URL) || WK_TX).replace(/\/+$/, ''); return /^https:\/\/[a-z0-9.-]+\.workers\.dev$/.test(u) ? u : WK_TX; };
  const txUrl = (p, at) => at === 'r2' ? txBase() + '/' + p : dataBase() + 'data/' + p;
  /** 못 받은 연도 안내(쉬운 말). 못 받은 것을 '거래 없음'이나 0건으로 말하지 않기 위한 글 — 화면·표 공용 */
  /* 자료 읽기 약속(1/2 #1040) — 거래 줄 배열에는 늘 읽은 상태가 붙어 다닌다:
       표시 없음 = 모두 읽음(그래서 0건이면 정말 0건) · miss ['2025'] = 그 연도를 못 받음 · miss ['전체'] = 무엇이 있는지도 모름(색인·옛 파일 모두 못 받음) · none = 공개 자료 파일이 없음(404)
       · upto '20261130' = 더 새 자료(연도별 파일)를 못 받아 옛 공개 파일이 덮는 날까지만 앎 — 그 뒤가 낀 기간은 건수를 내지 않음
       · miss ['202505'] = 색인에 적힌 못 받은 달(#1035·#1045) · stale [{y}] = 색인과 판이 다른 연도 파일(#1043 — 새 자료로 바뀌는 중, 건수가 조금 다를 수 있음)
     0건이라고 말해도 되는 것은 물어본 기간에 표시가 없을 때뿐이다. 기간별 표·월별 표·1년 전 비교·거래 목록·coverage 가 모두 missYears·staleIn 두 함수로 같은 표시를 읽는다. */
  const ALL_LOST = '전체';
  /* 표시는 해(2025)이거나 달(202505) — 물어본 기간(from~to)과 겹치는 것만 */
  const missYears = (rows, from, to) => ((rows && rows.miss) || []).map(String).filter(y => y === ALL_LOST || ((!from || y >= String(from).slice(0, y.length)) && (!to || y <= String(to).slice(0, y.length))));
  const staleIn = (rows, from, to) => ((rows && (rows.stale || (rows.tx && rows.tx.stale))) || []).filter(x => (!from || String(x.y) >= String(from).slice(0, 4)) && (!to || String(x.y) <= String(to).slice(0, 4)));
  const missKo = ys => { const Y = ys.filter(y => y.length === 4), M = ys.filter(y => y.length === 6 && Y.indexOf(y.slice(0, 4)) < 0); return [Y.length ? Y.join('·') + '년' : ''].concat(M.map(m => `${m.slice(0, 4)}년 ${+m.slice(4)}월`)).filter(Boolean).join('·'); };
  const missTag = ys => ys.indexOf(ALL_LOST) >= 0 ? '자료 못 받음' : missKo(ys) + ' 자료 못 받음';
  const missSay = ys => ys.length ? `${ys.indexOf(ALL_LOST) >= 0 ? '' : missKo(ys) + ' '}거래 자료를 받지 못했어요. 거래가 없다는 뜻이 아니에요.` : '';
  /** 공개 자료 한 개 읽기 → {st:'ok', j} · {st:'none'}(404 = 파일 없음) · {st:'lost'}(끊김·서버 오류·못 읽는 내용). getJ 가 그냥 null 을 주면 까닭을 모르므로 못 받은 것으로 봄 */
  async function read1(p, getJ) {
    try {
      let j; if (getJ) j = await getJ(p); else { const r = await fetch(dataBase() + 'data/' + p + '.json'); if (!r.ok) return { st: r.status === 404 ? 'none' : 'lost' }; j = await r.json(); }
      return j && typeof j === 'object' ? { st: 'ok', j } : { st: 'lost' };
    } catch (e) { return { st: e && e.status === 404 ? 'none' : 'lost' }; }
  }
  /* ---------- 색인과 연도 파일의 판 맞추기(한 곳) ----------
     색인은 10분, 연도 파일은 하루까지 옛것이 올 수 있어 색인은 새것·파일은 옛것이면 건수가 어긋남(2027.01.01 노원 7,847 ↔ 7,823, 의정부 5,475 ↔ 5,467).
     색인 yd[연도][1] = 그 파일의 지문(md5 — engine tx_export), y[연도] = 건수. 받은 바이트의 지문이 다르면: ① 브라우저 캐시를 건너뛰고 다시 받음(주소 ?m=지문 — 서버도 옛 사본을 버림)
     ② 그래도 다르면 색인이 옛것일 수 있어 색인을 새로 받아 견줌 ③ 그래도 다르면 받은 것을 쓰되 tx.stale 로 밝힘(완전한 자료처럼 말하지 않음) */
  function md5(buf) {
    const u = new Uint8Array(buf), n = u.length, N = ((n + 8) >> 6) + 1, w = new Int32Array(N * 16); for (let i = 0; i < n; i++) w[i >> 2] |= u[i] << ((i & 3) << 3);
    w[n >> 2] |= 0x80 << ((n & 3) << 3); w[N * 16 - 2] = n << 3; w[N * 16 - 1] = Math.floor(n / 536870912);
    const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], T = new Int32Array(64); for (let i = 0; i < 64; i++) T[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
    let a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    for (let o = 0; o < w.length; o += 16) { const A = a, B = b, C = c, D = d;
      for (let i = 0; i < 64; i++) { const r = i >> 4, f = r === 0 ? (b & c) | (~b & d) : r === 1 ? (d & b) | (~d & c) : r === 2 ? b ^ c ^ d : c ^ (b | ~d), k = r === 0 ? i : r === 1 ? (5 * i + 1) & 15 : r === 2 ? (3 * i + 5) & 15 : (7 * i) & 15, x = (a + f + T[i] + w[o + k]) | 0, s = S[r * 4 + (i & 3)]; a = d; d = c; c = b; b = (b + ((x << s) | (x >>> (32 - s)))) | 0; }
      a = (a + A) | 0; b = (b + B) | 0; c = (c + C) | 0; d = (d + D) | 0; }
    return [a, b, c, d].map(v => [0, 8, 16, 24].map(s => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
  }
  /** 색인에 적힌 그 해의 판 → { md5, n } (예전 색인은 건수만) */
  const txWant = (idx, y) => { const d = idx && idx.yd && idx.yd[y], m = Array.isArray(d) && /^[0-9a-f]{32}$/.test(String(d[1])) ? String(d[1]) : '', n = idx && idx.y ? +idx.y[y] : NaN; return { md5: m, n: n >= 0 ? n : null }; };
  /** 받은 파일이 그 판인지: 지문이 있으면 지문, 없으면 건수 · 견줄 것이 없으면 true */
  const txSame = (want, sum, n) => (want.md5 ? sum === want.md5 : want.n != null ? n === want.n : true);
  async function txYear(kind, g, y, getBin, at, idx, reIdx) {
    let want = txWant(idx, y); const key = kind + '|' + g + '|' + y, hit = TXC[key];
    /* 지문이 없는 색인은 건수만으로 판을 알 수 없어 색인의 끝 날·받은 때까지 같아야 외워 둔 줄을 씀 */
    const gen = i => JSON.stringify([i && i.to, i && i.at]); let gs = gen(idx);
    if (hit && (!hit.ver || (!hit.stale && txSame(want, hit.ver.md5, hit.ver.n) && (want.md5 || hit.ver.gen === gs)))) return hit;   // 색인이 새로 바뀌었으면 외워 둔 옛 줄을 쓰지 않음
    const p = 'tx/' + kind + '/' + g + '/' + y + '.json.gz';
    const get = async again => { const m = want.md5, u = txUrl(p, at), b = getBin ? await getBin(again && m ? p + '?m=' + m : p, at) : await fetch(m ? u + '?m=' + m : u, again ? { cache: 'reload' } : undefined).then(r => r.ok ? r.arrayBuffer() : null);
      if (!b) return null; const j0 = await gunzipJson(b); if (!j0 || !Array.isArray(j0.r)) return null; const n = j0.r.length;   // 모양이 깨진 파일은 '거래 0건'이 아니라 못 읽은 것
      return { j: j0, ver: { md5: want.md5 ? md5(b) : '', n } }; };
    let F = await get(!want.md5 && !!hit).catch(() => null), same = F && txSame(want, F.ver.md5, F.ver.n);
    if (F && !same) { const F2 = await get(true).catch(() => null); if (F2) { F = F2; same = txSame(want, F.ver.md5, F.ver.n); } }
    if (F && !same && reIdx) { const i2 = await reIdx(), w2 = txWant(i2, y); if (i2 && (w2.md5 || w2.n != null)) { if (txSame(w2, F.ver.md5, F.ver.n)) { want = w2; same = true; } else if (w2.md5 && w2.md5 !== want.md5) { want = w2; const F3 = await get(true).catch(() => null); if (F3) { F = F3; same = txSame(want, F.ver.md5, F.ver.n); } } } }
    if (!F) { if (reIdx) await reIdx(); return null; }   // 파일이 없어진 것일 수도 있어 색인을 새로 받아 봄(바뀌었으면 loadSrc 가 연도부터 다시)
    const j = F.j, L = [];
    L.ver = F.ver; L.ver.gen = gen(reIdx && reIdx.got ? reIdx.got() || idx : idx); if (!same) L.stale = { y: String(y), got: F.ver.n, want: want.n };
    for (const t of (j && Array.isArray(j.r) ? j.r : [])) { const r = txRow(kind, t); if (r && ymd(r.date) && (pos(r.amt) || r.dep != null)) { r.date = ymd(r.date); L.push(r); } }
    return (TXC[key] = L);
  }
  /** 고른 기간(from·to YYYYMMDD, 비우면 처음·끝)의 거래 줄 — 색인이 없거나 이 종류에 연도 파일이 없으면 null(부르는 쪽이 옛 파일로)
      o.getJ(path) = JSON 받기(비서 E.loadAux 등, 'tx/…' 경로) · o.getBin(path) = 바이너리 받기(없으면 fetch) · o.idx = 이미 받은 색인 */
  /* 분양권·입주권: engine presale.py silv/{구}/index.json(years[]·단지 c[]) + silv/{구}/{연도}.json(rows) — presale-core.js 와 같은 파일·같은 칸 */
  async function loadSilv(g, o) {
    const X = o.idx ? { st: 'ok', j: o.idx } : await read1('silv/' + g + '/index', o.getJ); let ix = X.j;
    if (X.st !== 'ok' || !Array.isArray(ix.years)) return { st: X.st === 'none' ? 'none' : 'lost', rows: null };
    const f = ymd(o.from), t = ymd(o.to), base = dataBase() + 'data/silv/' + g + '/', anew = typeof fetch === 'function' ? p => fetch(base + p + '.json', { cache: 'reload' }).then(r => r.ok ? r.json() : null).catch(() => null) : null;
    const live = i => i.years.filter(y => y && (+y.n > 0)), inY = i => live(i).map(y => String(y.y)).filter(y => (!f || y >= f.slice(0, 4)) && (!t || y <= t.slice(0, 4))).sort().reverse();
    /* 색인 판 = 색인 내용 전부(그 해 줄·단지 사전·해제 수·만든 날). 판이 같을 때만 외워 둔 줄을 쓰고, 지문이 없는 동안은 10분까지만(같은 날 금액만 정정되면 색인으로는 알 수 없음).
       engine presale.py: n = 그 해 공개 파일의 줄 수(해제 포함), raw = 금액·면적이 빈 원자료까지 센 수 → 맞는지는 n 으로만 봄(1/2 ChatGPT #1064) · md5 = 그 해 파일 지문(있으면) */
    const mark = v => md5(new TextEncoder().encode(JSON.stringify(v)));
    const good = j => !!j && Array.isArray(j.rows), sigI = new Map(), sigOf = i => { if (!sigI.has(i)) sigI.set(i, mark(i)); return sigI.get(i); };
    const bytes = (y, again) => (typeof fetch === 'function' ? fetch(base + y + '.json', again ? { cache: 'reload' } : undefined).then(r => r.ok ? r.arrayBuffer() : null).then(b => (b ? { j: JSON.parse(new TextDecoder().decode(b)), sum: md5(b) } : null)).catch(() => null) : Promise.resolve(null));
    const before = {};
    let fresh = null; const reIdx = () => fresh || (fresh = anew('index').then(i => (i && Array.isArray(i.years) ? i : null)));
    const readY = async (i, y, re) => {
      const key = 'presale|' + g + '|' + y, yi = live(i).find(v => String(v.y) === y) || {}, sum = /^[0-9a-f]{32}$/.test(String(yi.md5 || '')) ? String(yi.md5) : '', s = sigOf(i), hit = TXC[key], old = y in before ? before[y] : (before[y] = hit || null);   // old = 이번 읽기 전에 외워 둔 줄(이번에 막 받은 것과 견주지 않음)
      if (hit && !hit.stale && (sum ? hit.sum === sum && hit.sig === s : hit.sig === s && Date.now() - hit.at < 6e5)) return hit;
      let j = null, sure = false;                             // sure = 이 색인의 그 해 파일이 맞다고 확인됨
      if (sum) { let B = await bytes(y); if (!B || B.sum !== sum) B = await bytes(y, true) || B; if (B && good(B.j)) { j = B.j; sure = B.sum === sum; } }
      if (!j) { j = (await read1('silv/' + g + '/' + y, o.getJ)).j || null; sure = good(j) && !sum && j.rows.length === +yi.n; }
      /* 지문이 없고 전에 읽은 적이 있으면: 색인은 바뀌었는데 내용이 그대로일 때 캐시를 건너뛰고 다시 받음. 그래도 그대로거나 못 받으면 정정이 아직 안 온 것일 수 있어 완전하다고 하지 않음(다음에 다시 물어봄) */
      if (!sum && anew && good(j) && (!sure || old)) {
        /* 두 번 받은 것 가운데 어느 쪽이 새것인지: 앞의 것이 외워 둔 것과 같으면 나중 것이 새것. 앞의 것이 이미 달라졌는데 나중 것이 또 다르면(더 옛 사본일 수 있음) 앞의 것을 쓰되 완전하다고 하지 않음(1/2 ChatGPT #1064 4차) */
        const j2 = await anew(y), n1 = j.rows.length === +yi.n, same2 = good(j2) && mark(j2.rows) === mark(j.rows), isOld = old && mark(j.rows) === old.mark;
        if (good(j2) && !same2 && (isOld || !n1)) { j = j2; sure = j.rows.length === +yi.n; }
        else sure = n1 && same2 && (!isOld || old.sig === s);
      }
      /* 지문이 없으면 단지 사전(c[].n 살아 있는 수 · nx 해제 수 — 전체 기간)과도 견줌: 그 해의 산 거래·해제가 사전보다 많으면 다른 판 */
      if (sure && !sum) { const A = {}, Xn = {}; for (const r of j.rows) if (Array.isArray(r)) { const q = r[6] === 1 ? Xn : A; q[r[0]] = (q[r[0]] || 0) + 1; }
        for (const c of Array.isArray(i.c) ? i.c : []) if (c && ((c.n != null && (A[c.id] || 0) > +c.n) || (c.nx != null && (Xn[c.id] || 0) > +c.nx))) { sure = false; break; } }
      if (!sure && re) await re();
      if (!good(j)) return null;
      const C = {}; for (const c of Array.isArray(i.c) ? i.c : []) if (c && c.id != null) C[c.id] = c;
      const L = []; L.sig = s; L.sum = sum; L.at = Date.now(); L.mark = mark(j.rows); if (!sure) L.stale = { y, got: j.rows.length, want: +yi.n };
      for (const r of j.rows) {
        if (!Array.isArray(r) || r[6] === 1) continue;       // 해제 거래 뺌
        const c = C[r[0]] || {}, d = ymd(r[1]); if (!d || !pos(r[4])) continue;
        L.push({ date: d, dong: c.dong || '', name: c.nm || '', jibun: '', area: pos(r[2]), floor: fl(r[3]), amt: pos(r[4]), sub: r[5] === 'i' ? '입주권' : '분양권', direct: r[7] === 1 ? 1 : r[7] === 0 ? 0 : null, prem: r[9] == null ? null : +r[9] });
      }
      return (TXC[key] = L);
    };
    const readAll = (i, re) => Promise.all(inY(i).map(y => readY(i, y, re).catch(() => null)));
    let parts = await readAll(ix, anew ? reIdx : null); const i2 = fresh ? await fresh : null;
    if (i2 && sigOf(i2) !== sigOf(ix)) { ix = i2; parts = await readAll(ix, null); }   // 새 색인이면 연도 목록부터 다시(위 연도별 파일과 같은 규칙)
    const ys = inY(ix), all = live(ix);
    const out = [], fail = [], stale = parts.filter(L => L && L.stale).map(L => L.stale);
    parts.forEach((L, i) => { if (L) for (const r of L) out.push(r); else fail.push(ys[i]); });
    out.sort((a, b) => b.date.localeCompare(a.date) || (b.amt || 0) - (a.amt || 0));
    if (fail.length) out.miss = fail.slice().sort();   // 분양권·입주권도 같은 약속(1/2 ChatGPT #1040)
    if (stale.length) out.stale = stale;
    const ds = (Array.isArray(ix.c) ? ix.c : []).map(c => [c.first, c.last]);
    const first = ds.map(x => ymd(x[0])).filter(Boolean).sort()[0] || '', last = ds.map(x => ymd(x[1])).filter(Boolean).sort().pop() || '';
    const gap = ix.years.filter(y => y && +y.bad > 0 && !(+y.n > 0) && (!f || String(y.y) >= f.slice(0, 4)) && (!t || String(y.y) <= t.slice(0, 4))).map(y => String(y.y));   // 원자료는 있는데 금액·면적이 비어 한 줄도 못 낸 해: 0건이 아니라 모름
    if (gap.length) out.miss = (out.miss || []).concat(gap).sort();
    out.tx = { idx: { from: first, to: last, whole: 1, y: Object.fromEntries(all.map(y => [String(y.y), +y.n])) }, years: ys.filter(y => fail.indexOf(y) < 0), fail: fail.concat(gap), stale, pub: null, first, last, older: 0 };
    return { st: 'ok', rows: out };
  }
  /* 옛 공개 파일에 그 종류 거래 칸이 실제로 있는지 — {} 같은 엉뚱한 내용을 '거래 0건'으로 읽지 않게(#1040). 칸은 rowsOf 가 읽는 칸과 같음 */
  const isA = Array.isArray, isO = v => !!v && typeof v === 'object' && !isA(v);
  const SHAPE = { apt: j => isA(j.units), offi: j => isA(j.units), rent: j => isA(j.units), vrent: j => isA(j.units), orent: j => isA(j.units), villa: j => isO(j.ta), house: j => isA(j.ta) || isA(j.rt), hrent: j => isA(j.rr), presale: j => isA(j.rt), comm: j => isO(j.tr) && isA(j.tr.c), bldg: j => isO(j.tr) && isA(j.tr.g) };
  const SHAPE2 = { villa: j => isA(j.b) };
  /** 옛 공개 파일이 덮는 마지막 날 — 파일에 적힌 마지막 달(to), 아파트는 months·hist.to. 적혀 있지 않으면 담긴 마지막 거래 날까지만 */
  function coverEnd(j, R) { const t = String(j.to || (j.hist && j.hist.to) || (isA(j.months) && j.months[j.months.length - 1]) || ''); return /^\d{6}$/.test(t) ? t + String(new Date(Date.UTC(+t.slice(0, 4), +t.slice(4), 0)).getUTCDate()).padStart(2, '0') : ymd(t) || (R.length ? R.reduce((m, r) => r.date > m ? r.date : m, '') : ''); }
  /** 연도별 파일 읽기의 바탕: {st, rows}. st 'ok' = 색인을 읽음(못 받은 연도는 rows.miss) · 'lost' = 색인을 못 받음 · 'none' = 색인 파일이 없음 · 'na' = 이 종류·지역은 연도별 파일을 안 씀 */
  async function loadSrc(kind, g, o) {
    o = o || {}; const K = KINDS[kind]; g = String(g || '');
    if (K && K.silv && /^\d{5}$/.test(g)) return loadSilv(g, o);
    if (!K || !K.tx || !/^\d{5}$/.test(g)) return { st: 'na', rows: null };
    const X = o.idx ? { st: 'ok', j: o.idx } : await read1('tx/' + K.tx + '/' + g, o.getJ); let idx = X.j;   // 색인을 새로 받으면 바꿔 낌(#1043)
    if (X.st !== 'ok' || !idx.y || typeof idx.y !== 'object') return { st: X.st === 'none' ? 'none' : 'lost', rows: null };
    const f = ymd(o.from), t = ymd(o.to), inY = i => Object.keys(i.y).filter(y => /^\d{4}$/.test(y) && i.y[y] > 0 && (!f || y >= f.slice(0, 4)) && (!t || y <= t.slice(0, 4))).sort().reverse();
    /* 색인 세대: 파일이 색인과 안 맞으면 색인을 한 번 새로 받고, 색인이 바뀌었으면 '그 색인으로' 연도 목록부터 다시 잡아 모든 해를 다시 견줌.
       (처음 잡은 연도 목록을 그대로 쓰면 새 색인에만 있는 새해 파일을 읽지도 않고 0건·완전이라고 말함 — 1/2 ChatGPT #1064) 다시 받은 색인과도 안 맞는 해는 txYear 가 stale 로 밝힘 */
    const sig = i => JSON.stringify([i.y, i.yd || 0, i.to || '', i.miss || 0]);
    let fresh = null; const reIdx = o.getBin ? null : () => fresh || (fresh = fetch(dataBase() + 'data/tx/' + K.tx + '/' + g + '.json', { cache: 'reload' }).then(r => r.ok ? r.json() : null).then(i => (got = i && i.y && typeof i.y === 'object' ? i : null)).catch(() => null));
    let got = null; if (reIdx) reIdx.got = () => got;
    const readAll = (i, re) => Promise.all(inY(i).map(y => txYear(K.tx, g, y, o.getBin, i.at, i, re).catch(() => null)));
    let parts = await readAll(idx, reIdx); const i2 = fresh ? await fresh : null;
    if (i2 && sig(i2) !== sig(idx)) { idx = i2; parts = await readAll(idx, null); }
    const ys = inY(idx);
    const out = [], fail = [], stale = [];
    parts.forEach((L, i) => { if (L && L.stale) stale.push(L.stale); if (L) for (const r of L) out.push(r); else fail.push(ys[i]); });
    out.sort((a, b) => b.date.localeCompare(a.date) || (b.amt || b.dep || 0) - (a.amt || a.dep || 0));
    ys.forEach(y => { const p = 'tx/' + K.tx + '/' + g + '/' + y; if (fail.indexOf(y) >= 0) LOSS.set(p, Date.now()); else LOSS.delete(p); });
    /* 색인에 적힌 못 받은 달도 같은 표시로(받은 범위 안의 것만) */
    const mm = (Array.isArray(idx.miss) ? idx.miss : []).map(String).filter(m => /^\d{6}$/.test(m) && (!f || m >= f.slice(0, 6)) && (!t || m <= t.slice(0, 6)) && fail.indexOf(m.slice(0, 4)) < 0);
    if (fail.length || mm.length) out.miss = fail.concat(mm).sort();
    if (stale.length) out.stale = stale;
    out.tx = { idx, was: Object.keys((X.j && X.j.y) || {}), years: ys.filter(y => fail.indexOf(y) < 0), fail, stale, pub: idx.pub || null, first: idx.from || '', last: idx.to || '',
      older: Object.keys(idx.all || {}).filter(y => idx.pub && y < idx.pub).reduce((s, y) => s + (+idx.all[y] || 0), 0) };
    return { st: 'ok', rows: out };
  }
  /** 연도별 파일의 거래 줄(못 받은 연도는 .miss). 색인을 못 읽으면 null — 0건이 아니라 '모름'이므로 부르는 쪽은 '거래 없음'으로 말하면 안 됨 */
  async function loadTx(kind, g, o) { return (await loadSrc(kind, g, o)).rows; }
  /** 구 파일 뒤에 이번 달 거래를 이어 붙일 때: 여러 종류를 모두 읽었을 때만 {종류: 줄[]}, 하나라도 못 받으면 null(일부만 붙이면 모자란 건수가 전체처럼 보임 → 지난달까지의 구 파일 그대로 씀). 파일이 없는 종류(404)는 빈 배열 */
  async function loadAll(kinds, g, o) {
    const P = await Promise.all(kinds.map(k => loadSrc(k, g, Object.assign({}, o)).catch(() => ({ st: 'lost', rows: null }))));
    if (P.some(p => p.st === 'lost' || (p.rows && (p.rows.miss || p.rows.stale)))) return null;   // 판이 안 맞는 파일도 덜 들어온 것일 수 있어 붙이지 않음
    return Object.fromEntries(kinds.map((k, i) => [k, P[i].rows || []]));
  }
  /** 공용 읽기: 연도별 파일이 있으면 그것(기간만큼), 없으면 지금 공개 파일(rowsOf). 늘 배열을 주고, 읽은 상태(miss·none)가 함께 감 */
  async function loadRows(kind, g, o) {
    o = o || {}; const K = KINDS[kind]; if (!K) return [];
    const S = await loadSrc(kind, g, o).catch(() => ({ st: 'lost', rows: null })), tx = S.rows;
    if (tx && (tx.length || tx.tx.years.length)) return tx;
    const give = async (v, p, ok) => { const X = v !== undefined ? (v && typeof v === 'object' ? { st: 'ok', j: v } : { st: 'lost' }) : await read1(p, o.getJ); return X.st === 'ok' && !(ok && ok(X.j)) ? { st: 'lost' } : X; }, NO = { st: 'none' };
    const A = K.txOnly ? NO : await give(o.d1, K.file(g), SHAPE[kind]), B = K.file2 && !K.txOnly ? await give(o.d2, K.file2(g), SHAPE2[kind]) : { st: 'ok', j: null };
    if (A.st === 'ok') {
      let R = rowsOf(kind, A.j, B.j || null, g) || [];
      /* 새 색인이 덮는 해(공개 시작 연도~끝 연도)는 색인 말이 맞음: 거기 없다는 해의 거래를 옛 파일에서 되살리지 않음(1/2 ChatGPT #1064). 못 받은 해와 색인 시작 전만 옛 파일로 */
/* 색인이 덮는 시작: 공개 시작 연도(pub)만 믿음 — from 은 '그 지역 첫 거래일'이라 정정·삭제로 움직여 경계가 못 됨. pub 이 없는 예전 색인은 바뀌기 전 색인까지 합쳐 가장 이른 해, 분양권(whole)은 전체 기간을 덮음 */
      if (tx) { const I = tx.tx.idx || {}, a0 = /^\d{4}/.test(String(I.pub || '')) ? String(I.pub).slice(0, 4) : I.whole ? '' : Object.keys(I.y || {}).concat(tx.tx.was || []).sort()[0] || '', ms0 = (tx.miss || []).map(m => String(m).slice(0, 4)); R = R.filter(r => { const y = r.date.slice(0, 4); return (a0 && y < a0) || ms0.indexOf(y) >= 0; }); }
      const y0 = R.length ? R.reduce((m, r) => r.date < m ? r.date : m, '9').slice(0, 4) : '9';
      if (!R.length && tx && !tx.miss) return tx;             // 색인이 '거래 없음'이라고 확인해 준 지역
      const newer = S.st === 'lost' || !!(tx && tx.miss), up = newer ? coverEnd(A.j, R) : '';   // 더 새 연도별 파일이 있어야 하는데 못 받음
      const ms = B.st === 'lost' || (newer && !up) ? [ALL_LOST] : ((tx && tx.miss) || []).filter(y => y <= y0);   // 옛 파일이 덮지 못하는(첫 거래 해까지의) 못 받은 연도는 그대로 남김
      if (ms.length) R.miss = ms; if (up) R.upto = up; return R;
    }
    if (tx) return tx;                                        // 색인은 읽음: 연도 파일을 못 받았으면 miss, 거래가 없는 지역이면 정말 0건
    const R = []; if (S.st === 'lost' || A.st === 'lost') R.miss = [ALL_LOST]; else R.none = true; return R;
  }
  /** 판이 다른 파일 안내 */
  const staleSay = L => (L && L.length ? L.map(x => `${x.y}년 거래 파일이 새 자료로 바뀌는 중이라 ${x.want != null && x.got != null && x.want !== x.got ? `${Math.abs(x.want - x.got).toLocaleString('ko-KR')}건이 다를 수 있어요` : '방금 들어온 거래가 빠져 있을 수 있어요'}`).join(' · ') : '');
  /** 물어본 기간(from~to, YYYYMMDD)의 자료를 모두 읽었는지 — '거래 없음(0건)'은 zero 가 참일 때만 말할 수 있음(2024년 해남군 답 1,768건을 읽지도 않고 '거래가 없었어요'라던 것).
      rows = loadTx·loadRows 결과. 돌려줌 { zero, fail 못 받은 해·달, before 자료 시작 전이 섞임(자료 첫 날), after 아직 신고가 안 들어온 기간(자료 끝 날), none 색인을 못 받음, say 쉬운 말 } */
  function coverage(rows, from, to) {
    const X = rows && rows.tx, I = X && X.idx, f = ymd(from), t = ymd(to);
    if (!I && rows && rows.none) return { zero: false, none: 1, fail: [], say: '이 지역·종류는 공개 거래 파일이 없어요' };
    if (!I || !f || !t) return { zero: false, none: 1, fail: [], say: '거래 원자료를 지금 받지 못했어요' };
    const first = ymd(X.first || I.from), last = ymd(X.last || I.to), start = X.pub ? String(X.pub) + '0101' : first, inY = y => y >= f.slice(0, 4) && y <= t.slice(0, 4);
    const fail = (X.fail || []).map(String).filter(inY).sort().map(y => y + '년').concat((Array.isArray(I.miss) ? I.miss : []).map(String).filter(m => /^\d{6}$/.test(m) && m >= f.slice(0, 6) && m <= t.slice(0, 6)).map(m => `${m.slice(0, 4)}년 ${+m.slice(4)}월`));
    const before = start && f < start ? start : '', after = last && f > last ? last : '';
    const old = staleIn(rows, f, t);   // 색인과 판이 다른 파일(새 자료로 바뀌는 중) — 완전한 건수로 말하지 않음
    const say = [fail.length ? `${fail.join('·')} 자료를 지금 받지 못했어요` : '', staleSay(old), before ? `공개 자료가 ${dateLong(before)}부터라 그 전 거래는 확인할 수 없어요` : '', after ? `${dateLong(after)} 계약까지만 신고가 들어와 있어 그 뒤 기간은 아직 알 수 없어요` : ''].filter(Boolean).join(' · ');
    return { zero: !fail.length && !before && !after && !old.length, none: 0, fail, before, after, stale: old, say };
  }
  /** 이 종류 공개 연도 안내(쉬운 말) — 공개 시작 연도 전 거래가 원자료에 있으면 알려 줌(숨기지 않음) */
  function txSay(kind, rows) {
    const X = rows && rows.tx; if (!X || !X.idx) return '';
    const I = X.idx, first = I.from ? dateLong(I.from) : '', last = I.to ? dateLong(I.to) : '';
    return `${KINDS[kind].t} 개별 거래는 ${first}부터 ${last} 계약분까지 공개돼 있어요.` + (X.older ? ` 그 전(${X.pub}년 이전) 거래 ${X.older.toLocaleString('ko-KR')}건은 보관 자료로 옮기는 중이라 아직 목록에 없어요.` : '') + (X.fail.length ? ` ${X.fail.join('·')}년 자료를 받지 못했어요. 잠시 뒤 다시 시도해 주세요.` : '') + (X.stale && X.stale.length ? ` ${staleSay(X.stale)}.` : '');
  }

  /* ---------- 표 ---------- */
  function head(kind) {
    const K = KINDS[kind] || {};
    if (K.rent) return ['계약일', kind === 'hrent' ? '동·유형' : '단지·건물·층', K.supA ? '평형 · 전용㎡' : `${K.basis}㎡(평)`, '보증금', '월세', '신규·갱신'];
    if (kind === 'house' || kind === 'bldg' || kind === 'indu') return ['계약일', '동·유형', '대지면적㎡(평)', '연면적㎡(평)', '거래가', '대지 3.3㎡당', '연면적 3.3㎡당(참고)', '거래 구분'];
    if (kind === 'land') return ['계약일', '읍·면·동·지번·지목', '토지면적㎡(평)', '거래가', '3.3㎡당', '용도지역', '거래 구분'];   // 대표 12/20 10:34: 단독·다가구·건물은 땅(대지면적) 기준이 먼저, 연면적은 참고
    if (kind === 'villa') return ['계약일', '건물·동·층', '전용㎡(평)', '거래가', '전용 3.3㎡당', '대지권 3.3㎡당', '거래 구분'];
    if (K.sup) return ['계약일', '단지·동·층', '평형 · 전용㎡', '거래가', '평형(공급) 기준 3.3㎡당', '전용 기준 3.3㎡당', '거래 구분'];   // 대표 12/20 13:12: 평형 먼저, 3.3㎡당 가격 두 기준
    return ['계약일', kind === 'comm' ? '동·용도·층' : '단지·건물·동·층', '전용㎡(평)', '거래가', '전용 3.3㎡당', '거래 구분'];
  }
  const gubun = r => [r.direct === 1 ? '직거래' : r.direct === 0 ? '중개거래' : '', r.share ? '지분' : '', r.sub && /입주권|분양권/.test(r.sub) ? r.sub : ''].filter(Boolean).join(' · ') || '미확인';
  function cells(kind, r) {
    /* 지번: 국토교통부가 가리거나 일부만 공개하는 단독·다가구·상가·건물·공장·토지는 보여 주지 않음(12/25 점검 #654-8 — 지도 카드 '지번은 보여 드리지 않아요'와 같게). 빌라·오피스텔 등 공개 지번은 그대로 */
    const K = KINDS[kind] || {}, place = [r.name, r.dong, r.jibun && !r.name && !HIDEJ[kind] && !/\*/.test(r.jibun) ? r.jibun : '', r.sub && !/입주권|분양권/.test(r.sub) ? r.sub : '', r.floor != null ? r.floor + '층' : ''].filter(Boolean).join(' · ');
    if (K.rent) return [dateKo(r.date), place || '-', K.supA ? aptArea(r) : areaTxt(r.area), r.dep != null ? won(r.dep) : '미확인', r.mon > 0 ? `${r.mon.toLocaleString('ko-KR')}만 원` : r.mon === 0 ? '없음(전세)' : '미확인', r.renew || '미기재'];
    const u = unit(r.amt, r.area), lu = unit(r.amt, r.land);
    if (kind === 'house' || kind === 'bldg' || kind === 'indu') return [dateKo(r.date), place, areaTxt(r.land), areaTxt(r.area), won(r.amt), lu ? won(lu) : '미확인', u ? won(u) : '미확인', gubun(r)];
    if (kind === 'land') return [dateKo(r.date), [r.dong, r.jibun, r.sub].filter(Boolean).join(' · '), areaTxt(r.area), won(r.amt), u ? won(u) : '미확인', r.zone || '미기재', gubun(r)];
    if (kind === 'villa') return [dateKo(r.date), place, areaTxt(r.area), won(r.amt), u ? won(u) : '미확인', lu ? won(lu) : '미확인', gubun(r)];
    if (K.sup) { const su = unit(r.amt, r.sup); return [dateKo(r.date), place, aptArea(r), won(r.amt), su ? won(su) : '-', u ? won(u) : '미확인', gubun(r)]; }
    return [dateKo(r.date), place, areaTxt(r.area), won(r.amt), u ? won(u) : '미확인', gubun(r)];
  }

  /* 기간별 거래 수(대표 12/20 추가 지시: 최근 1년·6개월·3개월·1개월) — 기준일 포함, 달력상 N개월 전 같은 날(월말 보정) 다음 날부터(PR #413 redev 와 같은 규칙)
     대표 12/24 22:17: 짧은 기간부터 — 최근 1개월을 맨 위에 펼치고 3개월·6개월·1년은 [다른 기간 보기] 안에 접어 둠. 알고 싶은 기간은 고객이 단추로 고름(pick).
     같은 날 날짜 규칙: 기준일이 그 달 말일이면 N개월 전 달 말일의 다음 날 = 그 달 1일부터(1개월 11.01~11.30 · 3개월 09.01~ · 6개월 06.01~ · 1년 전년 12.01~) — 6개월만 05.31~ 처럼 어긋나던 것 */
  const PERIODS = [[1, '최근 1개월'], [3, '최근 3개월'], [6, '최근 6개월'], [12, '최근 1년']];
  const pLabel = m => m % 12 === 0 ? `최근 ${m / 12}년` : `최근 ${m}개월`;
  function periodFrom(to, months) {
    to = ymd(to); if (!to) return '';
    const y = +to.slice(0, 4), m = +to.slice(4, 6) - 1, d = +to.slice(6) || 1;
    const eom = new Date(Date.UTC(y, m + 1, 0)).getUTCDate() === d;   // 기준일이 그 달 말일
    const st = new Date(Date.UTC(y, m - months, 1)), last = new Date(Date.UTC(st.getUTCFullYear(), st.getUTCMonth() + 1, 0)).getUTCDate();
    st.setUTCDate((eom ? last : Math.min(d, last)) + 1);
    return String(st.getUTCFullYear()) + String(st.getUTCMonth() + 1).padStart(2, '0') + String(st.getUTCDate()).padStart(2, '0');
  }
  /** 질문 글에서 고객이 말한 기간(개월) — '최근 3개월'·'한 달'·'반년'·'1년'·'3년' → 3·1·6·12·36, 없으면 0 */
  function monthsOf(text) {
    const t = String(text || '').replace(/\s+/g, ' ');
    const KN = { 한: 1, 일: 1, 두: 2, 이: 2, 세: 3, 삼: 3, 네: 4, 사: 4, 다섯: 5, 오: 5, 여섯: 6, 육: 6 };
    let m = /(\d{1,2}|한|두|세|네|다섯|여섯)\s*(개월|달)/.exec(t);
    if (m) { const n = KN[m[1]] || +m[1]; return n >= 1 && n <= 24 ? n : 0; }
    if (/반\s*년/.test(t)) return 6;
    m = /(\d{1,2}|한|일|두|이|세|삼|네|사|다섯|오)\s*년\s*(동안|간|치|사이|내|전부터|새|$|\s|거래|실거래|매매|전세|월세|계약|기준|통계|추이|흐름|중간값|시세)/.exec(t);
    if (m && /(최근|지난|요\s*몇|동안|간\b|사이|거래|실거래|매매|전세|월세|계약|통계|추이|흐름|시세|중간값)/.test(t)) { const n = KN[m[1]] || +m[1]; return n >= 1 && n <= 10 ? n * 12 : 0; }
    return 0;
  }
  /* ---------- 달력 기간(대표 12/31 15:51 — 외부 개발사 통화: '1월부터 12월까지' 물었는데 최근 거래만 주거나 '월별로 정리할 수 없다'고 하던 것) ----------
     기간·대상·거래 방식은 AI 가 질문을 이해해 도구 칸(from·to·name·deal·lease)으로 넘기고, 여기서는 그 값만 날짜로 바꿈(질문 글자를 다시 읽어 짐작하지 않음).
     from·to = 'YYYY'·'YYYY-MM'·'YYYY-MM-DD', today = 'YYYYMMDD'. 돌려줌 { from, to, asked, label } | null(순서가 틀림·아직 오지 않은 기간) */
  const eomD = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(), pad2 = n => String(n).padStart(2, '0');
  function rangeOf(from, to, today) {
    const td = ymd(today), cut = (v, end) => { const d = String(v || '').replace(/\D/g, ''); return d.length === 8 ? d : d.length === 6 ? d + (end ? pad2(eomD(+d.slice(0, 4), +d.slice(4))) : '01') : d.length === 4 ? d + (end ? '1231' : '0101') : ''; };
    const real = d => /^\d{8}$/.test(d) && +d.slice(4, 6) >= 1 && +d.slice(4, 6) <= 12 && +d.slice(6) >= 1 && +d.slice(6) <= eomD(+d.slice(0, 4), +d.slice(4, 6));   // 2월 30일 같은 없는 날짜 거절
    const f = cut(from), t = to ? cut(to, 1) : td; if (!td || !real(f) || !real(t) || f > t || f > td) return null;
    const ko = d => `${d.slice(0, 4)}년 ${+d.slice(4, 6)}월`;
    return { from: f, to: t > td ? td : t, asked: t, label: f.slice(0, 6) === t.slice(0, 6) ? ko(f) : f.slice(0, 4) === t.slice(0, 4) ? `${ko(f)}~${+t.slice(4, 6)}월` : `${ko(f)}~${ko(t)}` };
  }
  /* ---------- 달력 말 읽기(한 곳) — '작년·올해·이번 달·지난 분기·작년 상반기'는 자료 끝 달이 아니라 오늘(한국 시간) 날짜로 정함 ----------
     1월 1일에 자료는 아직 지난해 12월까지라, 자료 끝 달로 정하면 '작년'이 재작년이 되고 '이번 달'이 지난달이 됨(2027.01.01 순위가 2025년으로 나가던 것).
     '최근 N개월·N년'은 여기서 읽지 않음(자료 마지막 계약일부터 세는 기간 — periodFrom).
     calKey(글) → 열쇠: ty 올해 · ly 작년 · lly 재작년 · y2025 · (앞의 것)-h1/-h2 상·하반기 · -q1~-q4 분기 · -m03 그달 · -m03~06 · tm/pm/ppm 이번·지난·지지난 달 · tq/pq 이번·지난 분기 · th/ph 이번·지난 반기 · tw/pw/ppw 이번·지난·지지난 주(월~일) · h1·h2·q1~q4 해 없이 말한 것(가장 최근에 시작한 것) · a1 1년 전 그달 · ''
     calRange(열쇠, 오늘) → { from, to(그 기간 끝 날), label, future } */
  const CAL_KEY = /^(?:(?:ty|ly|lly|y\d{4})(?:-(?:h[12]|q[1-4]|m\d\d(?:~\d\d)?))?|(?:ty|ly|lly|y\d{4})-m\d\d\|(?:ty|ly|lly|y\d{4})-m\d\d|ym\d{6}|tm|pm|ppm|tq|pq|th|ph|tw|pw|ppw|h[12]|q[1-4]|a\d{1,2}|r\d{8}-\d{8})$/;
  const CAL_CMP = /(재작년|작년|지난\s*해|전년|올해|전월|지난\s*달|지난\s*주|지난\s*분기|전\s*분기|직전\s*분기)\s*(?:도)?\s*(대비|보다|동기|동월|이맘때|같은\s*(?:때|기간|달|분기)|(?:이랑|랑|하고|과|와|에)\s*(?:비교|비해|비하면|견주|같은))/g;   // 견주는 말('작년보다 늘었어?')은 기간이 아님
  function calKey(text) {
    const s = String(text || '').replace(CAL_CMP, ' '), HAE = '해(?!운대|남|안)';
    const YR = `재작년|작년|지난\\s*${HAE}|전년도?|올해|금년|이번\\s*${HAE}|올\\s*한\\s*해|올(?=\\s*(?:상반기|하반기|[1-4]\\s*분기))|20\\d\\d\\s*년`;
    const yk = w => { w = w.replace(/\s/g, ''); return /^재작년/.test(w) ? 'lly' : /^(작년|지난해|전년)/.test(w) ? 'ly' : /^20\d\d년/.test(w) ? 'y' + w.slice(0, 4) : 'ty'; }, p2 = n => String(+n).padStart(2, '0'), okM = n => +n >= 1 && +n <= 12;
    let m = new RegExp(`(${YR})\\s*(\\d{1,2})\\s*월?\\s*(?:부터|에서|~|∼|〜|-|–)\\s*(?:(${YR})\\s*)?(\\d{1,2})\\s*월`).exec(s);
    if (m && okM(m[2]) && okM(m[4])) { const a = yk(m[1]), b = m[3] ? yk(m[3]) : a; if (a === b && +m[2] <= +m[4]) return `${a}-m${p2(m[2])}~${p2(m[4])}`; if (a !== b) return `${a}-m${p2(m[2])}|${b}-m${p2(m[4])}`; }
    m = new RegExp(`(재작년|${YR})`).exec(/재작년/.test(s) ? s.slice(s.indexOf('재작년')) : s);
    const ROLL = /(최근|동안|연속|별)/, half = /(상|하)반기(?!별)/.exec(s), qt = /(최근\s*)?(?<!\d)([1-4])\s*(?:\/\s*4\s*)?분기(?!\s*(?:동안|연속|별|간|치))/.exec(s), q = qt && !qt[1] ? qt[2] : '';
    if (m) { const y = yk(m[1]), after = s.slice(s.indexOf(m[1]) + m[1].length), mo = /^\s*(?:도|의|에)?\s*(\d{1,2})\s*월/.exec(after) || /^[^\d]{1,12}?(?<!\d)(\d{1,2})\s*월(?!세)/.exec(after);
      return half ? `${y}-${half[1] === '상' ? 'h1' : 'h2'}` : q ? `${y}-q${q}` : mo && okM(mo[1]) ? `${y}-m${p2(mo[1])}` : y; }
    if (/지지난\s*달/.test(s)) return 'ppm';
    if (/(지난|저번)\s*달|전월(?!세)/.test(s)) return 'pm';
    if (/(이번\s*달|이달|금월|당월)/.test(s)) return 'tm';
    const JU = '주(?!택|민|공|변|상|유|거|식|소|차|요)';
    if (new RegExp('지지난\\s*' + JU).test(s)) return 'ppw';
    if (new RegExp('(지난|저번)\\s*' + JU).test(s)) return 'pw';
    if (new RegExp('(이번|금)\\s*' + JU).test(s)) return 'tw';
    if (/(지난|저번|직전|전)\s*분기(?!별)/.test(s)) return 'pq';
    if (/(이번|현재|금)\s*분기(?!별)/.test(s)) return 'tq';
    if (/(지난|저번|직전)\s*반기/.test(s)) return 'ph';
    if (/이번\s*반기/.test(s)) return 'th';
    if (half) return half[1] === '상' ? 'h1' : 'h2';
    if (q) return 'q' + q;
    m = /(?<!\d)(\d{1,2}|일|한)\s*년\s*전(?:에|의)?\s*(?:[가-힣0-9·]{1,10}\s+){0,4}?(거래|실거래|계약|시세|가격|매매|얼마|순위)/.exec(s);
    if (m && !/(지은|지어|준공|입주|샀|산\s|매수|취득|분양받)/.test(m[0])) return 'a' + (+m[1] || 1);
    return '';
  }
  function calRange(key, today) {
    const td = ymd(today), k = String(key || ''); if (!td) return null;
    const Y = +td.slice(0, 4), M = +td.slice(4, 6), eo = (y, m) => `${y}${pad2(m)}${pad2(eomD(y, m))}`, mAdd = (y, m, d) => { const v = y * 12 + m - 1 + d; return [Math.floor(v / 12), v % 12 + 1]; };
    const mk = (y1, m1, y2, m2) => ({ from: `${y1}${pad2(m1)}01`, to: eo(y2, m2) }), part = (y, s) => { let x = /^h([12])$/.exec(s); if (x) return mk(y, x[1] === '1' ? 1 : 7, y, x[1] === '1' ? 6 : 12); x = /^q([1-4])$/.exec(s); if (x) return mk(y, x[1] * 3 - 2, y, x[1] * 3); x = /^m(\d\d)(?:~(\d\d))?$/.exec(s); return x && +x[1] >= 1 && +x[1] <= 12 && +(x[2] || x[1]) <= 12 && +(x[2] || x[1]) >= +x[1] ? mk(y, +x[1], y, +(x[2] || x[1])) : null; };
    const yOf = w => (w === 'ty' ? Y : w === 'ly' ? Y - 1 : w === 'lly' ? Y - 2 : /^y\d{4}$/.test(w) ? +w.slice(1) : 0);
    let r = null, m;
    if (k.indexOf('|') > 0) { const [a, b] = k.split('|').map(x => calRange(x, td)); r = a && b && a.from <= b.to ? { from: a.from, to: b.to } : null; }
    else if ((m = /^(ty|ly|lly|y\d{4})(?:-(.+))?$/.exec(k))) r = m[2] ? part(yOf(m[1]), m[2]) : mk(yOf(m[1]), 1, yOf(m[1]), 12);
    else if ((m = /^ym(\d{4})(\d{2})$/.exec(k))) r = +m[2] >= 1 && +m[2] <= 12 ? mk(+m[1], +m[2], +m[1], +m[2]) : null;
    else if ((m = { tm: 0, pm: -1, ppm: -2 }[k]) != null) { const [y, n] = mAdd(Y, M, m); r = mk(y, n, y, n); }
    else if (k === 'tq' || k === 'pq') { const [y, n] = mAdd(Y, Math.floor((M - 1) / 3) * 3 + 1, k === 'pq' ? -3 : 0); r = mk(y, n, y, n + 2); }
    else if (k === 'th' || k === 'ph') { const [y, n] = mAdd(Y, M > 6 ? 7 : 1, k === 'ph' ? -6 : 0); r = mk(y, n, y, n + 5); }
    else if (/^[hq]\d$/.test(k)) { r = part(Y, k); if (r && r.from > td) r = part(Y - 1, k); }
    else if ((m = { tw: 0, pw: -7, ppw: -14 }[k]) != null) { const d = new Date(Date.UTC(Y, M - 1, +td.slice(6))), f = x => x.toISOString().slice(0, 10).replace(/-/g, ''), a = new Date(+d - ((d.getUTCDay() + 6) % 7) * 864e5 + m * 864e5); r = { from: f(a), to: f(new Date(+a + 6 * 864e5)) }; }
    else if ((m = /^a(\d{1,2})$/.exec(k))) r = mk(Y - +m[1], M, Y - +m[1], M);
    else if ((m = /^r(\d{8})-(\d{8})$/.exec(k))) r = m[1] <= m[2] ? { from: m[1], to: m[2] } : null;
    if (!r) return null;
    const a = r.from, b = r.to, ko = x => `${x.slice(0, 4)}년 ${+x.slice(4, 6)}월`, whole = a.slice(6) === '01' && b === eo(+b.slice(0, 4), +b.slice(4, 6));
    return { from: a, to: b, future: a > td, label: !whole ? `${dateKo(a)}~${dateKo(b)}` : a.slice(0, 6) === b.slice(0, 6) ? ko(a) : a.slice(0, 4) === b.slice(0, 4) ? `${ko(a)}`.replace('월', '') + `~${+b.slice(4, 6)}월` : `${ko(a)}~${ko(b)}` };
  }
  /** 글에 나온 달력 말마다의 기간(작년과 재작년 → 두 개) */
  function calAll(text, today) {
    const s = String(text || ''), td = today || kstToday(), RX = /(?:재작년|작년|지난\s*해(?!운대|남|안)|전년|올해|금년|이번\s*해(?!운대|남|안)|20\d\d\s*년)(?:도)?(?:\s*(?:[상하]반기|(?<!\d)[1-4]\s*분기|\d{1,2}\s*월))?|올\s*(?=[상하]반기)[상하]반기|(?:이번|지난|직전)\s*(?:분기|반기)|지지난\s*달|(?:이번|지난|저번)\s*달|(?<![가-힣\d])(?:[상하]반기|[1-4]\s*분기)/g, out = [];
    for (const m of s.match(RX) || []) { const k = calKey(m), R = k ? calRange(k, td) : null; if (R && !out.some(x => x.from === R.from && x.to === R.to)) out.push(R); }
    return out;
  }
  /** 글 하나의 기간 — 여럿을 견주는 말이면 가장 최근 것(거래량은 1년 앞 값을 함께 주므로) · 없으면 null */
  function calOf(text, today) {
    const k = calKey(text); if (!k) return null; const td = today || kstToday(), A = k.indexOf('|') < 0 && !/^(tw|pw|ppw)$/.test(k) ? calAll(text, td) : []; return Object.assign({ key: k }, A.length > 1 ? A.slice().sort((a, b) => (a.from < b.from ? 1 : -1))[0] : calRange(k, td));
  }
  /** 달별 도구(거래량)의 from·to 칸에 말한 달력 기간을 넣음 — 한 주는 달별 자료라 넣지 않음.
      given = AI 가 넣은 { from, to }: 글에 나온 달력 말의 기간 안이면 그대로 씀(작년·재작년을 두 번 나눠 묻는 것) */
  function calMonths(args, t, today, given) {
    const ymOf = (v, e) => { const d = String(v || '').replace(/\D/g, ''); return d.length >= 6 ? d.slice(0, 6) : d.length === 4 ? d + (e ? '12' : '01') : ''; }, gf = given && ymOf(given.from), gt = given && (ymOf(given.to, 1) || gf);
    if (gf && gt && gf <= gt && calAll(t, today).some(x => gf >= x.from.slice(0, 6) && gt <= x.to.slice(0, 6))) { args.from = `${gf.slice(0, 4)}-${gf.slice(4)}`; args.to = `${gt.slice(0, 4)}-${gt.slice(4)}`; delete args.months; return args; }
    const R = calOf(t, today); if (!R || !R.from || /^(tw|pw|ppw)$/.test(R.key)) return args;
    args.from = `${R.from.slice(0, 4)}-${R.from.slice(4, 6)}`; args.to = `${R.to.slice(0, 4)}-${R.to.slice(4, 6)}`; delete args.months; return args;
  }
  /** 오늘 날짜 'YYYY-MM-DD' — 한국 시간. 기기 시계가 UTC 여도 한국 0~9시에 하루 밀리지 않음 */
  const kstToday = now => new Date((now == null ? Date.now() : +now) + 9 * 3600e3).toISOString().slice(0, 10);
  /** 달력 기간 표 두 개: ① 달마다 거래 수·중간값·낮은 값~높은 값(자료가 없는 달은 0건이 아니라 '자료 없음') ② 그 기간 거래 목록(맨 위 LATEST 줄을 펼치고 나머지는 접음, 최대 RMAX 줄)
      rows = 동·단지로 거른 전체 · q = { from, to, g, gu, dong, name, last(자료 끝 날), loadedFrom(자료 첫 날), amin, amax }. 돌려줌 { tables, value } — value 는 AI 에게(표와 같은 값) */
  const RMAX = 200;
  function rangeTables(kind, rows, q) {
    const K = KINDS[kind]; q = q || {}; const from = ymd(q.from), to = ymd(q.to); if (!K || !from || !to || from > to) return null;
    const last = ymd(q.last) || (rows[0] && rows[0].date) || '', lf = ymd(q.loadedFrom) || '', cap = rows.capped || '', R = filter(rows, { from, to, deal: K.rent ? q.deal : '' }), miss = [].concat(q.miss || [], rows.miss || []).map(String), old = staleIn(rows, from, to), lostAll = miss.indexOf(ALL_LOST) >= 0;
    const months = []; for (let y = +from.slice(0, 4), m = +from.slice(4, 6); `${y}${pad2(m)}` <= to.slice(0, 6) && months.length < 132; m === 12 ? (y++, m = 1) : m++) months.push(`${y}${pad2(m)}`);
    const scope = [q.gu, q.dong, q.name].filter(Boolean).join(' '), per = `${dateKo(from)}~${dateKo(to)}`, eomOf = ym => ym + pad2(eomD(+ym.slice(0, 4), +ym.slice(4)));
    const none = ym => rows.none ? '공개 자료 없음' : (rows.upto && eomOf(ym) > rows.upto) || lostAll || miss.indexOf(ym.slice(0, 4)) >= 0 || miss.indexOf(ym) >= 0 || staleIn(rows, ym, ym).length ? '자료 못 받음' : (lf && eomOf(ym) < lf) || (cap && eomOf(ym) < cap) ? '자료 없음' : last && ym + '01' > last ? '아직 신고 전' : '', part = ym => miss.indexOf(ym) >= 0 || staleIn(rows, ym, ym).length > 0 || (lf && ym + '01' < lf && eomOf(ym) >= lf) || (cap && ym + '01' < cap && eomOf(ym) >= cap);
    const span = L => { const a = L.map(r => (K.rent ? r.dep : r.amt)).filter(v => v > 0); if (!a.length) return '-'; const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? won(lo) : `${won(lo)}\n~ ${won(hi)}`; };
    const V = months.map(ym => { const L = R.filter(r => r.date.slice(0, 6) === ym), s = summary(kind, L), x = L.length ? '' : none(ym); return { ym, L, s, x, pend: last && eomOf(ym) > last && !x, part: part(ym) }; });
    const ymKo = v => `${v.ym.slice(0, 4)}.${v.ym.slice(4)}`, lab = v => ymKo(v) + (v.pend ? `\n${dateKo(last).slice(5)}까지 · 신고 중` : v.part ? '\n일부만 있음' : '');
    /* 전월세: 전세·월세, 신규·갱신·구분 없음(신고에 안 적힘)을 달마다 따로 — 구분 없음을 신규에 섞지 않음 */
    const RN = L => { const J = L.filter(r => r.mon === 0 && r.dep > 0), W = L.filter(r => r.mon > 0), is = (r, k) => (k ? r.renew === k : r.renew !== '신규' && r.renew !== '갱신'), one = k => { const A = J.filter(r => is(r, k)); return { n: A.length, med: med(A.map(r => r.dep)) || null }; }, two = k => { const A = W.filter(r => is(r, k)); return { n: A.length, dep: A.length ? med(A.map(r => r.dep)) : null, mon: med(A.map(r => r.mon)) || null }; };
      return { jeonse_new: one('신규'), jeonse_renew: one('갱신'), jeonse_unmarked: one(''), wolse_new: two('신규'), wolse_renew: two('갱신'), wolse_unmarked: two('') }; };
    const RA = K.rent ? RN(R) : null; if (K.rent) V.forEach(v => { v.R = RN(v.L); });
    const jT = x => (x.n ? `${won(x.med)}\n${x.n}건` : '0건'), wT = x => (x.n ? `${won(x.dep)} · 월 ${(x.mon || 0).toLocaleString('ko-KR')}만 원\n${x.n}건` : '0건'), RC = [['전세 신규', 'jeonse_new', jT, 'j'], ['전세 갱신', 'jeonse_renew', jT, 'j'], ['전세 구분 없음', 'jeonse_unmarked', jT, 'j'], ['월세 신규', 'wolse_new', wT, 'w'], ['월세 갱신', 'wolse_renew', wT, 'w'], ['월세 구분 없음', 'wolse_unmarked', wT, 'w']].filter(c => (!q.deal || q.deal === c[3]) && (!/unmarked/.test(c[1]) || (RA && RA[c[1]].n)));
    const mT = K.rent ? { head: ['계약한 달'].concat(RC.map(c => c[0])), rows: V.map(v => [lab(v)].concat(RC.map((c, i) => (v.x ? (i ? '-' : v.x) : c[2](v.R[c[1]]))))) }
      : { head: ['계약한 달', '거래 수', '거래가 중간값', '가장 낮은 값 ~ 높은 값'], rows: V.map(v => v.x ? [lab(v), v.x, '-', '-'] : [lab(v), nCnt(v.L.length, v.s.nd), v.s.mn ? won(v.s.med) : '-', span(v.L.filter(r => !r.share))]) };
    const S = summary(kind, R), gap = V.filter(v => v.x === '자료 없음').map(ymKo), lost = V.filter(v => v.x === '자료 못 받음').map(ymKo), wait = V.filter(v => v.x === '아직 신고 전').map(ymKo);
    /* 모든 달이 못 받음·자료 없음·아직 신고 전이면 합계도 0건이 아니라 모름(null) — 달은 모름인데 합계만 0이라 첫 문장이 '0건'이 되던 것 */
    const unk = !R.length && V.every(v => v.x);
    const note = (unk ? `${per} 계약은 몇 건인지 아직 알 수 없어요.` : `${per} 계약 ${R.length.toLocaleString('ko-KR')}건을 계약한 달로 나눴어요.`) + (lost.length ? ` ${lost.map(x => x.slice(0, 4)).filter((x, i, A) => A.indexOf(x) === i).join('·')}년 자료는 지금 받지 못했어요(0건이 아니에요). 잠시 뒤 다시 물어봐 주세요.` : '') + (old.length ? ' ' + staleSay(old) + '.' : '') + (K.rent ? ' 값은 보증금(월세는 보증금 · 월세) 중간값이에요.' : '') + (gap.length ? ` ${gap[0]}${gap.length > 1 ? '~' + gap[gap.length - 1] : ''}은 0건이 아니라 이 목록에 없는 기간이에요(거래 목록은 ${lf || cap ? dateKo(lf || cap) + '부터' : '일부 기간만'} 있어요${kind === 'apt' ? '. 그 전 흐름은 단지 화면의 월별 시세 그래프에서 볼 수 있어요' : ''}).` : '') + (wait.length ? ` ${wait.join('·')}은 아직 신고된 계약이 없어요.` : '')
      + (V.some(v => v.pend) ? ` ${last ? dateKo(last) + '까지 들어온 계약이고, ' : ''}신고 기한(계약 뒤 30일)이 남아 더 늘 수 있어요.` : '') + ' 여러 면적이 섞인 달은 중간값이 달마다 크게 달라질 수 있어요. 자료: 국토교통부 실거래 신고(해제 거래 제외).';
    const val = r => (K.rent ? (q.deal === 'w' ? r.mon : r.dep) : r.amt) || 0, SR = q.order === 'high' ? R.slice().sort((x, y) => val(y) - val(x)) : q.order === 'low' ? R.slice().sort((x, y) => val(x) - val(y)) : R, ordT = q.order === 'high' ? '높은 값 순' : q.order === 'low' ? '낮은 값 순' : '';
    const top = SR.slice(0, RMAX), RL = top.map(r => rowLink(kind, r, q)), h = href(kind, Object.assign({}, q, { from, to })), dT = K.rent && q.deal ? (q.deal === 'j' ? ' 중 전세' : ' 중 월세') : '';
    const list = { kind, cap: `${scope ? scope + ' · ' : ''}${K.t}${dT} ${per} 거래 ${top.length < R.length ? `${R.length.toLocaleString('ko-KR')}건 가운데 ${ordT || '최근'} ${top.length}건` : `전체 ${R.length.toLocaleString('ko-KR')}건`}${ordT && top.length === R.length ? ` · ${ordT}` : ''}`, head: head(kind), rows: top.map(r => cells(kind, r)), fold: top.length > LATEST ? LATEST : 0, foldLabel: `나머지 ${(top.length - LATEST).toLocaleString('ko-KR')}건 보기`,
      hrefs: RL.map(x => x.href), paddrs: RL.map(x => x.paddr || ''), href: h, label: `전체 목록 화면에서 보기 (${R.length.toLocaleString('ko-KR')}건)`, sum: S, range: 1 };
    const tables = [Object.assign({ kind, cap: `${scope ? scope + ' · ' : ''}${K.t}${dT} 월별 거래(${per} 계약)`, note, range: 1 }, mT)].concat(R.length ? [list] : []);
    return { tables, value: { scope, kind: K.t + dT, from, to, complete: !lost.length && !old.length && !rows.none && !gap.length && !wait.length && !V.some(v => v.part), asked: q.label || '', n: unk ? null : R.length, top: ordT ? SR.filter(r => val(r) > 0).slice(0, 5).map(r => ({ date: dateKo(r.date), dong: r.dong, name: r.name || r.jibun || '', area: r.area, floor: r.floor, amt: r.amt, dep: r.dep, mon: r.mon })) : undefined, med: K.rent ? undefined : S.med || null, sum: K.rent && !unk ? RA : undefined, data_from: lf || '', data_to: last,
      months: V.map(v => Object.assign({ ym: ymKo(v), n: v.x ? null : v.L.length }, K.rent ? (v.x ? {} : v.R) : { med: v.x ? null : v.s.med || null }, { state: v.x || (v.pend ? '신고 중(일부)' : v.part ? '일부만 있음' : '') })),
      use: `${unk ? `이 기간은 거래가 있었는지 확인하지 못했어요(n null — 0건이 아님). 건수·중간값을 쓰지 말고 까닭(${[lost.length ? '자료를 지금 못 받음' : '', gap.length ? '공개 자료에 없는 기간' : '', wait.length ? '아직 신고 전' : '', rows.none ? '이 지역·종류는 공개 거래 파일이 없음' : ''].filter(Boolean).join('·')})을 먼저 말하세요. ` : ''}${K.rent ? '전세·월세, 신규·갱신은 따로 말하고 한 숫자로 합치지 마세요(jeonse_new·jeonse_renew·wolse_new·wolse_renew, unmarked 는 신고에 신규·갱신이 안 적힌 계약). ' : ''}${lost.length || gap.length || V.some(v => v.part) ? '빠진 기간이 있어요(complete false) — 전체 건수라고 하지 말고 빠진 해·달을 먼저 밝히고 모인 자료만의 건수라고 하세요. ' : ''}${!unk && wait.length ? '아직 신고 전인 달은 건수에 없다고 밝히세요. ' : ''}사용자가 말한 기간(${q.label || per}) 값이에요. 첫 문장에 대상·기간·건수·중간값(만 원)을 쓰고, 달마다 흐름은 두세 문장으로 짚으세요. 월별 표와 거래 목록은 화면이 붙이니 '정리할 수 없다'고 하지 말고 표도 다시 쓰지 마세요. n 이 null 인 달은 0건이 아니라 state 그대로 말하세요. 다른 기간 값으로 바꿔 답하지 마세요` } };
  }
  const nCnt = (n, nd) => `${n.toLocaleString('ko-KR')}건${nd ? `\n직거래 ${nd.toLocaleString('ko-KR')}건 포함` : ''}`;   // 휴대폰 412px 에서 옆으로 밀리지 않게 두 줄(대표 12/24 22:17)
  const nMed = (v, n) => `${won(v)}\n${n.toLocaleString('ko-KR')}건 기준`;
  /** 기간별 표: rows 는 이미 동·이름 거른 전체(기간 거르기 전), to = 자료에 들어온 가장 최근 계약일
      q.months = 고객이 말한(또는 단추로 고른) 기간 — 그 기간을 맨 위에, 나머지는 짧은 순으로 접어 둠. 없으면 최근 1개월이 맨 위(거래가 0건이면 처음 거래가 있는 기간까지 펼침)
      돌려줌 fold = 펼쳐 보이는 줄 수(나머지는 [다른 기간 보기]) · foldLabel · pick = { t, opts:[[보낼 말, 단추 글]] }(지역 이름이 있을 때만) */
  function statsTable(kind, rows, q) {
    q = q || {};
    const K = KINDS[kind] || {}, to = ymd(q.to) || (rows[0] && rows[0].date) || '', scope = [q.gu, q.dong, q.name].filter(Boolean).join(' ');
    const H = K.rent ? ['기간(계약일)', '계약 수', '전세 보증금 중간값(신규 계약)', '월세 중간값(신규 계약 · 보증금·월세)']
      : K.landFirst ? ['기간(계약일)', '거래 수', '거래가 중간값', `${K.land} 3.3㎡당 중간값`, `${K.basis} 3.3㎡당 중간값(참고)`]
      : K.sup ? ['기간(계약일)', '거래 수', '거래가 중간값', '평형(공급) 기준 3.3㎡당 중간값', '전용 기준 3.3㎡당 중간값']
      : ['기간(계약일)', '거래 수', '거래가 중간값', `${K.basis} 3.3㎡당 중간값`].concat(K.land ? [`${K.land} 3.3㎡당 중간값`] : []);
    const fm = Math.round(+q.months) || 0, focus = fm >= 1 && fm <= 120 ? fm : 0;
    const base = PERIODS.map(p => p[0]);
    const ms = focus ? [focus].concat(base.filter(m => m !== focus)) : base;
    const loadedFrom = ymd(q.loadedFrom) || '';   // 불러온 자료의 첫 날(그보다 긴 기간은 그날부터 센 값이라고 밝힘)
    const cnt = [];
    const out = ms.map(mo => {
      const label = pLabel(mo), fr = periodFrom(to, mo), R = rows.filter(r => r.date >= fr && r.date <= to), s = summary(kind, R), cut = rows.capped && fr < rows.capped, mis = missYears(rows, fr, to);
      cnt.push(R.length);
      /* 고른 기간이 불러온 자료보다 길면(예: 최근 3년인데 목록이 2년치뿐) 셀 수 있는 첫 계약일을 밝힘 — 모자란 건수를 그 기간 전체처럼 보이지 않게 */
      const short = !cut && loadedFrom && fr < loadedFrom;
      const per = `${label}\n${dateKo(fr)}~${fr.slice(0, 4) === to.slice(0, 4) ? dateKo(to).slice(5) : dateKo(to)}`;   // 같은 해면 끝 날짜는 월.일만(2026.11.01~11.30 — 휴대폰에서 칸이 넓어지지 않게, 날짜는 그대로 정확)
      if (mis.length) return [per, `확인 못 함\n${missTag(mis)}`, '-', '-'].concat(K.landFirst || K.sup || (!K.rent && K.land) ? ['-'] : []);   // 일부 연도를 못 받은 기간은 건수·가운데값을 내지 않음(모자란 건수를 전체처럼 보이지 않게)
      if (rows.upto && to > rows.upto) return [per, `확인 못 함\n${dateKo(rows.upto)}까지 자료만 받음`, '-', '-'].concat(K.landFirst || K.sup || (!K.rent && K.land) ? ['-'] : []);
      if (rows.none) return [per, '공개 자료 없음', '-', '-'].concat(K.landFirst || K.sup || (!K.rent && K.land) ? ['-'] : []);   // 파일이 없는 지역·종류(404) — 0건으로 세지 않음
      if (cut) return [per, `${R.length.toLocaleString('ko-KR')}건 이상\n공개 목록 한도`, '-', '-'].concat(K.landFirst || K.sup || (!K.rent && K.land) ? ['-'] : []);
      const od = staleIn(rows, fr, to); if (od.length && !R.length) return [per, '확인 못 함\n새 자료로 바뀌는 중', '-', '-'].concat(K.landFirst || K.sup || (!K.rent && K.land) ? ['-'] : []);   // 옛 판 파일로 0건이라고 하지 않음
      const c1 = nCnt(R.length, K.rent ? 0 : s.nd) + (od.length ? '\n새 자료로 바뀌는 중이라 다를 수 있음' : '') + (short ? `\n${dateKo(loadedFrom)}부터 센 값` : '');
      if (K.sup) return [per, c1, s.mn ? nMed(s.med, s.mn) : '-', s.smed ? won(s.smed) + (s.sn < s.mn ? `\n평형 확인 ${s.sn.toLocaleString('ko-KR')}건` : '') : '-', s.umed ? won(s.umed) : '-'];
      if (K.rent) return [per, c1, s.jn ? nMed(s.jmed, s.jn) + (s.jnA > s.jn ? `\n갱신 포함 ${won(s.jmedA)}(참고)` : '') : s.jnA ? `신규 없음\n갱신 포함 ${won(s.jmedA)}(참고)` : '-', s.wn ? `${won(s.wdep)} · 월 ${(s.wmon || 0).toLocaleString('ko-KR')}만 원\n${s.wn.toLocaleString('ko-KR')}건 기준${s.wnA > s.wn ? `\n갱신 포함 월 ${(s.wmonA || 0).toLocaleString('ko-KR')}만(참고)` : ''}` : s.wnA ? `신규 없음\n갱신 포함 월 ${(s.wmonA || 0).toLocaleString('ko-KR')}만(참고)` : '-'];
      return [per, c1, s.mn ? nMed(s.med, s.mn) : '-'].concat(K.landFirst ? [s.lumed ? won(s.lumed) : '-', s.umed ? won(s.umed) : '-'] : [s.umed ? won(s.umed) : '-'].concat(K.land ? [s.lumed ? won(s.lumed) : '-'] : []));
    });
    /* 펼칠 줄: 맨 위 한 줄(고른 기간 또는 최근 1개월). 기본(고르지 않음)이면 거래가 0건인 짧은 기간 다음, 처음 거래가 있는 기간까지 */
    let fold = 1; if (!focus) { while (fold < out.length && !cnt[fold - 1]) fold++; }
    const hid = ms.slice(fold).map(m => pLabel(m).replace(/^최근 /, ''));
    /* 알고 싶은 기간 고르기(대표 12/24 22:17 '고객에게 알고 싶은 기간이 언제인가요? 3개 정도 선택하게') — 지역 이름이 있는 답에만(보낼 말에 지역·종류를 넣어야 다시 답할 수 있어요) */
    const place = q.gu && !q.name ? [q.gu, q.dong].filter(Boolean).join(' ') : '';   // 구 이름이 있는 지역 답만(단지 하나 답은 단지 화면 단추가 따로)
    const opts = place && q.pick !== false ? [3, 12, 36, 6, 1, 24].filter(m => m !== focus).slice(0, 3).map(m => [`^q:${place} ${K.t} ${pLabel(m)} 거래`, pLabel(m)]) : [];
    const lowN = kind === 'land' && to ? summary(kind, rows.filter(r => r.date >= periodFrom(to, 12) && r.date <= to)).ulow : 0;
    const sayNote = to ? `${K.sup ? PYEONG_SAY + ' ' : ''}공개 자료에 들어온 가장 최근 계약일(${dateLong(to)})까지 센 값이에요.${rows.pend ? ' ' + pendSay(rows.pend) : ''}${rows.capped ? ` 이 종류는 공개 목록에 구 전체 최근 ${K.cap}건(${dateKo(rows.capped)} 이후)만 있어 그보다 긴 기간은 건수를 다 세지 못해요.` : ''} 중간값은 직거래까지 모든 거래로 냈고${rows.some(r => r.share) ? '(지분 거래만 뺌)' : ''}, 신고가 늦게 들어오면 최근 1개월 건수는 늘어날 수 있어요.${lowN ? ` 최근 1년 땅 거래 가운데 3.3㎡당 값이 가운데값의 10분의 1도 안 되는 ${lowN}건도 빼지 않고 넣었어요(값이 낮은 까닭은 신고 자료에 적혀 있지 않아요).` : ''}` : '이 조건으로 공개 자료에서 확인된 계약이 없어요.';
    /* 1년 전 같은 3개월과 비교(12/26 연속 대화 '노형동 아파트 … 1년 전이랑 비교하면?'에 1년 중간값만 답하던 것) — 표에는 넣지 않고 AI 에게만(같은 자료·같은 중간값 계산) */
    let yoy = null;
    if (to && !K.rent) { const f3 = periodFrom(to, 3), f15 = periodFrom(to, 15), f12 = periodFrom(to, 12), e12 = (() => { const d = new Date(Date.UTC(+f12.slice(0, 4), +f12.slice(4, 6) - 1, +f12.slice(6))); d.setUTCDate(d.getUTCDate() - 1); return String(d.getUTCFullYear()) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0'); })();
      const now = summary(kind, rows.filter(r => r.date >= f3 && r.date <= to)), ago = summary(kind, rows.filter(r => r.date >= f15 && r.date <= e12)), okLoad = (!loadedFrom || loadedFrom <= f15) && !(rows.capped && f15 < rows.capped) && !missYears(rows, f15, to).length && !staleIn(rows, f15, to).length && !(rows.upto && to > rows.upto);   // 못 받은 연도가 낀 1년 전 비교는 내지 않음
      if (okLoad && now.mn >= 3 && ago.mn >= 3) yoy = { now: { from: f3, to, n: now.mn, med: now.med }, ago: { from: f15, to: e12, n: ago.mn, med: ago.med }, pct: Math.round((now.med / ago.med - 1) * 1000) / 10,
        say: `최근 3개월(${dateKo(f3)}~${dateKo(to)}) ${now.mn.toLocaleString('ko-KR')}건 중간값 ${won(now.med)} · 1년 전 같은 3개월(${dateKo(f15)}~${dateKo(e12)}) ${ago.mn.toLocaleString('ko-KR')}건 중간값 ${won(ago.med)} → ${now.med >= ago.med ? '+' : ''}${Math.round((now.med / ago.med - 1) * 1000) / 10}%(여러 단지·면적을 합친 중간값이라 집값 변동률과는 달라요)` }; }
    return { kind, cap: `${scope ? scope + ' · ' : ''}${K.t} 기간별 거래 수·중간값`, head: H, rows: to ? out : [], months: ms, yoy,
      fold: to && fold < out.length ? fold : 0, foldLabel: hid.length ? `다른 기간 보기(${hid.join('·')})` : '',
      pick: to && opts.length ? { t: '알고 싶은 기간을 골라 주세요.', opts } : null,
      note: sayNote };
  }
  /** 답에 붙일 묶음: [기간별 표, 최근 5건 표] — q.months(고객이 말한 기간)를 두 표에 같이 */
  function groups(kind, rows, q) { return rows.length ? [statsTable(kind, rows, q), table(kind, rows, q)] : [table(kind, rows, q)]; }

  /* ---------- 표 HTML(길잡이·입력폼 답 guide.js 가 씀 — 내 비서 답은 answer-render.js tblH 가 같은 규칙으로) ----------
     칸 글의 줄바꿈(\n) = 아래 작은 줄 · fold = 펼쳐 둘 줄 수(나머지는 [다른 기간 보기] 단추로 펼침, 자바스크립트 없이 체크 상자) · pick = 기간 고르기 단추(data-qv) */
  let FID = 0;
  const cellH = (c, e) => { const p = String(c == null ? '' : c).split('\n'); return e(p[0]) + p.slice(1).map(x => `<small class="tl-sub">${e(x)}</small>`).join(''); };
  function foldHtml(g, e, o) {
    o = o || {}; if (!g || !Array.isArray(g.rows) || !g.rows.length) return '';
    const f = g.fold > 0 && g.fold < g.rows.length ? g.fold : 0, id = 'tlf' + (++FID) + Math.random().toString(36).slice(2, 6);
    const tb = `<table class="${o.tcls || 'hy-t hy-t2'}">${g.cap ? `<caption>${e(g.cap)}</caption>` : ''}<thead><tr>${g.head.map(h => `<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${g.rows.map((r, k) => `<tr${f && k >= f ? ' class="tl-fr"' : ''}>${r.map((x, i) => i ? `<td>${cellH(x, e)}</td>` : `<th scope="row">${cellH(x, e)}</th>`).join('')}</tr>`).join('')}</tbody></table>`;
    const btn = f ? `<label class="tl-fold-btn" for="${id}"><span class="o">${e(g.foldLabel || '다른 기간 보기')} ▾</span><span class="c">접기 ▴</span></label>` : '';
    const pick = g.pick && Array.isArray(g.pick.opts) && g.pick.opts.length ? `<div class="tl-pick"><p>${e(g.pick.t)}</p><div class="ac">${g.pick.opts.map(x => `<button type="button" data-qv="${e(x[0])}" data-track="asst_period_pick">${e(x[1])}</button>`).join('')}</div></div>` : '';
    return (f ? `<div class="tl-fold"><input type="checkbox" class="tl-fold-ck" id="${id}" aria-label="${e(g.foldLabel || '다른 기간 보기')}">` : '<div>') + `<div class="${o.wcls || 'hy-tw hy-tw-x'}" tabindex="0" role="region" aria-label="${e(g.cap || '표')}">${tb}</div>${btn}</div>${g.note ? `<p class="${o.ncls || 'hy-m hy-tnote'}">${e(g.note)}</p>` : ''}${pick}`;
  }
  /* 접기·작은 줄·기간 단추 글 모양(두 화면 공용 — answer-render.js CSS 에도 같은 규칙) */
  const FOLD_CSS = '.tl-sub{display:block;font-size:12px;font-weight:500;color:var(--text-sub,#4A5E63);white-space:nowrap;margin-top:1px}'
    + '.tl-fold{position:relative}.tl-fold-ck{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}.tl-fold-ck:not(:checked)~div tr.tl-fr{display:none!important}'
    + '.tl-fold-btn{display:inline-flex;align-items:center;min-height:40px;margin:6px 0 0;padding:0 12px;border-radius:10px;border:1.5px solid var(--brand-line,#B8DDD0);background:var(--surface,#fff);color:var(--brand-strong,#096F55);font-size:13.5px;font-weight:800;cursor:pointer;user-select:none}'
    + '.tl-fold-btn .c,.tl-fold-ck:checked~.tl-fold-btn .o{display:none}.tl-fold-ck:checked~.tl-fold-btn .c{display:inline}.tl-fold-ck:focus-visible~.tl-fold-btn{outline:2px solid var(--brand,#087F60);outline-offset:2px}'
    + '.tl-fold thead th{white-space:normal;word-break:keep-all;vertical-align:bottom}'
    + '.tl-pick{margin:10px 0 0}.tl-pick p{margin:0 0 6px;font-size:14px;font-weight:700;color:var(--text,#192D32)}.tl-pick .ac{display:flex;flex-wrap:wrap;gap:6px}.tl-pick button{font:inherit;font-size:14px;font-weight:700;min-height:44px;padding:0 14px;border-radius:10px;border:1.5px solid var(--brand-line,#B8DDD0);color:var(--brand-strong,#096F55);background:var(--surface,#fff);cursor:pointer}';

  /* 면적 조건 ↔ 주소(12/28 #934 — 내 비서 '59㎡대' 7건인데 주소 a=55-65 화면은 65㎡ 까지 8건이던 것): 소수 그대로 a=55-64.5, 끝값을 빼는 조건(미만·초과)은 ae=u(위)·l(아래)·lu.
     거르기(filter)는 끝 포함 하나로 두고, 끝값 빼기는 AEPS 만큼 안쪽 값으로 나타냄(asst-req EPS 와 같은 크기) */
  const AEPS = 1e-6, a4 = v => Math.round(v * 1e4) / 1e4;
  function areaQ(amin, amax) {
    const L = pos(amin) ? a4(+amin) : 0, H = pos(amax) ? a4(+amax) : 0; if (!L && !H) return '';
    const e = (L && +amin - L > AEPS / 2 && +amin - L < AEPS * 2 ? 'l' : '') + (H && H - +amax > AEPS / 2 && H - +amax < AEPS * 2 ? 'u' : '');
    return `a=${L || ''}-${H || ''}${e ? '&ae=' + e : ''}`;
  }
  /** 주소의 a·ae → { amin, amax(끝 포함 거르기 값), lo, hi, label } | null */
  function areaIn(a, ae) {
    const m = /^(\d{0,6}(?:\.\d{1,4})?)-(\d{0,6}(?:\.\d{1,4})?)$/.exec(String(a || '')), lo = m ? +m[1] || 0 : 0, hi = m ? +m[2] || 0 : 0; if (!lo && !hi) return null;
    const l = /l/.test(ae || '') && lo > 0, u = /u/.test(ae || '') && hi > 0;
    return { amin: lo ? (l ? lo + AEPS : lo) : '', amax: hi ? (u ? hi - AEPS : hi) : '', lo, hi, label: lo && hi && !l && !u ? `${lo}~${hi}㎡` : [lo ? `${lo}㎡ ${l ? '초과' : '이상'}` : '', hi ? `${hi}㎡ ${u ? '미만' : '이하'}` : ''].filter(Boolean).join(' ') };
  }
  /** 전체 목록 화면 주소(공용 trades/) — 같은 구·동·종류·기간(+단지 이름) */
  function href(kind, q) {
    q = q || {};
    if (!KINDS[kind] || !/^\d{5}$/.test(String(q.g || ''))) return '';
    const p = ['k=' + kind, 'g=' + q.g];
    if (q.gu && /^[가-힣]{1,10}$/.test(q.gu)) p.push('gu=' + encodeURIComponent(q.gu));
    if (q.dong) p.push('d=' + encodeURIComponent(q.dong));
    if (q.name) p.push('n=' + encodeURIComponent(String(q.name).slice(0, 40)));
    { const aq = areaQ(q.amin, q.amax); if (aq) p.push(aq); }
    if (ymd(q.from)) p.push('from=' + ymd(q.from));
    if (ymd(q.to)) p.push('to=' + ymd(q.to));
    return 'trades/?' + p.join('&');
  }
  const HREF_RE = /^trades\/\?k=[a-z]{3,8}&g=\d{5}(&gu=[^"<>&\s]+)?(&d=[^"<>&\s]+)?(&n=[^"<>&\s]+)?(&a=\d{0,6}(\.\d{1,4})?-\d{0,6}(\.\d{1,4})?(&ae=(l|u|lu))?)?(&from=\d{8})?(&to=\d{8})?$/;

  /** 내 비서 답 표 한 묶음(assistant-hybrid tradeTablesH 가 그대로 그림): 최근 3건 + 중간값·건수·실제 계약일 + [최근 거래 더 보기] */
  /** 거래 한 줄 → 그 부동산 상세 화면(대표 12/26 09:38 '표의 이름·거래를 누르면 그 매물 페이지로'):
      아파트·오피스텔·빌라(지번 공개) → 내 집 화면(단지·건물 상세 — 지도 카드와 같은 거래 목록·그래프), 구분상가(지번 공개) → 개별 부동산 화면(주소는 이 탭 안에만 — paddr),
      지번이 가려진 단독·통건물·공장·토지와 전월세 동 줄 → 그 동의 거래 목록 */
  const RENT_OF = { rent: 'apt', orent: 'offi', vrent: 'villa' };
  function rowLink(kind, r, q) {
    const g = String((q && q.g) || ''), k0 = RENT_OF[kind] || kind, j = String(r.jibun || ''), open = j && !/\*/.test(j), enc = encodeURIComponent;
    if (!/^\d{5}$/.test(g) || !r) return { href: '' };
    if (k0 === 'apt' && open && r.name) return { href: `mine/?d=${enc([g, r.dong, j, r.name].join('|'))}` };
    if (k0 === 'offi' && r.dong && (open || r.name)) return { href: `mine/?t=o&og=${g}&ob=${enc(r.dong + '|' + (open ? j : '#' + r.name))}` };
    if (k0 === 'villa' && open && r.dong) return { href: `mine/?t=v&vg=${g}&vb=${enc([r.dong, j, r.name || ''].join('|'))}` };
    if (kind === 'comm' && open && r.dong && q && q.gu) return { href: 'parcel/', paddr: `${q.gu} ${r.dong} ${j}` };
    const tk = RENT_OF[kind] ? '' : kind; if (!tk || !r.dong) return { href: '' };
    return { href: href(tk, { g, gu: q && q.gu, dong: r.dong }) };
  }
  function table(kind, rows, q) {
    q = Object.assign({}, q || {});
    /* 기간: 말한 기간이 없으면 가장 최근 계약일부터 1년(중간값이 오래된 거래로 흐려지지 않게) — 화면에는 실제 첫·마지막 계약일을 적음 */
    if (!ymd(q.from) && rows.length) q.from = periodFrom(ymd(q.to) || rows[0].date, Math.round(+q.months) >= 1 && Math.round(+q.months) <= 120 ? Math.round(+q.months) : 12);
    rows = filter(rows, { from: ymd(q.from), to: ymd(q.to), amin: q.amin, amax: q.amax });
    const K = KINDS[kind] || {}, s = summary(kind, rows), scope = [q && q.gu, q && q.dong, q && q.name].filter(Boolean).join(' ');
    /* 기간 하나(공통 규칙 14-1-2 · P0 s041 12/27 — 기간표 '최근 3개월 2026.08.24~11.23'인데 이 줄만 첫 계약일 '09.12~11.23'로 적어 한 답에 기간이 둘로 보이던 것):
       본 기간(시·군·구 마지막 계약일부터 거꾸로 센 창 — 기간표와 같은 날짜)으로 적음. 창이 없을 때만 실제 첫·마지막 계약일 */
    const wf = ymd(q.from), wt = ymd(q.to) || s.to;
    const per = wf && wt && s.from ? `${dateKo(wf)}~${dateKo(wt)} 계약` : s.from && s.to ? `${dateKo(s.from)}~${dateKo(s.to)} 계약` : '';
    let medTxt;
    if (K.rent) medTxt = [s.jn ? `전세 보증금 신규 계약 중간값 ${won(s.jmed)}(${s.jn}건)` : '', s.jnA > s.jn ? `갱신 포함 ${won(s.jmedA)}(${s.jnA}건, 참고)` : '', s.wn ? `월세 신규 계약 중간값 보증금 ${won(s.wdep)} · 월 ${(s.wmon || 0).toLocaleString('ko-KR')}만 원(${s.wn}건)` : '', s.wnA > s.wn ? `갱신 포함 보증금 ${won(s.wdepA)} · 월 ${(s.wmonA || 0).toLocaleString('ko-KR')}만 원(${s.wnA}건, 참고)` : ''].filter(Boolean).join(' · ');
    else if (K.sup) medTxt = s.mn ? `거래가 중간값 ${won(s.med)}(${s.mn}건${s.ndm ? `, 직거래 ${s.ndm}건 포함` : ''}${s.n > s.mn ? `, 지분 거래 ${s.n - s.mn}건 뺌` : ''})${s.smed ? ` · 평형(공급) 기준 3.3㎡당 중간값 ${won(s.smed)}${s.sn < s.mn ? `(평형 확인된 ${s.sn}건)` : ''}` : ''}${s.umed ? ` · 전용 기준 3.3㎡당 중간값 ${won(s.umed)}` : ''}` : '';
    else medTxt = s.mn ? `거래가 중간값 ${won(s.med)}(${s.mn}건${s.ndm ? `, 직거래 ${s.ndm}건 포함` : ''}${s.n > s.mn ? `, 지분 거래 ${s.n - s.mn}건 뺌` : ''})${K.landFirst ? `${s.lumed ? ` · ${K.land} 3.3㎡당 중간값 ${won(s.lumed)}(${s.lun}건${s.lush ? `, 지분 ${s.lush}건 포함` : ''}${fewSay(s.lun)})` : ` · ${K.land} 미확인`}${s.umed ? ` · ${K.basis} 3.3㎡당 중간값(참고) ${won(s.umed)}` : ''}` : `${s.umed ? ` · ${K.basis} 3.3㎡당 중간값 ${won(s.umed)}(${s.un}건${s.ush ? `, 지분 ${s.ush}건 포함` : ''}${fewSay(s.un)})` : ''}${s.lumed ? ` · ${K.land} 3.3㎡당 중간값 ${won(s.lumed)}(${s.lun}건${s.lush ? `, 지분 ${s.lush}건 포함` : ''}${fewSay(s.lun)})` : ''}`}` : '';
    const capN = K.cap && rows.length >= K.cap ? ` 공개 자료에 담긴 구 전체 최근 ${K.cap}건 안에서 찾은 값이에요.` : '';
    const note = (K.sup ? PYEONG_SAY + ' ' : '') + (rows.length ? `${per} 공개 실거래 ${rows.length}건 기준${medTxt ? ' — ' + medTxt : ''}.` : '이 조건으로 공개 자료에서 확인된 계약이 없어요.') + capN
      + (rows.pend ? ' ' + pendSay(rows.pend) : '')
      + (K.sup ? ` 평형(공급) 기준 3.3㎡당 = 거래가 × 3.305785 ÷ 공급면적, 전용 기준 3.3㎡당 = 거래가 × 3.305785 ÷ ${BASIS_SAY[K.basis]}. ${SUP_SRC}${rows.some(r => !r.sup) ? ' 건축물대장에서 공급면적을 찾지 못한 거래는 전용면적만 적었어요(짐작해서 채우지 않아요).' : ''}`
        : ` 면적은 ${BASIS_SAY[K.basis] || K.basis}${K.land ? ` · ${BASIS_SAY[K.land]}` : ''} 기준, 3.3㎡당 = 거래가 × 3.305785 ÷ 면적.`) + ` 직거래도 빼지 않고 목록·중간값에 모두 넣었고, 목록에 '직거래'로 표시했어요. 자료: 국토교통부 실거래 신고(해제 거래 제외)${K.sup ? ' · 국토교통부 건축물대장(공급면적)' : ''}.`;
    const h = href(kind, q), top = rows.slice(0, LATEST), RL = top.map(r => rowLink(kind, r, q));
    return { kind, cap: `${scope ? scope + ' · ' : ''}${K.t} 최근 계약 ${Math.min(LATEST, rows.length)}건`, head: head(kind), rows: top.map(r => cells(kind, r)), note,
      hrefs: RL.map(x => x.href), paddrs: RL.map(x => x.paddr || ''),
      href: rows.length > LATEST && h ? h : '', label: `최근 거래 더 보기 (${rows.length.toLocaleString('ko-KR')}건)`, sum: s };
  }

  const shareIn = (kind, field) => !!(SHARE_UNIT[kind] || {})[field];   // 이 칸의 면적당 값에 지분 거래를 넣는지
  const API = { ALL_LOST, staleIn, loadSrc, loadAll, rangeOf, calKey, calRange, CAL_KEY, kstToday, rangeTables, pyBand, tagBands, aptArea, m2Txt, areaQ, areaIn, recent3, rowLink, SHARE_UNIT, shareIn, fewSay, loadTx, loadRows, coverage, txUrl, txRow, txSay, gunzipJson, TXC, REC, setRecent, preRecent, recentOf, tradesWithRecent, pendSay, supTxt, SUP, setSupply, loadSupply, preSupply, supOf, pyeong, PYEONG_SAY, SUP_SRC, PY, LATEST, PERIODS, pLabel, periodFrom, monthsOf, statsTable, groups, foldHtml, FOLD_CSS, KINDS, BASIS_SAY, unit, py, won, dateKo, dateLong, areaTxt, med, rowsOf, filter, summary, head, cells, href, HREF_RE, table, missYears, missSay, calAll, calOf, calMonths };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_TLIST = API;
  Object.assign(API, { md5, txWant, staleSay });   // 파일 판 맞추기(시험·다른 읽기용)
  API.LOSS = LOSS;
})(typeof window !== 'undefined' ? window : globalThis);
