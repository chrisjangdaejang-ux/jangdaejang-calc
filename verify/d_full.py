"""엔진의 만들기 단계를 끝까지 돌려 '파일로 나온 값'을 냄(D_FULL=1). 함수 하나를 부르는 d_cells.py 와 달리
apt_recent.build → pmap.build → pmap.build_kinds 가 쓴 파일을 그대로 씀. 결과: 폴더/out/(공개 자료와 같은 모양) · 폴더/cells_g.json
원자료 진본이 아님: 공개 거래 줄로 원자료와 같은 모양의 파일({종류}/{구}/{YYYYMM}.tsv.gz)을 다시 만들어 넣음. build_site·offi·villa 등 앞 단계 파일은 공개본을 그대로 받음"""
import gzip, json, os, shutil, sys
from collections import defaultdict
E = os.environ['ENGINE_DIR']; sys.path.insert(0, os.path.join(E, 'scripts')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import apt_recent as AR, pmap as P, tx_export as TX
from d_answer import get
T = sys.argv[1]; M = json.load(open(os.path.join(T, 'meta.json'), encoding='utf-8')); OUT, DATA = os.path.join(T, 'out'), os.path.join(T, 'data')
ren = lambda v: '갱신' if v == 1 else '신규' if v == 0 else ''
ROW = {      # 공개 줄 → 원자료 칸 순서(tx_export p_* 주석과 같음)
    'offi': lambda r, d: [r[3], r[1], r[2], r[4], d, r[6], r[5], '', '', ''],
    'orent': lambda r, d: [r[3], r[1], r[2], r[4], d, r[6], r[7], r[5], '', ren(r[8])],
    'house': lambda r, d: [r[2], r[1], r[3], r[4], r[5], r[6], d, r[7], '', ''],
    'hrent': lambda r, d: [r[1], r[3], d, r[4], r[5], r[2], ren(r[6])],
    'villa': lambda r, d: ['', r[1], '', r[2] or 1, '', d, r[3], '', '', '', '', ''],
    'vrent': lambda r, d: ['', r[1], '', r[2], d, r[3], r[4], '', '', '', ren(r[5])],
    'rent': lambda r, d: ['', r[1], r[2], r[3], r[4], d, r[5], r[6], '', '', ren(r[7])],
    'apt': lambda r, d: ['', r[1], r[2], r[3], r[4], d, r[6], r[5], 'O' if r[7] else '', '직거래' if r[8] == 1 else '중개거래' if r[8] == 0 else ''],
}


_O = {}
def get_offi(g):
    if g not in _O: _O.clear(); _O[g] = (get(f'offi/{g}.json') or {}).get('units') or []
    return _O[g]


def write(kind, g, rows):
    by = defaultdict(list)
    for r in rows: by[str(r[0])[:6]].append('\t'.join('' if x is None else str(x) for x in ROW[kind](r, str(int(str(r[0])[6:8])))))
    d = os.path.join(DATA, TX.KINDS[kind][1], g); os.makedirs(d, exist_ok=True)
    for m, L in by.items():
        with gzip.open(os.path.join(d, m + '.tsv.gz'), 'wt', encoding='utf-8') as f: f.write('\n'.join(L) + '\n')
    return sum(map(len, by.values()))


def put(f, j):
    if j is None: return
    p = os.path.join(OUT, f); os.makedirs(os.path.dirname(p), exist_ok=True); json.dump(j, open(p, 'w', encoding='utf-8'), ensure_ascii=False)


os.makedirs(DATA, exist_ok=True)
for f in ('coords.json', 'bldxy.json', 'emd_center.json', 'villa_xy.json', 'places.json'):
    if os.path.isfile(os.path.join(E, 'data', f)): shutil.copy(os.path.join(E, 'data', f), DATA)
K = get('tx/index.json')['kinds']; put('index.json', get('index.json')); n = {}; lastA = 0; end = ''
for g in M['codes']:
    D = json.load(open(os.path.join(T, g + '.json'), encoding='utf-8')); p, rc = get(f'price/{g}.json'), get(f'price_recent/{g}.json') or {}
    for f in (f'price/{g}.json', f'price/h/{g}.json', f'price/old/{g}.json', f'rent/{g}.json', f'offi/{g}.json', f'rent/o/{g}.json', f'villa/{g}.json', f'villa/h/{g}.json', f'rent/v/{g}.json', f'house/{g}.json', f'rent/d/{g}.json'): put(f, p if f == f'price/{g}.json' else get(f))
    # 공개 거래 줄은 읍·면까지만이라, 오피스텔 원자료의 리 이름은 공개 오피스텔 건물(같은 읍·면·같은 지번)에서 되살림. 하나로 안 정해지면 그대로 둠
    ri = defaultdict(set)
    for u in get_offi(g): ri[(str(u.get('d')).split(' ')[0], P.jb(u.get('j')))].add(u.get('d'))
    for k in ('offi', 'orent'):
        for r in (D['X'].get(k) or {}).get('rows', []):
            s = ri.get((r[1], P.jb(r[2])))
            if s and len(s) > 1:      # 같은 읍·면 안 여러 리에 같은 지번: 건물 이름까지 같은 것 하나
                s = {u.get('d') for u in (get_offi(g)) if str(u.get('d')).split(' ')[0] == r[1] and P.jb(u.get('j')) == P.jb(r[2]) and str(u.get('n') or '').strip() == str(r[3]).strip()} or s
            if s and len(s) == 1: r[1] = next(iter(s))
    rows = [[t[0], *k.split('|', 2), t[1], t[2], t[3], t[6], t[4]] for k, L in (rc.get('u') or {}).items() for t in L]
    rows = [[r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]] for r in rows]; lastA = max([lastA] + [int(r[0]) for r in rows if not r[7]])
    # 아파트 매매·전월세는 공개 단지 파일의 개별 계약으로(이번 달 매매는 위 rows). 리 이름까지 있음
    old = [[t[0], u[1], u[8], u[2], t[1], t[2], t[3], 0, t[4]] for u in (p or {}).get('units') or [] for t in u[11] or []]
    rr = [[t[0], u[0], u[3], u[1], t[1], t[3], t[4], t[5]] for u in (get(f'rent/{g}.json') or {}).get('units') or [] for t in u[10] or []]
    for k, R in (('apt', old + rows), ('rent', rr), ('offi', None), ('orent', None), ('house', None), ('hrent', None), ('villa', D['vs']), ('vrent', D['vr'])):
        R = (D['X'].get(k) or {}).get('rows', []) if R is None else R; n[k] = n.get(k, 0) + write(k, g, R)
    end = max(end, str((p or {}).get('months', ['']).pop() or ''))
