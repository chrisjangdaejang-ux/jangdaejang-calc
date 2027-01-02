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
  const PY = 3.305785;
  const LATEST = 5;                  // 답에 바로 보이는 최근 계약 수(대표 12/20 10:0x 추가 지시 — 3건 → 5건)
  /* 종류: 이름 · 면적 기준(쉬운 말) · 공개 파일 · 목록 길이 안내
     종류마다 다른 것은 모두 이 표에만 적음(다른 곳에 종류를 늘어놓으면 하나가 빠져 샘 — 1/2 #1069): y 연도 파일 이름(tx/) · ub 리까지 적힌 건물 목록 파일 · of 전월세의 부동산 종류. 빠지면 tools/kind-table-test.js 가 실패 */
  const KINDS = {
    apt: { t: '아파트', basis: '전용면적', sup: 1, y: 'apt', ub: 'price/', file: g => 'price/' + g },
    offi: { t: '오피스텔', basis: '전용면적', y: 'offi', ub: 'offi/', file: g => 'offi/' + g },
    villa: { t: '빌라(연립·다세대)', basis: '전용면적', land: '대지권', y: 'villa', ub: 'villa/', file: g => 'villa/h/' + g, file2: g => 'villa/' + g, tx: 'villa' },   // villa/h 는 최근 3년 거래 건물만 → 원자료 전체 tx/villa(calc #454)
    house: { t: '단독·다가구', basis: '연면적', y: 'house', ub: '', land: '대지면적', landFirst: 1, file: g => 'house/' + g, cap: 30, tx: 'house' },
    comm: { t: '상가·사무실(구분)', basis: '전용면적', y: 'comm', ub: 'comm/', file: g => 'comm/' + g, cap: 300, tx: 'comm' },
    bldg: { t: '건물(통건물)', basis: '연면적', y: 'bldg', ub: '', land: '대지면적', landFirst: 1, file: g => 'comm/' + g, cap: 300, tx: 'bldg' },
    indu: { t: '공장·창고', basis: '연면적', y: 'indu', ub: '', land: '대지면적', landFirst: 1, file: g => 'tx/indu/' + g, tx: 'indu', txOnly: 1 },
    land: { t: '토지', basis: '토지면적', y: 'land', ub: '', file: g => 'tx/land/' + g, tx: 'land', txOnly: 1 },
    presale: { t: '분양권·입주권', basis: '전용면적', y: 'silv', ub: '', file: g => 'presale/' + g, cap: 30, silv: 1 },   // 2007-06~ 전체: engine presale.py silv/{구}/ (calc #455 presale-core 와 같은 파일)
    rent: { t: '아파트 전월세', basis: '전용면적', rent: 1, supA: 1, of: 'apt', y: 'rent', ub: 'rent/', file: g => 'rent/' + g },
    vrent: { t: '빌라 전월세', basis: '전용면적', rent: 1, of: 'villa', y: 'vrent', ub: 'rent/v/', file: g => 'rent/v/' + g },
    orent: { t: '오피스텔 전월세', basis: '전용면적', rent: 1, of: 'offi', y: 'orent', ub: 'rent/o/', file: g => 'rent/o/' + g },
    hrent: { t: '단독·다가구 전월세', basis: '연면적', rent: 1, of: 'house', y: 'hrent', ub: '', file: g => 'house/' + g, cap: 30, tx: 'hrent' }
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
  const unit = (amt, area) => pos(amt) && pos(area) ? Math.round(+amt * PY / +area) : null;
  /** ㎡ → 평(소수 첫째) */
  const py = a => pos(a) ? Math.round(+a / PY * 10) / 10 : null;
  function won(man) {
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
  function rowsOf(kind, data, data2, g, min) {   // min: 이 날짜(YYYYMMDD)보다 앞선 계약은 처음부터 뺌(지역 전체 순위처럼 많은 구를 함께 읽을 때)
      // g: 구 코드(전월세 파일에는 구 코드가 없어 평형을 붙일 때 필요)
    const out = [], K = KINDS[kind];
    if (!K || !data || typeof data !== 'object') return out;
    let cut = 0; const push = r => { r.date = ymd(r.date); if (r.date && min && r.date < min) cut++; else if (r.date && (pos(r.amt) || r.dep != null)) out.push(r); };
    if (kind === 'apt') {
      /* 이번 달(신고 중) 계약을 같은 단지·평형 줄에 더함(REC, preSupply 가 받아 둠). 구 전체 파일(hist 있음)이면 시세 목록에 아직 없는 단지·평형 계약도 더함 */
      const to = data.hist && data.hist.to, seen = new Set(); let pend = '';
      const one = (g, dong, name, jibun, t, rc) => { if (min && String(t[0]) < min) return; push({ date: t[0], dong, name, jibun, floor: fl(t[2]), area: pos(t[1]), amt: pos(t[3]), direct: t[4] === 1 ? 1 : t[4] === 0 ? 0 : null, hi: t[5] === 1 ? 1 : 0,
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
      for (const t of ta ? data.ta : Array.isArray(data.rt) ? data.rt : []) if (Array.isArray(t)) push({ date: t[0], dong: t[1], ri: t.length > 9 ? d1(t[9]) : undefined, sub: t[2], jibun: String(t[3] || ''), name: '', area: pos(t[4]), land: pos(t[5]), amt: pos(t[7]), direct: t[8] === '직거래' ? 1 : t[8] === '중개거래' ? 0 : null, by: t[6] || '' });
    } else if (kind === 'comm' || kind === 'bldg') {
      const L = data.tr && Array.isArray(data.tr[kind === 'comm' ? 'c' : 'g']) ? data.tr[kind === 'comm' ? 'c' : 'g'] : [];
      for (const t of L) if (Array.isArray(t)) push({ date: t[0], dong: t[1], jibun: String(t[2] || ''), sub: t[3] || '', zone: t[4] || '', name: '', area: pos(t[5]), land: pos(t[6]), floor: fl(t[7]), amt: pos(t[8]), direct: (+t[9] & 1) ? 1 : 0, share: (+t[9] & 2) ? 1 : 0, hi: (+t[9] & 4) ? 1 : 0, by: t[10] || '' });
    } else if (kind === 'presale') {
      for (const t of Array.isArray(data.rt) ? data.rt : []) if (Array.isArray(t)) push({ date: t[0], dong: t[1], ri: t.length > 9 ? d1(t[9]) : undefined, name: t[2], jibun: String(t[3] || ''), area: pos(t[4]), floor: fl(t[5]), amt: pos(t[6]), sub: t[7] === '입' ? '입주권' : '분양권', direct: t[8] === '직거래' ? 1 : t[8] === '중개거래' ? 0 : null });
    } else if (kind === 'rent' || kind === 'vrent' || kind === 'orent') {
      for (const u of Array.isArray(data.units) ? data.units : []) {
        if (!Array.isArray(u)) continue;
        const L = u.find((x, i) => i >= 7 && Array.isArray(x) && x.length && Array.isArray(x[0]) && x[0].length >= 6);   // 계약 목록 칸(아파트 u[10], 빌라·오피스텔도 같은 모양 — 첫 줄이 계약 배열인 칸)
        for (const t of L || []) if (Array.isArray(t)) push({ date: t[0], dong: u[0], name: u[1], jibun: String(u[3] || ''), floor: fl(t[2]), area: pos(t[1]), dep: Number.isFinite(+t[3]) ? +t[3] : null, mon: Number.isFinite(+t[4]) ? +t[4] : null, renew: t[5] === 1 ? '갱신' : t[5] === 0 ? '신규' : '', direct: null, amt: null, sup: kind === 'rent' && g ? supOf(g, u[0], String(u[3] || ''), u[1], t[1]) : null });
      }
    } else if (kind === 'hrent') {
      for (const t of Array.isArray(data.rr) ? data.rr : []) if (Array.isArray(t)) push({ date: t[0], dong: t[1], ri: t.length > 7 ? d1(t[7]) : undefined, sub: t[2], name: '', area: pos(t[3]), dep: Number.isFinite(+t[4]) ? +t[4] : null, mon: Number.isFinite(+t[5]) ? +t[5] : null, renew: t[6] === '갱신' ? '갱신' : t[6] === '신규' ? '신규' : '', direct: null, amt: null });
    }
    out.sort((a, b) => b.date.localeCompare(a.date) || (b.amt || b.dep || 0) - (a.amt || a.dep || 0));
    if (K.cap && !cut && out.length >= K.cap && !out.full2) out.capped = out[out.length - 1].date;   // 구 전체 최근 N건만 담긴 파일 — 이 날짜보다 앞선 기간 건수는 다 세지 못함
    return out;
  }

  /* ---------- 동 이름 견주기 — 한 곳(1/2: 연도별 원자료 12종은 읍·면 거래의 리를 버려 '애월읍'까지만 적힘. 시세·전월세·빌라·상가 파일은 '애월읍 하귀1리') ----------
     같은 곳을 두 모양으로 적으므로 글자만 견주면 리를 물었을 때 '거래 없음'이 되거나, 말없이 읍·면·시 전체를 그 리의 값으로 답하게 됨 */
  const d1 = s => String(s == null ? '' : s).trim().replace(/\s+/g, ' '), EMD = /(읍|면)$/, RI = /리$/, dBase = s => d1(s).split(' ')[0].replace(/\d+가$/, '').replace(/동$/, '');
  /** 줄의 동 d 가 물은 동 w 안인지: 1 맞음 · 0 아님 · 2 모름(줄이 읍·면까지만 적혀 물은 리인지 알 수 없음). '애월읍'은 그 안의 리를 모두, '성수동'은 '성수동1가'를 안음 */
  function dongHit(d, w) {
    d = d1(d); w = d1(w); if (!w || d === w) return 1; const p = d.split(' '), q = w.split(' ');
    if (q.length > 1 && EMD.test(q[0])) return p[0] !== q[0] ? 0 : p.length === 1 ? 2 : p[1] === q[1] ? 1 : 0;
    if (p.indexOf(w) >= 0) return 1;
    return !EMD.test(p[0]) && !EMD.test(w) && !/\d가$/.test(w) && dBase(d) === dBase(w) ? 1 : 0;   // '중동'이 '중앙동'에 걸리지 않게 앞부분 비교는 하지 않음
  }
  /** 줄 → 견줄 동 이름. ri 칸이 있으면 붙이고, 칸은 있는데 비었으면 '리 미기재'(그 리라고도 아니라고도 하지 않음) */
  const RI0 = '(리 미기재)', rowDong = r => { const d = d1(r && r.dong); return !r || r.ri == null || !EMD.test(d) ? d : `${d} ${r.ri || RI0}`; };
  /** 자료에 있는 동 이름들(dongs)에서 물은 동(쉼표 여러 개)을 고름 → { hit: Set, wide: ['애월읍'] 리를 가를 수 없어 읍·면 전체로 넓힘, part: ['애월읍'] 리가 적힌 줄만 골랐고 리가 안 적힌 줄이 따로 있음 } */
  function dongPlan(dongs, want) {
    const D = Array.from(new Set(dongs)), W = (Array.isArray(want) ? want : String(want || '').split(',')).map(d1).filter(Boolean), out = { hit: new Set(), wide: [], part: [] }; if (!W.length) { D.forEach(d => out.hit.add(d)); return out; }
    const G = {}; W.forEach(w => { const e = w.indexOf(' ') > 0 && EMD.test(w.split(' ')[0]) ? w.split(' ')[0] : ''; (G[e] = G[e] || []).push(w); });
    Object.keys(G).forEach(e => { const y = D.filter(d => G[e].some(w => dongHit(d, w) === 1)), u = e ? D.filter(d => d1(d) === e) : [], u0 = e && D.indexOf(`${e} ${RI0}`) >= 0;
      if (!y.length && u.length) { out.wide.push(e); D.forEach(d => { if (d1(d).split(' ')[0] === e) out.hit.add(d); }); } else { y.forEach(d => out.hit.add(d)); if (u0 || (u.length && y.indexOf(u[0]) < 0)) out.part.push(e); } });
    return out;
  }
  /** 리까지 적힌 자료(시세·전월세·빌라·상가·분양권)의 줄 하나가 물은 동(쉼표 여러 개)에 드는지 */
  const dongIs = (d, want) => { const W = String(want || '').split(',').map(d1).filter(Boolean); return !W.length || W.some(w => dongHit(d, w) === 1); };
  const askRi = (want, e) => String(want || '').split(',').map(d1).filter(w => w.split(' ')[0] === e && w.indexOf(' ') > 0).map(w => w.split(' ')[1]).join('·');
  /** 넓혀 답했거나 일부만 답했을 때 밝히는 글 — 화면·비서 공용 */
  const dongSay = (P, want) => [].concat(((P && P.wide) || []).map(e => `이 자료는 ${e}까지만 적혀 있어 ${askRi(want, e)}만 따로 셀 수 없어요. ${e} 전체 결과예요`), ((P && P.part) || []).map(e => `리가 적히지 않은 ${e} 거래는 ${askRi(want, e)}인지 알 수 없어 넣지 않았어요`)).join(' ');
  /** 넓혀 답한 뒤의 지역 이름: '애월읍 하귀1리' → '애월읍' */
  const dongName = (P, want) => { const w = String(want || '').split(',').map(d1).filter(Boolean), X = (P && P.wide) || []; return Array.from(new Set(w.map(x => (X.indexOf(x.split(' ')[0]) >= 0 ? x.split(' ')[0] : x)))).join(','); };
  /** 리 이름 찾기(assets/ri.json — 행정안전부 법정동코드 15,209곳): '하귀리'·'애월읍하귀1리' → [{ code, emd, ri:['하귀1리','하귀2리'] }]. 이름표를 못 받으면 null(모름) */
  let RIP = null;
  function riMap() { if (root.JDJ_RI) return Promise.resolve(root.JDJ_RI); if (typeof window === 'undefined' && typeof require === 'function') { try { return Promise.resolve(root.JDJ_RI = require('./ri.json')); } catch (e) { return Promise.resolve(null); } }
    const B = root.JDJ_BASE && root.JDJ_BASE.SITE; return RIP || (RIP = (B && typeof fetch === 'function' ? fetch(B + 'assets/ri.json?v=1').then(r => (r.ok ? r.json() : null)) : Promise.resolve(null)).catch(() => null).then(j => { if (j && j.g) root.JDJ_RI = j; else RIP = null; return j && j.g ? j : null; })); }
  async function riFind(codes, text) {
    const M = await riMap(); if (!M) return null; const t = String(text || '').replace(/\s+/g, ''), out = [], st = r => r.replace(/\d+$/, '');
    for (const c of codes) for (const [e, L] of Object.entries(M.g[c] || {})) { const w = t.indexOf(e) === 0 ? t.slice(e.length) : t.indexOf(e.slice(0, -1)) === 0 && t.length > e.length + 1 && /[읍면]/.test(t[e.length - 1]) ? t.slice(e.length) : t; if (!RI.test(w)) continue; const k = w.slice(0, -1), A = L.split(' '), N = /\d$/.test(k) ? A.filter(r => r === k) : A.filter(r => r === k || st(r) === k); if (N.length) out.push({ code: c, emd: e, ri: N.map(r => r + '리'), full: t.indexOf(e) === 0 }); }
    return out.some(x => x.full) ? out.filter(x => x.full) : out;
  }

  /** 거르기: dong(쉼표 여러 개), name(이름 일부), from/to(YYYYMMDD), amin/amax(㎡), direct('x' 직거래 빼기), deal('j' 전세 'w' 월세) */
  const carry = (o, rows) => { if (rows && rows.miss && rows.miss.length) o.miss = rows.miss; if (rows && rows.none) o.none = true; if (rows && rows.upto) o.upto = rows.upto; return o; };
  function filter(rows, f) {
    f = f || {};
    const P = f.dong ? dongPlan(rows.map(rowDong), f.dong) : null, jw = P && f.j && P.wide.length ? new Set() : P && P.hit, nm = String(f.name || '').replace(/\s/g, '');
    const nj = x => String(x || '').replace(/\s+/g, ''), jb = nj(f.j);   // '산 10-2'와 '산10-2'는 같은 지번, '10-2'는 다른 지번
    const o = rows.filter(r => (!jb || nj(r.jibun) === jb) && (!P || jw.has(rowDong(r))) && (!nm || (f.exact ? String(r.name || '').replace(/\s/g, '') === nm : String(r.name || '').replace(/\s/g, '').indexOf(nm) >= 0))
      && (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to)
      && (!f.amin || (r.area && r.area >= +f.amin)) && (!f.amax || (r.area && r.area <= +f.amax))
      && (f.direct !== 'x' || r.direct !== 1) && (f.deal !== 'j' || r.mon === 0) && (f.deal !== 'w' || r.mon > 0));
    if (rows.capped) o.capped = rows.capped;
    if (P && !f.j && P.wide.length) o.wide = P.wide; if (P && P.part.length) o.part = P.part;   // 읍·면 전체로 넓힘·리를 모르는 줄이 따로 있음(지번까지 물었으면 다른 리의 같은 번지가 나오지 않게 넓히지 않음)
    carry(o, rows);   // 못 받은 연도·자료 없음 표시 — 거른 뒤에도 '거래 없음'과 가르게
    if (rows.pend && o.some(r => r.rc)) o.pend = rows.pend;
    return o;
  }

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
    return { n: rows.length, mn: ok.length, med: med(ok.map(r => r.amt)), umed: med(u), lumed: K.land ? med(lu) : null, un, lun, ush, lush, smed: K.sup ? med(su) : null, sn: su.length, nd: rows.filter(r => r.direct === 1).length, ndm: ok.filter(r => r.direct === 1).length,   /* ndm = 중간값에 쓴 거래(지분 뺌) 중 직거래 — '3건(직거래 30건 포함)'처럼 기준 건수보다 큰 수가 붙던 것(12/26 값 일치 점검, 개포동 토지) */
      from: rows.length ? rows[rows.length - 1].date : '', to: rows.length ? rows[0].date : '', latest: rows.slice(0, LATEST) };
  }

  /* ---------- 원자료 전체 연도별 파일(engine tx_export, calc #454 대표 12/20 19:32 '확보한 자료 일부만 제공 금지 · 기간 선택') ----------
     tx/<종류>/<구>.json 색인(연도별 건수 y · 공개 시작 연도 pub · 전 연도 건수 all · 실제 첫/마지막 계약일 from/to)
     tx/<종류>/<구>/<연도>.json.gz — 고른 기간의 연도 파일만 받아(기본 최근) 같은 거래 줄로 바꿈. 검색·비서·리포트가 이 함수 하나를 씀. */
  const TXC = {};                     // '종류|구|연도' → 거래 줄 배열(한 번 받은 연도는 다시 안 받음)
  /** 연도별 원자료 한 줄. f = 그 파일의 칸 이름(파일마다 판이 다를 수 있음). 새 파일은 맨 뒤 'ri' 칸에 리 이름('' = 동 지역이거나 원자료에도 리가 없음), 예전 파일은 칸이 없어 r.ri 도 없음(= 모름) */
  function txRow(kind, t, f) { const r = txRow0(kind, t), k = r && Array.isArray(f) ? f.indexOf('ri') : -1; if (k >= 0) { setRi(r, d1(t[k])); if (r.by && r.by === t[k]) r.by = ''; } return r; }   // 단독·다가구 전월세는 준공 연도 칸이 없어 그 자리에 리가 읽히던 것
  /** 리를 아는 줄은 동 이름 자체를 '읍·면 리'로(1/2 ChatGPT #1069 — 건물 묶기·고르기·상세 주소가 저마다 r.dong 을 쓰므로 읽을 때 한 번만 정함). 리가 빈 읍·면 줄만 ri='' 로 남김(= 모름) */
  function setRi(r, ri) { const d = d1(r.dong); if (!EMD.test(d)) return r; if (ri) { r.dong = `${d} ${ri}`; delete r.ri; } else r.ri = ''; return r; }
  function txRow0(kind, t) {
    if (!Array.isArray(t)) return null;
    if (kind === 'house') return { date: String(t[0]), dong: t[1], sub: t[2], jibun: String(t[3] || ''), name: '', area: pos(t[4]), land: pos(t[5]), amt: pos(t[7]), direct: t[8] === 1 ? 1 : t[8] === 0 ? 0 : null, by: t[6] || '' };
    if (kind === 'hrent') return { date: String(t[0]), dong: t[1], sub: t[2], name: '', area: pos(t[3]), dep: Number.isFinite(+t[4]) ? +t[4] : null, mon: Number.isFinite(+t[5]) ? +t[5] : null, renew: t[6] === 1 ? '갱신' : t[6] === 0 ? '신규' : '', direct: null, amt: null, by: t[7] || '' };
    if (kind === 'comm' || kind === 'bldg' || kind === 'indu') return { date: String(t[0]), dong: t[1], jibun: String(t[2] || ''), sub: t[3] || '', zone: t[4] || '', name: '', area: pos(t[5]), land: pos(t[6]), floor: fl(t[7]), amt: pos(t[8]), direct: (+t[9] & 1) ? 1 : 0, share: (+t[9] & 2) ? 1 : 0, by: t[10] || '' };
    if (kind === 'villa') return { date: String(t[0]), dong: t[1], jibun: String(t[2] || ''), name: t[3] || '', area: pos(t[4]), land: pos(t[5]), floor: fl(t[6]), amt: pos(t[7]), direct: t[8] === 1 ? 1 : t[8] === 0 ? 0 : null, sub: '' };
    if (kind === 'offi' || kind === 'apt') return { date: String(t[0]), dong: t[1], jibun: String(t[2] || ''), name: t[3] || '', area: pos(t[4]), floor: fl(t[5]), amt: pos(t[6]), direct: t[7] === 1 ? 1 : t[7] === 0 ? 0 : null };
    if (kind === 'rent' || kind === 'vrent' || kind === 'orent') return { date: String(t[0]), dong: t[1], jibun: String(t[2] || ''), name: t[3] || '', area: pos(t[4]), floor: fl(t[5]), dep: Number.isFinite(+t[6]) ? +t[6] : null, mon: Number.isFinite(+t[7]) ? +t[7] : null, renew: t[8] === 1 ? '갱신' : t[8] === 0 ? '신규' : '', direct: null, amt: null };   // 지역 전체 순위용(구 파일보다 가벼움 — 강남구 3.3MB → 0.3MB)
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
     0건이라고 말해도 되는 것은 표시가 없을 때뿐이다. */
  const ALL_LOST = '전체';
  const missYears = (rows, from, to) => ((rows && rows.miss) || []).filter(y => y === ALL_LOST || ((!from || y >= String(from).slice(0, 4)) && (!to || y <= String(to).slice(0, 4))));
  const missTag = ys => ys.indexOf(ALL_LOST) >= 0 ? '자료 못 받음' : ys.join('·') + '년 자료 못 받음';
  const missSay = ys => ys.length ? `${ys.indexOf(ALL_LOST) >= 0 ? '' : ys.join('·') + '년 '}거래 자료를 받지 못했어요. 거래가 없다는 뜻이 아니에요.` : '';
  /** 공개 자료 한 개 읽기 → {st:'ok', j} · {st:'none'}(404 = 파일 없음) · {st:'lost'}(끊김·서버 오류·못 읽는 내용). getJ 가 그냥 null 을 주면 까닭을 모르므로 못 받은 것으로 봄 */
  async function read1(p, getJ) {
    try {
      let j; if (getJ) j = await getJ(p); else { const r = await fetch(dataBase() + 'data/' + p + '.json'); if (!r.ok) return { st: r.status === 404 ? 'none' : 'lost' }; j = await r.json(); }
      return j && typeof j === 'object' ? { st: 'ok', j } : { st: 'lost' };
    } catch (e) { return { st: e && e.status === 404 ? 'none' : 'lost' }; }
  }
  /** 읍·면까지만 적힌 거래 줄에 리 채우기(1/2 — 순위가 '리를 가를 수 없다'면서 결과에는 리를 보여 주던 것): 리까지 적힌 공개 건물 목록에서 읍·면+지번+이름이 모두 같은 곳이 한 리뿐일 때만. 가려진 지번·이름 없는 거래는 채우지 않음.
      물은 리의 거래를 찾았거나 그 읍·면의 줄을 모두 채웠을 때만 씀 — 일부만 채우고 '그 리는 0건'이라고 하지 않게. 못 채운 줄은 '리 미기재'로 남아 답에 밝혀짐 */
  async function riFill(kind, g, rows, want, getJ) {
    const W = String(want || '').split(',').map(d1).filter(w => w.indexOf(' ') > 0 && EMD.test(w.split(' ')[0])), E = new Set(W.map(w => w.split(' ')[0])), need = r => r.ri == null && E.has(d1(r.dong));
    const UB = kind === 'comm' ? '' : (KINDS[kind] || {}).ub; if (!W.length || !UB || !Array.isArray(rows) || !rows.some(need)) return rows;
    const F = (await read1(UB + g, getJ)).j, M = new Map(), put = (d, j, n) => { const p = d1(d).split(' '); if (p.length < 2 || !n || !j || /\*/.test(j)) return; const k = [p[0], j, n].join('|'); if (!M.has(k)) M.set(k, new Set()); M.get(k).add(p[1]); }; if (!F) return rows;
    if (/rent$/.test(kind)) (F.units || []).forEach(u => put(u[0], String(u[3] || ''), u[1])); else if (Array.isArray(F.b)) F.b.forEach(b => put(b.d, String(b.j || ''), b.n)); else (F.units || []).forEach(u => (Array.isArray(u) ? put(u[1], String(u[8] || ''), u[2]) : put(u.d, String(u.j || ''), u.n)));
    const top = rows.reduce((m, r) => (need(r) && String(r.date) > m ? String(r.date) : m), ''), y1 = top ? periodFrom(top, 12) : '';   // 쓸지 말지는 최근 1년 줄로만 정함 — 도구마다 읽은 해가 달라도 같은 답이 되게
    rows.forEach(r => { const p = d1(r.dong).split(' '); if (p.length > 1 && E.has(p[0])) put(r.dong, String(r.jibun || ''), r.name); });   // 거래 줄 자체에 같은 지번·이름이 다른 리로 적혀 있으면 가를 수 없음(ChatGPT #1069)
    let all = true, hit = false; const ri = r => { const s = M.get([d1(r.dong), String(r.jibun || ''), r.name].join('|')); return s && s.size === 1 ? [...s][0] : ''; };
    const out = rows.map(r => { if (!need(r)) return r; const x = ri(r), in1 = String(r.date) >= y1; if (!x) { if (in1) all = false; } else if (in1 && W.indexOf(`${d1(r.dong)} ${x}`) >= 0) hit = true; return setRi(Object.assign({}, r), x); });
    if (!all && !hit) return rows; Object.keys(rows).forEach(k => { if (!/^\d+$/.test(k)) out[k] = rows[k]; }); return out;
  }
  /** 연도 파일 자리(engine #647): 색인 yd[연도] = [원자료 지문, 내용 지문(md5), 해제 수, 첫 날, 끝 날, 자리]. 자리가 'b' 면 '<연도>-b', 없으면 '<연도>'. 내용 지문 앞 8자리를 주소 뒤에 붙여 브라우저에 남은 옛 내용을 쓰지 않음 */
  function txPath(kind, g, y, yd) { const a = Array.isArray(yd) ? yd : [], s = /^[a-z]$/.test(String(a[5] || '')) ? '-' + a[5] : '', v = /^[0-9a-f]{8}/.exec(String(a[1] || '')); return 'tx/' + kind + '/' + g + '/' + y + s + '.json.gz' + (v ? '?v=' + v[0] : ''); }
  async function txYear(kind, g, y, getBin, at, keep, yd) {   // keep === false: 기억해 두지 않음(시·도 전체처럼 많은 파일을 한 번 훑을 때)
    const key = kind + '|' + g + '|' + y, p = txPath(kind, g, y, yd);
    if (TXC[key] && (TXC[key].p == null || TXC[key].p === p)) return TXC[key];   // 색인이 새 판을 가리키면 외워 둔 옛 줄을 쓰지 않음
    const buf = getBin ? await getBin(p, at) : await fetch(txUrl(p, at)).then(r => r.ok ? r.arrayBuffer() : null);
    if (!buf) return null;
    const j = await gunzipJson(buf), L = []; if (!j || !Array.isArray(j.r)) return null;   // 모양이 깨진 파일은 '거래 0건'이 아니라 못 읽은 것
    for (const t of j.r) { const r = txRow(kind, t, j.f); if (r && ymd(r.date) && (pos(r.amt) || r.dep != null)) { r.date = ymd(r.date); L.push(r); } }
    L.p = p; L.raw = j.r.length;   // 파일에 든 줄 수 — 색인의 건수와 다르면 서로 다른 날 만든 판
    return keep === false ? L : (TXC[key] = L);
  }
  /** 고른 기간(from·to YYYYMMDD, 비우면 처음·끝)의 거래 줄 — 색인이 없거나 이 종류에 연도 파일이 없으면 null(부르는 쪽이 옛 파일로)
      o.getJ(path) = JSON 받기(비서 E.loadAux 등, 'tx/…' 경로) · o.getBin(path) = 바이너리 받기(없으면 fetch) · o.idx = 이미 받은 색인 */
  /* 분양권·입주권: engine presale.py silv/{구}/index.json(years[]·단지 c[]) + silv/{구}/{연도}.json(rows) — presale-core.js 와 같은 파일·같은 칸 */
  /** 해제를 뺀 분양권·입주권 계약의 마지막 날 — 한 곳(1/2 전국 재대조: 도봉·연천·울산 북구·칠곡·양구·남원 6곳은 색인의 마지막 날이 해제된 계약의 날짜).
      분양권 색인(to · 단지 c[].last)과 전국 목록(sgg[].to)만 해제까지 센 날짜라 그대로 쓰면 안 됨(다른 종류의 색인은 만들 때부터 해제를 뺌).
      nm 을 주면 그 단지({nm, dong})만. 해제가 한 건도 없는(nx 0) 단지가 그 날짜를 가지면 그대로, 아니면 늦은 해부터 실제 줄을 읽음. 그 해를 못 받으면 ''(모르는 날짜를 적지 않음) */
  async function silvLast(g, ix, o, nm) {
    const C = (Array.isArray(ix && ix.c) ? ix.c : []).filter(c => c && ymd(c.last) && (!nm || (c.nm === nm.nm && c.dong === nm.dong))), top = C.map(c => ymd(c.last)).sort().pop(); if (!top) return '';
    if (C.some(c => c.nx === 0 && ymd(c.last) === top)) return top;
    for (const y of (ix.years || []).filter(y => y && +y.n > 0 && String(y.y) <= top.slice(0, 4)).map(y => String(y.y)).sort().reverse()) {
      const S = await silvRows(g, Object.assign({}, o, { idx: ix, from: y + '0101', to: y + '1231' })), L = S.rows; if (!L || L.miss) return '';
      const r = nm ? L.find(r => r.name === nm.nm && r.dong === nm.dong) : L[0]; if (r) return r.date;   // 줄은 늦은 날부터
    }
    return '';
  }
  async function loadSilv(g, o) {
    const S = await silvRows(g, o); if (S.st !== 'ok') return S;
    S.rows.tx.last = S.rows.tx.idx.to = await silvLast(g, S.ix, { getJ: o.getJ }); return { st: 'ok', rows: S.rows };
  }
  async function silvRows(g, o) {
    const X = o.idx ? { st: 'ok', j: o.idx } : await read1('silv/' + g + '/index', o.getJ), ix = X.j;
    if (X.st !== 'ok' || !Array.isArray(ix.years)) return { st: X.st === 'none' ? 'none' : 'lost', rows: null };
    const C = {}; for (const c of Array.isArray(ix.c) ? ix.c : []) if (c && c.id != null) C[c.id] = c;
    const f = ymd(o.from), t = ymd(o.to), all = ix.years.filter(y => y && (+y.n > 0));
    const ys = all.map(y => String(y.y)).filter(y => (!f || y >= f.slice(0, 4)) && (!t || y <= t.slice(0, 4))).sort().reverse();
    const parts = await Promise.all(ys.map(async y => {
      const key = 'presale|' + g + '|' + y; if (TXC[key]) return TXC[key];
      const j = (await read1('silv/' + g + '/' + y, o.getJ)).j;
      if (!j || !Array.isArray(j.rows)) return null;
      const L = [];
      for (const r of j.rows) {
        if (!Array.isArray(r) || r[6] === 1) continue;       // 해제 거래 뺌
        const c = C[r[0]] || {}, d = ymd(r[1]); if (!d || !pos(r[4])) continue;
        L.push({ date: d, dong: c.dong || '', name: c.nm || '', jibun: '', area: pos(r[2]), floor: fl(r[3]), amt: pos(r[4]), sub: r[5] === 'i' ? '입주권' : '분양권', direct: r[7] === 1 ? 1 : r[7] === 0 ? 0 : null, prem: r[9] == null ? null : +r[9] });
      }
      return (TXC[key] = L);
    }));
    const out = [], fail = [];
    parts.forEach((L, i) => { if (L) for (const r of L) out.push(r); else fail.push(ys[i]); });
    out.sort((a, b) => b.date.localeCompare(a.date) || (b.amt || 0) - (a.amt || 0));
    if (fail.length) out.miss = fail.slice().sort();   // 분양권·입주권도 같은 약속(1/2 ChatGPT #1040)
    const first = (Array.isArray(ix.c) ? ix.c : []).map(c => ymd(c.first)).filter(Boolean).sort()[0] || '', last = '';   // last 는 loadSilv 가 해제를 뺀 날로(silvLast)
    out.tx = { idx: { from: first, to: last, y: Object.fromEntries(all.map(y => [String(y.y), +y.n])) }, years: ys.filter(y => fail.indexOf(y) < 0), fail, pub: null, first, last, older: 0 };
    return { st: 'ok', rows: out, ix };
  }
  /* 옛 공개 파일에 그 종류 거래 칸이 실제로 있는지 — {} 같은 엉뚱한 내용을 '거래 0건'으로 읽지 않게(#1040). 칸은 rowsOf 가 읽는 칸과 같음 */
  const isA = Array.isArray, isO = v => !!v && typeof v === 'object' && !isA(v);
  const SHAPE = { apt: j => isA(j.units), offi: j => isA(j.units), rent: j => isA(j.units), vrent: j => isA(j.units), orent: j => isA(j.units), villa: j => isO(j.ta), house: j => isA(j.ta) || isA(j.rt), hrent: j => isA(j.rr), presale: j => isA(j.rt), comm: j => isO(j.tr) && isA(j.tr.c), bldg: j => isO(j.tr) && isA(j.tr.g) };
  const SHAPE2 = { villa: j => isA(j.b) };
  /** 옛 공개 파일이 덮는 마지막 날 — 파일에 적힌 마지막 달(to), 아파트는 months·hist.to. 적혀 있지 않으면 담긴 마지막 거래 날까지만 */
  function coverEnd(j, R) { const t = String(j.to || (j.hist && j.hist.to) || (isA(j.months) && j.months[j.months.length - 1]) || ''); return /^\d{6}$/.test(t) ? t + String(new Date(Date.UTC(+t.slice(0, 4), +t.slice(4), 0)).getUTCDate()).padStart(2, '0') : ymd(t) || (R.length ? R.reduce((m, r) => r.date > m ? r.date : m, '') : ''); }
  /** 기간의 끝 날 — 한 곳(1/2 확정). L = 그 지역·종류 자료의 마지막 계약일, E = 그 종류 전국 자료의 마지막 계약일.
      L 이 E 에서 3개월 안이면 끝은 L, 더 오래됐으면 끝은 E(stale) — 몇 해 전 거래를 '최근'이라고 세지 않게. stale 이면 L 과 그 무렵 거래는 참고로만. 순위·시세 도구·지도·내 집이 모두 이 함수를 씀 */
  const d8 = x => ymd(String(x == null ? '' : x));
  function dataEnd(lasts, today) { const e = (lasts || []).map(d8).filter(Boolean).sort().pop() || '', t = d8(today); return e && t && e > t ? t : e; }
  function periodEnd(L, E, today) { const l = dataEnd([L], today), e = dataEnd([E, L], today); return { to: l && l >= periodFrom(e, 3) ? l : e, last: l, all: e, stale: !!(l && l < periodFrom(e, 3)) }; }
  /** 그 종류 전국 자료의 마지막 계약일 — 공개 목록(tx/index 의 last · 분양권은 silv/index 의 가장 늦은 날). 못 받으면 '' (부르는 쪽이 자료 마지막 달의 말일로) */
  async function allEnd(txName, getJ) { const j = (await read1(txName === 'silv' ? 'silv/index' : 'tx/index', getJ)).j; if (!j) return ''; if (txName !== 'silv') return d8(((j.kinds || {})[txName] || {}).last);
    let best = ''; for (const x of (Array.isArray(j.sgg) ? j.sgg : []).filter(x => x && d8(x.to)).sort((a, b) => (d8(a.to) < d8(b.to) ? 1 : -1))) { if (best >= d8(x.to)) break;   // 늦은 곳부터, 더 늦을 수 없으면 그만
      const X = await read1('silv/' + x.g + '/index', getJ), d = X.j ? await silvLast(String(x.g), X.j, { getJ }) : d8(x.to);   /* 그 지역 색인을 못 받으면 목록의 날짜라도(비워 두면 몇 해 전 거래를 '최근'이라고 부름) */ if (d > best) best = d; }
    return best; }
  /** 지도·내 집처럼 그리는 중에 바로 물어야 하는 곳: 화면이 자료를 받기 전에 primeEnds() 를 한 번 부르고, endNow([종류]) 로 전국 마지막 계약일을 읽음(아직이면 '') */
  let ENDS = null, ENDP = null;
  function primeEnds() { if (typeof window === 'undefined') return Promise.resolve(null); return ENDP || (ENDP = read1('tx/index').then(X => { ENDS = (X.j && X.j.kinds) || null; if (!ENDS) ENDP = null; return ENDS; }).catch(() => { ENDP = null; return null; })); }
  const endNow = ks => dataEnd((ks || []).map(k => ENDS && ENDS[k] && ENDS[k].last));
  const lastOfMonth = ym => mEnd(String(ym || '').slice(0, 6));
  /** 연도별 색인만 읽기 → {st, j, to 마지막 계약일} — 기간의 끝 날을 먼저 정할 때 */
  async function loadIdx(kind, g, o) { const K = KINDS[kind] || {}, X = o && o.idx ? { st: 'ok', j: o.idx } : await read1(K.silv ? 'silv/' + g + '/index' : 'tx/' + ((o && o.tx) || K.tx) + '/' + g, o && o.getJ); return { st: X.st, j: X.j, to: !X.j ? '' : K.silv ? await silvLast(g, X.j, { getJ: o && o.getJ }) : ymd(X.j.to) }; }
  /** 연도별 파일 읽기의 바탕: {st, rows}. st 'ok' = 색인을 읽음(못 받은 연도는 rows.miss) · 'lost' = 색인을 못 받음 · 'none' = 색인 파일이 없음 · 'na' = 이 종류·지역은 연도별 파일을 안 씀 */
  async function loadSrc(kind, g, o) {
    o = o || {}; const K = KINDS[kind]; g = String(g || '');
    if (K && K.silv && /^\d{5}$/.test(g)) return loadSilv(g, o);
    const TX = o.tx || (K && K.tx);   // o.tx: 구 파일을 쓰는 종류(오피스텔·전월세)도 연도별 파일로 읽고 싶을 때
    if (!K || !TX || !/^\d{5}$/.test(g)) return { st: 'na', rows: null };
    const X = o.idx ? { st: 'ok', j: o.idx } : await read1('tx/' + TX + '/' + g, o.getJ), idx = X.j;
    if (X.st !== 'ok' || !idx.y || typeof idx.y !== 'object') return { st: X.st === 'none' ? 'none' : 'lost', rows: null };
    const f = ymd(o.from), t = ymd(o.to), ys = Object.keys(idx.y).filter(y => /^\d{4}$/.test(y) && idx.y[y] > 0 && (!f || y >= f.slice(0, 4)) && (!t || y <= t.slice(0, 4))).sort().reverse();
    const parts = await Promise.all(ys.map(y => txYear(TX, g, y, o.getBin, idx.at, o.keep, (idx.yd || {})[y]).catch(() => null)));
    const out = [], fail = [];
    const off = []; parts.forEach((L, i) => { if (L) { if (L.raw != null && L.raw !== +idx.y[ys[i]]) off.push(ys[i]); for (const r of L) out.push(r); } else fail.push(ys[i]); });
    out.sort((a, b) => b.date.localeCompare(a.date) || (b.amt || b.dep || 0) - (a.amt || a.dep || 0));
    if (fail.length) out.miss = fail.slice().sort();
    out.tx = { idx, off, years: ys.filter(y => fail.indexOf(y) < 0), fail, pub: idx.pub || null, first: idx.from || '', last: idx.to || '',
      older: Object.keys(idx.all || {}).filter(y => idx.pub && y < idx.pub).reduce((s, y) => s + (+idx.all[y] || 0), 0) };
    return { st: 'ok', rows: out };
  }
  /** 연도별 파일의 거래 줄(못 받은 연도는 .miss). 색인을 못 읽으면 null — 0건이 아니라 '모름'이므로 부르는 쪽은 '거래 없음'으로 말하면 안 됨 */
  async function loadTx(kind, g, o) { return (await loadSrc(kind, g, o)).rows; }
  /** 구 파일 뒤에 이번 달 거래를 이어 붙일 때: 여러 종류를 모두 읽었을 때만 {종류: 줄[]}, 하나라도 못 받으면 null(일부만 붙이면 모자란 건수가 전체처럼 보임 → 지난달까지의 구 파일 그대로 씀). 파일이 없는 종류(404)는 빈 배열 */
  async function loadAll(kinds, g, o) {
    const P = await Promise.all(kinds.map(k => loadSrc(k, g, Object.assign({}, o)).catch(() => ({ st: 'lost', rows: null }))));
    if (P.some(p => p.st === 'lost' || (p.rows && p.rows.miss))) return null;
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
      const R = (rowsOf(kind, A.j, B.j || null, g, o.min) || []), y0 = R.length ? R.reduce((m, r) => r.date < m ? r.date : m, '9').slice(0, 4) : '9';
      if (!R.length && tx && !tx.miss) return tx;             // 색인이 '거래 없음'이라고 확인해 준 지역
      const newer = S.st === 'lost' || !!(tx && tx.miss), up = newer ? coverEnd(A.j, R) : '';   // 더 새 연도별 파일이 있어야 하는데 못 받음
      const ms = B.st === 'lost' || (newer && !up) ? [ALL_LOST] : ((tx && tx.miss) || []).filter(y => y <= y0);   // 옛 파일이 덮지 못하는(첫 거래 해까지의) 못 받은 연도는 그대로 남김
      if (ms.length) R.miss = ms; if (up) R.upto = up; return R;
    }
    if (tx) return tx;                                        // 색인은 읽음: 연도 파일을 못 받았으면 miss, 거래가 없는 지역이면 정말 0건
    const R = []; if (S.st === 'lost' || A.st === 'lost') R.miss = [ALL_LOST]; else R.none = true; return R;
  }
  /** 이 종류 공개 연도 안내(쉬운 말) — 공개 시작 연도 전 거래가 원자료에 있으면 알려 줌(숨기지 않음) */
  function txSay(kind, rows) {
    const X = rows && rows.tx; if (!X || !X.idx) return '';
    const I = X.idx, first = I.from ? dateLong(I.from) : '', last = I.to ? dateLong(I.to) : '';
    return `${KINDS[kind].t} 개별 거래는 ${first}부터 ${last} 계약분까지 공개돼 있어요.` + (X.older ? ` 그 전(${X.pub}년 이전) 거래 ${X.older.toLocaleString('ko-KR')}건은 보관 자료로 옮기는 중이라 아직 목록에 없어요.` : '') + (X.fail.length ? ` ${X.fail.join('·')}년 자료를 받지 못했어요. 잠시 뒤 다시 시도해 주세요.` : '');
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
    const K = KINDS[kind] || {}, place = [r.name, r.ri ? `${r.dong} ${r.ri}` : r.dong, r.jibun && !r.name && !HIDEJ[kind] && !/\*/.test(r.jibun) ? r.jibun : '', r.sub && !/입주권|분양권/.test(r.sub) ? r.sub : '', r.floor != null ? r.floor + '층' : ''].filter(Boolean).join(' · ');
    if (K.rent) return [dateKo(r.date), place || '-', K.supA ? aptArea(r) : areaTxt(r.area), r.dep != null ? won(r.dep) : '미확인', r.mon > 0 ? `${r.mon.toLocaleString('ko-KR')}만 원` : r.mon === 0 ? '없음(전세)' : '미확인', r.renew || '미기재'];
    const u = unit(r.amt, r.area), lu = unit(r.amt, r.land);
    if (kind === 'house' || kind === 'bldg' || kind === 'indu') return [dateKo(r.date), place, areaTxt(r.land), areaTxt(r.area), won(r.amt), lu ? won(lu) : '미확인', u ? won(u) : '미확인', gubun(r)];
    if (kind === 'land') return [dateKo(r.date), [r.ri ? `${r.dong} ${r.ri}` : r.dong, r.jibun, r.sub].filter(Boolean).join(' · '), areaTxt(r.area), won(r.amt), u ? won(u) : '미확인', r.zone || '미기재', gubun(r)];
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
  /** 달력 기간 표 두 개: ① 달마다 거래 수·중간값·낮은 값~높은 값(자료가 없는 달은 0건이 아니라 '자료 없음') ② 그 기간 거래 목록(맨 위 LATEST 줄을 펼치고 나머지는 접음, 최대 RMAX 줄)
      rows = 동·단지로 거른 전체 · q = { from, to, g, gu, dong, name, last(자료 끝 날), loadedFrom(자료 첫 날), amin, amax }. 돌려줌 { tables, value } — value 는 AI 에게(표와 같은 값) */
  const RMAX = 200;
  function rangeTables(kind, rows, q) {
    const K = KINDS[kind]; q = q || {}; const from = ymd(q.from), to = ymd(q.to); if (!K || !from || !to || from > to) return null;
    const last = ymd(q.last) || (rows[0] && rows[0].date) || '', lf = ymd(q.loadedFrom) || '', cap = rows.capped || '', R = filter(rows, { from, to, deal: K.rent ? q.deal : '' }), miss = (q.miss || rows.miss || []).map(String), lostAll = miss.indexOf(ALL_LOST) >= 0;
    const months = []; for (let y = +from.slice(0, 4), m = +from.slice(4, 6); `${y}${pad2(m)}` <= to.slice(0, 6) && months.length < 132; m === 12 ? (y++, m = 1) : m++) months.push(`${y}${pad2(m)}`);
    const scope = [q.gu, q.dong, q.name].filter(Boolean).join(' '), per = `${dateKo(from)}~${dateKo(to)}`, eomOf = ym => ym + pad2(eomD(+ym.slice(0, 4), +ym.slice(4)));
    const none = ym => rows.none ? '공개 자료 없음' : (rows.upto && eomOf(ym) > rows.upto) || lostAll || miss.indexOf(ym.slice(0, 4)) >= 0 ? '자료 못 받음' : (lf && eomOf(ym) < lf) || (cap && eomOf(ym) < cap) ? '자료 없음' : last && ym + '01' > last ? '아직 신고 전' : '', part = ym => (lf && ym + '01' < lf && eomOf(ym) >= lf) || (cap && ym + '01' < cap && eomOf(ym) >= cap);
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
    const note = `${per} 계약 ${R.length.toLocaleString('ko-KR')}건을 계약한 달로 나눴어요.` + (lost.length ? ` ${lost.map(x => x.slice(0, 4)).filter((x, i, A) => A.indexOf(x) === i).join('·')}년 자료는 지금 받지 못했어요(0건이 아니에요). 잠시 뒤 다시 물어봐 주세요.` : '') + (K.rent ? ' 값은 보증금(월세는 보증금 · 월세) 중간값이에요.' : '') + (gap.length ? ` ${gap[0]}${gap.length > 1 ? '~' + gap[gap.length - 1] : ''}은 0건이 아니라 이 목록에 없는 기간이에요(거래 목록은 ${lf || cap ? dateKo(lf || cap) + '부터' : '일부 기간만'} 있어요${kind === 'apt' ? '. 그 전 흐름은 단지 화면의 월별 시세 그래프에서 볼 수 있어요' : ''}).` : '') + (wait.length ? ` ${wait.join('·')}은 아직 신고된 계약이 없어요.` : '')
      + (V.some(v => v.pend) ? ` ${last ? dateKo(last) + '까지 들어온 계약이고, ' : ''}신고 기한(계약 뒤 30일)이 남아 더 늘 수 있어요.` : '') + ' 여러 면적이 섞인 달은 중간값이 달마다 크게 달라질 수 있어요. 자료: 국토교통부 실거래 신고(해제 거래 제외).';
    const val = r => (K.rent ? (q.deal === 'w' ? r.mon : r.dep) : r.amt) || 0, SR = q.order === 'high' ? R.slice().sort((x, y) => val(y) - val(x)) : q.order === 'low' ? R.slice().sort((x, y) => val(x) - val(y)) : R, ordT = q.order === 'high' ? '높은 값 순' : q.order === 'low' ? '낮은 값 순' : '';
    const top = SR.slice(0, RMAX), RL = top.map(r => rowLink(kind, r, q)), h = href(kind, Object.assign({}, q, { from, to })), dT = K.rent && q.deal ? (q.deal === 'j' ? ' 중 전세' : ' 중 월세') : '';
    const list = { kind, cap: `${scope ? scope + ' · ' : ''}${K.t}${dT} ${per} 거래 ${top.length < R.length ? `${R.length.toLocaleString('ko-KR')}건 가운데 ${ordT || '최근'} ${top.length}건` : `전체 ${R.length.toLocaleString('ko-KR')}건`}${ordT && top.length === R.length ? ` · ${ordT}` : ''}`, head: head(kind), rows: top.map(r => cells(kind, r)), fold: top.length > LATEST ? LATEST : 0, foldLabel: `나머지 ${(top.length - LATEST).toLocaleString('ko-KR')}건 보기`,
      hrefs: RL.map(x => x.href), whys: RL.map(x => x.why || ''), areas: RL.map(x => x.area || ''), paddrs: RL.map(x => x.paddr || ''), href: h, label: `전체 목록 화면에서 보기 (${R.length.toLocaleString('ko-KR')}건)`, sum: S, range: 1 };
    const tables = [Object.assign({ kind, cap: `${scope ? scope + ' · ' : ''}${K.t}${dT} 월별 거래(${per} 계약)`, note, range: 1 }, mT)].concat(R.length ? [list] : []);
    return { tables, value: { scope, kind: K.t + dT, from, to, complete: !lost.length && !gap.length && !V.some(v => v.part), asked: q.label || '', n: R.length, top: ordT ? SR.filter(r => val(r) > 0).slice(0, 5).map(r => ({ date: dateKo(r.date), dong: r.dong, name: r.name || r.jibun || '', area: r.area, floor: r.floor, amt: r.amt, dep: r.dep, mon: r.mon })) : undefined, med: K.rent ? undefined : S.med || null, sum: K.rent ? RA : undefined, data_from: lf || '', data_to: last,
      months: V.map(v => Object.assign({ ym: ymKo(v), n: v.x ? null : v.L.length }, K.rent ? (v.x ? {} : v.R) : { med: v.x ? null : v.s.med || null }, { state: v.x || (v.pend ? '신고 중(일부)' : v.part ? '일부만 있음' : '') })),
      use: `${K.rent ? '전세·월세, 신규·갱신은 따로 말하고 한 숫자로 합치지 마세요(jeonse_new·jeonse_renew·wolse_new·wolse_renew, unmarked 는 신고에 신규·갱신이 안 적힌 계약). ' : ''}${lost.length || gap.length || V.some(v => v.part) ? '빠진 기간이 있어요(complete false) — 전체 건수라고 하지 말고 빠진 해·달을 먼저 밝히고 모인 자료만의 건수라고 하세요. ' : ''}사용자가 말한 기간(${q.label || per}) 값이에요. 첫 문장에 대상·기간·건수·중간값(만 원)을 쓰고, 달마다 흐름은 두세 문장으로 짚으세요. 월별 표와 거래 목록은 화면이 붙이니 '정리할 수 없다'고 하지 말고 표도 다시 쓰지 마세요. n 이 null 인 달은 0건이 아니라 state 그대로 말하세요. 다른 기간 값으로 바꿔 답하지 마세요` } };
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
      const c1 = nCnt(R.length, K.rent ? 0 : s.nd) + (short ? `\n${dateKo(loadedFrom)}부터 센 값` : '');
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
    const old = ymd(q.last) && ymd(q.last) < periodFrom(to, 3) ? ymd(q.last) : '', sayNote = to ? `${K.sup ? PYEONG_SAY + ' ' : ''}${old ? `이 종류 자료의 끝(${dateLong(to)})까지 센 값이에요. 이 지역의 마지막 거래는 ${dateLong(old)}이에요.` : `공개 자료에 들어온 가장 최근 계약일(${dateLong(to)})까지 센 값이에요.`}${rows.pend ? ' ' + pendSay(rows.pend) : ''}${rows.capped ? ` 이 종류는 공개 목록에 구 전체 최근 ${K.cap}건(${dateKo(rows.capped)} 이후)만 있어 그보다 긴 기간은 건수를 다 세지 못해요.` : ''} 중간값은 직거래까지 모든 거래로 냈고${rows.some(r => r.share) ? '(지분 거래만 뺌)' : ''}, 신고가 늦게 들어오면 최근 1개월 건수는 늘어날 수 있어요.` : '이 조건으로 공개 자료에서 확인된 계약이 없어요.';
    /* 1년 전 같은 3개월과 비교(12/26 연속 대화 '노형동 아파트 … 1년 전이랑 비교하면?'에 1년 중간값만 답하던 것) — 표에는 넣지 않고 AI 에게만(같은 자료·같은 중간값 계산) */
    let yoy = null;
    if (to && !K.rent) { const f3 = periodFrom(to, 3), f15 = periodFrom(to, 15), f12 = periodFrom(to, 12), e12 = (() => { const d = new Date(Date.UTC(+f12.slice(0, 4), +f12.slice(4, 6) - 1, +f12.slice(6))); d.setUTCDate(d.getUTCDate() - 1); return String(d.getUTCFullYear()) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0'); })();
      const now = summary(kind, rows.filter(r => r.date >= f3 && r.date <= to)), ago = summary(kind, rows.filter(r => r.date >= f15 && r.date <= e12)), okLoad = (!loadedFrom || loadedFrom <= f15) && !(rows.capped && f15 < rows.capped) && !missYears(rows, f15, to).length && !(rows.upto && to > rows.upto);   // 못 받은 연도가 낀 1년 전 비교는 내지 않음
      if (okLoad && now.mn >= 3 && ago.mn >= 3) yoy = { now: { from: f3, to, n: now.mn, med: now.med }, ago: { from: f15, to: e12, n: ago.mn, med: ago.med }, pct: Math.round((now.med / ago.med - 1) * 1000) / 10,
        say: `최근 3개월(${dateKo(f3)}~${dateKo(to)}) ${now.mn.toLocaleString('ko-KR')}건 중간값 ${won(now.med)} · 1년 전 같은 3개월(${dateKo(f15)}~${dateKo(e12)}) ${ago.mn.toLocaleString('ko-KR')}건 중간값 ${won(ago.med)} → ${now.med >= ago.med ? '+' : ''}${Math.round((now.med / ago.med - 1) * 1000) / 10}%(여러 단지·면적을 합친 중간값이라 집값 변동률과는 달라요)` }; }
    return { kind, cap: `${scope ? scope + ' · ' : ''}${K.t} 기간별 거래 수·중간값`, head: H, rows: to ? out : [], months: ms, yoy,
      fold: to && fold < out.length ? fold : 0, foldLabel: hid.length ? `다른 기간 보기(${hid.join('·')})` : '',
      pick: to && opts.length ? { t: '알고 싶은 기간을 골라 주세요.', opts } : null,
      note: sayNote };
  }
  /** 답에 붙일 묶음: [기간별 표, 최근 5건 표] — q.months(고객이 말한 기간)를 두 표에 같이 */
  /* ---------- 물은 동에 거래가 없을 때 넓은 지역 값을 붙이는 법 한 곳(대표 12/24 공통 원칙 · 1/2 정함: 시세·전세가율·순위 도구가 같게) ----------
     ① 물은 동의 사실이 먼저(asst-view dongFacts) ② 넓은 값은 늘 '참고: ○○ 전체'라는 이름으로 따로 ③ 넓은 값을 물은 동의 답·1위로 쓰지 않음 */
  const refCap = (area, cap) => `참고: ${area} 전체${cap ? ' · ' + cap : ''}`;
  const refUse = (dong, area) => `첫 문단은 물은 ${dong}의 사실(0건·마지막 거래일·최근 1년 값)만 말하세요. ${area} 전체 값은 그 아래에 '참고: ${area} 전체'라고 따로 적고 기간·건수를 함께 쓰세요 — ${dong}의 시세·순위·1위라고 말하지 마세요`;
  const dongAsk = (region, dong) => ({ ok: false, why: 'nomatch', value: { dong_none: dong, head: `${region}에서 '${dong}'이라는 지역 이름을 찾지 못했어요`, msg: `지역 이름을 알아듣지 못했어요 — 숫자를 내지 말고, 어느 동(읍·면·리)인지 다시 물어보세요` } });
  /** 넓은 지역 기간표 → 참고 표. months·sum 을 두지 않음: 답의 첫 숫자를 고르는 곳들이 months 있는 표만 보므로 참고 표가 답으로 뽑히지 않음 */
  function refTable(g, area) { return { cap: refCap(area, String(g.cap || '').replace(/기간별 거래 수/, '기간별 건수')), head: g.head, rows: g.rows, note: `물은 동의 값이 아니라 ${area} 전체 값이에요`, fold: g.fold, foldLabel: g.foldLabel, ref: area, refMonths: g.months }; }
  /** 답 글에 물은 동의 사실(0건·마지막 거래일)이 빠졌으면 맨 앞에 붙임 — 넓은 지역 값만 남지 않게. results: 도구 결과 묶음 */
  function factFirst(text, results) { const t = String(text || ''), F = (results || []).map(x => x && x.r && x.r.ok && x.r.value && x.r.value.dong_fact).filter(Boolean).filter((f, i, A) => A.indexOf(f) === i && t.indexOf(f) < 0 && !/(?<![\d,])0건/.test(t)); return F.length ? F.slice(0, 3).join('\n') + '\n\n' + t : t; }
  function groups(kind, rows, q) { return rows.length ? [statsTable(kind, rows, q), table(kind, rows, q)] : [table(kind, rows, q)]; }

  /* ---------- 표 HTML(길잡이·입력폼 답 guide.js 가 씀 — 내 비서 답은 answer-render.js tblH 가 같은 규칙으로) ----------
     칸 글의 줄바꿈(\n) = 아래 작은 줄 · fold = 펼쳐 둘 줄 수(나머지는 [다른 기간 보기] 단추로 펼침, 자바스크립트 없이 체크 상자) · pick = 기간 고르기 단추(data-qv) */
  let FID = 0;
  const cellH = (c, e) => { const p = String(c == null ? '' : c).split('\n'); return e(p[0]) + p.slice(1).map(x => `<small class="tl-sub">${e(x)}</small>`).join(''); };
  function foldHtml(g, e, o) {
    o = o || {}; if (!g || !Array.isArray(g.rows) || !g.rows.length) return '';
    const f = g.fold > 0 && g.fold < g.rows.length ? g.fold : 0, id = 'tlf' + (++FID) + Math.random().toString(36).slice(2, 6);
    const tb = `<table class="${o.tcls || 'hy-t hy-t2'}">${g.cap ? `<caption>${e(g.cap)}</caption>` : ''}<thead><tr>${g.head.map(h => `<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${g.rows.map((r, k) => `<tr${f && k >= f ? ' class="tl-fr"' : ''}>${r.map((x, i) => i ? `<td>${cellH(x, e)}</td>` : `<th scope="row">${root.JDJ_PLINK && o.href ? root.JDJ_PLINK.nameCell(g, k, cellH(x, e), e, o.href) : cellH(x, e)}</th>`).join('')}</tr>`).join('')}</tbody></table>`;
    const btn = f ? `<label class="tl-fold-btn" for="${id}"><span class="o">${e(g.foldLabel || '다른 기간 보기')} ▾</span><span class="c">접기 ▴</span></label>` : '';
    const pick = g.pick && Array.isArray(g.pick.opts) && g.pick.opts.length ? `<div class="tl-pick"><p>${e(g.pick.t)}</p><div class="ac">${g.pick.opts.map(x => `<button type="button" data-qv="${e(x[0])}" data-track="asst_period_pick">${e(x[1])}</button>`).join('')}</div></div>` : '';
    return (f ? `<div class="tl-fold"><input type="checkbox" class="tl-fold-ck" id="${id}" aria-label="${e(g.foldLabel || '다른 기간 보기')}">` : '<div>') + `<div class="${o.wcls || 'hy-tw hy-tw-x'}" tabindex="0" role="region" aria-label="${e(g.cap || '표')}">${tb}</div>${btn}</div>${g.note ? `<p class="${o.ncls || 'hy-m hy-tnote'}">${e(g.note)}</p>` : ''}${pick}`;
  }
  /* 접기·작은 줄·기간 단추 글 모양(두 화면 공용 — answer-render.js CSS 에도 같은 규칙) */
  const FOLD_CSS = '.hy-tgo{color:var(--brand-strong,#096F55);font-weight:800;text-decoration:underline;text-underline-offset:3px;display:inline-block;min-width:44px;padding:11px 0;word-break:keep-all}.hy-tgo:focus-visible{outline:2px solid var(--brand,#087F60);outline-offset:2px}.hy-area{display:inline-block;padding:11px 0;font-size:12.5px;color:var(--text-sub,#4A5E63);text-decoration:underline;text-underline-offset:3px;white-space:nowrap}'
    + '.tl-sub{display:block;font-size:12px;font-weight:500;color:var(--text-sub,#4A5E63);white-space:nowrap;margin-top:1px}'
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
    if (q.name) p.push('n=' + encodeURIComponent(String(q.name).slice(0, 40)) + (q.exact ? '&x=1' : ''));   // x = 그 이름과 똑같은 단지만('○○'가 '○○2차'까지 끌어오지 않게)
    if (/^(산\s*)?\d+(-\d+)?$/.test(String(q.j || '')) && q.dong && !EMD.test(d1(q.dong))) p.push('j=' + encodeURIComponent(q.j));   // 지번이 공개된 건물 한 곳의 거래만(가린 지번, 리를 모르는 읍·면의 지번은 넣지 않음)
    { const aq = areaQ(q.amin, q.amax); if (aq) p.push(aq); }
    if (ymd(q.from)) p.push('from=' + ymd(q.from));
    if (ymd(q.to)) p.push('to=' + ymd(q.to));
    return 'trades/?' + p.join('&');
  }
  const HREF_RE = /^trades\/\?k=[a-z]{3,8}&g=\d{5}(&gu=[^"<>&\s]+)?(&d=[^"<>&\s]+)?(&n=[^"<>&\s]+(&x=1)?)?(&j=[^"<>&\s]+)?(&a=\d{0,6}(\.\d{1,4})?-\d{0,6}(\.\d{1,4})?(&ae=(l|u|lu))?)?(&from=\d{8})?(&to=\d{8})?$/;

  /** 내 비서 답 표 한 묶음(assistant-hybrid tradeTablesH 가 그대로 그림): 최근 3건 + 중간값·건수·실제 계약일 + [최근 거래 더 보기] */
  /** 거래 한 줄 → 그 부동산 상세 화면(대표 12/26 09:38 '표의 이름·거래를 누르면 그 매물 페이지로'):
      아파트·오피스텔·빌라(지번 공개) → 내 집 화면(단지·건물 상세 — 지도 카드와 같은 거래 목록·그래프), 구분상가(지번 공개) → 개별 부동산 화면(주소는 이 탭 안에만 — paddr),
      지번이 가려진 단독·통건물·공장·토지와 전월세 동 줄 → 그 동의 거래 목록 */
  const RENT_OF = Object.fromEntries(Object.keys(KINDS).filter(k => KINDS[k].of && KINDS[k].ub).map(k => [k, KINDS[k].of]));   // 지번이 공개되는 전월세(단독은 정부가 지번을 가림)
  function rowLink(kind, r, q) {
    const g = String((q && q.g) || ''), k0 = RENT_OF[kind] || kind, j = String(r.jibun || ''), open = j && !/\*/.test(j), enc = encodeURIComponent;
    if (!/^\d{5}$/.test(g) || !r) return { href: '' };
    if ((r.ri === '' || EMD.test(d1(r.dong))) && (open || r.name)) return { href: '', why: '어느 리인지 확인 안 됨', area: RENT_OF[kind] ? undefined : href(kind, { g, gu: q && q.gu, dong: r.dong }) };   // 같은 읍·면의 다른 리에 같은 지번·이름이 있을 수 있어 건물로 잇지 않음
    /* 전월세 거래는 그 건물의 전월세 상세로(매매 화면이 아님). 지번을 모르면 이름이 같아도 잇지 않음(대표 1/2) */
    if (RENT_OF[kind]) return open && r.dong && (r.name || k0 !== 'apt') ? { href: `jeonse/?k=${{ apt: 'a', offi: 'o', villa: 'v' }[k0]}&g=${g}&d=${enc((k0 === 'apt' ? [g] : []).concat([r.dong, j, r.name || '']).join('|'))}` } : { href: '', why: '지번 비공개' };
    if (k0 === 'apt' && open && r.name) return { href: `mine/?d=${enc([g, r.dong, j, r.name].join('|'))}` };
    if (k0 === 'offi' && r.dong && open) return { href: `mine/?t=o&og=${g}&ob=${enc(r.dong + '|' + j)}` };
    if (k0 === 'villa' && open && r.dong) return { href: `mine/?t=v&vg=${g}&vb=${enc([r.dong, j, r.name || ''].join('|'))}` };
    if (/^(comm|house|bldg|indu|land)$/.test(kind) && open && r.dong && q && q.gu) return { href: 'parcel/', paddr: `${q.gu} ${r.dong} ${j}` };
    const tk = RENT_OF[kind] ? '' : kind; if (!tk || !r.dong) return { href: '' };
    if (tk === 'presale' && r.name) return { href: href(tk, { g, gu: q && q.gu, dong: r.dong, name: r.name }) };
    return { href: '', why: open ? '시·군·구 확인 중' : '지번 비공개', area: href(tk, { g, gu: q && q.gu, dong: r.dong }) };   // 물건을 특정할 수 없는 거래 — 이름은 잇지 않고 동네 거래만 따로(대표 1/2)
  }
  function table(kind, rows, q) {
    q = Object.assign({}, q || {});
    /* 기간: 말한 기간이 없으면 가장 최근 계약일부터 1년(중간값이 오래된 거래로 흐려지지 않게) — 화면에는 실제 첫·마지막 계약일을 적음 */
    if (ymd(q.last) && ymd(q.to) && ymd(q.last) < periodFrom(ymd(q.to), 3)) q.to = ymd(q.last);   // 마지막 거래가 오래된 곳의 '최근 계약' 목록은 그 마지막 거래 무렵(참고 — 기간별 건수는 위 표가 자료의 끝까지 셈)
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
      hrefs: RL.map(x => x.href), whys: RL.map(x => x.why || ''), areas: RL.map(x => x.area || ''), paddrs: RL.map(x => x.paddr || ''),
      href: rows.length > LATEST && h ? h : '', label: `최근 거래 더 보기 (${rows.length.toLocaleString('ko-KR')}건)`, sum: s };
  }

  const shareIn = (kind, field) => !!(SHARE_UNIT[kind] || {})[field];   // 이 칸의 면적당 값에 지분 거래를 넣는지
  const API = { factFirst, riFill, refCap, refUse, refTable, dongAsk, ALL_LOST, loadSrc, loadAll, missYears, missSay, rangeOf, rangeTables, pyBand, tagBands, aptArea, m2Txt, areaQ, areaIn, recent3, rowLink, SHARE_UNIT, shareIn, fewSay, loadTx, loadRows, loadIdx, dongHit, dongPlan, dongIs, rowDong, dongSay, dongName, riMap, riFind, silvLast, dataEnd, periodEnd, allEnd, primeEnds, endNow, lastOfMonth, txUrl, txPath, txRow, txSay, gunzipJson, TXC, REC, setRecent, preRecent, recentOf, tradesWithRecent, pendSay, supTxt, SUP, setSupply, loadSupply, preSupply, supOf, pyeong, PYEONG_SAY, SUP_SRC, PY, LATEST, PERIODS, pLabel, periodFrom, monthsOf, statsTable, groups, foldHtml, FOLD_CSS, KINDS, BASIS_SAY, unit, py, won, dateKo, dateLong, areaTxt, med, rowsOf, filter, summary, head, cells, href, HREF_RE, table };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_TLIST = API;
})(typeof window !== 'undefined' ? window : globalThis);
