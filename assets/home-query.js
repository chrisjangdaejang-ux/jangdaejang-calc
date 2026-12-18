/* 집예보 '조건으로 집 찾기' 공통 검색 조건 구조(engine #168 — 대표 12/8 20:03 휴대폰 '삼성동 청담동에서 방6개 있는 아파트나 빌라 찾아줘' → '성동구 아파트 90곳' 오검색).
   하나의 구조(검색 조건 Q)를 AI 비서(내 비서 대화)·직접 입력 검색(ask/)·지도(map/?hq=)·단지 상세(mine/ 조건 확인 줄)가 같은 함수로 써요.
   ① 지역 — 행정안전부 법정동 사전(assets/bjd.json)으로 최장 일치·낱말 경계: '삼성동'은 '성동구'가 아니에요('성동'은 '성동구' 또는 따로 쓴 '성동'일 때만).
      동 → 상위 구 연결, 여러 동은 모두(OR) 보존, 같은 이름 동(서울 강남구·대전 동구 삼성동)은 시·도·구·함께 말한 동으로 고르고, 그래도 여럿이면 되물어요.
   ② 조건 — 주택 종류(아파트·빌라(연립·다세대)·오피스텔·단독, 여러 개면 OR) · 거래(매매·전세·월세) · 예산 · 면적 · 방 수(정확히 n / n 이상) · 욕실 수 ·
      세대당 주차 · 준공(사용승인 연도)·재건축 제외(공식 정비 단계 — 연식만으로 빼지 않음) · 테라스·정원·복층 같은 특화. 대화에서 더한 조건은 쌓고, 고치면 바꾸고, '상관없어'면 풀어요.
   ③ 결과 전 필수 조건 검사 — 후보마다 조건별로 맞음(ok)·안 맞음(no)·확인 못 함(unk). 하나라도 안 맞으면 뺀 곳, 확인 못 한 조건이 있으면 '확인 못 한 후보'로 따로
      (예: 방 개수 자료가 없으면 '방 개수 미확인'). 무시한 필터가 있는 후보를 맞는 집처럼 보여 주지 않아요. 면적으로 방 개수를 짐작하지 않아요.
   ④ 실거래(국토교통부 신고 — 지나간 거래)와 지금 매물(집예보는 모으지 않음)을 구분해 말해요.
   방 개수·주택 구조 자료: 구조 DB(엔진 docs/collab/49-structure-db.md — 다른 작업자가 만드는 중)가 공개 자료로 나오면 E.struct(구 코드)로 받아 씀.
     모양(약속): { at, src, u: { '동|지번|이름': [{ a 전용㎡, rooms, baths, dup 복층, terr 테라스, gard 정원, src, at }] } } — 없거나 칸이 null 이면 '미확인'(0 과 구별).
   자료(공개 jangdaejang-data): price/{구}.json(아파트 실거래) · villa/{구}.json(빌라 건물) · offi/{구}.json(오피스텔) · sNN.json 칸 9(준공·세대수·정비 단계 rz·배정 중학교)
     · fac/sNN.json(K-apt 세대당 주차) · rent/{구}.json·rent/v/{구}.json(전월세 계약). 금액 단위 만원.
   브라우저 window.JDJ_HQ, node require 둘 다. 시험: node tools/home-query-168-test.js */
