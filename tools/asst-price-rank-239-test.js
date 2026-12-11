'use strict';
const assert=require('node:assert/strict'), M=require('../assets/asst-market.js');
const B={sd:{"27":["대구광역시","대구"],"30":["대전광역시","대전"]},g:{"27290":"달서구","27260":"수성구","30170":"서구"},d:{}};
function u(g,d,n,r){let a=[];a[0]=g;a[1]=d;a[2]=n;a[8]="1";a[11]=r;return a;}
const files={"27290":{units:[u("27290","감삼동","A",[[20260223,273.76,42,330000],[20251101,84,1,999999],[20261101,84,2,120000]])]},"27260":{units:[u("27260","황금동","B",[[20260625,244.72,7,295000],[20261102,84,4,150000]])]}};
const E={bjd:async()=>B,loadPrice:async g=>files[g],sggName:g=>B.g[g]};
(async()=>{for(const [q,w] of [["대구에서 가장 비싼 아파트는?","A 33억"],["대구 제일 비싼 아파트","A 33억"],["대구 수성구 가장 비싼 아파트","B 29억"],["대구 84㎡ 가장 비싼 아파트","B 15억"],["대구에서 가장 싼 아파트","A 12억"],["대구 아파트 평당 최고가","기준을 확인"],["대구 올해 가장 비싼 아파트","기준을 확인"]]){let r=await M.rankAnswer(q,E,"2026-12-12");assert.ok(r.card.head.includes(w),q);}
assert.equal(M.rankQ('대구 아파트 전세 최고가'),false);
assert.equal(M.rankQ('대구에서 가장 비싼 아파트 취득세'),false);
assert.equal((await M.rankAnswer('대구에서 가장 비싼 아파트는?',{...E,loadPrice:async g=>g==='27290'?null:files[g]},'2026-12-12')).kind,'price_rank_unavailable');
console.log('지역 가격 순위 10/10');})().catch(e=>{console.error(e);process.exitCode=1;});
