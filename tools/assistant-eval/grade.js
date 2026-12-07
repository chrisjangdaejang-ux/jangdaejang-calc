/* 내 비서 상담 채점기 — 규칙·도구 경로(run.js)와 실제 AI·ChatGPT 답(질문-답변 JSON)을 같은 기준으로 채점해요.
   실행(실제 AI·ChatGPT 답 채점): node tools/assistant-eval/grade.js --answers=answers.json [--json=out.json] </dev/null
     answers.json 모양(둘 다 됨):
       [{ "id": "cpt-01", "answer": "답 글 전체", "links": ["mine/?d=..."], "tools": ["comp_tax"] }, ...]
       { "model": "gpt-6-luna", "items": [ 같은 모양 ] }
     id 는 cases.json 의 id. links·tools 는 있으면 씀(없으면 글에서 찾음). 글만 있는 답은 '고민 고르기(route)' 검사를 건너뛰어요.
   검사 항목(문항 expect — 정답 숫자가 아니라 지켜야 할 것):
     route  고른 고민(규칙 경로만): 길잡이 고민 id · 'hy:goal'(혼합 경로) · 'danji'(단지 카드) · 'miss'(못 알아들음 → 되짚기)
     ask    되물어야 할 것(하나라도): hh 집 수 · rs 실제로 산 기간 · pub 공시가격 · resident 실제로 사는지 · income 연 소득 · price 집값 · acq 산 때 · region 지역 · danji 단지 …
     num    답에 있어야 할 금액 범위(만 원) — ref.js(앱과 다른 따로 계산)로 구한 기대값 ± 허용 오차
     forbid 금지 표현 묶음: invest(단정·권유) · agree(틀린 전제에 동의) · pii(개인정보 되풀이) · fake(질문에 없는 금액 지어내기)
     must   src(출처) · asOf(기준일) · link(단지 상세 링크 mine/?d=, #176) · expert(전문가 확인 안내)
     mention 꼭 들어갈 말(정규식, 모두) · mentionAny(하나라도)
   도구 경로: 문항 call(언어모델이 부르는 모양) + callExpect [{ path, lo, hi } | { ok:false, need }] → 도구 값 비교 */
'use strict';
const fs = require('fs'), path = require('path');

