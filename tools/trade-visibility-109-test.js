const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root={JDJ_MINE:{trades:()=>[],monthDeals:()=>[],won:n=>String(n)+'만원'}};
const ctx={self:root,module:{exports:{}}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/price-sheet.js'),'utf8'),ctx);const P=ctx.module.exports;

const row=['50130','동','단지','84㎡대',84.9,0,[],'','1-1'],id=P.rentIdentity(row);
const rent={units:[['동','단지','84㎡대','1-1',84.9,1,1,null,null,null,[[20260902,84.89,5,0,38,0],[20250411,84.89,4,13000,0,0]]],['동','단지','84㎡대','2-2',84.9,0,1,null,null,null,[[20261101,84.89,5,0,99,0]]]]};
let checks=[];const ck=(n,ok)=>{if(!ok)throw Error(n);checks.push(n);};
ck('정확 매칭',P.rentRows(rent,id,'monthly')[0][4]===38);
ck('전세 분리',P.rentRows(rent,id,'jeonse')[0][3]===13000);
ck('다른 단지 제외',P.rentRows(rent,['50130','동','단지','84㎡대','3-3'],'monthly')===null);
ck('자료 미확인과 0건 구분',P.rentTableHtml(null,id,'jeonse').includes('확인하지 못')&&P.rentTableHtml([],id,'jeonse').includes('확인되지 않았'));
ck('0원 보증금',P.rentTableHtml(P.rentRows(rent,id,'monthly'),id,'monthly').includes('0원')&&P.rentTableHtml(P.rentRows(rent,id,'monthly'),id,'monthly').includes('월 38만원'));
ck('공통 탭',['sale','jeonse','monthly'].every(k=>P.tradesHtml(row,[]).includes('data-jps-kind="'+k+'"')));
ck('안전한 주소',P.rentHref(id).includes('d=50130%7C'));
const six=Array.from({length:6},(_,i)=>[20260101+i,84.89,4,13000+i,0,0]);
root.JDJ_AUTH={on:()=>true,user:()=>null,gate:(...a)=>a.join(' ')};
ck('비회원도 전체 6건(대표 12/11 밤 기본 실거래 공개)',P.rentTableHtml(six,id,'jeonse').includes('1억 3,005만')||P.rentTableHtml(six,id,'jeonse').includes('13005만원'));
ck('비회원 로그인 강요 없음',!P.rentTableHtml(six,id,'jeonse').includes('무료 로그인'));
root.JDJ_AUTH.user=()=>({});
ck('회원 6건',P.rentTableHtml(six,id,'jeonse').includes('13005만원'));
root.JDJ_AUTH.user=()=>null;
ck('5건 이하 강요 없음',!P.rentTableHtml(six.slice(0,5),id,'jeonse').includes('무료 로그인'));

console.log(checks.length+' tests passed',checks);

// Claude 교차 검증 보강(#109): 조각 경로가 비서 카드와 같은 식, 리포트 상품 화면은 심사 중 그대로
const A=require(path.join(__dirname,'../assets/asst-card.js'));
ck('전월세 조각 경로 = 비서 카드',[['11710','신천동','파크리오'],['50130','남원읍 위미리','청호썬비치빌']].every(([c,d,a])=>P.rentQPath(c,d,a)===A.rentQ(c,d,a)));
{ const ctx2={self:{JDJ_MINE:root.JDJ_MINE},location:{pathname:'/premium/r/'},module:{exports:{}}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/price-sheet.js'),'utf8'),ctx2);
  ck('심사 중 리포트 화면은 매매 목록 그대로',!ctx2.module.exports.tradesHtml(row,[]).includes('data-jps-kind')); }
console.log(checks.length+' tests passed (보강 포함)');

// 대표 12/13 #109 재확인: 기본 실거래 금액은 '집값 맞혀 보기' 문제 거래라도 '?'로 가리지 않음(ChatGPT 독립 검토 지적)
{ const src=fs.readFileSync(path.join(__dirname,'../assets/price-sheet.js'),'utf8');
  ck('거래 표에 문제 거래 금액 가림 없음',!/quizHide|today\/quiz\.json|풀고 확인/.test(src));
  const T=[{date:'2026-12-01',ymd:20261201,area:84.9,floor:5,amt:87000}];
  root.JDJ_MINE.trades=()=>T;
  const h=P.tradesHtml(row,T); ck('매매 금액 그대로 표시',h.includes('87000만원')&&!h.includes('<b>?</b>')); }
console.log(checks.length+' tests passed (12/13 가림 없음 포함)');
