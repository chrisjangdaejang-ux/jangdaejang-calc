/* #440 UI-only: actual shared renderer, no AI/server or tax accuracy claims. */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const assert = require('node:assert/strict');
const H = require('../assets/assistant-hybrid.js');
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const opts = {esc, href:x=>x, row:1};
let count=0;
const checks = ['양도세','취득세','종부세','대출 상환','상가 수익률','토지 3.3㎡ 가격','재개발 지분','청약 납부','전월세 전환','갈아타기','중개보수','은퇴 현금흐름','오피스텔 실거래'];
for (const subject of checks) {
 const hy={kind:'ai',t:subject+' **핵심 결과**\n\n계산 과정\n1. 입력값 확인\n2. 산출 내역\n\n놓치기 쉬운 점: 조건에 따라 달라져요.\n\n다른 조건으로 다시 볼까요?',asOf:['시험 기준일'],assume:['검증용 가정'],src:[{t:'시험 출처',url:'https://example.com/'}],links:[{t:'계산 양식',href:'tax/'}]};
 const out=H.html(hy,opts);
 assert(!/<details\b|설명 더 보기|기준·출처 보기/.test(out), subject+' 접힘');
 for(const x of ['핵심 결과','hy-explain','계산 과정','입력값 확인','산출 내역','hy-miss','조건에 따라 달라져요','hy-evidence','시험 기준일','검증용 가정','시험 출처','다른 조건으로 다시 볼까요?','계산 양식']) assert(out.includes(x),subject+' 누락 '+x);
 assert(out.indexOf('핵심 결과')<out.indexOf('산출 내역'));
 count++;
}
const brief=H.html({kind:'ai',t:'짧은 답'},opts);assert(!/hy-evidence|hy-explain|<details/.test(brief));count++;
const meta=H.html({kind:'ai',t:'요약',src:[{t:'공식 출처'}]},opts);assert(meta.includes('공식 출처')&&!meta.includes('<details'));count++;
const table=H.html({kind:'ai',t:'거래 비교\n\n전체 설명',tbl:{head:['지역','금액'],rows:[['테스트','1']]},tradeTables:[{cap:'최근 거래',head:['날짜','가격'],rows:[['날짜','가격']],href:'trades/?k=apt&g=11110',label:'전체 거래 보기'}]},opts);assert(table.includes('<table')&&table.includes('전체 거래 보기')&&table.includes('전체 설명')&&!table.includes('<details')); count++;
const safe=H.html({kind:'ai',t:'<script>bad</script>\n\n**<img src=x>**'},opts);assert(safe.includes('&lt;script&gt;')&&safe.includes('&lt;img src=x&gt;')&&!safe.includes('<script>'));count++;

// #440 v2: all property types use structured calculation fields only, no invented amounts.
for(const type of ['아파트','빌라','단독','다가구','오피스텔','상가','건물','토지','농지','임야','분양권','재개발','재건축']){
 const payload={title:type+' 계산 시험',inputs:[{label:'입력',value:'12억 원'}],result:{label:'검증용 금액',value:0,note:'조건부 예시'},rows:[{label:'산출',value:'0원',note:'시험 설명'}]};
 const views=H.calcViewsOf([{r:{ok:true,calcView:payload,assumed:'명시 가정',asOf:'시험 기준'}},{r:{ok:false,calcView:payload}}]);
 assert.equal(views.length,1);assert.equal(views[0].result.value,'0');
 const o=H.html({kind:'ai',t:'설명 문장\n\n추가 판단 안내',calcViews:views},opts);
 for(const x of [type+' 계산 시험','hy-inputs','12억 원','hy-result','검증용 금액','조건부 예시','계산 과정','0원','시험 설명','명시 가정','시험 기준','추가 판단 안내']) assert(o.includes(x),type+' 누락 '+x);
 assert(!o.includes('<details'));count++;
}
assert.equal(H.calcViewsOf([{r:{ok:false,value:{calcView:{title:'실패',result:{label:'세금',value:0}}}}}]).length,0);count++;
assert.equal(H.calcViewsOf([{r:{ok:true,calcView:{title:'미입력',rows:[{label:'없음',value:null}],result:{label:'없음',value:null}}}}]).length,0);count++;
const mt=H.html({kind:'ai',t:'결과\n\n| 항목 | 값 |\n| --- | ---: |\n| 금액 | **12억 원** |\n| 기준 | <script> |\n\n설명입니다.'},opts);
assert(mt.includes('hy-mdtable')&&mt.includes('<th scope="row">금액</th>')&&mt.includes('<b>12억 원</b>')&&mt.includes('&lt;script&gt;')&&mt.includes('설명입니다.')&&!mt.includes('<script>'));count++;
const plain=H.html({kind:'ai',t:'첫째 | 둘째\n\n- 목록 1\n- 목록 2\n\n끝'},opts);assert(!plain.includes('hy-mdtable')&&plain.includes('첫째 | 둘째')&&plain.includes('<ul><li>목록 1</li><li>목록 2</li>')&&plain.includes('끝'));count++;