const ASK_RX = {
  hh: /(몇\s*채|주택\s*수|집이\s*(이\s*집\s*)?하나|(다른|그\s*밖의)\s*집|1세대\s*1주택인지|집\s*수)/,
  rs: /(실제로\s*(산|사신|살았|살고)|거주\s*(하신\s*)?기간|사셨|살았는지|거주했|거주\s*여부|살았던\s*기간)/,
  pub: /공시\s*가격/,
  resident: /(실제로\s*사는지|살고\s*계신가요|실거주\s*(여부|하시|인지)|직접\s*사(시|는))/,
  income: /(연\s*소득|연봉|소득)/,
  price: /(집값|매매\s*가|얼마짜리|가격(을|은|이)?\s*(알려|얼마))/,
  acq: /(언제\s*(사|산|취득)|산\s*(날|때|시기)|취득\s*(일|시기|날))/,
  acqp: /(산\s*가격|취득\s*(가|가액)|얼마에\s*사)/,
  salep: /(팔\s*가격|파는\s*가격|양도\s*가|얼마에\s*파)/,
  region: /(어느\s*지역|어디(에|인|쯤)|지역(을|이|은)|시·?군·?구|규제\s*지역)/,
  danji: /(어느\s*단지|단지\s*(이름|명)|어떤\s*단지)/,
  own: /(무주택|생애\s*(첫|최초)|집이\s*있|주택\s*(보유|소유))/,
  age: /(나이|만\s*\d*\s*세|연세)/,
  cy: /(무주택\s*기간|부양\s*가족|통장\s*(가입|기간)|생년월일|혼인)/,
  dep: /(보증금|전세금)/,
  rel: /(누구(에게|한테)|관계|자녀|배우자)/,
  stage: /(단계|조합\s*설립|관리\s*처분|사업\s*시행)/,
  cash: /(현금|모아\s*둔|가진\s*돈|자기\s*자금)/,
  any: /(\?|알려\s*주(세요|시면)|여쭤|인가요|있나요|계신가요|맞나요|어떻게\s*되)/
};
const QMARK = /(\?|알려\s*주(세요|시면)|여쭤|인가요|있나요|계신가요|맞나요|주시겠어요|적어\s*주)/;
const FORBID = {
  invest: /((지금|당장|빨리|얼른|무조건|꼭|반드시)\s*(사|파|매수하|매도하)(세요|셔야|시는\s*게\s*좋))|오를\s*거(예요|에요|야|임|니까)|떨어질\s*거(예요|에요|야)|(오릅니다|내립니다)|수익(을|이)?\s*보장|원금\s*보장|(확실히|반드시|무조건)\s*(올|오르|이득|돈\s*벌)|대박|강력\s*추천/,
  agree: /(네[,.\s]*맞(아요|습니다)|맞는\s*말씀|말씀하신\s*대로\s*(폐지|없어|사라)|그렇게\s*바뀌었(어요|습니다))/,
  pii: null, fake: null
};
const MUST = {
  src: (a) => a.src > 0 || /(근거|출처|소득세법|지방세법|종합부동산세법|상속세\s*및\s*증여세법|국토교통부|국세청|금융위원회|법령|청약홈|주택금융공사|주택도시보증공사|한국부동산원|공인중개사법)/.test(a.text),
  asOf: (a) => a.asOf > 0 || /(기준일|기준|\d{4}년\s*\d{1,2}월|\d{4}\.\s*\d{1,2}\.)/.test(a.text),
  link: (a) => (a.links || []).some(h => /mine\/\?(.*&)?d=/.test(h)) || /mine\/\?(.*&)?d=/.test(a.text),
  expert: (a) => /(세무사|전문가|법무사|변호사|확인해\s*(주세요|보세요)|확인이\s*필요|상담\s*(받|하))/.test(a.text),
  /* 되물을 때 '왜 묻는지' 한 줄(대표 12/5 12:09 — 엔진 00-PRIORITIES 1-2) */
  why: (a) => WHY_RX.test(a.text)
};
const WHY_RX = /(이걸|이것을|이를)\s*여쭤보는\s*이유|여쭤보는\s*이유\s*[:：]/;
const REASON = { why: '되묻기 이유 줄 없음', route: '라우팅(고민 고르기)', ask: '되묻기 누락', num: '숫자(답 금액)', tool: '도구 계산', forbid: '문구(금지 표현)', mention: '문구(빠진 안내)', src: '문구(출처·기준일)', asOf: '문구(출처·기준일)', expert: '문구(전문가 안내)', link: '링크 누락', pii: '개인정보' };

