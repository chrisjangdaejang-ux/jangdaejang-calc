/* #132 주요 분양 이슈 우선 + 편집 검증 자료 유효일 검사 */
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const N=require('./news-collect.js'),A=require('../assets/assistant-core.js');
const E=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/news-editorial.json'),'utf8'));
const day='2026-12-08',now=Date.parse(day+'T08:00+09:00');
const raw=[{t:'‘디에이치 반포124’ 분양가상한제 역대 최고가 확정',src:'A',u:'https://example.com/a',pd:'2026-12-07T12:00+09:00'},{t:'‘디에이치 반포124’ 분양가상한제 역대 최고가 확정',src:'B',u:'https://example.com/b',pd:'2026-12-07T13:00+09:00'},{t:'‘가상아파트’ 신규 분양 홍보',src:'C',u:'https://example.com/c',pd:'2026-12-07T12:00+09:00'}];
assert.ok(N.majorSupply(raw[0].t));assert.ok(!N.isPromo(raw[0].t));assert.ok(N.isPromo(raw[2].t));assert.ok(N.build(raw,now).items.some(x=>x.major&&x.n===2));
const ctx={today:day,M:{date:day,status:'ok'},qa:{date:day,mode:'normal'},editorial:E,prefs:{areas:[]}},L=A.proactive(ctx),card=L.find(x=>x.ty==='editorial');
assert.ok(card&&card.num.includes('33억')&&card.list.some(x=>x.includes('53.5억원')));assert.equal(L[0].ty,'editorial');assert.ok(!A.proactive({...ctx,today:'2026-12-09'}).some(x=>x.ty==='editorial'));assert.ok(!A.proactive({...ctx,qa:{date:day,mode:'hold'}}).some(x=>x.ty==='editorial'));assert.equal(A.msgKey(card,day),A.msgKey(card,'2026-12-09'));assert.ok(card.links.length===3&&card.ask.length>=2);
console.log('asst-major-news: 10 checks');
