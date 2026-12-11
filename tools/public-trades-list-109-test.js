/* #109 공개된 거래 목록 잘림 방지: UI 로직 검증, 실제 화면/전 기간 데이터 검증 아님 */
const fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..');let count=0;
for(const f of ['offi-view.js','villa-view.js']){
 const s=fs.readFileSync(path.join(root,'assets',f),'utf8');
 const a=s.match(/  const tradeRows = .*\n  const tradeMore = .*\n/);
 assert(a,f+' helper');
 const api=new Function(a[0]+'return {tradeRows,tradeMore}')();
 for(const n of [10,20,30])for(const len of [0,1,n,n+1,73]){
  const rows=Array.from({length:len},(_,i)=>i);
  const html=api.tradeRows(rows,n,x=>'<tr><td>'+x+'</td></tr>');
  assert.equal((html.match(/<tr/g)||[]).length,len);
  assert.equal((html.match(/class="jps-more" hidden/g)||[]).length,Math.max(0,len-n));
  assert.equal(Boolean(api.tradeMore(rows,n)),len>n);
  count+=3;
 }
 assert(!/\b(?:jl|rn|tr|tr\.list|c\.w)\.slice\(0, (?:10|20|30)\)\.map/.test(s));count++;
}
const c=fs.readFileSync(path.join(root,'assets','comm-view.js'),'utf8');
assert(!/sameGroup\([^\n]*?\.slice\(0, 30\)\.map/.test(c));count++;
assert(c.includes('거래가 없다는 뜻은 아니에요'));count++;
console.log(count+' public trade list checks passed');
