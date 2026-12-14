// 외부 모델만 대역으로 바꾸고 실제 도구 검증·조회·카드를 대조한다.
'use strict';
const assert = require('node:assert/strict');
const V = require('../assets/volume-core');
const A = require('../assets/asst-volume');
const H = require('../assets/assistant-hybrid');
const T = require('../assets/assistant-tools');
const F = require('./fixtures/volume.json');
F.land = require('./fixtures/land-volume.json');
const ctx = require('./guide-eval/ctx.json');
const E = { VOL: V, G: require('../assets/guide-core'), ctx, sggList: ctx.sgg, sidoList: ctx.sido };
V.setFetch(async url => {
  const [, type, key] = /data\/(\w+)\/(\w+)\.json/.exec(url);
  return F[type][key];
});
const tool = 'trade_volume';
const cases = [['한 달',1],['두달',2],['석 달',3],['넉 달',4],['다섯 달',5],['반년',6],
  ['일곱 달',7],['여덟 달',8],['아홉 달',9],['열 달',10],['열한 달',11],['열두 달',12],
  ['한달',1],['두 달',2],['세 달',3],['네달',4],['여섯 달',6],['6 달',6],['6개월',6],['일 년',12]];
(async () => {
  const arr = F.land['36110'].s.n;
  for (const [period, n] of cases) {
    const q = '세종시 땅 최근 ' + period + ' 동안 얼마나 팔렸어?';
    const direct = await A.answer(q, E);
    assert.equal(direct.r.value.months, n, q);
    const sum = end => arr.slice(end - n, end).reduce((a,b) => a+b, 0);
    for (const months of [n, 3, undefined]) {
      const g = H.groundArgs(tool, {kind:'land',region:'세종시',months}, [q,'전에 3개월'], [], {});
      assert.deepEqual(g.miss, [], q);
      const result = await T.run({tool,args:g.args},E);
      assert.deepEqual(result.value,direct.r.value,q);
      assert.deepEqual([result.value.now,result.value.yago],[sum(-1),sum(-13)],q);
    }
  }
  for (const [kind,word] of [['house','단독주택'],['house_rent','다가구 전세'],['bunyang','분양권'],['ipju','입주권']]) {
    const q = '전국 최근 두 달 ' + word + ' 거래량 어때?';
    const direct = await A.answer(q, E);
    const g = H.groundArgs(tool, {kind,months:3}, [q], [], {});
    const result = await T.run({tool,args:g.args},E);
    assert.equal(result.value.months,2,q);
    assert.equal(result.value.kind,kind,q);
    assert.deepEqual(result.value,direct.r.value,q);
  }
  const gw = {async chat(info, call) {
    const args = {kind:'land', region:'세종시', months:6};
    const r = await call(tool,args);
    assert.equal(r.value.now,1383);
    return {ok:true, text:r.basis[0], results:[{tool,args,r}]};
  }};
  const result = await H.create({gw,E}).handle('그럼 반년은?',null,{first:true,live:true,noPre:true,turns:[{r:'u',t:'세종시 땅 거래량은?'}]});
  assert.match(result.msgs[0].hy.t,/1,383건/);
  assert.ok(result.msgs[0].hy.src.length && result.msgs[0].hy.asOf.length);
  const check = (t,m) => H.groundArgs(tool,{kind:'house',months:m},[t],[],{});
  assert.equal(check('두 달 말고 한 달로 봐줘',2).args.months,1);
  assert.equal(check('최근 두 달을 1년 전과 비교',12).args.months,2);
  for (const t of ['요즘','한 달 전','작년 대비','두 달과 석 달 비교','24개월','한두 달','2~3개월','두 달 연체','1년 계약','한 달 반','2021년','지난달','두 달 전부터 한 달 전까지']) {
    assert.equal(check(t,undefined).args.months,undefined,t);
  }
  assert.deepEqual(check('요즘',7).miss,['months']);
  assert.deepEqual(check('두 달',2).args,{kind:'house',months:2});
  console.log('구어체 20종 × 도구 인자 3종, 연속 질문·경계 시험 통과');
})().catch(e=>{console.error(e);process.exitCode=1;});