// Land-use advice without a parcel number. Synthetic content, not a model answer.
const uses = ['체험농장', '시설재배', '가공·보관', '야외 레저', '소규모 숙박', '정원 카페', '장기임대'];
const ideas = ['세부 허용 여부는 필지별로 확인해야 해요.', '입지 조건에 따라 대안을 나눠 볼게요.', ...uses.map(u => '- ' + u + ' 운영 조건 검토'), '어느 쪽에서 차량이 진입하나요?'];
const proposal = H.html({kind:'ai', t:ideas.join('\n\n')},opts);
assert(!/<details\b|설명 더 보기/.test(proposal));
for (const label of uses) assert(proposal.includes(label), '개발 대안이 사라짐 ' + label);
assert(proposal.includes('어느 쪽에서 차량이 진입하나요?'));
assert(proposal.indexOf(uses[0]) < proposal.indexOf(uses.at(-1))); count++;
assert(H.AI_SELF && typeof H.calcViewsOf === 'function', '기존 AI 도구 사용 및 계산 표시 기능 모두 유지'); count++;

console.log('PASS '+count+'/'+count+' common renderer cases (not live AI or production deployment)');

/* Optional independent Chromium component test. Not a full deployed page. */
if(!process.argv.includes('--browser')) require('./verdict.js').unknown('browser','화면 확인은 --browser 로만'); else (async()=>{
 const {chromium}=require('playwright');
 const br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 let n=0;
 try{
 for(const width of [360,390,412,1280]){
 const page=await br.newPage({viewport:{width,height:800}});
 const sample={kind:'ai',t:'예상 결과는 **검증 예시**입니다.\n\n계산 과정\n1. 매도가 30억 원\n2. 취득가 12억 원\n3. 필요경비 차감 전 차익 18억 원\n\n놓치기 쉬운 점: 실제 세액은 공식 계산 도구로 확인해야 합니다.\n\n조건을 바꿔볼까요?',asOf:['시험 기준일'],assume:['화면 시험 예시'],src:[{t:'출처 표기 예시',url:'https://example.com'}],links:[{t:'계산 양식',href:'tax/'}],calcViews:H.calcViewsOf([{r:{ok:true,calcView:{title:'계산 확인 양식',inputs:[{label:'취득가',value:'12억 원'},{label:'매도가',value:'30억 원'}],result:{label:'필요경비 차감 전 차익',value:'18억 원'},rows:[{label:'필요경비',value:'입력 필요'},{label:'검증용 긴 조건명과 면적 정보',value:'가정 명시, 실제 계산 아님'}]}}}])};
 await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font:16px system-ui;color:#191F28;background:#F5F6FA}main{max-width:760px;margin:auto;padding:12px}.gb{background:white;padding:14px;border:1px solid #D4D1EF;border-radius:16px}'+H.CSS+'</style><main>'+H.html(sample,opts)+'</main>');
 for(const t of ['검증 예시','계산 과정','매도가 30억 원','취득가 12억 원','차익 18억 원','조건을 바꿔볼까요?','시험 기준일','출처 표기 예시','계산 확인 양식','필요경비 차감 전 차익','입력 필요','검증용 긴 조건명과 면적 정보']) assert(await page.getByText(t,{exact:false}).first().isVisible(),width+'px '+t);
 assert.equal(await page.locator('details').count(),0);
 assert(await page.locator('.hy-result strong').evaluate(x=>parseFloat(getComputedStyle(x).fontSize)>=23));
 assert(await page.locator('.hy-lead p').evaluate(x=>parseFloat(getComputedStyle(x).fontSize)>=16));
 assert(await page.locator('.hy-calc-t').isVisible());
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px horizontal overflow');
 await page.close();n++;
 }
 }finally{await br.close()}
 console.log('PASS '+n+'/4 Chromium component viewport tests (not production page)');
})().catch(e=>{console.error(e);process.exitCode=1});
