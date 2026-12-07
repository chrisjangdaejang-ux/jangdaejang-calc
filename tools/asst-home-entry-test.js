/* #162 홈에서 기존 시험 비서 대화 한 번에 진입. node tools/asst-home-entry-test.js */
const fs=require('fs'),path=require('path'),assert=require('assert');
const h=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const js=h.split('/* #162 기존 미리보기 기기에서만')[1].split('</script>')[0].split('*/')[1];
function run(live,pv,fail){const link={hidden:true},ev={};const win={JDJ_SITE:{ASSISTANT_ENABLED:live},addEventListener:(n,f)=>ev[n]=f};const ls={getItem:()=>{if(fail)throw Error('blocked');return pv}};new Function('document','window','localStorage',js)({getElementById:()=>link},win,ls);return{link,ev,set:v=>{pv=v}}}
assert.ok(run(false,null).link.hidden);
assert.ok(!run(false,'1').link.hidden);
assert.ok(run(false,'0').link.hidden);
assert.ok(!run(true,null).link.hidden);
assert.ok(run(false,null,true).link.hidden);
let q=run(false,'1');q.set(null);q.ev.pageshow();assert.ok(q.link.hidden);
q.set('1');q.ev.storage({key:'jdj_assistant_preview'});assert.ok(!q.link.hidden);
assert.ok(h.includes('id="homeAsstEntry" class="home-asst-entry" href="assistant/" hidden'));
assert.ok(h.indexOf('id="homeAsstEntry"')<h.indexOf('</header>'));
assert.ok(h.includes('.home-asst-entry[hidden]{display:none!important}'));
console.log('asst-home-entry: 10 checks passed');