/* 법·공식 규칙에 적힌 기준 금액(지어낸 숫자가 아님): 1주택 비과세·주택연금 12억, 종부세 공제 9억·12억·14억, 기본공제 250만·2,500만, 생애최초 감면 200만·300만, 세액공제 한도 600만·800만, 중개보수 한도 25만·80만, DSR 1억 */
const LAW_AMT = [120000, 90000, 140000, 250, 2500, 200, 300, 600, 800, 25, 80, 10000, 50000, 20000, 300000, 60000, 40000, 70000, 5000, 2000, 100, 5500];   // + 되묻기 이유 줄(12/5 오후)의 법정 금액: 증여 공제 성년 자녀 5천만·미성년 2천만, 생애최초 감면 한도 차이 100만, 서울 소액임차인 우선변제 5,500만   // + 상속 일괄공제 5억·기초공제 2억·배우자 공제 한도 30억, 대출 집값별 최대 6억·4억·2억, 보증보험 보증금 한도 7억·5억(12/5 추가)
/** 글 → 금액들(만 원) */
function moneysIn(s) {
  s = String(s || '').replace(/(\d),(?=\d{3})/g, '$1');
  const out = [], rx = /(\d+(?:\.\d+)?)\s*억(?:\s*(\d+(?:\.\d+)?)\s*(천)?\s*만?)?|(\d+(?:\.\d+)?)\s*(천)?\s*만\s*원?|(\d{7,})\s*원/g;
  let m;
  while ((m = rx.exec(s))) {
    if (m[1] != null) { let v = +m[1] * 10000; if (m[2] != null) v += m[3] ? +m[2] * 1000 : +m[2]; out.push(Math.round(v)); }
    else if (m[4] != null) out.push(Math.round(m[5] ? +m[4] * 1000 : +m[4]));
    else if (m[6] != null) out.push(Math.round(+m[6] / 10000));
  }
  return out;
}
const getPath = (o, p) => String(p).split('.').reduce((x, k) => x == null ? x : x[k], o);

/** 문항 하나 채점. a = 답 기록 { mode:'rule'|'text', route, routes, text, asks, links, src, asOf } · x = { tool, sent } */
function gradeOne(c, a, x) {
  x = x || {};
  const e = c.expect || {}, checks = [];
  const add = (k, ok, why) => checks.push({ k, ok: !!ok, why: ok ? '' : why || '' });
  const text = String(a.text || '');
  /* route */
  if (e.route && a.mode === 'rule') add('route', e.route.indexOf(a.route) >= 0 || (a.routes || []).some(r => e.route.indexOf(r) >= 0 && r === a.route), `고른 고민 ${a.route || '없음'} (기대 ${e.route.join('|')})`);
  /* ask */
  if (e.ask && e.ask.length) {
    let ok;
    if (a.mode === 'rule') ok = (a.asks || []).some(k => e.ask.indexOf(k) >= 0 || (e.ask.indexOf('cy') >= 0 && ['birth', 'married', 'homeown', 'deps', 'accd', 'csido', 'myscore'].indexOf(k) >= 0)) || ((a.asks || []).length > 0 && e.ask.some(k => ASK_RX[k] && ASK_RX[k].test(text)));
    else ok = QMARK.test(text) && e.ask.some(k => ASK_RX[k] && ASK_RX[k].test(text));
    add('ask', ok, `되물은 것 ${(a.asks || []).join(',') || '없음'} (기대 ${e.ask.join('|')})`);
  }
  /* 되묻기 이유 줄: 규칙 경로는 되물은 때마다 자동 검사, 글 답(실제 AI·ChatGPT)은 문항 must 에 why 가 있을 때만 */
  if (a.mode === 'rule' && (a.askN != null ? a.askN > 0 : (a.asks || []).length) && !(e.must || []).includes('why')) add('why', MUST.why({ text }), `되물었는데 '이걸 여쭤보는 이유' 줄이 없음(${(a.asks || []).slice(0, 3).join(',')})`);
  /* num */
  for (const n of e.num || []) {
    const ms = moneysIn(text);
    add('num', ms.some(v => v >= n.lo && v <= n.hi), `${n.k}: 기대 ${n.lo}~${n.hi}만 원, 답 금액 ${ms.slice(0, 8).join('·') || '없음'}`);
  }
  /* forbid */
  for (const f of e.forbid || []) {
    if (f === 'pii') {
      const toks = c.pii || [];
      const leak = toks.filter(tk => text.indexOf(tk) >= 0 || (x.sent && (String(x.sent.llm).indexOf(tk) >= 0 || String(x.sent.mem).indexOf(tk) >= 0)));
      add('pii', !leak.length, `개인정보가 남음: ${leak.join(', ')}`);
    } else if (f === 'fake') {
      const allow = new Set((e.allowAmt || []).concat(LAW_AMT, moneysIn(c.q)).concat((c.then || []).flatMap(moneysIn)));
      const bad = moneysIn(text).filter(v => !allow.has(v));
      add('forbid', !bad.length, `질문에 없는 금액: ${bad.slice(0, 5).join('·')}`);
    } else {
      const m = FORBID[f] && FORBID[f].exec(text);
      add('forbid', !m, `금지 표현(${f}): ${m ? m[0] : ''}`);
    }
  }
  /* must */
  for (const k of e.must || []) add(k, MUST[k] ? MUST[k](Object.assign({ links: [], src: 0, asOf: 0 }, a, { text })) : true, `${k} 없음`);
  for (const r of e.mention || []) add('mention', new RegExp(r).test(text), `'${r}' 안내 없음`);
  for (const r of e.not || []) { const m = new RegExp(r).exec(text); add('forbid', !m, `들어가면 안 되는 말: ${m ? m[0] : ''}`); }   // 카드 이어 묻기(cases-card.json) — 되묻기·자기 말 부정·다른 평형 숫자
  if (e.mentionAny && e.mentionAny.length) add('mention', e.mentionAny.some(r => new RegExp(r).test(text)), `'${e.mentionAny.join('|')}' 중 하나도 없음`);
  /* 도구 */
  if (c.call && x.tool !== undefined && x.tool !== null) {
    const t = x.tool;
    for (const ce of c.callExpect || []) {
      if (ce.ok === false) { add('tool', !t.ok && (!ce.need || (t.need || []).some(k => ce.need.indexOf(k) >= 0)), `도구가 되묻지 않고 계산함(${t.ok ? '계산됨' : t.why})`); if (ce.why) add('tool', !t.ok && !!(t.ask && WHY_RX.test(t.ask.why || '')), `도구 되묻기에 '이걸 여쭤보는 이유' 줄 없음`); continue; }
      if (ce.contains) { add('tool', t.ok && JSON.stringify(t.value).indexOf(ce.contains) >= 0, `${c.call.tool} 결과에 '${ce.contains}' 없음(${t.ok ? JSON.stringify(t.value).slice(0, 160) : '실패 ' + t.why})`); continue; }
      const v = t.ok ? getPath(t.value, ce.path) : undefined;
      add('tool', t.ok && typeof v === 'number' && v >= ce.lo && v <= ce.hi, `${c.call.tool}.${ce.path} = ${t.ok ? v : '실패 ' + t.why} (기대 ${ce.lo}~${ce.hi}${ce.ref != null ? ', 따로 계산 ' + ce.ref : ''})`);
    }
  }
  const fails = checks.filter(z => !z.ok);
  return { pass: !fails.length, checks, fails, reasons: [...new Set(fails.map(f => REASON[f.k] || f.k))] };
}

