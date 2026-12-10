/* 가까운 지하철역 — 지도 단지 카드·내 집 시세(단지 상세)·내 비서 '○○ 근처 지하철역?' 이 함께 쓰는 계산(화면 없음).
   자료: 공개 data/poi/{시·도 id}.json 의 st = [[역 이름, 경도, 위도, 노선 이름]] (엔진 content_kit.py poi)
     · 수도권: 서울시 역사마스터 정보(서울 열린데이터광장) · 지방 도시철도(부산·대구·광주·대전 등): 행정안전부 전국도시철도역사정보 표준데이터(기준일 2026-06-30)
     · 노선 이름(4번째 칸)은 2026-12-07 부터 — 없으면 이름만 보여 줘요.
   거리: 단지 좌표(공개 sNN_xy.json)에서 역까지 직선 거리. 걷는 시간은 미래 계획 상담(future-core)과 같은 어림 — 직선 × 1.3(실제 길) ÷ 분당 67m.
   숫자는 자료 그대로만. 역이 멀면 '직선 1.5km 안에 역이 없어요'라고 밝혀요(지어내지 않음).
   window.JDJ_STN = { load, nearest, walkMin, mTxt, summary, asOf, detect, place, answer, SRC } · node require 도 됨(시험 tools/station-near-test.js) */
