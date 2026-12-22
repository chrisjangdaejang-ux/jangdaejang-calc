# 지역 조례 건폐율·용적률 표 만들기(대표 12/22 '제주 계획관리 조례 80%' — assets/zone-ord.js 를 다시 만듦)
# 원문: 법제처 국가법령정보센터 자치법규(각 시·도·시·군 도시·군계획 조례 본문) — 공개 사본 저장소 legalize-kr/ordinance-kr(법제처 API 본문 그대로, 각 파일 '출처'가 law.go.kr 주소)
# 실행: git clone --depth 1 --filter=blob:none --sparse https://github.com/legalize-kr/ordinance-kr /tmp/ord && (cd /tmp/ord && git sparse-checkout set --no-cone '/*/*/조례/*계획*조례*/')
#       python3 tools/zone-ord-parse.py (ROOT·목록 경로는 파일 안) → python3 tools/zone-ord-build.py raw.json 기준일 > assets/zone-ord.js
# 검증: 모든 값이 국토계획법 시행령 제84조(건폐율 상한)·제85조(용적률 범위) 안인지 이 스크립트가 확인(벗어나면 멈춤). 별표(첨부 파일)로만 정한 곳(울산·창원)은 값 없음.
import json,sys
R=json.load(open(sys.argv[1])); ASOF=sys.argv[2]
ZONES=['제1종전용주거지역','제2종전용주거지역','제1종일반주거지역','제2종일반주거지역','제3종일반주거지역','준주거지역','중심상업지역','일반상업지역','근린상업지역','유통상업지역','전용공업지역','일반공업지역','준공업지역','보전녹지지역','생산녹지지역','자연녹지지역','보전관리지역','생산관리지역','계획관리지역','농림지역','자연환경보전지역']
CAP=[[50,100,50],[50,150,50],[60,200,100],[60,250,100],[50,300,100],[70,500,200],[90,1500,200],[80,1300,200],[70,900,200],[80,1100,200],[70,300,150],[70,350,150],[70,400,150],[20,80,50],[20,100,50],[20,100,50],[20,80,50],[20,80,50],[40,100,50],[20,80,50],[20,80,50]]
SH={'서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종','제주특별자치도':'제주','경기도':'경기','강원특별자치도':'강원','충청북도':'충북','충청남도':'충남','전북특별자치도':'전북','전라남도':'전남','전남광주통합특별시':'전남','경상북도':'경북','경상남도':'경남'}
METRO={'서울','부산','대구','인천','대전','울산','세종','제주'}
seen={}
for k,r in R.items():
  s=SH.get(r['sido'])
  if not s: continue
  g='' if r['gi']=='_본청' else r['gi']
  if g and s in METRO: continue
  if not g and s not in METRO and r['sido']!='전남광주통합특별시': continue
  if g=='청원군': continue
  if r['sido']=='전남광주통합특별시' and not g: s='광주'
  b=[r['bcr'].get(z,[None])[0] for z in ZONES]; f=[r['far'].get(z,[None])[0] for z in ZONES]
  for i,v in enumerate(b):
    assert v is None or 0<v<=CAP[i][0], (k,ZONES[i],v)
  for i,v in enumerate(f):
    assert v is None or CAP[i][2]<=v<=CAP[i][1], (k,ZONES[i],v)
  rec=[s,g,r['name'],r['eff'],r['no'] or '',r['bcr_art'].split('(')[0],r['far_art'].split('(')[0],[0 if v is None else v for v in b],[0 if v is None else v for v in f]]
  key=(s,g)
  if key in seen and seen[key][3]>=rec[3]: continue
  seen[key]=rec
rows=sorted(seen.values(),key=lambda x:(x[0],x[1]))
print('/* 지역 조례 건폐율·용적률 표 — tools/zone-ord-build.py 로 만듦(손으로 고치지 않음). 값 0 = 그 조례에 해당 용도지역 값 없음(또는 별표로만 정함)')
print('   행: [시·도, 시·군(광역시·특별시·특별자치시·제주는 빈칸 = 본청 조례), 조례 이름, 시행일, 공포번호, 건폐율 조문, 용적률 조문, 건폐율[21], 용적률[21]] — Z 순서 */')
print("(function (root) { 'use strict';")
print('  const ASOF = %s;' % json.dumps(ASOF))
print('  const Z = %s;' % json.dumps(ZONES,ensure_ascii=False))
print('  const CAP = %s;' % json.dumps(CAP))
print('  const J = [')
print(',\n'.join('    '+json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in rows))
print('  ];')
print("  const API = { ASOF, Z, CAP, J };")
print("  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.JDJ_ZORD_DATA = API;")
print("})(typeof window !== 'undefined' ? window : globalThis);")
