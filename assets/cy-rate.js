/* 청약 공고별 1순위 평균 경쟁률(대표 12/25 08:12 '보유 통계 중 반영 안 된 것 모두 반영') — 공개 data/chungyak/rates.json(엔진 scripts/chungyak.py save_rates)은
   예측 맞히기 채점에만 쓰이고 화면·AI 비서 어디에도 없었음. 청약 공고 목록(cy/)·AI 도구 cy_notices·통계 모음이 이 한 함수로 같은 숫자를 보여 줌.
   자료: rows[공고번호] = { req 1순위 접수 건수 합, sup 일반공급 세대수 합(주택형마다 한 번), n 주택형 수, at 이 값을 처음 확인한 날 }, how 계산 방법(엔진 문구 그대로).
   계산은 나누기 하나(req ÷ sup, 소수 둘째 자리) — 청약홈 '청약접수 경쟁률' 공개 자료 그대로. window.JDJ_CYRATE, node require. 시험: node tools/cy-rate-test.js */
(function (root) {
  'use strict';
  const fmt = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const dot = s => { s = String(s || '').replace(/\D/g, ''); return s.length >= 8 ? `${s.slice(0, 4)}.${+s.slice(4, 6)}.${+s.slice(6, 8)}` : ''; };
  /** R = rates.json, no = 공고번호 → { ratio, req, sup, n, at } | null */
  function rateOf(R, no) {
    const r = R && R.rows && R.rows[String(no || '')];
    if (!r || !(+r.sup > 0) || !(+r.req >= 0)) return null;
    return { ratio: Math.round((+r.req / +r.sup) * 100) / 100, req: +r.req, sup: +r.sup, n: +r.n || 0, at: r.at || '' };
  }
  /** 짧은 글: '1순위 평균 12.34대 1' */
  const short = o => o ? `1순위 평균 ${o.ratio.toFixed(2)}대 1` : '';
  /** 근거 글: '1순위 평균 경쟁률 12.34대 1(1순위 접수 1,234건 ÷ 일반공급 100세대, 주택형 3개 · 2026.12.24 확인)' */
  const text = o => o ? `1순위 평균 경쟁률 ${o.ratio.toFixed(2)}대 1(1순위 접수 ${fmt(o.req)}건 ÷ 일반공급 ${fmt(o.sup)}세대${o.n ? `, 주택형 ${o.n}개` : ''}${o.at ? ` · ${dot(o.at)} 확인` : ''})${o.ratio < 1 ? ' — 1순위 접수가 일반공급 세대보다 적었어요' : ''}` : '';
  const SRC = { t: '청약홈 청약접수 경쟁률(한국부동산원, 공공데이터포털)', url: 'https://www.applyhome.co.kr/' };
  /** 가장 최근 확인 날짜(통계 모음 기준일) */
  function lastAt(R) { const a = Object.values((R && R.rows) || {}).map(r => String((r && r.at) || '')).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort(); return a.length ? a[a.length - 1] : ''; }
  const API = { rateOf, short, text, lastAt, SRC };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_CYRATE = API;
})(typeof window !== 'undefined' ? window : globalThis);
