/* 내 비서 도구 층 — 학군·생활(배정 초등학교·가까운 중·고등학교·학원 수·병원·공원·마트) 단지별·여러 단지 비교 · engine #333 v2 도구 층
   같은 함수·같은 파일: 단지 화면·지도 카드·매물 설명서의 학군·생활 표시(assets/life-view.js unit·rows — 공개 data/life/{시·도}.json, 엔진 scripts/life.py:
   학교알리미·교육청 통학구역·나이스 학원·병원·공원·대규모점포). 숫자는 자료 그대로, 거리는 직선 거리. 자료에 없는 칸은 보여 주지 않음.
   필수: danji(danji_find 결과) 하나 이상(a·b·c — 비교). 브라우저 window.JDJ_XSCH · node require. 시험: node tools/tool-screen-equiv-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const LV = E => (E && E.LIFE) || root.JDJ_LIFE || req('./life-view.js');
  const sdOf = (E, code) => { const ix = E && E.ix; const g = ix && ix.sgg && ix.sgg[code]; const s = g && (ix.sido || []).find(x => x.name === g.sido); return s ? s.id : ''; };
  async function schoolInfo(a, E) {
    const K = LV(E); if (!K || !K.rows) return { ok: false, why: 'nodata' };
    const ds = [a.danji, a.b, a.c].filter(d => d && /^\d{5}$/.test(String(d.code || '')));
    if (!ds.length) return { ok: false, why: 'need', need: ['danji'], ask: { key: 'danji', t: '어느 단지(아파트)의 학군을 볼까요? (danji_find 로 먼저 찾기)', why: '이걸 여쭤보는 이유: 배정 초등학교·중학교 거리·학원 수는 단지 위치마다 달라요' } };
    const out = [];
    for (const d of ds) {
      const sd = d.sd || sdOf(E, d.code); let F = null; try { F = E && E.loadAux && sd ? await E.loadAux('life/' + sd) : null; } catch (e) { F = null; }
      const key = [d.code, d.dong, d.jibun || ''].join('|'), o = K.unit(F, key);
      out.push({ apt: d.apt || '', dong: d.dong, found: !!o, rows: o ? K.rows(o, F).map(r => ({ item: r.k, value: r.v, note: r.sub || '' })) : [] });
    }
    if (!out.some(x => x.found)) return { ok: false, why: 'nodata', value: { msg: '이 단지는 학군·생활 자료(위치)가 아직 없어요', items: out.map(x => x.apt) } };
    return { ok: true, value: { items: out, compare: out.length > 1 },
      basis: out.filter(x => x.found).map(x => `${x.apt}: ` + x.rows.slice(0, 3).map(r => `${r.item} ${r.value}`).join(' · ')),
      asOf: '학교알리미·교육청 통학구역·나이스 학원 자료(월 1회 갱신)', assume: [K.ELEM_NOTE, '거리는 모두 직선 거리예요(걸어서 시간은 어림)'],
      src: [{ t: '학교알리미·교육청 통학구역·나이스 학원·교습소 정보', url: 'https://www.schoolinfo.go.kr/' }], screen: 'mine/' };
  }
  const DEFS = { school_info: { t: '학군·생활(배정 초등학교·중·고 거리·학원 수·병원·공원·마트) — 단지 1~3곳 비교', d: 'danji(danji_find 결과) 필수, b·c 로 비교 단지 추가.',
    args: { danji: { type: 'danji' }, b: { type: 'danji' }, c: { type: 'danji' } }, run: schoolInfo } };
  const API = { DEFS, schoolInfo };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XSCH = API;
})(typeof window !== 'undefined' ? window : globalThis);
