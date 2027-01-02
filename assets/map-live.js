/* 지도 빈 곳 채우기(대표 12/28 21:09 '카카오 실시간 조회로 표시, 일단 모든 데이터 채우자') — 좌표 자료가 없는 건물(빌라·오피스텔·구분상가·아파트)을
   지금 보고 있는 동네만 카카오 지도 주소 찾기에 바로 물어 점을 찍어요.
   지키는 것: ① 받은 좌표는 이 화면(메모리)에서만 쓰고 저장하지 않음(기기 저장소·서버·파일 어디에도) ② 국토교통부가 지번을 공개한 거래만(가려진 통건물·단독·토지는 대상 아님)
             ③ 찾은 주소의 지번·동이 똑같고 그 동 가까이일 때만 — 아니면 점을 찍지 않음 ④ 한 번 방문에 물어보는 수를 정해 두고, 오류가 이어지면 멈춤
   계산은 브라우저 없이도 시험할 수 있게 나눔(tools/map-live-test.js). window.JDJ_MAPLIVE */
(function (root) {
  'use strict';
  const CAP = 500, CONC = 4, ERR_MAX = 5, NEAR = 0.045;               // 한 번 방문 최대 500곳 · 동시에 4곳 · 동 가운데에서 위도 0.045도(약 5km) 안
  const NEAR_RI = 0.14;                                              // 읍·면·리는 넓어서 약 15km
  const nz = s => String(s == null ? '' : s).replace(/\s+/g, '');
  /** '135-9' → {san:false, m:135, s:9} · '산10-2' → {san:true,…} · 숫자 지번이 아니면 null(블록·가린 지번 '1**' 포함) */
  function lot(j) { const m = /^(산)?\s*(\d{1,5})(?:-(\d{1,5}))?$/.exec(String(j == null ? '' : j).trim()); return m && +m[2] > 0 ? { san: !!m[1], m: +m[2], s: +(m[3] || 0) } : null; }
  const lotTxt = l => (l.san ? '산 ' : '') + l.m + (l.s ? '-' + l.s : '');
  const keyOf = (code, dong, jibun) => { const l = lot(jibun); return l ? [code, nz(dong), lotTxt(l)].join('|') : ''; };
  /** 물어볼 주소: '서울특별시 강남구 청담동 135-9' */
  const query = w => [w.sido, w.sgg, w.dong, lotTxt(lot(w.jibun))].filter(Boolean).join(' ');
  function near(c, lat, lng, r) { if (!c) return false; const dy = c.lat - lat, dx = (c.lng - lng) * Math.cos(lat * Math.PI / 180); return Math.sqrt(dx * dx + dy * dy) <= r; }
  /** 주소 찾기 결과 중 '같은 동·같은 지번'이고 그 동 가까이인 것 하나 → {lat, lng} | null. 서로 다른 곳이 둘 이상이면 null(단정하지 않음) */
  function pick(docs, w) {
    const l = lot(w.jibun); if (!l) return null; const hit = [];
    for (const d of docs || []) {
      const a = d && d.address; if (!a) continue;
      if ((String(a.mountain_yn) === 'Y') !== l.san || +a.main_address_no !== l.m || +(a.sub_address_no || 0) !== l.s) continue;
      const dn = nz(a.region_3depth_name), want = nz(w.dong); if (!dn || dn !== want) continue;
      const lat = +(a.y || d.y), lng = +(a.x || d.x); if (!(lat > 32 && lat < 39.5 && lng > 123 && lng < 132.5)) continue;
      /* 시·군·구가 같아야 함: 법정동 코드 앞 다섯 자리, 또는 (코드가 바뀐 지역) 시·군·구 이름(중구·동구처럼 여러 도시에 있어 동 가운데를 알 때만). 동 가운데를 알면 거리까지(12/28 독립 QA #937 — 좌표만 가까우면 다른 구도 받던 것) */
      const gu = nz(w.sgg), sameGu = String(a.b_code || '').slice(0, 5) === String(w.code) || (!!gu && !!w.center && nz(a.region_2depth_name) === gu), ri = /[읍면]/.test(want);
      if (!sameGu || (w.center && !near(w.center, lat, lng, ri ? NEAR_RI : NEAR))) continue;
      hit.push({ lat, lng });
    }
    if (!hit.length) return null;
    return hit.every(h => near(hit[0], h.lat, h.lng, 0.0005)) ? hit[0] : null;
  }
  /** 화면에 걸친 동: 동 가운데 표 rows({'구|동': [경도, 위도]}) 와 화면 상자 bb, 이미 위치가 있는 건물들(items: {code, dong, lat, lng}) → Map('구|동' → {lat, lng} 가운데) */
  function dongsIn(bb, gus, rows, items) {
    const out = new Map(), set = new Set(gus), cen = k => { const p = rows && rows[k]; return Array.isArray(p) ? { lng: +p[0], lat: +p[1] } : null; };
    for (const it of items || []) if (set.has(it.code) && it.lat >= bb.s && it.lat <= bb.n && it.lng >= bb.w && it.lng <= bb.e) { const k = it.code + '|' + it.dong; if (!out.has(k)) out.set(k, cen(k) || { lat: it.lat, lng: it.lng }); }
    const px = 0.006, py = 0.005;                                    // 동 가운데가 화면 밖 약 500m 안이면 걸친 것으로 봄
    for (const k in rows || {}) { const g = k.split('|')[0]; if (!set.has(g) || out.has(k)) continue; const c = cen(k); if (c && c.lat >= bb.s - py && c.lat <= bb.n + py && c.lng >= bb.w - px && c.lng <= bb.e + px) out.set(k, c); }
    return out;
  }
  /** 묻는 일꾼: ask(주소) → Promise<{st:'OK'|'ZERO_RESULT'|'ERROR', docs}>. found(목록) 은 새로 찾은 것이 있을 때(모아서) 불림 */
  function make(o) {
    const ask = o.ask, found = o.found || (() => {}), cap = o.cap || CAP, conc = o.conc || CONC, XY = new Map(), Q = [];
    let used = 0, run = 0, err = 0, off = false, fresh = [], tm = null;
    const flush = () => { tm = null; if (!fresh.length) return; const a = fresh; fresh = []; found(a); };
    const later = () => { if (!tm) tm = setTimeout(flush, 350); };
    function pump() {
      while (!off && run < conc && Q.length && used < cap) {
        const w = Q.shift(); run++; used++;
        Promise.resolve().then(() => ask(query(w), w)).then(r => {
          const st = r && r.st; if (st !== 'OK' && st !== 'ZERO_RESULT') throw new Error(String(st || 'ERROR'));
          err = 0; const p = st === 'OK' ? pick(r.docs, w) : null; XY.set(w.key, p || 0); if (p) { fresh.push(w); later(); }
        }).catch(() => { XY.delete(w.key); if (++err >= ERR_MAX) { off = true; Q.length = 0; } })
          .then(() => { run--; if (!run && !Q.length) { clearTimeout(tm); tm = null; flush(); } pump(); });
      }
    }
    return {
      /** 이미 찾은 위치 → {lat, lng} | 0(못 찾음) | undefined(아직) */
      get: key => { const v = XY.get(key); return v === 'wait' ? undefined : v; },
      /** 보고 있는 곳이 바뀌면 아직 안 물어본 줄은 버리고 새 목록으로 */
      want(list) { for (const w of Q) XY.delete(w.key); Q.length = 0; for (const w of list) { if (!w.key || XY.has(w.key)) continue; XY.set(w.key, 'wait'); Q.push(w); } pump(); return Q.length + run; },
      /** 아직 안 물어본 줄을 모두 버림(확대를 풀거나 다른 보기로 바꾼 때) — 이미 나간 물음만 끝까지 */
      stop() { for (const w of Q) XY.delete(w.key); Q.length = 0; },
      stat: () => ({ used, wait: Q.length + run, off: off || used >= cap, n: [...XY.values()].filter(v => v && v !== 'wait').length })
    };
  }
  /** 우리 전국 건물 자리 자료로 찾기 — 배경지도가 무엇이든 됨(대표 2027-01-02 '카카오 좌표에 의존하지 않는 자체 위치 자료').
      at({code, dong, jibun}) → Promise<[{lat, lng}…] | null>: 공식 필지번호가 똑같은 건물들의 자리. [] = 그 지번에 건물 자리가 없음, null = 자료를 못 받음(없음으로 치지 않고 오류).
      한 지번의 건물들이 서로 떨어져 있으면 pick 이 null — 어느 건물인지 고르지 않음. 동·지번·가까움 검사는 카카오 답과 똑같이 pick 이 함 */
  function lotAsk(at) {
    return (q, w) => Promise.resolve(at({ code: w.code, dong: w.dong, jibun: w.jibun })).then(L => {
      if (!Array.isArray(L)) throw new Error('건물 자리 자료를 못 받음'); const l = lot(w.jibun);
      return { st: L.length ? 'OK' : 'ZERO_RESULT', docs: L.map(p => ({ address: { mountain_yn: l.san ? 'Y' : 'N', main_address_no: l.m, sub_address_no: l.s || '', region_3depth_name: w.dong, b_code: w.code, x: p.lng, y: p.lat } })) };
    });
  }
  /** 카카오 지도 주소 찾기(지도와 같은 SDK 의 services) → ask 함수 | null(기본 지도로 바뀐 때 등) */
  function kakaoAsk() {
    const M = root.kakao && root.kakao.maps, sv = M && M.services; if (!sv || !sv.Geocoder) return null;
    const g = new sv.Geocoder(), opt = { size: 5 }; if (sv.AnalyzeType && sv.AnalyzeType.EXACT) opt.analyze_type = sv.AnalyzeType.EXACT;
    return q => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 8000); try { g.addressSearch(q, (docs, st) => { clearTimeout(t); ok({ st, docs }); }, opt); } catch (e) { clearTimeout(t); no(e); } });
  }
  const API = { CAP, lot, lotTxt, keyOf, query, pick, dongsIn, make, lotAsk, kakaoAsk };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_MAPLIVE = API;
})(typeof window !== 'undefined' ? window : globalThis);
