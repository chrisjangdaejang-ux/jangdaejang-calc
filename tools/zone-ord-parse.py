# 지역 조례 원문에서 용도지역별 건폐율·용적률 조문 읽기 — tools/zone-ord-build.py 앞 단계
import os,re,json,sys
# 실행: python3 tools/zone-ord-parse.py <ordinance-kr 경로> <목록 파일(광역|기초|조례 이름 한 줄씩)> <raw.json>
ROOT=sys.argv[1]
ZONES=['제1종전용주거지역','제2종전용주거지역','제1종일반주거지역','제2종일반주거지역','제3종일반주거지역','준주거지역','중심상업지역','일반상업지역','근린상업지역','유통상업지역','전용공업지역','일반공업지역','준공업지역','보전녹지지역','생산녹지지역','자연녹지지역','보전관리지역','생산관리지역','계획관리지역','농림지역','자연환경보전지역']
def fm(txt):
    m=re.match(r'---\n(.*?)\n---',txt,re.S); d={}
    if m:
        for l in m.group(1).split('\n'):
            mm=re.match(r"^(자치법규명|공포일자|공포번호|시행일자|출처|자치법규ID): '?(.*?)'?$",l)
            if mm: d[mm.group(1)]=mm.group(2)
    return d
def arts(txt):
    parts=re.split(r'\n(?=(?:#{3,6} )?제\d+조(?:의\d+)? ?\()',txt)
    for p in parts:
        m=re.match(r'(?:#{3,6} )?(제\d+조(?:의\d+)?) ?\((.*?)\)',p)
        if m: yield m.group(1),m.group(2),p
NUM=r'(?:100분의\s*(1,\d{3}|1천\s*\d*|\d+(?:\.\d+)?)|(1,\d{3}|1천\s*\d*|\d+(?:\.\d+)?)\s*(?:퍼센트|%|％))'
def pnum(s):
    s=s.replace(',','').replace(' ','')
    m=re.match(r'1천(\d*)',s)
    if m: return 1000+int(m.group(1) or 0)
    return float(s) if '.' in s else int(s)
def parse_list(body):
    out={}
    # first paragraph block (①) only: cut at ② if exists
    b=body
    m=re.search(r'\n②',b)
    if m: b=b[:m.start()]
    for line in b.split('\n'):
        L=line.replace(' ','').replace('\u3000','')
        for z in ZONES:
            zz=z
            if re.search(r'(?:^|[\.\)．:가-힣])'+zz+r'(?:[:：\s]|에서|의|은|:)',L) or L.startswith(tuple(f'{i}.{zz}' for i in range(1,30))) or re.search(r'^[가-하]\.'+zz,L) or re.search(r'^\d+\.'+zz,L):
                rest=line.split(z[-4:],1)[-1] if z[-4:] in line else line
                nm=re.search(NUM,L[L.find(zz)+len(zz):])
                if nm and z not in out:
                    out[z]=(pnum(nm.group(1) or nm.group(2)),L[:160])
    return out
res={}
for line in open(sys.argv[2]):
    sido,gi,name=line.strip().split('|')
    path=os.path.join(ROOT,sido,gi,'조례',name,'본문.md')
    t=open(path,encoding='utf-8').read(); meta=fm(t)
    rec={'sido':sido,'gi':gi,'name':meta.get('자치법규명',name),'pub':meta.get('공포일자'),'no':meta.get('공포번호'),'eff':meta.get('시행일자'),'id':meta.get('자치법규ID'),'bcr':{},'far':{},'bcr_art':'','far_art':''}
    for no,title,body in arts(t):
        tt=title.replace(' ','')
        if re.search('경관|방화|기존|그밖|특례|지구단위|성장관리|공장|녹지지역등|취락|개발진흥|강화',tt): continue
        if not ('지역' in tt): continue
        if '건폐율' in tt and not rec['bcr']:
            p=parse_list(body)
            if len(p)>=5: rec['bcr']=p; rec['bcr_art']=f'{no}({title})'
        if '용적률' in tt and not rec['far']:
            p=parse_list(body)
            if len(p)>=5: rec['far']=p; rec['far_art']=f'{no}({title})'
    res[f'{sido}|{gi}|{name}']=rec
json.dump(res,open(sys.argv[3],'w'),ensure_ascii=False,indent=1)
for k,r in res.items():
    print(f"{k} | bcr {len(r['bcr'])} far {len(r['far'])} | {r['eff']}")
