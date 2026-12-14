'use strict';
const assert = require('node:assert/strict');
const T = require('../assets/assistant-tools');
const rules = require('../assets/asst-rule-tools').make({});
const grade = require('./ai-live/grade').grade;
const turns = require('../assets/asst-llm-eval').turnsOf(require('./ai-live/sets/fields-v1.json'));
function check(sid, tool, results, text, pass) {
  const x = turns.find(a => a.sid === sid);
  const g = grade(x,{live:true,kind:'hy',tools:[tool],res:results.map(r=>({tool,r})),text},{});
  assert.equal(!g.fails.length, pass, sid+' '+g.fails.join(', '));
}
(async()=>{
  const fail = {ok:false,why:'ask_user',need:['months']};
  const v = {ok:true,value:{area:'노원구',kind:'apt',now:1432,yago:1518,provisional:{month:'202611',count:379}},basis:['11월 잠정 379건']};
  check('F-sale-09','trade_volume',[fail,fail,fail],'노원구 거래량을 불러오지 못했어요.',false);
  check('F-sale-09','trade_volume',[v],'노원구 거래량 1432건, 작년 1518건',false);
  check('F-sale-09','trade_volume',[fail,v],'노원구 거래량 1,432건, 작년 1,518건. 11월 잠정 379건',true);
  for (const [id,kind,tool] of [['F-cy-03','info','rule_info'],['F-cy-08','info','rule_info'],['F-rent-04','calc','calc_card']]) {
    const r = await rules.run(kind,turns.find(a=>a.sid===id).t);
    check(id,tool,[r],r.basis.join(' '),true);
    check(id,tool,[r],'기준을 다시 확인하세요.',false);
  }
  const rent = await rules.run('calc','월세 100만 원에 보증금 1억 원을 전세로 바꾸면 얼마인지 연 5%');
  assert.match(rent.value.head,/3억 4,000만/);
  assert.doesNotMatch(rent.value.head,/4%/);
  assert.match((await rules.run('calc','분양가 9억 계약금 15%')).value.head,/1억 3,500만/);
  const ix = require('./fixtures/asst-rank.json');
  const units = [40000,98000,99000,101000,95000,94000,92000].map(p=>['11680','테스트동','단지'+p,'a',59,0,[p,p,p],[2,2,2],String(p)]);
  const env = {ix,loadSido:async()=>units,M:{counts:x=>x,toPrice:p=>p},rules:{nearestStation:async d=>d.price===98000?{n:'테스트역',m:350}:null}};
  const rank = rankQuery=>T.run({id:'c',tool:'region_rank',args:{region:'강남구',price_max:100000,metric:'lo'}},{...env,rankQuery});
  const a = await rank('강남구 10억 이하로 살 수 있는 아파트 있어?');
  assert.match(a.value.rows[0],/단지98000.*테스트역.*350m/);
  assert.doesNotMatch(a.value.rows.join(' '),/단지40000|단지101000/);
  assert.match((await rank('강남구 10억 이하 가장 싼 아파트')).value.rows[0],/단지40000/);
  env.rules = null;
  assert.match((await rank('강남구 예산 10억 추천')).value.rows[0],/단지99000.*미확인/);
  // 한 회차 안에서 비율 변경, 주제 전환, 조건 정정, 다시 회상하기.
  const run = require('./assistant-eval/run'), core = require('../assets/guide-core');
  const seq = ['내 돈 1억이면 가능해?', '아니 2억으로 정정할게', '연봉 6천이고 빚은 없어',
    '보증금 1억 월세 100만 원을 전세로 바꾸면 얼마야?', '연 5%로 보면?', '그럼 6프로는?',
    '분양가 9억 계약금 10%면 얼마야?', '20%면?', '15퍼면?', '생애최초 특별공급 조건은?', '앞에서 정정한 내 돈은 얼마라고 했지?'];
  const rec = await run.converse(seq,run.envOf());
  const line = i => rec.text.slice(rec.per[i].start,rec.per[i+1]?.start);
  assert.match(line(4),/5% 가정 3억 4,000만/);
  assert.doesNotMatch(line(4),/4%|6%/);
  assert.match(line(5),/6% 가정 3억 원/);
  assert.match(line(6),/10% 가정 9,000만/);
  assert.match(line(7),/20% 가정 1억 8,000만/);
  assert.match(line(8),/15% 가정 1억 3,500만/);
  assert.match(line(9),/국민주택.*민영주택/s);
  assert.match(line(10),/정정하신 자기자금은 2억 원/);
  const direct = require('../assets/asst-rule-tools').directTurn;
  const log = seq.map(t=>({who:'me',t}));
  for (const q of ['5%면?', '분양가 9억 계약금 0%', '분양가 9억 계약금 10%면 해약 위약금은?', '분양가 9억 계약금과 대출 얼마야?'])
    assert.equal(direct(q,log,core),null,q);
  assert.equal(direct('20%면?',[{who:'me',t:seq[6],at:1}],core),null);
  assert.equal(direct(seq.at(-1),[{who:'bot',t:'내 돈 1억'}],core),null);
  assert.equal(direct('연 5%면?',[{who:'me',t:seq[6]}],core),null);
  const rentFollow = await run.converse(['가락(1차)쌍용아파트 시세','그럼 전세는?','월세는?'],run.envOf());
  assert.match(rentFollow.text,/가락\(1차\)쌍용아파트 84㎡대 전세는 최근 8억 원/);
  assert.match(rentFollow.text,/가락\(1차\)쌍용아파트 84㎡대 월세는 보증금 5억 원/);
  assert.doesNotMatch(rentFollow.text,/어느 단지/);
  console.log('313 조회·금액·청약·예산 회귀 확인');
})().catch(e=>{console.error(e);process.exitCode=1;});
