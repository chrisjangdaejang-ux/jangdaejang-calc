/* 내 비서 도구 redev_pick — 지역·예산으로 재개발·재건축 구역 순위(대표 12/17 14:20 '광주에서 3억원으로 투자할 수 있는 재개발 매물 추천'에
   집예보는 '근거 없어요', 일반 AI 는 1·2·3순위 구역·매물·총투자금·의견까지 줌)
   집예보 자료만으로: ① 구역 목록(data/redev/zone/index.json — 전국 3천여 곳, 단계) ② 구역 상세(redev/zone/{id} — 계획 세대수·최근 고시)
   ③ 구역이 있는 동의 빌라(연립·다세대) 매매 실거래(data/villa/h/{구}.json, 보조 data/villa/{구}.json — 진입 가격 어림, 구역 안 물건만은 아님)
   ④ 같은 구 10년 이내 신축 아파트 전용 84㎡대 실거래 중간값(시·도 단지 파일 — 완공 뒤 비교 기준).
   순위: 예산 안(동네 빌라 실거래 중간값 ≤ 예산) 먼저 → 단계(관리처분~착공이 사업 확실성 높음) → 세대수. 예측 아님 — 근거를 줄마다 밝혀요. */
(function (root) {
  'use strict';
  const req = p => { try { return typeof require === 'function' ? require(p) : null; } catch (e) { return null; } };
  const SIDO = [['서울', /서울/], ['부산', /부산/], ['대구', /대구/], ['인천', /인천/], ['광주', /광주/], ['대전', /대전/], ['울산', /울산/], ['세종', /세종/], ['경기', /경기/], ['강원', /강원/],
    ['충북', /(충북|충청북)/], ['충남', /(충남|충청남)/], ['전북', /(전북|전라북)/], ['전남', /(전남|전라남)/], ['경북', /(경북|경상북)/], ['경남', /(경남|경상남)/], ['제주', /제주/]];
  const MAIN = { rd: 1, rb: 1, ct: 1, re: 1, pr: 1, dd: 1 };
  const STW = lv => lv >= 8 && lv <= 10 ? 1 : lv === 7 ? 0.85 : lv >= 5 ? 0.6 : lv >= 3 ? 0.35 : 0.2;
  const won = v => { v = Math.round(+v || 0); const e = Math.floor(v / 10000), r = v % 10000; return e ? `${e}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''} 원` : `${v.toLocaleString('ko-KR')}만 원`; };
  const eok = v => (Math.round((+v || 0) / 1000) / 10).toString().replace(/\.0$/, '') + '억';
  const med = a => { const v = a.slice().sort((x, y) => x - y), n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : Math.round((v[n / 2 - 1] + v[n / 2]) / 2)) : 0; };
  const sidoOk = (zs, key) => { const R = (SIDO.find(x => x[0] === key) || [])[1]; return R ? R.test(zs) && !(key === '광주' && /전남|전라남/.test(zs)) : false; };

  /** 지역 글 → { key 시·도 낱말, gu 시·군·구 낱말들 } */
  function placeOf(t) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    const key = (SIDO.find(x => x[1].test(t)) || [])[0] || '';
    const gu = t.split(' ').filter(w => /^[가-힣]{1,6}(시|군|구)$/.test(w) && !/^(서울|부산|대구|인천|광주|대전|울산|세종)(특별|광역|특별자치)?시$/.test(w) && !SIDO.some(x => x[0] === w));   // '대구 수성구'의 '대구'는 시·도(구 이름 아님)
    return key || gu.length ? { key, gu, label: [key, gu.join(' ')].filter(Boolean).join(' ') } : null;
  }
  /** 구역 이름 → 동 이름 후보('광천동'→광천동 · '계림4'→계림동 · '신가동'→신가동) */
  function dongCandidates(n) {
    return [...new Set(String(n || '').trim().split(/[·ㆍ・,\/]/).map(x => x.trim().replace(/\s*\d.*$/, '').replace(/(구역|지구)$/, '').trim()).filter(x => /^[가-힣]{1,8}$/.test(x)).map(x => /[동리]$/.test(x) ? x : x + '동'))];
  }
  function dongOf(n) { return dongCandidates(n)[0] || ''; }
  function tradeWindow(now = new Date()) {
    const t = new Date(now.getTime() + 9 * 3600000);
    const y = t.getUTCFullYear(), m = String(t.getUTCMonth() + 1).padStart(2, '0'), d = String(t.getUTCDate()).padStart(2, '0');
    return { from: String(y - 2) + m + '01', to: String(y) + m + d };
  }
  const dateKey = x => /^\d{8}$/.test(String(x)) ? String(x) : '';
  const positive = x => Number.isFinite(+x) && +x > 0 ? +x : null;
  const unitPrice = (p, a) => positive(p) && positive(a) ? Math.round(p * 3.305785 / a) : null;
  // 기간은 기준일 포함, 달력상 N개월 전 같은 날(월말 보정) 다음 날부터. 기준일이 그 달 말일이면 N개월 전 달 말일 다음 날 = 그 달 1일부터(trade-list.js periodFrom 과 같은 규칙).
  // 대표 12/24 22:17: 짧은 기간부터(최근 1개월 펼침 · 3개월·6개월·1년은 [다른 기간 보기])
  const STAT_PERIODS = [[1,'최근 1개월'],[3,'최근 3개월'],[6,'최근 6개월'],[12,'최근 1년']];
  function periodFrom(to, months) {
    if (!/^\d{8}$/.test(String(to))) return '';
    const s=String(to), y=+s.slice(0,4), m=+s.slice(4,6)-1, d=+s.slice(6);
    const start = new Date(Date.UTC(y,m-months,1)), last = new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
    const eom = new Date(Date.UTC(y,m+1,0)).getUTCDate() === d;
    start.setUTCDate((eom?last:Math.min(d,last))+1);
    return String(start.getUTCFullYear())+String(start.getUTCMonth()+1).padStart(2,'0')+String(start.getUTCDate()).padStart(2,'0');
  }
  // 일반 유형에서도 사용할 수 있는 동일 원칙: rows의 p(만원), date(YYYYMMDD), 면적 선택 함수.
  function periodStats(rows, to, areaOf = r=>r.land) {
    return STAT_PERIODS.map(([months,label])=>{
      const from=periodFrom(to,months);
      const contracts=(rows||[]).filter(r=>from && dateKey(r.date) && r.date>=from && r.date<=to && positive(r.p));
      const vals=contracts.map(r=>positive(areaOf(r)) ? r.p*3.305785/areaOf(r) : null).filter(x=>x!=null);
      return {months,label,from,to,n:contracts.length,unitN:vals.length,unitMedian:vals.length?Math.round(med(vals)):null,directN:contracts.filter(r=>r.direct===1).length};
    });
  }
  const statHead=['기간 (계약일)','공개 거래 건수','대지지분 3.3㎡당 중간값','단가 계산 가능'];
  function formatStat(st, partial) {
    return [st.label+'\n'+dateLabel(st.from)+'~'+dateLabel(st.to),(partial?'확인분 ':'')+st.n.toLocaleString('ko-KR')+'건',st.unitMedian==null?'미확인':won(st.unitMedian),st.unitN.toLocaleString('ko-KR')+'/'+st.n.toLocaleString('ko-KR')+'건'];
  }
  const dateLabel = d => String(d).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1.$2.$3');
  const rowKey = (date, price, area, floor) => [String(date), +price, +area, floor == null || floor === '' ? '' : String(+floor)].join('|');
  function tradeRows(v, h, candidates, range) {
    const b = v && Array.isArray(v.b) ? v.b : null;
    const ta = h && h.ta && typeof h.ta === 'object' && !Array.isArray(h.ta) ? h.ta : null;
    const available = new Set((b || []).map(x => x.d).concat(Object.keys(ta || {}).map(k => k.split('|')[0])));
    const dongs = [...new Set(candidates || [])].filter(d => available.has(d));
    const rows = [], land = new Map();
    const okDate = d => !!dateKey(d) && d >= range.from && d <= range.to;
    const add = (dong, lot, name, date, amount, area, floor, direct, share) => {
      const dt = dateKey(date), p = positive(amount), a = positive(area);
      if (!p || !okDate(dt)) return;
      rows.push({ dong, lot, name, date: dt, p, a, floor: floor == null || floor === '' ? null : floor, direct: direct === 0 || direct === '0' ? 0 : direct === 1 || direct === '1' ? 1 : null, land: positive(share) });
    };
    for (const x of b || []) {
      if (!dongs.includes(x.d)) continue;
      if (!Array.isArray(x.tr) || !x.tr.length) {
        if (!ta && x.n && x.dt && x.p) add(x.d, x.j, x.n, x.dt, x.p, x.a, x.f, null, x.l);
        continue;
      }
      const key = [x.d, x.j, x.n].join('|');
      for (const t of x.tr) {
        if (!Array.isArray(t)) continue;
        const [date, p, a, l, f] = t, k = key + '|' + rowKey(date, p, a, f), s = positive(l);
        if (!land.has(k)) land.set(k,s); else if (land.get(k)!==s) land.set(k,null);
        if (!ta) add(x.d, x.j, x.n, date, p, a, f, null, l);
      }
    }
    if (ta) {
      for (const [key, tr] of Object.entries(ta)) {
        const [dong, lot, ...ns] = key.split('|');
        if (!dongs.includes(dong) || !Array.isArray(tr)) continue;
        const counts = new Map();
        for(const x of tr) if(Array.isArray(x)){const k=rowKey(x[0],x[3],x[1],x[2]);counts.set(k,(counts.get(k)||0)+1)}
        for (const t of tr) {
          if (!Array.isArray(t)) continue;
          const [date, a, f, p, direct, contractLand] = t;
          // 원계약에 대지지분이 포함된 형식은 그 값만 쓴다. 기존 형식은 정확히 일치하는 보조 이력만 사용.
          const k=key+'|'+rowKey(date,p,a,f);
          const matched=counts.get(rowKey(date,p,a,f))===1;
          add(dong, lot, ns.join('|'), date, p, a, f, direct, t.length>=6 ? contractLand : matched ? land.get(k) : null);
        }
      }
    }
    rows.sort((a, b) => b.date.localeCompare(a.date) || a.dong.localeCompare(b.dong, 'ko') || a.name.localeCompare(b.name, 'ko') || b.p - a.p);
    const sourceTo = h && /^\d{6}$/.test(String(h.to)) ? String(h.to) : '';
    const sourceFrom = h && /^\d{6}$/.test(String(h.hm)) ? String(h.hm) : '';
    const recentFrom = h && /^\d{6}$/.test(String(h.recentFrom)) ? String(h.recentFrom) : '';
    const full = !!ta && !!sourceTo && !!sourceFrom && sourceFrom <= range.from.slice(0,6) && (!recentFrom || recentFrom <= range.from.slice(0,6)) && sourceTo >= range.to.slice(0,6) && dongs.length === (candidates || []).length;
    return { rows, dongs, full, hasSource: !!(ta || b), sourceTo, sourceFrom, recentFrom };
  }
  // 실제 대지지분을 기준으로 계산하고 평 표시는 이해를 돕는 환산값(계산은 원래 ㎡를 사용).
  const landLabel = a => positive(a) ? a+'㎡ (약 '+(a/3.305785).toLocaleString('ko-KR',{maximumFractionDigits:2,minimumFractionDigits:1})+'평)' : '미확인';
  function formatTrade(r) {
    const unit = unitPrice(r.p, r.a), landUnit = unitPrice(r.p, r.land);
    return [dateLabel(r.date), [r.name, r.dong, r.lot, r.floor == null ? '' : r.floor + '층'].filter(Boolean).join(' · '), landLabel(r.land), won(r.p), landUnit == null ? '미확인' : won(landUnit), r.a ? r.a + '㎡' : '미확인', unit == null ? '미확인' : won(unit), r.direct === 1 ? '직거래' : r.direct === 0 ? '중개거래' : '미확인'];
  }
  const tradeHead = ['계약일', '건물·동·지번·층', '대지지분 (㎡·평)', '총 매매가', '대지지분 3.3㎡당 거래가', '전용면적 (참고)', '전용 3.3㎡당 (참고)', '거래 구분'];
  const tradeHref = (code, candidates, range) => /^\d{5}$/.test(String(code)) && candidates.length ? 'villa/trades/?g=' + code + '&d=' + encodeURIComponent(candidates.join(',')) + '&from=' + range.from + '&to=' + range.to : '';
  function tradeStatsTable(r,range) {
    const t=r.trades;
    const has=!!(t.hasSource && t.dongs.length);
    return {cap:r.name+' · 기간별 거래량·대지지분 3.3㎡당 가격',head:statHead,
      rows:has?periodStats(t.rows,range.to).map(x=>formatStat(x,!t.full)):[], fold:has?1:0, foldLabel:'다른 기간 보기(3개월·6개월·1년)',
      note:has?'공개 자료 수록 계약 기준(직거래 포함). 단가는 건물 등이 포함된 실제 총 매매가 ÷ 계약별 대지지분 × 3.305785의 중간값(토지만의 독립 거래가·감정가는 아님). 미확인 대지지분은 제외하므로 단가 표본 수와 거래 건수는 다를 수 있어요. 공개 자료가 추가·정정되면 건수도 달라져요.':'공개 거래 이력 또는 정확한 법정동을 확인하지 못했어요.'};
  }
  function tradeTable(r, range, short) {
    const t = r.trades, scope = t.dongs.join('·');
    const label = t.full ? '최근 공개 거래 전체 보기 (' + t.rows.length + '건)' : '확인 가능한 거래 더 보기 (' + t.rows.length + '건)';
    const note = (scope ? scope + ' 동네 빌라 매매' : '동네 빌라 매매') + ' · ' + dateLabel(range.from) + '~' + dateLabel(range.to) + ' · 구역명에서 찾은 동 전체이며 구역 내부 거래로 확인된 것은 아님. ' +
      (!t.hasSource ? '거래 자료를 불러오지 못했어요.' : !scope ? '정확한 법정동과 자료 매칭을 확인하지 못했어요.' : !t.full ? '공개 이력의 일부만 확인되거나 동 매칭이 불완전해요.' : t.rows.length ? '공개 자료상 확인된 계약 ' + t.rows.length + '건.' : '공개 자료상 이 기간에 확인된 계약 없음.') +
      ' 재개발은 확보하는 실제 대지지분과 총 매매가를 먼저 비교해요. 대지지분 3.3㎡당 거래가는 건물 등을 포함한 총 매매가를 대지지분으로 나눈 값이며 토지만의 독립 거래가·감정가는 아니에요. 전용면적 단가는 참고용이고 대지지분 미확인은 추정하지 않았어요.';
    const note1 = short ? (scope ? scope + ' 동네 빌라 매매' : '동네 빌라 매매') + ' · ' + dateLabel(range.from) + '~' + dateLabel(range.to) + ' · ' + (t.full ? (t.rows.length ? '공개 자료상 확인된 계약 ' + t.rows.length + '건.' : '공개 자료상 이 기간에 확인된 계약 없음.') : '공개 이력의 일부만 확인되거나 동 매칭이 불완전해요.') + ' 단가 기준은 첫 표 안내와 같아요.' : note;   // 같은 안내문은 첫 표에만(대표 12/28)
    return { cap: r.name + ' · 최근 매매 사례 ' + Math.min(5,t.rows.length) + '건', head: tradeHead, rows: t.rows.slice(0,5).map(formatTrade), note: note1, href: t.rows.length ? tradeHref(r.code, r.candidates, range) : '', label };
  }

  /* ── 재건축(아파트 단지) — 대표 12/28 16:36 '노원구에서 재건축 사업성이 제일 좋은 아파트는?'에 단지마다 '동네 빌라 매매·법정동 확인 못함' 안내가 5번 반복되던 것:
     재건축 구역(t 'rb')은 그 단지의 아파트 실거래(시세 파일 price/{구} — 내 집·지도와 같은 price-sheet bandRep 대표값)로 찾고,
     사업성 근거(단계·기존→계획 세대·평균 대지지분 어림·계획 용적률·대지지분 3.3㎡당 어림)를 한 표로. 없는 칸은 '자료 없음' */
  const PY = 400 / 121;
  const PSH = () => root.JDJ_PRICE || req('./price-sheet.js');
  const aptStrip = s => String(s || '').replace(/\s+/g, '').replace(/\((?:제)?(\d{1,2})(?:차|단지)?\)/g, '$1단지').replace(/\([^)]*\)/g, '').replace(/([가-힣])\d+동(?:[,~\-]\d*동?)+$|([가-힣])\d+동~\d+동$/, '$1$2').replace(/아파트/g, '').replace(/신시가지/g, '').replace(/(재건축|정비)(사업|구역)?$/, '').replace(/(\d+)(차|단지)$/, '$1').replace(/단지$/, '');
  const mansion = k => k.replace(/(맨션|맨숀)(?=\d*$)/, '');
  /** 구역 이름 → 단지 이름 열쇠들('월계동신아파트' → 월계동신·동신(같은 동만) · '월계시영(미륭,미성,삼호3)' → 미륭·미성·삼호3(같은 동만) · '상계주공5단지' → 상계주공5 · '목동10단지' ↔ '목동신시가지10') */
  function aptKeys(zn, dong) {
    const n = String(zn || ''), m = /^([^(]*)\(([^)]*)\)/.exec(n), inP = m ? m[2].split(/[,·ㆍ・\/]/).map(x => x.trim()).filter(Boolean) : [];
    /* 괄호 속이 단지·차수 번호뿐이면('가상한빛(1단지)'·'가상한빛(1,2단지)') 지우지 않고 이름에 붙여 그 번호의 단지만 */
    const nums = inP.length && inP.every(x => /^제?\d{1,2}\s*(차|단지)?$/.test(x)) ? inP.map(x => /\d+/.exec(x)[0]) : [], base = m ? m[1] + (nums.length ? nums.join(',') + '차' : '') : n, mem = nums.length ? [] : inP;
    const db = String(dong || '').replace(/동$/, ''), out = [];
    const add = (x, local) => { const k = aptStrip(x); if (!k) return; out.push({ k, local, mem: local, of: k }); if (db && k.indexOf(db) === 0 && k.length - db.length >= 2) out.push({ k: k.slice(db.length), local: true, of: k }); };
    /* '대우마리나1,2차 재건축'·'대우마리나1·2차' → 대우마리나1·대우마리나2(괄호 없는 차수 묶음) */
    const mm = /^(.*?[가-힣])(\d+)((?:\s*[,·ㆍ]\s*\d+)+)\s*차?/.exec(aptStrip(base).replace(/차(?=[,·ㆍ])/g, ''));
    if (mm) [mm[2]].concat(mm[3].split(/[,·ㆍ]/).map(x => x.trim()).filter(Boolean)).forEach(dg => add(mm[1] + dg, false)); else add(base, false);
    mem.forEach(x => add(x, true));
    return out;
  }
  /** 같은 동 안에서만 쓰는 느슨한 열쇠: 그대로 · 동 이름 앞뒤 뺌 · 앞 생활권 두 글자 뺌('가락상아1' → 상아1 · '개포우성7' → 우성7) · 맨션 뺌 */
  function looseKeys(k, dong, zone) {
    const db = String(dong || '').replace(/동$/, ''), v = new Set();
    [k, mansion(k)].forEach(x => { v.add(x); if (db && x.indexOf(db) === 0 && x.length - db.length >= 2) v.add(x.slice(db.length)); if (db && x.endsWith(db) && x.length - db.length >= 2) v.add(x.slice(0, -db.length));
      if (zone && x.length >= 4 && /^[가-힣]{2}[가-힣]/.test(x)) v.add(x.slice(2)); });   // 앞 생활권 두 글자 빼기는 구역 이름 쪽만(단지 이름 '개포우성1'을 '우성1'로 줄여 '대치우성1차'와 잇지 않게)
    return [...v].filter(x => x.length >= 2 && /[가-힣]/.test(x));
  }
  /** 공식 주소 글('월계동 436 일대'·'신정동 733-31 일대'·'재송동 1023번지 일원') → { dong 법정동, lots 지번들 }. 도로명 주소('해운대해변로 141, 관리사무소동 2층')에는 법정동·지번이 없음 */
  function addrOf(t) {
    t = String(t || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    const m = /(?:^|\s)([가-힣]{1,6}\d{0,2}(?:동|가))\s+((?:산\s*)?\d+(?:-\d+)?(?:번지)?(?:\s*[,·]\s*(?:산\s*)?\d+(?:-\d+)?(?:번지)?)*)(?!\s*(?:층|호|동|[\d-]))/.exec(t);
    if (m) return { dong: m[1], lots: m[2].split(/[,·]/).map(lotKey).filter(Boolean) };
    const d = /(?:로|길)\s*(?:\d+번?길\s*)?\d/.test(t) ? null : /(?:^|\s)([가-힣]{1,6}\d{0,2}(?:동|가))(?=\s|$)/.exec(t);
    return { dong: d ? d[1] : '', lots: [] };
  }
  const lotKey = v => { const m = /^(산)?0*(\d+)(?:-0*(\d+))?/.exec(String(v == null ? '' : v).replace(/\s+/g, '')); return m ? `${m[1] || ''}${m[2]}${m[3] ? '-' + m[3] : ''}` : ''; };
  const dongOfAddr = t => addrOf(t).dong;
  /** 같은 구 시세 파일 단지 행 중 구역과 '같은 단지로 확인된' 행만(engine #333 ChatGPT 12/28 — 다른 동·다른 단지 값을 붙이던 것):
      ① 공식 주소의 동을 알면 그 동 행만(다른 동으로 넓히지 않음) ② 이름이 맞고 지번도 같으면 확인 ③ 지번이 다르거나 모르면 이름이 똑같은 단지가 한 곳뿐일 때만 —
      지번이 다른데 인정하는 것은 이름에 단지·차수 번호가 있어 번호까지 같은 경우뿐(목동14단지 331 ↔ 329) ④ 동을 모르면 구 안에 똑같은 이름이 한 곳뿐일 때만.
      한 구역에 여러 단지는 구역 이름에 적힌 단지들(통합 구역)만. 하나라도 어느 단지인지 가릴 수 없으면 빈 목록(시세·순위 없음) */
  function aptMatch(units, code, dong, zn, lots) {
    const L = [].concat(lots || []).map(lotKey).filter(Boolean), U = (units || []).filter(u => Array.isArray(u) && String(u[0]) === String(code) && (!dong || u[1] === dong));
    const uKeys = u => { const b = aptStrip(u[2]), pm = /\(([^)]*)\)/.exec(String(u[2] || '')), p = pm ? aptStrip(pm[1]) : ''; return [b, mansion(b)].concat(p && /^[가-힣]+$/.test(p) ? [p + b, b + p] : []); };
    /* 이름 괄호 속 번호를 열쇠에 담지 못한 단지('장미(시영6)'·'현대(2-4차)')는 이름만으로는 어느 단지인지 몰라 지번까지 같아야 */
    const vague = u => { const pm = /\(([^)]*\d[^)]*)\)/.exec(String(u[2] || '').replace(/\s+/g, '')); return !!pm && !/^제?\d{1,2}(차|단지)?$/.test(pm[1]); };
    const lotOk = u => L.length > 0 && L.indexOf(lotKey(u[8])) >= 0, place = u => u[1] + '|' + lotKey(u[8]), noNum = k => k.replace(/\d+$/, '');
    const by = new Map(); aptKeys(zn, dong).forEach(k => { const id = k.of || k.k; if (!by.has(id)) by.set(id, []); by.get(id).push(k); });
    const out = new Set();
    for (const ks of by.values()) {
      const same = U.filter(u => { const x = uKeys(u); return ks.some(k => x.indexOf(k.k) >= 0 && (dong || (k.local ? k.mem && k.k.length >= 3 : k.k.length >= 4))) || (!dong && ks.some(k => k.mem && k.k.length >= 3 && x.some(y => mansion(y) === mansion(k.k)))); });
      let hit = same.filter(lotOk);
      if (!hit.length && L.length && dong) {   // 동·지번이 모두 같을 때만 느슨한 이름(동·생활권 이름 빼기, 괄호 번호 없는 이름)까지
        const zl = new Set(ks.reduce((o, k) => o.concat(looseKeys(k.k, dong, 1)), [])), plain = !ks.some(k => /\d/.test(k.k));
        hit = U.filter(u => lotOk(u) && uKeys(u).some(x => looseKeys(x, dong).concat(plain && /\(제?\d{1,2}(차|단지)?\)/.test(String(u[2]).replace(/\s+/g, '')) ? looseKeys(noNum(x), dong) : []).some(y => zl.has(y))));
        if (plain && new Set(hit.map(u => u[2])).size > 1) return []; }   // 번호 없는 구역 이름에 같은 지번 단지가 둘 이상
      if (!hit.length && same.length) {
        const c = same.filter(u => !vague(u) && (!L.length || uKeys(u).some(x => /\d/.test(x) && ks.some(k => k.k === x))));
        if (new Set(same.map(place)).size > 1) return [];   // 같은 이름이 두 곳 이상 — 어느 쪽인지 정하지 않음
        hit = c; }
      hit.forEach(u => out.add(u));
    }
    const rows = U.filter(u => out.has(u));
    return !dong && new Set(rows.map(u => u[1])).size > 1 ? [] : rows;
  }
  /** 매칭된 단지 행 → 대표 평형(최근 거래가 가장 많은 평형)의 bandRep 값 · 마지막 계약일 */
  function aptStats(rows, units) {
    const PS = PSH(), names = [...new Set(rows.map(u => u[2]))];
    let last = ''; rows.forEach(u => (Array.isArray(u[11]) ? u[11] : []).forEach(t => { const d = Array.isArray(t) ? String(t[0]) : ''; if (/^\d{8}$/.test(d) && d > last) last = d; }));
    const reps = PS && PS.bandRep ? rows.map(u => ({ u, r: PS.bandRep(u, units) })).filter(x => x.r && x.r.med > 0) : [];
    reps.sort((x, y) => (y.r.m === 3 && !y.r.few) - (x.r.m === 3 && !x.r.few) || y.r.n - x.r.n || (+y.u[5] || 0) - (+x.u[5] || 0));
    const t0 = reps[0];
    return { names, last, rep: t0 ? { apt: t0.u[2], dong: t0.u[1], band: t0.u[3], area: +t0.u[4], med: t0.r.med, ppy: t0.r.ppy, n: t0.r.n, from: t0.r.from, to: t0.r.to, lab: t0.r.lab, few: !!t0.r.few } : null };
  }
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const pctS = v => (Math.round(v * 10) / 10).toLocaleString('ko-KR') + '%';
  const pyS = m2 => (Math.round(m2 / PY * 10) / 10).toLocaleString('ko-KR') + '평';
  const NA = '자료 없음';
  function aptInfo(z, d, units) {
    const bz = (d && d.biz) || {}, num = k => bz[k] && +bz[k].v > 0 ? +bz[k].v : 0;
    const old = num('old_hh'), hh = num('hh'), area = num('area'), far = num('far');
    const ad = addrOf(d && d.addr && d.addr.v), dong = ad.dong;
    const rows = units && units.length ? aptMatch(units, z.g || '', dong, z.n, ad.lots) : [];
    const st = aptStats(rows, units || []);
    const land = old > 0 && area > 0 && area / old >= 8 && area / old <= 300 ? area / old : 0;   // 평균 대지지분 어림(구역 면적 ÷ 기존 세대 — 도로·공원 포함이라 실제 등기 대지지분과 달라요)
    const landUnit = land && st.rep ? Math.round(st.rep.med / (land / PY)) : 0;   // 대지지분 3.3㎡당(대표 평형 실거래 중간값 ÷ 평균 대지지분 평)
    return { dong: st.rep ? st.rep.dong : dong, old, hh, inc: old > 0 && hh > 0 ? hh / old - 1 : null, land, far: far >= 50 && far <= 1500 ? far : 0, apt: st, landUnit,
      areaAsOf: bz.area && bz.area.d || '', hhAsOf: bz.old_hh && bz.old_hh.d || '' };
  }
  const aptCell = r => { const x = r.apt && r.apt.apt.rep; return x ? `${x.apt} ${x.band} ${won(x.med)}(${x.lab} ${x.n}건${x.few ? '·적음' : ''})` : NA; };
  const hhCell = r => r.apt && r.apt.old && r.apt.hh ? `${r.apt.old.toLocaleString('ko-KR')}→${r.apt.hh.toLocaleString('ko-KR')}(${r.apt.inc >= 0 ? '+' : ''}${Math.round(r.apt.inc * 100)}%)` : r.hh ? `계획 ${r.hh.toLocaleString('ko-KR')}` : NA;

  /* ── 결론 = 표 1순위 확인(ChatGPT 12/28 — 표·첫 단추는 태릉우성인데 AI 글은 '1순위는 월계동신') ──
     AI 글에서 '어느 곳이 1순위'라고 단정한 문장만 찾아 도구의 순위(verdict.top)와 견줌. 단계·시세 같은 다른 기준의 '가장 ○○'과 부정·물음은 단정으로 보지 않음. 글을 새로 쓰지 않고 다시 쓰기 요청·문장 빼기에만 씀 */
  const RK_HARD = /(?<!\d)1순위|(?<!\d)1위(?![치험])|최우선|첫번째(?:후보|추천)|결론은/, RK_SOFT = /가장|제일|최고/, RK_TOPIC = /사업성|추천|유망|유리|좋[은아]|나은|나아|낫|우수/;
  const RK_OTHER = /(단계|속도|진행|세대|대지지분|용적률|시세|가격|금액|실거래|거래|투자금|분담금|저렴|싼|빠르|빠른|빨라|앞선)/, RK_BY = /(단계|속도|진행|세대수?|대지지분|용적률|시세|가격|금액|거래량?|분담금)(?:기준|만보면|만으로|로는|으로는|순위?|순으로|에서는?)/;
  const rkFlat = x => String(x || '').replace(/[\s*_`]+/g, '');
  const rkKey = x => rkFlat(x).replace(/\([^)]*\)/g, '').replace(/(재건축사업|재건축|아파트|단지|차)+$/, '');
  function rkMentions(flat, V) {   // [{ i, end, name }] — 겹치면 긴 이름
    const out = [];
    (V.names || []).forEach(al => { al.forEach((nm, j) => { const k = rkKey(nm); if (k.length < (j ? 3 : 2)) return;
      for (let i = flat.indexOf(k); i >= 0; i = flat.indexOf(k, i + 1)) { const nx = flat[i + k.length] || ''; if (/\d$/.test(k) && /\d/.test(nx)) continue; const tail = /^(\([^)]*\)|아파트|단지|차)*/.exec(flat.slice(i + k.length))[0]; out.push({ i, end: i + k.length + tail.length, name: al[0], len: k.length }); } }); });
    return out.sort((a, b) => a.i - b.i || b.len - a.len).filter((m, i, A) => !A.some(n => n !== m && n.len > m.len && n.i <= m.i && n.i + n.len >= m.i + m.len) && A.findIndex(n => n.i === m.i && n.name === m.name) === i); }
  const RK_UN = '[가-힣A-Za-z0-9]{2,14}?(?:아파트|단지|\\d차|시영|맨션|구역)', RK_GEN = /(한|인|는|은|된|할|이|그|저|각|두|세|어느|해당|재건축|재개발|비교|추천|대상|가능)(아파트|단지|구역)$/;
  /** 절 하나의 순위 단정 → { name } (단정이 아니면 null) */
  function rkClaim(clause, sent, V, prev) {
    const f = rkFlat(clause), all = rkFlat(sent); if (/[?？]$/.test(all)) return null;
    let m = RK_HARD.exec(f), hard = !!m;
    if (!m) { m = RK_SOFT.exec(f); if (m && !(RK_TOPIC.test(f) && (/사업성|추천/.test(f) || !RK_OTHER.test(f)))) m = null; }
    if (!m && !V.top) { m = /추천(?=해|드|합)/.exec(f); }
    if (!m) return null;
    if (hard && RK_BY.test(f) && !/사업성/.test(f)) return null;
    const at = m.index, end = at + m[0].length, after = f.slice(end);
    if (/(아니|않|못|어렵|없|려면|라면)/.test(after)) return null;
    if (!hard && /(하면|라면|려면|다면|목적|우선)/.test(f.slice(0, at)) && !/사업성/.test(f)) return null;   // '실거주라면 ○○이 가장 나아요' — 조건을 붙인 다른 기준
    const ms = rkMentions(f, V);
    const nx = ms.find(x => x.i >= end), link = nx ? f.slice(end, nx.i) : '';
    let name = nx && (hard ? /^(?:인|의)?(?:후보|단지|추천|곳|아파트|구역)*(?:은|는|이|가|로는|으로는|로|으로|[:：→—–\-(])*$/ : /^[가-힣]{0,14}[은는:：—–\-(]$/).test(link) ? nx.name : '';
    if (!name) { const b = ms.filter(x => x.i < at && !/^(보다|[을를](?:제치|제외|넘|앞지)|대신|다음|[과와](?:견|비교))/.test(f.slice(x.end))).pop(); if (b) name = b.name; }
    if (!name) {   // 결과에 없는 단지를 1순위라고 한 경우
      const u = new RegExp('^(?:인|의)?(?:후보|추천)?(?:은|는|[:：])?(' + RK_UN + ')').exec(after) || new RegExp('(' + RK_UN + ')(?:이|가|은|는)[^,]{0,12}$').exec(f.slice(0, at)); if (u && !RK_GEN.test(u[1]) && !rkMentions(u[1], V).length) name = u[1]; }
    if (!name && hard && prev && !/^(?:은|는|와|과|를|을)/.test(after)) { const p = rkMentions(rkFlat(prev), V), ns = [...new Set(p.map(x => x.name))]; if (ns.length === 1) name = ns[0]; }
    if (!name) return null;
    if (!hard && (V.over || []).indexOf(name) >= 0 && /(예산(?:을|이|은)?(?:넘|초과|밖)|참고)/.test(all) && !/추천/.test(f)) return null;   // '예산을 넘지만 참고로 점수가 가장 높은 곳은 …'
    return { name };
  }
  /** AI 글 전체 → 도구 순위와 다른 단정들 [{ s 문장, name, list 번호 목록이면 1 }] */
  function rankBad(text, V) {
    if (!V || !Array.isArray(V.names)) return []; const bad = [], lines = String(text || '').split('\n');
    const isTop = n => !!V.top && (n === V.top || rkKey(n) === rkKey(V.top)), startName = l => { const f = rkFlat(l), m = rkMentions(f, V)[0]; return m && m.i <= 6 ? m.name : ''; };
    lines.forEach((l, li) => {
      const cell = /^\s*\|\s*\**\s*1\s*(?:순위|위)?\s*\**\s*\|(.*)$/.exec(l), num = /^\s*(?:#+\s*)?[*_]*1[.)]\s*(.*)$/.exec(l);
      if (cell) { const n = startName(cell[1]); if (n && !isTop(n)) bad.push({ s: l, name: n, list: 1 }); return; }
      if (/^\s*\|/.test(l)) return;
      if (num) { const n = startName(num[1]), n2 = lines.slice(li + 1).some(x => { const y = /^\s*(?:#+\s*)?[*_]*2[.)]\s*(.*)$/.exec(x); return y && startName(y[1]); }); if (n && n2 && !isTop(n)) bad.push({ s: l, name: n, list: 1 }); }
      let prev = ''; l.split(/(?<=[.!?。])\s+/).forEach(sn => {
        for (const c of sn.split(/,\s*|(?<=(?:이고|이며|지만|는데|인데|하고))\s+/)) { const k = rkClaim(c, sn, V, prev); if (k && !isTop(k.name)) { bad.push({ s: sn, name: k.name }); break; } }
        prev = sn; }); });
    return bad; }
  /** 다시 쓰기 요청 글(빈 글이면 괜찮음). q = 사용자 질문 */
  function rankNote(text, V, q) {
    const bad = rankBad(text, V); if (!V || !Array.isArray(V.names)) return '';
    let nm = bad.length ? bad[0].name : '';
    if (!nm && V.top) {   // 첫 문단이 1순위는 말하지 않고 다른 후보만 앞세움(그 후보를 물은 질문·다른 기준 답은 제외)
      const p0 = String(text || '').split(/\n\s*\n/).find(p => p.trim() && !/^\s*\|/.test(p)) || '', f = rkFlat(p0), ms = rkMentions(f, V), asked = rkMentions(rkFlat(q), V).map(x => x.name);
      if (ms.length && !ms.some(x => x.name === V.top) && !asked.length && !RK_OTHER.test(f)) nm = ms[0].name; }
    return nm ? `순위 확인: 이 글은 '${nm}'을(를) 1순위로 말하지만 redev_pick 결과는 — ${V.say}. 표·단추와 같은 결론으로 다시 쓰세요. 단계·가격 같은 다른 기준으로 말한 것이면 그 기준을 밝히세요` : ''; }
  /** 다시 써도 다르면 그 단정만 뺌(번호 목록은 번호만) */
  function rankStrip(text, V) {
    let t = String(text || ''); const bad = rankBad(t, V); if (!bad.length) return t;
    let L = t.split('\n');
    bad.forEach(b => { const i = L.findIndex(l => l === b.s || (!b.list && l.indexOf(b.s) >= 0)); if (i < 0) return;
      if (b.list && /^\s*\|/.test(b.s)) { let a = i, z = i; while (a > 0 && /^\s*\|/.test(L[a - 1])) a--; while (z + 1 < L.length && /^\s*\|/.test(L[z + 1])) z++; L.splice(a, z - a + 1); }
      else if (b.list) { for (let j = i; j < L.length; j++) L[j] = L[j].replace(/^(\s*(?:#+\s*)?[*_]*)\d+[.)]\s*/, (m, p) => (/^#/.test(p.trim()) ? p : p.replace(/^(\s*)/, '$1- '))); }
      else L[i] = L[i].replace(b.s, '').replace(/[ \t]{2,}/g, ' '); });
    t = L.join('\n').replace(/^\s*(?:[-*•]|\*\*\s*\*\*)\s*$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
    const line = V.top ? '순위와 근거는 아래 비교표를 기준으로 봐 주세요.' : '비교에 필요한 자료가 부족해 순위는 정하지 않았어요. 아래 표에서 확인된 값만 비교해 주세요.';
    return t ? line + '\n\n' + t : line; }

  async function run(a, E) {
    a = a || {}; E = E || {};
    const aux = p => Promise.resolve().then(() => E.loadAux ? E.loadAux(p) : null).catch(() => null);
    const J = await aux('redev/zone/index');
    if (!J || !Array.isArray(J.z)) return { ok: false, why: 'nodata' };
    const pl = placeOf(a.region);
    if (!pl) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(시·도나 시·군·구)의 재개발·재건축 구역을 볼까요?' } };
    const budget = +a.budget > 0 ? +a.budget : 0;
    const kind = a.kind === 'rb' ? 'rb' : a.kind === 'rd' ? 'rd' : '';
    const inPlace = z => (!pl.key || sidoOk(String(z.sido || ''), pl.key)) && (!pl.gu.length || pl.gu.every(g => String(z.gn || '').indexOf(g) >= 0 || String(z.gn || '').indexOf(g.replace(/(시|군|구)$/, '')) === 0));
    let zs = J.z.filter(z => z && inPlace(z) && +z.lv < 11 && (!kind || z.t === kind || (kind === 'rd' && /^(rd|ct|re|pr|dd)$/.test(z.t))));   // 재건축(rb) = 아파트 단지 재건축만 — 단독주택 재건축(dd, 예 '월계동(재해관리구역)')은 빌라·단독 쪽(대표 12/28 16:36)
    const main = zs.filter(z => MAIN[z.t]); if (main.length >= 3) zs = main;
    if (!zs.length) return { ok: false, why: 'nomatch', value: { head: `${pl.label}에서 진행 중인 재개발·재건축 구역을 목록에서 찾지 못했어요`, next: '시·도 전체나 이웃 구로 다시 볼 수 있어요.' } };
    zs.sort((x, y) => STW(+y.lv) - STW(+x.lv) || (+y.gosi || 0) - (+x.gosi || 0));
    const top = zs.slice(0, kind === 'rb' ? 30 : 14);   // 아파트 재건축은 단계가 늦어도 사업성 비교 대상이라 더 넓게(상세 파일은 작음)
    /* 상세(세대수·최근 고시) */
    const det = await Promise.all(top.map(z => aux('redev/zone/' + z.id)));
    /* 구 코드: 시·군·구 목록에서 구 이름(+시·도)으로 */
    const ix = E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null), sgg = ix && ix.sgg ? ix.sgg : {};
    const codeOf = z => { if (/^\d{5}$/.test(String(z.g || ''))) return z.g; const hit = Object.keys(sgg).find(c => sgg[c] && sgg[c].name === z.gn && (sidoOk(String(sgg[c].sido || ''), pl.key || (SIDO.find(x => x[1].test(String(z.sido || ''))) || [])[0]) || String(sgg[c].sido || '').indexOf(String(z.sido || '').slice(0, 2)) >= 0)); return hit || ''; };
    const codes = [...new Set(top.map(codeOf).filter(Boolean))], isRb = z => z.t === 'rb';
    const vcodes = [...new Set(top.filter(z => !isRb(z)).map(codeOf).filter(Boolean))], acodes = [...new Set(top.filter(isRb).map(codeOf).filter(Boolean))];
    const vil = {}, hist = {}, aptU = {};
    await Promise.all(vcodes.map(async c => { [vil[c], hist[c]] = await Promise.all([aux('villa/' + c), aux('villa/h/' + c)]); }).concat(acodes.map(async c => {
      let u = null; try { u = E.loadUnits ? await E.loadUnits(c) : null; } catch (e) { u = null; }
      if (!Array.isArray(u) || !u.length) { const j = await aux('price/' + c); u = j && Array.isArray(j.units) ? j.units : []; }
      aptU[c] = u; })));
    /* 같은 구 10년 이내 신축 전용 84㎡대 실거래 중간값 */
    const M = E.M || root.JDJ_MINE || req('./mine-core.js');
    const newBy = {};
    if (M && E.loadSido && codes.length) {
      const sid = (ix && ix.sido || []).find(s => codes.some(c => sgg[c] && sgg[c].sido === s.name));
      let units = null; try { units = sid ? await E.loadSido(sid.id) : null; } catch (e) { units = null; }
      const Y = new Date().getFullYear(), acc = {};
      (units || []).forEach(u => { if (!u || codes.indexOf(u[0]) < 0 || !(u[4] >= 75 && u[4] <= 90)) return; const x = u[9] && typeof u[9] === 'object' ? u[9] : {}; if (!(+x.by >= Y - 10)) return;
        const s = u[6] || [], cnt = M.counts ? M.counts(u[7]) : []; let li = -1; for (let i = s.length - 1; i >= Math.max(0, s.length - 12); i--) if ((cnt[i] || 0) > 0 && s[i] > 0) { li = i; break; }
        if (li < 0) return; const p = M.toPrice(s[li], u[4]); if (p > 0) (acc[u[0]] = acc[u[0]] || []).push(p); });
      Object.keys(acc).forEach(c => { if (acc[c].length >= 2) newBy[c] = { med: med(acc[c]), n: acc[c].length }; });
    }
    const range = tradeWindow(E.now instanceof Date ? E.now : new Date());
    const rows = top.map((z, i) => {
      const d = det[i] || {}, hh = d.biz && d.biz.hh && +d.biz.hh.v || 0, c = codeOf(z), rb = isRb(z), ad = dongOfAddr(d.addr && d.addr.v), nc = dongCandidates(z.n), candidates = rb ? [] : ad && nc.indexOf(ad) < 0 ? [ad] : nc;   // 동은 구역 공식 주소가 있으면 그 동(이름으로 추측한 동과 다르면 주소 우선 — engine #333 '상계주공동' 류)
      const trades = rb ? { rows: [], dongs: [], full: false, hasSource: false } : tradeRows(vil[c], hist[c], candidates, range), apt = rb ? aptInfo(Object.assign({}, z, { g: c }), d, aptU[c] || []) : null, dong = rb ? apt.dong : trades.dongs.join('·');
      const g0 = (Array.isArray(d.gosi) ? d.gosi : [])[0] || null;
      const ps = trades.rows.map(x => x.p), ar = apt && apt.apt.rep;
      const entry = ar ? { med: ar.med, lo: ar.med, hi: ar.med, n: ar.n, partial: false, apt: 1 } : ps.length ? { med: med(ps), lo: ps.reduce((a,b)=>Math.min(a,b)), hi: ps.reduce((a,b)=>Math.max(a,b)), n: ps.length, partial: !trades.full } : null;
      const fit = budget && entry && (ar || trades.full) ? entry.med <= budget : null;
      return { id: z.id, name: z.n, gu: z.gn || '', sido: z.sido, type: (J.types || {})[z.t] || '', lv: +z.lv, stage: z.sn || ((J.stages || {})[z.lv] || ''), hh, gosi: g0 ? { d: g0.d, t: g0.kn || g0.t } : null,
        dong, code: c, candidates, trades, entry, fit, rb, apt, newApt: c && newBy[c] ? newBy[c] : null, href: `villa/z/${encodeURIComponent(z.id)}/` };
    });
    /* 재건축 순위 = 예산 → 사업 단계(확실성) + 늘어나는 세대 비율(일반분양 몫) + 평균 대지지분 — 근거가 없는 칸은 낮게(지어내지 않음) */
    rows.forEach(r => { r.sc = (r.fit === true ? 2 : r.fit === false ? 0 : 1) + STW(r.lv) + (r.rb ? (r.apt.inc == null ? 0.1 : clamp01(r.apt.inc / 0.8) * 0.5) + (r.apt.land ? clamp01((r.apt.land - 20) / 60) * 0.3 : 0.05) + (r.apt.apt.rep ? 0.3 : 0) : Math.min(1, r.hh / 4000) * 0.5); });
    rows.sort((x, y) => y.sc - x.sc || y.hh - x.hh);
    /* 아파트 재건축만 볼 때(engine #333 ChatGPT 12/28 — 구조적 사업성과 진행 속도 구분 · 비교 불가 후보를 순위에 억지로 넣지 않음):
       ① 예산 안 ② 같은 조건으로 비교 가능한 곳(단지 실거래·기존/계획 세대·구역 면적이 모두 있는 곳) ③ 구조적 사업성 점수(늘어나는 세대 비율 + 평균 대지지분) ④ 사업 단계 */
    const rbOnly = rows.length && rows.every(r => r.rb);
    rows.forEach(r => { if (!r.rb) return; r.cmp = !!(r.apt.apt.rep && r.apt.inc != null && r.apt.land); r.biz = r.cmp ? Math.round((clamp01(r.apt.inc / 0.8) * 0.6 + clamp01((r.apt.land - 20) / 60) * 0.4) * 100) : null; });
    /* 예산을 말했으면 순위는 예산 안에서 비교 가능한 곳끼리만 — 예산을 넘는 곳은 '참고'로 뒤에(ChatGPT 12/28 — 6억 질문에 1순위가 8억 9,900만 원 단지) */
    rows.forEach(r => { r.ranked = r.rb ? r.cmp && (!budget || r.fit === true) : !budget || r.fit === true; });
    if (budget && !rbOnly) rows.sort((x, y) => y.ranked - x.ranked || (x.fit === false) - (y.fit === false) || y.sc - x.sc || y.hh - x.hh);
    const rbCmp = (x, y) => (x.fit === false) - (y.fit === false) || y.ranked - x.ranked || (y.fit === true) - (x.fit === true) || y.cmp - x.cmp || (y.biz || 0) - (x.biz || 0) || STW(y.lv) - STW(x.lv) || y.hh - x.hh;
    if (rbOnly) rows.sort(rbCmp);
    const pick = rows.slice(0, Math.max(3, Math.min(6, +a.n || 5)));
    if (pick.every(r => r.rb)) pick.sort(rbCmp);   // 재개발과 섞어 찾았어도 재건축만 남으면 표의 사업성 점수 순서와 순위 번호가 같게
    /* 결론·표·단추가 함께 쓰는 순위 한 곳(verdict): 화면(assistant-v2)이 AI 글의 1순위가 이 top 과 같은지 확인. top 이 없으면 순위를 정하지 못한 것 */
    pick.filter(r => r.ranked).forEach((r, i) => { r.no = i + 1; });
    const lead = pick.find(r => r.no === 1) || null, nIn = rows.filter(r => r.ranked).length;
    const tagOf = r => r.no ? `${r.no}.` : budget && r.fit === false ? '-(참고 · 예산 넘음)' : r.rb && !r.cmp ? '-(비교 자료 부족)' : '-(예산 안인지 확인 못 함)';
    const aliasOf = r => [...new Set([r.name].concat(r.rb && r.apt.apt.names || []))];
    const verdict = { top: lead ? lead.name : null, ranked: pick.filter(r => r.no).map(r => r.name), of: nIn, over: rows.filter(r => budget && r.fit === false).map(r => r.name), names: rows.map(aliasOf),
      say: lead ? `1순위는 ${lead.name}${nIn === 1 ? ' — 다만 같은 조건으로 비교할 수 있는 곳이 이 한 곳뿐이라 다른 곳과 견준 순위는 아니에요' : ''}. 결론·표·단추의 1순위를 모두 이 단지로 쓰세요`
        : `순위를 확정할 수 없어요(${budget ? '예산 안에서 비교 자료가 모두 있는 곳이 없음' : '비교 자료가 모두 있는 곳이 없음'}) — 1순위·추천을 정하지 말고 무엇이 부족한지 말하세요${budget ? '. 예산을 넘는 곳은 "참고"라고 밝히고 따로 말하세요' : ''}` };
    const why = r => [r.stage ? `${r.stage}${r.gosi ? `(최근 고시 ${String(r.gosi.d).slice(0, 7).replace('-', '.')})` : ''}` : '', r.hh ? `계획 ${r.hh.toLocaleString('ko-KR')}세대` : '',
      r.rb ? (r.apt.apt.rep ? `아파트 실거래 ${r.apt.apt.rep.apt} ${r.apt.apt.rep.band} 중간 ${won(r.apt.apt.rep.med)}(${r.apt.apt.rep.lab} ${r.apt.apt.rep.n}건)` : '아파트 실거래 자료 없음') :
      r.entry ? `${r.dong} 동네 빌라 실거래(매매) ${r.entry.lo === r.entry.hi ? won(r.entry.lo) : won(r.entry.lo) + '~' + won(r.entry.hi)}(중간 ${won(r.entry.med)}, ${r.entry.partial ? '일부 확인 ' : ''}${r.entry.n}건)` : r.trades.hasSource && r.trades.full ? `${r.dong} 동네 빌라 공개 거래 확인 0건` : '동네 빌라 실거래 자료 없음',
      r.newApt ? `${r.gu} 10년 이내 신축 84㎡ 중간 ${eok(r.newApt.med)}` : '', budget && r.fit === true ? '예산 안' : budget && r.fit === false ? '예산 넘음' : ''].filter(Boolean).join(' · ');
    const inB = budget ? rows.filter(r => r.fit === true).length : 0;
    /* 아파트 재건축만 고른 답(kind rb 또는 고른 곳이 모두 재건축 단지) — 빌라 거래 표·안내문 없이 단지 비교표 하나 */
    if (pick.every(r => r.rb)) {
      const whyA = r => { const A = r.apt, x = A.apt.rep;
        return [r.stage ? `${r.stage}${r.gosi ? `(최근 고시 ${String(r.gosi.d).slice(0, 7).replace('-', '.')})` : ''}` : '', A.old && A.hh ? `기존 ${A.old.toLocaleString('ko-KR')}→계획 ${A.hh.toLocaleString('ko-KR')}세대(${A.inc >= 0 ? '+' : ''}${Math.round(A.inc * 100)}%)` : r.hh ? `계획 ${r.hh.toLocaleString('ko-KR')}세대` : '',
          A.land ? `평균 대지지분 어림 ${pyS(A.land)}` : '', A.far ? `계획 용적률 ${pctS(A.far)}` : '',
          x ? `아파트 실거래 ${x.apt} ${x.band} 중간 ${won(x.med)}(${x.lab} ${x.n}건)` : '아파트 실거래 자료 없음', x && x.ppy ? `전용 3.3㎡당 ${won(x.ppy)}` : '', A.landUnit ? `대지지분 3.3㎡당 어림 ${won(A.landUnit)}` : '',
          budget && r.fit === true ? '예산 안' : budget && r.fit === false ? '예산 넘음' : ''].filter(Boolean).join(' · '); };
      const reps = pick.map(r => r.apt.apt.rep).filter(Boolean), lastD = pick.map(r => r.apt.apt.last).filter(Boolean).sort().pop() || '';
      const froms = [...new Set(reps.map(x => x.from))].sort(), tos = [...new Set(reps.map(x => x.to))].sort();
      const tradeAsOf = reps.length ? `아파트 실거래 계약일 ${dateLabel(froms[0])}~${dateLabel(tos[tos.length - 1])}(구 공개 자료 마지막 계약일 기준 최근 3개월 — 거래가 적은 평형은 1년)` : '';
      const noApt = pick.filter(r => !r.apt.apt.rep).map(r => r.name);
      const fmtD = v => { v = String(v || '').replace(/-/g, ''); return /^\d{8}$/.test(v) ? v.slice(0, 4) + '.' + v.slice(4, 6) + '.' + v.slice(6) : /^\d{6}$/.test(v) ? v.slice(0, 4) + '.' + v.slice(4) : ''; };
      const zMon = [...new Set(pick.reduce((o, r) => { const d = det[top.findIndex(z => z.id === r.id)] || {}; return o.concat(Object.keys(d.biz || {}).map(k => fmtD(d.biz[k] && d.biz[k].d))); }, []).filter(Boolean))].sort();
      const zoneAsOf = `정비사업 세대·면적·용적률 ${zMon.length ? zMon.join('·') + ' 공개 자료' : '공개 자료'}(구역 목록 갱신 ${J.v || ''})`;
      const nCmp = rows.filter(r => r.cmp).length, overP = pick.filter(r => budget && r.fit === false);
      const headA = `${pl.label} 아파트 재건축 ${zs.length}곳 중 단계가 앞선 ${top.length}곳을 살펴 같은 조건으로 비교 가능한 곳 ${nCmp}곳` + (lead ? ` — ${budget ? `예산 ${won(budget)} 안에서 ` : ''}구조적 사업성(늘어나는 세대·평균 대지지분) 1순위 ${lead.name}(${lead.stage || '단계 미확인'})${nIn === 1 ? ' · 비교 가능한 곳이 이 한 곳뿐' : ''}`
        : budget ? ` — 예산 ${won(budget)} 안에서는 비교에 필요한 자료(단지 실거래·기존/계획 세대·구역 면적)가 모두 있는 곳이 없어 순위를 확정할 수 없어요` : ' — 비교에 필요한 자료(단지 실거래·기존/계획 세대·구역 면적)가 모두 있는 곳이 없어 순위를 매기지 않았어요(단계순 목록)') + (budget ? ` · 예산으로 대표 평형 실거래 중간값이 들어오는 곳 ${inB}곳${overP.length ? ' · 예산을 넘는 곳은 참고로만' : ''}` : '');
      const notesA = ['순위 = ' + (budget ? '예산 안에서만(예산을 넘는 곳은 순위 없이 참고) → ' : '') + '같은 조건으로 비교 가능한 곳 먼저 → 구조적 사업성 점수(늘어나는 세대 비율 60% — 일반분양 몫이 클수록 조합원 부담이 줄어요 · 평균 대지지분 40% — 넓을수록 유리) → 사업 단계 순이에요. 진행 속도(단계)는 점수에 넣지 않고 표의 단계 칸으로 따로 보세요. 비교 자료가 빠진 곳은 순위 없이 뒤에 둬요. 공개 자료로 만든 비교 기준이지 확정 사업성 평가·가격 예측이 아니에요.',
        '평균 대지지분 = 구역 면적 ÷ 기존 세대(도로·공원이 포함돼 실제 등기 대지지분과 달라요) · 대지지분 3.3㎡당 = 대표 평형 실거래 중간값 ÷ 평균 대지지분(평) — 평형마다 실제 대지지분이 달라 어림이에요.',
        '현재 용적률·공시가격·추정 분담금은 이 공개 자료에 없어 표에 넣지 않았어요 — 단지를 골라 이어서 물으시면 분담금·총투자금을 어림해요.' + (noApt.length ? ` 아파트 실거래를 찾지 못한 곳: ${noApt.join('·')}${pick.some(r => !r.apt.apt.rep && r.lv >= 9) ? '(이주·착공 단계는 기존 아파트 거래가 끊기고 입주권 거래만 남아요)' : ''}.` : '')];
      const q2 = pick.find(r => r.no === 2) || (budget ? null : pick.find(r => r !== lead)), q0 = pick.find(r => !budget || r.fit === true);
      return { ok: true, value: {
          head: headA, verdict, rows: pick.map(r => `${tagOf(r)} ${r.gu} ${r.name} — ${r.cmp ? `사업성 점수 ${r.biz}/100 · ` : ''}${whyA(r)}`),
          total: zs.length, looked: top.length, comparable: nCmp, items: pick.map(r => ({ name: r.name, gu: r.gu, stage: r.stage, lv: r.lv, hh: r.hh, rank: r.no || null, comparable: r.cmp, biz_score: r.biz, old: r.apt.old || null, inc_pct: r.apt.inc == null ? null : Math.round(r.apt.inc * 100), land_m2: r.apt.land ? Math.round(r.apt.land * 10) / 10 : null, far: r.apt.far || null,
            apt: r.apt.apt.rep ? Object.assign({ names: r.apt.apt.names }, r.apt.apt.rep) : null, land_ppy: r.apt.landUnit || null, fit: r.fit })),
          notes: notesA, kind: 'rb' },
        basis: [`${pl.label} 정비사업 구역(서울시 정비사업 추진현황·서울플랜+ 등 공식 공개 자료 — 단계·기존/계획 세대·구역 면적·계획 용적률) · 아파트 실거래는 국토교통부 실거래(집예보 집계, 내 집 시세와 같은 대표값)`],
        asOf: [zoneAsOf, tradeAsOf].filter(Boolean),
        src: [{ t: '서울시 정비사업 추진현황(서울 열린데이터광장 OA-22856)', url: 'https://data.seoul.go.kr/dataList/OA-22856/F/1/datasetView.do' }, { t: '국토교통부 전국 도시정비사업 통합 데이터', url: 'https://www.data.go.kr/data/15160169/fileData.do' }, { t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }],
        links: pick.slice(0, 3).map(r => ({ t: `${r.name} 구역 정보(단계·고시·출처)`, href: r.href })),
        tbl: { cap: `${pl.label} 아파트 재건축 ${pick.length}곳 비교 · 전체 ${zs.length}곳 중 단계가 앞선 ${top.length}곳을 살펴 같은 조건 비교 가능 ${nCmp}곳`, head: ['단지(구역)', '사업성 점수', '단계', '세대(기존→계획)', '평균 대지지분(어림)', '계획 용적률', '최근 실거래(대표 평형)', '전용 3.3㎡당', '대지지분 3.3㎡당(어림)'],
          rows: pick.map(r => { const A = r.apt, x = A.apt.rep; return [`${r.gu} ${r.name}`, r.cmp ? (r.no || !budget ? `${r.biz}/100` : `참고 ${r.biz}/100(예산 넘음)`) : budget && r.fit === false ? '참고(예산 넘음) · 비교 자료 부족' : '비교 자료 부족', r.stage || NA, hhCell(r), A.land ? `${(Math.round(A.land * 10) / 10).toLocaleString('ko-KR')}㎡(${pyS(A.land)})` : NA, A.far ? pctS(A.far) : NA, aptCell(r), x && x.ppy ? won(x.ppy) : NA, A.landUnit ? won(A.landUnit) : NA]; }),
          hrefs: pick.map(r => r.href), note: `기준: ${[zoneAsOf, tradeAsOf].filter(Boolean).join(' · ')}${lastD ? ` · 이 단지들 마지막 계약 ${dateLabel(lastD)}` : ''}` },
        quick: (lead ? [[`~${lead.name} 분담금·총투자금 어림해 줘`, `${lead.name} 분담금 어림`], q2 ? [`~${lead.name}이랑 ${q2.name} 비교해 줘`, '두 단지 비교'] : null]
          : [q0 ? [`~${q0.name} 실거래와 사업 단계 알려 줘`, `${q0.name} 자세히`] : null, budget ? [`~${pl.label} 재건축을 예산 조건 없이 비교해 줘`, '예산 조건 없이 비교'] : null])
          .concat([[`~${pl.label} 재개발 구역도 보여 줘`, '재개발도 보기']]).filter(Boolean) };
    }
    const head = `${pl.label} 진행 중 재개발·재건축 ${zs.length}곳 중 ${pick.length}곳${budget ? ` — 예산 ${won(budget)}으로 공개 이력 확인 기준 동네 빌라 실거래 중간값이 들어오는 곳 ${inB}곳` : ''}`;
    return { ok: true, value: {
        head: head + (lead ? '' : ' — 예산 안으로 확인된 곳이 없어 순위를 정하지 않았어요(아래는 참고)'), verdict, rows: pick.map(r => `${tagOf(r)} ${r.gu} ${r.name}${r.type && String(r.name).indexOf(r.type.replace(/^.*\s/, '')) < 0 ? `(${r.type})` : ''} — ${why(r)}`), items: pick.map(r => ({ name: r.name, gu: r.gu, stage: r.stage, lv: r.lv, hh: r.hh, entry: r.entry, newApt: r.newApt, fit: r.fit, periodStats: r.trades.hasSource && r.trades.dongs.length ? periodStats(r.trades.rows,range.to).map(s=>({ ...s, unitBasis:'대지지분 3.3㎡당', partial:!r.trades.full })) : [] })),
        notes: ['순위는 예산 안(공개 이력 기간이 확인된 동의 빌라 매매 실거래 중간값 기준) → 사업 단계(관리처분~착공이 확실성 높음) → 세대수 순이에요. 미래 가격 예측이 아니에요.',
          '빌라 실거래는 구역이 있는 동 전체라 구역 안 물건과 다를 수 있어요. 실제 매수 금액은 권리가액·프리미엄·이주비 대출 승계에 따라 달라져요.',
          '관리처분 이후는 조합원 입주권 거래라 전매 제한·분담금·이주비를 꼭 확인하세요.'] },
      basis: [`${pl.label} 정비사업 구역(공식 공개 자료 모음) · 동네 빌라·신축 아파트는 국토교통부 실거래(집예보 집계)`],
      asOf: [`구역 단계 ${J.v || ''} 기준`, `빌라 계약일 ${dateLabel(range.from)}~${dateLabel(range.to)} (공개 자료 기준)`],
      src: [{ t: '국토교통부 전국 도시정비사업 통합 데이터·토지이음 고시', url: 'https://www.data.go.kr/data/15160169/fileData.do' }, { t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }],
      links: pick.slice(0, 3).map(r => ({ t: `${r.name} 구역 정보(단계·고시·출처)`, href: r.href })).concat([{ t: '재개발 투자 계산(총투자금)', href: 'villa/calc/' }]),
      tbl: { cap: `${pl.label} 재개발·재건축 구역 ${pick.length}곳 · 전체 ${zs.length}곳`, head: ['구역', '단계', '계획 세대', pick.some(r => r.rb) ? '실거래(재개발=동네 빌라·재건축=단지 아파트)' : '동네 빌라 실거래', '구 신축 84㎡'],
        rows: pick.map(r => [`${r.gu} ${r.name}${budget && r.fit === false ? ' (참고 · 예산 넘음)' : ''}`, r.stage || '-', r.hh ? r.hh.toLocaleString('ko-KR') : '-', r.rb ? (r.apt.apt.rep ? `아파트 ${aptCell(r)}` : NA) : r.entry ? `${won(r.entry.med)} (${r.entry.partial ? '일부 ' : ''}${r.entry.n}건)` : r.trades.full ? '확인 0건' : NA, r.newApt ? eok(r.newApt.med) : '-']),
        hrefs: pick.map(r => r.href) },
      tradeTables: pick.filter(r => !r.rb && r.trades.hasSource && r.trades.dongs.length).flatMap((r, i) => [tradeStatsTable(r, range), tradeTable(r, range, i > 0)]),   // 재건축 단지·동 매칭이 안 된 구역은 빌라 거래 표 없이(같은 안내문 반복 금지 — 대표 12/28)
      quick: [lead || (pick[0].fit !== false) ? [`~${(lead || pick[0]).name} 총투자금(매수가+분담금)과 완공 뒤 가치 어림해 줘`, `${(lead || pick[0]).name} 총투자금 어림`] : [`~${pl.label} 재개발·재건축 구역을 예산 조건 없이 비교해 줘`, '예산 조건 없이 비교'], lead && pick.find(r => r.no === 2) ? [`~${lead.name}이랑 ${pick.find(r => r.no === 2).name} 비교해 줘`, '두 구역 비교'] : null,
        [`~${pl.label} 재개발 말고 신축 아파트도 추천해 줘`, '신축 아파트도 보기']].filter(Boolean) };
  }

  const API = { run, rankBad, rankNote, rankStrip, aptKeys, aptMatch, aptStrip, addrOf, lotKey, dongOfAddr, aptInfo, placeOf, dongOf, dongCandidates, tradeRows, tradeWindow, formatTrade, tradeHead, unitPrice, dateLabel, tradeHref, periodFrom, periodStats, formatStat, statHead, landLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_REDEVPICK = API;
})(typeof window !== 'undefined' ? window : globalThis);
