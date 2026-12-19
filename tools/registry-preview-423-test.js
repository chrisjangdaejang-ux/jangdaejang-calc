/* #423: check the pre-payment registry coverage and illustrative result, not payment or live retrieval. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const file = process.argv.slice(2).find(x=>x!=='--static-only') || 'assets/products.js';
const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
globalThis.JDJ_SITE = { PAID_OPEN: false, PAY_REVIEW: false };
const C = require(path.join(ROOT, file));
const R = require('../assets/reg-insight.js');
let pass = 0, fail = 0;
function check(n, f) { try { assert.ok(f()); pass++; } catch (e) { fail++; console.log('FAIL', n); } }
const p = C.get('read'), h = C.box('read', { mode: 'info' });
check('approved single read price', () => p.amount === 1500 && p.unit === '1회');
check('clearly identifies read, not official certificate', () => /법원 열람 수수료/.test(h) && /공식 발급본/.test(h));
check('free upload separately identified', () => /직접 뗀 등기부를 올리면.*무료/.test(h));
check('core rights scope before payment', () => /소유자·근저당·압류·가압류·경매·신탁/.test(h));
check('principal not assumed from maximum claim amount', () => /실제 대출 잔액과 다를 수 있어요/.test(h));
check('inline sample details and fictional label', () => /<details class="jpt-rp"><summary>결제 전 분석 결과 예시 보기\(가상 사례\)/.test(h));
check('free conditional checks separated from paid registry data', () => /전세 안전 점검에서 추가로 비교할 내용\(별도 무료\)/.test(h) && /실거래 자료가 있으면/.test(h) && /별도 확인이 필요/.test(h));
check('preserves sample URL', () => /premium\/sample\/\?p=read/.test(h));
check('no fake payment control in info-only block', () => !/<button|자세히 보기 \(유료\)/.test(h));
check('uncertain facts not guaranteed', () => /법률 판단이나 보증이 아니며/.test(h) && /원본·추가 서류/.test(h));
const a = R.auction({price:40000,dep:25000,ratio:0.8,debt:12000,seniorDep:0});
check('illustrative arithmetic matches current calculation code', () => a.sale===32000 && a.back===20000 && a.short===5000 && /5,000만 원 부족/.test(h));
check('does not advertise future/inactive items as paid features', () => !/보증보험 가입 보장|무료로 발급|공식 발급본을 제공|대출 승인 보장/.test(p.includes.join(' ')));
check('no other product gets registry preview', () => C.LIST.filter(x=>x.id!=='read').every(x=>!C.box(x.id).includes('결제 전 분석 결과 예시 보기')));
check('real safety template uses metadata ahead of its payment button', () => { const s=fs.readFileSync(path.join(ROOT,'jeonse/safety/index.html'),'utf8'); return s.indexOf('data-jdj-paid="read"')>0 && s.indexOf('data-jdj-paid="read"')<s.indexOf('id="gReadBtn"'); });
check('sample page reads the same catalogue rows', () => /p\.sample\.rows\.map/.test(fs.readFileSync(path.join(ROOT,'premium/sample/index.html'),'utf8')));
(async()=>{
  if(process.argv.includes('--static-only')) { console.log(`${pass} PASS / ${fail} FAIL (static/component JS checks only; browser not run)`); process.exitCode=fail?1:0; return; }
  const pw=require('playwright');
  const executablePath=process.env.CHROMIUM_EXECUTABLE;
  const browser=await pw.chromium.launch({headless:true,...(executablePath?{executablePath}:{})});
  for (const width of [320,390,1280]) {
    const page=await browser.newPage({viewport:{width,height:850}});
    let requests=0; await page.route('**/*', route=>{requests++; return route.abort();});
    await page.setContent('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:16px;font-family:sans-serif}.outer{max-width:600px;margin:auto}</style><main class="outer"><div data-jdj-paid="read"></div><button id="pay" disabled>결제가 열리면 바로 확인할 수 있어요</button></main>');
    await page.evaluate(()=>{window.JDJ_SITE={PAID_OPEN:false,PAY_REVIEW:false};});
    await page.addScriptTag({content:src});
    const summary=page.locator('.jpt-rp summary');
    const found=await summary.count();
    check(`${width}px preview visible before disabled pay`,()=>found===1);
    if(found){
      await summary.click();
      const v=await page.evaluate(()=>({open:document.querySelector('.jpt-rp').open,scroll:document.documentElement.scrollWidth,view:document.documentElement.clientWidth,safe:document.querySelector('#pay').disabled,text:document.querySelector('.jpt-rp').innerText}));
      check(`${width}px opens, example reads, no horizontal overflow, no activation`,()=>v.open&&v.scroll<=v.view&&v.safe&&v.text.includes('5,000만 원 부족'));
    }
    check(`${width}px zero network requests`,()=>requests===0);
    await page.close();
  }
  await browser.close();
  console.log(`${pass} PASS / ${fail} FAIL (local Chromium preview; not production/device/payment tests)`);
  process.exitCode=fail?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
