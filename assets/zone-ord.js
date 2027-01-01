/* 지역 조례 건폐율·용적률(대표 12/22 '제주도 한림읍 계획관리지역 1만평' — 답이 국가 기준 용적률 100%에 '조례로 더 낮을 수 있다'로 끝나고 제주 조례 80%를 말하지 못한 것)
   하는 일: 질문 한 문장에서 용도지역(계획관리·자연녹지·제2종일반주거 …)과 지역(시·도, 시·군)을 읽어 그 지역 도시·군계획 조례의 건폐율·용적률을 조례 이름·조문·시행일과 함께 카드로.
     값은 assets/zone-ord-data.js(tools/zone-ord-build.py 가 국가법령정보센터 자치법규 원문에서 읽어 만든 표 — 17개 시·도: 특별시·광역시·특별자치시·제주는 본청 조례, 도는 시·군 조례 151곳).
     국가 상한(국토의 계획 및 이용에 관한 법률 시행령 제84조·제85조)을 함께 보여 줌. 지구단위계획·성장관리계획·취락지구 등은 따로 정한 값이 있어 그 안내를 붙임.
   card(q) → null(용도지역·건폐율·용적률 이야기가 아님) | 규칙 도구 결과 모양 { ok, value{head, nums, rows, lines}, basis, asOf, src }
   비용 0원 · 바깥 전송 없음. window.JDJ_ZORD / node require — 시험 tools/zone-ord-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const DATA = () => root.JDJ_ZORD_DATA || req('./zone-ord-data.js');
  const SIDO_FULL = { 서울: '서울특별시', 부산: '부산광역시', 대구: '대구광역시', 인천: '인천광역시', 광주: '광주(전남광주통합특별시)', 대전: '대전광역시', 울산: '울산광역시', 세종: '세종특별자치시', 제주: '제주특별자치도',
    경기: '경기도', 강원: '강원특별자치도', 충북: '충청북도', 충남: '충청남도', 전북: '전북특별자치도', 전남: '전라남도(전남광주통합특별시)', 경북: '경상북도', 경남: '경상남도' };
  const METRO = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '제주'];
  /* 용도지역 이름(띄어쓰기 없앤 글에서 찾음) → Z 의 번호들 */
  const ZRX = [
    [/제?1종\s*전용\s*주거/, [0]], [/제?2종\s*전용\s*주거/, [1]], [/제?1종\s*일반\s*주거|1종\s*주거/, [2]], [/제?2종\s*일반\s*주거|2종\s*주거/, [3]], [/제?3종\s*일반\s*주거|3종\s*주거/, [4]],
    [/준\s*주거/, [5]], [/중심\s*상업/, [6]], [/일반\s*상업/, [7]], [/근린\s*상업/, [8]], [/유통\s*상업/, [9]], [/전용\s*공업/, [10]], [/일반\s*공업/, [11]], [/준\s*공업/, [12]],
    [/보전\s*녹지/, [13]], [/생산\s*녹지/, [14]], [/자연\s*녹지/, [15]], [/보전\s*관리/, [16]], [/생산\s*관리/, [17]], [/계획\s*관리/, [18]], [/농림\s*지역|농림\s*(?:지|땅)/, [19]], [/자연\s*환경\s*보전/, [20]]];
  const ZGRP = [[/(?<![가-힣])관리\s*지역/, [16, 17, 18]], [/(?<![가-힣])녹지\s*지역/, [13, 14, 15]], [/(?<![가-힣])주거\s*지역/, [0, 1, 2, 3, 4, 5]], [/(?<![가-힣])상업\s*지역/, [6, 7, 8, 9]], [/(?<![가-힣])공업\s*지역/, [10, 11, 12]]];
  function zonesIn(t) {
    const s = String(t || ''), out = [];
    ZRX.forEach(([re, ix]) => { if (re.test(s)) ix.forEach(i => { if (out.indexOf(i) < 0) out.push(i); }); });
    if (!out.length) ZGRP.forEach(([re, ix]) => { if (re.test(s)) ix.forEach(i => { if (out.indexOf(i) < 0) out.push(i); }); });
    return out;
  }
  /* 광역시·특별시 자치구(이름이 하나뿐인 것만 — 중구·동구·서구·남구·북구는 시·도 이름이 있어야) */
  const GU = { 서울: '종로 용산 성동 광진 동대문 중랑 성북 강북 도봉 노원 은평 서대문 마포 양천 강서 구로 금천 영등포 동작 관악 서초 강남 송파 강동',
    부산: '영도 부산진 동래 해운대 사하 금정 연제 수영 사상 기장', 대구: '수성 달서 달성 군위', 인천: '미추홀 연수 남동 부평 계양 강화 옹진 검단 서해', 광주: '광산', 대전: '유성 대덕', 울산: '울주' };
  const GU_AMB = { 강서: 1 };   // 서울 강서구·부산 강서구
  /* 시·군 이름만(시·군 글자 없이) 쓰면 다른 뜻이 되는 말 — 이 이름은 '시'·'군'을 붙여야 지역으로 읽음 */
  const STEM_NO = /^(예산|공주|진도|고령|장성|음성|강진|광명|동해|영광|보은|광주|영동|부여|장수|남해|상주|구리|오산|양주|봉화|영양|정선|인제|성주|의성|무안|청도|진천)$/;
  const isStemOK = st => st.length >= 2 && !STEM_NO.test(st);
  /** 글에서 지역 찾기 → { s: 시·도 짧은 이름, g: 시·군(없으면 '') , rows: 해당 조례 행들 } | null */
  function regionOf(t) {
    const D = DATA(); if (!D) return null;
    const s0 = String(t || '');
    /* ① 시·군 이름(경기 '광주시'는 경기 광주시 — 광주광역시와 구분) */
    const hits = [];
    D.J.forEach(r => {
      if (!r[1]) return;
      const g = r[1], st = g.replace(/[시군]$/, '');
      const re1 = new RegExp('(?:^|[^가-힣]|도)' + g.replace(/([시군])$/, '\\s*$1'));
      const re2 = isStemOK(st) ? new RegExp('(?:^|[^가-힣])' + st + '(?=\\s|읍|면|쪽|에|의|은|는|$|[,.?!])') : null;
      if (re1.test(s0) || (re2 && re2.test(s0))) hits.push(r);
    });
    const sidoSaid = sidoIn(s0);
    let hs = hits;
    if (sidoSaid) { const f = hits.filter(r => r[0] === sidoSaid); if (f.length) hs = f; else if (METRO.indexOf(sidoSaid) >= 0) hs = []; }
    /* '광주시'(경기)와 '광주'(광역시) — '경기'가 없고 '광주광역시·광주 ○구'면 광역시 */
    if (hs.length && hs.every(r => r[1] === '광주시') && /광주\s*(?:광역시|[가-힣]{1,3}구)/.test(s0) && !/경기/.test(s0)) hs = [];
    if (hs.length) { const g = hs[0][1]; const same = hs.filter(r => r[1] === g); return { s: same.length === 1 ? same[0][0] : (sidoSaid || ''), g, rows: same }; }
    /* ② 특별시·광역시·특별자치시·제주(본청 조례) — 구 이름만 말해도 */
    let s = sidoSaid;
    if (!s) for (const k of Object.keys(GU)) { const names = GU[k].split(' ').filter(n => !GU_AMB[n]); if (names.some(n => new RegExp('(?:^|[^가-힣])' + n + '(?:구|군)').test(s0))) { s = k; break; } }
    if (!s) return null;
    if (METRO.indexOf(s) >= 0) { const r = D.J.find(x => x[0] === s && !x[1]); return r ? { s, g: '', rows: [r] } : null; }
    /* ③ 도 이름만 — 시·군 조례 여러 개 */
    return { s, g: '', rows: D.J.filter(x => x[0] === s && x[1]), many: true };
  }
  function sidoIn(t) {
    const s = String(t || '');
    if (/제주|서귀포/.test(s)) return '제주';
    if (/세종/.test(s)) return '세종';
    const L = [['서울', /서울/], ['부산', /부산/], ['대구', /대구/], ['인천', /인천/], ['대전', /대전/], ['울산', /울산/], ['광주', /광주\s*광역시|광주\s*[가-힣]{1,3}구(?![가-힣])|전남\s*광주\s*통합|광주\s*(?:특별시|통합)/],
      ['경기', /경기/], ['강원', /강원/], ['충북', /충북|충청\s*북도/], ['충남', /충남|충청\s*남도/], ['전북', /전북|전라\s*북도/], ['전남', /전남|전라\s*남도/], ['경북', /경북|경상\s*북도/], ['경남', /경남|경상\s*남도/]];
    for (const [k, re] of L) if (re.test(s)) return k;
    return '';
  }
  const pct = v => `${String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}%`;
  const nk = v => Math.round(v).toLocaleString('ko-KR');
  /** 땅 넓이(㎡) — '1만평'·'3,000평'·'2천평'·'5000㎡'·'1.5만 평' */
  function areaOf(t) {
    const s = String(t || '').replace(/,/g, '');
    let m = /(\d+(?:\.\d+)?)\s*(만|천)?\s*평(?!균|가|당|형)/.exec(s);
    if (m) { const n = +m[1] * (m[2] === '만' ? 10000 : m[2] === '천' ? 1000 : 1); if (n > 0) return { m2: n * 400 / 121, py: n }; }
    m = /(\d+(?:\.\d+)?)\s*(만|천)?\s*(?:㎡|제곱\s*미터|m2|평방\s*미터)/.exec(s);
    if (m) { const n = +m[1] * (m[2] === '만' ? 10000 : m[2] === '천' ? 1000 : 1); if (n > 0) return { m2: n, py: n * 121 / 400 }; }
    return null;
  }
  /* 용도지역 값을 조례 본문이 아니라 별표(첨부 표 파일)로만 정한 곳 — 표 값을 지어내지 않고 별표를 안내 */
  const BYUL = { '울산|': '제46조 → 별표 24', '경남|창원시': '제58조 → 별표 27(건폐율) · 제60조 → 별표 28(용적률)' };
  const lawUrl = n => 'https://www.law.go.kr/자치법규/' + String(n).replace(/\s+/g, '');
  const ruleOf = (r, i) => ({ b: r[7][i] || 0, f: r[8][i] || 0 });
  const LAW = '국토의 계획 및 이용에 관한 법률 시행령 제84조(건폐율)·제85조(용적률)';
  const NOTE = '지구단위계획구역·성장관리계획구역·취락지구·개발진흥지구 등은 조례의 다른 조문으로 따로 정해 더 높거나 낮을 수 있고, 실제 지을 수 있는 규모는 도로·주차·높이·개발행위허가 기준으로 더 작아질 수 있어요.';
  /** 여러 시·군 값 범위 */
  function spread(rows, i, k) {
    const vs = rows.map(r => r[k][i]).filter(v => v > 0); if (!vs.length) return null;
    const cnt = {}; vs.forEach(v => { cnt[v] = (cnt[v] || 0) + 1; });
    const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    return { lo: Math.min.apply(null, vs), hi: Math.max.apply(null, vs), top: +top, topN: cnt[top], n: vs.length };
  }
  function card(q) {
    const D = DATA(); if (!D) return null;
    const s = String(q || '');
    let zs = zonesIn(s);
    const ask = /(건폐율|용적률|몇\s*층|얼마나\s*지|규모|연면적|짓|건축|개발|용도|활용|사용|쓰|투자)/.test(s);
    if (!zs.length && !/(건폐율|용적률)/.test(s)) return null;
    if (!zs.length && /(재건축|재개발|분담금|아파트|단지|리모델링|정비\s*구역)/.test(s)) return null;   // 단지·정비사업 용적률은 그 사업 계획 값(이 표 몫 아님)
    if (zs.length && !ask && !/(지역|땅|토지|부지|필지|평)/.test(s)) return null;
    const R = regionOf(s), A = areaOf(s);
    const one = R && R.rows.length === 1 && !R.many ? R.rows[0] : null;
    if (!zs.length) zs = one ? [2, 3, 4, 5, 7, 15, 16, 17, 18, 19] : [];
    if (!zs.length) return null;
    zs = zs.slice(0, one ? 10 : 4);
    const nums = [], rows = [], lines = [], basis = [];
    const src = [{ t: '국가법령정보센터 — 국토의 계획 및 이용에 관한 법률 시행령', url: 'https://www.law.go.kr/법령/국토의계획및이용에관한법률시행령' }];
    let head = '';
    if (one) {
      const nm = one[2], full = SIDO_FULL[one[0]] || one[0], where = one[1] ? `${full} ${one[1]}` : full;
      const have = zs.filter(i => one[7][i] || one[8][i]);
      const by = BYUL[one[0] + '|' + one[1]];
      if (!have.length) {
        head = by ? `${where}는 「${nm}」 ${by}에 용도지역별 건폐율·용적률을 정해 두었어요 — 별표 값은 집예보 표에 아직 없어 국가 상한만 말씀드려요`
          : `${where}(${nm})에는 물으신 용도지역 값이 조례 본문에 없어요 — 국가 상한(${LAW})을 봐야 해요`;
        zs.forEach(i => nums.push({ k: `${D.Z[i]} 국가 상한`, v: `건폐율 ${pct(D.CAP[i][0])} · 용적률 ${pct(D.CAP[i][1])}`, s: LAW }));
      } else {
        const z0 = have[0], v0 = ruleOf(one, z0);
        head = have.length <= 2 ? `${where} ${have.map(i => { const v = ruleOf(one, i); return `${D.Z[i]} 건폐율 ${v.b ? pct(v.b) : '-'} 이하·용적률 ${v.f ? pct(v.f) : '-'} 이하`; }).join(', ')} — 「${nm}」 기준(국가 상한 ${have.map(i => `${pct(D.CAP[i][0])}·${pct(D.CAP[i][1])}`).join(', ')})`
          : `${where} 용도지역별 건폐율·용적률 — 「${nm}」 기준`;
        have.slice(0, 3).forEach(i => { const v = ruleOf(one, i);
          nums.push({ k: `${D.Z[i]} 건폐율(조례)`, v: v.b ? `${pct(v.b)} 이하` : '조례 값 없음', s: `「${nm}」 ${one[5] || ''} · 국가 상한 ${pct(D.CAP[i][0])}` });
          nums.push({ k: `${D.Z[i]} 용적률(조례)`, v: v.f ? `${pct(v.f)} 이하` : '조례 값 없음', s: `「${nm}」 ${one[6] || ''} · 국가 상한 ${pct(D.CAP[i][1])}` }); });
        if (have.length > 1) have.forEach(i => { const v = ruleOf(one, i); rows.push([D.Z[i], `건폐율 ${v.b ? pct(v.b) : '-'} · 용적률 ${v.f ? pct(v.f) : '-'} (국가 상한 ${pct(D.CAP[i][0])} · ${pct(D.CAP[i][1])})`]); });
        if (A && v0.f) {
          const foot = v0.b ? A.m2 * v0.b / 100 : 0, fl = A.m2 * v0.f / 100;
          nums.push({ k: `이론상 최대 규모(${D.Z[z0]})`, v: `연면적 약 ${nk(fl)}㎡(약 ${nk(fl * 121 / 400)}평)`, s: `땅 약 ${nk(A.m2)}㎡(${nk(A.py)}평) × 용적률 ${pct(v0.f)}${foot ? ` · 건축면적(1층 바닥) 최대 약 ${nk(foot)}㎡(건폐율 ${pct(v0.b)})` : ''} — 땅 전체를 한 필지로 쓸 때의 상한` });
        }
        lines.push(`「${nm}」 시행 ${one[3]}${one[4] ? `(제${one[4]}호)` : ''} 판 — 국가법령정보센터 자치법규 원문으로 ${D.ASOF} 확인`);
      }
      src.unshift({ t: `${nm}(국가법령정보센터 자치법규)`, url: lawUrl(nm) });
      basis.push(`${nm} ${one[5]}·${one[6]} (시행 ${one[3]})`);
    } else if (R && R.rows.length) {
      const full = SIDO_FULL[R.s] || R.s, many = R.rows.length;
      const nmEx = R.rows.slice(0, 3).map(r => r[2]).join('·');
      head = R.g ? `${R.g}이라는 이름이 여러 곳에 있어요(${R.rows.map(r => SIDO_FULL[r[0]]).join('·')}) — 시·도를 알려 주시면 그 조례 값으로 말씀드려요`
        : `${full}는 시·군마다 도시·군계획 조례가 따로 있어 값이 달라요(${many}곳)`;
      zs.forEach(i => { const b = spread(R.rows, i, 7), f = spread(R.rows, i, 8); if (!b && !f) return;
        nums.push({ k: `${D.Z[i]} ${R.g ? '' : full + ' 시·군 '}조례 범위`, v: `건폐율 ${b ? (b.lo === b.hi ? pct(b.lo) : `${pct(b.lo)}~${pct(b.hi)}`) : '-'} · 용적률 ${f ? (f.lo === f.hi ? pct(f.lo) : `${pct(f.lo)}~${pct(f.hi)}`) : '-'}`, s: `${f ? `용적률 ${pct(f.top)}인 곳이 ${f.n}곳 중 ${f.topN}곳 · ` : ''}국가 상한 ${pct(D.CAP[i][0])}·${pct(D.CAP[i][1])}` }); });
      R.rows.slice(0, 12).forEach(r => { const i = zs[0]; rows.push([`${r[1]}(${r[2]})`, `${D.Z[i]} 건폐율 ${r[7][i] ? pct(r[7][i]) : '-'} · 용적률 ${r[8][i] ? pct(r[8][i]) : '-'}`]); });
      lines.push(`시·군 이름을 알려 주시면 그 조례 값으로 정확히 말씀드려요 — 예: ${nmEx}`);
      basis.push(`${full} 시·군 도시·군계획 조례 ${many}곳`);
    } else {
      head = `${zs.map(i => D.Z[i]).join('·')} 건폐율·용적률은 국가 상한 안에서 지역 조례가 정해요 — 지역을 알려 주시면 그 조례 값으로`;
      zs.forEach(i => { const f = spread(D.J, i, 8), b = spread(D.J, i, 7);
        nums.push({ k: `${D.Z[i]} 국가 상한`, v: `건폐율 ${pct(D.CAP[i][0])} · 용적률 ${pct(D.CAP[i][1])}`, s: `${LAW}${f ? ` · 전국 조례 용적률 ${pct(f.lo)}~${pct(f.hi)}(가장 흔한 값 ${pct(f.top)}, ${f.n}곳 중 ${f.topN}곳)` : ''}${b ? ` · 조례 건폐율 ${b.lo === b.hi ? pct(b.lo) : `${pct(b.lo)}~${pct(b.hi)}`}` : ''}` }); });
      basis.push(LAW);
    }
    lines.push(NOTE);
    return { ok: true, value: { head: head.slice(0, 300), nums: nums.slice(0, 8), rows: rows.slice(0, 12), lines, ex: '' }, basis, asOf: `조례 원문 ${D.ASOF} 확인`, src, zord: 1 };
  }
  const API = { card, zonesIn, regionOf, areaOf, sidoIn };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ZORD = API;
})(typeof window !== 'undefined' ? window : globalThis);
