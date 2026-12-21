/* engine #476. node tools/morning-hold-test.js — 화면의 실제 함수, 합성 거래와 가짜 기기 저장소만 사용 */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const A = require('../assets/assistant-core.js');
const h = fs.readFileSync(path.join(__dirname, '../assistant/index.html'), 'utf8');
const cut = (left, right) => {
  const i = h.indexOf(left), j = h.indexOf(right, i + 1);
  assert.ok(i >= 0 && j > i, left);
  return h.slice(i, j);
};
for (const block of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(block[1]);
const day = '2026-12-22', at = Date.parse(day + 'T08:16:00+09:00');
const ix = {date:day, n:2, areas:[{g:'99110'}, {g:'99120'}]}, market = {date:day, status:'ok'}, qa = {date:day, mode:'normal'};
const owner = {id:'om:owner-20261222-v1', om:1, at, t:'검증한 원고'};
const list = ['가상숲', '가상마을'].map(apt => ({apt, code:'99110'}));
const brief = {g:'99110', date:day, win:{t:{st:'ok'}, r:{st:'ok'}}, trades:[{a:'가상숲', dt:20261208, p:123000, f:5}], rents:[]};
const hold = {kind:'hold', id:'hold-' + day, head:'자료 확인 중'}, test = {kind:'deal', id:'deal-1', head:'거래'};
const cached = {id:'p:mydj-old', at, am:{kind:'mydj', num:'오래된 값', list:['오래된 값']}};
const rows = [cached, {id:'p:hold-' + day, at, am:hold}, {id:'more:x', at, more:[cached.am, hold], ids:[cached.id,'p:hold-1']}];
const writes = [], st = new Map();
const app = new Function('A', 'TODAY', 'MYL', 'LSO', 'hold', 'test',
  cut('  function dk(at)', '  function row(inner') +
  cut('  function todayEntries(', '  function updateTodayTalk()') +
  cut('  var KC =', '  /* 첫인사:') +
  cut('  function omBody(', '  /* 12/20 맞춤') +
  `
  const esc = A.esc, ACARD = null, fewOf = () => '', href = x => x, OMX = null;
  let FU = [], MYDJ = null;
  function run(IX, QA, M, b, script) {
    const briefs = {99110:b}, CHAT = {repaint(){}}, omRow = () => script, plans = [], prefs = {areas:[]}, window = {};
    let MSGS = [hold, test];
    ` + cut('      morningGate.ready = marketReady(', '      /* 같은 소식은 날짜·목록') + `
    return {MSGS, MYDJ, FU};
  }
  return {run, morningView, todayEntries, marketReady, nbBubble, omBody};`
)(A, day, list, {getItem:k=>st.get(k), setItem:(k,v)=>{ writes.push(k); st.set(k,v); }}, hold, test);
let n = 0;
function check(value, desc) { assert.ok(value, desc); n++; }
const count = r => app.todayEntries(r, day).count;
check(!count(rows), '품질 확인 전 저장본 숨김');
for (const [i,q,m] of [[ix,{...qa,mode:'hold'},market], [ix,null,market], [ix,{...qa,date:'2026-12-21'},market],
  [ix,{date:day},market], [null,qa,market], [ix,qa,{...market,status:'degraded'}], [ix,qa,null]]) {
  const r = app.run(i,q,m,brief);
  check(!r.MSGS.length && !r.MYDJ && !r.FU.length && !writes.length, '보류·누락·지난 자료 저장/노출 금지');
  check(!count(rows) && !app.morningView({hello:1}) && !app.morningView({id:'q@x',qrow:[['x']]}), '톡·인사·후속 제외');
}
check(app.morningView(owner) === owner, '원고 보존');
check(app.morningView({id:'tb:brief',am:hold}).am === hold, '직접 질문에 대한 상태 안내 보존');
const pending = app.run(ix, {...qa,mode:'hold'}, market, brief, owner);
check(!pending.MYDJ && !pending.MSGS.length && !writes.length && !pending.FU.length && app.omBody(owner).includes('검증한 원고'), '원고와 자동 카드 분리');
const raw = {id:'raw', level:'hold', ok:false, n:2, problems:['99120 매매 불일치']};
const narrow = {...qa, mode:'hold', level:'hold', raw:{n:2,bad:1}, checks:[raw]};
const inline = app.run(ix,narrow,market,brief,owner);
check(inline.MYDJ && app.omBody(owner).includes('가상숲') && !inline.FU.length && !inline.MSGS.length && !writes.length, '분리할 수 있는 원고 단지표만 기기 내 표시');
check(!app.run(ix,narrow,market,brief).MYDJ && !app.run(ix,narrow,market,brief,{...owner,dy:1}).MYDJ, '자동·공용은 보류');
check(!app.run(ix,narrow,{...market,date:'2026-12-21'},brief,owner).MYDJ, '시장 기준일이 다르면 원고 본문만');
for (const bad of [
  {...narrow, checks:[{...raw, problems:['99110 매매 불일치']}]},
  {...narrow, checks:[{...raw, problems:['미상']}]},
  {...narrow, checks:[{...raw, problems:['99999 알 수 없는 지역']}]},
  {...narrow, checks:[raw, {id:'numbers', level:'hold'}]},
  {...narrow, raw:{n:2,bad:2}},
  {...narrow, raw:{n:1,bad:1}},
  {...narrow, raw:{n:2,bad:2},checks:[{...raw,problems:raw.problems.concat(raw.problems)}]}
]) {
  check(!app.run(ix,bad,market,brief,owner).MYDJ && app.omBody(owner) === owner.t && !writes.length, '불일치·구분 불가 시 원고 본문 유지');
}
check(!app.run(ix,qa,market,null).MYDJ && !writes.length, '지역 자료 누락');
const good = app.run(ix, qa, market, brief), weekly = good.MSGS[0];
check(writes.length === 1 && weekly.kind === 'mydj' && weekly.list.length === 1 && weekly.list[0].includes('가상숲'), '정상 전환 후 확인된 계약만');
const html = app.nbBubble({...weekly, num:weekly.nums[0].v});
check(!html.includes('class="nv') && html.includes('가상숲') && html.includes('12억') && html.includes('5층'), '계약 한 건을 대표금액으로 표시하지 않음');
check(app.nbBubble({kind:'deal', short:'시세', nums:[{v:'1억'}]}).includes('class="nv'), '일반 카드 그대로');
const shown = {id:'p:' + weekly.id, at, am:weekly};
check(count([...rows,shown]) === 1 && !app.morningView(rows[2]), '접힌 중복·보류·구형 저장본 제외');
check(app.morningView({more:[hold, weekly],ids:['p:hold-2',shown.id]}).ids.join() === shown.id, '접힌 행과 키 대응');
app.run(ix,{...qa,mode:'hold'},market,brief);
check(!count([shown]) && writes.length === 1, '정상 뒤 다시 보류');
const empty = app.run(ix,qa,market,{...brief,trades:[]});
check(!empty.MSGS.some(x => x.kind === 'mydj'), '빈 목록은 소식이 아님');
check(!/position:absolute/.test(cut('.nb details.dm>summary{','}')), '더 보기 버튼 일반 배치');
console.log('morning-hold: ' + n + ' checks passed');