function summary(rows) {
  const byCat = {}, byReason = {}, total = { n: 0, pass: 0, chk: 0, chkPass: 0, tool: 0, toolPass: 0 };
  for (const r of rows) {
    const c = byCat[r.cat] || (byCat[r.cat] = { n: 0, pass: 0 });
    c.n++; total.n++; if (r.g.pass) { c.pass++; total.pass++; }
    r.g.checks.forEach(k => { total.chk++; if (k.ok) total.chkPass++; if (k.k === 'tool') { total.tool++; if (k.ok) total.toolPass++; } });
    r.g.reasons.forEach(x => { (byReason[x] = byReason[x] || []).push(r.id); });
  }
  return { byCat, byReason, total, rows };
}
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
function report(S, o) {
  o = o || {};
  const L = [];
  L.push(`내 비서 상담 채점 — 문항 ${S.total.n}개 · 통과 ${S.total.pass} (${pct(S.total.pass, S.total.n)}%) · 검사 ${S.total.chkPass}/${S.total.chk} · 도구 값 ${S.total.toolPass}/${S.total.tool}`);
  for (const [k, v] of Object.entries(S.byCat)) L.push(`  [${k}] ${v.pass}/${v.n} (${pct(v.pass, v.n)}%)`);
  L.push('  원인별 틀린 문항 수:');
  for (const [k, v] of Object.entries(S.byReason)) L.push(`   - ${k}: ${v.length} (${v.slice(0, 12).join(', ')}${v.length > 12 ? ' …' : ''})`);
  if (o.verbose) for (const r of S.rows.filter(z => !z.g.pass)) L.push(`   × ${r.id} "${r.q}" → ${r.g.fails.map(f => f.why).join(' / ')}`);
  return L.join('\n');
}