(function (root) {
  'use strict';
  const Units = typeof require==='function' && typeof module!=='undefined' ? require('./area-units.js') : globalThis.JDJ_AREA;
  const GC = () => root.JDJ_GUIDE_CORE || (typeof require === 'function' ? require('./guide-core.js') : null);
  const flatOf = s => String(s || '').replace(/\s/g, '');
  const won = m => (GC() ? GC().won(m) : String(m));
  const uniq = a => a.filter((x, i) => a.indexOf(x) === i);
  /** 조사: J('빌라', '을/를') → '빌라를' */
  function J(w, pair) {
    w = String(w || ''); const [a, b] = pair.split('/'), c = w.charCodeAt(w.length - 1);
    const jong = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : /[136780]$/.test(w) ? 1 : 0;
    return w + (pair === '으로/로' ? (jong && jong !== 8 ? a : b) : jong ? a : b);
  }

  /* ---------- ① 법정동 사전 ---------- */
  /* 법정동이 아닌 널리 쓰는 생활권 이름 → 구(동 단위가 아니라 구 전체로 봐요) */
  const ALIAS_GU = { 센텀: '26350', 마린시티: '26350', 은평뉴타운: '11380', 판교: '41135' };
  /* 동 이름에서 '동'을 뺀 말(청담·대치)만 써도 알아듣는 이름 — 다른 뜻으로 거의 안 쓰는 것만(그 밖에는 같은 문장에 다른 동·구를 '동'까지 붙여 말했을 때만) */
  const FAMOUS = { 목: '11470', 잠실: '11710', 문정: '11710', 대치: '11680', 압구정: '11680', 개포: '11680', 도곡: '11680', 반포: '11650', 잠원: '11650', 방배: '11650', 여의도: '11560', 고덕: '11740', 둔촌: '11740', 명일: '11740',
    상계: '11350', 중계: '11350', 하계: '11350', 성수: '11200', 옥수: '11200', 금호: '11200', 아현: '11440', 공덕: '11440', 상암: '11440', 이촌: '11170', 한남: '11170', 흑석: '11590', 사당: '11590', 길음: '11290',
    미아: '11305', 신림: '11620', 봉천: '11620', 마곡: '11500', 등촌: '11500', 신도림: '11530', 창동: '11320', 불광: '11380', 수색: '11380', 답십리: '11230', 청량리: '11230', 이문: '11230', 휘경: '11230', 송도: '28185', 판교: '41135' };
  const BARE_OK = ['판교', '잠실', '문정', '대치', '압구정', '개포', '도곡', '반포', '잠원', '방배', '여의도', '고덕', '둔촌', '왕십리', '아현', '공덕', '상암', '이촌', '한남', '흑석', '사당', '길음', '미아', '신림', '봉천', '마곡', '등촌', '신도림', '창동', '불광', '답십리', '청량리', '휘경', '송도', '청담', '역삼', '논현', '서초', '성수', '옥수', '금호', '목동', '상계', '중계', '하계', '명일', '수서', '일원'];
  /* 끝에 붙는 조사·말(지명 뒤에서만 떼요) */
  const PART = ['에서는', '에서도', '에서', '에는', '에도', '에', '이나', '이랑', '랑', '하고', '과', '와', '쪽으로', '쪽에서', '쪽은', '쪽', '으로', '로', '은', '는', '이', '가', '도', '만', '의', '까지', '부터', '근처', '인근', '일대', '주변', '이요', '요', '을', '를', '지역', '동네', '안', '내', '중', '만요', '이고', '고', '이면', '면'];
  let DICT = null;
  /** assets/bjd.json → 찾기 쉬운 모양 */
  function dict(J0) {
    if (!J0 || !J0.g) return null;
    if (J0._ix) return J0._ix;
    const sd = Object.keys(J0.sd || {}).map(p => ({ p, name: J0.sd[p][0], short: J0.sd[p][1], al: J0.sd[p].slice(1) }));
    const g = {}, keys = new Map(), add = (k, v) => { if (!k || k.length < 2) return; const a = keys.get(k) || []; a.push(v); keys.set(k, a); };
    for (const code of Object.keys(J0.g)) {
      const name = J0.g[code], s = sd.find(x => x.p === code.slice(0, 2)) || {}, last = name.split(' ').pop(), city = name.indexOf(' ') > 0 ? name.split(' ')[0] : '';
      g[code] = { code, name, last, city, sido: s.name || '', short: s.short || '' };
      add(flatOf(name), { t: 'g', code, full: 1 });
      if (last !== name) add(last, { t: 'g', code, full: 1 });
      if (city) { add(city, { t: 'c', city, code }); add(city.replace(/시$/, ''), { t: 'c', city, code, bare: 1 }); }
      const bare = last.replace(/(구|시|군)$/, ''); if (bare.length >= 2 && bare !== last) add(bare, { t: 'g', code, bare: 1 });
    }
    for (const code of Object.keys(J0.d || {})) for (const dn of J0.d[code]) {
      add(dn, { t: 'd', code, name: dn, names: [dn] });
      const base = /^(.+?동)\d+가$/.exec(dn) || /^(.+?)\d+동$/.exec(dn);   // 성수동1가·성수동2가 → '성수동', 상도1동 → '상도동'
      if (base) { const bn = /동$/.test(base[1]) ? base[1] : base[1] + '동'; const ex = (keys.get(bn) || []).find(v => v.t === 'd' && v.code === code && v.base); if (ex) ex.names.push(dn); else add(bn, { t: 'd', code, name: bn, names: [dn], base: 1 }); }
    }
    /* '동'을 뺀 이름(청담·압구정) — 같은 구의 '○○동1가' 묶음도 한 번만 */
    for (const [k, arr] of [...keys.entries()]) for (const v of arr) {
      if (v.t !== 'd' || !/(동|읍|면)$/.test(k)) continue;
      const bare = k.replace(/(동|읍|면)$/, ''); if (bare.length < 2 || (keys.get(bare) || []).some(x => x.t === 'd' && x.code === v.code)) continue;
      add(bare, Object.assign({}, v, { bare: 1 }));
    }
    for (const s of sd) { add(s.name, { t: 's', p: s.p }); s.al.forEach(a => add(a, { t: 's', p: s.p })); }
    add('서울시', { t: 's', p: '11' });
    for (const k of Object.keys(ALIAS_GU)) if (g[ALIAS_GU[k]] && !(keys.get(k) || []).some(v => v.t === 'd')) add(k, { t: 'g', code: ALIAS_GU[k], alias: 1 });
    const klist = [...keys.keys()].sort((a, b) => b.length - a.length);
    const out = { sd, g, keys, klist, maxK: klist.length ? klist[0].length : 0, at: J0.at || '', src: J0.src || '' };
    Object.defineProperty(J0, '_ix', { value: out, enumerable: false });
    return out;
  }
  function setDict(J0) { DICT = dict(J0); return DICT; }
  const sidoOf = (D, code) => (D.g[code] || {}).sido || '';
  /** 낱말 하나 → [{k, at, v:[후보]}] — 낱말 머리부터 사전 이름을 최장 일치로 이어 붙여요(중간에서 시작하지 않음 = '삼성동' 안의 '성동'을 잡지 않음) */
  function scanTok(D, tok) {
    const out = []; let pos = 0;
    while (pos < tok.length) {
      let hit = null;
      for (let L = Math.min(D.maxK, tok.length - pos); L >= 2; L--) { const k = tok.substr(pos, L); if (D.keys.has(k)) { hit = k; break; } }
      if (!hit) break;
      const rest = tok.slice(pos + hit.length), vs = D.keys.get(hit);
      /* 끝이 조사가 아니고 다음도 사전 이름이 아니면(예: '성동구청'·'청담스위트'), 이 이름은 지명으로 보지 않아요 — 단, '○○동·구'처럼 행정 꼬리가 붙은 이름은 뒤에 말이 붙어도 지명 */
      const tailOk = !rest || PART.indexOf(rest) >= 0 || PART.some(p => rest.indexOf(p) === 0 && PART.indexOf(rest.slice(p.length)) >= 0);
      const nextIsName = rest && [...Array(Math.min(D.maxK, rest.length) + 1).keys()].slice(2).some(L => D.keys.has(rest.substr(0, L)));
      if (!tailOk && !nextIsName && !/(동|구|시|군|읍|면|가)$/.test(hit)) break;
      out.push({ k: hit, v: vs, full: /(동|읍|면|가|구|시|군|도)$/.test(hit) });
      pos += hit.length;
      if (tailOk) break;
    }
    return out;
  }
  /** 문장 → 지역 { dongs:[{code, gu, sido, name, names}], gus:[{code, name, sido}], amb:[{w, cands:[{code, gu, sido, name, names|t}]}], sido:[시·도 앞 두 자리] }
      hint: { sido:'11', gus:['11680'] } 앞 대화에서 정한 곳(같은 이름 동을 고를 때만 씀) */
  const BARE_WORD = /^(예산|무주|고령|음성|장수|영동|고성|보성|광양|진도|완도|정선|영양|청양|화순|단양|양구|인제|함평|부여|서천|성주|의성|태안)$/;
  function region(text, D, hint) {
    D = D || DICT; const out = { dongs: [], gus: [], amb: [], sido: [], words: [] };
    if (!D) return out;
    const raw = String(text || '').replace(/[·,，、/|&+~()\[\]{}<>"'“”‘’!?？！.:;]/g, ' ');
    const toks = raw.split(/\s+/).filter(Boolean), mentions = [];
    for (let i = 0; i < toks.length; i++) {
      let tk = toks[i];
      if (/^다시$/.test(tk) && /^(정리|보여|알려|찾|계산|검색|봐|말해|해)/.test(toks[i+1]||'')) continue;
      if (/^예산(은|이|을|으로|까지|도)?$/.test(tk) && /억|만원|예산(은|이|을)/.test(raw) && !/충남|충청남도/.test(raw)) continue;
      // '다가구'의 다가를 전주·천안 다가동으로 읽지 않는다. 명시한 다가동은 유지한다.
      if (/^다가구/.test(tk)) continue;
      // "지도에서 보여줘"의 지도를 신안군 지도읍으로 인식하지 않는다. 지도읍은 지명으로 유지.
      if (/^(?:지도|토지)(?:에서|에|로|를|보기|상|상에서|좀|도|만|보여줘|열어줘)?$/.test(tk)) continue;
      tk = tk.replace(/^세종시(?=$|에서|에|의|는|도|만)/, '세종특별자치시');
      // '포항시 남구'처럼 구 이름이 여러 도시에 있어도 전체 명칭을 먼저 찾는다.
      if (/시$/.test(tk) && toks[i + 1]) {
        const gu = /^[가-힣]+?구/.exec(toks[i + 1]);
        const hit = gu && D.keys.get(tk + gu[0]);
        if (hit && hit.some(x => x.t === 'g' && x.full)) {
          const next = toks[i + 2] || '';
          // '포항시 남구와 북구'처럼 같은 시의 두 구를 말한 경우
          const sibling = /^[가-힣]+?구/.exec(next);
          if (sibling && D.keys.has(tk + sibling[0])) toks[i+2] = tk + next;
          tk += toks[++i];
        }
      }
      for (const m of scanTok(D, tk)) mentions.push(m);
    }
    const anyFull = mentions.some(m => m.full && m.v.some(v => v.t === 'd' || v.t === 'g'));
    const said = { sd: [], g: [], city: [] };
    /* 시·도 이름이 다른 뜻(동·시)과 겹치면('대전'=대전광역시·대전동, '광주'=광주·경기 광주시) 시·도로 — 다른 시·도를 함께 말했으면('경기 광주') 그 시·도 안의 시·구로 */
    for (const m of mentions) if (m.v.some(v => v.t === 's')) said.sd.push(m.v.find(v => v.t === 's').p);
    said.sd = uniq(said.sd);
    for (const m of mentions) {
      const sv = m.v.filter(v => v.t === 's'); if (!sv.length) continue;
      const other = said.sd.filter(p => sv.every(v => v.p !== p));
      const inOther = other.length ? m.v.filter(v => (v.t === 'g' || v.t === 'c') && other.indexOf(v.code.slice(0, 2)) >= 0) : [];
      if (inOther.length) { m.v = inOther; said.sd = said.sd.filter(p => sv.every(v => v.p !== p) || other.indexOf(p) >= 0); } else m.v = sv;
    }
    out.sido = said.sd;
    /* 1차: 구·시 */
    const gm = [], dm = [];
    for (const m of mentions) {
      const vs = m.v.filter(v => v.t !== 's');
      if (!vs.length) continue;
      const gs = vs.filter(v => v.t === 'g' || v.t === 'c'), ds = vs.filter(v => v.t === 'd');
      /* 같은 말이 구 이름이자 동 이름(예: '중구'·'서구'는 구, '목동'은 동)이면 꼬리로 판단 — '구·시·군'이면 구, '동·읍·면·가'면 동 */
      /* '성동'처럼 꼬리 없는 말이 구 이름(성동구)이면 구로 — 따로 쓴 '성동'은 독립 지명 '성동구'(낱말 머리에서만 잡으니 '삼성동' 안의 '성동'은 여기 오지 않음) */
      if (gs.length) {
        /* '군·시' 꼬리 없는 이름이 흔한 낱말과 같으면(예산·고령·음성·장수·영동대로) 시·도를 함께 쓰거나 바로 뒤가 지역 말일 때만(guide-core BARE_WORD 와 같은 목록, 실제 AI 시험 12/10) */
        if (gs.every(v => v.bare) && BARE_WORD.test(m.k) && !said.sd.length && !new RegExp(m.k + '\\s*(?:아파트|빌라|주택|단독|상가|토지|땅|집값|시세|쪽|지역|근처|에서|으로\\s*이사|로\\s*이사)').test(raw)) continue;
        gm.push({ k: m.k, v: gs });
      } else if (ds.length) {
        const bare = ds.every(v => v.bare);
        if (bare && !anyFull && BARE_OK.indexOf(m.k) < 0) continue;   // '삼성'·'신사'처럼 동 꼬리 없이 혼자 쓴 말은 지명으로 보지 않음(같은 문장에 '○○동'이 있으면 받음)
        dm.push({ k: m.k, v: ds });
      }
    }
    const gCodes = [];
    for (const m of gm) {
      let c = [];
      for (const v of m.v) { if (v.t === 'c') Object.keys(D.g).filter(x => D.g[x].city === v.city).forEach(x => c.push(x)); else c.push(v.code); }
      c = uniq(c);
      if (said.sd.length) { const f = c.filter(x => said.sd.indexOf(x.slice(0, 2)) >= 0); if (f.length) c = f; }
      const isCity = m.v.every(v => v.t === 'c');
      if (c.length > 1 && !isCity) {
        const ctxSd = uniq(dm.flatMap(x => x.v.map(v => v.code.slice(0, 2))));
        const f = ctxSd.length === 1 ? c.filter(x => x.slice(0, 2) === ctxSd[0]) : [];
        if (f.length === 1) c = f; else if (hint && hint.sido) { const f2 = c.filter(x => x.slice(0, 2) === hint.sido); if (f2.length === 1) c = f2; }
      }
      if (c.length > 1 && !isCity) { out.amb.push({ w: m.k, cands: c.map(x => ({ t: 'g', code: x, name: D.g[x].name, sido: D.g[x].sido })) }); continue; }
      c.forEach(x => gCodes.push(x)); out.words.push(m.k);
    }
    for (const m of dm) {
      let c = m.v.slice();
      const inG = c.filter(v => gCodes.some(g => g === v.code));
      if (inG.length) c = inG;
      else if (said.sd.length) { const f = c.filter(v => said.sd.indexOf(v.code.slice(0, 2)) >= 0); if (f.length) c = f; }
      if (uniq(c.map(v => v.code)).length > 1) {
        /* 같은 문장의 다른 동(하나로 정해진 것)과 같은 구 → 같은 시·도 */
        const others = dm.filter(x => x !== m && uniq(x.v.map(v => v.code)).length === 1).map(x => x.v[0].code);
        let f = c.filter(v => others.indexOf(v.code) >= 0);
        if (!f.length) f = c.filter(v => others.some(o => o.slice(0, 2) === v.code.slice(0, 2)));
        if (!f.length && hint) f = c.filter(v => (hint.gus || []).indexOf(v.code) >= 0);
        if (!f.length && hint && hint.sido) f = c.filter(v => v.code.slice(0, 2) === hint.sido);
        if (f.length && uniq(f.map(v => v.code)).length === 1) c = f;
      }
      let codes = uniq(c.map(v => v.code));
      /* 널리 쓰는 동네 이름(목동=서울 양천구 등, 예전 REGION_ALIAS)은 다른 문맥이 없으면 그곳으로 보고 '다른 곳이면 알려 달라'고 밝혀요 */
      if (codes.length > 1 && !said.sd.length && FAMOUS[m.k.replace(/동$/, '')] && codes.indexOf(FAMOUS[m.k.replace(/동$/, '')]) >= 0) { const fc = FAMOUS[m.k.replace(/동$/, '')]; c = c.filter(v => v.code === fc); codes = [fc]; out.assumed = (out.assumed || []).concat([{ w: m.k, code: fc }]); }
      if (codes.length > 1) { out.amb.push({ w: m.k, cands: codes.map(cd => { const v = c.find(x => x.code === cd); return { t: 'd', code: cd, gu: D.g[cd].name, sido: D.g[cd].sido, name: v.name, names: v.names.slice() }; }) }); continue; }
      const v = c[0];
      if (!out.dongs.some(x => x.code === v.code && x.name === v.name)) out.dongs.push({ code: v.code, gu: D.g[v.code].name, sido: D.g[v.code].sido, name: v.name, names: v.names.slice() });
      out.words.push(m.k);
    }
    /* 시('성남')와 그 시의 구('분당구')를 함께 말했으면 구만 */
    { const cities = uniq(gCodes.map(c => D.g[c].city).filter(Boolean)); for (const ct of cities) { const ins = gm.filter(x => x.v.every(v => v.t === 'g' && D.g[v.code] && D.g[v.code].city === ct)); if (ins.length) { const keep = ins.flatMap(x => x.v.map(v => v.code)); for (let i = gCodes.length - 1; i >= 0; i--) if (D.g[gCodes[i]].city === ct && keep.indexOf(gCodes[i]) < 0) gCodes.splice(i, 1); } } }
    /* 구를 말하고 그 구의 동도 말했으면 구는 상위 문맥(동만 찾기) — '강남구 삼성동' = 삼성동 */
    for (const code of uniq(gCodes)) if (!out.dongs.some(x => x.code === code)) out.gus.push({ code, name: D.g[code].name, sido: D.g[code].sido });
    // 세종은 시도와 시군구 이름이 같아 시도만 남는다. 하위 동이 있으면 동을 유지한다.
    if (said.sd.length === 1 && said.sd[0] === '36' && !out.dongs.length && !out.gus.length && !out.amb.length && D.g['36110']) {
      const { code, name, sido } = D.g['36110'];
      out.gus.push({ code, name, sido });
    }
    return out;
  }
  /** 지역 이름 글자: '삼성동과 청담동' · '압구정동·청담동·삼성동' · '서울 성동구' */
  function regionLabel(R, short) {
    if (!R) return '';
    const ds = (R.dongs || []).map(d => d.name), gs = (R.gus || []).map(g => (short ? '' : (g.sido || '').replace(/(특별시|광역시|특별자치시|특별자치도|도)$/, '').replace(/^(서울|부산|대구|인천|대전|울산|세종|경기|강원|충청|전북|전남|경상|제주).*$/, '$1') + ' ') + g.name);
    const all = ds.concat(gs).map(s => s.trim());
    if (!all.length) return '';
    if (all.length === 2) return J(all[0], '과/와') + ' ' + all[1];
    return all.join('·');
  }
  /** 동이 속한 구 이름(괄호 표기): '서울 강남구' */
  function regionParents(R) {
    const ps = uniq((R.dongs || []).map(d => `${(d.sido || '').replace(/(특별시|광역시|특별자치시|특별자치도)$/, '').replace(/^경기도$/, '경기')} ${d.gu}`.trim()));
    return ps.join('·');
  }

  /* ---------- ② 조건 읽기 ---------- */
  const NUMK = { 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
  const numOf = s => /^\d+$/.test(s) ? +s : NUMK[s] || null;
  const NW = '(\\d{1,2}|하나|한|두|둘|세|셋|네|넷|다섯|여섯|일곱|여덟|아홉|열)';
  const GE = /^(\s*(개|칸)?\s*(이상|넘는|넘게|넘어|초과|부터|이상인|이상이|이상으로|은\s*넘|짜리\s*이상))/;
  const LE = /^(\s*(개|칸)?\s*(이하|까지|미만|이내))/;
  const TYPE_KO = { apt: '아파트', villa: '빌라', offi: '오피스텔', house: '단독주택' };
  const TYPE_LONG = { apt: '아파트', villa: '빌라(연립·다세대)', offi: '오피스텔', house: '단독·다가구' };
  const DEAL_KO = { sale: '매매', jeonse: '전세', wolse: '월세' };
  const FEAT_KO = { terr: '테라스', gard: '정원', dup: '복층', ph: '펜트하우스' };
  function empty() { return { region: { dongs: [], gus: [] }, types: [], deal: [], budget: null, rent: null, area: null, rooms: null, baths: null, parking: null, built: null, noRebuild: false, feat: { any: [], all: [] }, notes: [] }; }
  const clone = Q => JSON.parse(JSON.stringify(Q || empty()));
  /** 방·욕실: '방 6개'·'방6개'·'방 여섯 개'·'6개 이상'·'방이 5개'·'5룸' → {n, op:'eq'|'ge'|'le'} */
  function countOf(f, word, prevHas) {
    const re = new RegExp(`(?:${word})\\s*(?:이|은|는|가|수|개수|개수는|개수가)?\\s*${NW}\\s*(?:개|칸)?`, 'g');
    let m, last = null;
    while ((m = re.exec(f))) last = m;
    if (!last && word === '방') { const r2 = new RegExp(`${NW}\\s*(?:개\\s*)?(?:룸|방)(?![가-힣])`).exec(f); if (r2) last = { 1: r2[1], index: r2.index, 0: r2[0] }; }
    if (!last && prevHas) { const r3 = new RegExp(`(?:^|\\s)${NW}\\s*개\\s*(이상|넘는|넘게|이하|까지|로|으로|짜리)?`).exec(f); if (r3 && !/(주차|대|화장실|욕실)/.test(f.slice(Math.max(0, r3.index - 6), r3.index + r3[0].length + 4))) last = { 1: r3[1], index: r3.index, 0: r3[0] }; }
    if (!last) return null;
    const n = numOf(last[1]); if (!(n >= 1 && n <= 12)) return null;
    const after = f.slice(last.index + last[0].length - (/(개|칸)$/.test(last[0]) ? 0 : 0));
    const op = GE.test(after) || GE.test(f.slice(last.index + String(last[0]).replace(/\s*(개|칸)\s*$/, '').length)) ? 'ge' : LE.test(after) ? 'le' : 'eq';
    return { n, op };
  }
  const RB_RX = /(오래된\s*)?(재건축|재개발|정비)[^.]{0,14}?(제외|빼|말고|아닌|안\s*되는|없는|피해)\S*/, RB_RX2 = /(제외|빼)\S*\s*(오래된\s*)?(재건축|재개발)\S*(\s*(아파트|단지))?/;
  const OFF = /(상관\s*없|상관\s*안|안\s*따져|빼\s*(줘|주세요|고|도)|없애|풀어|무시|아무래도|어느\s*쪽이든|괜찮아)/;
  /** 문장 → 바뀐 조건. prev = 앞 조건(쌓기·고치기·풀기), opt { asked: 'deal'|'region'|..., D(사전) } → { Q, changed:[글], off:[글], got:bool, amb, regionNew:bool } */
  function cityBudget(text,D) {
    const t = String(text||'');
    if (!/(전세|전셋집|매매)/.test(t) || !/(?:\d|[일이삼사오육칠팔구십열])\s*억/.test(t) ||
        /월세|수익|상가|토지|창고|공장|건물|분양권|입주권|지도|계약|실거래|시세|세금|대출|매도|사기|보증보험|비교|얼마|가능한가|올랐|갱신|반환|증여|청약/.test(t)) return false;
    const r=region(t,D || DICT);
    return r.sido.length===1 && !r.amb.length && !r.dongs.length && !r.gus.length;
  }
  function travel(text) {
    const m=/(?:^|\s)([가-힣0-9]{1,12}역)(?:까지|으로|에|에서)?\s*(?:대중교통으로?|차로|도보로?)?\s*(\d{1,3}|[이삼사오육칠팔구]?십[일이삼사오육칠팔구]?)\s*분/.exec(text);
    if (!m) return null;
    const n=x=>'영일이삼사오육칠팔구'.indexOf(x);
    const [a,b]=m[2].split('십');
    const minutes=Number(m[2]) || (n(a)||1)*10+n(b||'');
    return minutes>0 && minutes<=240 ? {station:m[1],minutes} : null;
  }
  function parse(text, prev, opt) {
    opt = opt || {};
    const D = opt.D || DICT, t = String(text || '').replace(/전셋집/g,'전세 집').replace(/(^|\s)열\s*억/g,'$110억'), f = t.replace(/\s+/g, ' '), fl = flatOf(t);
    const Q = clone(prev), ch = [], off = [];
    let got = false;
    /* 지역 */
    const R = region(t, D, prev && prev.region && (prev.region.dongs.length || prev.region.gus.length) ? { sido: ((prev.region.dongs[0] || prev.region.gus[0]) || {}).code ? String((prev.region.dongs[0] || prev.region.gus[0]).code).slice(0, 2) : '', gus: prev.region.dongs.map(d => d.code).concat(prev.region.gus.map(g => g.code)) } : null);
    const trip = travel(t);
    if (trip) { Q.commute=trip; got=true; }
    if (Q.commute && /(?:출퇴근|통근|시간|역).*(빼|제외|해제|상관없)/.test(t)) {delete Q.commute; got=true;}
    if (R.gus.length || R.dongs.length) delete Q.searchCity;
    else if (R.sido.length===1 && !R.amb.length && (cityBudget(t,D) || prev && prev.searchCity)) {
      const sd=D.sd.find(x=>x.p===R.sido[0]);
      if(sd){Q.searchCity=sd.short; Q.region={gus:[],dongs:[]};got=true;}
    }
    let amb = R.amb.length ? R.amb : null, regionNew = false;
    if (R.dongs.length || R.gus.length) {
      const had = Q.region.dongs.length || Q.region.gus.length;
      const addW = /(도\s*(넣|추가|같이|포함|봐|찾아|보여)|추가|까지|포함|더\s*넣|같이\s*봐|도\s*$|도요|도\s*같이)/.test(f);
      const delW = /(빼|제외|말고)/.test(f) && !/(재건축|재개발|정비|빌라|아파트|오피스텔|주택)/.test(f.replace(/(빼|제외|말고).*/, ''));
      if (had && delW && R.dongs.length + R.gus.length && !addW) {
        Q.region.dongs = Q.region.dongs.filter(d => !R.dongs.some(x => x.code === d.code && x.name === d.name));
        Q.region.gus = Q.region.gus.filter(g => !R.gus.some(x => x.code === g.code));
        off.push(regionLabel(R, 1) + ' 제외');
      } else if (had && addW) {
        R.dongs.forEach(d => { if (!Q.region.dongs.some(x => x.code === d.code && x.name === d.name)) Q.region.dongs.push(d); });
        R.gus.forEach(g => { if (!Q.region.gus.some(x => x.code === g.code)) Q.region.gus.push(g); });
        ch.push(regionLabel(R) + ' 추가');
      } else { Q.region = { dongs: R.dongs, gus: R.gus }; if (had) ch.push('지역 → ' + regionLabel(Q.region)); regionNew = true; }
      got = true;
    }
    /* 주택 종류(OR) — '재건축 예정 아파트는 제외'의 아파트는 종류가 아니라 재건축 조건이라 빼고 읽어요 */
    const ty = [], fT = flatOf(f.replace(RB_RX, ' ').replace(RB_RX2, ' '));
    if (/아파트/.test(fT)) ty.push('apt');
    if (/(빌라|연립|다세대|타운하우스)/.test(fT)) ty.push('villa');
    if (/오피스텔/.test(fT)) ty.push('offi');
    if (/(단독주택|단독|다가구|전원주택)/.test(fT)) ty.push('house');
    if (ty.length) {
      const neg = /(빼|제외|말고|없이)/.test(f), only = /(만|뿐)(\s|$|요|으로|로|보여|찾아)/.test(f), addT = /(도\s*(넣|포함|같이|봐|찾아|보여|괜찮)|포함|추가|도요|까지)/.test(f);
      if (neg && Q.types.length) {
        /* '빌라는 빼고 아파트만' — 뺄 말 앞의 종류만 뺌 */
        const negPart = f.split(/(빼|제외|말고|없이)/)[0], negT = ty.filter(x => new RegExp(TYPE_RX[x]).test(flatOf(negPart)));
        const rest = ty.filter(x => negT.indexOf(x) < 0);
        Q.types = (rest.length ? rest : Q.types.filter(x => negT.indexOf(x) < 0)); if (!Q.types.length) Q.types = rest;
        off.push(negT.map(x => TYPE_KO[x]).join('·') + ' 제외');
      } else if (addT && Q.types.length && !only) { ty.forEach(x => { if (Q.types.indexOf(x) < 0) Q.types.push(x); }); ch.push(ty.map(x => TYPE_KO[x]).join('·') + ' 추가'); }
      else { const old = Q.types.join(); Q.types = ty; if (old && old !== ty.join()) ch.push('종류 → ' + typesLabel(ty)); }
      got = true;
    }
    if (/고급/.test(fl) && Q.notes.indexOf('lux') < 0) { Q.notes.push('lux'); got = true; }
    /* 거래 */
    const dl = [];
    if (/(매매|매수|사려|살\s*집|구입|구매|사고\s*싶|살\s*수\s*있는|사서)/.test(f)) dl.push('sale');
    if (/전세/.test(fl)) dl.push('jeonse');
    if (/(월세|반전세)/.test(fl)) dl.push('wolse');
    if (dl.length) { const old = Q.deal.join(); Q.deal = /(도\s*(괜찮|좋|돼|봐)|도요)/.test(f) && Q.deal.length ? uniq(Q.deal.concat(dl)) : dl; if (old && old !== Q.deal.join()) ch.push('거래 → ' + Q.deal.map(x => DEAL_KO[x]).join('·')); got = true; }
    else if (opt.asked === 'deal' && /(다|모두|전부|상관\s*없|아무거나|다\s*괜찮|다\s*좋)/.test(f)) { Q.deal = ['sale', 'jeonse', 'wolse']; got = true; }
    if (dl.length && !Q.deal.includes('wolse')) Q.rent = null;
    /* 방·욕실 */
    const offRoom = /방\s*(수|개수)?\s*(는|은|도)?\s*/.test(f) && OFF.test(f) && !/(재건축|주차|예산)/.test(f);
    if (offRoom && Q.rooms) { Q.rooms = null; off.push('방 개수 조건 해제'); got = true; }
    else {
      const roomText = f.replace(/(?:^|\s)(원|투|쓰리|포|\d{1,2})\s*룸(?=\s|$|[,.!?]|으로|짜리|만|을)/g,
        (_,w) => ' 방 ' + (Number(w) || ({원:1, 투:2, 쓰리:3, 포:4})[w]) + '개');
      const rm = countOf(roomText, '방|침실|룸', !!Q.rooms || opt.asked === 'rooms');
      if (rm) { const old = Q.rooms ? Q.rooms.n + Q.rooms.op : ''; Q.rooms = rm; if (old && old !== rm.n + rm.op) ch.push('방 → ' + roomsLabel(rm)); got = true; }
    }
    if (/(화장실|욕실)/.test(f) && OFF.test(f) && Q.baths) { Q.baths = null; off.push('욕실 조건 해제'); got = true; }
    else { const bt = countOf(f, '화장실|욕실', false); if (bt) { Q.baths = bt; got = true; } }
    /* 주차(세대당) */
    if (/주차/.test(f) && OFF.test(f) && Q.parking) { Q.parking = null; off.push('주차 조건 해제'); got = true; }
    else { const pk = /(?:세대\s*당|가구\s*당|집\s*당)?\s*주차\s*(?:가|는|도|공간)?\s*(?:세대\s*당|가구\s*당)?\s*(\d+(?:\.\d+)?|한|두|세|네)\s*대\s*(이상|넘는|넘게)?/.exec(f);
      if (pk) { const n = /^\d/.test(pk[1]) ? +pk[1] : NUMK[pk[1]]; if (n > 0 && n <= 10) { Q.parking = { n, op: 'ge' }; got = true; } } }
    /* 예산(만원) — 주차·방 숫자와 섞이지 않게 금액 말만 */
    if (/(예산|가격|금액|돈)/.test(f) && OFF.test(f) && Q.budget) { Q.budget = null; off.push('예산 조건 해제'); got = true; }
    else if (GC()) {
      // 월세 1,500만원을 보증금으로도 읽지 않도록 월세 금액만 가린다.
      const monthly = /월세\s*(?:는|가)?\s*((?:\d{1,2},\d{3}|\d{1,5}))(?!\d|[,.]\d|\s*(?:억|천|년|개월|%|원)|\s*(?:만\s*원?)?\s*이상)\s*(?:만\s*원?)?/;
      const wr = monthly.exec(f);
      const ms = GC().moneys(t.replace(monthly, ' ')).filter(m => m.v >= 1000);
      const rg = /(\d+(?:\.\d+)?)\s*억?\s*(?:에서|~|-|–|부터)\s*(\d+(?:\.\d+)?)\s*억/.exec(t);
      if (rg) { Q.budget = { lo: Math.round(+rg[1] * 1e4), hi: Math.round(+rg[2] * 1e4) }; got = true; }
      else if (ms.length) {
        const m = ms[0], after = t.slice(m.i + m.s.length, m.i + m.s.length + 8);
        if (!/^\s*(짜리\s*)?(대출|소득|연봉)/.test(after)) {
          const lo = /^\s*(원\s*)?(이상|넘는|넘게|부터|초과)/.test(after);
          Q.budget = lo ? { lo: m.v, hi: null } : { lo: 0, hi: m.v }; got = true;
        }
      }
      const correction = !wr && prev && prev.rent && Q.deal.join() === 'wolse' &&
        /^\s*(\d{2,3})\s*(?:만\s*원?)?\s*(?:으?로)\s*(?:낮춰|줄여|내려|바꿔|올려)(?:\s*줘)?[.!?\s]*$/.exec(f);
      const cap = wr ? Number(wr[1].replace(',', '')) : correction ? +correction[1] : 0;
      if (cap > 0) { Q.rent = { hi: cap }; got = true; }
    }
    // 평형은 아파트 공급면적의 관용 표현. 전용 평수와 비주거 면적은 직접 환산.
    {
      const pu=Units && Units.read(f);
      const sa=/(?:전용\s*)?(\d{1,3}(?:\.\d+)?)\s*(?:㎡|m2|제곱미터|제곱)\s*(이상|넘는|이하|까지|대)?/i.exec(f) || /전용\s*(\d{2,3})(?![\d.]|\s*평)\s*(이상|넘는|이하|까지)?/.exec(f);
      const pa=/(\d+(?:\.\d+)?)\s*평(?:형)?\s*(이상|넘는|이하|까지|대)?/.exec(Units?Units.normalize(f):f);
      const direct=pu && (pu.exact || (Q.types.length>0 && !Q.types.includes('apt') && !/평형/.test(f)));
      const v=sa?+sa[1]:direct?Math.round(pu.py*330.58)/100:pu?pu.area:pa?Math.round(+pa[1]*2.48):0;
      const q=(sa||pa||[])[2]||'';
      if(v>=5 && v<=400){
        const r=!sa && !direct && pu && pu.range;
        const lo=r?r[0]-0.5:direct?v-0.5:Math.round(v*0.9),hi=r?r[1]+0.499:direct?v+0.5:Math.round(v*1.1);
        Q.area=/이상|넘는/.test(q)?{lo:r?lo:v,hi:null}:/이하|까지/.test(q)?{lo:0,hi:r?hi:v}:{lo,hi};
        if(!sa && pu){Q.area.py=pu.py;Q.area.direct=!!direct;Q.area.wide=q==='대';}
        got=true;
      }
    }
    /* 준공(사용승인) — 사용자가 연도·연수를 말했을 때만(임의 연식 제외 없음) */
    { const by = /(20\d\d|19\d\d)\s*년\s*(이후|이후에|부터|넘어서)\s*(지어진|준공|입주|사용승인|지은|완공)?/.exec(f), wy = /(\d{1,2})\s*년\s*(이내|안\s*된|미만|안쪽)\s*(신축|아파트|집|된|지어진)?/.exec(f);
      if (by) { Q.built = { after: +by[1] }; got = true; }
      else if (wy) { Q.built = { within: +wy[1] }; got = true; }
      else if (/(신축|새\s*아파트|새\s*집|새로\s*지은)/.test(f)) { Q.built = { within: 5, said: '신축' }; got = true; }
      else if (/준신축/.test(f)) { Q.built = { within: 10, said: '준신축' }; got = true; }
      if (/(연식|준공|오래된\s*것도|구축도)/.test(f) && OFF.test(f) && Q.built) { Q.built = null; off.push('준공 조건 해제'); got = true; } }
    /* 재건축 제외 — 공식 정비 단계(rz) 기준. '오래된'만으로 빼지 않음 */
    if (RB_RX.test(f) || RB_RX2.test(f)) { if (!Q.noRebuild) ch.push('재건축 진행 단지 제외'); Q.noRebuild = true; got = true; }
    else if (/(재건축|재개발)[^.]{0,8}(도\s*괜찮|도\s*돼|포함|상관없)/.test(f) && Q.noRebuild) { Q.noRebuild = false; off.push('재건축 제외 해제'); got = true; }
    /* 특화: 테라스·정원(마당)·복층·펜트하우스 — '테라스나 정원'은 둘 중 하나(OR), '테라스와 정원'은 둘 다 */
    { const fs0 = []; if (/테라스/.test(fl)) fs0.push('terr'); if (/(정원|마당|가든)/.test(fl)) fs0.push('gard'); if (/복층/.test(fl)) fs0.push('dup'); if (/(펜트하우스|펜트|탑층|꼭대기\s*층)/.test(f)) fs0.push('ph');
      if (fs0.length && OFF.test(f)) { Q.feat = { any: Q.feat.any.filter(x => fs0.indexOf(x) < 0), all: Q.feat.all.filter(x => fs0.indexOf(x) < 0) }; off.push(fs0.map(x => FEAT_KO[x]).join('·') + ' 조건 해제'); got = true; }
      else if (fs0.length) { const or = fs0.length > 1 && /(이나|나\s|또는|혹은|거나|든|이든)/.test(f) && !/(둘\s*다|모두|와\s|과\s|하고)/.test(f.replace(/(이나|나\s|또는|혹은)/g, '')); if (or) Q.feat.any = uniq(Q.feat.any.concat(fs0)); else Q.feat.all = uniq(Q.feat.all.concat(fs0)); got = true; } }
    /* 거르지 않는 말(참고로만): 학군·자녀 수·부모님 */
    if (/학군|학교/.test(fl) && Q.notes.indexOf('school') < 0) { Q.notes.push('school'); got = true; }
    { const k = /(자녀|아이|애)\s*(\d|한|두|세|네)\s*(명|명이)/.exec(f); if (k) { Q.kids = numOf(k[2]) || NUMK[k[2]]; got = true; } }
    if (/(부모님|어머니|아버지|시부모|장인|장모)[^.]{0,10}(같이|함께|모시)/.test(f) && Q.notes.indexOf('parents') < 0) { Q.notes.push('parents'); got = true; }
    return { Q, changed: ch, off, got, amb, regionNew, R };
  }
  const TYPE_RX = { apt: '아파트', villa: '(빌라|연립|다세대)', offi: '오피스텔', house: '(단독|다가구)' };
  function typesLabel(ty, long) {
    const K = long ? TYPE_LONG : TYPE_KO, a = (ty || []).map(x => K[x]);
    if (!a.length) return '집';
    if (a.length === 2) return J(a[0], '이나/나') + ' ' + a[1];
    return a.join('·');
  }
  const roomsLabel = r => r ? `방 ${r.n}개${r.op === 'ge' ? ' 이상' : r.op === 'le' ? ' 이하' : ''}` : '';
  const bathsLabel = r => r ? `욕실 ${r.n}개${r.op === 'ge' ? ' 이상' : r.op === 'le' ? ' 이하' : ''}` : '';
  const budgetLabel = (b, deal) => !b ? '' : `${(deal || []).length === 1 && deal[0] !== 'sale' ? '보증금 ' : ''}${b.lo && b.hi ? `${won(b.lo)}~${won(b.hi)}` : b.hi ? `${won(b.hi)} 이하` : `${won(b.lo)} 이상`}`;
  function areaLabel(a){
    if(!a)return '';
    const fmt=n=>Number(n.toFixed(2));
    const range=a.lo && a.hi ? (a.direct ? fmt((a.lo+a.hi)/2)+'㎡' : Math.round(a.lo)+'~'+Math.round(a.hi)+'㎡') : a.hi?fmt(a.hi)+'㎡ 이하':fmt(a.lo)+'㎡ 이상';
    if(!a.py)return '전용 '+range;
    return (a.direct?'전용 ':'')+a.py+(a.direct?'평':'평형')+(a.wide?'대':'')+(!a.lo?' 이하':!a.hi?' 이상':'')+' (전용 '+range+(a.direct?' 환산':' 추정')+')';
  }
  const builtLabel = (b, Y) => !b ? '' : b.after ? `${b.after}년 이후 준공` : `준공 ${b.within}년 이내${b.said ? `(‘${b.said}’을 ${Y ? Y - b.within + '년 이후 사용승인으로' : '이렇게'} 봤어요)` : ''}`;
  /** 조건 칩(사람이 읽는 한 줄 목록) */
  function chips(Q, Y) {
    const out = [];
    const rl = regionLabel(Q.region); if (rl) out.push(rl + (Q.region.dongs.length ? `(${regionParents(Q.region)})` : ''));
    out.push(Q.types.length ? typesLabel(Q.types, 1).replace(/이나 |나 /, '·') : '주택 종류 전체');
    out.push(Q.deal.length ? Q.deal.map(x => DEAL_KO[x]).join('·') : '거래 방식 미정');
    if (Q.rooms) out.push(Q.rooms.op === 'eq' ? `방 정확히 ${Q.rooms.n}개` : roomsLabel(Q.rooms));
    if (Q.baths) out.push(bathsLabel(Q.baths));
    if (Q.budget) out.push(budgetLabel(Q.budget, Q.deal)); if (Q.rent) out.push(`월세 ${Q.rent.hi}만 원 이하`);
    if (Q.area) out.push(areaLabel(Q.area));
    if (Q.parking) out.push(`세대당 주차 ${Q.parking.n}대 이상`);
    if (Q.built) out.push(builtLabel(Q.built, Y));
    if (Q.noRebuild) out.push('재건축 진행 단지 제외');
    if (Q.feat.any.length) out.push(Q.feat.any.map(x => FEAT_KO[x]).join(' 또는 '));
    if (Q.feat.all.length) out.push(Q.feat.all.map(x => FEAT_KO[x]).join('·'));
    return out;
  }
  /** 한 줄 요약(AI 요청에 넣는 '검색 조건' — 개인정보 없음) */
  const brief = Q => chips(Q).join(' · ');

  /* ---------- 의도 ---------- */
  const SEARCH_V = /(찾아|찾고|찾는|찾을|구해|구하|알아봐|알아보|보여|추천|골라|있어\?|있나|있을까|있는\s*(곳|데|단지)|목록|리스트|어디|볼\s*수|살\s*만한|살만한)/;
  const PLAN_W = /(개통|노선|GTX|착공|준공\s*예정|호선|[가-힣]선(\s|$|이|은|역)|역\s*도보|계획|발표|호재|확정|시세|실거래|얼마)/;
  const HOUSE_W = /(아파트|빌라|연립|다세대|오피스텔|단독|다가구|주택|집|매물|타운하우스)/;
  const STRUCT_W = /(방\s*\d|방\s*(한|두|세|네|다섯|여섯|일곱|여덟)\s*(개|칸)|\d\s*룸|침실|화장실\s*\d|욕실\s*\d|주차\s*\d|세대\s*당\s*주차|복층|테라스|정원|마당|펜트|재건축[^.]{0,10}(제외|빼|말고))/;
  const OTHER_TOPIC = /(양도세|취득세|종부세|재산세|증여|상속|대출|DSR|LTV|청약|가점|갈아타|팔고|매도|세금|분담금|전세\s*보증|보증보험|관리비)/;
  /** 새 문장이 '조건으로 집 찾기'인지: 구조 조건(방·욕실·주차·특화·재건축 제외) 또는 동 단위·여러 지역 + 집 + 찾는 말 */
  /* 단지 이름 속 낱말(우방1·라테라스청담·연세리버테라스·펜트힐캐스케이드)은 구조 조건이 아님(12/10 대량 시험 — '우방1 시세'가 '방 1개인 집 찾기'로 가던 것):
     구조 낱말이 다른 한글 바로 뒤에 붙어 있거나(우방1), 특화 낱말 뒤에 조사가 아닌 한글이 이어지면(펜트힐·테라스청담) 그 낱말을 이름으로 봄 */
  const NAME_EMB = /[가-힣A-Za-z](방\s*\d|테라스|펜트|복층|정원|마당)|(테라스|펜트(?!하우스)|복층|정원|마당)(?![이가은는을를도와과랑나에로의만]|있|딸|달|포함|하우스|\s|$|[,.?!])[가-힣A-Za-z]/g;
  function detect(text, D) {
    const t = String(text || '').replace(NAME_EMB, ' '), f = t.replace(/\s+/g, ' ');
    if (OTHER_TOPIC.test(f) || /팔\s*시기|언제\s*팔|언제\s*파는/.test(f)) return false;
    if (cityBudget(t,D)) return true;
    if (/(?:^|\s)(?:원|투|쓰리|포)룸(?:\s|$|[,.!?]|으로|짜리|만|을)/.test(f) &&
        /전세|월세|매매|찾아|구해/.test(f) && !/계약서|특약|시세|실거래|갱신|보증금.*반환/.test(f)) return true;
    const st = STRUCT_W.test(f), house = HOUSE_W.test(f), verb = SEARCH_V.test(f);
    if (st && (house || verb || /(방|복층|테라스|펜트)/.test(f))) return true;
    if (!house || PLAN_W.test(f)) return false;   // 교통·계획·시세 질문은 그 경로로(구조 조건이 있으면 위에서 이미 받음)
    const R = region(t, D || DICT);
    const multi = R.dongs.length + R.gus.length + R.amb.length;
    if ((R.dongs.length || R.amb.some(a => a.cands[0].t === 'd')) && verb) return true;
    if (multi && verb && /다세대|연립|빌라|다가구|단독주택|오피스텔/.test(f) &&
        /매매\s*\d[\d,.]*\s*(?:억|만)/.test(f) && !/분양권|입주권|재개발|재건축/.test(f)) return true;
    if (multi && verb && /아파트/.test(f) && !/평(?:형)?대/.test(f) && Units && Units.read(f))return true;
    if (multi >= 2 && verb) return true;
    // '찾아줘'가 없는 동 단위 복수 유형 월세 검색도 같은 조건 검색으로.
    if (R.dongs.length && /아파트/.test(f) && /오피스텔/.test(f) &&
        /월세\s*\d[\d,]*\s*만\s*원?\s*(이하|이내|까지)[.!?\s]*$/.test(f)) return true;
    if (/(빌라|연립|다세대|오피스텔|단독)/.test(f) && /(이나|나\s|또는|혹은)/.test(f) && verb) return true;   // 종류 OR
    return false;
  }
  /** 대화가 이어지는 중 이 문장을 받을지: 조건이 바뀌었거나, 결과·후보·이유·그래프를 묻는 말 */
  const FOLLOW = /(보여|목록|후보|리스트|더\s*봐|더\s*보|왜\s*(빠|없|안\s*나|제외|뺐)|빠졌|빠진|그래프|실거래|가격\s*변화|시세|지도|다시\s*(찾|보|정리)|조건\s*(정리|다시|확인)|몇\s*(곳|개|단지))/;

  /* ---------- ③ 후보 만들기·조건 검사 ---------- */
  const ymdNum = s => +String(s || '').replace(/\D/g, '').slice(0, 8) || 0;
  const ymdKo = v => { const s = String(v || ''); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : s.length >= 6 ? `${s.slice(0, 4)}.${s.slice(4, 6)}` : ''; };
  const keyOf = (dong, jibun, name) => `${dong}|${jibun || ''}|${name || ''}`;
  /** 공개 자료 → 후보 행. files = { gu, price(price/{구}.json), villa, offi, meta(sNN.json units — 칸 9 있는 것), fac(fac/sNN.json), rent, rentV, struct } */
  function rowsOf(files) {
    const gu = files.gu, rows = [];
    const metaIx = {}; ((files.meta && files.meta.units) || files.metaUnits || []).forEach(u => { if (u[0] === gu && u[9] && typeof u[9] === 'object') { const k = keyOf(u[1], u[8], u[2]); if (!metaIx[k]) metaIx[k] = u[9]; } });
    const facU = (files.fac && files.fac.u) || {};
    const P = files.price || null;
    if (P && Array.isArray(P.units)) {
      const g = new Map();
      for (const u of P.units) { if (u[0] !== gu) continue; const k = keyOf(u[1], u[8], u[2]); let r = g.get(k); if (!r) { r = { kind: 'apt', gu, dong: u[1], name: u[2], jibun: u[8], key: k, types: [], n: 0 }; g.set(k, r); } r.types.push({ a: +u[4], band: u[3], n: u[5] || 0, tr: Array.isArray(u[11]) ? u[11].map(x => ({ d: x[0], a: x[1], f: x[2], p: x[3], direct: x[4] === 1 })) : [] }); r.n += u[5] || 0; }
      for (const r of g.values()) {
        const m = metaIx[r.key] || {}; r.by = m.by || null; r.hh = m.hh || null; r.rz = m.rz !== undefined ? m.rz : undefined; r.school = Array.isArray(m.sc) ? m.sc[0] : (m.schn || [])[0] || '';
        const fk = facU[`${gu}|${r.dong}|${r.jibun}`] || facU[`${gu}|${r.dong}|${r.jibun}|${r.name}`];
        r.park = fk && Array.isArray(fk.pk) && fk.pk[3] != null ? +fk.pk[3] : null; r.parkAt = fk ? fk.at : '';
        rows.push(r);
      }
    }
    const V = files.villa || null;
    if (V && Array.isArray(V.b)) for (const b of V.b) {
      const types = {}; (b.tr || []).forEach(x => { const a = Math.round(+x[2] * 10) / 10; (types[a] = types[a] || { a, tr: [] }).tr.push({ d: x[0], p: x[1], a: +x[2], f: x[4] }); });
      if (!Object.keys(types).length && b.a) types[b.a] = { a: +b.a, tr: b.p ? [{ d: b.dt, p: b.p, a: +b.a, f: b.f }] : [] };
      const nm = String(b.n || '').replace(/\([\d\-]+\)$/, '').trim();
      rows.push({ kind: 'villa', vt: b.t || '', raw: b.n || '', gu, dong: b.d, name: nm && !/^\(?[\d\-]+\)?$/.test(nm) ? nm : `${b.d} ${b.j} 빌라`, jibun: b.j, key: keyOf(b.d, b.j, b.n), types: Object.values(types), n: (b.tr || []).length, by: b.y || null, rz: undefined, park: null });
    }
    const O = files.offi || null;
    if (O && Array.isArray(O.units)) for (const u of O.units) {
      const tr = (u.t || []).map(x => ({ d: x[0], a: x[1], f: x[2], p: x[3], direct: x[4] === 1 })), types = {};
      tr.forEach(x => { const a = Math.round(+x.a); (types[a] = types[a] || { a: +x.a, tr: [] }).tr.push(x); });
      if (!tr.length) types[Math.round(u.a)] = { a: +u.a, tr: [] };
      rows.push({ kind: 'offi', gu, dong: u.d, name: u.n, jibun: u.j, key: keyOf(u.d, u.j, u.n), types: Object.values(types), n: tr.length, by: u.by || null, rz: undefined, park: null, jl: u.jl || [], wr: u.wr || [] });
    }
    /* 전월세 계약(아파트 rent/{구}, 빌라 rent/v/{구}): [동, 이름, 평형, 지번, 전용, …, 10 계약 [연월일, 전용, 층, 보증금, 월세, …]] */
    const addRent = (RF, kind) => { if (!RF || !Array.isArray(RF.units)) return; const ix = {}; rows.filter(r => r.kind === kind).forEach(r => { ix[`${r.dong}|${r.jibun}`] = ix[`${r.dong}|${r.jibun}`] || []; ix[`${r.dong}|${r.jibun}`].push(r); });
      for (const u of RF.units) { const rs = ix[`${u[0]}|${u[3]}`] || []; const r = rs.find(x => x.name === u[1]) || (rs.length === 1 ? rs[0] : null); if (!r) continue; r.rent = (r.rent || []).concat((u[10] || []).map(c => ({ d: c[0], a: +c[1], f: c[2], dep: +c[3], mon: +c[4] || 0 }))); r.rentAt = RF.to || ''; } };
    addRent(files.rent, 'apt'); addRent(files.rentV, 'villa');
    /* 구조 자료(구조 DB) — 있으면 붙이고 없으면 미확인 */
    const S = files.struct && files.struct.u ? files.struct : null;
    for (const r of rows) {
      r.st = S ? (S.u[r.key] || S.u[`${r.dong}|${r.jibun}|`] || null) : null; r.stAt = S ? S.at || '' : '';
      /* 단지 칸 b: 세대당 주차(K-apt 공식 등록 또는 건축물대장 총괄표제부 총주차대수 ÷ 세대수 — 출처 칸 src.park_hh). K-apt 단지 시설(fac)에 없을 때만 채워요 */
      const sb = S && S.b ? (S.b[r.key] || null) : null;
      if (sb && r.park == null && sb.park_hh != null && +sb.park_hh > 0) { r.park = +sb.park_hh; r.parkAt = S.at || ''; r.parkSrc = sb.src && sb.src.park_hh === 'hub' ? '건축물대장' : 'K-apt'; }
      r.href = r.kind === 'apt' ? `mine/?d=${encodeURIComponent([gu, r.dong, r.jibun || '', r.name].join('|'))}&from=hq` : r.kind === 'villa' ? `mine/?t=v&vg=${gu}&vb=${encodeURIComponent([r.dong, r.jibun, r.raw].join('|'))}&from=hq` : `mine/?t=o&og=${gu}&ob=${encodeURIComponent([r.dong, r.jibun].join('|'))}&from=hq`;
    }
    return rows;
  }
  /** 한 타입의 최근 실거래(직거래 빼고, 기준 달에서 12개월 안) */
  function recentOf(ty, toYm) {
    const lim = toYm ? +(String(+String(toYm).slice(0, 4) - 1) + String(toYm).slice(4, 6) + '00') : 0;
    const tr = (ty.tr || []).filter(x => !x.direct && x.p > 0).sort((a, b) => ymdNum(b.d) - ymdNum(a.d));
    const last = tr[0] || null;
    return { last, inYear: last && ymdNum(last.d) >= lim ? last : null };
  }
  /* 칸 단위 판정 */
  const cmp = (v, c) => c.op === 'ge' ? v >= c.n : c.op === 'le' ? v <= c.n : v === c.n;
  /* 거래 타입 ↔ 구조 타입: 엔진 scripts/structure.py 와 같은 규칙(근사·가장 가까운 타입 연결 금지, engine #168 PR #247).
     ① 0.005㎡ 안으로 같은 타입이 하나 ② 없으면 0.011㎡ 안 후보가 하나이고 0.03㎡ 안에 다른 타입이 없을 때(대장 반올림 차이)만.
     같은 면적 행이 둘 이상이면 어느 쪽인지 모르므로 미확인(null). */
  const stOf = (r, ty) => {
    const x = +ty.a; if (!r.st || !(x > 0)) return null;
    const L = (Array.isArray(r.st) ? r.st : [r.st]).filter(s => s && +s.a > 0);
    const near = d => L.filter(s => Math.abs(+s.a - x) <= d + 1e-9);
    const ex = near(0.005); if (ex.length) return ex.length === 1 ? ex[0] : null;
    const c = near(0.011); return c.length === 1 && near(0.03).length === 1 ? c[0] : null;
  };
  /** 후보 하나 검사 → { st:'ok'|'unk'|'no', why:[{k, st, t}], best(가장 맞는 타입), price(최근 거래) } */
  function check(r, Q, env) {
    env = env || {};
    const Y = env.year || +String(env.today || '').slice(0, 4) || new Date().getFullYear(), toYm = env.toYm || '';
    const rowC = [];
    /* 지역 */
    const inR = (Q.region.dongs || []).some(d => d.code === r.gu && (d.names || [d.name]).indexOf(r.dong) >= 0) || (Q.region.gus || []).some(g => g.code === r.gu);
    rowC.push({ k: 'region', st: inR ? 'ok' : 'no', t: inR ? `${r.dong}` : `요청한 지역(${regionLabel(Q.region, 1)}) 밖(${r.dong})` });
    /* 종류 */
    if (Q.types.length) { const ok = Q.types.indexOf(r.kind) >= 0; rowC.push({ k: 'type', st: ok ? 'ok' : 'no', t: ok ? TYPE_KO[r.kind] : `주택 종류가 ${TYPE_LONG[r.kind]}` }); }
    /* 준공 */
    if (Q.built) { if (!r.by) rowC.push({ k: 'built', st: 'unk', t: '준공 연도 자료 없음' }); else { const lo = Q.built.after || (Y - Q.built.within); rowC.push({ k: 'built', st: r.by >= lo ? 'ok' : 'no', t: `${r.by}년 준공${r.by >= lo ? '' : ` — ${lo}년 이후 조건에 안 맞음`}` }); } }
    /* 재건축 진행(공식 정비 단계) */
    if (Q.noRebuild) {
      if (r.kind !== 'apt') rowC.push({ k: 'rebuild', st: 'ok', t: '아파트 재건축 대상 아님' });
      else if (r.rz === undefined) rowC.push({ k: 'rebuild', st: 'unk', t: '공식 정비 단계 자료와 아직 연결 안 됨' });
      else if (r.rz) rowC.push({ k: 'rebuild', st: 'no', t: `공식 정비 단계 진행 중(${r.rz.n || '정비구역'}${r.rz.ym ? ` · ${String(r.rz.ym).slice(0, 4)}년 ${+String(r.rz.ym).slice(4, 6)}월 기준` : ''})` });
      else rowC.push({ k: 'rebuild', st: 'ok', t: '공식 정비 단계 없음' });
    }
    /* 세대당 주차 */
    if (Q.parking) { if (r.park == null) rowC.push({ k: 'parking', st: 'unk', t: r.kind === 'apt' ? '세대당 주차 자료 없음(K-apt 미등록)' : '세대당 주차 자료 없음' }); else rowC.push({ k: 'parking', st: r.park >= Q.parking.n ? 'ok' : 'no', t: `세대당 주차 ${r.park.toFixed(2)}대${r.park >= Q.parking.n ? '' : ` — ${Q.parking.n}대 이상 조건에 안 맞음`}` }); }
    /* 타입 단위: 면적·예산·방·욕실·특화 — 어느 한 타입이라도 모두 맞으면 맞음 */
    const deal = Q.deal.length ? Q.deal : ['sale'];
    const tys = (r.types || []).map(ty => {
      const c = [];
      if (Q.area) { const ok = (!Q.area.lo || ty.a >= Q.area.lo) && (!Q.area.hi || ty.a <= Q.area.hi); c.push({ k: 'area', st: ok ? 'ok' : 'no', t: `전용 ${ty.a}㎡${ok ? '' : ' — 면적 조건 밖'}` }); }
      const rc = recentOf(ty, toYm);
      if (Q.budget || Q.rent) {
        const okS = deal.indexOf('sale') >= 0 && Q.budget ? (rc.inYear ? ((!Q.budget.hi || rc.inYear.p <= Q.budget.hi) && (!Q.budget.lo || rc.inYear.p >= Q.budget.lo) ? 'ok' : 'no') : 'unk') : null;
        let okR = null;
        if ((deal.indexOf('jeonse') >= 0 || deal.indexOf('wolse') >= 0)) {
          const lim = toYm ? +(String(+String(toYm).slice(0, 4) - 1) + String(toYm).slice(4, 6) + '00') : 0;
          const rs = (r.kind === 'offi' ? (r.jl || []).map(x => ({ d: x[0], a: +x[1], dep: +x[3], mon: 0 })).concat((r.wr || []).map(x => ({ d: x[0], a: +x[1], dep: +x[3], mon: +x[4] }))) : (r.rent || [])).filter(x => Math.abs(x.a - ty.a) <= 1 && ymdNum(x.d) >= lim);
          const want = rs.filter(x => (deal.indexOf('jeonse') >= 0 && !x.mon) || (deal.indexOf('wolse') >= 0 && x.mon));
          if (!want.length) okR = 'unk'; else okR = want.some(x => (!Q.budget || ((!Q.budget.hi || x.dep <= Q.budget.hi) && (!Q.budget.lo || x.dep >= Q.budget.lo))) && (!Q.rent || !x.mon || x.mon <= Q.rent.hi)) ? 'ok' : 'no';
        }
        const st = [okS, okR].filter(Boolean); const s = st.indexOf('ok') >= 0 ? 'ok' : st.indexOf('unk') >= 0 ? 'unk' : 'no';
        c.push({ k: 'budget', st: s, t: s === 'unk' ? (okS === 'unk' ? '최근 1년 거래가 없어 가격 확인 못 함' : '최근 1년 전월세 계약이 없어 가격 확인 못 함') : rc.inYear && okS ? `최근 매매 ${won(rc.inYear.p)}(${ymdKo(rc.inYear.d)})${s === 'no' ? ' — 예산 밖' : ''}` : s === 'no' ? '최근 계약 금액이 예산 밖' : '예산 안 계약 있음' });
      }
      const sx = stOf(r, ty);
      if (Q.rooms) { const v = sx && sx.rooms != null ? +sx.rooms : null; c.push(v == null ? { k: 'rooms', st: 'unk', t: '방 개수 미확인' } : { k: 'rooms', st: cmp(v, Q.rooms) ? 'ok' : 'no', t: `방 ${v}개${sx.src ? `(${sx.src})` : ''}` }); }
      if (Q.baths) { const v = sx && sx.baths != null ? +sx.baths : null; c.push(v == null ? { k: 'baths', st: 'unk', t: '욕실 수 미확인' } : { k: 'baths', st: cmp(v, Q.baths) ? 'ok' : 'no', t: `욕실 ${v}개` }); }
      const fv = k => sx && sx[k] != null ? !!sx[k] : null;
      if (Q.feat.any.length) { const vs = Q.feat.any.map(fv); c.push(vs.some(v => v === true) ? { k: 'feat', st: 'ok', t: Q.feat.any.filter((x, i) => vs[i]).map(x => FEAT_KO[x]).join('·') + ' 있음' } : vs.every(v => v === false) ? { k: 'feat', st: 'no', t: Q.feat.any.map(x => FEAT_KO[x]).join('·') + ' 없음' } : { k: 'feat', st: 'unk', t: Q.feat.any.map(x => FEAT_KO[x]).join('·') + ' 여부 미확인' }); }
      if (Q.feat.all.length) { const vs = Q.feat.all.map(fv); c.push(vs.every(v => v === true) ? { k: 'feat', st: 'ok', t: Q.feat.all.map(x => FEAT_KO[x]).join('·') + ' 있음' } : vs.some(v => v === false) ? { k: 'feat', st: 'no', t: Q.feat.all.filter((x, i) => vs[i] === false).map(x => FEAT_KO[x]).join('·') + ' 없음' } : { k: 'feat', st: 'unk', t: Q.feat.all.map(x => FEAT_KO[x]).join('·') + ' 여부 미확인' }); }
      const st = c.some(x => x.st === 'no') ? 'no' : c.some(x => x.st === 'unk') ? 'unk' : 'ok';
      return { ty, c, st, rc };
    });
    const rank = { ok: 0, unk: 1, no: 2 };
    const pick = tys.slice().sort((a, b) => rank[a.st] - rank[b.st] || a.c.filter(x => x.st === 'no').length - b.c.filter(x => x.st === 'no').length || (b.ty.n || b.ty.tr.length) - (a.ty.n || a.ty.tr.length))[0] || { c: [], st: Q.rooms || Q.baths || Q.area || Q.budget ? 'unk' : 'ok', ty: null, rc: { last: null, inYear: null } };
    const why = rowC.concat(pick.c);
    const st = why.some(x => x.st === 'no') ? 'no' : why.some(x => x.st === 'unk') ? 'unk' : 'ok';
    const lastAll = (r.types || []).map(ty => recentOf(ty, toYm).last).filter(Boolean).sort((a, b) => ymdNum(b.d) - ymdNum(a.d))[0] || null;
    return { st, why, best: pick.ty, price: pick.rc && (pick.rc.inYear || pick.rc.last) || lastAll };
  }
  /** 조건 → 결과 { ok:[], unk:[], no:[], unkBy:{k:n}, noBy:{k:n}, total } — 지역 밖 후보는 처음부터 넣지 않음 */
  function search(Q, rows, env) {
    const R = { ok: [], unk: [], no: [], unkBy: {}, noBy: {}, total: 0 };
    for (const r of rows || []) {
      const inR = (Q.region.dongs || []).some(d => d.code === r.gu && (d.names || [d.name]).indexOf(r.dong) >= 0) || (Q.region.gus || []).some(g => g.code === r.gu);
      if (!inR) continue;
      const c = check(r, Q, env), x = { r, c };
      if (Q.types.length && Q.types.indexOf(r.kind) < 0) { R.other = (R.other || 0) + 1; continue; }   // 다른 종류는 처음부터 후보가 아님(뺀 곳 숫자에 넣지 않음)
      R.total++;
      R[c.st].push(x);
      c.why.forEach(w => { if (w.st === 'unk' && c.st === 'unk') R.unkBy[w.k] = (R.unkBy[w.k] || 0) + 1; if (w.st === 'no') R.noBy[w.k] = (R.noBy[w.k] || 0) + 1; });
    }
    const ord = (a, b) => (b.r.n || 0) - (a.r.n || 0) || String(a.r.name).localeCompare(String(b.r.name), 'ko');
    R.ok.sort(ord); R.unk.sort(ord); R.no.sort(ord);
    return R;
  }
  const K_KO = { rooms: '방 개수', baths: '욕실 수', parking: '세대당 주차', built: '준공 연도', rebuild: '정비 단계', budget: '최근 가격', feat: '테라스·정원·복층 여부', area: '면적' };
  const NO_KO = { region: '지역', type: '주택 종류', rooms: '방 개수', baths: '욕실 수', parking: '세대당 주차', built: '준공 연도', rebuild: '재건축 진행', budget: '예산 밖', feat: '특화 없음', area: '면적' };

  /* ---------- ④ 대화 ---------- */
  /** 대화 상태 S = { on, Q, asked, at, consent, R(마지막 결과 요약) } */
  function want(Q) {
    if (!(Q.region.dongs.length || Q.region.gus.length)) return 'region';
    if (Q.types.length === 1 && Q.types[0] === 'house') return 'house';
    if (!Q.deal.length) return 'deal';
    return '';
  }
  const ASK = {
    region: { t: '어느 동네에서 찾으세요? 동 이름이나 구 이름을 알려 주세요(여러 곳도 괜찮아요).', why: '이걸 여쭤보는 이유: 동네에 따라 후보와 가격이 완전히 달라져서, 말씀하신 곳의 실거래만 골라 보여 드리려고요', quick: [] },
    deal: { t: '매매로 찾으세요, 전세나 월세도 괜찮으세요?', why: '이걸 여쭤보는 이유: 매매는 실거래 매매가, 전세·월세는 보증금·월세 계약으로 찾아서 맞는 집과 가격이 달라져요', quick: [['~매매로 찾아요', '매매'], ['~전세로 찾아요', '전세'], ['~월세로 찾아요', '월세'], ['~매매·전세·월세 다 괜찮아요', '다 괜찮아요']] }
  };
  /** 특화 글자: '테라스나 정원'(하나라도) · '테라스와 정원'(모두) */
  function featLabel(Q) {
    const a = Q.feat.any.map(x => FEAT_KO[x]), b = Q.feat.all.map(x => FEAT_KO[x]);
    const or = a.length > 1 ? a.slice(0, -1).map(x => J(x, '이나/나')).join(' ') + ' ' + a[a.length - 1] : a[0] || '';
    const and = b.length > 1 ? b.slice(0, -1).map(x => J(x, '과/와')).join(' ') + ' ' + b[b.length - 1] : b[0] || '';
    return [or, and].filter(Boolean).join(', ');
  }
  /** 처음 알아들은 내용 한두 문장(대표 원고 #168 11:05Z (4) 모양) */
  function heardLine(Q, P) {
    const fl = featLabel(Q), rl = regionLabel(Q.region, 1), what = [Q.rooms ? roomsLabel(Q.rooms) + '인' : '', Q.baths ? bathsLabel(Q.baths) + '인' : '', fl ? J(fl, '이/가') + ' 있는' : ''].filter(Boolean).join(' ');
    const ty = typesLabel(Q.types);
    const s1 = `${rl ? rl + '에서 ' : ''}${what ? what + ' ' : ''}${J(Q.notes.indexOf('lux') >= 0 && Q.types.indexOf('villa') >= 0 && Q.types.length === 1 ? '고급 빌라' : ty, '을/를')} 찾고 계시네요.`;
    const n = Q.region.dongs.length + Q.region.gus.length;
    const s2 = n >= 2 ? `${n === 2 ? '두' : n === 3 ? '세' : n + '곳의'} ${Q.region.gus.length ? '곳을' : '동을'} 함께 살펴볼게요.`.replace('곳의 동을', '곳을') : n === 1 ? '' : '';
    const s3 = Q.rooms || Q.baths || Q.feat.any.length || Q.feat.all.length ? `${Q.rooms ? '방 개수' : Q.baths ? '욕실 수' : '테라스·정원·복층 같은 구조'}는 평형만으로 확정할 수 없어 실제 확인 가능한 자료를 기준으로 찾아야 해요.` : '';
    return [s1,areaLabel(Q.area), s2, s3].filter(Boolean).join(' ');
  }
  /** 참고로만 쓰는 말(거르지 않음)에 대한 한 줄 */
  function noteLines(Q) {
    const out = [];
    if (Q.notes.indexOf('lux') >= 0) out.push('‘고급’은 정해진 기준이 없어 거르지 않았어요. 예산이나 면적을 말씀해 주시면 그 조건으로 좁혀 드려요.');
    if (Q.notes.indexOf('school') >= 0) out.push('‘학군 좋은 곳’은 사람마다 기준이 달라 거르지 않고, 단지마다 가까운 중학교 이름을 함께 보여 드려요.');
    if (Q.kids) out.push(`자녀 ${Q.kids}명은 참고로만 기억해 둘게요 — 방 개수는 말씀하신 조건${Q.rooms ? `(${roomsLabel(Q.rooms)})` : ''}으로만 찾아요.`);
    if (Q.notes.indexOf('parents') >= 0) out.push('부모님과 함께 사신다는 점은 참고로 기억해 둘게요 — 방·욕실 수나 1층·엘리베이터 같은 조건을 더 말씀해 주시면 그대로 반영해요.');
    return out;
  }
  /** 결과 → 화면 메시지(hy 'ai' 모양 — 내 비서 화면 그대로, 다른 화면은 t 글만) */
  function resultMsgs(S, R, env, opt) {
    opt = opt || {};
    const Q = S.Q, Y = env.year || +String(env.today || '').slice(0, 4) || new Date().getFullYear();
    const structQ = !!(Q.rooms || Q.baths || Q.feat.any.length || Q.feat.all.length);
    const structK = Q.rooms ? `방 ${Q.rooms.n}개${Q.rooms.op === 'ge' ? ' 이상' : ''}` : Q.baths ? bathsLabel(Q.baths) : featLabel(Q);
    const KK = Object.assign({}, K_KO, { feat: (featLabel(Q) || '특화') + ' 여부' });
    const noData = !env.structOn;
    const nOk = R.ok.length, nUnk = R.unk.length, cnt = L => { const a = L.filter(x => x.r.kind === 'apt').length, v = L.filter(x => x.r.kind === 'villa').length, o = L.filter(x => x.r.kind === 'offi').length; return [a ? `아파트 ${a}단지` : '', v ? `빌라 ${v}곳` : '', o ? `오피스텔 ${o}곳` : ''].filter(Boolean).join(' · ') || '0곳'; };
    const P = [];
    const ukK = Object.keys(R.unkBy).sort((a, b) => R.unkBy[b] - R.unkBy[a]).map(k => KK[k] || k).slice(0, 2).join('·');
    const okRest = `지역·주택 종류${Q.deal.length ? '·거래' : ''}${Q.budget ? '·예산' : ''}`;
    /* 첫 문단(화면에 바로 보임) = 핵심 숫자: 확인된 곳 몇 곳 + 확인 못 한 후보 몇 곳. 설명·조건은 [더 보기] 안 */
    if (opt.list && (nOk || nUnk)) {
      P.push(nOk ? `조건에 모두 맞는 ${cnt(R.ok)} 가운데 거래가 많은 곳부터 보여 드려요.` : `**${ukK} 미확인 후보 ${cnt(R.unk)}** 가운데 거래가 많은 곳부터 보여 드려요. ${J(ukK, '이/가')} 확인된 집이 아니에요 — ${okRest} 조건만 맞아요.`);
    } else if (structQ && !nOk) {
      P.push(`**${J(structK, '이/가')} 확인된 집은 아직 0곳이에요.**${nUnk ? ` ${ukK}만 확인 못 한 후보는 ${cnt(R.unk)}이에요(${okRest} 조건은 맞아요).` : ''}`);
      P.push(noData ? `집예보에 방 개수·구조 자료(주택형·평면 자료)가 아직 들어오지 않아, ${Q.rooms || Q.baths ? J(structK.replace(/\s*이상$/, ''), '이/가') + ' 맞는지' : J(structK, '이/가') + ' 있는지'} 확인할 수 없어요. 평형(면적)만으로 짐작하지 않았어요.` : '구조 자료가 있는 곳 가운데에는 조건에 맞는 집이 없었어요.');
    }
    else if (nOk) P.push(`**조건에 모두 맞는 집 ${cnt(R.ok)}이에요.**${nUnk ? ` ${ukK}만 확인 못 한 후보도 ${cnt(R.unk)} 있어요.` : ''}`);
    else if (!R.total) P.push(`**${regionLabel(Q.region, 1)}에서 ${typesLabel(Q.types)} 실거래 기록을 찾지 못했어요.**`);
    else P.push(`**조건에 모두 맞는 것으로 확인된 집은 아직 0곳이에요.**${nUnk ? ` ${ukK}만 확인 못 한 후보는 ${cnt(R.unk)}이에요(${okRest} 조건은 맞아요).` : ''}`);
    P.push(`확인한 조건: ${chips(Q, Y).join(' · ')}`);
    if (R.no.length && !opt.list) {
      const ks = Object.keys(R.noBy).filter(k => k !== 'region' && k !== 'type').sort((a, b) => R.noBy[b] - R.noBy[a]).slice(0, 3).map(k => `${NO_KO[k] || k} ${R.noBy[k]}곳`);
      if (ks.length) P.push(`조건에 안 맞아 뺀 곳: ${ks.join(' · ')}. ‘○○는 왜 빠졌어?’라고 물으시면 이유를 알려 드려요.`);
    }
    if (!opt.list) noteLines(Q).forEach(x => P.push(x));
    P.push('※ 국토교통부에 신고된 실거래로 찾은 단지·건물이에요. 지금 매물로 나와 있는지는 집예보가 모으지 않아, 중개사무소에서 따로 확인해야 해요.');
    const show = opt.list ? (nOk ? R.ok : R.unk) : nOk ? R.ok : [];
    let tbl = null;
    if (show.length) {
      tbl = { cap: nOk ? '조건에 모두 맞는 곳(거래 많은 순 · 추천 아님)' : `${Object.keys(R.unkBy).map(k => KK[k] || k).slice(0, 2).join('·')} 미확인 후보(거래 많은 순 · 추천 아님)`, head: ['단지·건물', '최근 실거래', nOk ? (structQ ? '확인된 구조' : '준공') : '확인 못 한 것'],
        rows: show.slice(0, 8).map(x => { const p = x.c.price; return [`${x.r.name} (${x.r.dong} · ${TYPE_KO[x.r.kind]}${Q.notes.indexOf('school') >= 0 && x.r.school ? ` · 가까운 중학교 ${x.r.school}` : ''})`, p ? `${won(p.p)} · ${Units?Units.label(p.a,x.r.kind==='apt'):'전용 '+Math.round(p.a)+'㎡'} · ${ymdKo(p.d)}` : '최근 거래 없음', (nOk ? (structQ ? x.c.why.filter(w => ['rooms', 'baths', 'feat'].indexOf(w.k) >= 0).map(w => w.t) : [x.r.by ? `${x.r.by}년` : '']) : x.c.why.filter(w => w.st === 'unk').map(w => w.t)).filter(Boolean).join(', ') || '-']; }) };
    }
    const quick = [];
    if (!opt.list && nUnk && !nOk) quick.push(['~확인 못 한 후보도 보여줘', `${ukK} 미확인 후보 보기`]);
    if (S.lastNo) { const nm = S.lastNo.replace(/^\S+(동|\d+가)\s/, ''); quick.push(['~' + J(S.lastNo, '은/는') + ' 왜 빠졌어?', `${nm.length > 12 ? nm.slice(0, 12) + '…' : nm} 왜 빠졌나`]); }
    if ((!Q.budget || !Q.area) && !opt.list && Q.notes.indexOf('lux') < 0) P.splice(P.length - 1, 0, `${[!Q.budget ? '예산' : '', !Q.area ? '면적' : ''].filter(Boolean).join('·')}을 말씀해 주시면 앞 조건은 그대로 두고 더 좁혀 드려요.`);
    const links = [];
    show.slice(0, 2).forEach(x => links.push({ t: `${x.r.name} 실거래·그래프`, href: x.r.href + '&hq=' + hqParam(Q) }));
    if (!Q.types.length || Q.types.includes('apt')) {
      links.push({ t: '아파트 후보 지도 보기', href: mapUrl(Q) });
    }
    if (!opt.list && nUnk && !nOk) P.push(`${ukK} 미확인 후보를 보여 드릴까요?`);   // 마지막 짧은 질문(화면에 바로 보임)
    const text = P.join('\n\n');
    return [{ hy: { kind: 'ai', t: text, tbl, links, quick: quick.length ? quick : null, asOf: env.asOf ? [env.asOf] : [], src: [{ t: '국토교통부 실거래가 공개시스템' }] }, t: text.replace(/\*\*/g, ''), quick: quick.length ? quick : null }];
  }
  /** 'OO는 왜 빠졌어?' → 그 단지 조건별 판정 */
  function whyMsg(S, rows, name, env) {
    const Q = S.Q, nf = flatOf(name).replace(/(아파트|단지|빌라)$/, '');
    const inR = rows.filter(r => (Q.region.dongs || []).some(d => d.code === r.gu && (d.names || [d.name]).indexOf(r.dong) >= 0) || (Q.region.gus || []).some(g => g.code === r.gu));
    /* 이름 앞의 동 이름('삼성동 아이파크'·'압구정 현대6차')은 떼고 그 동 안에서 찾기 */
    const allD = uniq(rows.map(r => r.dong)), fN = flatOf(name);
    const dn = allD.filter(d => fN.indexOf(d) === 0 || fN.indexOf(d.replace(/(동|\d+가)$/, '').replace(/동$/, '')) === 0 && d.replace(/(동|\d+가)$/, '').length >= 2);
    let nm = fN; dn.forEach(d => { nm = nm.replace(new RegExp('^' + d), '').replace(new RegExp('^' + d.replace(/(동|\d+가)$/, '')), ''); }); nm = nm.replace(/(아파트|단지)$/, '') || nf;
    const pool = (dn.length ? inR.filter(r => dn.indexOf(r.dong) >= 0) : inR);
    const hit = pool.filter(r => flatOf(r.name) === nm)[0] || pool.filter(r => flatOf(r.name).indexOf(nm) >= 0).sort((a, b) => a.name.length - b.name.length)[0];
    if (!hit) {
      const out = rows.filter(r => flatOf(r.name).indexOf(nm) >= 0 && (!dn.length || dn.indexOf(r.dong) >= 0))[0] || rows.filter(r => flatOf(r.name).indexOf(nm) >= 0)[0];
      const qn = `‘${name}’${J(name, '은/는').slice(name.length)}`, qn2 = `‘${name}’${J(name, '을/를').slice(name.length)}`;
      const t = out ? `${qn} 말씀하신 지역(${regionLabel(Q.region, 1)}) 밖(${out.dong})이라 처음부터 넣지 않았어요. 지역을 넓히시려면 ‘${out.dong}도 넣어줘’라고 말씀해 주세요.` : `${qn2} ${regionLabel(Q.region, 1)}의 실거래 자료에서 찾지 못했어요. 이름을 조금 다르게(동 이름과 함께) 적어 주시면 다시 찾아볼게요.`;
      return [{ hy: { kind: 'ai', t }, t }];
    }
    const c = check(hit, Q, env), ok = c.why.filter(w => w.st === 'ok').map(w => w.t), unk = c.why.filter(w => w.st === 'unk').map(w => w.t), no = c.why.filter(w => w.st === 'no').map(w => w.t);
    const nmK = `${hit.dong} ${hit.name}`, q = (w, pr) => `‘${w}’${J(w, pr).slice(w.length)}`;
    let t;
    if (c.st === 'ok') t = `${q(nmK, '은/는')} 빠지지 않았어요 — 조건에 모두 맞는 목록에 있어요(${ok.join(' · ')}).`;
    else if (c.st === 'unk') t = `${q(nmK, '은/는')} 빠진 게 아니라, 확인 못 한 조건이 있어 ‘미확인 후보’로 따로 모아 두었어요.\n\n- 확인 못 한 것: ${unk.join(' · ')}\n- 맞는 조건: ${ok.join(' · ') || '없음'}\n\n${unk.some(x => /방 개수/.test(x)) ? '방 개수는 평형만으로 짐작하지 않아요. 같은 단지라도 타입·리모델링에 따라 다를 수 있어 공식 평면 자료나 중개사무소에서 확인해야 해요.' : ''}`.trim();
    else t = `${q(nmK, '은/는')} 이 조건 때문에 뺐어요.\n\n- 안 맞는 조건: ${no.join(' · ')}${unk.length ? `\n- 확인 못 한 것: ${unk.join(' · ')}` : ''}\n- 맞는 조건: ${ok.join(' · ') || '없음'}\n\n이 조건을 바꾸시면 다시 찾아 드려요.`;
    return [{ hy: { kind: 'ai', t, links: [{ t: `${hit.name} 실거래·그래프`, href: hit.href + '&hq=' + hqParam(Q) }] }, t }];
  }
  /** 실거래·가격 변화 질문 → 후보별 최근 거래(표) + 단지 화면(그래프) 링크 */
  function tradeMsgs(S, R, env) {
    const L = (R.ok.length ? R.ok : R.unk).slice(0, 6);
    if (!L.length) { const t = '조건에 맞는 후보가 없어 보여 드릴 실거래가 없어요. 조건을 조금 넓혀 볼까요?'; return [{ hy: { kind: 'ai', t }, t }]; }
    const rows = [];
    L.forEach(x => { const ty = x.c.best || (x.r.types || [])[0]; const tr = ty ? (ty.tr || []).filter(y => !y.direct && y.p > 0).sort((a, b) => ymdNum(b.d) - ymdNum(a.d)).slice(0, 2) : []; tr.forEach((y, i) => rows.push([i ? '' : `${x.r.name} (${x.r.dong})`, `${ymdKo(y.d)} · 전용 ${Math.round(y.a)}㎡`, won(y.p)])); if (!tr.length) rows.push([`${x.r.name} (${x.r.dong})`, '최근 거래 없음', '-']); });
    const t = `${R.ok.length ? '조건에 맞는' : '조건(방 개수 등 미확인 포함)에 맞는'} 후보의 최근 실거래예요. 가격 변화 그래프는 단지 화면에서 기간별로 볼 수 있어요.\n\n※ 지나간 신고 거래예요. 지금 매물 가격(호가)과는 달라요.`;
    return [{ hy: { kind: 'ai', t, tbl: { cap: '최근 실거래(직거래 제외, 최신순)', head: ['단지·건물', '계약일·면적', '금액'], rows: rows.slice(0, 12) }, links: L.slice(0, 3).map(x => ({ t: `${x.r.name} 가격 그래프`, href: x.r.href + '&hq=' + hqParam(S.Q) })), src: [{ t: '국토교통부 실거래가 공개시스템' }] }, t }];
  }
  /** 지도 주소: map/?hq=<조건> — 지도 화면이 같은 함수(parseUrl → search)로 걸러요 */
  function mapUrl(Q) { return 'map/?hq=' + hqParam(Q); }
  /** 조건 → 주소 칸 글자(지도·단지 화면이 fromUrl 로 되살림) */
  function hqParam(Q) {
    const o = { d: Q.region.dongs.map(d => d.code + ':' + d.names.join('+')), g: Q.region.gus.map(g => g.code), t: Q.types, l: Q.deal, b: Q.budget ? [Q.budget.lo || 0, Q.budget.hi || 0] : null, m: Q.rent ? Q.rent.hi : undefined, r: Q.rooms ? [Q.rooms.n, Q.rooms.op] : null, w: Q.baths ? [Q.baths.n, Q.baths.op] : null, p: Q.parking ? Q.parking.n : null, a: Q.area ? [Q.area.lo || 0, Q.area.hi || 0] : null, py: Q.area && Q.area.py ? [Q.area.py,+Q.area.direct,+Q.area.wide]:undefined, y: Q.built || null, x: Q.noRebuild ? 1 : 0, f: Q.feat };
    return encodeURIComponent(JSON.stringify(o));
  }
  function fromUrl(s, D) {
    D = D || DICT; let o = null; try { o = JSON.parse(decodeURIComponent(String(s || ''))); } catch (e) { try { o = JSON.parse(String(s || '')); } catch (e2) { return null; } }
    if (!o || typeof o !== 'object') return null;
    const Q = empty();
    (o.d || []).forEach(x => { const [code, nm] = String(x).split(':'); const names = String(nm || '').split('+').filter(Boolean); if (D && D.g[code] && names.length) Q.region.dongs.push({ code, gu: D.g[code].name, sido: D.g[code].sido, name: names.length > 1 ? names[0].replace(/\d+가$/, '') : names[0], names }); });
    (o.g || []).forEach(c => { if (D && D.g[c]) Q.region.gus.push({ code: c, name: D.g[c].name, sido: D.g[c].sido }); });
    Q.types = (o.t || []).filter(x => TYPE_KO[x]); Q.deal = (o.l || []).filter(x => DEAL_KO[x]);
    if (o.b) Q.budget = { lo: +o.b[0] || 0, hi: +o.b[1] || null }; if (o.r) Q.rooms = { n: +o.r[0], op: o.r[1] }; if (o.w) Q.baths = { n: +o.w[0], op: o.w[1] };
    if (Number.isFinite(Number(o.m)) && Number(o.m) > 0) Q.rent = { hi: Number(o.m) };
    if (o.p) Q.parking = { n: +o.p, op: 'ge' }; if (o.a) Q.area = { lo: +o.a[0] || 0, hi: +o.a[1] || null }; if(Q.area && Array.isArray(o.py) && +o.py[0]>0 && +o.py[0]<=500)Object.assign(Q.area,{py:+o.py[0],direct:!!o.py[1],wide:!!o.py[2]}); if (o.y) Q.built = o.y; Q.noRebuild = !!o.x; if (o.f) Q.feat = { any: o.f.any || [], all: o.f.all || [] };
    return Q;
  }
  /** 이 대화에서 결과를 내기 전 필요한 자료 — 구 코드 목록 */
  const gusOf = Q => uniq(Q.region.dongs.map(d => d.code).concat(Q.region.gus.map(g => g.code)));
  /** 대화 한 번: text, S(앞 상태 또는 null), env { D, today, load(gu) → Promise<files>, structOn } → { S, msgs, handled } — 받지 않을 문장이면 handled false */
  async function turn(text, S, env) {
    env = env || {}; const D = env.D || DICT; const t = String(text || '').trim();
    const active = S && S.on && S.Q;
    if (active && /^(?:방금|아까|앞에서)?\s*(?:말한|얘기한|말했던)?\s*조건(?:으로|을)?\s*(?:다시\s*)?(?:정리|요약)해\s*줘[.!?]*$/.test(t)) {
      const c=S.Q.commute;
      const tx=[S.Q.searchCity,...chips(S.Q),c && c.station+'까지 '+c.minutes+'분 희망(이동 시간 미검증)'].filter(Boolean).join(' · ');
      return {S,msgs:[{hy:{kind:'lead',t:tx},t:tx}],handled:true};
    }
    const fresh = !active && detect(t, D);
    let P = null;
    if (active) {
      P = parse(t, S.Q, { asked: S.asked, D });
      const follow = FOLLOW.test(t) || (S.asked && P.got) || (S.asked === 'region' && P.amb);
      const newSearch = detect(t, D) && P.regionNew && !/(도|추가|포함)/.test(t);
      if (!P.got && !follow && !P.amb) return { S, msgs: [], handled: false };
      if (OTHER_TOPIC.test(t) && !P.got) return { S, msgs: [], handled: false };
      if (newSearch && !S.asked) { /* 새 검색: 앞 조건 중 지역만 바꾸고 나머지는 이어 가요(대표 지시 — 추가 조건을 잊지 않기) */ }
    } else if (fresh) {
      P = parse(t, null, { D });
      S = { on: 1, Q: P.Q, asked: null, at: Date.now() };
    } else return { S, msgs: [], handled: false };
    const prevQ = active ? clone(S.Q) : null;
    S.Q = P.Q; S.at = Date.now();
    const msgs = [];
    /* '○○는 왜 빠졌어?'·'실거래 그래프' — 단지 이름 속 동 이름(삼성동 아이파크)을 지역 바꾸기로 읽지 않음: 조건은 앞 그대로 */
    const whyQ = active && /왜\s*(빠|없|안\s*나|제외|뺐)|빠졌|빠진/.exec(t);
    if (whyQ || (active && /(실거래|가격\s*변화|그래프|시세\s*흐름)/.test(t) && !P.changed.length)) { S.Q = prevQ; P = { Q: prevQ, changed: [], off: [], got: false, amb: null, regionNew: false }; }
    /* 같은 이름 동네 되묻기 */
    if (P.amb && P.amb.length) {
      const a = P.amb[0];
      S.asked = 'region'; S.ambW = a.w;
      const lab = c => c.t === 'd' ? `${(c.sido || '').replace(/(특별시|광역시|특별자치시|특별자치도)$/, '')} ${c.gu} ${c.name}` : `${(c.sido || '').replace(/(특별시|광역시|특별자치시|특별자치도)$/, '')} ${c.name}`;
      const tq = `‘${a.w}’은 ${a.cands.slice(0, 4).map(lab).join(', ')}에 모두 있어요. 어느 곳인가요?`;
      msgs.push({ hy: { kind: 'ask', t: (fresh ? heardLine(S.Q) + ' ' : '') + tq, why: '이걸 여쭤보는 이유: 같은 이름의 동네가 여러 곳이라, 맞는 곳의 실거래만 골라야 결과가 정확해요', quick: a.cands.slice(0, 4).map(c => ['~' + lab(c), lab(c)]) }, t: tq });
      return { S, msgs, handled: true };
    }
    const need = want(S.Q);
    const trip=S.Q.commute;
    const travelNote=trip ? trip.station+'까지 '+trip.minutes+'분 이내는 희망 조건이에요. 실제 이동 시간은 확인하지 못해 검색에 반영하지 않았어요.' : '';
    if (need==='region' && (S.Q.searchCity || trip)) {
      S.asked='region';
      const tx=[S.Q.searchCity,...chips(S.Q),travelNote,'어느 구나 동을 먼저 살펴볼까요?'].filter(Boolean).join(' · ');
      msgs.push({hy:{kind:'ask',t:tx},t:tx});
      return { S, msgs, handled:true };
    }
    if (travelNote) msgs.push({hy:{kind:'lead',t:travelNote},t:travelNote});
    if (need === 'house') {
      S.asked = null;
      const tx = `단독·다가구는 국토교통부가 건물 이름·지번 없이 동 단위로만 실거래를 공개해서, 조건에 맞는 집을 한 채씩 골라 드릴 수 없어요. ${regionLabel(S.Q.region, 1)}의 단독·다가구 거래량과 전월세 흐름은 볼 수 있어요 — 아파트·빌라도 함께 찾아볼까요?`;
      msgs.push({ hy: { kind: 'ai', t: tx, quick: [['~아파트나 빌라도 같이 찾아줘', '아파트·빌라도 찾기']] }, t: tx });
      return { S, msgs, handled: true };
    }
    if (need) {
      S.asked = need;
      const A = ASK[need];
      const lead = fresh || P.regionNew ? heardLine(S.Q) : (P.changed.concat(P.off).length ? `${P.changed.concat(P.off).join(' · ')} — 반영했어요.` : '');
      msgs.push({ hy: { kind: 'ask', t: (lead ? lead + ' ' : '') + A.t, why: A.why, quick: A.quick.length ? A.quick : null }, t: (lead ? lead + ' ' : '') + A.t, why: A.why, quick: A.quick.length ? A.quick : null });
      return { S, msgs, handled: true };
    }
    S.asked = null;
    /* 자료 받기 → 검사 */
    let rows = [], miss = [];
    try { const gs = gusOf(S.Q), fs = await Promise.all(gs.map(g => env.load ? env.load(g, S.Q).catch(() => null) : null)); fs.forEach((F, i) => { if (F && (F.price || F.villa || F.offi)) rows = rows.concat(rowsOf(F)); else miss.push(gs[i]); }); } catch (e) { rows = []; miss = gusOf(S.Q); }
    /* 자료를 못 받은 것(수집 실패·연결 끊김)을 '0곳'처럼 말하지 않아요 */
    if (miss.length && !rows.length) {
      const tx = `${regionLabel(S.Q.region, 1)} 실거래 자료를 지금 불러오지 못했어요(0곳이라는 뜻이 아니에요). 잠시 뒤 다시 물어봐 주세요 — 말씀하신 조건(${chips(S.Q).join(' · ')})은 그대로 기억해 둘게요.`;
      return { S, msgs: [{ hy: { kind: 'ai', t: tx }, t: tx }], handled: true };
    }
    /* 방·욕실·특화 값이 하나라도 확인된 구조 자료가 있을 때만 '자료 있음' — 타입 목록만 있고 값이 모두 미확인(null)이면 '자료 없음'과 같게 말해요 */
    const structOn = rows.some(r => (Array.isArray(r.st) ? r.st : r.st ? [r.st] : []).some(s => s && (s.rooms != null || s.baths != null || s.terr != null || s.gard != null)));
    const E2 = Object.assign({}, env, { structOn, toYm: env.toYm || '' });
    const R = search(S.Q, rows, E2);
    S.R = { ok: R.ok.length, unk: R.unk.length, no: R.no.length, total: R.total };
    if (whyQ) {
      const name = t.slice(0, whyQ.index).replace(/(는|은|이|가|도)\s*$/, '').replace(/^(그럼|그런데|근데|아니)\s*/, '').trim();
      return { S, msgs: whyMsg(S, rows, name, E2), handled: true };
    }
    if (/(실거래|가격\s*변화|그래프|시세\s*흐름)/.test(t) && !P.changed.length) return { S, msgs: tradeMsgs(S, R, E2), handled: true };
    const list = /(보여|목록|후보|리스트|미확인)/.test(t) && !P.changed.length && !P.off.length;
    /* 더한·바꾼·푼 조건 한 줄(앞 조건은 그대로) — 조건 칩 비교 */
    let lead = '';
    if (!fresh && prevQ) {
      const a0 = chips(prevQ, 0), a1 = chips(S.Q, 0), add = a1.filter(x => a0.indexOf(x) < 0), gone = a0.filter(x => a1.indexOf(x) < 0 && !/^(거래 방식 미정|주택 종류 전체)$/.test(x));
      const parts = (add.length ? [`${add.filter(x => !/^(거래 방식 미정|주택 종류 전체)$/.test(x)).join(' · ')}`] : []).filter(Boolean).concat(gone.length && !add.length ? [`${gone.join(' · ')} 조건을 풀었어요`] : []);
      if (parts.length && !(prevQ.deal.length === 0 && add.length === 1 && /^(매매|전세|월세|매매·전세·월세)$/.test(add[0]))) lead = `${parts[0]}${gone.length && !add.length ? '' : ' — 반영했어요'}. 앞에서 말씀하신 조건은 그대로 두었어요.`;
    }
    const firstNo = R.no.find(x => x.c.why.some(w => w.st === 'no' && w.k !== 'region' && w.k !== 'type') && !/^\(|빌라$/.test(x.r.name));
    S.lastNo = firstNo ? `${firstNo.r.dong} ${firstNo.r.name}` : '';
    if (lead) msgs.push({ hy: { kind: 'lead', t: lead }, t: lead });
    resultMsgs(S, R, E2, { list }).forEach(m => msgs.push(m));
    return { S, msgs, handled: true, R };
  }
  /** 화면 공통 자료 받기(내 비서·검색창·지도가 같은 것): o = { DATA(…/data/), get(키, 주소) → Promise<json>, IX(index.json), units(시·도 id) → Promise<units>(있으면 — 준공·정비 단계·학교) }
      구마다 필요한 파일만: 아파트 실거래·빌라·오피스텔, 시·도 점수 자료(준공·재건축·학군 조건일 때), K-apt 주차(주차 조건일 때), 전월세(전세·월세 예산일 때), 구조 DB(있으면 — 없으면 404 → 미확인) */
  function webEnv(o) {
    const IX = o.IX || {}, sdOf = gu => { const g = (IX.sgg || {})[gu]; return g ? (IX.sido || []).find(x => x.name === g.sido) || null : null; };
    const opt = p => o.get('hq:' + p, o.DATA + p).catch(() => null), to = String(IX.dataTo || '').replace(/\D/g, '').slice(0, 6);
    return { today: o.today || '', toYm: to, asOf: to ? `국토교통부 실거래 ${to.slice(0, 4)}년 ${+to.slice(4, 6)}월 신고분까지` : '',
      load: async (gu, Q) => {
        const ty = Q.types.length ? Q.types : ['apt', 'villa', 'offi'], sd = sdOf(gu), rentQ = (Q.deal || []).some(x => x !== 'sale') && (Q.budget || Q.rent), A = ty.indexOf('apt') >= 0;
        const [price, villa, offi, meta, fac, rent, rentV, struct] = await Promise.all([
          A ? opt('price/' + gu + '.json') : null, ty.indexOf('villa') >= 0 ? opt('villa/' + gu + '.json') : null, ty.indexOf('offi') >= 0 ? opt('offi/' + gu + '.json') : null,
          A && sd && o.units && (Q.built || Q.noRebuild || (Q.notes || []).indexOf('school') >= 0) ? Promise.resolve(o.units(sd.id)).then(u => (u ? { units: u } : null)).catch(() => null) : null,
          A && sd && Q.parking ? opt('fac/' + sd.id + '.json') : null,
          A && rentQ ? opt('rent/' + gu + '.json') : null, ty.indexOf('villa') >= 0 && rentQ ? opt('rent/v/' + gu + '.json') : null,
          opt('struct/' + gu + '.json')
        ]);
        return { gu, price, villa, offi, meta, fac, rent, rentV, struct };
      } };
  }
  /** 앞 대화가 묻는 중인지(2시간 넘으면 만료 — guide-core askStale 과 같은 기준) */
  function alive(S) { if (!S || !S.on) return false; const G = GC(); return !(G && G.askStale && G.askStale(S.at)); }

  const API = { cityBudget, webEnv, hqParam, dict, setDict, region, regionLabel, parse, detect, chips, brief, typesLabel, roomsLabel, rowsOf, check, search, turn, alive, mapUrl, fromUrl, gusOf, empty, resultMsgs, whyMsg, FOLLOW, TYPE_KO, get DICT() { return DICT; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_HQ = API;
})(typeof window !== 'undefined' ? window : globalThis);
