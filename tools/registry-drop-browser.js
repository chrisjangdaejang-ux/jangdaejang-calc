// 로컬 Chromium으로 합성 등기부 6쪽·PDF·끌어놓기 검사. 저장소 루트에서 node tools/registry-drop-browser.js
'use strict';
const assert = require('node:assert/strict');
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const s=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname; if(p==='/')return res.end('<!doctype html><meta charset=utf-8><div id="test"></div>');if(p==='/favicon.ico'){res.writeHead(204);return res.end()}if(!p.startsWith('/assets/')|| !fs.existsSync('.'+p)){res.writeHead(404);return res.end()} res.setHeader('Content-Type',p.endsWith('.js')||p.endsWith('.mjs')?'application/javascript':'application/octet-stream');fs.createReadStream('.'+p).pipe(res)});
s.listen(0,'127.0.0.1',async()=>{let b;try {
b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
const bad = [];
let p=await b.newPage({viewport:{width:390,height:844}});
await p.route('**/*',route=>{
 const r=route.request();
 if (r.url().startsWith('http://127.0.0.1:'+s.address().port+'/') && r.method()==='GET') return route.continue();
 bad.push(r.method());return route.abort();
}); p.on('pageerror',e=>console.log('err',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,110))});
await p.goto('http://127.0.0.1:'+s.address().port+'/');for(let n of ['guard-core','diag','doc-read','reg-upload'])await p.addScriptTag({url:'/assets/'+n+'.js'});
await p.evaluate(()=>JDJ_REGUP.mount(document.querySelector('#test'),{base:'/',onResult:x=>window.sum=x.senior}));
const data=fs.readFileSync('tools/fixtures/reg-sample-a.txt','utf8').trim().split('\n');
let imgs=[];
for(let [i,j] of [[0,3],[3,6],[6,10],[10,13],[13,16],[16,data.length]]){let buf=await p.evaluate(t=>{let c=document.createElement('canvas');c.width=2380;c.height=70*t.length+28;let g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.font='32px "Noto Sans CJK KR"';g.fillStyle='black'; t.forEach((line,i)=>g.fillText(line,15,55+70*i));return c.toDataURL('image/jpeg',.95).split(',')[1]},data.slice(i,j));imgs.push({name:'KakaoTalk_test'+(i?'_'+String(imgs.length).padStart(2,'0'):'')+'.jpg',mimeType:'image/jpeg',buffer:Buffer.from(buf,'base64')})}

const inp = p.locator('[data-ru-file]'), msg = p.locator('[data-ru-msg]');
assert.equal(await inp.getAttribute('multiple'),'');
assert.match(await inp.getAttribute('accept'),/\.jpg/);
const idle = () => p.waitForFunction(()=>!document.querySelector('[data-ru-file]').disabled,null,{timeout:65000});
async function drop(list) {
 const prevented = await p.evaluate(files=>{
   const dt=new DataTransfer();
   for(const f of files) dt.items.add(new File([Uint8Array.from(atob(f.data),c=>c.charCodeAt(0))], f.name,{type:f.type}));
   const zone=document.querySelector('.ru-drop');
   return ['dragover','drop'].map(k=>!zone.dispatchEvent(new DragEvent(k,{bubbles:true,cancelable:true,dataTransfer:dt})));
 }, list.map(f=>({name:f.name,type:f.mimeType,data:f.buffer.toString('base64')})));
 assert.deepEqual(prevented,[true,true]); await idle();
}
imgs.reverse();
for(const mode of ['picker','drop']) {
 await p.evaluate(()=>window.sum=null);
 if(mode==='picker'){await inp.setInputFiles(imgs); await idle()}else await drop(imgs);
 assert.equal(await p.evaluate(()=>window.sum),null);
 assert.match(await msg.innerText(),/원본과 대조/);
 assert.doesNotMatch(await p.locator('.ru-review').innerText(),/김가상|가상구|박시험/);
 await p.locator('button.ru-pick').click();
 assert.equal(await p.evaluate(()=>window.sum),18000);
 console.log(mode,'6 JPG -> 18000만원');
}
await drop(imgs.slice(0,2));assert.equal(await p.locator('button.ru-pick').count(),0);
await drop([imgs[0],{name:'a.pdf',mimeType:'application/pdf',buffer:Buffer.from('test')}]);assert.match(await msg.innerText(),/따로/);
await drop([{name:'a.txt',mimeType:'text/plain',buffer:Buffer.from('test')}]);assert.match(await msg.innerText(),/JPG/);
const pdf=await b.newPage();await pdf.setContent('<meta charset="utf-8"><pre style="font-size:9px;font-family:Noto Sans CJK KR"></pre>');
await pdf.locator('pre').evaluate((e,t)=>e.textContent=t,data.join('\n'));
await p.evaluate(()=>window.sum=null);
await drop([{name:'a.pdf',mimeType:'application/pdf',buffer:await pdf.pdf()}]);
assert.equal(await p.evaluate(()=>window.sum),18000,await msg.innerText());
assert.deepEqual(bad,[]);console.log('PDF, incomplete, mixed, unsupported, local-only OK');
} catch(err) { console.error(err);process.exitCode=1; } finally {await b?.close();s.close()}});
