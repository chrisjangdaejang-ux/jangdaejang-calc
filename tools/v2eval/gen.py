import json, itertools
SD=[('서울','서울 강남구','강남구','11680'),('부산','부산 해운대구','해운대구','26350'),('대구','대구 수성구','수성구','27260'),('인천','인천 연수구','연수구','28185'),
('광주','광주 서구','광주 서구','29140'),('대전','대전 유성구','유성구','30200'),('울산','울산 남구','울산 남구','31140'),('세종','세종시','세종','36110'),
('경기','수원시 영통구','영통구','41117'),('강원','춘천시','춘천','51110'),('충북','청주시 흥덕구','흥덕구','43113'),('충남','천안시 서북구','서북구','44133'),
('전북','전주시 완산구','완산구','52111'),('전남','순천시','순천','46150'),('경북','포항시 남구','포항 남구','47111'),('경남','창원시 성산구','성산구','48123'),('제주','제주시','제주시','50110')]
TY=[('apt','아파트'),('villa','빌라'),('offi','오피스텔'),('house','단독주택'),('shop','상가'),('building','통건물'),('factory','공장'),('land','토지')]
IN=['시세','전월세','적당해','투자','실거주대출','세금','청약','통계']
# 금액: (말, 만원) — 음성 형태 섞기
MONEY={'apt':[('5억',50000),('오 억',50000),('삼억 오천',35000),('7억',70000)],'villa':[('2억',20000),('이옥',20000),('1억 8천',18000)],'offi':[('1억 5천',15000),('일억',10000),('2억',20000)],
 'house':[('4억',40000),('사 억',40000)],'shop':[('3억',30000),('삼억',30000)],'building':[('20억',200000),('십오 억',150000)],'factory':[('10억',100000),('십억',100000)],'land':[('2억',20000),('이 억',20000)]}
AREA={'offi':30,'villa':50,'apt':84,'shop':40}
AT={'apt':'apt','villa':'villa','offi':'offi','house':'house','shop':'shop','building':'building'}
TV={'apt':'apt','villa':'villa','offi':'off','house':'house','shop':'shop','building':'building','factory':'factory','land':'land'}
RL={'apt':'apt','villa':'villa','offi':'offi','house':'house'}
def truth(tk,intent,rg,code,man):
  if intent in('시세','적당해'):
    return {'tool':'area_trades','args':{'kind':AT[tk],'region':rg}} if tk in AT else {'tool':'nonres_rank','args':{'kind':tk,'region':rg}}
  if intent=='전월세':
    if tk in RL: return {'tool':'region_lease','args':{'kind':RL[tk],'region':rg}}
    if tk in('shop','building'): return {'tool':'comm_market','args':{'region':rg}}
    return None
  if intent=='투자':
    if tk in RL: return {'tool':'region_lease','args':{'kind':RL[tk],'region':rg}}
    if tk in('shop','building'): return {'tool':'comm_market','args':{'region':rg}}
    return {'tool':'nonres_rank','args':{'kind':tk,'region':rg}}
  if intent=='실거주대출': return {'tool':'loan_limit','args':{'price':man,'own':'none','code':code}} if tk in('apt','villa','offi','house') else None
  if intent=='세금': return {'tool':'acq_tax','args':{'price':man,'houses':1,'code':code}} if tk in('apt','villa','house') else None
  if intent=='청약': return {'tool':'cy_scores','args':{'region':rg}} if tk=='apt' else None
  if intent=='통계': return {'tool':'trade_volume','args':{'kind':TV[tk],'region':rg}}
def q1(tk,tn,intent,R,ms):
  ar=AREA.get(tk)
  return {'시세':f'{R} {tn} 시세 어때?','전월세':(f'{R} {tn} 전세 얼마 정도야?' if tk in RL else f'{R} {tn} 임대료 얼마 정도 해?'),
   '적당해':(f'{R} {tn} 전용 {ar}㎡ {ms}에 나왔는데 적당한 가격이야?' if ar else f'{R} {tn} {ms}에 나왔는데 싼 거야?'),
   '투자':f'{ms}으로 {R} {tn} 투자하면 괜찮을까?','실거주대출':f'{R}에서 {ms}짜리 {tn} 사서 직접 살 건데 대출 얼마나 나와? 무주택이야',
   '세금':(f'{R} {tn} {ms}에 사면 취득세 얼마야? 집은 이게 처음이야' if tk in('apt','villa','house','offi') else f'{R} {tn} {ms}에 사면 취득세 얼마야?'),
   '청약':(f'{R} 아파트 청약 당첨 가점 몇 점 정도야?' if tk=='apt' else f'{R} {tn} 분양 나온 거 있어?'),'통계':f'{R} {tn} 거래량 요즘 어때?'}[intent]
