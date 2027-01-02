/* engine #420: 등기부 문의는 실제 등기부 입력 영역으로 연결, 비용·민감문서 처리 없음.
 * node tools/asst-registry-action-420-test.js
 */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
// condOf's no-calculation branch only; independent of network/AI and the complete data engine.
global.JDJ_ATOOLS={won:n=>String(n)};
const H=require('../assets/assistant-hybrid.js');
const safety=fs.readFileSync(path.join(__dirname,'../jeonse/safety/index.html'),'utf8');
let passed=0, failed=0;
function check(n,fn){try{fn();passed++;console.log('PASS',n)}catch(e){failed++;console.error('FAIL',n,e.message);}}
const exact=['등기부등본 분석해줄수 있어?','등기 부 등본 확인해줘','등기부 사진 첨부 어디서 해?','등기사항증명서 PDF 읽어줘','등기부 올려도 돼?','등기부 첨부가 안돼','등기부등본 열람하고 싶어','등기부등본 발급 가능한가?','등기부 떼는 방법','등기사항 증명서 검토해 줘','등기부등본 보여줘'];
for(const t of exact){check(t,()=>{const c=H.condOf([],{t});assert.equal(c.t,'등기부등본 확인·분석하기');assert.equal(c.href,'jeonse/safety/#regSec');assert.deepEqual(c.sum,[]);});}
check('실제 목적지 anchor 및 입력 영역',()=>{assert.match(safety,/<section[^>]*id="regSec"/);assert.match(safety,/id="regup"/);});
check('AI 첫 답 HTML에 해당 바로가기, 중복 없음',()=>{
const t='등기부등본 분석해줄수 있어?', c=H.condOf([],{t,links:[{t:'전세 안전',href:'jeonse/safety/'}]});
const h=H.html({kind:'ai',t:'등기부를 올려 주세요.',cond:c,links:[{t:'전세 안전',href:'jeonse/safety/'}]},{esc:s=>String(s),href:x=>x,row:1});
assert.match(h,/href="jeonse\/safety\/#regSec"/);assert.match(h,/등기부등본 확인·분석하기/);assert.equal((h.match(/data-track="asst_cond"/g)||[]).length,1);assert.doesNotMatch(h,/조건 직접 입력해서 찾기/);});
for(const [t,href] of [['대출 한도 알고 싶어','loan/'],['양도세 계산해줘','tax/#cgt'],['전세 안전 점검','jeonse/safety/'],['청약 가점 궁금해','chungyak/'],['전세권이 뭐야?','jeonse/']])check('기존 '+t,()=>{const c=H.condOf([],{t});assert.equal(c.t,H.COND_T);assert.equal(c.href,href);});
check('실제 대출 도구가 선택된 복합 문의는 기존 양식 유지',()=>{const c=H.condOf([{tool:'loan_limit',args:{price:50000}}],{t:'등기부 확인 후 대출 한도 계산',E:{}});assert.equal(c.t,H.COND_T);assert.match(c.href,/^loan\//);});
console.log(passed+'/'+(passed+failed)+' passed');process.exitCode=failed?1:0;