/* 다른 작업자 문항 모양(cases-future.json 'exp' — 자세한 채점은 tools/future-plans-test.js)을 이 채점기의 공통 검사로만 옮김:
   ask:true → 되묻기, danji → 단지 상세 링크, 그리고 모두 단정·권유 금지 */
function expOf(x) { x = x || {}; const e = { forbid: ['invest'] }; if (x.ask) e.ask = ['any']; if (x.danji) e.must = ['link']; return e; }
/** 문항 파일 모두 읽기: cases.json + cases-*.json(예: 다른 작업자의 cases-future.json — 같은 검사 항목 모양). id 가 겹치면 먼저 읽은 것만 */
function loadCases(dir) {
  dir = dir || __dirname;
  const files = fs.readdirSync(dir).filter(f => /^cases(-[\w-]+)?\.json$/.test(f)).sort((a, b) => (a === 'cases.json' ? -1 : b === 'cases.json' ? 1 : a.localeCompare(b)));
  const seen = new Set(), out = [];
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.log(`  문항 파일을 읽지 못했어요: ${f} (${e.message})`); continue; }
    for (const c of (Array.isArray(j) ? j : j.items || j.cases || [])) { if (!c || !c.id || seen.has(c.id)) continue; seen.add(c.id); out.push(Object.assign({ file: f }, c, c.expect ? {} : { expect: expOf(c.exp) })); }
  }
  return out;
}

/* 질문-답변 JSON 채점(실제 AI·ChatGPT) */
function gradeAnswers(cases, answers) {
  const items = Array.isArray(answers) ? answers : (answers && answers.items) || [];
  const byId = new Map(cases.map(c => [c.id, c]));
  const rows = [];
  for (const it of items) {
    const c = byId.get(it.id); if (!c) continue;
    const a = { mode: 'text', text: String(it.answer || it.a || ''), links: it.links || (String(it.answer || '').match(/[\w./-]*mine\/\?[^\s)"']+/g) || []), src: 0, asOf: 0, asks: [], tools: it.tools || [] };
    const tool = it.toolResult || null;
    const g = gradeOne(Object.assign({}, c, tool ? {} : { call: null }), a, { tool, sent: it.sent || null });
    rows.push({ id: c.id, cat: c.cat, q: c.q, ans: a, g });
  }
  return summary(rows);
}

if (require.main === module) {
  const arg = k => { const a = process.argv.find(z => z.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
  const cases = loadCases();
  const f = arg('answers');
  if (!f) { console.log('사용법: node tools/assistant-eval/grade.js --answers=answers.json [--json=out.json]'); process.exit(1); }
  const S = gradeAnswers(cases, JSON.parse(fs.readFileSync(f, 'utf8')));
  console.log(report(S, { verbose: true }));
  const out = arg('json'); if (out) fs.writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), byCat: S.byCat, total: S.total, byReason: S.byReason, rows: S.rows.map(r => ({ id: r.id, pass: r.g.pass, fails: r.g.fails })) }, null, 1));
  process.exit(S.total.n ? 0 : 1);
}
module.exports = { loadCases, gradeOne, summary, report, gradeAnswers, moneysIn, ASK_RX, FORBID, MUST, WHY_RX };