cases=[]
for i,(sd,R,Rs,code) in enumerate(SD):
  for k in range(4):
    tk,tn=TY[(i*4+k)%8]; intent=IN[(i*3+k*2+(i//2))%8]
    ms,man=MONEY[tk][(i+k)%len(MONEY[tk])]
    t=truth(tk,intent,R,code,man)
    cases.append({'id':f's{i:02d}{k}','sido':sd,'type':tk,'intent':intent,'region':R,'budget':man,'qs':[q1(tk,tn,intent,R,ms)],'truth':[t]})
# 연속 대화(시도마다 1개, 3~4턴)
MT=[('apt','아파트'),('offi','오피스텔'),('villa','빌라'),('house','단독주택'),('shop','상가'),('land','토지')]
for i,(sd,R,Rs,code) in enumerate(SD):
  tk,tn=MT[i%len(MT)]; ms,man=MONEY[tk][i%len(MONEY[tk])]
  if tk in RL:
    qs=[f'{R} {tn} 시세 알려줘','전세는?',f'그럼 {ms} 정도면 어디를 볼 수 있어?','살 때 취득세는 얼마야?' if tk!='offi' else '오피스텔도 주택 수에 들어가?']
    tr=[truth(tk,'시세',R,code,man),truth(tk,'전월세',R,code,man),None,truth(tk,'세금',R,code,man) if tk!='offi' else None]
    it='연속(시세→전세→예산→세금)'
  elif tk=='shop':
    qs=[f'{R} 상가 시세 어때?','통건물은?',f'{ms}짜리 상가 사서 월세 받으면 수익률 어느 정도야?']
    tr=[truth('shop','시세',R,code,man),truth('building','시세',R,code,man),truth('shop','투자',R,code,man)]; it='연속(상가→통건물→수익률)'
  else:
    qs=[f'{R} 땅값 얼마 정도야?','전(밭)은?',f'{ms}면 몇 평 살 수 있어?']
    tr=[truth('land','시세',R,code,man),None,None]; it='연속(토지)'
  cases.append({'id':f'm{i:02d}','sido':sd,'type':tk,'intent':it,'region':R,'budget':man,'qs':qs,'truth':tr})
# 대표님이 찾은 질문
cases+= [
 {'id':'r1','sido':'광주','type':'offi','intent':'대표(광주 2억 오피스텔)','region':'광주','budget':20000,'qs':['광주 이옥 이하 오피스텔 있어?','광주광역시 말한 거야','그중에 제일 싼 곳은 어디야?'],
  'truth':[None,{'tool':'area_trades','args':{'kind':'offi','region':'광주 서구'}},None],'forbid':['경기도 광주','경기 광주','12억'],'need_region':['광주광역시']},
 {'id':'r2','sido':'서울','type':'apt','intent':'대표(은마 전세)','region':'서울 강남구','budget':0,'qs':['은마 전세 얼마야?','84㎡ 기준으로 알려줘','전세가율은?'],
  'truth':[None,{'tool':'recent_trades','args':{'danji':{'code':'11680','dong':'대치동','apt':'은마'},'area':84}},{'tool':'recent_trades','args':{'danji':{'code':'11680','dong':'대치동','apt':'은마'},'area':84}}]},
 {'id':'r3','sido':'대전','type':'apt','intent':'대표(오 억 대전 투자)','region':'대전','budget':50000,'qs':['오 억으로 대전에 투자할 아파트 있어?','유성구로 좁혀 줘','전세 끼고 사면 내 돈은 얼마 들어?'],
  'truth':[None,{'tool':'region_lease','args':{'kind':'apt','region':'대전 유성구'}},None],'forbid':['15억','50억']},
 {'id':'r4','sido':'경기','type':'land','intent':'대표(양평 양도세)','region':'경기 양평군','budget':30000,'qs':['양평 땅 3억에 사서 5억에 팔면 양도세 얼마야?','2018년 3월에 샀어. 사업용 아니고 그냥 토지야'],
  'truth':[None,{'tool':'transfer_tax','args':{'acqp':30000,'salep':50000,'hh':1,'acq':'2018-03','kind':'land','nonbiz':'y','code':'41830'}}]},
]
json.dump(cases,open('cases.json','w'),ensure_ascii=False,indent=1)
print(len(cases),'cases',sum(len(c['qs']) for c in cases),'turns')
from collections import Counter
s=[c for c in cases if c['id'][0]=='s']; print(Counter(c['type'] for c in s)); print(Counter(c['intent'] for c in s))
