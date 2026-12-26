/* 지도 거래 상세 공통 모듈 (#508). 기존 JDJ_TLIST 자료/표를 그대로 사용한다.
   지도 카드에서 mount(el,{kind,g,dong,name?,jibun?,deal?,from?,to?},{getJ,getBin}) 호출.
   주소가 숨겨진 거래는 동 거래에서만 보여준다. 실제 위치·현재 호가·미래가치를 추정하지 않는다. */
(function(root){
  'use strict';
  const TYPES={all:[],a:['apt','rent'],o:['offi','orent'],v:['villa','vrent'],d:['house','hrent'],
    bld:['comm','bldg','indu'],comm:['comm'],bldg:['bldg'],indu:['indu'],land:['land'],presale:['presale']};
  const DEALS={s:'매매',j:'전세',w:'월세'};
  const clean=s=>String(s||'').replace(/\s+/g,'');
  const lot=s=>{const x=clean(s);return /^(산)?\d+(?:-\d+)?$/.test(x)?x.replace(/(^산?)0+(?=\d)/,'$1').replace(/-0+$/,''):'';};
  function kinds(kind,deal){
    const a=TYPES[kind]||[];
    if(!DEALS[deal]) return [];
    if(kind==='all') return [...new Set(['a','o','v','d','bld','land','presale'].flatMap(k=>kinds(k,deal)))];
    return a.length===2&&['a','o','v','d'].includes(kind)?[a[deal==='s'?0:1]]:deal==='s'?a.slice():[];
  }
  function select(rows,q){
    const n=clean(q.name), j=lot(q.jibun);
    if(q.jibun&&!j)return [];
    return rows.filter(r=>r.dong===q.dong&&(!n||clean(r.name)===n)&&(!j||lot(r.jibun)===j)
      &&(!q.sub||r.sub===q.sub)&&(!q.from||r.date>=q.from)&&(!q.to||r.date<=q.to)
      &&(!q.amin||r.area>=q.amin)&&(!q.amax||r.area<=q.amax)
      &&(q.deal==='s'?r.amt>0:q.deal==='j'?r.mon===0&&r.dep>0:r.mon>0&&r.dep!=null))
      .sort((a,b)=>b.date.localeCompare(a.date));
  }
  async function load(q,io){
    const T=(io&&io.T)||root.JDJ_TLIST;
    if(!T||!io||typeof io.getJ!=='function')throw Error('공용 거래 조회 연결 필요');
    if(!/^\d{5}$/.test(String(q.g))||!q.dong||!TYPES[q.kind]||!DEALS[q.deal])throw Error('지역·종류·거래 선택 필요');
    if(q.jibun&&!lot(q.jibun))return {status:'address-unverified',groups:[]};
    const keys=kinds(q.kind,q.deal);
    if(!keys.length)return {status:'unsupported',groups:[]};
    const getJ=p=>Promise.resolve().then(()=>io.getJ(p)).catch(()=>null);
    const groups=await Promise.all(keys.map(async k=>{
      const K=T.KINDS[k];let rows=null,source='public',limited=false,failed=false,notice='';
      if(K.tx||K.silv){
        rows=await T.loadTx(k,String(q.g),{getJ,getBin:io.getBin,from:q.from,to:q.to}).catch(()=>null);
        if(rows&&rows.tx){
          source='archive';limited=!!(rows.tx.older||rows.tx.fail.length);
          notice=T.txSay(k,rows);
          failed=rows.tx.fail.length>0&&!rows.tx.years.length;
        }else{
          rows=null;limited=true;
        }
      }
      if(rows===null){
        if(K.txOnly){failed=true;rows=[];}
        else{
          if(k==='apt'&&T.preRecent){const rr=await T.preRecent(String(q.g),getJ);if(!rr)limited=true;}
          const [a,b]=await Promise.all([getJ(K.file(q.g)),K.file2?getJ(K.file2(q.g)):null]);
          if(!a){failed=true;rows=[];}
          else {rows=T.rowsOf(k,a,b);limited=limited||!!rows.capped||!!K.cap||!!(K.file2&&!b);}
        }
      }
      const matched=select(rows,q);
      return {kind:k,label:K.t,source,limited,failed,notice,head:T.head(k),rows:matched.map(r=>{const cells=T.cells(k,r);if(r.name&&lot(r.jibun)&&!String(cells[1]).includes(r.jibun))cells[1]+=' · '+r.jibun;return cells;}),count:matched.length};
    }));
    return {status:groups.every(g=>g.failed)?'unavailable':groups.some(g=>g.failed||g.limited)?'partial':'available',groups};
  }
  const MSG={unsupported:'이 유형의 전월세 개별 실거래 원자료는 현재 연결되어 있지 않아요. 다른 유형의 거래로 대신 표시하지 않아요.',
    'address-unverified':'정확한 지번을 확인할 수 없어요. 동 거래 목록에서 확인해 주세요.',
    unavailable:'실거래 자료를 불러오지 못했어요. 거래가 없는 것으로 판단하지 않아요.',
    partial:'일부 공개 자료만 확인했어요. 전체 거래 건수로 해석하지 마세요.',
    available:'현재 조회된 공개 실거래 자료 기준이에요. 주소 비공개 거래는 정확한 위치를 표시하지 않아요.'};
  function mount(el,q,io){
    let seq=0,deal=q.deal||'s';
    const make=(tag,t)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;return n;};
    const bar=make('div'), title=make('h3','개별 실거래 내역'), body=make('div');
    bar.setAttribute('role','group');bar.setAttribute('aria-label','거래 종류');
    el.replaceChildren(title,bar,body);
    const buttons=Object.entries(DEALS).map(([id,label])=>{const b=make('button',label);b.type='button';b.onclick=()=>{deal=id;draw();};bar.append(b);return [id,b];});
    async function draw(){
      const t=++seq;buttons.forEach(([id,b])=>b.setAttribute('aria-pressed',String(deal===id)));
      body.replaceChildren(make('p','실거래 불러오는 중…'));
      try{
        const r=await load({...q,deal},io);if(t!==seq||!el.isConnected)return;
        body.replaceChildren(make('p',MSG[r.status]));
        for(const g of r.groups){
          const sec=make('section');sec.append(make('h4',g.label+' · 확인된 '+g.count.toLocaleString('ko-KR')+'건'));
          if(g.notice)sec.append(make('p',g.notice));
          if(g.failed)sec.append(make('p','자료 조회 실패'));
          else if(!g.count)sec.append(make('p',q.jibun?'이 주소로 확인된 거래 없음(주소 가림 거래 제외)':'조회된 자료에서 이 조건의 거래를 확인하지 못했어요.'));
          else{
            const wrap=make('div');wrap.style.overflowX='auto';
            const tb=make('table'),th=make('thead'),tr=make('tr'),bd=make('tbody');
            g.head.forEach(v=>tr.append(make('th',v)));th.append(tr);tb.append(th,bd);wrap.append(tb);sec.append(wrap);
            let end=0;const more=make('button','더 보기');more.type='button';
            function next(){let stop=Math.min(end+10,g.count);for(;end<stop;end++){const row=make('tr');g.rows[end].forEach(v=>row.append(make('td',v)));bd.append(row);}more.hidden=end>=g.count;more.textContent='더 보기 ('+(g.count-end).toLocaleString('ko-KR')+'건)';}
            more.onclick=next;sec.append(more);next();
          }
          body.append(sec);
        }
      }catch(e){if(t===seq&&el.isConnected)body.replaceChildren(make('p',MSG.unavailable));}
    }
    draw();return {destroy(){seq++;el.replaceChildren();}};
  }
  const API={TYPES,DEALS,kinds,lot,select,load,mount};
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
  root.JDJ_MAP_TRADES=API;
})(typeof window!=='undefined'?window:globalThis);
