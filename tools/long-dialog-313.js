// 외부 호출 없는 고정 질문 검사. 채점은 아래 지정한 발화만, 전체 상담 승인은 별도.
'use strict';
const R = require('./assistant-eval/run'), assert = require('node:assert/strict');
const types='아파트 빌라 단독주택 상가 건물 오피스텔 토지 공장'.split(' '),regions='서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' ');
const intent='매매 전세 월세 세금 대출 갈아타기 재개발 청약 매도 취득세 중개보수 증여 임대수익 경매 계약금 권리분석 실거래가 거래량 임대차'.split(' ');
const all=[];
(async()=>{
for(const k of types)for(const a of intent){
 if(a==='청약'&&['공장','토지'].includes(k))continue;
 const j=all.length,r=regions[j%17],s=regions[(j+7)%17],b=types[(types.indexOf(k)+1)%8];
 const qs=[r+' '+k+' '+a+' 관련해서 뭐부터 확인해야 돼?', '그 지역 최근 거래량은?', '작년이랑 비교해줘', '반년으로 보면?',s+'에서는 어때?',s+' '+k+' '+a+'도 같은 기준이야?', '계약할 때 조심할 건?', '내 돈 1억이면 가능해?', '아니 2억으로 정정할게', '그럼 대출은 얼마까지 돼?', '연봉 6천이고 빚은 없어', '변동금리라면?', r+' '+b+' 쪽으로 바꿔볼래', '거기 최근 실거래가 있어?', '가장 최근 계약이 언제야?', '그럼 월세는?', '보증금 1억 월세 100만 원을 전세로 바꾸면 얼마야?', '연 5%로 보면?', '이제 청약 얘기로 넘어갈게', '분양가 9억 계약금 10%면 얼마야?', '20%면?', '생애최초 특별공급 조건은?',r+' '+k+' '+a+' 얘기로 돌아가자', '먼저 확인해야 할 서류는?', '앞에서 정정한 내 돈은 얼마라고 했지?'];
 // 매회 금액과 비율을 바꿔 고정 문구 통과를 막는다.
 const dep=1+j%3, monthly=100+25*(j%4), price=6+j%5, cash=2+j%6;
 const rate=[4,5,6][j%3], second=[15,20][j%2];
 qs[8]='아니 '+cash+'억으로 정정할게';
 qs[16]='보증금 '+dep+'억 월세 '+monthly+'만 원을 전세로 바꾸면 얼마야?';
 qs[17]='연 '+rate+'%로 보면?';
 qs[19]='분양가 '+price+'억 계약금 10%면 얼마야?';
 qs[20]=second+'%면?';
 const z=await R.converse(qs,R.envOf());all.push({k,a,r,turns:z.per.map((p,i)=>({q:p.t,t:z.text.slice(p.start,z.per[i+1]?.start).trim()}))});

 const turns=all[j].turns;
 assert.equal(turns.length,25);
 const amount = (i,expected) => {
   const found = turns[i].t.split('\n')[0].replace(/[, ]/g,'').match(/(?:([0-9]+)억)?(?:([0-9]+)만)?원(?=이에요|$)/);
   assert.ok(found && (found[1] || found[2]), j+' '+turns[i].t);
   assert.equal(Number(found[1]||0)*10000+Number(found[2]||0),expected,j+' '+turns[i].t);
 };
 amount(17,dep*10000+monthly*1200/rate);
 amount(19,price*1000);
 amount(20,price*second*100);
 assert.match(turns[21].t,/국민주택.*민영주택/s);
 amount(24,cash*10000);
}
assert.equal(all.length,150);
console.log('150회 × 25턴 모의 상담에서 회차별 5개 지정 항목 확인');
})().catch(e=>{console.error(e);process.exitCode=1;});
