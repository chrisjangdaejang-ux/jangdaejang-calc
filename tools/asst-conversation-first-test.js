/* #162 내 비서 대화 우선 회귀: node tools/asst-conversation-first-test.js
 * 화면/실기기 시험은 별도. DOM 동작은 최소 모의 객체 사용. */
function run(assistant, guide) {
  let n = 0;
  const ok = (value, label) => { if (!value) throw Error(label); n++; };
  new Function(guide);
  for (const m of assistant.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) if (m[1].trim()) new Function(m[1]);
  ok(true, 'syntax');
  const part = assistant.slice(assistant.indexOf('  function morningHtml('), assistant.indexOf('  function planHas('));
  const real = new Function('CK','esc','msgHtml',part+';return {morningHtml,morningRow}')({}, String, m => JSON.stringify(m));
  ok(real.morningRow({am:{},id:'fresh'}), 'proactive');
  ok(!real.morningRow({am:{},id:'tb:1'}), 'manual task');
  ok(!real.morningRow({am:{},push:1}), 'push retained');
  let h=real.morningHtml({kind:'policy',head:'공청회 개최',body:'확정 단계',why:'직접 연결은 확인되지 않았어요',links:[{href:'official'}]});
  ok(h.includes('<details>'), 'collapsed');
  ok(!h.includes('직접 연결은 확인되지 않았어요'), 'omit repetitive non-relevance');
  ok(h.includes('official'), 'preserve links');
  h=real.morningHtml({kind:'deal',ty:'wk',head:'지난주 많이 움직인 지역',short:'지난주 많이 움직인 지역',num:'천안 서북구 +2.38%',body:'오른 곳 …'});
  ok(h.includes('class="num"')&&h.indexOf('+2.38%')<h.indexOf('</summary>'), 'key number visible while collapsed');
  ok(assistant.includes('noScrollFirst: true'), 'initial paint');
  ok(guide.includes('push(list, noScroll)')&&guide.includes('paint(noScroll === true)'), 'opt-in no scroll');
  ok(assistant.includes('CHAT.push(rows, true)'), 'morning push does not auto-scroll');
  ok(!assistant.includes('A.opener([])'), 'no empty hello (#132)');
  ok(assistant.includes('extra.more = fresh.slice(TOPN)'), 'collapsed items retain original detail');
  ok(assistant.includes('var TOPN = 2')&&assistant.includes('A.asksOf(shown, 1)'), 'compact count');
  const scrollPart=assistant.slice(assistant.indexOf('  function morningTarget('),assistant.indexOf('  function pushMorning('));
  let moved=0, log=[{id:'old',who:'me'},{id:'hello@2026-12-07',who:'bot'},{id:'news',who:'bot'}];
  const target={getAttribute:()=> 'hello@2026-12-07',scrollIntoView:o=>{if(o.block!=='start')throw Error('anchor');moved++}};
  const sc=new Function('document','CHAT','TH','location','TODAY','entryInteracted',scrollPart+';return showMorning;');
  const invoke=(interacted,hash)=>sc({querySelectorAll:()=>[target]},{log:()=>log},{hashId:x=>x},{hash},'2026-12-07',interacted)();
  invoke(false,'');ok(moved===1,'today first greeting');
  invoke(true,'');ok(moved===1,'do not interrupt reading');
  invoke(false,'push');ok(moved===1,'deep link wins');
  log.push({who:'me'});invoke(false,'');ok(moved===1,'do not jump over newer conversation');
  function lum(hex){const v=hex.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];}
  function cr(a,b){let l=[lum(a),lum(b)].sort((a,b)=>b-a);return (l[0]+.05)/(l[1]+.05);}
  ok(cr('F5F5F5','252A30')>=7,'dark body contrast');
  ok(cr('BDC7D3','252A30')>=4.5,'dark secondary contrast');
  ok(cr('A4CBFF','252A30')>=4.5,'dark accent contrast');
  ok(cr('FFFFFF','1857A4')>=4.5,'light button contrast');
  return n;
}
if(typeof module!=='undefined' && require.main===module){
 const fs=require('fs'),path=require('path');
 console.log('PASS '+run(fs.readFileSync(path.join(__dirname,'../assistant/index.html'),'utf8'),fs.readFileSync(path.join(__dirname,'../assets/guide.js'),'utf8'))+' checks');
}
