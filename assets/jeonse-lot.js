/* 전월세 단독·다가구. 지번은 주소 조회에만 사용하고 전월세 통계·공유 주소에 넣지 않는다. */
(function(root){
  'use strict';
  const clean = s => String(s || '').normalize('NFKC').replace(/\s+/g,' ').trim().replace(/\s*-\s*/g,'-');
  const hasTail = (s,end) => (' '+clean(s)).endsWith(' '+clean(end));
  const lot = /^(산\s*)?(\d{1,4})(?:-(\d{1,4}))?(?:\s*번지)?$/;
  const split = /^(.*?[가-힣])\s+((?:산\s*)?\d{1,4}(?:-\d{1,4})?(?:\s*번지)?)$/;
  function number(s){
    const m=clean(s).match(lot);
    if(!m || !+m[2] || (m[3] && !+m[3]))return '';
    return (m[1]?'산':'')+(+m[2])+(m[3]?'-'+(+m[3]):'');
  }
  function query(value, area){
    const s=clean(value), short=number(s);
    if(short){
      if(!area.dong || !area.g)return null;
      return {address:clean([area.sido,area.sgg,area.dong,short].join(' ')), scope:area.dong, num:short, road:false};
    }
    const m=s.match(split);
    if(!m || s.length>90 || !/^[가-힣0-9 ·.]+$/.test(m[1]))return null;
    const num=number(m[2]), road=/(로|길)$/.test(m[1]);
    if(!num || (road && num.startsWith('산')) || !/(동|리|가|로|길|읍|면)$/.test(m[1]))return null;
    const full=/(시|군|구)\s/.test(m[1]);
    if(!full && !area.g)return null;
    const scope=m[1].split(' ').pop();
    const prefix=full ? '' : [area.sido,area.sgg].join(' ')+' ';
    return {address:prefix+m[1]+' '+num, scope, num, road};
  }
  // Some address providers return a nearby building as their first result.
  function matches(q,area,j){
    if(!j || !j.ok || j.many || !j.label)return false;
    if(area.g && String(j.sgg || '')!==String(area.g))return false;
    const a=clean(j.label).match(split);
    if(!a || (area.dong && !hasTail(a[1],area.dong)))return false;
    const dest=q.road ? clean(j.road).replace(/\s*\([^)]*\)\s*$/,'').match(split) : a;
    if(!dest || number(dest[2])!==q.num)return false;
    if(!q.road && j.san!=null && !!Number(j.san)!==q.num.startsWith('산'))return false;
    if(!hasTail(dest[1],q.scope))return false;
    if(!area.g){
      const supplied=q.address.split(' ').slice(0,-1);
      const first=supplied[0], returned=clean(dest[1]).split(' ')[0];
      if(/(도|특별시|광역시|특별자치시)$/.test(first) || /^(서울|경기|인천|부산|광주|대구|대전|울산|세종|제주|강원|전남|전북|충남|충북|경남|경북)$/.test(first)){
        const regionName=s=>s.replace(/특별자치[시도]$|특별시$|광역시$|도$/,'').replace(/^(경상|충청|전라)(남|북)$/,(m,r,d)=>r[0]+d);
        if(regionName(first)!==regionName(returned))return false;
      }
      const region=supplied.filter(x=>/[시군구읍면]$/.test(x) && !/특별시|광역시|특별자치시/.test(x));
      if(!region.length && !/특별시|광역시|특별자치시/.test(q.address))return false;
      if(region.some(x=>!clean(dest[1]).split(' ').includes(x)))return false;
    }
    return true;
  }
  function describe(j){
    const bx=j.bx||{}, b=bx.main||j.bld, fields=[];
    const positive=v=>Number.isFinite(+v) && +v>0;
    const area=v=>Number(v).toLocaleString('ko-KR',{maximumFractionDigits:4})+'㎡';
    const put=(k,v)=>{if(v)fields.push([k,String(v)]);};
    put('지번',j.label);put('도로명',j.road);
    if(j.feat && positive(j.feat.area))put('본 필지 면적',area(j.feat.area));
    if(positive(bx.plat))put('대장 대지면적',area(bx.plat));
    if(Array.isArray(bx.atch) && bx.atch.length)put('부속 필지',bx.atch.map(x=>(+x.san?'산':'')+x.bun+(+x.ji?'-'+x.ji:'')).join(', '));
    const multi=Number(bx.n||b?.n)>1;
    if(multi)put('건물 수',(bx.n||b.n)+'동 · 각 동의 상세 정보는 별도 확인이 필요해요.');
    else if(b){
      const type=b.regstrGbCdNm || bx.regstrGbCdNm || ({1:'일반',2:'집합'})[b.regstrGbCd||bx.regstrGbCd];
      put('대장 구분',type||'미확인');
      put('주용도',b.use); put('구조',b.struct);
      put('층수',[positive(b.floors)?'지상 '+b.floors+'층':'',positive(b.under)?'지하 '+b.under+'층':''].filter(Boolean).join(' · '));
      if(positive(bx.tot||b.area))put('연면적',area(bx.tot||b.area));
      put('사용승인',b.day||(b.year?b.year+'년':''));
      if(Array.isArray(bx.floors))for(const f of bx.floors){
        if(Array.isArray(f) && /^(지상|지하)$/.test(f[0]) && f[2])put(f[0]+' '+f[1]+'층',f[2]+(positive(f[3])?' · '+area(f[3]):''));
      }
    }
    // The primary lot and any attached lots can have different plans and values.
    const f=j.feat||{}, failed=k=>Array.isArray(j.miss) && j.miss.includes(k);
    const year=y=>/^20\d{2}$/.test(String(y))?' ('+y+'년)':'';
    const latest=series=>(Array.isArray(series)?series:[]).filter(x=>Array.isArray(x) &&
      /^20\d{2}$/.test(String(x[0])) && positive(x[1])).sort((a,b)=>+b[0]-a[0])[0];
    const amount=v=>Number(v).toLocaleString('ko-KR')+'원';
    const price=latest(j.price), house=latest(j.house);
    const rules=(Array.isArray(j.rules)?j.rules:[]).filter(x=>Array.isArray(x)&&x[0])
      .map(x=>[x[0],x[1]].filter(Boolean).join(' · '));
    put('지목',f.jimok);put('용도지역'+year(f.year),f.zone);
    put('이용상황',f.use);put('도로 접면',f.road);
    put('토지이용계획',rules.length?[...new Set(rules)].join(' / '):
      failed('use')?'조회 실패 · 규제 여부 미확인':'확인 자료 없음 · 규제 여부 미확인');
    put('개별공시지가',price?amount(price[1])+'/㎡'+year(price[0]):
      (positive(f.lp) && year(f.year))?amount(f.lp)+'/㎡'+year(f.year)+' · 토지특성 자료':
      failed('price')?'조회 실패':'미확인');
    put('개별주택가격',house?amount(house[1])+year(house[0]):failed('house')?'조회 실패':'미확인');
    const notes=[];
    if(!b)notes.push('주소는 찾았지만 건축물대장은 확인하지 못했어요.');
    else if(!multi && b.use && !/단독주택|다가구/.test(b.use))notes.push('대장 주용도가 단독·다가구와 달라요. 주거 부분은 층별 용도를 확인하세요.');
    if(bx.atch?.length)notes.push('토지이용계획과 공시지가는 본 필지 기준이에요. 부속 필지는 따로 확인하세요.');
    notes.push('이 주소의 전월세 계약은 공개 자료만으로 특정할 수 없어요.');
    return {fields,notes};
  }
  function mount(doc,lookup){
    const el=id=>doc.getElementById(id), panel=el('lotPanel'), box=el('lotResult'), input=el('lotNumber'), btn=el('lotGo');
    let area={}, serial=0, timer;
    function reset(){
      serial++;clearTimeout(timer);btn.disabled=false;
      box.replaceChildren();box.removeAttribute('aria-busy');
    }
    function select(next){
      reset();area=next;input.value='';panel.hidden=!area.enabled;
      el('lotLocation').textContent=area.dong?[area.sgg,area.dong].join(' '):area.g?area.sgg+' · 읍·면·동부터 입력하세요':'동네를 고르지 않아도 전체 주소로 찾을 수 있어요.';
      input.placeholder=area.dong?'예: 123-4 또는 산 12-3':area.g?'동·리와 지번 또는 도로명주소':'시·군·구부터 지번 또는 도로명주소';
    }
    function line(tag,txt,parent=box){const e=doc.createElement(tag);e.textContent=txt;parent.appendChild(e);return e;}
    function display(j){
      const result=describe(j), list=doc.createElement('dl');
      line('strong','조회한 주소의 공적 자료');
      for(const [label,value] of result.fields){line('dt',label,list);line('dd',value,list);}
      box.appendChild(list);
      for(const note of result.notes)line('p',note);
      line('small','국토교통부 건축물대장·토지 자료'+(j.asOf?' · '+j.asOf+' 조회':'')+' · 공개자료 요약이며 공시가격은 거래가격과 다릅니다.');
      const links=line('div','');links.className='lot-links';
      for(const [title,href] of [
        ['건축물대장 열람·발급','https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=15000000098'],
        ['토지이용계획확인서 신청','https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=15000000013'],
        ['공시가격 조회','https://www.realtyprice.kr/']]){
        const a=line('a',title+' ↗',links);a.href=href;a.target='_blank';a.rel='noopener noreferrer';
      }
    }
    input.addEventListener('input',reset);
    el('lotForm').addEventListener('submit',async e=>{
      e.preventDefault();if(btn.disabled || panel.hidden)return;
      reset();
      const q=query(input.value,area);
      if(!q){
        box.textContent=area.dong?'지번을 확인해 주세요. 본번과 부번은 하이픈으로 이어요.':'동네를 선택하고 지번을 입력하거나 시·군·구부터 전체 주소를 입력하세요.';
        input.focus();return;
      }
      const ticket=serial;btn.disabled=true;box.setAttribute('aria-busy','true');box.textContent='주소와 건축물대장을 확인하고 있어요…';
      let j;
      try{
        j=await Promise.race([lookup(q.address),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),18000);})]);
      }catch(_){j=null;}
      if(ticket!==serial)return;
      clearTimeout(timer);btn.disabled=false;box.removeAttribute('aria-busy');box.replaceChildren();
      if(!j?.ok)box.textContent=j?.err==='notfound'||j?.err==='addr'?'주소를 찾지 못했어요. 읍·면·동과 지번을 확인하세요.':'공적 자료를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
      else if(j.many)box.textContent='일치하는 주소가 여러 곳이에요. 시·군·구와 읍·면·동·리를 함께 입력해 주세요.';
      else if(!matches(q,area,j))box.textContent='조회된 주소가 입력한 지번이나 선택한 지역과 달라요. 지역과 주소를 확인하세요.';
      else display(j);
    });
    return {select};
  }
  const api={query,matches,describe,mount};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.JDJ_JEONSE_LOT=api;
})(typeof window==='undefined'?globalThis:window);
