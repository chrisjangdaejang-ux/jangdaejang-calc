/* #440 UI-only: actual shared renderer, no AI/server or tax accuracy claims. */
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
 for(const x of ['hy-lead','핵심 결과','hy-explain','계산 과정','입력값 확인','산출 내역','hy-miss','조건에 따라 달라져요','hy-evidence','시험 기준일','검증용 가정','시험 출처','다른 조건으로 다시 볼까요?','계산 양식']) assert(out.includes(x),subject+' 누락 '+x);
 assert(out.indexOf('핵심 결과')<out.indexOf('산출 내역'));
 count++;
}
const brief=H.html({kind:'ai',t:'짧은 답'},opts);assert(!/hy-evidence|hy-explain|<details/.test(brief));count++;
const meta=H.html({kind:'ai',t:'요약',src:[{t:'공식 출처'}]},opts);assert(meta.includes('공식 출처')&&!meta.includes('<details'));count++;
const table=H.html({kind:'ai',t:'거래 비교\n\n전체 설명',tbl:{head:['지역','금액'],rows:[['테스트','1']]},tradeTables:[{cap:'최근 거래',head:['날짜','가격'],rows:[['날짜','가격']],href:'trades/?k=apt&g=11110',label:'전체 거래 보기'}]},opts);assert(table.includes('<table')&&table.includes('전체 거래 보기')&&table.includes('전체 설명')&&!table.includes('<details')); count++;
const safe=H.html({kind:'ai',t:'<script>bad</script>\n\n**<img src=x>**'},opts);assert(safe.includes('&lt;script&gt;')&&safe.includes('&lt;img src=x&gt;')&&!safe.includes('<script>'));count++;
console.log('PASS '+count+'/'+count+' common renderer cases (not live AI or production deployment)');

/* Optional independent Chromium component test. Not a full deployed page. */
if(process.argv.includes('--browser')) (async()=>{
 const {chromium}=require('playwright');
 const br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 let n=0;
 try{
 for(const width of [360,390,412,1280]){
 const page=await br.newPage({viewport:{width,height:800}});
 const sample={kind:'ai',t:'예상 결과는 **검증 예시**입니다.\n\n계산 과정\n1. 매도가 30억 원\n2. 취득가 12억 원\n3. 필요경비 차감 전 차익 18억 원\n\n놓치기 쉬운 점: 실제 세액은 공식 계산 도구로 확인해야 합니다.\n\n조건을 바꿔볼까요?',asOf:['시험 기준일'],assume:['화면 시험 예시'],src:[{t:'출처 표기 예시',url:'https://example.com'}],links:[{t:'계산 양식',href:'tax/'}]};
 await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font:16px system-ui;color:#191F28;background:#F5F6FA}main{max-width:760px;margin:auto;padding:12px}.gb{background:white;padding:14px;border:1px solid #D4D1EF;border-radius:16px}'+H.CSS+'</style><main>'+H.html(sample,opts)+'</main>');
 for(const t of ['검증 예시','계산 과정','매도가 30억 원','취득가 12억 원','차익 18억 원','조건을 바꿔볼까요?','시험 기준일','출처 표기 예시']) assert(await page.getByText(t,{exact:false}).first().isVisible(),width+'px '+t);
 assert.equal(await page.locator('details').count(),0);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px horizontal overflow');
 await page.close();n++;
 }
 }finally{await br.close()}
 console.log('PASS '+n+'/4 Chromium component viewport tests (not production page)');
})().catch(e=>{console.error(e);process.exitCode=1});