(function (root) {
  'use strict';
  const WALK = 67, DETOUR = 1.3, NEAR = 1500, FAR = 5000;
  const SRC = { t: '역 위치: 서울시 역사마스터 정보 · 전국도시철도역사정보 표준데이터(행정안전부)', url: 'https://www.data.go.kr/data/15013205/standard.do' };
  const C = {};
  /** base: 공개 자료 주소(…/data/), sd: 's01' → poi 자료 | null */
  function load(base, sd, get) {
    if (!sd) return Promise.resolve(null);
    const f = get || (u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null));
    if (!C[sd]) C[sd] = Promise.resolve().then(() => f(base + 'poi/' + sd + '.json')).catch(() => null).then(j => { if (!j) delete C[sd]; return j; });
    return C[sd];
  }
  function hav(a, b) { const t = x => x * Math.PI / 180, dLa = t(b[1] - a[1]), dLo = t(b[0] - a[0]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a[1])) * Math.cos(t(b[1])) * Math.sin(dLo / 2) ** 2; return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h))); }
  const walkMin = m => Math.max(1, Math.round(m * DETOUR / WALK));
  const mTxt = m => m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m / 10) * 10}m`;
  const stName = n => /역$/.test(n) ? n : n + '역';
  /** poi(st 목록), xy [경도, 위도] → 가까운 순 [{n 역 이름, ln 노선, m 직선 m, w 걸어서 분}] (opt.max 거리 · opt.n 개수) */
  function nearest(P, xy, opt) {
    opt = opt || {};
    const max = opt.max || NEAR, n = opt.n || 3, out = [], seen = {};
    if (!P || !Array.isArray(P.st) || !xy || !isFinite(xy[0]) || !isFinite(xy[1])) return out;
    for (const s of P.st) {
      if (!s || !isFinite(s[1]) || !isFinite(s[2])) continue;
      const m = hav(xy, [s[1], s[2]]); if (m > max) continue;
      const k = s[0] + '|' + (s[3] || ''); if (seen[k] != null && seen[k] <= m) continue; seen[k] = m;
      out.push({ n: stName(s[0]), ln: s[3] || '', m, w: walkMin(m) });
    }
    return out.sort((a, b) => a.m - b.m).slice(0, n);
  }
  /** 한 줄 — '센텀시티역(부산 2호선) 직선 420m · 걸어서 약 7분' / 1.5km 안에 없으면 가장 가까운 역(5km 안)과 함께 */
  function summary(P, xy) {
    const L = nearest(P, xy, { n: 2 });
    if (L.length) return { list: L, t: L.map(x => `${x.n}${x.ln ? `(${x.ln})` : ''} 직선 ${mTxt(x.m)} · 걸어서 약 ${x.w}분`).join(' / '), far: false };
    const F = nearest(P, xy, { n: 1, max: FAR });
    if (!P || !Array.isArray(P.st)) return null;
    return { list: F, far: true, t: F.length ? `직선 1.5km 안에 지하철역이 없어요 — 가장 가까운 곳은 ${F[0].n}${F[0].ln ? `(${F[0].ln})` : ''} 직선 ${mTxt(F[0].m)}` : '직선 5km 안에 지하철역이 없어요 — 버스·자차 위주 생활권이에요' };
  }

  /** 역 위치 기준일 글 — 수도권(서울시 역사마스터, 받은 날)과 지방 도시철도(표준데이터 기준일)를 나눠서 */
  function asOf(P) {
    const at = P && P.at && P.at.st ? P.at.st : '', m = /표준데이터[\s\S]*?기준일\s*(\d{4}-\d\d-\d\d)/.exec((P && P.src && P.src.st) || '');
    if (m) return `역 위치: 수도권 ${at || '-'} 받음 · 지방 도시철도 ${m[1]} 기준`;
    return at ? `역 위치: ${at} 기준` : '';
  }

  /* ---------- 내 비서: '○○ 근처 지하철역?' ---------- */
  const PLAN = /(gtx|지티엑스|개통|착공|신설|예정|계획|연장|호재|트램|노선도|생기|들어오|예타|발표)/i;
  const ASK = /(지하철\s*역|전철\s*역|도시철도\s*역|지하철|전철|도시철도|가까운\s*역|근처\s*역|주변\s*역|인근\s*역|역\s*(이|은|까지|에서)?\s*(어디|뭐|무슨|몇\s*(분|m|미터)|가까|멀)|무슨\s*역|어느\s*역|역세권\s*(이에요|인가요|맞나요|인지|이야|이냐|일까요))/;
  /** 이 문장이 '가까운 역' 질문인지 — 계획·개통 질문(미래 계획 상담)·시세·세금 질문은 가로채지 않음 */
  function detect(t) {
    t = String(t || '').trim(); if (t.length < 4 || t.length > 80) return false;
    if (PLAN.test(t) || /(세금|양도세|취득세|대출|청약|시세|실거래|얼마|추천|찾아\s*줘|목록|단지들)/.test(t)) return false;
    return ASK.test(t);
  }
  /** 문장에서 장소(단지·동네) 부분만 */
  function place(t) {
    return String(t || '').replace(/[?？!.~]/g, ' ')
      .replace(/(제일|가장)?\s*(가까운|근처|주변|인근)\s*(의)?\s*(지하철|전철|도시철도)?\s*역?\s*(은|이|이요|요)?/g, ' ')
      .replace(/(지하철|전철|도시철도)\s*역?\s*(은|이|이요|요)?/g, ' ')
      .replace(/역세권\s*(이에요|인가요|맞나요|인지|이야|이냐|일까요)?/g, ' ')
      .replace(/역\s*(이|은|까지|에서)?\s*(어디|뭐|무슨|몇\s*(분|m|미터)|가까|멀)\S*/g, ' ')
      .replace(/(무슨|어느)\s*역\S*/g, ' ')
      .replace(/(^|\s)(어디|어디에|어디예요|어디에요|있어요|있나요|있어|뭐예요|뭐에요|알려\s*주세요|알려줘|궁금해요|인가요|이에요|예요|가까워요|가깝나요|가까운가요|가까워|멀어요|먼가요|걸어서|몇\s*분|에서|까지|은|는|이|가|의)(?=\s|$)/g, ' ')
      .replace(/(^|\s)(어디|어디에|어디예요|어디에요|있어요|있나요|있어|뭐예요|뭐에요|알려\s*주세요|알려줘|궁금해요|인가요|이에요|예요|가까워요|가깝나요|가까운가요|가까워|멀어요|먼가요|걸어서|몇\s*분|에서|까지|은|는|이|가|의)(?=\s|$)/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  /** E = { findDanji(이름) → {sd, code, dong, jibun, apt} | null, xyOf(단지) → [경도, 위도] | null, poi(sd) → poi 자료, mineUrl(단지), mapUrl(단지) }
      → { ask } 되묻기 | { card, links, say } */
  async function answer(text, E) {
    const nm = place(text);
    const why = '이걸 여쭤보는 이유: 단지 위치를 알아야 가장 가까운 역과 걸어서 몇 분인지 계산할 수 있어요';
    if (nm.length < 2) return { ask: { t: '어느 단지 근처 역이 궁금하세요? 단지 이름을 적어 주세요. 예: ‘해운대 두산위브더제니스 근처 지하철역’', why } };
    const d = await Promise.resolve(E.findDanji(nm)).catch(() => null);
    if (d && !d.code && (d.cands || []).length) {   // 같은 이름 단지가 여러 곳(12/10 대량 시험 — '일신휴먼빌 역까지'가 '찾지 못했어요'로 끝나던 것) → 단추로 되묻기
      const nmOf = c => `${E.guOf ? E.guOf(c.code) + ' ' : ''}${c.dong} ${c.apt}`.trim();
      return { ask: { t: `‘${nm}’ 이름의 단지가 여러 곳이에요. 어느 단지인가요?`, why: '이걸 여쭤보는 이유: 같은 이름이라도 위치가 달라 가까운 역이 달라요', quick: d.cands.slice(0, 4).map(c => ['~' + nmOf(c) + ' 가까운 지하철역', nmOf(c)]) } };
    }
    if (!d) return { ask: { t: `‘${nm}’ 단지를 찾지 못했어요. 단지 이름을 조금 더 정확히 적어 주세요. 예: ‘대구 범어 SK뷰 근처 지하철역’`, why } };
    const [xy, P] = await Promise.all([Promise.resolve(E.xyOf(d)).catch(() => null), Promise.resolve(E.poi(d.sd)).catch(() => null)]);
    const links = [E.mapUrl ? { t: '지도에서 역·단지 위치 보기', href: E.mapUrl(d) } : null, E.mineUrl ? { t: `${d.apt} 시세·전망 보기`, href: E.mineUrl(d) } : null].filter(Boolean);
    if (!xy || !P) {
      const msg = !xy ? `${d.apt}은(는) 공개 주소 좌표가 아직 없어 역까지 거리를 계산하지 못했어요.` : '역 위치 자료를 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.';
      return { card: { head: `${d.apt} 가까운 지하철역`, ex: msg, nums: [] }, links, say: msg, d };
    }
    const S = summary(P, xy);
    const ex = '단지에서 역까지 직선 거리로 잰 어림이에요(실제 길 1.3배 · 분당 67m) — 출구·횡단보도에 따라 달라져요.';
    if (!S || !S.list.length || S.far) {
      const msg = S ? S.t : '직선 5km 안에 지하철역이 없어요 — 버스·자차 위주 생활권이에요';
      return { card: { head: `${d.apt} 근처(직선 1.5km 안)에는 지하철역이 없어요`, ex: msg + '. ' + ex, nums: (S && S.list || []).map(x => ({ k: x.n, v: `직선 ${mTxt(x.m)}`, s: x.ln })), asOf: asOf(P) }, links, say: msg, d };
    }
    const top = S.list[0], L3 = nearest(P, xy, { n: 3 });
    const say = `${d.apt}에서 가장 가까운 역은 ${top.n}${top.ln ? `(${top.ln})` : ''}이에요. 직선 ${mTxt(top.m)}, 걸어서 약 ${top.w}분(어림)이에요.`;
    return { card: { head: `${d.apt}에서 가장 가까운 역은 ${top.n}이에요`, ex: (top.m <= 500 ? '걸어서 10분 안쪽이라 흔히 말하는 역세권이에요. ' : top.m <= 1000 ? '걸어서 10~20분 거리예요. ' : '걸어서 가기엔 조금 먼 편이에요. ') + ex,
      nums: L3.map(x => ({ k: `${x.n}${x.ln ? ` · ${x.ln}` : ''} · 직선 ${mTxt(x.m)}`, v: `걸어서 약 ${x.w}분`, s: '' })), asOf: asOf(P) }, links, say, d, list: L3 };
  }

  const API = { load, nearest, walkMin, mTxt, summary, asOf, detect, place, answer, SRC, NEAR };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_STN = API;
})(typeof window !== 'undefined' ? window : globalThis);
