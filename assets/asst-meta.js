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
  /** '@@ {…}' 를 어디에 있든(문장 끝·여러 줄·속에 {} 가 더 있는 꼴·쓰다 만 꼴) 괄호 짝을 세어 잘라 냄. 줄 맨 앞 '@@ 아무 말'은 그 줄 전체. 메일 주소처럼 글 속 '@@'는 그대로 */
  function strip(raw) { let s = String(raw == null ? '' : raw), out = ''; const got = [];
    for (;;) { const m = /[ \t`*]*@@[ \t]*(?=\s*\{)|(^|\n)[ \t`*]*@@[^\n]*/.exec(s); if (!m) { out += s; break; }
      if (m[1] !== undefined && !/@@\s*\{/.test(m[0] + s.slice(m.index + m[0].length, m.index + m[0].length + 4))) { out += s.slice(0, m.index) + m[1]; got.push(m[0].replace(/^[\s`*]*@@\s*/, '')); s = s.slice(m.index + m[0].length); continue; }
      const at = s.indexOf('@@', m.index), b = s.indexOf('{', at); let d = 0, q = false, e = -1; for (let i = b; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{') d++; else if (c === '}' && --d === 0) { e = i; break; } }
      const pre = s.slice(0, at).replace(/[ \t`*]*$/, x => (/\n|^$/.test(x) ? '' : '')); out += pre; got.push(e < 0 ? s.slice(b) : s.slice(b, e + 1)); s = e < 0 ? '' : s.slice(e + 1).replace(/^[`*]+/, ''); }
    return { text: out, got }; }
  /** 글 → { text 줄을 뺀 글, meta 또는 null } — 줄은 모양이 틀려도 언제나 뺌 */
  function parse(raw) {
    const C = strip(raw), got = C.got; if (!got.length) return { text: String(raw == null ? '' : raw), meta: null };
    const text = C.text.replace(/\n*```[a-z]*\s*```\s*$/, '').replace(/\s+$/, ''); let o = null;
    try { o = got.length === 1 ? JSON.parse(got[0]) : null; } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || Array.isArray(o) || !Object.keys(CHECK).some(k => o[k] !== undefined)) return { text, meta: null };
    const meta = {}; for (const k of Object.keys(CHECK)) { if (o[k] === undefined) continue; if (!CHECK[k](o[k])) return { text, meta: null }; meta[k] = Array.isArray(o[k]) ? [...new Set(o[k])] : o[k]; }
    return { text, meta };
  }
  /** 쓰는 중인 글에서 이 줄(쓰다 만 것도)을 숨김 */
  const hide = raw => strip(raw).text.replace(/(^|\n)[ \t`*]*@@?[ \t]*$/, '$1').replace(/([\s.!?요])[`*]*@@?[ \t]*$/, '$1');
  /** show → 조회 결과들. 번호가 하나라도 없으면 null(지금 규칙) */
  function shown(meta, results) { if (!meta || !meta.show) return null; const L = meta.show.map(q => (results || []).find(x => x && x.qid === q && x.r && x.r.ok)); return L.every(Boolean) ? L : null; }
  /** 말한 최종 기간(months)과 받은 기간을 통째로 대조 → null(같음·견줄 수 없음) | { want, got, miss, extra, none, retry, items }
      miss = 원했는데 못 받은 기간, extra = 원하지 않은 기간, items = extra 조회(표·본문·기준일에서 뺌), none = 원한 기간을 하나도 못 받음, retry = 아직 불러 보지 않은 기간 */
  function periodGap(meta, results) {
    if (!meta || !meta.months || !meta.months.length) return null;
    const A = (results || []).filter(x => x && x.r && !x.r.dup && !x.auto && x.tool === 'area_trades' && +(x.args || {}).months > 0), L = A.filter(x => x.r.ok); if (!L.length) return null;
    const mo = x => +x.args.months, want = meta.months, got = [...new Set(L.map(mo))], miss = want.filter(m => got.indexOf(m) < 0), items = L.filter(x => want.indexOf(mo(x)) < 0), extra = got.filter(m => want.indexOf(m) < 0);
    if (!miss.length && !extra.length) return null;
    return { want, got, miss, extra, items, none: miss.length === want.length, retry: miss.filter(m => !A.some(x => mo(x) === m)) }; }
  /** 글이 못 받은 기간을 빠짐없이 '확인하지 못했다'고 밝혔는지: 그 기간을 말한 마디마다 바로 뒤에 못 받았다는 말이 있고, 비교를 끝낸 것처럼 말하지 않을 때만 */
  const NOTGOT = /^[^.!?\n]{0,25}(확인하지\s*못|확인할\s*수\s*없|별도로\s*확인|따로\s*확인|자료가\s*없|받지\s*못|찾지\s*못|불러오지\s*못|확인이\s*필요|확인해야)/, DONE = /(비교했|비교해\s*보면|견주|두\s*기간|차이|대비|보다\s|늘었|줄었|증가|감소|전자|후자)/;
  const cut = x => String(x || '').split(/(?<=[.!?。])\s+|\n+|,\s+|(?<=[가-힣](?:고|며|지만|는데))\s+/).filter(c => c.trim());
  function told(text, labels) { if (DONE.test(String(text || ''))) return false; const C = cut(text); return labels.every(re => { const H = C.filter(c => re.test(c)); return H.length > 0 && H.every(c => { const m = re.exec(c); return NOTGOT.test(c.slice(m.index + m[0].length)); }); }); }
  const says = (text, labels) => labels.some(re => re.test(String(text || '')));
  /** 기간 이름 찾기: 6 → '6개월·반년', 12 → '12개월·1년' (16개월·11년의 끝자리와 섞이지 않게) */
  const labelRe = n => new RegExp('(?<![\\d.])(?:' + [n + '\\s*(?:개월|달)'].concat(n % 12 ? [] : [(n / 12) + '\\s*년(?!\\s*\\d+\\s*개월)(?!\\s*반)']).concat(n === 6 ? ['(?:반\\s*년)'] : []).concat(n === 3 ? ['(?:석\\s*달|세\\s*달)'] : []).join('|') + ')');
  const API = { HINT, RULE, parse, hide, shown, periodGap, told, says, labelRe, KINDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_AMETA = API;
})(typeof window !== 'undefined' ? window : globalThis);
