/* #109 통계 탐색 후보. 기존 비서의 JDJ_VOL.query와 동일한 공개 자료를 사용.
   홈/전체 메뉴, 데이터 원본, 비서, 지도, 결제 및 서비스 설정 변경 없음. */
(function(root){
'use strict';
const TYPES=[
 ['apt','아파트 매매'],['villa','빌라·다세대 매매'],['house','단독·다가구 매매'],['house_rent','단독·다가구 전월세'],
 ['off','오피스텔 매매'],['shop','구분상가·사무실 매매'],['building','통건물 매매'],['factory','공장·창고 매매'],
 ['land','토지 매매'],['presale','분양권·입주권 합계'],['bunyang','분양권 전매'],['ipju','입주권 전매']
];
const TOPICS=[
 ['가격·거래 동향',[['아파트 가격 변화','price'],['아파트 거래량 지도','vol'],['전세가율','jr'],['주간 실거래 동향','weekly/'],['외지인 매입','out']]],
 ['공급·청약·미분양',[['입주 예정','sup'],['미분양','uns'],['분양 일정·공급 지도','bunyang/'],['청약 공고·분양가','cy/']]],
 ['정비·개발·생활권',[['정비사업 현황','dev'],['재개발·빌라 자료','villa/'],['개발·교통·지역 지도','devmap'],['지역 가구·주택 구성','regionlife']]],
 ['연구·임대차',[['집예보 연구소','lab/'],['전월세 계약·지역 흐름','jeonse/'],['지역별 아파트 거래 목록','apt/'],['지역별 상가·건물 거래 목록','comm/']]]
];
const kindOK=k=>TYPES.some(x=>x[0]===k), codeOK=c=>/^\d{5}$/.test(String(c||''));
const validMonth=v=>/^\d{6}$/.test(String(v)) && +String(v).slice(4)>=1 && +String(v).slice(4)<=12;
const safeN=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0? v:null;
function normalizeRegions(d){
 const found=new Set(), rows=[];
 if(!d||!Array.isArray(d.sido))return rows;
 d.sido.forEach(s=>{
  if(!s||typeof s.n!=='string'||!Array.isArray(s.g))return;
  const g=[];
  s.g.forEach(x=>{if(x&&codeOK(x.c)&&typeof x.n==='string'&&!found.has(String(x.c))){found.add(String(x.c));g.push({c:String(x.c),n:x.n});}});
  if(g.length)rows.push({n:s.n,g});
 });
 return rows;
}
function queryInput(k,c,n){
 return kindOK(k)&&codeOK(c)&&[1,3,6,12].includes(+n)?{kind:k,code:String(c),months:+n}:null;
}
function viewResult(r,req){
 if(!r||r.ok!==true||!r.value)return null;
 const v=r.value;if(v.kind!==req.kind||String(v.code)!==req.code||v.months!==req.months||!validMonth(v.from)||!validMonth(v.to)||v.from>v.to||safeN(v.now)===null||!Array.isArray(v.monthly))return null;
 const points=v.monthly.filter(x=>Array.isArray(x)&&validMonth(x[0])).map(x=>({ym:String(x[0]),n:safeN(x[1]),partial:String(x[0])>String(v.to)}));
 if(new Set(points.map(p=>p.ym)).size!==points.length||points.some((p,i)=>i&&p.ym<=points[i-1].ym))return null;
 const expected=points.filter(x=>x.ym>=String(v.from)&&x.ym<=String(v.to));
 // 공용 응답은 잠정 달을 포함한 최신 12개 월만 전달: 12개월 비교에서 첫 달 하나가 그래프 밖일 수 있다.
 const total=expected.reduce((a,x)=>a+(x.n||0),0), full=expected.length===req.months;
 if(new Set(expected.map(x=>x.ym)).size!==expected.length||expected.some(x=>x.n===null)||(!full&&!(req.months===12&&expected.length===11&&points.some(p=>p.partial)))||(full?total!==v.now:total>v.now))return null;
 return {kind:req.kind,code:req.code,months:req.months,area:String(v.area||''),kindKo:String(v.kindKo||''),from:String(v.from),to:String(v.to),now:v.now,yago:safeN(v.yago),pct:typeof v.pct==='number'&&Number.isFinite(v.pct)?v.pct:null,points,asOf:String(r.asOf||''),notes:(Array.isArray(r.assume)?r.assume:[]).filter(x=>typeof x==='string')};
}
function mapHref(kind,code,geo){
 if(!codeOK(code))return '';
 const g=geo&&geo.sgg&&geo.sgg[code], q=new URLSearchParams();
 if(kind==='apt'){q.set('m','reg');q.set('ri','vol');q.set('rg',code);if(Array.isArray(g)&&g.length>=2&&g.slice(0,2).every(Number.isFinite)){q.set('lng',g[0]);q.set('lat',g[1]);q.set('z','12');}}
 else if(kind==='land'){q.set('k','land');q.set('g',code);}
 else if(['shop','building','factory'].includes(kind)){q.set('k','bld');q.set('g',code);if(kind==='factory')q.set('us','f');else q.set('ty',kind==='shop'?'c':'g');}
 else return '';
 return '../map/?'+q.toString();
}
function topicHref(id,code,geo){
 if(['price','vol','jr','out','sup','uns','dev','regionlife'].includes(id)){const q=new URLSearchParams({m:'reg',ri:id==='regionlife'?'price':id});if(codeOK(code)){q.set('rg',code);const g=geo&&geo.sgg&&geo.sgg[code];if(Array.isArray(g)&&g.length>=2&&g.slice(0,2).every(Number.isFinite)){q.set('lng',g[0]);q.set('lat',g[1]);q.set('z','12');}}return '../map/?'+q;}
 if(id==='devmap'){const q=new URLSearchParams({fu:'1'}),g=geo&&geo.sgg&&geo.sgg[code];if(Array.isArray(g)&&g.length>=2&&g.slice(0,2).every(Number.isFinite)){q.set('lng',g[0]);q.set('lat',g[1]);q.set('z','12');}return '../map/?'+q;}
 if(['weekly/','bunyang/','cy/','villa/','lab/','jeonse/','apt/','comm/'].includes(id))return '../'+id;
 return '';
}
function detailHref(kind,code,aptCodes){
 if(!codeOK(code))return '';
 if(kind==='apt')return aptCodes&&aptCodes.has(code)?'../apt/'+code+'/':'';
 if(kind==='villa')return '../mine/?t=v&vg='+code;
 if(kind==='off')return '../mine/?t=o&og='+code;
 if(kind==='shop'||kind==='building')return '../mine/?t=c&cg='+code+'&ck='+(kind==='shop'?'c':'g');
 if(kind==='land')return '../land/?c='+code;
 if(kind==='house_rent')return '../jeonse/?k=d&g='+code;
 return '';
}
function relatedHref(kind,code,regions){
 if(!codeOK(code))return null;
 if(kind==='house')return {href:'../jeonse/?k=d&g='+code,label:'같은 지역 단독·다가구 전월세 (매매 지도 아님)'};
 if(['presale','bunyang','ipju'].includes(kind)){const sd=(regions||[]).find(s=>s.g.some(g=>g.c===code));if(!sd)return null;const g=sd.g.find(g=>g.c===code);return {href:'../bunyang/?'+new URLSearchParams({sd:sd.n,g:g.n}),label:'같은 지역 분양 공고·공급 지도 (전매 거래 지도 아님)'};}
 return null;
}
function message(r){return r&&r.why==='partial'?'지역 자료 일부를 받지 못했어요. 전체 통계로 표시하지 않아요. 잠시 뒤 다시 검색해 주세요.':'해당 조건의 통계 자료를 확인하지 못했어요. 거래 0건이라는 뜻은 아니에요. 다른 기간 또는 지역을 선택해 주세요.';}
const API={TYPES,TOPICS,normalizeRegions,queryInput,viewResult,mapHref,topicHref,detailHref,relatedHref,message};
if(typeof module!=='undefined'&&module.exports){module.exports=API;return;}
const doc=root.document;if(!doc)return;root.JDJ_STATS=API;
const $=s=>doc.getElementById(s), el=(tag,t,cls)=>{const e=doc.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;return e;};
const fmt=n=>n===null?'확인 불가':n.toLocaleString('ko-KR')+'건', ym=v=>v.slice(0,4)+'.'+v.slice(4), V=root.JDJ_VOL;
let selected='apt',regions=[],geo=null,aptCodes=null,runID=0;
let aptCodesPromise=Promise.resolve();
const qs=new URLSearchParams(root.location.search);if(kindOK(qs.get('kind')))selected=qs.get('kind');
if([1,3,6,12].includes(+qs.get('months')))$('months').value=qs.get('months');
function option(select,val,t){const o=el('option',t);o.value=val;select.append(o);}
function renderTopics(){
 const code=$('district').value,$t=$('topics');$t.replaceChildren();
 TOPICS.forEach(([title,items])=>{const sect=el('section');sect.append(el('h3',title));const links=el('div',null,'links');items.forEach(([t,id])=>{const a=el('a',t);a.href=topicHref(id,code,geo);links.append(a);});sect.append(links);$t.append(sect);});
}
function saveSelection(run){
 const q=new URLSearchParams({kind:selected,months:$('months').value});if(codeOK($('district').value))q.set('code',$('district').value);if(run)q.set('run','1');
 try{root.history.replaceState(root.history.state,'','?'+q);}catch(_){}
}
function resetResult(){runID++;$('result').hidden=true;$('result').replaceChildren();$('status').className='status';$('status').textContent='조건을 고르고 통계 검색을 눌러 주세요.';$('run').disabled=!codeOK($('district').value);}
function renderType(){
 $('types').replaceChildren();TYPES.forEach(([k,t])=>{const b=el('button',t);b.type='button';b.dataset.kind=k;b.setAttribute('aria-pressed',String(k===selected));b.onclick=()=>{selected=k;renderType();resetResult();saveSelection(false);};$('types').append(b);});
 $('typeNote').textContent='선택: '+(V&&V.KINDS[selected]?V.KINDS[selected].nm:TYPES.find(x=>x[0]===selected)[1])+' · 계약 건수 기준. 종류별 집계 범위가 다를 수 있어요.';
}
function districtOptions(){
 const sel=$('district');sel.replaceChildren();option(sel,'','시·군·구 선택');
 const s=regions.find(x=>x.n===$('sido').value);if(s)s.g.forEach(g=>option(sel,g.c,g.n));
 sel.disabled=!s;resetResult();renderTopics();
}
function show(r,v){
 const result=$('result');result.replaceChildren();result.hidden=false;
 /* 기간은 실제 날짜로(대표 2026-12-20 08:02 '통계가 있는 날짜로 표기') — 건수 비교라 신고 끝난 달까지(assets/period-core.js volLabel) */
 const PDv=root.JDJ_PERIOD, VL=PDv&&PDv.volLabel?PDv.volLabel(v.to,v.months||+$('months').value,v.asOf):null;
 const pt=el('p',VL?VL.text:ym(v.from)+'~'+ym(v.to)+' 계약 · '+v.asOf,'note');pt.id='periodText';
 result.append(el('h3',v.area+' · '+v.kindKo),pt);
 if(v.now===0){const st=el('div',null,'st-state st-zero');st.append(el('span','실제 거래 0건 (-)','st-badge'),el('p','공식 공개 자료 확인 결과 해당 기간에 신고된 실제 거래가 0건이에요.'));result.append(st);}
 else if(v.now>0&&v.now<=2){const st=el('div',null,'st-state st-low');st.append(el('span','표본 부족','st-badge'),el('p','거래 건수가 '+v.now+'건으로 적어 기간 추세나 대표 시세로 단정하기 어려워요.'));result.append(st);}
 if(VL&&v.yago!==null)result.append(el('p','1년 전 같은 기간: '+PDv.dayKo(VL.yago.from)+' ~ '+PDv.dayKo(VL.yago.to)+' 계약','note'));
 const metrics=el('div',null,'metrics');
 [['최근 '+$('months').value+'개월',fmt(v.now)],['1년 전 같은 기간',fmt(v.yago)],['전년 대비',v.pct===null?'비교 불가':(v.pct>0?'+':'')+v.pct+'%']].forEach(([l,n])=>{const box=el('div',l,'metric');box.append(el('strong',n));metrics.append(box);});
 result.append(metrics,el('h3','월별 거래 건수 (0건 기준 비례 막대)'));
 const chart=el('div',null,'chart'),max=Math.max(1,...v.points.map(p=>p.n||0));
 v.points.forEach(p=>{const row=el('div',null,'bar-row'+(p.partial?' pre':''));row.dataset.month=p.ym;row.dataset.value=p.n===null?'':String(p.n);row.append(el('span',ym(p.ym)+(p.partial?'*':'')));const track=el('div',null,'track');if(p.n!==null){const bar=el('div',null,'fill');bar.style.width=(p.n/max*100)+'%';track.append(bar);}row.append(track,el('span',fmt(p.n)));chart.append(row);});
 result.append(chart);
 const easyGloss=el('p',null,'hv-easy-gloss vm-easy-only');
 easyGloss.append(el('b','쉬운 풀이 · '),doc.createTextNode('막대는 0건부터 비례로 그리며, * 표시된 최근 달은 아직 신고 기한(최대 30일)이 끝나지 않아 비교 합계에서 제외해요.'));
 result.append(easyGloss);
 /* 전문가 보기: 월별 거래량·잠정 여부 표(가로 스크롤, 세로 카드 변환 없음) */
 const expW=el('div',null,'hv-tw sp-exp-tbl vm-expert-only'), expT=el('table'), expH=el('thead'), expTr=el('tr');
 ['계약 월','거래 건수','집계 구분','비고'].forEach(c=>expTr.append(el('th',c)));expH.append(expTr);expT.append(expH);
 const expB=el('tbody');
 v.points.forEach(p=>{const tr=el('tr');tr.append(el('td',ym(p.ym)),el('td',p.n===0?'0건 (-)':fmt(p.n)),el('td',p.partial?'잠정(신고 진행)':'확정 비교 포함'),el('td','전체(직거래 포함)'));expB.append(tr);});
 expT.append(expB);expW.append(expT);result.append(expW);
 /* 5대 메타 아코디언: 출처·기준일·조회 기간·거래 건수·단위 */
 const mAcc=el('details',null,'sp-meta-acc');
 if(doc.documentElement.getAttribute('data-vmode')==='expert')mAcc.open=true;
 mAcc.append(el('summary','출처·기간·기준일·단위 보기'));
 const mGrid=el('div',null,'sp-meta-grid');
 [['출처','국토교통부 실거래가 공개시스템'],['기준일',v.asOf||'결과 상단 표시'],['조회 기간',ym(v.from)+'~'+ym(v.to)+' 계약'],['거래 건수',v.now===0?'0건 (-)':fmt(v.now)],['단위·거래 기준','건 · 전체(직거래 포함) · 최대 30일 신고 기한 변동 가능']].forEach(([k,val])=>{const d=el('div');d.append(el('b',k),doc.createTextNode(val));mGrid.append(d);});
 mAcc.append(mGrid);result.append(mAcc);
 result.append(el('p','그래프는 공개 자료의 최근 12개 월별 수치예요. * 잠정 달은 비교 합계에서 제외되므로 12개월 합계의 최초 1개월은 그래프에 없을 수 있어요.','note'));
 const links=el('div',null,'morelinks'),h=mapHref(v.kind,v.code,geo), detail=detailHref(v.kind,v.code,aptCodes), related=relatedHref(v.kind,v.code,regions);
 if(detail){const d=el('a',v.kind==='house_rent'?'같은 지역 전월세 상세·동 위치 보기':['villa','off'].includes(v.kind)?'같은 지역 건물 검색·상세 지도 보기':'같은 지역 실거래 상세 보기');d.href=detail;d.id='detailLink';links.append(d);result.append(links);}
 if(h){const a=el('a',v.kind==='apt'?'선택 지역 거래량 지도 보기':'선택 지역 중심 거래 지도 보기');a.href=h;a.id='mapLink';links.append(a);result.append(links,el('p','지도는 별도의 거래 자료·기간·필터를 사용하고 화면 범위에 인접 지역이 함께 보일 수 있어요. 위 거래량 합계와 동일하다고 단정하지 않아요.','note'));}
 else {result.append(el('p',v.kind==='house_rent'?'전월세 상세의 지도는 동 가운데 위치와 주변 아파트를 보여 줘요. 단독·다가구 전월세 거래 지도는 아니에요.':'이 부동산 종류의 지역 전체 거래 지도는 아직 연결되지 않았어요.','note'));if(related){const a=el('a',related.label);a.href=related.href;links.append(a);result.append(links);}}
 const ul=el('ul',null,'note');v.notes.filter(t=>!(VL&&/^가장 최근 달\(/.test(t))).forEach(t=>ul.append(el('li',t)));result.append(ul);
 const src=el('a','국토교통부 실거래가 공개시스템');src.href='https://rt.molit.go.kr/';src.target='_blank';src.rel='noopener noreferrer';result.append(src);
}
$('sido').onchange=()=>{districtOptions();saveSelection(false);};$('district').onchange=()=>{resetResult();renderTopics();saveSelection(false);};$('months').onchange=()=>{resetResult();saveSelection(false);};
$('filters').onsubmit=async e=>{
 e.preventDefault();const req=queryInput(selected,$('district').value,$('months').value);if(!req||!V)return;
 resetResult();const id=++runID;$('run').disabled=true;$('status').textContent='실거래 통계를 불러오는 중이에요…';
 let r;try{r=await V.query(req);if(req.kind==='apt')await aptCodesPromise;}catch(_){r=null;}if(id!==runID)return;
 $('run').disabled=false;const v=viewResult(r,req);
 if(!v){
  $('status').className='status error';$('status').textContent=message(r);
  const rb=el('button','다시 시도','st-retry');rb.type='button';rb.onclick=()=>$('filters').requestSubmit();
  $('status').append(doc.createTextNode(' '),rb);
  return;
 }
 $('status').textContent='통계 조회 완료';saveSelection(true);show(r,v);
};
(async()=>{
 renderType();renderTopics();
 try{
  if(!V)throw Error('volume');const [data,g]=await Promise.all([V.load('land','index'),root.fetch('../assets/map-geo.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null)]);geo=g;regions=normalizeRegions(data);if(!regions.length)throw Error('regions');
  $('sido').replaceChildren();option($('sido'),'','시·도 선택');regions.forEach(s=>option($('sido'),s.n,s.n));$('sido').disabled=false;districtOptions();
  aptCodesPromise=root.fetch('../apt/',{cache:'no-cache'}).then(r=>r.ok?r.text():'').then(html=>{const doc=new DOMParser().parseFromString(html,'text/html');aptCodes=new Set(Array.from(doc.querySelectorAll('a[href]'),a=>a.getAttribute('href').match(/^(\d{5})\/$/)?.[1]).filter(Boolean));}).catch(()=>{});
  const invalid=(qs.has('kind')&&!kindOK(qs.get('kind')))||(qs.has('months')&&![1,3,6,12].includes(+qs.get('months')));
  const match=regions.find(s=>s.g.some(g=>g.c===qs.get('code')));if(match&&!invalid){$('sido').value=match.n;districtOptions();$('district').value=qs.get('code');resetResult();renderTopics();if(qs.get('run')==='1')$('filters').requestSubmit();}
  else if(qs.has('code')||invalid){$('status').className='status error';$('status').textContent='주소의 지역·종류·기간을 확인하지 못했어요. 조건을 다시 선택해 주세요.';}
 }catch(_){$('status').textContent='지역 자료를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.';$('status').className='status error';}
})();
})(typeof window!=='undefined'?window:globalThis);

