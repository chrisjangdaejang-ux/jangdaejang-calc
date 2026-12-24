/* #411: 실제 계약 이력으로 거래 사례/단가/전체 보기. node tools/asst-redev-trades-test.js */
'use strict';
const assert = require('node:assert/strict');
const P = require('../assets/asst-redev-pick.js');
const HY = require('../assets/assistant-hybrid.js');
const AD = require('../assets/asst-data-tools.js');
const fs = require('node:fs');
const range = {from:'20241201',to:'20261220'};
const b = {b:[{d:'문화동',j:'1',n:'테스트빌라',p:30000,dt:'20261219',tr:[['20261219',30000,82.644625,40,2],['20261217',25000,80,30,2],['20261217',25000,80,35,2]]},{d:'다른동',j:'1',n:'다른빌라',tr:[['20261219',9999,40,10,2]]}]};
const h = {hm:'201001',to:'202612',ta:{'문화동|1|테스트빌라':[[20261217,80,2,25000,0],[20261219,82.644625,2,30000,0],[20261217,80,2,25000,0],[20241201,50,0,8000,1],[20241130,50,1,8000,0],[20261221,50,1,8000,0],[20261218,0,1,1000,1]],'문화동|2|이력전용':[[20261215,50,2,9000,1]],'다른동|1|다른빌라':[[20261219,40,2,9999,0]]}};
let n=0;
function check(name,fn){fn();n++;console.log('통과: '+name)}
(async()=>{
  check('구역 동명',()=>{assert.deepEqual(P.dongCandidates('도마·변동3'),['도마동','변동']);assert.equal(P.dongOf('문화동8'),'문화동');assert.equal(P.dongOf('대화동1'),'대화동');assert.equal(P.dongOf('선화2'),'선화동');assert.equal(P.dongOf('계림4'),'계림동')});
  check('한국시간 기간',()=>assert.deepEqual(P.tradeWindow(new Date('2026-12-19T15:30:00Z')),range));
  const t = P.tradeRows(b,h,['문화동'],range);
  check('개별 계약 수, 중복 계약 유지, 타 동/기간 밖 제외, 이력 전용 건물 포함',()=>{assert.equal(t.rows.length,6);assert.equal(t.rows.filter(x=>x.date==='20261217').length,2);assert.equal(t.rows[0].date,'20261219');assert.equal(t.rows.at(-1).date,'20241201');assert.equal(t.full,true);assert(t.rows.some(x=>x.name==='이력전용'));assert(t.rows.every(x=>x.dong==='문화동'))});
  check('3.3㎡당 가격/전용·대지권 구분',()=>{assert.equal(P.unitPrice(30000,82.644625),1200);assert.equal(P.unitPrice(30000,40),2479);assert.equal(P.formatTrade(t.rows[0])[6],'1,200만 원');assert.equal(P.formatTrade(t.rows[0])[4],'2,479만 원');assert.equal(P.formatTrade(t.rows[0])[2],'40㎡ (약 12.1평)');assert.equal(P.landLabel(0),'미확인');assert.equal(P.landLabel(null),'미확인');assert(P.tradeHead.includes('대지지분 (㎡·평)'));assert.equal(P.unitPrice(1000,0),null)});
  check('대지권 충돌 및 결측 추정 금지',()=>{assert(t.rows.filter(x=>x.date==='20261217').every(x=>x.land===null));assert.equal(P.formatTrade(t.rows.find(x=>x.a===null))[6],'미확인');assert.equal(P.formatTrade(t.rows.at(-1))[1].includes('0층'),true)});
  check('전체 이력 미확인·동명 불일치·오류 구분',()=>{let s=P.tradeRows(b,null,['문화동'],range);assert.equal(s.full,false);assert.equal(s.rows.length,3);assert.equal(P.tradeRows(b,h,['문화동','없는동'],range).full,false);assert.equal(P.tradeRows(null,null,['문화동'],range).hasSource,false);assert.equal(P.tradeRows(b,{...h,to:'202611'},['문화동'],range).full,false)});
  check('자료 허용 경로만',()=>{assert(AD.AUX_RE.test('villa/h/30140'));assert(!AD.AUX_RE.test('villa/h/../x'))});
  const Z={v:'2026-12-20',z:[{id:'x',n:'문화동8',gn:'중구',sido:'대전광역시',g:'30140',lv:10,t:'rd'}]};
  const r=await P.run({region:'대전',budget:40000},{now:new Date('2026-12-20T01:00:00Z'),loadAux:async p=>p==='redev/zone/index'?Z:p==='villa/30140'?b:p==='villa/h/30140'?h:null});
  check('답변 최근 5건/전체 6건 링크와 기간 요약',()=>{assert(r.ok);assert.equal(r.value.items[0].entry.n,6);assert.equal(r.tradeTables[0].rows.length,4);assert.equal(r.tradeTables[1].rows.length,5);assert(r.tradeTables[1].label.includes('6건'));const u=new URL(r.tradeTables[1].href,'https://example.test/');assert.equal(u.searchParams.get('d'),'문화동');assert.equal(u.searchParams.get('from'),range.from);assert.equal(u.searchParams.get('to'),range.to)});
  const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  check('답변 화면 HTML: 표 5건과 실제 전체보기 링크/단가/기준 표기',()=>{const html=HY.html({kind:'ai',t:'테스트 답변',tbl:r.tbl,tradeTables:r.tradeTables},{esc,href:u=>'../'+u});assert(html.includes('최근 공개 거래 전체 보기 (6건)'));assert(html.includes('전용 3.3㎡당'));assert(html.includes('대지지분 3.3㎡당'));assert(html.includes('총 매매가'));assert(html.includes('토지만의 독립 거래가·감정가는 아님'));assert(html.includes('asst_trade_all'));assert(html.includes('../villa/trades/?g=30140'));assert(html.includes('구역 내부 거래로 확인된 것은 아님'));assert(html.includes('이력전용'));assert(html.includes('최근 1년'));assert(html.includes('최근 6개월'));assert(html.includes('최근 3개월'));assert(html.includes('최근 1개월'));assert(html.includes('단가 계산 가능'))});
  check('전체 조회 화면 존재·같은 데이터 함수·추가 펼치기',()=>{const f=fs.readFileSync(require('node:path').join(__dirname,'../villa/trades/index.html'),'utf8');assert(f.includes('P.tradeRows(b,h,d,range)'));assert(f.includes("get('h/'+g)"));assert(f.includes("show(t.rows.length)"));assert(f.includes('전체 거래 펼치기'))});
  // 브라우저 없이 DOM과 공개 JSON 응답만 모의해 페이지의 실제 이벤트 코드를 실행한다.
  const html = fs.readFileSync(require('node:path').join(__dirname,'../villa/trades/index.html'),'utf8');
  const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  const els = {};
  function node(tag) { return {tag,children:[],hidden:false,textContent:'',appendChild(x){if(x.tag==='fragment')this.children.push(...x.children);else this.children.push(x);return x},addEventListener(k,f){this[k]=f}}; }
  const many = {...h,ta:{'문화동|1|테스트빌라':Array.from({length:123},()=>[20261219,82.644625,2,30000,0])}};
  const doc = {getElementById:id=>els[id]||(els[id]=node(id)),createElement:tag=>node(tag),createDocumentFragment:()=>node('fragment')};
  await require('node:vm').runInNewContext(script,{window:{JDJ_REDEVPICK:P},location:{search:'?g=30140&d='+encodeURIComponent('문화동')+'&from=20241201&to=20261220',pathname:'/jangdaejang-calc/villa/trades/'},URLSearchParams,document:doc,fetch:async url=>({ok:true,json:async()=>url.includes('/h/')?many:b})});
  check('전체 조회 이벤트: 50건 최초 → 100건 → 123건 모두 펼치기',()=>{assert.equal(els.statsRows.children.length,4);assert.equal(els.rows.children.length,50);assert.equal(els.more.hidden,false);els.more.click();assert.equal(els.rows.children.length,100);els.all.click();assert.equal(els.rows.children.length,123);assert.equal(els.more.hidden,true);assert.equal(els.all.hidden,true);assert(els.count.textContent.includes('123 / 123'))});
  check('달력 기간 경계·윤년·월말',()=>{assert.equal(P.periodFrom('20261220',12),'20251221');assert.equal(P.periodFrom('20261220',6),'20260621');assert.equal(P.periodFrom('20261220',3),'20260921');assert.equal(P.periodFrom('20261220',1),'20261121');assert.equal(P.periodFrom('20240331',1),'20240301');assert.equal(P.periodFrom('20240229',12),'20230301');assert.equal(P.periodFrom('20261130',6),'20260601');assert.equal(P.periodFrom('20261130',1),'20261101')});
  check('4기간 계약 건수와 대지지분 단가 표본/중간값 독립 계산',()=>{const rows=[{date:'20251220',p:1000,land:5},{date:'20251221',p:10000,land:33.05785},{date:'20260621',p:20000,land:33.05785},{date:'20260921',p:30000,land:33.05785},{date:'20261120',p:40000,land:33.05785},{date:'20261121',p:50000,land:33.05785},{date:'20261220',p:60000,land:null,a:60},{date:'20261221',p:70000,land:33.05785}];const s=P.periodStats(rows,'20261220');assert.deepEqual(s.map(x=>[x.n,x.unitN,x.unitMedian]),[[2,1,5000],[4,3,4000],[5,4,3500],[6,5,3000]]);const a=P.periodStats(rows,'20261220',r=>r.a);assert.equal(a[0].unitN,1);assert.equal(a[0].unitMedian,3306);assert.equal(P.periodStats([],'20261220')[0].unitMedian,null)});
  check('원계약 대지지분 6번째 칸 우선, 기존 정확 일치만, 대체 금지',()=>{const source={hm:'201001',to:'202612',ta:{'문화동|1|테스트빌라':[[20261219,82.644625,2,30000,0,45],[20261218,50,2,10000,0,null]]}};const t=P.tradeRows(b,source,['문화동'],range);assert.equal(t.rows[0].land,45);assert.equal(t.rows[1].land,null);assert.equal(P.periodStats(t.rows,'20261220')[0].unitN,1)});
  console.log(n+'개 검증 묶음 통과');
})().catch(e=>{console.error(e);process.exitCode=1});
