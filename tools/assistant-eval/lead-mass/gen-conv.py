# 연속 30턴 대화 50개: 단지 질문(앞 문장 섞음)·이어 묻기('그럼 전세는?')·지역 시세·뉴스·금리·세금/중개보수 계산을 섞어 주제가 계속 바뀌게. 씨앗 고정(77)
# 사용: python3 gen-conv.py combo.json conv.json
import json, random
random.seed(77)
import sys
C=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'combo.json'))
dj=[x for x in C if x['id'].endswith('-0')]
LEAD=sorted(set(x['lead'] for x in C))
QT={'price':['{n} 최근 거래 시세는?','{n} 시세 알려줘','{n} 요즘 얼마야','{n} 실거래가 어떻게 돼요?'],'jeonse':['{n} 전세 얼마예요?','{n} 전셋값 알려줘'],'wolse':['{n} 월세 얼마야?'],
    'school':['{n} 학교 어디로 배정돼?','{n} 학군 어때요'],'station':['{n} 가까운 지하철역','{n} 역까지 몇 분이에요?'],'kcost':['{n} 관리비 얼마 나와요?']}
GU=['송파구','강남구','마포구','노원구','성남시 분당구','수원시 영통구','해운대구','수성구','서초구','강서구','용인시 수지구','부천시']
FIX=[('news','오늘 부동산에서 가장 중요한 뉴스는 뭐야?'),('news','요즘 부동산 이슈 뭐 있어?'),('rate','기준금리 지금 얼마야?'),('rate','주담대 금리 요즘 얼마예요?'),
     ('calc','10억 아파트 1주택이면 취득세 얼마야?'),('calc','매매 10억 중개보수 얼마야?'),('calc','증여세 5억 아파트 성년 자녀 한 명'),('calc','전세 5억 월세 1억에 150 비교')]
convs=[]
for k in range(50):
    turns=[]; last=None
    while len(turns)<30:
        r=random.random()
        if r<0.42:
            x=random.choice(dj); ty=random.choice(list(QT)); q=random.choice(QT[ty]).format(n=x['said'])
            if random.random()<0.6: q=random.choice(LEAD)+' '+q
            if random.random()<0.25: q=q.replace('요?','?').replace('얼마예요','얼마야')
            turns.append(dict(q=q,ty='danji',sub=ty,apt=x['apt'])); last=x
        elif r<0.52 and last:
            q=random.choice(['그럼 전세는?','전세는 얼마야?','월세는요?']); turns.append(dict(q=q,ty='follow',apt=last['apt'])); last=None
        elif r<0.70:
            g=random.choice(GU); q=random.choice([f'{g} 아파트 시세 알려줘',f'{g} 전세 시세 어때요?',f'집값 꺾였다는데 {g}는 어때?',f'요즘 {g} 아파트값 얼마야?'])
            turns.append(dict(q=q,ty='region'))
        else:
            ty,q=random.choice(FIX); turns.append(dict(q=q,ty=ty))
    convs.append(dict(id=f'cv{k}',turns=turns))
json.dump(convs,open(sys.argv[2] if len(sys.argv)>2 else 'conv.json','w'),ensure_ascii=False)
import collections; print(collections.Counter(t['ty'] for c in convs for t in c['turns']))