# 전국 마지막 계약일을 진짜 값으로: 다른 구가 없는 시험 폴더라, 그 날짜의 줄 하나만 든 구 '99999'를 둠(만들기 대상에는 넣지 않음)
for k in ROW:
    e = str(lastA if k == 'apt' else K[k]['last'])
    if len(e) == 8: write(k, '99999', [{'offi': [e, '동', '1', '이름', 30, 1, 1000, 0], 'orent': [e, '동', '1', '이름', 30, 1, 1000, 0, 0], 'house': [e, '동', '단독', '1*', 50, 50, '', 1000, 0], 'hrent': [e, '동', '단독', 50, 1000, 0, 0], 'villa': [e, '동', 30, 1000], 'vrent': [e, '동', 30, 1000, 0, 0], 'rent': [e, '동', '1', '이름', 84, 1000, 0, 0], 'apt': [e, '동', '1', '이름', 84, 1, 1000, 0, 0]}[k]])
if not AR.build(M['codes'], end, OUT, DATA): raise SystemExit('이번 달 아파트 단계가 멈춤')
if P.build(OUT, DATA) is None or P.build_kinds(OUT, DATA) is None: raise SystemExit('지도 파일 단계가 멈춤')
for g in M['codes']:
    c = {}
    for k, s in (('offi', 'o'), ('villa', 'v'), ('house', 'd')):
        q = os.path.join(OUT, 'pmap', s, g + '.json')
        if os.path.isfile(q): c[k] = json.load(open(q, encoding='utf-8'))
    json.dump(c, open(os.path.join(T, 'cells_' + g + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('엔진 만들기 끝까지 실행: 시군구', len(M['codes']), '· 넣은 줄', n)
