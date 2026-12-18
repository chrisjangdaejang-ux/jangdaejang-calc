'use strict';
// 로컬 규칙/모의 경로. 실제 음성 인식 및 외부 모델의 정답률로 해석하지 않는다.
const R=require('./run.js'), assert=require('node:assert/strict');
const topics = {
 sell_when:['잠실 아파트 팔 시기','언제 파는 게 좋을까','갈아타려고 해','매도|팔|시기'],
 multi_order:['집 두 채 매도 순서','뭐부터 팔까','한 채는 전세 줬어','먼저|순서|팔|몇 채'],
 cy_where:['서울 청약','어디에 넣으면 될까','무주택이야','청약|무주택|가점|분양'],
 rental_biz:['임대사업자 세금','뭐가 바뀌었어','아파트 한 채야','사업자|등록|세금|임대'],
 gift_when:['아파트 증여 시기','언제 넘기면 좋을까','아들한테 줄 거야','증여|자녀|아들'],
 buy_when:['내 집 마련 시기','지금 사도 돼','지금은 전세야','매수|사|마련'],
 redev_budget:['광주 재개발 투자','어디를 봐야 돼','현금은 3억이야','재개발|구역|투자'],
 rebuild_live:['재건축 몸테크','어디서 해 볼까','내 돈은 8억이야','재건축|실거주|몸테크'],
 budget_apts:['서울 아파트 매수','대출 끼고 어디를 살 수 있을까','보유금 10억 있어','매수|아파트|대출|현금'],
 find_home:['강남구 방 두 개 아파트','어디서 찾을 수 있을까','전세로 8억까지','방|단지|아파트'],
 budget:['내 집 마련 예산','몇 억짜리까지 가능할까','현금 3억 있어','예산|현금|소득|대출'],
 loan_limit:['주택담보대출 한도','얼마까지 빌릴 수 있어','연봉은 7천이야','대출|소득|연봉|집값'],
 special_loan:['신혼부부 특례대출','나도 받을 수 있을까','혼인한 지 2년 됐어','특례|혼인|신혼|대출'],
 first_home:['생애최초 내 집 마련 혜택','뭘 받을 수 있어','첫 집이야','생애|첫 집|주택|집값'],
 buy_cost:['아파트 매매 부대비용','집값 말고 얼마나 들어','9억짜리야','취득|비용|집값|매매'],
 acq_tax:['아파트 취득세','얼마 내야 돼','9억짜리야','취득세|집값|주택'],
 exempt:['1주택 비과세 요건','언제 충족돼','3년 보유했어','비과세|보유|취득'],
 temp2:['일시적 2주택 비과세','언제까지 팔아야 돼','새 집 산 지 1년 됐어','기존|종전|주택|비과세'],
 prop_tax:['아파트 재산세','얼마 내야 돼','공시가격은 10억이야','재산세|공시|보유세'],
 transfer_tax:['아파트 양도세','얼마 내야 돼','살 때 6억 줬어','양도|취득|매도|주택'],
 jeonse_renew:['전세 만기 재계약','연장해도 돼','두 달 남았어','만기|전세|계약|갱신'],
 rent_raise:['보증금 인상','집주인이 올려 달라는데 어떻게 할까','지금 3억이야','인상|보증금|월세'],
 deposit_safe:['빌라 전세 안전','보증금 돌려받을 수 있을까','보증금 2억이야','안전|보증금|빌라|전세'],
 contract_check:['전세 계약서 특약','뭘 확인해야 돼','등기부도 같이 봐줘','보증금|특약|계약|등기'],
 wolse_conv:['전세와 월세 비교','뭐가 더 저렴할까','전세 4억이야','전세|월세'],
 rent_to_buy:['전세에서 매수로 전환','얼마짜리까지 살 수 있을까','전세금 4억이야','매수|보증금|전세'],
 move_time:['이사 준비 체크리스트','뭐부터 할까','한 달 남았어','이사|전입|체크'],
 broker_fee:['아파트 중개보수','복비 얼마나 내야 돼','매매 9억이야','중개|복비|매매'],
 high_bargain:['청담동 아파트 급매','진짜 싼지 어떻게 알 수 있어','34평이야','시세|단지|급매|가격'],
 school_move:['서울 학군 이사','어디로 갈까','초등학생이 있어','학교|학군|자녀|지역'],
 commute:['삼성역 출퇴근','어디 사는 게 좋을까','대중교통 30분까지','출퇴근|직장|역|지역'],
 redev_stage:['재개발 진행 단계','지금 뭘 확인해야 돼','조합설립 단계야','조합|단계|구역|재개발'],
 switch_order:['집 갈아타기 순서','먼저 파는 게 좋을까','집은 한 채야','먼저|팔|매도|갈아|집값'],
 ad_check:['분양 문자','그대로 믿어도 돼','수익 보장한대','광고|분양|문자|확인'],
 auction:['대전 아파트 경매','어디서 볼 수 있어','유성구로 좁혀줘','경매|낙찰'],
 public_sale:['부산 공매 물건','어디서 찾을 수 있어','아파트만','공매|온비드'],
 cost:['헬리오시티 관리비','얼마 내야 돼','84제곱이야','관리비|공동관리'],
 mart:['헬리오시티 근처 대형마트','어디 있어','걸어서 얼마나 걸려','마트|거리'],
 station:['헬리오시티 가까운 지하철역','어디 있어','두 번째 역도 알려줘','지하철|역'],
 household:['송파구 1인 가구 비중','얼마나 돼','강남구도 같이 봐줘','가구|세대'],
 vacant:['강원도 빈집','얼마나 많아','영월군도 봐줘','빈집|공가'],
 guarantee:['전세보증보험','나도 가입할 수 있을까','보증금은 2억이야','보증|보험'],
 register:['등기부 근저당','뭘 확인해야 돼','전세 들어가려고','근저당|등기|보증금'],
 retire:['은퇴 후 주택연금','얼마 받을 수 있어','지금 65세야','주택연금|은퇴|나이'],
 development:['GTX-B 개통 시기','언제 열릴까','지연될 수도 있어','GTX|개통|예정'],
 supply:['송파구 입주 물량','얼마나 돼','내년도 알려줘','공급|입주|가구'],
 sale_right:['부산 분양권 거래량','몇 건이야','최근 석 달만','분양권|거래량'],
 member_right:['부산 입주권 거래량','몇 건이야','최근 석 달만','입주권|거래량'],
 rent_rate:['오피스텔 임대 수익률','얼마나 나올까','월세는 90만원이야','수익|월세|매입'],
 tax_hold:['종합부동산세','얼마 내야 돼','1주택이야','종부세|공시|종합부동산'],
 appraisal:['잠실주공5단지 공시가격','얼마나 돼','전용 76이야','공시|평형'],
 repair:['재건축 추가분담금','얼마나 내야 돼','권리가액이 6억이야','분담금|권리가액|조합'],
 price:['은마아파트 최근 실거래가','얼마나 돼','전용 84로 보여줘','은마|거래|단지'],
 fraud:['전세사기 예방','뭘 확인해야 돼','다가구 계약이야','사기|계약|보증금'],
};
for(const s of R.D.sc) assert.ok(topics[s.id],s.id);
const queries=[];
function add(id,qs,then,pattern){
 assert.ok(new Set(qs).size>=10);qs.forEach((q,i)=>queries.push({id,i,turns:[q,...then],pattern}));
}
for(const [id,[n,v,f,re]] of Object.entries(topics)){
 const ask=v+'?',alt=v.replace(/까$/,'까요').replace(/돼$/,'되나요').replace(/야$/,'인가요').replace(/어$/,'어요')+'?';
 add(id,[n+' 말인데 '+ask,'혹시 '+n+' '+alt,n+' 알아보는 중이야. '+ask,'저기요, '+alt+' '+n+' 얘기예요',n+' 있잖아. '+ask,'나 좀 도와줘. '+ask+' '+n+' 때문에 그래',n+' 관련해서 좀 물어볼게. '+ask,'있지, '+n+' '+ask,'요즘 '+n+' 고민 중인데 '+ask,'내가 궁금한 건 '+n+'. '+alt,'하나 여쭤볼게요. '+n+' '+alt,n.replace(/ /g,'')+' '+ask],[f,'방금 말한 조건으로 다시 정리해 줘'],re);
}
for(const n of ['아파트','오피스텔','다세대','빌라','연립','단독주택','다가구','상가','점포','사무실','통건물','사옥','꼬마빌딩','지식산업센터','공장','물류센터','창고','토지','농지','임야','공장용지','창고용지','분양권','입주권']){
 const x='서울 강남구',y=n+' 매매';
 add('지도/'+n,[x+' '+y+' 실거래 지도 보여줘',x+'에서 거래된 '+n+' 지도에 띄워줘',n+' 매매 거래 내역 좀 볼까 '+x+' 쪽으로',x+' '+n+' 매매한 거 지도에서 보고 싶어',x+' 쪽 '+n+' 매매 내역 알 수 있나요?',n+' 최근 매매 지도 좀, '+x+'로',x+' '+n+' 어디서 팔렸는지 지도 좀 봐줘','저기 '+x+' '+y+' 실거래 목록 좀 찾아줄래?',x+'에 '+n+' 매매된 거 지도에 찍어 줄래',x+' '+y+' 지도 열어 줘',x+' '+n+' 최근 거래 내역을 지도로 볼래요',x+' '+n+'매매지도 좀'],['그럼 서울 송파구로 바꿔줘','같은 조건으로 마포구는?'],'강남구|11680');
}
const budget=['서울 전세 10억이야','서울에서 전세 십억 정도로 알아보고 있어','서울에 전세 열억 안쪽으로 찾아줘','전세 10억까지 서울로 보고 있어','서울에서 십억 안 넘는 전셋집 구해 줘','서울에 보증금 10억 이하 전세 없을까','서울 전세 십 억까지 가능해','서울 10억 전세 좀 구해줘','서울 전세 10억 안짝으로','서울에서 전세 구하는데 예산이 십억이야','서울 전세로 10억 이내면 좋겠어','서울 쪽 전세 10억원까지 부탁해'];
add('서울전세',budget,['삼성역까지 삼십 분 안에 가고 싶어','아 팔억으로 낮춰줘'],'서울|10억');
function validLink(type,r,code){
 const u=new URL(r.links[0]||'','https://example.invalid/'), p=u.searchParams;
 if(type==='아파트'){
   const q=JSON.parse(p.get('hq')||'{}');
   return u.pathname==='/map/' && q.g?.join()===code && q.t?.join()==='apt' && q.l?.join()==='sale';
 }
 if(p.get('g')!==code)return false;
 if(/단독주택|다가구|입주권|분양권/.test(type))return u.pathname==='/temp/' && r.text.includes(type);
 if(/오피스텔|빌라|연립|다세대|용지|토지|임야|농지/.test(type))return u.pathname==='/check/' && p.get('t')===(type==='오피스텔'?'offi':/빌라|다세대|연립/.test(type)?'villa':'land');
 return u.pathname==='/map/' && p.get('k')==='bld' && (/공장|창고|센터/.test(type)?p.get('us')==='f':p.get('ty')===(/상가|점포|사무실/.test(type)?'c':'g'));
}
async function run(){
 const out=[];
 for(const c of queries){
  if (process.argv[2] && queries.indexOf(c)%4!==+process.argv[2])continue;
  let a;try{a=await R.converse(c.turns,R.envOf())}catch(e){out.push({...c,error:String(e)});continue}
  const turns=a.per.map((p,i)=>({route:a.routes[p.r0],text:a.text.slice(p.start,a.per[i+1]?.start).trim(),links:a.links.slice(p.l0,a.per[i+1]?.l0)}));
  const ok=turns.map((r,i)=>(!c.id.startsWith('지도/') || validLink(c.id.slice(3),r,['11680','11710','11440'][i])) && !!r.text && r.route!=='miss' && !/지금 불러오지 못|잠시 뒤 다시|계산하지 못|못 알아들/.test(r.text) &&
    new RegExp(c.id.startsWith('지도/')?['강남구|11680','송파구|11710','마포구|11440'][i]:c.id==='서울전세'?['서울.*10억|10억.*서울','삼성역.*30분','8억.*삼성역|삼성역.*8억'][i]:c.pattern,'i').test([r.text,...r.links].join(' ')));
  out.push({...c,ok,turns});
 }
 console.log(JSON.stringify(out));
}
if(require.main===module)run();
module.exports=queries;

// 추가 검증은 고정된 정답이 있는 경로에 한정한다.
if(require.main===module){
 const A=require('../../assets/asst-volume'), H=require('../../assets/home-query'), G=require('../../assets/guide-core');
 const seed=A.seedOf('서울 강남구 창고 매매 지도');
 assert.match(A.nextMap(seed,'그럼 서울 송파구로 바꿔줘',H),/창고/);
 for(const t of ['송파구 취득세는?', '송파구 전세로 바꿔줘','마포구 아파트는?', '처음부터'])assert.equal(A.nextMap(seed,t,H),'');
 assert.equal(H.region('다시 정리해 줘').dongs.length,0);
 assert.equal(H.region('서울 전세 예산이 십억이야').gus.length,0);
 assert.ok(H.region('충남 예산군').gus.length);
 assert.ok(H.region('나주시 다시면').dongs.length);
 assert.equal(G.detailFollow('보증금이 2억이야',[]),'');
 assert.equal(G.detailFollow('보증금이 2억이야',[{who:'me',t:'빌라 전세 안전'},{who:'me',t:'상가 매매'}]),'');
}
