// 거래 데이터의 전용면적은 그대로 보존한다. 공급면적이 없는 아파트는 통상 평형을 추정으로만 표시.
(function(root){
  'use strict';
  const M=3.3058;
  const range=p=>[24,25].includes(+p)?[59,60]:[33,34].includes(+p)?[84,85]:null;
  const target=p=>range(p)?.[0] || Math.round(+p*2.48);
  function normalize(text) {
    const digits='영일이삼사오육칠팔구';
    return String(text||'').replace(/(?:국평|국민\s*평형)(?![가-힣]*[가-힣]동)/g,'34평형')
      .replace(/(스물|스무|서른|마흔|쉰|예순|[이삼사오육칠팔구]십)\s*(하나|한|둘|두|셋|세|넷|네|다섯|여섯|일곱|여덟|아홉|[일이삼사오육칠팔구])?\s*평(?!균|당)/g,
        (_,a,b)=>String(({스물:20,스무:20,서른:30,마흔:40,쉰:50,예순:60}[a]||digits.indexOf(a[0])*10)+({하나:1,한:1,둘:2,두:2,셋:3,세:3,넷:4,네:4,다섯:5,여섯:6,일곱:7,여덟:8,아홉:9}[b]||digits.indexOf(b||'')))+'평')
      .replace(/(\d)\s+평(?!균|당)/g,'$1평').replace(/(\d)평\s+형/g,'$1평형');
  }
  function read(text){
    const t=normalize(text);
    const m=/(전용(?:면적)?\s*)?(\d{1,3}(?:\.\d+)?)평(?!균|당|방)(?:형)?(대)?/.exec(t);
    if(!m || +m[2]<5 || +m[2]>500)return null;
    const py=+m[2], exact=!!m[1], area=exact?Math.round(py*M*100)/100:target(py);
    return {py,area,exact,range:exact?null:m[3]&&py%10===0?[target(py),target(py+9)]:range(py)};
  }
  function label(a,apt=true,supply=0){
    a=+a;
    if(!Number.isFinite(a)||a<=0)return '';
    const base='전용 '+Number(a.toFixed(2))+'㎡';
    if(apt && +supply>a && Number.isFinite(+supply))return base+' (공급 약 '+Math.round(+supply/M)+'평형)';
    const p=a>=58.5 && a<60.5?'24~25':a>=83.5 && a<85.5?'33~34':a>=73.5 && a<75.5?'약 30':'';
    return base+(apt && p?' ('+p+'평형 추정)':' (전용 약 '+Number((a/M).toFixed(1))+'평)');
  }
  function bands(text){
    return String(text||'').replace(/(^|[^\d.])(59|84)㎡대(?!\s*\()/g,(_,prefix,a)=>prefix+a+'㎡대 ('+(a==='59'?'24~25':'33~34')+'평형 추정)');
  }
  function mismatch(want,actual){
    if(!want || !actual)return false;
    return want===59 || want===84 ? actual<want-0.5 || actual>=want+1.5 : Math.abs(want-actual)>8;
  }
  const api={read,normalize,target,range,label,bands,mismatch};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root)root.JDJ_AREA=api;
})(typeof window!=='undefined'?window:globalThis);
