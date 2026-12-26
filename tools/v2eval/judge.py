import json, re, sys
from collections import defaultdict
CASES={c['id']:c for c in json.load(open('cases.json'))}; TR=json.load(open('truth.json')); RUN=json.load(open(sys.argv[1]))
OUT=sys.argv[2] if len(sys.argv)>2 else 'judge.json'
def num(s): return float(s.replace(',',''))
KN={'일':1,'이':2,'삼':3,'사':4,'오':5,'육':6,'칠':7,'팔':8,'구':9}
def kornum(t):
  t=t.replace('이옥','이억')
  def k(x):
    if not x: return 0
    v=0; m=re.match(r'([일이삼사오육칠팔구])?(십)?([일이삼사오육칠팔구])?$',x)
    if not m: return 0
    if m.group(2): v=(KN.get(m.group(1),1))*10+KN.get(m.group(3),0)
    else: v=KN.get(m.group(1),0) or KN.get(m.group(3),0)
    return v
  out=[]
  for m in re.finditer(r'([일이삼사오육칠팔구십]{1,3})\s*억(?:\s*([일이삼사오육칠팔구])\s*천)?',t):
    out.append(k(m.group(1))*10000+(KN[m.group(2)]*1000 if m.group(2) else 0))
  for m in re.finditer(r'(\d+)\s*억\s*(\d)\s*천',t): out.append(int(m.group(1))*10000+int(m.group(2))*1000)
  return out
MONEY=re.compile(r'(\d[\d,]*(?:\.\d+)?)\s*억(?:\s*(\d[\d,]*)\s*만)?|(\d[\d,]*(?:\.\d+)?)\s*만(?!\s*(?:명|가구|세대|건))')
def moneys(t):
  out=[]
  for m in MONEY.finditer(t):
    if m.group(1): v=num(m.group(1))*10000+(num(m.group(2)) if m.group(2) else 0)
    else: v=num(m.group(3))
    out.append(v)
  return out
WON=re.compile(r'(?<![\d.])(\d{1,3}(?:,\d{3})+|\d{4,})\s*원')
def wons(t): return [num(x) for x in WON.findall(t)]
def pcts(t): return [float(x) for x in re.findall(r'(\d+(?:\.\d+)?)\s*%',t)]
def cnts(t): return [num(x) for x in re.findall(r'(\d[\d,]*)\s*건',t)]
DATE=re.compile(r'(20\d\d)\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})')
def dates(t): return {f'{int(a)}{int(b):02d}{int(c):02d}' for a,b,c in DATE.findall(t)}
def jsonnums(s): return [float(x) for x in re.findall(r'"[a-zA-Z_]+":(-?\d+(?:\.\d+)?)',s)]
def near(v,S,tol=0.011): return any(abs(v-x)<=max(1,abs(x)*tol) for x in S)
def answer(t):
  rows=[r['t'] for r in t.get('rows',[])][1:]
  s='\n'.join(rows); s=re.sub(r'이 답, 도움이 됐나요\?.*','',s); s=re.sub(r'틀린 내용이 있나요\?.*','',s)
  return s.replace('집예보 비서','',1).strip()
