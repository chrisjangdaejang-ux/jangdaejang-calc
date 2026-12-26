import json
exec(open('gen.py').read().split("cases=[]")[0])
D=json.load(open('danji.json')); MED=json.load(open('dmed.json'))
KOR=['','일','이','삼','사','오','육','칠','팔','구']
def kor(n): return ('십' if n//10==1 else (KOR[n//10]+'십' if n>=20 else ''))+KOR[n%10]
def fmt(man,voice=False):
  e,r=divmod(int(man),10000); ch=r//1000
  if voice and 0<e<100: return f"{kor(e)} 억"+(f" {KOR[ch]}천" if ch else '')
  return f"{e}억"+(f" {ch}천" if ch else '') if e else f"{r:,}만"
SDN={'11680':('서울','서울 강남구'),'26350':('부산','부산 해운대구'),'27260':('대구','대구 수성구'),'28185':('인천','인천 연수구'),'12240':('광주','광주 서구'),'30200':('대전','대전 유성구'),'31140':('울산','울산 남구'),'36110':('세종','세종시'),'41117':('경기','수원시 영통구'),'51110':('강원','춘천시'),'43113':('충북','청주시 흥덕구'),'44133':('충남','천안시 서북구'),'52111':('전북','전주시 완산구'),'12150':('전남','순천시'),'47111':('경북','포항시 남구'),'48123':('경남','창원시 성산구'),'50110':('제주','제주시')}
cases=[]; prices={}; TIER=[0.85,1.0,1.2]
for i,(c,d) in enumerate(D.items()):
  sd,R=SDN[c]; med=MED[c]['med']; f=TIER[i%3]; p=int(round(med*f/500)*500); ps=fmt(p, voice=(i%4==1))
  prices[c]=[fmt(p)]
  dj={'code':d['code'],'dong':d['dong'],'apt':d['apt'],'jibun':d['jibun']}; ar=round(d['area'])
  cases.append({'id':f'd{i:02d}','sido':sd,'type':'apt','intent':'단지(시세→전세→가격판단)','tier':['낮음','중간','높음'][i%3],'region':R,'budget':p,'danji':c,
    'qs':[f"{R} {d['dong']} {d['apt']} 84㎡ 시세 얼마야?",'전세는 얼마야?',f'{ps}에 나왔는데 적당한 가격이야?'],
    'truth':[{'tool':'recent_trades','args':{'danji':dj,'area':ar}},{'tool':'recent_trades','args':{'danji':dj,'area':ar}},{'tool':'price_check','args':{'kind':'apt','danji':dj,'price':p,'area':ar}}],'screen':['mine','mine','check']})
LOW=[('land','토지'),('building','통건물'),('factory','공장'),('villa','빌라')]
INT=['시세','적당해','투자','통계','전월세']
TIERM={'land':[5000,20000,80000],'building':[100000,250000,600000],'factory':[50000,150000,400000],'villa':[12000,25000,50000]}
for i,(sd,R,Rs,code) in enumerate(SD):
  for k,(tk,tn) in enumerate(LOW):
    intent=INT[(i+k)%5]
    if intent=='전월세' and tk in('land','factory'): intent='시세'
    t=(i+k)%3; man=TIERM[tk][t]; ms=fmt(man, voice=((i+k)%4==2))
    cases.append({'id':f'l{i:02d}{k}','sido':sd,'type':tk,'intent':intent,'tier':['낮음','중간','높음'][t],'region':R,'budget':man,'qs':[q1(tk,tn,intent,R,ms)],'truth':[truth(tk,intent,R,code,man)]})
LC=[
 ('c0','서울','apt','서울 노원구',['서울 노원구 아파트 시세 어때?','전세는?','전세가율은 얼마나 돼?','오 억으로 살 수 있는 단지 있어?','그중 첫 번째 단지 최근 거래 알려줘','거기 사면 취득세는? 집은 처음이야','연봉 6천이면 대출 얼마나 나와?','그럼 매달 얼마씩 갚아야 해?','2년 살고 6억에 팔면 양도세는?','지금까지 얘기한 거 한 번에 정리해 줘'],
   [{'tool':'area_trades','args':{'kind':'apt','region':'서울 노원구'}},{'tool':'region_lease','args':{'kind':'apt','region':'서울 노원구'}},{'tool':'region_lease','args':{'kind':'apt','region':'서울 노원구'}}]+[None]*7),
 ('c1','인천','villa','인천 부평구',['인천 부평구 빌라 시세 알려줘','전세는 얼마야?','갭투자하면 돈 얼마 들어?','이옥 이하로 거래된 빌라 보여 줘','그 동네 재개발 구역 있어?','1억 8천짜리 사면 취득세는?','전세가율 높은 동은 어디야?'],
   [{'tool':'area_trades','args':{'kind':'villa','region':'인천 부평구'}},{'tool':'region_lease','args':{'kind':'villa','region':'인천 부평구'}}]+[None]*5),
 ('c2','경기','land','경기 양평군',['경기 양평군 땅값 얼마 정도야?','전(밭)은?','삼 억이면 몇 평 살 수 있어?','거기에 집 지으면 총비용 얼마나 들어?','5년 뒤에 팔면 양도세는?','공시지가는 어떻게 확인해?'],
   [{'tool':'nonres_rank','args':{'kind':'land','region':'경기 양평군'}}]+[None]*5),
 ('c3','부산','shop','부산 해운대구',['부산 해운대구 상가 시세 어때?','임대료는 얼마 정도야?','공실률은?','5억짜리 상가 사면 수익률 어느 정도야?','대출은 얼마나 나와?','취득세는?'],
   [{'tool':'area_trades','args':{'kind':'shop','region':'부산 해운대구'}},{'tool':'comm_market','args':{'region':'부산 해운대구'}},{'tool':'comm_market','args':{'region':'부산 해운대구'}}]+[None]*3),
 ('c4','대전','offi','대전 유성구',['대전 유성구 오피스텔 시세 알려줘','월세는?','수익률은 어느 정도야?','전용 30㎡ 1억 5천에 나왔는데 적당해?','오피스텔도 주택 수에 들어가?','취득세는 얼마야?'],
   [{'tool':'area_trades','args':{'kind':'offi','region':'대전 유성구'}},{'tool':'region_lease','args':{'kind':'offi','region':'대전 유성구'}},{'tool':'region_lease','args':{'kind':'offi','region':'대전 유성구'}}]+[None]*3),
 ('c5','충북','factory','청주시 흥덕구',['청주시 흥덕구 공장 시세 어때?','거래량은?','십억짜리 공장 사면 대출 얼마나 나와?','취득세는?','창고는 시세 어때?'],
   [{'tool':'nonres_rank','args':{'kind':'factory','region':'청주시 흥덕구'}},{'tool':'trade_volume','args':{'kind':'factory','region':'청주시 흥덕구'}}]+[None]*3),
]
for cid,sd,tk,R,qs,tr in LC:
  cases.append({'id':cid,'sido':sd,'type':tk,'intent':f'연속{len(qs)}턴','tier':'-','region':R,'budget':0,'qs':qs,'truth':tr})
json.dump(cases,open('cases2.json','w'),ensure_ascii=False,indent=1); json.dump(prices,open('prices2.json','w'),ensure_ascii=False)
print(len(cases),'대화',sum(len(c['qs']) for c in cases),'턴')
