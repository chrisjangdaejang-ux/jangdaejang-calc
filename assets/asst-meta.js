/* 내 비서 v2 — 답 맨 끝 기계용 한 줄(구조 정보). 사용자 말의 뜻을 화면이 정규식으로 짐작하지 않게, AI 가 읽은 뜻을 AI 가 직접 적고 화면은 도구 결과와 맞춰 보기만 함
   도구 결과마다 조회 번호 qid(q1, q2 …)를 붙여 AI 에 줌(llm-gateway) → AI 는 최종 답 마지막 줄에
     @@{"show":["q2"],"attach":"n","drop":["apt"],"months":[6]}
       show   붙일 표의 조회 번호(붙일 표가 없으면 [])
       attach 서류를 이 화면에 올려 달라고 부탁하는 답이면 'y', 아니면 'n'
       drop   사용자가 빼 달라거나 원치 않는다고 한 부동산 종류(없으면 칸을 뺌)
       months 사용자가 최종으로 원한 조회 기간(개월 — 비교면 여럿, 말하지 않았으면 칸을 뺌)
   · 이 줄은 화면·대화 기록·숫자 확인에 나가지 않음 · 줄이 없거나 모양이 하나라도 틀리면 null → 지금 규칙(asst-tables pick · asst-style kindInfo · asst-view docAsk)
   · 숫자는 여기서 받지 않음(숫자의 주인은 도구 결과) · AI 호출 수는 그대로(최종 답에 함께)
   window.JDJ_AMETA · node require · 시험 tools/v2-meta-test.js */
(function (root) {
  'use strict';
  const KINDS = { apt: 1, villa: 1, offi: 1, house: 1, shop: 1, building: 1, factory: 1, land: 1, presale: 1 };
  /* 지시문: 첫 요청에는 짧게(요청 자료 2,400자 한도 — 직전 답 자료가 밀려나지 않게), 자세한 것은 첫 도구 결과에(RULE) */
  const HINT = '<마지막 줄> 답 끝에 기계용 줄 @@{"attach":"n"} 을 붙이세요(서류를 여기 올려 달라고 할 때만 "y", 원치 않는 종류가 있으면 "drop":["apt"] 추가). 사용자에게는 안 보여요.';
  const RULE = '<답 맨 끝 기계용 한 줄 — 사용자에게 안 보임> 답을 다 쓴 뒤 마지막 줄에 @@{"show":["q1"],"attach":"n"} 꼴로 적으세요. show=붙일 표의 조회 번호(결과의 qid, 없으면 []) · attach=서류를 이 화면에 올려 달라고 부탁할 때만 "y" · drop=사용자가 빼 달라거나 원치 않는 종류 배열(apt villa offi house shop building factory land presale, 없으면 칸을 뺌) · months=사용자가 최종으로 원한 조회 기간(개월 배열, 말하지 않았으면 칸을 뺌). 답 글에서는 이 줄을 말하지 마세요.';
  const arr = (v, ok) => Array.isArray(v) && v.length <= 12 && v.every(ok);
  const CHECK = { show: v => arr(v, x => /^q\d{1,2}$/.test(x)), attach: v => v === 'y' || v === 'n', drop: v => arr(v, x => typeof x === 'string' && KINDS[x] === 1), months: v => arr(v, x => Number.isInteger(x) && x >= 1 && x <= 120) };
  /** 글 → { text 줄을 뺀 글, meta 또는 null } — 줄은 모양이 틀려도 언제나 뺌 */
  function parse(raw) {
    const keep = [], got = []; String(raw == null ? '' : raw).split('\n').forEach(l => { const m = /^\s*(?:[`*]*\s*)@@\s*(.*?)[`*\s]*$/.exec(l); if (m) got.push(m[1]); else keep.push(l); });
    if (!got.length) return { text: String(raw == null ? '' : raw), meta: null };
    const text = keep.join('\n').replace(/\n*```[a-z]*\s*```\s*$/, '').replace(/\s+$/, ''); let o = null;
    try { o = got.length === 1 ? JSON.parse(got[0]) : null; } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || Array.isArray(o) || !Object.keys(CHECK).some(k => o[k] !== undefined)) return { text, meta: null };
    const meta = {}; for (const k of Object.keys(CHECK)) { if (o[k] === undefined) continue; if (!CHECK[k](o[k])) return { text, meta: null }; meta[k] = Array.isArray(o[k]) ? [...new Set(o[k])] : o[k]; }
    return { text, meta };
  }
  /** 쓰는 중인 글에서 이 줄(쓰다 만 것도)을 숨김 */
  const hide = raw => String(raw || '').replace(/(^|\n)[ \t`*]*@(?:@[^\n]*)?(?=\n|$)/g, '$1');
  /** show → 조회 결과들. 번호가 하나라도 없으면 null(지금 규칙) */
  function shown(meta, results) { if (!meta || !meta.show) return null; const L = meta.show.map(q => (results || []).find(x => x && x.qid === q && x.r && x.r.ok)); return L.every(Boolean) ? L : null; }
  /** 말한 최종 기간과 조회한 기간이 다름 → { want, got } | null. 원한 기간 가운데 하나라도 조회했으면(또는 기간 조회가 없으면) null */
  function periodGap(meta, results) {
    if (!meta || !meta.months || !meta.months.length) return null;
    const L = (results || []).filter(x => x && x.r && x.r.ok && !x.r.dup && !x.auto && x.tool === 'area_trades' && +(x.args || {}).months > 0); if (!L.length) return null;
    const got = [...new Set(L.map(x => +x.args.months))]; return got.some(m => meta.months.indexOf(m) >= 0) ? null : { want: meta.months, got }; }
  const API = { HINT, RULE, parse, hide, shown, periodGap, KINDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_AMETA = API;
})(typeof window !== 'undefined' ? window : globalThis);