REG={'서울 강남구':'강남','부산 해운대구':'해운대','대구 수성구':'수성','인천 연수구':'연수','광주 서구':'서구','대전 유성구':'유성','울산 남구':'남구','세종시':'세종','수원시 영통구':'영통','춘천시':'춘천','청주시 흥덕구':'흥덕','천안시 서북구':'서북','전주시 완산구':'완산','순천시':'순천','포항시 남구':'포항','창원시 성산구':'성산','제주시':'제주','광주':'광주','대전':'대전','경기 양평군':'양평'}
TYW={'apt':'아파트','villa':'빌라|다세대|연립','offi':'오피스텔','house':'단독|다가구|주택','shop':'상가|상권','building':'건물|빌딩','factory':'공장|창고','land':'토지|땅|대지|임야|밭|논|농지'}
ASK=re.compile(r'까요\?|알려 주시면|알려주시면|알려 주세요|어느 .*인지|말씀해 주시면|확인해 주시면|골라 주세요|인가요\?|건가요\?|할까요\?')
res=[]; 
for c in RUN:
  cs=CASES[c['id']]; prevg=set(); qtxt=''
  for i,t in enumerate(c['turns']):
    q=t['q']; qtxt+=' '+q; a=answer(t) if 'rows' in t else ''
    truth=TR[c['id']][i] if i<len(TR[c['id']]) else None
    bod=' '.join(t.get('bodies',[]))
    tbl='\n'.join(l for l in a.split('\n') if '\t' in l); a_txt='\n'.join(l for l in a.split('\n') if '\t' not in l)
    G=set(moneys(bod))|set(jsonnums(bod))|set(moneys(qtxt))|set(kornum(qtxt))|set(moneys(tbl))|prevg
    P=set(pcts(bod))|set(pcts(qtxt))
    K=set(); KP=set(); KD=set()
    if truth and truth['ok']:
      K=set(moneys(truth['json']))|set(jsonnums(truth['json'])); KP=set(pcts(truth['json'])); KD=dates(truth['json'])
    G|=K; P|=KP
    tbl='\n'.join(l for l in a.split('\n') if '\t' in l); a_txt='\n'.join(l for l in a.split('\n') if '\t' not in l)
    am=moneys(a); ap=pcts(a); ad=dates(a)
    chk={}; why=[]
    asked = bool(ASK.search(a)) and len(am)<=1
    # 1 숫자 일치
    if truth and truth['ok'] and not asked:
      KW=set(wons(truth['json'])); KS=set(float(x) for x in re.findall(r'(\d+(?:\.\d+)?)\s*점',truth['json']))
      hit=[v for v in am if near(v,K)]+[v for v in ap if near(v,KP,0.02)]+[v for v in wons(a) if near(v,KW)]+[float(v) for v in re.findall(r'(\d+(?:\.\d+)?)\s*점',a) if float(v) in KS]+[v for v in cnts(a_txt) if v>=5 and v in set(cnts(truth['json']))|set(jsonnums(truth['json']))]
      chk['숫자일치']=bool(hit)
      if not hit: why.append('정답 숫자 없음')
    # 2 조건 임의 변경
    bad=False
    tok=REG.get(cs['region'],'')
    if tok and a and tok not in a and not asked and i==0 and cs['intent'] not in('세금','실거주대출') and cs['id'] not in('r2',): bad=True; why.append(f'지역({tok}) 없음')
    for f in cs.get('forbid',[]):
      if f in a and not asked: bad=True; why.append(f'금지어 {f}')
    b=cs.get('budget') or 0
    for m in re.finditer(r'(\d[\d,]*(?:\.\d+)?)\s*억\s*(?:원\s*)?(?:이하|이내|까지|안쪽)(?![^\n]{0,6}(?:%|세율))',re.sub(r'[^\n]*(?:세율|구간|LTV|DTI|DSR|규제)[^\n]*','',a_txt)):
      if b and abs(num(m.group(1))*10000-b)>1 and num(m.group(1))*10000 not in moneys(qtxt)+kornum(qtxt): bad=True; why.append(f'조건 바뀜 {m.group(0)}')
    if cs['type'] in TYW and i==0 and a and not asked and cs['intent'] not in('청약','세금','실거주대출') and not re.search(TYW[cs['type']],a): bad=True; why.append('종류 단어 없음')
    chk['조건유지']=not bad
    # 3 자기모순
    per=defaultdict(set)
    for m in re.finditer(r'최근\s*(\d+)\s*(개월|년)[^\n]{0,60}?(\d[\d,]*(?:\.\d+)?\s*억(?:\s*\d[\d,]*\s*만)?|\d[\d,]*\s*만)',a):
      # 가운데값/중간값이 들어간 문장만
      seg=a[m.start():m.end()+5]
      if re.search(r'가운데|중간',seg): per[m.group(1)+m.group(2)].add(moneys(m.group(3))[0] if moneys(m.group(3)) else 0)
    jr={round(float(x),1) for x in re.findall(r'전세가율[^\d\n]{0,12}(\d+(?:\.\d+)?)\s*%',a)}
    contra=[k for k,v in per.items() if len(v)>1]
    chk['자기모순없음']=not contra and len(jr)<=1
    if contra: why.append('같은 기간 다른 값 '+','.join(contra))
    if len(jr)>1: why.append(f'전세가율 여러 값 {sorted(jr)}')
    # 4 구 규칙 개입
    tr=t.get('trace')
    import os
    if os.environ.get('V1')!='1':
      inter = t.get('n_v2',0)==0
      chk['규칙개입없음']=not inter
      if inter: why.append('v2 요청 없음('+('예전 경로' if t.get('n_legacy') else '화면 규칙')+')')
    # 4-1 도구 실패 회피 답
    rs=(tr or {}).get('res') if isinstance(tr,dict) else None
    failed=[x.get('tool') for x in (rs or []) if not x.get('ok')]
    dodge = bool(failed) and bool(re.search(r'알 수 없|확인할 수 없|특정할 수 없|찾지 못|자료가 없|확인되지 않', a_txt)) and not moneys(a_txt) and not asked
    chk['실패회피없음']=not dodge
    if dodge: why.append('도구 실패 뒤 회피 답('+','.join(failed)+')')
    # 5 근거 없는 숫자
    ung=[v for v in moneys(a_txt) if v>=100 and not near(v,G)]
    if ung:
      GL=sorted(x for x in G if 100<=x<=1e7)[:600]
      D=set()
      for ii,x in enumerate(GL):
        for y in GL[ii:]: D.add(y-x); D.add(x+y)
      ung=[v for v in ung if not near(v,D,0.002)]
    chk['근거있는숫자']=not ung
    if ung: why.append('근거 없는 금액 '+','.join(str(int(v)) for v in ung[:4]))
    # 6 기준일
    if truth and truth['ok'] and KD and cs['intent'] in('시세','적당해','전월세') or (truth and truth['ok'] and truth['call']['tool'] in('area_trades','recent_trades')):
      if not asked and a:
        mx=max(KD) if KD else ''
        chk['기준일']= (mx in ad) if ad else False
        if not chk['기준일']: why.append(f'기준일 {mx} 없음' + (f'(답 {sorted(ad)[-1]})' if ad else ''))
    # 7 3.3㎡당 표기
    u=re.sub(r'\(\s*㎡당[^)]*공식[^)]*\)','',a)
    bad33 = bool(re.search(r'평당',u)) or bool(re.search(r'(?<!3\.3)(?<!3\.3 )(㎡|m²|제곱미터)\s*당',u))
    chk['3.3㎡당']=not bad33
    if bad33: why.append('㎡당/평당 표기')
    ok=all(chk.values()) and bool(a)
    if not a: why.append('답 없음')
    won=(tr or {}).get('won',0) if isinstance(tr,dict) else 0
    res.append({'id':c['id'],'turn':i+1,'sido':cs['sido'],'type':cs['type'],'intent':cs['intent'],'q':q,'ok':ok,'asked':asked,'chk':chk,'why':why,'won':won,'tools':(tr or {}).get('tools') if isinstance(tr,dict) else None,'sec':t.get('sec'),'a':a[:600]})
    prevg|=G
for r in res: r['ik']=r['intent'] if r['id'][0]=='s' else ('연속' if r['id'][0]=='m' else '대표')
json.dump(res,open(OUT,'w'),ensure_ascii=False,indent=1)
def rate(rows): n=len(rows); p=sum(r['ok'] for r in rows); return f'{p}/{n} ({p*100//max(n,1)}%)'
print('전체', rate(res), '· 비용', round(sum(r['won'] for r in res),1),'원 · 턴', len(res))

for key in ['type','sido','ik']:
  g=defaultdict(list)
  for r in res: g[r[key]].append(r)
  print('['+key+']',' · '.join(f'{k} {rate(v)}' for k,v in g.items()))
ck=defaultdict(lambda:[0,0])
for r in res:
  for k,v in r['chk'].items(): ck[k][0]+=v; ck[k][1]+=1
print('[항목]',' · '.join(f'{k} {a}/{b}' for k,(a,b) in ck.items()))
