/* 채점 근거용 도구 결과 줄이기(engine #367 12/19 05:33 ChatGPT 근거 — run.js resBrief 가 JSON 글자를 1500자에서 잘라 63/422건이 JSON 이 깨지고,
   sim.js 가 깨진 글의 앞 600자만 채점 AI 에 넘겨 basis 에 있던 지목별 연도 숫자가 빠짐 → 맞는 숫자를 '사실 틀림'으로 감점).
   글자 자르기 대신 JSON 모양을 지키며 줄임: 기준일·근거·가정·ok·why 는 먼저 지키고, value 안의 긴 배열은 앞 몇 개만, 긴 글은 자름.
   줄였으면 cut:1 — 채점은 '생략된 부분에 없다'는 이유로 감점하지 않음. */
'use strict';
const KEEP = ['ok', 'why', 'need', 'asOf', 'basis', 'assume'];
function shrink(v, k, sl) {
  if (Array.isArray(v)) { const a = v.slice(0, k).map(x => shrink(x, k, sl)); if (v.length > k) a.push(`…(외 ${v.length - k}개 생략)`); return a; }
  if (typeof v === 'string') return v.length > sl ? v.slice(0, sl) + '…' : v;
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach(key => { if (key === 'src') return; o[key] = shrink(v[key], k, sl); }); return o; }
  return v;
}
/** r(도구 결과 객체) → 최대 max 자의 올바른 JSON 글자 */
function slim(r, max) {
  max = max || 1500;
  const full = JSON.stringify(r == null ? null : r);
  if (full.length <= max) return full;
  if (!r || typeof r !== 'object') return JSON.stringify(String(full).slice(0, max - 20) + '…');
  const head = {}; KEEP.forEach(k => { if (r[k] !== undefined) head[k] = r[k]; });
  const rest = Object.assign({}, r); KEEP.concat(['src']).forEach(k => delete rest[k]);
  for (const [k, sl] of [[12, 300], [8, 200], [5, 120], [3, 80], [2, 60], [1, 40]]) {
    const o = Object.assign({}, shrink(head, 40, 400), shrink(rest, k, sl), { cut: 1 });
    const s = JSON.stringify(o); if (s.length <= max) return s;
  }
  for (const [k, sl] of [[20, 200], [10, 120], [5, 80], [3, 60]]) {   // 근거 줄도 너무 길면 근거만 줄여서(값은 빼고 '값 생략')
    const s = JSON.stringify(Object.assign(shrink(head, k, sl), { value: '…(값 생략 — 길이 상한)', cut: 1 })); if (s.length <= max) return s;
  }
  return JSON.stringify({ ok: r.ok, why: r.why, asOf: r.asOf, cut: 1, note: '…(길이 상한으로 생략)' });
}
module.exports = { slim, shrink };
