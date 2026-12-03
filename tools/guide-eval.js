/* 집예보 자체 AI 채점기(engine #141 · 34 문서 4장) — 외부 AI 없이 길잡이(assets/guide-core.js)가 질문을 얼마나 맞게 처리하는지 잽니다.
   실행: node tools/guide-eval.js </dev/null                       (tools/guide-eval/ 의 seed.json·set-*.json 모두)
         node tools/guide-eval.js --set=seed --json=out.json        (한 묶음만 · 결과를 파일로)
         node tools/guide-eval.js --min=0.7                          (처리 비율이 70% 아래면 종료 코드 1 — 단계 목표 점검용)
   문항 파일 모양: { note, items: [{ id, cat, q, sc: 고민 id | null(못 알아들어야 정답), ok: [함께 맞게 보는 고민], slots: {값 이름: 정답} }] }
   채점 기준(사전에 정한 것 — 결과를 보고 바꾸지 않아요)
   ① 고민 맞음: 첫째 고민(top)이 sc 이거나 ok 안에 있음. sc=null 이면 top 이 없어야 맞음.
   ② 되묻기: top 은 없지만(확신 낮음) 정답 고민이 선택지(alts)에 있음 — 맞음에 넣지 않고 따로 셉니다(되물어서 고를 수 있는 경우).
   ③ 값 맞음: slots 의 값이 모두 맞음. region = 시·군·구 이름(끝 낱말), sido = 시·도 이름, 금액(cash·income·price·dep·wrent·acqp·salep·pub) = money[이름](만 원),
      area = ㎡(±3 허용), 그 밖(own·houses·kids·newly·myscore·endMonth·stage) = 그대로.
   ④ 처리(34 문서의 '올바르게 처리한 비율'): ①과 ③을 모두 만족. 숫자는 계산기 몫이라 여기선 고민·값 읽기까지만 봅니다(화면 답 카드는 guide-test·guide-same 이 확인). */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const G = require('../assets/guide-core.js');
const DIR = path.join(__dirname, 'guide-eval');
const MONEY = ['cash', 'income', 'price', 'dep', 'wdep', 'wrent', 'acqp', 'salep', 'pub'];

function loadData() {
  const SC = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/guide/scenarios.json'), 'utf8'));
  const LEX = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/guide/lexicon.json'), 'utf8'));
  const CTX = JSON.parse(fs.readFileSync(path.join(DIR, 'ctx.json'), 'utf8'));
  return { D: { sc: SC.sc, lex: LEX }, ctx: { sgg: CTX.sgg, sido: CTX.sido, today: CTX.today } };
}

/** 값 하나 비교 → true/false (got = 길잡이가 읽은 값 묶음) */
function slotOk(key, want, got) {
  if (key === 'region') { const r = got.region; if (!r) return false; const nm = String(r.name || ''); return nm === want || nm.split(' ').pop() === want; }
  if (key === 'sido') return got.sido === want;
  if (MONEY.indexOf(key) >= 0) return got.money && got.money[key] === want;
  if (key === 'area') return typeof got.area === 'number' && Math.abs(got.area - want) <= 3;
  return got[key] === want;
}

/** 문항 하나 채점 */
function grade(it, D, ctx) {
  const r = G.classify(it.q, D, ctx), top = r.top ? r.top.id : null, okIds = it.sc == null ? [] : [it.sc].concat(it.ok || []);
  const intent = it.sc == null ? top === null : okIds.indexOf(top) >= 0;
  const clarify = !intent && top === null && it.sc != null && r.alts.some(a => okIds.indexOf(a.id) >= 0);
  const bad = [];
  for (const k of Object.keys(it.slots || {})) if (!slotOk(k, it.slots[k], r.slots)) bad.push({ k, want: it.slots[k], got: k === 'region' ? (r.slots.region && r.slots.region.name) || null : MONEY.indexOf(k) >= 0 ? (r.slots.money || {})[k] : r.slots[k] });
  const nSlots = Object.keys(it.slots || {}).length;
  return { id: it.id, cat: it.cat, q: it.q, want: it.sc, top, alts: r.alts.map(a => a.id), intent, clarify, nSlots, slotBad: bad, slotsOk: bad.length === 0, handled: intent && bad.length === 0 };
}

function pct(a, b) { return b ? Math.round(a / b * 1000) / 10 : 0; }
/** 묶음 채점 → 요약 */
function run(items, D, ctx) {
  const rows = items.map(it => grade(it, D, ctx));
  const by = {};
  for (const r of rows) { const c = by[r.cat] || (by[r.cat] = { n: 0, intent: 0, handled: 0 }); c.n++; if (r.intent) c.intent++; if (r.handled) c.handled++; }
  const slotN = rows.reduce((s, r) => s + r.nSlots, 0), slotGood = rows.reduce((s, r) => s + r.nSlots - r.slotBad.length, 0);
  return {
    n: rows.length, intent: rows.filter(r => r.intent).length, clarify: rows.filter(r => r.clarify).length, handled: rows.filter(r => r.handled).length,
    slotN, slotGood, rate: { intent: pct(rows.filter(r => r.intent).length, rows.length), slots: pct(slotGood, slotN), handled: pct(rows.filter(r => r.handled).length, rows.length) },
    byCat: by, misses: rows.filter(r => !r.handled), rows
  };
}

function sets(only) {
  return fs.readdirSync(DIR).filter(f => /^(seed|set-[\w-]+)\.json$/.test(f)).filter(f => !only || f === only + '.json').sort()
    .map(f => ({ name: f.replace(/\.json$/, ''), items: JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).items }));
}

if (require.main === module) {
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
  const { D, ctx } = loadData(), S = sets(arg('set')), all = [];
  for (const s of S) all.push(...s.items.map(x => Object.assign({ set: s.name }, x)));
  if (!all.length) { console.log('  채점할 문항이 없어요(묶음 이름 확인: ' + (arg('set') || '전체') + ')'); process.exit(1); }
  const R = run(all, D, ctx);
  console.log(`집예보 자체 AI 채점 — 문항 ${R.n}개(${S.map(s => s.name + ' ' + s.items.length).join(' · ')})`);
  console.log(`  고민 맞음 ${R.intent}/${R.n} (${R.rate.intent}%) · 되묻기로 고를 수 있음 ${R.clarify} · 값 맞음 ${R.slotGood}/${R.slotN} (${R.rate.slots}%) · 처리 ${R.handled}/${R.n} (${R.rate.handled}%)`);
  for (const [c, v] of Object.entries(R.byCat)) console.log(`  [${c}] 처리 ${v.handled}/${v.n} · 고민 ${v.intent}/${v.n}`);
  if (R.misses.length) console.log('  못 맞힌 문항:');
  for (const m of R.misses) console.log(`   - ${m.id} "${m.q}" → 고민 ${m.top || '(못 알아들음)'}${m.intent ? '' : ' (정답 ' + (m.want || '못 알아들음') + (m.clarify ? ', 되묻기 선택지에 있음' : '') + ')'}${m.slotBad.length ? ' · 값 틀림 ' + m.slotBad.map(b => `${b.k}=${JSON.stringify(b.got)}(정답 ${JSON.stringify(b.want)})`).join(', ') : ''}`);
  const out = arg('json'); if (out) fs.writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), n: R.n, rate: R.rate, byCat: R.byCat, misses: R.misses }, null, 1));
  const min = arg('min'); if (min != null && R.handled / R.n < +min) { console.log(`  처리 비율이 목표 ${Math.round(+min * 100)}% 아래예요`); process.exit(1); }
}
module.exports = { grade, run, slotOk, loadData, sets };
