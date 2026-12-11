# 시험 묶음 만들기: 실제 단지 1,240곳(시·도별) × 앞 문장 20종 × 질문 6종(시세·전세·월세·관리비·학교·역) · 이름 다른 표기(e편한세상/이편한세상/대림 붙임·레미안·힐스·띄어쓰기·차수) · 오타·붙여 쓰기. 씨앗 고정(1210)
# 사용: JDJ_DATA=<jangdaejang-data 폴더> python3 gen.py combo.json
import json, random, re, glob, collections
random.seed(1210)
import os, sys
D=os.environ.get('JDJ_DATA', '../jangdaejang-data').rstrip('/')+'/data/'
ix=json.load(open(D+'index.json'))
sg=ix['sgg']
rows=collections.defaultdict(int); meta={}
for f in sorted(glob.glob(D+'price/s[0-9][0-9].json')):
    sd=f.split('/')[-1][:3]
    for u in json.load(open(f))['units']:
        k=(u[0],u[1],u[2]); rows[k]+=u[5] or 0; meta[k]=sd
# 전국 이름 중복
cnt=collections.Counter(k[2] for k in rows)
cands=[k for k,n in rows.items() if n>=15 and len(k[2])>=3 and not re.search(r'\d+동$|제\d+동|\(\d', k[2])]
by=collections.defaultdict(list)
for k in cands: by[meta[k]].append(k)
pick=[]
# 시·도별 고르게 + 서울·경기 많이
for sd,L in sorted(by.items()):
    random.shuffle(L); m={'s00':300,'s08':220,'s03':90,'s01':90}.get(sd,45)
    pick+=L[:m]
print(len(pick), 'danji')
CON={'e편한세상':'대림','이-편한세상':'대림','e-편한세상':'대림','래미안':'삼성','자이':'GS','푸르지오':'대우','힐스테이트':'현대','아이파크':'현대산업','롯데캐슬':'롯데','더샵':'포스코','센트레빌':'동부','하늘채':'코오롱','위브':'두산'}
def variant(n):
    v=n; r=random.random()
    v=re.sub(r'\([^)]*\)$','',v).strip() or n
    if re.search(r'(이|e)-?편한세상',v):
        v=re.sub(r'(이|e)-?편한세상', random.choice(['e편한세상','이편한세상','e-편한세상','E편한세상']), v)
        if r<0.4: v=re.sub(r'((?:e|이|E)-?편한세상)', '대림'+r'\1', v, count=1)
    elif '래미안' in v and r<0.3: v=v.replace('래미안','레미안')
    elif '힐스테이트' in v and r<0.25 and len(v)>6: v=v.replace('힐스테이트','힐스')
    else:
        for b,c in CON.items():
            if b in v and r<0.25 and not v.startswith(b): v=v.replace(b,c+b,1); break
    if random.random()<0.25 and ' ' not in v and len(v)>=6:
        m=re.search(r'(\d+차|\d+단지)$',v)
        if m: v=v[:m.start()]+' '+m.group(1)
    return v
LEAD=['집값 상승세 꺾였다는데','뉴스 보니까 서울 집값 다시 오른다던데','요즘 금리 내린다는데','와 요즘 집값 진짜 미쳤네.','부동산 대책 또 나온다며?','친구가 지금 사면 늦었다고 하던데','전세사기 뉴스 보니 무섭네요.','헐 신고가 났대','집값 떨어진다는 기사 봤는데','거래량이 늘었다고 하더라고요.','아내가 이사 가자고 해서요.','요즘 분위기 어때요? 그리고','입주 물량 많다던데','대출 규제 강화됐다는데','오늘 뉴스에 집값 하락했다고 나오던데','아 진짜 고민이네요...','토허제 풀린다는 얘기 있던데','집값이 바닥이라는 말이 있는데','아파트값 상승폭 줄었다고 하던데','갑자기 궁금해졌는데']
QT={'price':['{n} 최근 거래 시세는?','{n} 시세 알려줘','{n} 요즘 얼마야','{n} 실거래가 어떻게 돼요?','{n}시세좀','{n} 84 얼마에 팔렸어?','{n} 매매가 얼마에요','{n} 시셰 알려주세요'],
    'jeonse':['{n} 전세 얼마예요?','{n} 전세시세','{n} 전셋값 알려줘'],
    'wolse':['{n} 월세 얼마야?','{n} 월세 시세 알려주세요'],
    'kcost':['{n} 관리비 얼마 나와요?','{n} 관리비 알려줘'],
    'school':['{n} 학교 어디로 배정돼?','{n} 근처 초등학교 알려줘','{n} 학군 어때요'],
    'station':['{n} 가까운 지하철역','{n} 역까지 몇 분이에요?']}
TYPES=list(QT)
items=[]
for i,k in enumerate(pick):
    for j in range(3):
        n=variant(k[2]); amb=cnt[k[2]]>1
        if amb or random.random()<0.2: n=(k[1] if random.random()<0.7 else sg.get(k[0],{}).get('name','')) +' '+n
        ty=TYPES[1+((i*2+j)%5)] if j else 'price'
        lead=LEAD[(i+j*7)%len(LEAD)]
        q=random.choice(QT[ty]).format(n=n)
        if random.random()<0.12: q=q.replace(' ','',1)
        items.append({'id':f'{i}-{j}','q':(lead+' '+q), 'core':q,'ty':ty,'code':k[0],'dong':k[1],'apt':k[2],'said':n,'lead':lead})
json.dump(items,open(sys.argv[1] if len(sys.argv)>1 else 'combo.json','w'),ensure_ascii=False)
print(len(items), collections.Counter(x['ty'] for x in items))
